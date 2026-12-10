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

  window.addEventListener('mousedown', function (e) {
    if (e.button !== 0) return;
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
          const railEl = document.getElementById('agy-left-workflow-rail');
          const railW = railEl ? Math.round(railEl.getBoundingClientRect().width || 42) : 0;
          const leftEdge = auxRect.left + railW;
          activeDrag = {
            stops: buildStops(leftEdge, edRect.right, auxRect.right, e.pageX, MAIN_SNAP_POINTS),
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
          const railW = (i === 0 && wb && wb.classList.contains('noauxiliarybar') && railEl)
            ? Math.round(railEl.getBoundingClientRect().width || 42)
            : 0;
          activeDrag = {
            stops: buildStops(leftV.left + railW, rightV.right, rightV.left, e.pageX, SPLIT_SNAP_POINTS),
            guideRect: leftV,
            snappedStop: null
          };
          return;
        }
      }
    }
  }, true);

  window.addEventListener('mousemove', function (e) {
    if (!activeDrag) return;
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
})();
