'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ANTIGRAVITY_DIR = path.join(os.homedir(), '.gemini', 'antigravity');
const DB_PATH = path.join(ANTIGRAVITY_DIR, 'conversation_summaries.db');
const ANNOTATIONS_DIR = path.join(ANTIGRAVITY_DIR, 'annotations');
const PROJECTS_DIR = path.join(os.homedir(), '.gemini', 'config', 'projects');

/**
 * 將 file:// URI 或本地檔案路徑正規化為可比對的標準路徑。
 * @param {string} input
 * @returns {string}
 */
function normalizeFsPath(input) {
  if (!input || typeof input !== 'string') return '';
  let s = input.trim();
  if (!s) return '';

  if (s.toLowerCase().startsWith('file://')) {
    s = s.slice('file://'.length);
    try {
      s = decodeURIComponent(s);
    } catch (_) {
      // 保留原字串繼續處理
    }
    if (/^\/[a-zA-Z]:/.test(s)) {
      s = s.slice(1);
    }
  }

  s = s.replace(/\\/g, '/').replace(/\/+$/, '');
  if (process.platform === 'win32') {
    s = s.toLowerCase();
  }
  return s;
}

function truncateText(text, maxLen = 80) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '未命名對話';
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1)}…`;
}

function parseWorkspaceUris(raw) {
  if (!raw || typeof raw !== 'string') return [];
  const trimmed = raw.trim();
  if (!trimmed) return [];
  try {
    const parsed = JSON.parse(trimmed);
    if (Array.isArray(parsed)) {
      return parsed.filter((x) => typeof x === 'string' && x.trim().length > 0);
    }
  } catch (_) {
    // 備援處理逗號分隔或單一字串
  }
  if (trimmed.startsWith('[')) return [];
  return [trimmed];
}

function loadProjectsMap(wsSet) {
  const projectNameById = new Map();
  const matchedProjectIds = new Set();
  const matchedProjectNames = [];

  if (!fs.existsSync(PROJECTS_DIR)) {
    return { projectNameById, matchedProjectIds, matchedProjectNames };
  }

  let files = [];
  try {
    files = fs.readdirSync(PROJECTS_DIR).filter((f) => f.endsWith('.json'));
  } catch (_) {
    return { projectNameById, matchedProjectIds, matchedProjectNames };
  }

  for (const file of files) {
    try {
      const raw = fs.readFileSync(path.join(PROJECTS_DIR, file), 'utf8');
      const data = JSON.parse(raw);
      if (!data || !data.id) continue;
      const name = typeof data.name === 'string' ? data.name : '';
      if (name) {
        projectNameById.set(data.id, name);
      }
      const resources = data.projectResources && Array.isArray(data.projectResources.resources)
        ? data.projectResources.resources
        : [];
      const isMatch = resources.some((res) => {
        const norm = normalizeFsPath(res && res.folderUri);
        return norm && wsSet.has(norm);
      });
      if (isMatch) {
        matchedProjectIds.add(data.id);
        if (name) matchedProjectNames.push(name);
      }
    } catch (_) {
      // 略過損壞或無法讀取的專案設定檔
    }
  }

  return { projectNameById, matchedProjectIds, matchedProjectNames };
}

function parseAnnotation(conversationId) {
  const result = { title: '', archived: false, pinned: false, lastUserViewMs: 0 };
  if (!conversationId) return result;
  const p = path.join(ANNOTATIONS_DIR, `${conversationId}.pbtxt`);
  if (!fs.existsSync(p)) return result;

  try {
    const content = fs.readFileSync(p, 'utf8');
    const titleMatch = content.match(/title\s*:\s*"((?:[^"\\]|\\.)*)"/);
    if (titleMatch) {
      result.title = titleMatch[1]
        .replace(/\\"/g, '"')
        .replace(/\\\\/g, '\\')
        .trim();
    }
    result.archived = /\barchived\s*:\s*true\b/.test(content);
    result.pinned = /\bpinned\s*:\s*true\b/.test(content);
    const viewMatch = content.match(
      /\blast_user_view_time\s*:\s*\{\s*seconds\s*:\s*(\d+)(?:\s+nanos\s*:\s*(\d+))?/
    );
    if (viewMatch) {
      const sec = Number(viewMatch[1]) || 0;
      const nanos = Number(viewMatch[2]) || 0;
      result.lastUserViewMs = sec * 1000 + Math.floor(nanos / 1e6);
    }
  } catch (_) {
    // 讀取失敗時退回預設註解
  }
  return result;
}

function querySummariesViaNodeSqlite(dbPath) {
  const { DatabaseSync } = require('node:sqlite');
  const db = new DatabaseSync(dbPath, { readOnly: true });
  try {
    const stmt = db.prepare(`
      SELECT conversation_id, title, preview, step_count, last_modified_time,
             workspace_uris, status, project_id, parent_conversation_id, not_fully_idle
      FROM conversation_summaries
      WHERE parent_conversation_id = ''
      ORDER BY last_modified_time DESC
    `);
    return stmt.all();
  } finally {
    db.close();
  }
}

function querySummariesViaPython(dbPath) {
  const pyScript = [
    'import json, sqlite3, sys',
    'conn = sqlite3.connect(f"file:{sys.argv[1]}?mode=ro", uri=True)',
    'conn.row_factory = sqlite3.Row',
    'rows = conn.execute("""',
    '  SELECT conversation_id, title, preview, step_count, last_modified_time,',
    '         workspace_uris, status, project_id, parent_conversation_id, not_fully_idle',
    '  FROM conversation_summaries',
    "  WHERE parent_conversation_id = ''",
    '  ORDER BY last_modified_time DESC',
    '""").fetchall()',
    'print(json.dumps([dict(r) for r in rows], ensure_ascii=False))',
    'conn.close()'
  ].join('\n');

  const out = execFileSync('python', ['-c', pyScript, dbPath], {
    encoding: 'utf8',
    windowsHide: true,
    timeout: 5000
  });
  return JSON.parse(out || '[]');
}

function querySummaries(dbPath) {
  if (!fs.existsSync(dbPath)) return [];
  try {
    return querySummariesViaNodeSqlite(dbPath);
  } catch (_) {
    try {
      return querySummariesViaPython(dbPath);
    } catch (_) {
      return [];
    }
  }
}

function parseTimestampMs(rawTime) {
  if (!rawTime) return 0;
  const s = String(rawTime).trim().replace(' ', 'T');
  const ms = Date.parse(s);
  return Number.isFinite(ms) ? ms : 0;
}

/**
 * 依目前開啟的工作區路徑載入並分類本機對話清單。
 * @param {string[]} workspaceFsPaths
 * @param {{ includeArchived?: boolean, otherLimit?: number }} [options]
 */
function loadConversations(workspaceFsPaths = [], options = {}) {
  const includeArchived = Boolean(options.includeArchived);
  const otherLimit = typeof options.otherLimit === 'number' ? options.otherLimit : 20;

  const wsSet = new Set(
    (Array.isArray(workspaceFsPaths) ? workspaceFsPaths : [])
      .map(normalizeFsPath)
      .filter(Boolean)
  );

  const { projectNameById, matchedProjectIds, matchedProjectNames } = loadProjectsMap(wsSet);
  const rows = querySummaries(DB_PATH);

  // 第二階段比對：若某專案未建 JSON，但 DB 中有同 project_id 且 workspace_uris 符合目前工作區，亦納入該 project_id
  const rowParsedUris = new Map();
  for (const row of rows) {
    const uris = parseWorkspaceUris(row.workspace_uris).map(normalizeFsPath).filter(Boolean);
    rowParsedUris.set(row.conversation_id, uris);
    if (
      wsSet.size > 0 &&
      row.project_id &&
      row.project_id !== 'outside-of-project' &&
      uris.some((u) => wsSet.has(u))
    ) {
      matchedProjectIds.add(row.project_id);
    }
  }

  const projectConversations = [];
  const otherConversations = [];

  for (const row of rows) {
    const id = row.conversation_id;
    if (!id) continue;

    const ann = parseAnnotation(id);
    if (!includeArchived && ann.archived) continue;

    const uris = rowParsedUris.get(id) || [];
    const isCurrentProject = wsSet.size > 0 && (
      (row.project_id && matchedProjectIds.has(row.project_id)) ||
      uris.some((u) => wsSet.has(u))
    );

    const displayTitle = truncateText(ann.title || row.title || row.preview || '未命名對話', 80);
    const updatedAtMs = parseTimestampMs(row.last_modified_time);
    const isRunning = String(row.status || '').includes('RUNNING') &&
      updatedAtMs > 0 &&
      (Date.now() - updatedAtMs) < 10 * 60 * 1000;
    const projectName = projectNameById.get(row.project_id) ||
      (row.project_id === 'outside-of-project' ? '全域' : '');

    const conv = {
      id,
      displayTitle,
      fullTitle: ann.title || row.title || row.preview || '未命名對話',
      preview: truncateText(row.preview || '', 120),
      stepCount: Number(row.step_count) || 0,
      lastModifiedTime: row.last_modified_time || '',
      updatedAtMs,
      projectId: row.project_id || '',
      projectName,
      isCurrentProject,
      isRunning,
      pinned: ann.pinned,
      archived: ann.archived,
      lastUserViewMs: ann.lastUserViewMs || 0
    };

    if (isCurrentProject) {
      projectConversations.push(conv);
    } else {
      otherConversations.push(conv);
    }
  }

  const sortConversations = (a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return b.updatedAtMs - a.updatedAtMs;
  };

  projectConversations.sort(sortConversations);
  otherConversations.sort(sortConversations);

  let recentViewedId = '';
  let recentViewedAtMs = 0;
  for (const conv of projectConversations) {
    if (conv.archived) continue;
    const score = conv.lastUserViewMs || 0;
    if (score > recentViewedAtMs) {
      recentViewedAtMs = score;
      recentViewedId = conv.id;
    }
  }
  if (!recentViewedId) {
    const firstActive = projectConversations.find((c) => !c.archived);
    if (firstActive) {
      recentViewedId = firstActive.id;
      recentViewedAtMs = firstActive.updatedAtMs || 0;
    }
  }

  const workspaceNames = (Array.isArray(workspaceFsPaths) ? workspaceFsPaths : [])
    .map((p) => path.basename(String(p || '')))
    .filter(Boolean);
  const workspaceKey = [...wsSet].sort().join('|');

  return {
    projectConversations,
    otherConversations: otherConversations.slice(0, otherLimit),
    matchedProjectNames,
    workspaceNames,
    workspaceKey,
    recentViewedId,
    recentViewedAtMs
  };
}

function assertValidConversationId(conversationId) {
  if (typeof conversationId !== 'string' || !/^[a-zA-Z0-9_-]{8,80}$/.test(conversationId)) {
    throw new Error('無效的 conversationId');
  }
}

/**
 * 將對話的封存狀態安全寫回 annotations/<conversationId>.pbtxt，保留既有欄位。
 * @param {string} conversationId
 * @param {boolean} archived
 */
function setConversationArchived(conversationId, archived) {
  assertValidConversationId(conversationId);
  fs.mkdirSync(ANNOTATIONS_DIR, { recursive: true });
  const targetPath = path.join(ANNOTATIONS_DIR, `${conversationId}.pbtxt`);
  let content = '';
  if (fs.existsSync(targetPath)) {
    content = fs.readFileSync(targetPath, 'utf8');
  }

  // 移除既有 archived 與 archival_status_timestamp，保留其餘欄位（title、pinned、last_user_view_time 等）
  let cleaned = content
    .replace(/\barchival_status_timestamp\s*:\s*\{[^}]*\}/g, ' ')
    .replace(/\barchived\s*:\s*(?:true|false)\b/g, ' ')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s+$/g, '')
    .trim();

  if (archived) {
    const sec = Math.floor(Date.now() / 1000);
    const suffix = `archived:true archival_status_timestamp:{seconds:${sec} nanos:0}`;
    cleaned = cleaned ? `${cleaned} ${suffix}` : suffix;
  }

  const finalText = cleaned ? `${cleaned}\n` : '';
  const tmpPath = `${targetPath}.tmp-${process.pid}-${Date.now()}`;
  fs.writeFileSync(tmpPath, finalText, 'utf8');
  fs.renameSync(tmpPath, targetPath);

  return { ok: true, archived: Boolean(archived) };
}

function cleanUserInputContent(raw) {
  let text = String(raw || '');
  const reqMatch = text.match(/<USER_REQUEST>([\s\S]*?)<\/USER_REQUEST>/);
  if (reqMatch) {
    return reqMatch[1].trim();
  }
  text = text
    .replace(/<ADDITIONAL_METADATA>[\s\S]*?<\/ADDITIONAL_METADATA>/g, '')
    .replace(/<USER_SETTINGS_CHANGE>[\s\S]*?<\/USER_SETTINGS_CHANGE>/g, '')
    .trim();
  return text;
}

/**
 * 讀取指定對話的逐字稿 (transcript.jsonl) 與頂層產出物清單。
 * @param {string} conversationId
 * @param {{ limit?: number }} [options]
 */
function loadConversationTranscript(conversationId, options = {}) {
  assertValidConversationId(conversationId);
  const limit = typeof options.limit === 'number' && options.limit > 0 ? options.limit : 80;
  const brainConvDir = path.join(ANTIGRAVITY_DIR, 'brain', conversationId);
  const transcriptPath = path.join(brainConvDir, '.system_generated', 'logs', 'transcript.jsonl');

  const artifacts = [];
  if (fs.existsSync(brainConvDir)) {
    try {
      const entries = fs.readdirSync(brainConvDir, { withFileTypes: true });
      for (const ent of entries) {
        if (!ent.isFile()) continue;
        if (ent.name.startsWith('.') || ent.name.endsWith('.metadata.json')) continue;
        artifacts.push({
          name: ent.name,
          fsPath: path.join(brainConvDir, ent.name),
          ext: path.extname(ent.name).toLowerCase()
        });
      }
    } catch (_) {
      // 忽略產出目錄讀取錯誤
    }
  }

  if (!fs.existsSync(transcriptPath)) {
    return { exists: false, turns: [], totalTurns: 0, artifacts };
  }

  const rawLines = fs.readFileSync(transcriptPath, 'utf8').split(/\r?\n/);
  const turns = [];

  for (const line of rawLines) {
    if (!line || !line.trim()) continue;
    let obj;
    try {
      obj = JSON.parse(line);
    } catch (_) {
      continue;
    }
    if (!obj || typeof obj !== 'object') continue;

    if (obj.type === 'USER_INPUT') {
      const text = cleanUserInputContent(obj.content);
      if (!text) continue;
      turns.push({
        role: 'user',
        content: text,
        createdAt: obj.created_at || '',
        stepIndex: typeof obj.step_index === 'number' ? obj.step_index : null
      });
    } else if (obj.type === 'PLANNER_RESPONSE' || (obj.source === 'MODEL' && typeof obj.content === 'string' && obj.content.trim().length > 0)) {
      const content = String(obj.content || '').trim();
      const toolCounts = new Map();
      if (Array.isArray(obj.tool_calls)) {
        for (const tc of obj.tool_calls) {
          const name = (tc && (tc.name || (tc.function && tc.function.name))) || '';
          if (name) toolCounts.set(name, (toolCounts.get(name) || 0) + 1);
        }
      }
      const toolNames = [];
      for (const [name, count] of toolCounts.entries()) {
        toolNames.push(count > 1 ? `${name} ×${count}` : name);
      }
      if (!content && toolNames.length === 0) continue;
      turns.push({
        role: 'assistant',
        content,
        createdAt: obj.created_at || '',
        model: obj.model || '',
        stepIndex: typeof obj.step_index === 'number' ? obj.step_index : null,
        toolNames
      });
    }
  }

  const totalTurns = turns.length;
  const sliced = totalTurns > limit ? turns.slice(totalTurns - limit) : turns;

  return {
    exists: true,
    turns: sliced,
    totalTurns,
    artifacts
  };
}

module.exports = {
  ANTIGRAVITY_DIR,
  DB_PATH,
  ANNOTATIONS_DIR,
  PROJECTS_DIR,
  normalizeFsPath,
  loadConversations,
  setConversationArchived,
  loadConversationTranscript
};
