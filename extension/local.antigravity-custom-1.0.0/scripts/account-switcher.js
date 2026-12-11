(function () {
  if (window.__agyAccountSwitcherInstalled) return;
  window.__agyAccountSwitcherInstalled = true;

  const STYLE_ID = 'agy-account-switcher-style';
  const POPOVER_ID = 'agy-account-popover';
  const PILL_ID = 'agy-account-switch-pill';
  const TOAST_ID = 'agy-account-toast';
  const STORAGE_KEY = 'agy.accountSwitcher.v1';

  const NORD_COLORS = [
    '#88C0D0', // 冰藍
    '#81A1C1', // 海藍
    '#A3BE8C', // 松綠
    '#EBCB8B', // 暖琥珀
    '#D08770', // 珊瑚
    '#BF616A', // 莓紅
    '#B48EAD', // 薰衣草
    '#6C7A96'  // 石板灰
  ];

  const TAG_PRESETS = ['主力', '工作', '個人', '專案', '備用'];

  const BRIDGE_IDS = {
    switchFlow: 'local.antigravity-custom.bridgeSwitch',
    signIn: 'local.antigravity-custom.bridgeSignIn',
    signOut: 'local.antigravity-custom.bridgeSignOut',
    statusMenu: 'local.antigravity-custom.bridgeStatusMenu',
    openTrigger: 'local.antigravity-custom.bridgeOpenTrigger',
    profilesData: 'local.antigravity-custom.bridgeProfilesData',
    finishAuth: 'local.antigravity-custom.bridgeFinishAuth',
    cancelAuth: 'local.antigravity-custom.bridgeCancelAuth'
  };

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

      #${POPOVER_ID},
      #${PILL_ID},
      #${TOAST_ID} {
        --agy-as-bg: rgba(46, 52, 64, 0.94);
        --agy-as-surface: rgba(255, 255, 255, 0.045);
        --agy-as-surface-hover: rgba(255, 255, 255, 0.075);
        --agy-as-active-bg: linear-gradient(180deg, rgba(255, 255, 255, 0.095) 0%, rgba(255, 255, 255, 0.05) 100%);
        --agy-as-border: rgba(255, 255, 255, 0.11);
        --agy-as-border-soft: rgba(255, 255, 255, 0.07);
        --agy-as-text: #F2F5FA;
        --agy-as-text-body: #D8DEE9;
        --agy-as-text-muted: #9AA3B5;
        --agy-as-accent: #8BB5C5;
        --agy-as-accent-fg: #242933;
        --agy-as-input-bg: rgba(36, 41, 51, 0.72);
        --agy-as-shadow: 0 18px 44px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.08);
        --agy-as-danger: #BF616A;
        --agy-as-success: #A3BE8C;
        --agy-as-warn: #EBCB8B;
        font-family: system-ui, -apple-system, 'Segoe UI', 'Microsoft JhengHei UI', sans-serif;
      }

      body.vscode-light #${POPOVER_ID},
      body.vscode-light #${PILL_ID},
      body.vscode-light #${TOAST_ID},
      body:has(.monaco-workbench.vs) #${POPOVER_ID},
      body:has(.monaco-workbench.vs) #${PILL_ID},
      body:has(.monaco-workbench.vs) #${TOAST_ID} {
        --agy-as-bg: rgba(248, 244, 232, 0.95);
        --agy-as-surface: rgba(45, 53, 59, 0.045);
        --agy-as-surface-hover: rgba(45, 53, 59, 0.08);
        --agy-as-active-bg: linear-gradient(180deg, rgba(92, 106, 114, 0.12) 0%, rgba(92, 106, 114, 0.06) 100%);
        --agy-as-border: rgba(45, 53, 59, 0.14);
        --agy-as-border-soft: rgba(45, 53, 59, 0.08);
        --agy-as-text: #2D353B;
        --agy-as-text-body: #3A454D;
        --agy-as-text-muted: #6C787F;
        --agy-as-accent: #3A94C5;
        --agy-as-accent-fg: #FFFFFF;
        --agy-as-input-bg: rgba(255, 255, 255, 0.78);
        --agy-as-shadow: 0 18px 42px rgba(45, 53, 59, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.6);
      }

      #${POPOVER_ID} {
        position: fixed;
        left: 48px;
        bottom: 26px;
        width: 324px;
        max-width: calc(100vw - 64px);
        max-height: min(540px, calc(100vh - 96px));
        z-index: 2650;
        display: flex;
        flex-direction: column;
        background: var(--agy-as-bg);
        backdrop-filter: blur(18px) saturate(135%);
        -webkit-backdrop-filter: blur(18px) saturate(135%);
        border: 1px solid var(--agy-as-border);
        border-radius: 12px;
        box-shadow: var(--agy-as-shadow);
        color: var(--agy-as-text-body);
        overflow: hidden;
        opacity: 0;
        pointer-events: none;
        transform: translateX(-8px) scale(0.97);
        transform-origin: left bottom;
        transition: opacity 180ms cubic-bezier(0.22, 1, 0.36, 1), transform 180ms cubic-bezier(0.22, 1, 0.36, 1);
      }

      #${POPOVER_ID}.is-open {
        opacity: 1;
        pointer-events: auto;
        transform: translateX(0) scale(1);
      }

      #${POPOVER_ID} * {
        box-sizing: border-box;
      }

      #${POPOVER_ID} .agy-as-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 12px 14px 10px 14px;
        border-bottom: 1px solid var(--agy-as-border-soft);
        flex-shrink: 0;
      }

      #${POPOVER_ID} .agy-as-title-wrap {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
      }

      #${POPOVER_ID} .agy-as-title {
        font-size: 13px;
        font-weight: 600;
        color: var(--agy-as-text);
        letter-spacing: 0.01em;
      }

      #${POPOVER_ID} .agy-as-kbd {
        font-size: 10px;
        font-weight: 600;
        padding: 1px 6px;
        border-radius: 999px;
        background: var(--agy-as-surface);
        border: 1px solid var(--agy-as-border-soft);
        color: var(--agy-as-text-muted);
      }

      #${POPOVER_ID} .agy-as-header-actions {
        display: flex;
        align-items: center;
        gap: 6px;
      }

      #${POPOVER_ID} .agy-as-icon-btn {
        width: 26px;
        height: 26px;
        border-radius: 8px;
        border: 1px solid transparent;
        background: transparent;
        color: var(--agy-as-text-muted);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        padding: 0;
        transition: background 140ms ease, color 140ms ease, border-color 140ms ease;
      }

      #${POPOVER_ID} .agy-as-icon-btn:hover,
      #${POPOVER_ID} .agy-as-icon-btn.is-active {
        background: var(--agy-as-surface-hover);
        color: var(--agy-as-text);
        border-color: var(--agy-as-border-soft);
      }

      #${POPOVER_ID} .agy-as-pill-btn {
        height: 26px;
        padding: 0 10px;
        border-radius: 999px;
        border: 1px solid var(--agy-as-border);
        background: var(--agy-as-surface);
        color: var(--agy-as-text);
        font-size: 11.5px;
        font-weight: 600;
        display: inline-flex;
        align-items: center;
        gap: 4px;
        cursor: pointer;
        transition: background 140ms ease, border-color 140ms ease, transform 120ms ease;
      }

      #${POPOVER_ID} .agy-as-pill-btn:hover {
        background: var(--agy-as-surface-hover);
        border-color: var(--agy-as-accent);
      }

      #${POPOVER_ID} .agy-as-pill-btn.is-primary {
        background: var(--agy-as-accent);
        color: var(--agy-as-accent-fg);
        border-color: transparent;
      }

      #${POPOVER_ID} .agy-as-pill-btn.is-primary:hover {
        filter: brightness(1.06);
      }

      #${POPOVER_ID} .agy-as-search-wrap {
        padding: 8px 12px 2px 12px;
        flex-shrink: 0;
      }

      #${POPOVER_ID} .agy-as-search-input {
        width: 100%;
        height: 30px;
        padding: 0 10px;
        border-radius: 8px;
        border: 1px solid var(--agy-as-border);
        background: var(--agy-as-input-bg);
        color: var(--agy-as-text);
        font-size: 12px;
        outline: none;
        transition: border-color 140ms ease;
      }

      #${POPOVER_ID} .agy-as-search-input:focus {
        border-color: var(--agy-as-accent);
      }

      #${POPOVER_ID} .agy-as-banner {
        margin: 8px 12px 0 12px;
        padding: 9px 11px;
        border-radius: 9px;
        border: 1px solid rgba(139, 181, 197, 0.35);
        background: rgba(139, 181, 197, 0.10);
        display: flex;
        flex-direction: column;
        gap: 6px;
        flex-shrink: 0;
      }

      #${POPOVER_ID} .agy-as-banner.is-done {
        border-color: rgba(163, 190, 140, 0.42);
        background: rgba(163, 190, 140, 0.12);
      }

      #${POPOVER_ID} .agy-as-banner-top {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 12px;
        font-weight: 600;
        color: var(--agy-as-text);
      }

      #${POPOVER_ID} .agy-as-pulse-dot {
        width: 8px;
        height: 8px;
        border-radius: 999px;
        background: var(--agy-as-accent);
        flex-shrink: 0;
        animation: agyPulse 1.4s ease-in-out infinite;
      }

      #${POPOVER_ID} .agy-as-banner.is-done .agy-as-pulse-dot {
        background: var(--agy-as-success);
        animation: none;
      }

      @keyframes agyPulse {
        0%, 100% { opacity: 1; transform: scale(1); }
        50% { opacity: 0.45; transform: scale(0.8); }
      }

      #${POPOVER_ID} .agy-as-banner-sub {
        font-size: 11px;
        line-height: 1.45;
        color: var(--agy-as-text-muted);
      }

      #${POPOVER_ID} .agy-as-banner-actions {
        display: flex;
        align-items: center;
        gap: 6px;
        justify-content: flex-end;
      }

      #${POPOVER_ID} .agy-as-mini-btn {
        height: 22px;
        padding: 0 8px;
        border-radius: 6px;
        border: 1px solid var(--agy-as-border);
        background: var(--agy-as-surface);
        color: var(--agy-as-text-body);
        font-size: 11px;
        cursor: pointer;
        transition: background 120ms ease, color 120ms ease;
      }

      #${POPOVER_ID} .agy-as-mini-btn:hover {
        background: var(--agy-as-surface-hover);
        color: var(--agy-as-text);
      }

      #${POPOVER_ID} .agy-as-list {
        padding: 8px 10px;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 6px;
        flex: 1 1 auto;
        min-height: 60px;
      }

      #${POPOVER_ID} .agy-as-list::-webkit-scrollbar {
        width: 6px;
      }

      #${POPOVER_ID} .agy-as-list::-webkit-scrollbar-thumb {
        background: rgba(139, 181, 197, 0.25);
        border-radius: 999px;
      }

      #${POPOVER_ID} .agy-as-row {
        position: relative;
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 8px 10px;
        border-radius: 9px;
        border: 1px solid transparent;
        background: var(--agy-as-surface);
        cursor: pointer;
        transition: background 140ms ease, border-color 140ms ease, box-shadow 140ms ease, transform 120ms ease;
      }

      #${POPOVER_ID} .agy-as-row:hover,
      #${POPOVER_ID} .agy-as-row.is-kbd-focus {
        background: var(--agy-as-surface-hover);
        border-color: var(--agy-as-border);
      }

      #${POPOVER_ID} .agy-as-row.is-active {
        background: var(--agy-as-active-bg);
        border-color: rgba(139, 181, 197, 0.36);
        box-shadow: inset 3px 0 0 var(--agy-as-accent), 0 4px 14px rgba(0, 0, 0, 0.14);
      }

      #${POPOVER_ID} .agy-as-avatar {
        width: 32px;
        height: 32px;
        border-radius: 999px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 13px;
        font-weight: 700;
        color: #1F242D;
        flex-shrink: 0;
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.32), 0 2px 6px rgba(0, 0, 0, 0.2);
      }

      #${POPOVER_ID} .agy-as-info {
        flex: 1 1 auto;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 2px;
      }

      #${POPOVER_ID} .agy-as-name-line {
        display: flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
      }

      #${POPOVER_ID} .agy-as-name {
        font-size: 12.5px;
        font-weight: 600;
        color: var(--agy-as-text);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      #${POPOVER_ID} .agy-as-tag {
        font-size: 10px;
        font-weight: 600;
        padding: 1px 6px;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.08);
        color: var(--agy-as-text-muted);
        flex-shrink: 0;
      }

      #${POPOVER_ID} .agy-as-tag.is-live {
        background: rgba(139, 181, 197, 0.22);
        color: var(--agy-as-accent);
      }

      #${POPOVER_ID} .agy-as-email {
        font-size: 11px;
        color: var(--agy-as-text-muted);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      #${POPOVER_ID} .agy-as-row-actions {
        display: flex;
        align-items: center;
        gap: 2px;
        opacity: 0;
        transition: opacity 120ms ease;
        flex-shrink: 0;
      }

      #${POPOVER_ID} .agy-as-row:hover .agy-as-row-actions,
      #${POPOVER_ID} .agy-as-row.is-kbd-focus .agy-as-row-actions {
        opacity: 1;
      }

      #${POPOVER_ID} .agy-as-row-btn {
        width: 22px;
        height: 22px;
        border-radius: 6px;
        border: none;
        background: transparent;
        color: var(--agy-as-text-muted);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        padding: 0;
      }

      #${POPOVER_ID} .agy-as-row-btn:hover {
        background: rgba(255, 255, 255, 0.10);
        color: var(--agy-as-text);
      }

      #${POPOVER_ID} .agy-as-row-btn .codicon {
        font-size: 13px !important;
      }

      #${POPOVER_ID} .agy-as-empty {
        padding: 24px 16px;
        text-align: center;
        font-size: 12px;
        color: var(--agy-as-text-muted);
        line-height: 1.6;
      }

      #${POPOVER_ID} .agy-as-form {
        padding: 12px 14px;
        border-top: 1px solid var(--agy-as-border-soft);
        background: rgba(0, 0, 0, 0.12);
        display: flex;
        flex-direction: column;
        gap: 9px;
        flex-shrink: 0;
        overflow-y: auto;
        max-height: 360px;
      }

      #${POPOVER_ID} .agy-as-form-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        font-size: 12px;
        font-weight: 600;
        color: var(--agy-as-text);
      }

      #${POPOVER_ID} .agy-as-field {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }

      #${POPOVER_ID} .agy-as-label {
        font-size: 11px;
        color: var(--agy-as-text-muted);
      }

      #${POPOVER_ID} .agy-as-input {
        width: 100%;
        height: 30px;
        padding: 0 9px;
        border-radius: 8px;
        border: 1px solid var(--agy-as-border);
        background: var(--agy-as-input-bg);
        color: var(--agy-as-text);
        font-size: 12px;
        outline: none;
      }

      #${POPOVER_ID} .agy-as-input:focus,
      #${POPOVER_ID} .agy-as-select:focus {
        border-color: var(--agy-as-accent);
      }

      #${POPOVER_ID} .agy-as-select {
        width: 100%;
        height: 30px;
        padding: 0 8px;
        border-radius: 8px;
        border: 1px solid var(--agy-as-border);
        background: var(--agy-as-input-bg);
        color: var(--agy-as-text);
        font-size: 12px;
        outline: none;
      }

      #${POPOVER_ID} .agy-as-select option {
        background: #2E3440;
        color: #F2F5FA;
      }

      body.vscode-light #${POPOVER_ID} .agy-as-select option,
      body:has(.monaco-workbench.vs) #${POPOVER_ID} .agy-as-select option {
        background: #FDF6E3;
        color: #2D353B;
      }

      #${POPOVER_ID} .agy-as-icon-btn {
        position: relative;
      }

      #${POPOVER_ID} .agy-as-btn-badge {
        position: absolute;
        top: -3px;
        right: -3px;
        min-width: 14px;
        height: 14px;
        line-height: 14px;
        padding: 0 3px;
        border-radius: 999px;
        background: var(--agy-as-accent);
        color: var(--agy-as-accent-fg);
        font-size: 9px;
        font-weight: 700;
        text-align: center;
        pointer-events: none;
      }

      #${POPOVER_ID} .agy-as-import-list {
        display: flex;
        flex-direction: column;
        gap: 6px;
        max-height: 220px;
        overflow-y: auto;
      }

      #${POPOVER_ID} .agy-as-import-item {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 6px 8px;
        border-radius: 8px;
        background: var(--agy-as-surface);
        border: 1px solid var(--agy-as-border-soft);
      }

      #${POPOVER_ID} .agy-as-import-meta {
        flex: 1 1 auto;
        min-width: 0;
      }

      #${POPOVER_ID} .agy-as-import-name {
        font-size: 12px;
        font-weight: 600;
        color: var(--agy-as-text);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      #${POPOVER_ID} .agy-as-import-email {
        font-size: 10.5px;
        color: var(--agy-as-text-muted);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      #${POPOVER_ID} .agy-as-preset-row {
        display: flex;
        flex-wrap: wrap;
        gap: 5px;
        margin-top: 2px;
      }

      #${POPOVER_ID} .agy-as-preset-chip {
        font-size: 10.5px;
        padding: 2px 8px;
        border-radius: 999px;
        border: 1px solid var(--agy-as-border-soft);
        background: var(--agy-as-surface);
        color: var(--agy-as-text-muted);
        cursor: pointer;
      }

      #${POPOVER_ID} .agy-as-preset-chip:hover,
      #${POPOVER_ID} .agy-as-preset-chip.is-selected {
        border-color: var(--agy-as-accent);
        color: var(--agy-as-text);
        background: rgba(139, 181, 197, 0.16);
      }

      #${POPOVER_ID} .agy-as-color-row {
        display: flex;
        align-items: center;
        gap: 8px;
      }

      #${POPOVER_ID} .agy-as-swatches {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
      }

      #${POPOVER_ID} .agy-as-swatch {
        width: 18px;
        height: 18px;
        border-radius: 999px;
        border: 2px solid transparent;
        cursor: pointer;
        padding: 0;
        transition: transform 120ms ease, border-color 120ms ease;
      }

      #${POPOVER_ID} .agy-as-swatch:hover {
        transform: scale(1.12);
      }

      #${POPOVER_ID} .agy-as-swatch.is-selected {
        border-color: #FFFFFF;
        box-shadow: 0 0 0 2px var(--agy-as-accent);
      }

      #${POPOVER_ID} .agy-as-check-row {
        display: flex;
        align-items: center;
        gap: 7px;
        font-size: 11.5px;
        color: var(--agy-as-text-body);
        cursor: pointer;
        user-select: none;
      }

      #${POPOVER_ID} .agy-as-form-error {
        font-size: 11px;
        color: var(--agy-as-danger);
      }

      #${POPOVER_ID} .agy-as-form-actions {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        margin-top: 2px;
      }

      #${POPOVER_ID} .agy-as-form-actions-right {
        display: flex;
        align-items: center;
        gap: 6px;
        margin-left: auto;
      }

      #${POPOVER_ID} .agy-as-danger-btn {
        height: 26px;
        padding: 0 10px;
        border-radius: 999px;
        border: 1px solid rgba(191, 97, 106, 0.45);
        background: rgba(191, 97, 106, 0.14);
        color: #E89CA2;
        font-size: 11.5px;
        font-weight: 600;
        cursor: pointer;
      }

      #${POPOVER_ID} .agy-as-danger-btn.is-confirm {
        background: var(--agy-as-danger);
        color: #FFFFFF;
        border-color: transparent;
      }

      #${POPOVER_ID} .agy-as-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 9px 12px;
        border-top: 1px solid var(--agy-as-border-soft);
        font-size: 11px;
        color: var(--agy-as-text-muted);
        flex-shrink: 0;
      }

      #${POPOVER_ID} .agy-as-footer-actions {
        display: flex;
        align-items: center;
        gap: 6px;
      }

      #${TOAST_ID} {
        position: fixed;
        left: 56px;
        bottom: 34px;
        z-index: 2690;
        padding: 7px 13px;
        border-radius: 999px;
        background: var(--agy-as-bg);
        backdrop-filter: blur(16px);
        -webkit-backdrop-filter: blur(16px);
        border: 1px solid var(--agy-as-border);
        box-shadow: var(--agy-as-shadow);
        color: var(--agy-as-text);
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

      #${PILL_ID} {
        position: fixed;
        left: 48px;
        bottom: 28px;
        z-index: 2640;
        max-width: calc(100vw - 64px);
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 7px 11px;
        border-radius: 999px;
        background: var(--agy-as-bg);
        backdrop-filter: blur(18px) saturate(135%);
        -webkit-backdrop-filter: blur(18px) saturate(135%);
        border: 1px solid rgba(139, 181, 197, 0.36);
        box-shadow: var(--agy-as-shadow);
        color: var(--agy-as-text);
        font-size: 12px;
        opacity: 0;
        pointer-events: none;
        transform: translateY(6px) scale(0.98);
        transition: opacity 170ms ease, transform 170ms ease, border-color 170ms ease;
      }

      #${PILL_ID}.is-visible {
        opacity: 1;
        pointer-events: auto;
        transform: translateY(0) scale(1);
      }

      #${PILL_ID}.is-done {
        border-color: rgba(163, 190, 140, 0.48);
      }

      #${PILL_ID} .agy-as-pill-dot {
        width: 8px;
        height: 8px;
        border-radius: 999px;
        background: var(--agy-as-accent);
        flex-shrink: 0;
        animation: agyPulse 1.4s ease-in-out infinite;
      }

      #${PILL_ID}.is-done .agy-as-pill-dot {
        background: var(--agy-as-success);
        animation: none;
      }

      #${PILL_ID} .agy-as-pill-text {
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        color: var(--agy-as-text-body);
      }

      #${PILL_ID} .agy-as-pill-mini {
        height: 20px;
        padding: 0 7px;
        border-radius: 999px;
        border: 1px solid var(--agy-as-border);
        background: var(--agy-as-surface);
        color: var(--agy-as-text);
        font-size: 10.5px;
        cursor: pointer;
        flex-shrink: 0;
        transition: background 120ms ease;
      }

      #${PILL_ID} .agy-as-pill-mini:hover {
        background: var(--agy-as-surface-hover);
      }
    `;
    document.head.appendChild(style);
  }

  function createCodicon(cls) {
    const span = document.createElement('span');
    span.className = `codicon ${cls}`;
    return span;
  }

  function parseSignedInEmail(ariaText) {
    if (!ariaText || typeof ariaText !== 'string') return '';
    const match = ariaText.match(/signed in as\s+([^\s,;()]+@[^\s,;()]+)/i);
    return match ? match[1].trim() : '';
  }

  function detectLiveEmail() {
    const el = document.getElementById('google.google-antigravity.settings');
    if (!el) return '';
    const a = el.querySelector('a');
    const candidates = [
      a ? a.getAttribute('aria-label') : '',
      el.getAttribute('aria-label') || '',
      el.textContent || ''
    ];
    for (const raw of candidates) {
      const email = parseSignedInEmail(raw);
      if (email) return email;
    }
    return '';
  }

  function getInitial(name, email) {
    const src = (name || email || 'G').trim();
    const first = src.charAt(0);
    return /[a-z]/i.test(first) ? first.toUpperCase() : first;
  }

  function pickNextColor(accounts) {
    const used = new Set((accounts || []).map((a) => (a.color || '').toUpperCase()));
    for (const c of NORD_COLORS) {
      if (!used.has(c.toUpperCase())) return c;
    }
    return NORD_COLORS[(accounts || []).length % NORD_COLORS.length];
  }

  function loadStore() {
    const fallback = { accounts: [], autoCopyEmail: true, autoOpenChrome: true, autoCloseAuthChrome: true };
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.accounts)) return fallback;
      return {
        accounts: parsed.accounts.filter((a) => a && typeof a.email === 'string' && a.email.trim()),
        autoCopyEmail: parsed.autoCopyEmail !== false,
        autoOpenChrome: parsed.autoOpenChrome !== false,
        autoCloseAuthChrome: parsed.autoCloseAuthChrome !== false
      };
    } catch (_) {
      return fallback;
    }
  }

  function saveStore(store) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
        accounts: store.accounts,
        autoCopyEmail: store.autoCopyEmail !== false,
        autoOpenChrome: store.autoOpenChrome !== false,
        autoCloseAuthChrome: store.autoCloseAuthChrome !== false
      }));
    } catch (_) {
      // 忽略 storage 寫入例外
    }
  }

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

  async function copyText(text) {
    if (!text) return false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (_) {
      // 繼續使用備援方式
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (_) {
      return false;
    }
  }

  let store = loadStore();
  let chromeProfiles = [];
  let liveEmail = '';
  let isOpenState = false;
  let searchOpen = false;
  let searchQuery = '';
  let kbdIndex = -1;
  let formMode = null; // null | 'add' | 'edit'
  let editingId = null;
  let formDraft = null;
  let deleteConfirmId = null;
  let deleteConfirmTimer = null;
  let pendingSwitch = null; // { targetEmail, targetName, previousEmail, startedAt, status: 'switching'|'done' }
  let pendingClearTimer = null;
  let lastKeyToggleAt = 0;
  let lastBridgeTriggerVal = '';
  let toastTimer = null;

  let popoverEl = null;
  let pillEl = null;
  let toastEl = null;

  function renderSwitchPill() {
    if (!pendingSwitch || isOpenState) {
      if (pillEl) pillEl.classList.remove('is-visible');
      return;
    }
    if (!pillEl || !document.body.contains(pillEl)) {
      pillEl = document.createElement('div');
      pillEl.id = PILL_ID;
      document.body.appendChild(pillEl);
    }
    pillEl.textContent = '';
    pillEl.classList.toggle('is-done', pendingSwitch.status === 'done');

    const dot = document.createElement('span');
    dot.className = 'agy-as-pill-dot';

    const text = document.createElement('span');
    text.className = 'agy-as-pill-text';
    text.textContent = pendingSwitch.status === 'done'
      ? `✓ 已切換至 ${pendingSwitch.targetName}`
      : pendingSwitch.chromeProfile
        ? (pendingSwitch.dockedAuth
          ? `右側已開 Chrome「${pendingSwitch.chromeProfile.name}」· 請點上方「Continue with Google」（登入後自動關閉）`
          : `切換至 ${pendingSwitch.targetName} · 已開啟 Chrome「${pendingSwitch.chromeProfile.name}」，請點上方「Continue with Google」`)
        : `切換至 ${pendingSwitch.targetName} · 請點上方「Continue with Google」（信箱已複製）`;

    pillEl.appendChild(dot);
    pillEl.appendChild(text);

    if (pendingSwitch.status !== 'done') {
      if (pendingSwitch.chromeProfile) {
        const chromeBtn = document.createElement('button');
        chromeBtn.type = 'button';
        chromeBtn.className = 'agy-as-pill-mini';
        chromeBtn.textContent = '開 Chrome';
        chromeBtn.addEventListener('click', () => {
          if (pendingSwitch.dockedAuth) {
            openAuthChromeProfile(pendingSwitch.chromeProfile);
          } else {
            openChromeProfile(pendingSwitch.chromeProfile);
          }
        });
        pillEl.appendChild(chromeBtn);
      }
      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'agy-as-pill-mini';
      copyBtn.textContent = '複製';
      copyBtn.addEventListener('click', async () => {
        const ok = await copyText(pendingSwitch.targetEmail);
        showToast(ok ? `已複製 ${pendingSwitch.targetEmail}` : '複製失敗');
      });
      pillEl.appendChild(copyBtn);
    }

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'agy-as-pill-mini';
    closeBtn.textContent = '✕';
    closeBtn.setAttribute('aria-label', '關閉切換提示');
    closeBtn.addEventListener('click', () => {
      pendingSwitch = null;
      triggerBridge(BRIDGE_IDS.cancelAuth);
      renderSwitchPill();
      emitStateChange();
    });
    pillEl.appendChild(closeBtn);

    requestAnimationFrame(() => {
      if (pillEl) pillEl.classList.add('is-visible');
    });
  }

  function readChromeProfilesFromBridge() {
    const el = document.getElementById(BRIDGE_IDS.profilesData);
    if (!el) return chromeProfiles;
    const a = el.querySelector('a');
    const raw = (a && a.getAttribute('aria-label')) || el.getAttribute('aria-label') || '';
    const match = raw.match(/agy-chrome-profiles:([A-Za-z0-9%_.!~*'()-]+)/);
    if (!match) return chromeProfiles;
    try {
      const parsed = JSON.parse(decodeURIComponent(match[1]));
      if (Array.isArray(parsed)) {
        chromeProfiles = parsed;
      }
    } catch (_) {
      // 忽略解析例外
    }
    return chromeProfiles;
  }

  function resolveChromeProfile(acc) {
    if (!acc || chromeProfiles.length === 0) return null;
    if (acc.chromeProfileDir === '__none__') return null;
    if (acc.chromeProfileDir) {
      const explicit = chromeProfiles.find((p) => p.dir === acc.chromeProfileDir);
      if (explicit) return explicit;
    }
    const lower = (acc.email || '').toLowerCase();
    if (!lower) return null;
    return chromeProfiles.find((p) => (p.email || '').toLowerCase() === lower) || null;
  }

  function openChromeProfile(profile) {
    if (!profile || typeof profile.idx !== 'number') return false;
    return triggerBridge(`local.antigravity-custom.bridgeChrome_${profile.idx}`);
  }

  function openAuthChromeProfile(profile) {
    if (!profile || typeof profile.idx !== 'number') return false;
    if (triggerBridge(`local.antigravity-custom.bridgeChromeAuth_${profile.idx}`)) {
      return true;
    }
    return openChromeProfile(profile);
  }

  function getUnimportedChromeProfiles() {
    return chromeProfiles.filter((p) => p.email && !findAccountByEmail(p.email));
  }

  function importChromeProfile(p) {
    if (!p || !p.email || findAccountByEmail(p.email)) return null;
    const created = {
      id: `acc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: p.name || p.gaiaName || p.email.split('@')[0],
      email: p.email,
      tag: store.accounts.length === 0 ? '主力' : 'Chrome',
      color: pickNextColor(store.accounts),
      chromeProfileDir: p.dir,
      lastUsedAt: 0
    };
    store.accounts.push(created);
    saveStore(store);
    return created;
  }

  function findAccountByEmail(email) {
    if (!email) return null;
    const lower = email.toLowerCase();
    return store.accounts.find((a) => a.email.toLowerCase() === lower) || null;
  }

  function ensureLiveAccountInStore(email) {
    if (!email) return false;
    if (findAccountByEmail(email)) return false;
    const localPart = email.split('@')[0] || email;
    const newAcc = {
      id: `acc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: localPart,
      email,
      tag: store.accounts.length === 0 ? '主力' : 'Google',
      color: pickNextColor(store.accounts),
      lastUsedAt: Date.now()
    };
    store.accounts.push(newAcc);
    saveStore(store);
    return true;
  }

  function getPublicState() {
    const activeAccount = findAccountByEmail(liveEmail);
    return {
      liveEmail,
      activeAccount: activeAccount ? { ...activeAccount } : null,
      accounts: store.accounts.map((a) => ({ ...a })),
      autoCopyEmail: store.autoCopyEmail !== false,
      isSwitching: !!(pendingSwitch && pendingSwitch.status === 'switching'),
      pendingSwitch: pendingSwitch ? { ...pendingSwitch } : null,
      isOpen: isOpenState
    };
  }

  function emitStateChange() {
    window.dispatchEvent(new CustomEvent('agy-account-state-change', {
      detail: getPublicState()
    }));
  }

  function emitPopoverChange() {
    window.dispatchEvent(new CustomEvent('agy-account-popover-change', {
      detail: { open: isOpenState }
    }));
  }

  function showToast(msg) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.id = TOAST_ID;
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add('is-visible');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      if (toastEl) toastEl.classList.remove('is-visible');
    }, 2400);
  }

  function isEditingInPopover() {
    if (formMode) return true;
    const active = document.activeElement;
    return !!(popoverEl && active instanceof HTMLElement && popoverEl.contains(active) &&
      (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA'));
  }

  function refreshOpenUi(forceFull = false) {
    if (!isOpenState || !popoverEl) return;
    if (!forceFull && isEditingInPopover()) {
      const listEl = popoverEl.querySelector('.agy-as-list');
      if (listEl) renderListInto(listEl);
      return;
    }
    renderPopover();
  }

  function syncLiveEmail(shouldRender = true) {
    const detected = detectLiveEmail();
    const emailChanged = detected !== liveEmail;
    liveEmail = detected;

    let added = false;
    if (liveEmail) {
      added = ensureLiveAccountInStore(liveEmail);
      const matched = findAccountByEmail(liveEmail);
      if (matched && emailChanged) {
        matched.lastUsedAt = Date.now();
        saveStore(store);
      }
    }

    let switchChanged = false;
    if (pendingSwitch && pendingSwitch.status === 'switching' && liveEmail) {
      const targetLower = pendingSwitch.targetEmail.toLowerCase();
      const prevLower = (pendingSwitch.previousEmail || '').toLowerCase();
      const liveLower = liveEmail.toLowerCase();
      if (liveLower === targetLower || (prevLower && liveLower !== prevLower)) {
        switchChanged = true;
        const shouldFinishDocked = !!(pendingSwitch.dockedAuth);
        pendingSwitch = {
          ...pendingSwitch,
          status: 'done',
          targetEmail: liveEmail,
          targetName: (findAccountByEmail(liveEmail) || {}).name || liveEmail
        };
        if (shouldFinishDocked) {
          setTimeout(() => {
            triggerBridge(BRIDGE_IDS.finishAuth);
          }, 350);
        }
        showToast(`已切換至 ${pendingSwitch.targetName} (${liveEmail})`);
        renderSwitchPill();
        if (pendingClearTimer) clearTimeout(pendingClearTimer);
        pendingClearTimer = setTimeout(() => {
          pendingSwitch = null;
          if (shouldRender) refreshOpenUi(false);
          renderSwitchPill();
          emitStateChange();
        }, 3000);
      }
    }

    if (emailChanged || added || switchChanged) {
      if (shouldRender) refreshOpenUi(switchChanged);
      emitStateChange();
    }
  }

  function getFilteredAccounts() {
    const q = searchQuery.trim().toLowerCase();
    const list = store.accounts.slice();
    if (!q) return list;
    return list.filter((a) =>
      (a.name || '').toLowerCase().includes(q) ||
      (a.email || '').toLowerCase().includes(q) ||
      (a.tag || '').toLowerCase().includes(q)
    );
  }

  async function handleSelectAccount(acc) {
    if (!acc) return;
    const isCurrent = liveEmail && acc.email.toLowerCase() === liveEmail.toLowerCase();
    if (isCurrent) {
      const copied = await copyText(acc.email);
      showToast(copied ? `目前已使用此帳號，已複製 ${acc.email}` : `目前已使用 ${acc.email}`);
      return;
    }

    let copied = false;
    if (store.autoCopyEmail !== false) {
      copied = await copyText(acc.email);
    }

    const matchedChrome = resolveChromeProfile(acc);
    const useDockedAuth = !!(store.autoOpenChrome !== false && store.autoCloseAuthChrome !== false && matchedChrome);
    let chromeOpened = false;
    if (store.autoOpenChrome !== false && matchedChrome) {
      chromeOpened = useDockedAuth
        ? openAuthChromeProfile(matchedChrome)
        : openChromeProfile(matchedChrome);
    }

    pendingSwitch = {
      targetEmail: acc.email,
      targetName: acc.name || acc.email,
      previousEmail: liveEmail,
      chromeProfile: matchedChrome,
      dockedAuth: useDockedAuth,
      startedAt: Date.now(),
      status: 'switching'
    };

    const bridgeOk = liveEmail
      ? triggerBridge(BRIDGE_IDS.switchFlow)
      : triggerBridge(BRIDGE_IDS.signIn);

    if (!bridgeOk) {
      showToast('找不到帳號切換擴充套件，請先執行 Developer: Reload Window');
      renderPopover();
    } else {
      closePopover();
      renderSwitchPill();
      if (chromeOpened && matchedChrome) {
        showToast(useDockedAuth
          ? `右側已開啟 Chrome「${matchedChrome.name}」，請點左側「Continue with Google」`
          : `已開啟 Chrome「${matchedChrome.name}」並複製信箱，請點左側「Continue with Google」`);
      } else if (copied) {
        showToast(`已複製 ${acc.email}，請點擊左側「Continue with Google」完成登入`);
      } else {
        showToast(`請點擊左側「Continue with Google」登入 ${acc.name || acc.email}`);
      }
    }

    emitStateChange();
  }

  function moveAccount(id, delta) {
    const idx = store.accounts.findIndex((a) => a.id === id);
    if (idx < 0) return;
    const nextIdx = idx + delta;
    if (nextIdx < 0 || nextIdx >= store.accounts.length) return;
    const [item] = store.accounts.splice(idx, 1);
    store.accounts.splice(nextIdx, 0, item);
    saveStore(store);
    renderPopover();
    emitStateChange();
  }

  function openForm(mode, acc = null) {
    formMode = mode;
    editingId = acc ? acc.id : null;
    if (mode === 'import') {
      formDraft = null;
      deleteConfirmId = null;
      renderPopover();
      return;
    }
    formDraft = {
      name: acc ? (acc.name || '') : '',
      email: acc ? (acc.email || '') : '',
      tag: acc ? (acc.tag || '') : '',
      color: acc ? (acc.color || pickNextColor(store.accounts)) : pickNextColor(store.accounts),
      chromeProfileDir: acc ? (acc.chromeProfileDir || '') : ''
    };
    deleteConfirmId = null;
    renderPopover();
    const nameInput = popoverEl ? popoverEl.querySelector('#agy-as-input-name') : null;
    if (nameInput instanceof HTMLElement) {
      setTimeout(() => nameInput.focus(), 20);
    }
  }

  function closeForm() {
    formMode = null;
    editingId = null;
    formDraft = null;
    deleteConfirmId = null;
    if (deleteConfirmTimer) {
      clearTimeout(deleteConfirmTimer);
      deleteConfirmTimer = null;
    }
    renderPopover();
  }

  function renderImportDrawer(container) {
    readChromeProfilesFromBridge();
    const panel = document.createElement('div');
    panel.className = 'agy-as-form';

    const head = document.createElement('div');
    head.className = 'agy-as-form-head';
    const headTitle = document.createElement('span');
    headTitle.textContent = `從 Chrome 匯入設定檔 (${chromeProfiles.length})`;
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'agy-as-icon-btn';
    closeBtn.setAttribute('aria-label', '關閉匯入面板');
    closeBtn.appendChild(createCodicon('codicon-close'));
    closeBtn.addEventListener('click', closeForm);
    head.appendChild(headTitle);
    head.appendChild(closeBtn);
    panel.appendChild(head);

    const list = document.createElement('div');
    list.className = 'agy-as-import-list';

    if (chromeProfiles.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'agy-as-empty';
      empty.textContent = '未偵測到本機 Google Chrome 設定檔。';
      list.appendChild(empty);
    } else {
      chromeProfiles.forEach((p, i) => {
        const item = document.createElement('div');
        item.className = 'agy-as-import-item';

        const av = document.createElement('div');
        av.className = 'agy-as-avatar';
        av.style.width = '26px';
        av.style.height = '26px';
        av.style.fontSize = '11px';
        av.style.background = NORD_COLORS[i % NORD_COLORS.length];
        av.textContent = getInitial(p.name, p.email);

        const meta = document.createElement('div');
        meta.className = 'agy-as-import-meta';
        const nm = document.createElement('div');
        nm.className = 'agy-as-import-name';
        nm.textContent = `${p.name} (${p.dir})`;
        const em = document.createElement('div');
        em.className = 'agy-as-import-email';
        em.textContent = p.email || '此設定檔未登入 Google';
        meta.appendChild(nm);
        meta.appendChild(em);

        item.appendChild(av);
        item.appendChild(meta);

        if (p.email) {
          const exists = !!findAccountByEmail(p.email);
          if (exists) {
            const badge = document.createElement('span');
            badge.className = 'agy-as-tag is-live';
            badge.textContent = '已加入';
            item.appendChild(badge);
          } else {
            const addOne = document.createElement('button');
            addOne.type = 'button';
            addOne.className = 'agy-as-mini-btn';
            addOne.textContent = '＋ 加入';
            addOne.addEventListener('click', () => {
              importChromeProfile(p);
              renderPopover();
              emitStateChange();
              showToast(`已匯入 ${p.name} (${p.email})`);
            });
            item.appendChild(addOne);
          }
        }
        list.appendChild(item);
      });
    }

    panel.appendChild(list);

    const unimported = getUnimportedChromeProfiles();
    const actions = document.createElement('div');
    actions.className = 'agy-as-form-actions';

    const autoCheckLabel = document.createElement('label');
    autoCheckLabel.className = 'agy-as-check-row';
    const autoCheck = document.createElement('input');
    autoCheck.type = 'checkbox';
    autoCheck.checked = store.autoOpenChrome !== false;
    autoCheck.addEventListener('change', () => {
      store.autoOpenChrome = autoCheck.checked;
      saveStore(store);
    });
    const autoCheckSpan = document.createElement('span');
    autoCheckSpan.textContent = '切換時自動開啟 Chrome';
    autoCheckLabel.appendChild(autoCheck);
    autoCheckLabel.appendChild(autoCheckSpan);
    actions.appendChild(autoCheckLabel);

    const autoCloseCheckLabel = document.createElement('label');
    autoCloseCheckLabel.className = 'agy-as-check-row';
    const autoCloseCheck = document.createElement('input');
    autoCloseCheck.type = 'checkbox';
    autoCloseCheck.checked = store.autoCloseAuthChrome !== false;
    autoCloseCheck.addEventListener('change', () => {
      store.autoCloseAuthChrome = autoCloseCheck.checked;
      saveStore(store);
    });
    const autoCloseSpan = document.createElement('span');
    autoCloseSpan.textContent = '認證後自動關閉小視窗';
    autoCloseCheckLabel.appendChild(autoCloseCheck);
    autoCloseCheckLabel.appendChild(autoCloseSpan);
    panel.appendChild(autoCloseCheckLabel);

    if (unimported.length > 0) {
      const importAllBtn = document.createElement('button');
      importAllBtn.type = 'button';
      importAllBtn.className = 'agy-as-pill-btn is-primary';
      importAllBtn.textContent = `一鍵匯入 (${unimported.length})`;
      importAllBtn.addEventListener('click', () => {
        let count = 0;
        unimported.forEach((p) => {
          if (importChromeProfile(p)) count += 1;
        });
        closeForm();
        emitStateChange();
        showToast(`已從 Chrome 匯入 ${count} 組帳號`);
      });
      actions.appendChild(importAllBtn);
    }

    panel.appendChild(actions);
    container.appendChild(panel);
  }

  function renderForm(container) {
    if (formMode === 'import') {
      renderImportDrawer(container);
      return;
    }
    const editingAcc = formMode === 'edit'
      ? store.accounts.find((a) => a.id === editingId)
      : null;

    if (!formDraft) {
      formDraft = {
        name: editingAcc ? (editingAcc.name || '') : '',
        email: editingAcc ? (editingAcc.email || '') : '',
        tag: editingAcc ? (editingAcc.tag || '') : '',
        color: editingAcc ? (editingAcc.color || pickNextColor(store.accounts)) : pickNextColor(store.accounts),
        chromeProfileDir: editingAcc ? (editingAcc.chromeProfileDir || '') : ''
      };
    }

    let selectedColor = formDraft.color;
    let selectedTag = formDraft.tag;

    const form = document.createElement('form');
    form.className = 'agy-as-form';

    const head = document.createElement('div');
    head.className = 'agy-as-form-head';
    const headTitle = document.createElement('span');
    headTitle.textContent = formMode === 'edit' ? '編輯帳號資料' : '新增 Google 帳號';
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'agy-as-icon-btn';
    closeBtn.setAttribute('aria-label', '關閉表單');
    closeBtn.appendChild(createCodicon('codicon-close'));
    closeBtn.addEventListener('click', closeForm);
    head.appendChild(headTitle);
    head.appendChild(closeBtn);
    form.appendChild(head);

    const mkField = (labelText, id, placeholder, value, type = 'text') => {
      const wrap = document.createElement('div');
      wrap.className = 'agy-as-field';
      const lbl = document.createElement('label');
      lbl.className = 'agy-as-label';
      lbl.setAttribute('for', id);
      lbl.textContent = labelText;
      const input = document.createElement('input');
      input.className = 'agy-as-input';
      input.id = id;
      input.type = type;
      input.placeholder = placeholder;
      input.value = value || '';
      wrap.appendChild(lbl);
      wrap.appendChild(input);
      return { wrap, input };
    };

    const nameField = mkField('顯示名稱', 'agy-as-input-name', '例如：個人主力、公司信箱', formDraft.name);
    const emailField = mkField('Google 信箱', 'agy-as-input-email', 'name@gmail.com', formDraft.email, 'email');
    const tagField = mkField('標籤（選填）', 'agy-as-input-tag', '主力 / 工作 / 個人 / 專案', selectedTag);

    nameField.input.addEventListener('input', () => {
      if (formDraft) formDraft.name = nameField.input.value;
    });
    emailField.input.addEventListener('input', () => {
      if (formDraft) formDraft.email = emailField.input.value;
    });

    const presetRow = document.createElement('div');
    presetRow.className = 'agy-as-preset-row';
    const presetChips = [];
    TAG_PRESETS.forEach((preset) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'agy-as-preset-chip';
      chip.textContent = preset;
      if (selectedTag === preset) chip.classList.add('is-selected');
      chip.addEventListener('click', () => {
        selectedTag = preset;
        if (formDraft) formDraft.tag = preset;
        tagField.input.value = preset;
        presetChips.forEach((c) => c.classList.toggle('is-selected', c.textContent === preset));
      });
      presetChips.push(chip);
      presetRow.appendChild(chip);
    });
    tagField.input.addEventListener('input', () => {
      const val = tagField.input.value.trim();
      if (formDraft) formDraft.tag = tagField.input.value;
      presetChips.forEach((c) => c.classList.toggle('is-selected', c.textContent === val));
    });
    tagField.wrap.appendChild(presetRow);

    const colorWrap = document.createElement('div');
    colorWrap.className = 'agy-as-field';
    const colorLbl = document.createElement('span');
    colorLbl.className = 'agy-as-label';
    colorLbl.textContent = '頭像色票';
    const colorRow = document.createElement('div');
    colorRow.className = 'agy-as-color-row';

    const previewAvatar = document.createElement('div');
    previewAvatar.className = 'agy-as-avatar';
    previewAvatar.style.width = '26px';
    previewAvatar.style.height = '26px';
    previewAvatar.style.fontSize = '11px';
    const updatePreview = () => {
      previewAvatar.style.background = selectedColor;
      previewAvatar.textContent = getInitial(nameField.input.value, emailField.input.value);
    };
    nameField.input.addEventListener('input', updatePreview);
    emailField.input.addEventListener('input', updatePreview);

    const swatches = document.createElement('div');
    swatches.className = 'agy-as-swatches';
    const swatchBtns = [];
    NORD_COLORS.forEach((c) => {
      const sw = document.createElement('button');
      sw.type = 'button';
      sw.className = 'agy-as-swatch';
      sw.style.background = c;
      if (c.toUpperCase() === (selectedColor || '').toUpperCase()) sw.classList.add('is-selected');
      sw.addEventListener('click', () => {
        selectedColor = c;
        if (formDraft) formDraft.color = c;
        swatchBtns.forEach((b) => b.classList.toggle('is-selected', b === sw));
        updatePreview();
      });
      swatchBtns.push(sw);
      swatches.appendChild(sw);
    });
    updatePreview();

    colorRow.appendChild(previewAvatar);
    colorRow.appendChild(swatches);
    colorWrap.appendChild(colorLbl);
    colorWrap.appendChild(colorRow);

    const copyLabel = document.createElement('label');
    copyLabel.className = 'agy-as-check-row';
    const copyCheck = document.createElement('input');
    copyCheck.type = 'checkbox';
    copyCheck.checked = store.autoCopyEmail !== false;
    copyCheck.addEventListener('change', () => {
      store.autoCopyEmail = copyCheck.checked;
      saveStore(store);
    });
    const copyTextSpan = document.createElement('span');
    copyTextSpan.textContent = '切換時自動複製目標信箱（方便貼上登入）';
    copyLabel.appendChild(copyCheck);
    copyLabel.appendChild(copyTextSpan);

    const chromeWrap = document.createElement('div');
    chromeWrap.className = 'agy-as-field';
    const chromeLbl = document.createElement('label');
    chromeLbl.className = 'agy-as-label';
    chromeLbl.setAttribute('for', 'agy-as-input-chrome');
    chromeLbl.textContent = '對應 Chrome 設定檔';
    const chromeSelect = document.createElement('select');
    chromeSelect.className = 'agy-as-select';
    chromeSelect.id = 'agy-as-input-chrome';

    const addOption = (val, text) => {
      const opt = document.createElement('option');
      opt.value = val;
      opt.textContent = text;
      chromeSelect.appendChild(opt);
    };
    addOption('', '自動依 Gmail 信箱對應');
    addOption('__none__', '不自動開啟 Chrome');
    chromeProfiles.forEach((p) => {
      addOption(p.dir, `${p.name}${p.email ? ` (${p.email})` : ''} · ${p.dir}`);
    });
    chromeSelect.value = formDraft.chromeProfileDir || '';
    chromeSelect.addEventListener('change', () => {
      if (formDraft) formDraft.chromeProfileDir = chromeSelect.value;
    });
    chromeWrap.appendChild(chromeLbl);
    chromeWrap.appendChild(chromeSelect);

    const openChromeLabel = document.createElement('label');
    openChromeLabel.className = 'agy-as-check-row';
    const openChromeCheck = document.createElement('input');
    openChromeCheck.type = 'checkbox';
    openChromeCheck.checked = store.autoOpenChrome !== false;
    openChromeCheck.addEventListener('change', () => {
      store.autoOpenChrome = openChromeCheck.checked;
      saveStore(store);
    });
    const openChromeSpan = document.createElement('span');
    openChromeSpan.textContent = '切換時自動開啟對應 Chrome 設定檔';
    openChromeLabel.appendChild(openChromeCheck);
    openChromeLabel.appendChild(openChromeSpan);

    const closeChromeLabel = document.createElement('label');
    closeChromeLabel.className = 'agy-as-check-row';
    const closeChromeCheck = document.createElement('input');
    closeChromeCheck.type = 'checkbox';
    closeChromeCheck.checked = store.autoCloseAuthChrome !== false;
    closeChromeCheck.addEventListener('change', () => {
      store.autoCloseAuthChrome = closeChromeCheck.checked;
      saveStore(store);
    });
    const closeChromeSpan = document.createElement('span');
    closeChromeSpan.textContent = '認證後自動關閉右側小視窗並回焦 IDE';
    closeChromeLabel.appendChild(closeChromeCheck);
    closeChromeLabel.appendChild(closeChromeSpan);

    const errorEl = document.createElement('div');
    errorEl.className = 'agy-as-form-error';
    errorEl.style.display = 'none';

    const actions = document.createElement('div');
    actions.className = 'agy-as-form-actions';

    if (formMode === 'edit' && editingAcc) {
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'agy-as-danger-btn';
      const syncDelBtn = () => {
        const confirming = deleteConfirmId === editingAcc.id;
        delBtn.textContent = confirming ? '確認刪除？' : '刪除';
        delBtn.classList.toggle('is-confirm', confirming);
      };
      syncDelBtn();
      delBtn.addEventListener('click', () => {
        if (deleteConfirmId === editingAcc.id) {
          store.accounts = store.accounts.filter((a) => a.id !== editingAcc.id);
          saveStore(store);
          closeForm();
          emitStateChange();
          showToast(`已刪除 ${editingAcc.name || editingAcc.email}`);
          return;
        }
        deleteConfirmId = editingAcc.id;
        syncDelBtn();
        if (deleteConfirmTimer) clearTimeout(deleteConfirmTimer);
        deleteConfirmTimer = setTimeout(() => {
          deleteConfirmId = null;
          if (isOpenState && formMode === 'edit') syncDelBtn();
        }, 3000);
      });
      actions.appendChild(delBtn);
    }

    const rightBtns = document.createElement('div');
    rightBtns.className = 'agy-as-form-actions-right';

    const saveRecord = () => {
      const email = emailField.input.value.trim();
      const name = nameField.input.value.trim() || email.split('@')[0] || 'Google 帳號';
      const tag = tagField.input.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        errorEl.textContent = '請輸入有效的 Google 信箱格式';
        errorEl.style.display = 'block';
        emailField.input.focus();
        return null;
      }
      const dup = store.accounts.find(
        (a) => a.email.toLowerCase() === email.toLowerCase() && a.id !== editingId
      );
      if (dup) {
        errorEl.textContent = '此信箱已存在於帳號清單中';
        errorEl.style.display = 'block';
        emailField.input.focus();
        return null;
      }

      if (formMode === 'edit' && editingAcc) {
        editingAcc.name = name;
        editingAcc.email = email;
        editingAcc.tag = tag;
        editingAcc.color = selectedColor;
        editingAcc.chromeProfileDir = chromeSelect.value;
        saveStore(store);
        closeForm();
        emitStateChange();
        showToast(`已更新 ${name}`);
        return editingAcc;
      }

      const created = {
        id: `acc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        name,
        email,
        tag,
        color: selectedColor,
        chromeProfileDir: chromeSelect.value,
        lastUsedAt: 0
      };
      store.accounts.push(created);
      saveStore(store);
      closeForm();
      emitStateChange();
      return created;
    };

    const saveBtn = document.createElement('button');
    saveBtn.type = 'submit';
    saveBtn.className = formMode === 'edit' ? 'agy-as-pill-btn is-primary' : 'agy-as-pill-btn';
    saveBtn.textContent = '儲存';
    rightBtns.appendChild(saveBtn);

    if (formMode === 'add') {
      const saveAndSwitchBtn = document.createElement('button');
      saveAndSwitchBtn.type = 'button';
      saveAndSwitchBtn.className = 'agy-as-pill-btn is-primary';
      saveAndSwitchBtn.textContent = '儲存並切換';
      saveAndSwitchBtn.addEventListener('click', () => {
        const created = saveRecord();
        if (created) {
          handleSelectAccount(created);
        }
      });
      rightBtns.appendChild(saveAndSwitchBtn);
    }

    actions.appendChild(rightBtns);

    form.appendChild(nameField.wrap);
    form.appendChild(emailField.wrap);
    form.appendChild(tagField.wrap);
    form.appendChild(colorWrap);
    form.appendChild(chromeWrap);
    form.appendChild(copyLabel);
    form.appendChild(openChromeLabel);
    form.appendChild(closeChromeLabel);
    form.appendChild(errorEl);
    form.appendChild(actions);

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      saveRecord();
    });

    container.appendChild(form);
  }

  function renderPopover() {
    if (!popoverEl) return;
    popoverEl.textContent = '';

    // Header
    const header = document.createElement('div');
    header.className = 'agy-as-header';

    const titleWrap = document.createElement('div');
    titleWrap.className = 'agy-as-title-wrap';
    const title = document.createElement('span');
    title.className = 'agy-as-title';
    title.textContent = 'Google 帳號';
    const kbd = document.createElement('span');
    kbd.className = 'agy-as-kbd';
    kbd.textContent = 'Ctrl+Alt+A';
    titleWrap.appendChild(title);
    titleWrap.appendChild(kbd);

    const headerActions = document.createElement('div');
    headerActions.className = 'agy-as-header-actions';

    const searchBtn = document.createElement('button');
    searchBtn.type = 'button';
    searchBtn.className = 'agy-as-icon-btn';
    if (searchOpen) searchBtn.classList.add('is-active');
    searchBtn.setAttribute('aria-label', '搜尋帳號');
    searchBtn.title = '搜尋帳號';
    searchBtn.appendChild(createCodicon('codicon-search'));
    searchBtn.addEventListener('click', () => {
      searchOpen = !searchOpen;
      if (!searchOpen) searchQuery = '';
      renderPopover();
      if (searchOpen) {
        const inp = popoverEl.querySelector('.agy-as-search-input');
        if (inp instanceof HTMLElement) inp.focus();
      }
    });

    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'agy-as-pill-btn';
    addBtn.textContent = '＋ 新增';
    addBtn.addEventListener('click', () => {
      if (formMode === 'add') {
        closeForm();
      } else {
        openForm('add');
      }
    });

    headerActions.appendChild(searchBtn);
    if (chromeProfiles.length > 0) {
      const importBtn = document.createElement('button');
      importBtn.type = 'button';
      importBtn.className = 'agy-as-icon-btn';
      if (formMode === 'import') importBtn.classList.add('is-active');
      importBtn.setAttribute('aria-label', '從 Chrome 設定檔匯入');
      importBtn.title = '從 Chrome 設定檔匯入帳號';
      importBtn.appendChild(createCodicon('codicon-cloud-download'));
      const unimportedCount = getUnimportedChromeProfiles().length;
      if (unimportedCount > 0) {
        const badge = document.createElement('span');
        badge.className = 'agy-as-btn-badge';
        badge.textContent = String(unimportedCount);
        importBtn.appendChild(badge);
      }
      importBtn.addEventListener('click', () => {
        if (formMode === 'import') {
          closeForm();
        } else {
          openForm('import');
        }
      });
      headerActions.appendChild(importBtn);
    }
    headerActions.appendChild(addBtn);
    header.appendChild(titleWrap);
    header.appendChild(headerActions);
    popoverEl.appendChild(header);

    // Search bar
    if (searchOpen || store.accounts.length >= 4) {
      const searchWrap = document.createElement('div');
      searchWrap.className = 'agy-as-search-wrap';
      const searchInput = document.createElement('input');
      searchInput.className = 'agy-as-search-input';
      searchInput.type = 'text';
      searchInput.placeholder = '搜尋名稱、信箱或標籤...';
      searchInput.value = searchQuery;
      searchInput.addEventListener('input', () => {
        searchQuery = searchInput.value;
        kbdIndex = 0;
        renderListInto(listEl);
      });
      searchWrap.appendChild(searchInput);
      popoverEl.appendChild(searchWrap);
    }

    // Switching Banner
    if (pendingSwitch) {
      const banner = document.createElement('div');
      banner.className = 'agy-as-banner';
      if (pendingSwitch.status === 'done') banner.classList.add('is-done');

      const top = document.createElement('div');
      top.className = 'agy-as-banner-top';
      const dot = document.createElement('span');
      dot.className = 'agy-as-pulse-dot';
      const topText = document.createElement('span');
      topText.textContent = pendingSwitch.status === 'done'
        ? `已完成切換：${pendingSwitch.targetName}`
        : `正在切換至 ${pendingSwitch.targetName}`;
      top.appendChild(dot);
      top.appendChild(topText);

      const sub = document.createElement('div');
      sub.className = 'agy-as-banner-sub';
      sub.textContent = pendingSwitch.status === 'done'
        ? `目前登入帳號：${pendingSwitch.targetEmail}`
        : `目標信箱 ${pendingSwitch.targetEmail} 已複製，請點擊左側 Agent 面板的「Continue with Google」並於瀏覽器選擇該帳號。`;

      const bActions = document.createElement('div');
      bActions.className = 'agy-as-banner-actions';
      if (pendingSwitch.status === 'switching') {
        const retryBtn = document.createElement('button');
        retryBtn.type = 'button';
        retryBtn.className = 'agy-as-mini-btn';
        retryBtn.textContent = '顯示登入頁';
        retryBtn.addEventListener('click', () => {
          closePopover();
          triggerBridge(BRIDGE_IDS.signIn);
          renderSwitchPill();
        });
        bActions.appendChild(retryBtn);
      }
      const dismissBtn = document.createElement('button');
      dismissBtn.type = 'button';
      dismissBtn.className = 'agy-as-mini-btn';
      dismissBtn.textContent = '關閉';
      dismissBtn.addEventListener('click', () => {
        pendingSwitch = null;
        renderPopover();
        emitStateChange();
      });
      bActions.appendChild(dismissBtn);

      banner.appendChild(top);
      banner.appendChild(sub);
      banner.appendChild(bActions);
      popoverEl.appendChild(banner);
    }

    // List
    const listEl = document.createElement('div');
    listEl.className = 'agy-as-list';
    renderListInto(listEl);
    popoverEl.appendChild(listEl);

    // Inline Form
    if (formMode) {
      renderForm(popoverEl);
    }

    // Footer
    const footer = document.createElement('div');
    footer.className = 'agy-as-footer';

    const footerLeft = document.createElement('div');
    footerLeft.className = 'agy-as-footer-actions';

    const nativeBtn = document.createElement('button');
    nativeBtn.type = 'button';
    nativeBtn.className = 'agy-as-mini-btn';
    nativeBtn.textContent = '原生選單';
    nativeBtn.addEventListener('click', () => {
      closePopover();
      triggerBridge(BRIDGE_IDS.statusMenu);
    });

    const authBtn = document.createElement('button');
    authBtn.type = 'button';
    authBtn.className = 'agy-as-mini-btn';
    authBtn.textContent = liveEmail ? '登出' : '立即登入';
    authBtn.addEventListener('click', () => {
      closePopover();
      triggerBridge(liveEmail ? BRIDGE_IDS.signOut : BRIDGE_IDS.signIn);
    });

    footerLeft.appendChild(nativeBtn);
    footerLeft.appendChild(authBtn);

    const footerRight = document.createElement('span');
    footerRight.textContent = `${store.accounts.length} 組帳號 · ↑↓ Enter`;

    footer.appendChild(footerLeft);
    footer.appendChild(footerRight);
    popoverEl.appendChild(footer);
  }

  function renderListInto(listEl) {
    if (!listEl) return;
    listEl.textContent = '';

    const items = getFilteredAccounts();
    if (items.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'agy-as-empty';
      empty.textContent = store.accounts.length === 0
        ? '尚未登錄其他 Google 帳號，點擊右上角「＋ 新增」即可快速切換。'
        : '找不到符合條件的帳號。';
      listEl.appendChild(empty);
      return;
    }

    if (kbdIndex >= items.length) kbdIndex = items.length - 1;

    items.forEach((acc, idx) => {
      const isLive = !!(liveEmail && acc.email.toLowerCase() === liveEmail.toLowerCase());
      const row = document.createElement('div');
      row.className = 'agy-as-row';
      if (isLive) row.classList.add('is-active');
      if (idx === kbdIndex) row.classList.add('is-kbd-focus');
      row.setAttribute('role', 'button');
      row.setAttribute('tabindex', '0');

      const avatar = document.createElement('div');
      avatar.className = 'agy-as-avatar';
      avatar.style.background = acc.color || NORD_COLORS[0];
      avatar.textContent = getInitial(acc.name, acc.email);

      const info = document.createElement('div');
      info.className = 'agy-as-info';

      const nameLine = document.createElement('div');
      nameLine.className = 'agy-as-name-line';

      const nameSpan = document.createElement('span');
      nameSpan.className = 'agy-as-name';
      nameSpan.textContent = acc.name || acc.email;
      nameLine.appendChild(nameSpan);

      if (isLive) {
        const liveTag = document.createElement('span');
        liveTag.className = 'agy-as-tag is-live';
        liveTag.textContent = '使用中';
        nameLine.appendChild(liveTag);
      } else if (acc.tag) {
        const tag = document.createElement('span');
        tag.className = 'agy-as-tag';
        tag.textContent = acc.tag;
        nameLine.appendChild(tag);
      }

      const matchedChrome = resolveChromeProfile(acc);
      const emailSpan = document.createElement('div');
      emailSpan.className = 'agy-as-email';
      emailSpan.textContent = matchedChrome
        ? `${acc.email} · Chrome: ${matchedChrome.name}`
        : acc.email;

      info.appendChild(nameLine);
      info.appendChild(emailSpan);

      const rowActions = document.createElement('div');
      rowActions.className = 'agy-as-row-actions';

      const mkRowBtn = (codicon, title, onClick) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'agy-as-row-btn';
        b.title = title;
        b.setAttribute('aria-label', title);
        b.appendChild(createCodicon(codicon));
        b.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          onClick();
        });
        return b;
      };

      if (matchedChrome) {
        rowActions.appendChild(mkRowBtn('codicon-globe', `開啟 Chrome「${matchedChrome.name}」`, () => {
          if (openChromeProfile(matchedChrome)) {
            showToast(`已喚起 Chrome「${matchedChrome.name}」`);
          }
        }));
      }

      rowActions.appendChild(mkRowBtn('codicon-copy', '複製信箱', async () => {
        const ok = await copyText(acc.email);
        showToast(ok ? `已複製 ${acc.email}` : '複製失敗');
      }));

      if (store.accounts.length >= 2 && !searchQuery.trim()) {
        if (idx > 0) {
          rowActions.appendChild(mkRowBtn('codicon-arrow-up', '上移', () => moveAccount(acc.id, -1)));
        }
        if (idx < store.accounts.length - 1) {
          rowActions.appendChild(mkRowBtn('codicon-arrow-down', '下移', () => moveAccount(acc.id, 1)));
        }
      }

      rowActions.appendChild(mkRowBtn('codicon-edit', '編輯帳號', () => openForm('edit', acc)));

      row.appendChild(avatar);
      row.appendChild(info);
      row.appendChild(rowActions);

      row.addEventListener('click', () => handleSelectAccount(acc));
      row.addEventListener('mouseenter', () => {
        kbdIndex = idx;
      });

      listEl.appendChild(row);
    });
  }

  function ensurePopoverMounted() {
    if (popoverEl && document.body.contains(popoverEl)) return;
    popoverEl = document.createElement('section');
    popoverEl.id = POPOVER_ID;
    popoverEl.setAttribute('role', 'dialog');
    popoverEl.setAttribute('aria-label', 'Google 帳號切換器');
    document.body.appendChild(popoverEl);
  }

  function positionPopover(anchorEl) {
    if (!popoverEl) return;
    const statusbar = document.querySelector('.monaco-workbench .part.statusbar');
    const bottomPx = statusbar && statusbar.offsetParent !== null
      ? Math.round(statusbar.getBoundingClientRect().height) + 8
      : 12;

    if (anchorEl instanceof HTMLElement) {
      const rect = anchorEl.getBoundingClientRect();
      const fromBottom = Math.max(bottomPx, Math.round(window.innerHeight - rect.bottom));
      popoverEl.style.bottom = `${Math.min(fromBottom, Math.max(bottomPx, window.innerHeight - 240))}px`;
      popoverEl.style.left = `${Math.max(48, Math.round(rect.right) + 6)}px`;
    } else {
      popoverEl.style.bottom = `${bottomPx}px`;
      popoverEl.style.left = '48px';
    }
  }

  function openPopover(anchorEl) {
    injectStyle();
    ensurePopoverMounted();
    readChromeProfilesFromBridge();
    syncLiveEmail(false);
    positionPopover(anchorEl);
    isOpenState = true;
    renderSwitchPill();
    kbdIndex = Math.max(0, store.accounts.findIndex((a) => liveEmail && a.email.toLowerCase() === liveEmail.toLowerCase()));
    renderPopover();
    requestAnimationFrame(() => {
      if (popoverEl) popoverEl.classList.add('is-open');
    });
    emitPopoverChange();
    emitStateChange();
  }

  function closePopover() {
    if (!isOpenState) return;
    isOpenState = false;
    formMode = null;
    editingId = null;
    formDraft = null;
    deleteConfirmId = null;
    if (popoverEl) popoverEl.classList.remove('is-open');
    renderSwitchPill();
    emitPopoverChange();
    emitStateChange();
  }

  function togglePopover(anchorEl) {
    if (isOpenState) {
      closePopover();
    } else {
      openPopover(anchorEl);
    }
  }

  window.__agyAccountSwitcher = {
    open: openPopover,
    close: closePopover,
    toggle: togglePopover,
    isOpen: () => isOpenState,
    getState: getPublicState
  };

  // 全域快捷鍵與鍵盤導覽
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.altKey && !e.shiftKey && (e.key === 'a' || e.key === 'A' || e.code === 'KeyA')) {
      e.preventDefault();
      e.stopPropagation();
      lastKeyToggleAt = Date.now();
      const railBtn = document.querySelector('#agy-left-workflow-rail [data-agy-id="account-switcher"]');
      togglePopover(railBtn);
      return;
    }

    if (!isOpenState) return;

    const active = document.activeElement;
    const isTyping = active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement;

    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      if (formMode) {
        closeForm();
      } else {
        closePopover();
      }
      return;
    }

    if (formMode) return;

    const items = getFilteredAccounts();
    if (e.key === 'ArrowDown' && items.length > 0) {
      e.preventDefault();
      kbdIndex = (kbdIndex + 1) % items.length;
      renderPopover();
      return;
    }
    if (e.key === 'ArrowUp' && items.length > 0) {
      e.preventDefault();
      kbdIndex = (kbdIndex - 1 + items.length) % items.length;
      renderPopover();
      return;
    }
    if (e.key === 'Enter' && !isTyping && kbdIndex >= 0 && items[kbdIndex]) {
      e.preventDefault();
      handleSelectAccount(items[kbdIndex]);
      return;
    }
    if (!isTyping && !e.ctrlKey && !e.altKey && !e.metaKey && /^[1-9]$/.test(e.key)) {
      const idx = Number(e.key) - 1;
      if (items[idx]) {
        e.preventDefault();
        handleSelectAccount(items[idx]);
      }
    }
  }, true);

  // 點擊外部關閉
  document.addEventListener('mousedown', (e) => {
    if (!isOpenState) return;
    const target = e.target;
    if (!(target instanceof Node)) return;
    if (popoverEl && popoverEl.contains(target)) return;
    const railBtn = document.querySelector('#agy-left-workflow-rail [data-agy-id="account-switcher"]');
    if (railBtn && railBtn.contains(target)) return;
    closePopover();
  }, true);

  // 多視窗 localStorage 同步
  window.addEventListener('storage', (e) => {
    if (e.key !== STORAGE_KEY) return;
    store = loadStore();
    refreshOpenUi(false);
    emitStateChange();
  });

  function mountObservers() {
    injectStyle();
    readChromeProfilesFromBridge();
    syncLiveEmail(false);

    let syncScheduled = false;
    const scheduleSync = () => {
      if (syncScheduled) return;
      syncScheduled = true;
      requestAnimationFrame(() => {
        syncScheduled = false;
        syncLiveEmail(true);

        // 監聽命令面板觸發的 bridgeOpenTrigger
        const triggerEl = document.getElementById(BRIDGE_IDS.openTrigger);
        if (triggerEl) {
          const a = triggerEl.querySelector('a');
          const sig = (a && a.getAttribute('aria-label')) || triggerEl.getAttribute('aria-label') || '';
          if (sig && sig.includes('agy-open-trigger:') && sig !== lastBridgeTriggerVal) {
            const firstInit = !lastBridgeTriggerVal;
            lastBridgeTriggerVal = sig;
            if (!firstInit && Date.now() - lastKeyToggleAt > 250) {
              const railBtn = document.querySelector('#agy-left-workflow-rail [data-agy-id="account-switcher"]');
              togglePopover(railBtn);
            }
          }
        }
      });
    };

    const statusbar = document.querySelector('.monaco-workbench .part.statusbar');
    if (statusbar) {
      const obs = new MutationObserver(scheduleSync);
      obs.observe(statusbar, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['aria-label', 'title']
      });
    }

    setInterval(() => syncLiveEmail(true), 5000);
    window.addEventListener('resize', () => {
      if (isOpenState) {
        const railBtn = document.querySelector('#agy-left-workflow-rail [data-agy-id="account-switcher"]');
        positionPopover(railBtn);
      }
    });
  }

  let attempts = 0;
  const bootTimer = setInterval(() => {
    attempts += 1;
    if (document.querySelector('.monaco-workbench')) {
      clearInterval(bootTimer);
      mountObservers();
    } else if (attempts >= 60) {
      clearInterval(bootTimer);
    }
  }, 150);
})();
