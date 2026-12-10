'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const vscode = require('vscode');
const {
  ANTIGRAVITY_DIR,
  ANNOTATIONS_DIR,
  loadConversations,
  setConversationArchived
} = require('./conversations-store');
const { createReaderManager } = require('./reader-panel');

function formatRelativeTime(ms) {
  if (!ms) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return '剛剛';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} 分鐘前`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} 小時前`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay === 1) return '昨天';
  if (diffDay < 7) return `${diffDay} 天前`;
  const d = new Date(ms);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${mm}/${dd}`;
}

function formatAbsoluteTime(ms) {
  if (!ms) return '未知';
  const d = new Date(ms);
  return d.toLocaleString('zh-TW', { hour12: false });
}

class ConversationNode {
  constructor(conv, showProjectPrefix = false) {
    this.kind = 'conversation';
    this.conv = conv;
    this.showProjectPrefix = showProjectPrefix;
  }
}

class GroupNode {
  constructor(label, children) {
    this.kind = 'group';
    this.label = label;
    this.children = children;
  }
}

class ActionNode {
  constructor(label, command, iconId, tooltip) {
    this.kind = 'action';
    this.label = label;
    this.command = command;
    this.iconId = iconId;
    this.tooltip = tooltip;
  }
}

class ProjectConversationsProvider {
  constructor() {
    this._onDidChangeTreeData = new vscode.EventEmitter();
    this.onDidChangeTreeData = this._onDidChangeTreeData.event;
    this.includeArchived = false;
  }

  refresh() {
    this._onDidChangeTreeData.fire();
  }

  toggleArchived() {
    this.includeArchived = !this.includeArchived;
    this.refresh();
    return this.includeArchived;
  }

  getTreeItem(element) {
    if (element instanceof ConversationNode) {
      const { conv, showProjectPrefix } = element;
      const item = new vscode.TreeItem(
        conv.displayTitle,
        vscode.TreeItemCollapsibleState.None
      );
      const relTime = formatRelativeTime(conv.updatedAtMs);
      item.description = showProjectPrefix && conv.projectName
        ? `${conv.projectName} · ${relTime}`
        : relTime;

      const md = new vscode.MarkdownString();
      md.appendMarkdown(`**${conv.fullTitle.replace(/([\\`*_{}[\]()#+\-.!])/g, '\\$1')}**\n\n`);
      if (conv.projectName) {
        md.appendMarkdown(`- 專案：${conv.projectName}\n`);
      }
      md.appendMarkdown(`- 最後更新：${formatAbsoluteTime(conv.updatedAtMs)}\n`);
      md.appendMarkdown(`- 步驟數：${conv.stepCount}\n`);
      if (conv.archived) {
        md.appendMarkdown(`- 狀態：已封存\n`);
      }
      md.appendMarkdown(`\n*點擊即可切換並跳轉至此對話*`);
      item.tooltip = md;

      if (conv.isRunning) {
        item.iconPath = new vscode.ThemeIcon('sync~spin');
      } else if (conv.pinned) {
        item.iconPath = new vscode.ThemeIcon('pinned');
      } else if (conv.archived) {
        item.iconPath = new vscode.ThemeIcon('archive');
      } else {
        item.iconPath = new vscode.ThemeIcon('comment');
      }

      item.contextValue = 'conversation';
      item.command = {
        command: 'agyProjectConversations.open',
        title: '開啟對話',
        arguments: [conv.id]
      };
      return item;
    }

    if (element instanceof GroupNode) {
      const item = new vscode.TreeItem(
        element.label,
        vscode.TreeItemCollapsibleState.Collapsed
      );
      item.iconPath = new vscode.ThemeIcon('history');
      item.contextValue = 'group';
      return item;
    }

    if (element instanceof ActionNode) {
      const item = new vscode.TreeItem(
        element.label,
        vscode.TreeItemCollapsibleState.None
      );
      item.iconPath = new vscode.ThemeIcon(element.iconId);
      if (element.tooltip) item.tooltip = element.tooltip;
      if (element.command) item.command = element.command;
      item.contextValue = 'action';
      return item;
    }

    return new vscode.TreeItem('');
  }

  getChildren(element) {
    if (element instanceof GroupNode) {
      return element.children;
    }
    if (element) {
      return [];
    }

    const folders = vscode.workspace.workspaceFolders || [];
    const workspaceFsPaths = folders.map((f) => f.uri.fsPath);
    const { projectConversations, otherConversations } = loadConversations(
      workspaceFsPaths,
      { includeArchived: this.includeArchived }
    );

    const nodes = [];

    if (workspaceFsPaths.length === 0) {
      nodes.push(
        new ActionNode(
          '請先開啟專案資料夾',
          null,
          'folder-opened',
          '開啟資料夾後，這裡會自動顯示該專案的所有對話'
        )
      );
      for (const conv of otherConversations) {
        nodes.push(new ConversationNode(conv, true));
      }
      return nodes;
    }

    if (projectConversations.length === 0) {
      nodes.push(
        new ActionNode(
          '開始此專案的第一則對話',
          {
            command: 'agyProjectConversations.newConversation',
            title: '開新對話'
          },
          'add',
          '點擊於目前專案開啟新對話'
        )
      );
    } else {
      for (const conv of projectConversations) {
        nodes.push(new ConversationNode(conv, false));
      }
    }

    if (otherConversations.length > 0) {
      const children = otherConversations.map((c) => new ConversationNode(c, true));
      nodes.push(
        new GroupNode(`其他專案 / 近期對話 (${otherConversations.length})`, children)
      );
    }

    return nodes;
  }
}

