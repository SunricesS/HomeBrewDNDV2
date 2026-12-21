/**
 * WebDND — Paylaşımlı 2D Raycasting, Görüş (Line of Sight) ve Etki Hattı (Line of Effect) Motoru
 * Hem Node.js (sunucu / otomatik testler) hem de Tarayıcı (window.WebDndFogMath) tarafından kullanılır.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.WebDndFogMath = api;
  }
}(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function () {
  'use strict';

  const EPS = 1e-9;

  function clamp(val, min, max) {
    const n = Number(val);
    if (Number.isNaN(n)) return min;
    return Math.max(min, Math.min(max, n));
  }

  function normalizeWallSegment(raw = {}, mapW = 2000, mapH = 1500) {
    const w = Math.max(100, Number(mapW) || 2000);
    const h = Math.max(100, Number(mapH) || 1500);
    const hasNorm = raw.nx1 != null && raw.ny1 != null && raw.nx2 != null && raw.ny2 != null;
    const x1 = hasNorm && raw.x1 == null ? Number(raw.nx1) * w : (Number(raw.x1) || 0);
    const y1 = hasNorm && raw.y1 == null ? Number(raw.ny1) * h : (Number(raw.y1) || 0);
    const x2 = hasNorm && raw.x2 == null ? Number(raw.nx2) * w : (Number(raw.x2) || 0);
    const y2 = hasNorm && raw.y2 == null ? Number(raw.ny2) * h : (Number(raw.y2) || 0);
    const rawH = raw.heightFt ?? raw.height_ft;
    const heightFt = (rawH !== null && rawH !== undefined && rawH !== '' && Number.isFinite(Number(rawH)) && Number(rawH) > 0)
      ? clamp(Math.round(Number(rawH)), 1, 200)
      : null;
    const isDoor = Boolean(raw.isDoor || raw.is_door || raw.isOpen || raw.isLocked || raw.is_locked);
    const isLocked = Boolean(isDoor && (raw.isLocked ?? raw.is_locked));
    const isOpen = Boolean(isDoor && raw.isOpen && !isLocked);

    return {
      id: String(raw.id || `wall_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`),
      x1,
      y1,
      x2,
      y2,
      nx1: raw.nx1 != null ? clamp(raw.nx1, -1, 5) : x1 / w,
      ny1: raw.ny1 != null ? clamp(raw.ny1, -1, 5) : y1 / h,
      nx2: raw.nx2 != null ? clamp(raw.nx2, -1, 5) : x2 / w,
      ny2: raw.ny2 != null ? clamp(raw.ny2, -1, 5) : y2 / h,
      isDoor,
      isOpen,
      isLocked,
      heightFt
    };
  }

  function normalizeInteriorZone(raw = {}, mapW = 2000, mapH = 1500) {
    const w = Math.max(100, Number(mapW) || 2000);
    const h = Math.max(100, Number(mapH) || 1500);
    const rawPts = Array.isArray(raw.points) ? raw.points : [];
    const points = rawPts
      .filter(pt => pt && (pt.x != null || pt.nx != null) && (pt.y != null || pt.ny != null))
      .map(pt => {
        const px = pt.nx != null && pt.x == null ? Number(pt.nx) * w : (Number(pt.x) || 0);
        const py = pt.ny != null && pt.y == null ? Number(pt.ny) * h : (Number(pt.y) || 0);
        return {
          x: px,
          y: py,
          nx: pt.nx != null ? clamp(pt.nx, -1, 5) : px / w,
          ny: pt.ny != null ? clamp(pt.ny, -1, 5) : py / h
        };
      });

    const rawRoof = raw.roofElevationFt ?? raw.roof_elevation_ft ?? 0;
    const roofElevationFt = Number.isFinite(Number(rawRoof))
      ? clamp(Math.round(Number(rawRoof)), 0, 200)
      : 0;

    return {
      id: String(raw.id || `int_${Math.random().toString(36).slice(2, 9)}`),
      name: String(raw.name || 'İç Mekân').slice(0, 60),
      points,
      manuallyRevealed: Boolean(raw.manuallyRevealed),
      roofElevationFt
    };
  }

  function computePointsBounds(points = []) {
    if (!Array.isArray(points) || points.length === 0) {
      return { x: 0, y: 0, width: 0, height: 0 };
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < points.length; i++) {
      const px = Number(points[i].x) || 0;
      const py = Number(points[i].y) || 0;
      if (px < minX) minX = px;
      if (py < minY) minY = py;
      if (px > maxX) maxX = px;
      if (py > maxY) maxY = py;
    }
    return {
      x: minX,
      y: minY,
      width: Math.max(0, maxX - minX),
      height: Math.max(0, maxY - minY)
    };
  }

  function normalizeElevationZone(raw = {}, mapW = 2000, mapH = 1500) {
    const w = Math.max(100, Number(mapW) || 2000);
    const h = Math.max(100, Number(mapH) || 1500);
    let rawPts = Array.isArray(raw.points) ? raw.points : [];

    if (rawPts.length < 3 && raw.x != null && raw.y != null && raw.width != null && raw.height != null) {
      const rx = Number(raw.x) || 0;
      const ry = Number(raw.y) || 0;
      const rw = Math.max(0, Number(raw.width) || 0);
      const rh = Math.max(0, Number(raw.height) || 0);
      if (rw >= 2 && rh >= 2) {
        rawPts = [
          { x: rx, y: ry },
          { x: rx + rw, y: ry },
          { x: rx + rw, y: ry + rh },
          { x: rx, y: ry + rh }
        ];
      }
    }

    const points = rawPts
      .filter(pt => pt && (pt.x != null || pt.nx != null) && (pt.y != null || pt.ny != null))
      .map(pt => {
        const px = pt.nx != null && pt.x == null ? Number(pt.nx) * w : (Number(pt.x) || 0);
        const py = pt.ny != null && pt.y == null ? Number(pt.ny) * h : (Number(pt.y) || 0);
        return {
          x: px,
          y: py,
          nx: pt.nx != null ? clamp(pt.nx, -1, 5) : px / w,
          ny: pt.ny != null ? clamp(pt.ny, -1, 5) : py / h
        };
      });

    const bounds = computePointsBounds(points);
    const rawElev = raw.elevationFt ?? raw.elevation_ft;
    const elevationFt = (rawElev !== null && rawElev !== undefined && rawElev !== '' && Number.isFinite(Number(rawElev)))
      ? clamp(Math.round(Number(rawElev)), -60, 200)
      : 10;
    const shape = raw.shape === 'polygon' ? 'polygon' : 'rect';
    const color = typeof raw.color === 'string' && raw.color.trim()
      ? raw.color.trim().slice(0, 32)
      : (elevationFt < 0 ? '#64748b' : '#f59e0b');
    const blockWalkEdge = raw.blockWalkEdge !== undefined
      ? Boolean(raw.blockWalkEdge)
      : (raw.block_walk_edge !== undefined ? Boolean(raw.block_walk_edge) : true);

    return {
      id: String(raw.id || `elev_${Math.random().toString(36).slice(2, 9)}`),
      name: String(raw.name || (elevationFt < 0 ? 'Çukur' : 'Platform')).slice(0, 60),
      shape,
      x: bounds.x,
      y: bounds.y,
      width: bounds.width,
      height: bounds.height,
      points,
      elevationFt,
      color,
      blockWalkEdge
    };
  }

  function normalizeFogState(raw, mapW = 2000, mapH = 1500) {
    const src = (raw && typeof raw === 'object') ? raw : {};
    const refW = Math.max(100, Number(src.refWidth) || Number(mapW) || 2000);
    const refH = Math.max(100, Number(src.refHeight) || Number(mapH) || 1500);

    const walls = Array.isArray(src.walls)
      ? src.walls.map(w => normalizeWallSegment(w, refW, refH))
          .filter(w => Math.hypot(w.x2 - w.x1, w.y2 - w.y1) >= 2)
      : [];

    const interiors = Array.isArray(src.interiors)
      ? src.interiors.map(z => normalizeInteriorZone(z, refW, refH))
          .filter(z => z.points.length >= 3)
      : [];

    const rawElevZones = Array.isArray(src.elevationZones)
      ? src.elevationZones
      : (Array.isArray(src.elevation_zones) ? src.elevation_zones : []);
    const elevationZones = rawElevZones
      .map(ez => normalizeElevationZone(ez, refW, refH))
      .filter(ez => ez.points.length >= 3 && ez.width >= 2 && ez.height >= 2);

    const exploredPolygons = Array.isArray(src.exploredPolygons)
      ? src.exploredPolygons.slice(-250)
      : [];

    return {
      enabled: Boolean(src.enabled),
      shareVision: src.shareVision !== undefined ? Boolean(src.shareVision) : true,
      walls,
      interiors,
      elevationZones,
      exploredPolygons,
      refWidth: refW,
      refHeight: refH
    };
  }

  /**
   * Mevcut aktif harita genişlik/yüksekliğine göre duvar, iç mekân ve yükselti koordinatlarını ölçekler.
   */
  function scaleFogGeometryToMap(fogState, mapW, mapH) {
    const w = Math.max(100, Number(mapW) || 2000);
    const h = Math.max(100, Number(mapH) || 1500);
    const norm = normalizeFogState(fogState, w, h);
    const needsScale = Math.abs(norm.refWidth - w) > 1 || Math.abs(norm.refHeight - h) > 1;
    if (!needsScale) return norm;

    return {
      ...norm,
      walls: norm.walls.map(seg => ({
        ...seg,
        x1: seg.nx1 * w,
        y1: seg.ny1 * h,
        x2: seg.nx2 * w,
        y2: seg.ny2 * h
      })),
      interiors: norm.interiors.map(zone => ({
        ...zone,
        points: zone.points.map(pt => ({
          ...pt,
          x: pt.nx * w,
          y: pt.ny * h
        }))
      })),
      elevationZones: norm.elevationZones.map(ez => {
        const scaledPts = ez.points.map(pt => ({
          ...pt,
          x: pt.nx * w,
          y: pt.ny * h
        }));
        const b = computePointsBounds(scaledPts);
        return {
          ...ez,
          ...b,
          points: scaledPts
        };
      }),
      refWidth: w,
      refHeight: h
    };
  }

  /**
   * İki 2D doğru parçasının [AB] ve [CD] kesişimini hesaplar.
   */
  function segmentsIntersect(ax, ay, bx, by, cx, cy, dx, dy, eps = 1e-6) {
    const rdx = bx - ax;
    const rdy = by - ay;
    const sdx = dx - cx;
    const sdy = dy - cy;

    const denom = rdx * sdy - rdy * sdx;
    if (Math.abs(denom) < EPS) return null;

    const qpx = cx - ax;
    const qpy = cy - ay;

    const t = (qpx * sdy - qpy * sdx) / denom;
    const u = (qpx * rdy - qpy * rdx) / denom;

    if (t >= -eps && t <= 1 + eps && u >= -eps && u <= 1 + eps) {
      return {
        x: ax + t * rdx,
        y: ay + t * rdy,
        t,
        u
      };
    }
    return null;
  }

  /**
   * Bir noktanın kapalı poligon içinde olup olmadığını kontrol eder (Ray-Casting).
   */
  function isPointInPolygon(px, py, points) {
    if (!Array.isArray(points) || points.length < 3) return false;
    let inside = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const xi = Number(points[i].x);
      const yi = Number(points[i].y);
      const xj = Number(points[j].x);
      const yj = Number(points[j].y);
      const intersect = ((yi > py) !== (yj > py)) &&
        (px < ((xj - xi) * (py - yi)) / ((yj - yi) || 1e-9) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  /**
   * Açık olan iç mekân bölgelerinin ID'lerini döndürür
   * (DM manuel açtıysa VEYA izleyici tokenlardan biri çatı altındaki iç mekândaysa).
   * Çatısı olan (roofElevationFt > 0) odada çatı üstünde duran/uçan izleyici içeriyi açmaz.
   */
  function getRevealedInteriorIds(interiors = [], viewerPositions = []) {
    const revealed = new Set();
    if (!Array.isArray(interiors)) return revealed;

    interiors.forEach(zone => {
      if (!zone || !Array.isArray(zone.points) || zone.points.length < 3) return;
      if (zone.manuallyRevealed) {
        revealed.add(zone.id);
        return;
      }
      const roofFt = Number(zone.roofElevationFt) || 0;
      if (Array.isArray(viewerPositions)) {
        const hasViewerInside = viewerPositions.some(v => {
          if (!v || !isPointInPolygon(Number(v.x), Number(v.y), zone.points)) return false;
          if (roofFt > 0) {
            const vAlt = Number(v.altitude ?? 0) || 0;
            if (vAlt >= roofFt) return false;
          }
          return true;
        });
        if (hasViewerInside) {
          revealed.add(zone.id);
        }
      }
    });
    return revealed;
  }

  /**
   * Verilen izleyici konumları için fiziksel kapalı duvarlar + henüz açılmamış iç mekân kenarlarını döndürür.
   * Açık kapılar (`isOpen: true`) görüş/etki ışınlarını engellemez.
   */
  function getEffectiveWallsForViewer(walls = [], interiors = [], viewerPositions = []) {
    const list = Array.isArray(walls) ? walls.filter(w => w && !w.isOpen) : [];
    const revealedIds = getRevealedInteriorIds(interiors, viewerPositions);

    if (Array.isArray(interiors)) {
      interiors.forEach(zone => {
        if (!zone || !Array.isArray(zone.points) || zone.points.length < 3) return;
        if (revealedIds.has(zone.id)) return;
        const pts = zone.points;
        for (let i = 0; i < pts.length; i++) {
          const a = pts[i];
          const b = pts[(i + 1) % pts.length];
          list.push({
            id: `${zone.id}_edge_${i}`,
            x1: a.x,
            y1: a.y,
            x2: b.x,
            y2: b.y,
            isInteriorBoundary: true
          });
        }
      });
    }
    return list;
  }

  /**
   * İki nokta arasında engelleyici duvar veya kapalı iç mekân sınırı yoksa true döndürür.
   */
  function hasClearSegment(x1, y1, x2, y2, effectiveWalls = []) {
    const dist = Math.hypot(x2 - x1, y2 - y1);
    if (dist < 1) return true;

    for (let i = 0; i < effectiveWalls.length; i++) {
      const w = effectiveWalls[i];
      if (!w || w.isOpen) continue;
      const hit = segmentsIntersect(x1, y1, x2, y2, w.x1, w.y1, w.x2, w.y2, 1e-4);
      if (hit && hit.t > 0.002 && hit.t < 0.998 && hit.u >= -0.001 && hit.u <= 1.001) {
        return false;
      }
    }
    return true;
  }

  /**
   * Fiziksel hareket / zıplama yolu analizcisi:
   * - Yalnızca gerçek `walls` segmentlerini kontrol eder (asla `interior` sis sınırlarını duvar saymaz).
   * - `isOpen: true` kapılar serbest geçiş sağlar ve `crossedOpenDoor: true` işaretlenir.
   * - `heightFt > 0` alçak engeller `clearanceAltitudeFt >= heightFt` ise geçilebilir (`crossedLowWall: true`).
   * - `heightFt == null` tam boy duvarlar uçarken de geçilemez.
   */
  function analyzePhysicalPath(x1, y1, x2, y2, walls = [], options = {}) {
    const dist = Math.hypot(x2 - x1, y2 - y1);
    if (dist < 1 || !Array.isArray(walls) || walls.length === 0) {
      return { clear: true, blockedByWall: null, hitPoint: null, crossedOpenDoor: false, crossedLowWall: false };
    }
    const clearanceFt = Number(options.clearanceAltitudeFt ?? options.moverAltitudeFt ?? 0) || 0;
    let blockedByWall = null;
    let hitPoint = null;
    let crossedOpenDoor = false;
    let crossedLowWall = false;

    for (let i = 0; i < walls.length; i++) {
      const w = walls[i];
      if (!w || w.isInteriorBoundary) continue;
      const hit = segmentsIntersect(x1, y1, x2, y2, w.x1, w.y1, w.x2, w.y2, 1e-4);
      if (!hit || hit.t <= 0.002 || hit.t >= 0.998 || hit.u < -0.001 || hit.u > 1.001) continue;

      if (w.isOpen) {
        crossedOpenDoor = true;
        continue;
      }
      const wallH = (w.heightFt != null && Number.isFinite(Number(w.heightFt)) && Number(w.heightFt) > 0)
        ? Number(w.heightFt)
        : null;
      if (wallH !== null && clearanceFt >= wallH) {
        crossedLowWall = true;
        continue;
      }
      if (!blockedByWall || hit.t < hitPoint.t) {
        blockedByWall = w;
        hitPoint = hit;
      }
    }

    return {
      clear: !blockedByWall,
      blockedByWall,
      hitPoint,
      crossedOpenDoor,
      crossedLowWall
    };
  }

  function hasPhysicalClearPath(x1, y1, x2, y2, walls = [], options = {}) {
    return analyzePhysicalPath(x1, y1, x2, y2, walls, options);
  }

  /**
   * Bir (x, y) koordinatındaki zemin veya çatı yükselti bilgisini döndürür.
   * - Üst üste binen elevationZones varsa en yüksek `elevationFt` seçilir (örn. çukur üstü köprü).
   * - `interiors` içindeki `roofElevationFt > 0` değerleri yalnızca bağlam çatıya uygunsa katılır:
   *   - walk / fall / ground: sadece `currentAltitude >= roofElevationFt` iken çatı yüzeyi sayılır (açık kapıdan yürüyen 0 ft'te kalır).
   *   - jump: dışarıdan kapalı/açık çatıya atlama (`!startInsideInterior && !crossedOpenDoor`), havadan/yüksekten atlama veya `targetRoof: true` iken çatı; `targetRoof: false` veya kapı içi atlamada iç zemin (`0 ft`).
   */
  function getElevationInfoAt(x, y, mapOrFogState = {}, options = {}) {
    const px = Number(x);
    const py = Number(y);
    if (!Number.isFinite(px) || !Number.isFinite(py)) {
      return { elevationFt: 0, zone: null, interiorRoof: null, isOnRoof: false };
    }
    const src = (mapOrFogState && typeof mapOrFogState === 'object') ? mapOrFogState : {};
    const elevZones = Array.isArray(src.elevationZones) ? src.elevationZones : [];
    const interiors = Array.isArray(src.interiors) ? src.interiors : [];

    let bestZone = null;
    let bestZoneElev = null;
    for (let i = 0; i < elevZones.length; i++) {
      const z = elevZones[i];
      if (!z || !Array.isArray(z.points) || z.points.length < 3) continue;
      if (!isPointInPolygon(px, py, z.points)) continue;
      const eFt = Number.isFinite(Number(z.elevationFt)) ? Number(z.elevationFt) : 0;
      if (bestZoneElev === null || eFt > bestZoneElev) {
        bestZoneElev = eFt;
        bestZone = z;
      }
    }

    let elev = bestZoneElev !== null ? bestZoneElev : 0;
    let bestRoofInterior = null;
    const mode = options.mode || 'ground';
    const curAlt = Number(options.currentAltitude ?? 0) || 0;

    for (let i = 0; i < interiors.length; i++) {
      const zone = interiors[i];
      if (!zone || !Array.isArray(zone.points) || zone.points.length < 3) continue;
      const roofFt = Number(zone.roofElevationFt) || 0;
      if (roofFt <= 0) continue;
      if (!isPointInPolygon(px, py, zone.points)) continue;

      let useRoof = false;
      if (options.targetRoof === true) {
        useRoof = true;
      } else if (options.targetRoof === false) {
        useRoof = false;
      } else if (mode === 'jump') {
        if (curAlt >= roofFt || options.isFlying || curAlt > 0 || options.crossedLowWall) {
          useRoof = true;
        } else if (!options.startInsideInterior && !options.crossedOpenDoor) {
          useRoof = true;
        }
      } else {
        // walk / fall / ground: 0 ft'ten açık kapıyla giren içeride (0 ft) kalır; çatıdaki veya üstünden düşen çatıya oturur
        if (curAlt >= roofFt) {
          useRoof = true;
        }
      }

      if (useRoof && roofFt > elev) {
        elev = roofFt;
        bestRoofInterior = zone;
      }
    }

    return {
      elevationFt: elev,
      zone: bestRoofInterior ? null : bestZone,
      interiorRoof: bestRoofInterior,
      isOnRoof: Boolean(bestRoofInterior)
    };
  }

  function getGroundElevationAt(x, y, mapOrFogState = {}, options = {}) {
    return getElevationInfoAt(x, y, mapOrFogState, options).elevationFt;
  }

  function hasLineOfSight(x1, y1, x2, y2, walls = [], interiors = [], viewerPositions = []) {
    const effectiveWalls = getEffectiveWallsForViewer(walls, interiors, viewerPositions);
    return hasClearSegment(x1, y1, x2, y2, effectiveWalls);
  }

  function hasLineOfEffect(originX, originY, targetX, targetY, walls = [], interiors = [], viewerPositions = []) {
    const effectiveWalls = getEffectiveWallsForViewer(walls, interiors, viewerPositions);
    return hasClearSegment(originX, originY, targetX, targetY, effectiveWalls);
  }

  /**
   * 2D Raycasting ile (originX, originY) merkezinden radiusPx yarıçaplı görüş poligonu üretir.
   */
  function computeVisibilityPolygon(originX, originY, radiusPx, walls = [], baseRayCount = 72) {
    const ox = Number(originX) || 0;
    const oy = Number(originY) || 0;
    const r = Math.max(10, Number(radiusPx) || 300);

    // Menzil içindeki / yakınındaki duvarları önceden filtrele (hız için)
    const maxReach = r + 5;
    const nearbyWalls = [];
    if (Array.isArray(walls)) {
      for (let i = 0; i < walls.length; i++) {
        const w = walls[i];
        if (!w) continue;
        const minX = Math.min(w.x1, w.x2);
        const maxX = Math.max(w.x1, w.x2);
        const minY = Math.min(w.y1, w.y2);
        const maxY = Math.max(w.y1, w.y2);
        if (maxX < ox - maxReach || minX > ox + maxReach || maxY < oy - maxReach || minY > oy + maxReach) {
          continue;
        }
        nearbyWalls.push(w);
      }
    }

    const angles = [];
    const steps = Math.max(24, Math.min(180, parseInt(baseRayCount, 10) || 72));
    for (let i = 0; i < steps; i++) {
      angles.push(-Math.PI + (i / steps) * Math.PI * 2);
    }

    // Duvar köşe noktalarına ±epsilon sapmalı hassas ışınlar ekle
    const angleJitter = 0.0007;
    for (let i = 0; i < nearbyWalls.length; i++) {
      const w = nearbyWalls[i];
      const d1 = Math.hypot(w.x1 - ox, w.y1 - oy);
      if (d1 > 0.5 && d1 <= maxReach * 1.4) {
        const a1 = Math.atan2(w.y1 - oy, w.x1 - ox);
        angles.push(a1 - angleJitter, a1, a1 + angleJitter);
      }
      const d2 = Math.hypot(w.x2 - ox, w.y2 - oy);
      if (d2 > 0.5 && d2 <= maxReach * 1.4) {
        const a2 = Math.atan2(w.y2 - oy, w.x2 - ox);
        angles.push(a2 - angleJitter, a2, a2 + angleJitter);
      }
    }

    // Açıları [-PI, PI] aralığına normalize edip sırala
    const normalizedAngles = angles.map(a => {
      let na = a;
      while (na <= -Math.PI) na += Math.PI * 2;
      while (na > Math.PI) na -= Math.PI * 2;
      return na;
    }).sort((a, b) => a - b);

    const uniqueAngles = [];
    for (let i = 0; i < normalizedAngles.length; i++) {
      if (i === 0 || Math.abs(normalizedAngles[i] - normalizedAngles[i - 1]) > 1e-6) {
        uniqueAngles.push(normalizedAngles[i]);
      }
    }

    const polygon = [];
    for (let i = 0; i < uniqueAngles.length; i++) {
      const ang = uniqueAngles[i];
      const rx = ox + Math.cos(ang) * r;
      const ry = oy + Math.sin(ang) * r;
      let bestDist = r;
      let bestX = rx;
      let bestY = ry;

      for (let j = 0; j < nearbyWalls.length; j++) {
        const w = nearbyWalls[j];
        const hit = segmentsIntersect(ox, oy, rx, ry, w.x1, w.y1, w.x2, w.y2, 1e-6);
        if (hit && hit.t >= 0 && hit.t <= 1) {
          const hitDist = hit.t * r;
          if (hitDist < bestDist) {
            bestDist = hitDist;
            bestX = hit.x;
            bestY = hit.y;
          }
        }
      }

      polygon.push({ x: bestX, y: bestY });
    }

    return polygon;
  }

  /**
   * Bir hedef noktanın izleyici tokenlardan en az birinin aktif görüş menzilinde,
   * duvarla veya kapalı iç mekânla engellenmeden görülüp görülmediğini kontrol eder.
   */
  function isPointVisibleToViewers(px, py, viewers = [], walls = [], interiors = [], gridSize = 50) {
    if (!Array.isArray(viewers) || viewers.length === 0) return false;
    const cell = Math.max(10, Number(gridSize) || 50);
    const revealedIds = getRevealedInteriorIds(interiors, viewers);

    // Hedef nokta açılmamış bir iç mekânın içindeyse dışarıdaki kimse göremez
    if (Array.isArray(interiors)) {
      for (let i = 0; i < interiors.length; i++) {
        const zone = interiors[i];
        if (!zone || revealedIds.has(zone.id)) continue;
        if (isPointInPolygon(px, py, zone.points)) {
          return false;
        }
      }
    }

    const effectiveWalls = getEffectiveWallsForViewer(walls, interiors, viewers);

    for (let i = 0; i < viewers.length; i++) {
      const v = viewers[i];
      if (!v) continue;
      const vx = Number(v.x) || 0;
      const vy = Number(v.y) || 0;
      const vr = clamp(v.visionRange ?? 6, 1, 60);
      const maxPx = vr * cell;
      const dist = Math.hypot(px - vx, py - vy);
      if (dist <= maxPx && hasClearSegment(vx, vy, px, py, effectiveWalls)) {
        return true;
      }
    }
    return false;
  }

  /**
   * Bir noktanın (px, py) duvar segmentine olan Öklid mesafesini ve izdüşümünü hesaplar.
   */
  function distancePointToSegment(px, py, seg) {
    if (!seg) return { distance: Infinity, projX: 0, projY: 0, t: 0 };
    const x1 = Number(seg.x1) || 0;
    const y1 = Number(seg.y1) || 0;
    const x2 = Number(seg.x2) || 0;
    const y2 = Number(seg.y2) || 0;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq < EPS) {
      return {
        distance: Math.hypot((Number(px) || 0) - x1, (Number(py) || 0) - y1),
        projX: x1,
        projY: y1,
        t: 0
      };
    }
    const t = clamp((((Number(px) || 0) - x1) * dx + ((Number(py) || 0) - y1) * dy) / lenSq, 0, 1);
    const projX = x1 + t * dx;
    const projY = y1 + t * dy;
    return {
      distance: Math.hypot((Number(px) || 0) - projX, (Number(py) || 0) - projY),
      projX,
      projY,
      t
    };
  }

  /**
   * Mevcut bir duvar segmentine akıllı kapı yerleştirir:
   * - Kısa duvar (<= 1.5 * gridSize): doğrudan kapıya dönüştürür.
   * - Uzun duvar (> 1.5 * gridSize): tıklanan nokta etrafında 1 karelik (doorWidthPx || gridSize)
   *   kapı açar, duvarı temizce [duvar] — [kapı] — [duvar] parçalarına böler, uçlara taşmayı clamp eder
   *   ve < 5px mikro artıkları oluşturmaz.
   */
  function insertDoorOnWallSegment(walls = [], targetWallId, clickPt = {}, {
    gridSize = 50,
    mapW = 2000,
    mapH = 1500,
    doorWidthPx = null
  } = {}) {
    if (!Array.isArray(walls) || !targetWallId) {
      return { changed: false, split: false, walls: Array.isArray(walls) ? walls : [], door: null, segments: [] };
    }
    const idx = walls.findIndex(w => w && String(w.id) === String(targetWallId));
    if (idx < 0) {
      return { changed: false, split: false, walls, door: null, segments: [] };
    }

    const w = Math.max(100, Number(mapW) || 2000);
    const h = Math.max(100, Number(mapH) || 1500);
    const seg = normalizeWallSegment(walls[idx], w, h);
    const dx = seg.x2 - seg.x1;
    const dy = seg.y2 - seg.y1;
    const len = Math.hypot(dx, dy);
    if (len < 2) {
      return { changed: false, split: false, walls, door: null, segments: [] };
    }

    const cell = Math.max(10, Number(gridSize) || 50);
    const doorLen = Math.max(10, Math.min(len, Number(doorWidthPx) || cell));
    const MIN_REMNANT = 5;

    // Kısa duvar -> doğrudan kapıya çevir
    if (len <= cell * 1.5) {
      const door = normalizeWallSegment({
        ...seg,
        isDoor: true,
        isOpen: false,
        isLocked: false
      }, w, h);
      const nextWalls = walls.slice();
      nextWalls[idx] = door;
      return { changed: true, split: false, walls: nextWalls, door, segments: [door] };
    }

    // Uzun duvar -> tıklanan nokta etrafında 1 karelik kapı segmentiyle böl (uç taşması & <5px artık korumalı)
    const ux = dx / len;
    const uy = dy / len;
    const proj = distancePointToSegment(Number(clickPt?.x ?? (seg.x1 + dx / 2)), Number(clickPt?.y ?? (seg.y1 + dy / 2)), seg);
    const dCenter = proj.t * len;

    let dStart = clamp(dCenter - doorLen / 2, 0, Math.max(0, len - doorLen));
    let dEnd = Math.min(len, dStart + doorLen);

    if (dStart < MIN_REMNANT) {
      dStart = 0;
      dEnd = Math.min(len, doorLen);
    }
    if (len - dEnd < MIN_REMNANT) {
      dEnd = len;
      dStart = Math.max(0, len - doorLen);
      if (dStart < MIN_REMNANT) dStart = 0;
    }

    const suffix = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const segments = [];

    if (dStart >= MIN_REMNANT) {
      segments.push(normalizeWallSegment({
        id: `${seg.id}_L_${suffix}`,
        x1: seg.x1,
        y1: seg.y1,
        x2: seg.x1 + ux * dStart,
        y2: seg.y1 + uy * dStart,
        isDoor: false,
        isOpen: false,
        isLocked: false,
        heightFt: seg.heightFt
      }, w, h));
    }

    const door = normalizeWallSegment({
      id: `door_${suffix}`,
      x1: seg.x1 + ux * dStart,
      y1: seg.y1 + uy * dStart,
      x2: seg.x1 + ux * dEnd,
      y2: seg.y1 + uy * dEnd,
      isDoor: true,
      isOpen: false,
      isLocked: false,
      heightFt: seg.heightFt
    }, w, h);
    segments.push(door);

    if (len - dEnd >= MIN_REMNANT) {
      segments.push(normalizeWallSegment({
        id: `${seg.id}_R_${suffix}`,
        x1: seg.x1 + ux * dEnd,
        y1: seg.y1 + uy * dEnd,
        x2: seg.x2,
        y2: seg.y2,
        isDoor: false,
        isOpen: false,
        isLocked: false,
        heightFt: seg.heightFt
      }, w, h));
    }

    const nextWalls = walls.slice();
    nextWalls.splice(idx, 1, ...segments);
    return { changed: true, split: segments.length > 1, walls: nextWalls, door, segments };
  }

  /**
   * Oyuncu istemcilerine gönderilen Fog/Duvar paketinde kapı kilidi bilgisini (`isLocked`) maskeler.
   */
  function sanitizeFogStateForRole(fogState, isDm = false) {
    if (!fogState || typeof fogState !== 'object') return fogState;
    if (isDm) return fogState;
    return {
      ...fogState,
      walls: Array.isArray(fogState.walls)
        ? fogState.walls.map(w => (w ? { ...w, isLocked: false } : w))
        : []
    };
  }

  return {
    normalizeWallSegment,
    normalizeInteriorZone,
    normalizeElevationZone,
    normalizeFogState,
    scaleFogGeometryToMap,
    segmentsIntersect,
    isPointInPolygon,
    getRevealedInteriorIds,
    getEffectiveWallsForViewer,
    hasClearSegment,
    analyzePhysicalPath,
    hasPhysicalClearPath,
    getElevationInfoAt,
    getGroundElevationAt,
    hasLineOfSight,
    hasLineOfEffect,
    computeVisibilityPolygon,
    isPointVisibleToViewers,
    distancePointToSegment,
    insertDoorOnWallSegment,
    sanitizeFogStateForRole
  };
}));
