/**
 * WebDND — BG3 (5e) Merkezi Zıplama (Jump), Uçma (Fly), 3D Mesafe ve Havadan Düşme Motoru (UMD)
 * Sunucu (Node.js) ve İstemci (window.WebDndMovementAbilities) için tek kural kaynağı.
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.WebDndMovementAbilities = api;
  }
}(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function (root) {
  'use strict';

  const JUMP_MOVEMENT_COST_FT = 10;
  const JUMP_ACTION_COST = 'bonus_action';
  const MAX_FALLING_DICE = 20;
  const DEFAULT_FLY_SPELL_SPEED_FT = 60;
  const DEFAULT_INNATE_FLY_SPEED_FT = 30;

  const JUMP_BLOCKING_CONDITION_KEYS = Object.freeze([
    'dead',
    'downed',
    'unconscious',
    'stunned',
    'paralyzed',
    'incapacitated',
    'restrained',
    'prone',
    'lethargic'
  ]);

  const FALL_TRIGGER_CONDITION_KEYS = Object.freeze([
    'prone',
    'stunned',
    'paralyzed',
    'unconscious',
    'restrained',
    'dead',
    'downed'
  ]);

  function getDeps() {
    let conditions = root?.WebDndConditions || null;
    let fogMath = root?.WebDndFogMath || null;
    let itemEffects = root?.WebDndItemEffects || null;
    let combatMath = root?.WebDndCombatMath || null;
    let gameRules = root?.__bg3UiHelpers || null;
    let reactions = root?.WebDndReactions || null;

    if (typeof require === 'function') {
      try { if (!conditions) conditions = require('./conditions'); } catch (_) {}
      try { if (!fogMath) fogMath = require('./fog-visibility'); } catch (_) {}
      try { if (!itemEffects) itemEffects = require('./item-effects'); } catch (_) {}
      try { if (!combatMath) combatMath = require('./combat-math'); } catch (_) {}
      try { if (!gameRules || !gameRules.calculateEffectiveStats) gameRules = require('./game-rules'); } catch (_) {}
      try { if (!reactions) reactions = require('./reactions'); } catch (_) {}
    }

    return { conditions, fogMath, itemEffects, combatMath, gameRules, reactions };
  }

  function resolveStrengthScore(entity = {}) {
    const src = (entity && typeof entity === 'object') ? entity : {};
    const eff = src.effectiveStats?.effectiveAbilities || src.effectiveAbilities || {};
    const st = src.stats || {};
    const raw = eff.str ?? src.str ?? st.str ?? 10;
    const bonus = Number(st.str_bonus ?? 0) || 0;
    const n = Number(raw);
    const clean = Number.isFinite(n) ? n : 10;
    return Math.max(1, Math.min(50, clean + bonus));
  }

  function extractEffectsList(entity = {}, explicitEffects = null) {
    if (Array.isArray(explicitEffects)) return explicitEffects;
    if (Array.isArray(entity?.activeEffects)) return entity.activeEffects;
    if (Array.isArray(entity?.active_conditions)) return entity.active_conditions;
    if (Array.isArray(entity?.character?.activeEffects)) return entity.character.activeEffects;
    return [];
  }

  /**
   * STR bazlı BG3 Zıplama mesafesi:
   * STR 10 → 15 ft (3 kare), STR 14 → 20 ft (4 kare), STR 18 → 25 ft (5 kare), STR 20 → 30 ft (6 kare).
   * `enhanced_leap` durumu varsa çarpan 3x olur; eşyalardan jumpDistanceBonusFt / jumpMultiplier gelebilir.
   */
  function computeJumpDistance(entity = {}, activeEffects = null, itemsCatalog = []) {
    const deps = getDeps();
    const str = resolveStrengthScore(entity);
    const baseFt = Math.max(15, Math.floor((15 + Math.max(0, str - 10) * 1.5) / 5) * 5);

    const effects = extractEffectsList(entity, activeEffects);
    let condMult = 1;
    let hasEnhancedLeap = false;
    let effectBonusFt = 0;

    for (let i = 0; i < effects.length; i++) {
      const eff = effects[i];
      if (!eff) continue;
      const resolvedKey = eff.key || deps.conditions?.resolveConditionKey?.(eff);
      const flags = eff.effects || {};
      if (resolvedKey === 'enhanced_leap' || flags.enhancedLeap) {
        hasEnhancedLeap = true;
        const m = Number(flags.jumpMultiplier) || 3;
        condMult = Math.max(condMult, m);
      } else if (Number(flags.jumpMultiplier) > 1) {
        condMult = Math.max(condMult, Number(flags.jumpMultiplier));
      }
      if (Number.isFinite(Number(flags.jumpDistanceBonusFt))) {
        effectBonusFt += Number(flags.jumpDistanceBonusFt);
      }
    }

    let itemBonusFt = 0;
    let itemMult = 1;

    // Doğrudan entity veya donanım stat_bonuses / item_effects incelemesi
    const inv = Array.isArray(entity?.inventory) ? entity.inventory : [];
    const eq = (entity?.equipment && typeof entity.equipment === 'object') ? entity.equipment : {};
    const eqIds = new Set(
      Object.values(eq)
        .filter(Boolean)
        .map(v => (typeof v === 'object' ? String(v.invId || v.id || v.itemId || '') : String(v)))
        .filter(Boolean)
    );
    const equippedItems = [];
    inv.forEach(entry => {
      if (!entry || typeof entry !== 'object') return;
      const keys = [entry.invId, entry.id, entry.itemId, entry.itemSlug, entry.slug].filter(Boolean).map(String);
      if (keys.some(k => eqIds.has(k))) {
        equippedItems.push(entry);
      }
    });
    Object.values(eq).forEach(val => {
      if (val && typeof val === 'object') equippedItems.push(val);
    });

    const seenItemKeys = new Set();
    equippedItems.forEach(rawIt => {
      const inner = (rawIt.item && typeof rawIt.item === 'object') ? rawIt.item : null;
      const k = String(rawIt.invId || rawIt.id || rawIt.itemId || inner?.id || Math.random());
      if (seenItemKeys.has(k)) return;
      seenItemKeys.add(k);
      const sb = rawIt.stat_bonuses || inner?.stat_bonuses || {};
      if (Number.isFinite(Number(sb.jumpDistanceBonusFt))) {
        itemBonusFt += Number(sb.jumpDistanceBonusFt);
      }
      if (Number.isFinite(Number(sb.jumpMultiplier)) && Number(sb.jumpMultiplier) > 1) {
        itemMult = Math.max(itemMult, Number(sb.jumpMultiplier));
      }
    });

    if (deps.itemEffects?.evaluateConditionalItemModifiers) {
      try {
        const mods = deps.itemEffects.evaluateConditionalItemModifiers(entity, { isStaticEval: false }, itemsCatalog);
        if (Number.isFinite(Number(mods?.jumpDistanceBonusFt))) {
          itemBonusFt += Number(mods.jumpDistanceBonusFt);
        }
        if (Number.isFinite(Number(mods?.jumpMultiplier)) && Number(mods.jumpMultiplier) > 1) {
          itemMult = Math.max(itemMult, Number(mods.jumpMultiplier));
        }
      } catch (_) {}
    }

    const totalBonusFt = effectBonusFt + itemBonusFt;
    const multiplier = Math.max(1, condMult, itemMult);
    const maxFeet = Math.max(5, Math.round((baseFt + totalBonusFt) * multiplier));
    return {
      str,
      baseFt,
      bonusFt: totalBonusFt,
      multiplier,
      hasEnhancedLeap,
      maxFeet,
      maxCells: Math.floor(maxFeet / 5)
    };
  }

  function hasBlockingConditionForJump(activeEffects = [], deathSaves = null, entity = {}) {
    const dsStatus = deathSaves?.status ? String(deathSaves.status).toLowerCase() : null;
    if (dsStatus && ['dead', 'downed', 'stabilized'].includes(dsStatus)) {
      return { blocked: true, key: dsStatus, reason: `Token cannot jump while ${dsStatus === 'dead' ? 'dead' : 'unconscious'}.` };
    }
    if (entity?.isDead) {
      return { blocked: true, key: 'dead', reason: 'Dead tokens cannot jump.' };
    }
    const rawHp = entity?.hp ?? entity?.current_hp ?? entity?.hp_current ?? entity?.hpCurrent;
    if (rawHp !== undefined && rawHp !== null && Number.isFinite(Number(rawHp)) && Number(rawHp) <= 0) {
      return { blocked: true, key: 'zero_hp', reason: 'Cannot jump at 0 HP.' };
    }

    const deps = getDeps();
    const list = Array.isArray(activeEffects) ? activeEffects : [];
    for (let i = 0; i < list.length; i++) {
      const eff = list[i];
      if (!eff) continue;
      const key = eff.key || deps.conditions?.resolveConditionKey?.(eff) || '';
      const flags = eff.effects || {};
      const blockedByKey = JUMP_BLOCKING_CONDITION_KEYS.includes(String(key).toLowerCase());
      const blockedByFlag = Boolean(
        flags.prone ||
        flags.stunned ||
        flags.paralyzed ||
        flags.incapacitated ||
        flags.unconscious ||
        flags.restrained ||
        flags.immobilized ||
        flags.noMovement ||
        flags.lethargic
      );
      if (blockedByKey || blockedByFlag) {
        const label = eff.label || eff.name || key || 'Condition';
        return {
          blocked: true,
          key: key || 'condition',
          reason: `Cannot jump while affected by ${label}.`
        };
      }
    }
    return { blocked: false, key: null, reason: null };
  }

  /**
   * Zıplama aksiyonunun kullanılıp kullanılamayacağını kontrol eder.
   * Savaşta: 1 Bonus Action + 10 ft Hareket gerektirir (keşif veya DM Override serbest).
   */
  function canEntityJump({
    entity = {},
    activeEffects = null,
    deathSaves = null,
    turnResources = null,
    combatActive = true,
    isDmOverride = false
  } = {}) {
    if (isDmOverride) {
      return {
        allowed: true,
        reason: '',
        reasonCode: null,
        requiresOverride: false,
        bonusCost: 0,
        movementCostFt: 0
      };
    }

    const effects = extractEffectsList(entity, activeEffects);
    const ds = deathSaves || entity?.death_saves || entity?.deathSaves || null;
    const condCheck = hasBlockingConditionForJump(effects, ds, entity);
    if (condCheck.blocked) {
      return {
        allowed: false,
        reason: condCheck.reason,
        reasonCode: `condition_${condCheck.key}`,
        bonusCost: 1,
        movementCostFt: JUMP_MOVEMENT_COST_FT
      };
    }

    if (!combatActive) {
      return {
        allowed: true,
        reason: '',
        reasonCode: null,
        bonusCost: 0,
        movementCostFt: 0
      };
    }

    const res = turnResources || entity?.turnResources || {};
    const curBonus = res.bonusAction?.current ?? 0;
    const curMove = res.movement?.current ?? 0;

    if (Number(curBonus) < 1) {
      return {
        allowed: false,
        reason: 'No Bonus Action remaining (Jump requires 1 Bonus Action).',
        reasonCode: 'no_bonus_action',
        bonusCost: 1,
        movementCostFt: JUMP_MOVEMENT_COST_FT
      };
    }

    if (Number(curMove) < JUMP_MOVEMENT_COST_FT) {
      return {
        allowed: false,
        reason: `Yetersiz hareket (${Number(curMove) || 0} ft / ${JUMP_MOVEMENT_COST_FT} ft gerekir).`,
        reasonCode: 'insufficient_movement',
        bonusCost: 1,
        movementCostFt: JUMP_MOVEMENT_COST_FT
      };
    }

    return {
      allowed: true,
      reason: '',
      reasonCode: null,
      bonusCost: 1,
      movementCostFt: JUMP_MOVEMENT_COST_FT
    };
  }

  function isTokenAliveForBlocking(tok) {
    if (!tok || typeof tok !== 'object') return false;
    if (tok.role === 'dm') return false;
    if (tok.objectType && tok.objectType !== 'creature') return false;
    if (tok.isDead) return false;
    const dsStatus = tok.death_saves?.status || tok.deathSaves?.status;
    if (dsStatus === 'dead') return false;
    const rawHp = tok.hp ?? tok.current_hp ?? tok.hp_current ?? tok.hpCurrent;
    if (rawHp !== undefined && rawHp !== null && Number.isFinite(Number(rawHp)) && Number(rawHp) <= 0) {
      return false;
    }
    return true;
  }

  /**
   * Normal yürüme (sürükle-bırak) hareketi için fiziksel duvar ve yükselti kenarı doğrulaması:
   * - Kapalı fiziksel duvarlardan geçişi engeller (açık kapı `isOpen: true` ve alçak duvar altı/üstü serbest; DM asla engellenmez).
   * - `blockWalkEdge: true` olan >= 10 ft yükseklik farkından normal yürüyüşü engeller (Zıpla / Uç veya rampa gerekir).
   * - İnişte uçmayan tokenların irtifasını yeni yüzeyin gerçek `getGroundElevationAt` yüksekliğine oturtur.
   */
  function validateWalkMovement({
    startPos = {},
    targetPos = {},
    walls = [],
    interiors = [],
    elevationZones = [],
    moverAltitudeFt = null,
    isFlying = false,
    gridSize = 50,
    isDmOverride = false
  } = {}) {
    const deps = getDeps();
    const gs = Math.max(10, Number(gridSize) || 50);
    const size = Math.max(10, Number(startPos.size) || gs);
    const sx = Number(startPos.x) || 0;
    const sy = Number(startPos.y) || 0;
    const tx = Number(targetPos.x ?? sx);
    const ty = Number(targetPos.y ?? sy);
    const startCx = sx + size / 2;
    const startCy = sy + size / 2;
    const endCx = tx + size / 2;
    const endCy = ty + size / 2;

    const hasExplicitAlt = moverAltitudeFt !== null && moverAltitudeFt !== undefined && Number.isFinite(Number(moverAltitudeFt));
    const fogObj = { walls, interiors, elevationZones };
    const getInfo = deps.fogMath?.getElevationInfoAt;
    const startInfo = getInfo
      ? getInfo(startCx, startCy, fogObj, { mode: 'walk', currentAltitude: hasExplicitAlt ? Number(moverAltitudeFt) : 0, isFlying })
      : { elevationFt: hasExplicitAlt ? Number(moverAltitudeFt) : 0, zone: null, interiorRoof: null, isOnRoof: false };
    const startElev = Number(startInfo.elevationFt) || 0;
    const curAlt = hasExplicitAlt ? Number(moverAltitudeFt) : startElev;

    if (!isDmOverride && deps.fogMath?.analyzePhysicalPath) {
      const pathRes = deps.fogMath.analyzePhysicalPath(startCx, startCy, endCx, endCy, walls, {
        moverAltitudeFt: curAlt,
        clearanceAltitudeFt: curAlt
      });
      if (!pathRes.clear) {
        return {
          valid: false,
          reasonCode: 'wall_blocked',
          reason: 'Wall Obstruction (cannot pass through solid walls)',
          startElevationFt: startElev,
          targetElevationFt: startElev,
          elevationDeltaFt: 0,
          nextAltitudeFt: curAlt
        };
      }
    }

    const targetInfo = getInfo
      ? getInfo(endCx, endCy, fogObj, { mode: 'walk', currentAltitude: curAlt, isFlying })
      : { elevationFt: startElev, zone: null, interiorRoof: null, isOnRoof: false };
    const targetElev = Number(targetInfo.elevationFt) || 0;
    const deltaFt = targetElev - startElev;

    const isAirborneAboveStart = Boolean(isFlying) || curAlt > startElev;
    if (!isDmOverride && !isAirborneAboveStart && Math.abs(deltaFt) >= 10) {
      let edgeBlocked = false;
      if (deltaFt >= 10) {
        if (targetInfo.isOnRoof) {
          edgeBlocked = true;
        } else if (targetInfo.zone && targetInfo.zone.blockWalkEdge !== false) {
          edgeBlocked = true;
        } else if (startInfo.zone && Number(startInfo.zone.elevationFt) < 0 && startInfo.zone.blockWalkEdge !== false && !targetInfo.zone) {
          edgeBlocked = true;
        }
      } else if (deltaFt <= -10) {
        const landingOnRamp = Boolean(targetInfo.zone && targetInfo.zone.blockWalkEdge === false);
        if (!landingOnRamp) {
          if (startInfo.isOnRoof || (startInfo.zone && startInfo.zone.blockWalkEdge !== false)) {
            edgeBlocked = true;
          }
        }
      }

      if (edgeBlocked) {
        const signStr = deltaFt > 0 ? `+${deltaFt}` : `${deltaFt}`;
        return {
          valid: false,
          reasonCode: 'elevation_blocked',
          reason: `Elevated Platform (${signStr} ft — Jump, Fly, or use a ramp)`,
          startElevationFt: startElev,
          targetElevationFt: targetElev,
          elevationDeltaFt: deltaFt,
          nextAltitudeFt: curAlt
        };
      }
    }

    const nextAltitudeFt = isAirborneAboveStart
      ? Math.max(curAlt, targetElev)
      : targetElev;

    return {
      valid: true,
      reasonCode: null,
      reason: '',
      startElevationFt: startElev,
      targetElevationFt: targetElev,
      elevationDeltaFt: deltaFt,
      nextAltitudeFt
    };
  }

  /**
   * Zıplama hedef koordinatını doğrular:
   * - Menzil (STR + enhanced_leap + item) ve dikey tırmanma limiti
   * - Yalnızca fiziksel duvar kesişimi (`interior` / `roombox` sınırları duvar sayılmaz)
   * - Yalnızca aynı irtifadaki canlı yaratık token'ları dolu sayılır
   * - Başlangıç & hedef yükselti farkı + >= 15 ft aşağı zıplamada düşme hasarı riski
   */
  function validateJumpDestination({
    startPos = {},
    targetPos = {},
    maxJumpFt = 15,
    walls = [],
    interiors = [],
    elevationZones = [],
    viewerPositions = [],
    occupiedTokens = [],
    moverId = null,
    moverAltitudeFt = null,
    isFlying = false,
    targetRoof = undefined,
    hasFeatherFall = false,
    gridSize = 50,
    snapToGrid = false,
    isDmOverride = false
  } = {}) {
    const deps = getDeps();
    const gs = Math.max(10, Number(gridSize) || 50);
    const size = Math.max(10, Number(startPos.size) || gs);

    const sx = Number(startPos.x) || 0;
    const sy = Number(startPos.y) || 0;
    const startCx = sx + size / 2;
    const startCy = sy + size / 2;

    // targetPos center veya top-left verilebilir; prefer center if targetPos.isCenter else top-left
    let rawTx = Number(targetPos.x) || 0;
    let rawTy = Number(targetPos.y) || 0;
    if (targetPos.isCenter) {
      rawTx -= size / 2;
      rawTy -= size / 2;
    }

    let snappedX = rawTx;
    let snappedY = rawTy;
    if (snapToGrid) {
      snappedX = Math.round(rawTx / gs) * gs;
      snappedY = Math.round(rawTy / gs) * gs;
    } else {
      snappedX = Math.round(rawTx * 10) / 10;
      snappedY = Math.round(rawTy * 10) / 10;
    }

    const endCx = snappedX + size / 2;
    const endCy = snappedY + size / 2;

    const fogObj = { walls, interiors, elevationZones };
    const getInfo = deps.fogMath?.getElevationInfoAt;
    const maxUpFt = Math.max(10, Math.floor(Number(maxJumpFt || 15) / 2));

    const startInsideInterior = Array.isArray(interiors) && deps.fogMath?.isPointInPolygon
      ? interiors.some(z => z && Array.isArray(z.points) && z.points.length >= 3 && deps.fogMath.isPointInPolygon(startCx, startCy, z.points))
      : false;

    const startInfo = getInfo
      ? getInfo(startCx, startCy, fogObj, { mode: 'jump', currentAltitude: moverAltitudeFt ?? 0, isFlying, startInsideInterior: false })
      : { elevationFt: Number(moverAltitudeFt) || 0, zone: null, interiorRoof: null, isOnRoof: false };
    const effectiveStartAlt = (moverAltitudeFt !== null && moverAltitudeFt !== undefined && Number.isFinite(Number(moverAltitudeFt)))
      ? Number(moverAltitudeFt)
      : Number(startInfo.elevationFt) || 0;

    let crossedOpenDoor = false;
    let crossedLowWall = false;
    let wallBlocked = false;
    if (deps.fogMath?.analyzePhysicalPath) {
      const jumpPeakClearance = effectiveStartAlt + maxUpFt;
      const pathRes = deps.fogMath.analyzePhysicalPath(startCx, startCy, endCx, endCy, walls, {
        clearanceAltitudeFt: jumpPeakClearance
      });
      crossedOpenDoor = pathRes.crossedOpenDoor;
      crossedLowWall = pathRes.crossedLowWall;
      wallBlocked = !pathRes.clear;
    }

    const targetInfo = getInfo
      ? getInfo(endCx, endCy, fogObj, {
          mode: 'jump',
          currentAltitude: effectiveStartAlt,
          isFlying,
          startInsideInterior: startInsideInterior && effectiveStartAlt === 0,
          crossedOpenDoor,
          crossedLowWall,
          targetRoof
        })
      : { elevationFt: effectiveStartAlt, zone: null, interiorRoof: null, isOnRoof: false };
    const targetElev = Number(targetInfo.elevationFt) || 0;
    const elevationDeltaFt = targetElev - effectiveStartAlt;
    const dropFt = Math.max(0, effectiveStartAlt - targetElev);
    const fallDamageRisk = !isDmOverride && !isFlying && !hasFeatherFall && dropFt >= 15;
    const fallDamageAltitudeFt = fallDamageRisk ? dropFt : 0;
    const nextAltitudeFt = isFlying ? Math.max(effectiveStartAlt, targetElev) : targetElev;

    let distanceCells = 0;
    let distanceFt = 0;
    if (snapToGrid) {
      const dCellsX = Math.abs(Math.round((snappedX - sx) / gs));
      const dCellsY = Math.abs(Math.round((snappedY - sy) / gs));
      distanceCells = Math.max(dCellsX, dCellsY);
      distanceFt = distanceCells * 5;
    } else {
      const distPx = Math.hypot(endCx - startCx, endCy - startCy);
      distanceCells = Math.round((distPx / gs) * 10) / 10;
      distanceFt = Math.round((distPx / gs) * 5 * 10) / 10;
    }

    const elevMeta = {
      startElevationFt: effectiveStartAlt,
      targetElevationFt: targetElev,
      elevationDeltaFt,
      maxUpFt,
      fallDamageRisk,
      fallDamageAltitudeFt,
      nextAltitudeFt,
      isOnRoof: Boolean(targetInfo.isOnRoof)
    };

    if (distanceFt <= 0.1) {
      return {
        valid: false,
        reasonCode: 'same_spot',
        reason: 'Cannot jump to your current space.',
        distanceFt: 0,
        distanceCells: 0,
        snappedX,
        snappedY,
        startCx,
        startCy,
        endCx,
        endCy,
        ...elevMeta
      };
    }

    if (!isDmOverride && distanceFt > Number(maxJumpFt) + 0.05) {
      return {
        valid: false,
        reasonCode: 'out_of_range',
        reason: `Out of Range (${Math.round(distanceFt)} / ${Math.round(maxJumpFt)} ft)`,
        distanceFt,
        distanceCells,
        snappedX,
        snappedY,
        startCx,
        startCy,
        endCx,
        endCy,
        ...elevMeta
      };
    }

    if (!isDmOverride && elevationDeltaFt > maxUpFt) {
      return {
        valid: false,
        reasonCode: 'too_high',
        reason: `Too High (Δ${elevationDeltaFt} ft / Max ${maxUpFt} ft)`,
        distanceFt,
        distanceCells,
        snappedX,
        snappedY,
        startCx,
        startCy,
        endCx,
        endCy,
        ...elevMeta
      };
    }

    if (!isDmOverride && wallBlocked) {
      return {
        valid: false,
        reasonCode: 'wall_blocked',
        reason: 'Wall Obstruction (cannot jump through walls)',
        distanceFt,
        distanceCells,
        snappedX,
        snappedY,
        startCx,
        startCy,
        endCx,
        endCy,
        ...elevMeta
      };
    }

    if (!isDmOverride && Array.isArray(occupiedTokens)) {
      const endRect = { left: snappedX + 2, top: snappedY + 2, right: snappedX + size - 2, bottom: snappedY + size - 2 };
      for (let i = 0; i < occupiedTokens.length; i++) {
        const tok = occupiedTokens[i];
        if (!tok || !isTokenAliveForBlocking(tok)) continue;
        const tokIds = [tok.id, tok.characterId, tok.character?.id].filter(Boolean).map(String);
        if (moverId && tokIds.includes(String(moverId))) continue;
        const tokAlt = Number(tok.altitude ?? tok.character?.altitude ?? 0) || 0;
        if (Math.abs(targetElev - tokAlt) >= 10) continue;
        const ts = Math.max(10, Number(tok.size) || gs);
        const tx = Number(tok.x) || 0;
        const ty = Number(tok.y) || 0;
        const overlaps = !(
          endRect.right <= tx + 2 ||
          endRect.left >= tx + ts - 2 ||
          endRect.bottom <= ty + 2 ||
          endRect.top >= ty + ts - 2
        );
        if (overlaps) {
          return {
            valid: false,
            reasonCode: 'occupied',
            reason: `Space Occupied (${tok.name || 'Cannot land on another token'})`,
            distanceFt,
            distanceCells,
            snappedX,
            snappedY,
            startCx,
            startCy,
            endCx,
            endCy,
            ...elevMeta
          };
        }
      }
    }

    return {
      valid: true,
      reasonCode: null,
      reason: '',
      distanceFt,
      distanceCells,
      snappedX,
      snappedY,
      startCx,
      startCy,
      endCx,
      endCy,
      ...elevMeta
    };
  }

  /**
   * Token'ın uçuş yeteneklerini döndürür (`flying` büyüsü veya doğuştan `can_fly`).
   */
  function getEntityFlightCapabilities(entity = {}, activeEffects = null) {
    const deps = getDeps();
    const src = (entity && typeof entity === 'object') ? entity : {};
    const effects = extractEffectsList(src, activeEffects);

    let hasFlyingCondition = false;
    let spellFlySpeed = 0;
    let effectCanHover = false;

    for (let i = 0; i < effects.length; i++) {
      const eff = effects[i];
      if (!eff) continue;
      const key = eff.key || deps.conditions?.resolveConditionKey?.(eff);
      const flags = eff.effects || {};
      if (key === 'flying' || flags.flying) {
        hasFlyingCondition = true;
        spellFlySpeed = Math.max(spellFlySpeed, Number(flags.flySpeed) || DEFAULT_FLY_SPELL_SPEED_FT);
      }
      if (flags.canHover) {
        effectCanHover = true;
      }
    }

    const innateCanFly = Boolean(src.can_fly ?? src.canFly ?? src.character?.can_fly ?? src.character?.canFly);
    const rawInnateSpeed = Number(src.fly_speed ?? src.flySpeed ?? src.character?.fly_speed ?? src.character?.flySpeed ?? 0);
    const innateFlySpeed = innateCanFly
      ? (Number.isFinite(rawInnateSpeed) && rawInnateSpeed > 0 ? rawInnateSpeed : DEFAULT_INNATE_FLY_SPEED_FT)
      : 0;

    const canFly = hasFlyingCondition || innateCanFly;
    const flySpeed = canFly ? Math.max(spellFlySpeed, innateFlySpeed) : 0;
    const canHover = Boolean(src.can_hover ?? src.canHover ?? src.character?.can_hover ?? src.character?.canHover) || effectCanHover;

    let source = null;
    if (hasFlyingCondition && innateCanFly) source = 'both';
    else if (hasFlyingCondition) source = 'spell';
    else if (innateCanFly) source = 'innate';

    return {
      canFly,
      hasFlyingCondition,
      innateCanFly,
      flySpeed,
      canHover,
      source
    };
  }

  /**
   * Yatay ve dikey irtifa farkını (5 ft = 1 hücre) birleştirerek 3D mesafe hesaplar.
   */
  function compute3DDistanceCells(posA = {}, posB = {}, { gridSize = 50, snapToGrid = false } = {}) {
    const deps = getDeps();
    const gs = Math.max(10, Number(gridSize) || 50);
    let horizontalCells = 0;

    if (deps.reactions && typeof deps.reactions.computeTokenDistanceCells === 'function') {
      horizontalCells = deps.reactions.computeTokenDistanceCells(
        { x: posA.x, y: posA.y, size: posA.size, altitude: 0 },
        { x: posB.x, y: posB.y, size: posB.size, altitude: 0 },
        { gridSize: gs, snapToGrid }
      );
    } else {
      const aSize = Math.max(10, Number(posA.size) || gs);
      const bSize = Math.max(10, Number(posB.size) || gs);
      const ax = (Number(posA.x) || 0) + aSize / 2;
      const ay = (Number(posA.y) || 0) + aSize / 2;
      const bx = (Number(posB.x) || 0) + bSize / 2;
      const by = (Number(posB.y) || 0) + bSize / 2;
      const edgePx = Math.max(0, Math.hypot(ax - bx, ay - by) - (aSize + bSize) / 2);
      horizontalCells = Math.round((edgePx / gs) * 1000) / 1000;
    }

    const altA = Number(posA.altitude) || 0;
    const altB = Number(posB.altitude) || 0;
    const altitudeDiffFt = Math.abs(altA - altB);
    const verticalCells = altitudeDiffFt / 5;
    const effectiveCells = verticalCells === 0
      ? horizontalCells
      : Math.round(Math.hypot(horizontalCells, verticalCells) * 1000) / 1000;

    return {
      horizontalCells,
      verticalCells,
      altitudeDiffFt,
      effectiveCells
    };
  }

  /**
   * AoE şeklinin 3D dikey sınırının (küre / küp / koni) içinde hedef olup olmadığını kontrol eder.
   * Yerdeki bir AoE büyü, menzilinden daha yüksekte uçan hedefi vurmaz.
   */
  function isTargetWithinAoE3D({
    aoeOriginX = 0,
    aoeOriginY = 0,
    aoeAltitude = 0,
    aoeRadiusPx = 0,
    aoeShape = 'circle',
    targetPos = {},
    gridSize = 50
  } = {}) {
    const gs = Math.max(10, Number(gridSize) || 50);
    const targetAlt = Number(targetPos.altitude) || 0;
    const originAlt = Number(aoeAltitude) || 0;
    const dzFt = Math.abs(targetAlt - originAlt);
    if (dzFt <= 0.01) return true;

    const rPx = Math.max(0, Number(aoeRadiusPx) || 0);
    if (rPx <= 0) return dzFt <= 5;

    const tSize = Math.max(10, Number(targetPos.size) || gs);
    const tx = (Number(targetPos.x) || 0) + tSize / 2;
    const ty = (Number(targetPos.y) || 0) + tSize / 2;
    const dxPx = tx - (Number(aoeOriginX) || 0);
    const dyPx = ty - (Number(aoeOriginY) || 0);
    const dzPx = (dzFt / 5) * gs;
    const shape = String(aoeShape || 'circle').toLowerCase();

    if (shape === 'circle' || shape === 'sphere') {
      const dist3dPx = Math.hypot(dxPx, dyPx, dzPx);
      return dist3dPx <= (rPx + tSize / 2);
    }

    // Koni / kare / çizgi şekillerde dikey kapsama (ör. yerden en fazla yarıçap/genişlik kadar yükseklik)
    return dzPx <= (rPx + tSize / 2);
  }

  /**
   * Token'ın irtifa değişimi için uçuş yetkisi ve kalan hareket kontrolü yapar.
   * `groundElevationFt` altındaki bir irtifaya inilemez (`minAltitude = groundElevationFt`).
   */
  function evaluateAltitudeChange({
    entity = {},
    activeEffects = null,
    currentAltitude = 0,
    targetAltitude = 0,
    groundElevationFt = 0,
    turnResources = null,
    combatActive = true,
    isDmOverride = false
  } = {}) {
    const minAlt = Math.max(-60, Math.min(200, Math.round((Number(groundElevationFt) || 0) / 5) * 5));
    const curAlt = Math.max(minAlt, Math.min(300, Math.round((Number(currentAltitude) || 0) / 5) * 5));
    const nextAlt = Math.max(minAlt, Math.min(300, Math.round((Number(targetAltitude) || 0) / 5) * 5));
    const caps = getEntityFlightCapabilities(entity, activeEffects);

    if (nextAlt > minAlt && !caps.canFly && !isDmOverride) {
      return {
        allowed: false,
        reasonCode: 'cannot_fly',
        reason: 'This token cannot fly right now (requires Fly spell or innate flight).',
        currentAltitude: curAlt,
        nextAltitude: curAlt,
        movementCostFt: 0
      };
    }

    const deltaFt = Math.abs(nextAlt - curAlt);
    if (deltaFt === 0) {
      return {
        allowed: true,
        reasonCode: null,
        reason: '',
        currentAltitude: curAlt,
        nextAltitude: nextAlt,
        movementCostFt: 0
      };
    }

    if (combatActive && !isDmOverride) {
      const res = turnResources || entity?.turnResources || {};
      const remMove = Number(res.movement?.current ?? 0);
      if (remMove < deltaFt) {
        return {
          allowed: false,
          reasonCode: 'insufficient_movement',
          reason: `Insufficient Movement to change altitude (${remMove} / ${deltaFt} ft needed).`,
          currentAltitude: curAlt,
          nextAltitude: curAlt,
          movementCostFt: deltaFt
        };
      }
    }

    return {
      allowed: true,
      reasonCode: null,
      reason: '',
      currentAltitude: curAlt,
      nextAltitude: nextAlt,
      movementCostFt: deltaFt
    };
  }

  /**
   * 5e / BG3 Havadan Düşme kontrolü:
   * - altitude <= groundElevationFt veya can_hover: true veya DM kilidi varsa düşmez.
   * - Doğuştan can_fly: true varsa ve sadece flying büyüsü kalktıysa DÜŞMEZ;
   *   ancak prone / stunned / paralyzed / unconscious / restrained / 0 HP olursa yine düşer.
   */
  function shouldFallFromFlight({
    altitude = 0,
    groundElevationFt = 0,
    entity = {},
    activeEffects = [],
    deathSaves = null,
    altitudeLocked = false
  } = {}) {
    const curAlt = Number(altitude) || 0;
    const groundAlt = Number(groundElevationFt) || 0;
    if (curAlt <= groundAlt) {
      return { shouldFall: false, reason: null, reasonLabel: null };
    }
    if (altitudeLocked || entity?.altitudeLocked) {
      return { shouldFall: false, reason: 'dm_locked', reasonLabel: 'DM Altitude Lock' };
    }

    const effects = extractEffectsList(entity, activeEffects);
    const caps = getEntityFlightCapabilities(entity, effects);
    if (caps.canHover) {
      return { shouldFall: false, reason: 'can_hover', reasonLabel: 'Hover' };
    }

    const ds = deathSaves || entity?.death_saves || entity?.deathSaves || null;
    const dsStatus = ds?.status ? String(ds.status).toLowerCase() : null;
    if (entity?.isDead || (dsStatus && ['dead', 'downed', 'stabilized'].includes(dsStatus))) {
      return { shouldFall: true, reason: 'incapacitated_zero_hp', reasonLabel: 'Unconscious / 0 HP' };
    }
    const rawHp = entity?.hp ?? entity?.current_hp ?? entity?.hp_current ?? entity?.hpCurrent;
    if (rawHp !== undefined && rawHp !== null && Number.isFinite(Number(rawHp)) && Number(rawHp) <= 0) {
      return { shouldFall: true, reason: 'zero_hp', reasonLabel: '0 HP' };
    }

    const deps = getDeps();
    for (let i = 0; i < effects.length; i++) {
      const eff = effects[i];
      if (!eff) continue;
      const key = String(eff.key || deps.conditions?.resolveConditionKey?.(eff) || '').toLowerCase();
      const flags = eff.effects || {};
      const triggersFall = FALL_TRIGGER_CONDITION_KEYS.includes(key)
        || Boolean(flags.prone || flags.stunned || flags.paralyzed || flags.unconscious || flags.restrained || flags.immobilized || flags.noMovement);
      if (triggersFall) {
        return {
          shouldFall: true,
          reason: key || 'condition',
          reasonLabel: eff.label || eff.name || key || 'Incapacitated'
        };
      }
    }

    if (!caps.canFly) {
      return {
        shouldFall: true,
        reason: 'flight_ended',
        reasonLabel: 'Flight Ended'
      };
    }

    return { shouldFall: false, reason: null, reasonLabel: null };
  }

  /**
   * 5e / BG3 Düşme Hasarı Hesabı:
   * Her 10 ft için 1d6 Ezici (Bludgeoning), maks 20d6 (200+ ft).
   * Hedefin Ezici bağışıklığı / direnci / zayıflığı uygulanır; altitude >= 10 ft ise Prone tetiklenir.
   */
  function computeFallingDamage({
    altitudeFt = 0,
    targetEntity = {},
    targetEffects = null,
    rollFn = null
  } = {}) {
    const deps = getDeps();
    const alt = Math.max(0, Number(altitudeFt) || 0);
    const diceCount = Math.min(MAX_FALLING_DICE, Math.floor(alt / 10));
    if (diceCount <= 0) {
      return {
        altitudeFt: alt,
        diceCount: 0,
        rolls: [],
        rawDamage: 0,
        finalDamage: 0,
        multiplier: 1,
        modifierTag: null,
        appliesProne: false,
        formula: '0'
      };
    }

    const roller = typeof rollFn === 'function'
      ? rollFn
      : (deps.combatMath?.rollDie || ((min, max) => Math.floor(Math.random() * (max - min + 1)) + min));

    const rolls = [];
    let rawDamage = 0;
    for (let i = 0; i < diceCount; i++) {
      const r = Math.max(1, Math.min(6, Number(roller(1, 6)) || 1));
      rolls.push(r);
      rawDamage += r;
    }

    const baseEffects = extractEffectsList(targetEntity, targetEffects);
    const mergedEffects = deps.combatMath?.mergeEntityDefensesIntoEffects
      ? deps.combatMath.mergeEntityDefensesIntoEffects(targetEntity, baseEffects)
      : baseEffects;

    const isImmune = deps.combatMath?.hasDamageImmunity
      ? deps.combatMath.hasDamageImmunity(mergedEffects, 'bludgeoning')
      : false;
    const isResistant = deps.combatMath?.hasDamageResistance
      ? deps.combatMath.hasDamageResistance(mergedEffects, 'bludgeoning')
      : false;
    const isVulnerable = deps.combatMath?.hasDamageVulnerability
      ? deps.combatMath.hasDamageVulnerability(mergedEffects, 'bludgeoning')
      : false;

    let multiplier = 1;
    let finalDamage = rawDamage;
    let modifierTag = null;
    if (isImmune) {
      multiplier = 0;
      finalDamage = 0;
      modifierTag = 'Immune';
    } else if (isResistant && !isVulnerable) {
      multiplier = 0.5;
      finalDamage = Math.floor(rawDamage * 0.5);
      modifierTag = 'Resistant (½)';
    } else if (isVulnerable && !isResistant) {
      multiplier = 2;
      finalDamage = rawDamage * 2;
      modifierTag = 'Vulnerable (2x)';
    }

    return {
      altitudeFt: alt,
      diceCount,
      rolls,
      rawDamage,
      finalDamage,
      multiplier,
      modifierTag,
      appliesProne: alt >= 10,
      formula: `${diceCount}d6 [${rolls.join(' + ')}]`
    };
  }

  return {
    JUMP_MOVEMENT_COST_FT,
    JUMP_ACTION_COST,
    MAX_FALLING_DICE,
    DEFAULT_FLY_SPELL_SPEED_FT,
    DEFAULT_INNATE_FLY_SPEED_FT,
    JUMP_BLOCKING_CONDITION_KEYS,
    FALL_TRIGGER_CONDITION_KEYS,
    resolveStrengthScore,
    computeJumpDistance,
    canEntityJump,
    validateWalkMovement,
    validateJumpDestination,
    getEntityFlightCapabilities,
    compute3DDistanceCells,
    isTargetWithinAoE3D,
    evaluateAltitudeChange,
    shouldFallFromFlight,
    computeFallingDamage
  };
}));
