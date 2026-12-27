(function () {
  if (typeof window.__agyProjectConversationsCleanup === 'function') {
    try {
      window.__agyProjectConversationsCleanup();
    } catch (_) {}
  } else if (window.__agyProjectConversationsInstalled) {
    return;
  }
  window.__agyProjectConversationsInstalled = true;

  const cleanupCallbacks = [];
  function onCleanup(fn) {
    cleanupCallbacks.push(fn);
  }

  const STYLE_ID = 'agy-pc-style';
  const VIEWPORT_ID = 'agy-pc-viewport';
  const DRAWER_ID = 'agy-pc-drawer';
  const BACKDROP_ID = 'agy-pc-backdrop';
  const TABS_ID = 'agy-pc-left-tabs';
  const RIGHT_TABS_ID = 'agy-pc-right-tabs';
  const TABS_MENU_ID = 'agy-pc-tabs-menu';
  const LAYOUT_BRIDGE_ID = 'local.antigravity-custom.bridgeLayoutState';
  const DOCK_HEADER_ID = 'agy-pc-dock-header';
  const TOAST_ID = 'agy-pc-toast';
  const BRIDGE_ID = 'local.antigravity-custom.bridgeMeta';

  const PREF_KEY = 'agy.projectConversations.prefs.v1';
  const TABS_KEY_PREFIX = 'agy.projectConversations.leftTabs.v1::';
  const CODEX_DRAFT_TAB_ID = '__codex_new__';
  const GEMINI_DRAFT_TAB_ID = '__gemini_new__';
  const CODEX_UUID_RE = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

  const DOCK_MIN_AUX_WIDTH = 620;
  const DOCK_WIDTH_MIN = 200;
  const DOCK_WIDTH_MAX = 340;
  const DOCK_AGENT_MIN_WIDTH = 320;

  let activeProvider = null;
  const rightLayout = { activeRight: 'code', hasCodex: false, hasReader: false };
  const isDualBrainMode = () => activeProvider === 'gemini' && rightLayout.hasCodex;
  const isDualCodexMode = () => activeProvider === 'codex' && rightLayout.hasCodex;
  let focusedCodexSide = 'left';
  const emptyData = {
    activeId: '', manualOpenSeq: 0, leftActiveId: '', leftOpenSeq: 0,
    rightActiveId: '', rightOpenSeq: 0, rightTabThreadId: '', rightTabIsNew: false, rightHasTab: false,
    workspaceKey: '', workspaceName: '',
    matchedProjectNames: [], projectConversations: [], otherConversations: []
  };
  const dataByProvider = { gemini: { ...emptyData }, codex: { ...emptyData } };
  const leftTabsByProvider = { gemini: [] };
  const codexTabsBySide = { left: [], right: [] };
  const manualSeqByProvider = { gemini: -1, codex: -1 };
  let lastCodexPromotedSeq = 0;
  let lastIncomingRev = -1;
  let codexDraftKnownIds = new Set();
  let codexDraftPending = false;
  let codexDraftTarget = null;
  let codexDraftRequest = null;
  let geminiDraftKnownIds = new Set();
  let geminiDraftPending = false;
  let geminiDraftRequest = null;
  let codexLeftActionsInFlight = 0;
  let codexRightActionsInFlight = 0;
  let codexLeftRestoreTimers = [];
  let codexLeftRestorePoll = null;
  let codexLeftUserActed = false;
  let codexLeftColdConfirmDoneWorkspace = '';
  let codexRightAutoRestoreTimer = null;
  let codexRightRestoredWorkspace = '';
  let codexRightUserActed = false;

  function getProviderData(provider = activeProvider || 'gemini') {
    return dataByProvider[provider] || dataByProvider.gemini;
  }

  function getCodexTabs(side = 'left') {
    return codexTabsBySide[side === 'right' ? 'right' : 'left'];
  }

  function setCodexTabs(side, tabs) {
    codexTabsBySide[side === 'right' ? 'right' : 'left'] = Array.isArray(tabs) ? tabs : [];
  }

  function getProviderTabs(provider = activeProvider || 'gemini', side = 'left') {
    if (provider === 'codex') return getCodexTabs(side);
    return leftTabsByProvider.gemini;
  }

  const uiState = {
    isOpen: false,
    search: '',
    searchOpen: false,
    mainExpanded: true,
    codexExpanded: true,
    otherExpanded: false,
    archivedExpanded: false,
    focusedIndex: -1,
    tabsMenuOpen: false,
    tabsMenuTarget: 'left',
    clickMode: 'replace', // replace | left-tab | right-tab
    density: 'compact', // comfortable | compact
    dockWidth: 248,
    isDocked: false,
    isResizingDock: false,
    bridge: { port: 0, token: '', rev: 0, toggleSeq: 0, promotedSeq: 0 },
    hasLoadedOnce: false,
    get data() { return getProviderData(); },
    get leftTabs() { return activeProvider === 'codex' ? codexTabsBySide.left : leftTabsByProvider.gemini; },
    set leftTabs(tabs) {
      if (activeProvider === 'codex') codexTabsBySide.left = tabs;
      else leftTabsByProvider.gemini = tabs;
    }
  };

  let fetchInFlight = null;
  let pendingRenderAfterDrag = false;
  let relativeTimeTimer = null;
  let lastScrolledActiveTabId = '';

  function createCodicon(name, extraClass) {
    const span = document.createElement('span');
    span.className = 'codicon codicon-' + name + (extraClass ? ' ' + extraClass : '');
    return span;
  }

  function setTextIfChanged(el, nextText) {
    if (!el) return;
    const str = String(nextText == null ? '' : nextText);
    if (el.textContent !== str) {
      el.textContent = str;
    }
  }

  function setAttrIfChanged(el, attr, nextVal) {
    if (!el) return;
    const str = String(nextVal == null ? '' : nextVal);
    if (el.getAttribute(attr) !== str) {
      el.setAttribute(attr, str);
    }
  }

  function toggleClassIfChanged(el, cls, force) {
    if (!el) return;
    const want = Boolean(force);
    if (el.classList.contains(cls) !== want) {
      el.classList.toggle(cls, want);
    }
  }

  function setDisplayIfChanged(el, nextDisplay) {
    if (!el) return;
    if (el.style.display !== nextDisplay) {
      el.style.display = nextDisplay;
    }
  }

  function clampDockWidth(val) {
    const n = Number(val);
    if (!Number.isFinite(n)) return 248;
    return Math.max(DOCK_WIDTH_MIN, Math.min(DOCK_WIDTH_MAX, Math.round(n)));
  }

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
        if (typeof parsed.isOpen === 'boolean') {
          uiState.isOpen = parsed.isOpen;
        }
        if (parsed.dockWidth !== undefined) {
          uiState.dockWidth = clampDockWidth(parsed.dockWidth);
        }
      }
    } catch (_) {}
  }

  function savePrefs() {
    try {
      localStorage.setItem(
        PREF_KEY,
        JSON.stringify({
          clickMode: uiState.clickMode,
          density: uiState.density,
          isOpen: uiState.isOpen,
          dockWidth: uiState.dockWidth
        })
      );
    } catch (_) {}
  }

  function getTabsStorageKey(provider, side = 'left') {
    if (provider === 'codex') {
      const prefix = side === 'right' ? 'agy-pc-codex-right-tabs-v1:' : 'agy-pc-codex-left-tabs-v1:';
      return prefix + (getProviderData('codex').workspaceKey || 'global');
    }
    return TABS_KEY_PREFIX + (getProviderData(provider).workspaceKey || 'global');
  }

  function filterSavedTabList(raw) {
    if (!Array.isArray(raw)) return [];
    const seen = new Set();
    const out = [];
    for (const tab of raw) {
      if (!tab || typeof tab.id !== 'string' || !tab.id) continue;
      if (tab.isDraft || tab.id === CODEX_DRAFT_TAB_ID || tab.id === GEMINI_DRAFT_TAB_ID) continue;
      if (seen.has(tab.id)) continue;
      seen.add(tab.id);
      out.push({ id: tab.id, title: typeof tab.title === 'string' ? tab.title : '' });
    }
    return out;
  }

  function dedupeCodexSideTabs(prioritySide = 'right') {
    const keepSide = prioritySide === 'left' ? 'left' : 'right';
    const otherSide = keepSide === 'right' ? 'left' : 'right';
    const dedupeSelf = (tabs) => {
      const seen = new Set();
      return tabs.filter((tab) => {
        if (!tab || typeof tab.id !== 'string' || !tab.id || seen.has(tab.id)) return false;
        seen.add(tab.id);
        return true;
      });
    };
    const kept = dedupeSelf(getCodexTabs(keepSide));
    const keepIds = new Set(kept.map((t) => t.id));
    const other = dedupeSelf(getCodexTabs(otherSide)).filter((tab) => !keepIds.has(tab.id));
    setCodexTabs(keepSide, kept);
    setCodexTabs(otherSide, other);
  }

  function loadLeftTabsForWorkspace(provider) {
    if (provider !== 'codex') {
      leftTabsByProvider.gemini = [];
      try {
        const saved = JSON.parse(localStorage.getItem(getTabsStorageKey('gemini')) || '[]');
        leftTabsByProvider.gemini = filterSavedTabList(saved);
      } catch (_) {}
      return;
    }

    codexTabsBySide.left = [];
    codexTabsBySide.right = [];
    const wk = getProviderData('codex').workspaceKey || 'global';
    try {
      const leftKey = getTabsStorageKey('codex', 'left');
      const rightKey = getTabsStorageKey('codex', 'right');
      const rawLeft = localStorage.getItem(leftKey);
      const rawRight = localStorage.getItem(rightKey);

      if (rawLeft === null && rawRight === null) {
        const legacyRaw = localStorage.getItem('agy-pc-codex-tabs-v1:' + wk);
        const legacyTabs = legacyRaw ? filterSavedTabList(JSON.parse(legacyRaw)) : [];
        const savedRightId = readSavedCodexId('right') || readSavedCodexId('shared');
        const savedLeftId = readSavedCodexId('left');
        const rightTabs = [];
        const leftTabs = [];
        const rightPreferred = rightLayout.hasCodex || !savedLeftId || savedRightId === savedLeftId;
        for (const tab of legacyTabs) {
          if (tab.id === savedRightId && (rightPreferred || tab.id !== savedLeftId)) {
            rightTabs.push(tab);
          } else if (tab.id === savedLeftId) {
            leftTabs.push(tab);
          } else if (rightPreferred) {
            rightTabs.push(tab);
          } else {
            leftTabs.push(tab);
          }
        }
        if (legacyTabs.length > 0 && rightTabs.length === 0 && leftTabs.length > 1) {
          rightTabs.push(leftTabs.pop());
        }
        codexTabsBySide.right = rightTabs;
        codexTabsBySide.left = leftTabs;
        dedupeCodexSideTabs('right');
        saveLeftTabsForWorkspace('codex', 'both');
        return;
      }

      if (rawLeft !== null) codexTabsBySide.left = filterSavedTabList(JSON.parse(rawLeft));
      if (rawRight !== null) codexTabsBySide.right = filterSavedTabList(JSON.parse(rawRight));
      dedupeCodexSideTabs('right');
    } catch (_) {}
  }

  function saveLeftTabsForWorkspace(provider = activeProvider || 'gemini', side = 'left') {
    try {
      if (provider !== 'codex') {
        const tabs = leftTabsByProvider.gemini.filter(tab =>
          !tab.isDraft && tab.id !== CODEX_DRAFT_TAB_ID && tab.id !== GEMINI_DRAFT_TAB_ID);
        localStorage.setItem(getTabsStorageKey('gemini'), JSON.stringify(tabs));
        return;
      }
      const sides = side === 'both' ? ['left', 'right'] : [side === 'right' ? 'right' : 'left'];
      for (const s of sides) {
        const tabs = getCodexTabs(s).filter(tab =>
          !tab.isDraft && tab.id !== CODEX_DRAFT_TAB_ID && tab.id !== GEMINI_DRAFT_TAB_ID);
        localStorage.setItem(getTabsStorageKey('codex', s), JSON.stringify(tabs));
      }
    } catch (_) {}
  }

  function codexActiveStorageKey(target = 'shared') {
    let prefix = 'agy-pc-codex-active-v1:';
    if (target === 'left') prefix = 'agy-pc-codex-left-active-v1:';
    else if (target === 'right') prefix = 'agy-pc-codex-right-active-v1:';
    return prefix + (getProviderData('codex').workspaceKey || 'global');
  }

  function saveActiveCodexId(id, target) {
    if (!id || id === CODEX_DRAFT_TAB_ID) return;
    try { localStorage.setItem(codexActiveStorageKey(target), id); } catch (_) {}
  }

  function readSavedCodexId(target) {
    try { return localStorage.getItem(codexActiveStorageKey(target)) || ''; } catch (_) { return ''; }
  }

  function getCodexActiveId(side = 'left') {
    const data = getProviderData('codex');
    return side === 'right' ? (data.rightActiveId || '') : (data.leftActiveId || '');
  }

  function getOtherSideCodexId(side) {
    const data = getProviderData('codex');
    if (side === 'left') {
      if (!rightLayout.hasCodex && !data.rightHasTab) return '';
      const id = data.rightTabThreadId || data.rightActiveId || '';
      return id && id !== CODEX_DRAFT_TAB_ID ? id : '';
    }
    const id = data.leftActiveId || '';
    return id && id !== CODEX_DRAFT_TAB_ID ? id : '';
  }

  function getCodexPreferredAltIds(excludeId, side = 'left') {
    const sameSide = getCodexTabs(side)
      .map(tab => tab.id)
      .filter(id => id && id !== excludeId && id !== CODEX_DRAFT_TAB_ID)
      .reverse();
    const otherSide = getCodexTabs(side === 'right' ? 'left' : 'right')
      .map(tab => tab.id)
      .filter(id => id && id !== excludeId && id !== CODEX_DRAFT_TAB_ID)
      .reverse();
    return [...sameSide, ...otherSide];
  }

  function getCurrentLeftPanelMode() {
    const wb = document.querySelector('.monaco-workbench');
    if (!wb || wb.classList.contains('noauxiliarybar')) return 'collapsed';
    const aux = getAuxActiveProvider();
    return aux === 'codex' ? 'codex' : aux === 'gemini' ? 'gemini' : 'other';
  }

  function isLeftCodexWebviewMounted() {
    const wb = document.querySelector('.monaco-workbench');
    if (!wb || wb.classList.contains('noauxiliarybar') || getAuxActiveProvider() !== 'codex') return false;
    const iframe = wb.querySelector('div[data-agy-wv="aux"] iframe.webview') ||
      wb.querySelector('.part.auxiliarybar iframe.webview');
    if (!(iframe instanceof HTMLElement)) return false;
    const rect = iframe.getBoundingClientRect();
    return rect.width > 40 && rect.height > 40;
  }

  function cancelCodexAutoRestore() {
    while (codexLeftRestoreTimers.length > 0) {
      clearTimeout(codexLeftRestoreTimers.pop());
    }
    if (codexLeftRestorePoll) {
      clearInterval(codexLeftRestorePoll);
      codexLeftRestorePoll = null;
    }
  }

  function cancelRightCodexAutoRestore() {
    if (codexRightAutoRestoreTimer) {
      clearTimeout(codexRightAutoRestoreTimer);
      codexRightAutoRestoreTimer = null;
    }
  }

  function pickCodexRestoreTarget(side) {
    const data = getProviderData('codex');
    const otherSide = side === 'right' ? 'left' : 'right';
    const excludedId = getOtherSideCodexId(side);
    const otherTabIds = new Set(getCodexTabs(otherSide).map(t => t.id));
    const isValid = id => !!id && id !== CODEX_DRAFT_TAB_ID && id !== excludedId && !!getConversationById(id, 'codex');
    const isStrict = id => isValid(id) && !otherTabIds.has(id);
    const ownTabs = getCodexTabs(side).map(tab => tab.id).reverse();
    const projIds = data.projectConversations.filter(c => !c.archived).map(c => c.id);
    const candidates = side === 'right'
      ? [readSavedCodexId('right'), readSavedCodexId('shared'), ...ownTabs, ...projIds]
      : [readSavedCodexId('left'), ...ownTabs, readSavedCodexId('shared'), ...projIds];
    return candidates.find(isStrict) || candidates.find(isValid) || '';
  }

  function scheduleCodexAutoRestore() {
    const data = getProviderData('codex');
    if (activeProvider !== 'codex' || codexLeftUserActed || codexLeftActionsInFlight ||
        !uiState.hasLoadedOnce || data.leftOpenSeq !== 0 || codexDraftTarget === 'left') return;
    if (codexLeftRestoreTimers.length > 0 || codexLeftRestorePoll) return;

    const target = pickCodexRestoreTarget('left');
    if (!target) return;
    const targetWorkspace = data.workspaceKey;

    const enqueuePhasedRestore = () => {
      if (activeProvider !== 'codex' || codexLeftUserActed || codexLeftActionsInFlight || codexDraftTarget === 'left') return;
      const runStage = (confirmCold) => {
        const current = getProviderData('codex');
        if (activeProvider !== 'codex' || getAuxActiveProvider() !== 'codex') return;
        if (codexLeftUserActed || codexLeftActionsInFlight || codexDraftTarget === 'left') return;
        if (current.workspaceKey !== targetWorkspace) return;
        if (!confirmCold && current.leftOpenSeq !== 0) return;
        let effectiveTarget = target;
        if (effectiveTarget === getOtherSideCodexId('left')) {
          effectiveTarget = pickCodexRestoreTarget('left');
        }
        if (!effectiveTarget || effectiveTarget === getOtherSideCodexId('left')) return;
        if (confirmCold && current.leftActiveId && current.leftActiveId !== effectiveTarget) return;
        if (confirmCold) {
          if (codexLeftColdConfirmDoneWorkspace === targetWorkspace) return;
          codexLeftColdConfirmDoneWorkspace = targetWorkspace;
        }
        void bridgePostAction({
          type: 'open', id: effectiveTarget, provider: 'codex', target: 'left',
          autoRestore: true, preferredAltIds: getCodexPreferredAltIds(effectiveTarget, 'right')
        });
      };

      const t1 = setTimeout(() => {
        codexLeftRestoreTimers = codexLeftRestoreTimers.filter(id => id !== t1);
        runStage(false);
      }, 600);
      codexLeftRestoreTimers.push(t1);

      if (codexLeftColdConfirmDoneWorkspace !== targetWorkspace) {
        const t2 = setTimeout(() => {
          codexLeftRestoreTimers = codexLeftRestoreTimers.filter(id => id !== t2);
          runStage(true);
        }, 3200);
        codexLeftRestoreTimers.push(t2);
      }
    };

    if (isLeftCodexWebviewMounted()) {
      enqueuePhasedRestore();
      return;
    }

    let waitTries = 0;
    codexLeftRestorePoll = setInterval(() => {
      waitTries += 1;
      const current = getProviderData('codex');
      if (activeProvider !== 'codex' || codexLeftUserActed || codexDraftTarget === 'left' ||
          current.workspaceKey !== targetWorkspace || current.leftOpenSeq !== 0) {
        cancelCodexAutoRestore();
        return;
      }
      if (isLeftCodexWebviewMounted()) {
        clearInterval(codexLeftRestorePoll);
        codexLeftRestorePoll = null;
        enqueuePhasedRestore();
      } else if (waitTries >= 50) {
        clearInterval(codexLeftRestorePoll);
        codexLeftRestorePoll = null;
      }
    }, 300);
  }

  function scheduleRightCodexAutoRestore() {
    const data = getProviderData('codex');
    if (!uiState.hasLoadedOnce || rightLayout.activeRight !== 'codex') return;
    if (!data.rightTabIsNew || data.rightTabThreadId || data.rightOpenSeq !== 0) return;
    if (codexRightUserActed || codexRightActionsInFlight || codexDraftPending || codexDraftTarget === 'right') return;
    if (codexRightRestoredWorkspace === data.workspaceKey || codexRightAutoRestoreTimer) return;

    const target = pickCodexRestoreTarget('right');
    if (!target) return;
    const targetWorkspace = data.workspaceKey;

    codexRightAutoRestoreTimer = setTimeout(() => {
      codexRightAutoRestoreTimer = null;
      const current = getProviderData('codex');
      if (rightLayout.activeRight !== 'codex' || !current.rightTabIsNew || current.rightTabThreadId || current.rightOpenSeq !== 0) return;
      if (codexRightUserActed || codexRightActionsInFlight || codexDraftPending || codexDraftTarget === 'right') return;
      if (current.workspaceKey !== targetWorkspace) return;
      let effectiveTarget = target;
      if (effectiveTarget === getOtherSideCodexId('right')) {
        effectiveTarget = pickCodexRestoreTarget('right');
      }
      if (!effectiveTarget || effectiveTarget === getOtherSideCodexId('right')) return;
      codexRightRestoredWorkspace = targetWorkspace;
      void bridgePostAction({
        type: 'open', id: effectiveTarget, provider: 'codex', target: 'right',
        autoRestore: true, preferredAltIds: getCodexPreferredAltIds(effectiveTarget, 'left')
      });
    }, 350);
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

      /* 讓左側 Auxiliary Bar 內建面板（如專案對話 TreeView）與右側 Explorer 共用圓角薄毛玻璃列風格 */
      .monaco-workbench .part.auxiliarybar .pane-body .monaco-list-row {
        left: 0 !important;
        width: 100% !important;
        padding-left: 8px !important;
        padding-right: 12px !important;
        border: none !important;
        background: transparent !important;
        box-shadow: none !important;
        overflow: visible !important;
        z-index: 1 !important;
      }

      .monaco-workbench .part.auxiliarybar .pane-body .monaco-list-row::before {
        content: '';
        position: absolute;
        inset: 0.5px 8px;
        border-radius: 7px;
        border: 1px solid transparent;
        background: transparent;
        pointer-events: none;
        z-index: -1;
        transition: background 140ms ease, border-color 140ms ease, box-shadow 140ms ease;
      }

      .monaco-workbench .part.auxiliarybar .pane-body .monaco-list-row:hover:not(.selected):not(.monaco-tree-sticky-row)::before {
        background: var(--agy-row-hover, rgba(255, 255, 255, 0.045)) !important;
      }

      .monaco-workbench .part.auxiliarybar .pane-body .monaco-list-row.selected:not(.monaco-tree-sticky-row) {
        z-index: 2 !important;
        color: var(--agy-fg-active, #F2F5FA) !important;
      }

      .monaco-workbench .part.auxiliarybar .pane-body .monaco-list-row.selected:not(.monaco-tree-sticky-row)::before {
        background: var(--agy-glass-bg, linear-gradient(180deg, rgba(255, 255, 255, 0.095) 0%, rgba(255, 255, 255, 0.05) 100%)) !important;
        border: 1px solid var(--agy-glass-border, rgba(255, 255, 255, 0.11)) !important;
        box-shadow: var(--agy-glass-shadow, inset 0 1px 0 rgba(255, 255, 255, 0.13), 0 2px 6px rgba(0, 0, 0, 0.15)) !important;
      }

      .monaco-workbench .part.auxiliarybar .pane-body .monaco-list-row.focused:not(.selected):not(.monaco-tree-sticky-row)::before {
        background: transparent !important;
        border: 1px solid var(--agy-focus-ring, rgba(139, 181, 197, 0.35)) !important;
        box-shadow: none !important;
      }

      #${VIEWPORT_ID},
      #${DRAWER_ID},
      #${TABS_ID},
      #${TABS_MENU_ID},
      #${DOCK_HEADER_ID},
      #${TOAST_ID} {
        --agy-pc-bg: #2B303C;
        --agy-pc-shell: var(--agy-shell, #393D49);
        --agy-pc-pane-fg: #9AA4B6;
        --agy-pc-card: var(--agy-card, #2E3440);
        --agy-pc-track: rgba(31, 36, 45, 0.78);
        --agy-pc-surface: rgba(255, 255, 255, 0.038);
        --agy-pc-row-hover: var(--agy-row-hover, rgba(255, 255, 255, 0.048));
        --agy-pc-hover: var(--agy-hover, rgba(255, 255, 255, 0.065));
        --agy-pc-glass-bg: var(--agy-glass-bg, linear-gradient(180deg, rgba(255, 255, 255, 0.095) 0%, rgba(255, 255, 255, 0.05) 100%));
        --agy-pc-glass-border: var(--agy-glass-border, rgba(255, 255, 255, 0.11));
        --agy-pc-glass-shadow: var(--agy-glass-shadow, inset 0 1px 0 rgba(255, 255, 255, 0.13), 0 2px 6px rgba(0, 0, 0, 0.15));
        --agy-pc-border: var(--agy-card-border, rgba(255, 255, 255, 0.085));
        --agy-pc-seam: rgba(255, 255, 255, 0.11);
        --agy-pc-border-soft: rgba(255, 255, 255, 0.065);
        --agy-pc-focus-ring: var(--agy-focus-ring, rgba(139, 181, 197, 0.42));
        --agy-pc-text: var(--agy-fg-active, #F2F5FA);
        --agy-pc-text-body: var(--agy-fg, #D8DEE9);
        --agy-pc-text-muted: var(--agy-fg-muted, #9AA3B5);
        --agy-pc-text-dim: #8590A5;
        --agy-pc-accent: #8BB5C5;
        --agy-pc-running: #88C0D0;
        --agy-pc-pin: #EBCB8B;
        --agy-pc-input-bg: rgba(31, 36, 45, 0.52);
        --agy-pc-action-bg: #3F4451;
        --agy-pc-backdrop-bg: rgba(15, 18, 25, 0.46);
        --agy-pc-tab-close-bg: #434856;
        --agy-pc-drawer-shadow: 14px 0 32px rgba(10, 13, 18, 0.42), 3px 0 10px rgba(0, 0, 0, 0.20);
        --agy-pc-shadow: 0 14px 36px rgba(15, 18, 24, 0.42), 0 2px 8px rgba(0, 0, 0, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.07);
        font-family: 'Segoe UI', system-ui, -apple-system, 'Microsoft JhengHei UI', sans-serif;
      }

      body.vscode-light #${VIEWPORT_ID},
      body.vscode-light #${DRAWER_ID},
      body.vscode-light #${TABS_ID},
      body.vscode-light #${TABS_MENU_ID},
      body.vscode-light #${DOCK_HEADER_ID},
      body.vscode-light #${TOAST_ID},
      body:has(.monaco-workbench.vs) #${VIEWPORT_ID},
      body:has(.monaco-workbench.vs) #${DRAWER_ID},
      body:has(.monaco-workbench.vs) #${TABS_ID},
      body:has(.monaco-workbench.vs) #${TABS_MENU_ID},
      body:has(.monaco-workbench.vs) #${DOCK_HEADER_ID},
      body:has(.monaco-workbench.vs) #${TOAST_ID} {
        --agy-pc-bg: #F7F2DF;
        --agy-pc-shell: var(--agy-shell, #EFEAD4);
        --agy-pc-pane-fg: #6C787F;
        --agy-pc-card: var(--agy-card, #FDF6E3);
        --agy-pc-track: rgba(235, 230, 206, 0.9);
        --agy-pc-surface: rgba(92, 106, 114, 0.05);
        --agy-pc-row-hover: var(--agy-row-hover, rgba(92, 106, 114, 0.06));
        --agy-pc-hover: var(--agy-hover, rgba(92, 106, 114, 0.085));
        --agy-pc-glass-bg: var(--agy-glass-bg, linear-gradient(180deg, rgba(255, 255, 255, 0.78) 0%, rgba(255, 255, 255, 0.48) 100%));
        --agy-pc-glass-border: var(--agy-glass-border, rgba(92, 106, 114, 0.18));
        --agy-pc-glass-shadow: var(--agy-glass-shadow, inset 0 1px 0 rgba(255, 255, 255, 0.85), 0 2px 6px rgba(60, 71, 77, 0.10));
        --agy-pc-border: var(--agy-card-border, rgba(92, 106, 114, 0.16));
        --agy-pc-seam: rgba(92, 106, 114, 0.20);
        --agy-pc-border-soft: rgba(92, 106, 114, 0.10);
        --agy-pc-focus-ring: var(--agy-focus-ring, rgba(58, 148, 197, 0.42));
        --agy-pc-text: var(--agy-fg-active, #2D353B);
        --agy-pc-text-body: #3A454D;
        --agy-pc-text-muted: #6C787F;
        --agy-pc-text-dim: #7A8478;
        --agy-pc-accent: #3A94C5;
        --agy-pc-running: #3A94C5;
        --agy-pc-pin: #C98E00;
        --agy-pc-input-bg: rgba(253, 246, 227, 0.92);
        --agy-pc-action-bg: #E7E2CB;
        --agy-pc-backdrop-bg: rgba(45, 53, 59, 0.18);
        --agy-pc-tab-close-bg: #EBE6CE;
        --agy-pc-drawer-shadow: 14px 0 30px rgba(60, 71, 77, 0.18), 2px 0 8px rgba(60, 71, 77, 0.08);
        --agy-pc-shadow: 0 14px 34px rgba(60, 71, 77, 0.16), 0 2px 8px rgba(60, 71, 77, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.75);
      }

      /* 左側虛擬對話分頁列顯示時，全幅讓給對話分頁（保留系統頁籤 DOM 供左側直欄同步與點擊切換） */
      .monaco-workbench.agy-pc-tabs-visible .part.auxiliarybar > .header-or-footer {
        padding-right: 8px !important;
      }

      .monaco-workbench.agy-pc-tabs-visible .part.auxiliarybar > .header-or-footer > .composite-bar-container,
      .monaco-workbench.agy-pc-docked .part.auxiliarybar > .header-or-footer > .composite-bar-container {
        opacity: 0 !important;
        visibility: hidden !important;
        pointer-events: none !important;
      }

      /* 頂部虛擬對話分頁列：全幅不壓扁、Hover 覆蓋關閉鈕、尾端計數下拉選單 */
      #${TABS_ID},
      #${TABS_ID} *,
      #${TABS_MENU_ID},
      #${TABS_MENU_ID} * {
        box-sizing: border-box;
      }

      #${TABS_ID} {
        position: fixed;
        z-index: 2610;
        height: 30px;
        display: none;
        align-items: center;
        gap: 4px;
        padding: 0;
        overflow: hidden;
        user-select: none;
      }

      #${TABS_ID}.is-visible {
        display: flex;
      }

      #${TABS_ID} .agy-pc-win-actions {
        margin-left: auto;
        flex: 0 0 auto;
        display: none;
        align-items: center;
        gap: 2px;
      }

      #${TABS_ID} .agy-pc-win-actions.is-visible {
        display: flex;
      }

      #${TABS_ID} .agy-pc-win-btn {
        width: 22px;
        height: 22px;
        padding: 0;
        border: none;
        border-radius: 5px;
        background: transparent;
        color: var(--agy-pc-text-muted);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: background 140ms ease, color 140ms ease;
      }

      #${TABS_ID} .agy-pc-win-btn:hover {
        background: var(--agy-pc-hover);
        color: var(--agy-pc-text);
      }

      #${TABS_ID} .agy-pc-win-btn .codicon {
        font-size: 16px;
        line-height: 16px;
      }

      #${TABS_ID} .agy-pc-ltab-scroll {
        flex: 0 1 auto;
        min-width: 0;
        height: 30px;
        display: flex;
        align-items: center;
        gap: 4px;
        overflow-x: auto;
        overflow-y: hidden;
        scrollbar-width: none;
      }

      #${TABS_ID} .agy-pc-ltab-scroll::-webkit-scrollbar {
        display: none;
      }

      #${TABS_ID} .agy-pc-ltab-scroll.is-overflow-left {
        -webkit-mask-image: linear-gradient(90deg, transparent 0px, #000 22px, #000 100%);
        mask-image: linear-gradient(90deg, transparent 0px, #000 22px, #000 100%);
      }

      #${TABS_ID} .agy-pc-ltab-scroll.is-overflow-right {
        -webkit-mask-image: linear-gradient(90deg, #000 0px, #000 calc(100% - 22px), transparent 100%);
        mask-image: linear-gradient(90deg, #000 0px, #000 calc(100% - 22px), transparent 100%);
      }

      #${TABS_ID} .agy-pc-ltab-scroll.is-overflow-left.is-overflow-right {
        -webkit-mask-image: linear-gradient(90deg, transparent 0px, #000 22px, #000 calc(100% - 22px), transparent 100%);
        mask-image: linear-gradient(90deg, transparent 0px, #000 22px, #000 calc(100% - 22px), transparent 100%);
      }

      #${TABS_ID} .agy-pc-ltab {
        position: relative;
        height: 24px;
        line-height: 22px;
        padding: 0 10px 0 9px;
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
        flex: 0 0 auto;
        min-width: 84px;
        max-width: 152px;
        transition: background 140ms ease, border-color 140ms ease, color 140ms ease, box-shadow 140ms ease;
      }

      #${TABS_ID} .agy-pc-ltab:hover:not(.is-active) {
        background: var(--agy-pc-hover);
        color: var(--agy-pc-text-body);
      }

      #${TABS_ID} .agy-pc-ltab.is-active {
        min-width: 108px;
        max-width: 210px;
        padding: 0 5px 0 10px;
        background: var(--agy-pc-glass-bg);
        border-color: var(--agy-pc-glass-border);
        box-shadow: var(--agy-pc-glass-shadow);
        color: var(--agy-pc-text);
      }

      #${TABS_ID} .agy-pc-ltab-dot {
        width: 5.5px;
        height: 5.5px;
        border-radius: 999px;
        background: var(--agy-pc-text-dim);
        opacity: 0.7;
        flex-shrink: 0;
      }

      #${TABS_ID} .agy-pc-ltab.is-active .agy-pc-ltab-dot {
        background: var(--agy-pc-accent);
        opacity: 1;
      }

      #${TABS_ID} .agy-pc-ltab.is-other-side:not(.is-active) .agy-pc-ltab-dot {
        background: transparent;
        border: 1.5px solid var(--agy-pc-pin);
        opacity: 0.92;
      }

      #${TABS_ID} .agy-pc-ltab-dot.is-running {
        background: var(--agy-pc-running) !important;
        opacity: 1;
        animation: agyPcPulse 1.8s ease-in-out infinite;
      }

      #${TABS_ID} .agy-pc-ltab-title {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        flex: 1 1 auto;
        min-width: 0;
      }

      #${TABS_ID} .agy-pc-ltab-close {
        width: 18px;
        height: 18px;
        border-radius: 999px;
        border: 0;
        background: transparent;
        color: inherit;
        opacity: 0;
        padding: 0;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        transition: opacity 120ms ease, background 120ms ease;
      }

      #${TABS_ID} .agy-pc-ltab-close .codicon {
        font-size: 12px !important;
        line-height: 1 !important;
      }

      #${TABS_ID} .agy-pc-ltab:not(.is-active) .agy-pc-ltab-close {
        position: absolute;
        right: 3px;
        top: 50%;
        transform: translateY(-50%);
        opacity: 0;
        pointer-events: none;
        background: var(--agy-pc-tab-close-bg);
        box-shadow: -6px 0 8px var(--agy-pc-tab-close-bg);
      }

      #${TABS_ID} .agy-pc-ltab:not(.is-active):hover .agy-pc-ltab-close {
        opacity: 0.92;
        pointer-events: auto;
      }

      #${TABS_ID} .agy-pc-ltab.is-active .agy-pc-ltab-close {
        position: static;
        transform: none;
        opacity: 0.68;
        pointer-events: auto;
        background: transparent;
        box-shadow: none;
      }

      #${TABS_ID} .agy-pc-ltab-close:hover {
        opacity: 1 !important;
        background: var(--agy-pc-hover) !important;
      }

      #${TABS_ID} .agy-pc-ltab-tail {
        flex-shrink: 0;
        display: inline-flex;
        align-items: center;
        gap: 4px;
      }

      #${TABS_ID}.is-tabs-overflow .agy-pc-ltab-tail {
        border-left: 1px solid var(--agy-pc-border-soft);
        padding-left: 5px;
      }

      #${TABS_ID} .agy-pc-ltab-overflow-btn {
        height: 22px;
        padding: 0 7px 0 8px;
        border-radius: 999px;
        border: 1px solid transparent;
        background: var(--agy-pc-surface);
        color: var(--agy-pc-text-muted);
        font-size: 11px;
        font-weight: 600;
        font-family: inherit;
        display: inline-flex;
        align-items: center;
        gap: 3px;
        cursor: pointer;
        flex-shrink: 0;
        transition: background 140ms ease, border-color 140ms ease, color 140ms ease;
      }

      #${TABS_ID} .agy-pc-ltab-overflow-btn .codicon {
        font-size: 11px !important;
        line-height: 1 !important;
      }

      #${TABS_ID} .agy-pc-ltab-overflow-btn:hover {
        background: var(--agy-pc-hover);
        color: var(--agy-pc-text);
      }

      #${TABS_ID} .agy-pc-ltab-overflow-btn.has-overflow,
      #${TABS_ID} .agy-pc-ltab-overflow-btn.is-open {
        border-color: var(--agy-pc-focus-ring);
        background: var(--agy-pc-glass-bg);
        color: var(--agy-pc-text);
      }

      #${TABS_MENU_ID} {
        position: fixed;
        z-index: 2660;
        width: 288px;
        max-width: calc(100vw - 64px);
        max-height: 360px;
        display: none;
        flex-direction: column;
        border-radius: 10px;
        background: var(--agy-pc-bg);
        backdrop-filter: blur(16px);
        border: 1px solid var(--agy-pc-border);
        box-shadow: var(--agy-pc-shadow);
        color: var(--agy-pc-text-body);
        overflow: hidden;
        font-family: 'Segoe UI', system-ui, -apple-system, 'Microsoft JhengHei UI', sans-serif;
      }

      #${TABS_MENU_ID}.is-open {
        display: flex;
      }

      #${TABS_MENU_ID}.is-drag-pass {
        opacity: 0.08 !important;
        pointer-events: none !important;
      }

      #${TABS_MENU_ID} .agy-pc-tmenu-head {
        height: 34px;
        padding: 0 10px 0 12px;
        border-bottom: 1px solid var(--agy-pc-border-soft);
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-shrink: 0;
      }

      #${TABS_MENU_ID} .agy-pc-tmenu-title {
        font-size: 12px;
        font-weight: 600;
        color: var(--agy-pc-text);
      }

      #${TABS_MENU_ID} .agy-pc-tmenu-clear {
        height: 22px;
        padding: 0 8px;
        border-radius: 6px;
        border: 1px solid var(--agy-pc-border-soft);
        background: transparent;
        color: var(--agy-pc-text-muted);
        font-size: 11px;
        font-weight: 500;
        font-family: inherit;
        cursor: pointer;
        transition: background 120ms ease, color 120ms ease, border-color 120ms ease;
      }

      #${TABS_MENU_ID} .agy-pc-tmenu-clear:hover {
        background: var(--agy-pc-hover);
        color: var(--agy-pc-text);
        border-color: var(--agy-pc-border);
      }

      #${TABS_MENU_ID} .agy-pc-tmenu-list {
        flex: 1;
        overflow-y: auto;
        padding: 5px;
        display: flex;
        flex-direction: column;
        gap: 2px;
      }

      #${TABS_MENU_ID} .agy-pc-tmenu-list::-webkit-scrollbar {
        width: 5px;
      }

      #${TABS_MENU_ID} .agy-pc-tmenu-list::-webkit-scrollbar-thumb {
        background: var(--agy-pc-border);
        border-radius: 999px;
      }

      #${TABS_MENU_ID} .agy-pc-tmenu-item {
        position: relative;
        height: 30px;
        padding: 0 6px 0 10px;
        border-radius: 7px;
        border: 1px solid transparent;
        background: transparent;
        display: flex;
        align-items: center;
        gap: 7px;
        cursor: pointer;
        flex-shrink: 0;
        transition: background 120ms ease, border-color 120ms ease;
      }

      #${TABS_MENU_ID} .agy-pc-tmenu-item[draggable="true"] {
        -webkit-user-drag: element;
      }

      #${TABS_MENU_ID} .agy-pc-tmenu-item button {
        -webkit-user-drag: none;
      }

      #${TABS_MENU_ID} .agy-pc-tmenu-item:hover:not(.is-active) {
        background: var(--agy-pc-row-hover);
      }

      #${TABS_MENU_ID} .agy-pc-tmenu-item.is-active {
        background: var(--agy-pc-glass-bg);
        border-color: var(--agy-pc-glass-border);
      }

      #${TABS_MENU_ID} .agy-pc-tmenu-item.is-active::before {
        content: '';
        position: absolute;
        left: 0;
        top: 6px;
        bottom: 6px;
        width: 2.5px;
        border-radius: 999px;
        background: var(--agy-pc-accent);
      }

      #${TABS_MENU_ID} .agy-pc-tmenu-item.is-dragging {
        opacity: 0.55;
        border-color: var(--agy-pc-accent);
      }

      #${TABS_MENU_ID} .agy-pc-tmenu-item-title {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-size: 12px;
        font-weight: 500;
        color: var(--agy-pc-text-body);
      }

      #${TABS_MENU_ID} .agy-pc-tmenu-item.is-active .agy-pc-tmenu-item-title {
        color: var(--agy-pc-text);
        font-weight: 600;
      }

      #${TABS_MENU_ID} .agy-pc-tmenu-item-meta {
        font-size: 10.5px;
        color: var(--agy-pc-text-dim);
        flex-shrink: 0;
        white-space: nowrap;
      }

      #${TABS_MENU_ID} .agy-pc-tmenu-item-meta.is-running {
        color: var(--agy-pc-running);
      }

      #${TABS_MENU_ID} .agy-pc-tmenu-close {
        width: 20px;
        height: 20px;
        border-radius: 5px;
        border: 0;
        background: transparent;
        color: var(--agy-pc-text-muted);
        padding: 0;
        opacity: 0;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        transition: opacity 120ms ease, background 120ms ease, color 120ms ease;
      }

      #${TABS_MENU_ID} .agy-pc-tmenu-item:hover .agy-pc-tmenu-close,
      #${TABS_MENU_ID} .agy-pc-tmenu-item.is-active .agy-pc-tmenu-close {
        opacity: 0.72;
      }

      #${TABS_MENU_ID} .agy-pc-tmenu-close:hover {
        opacity: 1 !important;
        background: var(--agy-pc-hover);
        color: var(--agy-pc-text);
      }

      #${TABS_MENU_ID} .agy-pc-tmenu-close .codicon {
        font-size: 12px !important;
      }

      #${TABS_ID} .agy-pc-ltab-add {
        width: 24px;
        height: 24px;
        border-radius: 999px;
        border: 1px solid transparent;
        background: transparent;
        color: var(--agy-pc-text-muted);
        padding: 0;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        flex-shrink: 0;
        transition: background 140ms ease, color 140ms ease;
      }

      #${TABS_ID} .agy-pc-ltab-add .codicon {
        font-size: 14px !important;
      }

      #${TABS_ID} .agy-pc-ltab-add:hover {
        background: var(--agy-pc-hover);
        color: var(--agy-pc-text);
      }

      #${TABS_ID} .agy-pc-warn-badge {
        height: 22px;
        padding: 0 8px;
        border-radius: 999px;
        background: rgba(235, 203, 139, 0.13);
        color: #EBCB8B;
        border: 1px solid rgba(235, 203, 139, 0.28);
        font-size: 11px;
        font-weight: 500;
        display: none;
        align-items: center;
        gap: 4px;
        flex-shrink: 0;
        cursor: help;
      }

      #${TABS_ID} .agy-pc-warn-badge.is-visible {
        display: inline-flex;
      }

      #${TABS_ID} .agy-pc-warn-badge .codicon {
        font-size: 12px !important;
      }

      body.vscode-light #${TABS_ID} .agy-pc-warn-badge,
      body:has(.monaco-workbench.vs) #${TABS_ID} .agy-pc-warn-badge {
        background: rgba(201, 142, 0, 0.12);
        color: #9E6E00;
        border-color: rgba(201, 142, 0, 0.28);
      }

      /* 並排停靠模式（左側寬度 >= 620px）：對齊右側 Explorer 外殼層級，保留 6px 留白與 Agent 完整 12px 左圓角 */
      .monaco-workbench.agy-pc-docked .part.auxiliarybar > .content > .composite {
        margin-left: calc(48px + var(--agy-pc-dock-width, 248px) + 6px) !important;
        width: calc(100% - 47px - var(--agy-pc-dock-width, 248px) - 6px) !important;
        border-radius: 12px 0px 0px 12px !important;
        border-left: 1px solid var(--agy-card-border, rgba(255, 255, 255, 0.08)) !important;
      }

      .monaco-workbench.agy-pc-docked > div[data-agy-wv="aux"] {
        left: calc(48px + var(--agy-pc-dock-width, 248px) + 6px + 1px) !important;
        width: calc(var(--agy-pc-aux-width, 680px) - 48px - var(--agy-pc-dock-width, 248px) - 6px - 1px) !important;
        clip-path: inset(0.3px 0px 2.7px 0.3px round 11px 0px 0px 11px) !important;
      }

      body.agy-pc-resizing-dock iframe.webview,
      body.agy-pc-resizing-dock .webview-container {
        pointer-events: none !important;
      }

      body.agy-pc-resizing-dock {
        cursor: col-resize !important;
        user-select: none !important;
      }

      /* 並排頂部標題列：1:1 對齊右側 Explorer 的 .part.sidebar > .title */
      #${DOCK_HEADER_ID},
      #${DOCK_HEADER_ID} * {
        box-sizing: border-box;
      }

      #${DOCK_HEADER_ID} {
        position: fixed;
        z-index: 2610;
        height: 30px;
        display: none;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        padding: 0 8px 0 12px;
        user-select: none;
        overflow: hidden;
      }

      #${DOCK_HEADER_ID}.is-visible {
        display: flex;
      }

      #${DOCK_HEADER_ID} .agy-pc-dock-title {
        font-size: 12px;
        font-weight: 400;
        line-height: 30px;
        color: var(--agy-pc-text-body);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      #${DOCK_HEADER_ID} .agy-pc-dock-title-wrap,
      #${DRAWER_ID} .agy-pc-title-wrap {
        display: flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
        flex: 1;
      }

      .agy-pc-focus-pill {
        display: none;
        align-items: center;
        height: 17px;
        padding: 0 6px;
        border-radius: 999px;
        border: 1px solid var(--agy-pc-border-soft);
        background: var(--agy-pc-surface);
        color: var(--agy-pc-text-muted);
        font-size: 10px;
        font-weight: 600;
        font-family: inherit;
        line-height: 1;
        cursor: pointer;
        flex-shrink: 0;
        transition: background 120ms ease, color 120ms ease, border-color 120ms ease;
      }

      .agy-pc-focus-pill.is-visible {
        display: inline-flex;
      }

      .agy-pc-focus-pill:hover {
        background: var(--agy-pc-hover);
        color: var(--agy-pc-text);
      }

      .agy-pc-focus-pill.is-right {
        border-color: rgba(139, 181, 197, 0.45);
        color: var(--agy-pc-accent);
      }

      #${DOCK_HEADER_ID} .agy-pc-dock-actions {
        display: flex;
        align-items: center;
        gap: 2px;
        flex-shrink: 0;
        opacity: 0.72;
        transition: opacity 140ms ease;
      }

      #${DOCK_HEADER_ID}:hover .agy-pc-dock-actions,
      #${DOCK_HEADER_ID} .agy-pc-dock-actions:focus-within {
        opacity: 1;
      }

      #${DOCK_HEADER_ID} .agy-pc-dock-btn {
        width: 22px;
        height: 22px;
        border-radius: 6px;
        border: 1px solid transparent;
        background: transparent;
        color: var(--agy-pc-text-muted);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        padding: 0;
        transition: background 120ms ease, color 120ms ease, border-color 120ms ease;
      }

      #${DOCK_HEADER_ID} .agy-pc-dock-btn .codicon {
        font-size: 13px !important;
      }

      #${DOCK_HEADER_ID} .agy-pc-dock-btn:hover {
        background: var(--agy-pc-hover);
        color: var(--agy-pc-text);
      }

      #${DOCK_HEADER_ID} .agy-pc-dock-btn.is-active {
        background: var(--agy-pc-glass-bg);
        border-color: var(--agy-pc-glass-border);
        color: var(--agy-pc-text);
      }

      /* 左側卡片專屬抽屜視口 */
      #${VIEWPORT_ID} {
        position: fixed;
        left: 48px;
        top: 67px;
        width: 480px;
        height: calc(100vh - 93px);
        z-index: 2480;
        border-radius: 12px 0 0 12px;
        overflow: hidden;
        pointer-events: none;
      }

      #${VIEWPORT_ID}.is-standalone {
        border-radius: 12px;
      }

      #${VIEWPORT_ID}.is-docked {
        border-radius: 0 !important;
        overflow: visible;
      }

      #${VIEWPORT_ID}.is-docked #${BACKDROP_ID} {
        display: none !important;
      }

      #${VIEWPORT_ID}.is-docked #${DRAWER_ID} {
        width: 100% !important;
        min-width: 0 !important;
        box-shadow: none !important;
        background: transparent !important;
        border: none !important;
        border-radius: 0 !important;
        transition: none;
      }

      #${VIEWPORT_ID}.is-docked #${DRAWER_ID} .agy-pc-header {
        display: none !important;
      }

      #${DRAWER_ID} .agy-pc-dock-resizer {
        position: absolute;
        top: 0;
        bottom: 0;
        right: -5px;
        width: 6px;
        z-index: 10;
        cursor: col-resize;
        display: none;
      }

      #${VIEWPORT_ID}.is-docked #${DRAWER_ID} .agy-pc-dock-resizer {
        display: block;
      }

      #${DRAWER_ID} .agy-pc-dock-resizer::after {
        content: '';
        position: absolute;
        top: 12px;
        bottom: 12px;
        left: 2px;
        width: 2px;
        border-radius: 999px;
        background: var(--agy-pc-accent);
        opacity: 0;
        transition: opacity 120ms ease;
      }

      #${DRAWER_ID} .agy-pc-dock-resizer:hover::after,
      #${DRAWER_ID} .agy-pc-dock-resizer.is-active::after {
        opacity: 0.85;
      }

      /* 局部卡片暗化遮罩：僅覆蓋左側 Agent 卡片內部，保留右側 4px 給中間磁吸分割線拖曳手勢 */
      #${BACKDROP_ID} {
        position: absolute;
        top: 0;
        bottom: 0;
        left: 0;
        right: 4px;
        z-index: 1;
        background: var(--agy-pc-backdrop-bg);
        opacity: 0;
        pointer-events: none;
        cursor: pointer;
        transition: opacity 210ms cubic-bezier(0.16, 1, 0.3, 1);
      }

      #${BACKDROP_ID}::after {
        content: '';
        position: absolute;
        top: 0;
        bottom: 0;
        right: -4px;
        width: 4px;
        background: var(--agy-pc-backdrop-bg);
        pointer-events: none;
      }

      #${BACKDROP_ID}.is-open {
        opacity: 1;
        pointer-events: auto;
      }

      body.agy-pc-dragging-conv #${BACKDROP_ID} {
        opacity: 0 !important;
        pointer-events: none !important;
      }

      /* 貼邊滑出覆蓋式 Drawer：上下左三邊滿版貼合左側卡片、右側直邊抽屜縫線，由左向右水平滑出 */
      #${DRAWER_ID} {
        position: absolute;
        left: 0;
        top: 0;
        bottom: 0;
        width: min(326px, calc(100% - 44px));
        min-width: min(248px, 100%);
        max-width: 100%;
        z-index: 2;
        display: flex;
        flex-direction: column;
        background: var(--agy-pc-bg);
        border-top: 1px solid var(--agy-pc-border);
        border-left: 1px solid var(--agy-pc-border);
        border-bottom: 1px solid var(--agy-pc-border);
        border-right: 1px solid var(--agy-pc-seam);
        border-radius: 12px 0 0 12px;
        box-shadow: var(--agy-pc-drawer-shadow);
        color: var(--agy-pc-text-body);
        overflow: hidden;
        visibility: hidden;
        pointer-events: none;
        transform: translate3d(-102%, 0, 0);
        will-change: transform;
        transition: transform 220ms cubic-bezier(0.16, 1, 0.3, 1), visibility 0s linear 220ms;
      }

      #${DRAWER_ID}.is-open {
        visibility: visible;
        pointer-events: auto;
        transform: translate3d(0, 0, 0);
        transition: transform 220ms cubic-bezier(0.16, 1, 0.3, 1), visibility 0s linear 0s;
      }

      #${DRAWER_ID} * {
        box-sizing: border-box;
      }

      #${DRAWER_ID} .agy-pc-header {
        height: 38px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 0 8px 0 12px;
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

      #${DRAWER_ID} .agy-pc-title-icon {
        font-size: 14px !important;
        color: var(--agy-pc-accent);
        flex-shrink: 0;
      }

      #${DRAWER_ID} .agy-pc-title {
        font-size: 12.5px;
        font-weight: 600;
        color: var(--agy-pc-text);
        white-space: nowrap;
        letter-spacing: 0.01em;
      }

      #${DRAWER_ID} .agy-pc-proj-pill {
        font-size: 11px;
        font-weight: 500;
        padding: 1px 7px;
        border-radius: 999px;
        background: var(--agy-pc-surface);
        border: 1px solid var(--agy-pc-border-soft);
        color: var(--agy-pc-text-muted);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        max-width: 124px;
      }

      #${DRAWER_ID} .agy-pc-hactions {
        display: flex;
        align-items: center;
        gap: 2px;
        flex-shrink: 0;
      }

      #${DRAWER_ID} .agy-pc-icon-btn {
        width: 26px;
        height: 26px;
        border-radius: 7px;
        border: 1px solid transparent;
        background: transparent;
        color: var(--agy-pc-text-muted);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        padding: 0;
        transition: background 130ms ease, color 130ms ease, border-color 130ms ease;
      }

      #${DRAWER_ID} .agy-pc-icon-btn .codicon {
        font-size: 14px !important;
      }

      #${DRAWER_ID} .agy-pc-icon-btn:hover {
        background: var(--agy-pc-hover);
        color: var(--agy-pc-text);
      }

      #${DRAWER_ID} .agy-pc-icon-btn.is-active {
        background: var(--agy-pc-surface);
        border-color: var(--agy-pc-border-soft);
        color: var(--agy-pc-text);
      }

      /* 按需搜尋列（點擊 🔍 或 Ctrl+F 展開） */
      #${DRAWER_ID} .agy-pc-search-bar {
        display: none;
        padding: 4px 10px 6px;
        flex-shrink: 0;
      }

      #${DRAWER_ID} .agy-pc-search-bar.is-open {
        display: block;
      }

      #${DRAWER_ID} .agy-pc-search-wrap {
        height: 26px;
        border-radius: 6px;
        background: var(--agy-pc-input-bg);
        border: 1px solid var(--agy-pc-border-soft);
        display: flex;
        align-items: center;
        padding: 0 6px 0 8px;
        gap: 6px;
        transition: border-color 130ms ease, box-shadow 130ms ease;
      }

      #${DRAWER_ID} .agy-pc-search-wrap:focus-within {
        border-color: var(--agy-pc-focus-ring);
        box-shadow: 0 0 0 1px var(--agy-pc-focus-ring);
      }

      #${DRAWER_ID} .agy-pc-search-icon {
        font-size: 12px !important;
        color: var(--agy-pc-text-dim);
        flex-shrink: 0;
      }

      #${DRAWER_ID} .agy-pc-search-input,
      #${DRAWER_ID} .agy-pc-search-input:focus,
      #${DRAWER_ID} .agy-pc-search-input:focus-visible {
        flex: 1;
        min-width: 0;
        border: 0 !important;
        outline: none !important;
        box-shadow: none !important;
        background: transparent !important;
        color: var(--agy-pc-text);
        font-size: 12px;
        font-family: inherit;
        padding: 0;
      }

      #${DRAWER_ID} .agy-pc-search-input::placeholder {
        color: var(--agy-pc-text-dim);
      }

      #${DRAWER_ID} .agy-pc-search-clear {
        width: 18px;
        height: 18px;
        border-radius: 5px;
        border: 0;
        background: transparent;
        color: var(--agy-pc-text-muted);
        padding: 0;
        cursor: pointer;
        display: none;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }

      #${DRAWER_ID} .agy-pc-search-clear.is-visible {
        display: inline-flex;
      }

      #${DRAWER_ID} .agy-pc-search-clear .codicon {
        font-size: 12px !important;
      }

      #${DRAWER_ID} .agy-pc-search-clear:hover {
        background: var(--agy-pc-hover);
        color: var(--agy-pc-text);
      }

      /* Explorer 同款三段式折疊群組結構：上主群組（專案名）、中主清單捲動區、底折疊區（其他專案 / 已封存） */
      #${DRAWER_ID} .agy-pc-pane-head {
        width: 100%;
        height: 22px;
        padding: 0 10px 0 8px;
        border: 0;
        background: transparent;
        color: var(--agy-pc-pane-fg);
        font-size: 11px;
        font-weight: 700;
        font-family: inherit;
        letter-spacing: 0.02em;
        display: flex;
        align-items: center;
        gap: 4px;
        cursor: pointer;
        flex-shrink: 0;
        text-align: left;
        user-select: none;
      }

      #${DRAWER_ID} .agy-pc-pane-head.is-main {
        height: 26px;
        padding: 0 10px;
      }

      #${DRAWER_ID} .agy-pc-pane-head:hover {
        color: var(--agy-pc-text);
      }

      #${DRAWER_ID} .agy-pc-pane-head .codicon {
        font-size: 14px !important;
        flex-shrink: 0;
      }

      #${DRAWER_ID} .agy-pc-pane-title {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      #${DRAWER_ID} .agy-pc-pane-count {
        font-size: 10.5px;
        font-weight: 500;
        color: var(--agy-pc-text-dim);
        flex-shrink: 0;
      }

      #${DRAWER_ID} .agy-pc-main-body {
        flex: 1;
        min-height: 0;
        overflow-y: auto;
        overflow-x: hidden;
        padding: 3px 0 6px;
      }

      #${DRAWER_ID} .agy-pc-main-body.is-collapsed {
        display: none;
      }

      #${DRAWER_ID} .agy-pc-main-body::-webkit-scrollbar,
      #${DRAWER_ID} .agy-pc-sub-list::-webkit-scrollbar {
        width: 6px;
      }

      #${DRAWER_ID} .agy-pc-main-body::-webkit-scrollbar-thumb,
      #${DRAWER_ID} .agy-pc-sub-list::-webkit-scrollbar-thumb {
        background: rgba(139, 181, 197, 0.22);
        border-radius: 999px;
      }

      #${DRAWER_ID} .agy-pc-main-body::-webkit-scrollbar-thumb:hover,
      #${DRAWER_ID} .agy-pc-sub-list::-webkit-scrollbar-thumb:hover {
        background: rgba(139, 181, 197, 0.4);
      }

      #${DRAWER_ID} .agy-pc-items-main,
      #${DRAWER_ID} .agy-pc-sub-list {
        display: flex;
        flex-direction: column;
      }

      #${DRAWER_ID} .agy-pc-bottom-panes {
        margin-top: auto;
        flex-shrink: 0;
        display: flex;
        flex-direction: column;
        padding-bottom: 2px;
      }

      #${DRAWER_ID} .agy-pc-sub-pane {
        display: none;
        flex-direction: column;
        border-top: 1px solid var(--agy-pc-border-soft);
      }

      #${DRAWER_ID} .agy-pc-sub-pane.is-visible {
        display: flex;
      }

      #${DRAWER_ID} .agy-pc-sub-list {
        max-height: 196px;
        overflow-y: auto;
        overflow-x: hidden;
        padding-bottom: 4px;
      }

      /* 1:1 對齊右側 Explorer 的 .monaco-list-row 單行樹狀列（24px 高、::before 薄毛玻璃膠囊） */
      #${DRAWER_ID} .agy-pc-card {
        position: relative;
        height: 24px;
        padding: 0 12px 0 16px;
        background: transparent;
        border: none;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        z-index: 1;
        flex-shrink: 0;
      }

      #${DRAWER_ID} .agy-pc-card::before {
        content: '';
        position: absolute;
        inset: 0.5px 8px;
        border-radius: 7px;
        border: 1px solid transparent;
        background: transparent;
        pointer-events: none;
        z-index: -1;
        transition: background 140ms ease, border-color 140ms ease, box-shadow 140ms ease;
      }

      #${DRAWER_ID} .agy-pc-card:hover:not(.is-active)::before {
        background: var(--agy-pc-row-hover);
      }

      #${DRAWER_ID} .agy-pc-card.is-focused:not(.is-active)::before {
        border-color: var(--agy-pc-focus-ring);
      }

      #${DRAWER_ID} .agy-pc-card.is-active {
        z-index: 2;
      }

      #${DRAWER_ID} .agy-pc-card.is-active::before {
        background: var(--agy-pc-glass-bg);
        border-color: var(--agy-pc-glass-border);
        box-shadow: var(--agy-pc-glass-shadow);
      }

      #${DRAWER_ID} .agy-pc-card-title-wrap {
        display: flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
        flex: 1;
      }

      #${DRAWER_ID} .agy-pc-status-slot {
        width: 14px;
        height: 14px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        color: var(--agy-pc-text-dim);
      }

      #${DRAWER_ID} .agy-pc-status-slot .codicon {
        font-size: 13px !important;
      }

      #${DRAWER_ID} .agy-pc-card.is-active .agy-pc-status-slot {
        color: var(--agy-pc-accent);
      }

      #${DRAWER_ID} .agy-pc-status-slot.is-running {
        color: var(--agy-pc-running) !important;
      }

      #${DRAWER_ID} .agy-pc-status-slot.is-pinned {
        color: var(--agy-pc-pin) !important;
      }

      #${DRAWER_ID} .agy-pc-card-title {
        font-size: 12.5px;
        font-weight: 400;
        color: var(--agy-pc-text-body);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      #${DRAWER_ID} .agy-pc-card.is-active .agy-pc-card-title,
      #${DRAWER_ID} .agy-pc-card.is-right-active .agy-pc-card-title,
      #${DRAWER_ID} .agy-pc-card:hover .agy-pc-card-title {
        color: var(--agy-pc-text);
      }

      #${DRAWER_ID} .agy-pc-card.is-right-active:not(.is-active)::before {
        background: transparent;
        border: 1px solid var(--agy-pc-border-soft);
        box-shadow: none;
      }

      #${DRAWER_ID} .agy-pc-card.is-right-active.is-target-side:not(.is-active)::before {
        border-color: rgba(139, 181, 197, 0.42);
        background: var(--agy-pc-row-hover);
      }

      #${DRAWER_ID} .agy-pc-card-right {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 4px;
        flex-shrink: 0;
      }

      #${DRAWER_ID} .agy-pc-side-badge {
        display: none;
        align-items: center;
        justify-content: center;
        height: 15px;
        padding: 0 5px;
        border-radius: 999px;
        font-size: 9.5px;
        font-weight: 700;
        line-height: 1;
        border: 1px solid var(--agy-pc-border-soft);
        background: var(--agy-pc-surface);
        color: var(--agy-pc-text-muted);
        flex-shrink: 0;
        transition: opacity 110ms ease, border-color 120ms ease, color 120ms ease;
      }

      #${DRAWER_ID} .agy-pc-side-badge.is-visible {
        display: inline-flex;
      }

      #${DRAWER_ID} .agy-pc-side-badge.is-target {
        border-color: rgba(139, 181, 197, 0.55);
        color: var(--agy-pc-accent);
      }

      #${DRAWER_ID} .agy-pc-card:hover .agy-pc-side-badge,
      #${DRAWER_ID} .agy-pc-card.is-focused .agy-pc-side-badge {
        opacity: 0;
      }

      #${DRAWER_ID} .agy-pc-time {
        font-size: 10.5px;
        color: var(--agy-pc-text-dim);
        white-space: nowrap;
        transition: opacity 110ms ease;
      }

      #${DRAWER_ID} .agy-pc-card-actions {
        position: absolute;
        right: 0;
        top: 50%;
        transform: translateY(-50%);
        display: flex;
        align-items: center;
        gap: 1px;
        padding-left: 6px;
        border-radius: 6px;
        background: var(--agy-pc-action-bg);
        opacity: 0;
        pointer-events: none;
        transition: opacity 110ms ease;
      }

      #${DRAWER_ID} .agy-pc-card:hover .agy-pc-time,
      #${DRAWER_ID} .agy-pc-card.is-focused .agy-pc-time {
        opacity: 0;
      }

      #${DRAWER_ID} .agy-pc-card:hover .agy-pc-card-actions,
      #${DRAWER_ID} .agy-pc-card.is-focused .agy-pc-card-actions {
        opacity: 1;
        pointer-events: auto;
      }

      #${DRAWER_ID} .agy-pc-act-btn {
        width: 20px;
        height: 20px;
        border-radius: 5px;
        border: 1px solid transparent;
        background: transparent;
        color: var(--agy-pc-text-muted);
        padding: 0;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        transition: background 120ms ease, color 120ms ease;
      }

      #${DRAWER_ID} .agy-pc-act-btn .codicon {
        font-size: 12.5px !important;
      }

      #${DRAWER_ID} .agy-pc-act-btn:hover {
        background: var(--agy-pc-hover);
        color: var(--agy-pc-text);
      }

      #${DRAWER_ID} .agy-pc-act-btn.is-accent:hover {
        color: var(--agy-pc-accent);
      }

      #${DRAWER_ID} .agy-pc-empty {
        padding: 28px 12px;
        text-align: center;
        font-size: 12px;
        color: var(--agy-pc-text-muted);
        display: none;
      }

      #${DRAWER_ID} .agy-pc-empty.is-visible {
        display: block;
      }

      #${DRAWER_ID} .agy-pc-footer {
        height: 28px;
        padding: 0 12px;
        border-top: 1px solid var(--agy-pc-border-soft);
        display: flex;
        align-items: center;
        justify-content: space-between;
        font-size: 10.5px;
        color: var(--agy-pc-text-dim);
        flex-shrink: 0;
      }

      #${DRAWER_ID} .agy-pc-kbd {
        padding: 1px 5px;
        border-radius: 4px;
        background: var(--agy-pc-surface);
        border: 1px solid var(--agy-pc-border-soft);
        font-size: 10px;
        color: var(--agy-pc-text-muted);
      }

      #${TOAST_ID} {
        position: fixed;
        left: 56px;
        bottom: 34px;
        z-index: 2690;
        padding: 6px 13px;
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
        transition: opacity 150ms ease, transform 150ms ease;
      }

      #${TOAST_ID}.is-visible {
        opacity: 1;
        transform: translateY(0);
      }

      @keyframes agyPcPulse {
        0%, 100% { transform: scale(1); opacity: 1; }
        50% { transform: scale(1.3); opacity: 0.55; }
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
        font-family: 'Segoe UI', system-ui, -apple-system, 'Microsoft JhengHei UI', sans-serif;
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
        background: rgba(253, 246, 227, 0.98);
        border-color: #3A94C5;
        color: #2D353B;
        box-shadow: 0 8px 20px rgba(45, 53, 59, 0.18);
      }
    `;
    style.textContent = style.textContent.replaceAll(`#${TABS_ID}`, `:is(#${TABS_ID}, #${RIGHT_TABS_ID})`);
    style.textContent += `
      .monaco-workbench .part.editor .tabs-container > .tab.agy-pc-hidden-codex-tab {
        display: none !important;
      }
      .part.editor .editor-group-container.agy-pc-right-codex-active > .title
        .tabs-and-actions-container > .monaco-scrollable-element {
        opacity: 0 !important;
        visibility: hidden !important;
        pointer-events: none !important;
      }
      #${RIGHT_TABS_ID} .agy-pc-rtab-back {
        width: 24px; height: 24px; padding: 0; border-radius: 999px;
        border: 1px solid var(--agy-pc-glass-border); background: var(--agy-pc-surface);
        color: var(--agy-pc-text-muted); display: inline-flex; align-items: center;
        justify-content: center; cursor: pointer; flex-shrink: 0;
      }
      #${RIGHT_TABS_ID} .agy-pc-rtab-back:hover {
        background: var(--agy-pc-hover); color: var(--agy-pc-text);
      }
      #${RIGHT_TABS_ID} .agy-pc-rtab-divider {
        width: 1px; height: 14px; background: var(--agy-pc-border-soft); flex-shrink: 0;
      }
      #${RIGHT_TABS_ID} .agy-pc-ltab-scroll { flex: 1 1 auto; }
      #${DRAWER_ID} .agy-pc-section-head { display: flex; align-items: center; flex-shrink: 0; }
      #${DRAWER_ID} .agy-pc-section-head > .agy-pc-pane-head { flex: 1 1 auto; min-width: 0; }
      #${DRAWER_ID} .agy-pc-section-add {
        width: 22px; height: 22px; margin-right: 8px; padding: 0; border: 0;
        border-radius: 5px; background: transparent; color: var(--agy-pc-text-muted);
        display: none; align-items: center; justify-content: center; cursor: pointer;
      }
      #${DRAWER_ID}.is-dual-brain .agy-pc-section-add { display: inline-flex; }
      #${DRAWER_ID} .agy-pc-section-add:hover { background: var(--agy-pc-hover); color: var(--agy-pc-text); }
      #${DRAWER_ID} .agy-pc-codex-section { display: none; flex: 1 1 0; min-height: 0; flex-direction: column; }
      #${DRAWER_ID}.is-dual-brain .agy-pc-codex-section { display: flex; }
      #${DRAWER_ID}.is-dual-brain #agy-pc-main-body { flex: 1 1 0; }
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
    }, 2000);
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

  function clearCodexDraft() {
    codexDraftPending = false;
    codexDraftTarget = null;
    codexDraftKnownIds.clear();
  }

  function clearGeminiDraft() {
    geminiDraftPending = false;
    geminiDraftKnownIds.clear();
  }

  function updateGeminiDraft(data, tabs) {
    if (!geminiDraftPending) return;
    const index = tabs.findIndex(tab => tab.id === GEMINI_DRAFT_TAB_ID);
    if (index < 0) {
      clearGeminiDraft();
      return;
    }
    const conv = data.projectConversations.find(item => !geminiDraftKnownIds.has(item.id)) ||
      (data.activeId && !geminiDraftKnownIds.has(data.activeId) ? getConversationById(data.activeId, 'gemini') : null);
    if (!conv) return;
    const duplicateIndex = tabs.findIndex(tab => tab.id === conv.id);
    tabs[index] = { id: conv.id, title: conv.displayTitle };
    if (duplicateIndex >= 0) tabs.splice(duplicateIndex, 1);
    data.activeId = conv.id;
    const draftEl = document.querySelector(`#${TABS_ID} .agy-pc-ltab[data-tab-id="${GEMINI_DRAFT_TAB_ID}"]`);
    if (draftEl && duplicateIndex < 0) draftEl.dataset.tabId = conv.id;
    clearGeminiDraft();
    saveLeftTabsForWorkspace('gemini');
  }

  function updateCodexDraft(data) {
    if (!codexDraftPending) return;
    const targetSide = codexDraftTarget || 'left';
    const tabs = getCodexTabs(targetSide);
    const index = tabs.findIndex(tab => tab.id === CODEX_DRAFT_TAB_ID);
    if (index < 0) {
      clearCodexDraft();
      return;
    }
    const conv = data.projectConversations.find(item => !codexDraftKnownIds.has(item.id));
    if (!conv) return;
    const duplicateIndex = tabs.findIndex(tab => tab.id === conv.id);
    tabs[index] = { id: conv.id, title: conv.displayTitle };
    if (duplicateIndex >= 0) tabs.splice(duplicateIndex, 1);
    if (targetSide === 'right') {
      data.rightActiveId = conv.id;
    } else {
      data.leftActiveId = conv.id;
    }
    data.activeId = conv.id;
    saveActiveCodexId(conv.id, targetSide);
    const draftEl = document.querySelector(`#${TABS_ID} .agy-pc-ltab[data-tab-id="${CODEX_DRAFT_TAB_ID}"]`);
    if (draftEl && duplicateIndex < 0) draftEl.dataset.tabId = conv.id;
    const rightDraftEl = document.querySelector(`#${RIGHT_TABS_ID} .agy-pc-ltab[data-tab-id="${CODEX_DRAFT_TAB_ID}"]`);
    if (rightDraftEl && duplicateIndex < 0) rightDraftEl.dataset.tabId = conv.id;
    clearCodexDraft();
    dedupeCodexSideTabs(targetSide);
    saveLeftTabsForWorkspace('codex', 'both');
    void bridgePostAction({ type: 'bindActive', provider: 'codex', target: targetSide, id: conv.id });
  }

  function updateProviderSnapshot(provider, snapshot) {
    if (!snapshot) return;
    const previous = getProviderData(provider);
    const sequence = Number(snapshot.manualOpenSeq) || 0;
    const previousSequence = manualSeqByProvider[provider];
    const workspaceChanged = previous.workspaceKey !== snapshot.workspaceKey;
    const activeId = snapshot.activeId || snapshot.projectConversations.find(c => !c.archived)?.id || '';
    const data = { ...emptyData, ...snapshot, activeId };
    dataByProvider[provider] = data;
    const firstCodexDraft = provider === 'codex' && previousSequence === -1 && codexDraftPending;
    if (workspaceChanged || previousSequence === -1) loadLeftTabsForWorkspace(provider);

    if (provider === 'codex') {
      const hasCodexConv = id => !!id && (id === CODEX_DRAFT_TAB_ID || !!getConversationById(id, 'codex'));
      if (firstCodexDraft) {
        const ids = [...data.projectConversations, ...data.otherConversations].map(conv => conv.id);
        codexDraftKnownIds = new Set(ids);
        getCodexTabs(codexDraftTarget || 'left').push({ id: CODEX_DRAFT_TAB_ID, title: '新對話', isDraft: true });
        if (codexDraftTarget === 'right') {
          data.rightActiveId = CODEX_DRAFT_TAB_ID;
          data.leftActiveId = previous.leftActiveId || '';
        } else {
          data.leftActiveId = CODEX_DRAFT_TAB_ID;
          data.rightActiveId = previous.rightActiveId || '';
        }
        data.activeId = CODEX_DRAFT_TAB_ID;
      } else if (workspaceChanged) {
        cancelCodexAutoRestore();
        cancelRightCodexAutoRestore();
        codexLeftUserActed = false;
        codexRightUserActed = false;
        codexLeftColdConfirmDoneWorkspace = '';
        codexRightRestoredWorkspace = '';
        codexDraftRequest = null;
        clearCodexDraft();
      } else {
        const prevLeftSeq = Number(previous.leftOpenSeq) || 0;
        const nextLeftSeq = Number(snapshot.leftOpenSeq) || 0;
        const prevRightSeq = Number(previous.rightOpenSeq) || 0;
        const nextRightSeq = Number(snapshot.rightOpenSeq) || 0;

        if (codexDraftPending && codexDraftTarget === 'left') {
          data.leftActiveId = CODEX_DRAFT_TAB_ID;
        } else if (nextLeftSeq > prevLeftSeq) {
          data.leftActiveId = snapshot.leftActiveId || '';
        } else if (previous.leftActiveId && hasCodexConv(previous.leftActiveId)) {
          data.leftActiveId = previous.leftActiveId;
        } else {
          data.leftActiveId = snapshot.leftActiveId || '';
        }

        if (snapshot.rightTabThreadId) {
          data.rightActiveId = snapshot.rightTabThreadId;
        } else if (codexDraftPending && codexDraftTarget === 'right') {
          data.rightActiveId = CODEX_DRAFT_TAB_ID;
        } else if (nextRightSeq > prevRightSeq) {
          data.rightActiveId = snapshot.rightActiveId || '';
        } else if (previous.rightActiveId && hasCodexConv(previous.rightActiveId)) {
          data.rightActiveId = previous.rightActiveId;
        } else {
          data.rightActiveId = snapshot.rightActiveId || '';
        }

        if (sequence === previousSequence && previous.activeId &&
            (previous.activeId === CODEX_DRAFT_TAB_ID || getConversationById(previous.activeId, provider))) {
          data.activeId = previous.activeId;
        }
      }
    } else if (provider === 'gemini') {
      if (workspaceChanged) {
        geminiDraftRequest = null;
        clearGeminiDraft();
      } else if (geminiDraftPending) {
        const hasNewConv = data.projectConversations.some(item => !geminiDraftKnownIds.has(item.id)) ||
          (!!snapshot.activeId && !geminiDraftKnownIds.has(snapshot.activeId));
        if (!hasNewConv && previous.activeId === GEMINI_DRAFT_TAB_ID) {
          data.activeId = GEMINI_DRAFT_TAB_ID;
        }
      }
    }
    manualSeqByProvider[provider] = sequence;
    if (provider === 'codex') {
      const promoted = Number(snapshot.promotedSeq) || 0;
      if (promoted !== lastCodexPromotedSeq && snapshot.promotedId) {
        ensureTabInList(snapshot.promotedId, false, 'codex', '', 'left');
      }
      lastCodexPromotedSeq = promoted;
      updateCodexDraft(data);
      if (data.leftActiveId && data.leftActiveId !== CODEX_DRAFT_TAB_ID &&
          (workspaceChanged || data.leftOpenSeq !== previous.leftOpenSeq)) {
        saveActiveCodexId(data.leftActiveId, 'left');
      }
      if (data.rightActiveId && data.rightActiveId !== CODEX_DRAFT_TAB_ID &&
          (workspaceChanged || data.rightTabThreadId || data.rightOpenSeq !== previous.rightOpenSeq)) {
        saveActiveCodexId(data.rightActiveId, 'right');
      }
      if (data.leftActiveId && data.leftActiveId !== CODEX_DRAFT_TAB_ID &&
          (!getCodexTabs('left').length || data.leftOpenSeq !== previous.leftOpenSeq)) {
        ensureTabInList(data.leftActiveId, true, 'codex', previous.leftActiveId, 'left');
      }
      if (data.rightActiveId && data.rightActiveId !== CODEX_DRAFT_TAB_ID &&
          (!getCodexTabs('right').length || data.rightOpenSeq !== previous.rightOpenSeq || snapshot.rightTabThreadId !== previous.rightTabThreadId)) {
        ensureTabInList(data.rightActiveId, true, 'codex', previous.rightActiveId, 'right');
      }
      dedupeCodexSideTabs(data.rightOpenSeq > (Number(previous.rightOpenSeq) || 0) || snapshot.rightTabThreadId !== previous.rightTabThreadId ? 'right' : 'left');
      let codexTitlesChanged = false;
      for (const tab of [...codexTabsBySide.left, ...codexTabsBySide.right]) {
        const title = getConversationById(tab.id, 'codex')?.displayTitle;
        if (title && tab.title !== title) {
          tab.title = title;
          codexTitlesChanged = true;
        }
      }
      if (codexTitlesChanged) saveLeftTabsForWorkspace('codex', 'both');
      return;
    }

    const tabs = getProviderTabs('gemini');
    updateGeminiDraft(data, tabs);
    if (data.activeId && data.activeId !== GEMINI_DRAFT_TAB_ID &&
        (!tabs.length || (previousSequence !== -1 && sequence !== previousSequence))) {
      ensureTabInList(data.activeId, true, 'gemini', previous.activeId);
    }

    let titlesChanged = false;
    for (const tab of tabs) {
      const title = getConversationById(tab.id, 'gemini')?.displayTitle;
      if (title && tab.title !== title) {
        tab.title = title;
        titlesChanged = true;
      }
    }
    if (titlesChanged) saveLeftTabsForWorkspace('gemini');
  }

  function applyIncomingState(nextState) {
    if (!nextState || nextState.rev < lastIncomingRev) return;
    lastIncomingRev = nextState.rev;
    const { codex, ...gemini } = nextState;
    updateProviderSnapshot('gemini', gemini);
    updateProviderSnapshot('codex', codex);
    uiState.hasLoadedOnce = true;
    scheduleCodexAutoRestore();
    scheduleRightCodexAutoRestore();

    renderLeftTabs();
    renderRightTabs();
    if (uiState.isOpen) renderDrawer();
    emitStateChange();
  }

  async function bridgeGetState() {
    const { port, token } = uiState.bridge;
    if (!port || !token) return null;
    if (fetchInFlight) return fetchInFlight;

    fetchInFlight = (async () => {
      try {
        const res = await fetch(`http://127.0.0.1:${port}/state`, {
          headers: { 'X-Agy-Token': token }
        });
        if (!res.ok) return null;
        const json = await res.json();
        if (json && json.ok && json.state) {
          applyIncomingState(json.state);
          return json.state;
        }
      } catch (_) {}
      return null;
    })();

    try {
      return await fetchInFlight;
    } finally {
      fetchInFlight = null;
    }
  }

  async function bridgePostAction(payload) {
    const { port, token } = uiState.bridge;
    if (!port || !token) return null;
    const provider = payload.provider || activeProvider || 'gemini';
    const opensLeftCodex = provider === 'codex' && payload.target !== 'right' &&
      (payload.type === 'open' || payload.type === 'newConversation');
    const opensRightCodex = provider === 'codex' && payload.target === 'right' &&
      (payload.type === 'open' || payload.type === 'newConversation');
    if (opensLeftCodex) {
      if (!payload.autoRestore) cancelCodexAutoRestore();
      codexLeftActionsInFlight += 1;
    }
    if (opensRightCodex) {
      if (!payload.autoRestore) cancelRightCodexAutoRestore();
      codexRightActionsInFlight += 1;
    }
    try {
      const res = await fetch(`http://127.0.0.1:${port}/action`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Agy-Token': token
        },
        body: JSON.stringify({ ...payload, provider, leftPanelMode: getCurrentLeftPanelMode() })
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json?.error || '無法完成對話操作');
        return null;
      }
      if (json && json.ok && json.state) {
        applyIncomingState(json.state);
      }
      if (json?.notice) {
        showToast(json.notice);
      }
      return json;
    } catch (_) {
    } finally {
      if (opensLeftCodex) codexLeftActionsInFlight -= 1;
      if (opensRightCodex) codexRightActionsInFlight -= 1;
    }
    return null;
  }

  function getConversationById(id, provider) {
    const data = getProviderData(provider);
    return (
      data.projectConversations.find((c) => c.id === id) ||
      data.otherConversations.find((c) => c.id === id) ||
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

  function buildConversationScopeItemJson(id, fallbackTitle) {
    const conv = getConversationById(id);
    const fullTitle =
      (conv && (conv.fullTitle || conv.displayTitle)) ||
      fallbackTitle ||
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
    const wasDragging = document.body.classList.contains('agy-pc-dragging-conv');
    document.body.classList.remove('agy-pc-dragging-conv');
    if (el && el.classList) {
      el.classList.remove('is-dragging');
    }
    const drawer = document.getElementById(DRAWER_ID);
    if (drawer) {
      drawer.classList.remove('is-drag-pass');
    }
    const menu = document.getElementById(TABS_MENU_ID);
    if (menu) {
      menu.classList.remove('is-drag-pass');
    }
    removeDragGhost();

    if (wasDragging && pendingRenderAfterDrag) {
      pendingRenderAfterDrag = false;
      renderLeftTabs();
      if (uiState.isOpen) renderDrawer();
    }
  }

  function attachConversationDrag(el, { getId, getTitle, fromDrawer, fromMenu }) {
    if (!el) return;
    el.draggable = true;

    el.addEventListener('dragstart', (e) => {
      if (activeProvider === 'codex' || (e.target instanceof Element && e.target.closest('button'))) {
        e.preventDefault();
        return;
      }
      const id = getId();
      if (!id) {
        e.preventDefault();
        return;
      }
      e.stopPropagation();
      if (!e.dataTransfer) return;

      const conv = getConversationById(id);
      const displayTitle = (conv && conv.displayTitle) || getTitle() || id.slice(0, 8);

      e.dataTransfer.effectAllowed = 'copy';
      e.dataTransfer.setData(
        'application/context-scope-item-cider',
        buildConversationScopeItemJson(id, displayTitle)
      );

      try {
        const ghost = createDragGhost(displayTitle);
        e.dataTransfer.setDragImage(ghost, 14, 14);
        setTimeout(removeDragGhost, 80);
      } catch (_) {}

      document.body.classList.add('agy-pc-dragging-conv');
      el.classList.add('is-dragging');

      if (fromDrawer && !uiState.isDocked) {
        setTimeout(() => {
          const drawer = document.getElementById(DRAWER_ID);
          if (drawer && document.body.classList.contains('agy-pc-dragging-conv')) {
            drawer.classList.add('is-drag-pass');
          }
        }, 0);
      }

      if (fromMenu) {
        setTimeout(() => {
          const menu = document.getElementById(TABS_MENU_ID);
          if (menu && document.body.classList.contains('agy-pc-dragging-conv')) {
            menu.classList.add('is-drag-pass');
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
      if (fromMenu) {
        closeTabsMenu();
      }
    });
  }

  function ensureTabInList(id, replaceActive, provider = activeProvider || 'gemini', previousId = getProviderData(provider).activeId, side = 'left') {
    const targetSide = side === 'right' ? 'right' : 'left';
    const tabs = getProviderTabs(provider, targetSide);
    const title = getConversationById(id, provider)?.displayTitle || id.slice(0, 8);
    const existing = tabs.find(tab => tab.id === id);
    if (existing) {
      existing.title = title;
    } else if (!replaceActive || previousId === CODEX_DRAFT_TAB_ID || previousId === GEMINI_DRAFT_TAB_ID) {
      tabs.push({ id, title });
    } else if (tabs.length <= 1) {
      tabs.splice(0, tabs.length, { id, title });
    } else {
      const previousIndex = tabs.findIndex(tab => tab.id === previousId);
      if (previousIndex >= 0) tabs[previousIndex] = { id, title };
      else if (provider === 'codex') tabs.push({ id, title });
    }
    if (provider === 'codex') {
      dedupeCodexSideTabs(targetSide);
      saveLeftTabsForWorkspace('codex', 'both');
    } else {
      saveLeftTabsForWorkspace(provider);
    }
  }

  async function startNewGeminiConversation() {
    if (geminiDraftRequest) return geminiDraftRequest;
    const data = getProviderData('gemini');
    const tabs = getProviderTabs('gemini');
    const oldActiveId = data.activeId;
    const hadDraft = geminiDraftPending;
    if (!hadDraft) {
      geminiDraftKnownIds = new Set(
        [...data.projectConversations, ...data.otherConversations].map(conv => conv.id)
      );
      geminiDraftPending = true;
      if (!tabs.some(tab => tab.id === GEMINI_DRAFT_TAB_ID)) {
        tabs.push({ id: GEMINI_DRAFT_TAB_ID, title: '新對話', isDraft: true });
      }
    }

    data.activeId = GEMINI_DRAFT_TAB_ID;
    renderLeftTabs();
    if (uiState.isOpen) renderDrawer();

    const request = bridgePostAction({ type: 'newConversation', provider: 'gemini' });
    geminiDraftRequest = request;
    const result = await request;
    if (geminiDraftRequest !== request) return result;
    geminiDraftRequest = null;
    if (!result?.ok && !hadDraft && geminiDraftPending) {
      const current = getProviderData('gemini');
      clearGeminiDraft();
      leftTabsByProvider.gemini = getProviderTabs('gemini').filter(tab => !tab.isDraft);
      if (current.activeId === GEMINI_DRAFT_TAB_ID) current.activeId = oldActiveId;
      renderLeftTabs();
      if (uiState.isOpen) renderDrawer();
    }
    return result;
  }

  async function startNewConversation(target = 'left', forcedProvider = null) {
    target = target === 'right' ? 'right' : 'left';
    const provider = forcedProvider || (target === 'right' ? 'codex' : (activeProvider === 'codex' ? 'codex' : 'gemini'));
    if (provider === 'gemini') return startNewGeminiConversation();
    if (codexDraftRequest) return codexDraftRequest;

    if (target === 'right') {
      codexRightUserActed = true;
      cancelRightCodexAutoRestore();
    } else {
      codexLeftUserActed = true;
      cancelCodexAutoRestore();
    }

    const data = getProviderData('codex');
    const oldSideActiveId = target === 'right' ? data.rightActiveId : data.leftActiveId;
    const oldActiveId = data.activeId;
    const hadDraft = codexDraftPending;
    const previousDraftTarget = codexDraftTarget;
    if (!hadDraft) {
      codexDraftKnownIds = new Set(
        [...data.projectConversations, ...data.otherConversations].map(conv => conv.id)
      );
      codexDraftPending = true;
    }
    if (previousDraftTarget && previousDraftTarget !== target) {
      setCodexTabs(previousDraftTarget, getCodexTabs(previousDraftTarget).filter(tab => !tab.isDraft && tab.id !== CODEX_DRAFT_TAB_ID));
    }
    const targetTabs = getCodexTabs(target);
    if (!targetTabs.some(tab => tab.id === CODEX_DRAFT_TAB_ID)) {
      targetTabs.push({ id: CODEX_DRAFT_TAB_ID, title: '新對話', isDraft: true });
    }
    codexDraftTarget = target;

    if (target === 'right') {
      data.rightActiveId = CODEX_DRAFT_TAB_ID;
    } else {
      data.leftActiveId = CODEX_DRAFT_TAB_ID;
    }
    data.activeId = CODEX_DRAFT_TAB_ID;
    dedupeCodexSideTabs(target);
    renderLeftTabs();
    renderRightTabs();
    if (uiState.isOpen) renderDrawer();

    const request = bridgePostAction({ type: 'newConversation', provider: 'codex', target });
    codexDraftRequest = request;
    const result = await request;
    if (codexDraftRequest !== request) return result;
    codexDraftRequest = null;
    if (!result?.ok && hadDraft) codexDraftTarget = previousDraftTarget;
    if (!result?.ok && !hadDraft && codexDraftPending) {
      const current = getProviderData('codex');
      clearCodexDraft();
      setCodexTabs(target, getCodexTabs(target).filter(tab => !tab.isDraft && tab.id !== CODEX_DRAFT_TAB_ID));
      if (target === 'right' && current.rightActiveId === CODEX_DRAFT_TAB_ID) current.rightActiveId = oldSideActiveId;
      if (target === 'left' && current.leftActiveId === CODEX_DRAFT_TAB_ID) current.leftActiveId = oldSideActiveId;
      if (current.activeId === CODEX_DRAFT_TAB_ID) current.activeId = oldActiveId;
      renderLeftTabs();
      renderRightTabs();
      if (uiState.isOpen) renderDrawer();
    }
    return result;
  }

  async function openRightCodexTab(id) {
    if (!id) return;
    codexRightUserActed = true;
    cancelRightCodexAutoRestore();
    const data = getProviderData('codex');
    const prevRightId = getCodexActiveId('right');
    ensureTabInList(id, true, 'codex', prevRightId, 'right');
    data.rightActiveId = id;
    data.activeId = id;
    renderRightTabs();
    renderLeftTabs();
    if (uiState.isOpen) renderDrawer();
    await bridgePostAction({
      type: 'open',
      provider: 'codex',
      target: 'right',
      id,
      preferredAltIds: getCodexPreferredAltIds(id, 'left')
    });
  }

  async function closeRightTabById(id) {
    const tabs = getCodexTabs('right');
    const index = tabs.findIndex(tab => tab.id === id);
    if (index < 0) return;
    tabs.splice(index, 1);
    if (id === CODEX_DRAFT_TAB_ID) clearCodexDraft();
    saveLeftTabsForWorkspace('codex', 'both');
    const data = getProviderData('codex');
    if (tabs.length === 0) {
      codexRightUserActed = true;
      cancelRightCodexAutoRestore();
      data.rightActiveId = '';
      await startNewConversation('right');
      return;
    }
    if (getCodexActiveId('right') === id) {
      const occupiedLeft = getOtherSideCodexId('right');
      const candidates = [tabs[index], tabs[index - 1], ...tabs.slice().reverse()].filter(Boolean);
      const adjacent = candidates.find(t => t.id !== occupiedLeft) || candidates[0];
      data.rightActiveId = adjacent?.id || '';
      if (adjacent?.id === CODEX_DRAFT_TAB_ID) void startNewConversation('right');
      else if (adjacent) void openRightCodexTab(adjacent.id);
    }
    renderRightTabs();
    renderLeftTabs();
    if (uiState.isOpen) renderDrawer();
  }

  async function closeLeftTabById(tabId) {
    if ((activeProvider === 'codex' && tabId === CODEX_DRAFT_TAB_ID) ||
        (activeProvider === 'gemini' && tabId === GEMINI_DRAFT_TAB_ID)) {
      const provider = activeProvider;
      const index = uiState.leftTabs.findIndex(tab => tab.id === tabId);
      if (index < 0) return;
      uiState.leftTabs.splice(index, 1);
      if (provider === 'codex') clearCodexDraft();
      else clearGeminiDraft();
      saveLeftTabsForWorkspace(provider, 'both');
      if (uiState.leftTabs.length === 0) {
        if (provider === 'codex') {
          codexLeftUserActed = true;
          cancelCodexAutoRestore();
          uiState.data.leftActiveId = '';
        } else {
          uiState.data.activeId = '';
        }
        await startNewConversation('left', provider);
        return;
      }
      const curLeftActive = provider === 'codex' ? getCodexActiveId('left') : uiState.data.activeId;
      if (curLeftActive === tabId) {
        const occupiedRight = provider === 'codex' ? getOtherSideCodexId('left') : '';
        const candidates = [uiState.leftTabs[index], uiState.leftTabs[index - 1], ...uiState.leftTabs.slice().reverse()].filter(Boolean);
        const adjacent = candidates.find(t => t.id !== occupiedRight) || candidates[0];
        if (provider === 'codex') uiState.data.leftActiveId = adjacent?.id || '';
        else uiState.data.activeId = adjacent?.id || '';
        if (adjacent) {
          void bridgePostAction({
            type: 'open',
            id: adjacent.id,
            provider,
            target: 'left',
            preferredAltIds: provider === 'codex' ? getCodexPreferredAltIds(adjacent.id, 'right') : []
          });
        }
      }
      renderLeftTabs();
      renderRightTabs();
      if (uiState.isOpen) renderDrawer();
      return;
    }
    const provider = activeProvider || 'gemini';
    const curLeftActive = provider === 'codex' ? getCodexActiveId('left') : uiState.data.activeId;
    uiState.leftTabs = uiState.leftTabs.filter((t) => t.id !== tabId);
    saveLeftTabsForWorkspace(provider, 'both');
    if (uiState.leftTabs.length === 0) {
      if (provider === 'codex') {
        codexLeftUserActed = true;
        cancelCodexAutoRestore();
        uiState.data.leftActiveId = '';
      } else {
        uiState.data.activeId = '';
      }
      await startNewConversation('left', provider);
      return;
    }
    if (curLeftActive === tabId && uiState.leftTabs.length > 0) {
      const occupiedRight = provider === 'codex' ? getOtherSideCodexId('left') : '';
      const nextTab = uiState.leftTabs.slice().reverse().find(t => t.id !== occupiedRight) || uiState.leftTabs[uiState.leftTabs.length - 1];
      const nextId = nextTab.id;
      if (provider === 'codex') {
        codexLeftUserActed = true;
        cancelCodexAutoRestore();
        uiState.data.leftActiveId = nextId;
      } else {
        uiState.data.activeId = nextId;
      }
      renderLeftTabs();
      renderRightTabs();
      if (nextId === CODEX_DRAFT_TAB_ID || nextId === GEMINI_DRAFT_TAB_ID) await startNewConversation('left');
      else {
        await bridgePostAction({
          type: 'open',
          id: nextId,
          provider,
          target: 'left',
          preferredAltIds: provider === 'codex' ? getCodexPreferredAltIds(nextId, 'right') : []
        });
      }
      return;
    }
    renderLeftTabs();
    renderRightTabs();
  }

  async function openConversationWithMode(id, mode, provider = activeProvider, target = 'left') {
    const conv = getConversationById(id, provider);
    const title = (conv && conv.displayTitle) || id.slice(0, 8);

    if (mode === 'right-tab') {
      if (await bridgePostAction({ type: 'openReader', id, provider })) {
        showToast(`已於右側開啟對照頁：${title}`);
      }
      return;
    }

    if (provider === 'codex' && target === 'right') {
      ensureTabInList(id, mode !== 'left-tab', 'codex', getCodexActiveId('right'), 'right');
      await openRightCodexTab(id);
      return;
    }

    const isCodexLeft = provider === 'codex';
    if (isCodexLeft) {
      codexLeftUserActed = true;
      cancelCodexAutoRestore();
    }
    const prevLeftActive = isCodexLeft ? getCodexActiveId('left') : uiState.data.activeId;

    if (mode === 'left-tab') {
      if (getProviderTabs(provider, 'left').length === 0 && prevLeftActive && prevLeftActive !== id) {
        const curConv = getConversationById(prevLeftActive, provider);
        getProviderTabs(provider, 'left').push({
          id: prevLeftActive,
          title: (curConv && curConv.displayTitle) || prevLeftActive.slice(0, 8)
        });
      }
      ensureTabInList(id, false, provider, prevLeftActive, 'left');
      if (isCodexLeft) getProviderData('codex').leftActiveId = id;
      else uiState.data.activeId = id;
      renderLeftTabs();
      renderRightTabs();
      if (uiState.isOpen) renderDrawer();
      if (await bridgePostAction({
        type: 'open',
        id,
        provider,
        target: 'left',
        preferredAltIds: isCodexLeft ? getCodexPreferredAltIds(id, 'right') : []
      })) {
        showToast(`已新增左側分頁：${title}`);
      }
      return;
    }

    ensureTabInList(id, true, provider, prevLeftActive, 'left');
    if (isCodexLeft) getProviderData('codex').leftActiveId = id;
    else uiState.data.activeId = id;
    renderLeftTabs();
    renderRightTabs();
    if (uiState.isOpen) renderDrawer();
    await bridgePostAction({
      type: 'open',
      id,
      provider,
      target: 'left',
      preferredAltIds: isCodexLeft ? getCodexPreferredAltIds(id, 'right') : []
    });
  }

  function getAuxActiveProvider() {
    const wb = document.querySelector('.monaco-workbench');
    if (!wb || wb.classList.contains('noauxiliarybar')) return null;
    const checkedTab = wb.querySelector(
      '.part.auxiliarybar > .header-or-footer .composite-bar .action-item.checked .action-label'
    );
    const label = checkedTab?.getAttribute('data-agy-label') || checkedTab?.getAttribute('aria-label') || '';
    if (/^Agent(?:\s*\(|$)/i.test(label)) return 'gemini';
    if (/codex/i.test(label)) return 'codex';
    return null;
  }

  function updateLeftTabsFade(scrollEl) {
    if (!scrollEl) return;
    const maxScroll = Math.max(0, scrollEl.scrollWidth - scrollEl.clientWidth);
    const hasOverflow = maxScroll > 2;
    scrollEl.classList.toggle('is-overflow-left', hasOverflow && scrollEl.scrollLeft > 2);
    scrollEl.classList.toggle('is-overflow-right', hasOverflow && scrollEl.scrollLeft < maxScroll - 2);

    const bar = document.getElementById(TABS_ID);
    if (bar) {
      bar.classList.toggle('is-tabs-overflow', hasOverflow);
      const overflowBtn = bar.querySelector('.agy-pc-ltab-overflow-btn');
      if (overflowBtn) {
        overflowBtn.classList.toggle('has-overflow', hasOverflow);
        const total = uiState.leftTabs.length;
        overflowBtn.title = hasOverflow
          ? `共 ${total} 個已開分頁（部分已捲出視界）— 點擊總覽與管理`
          : `共 ${total} 個已開分頁 — 點擊總覽與管理`;
      }
    }
  }

  function scrollActiveLeftTabIntoView(scrollEl) {
    if (!scrollEl) return;
    const activeId = activeProvider === 'codex' ? getCodexActiveId('left') : (uiState.data.activeId || '');
    if (!activeId || activeId === lastScrolledActiveTabId) return;
    const activeEl = scrollEl.querySelector('.agy-pc-ltab.is-active');
    if (!(activeEl instanceof HTMLElement)) return;
    lastScrolledActiveTabId = activeId;
    try {
      activeEl.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
    } catch (_) {
      activeEl.scrollIntoView(false);
    }
    setTimeout(() => updateLeftTabsFade(scrollEl), 220);
  }

  let leftTabsRaf = 0;
  let lastTabsGeomKey = '';

  function applyLeftTabsGeometryNow() {
    leftTabsRaf = 0;
    const bar = document.getElementById(TABS_ID);
    const wb = document.querySelector('.monaco-workbench');
    if (!bar || !wb) return;

    const shouldShow = uiState.leftTabs.length >= 1 && activeProvider !== null;
    wb.classList.toggle('agy-pc-tabs-visible', shouldShow);
    if (!shouldShow) {
      bar.classList.remove('is-visible');
      lastTabsGeomKey = '';
      closeTabsMenu();
      return;
    }

    const headerEl = document.querySelector('.part.auxiliarybar > .header-or-footer');
    if (!(headerEl instanceof HTMLElement)) {
      bar.classList.remove('is-visible');
      wb.classList.remove('agy-pc-tabs-visible');
      lastTabsGeomKey = '';
      closeTabsMenu();
      return;
    }

    const headerRect = headerEl.getBoundingClientRect();
    const isDocked = wb.classList.contains('agy-pc-docked');
    const dockW = isDocked
      ? parseInt(wb.style.getPropertyValue('--agy-pc-dock-width'), 10) || uiState.dockWidth
      : 0;
    const left = isDocked
      ? Math.round(headerRect.left) + 48 + dockW + 6 + 10
      : Math.round(headerRect.left) + 58;
    const top = Math.round(headerRect.top);
    const height = Math.round(headerRect.height) || 30;
    const auxTitleEl = wb.querySelector('.part.auxiliarybar > .title');
    const titleWidth = auxTitleEl && getComputedStyle(auxTitleEl).display !== 'none'
      ? auxTitleEl.getBoundingClientRect().width : 0;
    const rightReserve = titleWidth > 0 ? Math.ceil(titleWidth) + 16 : 8;
    const width = Math.round(headerRect.right) - left - rightReserve;

    if (width < 90) {
      bar.classList.remove('is-visible');
      lastTabsGeomKey = '';
      closeTabsMenu();
      return;
    }

    const geomKey = `${left},${top},${width},${height},${rightReserve}`;
    if (geomKey !== lastTabsGeomKey) {
      lastTabsGeomKey = geomKey;
      bar.style.left = `${left}px`;
      bar.style.top = `${top}px`;
      bar.style.height = `${height}px`;
      bar.style.width = `${width}px`;
    }
    bar.classList.add('is-visible');

    const winActions = bar.querySelector('.agy-pc-win-actions');
    if (winActions) {
      const showWinActions = titleWidth === 0;
      toggleClassIfChanged(winActions, 'is-visible', showWinActions);
      if (showWinActions) {
        const maxBtn = winActions.querySelector('.agy-pc-win-max');
        const maxIcon = maxBtn ? maxBtn.querySelector('.codicon') : null;
        const nativeMax = wb.querySelector('.part.auxiliarybar > .title .action-label[aria-label*="Secondary Side Bar Size"]');
        const isRestorable = nativeMax
          ? (/restore/i.test(nativeMax.getAttribute('aria-label') || '') || nativeMax.classList.contains('codicon-auxiliarybar-restore'))
          : false;
        if (maxIcon) {
          const nextCls = isRestorable ? 'codicon codicon-auxiliarybar-restore' : 'codicon codicon-auxiliarybar-maximize';
          if (maxIcon.className !== nextCls) maxIcon.className = nextCls;
        }
        if (maxBtn) {
          const nextTitle = isRestorable ? '還原左側側欄大小' : '最大化左側側欄大小';
          if (maxBtn.title !== nextTitle) maxBtn.title = nextTitle;
        }
      }
    }

    const scrollEl = bar.querySelector('.agy-pc-ltab-scroll');
    updateLeftTabsFade(scrollEl);
    if (uiState.tabsMenuOpen) {
      positionTabsMenu();
    }
  }

  function triggerStatusBridge(bridgeId) {
    const el = document.getElementById(bridgeId);
    if (!el) return false;
    const target = el.querySelector('a') || el;
    if (target instanceof HTMLElement) {
      target.click();
      return true;
    }
    return false;
  }

  function positionLeftTabsBar() {
    if (leftTabsRaf) return;
    leftTabsRaf = requestAnimationFrame(applyLeftTabsGeometryNow);
  }

  function ensureLeftTabsBar() {
    let bar = document.getElementById(TABS_ID);
    if (bar) return bar;

    bar = document.createElement('div');
    bar.id = TABS_ID;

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
    bar.appendChild(scrollEl);

    const tail = document.createElement('div');
    tail.className = 'agy-pc-ltab-tail';

    const overflowBtn = document.createElement('button');
    overflowBtn.type = 'button';
    overflowBtn.className = 'agy-pc-ltab-overflow-btn';
    overflowBtn.title = '總覽與管理已開分頁';
    const countSpan = document.createElement('span');
    countSpan.className = 'agy-pc-ltab-count';
    countSpan.textContent = '0';
    overflowBtn.appendChild(countSpan);
    overflowBtn.appendChild(createCodicon('chevron-down'));
    overflowBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleTabsMenu();
    });
    tail.appendChild(overflowBtn);

    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'agy-pc-ltab-add';
    addBtn.title = '開新 AI 對話 (Ctrl+Shift+L)';
    addBtn.appendChild(createCodicon('add'));
    addBtn.addEventListener('click', startNewConversation);
    tail.appendChild(addBtn);

    const warn = document.createElement('span');
    warn.className = 'agy-pc-warn-badge';
    warn.appendChild(createCodicon('warning'));
    const warnText = document.createElement('span');
    warnText.className = 'agy-pc-warn-text';
    warn.appendChild(warnText);
    tail.appendChild(warn);

    bar.appendChild(tail);

    const winActions = document.createElement('div');
    winActions.className = 'agy-pc-win-actions';

    const maxBtn = document.createElement('button');
    maxBtn.type = 'button';
    maxBtn.className = 'agy-pc-win-btn agy-pc-win-max';
    maxBtn.title = '最大化左側側欄大小';
    maxBtn.appendChild(createCodicon('auxiliarybar-maximize'));
    maxBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (triggerStatusBridge('local.antigravity-custom.bridgeMaximizeAux')) return;
      const fallback = document.querySelector('.part.auxiliarybar > .title .action-label[aria-label*="Secondary Side Bar Size"]');
      if (fallback instanceof HTMLElement) fallback.click();
    });
    winActions.appendChild(maxBtn);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'agy-pc-win-btn agy-pc-win-close';
    closeBtn.title = '隱藏左側側欄';
    closeBtn.appendChild(createCodicon('auxiliarybar-close'));
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (triggerStatusBridge('local.antigravity-custom.bridgeToggleAux')) return;
      const fallback = document.querySelector('.part.auxiliarybar > .title .action-label[aria-label^="Hide Secondary Side Bar"]');
      if (fallback instanceof HTMLElement) fallback.click();
    });
    winActions.appendChild(closeBtn);

    bar.appendChild(winActions);
    document.body.appendChild(bar);
    return bar;
  }

  function updateRightTabsFade(scrollEl) {
    if (!scrollEl) return;
    const max = Math.max(0, scrollEl.scrollWidth - scrollEl.clientWidth);
    scrollEl.classList.toggle('is-overflow-left', max > 2 && scrollEl.scrollLeft > 2);
    scrollEl.classList.toggle('is-overflow-right', max > 2 && scrollEl.scrollLeft < max - 2);
    const bar = document.getElementById(RIGHT_TABS_ID);
    if (bar) bar.classList.toggle('is-tabs-overflow', max > 2);
  }

  function ensureRightTabsBar() {
    let bar = document.getElementById(RIGHT_TABS_ID);
    if (bar) return bar;
    bar = document.createElement('div');
    bar.id = RIGHT_TABS_ID;

    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'agy-pc-rtab-back';
    back.title = '切回程式碼分頁';
    back.setAttribute('aria-label', back.title);
    back.appendChild(createCodicon('arrow-left'));
    back.addEventListener('click', () => triggerStatusBridge('local.antigravity-custom.bridgeSplitRightCode'));
    bar.appendChild(back);

    const divider = document.createElement('span');
    divider.className = 'agy-pc-rtab-divider';
    divider.setAttribute('aria-hidden', 'true');
    bar.appendChild(divider);

    const scroll = document.createElement('div');
    scroll.className = 'agy-pc-ltab-scroll';
    scroll.addEventListener('scroll', () => updateRightTabsFade(scroll), { passive: true });
    scroll.addEventListener('wheel', (event) => {
      if (scroll.scrollWidth <= scroll.clientWidth || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      scroll.scrollLeft += event.deltaY;
      event.preventDefault();
    }, { passive: false });
    bar.appendChild(scroll);

    const tail = document.createElement('div');
    tail.className = 'agy-pc-ltab-tail';
    const overflow = document.createElement('button');
    overflow.type = 'button';
    overflow.className = 'agy-pc-ltab-overflow-btn';
    overflow.title = '總覽與管理 Codex 分頁';
    const count = document.createElement('span');
    count.className = 'agy-pc-ltab-count';
    overflow.append(count, createCodicon('chevron-down'));
    overflow.addEventListener('click', (event) => {
      event.stopPropagation();
      toggleTabsMenu('right');
    });
    tail.appendChild(overflow);
    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'agy-pc-ltab-add';
    add.title = '開新右側 Codex 對話';
    add.appendChild(createCodicon('add'));
    add.addEventListener('click', () => startNewConversation('right'));
    tail.appendChild(add);
    bar.appendChild(tail);
    document.body.appendChild(bar);
    return bar;
  }

  function findRightCodexTitle() {
    const groups = [...document.querySelectorAll('.part.editor .editor-group-container')];
    const active = groups.find(group => group.classList.contains('active') &&
      group.querySelector('.tabs-container > .tab.active'));
    const codex = active || groups.find(group =>
      /codex|chatgpt/i.test(group.querySelector('.tabs-container > .tab.active')?.textContent || ''));
    return codex?.querySelector(':scope > .title') || null;
  }

  function syncHiddenCodexEditorTabs() {
    const tabs = document.querySelectorAll('.part.editor .tabs-container > .tab');
    for (const tab of tabs) {
      if (!(tab instanceof HTMLElement)) continue;
      const hasFileIcon = !!tab.querySelector('.monaco-icon-label.file-icon');
      const resName = (tab.getAttribute('data-resource-name') || '').trim();
      const aria = (tab.getAttribute('aria-label') || '').trim();
      const isCodexEditorTab = !hasFileIcon && (
        resName === 'new' ||
        CODEX_UUID_RE.test(resName) ||
        /^Codex(?:,|$)/i.test(aria)
      );
      toggleClassIfChanged(tab, 'agy-pc-hidden-codex-tab', isCodexEditorTab);
    }
  }

  let rightTabsRaf = 0;
  function positionRightTabsBar() {
    if (rightTabsRaf) return;
    rightTabsRaf = requestAnimationFrame(() => {
      rightTabsRaf = 0;
      syncHiddenCodexEditorTabs();
      const bar = document.getElementById(RIGHT_TABS_ID);
      if (!bar) return;
      const title = rightLayout.activeRight === 'codex' ? findRightCodexTitle() : null;
      const targetGroup = title instanceof HTMLElement ? title.closest('.editor-group-container') : null;
      document.querySelectorAll('.part.editor .editor-group-container.agy-pc-right-codex-active')
        .forEach((group) => {
          if (group !== targetGroup) group.classList.remove('agy-pc-right-codex-active');
        });
      if (!(title instanceof HTMLElement)) {
        toggleClassIfChanged(bar, 'is-visible', false);
        if (uiState.tabsMenuTarget === 'right') closeTabsMenu();
        return;
      }
      if (targetGroup) toggleClassIfChanged(targetGroup, 'agy-pc-right-codex-active', true);
      const rect = title.getBoundingClientRect();
      const actions = title.querySelector('.editor-actions');
      const actionsWidth = actions ? actions.getBoundingClientRect().width : 0;
      const width = Math.max(0, rect.width - actionsWidth - 18);
      if (width < 90) {
        toggleClassIfChanged(bar, 'is-visible', false);
        return;
      }
      const nextTop = `${rect.top}px`;
      const nextLeft = `${rect.left + 10}px`;
      const nextWidth = `${width}px`;
      if (bar.style.top !== nextTop) bar.style.top = nextTop;
      if (bar.style.left !== nextLeft) bar.style.left = nextLeft;
      if (bar.style.height !== '30px') bar.style.height = '30px';
      if (bar.style.width !== nextWidth) bar.style.width = nextWidth;
      toggleClassIfChanged(bar, 'is-visible', true);
      updateRightTabsFade(bar.querySelector('.agy-pc-ltab-scroll'));
      if (uiState.tabsMenuOpen && uiState.tabsMenuTarget === 'right') positionTabsMenu();
    });
  }

  function renderRightTabs() {
    const bar = ensureRightTabsBar();
    const scroll = bar.querySelector('.agy-pc-ltab-scroll');
    const tabs = getCodexTabs('right');
    const existing = new Map([...scroll.children].filter(el => el.dataset.tabId).map(el => [el.dataset.tabId, el]));
    tabs.forEach((tab, index) => {
      let el = existing.get(tab.id);
      if (el) existing.delete(tab.id);
      else {
        el = document.createElement('div');
        el.className = 'agy-pc-ltab';
        el.appendChild(document.createElement('span')).className = 'agy-pc-ltab-dot';
        el.appendChild(document.createElement('span')).className = 'agy-pc-ltab-title';
        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'agy-pc-ltab-close';
        close.title = '關閉分頁';
        close.appendChild(createCodicon('close'));
        close.addEventListener('click', event => {
          event.stopPropagation();
          void closeRightTabById(el.dataset.tabId);
        });
        el.appendChild(close);
        el.addEventListener('click', () => {
          const id = el.dataset.tabId;
          if (id === CODEX_DRAFT_TAB_ID) void startNewConversation('right');
          else if (id) void openRightCodexTab(id);
        });
      }
      el.dataset.tabId = tab.id;
      const conv = getConversationById(tab.id, 'codex');
      const rightActiveId = getCodexActiveId('right');
      const isActive = tab.id === rightActiveId;
      const baseTitle = conv?.displayTitle || tab.title || '新對話';
      setTextIfChanged(el.querySelector('.agy-pc-ltab-title'), baseTitle);
      setAttrIfChanged(el, 'title', baseTitle);
      toggleClassIfChanged(el, 'is-active', isActive);
      toggleClassIfChanged(el, 'is-other-side', false);
      toggleClassIfChanged(el.querySelector('.agy-pc-ltab-dot'), 'is-running', !!conv?.isRunning);
      setDisplayIfChanged(el.querySelector('.agy-pc-ltab-close'), tabs.length > 1 || !tab.isDraft ? '' : 'none');
      if (scroll.children[index] !== el) scroll.insertBefore(el, scroll.children[index] || null);
    });
    for (const stale of existing.values()) stale.remove();
    setTextIfChanged(bar.querySelector('.agy-pc-ltab-count'), String(tabs.length));
    positionRightTabsBar();
    if (uiState.tabsMenuOpen && uiState.tabsMenuTarget === 'right') renderTabsMenu();
  }

  function closeOtherLeftTabs() {
    if (uiState.tabsMenuTarget === 'right') {
      const tabs = getCodexTabs('right');
      if (tabs.length <= 1) return;
      const keep = tabs.find(tab => tab.id === getCodexActiveId('right')) || tabs[tabs.length - 1];
      setCodexTabs('right', keep ? [keep] : []);
      if (!keep?.isDraft && codexDraftTarget === 'right') clearCodexDraft();
      saveLeftTabsForWorkspace('codex', 'both');
      closeTabsMenu();
      renderRightTabs();
      renderLeftTabs();
      showToast('已關閉其他右側 Codex 分頁');
      return;
    }
    if (uiState.leftTabs.length <= 1) return;
    const keep =
      uiState.leftTabs.find((t) => t.id === (activeProvider === 'codex' ? getCodexActiveId('left') : uiState.data.activeId)) ||
      uiState.leftTabs[uiState.leftTabs.length - 1];
    uiState.leftTabs = keep ? [keep] : [];
    if (activeProvider === 'codex' && !keep?.isDraft && codexDraftTarget === 'left') clearCodexDraft();
    if (activeProvider === 'gemini' && !keep?.isDraft) clearGeminiDraft();
    saveLeftTabsForWorkspace(activeProvider || 'gemini', 'both');
    closeTabsMenu();
    renderLeftTabs();
    showToast('已關閉其他對話分頁');
  }

  function ensureTabsMenuElement() {
    let menu = document.getElementById(TABS_MENU_ID);
    if (menu) return menu;

    menu = document.createElement('div');
    menu.id = TABS_MENU_ID;
    menu.setAttribute('role', 'menu');
    menu.setAttribute('aria-label', '已開啟的對話分頁');

    const head = document.createElement('div');
    head.className = 'agy-pc-tmenu-head';

    const titleEl = document.createElement('span');
    titleEl.className = 'agy-pc-tmenu-title';
    titleEl.textContent = '已開啟分頁';

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'agy-pc-tmenu-clear';
    clearBtn.textContent = '關閉其他';
    clearBtn.title = '僅保留目前作用中的對話分頁';
    clearBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      closeOtherLeftTabs();
    });

    head.appendChild(titleEl);
    head.appendChild(clearBtn);
    menu.appendChild(head);

    const list = document.createElement('div');
    list.className = 'agy-pc-tmenu-list';
    menu.appendChild(list);

    document.body.appendChild(menu);
    return menu;
  }

  function positionTabsMenu() {
    const menu = document.getElementById(TABS_MENU_ID);
    const bar = document.getElementById(uiState.tabsMenuTarget === 'right' ? RIGHT_TABS_ID : TABS_ID);
    if (!menu || !bar) return;
    const anchor = bar.querySelector('.agy-pc-ltab-overflow-btn') || bar;
    const rect = anchor.getBoundingClientRect();
    const menuW = Math.min(288, Math.max(200, window.innerWidth - 64));
    let left = Math.round(rect.right - menuW);
    if (left < 52) left = 52;
    if (left + menuW > window.innerWidth - 10) {
      left = Math.max(52, window.innerWidth - menuW - 10);
    }
    const top = Math.round(rect.bottom + 5);
    menu.style.width = `${menuW}px`;
    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;
  }

  function renderTabsMenu() {
    const menu = ensureTabsMenuElement();
    const right = uiState.tabsMenuTarget === 'right';
    const provider = right ? 'codex' : activeProvider;
    const tabs = right ? getCodexTabs('right') : uiState.leftTabs;
    const data = getProviderData(provider);
    const titleEl = menu.querySelector('.agy-pc-tmenu-title');
    if (titleEl) {
      setTextIfChanged(titleEl, `已開啟分頁 (${tabs.length})`);
    }
    const clearBtn = menu.querySelector('.agy-pc-tmenu-clear');
    if (clearBtn instanceof HTMLElement) {
      setDisplayIfChanged(clearBtn, tabs.length > 1 ? '' : 'none');
    }

    const list = menu.querySelector('.agy-pc-tmenu-list');
    if (!list) return;
    list.textContent = '';

    const showClose = tabs.length > 1;
    const menuActiveId = provider === 'codex' ? getCodexActiveId(right ? 'right' : 'left') : data.activeId;
    tabs.forEach((tab) => {
      const conv = getConversationById(tab.id, provider);
      const fullTitle = (conv && conv.displayTitle) || tab.title || tab.id.slice(0, 8);
      const isActive = tab.id === menuActiveId;
      const isRunning = Boolean(conv && conv.isRunning);

      const row = document.createElement('div');
      row.className = 'agy-pc-tmenu-item' + (isActive ? ' is-active' : '');
      row.dataset.tabId = tab.id;
      row.dataset.provider = provider;
      row.title = `${fullTitle}\n點擊切換 · 拖曳至對話窗可產生 @ 引用`;

      const dot = document.createElement('span');
      dot.className = 'agy-pc-ltab-dot' + (isRunning ? ' is-running' : '');
      row.appendChild(dot);

      const titleSpan = document.createElement('span');
      titleSpan.className = 'agy-pc-tmenu-item-title';
      titleSpan.textContent = fullTitle;
      row.appendChild(titleSpan);

      const metaText = isRunning
        ? '執行中'
        : conv && conv.updatedAtMs
          ? formatRelativeTime(conv.updatedAtMs)
          : '';
      if (metaText) {
        const metaEl = document.createElement('span');
        metaEl.className = 'agy-pc-tmenu-item-meta' + (isRunning ? ' is-running' : '');
        metaEl.textContent = metaText;
        row.appendChild(metaEl);
      }

      if (showClose || !tab.isDraft) {
        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.draggable = false;
        closeBtn.className = 'agy-pc-tmenu-close';
        closeBtn.title = '關閉此分頁';
        closeBtn.appendChild(createCodicon('close'));
        closeBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (right) void closeRightTabById(tab.id);
          else void closeLeftTabById(tab.id);
        });
        row.appendChild(closeBtn);
      }

      row.addEventListener('click', async () => {
        closeTabsMenu();
        if (tab.id === CODEX_DRAFT_TAB_ID || tab.id === GEMINI_DRAFT_TAB_ID) {
          await startNewConversation(right ? 'right' : 'left');
          return;
        }
        if (!right && activeProvider !== 'codex' && uiState.data.activeId === tab.id) {
          const scrollEl = document.querySelector(`#${TABS_ID} .agy-pc-ltab-scroll`);
          lastScrolledActiveTabId = '';
          scrollActiveLeftTabIntoView(scrollEl);
          return;
        }
        if (right) await openRightCodexTab(tab.id);
        else {
          if (activeProvider === 'codex') {
            codexLeftUserActed = true;
            cancelCodexAutoRestore();
            ensureTabInList(tab.id, true, 'codex', getCodexActiveId('left'), 'left');
            getProviderData('codex').leftActiveId = tab.id;
          } else {
            uiState.data.activeId = tab.id;
          }
          renderLeftTabs();
          renderRightTabs();
          await bridgePostAction({
            type: 'open',
            id: tab.id,
            provider: activeProvider,
            target: 'left',
            preferredAltIds: activeProvider === 'codex' ? getCodexPreferredAltIds(tab.id, 'right') : []
          });
        }
      });

      row.addEventListener('auxclick', (e) => {
        if (e.button === 1 && tabs.length > 1) {
          e.preventDefault();
          e.stopPropagation();
          if (right) void closeRightTabById(tab.id);
          else void closeLeftTabById(tab.id);
        }
      });

      attachConversationDrag(row, {
        getId: () => tab.id,
        getTitle: () => fullTitle,
        fromDrawer: false,
        fromMenu: true
      });

      row.draggable = !right && activeProvider === 'gemini';
      list.appendChild(row);
    });
  }

  function openTabsMenu(target = 'left') {
    uiState.tabsMenuTarget = target;
    uiState.tabsMenuOpen = true;
    const menu = ensureTabsMenuElement();
    renderTabsMenu();
    positionTabsMenu();
    menu.classList.add('is-open');
    const btn = document.querySelector(`#${target === 'right' ? RIGHT_TABS_ID : TABS_ID} .agy-pc-ltab-overflow-btn`);
    if (btn) btn.classList.add('is-open');
  }

  function closeTabsMenu() {
    if (!uiState.tabsMenuOpen) return;
    uiState.tabsMenuOpen = false;
    const menu = document.getElementById(TABS_MENU_ID);
    if (menu) menu.classList.remove('is-open');
    document.querySelectorAll(`#${TABS_ID} .agy-pc-ltab-overflow-btn, #${RIGHT_TABS_ID} .agy-pc-ltab-overflow-btn`)
      .forEach(btn => btn.classList.remove('is-open'));
  }

  function toggleTabsMenu(target = 'left') {
    if (uiState.tabsMenuOpen && uiState.tabsMenuTarget === target) closeTabsMenu();
    else openTabsMenu(target);
  }

  function createLeftTabElement(tabId) {
    const el = document.createElement('div');
    el.className = 'agy-pc-ltab';
    el.dataset.tabId = tabId;

    const dot = document.createElement('span');
    dot.className = 'agy-pc-ltab-dot';
    el.appendChild(dot);

    const titleSpan = document.createElement('span');
    titleSpan.className = 'agy-pc-ltab-title';
    el.appendChild(titleSpan);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.draggable = false;
    closeBtn.className = 'agy-pc-ltab-close';
    closeBtn.title = '關閉分頁（中鍵點擊）';
    closeBtn.appendChild(createCodicon('close'));
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = el.dataset.tabId;
      if (id) closeLeftTabById(id);
    });
    el.appendChild(closeBtn);

    el.addEventListener('click', async () => {
      const id = el.dataset.tabId;
      if (id === CODEX_DRAFT_TAB_ID || id === GEMINI_DRAFT_TAB_ID) {
        await startNewConversation('left');
        return;
      }
      if (!id || (activeProvider !== 'codex' && uiState.data.activeId === id)) return;
      if (activeProvider === 'codex') {
        codexLeftUserActed = true;
        cancelCodexAutoRestore();
        ensureTabInList(id, true, 'codex', getCodexActiveId('left'), 'left');
        getProviderData('codex').leftActiveId = id;
      } else {
        uiState.data.activeId = id;
      }
      renderLeftTabs();
      renderRightTabs();
      await bridgePostAction({
        type: 'open',
        id,
        provider: activeProvider,
        target: 'left',
        preferredAltIds: activeProvider === 'codex' ? getCodexPreferredAltIds(id, 'right') : []
      });
    });

    el.addEventListener('auxclick', (e) => {
      if (e.button === 1 && uiState.leftTabs.length > 1) {
        e.preventDefault();
        e.stopPropagation();
        const id = el.dataset.tabId;
        if (id) closeLeftTabById(id);
      }
    });

    attachConversationDrag(el, {
      getId: () => el.dataset.tabId || '',
      getTitle: () => titleSpan.textContent || '',
      fromDrawer: false
    });

    return el;
  }

  function patchLeftTabElement(el, tab, showClose) {
    const conv = getConversationById(tab.id);
    const fullTitle = (conv && conv.displayTitle) || tab.title || tab.id.slice(0, 8);
    const leftActiveId = activeProvider === 'codex' ? getCodexActiveId('left') : uiState.data.activeId;
    const isActive = tab.id === leftActiveId;
    const isRunning = Boolean(conv && conv.isRunning);

    setAttrIfChanged(el, 'data-tab-id', tab.id);
    toggleClassIfChanged(el, 'is-active', isActive);
    toggleClassIfChanged(el, 'is-other-side', false);
    el.draggable = activeProvider === 'gemini';
    setAttrIfChanged(el, 'title', activeProvider === 'codex' ? fullTitle : `${fullTitle}\n拖曳至對話窗即可產生 @ 對話引用`);

    const dot = el.querySelector('.agy-pc-ltab-dot');
    if (dot) {
      toggleClassIfChanged(dot, 'is-running', isRunning);
    }

    const titleSpan = el.querySelector('.agy-pc-ltab-title');
    setTextIfChanged(titleSpan, fullTitle);

    const closeBtn = el.querySelector('.agy-pc-ltab-close');
    if (closeBtn) {
      setDisplayIfChanged(closeBtn, showClose || !tab.isDraft ? '' : 'none');
    }
  }

  function renderLeftTabs() {
    if (document.body.classList.contains('agy-pc-dragging-conv')) {
      pendingRenderAfterDrag = true;
      return;
    }

    const bar = ensureLeftTabsBar();
    const scrollEl = bar.querySelector('.agy-pc-ltab-scroll');
    if (!scrollEl) return;

    const existing = new Map();
    Array.from(scrollEl.children).forEach((child) => {
      if (child instanceof HTMLElement && child.dataset.tabId) {
        existing.set(child.dataset.tabId, child);
      }
    });

    const showClose = uiState.leftTabs.length > 1;
    uiState.leftTabs.forEach((tab, idx) => {
      let tabEl = existing.get(tab.id);
      if (tabEl) {
        existing.delete(tab.id);
      } else {
        tabEl = createLeftTabElement(tab.id);
      }
      patchLeftTabElement(tabEl, tab, showClose);
      if (scrollEl.children[idx] !== tabEl) {
        scrollEl.insertBefore(tabEl, scrollEl.children[idx] || null);
      }
    });

    for (const staleEl of existing.values()) {
      staleEl.remove();
    }

    const runningCount = uiState.data.projectConversations.filter(
      (c) => c.isRunning && !c.archived
    ).length;
    const warn = bar.querySelector('.agy-pc-warn-badge');
    const warnText = bar.querySelector('.agy-pc-warn-text');
    if (warn && warnText) {
      const showWarn = runningCount >= 2;
      warn.classList.toggle('is-visible', showWarn);
      if (showWarn) {
        setTextIfChanged(warnText, `${runningCount} 執行中`);
        setAttrIfChanged(
          warn,
          'title',
          `目前專案有 ${runningCount} 則對話同時執行中，請避免同時修改同一檔案以防衝突。`
        );
      }
    }

    const countEl = bar.querySelector('.agy-pc-ltab-count');
    if (countEl) {
      setTextIfChanged(countEl, String(uiState.leftTabs.length));
    }
    if (uiState.tabsMenuOpen) {
      renderTabsMenu();
    }

    positionLeftTabsBar();
    scrollActiveLeftTabIntoView(scrollEl);
  }

  function getFilteredConversations(provider = activeProvider || 'gemini') {
    const q = uiState.search.trim().toLowerCase();
    return getProviderData(provider).projectConversations.filter((c) => {
      if (c.archived) return false;
      if (q) {
        const hay = `${c.displayTitle} ${c.fullTitle} ${c.preview || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function getArchivedConversations(provider = activeProvider || 'gemini') {
    const q = uiState.search.trim().toLowerCase();
    return getProviderData(provider).projectConversations.filter((c) => {
      if (!c.archived) return false;
      if (q) {
        const hay = `${c.displayTitle} ${c.fullTitle} ${c.preview || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function createConversationCard(convId) {
    const card = document.createElement('div');
    card.className = 'agy-pc-card';
    card.dataset.convId = convId;

    const titleWrap = document.createElement('div');
    titleWrap.className = 'agy-pc-card-title-wrap';

    const statusSlot = document.createElement('span');
    statusSlot.className = 'agy-pc-status-slot';
    const statusIcon = document.createElement('span');
    statusIcon.className = 'codicon codicon-comment';
    statusSlot.appendChild(statusIcon);
    titleWrap.appendChild(statusSlot);

    const titleEl = document.createElement('span');
    titleEl.className = 'agy-pc-card-title';
    titleWrap.appendChild(titleEl);

    const rightWrap = document.createElement('div');
    rightWrap.className = 'agy-pc-card-right';

    const sideBadge = document.createElement('span');
    sideBadge.className = 'agy-pc-side-badge';
    rightWrap.appendChild(sideBadge);

    const timeEl = document.createElement('span');
    timeEl.className = 'agy-pc-time';
    rightWrap.appendChild(timeEl);

    const actions = document.createElement('div');
    actions.className = 'agy-pc-card-actions';

    const leftTabBtn = document.createElement('button');
    leftTabBtn.type = 'button';
    leftTabBtn.draggable = false;
    leftTabBtn.className = 'agy-pc-act-btn is-accent';
    leftTabBtn.title = '釘選至頂部分頁列（Ctrl+點擊）';
    leftTabBtn.appendChild(createCodicon('add'));
    leftTabBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = card.dataset.convId;
      const provider = card.dataset.provider || activeProvider;
      if (id) openConversationWithMode(id, 'left-tab', provider, resolveCodexClickTarget(provider));
    });
    actions.appendChild(leftTabBtn);

    const rightTabBtn = document.createElement('button');
    rightTabBtn.type = 'button';
    rightTabBtn.draggable = false;
    rightTabBtn.className = 'agy-pc-act-btn';
    rightTabBtn.title = '於右側編輯器開啟唯讀對照（Alt+點擊）';
    rightTabBtn.appendChild(createCodicon('split-horizontal'));
    rightTabBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = card.dataset.convId;
      if (id) openConversationWithMode(id, 'right-tab', card.dataset.provider || activeProvider);
    });
    actions.appendChild(rightTabBtn);

    const archiveBtn = document.createElement('button');
    archiveBtn.type = 'button';
    archiveBtn.draggable = false;
    archiveBtn.className = 'agy-pc-act-btn agy-pc-archive-btn';
    const archiveIcon = createCodicon('archive');
    archiveBtn.appendChild(archiveIcon);
    archiveBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const id = card.dataset.convId;
      const targetConv = id ? getConversationById(id, card.dataset.provider || activeProvider) : null;
      if (!targetConv) return;
      const nextArchived = !targetConv.archived;
      await bridgePostAction({ type: 'archive', id: targetConv.id, archived: nextArchived });
      showToast(
        nextArchived
          ? `已封存：${targetConv.displayTitle}`
          : `已解除封存：${targetConv.displayTitle}`
      );
    });
    actions.appendChild(archiveBtn);

    const sendOtherBtn = document.createElement('button');
    sendOtherBtn.type = 'button';
    sendOtherBtn.draggable = false;
    sendOtherBtn.className = 'agy-pc-act-btn agy-pc-send-other-btn';
    sendOtherBtn.title = '開到另一側 Codex';
    sendOtherBtn.setAttribute('aria-label', sendOtherBtn.title);
    sendOtherBtn.appendChild(createCodicon('arrow-right'));
    sendOtherBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = card.dataset.convId;
      if (!id) return;
      const targetSide = isDualCodexMode()
        ? (focusedCodexSide === 'right' ? 'left' : 'right')
        : 'right';
      void openConversationWithMode(id, 'left-tab', 'codex', targetSide);
    });
    actions.appendChild(sendOtherBtn);

    rightWrap.appendChild(actions);
    card.appendChild(titleWrap);
    card.appendChild(rightWrap);

    card.addEventListener('click', (e) => {
      const id = card.dataset.convId;
      if (!id) return;
      let mode = 'replace';
      if (e.ctrlKey || e.metaKey) mode = 'left-tab';
      else if (e.altKey) mode = 'right-tab';
      const provider = card.dataset.provider || activeProvider;
      openConversationWithMode(id, mode, provider, resolveCodexClickTarget(provider));
    });

    card.addEventListener('auxclick', (e) => {
      if (e.button === 1) {
        e.preventDefault();
        const id = card.dataset.convId;
        const provider = card.dataset.provider || activeProvider;
        if (id) openConversationWithMode(id, 'left-tab', provider, resolveCodexClickTarget(provider));
      }
    });

    attachConversationDrag(card, {
      getId: () => card.dataset.convId || '',
      getTitle: () => titleEl.textContent || '',
      fromDrawer: true
    });

    return card;
  }

  function resolveCodexClickTarget(provider) {
    if (provider !== 'codex') return 'left';
    if (isDualBrainMode()) return 'right';
    if (isDualCodexMode()) return focusedCodexSide;
    return 'left';
  }

  function syncFocusPills() {
    const visible = isDualCodexMode();
    const isRight = focusedCodexSide === 'right';
    for (const id of ['agy-pc-dock-focus-pill', 'agy-pc-header-focus-pill']) {
      const pill = document.getElementById(id);
      if (!pill) continue;
      pill.classList.toggle('is-visible', visible);
      pill.classList.toggle('is-right', isRight);
      setTextIfChanged(pill, isRight ? '焦點：右' : '焦點：左');
      setAttrIfChanged(pill, 'title', `目前點擊／開新對話將套用至${isRight ? '右側' : '左側'} Codex（點擊可手動切換目標）`);
    }
  }

  function setFocusedCodexSide(side, { render = true } = {}) {
    const next = side === 'right' ? 'right' : 'left';
    const changed = focusedCodexSide !== next;
    focusedCodexSide = next;
    syncFocusPills();
    if (changed && render && uiState.isOpen) {
      renderListOnly();
    }
  }

  function patchConversationCard(card, conv, showProjectBadge, idx, provider = activeProvider) {
    setAttrIfChanged(card, 'data-conv-id', conv.id);
    setAttrIfChanged(card, 'data-provider', provider);
    setAttrIfChanged(card, 'data-conv-key', `${provider}:${conv.id}`);
    setAttrIfChanged(card, 'data-updated-at-ms', String(conv.updatedAtMs || 0));
    const dualCodex = provider === 'codex' && isDualCodexMode();
    const leftActiveId = provider === 'codex' ? getCodexActiveId('left') : getProviderData(provider).activeId;
    const rightActiveId = provider === 'codex' ? getCodexActiveId('right') : '';
    const isLeftActive = provider === 'codex'
      ? (isDualBrainMode() ? false : conv.id === leftActiveId)
      : conv.id === leftActiveId;
    const isRightActive = provider === 'codex' && (isDualBrainMode() || dualCodex) && conv.id === rightActiveId;
    toggleClassIfChanged(card, 'is-active', isDualBrainMode() && provider === 'codex' ? isRightActive : isLeftActive);
    toggleClassIfChanged(card, 'is-right-active', dualCodex && isRightActive);
    toggleClassIfChanged(card, 'is-target-side', dualCodex && focusedCodexSide === 'right');
    toggleClassIfChanged(card, 'is-focused', idx >= 0 && idx === uiState.focusedIndex);

    const sideBadge = card.querySelector('.agy-pc-side-badge');
    if (sideBadge) {
      let badgeText = '';
      let isTarget = false;
      if (dualCodex) {
        if (isLeftActive && isRightActive) {
          badgeText = '左·右';
          isTarget = true;
        } else if (isLeftActive) {
          badgeText = '左';
          isTarget = focusedCodexSide === 'left';
        } else if (isRightActive) {
          badgeText = '右';
          isTarget = focusedCodexSide === 'right';
        }
      }
      sideBadge.classList.toggle('is-visible', Boolean(badgeText));
      sideBadge.classList.toggle('is-target', isTarget);
      setTextIfChanged(sideBadge, badgeText);
    }

    const statusSlot = card.querySelector('.agy-pc-status-slot');
    const statusIcon = statusSlot ? statusSlot.firstElementChild : null;
    if (statusSlot && statusIcon) {
      toggleClassIfChanged(statusSlot, 'is-running', Boolean(conv.isRunning));
      toggleClassIfChanged(statusSlot, 'is-pinned', Boolean(conv.pinned && !conv.isRunning));
      let nextIconClass = 'codicon codicon-comment';
      if (conv.isRunning) {
        nextIconClass = 'codicon codicon-loading codicon-modifier-spin';
      } else if (conv.pinned) {
        nextIconClass = 'codicon codicon-pinned';
      } else if (conv.archived) {
        nextIconClass = 'codicon codicon-archive';
      }
      if (statusIcon.className !== nextIconClass) {
        statusIcon.className = nextIconClass;
      }
    }

    const titleEl = card.querySelector('.agy-pc-card-title');
    setTextIfChanged(titleEl, conv.displayTitle);

    const relTime = formatRelativeTime(conv.updatedAtMs);
    const timeEl = card.querySelector('.agy-pc-time');
    setTextIfChanged(timeEl, relTime);

    const projPart = showProjectBadge && conv.projectName ? `${conv.projectName} · ` : '';
    const statusPart = conv.isRunning ? ' · 執行中' : conv.archived ? ' · 已封存' : '';
    const isCodex = provider === 'codex';
    card.draggable = provider === 'gemini';
    const tipText = isCodex
      ? `${conv.fullTitle}\n${projPart}${relTime}${statusPart}\n點擊切換 · Ctrl+點 新增分頁 · Alt+點 右對照`
      : `${conv.fullTitle}\n${projPart}${conv.stepCount || 0} 步驟 · ${relTime}${statusPart}\n點擊切換 · Ctrl+點 左分頁 · Alt+點 右對照 · 拖曳 @引用`;
    const sendOtherBtn = card.querySelector('.agy-pc-send-other-btn');
    setDisplayIfChanged(sendOtherBtn, isCodex ? '' : 'none');
    if (sendOtherBtn && isCodex) {
      const sendToLeft = isDualCodexMode() && focusedCodexSide === 'right';
      const sendIcon = sendOtherBtn.firstElementChild;
      const nextIconClass = sendToLeft ? 'codicon codicon-arrow-left' : 'codicon codicon-arrow-right';
      if (sendIcon && sendIcon.className !== nextIconClass) sendIcon.className = nextIconClass;
      const sendLabel = sendToLeft ? '開到左側 Codex' : '開到右側 Codex';
      setAttrIfChanged(sendOtherBtn, 'title', sendLabel);
      setAttrIfChanged(sendOtherBtn, 'aria-label', sendLabel);
    }
    setAttrIfChanged(card, 'title', tipText);

    const archiveBtn = card.querySelector('.agy-pc-archive-btn');
    setDisplayIfChanged(archiveBtn, isCodex ? 'none' : '');
    const archiveIcon = archiveBtn ? archiveBtn.firstElementChild : null;
    if (archiveBtn && archiveIcon) {
      const nextArchIcon = conv.archived ? 'codicon codicon-discard' : 'codicon codicon-archive';
      if (archiveIcon.className !== nextArchIcon) {
        archiveIcon.className = nextArchIcon;
      }
      setAttrIfChanged(archiveBtn, 'title', conv.archived ? '解除封存' : '封存對話');
    }
  }

  function reconcileCardContainer(containerEl, list, { showProjectBadge, focusable, provider = activeProvider || 'gemini' }) {
    if (!containerEl) return;
    const existing = new Map();
    Array.from(containerEl.children).forEach((child) => {
      if (child instanceof HTMLElement && child.dataset.convKey) {
        existing.set(child.dataset.convKey, child);
      }
    });

    list.forEach((conv, idx) => {
      const cardProvider = conv.provider || provider || 'gemini';
      const key = `${cardProvider}:${conv.id}`;
      let card = existing.get(key);
      if (card) {
        existing.delete(key);
      } else {
        card = createConversationCard(conv.id);
      }
      patchConversationCard(card, conv, showProjectBadge, focusable ? idx : -1, cardProvider);
      if (containerEl.children[idx] !== card) {
        containerEl.insertBefore(card, containerEl.children[idx] || null);
      }
    });

    for (const stale of existing.values()) {
      stale.remove();
    }
  }

  function refreshVisibleRelativeTimes() {
    if (!uiState.isOpen) return;
    const drawer = document.getElementById(DRAWER_ID);
    if (!drawer) return;
    drawer.querySelectorAll('.agy-pc-card[data-updated-at-ms]').forEach((card) => {
      const ms = Number(card.getAttribute('data-updated-at-ms')) || 0;
      const timeEl = card.querySelector('.agy-pc-time');
      if (ms > 0 && timeEl) {
        setTextIfChanged(timeEl, formatRelativeTime(ms));
      }
    });
  }

  let viewportRaf = 0;
  let lastViewportGeomKey = '';
  let lastDockSignalKey = '';

  function toggleSearchBar(forceState) {
    const next = typeof forceState === 'boolean' ? forceState : !uiState.searchOpen;
    uiState.searchOpen = next;
    if (!next && uiState.search) {
      uiState.search = '';
      const inp = document.getElementById('agy-pc-search-input');
      if (inp instanceof HTMLInputElement) inp.value = '';
      const clr = document.getElementById('agy-pc-search-clear');
      if (clr) clr.classList.remove('is-visible');
      uiState.focusedIndex = -1;
      renderListOnly();
    }
    renderDrawer();
    if (next) {
      setTimeout(() => {
        const inp = document.getElementById('agy-pc-search-input');
        if (inp instanceof HTMLInputElement) {
          inp.focus({ preventScroll: true });
        }
      }, 30);
    }
  }

  function ensureDockHeaderElement() {
    let dockHeader = document.getElementById(DOCK_HEADER_ID);
    if (dockHeader) return dockHeader;

    dockHeader = document.createElement('div');
    dockHeader.id = DOCK_HEADER_ID;
    dockHeader.setAttribute('aria-label', '專案對話標題列');

    const titleWrap = document.createElement('div');
    titleWrap.className = 'agy-pc-dock-title-wrap';
    const titleEl = document.createElement('span');
    titleEl.className = 'agy-pc-dock-title';
    titleEl.textContent = '專案對話';
    const dockFocusPill = document.createElement('button');
    dockFocusPill.type = 'button';
    dockFocusPill.id = 'agy-pc-dock-focus-pill';
    dockFocusPill.className = 'agy-pc-focus-pill';
    dockFocusPill.addEventListener('click', (e) => {
      e.stopPropagation();
      setFocusedCodexSide(focusedCodexSide === 'right' ? 'left' : 'right');
    });
    titleWrap.appendChild(titleEl);
    titleWrap.appendChild(dockFocusPill);

    const actions = document.createElement('div');
    actions.className = 'agy-pc-dock-actions';

    const searchBtn = document.createElement('button');
    searchBtn.type = 'button';
    searchBtn.className = 'agy-pc-dock-btn';
    searchBtn.id = 'agy-pc-dock-search-btn';
    searchBtn.title = '搜尋對話 (Ctrl+F)';
    searchBtn.appendChild(createCodicon('search'));
    searchBtn.addEventListener('click', () => toggleSearchBar());

    const newBtn = document.createElement('button');
    newBtn.type = 'button';
    newBtn.className = 'agy-pc-dock-btn';
    newBtn.title = '開新對話 (Ctrl+Shift+L)';
    newBtn.appendChild(createCodicon('add'));
    newBtn.addEventListener('click', () => {
      void startNewConversation(isDualCodexMode() ? focusedCodexSide : 'left');
    });

    const refreshBtn = document.createElement('button');
    refreshBtn.type = 'button';
    refreshBtn.className = 'agy-pc-dock-btn';
    refreshBtn.title = '重新整理對話清單';
    refreshBtn.appendChild(createCodicon('refresh'));
    refreshBtn.addEventListener('click', async () => {
      await bridgePostAction({ type: 'refresh' });
      showToast('已重新整理專案對話');
    });

    actions.appendChild(searchBtn);
    actions.appendChild(newBtn);
    actions.appendChild(refreshBtn);
    dockHeader.appendChild(titleWrap);
    dockHeader.appendChild(actions);
    document.body.appendChild(dockHeader);
    return dockHeader;
  }

  function applyDrawerViewportGeometryNow() {
    viewportRaf = 0;
    const viewport = document.getElementById(VIEWPORT_ID);
    const wb = document.querySelector('.monaco-workbench');
    if (!viewport || !wb) return;

    const auxVisible = !wb.classList.contains('noauxiliarybar');
    const aiVisible = auxVisible && activeProvider !== null;
    const auxEl = auxVisible ? document.querySelector('.monaco-workbench .part.auxiliarybar') : null;
    const auxHeader = auxVisible
      ? document.querySelector('.monaco-workbench .part.auxiliarybar > .header-or-footer')
      : null;
    const comp = auxVisible
      ? document.querySelector('.monaco-workbench .part.auxiliarybar > .content > .composite')
      : null;
    const auxRect = auxEl ? auxEl.getBoundingClientRect() : null;
    const compRect = comp ? comp.getBoundingClientRect() : null;
    const headerRect = auxHeader ? auxHeader.getBoundingClientRect() : null;

    const auxW = auxRect ? Math.round(auxRect.width) : 0;
    const canDock = uiState.isOpen && aiVisible && auxW >= DOCK_MIN_AUX_WIDTH;
    uiState.isDocked = canDock;

    const dockHeader = ensureDockHeaderElement();
    let effectiveDockW = 0;

    let left = 48;
    let top = 67;
    let width = 460;
    let height = Math.max(220, window.innerHeight - 93);
    let standalone = false;
    let showVisual = uiState.isOpen && aiVisible;

    if (canDock && auxRect && compRect && compRect.height > 80) {
      const maxAllowed = Math.max(
        DOCK_WIDTH_MIN,
        Math.min(DOCK_WIDTH_MAX, Math.floor(auxW - 48 - DOCK_AGENT_MIN_WIDTH - 6))
      );
      effectiveDockW = Math.max(DOCK_WIDTH_MIN, Math.min(uiState.dockWidth, maxAllowed));

      wb.classList.add('agy-pc-docked');
      wb.style.setProperty('--agy-pc-dock-width', `${effectiveDockW}px`);
      wb.style.setProperty('--agy-pc-aux-width', `${auxW}px`);

      left = Math.round(auxRect.left) + 48;
      top = Math.round(headerRect && headerRect.bottom > 0 ? headerRect.bottom : compRect.top - 2);
      width = effectiveDockW;
      height = Math.max(200, Math.round(compRect.bottom - top));
      standalone = false;
      showVisual = true;

      if (headerRect && headerRect.height > 0) {
        dockHeader.style.left = `${Math.round(headerRect.left) + 48}px`;
        dockHeader.style.top = `${Math.round(headerRect.top)}px`;
        dockHeader.style.height = `${Math.round(headerRect.height) || 30}px`;
        dockHeader.style.width = `${effectiveDockW}px`;
        dockHeader.classList.add('is-visible');
      } else {
        dockHeader.classList.remove('is-visible');
      }
    } else {
      wb.classList.remove('agy-pc-docked');
      wb.style.removeProperty('--agy-pc-dock-width');
      wb.style.removeProperty('--agy-pc-aux-width');
      dockHeader.classList.remove('is-visible');

      if (auxVisible && aiVisible && auxRect && compRect && compRect.height > 80) {
        left = Math.round(auxRect.left) + 48;
        top = Math.round(compRect.top);
        width = Math.max(240, auxW - 48);
        height = Math.round(compRect.height);
        standalone = false;
      } else {
        showVisual = false;
      }
    }

    const drawer = document.getElementById(DRAWER_ID);
    const backdrop = document.getElementById(BACKDROP_ID);
    if (drawer) drawer.classList.toggle('is-open', showVisual);
    if (backdrop) backdrop.classList.toggle('is-open', showVisual && !canDock);

    const geomKey = `${left},${top},${width},${height},${standalone ? 1 : 0},${canDock ? 1 : 0}`;
    if (geomKey !== lastViewportGeomKey) {
      lastViewportGeomKey = geomKey;
      viewport.style.left = `${left}px`;
      viewport.style.top = `${top}px`;
      viewport.style.width = `${width}px`;
      viewport.style.height = `${height}px`;
      toggleClassIfChanged(viewport, 'is-standalone', standalone);
      toggleClassIfChanged(viewport, 'is-docked', canDock);
    }

    const dockSignalKey = `${canDock ? 1 : 0},${effectiveDockW},${auxW}`;
    if (dockSignalKey !== lastDockSignalKey) {
      lastDockSignalKey = dockSignalKey;
      positionLeftTabsBar();
      window.dispatchEvent(
        new CustomEvent('agy-pc-dock-change', {
          detail: { isDocked: canDock, dockWidth: effectiveDockW }
        })
      );
    }
  }

  function scheduleDrawerViewportSync() {
    if (viewportRaf) return;
    viewportRaf = requestAnimationFrame(applyDrawerViewportGeometryNow);
  }

  function ensureViewportElement() {
    let viewport = document.getElementById(VIEWPORT_ID);
    if (viewport) return viewport;
    viewport = document.createElement('div');
    viewport.id = VIEWPORT_ID;
    // Share the workbench stacking context so native notifications can cover the drawer.
    document.querySelector('.monaco-workbench').appendChild(viewport);
    applyDrawerViewportGeometryNow();
    return viewport;
  }

  function ensureBackdropElement() {
    const viewport = ensureViewportElement();
    let backdrop = document.getElementById(BACKDROP_ID);
    if (backdrop) return backdrop;
    backdrop = document.createElement('div');
    backdrop.id = BACKDROP_ID;
    backdrop.title = '點擊收合專案對話抽屜';
    backdrop.addEventListener('click', () => closeDrawer());
    viewport.appendChild(backdrop);
    return backdrop;
  }

  function ensureDrawerElement() {
    const viewport = ensureViewportElement();
    ensureBackdropElement();
    let drawer = document.getElementById(DRAWER_ID);
    if (drawer) return drawer;

    drawer = document.createElement('section');
    drawer.id = DRAWER_ID;
    drawer.setAttribute('aria-label', '專案對話清單');

    // 窄寬覆蓋模式專用 Header（並排模式下自動隱藏並改用上方 #agy-pc-dock-header）
    const header = document.createElement('div');
    header.className = 'agy-pc-header';

    const titleWrap = document.createElement('div');
    titleWrap.className = 'agy-pc-title-wrap';
    titleWrap.appendChild(createCodicon('comment-discussion', 'agy-pc-title-icon'));
    const titleEl = document.createElement('span');
    titleEl.className = 'agy-pc-title';
    titleEl.textContent = '專案對話';
    const headerFocusPill = document.createElement('button');
    headerFocusPill.type = 'button';
    headerFocusPill.id = 'agy-pc-header-focus-pill';
    headerFocusPill.className = 'agy-pc-focus-pill';
    headerFocusPill.addEventListener('click', (e) => {
      e.stopPropagation();
      setFocusedCodexSide(focusedCodexSide === 'right' ? 'left' : 'right');
    });
    titleWrap.appendChild(titleEl);
    titleWrap.appendChild(headerFocusPill);

    const hActions = document.createElement('div');
    hActions.className = 'agy-pc-hactions';

    const searchBtn = document.createElement('button');
    searchBtn.type = 'button';
    searchBtn.className = 'agy-pc-icon-btn';
    searchBtn.id = 'agy-pc-header-search-btn';
    searchBtn.title = '搜尋對話 (Ctrl+F)';
    searchBtn.appendChild(createCodicon('search'));
    searchBtn.addEventListener('click', () => toggleSearchBar());

    const newBtn = document.createElement('button');
    newBtn.type = 'button';
    newBtn.className = 'agy-pc-icon-btn';
    newBtn.title = '開新對話 (Ctrl+Shift+L)';
    newBtn.appendChild(createCodicon('add'));
    newBtn.addEventListener('click', () => {
      void startNewConversation(isDualCodexMode() ? focusedCodexSide : 'left');
    });

    const refreshBtn = document.createElement('button');
    refreshBtn.type = 'button';
    refreshBtn.className = 'agy-pc-icon-btn';
    refreshBtn.title = '重新整理對話清單';
    refreshBtn.appendChild(createCodicon('refresh'));
    refreshBtn.addEventListener('click', async () => {
      await bridgePostAction({ type: 'refresh' });
      showToast('已重新整理專案對話');
    });

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'agy-pc-icon-btn';
    closeBtn.title = '收合專案對話側欄 (Ctrl+Alt+C)';
    closeBtn.appendChild(createCodicon('chevron-left'));
    closeBtn.addEventListener('click', closeDrawer);

    hActions.appendChild(searchBtn);
    hActions.appendChild(newBtn);
    hActions.appendChild(refreshBtn);
    hActions.appendChild(closeBtn);
    header.appendChild(titleWrap);
    header.appendChild(hActions);
    drawer.appendChild(header);

    // 1. 上方主折疊群組頭（對齊 Explorer 第一排專案資料夾標題）
    const mainHead = document.createElement('button');
    mainHead.type = 'button';
    mainHead.className = 'agy-pc-pane-head is-main';
    mainHead.id = 'agy-pc-main-head';
    const mainChevron = createCodicon('chevron-down', 'agy-pc-main-chevron');
    const mainTitle = document.createElement('span');
    mainTitle.className = 'agy-pc-pane-title';
    mainTitle.id = 'agy-pc-main-title';
    mainTitle.textContent = '專案對話';
    const mainCount = document.createElement('span');
    mainCount.className = 'agy-pc-pane-count';
    mainCount.id = 'agy-pc-main-count';
    mainHead.appendChild(mainChevron);
    mainHead.appendChild(mainTitle);
    mainHead.appendChild(mainCount);
    mainHead.addEventListener('click', () => {
      uiState.mainExpanded = !uiState.mainExpanded;
      renderListOnly();
    });
    const geminiHeadWrap = document.createElement('div');
    geminiHeadWrap.className = 'agy-pc-section-head';
    geminiHeadWrap.appendChild(mainHead);
    const geminiAdd = document.createElement('button');
    geminiAdd.type = 'button';
    geminiAdd.className = 'agy-pc-section-add';
    geminiAdd.title = '開新 Gemini 對話';
    geminiAdd.setAttribute('aria-label', geminiAdd.title);
    geminiAdd.appendChild(createCodicon('add'));
    geminiAdd.addEventListener('click', () => void startNewConversation('left', 'gemini'));
    geminiHeadWrap.appendChild(geminiAdd);
    drawer.appendChild(geminiHeadWrap);

    // 按需展開的精簡搜尋列
    const searchBar = document.createElement('div');
    searchBar.className = 'agy-pc-search-bar';
    searchBar.id = 'agy-pc-search-bar';

    const searchWrap = document.createElement('div');
    searchWrap.className = 'agy-pc-search-wrap';
    searchWrap.appendChild(createCodicon('search', 'agy-pc-search-icon'));

    const searchInput = document.createElement('input');
    searchInput.type = 'text';
    searchInput.id = 'agy-pc-search-input';
    searchInput.className = 'agy-pc-search-input';
    searchInput.placeholder = '篩選對話標題…';

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.id = 'agy-pc-search-clear';
    clearBtn.className = 'agy-pc-search-clear';
    clearBtn.title = '清除搜尋';
    clearBtn.appendChild(createCodicon('close'));
    clearBtn.addEventListener('click', () => {
      uiState.search = '';
      searchInput.value = '';
      clearBtn.classList.remove('is-visible');
      uiState.focusedIndex = -1;
      renderListOnly();
      searchInput.focus();
    });

    searchInput.addEventListener('input', (e) => {
      uiState.search = e.target.value;
      clearBtn.classList.toggle('is-visible', uiState.search.length > 0);
      uiState.focusedIndex = -1;
      renderListOnly();
    });

    searchWrap.appendChild(searchInput);
    searchWrap.appendChild(clearBtn);
    searchBar.appendChild(searchWrap);
    drawer.appendChild(searchBar);

    // 2. 中間主清單捲動區
    const mainBody = document.createElement('div');
    mainBody.className = 'agy-pc-main-body';
    mainBody.id = 'agy-pc-main-body';

    const emptyEl = document.createElement('div');
    emptyEl.className = 'agy-pc-empty';
    emptyEl.id = 'agy-pc-empty';
    mainBody.appendChild(emptyEl);

    const mainItemsEl = document.createElement('div');
    mainItemsEl.className = 'agy-pc-items-main';
    mainItemsEl.id = 'agy-pc-items-main';
    mainBody.appendChild(mainItemsEl);
    drawer.appendChild(mainBody);

    const codexSection = document.createElement('div');
    codexSection.className = 'agy-pc-codex-section';
    codexSection.id = 'agy-pc-codex-section';
    const codexHeadWrap = document.createElement('div');
    codexHeadWrap.className = 'agy-pc-section-head';
    const codexHead = document.createElement('button');
    codexHead.type = 'button';
    codexHead.className = 'agy-pc-pane-head is-main';
    codexHead.id = 'agy-pc-codex-head';
    codexHead.appendChild(createCodicon('chevron-down', 'agy-pc-codex-chevron'));
    const codexTitle = document.createElement('span');
    codexTitle.className = 'agy-pc-pane-title';
    codexTitle.id = 'agy-pc-codex-title';
    codexHead.appendChild(codexTitle);
    const codexCount = document.createElement('span');
    codexCount.className = 'agy-pc-pane-count';
    codexCount.id = 'agy-pc-codex-count';
    codexHead.appendChild(codexCount);
    codexHead.addEventListener('click', () => {
      uiState.codexExpanded = !uiState.codexExpanded;
      renderListOnly();
    });
    codexHeadWrap.appendChild(codexHead);
    const codexAdd = document.createElement('button');
    codexAdd.type = 'button';
    codexAdd.className = 'agy-pc-section-add';
    codexAdd.title = '開新右側 Codex 對話';
    codexAdd.setAttribute('aria-label', codexAdd.title);
    codexAdd.appendChild(createCodicon('add'));
    codexAdd.addEventListener('click', () => void startNewConversation('right'));
    codexHeadWrap.appendChild(codexAdd);
    codexSection.appendChild(codexHeadWrap);
    const codexBody = document.createElement('div');
    codexBody.className = 'agy-pc-main-body';
    codexBody.id = 'agy-pc-codex-body';
    const codexEmpty = document.createElement('div');
    codexEmpty.className = 'agy-pc-empty';
    codexEmpty.id = 'agy-pc-codex-empty';
    codexBody.appendChild(codexEmpty);
    const codexItems = document.createElement('div');
    codexItems.className = 'agy-pc-items-main';
    codexItems.id = 'agy-pc-codex-items';
    codexBody.appendChild(codexItems);
    codexSection.appendChild(codexBody);
    drawer.appendChild(codexSection);

    // 3. 底部貼齊折疊區塊（對齊 Explorer 底部的 > Outline / > Timeline）
    const bottomPanes = document.createElement('div');
    bottomPanes.className = 'agy-pc-bottom-panes';

    const otherWrap = document.createElement('div');
    otherWrap.className = 'agy-pc-sub-pane';
    otherWrap.id = 'agy-pc-other-wrap';
    const otherToggle = document.createElement('button');
    otherToggle.type = 'button';
    otherToggle.className = 'agy-pc-pane-head';
    otherToggle.id = 'agy-pc-other-toggle';
    const otherChevron = createCodicon('chevron-right', 'agy-pc-other-chevron');
    const otherTitle = document.createElement('span');
    otherTitle.className = 'agy-pc-pane-title';
    otherTitle.textContent = '其他專案 / 近期對話';
    const otherCount = document.createElement('span');
    otherCount.className = 'agy-pc-pane-count';
    otherCount.id = 'agy-pc-other-count';
    otherToggle.appendChild(otherChevron);
    otherToggle.appendChild(otherTitle);
    otherToggle.appendChild(otherCount);
    otherToggle.addEventListener('click', () => {
      uiState.otherExpanded = !uiState.otherExpanded;
      renderListOnly();
    });
    const otherItemsEl = document.createElement('div');
    otherItemsEl.className = 'agy-pc-sub-list';
    otherItemsEl.id = 'agy-pc-other-items';
    otherWrap.appendChild(otherToggle);
    otherWrap.appendChild(otherItemsEl);
    bottomPanes.appendChild(otherWrap);

    const archivedWrap = document.createElement('div');
    archivedWrap.className = 'agy-pc-sub-pane';
    archivedWrap.id = 'agy-pc-archived-wrap';
    const archivedToggle = document.createElement('button');
    archivedToggle.type = 'button';
    archivedToggle.className = 'agy-pc-pane-head';
    archivedToggle.id = 'agy-pc-archived-toggle';
    const archivedChevron = createCodicon('chevron-right', 'agy-pc-archived-chevron');
    const archivedTitle = document.createElement('span');
    archivedTitle.className = 'agy-pc-pane-title';
    archivedTitle.textContent = '已封存對話';
    const archivedCount = document.createElement('span');
    archivedCount.className = 'agy-pc-pane-count';
    archivedCount.id = 'agy-pc-archived-count';
    archivedToggle.appendChild(archivedChevron);
    archivedToggle.appendChild(archivedTitle);
    archivedToggle.appendChild(archivedCount);
    archivedToggle.addEventListener('click', () => {
      uiState.archivedExpanded = !uiState.archivedExpanded;
      renderListOnly();
    });
    const archivedItemsEl = document.createElement('div');
    archivedItemsEl.className = 'agy-pc-sub-list';
    archivedItemsEl.id = 'agy-pc-archived-items';
    archivedWrap.appendChild(archivedToggle);
    archivedWrap.appendChild(archivedItemsEl);
    bottomPanes.appendChild(archivedWrap);

    drawer.appendChild(bottomPanes);

    // 並排模式右緣拖曳調寬把手
    const resizer = document.createElement('div');
    resizer.className = 'agy-pc-dock-resizer';
    resizer.title = '左右拖曳調整專案對話側欄寬度';
    resizer.addEventListener('mousedown', (e) => {
      if (!uiState.isDocked || e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      uiState.isResizingDock = true;
      resizer.classList.add('is-active');
      document.body.classList.add('agy-pc-resizing-dock');

      const startX = e.clientX;
      const startW =
        parseInt(
          document.querySelector('.monaco-workbench')?.style.getPropertyValue('--agy-pc-dock-width') || '',
          10
        ) || uiState.dockWidth;

      const onMove = (ev) => {
        const nextW = clampDockWidth(startW + (ev.clientX - startX));
        if (nextW !== uiState.dockWidth) {
          uiState.dockWidth = nextW;
          applyDrawerViewportGeometryNow();
          applyLeftTabsGeometryNow();
        }
      };

      const onUp = () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        uiState.isResizingDock = false;
        resizer.classList.remove('is-active');
        document.body.classList.remove('agy-pc-resizing-dock');
        savePrefs();
      };

      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    });
    drawer.appendChild(resizer);

    // 鍵盤導覽與自動捲動至焦點列
    drawer.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        toggleSearchBar(true);
        return;
      }
      if (e.key === 'Escape') {
        if (uiState.searchOpen) {
          e.preventDefault();
          toggleSearchBar(false);
          return;
        }
        if (!uiState.isDocked) {
          e.preventDefault();
          closeDrawer();
        }
        return;
      }
      const items = getFilteredConversations();
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (items.length > 0) {
          uiState.focusedIndex = (uiState.focusedIndex + 1) % items.length;
          renderListOnly({ scrollFocusedIntoView: true });
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (items.length > 0) {
          uiState.focusedIndex =
            uiState.focusedIndex <= 0 ? items.length - 1 : uiState.focusedIndex - 1;
          renderListOnly({ scrollFocusedIntoView: true });
        }
      } else if (e.key === 'Enter' && uiState.focusedIndex >= 0 && items[uiState.focusedIndex]) {
        e.preventDefault();
        let mode = 'replace';
        if (e.ctrlKey || e.metaKey) mode = 'left-tab';
        else if (e.altKey) mode = 'right-tab';
        openConversationWithMode(items[uiState.focusedIndex].id, mode);
      }
    });

    viewport.appendChild(drawer);
    return drawer;
  }

  function renderListOnly(opts) {
    if (document.body.classList.contains('agy-pc-dragging-conv')) {
      pendingRenderAfterDrag = true;
      return;
    }

    const mainHead = document.getElementById('agy-pc-main-head');
    const mainTitle = document.getElementById('agy-pc-main-title');
    const mainCount = document.getElementById('agy-pc-main-count');
    const mainBody = document.getElementById('agy-pc-main-body');
    const emptyEl = document.getElementById('agy-pc-empty');
    const mainItemsEl = document.getElementById('agy-pc-items-main');
    const otherWrap = document.getElementById('agy-pc-other-wrap');
    const otherToggle = document.getElementById('agy-pc-other-toggle');
    const otherCount = document.getElementById('agy-pc-other-count');
    const otherItemsEl = document.getElementById('agy-pc-other-items');
    const archivedWrap = document.getElementById('agy-pc-archived-wrap');
    const archivedToggle = document.getElementById('agy-pc-archived-toggle');
    const archivedCount = document.getElementById('agy-pc-archived-count');
    const archivedItemsEl = document.getElementById('agy-pc-archived-items');
    if (!mainItemsEl || !emptyEl || !mainBody) return;

    const dual = isDualBrainMode();
    const items = getFilteredConversations();
    setTextIfChanged(mainTitle, dual
      ? `Gemini · ${getProviderData('gemini').workspaceName || '目前專案'}`
      : uiState.data.workspaceName || '目前專案');
    setTextIfChanged(mainCount, items.length > 0 ? String(items.length) : '');
    if (mainHead) {
      const mChev = mainHead.querySelector('.agy-pc-main-chevron');
      if (mChev) {
        const nextMChev = uiState.mainExpanded
          ? 'codicon codicon-chevron-down agy-pc-main-chevron'
          : 'codicon codicon-chevron-right agy-pc-main-chevron';
        if (mChev.className !== nextMChev) mChev.className = nextMChev;
      }
    }
    mainBody.classList.toggle('is-collapsed', !uiState.mainExpanded);

    const isEmpty = items.length === 0;
    emptyEl.classList.toggle('is-visible', isEmpty);
    if (isEmpty) {
      setTextIfChanged(
        emptyEl,
        !uiState.hasLoadedOnce
          ? '載入對話清單中…'
          : uiState.data.workspaceKey
            ? '找不到符合條件的專案對話'
            : '請先開啟專案資料夾，即可顯示專屬對話'
      );
    }

    reconcileCardContainer(mainItemsEl, items, {
      showProjectBadge: false,
      focusable: true,
      provider: activeProvider
    });

    if (dual) {
      const codexItems = getFilteredConversations('codex');
      const codexHead = document.getElementById('agy-pc-codex-head');
      const codexBody = document.getElementById('agy-pc-codex-body');
      const codexEmpty = document.getElementById('agy-pc-codex-empty');
      setTextIfChanged(document.getElementById('agy-pc-codex-title'),
        `Codex · ${getProviderData('codex').workspaceName || '目前專案'}`);
      setTextIfChanged(document.getElementById('agy-pc-codex-count'), codexItems.length ? String(codexItems.length) : '');
      const chevron = codexHead?.querySelector('.agy-pc-codex-chevron');
      if (chevron) chevron.className = `codicon codicon-chevron-${uiState.codexExpanded ? 'down' : 'right'} agy-pc-codex-chevron`;
      codexBody?.classList.toggle('is-collapsed', !uiState.codexExpanded);
      codexEmpty?.classList.toggle('is-visible', codexItems.length === 0);
      if (codexItems.length === 0) setTextIfChanged(codexEmpty, '找不到符合條件的 Codex 對話');
      reconcileCardContainer(document.getElementById('agy-pc-codex-items'), codexItems, {
        showProjectBadge: false, focusable: false, provider: 'codex'
      });
    }

    if (opts && opts.scrollFocusedIntoView && uiState.focusedIndex >= 0) {
      const focusedEl = mainItemsEl.children[uiState.focusedIndex];
      if (focusedEl instanceof HTMLElement) {
        focusedEl.scrollIntoView({ block: 'nearest' });
      }
    }

    const otherList = dual
      ? [
          ...getProviderData('gemini').otherConversations.map(c => ({ ...c, provider: 'gemini' })),
          ...getProviderData('codex').otherConversations.map(c => ({ ...c, provider: 'codex' }))
        ].filter(c => !uiState.search || `${c.displayTitle} ${c.fullTitle} ${c.preview || ''}`.toLowerCase().includes(uiState.search.trim().toLowerCase()))
      : uiState.data.otherConversations || [];
    if (otherWrap && otherToggle && otherCount && otherItemsEl) {
      const hasOther = otherList.length > 0;
      otherWrap.classList.toggle('is-visible', hasOther);
      if (hasOther) {
        setTextIfChanged(otherCount, String(otherList.length));
        const chevron = otherToggle.querySelector('.agy-pc-other-chevron');
        if (chevron) {
          const nextChev = uiState.otherExpanded
            ? 'codicon codicon-chevron-down agy-pc-other-chevron'
            : 'codicon codicon-chevron-right agy-pc-other-chevron';
          if (chevron.className !== nextChev) {
            chevron.className = nextChev;
          }
        }
        otherItemsEl.style.display = uiState.otherExpanded ? 'flex' : 'none';
        if (uiState.otherExpanded) {
          reconcileCardContainer(otherItemsEl, otherList, {
            showProjectBadge: true,
            focusable: false
          });
        }
      }
    }

    const archivedList = dual
      ? [
          ...getArchivedConversations('gemini').map(c => ({ ...c, provider: 'gemini' })),
          ...getArchivedConversations('codex').map(c => ({ ...c, provider: 'codex' }))
        ]
      : getArchivedConversations();
    if (archivedWrap && archivedToggle && archivedCount && archivedItemsEl) {
      const hasArch = archivedList.length > 0;
      archivedWrap.classList.toggle('is-visible', hasArch);
      if (hasArch) {
        setTextIfChanged(archivedCount, String(archivedList.length));
        const aChev = archivedToggle.querySelector('.agy-pc-archived-chevron');
        if (aChev) {
          const nextAChev = uiState.archivedExpanded
            ? 'codicon codicon-chevron-down agy-pc-archived-chevron'
            : 'codicon codicon-chevron-right agy-pc-archived-chevron';
          if (aChev.className !== nextAChev) {
            aChev.className = nextAChev;
          }
        }
        archivedItemsEl.style.display = uiState.archivedExpanded ? 'flex' : 'none';
        if (uiState.archivedExpanded) {
          reconcileCardContainer(archivedItemsEl, archivedList, {
            showProjectBadge: false,
            focusable: false
          });
        }
      }
    }
  }

  function renderDrawer() {
    if (document.body.classList.contains('agy-pc-dragging-conv')) {
      pendingRenderAfterDrag = true;
      return;
    }

    const drawer = ensureDrawerElement();
    const dual = isDualBrainMode();
    drawer.classList.toggle('is-dual-brain', dual);
    const title = activeProvider === 'codex' ? 'Codex 對話' : '專案對話';
    setTextIfChanged(drawer.querySelector('.agy-pc-title'), title);
    setAttrIfChanged(drawer, 'aria-label', title + '清單');
    const header = ensureDockHeaderElement();
    setTextIfChanged(header.querySelector('.agy-pc-dock-title'), title);
    setAttrIfChanged(header, 'aria-label', title + '標題列');
    syncFocusPills();
    const searchBar = document.getElementById('agy-pc-search-bar');
    if (searchBar) searchBar.classList.toggle('is-open', uiState.searchOpen);
    const dockSearchBtn = document.getElementById('agy-pc-dock-search-btn');
    if (dockSearchBtn) dockSearchBtn.classList.toggle('is-active', uiState.searchOpen);
    const headerSearchBtn = document.getElementById('agy-pc-header-search-btn');
    if (headerSearchBtn) headerSearchBtn.classList.toggle('is-active', uiState.searchOpen);

    renderListOnly();
    applyDrawerViewportGeometryNow();
  }

  function openDrawer() {
    closeTabsMenu();
    uiState.isOpen = true;
    savePrefs();
    renderDrawer();
    refreshVisibleRelativeTimes();
    emitDrawerChange();

    if (!uiState.hasLoadedOnce) {
      bridgeGetState();
    }

    if (!relativeTimeTimer) {
      relativeTimeTimer = setInterval(refreshVisibleRelativeTimes, 30000);
    }
  }

  function closeDrawer() {
    if (!uiState.isOpen) return;
    uiState.isOpen = false;
    savePrefs();
    if (relativeTimeTimer) {
      clearInterval(relativeTimeTimer);
      relativeTimeTimer = null;
    }
    applyDrawerViewportGeometryNow();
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
      const revChanged = isFirst || parsed.rev !== prev.rev;
      const toggleChanged = !isFirst && parsed.toggleSeq !== prev.toggleSeq;
      const promotedChanged = !isFirst && parsed.promotedSeq !== prev.promotedSeq;

      uiState.bridge = parsed;

      if (revChanged) {
        await bridgeGetState();
        if (lastIncomingRev < parsed.rev && uiState.bridge.token === parsed.token) await bridgeGetState();
      }
      if (toggleChanged) {
        toggleDrawer();
      }
      if (promotedChanged) {
        if (!revChanged) await bridgeGetState();
        const st = getProviderData('gemini');
        if (st && st.promotedId) {
          ensureTabInList(st.promotedId, false, 'gemini');
          st.activeId = st.promotedId;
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
    onCleanup(() => obs.disconnect());
    handleChange();
    return true;
  }

  function attachLayoutBridgeObserver() {
    const el = document.getElementById(LAYOUT_BRIDGE_ID);
    if (!el) return false;
    const sync = () => {
      const target = el.querySelector('a') || el;
      const label = target.getAttribute('aria-label') || el.getAttribute('aria-label') || '';
      const match = /^agy-layout-state:(code|codex|gemini-read):([01]):([01])$/.exec(label);
      if (!match) return;
      const changed = rightLayout.activeRight !== match[1] ||
        rightLayout.hasCodex !== (match[2] === '1') || rightLayout.hasReader !== (match[3] === '1');
      if (!changed) return;
      const prevActiveRight = rightLayout.activeRight;
      rightLayout.activeRight = match[1];
      rightLayout.hasCodex = match[2] === '1';
      rightLayout.hasReader = match[3] === '1';
      if (!rightLayout.hasCodex) {
        setFocusedCodexSide('left', { render: false });
      } else if (rightLayout.activeRight === 'codex' && prevActiveRight !== 'codex' && activeProvider === 'codex') {
        setFocusedCodexSide('right', { render: false });
      }
      syncFocusPills();
      scheduleRightCodexAutoRestore();
      renderRightTabs();
      if (uiState.isOpen) renderDrawer();
    };
    const observer = new MutationObserver(sync);
    observer.observe(el, { attributes: true, subtree: true, attributeFilter: ['aria-label'] });
    onCleanup(() => observer.disconnect());
    sync();
    return true;
  }

  function mount() {
    loadPrefs();
    activeProvider = getAuxActiveProvider();
    injectStyle();
    ensureDockHeaderElement();
    ensureDrawerElement();
    renderRightTabs();
    if (uiState.isOpen) {
      renderDrawer();
      refreshVisibleRelativeTimes();
      relativeTimeTimer = setInterval(refreshVisibleRelativeTimes, 30000);
      emitDrawerChange();
    }

    const ac = new AbortController();
    const sig = { signal: ac.signal };
    onCleanup(() => ac.abort());

    window.addEventListener('blur', () => {
      endConversationDrag(null);
      setTimeout(() => {
        if (!isDualCodexMode()) return;
        const activeEl = document.activeElement;
        if (!(activeEl instanceof HTMLIFrameElement)) return;
        const rect = activeEl.getBoundingClientRect();
        if (rect.width < 40 || rect.height < 40) return;
        const auxPart = document.querySelector('.part.auxiliarybar');
        const auxRect = auxPart ? auxPart.getBoundingClientRect() : null;
        const editorPart = document.querySelector('.part.editor');
        const edRect = editorPart ? editorPart.getBoundingClientRect() : null;
        const cx = rect.left + rect.width / 2;
        if (auxRect && cx >= auxRect.left && cx <= auxRect.right && activeProvider === 'codex') {
          setFocusedCodexSide('left');
        } else if (edRect && cx >= edRect.left && cx <= edRect.right && rightLayout.activeRight === 'codex') {
          setFocusedCodexSide('right');
        }
      }, 0);
    }, sig);
    document.addEventListener('pointerdown', (e) => {
      if (!isDualCodexMode()) return;
      const target = e.target instanceof Element ? e.target : null;
      if (!target) return;
      if (target.closest(`#${DRAWER_ID}, #${DOCK_HEADER_ID}, #${VIEWPORT_ID}`)) return;
      if (target.closest(`#${RIGHT_TABS_ID}`)) {
        setFocusedCodexSide('right');
        return;
      }
      if (target.closest(`#${TABS_ID}`)) {
        setFocusedCodexSide('left');
        return;
      }
      if (rightLayout.activeRight === 'codex' && target.closest('.part.editor .editor-group-container')) {
        setFocusedCodexSide('right');
        return;
      }
      if (target.closest('.part.auxiliarybar > .content')) {
        setFocusedCodexSide('left');
      }
    }, { capture: true, signal: ac.signal });
    document.addEventListener('drop', () => endConversationDrag(null), sig);
    document.addEventListener(
      'mousedown',
      (e) => {
        if (!uiState.tabsMenuOpen) return;
        const target = e.target instanceof Element ? e.target : null;
        if (
          target &&
          (target.closest(`#${TABS_MENU_ID}`) ||
            target.closest(`#${TABS_ID} .agy-pc-ltab-overflow-btn`) ||
            target.closest(`#${RIGHT_TABS_ID} .agy-pc-ltab-overflow-btn`))
        ) {
          return;
        }
        closeTabsMenu();
      },
      sig
    );

    // 常駐側欄 Esc 收合邏輯：僅在覆蓋模式（!isDocked）下允許按 Esc 收合，
    // 並排常駐模式下對齊 Explorer 邏輯不因 Esc 意外收起
    document.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Escape' && uiState.tabsMenuOpen) {
          e.preventDefault();
          closeTabsMenu();
          return;
        }
        if (!uiState.isOpen || uiState.isDocked || e.key !== 'Escape') return;
        const target = e.target instanceof Element ? e.target : null;
        const drawer = document.getElementById(DRAWER_ID);
        if (drawer && target && drawer.contains(target)) return; // 由 drawer 自身 keydown 處理
        if (
          target &&
          target.closest(
            '.part.editor, .part.panel, .part.sidebar, .quick-input-widget, .context-view, #agy-account-popover'
          )
        ) {
          return;
        }
        e.preventDefault();
        closeDrawer();
      },
      sig
    );

    const syncAllGeometry = () => {
      const provider = getAuxActiveProvider();
      if (provider !== activeProvider) {
        activeProvider = provider;
        if (provider !== 'codex') {
          cancelCodexAutoRestore();
          setFocusedCodexSide('left', { render: false });
        } else {
          dedupeCodexSideTabs('right');
        }
        syncFocusPills();
        scheduleCodexAutoRestore();
        uiState.focusedIndex = -1;
        lastScrolledActiveTabId = '';
        closeTabsMenu();
        renderLeftTabs();
        renderRightTabs();
        if (uiState.isOpen) renderDrawer();
        emitStateChange();
      }
      positionLeftTabsBar();
      positionRightTabsBar();
      scheduleDrawerViewportSync();
    };

    let syncAllGeometryRaf = 0;
    const scheduleSyncAllGeometry = () => {
      if (syncAllGeometryRaf) return;
      syncAllGeometryRaf = requestAnimationFrame(() => {
        syncAllGeometryRaf = 0;
        syncAllGeometry();
      });
    };
    onCleanup(() => {
      if (syncAllGeometryRaf) {
        cancelAnimationFrame(syncAllGeometryRaf);
        syncAllGeometryRaf = 0;
      }
    });

    // 僅監聽頂部 Header 與側欄寬度變化，同步更新頂部分頁列與左側卡片抽屜視口
    window.addEventListener('resize', scheduleSyncAllGeometry, sig);
    const wb = document.querySelector('.monaco-workbench');
    if (wb) {
      const wbObs = new MutationObserver(scheduleSyncAllGeometry);
      wbObs.observe(wb, { attributes: true, attributeFilter: ['class'] });
      onCleanup(() => wbObs.disconnect());
    }
    const aux = document.querySelector('.part.auxiliarybar');
    const auxHeader = document.querySelector('.part.auxiliarybar > .header-or-footer');
    if (auxHeader) {
      const headerObs = new MutationObserver((records) => {
        const relevant = records.some((r) => {
          const t = r.target instanceof Element ? r.target : null;
          return !t || !t.closest(`#${TABS_ID}`);
        });
        if (relevant) scheduleSyncAllGeometry();
      });
      headerObs.observe(auxHeader, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class', 'style']
      });
      onCleanup(() => headerObs.disconnect());
    }
    if (aux && typeof ResizeObserver === 'function') {
      const resObs = new ResizeObserver(scheduleSyncAllGeometry);
      resObs.observe(aux);
      const auxTitle = aux.querySelector(':scope > .title');
      if (auxTitle) resObs.observe(auxTitle);
      onCleanup(() => resObs.disconnect());
    }
    const editorPart = document.querySelector('.part.editor');
    if (editorPart) {
      if (typeof ResizeObserver === 'function') {
        const editorResize = new ResizeObserver(positionRightTabsBar);
        editorResize.observe(editorPart);
        onCleanup(() => editorResize.disconnect());
      }
      let editorTabSyncRaf = 0;
      const scheduleEditorTabSync = () => {
        if (editorTabSyncRaf) return;
        editorTabSyncRaf = requestAnimationFrame(() => {
          editorTabSyncRaf = 0;
          syncHiddenCodexEditorTabs();
          if (rightLayout.activeRight === 'codex') positionRightTabsBar();
        });
      };
      const isRelevantEditorMutation = (record) => {
        const t = record.target instanceof Element ? record.target : null;
        if (!t) return false;
        if (t.closest('.editor-container')) return false;
        if (record.type === 'attributes') {
          return t.matches('.tab, .editor-group-container, .tabs-container, .title');
        }
        return t.matches('.tabs-container, .editor-group-container, .title, .part.editor, .split-view-container, .split-view-view') ||
          !!t.closest('.title');
      };
      const editorTabObs = new MutationObserver((records) => {
        if (records.some(isRelevantEditorMutation)) scheduleEditorTabSync();
      });
      editorTabObs.observe(editorPart, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'data-resource-name', 'aria-label'] });
      onCleanup(() => {
        if (editorTabSyncRaf) {
          cancelAnimationFrame(editorTabSyncRaf);
          editorTabSyncRaf = 0;
        }
        editorTabObs.disconnect();
      });
      syncHiddenCodexEditorTabs();
    }

    if (!attachLayoutBridgeObserver()) {
      let tries = 0;
      const layoutPoll = setInterval(() => {
        tries += 1;
        if (attachLayoutBridgeObserver() || tries >= 80) clearInterval(layoutPoll);
      }, 250);
      onCleanup(() => clearInterval(layoutPoll));
    }

    if (!attachBridgeObserver()) {
      let tries = 0;
      const bridgePoll = setInterval(() => {
        tries += 1;
        if (attachBridgeObserver() || tries >= 80) {
          clearInterval(bridgePoll);
        }
      }, 250);
      onCleanup(() => clearInterval(bridgePoll));
    }

    window.__agyProjectConversationsCleanup = () => {
      cancelCodexAutoRestore();
      cancelRightCodexAutoRestore();
      if (relativeTimeTimer) {
        clearInterval(relativeTimeTimer);
        relativeTimeTimer = null;
      }
      if (toastTimer) {
        clearTimeout(toastTimer);
        toastTimer = null;
      }
      if (leftTabsRaf) {
        cancelAnimationFrame(leftTabsRaf);
        leftTabsRaf = 0;
      }
      if (rightTabsRaf) {
        cancelAnimationFrame(rightTabsRaf);
        rightTabsRaf = 0;
      }
      if (viewportRaf) {
        cancelAnimationFrame(viewportRaf);
        viewportRaf = 0;
      }
      while (cleanupCallbacks.length > 0) {
        const fn = cleanupCallbacks.pop();
        try {
          fn();
        } catch (_) {}
      }
      for (const id of [VIEWPORT_ID, STYLE_ID, DRAWER_ID, BACKDROP_ID, DOCK_HEADER_ID, TABS_ID, RIGHT_TABS_ID, TABS_MENU_ID, TOAST_ID]) {
        const node = document.getElementById(id);
        if (node) node.remove();
      }
      const wbEl = document.querySelector('.monaco-workbench');
      if (wbEl) {
        wbEl.classList.remove('agy-pc-tabs-visible', 'agy-pc-docked');
        wbEl.style.removeProperty('--agy-pc-dock-width');
        wbEl.style.removeProperty('--agy-pc-aux-width');
      }
      document.querySelectorAll('.part.editor .editor-group-container.agy-pc-right-codex-active')
        .forEach(group => group.classList.remove('agy-pc-right-codex-active'));
      window.__agyProjectConversationsInstalled = false;
      delete window.__agyProjectConversationsCleanup;
    };

    window.__agyProjectConversations = {
      toggle: toggleDrawer,
      open: openDrawer,
      close: closeDrawer,
      getState: () => ({
        isOpen: uiState.isOpen,
        isDocked: uiState.isDocked,
        provider: activeProvider,
        runningCount: activeProvider === 'gemini' ? uiState.data.projectConversations.filter(
          (c) => c.isRunning && !c.archived
        ).length : 0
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
