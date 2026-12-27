'use strict';

const mdPreviewToolbar = require('./modules/md-preview-toolbar');
const projectConversations = require('./modules/project-conversations');
const accountSwitcher = require('./modules/account-switcher');
const layoutBridge = require('./modules/layout-bridge');

const codexHandoff = require('./modules/codex-handoff');
const stateGuard = require('./modules/state-guard');

const modules = [
  { name: 'codex-handoff', mod: codexHandoff },
  { name: 'layout-bridge', mod: layoutBridge },
  { name: 'md-preview-toolbar', mod: mdPreviewToolbar },
  { name: 'project-conversations', mod: projectConversations },
  { name: 'account-switcher', mod: accountSwitcher },
  { name: 'state-guard', mod: stateGuard }
];

function activate(context) {
  for (const entry of modules) {
    try {
      if (entry.mod && typeof entry.mod.activate === 'function') {
        entry.mod.activate(context);
      }
    } catch (err) {
      console.error(`[local.antigravity-custom] Failed to activate ${entry.name}:`, err);
    }
  }
}

function deactivate() {
  for (const entry of modules) {
    try {
      if (entry.mod && typeof entry.mod.deactivate === 'function') {
        entry.mod.deactivate();
      }
    } catch (err) {
      console.error(`[local.antigravity-custom] Failed to deactivate ${entry.name}:`, err);
    }
  }
}

module.exports = {
  activate,
  deactivate
};
