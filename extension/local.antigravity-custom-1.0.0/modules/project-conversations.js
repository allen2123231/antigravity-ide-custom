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
const { CODEX_DIR, loadCodexConversations } = require('./codex-conversations-store');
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
  constructor(getSnapshot) {
    this._onDidChangeTreeData = new vscode.EventEmitter();
    this.onDidChangeTreeData = this._onDidChangeTreeData.event;
    this.includeArchived = false;
    this._getSnapshot = typeof getSnapshot === 'function' ? getSnapshot : null;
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
    let projectConversations = [];
    let otherConversations = [];

    const snap = this._getSnapshot ? this._getSnapshot() : null;
    if (snap) {
      projectConversations = this.includeArchived
        ? snap.projectConversations
        : snap.projectConversations.filter((c) => !c.archived);
      otherConversations = this.includeArchived
        ? snap.otherConversations
        : snap.otherConversations.filter((c) => !c.archived);
    } else {
      const loaded = loadConversations(workspaceFsPaths, {
        includeArchived: this.includeArchived
      });
      projectConversations = loaded.projectConversations;
      otherConversations = loaded.otherConversations;
    }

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

function computeSnapshotSignature(snap) {
  const mapConv = (c) => [
    c.id,
    c.displayTitle,
    c.fullTitle,
    c.preview,
    c.stepCount,
    c.updatedAtMs,
    c.projectId,
    c.projectName,
    c.isRunning ? 1 : 0,
    c.pinned ? 1 : 0,
    c.archived ? 1 : 0
  ];
  const payload = JSON.stringify({
    wk: snap.workspaceKey,
    wn: snap.workspaceName,
    aid: snap.activeId,
    pc: snap.projectConversations.map(mapConv),
    oc: snap.otherConversations.map(mapConv),
    codex: snap.codex
  });
  return crypto.createHash('sha1').update(payload).digest('hex');
}

function activate(context) {
  // 每視窗獨立 Loopback Bridge 狀態與快取快照（避免重複開啟 SQLite 觸發 WAL -shm 事件迴圈）
  const bridgeToken = crypto.randomBytes(24).toString('hex');
  let bridgePort = 0;
  let rev = 1;
  let toggleSeq = 0;
  let promotedSeq = 0;
  let promotedId = '';
  let manualOpenSeq = 0;
  let manualActiveId = '';
  let manualActiveSetAtMs = 0;
  let codexManualActiveId = '';
  let codexManualOpenSeq = 0;
  let codexLeftActiveId = '';
  let codexLeftOpenSeq = 0;
  let codexRightActiveId = '';
  let codexRightOpenSeq = 0;
  let lastObservedRightTabKey = '';
  let conflictGuardInFlight = false;
  let lastKnownLeftPanelMode = 'gemini';
  let codexPromotedSeq = 0;
  let codexPromotedId = '';
  let cachedSnapshot = null;
  let lastDataSig = '';
  let treeDirty = false;

  const CODEX_UUID_RE = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

  async function restoreLeftPanelMode(mode) {
    try {
      if (mode === 'gemini') {
        await vscode.commands.executeCommand('agyCodexHandoff.focusAgentSidebar');
      } else if (mode === 'collapsed') {
        await vscode.commands.executeCommand('workbench.action.closeAuxiliaryBar');
      }
    } catch (_) {
      // 忽略還原側欄指令錯誤
    }
  }

  function inspectRightCodexTabs() {
    const found = findRightCodexTabs();
    const activeTab = vscode.window.tabGroups?.activeTabGroup?.activeTab;
    const picked = found.find(({ tab }) => tab === activeTab) || found[0] || null;
    if (!picked) {
      return { hasTab: false, isActive: false, threadId: '', isNewPanel: false };
    }
    const { tab } = picked;
    const threadId = extractCodexThreadIdFromTab(tab);
    const isNewPanel = tab.input instanceof vscode.TabInputCustom &&
      tab.input.uri?.scheme === 'openai-codex' &&
      tab.input.uri?.path === '/extension/panel/new';
    return {
      hasTab: true,
      isActive: tab === activeTab,
      threadId,
      isNewPanel: Boolean(isNewPanel)
    };
  }

  async function ensureCodexExtensionActive() {
    try {
      const ext = vscode.extensions.getExtension('openai.chatgpt');
      if (ext && !ext.isActive) {
        await ext.activate();
      }
    } catch (_) {
      // 忽略啟動異常，交由後續命令處理
    }
  }

  function pickAlternativeCodexId(excludeIds = [], preferredIds = []) {
    if (!cachedSnapshot) {
      refreshDataSnapshot();
    }
    const excluded = new Set((Array.isArray(excludeIds) ? excludeIds : []).filter(Boolean));
    const codexSnap = cachedSnapshot?.codex || { projectConversations: [], otherConversations: [] };
    const projectList = Array.isArray(codexSnap.projectConversations) ? codexSnap.projectConversations : [];
    const otherList = Array.isArray(codexSnap.otherConversations) ? codexSnap.otherConversations : [];
    const allById = new Map();
    for (const item of [...projectList, ...otherList]) {
      if (item && item.id && !allById.has(item.id)) {
        allById.set(item.id, item);
      }
    }
    if (Array.isArray(preferredIds)) {
      for (const pid of preferredIds) {
        if (pid && !excluded.has(pid) && allById.has(pid)) {
          return pid;
        }
      }
    }
    for (const item of projectList) {
      if (item && item.id && !item.archived && !excluded.has(item.id)) {
        return item.id;
      }
    }
    for (const item of [...projectList, ...otherList]) {
      if (item && item.id && !excluded.has(item.id)) {
        return item.id;
      }
    }
    return '';
  }

  function syncCodexSnapshotMeta() {
    if (!cachedSnapshot) return;
    const rightInfo = inspectRightCodexTabs();
    const rightActiveId = rightInfo.threadId || (rightInfo.hasTab ? codexRightActiveId : '');
    Object.assign(cachedSnapshot.codex, {
      activeId: codexManualActiveId || rightActiveId || codexLeftActiveId || '',
      manualOpenSeq: codexManualOpenSeq,
      leftActiveId: codexLeftActiveId,
      leftOpenSeq: codexLeftOpenSeq,
      rightActiveId,
      rightOpenSeq: codexRightOpenSeq,
      rightTabThreadId: rightInfo.threadId,
      rightTabIsNew: Boolean(rightInfo.hasTab && rightInfo.isNewPanel),
      rightHasTab: Boolean(rightInfo.hasTab),
      promotedId: codexPromotedId,
      promotedSeq: codexPromotedSeq
    });
    lastDataSig = computeSnapshotSignature(cachedSnapshot);
  }

  function refreshDataSnapshot() {
    const workspaceFsPaths = getWorkspacePaths();
    const data = loadConversations(workspaceFsPaths, {
      includeArchived: true,
      otherLimit: 20
    });
    if (
      manualActiveId &&
      data.recentViewedId &&
      data.recentViewedId !== manualActiveId &&
      data.recentViewedAtMs > manualActiveSetAtMs + 1000
    ) {
      manualActiveId = data.recentViewedId;
      manualActiveSetAtMs = data.recentViewedAtMs;
    }
    const activeId = manualActiveId || data.recentViewedId || '';
    const workspaceName = data.matchedProjectNames[0] || data.workspaceNames[0] || '';

    let codexData;
    try {
      codexData = loadCodexConversations(workspaceFsPaths);
    } catch (error) {
      console.warn('[project-conversations] Codex 快照讀取失敗', error.message);
      if (cachedSnapshot?.workspaceKey === data.workspaceKey) codexData = cachedSnapshot.codex;
    }
    const rightInfo = inspectRightCodexTabs();
    if (rightInfo.threadId) {
      codexRightActiveId = rightInfo.threadId;
    } else if (!rightInfo.hasTab) {
      codexRightActiveId = '';
    }
    const rightActiveId = rightInfo.threadId || (rightInfo.hasTab ? codexRightActiveId : '');
    const codex = {
      activeId: codexManualActiveId || rightActiveId || codexLeftActiveId || codexData?.recentViewedId || codexData?.activeId || '',
      manualOpenSeq: codexManualOpenSeq,
      leftActiveId: codexLeftActiveId,
      leftOpenSeq: codexLeftOpenSeq,
      rightActiveId,
      rightOpenSeq: codexRightOpenSeq,
      rightTabThreadId: rightInfo.threadId,
      rightTabIsNew: Boolean(rightInfo.hasTab && rightInfo.isNewPanel),
      rightHasTab: Boolean(rightInfo.hasTab),
      promotedSeq: codexPromotedSeq,
      promotedId: codexPromotedId,
      workspaceKey: data.workspaceKey,
      workspaceName,
      projectConversations: codexData?.projectConversations || [],
      otherConversations: codexData?.otherConversations || []
    };
    const nextSnap = {
      codex,
      activeId,
      workspaceKey: data.workspaceKey,
      workspaceName,
      matchedProjectNames: data.matchedProjectNames,
      projectConversations: data.projectConversations,
      otherConversations: data.otherConversations
    };
    const nextSig = computeSnapshotSignature(nextSnap);
    const changed = nextSig !== lastDataSig;
    lastDataSig = nextSig;
    cachedSnapshot = nextSnap;
    return { changed, snapshot: nextSnap };
  }

  const provider = new ProjectConversationsProvider(() => {
    if (!cachedSnapshot) refreshDataSnapshot();
    return cachedSnapshot;
  });

  const treeView = vscode.window.createTreeView('agyProjectConversations.list', {
    treeDataProvider: provider,
    showCollapseAll: true
  });
  context.subscriptions.push(treeView);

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

  function buildBridgeState({ fresh = false } = {}) {
    if (fresh || !cachedSnapshot) {
      refreshDataSnapshot();
    }
    return {
      rev,
      toggleSeq,
      promotedSeq,
      promotedId,
      manualOpenSeq,
      activeId: cachedSnapshot.activeId,
      workspaceKey: cachedSnapshot.workspaceKey,
      workspaceName: cachedSnapshot.workspaceName,
      matchedProjectNames: cachedSnapshot.matchedProjectNames,
      projectConversations: cachedSnapshot.projectConversations,
      otherConversations: cachedSnapshot.otherConversations,
      codex: cachedSnapshot.codex
    };
  }

  function findConversationMeta(conversationId, source = 'gemini') {
    if (!cachedSnapshot) {
      refreshDataSnapshot();
    }
    const snapshot = source === 'codex' ? cachedSnapshot.codex : cachedSnapshot;
    const fromCache =
      snapshot.projectConversations.find((c) => c.id === conversationId) ||
      snapshot.otherConversations.find((c) => c.id === conversationId);
    if (fromCache) return fromCache;

    const load = source === 'codex' ? loadCodexConversations : loadConversations;
    const data = load(getWorkspacePaths(), {
      includeArchived: true,
      otherLimit: source === 'codex' ? Infinity : 50
    });
    return (
      data.projectConversations.find((c) => c.id === conversationId) ||
      data.otherConversations.find((c) => c.id === conversationId) ||
      null
    );
  }

  async function openLeftConversation(conversationId) {
    if (!conversationId) return;
    manualActiveId = conversationId;
    manualActiveSetAtMs = Date.now();
    manualOpenSeq += 1;
    if (cachedSnapshot) {
      cachedSnapshot.activeId = conversationId;
      lastDataSig = computeSnapshotSignature(cachedSnapshot);
    }
    await vscode.commands.executeCommand('antigravity.openConversation', conversationId);
    try {
      await vscode.commands.executeCommand('antigravity.panel.focus');
    } catch (_) {
      // 忽略舊版無 panel.focus 指令
    }
    rev += 1;
    syncBridgeLabel();
  }

  async function newLeftCodexConversation({ skipNotify = false } = {}) {
    await ensureCodexExtensionActive();
    await vscode.commands.executeCommand('chatgpt.openSidebar');
    await vscode.commands.executeCommand('chatgpt.newChat');
    codexLeftActiveId = '';
    codexLeftOpenSeq += 1;
    if (cachedSnapshot) {
      syncCodexSnapshotMeta();
    }
    if (!skipNotify) {
      notifyAllViews({ force: true });
    }
  }

  async function openLeftCodexConversation(threadId, promote = false, options = {}) {
    if (typeof threadId !== 'string' || !CODEX_UUID_RE.test(threadId)) {
      throw new Error('無效的 Codex 對話 ID。');
    }
    let notice = '';
    if (!options.skipConflictCheck) {
      const rightInfo = inspectRightCodexTabs();
      const rightOccupied = rightInfo.threadId || (rightInfo.hasTab ? codexRightActiveId : '');
      if (rightInfo.hasTab && rightOccupied === threadId) {
        const alt = pickAlternativeCodexId([threadId], options.preferredAltIds);
        if (options.autoRestore) {
          if (!alt) {
            return { skipped: true, notice: '' };
          }
          threadId = alt;
        } else if (alt) {
          await openRightCodexConversation(alt, { skipConflictCheck: true, preserveFocus: true });
          notice = '已避免兩側開啟同一 Codex 對話，已將右側切換至其他對話';
        } else {
          await newRightCodexConversation({ preserveFocus: true, skipNotify: true });
          notice = '已避免兩側開啟同一 Codex 對話，已將右側切換為新對話';
        }
      }
    }

    await ensureCodexExtensionActive();
    await vscode.commands.executeCommand('chatgpt.openSidebar');
    const uri = vscode.Uri.parse(`${vscode.env.uriScheme}://openai.chatgpt/local/${encodeURIComponent(threadId)}`);
    // 將視窗識別附到連結，讓多視窗環境中的導覽回到這個工作區。
    const windowUri = await vscode.env.asExternalUri(uri);
    await vscode.commands.executeCommand('vscode.open', windowUri);
    codexLeftActiveId = threadId;
    codexLeftOpenSeq += 1;
    codexManualActiveId = threadId;
    codexManualOpenSeq += 1;
    if (promote) {
      codexPromotedId = threadId;
      codexPromotedSeq += 1;
    }
    if (cachedSnapshot) {
      syncCodexSnapshotMeta();
    }
    rev += 1;
    syncBridgeLabel();
    return { skipped: false, notice };
  }

  function findRightCodexTabs() {
    const found = [];
    for (const group of vscode.window.tabGroups?.all || []) {
      for (const tab of group.tabs || []) {
        const input = tab.input;
        if (input instanceof vscode.TabInputCustom &&
            String(input.viewType || '').toLowerCase() === 'chatgpt.conversationeditor') {
          found.push({ tab, group });
        } else if (input instanceof vscode.TabInputWebview &&
            /codex|chatgpt/i.test(`${input.viewType || ''} ${tab.label || ''}`)) {
          found.push({ tab, group });
        }
      }
    }
    return found;
  }

  function extractCodexThreadIdFromTab(tab) {
    const input = tab?.input;
    if (!(input instanceof vscode.TabInputCustom) || input.uri?.scheme !== 'openai-codex') return '';
    const match = /^\/local\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/?$/i.exec(input.uri.path || '');
    return match ? match[1] : '';
  }

  async function focusRightCodexTab({ tab, group }) {
    const index = group.tabs.indexOf(tab);
    const column = group.viewColumn;
    if (column === 1) await vscode.commands.executeCommand('workbench.action.focusFirstEditorGroup');
    else if (column === 2) await vscode.commands.executeCommand('workbench.action.focusSecondEditorGroup');
    else if (column === 3) await vscode.commands.executeCommand('workbench.action.focusThirdEditorGroup');
    else await vscode.commands.executeCommand('workbench.action.focusActiveEditorGroup');
    if (index >= 0 && index < 9) {
      await vscode.commands.executeCommand(`workbench.action.openEditorAtIndex${index + 1}`);
    } else if (index >= 0) {
      await vscode.commands.executeCommand('workbench.action.openEditorAtIndex', index);
    }
  }

  async function openRightCodexConversation(threadId, options = {}) {
    if (typeof threadId !== 'string' || !CODEX_UUID_RE.test(threadId)) {
      throw new Error('無效的 Codex 對話 ID。');
    }
    const leftPanelMode = options.leftPanelMode || lastKnownLeftPanelMode || 'codex';
    let notice = '';
    let didAvoidLeft = false;
    if (!options.skipConflictCheck && codexLeftActiveId && codexLeftActiveId === threadId) {
      const alt = pickAlternativeCodexId([threadId], options.preferredAltIds);
      if (options.autoRestore) {
        if (!alt) {
          return { skipped: true, notice: '' };
        }
        threadId = alt;
      } else if (alt) {
        await openLeftCodexConversation(alt, false, { skipConflictCheck: true });
        didAvoidLeft = true;
        if (leftPanelMode === 'codex') {
          notice = '已避免兩側開啟同一 Codex 對話，已將左側切換至其他對話';
        }
      } else {
        await newLeftCodexConversation({ skipNotify: true });
        didAvoidLeft = true;
        if (leftPanelMode === 'codex') {
          notice = '已避免兩側開啟同一 Codex 對話，已將左側切換為新對話';
        }
      }
    }

    if (didAvoidLeft && leftPanelMode !== 'codex') {
      await restoreLeftPanelMode(leftPanelMode);
    }

    const existingTabs = findRightCodexTabs();
    const same = existingTabs.find(({ tab }) => extractCodexThreadIdFromTab(tab) === threadId);
    if (same) {
      if (!options.preserveFocus) {
        await focusRightCodexTab(same);
      }
    } else {
      const viewColumn = existingTabs[0]?.group?.viewColumn ?? vscode.ViewColumn.Active;
      const uri = vscode.Uri.parse(`openai-codex://route/local/${encodeURIComponent(threadId)}`);
      await vscode.commands.executeCommand('vscode.openWith', uri, 'chatgpt.conversationEditor', {
        viewColumn, preserveFocus: Boolean(options.preserveFocus), preview: false
      });
    }
    const latestCodexTabs = findRightCodexTabs();
    let keptTarget = false;
    const staleTabs = [];
    for (const { tab } of latestCodexTabs) {
      if (!keptTarget && extractCodexThreadIdFromTab(tab) === threadId) {
        keptTarget = true;
        continue;
      }
      staleTabs.push(tab);
    }
    if (staleTabs.length) await vscode.window.tabGroups.close(staleTabs, true);
    codexRightActiveId = threadId;
    codexRightOpenSeq += 1;
    codexManualActiveId = threadId;
    codexManualOpenSeq += 1;
    if (cachedSnapshot) {
      syncCodexSnapshotMeta();
    }
    rev += 1;
    syncBridgeLabel();
    return { skipped: false, notice };
  }

  async function newRightCodexConversation(options = {}) {
    const existingTabs = findRightCodexTabs();
    const viewColumn = existingTabs[0]?.group?.viewColumn ?? vscode.ViewColumn.Active;
    const uri = vscode.Uri.parse('openai-codex://route/extension/panel/new');
    await vscode.commands.executeCommand('vscode.openWith', uri, 'chatgpt.conversationEditor', {
      viewColumn, preserveFocus: Boolean(options.preserveFocus), preview: false
    });
    const latestCodexTabs = findRightCodexTabs();
    let keptTarget = false;
    const staleTabs = [];
    for (const { tab } of latestCodexTabs) {
      const isNewPanel = tab.input instanceof vscode.TabInputCustom &&
        tab.input.uri?.scheme === 'openai-codex' &&
        tab.input.uri?.path === '/extension/panel/new';
      if (!keptTarget && isNewPanel) {
        keptTarget = true;
        continue;
      }
      staleTabs.push(tab);
    }
    if (staleTabs.length) await vscode.window.tabGroups.close(staleTabs, true);
    codexRightActiveId = '';
    codexRightOpenSeq += 1;
    if (cachedSnapshot) {
      syncCodexSnapshotMeta();
    }
    if (!options.skipNotify) {
      notifyAllViews({ force: true });
    }
  }

  function notifyAllViews({ force = false } = {}) {
    const { changed } = refreshDataSnapshot();
    if (!force && !changed) {
      return;
    }
    rev += 1;
    syncBridgeLabel();
    if (treeView.visible) {
      treeDirty = false;
      provider.refresh();
    } else {
      treeDirty = true;
    }
    readerManager.refreshAll({ force });
  }

  const readerManager = createReaderManager({
    getConversationMeta: findConversationMeta,
    onPromoteToLeft: async (conversationId, source) => {
      if (source === 'codex') return openLeftCodexConversation(conversationId, true);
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
        const source = body?.provider === 'codex' ? 'codex' : 'gemini';
        const target = body?.target === 'right' ? 'right' : 'left';

        if (type === 'archive' && source === 'codex') {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'Codex 對話請於 Codex 內管理封存' }));
          return;
        }
        if (typeof body?.leftPanelMode === 'string' && body.leftPanelMode) {
          lastKnownLeftPanelMode = body.leftPanelMode;
        }
        let actionNotice = '';
        if (type === 'open' && id) {
          const openOpts = {
            autoRestore: Boolean(body.autoRestore),
            preferredAltIds: Array.isArray(body.preferredAltIds) ? body.preferredAltIds : [],
            leftPanelMode: typeof body.leftPanelMode === 'string' && body.leftPanelMode
              ? body.leftPanelMode
              : lastKnownLeftPanelMode
          };
          if (source === 'codex' && target === 'right') {
            const ret = await openRightCodexConversation(id, openOpts);
            actionNotice = ret?.notice || '';
          } else if (source === 'codex') {
            lastKnownLeftPanelMode = 'codex';
            const ret = await openLeftCodexConversation(id, false, openOpts);
            actionNotice = ret?.notice || '';
          } else {
            lastKnownLeftPanelMode = 'gemini';
            await openLeftConversation(id);
          }
        } else if (type === 'bindActive' && id) {
          if (source === 'codex' && CODEX_UUID_RE.test(id)) {
            if (target === 'right') {
              codexRightActiveId = id;
              codexRightOpenSeq += 1;
            } else {
              codexLeftActiveId = id;
              codexLeftOpenSeq += 1;
            }
            codexManualActiveId = id;
            codexManualOpenSeq += 1;
            if (cachedSnapshot) syncCodexSnapshotMeta();
            rev += 1;
            syncBridgeLabel();
          }
        } else if (type === 'openReader' && id) {
          readerManager.open(id, source);
        } else if (type === 'archive' && id) {
          setConversationArchived(id, Boolean(body.archived));
          notifyAllViews({ force: true });
        } else if (type === 'newConversation') {
          if (source === 'codex') {
            if (target === 'right') await newRightCodexConversation();
            else await newLeftCodexConversation();
          } else {
            await vscode.commands.executeCommand('antigravity.startNewConversation');
          }
        } else if (type === 'copyId' && source === 'codex' && typeof id === 'string') {
          await vscode.env.clipboard.writeText(id);
        } else if (type === 'refresh') {
          notifyAllViews({ force: true });
        } else {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'Unknown action' }));
          return;
        }

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, notice: actionNotice, state: buildBridgeState() }));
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
    refreshDataSnapshot();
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
    vscode.commands.registerCommand('agyProjectConversations.openLatestGeminiReader', () => {
      if (!cachedSnapshot) refreshDataSnapshot();
      const snap = cachedSnapshot;
      if (!snap) {
        vscode.window.setStatusBarMessage('目前尚無可對照的 Gemini 對話紀錄', 2500);
        return;
      }
      const pool = [
        ...(Array.isArray(snap.projectConversations) ? snap.projectConversations.filter((c) => !c.archived) : []),
        ...(Array.isArray(snap.otherConversations) ? snap.otherConversations.filter((c) => !c.archived) : [])
      ];
      if (pool.length === 0) {
        vscode.window.setStatusBarMessage('目前尚無可對照的 Gemini 對話紀錄', 2500);
        return;
      }
      const activeId = snap.activeId || '';
      const target = pool.find((c) => c.id && c.id !== activeId) || pool[0];
      if (!target || !target.id) {
        vscode.window.setStatusBarMessage('目前尚無可對照的 Gemini 對話紀錄', 2500);
        return;
      }
      readerManager.open(target.id, 'gemini');
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('agyProjectConversations.toggleArchiveItem', (node) => {
      const conv = node && node.conv;
      if (!conv || !conv.id) return;
      try {
        const nextArchived = !conv.archived;
        setConversationArchived(conv.id, nextArchived);
        notifyAllViews({ force: true });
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
      notifyAllViews({ force: true });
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
      codexManualActiveId = '';
      codexLeftActiveId = '';
      codexLeftOpenSeq = 0;
      codexRightActiveId = '';
      codexRightOpenSeq = 0;
      lastObservedRightTabKey = '';
      notifyAllViews({ force: true });
    })
  );

  context.subscriptions.push(vscode.window.tabGroups.onDidChangeTabs(() => {
    const rightInfo = inspectRightCodexTabs();
    const key = `${rightInfo.hasTab ? 1 : 0}:${rightInfo.isNewPanel ? 1 : 0}:${rightInfo.threadId}`;
    if (key === lastObservedRightTabKey) return;
    lastObservedRightTabKey = key;

    if (rightInfo.threadId) {
      codexRightActiveId = rightInfo.threadId;
      codexRightOpenSeq += 1;
      codexManualActiveId = rightInfo.threadId;
      codexManualOpenSeq += 1;
    } else if (!rightInfo.hasTab || rightInfo.isNewPanel) {
      codexRightActiveId = '';
    }

    if (rightInfo.threadId && codexLeftActiveId && rightInfo.threadId === codexLeftActiveId && !conflictGuardInFlight) {
      conflictGuardInFlight = true;
      (async () => {
        try {
          const alt = pickAlternativeCodexId([rightInfo.threadId]);
          if (alt) {
            await openLeftCodexConversation(alt, false, { skipConflictCheck: true });
          } else {
            await newLeftCodexConversation({ skipNotify: true });
          }
          if (lastKnownLeftPanelMode !== 'codex') {
            await restoreLeftPanelMode(lastKnownLeftPanelMode);
            if (rightInfo.isActive) {
              const latest = inspectRightCodexTabs();
              const targetTab = findRightCodexTabs().find(({ tab }) => extractCodexThreadIdFromTab(tab) === rightInfo.threadId);
              if (targetTab && latest.hasTab) {
                await focusRightCodexTab(targetTab);
              }
            }
          }
        } catch (err) {
          console.warn('[project-conversations] Codex 衝突自動避讓失敗', err?.message || err);
        } finally {
          conflictGuardInFlight = false;
          if (cachedSnapshot) syncCodexSnapshotMeta();
          rev += 1;
          syncBridgeLabel();
        }
      })();
      return;
    }

    if (cachedSnapshot) {
      syncCodexSnapshotMeta();
    }
    rev += 1;
    syncBridgeLabel();
  }));

  let debounceTimer = null;
  const scheduleRefresh = () => {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      notifyAllViews({ force: false });
    }, 400);
  };
  context.subscriptions.push({
    dispose: () => {
      if (debounceTimer) clearTimeout(debounceTimer);
    }
  });

  // 關鍵避坑：SQLite WAL 唯讀查詢亦會修改 conversation_summaries.db-shm，
  // 必須嚴格限定只監聽主檔 .db 與 .db-wal，徹底阻斷「讀取 -> -shm 異動 -> 重新讀取」的無限閃爍迴圈
  try {
    if (fs.existsSync(ANTIGRAVITY_DIR)) {
      const dbWatcher = fs.watch(ANTIGRAVITY_DIR, (_eventType, filename) => {
        if (!filename) return;
        const lower = String(filename).toLowerCase();
        if (lower === 'conversation_summaries.db' || lower === 'conversation_summaries.db-wal') {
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
      const annWatcher = fs.watch(ANNOTATIONS_DIR, (_eventType, filename) => {
        if (!filename) return;
        const lower = String(filename).toLowerCase();
        if (lower.endsWith('.pbtxt')) {
          scheduleRefresh();
        }
      });
      context.subscriptions.push(annWatcher);
    }
  } catch (_) {
    // 忽略監視器建立失敗
  }

  try {
    if (fs.existsSync(CODEX_DIR)) {
      const watcher = fs.watch(CODEX_DIR, (_eventType, filename) => {
        if (filename === 'state_5.sqlite' || filename === 'state_5.sqlite-wal') scheduleRefresh();
      });
      watcher.on('error', (error) => console.warn('[project-conversations] Codex 監看停止', error.message));
      context.subscriptions.push({ dispose: () => watcher.close() });
    }
  } catch (error) {
    console.warn('[project-conversations] 無法監看 Codex 資料庫', error.message);
  }

  let pollTimer = null;
  const updatePolling = (visible) => {
    if (visible && !pollTimer) {
      if (treeDirty) {
        treeDirty = false;
        provider.refresh();
      }
      pollTimer = setInterval(() => {
        if (treeView.visible) provider.refresh();
      }, 60000);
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
