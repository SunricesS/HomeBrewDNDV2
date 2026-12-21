/**
 * WebDND — BG3 Zemin Yüzeyleri (Surfaces) İstemci Katmanı
 * Harita üzerinde sıfır metin kalabalığı prensibiyle yalnızca doku desenli poligon/daire çizer,
 * Fog of War görünürlüğünü uygular, sağ tık inceleme kartını ve DM yüzey çizim aracını yönetir.
 */
(function () {
  'use strict';

  const SURF_NS = 'http://www.w3.org/2000/svg';

  const LEGACY_THEME_STYLES = {
    fire: { fill: 'rgba(239, 68, 68, 0.34)', stroke: 'rgba(249, 115, 22, 0.88)', patternId: 'bg3-surface-pat-fire' },
    acid: { fill: 'rgba(132, 204, 22, 0.34)', stroke: 'rgba(163, 230, 53, 0.88)', patternId: 'bg3-surface-pat-acid' },
    ice: { fill: 'rgba(56, 189, 248, 0.30)', stroke: 'rgba(186, 230, 253, 0.88)', patternId: 'bg3-surface-pat-ice' },
    grease: { fill: 'rgba(161, 98, 7, 0.38)', stroke: 'rgba(217, 119, 6, 0.86)', patternId: 'bg3-surface-pat-grease' },
    web: { fill: 'rgba(226, 232, 240, 0.28)', stroke: 'rgba(248, 250, 252, 0.84)', patternId: 'bg3-surface-pat-web' },
    spike_growth: { fill: 'rgba(21, 128, 61, 0.36)', stroke: 'rgba(74, 222, 128, 0.86)', patternId: 'bg3-surface-pat-spike' },
    nature: { fill: 'rgba(21, 128, 61, 0.34)', stroke: 'rgba(74, 222, 128, 0.82)', patternId: 'bg3-surface-pat-spike' },
    bramble: { fill: 'rgba(21, 128, 61, 0.34)', stroke: 'rgba(74, 222, 128, 0.82)', patternId: 'bg3-surface-pat-spike' },
    water: { fill: 'rgba(14, 165, 233, 0.30)', stroke: 'rgba(56, 189, 248, 0.86)', patternId: 'bg3-surface-pat-water' },
    poison: { fill: 'rgba(139, 92, 246, 0.28)', stroke: 'rgba(167, 139, 250, 0.82)', patternId: 'bg3-surface-pat-custom' },
    lightning: { fill: 'rgba(14, 165, 233, 0.30)', stroke: 'rgba(125, 211, 252, 0.90)', patternId: 'bg3-surface-pat-water' },
    darkness: { fill: 'rgba(15, 23, 42, 0.56)', stroke: 'rgba(100, 116, 139, 0.80)', patternId: 'bg3-surface-pat-custom' },
    holy: { fill: 'rgba(250, 204, 21, 0.28)', stroke: 'rgba(253, 224, 71, 0.88)', patternId: 'bg3-surface-pat-custom' },
    custom: { fill: 'rgba(168, 85, 247, 0.30)', stroke: 'rgba(216, 180, 254, 0.86)', patternId: 'bg3-surface-pat-custom' }
  };

  let isDrawingSurface = false;
  let drawShapeMode = 'polygon'; // 'polygon' | 'circle'
  let drawCallback = null;
  let draftPoints = [];
  let circleCenter = null;
  let circleRadiusPx = 0;
  let previewOverlay = null;
  let previewShapeEl = null;
  let previewHintBanner = null;
  let activeQuickSurfaceType = 'fire';
  let quickDrawActive = false;

  function getS() {
    return window.WebDndSurfaces || null;
  }

  function isClientDm() {
    return typeof role !== 'undefined' && role === 'dm';
  }

  function getClientMapCoords(e) {
    const container = document.getElementById('map-container');
    if (!container) return { x: 0, y: 0 };
    const rect = container.getBoundingClientRect();
    const zoom = Number(window.__webdnd_zoom) || 1;
    const panX = Number(window.__webdnd_panX) || 0;
    const panY = Number(window.__webdnd_panY) || 0;
    return {
      x: Math.round(((e.clientX - rect.left) - panX) / zoom),
      y: Math.round(((e.clientY - rect.top) - panY) / zoom)
    };
  }

  function ensureTerrainSvgLayer() {
    const mapWrapper = document.getElementById('map-wrapper');
    if (!mapWrapper) return null;

    let svg = document.getElementById('terrain-hazards-layer');
    if (!svg) {
      svg = document.createElementNS(SURF_NS, 'svg');
      svg.id = 'terrain-hazards-layer';
      svg.style.position = 'absolute';
      svg.style.inset = '0';
      svg.style.width = '100%';
      svg.style.height = '100%';
      svg.style.pointerEvents = 'none';
      svg.style.zIndex = '9';
      svg.style.overflow = 'visible';
      mapWrapper.appendChild(svg);
    }

    if (!svg.querySelector('#bg3-surface-patterns-defs')) {
      const defs = document.createElementNS(SURF_NS, 'defs');
      defs.id = 'bg3-surface-patterns-defs';
      defs.innerHTML = `
        <pattern id="bg3-surface-pat-fire" width="18" height="18" patternUnits="userSpaceOnUse">
          <rect width="18" height="18" fill="rgba(239,68,68,0.30)" />
          <path d="M2,14 Q6,6 9,12 T16,8" fill="none" stroke="rgba(251,146,60,0.48)" stroke-width="1.6" />
          <circle cx="5" cy="5" r="1.4" fill="rgba(254,240,138,0.52)" />
        </pattern>
        <pattern id="bg3-surface-pat-acid" width="16" height="16" patternUnits="userSpaceOnUse">
          <rect width="16" height="16" fill="rgba(132,204,22,0.30)" />
          <circle cx="5" cy="5" r="2.2" fill="none" stroke="rgba(190,242,100,0.55)" stroke-width="1.2" />
          <circle cx="12" cy="11" r="1.5" fill="rgba(217,249,157,0.45)" />
        </pattern>
        <pattern id="bg3-surface-pat-ice" width="20" height="20" patternUnits="userSpaceOnUse">
          <rect width="20" height="20" fill="rgba(56,189,248,0.26)" />
          <path d="M0,10 L10,0 L20,10 L10,20 Z" fill="none" stroke="rgba(224,242,254,0.48)" stroke-width="1.1" />
        </pattern>
        <pattern id="bg3-surface-pat-grease" width="18" height="18" patternUnits="userSpaceOnUse">
          <rect width="18" height="18" fill="rgba(161,98,7,0.36)" />
          <ellipse cx="6" cy="7" rx="4.2" ry="2.6" fill="rgba(217,119,6,0.34)" />
          <ellipse cx="13" cy="13" rx="3" ry="2" fill="rgba(120,53,15,0.34)" />
        </pattern>
        <pattern id="bg3-surface-pat-web" width="20" height="20" patternUnits="userSpaceOnUse">
          <rect width="20" height="20" fill="rgba(226,232,240,0.18)" />
          <path d="M0,0 L20,20 M20,0 L0,20 M10,0 L10,20 M0,10 L20,10" stroke="rgba(248,250,252,0.46)" stroke-width="0.9" />
          <circle cx="10" cy="10" r="5" fill="none" stroke="rgba(248,250,252,0.36)" stroke-width="0.8" />
        </pattern>
        <pattern id="bg3-surface-pat-spike" width="16" height="16" patternUnits="userSpaceOnUse">
          <rect width="16" height="16" fill="rgba(21,128,61,0.32)" />
          <path d="M3,13 L6,4 L9,13 M9,11 L12,3 L14,11" fill="none" stroke="rgba(74,222,128,0.58)" stroke-width="1.4" stroke-linejoin="round" />
        </pattern>
        <pattern id="bg3-surface-pat-water" width="20" height="14" patternUnits="userSpaceOnUse">
          <rect width="20" height="14" fill="rgba(14,165,233,0.26)" />
          <path d="M0,7 Q5,3 10,7 T20,7" fill="none" stroke="rgba(125,211,252,0.52)" stroke-width="1.3" />
        </pattern>
        <pattern id="bg3-surface-pat-custom" width="16" height="16" patternUnits="userSpaceOnUse">
          <rect width="16" height="16" fill="rgba(168,85,247,0.26)" />
          <path d="M0,16 L16,0" stroke="rgba(216,180,254,0.40)" stroke-width="1.2" stroke-dasharray="3 3" />
        </pattern>
      `;
      svg.insertBefore(defs, svg.firstChild);
    }
    return svg;
  }

  function resolveSurfaceVisual(surface) {
    const themeKey = String(surface?.theme || '').toLowerCase();
    if (themeKey && LEGACY_THEME_STYLES[themeKey] && surface?.surfaceType === 'custom') {
      return LEGACY_THEME_STYLES[themeKey];
    }
    const sType = String(surface?.surfaceType || 'custom').toLowerCase();
    return LEGACY_THEME_STYLES[sType] || LEGACY_THEME_STYLES.custom;
  }

  function getNormalizedSurfaceList() {
    const S = getS();
    const markersObj = window.__webdnd_markers || {};
    if (S?.extractSurfacesFromMarkers) {
      return S.extractSurfacesFromMarkers(markersObj);
    }
    return Object.values(markersObj).filter(m => m && m.objectType === 'terrain');
  }

  function isSurfaceVisibleUnderFog(surface) {
    if (isClientDm()) return true;
    const fogApi = window.__webdnd_fog;
    if (!fogApi || !fogApi.isFogEnabled?.()) return true;
    if (typeof fogApi.isPointVisibleOrExplored !== 'function') return true;

    const pts = Array.isArray(surface?.points) && surface.points.length >= 3
      ? [{ x: surface.cx, y: surface.cy }, ...surface.points]
      : [{ x: surface.cx, y: surface.cy }];

    for (let i = 0; i < pts.length; i++) {
      if (fogApi.isPointVisibleOrExplored(pts[i].x, pts[i].y)) {
        return true;
      }
    }
    return false;
  }

  function refreshSurfaceFogVisibility() {
    const svg = document.getElementById('terrain-hazards-layer');
    if (!svg) return;
    const list = getNormalizedSurfaceList();
    const byId = new Map(list.map(s => [String(s.id), s]));
    svg.querySelectorAll('.terrain-hazard-group').forEach(grp => {
      const sid = grp.getAttribute('data-marker-id') || grp.getAttribute('data-surface-id');
      const surf = sid ? byId.get(String(sid)) : null;
      const visible = surf ? isSurfaceVisibleUnderFog(surf) : true;
      grp.style.display = visible ? '' : 'none';
    });
  }

  function renderTerrainHazard(marker) {
    if (!marker || marker.objectType !== 'terrain') return;
    const svg = ensureTerrainSvgLayer();
    if (!svg) return;

    const S = getS();
    const surface = S?.normalizeSurfaceRecord ? S.normalizeSurfaceRecord(marker) : marker;
    if (!surface) return;

    const vis = resolveSurfaceVisual(surface);
    const oldEl = document.getElementById(`terrain-group-${marker.id}`);
    if (oldEl) oldEl.remove();

    const g = document.createElementNS(SURF_NS, 'g');
    g.id = `terrain-group-${marker.id}`;
    g.classList.add('terrain-hazard-group');
    g.setAttribute('data-marker-id', marker.id);
    g.setAttribute('data-surface-id', surface.id);
    g.setAttribute('data-surface-type', surface.surfaceType || 'custom');
    g.style.pointerEvents = 'none';
    if (!isSurfaceVisibleUnderFog(surface)) {
      g.style.display = 'none';
    }

    const pts = Array.isArray(surface.points) ? surface.points : [];
    const fillAttr = vis.patternId ? `url(#${vis.patternId})` : (surface.color || vis.fill);
    const strokeAttr = surface.strokeColor || vis.stroke;

    if (pts.length >= 3) {
      const poly = document.createElementNS(SURF_NS, 'polygon');
      poly.setAttribute('points', pts.map(p => `${p.x},${p.y}`).join(' '));
      poly.setAttribute('fill', fillAttr);
      poly.setAttribute('stroke', strokeAttr);
      poly.setAttribute('stroke-width', '2.5');
      poly.setAttribute('stroke-linejoin', 'round');
      poly.classList.add('terrain-hazard-poly', `surface-style-${surface.surfaceType || 'custom'}`);
      g.appendChild(poly);
    } else if ((surface.radiusPx || 0) > 0) {
      const circle = document.createElementNS(SURF_NS, 'circle');
      circle.setAttribute('cx', surface.cx);
      circle.setAttribute('cy', surface.cy);
      circle.setAttribute('r', surface.radiusPx);
      circle.setAttribute('fill', fillAttr);
      circle.setAttribute('stroke', strokeAttr);
      circle.setAttribute('stroke-width', '2.5');
      circle.classList.add('terrain-hazard-poly', `surface-style-${surface.surfaceType || 'custom'}`);
      g.appendChild(circle);
    } else {
      const rect = document.createElementNS(SURF_NS, 'rect');
      rect.setAttribute('x', surface.x || 0);
      rect.setAttribute('y', surface.y || 0);
      rect.setAttribute('width', surface.width || 100);
      rect.setAttribute('height', surface.height || 100);
      rect.setAttribute('rx', '12');
      rect.setAttribute('fill', fillAttr);
      rect.setAttribute('stroke', strokeAttr);
      rect.setAttribute('stroke-width', '2.5');
      rect.classList.add('terrain-hazard-poly', `surface-style-${surface.surfaceType || 'custom'}`);
      g.appendChild(rect);
    }

    svg.appendChild(g);
  }

  function removeTerrainHazard(markerId) {
    const grp = document.getElementById(`terrain-group-${markerId}`);
    if (grp) grp.remove();
    const pop = document.getElementById('bg3-surface-inspect-popover');
    if (pop && pop.dataset.surfaceId === String(markerId)) {
      closeSurfaceInspector();
    }
  }

  function playTerrainPulseEffect(markerId) {
    const grp = document.getElementById(`terrain-group-${markerId}`);
    if (!grp) return;
    const shape = grp.querySelector('.terrain-hazard-poly');
    if (!shape) return;
    shape.classList.remove('terrain-pulse-active');
    void shape.offsetWidth;
    shape.classList.add('terrain-pulse-active');
    setTimeout(() => shape.classList.remove('terrain-pulse-active'), 850);
  }

  // ============================================================
  // SAĞ TIK ZEMİN İNCELEME KARTI (#bg3-surface-inspect-popover)
  // ============================================================

  function ensureInspectorPopover() {
    let pop = document.getElementById('bg3-surface-inspect-popover');
    if (pop) return pop;
    pop = document.createElement('div');
    pop.id = 'bg3-surface-inspect-popover';
    pop.className = 'bg3-surface-inspect-popover hidden';
    document.body.appendChild(pop);
    return pop;
  }

  function closeSurfaceInspector() {
    const pop = document.getElementById('bg3-surface-inspect-popover');
    if (pop) {
      pop.classList.add('hidden');
      delete pop.dataset.surfaceId;
    }
  }

  function openSurfaceInspector(surfaceOrId, clientX = 200, clientY = 200) {
    const S = getS();
    let surface = null;
    if (typeof surfaceOrId === 'string') {
      const m = window.__webdnd_markers?.[surfaceOrId];
      if (m) surface = S?.normalizeSurfaceRecord ? S.normalizeSurfaceRecord(m) : m;
    } else if (surfaceOrId && typeof surfaceOrId === 'object') {
      surface = S?.normalizeSurfaceRecord ? S.normalizeSurfaceRecord(surfaceOrId) : surfaceOrId;
    }
    if (!surface || !isSurfaceVisibleUnderFog(surface)) return false;

    const info = S?.formatSurfaceInspectInfo
      ? S.formatSurfaceInspectInfo(surface)
      : {
          id: surface.id,
          title: `${surface.icon || '⚠️'} ${surface.name || 'Zemin Yüzeyi'}`,
          durationText: surface.durationRounds > 0 ? `${surface.remainingRounds} / ${surface.durationRounds} Tur` : 'Kalıcı',
          tags: [],
          description: surface.description || ''
        };

    const pop = ensureInspectorPopover();
    pop.dataset.surfaceId = String(surface.id);

    const esc = (str) => String(str || '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));

    const tagsHtml = (info.tags || []).map(t => `<span class="bg3-surface-tag">${esc(t)}</span>`).join('');
    const dmFooterHtml = isClientDm()
      ? `<div class="bg3-surface-inspect-dm-actions">
           <button type="button" class="bg3-surface-dm-btn" data-action="pulse">⚡ Tetikle</button>
           <button type="button" class="bg3-surface-dm-btn is-danger" data-action="delete">🗑️ Kaldır</button>
         </div>`
      : '';

    pop.innerHTML = `
      <div class="bg3-surface-inspect-header">
        <span class="bg3-surface-inspect-title">${esc(info.title)}</span>
        <span class="bg3-surface-inspect-dur">${esc(info.durationText)}</span>
      </div>
      ${tagsHtml ? `<div class="bg3-surface-tags-row">${tagsHtml}</div>` : ''}
      ${info.description ? `<p class="bg3-surface-inspect-desc">${esc(info.description)}</p>` : ''}
      ${dmFooterHtml}
    `;

    pop.classList.remove('hidden');

    const pad = 12;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pw = pop.offsetWidth || 260;
    const ph = pop.offsetHeight || 140;
    const left = Math.max(pad, Math.min(vw - pw - pad, Number(clientX) + 8));
    const top = Math.max(pad, Math.min(vh - ph - pad, Number(clientY) + 8));
    pop.style.left = `${left}px`;
    pop.style.top = `${top}px`;

    pop.querySelectorAll('.bg3-surface-dm-btn').forEach(btn => {
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const act = btn.getAttribute('data-action');
        if (act === 'delete' && window.socket) {
          window.socket.emit('deleteSurface', surface.id);
          closeSurfaceInspector();
        } else if (act === 'pulse' && window.socket) {
          window.socket.emit('triggerObjectTerrain', { markerId: surface.id });
          closeSurfaceInspector();
        }
      });
    });

    return true;
  }

  function findTopSurfaceAtPoint(mx, my) {
    const S = getS();
    const list = getNormalizedSurfaceList();
    for (let i = list.length - 1; i >= 0; i--) {
      const s = list[i];
      if (!isSurfaceVisibleUnderFog(s)) continue;
      const hit = S?.isPointInsideSurface
        ? S.isPointInsideSurface(mx, my, s, { ignoreElevation: true })
        : false;
      if (hit) return s;
    }
    return null;
  }

  function bindSurfaceInspectContextMenu() {
    const container = document.getElementById('map-container');
    if (!container || container.dataset.surfaceInspectBound) return;
    container.dataset.surfaceInspectBound = '1';

    container.addEventListener('contextmenu', (e) => {
      if (e.defaultPrevented) return;
      // ÖNCELİK 1: Saldırı / Büyü / Zıplama hedefleme modu aktifse sağ tık hedeflemeyi iptal eder, kart açılmaz
      if (window.__webdnd_isTargetingActive && window.__webdnd_isTargetingActive()) {
        return;
      }
      // ÖNCELİK 2: Harita Fog/Duvar editörü aktifse engelleme
      if (window.__webdnd_fog?.isEditorActive?.()) {
        return;
      }
      // ÖNCELİK 3: Token, Kapı veya HUD menüleri önceliklidir
      if (e.target.closest('.token, .player-token, .marker-token, .token-status-badge, .map-door-btn, #player-token-context-menu, #bg3-surface-inspect-popover, #bg3-surface-draw-bar, #map-draw-toolbar, #bg3-sfx-wrap, #bg3-sfx-toggle-btn, #bg3-sfx-popover, #map-zoom-controls, .modal')) {
        return;
      }
      if (isDrawingSurface) return;

      const { x, y } = getClientMapCoords(e);
      const hitSurface = findTopSurfaceAtPoint(x, y);
      if (!hitSurface) {
        closeSurfaceInspector();
        return;
      }

      e.preventDefault();
      e.stopPropagation();
      openSurfaceInspector(hitSurface, e.clientX, e.clientY);
    });

    document.addEventListener('mousedown', (e) => {
      if (!e.target.closest('#bg3-surface-inspect-popover, #token-context-ground-surface-btn')) {
        closeSurfaceInspector();
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeSurfaceInspector();
      }
    });
  }

  // ============================================================
  // DM YÜZEY ÇİZİM ARACI (POLİGON & DAİRE + HIZLI PRESET ÇUBUĞU)
  // ============================================================

  function buildSurfaceQuickBar() {
    let bar = document.getElementById('bg3-surface-draw-bar');
    if (bar) return bar;

    const S = getS();
    const presets = S?.SURFACE_PRESETS || {};
    const orderedKeys = ['fire', 'acid', 'ice', 'grease', 'web', 'spike_growth', 'water', 'custom'];

    bar = document.createElement('div');
    bar.id = 'bg3-surface-draw-bar';
    bar.className = 'bg3-surface-draw-bar hidden';

    const chipsHtml = orderedKeys.map(k => {
      const p = presets[k] || { icon: '⚠️', name: k };
      const shortLabel = p.name.split('(')[0].trim();
      return `<button type="button" class="bg3-surface-chip${k === activeQuickSurfaceType ? ' active' : ''}" data-stype="${k}" title="${p.name}">
        <span>${p.icon}</span><span>${shortLabel}</span>
      </button>`;
    }).join('');

    bar.innerHTML = `
      <div class="bg3-surface-draw-header">
        <span style="font-weight:700; color:#fde68a;">🌊 BG3 Zemin Yüzeyi Çiz</span>
        <div style="display:flex; gap:4px; align-items:center;">
          <button type="button" class="bg3-surface-shape-btn active" data-shape="polygon">⬡ Poligon</button>
          <button type="button" class="bg3-surface-shape-btn" data-shape="circle">⭕ Daire</button>
          <button type="button" id="bg3-surface-draw-close" class="bg3-surface-close-btn" title="Kapat (ESC)">✕</button>
        </div>
      </div>
      <div class="bg3-surface-chips-grid">${chipsHtml}</div>
      <div class="bg3-surface-draw-opts">
        <label>Süre (0=Kalıcı): <input type="number" id="bg3-surface-quick-dur" value="3" min="0" max="99" style="width:52px;"></label>
        <label>Save DC: <input type="number" id="bg3-surface-quick-dc" value="12" min="0" max="30" style="width:48px;"></label>
      </div>
      <div style="font-size:11px; color:#94a3b8; margin-top:4px;">Haritada sürükleyerek çizin (ESC ile iptal).</div>
    `;
    document.body.appendChild(bar);

    bar.querySelectorAll('.bg3-surface-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        activeQuickSurfaceType = btn.getAttribute('data-stype') || 'fire';
        bar.querySelectorAll('.bg3-surface-chip').forEach(b => b.classList.toggle('active', b === btn));
        const p = (getS()?.SURFACE_PRESETS || {})[activeQuickSurfaceType];
        const durEl = document.getElementById('bg3-surface-quick-dur');
        const dcEl = document.getElementById('bg3-surface-quick-dc');
        if (durEl && p && Number.isFinite(p.defaultDurationRounds)) durEl.value = p.defaultDurationRounds;
        if (dcEl && p && Number.isFinite(p.saveDc)) dcEl.value = p.saveDc;
      });
    });

    bar.querySelectorAll('.bg3-surface-shape-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        drawShapeMode = btn.getAttribute('data-shape') || 'polygon';
        bar.querySelectorAll('.bg3-surface-shape-btn').forEach(b => b.classList.toggle('active', b === btn));
      });
    });

    document.getElementById('bg3-surface-draw-close')?.addEventListener('click', () => {
      stopQuickSurfaceDraw();
    });

    return bar;
  }

  function startSurfaceDrawing({ shapeMode = null, onComplete = null, keepBar = false } = {}) {
    if (isDrawingSurface) cancelTerrainDrawing(true);
    isDrawingSurface = true;
    if (shapeMode) drawShapeMode = shapeMode;
    drawCallback = typeof onComplete === 'function' ? onComplete : null;
    draftPoints = [];
    circleCenter = null;
    circleRadiusPx = 0;

    const mapWrapper = document.getElementById('map-wrapper');
    if (!mapWrapper) return;
    if (typeof window.__webdnd_setDrawTool === 'function') window.__webdnd_setDrawTool('pan');

    previewOverlay = document.createElementNS(SURF_NS, 'svg');
    previewOverlay.id = 'terrain-draw-preview-svg';
    previewOverlay.style.position = 'absolute';
    previewOverlay.style.inset = '0';
    previewOverlay.style.width = '100%';
    previewOverlay.style.height = '100%';
    previewOverlay.style.zIndex = '999';
    previewOverlay.style.cursor = 'crosshair';
    previewOverlay.style.pointerEvents = 'all';

    previewShapeEl = document.createElementNS(SURF_NS, drawShapeMode === 'circle' ? 'circle' : 'polygon');
    previewShapeEl.setAttribute('fill', 'rgba(249, 115, 22, 0.28)');
    previewShapeEl.setAttribute('stroke', '#f97316');
    previewShapeEl.setAttribute('stroke-width', '3');
    previewShapeEl.setAttribute('stroke-dasharray', '6,4');
    previewOverlay.appendChild(previewShapeEl);
    mapWrapper.appendChild(previewOverlay);

    if (!keepBar) {
      previewHintBanner = document.createElement('div');
      previewHintBanner.style.cssText = 'position:fixed;top:16px;left:50%;transform:translateX(-50%);z-index:99999;background:rgba(15,23,42,0.92);border:1px solid #f59e0b;color:#fde68a;padding:8px 16px;border-radius:10px;font-weight:700;font-size:12px;pointer-events:none;box-shadow:0 8px 20px rgba(0,0,0,0.45);';
      previewHintBanner.textContent = '🖌️ Zemin alanını sürükleyerek çizin (ESC: İptal)';
      document.body.appendChild(previewHintBanner);
    }

    let drawingNow = false;
    const onDown = (e) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      e.preventDefault();
      drawingNow = true;
      const pt = getClientMapCoords(e);
      if (drawShapeMode === 'circle') {
        circleCenter = pt;
        circleRadiusPx = 25;
        if (previewShapeEl.tagName !== 'circle') {
          previewShapeEl.remove();
          previewShapeEl = document.createElementNS(SURF_NS, 'circle');
          previewShapeEl.setAttribute('fill', 'rgba(249, 115, 22, 0.28)');
          previewShapeEl.setAttribute('stroke', '#f97316');
          previewShapeEl.setAttribute('stroke-width', '3');
          previewShapeEl.setAttribute('stroke-dasharray', '6,4');
          previewOverlay.appendChild(previewShapeEl);
        }
        previewShapeEl.setAttribute('cx', circleCenter.x);
        previewShapeEl.setAttribute('cy', circleCenter.y);
        previewShapeEl.setAttribute('r', circleRadiusPx);
      } else {
        draftPoints = [pt];
        if (previewShapeEl.tagName !== 'polygon') {
          previewShapeEl.remove();
          previewShapeEl = document.createElementNS(SURF_NS, 'polygon');
          previewShapeEl.setAttribute('fill', 'rgba(249, 115, 22, 0.28)');
          previewShapeEl.setAttribute('stroke', '#f97316');
          previewShapeEl.setAttribute('stroke-width', '3');
          previewShapeEl.setAttribute('stroke-dasharray', '6,4');
          previewOverlay.appendChild(previewShapeEl);
        }
        previewShapeEl.setAttribute('points', `${pt.x},${pt.y}`);
      }
    };

    const onMove = (e) => {
      if (!drawingNow || !isDrawingSurface) return;
      e.stopPropagation();
      const pt = getClientMapCoords(e);
      if (drawShapeMode === 'circle' && circleCenter) {
        circleRadiusPx = Math.max(25, Math.round(Math.hypot(pt.x - circleCenter.x, pt.y - circleCenter.y)));
        previewShapeEl.setAttribute('r', circleRadiusPx);
      } else {
        const last = draftPoints[draftPoints.length - 1];
        if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) >= 16) {
          draftPoints.push(pt);
          previewShapeEl.setAttribute('points', draftPoints.map(p => `${p.x},${p.y}`).join(' '));
        }
      }
    };

    const onUp = (e) => {
      if (!drawingNow || !isDrawingSurface) return;
      e.stopPropagation();
      drawingNow = false;
      finishDrawing();
    };

    const onEsc = (e) => {
      if (e.key === 'Escape' && isDrawingSurface) {
        cancelTerrainDrawing(false);
        if (quickDrawActive) stopQuickSurfaceDraw();
      }
    };

    previewOverlay.addEventListener('mousedown', onDown);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    window.addEventListener('keydown', onEsc);
    previewOverlay._cleanup = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      window.removeEventListener('keydown', onEsc);
    };
  }

  function cleanupPreviewOverlay() {
    isDrawingSurface = false;
    if (previewOverlay) {
      if (typeof previewOverlay._cleanup === 'function') previewOverlay._cleanup();
      previewOverlay.remove();
      previewOverlay = null;
      previewShapeEl = null;
    }
    if (previewHintBanner) {
      previewHintBanner.remove();
      previewHintBanner = null;
    }
  }

  function finishDrawing() {
    const mode = drawShapeMode;
    const pts = [...draftPoints];
    const center = circleCenter ? { ...circleCenter } : null;
    const radius = circleRadiusPx;
    const cb = drawCallback;
    cleanupPreviewOverlay();

    if (mode === 'circle' && center && radius >= 25) {
      const polyPts = [];
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2;
        polyPts.push({ x: Math.round(center.x + Math.cos(ang) * radius), y: Math.round(center.y + Math.sin(ang) * radius) });
      }
      if (cb) cb({ shape: 'circle', points: polyPts, cx: center.x, cy: center.y, radiusPx: radius });
    } else if (pts.length >= 3) {
      if (cb) cb({ shape: 'polygon', points: pts });
    } else if (quickDrawActive) {
      startSurfaceDrawing({ shapeMode: mode, onComplete: cb, keepBar: true });
    }
  }

  function cancelTerrainDrawing(silent = false) {
    cleanupPreviewOverlay();
    if (!silent) {
      const modal = document.getElementById('dm-create-marker-modal');
      if (modal && !quickDrawActive) modal.classList.remove('hidden');
    }
  }

  function startQuickSurfaceDraw() {
    if (!isClientDm()) return;
    quickDrawActive = true;
    const bar = buildSurfaceQuickBar();
    bar.classList.remove('hidden');
    const toolbarBtn = document.getElementById('dm-quick-surface-tool-btn');
    if (toolbarBtn) toolbarBtn.classList.add('active');

    const handleComplete = (geom) => {
      if (!geom) return;
      const S = getS();
      const preset = (S?.SURFACE_PRESETS || {})[activeQuickSurfaceType] || S?.SURFACE_PRESETS?.fire || {};
      const durInput = parseInt(document.getElementById('bg3-surface-quick-dur')?.value ?? preset.defaultDurationRounds ?? 3, 10);
      const dcInput = parseInt(document.getElementById('bg3-surface-quick-dc')?.value ?? preset.saveDc ?? 12, 10);
      if (window.socket) {
        window.socket.emit('createSurface', {
          surfaceType: activeQuickSurfaceType,
          name: preset.name || activeQuickSurfaceType,
          icon: preset.icon || '⚠️',
          theme: preset.theme || activeQuickSurfaceType,
          shape: geom.shape,
          points: geom.points,
          cx: geom.cx,
          cy: geom.cy,
          radiusPx: geom.radiusPx,
          durationRounds: Number.isFinite(durInput) ? Math.max(0, durInput) : 3,
          saveDc: Number.isFinite(dcInput) ? Math.max(0, dcInput) : 12
        });
      }
      if (quickDrawActive) {
        startSurfaceDrawing({ shapeMode: drawShapeMode, onComplete: handleComplete, keepBar: true });
      }
    };

    startSurfaceDrawing({ shapeMode: drawShapeMode, onComplete: handleComplete, keepBar: true });
  }

  function stopQuickSurfaceDraw() {
    quickDrawActive = false;
    cleanupPreviewOverlay();
    const bar = document.getElementById('bg3-surface-draw-bar');
    if (bar) bar.classList.add('hidden');
    const toolbarBtn = document.getElementById('dm-quick-surface-tool-btn');
    if (toolbarBtn) toolbarBtn.classList.remove('active');
  }

  function toggleQuickSurfaceDraw() {
    if (quickDrawActive) {
      stopQuickSurfaceDraw();
    } else {
      startQuickSurfaceDraw();
    }
  }

  // Eski modal butonundan çağrılan serbest çizim köprüsü
  function startTerrainDrawing(callback) {
    startSurfaceDrawing({
      shapeMode: 'polygon',
      onComplete: (geom) => {
        const pts = geom?.points || [];
        if (typeof callback === 'function') callback(pts);
        const countEl = document.getElementById('dm-marker-terrain-points-count');
        const statusEl = document.getElementById('dm-marker-terrain-drawn-status');
        if (countEl && statusEl) {
          countEl.textContent = pts.length;
          statusEl.style.display = 'block';
        }
        const modal = document.getElementById('dm-create-marker-modal');
        if (modal) modal.classList.remove('hidden');
      }
    });
  }

  function setupTerrainListeners() {
    if (!window.socket) return;

    window.socket.on('objectTerrainPulseApplied', (data) => {
      if (data?.markerId) playTerrainPulseEffect(data.markerId);
      const sfx = window.__webdnd_sfx;
      if (sfx && Array.isArray(data?.affectedTargets) && data.affectedTargets.length > 0) {
        const marker = window.__webdnd_markers?.[data.markerId];
        const surf = marker ? (getS()?.normalizeSurfaceRecord ? getS().normalizeSurfaceRecord(marker) : marker) : null;
        const allowed = typeof sfx.shouldPlaySpatialSfx === 'function'
          ? sfx.shouldPlaySpatialSfx({
              isDm: isClientDm(),
              fogEnabled: Boolean(window.__webdnd_fog?.isFogEnabled?.()),
              isVisibleToPlayer: surf ? isSurfaceVisibleUnderFog(surf) : false
            })
          : true;
        if (allowed) {
          sfx.play('surface_trigger', { surfaceType: data.surfaceType || surf?.surfaceType });
        }
      }
    });

    window.socket.on('surfaceReactionTriggered', (data) => {
      if (data?.markerId) {
        const m = window.__webdnd_markers?.[data.markerId];
        if (m) renderTerrainHazard(m);
        playTerrainPulseEffect(data.markerId);
      }
      const sfx = window.__webdnd_sfx;
      if (sfx && data) {
        const marker = window.__webdnd_markers?.[data.markerId];
        const surfRaw = data.surface || marker;
        const surf = surfRaw ? (getS()?.normalizeSurfaceRecord ? getS().normalizeSurfaceRecord(surfRaw) : surfRaw) : null;
        const allowed = typeof sfx.shouldPlaySpatialSfx === 'function'
          ? sfx.shouldPlaySpatialSfx({
              isDm: isClientDm(),
              fogEnabled: Boolean(window.__webdnd_fog?.isFogEnabled?.()),
              isVisibleToPlayer: surf ? isSurfaceVisibleUnderFog(surf) : false
            })
          : true;
        if (allowed) {
          const isFireBlast = data.newSurfaceType === 'fire' && (
            data.previousSurfaceType === 'grease' ||
            data.previousSurfaceType === 'web' ||
            /ignit|explod/i.test(String(data.reactionType || ''))
          );
          if (isFireBlast) {
            sfx.play('explosion');
          } else {
            sfx.play('surface_trigger', { surfaceType: data.newSurfaceType || data.previousSurfaceType });
          }
        }
      }
    });

    window.socket.on('newMarker', (marker) => {
      if (marker && marker.objectType === 'terrain') renderTerrainHazard(marker);
    });

    window.socket.on('updateMarkerData', (marker) => {
      if (marker && marker.objectType === 'terrain') renderTerrainHazard(marker);
    });

    window.socket.on('removeMarker', (markerId) => {
      removeTerrainHazard(markerId);
    });
  }

  function initTerrainSystem() {
    bindSurfaceInspectContextMenu();
    const drawBtn = document.getElementById('dm-marker-btn-draw-terrain');
    if (drawBtn && !drawBtn.dataset.terrainBound) {
      drawBtn.dataset.terrainBound = '1';
      drawBtn.addEventListener('click', (e) => {
        e.preventDefault();
        const modal = document.getElementById('dm-create-marker-modal');
        if (modal) modal.classList.add('hidden');
        startTerrainDrawing((pts) => {
          window.__webdnd_pendingTerrainPoints = pts;
        });
      });
    }

    const quickBtn = document.getElementById('dm-quick-surface-tool-btn');
    if (quickBtn && !quickBtn.dataset.surfaceBound) {
      quickBtn.dataset.surfaceBound = '1';
      quickBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleQuickSurfaceDraw();
      });
    }

    if (window.socket) {
      setupTerrainListeners();
    } else {
      window.addEventListener('load', setupTerrainListeners);
    }

    if (window.__webdnd_markers) {
      Object.values(window.__webdnd_markers).forEach(m => {
        if (m && m.objectType === 'terrain') renderTerrainHazard(m);
      });
    }
  }

  window.__webdnd_renderTerrainHazard = renderTerrainHazard;
  window.__webdnd_removeTerrainHazard = removeTerrainHazard;
  window.__webdnd_startTerrainDrawing = startTerrainDrawing;
  window.__webdnd_refreshSurfaceFogVisibility = refreshSurfaceFogVisibility;
  window.__webdnd_openSurfaceInspector = openSurfaceInspector;
  window.__webdnd_closeSurfaceInspector = closeSurfaceInspector;
  window.__webdnd_toggleSurfaceDrawTool = toggleQuickSurfaceDraw;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initTerrainSystem);
  } else {
    initTerrainSystem();
  }
})();
