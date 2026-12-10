'use strict';

const crypto = require('node:crypto');
const vscode = require('vscode');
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

function buildHtml(webview, meta, transcript) {
  const nonce = crypto.randomBytes(16).toString('hex');
  const title = meta && meta.fullTitle ? meta.fullTitle : '對話唯讀對照';
  const projectLabel = (meta && meta.projectName) || '專案對話';
  const stepCount = meta && typeof meta.stepCount === 'number' ? meta.stepCount : 0;
  const archived = Boolean(meta && meta.archived);
  const preview = (meta && meta.preview) || '';

  const artifactsHtml = transcript.artifacts.length > 0
    ? `
      <div class="artifacts-bar">
        <span class="artifacts-label">產出檔案：</span>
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
        <button type="button" class="btn-primary" data-cmd="promoteToLeft">← 切到左側 Agent 檢視完整內容</button>
      </div>
    `;
  } else {
    const truncatedNote = transcript.totalTurns > transcript.turns.length
      ? `<div class="truncated-note">僅顯示最近 ${transcript.turns.length} 則輪次（共 ${transcript.totalTurns} 則）</div>`
      : '';
    timelineHtml = truncatedNote + transcript.turns.map((turn) => {
      const isUser = turn.role === 'user';
      const toolsHtml = Array.isArray(turn.toolNames) && turn.toolNames.length > 0
        ? `<div class="tools-row">${turn.toolNames.map((n) => `<span class="tool-badge">${escapeHtml(n)}</span>`).join('')}</div>`
        : '';
      return `
        <article class="turn-card ${isUser ? 'is-user' : 'is-assistant'}">
          <div class="turn-head">
            <span class="turn-role">${isUser ? '使用者提問' : 'Antigravity Agent'}</span>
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

  return `<!DOCTYPE html>
<html lang="zh-Hant">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}';" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <style>
    :root {
      --bg: #2E3440;
      --surface: rgba(255, 255, 255, 0.045);
      --surface-alt: #272C36;
      --border: rgba(255, 255, 255, 0.09);
      --text: #D8DEE9;
      --text-hi: #F2F5FA;
      --muted: #9AA3B5;
      --accent: #8BB5C5;
      --accent-fg: #1F242D;
      --code-bg: rgba(24, 28, 36, 0.72);
    }
    body.vscode-light {
      --bg: #F8F4E8;
      --surface: rgba(45, 53, 59, 0.045);
      --surface-alt: #F1ECD9;
      --border: rgba(45, 53, 59, 0.13);
      --text: #3A454D;
      --text-hi: #2D353B;
      --muted: #6C787F;
      --accent: #3A94C5;
      --accent-fg: #FFFFFF;
      --code-bg: rgba(45, 53, 59, 0.06);
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      background: var(--bg);
      color: var(--text);
      font-family: system-ui, -apple-system, 'Segoe UI', 'Microsoft JhengHei UI', sans-serif;
      font-size: 13px;
      line-height: 1.65;
    }
    .header {
      position: sticky;
      top: 0;
      z-index: 10;
      background: var(--bg);
      border-bottom: 1px solid var(--border);
      padding: 14px 20px;
      display: flex;
      flex-direction: column;
      gap: 10px;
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
      margin-bottom: 4px;
      flex-wrap: wrap;
    }
    .badge-readonly {
      font-size: 11px;
      font-weight: 600;
      padding: 2px 9px;
      border-radius: 999px;
      background: rgba(139, 181, 197, 0.16);
      color: var(--accent);
      border: 1px solid var(--border);
    }
    .meta-text {
      font-size: 12px;
      color: var(--muted);
    }
    h1 {
      margin: 0;
      font-size: 15px;
      font-weight: 600;
      color: var(--text-hi);
      word-break: break-word;
    }
    .actions {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    button {
      font-family: inherit;
      font-size: 12px;
      cursor: pointer;
      border-radius: 8px;
      padding: 6px 12px;
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--text-hi);
      font-weight: 500;
      transition: opacity 140ms ease, background 140ms ease;
    }
    button:hover { opacity: 0.9; }
    .btn-primary {
      background: var(--accent);
      color: var(--accent-fg);
      border-color: transparent;
      font-weight: 600;
    }
    .artifacts-bar {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }
    .artifacts-label {
      font-size: 12px;
      color: var(--muted);
    }
    .artifact-pill {
      padding: 2px 10px;
      border-radius: 999px;
      font-size: 11px;
    }
    .timeline {
      max-width: 880px;
      margin: 0 auto;
      padding: 18px 20px 36px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .truncated-note {
      text-align: center;
      font-size: 12px;
      color: var(--muted);
      padding: 4px 0;
    }
    .turn-card {
      border-radius: 10px;
      padding: 12px 14px;
      border: 1px solid var(--border);
      background: var(--surface);
    }
    .turn-card.is-assistant {
      background: var(--surface-alt);
    }
    .turn-card.is-user {
      border-left: 3px solid var(--accent);
    }
    .turn-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 6px;
      font-size: 12px;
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
      line-height: 1.5;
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
      gap: 6px;
      margin-top: 8px;
    }
    .tool-badge {
      font-size: 11px;
      padding: 1px 8px;
      border-radius: 999px;
      background: var(--surface);
      border: 1px solid var(--border);
      color: var(--muted);
    }
    .empty-card {
      border-radius: 12px;
      padding: 24px;
      border: 1px dashed var(--border);
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
    }
    .empty-title {
      font-size: 14px;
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
          <span class="badge-readonly">唯讀對照檢視</span>
          <span class="meta-text">${escapeHtml(projectLabel)} · ${stepCount} 步驟${archived ? ' · 已封存' : ''}</span>
        </div>
        <h1>${escapeHtml(title)}</h1>
      </div>
      <div class="actions">
        <button type="button" class="btn-primary" data-cmd="promoteToLeft">← 切到左側 Agent 繼續聊</button>
        <button type="button" data-cmd="refresh">重新整理</button>
        <button type="button" data-cmd="toggleArchive">${archived ? '解除封存' : '封存'}</button>
      </div>
    </div>
    ${artifactsHtml}
  </header>
  <main class="timeline">${timelineHtml}</main>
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
    })();
  </script>
</body>
</html>`;
}

function createReaderManager({ onPromoteToLeft, onToggleArchive, getConversationMeta }) {
  const panels = new Map();

  function renderPanel(panel, conversationId) {
    const meta = getConversationMeta(conversationId);
    const transcript = loadConversationTranscript(conversationId);
    const shortTitle = meta && meta.displayTitle
      ? (meta.displayTitle.length > 22 ? `${meta.displayTitle.slice(0, 22)}…` : meta.displayTitle)
      : conversationId.slice(0, 8);
    panel.title = `💬 ${shortTitle}`;
    panel.webview.html = buildHtml(panel.webview, meta, transcript);
  }

  function open(conversationId) {
    if (!conversationId) return;
    const existing = panels.get(conversationId);
    if (existing) {
      existing.reveal(vscode.ViewColumn.Active);
      renderPanel(existing, conversationId);
      return;
    }

    const panel = vscode.window.createWebviewPanel(
      'agyProjectConversationReader',
      `💬 ${conversationId.slice(0, 8)}`,
      vscode.ViewColumn.Active,
      {
        enableScripts: true,
        retainContextWhenHidden: true
      }
    );

    panels.set(conversationId, panel);
    renderPanel(panel, conversationId);

    panel.onDidDispose(() => {
      panels.delete(conversationId);
    });

    panel.webview.onDidReceiveMessage(async (msg) => {
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'promoteToLeft') {
        await onPromoteToLeft(conversationId);
      } else if (msg.type === 'refresh') {
        renderPanel(panel, conversationId);
      } else if (msg.type === 'toggleArchive') {
        await onToggleArchive(conversationId);
        renderPanel(panel, conversationId);
      } else if (msg.type === 'openArtifact' && msg.fsPath) {
        try {
          await vscode.commands.executeCommand('vscode.open', vscode.Uri.file(msg.fsPath));
        } catch (err) {
          vscode.window.showWarningMessage(`無法開啟檔案：${err && err.message ? err.message : String(err)}`);
        }
      }
    });
  }

  function refreshAll() {
    for (const [conversationId, panel] of panels.entries()) {
      renderPanel(panel, conversationId);
    }
  }

  return {
    open,
    refreshAll,
    dispose() {
      for (const panel of panels.values()) {
        panel.dispose();
      }
      panels.clear();
    }
  };
}

module.exports = {
  createReaderManager
};
