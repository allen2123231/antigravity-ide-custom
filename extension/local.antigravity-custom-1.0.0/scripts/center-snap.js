(function () {
  if (window.__agyCenterSnapInstalled) return;
  window.__agyCenterSnapInstalled = true;

  const MAIN_SNAP_POINTS = [
    { ratio: 0.25, label: '25 / 75' },
    { ratio: 1 / 3, label: '33 / 67' },
    { ratio: 0.5, label: '50 / 50' },
    { ratio: 2 / 3, label: '67 / 33' },
    { ratio: 0.75, label: '75 / 25' }
  ];
  const SPLIT_SNAP_POINTS = [
    { ratio: 1 / 3, label: '33 / 67' },
    { ratio: 0.5, label: '50 / 50' },
    { ratio: 2 / 3, label: '67 / 33' }
  ];
  const ENTER_THRESHOLD = 14;
  const EXIT_THRESHOLD = 22;

  let activeDrag = null;
  let suppressSnapDuringSyntheticDrag = false;
  let guideEl = null;
  let badgeEl = null;

  function ensureOverlay() {
    if (guideEl && badgeEl) return;
    guideEl = document.createElement('div');
    guideEl.id = 'agy-center-snap-guide';
    Object.assign(guideEl.style, {
      position: 'fixed',
      width: '2px',
      background: 'linear-gradient(180deg, rgba(139,181,197,0.15) 0%, rgba(139,181,197,0.9) 15%, rgba(139,181,197,0.9) 85%, rgba(139,181,197,0.15) 100%)',
      boxShadow: '0 0 8px rgba(139,181,197,0.55)',
      pointerEvents: 'none',
      zIndex: '99999',
      display: 'none',
      transform: 'translateX(-1px)'
    });

    badgeEl = document.createElement('div');
    badgeEl.id = 'agy-center-snap-badge';
    Object.assign(badgeEl.style, {
      position: 'fixed',
      padding: '2px 8px',
      borderRadius: '999px',
      fontSize: '11px',
      fontWeight: '600',
      fontFamily: 'system-ui, -apple-system, sans-serif',
      color: '#F2F5FA',
      background: 'rgba(57, 61, 73, 0.88)',
      border: '1px solid rgba(139, 181, 197, 0.55)',
      boxShadow: '0 3px 10px rgba(0,0,0,0.35)',
      backdropFilter: 'blur(8px)',
      pointerEvents: 'none',
      zIndex: '100000',
      display: 'none',
      transform: 'translate(-50%, -50%)',
      whiteSpace: 'nowrap'
    });

    document.body.appendChild(guideEl);
    document.body.appendChild(badgeEl);
  }

  function hideOverlay() {
    if (guideEl) guideEl.style.display = 'none';
    if (badgeEl) badgeEl.style.display = 'none';
  }

  function showOverlay(stop, guideRect) {
    ensureOverlay();
    const isLight = document.body.classList.contains('vscode-light') || !!document.querySelector('.monaco-workbench.vs');
    if (isLight) {
      guideEl.style.background = 'linear-gradient(180deg, rgba(58,148,197,0.15) 0%, rgba(58,148,197,0.92) 15%, rgba(58,148,197,0.92) 85%, rgba(58,148,197,0.15) 100%)';
      guideEl.style.boxShadow = '0 0 8px rgba(58,148,197,0.42)';
      badgeEl.style.color = '#2D353B';
      badgeEl.style.background = 'rgba(253, 246, 227, 0.94)';
      badgeEl.style.border = '1px solid rgba(58, 148, 197, 0.55)';
      badgeEl.style.boxShadow = '0 3px 10px rgba(60, 71, 77, 0.16)';
    } else {
      guideEl.style.background = 'linear-gradient(180deg, rgba(139,181,197,0.15) 0%, rgba(139,181,197,0.9) 15%, rgba(139,181,197,0.9) 85%, rgba(139,181,197,0.15) 100%)';
      guideEl.style.boxShadow = '0 0 8px rgba(139,181,197,0.55)';
      badgeEl.style.color = '#F2F5FA';
      badgeEl.style.background = 'rgba(57, 61, 73, 0.88)';
      badgeEl.style.border = '1px solid rgba(139, 181, 197, 0.55)';
      badgeEl.style.boxShadow = '0 3px 10px rgba(0,0,0,0.35)';
    }
    const top = Math.round(guideRect.top + 32);
    const height = Math.max(40, Math.round(guideRect.height - 36));
    guideEl.style.left = `${stop.x}px`;
    guideEl.style.top = `${top}px`;
    guideEl.style.height = `${height}px`;
    guideEl.style.display = 'block';

    badgeEl.textContent = stop.label;
    badgeEl.style.left = `${stop.x}px`;
    badgeEl.style.top = `${Math.round(top + 22)}px`;
    badgeEl.style.display = 'block';
  }

  function endDrag() {
    activeDrag = null;
    hideOverlay();
  }

  function buildStops(leftEdge, rightEdge, seamX, clickX, points) {
    const totalW = rightEdge - leftEdge;
    const grabOffset = clickX - seamX;
    return points.map(sp => {
      const x = Math.round(leftEdge + totalW * sp.ratio);
      return {
        x,
        targetX: x + grabOffset,
        label: sp.label
      };
    });
  }

  function computeMainLeftCardBounds(auxRect, edRect, wb) {
    const railEl = document.getElementById('agy-left-workflow-rail');
    const railW = railEl ? Math.round(railEl.getBoundingClientRect().width || 48) : 0;
    const cardRight = edRect.right - 6;
    const baseLeft = auxRect.left + railW;

    const pcState = window.__agyProjectConversations && typeof window.__agyProjectConversations.getState === 'function'
      ? window.__agyProjectConversations.getState()
      : null;
    const isDockedNow = !!(wb && wb.classList.contains('agy-pc-docked'));
    const isDrawerOpen = isDockedNow || !!(pcState && pcState.isOpen);

    let dockW = wb ? parseInt(wb.style.getPropertyValue('--agy-pc-dock-width'), 10) : NaN;
    if (!Number.isFinite(dockW)) {
      const drawerEl = document.getElementById('agy-pc-drawer');
      const drawerRect = drawerEl ? drawerEl.getBoundingClientRect() : null;
      dockW = drawerRect && drawerRect.width >= 200 ? Math.round(drawerRect.width) : 248;
    }
    dockW = Math.max(200, Math.min(340, dockW));

    const auxComp = document.querySelector('.monaco-workbench .part.auxiliarybar > .content > .composite');
    const dockedLeft = isDockedNow && auxComp
      ? Math.round(auxComp.getBoundingClientRect().left)
      : baseLeft + dockW + 6;

    return { baseLeft, cardRight, isDrawerOpen, dockedLeft };
  }

  function buildMainLeftAuxStops(auxRect, edRect, wb, clickX) {
    const { baseLeft, cardRight, isDrawerOpen, dockedLeft } = computeMainLeftCardBounds(auxRect, edRect, wb);
    const grabOffset = clickX - auxRect.right;

    const stops = [];
    for (const sp of MAIN_SNAP_POINTS) {
      const xUndocked = Math.round(baseLeft + (cardRight - baseLeft) * sp.ratio);
      let x = xUndocked;
      if (isDrawerOpen) {
        const xDocked = Math.round(dockedLeft + (cardRight - dockedLeft) * sp.ratio);
        if (xDocked - auxRect.left >= 620) {
          x = xDocked;
        }
      }
      if (x <= baseLeft + 40 || x >= cardRight - 40) continue;
      stops.push({
        x,
        targetX: x + grabOffset,
        label: sp.label
      });
    }
    return stops;
  }

  window.addEventListener('mousedown', function (e) {
    if (e.button !== 0 || suppressSnapDuringSyntheticDrag) return;
    const target = e.target;
    if (!(target instanceof Element)) return;
    const sash = target.closest('.monaco-sash.vertical');
    if (!sash) return;

    const editorEl = document.querySelector('.monaco-workbench .part.editor');
    if (!editorEl) return;
    const edRect = editorEl.getBoundingClientRect();

    // 1. Main Editor <-> AI Panel sash (works whether AI is on left or right)
    const auxEl = document.querySelector('.monaco-workbench .part.auxiliarybar');
    const wb = document.querySelector('.monaco-workbench');
    if (auxEl && (!wb || !wb.classList.contains('noauxiliarybar'))) {
      const auxRect = auxEl.getBoundingClientRect();
      if (edRect.width > 0 && auxRect.width > 0) {
        if (auxRect.left < edRect.left && Math.abs(e.pageX - auxRect.right) <= 14) {
          activeDrag = {
            stops: buildMainLeftAuxStops(auxRect, edRect, wb, e.pageX),
            guideRect: edRect,
            snappedStop: null
          };
          return;
        }
        if (auxRect.left >= edRect.right - 2 && Math.abs(e.pageX - auxRect.left) <= 14) {
          activeDrag = {
            stops: buildStops(edRect.left, auxRect.right, auxRect.left, e.pageX, MAIN_SNAP_POINTS),
            guideRect: edRect,
            snappedStop: null
          };
          return;
        }
      }
    }

    // 2. Internal Split-Editor sash inside .part.editor
    if (editorEl.contains(sash)) {
      const views = [...editorEl.querySelectorAll('.split-view-container > .split-view-view')]
        .map(v => ({ el: v, rect: v.getBoundingClientRect() }))
        .filter(v => v.rect.width > 0 && v.rect.height > 0);
      for (let i = 0; i < views.length - 1; i++) {
        const leftV = views[i].rect;
        const rightV = views[i + 1].rect;
        if (Math.abs(e.pageX - rightV.left) <= 14 && e.pageY >= leftV.top && e.pageY <= leftV.bottom) {
          const railEl = document.getElementById('agy-left-workflow-rail');
          const fullscreen = wb?.classList.contains('noauxiliarybar');
          const leftEdge = fullscreen && i === 0
            ? Math.max(leftV.left, railEl?.getBoundingClientRect().right ?? edRect.left + 48)
            : leftV.left;
          const rightEdge = rightV.right - (fullscreen && Math.abs(rightV.right - edRect.right) <= 1 ? 6 : 0);
          activeDrag = {
            stops: buildStops(leftEdge, rightEdge, rightV.left, e.pageX, SPLIT_SNAP_POINTS),
            guideRect: leftV,
            snappedStop: null
          };
          return;
        }
      }
    }
  }, true);

  window.addEventListener('mousemove', function (e) {
    if (!activeDrag || suppressSnapDuringSyntheticDrag) return;
    if (e.altKey) {
      activeDrag.snappedStop = null;
      hideOverlay();
      return;
    }

    if (activeDrag.snappedStop) {
      const dist = Math.abs(e.pageX - activeDrag.snappedStop.targetX);
      if (dist > EXIT_THRESHOLD) {
        activeDrag.snappedStop = null;
      }
    }

    if (!activeDrag.snappedStop) {
      let best = null;
      let bestDist = Infinity;
      for (const s of activeDrag.stops) {
        const d = Math.abs(e.pageX - s.targetX);
        if (d <= ENTER_THRESHOLD && d < bestDist) {
          best = s;
          bestDist = d;
        }
      }
      if (best) activeDrag.snappedStop = best;
    }

    if (activeDrag.snappedStop) {
      const snapX = activeDrag.snappedStop.targetX;
      try {
        Object.defineProperty(e, 'pageX', { value: snapX, configurable: true });
        Object.defineProperty(e, 'clientX', { value: snapX, configurable: true });
      } catch (_) {}
      showOverlay(activeDrag.snappedStop, activeDrag.guideRect);
    } else {
      hideOverlay();
    }
  }, true);

  window.addEventListener('mouseup', endDrag, true);
  window.addEventListener('blur', endDrag, true);

  // =========================================================================
  // 方案 B：中縫分割把手 ＋ 左右雙槽矩陣懸浮選單
  // =========================================================================

  const SPLIT_STYLE_ID = 'agy-split-switcher-style';
  const SPLIT_HANDLE_ID = 'agy-split-handle';
  const SPLIT_POPOVER_ID = 'agy-split-popover';

  function svgMaskUrl(size, pathD) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}"><path d="${pathD}"/></svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  }

  const GEMINI_MASK = svgMaskUrl(180, 'M144.248 149.062c7.5 5.626 18.75 1.876 8.437-8.437-30.937-30-24.375-112.5-62.812-112.5-38.438 0-31.875 82.5-62.813 112.5-11.25 11.25.938 14.063 8.438 8.437 29.062-19.687 27.187-54.375 54.375-54.375 27.187 0 25.312 34.688 54.375 54.375Z');
  const CODEX_MASK = svgMaskUrl(24, 'M13.798 23.976a5.7 5.7 0 0 1-2.26-.456 6.1 6.1 0 0 1-1.903-1.27 5.7 5.7 0 0 1-1.88.311 5.75 5.75 0 0 1-2.95-.79 6.2 6.2 0 0 1-2.188-2.159q-.81-1.366-.809-3.045 0-.695.19-1.51a6.4 6.4 0 0 1-1.475-2.038A5.95 5.95 0 0 1 0 10.573Q0 9.278.547 8.08q.547-1.2 1.523-2.062a5.5 5.5 0 0 1 2.307-1.223A5.7 5.7 0 0 1 5.472 2.35 6.1 6.1 0 0 1 7.565.623 5.8 5.8 0 0 1 10.206 0q1.19 0 2.26.456a6.1 6.1 0 0 1 1.903 1.27 5.7 5.7 0 0 1 1.88-.311q1.594 0 2.95.79a6 6 0 0 1 2.165 2.159q.832 1.366.832 3.045 0 .695-.19 1.51a6.3 6.3 0 0 1 1.475 2.062q.523 1.15.523 2.422a5.9 5.9 0 0 1-.547 2.493q-.547 1.2-1.546 2.086a5.4 5.4 0 0 1-2.284 1.199 5.56 5.56 0 0 1-1.118 2.445 5.9 5.9 0 0 1-2.07 1.727 5.8 5.8 0 0 1-2.64.623m-5.876-2.997q1.19 0 2.07-.504l4.472-2.589a.53.53 0 0 0 .238-.455v-2.062L8.945 18.7a.96.96 0 0 1-1.047 0l-4.496-2.613a.7.7 0 0 1-.024.168v.287q0 1.224.571 2.254a4.24 4.24 0 0 0 1.642 1.583q1.047.6 2.331.599m.238-3.908a.6.6 0 0 0 .262.072q.118 0 .238-.072l1.784-1.031-5.734-3.357q-.522-.312-.523-.935V6.545a4.3 4.3 0 0 0-1.903 1.63 4.25 4.25 0 0 0-.714 2.398q0 1.176.595 2.254.594 1.08 1.546 1.63zm5.638 5.323q1.26 0 2.284-.576a4.3 4.3 0 0 0 1.618-1.582q.595-1.008.595-2.254v-5.179a.47.47 0 0 0-.238-.431l-1.808-1.055v6.689q0 .624-.524.935l-4.496 2.613a4.3 4.3 0 0 0 2.57.84m.904-8.776v-3.26l-2.688-1.535-2.712 1.535v3.26l2.712 1.535zM7.756 5.97q0-.623.523-.935l4.496-2.613a4.3 4.3 0 0 0-2.569-.84q-1.26 0-2.284.576A4.3 4.3 0 0 0 6.304 3.74q-.57 1.008-.57 2.254v5.155q0 .287.237.455l1.785 1.055zM19.84 17.43a4.16 4.16 0 0 0 1.88-1.63 4.33 4.33 0 0 0 .713-2.397q0-1.176-.595-2.254-.594-1.08-1.546-1.63l-4.449-2.59q-.143-.096-.261-.072a.46.46 0 0 0-.238.072L13.56 7.936l5.758 3.38a.9.9 0 0 1 .38.384q.143.216.143.528zM15.059 5.25q.524-.335 1.047 0l4.52 2.662V7.48q0-1.15-.57-2.181A4.14 4.14 0 0 0 18.46 3.62q-1.023-.623-2.379-.623-1.19 0-2.07.503L9.54 6.09a.53.53 0 0 0-.238.455v2.062z');

  function injectSplitStyle() {
    if (document.getElementById(SPLIT_STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = SPLIT_STYLE_ID;
    style.textContent = `
      #${SPLIT_HANDLE_ID}, #agy-editor-split-ear, #${SPLIT_POPOVER_ID} {
        --agy-sp-pop-bg: rgba(46, 52, 64, 0.94);
        --agy-sp-pop-shadow: 0 14px 36px rgba(0, 0, 0, 0.44), inset 0 1px 0 rgba(255, 255, 255, 0.10);
        --agy-sp-glass-bg: linear-gradient(180deg, rgba(255, 255, 255, 0.095) 0%, rgba(255, 255, 255, 0.05) 100%);
        --agy-sp-glass-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12), 0 2px 6px rgba(0, 0, 0, 0.16);
        --agy-sp-border: rgba(255, 255, 255, 0.11);
        --agy-sp-divider: rgba(255, 255, 255, 0.08);
        --agy-sp-hover: rgba(255, 255, 255, 0.06);
        --agy-sp-accent: #8BB5C5;
        --agy-sp-accent-glow: rgba(139, 181, 197, 0.22);
        --agy-sp-fg: #D8DEE9;
        --agy-sp-fg-hi: #F2F5FA;
        --agy-sp-fg-muted: #9AA3B5;
        --agy-sp-rest: rgba(216, 222, 233, 0.24);
      }

      body.vscode-light #${SPLIT_HANDLE_ID},
      body:has(.monaco-workbench.vs) #${SPLIT_HANDLE_ID},
      body.vscode-light #agy-editor-split-ear,
      body:has(.monaco-workbench.vs) #agy-editor-split-ear,
      body.vscode-light #${SPLIT_POPOVER_ID},
      body:has(.monaco-workbench.vs) #${SPLIT_POPOVER_ID} {
        --agy-sp-pop-bg: rgba(253, 246, 227, 0.96);
        --agy-sp-pop-shadow: 0 14px 36px rgba(60, 71, 77, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.85);
        --agy-sp-glass-bg: linear-gradient(180deg, rgba(255, 255, 255, 0.78) 0%, rgba(255, 255, 255, 0.48) 100%);
        --agy-sp-glass-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.85), 0 2px 6px rgba(60, 71, 77, 0.10);
        --agy-sp-border: rgba(92, 106, 114, 0.18);
        --agy-sp-divider: rgba(92, 106, 114, 0.14);
        --agy-sp-hover: rgba(92, 106, 114, 0.08);
        --agy-sp-accent: #3A94C5;
        --agy-sp-accent-glow: rgba(58, 148, 197, 0.20);
        --agy-sp-fg: #2D353B;
        --agy-sp-fg-hi: #1F262B;
        --agy-sp-fg-muted: #708089;
        --agy-sp-rest: rgba(45, 53, 59, 0.24);
      }

      #${SPLIT_HANDLE_ID} {
        position: fixed;
        width: 16px;
        height: 64px;
        transform: translate(-50%, -50%);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 2470;
        cursor: pointer;
        user-select: none;
        -webkit-app-region: no-drag;
      }

      #${SPLIT_HANDLE_ID}.is-hidden {
        display: none;
      }

      #${SPLIT_HANDLE_ID} .agy-sp-pill {
        width: 3px;
        height: 28px;
        border-radius: 999px;
        background: var(--agy-sp-rest);
        border: 1px solid transparent;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 3px;
        box-sizing: border-box;
        transition: width 150ms ease, height 150ms ease, background 150ms ease, border-color 150ms ease, box-shadow 150ms ease;
      }

      #${SPLIT_HANDLE_ID} .agy-sp-dot {
        width: 2px;
        height: 2px;
        border-radius: 999px;
        background: var(--agy-sp-fg-hi);
        opacity: 0;
        transition: opacity 140ms ease;
      }

      #${SPLIT_HANDLE_ID}:hover .agy-sp-pill,
      #${SPLIT_HANDLE_ID}.is-active .agy-sp-pill {
        width: 9px;
        height: 44px;
        background: var(--agy-sp-glass-bg);
        border-color: var(--agy-sp-accent);
        box-shadow: 0 0 12px var(--agy-sp-accent-glow), var(--agy-sp-glass-shadow);
      }

      #${SPLIT_HANDLE_ID}:hover .agy-sp-dot,
      #${SPLIT_HANDLE_ID}.is-active .agy-sp-dot {
        opacity: 0.9;
      }

      #${SPLIT_HANDLE_ID} .agy-sp-ear-icon {
        display: none;
        font-size: 12px;
        color: var(--agy-sp-accent);
        pointer-events: none;
      }

      #${SPLIT_HANDLE_ID}.is-ear-left,
      #${SPLIT_HANDLE_ID}.is-ear-right {
        width: 16px;
        height: 54px;
        transform: translate(0, -50%);
      }

      #${SPLIT_HANDLE_ID}.is-ear-right {
        transform: translate(-100%, -50%);
      }

      #${SPLIT_HANDLE_ID}.is-ear-left .agy-sp-pill,
      #${SPLIT_HANDLE_ID}.is-ear-right .agy-sp-pill {
        width: 11px;
        height: 44px;
        background: var(--agy-sp-glass-bg);
        border: 1px solid var(--agy-sp-border);
        box-shadow: var(--agy-sp-glass-shadow);
      }

      #${SPLIT_HANDLE_ID}.is-ear-left .agy-sp-pill {
        border-radius: 0 999px 999px 0;
        border-left: none;
      }

      #${SPLIT_HANDLE_ID}.is-ear-right .agy-sp-pill {
        border-radius: 999px 0 0 999px;
        border-right: none;
      }

      #${SPLIT_HANDLE_ID}.is-ear-left .agy-sp-dot,
      #${SPLIT_HANDLE_ID}.is-ear-right .agy-sp-dot {
        display: none;
      }

      #${SPLIT_HANDLE_ID}.is-ear-left .agy-sp-ear-icon,
      #${SPLIT_HANDLE_ID}.is-ear-right .agy-sp-ear-icon {
        display: inline-flex;
      }

      #${SPLIT_HANDLE_ID}.is-ear-left:hover .agy-sp-pill,
      #${SPLIT_HANDLE_ID}.is-ear-left.is-active .agy-sp-pill,
      #${SPLIT_HANDLE_ID}.is-ear-right:hover .agy-sp-pill,
      #${SPLIT_HANDLE_ID}.is-ear-right.is-active .agy-sp-pill {
        width: 15px;
        border-color: var(--agy-sp-accent);
      }

      #agy-editor-split-ear {
        position: fixed;
        z-index: 2470;
        width: 16px;
        height: 54px;
        padding: 0;
        border: 0;
        background: transparent;
        transform: translate(-100%, -50%);
        display: flex;
        align-items: center;
        justify-content: flex-end;
        cursor: pointer;
        user-select: none;
        touch-action: none;
        pointer-events: auto;
        opacity: 1;
        transition: opacity 160ms ease;
      }

      #agy-editor-split-ear.is-hidden {
        opacity: 0;
        visibility: hidden;
        pointer-events: none;
      }

      #agy-editor-split-ear .agy-sp-pill {
        width: 11px;
        height: 44px;
        border-radius: 999px 0 0 999px;
        background: var(--agy-sp-glass-bg);
        border: 1px solid var(--agy-sp-border);
        border-right: none;
        box-shadow: var(--agy-sp-glass-shadow);
        display: flex;
        align-items: center;
        justify-content: center;
        box-sizing: border-box;
        transition: width 150ms ease, background 150ms ease, border-color 150ms ease, box-shadow 150ms ease;
      }

      #agy-editor-split-ear .agy-sp-ear-icon {
        display: inline-flex;
        font-size: 12px;
        color: var(--agy-sp-accent);
        pointer-events: none;
      }

      #agy-editor-split-ear:hover .agy-sp-pill {
        width: 15px;
        border-color: var(--agy-sp-accent);
        box-shadow: 0 0 12px var(--agy-sp-accent-glow), var(--agy-sp-glass-shadow);
      }

      .monaco-workbench.noauxiliarybar > div[data-agy-split-left-webview] {
        max-width: var(--agy-split-left-width) !important;
      }

      .part.editor .editor-group-container[data-agy-excess-editor-group] {
        visibility: hidden !important;
      }

      #${SPLIT_POPOVER_ID} {
        position: fixed;
        width: 244px;
        padding: 10px;
        border-radius: 12px;
        background: var(--agy-sp-pop-bg);
        border: 1px solid var(--agy-sp-border);
        box-shadow: var(--agy-sp-pop-shadow);
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        color: var(--agy-sp-fg);
        font-family: system-ui, -apple-system, 'Segoe UI', sans-serif;
        font-size: 12px;
        box-sizing: border-box;
        z-index: 2550;
        user-select: none;
        opacity: 0;
        transform: scale(0.95);
        pointer-events: none;
        transition: opacity 150ms cubic-bezier(0.2, 0.8, 0.2, 1), transform 150ms cubic-bezier(0.2, 0.8, 0.2, 1);
      }

      #${SPLIT_POPOVER_ID}.is-visible {
        opacity: 1;
        transform: scale(1);
        pointer-events: auto;
      }

      #${SPLIT_POPOVER_ID} .agy-sp-top-row {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 6px;
        padding-bottom: 8px;
        margin-bottom: 8px;
        border-bottom: 1px solid var(--agy-sp-divider);
      }

      #${SPLIT_POPOVER_ID} .agy-sp-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px;
      }

      #${SPLIT_POPOVER_ID} .agy-sp-col {
        display: flex;
        flex-direction: column;
        gap: 3px;
        min-width: 0;
      }

      #${SPLIT_POPOVER_ID} .agy-sp-col.is-right {
        padding-left: 8px;
        border-left: 1px solid var(--agy-sp-divider);
      }

      #${SPLIT_POPOVER_ID} .agy-sp-col-title {
        padding: 0 7px 2px 7px;
        font-size: 11px;
        font-weight: 600;
        color: var(--agy-sp-fg-muted);
      }

      #${SPLIT_POPOVER_ID} .agy-sp-btn {
        position: relative;
        display: flex;
        align-items: center;
        gap: 6px;
        width: 100%;
        padding: 5px 8px;
        border-radius: 8px;
        border: 1px solid transparent;
        background: transparent;
        color: var(--agy-sp-fg);
        font-size: 12px;
        line-height: 1.3;
        text-align: left;
        cursor: pointer;
        box-sizing: border-box;
        transition: background 120ms ease, border-color 120ms ease, color 120ms ease;
      }

      #${SPLIT_POPOVER_ID} .agy-sp-btn.is-top {
        justify-content: center;
        border-color: var(--agy-sp-divider);
        font-weight: 500;
      }

      #${SPLIT_POPOVER_ID} .agy-sp-btn:hover {
        background: var(--agy-sp-hover);
        color: var(--agy-sp-fg-hi);
      }

      #${SPLIT_POPOVER_ID} .agy-sp-btn.is-selected {
        background: var(--agy-sp-glass-bg);
        border-color: var(--agy-sp-border);
        box-shadow: var(--agy-sp-glass-shadow);
        color: var(--agy-sp-fg-hi);
      }

      #${SPLIT_POPOVER_ID} .agy-sp-btn.is-selected:not(.is-top)::before {
        content: '';
        position: absolute;
        left: 2px;
        top: 5px;
        bottom: 5px;
        width: 2.5px;
        border-radius: 999px;
        background: var(--agy-sp-accent);
      }

      #${SPLIT_POPOVER_ID} .agy-sp-logo {
        width: 13px;
        height: 13px;
        flex: 0 0 13px;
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

      #${SPLIT_POPOVER_ID} .agy-sp-btn .codicon {
        font-size: 13px;
        width: 13px;
        height: 13px;
        flex: 0 0 13px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        pointer-events: none;
      }

      #${SPLIT_POPOVER_ID} .agy-sp-footer {
        margin-top: 8px;
        padding-top: 8px;
        border-top: 1px solid var(--agy-sp-divider);
        display: flex;
        align-items: center;
        justify-content: space-between;
      }

      #${SPLIT_POPOVER_ID} .agy-sp-footer-label {
        font-size: 11px;
        color: var(--agy-sp-fg-muted);
        padding-left: 4px;
      }

      #${SPLIT_POPOVER_ID} .agy-sp-ratios {
        display: flex;
        align-items: center;
        gap: 4px;
      }

      #${SPLIT_POPOVER_ID} .agy-sp-ratio-btn {
        padding: 2px 8px;
        border-radius: 999px;
        border: 1px solid transparent;
        background: transparent;
        color: var(--agy-sp-fg-muted);
        font-size: 11px;
        cursor: pointer;
        transition: background 120ms ease, border-color 120ms ease, color 120ms ease;
      }

      #${SPLIT_POPOVER_ID} .agy-sp-ratio-btn:hover {
        background: var(--agy-sp-hover);
        color: var(--agy-sp-fg-hi);
      }

      #${SPLIT_POPOVER_ID} .agy-sp-ratio-btn.is-selected {
        background: var(--agy-sp-glass-bg);
        border-color: var(--agy-sp-border);
        color: var(--agy-sp-accent);
        font-weight: 600;
      }

      #${SPLIT_POPOVER_ID} .agy-sp-editor-split-row {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 6px;
        margin-top: 8px;
        padding-top: 8px;
        border-top: 1px solid var(--agy-sp-divider);
      }

      #${SPLIT_POPOVER_ID} .agy-sp-editor-split-row.is-hidden {
        display: none;
      }

      #${SPLIT_POPOVER_ID} .agy-sp-btn:disabled {
        opacity: 0.42;
        cursor: default;
        pointer-events: none;
      }
    `;
    document.head.appendChild(style);
  }

  function triggerBridge(idSuffix) {
    const item = document.getElementById('local.antigravity-custom.' + idSuffix);
    if (!item) return false;
    const link = item.querySelector('a') || item;
    link.click();
    return true;
  }

  function readBridgeLayoutState() {
    const item = document.getElementById('local.antigravity-custom.bridgeLayoutState');
    let raw = '';
    if (item) {
      const link = item.querySelector('a');
      raw = (link && link.getAttribute('aria-label')) || item.getAttribute('aria-label') || '';
    }
    const m = /^agy-layout-state:([^:]+):([01]):([01])$/.exec(raw);
    if (!m) {
      return { activeRight: null, hasCodex: false, hasReader: false };
    }
    return {
      activeRight: m[1],
      hasCodex: m[2] === '1',
      hasReader: m[3] === '1'
    };
  }

  function getWorkbenchMetrics() {
    const wb = document.querySelector('.monaco-workbench');
    const auxEl = document.querySelector('.monaco-workbench .part.auxiliarybar');
    const edEl = document.querySelector('.monaco-workbench .part.editor');
    const railEl = document.getElementById('agy-left-workflow-rail');
    const wbRect = wb ? wb.getBoundingClientRect() : null;
    const auxRect = auxEl ? auxEl.getBoundingClientRect() : null;
    const edRect = edEl ? edEl.getBoundingClientRect() : null;
    const railW = railEl ? Math.round(railEl.getBoundingClientRect().width || 48) : 48;

    const auxHidden = !wb || wb.classList.contains('noauxiliarybar') || !auxRect || auxRect.width < 10;
    const edHidden = !edEl || !edRect || edRect.width < 24;

    let leftMode = 'collapsed';
    if (!auxHidden) {
      const checkedLabels = document.querySelectorAll(
        '.monaco-workbench .part.auxiliarybar > .header-or-footer .composite-bar-container .action-item.checked .action-label'
      );
      let isCodex = false;
      for (const lbl of checkedLabels) {
        const text = (lbl.getAttribute('aria-label') || lbl.textContent || '').trim();
        if (/codex/i.test(text)) {
          isCodex = true;
          break;
        }
      }
      leftMode = isCodex ? 'codex' : 'gemini';
    }

    let currentRatio = null;
    if (!auxHidden && !edHidden && auxRect.left < edRect.left) {
      const { baseLeft, cardRight, isDrawerOpen, dockedLeft } = computeMainLeftCardBounds(auxRect, edRect, wb);
      const startX = isDrawerOpen && auxRect.width >= 620 ? dockedLeft : baseLeft;
      const span = cardRight - startX;
      if (span > 80) {
        currentRatio = (auxRect.right - startX) / span;
      }
    }

    const editorGroups = edEl
      ? Array.from(edEl.querySelectorAll('.editor-group-container'))
        .map((el) => ({ el, rect: el.getBoundingClientRect() }))
        .filter((item) => item.rect.width > 20 && item.rect.height > 20)
        .sort((a, b) => a.rect.left - b.rect.left)
      : [];
    const [leftGroup, rightGroup] = editorGroups;
    const horizontalPair = editorGroups.length === 2 &&
      Math.abs(leftGroup.rect.right - rightGroup.rect.left) <= 2 &&
      Math.abs(leftGroup.rect.top - rightGroup.rect.top) <= 2;
    const editorSplitBounds = horizontalPair ? {
      left: auxHidden ? Math.max(leftGroup.rect.left, railEl?.getBoundingClientRect().right ?? edRect.left + railW) : leftGroup.rect.left,
      right: rightGroup.rect.right - (auxHidden ? 6 : 0),
      seam: leftGroup.rect.right
    } : null;
    let editorSplitRatio = null;
    if (editorSplitBounds) {
      const { left, right, seam } = editorSplitBounds;
      const span = right - left;
      if (span > 80) {
        editorSplitRatio = (seam - left) / span;
      }
    }

    return {
      wb,
      wbRect,
      auxEl,
      auxRect,
      edEl,
      edRect,
      railW,
      auxHidden,
      edHidden,
      leftMode,
      currentRatio,
      editorGroupCount: editorGroups.length,
      isEditorSplit: horizontalPair,
      editorGroups,
      editorSplitBounds,
      editorSplitRatio
    };
  }

  function canUseEditorSplit(m, rightState) {
    return m.auxHidden && !m.edHidden && (m.isEditorSplit || rightState.activeRight === 'code');
  }

  function findEditorSplitSash(m) {
    if (!m || !m.isEditorSplit || !m.edEl || m.editorGroups.length < 2) return null;
    const targetX = m.editorGroups[0].rect.right;
    const sashes = m.edEl.querySelectorAll('.monaco-sash.vertical');
    let best = null;
    let bestDist = Infinity;
    for (const s of sashes) {
      const r = s.getBoundingClientRect();
      if (r.height < 40) continue;
      const centerX = r.left + r.width / 2;
      const d = Math.min(Math.abs(centerX - targetX), Math.abs(r.left - targetX));
      if (d <= 18 && d < bestDist) {
        best = s;
        bestDist = d;
      }
    }
    return best;
  }

  function syncLeftEditorWebview(m) {
    const leftGroup = m.auxHidden && m.isEditorSplit ? m.editorGroups[0].rect : null;
    if (leftGroup) {
      const width = leftGroup.width + 'px';
      if (m.wb.style.getPropertyValue('--agy-split-left-width') !== width) {
        m.wb.style.setProperty('--agy-split-left-width', width);
      }
    }
    for (const overlay of m.wb.querySelectorAll(':scope > div:has(> iframe.webview)')) {
      // 原生 Webview 有時會把左直欄的留白算進寬度，蓋到右欄。
      const isLeftEditor = leftGroup &&
        Math.abs(overlay.getBoundingClientRect().left - leftGroup.left) <= 1;
      overlay.toggleAttribute('data-agy-split-left-webview', Boolean(isLeftEditor));
    }
  }

  function applyEditorSplitRatio(ratio) {
    const m = getWorkbenchMetrics();
    if (!m.isEditorSplit || m.editorGroups.length < 2) return false;
    const sash = findEditorSplitSash(m);
    if (!sash) return false;

    const { left, right, seam } = m.editorSplitBounds;
    const sRect = sash.getBoundingClientRect();
    const startX = Math.round(sRect.left + sRect.width / 2);
    const targetX = startX + Math.round(left + (right - left) * ratio - seam);
    const clientY = Math.round(sRect.top + sRect.height / 2);

    suppressSnapDuringSyntheticDrag = true;
    try {
      const mkOpts = (x) => ({
        bubbles: true,
        cancelable: true,
        view: window,
        button: 0,
        buttons: 1,
        clientX: x,
        clientY
      });
      sash.dispatchEvent(new MouseEvent('mousedown', mkOpts(startX)));
      window.dispatchEvent(new MouseEvent('mousemove', mkOpts(targetX)));
      window.dispatchEvent(new MouseEvent('mouseup', {
        bubbles: true,
        cancelable: true,
        view: window,
        button: 0,
        buttons: 0,
        clientX: targetX,
        clientY
      }));
    } finally {
      suppressSnapDuringSyntheticDrag = false;
    }
    return true;
  }

  function findMainSash() {
    const m = getWorkbenchMetrics();
    if (!m.auxRect || m.auxHidden) return null;
    const targetX = m.auxRect.right;
    const sashes = document.querySelectorAll('.monaco-workbench > .monaco-grid-view .monaco-sash.vertical');
    let best = null;
    let bestDist = Infinity;
    for (const s of sashes) {
      const r = s.getBoundingClientRect();
      if (r.height < 40) continue;
      const centerX = r.left + r.width / 2;
      const d = Math.min(Math.abs(centerX - targetX), Math.abs(r.left - targetX));
      if (d <= 16 && d < bestDist) {
        best = s;
        bestDist = d;
      }
    }
    return best;
  }

  function applyMainSplitRatio(ratio) {
    const m = getWorkbenchMetrics();
    if (!m.auxRect || !m.edRect || m.auxHidden || m.edHidden) return false;
    const sash = findMainSash();
    if (!sash) return false;

    const { baseLeft, cardRight, isDrawerOpen, dockedLeft } = computeMainLeftCardBounds(m.auxRect, m.edRect, m.wb);
    const startLeft = isDrawerOpen && m.auxRect.width >= 620 ? dockedLeft : baseLeft;
    const targetX = Math.round(startLeft + (cardRight - startLeft) * ratio);
    const sRect = sash.getBoundingClientRect();
    const startX = Math.round(sRect.left + sRect.width / 2);
    const clientY = Math.round(sRect.top + sRect.height / 2);

    suppressSnapDuringSyntheticDrag = true;
    try {
      const mkOpts = (x) => ({
        bubbles: true,
        cancelable: true,
        view: window,
        button: 0,
        buttons: 1,
        clientX: x,
        clientY
      });
      sash.dispatchEvent(new MouseEvent('mousedown', mkOpts(startX)));
      window.dispatchEvent(new MouseEvent('mousemove', mkOpts(targetX)));
      window.dispatchEvent(new MouseEvent('mouseup', {
        bubbles: true,
        cancelable: true,
        view: window,
        button: 0,
        buttons: 0,
        clientX: targetX,
        clientY
      }));
    } finally {
      suppressSnapDuringSyntheticDrag = false;
    }
    return true;
  }

  function createIconEl(kind) {
    if (kind === 'gemini' || kind === 'codex') {
      const span = document.createElement('span');
      span.className = 'agy-sp-logo';
      const mask = kind === 'gemini' ? GEMINI_MASK : CODEX_MASK;
      span.style.webkitMaskImage = mask;
      span.style.maskImage = mask;
      return span;
    }
    const icon = document.createElement('span');
    icon.className = 'codicon ' + kind;
    return icon;
  }

  function createMenuBtn({ label, iconKind, isTop, onClick }) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'agy-sp-btn' + (isTop ? ' is-top' : '');
    if (iconKind) btn.appendChild(createIconEl(iconKind));
    const span = document.createElement('span');
    span.textContent = label;
    btn.appendChild(span);
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      onClick();
    });
    return btn;
  }

  function initSplitSwitcher() {
    injectSplitStyle();

    const handle = document.createElement('div');
    handle.id = SPLIT_HANDLE_ID;
    handle.className = 'is-hidden';
    handle.title = '停留展開分割切換選單 / 拖曳調整寬度';

    const pill = document.createElement('div');
    pill.className = 'agy-sp-pill';
    for (let i = 0; i < 3; i += 1) {
      const dot = document.createElement('span');
      dot.className = 'agy-sp-dot';
      pill.appendChild(dot);
    }
    const earIcon = document.createElement('span');
    earIcon.className = 'agy-sp-ear-icon codicon codicon-chevron-right';
    pill.appendChild(earIcon);
    handle.appendChild(pill);

    const rightSplitEar = document.createElement('button');
    rightSplitEar.type = 'button';
    rightSplitEar.id = 'agy-editor-split-ear';
    rightSplitEar.className = 'is-hidden';
    rightSplitEar.title = '點擊向右分屏顯示檔案／程式碼';
    const rightSplitPill = document.createElement('div');
    rightSplitPill.className = 'agy-sp-pill';
    const rightSplitIcon = document.createElement('span');
    rightSplitIcon.className = 'agy-sp-ear-icon codicon codicon-chevron-left';
    rightSplitPill.appendChild(rightSplitIcon);
    rightSplitEar.appendChild(rightSplitPill);

    rightSplitEar.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const m = getWorkbenchMetrics();
      if (!canUseEditorSplit(m, readBridgeLayoutState())) return;
      closePopover();
      if (m.isEditorSplit) {
        triggerBridge('bridgeJoinEditorGroups');
      } else if (m.editorGroupCount === 1) {
        triggerBridge('bridgeSplitEditorRight');
      }
    });

    const popover = document.createElement('div');
    popover.id = SPLIT_POPOVER_ID;

    let menuAnchor = null;
    let pendingEditorRatio = null;
    let pendingMainRatio = null;
    let joinRequested = false;
    let hoverTimer = null;
    let closeTimer = null;
    let prevLayout = { leftMode: 'gemini', ratio: 0.42 };
    let uiRefs = null;
    let rafPending = false;

    function mountIntoWorkbench() {
      const wb = document.querySelector('.monaco-workbench');
      const host = wb || document.body;
      if (handle.parentElement !== host) host.appendChild(handle);
      if (rightSplitEar.parentElement !== host) host.appendChild(rightSplitEar);
      if (popover.parentElement !== host) host.appendChild(popover);
    }

    function snapshotCurrentDualLayout() {
      const m = getWorkbenchMetrics();
      if (!m.auxHidden && !m.edHidden) {
        prevLayout = {
          leftMode: m.leftMode === 'codex' ? 'codex' : 'gemini',
          ratio: Number.isFinite(m.currentRatio) ? m.currentRatio : 0.42
        };
      }
    }

    function restoreFromFullscreen(ratio = prevLayout.ratio) {
      const m = getWorkbenchMetrics();
      if (m.edHidden) {
        if (triggerBridge('bridgeMaximizeAux')) {
          pendingMainRatio = { ratio, expiresAt: performance.now() + 2000 };
        }
      } else if (m.auxHidden) {
        const targetBridge = prevLayout.leftMode === 'codex' ? 'bridgeSplitLeftCodex' : 'bridgeSplitLeftGemini';
        if (triggerBridge(targetBridge)) {
          pendingMainRatio = { ratio, expiresAt: performance.now() + 2000 };
        }
      }
      closePopover();
    }

    function buildPopoverDom() {
      popover.textContent = '';

      const topRow = document.createElement('div');
      topRow.className = 'agy-sp-top-row';

      const btnDualGC = createMenuBtn({
        label: '雙腦 G｜C',
        iconKind: 'codicon-split-horizontal',
        isTop: true,
        onClick: () => {
          const m = getWorkbenchMetrics();
          const stepDelay = m.edHidden ? 150 : 0;
          if (m.edHidden) triggerBridge('bridgeMaximizeAux');
          setTimeout(() => {
            triggerBridge('bridgeSplitLeftGemini');
            setTimeout(() => {
              triggerBridge('bridgeSplitRightCodex');
              setTimeout(() => {
                applyMainSplitRatio(0.5);
                scheduleSync();
              }, 180);
            }, 120);
          }, stepDelay);
          closePopover();
        }
      });

      const btnRightFs = createMenuBtn({
        label: '右側全屏',
        iconKind: 'codicon-screen-full',
        isTop: true,
        onClick: () => {
          const m = getWorkbenchMetrics();
          if (m.auxHidden) {
            restoreFromFullscreen();
          } else {
            snapshotCurrentDualLayout();
            if (m.edHidden) triggerBridge('bridgeMaximizeAux');
            setTimeout(() => {
              triggerBridge('bridgeSplitCollapseLeft');
              scheduleSync();
            }, m.edHidden ? 140 : 0);
            closePopover();
          }
        }
      });

      topRow.appendChild(btnDualGC);
      topRow.appendChild(btnRightFs);
      popover.appendChild(topRow);

      const grid = document.createElement('div');
      grid.className = 'agy-sp-grid';

      const leftCol = document.createElement('div');
      leftCol.className = 'agy-sp-col';
      const leftTitle = document.createElement('div');
      leftTitle.className = 'agy-sp-col-title';
      leftTitle.textContent = '左面板';
      leftCol.appendChild(leftTitle);

      const btnLeftGemini = createMenuBtn({
        label: 'Gemini',
        iconKind: 'gemini',
        onClick: () => {
          triggerBridge('bridgeSplitLeftGemini');
          setTimeout(scheduleSync, 140);
          closePopover();
        }
      });
      const btnLeftCodex = createMenuBtn({
        label: 'Codex',
        iconKind: 'codex',
        onClick: () => {
          triggerBridge('bridgeSplitLeftCodex');
          setTimeout(scheduleSync, 140);
          closePopover();
        }
      });
      const btnLeftCollapse = createMenuBtn({
        label: '收合左欄',
        iconKind: 'codicon-layout-sidebar-left-off',
        onClick: () => {
          const m = getWorkbenchMetrics();
          if (!m.auxHidden) {
            snapshotCurrentDualLayout();
            if (m.edHidden) triggerBridge('bridgeMaximizeAux');
            setTimeout(() => {
              triggerBridge('bridgeSplitCollapseLeft');
              scheduleSync();
            }, m.edHidden ? 140 : 0);
          }
          closePopover();
        }
      });

      leftCol.appendChild(btnLeftGemini);
      leftCol.appendChild(btnLeftCodex);
      leftCol.appendChild(btnLeftCollapse);

      const rightCol = document.createElement('div');
      rightCol.className = 'agy-sp-col is-right';
      const rightTitle = document.createElement('div');
      rightTitle.className = 'agy-sp-col-title';
      rightTitle.textContent = '右面板';
      rightCol.appendChild(rightTitle);

      const triggerRightSwitch = (bridgeId) => {
        const m = getWorkbenchMetrics();
        if (m.edHidden) {
          triggerBridge('bridgeMaximizeAux');
          setTimeout(() => {
            triggerBridge(bridgeId);
            setTimeout(scheduleSync, 140);
          }, 150);
        } else {
          triggerBridge(bridgeId);
          setTimeout(scheduleSync, 140);
        }
        closePopover();
      };

      const btnRightCode = createMenuBtn({
        label: '程式碼',
        iconKind: 'codicon-code',
        onClick: () => triggerRightSwitch('bridgeSplitRightCode')
      });
      const btnRightCodex = createMenuBtn({
        label: 'Codex',
        iconKind: 'codex',
        onClick: () => triggerRightSwitch('bridgeSplitRightCodex')
      });
      const btnRightCollapse = createMenuBtn({
        label: '收合右欄',
        iconKind: 'codicon-layout-sidebar-right-off',
        onClick: () => {
          const m = getWorkbenchMetrics();
          if (m.edHidden) {
            closePopover();
            return;
          }
          if (m.auxHidden) {
            triggerBridge('bridgeSplitLeftGemini');
            setTimeout(() => {
              triggerBridge('bridgeMaximizeAux');
              setTimeout(scheduleSync, 140);
            }, 150);
          } else {
            triggerBridge('bridgeMaximizeAux');
            setTimeout(scheduleSync, 140);
          }
          closePopover();
        }
      });

      rightCol.appendChild(btnRightCode);
      rightCol.appendChild(btnRightCodex);
      rightCol.appendChild(btnRightCollapse);

      grid.appendChild(leftCol);
      grid.appendChild(rightCol);
      popover.appendChild(grid);

      const editorSplitRow = document.createElement('div');
      editorSplitRow.className = 'agy-sp-editor-split-row is-hidden';

      const btnEditorSplitRight = createMenuBtn({
        label: '向右分屏',
        iconKind: 'codicon-split-horizontal',
        isTop: true,
        onClick: () => {
          const m = getWorkbenchMetrics();
          if (m.editorGroupCount === 1 && canUseEditorSplit(m, readBridgeLayoutState())) {
            triggerBridge('bridgeSplitEditorRight');
          }
          closePopover();
        }
      });

      const btnEditorJoin = createMenuBtn({
        label: '合併單欄',
        iconKind: 'codicon-chrome-restore',
        isTop: true,
        onClick: () => {
          triggerBridge('bridgeJoinEditorGroups');
          closePopover();
        }
      });

      editorSplitRow.appendChild(btnEditorSplitRight);
      editorSplitRow.appendChild(btnEditorJoin);
      popover.appendChild(editorSplitRow);

      const footer = document.createElement('div');
      footer.className = 'agy-sp-footer';
      const fLabel = document.createElement('span');
      fLabel.className = 'agy-sp-footer-label';
      fLabel.textContent = '寬度比例';
      const ratiosWrap = document.createElement('div');
      ratiosWrap.className = 'agy-sp-ratios';

      const ratioBtns = [
        { ratio: 1 / 3, label: '33%' },
        { ratio: 0.5, label: '50%' },
        { ratio: 2 / 3, label: '67%' }
      ].map((item) => {
        const rb = document.createElement('button');
        rb.type = 'button';
        rb.className = 'agy-sp-ratio-btn';
        rb.textContent = item.label;
        rb.addEventListener('click', (e) => {
          e.stopPropagation();
          const m = getWorkbenchMetrics();
          if (canUseEditorSplit(m, readBridgeLayoutState())) {
            if (m.isEditorSplit) {
              applyEditorSplitRatio(item.ratio);
            } else if (m.editorGroupCount === 1 && triggerBridge('bridgeSplitEditorRight')) {
              pendingEditorRatio = { ratio: item.ratio, expiresAt: performance.now() + 2000 };
            }
          } else if (m.auxHidden || m.edHidden) {
            restoreFromFullscreen(item.ratio);
          } else {
            applyMainSplitRatio(item.ratio);
            setTimeout(scheduleSync, 60);
          }
          closePopover();
        });
        ratiosWrap.appendChild(rb);
        return { ratio: item.ratio, btn: rb };
      });

      footer.appendChild(fLabel);
      footer.appendChild(ratiosWrap);
      popover.appendChild(footer);

      uiRefs = {
        btnDualGC,
        btnRightFs,
        btnRightFsLabel: btnRightFs.querySelector('span:last-child'),
        btnLeftGemini,
        btnLeftCodex,
        btnLeftCollapse,
        btnRightCode,
        btnRightCodex,
        btnRightCollapse,
        editorSplitRow,
        btnEditorSplitRight,
        btnEditorJoin,
        footerLabel: fLabel,
        ratioBtns
      };
    }

    function openPopover(anchor = handle) {
      menuAnchor = anchor;
      syncUI();
    }

    function closePopover() {
      clearTimeout(hoverTimer);
      clearTimeout(closeTimer);
      menuAnchor = null;
      popover.classList.remove('is-visible');
      handle.classList.remove('is-active');
    }

    function scheduleClose() {
      clearTimeout(hoverTimer);
      clearTimeout(closeTimer);
      closeTimer = setTimeout(() => {
        closePopover();
      }, 200);
    }

    function enforceWorkbenchGroupLimit(m) {
      const maxEditorGroups = m.auxHidden ? 2 : 1;
      m.editorGroups.forEach(({ el }, index) => {
        el.toggleAttribute('data-agy-excess-editor-group', index >= maxEditorGroups);
      });
      if (m.auxHidden || m.editorGroupCount <= 1) {
        joinRequested = false;
      } else if (!joinRequested) {
        joinRequested = triggerBridge('bridgeJoinEditorGroups');
      }
    }

    function syncUI() {
      mountIntoWorkbench();
      if (!uiRefs) buildPopoverDom();
      const m = getWorkbenchMetrics();
      const rightState = readBridgeLayoutState();
      const showEditorSplitControls = canUseEditorSplit(m, rightState);

      if (!m.wbRect || (!m.auxRect && !m.edRect)) {
        handle.classList.add('is-hidden');
        rightSplitEar.classList.add('is-hidden');
        closePopover();
        return;
      }

      handle.classList.remove('is-hidden', 'is-ear-left', 'is-ear-right');

      let handleX = 0;
      let handleY = 0;
      handle.title = '停留展開分割切換選單 / 拖曳調整寬度';

      if (m.auxHidden) {
        const codexFullscreen = rightState.activeRight === 'codex' && !m.edHidden;
        handle.classList.add(codexFullscreen ? 'is-ear-right' : 'is-ear-left');
        earIcon.className = 'agy-sp-ear-icon codicon ' +
          (codexFullscreen ? 'codicon-chevron-left' : 'codicon-chevron-right');
        handleX = codexFullscreen
          ? Math.round(m.edRect.right - 6)
          : m.wbRect.left + m.railW;
        handle.title = '點擊展開左側 AI 面板並還原雙欄';
        handleY = m.edRect
          ? Math.round(m.edRect.top + 32 + Math.max(40, m.edRect.height - 36) / 2)
          : Math.round(m.wbRect.top + m.wbRect.height / 2);
      } else if (m.edHidden) {
        // 左側面板全屏：貼齊左側卡片右緣中央
        handle.classList.add('is-ear-right');
        earIcon.className = 'agy-sp-ear-icon codicon codicon-chevron-left';
        handleX = Math.round(m.auxRect.right);
        handleY = Math.round(m.auxRect.top + 32 + Math.max(40, m.auxRect.height - 36) / 2);
      } else {
        // 雙欄對稱：中縫正中央
        handleX = Math.round(m.auxRect.right);
        handleY = Math.round(m.edRect.top + 32 + Math.max(40, m.edRect.height - 36) / 2);
      }

      handle.style.left = handleX + 'px';
      handle.style.top = handleY + 'px';

      if (showEditorSplitControls) {
        rightSplitEar.classList.remove('is-hidden');
        rightSplitEar.style.left = Math.round(m.edRect.right - 6) + 'px';
        rightSplitEar.style.top = handleY + 'px';
        rightSplitIcon.className = 'agy-sp-ear-icon codicon ' + (m.isEditorSplit ? 'codicon-chevron-right' : 'codicon-chevron-left');
        rightSplitEar.title = m.isEditorSplit ? '點擊合併回單欄' : '點擊向右分屏顯示檔案／程式碼';
        rightSplitEar.setAttribute('aria-label', rightSplitEar.title);
      } else {
        rightSplitEar.classList.add('is-hidden');
        if (menuAnchor === rightSplitEar) closePopover();
      }
      syncLeftEditorWebview(m);

      if (pendingEditorRatio) {
        if (!showEditorSplitControls || performance.now() > pendingEditorRatio.expiresAt) {
          pendingEditorRatio = null;
        } else if (m.isEditorSplit && applyEditorSplitRatio(pendingEditorRatio.ratio)) {
          pendingEditorRatio = null;
        }
      }
      if (pendingMainRatio) {
        if (performance.now() > pendingMainRatio.expiresAt ||
            (m.editorGroupCount === 1 && applyMainSplitRatio(pendingMainRatio.ratio))) {
          pendingMainRatio = null;
        }
      }

      // 更新選單內狀態高亮
      const effectiveRight = m.edHidden ? 'collapsed' : rightState.activeRight;
      uiRefs.btnDualGC.classList.toggle('is-selected', m.leftMode === 'gemini' && effectiveRight === 'codex');
      uiRefs.btnRightFs.classList.toggle('is-selected', m.auxHidden);
      if (uiRefs.btnRightFsLabel) {
        uiRefs.btnRightFsLabel.textContent = m.auxHidden ? '還原雙欄' : '右側全屏';
      }

      uiRefs.btnLeftGemini.classList.toggle('is-selected', m.leftMode === 'gemini');
      uiRefs.btnLeftCodex.classList.toggle('is-selected', m.leftMode === 'codex');
      uiRefs.btnLeftCollapse.classList.toggle('is-selected', m.leftMode === 'collapsed');

      uiRefs.btnRightCode.classList.toggle('is-selected', effectiveRight === 'code');
      uiRefs.btnRightCodex.classList.toggle('is-selected', effectiveRight === 'codex');
      uiRefs.btnRightCollapse.classList.toggle('is-selected', effectiveRight === 'collapsed');

      uiRefs.editorSplitRow.classList.toggle('is-hidden', !showEditorSplitControls);
      uiRefs.btnEditorSplitRight.disabled = m.editorGroupCount !== 1;
      uiRefs.btnEditorJoin.disabled = !m.isEditorSplit;

      const ratioIsForEditor = showEditorSplitControls;
      if (uiRefs.footerLabel) {
        uiRefs.footerLabel.textContent = ratioIsForEditor ? '分屏比例' : '寬度比例';
      }
      const activeRatio = ratioIsForEditor ? m.editorSplitRatio : m.currentRatio;
      for (const item of uiRefs.ratioBtns) {
        const matched = Number.isFinite(activeRatio) && Math.abs(activeRatio - item.ratio) <= 0.035;
        item.btn.classList.toggle('is-selected', matched);
      }

      if (!menuAnchor) {
        popover.classList.remove('is-visible');
        handle.classList.remove('is-active');
        return;
      }

      handle.classList.toggle('is-active', menuAnchor === handle);
      const popW = 244;
      const popH = popover.offsetHeight || 236;
      const vw = window.innerWidth;
      const vh = window.innerHeight;

      let leftPos = handleX + 14;
      if (menuAnchor === rightSplitEar) {
        leftPos = rightSplitEar.getBoundingClientRect().left - popW - 4;
      } else if (m.edHidden || handle.classList.contains('is-ear-right')) {
        leftPos = handleX - popW - 14;
      } else if (leftPos + popW > vw - 12) {
        leftPos = Math.max(56, handleX - popW - 14);
      }
      leftPos = Math.max(52, Math.min(vw - popW - 8, leftPos));

      const topPos = Math.max(40, Math.min(vh - popH - 28, Math.round(handleY - popH / 2)));
      popover.style.left = leftPos + 'px';
      popover.style.top = topPos + 'px';
      popover.classList.add('is-visible');
    }

    function scheduleSync() {
      if (rafPending) return;
      rafPending = true;
      requestAnimationFrame(() => {
        rafPending = false;
        syncUI();
      });
    }

    // Hover Intent (220ms) & 防誤觸
    for (const anchor of [handle, rightSplitEar]) {
      anchor.addEventListener('mouseenter', (e) => {
        clearTimeout(closeTimer);
        if (activeDrag || document.body.classList.contains('agy-pc-dragging-conv') || e.buttons !== 0) return;
        clearTimeout(hoverTimer);
        hoverTimer = setTimeout(() => {
          if (activeDrag || document.body.classList.contains('agy-pc-dragging-conv')) return;
          openPopover(anchor);
        }, 220);
      });
      anchor.addEventListener('mouseleave', scheduleClose);
    }

    popover.addEventListener('mouseenter', () => {
      clearTimeout(hoverTimer);
      clearTimeout(closeTimer);
    });

    popover.addEventListener('mouseleave', () => {
      scheduleClose();
    });

    // 把手上支援：直接拖曳（轉發原生 Sash 磁吸調寬）vs. 單擊（開選單／全屏還原）
    handle.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      clearTimeout(hoverTimer);
      clearTimeout(closeTimer);

      const startX = e.clientX;
      const startY = e.clientY;
      let forwarded = false;

      const onMove = (ev) => {
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        if (!forwarded && (dx * dx + dy * dy) > 16) {
          const m = getWorkbenchMetrics();
          const sash = !m.auxHidden && !m.edHidden ? findMainSash() : null;
          if (sash) {
            forwarded = true;
            closePopover();
            sash.dispatchEvent(new MouseEvent('mousedown', {
              bubbles: true,
              cancelable: true,
              view: window,
              button: 0,
              buttons: 1,
              clientX: Math.round(m.auxRect.right),
              clientY: startY
            }));
          }
        }
      };

      const onUp = () => {
        window.removeEventListener('mousemove', onMove, true);
        window.removeEventListener('mouseup', onUp, true);
        if (forwarded) return;

        const m = getWorkbenchMetrics();
        if (m.auxHidden || m.edHidden) {
          restoreFromFullscreen();
          return;
        }
        if (menuAnchor) closePopover();
        else openPopover();
      };

      window.addEventListener('mousemove', onMove, true);
      window.addEventListener('mouseup', onUp, true);
    });

    window.addEventListener('mousedown', (e) => {
      if (!menuAnchor) return;
      const t = e.target;
      if (t instanceof Node && (menuAnchor.contains(t) || popover.contains(t))) return;
      closePopover();
    }, true);

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && menuAnchor) {
        closePopover();
      }
    }, true);

    window.addEventListener('resize', scheduleSync);

    const startObservers = () => {
      mountIntoWorkbench();
      const wb = document.querySelector('.monaco-workbench');
      if (!wb) {
        setTimeout(startObservers, 250);
        return;
      }

      const ed = wb.querySelector('.part.editor');
      const refreshLayout = () => {
        enforceWorkbenchGroupLimit(getWorkbenchMetrics());
        scheduleSync();
      };
      if (typeof ResizeObserver === 'function') {
        const ro = new ResizeObserver(refreshLayout);
        ro.observe(wb);
        const aux = wb.querySelector('.part.auxiliarybar');
        if (aux) ro.observe(aux);
        if (ed) {
          ro.observe(ed);
          let observedGroups = new Set();
          const observeGroups = () => {
            const groups = new Set(ed.querySelectorAll('.editor-group-container'));
            for (const group of observedGroups) {
              if (!groups.has(group)) ro.unobserve(group);
            }
            for (const group of groups) {
              if (!observedGroups.has(group)) ro.observe(group);
            }
            observedGroups = groups;
            refreshLayout();
          };
          const groupObserver = new MutationObserver((records) => {
            const containsGroup = (node) => node instanceof Element &&
              (node.matches('.editor-group-container') || node.querySelector('.editor-group-container'));
            if (records.some(({ addedNodes, removedNodes }) =>
              Array.from(addedNodes).some(containsGroup) || Array.from(removedNodes).some(containsGroup))) {
              observeGroups();
            }
          });
          groupObserver.observe(ed, { childList: true, subtree: true });
          observeGroups();
        }
      }

      const mo = new MutationObserver(refreshLayout);
      mo.observe(wb, { attributes: true, attributeFilter: ['class'], childList: true });

      const observeBridgeState = () => {
        const stateNode = document.getElementById('local.antigravity-custom.bridgeLayoutState');
        if (stateNode) {
          mo.observe(stateNode, { attributes: true, subtree: true, childList: true });
          refreshLayout();
        } else {
          setTimeout(observeBridgeState, 400);
        }
      };
      observeBridgeState();
      refreshLayout();
    };

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', startObservers);
    } else {
      startObservers();
    }
  }

  initSplitSwitcher();
})();
