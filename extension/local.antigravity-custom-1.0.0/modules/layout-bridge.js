'use strict';

const vscode = require('vscode');

function classifyTab(tab) {
  if (!tab || !tab.input) return 'code';
  if (tab.input instanceof vscode.TabInputWebview) {
    const vt = String(tab.input.viewType || '').toLowerCase();
    const label = String(tab.label || '');
    if (vt.includes('agyprojectconversationreader')) return 'gemini-read';
    if (vt.includes('codex') || vt.includes('chatgpt') || /\bcodex\b/i.test(label)) return 'codex';
    return 'code';
  }
  if (tab.input instanceof vscode.TabInputCustom) {
    const vt = String(tab.input.viewType || '').toLowerCase();
    if (vt === 'chatgpt.conversationeditor' || vt.includes('codex')) return 'codex';
    return 'code';
  }
  return 'code';
}

async function focusEditorGroupByColumn(viewColumn) {
  if (viewColumn === 1) {
    await vscode.commands.executeCommand('workbench.action.focusFirstEditorGroup');
  } else if (viewColumn === 2) {
    await vscode.commands.executeCommand('workbench.action.focusSecondEditorGroup');
  } else if (viewColumn === 3) {
    await vscode.commands.executeCommand('workbench.action.focusThirdEditorGroup');
  } else {
    await vscode.commands.executeCommand('workbench.action.focusActiveEditorGroup');
  }
}

async function activateTabInGroup(group, tabIndex) {
  await focusEditorGroupByColumn(group.viewColumn);
  if (tabIndex >= 0 && tabIndex < 9) {
    await vscode.commands.executeCommand(`workbench.action.openEditorAtIndex${tabIndex + 1}`);
  } else if (tabIndex >= 0) {
    await vscode.commands.executeCommand('workbench.action.openEditorAtIndex', tabIndex);
  }
}

function findTabLocation(predicate) {
  const groups = vscode.window.tabGroups?.all || [];
  for (const group of groups) {
    const tabs = group.tabs || [];
    for (let i = 0; i < tabs.length; i += 1) {
      if (predicate(tabs[i], group, i)) {
        return { tab: tabs[i], group, index: i };
      }
    }
  }
  return null;
}

