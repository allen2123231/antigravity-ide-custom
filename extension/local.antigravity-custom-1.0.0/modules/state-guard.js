'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const vscode = require('vscode');

const TARGET_KEY = 'google.google-antigravity';
const JETSKI_ARRAY_KEYS = ['jetski.pendingInlineEdits'];
const JETSKI_OBJECT_KEYS = [
  'jetski.reviewedContents',
  'jetski.contentSnapshots',
  'jetski.resolvedHunks'
];

const WARN_STATE_BYTES = 2 * 1024 * 1024; // 2 MB for google.google-antigravity
const WARN_PENDING_BYTES = 1 * 1024 * 1024; // 1 MB for jetski.pendingInlineEdits
const WARN_DB_FILE_BYTES = 15 * 1024 * 1024; // 15 MB for state.vscdb file size
const STARTUP_DELAY_MS = 8000;
const POLL_INTERVAL_MS = 10 * 60 * 1000; // 10 minutes
const WARN_COOLDOWN_MS = 30 * 60 * 1000; // 30 minutes
const MAX_GUARD_BACKUPS = 2;

let startupTimer = null;
let pollTimer = null;
let lastCheckedSig = '';
let lastWarnAt = 0;
let lastWarnBytes = 0;
let dismissedForSession = false;

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function getWorkspaceDbPath(context) {
  const storagePath = context && context.storageUri ? context.storageUri.fsPath : '';
  if (!storagePath) return null;
  const wsDir = path.dirname(storagePath);
  if (!wsDir || !fs.existsSync(wsDir)) return null;
  const dbPath = path.join(wsDir, 'state.vscdb');
  return fs.existsSync(dbPath) ? dbPath : null;
}

function getDatabaseSync() {
  try {
    const sqlite = require('node:sqlite');
    return sqlite && sqlite.DatabaseSync ? sqlite.DatabaseSync : null;
  } catch {
    return null;
  }
}

function inspectStateDb(dbPath) {
  if (!dbPath || !fs.existsSync(dbPath)) return null;
  const stat = fs.statSync(dbPath);
  const sig = `${stat.size}:${Math.floor(stat.mtimeMs)}`;
  const result = {
    dbPath,
    sig,
    fileBytes: stat.size,
    stateBytes: 0,
    pendingBytes: 0,
    pendingCount: 0,
    reviewedBytes: 0,
    reviewedCount: 0,
    snapshotsBytes: 0,
    hunksBytes: 0,
    topEntries: [],
    needsAttention: false
  };

  const DatabaseSync = getDatabaseSync();
  if (!DatabaseSync) {
    result.needsAttention = result.fileBytes >= WARN_DB_FILE_BYTES;
    return result;
  }

  let db = null;
  try {
    db = new DatabaseSync(dbPath, { readOnly: true });
    const row = db.prepare('SELECT value FROM ItemTable WHERE key = ?').get(TARGET_KEY);
    if (row && typeof row.value === 'string') {
      result.stateBytes = Buffer.byteLength(row.value, 'utf8');
      try {
        const parsed = JSON.parse(row.value);
        const pending = parsed['jetski.pendingInlineEdits'];
        if (Array.isArray(pending)) {
          result.pendingCount = pending.length;
          result.pendingBytes = Buffer.byteLength(JSON.stringify(pending), 'utf8');
          for (const item of pending) {
            const sz = Buffer.byteLength(JSON.stringify(item || {}), 'utf8');
            const uri = (item && (item.fileUri || item.uri || item.filePath)) || '(unknown)';
            result.topEntries.push({
              kind: 'pendingInlineEdit',
              label: path.basename(String(uri)),
              bytes: sz
            });
          }
        }
        const reviewed = parsed['jetski.reviewedContents'];
        if (reviewed && typeof reviewed === 'object' && !Array.isArray(reviewed)) {
          const keys = Object.keys(reviewed);
          result.reviewedCount = keys.length;
          result.reviewedBytes = Buffer.byteLength(JSON.stringify(reviewed), 'utf8');
          for (const k of keys) {
            const sz = Buffer.byteLength(JSON.stringify(reviewed[k] || ''), 'utf8');
            result.topEntries.push({
              kind: 'reviewedContent',
              label: path.basename(k),
              bytes: sz
            });
          }
        }
        if (parsed['jetski.contentSnapshots']) {
          result.snapshotsBytes = Buffer.byteLength(JSON.stringify(parsed['jetski.contentSnapshots']), 'utf8');
        }
        if (parsed['jetski.resolvedHunks']) {
          result.hunksBytes = Buffer.byteLength(JSON.stringify(parsed['jetski.resolvedHunks']), 'utf8');
        }
      } catch {
        // Malformed JSON still counted by raw stateBytes
      }
    }
  } catch (err) {
    console.warn('[agy-state-guard] Read-only inspect failed:', err && err.message ? err.message : err);
  } finally {
    if (db) {
      try { db.close(); } catch { /* ignore */ }
    }
  }

  result.topEntries.sort((a, b) => b.bytes - a.bytes);
  result.topEntries = result.topEntries.slice(0, 6);
  result.needsAttention =
    result.stateBytes >= WARN_STATE_BYTES ||
    result.pendingBytes >= WARN_PENDING_BYTES ||
    result.fileBytes >= WARN_DB_FILE_BYTES;

  return result;
}

