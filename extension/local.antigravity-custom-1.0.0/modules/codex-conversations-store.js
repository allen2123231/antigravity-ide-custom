'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { fileURLToPath } = require('node:url');
const { spawnSync } = require('node:child_process');

const CODEX_DIR = path.join(os.homedir(), '.codex');
const CODEX_DB_PATH = path.join(CODEX_DIR, 'state_5.sqlite');
const emptyTranscript = () => ({ exists: false, turns: [], totalTurns: 0, artifacts: [] });

function normalizeCodexPath(input) {
  let value = String(input || '').trim();
  if (/^file:\/\//i.test(value)) {
    try {
      value = fileURLToPath(value);
    } catch {
      value = value.replace(/^file:\/\//i, '').replace(/^\/(?=[a-z]:)/i, '');
    }
  }
  value = value.replace(/\\/g, '/').replace(/^\/\/\?\/UNC\//i, '//').replace(/^\/\/\?\//, '')
    .replace(/\/{2,}/g, (_, index) => index === 0 ? '//' : '/');
  if (value !== '/') value = value.replace(/\/+$/, '');
  return process.platform === 'win32' ? value.toLowerCase() : value;
}

function readThreads() {
  let DatabaseSync;
  try {
    ({ DatabaseSync } = require('node:sqlite'));
  } catch {
    const script = [
      'import json, pathlib, sqlite3, sys',
      'uri = pathlib.Path(sys.argv[1]).resolve().as_uri() + "?mode=ro"',
      'db = sqlite3.connect(uri, uri=True)',
      'try:',
      '    db.row_factory = sqlite3.Row',
      '    cols = {r[1] for r in db.execute("PRAGMA table_info(threads)")}',
      '    sort = "COALESCE(updated_at_ms, updated_at * 1000)" if "updated_at_ms" in cols else "updated_at"',
      '    print(json.dumps([dict(r) for r in db.execute("SELECT * FROM threads ORDER BY " + sort + " DESC")]))',
      'finally:',
      '    db.close()'
    ].join('\n');
    const interpreters = process.platform === 'win32' ? [['python'], ['py', '-3']] : [['python3'], ['python']];
    for (const [command, ...args] of interpreters) {
      const result = spawnSync(command, [...args, '-c', script, CODEX_DB_PATH], {
        encoding: 'utf8', windowsHide: true, timeout: 5000, maxBuffer: 32 * 1024 * 1024
      });
      if (result.status === 0) return JSON.parse(result.stdout);
    }
    throw new Error('無法使用 Node SQLite 或 Python 狀態資料庫備援。');
  }

  const db = new DatabaseSync(CODEX_DB_PATH, { readOnly: true });
  try {
    const columns = db.prepare('PRAGMA table_info(threads)').all();
    const sort = columns.some(column => column.name === 'updated_at_ms')
      ? 'COALESCE(updated_at_ms, updated_at * 1000)' : 'updated_at';
    return db.prepare('SELECT * FROM threads ORDER BY ' + sort + ' DESC').all();
  } finally {
    db.close();
  }
}

function singleLine(value) {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
}

function truncate(value, limit) {
  return value.length > limit ? value.slice(0, limit - 1) + '…' : value;
}

function loadCodexConversations(workspaceFsPaths, { includeArchived = true, otherLimit = 20 } = {}) {
  const data = { projectConversations: [], otherConversations: [], recentViewedId: '' };
  if (!fs.existsSync(CODEX_DB_PATH)) return data;
  const roots = workspaceFsPaths.map(normalizeCodexPath).filter(Boolean);
  for (const row of readThreads()) {
    if (!row.id || (!includeArchived && row.archived)) continue;
    const cwd = normalizeCodexPath(row.cwd);
    const inProject = roots.some(root => cwd === root || cwd.startsWith(root === '/' ? root : root + '/'));
    if (!inProject && data.otherConversations.length >= otherLimit) continue;
    const title = [row.name, row.title, row.first_user_message, row.preview].map(singleLine).find(Boolean)
      || '未命名 Codex 對話';
    const entry = {
      id: row.id, provider: 'codex', displayTitle: truncate(title, 90), fullTitle: truncate(title, 300),
      preview: truncate(singleLine(row.preview) || singleLine(row.first_user_message), 480),
      stepCount: 0, updatedAtMs: Number(row.updated_at_ms ?? row.updated_at * 1000) || 0,
      projectId: cwd, projectName: path.posix.basename(cwd), isRunning: false,
      pinned: Boolean(row.is_pinned), archived: Boolean(row.archived), model: row.model || '',
      reasoningEffort: row.reasoning_effort || '', rolloutPath: row.rollout_path || '', gitBranch: row.git_branch || ''
    };
    if (inProject) {
      data.projectConversations.push(entry);
      if (!entry.archived && !data.recentViewedId) data.recentViewedId = entry.id;
    } else {
      data.otherConversations.push(entry);
    }
  }
  return data;
}

function messageText(payload) {
  const content = payload.content ?? payload.message ?? payload.text;
  if (typeof content === 'string') return content.trim();
  if (!Array.isArray(content)) return '';
  return content.map(part => typeof part === 'string' ? part : part?.text || '').join('\n').trim();
}

function loadCodexTranscript(threadId, rolloutPath) {
  if (!threadId || !rolloutPath || !fs.existsSync(rolloutPath)) return emptyTranscript();
  let text;
  try {
    text = fs.readFileSync(rolloutPath, 'utf8');
  } catch {
    return emptyTranscript();
  }

  const turns = [];
  let totalTurns = 0;
  let lastMessage;
  let pendingTools = new Set();
  for (const line of text.split(/\r?\n/)) {
    let record;
    try { record = JSON.parse(line); } catch { continue; }
    if (!record || typeof record !== 'object') continue;
    const payload = record.payload || record;
    if (payload.type === 'function_call' || payload.type === 'custom_tool_call') {
      if (typeof payload.name === 'string') pendingTools.add(payload.name);
      continue;
    }
    const role = payload.role || ({ user_message: 'user', agent_message: 'assistant' })[payload.type];
    if (role !== 'user' && role !== 'assistant') continue;
    const content = messageText(payload);
    if (!content || /^(?:<environment_context>|<external_ide_context>|# AGENTS\.md instructions)/.test(content)) continue;
    if (lastMessage?.role === role && lastMessage.content === content && lastMessage.source !== record.type) continue;
    if (role === 'user' && pendingTools.size && lastMessage?.role === 'assistant') {
      lastMessage.toolNames = [...new Set([...lastMessage.toolNames, ...pendingTools])];
      pendingTools.clear();
    }
    lastMessage = {
      role, content, source: record.type, createdAt: record.timestamp || payload.timestamp || '',
      toolNames: role === 'assistant' ? [...pendingTools] : []
    };
    if (role === 'assistant') pendingTools = new Set();
    totalTurns += 1;
    turns.push(lastMessage);
    if (turns.length > 80) turns.shift();
  }
  if (pendingTools.size) {
    const assistant = turns.findLast(turn => turn.role === 'assistant');
    if (assistant) assistant.toolNames = [...new Set([...assistant.toolNames, ...pendingTools])];
  }
  return { exists: true, turns: turns.map(({ source, ...turn }) => turn), totalTurns, artifacts: [] };
}

module.exports = { CODEX_DIR, CODEX_DB_PATH, loadCodexConversations, loadCodexTranscript, normalizeCodexPath };
