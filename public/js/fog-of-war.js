// ============================================================
// WebDND — Fog of War (Savaş Sisi), Harita Edit Modu (Duvar/İç Mekân) & Harita Kütüphanesi
// ============================================================

(function () {
  'use strict';

  const LOCAL_MAPS_KEY = 'webdnd_saved_maps_v1';
  const t = (key, params, fallback) => (window.I18n ? window.I18n.t(key, params, fallback) : (fallback || key));

  function escapeHtml(text) {
    if (text == null) return '';
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function getFogMath() {
    return window.WebDndFogMath || null;
  }

  function getMapDims() {
    const mc = document.getElementById('map-content');
    const w = (mc && (mc.clientWidth || parseInt(mc.style.width, 10))) || 2000;
    const h = (mc && (mc.clientHeight || parseInt(mc.style.height, 10))) || 1500;
    return { w: Math.max(200, w), h: Math.max(200, h) };
  }

  function getGridCellSize() {
    if (window.__webdnd_grid && typeof window.__webdnd_grid.getSettings === 'function') {
      return Math.max(10, Number(window.__webdnd_grid.getSettings().size) || 50);
    }
    return 50;
  }

  function isDmRole() {
    return typeof role !== 'undefined' && role === 'dm';
  }

  function extractBgUrlFromDom() {
    const mc = document.getElementById('map-content');
    if (!mc) return '';
    const bg = mc.style.backgroundImage || '';
    const match = bg.match(/^url\(["']?(.*?)["']?\)$/i);
    if (!match || !match[1] || match[1] === 'none') return '';
    try {
      return decodeURI(match[1]);
    } catch {
      return match[1];
    }
  }

  // === MERKEZİ STATE ===
  let fogState = {
    enabled: false,
    shareVision: true,
    walls: [],
    interiors: [],
    elevationZones: [],
    exploredPolygons: [],
    refWidth: 2000,
    refHeight: 1500
  };

  let savedMapsCache = [];
  let localOnlyMapsCache = [];
  let dmViewAsPlayer = false;

  // Editör Durumu
  let editorActive = false;
  let activeEditorTool = 'wall-line'; // 'wall-line' | 'wall-rect' | 'wall-door-toggle' | 'interior-poly' | 'interior-rect' | 'elevation-rect' | 'elevation-poly' | 'reveal-toggle' | 'eraser'
  let editorSnapEnabled = true;
  let currentPointsDraft = [];
  let dragStartPoint = null;
  let dragCurrentPoint = null;
  let hoverPoint = null;
  let undoStack = [];
  let activeElevationPopover = null;

  // Canvas & Offscreen Keşif Hafızası
  let fogCanvas = null;
  let fogCtx = null;
  let exploredCanvas = null;
  let exploredCtx = null;
  let offscreenFogCanvas = null;
  let offscreenFogCtx = null;
  let elevationSvg = null;
  let archSvg = null;
  let doorsSvg = null;
  let doorsControlLayer = null;
  let exploredGeneration = 0;
  let fogGeomVersion = 0;
  let lastFogSignature = null;
  let lastRevealedInteriorIds = new Set();
  let fogRafId = null;
  let pendingFogMovedIds = new Set();
  let pendingFogFullRefresh = false;

  function invalidateFogCache() {
    fogGeomVersion++;
    lastFogSignature = null;
  }

  function loadLocalMapsFromStorage() {
    try {
      const raw = localStorage.getItem(LOCAL_MAPS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      localOnlyMapsCache = Array.isArray(parsed) ? parsed : [];
    } catch {
      localOnlyMapsCache = [];
    }
    return localOnlyMapsCache;
  }

  function persistLocalMapsToStorage() {
    try {
      localStorage.setItem(LOCAL_MAPS_KEY, JSON.stringify(localOnlyMapsCache));
    } catch (_) {}
  }

  function ensureLayers() {
    const mc = document.getElementById('map-content');
    if (!mc) return false;
    const { w, h } = getMapDims();

    if (!fogCanvas) {
      fogCanvas = document.getElementById('fog-of-war-layer');
      if (!fogCanvas) {
        fogCanvas = document.createElement('canvas');
        fogCanvas.id = 'fog-of-war-layer';
        fogCanvas.style.position = 'absolute';
        fogCanvas.style.top = '0';
        fogCanvas.style.left = '0';
        fogCanvas.style.pointerEvents = 'none';
        fogCanvas.style.zIndex = '18';
        mc.appendChild(fogCanvas);
      }
      fogCtx = fogCanvas.getContext('2d');
    }

    if (!exploredCanvas) {
      exploredCanvas = document.createElement('canvas');
      exploredCtx = exploredCanvas.getContext('2d');
    }

    if (!offscreenFogCanvas) {
      offscreenFogCanvas = document.createElement('canvas');
      offscreenFogCtx = offscreenFogCanvas.getContext('2d');
    }

    if (!elevationSvg) {
      elevationSvg = document.getElementById('map-elevation-layer');
      if (!elevationSvg) {
        elevationSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        elevationSvg.id = 'map-elevation-layer';
        elevationSvg.setAttribute('class', 'map-elevation-layer');
        elevationSvg.style.position = 'absolute';
        elevationSvg.style.top = '0';
        elevationSvg.style.left = '0';
        elevationSvg.style.width = '100%';
        elevationSvg.style.height = '100%';
        elevationSvg.style.pointerEvents = 'none';
        elevationSvg.style.zIndex = '12';
        mc.appendChild(elevationSvg);
      }
    }

    if (!archSvg) {
      archSvg = document.getElementById('map-architecture-layer');
      if (!archSvg) {
        archSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        archSvg.id = 'map-architecture-layer';
        archSvg.setAttribute('class', 'map-architecture-layer');
        archSvg.style.position = 'absolute';
        archSvg.style.top = '0';
        archSvg.style.left = '0';
        archSvg.style.width = '100%';
        archSvg.style.height = '100%';
        archSvg.style.pointerEvents = 'none';
        archSvg.style.zIndex = '19';
        mc.appendChild(archSvg);
      }
    }

    if (!doorsSvg) {
      doorsSvg = document.getElementById('map-doors-svg');
      if (!doorsSvg) {
        doorsSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        doorsSvg.id = 'map-doors-svg';
        doorsSvg.setAttribute('class', 'map-doors-svg');
        doorsSvg.style.position = 'absolute';
        doorsSvg.style.top = '0';
        doorsSvg.style.left = '0';
        doorsSvg.style.width = '100%';
        doorsSvg.style.height = '100%';
        doorsSvg.style.pointerEvents = 'none';
        doorsSvg.style.zIndex = '20';
        mc.appendChild(doorsSvg);
      }
    }

    if (!doorsControlLayer) {
      doorsControlLayer = document.getElementById('map-doors-controls');
      if (!doorsControlLayer) {
        doorsControlLayer = document.createElement('div');
        doorsControlLayer.id = 'map-doors-controls';
        doorsControlLayer.className = 'map-door-controls-layer';
        mc.appendChild(doorsControlLayer);
      }
      if (!doorsControlLayer._doorEventsBound) {
        doorsControlLayer._doorEventsBound = true;
        doorsControlLayer.addEventListener('mousedown', (e) => {
          if (e.target.closest('.map-door-btn')) {
            e.stopPropagation();
          }
        });
        doorsControlLayer.addEventListener('click', (e) => {
          const btn = e.target.closest('.map-door-btn');
          if (!btn) return;
          e.preventDefault();
          e.stopPropagation();
          const wallId = btn.dataset.doorId;
          if (!wallId || typeof socket === 'undefined' || !socket) return;
          if (isDmRole() && e.shiftKey) {
            socket.emit('toggleDoor', { wallId, action: 'toggle_lock' });
          } else if (isDmRole()) {
            socket.emit('toggleDoor', { wallId, action: 'toggle_open' });
          } else {
            const tokId = typeof myId !== 'undefined' ? myId : null;
            socket.emit('toggleDoor', { wallId, action: 'toggle_open', tokenId: tokId });
          }
        });
        doorsControlLayer.addEventListener('contextmenu', (e) => {
          const btn = e.target.closest('.map-door-btn');
          if (!btn) return;
          e.preventDefault();
          e.stopPropagation();
          const wallId = btn.dataset.doorId;
          if (!wallId || typeof socket === 'undefined' || !socket) return;
          if (isDmRole()) {
            socket.emit('toggleDoor', { wallId, action: 'toggle_lock' });
          }
        });
      }
    }

    if (fogCanvas.width !== w || fogCanvas.height !== h) {
      // Ölçek değiştirilirken önceki keşif maskesini koruyarak yeni boyuta çiz
      let prevImg = null;
      if (exploredCanvas.width > 0 && exploredCanvas.height > 0) {
        prevImg = document.createElement('canvas');
        prevImg.width = exploredCanvas.width;
        prevImg.height = exploredCanvas.height;
        prevImg.getContext('2d').drawImage(exploredCanvas, 0, 0);
      }
      fogCanvas.width = w;
      fogCanvas.height = h;
      exploredCanvas.width = w;
      exploredCanvas.height = h;
      if (offscreenFogCanvas) {
        offscreenFogCanvas.width = w;
        offscreenFogCanvas.height = h;
      }
      if (prevImg) {
        exploredCtx.drawImage(prevImg, 0, 0, w, h);
      }
      invalidateFogCache();
    } else if (offscreenFogCanvas && (offscreenFogCanvas.width !== w || offscreenFogCanvas.height !== h)) {
      offscreenFogCanvas.width = w;
      offscreenFogCanvas.height = h;
      invalidateFogCache();
    }

    return true;
  }

  function clearExploredMemory() {
    if (exploredCtx && exploredCanvas) {
      exploredCtx.clearRect(0, 0, exploredCanvas.width, exploredCanvas.height);
    }
    exploredGeneration++;
    invalidateFogCache();
  }

  function getScaledGeometry() {
    const math = getFogMath();
    const { w, h } = getMapDims();
    if (!math) return { ...fogState, walls: fogState.walls || [], interiors: fogState.interiors || [], elevationZones: fogState.elevationZones || [] };
    return math.scaleFogGeometryToMap(fogState, w, h);
  }

  function resolveTokenCenter(el) {
    if (!el) return null;
    const left = parseFloat(el.style.left) || el.offsetLeft || 0;
    const top = parseFloat(el.style.top) || el.offsetTop || 0;
    const size = parseFloat(el.dataset?.size) || el.offsetWidth || 50;
    return { x: left + size / 2, y: top + size / 2, size };
  }

  function getPlayerVisionRange(playerObj) {
    const char = playerObj?.character;
    const raw = char?.vision_range ?? char?.stats?.visionRange ?? char?.visionRange ?? 6;
    const n = parseInt(raw, 10);
    return Number.isNaN(n) ? 6 : Math.max(1, Math.min(60, n));
  }

  /**
   * Mevcut kullanıcının perspektifine göre aktif izleyici token listesini toplar.
   */
  function collectViewerTokens() {
    const viewers = [];
    if (typeof allPlayers === 'undefined' || typeof tokens === 'undefined') return viewers;

    const mySocketId = typeof myId !== 'undefined' ? myId : null;
    const myCharId = typeof characterData !== 'undefined' ? characterData?.id : null;
    const isShared = fogState.shareVision !== false || isDmRole();

    Object.entries(allPlayers).forEach(([pid, p]) => {
      if (!p || p.role === 'dm' || !p.character) return;
      if (!isShared) {
        const isMine = (mySocketId && pid === mySocketId) ||
          (myCharId && String(p.character.id) === String(myCharId));
        if (!isMine) return;
      }
      const el = tokens[pid];
      if (!el) return;
      const center = resolveTokenCenter(el);
      if (!center) return;
      viewers.push({
        id: pid,
        characterId: p.character.id,
        name: p.character.name || 'Oyuncu',
        x: center.x,
        y: center.y,
        altitude: Number(p.altitude ?? p.character?.altitude ?? 0) || 0,
        visionRange: getPlayerVisionRange(p)
      });
    });

    return viewers;
  }

  function pushUndoSnapshot() {
    undoStack.push({
      walls: JSON.parse(JSON.stringify(fogState.walls || [])),
      interiors: JSON.parse(JSON.stringify(fogState.interiors || [])),
      elevationZones: JSON.parse(JSON.stringify(fogState.elevationZones || []))
    });
    if (undoStack.length > 40) undoStack.shift();
  }

  function emitFogStateToServer(extraFlags = {}) {
    invalidateFogCache();
    const { w, h } = getMapDims();
    fogState.refWidth = w;
    fogState.refHeight = h;
    if (typeof socket !== 'undefined' && socket && isDmRole()) {
      socket.emit('updateFogState', {
        enabled: fogState.enabled,
        shareVision: fogState.shareVision,
        walls: fogState.walls,
        interiors: fogState.interiors,
        elevationZones: fogState.elevationZones || [],
        refWidth: w,
        refHeight: h,
        ...extraFlags
      });
    }
    renderAll();
  }

  function snapPoint(x, y) {
    const { w, h } = getMapDims();
    const px = Math.max(0, Math.min(w, x));
    const py = Math.max(0, Math.min(h, y));
    if (!editorSnapEnabled) return { x: Math.round(px), y: Math.round(py) };
    const gridOn = window.__webdnd_grid?.getSettings?.().enabled !== false;
    if (!gridOn) return { x: Math.round(px), y: Math.round(py) };
    const cell = getGridCellSize();
    return {
      x: Math.round(px / cell) * cell,
      y: Math.round(py / cell) * cell
    };
  }

  function getMapCoordsFromEvent(e) {
    const mc = document.getElementById('map-content');
    if (!mc) return { x: 0, y: 0 };
    const rect = mc.getBoundingClientRect();
    const zoom = window.__webdnd_zoom || 1;
    return snapPoint((e.clientX - rect.left) / zoom, (e.clientY - rect.top) / zoom);
  }

  // ============================================================
  // 3 KATMANLI FOG OF WAR ÇİZİMİ & TOKEN GÖRÜNÜRLÜĞÜ
  // ============================================================

  function drawPolygonPath(context, pts) {
    if (!Array.isArray(pts) || pts.length < 3) return;
    context.beginPath();
    context.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      context.lineTo(pts[i].x, pts[i].y);
    }
    context.closePath();
  }

  function computeFogSignature(w, h, cell, viewers, isFogActive, showPlayerMask) {
    const vSig = viewers
      .map(v => `${v.id}:${Math.round(v.x)},${Math.round(v.y)},${v.altitude || 0},${v.visionRange}`)
      .join(';');
    return `${w}x${h}|${Math.round(cell)}|g${fogGeomVersion}|e${exploredGeneration}|f${isFogActive ? 1 : 0}|m${showPlayerMask ? 1 : 0}|s${fogState.shareVision !== false ? 1 : 0}|${vSig}`;
  }

  function updateSingleMarkerFogVisibility(markerId, viewers, scaled, cell, math, isFogActive, showPlayerMask) {
    if (!markerId) return false;
    const idStr = String(markerId);
    const el = (typeof tokens !== 'undefined' && tokens && tokens[idStr]) ? tokens[idStr] : null;
    if (!el || !el.classList || !el.classList.contains('token')) return false;
    const isMarkerToken = el.classList.contains('token-marker');
    if (!isFogActive || !showPlayerMask || !isMarkerToken) {
      el.classList.remove('token-fog-hidden');
      return true;
    }
    const c = resolveTokenCenter(el);
    if (!c || !math) {
      el.classList.remove('token-fog-hidden');
      return true;
    }
    const visible = math.isPointVisibleToViewers(c.x, c.y, viewers, scaled.walls, scaled.interiors, cell);
    el.classList.toggle('token-fog-hidden', !visible);
    return true;
  }

  function scheduleFogRender(movedTokenId = null) {
    if (movedTokenId) {
      pendingFogMovedIds.add(String(movedTokenId));
    } else {
      pendingFogFullRefresh = true;
    }
    if (fogRafId !== null) return;
    fogRafId = requestAnimationFrame(() => {
      fogRafId = null;
      const movedIds = Array.from(pendingFogMovedIds);
      const needsFull = pendingFogFullRefresh || movedIds.length === 0;
      pendingFogMovedIds.clear();
      pendingFogFullRefresh = false;

      if (!needsFull && lastFogSignature !== null && offscreenFogCanvas) {
        if (!ensureLayers()) return;
        const math = getFogMath();
        const { w, h } = getMapDims();
        const cell = getGridCellSize();
        const viewers = collectViewerTokens();
        const isFogActive = Boolean(fogState.enabled);
        const showPlayerMask = !isDmRole() || dmViewAsPlayer;
        const sig = computeFogSignature(w, h, cell, viewers, isFogActive, showPlayerMask);
        if (sig === lastFogSignature) {
          const scaled = getScaledGeometry();
          let allHandled = true;
          for (let i = 0; i < movedIds.length; i++) {
            if (!updateSingleMarkerFogVisibility(movedIds[i], viewers, scaled, cell, math, isFogActive, showPlayerMask)) {
              allHandled = false;
              break;
            }
          }
          if (allHandled) return;
        }
      }

      renderFogAndTokens();
    });
  }

  function renderFogAndTokens() {
    if (!ensureLayers()) return;
    const math = getFogMath();
    const { w, h } = getMapDims();
    const scaled = getScaledGeometry();
    const cell = getGridCellSize();
    const viewers = collectViewerTokens();
    const isFogActive = Boolean(fogState.enabled);
    const showPlayerMask = !isDmRole() || dmViewAsPlayer;
    const sig = computeFogSignature(w, h, cell, viewers, isFogActive, showPlayerMask);

    if (sig !== lastFogSignature || !offscreenFogCtx) {
      offscreenFogCtx.clearRect(0, 0, w, h);

      const effectiveWalls = math
        ? math.getEffectiveWallsForViewer(scaled.walls, scaled.interiors, viewers)
        : scaled.walls;
      const revealedInteriorIds = math
        ? math.getRevealedInteriorIds(scaled.interiors, viewers)
        : new Set();

      const visibilityPolys = [];
      if (isFogActive && math) {
        viewers.forEach(v => {
          const radiusPx = Math.max(20, (v.visionRange || 6) * cell);
          const poly = math.computeVisibilityPolygon(v.x, v.y, radiusPx, effectiveWalls, 72);
          if (poly && poly.length >= 3) {
            visibilityPolys.push(poly);
          }
        });

        // Kalıcı keşif hafızasını (exploredCanvas) güncelle
        if (visibilityPolys.length > 0 && exploredCtx) {
          exploredCtx.save();
          exploredCtx.fillStyle = '#ffffff';
          visibilityPolys.forEach(poly => {
            drawPolygonPath(exploredCtx, poly);
            exploredCtx.fill();
          });
          // Henüz açılmamış kapalı iç mekânları keşif hafızasından da masked tut
          exploredCtx.globalCompositeOperation = 'destination-out';
          scaled.interiors.forEach(zone => {
            if (!revealedInteriorIds.has(zone.id) && zone.points?.length >= 3) {
              drawPolygonPath(exploredCtx, zone.points);
              exploredCtx.fill();
            }
          });
          exploredCtx.restore();
        }

        // Katman 1: Tam siyah keşfedilmemiş sis
        offscreenFogCtx.save();
        offscreenFogCtx.globalCompositeOperation = 'source-over';
        offscreenFogCtx.fillStyle = showPlayerMask ? 'rgba(3, 5, 11, 0.96)' : 'rgba(3, 5, 11, 0.42)';
        offscreenFogCtx.fillRect(0, 0, w, h);

        // Katman 2: Keşfedilmiş alanları yarı yarıya aç (explored ama aktif görüş dışı -> karartılmış harita)
        if (exploredCanvas) {
          offscreenFogCtx.globalCompositeOperation = 'destination-out';
          offscreenFogCtx.globalAlpha = showPlayerMask ? 0.56 : 0.45;
          offscreenFogCtx.drawImage(exploredCanvas, 0, 0);
        }

        // Katman 3: Aktif görüş poligonlarını %100 aç
        if (visibilityPolys.length > 0) {
          offscreenFogCtx.globalCompositeOperation = 'destination-out';
          offscreenFogCtx.globalAlpha = 1.0;
          offscreenFogCtx.fillStyle = '#000000';
          visibilityPolys.forEach(poly => {
            drawPolygonPath(offscreenFogCtx, poly);
            offscreenFogCtx.fill();
          });
        }

        // Kapalı iç mekânları dışarıdaki oyuncular için maskeli tut
        offscreenFogCtx.globalCompositeOperation = 'source-over';
        offscreenFogCtx.globalAlpha = 1.0;
        scaled.interiors.forEach(zone => {
          if (!revealedInteriorIds.has(zone.id) && zone.points?.length >= 3) {
            drawPolygonPath(offscreenFogCtx, zone.points);
            offscreenFogCtx.fillStyle = showPlayerMask ? 'rgba(3, 5, 11, 0.95)' : 'rgba(30, 27, 75, 0.25)';
            offscreenFogCtx.fill();
          }
        });

        offscreenFogCtx.restore();
      }

      lastRevealedInteriorIds = revealedInteriorIds;
      lastFogSignature = sig;
    }

    fogCtx.clearRect(0, 0, w, h);
    if (isFogActive && offscreenFogCanvas) {
      fogCtx.drawImage(offscreenFogCanvas, 0, 0);
    }

    // Haritadaki düşman / NPC / obje token görünürlüğünü güncelle
    const mc = document.getElementById('map-content');
    if (mc) {
      mc.querySelectorAll('.token').forEach(el => {
        const isMarkerToken = el.classList.contains('token-marker');
        if (!isFogActive || !showPlayerMask || !isMarkerToken) {
          el.classList.remove('token-fog-hidden');
          return;
        }
        const c = resolveTokenCenter(el);
        if (!c || !math) {
          el.classList.remove('token-fog-hidden');
          return;
        }
        const visible = math.isPointVisibleToViewers(c.x, c.y, viewers, scaled.walls, scaled.interiors, cell);
        el.classList.toggle('token-fog-hidden', !visible);
      });
    }

    renderElevationOverlay(scaled);
    renderArchitectureOverlay(scaled, lastRevealedInteriorIds);
    renderDoorsLayer(scaled, viewers, cell, math, isFogActive, showPlayerMask, lastRevealedInteriorIds);
    if (typeof window.__webdnd_refreshSurfaceFogVisibility === 'function') {
      window.__webdnd_refreshSurfaceFogVisibility();
    }
  }

  function isPointExploredAt(px, py) {
    if (!exploredCtx || !exploredCanvas || exploredCanvas.width <= 0 || exploredCanvas.height <= 0) return false;
    const x = Math.max(0, Math.min(exploredCanvas.width - 1, Math.round(px)));
    const y = Math.max(0, Math.min(exploredCanvas.height - 1, Math.round(py)));
    try {
      const alpha = exploredCtx.getImageData(x, y, 1, 1).data[3];
      return alpha > 20;
    } catch (_) {
      return false;
    }
  }

  function isDoorVisibleToCurrentClient(door, viewers, scaled, cell, math, isFogActive, showPlayerMask, revealedInteriorIds) {
    if (!isFogActive || !showPlayerMask) return true;
    const x1 = Number(door.x1) || 0;
    const y1 = Number(door.y1) || 0;
    const x2 = Number(door.x2) || 0;
    const y2 = Number(door.y2) || 0;
    const midX = (x1 + x2) / 2;
    const midY = (y1 + y2) / 2;
    const len = Math.hypot(x2 - x1, y2 - y1) || 1;
    const nx = -(y2 - y1) / len;
    const ny = (x2 - x1) / len;
    const samplePts = [
      { x: midX, y: midY },
      { x: midX + nx * 8, y: midY + ny * 8 },
      { x: midX - nx * 8, y: midY - ny * 8 }
    ];

    const wallsOther = (scaled.walls || []).filter(w => w && w.id !== door.id);
    const closedInteriors = (scaled.interiors || []).filter(z => z && !revealedInteriorIds.has(z.id));

    for (let i = 0; i < samplePts.length; i++) {
      const sp = samplePts[i];
      if (math && closedInteriors.some(z => math.isPointInPolygon(sp.x, sp.y, z.points))) {
        continue;
      }
      if (math && viewers.length > 0 && math.isPointVisibleToViewers(sp.x, sp.y, viewers, wallsOther, scaled.interiors, cell)) {
        return true;
      }
      if (isPointExploredAt(sp.x, sp.y)) {
        return true;
      }
    }
    return false;
  }

  function renderDoorsLayer(scaled, viewers, cell, math, isFogActive, showPlayerMask, revealedInteriorIds) {
    if (!doorsSvg && !doorsControlLayer) return;
    const doors = (scaled.walls || []).filter(w => w && (w.isDoor || w.isOpen || w.isLocked));
    const isDmView = isDmRole() && !dmViewAsPlayer;
    const svgParts = [];
    const btnParts = [];

    doors.forEach(door => {
      if (!isDoorVisibleToCurrentClient(door, viewers, scaled, cell, math, isFogActive, showPlayerMask, revealedInteriorIds)) {
        return;
      }
      const x1 = Number(door.x1) || 0;
      const y1 = Number(door.y1) || 0;
      const x2 = Number(door.x2) || 0;
      const y2 = Number(door.y2) || 0;
      const midX = Math.round((x1 + x2) / 2);
      const midY = Math.round((y1 + y2) / 2);
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy) || 50;
      const ux = dx / len;
      const uy = dy / len;
      const nx = -uy;
      const ny = ux;

      if (door.isOpen) {
        svgParts.push(`<line class="map-door-threshold-open" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" />`);
        const openAngle = Math.atan2(dy, dx) - (Math.PI * 0.36);
        const leafX = x1 + Math.cos(openAngle) * len;
        const leafY = y1 + Math.sin(openAngle) * len;
        svgParts.push(`<path class="map-door-swing-arc" d="M ${x1} ${y1} L ${x2} ${y2} A ${len} ${len} 0 0 0 ${leafX.toFixed(1)} ${leafY.toFixed(1)} Z" />`);
        svgParts.push(`<line class="map-door-leaf-open" x1="${x1}" y1="${y1}" x2="${leafX.toFixed(1)}" y2="${leafY.toFixed(1)}" />`);
      } else {
        const barCls = (isDmView && door.isLocked) ? 'map-door-bar is-locked' : 'map-door-bar';
        svgParts.push(`<line class="${barCls}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" />`);
        svgParts.push(`<line class="map-door-jamb" x1="${(x1 - nx * 5).toFixed(1)}" y1="${(y1 - ny * 5).toFixed(1)}" x2="${(x1 + nx * 5).toFixed(1)}" y2="${(y1 + ny * 5).toFixed(1)}" />`);
        svgParts.push(`<line class="map-door-jamb" x1="${(x2 - nx * 5).toFixed(1)}" y1="${(y2 - ny * 5).toFixed(1)}" x2="${(x2 + nx * 5).toFixed(1)}" y2="${(y2 + ny * 5).toFixed(1)}" />`);
      }

      if (!editorActive) {
        const btnStateCls = door.isOpen ? 'is-open' : (isDmView && door.isLocked ? 'is-locked' : 'is-closed');
        const btnIcon = (isDmView && door.isLocked && !door.isOpen) ? '🔒' : '🚪';
        const btnTitle = isDmView
          ? (door.isOpen
              ? 'Açık Kapı • Sol tık: Kapat • Sağ tık/Shift+Tık: Kilitle'
              : (door.isLocked
                  ? 'Kilitli Kapı • Sol tık: Aç • Sağ tık/Shift+Tık: Kilidi Aç'
                  : 'Kapalı Kapı • Sol tık: Aç • Sağ tık/Shift+Tık: Kilitle'))
          : (door.isOpen ? 'Açık Kapı — Kapatmak için tıkla' : 'Kapalı Kapı — Açmak için tıkla');
        btnParts.push(
          `<button type="button" class="map-door-btn ${btnStateCls}" data-door-id="${escapeHtml(door.id)}" style="left:${midX}px; top:${midY}px;" title="${escapeHtml(btnTitle)}">${btnIcon}</button>`
        );
      }
    });

    if (doorsSvg) doorsSvg.innerHTML = svgParts.join('');
    if (doorsControlLayer) doorsControlLayer.innerHTML = btnParts.join('');
  }

  function showDoorFloatingFeedback(x, y, message, reasonCode) {
    if (!message) return;
    if (window.__webdnd_toast?.show) {
      window.__webdnd_toast.show(message, {
        variant: reasonCode === 'locked' || reasonCode === 'incapacitated' ? 'warning' : 'info',
        category: 'door',
        groupKey: 'door_action',
        durationMs: 1800
      });
    }
    const mc = document.getElementById('map-content');
    if (!mc || x == null || y == null) return;
    const msgEl = document.createElement('div');
    msgEl.className = 'map-door-floating-msg';
    msgEl.style.left = `${Math.round(Number(x) || 0)}px`;
    msgEl.style.top = `${Math.round(Number(y) || 0)}px`;
    msgEl.textContent = message;
    mc.appendChild(msgEl);
    setTimeout(() => { if (msgEl.parentElement) msgEl.remove(); }, 1650);
  }

  function renderElevationOverlay(scaled) {
    if (!elevationSvg) return;
    const parts = [];
    const elevs = Array.isArray(scaled.elevationZones) ? scaled.elevationZones : [];
    elevs.forEach(ez => {
      if (!ez || !Array.isArray(ez.points) || ez.points.length < 3) return;
      const ptsStr = ez.points.map(p => `${Math.round(p.x)},${Math.round(p.y)}`).join(' ');
      const elevFt = Number(ez.elevationFt) || 0;
      const isPit = elevFt < 0;
      const isRamp = ez.blockWalkEdge === false;
      const cls = `map-elevation-poly${isPit ? ' is-pit' : ''}${isRamp ? ' is-ramp' : ''}`;
      const lblCls = `map-elevation-label${isPit ? ' is-pit' : ''}${isRamp ? ' is-ramp' : ''}`;
      parts.push(`<polygon class="${cls}" points="${ptsStr}" />`);
      const anchor = ez.points[0];
      const arrow = isRamp ? '⟋' : (isPit ? '▼' : '▲');
      const signVal = elevFt > 0 ? `+${elevFt}` : `${elevFt}`;
      parts.push(`<text class="${lblCls}" x="${Math.round(anchor.x + 6)}" y="${Math.round(anchor.y + 14)}">${arrow} ${signVal}ft</text>`);
    });

    const interiors = Array.isArray(scaled.interiors) ? scaled.interiors : [];
    interiors.forEach(zone => {
      const roofFt = Number(zone?.roofElevationFt) || 0;
      if (roofFt <= 0 || !Array.isArray(zone.points) || zone.points.length < 3) return;
      const ptsStr = zone.points.map(p => `${Math.round(p.x)},${Math.round(p.y)}`).join(' ');
      const anchor = zone.points[0];
      parts.push(`<polygon class="map-elevation-poly is-roof" points="${ptsStr}" />`);
      parts.push(`<text class="map-elevation-label" x="${Math.round(anchor.x + 6)}" y="${Math.round(anchor.y + 14)}">▲ ${roofFt}ft</text>`);
    });

    elevationSvg.innerHTML = parts.join('');
  }

  function renderArchitectureOverlay(scaled, revealedInteriorIds) {
    if (!archSvg) return;
    const showArch = isDmRole() && (!dmViewAsPlayer || editorActive);
    if (!showArch && !editorActive) {
      archSvg.innerHTML = '';
      return;
    }

    const parts = [];

    // 1. İç Mekân Poligonları
    (scaled.interiors || []).forEach(zone => {
      if (!zone.points || zone.points.length < 3) return;
      const ptsStr = zone.points.map(p => `${Math.round(p.x)},${Math.round(p.y)}`).join(' ');
      const isOpen = zone.manuallyRevealed || revealedInteriorIds.has(zone.id);
      const cls = isOpen ? 'map-interior-poly is-revealed' : 'map-interior-poly is-hidden';
      parts.push(`<polygon class="${cls}" points="${ptsStr}" />`);

      // Merkez etiketi
      const cx = zone.points.reduce((s, p) => s + p.x, 0) / zone.points.length;
      const cy = zone.points.reduce((s, p) => s + p.y, 0) / zone.points.length;
      const roofFt = Number(zone.roofElevationFt) || 0;
      const roofTag = roofFt > 0 ? ` • ⛰️ ${roofFt}ft` : '';
      const badgeText = `${zone.manuallyRevealed ? '🔓' : (isOpen ? '👁️' : '🔒')} ${escapeHtml(zone.name || 'Oda')}${roofTag}`;
      parts.push(`<text class="map-interior-label" x="${Math.round(cx)}" y="${Math.round(cy)}">${badgeText}</text>`);
    });

    // 2. Duvar Segmentleri (Kapılar #map-doors-svg üzerinden çizilir)
    (scaled.walls || []).forEach(w => {
      if (w.isDoor) {
        if (editorActive) {
          parts.push(`<circle class="map-wall-endpoint" cx="${w.x1}" cy="${w.y1}" r="4" />`);
          parts.push(`<circle class="map-wall-endpoint" cx="${w.x2}" cy="${w.y2}" r="4" />`);
        }
        return;
      }
      const wCls = w.isOpen ? 'map-wall-segment is-door-open' : 'map-wall-segment';
      parts.push(`<line class="${wCls}" x1="${w.x1}" y1="${w.y1}" x2="${w.x2}" y2="${w.y2}" />`);
      if (editorActive) {
        parts.push(`<circle class="map-wall-endpoint" cx="${w.x1}" cy="${w.y1}" r="4" />`);
        parts.push(`<circle class="map-wall-endpoint" cx="${w.x2}" cy="${w.y2}" r="4" />`);
      }
    });

    // 3. Aktif Çizim Önizlemesi
    if (editorActive) {
      if ((activeEditorTool === 'wall-line' || activeEditorTool === 'interior-poly' || activeEditorTool === 'elevation-poly') && currentPointsDraft.length > 0) {
        const previewPts = hoverPoint ? [...currentPointsDraft, hoverPoint] : currentPointsDraft;
        const ptsStr = previewPts.map(p => `${p.x},${p.y}`).join(' ');
        if (activeEditorTool === 'wall-line') {
          parts.push(`<polyline class="map-wall-draft" points="${ptsStr}" />`);
        } else if (activeEditorTool === 'elevation-poly') {
          parts.push(`<polygon class="map-elevation-poly" points="${ptsStr}" />`);
        } else {
          parts.push(`<polygon class="map-interior-draft" points="${ptsStr}" />`);
        }
        currentPointsDraft.forEach((p, idx) => {
          const isFirst = idx === 0;
          parts.push(`<circle class="map-draft-vertex ${isFirst ? 'is-first' : ''}" cx="${p.x}" cy="${p.y}" r="${isFirst ? 6 : 4}" />`);
        });
      } else if (activeEditorTool === 'wall-door-toggle' && dragStartPoint && dragCurrentPoint) {
        parts.push(`<line class="map-door-bar" x1="${dragStartPoint.x}" y1="${dragStartPoint.y}" x2="${dragCurrentPoint.x}" y2="${dragCurrentPoint.y}" stroke-dasharray="6 4" />`);
      } else if ((activeEditorTool === 'wall-rect' || activeEditorTool === 'interior-rect' || activeEditorTool === 'elevation-rect') && dragStartPoint && dragCurrentPoint) {
        const rx = Math.min(dragStartPoint.x, dragCurrentPoint.x);
        const ry = Math.min(dragStartPoint.y, dragCurrentPoint.y);
        const rw = Math.abs(dragCurrentPoint.x - dragStartPoint.x);
        const rh = Math.abs(dragCurrentPoint.y - dragStartPoint.y);
        const cls = activeEditorTool === 'wall-rect'
          ? 'map-wall-draft'
          : (activeEditorTool === 'elevation-rect' ? 'map-elevation-poly' : 'map-interior-draft');
        parts.push(`<rect class="${cls}" x="${rx}" y="${ry}" width="${rw}" height="${rh}" />`);
      } else if (hoverPoint) {
        parts.push(`<circle class="map-cursor-snap-dot" cx="${hoverPoint.x}" cy="${hoverPoint.y}" r="5" />`);
      }
    }

    archSvg.innerHTML = parts.join('');
  }

  function renderAll() {
    renderFogAndTokens();
    renderInteriorsManagerList();
    renderElevationsManagerList();
  }

  // ============================================================
  // HARİTA EDİT MODU ETKİLEŞİMLERİ (DUVAR & İÇ MEKÂN)
  // ============================================================

  function distToSegmentSq(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const l2 = dx * dx + dy * dy;
    if (l2 === 0) return (px - x1) ** 2 + (py - y1) ** 2;
    const tVal = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l2));
    const projX = x1 + tVal * dx;
    const projY = y1 + tVal * dy;
    return (px - projX) ** 2 + (py - projY) ** 2;
  }

  function finalizePolylineDraft() {
    if (currentPointsDraft.length < 2) {
      currentPointsDraft = [];
      renderAll();
      return;
    }
    const { w, h } = getMapDims();
    const math = getFogMath();
    if (activeEditorTool === 'wall-line') {
      pushUndoSnapshot();
      for (let i = 0; i < currentPointsDraft.length - 1; i++) {
        const a = currentPointsDraft[i];
        const b = currentPointsDraft[i + 1];
        if (Math.hypot(b.x - a.x, b.y - a.y) < 3) continue;
        const seg = math
          ? math.normalizeWallSegment({ x1: a.x, y1: a.y, x2: b.x, y2: b.y }, w, h)
          : { id: `wall_${Date.now()}_${i}`, x1: a.x, y1: a.y, x2: b.x, y2: b.y, nx1: a.x / w, ny1: a.y / h, nx2: b.x / w, ny2: b.y / h };
        fogState.walls.push(seg);
      }
      emitFogStateToServer();
    } else if (activeEditorTool === 'interior-poly' && currentPointsDraft.length >= 3) {
      pushUndoSnapshot();
      const name = `Bölge ${(fogState.interiors?.length || 0) + 1}`;
      const zone = math
        ? math.normalizeInteriorZone({ name, points: currentPointsDraft, manuallyRevealed: false, roofElevationFt: 0 }, w, h)
        : { id: `int_${Date.now()}`, name, points: currentPointsDraft, manuallyRevealed: false, roofElevationFt: 0 };
      fogState.interiors.push(zone);
      emitFogStateToServer();
    } else if (activeEditorTool === 'elevation-poly' && currentPointsDraft.length >= 3) {
      pushUndoSnapshot();
      const name = `Platform ${(fogState.elevationZones?.length || 0) + 1}`;
      const ez = math?.normalizeElevationZone
        ? math.normalizeElevationZone({ name, shape: 'polygon', points: currentPointsDraft, elevationFt: 10, blockWalkEdge: true }, w, h)
        : { id: `elev_${Date.now()}`, name, shape: 'polygon', points: currentPointsDraft, elevationFt: 10, blockWalkEdge: true };
      if (!Array.isArray(fogState.elevationZones)) fogState.elevationZones = [];
      fogState.elevationZones.push(ez);
      emitFogStateToServer();
      openElevationPopover(ez.id, currentPointsDraft[0]);
    }
    currentPointsDraft = [];
    renderAll();
  }

  function closeElevationPopover() {
    if (activeElevationPopover && activeElevationPopover.parentElement) {
      activeElevationPopover.remove();
    }
    activeElevationPopover = null;
  }

  function openElevationPopover(zoneId, anchorPt) {
    closeElevationPopover();
    if (!isDmRole()) return;
    const ez = (fogState.elevationZones || []).find(z => z.id === zoneId);
    const mc = document.getElementById('map-content');
    if (!ez || !mc) return;

    const pop = document.createElement('div');
    pop.id = 'bg3-elevation-popover';
    pop.className = 'bg3-elevation-popover';
    const px = Math.max(12, Math.min((mc.clientWidth || 1600) - 250, Math.round(anchorPt?.x ?? ez.x ?? 100)));
    const py = Math.max(12, Math.min((mc.clientHeight || 1200) - 180, Math.round(anchorPt?.y ?? ez.y ?? 100)));
    pop.style.left = `${px}px`;
    pop.style.top = `${py}px`;

    const curFt = Number.isFinite(Number(ez.elevationFt)) ? Number(ez.elevationFt) : 10;
    const presets = [10, 15, 20, 30, -10];
    pop.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; font-weight:800; color:#fde68a;">
        <span>🏔️ ${escapeHtml(ez.name || 'Yükselti')}</span>
        <button type="button" class="atk-mini-btn" data-elev-close="1">✕</button>
      </div>
      <div class="bg3-elevation-presets">
        ${presets.map(v => `<button type="button" class="bg3-elev-chip-btn${curFt === v ? ' active' : ''}" data-elev-val="${v}">${v > 0 ? `+${v}` : v} ft</button>`).join('')}
      </div>
      <div style="display:flex; align-items:center; gap:6px;">
        <span style="color:#cbd5e1;">Özel (ft):</span>
        <input type="number" class="input-light" data-elev-input="1" min="-60" max="200" step="5" value="${curFt}" style="width:70px; padding:2px 6px; font-size:11px;" />
      </div>
      <label style="display:flex; align-items:center; gap:6px; cursor:pointer; color:#e2e8f0;">
        <input type="checkbox" data-elev-block="1" ${ez.blockWalkEdge !== false ? 'checked' : ''} />
        <span>Kenardan yürünemesin (Zıpla/Uç)</span>
      </label>
      <div style="display:flex; justify-content:space-between; gap:6px; margin-top:2px;">
        <button type="button" class="atk-mini-btn" data-elev-del="1" style="color:#fca5a5;">🗑️ Sil</button>
        <button type="button" class="atk-mini-btn" data-elev-done="1" style="color:#86efac;">✓ Tamam</button>
      </div>
    `;

    const stopEv = (ev) => ev.stopPropagation();
    pop.addEventListener('mousedown', stopEv);
    pop.addEventListener('mouseup', stopEv);
    pop.addEventListener('click', stopEv);

    const applyUpdate = (nextFt, nextBlock) => {
      pushUndoSnapshot();
      const target = (fogState.elevationZones || []).find(z => z.id === zoneId);
      if (!target) return;
      if (nextFt !== undefined) {
        target.elevationFt = Math.max(-60, Math.min(200, Math.round(Number(nextFt) || 0)));
      }
      if (nextBlock !== undefined) {
        target.blockWalkEdge = Boolean(nextBlock);
      }
      emitFogStateToServer();
    };

    pop.querySelectorAll('[data-elev-val]').forEach(btn => {
      btn.addEventListener('click', () => {
        const v = Number(btn.dataset.elevVal);
        const inp = pop.querySelector('[data-elev-input]');
        if (inp) inp.value = String(v);
        pop.querySelectorAll('[data-elev-val]').forEach(b => b.classList.toggle('active', b === btn));
        applyUpdate(v, undefined);
      });
    });

    pop.querySelector('[data-elev-input]')?.addEventListener('change', (ev) => {
      applyUpdate(Number(ev.target.value), undefined);
    });

    pop.querySelector('[data-elev-block]')?.addEventListener('change', (ev) => {
      applyUpdate(undefined, Boolean(ev.target.checked));
    });

    pop.querySelector('[data-elev-del]')?.addEventListener('click', () => {
      pushUndoSnapshot();
      fogState.elevationZones = (fogState.elevationZones || []).filter(z => z.id !== zoneId);
      closeElevationPopover();
      emitFogStateToServer();
    });

    pop.querySelector('[data-elev-close]')?.addEventListener('click', closeElevationPopover);
    pop.querySelector('[data-elev-done]')?.addEventListener('click', closeElevationPopover);

    mc.appendChild(pop);
    activeElevationPopover = pop;
  }

  function handleEraseAt(pt) {
    const math = getFogMath();
    const scaled = getScaledGeometry();
    const hitIdx = scaled.walls.findIndex(w => distToSegmentSq(pt.x, pt.y, w.x1, w.y1, w.x2, w.y2) <= 196);
    if (hitIdx >= 0) {
      const targetWallId = scaled.walls[hitIdx].id;
      pushUndoSnapshot();
      fogState.walls = fogState.walls.filter(w => w.id !== targetWallId);
      emitFogStateToServer();
      return;
    }
    if (math) {
      const zone = scaled.interiors.find(z => math.isPointInPolygon(pt.x, pt.y, z.points));
      if (zone) {
        pushUndoSnapshot();
        fogState.interiors = fogState.interiors.filter(z => z.id !== zone.id);
        emitFogStateToServer();
        return;
      }
      const ez = (scaled.elevationZones || []).find(z => math.isPointInPolygon(pt.x, pt.y, z.points));
      if (ez) {
        pushUndoSnapshot();
        fogState.elevationZones = (fogState.elevationZones || []).filter(z => z.id !== ez.id);
        emitFogStateToServer();
      }
    }
  }

  function setEditorActive(nextActive) {
    if (!isDmRole()) return;
    editorActive = Boolean(nextActive);
    currentPointsDraft = [];
    dragStartPoint = null;
    dragCurrentPoint = null;
    hoverPoint = null;
    if (!editorActive) closeElevationPopover();

    const mapContainer = document.getElementById('game-map');
    if (mapContainer) {
      mapContainer.classList.toggle('map-editor-mode-active', editorActive);
    }

    const toggleBtn = document.getElementById('btn-toggle-map-editor');
    if (toggleBtn) {
      toggleBtn.classList.toggle('active', editorActive);
      toggleBtn.textContent = editorActive
        ? t('map_editor_stop_btn', {}, '🛠️ Harita Edit Modunu Kapat (ESC)')
        : t('map_editor_start_btn', {}, '🛠️ Harita Edit Modunu Aç (Duvar / İç Mekân)');
    }

    const toolbar = document.getElementById('map-editor-floating-bar');
    if (toolbar) {
      toolbar.classList.toggle('hidden', !editorActive);
    }

    renderAll();
  }

  function setEditorTool(tool) {
    if (currentPointsDraft.length >= 2) {
      finalizePolylineDraft();
    } else {
      currentPointsDraft = [];
    }
    dragStartPoint = null;
    dragCurrentPoint = null;
    activeEditorTool = tool;
    document.querySelectorAll('.map-editor-tool-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tool === tool);
    });
    renderAll();
  }

  function performEditorUndo() {
    if (!isDmRole()) return;
    if (currentPointsDraft.length > 0) {
      currentPointsDraft.pop();
      renderAll();
      return;
    }
    if (undoStack.length === 0) return;
    const prev = undoStack.pop();
    fogState.walls = prev.walls || [];
    fogState.interiors = prev.interiors || [];
    fogState.elevationZones = prev.elevationZones || [];
    emitFogStateToServer();
  }

  function bindMapEditorPointerEvents() {
    const mapContainer = document.getElementById('game-map');
    if (!mapContainer) return;

    mapContainer.addEventListener('mousemove', (e) => {
      if (!editorActive || !isDmRole()) return;
      if (e.target.closest('#map-editor-floating-bar, #map-zoom-controls, #control-panel')) return;
      const pt = getMapCoordsFromEvent(e);
      hoverPoint = pt;
      if (dragStartPoint) {
        dragCurrentPoint = pt;
      }
      renderArchitectureOverlay(getScaledGeometry(), new Set());
    }, true);

    mapContainer.addEventListener('mousedown', (e) => {
      if (!editorActive || !isDmRole()) return;
      if (window.__webdnd_isSpacePressed || e.button === 1) return;
      if (e.target.closest('#map-editor-floating-bar, #map-zoom-controls, #control-panel, #bg3-combat-bar-container, #bg3-bottom-hotbar, #bg3-elevation-popover, .modal-box')) return;

      e.preventDefault();
      e.stopPropagation();
      const pt = getMapCoordsFromEvent(e);

      if (e.button === 2) {
        if (currentPointsDraft.length > 0) {
          finalizePolylineDraft();
          return;
        }
        const math = getFogMath();
        const scaled = getScaledGeometry();
        if (math) {
          const hitEz = (scaled.elevationZones || []).find(z => math.isPointInPolygon(pt.x, pt.y, z.points));
          if (hitEz) {
            openElevationPopover(hitEz.id, pt);
            return;
          }
        }
        closeElevationPopover();
        return;
      }

      closeElevationPopover();
      if (e.button !== 0) return;

      if (activeEditorTool === 'wall-rect' || activeEditorTool === 'interior-rect' || activeEditorTool === 'elevation-rect' || activeEditorTool === 'wall-door-toggle') {
        dragStartPoint = pt;
        dragCurrentPoint = pt;
        return;
      }

      if (activeEditorTool === 'eraser') {
        handleEraseAt(pt);
        return;
      }

      if (activeEditorTool === 'reveal-toggle') {
        const math = getFogMath();
        const scaled = getScaledGeometry();
        if (math) {
          const zone = scaled.interiors.find(z => math.isPointInPolygon(pt.x, pt.y, z.points));
          if (zone && typeof socket !== 'undefined') {
            socket.emit('toggleInteriorReveal', { id: zone.id });
          }
        }
        return;
      }

      if (activeEditorTool === 'wall-line') {
        currentPointsDraft.push(pt);
        renderArchitectureOverlay(getScaledGeometry(), new Set());
        return;
      }

      if (activeEditorTool === 'interior-poly' || activeEditorTool === 'elevation-poly') {
        if (currentPointsDraft.length >= 3) {
          const first = currentPointsDraft[0];
          if (Math.hypot(pt.x - first.x, pt.y - first.y) <= 14) {
            finalizePolylineDraft();
            return;
          }
        }
        currentPointsDraft.push(pt);
        renderArchitectureOverlay(getScaledGeometry(), new Set());
      }
    }, true);

    mapContainer.addEventListener('mouseup', (e) => {
      if (!editorActive || !isDmRole() || !dragStartPoint) return;
      const pt = getMapCoordsFromEvent(e);
      const startPt = dragStartPoint;
      dragStartPoint = null;
      dragCurrentPoint = null;

      const { w, h } = getMapDims();
      const math = getFogMath();

      if (activeEditorTool === 'wall-door-toggle') {
        const dragDist = Math.hypot(pt.x - startPt.x, pt.y - startPt.y);
        if (dragDist >= 12) {
          pushUndoSnapshot();
          const newDoor = math
            ? math.normalizeWallSegment({
                id: `door_${Date.now().toString(36)}`,
                x1: startPt.x,
                y1: startPt.y,
                x2: pt.x,
                y2: pt.y,
                isDoor: true,
                isOpen: false,
                isLocked: false
              }, w, h)
            : { id: `door_${Date.now()}`, x1: startPt.x, y1: startPt.y, x2: pt.x, y2: pt.y, nx1: startPt.x / w, ny1: startPt.y / h, nx2: pt.x / w, ny2: pt.y / h, isDoor: true, isOpen: false, isLocked: false };
          fogState.walls.push(newDoor);
          emitFogStateToServer();
          return;
        }

        const scaled = getScaledGeometry();
        let bestWall = null;
        let bestDistSq = 256;
        (scaled.walls || []).forEach(wall => {
          const dSq = distToSegmentSq(pt.x, pt.y, wall.x1, wall.y1, wall.x2, wall.y2);
          if (dSq <= bestDistSq) {
            bestDistSq = dSq;
            bestWall = wall;
          }
        });
        if (bestWall && math?.insertDoorOnWallSegment) {
          const splitRes = math.insertDoorOnWallSegment(scaled.walls, bestWall.id, pt, {
            gridSize: getGridCellSize(),
            mapW: w,
            mapH: h
          });
          if (splitRes.changed) {
            pushUndoSnapshot();
            fogState.walls = splitRes.walls;
            emitFogStateToServer();
            return;
          }
        }
        renderAll();
        return;
      }

      const x1 = Math.min(startPt.x, pt.x);
      const y1 = Math.min(startPt.y, pt.y);
      const x2 = Math.max(startPt.x, pt.x);
      const y2 = Math.max(startPt.y, pt.y);

      if (Math.abs(x2 - x1) < 10 || Math.abs(y2 - y1) < 10) {
        renderAll();
        return;
      }

      pushUndoSnapshot();

      if (activeEditorTool === 'wall-rect') {
        const edges = [
          { x1, y1, x2, y2: y1 },
          { x1: x2, y1, x2, y2 },
          { x1: x2, y1: y2, x2: x1, y2 },
          { x1, y1: y2, x2: x1, y2: y1 }
        ];
        edges.forEach((seg, idx) => {
          fogState.walls.push(
            math
              ? math.normalizeWallSegment(seg, w, h)
              : { id: `wall_${Date.now()}_${idx}`, ...seg, nx1: seg.x1 / w, ny1: seg.y1 / h, nx2: seg.x2 / w, ny2: seg.y2 / h }
          );
        });
        emitFogStateToServer();
      } else if (activeEditorTool === 'interior-rect') {
        const pts = [
          { x: x1, y: y1 },
          { x: x2, y: y1 },
          { x: x2, y: y2 },
          { x: x1, y: y2 }
        ];
        const name = `Oda ${(fogState.interiors?.length || 0) + 1}`;
        fogState.interiors.push(
          math
            ? math.normalizeInteriorZone({ name, points: pts, manuallyRevealed: false, roofElevationFt: 0 }, w, h)
            : { id: `int_${Date.now()}`, name, points: pts, manuallyRevealed: false, roofElevationFt: 0 }
        );
        emitFogStateToServer();
      } else if (activeEditorTool === 'elevation-rect') {
        const name = `Platform ${(fogState.elevationZones?.length || 0) + 1}`;
        const ez = math?.normalizeElevationZone
          ? math.normalizeElevationZone({ name, shape: 'rect', x: x1, y: y1, width: x2 - x1, height: y2 - y1, elevationFt: 10, blockWalkEdge: true }, w, h)
          : { id: `elev_${Date.now()}`, name, shape: 'rect', x: x1, y: y1, width: x2 - x1, height: y2 - y1, elevationFt: 10, blockWalkEdge: true };
        if (!Array.isArray(fogState.elevationZones)) fogState.elevationZones = [];
        fogState.elevationZones.push(ez);
        emitFogStateToServer();
        openElevationPopover(ez.id, { x: x2, y: y1 });
      }
    }, true);

    mapContainer.addEventListener('dblclick', (e) => {
      if (!editorActive || !isDmRole()) return;
      if (activeEditorTool === 'wall-line' || activeEditorTool === 'interior-poly' || activeEditorTool === 'elevation-poly') {
        e.preventDefault();
        e.stopPropagation();
        finalizePolylineDraft();
      }
    }, true);

    mapContainer.addEventListener('contextmenu', (e) => {
      if (!editorActive || !isDmRole()) return;
      e.preventDefault();
      e.stopPropagation();
    }, true);

    window.addEventListener('keydown', (e) => {
      if (!editorActive || !isDmRole()) return;
      const tag = document.activeElement?.tagName?.toLowerCase();
      if (['input', 'textarea', 'select'].includes(tag)) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        performEditorUndo();
      } else if (e.key === 'Enter' && currentPointsDraft.length >= 2) {
        e.preventDefault();
        finalizePolylineDraft();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        if (currentPointsDraft.length > 0) {
          currentPointsDraft = [];
          renderAll();
        } else {
          setEditorActive(false);
        }
      }
    });
  }

  // ============================================================
  // HARİTA KAYDETME & KÜTÜPHANE UI (SUPABASE + LOCALSTORAGE)
  // ============================================================

  function buildCurrentMapPresetPayload(customName, overrideId = null) {
    const { w, h } = getMapDims();
    const rawName = (customName || document.getElementById('saved-map-name-input')?.value || '').trim();
    const gridSettings = window.__webdnd_grid?.getSettings?.() || {};
    const bgUrl = extractBgUrlFromDom() || (document.getElementById('dm-bg-url')?.value || '').trim();
    const surfaceList = window.WebDndSurfaces?.extractSurfacesFromMarkers
      ? window.WebDndSurfaces.extractSurfacesFromMarkers(window.__webdnd_markers || {})
      : [];
    return {
      id: overrideId || `map_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: rawName || `Harita ${(savedMapsCache.length + 1)}`,
      background_url: bgUrl,
      grid_settings: {
        ...gridSettings,
        _elevationZones: JSON.parse(JSON.stringify(fogState.elevationZones || [])),
        _surfaces: JSON.parse(JSON.stringify(surfaceList))
      },
      walls: JSON.parse(JSON.stringify(fogState.walls || [])),
      interiors: JSON.parse(JSON.stringify(fogState.interiors || [])),
      elevationZones: JSON.parse(JSON.stringify(fogState.elevationZones || [])),
      fog_enabled: Boolean(fogState.enabled),
      ref_width: w,
      ref_height: h,
      updated_at: new Date().toISOString()
    };
  }

  function getCombinedSavedMaps() {
    const byId = new Map();
    (savedMapsCache || []).forEach(m => { if (m?.id) byId.set(m.id, { ...m, source: 'supabase' }); });
    (localOnlyMapsCache || []).forEach(m => {
      if (m?.id && !byId.has(m.id)) {
        byId.set(m.id, { ...m, source: 'local' });
      }
    });
    return Array.from(byId.values()).sort((a, b) => String(b.updated_at || '').localeCompare(String(a.updated_at || '')));
  }

  async function saveCurrentMapPreset(overrideId = null, existingName = null) {
    if (!isDmRole()) return;
    const payload = buildCurrentMapPresetPayload(existingName, overrideId);

    // 1. LocalStorage yedeğine hemen kaydet
    const lIdx = localOnlyMapsCache.findIndex(m => m.id === payload.id);
    if (lIdx >= 0) localOnlyMapsCache[lIdx] = payload;
    else localOnlyMapsCache.unshift(payload);
    persistLocalMapsToStorage();

    // 2. Supabase (REST API + Socket) kaydı
    try {
      const res = await fetch('/api/maps', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        const json = await res.json();
        if (json?.map) {
          const sIdx = savedMapsCache.findIndex(m => m.id === json.map.id);
          if (sIdx >= 0) savedMapsCache[sIdx] = json.map;
          else savedMapsCache.unshift(json.map);
        }
      } else if (typeof socket !== 'undefined') {
        socket.emit('saveMapPreset', payload);
      }
    } catch {
      if (typeof socket !== 'undefined') socket.emit('saveMapPreset', payload);
    }

    const nameInput = document.getElementById('saved-map-name-input');
    if (nameInput && !overrideId) nameInput.value = '';
    if (typeof addLog === 'function') {
      addLog(`💾 "${payload.name}" harita kütüphanesine kaydedildi.`, '#38bdf8');
    }
    renderSavedMapsLibrary();
  }

  function applySavedMapPreset(mapObj) {
    if (!isDmRole() || !mapObj) return;
    if (typeof socket !== 'undefined' && socket) {
      socket.emit('applyMapPreset', mapObj);
    }
    // Yerel durumun hemen güncellenmesi için:
    if (mapObj.walls || mapObj.interiors || mapObj.elevationZones || mapObj.grid_settings?._elevationZones) {
      const math = getFogMath();
      const mapElevs = Array.isArray(mapObj.elevationZones)
        ? mapObj.elevationZones
        : (Array.isArray(mapObj.grid_settings?._elevationZones) ? mapObj.grid_settings._elevationZones : []);
      fogState = math
        ? math.normalizeFogState({
            enabled: mapObj.fog_enabled !== undefined ? mapObj.fog_enabled : fogState.enabled,
            shareVision: fogState.shareVision,
            walls: mapObj.walls || [],
            interiors: mapObj.interiors || [],
            elevationZones: mapElevs,
            refWidth: mapObj.ref_width || 2000,
            refHeight: mapObj.ref_height || 1500
          })
        : fogState;
      clearExploredMemory();
      renderAll();
    }
  }

  async function deleteSavedMapPreset(mapId) {
    if (!isDmRole() || !mapId) return;
    localOnlyMapsCache = localOnlyMapsCache.filter(m => m.id !== mapId);
    persistLocalMapsToStorage();
    savedMapsCache = savedMapsCache.filter(m => m.id !== mapId);
    renderSavedMapsLibrary();

    try {
      await fetch(`/api/maps/${encodeURIComponent(mapId)}`, { method: 'DELETE' });
    } catch {
      if (typeof socket !== 'undefined') socket.emit('deleteMapPreset', mapId);
    }
  }

  function renderSavedMapsLibrary() {
    const listEl = document.getElementById('saved-maps-library-list');
    if (!listEl) return;

    const all = getCombinedSavedMaps();
    if (all.length === 0) {
      listEl.innerHTML = `<p class="empty-state-text" style="font-size:11px; margin:4px 0;">${escapeHtml(t('saved_maps_empty', {}, 'Henüz kayıtlı harita yok.'))}</p>`;
      return;
    }

    listEl.innerHTML = all.map(m => {
      const wallCount = Array.isArray(m.walls) ? m.walls.length : 0;
      const roomCount = Array.isArray(m.interiors) ? m.interiors.length : 0;
      const thumbHtml = m.background_url
        ? `<img src="${escapeHtml(m.background_url)}" alt="" class="saved-map-thumb" onerror="this.style.display='none'">`
        : `<div class="saved-map-thumb-placeholder">🗺️</div>`;
      return `
        <div class="saved-map-card" data-map-id="${escapeHtml(m.id)}">
          <div class="saved-map-thumb-wrap">${thumbHtml}</div>
          <div class="saved-map-info">
            <div class="saved-map-title">${escapeHtml(m.name)}</div>
            <div class="saved-map-meta">🧱 ${wallCount} Duvar • 🏠 ${roomCount} Oda • ${m.fog_enabled ? '🌫️ Sis Açık' : '☀️ Sis Kapalı'}</div>
          </div>
          <div class="saved-map-actions">
            <button type="button" class="btn primary saved-map-btn-apply" title="Haritayı Uygula">▶️</button>
            <button type="button" class="btn secondary saved-map-btn-update" title="Mevcut Düzenlemeyi Üstüne Kaydet">💾</button>
            <button type="button" class="btn danger saved-map-btn-delete" title="Sil">🗑️</button>
          </div>
        </div>
      `;
    }).join('');

    listEl.querySelectorAll('.saved-map-card').forEach(card => {
      const id = card.dataset.mapId;
      const item = all.find(x => x.id === id);
      if (!item) return;
      card.querySelector('.saved-map-btn-apply')?.addEventListener('click', () => applySavedMapPreset(item));
      card.querySelector('.saved-map-btn-update')?.addEventListener('click', () => saveCurrentMapPreset(item.id, item.name));
      card.querySelector('.saved-map-btn-delete')?.addEventListener('click', () => deleteSavedMapPreset(item.id));
    });
  }

  function renderInteriorsManagerList() {
    const container = document.getElementById('fog-interiors-list');
    if (!container) return;
    const zones = fogState.interiors || [];
    if (zones.length === 0) {
      container.innerHTML = `<span style="font-size:11px; color:#64748b;">${escapeHtml(t('fog_no_interiors', {}, 'Henüz kapalı iç mekân bölgesi yok.'))}</span>`;
      return;
    }

    container.innerHTML = zones.map(z => {
      const roofFt = Number(z.roofElevationFt) || 0;
      return `
      <div class="fog-interior-chip" data-zone-id="${escapeHtml(z.id)}">
        <span>${z.manuallyRevealed ? '🔓' : '🔒'} ${escapeHtml(z.name || 'Oda')}</span>
        <div style="display:flex; align-items:center; gap:4px;">
          <label title="Çatı Yüksekliği (ft, 0 = düz)" style="display:flex; align-items:center; gap:2px; font-size:10px; color:#fde68a;">
            <span>⛰️</span>
            <input type="number" class="fog-zone-roof-input input-light" min="0" max="200" step="5" value="${roofFt}" style="width:44px; padding:1px 3px; font-size:10px;" />
          </label>
          <button type="button" class="atk-mini-btn fog-zone-toggle-btn">${z.manuallyRevealed ? 'Gizle' : 'Aç'}</button>
          <button type="button" class="atk-mini-btn fog-zone-del-btn" style="color:#fca5a5;">✕</button>
        </div>
      </div>
    `;
    }).join('');

    container.querySelectorAll('.fog-interior-chip').forEach(chip => {
      const zid = chip.dataset.zoneId;
      chip.querySelector('.fog-zone-roof-input')?.addEventListener('change', (ev) => {
        const target = (fogState.interiors || []).find(z => z.id === zid);
        if (!target) return;
        pushUndoSnapshot();
        const n = Math.max(0, Math.min(200, Math.round(Number(ev.target.value) || 0)));
        target.roofElevationFt = n;
        ev.target.value = String(n);
        emitFogStateToServer();
      });
      chip.querySelector('.fog-zone-toggle-btn')?.addEventListener('click', () => {
        if (typeof socket !== 'undefined') socket.emit('toggleInteriorReveal', { id: zid });
      });
      chip.querySelector('.fog-zone-del-btn')?.addEventListener('click', () => {
        pushUndoSnapshot();
        fogState.interiors = fogState.interiors.filter(z => z.id !== zid);
        emitFogStateToServer();
      });
    });
  }

  function renderElevationsManagerList() {
    const container = document.getElementById('fog-elevations-list');
    if (!container) return;
    const zones = fogState.elevationZones || [];
    if (zones.length === 0) {
      container.innerHTML = `<span style="font-size:11px; color:#64748b;">${escapeHtml(t('fog_no_elevations', {}, 'Henüz yükselti bölgesi yok.'))}</span>`;
      return;
    }

    container.innerHTML = zones.map(ez => {
      const ft = Number(ez.elevationFt) || 0;
      const ftLbl = ft > 0 ? `+${ft}ft` : `${ft}ft`;
      const isRamp = ez.blockWalkEdge === false;
      return `
        <div class="fog-interior-chip" data-elev-id="${escapeHtml(ez.id)}">
          <span>${isRamp ? '⟋' : (ft < 0 ? '▼' : '▲')} ${escapeHtml(ez.name || 'Platform')} <strong style="color:#fde68a;">(${ftLbl})</strong></span>
          <div style="display:flex; gap:4px;">
            <button type="button" class="atk-mini-btn fog-elev-edit-btn" title="Düzenle">✎</button>
            <button type="button" class="atk-mini-btn fog-elev-ramp-btn" title="Rampa / Kenar Engel Değiştir">${isRamp ? 'Rampa' : 'Kenar'}</button>
            <button type="button" class="atk-mini-btn fog-elev-del-btn" style="color:#fca5a5;">✕</button>
          </div>
        </div>
      `;
    }).join('');

    container.querySelectorAll('.fog-interior-chip').forEach(chip => {
      const eid = chip.dataset.elevId;
      chip.querySelector('.fog-elev-edit-btn')?.addEventListener('click', () => {
        const target = (fogState.elevationZones || []).find(z => z.id === eid);
        if (target) openElevationPopover(eid, { x: target.x || 100, y: target.y || 100 });
      });
      chip.querySelector('.fog-elev-ramp-btn')?.addEventListener('click', () => {
        const target = (fogState.elevationZones || []).find(z => z.id === eid);
        if (!target) return;
        pushUndoSnapshot();
        target.blockWalkEdge = !(target.blockWalkEdge !== false);
        emitFogStateToServer();
      });
      chip.querySelector('.fog-elev-del-btn')?.addEventListener('click', () => {
        pushUndoSnapshot();
        fogState.elevationZones = (fogState.elevationZones || []).filter(z => z.id !== eid);
        emitFogStateToServer();
      });
    });
  }

  function syncUiControls() {
    const fogToggle = document.getElementById('fog-toggle-enabled');
    const shareToggle = document.getElementById('fog-toggle-share-vision');
    const previewToggle = document.getElementById('fog-toggle-dm-preview');
    const snapToggle = document.getElementById('map-editor-snap-toggle');

    if (fogToggle) fogToggle.checked = Boolean(fogState.enabled);
    if (shareToggle) shareToggle.checked = fogState.shareVision !== false;
    if (previewToggle) previewToggle.checked = Boolean(dmViewAsPlayer);
    if (snapToggle) snapToggle.checked = Boolean(editorSnapEnabled);
  }

  function bindPanelUi() {
    document.getElementById('fog-toggle-enabled')?.addEventListener('change', (e) => {
      if (!isDmRole()) return;
      fogState.enabled = Boolean(e.target.checked);
      emitFogStateToServer();
    });

    document.getElementById('fog-toggle-share-vision')?.addEventListener('change', (e) => {
      if (!isDmRole()) return;
      fogState.shareVision = Boolean(e.target.checked);
      emitFogStateToServer();
    });

    document.getElementById('fog-toggle-dm-preview')?.addEventListener('change', (e) => {
      if (!isDmRole()) return;
      dmViewAsPlayer = Boolean(e.target.checked);
      invalidateFogCache();
      renderAll();
    });

    document.getElementById('btn-toggle-map-editor')?.addEventListener('click', () => {
      setEditorActive(!editorActive);
    });

    document.getElementById('btn-close-map-editor-bar')?.addEventListener('click', () => {
      setEditorActive(false);
    });

    document.querySelectorAll('.map-editor-tool-btn').forEach(btn => {
      btn.addEventListener('click', () => setEditorTool(btn.dataset.tool));
    });

    document.getElementById('map-editor-snap-toggle')?.addEventListener('change', (e) => {
      editorSnapEnabled = Boolean(e.target.checked);
      const floatingSnap = document.getElementById('map-editor-float-snap');
      if (floatingSnap) floatingSnap.checked = editorSnapEnabled;
    });

    document.getElementById('map-editor-float-snap')?.addEventListener('change', (e) => {
      editorSnapEnabled = Boolean(e.target.checked);
      const panelSnap = document.getElementById('map-editor-snap-toggle');
      if (panelSnap) panelSnap.checked = editorSnapEnabled;
    });

    document.getElementById('btn-map-editor-undo')?.addEventListener('click', performEditorUndo);
    document.getElementById('btn-map-editor-float-undo')?.addEventListener('click', performEditorUndo);

    document.getElementById('btn-fog-clear-walls')?.addEventListener('click', () => {
      if (!isDmRole()) return;
      pushUndoSnapshot();
      fogState.walls = [];
      emitFogStateToServer();
    });

    document.getElementById('btn-fog-clear-interiors')?.addEventListener('click', () => {
      if (!isDmRole()) return;
      pushUndoSnapshot();
      fogState.interiors = [];
      emitFogStateToServer();
    });

    document.getElementById('btn-fog-clear-elevations')?.addEventListener('click', () => {
      if (!isDmRole()) return;
      pushUndoSnapshot();
      fogState.elevationZones = [];
      closeElevationPopover();
      emitFogStateToServer();
    });

    document.getElementById('btn-fog-reset-explored')?.addEventListener('click', () => {
      if (!isDmRole()) return;
      clearExploredMemory();
      emitFogStateToServer({ resetExplored: true });
    });

    document.getElementById('btn-save-map-preset')?.addEventListener('click', () => {
      saveCurrentMapPreset();
    });
  }

  function bindSocketEvents() {
    if (typeof socket === 'undefined' || !socket) return;

    socket.on('fogStateUpdated', (incoming) => {
      if (!incoming || typeof incoming !== 'object') return;
      const math = getFogMath();
      const { w, h } = getMapDims();
      fogState = math ? math.normalizeFogState(incoming, w, h) : { ...fogState, ...incoming };
      if (incoming.resetExplored) {
        clearExploredMemory();
      } else {
        invalidateFogCache();
      }
      syncUiControls();
      renderAll();
    });

    socket.on('doorStateUpdated', (data) => {
      invalidateFogCache();
      renderAll();
      const sfx = window.__webdnd_sfx;
      if (sfx && typeof sfx.play === 'function' && typeof sfx.shouldPlaySpatialSfx === 'function') {
        const isSecretLock = data?.action === 'toggle_lock';
        const allowed = sfx.shouldPlaySpatialSfx({
          isDm: isDmRole(),
          fogEnabled: Boolean(fogState.enabled),
          isVisibleToPlayer: isDoorVisible(data?.wallId),
          isSecretLockAction: isSecretLock
        });
        if (allowed) {
          const cue = isSecretLock ? 'door_locked' : (data?.isOpen ? 'door_open' : 'door_close');
          sfx.play(cue);
        }
      }
    });

    socket.on('doorActionFeedback', (fb) => {
      if (!fb || !fb.message) return;
      if (fb.reasonCode === 'locked' && window.__webdnd_sfx?.play) {
        window.__webdnd_sfx.play('door_locked');
      }
      showDoorFloatingFeedback(fb.x, fb.y, fb.message, fb.reasonCode);
    });

    socket.on('savedMapsUpdated', (list) => {
      if (Array.isArray(list)) {
        savedMapsCache = list;
        renderSavedMapsLibrary();
      }
    });

    socket.on('mapPresetSaved', () => {
      renderSavedMapsLibrary();
    });

    socket.on('updateBg', () => {
      setTimeout(() => { invalidateFogCache(); renderAll(); }, 120);
    });

    socket.on('mapGridUpdated', () => {
      setTimeout(() => { invalidateFogCache(); renderAll(); }, 40);
    });

    socket.on('updateTokenPosition', (pos) => {
      scheduleFogRender(pos?.id || null);
    });

    socket.on('currentPlayers', () => {
      setTimeout(() => { invalidateFogCache(); renderAll(); }, 40);
    });

    socket.on('newPlayer', () => {
      setTimeout(() => { invalidateFogCache(); renderAll(); }, 40);
    });

    socket.on('currentMarkers', () => {
      setTimeout(() => { invalidateFogCache(); renderAll(); }, 40);
    });

    socket.on('newMarker', () => {
      setTimeout(() => { invalidateFogCache(); renderAll(); }, 40);
    });

    socket.on('characterUpdated', (data) => {
      setTimeout(() => scheduleFogRender(data?.id || null), 30);
    });

    socket.on('editMarker', (data) => {
      setTimeout(() => scheduleFogRender(data?.id || null), 30);
    });

    socket.on('updateMarkerData', (data) => {
      setTimeout(() => scheduleFogRender(data?.id || null), 30);
    });
  }

  // ============================================================
  // COMBAT & HEDEFLEME DOĞRULAMA API'Sİ
  // ============================================================

  function canTargetToken(attackerOrigin, targetCenter, targetData) {
    const math = getFogMath();
    if (!math) return { allowed: true };
    const scaled = getScaledGeometry();
    const cell = getGridCellSize();
    const viewers = collectViewerTokens();
    const showPlayerVisibilityCheck = Boolean(fogState.enabled) && (!isDmRole() || dmViewAsPlayer);

    // 1. Görüş / İç Mekân kontrolü (Oyuncular için aktif görüş + açık iç mekân şartı)
    if (showPlayerVisibilityCheck && targetCenter) {
      const targetEl = targetData?.tokenEl || (targetData?.id && window.__webdnd_findTargetTokenEl?.(targetData.type, targetData.id));
      if (targetEl?.classList?.contains('token-fog-hidden')) {
        return { allowed: false, reason: 'fog_hidden' };
      }
      const isTargetMarker = targetData?.type === 'marker';
      if (isTargetMarker && viewers.length > 0) {
        const visible = math.isPointVisibleToViewers(targetCenter.x, targetCenter.y, viewers, scaled.walls, scaled.interiors, cell);
        if (!visible) {
          return { allowed: false, reason: 'fog_hidden' };
        }
      }
    }

    // 2. Saldıran -> Hedef Duvar Blokajı (Line of Effect — hem duvarlar hem kapalı iç mekân sınırı)
    if (attackerOrigin && targetCenter) {
      const clear = math.hasLineOfEffect(
        attackerOrigin.x,
        attackerOrigin.y,
        targetCenter.x,
        targetCenter.y,
        scaled.walls,
        fogState.enabled ? scaled.interiors : [],
        viewers
      );
      if (!clear) {
        return { allowed: false, reason: 'wall_blocked' };
      }
    }

    return { allowed: true };
  }

  function hasLineOfEffect(x1, y1, x2, y2) {
    const math = getFogMath();
    if (!math) return true;
    const scaled = getScaledGeometry();
    const viewers = collectViewerTokens();
    return math.hasLineOfEffect(
      x1,
      y1,
      x2,
      y2,
      scaled.walls,
      fogState.enabled ? scaled.interiors : [],
      viewers
    );
  }

  // === BAŞLATMA ===
  function initFogOfWar() {
    loadLocalMapsFromStorage();
    ensureLayers();
    bindPanelUi();
    bindMapEditorPointerEvents();
    bindSocketEvents();
    syncUiControls();
    renderSavedMapsLibrary();
    renderAll();

    // Supabase /api/maps'ten ilk liste yüklemesi
    fetch('/api/maps')
      .then(r => (r.ok ? r.json() : []))
      .then(list => {
        if (Array.isArray(list)) {
          savedMapsCache = list;
          renderSavedMapsLibrary();
        }
      })
      .catch(() => {});

    window.addEventListener('resize', () => {
      invalidateFogCache();
      renderAll();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initFogOfWar);
  } else {
    initFogOfWar();
  }

  function isPointVisibleOrExplored(px, py) {
    if (!fogState.enabled || (isDmRole() && !dmViewAsPlayer)) return true;
    const math = getFogMath();
    const scaled = getScaledGeometry();
    const cell = getGridCellSize();
    const viewers = collectViewerTokens();
    if (math && typeof math.isPointVisibleToViewers === 'function') {
      if (math.isPointVisibleToViewers(px, py, viewers, scaled.walls, scaled.interiors, cell)) {
        return true;
      }
    }
    return isPointExploredAt(px, py);
  }

  function isPointCurrentlyVisible(px, py) {
    if (!fogState.enabled || (isDmRole() && !dmViewAsPlayer)) return true;
    const math = getFogMath();
    if (!math || typeof math.isPointVisibleToViewers !== 'function') return true;
    const scaled = getScaledGeometry();
    const cell = getGridCellSize();
    const viewers = collectViewerTokens();
    return math.isPointVisibleToViewers(px, py, viewers, scaled.walls, scaled.interiors, cell);
  }

  function isDoorVisible(wallId) {
    if (!fogState.enabled || (isDmRole() && !dmViewAsPlayer)) return true;
    if (!wallId) return false;
    const scaled = getScaledGeometry();
    const door = (scaled.walls || []).find(w => w && String(w.id) === String(wallId));
    if (!door) return false;
    const math = getFogMath();
    const cell = getGridCellSize();
    const viewers = collectViewerTokens();
    return isDoorVisibleToCurrentClient(door, viewers, scaled, cell, math, Boolean(fogState.enabled), !isDmRole() || dmViewAsPlayer, lastRevealedInteriorIds);
  }

  function isTokenVisibleToCurrentClient(targetType, targetId, coords) {
    if (!fogState.enabled || (isDmRole() && !dmViewAsPlayer)) return true;
    if (targetType && targetType !== 'marker') return true;
    if (coords && Number.isFinite(Number(coords.x)) && Number.isFinite(Number(coords.y))) {
      return isPointCurrentlyVisible(Number(coords.x), Number(coords.y));
    }
    const el = (typeof tokens !== 'undefined' && targetId) ? tokens[String(targetId)] : null;
    if (el && el.classList) {
      return !el.classList.contains('token-fog-hidden');
    }
    return false;
  }

  window.__webdnd_fog = {
    refresh: () => {
      invalidateFogCache();
      renderAll();
    },
    onTokenMoved: (tokenId) => scheduleFogRender(tokenId || null),
    isEditorActive: () => editorActive,
    setEditorActive,
    isFogEnabled: () => Boolean(fogState.enabled),
    getState: () => getScaledGeometry(),
    getFogState: () => getScaledGeometry(),
    canTargetToken,
    hasLineOfEffect,
    isPointVisibleOrExplored,
    isPointCurrentlyVisible,
    isDoorVisible,
    isTokenVisibleToCurrentClient,
    clearExploredMemory,
    saveCurrentMapPreset
  };
})();