function buildRelayScriptSource() {
  return `'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { DatabaseSync } = require('node:sqlite');

const dbPath = process.env.AGY_GUARD_DB_PATH;
const ideExe = process.env.AGY_GUARD_IDE_EXE;
const folderPath = process.env.AGY_GUARD_FOLDER_PATH || '';
const maxBackups = Number(process.env.AGY_GUARD_MAX_BACKUPS || '2');
const targetKey = 'google.google-antigravity';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function pruneOldBackups(wsDir) {
  try {
    const baks = fs.readdirSync(wsDir)
      .filter((f) => f.startsWith('state.vscdb.bak-guard-'))
      .map((f) => {
        const full = path.join(wsDir, f);
        return { full, mtime: fs.statSync(full).mtimeMs };
      })
      .sort((a, b) => b.mtime - a.mtime);
    for (const old of baks.slice(maxBackups)) {
      try { fs.unlinkSync(old.full); } catch {}
    }
  } catch {}
}

function cleanDatabaseOnce() {
  const wsDir = path.dirname(dbPath);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const bakPath = path.join(wsDir, 'state.vscdb.bak-guard-' + stamp);

  const db = new DatabaseSync(dbPath);
  try {
    db.exec('PRAGMA busy_timeout = 1500;');
    db.exec('BEGIN IMMEDIATE;');
    const row = db.prepare('SELECT value FROM ItemTable WHERE key = ?').get(targetKey);
    if (row && typeof row.value === 'string') {
      fs.copyFileSync(dbPath, bakPath);
      const parsed = JSON.parse(row.value);
      const cleaned = {};
      if (parsed.lastConversationId !== undefined) {
        cleaned.lastConversationId = parsed.lastConversationId;
      }
      cleaned['jetski.pendingInlineEdits'] = [];
      cleaned['jetski.reviewedContents'] = {};
      cleaned['jetski.contentSnapshots'] = {};
      cleaned['jetski.resolvedHunks'] = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (!(k in cleaned)) cleaned[k] = v;
      }
      db.prepare('UPDATE ItemTable SET value = ? WHERE key = ?').run(JSON.stringify(cleaned), targetKey);
    }
    db.exec('COMMIT;');
    db.exec('VACUUM;');
  } catch (err) {
    try { db.exec('ROLLBACK;'); } catch {}
    throw err;
  } finally {
    try { db.close(); } catch {}
  }

  pruneOldBackups(wsDir);
}

async function main() {
  if (!dbPath || !fs.existsSync(dbPath)) return;
  // Wait for Antigravity IDE window to close gracefully and flush its final state.vscdb write
  await sleep(2200);

  let cleaned = false;
  for (let attempt = 0; attempt < 25; attempt++) {
    try {
      cleanDatabaseOnce();
      cleaned = true;
      break;
    } catch {
      await sleep(700);
    }
  }

  if (cleaned && ideExe && fs.existsSync(ideExe)) {
    await sleep(400);
    const args = folderPath ? [folderPath] : [];
    const child = spawn(ideExe, args, {
      detached: true,
      stdio: 'ignore',
      windowsHide: false
    });
    child.unref();
  }
}

main().catch(() => {});
`;
}

