'use strict';

const crypto = require('node:crypto');
const vscode = require('vscode');
const { loadCodexTranscript } = require('./codex-conversations-store');
const { loadConversationTranscript } = require('./conversations-store');

function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatContentHtml(raw) {
  const text = String(raw || '');
  const parts = [];
  const fenceRe = /```([a-zA-Z0-9_+-]*)\r?\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match;

  while ((match = fenceRe.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ type: 'text', value: text.slice(lastIndex, match.index) });
    }
    parts.push({ type: 'code', lang: match[1] || '', value: match[2] });
    lastIndex = fenceRe.lastIndex;
  }
  if (lastIndex < text.length) {
    parts.push({ type: 'text', value: text.slice(lastIndex) });
  }

  return parts.map((part) => {
    if (part.type === 'code') {
      const langBadge = part.lang ? `<div class="code-lang">${escapeHtml(part.lang)}</div>` : '';
      return `<pre class="code-block">${langBadge}<code>${escapeHtml(part.value)}</code></pre>`;
    }
    let escaped = escapeHtml(part.value);
    escaped = escaped.replace(/`([^`\n]+)`/g, '<code class="inline-code">$1</code>');
    escaped = escaped.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
    escaped = escaped.replace(/\r?\n/g, '<br>');
    return `<div class="prose-seg">${escaped}</div>`;
  }).join('');
}

