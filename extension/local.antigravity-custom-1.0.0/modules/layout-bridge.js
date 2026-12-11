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
    stateItem.tooltip = tag;
    stateItem.accessibilityInformation = { label: tag };
  };

  context.subscriptions.push(
    vscode.window.tabGroups.onDidChangeTabs(syncLayoutState),
    vscode.window.tabGroups.onDidChangeTabGroups(syncLayoutState),
    vscode.window.onDidChangeActiveTextEditor(syncLayoutState)
  );
  syncLayoutState();

  context.subscriptions.push(
    vscode.commands.registerCommand('agyLayout.toggleAuxiliaryBar', async () => {
      await vscode.commands.executeCommand('workbench.action.toggleAuxiliaryBar');
    }),
    vscode.commands.registerCommand('agyLayout.togglePanel', async () => {
      await vscode.commands.executeCommand('workbench.action.togglePanel');
    }),
    vscode.commands.registerCommand('agyLayout.toggleMaximizedAuxiliaryBar', async () => {
      await vscode.commands.executeCommand('workbench.action.toggleMaximizedAuxiliaryBar');
    }),
    vscode.commands.registerCommand('agyLayout.focusLeftGemini', async () => {
      await vscode.commands.executeCommand('agyCodexHandoff.focusAgentSidebar');
    }),
    vscode.commands.registerCommand('agyLayout.focusLeftCodex', async () => {
      await vscode.commands.executeCommand('agyCodexHandoff.openCodexSidebar');
    }),
    vscode.commands.registerCommand('agyLayout.collapseLeft', async () => {
      await vscode.commands.executeCommand('workbench.action.closeAuxiliaryBar');
    }),
    vscode.commands.registerCommand('agyLayout.focusRightCode', async () => {
      let target = null;
      if (lastCodeTabRef) {
        target = findTabLocation((tab, group) => {
          if (classifyTab(tab) !== 'code') return false;
          if (lastCodeTabRef.kind === 'text' && tab.input instanceof vscode.TabInputText && tab.input.uri) {
            return tab.input.uri.toString() === lastCodeTabRef.uriString;
          }
          if (lastCodeTabRef.kind === 'custom' && tab.input instanceof vscode.TabInputCustom && tab.input.uri) {
            return tab.input.uri.toString() === lastCodeTabRef.uriString && tab.input.viewType === lastCodeTabRef.viewType;
          }
          return group.viewColumn === lastCodeTabRef.viewColumn && String(tab.label || '') === lastCodeTabRef.label;
        });
      }
      if (!target) {
        target = findTabLocation((tab) => classifyTab(tab) === 'code');
      }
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
      const existing = findTabLocation((tab) => classifyTab(tab) === 'gemini-read');
      if (existing) {
        await activateTabInGroup(existing.group, existing.index);
        syncLayoutState();
        return;
      }
      await vscode.commands.executeCommand('agyProjectConversations.openLatestGeminiReader');
      setTimeout(syncLayoutState, 160);
    })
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
}

function deactivate() {}

module.exports = {
  activate,
  deactivate
};
