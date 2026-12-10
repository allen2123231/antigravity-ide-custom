(function () {
  if (window.__agyProjectConversationsInstalled) return;
  window.__agyProjectConversationsInstalled = true;

  const STYLE_ID = 'agy-pc-style';
  const DRAWER_ID = 'agy-pc-drawer';
  const BACKDROP_ID = 'agy-pc-backdrop';
  const TABS_ID = 'agy-pc-left-tabs';
  const TOAST_ID = 'agy-pc-toast';
  const BRIDGE_ID = 'local.antigravity-custom.bridgeMeta';

  const PREF_KEY = 'agy.projectConversations.prefs.v1';
  const TABS_KEY_PREFIX = 'agy.projectConversations.leftTabs.v1::';

  const uiState = {
    isOpen: false,
    search: '',
    filter: 'all', // all | running | pinned | archived
    otherExpanded: false,
    focusedIndex: -1,
    clickMode: 'replace', // replace | left-tab | right-tab
    density: 'comfortable', // comfortable | compact
    bridge: { port: 0, token: '', rev: 0, toggleSeq: 0, promotedSeq: 0 },
    data: {
      activeId: '',
      workspaceKey: '',
      workspaceName: '',
      matchedProjectNames: [],
      projectConversations: [],
      otherConversations: []
    },
    leftTabs: [] // [{ id, title }]
  };

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(PREF_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        if (['replace', 'left-tab', 'right-tab'].includes(parsed.clickMode)) {
          uiState.clickMode = parsed.clickMode;
        }
        if (['comfortable', 'compact'].includes(parsed.density)) {
          uiState.density = parsed.density;
        }
      }
    } catch (_) {}
  }

  function savePrefs() {
    try {
      localStorage.setItem(
        PREF_KEY,
        JSON.stringify({ clickMode: uiState.clickMode, density: uiState.density })
      );
    } catch (_) {}
  }

  function getTabsStorageKey() {
    return TABS_KEY_PREFIX + (uiState.data.workspaceKey || 'global');
  }

  function loadLeftTabsForWorkspace() {
    try {
      const raw = localStorage.getItem(getTabsStorageKey());
      if (!raw) {
        uiState.leftTabs = [];
        return;
      }
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) {
        uiState.leftTabs = arr.filter((x) => x && typeof x.id === 'string' && x.id.length > 0);
      }
    } catch (_) {
      uiState.leftTabs = [];
    }
  }

  function saveLeftTabsForWorkspace() {
    try {
      localStorage.setItem(getTabsStorageKey(), JSON.stringify(uiState.leftTabs));
    } catch (_) {}
  }

  function formatRelativeTime(ms) {
    if (!ms) return '';
    const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
    if (diffSec < 60) return '剛剛';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin} 分鐘前`;
    const diffHour = Math.floor(diffMin / 60);
    if (diffHour < 24) return `${diffHour} 小時前`;
    const diffDay = Math.floor(diffHour / 24);
    if (diffDay === 1) return '昨天';
    if (diffDay < 7) return `${diffDay} 天前`;
    const d = new Date(ms);
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${mm}/${dd}`;
  }

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      [id^="local.antigravity-custom.bridge"],
      [id^="local.antigravity-custom.bridge"] a {
        width: 0 !important;
        min-width: 0 !important;
        max-width: 0 !important;
        padding: 0 !important;
        margin: 0 !important;
        overflow: hidden !important;
        opacity: 0 !important;
        border: 0 !important;
      }

      #${DRAWER_ID},
      #${TABS_ID},
      #${TOAST_ID} {
        --agy-pc-bg: rgba(46, 52, 64, 0.94);
        --agy-pc-card: #2E3440;
        --agy-pc-surface: rgba(255, 255, 255, 0.045);
        --agy-pc-surface-hover: rgba(255, 255, 255, 0.08);
        --agy-pc-active-bg: linear-gradient(180deg, rgba(255, 255, 255, 0.095) 0%, rgba(255, 255, 255, 0.05) 100%);
        --agy-pc-border: rgba(255, 255, 255, 0.11);
        --agy-pc-border-soft: rgba(255, 255, 255, 0.07);
        --agy-pc-text: #F2F5FA;
        --agy-pc-text-body: #D8DEE9;
        --agy-pc-text-muted: #A3ACC0;
        --agy-pc-text-dim: #949FB4;
        --agy-pc-accent: #8BB5C5;
        --agy-pc-accent-fg: #1F242D;
        --agy-pc-running: #88C0D0;
        --agy-pc-pin: #EBCB8B;
        --agy-pc-input-bg: rgba(31, 36, 45, 0.76);
        --agy-pc-shadow: 0 18px 44px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.08);
        font-family: system-ui, -apple-system, 'Segoe UI', 'Microsoft JhengHei UI', sans-serif;
      }

      body.vscode-light #${DRAWER_ID},
      body.vscode-light #${TABS_ID},
      body.vscode-light #${TOAST_ID},
      body:has(.monaco-workbench.vs) #${DRAWER_ID},
      body:has(.monaco-workbench.vs) #${TABS_ID},
      body:has(.monaco-workbench.vs) #${TOAST_ID} {
        --agy-pc-bg: rgba(248, 244, 232, 0.95);
        --agy-pc-card: #F8F4E8;
        --agy-pc-surface: rgba(45, 53, 59, 0.045);
        --agy-pc-surface-hover: rgba(45, 53, 59, 0.085);
        --agy-pc-active-bg: linear-gradient(180deg, rgba(92, 106, 114, 0.12) 0%, rgba(92, 106, 114, 0.06) 100%);
        --agy-pc-border: rgba(45, 53, 59, 0.14);
        --agy-pc-border-soft: rgba(45, 53, 59, 0.08);
        --agy-pc-text: #2D353B;
        --agy-pc-text-body: #3A454D;
        --agy-pc-text-muted: #5C6A72;
        --agy-pc-text-dim: #5C6A72;
        --agy-pc-accent: #3A94C5;
        --agy-pc-accent-fg: #FFFFFF;
        --agy-pc-running: #3A94C5;
        --agy-pc-pin: #DFA000;
        --agy-pc-input-bg: rgba(255, 255, 255, 0.78);
        --agy-pc-shadow: 0 18px 42px rgba(45, 53, 59, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.65);
      }

      /* 當左側虛擬對話分頁列顯示時，自動將同排未選中的系統分頁收成純圖示，並柔和 Agent 膠囊以聚焦作用中對話 */
      .monaco-workbench.agy-pc-tabs-visible .part.auxiliarybar > .header-or-footer {
        padding-right: 10px !important;
      }

      .monaco-workbench.agy-pc-tabs-visible .part.auxiliarybar > .header-or-footer .composite-bar .action-item.checked {
        background: transparent !important;
        border-color: transparent !important;
        box-shadow: none !important;
        padding: 0 6px 0 4px !important;
      }

      .monaco-workbench.agy-pc-tabs-visible .part.auxiliarybar > .header-or-footer .composite-bar .action-item:not(.checked) {
        width: 24px !important;
        min-width: 24px !important;
        padding: 0 !important;
      }

      .monaco-workbench.agy-pc-tabs-visible .part.auxiliarybar > .header-or-footer .composite-bar .action-item:not(.checked) .action-label::after {
        display: none !important;
      }

      #${TABS_ID},
      #${TABS_ID} * {
        box-sizing: border-box;
      }

      #${TABS_ID} {
        position: fixed;
        z-index: 2610;
        height: 30px;
        display: none;
        align-items: center;
        gap: 6px;
        padding: 0 2px 0 4px;
        overflow: hidden;
        user-select: none;
      }

      #${TABS_ID}.is-visible {
        display: flex;
      }

      #${TABS_ID} .agy-pc-ltab-scroll {
        flex: 0 1 auto;
        min-width: 0;
        height: 30px;
        display: flex;
        align-items: center;
        gap: 6px;
        overflow-x: auto;
        overflow-y: hidden;
        scrollbar-width: none;
      }

      #${TABS_ID} .agy-pc-ltab-scroll::-webkit-scrollbar {
        display: none;
      }

      #${TABS_ID} .agy-pc-ltab-scroll.is-overflow-left {
        -webkit-mask-image: linear-gradient(90deg, transparent 0px, #000 16px, #000 100%);
        mask-image: linear-gradient(90deg, transparent 0px, #000 16px, #000 100%);
      }

      #${TABS_ID} .agy-pc-ltab-scroll.is-overflow-right {
        -webkit-mask-image: linear-gradient(90deg, #000 0px, #000 calc(100% - 16px), transparent 100%);
        mask-image: linear-gradient(90deg, #000 0px, #000 calc(100% - 16px), transparent 100%);
      }

      #${TABS_ID} .agy-pc-ltab-scroll.is-overflow-left.is-overflow-right {
        -webkit-mask-image: linear-gradient(90deg, transparent 0px, #000 16px, #000 calc(100% - 16px), transparent 100%);
        mask-image: linear-gradient(90deg, transparent 0px, #000 16px, #000 calc(100% - 16px), transparent 100%);
      }

      #${TABS_ID} .agy-pc-ltab-tail {
        flex-shrink: 0;
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }

      #${TABS_ID} .agy-pc-ltab-sep {
        width: 1px;
        height: 14px;
        background: var(--agy-pc-border);
        flex-shrink: 0;
      }

      #${TABS_ID} .agy-pc-ltab {
        height: 24px;
        line-height: 22px;
        padding: 0 8px 0 9px;
        border-radius: 999px;
        border: 1px solid transparent;
        background: transparent;
        color: var(--agy-pc-text-muted);
        font-size: 12px;
        font-weight: 500;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        cursor: pointer;
        flex: 0 1 auto;
        min-width: 72px;
        max-width: 210px;
        transition: background 140ms ease, border-color 140ms ease, color 140ms ease, box-shadow 140ms ease;
      }

      #${TABS_ID} .agy-pc-ltab:hover {
        background: var(--agy-pc-surface-hover);
        color: var(--agy-pc-text);
      }

      #${TABS_ID} .agy-pc-ltab.is-active {
        background: var(--agy-pc-active-bg);
        border-color: var(--agy-pc-border);
        color: var(--agy-pc-text);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.13), 0 2px 6px rgba(0, 0, 0, 0.15);
      }

      #${TABS_ID} .agy-pc-warn-badge {
        height: 22px;
        padding: 0 8px;
        border-radius: 999px;
        background: rgba(235, 203, 139, 0.16);
        color: #EBCB8B;
        border: 1px solid rgba(235, 203, 139, 0.35);
        font-size: 11px;
        font-weight: 600;
        display: inline-flex;
        align-items: center;
        gap: 4px;
        flex-shrink: 0;
        cursor: help;
      }

      body.vscode-light #${TABS_ID} .agy-pc-warn-badge,
      body:has(.monaco-workbench.vs) #${TABS_ID} .agy-pc-warn-badge {
        background: rgba(223, 160, 0, 0.14);
        color: #A67300;
        border-color: rgba(223, 160, 0, 0.35);
      }

      #${TABS_ID} .agy-pc-ltab-dot {
        width: 6px;
        height: 6px;
        border-radius: 999px;
        background: var(--agy-pc-text-dim);
        flex-shrink: 0;
      }

      #${TABS_ID} .agy-pc-ltab.is-active .agy-pc-ltab-dot {
        background: var(--agy-pc-accent);
      }

      #${TABS_ID} .agy-pc-ltab-dot.is-running {
        background: var(--agy-pc-running) !important;
        animation: agyPcPulse 1.8s ease-in-out infinite;
      }

      #${TABS_ID} .agy-pc-ltab-title {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      #${TABS_ID} .agy-pc-ltab-close {
        border: 0;
        background: transparent;
        color: inherit;
        opacity: 0.65;
        font-size: 11px;
        padding: 0 2px;
        cursor: pointer;
        line-height: 1;
      }

      #${TABS_ID} .agy-pc-ltab-close:hover {
        opacity: 1;
      }

      #${TABS_ID} .agy-pc-ltab-add {
        width: 22px;
        height: 22px;
        border-radius: 999px;
        border: 1px solid var(--agy-pc-border-soft);
        background: var(--agy-pc-surface);
        color: var(--agy-pc-text-muted);
        font-size: 13px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        flex-shrink: 0;
      }

      #${TABS_ID} .agy-pc-ltab-add:hover {
        background: var(--agy-pc-surface-hover);
        color: var(--agy-pc-text);
      }

      #${BACKDROP_ID} {
        position: fixed;
        left: 48px;
        top: 67px;
        right: 0;
        bottom: 26px;
        z-index: 2635;
        background: rgba(18, 22, 29, 0.28);
        backdrop-filter: blur(2px);
        -webkit-backdrop-filter: blur(2px);
        opacity: 0;
        pointer-events: none;
        transition: opacity 160ms ease;
      }

      body.vscode-light #${BACKDROP_ID},
      body:has(.monaco-workbench.vs) #${BACKDROP_ID} {
        background: rgba(60, 71, 77, 0.14);
      }

      #${BACKDROP_ID}.is-open {
        opacity: 1;
        pointer-events: auto;
      }

      body.agy-pc-dragging-conv #${BACKDROP_ID} {
        opacity: 0 !important;
        pointer-events: none !important;
      }

      #${DRAWER_ID} {
        position: fixed;
        left: 48px;
        top: 67px;
        bottom: 26px;
        width: 350px;
        max-width: calc(100vw - 64px);
        z-index: 2640;
        display: flex;
        flex-direction: column;
        background: var(--agy-pc-bg);
        backdrop-filter: blur(18px) saturate(135%);
        -webkit-backdrop-filter: blur(18px) saturate(135%);
        border: 1px solid var(--agy-pc-border);
        border-radius: 12px;
        box-shadow: var(--agy-pc-shadow);
        color: var(--agy-pc-text-body);
        overflow: hidden;
        opacity: 0;
        pointer-events: none;
        transform: translateX(-10px) scale(0.98);
        transform-origin: left top;
        transition: opacity 180ms cubic-bezier(0.22, 1, 0.36, 1), transform 180ms cubic-bezier(0.22, 1, 0.36, 1);
      }

      #${DRAWER_ID}.is-open {
        opacity: 1;
        pointer-events: auto;
        transform: translateX(0) scale(1);
      }

      #${DRAWER_ID} * {
        box-sizing: border-box;
      }

      #${DRAWER_ID} .agy-pc-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 9px 12px;
        border-bottom: 1px solid var(--agy-pc-border-soft);
        flex-shrink: 0;
        gap: 8px;
      }

      #${DRAWER_ID} .agy-pc-title-wrap {
        display: flex;
        align-items: center;
        gap: 7px;
        min-width: 0;
      }

      #${DRAWER_ID} .agy-pc-title {
        font-size: 13px;
        font-weight: 600;
        color: var(--agy-pc-text);
        white-space: nowrap;
      }

      #${DRAWER_ID} .agy-pc-proj-pill {
        font-size: 11px;
        font-weight: 600;
        padding: 2px 8px;
        border-radius: 999px;
        background: var(--agy-pc-surface);
        border: 1px solid var(--agy-pc-border-soft);
        color: var(--agy-pc-accent);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        max-width: 120px;
      }

      #${DRAWER_ID} .agy-pc-hactions {
        display: flex;
        align-items: center;
        gap: 4px;
        flex-shrink: 0;
      }

      #${DRAWER_ID} .agy-pc-icon-btn {
        width: 24px;
        height: 24px;
        border-radius: 7px;
        border: 1px solid transparent;
        background: transparent;
        color: var(--agy-pc-text-muted);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        font-size: 12px;
        padding: 0;
      }

      #${DRAWER_ID} .agy-pc-icon-btn:hover {
        background: var(--agy-pc-surface-hover);
        color: var(--agy-pc-text);
      }

      #${DRAWER_ID} .agy-pc-mode-bar {
        padding: 6px 12px;
        border-bottom: 1px solid var(--agy-pc-border-soft);
        background: var(--agy-pc-surface);
        display: flex;
        flex-direction: column;
        gap: 4px;
        flex-shrink: 0;
      }

      #${DRAWER_ID} .agy-pc-mode-seg {
        display: flex;
        padding: 2px;
        border-radius: 999px;
        background: var(--agy-pc-card);
        border: 1px solid var(--agy-pc-border-soft);
        gap: 2px;
      }

      #${DRAWER_ID} .agy-pc-mode-btn {
        flex: 1;
        height: 22px;
        border: 0;
        border-radius: 999px;
        background: transparent;
        color: var(--agy-pc-text-muted);
        font-size: 11px;
        font-weight: 500;
        cursor: pointer;
        padding: 0 6px;
        transition: background 140ms ease, color 140ms ease;
      }

      #${DRAWER_ID} .agy-pc-mode-btn.is-active {
        background: var(--agy-pc-accent);
        color: var(--agy-pc-accent-fg);
        font-weight: 600;
      }

      #${DRAWER_ID} .agy-pc-mode-hint {
        font-size: 10.5px;
        color: var(--agy-pc-text-dim);
        text-align: center;
      }

      #${DRAWER_ID} .agy-pc-controls {
        padding: 7px 12px;
        border-bottom: 1px solid var(--agy-pc-border-soft);
        display: flex;
        flex-direction: column;
        gap: 6px;
        flex-shrink: 0;
      }

      #${DRAWER_ID} .agy-pc-search-row {
        display: flex;
        align-items: center;
        gap: 6px;
      }

      #${DRAWER_ID} .agy-pc-search-wrap {
        flex: 1;
        height: 28px;
        border-radius: 8px;
        background: var(--agy-pc-input-bg);
        border: 1px solid var(--agy-pc-border-soft);
        display: flex;
        align-items: center;
        padding: 0 8px;
        gap: 6px;
      }

      #${DRAWER_ID} .agy-pc-search-wrap:focus-within {
        border-color: var(--agy-pc-accent);
      }

      #${DRAWER_ID} .agy-pc-search-input {
        width: 100%;
        border: 0;
        outline: none;
        background: transparent;
        color: var(--agy-pc-text);
        font-size: 12px;
        font-family: inherit;
      }

      #${DRAWER_ID} .agy-pc-new-btn {
        height: 28px;
        padding: 0 10px;
        border-radius: 8px;
        border: 0;
        background: var(--agy-pc-accent);
        color: var(--agy-pc-accent-fg);
        font-size: 11.5px;
        font-weight: 600;
        cursor: pointer;
        flex-shrink: 0;
      }

      #${DRAWER_ID} .agy-pc-filter-row {
        display: flex;
        align-items: center;
        gap: 5px;
        overflow-x: auto;
        scrollbar-width: none;
      }

      #${DRAWER_ID} .agy-pc-filter-pill {
        height: 22px;
        padding: 0 9px;
        border-radius: 999px;
        border: 1px solid var(--agy-pc-border-soft);
        background: var(--agy-pc-surface);
        color: var(--agy-pc-text-muted);
        font-size: 11px;
        font-weight: 500;
        cursor: pointer;
        flex-shrink: 0;
      }

      #${DRAWER_ID} .agy-pc-filter-pill.is-active {
        background: var(--agy-pc-accent);
        color: var(--agy-pc-accent-fg);
        border-color: transparent;
        font-weight: 600;
      }

      #${DRAWER_ID} .agy-pc-list {
        flex: 1;
        overflow-y: auto;
        padding: 8px 10px;
        display: flex;
        flex-direction: column;
        gap: 5px;
      }

      #${DRAWER_ID} .agy-pc-list::-webkit-scrollbar {
        width: 6px;
      }

      #${DRAWER_ID} .agy-pc-list::-webkit-scrollbar-track {
        margin: 6px 0;
      }

      #${DRAWER_ID} .agy-pc-list::-webkit-scrollbar-thumb {
        background: var(--agy-pc-border);
        border-radius: 999px;
      }

      #${DRAWER_ID} .agy-pc-card {
        border-radius: 8px;
        padding: 8px 10px;
        background: var(--agy-pc-surface);
        border: 1px solid transparent;
        cursor: pointer;
        display: flex;
        flex-direction: column;
        gap: 4px;
        transition: background 130ms ease, border-color 130ms ease;
      }

      #${DRAWER_ID} .agy-pc-card:hover {
        background: var(--agy-pc-surface-hover);
      }

      #${DRAWER_ID} .agy-pc-card.is-focused {
        border-color: var(--agy-pc-accent);
      }

      #${DRAWER_ID} .agy-pc-card.is-active {
        background: var(--agy-pc-active-bg);
        border-color: var(--agy-pc-border);
        box-shadow: inset 3px 0 0 var(--agy-pc-accent);
      }

      #${DRAWER_ID} .agy-pc-card-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
      }

      #${DRAWER_ID} .agy-pc-card-title-wrap {
        display: flex;
        align-items: center;
        gap: 7px;
        min-width: 0;
        flex: 1;
      }

      #${DRAWER_ID} .agy-pc-dot {
        width: 7px;
        height: 7px;
        border-radius: 999px;
        background: var(--agy-pc-text-dim);
        flex-shrink: 0;
      }

      #${DRAWER_ID} .agy-pc-dot.is-running {
        background: var(--agy-pc-running);
        animation: agyPcPulse 1.8s ease-in-out infinite;
      }

      #${DRAWER_ID} .agy-pc-pin-mark {
        color: var(--agy-pc-pin);
        font-size: 11px;
        flex-shrink: 0;
      }

      #${DRAWER_ID} .agy-pc-card-title {
        font-size: 12.5px;
        font-weight: 500;
        color: var(--agy-pc-text);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      #${DRAWER_ID} .agy-pc-card-actions {
        display: flex;
        align-items: center;
        gap: 3px;
        opacity: 0;
        transition: opacity 130ms ease;
        flex-shrink: 0;
      }

      #${DRAWER_ID} .agy-pc-card:hover .agy-pc-card-actions,
      #${DRAWER_ID} .agy-pc-card.is-focused .agy-pc-card-actions {
        opacity: 1;
      }

      #${DRAWER_ID} .agy-pc-mini-btn {
        height: 20px;
        padding: 0 6px;
        border-radius: 5px;
        border: 1px solid var(--agy-pc-border-soft);
        background: var(--agy-pc-card);
        color: var(--agy-pc-text-muted);
        font-size: 10.5px;
        font-weight: 500;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }

      #${DRAWER_ID} .agy-pc-mini-btn:hover {
        color: var(--agy-pc-text);
        border-color: var(--agy-pc-border);
      }

      #${DRAWER_ID} .agy-pc-mini-btn.is-accent {
        color: var(--agy-pc-accent);
      }

      #${DRAWER_ID} .agy-pc-preview {
        font-size: 11.5px;
        color: var(--agy-pc-text-muted);
        padding-left: 14px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      #${DRAWER_ID} .agy-pc-meta {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding-left: 14px;
        font-size: 11px;
        color: var(--agy-pc-text-dim);
      }

      #${DRAWER_ID} .agy-pc-meta-left {
        display: flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
      }

      #${DRAWER_ID} .agy-pc-proj-tag {
        padding: 0 6px;
        border-radius: 999px;
        background: var(--agy-pc-card);
        border: 1px solid var(--agy-pc-border-soft);
        color: var(--agy-pc-accent);
        font-size: 10px;
        max-width: 96px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      #${DRAWER_ID} .agy-pc-other-wrap {
        margin-top: 6px;
        padding-top: 8px;
        border-top: 1px solid var(--agy-pc-border-soft);
        display: flex;
        flex-direction: column;
        gap: 5px;
      }

      #${DRAWER_ID} .agy-pc-other-toggle {
        width: 100%;
        padding: 6px 8px;
        border-radius: 8px;
        border: 1px solid var(--agy-pc-border-soft);
        background: var(--agy-pc-surface);
        color: var(--agy-pc-text-muted);
        font-size: 11.5px;
        font-weight: 500;
        display: flex;
        align-items: center;
        justify-content: space-between;
        cursor: pointer;
      }

      #${DRAWER_ID} .agy-pc-empty {
        padding: 24px 12px;
        text-align: center;
        font-size: 12px;
        color: var(--agy-pc-text-muted);
      }

      #${DRAWER_ID} .agy-pc-footer {
        padding: 7px 12px;
        border-top: 1px solid var(--agy-pc-border-soft);
        display: flex;
        align-items: center;
        justify-content: space-between;
        font-size: 11px;
        color: var(--agy-pc-text-dim);
        flex-shrink: 0;
      }

      #${TOAST_ID} {
        position: fixed;
        left: 56px;
        bottom: 34px;
        z-index: 2690;
        padding: 7px 13px;
        border-radius: 999px;
        background: var(--agy-pc-bg);
        border: 1px solid var(--agy-pc-border);
        box-shadow: var(--agy-pc-shadow);
        color: var(--agy-pc-text);
        font-size: 12px;
        font-weight: 500;
        pointer-events: none;
        opacity: 0;
        transform: translateY(6px);
        transition: opacity 160ms ease, transform 160ms ease;
      }

      #${TOAST_ID}.is-visible {
        opacity: 1;
        transform: translateY(0);
      }

      @keyframes agyPcPulse {
        0%, 100% { transform: scale(1); opacity: 1; }
        50% { transform: scale(1.35); opacity: 0.55; }
      }

      /* 拖曳對話引用期間保持 Webview 可接收拖放事件，免按 Shift 直接穿透 */
      body.agy-pc-dragging-conv iframe.webview,
      body.agy-pc-dragging-conv .webview-container {
        pointer-events: auto !important;
      }

      #${TABS_ID} .agy-pc-ltab[draggable="true"],
      #${DRAWER_ID} .agy-pc-card[draggable="true"] {
        -webkit-user-drag: element;
      }

      #${TABS_ID} .agy-pc-ltab button,
      #${DRAWER_ID} .agy-pc-card button {
        -webkit-user-drag: none;
      }

      #${TABS_ID} .agy-pc-ltab[draggable="true"] {
        cursor: grab;
      }

      #${TABS_ID} .agy-pc-ltab[draggable="true"]:active {
        cursor: grabbing;
      }

      #${TABS_ID} .agy-pc-ltab.is-dragging,
      #${DRAWER_ID} .agy-pc-card.is-dragging {
        opacity: 0.55;
        border-color: var(--agy-pc-accent);
      }

      #${DRAWER_ID}.is-drag-pass {
        opacity: 0.08 !important;
        pointer-events: none !important;
      }

      .agy-pc-drag-ghost {
        position: fixed;
        left: -9999px;
        top: -9999px;
        z-index: 9999;
        height: 26px;
        max-width: 240px;
        padding: 0 11px;
        border-radius: 999px;
        background: rgba(46, 52, 64, 0.96);
        border: 1px solid #8BB5C5;
        color: #F2F5FA;
        font-family: system-ui, -apple-system, 'Segoe UI', 'Microsoft JhengHei UI', sans-serif;
        font-size: 12px;
        font-weight: 600;
        display: inline-flex;
        align-items: center;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        box-shadow: 0 8px 22px rgba(0, 0, 0, 0.38);
        pointer-events: none;
      }

      body.vscode-light .agy-pc-drag-ghost,
      body:has(.monaco-workbench.vs) .agy-pc-drag-ghost {
        background: rgba(248, 244, 232, 0.98);
        border-color: #3A94C5;
        color: #2D353B;
        box-shadow: 0 8px 20px rgba(45, 53, 59, 0.2);
      }
    `;
    document.head.appendChild(style);
  }

  let toastTimer = null;
  function showToast(msg) {
    let el = document.getElementById(TOAST_ID);
    if (!el) {
      el = document.createElement('div');
      el.id = TOAST_ID;
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('is-visible');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.remove('is-visible');
    }, 2100);
  }

  function emitStateChange() {
    const runningCount = uiState.data.projectConversations.filter(
      (c) => c.isRunning && !c.archived
    ).length;
    window.dispatchEvent(
      new CustomEvent('agy-pc-state-change', {
        detail: {
          isOpen: uiState.isOpen,
          runningCount,
          workspaceName: uiState.data.workspaceName
        }
      })
    );
  }

  function emitDrawerChange() {
    window.dispatchEvent(
      new CustomEvent('agy-pc-drawer-change', {
        detail: { isOpen: uiState.isOpen }
      })
    );
  }

  async function bridgeGetState() {
    const { port, token } = uiState.bridge;
    if (!port || !token) return null;
    try {
      const res = await fetch(`http://127.0.0.1:${port}/state`, {
        headers: { 'X-Agy-Token': token }
      });
      if (!res.ok) return null;
      const json = await res.json();
      if (json && json.ok && json.state) {
        const prevKey = uiState.data.workspaceKey;
        uiState.data = json.state;
        if (prevKey !== uiState.data.workspaceKey) {
          loadLeftTabsForWorkspace();
        }
        if (uiState.data.activeId) {
          ensureTabInList(uiState.data.activeId, true);
        }
        renderLeftTabs();
        if (uiState.isOpen) renderDrawer();
        emitStateChange();
        return json.state;
      }
    } catch (_) {}
    return null;
  }

  async function bridgePostAction(payload) {
    const { port, token } = uiState.bridge;
    if (!port || !token) return null;
    try {
      const res = await fetch(`http://127.0.0.1:${port}/action`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Agy-Token': token
        },
        body: JSON.stringify(payload || {})
      });
      if (!res.ok) return null;
      const json = await res.json();
      if (json && json.ok && json.state) {
        uiState.data = json.state;
        renderLeftTabs();
        if (uiState.isOpen) renderDrawer();
        emitStateChange();
      }
      return json;
    } catch (_) {}
    return null;
  }

  function getConversationById(id) {
    return (
      uiState.data.projectConversations.find((c) => c.id === id) ||
      uiState.data.otherConversations.find((c) => c.id === id) ||
      null
    );
  }

  let draggingCleanupTimer = null;
  let activeDragGhost = null;

  function removeDragGhost() {
    if (activeDragGhost && activeDragGhost.parentNode) {
      activeDragGhost.parentNode.removeChild(activeDragGhost);
    }
    activeDragGhost = null;
  }

  function buildConversationScopeItemJson({ id, title }) {
    const conv = getConversationById(id);
    const fullTitle =
      (conv && (conv.fullTitle || conv.displayTitle)) ||
      title ||
      id.slice(0, 8);
    const conversation = {
      id,
      title: fullTitle
    };
    if (
      conv &&
      typeof conv.updatedAtMs === 'number' &&
      Number.isFinite(conv.updatedAtMs) &&
      conv.updatedAtMs > 0
    ) {
      conversation.lastModifiedTime = new Date(conv.updatedAtMs).toISOString();
    }
    return JSON.stringify({ conversation });
  }

  function createDragGhost(label) {
    removeDragGhost();
    const ghost = document.createElement('div');
    ghost.className = 'agy-pc-drag-ghost';
    ghost.textContent = `@ ${label}`;
    document.body.appendChild(ghost);
    activeDragGhost = ghost;
    return ghost;
  }

  function endConversationDrag(el) {
    if (draggingCleanupTimer) {
      clearTimeout(draggingCleanupTimer);
      draggingCleanupTimer = null;
    }
    document.body.classList.remove('agy-pc-dragging-conv');
    if (el && el.classList) {
      el.classList.remove('is-dragging');
    }
    const drawer = document.getElementById(DRAWER_ID);
    if (drawer) {
      drawer.classList.remove('is-drag-pass');
    }
    removeDragGhost();
  }

  function attachConversationDrag(el, { id, title, fromDrawer }) {
    if (!el || !id) return;
    el.draggable = true;

    el.addEventListener('dragstart', (e) => {
      if (e.target instanceof Element && e.target.closest('button')) {
        e.preventDefault();
        return;
      }
      e.stopPropagation();
      if (!e.dataTransfer) return;

      const conv = getConversationById(id);
      const displayTitle = (conv && conv.displayTitle) || title || id.slice(0, 8);

      e.dataTransfer.effectAllowed = 'copy';
      e.dataTransfer.setData(
        'application/context-scope-item-cider',
        buildConversationScopeItemJson({ id, title: displayTitle })
      );

      try {
        const ghost = createDragGhost(displayTitle);
        e.dataTransfer.setDragImage(ghost, 14, 14);
        setTimeout(removeDragGhost, 80);
      } catch (_) {}

      document.body.classList.add('agy-pc-dragging-conv');
      el.classList.add('is-dragging');

      if (fromDrawer) {
        setTimeout(() => {
          const drawer = document.getElementById(DRAWER_ID);
          if (drawer && document.body.classList.contains('agy-pc-dragging-conv')) {
            drawer.classList.add('is-drag-pass');
          }
        }, 0);
      }

      if (draggingCleanupTimer) clearTimeout(draggingCleanupTimer);
      draggingCleanupTimer = setTimeout(() => {
        endConversationDrag(el);
      }, 15000);
    });

    el.addEventListener('dragend', () => {
      endConversationDrag(el);
      if (fromDrawer) {
        closeDrawer();
      }
    });
  }

  function ensureTabInList(id, replaceActive) {
    const conv = getConversationById(id);
    const title = (conv && conv.displayTitle) || id.slice(0, 8);
    const existingIdx = uiState.leftTabs.findIndex((t) => t.id === id);

    if (existingIdx !== -1) {
      uiState.leftTabs[existingIdx].title = title;
      saveLeftTabsForWorkspace();
      return;
    }

    if (replaceActive && uiState.leftTabs.length > 0 && uiState.data.activeId) {
      const curIdx = uiState.leftTabs.findIndex((t) => t.id === uiState.data.activeId);
      if (curIdx !== -1) {
        uiState.leftTabs[curIdx] = { id, title };
        saveLeftTabsForWorkspace();
        return;
      }
    }

    uiState.leftTabs.push({ id, title });
    saveLeftTabsForWorkspace();
  }

  async function openConversationWithMode(id, mode) {
    const conv = getConversationById(id);
    const title = (conv && conv.displayTitle) || id.slice(0, 8);

    if (mode === 'right-tab') {
      await bridgePostAction({ type: 'openReader', id });
      closeDrawer();
      showToast(`已於右側開啟對照頁：${title}`);
      return;
    }

    if (mode === 'left-tab') {
      if (uiState.leftTabs.length === 0 && uiState.data.activeId && uiState.data.activeId !== id) {
        const curConv = getConversationById(uiState.data.activeId);
        uiState.leftTabs.push({
          id: uiState.data.activeId,
          title: (curConv && curConv.displayTitle) || uiState.data.activeId.slice(0, 8)
        });
      }
      ensureTabInList(id, false);
      uiState.data.activeId = id;
      renderLeftTabs();
      await bridgePostAction({ type: 'open', id });
      showToast(`已新增左側分頁：${title}`);
      return;
    }

    // replace 目前分頁
    ensureTabInList(id, true);
    uiState.data.activeId = id;
    renderLeftTabs();
    await bridgePostAction({ type: 'open', id });
    closeDrawer();
    showToast(`已切換對話：${title}`);
  }

  function isAuxAgentVisible() {
    const wb = document.querySelector('.monaco-workbench');
    if (!wb || wb.classList.contains('noauxiliarybar')) return false;
    const checkedTab = document.querySelector(
      '.part.auxiliarybar > .header-or-footer .composite-bar .action-item.checked .action-label'
    );
    if (!checkedTab) return true;
    const label = checkedTab.getAttribute('data-agy-label') || checkedTab.getAttribute('aria-label') || '';
    return label.toLowerCase().includes('agent');
  }

  function updateLeftTabsFade(scrollEl) {
    if (!scrollEl) return;
    const maxScroll = Math.max(0, scrollEl.scrollWidth - scrollEl.clientWidth);
    const hasOverflow = maxScroll > 2;
    scrollEl.classList.toggle('is-overflow-left', hasOverflow && scrollEl.scrollLeft > 2);
    scrollEl.classList.toggle('is-overflow-right', hasOverflow && scrollEl.scrollLeft < maxScroll - 2);
  }

  let leftTabsReposTimer = null;
  function positionLeftTabsBar() {
    const bar = document.getElementById(TABS_ID);
    const wb = document.querySelector('.monaco-workbench');
    if (!bar || !wb) return;

    const shouldShow = uiState.leftTabs.length >= 2 && isAuxAgentVisible();
    wb.classList.toggle('agy-pc-tabs-visible', shouldShow);
    if (!shouldShow) {
      bar.classList.remove('is-visible');
      return;
    }

    const applyGeometry = () => {
      const headerEl = document.querySelector('.part.auxiliarybar > .header-or-footer');
      const compBarEl = document.querySelector('.part.auxiliarybar > .header-or-footer .composite-bar');
      if (!(headerEl instanceof HTMLElement) || !(compBarEl instanceof HTMLElement)) {
        bar.classList.remove('is-visible');
        wb.classList.remove('agy-pc-tabs-visible');
        return;
      }

      const headerRect = headerEl.getBoundingClientRect();
      const compRect = compBarEl.getBoundingClientRect();
      let anchorRight = compRect.right;
      const visibleItems = Array.from(
        compBarEl.querySelectorAll('.actions-container > .action-item')
      ).filter((el) => {
        if (!(el instanceof HTMLElement)) return false;
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && el.style.display !== 'none';
      });
      if (visibleItems.length > 0) {
        const lastRect = visibleItems[visibleItems.length - 1].getBoundingClientRect();
        if (lastRect.right > 0) anchorRight = lastRect.right;
      }

      const left = Math.round(anchorRight) + 6;
      const top = Math.round(headerRect.top);
      const height = Math.round(headerRect.height) || 30;
      const width = Math.round(headerRect.right) - left - 6;

      if (width < 90) {
        bar.classList.remove('is-visible');
        return;
      }

      bar.style.left = `${left}px`;
      bar.style.top = `${top}px`;
      bar.style.height = `${height}px`;
      bar.style.width = `${width}px`;
      bar.classList.add('is-visible');

      const scrollEl = bar.querySelector('.agy-pc-ltab-scroll');
      updateLeftTabsFade(scrollEl);
    };

    requestAnimationFrame(applyGeometry);
    if (leftTabsReposTimer) clearTimeout(leftTabsReposTimer);
    leftTabsReposTimer = setTimeout(applyGeometry, 180);
  }

  function renderLeftTabs() {
    let bar = document.getElementById(TABS_ID);
    if (!bar) {
      bar = document.createElement('div');
      bar.id = TABS_ID;
      document.body.appendChild(bar);
    }

    bar.textContent = '';

    const sep = document.createElement('span');
    sep.className = 'agy-pc-ltab-sep';
    bar.appendChild(sep);

    const scrollEl = document.createElement('div');
    scrollEl.className = 'agy-pc-ltab-scroll';
    scrollEl.addEventListener('scroll', () => updateLeftTabsFade(scrollEl), { passive: true });
    scrollEl.addEventListener(
      'wheel',
      (e) => {
        if (scrollEl.scrollWidth <= scrollEl.clientWidth) return;
        if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
          scrollEl.scrollLeft += e.deltaY;
          e.preventDefault();
        }
      },
      { passive: false }
    );

    for (const tab of uiState.leftTabs) {
      const conv = getConversationById(tab.id);
      const fullTitle = (conv && conv.displayTitle) || tab.title || tab.id.slice(0, 8);
      const isActive = tab.id === uiState.data.activeId;

      const el = document.createElement('div');
      el.className = 'agy-pc-ltab' + (isActive ? ' is-active' : '');
      el.title = `${fullTitle}\n拖曳至左側對話窗即可引用此對話`;
      attachConversationDrag(el, { id: tab.id, title: fullTitle, fromDrawer: false });

      const dot = document.createElement('span');
      dot.className = 'agy-pc-ltab-dot' + (conv && conv.isRunning ? ' is-running' : '');
      el.appendChild(dot);

      const titleSpan = document.createElement('span');
      titleSpan.className = 'agy-pc-ltab-title';
      titleSpan.textContent = fullTitle;
      el.appendChild(titleSpan);

      if (uiState.leftTabs.length > 1) {
        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.draggable = false;
        closeBtn.className = 'agy-pc-ltab-close';
        closeBtn.textContent = '✕';
        closeBtn.title = '關閉分頁';
        closeBtn.addEventListener('click', async (e) => {
          e.stopPropagation();
          uiState.leftTabs = uiState.leftTabs.filter((t) => t.id !== tab.id);
          saveLeftTabsForWorkspace();
          if (uiState.data.activeId === tab.id && uiState.leftTabs.length > 0) {
            const nextId = uiState.leftTabs[uiState.leftTabs.length - 1].id;
            uiState.data.activeId = nextId;
            await bridgePostAction({ type: 'open', id: nextId });
          }
          renderLeftTabs();
        });
        el.appendChild(closeBtn);
      }

      el.addEventListener('click', async () => {
        if (uiState.data.activeId === tab.id) return;
        uiState.data.activeId = tab.id;
        renderLeftTabs();
        await bridgePostAction({ type: 'open', id: tab.id });
      });

      scrollEl.appendChild(el);
    }

    bar.appendChild(scrollEl);

    const tail = document.createElement('div');
    tail.className = 'agy-pc-ltab-tail';

    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'agy-pc-ltab-add';
    addBtn.textContent = '＋';
    addBtn.title = '從清單新增分頁';
    addBtn.addEventListener('click', () => {
      openDrawer();
    });
    tail.appendChild(addBtn);

    const runningCount = uiState.data.projectConversations.filter(
      (c) => c.isRunning && !c.archived
    ).length;
    if (runningCount >= 2) {
      const warn = document.createElement('span');
      warn.className = 'agy-pc-warn-badge';
      warn.textContent = `⚠ ${runningCount} 執行中`;
      warn.title = `目前專案有 ${runningCount} 則對話同時執行中，請避免讓多個對話編輯同一個檔案以防覆蓋衝突（如需同時改碼建議使用 Git Worktree 分開視窗）。`;
      tail.appendChild(warn);
    }

    bar.appendChild(tail);
    positionLeftTabsBar();
  }

  function getFilteredConversations() {
    const q = uiState.search.trim().toLowerCase();
    const list = uiState.data.projectConversations.filter((c) => {
      if (uiState.filter === 'archived') {
        if (!c.archived) return false;
      } else {
        if (c.archived) return false;
        if (uiState.filter === 'running' && !c.isRunning) return false;
        if (uiState.filter === 'pinned' && !c.pinned) return false;
      }
      if (q) {
        const hay = `${c.displayTitle} ${c.fullTitle} ${c.preview || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return list;
  }

  function isDuplicatePreview(preview, displayTitle, fullTitle) {
    if (!preview) return true;
    const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase();
    const p = norm(preview);
    const d = norm(displayTitle);
    const f = norm(fullTitle);
    if (!p) return true;
    if (p === d || p === f) return true;
    if (f && f.includes(p) && Math.abs(f.length - p.length) <= 6) return true;
    return false;
  }

  function buildConversationCard(conv, showProjectBadge, idx) {
    const card = document.createElement('div');
    card.className = 'agy-pc-card';
    if (conv.id === uiState.data.activeId) card.classList.add('is-active');
    if (idx === uiState.focusedIndex) card.classList.add('is-focused');

    const top = document.createElement('div');
    top.className = 'agy-pc-card-top';

    const titleWrap = document.createElement('div');
    titleWrap.className = 'agy-pc-card-title-wrap';

    if (conv.pinned && !conv.isRunning) {
      const pinEl = document.createElement('span');
      pinEl.className = 'agy-pc-pin-mark';
      pinEl.textContent = '★';
      pinEl.title = '已釘選';
      titleWrap.appendChild(pinEl);
    } else {
      const dot = document.createElement('span');
      dot.className = 'agy-pc-dot' + (conv.isRunning ? ' is-running' : '');
      titleWrap.appendChild(dot);
    }

    const titleEl = document.createElement('span');
    titleEl.className = 'agy-pc-card-title';
    titleEl.textContent = conv.displayTitle;
    titleEl.title = conv.fullTitle;
    titleWrap.appendChild(titleEl);

    const actions = document.createElement('div');
    actions.className = 'agy-pc-card-actions';

    const leftTabBtn = document.createElement('button');
    leftTabBtn.type = 'button';
    leftTabBtn.draggable = false;
    leftTabBtn.className = 'agy-pc-mini-btn is-accent';
    leftTabBtn.textContent = '＋頁';
    leftTabBtn.title = '在左側新增對話分頁（Ctrl+點擊／中鍵）';
    leftTabBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openConversationWithMode(conv.id, 'left-tab');
    });
    actions.appendChild(leftTabBtn);

    const rightTabBtn = document.createElement('button');
    rightTabBtn.type = 'button';
    rightTabBtn.draggable = false;
    rightTabBtn.className = 'agy-pc-mini-btn';
    rightTabBtn.textContent = '◫ 對照';
    rightTabBtn.title = '在右側編輯器開啟唯讀對照分頁（Alt+點擊）';
    rightTabBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openConversationWithMode(conv.id, 'right-tab');
    });
    actions.appendChild(rightTabBtn);

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.draggable = false;
    copyBtn.className = 'agy-pc-mini-btn';
    copyBtn.textContent = '⧉';
    copyBtn.title = '複製對話 ID';
    copyBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      try {
        await navigator.clipboard.writeText(conv.id);
        showToast(`已複製 ID：${conv.id.slice(0, 8)}…`);
      } catch (_) {}
    });
    actions.appendChild(copyBtn);

    const archiveBtn = document.createElement('button');
    archiveBtn.type = 'button';
    archiveBtn.draggable = false;
    archiveBtn.className = 'agy-pc-mini-btn';
    archiveBtn.textContent = conv.archived ? '↩' : '⊟';
    archiveBtn.title = conv.archived ? '解除封存' : '封存對話';
    archiveBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const nextArchived = !conv.archived;
      await bridgePostAction({ type: 'archive', id: conv.id, archived: nextArchived });
      showToast(nextArchived ? `已封存：${conv.displayTitle}` : `已解除封存：${conv.displayTitle}`);
    });
    actions.appendChild(archiveBtn);

    top.appendChild(titleWrap);
    top.appendChild(actions);
    card.appendChild(top);

    if (uiState.density === 'comfortable' && !isDuplicatePreview(conv.preview, conv.displayTitle, conv.fullTitle)) {
      const previewEl = document.createElement('div');
      previewEl.className = 'agy-pc-preview';
      previewEl.textContent = conv.preview;
      card.appendChild(previewEl);
    }

    const meta = document.createElement('div');
    meta.className = 'agy-pc-meta';

    const metaLeft = document.createElement('div');
    metaLeft.className = 'agy-pc-meta-left';
    if (showProjectBadge && conv.projectName) {
      const projTag = document.createElement('span');
      projTag.className = 'agy-pc-proj-tag';
      projTag.textContent = conv.projectName;
      metaLeft.appendChild(projTag);
    }
    const stepsEl = document.createElement('span');
    stepsEl.textContent = `${conv.stepCount || 0} 步驟${conv.isRunning ? ' · 執行中' : ''}`;
    metaLeft.appendChild(stepsEl);

    const timeEl = document.createElement('span');
    timeEl.textContent = formatRelativeTime(conv.updatedAtMs);

    meta.appendChild(metaLeft);
    meta.appendChild(timeEl);
    card.appendChild(meta);

    card.addEventListener('click', (e) => {
      let mode = uiState.clickMode;
      if (e.ctrlKey || e.metaKey) mode = 'left-tab';
      else if (e.altKey) mode = 'right-tab';
      openConversationWithMode(conv.id, mode);
    });

    card.addEventListener('auxclick', (e) => {
      if (e.button === 1) {
        e.preventDefault();
        openConversationWithMode(conv.id, 'left-tab');
      }
    });

    attachConversationDrag(card, { id: conv.id, title: conv.displayTitle, fromDrawer: true });

    return card;
  }

  function ensureBackdropElement() {
    let backdrop = document.getElementById(BACKDROP_ID);
    if (backdrop) return backdrop;
    backdrop = document.createElement('div');
    backdrop.id = BACKDROP_ID;
    backdrop.addEventListener('click', () => closeDrawer());
    document.body.appendChild(backdrop);
    return backdrop;
  }

  function ensureDrawerElement() {
    ensureBackdropElement();
    let drawer = document.getElementById(DRAWER_ID);
    if (drawer) return drawer;

    drawer = document.createElement('section');
    drawer.id = DRAWER_ID;
    drawer.setAttribute('aria-label', '專案對話抽屜');

    // Header
    const header = document.createElement('div');
    header.className = 'agy-pc-header';

    const titleWrap = document.createElement('div');
    titleWrap.className = 'agy-pc-title-wrap';
    const titleEl = document.createElement('span');
    titleEl.className = 'agy-pc-title';
    titleEl.textContent = '專案對話';
    const projPill = document.createElement('span');
    projPill.className = 'agy-pc-proj-pill';
    projPill.id = 'agy-pc-proj-pill';
    titleWrap.appendChild(titleEl);
    titleWrap.appendChild(projPill);

    const hActions = document.createElement('div');
    hActions.className = 'agy-pc-hactions';

    const densityBtn = document.createElement('button');
    densityBtn.type = 'button';
    densityBtn.className = 'agy-pc-icon-btn';
    densityBtn.id = 'agy-pc-density-btn';
    densityBtn.title = '切換標準摘要／精簡單行';
    densityBtn.textContent = '☰';
    densityBtn.addEventListener('click', () => {
      uiState.density = uiState.density === 'comfortable' ? 'compact' : 'comfortable';
      savePrefs();
      renderDrawer();
    });

    const refreshBtn = document.createElement('button');
    refreshBtn.type = 'button';
    refreshBtn.className = 'agy-pc-icon-btn';
    refreshBtn.title = '重新整理';
    refreshBtn.textContent = '↻';
    refreshBtn.addEventListener('click', async () => {
      await bridgePostAction({ type: 'refresh' });
      showToast('已重新整理專案對話');
    });

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'agy-pc-icon-btn';
    closeBtn.title = '關閉 (Esc)';
    closeBtn.textContent = '✕';
    closeBtn.addEventListener('click', closeDrawer);

    hActions.appendChild(densityBtn);
    hActions.appendChild(refreshBtn);
    hActions.appendChild(closeBtn);
    header.appendChild(titleWrap);
    header.appendChild(hActions);
    drawer.appendChild(header);

    // Click mode bar
    const modeBar = document.createElement('div');
    modeBar.className = 'agy-pc-mode-bar';
    const modeSeg = document.createElement('div');
    modeSeg.className = 'agy-pc-mode-seg';
    modeSeg.id = 'agy-pc-mode-seg';
    const modes = [
      { key: 'replace', label: '目前頁切換', title: '點擊直接切換目前對話（Ctrl+點／中鍵＝左側新頁，Alt+點＝右側對照）' },
      { key: 'left-tab', label: '開左側新分頁', title: '點擊於左側新增對話分頁（可拖曳分頁或卡片至對話窗引用）' },
      { key: 'right-tab', label: '開右側對照頁', title: '點擊於右側編輯器開啟唯讀對照頁（Alt+點快速開啟）' }
    ];
    for (const m of modes) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'agy-pc-mode-btn';
      btn.dataset.mode = m.key;
      btn.textContent = m.label;
      btn.title = m.title;
      btn.addEventListener('click', () => {
        uiState.clickMode = m.key;
        savePrefs();
        renderDrawer();
      });
      modeSeg.appendChild(btn);
    }
    modeBar.appendChild(modeSeg);
    drawer.appendChild(modeBar);

    // Search + filter bar
    const controls = document.createElement('div');
    controls.className = 'agy-pc-controls';

    const searchRow = document.createElement('div');
    searchRow.className = 'agy-pc-search-row';

    const searchWrap = document.createElement('div');
    searchWrap.className = 'agy-pc-search-wrap';
    const searchInput = document.createElement('input');
    searchInput.type = 'text';
    searchInput.id = 'agy-pc-search-input';
    searchInput.className = 'agy-pc-search-input';
    searchInput.placeholder = '搜尋對話標題或摘要…';
    searchInput.addEventListener('input', (e) => {
      uiState.search = e.target.value;
      uiState.focusedIndex = -1;
      renderListOnly();
    });
    searchWrap.appendChild(searchInput);

    const newBtn = document.createElement('button');
    newBtn.type = 'button';
    newBtn.className = 'agy-pc-new-btn';
    newBtn.textContent = '＋ 新對話';
    newBtn.addEventListener('click', async () => {
      await bridgePostAction({ type: 'newConversation' });
      closeDrawer();
    });

    searchRow.appendChild(searchWrap);
    searchRow.appendChild(newBtn);
    controls.appendChild(searchRow);

    const filterRow = document.createElement('div');
    filterRow.className = 'agy-pc-filter-row';
    filterRow.id = 'agy-pc-filter-row';
    const filters = [
      { key: 'all', label: '全部' },
      { key: 'running', label: '執行中' },
      { key: 'pinned', label: '已釘選' },
      { key: 'archived', label: '已封存' }
    ];
    for (const f of filters) {
      const fBtn = document.createElement('button');
      fBtn.type = 'button';
      fBtn.className = 'agy-pc-filter-pill';
      fBtn.dataset.filter = f.key;
      fBtn.textContent = f.label;
      fBtn.addEventListener('click', () => {
        uiState.filter = f.key;
        uiState.focusedIndex = -1;
        renderDrawer();
      });
      filterRow.appendChild(fBtn);
    }
    controls.appendChild(filterRow);
    drawer.appendChild(controls);

    // List container
    const listEl = document.createElement('div');
    listEl.className = 'agy-pc-list';
    listEl.id = 'agy-pc-list';
    drawer.appendChild(listEl);

    // Footer
    const footer = document.createElement('div');
    footer.className = 'agy-pc-footer';
    const fLeft = document.createElement('span');
    fLeft.textContent = 'Ctrl+點 左頁 · Alt+點 對照 · 拖曳引用';
    const fRight = document.createElement('span');
    fRight.textContent = 'Ctrl+Alt+C';
    footer.appendChild(fLeft);
    footer.appendChild(fRight);
    drawer.appendChild(footer);

    // 鍵盤導覽
    drawer.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeDrawer();
        return;
      }
      const items = getFilteredConversations();
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (items.length > 0) {
          uiState.focusedIndex = (uiState.focusedIndex + 1) % items.length;
          renderListOnly();
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (items.length > 0) {
          uiState.focusedIndex = uiState.focusedIndex <= 0 ? items.length - 1 : uiState.focusedIndex - 1;
          renderListOnly();
        }
      } else if (e.key === 'Enter' && uiState.focusedIndex >= 0 && items[uiState.focusedIndex]) {
        e.preventDefault();
        let mode = uiState.clickMode;
        if (e.ctrlKey || e.metaKey) mode = 'left-tab';
        else if (e.altKey) mode = 'right-tab';
        openConversationWithMode(items[uiState.focusedIndex].id, mode);
      }
    });

    document.body.appendChild(drawer);
    return drawer;
  }

  function renderListOnly() {
    const listEl = document.getElementById('agy-pc-list');
    if (!listEl) return;
    listEl.textContent = '';

    const items = getFilteredConversations();
    if (items.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'agy-pc-empty';
      empty.textContent = uiState.data.workspaceKey
        ? '找不到符合條件的專案對話'
        : '請先開啟專案資料夾，即可顯示專屬對話';
      listEl.appendChild(empty);
    } else {
      items.forEach((conv, idx) => {
        listEl.appendChild(buildConversationCard(conv, false, idx));
      });
    }

    const otherList = uiState.data.otherConversations || [];
    if (otherList.length > 0) {
      const otherWrap = document.createElement('div');
      otherWrap.className = 'agy-pc-other-wrap';

      const toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.className = 'agy-pc-other-toggle';
      const labelSpan = document.createElement('span');
      labelSpan.textContent = `其他專案 / 近期對話 (${otherList.length})`;
      const arrowSpan = document.createElement('span');
      arrowSpan.textContent = uiState.otherExpanded ? '▾' : '▸';
      toggleBtn.appendChild(labelSpan);
      toggleBtn.appendChild(arrowSpan);
      toggleBtn.addEventListener('click', () => {
        uiState.otherExpanded = !uiState.otherExpanded;
        renderListOnly();
      });
      otherWrap.appendChild(toggleBtn);

      if (uiState.otherExpanded) {
        otherList.forEach((conv) => {
          otherWrap.appendChild(buildConversationCard(conv, true, -1));
        });
      }
      listEl.appendChild(otherWrap);
    }
  }

  function renderDrawer() {
    const drawer = ensureDrawerElement();
    const projPill = document.getElementById('agy-pc-proj-pill');
    if (projPill) {
      projPill.textContent = uiState.data.workspaceName || '未開啟專案';
    }

    const modeSeg = document.getElementById('agy-pc-mode-seg');
    if (modeSeg) {
      modeSeg.querySelectorAll('.agy-pc-mode-btn').forEach((btn) => {
        btn.classList.toggle('is-active', btn.dataset.mode === uiState.clickMode);
      });
    }

    const activeCount = uiState.data.projectConversations.filter((c) => !c.archived).length;
    const filterRow = document.getElementById('agy-pc-filter-row');
    if (filterRow) {
      filterRow.querySelectorAll('.agy-pc-filter-pill').forEach((btn) => {
        const key = btn.dataset.filter;
        btn.classList.toggle('is-active', key === uiState.filter);
        if (key === 'all') btn.textContent = `全部 (${activeCount})`;
      });
    }

    renderListOnly();
    drawer.classList.toggle('is-open', uiState.isOpen);
    const backdrop = document.getElementById(BACKDROP_ID);
    if (backdrop) backdrop.classList.toggle('is-open', uiState.isOpen);
  }

  function openDrawer() {
    uiState.isOpen = true;
    renderDrawer();
    emitDrawerChange();
    bridgeGetState();
    setTimeout(() => {
      const input = document.getElementById('agy-pc-search-input');
      if (input instanceof HTMLInputElement) {
        input.focus();
      }
    }, 60);
  }

  function closeDrawer() {
    if (!uiState.isOpen) return;
    uiState.isOpen = false;
    const drawer = document.getElementById(DRAWER_ID);
    if (drawer) drawer.classList.remove('is-open');
    const backdrop = document.getElementById(BACKDROP_ID);
    if (backdrop) backdrop.classList.remove('is-open');
    emitDrawerChange();
  }

  function toggleDrawer() {
    if (uiState.isOpen) closeDrawer();
    else openDrawer();
  }

  function parseBridgeLabel(label) {
    if (!label || !label.startsWith('agy-pc-bridge:')) return null;
    const parts = label.split(':');
    if (parts.length < 6) return null;
    return {
      port: Number(parts[1]) || 0,
      token: parts[2] || '',
      rev: Number(parts[3]) || 0,
      toggleSeq: Number(parts[4]) || 0,
      promotedSeq: Number(parts[5]) || 0
    };
  }

  function attachBridgeObserver() {
    const el = document.getElementById(BRIDGE_ID);
    if (!el) return false;

    const handleChange = async () => {
      const target = el.querySelector('a') || el;
      const label = target.getAttribute('aria-label') || el.getAttribute('aria-label') || '';
      const parsed = parseBridgeLabel(label);
      if (!parsed || !parsed.port || !parsed.token) return;

      const prev = uiState.bridge;
      const isFirst = !prev.port;
      uiState.bridge = parsed;

      if (isFirst || parsed.rev !== prev.rev) {
        await bridgeGetState();
      }
      if (!isFirst && parsed.toggleSeq !== prev.toggleSeq) {
        toggleDrawer();
      }
      if (!isFirst && parsed.promotedSeq !== prev.promotedSeq) {
        const st = await bridgeGetState();
        if (st && st.promotedId) {
          ensureTabInList(st.promotedId, false);
          uiState.data.activeId = st.promotedId;
          renderLeftTabs();
        }
      }
    };

    const obs = new MutationObserver(handleChange);
    obs.observe(el, {
      attributes: true,
      subtree: true,
      attributeFilter: ['aria-label']
    });
    handleChange();
    return true;
  }

  function mount() {
    loadPrefs();
    injectStyle();
    ensureDrawerElement();

    // 異常中斷拖曳時的清理備援
    window.addEventListener('blur', () => endConversationDrag(null));
    document.addEventListener('drop', () => endConversationDrag(null));

    // 點擊抽屜外部自動收合
    document.addEventListener('mousedown', (e) => {
      if (!uiState.isOpen) return;
      const drawer = document.getElementById(DRAWER_ID);
      const railBtn = document.querySelector('#agy-left-workflow-rail [data-agy-id="project-conversations"]');
      if (drawer && drawer.contains(e.target)) return;
      if (railBtn && railBtn.contains(e.target)) return;
      closeDrawer();
    });

    // 追蹤左側 Auxiliary Bar 幾何變化以定位虛擬分頁列
    window.addEventListener('resize', positionLeftTabsBar);
    const wb = document.querySelector('.monaco-workbench');
    if (wb) {
      const wbObs = new MutationObserver(() => positionLeftTabsBar());
      wbObs.observe(wb, { attributes: true, attributeFilter: ['class'] });
    }
    const aux = document.querySelector('.part.auxiliarybar');
    if (aux) {
      const auxObs = new MutationObserver(() => positionLeftTabsBar());
      auxObs.observe(aux, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] });
      if (typeof ResizeObserver === 'function') {
        const resObs = new ResizeObserver(() => positionLeftTabsBar());
        resObs.observe(aux);
      }
    }

    if (!attachBridgeObserver()) {
      let tries = 0;
      const bridgePoll = setInterval(() => {
        tries += 1;
        if (attachBridgeObserver() || tries >= 80) {
          clearInterval(bridgePoll);
        }
      }, 250);
    }

    window.__agyProjectConversations = {
      toggle: toggleDrawer,
      open: openDrawer,
      close: closeDrawer,
      getState: () => ({
        isOpen: uiState.isOpen,
        runningCount: uiState.data.projectConversations.filter((c) => c.isRunning && !c.archived).length
      })
    };
  }

  let bootTries = 0;
  const bootTimer = setInterval(() => {
    bootTries += 1;
    if (document.querySelector('.monaco-workbench')) {
      clearInterval(bootTimer);
      mount();
    } else if (bootTries >= 60) {
      clearInterval(bootTimer);
    }
  }, 150);
})();