function resolveIdeExecutablePath() {
  const localAppData = process.env.LOCALAPPDATA || '';
  const defaultExe = localAppData
    ? path.join(localAppData, 'Programs', 'Antigravity IDE', 'Antigravity IDE.exe')
    : '';
  if (defaultExe && fs.existsSync(defaultExe)) return defaultExe;
  if (process.execPath && /Antigravity IDE\.exe$/i.test(process.execPath) && fs.existsSync(process.execPath)) {
    return process.execPath;
  }
  return '';
}

function launchCleanAndRestartRelay(dbPath) {
  const ideExe = resolveIdeExecutablePath();
  const folder =
    vscode.workspace.workspaceFolders && vscode.workspace.workspaceFolders.length > 0
      ? vscode.workspace.workspaceFolders[0].uri.fsPath
      : '';

  // Prefer IDE's bundled Electron binary in Node mode (guarantees node:sqlite support)
  const runnerExe = process.execPath || 'node';
  const relayCode = buildRelayScriptSource();
  const child = spawn(runnerExe, ['-e', relayCode], {
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: '1',
      AGY_GUARD_DB_PATH: dbPath,
      AGY_GUARD_IDE_EXE: ideExe,
      AGY_GUARD_FOLDER_PATH: folder,
      AGY_GUARD_MAX_BACKUPS: String(MAX_GUARD_BACKUPS)
    }
  });
  child.unref();
}

async function showDetailsModal(info) {
  const lines = [
    `狀態庫檔案大小：${formatBytes(info.fileBytes)}`,
    `google.google-antigravity 總大小：${formatBytes(info.stateBytes)}`,
    `・待審閱行內 Diff (pendingInlineEdits)：${formatBytes(info.pendingBytes)}（${info.pendingCount} 筆）`,
    `・審閱全文快取 (reviewedContents)：${formatBytes(info.reviewedBytes)}（${info.reviewedCount} 筆）`,
    `・快照 / Hunks：${formatBytes(info.snapshotsBytes + info.hunksBytes)}`
  ];
  if (info.topEntries.length > 0) {
    lines.push('', '前幾大佔用項目：');
    for (const entry of info.topEntries) {
      lines.push(`- ${entry.label} (${entry.kind}): ${formatBytes(entry.bytes)}`);
    }
  }
  const choice = await vscode.window.showInformationMessage(
    info.needsAttention
      ? 'Antigravity IDE 工作區狀態庫已超過警戒值，建議清理行內 Diff 快取以防卡死。'
      : 'Antigravity IDE 工作區狀態庫目前正常。',
    { modal: true, detail: lines.join('\n') },
    '清理並重啟 IDE'
  );
  if (choice === '清理並重啟 IDE') {
    await runCleanAndRestartFlow(info);
  }
}

