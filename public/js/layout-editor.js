/**
 * WebDND — Canvas Layout Editor & Live Panel Sync (UMD)
 *
 * Features:
 *  - Dynamic `--control-panel-live-width` CSS variable synced via ResizeObserver,
 *    window resize, collapse/expand, and panel scale updates (no double-counting).
 *  - Click-through `.layout-edit-overlay` (`pointer-events: none`) with a compact,
 *    draggable, top/bottom dockable floating control bar.
 *  - First-touch zero-jump origin normalization (`.layout-custom-positioned`:
 *    `position: fixed; left: Xpx; top: Ypx; transform-origin: 0 0; scale(s)`).
 *  - Deterministic corner scaling (`0.65`–`1.45` for HUD widgets, `0.75`–`1.25`
 *    with height & margin compensation for `#control-panel`) using frozen unscaled
 *    `baseWidth` / `baseHeight` so the cursor never drifts off the handle.
 *  - Viewport clamping, legacy `localStorage` auto-healing, clean `ESC` exit,
 *    and complete layout reset.
 */

(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.LayoutEditorMath = api.math;
    if (typeof root.document !== 'undefined') {
      root.LayoutEditor = api.LayoutEditor;
      root.layoutEditor = new api.LayoutEditor();
      root.syncControlPanelLiveWidth = function () {
        if (root.layoutEditor && typeof root.layoutEditor.syncPanelLiveMetrics === 'function') {
          return root.layoutEditor.syncPanelLiveMetrics();
        }
        return null;
      };
      root.syncControlPanelLayoutState = function () {
        if (root.layoutEditor && typeof root.layoutEditor._applyPanelSavedState === 'function') {
          root.layoutEditor._applyPanelSavedState();
        }
      };
    }
  }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  const STORAGE_KEY = 'webdnd_layout_positions';
  const TOGGLE_KEY = 'F6';
  const CONTROL_PANEL_ID = 'control-panel';

  const HUD_MIN_SCALE = 0.65;
  const HUD_MAX_SCALE = 1.45;
  const PANEL_MIN_SCALE = 0.75;
  const PANEL_MAX_SCALE = 1.25;

  const DEFAULT_VIEWPORT_W = 1440;
  const DEFAULT_VIEWPORT_H = 900;

  // ====================================================================
  // Pure Math & Geometry Helpers (Shared by Browser & Node Unit Tests)
  // ====================================================================
  function round3(n) {
    return Math.round(n * 1000) / 1000;
  }

  function clampScale(scale, min = HUD_MIN_SCALE, max = HUD_MAX_SCALE) {
    const n = Number(scale);
    if (!Number.isFinite(n) || n <= 0) return 1;
    return round3(Math.max(min, Math.min(max, n)));
  }

  function computePanelLiveMetrics(opts = {}) {
    const {
      panelRect = null,
      handleRect = null,
      viewportWidth = 0,
      isCollapsed = false
    } = opts || {};

    const vw = Number(viewportWidth) || 0;
    if (isCollapsed || !panelRect || vw <= 0) {
      return { liveWidth: 0, collapseBtnRight: 0 };
    }

    const panelW = Number(panelRect.width);
    const panelLeft = Number(panelRect.left);
    if (!Number.isFinite(panelW) || panelW <= 1 || !Number.isFinite(panelLeft)) {
      return { liveWidth: 0, collapseBtnRight: 0 };
    }

    // Measure the true outer left edge without double-counting the handle width
    let outerLeft = panelLeft;
    if (
      handleRect &&
      Number.isFinite(Number(handleRect.left)) &&
      Number.isFinite(Number(handleRect.width)) &&
      Number(handleRect.width) > 0
    ) {
      outerLeft = Math.min(outerLeft, Number(handleRect.left));
    }

    const liveWidth = Math.max(0, Math.min(Math.round(vw), Math.round(vw - outerLeft)));
    return {
      liveWidth,
      collapseBtnRight: liveWidth
    };
  }

  function computePanelScaleCompensation(opts = {}) {
    const {
      baseWidth = 320,
      scale = 1,
      minScale = PANEL_MIN_SCALE,
      maxScale = PANEL_MAX_SCALE
    } = opts || {};

    const s = clampScale(scale, minScale, maxScale);
    const bw = Math.max(260, Number(baseWidth) || 320);
    const isScaled = Math.abs(s - 1) > 0.001;

    return {
      scale: s,
      isScaled,
      marginLeftPx: isScaled ? Math.round(bw * (s - 1)) : 0,
      heightCss: isScaled ? `calc(100vh / ${s})` : '',
      visualWidthPx: Math.round(bw * s)
    };
  }

  function clampElementRectToViewport(opts = {}) {
    const {
      left = 0,
      top = 0,
      width = 60,
      height = 36,
      viewportWidth = DEFAULT_VIEWPORT_W,
      viewportHeight = DEFAULT_VIEWPORT_H,
      margin = 4,
      minVisibleX = 48,
      minVisibleY = 36
    } = opts || {};

    const vw = Math.max(320, Number(viewportWidth) || DEFAULT_VIEWPORT_W);
    const vh = Math.max(240, Number(viewportHeight) || DEFAULT_VIEWPORT_H);
    const w = Math.max(1, Number(width) || 60);
    const h = Math.max(1, Number(height) || 36);
    const rawL = Number.isFinite(Number(left)) ? Number(left) : margin;
    const rawT = Number.isFinite(Number(top)) ? Number(top) : margin;

    let minL;
    let maxL;
    if (w + margin * 2 <= vw) {
      minL = margin;
      maxL = vw - w - margin;
    } else {
      minL = margin - (w - Math.min(minVisibleX, w));
      maxL = margin;
    }

    let minT;
    let maxT;
    if (h + margin * 2 <= vh) {
      minT = margin;
      maxT = vh - h - margin;
    } else {
      minT = margin - (h - Math.min(minVisibleY, h));
      maxT = margin;
    }

    return {
      left: Math.round(Math.max(minL, Math.min(maxL, rawL))),
      top: Math.round(Math.max(minT, Math.min(maxT, rawT)))
    };
  }

  function computeDragPosition(opts = {}) {
    const {
      startLeft = 0,
      startTop = 0,
      startMouseX = 0,
      startMouseY = 0,
      mouseX = 0,
      mouseY = 0,
      renderedWidth = 60,
      renderedHeight = 36,
      viewportWidth = DEFAULT_VIEWPORT_W,
      viewportHeight = DEFAULT_VIEWPORT_H,
      margin = 4
    } = opts || {};

    const rawLeft = (Number(startLeft) || 0) + ((Number(mouseX) || 0) - (Number(startMouseX) || 0));
    const rawTop = (Number(startTop) || 0) + ((Number(mouseY) || 0) - (Number(startMouseY) || 0));

    return clampElementRectToViewport({
      left: rawLeft,
      top: rawTop,
      width: renderedWidth,
      height: renderedHeight,
      viewportWidth,
      viewportHeight,
      margin
    });
  }

  function computeScaleFromPointer(opts = {}) {
    const {
      originLeft = 0,
      originTop = 0,
      baseWidth = 100,
      baseHeight = 40,
      startScale = 1,
      grabOffsetX = 0,
      grabOffsetY = 0,
      mouseX = 0,
      mouseY = 0,
      minScale = HUD_MIN_SCALE,
      maxScale = HUD_MAX_SCALE
    } = opts || {};

    const bw = Math.max(24, Number(baseWidth) || 100);
    const bh = Math.max(24, Number(baseHeight) || 40);
    const denom = bw * bw + bh * bh;
    if (denom <= 0) return clampScale(startScale, minScale, maxScale);

    const targetW = ((Number(mouseX) || 0) + (Number(grabOffsetX) || 0)) - (Number(originLeft) || 0);
    const targetH = ((Number(mouseY) || 0) + (Number(grabOffsetY) || 0)) - (Number(originTop) || 0);
    const rawScale = (targetW * bw + targetH * bh) / denom;

    return clampScale(rawScale, minScale, maxScale);
  }

  function computePanelScaleFromLeftPointer(opts = {}) {
    const {
      viewportWidth = DEFAULT_VIEWPORT_W,
      baseWidth = 320,
      startScale = 1,
      grabOffsetX = 0,
      mouseX = 0,
      minScale = PANEL_MIN_SCALE,
      maxScale = PANEL_MAX_SCALE
    } = opts || {};

    const bw = Math.max(200, Number(baseWidth) || 320);
    const vw = Number(viewportWidth) || DEFAULT_VIEWPORT_W;
    const targetLeft = (Number(mouseX) || 0) - (Number(grabOffsetX) || 0);
    const targetVisualWidth = vw - targetLeft;
    if (!Number.isFinite(targetVisualWidth)) {
      return clampScale(startScale, minScale, maxScale);
    }

    return clampScale(targetVisualWidth / bw, minScale, maxScale);
  }

  function normalizeSavedEntry(entry, opts = {}) {
    if (!entry || typeof entry !== 'object') return null;

    const {
      viewportWidth = DEFAULT_VIEWPORT_W,
      viewportHeight = DEFAULT_VIEWPORT_H,
      isPanel = false,
      fallbackWidth = 160,
      fallbackHeight = 48
    } = opts || {};

    const vw = Math.max(320, Number(viewportWidth) || DEFAULT_VIEWPORT_W);
    const vh = Math.max(240, Number(viewportHeight) || DEFAULT_VIEWPORT_H);

    if (isPanel) {
      const hasScale = entry.scale !== undefined && entry.scale !== null && Number.isFinite(Number(entry.scale));
      const hasWidth = entry.width !== undefined && entry.width !== null && Number.isFinite(Number(entry.width));
      if (!hasScale && !hasWidth) return null;

      const scale = hasScale ? clampScale(entry.scale, PANEL_MIN_SCALE, PANEL_MAX_SCALE) : 1;
      const maxAllowedWidth = Math.max(260, Math.min(700, Math.round(vw * 0.55)));
      const width = hasWidth ? Math.round(Math.max(260, Math.min(maxAllowedWidth, Number(entry.width)))) : null;

      if (Math.abs(scale - 1) <= 0.001 && width === null) return null;
      return {
        scale,
        width,
        isPanel: true
      };
    }

    const hasPos = Number.isFinite(Number(entry.left)) && Number.isFinite(Number(entry.top));
    const hasScale = entry.scale !== undefined && entry.scale !== null && Number.isFinite(Number(entry.scale));
    if (!hasPos && !hasScale) return null;

    const scale = hasScale ? clampScale(entry.scale, HUD_MIN_SCALE, HUD_MAX_SCALE) : 1;
    const isScaled = Math.abs(scale - 1) > 0.001;

    if (!hasPos && !isScaled) return null;

    const result = {
      scale,
      hasCustomPosition: hasPos || isScaled
    };

    if (hasPos) {
      const clamped = clampElementRectToViewport({
        left: Number(entry.left),
        top: Number(entry.top),
        width: (Number(fallbackWidth) || 160) * scale,
        height: (Number(fallbackHeight) || 48) * scale,
        viewportWidth: vw,
        viewportHeight: vh,
        margin: 4
      });
      result.left = clamped.left;
      result.top = clamped.top;
      result.bottom = null;
      result.right = null;
    } else {
      result.left = null;
      result.top = null;
      result.bottom = null;
      result.right = null;
    }

    return result;
  }

  function clampHeaderPosition(opts = {}) {
    const {
      left = 12,
      top = 12,
      headerWidth = 360,
      headerHeight = 44,
      viewportWidth = DEFAULT_VIEWPORT_W,
      viewportHeight = DEFAULT_VIEWPORT_H,
      margin = 8
    } = opts || {};

    return clampElementRectToViewport({
      left,
      top,
      width: headerWidth,
      height: headerHeight,
      viewportWidth,
      viewportHeight,
      margin
    });
  }

  // ====================================================================
  // Draggable & Scalable HUD Element Definitions
  // ====================================================================
  const DRAGGABLE_ELEMENTS = [
    {
      id: 'map-draw-toolbar',
      labelKey: 'layout_el_draw_toolbar',
      labelFallback: '✏️ Drawing Tools',
      hasTransform: false,
      fallbackWidth: 420,
      fallbackHeight: 46
    },
    {
      id: 'bg3-combat-bar-container',
      labelKey: 'layout_el_combat_bar',
      labelFallback: '⚔️ Initiative & Turns',
      hasTransform: true,
      fallbackWidth: 680,
      fallbackHeight: 82
    },
    {
      id: 'bg3-bottom-hotbar',
      labelKey: 'layout_el_action_hotbar',
      labelFallback: '🎯 Action Hotbar',
      hasTransform: true,
      fallbackWidth: 880,
      fallbackHeight: 168
    },
    {
      id: 'dm-aoe-damage-btn',
      labelKey: 'layout_el_aoe_btn',
      labelFallback: '💥 Area Damage (AoE)',
      hasTransform: false,
      fallbackWidth: 150,
      fallbackHeight: 42
    },
    {
      id: 'combat-mode-toggle-btn',
      labelKey: 'layout_el_combat_btn',
      labelFallback: '⚔️ Combat Mode',
      hasTransform: false,
      fallbackWidth: 150,
      fallbackHeight: 42
    },
    {
      id: 'map-zoom-controls',
      labelKey: 'layout_el_zoom_controls',
      labelFallback: '🔍 Zoom Kontrolleri',
      hasTransform: false,
      fallbackWidth: 230,
      fallbackHeight: 42
    }
  ];

  // ====================================================================
  // LayoutEditor Browser Controller
  // ====================================================================
  class LayoutEditor {
    constructor() {
      this.isActive = false;
      this.savedPositions = {};
      this.dragState = null;
      this.scaleState = null;
      this.headerDragState = null;
      this.headerDock = 'top';
      this.headerCustomPos = null;
      this.overlayEl = null;
      this.headerEl = null;
      this.panelControlsEl = null;
      this.panelScaleHandleEl = null;
      this.panelObserver = null;
      this.toastTimeout = null;
      this.resizeRafId = null;

      // Bound handlers
      this._onKeyDown = this._onKeyDown.bind(this);
      this._onMouseMove = this._onMouseMove.bind(this);
      this._onMouseUp = this._onMouseUp.bind(this);
      this._onTouchMove = this._onTouchMove.bind(this);
      this._onTouchEnd = this._onTouchEnd.bind(this);
      this._onResize = this._onResize.bind(this);
      this._onLanguageChange = this._onLanguageChange.bind(this);
      this._onPanelTransitionEnd = this._onPanelTransitionEnd.bind(this);

      if (typeof window !== 'undefined' && typeof document !== 'undefined') {
        this._loadPositions();
        this._init();
      }
    }

    // ================================================================
    // INITIALIZATION
    // ================================================================
    _init() {
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => this._setup());
      } else {
        this._setup();
      }
    }

    _setup() {
      this._applySavedPositions();
      this._setupPanelObserver();
      this.syncPanelLiveMetrics();

      document.addEventListener('keydown', this._onKeyDown);
      document.addEventListener('mousemove', this._onMouseMove);
      document.addEventListener('mouseup', this._onMouseUp);
      document.addEventListener('touchmove', this._onTouchMove, { passive: false });
      document.addEventListener('touchend', this._onTouchEnd);

      const toggleBtn = document.getElementById('btn-toggle-layout-editor');
      if (toggleBtn) {
        toggleBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          this.toggle();
        });
      }

      this._setupAltDrag();

      window.addEventListener('resize', this._onResize);
      window.addEventListener('dnd:languageChange', this._onLanguageChange);
      document.addEventListener('dnd:languageChange', this._onLanguageChange);
    }

    _setupPanelObserver() {
      const panel = document.getElementById(CONTROL_PANEL_ID);
      const handle = document.getElementById('panel-resize-handle');
      if (panel) {
        panel.addEventListener('transitionend', this._onPanelTransitionEnd);
      }

      if (typeof ResizeObserver !== 'undefined') {
        if (this.panelObserver) {
          this.panelObserver.disconnect();
        }
        this.panelObserver = new ResizeObserver(() => {
          this.syncPanelLiveMetrics();
        });
        if (panel) this.panelObserver.observe(panel);
        if (handle) this.panelObserver.observe(handle);
      }
    }

    _onPanelTransitionEnd(e) {
      if (!e || e.propertyName === 'width' || e.propertyName === 'transform' || e.propertyName === 'margin-left') {
        this.syncPanelLiveMetrics();
      }
    }

    syncPanelLiveMetrics() {
      const panel = document.getElementById(CONTROL_PANEL_ID);
      const handle = document.getElementById('panel-resize-handle');
      const isCollapsed = Boolean(
        !panel ||
        panel.classList.contains('panel-collapsed') ||
        document.body.classList.contains('desktop-panel-collapsed')
      );

      const metrics = computePanelLiveMetrics({
        panelRect: panel ? panel.getBoundingClientRect() : null,
        handleRect: (handle && !handle.classList.contains('hidden')) ? handle.getBoundingClientRect() : null,
        viewportWidth: window.innerWidth || DEFAULT_VIEWPORT_W,
        isCollapsed
      });

      document.documentElement.style.setProperty('--control-panel-live-width', `${metrics.liveWidth}px`);
      return metrics;
    }

    // ================================================================
    // QUICK ALT + DRAG SUPPORT
    // ================================================================
    _setupAltDrag() {
      DRAGGABLE_ELEMENTS.forEach(def => {
        const el = document.getElementById(def.id);
        if (!el) return;

        el.addEventListener('mousedown', (e) => {
          if (!e.altKey || this.isActive || e.button !== 0) return;
          e.preventDefault();
          e.stopPropagation();
          this._startDrag(e, def, true);
        }, true);
      });
    }

    // ================================================================
    // PERSISTENCE & AUTO-NORMALIZATION
    // ================================================================
    _loadPositions() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) : {};
        const vw = window.innerWidth || DEFAULT_VIEWPORT_W;
        const vh = window.innerHeight || DEFAULT_VIEWPORT_H;
        const normalized = {};

        if (parsed && typeof parsed === 'object') {
          Object.keys(parsed).forEach(id => {
            if (id === CONTROL_PANEL_ID) {
              const norm = normalizeSavedEntry(parsed[id], {
                viewportWidth: vw,
                viewportHeight: vh,
                isPanel: true
              });
              if (norm) normalized[id] = norm;
              return;
            }
            const def = DRAGGABLE_ELEMENTS.find(d => d.id === id);
            if (!def) return;
            const norm = normalizeSavedEntry(parsed[id], {
              viewportWidth: vw,
              viewportHeight: vh,
              isPanel: false,
              fallbackWidth: def.fallbackWidth,
              fallbackHeight: def.fallbackHeight
            });
            if (norm) normalized[id] = norm;
          });
        }

        this.savedPositions = normalized;
      } catch (e) {
        console.warn('[LayoutEditor] Failed to parse saved positions:', e);
        this.savedPositions = {};
      }
    }

    _savePositions() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.savedPositions));
      } catch (e) {
        console.warn('[LayoutEditor] Failed to save positions:', e);
      }
    }

    _getElementScale(id) {
      const entry = this.savedPositions[id];
      if (!entry || !Number.isFinite(Number(entry.scale))) return 1;
      return id === CONTROL_PANEL_ID
        ? clampScale(entry.scale, PANEL_MIN_SCALE, PANEL_MAX_SCALE)
        : clampScale(entry.scale, HUD_MIN_SCALE, HUD_MAX_SCALE);
    }

    // ================================================================
    // ZERO-JUMP ORIGIN NORMALIZATION & APPLY SAVED STATES
    // ================================================================
    _normalizeElementToFixed(el, def) {
      const currentScale = this._getElementScale(def.id);
      const alreadyCustom = el.classList.contains('layout-custom-positioned');

      if (!alreadyCustom) {
        const rect = el.getBoundingClientRect();
        el.style.setProperty('left', `${Math.round(rect.left)}px`, 'important');
        el.style.setProperty('top', `${Math.round(rect.top)}px`, 'important');
        el.style.setProperty('right', 'auto', 'important');
        el.style.setProperty('bottom', 'auto', 'important');
        el.style.setProperty('margin', '0', 'important');
        el.style.setProperty('--layout-scale', String(currentScale));
        el.classList.add('layout-custom-positioned');
        return rect;
      }

      el.style.setProperty('--layout-scale', String(currentScale));
      return el.getBoundingClientRect();
    }

    _applySavedPositions() {
      const vw = window.innerWidth || DEFAULT_VIEWPORT_W;
      const vh = window.innerHeight || DEFAULT_VIEWPORT_H;

      DRAGGABLE_ELEMENTS.forEach(def => {
        const el = document.getElementById(def.id);
        if (!el) return;

        const saved = this.savedPositions[def.id];
        if (!saved) return;

        const scale = clampScale(saved.scale ?? 1, HUD_MIN_SCALE, HUD_MAX_SCALE);
        const hasPos = Number.isFinite(Number(saved.left)) && Number.isFinite(Number(saved.top));
        const isScaled = Math.abs(scale - 1) > 0.001;

        if (!hasPos && !isScaled) return;

        let rect = null;
        if (!hasPos) {
          rect = this._normalizeElementToFixed(el, def);
        } else {
          el.classList.add('layout-custom-positioned');
          el.style.setProperty('--layout-scale', String(scale));
          el.style.setProperty('right', 'auto', 'important');
          el.style.setProperty('bottom', 'auto', 'important');
          el.style.setProperty('margin', '0', 'important');
          el.style.setProperty('left', `${Math.round(saved.left)}px`, 'important');
          el.style.setProperty('top', `${Math.round(saved.top)}px`, 'important');
          rect = el.getBoundingClientRect();
        }

        const clamped = clampElementRectToViewport({
          left: hasPos ? Number(saved.left) : rect.left,
          top: hasPos ? Number(saved.top) : rect.top,
          width: rect.width || def.fallbackWidth * scale,
          height: rect.height || def.fallbackHeight * scale,
          viewportWidth: vw,
          viewportHeight: vh,
          margin: 4
        });

        el.style.setProperty('left', `${clamped.left}px`, 'important');
        el.style.setProperty('top', `${clamped.top}px`, 'important');
        saved.left = clamped.left;
        saved.top = clamped.top;
        saved.scale = scale;
        saved.hasCustomPosition = true;
      });

      this._applyPanelSavedState();
      this.syncPanelLiveMetrics();
    }

    _getPanelBaseWidth(panel) {
      if (!panel) return 320;
      const inlineW = parseFloat(panel.style.width);
      if (Number.isFinite(inlineW) && inlineW >= 260) return inlineW;
      const offW = panel.offsetWidth;
      if (Number.isFinite(offW) && offW >= 260) return offW;
      return 320;
    }

    _applyPanelSavedState() {
      const panel = document.getElementById(CONTROL_PANEL_ID);
      if (!panel) return;

      const saved = this.savedPositions[CONTROL_PANEL_ID];
      const isCollapsed = panel.classList.contains('panel-collapsed') || document.body.classList.contains('desktop-panel-collapsed');

      if (!saved) {
        panel.classList.remove('layout-panel-scaled');
        panel.style.removeProperty('--panel-scale');
        panel.style.transform = '';
        panel.style.transformOrigin = '';
        panel.style.height = '';
        panel.style.marginLeft = '';
        this.syncPanelLiveMetrics();
        return;
      }

      if (saved.width && !isCollapsed) {
        const vw = window.innerWidth || DEFAULT_VIEWPORT_W;
        const maxW = Math.max(260, Math.min(700, Math.round(vw * 0.55)));
        const clampedW = Math.round(Math.max(260, Math.min(maxW, Number(saved.width))));
        panel.style.width = `${clampedW}px`;
        panel.style.minWidth = `${clampedW}px`;
        panel.style.maxWidth = `${clampedW}px`;
      }

      const scale = clampScale(saved.scale ?? 1, PANEL_MIN_SCALE, PANEL_MAX_SCALE);
      if (isCollapsed) {
        panel.classList.remove('layout-panel-scaled');
        panel.style.transform = '';
        panel.style.height = '';
        panel.style.marginLeft = '';
        this.syncPanelLiveMetrics();
        return;
      }

      const baseWidth = this._getPanelBaseWidth(panel);
      const comp = computePanelScaleCompensation({ baseWidth, scale });

      if (comp.isScaled) {
        panel.classList.add('layout-panel-scaled');
        panel.style.setProperty('--panel-scale', String(comp.scale));
        panel.style.transformOrigin = 'top right';
        panel.style.transform = `scale(${comp.scale})`;
        panel.style.height = comp.heightCss;
        panel.style.marginLeft = `${comp.marginLeftPx}px`;
      } else {
        panel.classList.remove('layout-panel-scaled');
        panel.style.removeProperty('--panel-scale');
        panel.style.transform = '';
        panel.style.transformOrigin = '';
        panel.style.height = '';
        panel.style.marginLeft = '';
      }

      this._updatePanelControlsLabel(comp.scale);
      this.syncPanelLiveMetrics();
    }

    _setPanelScale(nextScale, persist = false) {
      const clamped = clampScale(nextScale, PANEL_MIN_SCALE, PANEL_MAX_SCALE);
      const existing = this.savedPositions[CONTROL_PANEL_ID] || {};
      if (Math.abs(clamped - 1) <= 0.001 && !existing.width) {
        delete this.savedPositions[CONTROL_PANEL_ID];
      } else {
        this.savedPositions[CONTROL_PANEL_ID] = {
          ...existing,
          scale: clamped,
          isPanel: true
        };
      }
      this._applyPanelSavedState();
      if (persist) this._savePositions();
      return clamped;
    }

    _onResize() {
      if (this.resizeRafId) return;
      this.resizeRafId = requestAnimationFrame(() => {
        this.resizeRafId = null;
        this._applySavedPositions();
        if (this.headerEl && this.headerCustomPos) {
          const hr = this.headerEl.getBoundingClientRect();
          const clamped = clampHeaderPosition({
            left: this.headerCustomPos.left,
            top: this.headerCustomPos.top,
            headerWidth: hr.width || 360,
            headerHeight: hr.height || 44,
            viewportWidth: window.innerWidth || DEFAULT_VIEWPORT_W,
            viewportHeight: window.innerHeight || DEFAULT_VIEWPORT_H
          });
          this.headerCustomPos = clamped;
          this.headerEl.style.left = `${clamped.left}px`;
          this.headerEl.style.top = `${clamped.top}px`;
          this.headerEl.style.right = 'auto';
          this.headerEl.style.bottom = 'auto';
        }
        this.syncPanelLiveMetrics();
      });
    }

    _onLanguageChange() {
      if (this.isActive) {
        this._refreshLabels();
      }
    }

    _refreshLabels() {
      document.querySelectorAll('.layout-edit-badge').forEach(badge => {
        const parent = badge.parentElement;
        if (!parent) return;
        const def = DRAGGABLE_ELEMENTS.find(d => d.id === parent.id);
        if (def) {
          this._updateElementBadgeText(def, badge);
        }
      });

      const titleEl = document.querySelector('.layout-edit-title');
      if (titleEl) titleEl.textContent = this._t('layout_editor_title', 'Layout Editor');

      const resetBtn = document.getElementById('layout-edit-reset-btn');
      if (resetBtn) resetBtn.textContent = `🔄 ${this._t('layout_reset', 'Reset')}`;

      const closeBtn = document.getElementById('layout-edit-close-btn');
      if (closeBtn) closeBtn.textContent = `✕ ${this._t('layout_close', 'Close')}`;
    }

    _updateElementBadgeText(def, badgeEl) {
      const badge = badgeEl || document.querySelector(`#${def.id} > .layout-edit-badge`);
      if (!badge) return;
      const pct = Math.round(this._getElementScale(def.id) * 100);
      badge.textContent = `${this._getLabel(def)} · ${pct}%`;
    }

    _updatePanelControlsLabel(scale) {
      const readout = document.getElementById('layout-panel-scale-val');
      if (readout) {
        readout.textContent = `${Math.round(scale * 100)}%`;
      }
    }

    // ================================================================
    // TOGGLE / ACTIVATE / DEACTIVATE
    // ================================================================
    _onKeyDown(e) {
      if (e.key === 'Escape' && this.isActive) {
        e.preventDefault();
        e.stopPropagation();
        this.deactivate();
        return;
      }

      if (e.key === TOGGLE_KEY) {
        const tag = (e.target && e.target.tagName ? e.target.tagName : '').toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
        if (e.target && e.target.isContentEditable) return;

        e.preventDefault();
        e.stopPropagation();
        this.toggle();
      }
    }

    toggle() {
      if (this.isActive) this.deactivate();
      else this.activate();
    }

    activate() {
      if (this.isActive) return;
      this.isActive = true;

      const toggleBtn = document.getElementById('btn-toggle-layout-editor');
      if (toggleBtn) toggleBtn.classList.add('active');

      document.body.classList.add('layout-edit-active');
      this._createOverlay();

      DRAGGABLE_ELEMENTS.forEach(def => {
        const el = document.getElementById(def.id);
        if (!el) return;

        const cs = getComputedStyle(el);
        if (el.classList.contains('hidden') || cs.display === 'none' || cs.visibility === 'hidden') {
          el.dataset.layoutWasHidden = 'true';
          el.classList.remove('hidden');
          el.classList.add('layout-preview-visible');
        }

        el.classList.add('layout-editable');

        // Label badge (includes live scale %)
        const badge = document.createElement('div');
        badge.className = 'layout-edit-badge';
        this._updateElementBadgeText(def, badge);

        const rect = el.getBoundingClientRect();
        if (rect.top < 65) badge.classList.add('badge-bottom');
        else badge.classList.add('badge-top');
        el.appendChild(badge);

        // Drag handle overlay (stays inside editable stacking context)
        const handle = document.createElement('div');
        handle.className = 'layout-drag-handle';
        handle.innerHTML = '<span class="layout-drag-icon">⠿</span>';
        handle.dataset.layoutId = def.id;

        handle.addEventListener('mousedown', (e) => {
          if (e.target && e.target.closest && e.target.closest('#btn-toggle-layout-editor')) return;
          this._startDrag(e, def, false);
        });
        handle.addEventListener('touchstart', (e) => {
          if (e.target && e.target.closest && e.target.closest('#btn-toggle-layout-editor')) return;
          this._startDrag(e, def, false);
        }, { passive: false });
        el.appendChild(handle);

        // Corner scale handle (bottom-right, deterministic origin 0 0)
        const scaleHandle = document.createElement('div');
        scaleHandle.className = 'layout-scale-handle';
        scaleHandle.title = 'Scale (65% – 145%)';
        scaleHandle.dataset.layoutScaleId = def.id;
        scaleHandle.addEventListener('mousedown', (e) => this._startScale(e, def));
        scaleHandle.addEventListener('touchstart', (e) => this._startScale(e, def), { passive: false });
        el.appendChild(scaleHandle);
      });

      this._attachPanelEditControls();
      this.syncPanelLiveMetrics();
      this._showToast(this._t('layout_mode_on', '🔓 Layout Mode On — Drag or resize from corner (ESC: Exit)'));
    }

    deactivate() {
      if (!this.isActive) return;
      this.isActive = false;

      // Finish any in-progress drag / scale / header drag cleanly
      this._endDrag();
      this._endScale();
      this._endHeaderDrag();

      const toggleBtn = document.getElementById('btn-toggle-layout-editor');
      if (toggleBtn) toggleBtn.classList.remove('active');

      document.querySelectorAll('.layout-editable').forEach(el => {
        el.classList.remove('layout-editable', 'layout-dragging', 'layout-scaling');
      });

      document.querySelectorAll('.layout-edit-badge, .layout-drag-handle, .layout-scale-handle, .layout-panel-controls').forEach(el => {
        el.remove();
      });
      this.panelControlsEl = null;
      this.panelScaleHandleEl = null;

      DRAGGABLE_ELEMENTS.forEach(def => {
        const el = document.getElementById(def.id);
        if (!el) return;
        if (el.dataset.layoutWasHidden === 'true') {
          delete el.dataset.layoutWasHidden;
          el.classList.remove('layout-preview-visible');
          el.classList.add('hidden');
        }
      });

      this._hidePositionGuide(true);
      this._removeOverlay();
      document.body.classList.remove('layout-edit-active');

      this._savePositions();
      this.syncPanelLiveMetrics();
      this._showToast(this._t('layout_mode_off', '🔒 Layout Mode Off — Positions & scales saved'));
    }

    _attachPanelEditControls() {
      const panel = document.getElementById(CONTROL_PANEL_ID);
      if (!panel) return;
      if (panel.classList.contains('panel-collapsed') || document.body.classList.contains('desktop-panel-collapsed')) return;

      // Compact inline scale controls anchored on the panel overlay
      const ctrl = document.createElement('div');
      ctrl.id = 'layout-panel-controls';
      ctrl.className = 'layout-panel-controls';
      const curScale = this._getElementScale(CONTROL_PANEL_ID);
      ctrl.innerHTML = `
        <span class="lpc-label">📐 Panel</span>
        <button type="button" class="lpc-btn" id="layout-panel-scale-down" title="Shrink panel">−</button>
        <span class="lpc-val" id="layout-panel-scale-val">${Math.round(curScale * 100)}%</span>
        <button type="button" class="lpc-btn" id="layout-panel-scale-up" title="Enlarge panel">+</button>
        <button type="button" class="lpc-btn lpc-reset" id="layout-panel-scale-reset" title="Reset panel scale to 100%">1:1</button>
      `;
      if (this.overlayEl) this.overlayEl.appendChild(ctrl);
      this.panelControlsEl = ctrl;

      const btnDown = document.getElementById('layout-panel-scale-down');
      const btnUp = document.getElementById('layout-panel-scale-up');
      const btnReset = document.getElementById('layout-panel-scale-reset');
      if (btnDown) btnDown.addEventListener('click', () => this._setPanelScale(this._getElementScale(CONTROL_PANEL_ID) - 0.05, true));
      if (btnUp) btnUp.addEventListener('click', () => this._setPanelScale(this._getElementScale(CONTROL_PANEL_ID) + 0.05, true));
      if (btnReset) btnReset.addEventListener('click', () => this._setPanelScale(1, true));

      // Bottom-left drag resize handle on #control-panel
      const handle = document.createElement('div');
      handle.className = 'layout-scale-handle is-panel-handle';
      handle.title = 'Scale panel (75% – 125%)';
      handle.addEventListener('mousedown', (e) => this._startPanelScale(e));
      handle.addEventListener('touchstart', (e) => this._startPanelScale(e), { passive: false });
      panel.appendChild(handle);
      this.panelScaleHandleEl = handle;
    }

    // ================================================================
    // DRAG & DROP (HUD ELEMENTS)
    // ================================================================
    _startDrag(e, def, isAltDrag = false) {
      e.preventDefault();
      e.stopPropagation();

      const el = document.getElementById(def.id);
      if (!el) return;

      const pt = e.touches && e.touches[0] ? e.touches[0] : e;
      const startRect = this._normalizeElementToFixed(el, def);

      this.dragState = {
        def,
        el,
        isAltDrag,
        startMouseX: pt.clientX,
        startMouseY: pt.clientY,
        startLeft: Math.round(startRect.left),
        startTop: Math.round(startRect.top),
        renderedWidth: startRect.width,
        renderedHeight: startRect.height,
        originalTransition: el.style.transition
      };

      el.style.transition = 'none';
      el.classList.add('layout-dragging');
      this._showPositionGuide(el, this._getElementScale(def.id));
    }

    _handleDragMove(clientX, clientY, e) {
      if (!this.dragState) return;
      if (e && e.cancelable) e.preventDefault();

      const { def, el, startMouseX, startMouseY, startLeft, startTop, renderedWidth, renderedHeight } = this.dragState;
      const nextPos = computeDragPosition({
        startLeft,
        startTop,
        startMouseX,
        startMouseY,
        mouseX: clientX,
        mouseY: clientY,
        renderedWidth,
        renderedHeight,
        viewportWidth: window.innerWidth || DEFAULT_VIEWPORT_W,
        viewportHeight: window.innerHeight || DEFAULT_VIEWPORT_H,
        margin: 4
      });

      el.style.setProperty('left', `${nextPos.left}px`, 'important');
      el.style.setProperty('top', `${nextPos.top}px`, 'important');
      el.style.setProperty('right', 'auto', 'important');
      el.style.setProperty('bottom', 'auto', 'important');

      const curScale = this._getElementScale(def.id);
      this.savedPositions[def.id] = {
        top: nextPos.top,
        left: nextPos.left,
        bottom: null,
        right: null,
        scale: curScale,
        hasCustomPosition: true
      };

      this._updatePositionGuide(el, curScale);
    }

    _endDrag() {
      if (!this.dragState) return;
      const { el, originalTransition, isAltDrag } = this.dragState;
      el.style.transition = originalTransition || '';
      el.classList.remove('layout-dragging');
      this._hidePositionGuide(false);
      this.dragState = null;
      this._savePositions();
      if (isAltDrag) {
        this._showToast(this._t('layout_alt_drag_saved', '📍 Konum kaydedildi'));
      }
    }

    // ================================================================
    // CORNER SCALING (HUD ELEMENTS & CONTROL PANEL)
    // ================================================================
    _startScale(e, def) {
      e.preventDefault();
      e.stopPropagation();

      const el = document.getElementById(def.id);
      if (!el) return;

      const pt = e.touches && e.touches[0] ? e.touches[0] : e;
      const rect = this._normalizeElementToFixed(el, def);
      const startScale = this._getElementScale(def.id);
      // Freeze unscaled base dimensions at mousedown to prevent compounding drift
      const baseWidth = Math.max(24, rect.width / startScale);
      const baseHeight = Math.max(24, rect.height / startScale);

      this.scaleState = {
        mode: 'hud',
        def,
        el,
        startScale,
        originLeft: rect.left,
        originTop: rect.top,
        baseWidth,
        baseHeight,
        grabOffsetX: (rect.left + rect.width) - pt.clientX,
        grabOffsetY: (rect.top + rect.height) - pt.clientY,
        originalTransition: el.style.transition
      };

      el.style.transition = 'none';
      el.classList.add('layout-scaling');
      this._showPositionGuide(el, startScale);
    }

    _startPanelScale(e) {
      e.preventDefault();
      e.stopPropagation();

      const panel = document.getElementById(CONTROL_PANEL_ID);
      if (!panel) return;
      if (panel.classList.contains('panel-collapsed')) return;

      const pt = e.touches && e.touches[0] ? e.touches[0] : e;
      const rect = panel.getBoundingClientRect();
      const startScale = this._getElementScale(CONTROL_PANEL_ID);
      const baseWidth = this._getPanelBaseWidth(panel);

      this.scaleState = {
        mode: 'panel',
        el: panel,
        startScale,
        baseWidth,
        grabOffsetX: pt.clientX - rect.left,
        originalTransition: panel.style.transition
      };

      panel.style.transition = 'none';
      panel.classList.add('layout-scaling');
      this._showPositionGuide(panel, startScale);
    }

    _handleScaleMove(clientX, clientY, e) {
      if (!this.scaleState) return;
      if (e && e.cancelable) e.preventDefault();

      const vw = window.innerWidth || DEFAULT_VIEWPORT_W;
      const vh = window.innerHeight || DEFAULT_VIEWPORT_H;

      if (this.scaleState.mode === 'panel') {
        const { el, baseWidth, startScale, grabOffsetX } = this.scaleState;
        const nextScale = computePanelScaleFromLeftPointer({
          viewportWidth: vw,
          baseWidth,
          startScale,
          grabOffsetX,
          mouseX: clientX
        });
        this._setPanelScale(nextScale, false);
        this._updatePositionGuide(el, nextScale);
        return;
      }

      const { def, el, originLeft, originTop, baseWidth, baseHeight, startScale, grabOffsetX, grabOffsetY } = this.scaleState;
      const nextScale = computeScaleFromPointer({
        originLeft,
        originTop,
        baseWidth,
        baseHeight,
        startScale,
        grabOffsetX,
        grabOffsetY,
        mouseX: clientX,
        mouseY: clientY
      });

      el.style.setProperty('--layout-scale', String(nextScale));

      const clamped = clampElementRectToViewport({
        left: originLeft,
        top: originTop,
        width: baseWidth * nextScale,
        height: baseHeight * nextScale,
        viewportWidth: vw,
        viewportHeight: vh,
        margin: 4
      });

      el.style.setProperty('left', `${clamped.left}px`, 'important');
      el.style.setProperty('top', `${clamped.top}px`, 'important');

      this.savedPositions[def.id] = {
        top: clamped.top,
        left: clamped.left,
        bottom: null,
        right: null,
        scale: nextScale,
        hasCustomPosition: true
      };

      this._updateElementBadgeText(def);
      this._updatePositionGuide(el, nextScale);
    }

    _endScale() {
      if (!this.scaleState) return;
      const { el, originalTransition, mode } = this.scaleState;
      el.style.transition = originalTransition || '';
      el.classList.remove('layout-scaling');
      this._hidePositionGuide(false);
      this.scaleState = null;
      this._savePositions();
      if (mode === 'panel') {
        this.syncPanelLiveMetrics();
      }
    }

    // ================================================================
    // DRAGGABLE COMPACT EDITOR HEADER BAR
    // ================================================================
    _startHeaderDrag(e) {
      if (!this.headerEl) return;
      if (e.target && e.target.closest && e.target.closest('button')) return;
      e.preventDefault();
      e.stopPropagation();

      const pt = e.touches && e.touches[0] ? e.touches[0] : e;
      const rect = this.headerEl.getBoundingClientRect();
      this.headerEl.style.left = `${Math.round(rect.left)}px`;
      this.headerEl.style.top = `${Math.round(rect.top)}px`;
      this.headerEl.style.right = 'auto';
      this.headerEl.style.bottom = 'auto';
      this.headerEl.style.transform = 'none';

      this.headerDragState = {
        startMouseX: pt.clientX,
        startMouseY: pt.clientY,
        startLeft: rect.left,
        startTop: rect.top,
        width: rect.width,
        height: rect.height
      };
    }

    _handleHeaderDragMove(clientX, clientY, e) {
      if (!this.headerDragState || !this.headerEl) return;
      if (e && e.cancelable) e.preventDefault();
      const { startMouseX, startMouseY, startLeft, startTop, width, height } = this.headerDragState;
      const clamped = clampHeaderPosition({
        left: startLeft + (clientX - startMouseX),
        top: startTop + (clientY - startMouseY),
        headerWidth: width,
        headerHeight: height,
        viewportWidth: window.innerWidth || DEFAULT_VIEWPORT_W,
        viewportHeight: window.innerHeight || DEFAULT_VIEWPORT_H
      });
      this.headerCustomPos = clamped;
      this.headerEl.style.left = `${clamped.left}px`;
      this.headerEl.style.top = `${clamped.top}px`;
    }

    _endHeaderDrag() {
      this.headerDragState = null;
    }

    _flipHeaderDock() {
      if (!this.headerEl) return;
      this.headerCustomPos = null;
      this.headerDock = this.headerDock === 'top' ? 'bottom' : 'top';
      this.headerEl.classList.toggle('is-docked-bottom', this.headerDock === 'bottom');
      this.headerEl.style.left = '';
      this.headerEl.style.top = '';
      this.headerEl.style.right = '';
      this.headerEl.style.bottom = '';
      this.headerEl.style.transform = '';
    }

    // ================================================================
    // GLOBAL POINTER HANDLERS
    // ================================================================
    _onMouseMove(e) {
      if (this.headerDragState) {
        this._handleHeaderDragMove(e.clientX, e.clientY, e);
        return;
      }
      if (this.scaleState) {
        this._handleScaleMove(e.clientX, e.clientY, e);
        return;
      }
      if (this.dragState) {
        this._handleDragMove(e.clientX, e.clientY, e);
      }
    }

    _onTouchMove(e) {
      if (!e.touches || !e.touches[0]) return;
      const pt = e.touches[0];
      if (this.headerDragState) {
        this._handleHeaderDragMove(pt.clientX, pt.clientY, e);
        return;
      }
      if (this.scaleState) {
        this._handleScaleMove(pt.clientX, pt.clientY, e);
        return;
      }
      if (this.dragState) {
        this._handleDragMove(pt.clientX, pt.clientY, e);
      }
    }

    _onMouseUp() {
      this._endHeaderDrag();
      this._endScale();
      this._endDrag();
    }

    _onTouchEnd() {
      this._endHeaderDrag();
      this._endScale();
      this._endDrag();
    }

    // ================================================================
    // OVERLAY (CLICK-THROUGH) & COMPACT FLOATING HEADER
    // ================================================================
    _createOverlay() {
      if (this.overlayEl) return;

      const overlay = document.createElement('div');
      overlay.id = 'layout-edit-overlay';
      overlay.className = 'layout-edit-overlay';
      overlay.innerHTML = `
        <div class="layout-edit-header${this.headerDock === 'bottom' ? ' is-docked-bottom' : ''}" id="layout-edit-header">
          <div class="layout-edit-header-left layout-header-grip" title="Drag toolbar to move">
            <span class="layout-header-grip-dots">⠿</span>
            <span class="layout-edit-title">${this._t('layout_editor_title', 'Layout Editor')}</span>
            <span class="layout-edit-shortcut-badge">F6</span>
          </div>
          <div class="layout-edit-header-right">
            <button type="button" class="layout-edit-dock-btn" id="layout-edit-dock-btn" title="Dock Top / Bottom">⇅</button>
            <button type="button" class="layout-edit-reset-btn" id="layout-edit-reset-btn">
              🔄 ${this._t('layout_reset', 'Reset')}
            </button>
            <button type="button" class="layout-edit-close-btn" id="layout-edit-close-btn">
              ✕ ${this._t('layout_close', 'Close')}
            </button>
          </div>
        </div>
      `;

      document.body.appendChild(overlay);
      this.overlayEl = overlay;
      this.headerEl = document.getElementById('layout-edit-header');

      if (this.headerEl) {
        this.headerEl.addEventListener('mousedown', (e) => this._startHeaderDrag(e));
        this.headerEl.addEventListener('touchstart', (e) => this._startHeaderDrag(e), { passive: false });
      }

      const dockBtn = document.getElementById('layout-edit-dock-btn');
      if (dockBtn) dockBtn.addEventListener('click', () => this._flipHeaderDock());

      const closeBtn = document.getElementById('layout-edit-close-btn');
      if (closeBtn) closeBtn.addEventListener('click', () => this.deactivate());

      const resetBtn = document.getElementById('layout-edit-reset-btn');
      if (resetBtn) resetBtn.addEventListener('click', () => this._resetPositions());
    }

    _removeOverlay() {
      if (this.overlayEl) {
        this.overlayEl.remove();
        this.overlayEl = null;
        this.headerEl = null;
      }
    }

    // ================================================================
    // POSITION & SCALE GUIDE
    // ================================================================
    _showPositionGuide(el, scale = 1) {
      let guide = document.getElementById('layout-position-guide');
      if (!guide) {
        guide = document.createElement('div');
        guide.id = 'layout-position-guide';
        guide.className = 'layout-position-guide';
        document.body.appendChild(guide);
      }
      this._updatePositionGuide(el, scale);
      guide.classList.add('visible');
    }

    _updatePositionGuide(el, scale = 1) {
      const guide = document.getElementById('layout-position-guide');
      if (!guide || !el) return;

      const rect = el.getBoundingClientRect();
      const pct = Math.round((Number(scale) || 1) * 100);
      guide.innerHTML = `
        <span class="lpg-label">X:</span> <span class="lpg-value">${Math.round(rect.left)}px</span>
        <span class="lpg-sep">|</span>
        <span class="lpg-label">Y:</span> <span class="lpg-value">${Math.round(rect.top)}px</span>
        <span class="lpg-sep">|</span>
        <span class="lpg-label">%</span> <span class="lpg-value">${pct}%</span>
      `;

      const guideX = Math.min(rect.left + rect.width / 2 - 80, (window.innerWidth || DEFAULT_VIEWPORT_W) - 185);
      const guideY = Math.max(rect.top - 36, 12);
      guide.style.left = `${Math.max(8, Math.round(guideX))}px`;
      guide.style.top = `${Math.round(guideY)}px`;
    }

    _hidePositionGuide(immediate) {
      const guide = document.getElementById('layout-position-guide');
      if (!guide) return;
      if (immediate) {
        guide.remove();
        return;
      }
      guide.classList.remove('visible');
      setTimeout(() => {
        if (guide.parentNode && !guide.classList.contains('visible')) guide.remove();
      }, 180);
    }

    // ================================================================
    // COMPLETE RESET
    // ================================================================
    _resetPositions() {
      DRAGGABLE_ELEMENTS.forEach(def => {
        const el = document.getElementById(def.id);
        if (!el) return;

        el.style.removeProperty('top');
        el.style.removeProperty('left');
        el.style.removeProperty('bottom');
        el.style.removeProperty('right');
        el.style.removeProperty('margin');
        el.style.removeProperty('max-width');
        el.style.removeProperty('transform');
        el.style.removeProperty('transform-origin');
        el.style.removeProperty('--layout-scale');
        el.classList.remove('layout-custom-positioned', 'layout-dragging', 'layout-scaling');

        if (this.isActive) {
          this._updateElementBadgeText(def);
        }
      });

      const panel = document.getElementById(CONTROL_PANEL_ID);
      if (panel) {
        panel.style.removeProperty('width');
        panel.style.removeProperty('min-width');
        panel.style.removeProperty('max-width');
        panel.style.removeProperty('height');
        panel.style.removeProperty('margin-left');
        panel.style.removeProperty('transform');
        panel.style.removeProperty('transform-origin');
        panel.style.removeProperty('--panel-scale');
        panel.classList.remove('layout-panel-scaled', 'layout-scaling');
        this._updatePanelControlsLabel(1);
      }

      this.headerCustomPos = null;
      if (this.headerEl) {
        this.headerEl.style.left = '';
        this.headerEl.style.top = '';
        this.headerEl.style.right = '';
        this.headerEl.style.bottom = '';
        this.headerEl.style.transform = '';
      }

      this.savedPositions = {};
      this._savePositions();
      this.syncPanelLiveMetrics();
      this._showToast(this._t('layout_reset_done', '↩️ All widgets reset to default positions and scales'));
    }

    // ================================================================
    // TOAST NOTIFICATION
    // ================================================================
    _showToast(message) {
      const existing = document.getElementById('layout-toast');
      if (existing) existing.remove();

      if (this.toastTimeout) clearTimeout(this.toastTimeout);

      const toast = document.createElement('div');
      toast.id = 'layout-toast';
      toast.className = 'layout-toast';
      toast.textContent = message;
      document.body.appendChild(toast);

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          toast.classList.add('visible');
        });
      });

      this.toastTimeout = setTimeout(() => {
        toast.classList.remove('visible');
        setTimeout(() => toast.remove(), 260);
      }, 2800);
    }

    // ================================================================
    // I18N HELPER
    // ================================================================
    _getLabel(def) {
      return this._t(def.labelKey, def.labelFallback);
    }

    _t(key, fallback) {
      if (typeof window !== 'undefined' && typeof window.i18n !== 'undefined' && window.i18n.t) {
        const val = window.i18n.t(key);
        if (val && val !== key) return val;
      }
      return fallback || key;
    }
  }

  return {
    LayoutEditor,
    DRAGGABLE_ELEMENTS,
    CONTROL_PANEL_ID,
    STORAGE_KEY,
    math: {
      HUD_MIN_SCALE,
      HUD_MAX_SCALE,
      PANEL_MIN_SCALE,
      PANEL_MAX_SCALE,
      clampScale,
      computePanelLiveMetrics,
      computePanelScaleCompensation,
      clampElementRectToViewport,
      computeDragPosition,
      computeScaleFromPointer,
      computePanelScaleFromLeftPointer,
      normalizeSavedEntry,
      clampHeaderPosition
    }
  };
});
