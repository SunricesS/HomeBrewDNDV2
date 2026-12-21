/**
 * WebDND — BG3 Zemin Yüzeyleri (Surfaces) & Birleşik Hazard Motoru (UMD)
 * Sunucu (Node.js) ve İstemci (window.WebDndSurfaces) için tek kural kaynağı.
 *
 * Kapsam:
 * - 8 standart yüzey türü (fire, acid, ice, grease, web, spike_growth, water, custom)
 * - Eski objectType='terrain' Hazard Zone kayıtları ile %100 geriye dönük uyumluluk
 * - Poligon / Daire / Dikdörtgen geometri ve 3D irtifa (elevationFt + flying) izolasyonu
 * - Element tepkimeleri (grease/web+fire -> fire, ice+fire -> water, fire/acid+water -> water, water+cold -> ice, water+fire -> evaporate)
 * - Zincirleme döngü koruması (isTriggeredEffect) ve Zorlu Arazi birikmeme (maksimum 2x)
 * - Sağ tık inceleme verisi üretimi (harita üzerinde metin çizilmeden kullanılır)
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.WebDndSurfaces = api;
  }
}(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function (root) {
  'use strict';

  const SURFACE_TYPES = Object.freeze([
    'fire',
    'acid',
    'ice',
    'grease',
    'web',
    'spike_growth',
    'water',
    'custom'
  ]);

  const DIFFICULT_TERRAIN_MULTIPLIER_CAP = 2;

  const SURFACE_PRESETS = Object.freeze({
    fire: Object.freeze({
      surfaceType: 'fire',
      name: 'Ateş Yüzeyi',
      icon: '🔥',
      theme: 'fire',
      damageExpr: '1d4',
      perCellDamageExpr: '',
      damageType: 'fire',
      triggerMode: 'on_enter_and_turn_start',
      difficultTerrain: false,
      saveAbility: 'none',
      saveDc: 0,
      appliedCondition: 'burning',
      appliedConditionName: 'Yanıyor (Burning)',
      appliedConditionDuration: 2,
      defaultDurationRounds: 3,
      description: 'Temas edildiğinde ve tur başında 1d4 Ateş hasarı verir; Burning uygulayabilir. Su/Buz ile söner, Yağ ve Ağ yüzeylerini tutuşturur.',
      visual: Object.freeze({
        fillColor: 'rgba(239, 68, 68, 0.34)',
        strokeColor: 'rgba(249, 115, 22, 0.88)',
        patternId: 'bg3-surface-pat-fire'
      })
    }),
    acid: Object.freeze({
      surfaceType: 'acid',
      name: 'Asit Havuzu',
      icon: '🧪',
      theme: 'acid',
      damageExpr: '1d4',
      perCellDamageExpr: '',
      damageType: 'acid',
      triggerMode: 'on_enter_and_turn_start',
      difficultTerrain: false,
      saveAbility: 'none',
      saveDc: 0,
      appliedCondition: 'acid',
      appliedConditionName: 'Asit (Acid -2 AC)',
      appliedConditionDuration: 2,
      defaultDurationRounds: 3,
      description: 'Temas edildiğinde ve tur başında 1d4 Asit hasarı verir; Acid (-2 AC) durumu uygular. Su ile temizlenir.',
      visual: Object.freeze({
        fillColor: 'rgba(132, 204, 22, 0.34)',
        strokeColor: 'rgba(163, 230, 53, 0.88)',
        patternId: 'bg3-surface-pat-acid'
      })
    }),
    ice: Object.freeze({
      surfaceType: 'ice',
      name: 'Buz Yüzeyi',
      icon: '❄️',
      theme: 'ice',
      damageExpr: '',
      perCellDamageExpr: '',
      damageType: 'cold',
      triggerMode: 'on_enter_and_turn_start',
      difficultTerrain: true,
      saveAbility: 'DEX',
      saveDc: 12,
      appliedCondition: 'prone',
      appliedConditionName: 'Yere Serildi (Prone)',
      appliedConditionDuration: 1,
      defaultDurationRounds: 3,
      description: 'Zorlu Arazi (2x hareket). Üzerine girerken ve tur başında DEX kurtarma zarı; başarısızsa Prone. Ateşle eriyip Su Yüzeyine dönüşür.',
      visual: Object.freeze({
        fillColor: 'rgba(56, 189, 248, 0.30)',
        strokeColor: 'rgba(186, 230, 253, 0.88)',
        patternId: 'bg3-surface-pat-ice'
      })
    }),
    grease: Object.freeze({
      surfaceType: 'grease',
      name: 'Yağ Tabakası (Grease)',
      icon: '🛢️',
      theme: 'grease',
      damageExpr: '',
      perCellDamageExpr: '',
      damageType: 'none',
      triggerMode: 'on_enter_and_turn_start',
      difficultTerrain: true,
      saveAbility: 'DEX',
      saveDc: 12,
      appliedCondition: 'prone',
      appliedConditionName: 'Yere Serildi (Prone)',
      appliedConditionDuration: 1,
      defaultDurationRounds: 10,
      description: 'Zorlu Arazi (2x hareket). Girişte ve tur başında DEX kurtarma zarı; başarısızsa Prone. Ateş temas ederse patlayıp Ateş Yüzeyine dönüşür.',
      visual: Object.freeze({
        fillColor: 'rgba(161, 98, 7, 0.38)',
        strokeColor: 'rgba(217, 119, 6, 0.86)',
        patternId: 'bg3-surface-pat-grease'
      })
    }),
    web: Object.freeze({
      surfaceType: 'web',
      name: 'Örümcek Ağı (Web)',
      icon: '🕸️',
      theme: 'web',
      damageExpr: '',
      perCellDamageExpr: '',
      damageType: 'none',
      triggerMode: 'on_enter_and_turn_start',
      difficultTerrain: true,
      saveAbility: 'DEX',
      saveDc: 12,
      appliedCondition: 'restrained',
      appliedConditionName: 'Kısıtlandı (Restrained)',
      appliedConditionDuration: 2,
      defaultDurationRounds: 10,
      description: 'Zorlu Arazi (2x hareket). Girişte ve tur başında DEX kurtarma zarı; başarısızsa Restrained. Ateşle anında yanıp Ateş Yüzeyine dönüşür.',
      visual: Object.freeze({
        fillColor: 'rgba(226, 232, 240, 0.28)',
        strokeColor: 'rgba(248, 250, 252, 0.84)',
        patternId: 'bg3-surface-pat-web'
      })
    }),
    spike_growth: Object.freeze({
      surfaceType: 'spike_growth',
      name: 'Dikenli Alan (Spike Growth)',
      icon: '🌿',
      theme: 'nature',
      damageExpr: '2d4',
      perCellDamageExpr: '2d4',
      damageType: 'piercing',
      triggerMode: 'on_move_per_cell',
      difficultTerrain: true,
      saveAbility: 'none',
      saveDc: 0,
      appliedCondition: '',
      appliedConditionName: '',
      appliedConditionDuration: 0,
      defaultDurationRounds: 10,
      description: 'Zorlu Arazi (2x hareket). İçinde yürünen her 1 kare (5 ft) için 2d4 Delme (Piercing) hasarı verir. Üstünden zıplayanlar hasar almaz.',
      visual: Object.freeze({
        fillColor: 'rgba(21, 128, 61, 0.36)',
        strokeColor: 'rgba(74, 222, 128, 0.86)',
        patternId: 'bg3-surface-pat-spike'
      })
    }),
    water: Object.freeze({
      surfaceType: 'water',
      name: 'Su Yüzeyi',
      icon: '💧',
      theme: 'water',
      damageExpr: '',
      perCellDamageExpr: '',
      damageType: 'none',
      triggerMode: 'passive',
      difficultTerrain: false,
      saveAbility: 'none',
      saveDc: 0,
      appliedCondition: 'wet',
      appliedConditionName: 'Islak (Wet)',
      appliedConditionDuration: 2,
      defaultDurationRounds: 0,
      description: 'Temas edenlere Wet uygular (Ateş direnci; Yıldırım ve Soğuk hassasiyeti). Ateşi ve Asidi söndürür, Soğuk ile Buza dönüşür.',
      visual: Object.freeze({
        fillColor: 'rgba(14, 165, 233, 0.30)',
        strokeColor: 'rgba(56, 189, 248, 0.86)',
        patternId: 'bg3-surface-pat-water'
      })
    }),
    custom: Object.freeze({
      surfaceType: 'custom',
      name: 'Özel Hazard Alanı',
      icon: '⚠️',
      theme: 'custom',
      damageExpr: '1d6',
      perCellDamageExpr: '',
      damageType: 'fire',
      triggerMode: 'on_enter_and_turn_start',
      difficultTerrain: false,
      saveAbility: 'DEX',
      saveDc: 13,
      appliedCondition: '',
      appliedConditionName: '',
      appliedConditionDuration: 1,
      defaultDurationRounds: 0,
      description: 'DM tarafından özelleştirilmiş tehlike / zemin yüzeyi.',
      visual: Object.freeze({
        fillColor: 'rgba(168, 85, 247, 0.30)',
        strokeColor: 'rgba(216, 180, 254, 0.86)',
        patternId: 'bg3-surface-pat-custom'
      })
    })
  });

  function resolveSurfaceType(raw) {
    if (typeof raw === 'string') {
      const s = raw.toLowerCase().trim();
      if (SURFACE_PRESETS[s]) return s;
      if (s === 'lava' || s === 'burning' || s === 'flame') return 'fire';
      if (s === 'frost' || s === 'cold' || s === 'frozen') return 'ice';
      if (s === 'oil' || s === 'slippery') return 'grease';
      if (s === 'cobweb') return 'web';
      if (s === 'spikes' || s === 'thorn' || s === 'thorns') return 'spike_growth';
      return 'custom';
    }
    if (!raw || typeof raw !== 'object') return 'custom';
    const cfg = raw.objectConfig && typeof raw.objectConfig === 'object' ? raw.objectConfig : raw;
    const explicit = String(cfg.surfaceType || raw.surfaceType || '').toLowerCase().trim();
    if (SURFACE_PRESETS[explicit]) return explicit;

    const theme = String(cfg.theme || raw.theme || '').toLowerCase().trim();
    const triggerMode = String(cfg.triggerMode || '').toLowerCase().trim();
    const nameStr = String(cfg.name || raw.name || '').toLowerCase();

    if (theme === 'fire' || theme === 'lava') return 'fire';
    if (theme === 'acid') return 'acid';
    if (theme === 'ice' || theme === 'frost') return 'ice';
    if (theme === 'grease' || theme === 'oil') return 'grease';
    if (theme === 'web') return 'web';
    if (theme === 'water') return 'water';
    if (theme === 'spike_growth' || theme === 'spikes') return 'spike_growth';
    if (theme === 'nature') {
      if (triggerMode === 'on_move_per_cell' || /spike|diken/.test(nameStr)) {
        return 'spike_growth';
      }
      return 'custom';
    }
    if (/grease|yağ/.test(nameStr)) return 'grease';
    if (/web|örümcek ağı|\bağ\b/.test(nameStr)) return 'web';
    if (/spike|diken/.test(nameStr)) return 'spike_growth';
    if (/water|su\b/.test(nameStr)) return 'water';
    if (/ice|buz|sleet/.test(nameStr)) return 'ice';
    if (/acid|asit/.test(nameStr)) return 'acid';
    if (/fire|ateş|flame/.test(nameStr)) return 'fire';
    return 'custom';
  }

  function sanitizePoints(points) {
    if (!Array.isArray(points)) return [];
    const out = [];
    for (const pt of points) {
      if (!pt || typeof pt !== 'object') continue;
      const x = Number(pt.x);
      const y = Number(pt.y);
      if (Number.isFinite(x) && Number.isFinite(y)) {
        out.push({ x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 });
      }
    }
    return out;
  }

  function computeBoundsFromGeometry(points, raw) {
    if (points.length >= 3) {
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const p of points) {
        if (p.x < minX) minX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.x > maxX) maxX = p.x;
        if (p.y > maxY) maxY = p.y;
      }
      return {
        x: Math.round(minX),
        y: Math.round(minY),
        width: Math.max(20, Math.round(maxX - minX)),
        height: Math.max(20, Math.round(maxY - minY)),
        cx: Math.round((minX + maxX) / 2),
        cy: Math.round((minY + maxY) / 2)
      };
    }
    const radiusPx = Number(raw.radiusPx ?? raw.objectConfig?.radiusPx);
    if (Number.isFinite(radiusPx) && radiusPx > 0) {
      const cx = Number.isFinite(Number(raw.cx)) ? Number(raw.cx) : (Number(raw.x) || 0) + radiusPx;
      const cy = Number.isFinite(Number(raw.cy)) ? Number(raw.cy) : (Number(raw.y) || 0) + radiusPx;
      return {
        x: Math.round(cx - radiusPx),
        y: Math.round(cy - radiusPx),
        width: Math.round(radiusPx * 2),
        height: Math.round(radiusPx * 2),
        cx: Math.round(cx),
        cy: Math.round(cy)
      };
    }
    const x = Number.isFinite(Number(raw.x)) ? Number(raw.x) : 0;
    const y = Number.isFinite(Number(raw.y)) ? Number(raw.y) : 0;
    const width = Number.isFinite(Number(raw.width)) ? Math.max(10, Number(raw.width)) : (Number.isFinite(Number(raw.size)) ? Math.max(10, Number(raw.size)) : 100);
    const height = Number.isFinite(Number(raw.height)) ? Math.max(10, Number(raw.height)) : (Number.isFinite(Number(raw.size)) ? Math.max(10, Number(raw.size)) : 100);
    return {
      x: Math.round(x),
      y: Math.round(y),
      width: Math.round(width),
      height: Math.round(height),
      cx: Math.round(x + width / 2),
      cy: Math.round(y + height / 2)
    };
  }

  function normalizeSurfaceRecord(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const cfg = raw.objectConfig && typeof raw.objectConfig === 'object' ? raw.objectConfig : raw;
    const surfaceType = resolveSurfaceType(raw);
    const preset = SURFACE_PRESETS[surfaceType] || SURFACE_PRESETS.custom;

    const points = sanitizePoints(cfg.points || raw.points);
    const radiusPxRaw = Number(cfg.radiusPx ?? raw.radiusPx);
    const radiusPx = Number.isFinite(radiusPxRaw) && radiusPxRaw > 0 ? Math.round(radiusPxRaw) : 0;
    const shape = cfg.shape || raw.shape || (points.length >= 3 ? 'polygon' : (radiusPx > 0 ? 'circle' : 'rect'));
    const bounds = computeBoundsFromGeometry(points, {
      ...raw,
      radiusPx,
      cx: cfg.cx ?? raw.cx,
      cy: cfg.cy ?? raw.cy
    });

    const durationRaw = cfg.durationRounds ?? raw.durationRounds ?? cfg.duration ?? raw.duration;
    const durationRounds = Number.isFinite(Number(durationRaw)) ? Math.max(0, Math.round(Number(durationRaw))) : preset.defaultDurationRounds;

    const remRaw = cfg.remainingRounds ?? raw.remainingRounds ?? cfg.remainingDuration ?? raw.remainingDuration;
    const remainingRounds = Number.isFinite(Number(remRaw))
      ? Math.max(0, Math.round(Number(remRaw)))
      : durationRounds;

    const saveDcRaw = cfg.saveDc ?? raw.saveDc;
    const saveDc = Number.isFinite(Number(saveDcRaw)) ? Math.max(0, Math.round(Number(saveDcRaw))) : preset.saveDc;

    const elevRaw = cfg.elevationFt ?? raw.elevationFt ?? raw.altitude;
    const elevationFt = Number.isFinite(Number(elevRaw)) ? Math.round(Number(elevRaw)) : 0;

    const condDurRaw = cfg.appliedConditionDuration ?? raw.appliedConditionDuration;
    const appliedConditionDuration = Number.isFinite(Number(condDurRaw))
      ? Math.max(0, Math.round(Number(condDurRaw)))
      : preset.appliedConditionDuration;

    const hasExplicitDamage = cfg.damageExpr !== undefined || raw.damageExpr !== undefined;
    const damageExpr = hasExplicitDamage ? String(cfg.damageExpr ?? raw.damageExpr ?? '').trim() : preset.damageExpr;

    const hasExplicitPerCell = cfg.perCellDamageExpr !== undefined || raw.perCellDamageExpr !== undefined;
    const perCellDamageExpr = hasExplicitPerCell ? String(cfg.perCellDamageExpr ?? raw.perCellDamageExpr ?? '').trim() : preset.perCellDamageExpr;

    const hasExplicitCond = cfg.appliedCondition !== undefined || raw.appliedCondition !== undefined;
    const appliedCondition = hasExplicitCond ? String(cfg.appliedCondition ?? raw.appliedCondition ?? '').trim().toLowerCase() : preset.appliedCondition;

    const appliedConditionName = cfg.appliedConditionName !== undefined
      ? String(cfg.appliedConditionName || '')
      : (appliedCondition === preset.appliedCondition ? preset.appliedConditionName : (appliedCondition || ''));

    const difficultTerrain = typeof cfg.difficultTerrain === 'boolean'
      ? cfg.difficultTerrain
      : (typeof raw.difficultTerrain === 'boolean' ? raw.difficultTerrain : preset.difficultTerrain);

    const triggerMode = String(cfg.triggerMode || raw.triggerMode || preset.triggerMode || 'on_enter_and_turn_start');
    const damageType = String(cfg.damageType || raw.damageType || preset.damageType || 'none').toLowerCase();
    const saveAbilityRaw = cfg.saveAbility || cfg.save_ability || cfg.saveStat || cfg.save_stat
      || raw.saveAbility || raw.save_ability || raw.saveStat || raw.save_stat
      || preset.saveAbility || 'none';
    const saveAbility = String(saveAbilityRaw).trim();
    const theme = String(cfg.theme || raw.theme || preset.theme || 'custom').toLowerCase();
    const name = String(raw.name || cfg.name || preset.name).trim() || preset.name;
    const description = String(cfg.description || raw.description || preset.description).trim();

    const color = String(cfg.color || raw.color || preset.visual.fillColor);
    const strokeColor = String(cfg.strokeColor || raw.strokeColor || preset.visual.strokeColor);
    const patternId = String(cfg.patternId || preset.visual.patternId);

    const id = String(raw.id || cfg.id || `surface_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);

    return {
      id,
      surfaceType,
      name,
      icon: String(cfg.icon || raw.icon || preset.icon),
      theme,
      shape,
      points,
      radiusPx,
      x: bounds.x,
      y: bounds.y,
      width: bounds.width,
      height: bounds.height,
      cx: Number.isFinite(Number(cfg.cx ?? raw.cx)) ? Math.round(Number(cfg.cx ?? raw.cx)) : bounds.cx,
      cy: Number.isFinite(Number(cfg.cy ?? raw.cy)) ? Math.round(Number(cfg.cy ?? raw.cy)) : bounds.cy,
      elevationFt,
      damageExpr,
      perCellDamageExpr,
      damageType,
      triggerMode,
      difficultTerrain,
      saveAbility,
      saveDc,
      appliedCondition,
      appliedConditionName,
      appliedConditionDuration,
      durationRounds,
      remainingRounds,
      color,
      strokeColor,
      patternId,
      description,
      casterType: cfg.casterType || raw.casterType || null,
      casterId: cfg.casterId || raw.casterId || null,
      linkedConcentrationId: cfg.linkedConcentrationId || raw.linkedConcentrationId || null,
      sourceSpellId: cfg.sourceSpellId || raw.sourceSpellId || null,
      sourceSpellName: cfg.sourceSpellName || raw.sourceSpellName || null,
      dmOnly: Boolean(cfg.dmOnly ?? raw.dmOnly ?? false),
      createdAt: Number(raw.createdAt || cfg.createdAt || Date.now())
    };
  }

  function toTerrainMarkerRecord(surfaceInput, existingMarker = null) {
    const s = normalizeSurfaceRecord(surfaceInput);
    if (!s) return null;
    const base = existingMarker && typeof existingMarker === 'object' ? { ...existingMarker } : {};
    return {
      ...base,
      id: s.id,
      name: s.name,
      x: s.x,
      y: s.y,
      size: Math.max(s.width, s.height, s.radiusPx ? s.radiusPx * 2 : 50),
      width: s.width,
      height: s.height,
      altitude: s.elevationFt,
      layer: 'ground',
      locked: true,
      objectType: 'terrain',
      objectConfig: {
        surfaceType: s.surfaceType,
        name: s.name,
        icon: s.icon,
        theme: s.theme,
        shape: s.shape,
        points: s.points,
        radiusPx: s.radiusPx,
        cx: s.cx,
        cy: s.cy,
        elevationFt: s.elevationFt,
        damageExpr: s.damageExpr,
        perCellDamageExpr: s.perCellDamageExpr,
        damageType: s.damageType,
        triggerMode: s.triggerMode,
        difficultTerrain: s.difficultTerrain,
        saveAbility: s.saveAbility,
        saveDc: s.saveDc,
        appliedCondition: s.appliedCondition,
        appliedConditionName: s.appliedConditionName,
        appliedConditionDuration: s.appliedConditionDuration,
        durationRounds: s.durationRounds,
        remainingRounds: s.remainingRounds,
        color: s.color,
        strokeColor: s.strokeColor,
        patternId: s.patternId,
        description: s.description,
        casterType: s.casterType,
        casterId: s.casterId,
        linkedConcentrationId: s.linkedConcentrationId,
        sourceSpellId: s.sourceSpellId,
        sourceSpellName: s.sourceSpellName,
        dmOnly: s.dmOnly,
        createdAt: s.createdAt
      }
    };
  }

  function extractSurfacesFromMarkers(markers) {
    const out = [];
    const seen = new Set();
    const list = Array.isArray(markers)
      ? markers
      : (markers && typeof markers === 'object' ? Object.values(markers) : []);
    for (const m of list) {
      if (!m || m.objectType !== 'terrain') continue;
      const s = normalizeSurfaceRecord(m);
      if (!s || seen.has(s.id)) continue;
      seen.add(s.id);
      out.push(s);
    }
    return out;
  }

  function deduplicateSurfacesById(surfaces) {
    const map = new Map();
    const list = Array.isArray(surfaces)
      ? surfaces
      : (surfaces && typeof surfaces === 'object' ? Object.values(surfaces) : []);
    for (const item of list) {
      const norm = normalizeSurfaceRecord(item);
      if (!norm) continue;
      map.set(norm.id, norm);
    }
    return Array.from(map.values());
  }

  function isPointInPolygon(px, py, points) {
    if (!Array.isArray(points) || points.length < 3) return false;
    let inside = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const xi = Number(points[i].x), yi = Number(points[i].y);
      const xj = Number(points[j].x), yj = Number(points[j].y);
      const intersect = ((yi > py) !== (yj > py)) &&
        (px < ((xj - xi) * (py - yi)) / ((yj - yi) || 1e-9) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  function isPointInsideSurface2D(px, py, surface) {
    if (!surface || !Number.isFinite(px) || !Number.isFinite(py)) return false;
    const cfg = surface.objectConfig && typeof surface.objectConfig === 'object' ? surface.objectConfig : surface;
    const points = Array.isArray(cfg.points) ? cfg.points : (Array.isArray(surface.points) ? surface.points : []);
    if (points.length >= 3) {
      return isPointInPolygon(px, py, points);
    }
    const radiusPx = Number(cfg.radiusPx ?? surface.radiusPx);
    if (Number.isFinite(radiusPx) && radiusPx > 0) {
      const cx = Number.isFinite(Number(cfg.cx ?? surface.cx)) ? Number(cfg.cx ?? surface.cx) : (Number(surface.x) || 0) + radiusPx;
      const cy = Number.isFinite(Number(cfg.cy ?? surface.cy)) ? Number(cfg.cy ?? surface.cy) : (Number(surface.y) || 0) + radiusPx;
      return Math.hypot(px - cx, py - cy) <= radiusPx;
    }
    const x = Number(surface.x) || 0;
    const y = Number(surface.y) || 0;
    const w = Number(surface.width) || Number(surface.size) || 0;
    const h = Number(surface.height) || Number(surface.size) || 0;
    if (w <= 0 || h <= 0) return false;
    return px >= x && px <= x + w && py >= y && py <= y + h;
  }

  function isElevationMatchedForSurface(altitude, surface, options = {}) {
    if (options.isJumpingOver) return false;
    const tokenAlt = Number.isFinite(Number(altitude)) ? Number(altitude) : 0;
    const surfElev = Number.isFinite(Number(surface?.elevationFt ?? surface?.objectConfig?.elevationFt ?? surface?.altitude))
      ? Number(surface?.elevationFt ?? surface?.objectConfig?.elevationFt ?? surface?.altitude)
      : 0;
    const bandFt = Number.isFinite(Number(options.bandFt)) ? Number(options.bandFt) : 5;
    if (options.isFlying && tokenAlt > surfElev) return false;
    return Math.abs(tokenAlt - surfElev) < bandFt;
  }

  function isPointInsideSurface(px, py, surface, options = {}) {
    if (!isPointInsideSurface2D(px, py, surface)) return false;
    if (options.ignoreElevation) return true;
    return isElevationMatchedForSurface(options.altitude, surface, options);
  }

  function getTokenCenter(token) {
    if (!token || typeof token !== 'object') return { cx: 0, cy: 0 };
    if (Number.isFinite(Number(token.cx)) && Number.isFinite(Number(token.cy))) {
      return { cx: Number(token.cx), cy: Number(token.cy) };
    }
    const size = Math.max(10, Number(token.size) || 50);
    const x = Number(token.x) || 0;
    const y = Number(token.y) || 0;
    return { cx: x + size / 2, cy: y + size / 2 };
  }

  function isTokenAffectedBySurface(token, surface, options = {}) {
    if (!token || !surface) return false;
    if (options.isJumpingOver) return false;
    const { cx, cy } = getTokenCenter(token);
    const altitude = options.altitude !== undefined ? options.altitude : (token.altitude ?? 0);
    const isFlying = Boolean(options.isFlying ?? token.isFlying ?? token.flying);
    return isPointInsideSurface(cx, cy, surface, {
      ...options,
      altitude,
      isFlying
    });
  }

  function getSurfacesAtPoint(px, py, surfaces, options = {}) {
    const out = [];
    const list = Array.isArray(surfaces) ? surfaces : Object.values(surfaces || {});
    for (const raw of list) {
      if (!raw) continue;
      if (raw.objectType && raw.objectType !== 'terrain') continue;
      const norm = raw.surfaceType && raw.objectConfig === undefined ? raw : normalizeSurfaceRecord(raw);
      if (!norm) continue;
      if (isPointInsideSurface(px, py, norm, options)) {
        out.push(norm);
      }
    }
    return out;
  }

  /**
   * Element tepkimesi değerlendiricisi.
   * Önemli: options.isTriggeredEffect === true ise zincirleme sonsuz döngüyü önlemek için tepkime üretmez.
   */
  function evaluateSurfaceElementalReaction(surfaceInput, incomingTrigger, options = {}) {
    if (options && options.isTriggeredEffect) {
      return { reacted: false, reason: 'triggered_effect_guard' };
    }
    const surface = surfaceInput?.surfaceType && surfaceInput?.objectConfig === undefined
      ? surfaceInput
      : normalizeSurfaceRecord(surfaceInput);
    if (!surface) return { reacted: false, reason: 'invalid_surface' };

    const sType = resolveSurfaceType(surface);
    const incomingDmg = String(incomingTrigger?.damageType || '').toLowerCase().trim();
    const incomingSurf = String(incomingTrigger?.surfaceType || '').toLowerCase().trim();
    const isFire = incomingDmg === 'fire' || incomingSurf === 'fire';
    const isCold = incomingDmg === 'cold' || incomingSurf === 'ice';
    const isWater = incomingSurf === 'water' || Boolean(incomingTrigger?.extinguishWater);

    // 1. Grease / Web + Fire -> Ignition explosion + transforms to Fire (clears concentration)
    if ((sType === 'grease' || sType === 'web') && isFire) {
      const firePreset = SURFACE_PRESETS.fire;
      return {
        reacted: true,
        reactionType: sType === 'web' ? 'web_ignited' : 'grease_ignited',
        action: 'transform',
        previousSurfaceType: sType,
        newSurfaceType: 'fire',
        clearConcentration: true,
        durationRounds: firePreset.defaultDurationRounds,
        explosionDamageExpr: sType === 'grease' ? '2d4' : '1d4',
        explosionDamageType: 'fire',
        explosionSaveAbility: 'DEX',
        explosionSaveDc: 12,
        isTriggeredEffect: true,
        logMessage: sType === 'web'
          ? `🔥 **Örümcek Ağı Tutuştu!** ${surface.name} ateşle alev aldı ve **Ateş Yüzeyine** dönüştü!`
          : `💥 **Yağ Tabakası Tutuştu!** ${surface.name} alev alarak patladı ve **Ateş Yüzeyine** dönüştü!`
      };
    }

    // 2. Ice + Fire -> Melts to Water
    if (sType === 'ice' && isFire) {
      return {
        reacted: true,
        reactionType: 'ice_melted',
        action: 'transform',
        previousSurfaceType: 'ice',
        newSurfaceType: 'water',
        clearConcentration: true,
        durationRounds: SURFACE_PRESETS.water.defaultDurationRounds,
        explosionDamageExpr: '',
        explosionDamageType: 'none',
        explosionSaveAbility: 'none',
        explosionSaveDc: 0,
        isTriggeredEffect: true,
        logMessage: `💧 **Buz Eridi!** ${surface.name} ateş ısısıyla **Su Yüzeyine** dönüştü.`
      };
    }

    // 3. Fire / Acid + Water -> Extinguished / Washed into Water
    if ((sType === 'fire' || sType === 'acid') && isWater) {
      return {
        reacted: true,
        reactionType: sType === 'fire' ? 'fire_extinguished' : 'acid_washed',
        action: 'transform',
        previousSurfaceType: sType,
        newSurfaceType: 'water',
        clearConcentration: true,
        durationRounds: SURFACE_PRESETS.water.defaultDurationRounds,
        explosionDamageExpr: '',
        explosionDamageType: 'none',
        explosionSaveAbility: 'none',
        explosionSaveDc: 0,
        isTriggeredEffect: true,
        logMessage: sType === 'fire'
          ? `💨 **Ateş Söndürüldü!** Su teması ${surface.name} yüzeyini söndürüp **Su Yüzeyine** dönüştürdü.`
          : `💧 **Asit Seyreldi!** Su teması ${surface.name} havuzunu temizleyip **Su Yüzeyine** dönüştürdü.`
      };
    }

    // 4. Water + Cold -> Freezes to Ice
    if (sType === 'water' && isCold) {
      return {
        reacted: true,
        reactionType: 'water_frozen',
        action: 'transform',
        previousSurfaceType: 'water',
        newSurfaceType: 'ice',
        clearConcentration: true,
        durationRounds: SURFACE_PRESETS.ice.defaultDurationRounds,
        explosionDamageExpr: '',
        explosionDamageType: 'none',
        explosionSaveAbility: 'none',
        explosionSaveDc: 0,
        isTriggeredEffect: true,
        logMessage: `❄️ **Su Dondu!** Soğuk hasarı ${surface.name} yüzeyini kaygan **Buz Yüzeyine** dönüştürdü!`
      };
    }

    // 5. Water + Fire -> Evaporates
    if (sType === 'water' && isFire) {
      return {
        reacted: true,
        reactionType: 'water_evaporated',
        action: 'remove',
        previousSurfaceType: 'water',
        newSurfaceType: null,
        clearConcentration: true,
        durationRounds: 0,
        explosionDamageExpr: '',
        explosionDamageType: 'none',
        explosionSaveAbility: 'none',
        explosionSaveDc: 0,
        isTriggeredEffect: true,
        logMessage: `♨️ **Su Buharlaştı!** Yoğun ateş ${surface.name} su birikintisini buharlaştırdı.`
      };
    }

    return { reacted: false, reason: 'no_reaction' };
  }

  /**
   * Yürüme rotası üzerindeki Zorlu Arazi (max 2x — asla 4x birikmez!) ve Spike Growth karelerini hesaplar.
   */
  function computePathMovementWithSurfaces({
    fromX = 0,
    fromY = 0,
    toX = 0,
    toY = 0,
    tokenSize = 50,
    gridSize = 50,
    snapToGrid = false,
    surfaces = [],
    altitude = 0,
    isFlying = false,
    ignoreDifficultTerrain = false
  } = {}) {
    const gs = Math.max(10, Number(gridSize) || 50);
    const ts = Math.max(10, Number(tokenSize) || 50);
    const fx = Number(fromX) || 0;
    const fy = Number(fromY) || 0;
    const tx = Number(toX) || 0;
    const ty = Number(toY) || 0;
    const fromCx = fx + ts / 2;
    const fromCy = fy + ts / 2;
    const toCx = tx + ts / 2;
    const toCy = ty + ts / 2;
    const distPx = Math.hypot(toCx - fromCx, toCy - fromCy);

    const surfaceList = Array.isArray(surfaces)
      ? surfaces.map(s => (s?.surfaceType && s?.objectConfig === undefined ? s : normalizeSurfaceRecord(s))).filter(Boolean)
      : extractSurfacesFromMarkers(surfaces);

    const touchedMap = new Map();
    const spikeCellCounts = new Map();
    const spikePxCounts = new Map();

    let baseCells = 0;
    let baseFeet = 0;
    let effectiveFeet = 0;
    let difficultSteps = 0;
    let totalSteps = 0;

    if (snapToGrid) {
      const col1 = Math.floor(fromCx / gs);
      const row1 = Math.floor(fromCy / gs);
      const col2 = Math.floor(toCx / gs);
      const row2 = Math.floor(toCy / gs);
      baseCells = Math.max(Math.abs(col2 - col1), Math.abs(row2 - row1));
      baseFeet = baseCells * 5;
      totalSteps = baseCells;

      let prevCol = col1;
      let prevRow = row1;
      for (let k = 1; k <= baseCells; k++) {
        const t = k / baseCells;
        const c = Math.round(col1 + (col2 - col1) * t);
        const r = Math.round(row1 + (row2 - row1) * t);
        const stepX = c * gs + gs / 2;
        const stepY = r * gs + gs / 2;
        if (c === prevCol && r === prevRow && k < baseCells) {
          // still evaluate target interpolated center
        }
        prevCol = c;
        prevRow = r;

        const hits = getSurfacesAtPoint(stepX, stepY, surfaceList, { altitude, isFlying });
        let stepHasDifficult = false;
        for (const s of hits) {
          touchedMap.set(s.id, s);
          if (s.difficultTerrain) stepHasDifficult = true;
          if (s.triggerMode === 'on_move_per_cell') {
            spikeCellCounts.set(s.id, (spikeCellCounts.get(s.id) || 0) + 1);
          }
        }
        if (stepHasDifficult) difficultSteps++;
        const stepMult = (!ignoreDifficultTerrain && stepHasDifficult) ? DIFFICULT_TERRAIN_MULTIPLIER_CAP : 1;
        effectiveFeet += 5 * stepMult;
      }
    } else if (distPx >= 3) {
      const rawCells = distPx / gs;
      baseCells = Math.round(rawCells * 10) / 10;
      baseFeet = Math.round(rawCells * 5);
      const segments = Math.max(4, Math.ceil(distPx / (gs * 0.25)));
      totalSteps = segments;
      const segPx = distPx / segments;
      const segFeet = (segPx / gs) * 5;
      let accumFeet = 0;

      for (let i = 1; i <= segments; i++) {
        const t = (i - 0.5) / segments;
        const px = fromCx + (toCx - fromCx) * t;
        const py = fromCy + (toCy - fromCy) * t;
        const hits = getSurfacesAtPoint(px, py, surfaceList, { altitude, isFlying });
        let stepHasDifficult = false;
        for (const s of hits) {
          touchedMap.set(s.id, s);
          if (s.difficultTerrain) stepHasDifficult = true;
          if (s.triggerMode === 'on_move_per_cell') {
            spikePxCounts.set(s.id, (spikePxCounts.get(s.id) || 0) + segPx);
          }
        }
        if (stepHasDifficult) difficultSteps++;
        const stepMult = (!ignoreDifficultTerrain && stepHasDifficult) ? DIFFICULT_TERRAIN_MULTIPLIER_CAP : 1;
        accumFeet += segFeet * stepMult;
      }
      effectiveFeet = Math.round(accumFeet);
      for (const [sid, pxInSpike] of spikePxCounts.entries()) {
        const cellsMoved = pxInSpike >= gs * 0.45 ? Math.max(1, Math.round(pxInSpike / gs)) : 0;
        if (cellsMoved > 0) spikeCellCounts.set(sid, cellsMoved);
      }
    }

    const destinationSurfaces = getSurfacesAtPoint(toCx, toCy, surfaceList, { altitude, isFlying });
    for (const s of destinationSurfaces) {
      touchedMap.set(s.id, s);
    }

    const spikeTriggers = [];
    for (const [sid, cellsMoved] of spikeCellCounts.entries()) {
      const s = touchedMap.get(sid);
      if (s && cellsMoved > 0) {
        spikeTriggers.push({ surface: s, cellsMoved });
      }
    }

    const hasDifficultTerrain = !ignoreDifficultTerrain && difficultSteps > 0;
    const difficultFeet = Math.max(0, effectiveFeet - baseFeet);

    return {
      baseCells,
      baseFeet,
      effectiveFeet,
      difficultFeet,
      hasDifficultTerrain,
      maxMultiplierApplied: hasDifficultTerrain ? DIFFICULT_TERRAIN_MULTIPLIER_CAP : 1,
      difficultSteps,
      totalSteps,
      touchedSurfaces: Array.from(touchedMap.values()),
      destinationSurfaces,
      spikeTriggers
    };
  }

  function formatSurfaceInspectInfo(surfaceInput) {
    const s = surfaceInput?.surfaceType && surfaceInput?.objectConfig === undefined
      ? surfaceInput
      : normalizeSurfaceRecord(surfaceInput);
    if (!s) return null;

    const tags = [];
    if (s.difficultTerrain) tags.push('Zorlu Arazi (2x Hareket)');
    if (s.damageExpr) {
      const perCell = s.triggerMode === 'on_move_per_cell' ? ' / kare' : '';
      tags.push(`${s.damageExpr}${perCell} ${String(s.damageType || '').toUpperCase()}`.trim());
    }
    if (s.saveAbility && s.saveAbility !== 'none' && s.saveDc > 0) {
      tags.push(`DC ${s.saveDc} ${s.saveAbility.toUpperCase()} Save`);
    }
    if (s.appliedCondition) {
      tags.push(`Durum: ${s.appliedConditionName || s.appliedCondition}`);
    }
    if (s.elevationFt !== 0) {
      tags.push(`İrtifa: ${s.elevationFt} ft`);
    }
    const durationText = s.durationRounds > 0
      ? `${s.remainingRounds} / ${s.durationRounds} Tur`
      : 'Kalıcı';

    return {
      id: s.id,
      surfaceType: s.surfaceType,
      title: `${s.icon} ${s.name}`,
      icon: s.icon,
      name: s.name,
      durationText,
      tags,
      description: s.description
    };
  }

  return {
    SURFACE_TYPES,
    SURFACE_PRESETS,
    DIFFICULT_TERRAIN_MULTIPLIER_CAP,
    resolveSurfaceType,
    normalizeSurfaceRecord,
    toTerrainMarkerRecord,
    extractSurfacesFromMarkers,
    deduplicateSurfacesById,
    isPointInPolygon,
    isPointInsideSurface2D,
    isElevationMatchedForSurface,
    isPointInsideSurface,
    isTokenAffectedBySurface,
    getSurfacesAtPoint,
    evaluateSurfaceElementalReaction,
    computePathMovementWithSurfaces,
    formatSurfaceInspectInfo
  };
}));