async function runCleanAndRestartFlow(existingInfo, context) {
  const info = existingInfo || inspectStateDb(getWorkspaceDbPath(context));
  if (!info) {
    vscode.window.showInformationMessage('目前視窗未開啟本機工作區，無需清理狀態庫。');
    return;
  }

  const confirm = await vscode.window.showWarningMessage(
    `即將備份並清理此工作區的行內 Diff 快取（目前 ${formatBytes(info.stateBytes)}，檔案 ${formatBytes(info.fileBytes)}），接著關閉並自動重啟 Antigravity IDE。`,
    {
      modal: true,
      detail: '只會清空 jetski 待審閱 Diff 快取並執行 VACUUM，完全不會刪除硬碟上的任何程式碼或對話紀錄。請先確認已儲存未存檔的編輯器分頁。'
    },
    '確認清理並重啟'
  );

  if (confirm !== '確認清理並重啟') return;

  try {
    launchCleanAndRestartRelay(info.dbPath);
    await vscode.commands.executeCommand('workbench.action.closeWindow');
  } catch (err) {
    vscode.window.showErrorMessage(`啟動清理重啟流程失敗：${err && err.message ? err.message : String(err)}`);
  }
}

async function checkAndNotify(context, { manual = false } = {}) {
  const dbPath = getWorkspaceDbPath(context);
  if (!dbPath) {
    if (manual) {
      vscode.window.showInformationMessage('目前視窗未開啟本機工作區，找不到對應的 state.vscdb。');
    }
    return;
  }

  try {
    const stat = fs.statSync(dbPath);
    const sig = `${stat.size}:${Math.floor(stat.mtimeMs)}`;
    if (!manual && sig === lastCheckedSig) {
      return;
    }
    lastCheckedSig = sig;
  } catch {
    return;
  }

  const info = inspectStateDb(dbPath);
  if (!info) return;

  if (manual) {
    await showDetailsModal(info);
    return;
  }

  if (!info.needsAttention) return;

  const now = Date.now();
  const significantGrowth = lastWarnBytes > 0 && info.stateBytes >= lastWarnBytes * 1.5;
  if (dismissedForSession && !significantGrowth) return;
  if (!significantGrowth && now - lastWarnAt < WARN_COOLDOWN_MS) return;

  lastWarnAt = now;
  lastWarnBytes = Math.max(info.stateBytes, info.fileBytes);

  const summary =
    info.pendingBytes >= WARN_PENDING_BYTES
      ? `偵測到 ${info.pendingCount} 筆待審閱行內 Diff 達 ${formatBytes(info.pendingBytes)}（狀態庫 ${formatBytes(info.fileBytes)}），可能導致 IDE 同步 Diff 卡死。`
      : `偵測到工作區狀態庫膨脹至 ${formatBytes(info.fileBytes)}（擴充套件狀態 ${formatBytes(info.stateBytes)}），建議清理以防 IDE 卡頓。`;

  const action = await vscode.window.showWarningMessage(
    summary,
    '安全清理並重啟 IDE',
    '檢視詳情',
    '本次忽略'
  );

  if (action === '安全清理並重啟 IDE') {
    await runCleanAndRestartFlow(info, context);
  } else if (action === '檢視詳情') {
    await showDetailsModal(info);
  } else if (action === '本次忽略') {
    dismissedForSession = true;
  }
}

function activate(context) {
  context.subscriptions.push(
    vscode.commands.registerCommand('agyStateGuard.inspectNow', () => {
      return checkAndNotify(context, { manual: true });
    }),
    vscode.commands.registerCommand('agyStateGuard.cleanAndRestart', () => {
      return runCleanAndRestartFlow(null, context);
    })
  );

  startupTimer = setTimeout(() => {
    startupTimer = null;
    checkAndNotify(context, { manual: false }).catch(() => {});
  }, STARTUP_DELAY_MS);

  pollTimer = setInterval(() => {
    checkAndNotify(context, { manual: false }).catch(() => {});
  }, POLL_INTERVAL_MS);
}

function deactivate() {
  if (startupTimer) {
    clearTimeout(startupTimer);
    startupTimer = null;
  }
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}

module.exports = {
  activate,
  deactivate,
  inspectStateDb,
  buildRelayScriptSource
};
