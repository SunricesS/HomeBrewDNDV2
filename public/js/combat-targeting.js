// ============================================================
// WebDND — Combat Modu İçin BG3 Tarzı İnteraktif Hedefleme Sistemi
// Desteklenen Modlar: 'single' | 'multi' | 'aoe' (circle/cone/line/square)
// ============================================================

(function () {
  'use strict';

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

  function clampNumber(val, min, max) {
    const n = Number(val);
    if (Number.isNaN(n)) return min;
    return Math.max(min, Math.min(max, n));
  }

  function normalizeAoeShape(rawShape) {
    const s = String(rawShape || '').toLowerCase().trim();
    if (s === 'circle' || s === 'sphere' || s === 'radius') return 'circle';
    if (s === 'cone') return 'cone';
    if (s === 'line' || s === 'wall') return 'line';
    if (s === 'square' || s === 'cube' || s === 'box') return 'square';
    return '';
  }

  function formatDiceFormula(dice, bonus = 0) {
    const order = ['d4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd100'];
    const keys = Object.keys(dice || {}).filter(k => Number(dice[k]) > 0);
    keys.sort((a, b) => {
      const ia = order.indexOf(a);
      const ib = order.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b);
    });
    const parts = keys.map(k => `${dice[k]}${k}`);
    const b = parseInt(bonus, 10) || 0;
    if (b > 0) parts.push(parts.length ? `+${b}` : `${b}`);
    else if (b < 0) parts.push(`${b}`);
    return parts.join('');
  }

  function parseDiceFormula(input) {
    const dice = {};
    let bonus = 0;
    if (input && typeof input === 'object') {
      const rawDice = input.dice && typeof input.dice === 'object' ? input.dice : input;
      Object.entries(rawDice).forEach(([k, v]) => {
        if (/^d\d+$/i.test(k)) {
          const cnt = Math.max(0, parseInt(v, 10) || 0);
          if (cnt > 0) dice[k.toLowerCase()] = cnt;
        }
      });
      bonus = parseInt(input.bonus, 10) || 0;
    } else {
      const raw = String(input || '').trim();
      if (raw) {
        const tokens = raw.replace(/\s+/g, '').match(/[+-]?[^+-]+/g) || [];
        tokens.forEach(tok => {
          const m = tok.match(/^([+-]?)(\d*)d(\d+)$/i);
          if (m) {
            const sign = m[1] === '-' ? -1 : 1;
            const cnt = m[2] === '' ? 1 : parseInt(m[2], 10);
            const dk = `d${m[3]}`;
            const next = (dice[dk] || 0) + sign * (Number.isFinite(cnt) ? cnt : 0);
            if (next > 0) dice[dk] = next;
            else delete dice[dk];
          } else if (/^[+-]?\d+$/.test(tok)) {
            bonus += parseInt(tok, 10) || 0;
          }
        });
      }
    }
    return { dice, bonus, normalized: formatDiceFormula(dice, bonus) };
  }

  function sumPoolDiceAndBonus(pool) {
    const dice = {};
    let bonus = 0;
    if (!pool || typeof pool !== 'object') return { dice, bonus };
    if (pool.dice && typeof pool.dice === 'object') {
      Object.entries(pool.dice).forEach(([k, v]) => {
        const n = parseInt(v, 10) || 0;
        if (n > 0) dice[k] = (dice[k] || 0) + n;
      });
    }
    bonus += parseInt(pool.bonus, 10) || 0;
    return { dice, bonus };
  }

  function combinePools(dicePools) {
    const dice = {};
    let bonus = 0;
    ['phys', 'elem1', 'elem2'].forEach(key => {
      const sub = sumPoolDiceAndBonus(dicePools?.[key]);
      Object.entries(sub.dice).forEach(([dk, dv]) => {
        dice[dk] = (dice[dk] || 0) + dv;
      });
      bonus += sub.bonus;
    });
    return { dice, bonus };
  }

  function isPackedMultiProjectileSpell(preset) {
    const id = String(preset?.id || '').toLowerCase();
    return id === 'bg3_magic_missile' || id === 'bg3_scorching_ray';
  }

  function normalizeUpcast(preset = {}) {
    const p = preset || {};
    const cfg = p.dice_pools?._spellSlotConfig || p.dicePools?._spellSlotConfig || {};
    const baseSpellLevel = clampNumber(p.baseSpellLevel ?? cfg.baseSpellLevel ?? p.spellLevel ?? 0, 0, 9);
    const hasSlotScaling = Boolean(p.slotScaling && typeof p.slotScaling === 'object' && Object.keys(p.slotScaling).length > 0);
    const explicitIsSpell = typeof p.isSpell === 'boolean' ? p.isSpell : (typeof cfg.isSpell === 'boolean' ? cfg.isSpell : null);
    const isSpell = explicitIsSpell !== null
      ? explicitIsSpell
      : Boolean(p.attackType === 'spell' || baseSpellLevel > 0 || p.consumesSpellSlot || hasSlotScaling);
    const consumesSpellSlot = Boolean(!p.isItemAbility && isSpell && baseSpellLevel >= 1 && p.consumesSpellSlot !== false);

    const rawUpcast = p.upcastScaling || cfg.upcastScaling || {};
    let extraDamageDicePerLevel = '';
    if (rawUpcast.extraDamageDicePerLevel) {
      const trimmed = String(rawUpcast.extraDamageDicePerLevel).trim();
      const parsed = parseDiceFormula(trimmed);
      extraDamageDicePerLevel = parsed.normalized || trimmed;
    }
    let extraTargetsPerLevel = clampNumber(rawUpcast.extraTargetsPerLevel ?? 0, 0, 20);
    const customNote = String(rawUpcast.customNote || '').trim();

    const isPacked = isPackedMultiProjectileSpell(p);
    if (isPacked && rawUpcast.extraTargetsPerLevel === undefined) {
      extraTargetsPerLevel = 1;
    }

    if (!extraDamageDicePerLevel && !isPacked && hasSlotScaling && baseSpellLevel >= 1) {
      const nextCfg = p.slotScaling[String(baseSpellLevel + 1)];
      if (nextCfg) {
        const isHeal = p.actionNature === 'heal';
        const baseSum = isHeal ? sumPoolDiceAndBonus(p.healPool) : combinePools(p.dicePools);
        const nextSum = isHeal ? sumPoolDiceAndBonus(nextCfg.healPool) : combinePools(nextCfg.dicePools);
        const diffDice = {};
        Object.entries(nextSum.dice).forEach(([dk, nv]) => {
          const diff = nv - (baseSum.dice[dk] || 0);
          if (diff > 0) diffDice[dk] = diff;
        });
        const diffBonus = nextSum.bonus - baseSum.bonus;
        const inferred = formatDiceFormula(diffDice, diffBonus > 0 ? diffBonus : 0);
        if (inferred) extraDamageDicePerLevel = inferred;
      }
    }

    return {
      isSpell,
      baseSpellLevel,
      consumesSpellSlot,
      upcastScaling: { extraDamageDicePerLevel, extraTargetsPerLevel, customNote }
    };
  }

  function addDiceDeltaToPool(pool, parsedDelta, multiplier) {
    if (!pool || multiplier <= 0 || !parsedDelta) return;
    if (!pool.dice || typeof pool.dice !== 'object') pool.dice = {};
    Object.entries(parsedDelta.dice || {}).forEach(([dk, dv]) => {
      pool.dice[dk] = (parseInt(pool.dice[dk], 10) || 0) + dv * multiplier;
    });
    pool.bonus = (parseInt(pool.bonus, 10) || 0) + (parsedDelta.bonus || 0) * multiplier;
  }

  function computeUpcastEffectivePreset(preset, chosenSpellLevel = null) {
    const p = JSON.parse(JSON.stringify(preset || {}));
    const targeting = normalizeTargeting(p);
    const upcast = normalizeUpcast(p);
    const baseLvl = upcast.baseSpellLevel;
    const parsedChoice = (chosenSpellLevel !== null && chosenSpellLevel !== undefined && chosenSpellLevel !== '')
      ? parseInt(chosenSpellLevel, 10)
      : baseLvl;
    const effectiveLevel = upcast.consumesSpellSlot
      ? clampNumber(Number.isFinite(parsedChoice) ? parsedChoice : baseLvl, baseLvl, 9)
      : baseLvl;
    const extraLevels = Math.max(0, effectiveLevel - baseLvl);

    const isPacked = isPackedMultiProjectileSpell(p);
    const baseAttackCount = Math.max(1, parseInt(targeting.maxTargets || p.attackCount || 1, 10) || 1);
    const effectiveMaxTargets = targeting.targetType === 'multi'
      ? Math.max(1, baseAttackCount + extraLevels * (upcast.upcastScaling.extraTargetsPerLevel || 0))
      : targeting.maxTargets;

    if (!p.dicePools || typeof p.dicePools !== 'object') {
      p.dicePools = { phys: {}, elem1: {}, elem2: {} };
    }

    if (isPacked && targeting.targetType === 'multi' && baseAttackCount > 1 && p.dicePools.phys) {
      const phys = p.dicePools.phys;
      const perShotDice = {};
      if (phys.dice && typeof phys.dice === 'object') {
        Object.entries(phys.dice).forEach(([dk, dv]) => {
          const c = parseInt(dv, 10) || 0;
          if (c > 0) {
            perShotDice[dk] = c >= baseAttackCount && c % baseAttackCount === 0
              ? c / baseAttackCount
              : Math.max(1, Math.round(c / baseAttackCount));
          }
        });
      }
      const rawBonus = parseInt(phys.bonus, 10) || 0;
      const perShotBonus = rawBonus > 0 && rawBonus >= baseAttackCount && rawBonus % baseAttackCount === 0
        ? rawBonus / baseAttackCount
        : rawBonus;
      p.dicePools.phys = { ...phys, dice: perShotDice, bonus: perShotBonus };
    }

    if (extraLevels > 0) {
      const deltaFormula = upcast.upcastScaling.extraDamageDicePerLevel;
      const parsedDelta = deltaFormula ? parseDiceFormula(deltaFormula) : null;
      const hasDelta = Boolean(parsedDelta && (Object.keys(parsedDelta.dice).length > 0 || parsedDelta.bonus !== 0));
      if (hasDelta) {
        if (p.actionNature === 'heal' && p.healPool) {
          addDiceDeltaToPool(p.healPool, parsedDelta, extraLevels);
        } else {
          const pk = (p.dicePools.phys && Object.keys(p.dicePools.phys.dice || {}).length > 0)
            ? 'phys'
            : ((p.dicePools.elem1 && Object.keys(p.dicePools.elem1.dice || {}).length > 0)
              ? 'elem1'
              : ((p.dicePools.elem2 && Object.keys(p.dicePools.elem2.dice || {}).length > 0) ? 'elem2' : 'phys'));
          if (!p.dicePools[pk] || typeof p.dicePools[pk] !== 'object') {
            p.dicePools[pk] = { dice: {}, bonus: 0, damageType: p.physicalDamageType || 'force' };
          }
          addDiceDeltaToPool(p.dicePools[pk], parsedDelta, extraLevels);
        }
      } else if (!isPacked && p.slotScaling?.[String(effectiveLevel)]) {
        const lvlCfg = p.slotScaling[String(effectiveLevel)];
        if (lvlCfg.dicePools) p.dicePools = JSON.parse(JSON.stringify(lvlCfg.dicePools));
        if (lvlCfg.healPool) p.healPool = JSON.parse(JSON.stringify(lvlCfg.healPool));
      }
    }

    p.isSpell = upcast.isSpell;
    p.baseSpellLevel = upcast.baseSpellLevel;
    p.consumesSpellSlot = upcast.consumesSpellSlot;
    p.upcastScaling = upcast.upcastScaling;
    p.chosenSpellLevel = effectiveLevel;
    p.upcastExtraLevels = extraLevels;
    p.maxTargets = effectiveMaxTargets;
    p.targetType = targeting.targetType;
    p.allowDuplicateTargets = targeting.allowDuplicateTargets;
    p.aoeShape = targeting.aoeShape;
    p.aoeRadius = targeting.aoeRadius;
    p.isAoe = targeting.isAoe;

    if (p.actionNature === 'heal') {
      const h = sumPoolDiceAndBonus(p.healPool);
      p.scaledSummaryText = formatDiceFormula(h.dice, h.bonus);
    } else {
      const d = combinePools(p.dicePools);
      const singleShot = formatDiceFormula(d.dice, d.bonus);
      p.scaledSummaryText = targeting.targetType === 'multi'
        ? (singleShot ? `${effectiveMaxTargets}x (${singleShot})` : `${effectiveMaxTargets}`)
        : singleShot;
    }
    return p;
  }

  /**
   * Preset nesnesinin targeting alanlarını geriye dönük uyumlu şekilde normalize eder.
   */
  function normalizeTargeting(preset = {}) {
    const src = (preset && typeof preset === 'object') ? preset : {};
    const tMeta = src.dicePools?._targeting || src.dice_pools?._targeting || {};
    const aMeta = src.dicePools?._aoe || src.dice_pools?._aoe || {};
    const gMeta = src.dicePools?._meta || src.dice_pools?._meta || {};

    const rawTargetType = src.targetType || tMeta.targetType;
    const rawShape = src.aoeShape || tMeta.aoeShape || aMeta.shape || gMeta.aoeShape;
    const mappedShape = normalizeAoeShape(rawShape);
    const isLegacyAoe = Boolean(src.isAoe || aMeta.isAoe || src.deliveryType === 'ranged_aoe' || mappedShape);
    const rawAttackCount = parseInt(src.attackCount, 10) || 1;
    const rawMaxTargets = parseInt(src.maxTargets ?? tMeta.maxTargets, 10);

    let targetType = rawTargetType;
    if (!['single', 'multi', 'aoe'].includes(targetType)) {
      if (isLegacyAoe) {
        targetType = 'aoe';
      } else if ((!isNaN(rawMaxTargets) && rawMaxTargets > 1) || (!isLegacyAoe && rawAttackCount > 1)) {
        targetType = 'multi';
      } else {
        targetType = 'single';
      }
    }

    const maxTargets = targetType === 'multi'
      ? clampNumber(!isNaN(rawMaxTargets) && rawMaxTargets >= 1 ? rawMaxTargets : Math.max(2, rawAttackCount || 3), 1, 20)
      : 1;

    const rawAllowDup = src.allowDuplicateTargets ?? tMeta.allowDuplicateTargets;
    const allowDuplicateTargets = rawAllowDup !== undefined ? Boolean(rawAllowDup) : true;
    const aoeShape = mappedShape || 'circle';
    const parsedRadius = parseFloat(src.aoeRadius ?? tMeta.aoeRadius ?? aMeta.radius);
    const aoeRadius = !isNaN(parsedRadius) && parsedRadius >= 0.5 ? clampNumber(parsedRadius, 0.5, 500) : 2;

    return {
      targetType,
      maxTargets,
      allowDuplicateTargets,
      aoeShape,
      aoeRadius,
      isAoe: targetType === 'aoe'
    };
  }

  function getGridCellSize() {
    if (window.__webdnd_grid && typeof window.__webdnd_grid.getSettings === 'function') {
      return Math.max(10, Number(window.__webdnd_grid.getSettings().size) || 50);
    }
    return 50;
  }

  function resolveRadiusPx(aoeRadius, cellSize) {
    const val = Math.max(0.5, Number(aoeRadius) || 2);
    // <= 25 grid karesi / metre kabul edilir, > 25 doğrudan piksel
    return val <= 25 ? Math.round(val * cellSize) : Math.round(val);
  }

  function distToSegment(px, py, x1, y1, x2, y2) {
    const l2 = (x2 - x1) ** 2 + (y2 - y1) ** 2;
    if (l2 === 0) return Math.hypot(px - x1, py - y1);
    let u = ((px - x1) * (x2 - x1) + (py - y1) * (y2 - y1)) / l2;
    u = Math.max(0, Math.min(1, u));
    return Math.hypot(px - (x1 + u * (x2 - x1)), py - (y1 + u * (y2 - y1)));
  }

  function normalizeAngleDiff(a, b) {
    let diff = a - b;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return Math.abs(diff);
  }

  // ============================================================
  // MODÜLER AOE GEOMETRİ MOTORU (circle | square | cone | line)
  // ============================================================
  const AoeShapeGeometry = {
    computeShapeParams(shape, cursor, origin, radiusPx, cellSize) {
      const s = ['circle', 'cone', 'line', 'square'].includes(shape) ? shape : 'circle';
      if (s === 'square') {
        return { shape: 'square', cx: cursor.x, cy: cursor.y, halfSize: radiusPx, radiusPx };
      }
      if (s === 'cone') {
        const orig = origin || { x: cursor.x - cellSize * 2, y: cursor.y };
        const angle = Math.atan2(cursor.y - orig.y, cursor.x - orig.x);
        const length = Math.max(cellSize * 1.5, radiusPx);
        return {
          shape: 'cone',
          ox: orig.x,
          oy: orig.y,
          cx: cursor.x,
          cy: cursor.y,
          angle,
          halfAngle: Math.PI / 6, // 60° BG3 konisi
          length,
          radiusPx: length
        };
      }
      if (s === 'line') {
        const orig = origin || { x: cursor.x - cellSize * 2, y: cursor.y };
        const angle = Math.atan2(cursor.y - orig.y, cursor.x - orig.x);
        const length = Math.max(cellSize * 2, radiusPx);
        const endX = orig.x + Math.cos(angle) * length;
        const endY = orig.y + Math.sin(angle) * length;
        const halfWidth = Math.max(20, cellSize * 0.55);
        return {
          shape: 'line',
          ox: orig.x,
          oy: orig.y,
          endX,
          endY,
          cx: (orig.x + endX) / 2,
          cy: (orig.y + endY) / 2,
          angle,
          length,
          halfWidth,
          radiusPx: length
        };
      }
      return { shape: 'circle', cx: cursor.x, cy: cursor.y, r: radiusPx, radiusPx };
    },

    isTokenInside(tokenCenter, tokenRadius, params) {
      if (!params) return false;
      const tr = tokenRadius || 25;
      if (params.shape === 'square') {
        return Math.abs(tokenCenter.x - params.cx) <= (params.halfSize + tr * 0.65) &&
               Math.abs(tokenCenter.y - params.cy) <= (params.halfSize + tr * 0.65);
      }
      if (params.shape === 'cone') {
        const dx = tokenCenter.x - params.ox;
        const dy = tokenCenter.y - params.oy;
        const dist = Math.hypot(dx, dy);
        if (dist <= tr * 0.7) return true;
        if (dist > params.length + tr * 0.65) return false;
        const angleToToken = Math.atan2(dy, dx);
        const diff = normalizeAngleDiff(angleToToken, params.angle);
        if (diff <= params.halfAngle) return true;
        // Koni kenarına çok yakın tokenların kesismesini dahil et
        const edgeAng1 = params.angle - params.halfAngle;
        const edgeAng2 = params.angle + params.halfAngle;
        const p1 = { x: params.ox + Math.cos(edgeAng1) * params.length, y: params.oy + Math.sin(edgeAng1) * params.length };
        const p2 = { x: params.ox + Math.cos(edgeAng2) * params.length, y: params.oy + Math.sin(edgeAng2) * params.length };
        return Math.min(
          distToSegment(tokenCenter.x, tokenCenter.y, params.ox, params.oy, p1.x, p1.y),
          distToSegment(tokenCenter.x, tokenCenter.y, params.ox, params.oy, p2.x, p2.y)
        ) <= tr * 0.6;
      }
      if (params.shape === 'line') {
        const dist = distToSegment(tokenCenter.x, tokenCenter.y, params.ox, params.oy, params.endX, params.endY);
        return dist <= (params.halfWidth + tr * 0.65);
      }
      // circle
      return Math.hypot(tokenCenter.x - params.cx, tokenCenter.y - params.cy) <= (params.r + tr * 0.75);
    },

    renderSvgContent(params) {
      if (!params) return '';
      if (params.shape === 'square') {
        const x = params.cx - params.halfSize;
        const y = params.cy - params.halfSize;
        const size = params.halfSize * 2;
        return `
          <rect class="bg3-aoe-shape-fill" x="${x}" y="${y}" width="${size}" height="${size}" rx="4" />
          <rect class="bg3-aoe-shape-stroke" x="${x}" y="${y}" width="${size}" height="${size}" rx="4" />
          <circle class="bg3-aoe-center-dot" cx="${params.cx}" cy="${params.cy}" r="4.5" />
        `;
      }
      if (params.shape === 'cone') {
        const a1 = params.angle - params.halfAngle;
        const a2 = params.angle + params.halfAngle;
        const x1 = params.ox + Math.cos(a1) * params.length;
        const y1 = params.oy + Math.sin(a1) * params.length;
        const x2 = params.ox + Math.cos(a2) * params.length;
        const y2 = params.oy + Math.sin(a2) * params.length;
        const d = `M ${params.ox} ${params.oy} L ${x1} ${y1} A ${params.length} ${params.length} 0 0 1 ${x2} ${y2} Z`;
        return `
          <path class="bg3-aoe-shape-fill" d="${d}" />
          <path class="bg3-aoe-shape-stroke" d="${d}" />
          <circle class="bg3-aoe-center-dot" cx="${params.ox}" cy="${params.oy}" r="5" />
        `;
      }
      if (params.shape === 'line') {
        const nx = -Math.sin(params.angle) * params.halfWidth;
        const ny = Math.cos(params.angle) * params.halfWidth;
        const p1 = `${params.ox + nx},${params.oy + ny}`;
        const p2 = `${params.endX + nx},${params.endY + ny}`;
        const p3 = `${params.endX - nx},${params.endY - ny}`;
        const p4 = `${params.ox - nx},${params.oy - ny}`;
        return `
          <polygon class="bg3-aoe-shape-fill" points="${p1} ${p2} ${p3} ${p4}" />
          <polygon class="bg3-aoe-shape-stroke" points="${p1} ${p2} ${p3} ${p4}" />
          <line class="bg3-aoe-radius-guide" x1="${params.ox}" y1="${params.oy}" x2="${params.endX}" y2="${params.endY}" />
          <circle class="bg3-aoe-center-dot" cx="${params.ox}" cy="${params.oy}" r="5" />
        `;
      }
      // circle
      return `
        <circle class="bg3-aoe-shape-fill" cx="${params.cx}" cy="${params.cy}" r="${params.r}" />
        <circle class="bg3-aoe-shape-stroke" cx="${params.cx}" cy="${params.cy}" r="${params.r}" />
        <circle class="bg3-aoe-center-dot" cx="${params.cx}" cy="${params.cy}" r="4.5" />
      `;
    }
  };

  // ============================================================
  // STATE & DOM REFERANSLARI
  // ============================================================
  let activeSession = null;

  function getMapContainer() {
    return document.getElementById('game-map');
  }

  function getMapContent() {
    return document.getElementById('map-content');
  }

  function findTokenEl(type, id) {
    if (!id) return null;
    const idStr = String(id);
    if (typeof window.__webdnd_findTargetTokenEl === 'function') {
      const found = window.__webdnd_findTargetTokenEl(type, id);
      if (found) return found;
    }
    if (typeof tokens !== 'undefined') {
      if (tokens[idStr]) return tokens[idStr];
      if (type === 'character' && typeof allPlayers !== 'undefined') {
        const p = Object.values(allPlayers).find(pl => pl.character && String(pl.character.id) === idStr);
        if (p && tokens[p.id]) return tokens[p.id];
      }
    }
    return document.querySelector(`.token[data-id="${idStr}"]`) ||
           document.querySelector(`.token[data-character-id="${idStr}"]`);
  }

  function resolveTokenElData(tokenEl) {
    if (!tokenEl) return null;
    const idStr = tokenEl.dataset?.id;
    const charIdAttr = tokenEl.dataset?.characterId;

    if (idStr && window.__webdnd_markers && window.__webdnd_markers[idStr]) {
      const m = window.__webdnd_markers[idStr];
      return {
        type: 'marker',
        id: m.id,
        name: m.name || 'İşaret',
        data: m,
        tokenEl
      };
    }

    if (idStr && typeof allPlayers !== 'undefined' && allPlayers[idStr]?.character) {
      const p = allPlayers[idStr];
      return {
        type: 'character',
        id: p.character.id,
        playerId: p.id,
        name: p.character.name || 'Oyuncu',
        data: p.character,
        tokenEl
      };
    }

    if (charIdAttr && typeof allPlayers !== 'undefined') {
      const p = Object.values(allPlayers).find(pl => pl.character && String(pl.character.id) === String(charIdAttr));
      if (p?.character) {
        return {
          type: 'character',
          id: p.character.id,
          playerId: p.id,
          name: p.character.name || 'Oyuncu',
          data: p.character,
          tokenEl
        };
      }
    }

    return null;
  }

  function resolveCombatCardData(cardEl) {
    if (!cardEl) return null;
    const isMarker = cardEl.dataset?.isMarker === 'true';
    const rawId = cardEl.dataset?.id;
    const charId = cardEl.dataset?.characterId;

    if (isMarker && rawId && window.__webdnd_markers?.[rawId]) {
      const m = window.__webdnd_markers[rawId];
      return {
        type: 'marker',
        id: m.id,
        name: m.name || 'NPC',
        data: m,
        tokenEl: findTokenEl('marker', m.id)
      };
    }

    const resolvedCharId = charId || rawId;
    if (resolvedCharId && typeof allPlayers !== 'undefined') {
      const p = Object.values(allPlayers).find(pl => pl.character && (String(pl.character.id) === String(resolvedCharId) || String(pl.id) === String(rawId)));
      if (p?.character) {
        return {
          type: 'character',
          id: p.character.id,
          playerId: p.id,
          name: p.character.name || 'Oyuncu',
          data: p.character,
          tokenEl: findTokenEl('character', p.character.id)
        };
      }
    }
    return null;
  }

  function resolveAttackerCenter(attacker) {
    if (!attacker) return null;
    const el = findTokenEl(attacker.type, attacker.id);
    if (!el) return null;
    const left = parseFloat(el.style.left) || el.offsetLeft || 0;
    const top = parseFloat(el.style.top) || el.offsetTop || 0;
    const size = parseFloat(el.dataset?.size) || el.offsetWidth || 50;
    return { x: left + size / 2, y: top + size / 2 };
  }

  function getMapCoordsFromClient(clientX, clientY) {
    const mapContent = getMapContent();
    if (!mapContent) return { x: 0, y: 0 };
    const rect = mapContent.getBoundingClientRect();
    const zoom = window.__webdnd_zoom || 1;
    return {
      x: (clientX - rect.left) / zoom,
      y: (clientY - rect.top) / zoom
    };
  }

  function ensureOverlayLayer() {
    const mapContent = getMapContent();
    if (!mapContent) return null;
    let layer = document.getElementById('bg3-targeting-overlay-layer');
    if (!layer) {
      layer = document.createElement('div');
      layer.id = 'bg3-targeting-overlay-layer';
      layer.className = 'bg3-aoe-live-overlay hidden';
      layer.innerHTML = '<svg id="bg3-targeting-svg" class="bg3-targeting-svg"></svg>';
      mapContent.appendChild(layer);
    }
    return layer;
  }

  function ensureMultiStatusBar() {
    let bar = document.getElementById('bg3-multi-targeting-bar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'bg3-multi-targeting-bar';
      bar.className = 'bg3-multi-targeting-bar hidden';
      document.body.appendChild(bar);
    }
    return bar;
  }

  function ensureCursorBadge() {
    let badge = document.getElementById('bg3-targeting-cursor-badge');
    if (!badge) {
      badge = document.createElement('div');
      badge.id = 'bg3-targeting-cursor-badge';
      badge.className = 'targeting-floating-badge bg3-targeting-cursor-badge hidden';
      document.body.appendChild(badge);
    }
    return badge;
  }

  function showToastHint(message, color = '#fbbf24') {
    const mapContainer = getMapContainer();
    if (!mapContainer) return;
    const existing = document.getElementById('bg3-targeting-toast');
    if (existing) existing.remove();
    const toast = document.createElement('div');
    toast.id = 'bg3-targeting-toast';
    toast.className = 'bg3-targeting-toast';
    toast.style.borderColor = color;
    toast.textContent = message;
    mapContainer.appendChild(toast);
    setTimeout(() => {
      if (toast.parentElement) toast.remove();
    }, 1800);
  }

  function findTokensForShape(shapeParams, options = {}) {
    const mapContent = getMapContent();
    if (!mapContent) return [];
    const results = [];
    const originX = shapeParams.ox != null ? shapeParams.ox : shapeParams.cx;
    const originY = shapeParams.oy != null ? shapeParams.oy : shapeParams.cy;
    const atk = options.attacker || null;
    const atkIdStr = atk ? String(atk.characterId || atk.id || '') : '';

    mapContent.querySelectorAll('.token').forEach(el => {
      if (el.classList.contains('token-fog-hidden')) return;
      const left = parseFloat(el.style.left) || el.offsetLeft || 0;
      const top = parseFloat(el.style.top) || el.offsetTop || 0;
      const size = parseFloat(el.dataset?.size) || el.offsetWidth || 50;
      const center = { x: left + size / 2, y: top + size / 2 };
      const inside = AoeShapeGeometry.isTokenInside(center, size / 2, shapeParams);
      if (inside) {
        if (window.__webdnd_fog?.hasLineOfEffect && !window.__webdnd_fog.hasLineOfEffect(originX, originY, center.x, center.y)) {
          return;
        }
        const data = resolveTokenElData(el);
        if (!data) return;
        const tgtAlt = Number(data.data?.altitude ?? data.data?.character?.altitude ?? 0) || 0;
        const atkEnt = atk ? resolveFullAttackerEntity(atk) : null;
        const atkAlt = Number(atkEnt?.altitude ?? 0) || 0;
        if (window.WebDndMovementAbilities?.isTargetWithinAoE3D) {
          const ok3d = window.WebDndMovementAbilities.isTargetWithinAoE3D({
            aoeOriginX: originX,
            aoeOriginY: originY,
            aoeAltitude: atkAlt,
            aoeRadiusPx: shapeParams.radiusPx || shapeParams.lengthPx || 0,
            aoeShape: shapeParams.shape || 'circle',
            targetPos: { x: left, y: top, size, altitude: tgtAlt },
            gridSize: getGridCellSize()
          });
          if (!ok3d) return;
        }
        if (options.excludeAttacker && atk && atkIdStr && String(data.id) === atkIdStr) {
          return;
        }
        data._distSqFromOrigin = Math.pow(center.x - originX, 2) + Math.pow(center.y - originY, 2);
        results.push(data);
      }
    });

    if (options.maxTargets && options.maxTargets > 0 && results.length > options.maxTargets) {
      results.sort((a, b) => (a._distSqFromOrigin || 0) - (b._distSqFromOrigin || 0));
      return results.slice(0, options.maxTargets);
    }
    return results;
  }

  function checkWeaponTargetRange(session, targetEl, tgtCenter, attackerOrigin) {
    const p = session?.preset;
    if (!p || !attackerOrigin || !tgtCenter) return { allowed: true, disadvantage: false };
    if (!p.isWeaponAutoAction && p.rangeLong == null && p.maxRangeCells == null) {
      return { allowed: true, disadvantage: false };
    }
    const rLong = Number(p.rangeLong || p.maxRangeCells || 0);
    const rNormal = Number(p.rangeNormal || rLong || 0);
    if (!rLong || rLong <= 0) return { allowed: true, disadvantage: false };

    const cellSize = getGridCellSize();
    const atkEl = session.attacker ? findTokenEl(session.attacker.type, session.attacker.id) : null;
    const atkSize = atkEl ? (parseFloat(atkEl.dataset?.size) || atkEl.offsetWidth || cellSize) : cellSize;
    const tgtSize = targetEl ? (parseFloat(targetEl.dataset?.size) || targetEl.offsetWidth || cellSize) : cellSize;

    const atkEnt = resolveFullAttackerEntity(session.attacker);
    const tgtData = targetEl ? resolveTokenElData(targetEl) : null;
    const atkAlt = Number(atkEnt?.altitude ?? 0) || 0;
    const tgtAlt = Number(tgtData?.data?.altitude ?? tgtData?.data?.character?.altitude ?? 0) || 0;
    const altDiffFt = Math.abs(tgtAlt - atkAlt);

    // Köşe teması / Large tokenlar için yarıçap farkını ve 3D irtifa farkını hesaba kat
    const radiusPadPx = Math.max(0, (atkSize - cellSize) / 2) + Math.max(0, (tgtSize - cellSize) / 2);
    const horizPx = Math.max(0, Math.hypot(tgtCenter.x - attackerOrigin.x, tgtCenter.y - attackerOrigin.y) - radiusPadPx);
    const vertPx = (altDiffFt / 5) * cellSize;
    const distCells = Math.hypot(horizPx, vertPx) / cellSize;
    const isAirborneOut = altDiffFt >= 10 && (p.deliveryType === 'melee' || (p.attackType !== 'spell' && !p.rangeLong && rLong <= 2));

    if (distCells > rLong + 0.55) {
      return {
        allowed: false,
        reason: isAirborneOut ? 'out_of_range_airborne' : 'out_of_range',
        distCells: Math.round(distCells * 10) / 10,
        maxRange: rLong,
        rangeNormal: rNormal
      };
    }
    if (rLong > rNormal && distCells > rNormal + 0.55) {
      return {
        allowed: true,
        disadvantage: true,
        distCells: Math.round(distCells * 10) / 10,
        rangeNormal: rNormal,
        rangeLong: rLong
      };
    }
    return {
      allowed: true,
      disadvantage: false,
      distCells: Math.round(distCells * 10) / 10,
      rangeNormal: rNormal,
      rangeLong: rLong
    };
  }

  const activePreviewTokenEls = new Set();

  function clearAllPreviewBadges() {
    activePreviewTokenEls.forEach(el => {
      const b = el?.querySelector?.('.bg3-target-preview-badge');
      if (b) b.remove();
    });
    activePreviewTokenEls.clear();
    document.querySelectorAll('.bg3-target-preview-badge').forEach(b => b.remove());
  }

  function renderTokenPreviewBadge(tokenEl, preview) {
    if (!tokenEl || !preview) return;
    let badge = tokenEl.querySelector('.bg3-target-preview-badge');
    if (!badge) {
      badge = document.createElement('div');
      badge.className = 'bg3-target-preview-badge';
      tokenEl.appendChild(badge);
    }
    activePreviewTokenEls.add(tokenEl);

    const toneCls = `is-${preview.tone || 'mid'}`;
    badge.className = `bg3-target-preview-badge ${toneCls}`;
    const subTags = Array.isArray(preview.subTags) ? preview.subTags.slice(0, 2) : [];
    const subHtml = subTags.length > 0
      ? `<div class="bg3-preview-subtags">${subTags.map(s => `<span class="bg3-preview-subtag">${escapeHtml(s)}</span>`).join('')}</div>`
      : '';
    badge.innerHTML = `<div class="bg3-preview-main">${escapeHtml(preview.badgeText || '')}</div>${subHtml}`;
  }

  function resolveFullAttackerEntity(attacker) {
    if (!attacker) return {};
    const isMarker = attacker.type === 'marker' || Boolean(attacker.isMarker);
    const atkId = String(attacker.characterId || attacker.id || '');
    const rawId = String(attacker.id || '');
    if (isMarker && window.__webdnd_markers) {
      const m = window.__webdnd_markers[rawId] || window.__webdnd_markers[atkId];
      if (m) return m;
    }
    if (!isMarker && typeof allPlayers !== 'undefined') {
      const p = Object.values(allPlayers).find(
        pl => pl && (String(pl.id) === rawId || (pl.character && String(pl.character.id) === atkId))
      );
      if (p?.character) {
        return {
          ...p.character,
          activeEffects: p.activeEffects || p.character.activeEffects || []
        };
      }
    }
    if (!isMarker && typeof characterData !== 'undefined' && characterData && String(characterData.id) === atkId) {
      return characterData;
    }
    return attacker.data || attacker;
  }

  function computePreviewForTarget(session, targetData, { atkOrigin = null, hasLineOfSight = true, inRange = true, longRangeDisadvantage = false, manualBlocked = null, distanceCells = null } = {}) {
    const cp = window.WebDndCombatPreview;
    if (!cp || !targetData) return null;
    if (manualBlocked === 'exclude_self') {
      return { status: 'blocked', tone: 'blocked', badgeText: '🚫 Öz Hedef', subTags: [] };
    }
    const tgtEl = targetData.tokenEl;
    const atkEnt = resolveFullAttackerEntity(session?.attacker);
    const atkAlt = Number(atkEnt?.altitude ?? 0) || 0;
    const tgtAlt = Number(targetData.data?.altitude ?? targetData.data?.character?.altitude ?? 0) || 0;
    let distCells = distanceCells;
    if (distCells == null && atkOrigin && tgtEl) {
      const cellSize = getGridCellSize();
      const left = parseFloat(tgtEl.style.left) || tgtEl.offsetLeft || 0;
      const top = parseFloat(tgtEl.style.top) || tgtEl.offsetTop || 0;
      const size = parseFloat(tgtEl.dataset?.size) || tgtEl.offsetWidth || cellSize;
      const tgtCenter = { x: left + size / 2, y: top + size / 2 };
      const horizCells = Math.hypot(tgtCenter.x - atkOrigin.x, tgtCenter.y - atkOrigin.y) / cellSize;
      const vertCells = Math.abs(tgtAlt - atkAlt) / 5;
      distCells = Math.round(Math.hypot(horizCells, vertCells) * 10) / 10;
    }
    const itemsCatalog = window.__bg3UiHelpers?.getBg3ItemsCatalog ? window.__bg3UiHelpers.getBg3ItemsCatalog() : [];
    return cp.computeActionPreview({
      attacker: atkEnt,
      target: targetData.data || targetData,
      action: session?.preset || {},
      distanceCells: distCells != null ? distCells : 1,
      attackerAltitude: atkAlt,
      targetAltitude: tgtAlt,
      distanceIs3D: true,
      inRangeReason: arguments[2]?.inRangeReason || null,
      itemsCatalog,
      inRange,
      hasLineOfSight,
      longRangeDisadvantage
    });
  }

  function updateAoeHoverVisuals(shapeParams, insideTargets, session = null, atkOrigin = null) {
    const mapContent = getMapContent();
    if (!mapContent) return;
    const insideEls = new Set(insideTargets.map(tgt => tgt.tokenEl).filter(Boolean));
    mapContent.querySelectorAll('.token').forEach(el => {
      const isHit = insideEls.has(el);
      el.classList.toggle('token-bg3-aoe-hover', isHit);
      if (!isHit) {
        const oldB = el.querySelector('.bg3-target-preview-badge');
        if (oldB) oldB.remove();
        activePreviewTokenEls.delete(el);
      }
    });
    if (session && window.WebDndCombatPreview) {
      insideTargets.forEach(tgt => {
        if (!tgt.tokenEl) return;
        const prev = computePreviewForTarget(session, tgt, { atkOrigin });
        if (prev) renderTokenPreviewBadge(tgt.tokenEl, prev);
      });
    }
  }

  function clearAllTargetingVisuals() {
    clearAllPreviewBadges();
    document.querySelectorAll('.token-bg3-hover-target').forEach(el => el.classList.remove('token-bg3-hover-target'));
    document.querySelectorAll('.token-bg3-aoe-hover').forEach(el => el.classList.remove('token-bg3-aoe-hover'));
    document.querySelectorAll('.token-bg3-multi-selected').forEach(el => el.classList.remove('token-bg3-multi-selected'));
    document.querySelectorAll('.token-bg3-multi-count-badge').forEach(el => el.remove());
    document.querySelectorAll('.card-bg3-multi-count-badge').forEach(el => el.remove());
    document.querySelectorAll('.bg3-combat-card.card-bg3-hover-target').forEach(el => el.classList.remove('card-bg3-hover-target'));
    document.querySelectorAll('.bg3-hotbar-slot.is-targeting-active').forEach(el => el.classList.remove('is-targeting-active'));

    const mapContainer = getMapContainer();
    if (mapContainer) mapContainer.classList.remove('bg3-targeting-mode-active');

    const overlay = document.getElementById('bg3-targeting-overlay-layer');
    if (overlay) {
      overlay.classList.add('hidden');
      const svg = overlay.querySelector('svg');
      if (svg) svg.innerHTML = '';
    }

    const bar = document.getElementById('bg3-multi-targeting-bar');
    if (bar) {
      bar.classList.add('hidden');
      bar.innerHTML = '';
    }

    const cursorBadge = document.getElementById('bg3-targeting-cursor-badge');
    if (cursorBadge) {
      cursorBadge.classList.add('hidden');
      cursorBadge.innerHTML = '';
    }
  }

  function renderMultiSelectionVisuals(session) {
    if (!session) return;

    // 1. Token sayaçlarını topla
    const countsByKey = new Map();
    const targetsByKey = new Map();
    session.selectionStack.forEach(item => {
      const key = `${item.type}:${item.id}`;
      countsByKey.set(key, (countsByKey.get(key) || 0) + 1);
      if (!targetsByKey.has(key)) targetsByKey.set(key, item);
    });

    // Önceki tüm token sayaç rozetlerini güncelle/temizle
    document.querySelectorAll('.token').forEach(el => {
      const data = resolveTokenElData(el);
      const key = data ? `${data.type}:${data.id}` : null;
      const count = key ? (countsByKey.get(key) || 0) : 0;

      if (count > 0) {
        el.classList.add('token-bg3-multi-selected');
        let badge = el.querySelector('.token-bg3-multi-count-badge');
        if (!badge) {
          badge = document.createElement('div');
          badge.className = 'token-bg3-multi-count-badge';
          el.appendChild(badge);
        }
        const nextText = `x${count}`;
        if (badge.textContent !== nextText) {
          badge.textContent = nextText;
          badge.classList.remove('badge-pop');
          void badge.offsetWidth;
          badge.classList.add('badge-pop');
        }
      } else {
        el.classList.remove('token-bg3-multi-selected');
        const old = el.querySelector('.token-bg3-multi-count-badge');
        if (old) old.remove();
      }
    });

    // Initiative bar kartlarında da sayaç göster
    document.querySelectorAll('.bg3-combat-card').forEach(card => {
      const data = resolveCombatCardData(card);
      const key = data ? `${data.type}:${data.id}` : null;
      const count = key ? (countsByKey.get(key) || 0) : 0;
      const oldChip = card.querySelector('.card-bg3-multi-count-badge');
      if (count > 0) {
        if (!oldChip) {
          const chip = document.createElement('span');
          chip.className = 'card-bg3-multi-count-badge';
          chip.textContent = `x${count}`;
          card.appendChild(chip);
        } else {
          oldChip.textContent = `x${count}`;
        }
      } else if (oldChip) {
        oldChip.remove();
      }
    });

    // 2. Çoklu hedef durum çubuğunu güncelle
    renderStatusBar(session, countsByKey, targetsByKey);
  }

  function aggregateTargets(selectionStack) {
    const map = new Map();
    selectionStack.forEach(item => {
      const key = `${item.type}:${item.id}`;
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(key, {
          type: item.type,
          id: item.id,
          name: item.name,
          data: item.data,
          tokenEl: item.tokenEl || findTokenEl(item.type, item.id),
          count: 1
        });
      }
    });
    return Array.from(map.values());
  }

  function renderStatusBar(session, countsByKey = new Map(), targetsByKey = new Map()) {
    const bar = ensureMultiStatusBar();
    const { preset, targeting } = session;
    const total = session.selectionStack.length;
    const max = targeting.maxTargets;

    bar.classList.remove('hidden');
    const hotbarEl = document.getElementById('bg3-bottom-hotbar');
    if (hotbarEl && !hotbarEl.classList.contains('hidden')) {
      const hRect = hotbarEl.getBoundingClientRect();
      if (hRect.height > 0) {
        bar.style.bottom = `${Math.max(24, Math.round(window.innerHeight - hRect.top + 10))}px`;
      }
    } else {
      bar.style.bottom = '28px';
    }

    if (targeting.targetType === 'multi') {
      const pipsHtml = Array.from({ length: max }, (_, idx) =>
        `<span class="bg3-multi-pip ${idx < total ? 'is-filled' : ''}"></span>`
      ).join('');

      const targetChipsHtml = Array.from(targetsByKey.entries()).map(([key, tgt]) => {
        const cnt = countsByKey.get(key) || 1;
        return `<span class="bg3-multi-target-chip">${escapeHtml(tgt.name)} <strong>x${cnt}</strong></span>`;
      }).join('');

      bar.innerHTML = `
        <div class="bg3-multi-bar-left">
          <span class="bg3-multi-bar-title">🎯 ${escapeHtml(preset.name)}</span>
          <span class="bg3-multi-bar-count">Hedefler: <strong>${total} / ${max}</strong></span>
          <div class="bg3-multi-pips">${pipsHtml}</div>
        </div>
        ${targetChipsHtml ? `<div class="bg3-multi-bar-chips">${targetChipsHtml}</div>` : ''}
        <div class="bg3-multi-bar-actions">
          <button type="button" class="bg3-multi-btn bg3-multi-btn-confirm" id="bg3-targeting-confirm-btn" ${total === 0 ? 'disabled' : ''}>
            ✅ Onayla (Enter)
          </button>
          <button type="button" class="bg3-multi-btn bg3-multi-btn-undo" id="bg3-targeting-undo-btn" ${total === 0 ? 'disabled' : ''}>
            ↩️ Geri Al
          </button>
          <button type="button" class="bg3-multi-btn bg3-multi-btn-cancel" id="bg3-targeting-cancel-btn">
            ✕ İptal (ESC)
          </button>
        </div>
      `;

      bar.querySelector('#bg3-targeting-confirm-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        confirmMultiSelection();
      });
      bar.querySelector('#bg3-targeting-undo-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        undoLastMultiTarget();
      });
      bar.querySelector('#bg3-targeting-cancel-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        cancel();
      });
      return;
    }

    if (targeting.targetType === 'aoe') {
      const shapeNames = { circle: 'Daire', cone: 'Koni', line: 'Hat', square: 'Kare' };
      const shapeLabel = shapeNames[targeting.aoeShape] || 'Alan';
      bar.innerHTML = `
        <div class="bg3-multi-bar-left">
          <span class="bg3-multi-bar-title">💥 ${escapeHtml(preset.name)}</span>
          <span class="bg3-multi-bar-count">${shapeLabel}: <strong>${targeting.aoeRadius} Kare</strong> • Haritada noktaya sol tıkla</span>
        </div>
        <div class="bg3-multi-bar-actions">
          <button type="button" class="bg3-multi-btn bg3-multi-btn-cancel" id="bg3-targeting-cancel-btn">
            ✕ İptal (Sağ Tık / ESC)
          </button>
        </div>
      `;
      bar.querySelector('#bg3-targeting-cancel-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        cancel();
      });
      return;
    }

    // single / ground placement
    const isGroundPlacement = session.isGroundPlacement;
    bar.innerHTML = `
      <div class="bg3-multi-bar-left">
        <span class="bg3-multi-bar-title">${isGroundPlacement ? '🌀' : '🎯'} ${escapeHtml(preset.name)}</span>
        <span class="bg3-multi-bar-count">${isGroundPlacement ? 'Haritada bir konuma sol tıkla' : 'Bir hedef tokene sol tıkla'}</span>
      </div>
      <div class="bg3-multi-bar-actions">
        <button type="button" class="bg3-multi-btn bg3-multi-btn-cancel" id="bg3-targeting-cancel-btn">
          ✕ İptal (Sağ Tık / ESC)
        </button>
      </div>
    `;
    bar.querySelector('#bg3-targeting-cancel-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      cancel();
    });
  }

  function confirmMultiSelection() {
    if (!activeSession || activeSession.targeting.targetType !== 'multi') return;
    if (activeSession.selectionStack.length === 0) return;
    const session = activeSession;
    const targets = aggregateTargets(session.selectionStack);
    const anyDisadvantage = session.selectionStack.some(t => Boolean(t.autoDisadvantage));
    finishWithConfirm(session, {
      preset: session.preset,
      targetType: 'multi',
      targets,
      aoeCenter: null,
      autoDisadvantage: anyDisadvantage
    });
  }

  function undoLastMultiTarget() {
    if (!activeSession || activeSession.targeting.targetType !== 'multi') return false;
    if (activeSession.selectionStack.length === 0) return false;
    activeSession.selectionStack.pop();
    renderMultiSelectionVisuals(activeSession);
    return true;
  }

  let activeSlotPopoverCleanup = null;

  function closeSpellSlotSelector(silent = true) {
    if (typeof activeSlotPopoverCleanup === 'function') {
      const fn = activeSlotPopoverCleanup;
      activeSlotPopoverCleanup = null;
      fn(silent);
    } else {
      document.getElementById('bg3-spell-slot-popover')?.remove();
    }
  }

  function resolveAttackerSpellSlots(attacker) {
    if (attacker && attacker.spell_slots && typeof attacker.spell_slots === 'object') {
      return { slots: attacker.spell_slots, isNpc: attacker.type === 'marker' || Boolean(attacker.isMarker) };
    }
    if (typeof window.__webdnd_getAttackerSpellSlots === 'function') {
      const resolved = window.__webdnd_getAttackerSpellSlots(attacker);
      if (resolved) return resolved;
    }
    const isMarker = attacker?.type === 'marker' || Boolean(attacker?.isMarker);
    if (isMarker && window.__webdnd_markers && attacker?.id && window.__webdnd_markers[attacker.id]) {
      return { slots: window.__webdnd_markers[attacker.id].spell_slots || {}, isNpc: true };
    }
    if (isMarker && typeof markers !== 'undefined' && attacker?.id && markers[attacker.id]) {
      return { slots: markers[attacker.id].spell_slots || {}, isNpc: true };
    }
    const charId = attacker?.characterId || attacker?.id;
    if (!isMarker && typeof allPlayers !== 'undefined' && charId) {
      const foundP = Object.values(allPlayers || {}).find(
        p => p?.character && (String(p.character.id) === String(charId) || String(p.id) === String(attacker?.id))
      );
      if (foundP?.character?.spell_slots) return { slots: foundP.character.spell_slots, isNpc: false };
    }
    if (!isMarker && typeof allConnectedPlayers !== 'undefined' && charId) {
      const found = Object.values(allConnectedPlayers || {}).find(p => p?.character?.id === charId);
      if (found?.character?.spell_slots) return { slots: found.character.spell_slots, isNpc: false };
    }
    if (!isMarker && typeof myCharacter !== 'undefined' && myCharacter && (!charId || myCharacter.id === charId)) {
      return { slots: myCharacter.spell_slots || {}, isNpc: false };
    }
    return { slots: {}, isNpc: Boolean(isMarker) };
  }

  function openSpellSlotSelector({ preset, attacker, onSelectLevel, onCancel } = {}) {
    if (!preset) return false;
    cancel(true);
    closeSpellSlotSelector(true);

    const upcast = normalizeUpcast(preset);
    if (!upcast.consumesSpellSlot) {
      const eff = computeUpcastEffectivePreset(preset, upcast.baseSpellLevel);
      if (typeof onSelectLevel === 'function') onSelectLevel(upcast.baseSpellLevel, eff);
      return true;
    }

    const baseLvl = Math.max(1, upcast.baseSpellLevel || 1);
    const { slots, isNpc } = resolveAttackerSpellSlots(attacker);
    const hasConfigured = [1, 2, 3, 4, 5, 6, 7, 8, 9].some(l =>
      (Number(slots?.[`lvl${l}`]) || 0) > 0 || (Number(slots?.[`max_lvl${l}`]) || 0) > 0
    );
    const isUnlimited = isNpc && !hasConfigured;

    const options = [];
    for (let lvl = baseLvl; lvl <= 9; lvl++) {
      if (isUnlimited) {
        if (lvl > 6 && lvl > baseLvl) continue;
        options.push({ lvl, cur: Infinity, max: Infinity, isUnlimited: true });
      } else {
        const cur = Math.max(0, parseInt(slots?.[`lvl${lvl}`], 10) || 0);
        const rawMax = slots?.[`max_lvl${lvl}`];
        const max = Math.max(cur, (rawMax !== undefined && rawMax !== null) ? (parseInt(rawMax, 10) || 0) : cur);
        if (max > 0 || cur > 0 || lvl === baseLvl) {
          options.push({ lvl, cur, max, isUnlimited: false });
        }
      }
    }

    const pop = document.createElement('div');
    pop.id = 'bg3-spell-slot-popover';
    pop.className = 'bg3-spell-slot-popover';

    const hotbar = document.getElementById('bg3-bottom-hotbar');
    if (hotbar && !hotbar.classList.contains('hidden') && hotbar.style.display !== 'none') {
      const rect = hotbar.getBoundingClientRect();
      const bottomPx = Math.max(24, window.innerHeight - rect.top + 10);
      pop.style.bottom = `${bottomPx}px`;
    } else {
      pop.style.bottom = '136px';
    }

    const iconHtml = preset.iconUrl
      ? `<img src="${escapeHtml(preset.iconUrl)}" alt="" style="width:22px; height:22px; border-radius:4px; object-fit:cover; border:1px solid rgba(96,165,250,0.5);">`
      : '✨';

    const levelButtonsHtml = options.map(opt => {
      const eff = computeUpcastEffectivePreset(preset, opt.lvl);
      const isDepleted = !opt.isUnlimited && opt.cur <= 0;
      const isUpcast = opt.lvl > baseLvl;

      let dotsHtml = '';
      if (opt.isUnlimited) {
        dotsHtml = `<span class="bg3-slot-count-pill is-unlimited">∞</span>`;
      } else {
        const dotTotal = Math.min(opt.max, 6);
        const dotFilled = Math.min(opt.cur, dotTotal);
        let dots = '';
        for (let i = 0; i < dotTotal; i++) {
          dots += `<span class="bg3-slot-dot ${i < dotFilled ? 'filled' : 'empty'}"></span>`;
        }
        dotsHtml = `<span class="bg3-slot-dots">${dots}</span><span class="bg3-slot-count-pill">${opt.cur}/${opt.max}</span>`;
      }

      const previewLabel = eff.scaledSummaryText
        ? escapeHtml(eff.scaledSummaryText)
        : `Lv ${opt.lvl}`;
      const noteBadge = (isUpcast && upcast.upcastScaling.customNote)
        ? `<div class="bg3-slot-level-note">${escapeHtml(upcast.upcastScaling.customNote)}</div>`
        : '';

      return `
        <button type="button" class="bg3-slot-level-btn ${isDepleted ? 'is-empty' : ''} ${isUpcast ? 'is-upcast' : ''}" data-slot-level="${opt.lvl}" ${isDepleted ? 'disabled' : ''}>
          <div class="bg3-slot-level-top">
            <span class="bg3-slot-level-badge">Lv ${opt.lvl}${isUpcast ? ' ✦' : ''}</span>
            <div class="bg3-slot-meter">${dotsHtml}</div>
          </div>
          <div class="bg3-slot-level-preview">${isDepleted ? escapeHtml(t('spell_slot_empty', {}, 'Slot Bitti')) : `→ ${previewLabel}`}</div>
          ${noteBadge}
        </button>
      `;
    }).join('');

    pop.innerHTML = `
      <div class="bg3-slot-popover-header">
        <div class="bg3-slot-popover-title">
          ${iconHtml}
          <span>${escapeHtml(preset.name)}</span>
          <span class="bg3-slot-base-chip">${escapeHtml(t('spell_slot_picker_title', {}, 'Büyü Slotu Seç'))}</span>
        </div>
        <button type="button" id="bg3-slot-popover-close-btn" class="bg3-targeting-cancel-btn" style="padding:3px 9px; font-size:11px;">${escapeHtml(t('spell_slot_cancel', {}, 'İptal'))} (ESC)</button>
      </div>
      <div class="bg3-slot-level-grid">
        ${levelButtonsHtml}
      </div>
    `;

    document.body.appendChild(pop);

    let closed = false;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeSpellSlotSelector(false);
      }
    };
    const onOutsidePointer = (e) => {
      if (pop.contains(e.target)) return;
      if (e.target.closest?.('.bg3-hotbar-slot') || e.target.closest?.('#bg3-hotbar-detail-target-btn')) return;
      closeSpellSlotSelector(false);
    };
    const onRightClick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      closeSpellSlotSelector(false);
    };

    activeSlotPopoverCleanup = (silent = true) => {
      if (closed) return;
      closed = true;
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('mousedown', onOutsidePointer, true);
      window.removeEventListener('contextmenu', onRightClick, true);
      pop.remove();
      if (!silent && typeof onCancel === 'function') {
        onCancel();
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    setTimeout(() => {
      if (!closed) window.addEventListener('mousedown', onOutsidePointer, true);
    }, 0);
    window.addEventListener('contextmenu', onRightClick, true);

    pop.querySelector('#bg3-slot-popover-close-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      closeSpellSlotSelector(false);
    });

    pop.querySelectorAll('.bg3-slot-level-btn:not([disabled])').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const chosenLvl = parseInt(btn.dataset.slotLevel, 10) || baseLvl;
        const effPreset = computeUpcastEffectivePreset(preset, chosenLvl);
        closeSpellSlotSelector(true);
        if (typeof onSelectLevel === 'function') {
          onSelectLevel(chosenLvl, effPreset);
        }
      });
    });

    return true;
  }

  function finishWithConfirm(session, result) {
    cleanupSessionOnly(session);
    if (result && session.chosenSpellLevel != null && result.chosenSpellLevel == null) {
      result.chosenSpellLevel = session.chosenSpellLevel;
    }
    if (typeof session.onConfirm === 'function') {
      session.onConfirm(result);
    }
  }

  function cleanupSessionOnly(session) {
    if (session && typeof session.cleanup === 'function') {
      session.cleanup();
    }
    if (activeSession === session) {
      activeSession = null;
    }
    clearAllTargetingVisuals();
  }

  /**
   * Aktif hedefleme oturumunu aksiyon harcamadan iptal eder.
   */
  function cancel(silent = false) {
    closeSpellSlotSelector(true);
    if (!activeSession) return;
    const prev = activeSession;
    cleanupSessionOnly(prev);
    if (!silent && typeof prev.onCancel === 'function') {
      prev.onCancel();
    }
  }

  /**
   * Combat Modu BG3 Hedefleme Akışını Başlatır.
   * @param {object} config - { preset, attacker, onConfirm, onCancel }
   */
  function startTargeting(config = {}) {
    const preset = config.preset;
    if (!preset) return false;

    // Varsa önceki oturumu temizle
    cancel(true);

    const mapContainer = getMapContainer();
    const mapContent = getMapContent();
    if (!mapContainer || !mapContent) return false;

    const targeting = normalizeTargeting(preset);
    const isGroundPlacement = targeting.targetType === 'single' && (
      preset.actionNature === 'summon' ||
      preset.actionNature === 'teleport' ||
      Boolean(preset.spawnTokenConfig)
    );

    const overlayLayer = ensureOverlayLayer();
    const overlaySvg = overlayLayer ? overlayLayer.querySelector('svg') : null;
    const cursorBadge = ensureCursorBadge();
    const cellSize = getGridCellSize();
    const radiusPx = resolveRadiusPx(isGroundPlacement ? 0.5 : targeting.aoeRadius, cellSize);
    const attackerOrigin = resolveAttackerCenter(config.attacker);

    const session = {
      preset,
      attacker: config.attacker || null,
      targeting,
      chosenSpellLevel: config.chosenSpellLevel ?? preset.chosenSpellLevel ?? null,
      isGroundPlacement,
      selectionStack: [],
      isFinalizing: false,
      onConfirm: config.onConfirm,
      onCancel: config.onCancel,
      lastShapeParams: null,
      cleanup: null
    };

    activeSession = session;
    mapContainer.classList.add('bg3-targeting-mode-active');

    // Aktif hotbar slotuna görsel vurgu
    document.querySelectorAll('.bg3-hotbar-slot').forEach(slot => {
      slot.classList.toggle('is-targeting-active', slot.dataset.presetId === preset.id);
    });

    if (targeting.targetType === 'aoe' || isGroundPlacement) {
      if (overlayLayer) overlayLayer.classList.remove('hidden');
      renderStatusBar(session);
    } else if (targeting.targetType === 'multi') {
      renderMultiSelectionVisuals(session);
    } else {
      renderStatusBar(session);
    }

    const updateCursorBadge = (clientX, clientY, extraHtml) => {
      if (!cursorBadge) return;
      if (clientX == null || clientY == null) return;
      cursorBadge.classList.remove('hidden');
      cursorBadge.style.left = `${Math.min(window.innerWidth - 260, clientX + 16)}px`;
      cursorBadge.style.top = `${Math.min(window.innerHeight - 60, clientY + 16)}px`;
      cursorBadge.innerHTML = extraHtml;
    };

    const setHoverToken = (el, cardEl) => {
      document.querySelectorAll('.token-bg3-hover-target').forEach(tEl => {
        if (tEl !== el) tEl.classList.remove('token-bg3-hover-target');
      });
      document.querySelectorAll('.bg3-combat-card.card-bg3-hover-target').forEach(cEl => {
        if (cEl !== cardEl) cEl.classList.remove('card-bg3-hover-target');
      });
      if (el) el.classList.add('token-bg3-hover-target');
      if (cardEl) cardEl.classList.add('card-bg3-hover-target');
    };

    let moveRafId = null;
    let latestMoveEventData = null;
    let lastAoeBucketKey = null;
    let lastAoeTargetsKey = null;
    let lastHoverPreviewKey = null;

    const processMouseMove = (evData) => {
      if (activeSession !== session || session.isFinalizing || !evData) return;
      const { clientX, clientY, target } = evData;

      const overHud = target?.closest?.('#bg3-bottom-hotbar, #bg3-multi-targeting-bar, #control-panel, #map-zoom-controls, #map-draw-toolbar, #bg3-sfx-wrap, #bg3-sfx-toggle-btn, #bg3-sfx-popover, .modal-box');
      if (overHud) {
        cursorBadge.classList.add('hidden');
        if (lastHoverPreviewKey !== null) {
          lastHoverPreviewKey = null;
          clearAllPreviewBadges();
        }
        return;
      }

      if (targeting.targetType === 'aoe' || isGroundPlacement) {
        const bucketKey = `${Math.round(clientX / 4)}:${Math.round(clientY / 4)}`;
        if (bucketKey === lastAoeBucketKey) {
          if (cursorBadge && !cursorBadge.classList.contains('hidden')) {
            cursorBadge.style.left = `${Math.min(window.innerWidth - 260, clientX + 16)}px`;
            cursorBadge.style.top = `${Math.min(window.innerHeight - 60, clientY + 16)}px`;
          }
          return;
        }
        lastAoeBucketKey = bucketKey;

        const coords = getMapCoordsFromClient(clientX, clientY);
        const shape = isGroundPlacement ? 'circle' : targeting.aoeShape;
        const shapeParams = AoeShapeGeometry.computeShapeParams(shape, coords, attackerOrigin, radiusPx, cellSize);
        session.lastShapeParams = shapeParams;

        if (overlaySvg) {
          overlaySvg.innerHTML = AoeShapeGeometry.renderSvgContent(shapeParams);
        }

        if (isGroundPlacement) {
          updateCursorBadge(clientX, clientY, `<span>🌀 <strong>${escapeHtml(preset.name)}</strong></span><span style="opacity:0.75;">Konum Seç (Sol Tık)</span>`);
        } else {
          const insideTargets = findTokensForShape(shapeParams, {
            maxTargets: targeting.targetType === 'aoe' && targeting.maxTargets > 1 ? targeting.maxTargets : 0,
            excludeAttacker: Boolean(preset.excludeAttacker),
            attacker: session.attacker
          });
          const nextTargetsKey = insideTargets.map(tgt => `${tgt.type}:${tgt.id}`).sort().join('|');
          if (nextTargetsKey !== lastAoeTargetsKey) {
            lastAoeTargetsKey = nextTargetsKey;
            updateAoeHoverVisuals(shapeParams, insideTargets, session, attackerOrigin || resolveAttackerCenter(session.attacker));
          }
          const maxTag = targeting.maxTargets > 1 ? ` • Maks ${targeting.maxTargets}` : '';
          updateCursorBadge(
            clientX,
            clientY,
            `<span>💥 <strong>${escapeHtml(preset.name)}</strong> (${targeting.aoeRadius} Kare${maxTag})</span><span style="color:#fca5a5;">${insideTargets.length} Hedef</span>`
          );
        }
        return;
      }

      // Single veya Multi hover takibi (target değişim önbelleği ile gereksiz piksel hesabı yapılmaz)
      const tokenEl = target?.closest?.('.token') || null;
      const cardEl = target?.closest?.('.bg3-combat-card') || null;
      const hoveredData = tokenEl ? resolveTokenElData(tokenEl) : (cardEl ? resolveCombatCardData(cardEl) : null);

      if (!hoveredData) {
        if (lastHoverPreviewKey !== null) {
          lastHoverPreviewKey = null;
          clearAllPreviewBadges();
        }
        setHoverToken(null, null);
        if (targeting.targetType === 'multi') {
          const remain = targeting.maxTargets - session.selectionStack.length;
          updateCursorBadge(
            clientX,
            clientY,
            `<span>🎯 <strong>${session.selectionStack.length} / ${targeting.maxTargets}</strong></span><span>${remain} seçim hakkı</span>`
          );
        } else {
          updateCursorBadge(
            clientX,
            clientY,
            `<span><strong>${escapeHtml(preset.name)}</strong></span><span>Hedef Token Seç</span>`
          );
        }
        return;
      }

      let hoverBlocked = null;
      let hoverBlockedMsg = null;
      let hoverRangeInfo = null;
      if (preset.excludeSelf && session.attacker) {
        const atkType = session.attacker.type || (session.attacker.isMarker ? 'marker' : 'character');
        const atkId = String(session.attacker.characterId || session.attacker.id || '');
        const atkAltId = String(session.attacker.id || '');
        if (hoveredData.type === atkType && (String(hoveredData.id) === atkId || (atkAltId && String(hoveredData.id) === atkAltId))) {
          hoverBlocked = 'exclude_self';
          hoverBlockedMsg = '🚫 Kendini hedefleyemezsin';
        }
      }
      const tgtEl = hoveredData.tokenEl || tokenEl;
      const tgtCenter = tgtEl ? {
        x: (parseFloat(tgtEl.style.left) || tgtEl.offsetLeft || 0) + (parseFloat(tgtEl.dataset?.size) || tgtEl.offsetWidth || 50) / 2,
        y: (parseFloat(tgtEl.style.top) || tgtEl.offsetTop || 0) + (parseFloat(tgtEl.dataset?.size) || tgtEl.offsetWidth || 50) / 2
      } : null;
      const atkOrigin = attackerOrigin || resolveAttackerCenter(session.attacker);
      if (!hoverBlocked && window.__webdnd_fog?.canTargetToken) {
        const chk = window.__webdnd_fog.canTargetToken(atkOrigin, tgtCenter, hoveredData);
        if (!chk.allowed) {
          hoverBlocked = chk.reason;
          hoverBlockedMsg = chk.reason === 'wall_blocked' ? '🧱 Görüş Engelli' : '🚫 Görüş Dışı';
        }
      }
      if (!hoverBlocked) {
        hoverRangeInfo = checkWeaponTargetRange(session, tgtEl, tgtCenter, atkOrigin);
        if (!hoverRangeInfo.allowed) {
          hoverBlocked = hoverRangeInfo.reason === 'out_of_range_airborne' ? 'out_of_range_airborne' : 'out_of_range';
          hoverBlockedMsg = hoverRangeInfo.reason === 'out_of_range_airborne'
            ? `📏 Menzil Dışı (Havada • ${hoverRangeInfo.distCells}/${hoverRangeInfo.maxRange})`
            : `📏 Menzil Dışı (${hoverRangeInfo.distCells}/${hoverRangeInfo.maxRange})`;
        }
      }

      const distBucket = hoverRangeInfo?.distCells != null ? Math.round(hoverRangeInfo.distCells) : 'n';
      const nextPreviewKey = `${hoveredData.type}:${hoveredData.id}:${hoverBlocked || 'ok'}:${distBucket}:${hoverRangeInfo?.disadvantage ? 'lr' : 'nr'}`;

      if (nextPreviewKey !== lastHoverPreviewKey) {
        lastHoverPreviewKey = nextPreviewKey;
        clearAllPreviewBadges();
        const preview = computePreviewForTarget(session, hoveredData, {
          atkOrigin,
          hasLineOfSight: hoverBlocked !== 'wall_blocked' && hoverBlocked !== 'out_of_sight' && hoverBlocked !== 'fog_hidden',
          inRange: hoverBlocked !== 'out_of_range' && hoverBlocked !== 'out_of_range_airborne',
          inRangeReason: hoverBlocked === 'out_of_range_airborne' ? 'out_of_range_airborne' : null,
          longRangeDisadvantage: Boolean(hoverRangeInfo?.disadvantage),
          manualBlocked: hoverBlocked,
          distanceCells: hoverRangeInfo?.distCells ?? null
        });
        if (preview && tgtEl) {
          renderTokenPreviewBadge(tgtEl, preview);
        }
        session._lastHoverPreview = preview;
      }

      if (hoverBlocked) {
        setHoverToken(null, null);
        updateCursorBadge(
          clientX,
          clientY,
          `<span><strong>${escapeHtml(preset.name)}</strong></span><span style="color:#f87171;">${hoverBlockedMsg || '🚫 Hedeflenemez'}</span>`
        );
        return;
      }

      setHoverToken(tgtEl, cardEl);

      const previewSummary = session._lastHoverPreview?.badgeText
        ? ` <strong style="color:#fde68a;">[${escapeHtml(session._lastHoverPreview.badgeText)}]</strong>`
        : '';
      const disadvWarn = hoverRangeInfo?.disadvantage
        ? `<span style="color:#f59e0b;">⚠️ Uzun Menzil (${hoverRangeInfo.distCells} Kare • Dezavantaj)</span>`
        : '';

      if (targeting.targetType === 'multi') {
        const hoverLabel = `➕ ${escapeHtml(hoveredData.name)}${previewSummary}`;
        updateCursorBadge(
          clientX,
          clientY,
          `<span>🎯 <strong>${session.selectionStack.length} / ${targeting.maxTargets}</strong></span><span>${hoverLabel}</span>${disadvWarn}`
        );
      } else {
        const hoverLabel = `🎯 ${escapeHtml(hoveredData.name)}${previewSummary}`;
        updateCursorBadge(
          clientX,
          clientY,
          `<span><strong>${escapeHtml(preset.name)}</strong></span><span>${hoverLabel}</span>${disadvWarn}`
        );
      }
    };

    const onMouseMove = (e) => {
      if (activeSession !== session || session.isFinalizing) return;
      latestMoveEventData = { clientX: e.clientX, clientY: e.clientY, target: e.target };
      if (moveRafId !== null) return;
      moveRafId = requestAnimationFrame(() => {
        moveRafId = null;
        processMouseMove(latestMoveEventData);
      });
    };

    const onMouseDownCapture = (e) => {
      if (activeSession !== session || session.isFinalizing) return;

      // Sağ tık: harita üzerinde pan veya sağ tık menüsünü engelle
      if (e.button === 2) {
        const inMapOrTracker = e.target.closest('#game-map, #bg3-combat-bar-container, #bg3-multi-targeting-bar');
        if (inMapOrTracker) {
          e.stopPropagation();
        }
        return;
      }

      // Sol tık haritada token sürükleme/pan başlamasın
      if (e.button === 0 && !window.__webdnd_isSpacePressed) {
        const tokenOrMap = e.target.closest('#game-map, #map-content, .bg3-combat-card');
        const overHud = e.target.closest('#bg3-bottom-hotbar, #bg3-multi-targeting-bar, #map-zoom-controls, #map-draw-toolbar, #bg3-sfx-wrap, #bg3-sfx-toggle-btn, #bg3-sfx-popover, #control-panel, .modal-box');
        if (tokenOrMap && !overHud) {
          // Olay click aşamasında işlenecek, burada yalnızca drag başlatılmasını engelliyoruz
          e.stopPropagation();
        }
      }
    };

    const onClickCapture = (e) => {
      if (activeSession !== session || session.isFinalizing) return;
      if (e.button !== 0 || window.__webdnd_isSpacePressed) return;

      // HUD veya modal tıklamalarını hedefleme tıklaması olarak yakalama
      if (e.target.closest('#bg3-bottom-hotbar, #bg3-multi-targeting-bar, #control-panel, #map-zoom-controls, #map-draw-toolbar, #bg3-sfx-wrap, #bg3-sfx-toggle-btn, #bg3-sfx-popover, #player-token-context-menu, #combat-mode-toggle-btn, #dm-aoe-damage-btn, .modal-box')) {
        return;
      }

      // 1. AoE veya Zemin Konum (Summon / Teleport) Modu
      if (targeting.targetType === 'aoe' || isGroundPlacement) {
        const inMap = e.target.closest('#game-map');
        if (!inMap) return;
        e.preventDefault();
        e.stopPropagation();

        const coords = getMapCoordsFromClient(e.clientX, e.clientY);
        const shape = isGroundPlacement ? 'circle' : targeting.aoeShape;
        const shapeParams = AoeShapeGeometry.computeShapeParams(shape, coords, attackerOrigin, radiusPx, cellSize);

        if (isGroundPlacement) {
          const groundTarget = {
            type: 'ground',
            id: 'ground_point',
            name: `${preset.actionNature === 'summon' || preset.spawnTokenConfig ? 'Çağrı' : 'Işınlanma'} Konumu (${Math.round(coords.x)}, ${Math.round(coords.y)})`,
            x: Math.round(coords.x - 25),
            y: Math.round(coords.y - 25),
            data: { name: preset.name, ac: 10, hp: 100, maxHp: 100 },
            count: 1
          };
          finishWithConfirm(session, {
            preset,
            targetType: 'single',
            targets: [groundTarget],
            aoeCenter: { x: Math.round(coords.x), y: Math.round(coords.y), radiusPx, aoeShape: 'circle', aoeRadius: targeting.aoeRadius }
          });
          return;
        }

        const targetsInArea = findTokensForShape(shapeParams, {
          maxTargets: targeting.targetType === 'aoe' && targeting.maxTargets > 1 ? targeting.maxTargets : 0,
          excludeAttacker: Boolean(preset.excludeAttacker),
          attacker: session.attacker
        }).map(tgt => ({ ...tgt, count: 1 }));
        const aoeCenter = {
          x: Math.round(shapeParams.cx ?? coords.x),
          y: Math.round(shapeParams.cy ?? coords.y),
          originX: shapeParams.ox != null ? Math.round(shapeParams.ox) : null,
          originY: shapeParams.oy != null ? Math.round(shapeParams.oy) : null,
          endX: shapeParams.endX != null ? Math.round(shapeParams.endX) : null,
          endY: shapeParams.endY != null ? Math.round(shapeParams.endY) : null,
          radiusPx,
          aoeShape: targeting.aoeShape,
          aoeRadius: targeting.aoeRadius
        };

        finishWithConfirm(session, {
          preset,
          targetType: 'aoe',
          targets: targetsInArea,
          aoeCenter
        });
        return;
      }

      // 2. Single / Multi Modları: Token veya Combat Card tıklaması yakala
      const tokenEl = e.target.closest('.token');
      const cardEl = e.target.closest('.bg3-combat-card');
      const targetData = tokenEl ? resolveTokenElData(tokenEl) : (cardEl ? resolveCombatCardData(cardEl) : null);

      if (!targetData) {
        // Boş harita zeminine tıklandı — moddan çıkma ama uyarı ver
        if (e.target.closest('#game-map')) {
          e.preventDefault();
          e.stopPropagation();
          showToastHint('🎯 Hedeflemek için bir tokenin üzerine sol tıklayın', '#fbbf24');
        }
        return;
      }

      e.preventDefault();
      e.stopPropagation();

      if (preset.excludeSelf && session.attacker) {
        const atkType = session.attacker.type || (session.attacker.isMarker ? 'marker' : 'character');
        const atkId = String(session.attacker.characterId || session.attacker.id || '');
        const atkAltId = String(session.attacker.id || '');
        if (targetData.type === atkType && (String(targetData.id) === atkId || (atkAltId && String(targetData.id) === atkAltId))) {
          showToastHint('🚫 Kendini hedefleyemezsin!', '#ef4444');
          return;
        }
      }

      const tgtEl = targetData.tokenEl || tokenEl;
      const tgtCenter = tgtEl ? {
        x: (parseFloat(tgtEl.style.left) || tgtEl.offsetLeft || 0) + (parseFloat(tgtEl.dataset?.size) || tgtEl.offsetWidth || 50) / 2,
        y: (parseFloat(tgtEl.style.top) || tgtEl.offsetTop || 0) + (parseFloat(tgtEl.dataset?.size) || tgtEl.offsetWidth || 50) / 2
      } : null;
      const atkOrigin = attackerOrigin || resolveAttackerCenter(session.attacker);

      if (window.__webdnd_fog?.canTargetToken) {
        const chk = window.__webdnd_fog.canTargetToken(atkOrigin, tgtCenter, targetData);
        if (!chk.allowed) {
          showToastHint(
            chk.reason === 'wall_blocked'
              ? '🧱 Hedef duvar arkasında! Saldırı/büyü duvarı geçemez.'
              : '🚫 Bu hedef görüş alanı dışında veya kapalı bir iç mekânda!',
            '#ef4444'
          );
          return;
        }
      }

      const rangeChk = checkWeaponTargetRange(session, tgtEl, tgtCenter, atkOrigin);
      if (!rangeChk.allowed) {
        showToastHint(
          rangeChk.reason === 'out_of_range_airborne'
            ? `🪽 Hedef havada ve yakın erişim dışında! (${rangeChk.distCells} / Maks ${rangeChk.maxRange} Kare)`
            : `🚫 Hedef menzil dışında! (${rangeChk.distCells} / Maks ${rangeChk.maxRange} Kare)`,
          '#ef4444'
        );
        return;
      }

      if (targeting.targetType === 'single') {
        finishWithConfirm(session, {
          preset,
          targetType: 'single',
          targets: [{ ...targetData, count: 1, autoDisadvantage: Boolean(rangeChk.disadvantage) }],
          aoeCenter: null,
          autoDisadvantage: Boolean(rangeChk.disadvantage)
        });
        return;
      }

      // Multi mod
      if (targeting.allowDuplicateTargets === false) {
        const alreadyChosen = session.selectionStack.some(
          item => item.type === targetData.type && String(item.id) === String(targetData.id)
        );
        if (alreadyChosen) {
          showToastHint('⚠️ Bu yetenek aynı hedefe birden fazla kez uygulanamaz', '#ef4444');
          return;
        }
      }

      if (session.selectionStack.length >= targeting.maxTargets) return;

      session.selectionStack.push({ ...targetData, autoDisadvantage: Boolean(rangeChk.disadvantage) });
      renderMultiSelectionVisuals(session);

      // Maksimum hedef sayısına ulaşıldığında kısa onay vurgusu sonrası otomatik uygula
      if (session.selectionStack.length >= targeting.maxTargets) {
        session.isFinalizing = true;
        setTimeout(() => {
          if (activeSession === session) {
            confirmMultiSelection();
          }
        }, 180);
      }
    };

    const onContextMenuCapture = (e) => {
      if (activeSession !== session || session.isFinalizing) return;
      if (e.target.closest('#control-panel, .modal-box')) return;

      e.preventDefault();
      e.stopPropagation();

      if (targeting.targetType === 'multi' && session.selectionStack.length > 0) {
        undoLastMultiTarget();
      } else {
        cancel();
      }
    };

    const onKeyDown = (e) => {
      if (activeSession !== session || session.isFinalizing) return;
      const activeTag = document.activeElement?.tagName?.toLowerCase();
      if (['input', 'textarea', 'select'].includes(activeTag)) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        cancel();
        return;
      }

      if (e.key === 'Enter' && targeting.targetType === 'multi' && session.selectionStack.length > 0) {
        e.preventDefault();
        e.stopPropagation();
        confirmMultiSelection();
      }
    };

    window.addEventListener('mousemove', onMouseMove, true);
    window.addEventListener('mousedown', onMouseDownCapture, true);
    window.addEventListener('click', onClickCapture, true);
    window.addEventListener('contextmenu', onContextMenuCapture, true);
    window.addEventListener('keydown', onKeyDown, true);

    session.cleanup = () => {
      if (moveRafId !== null) {
        cancelAnimationFrame(moveRafId);
        moveRafId = null;
      }
      window.removeEventListener('mousemove', onMouseMove, true);
      window.removeEventListener('mousedown', onMouseDownCapture, true);
      window.removeEventListener('click', onClickCapture, true);
      window.removeEventListener('contextmenu', onContextMenuCapture, true);
      window.removeEventListener('keydown', onKeyDown, true);
    };

    return true;
  }

  /**
   * Kuşanılmış preset ve saldıran ile BG3 hedefleme akışını başlatır.
   * Büyü slotu harcayan büyülerde önce slot seçici popover'ı açar.
   */
  function startForEquippedPreset(preset, attacker, options = {}) {
    if (!preset) return false;
    const upcast = normalizeUpcast(preset);

    const launchWithPreset = (effectivePreset, chosenLvl = null) => {
      return startTargeting({
        preset: effectivePreset,
        attacker,
        chosenSpellLevel: chosenLvl,
        onConfirm: (result) => {
          if (typeof window.__webdnd_executeTargetedAction === 'function') {
            window.__webdnd_executeTargetedAction(result);
          }
        },
        onCancel: () => {
          // Seçim harcamadan iptal edildi
        }
      });
    };

    if (upcast.consumesSpellSlot && !preset.isItemAbility && !options.skipSlotSelector && !options.chosenSpellLevel) {
      return openSpellSlotSelector({
        preset,
        attacker,
        onSelectLevel: (chosenLvl, effectivePreset) => {
          if (typeof window.__webdnd_selectSpellLevel === 'function') {
            window.__webdnd_selectSpellLevel(chosenLvl, effectivePreset);
          }
          launchWithPreset(effectivePreset, chosenLvl);
        },
        onCancel: () => {
          // Slot harcanmadan iptal edildi
        }
      });
    }

    const effPreset = computeUpcastEffectivePreset(preset, options.chosenSpellLevel ?? upcast.baseSpellLevel);
    return launchWithPreset(effPreset, effPreset.chosenSpellLevel);
  }

  function renderRemoteAoeShapeFlash(aoeCenter) {
    const mapContent = getMapContent();
    if (!mapContent || !aoeCenter) return;
    const shape = aoeCenter.aoeShape || 'circle';
    const r = aoeCenter.radiusPx || 100;
    let params = null;

    if (shape === 'square') {
      params = { shape: 'square', cx: aoeCenter.x, cy: aoeCenter.y, halfSize: r, radiusPx: r };
    } else if (shape === 'cone' && aoeCenter.originX != null && aoeCenter.originY != null) {
      const ang = Math.atan2(aoeCenter.y - aoeCenter.originY, aoeCenter.x - aoeCenter.originX);
      params = { shape: 'cone', ox: aoeCenter.originX, oy: aoeCenter.originY, cx: aoeCenter.x, cy: aoeCenter.y, angle: ang, halfAngle: Math.PI / 6, length: r, radiusPx: r };
    } else if (shape === 'line' && aoeCenter.originX != null && aoeCenter.originY != null && aoeCenter.endX != null && aoeCenter.endY != null) {
      const ang = Math.atan2(aoeCenter.endY - aoeCenter.originY, aoeCenter.endX - aoeCenter.originX);
      params = { shape: 'line', ox: aoeCenter.originX, oy: aoeCenter.originY, endX: aoeCenter.endX, endY: aoeCenter.endY, angle: ang, length: r, halfWidth: 28, radiusPx: r };
    } else {
      params = { shape: 'circle', cx: aoeCenter.x, cy: aoeCenter.y, r, radiusPx: r };
    }

    const flashDiv = document.createElement('div');
    flashDiv.className = 'bg3-aoe-live-overlay bg3-remote-aoe-flash';
    flashDiv.innerHTML = `<svg class="bg3-targeting-svg">${AoeShapeGeometry.renderSvgContent(params)}</svg>`;
    mapContent.appendChild(flashDiv);
    setTimeout(() => flashDiv.remove(), 1100);
  }

  // ============================================================
  // GERÇEK ZAMANLI SOCKET SENKRONİZASYONU (DİĞER İSTEMCİLER)
  // ============================================================
  function playRemoteActionVisuals(payload) {
    if (!payload) return;
    const mapContent = getMapContent();
    const targets = Array.isArray(payload.targets) ? payload.targets : [];

    // Kendi istemcimizde de yalnızca başka istemci gönderdiyse uzak flaş & özet yazdır
    const mySocketId = (typeof socket !== 'undefined' && socket?.id) ? socket.id : null;
    const isFromOtherClient = !mySocketId || payload.senderSocketId !== mySocketId;

    if (isFromOtherClient && mapContent) {
      // AoE hedef şekli göstergesi
      if (payload.targetType === 'aoe' && payload.aoeCenter) {
        renderRemoteAoeShapeFlash(payload.aoeCenter);
      }

      // Seçili hedef tokenlarda vurgu + xN sayacı
      targets.forEach(tgt => {
        if (!tgt.id || tgt.type === 'ground') return;
        const el = findTokenEl(tgt.type, tgt.id);
        if (!el) return;
        el.classList.add('token-bg3-multi-selected');
        let badge = null;
        if (tgt.count > 1) {
          badge = document.createElement('div');
          badge.className = 'token-bg3-multi-count-badge badge-pop';
          badge.textContent = `x${tgt.count}`;
          el.appendChild(badge);
        }
        setTimeout(() => {
          el.classList.remove('token-bg3-multi-selected');
          if (badge && badge.parentElement) badge.remove();
        }, 1200);
      });

      // Oyun loguna özet yaz
      if (typeof addLogHtml === 'function') {
        const atkName = escapeHtml(payload.attacker?.name || 'Savaşçı');
        const presetName = escapeHtml(payload.preset?.name || 'Aksiyon');
        const targetSummary = targets.length > 0
          ? targets.map(tgt => `${escapeHtml(tgt.name)}${tgt.count > 1 ? ` (x${tgt.count})` : ''}`).join(', ')
          : (payload.aoeCenter ? `Alan (${Math.round(payload.aoeCenter.x)}, ${Math.round(payload.aoeCenter.y)})` : 'Hedefsiz');
        addLogHtml(`<span style="color:#fbbf24;">🎯 <strong>${atkName}</strong> → <em>${presetName}</em>: ${targetSummary}</span>`);
      }
    }
  }

  if (typeof socket !== 'undefined' && socket) {
    socket.on('combatActionBroadcast', (payload) => {
      playRemoteActionVisuals(payload);
    });
  }

  /**
   * Faz 4: BG3 Zıplama (Jump) Parabolik Hedefleme Modu.
   * ESC veya sağ tık iptalinde hiçbir kaynak harcanmaz; rAF ile performanslı çizim yapar.
   */
  function startJumpTargeting({ attacker, maxJumpFt = 15, combatActive = true, isDmOverride = false, onConfirm, onCancel } = {}) {
    if (!attacker) return false;
    cancel(true);

    const atkEl = findTokenEl(attacker.type, attacker.id);
    if (!atkEl) return false;
    const cellSize = getGridCellSize();
    const snapToGrid = Boolean(window.mapGridSettings?.snapToGrid);
    const size = parseFloat(atkEl.dataset?.size) || atkEl.offsetWidth || cellSize;
    const startX = parseFloat(atkEl.style.left) || atkEl.offsetLeft || 0;
    const startY = parseFloat(atkEl.style.top) || atkEl.offsetTop || 0;
    const attackerEnt = resolveFullAttackerEntity(attacker);
    const itemsCat = window.__bg3UiHelpers?.getBg3ItemsCatalog ? window.__bg3UiHelpers.getBg3ItemsCatalog() : [];
    const ma = window.WebDndMovementAbilities;
    const fogRaw = window.__webdnd_fog?.getState
      ? window.__webdnd_fog.getState()
      : (window.__webdnd_fog?.getFogState ? window.__webdnd_fog.getFogState() : null);
    const fogWalls = fogRaw?.walls || [];
    const fogInteriors = fogRaw?.interiors || [];
    const fogElevations = fogRaw?.elevationZones || [];
    const attackerEffects = Array.isArray(attackerEnt?.activeEffects) ? attackerEnt.activeEffects : [];
    const moverAltitudeFt = Number(attackerEnt?.altitude ?? 0) || 0;
    const isFlying = Boolean(ma?.getEntityFlightCapabilities?.(attackerEnt, attackerEffects)?.canFly && moverAltitudeFt > 0);
    const hasFeatherFall = attackerEffects.some(e => Boolean(e?.effects?.featherFall || e?.effects?.ignoreFallDamage || e?.key === 'feather_fall'));

    const collectOccupiedTokens = () => {
      const list = [];
      if (window.__webdnd_markers) {
        Object.values(window.__webdnd_markers).forEach(m => { if (m) list.push(m); });
      }
      if (typeof allPlayers !== 'undefined') {
        Object.values(allPlayers).forEach(p => { if (p && p.role !== 'dm') list.push(p); });
      }
      return list;
    };

    const mapContainer = getMapContainer();
    if (mapContainer) mapContainer.classList.add('bg3-targeting-mode-active');

    let latestEvent = null;
    let rafId = null;
    let lastEvaluation = null;

    const evaluatePoint = (clientX, clientY) => {
      const coords = getMapCoordsFromClient(clientX, clientY);
      const targetTopLeftX = coords.x - size / 2;
      const targetTopLeftY = coords.y - size / 2;
      const occupied = collectOccupiedTokens();

      const res = ma?.validateJumpDestination
        ? ma.validateJumpDestination({
            startPos: { x: startX, y: startY, size },
            targetPos: { x: targetTopLeftX, y: targetTopLeftY },
            maxJumpFt,
            walls: fogWalls,
            interiors: fogInteriors,
            elevationZones: fogElevations,
            occupiedTokens: occupied,
            moverId: attacker.id,
            moverAltitudeFt,
            isFlying,
            hasFeatherFall,
            gridSize: cellSize,
            snapToGrid,
            isDmOverride
          })
        : {
            valid: true,
            reason: '',
            distanceFt: Math.round((Math.hypot(targetTopLeftX - startX, targetTopLeftY - startY) / cellSize) * 5),
            distanceCells: Math.round((Math.hypot(targetTopLeftX - startX, targetTopLeftY - startY) / cellSize) * 10) / 10,
            snappedX: snapToGrid ? Math.round(targetTopLeftX / cellSize) * cellSize : targetTopLeftX,
            snappedY: snapToGrid ? Math.round(targetTopLeftY / cellSize) * cellSize : targetTopLeftY,
            startCx: startX + size / 2,
            startCy: startY + size / 2,
            endCx: targetTopLeftX + size / 2,
            endCy: targetTopLeftY + size / 2
          };

      // Fırsat Saldırısı tehlike çizgileri
      const oaThreats = [];
      const liveCombatSt = typeof window.__webdnd_getCombatState === 'function'
        ? window.__webdnd_getCombatState()
        : window.__webdnd_combatState;
      if (res.valid && combatActive && window.WebDndReactions?.evaluateOpportunityAttackTrigger && liveCombatSt?.combatants) {
        const moverEffects = attackerEnt?.activeEffects || [];
        const moverAlt = Number(attackerEnt?.altitude ?? 0) || 0;
        const cList = liveCombatSt.combatants || [];
        cList.forEach(c => {
          if (!c) return;
          const isM = Boolean(c.isMarker);
          const cid = isM ? c.id : (c.characterId || c.id);
          if (String(cid) === String(attacker.id) || String(c.id) === String(attacker.id)) return;
          const ent = isM ? window.__webdnd_markers?.[c.id] : Object.values(allPlayers || {}).find(p => p.id === c.id || p.character?.id === c.characterId);
          if (!ent || ent.x == null) return;
          const isEnemy = window.WebDndReactions.areEntitiesHostile(attackerEnt, Boolean(attacker.isMarker), ent.character || ent, isM);
          if (!isEnemy) return;
          const rPos = { x: Number(ent.x) || 0, y: Number(ent.y) || 0, size: Number(ent.size) || cellSize, altitude: Number(ent.altitude) || 0 };
          const oaChk = window.WebDndReactions.evaluateOpportunityAttackTrigger({
            moverEffects,
            startPos: { x: startX, y: startY, size, altitude: moverAlt },
            endPos: { x: res.snappedX, y: res.snappedY, size, altitude: moverAlt },
            reactorEntity: ent.character || ent,
            reactorEffects: ent.activeEffects || ent.character?.activeEffects || [],
            reactorDeathSaves: ent.death_saves || ent.character?.death_saves || null,
            reactorCurrentHp: isM ? ent.hp : (ent.character?.current_hp ?? 10),
            reactorTurnResources: c.turnResources,
            reactorPos: rPos,
            reactorIsMarker: isM,
            isEnemy: true,
            forcedMovement: false,
            dmFreeMove: isDmOverride,
            combatActive,
            gridSize: cellSize,
            snapToGrid,
            walls: fogWalls,
            interiors: fogInteriors,
            bg3Items: itemsCat
          });
          if (oaChk.triggered) {
            oaThreats.push({
              x1: rPos.x + rPos.size / 2,
              y1: rPos.y + rPos.size / 2,
              x2: res.startCx,
              y2: res.startCy,
              name: c.name || 'Düşman'
            });
          }
        });
      }

      lastEvaluation = { ...res, oaThreats };
      return lastEvaluation;
    };

    const drawJumpOverlay = (clientX, clientY) => {
      const ev = evaluatePoint(clientX, clientY);
      const overlay = ensureOverlayLayer();
      if (overlay) {
        overlay.classList.remove('hidden');
        const svg = overlay.querySelector('svg');
        if (svg) {
          const sx = ev.startCx;
          const sy = ev.startCy;
          const ex = ev.endCx;
          const ey = ev.endCy;
          const mx = (sx + ex) / 2;
          const arcLift = Math.max(28, Math.min(95, Math.hypot(ex - sx, ey - sy) * 0.35));
          const cy = Math.min(sy, ey) - arcLift;
          const arcCls = ev.valid ? 'bg3-jump-arc-valid' : 'bg3-jump-arc-blocked';
          const ringCls = ev.valid ? 'bg3-jump-landing-valid' : 'bg3-jump-landing-blocked';
          const oaHtml = (ev.oaThreats || []).map(o => `<line class="bg3-jump-oa-line" x1="${o.x1}" y1="${o.y1}" x2="${o.x2}" y2="${o.y2}" />`).join('');
          svg.innerHTML = `
            ${oaHtml}
            <path class="${arcCls}" d="M ${sx} ${sy} Q ${mx} ${cy} ${ex} ${ey}" />
            <circle class="${ringCls}" cx="${ex}" cy="${ey}" r="${Math.max(14, size * 0.44)}" />
          `;
        }
      }

      const oaWarn = ev.oaThreats?.length > 0 ? `<span style="color:#fca5a5;">⚔️ Fırsat Saldırısı Riski!</span>` : '';
      const elevBadge = (ev.elevationDeltaFt && Math.abs(ev.elevationDeltaFt) > 0)
        ? `<span style="color:${ev.elevationDeltaFt > 0 ? '#fde68a' : '#bae6fd'};">${ev.elevationDeltaFt > 0 ? `⛰️ +${ev.elevationDeltaFt} ft` : `⬇️ ${ev.elevationDeltaFt} ft`}</span>`
        : '';
      const fallWarn = ev.fallDamageRisk
        ? `<span style="color:#fbbf24;">⚠️ Düşme Hasarı Riski (-${ev.fallDamageAltitudeFt} ft)</span>`
        : '';
      if (ev.valid) {
        const extraHints = [elevBadge, fallWarn, oaWarn].filter(Boolean).join('');
        updateCursorBadge(
          clientX,
          clientY,
          `<span>🦘 <strong>${Math.round(ev.distanceFt)} ft</strong> (${ev.distanceCells} kare)</span>${extraHints || '<span>Sol tık: Zıpla • ESC: İptal</span>'}`
        );
      } else {
        updateCursorBadge(
          clientX,
          clientY,
          `<span>🦘 <strong>Zıpla</strong></span><span style="color:#f87171;">🚫 ${escapeHtml(ev.reason || 'Geçersiz hedef')}</span>`
        );
      }
    };

    const onMove = (e) => {
      latestEvent = { clientX: e.clientX, clientY: e.clientY };
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        if (activeSession !== jumpSession || !latestEvent) return;
        drawJumpOverlay(latestEvent.clientX, latestEvent.clientY);
      });
    };

    const onDownCapture = (e) => {
      if (activeSession !== jumpSession) return;
      if (e.button === 2) {
        e.preventDefault();
        e.stopPropagation();
        cancel(false);
        return;
      }
      if (e.button === 0 && !window.__webdnd_isSpacePressed && e.target.closest('#game-map, #map-content')) {
        e.stopPropagation();
      }
    };

    const onClickCapture = (e) => {
      if (activeSession !== jumpSession) return;
      if (e.button !== 0 || window.__webdnd_isSpacePressed) return;
      if (!e.target.closest('#game-map, #map-content')) return;
      e.preventDefault();
      e.stopPropagation();
      const ev = evaluatePoint(e.clientX, e.clientY);
      if (!ev.valid) {
        showToastHint(`🦘 ${ev.reason || 'Buraya zıplanamaz!'}`, '#ef4444');
        return;
      }
      finishWithConfirm(jumpSession, {
        x: ev.snappedX,
        y: ev.snappedY,
        distanceFt: ev.distanceFt,
        distanceCells: ev.distanceCells
      });
    };

    const onKeyDown = (e) => {
      if (e.key === 'Escape' && activeSession === jumpSession) {
        e.preventDefault();
        e.stopPropagation();
        cancel(false);
      }
    };

    const onRightClick = (e) => {
      if (activeSession !== jumpSession) return;
      e.preventDefault();
      e.stopPropagation();
      cancel(false);
    };

    const jumpSession = {
      preset: { id: 'common_jump', name: 'Zıpla (Jump)' },
      attacker,
      isFinalizing: false,
      onConfirm,
      onCancel,
      cleanup: () => {
        if (rafId !== null) cancelAnimationFrame(rafId);
        document.removeEventListener('mousemove', onMove, true);
        document.removeEventListener('mousedown', onDownCapture, true);
        document.removeEventListener('click', onClickCapture, true);
        document.removeEventListener('contextmenu', onRightClick, true);
        window.removeEventListener('keydown', onKeyDown, true);
        const badge = document.getElementById('bg3-targeting-cursor-badge');
        if (badge) badge.classList.add('hidden');
      }
    };

    activeSession = jumpSession;
    document.addEventListener('mousemove', onMove, true);
    document.addEventListener('mousedown', onDownCapture, true);
    document.addEventListener('click', onClickCapture, true);
    document.addEventListener('contextmenu', onRightClick, true);
    window.addEventListener('keydown', onKeyDown, true);
    return true;
  }

  // Global Dışa Açım
  window.__webdnd_isTargetingActive = () => Boolean(activeSession);
  window.__webdnd_targeting = {
    startTargeting,
    startJumpTargeting,
    startForEquippedPreset,
    openSpellSlotSelector,
    closeSpellSlotSelector,
    cancel,
    isActive: () => Boolean(activeSession),
    isSlotSelectorOpen: () => Boolean(activeSlotPopoverCleanup),
    normalizeTargeting,
    normalizeUpcast,
    computeUpcastEffectivePreset,
    parseDiceFormula,
    AoeShapeGeometry
  };
})();
