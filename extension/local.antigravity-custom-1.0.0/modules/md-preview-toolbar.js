const vscode = require('vscode');

function activate(context) {
  context.subscriptions.push(
    vscode.commands.registerCommand('mdPreviewToolbar.openInPlace', async () => {
      const uri = vscode.window.activeTextEditor?.document?.uri;
      if (uri && uri.scheme !== 'untitled' && /\.md$/i.test(uri.path)) {
        await vscode.commands.executeCommand(
          'reopenActiveEditorWith',
          'vscode.markdown.preview.editor'
        );
        const activeInput = vscode.window.tabGroups.activeTabGroup?.activeTab?.input;
        if (
          activeInput instanceof vscode.TabInputCustom &&
          activeInput.viewType === 'vscode.markdown.preview.editor'
        ) {
          return;
        }
      }
      await vscode.commands.executeCommand('markdown.showPreview');
    }),
    vscode.commands.registerCommand('mdPreviewToolbar.openSourceInPlace', async () => {
      const activeInput = vscode.window.tabGroups.activeTabGroup?.activeTab?.input;
      if (
        activeInput instanceof vscode.TabInputCustom &&
        activeInput.viewType === 'vscode.markdown.preview.editor'
      ) {
        await vscode.commands.executeCommand('reopenActiveEditorWith', 'default');
        return;
      }
      await vscode.commands.executeCommand('markdown.showSource');
    }),
    vscode.commands.registerCommand('mdPreviewToolbar.openFocusSplit', async () => {
      await vscode.commands.executeCommand('workbench.action.closeAuxiliaryBar');
      await vscode.commands.executeCommand('markdown.showPreviewToSide');
    }),
    vscode.commands.registerCommand('mdPreviewToolbar.returnToAi', async () => {
      const activeInput = vscode.window.tabGroups.activeTabGroup?.activeTab?.input;
      if (!(activeInput instanceof vscode.TabInputCustom)) {
        await vscode.commands.executeCommand('workbench.action.closeActiveEditor');
      }
      await vscode.commands.executeCommand('workbench.action.toggleAuxiliaryBar');
    }),
    vscode.commands.registerCommand('mdPreviewToolbar.commentForSelection', async () => {
      const editor = vscode.window.activeTextEditor;
      if (!editor || editor.selection.isEmpty) {
        vscode.window.showInformationMessage('請先在編輯器反白要批註的文字段落');
        return;
      }
      await vscode.commands.executeCommand('antigravity.commentForSelection');
    }),
    vscode.commands.registerCommand('mdPreviewToolbar.toggleInlineDiff', async () => {
      await vscode.commands.executeCommand('antigravity.toggleInlineDiff');
    })
  );
}

function deactivate() {}

module.exports = { activate, deactivate };