function formatTime(iso) {
  if (!iso) return '';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  return new Date(ms).toLocaleString('zh-TW', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
}

function buildReaderFragments(meta, transcript, provider) {
  const isCodex = provider === 'codex';
  const promoteLabel = isCodex ? '← 切到左側 Codex 檢視完整內容' : '← 切至左側對話';
  const title = meta && meta.fullTitle ? meta.fullTitle : '對話唯讀對照';
  const projectLabel = (meta && meta.projectName) || '專案對話';
  const stepCount = meta && typeof meta.stepCount === 'number' ? meta.stepCount : 0;
  const archived = Boolean(meta && meta.archived);
  const preview = (meta && meta.preview) || '';

  const artifactsHtml = transcript.artifacts.length > 0
    ? `
      <div class="artifacts-bar">
        <span class="artifacts-label">產出檔案</span>
        ${transcript.artifacts.map((art) => `
          <button type="button" class="artifact-pill" data-open-artifact="${escapeHtml(art.fsPath)}">
            ${escapeHtml(art.name)}
          </button>
        `).join('')}
      </div>
    `
    : '';

  let timelineHtml = '';
  if (!transcript.exists || transcript.turns.length === 0) {
    timelineHtml = `
      <div class="empty-card">
        <div class="empty-title">此對話尚無本機逐字稿紀錄</div>
        ${preview ? `<p class="empty-preview">${escapeHtml(preview)}</p>` : ''}
        <button type="button" class="btn-primary" data-cmd="promoteToLeft">${isCodex ? promoteLabel : '← 切到左側 Agent 檢視完整內容'}</button>
      </div>
    `;
  } else {
    const truncatedNote = transcript.totalTurns > transcript.turns.length
      ? `<div class="truncated-note">顯示最近 ${transcript.turns.length} 則輪次（共 ${transcript.totalTurns} 則）</div>`
      : '';
    timelineHtml = truncatedNote + transcript.turns.map((turn) => {
      const isUser = turn.role === 'user';
      const toolsHtml = Array.isArray(turn.toolNames) && turn.toolNames.length > 0
        ? `<div class="tools-row">${turn.toolNames.map((n) => `<span class="tool-badge">${escapeHtml(n)}</span>`).join('')}</div>`
        : '';
      return `
        <article class="turn-card ${isUser ? 'is-user' : 'is-assistant'}">
          <div class="turn-head">
            <span class="turn-role">${isUser ? '使用者' : isCodex ? 'Codex' : 'Antigravity'}</span>
            <span class="turn-meta">
              ${turn.model ? `${escapeHtml(turn.model)} · ` : ''}${escapeHtml(formatTime(turn.createdAt))}
            </span>
          </div>
          ${turn.content ? `<div class="turn-body">${formatContentHtml(turn.content)}</div>` : ''}
          ${toolsHtml}
        </article>
      `;
    }).join('');
  }

  return {
    title,
    promoteLabel,
    metaText: isCodex
      ? [meta?.model || 'Codex', meta?.reasoningEffort, archived ? '已封存' : ''].filter(Boolean).join(' · ')
      : `${projectLabel} · ${stepCount} 步驟${archived ? ' · 已封存' : ''}`,
    archiveLabel: archived ? '解除封存' : '封存',
    artifactsHtml,
    timelineHtml
  };
}

function buildHtml(webview, meta, transcript, provider) {
  const nonce = crypto.randomBytes(16).toString('hex');
  const frag = buildReaderFragments(meta, transcript, provider);

  return `<!DOCTYPE html>
<html lang="zh-Hant">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}';" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(frag.title)}</title>
  <style>
    :root {
      --bg: #2E3440;
      --header-bg: rgba(46, 52, 64, 0.92);
      --surface: rgba(255, 255, 255, 0.035);
      --surface-hover: rgba(255, 255, 255, 0.065);
      --surface-user: rgba(139, 181, 197, 0.07);
      --glass-bg: linear-gradient(180deg, rgba(255, 255, 255, 0.095) 0%, rgba(255, 255, 255, 0.05) 100%);
      --glass-border: rgba(255, 255, 255, 0.12);
      --glass-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.13), 0 2px 6px rgba(0, 0, 0, 0.15);
      --border: rgba(255, 255, 255, 0.08);
      --text: #D8DEE9;
      --text-hi: #F2F5FA;
      --muted: #9AA3B5;
      --accent: #8BB5C5;
      --code-bg: rgba(31, 36, 45, 0.62);
    }
    body.vscode-light {
      --bg: #FDF6E3;
      --header-bg: rgba(253, 246, 227, 0.92);
      --surface: rgba(92, 106, 114, 0.045);
      --surface-hover: rgba(92, 106, 114, 0.08);
      --surface-user: rgba(58, 148, 197, 0.07);
      --glass-bg: linear-gradient(180deg, rgba(255, 255, 255, 0.78) 0%, rgba(255, 255, 255, 0.48) 100%);
      --glass-border: rgba(92, 106, 114, 0.18);
      --glass-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.85), 0 2px 6px rgba(60, 71, 77, 0.10);
      --border: rgba(92, 106, 114, 0.14);
      --text: #4B565C;
      --text-hi: #2D353B;
      --muted: #7A8478;
      --accent: #3A94C5;
      --code-bg: rgba(92, 106, 114, 0.06);
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      background: var(--bg);
      color: var(--text);
      font-family: 'Segoe UI', system-ui, -apple-system, 'Microsoft JhengHei UI', sans-serif;
      font-size: 13px;
      line-height: 1.68;
    }
    .header {
      position: sticky;
      top: 0;
      z-index: 10;
      background: var(--header-bg);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      border-bottom: 1px solid var(--border);
      padding: 12px 24px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .header-top {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .title-group {
      min-width: 0;
      flex: 1;
    }
    .badges {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 3px;
      flex-wrap: wrap;
    }
    .badge-readonly {
      font-size: 11px;
      font-weight: 500;
      padding: 1px 8px;
      border-radius: 999px;
      background: var(--surface);
      color: var(--accent);
      border: 1px solid var(--border);
    }
    .meta-text {
      font-size: 11.5px;
      color: var(--muted);
    }
    h1 {
      margin: 0;
      font-size: 14.5px;
      font-weight: 600;
      color: var(--text-hi);
      word-break: break-word;
    }
    .actions {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }
    button {
      font-family: inherit;
      font-size: 12px;
      cursor: pointer;
      border-radius: 999px;
      height: 26px;
      padding: 0 11px;
      border: 1px solid var(--border);
      background: transparent;
      color: var(--muted);
      font-weight: 500;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      transition: background 140ms ease, color 140ms ease, border-color 140ms ease;
    }
    button:hover {
      background: var(--surface-hover);
      color: var(--text-hi);
    }
    .btn-primary {
      background: var(--glass-bg);
      border-color: var(--glass-border);
      box-shadow: var(--glass-shadow);
      color: var(--text-hi);
    }
    .btn-primary:hover {
      border-color: var(--accent);
    }
    .artifacts-bar {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }
    .artifacts-label {
      font-size: 11.5px;
      color: var(--muted);
    }
    .artifact-pill {
      height: 22px;
      padding: 0 9px;
      border-radius: 999px;
      font-size: 11px;
      background: var(--surface);
      color: var(--text);
    }
    .timeline {
      max-width: 860px;
      margin: 0 auto;
      padding: 18px 24px 36px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .truncated-note {
      text-align: center;
      font-size: 11.5px;
      color: var(--muted);
      padding: 2px 0 6px;
    }
    .turn-card {
      border-radius: 10px;
      padding: 11px 14px;
      border: 1px solid var(--border);
      background: var(--surface);
    }
    .turn-card.is-user {
      background: var(--surface-user);
      border-left: 2.5px solid var(--accent);
    }
    .turn-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 5px;
      font-size: 11.5px;
    }
    .turn-role {
      font-weight: 600;
      color: var(--accent);
    }
    .turn-card.is-user .turn-role {
      color: var(--text-hi);
    }
    .turn-meta {
      color: var(--muted);
      font-size: 11px;
    }
    .turn-body {
      word-break: break-word;
    }
    .prose-seg { margin: 4px 0; }
    .inline-code {
      background: var(--code-bg);
      padding: 1px 5px;
      border-radius: 5px;
      font-family: Consolas, 'Cascadia Code', monospace;
      font-size: 12px;
    }
    .code-block {
      margin: 8px 0;
      padding: 10px 12px;
      border-radius: 8px;
      background: var(--code-bg);
      border: 1px solid var(--border);
      overflow-x: auto;
      font-family: Consolas, 'Cascadia Code', monospace;
      font-size: 12px;
      line-height: 1.55;
    }
    .code-lang {
      font-size: 10px;
      color: var(--muted);
      margin-bottom: 4px;
      text-transform: uppercase;
    }
    .tools-row {
      display: flex;
      flex-wrap: wrap;
      gap: 5px;
      margin-top: 8px;
    }
    .tool-badge {
      font-size: 11px;
      padding: 1px 8px;
      border-radius: 999px;
      background: transparent;
      border: 1px solid var(--border);
      color: var(--muted);
    }
    .empty-card {
      border-radius: 12px;
      padding: 28px 20px;
      border: 1px solid var(--border);
      background: var(--surface);
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
    }
    .empty-title {
      font-size: 13.5px;
      font-weight: 600;
      color: var(--text-hi);
    }
    .empty-preview {
      margin: 0;
      max-width: 560px;
      color: var(--muted);
    }
  </style>
</head>
<body>
  <header class="header">
    <div class="header-top">
      <div class="title-group">
        <div class="badges">
          <span class="badge-readonly">唯讀對照</span>
          <span class="meta-text" id="rd-meta">${escapeHtml(frag.metaText)}</span>
        </div>
        <h1 id="rd-title">${escapeHtml(frag.title)}</h1>
      </div>
      <div class="actions">
        <button type="button" class="btn-primary" data-cmd="promoteToLeft">${escapeHtml(frag.promoteLabel)}</button>
        <button type="button" data-cmd="refresh">重新整理</button>
        ${provider === 'gemini' ? `<button type="button" id="rd-archive-btn" data-cmd="toggleArchive">${escapeHtml(frag.archiveLabel)}</button>` : ''}
      </div>
    </div>
    <div id="rd-artifacts">${frag.artifactsHtml}</div>
  </header>
  <main class="timeline" id="rd-timeline">${frag.timelineHtml}</main>
  <script nonce="${nonce}">
    (function () {
      const vscode = acquireVsCodeApi();
      document.addEventListener('click', (e) => {
        const cmdBtn = e.target.closest('[data-cmd]');
        if (cmdBtn) {
          vscode.postMessage({ type: cmdBtn.getAttribute('data-cmd') });
          return;
        }
        const artBtn = e.target.closest('[data-open-artifact]');
        if (artBtn) {
          vscode.postMessage({
            type: 'openArtifact',
            fsPath: artBtn.getAttribute('data-open-artifact')
          });
        }
      });
      window.addEventListener('message', (e) => {
        const msg = e.data;
        if (!msg || msg.type !== 'patchContent') return;
        const titleEl = document.getElementById('rd-title');
        const metaEl = document.getElementById('rd-meta');
        const archBtn = document.getElementById('rd-archive-btn');
        const artWrap = document.getElementById('rd-artifacts');
        const tlWrap = document.getElementById('rd-timeline');
        if (titleEl) titleEl.textContent = msg.title || '';
        if (metaEl) metaEl.textContent = msg.metaText || '';
        if (archBtn) archBtn.textContent = msg.archiveLabel || '封存';
        if (artWrap) artWrap.innerHTML = msg.artifactsHtml || '';
        if (tlWrap) tlWrap.innerHTML = msg.timelineHtml || '';
      });
    })();
  </script>
</body>
</html>`;
}

function createReaderManager({ onPromoteToLeft, onToggleArchive, getConversationMeta }) {
  const panels = new Map();

  function computeMetaSig(meta) {
    if (!meta) return 'none';
    return `${meta.updatedAtMs || 0}|${meta.stepCount || 0}|${meta.archived ? 1 : 0}|${meta.fullTitle || ''}|${meta.model || ''}|${meta.reasoningEffort || ''}|${meta.rolloutPath || ''}`;
  }

  function renderPanel(entry, conversationId, { initial = false, force = false } = {}) {
    const { provider } = entry;
    const meta = getConversationMeta(conversationId, provider);
    const nextSig = computeMetaSig(meta);
    if (!initial && !force && entry.lastSig === nextSig) {
      return;
    }
    entry.lastSig = nextSig;

    const transcript = provider === 'codex'
      ? loadCodexTranscript(conversationId, meta?.rolloutPath)
      : loadConversationTranscript(conversationId);
    const shortTitle = meta && meta.displayTitle
      ? (meta.displayTitle.length > 22 ? `${meta.displayTitle.slice(0, 22)}…` : meta.displayTitle)
      : conversationId.slice(0, 8);
    entry.panel.title = `${shortTitle} (對照)`;

    if (initial || !entry.initialized) {
      entry.initialized = true;
      entry.panel.webview.html = buildHtml(entry.panel.webview, meta, transcript, provider);
    } else {
      const frag = buildReaderFragments(meta, transcript, provider);
      entry.panel.webview.postMessage({
        type: 'patchContent',
        ...frag
      });
    }
  }

  function open(conversationId, provider = 'gemini') {
    if (typeof conversationId !== 'string' || !conversationId) return;
    const key = `${provider}:${conversationId}`;
    const existing = panels.get(key);
    if (existing) {
      existing.panel.reveal(vscode.ViewColumn.Active);
      renderPanel(existing, conversationId, { force: true });
      return;
    }

    const panel = vscode.window.createWebviewPanel(
      'agyProjectConversationReader',
      `${conversationId.slice(0, 8)} (對照)`,
      vscode.ViewColumn.Active,
      {
        enableScripts: true,
        retainContextWhenHidden: true
      }
    );

    const entry = { panel, provider, conversationId, lastSig: '', initialized: false };
    panels.set(key, entry);
    renderPanel(entry, conversationId, { initial: true });

    panel.onDidDispose(() => {
      panels.delete(key);
    });

    panel.webview.onDidReceiveMessage(async (msg) => {
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'promoteToLeft') {
        try {
          await onPromoteToLeft(conversationId, provider);
        } catch (error) {
          vscode.window.showWarningMessage(error.message);
        }
      } else if (msg.type === 'refresh') {
        renderPanel(entry, conversationId, { force: true });
      } else if (msg.type === 'toggleArchive' && provider === 'gemini') {
        await onToggleArchive(conversationId);
        renderPanel(entry, conversationId, { force: true });
      } else if (msg.type === 'openArtifact' && provider === 'gemini' && msg.fsPath) {
        try {
          await vscode.commands.executeCommand('vscode.open', vscode.Uri.file(msg.fsPath));
        } catch (err) {
          vscode.window.showWarningMessage(`無法開啟檔案：${err && err.message ? err.message : String(err)}`);
        }
      }
    });
  }

  function refreshAll({ force = false } = {}) {
    for (const entry of panels.values()) {
      renderPanel(entry, entry.conversationId, { force });
    }
  }

  return {
    open,
    refreshAll,
    dispose() {
      for (const entry of panels.values()) {
        entry.panel.dispose();
      }
      panels.clear();
    }
  };
}

module.exports = {
  createReaderManager
};
