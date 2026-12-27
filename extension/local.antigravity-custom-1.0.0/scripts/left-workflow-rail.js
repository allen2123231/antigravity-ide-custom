(function () {
  if (window.__agyLeftWorkflowRailInstalled) return;
  window.__agyLeftWorkflowRailInstalled = true;

  const STYLE_ID = 'agy-left-workflow-rail-style';
  const RAIL_ID = 'agy-left-workflow-rail';

  function svgMask(size, path) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}"><path d="${path}"/></svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  }

  const AGENT_MASK = svgMask(180, 'M144.248 149.062c7.5 5.626 18.75 1.876 8.437-8.437-30.937-30-24.375-112.5-62.812-112.5-38.438 0-31.875 82.5-62.813 112.5-11.25 11.25.938 14.063 8.438 8.437 29.062-19.687 27.187-54.375 54.375-54.375 27.187 0 25.312 34.688 54.375 54.375Z');
  const CODEX_MASK = svgMask(24, 'M13.798 23.976a5.7 5.7 0 0 1-2.26-.456 6.1 6.1 0 0 1-1.903-1.27 5.7 5.7 0 0 1-1.88.311 5.75 5.75 0 0 1-2.95-.79 6.2 6.2 0 0 1-2.188-2.159q-.81-1.366-.809-3.045 0-.695.19-1.51a6.4 6.4 0 0 1-1.475-2.038A5.95 5.95 0 0 1 0 10.573Q0 9.278.547 8.08q.547-1.2 1.523-2.062a5.5 5.5 0 0 1 2.307-1.223A5.7 5.7 0 0 1 5.472 2.35 6.1 6.1 0 0 1 7.565.623 5.8 5.8 0 0 1 10.206 0q1.19 0 2.26.456a6.1 6.1 0 0 1 1.903 1.27 5.7 5.7 0 0 1 1.88-.311q1.594 0 2.95.79a6 6 0 0 1 2.165 2.159q.832 1.366.832 3.045 0 .695-.19 1.51a6.3 6.3 0 0 1 1.475 2.062q.523 1.15.523 2.422a5.9 5.9 0 0 1-.547 2.493q-.547 1.2-1.546 2.086a5.4 5.4 0 0 1-2.284 1.199 5.56 5.56 0 0 1-1.118 2.445 5.9 5.9 0 0 1-2.07 1.727 5.8 5.8 0 0 1-2.64.623m-5.876-2.997q1.19 0 2.07-.504l4.472-2.589a.53.53 0 0 0 .238-.455v-2.062L8.945 18.7a.96.96 0 0 1-1.047 0l-4.496-2.613a.7.7 0 0 1-.024.168v.287q0 1.224.571 2.254a4.24 4.24 0 0 0 1.642 1.583q1.047.6 2.331.599m.238-3.908a.6.6 0 0 0 .262.072q.118 0 .238-.072l1.784-1.031-5.734-3.357q-.522-.312-.523-.935V6.545a4.3 4.3 0 0 0-1.903 1.63 4.25 4.25 0 0 0-.714 2.398q0 1.176.595 2.254.594 1.08 1.546 1.63zm5.638 5.323q1.26 0 2.284-.576a4.3 4.3 0 0 0 1.618-1.582q.595-1.008.595-2.254v-5.179a.47.47 0 0 0-.238-.431l-1.808-1.055v6.689q0 .624-.524.935l-4.496 2.613a4.3 4.3 0 0 0 2.57.84m.904-8.776v-3.26l-2.688-1.535-2.712 1.535v3.26l2.712 1.535zM7.756 5.97q0-.623.523-.935l4.496-2.613a4.3 4.3 0 0 0-2.569-.84q-1.26 0-2.284.576A4.3 4.3 0 0 0 6.304 3.74q-.57 1.008-.57 2.254v5.155q0 .287.237.455l1.785 1.055zM19.84 17.43a4.16 4.16 0 0 0 1.88-1.63 4.33 4.33 0 0 0 .713-2.397q0-1.176-.595-2.254-.594-1.08-1.546-1.63l-4.449-2.59q-.143-.096-.261-.072a.46.46 0 0 0-.238.072L13.56 7.936l5.758 3.38a.9.9 0 0 1 .38.384q.143.216.143.528zM15.059 5.25q.524-.335 1.047 0l4.52 2.662V7.48q0-1.15-.57-2.181A4.14 4.14 0 0 0 18.46 3.62q-1.023-.623-2.379-.623-1.19 0-2.07.503L9.54 6.09a.53.53 0 0 0-.238.455v2.062z');

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .antigravity-nudge ul.primary li.agy-nudge-sep {
        width: 1px;
        align-self: stretch;
        margin: 4px 2px;
        background: var(--vscode-widget-border, rgba(255, 255, 255, 0.14));
      }
      .antigravity-nudge ul.primary li .agy-nudge-ai-btn {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 4px 7px;
        white-space: nowrap;
        line-height: 16px;
      }
      .antigravity-nudge .agy-nudge-logo {
        width: 14px;
        height: 14px;
        flex: 0 0 14px;
        display: inline-block;
        background-color: currentColor;
        -webkit-mask-position: center;
        -webkit-mask-repeat: no-repeat;
        -webkit-mask-size: contain;
        mask-position: center;
        mask-repeat: no-repeat;
        mask-size: contain;
        pointer-events: none;
      }
      .antigravity-nudge[data-agy-codex-nudge] .agy-nudge-chat-btn .keybinding {
        display: none;
      }
      .antigravity-nudge[data-agy-codex-nudge] > ul.primary {
        position: relative;
        left: var(--agy-nudge-offset, 0px);
        width: max-content;
      }
      .antigravity-nudge ul.dropdown .agy-nudge-navigation button {
        flex-wrap: wrap;
      }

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
        --agy-rail-dock-bg: rgba(0, 0, 0, 0.18);
        --agy-rail-dock-border: rgba(255, 255, 255, 0.06);
        --agy-rail-dock-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.22);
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
        --agy-rail-dock-bg: rgba(92, 106, 114, 0.08);
        --agy-rail-dock-border: rgba(92, 106, 114, 0.12);
        --agy-rail-dock-shadow: inset 0 1px 2px rgba(60, 71, 77, 0.08);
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

      #${RAIL_ID} .agy-rail-ai-dock {
        position: relative;
        width: 34px;
        padding: 2px;
        margin: 4px auto;
        border: 0;
        border-radius: 11px;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 2px;
        background: var(--agy-rail-dock-bg);
        box-shadow: inset 0 0 0 1px var(--agy-rail-dock-border), var(--agy-rail-dock-shadow);
      }

      #${RAIL_ID} .agy-rail-ai-thumb {
        position: absolute;
        left: 2px;
        top: 2px;
        width: 30px;
        height: 30px;
        border-radius: 9px;
        pointer-events: none;
        z-index: 0;
        box-sizing: border-box;
        background: var(--agy-rail-active-bg);
        border: 1px solid var(--agy-rail-active-border);
        box-shadow: var(--agy-rail-active-shadow);
        transition: transform 180ms cubic-bezier(0.2, 0.8, 0.2, 1), opacity 140ms ease;
      }

      #${RAIL_ID} .agy-rail-ai-thumb.is-hidden {
        opacity: 0;
      }

      #${RAIL_ID} .agy-rail-ai-dock > .agy-rail-btn {
        width: 30px;
        height: 30px;
        margin: 0;
        border-radius: 9px;
        position: relative;
        z-index: 1;
      }

      #${RAIL_ID} .agy-rail-ai-dock > .agy-rail-btn.is-active {
        background: transparent;
        border-color: transparent;
        box-shadow: none;
        color: var(--agy-rail-fg);
      }

      #${RAIL_ID} .agy-rail-ai-dock > .agy-rail-btn:hover:not(.is-active) {
        background: var(--agy-rail-hover);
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

      #${RAIL_ID} .agy-rail-btn[data-agy-id="panel-toggle"] {
        opacity: 0.76;
      }

      #${RAIL_ID} .agy-rail-btn[data-agy-id="panel-toggle"]:hover {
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

      .monaco-workbench div[data-agy-wv="editor"]::after {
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

  const BRIDGE_IDS = {
    sendToCodex: 'local.antigravity-custom.bridgeSendToCodex',
    openCodex: 'local.antigravity-custom.bridgeOpenCodex',
    openCodexPanel: 'local.antigravity-custom.bridgeOpenCodexPanel',
    toggleAux: 'local.antigravity-custom.bridgeToggleAux',
    togglePanel: 'local.antigravity-custom.bridgeTogglePanel'
  };

  function triggerBridge(bridgeId) {
    const el = document.getElementById(bridgeId);
    if (!el) return false;
    const target = el.querySelector('a') || el;
    if (target instanceof HTMLElement) {
      target.click();
      return true;
    }
    return false;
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

  function toggleAuxiliaryBar(sourceBtn) {
    if (triggerBridge(BRIDGE_IDS.toggleAux)) return;
    if (clickTitlebarAction('Toggle Secondary Side Bar')) return;
    const wb = document.querySelector('.monaco-workbench');
    const wasHidden = !!wb && wb.classList.contains('noauxiliarybar');
    sendShortcut({ key: 'b', code: 'KeyB', keyCode: 66, ctrlKey: true, altKey: true }, sourceBtn);
    setTimeout(() => {
      const curWb = document.querySelector('.monaco-workbench');
      const nowHidden = !!curWb && curWb.classList.contains('noauxiliarybar');
      if (nowHidden === wasHidden) {
        clickTitlebarAction('Toggle Agent');
      }
    }, 45);
  }

  function toggleBottomPanel(sourceBtn) {
    if (triggerBridge(BRIDGE_IDS.togglePanel)) return;
    if (!clickTitlebarAction('Toggle Panel')) {
      sendShortcut({ key: 'j', code: 'KeyJ', keyCode: 74, ctrlKey: true }, sourceBtn);
    }
  }

  function ensureAiOpenThen(fn) {
    const wb = document.querySelector('.monaco-workbench');
    if (wb && wb.classList.contains('noauxiliarybar')) {
      if (!clickTitlebarAction('Toggle Agent')) {
        toggleAuxiliaryBar(null);
      }
      setTimeout(fn, 120);
    } else {
      fn();
    }
  }

  const TOP_FIXED_ITEMS = [
    {
      id: 'project-conversations',
      icon: 'codicon-comment-discussion',
      tooltip: '專案對話清單 (Ctrl+Alt+C)',
      onClick: () => {
        const drawer = window.__agyProjectConversations;
        if (!drawer) return;
        if (drawer.getState().provider) {
          drawer.toggle();
          return;
        }
        ensureAiOpenThen(() => {
          const tabs = readNativeAuxTabs();
          const currentAi = tabs.find(tab => tab.checked && (/^Agent(?:\s*\(|$)/i.test(tab.label) || /codex/i.test(tab.label)));
          if (currentAi) {
            drawer.open();
            return;
          }
          const agentTab = () => readNativeAuxTabs().find(tab => /^Agent(?:\s*\(|$)/i.test(tab.label));
          const agent = agentTab();
          if (!agent) return;
          agent.nativeLabel.click();
          const deadline = performance.now() + 1500;
          function openWhenSelected() {
            if (agentTab()?.checked) drawer.open();
            else if (performance.now() < deadline) requestAnimationFrame(openWhenSelected);
          }
          openWhenSelected();
        });
      }
    }
  ];

  function isCodexAuxActive() {
    const workbench = document.querySelector('.monaco-workbench');
    return !!workbench && !workbench.classList.contains('noauxiliarybar') &&
      readNativeAuxTabs().some(tab => tab.checked && /codex/i.test(tab.label));
  }

  const GEMINI_CONTEXT_TIP = '送交目前上下文給 Gemini（Shift+點擊：送交給 Codex）';
  const CODEX_CONTEXT_TIP = '送交目前檔案／選取區給 Codex（Shift+點擊：送交給 Gemini）';

  const MIDDLE_ITEMS = [
    {
      id: 'ai-send-context',
      icon: 'codicon-mention',
      tooltip: GEMINI_CONTEXT_TIP,
      preserveFocus: true,
      onClick: (e) => {
        const sendToCodex = isCodexAuxActive() ? !e.shiftKey : !!e.shiftKey;
        if (sendToCodex) {
          triggerBridge(BRIDGE_IDS.sendToCodex);
          return;
        }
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
    }
  ];

  const BOTTOM_ITEMS = [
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
    },
    { divider: true },
    {
      id: 'ai-toggle',
      icon: 'codicon-layout-sidebar-left-off',
      getIcon: (wb) => (wb && !wb.classList.contains('noauxiliarybar') ? 'codicon-layout-sidebar-left' : 'codicon-layout-sidebar-left-off'),
      tooltip: '切換左側 AI 面板',
      isLayoutOn: (wb) => !!wb && !wb.classList.contains('noauxiliarybar'),
      onClick: (_e, btn) => {
        toggleAuxiliaryBar(btn);
      }
    },
    {
      id: 'panel-toggle',
      icon: 'codicon-layout-panel-off',
      getIcon: (wb) => (wb && !wb.classList.contains('nopanel') ? 'codicon-layout-panel' : 'codicon-layout-panel-off'),
      tooltip: '切換下方面板 (Ctrl+J)',
      isLayoutOn: (wb) => !!wb && !wb.classList.contains('nopanel'),
      onClick: (_e, btn) => {
        toggleBottomPanel(btn);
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
      if (isUriIcon && item.dataset.agyLabel !== cleanName) item.dataset.agyLabel = cleanName;
      const maskImage = isUriIcon ? getComputedStyle(labelEl).maskImage : '';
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
        maskImage,
        checked: item.classList.contains('checked'),
        badgeText
      });
    }
    return result;
  }

  function codexMask(tab) {
    return tab?.maskImage && tab.maskImage !== 'none' ? tab.maskImage : CODEX_MASK;
  }

  function createNudgeLogo(mask) {
    const logo = document.createElement('span');
    logo.className = 'agy-nudge-logo';
    logo.style.maskImage = mask;
    logo.setAttribute('aria-hidden', 'true');
    return logo;
  }

  function enhanceSelectionNudge(nudge) {
    if (nudge.dataset.agyCodexNudge === '1') return;
    const primary = nudge.querySelector('ul.primary');
    if (!primary) return;
    const more = primary.querySelector(':scope > li:has(> button .ellipsis)');
    const chatText = [...primary.querySelectorAll(':scope > li > button > .text')]
      .find(label => label.textContent.trim() === 'Chat');
    if (chatText) {
      const chat = chatText.parentElement;
      const key = chat.querySelector('.keybinding')?.textContent.trim();
      chat.title = '將選取段落加入 Gemini 對話' + (key ? ` (${key})` : '');
      chat.setAttribute('aria-label', chat.title);
      chat.classList.add('agy-nudge-ai-btn', 'agy-nudge-chat-btn');
      chat.insertBefore(createNudgeLogo(AGENT_MASK), chatText);
      chatText.textContent = '問 Gemini';
    }
    const dropdown = more?.querySelector('ul.dropdown');
    const items = document.createDocumentFragment();
    const separator = document.createElement('li');
    separator.className = 'agy-nudge-sep';
    separator.setAttribute('aria-hidden', 'true');
    items.appendChild(separator);

    const actions = [
      { title: '將選取段落送至 Codex (Ctrl+Alt+L)', bridge: BRIDGE_IDS.sendToCodex },
      { title: '開啟 Codex 側欄', key: 'Ctrl+Alt+X', bridge: BRIDGE_IDS.openCodex },
      { title: '開啟 Codex 編輯器分頁', key: 'Ctrl+Alt+Shift+X', bridge: BRIDGE_IDS.openCodexPanel }
    ];
    for (const action of actions) {
      const item = document.createElement('li');
      if (action.key && !dropdown) continue;
      const button = document.createElement('button');
      button.type = 'button';
      button.title = action.title;
      button.setAttribute('aria-label', action.title);
      if (action.key) {
        item.className = 'agy-nudge-navigation';
        const label = document.createElement('span');
        label.className = 'text';
        label.textContent = action.title;
        const shortcut = document.createElement('span');
        shortcut.className = 'keybinding';
        shortcut.textContent = action.key;
        button.append(label, shortcut);
      } else {
        item.className = 'agy-nudge-item';
        button.className = 'agy-nudge-ai-btn';
        const tab = readNativeAuxTabs().find(tab => /codex/i.test(tab.label));
        const label = document.createElement('span');
        label.className = 'text';
        label.textContent = '送 Codex';
        button.append(createNudgeLogo(codexMask(tab)), label);
      }
      button.addEventListener('mousedown', (event) => {
        event.preventDefault();
        event.stopPropagation();
      });
      button.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (triggerBridge(action.bridge)) nudge.style.display = 'none';
      });
      item.appendChild(button);
      if (action.key) dropdown.appendChild(item);
      else items.appendChild(item);
    }
    primary.insertBefore(items, more);
    nudge.dataset.agyCodexNudge = '1';
  }

  function setupSelectionNudgeObserver(editorPart) {
    const selector = 'div.antigravity-nudge';
    const tracked = new Map();
    function enhance(nudge) {
      enhanceSelectionNudge(nudge);
      if (!nudge.dataset.agyCodexNudge || tracked.has(nudge)) return;
      const primary = nudge.querySelector('ul.primary');
      const dropdown = primary.querySelector('ul.dropdown');
      const editor = nudge.closest('.monaco-editor, .editor-group-container') || editorPart;
      let fitting = false;
      function fit() {
        if (fitting) return;
        fitting = true;
        try {
          const rect = primary.getBoundingClientRect();
          if (!rect.width) return;
          const bounds = editor.getBoundingClientRect();
          const left = rect.left - (parseFloat(primary.style.getPropertyValue('--agy-nudge-offset')) || 0);
          const clamped = Math.max(bounds.left + 4, Math.min(left, bounds.right - 4 - rect.width));
          const nextOffset = (clamped - left) + 'px';
          if (primary.style.getPropertyValue('--agy-nudge-offset') !== nextOffset) {
            primary.style.setProperty('--agy-nudge-offset', nextOffset);
          }
          if (dropdown) {
            const nextMaxW = Math.max(0, bounds.width - 8) + 'px';
            if (dropdown.style.maxWidth !== nextMaxW) dropdown.style.maxWidth = nextMaxW;
            if (dropdown.style.boxSizing !== 'border-box') dropdown.style.boxSizing = 'border-box';
            const width = dropdown.getBoundingClientRect().width;
            const nextRight = Math.min(0, clamped + rect.width - width - bounds.left - 4) + 'px';
            if (dropdown.style.right !== nextRight) dropdown.style.right = nextRight;
          }
        } finally {
          fitting = false;
        }
      }
      const resize = new ResizeObserver(fit);
      resize.observe(editor);
      resize.observe(primary);
      if (dropdown) resize.observe(dropdown);
      const position = new MutationObserver(fit);
      position.observe(nudge, { attributes: true, attributeFilter: ['style'] });
      tracked.set(nudge, () => { resize.disconnect(); position.disconnect(); });
      fit();
    }
    const observer = new MutationObserver(records => {
      for (const [nudge, disconnect] of tracked) {
        if (!editorPart.contains(nudge)) {
          disconnect();
          tracked.delete(nudge);
        }
      }
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (!(node instanceof Element)) continue;
          const nudge = node.closest(selector);
          if (nudge) enhance(nudge);
          else node.querySelectorAll(selector).forEach(enhance);
        }
      }
    });
    observer.observe(editorPart, { childList: true, subtree: true });
    editorPart.querySelectorAll(selector).forEach(enhance);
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

    const topFixedGroup = document.createElement('div');
    topFixedGroup.className = 'agy-rail-group';
    appendItems(topFixedGroup, TOP_FIXED_ITEMS, registry);

    const panelGroup = document.createElement('div');
    panelGroup.className = 'agy-rail-group';
    const panelDivider = document.createElement('div');
    panelDivider.className = 'agy-rail-divider';

    const middleGroup = document.createElement('div');
    middleGroup.className = 'agy-rail-group';
    appendItems(middleGroup, MIDDLE_ITEMS, registry);

    topStack.appendChild(panelGroup);
    topStack.appendChild(panelDivider);
    topStack.appendChild(topFixedGroup);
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
      const allTabs = readNativeAuxTabs();
      const onlyAgent = allTabs.length === 1 && /^Agent(?:\s*\(|$)/i.test(allTabs[0].label);
      const tabs = onlyAgent ? [] : allTabs;
      const hasTabs = tabs.length > 0;
      const nextGroupDisplay = hasTabs ? 'flex' : 'none';
      if (panelGroup.style.display !== nextGroupDisplay) panelGroup.style.display = nextGroupDisplay;
      const nextDividerDisplay = hasTabs ? 'block' : 'none';
      if (panelDivider.style.display !== nextDividerDisplay) panelDivider.style.display = nextDividerDisplay;

      const agentTab = tabs.find(tab => /^Agent(?:\s*\(|$)/i.test(tab.label));
      const codexTab = tabs.find(tab => /codex/i.test(tab.label));
      const hasAiDock = !!agentTab && !!codexTab;
      const orderedTabs = hasAiDock
        ? [agentTab, codexTab, ...tabs.filter(tab => tab !== agentTab && tab !== codexTab)]
        : tabs;

      const sig = orderedTabs.map(t => `${t.label}|${t.codicons.join('.')}|${t.isUriIcon}|${t.maskImage}`).join('||');
      if (sig !== lastPanelSig) {
        lastPanelSig = sig;
        panelGroup.textContent = '';
        dynamicEntries = [];

        const aiDock = hasAiDock ? document.createElement('div') : null;
        if (aiDock) {
          aiDock.className = 'agy-rail-ai-dock';
          const thumb = document.createElement('span');
          thumb.className = 'agy-rail-ai-thumb is-hidden';
          thumb.setAttribute('aria-hidden', 'true');
          aiDock.appendChild(thumb);
          panelGroup.appendChild(aiDock);
        }
        const otherPanels = document.createElement('div');
        otherPanels.className = 'agy-rail-group agy-rail-other-panels';
        panelGroup.appendChild(otherPanels);

        orderedTabs.forEach((tab) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'agy-rail-btn';
          btn.setAttribute('aria-label', tab.label);

          const icon = document.createElement('span');
          const isAgent = /^Agent(?:\s*\(|$)/i.test(tab.label);
          const isCodexTab = /codex/i.test(tab.label);
          if (isAgent || isCodexTab || tab.isUriIcon) {
            icon.className = 'uri-icon';
            const mask = isAgent ? AGENT_MASK : isCodexTab ? codexMask(tab) : tab.maskImage;
            icon.style.webkitMaskImage = mask;
            icon.style.maskImage = mask;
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
            const current = currentTabs.find(x => x.label === tab.label);
            const curWb = document.querySelector('.monaco-workbench');
            const isHidden = !!curWb && curWb.classList.contains('noauxiliarybar');

            const isCodex = tab.isUriIcon && /codex/i.test(tab.label);
            if (isCodex && (isHidden || !current?.checked)) {
              if (triggerBridge(BRIDGE_IDS.openCodex)) return;
            }

            if (isHidden) {
              toggleAuxiliaryBar(btn);
              setTimeout(() => {
                const refreshed = readNativeAuxTabs().find(x => x.label === tab.label);
                if (refreshed && !refreshed.nativeItem.classList.contains('checked')) {
                  refreshed.nativeLabel.click();
                }
              }, 60);
              return;
            }

            if (current && current.nativeItem.classList.contains('checked')) {
              toggleAuxiliaryBar(btn);
            } else if (current) {
              current.nativeLabel.click();
            }
          });

          (aiDock && (tab === agentTab || tab === codexTab) ? aiDock : otherPanels).appendChild(btn);
          dynamicEntries.push({ tab, btn, badge });
        });
      }

      const aiOpen = !workbench.classList.contains('noauxiliarybar');
      orderedTabs.forEach((tab, idx) => {
        const entry = dynamicEntries[idx];
        if (!entry) return;
        entry.btn.classList.toggle('is-active', aiOpen && tab.checked);
        if (tab.badgeText) {
          if (entry.badge.textContent !== tab.badgeText) entry.badge.textContent = tab.badgeText;
          entry.badge.classList.add('is-visible');
        } else {
          if (entry.badge.textContent !== '') entry.badge.textContent = '';
          entry.badge.classList.remove('is-visible');
        }
      });
      const thumb = panelGroup.querySelector('.agy-rail-ai-thumb');
      if (thumb) {
        const activeAiIdx = orderedTabs.findIndex((tab, idx) => idx < 2 && tab.checked);
        const nextTransform = `translate3d(0, ${Math.max(0, activeAiIdx) * 32}px, 0)`;
        if (thumb.style.transform !== nextTransform) thumb.style.transform = nextTransform;
        thumb.classList.toggle('is-hidden', !aiOpen || activeAiIdx < 0);
      }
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
      const nextTop = `${topPx}px`;
      const nextBottom = `${bottomPx}px`;
      if (rail.style.top !== nextTop) rail.style.top = nextTop;
      if (rail.style.bottom !== nextBottom) rail.style.bottom = nextBottom;

      syncAuxPanelButtons(workbench);

      for (const entry of registry) {
        if (entry.item.id === 'ai-send-context') {
          const tip = isCodexAuxActive() ? CODEX_CONTEXT_TIP : GEMINI_CONTEXT_TIP;
          if (entry.btn.getAttribute('aria-label') !== tip) {
            entry.btn.setAttribute('aria-label', tip);
            entry.btn.querySelector('.agy-rail-tooltip').textContent = tip;
          }
        }
        if (typeof entry.item.getIcon === 'function') {
          const nextIcon = `codicon ${entry.item.getIcon(workbench)}`;
          if (entry.icon.className !== nextIcon) entry.icon.className = nextIcon;
        }
        if (typeof entry.item.isActive === 'function') {
          entry.btn.classList.toggle('is-active', !!entry.item.isActive(workbench));
        }
        if (typeof entry.item.isLayoutOn === 'function') {
          entry.btn.classList.toggle('is-layout-on', !!entry.item.isLayoutOn(workbench));
        }
      }
      syncProjectConversationsButton();
    }

    function scheduleSync() {
      if (rafId) return;
      rafId = requestAnimationFrame(syncState);
    }

    const wbObserver = new MutationObserver(scheduleSync);
    wbObserver.observe(wb, { attributes: true, attributeFilter: ['class'] });

    const auxHeaderEl = document.querySelector('.monaco-workbench .part.auxiliarybar > .header-or-footer');
    if (auxHeaderEl) {
      const auxObserver = new MutationObserver(scheduleSync);
      auxObserver.observe(auxHeaderEl, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class', 'style', 'aria-label']
      });
    } else {
      const auxEl = document.querySelector('.monaco-workbench .part.auxiliarybar');
      if (auxEl) {
        const auxMountObs = new MutationObserver(() => {
          const header = auxEl.querySelector(':scope > .header-or-footer');
          if (!header) return;
          auxMountObs.disconnect();
          const auxObserver = new MutationObserver(scheduleSync);
          auxObserver.observe(header, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['class', 'style', 'aria-label']
          });
          scheduleSync();
        });
        auxMountObs.observe(auxEl, { childList: true });
      }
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
      const open = !!st.isOpen && !!st.provider;
      entry.btn.classList.toggle('is-open', open);
      entry.btn.classList.toggle('is-layout-on', open);
      if (entry.badge) {
        const count = st.provider === 'gemini' ? Number(st.runningCount) || 0 : 0;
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
        const nextLeft = hasOverflow && inner.scrollLeft > 2;
        const nextRight = hasOverflow && inner.scrollLeft < maxScroll - 2;
        if (sc.classList.contains('agy-ed-tabs-fade-left') !== nextLeft) {
          sc.classList.toggle('agy-ed-tabs-fade-left', nextLeft);
        }
        if (sc.classList.contains('agy-ed-tabs-fade-right') !== nextRight) {
          sc.classList.toggle('agy-ed-tabs-fade-right', nextRight);
        }
      }
    }

    function scheduleEditorTabsFade() {
      if (edFadeRaf) return;
      edFadeRaf = requestAnimationFrame(updateEditorTabsFade);
    }

    const editorPartEl = document.querySelector('.monaco-workbench .part.editor');
    if (editorPartEl) {
      setupSelectionNudgeObserver(editorPartEl);
      editorPartEl.addEventListener('scroll', (e) => {
        if (e.target instanceof Element && e.target.closest('.tabs-container, .tabs-and-actions-container')) {
          scheduleEditorTabsFade();
        }
      }, true);
      const edObs = new MutationObserver((records) => {
        const relevant = records.some((record) => {
          const t = record.target instanceof Element ? record.target : null;
          if (!t || t.closest('.editor-container')) return false;
          if (record.type === 'attributes') {
            if (t.matches('.monaco-scrollable-element')) return false;
            return t.matches('.tab, .tabs-container, .tabs-and-actions-container, .editor-group-container, .title');
          }
          return !!t.closest('.title') || t.matches('.editor-group-container, .part.editor, .split-view-container, .split-view-view');
        });
        if (relevant) scheduleEditorTabsFade();
      });
      edObs.observe(editorPartEl, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class'] });
      if (typeof ResizeObserver === 'function') {
        const edResizeObs = new ResizeObserver(scheduleEditorTabsFade);
        edResizeObs.observe(editorPartEl);
      }
    }
    const wbEl = document.querySelector('.monaco-workbench');
    let wvSyncRaf = 0;
    let applyingOverlayClip = false;
    const observedOverlays = new WeakSet();

    function syncWebviewOverlayFrames() {
      wvSyncRaf = 0;
      if (!wbEl) return;

      const auxPartEl = document.querySelector('.monaco-workbench .part.auxiliarybar');
      const auxPartRect = auxPartEl && !wbEl.classList.contains('noauxiliarybar') ? auxPartEl.getBoundingClientRect() : null;
      const auxComp = document.querySelector('.monaco-workbench .part.auxiliarybar > .content > .composite');
      const compRect = auxComp && !wbEl.classList.contains('noauxiliarybar') ? auxComp.getBoundingClientRect() : null;
      const edContainers = Array.from(
        document.querySelectorAll('.monaco-workbench .part.editor .editor-group-container > .editor-container')
      ).map((el) => ({ el, rect: el.getBoundingClientRect() })).filter((x) => x.rect.width > 20 && x.rect.height > 20);

      for (const iframe of wbEl.querySelectorAll('div > iframe.webview')) {
        const child = iframe.parentElement;
        if (!(child instanceof HTMLElement) || child.tagName !== 'DIV') continue;

        if (!observedOverlays.has(child)) {
          observedOverlays.add(child);
          const ovObs = new MutationObserver(() => {
            if (!applyingOverlayClip) scheduleWebviewSync();
          });
          ovObs.observe(child, { attributes: true, attributeFilter: ['style'] });
        }

        const oCs = getComputedStyle(child);
        if (oCs.display === 'none' || oCs.visibility === 'hidden') continue;
        const oRect = child.getBoundingClientRect();
        if (oRect.width <= 40 || oRect.height <= 40) continue;

        const cx = oRect.left + oRect.width / 2;
        const cy = oRect.top + oRect.height / 2;

        const inAuxArea =
          compRect &&
          compRect.width > 20 &&
          ((cx >= compRect.left && cx <= compRect.right && cy >= compRect.top && cy <= compRect.bottom) ||
            (auxPartRect && cx >= auxPartRect.left && cx <= auxPartRect.right && cy >= compRect.top && cy <= compRect.bottom));

        if (inAuxArea) {
          if (child.getAttribute('data-agy-wv') !== 'aux') {
            child.setAttribute('data-agy-wv', 'aux');
          }
          const insetTop = Math.max(0, +(compRect.top + 1 - oRect.top).toFixed(1));
          const insetRight = Math.max(0, +(oRect.right - compRect.right).toFixed(1));
          const insetBottom = Math.max(0, +(oRect.bottom - (compRect.bottom - 1)).toFixed(1));
          const insetLeft = Math.max(0, +(compRect.left + 1 - oRect.left).toFixed(1));
          const clipPath = `inset(${insetTop}px ${insetRight}px ${insetBottom}px ${insetLeft}px round 11px 0px 0px 11px)`;
          if (child.getAttribute('data-agy-clip') !== clipPath || !child.style.clipPath) {
            applyingOverlayClip = true;
            try {
              child.style.setProperty('clip-path', clipPath, 'important');
              child.setAttribute('data-agy-clip', clipPath);
            } finally {
              applyingOverlayClip = false;
            }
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
            if (child.getAttribute('data-agy-clip') !== edClip || !child.style.clipPath) {
              applyingOverlayClip = true;
              try {
                child.style.setProperty('clip-path', edClip, 'important');
                child.setAttribute('data-agy-clip', edClip);
              } finally {
                applyingOverlayClip = false;
              }
            }
            const afterCs = getComputedStyle(matchedEd.el, '::after');
            const insetVal = `${afterCs.top} ${afterCs.right} ${afterCs.bottom} ${afterCs.left}`;
            const sig = [insetVal, afterCs.borderRadius, afterCs.borderTop, afterCs.borderRight, afterCs.borderBottom, afterCs.borderLeft].join('|');
            if (child.getAttribute('data-agy-frame-sig') !== sig) {
              applyingOverlayClip = true;
              try {
                child.style.setProperty('--agy-wv-inset', insetVal);
                child.style.setProperty('--agy-wv-radius', afterCs.borderRadius);
                child.style.setProperty('--agy-wv-bt', afterCs.borderTop);
                child.style.setProperty('--agy-wv-br', afterCs.borderRight);
                child.style.setProperty('--agy-wv-bb', afterCs.borderBottom);
                child.style.setProperty('--agy-wv-bl', afterCs.borderLeft);
                child.setAttribute('data-agy-frame-sig', sig);
              } finally {
                applyingOverlayClip = false;
              }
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
      for (const part of wbEl.querySelectorAll('.part.auxiliarybar, .part.editor')) {
        const nestedObs = new MutationObserver(records => {
          if (records.some(record => Array.from(record.addedNodes).some(node =>
            node.nodeType === 1 && (node.matches('iframe.webview') || node.querySelector('iframe.webview'))
          ))) scheduleWebviewSync();
        });
        nestedObs.observe(part, { childList: true, subtree: true });
      }
      const wvClassObs = new MutationObserver(scheduleWebviewSync);
      wvClassObs.observe(wbEl, { attributes: true, attributeFilter: ['class'] });
    }
    if (editorPartEl && typeof ResizeObserver === 'function') {
      const wvEdResObs = new ResizeObserver(scheduleWebviewSync);
      wvEdResObs.observe(editorPartEl);
    }
    window.addEventListener('agy-pc-dock-change', scheduleWebviewSync);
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