function getWorkspacePaths() {
  const folders = vscode.workspace.workspaceFolders || [];
  return folders.map((f) => f.uri.fsPath);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1024 * 256) {
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function activate(context) {
  const provider = new ProjectConversationsProvider();

  const treeView = vscode.window.createTreeView('agyProjectConversations.list', {
    treeDataProvider: provider,
    showCollapseAll: true
  });
  context.subscriptions.push(treeView);

  // 每視窗獨立 Loopback Bridge 狀態
  const bridgeToken = crypto.randomBytes(24).toString('hex');
  let bridgePort = 0;
  let rev = 1;
  let toggleSeq = 0;
  let promotedSeq = 0;
  let promotedId = '';
  let activeId = '';

  const bridgeMeta = vscode.window.createStatusBarItem(
    'bridgeMeta',
    vscode.StatusBarAlignment.Right,
    -9996
  );
  bridgeMeta.text = '·';
  bridgeMeta.show();
  context.subscriptions.push(bridgeMeta);

  function syncBridgeLabel() {
    bridgeMeta.accessibilityInformation = {
      label: `agy-pc-bridge:${bridgePort}:${bridgeToken}:${rev}:${toggleSeq}:${promotedSeq}`,
      role: 'status'
    };
  }

  function buildBridgeState() {
    const workspaceFsPaths = getWorkspacePaths();
    const data = loadConversations(workspaceFsPaths, {
      includeArchived: true,
      otherLimit: 20
    });
    const workspaceName = data.matchedProjectNames[0] || data.workspaceNames[0] || '';
    return {
      rev,
      toggleSeq,
      promotedSeq,
      promotedId,
      activeId,
      workspaceKey: data.workspaceKey,
      workspaceName,
      matchedProjectNames: data.matchedProjectNames,
      projectConversations: data.projectConversations,
      otherConversations: data.otherConversations
    };
  }

  function findConversationMeta(conversationId) {
    const data = loadConversations(getWorkspacePaths(), {
      includeArchived: true,
      otherLimit: 50
    });
    return (
      data.projectConversations.find((c) => c.id === conversationId) ||
      data.otherConversations.find((c) => c.id === conversationId) ||
      null
    );
  }

  async function openLeftConversation(conversationId) {
    if (!conversationId) return;
    activeId = conversationId;
    await vscode.commands.executeCommand('antigravity.openConversation', conversationId);
    try {
      await vscode.commands.executeCommand('antigravity.panel.focus');
    } catch (_) {
      // 忽略舊版無 panel.focus 指令
    }
    rev += 1;
    syncBridgeLabel();
  }

  function notifyAllViews() {
    rev += 1;
    syncBridgeLabel();
    provider.refresh();
    readerManager.refreshAll();
  }

  const readerManager = createReaderManager({
    getConversationMeta: findConversationMeta,
    onPromoteToLeft: async (conversationId) => {
      await openLeftConversation(conversationId);
      promotedId = conversationId;
      promotedSeq += 1;
      syncBridgeLabel();
    },
    onToggleArchive: async (conversationId) => {
      const meta = findConversationMeta(conversationId);
      const nextArchived = !(meta && meta.archived);
      setConversationArchived(conversationId, nextArchived);
      notifyAllViews();
      vscode.window.setStatusBarMessage(
        nextArchived ? '已封存對話' : '已解除封存對話',
        2500
      );
    }
  });
  context.subscriptions.push(readerManager);

  const server = http.createServer(async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Agy-Token');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
    const token = req.headers['x-agy-token'] || reqUrl.searchParams.get('token');
    if (token !== bridgeToken) {
      res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: 'Forbidden' }));
      return;
    }

    try {
      if (req.method === 'GET' && reqUrl.pathname === '/state') {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, state: buildBridgeState() }));
        return;
      }

      if (req.method === 'POST' && reqUrl.pathname === '/action') {
        const body = await readJsonBody(req);
        const type = body && body.type;
        const id = body && body.id;

        if (type === 'open' && id) {
          await openLeftConversation(id);
        } else if (type === 'openReader' && id) {
          readerManager.open(id);
        } else if (type === 'archive' && id) {
          setConversationArchived(id, Boolean(body.archived));
          notifyAllViews();
        } else if (type === 'newConversation') {
          await vscode.commands.executeCommand('antigravity.startNewConversation');
        } else if (type === 'refresh') {
          rev += 1;
          syncBridgeLabel();
          provider.refresh();
        } else {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'Unknown action' }));
          return;
        }

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, state: buildBridgeState() }));
        return;
      }

      res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: 'Not found' }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: err && err.message ? err.message : String(err) }));
    }
  });

  server.listen(0, '127.0.0.1', () => {
    const addr = server.address();
    bridgePort = addr && typeof addr === 'object' ? addr.port : 0;
    syncBridgeLabel();
  });

  context.subscriptions.push({
    dispose: () => {
      try {
        server.close();
      } catch (_) {
        // 忽略關閉錯誤
      }
    }
  });

  context.subscriptions.push(
    vscode.commands.registerCommand('agyProjectConversations.open', async (conversationId) => {
      const id = typeof conversationId === 'string'
        ? conversationId
        : conversationId && conversationId.conv && conversationId.conv.id;
      if (!id) return;
      try {
        await openLeftConversation(id);
      } catch (err) {
        vscode.window.showWarningMessage(
          `無法跳轉至對話（${err && err.message ? err.message : String(err)}）`
        );
      }
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('agyProjectConversations.openReader', (node) => {
      const id = typeof node === 'string' ? node : node && node.conv && node.conv.id;
      if (!id) return;
      readerManager.open(id);
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('agyProjectConversations.toggleArchiveItem', (node) => {
      const conv = node && node.conv;
      if (!conv || !conv.id) return;
      try {
        const nextArchived = !conv.archived;
        setConversationArchived(conv.id, nextArchived);
        notifyAllViews();
        vscode.window.setStatusBarMessage(
          nextArchived ? `已封存：${conv.displayTitle}` : `已解除封存：${conv.displayTitle}`,
          2500
        );
      } catch (err) {
        vscode.window.showWarningMessage(
          `更新封存狀態失敗（${err && err.message ? err.message : String(err)}）`
        );
      }
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('agyProjectConversations.toggleDrawer', () => {
      toggleSeq += 1;
      syncBridgeLabel();
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('agyProjectConversations.newConversation', async () => {
      try {
        await vscode.commands.executeCommand('antigravity.startNewConversation');
      } catch (err) {
        vscode.window.showWarningMessage(
          `無法開新對話（${err && err.message ? err.message : String(err)}）`
        );
      }
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('agyProjectConversations.searchAll', async () => {
      try {
        await vscode.commands.executeCommand('antigravity.searchConversations');
      } catch (err) {
        vscode.window.showWarningMessage(
          `無法開啟對話搜尋（${err && err.message ? err.message : String(err)}）`
        );
      }
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('agyProjectConversations.refresh', () => {
      notifyAllViews();
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('agyProjectConversations.toggleArchived', () => {
      const shown = provider.toggleArchived();
      vscode.window.setStatusBarMessage(
        shown ? '專案對話：已顯示封存對話' : '專案對話：已隱藏封存對話',
        2500
      );
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('agyProjectConversations.copyId', async (node) => {
      const id = node && node.conv && node.conv.id;
      if (!id) return;
      await vscode.env.clipboard.writeText(id);
      vscode.window.setStatusBarMessage(`已複製對話 ID：${id}`, 2500);
    })
  );

  context.subscriptions.push(
    vscode.workspace.onDidChangeWorkspaceFolders(() => {
      notifyAllViews();
    })
  );

  let debounceTimer = null;
  const scheduleRefresh = () => {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      notifyAllViews();
    }, 500);
  };
  context.subscriptions.push({
    dispose: () => {
      if (debounceTimer) clearTimeout(debounceTimer);
    }
  });

  try {
    if (fs.existsSync(ANTIGRAVITY_DIR)) {
      const dbWatcher = fs.watch(ANTIGRAVITY_DIR, (_eventType, filename) => {
        if (!filename || String(filename).startsWith('conversation_summaries.db')) {
          scheduleRefresh();
        }
      });
      context.subscriptions.push(dbWatcher);
    }
  } catch (_) {
    // 忽略監視器建立失敗
  }

  try {
    if (fs.existsSync(ANNOTATIONS_DIR)) {
      const annWatcher = fs.watch(ANNOTATIONS_DIR, () => {
        scheduleRefresh();
      });
      context.subscriptions.push(annWatcher);
    }
  } catch (_) {
    // 忽略監視器建立失敗
  }

  let pollTimer = null;
  const updatePolling = (visible) => {
    if (visible && !pollTimer) {
      provider.refresh();
      pollTimer = setInterval(() => provider.refresh(), 15000);
    } else if (!visible && pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  };

  updatePolling(treeView.visible);
  context.subscriptions.push(
    treeView.onDidChangeVisibility((e) => updatePolling(e.visible))
  );
  context.subscriptions.push({
    dispose: () => {
      if (pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
      }
    }
  });
}

function deactivate() {}

module.exports = {
  activate,
  deactivate
};
