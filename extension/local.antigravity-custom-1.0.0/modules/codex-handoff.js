'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const vscode = require('vscode');

const prefix = 'agyCodexHandoff.';
const template = [
  '# Codex 計畫', '', '## 目標', '', '## 範圍與禁區', '',
  '## 實作步驟 Checklist', '- [ ] ', '', '## 驗收指令', '',
  '## Codex 執行回報', ''
].join('\n');
const prompt = '請嚴格依照附加的計畫檔逐步實作，不要修改允許範圍以外的檔案；完成後執行計畫中的驗收指令，並將修改摘要與測試結果回填至計畫檔最下方的「Codex 執行回報」區塊。';

function workspaceRoot() {
  const root = vscode.workspace.workspaceFolders?.[0]?.uri;
  if (!root || root.scheme !== 'file') {
    vscode.window.showWarningMessage('請先開啟本機工作區資料夾。');
    return;
  }
  return root.fsPath;
}

async function showPlan(file) {
  const document = await vscode.workspace.openTextDocument(vscode.Uri.file(file));
  await vscode.window.showTextDocument(document, { preserveFocus: false });
}

async function initPlanFile() {
  const root = workspaceRoot();
  if (!root) return;
  const file = path.join(root, '.codex', 'PLAN.md');
  await fs.mkdir(path.dirname(file), { recursive: true });
  try {
    await fs.writeFile(file, template, { flag: 'wx', encoding: 'utf8' });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
  const exclude = path.join(root, '.git', 'info', 'exclude');
  try {
    const data = await fs.readFile(exclude, 'utf8');
    if (!data.split(/\r?\n/).includes('.codex/')) {
      const newline = data.includes('\r\n') ? '\r\n' : '\n';
      await fs.appendFile(exclude, (data && !data.endsWith('\n') ? newline : '') + '.codex/' + newline, 'utf8');
    }
  } catch (error) {
    if (!['ENOENT', 'ENOTDIR'].includes(error.code)) throw error;
  }
  await showPlan(file);
  return true;
}

async function codex(command) {
  try {
    await vscode.commands.executeCommand('chatgpt.' + command);
    return true;
  } catch (error) {
    vscode.window.showErrorMessage('請確認已安裝並啟用 Codex 擴充套件 openai.chatgpt。' + error.message);
    return false;
  }
}

async function sendPlanToCodex() {
  const doc = vscode.window.activeTextEditor?.document;
  if (doc && (doc.languageId === 'markdown' || path.extname(doc.fileName).toLowerCase() === '.md')) {
    if (!(await doc.save())) {
      vscode.window.showWarningMessage('計畫檔尚未儲存，請儲存後再交棒。');
      return;
    }
  } else {
    const root = workspaceRoot();
    if (!root) return;
    const file = path.join(root, '.codex', 'PLAN.md');
    try {
      await fs.access(file);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      if (await vscode.commands.executeCommand(prefix + 'initPlanFile')) {
        vscode.window.showInformationMessage('已建立計畫檔，請填寫後再交棒給 Codex。');
      }
      return;
    }
    await showPlan(file);
  }
  if (!(await codex('addFileToThread'))) return;
  await vscode.env.clipboard.writeText(prompt);
  if (await codex('openSidebar')) {
    vscode.window.showInformationMessage('已將計畫檔送入 Codex，請於 Codex 輸入框按 Ctrl+V + Enter 開工');
  }
}

async function sendContextToCodex() {
  const editor = vscode.window.activeTextEditor;
  if (editor && !(await codex(editor.selection.isEmpty ? 'addFileToThread' : 'addToThread'))) return;
  await codex('openSidebar');
}

async function focusAgentSidebar() {
  for (const command of ['antigravity.agentSidePanel.focus', 'antigravity.openChatView', 'antigravity.toggleChatFocus']) {
    try {
      await vscode.commands.executeCommand(command);
      return;
    } catch {
      // 不同 IDE 版本可能只提供後面的指令。
    }
  }
  vscode.window.showWarningMessage('無法開啟 Gemini Agent 側欄。');
}

function activate(context) {
  const commands = {
    initPlanFile, sendPlanToCodex, sendContextToCodex, focusAgentSidebar,
    openCodexSidebar: () => codex('openSidebar'),
    openCodexSidePanel: () => codex('newCodexPanel')
  };
  for (const [name, handler] of Object.entries(commands)) {
    context.subscriptions.push(vscode.commands.registerCommand(prefix + name, handler));
  }
  for (const [id, command, priority] of [
    ['bridgeSendToCodex', 'sendContextToCodex', -9987],
    ['bridgeOpenCodex', 'openCodexSidebar', -9986],
    ['bridgeOpenCodexPanel', 'openCodexSidePanel', -9985]
  ]) {
    const item = vscode.window.createStatusBarItem(id, vscode.StatusBarAlignment.Right, priority);
    item.command = prefix + command;
    item.text = '·';
    context.subscriptions.push(item);
    item.show();
  }
}

module.exports = { activate };