function activate(context) {
  let lastCodeTabRef = null;
  let lastLayoutTag = '';

  const createBridgeItem = (idSuffix, command, priority) => {
    const item = vscode.window.createStatusBarItem(
      idSuffix,
      vscode.StatusBarAlignment.Right,
      priority
    );
    if (command) item.command = command;
    item.text = '·';
    item.show();
    context.subscriptions.push(item);
    return item;
  };

  const stateItem = createBridgeItem('bridgeLayoutState', null, -9983);

  let splitRequested = false;
  let splitOperation = null;
  let joinScheduled = false;
  let joinOperation = null;
  const shouldJoinEditorGroups = () => {
    const groups = vscode.window.tabGroups.all;
    if (groups.length <= 1) {
      if (!splitOperation) splitRequested = false;
      return false;
    }
    return !splitRequested || groups.length > 2 ||
      groups.some((group) => classifyTab(group.activeTab) !== 'code');
  };
  const joinEditorGroups = async (focusLeft = false) => {
    if (joinOperation) return joinOperation;
    if (!splitOperation && vscode.window.tabGroups.all.length <= 1) return;
    joinOperation = (async () => {
      await splitOperation;
      if (vscode.window.tabGroups.all.length <= 1) return;
      if (focusLeft) await focusEditorGroupByColumn(vscode.ViewColumn.One);
      await vscode.commands.executeCommand('workbench.action.joinAllGroups');
    })();
    try {
      await joinOperation;
    } finally {
      joinOperation = null;
      if (vscode.window.tabGroups.all.length <= 1) splitRequested = false;
      syncLayoutState();
    }
  };
  const enforceEditorGroupLimit = () => {
    if (joinScheduled || joinOperation || !shouldJoinEditorGroups()) return;
    joinScheduled = true;
    setTimeout(async () => {
      joinScheduled = false;
      if (joinOperation || !shouldJoinEditorGroups()) return;
      try {
        await joinEditorGroups();
      } catch (error) {
        console.warn('[layout-bridge] 無法合併編輯器群組', error);
      }
    }, 0);
  };

  const findLastCodeTab = () => {
    if (!lastCodeTabRef) return null;
    return findTabLocation((tab, group) => {
      if (classifyTab(tab) !== 'code') return false;
      if (lastCodeTabRef.kind === 'text') {
        return tab.input instanceof vscode.TabInputText && tab.input.uri.toString() === lastCodeTabRef.uriString;
      }
      if (lastCodeTabRef.kind === 'custom') {
        return tab.input instanceof vscode.TabInputCustom &&
          tab.input.uri.toString() === lastCodeTabRef.uriString && tab.input.viewType === lastCodeTabRef.viewType;
      }
      return group.viewColumn === lastCodeTabRef.viewColumn && String(tab.label || '') === lastCodeTabRef.label;
    });
  };

  const syncLayoutState = () => {
    const activeGroup = vscode.window.tabGroups?.activeTabGroup;
    const activeTab = activeGroup?.activeTab;
    const activeRight = activeTab ? classifyTab(activeTab) : 'code';

    if (activeTab && activeRight === 'code') {
      if (activeTab.input instanceof vscode.TabInputText && activeTab.input.uri) {
        lastCodeTabRef = {
          kind: 'text',
          uriString: activeTab.input.uri.toString(),
          viewColumn: activeGroup.viewColumn
        };
      } else if (activeTab.input instanceof vscode.TabInputCustom && activeTab.input.uri) {
        lastCodeTabRef = {
          kind: 'custom',
          uriString: activeTab.input.uri.toString(),
          viewType: activeTab.input.viewType,
          viewColumn: activeGroup.viewColumn
        };
      } else {
        lastCodeTabRef = {
          kind: 'other',
          label: String(activeTab.label || ''),
          viewColumn: activeGroup.viewColumn
        };
      }
    }

    let hasCodex = 0;
    let hasReader = 0;
    for (const group of vscode.window.tabGroups?.all || []) {
      for (const tab of group.tabs || []) {
        const kind = classifyTab(tab);
        if (kind === 'codex') hasCodex = 1;
        else if (kind === 'gemini-read') hasReader = 1;
      }
    }

    const tag = `agy-layout-state:${activeRight}:${hasCodex}:${hasReader}`;
    if (tag !== lastLayoutTag) {
      lastLayoutTag = tag;
      stateItem.tooltip = tag;
      stateItem.accessibilityInformation = { label: tag };
    }
  };

  const handleEditorChange = () => {
    syncLayoutState();
    enforceEditorGroupLimit();
  };
  context.subscriptions.push(
    vscode.window.tabGroups.onDidChangeTabs(handleEditorChange),
    vscode.window.tabGroups.onDidChangeTabGroups(handleEditorChange),
    vscode.window.onDidChangeActiveTextEditor(handleEditorChange)
  );
  handleEditorChange();

  context.subscriptions.push(
    vscode.commands.registerCommand('agyLayout.toggleAuxiliaryBar', async () => {
      await joinEditorGroups(true);
      await vscode.commands.executeCommand('workbench.action.toggleAuxiliaryBar');
    }),
    vscode.commands.registerCommand('agyLayout.togglePanel', async () => {
      await vscode.commands.executeCommand('workbench.action.togglePanel');
    }),
    vscode.commands.registerCommand('agyLayout.toggleMaximizedAuxiliaryBar', async () => {
      await joinEditorGroups(true);
      await vscode.commands.executeCommand('workbench.action.toggleMaximizedAuxiliaryBar');
    }),
    vscode.commands.registerCommand('agyLayout.focusLeftGemini', async () => {
      await joinEditorGroups(true);
      await vscode.commands.executeCommand('agyCodexHandoff.focusAgentSidebar');
    }),
    vscode.commands.registerCommand('agyLayout.focusLeftCodex', async () => {
      await joinEditorGroups(true);
      await vscode.commands.executeCommand('agyCodexHandoff.openCodexSidebar');
    }),
    vscode.commands.registerCommand('agyLayout.collapseLeft', async () => {
      await vscode.commands.executeCommand('workbench.action.closeAuxiliaryBar');
    }),
    vscode.commands.registerCommand('agyLayout.focusRightCode', async () => {
      const target = findLastCodeTab() || findTabLocation((tab) => classifyTab(tab) === 'code');
      if (!target) {
        await vscode.commands.executeCommand('workbench.action.focusActiveEditorGroup');
        vscode.window.setStatusBarMessage('右側尚無已開啟的程式碼分頁', 2500);
        return;
      }
      const { tab, group, index } = target;
      if (tab.input instanceof vscode.TabInputText && tab.input.uri) {
        await vscode.window.showTextDocument(tab.input.uri, {
          viewColumn: group.viewColumn,
          preserveFocus: false
        });
      } else if (tab.input instanceof vscode.TabInputCustom && tab.input.uri) {
        await vscode.commands.executeCommand('vscode.openWith', tab.input.uri, tab.input.viewType, group.viewColumn);
      } else {
        await activateTabInGroup(group, index);
      }
      syncLayoutState();
    }),
    vscode.commands.registerCommand('agyLayout.focusRightCodex', async () => {
      await joinEditorGroups();
      const existing = findTabLocation((tab) => classifyTab(tab) === 'codex');
      if (existing) {
        await activateTabInGroup(existing.group, existing.index);
        syncLayoutState();
        return;
      }
      await vscode.commands.executeCommand('agyCodexHandoff.openCodexSidePanel');
      setTimeout(syncLayoutState, 160);
    }),
    vscode.commands.registerCommand('agyLayout.focusRightGeminiReader', async () => {
      await joinEditorGroups();
      const existing = findTabLocation((tab) => classifyTab(tab) === 'gemini-read');
      if (existing) {
        await activateTabInGroup(existing.group, existing.index);
        syncLayoutState();
        return;
      }
      await vscode.commands.executeCommand('agyProjectConversations.openLatestGeminiReader');
      setTimeout(syncLayoutState, 160);
    }),
    vscode.commands.registerCommand('agyLayout.splitEditorRight', async () => {
      if (splitOperation || joinOperation || vscode.window.tabGroups.all.length !== 1) return;
      const activeTab = vscode.window.tabGroups.activeTabGroup.activeTab;
      if (!activeTab || classifyTab(activeTab) !== 'code') return;
      splitRequested = true;
      splitOperation = vscode.commands.executeCommand('workbench.action.splitEditorRight');
      try {
        await splitOperation;
      } finally {
        splitOperation = null;
        handleEditorChange();
      }
    }),
    vscode.commands.registerCommand('agyLayout.joinEditorGroups', () => joinEditorGroups(true))
  );

  createBridgeItem('bridgeToggleAux', 'agyLayout.toggleAuxiliaryBar', -9988);
  createBridgeItem('bridgeTogglePanel', 'agyLayout.togglePanel', -9989);
  createBridgeItem('bridgeMaximizeAux', 'agyLayout.toggleMaximizedAuxiliaryBar', -9984);
  createBridgeItem('bridgeSplitLeftGemini', 'agyLayout.focusLeftGemini', -9982);
  createBridgeItem('bridgeSplitLeftCodex', 'agyLayout.focusLeftCodex', -9981);
  createBridgeItem('bridgeSplitCollapseLeft', 'agyLayout.collapseLeft', -9980);
  createBridgeItem('bridgeSplitRightCode', 'agyLayout.focusRightCode', -9979);
  createBridgeItem('bridgeSplitRightCodex', 'agyLayout.focusRightCodex', -9978);
  createBridgeItem('bridgeSplitRightGemini', 'agyLayout.focusRightGeminiReader', -9977);
  createBridgeItem('bridgeSplitEditorRight', 'agyLayout.splitEditorRight', -9976);
  createBridgeItem('bridgeJoinEditorGroups', 'agyLayout.joinEditorGroups', -9975);
}

function deactivate() {}

module.exports = {
  activate,
  deactivate
};
