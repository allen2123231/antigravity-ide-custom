(function () {
  if (window.__agyLeftWorkflowRailInstalled) return;
  window.__agyLeftWorkflowRailInstalled = true;

  const STYLE_ID = 'agy-left-workflow-rail-style';
  const RAIL_ID = 'agy-left-workflow-rail';

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      #${RAIL_ID} {
        --agy-rail-bg: var(--vscode-activityBar-background, #393D49);
        --agy-rail-fg: var(--vscode-activityBar-foreground, #F2F5FA);
        --agy-rail-fg-muted: var(--vscode-activityBar-inactiveForeground, #8A93A6);
        --agy-rail-divider: rgba(255, 255, 255, 0.10);
        --agy-rail-hover: rgba(255, 255, 255, 0.06);
        --agy-rail-active-bg: linear-gradient(180deg, rgba(255, 255, 255, 0.095) 0%, rgba(255, 255, 255, 0.05) 100%);
        --agy-rail-active-border: rgba(255, 255, 255, 0.11);
        --agy-rail-active-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.13), 0 2px 6px rgba(0, 0, 0, 0.15);
        --agy-rail-accent: #8BB5C5;
        --agy-rail-badge-fg: #242933;
        --agy-rail-tip-bg: rgba(46, 52, 64, 0.94);
        --agy-rail-tip-border: rgba(255, 255, 255, 0.12);
        --agy-rail-tip-shadow: 0 6px 18px rgba(0, 0, 0, 0.35);
        --agy-rail-tip-fg: #F2F5FA;
        --agy-rail-layout-on-fg: #DCE3EE;
        position: fixed;
        left: 0;
        top: 35px;
        bottom: 22px;
        width: 48px;
        background: var(--agy-rail-bg);
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        align-items: center;
        padding: 4px 0 6px 0;
        box-sizing: border-box;
        z-index: 2500;
        user-select: none;
        transition: width 160ms ease, box-shadow 160ms ease;
        border-right: none;
      }

      body.vscode-light #${RAIL_ID},
      body:has(.monaco-workbench.vs) #${RAIL_ID} {
        --agy-rail-bg: var(--vscode-activityBar-background, #EFEBD4);
        --agy-rail-fg: var(--vscode-activityBar-foreground, #2D353B);
        --agy-rail-fg-muted: var(--vscode-activityBar-inactiveForeground, #879686);
        --agy-rail-divider: rgba(92, 106, 114, 0.14);
        --agy-rail-hover: rgba(92, 106, 114, 0.08);
        --agy-rail-active-bg: linear-gradient(180deg, rgba(255, 255, 255, 0.72) 0%, rgba(255, 255, 255, 0.42) 100%);
        --agy-rail-active-border: rgba(92, 106, 114, 0.16);
        --agy-rail-active-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.8), 0 2px 6px rgba(60, 71, 77, 0.10);
        --agy-rail-accent: #3A94C5;
        --agy-rail-badge-fg: #FFFFFF;
        --agy-rail-tip-bg: rgba(253, 246, 227, 0.96);
        --agy-rail-tip-border: rgba(92, 106, 114, 0.16);
        --agy-rail-tip-shadow: 0 6px 18px rgba(60, 71, 77, 0.16);
        --agy-rail-tip-fg: #2D353B;
        --agy-rail-layout-on-fg: #2D353B;
      }

      #${RAIL_ID} .agy-rail-top-stack,
      #${RAIL_ID} .agy-rail-group {
        display: flex;
        flex-direction: column;
        align-items: center;
        width: 100%;
      }

      #${RAIL_ID} .agy-rail-divider {
        width: 16px;
        height: 1px;
        background: var(--agy-rail-divider);
        margin: 4px 0;
        flex-shrink: 0;
      }

      #${RAIL_ID} .agy-rail-btn {
        position: relative;
        width: 32px;
        height: 32px;
        margin: 6px auto;
        padding: 0;
        border-radius: 9px;
        border: 1px solid transparent;
        background: transparent;
        color: var(--agy-rail-fg-muted);
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        box-sizing: border-box;
        outline: none;
        transition: background 160ms ease, border-color 160ms ease, box-shadow 160ms ease, color 160ms ease, opacity 140ms ease;
      }

      #${RAIL_ID} .agy-rail-btn .codicon {
        font-size: 19px !important;
        width: 30px;
        height: 30px;
        line-height: 30px !important;
        display: flex;
        align-items: center;
        justify-content: center;
        pointer-events: none;
      }

      #${RAIL_ID} .agy-rail-btn .uri-icon {
        width: 19px;
        height: 19px;
        display: inline-block;
        -webkit-mask-position: center;
        -webkit-mask-repeat: no-repeat;
        -webkit-mask-size: 19px;
        background-color: currentColor;
        pointer-events: none;
      }

      #${RAIL_ID} .agy-rail-badge {
        position: absolute;
        top: -5px;
        right: -5px;
        min-width: 16px;
        height: 16px;
        line-height: 13px;
        padding: 0 4px;
        font-size: 10px;
        font-weight: 700;
        font-family: system-ui, -apple-system, 'Segoe UI', sans-serif;
        border-radius: 999px;
        background: var(--agy-rail-accent);
        color: var(--agy-rail-badge-fg);
        border: 1.5px solid var(--agy-rail-bg);
        box-shadow: 0 2px 5px rgba(0, 0, 0, 0.30);
        box-sizing: border-box;
        text-align: center;
        pointer-events: none;
        display: none;
      }

      #${RAIL_ID} .agy-rail-badge.is-visible {
        display: block;
      }

      #${RAIL_ID} .agy-rail-btn:hover:not(.is-active) {
        background: var(--agy-rail-hover);
        color: var(--agy-rail-fg);
      }

      #${RAIL_ID} .agy-rail-btn[data-agy-id="ai-toggle"],
      #${RAIL_ID} .agy-rail-btn[data-agy-id="terminal-toggle"],
      #${RAIL_ID} .agy-rail-btn[data-agy-id="right-sidebar-toggle"] {
        opacity: 0.72;
      }

      #${RAIL_ID} .agy-rail-btn[data-agy-id="ai-toggle"]:hover,
      #${RAIL_ID} .agy-rail-btn[data-agy-id="terminal-toggle"]:hover,
      #${RAIL_ID} .agy-rail-btn[data-agy-id="right-sidebar-toggle"]:hover {
        opacity: 1;
      }

      #${RAIL_ID} .agy-rail-btn.is-layout-on {
        opacity: 1 !important;
        color: var(--agy-rail-layout-on-fg);
        background: transparent;
        border-color: transparent;
        box-shadow: none;
      }

      #${RAIL_ID} .agy-rail-btn.is-layout-on::after {
        content: '';
        position: absolute;
        bottom: 2px;
        left: 50%;
        transform: translateX(-50%);
        width: 10px;
        height: 2px;
        border-radius: 999px;
        background: var(--agy-rail-accent);
        opacity: 0.9;
        pointer-events: none;
      }

      #${RAIL_ID} .agy-rail-btn.is-layout-on:hover {
        background: var(--agy-rail-hover);
      }

      #${RAIL_ID} .agy-rail-btn.is-active {
        background: var(--agy-rail-active-bg);
        border: 1px solid var(--agy-rail-active-border);
        box-shadow: var(--agy-rail-active-shadow);
        color: var(--agy-rail-fg);
      }

      #${RAIL_ID} .agy-rail-btn:focus-visible {
        border-color: rgba(139, 181, 197, 0.65);
      }

      @media (max-height: 760px) {
        #${RAIL_ID} .agy-rail-btn {
          margin: 3.5px auto;
        }
      }

      #${RAIL_ID} .agy-rail-tooltip {
        position: absolute;
        left: 44px;
        top: 50%;
        transform: translateY(-50%) translateX(-4px);
        padding: 5px 10px;
        border-radius: 8px;
        background: var(--agy-rail-tip-bg);
        border: 1px solid var(--agy-rail-tip-border);
        box-shadow: var(--agy-rail-tip-shadow);
        backdrop-filter: blur(10px);
        color: var(--agy-rail-tip-fg);
        font-size: 12px;
        font-family: system-ui, -apple-system, 'Segoe UI', sans-serif;
        font-weight: 500;
        white-space: nowrap;
        pointer-events: none;
        opacity: 0;
        transition: opacity 120ms ease, transform 120ms ease;
        z-index: 2600;
      }

      #${RAIL_ID} .agy-rail-btn:hover .agy-rail-tooltip,
      #${RAIL_ID} .agy-rail-btn:focus-visible .agy-rail-tooltip {
        opacity: 1;
        transform: translateY(-50%) translateX(0);
      }

      #${RAIL_ID} .agy-rail-btn.is-open .agy-rail-tooltip {
        opacity: 0 !important;
        pointer-events: none !important;
      }

      #${RAIL_ID} .agy-rail-avatar {
        position: relative;
        width: 24px;
        height: 24px;
        border-radius: 999px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 11px;
        font-weight: 700;
        font-family: system-ui, -apple-system, 'Segoe UI', sans-serif;
        color: #1F242D;
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.34), 0 2px 6px rgba(0, 0, 0, 0.25);
        pointer-events: none;
        transition: transform 140ms ease;
      }

      #${RAIL_ID} .agy-rail-btn:hover .agy-rail-avatar {
        transform: scale(1.06);
      }

      #${RAIL_ID} .agy-rail-avatar-dot {
        position: absolute;
        right: -2px;
        bottom: -2px;
        width: 8px;
        height: 8px;
        border-radius: 999px;
        border: 1.5px solid var(--agy-rail-bg);
        background: #8A93A6;
        box-sizing: border-box;
      }

      #${RAIL_ID} .agy-rail-btn > .agy-rail-avatar-dot {
        right: 4px;
        bottom: 4px;
      }

      #${RAIL_ID} .agy-rail-avatar-dot.is-online {
        background: #A3BE8C;
      }

      #${RAIL_ID} .agy-rail-avatar-dot.is-offline {
        background: #6C7A96;
      }

      #${RAIL_ID} .agy-rail-avatar-dot.is-switching {
        background: #8BB5C5;
        animation: agyRailDotPulse 1.3s ease-in-out infinite;
      }

      @keyframes agyRailDotPulse {
        0%, 100% { opacity: 1; transform: scale(1); }
        50% { opacity: 0.45; transform: scale(0.8); }
      }

      .monaco-workbench .part.editor .editor-group-container > .title .tabs-and-actions-container > .monaco-scrollable-element.agy-ed-tabs-fade-left {
        -webkit-mask-image: linear-gradient(90deg, transparent 0px, #000 28px, #000 100%);
        mask-image: linear-gradient(90deg, transparent 0px, #000 28px, #000 100%);
      }

      .monaco-workbench .part.editor .editor-group-container > .title .tabs-and-actions-container > .monaco-scrollable-element.agy-ed-tabs-fade-right {
        -webkit-mask-image: linear-gradient(90deg, #000 0px, #000 calc(100% - 28px), transparent 100%);
        mask-image: linear-gradient(90deg, #000 0px, #000 calc(100% - 28px), transparent 100%);
      }

      .monaco-workbench .part.editor .editor-group-container > .title .tabs-and-actions-container > .monaco-scrollable-element.agy-ed-tabs-fade-left.agy-ed-tabs-fade-right {
        -webkit-mask-image: linear-gradient(90deg, transparent 0px, #000 28px, #000 calc(100% - 28px), transparent 100%);
        mask-image: linear-gradient(90deg, transparent 0px, #000 28px, #000 calc(100% - 28px), transparent 100%);
      }

      .monaco-workbench > div[data-agy-wv="editor"]::after {
        content: '';
        position: absolute;
        inset: var(--agy-wv-inset, 2px 6px 4px 0px);
        border-top: var(--agy-wv-bt, 1px solid var(--agy-card-border, rgba(255,255,255,0.08)));
        border-right: var(--agy-wv-br, 1px solid var(--agy-card-border, rgba(255,255,255,0.08)));
        border-bottom: var(--agy-wv-bb, 1px solid var(--agy-card-border, rgba(255,255,255,0.08)));
        border-left: var(--agy-wv-bl, 1px solid var(--agy-seam-border, rgba(255,255,255,0.07)));
        border-radius: var(--agy-wv-radius, 0px 12px 12px 0px);
        pointer-events: none;
        z-index: 60;
      }
    `;
    document.head.appendChild(style);
  }

  function clickTitlebarAction(prefix) {
    const selectors = [
      `.part.titlebar [aria-label^="${prefix}"]`,
      `.part.titlebar [title^="${prefix}"]`
    ];
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el instanceof HTMLElement) {
        el.click();
        return true;
      }
    }
    return false;
  }

  function dispatchKeyOn(target, opts) {
    const el = target instanceof HTMLElement ? target : document.body;
    const ev = new KeyboardEvent('keydown', {
      key: opts.key,
      code: opts.code,
      keyCode: opts.keyCode,
      which: opts.keyCode,
      ctrlKey: !!opts.ctrlKey,
      shiftKey: !!opts.shiftKey,
      altKey: !!opts.altKey,
      bubbles: true,
      cancelable: true
    });
    try {
      Object.defineProperty(ev, 'keyCode', { value: opts.keyCode });
      Object.defineProperty(ev, 'which', { value: opts.keyCode });
    } catch (_) {}
    el.dispatchEvent(ev);
  }

  function findEditorInput() {
    const activeInput = document.querySelector('.part.editor .editor-group-container.active .monaco-editor textarea.inputarea');
    if (activeInput instanceof HTMLElement) return activeInput;
    const anyInput = document.querySelector('.part.editor .monaco-editor textarea.inputarea');
    return anyInput instanceof HTMLElement ? anyInput : null;
  }

  function sendShortcut(opts, sourceBtn) {
    if (sourceBtn instanceof HTMLElement) {
      sourceBtn.blur();
    }
    const wb = document.querySelector('.monaco-workbench');
    if (wb instanceof HTMLElement) {
      if (!wb.hasAttribute('tabindex')) wb.setAttribute('tabindex', '-1');
      wb.focus({ preventScroll: true });
    }
    const target = document.activeElement instanceof HTMLElement ? document.activeElement : document.body;
    dispatchKeyOn(target, opts);
  }

  function ensureAiOpenThen(fn) {
    const wb = document.querySelector('.monaco-workbench');
    if (wb && wb.classList.contains('noauxiliarybar')) {
      clickTitlebarAction('Toggle Agent');
      setTimeout(fn, 120);
    } else {
      fn();
    }
  }

  const MIDDLE_ITEMS = [
    {
      id: 'project-conversations',
      icon: 'codicon-comment-discussion',
      tooltip: '專案對話清單 (Ctrl+Alt+C)',
      onClick: () => {
        if (window.__agyProjectConversations && typeof window.__agyProjectConversations.toggle === 'function') {
          window.__agyProjectConversations.toggle();
        }
      }
    },
    {
      id: 'ai-new',
      icon: 'codicon-edit',
      tooltip: '開新 AI 對話 (Ctrl+Shift+L)',
      onClick: (_e, btn) => {
        ensureAiOpenThen(() => {
          sendShortcut({ key: 'L', code: 'KeyL', keyCode: 76, ctrlKey: true, shiftKey: true }, btn);
        });
      }
    },
    {
      id: 'ai-search',
      icon: 'codicon-history',
      tooltip: '搜尋 AI 對話（Shift：上一則／Alt：下一則）',
      onClick: (e, btn) => {
        ensureAiOpenThen(() => {
          if (e.shiftKey) {
            sendShortcut({ key: 'ArrowUp', code: 'ArrowUp', keyCode: 38, ctrlKey: true, altKey: true, shiftKey: true }, btn);
            return;
          }
          if (e.altKey) {
            sendShortcut({ key: 'ArrowDown', code: 'ArrowDown', keyCode: 40, ctrlKey: true, altKey: true, shiftKey: true }, btn);
            return;
          }
          sendShortcut({ key: 'A', code: 'KeyA', keyCode: 65, ctrlKey: true, shiftKey: true }, btn);
        });
      }
    },
    {
      id: 'ai-send-context',
      icon: 'codicon-mention',
      tooltip: '送交目前上下文給 AI（檔案／選取區／終端機）',
      preserveFocus: true,
      onClick: () => {
        const active = document.activeElement;
        if (active instanceof HTMLElement && active.closest('.part.panel, .terminal')) {
          dispatchKeyOn(active, { key: 'l', code: 'KeyL', keyCode: 76, ctrlKey: true, altKey: true });
          return;
        }
        let target = active instanceof HTMLElement && active.closest('.monaco-editor') ? active : null;
        if (!target) {
          target = findEditorInput();
          if (target) target.focus({ preventScroll: true });
        }
        if (target) {
          dispatchKeyOn(target, { key: 'l', code: 'KeyL', keyCode: 76, ctrlKey: true });
        }
      }
    },
    {
      id: 'quick-open',
      icon: 'codicon-go-to-file',
      tooltip: '快速開檔 (Ctrl+P)',
      onClick: (_e, btn) => {
        if (!clickTitlebarAction('Quick Open')) {
          sendShortcut({ key: 'p', code: 'KeyP', keyCode: 80, ctrlKey: true }, btn);
        }
      }
    },
    {
      id: 'command-palette',
      icon: 'codicon-rocket',
      tooltip: '指令面板 (Ctrl+Shift+P)',
      onClick: (_e, btn) => {
        sendShortcut({ key: 'P', code: 'KeyP', keyCode: 80, ctrlKey: true, shiftKey: true }, btn);
      }
    }
  ];

  const BOTTOM_ITEMS = [
    {
      id: 'ai-toggle',
      icon: 'codicon-layout-sidebar-left-off',
      getIcon: () => 'codicon-layout-sidebar-left-off',
      tooltip: '開關左側面板',
      isLayoutOn: (wb) => !!wb && !wb.classList.contains('noauxiliarybar'),
      onClick: () => {
        clickTitlebarAction('Toggle Agent');
      }
    },
    {
      id: 'terminal-toggle',
      icon: 'codicon-layout-panel-off',
      getIcon: () => 'codicon-layout-panel-off',
      tooltip: '開關下方終端機 (Ctrl+J)',
      isLayoutOn: (wb) => !!wb && !wb.classList.contains('nopanel'),
      onClick: (_e, btn) => {
        if (!clickTitlebarAction('Toggle Panel')) {
          sendShortcut({ key: 'j', code: 'KeyJ', keyCode: 74, ctrlKey: true }, btn);
        }
      }
    },
    {
      id: 'right-sidebar-toggle',
      icon: 'codicon-layout-sidebar-right-off',
      getIcon: () => 'codicon-layout-sidebar-right-off',
      tooltip: '開關右側檔案欄 (Ctrl+B)',
      isLayoutOn: (wb) => !!wb && !wb.classList.contains('nosidebar'),
      onClick: (_e, btn) => {
        if (!clickTitlebarAction('Toggle Primary Side Bar')) {
          sendShortcut({ key: 'b', code: 'KeyB', keyCode: 66, ctrlKey: true }, btn);
        }
      }
    },
    { divider: true },
    {
      id: 'account-switcher',
      icon: 'codicon-account',
      tooltip: '切換 Google 帳號 (Ctrl+Alt+A)',
      onClick: (_e, btn) => {
        if (window.__agyAccountSwitcher && typeof window.__agyAccountSwitcher.toggle === 'function') {
          window.__agyAccountSwitcher.toggle(btn);
        }
      }
    },
    {
      id: 'settings',
      icon: 'codicon-settings-gear',
      tooltip: 'Antigravity 設定（Shift+點擊：IDE 設定）',
      onClick: (e, btn) => {
        if (e.shiftKey) {
          const manageBtn = document.querySelector('.part.activitybar [aria-label^="Manage"]');
          if (manageBtn instanceof HTMLElement) {
            manageBtn.click();
            return;
          }
          sendShortcut({ key: ',', code: 'Comma', keyCode: 188, ctrlKey: true }, btn);
          return;
        }
        sendShortcut({ key: '<', code: 'Comma', keyCode: 188, ctrlKey: true, shiftKey: true }, btn);
      }
    }
  ];

  function createButton(item, registry) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'agy-rail-btn';
    btn.setAttribute('data-agy-id', item.id);
    btn.setAttribute('aria-label', item.tooltip);

    const icon = document.createElement('span');
    icon.className = `codicon ${item.icon}`;
    btn.appendChild(icon);

    const badge = document.createElement('span');
    badge.className = 'agy-rail-badge';
    btn.appendChild(badge);

    const tip = document.createElement('span');
    tip.className = 'agy-rail-tooltip';
    tip.textContent = item.tooltip;
    btn.appendChild(tip);

    if (item.preserveFocus) {
      btn.addEventListener('mousedown', (e) => e.preventDefault());
    }

    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      item.onClick(e, btn);
    });

    registry.push({ item, btn, icon, badge });
    return btn;
  }

  function appendItems(container, items, registry) {
    for (const item of items) {
      if (item.divider) {
        const div = document.createElement('div');
        div.className = 'agy-rail-divider';
        container.appendChild(div);
      } else {
        container.appendChild(createButton(item, registry));
      }
    }
  }

  function readNativeAuxTabs() {
    const items = document.querySelectorAll('.monaco-workbench .part.auxiliarybar > .header-or-footer .composite-bar .actions-container > .action-item');
    const result = [];
    for (const item of items) {
      if (!(item instanceof HTMLElement)) continue;
      if (item.classList.contains('more') || item.style.display === 'none') continue;
      const labelEl = item.querySelector('.action-label');
      if (!(labelEl instanceof HTMLElement)) continue;
      const label = labelEl.getAttribute('aria-label') || item.getAttribute('aria-label') || '';
      if (!label || label.startsWith('More') || label.startsWith('Additional Views')) continue;
      const cleanName = label.replace(/\s*\([^)]*\)\s*$/, '').trim() || label;
      if (labelEl.getAttribute('data-agy-label') !== cleanName) {
        labelEl.setAttribute('data-agy-label', cleanName);
      }

      const codicons = [...labelEl.classList].filter(c => c === 'codicon' || c.startsWith('codicon-'));
      const isUriIcon = labelEl.classList.contains('uri-icon');
      const rawStyle = labelEl.getAttribute('style') || '';
      const badgeEl = item.querySelector('.badge');
      const badgeTextEl = item.querySelector('.badge .badge-content');
      const badgeVisible = badgeEl instanceof HTMLElement && badgeEl.style.display !== 'none' && badgeTextEl && (badgeTextEl.textContent || '').trim().length > 0;
      const badgeText = badgeVisible ? (badgeTextEl.textContent || '').trim() : '';

      result.push({
        nativeItem: item,
        nativeLabel: labelEl,
        label,
        codicons,
        isUriIcon,
        rawStyle,
        checked: item.classList.contains('checked'),
        badgeText
      });
    }
    return result;
  }

  function mountRail() {
    if (document.getElementById(RAIL_ID)) return;
    const wb = document.querySelector('.monaco-workbench');
    if (!wb) return;

    injectStyle();

    const rail = document.createElement('nav');
    rail.id = RAIL_ID;
    rail.setAttribute('aria-label', '左側工作流快捷欄');

    const registry = [];

    const topStack = document.createElement('div');
    topStack.className = 'agy-rail-top-stack';

    const panelGroup = document.createElement('div');
    panelGroup.className = 'agy-rail-group';
    const panelDivider = document.createElement('div');
    panelDivider.className = 'agy-rail-divider';

    const middleGroup = document.createElement('div');
    middleGroup.className = 'agy-rail-group';
    appendItems(middleGroup, MIDDLE_ITEMS, registry);

    topStack.appendChild(panelGroup);
    topStack.appendChild(panelDivider);
    topStack.appendChild(middleGroup);

    const bottomGroup = document.createElement('div');
    bottomGroup.className = 'agy-rail-group';
    appendItems(bottomGroup, BOTTOM_ITEMS, registry);

    rail.appendChild(topStack);
    rail.appendChild(bottomGroup);
    document.body.appendChild(rail);

    let lastPanelSig = '';
    let dynamicEntries = [];

    function syncAuxPanelButtons(workbench) {
      const tabs = readNativeAuxTabs();
      const hasTabs = tabs.length > 0;
      panelGroup.style.display = hasTabs ? 'flex' : 'none';
      panelDivider.style.display = hasTabs ? 'block' : 'none';

      const sig = tabs.map(t => `${t.label}|${t.codicons.join('.')}|${t.isUriIcon}`).join('||');
      if (sig !== lastPanelSig) {
        lastPanelSig = sig;
        panelGroup.textContent = '';
        dynamicEntries = [];

        tabs.forEach((tab, idx) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'agy-rail-btn';
          btn.setAttribute('aria-label', tab.label);

          const icon = document.createElement('span');
          if (tab.isUriIcon) {
            icon.className = 'uri-icon';
            if (tab.rawStyle) icon.setAttribute('style', tab.rawStyle);
            icon.style.color = 'inherit';
          } else {
            icon.className = tab.codicons.length ? tab.codicons.join(' ') : 'codicon codicon-robot';
          }
          btn.appendChild(icon);

          const badge = document.createElement('span');
          badge.className = 'agy-rail-badge';
          btn.appendChild(badge);

          const tip = document.createElement('span');
          tip.className = 'agy-rail-tooltip';
          tip.textContent = tab.label;
          btn.appendChild(tip);

          btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const currentTabs = readNativeAuxTabs();
            const current = currentTabs[idx] || currentTabs.find(x => x.label === tab.label);
            const curWb = document.querySelector('.monaco-workbench');
            const isHidden = !!curWb && curWb.classList.contains('noauxiliarybar');

            if (isHidden) {
              clickTitlebarAction('Toggle Agent');
              setTimeout(() => {
                const refreshed = readNativeAuxTabs()[idx] || readNativeAuxTabs().find(x => x.label === tab.label);
                if (refreshed && !refreshed.nativeItem.classList.contains('checked')) {
                  refreshed.nativeLabel.click();
                }
              }, 60);
              return;
            }

            if (current && current.nativeItem.classList.contains('checked')) {
              clickTitlebarAction('Toggle Agent');
            } else if (current) {
              current.nativeLabel.click();
            }
          });

          panelGroup.appendChild(btn);
          dynamicEntries.push({ btn, badge });
        });
      }

      const aiOpen = !workbench.classList.contains('noauxiliarybar');
      tabs.forEach((tab, idx) => {
        const entry = dynamicEntries[idx];
        if (!entry) return;
        entry.btn.classList.toggle('is-active', aiOpen && tab.checked);
        if (tab.badgeText) {
          entry.badge.textContent = tab.badgeText;
          entry.badge.classList.add('is-visible');
        } else {
          entry.badge.textContent = '';
          entry.badge.classList.remove('is-visible');
        }
      });
    }

    let rafId = 0;
    function syncState() {
      rafId = 0;
      const workbench = document.querySelector('.monaco-workbench');
      if (!workbench) return;

      const titlebar = document.querySelector('.monaco-workbench .part.titlebar');
      const statusbar = document.querySelector('.monaco-workbench .part.statusbar');
      const topPx = titlebar ? Math.round(titlebar.getBoundingClientRect().height) : 35;
      const bottomPx = statusbar && statusbar.offsetParent !== null
        ? Math.round(statusbar.getBoundingClientRect().height)
        : 0;
      rail.style.top = `${topPx}px`;
      rail.style.bottom = `${bottomPx}px`;

      syncAuxPanelButtons(workbench);

      for (const entry of registry) {
        if (typeof entry.item.getIcon === 'function') {
          const nextIcon = entry.item.getIcon(workbench);
          entry.icon.className = `codicon ${nextIcon}`;
        }
        if (typeof entry.item.isActive === 'function') {
          entry.btn.classList.toggle('is-active', !!entry.item.isActive(workbench));
        }
        if (typeof entry.item.isLayoutOn === 'function') {
          entry.btn.classList.toggle('is-layout-on', !!entry.item.isLayoutOn(workbench));
        }
      }
    }

    function scheduleSync() {
      if (rafId) return;
      rafId = requestAnimationFrame(syncState);
    }

    const wbObserver = new MutationObserver(scheduleSync);
    wbObserver.observe(wb, { attributes: true, attributeFilter: ['class'] });

    const auxEl = document.querySelector('.monaco-workbench .part.auxiliarybar');
    if (auxEl) {
      const auxObserver = new MutationObserver(scheduleSync);
      auxObserver.observe(auxEl, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class', 'style', 'aria-label']
      });
    }

    window.addEventListener('resize', scheduleSync);

    function syncAccountButton() {
      const entry = registry.find((r) => r.item.id === 'account-switcher');
      if (!entry) return;
      const { btn } = entry;
      const tip = btn.querySelector('.agy-rail-tooltip');
      const switcher = window.__agyAccountSwitcher;
      if (!switcher || typeof switcher.getState !== 'function') return;

      const state = switcher.getState();
      const open = !!state.isOpen;
      btn.classList.toggle('is-open', open);
      btn.classList.toggle('is-active', open);

      btn.querySelectorAll('.codicon, .agy-rail-avatar, .agy-rail-avatar-dot').forEach((el) => el.remove());

      if (state.liveEmail || state.activeAccount) {
        const name = (state.activeAccount && state.activeAccount.name) || state.liveEmail;
        const color = (state.activeAccount && state.activeAccount.color) || '#88C0D0';
        const initial = ((name || state.liveEmail || 'G').trim().charAt(0) || 'G').toUpperCase();

        const avatar = document.createElement('span');
        avatar.className = 'agy-rail-avatar';
        avatar.style.background = color;
        avatar.textContent = initial;

        const dot = document.createElement('span');
        dot.className = 'agy-rail-avatar-dot ' + (state.isSwitching ? 'is-switching' : 'is-online');
        avatar.appendChild(dot);

        btn.insertBefore(avatar, tip || null);
        const label = `${name} (${state.liveEmail}) · 切換帳號 (Ctrl+Alt+A)`;
        btn.setAttribute('aria-label', label);
        if (tip) tip.textContent = label;
      } else {
        const icon = document.createElement('span');
        icon.className = 'codicon codicon-account';
        const dot = document.createElement('span');
        dot.className = 'agy-rail-avatar-dot ' + (state.isSwitching ? 'is-switching' : 'is-offline');
        btn.insertBefore(icon, tip || null);
        btn.appendChild(dot);
        const label = '未登入 Google · 點擊管理或登入帳號 (Ctrl+Alt+A)';
        btn.setAttribute('aria-label', label);
        if (tip) tip.textContent = label;
      }
    }

    window.addEventListener('agy-account-state-change', syncAccountButton);
    window.addEventListener('agy-account-popover-change', syncAccountButton);
    syncAccountButton();

    function syncProjectConversationsButton() {
      const entry = registry.find((r) => r.item.id === 'project-conversations');
      if (!entry) return;
      const pc = window.__agyProjectConversations;
      if (!pc || typeof pc.getState !== 'function') return;
      const st = pc.getState();
      const open = !!st.isOpen;
      entry.btn.classList.toggle('is-open', open);
      entry.btn.classList.toggle('is-active', open);
      if (entry.badge) {
        const count = Number(st.runningCount) || 0;
        if (count > 0) {
          entry.badge.textContent = String(count);
          entry.badge.classList.add('is-visible');
        } else {
          entry.badge.textContent = '';
          entry.badge.classList.remove('is-visible');
        }
      }
    }

    window.addEventListener('agy-pc-state-change', syncProjectConversationsButton);
    window.addEventListener('agy-pc-drawer-change', syncProjectConversationsButton);
    syncProjectConversationsButton();
    syncState();

    // 編輯器分頁列水平溢位漸層淡出偵測
    let edFadeRaf = 0;
    function updateEditorTabsFade() {
      edFadeRaf = 0;
      const scrollables = document.querySelectorAll(
        '.part.editor .editor-group-container > .title .tabs-and-actions-container > .monaco-scrollable-element'
      );
      for (const sc of scrollables) {
        if (!(sc instanceof HTMLElement)) continue;
        const inner = sc.querySelector('.tabs-container');
        if (!(inner instanceof HTMLElement)) continue;
        const maxScroll = Math.max(0, inner.scrollWidth - inner.clientWidth);
        const hasOverflow = maxScroll > 2;
        sc.classList.toggle('agy-ed-tabs-fade-left', hasOverflow && inner.scrollLeft > 2);
        sc.classList.toggle('agy-ed-tabs-fade-right', hasOverflow && inner.scrollLeft < maxScroll - 2);
      }
    }

    function scheduleEditorTabsFade() {
      if (edFadeRaf) return;
      edFadeRaf = requestAnimationFrame(updateEditorTabsFade);
    }

    const editorPartEl = document.querySelector('.monaco-workbench .part.editor');
    if (editorPartEl) {
      editorPartEl.addEventListener('scroll', scheduleEditorTabsFade, true);
      const edObs = new MutationObserver(scheduleEditorTabsFade);
      edObs.observe(editorPartEl, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class'] });
      if (typeof ResizeObserver === 'function') {
        const edResizeObs = new ResizeObserver(scheduleEditorTabsFade);
        edResizeObs.observe(editorPartEl);
      }
    }
    const wbEl = document.querySelector('.monaco-workbench');
    let wvSyncRaf = 0;
    const observedOverlays = new WeakSet();

    function syncWebviewOverlayFrames() {
      wvSyncRaf = 0;
      if (!wbEl) return;

      const auxComp = document.querySelector('.monaco-workbench .part.auxiliarybar > .content > .composite');
      const compRect = auxComp && !wbEl.classList.contains('noauxiliarybar') ? auxComp.getBoundingClientRect() : null;
      const edContainers = Array.from(
        document.querySelectorAll('.monaco-workbench .part.editor .editor-group-container > .editor-container')
      ).map((el) => ({ el, rect: el.getBoundingClientRect() })).filter((x) => x.rect.width > 20 && x.rect.height > 20);

      for (const child of wbEl.children) {
        if (!(child instanceof HTMLElement) || child.tagName !== 'DIV') continue;
        const iframe = child.querySelector(':scope > iframe.webview');
        if (!iframe) continue;

        if (!observedOverlays.has(child)) {
          observedOverlays.add(child);
          const ovObs = new MutationObserver(scheduleWebviewSync);
          ovObs.observe(child, { attributes: true, attributeFilter: ['style'] });
        }

        const oCs = getComputedStyle(child);
        if (oCs.display === 'none' || oCs.visibility === 'hidden') continue;
        const oRect = child.getBoundingClientRect();
        if (oRect.width <= 40 || oRect.height <= 40) continue;

        const cx = oRect.left + oRect.width / 2;
        const cy = oRect.top + oRect.height / 2;

        if (compRect && compRect.width > 20 && cx >= compRect.left && cx <= compRect.right && cy >= compRect.top && cy <= compRect.bottom) {
          if (child.getAttribute('data-agy-wv') !== 'aux') {
            child.setAttribute('data-agy-wv', 'aux');
          }
          const insetTop = Math.max(0, +(compRect.top + 1 - oRect.top).toFixed(1));
          const insetRight = Math.max(0, +(oRect.right - compRect.right).toFixed(1));
          const insetBottom = Math.max(0, +(oRect.bottom - (compRect.bottom - 1)).toFixed(1));
          const insetLeft = Math.max(0, +(compRect.left + 1 - oRect.left).toFixed(1));
          const clipPath = `inset(${insetTop}px ${insetRight}px ${insetBottom}px ${insetLeft}px round 11px 0px 0px 11px)`;
          if (child.getAttribute('data-agy-clip') !== clipPath || child.style.clipPath !== clipPath) {
            child.style.setProperty('clip-path', clipPath, 'important');
            child.setAttribute('data-agy-clip', clipPath);
          }
          continue;
        }

        const matchedEd = edContainers.find(
          (ed) => cx >= ed.rect.left && cx <= ed.rect.right && cy >= ed.rect.top && cy <= ed.rect.bottom
        );
        if (matchedEd) {
          const edClip = getComputedStyle(matchedEd.el).clipPath;
          if (edClip && edClip.startsWith('inset(')) {
            if (child.getAttribute('data-agy-wv') !== 'editor') {
              child.setAttribute('data-agy-wv', 'editor');
            }
            if (child.getAttribute('data-agy-clip') !== edClip || child.style.clipPath !== edClip) {
              child.style.setProperty('clip-path', edClip, 'important');
              child.setAttribute('data-agy-clip', edClip);
            }
            const afterCs = getComputedStyle(matchedEd.el, '::after');
            const insetVal = `${afterCs.top} ${afterCs.right} ${afterCs.bottom} ${afterCs.left}`;
            const sig = [insetVal, afterCs.borderRadius, afterCs.borderTop, afterCs.borderRight, afterCs.borderBottom, afterCs.borderLeft].join('|');
            if (child.getAttribute('data-agy-frame-sig') !== sig) {
              child.style.setProperty('--agy-wv-inset', insetVal);
              child.style.setProperty('--agy-wv-radius', afterCs.borderRadius);
              child.style.setProperty('--agy-wv-bt', afterCs.borderTop);
              child.style.setProperty('--agy-wv-br', afterCs.borderRight);
              child.style.setProperty('--agy-wv-bb', afterCs.borderBottom);
              child.style.setProperty('--agy-wv-bl', afterCs.borderLeft);
              child.setAttribute('data-agy-frame-sig', sig);
            }
          }
        }
      }
    }

    function scheduleWebviewSync() {
      if (wvSyncRaf) return;
      wvSyncRaf = requestAnimationFrame(syncWebviewOverlayFrames);
    }

    if (wbEl) {
      const wvChildObs = new MutationObserver(scheduleWebviewSync);
      wvChildObs.observe(wbEl, { childList: true });
      const wvClassObs = new MutationObserver(scheduleWebviewSync);
      wvClassObs.observe(wbEl, { attributes: true, attributeFilter: ['class'] });
    }
    if (editorPartEl && typeof ResizeObserver === 'function') {
      const wvEdResObs = new ResizeObserver(scheduleWebviewSync);
      wvEdResObs.observe(editorPartEl);
    }
    window.addEventListener('resize', scheduleWebviewSync);
    scheduleWebviewSync();
  }

  let attempts = 0;
  const bootTimer = setInterval(() => {
    attempts += 1;
    if (document.querySelector('.monaco-workbench')) {
      clearInterval(bootTimer);
      mountRail();
    } else if (attempts >= 60) {
      clearInterval(bootTimer);
    }
  }, 150);
})();
