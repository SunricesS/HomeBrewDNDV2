const {
  clampNumber,
  normalizeAcOverride,
  getAbilityModifier,
  getProficiencyBonus,
  getInitiativeModifier,
  getBg3InitiativeModifier,
  createNpcMapInstanceFromTemplate,
  calculateEffectiveStats,
  toBg3SpellSlotsDbJson,
  generateWeaponCombatActions,
  getBg3AttackBonus,
  getBg3SpellSaveDC
} = require('../lib/game-rules');
const {
  createTurnResources,
  resetTurnResources,
  syncTurnResourcesWithConditions,
  normalizeCommonActionOverrides
} = require('../lib/action-economy');
const {
  segmentsIntersect,
  scaleFogGeometryToMap,
  hasLineOfSight,
  hasLineOfEffect,
  analyzePhysicalPath,
  getGroundElevationAt
} = require('../lib/fog-visibility');
const {
  rollDie,
  rollAdvantage,
  rollDisadvantage,
  getDamageTypeLabel,
  getDamageTypeTurkish,
  mergeEntityDefensesIntoEffects,
  buildDamageOptionsForType,
  calculateCombatHpOutcome,
  rollChannelDamage
} = require('../lib/combat-math');
const {
  createConditionInstance,
  createCustomConditionInstance,
  resolveConditionKey,
  upsertConditionInList,
  deduplicateConditionInputs,
  doesConditionBreakConcentration,
  evaluateSavingThrow,
  rollConcentrationSave,
  getStandUpCost,
  evaluateAttackConditions,
  computeConditionACModifier
} = require('../lib/conditions');
const {
  DEATH_STATUSES,
  createDefaultDeathSaves,
  shouldUseDeathSaves,
  normalizeDeathSaves,
  evaluateZeroHpTransition,
  rollDeathSavingThrow,
  applyHealingToDeathState,
  resolveHelpOnDownedAlly,
  computeShortRestOutcome,
  computeLongRestOutcome
} = require('../lib/death-saves-rest');
const {
  REACTIONS_REGISTRY,
  REACTION_TIMEOUT_MS,
  GLOBAL_REACTION_MODES,
  normalizeReactionPreferences,
  resolveEffectiveReactionMode,
  getAvailableSpellSlotLevels,
  canUseReaction,
  areEntitiesHostile,
  findOpportunityAttackCandidates,
  evaluateShieldReactionTrigger,
  evaluateCounterspellTrigger,
  resolveCounterspellOutcome,
  evaluateHellishRebukeTrigger,
  resolveHellishRebukeOutcome,
  computeTokenDistanceCells
} = require('../lib/reactions');
const {
  checkItemConditionImmunity,
  computeSyncedPassiveConditions,
  evaluateConditionalItemModifiers,
  evaluateTriggeredItemEffects,
  collectEntityActiveAuras,
  sanitizeAurasForPlayerView,
  normalizeAuraConfig,
  rollSimpleDiceExpr,
  rechargeItemAbilitiesByRest,
  normalizeItemAbilityUses
} = require('../lib/item-effects');
const {
  buildCombatImpactBatch
} = require('../lib/ui-helpers');
const {
  FALL_TRIGGER_CONDITION_KEYS,
  compute3DDistanceCells,
  getEntityFlightCapabilities,
  shouldFallFromFlight,
  computeFallingDamage
} = require('../lib/movement-abilities');
const {
  SURFACE_PRESETS,
  resolveSurfaceType,
  normalizeSurfaceRecord,
  toTerrainMarkerRecord,
  isPointInsideSurface,
  isTokenAffectedBySurface,
  getSurfacesAtPoint,
  evaluateSurfaceElementalReaction
} = require('../lib/surfaces');
const {
  emitMarkerEventScoped,
  emitCombatStateScoped
} = require('./item-visibility');

/**
 * Savaş, durum efektleri, inisiyatif ve cansız obje mekanikleri motorunu oluşturur.
 */
function createCombatEngine({ io: rawIo, supabase, state, persistence }) {
  const io = rawIo || { emit: () => {}, to: () => ({ emit: () => {} }) };
  const surfaceEntryTracker = new Set();
  const pendingReactionQueue = [];
  const pendingReactionTimers = new Map();
  const reactionContextStore = new Map();
  const recentAttackSnapshots = new Map();
  const MAX_COMBAT_LOGS_KEEP = 120;

  /**
   * Yapılandırılmış Combat Log girdisi üretir, bellek-içi (RAM) state.combatLogs'a ekler ve Socket.IO ile yayınlar.
   */
  function inferCombatLogBadgeCode(badge) {
    const b = String(badge || '').trim().toUpperCase();
    if (!b) return null;
    if (b === 'CRIT' || b === 'CRIT' || b === 'KRITIK') return 'crit';
    if (b === 'DEATH' || b === 'ÖLÜM' || b === 'OLUM') return 'death';
    if (b === 'MISS' || b === 'ISKA') return 'miss';
    if (b === 'IMMUNE' || b === 'IMMUNE' || b === 'BAGISIK') return 'immune';
    if (b === 'CONC' || b === 'ODAK') return 'concentration';
    if (b === 'REACTION' || b === 'TEPKİ' || b === 'TEPKI') return 'reaction';
    if (b === 'HEAL' || b === 'ŞİFA' || b === 'SIFA') return 'heal';
    if (b === 'REST' || b === 'DİNLENME' || b === 'DINLENME') return 'rest';
    if (b === 'SCROLL' || b === 'PARŞÖMEN' || b === 'PARSOMEN') return 'scroll';
    if (b === 'POTION' || b === 'İKSİR' || b === 'IKSIR') return 'potion';
    if (b === 'BOMB' || b === 'BOMBA') return 'bomb';
    return b.toLowerCase();
  }

  function emitCombatLog(entry = {}) {
    const e = (entry && typeof entry === 'object') ? entry : {};
    const d = (e.details && typeof e.details === 'object') ? e.details : {};
    const normalized = {
      id: e.id ? String(e.id) : `clog_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: Number.isFinite(Number(e.timestamp)) ? Number(e.timestamp) : Date.now(),
      round: Number.isFinite(Number(e.round))
        ? Number(e.round)
        : (state.combatState?.active ? (Number(state.combatState.round) || 1) : null),
      category: String(e.category || 'system'),
      summary: String(e.summary || ''),
      badge: e.badge ? String(e.badge) : null,
      badgeCode: e.badgeCode ? String(e.badgeCode) : inferCombatLogBadgeCode(e.badge),
      details: {
        actionName: d.actionName || null,
        rollType: d.rollType || null,
        rollBreakdown: d.rollBreakdown || null,
        advantageState: d.advantageState || 'normal',
        advantageReasons: Array.isArray(d.advantageReasons) ? d.advantageReasons.filter(Boolean) : [],
        damageParts: Array.isArray(d.damageParts) ? d.damageParts : [],
        totalDamage: Number.isFinite(Number(d.totalDamage)) ? Number(d.totalDamage) : null,
        totalHeal: Number.isFinite(Number(d.totalHeal)) ? Number(d.totalHeal) : null,
        tempHpAbsorbed: Number.isFinite(Number(d.tempHpAbsorbed)) ? Number(d.tempHpAbsorbed) : 0,
        hpChange: d.hpChange || null,
        sideEffects: Array.isArray(d.sideEffects) ? d.sideEffects.filter(Boolean) : []
      }
    };
    if (!Array.isArray(state.combatLogs)) state.combatLogs = [];
    state.combatLogs.push(normalized);
    if (state.combatLogs.length > MAX_COMBAT_LOGS_KEEP) {
      state.combatLogs.splice(0, state.combatLogs.length - MAX_COMBAT_LOGS_KEEP);
    }
    io.emit('combatLogEntry', normalized);
    return normalized;
  }
  /**
   * Token veya karakterin aktif durum efektlerini döndürür.
   */
  /**
   * Hedef varlığı (marker / player / combatant) çözer.
   */
  function resolveTargetDescriptor(targetType, targetId) {
    if (!targetId) return null;
    const isMarker = targetType === 'marker' || (!targetType && !!state.markers[targetId]) || (targetType !== 'character' && targetType !== 'player' && !!state.markers[targetId]);
    if (isMarker && state.markers[targetId]) {
      const m = state.markers[targetId];
      const combatant = state.combatState.combatants.find(item => item.id === targetId || item.sessionId === targetId) || null;
      return {
        targetType: 'marker',
        targetId,
        isMarker: true,
        marker: m,
        entity: m,
        combatant,
        name: m.name || combatant?.name || 'Token'
      };
    }

    const playerEntry = Object.entries(state.players).find(
      ([, p]) => p.id === targetId || (p.character && String(p.character.id) === String(targetId))
    );
    if (playerEntry) {
      const [socketId, p] = playerEntry;
      const combatant = state.combatState.combatants.find(
        item => item.id === p.id || item.id === targetId || (p.character && item.characterId && String(item.characterId) === String(p.character.id))
      ) || null;
      return {
        targetType: 'character',
        targetId: p.character?.id || targetId,
        socketId,
        isMarker: false,
        player: p,
        character: p.character || null,
        entity: p.character || p,
        combatant,
        name: p.character?.name || p.username || combatant?.name || 'Player'
      };
    }

    const combatant = state.combatState.combatants.find(item => item.id === targetId || String(item.characterId || '') === String(targetId)) || null;
    if (combatant) {
      return {
        targetType: combatant.isMarker ? 'marker' : 'character',
        targetId: combatant.isMarker ? combatant.id : (combatant.characterId || combatant.id),
        isMarker: Boolean(combatant.isMarker),
        entity: combatant,
        combatant,
        name: combatant.name || 'Combatant'
      };
    }
    return null;
  }

  function getCombatantConcentration(targetType, targetId) {
    const desc = resolveTargetDescriptor(targetType, targetId);
    if (!desc) return null;
    if (desc.marker) return desc.marker.concentration || desc.combatant?.concentration || null;
    if (desc.character || desc.player) return desc.character?.concentration || desc.player?.concentration || desc.combatant?.concentration || null;
    return desc.combatant?.concentration || null;
  }

  function setCombatantConcentration(targetType, targetId, concObj) {
    const desc = resolveTargetDescriptor(targetType, targetId);
    if (!desc) return false;
    const payload = concObj ? JSON.parse(JSON.stringify(concObj)) : null;

    if (desc.marker) {
      desc.marker.concentration = payload;
      emitMarkerEventScoped(io, state, 'updateMarkerData', desc.marker);
    } else if (desc.player) {
      desc.player.concentration = payload;
      if (desc.character) desc.character.concentration = payload;
      io.emit('characterUpdated', {
        id: desc.socketId,
        characterId: desc.character?.id || desc.targetId,
        updates: { concentration: payload }
      });
    }

    if (desc.combatant) {
      desc.combatant.concentration = payload;
    }

    io.emit('concentrationUpdated', {
      targetType: desc.targetType,
      targetId: desc.targetId,
      socketId: desc.socketId || null,
      concentration: payload
    });
    if (state.combatState.active) {
      emitCombatStateScoped(io, state);
    }
    return true;
  }

  function syncCombatantResourcesAfterConditionChange(targetId, activeEffects) {
    if (!state.combatState.active) return;
    const c = state.combatState.combatants.find(item => item.id === targetId || String(item.characterId || '') === String(targetId));
    if (!c) return;
    const liveEntity = resolveLiveEntityForCombatant(c);
    c.turnResources = syncTurnResourcesWithConditions(c.turnResources, liveEntity || c, activeEffects ?? c.activeEffects);
  }

  function getTokenActiveEffects(targetType, targetId) {
    if (!targetId) return [];
    if (targetType === 'marker') {
      return state.markers[targetId]?.activeEffects || [];
    } else if (targetType === 'character' || targetType === 'player') {
      const playerEntry = Object.values(state.players).find(
        p => p.id === targetId || (p.character && p.character.id === targetId)
      );
      if (playerEntry) {
        if (!playerEntry.activeEffects) playerEntry.activeEffects = [];
        return playerEntry.activeEffects;
      }
    }
    const c = state.combatState.combatants.find(item => item.id === targetId || item.characterId === targetId);
    return c?.activeEffects || [];
  }

  const cleaningConcentrationIds = new Set();
  const fallingInFlightSet = new Set();

  function getEntityAltitude(targetType, targetId) {
    const desc = resolveTargetDescriptor(targetType, targetId);
    if (!desc) return 0;
    const raw = desc.marker?.altitude ?? desc.player?.altitude ?? desc.character?.altitude ?? desc.combatant?.altitude ?? 0;
    const n = Number(raw);
    return Number.isFinite(n) ? Math.max(-60, Math.min(300, Math.round(n / 5) * 5)) : 0;
  }

  function getEntityGroundElevation(targetType, targetId, { mode = 'ground', currentAltitude = null, isFlying = false } = {}) {
    const desc = resolveTargetDescriptor(targetType, targetId);
    if (!desc) return 0;
    const posHolder = desc.marker || desc.player;
    if (!posHolder || posHolder.x == null || posHolder.y == null) return 0;
    const gridSize = state.mapGridSettings?.size || 50;
    const size = Math.max(10, Number(posHolder.size) || gridSize);
    const cx = (Number(posHolder.x) || 0) + size / 2;
    const cy = (Number(posHolder.y) || 0) + size / 2;
    const fog = state.fogState;
    if (!fog) return 0;
    const scaledFog = scaleFogGeometryToMap(fog, fog.refWidth || 2000, fog.refHeight || 1500);
    const curAlt = currentAltitude !== null && currentAltitude !== undefined
      ? Number(currentAltitude) || 0
      : getEntityAltitude(desc.targetType, desc.targetId);
    return getGroundElevationAt(cx, cy, scaledFog, { mode, currentAltitude: curAlt, isFlying });
  }

  function setEntityAltitudeInMemory(targetType, targetId, nextAlt, { locked = undefined } = {}) {
    const desc = resolveTargetDescriptor(targetType, targetId);
    if (!desc) return null;
    const clampedAlt = Math.max(-60, Math.min(300, Math.round((Number(nextAlt) || 0) / 5) * 5));
    const effList = getTokenActiveEffects(desc.targetType, desc.targetId);
    const caps = getEntityFlightCapabilities(desc.entity || desc.combatant || {}, effList);

    if (desc.marker) {
      desc.marker.altitude = clampedAlt;
      if (locked !== undefined) desc.marker.altitudeLocked = Boolean(locked);
      emitMarkerEventScoped(io, state, 'updateMarkerData', desc.marker);
    } else if (desc.player) {
      desc.player.altitude = clampedAlt;
      if (locked !== undefined) desc.player.altitudeLocked = Boolean(locked);
      if (desc.character) {
        desc.character.altitude = clampedAlt;
        if (locked !== undefined) desc.character.altitudeLocked = Boolean(locked);
      }
      io.emit('characterUpdated', {
        id: desc.socketId,
        characterId: desc.character?.id || desc.targetId,
        updates: { altitude: clampedAlt }
      });
    }

    if (desc.combatant) {
      desc.combatant.altitude = clampedAlt;
      if (locked !== undefined) desc.combatant.altitudeLocked = Boolean(locked);
    }

    io.emit('tokenAltitudeUpdated', {
      targetType: desc.targetType,
      targetId: desc.targetId,
      socketId: desc.socketId || null,
      altitude: clampedAlt,
      altitudeLocked: locked !== undefined ? Boolean(locked) : Boolean(desc.entity?.altitudeLocked ?? desc.combatant?.altitudeLocked),
      canFly: caps.canFly,
      flySpeed: caps.flySpeed,
      canHover: caps.canHover
    });
    return clampedAlt;
  }

  async function applyFallDamageToEntity(targetType, targetId, fallHeightFt, {
    fromAltitudeFt = null,
    landAltitudeFt = null,
    reason = 'Fall from height',
    rollFn = null,
    logPrefix = 'Fall Damage'
  } = {}) {
    const desc = resolveTargetDescriptor(targetType, targetId);
    if (!desc) return { applied: false, reason: 'not_found' };
    const fallFt = Math.max(0, Number(fallHeightFt) || 0);
    const ent = desc.entity || desc.combatant || {};
    const effList = getTokenActiveEffects(desc.targetType, desc.targetId);

    if (landAltitudeFt !== null && landAltitudeFt !== undefined) {
      setEntityAltitudeInMemory(desc.targetType, desc.targetId, landAltitudeFt);
    }

    const dmgRes = computeFallingDamage({
      altitudeFt: fallFt,
      targetEntity: ent,
      targetEffects: effList,
      rollFn
    });

    const oldHp = desc.isMarker
      ? (desc.marker?.hp ?? desc.combatant?.hpCurrent ?? 0)
      : (desc.character?.current_hp ?? desc.character?.hp_current ?? desc.combatant?.hpCurrent ?? 0);
    const oldTemp = desc.isMarker
      ? (desc.marker?.tempHp ?? 0)
      : (desc.character?.temp_hp ?? desc.character?.tempHp ?? 0);
    const maxHp = desc.isMarker
      ? (desc.marker?.maxHp ?? desc.combatant?.hpMax ?? 10)
      : (desc.character?.max_hp ?? desc.character?.hp_max ?? desc.combatant?.hpMax ?? 10);

    const hpOutcome = calculateCombatHpOutcome({
      oldHp,
      oldTempHp: oldTemp,
      maxHp,
      damageApplied: dmgRes.finalDamage
    });
    const tempAbsorbed = Math.max(0, (Number(oldTemp) || 0) - (Number(hpOutcome.newTempHp) || 0));

    if (dmgRes.finalDamage > 0) {
      if (desc.isMarker && desc.marker) {
        desc.marker.hp = hpOutcome.newHp;
        desc.marker.tempHp = hpOutcome.newTempHp;
        emitMarkerEventScoped(io, state, 'updateMarkerData', desc.marker);
      } else if (desc.player && desc.character) {
        desc.character.current_hp = hpOutcome.newHp;
        desc.character.hp_current = hpOutcome.newHp;
        desc.character.temp_hp = hpOutcome.newTempHp;
        desc.character.tempHp = hpOutcome.newTempHp;
        io.emit('characterUpdated', {
          id: desc.socketId,
          characterId: desc.character.id,
          updates: {
            current_hp: hpOutcome.newHp,
            hp_current: hpOutcome.newHp,
            temp_hp: hpOutcome.newTempHp,
            tempHp: hpOutcome.newTempHp,
            max_hp: maxHp,
            hp_max: maxHp
          }
        });
        if (desc.character.id) {
          safeUpdateBg3CharDb(desc.character.id, { current_hp: hpOutcome.newHp, temp_hp: hpOutcome.newTempHp });
        }
      }
      syncCombatantHp(desc.targetId, hpOutcome.newHp, maxHp);
      checkMarkerDestructionHooks(desc.targetId, 'fall_damage');
      checkConcentrationOnDamage(desc.targetType, desc.targetId, dmgRes.finalDamage);
      await handleEntityHpTransition(desc.targetType, desc.targetId, {
        oldHp,
        newHp: hpOutcome.newHp,
        damageApplied: dmgRes.finalDamage,
        tempHpAbsorbed: tempAbsorbed,
        maxHp
      });
    }

    if (dmgRes.appliesProne && hpOutcome.newHp > 0) {
      applyStatusEffectToTarget(desc.targetType, desc.targetId, {
        key: 'prone',
        duration: 99,
        skipFallCheck: true
      });
    }

    const fromLbl = fromAltitudeFt != null ? `${fromAltitudeFt} ft → ${landAltitudeFt ?? 0} ft (${fallFt} ft)` : `${fallFt} ft`;
    const batch = buildCombatImpactBatch({
      deliveryType: 'melee',
      vfx: { kind: 'melee' },
      targets: [{
        targetType: desc.targetType,
        targetId: desc.targetId,
        damage: dmgRes.finalDamage,
        oldHp,
        newHp: hpOutcome.newHp,
        maxHp,
        tempHp: hpOutcome.newTempHp,
        attackType: 'physical',
        damageType: 'bludgeoning',
        floatingText: `⬇️ Fell ${fallFt} ft! ${dmgRes.finalDamage} Bludgeoning`
      }]
    });
    io.emit('combatImpactBatch', batch);
    io.emit('statusFloatingText', {
      targetType: desc.targetType,
      targetId: desc.targetId,
      text: `⬇️ Fell ${fallFt} ft! ${dmgRes.finalDamage} Bludgeoning`,
      color: '#ef4444'
    });
    io.emit('logMessage', {
      message: `⬇️ [${logPrefix} — ${desc.name}]: Fell ${fromLbl} (${reason})! ${dmgRes.formula} → ${dmgRes.finalDamage} Bludgeoning damage${dmgRes.appliesProne ? ' + Prone' : ''}.`,
      color: '#ef4444',
      fromStructured: true
    });
    emitCombatLog({
      category: 'damage',
      summary: `⬇️ ${desc.name}: Fell ${fallFt} ft (${dmgRes.finalDamage} Bludgeoning)`,
      badge: dmgRes.finalDamage === 0 && dmgRes.diceCount > 0 ? 'IMMUNE' : null,
          badgeCode: dmgRes.finalDamage === 0 && dmgRes.diceCount > 0 ? 'immune' : null,
      details: {
        actionName: `${logPrefix} (${fromLbl} • ${reason})`,
        rollType: 'auto',
        damageParts: dmgRes.diceCount > 0 ? [{
          label: 'Fall Damage',
          formula: dmgRes.formula,
          raw: dmgRes.rawDamage,
          type: 'bludgeoning',
          multiplier: dmgRes.multiplier,
          final: dmgRes.finalDamage,
          modifierTag: dmgRes.modifierTag
        }] : [],
        totalDamage: dmgRes.finalDamage,
        tempHpAbsorbed: tempAbsorbed,
        hpChange: `${oldHp} → ${hpOutcome.newHp} HP`,
        sideEffects: dmgRes.appliesProne && hpOutcome.newHp > 0 ? ['Prone (Prone)'] : []
      }
    });

    if (state.combatState.active) {
      emitCombatStateScoped(io, state);
    }

    return {
      applied: true,
      ...dmgRes,
      fallHeightFt: fallFt,
      landAltitudeFt: landAltitudeFt ?? 0,
      oldHp,
      newHp: hpOutcome.newHp,
      appliedProne: Boolean(dmgRes.appliesProne && hpOutcome.newHp > 0)
    };
  }

  async function resolveFallingFromFlight(targetType, targetId, { reason = null, rollFn = null } = {}) {
    const desc = resolveTargetDescriptor(targetType, targetId);
    if (!desc) return { fell: false, reason: 'not_found' };
    const guardKey = `${desc.targetType}:${desc.targetId}`;
    if (fallingInFlightSet.has(guardKey)) return { fell: false, reason: 'reentrant_guard' };

    const curAlt = getEntityAltitude(desc.targetType, desc.targetId);
    const groundElev = getEntityGroundElevation(desc.targetType, desc.targetId, { mode: 'fall', currentAltitude: curAlt });
    const ent = desc.entity || desc.combatant || {};
    const effList = getTokenActiveEffects(desc.targetType, desc.targetId);
    const ds = getEntityDeathSaves(desc.targetType, desc.targetId);
    const altitudeLocked = Boolean(desc.marker?.altitudeLocked ?? desc.player?.altitudeLocked ?? desc.combatant?.altitudeLocked ?? ent.altitudeLocked);

    const check = shouldFallFromFlight({
      altitude: curAlt,
      groundElevationFt: groundElev,
      entity: ent,
      activeEffects: effList,
      deathSaves: ds,
      altitudeLocked
    });
    if (!check.shouldFall) {
      return { fell: false, reason: check.reason };
    }

    const fallHeight = Math.max(0, curAlt - groundElev);
    if (fallHeight <= 0) {
      return { fell: false, reason: 'on_ground' };
    }

    fallingInFlightSet.add(guardKey);
    try {
      const fallReasonText = reason || check.reasonLabel || 'Flight interrupted';
      const res = await applyFallDamageToEntity(desc.targetType, desc.targetId, fallHeight, {
        fromAltitudeFt: curAlt,
        landAltitudeFt: groundElev,
        reason: fallReasonText,
        rollFn,
        logPrefix: 'Fall Damage'
      });

      return {
        fell: true,
        fromAltitudeFt: curAlt,
        groundElevationFt: groundElev,
        fallHeightFt: fallHeight,
        reason: check.reason,
        ...res
      };
    } finally {
      fallingInFlightSet.delete(guardKey);
    }
  }

  function findConcentrationOwnerByConcId(concId) {
    if (!concId) return null;
    for (const [mid, m] of Object.entries(state.markers)) {
      if (m && m.concentration && m.concentration.id === concId) {
        return { desc: resolveTargetDescriptor('marker', mid), conc: m.concentration };
      }
    }
    for (const [sid, p] of Object.entries(state.players)) {
      const pConc = p?.concentration || p?.character?.concentration;
      if (p && pConc && pConc.id === concId) {
        const tId = p.character?.id || sid;
        return { desc: resolveTargetDescriptor('character', tId), conc: pConc };
      }
    }
    if (Array.isArray(state.combatState.combatants)) {
      for (const c of state.combatState.combatants) {
        if (c && c.concentration && c.concentration.id === concId) {
          const tType = c.isMarker ? 'marker' : 'character';
          const tId = c.isMarker ? c.id : (c.characterId || c.id);
          return { desc: resolveTargetDescriptor(tType, tId), conc: c.concentration };
        }
      }
    }
    return null;
  }

  function checkAndCleanupOrphanedConcentration(concId, reasonLabel = 'No active targets remaining') {
    if (!concId || cleaningConcentrationIds.has(concId)) return false;
    const owner = findConcentrationOwnerByConcId(concId);
    if (!owner || !owner.desc || !owner.conc) return false;

    const { desc: casterDesc, conc: casterConc } = owner;
    const activeLinks = [];
    const seenSig = new Set();

    const scanEntityEffects = (tType, tId, list) => {
      if (!Array.isArray(list) || list.length === 0) return;
      const ds = getEntityDeathSaves(tType, tId);
      if (ds && ds.status === DEATH_STATUSES.DEAD) return;
      list.forEach(eff => {
        if (eff && eff.linkedConcentrationId === concId) {
          const sig = `${tType}:${tId}:${eff.id}`;
          if (!seenSig.has(sig)) {
            seenSig.add(sig);
            activeLinks.push({ targetType: tType, targetId: tId, conditionId: eff.id });
          }
        }
      });
    };

    Object.values(state.markers).forEach(m => {
      if (m) scanEntityEffects('marker', m.id, m.activeEffects);
    });
    Object.values(state.players).forEach(p => {
      if (p) {
        const tId = p.character?.id || p.id;
        scanEntityEffects('character', tId, p.activeEffects || p.character?.activeEffects);
      }
    });
    if (Array.isArray(state.combatState.combatants)) {
      state.combatState.combatants.forEach(c => {
        if (!c) return;
        const tType = c.isMarker ? 'marker' : 'character';
        const tId = c.isMarker ? c.id : (c.characterId || c.id);
        scanEntityEffects(tType, tId, c.activeEffects);
      });
    }

    if (activeLinks.length > 0) {
      const prevLen = Array.isArray(casterConc.linkedTargets) ? casterConc.linkedTargets.length : 0;
      casterConc.linkedTargets = activeLinks;
      casterConc.hasLinkedTargets = true;
      if (prevLen !== activeLinks.length) {
        setCombatantConcentration(casterDesc.targetType, casterDesc.targetId, casterConc);
      }
      return false;
    }

    // Alana veya çağrıya bağlı (terrain/summon/self aura) odaklanmalarda aktif saha nesnesi duruyorsa düşürme
    if (casterConc.isAreaOrSelf) {
      const hasSpawnedIds = Array.isArray(casterConc.spawnedMarkerIds) && casterConc.spawnedMarkerIds.length > 0;
      const anySpawnAlive = hasSpawnedIds
        ? casterConc.spawnedMarkerIds.some(id => Boolean(state.markers[id]))
        : true;
      if (anySpawnAlive) {
        if (Array.isArray(casterConc.linkedTargets) && casterConc.linkedTargets.length > 0) {
          casterConc.linkedTargets = [];
          setCombatantConcentration(casterDesc.targetType, casterDesc.targetId, casterConc);
        }
        return false;
      }
    }

    if (!(casterConc.hasLinkedTargets || casterConc.targetBound)) {
      return false;
    }

    cleaningConcentrationIds.add(concId);
    try {
      setCombatantConcentration(casterDesc.targetType, casterDesc.targetId, null);
      io.emit('statusFloatingText', {
        targetType: casterDesc.targetType,
        targetId: casterDesc.targetId,
        eventType: 'concentration_end',
        text: `🔮 Concentration Ended (${casterConc.spellName})`,
        color: '#94a3b8'
      });
      io.emit('logMessage', {
        message: `🔮 [${casterDesc.name}] Concentration ended (${casterConc.spellName} — ${reasonLabel}).`,
        color: '#94a3b8'
      });
    } finally {
      cleaningConcentrationIds.delete(concId);
    }
    return true;
  }

  /**
   * Hedefe durum efekti ekler veya günceller (4. Aşama kanonik tekilleştirme + Concentration bağı ile).
   */
  function applyStatusEffectToTarget(targetType, targetId, effect) {
    if (!effect || !targetId) return false;

    const currentEffects = getTokenActiveEffects(targetType, targetId);
    const hasUnstoppable = currentEffects.some(e => e.effects?.unstoppable);

    const effectInput = JSON.parse(JSON.stringify(effect));
    const preNormalized = createConditionInstance(effectInput);

    // Eşya Durum Bağışıklığı Kontrolü (DM Override veya eşyanın kendi pasifi değilse engelle)
    const immDesc = resolveTargetDescriptor(targetType, targetId);
    const dmOverrideImmunity = Boolean(effect.dmOverride || effect.force);
    const isSelfItemPassive = typeof effectInput.source === 'string' && effectInput.source.startsWith('item:');
    if (!dmOverrideImmunity && !isSelfItemPassive && immDesc) {
      const immEntity = {
        ...(immDesc.combatant || {}),
        ...(immDesc.entity || {}),
        ...(immDesc.character || {}),
        ...(immDesc.marker || {})
      };
      const immCheck = checkItemConditionImmunity(immEntity, preNormalized, state.bg3Items || []);
      if (immCheck.immune) {
        io.emit('logMessage', {
          message: `🛡 [${immDesc.name || 'Target'}] ${immCheck.itemName} sayesinde [${preNormalized.label || preNormalized.name}] is IMMUNE to`,
          color: '#38bdf8'
        });
        io.emit('itemEffectTriggered', {
          targetType: immDesc.targetType || targetType,
          targetId: immDesc.targetId || targetId,
          itemId: immCheck.itemId,
          itemName: immCheck.itemName,
          label: `${preNormalized.label || preNormalized.name} Immunity`,
          trigger: 'immunity',
          eventType: 'immune_block',
          sfxCue: 'immune_block',
          status: 'immune',
          floatingText: `🛡 Immune (${immCheck.itemName})`,
          color: '#38bdf8'
        });
        return false;
      }
    }

    // Felç bağışıklığı kontrolü
    if ((preNormalized.effects?.paralyzed || effectInput.effects?.paralyzed) && hasUnstoppable) {
      if (effectInput.effects) delete effectInput.effects.paralyzed;
      if (resolveConditionKey(effectInput) === 'paralyzed') {
        io.emit('logMessage', { message: `🦏 Unstoppable: ${preNormalized.label || 'Paralysis'} blocked by immunity!`, color: '#e67e22' });
        return false;
      }
      io.emit('logMessage', { message: `🦏 Unstoppable: Paralysis inside ${effectInput.name || preNormalized.label || 'Effect'} blocked by immunity!`, color: '#e67e22' });
    }

    let effectToApply = null;
    let wasRefreshed = false;
    const replacedConcIds = new Set();

    // Token üzerinde kanonik tekilleştirme ile kaydet (aynı key/alias varsa kopya açmaz, Math.max ile süreyi yeniler)
    if (targetType === 'marker' && state.markers[targetId]) {
      const upRes = upsertConditionInList(state.markers[targetId].activeEffects || [], effectInput);
      state.markers[targetId].activeEffects = upRes.list;
      effectToApply = upRes.applied;
      wasRefreshed = upRes.refreshed;
      upRes.replacedConcentrationIds.forEach(cid => replacedConcIds.add(cid));
      emitMarkerEventScoped(io, state, 'updateMarkerData', state.markers[targetId]);
    } else {
      const playerEntry = Object.entries(state.players).find(
        ([, p]) => p.id === targetId || (p.character && p.character.id === targetId)
      );
      if (playerEntry) {
        const [socketId, p] = playerEntry;
        const baseList = Array.isArray(p.activeEffects) ? p.activeEffects : (p.character?.activeEffects || []);
        const upRes = upsertConditionInList(baseList, effectInput);
        p.activeEffects = upRes.list;
        if (p.character) {
          p.character.activeEffects = [...upRes.list];
          p.character.active_conditions = [...upRes.list];
        }
        effectToApply = upRes.applied;
        wasRefreshed = upRes.refreshed;
        upRes.replacedConcentrationIds.forEach(cid => replacedConcIds.add(cid));
        io.emit('tokenEffectsUpdated', { id: socketId, characterId: p.character?.id, activeEffects: p.activeEffects });
      }
    }

    // Savaşçı listesinde güncelle + aksiyon/hareket kilitlerini senkronize et
    if (state.combatState.active) {
      const c = state.combatState.combatants.find(item => item.id === targetId || String(item.characterId || '') === String(targetId));
      if (c) {
        const upCombat = upsertConditionInList(c.activeEffects || [], effectToApply || effectInput);
        c.activeEffects = upCombat.list;
        if (!effectToApply) {
          effectToApply = upCombat.applied;
          wasRefreshed = upCombat.refreshed;
        }
        upCombat.replacedConcentrationIds.forEach(cid => replacedConcIds.add(cid));
        syncCombatantResourcesAfterConditionChange(targetId, c.activeEffects);
        emitCombatStateScoped(io, state);
      }
    }

    if (!effectToApply) {
      effectToApply = preNormalized;
    }

    // Concentration link kaydı (varsa)
    if (effectToApply.linkedConcentrationId && effectToApply.sourceTokenId) {
      const casterConc = getCombatantConcentration(effectToApply.sourceType || null, effectToApply.sourceTokenId);
      if (casterConc && casterConc.id === effectToApply.linkedConcentrationId) {
        if (!Array.isArray(casterConc.linkedTargets)) casterConc.linkedTargets = [];
        casterConc.hasLinkedTargets = true;
        if (!casterConc.isAreaOrSelf) casterConc.targetBound = true;
        const existingIdx = casterConc.linkedTargets.findIndex(
          t => String(t.targetId) === String(targetId) && String(t.targetType) === String(targetType)
        );
        if (existingIdx >= 0) {
          casterConc.linkedTargets[existingIdx] = { targetType, targetId, conditionId: effectToApply.id };
        } else {
          casterConc.linkedTargets.push({ targetType, targetId, conditionId: effectToApply.id });
        }
        setCombatantConcentration(effectToApply.sourceType || null, effectToApply.sourceTokenId, casterConc);
      }
    }

    replacedConcIds.forEach(oldConcId => {
      checkAndCleanupOrphanedConcentration(oldConcId, 'Effect on target was replaced');
    });

    const targetName = resolveTargetDescriptor(targetType, targetId)?.name || 'Target';
    io.emit('logMessage', {
      message: `${effectToApply.icon || '✨'} [${effectToApply.label || effectToApply.name}]: ${wasRefreshed ? 'Refreshed on' : 'Applied to'} ${targetName} (${effectToApply.duration ? effectToApply.duration + ' Rounds' : 'Permanent (∞)'}).`,
      color: '#e5c158'
    });

    // Incapacitated / Stunned / Paralyzed / Lethargic durumları odaklanmayı anında bozar!
    if (doesConditionBreakConcentration(effectToApply)) {
      breakConcentration(targetType, targetId, { reason: `${effectToApply.label || effectToApply.name} durumu nedeniyle odak bozuldu` });
    }

    // Havadayken yere düşme veya kontrol kaybı (Prone/Stunned/Paralyzed/Unconscious/Restrained) -> Düşme
    const effKey = String(effectToApply.key || resolveConditionKey(effectToApply) || '').toLowerCase();
    const effFlags = effectToApply.effects || {};
    if (!effectInput.skipFallCheck && (
      FALL_TRIGGER_CONDITION_KEYS.includes(effKey) ||
      effFlags.prone || effFlags.stunned || effFlags.paralyzed || effFlags.unconscious || effFlags.restrained || effFlags.immobilized || effFlags.noMovement
    )) {
      const curFallAlt = getEntityAltitude(targetType, targetId);
      const curGroundElev = getEntityGroundElevation(targetType, targetId, { mode: 'fall', currentAltitude: curFallAlt });
      if (curFallAlt > curGroundElev) {
        Promise.resolve(resolveFallingFromFlight(targetType, targetId, {
          reason: effectToApply.label || effectToApply.name || effKey
        })).catch(err => console.error('Düşme tetikleme hatası:', err));
      }
    }

    return effectToApply;
  }

  /**
   * Hedef üzerinden durum efektini kaldırır ve varsa hedefe bağlı Concentration durumunu kontrol eder.
   */
  function removeStatusEffectFromTarget(targetType, targetId, effectId, options = {}) {
    if (!targetId || !effectId) return false;

    let effectName = 'Effect';
    let targetName = 'Target';
    const removedConcIds = new Set();
    const isMatch = (e) => e.id === effectId || (options.matchByKey && (e.key === effectId || resolveConditionKey(e) === effectId));
    const recordRemoved = (list) => {
      if (!Array.isArray(list)) return;
      list.forEach(e => {
        if (!e) return;
        if (effectId === 'all' || isMatch(e)) {
          if (e.linkedConcentrationId) removedConcIds.add(e.linkedConcentrationId);
        }
      });
    };

    const isMarker = targetType === 'marker' || (!targetType && !!state.markers[targetId]) || (targetType !== 'character' && targetType !== 'player' && !!state.markers[targetId]);

    if (isMarker && state.markers[targetId]) {
      targetName = state.markers[targetId].name || 'Token';
      if (!state.markers[targetId].activeEffects) state.markers[targetId].activeEffects = [];
      recordRemoved(state.markers[targetId].activeEffects);

      if (effectId === 'all') {
        state.markers[targetId].activeEffects = [];
      } else {
        const eff = state.markers[targetId].activeEffects.find(isMatch);
        if (eff) effectName = eff.label || eff.name;
        state.markers[targetId].activeEffects = state.markers[targetId].activeEffects.filter(e => !isMatch(e));
      }
      emitMarkerEventScoped(io, state, 'updateMarkerData', state.markers[targetId]);
    } else {
      const playerEntry = Object.entries(state.players).find(
        ([, p]) => p.id === targetId || (p.character && p.character.id === targetId)
      );
      if (playerEntry) {
        const [socketId, p] = playerEntry;
        targetName = p.character?.name || p.username || 'Player';
        recordRemoved(p.activeEffects || p.character?.activeEffects);

        if (effectId === 'all') {
          p.activeEffects = [];
          if (p.character) {
            p.character.activeEffects = [];
            p.character.active_conditions = [];
          }
        } else {
          if (p.activeEffects) {
            const eff = p.activeEffects.find(isMatch);
            if (eff) effectName = eff.label || eff.name;
            p.activeEffects = p.activeEffects.filter(e => !isMatch(e));
          }
          if (p.character && p.character.activeEffects) {
            p.character.activeEffects = p.character.activeEffects.filter(e => !isMatch(e));
            p.character.active_conditions = [...p.character.activeEffects];
          }
        }
        io.emit('tokenEffectsUpdated', { id: socketId, characterId: p.character?.id, activeEffects: p.activeEffects || [] });
      }
    }

    if (state.combatState.active) {
      const c = state.combatState.combatants.find(item => item.id === targetId || String(item.characterId || '') === String(targetId));
      if (c && c.activeEffects) {
        recordRemoved(c.activeEffects);
        if (effectId === 'all') {
          c.activeEffects = [];
        } else {
          const eff = c.activeEffects.find(isMatch);
          if (eff) effectName = eff.label || eff.name;
          c.activeEffects = c.activeEffects.filter(e => !isMatch(e));
        }
        syncCombatantResourcesAfterConditionChange(targetId, c.activeEffects);
        emitCombatStateScoped(io, state);
      }
    }

    if (!options.silent) {
      if (effectId === 'all') {
        io.emit('logMessage', {
          message: `✨ [${targetName}]: All conditions removed.`,
          color: '#95a5a6'
        });
      } else {
        io.emit('logMessage', {
          message: `✨ [${effectName}]: Removed from ${targetName}.`,
          color: '#95a5a6'
        });
      }
    }

    if (!options.skipOrphanConcentrationCheck && removedConcIds.size > 0) {
      removedConcIds.forEach(concId => {
        checkAndCleanupOrphanedConcentration(concId, `${effectName} ended on ${targetName}`);
      });
    }

    // Havadayken `flying` durumu kalktıysa ve doğuştan `can_fly` yoksa düşme kontrolü
    if (!options.skipFallCheck) {
      const remAlt = getEntityAltitude(targetType, targetId);
      const remGround = getEntityGroundElevation(targetType, targetId, { mode: 'fall', currentAltitude: remAlt });
      if (remAlt > remGround) {
        Promise.resolve(resolveFallingFromFlight(targetType, targetId, {
          reason: `${effectName} sona erdi`
        })).catch(err => console.error('Uçuş bitişi düşme hatası:', err));
      }
    }

    return true;
  }

  /**
   * Tek Odak Kuralı: Yeni odaklanma büyüsü başlatır; varsa önceki odaklanmayı ve ona bağlı tüm hedeflerdeki condition'ları temizler.
   */
  function startConcentration({
    casterType,
    casterId,
    spellName,
    spellId = null,
    castBatchId = null,
    linkedTargets = [],
    targetBound = false,
    isAreaOrSelf = false,
    spawnedMarkerIds = []
  }) {
    if (!casterId) return null;
    const desc = resolveTargetDescriptor(casterType, casterId);
    if (!desc) return null;

    const existing = getCombatantConcentration(desc.targetType, desc.targetId);
    if (existing) {
      if (castBatchId && existing.castBatchId && existing.castBatchId === castBatchId) {
        if (isAreaOrSelf && !existing.isAreaOrSelf) {
          existing.isAreaOrSelf = true;
        }
        if (Array.isArray(spawnedMarkerIds) && spawnedMarkerIds.length > 0) {
          existing.spawnedMarkerIds = Array.from(new Set([...(existing.spawnedMarkerIds || []), ...spawnedMarkerIds]));
        }
        setCombatantConcentration(desc.targetType, desc.targetId, existing);
        return existing;
      }
      breakConcentration(desc.targetType, desc.targetId, {
        reason: `New concentration spell (${spellName})`
      });
    }

    const initLinks = Array.isArray(linkedTargets) ? [...linkedTargets] : [];
    const newConc = {
      id: 'conc_' + Date.now().toString(36) + '_' + Math.floor(Math.random() * 10000),
      spellName: spellName || 'Concentration Spell',
      spellId: spellId || null,
      castBatchId: castBatchId || null,
      startedRound: state.combatState.round || 1,
      linkedTargets: initLinks,
      hasLinkedTargets: initLinks.length > 0,
      targetBound: Boolean(targetBound || initLinks.length > 0),
      isAreaOrSelf: Boolean(isAreaOrSelf),
      spawnedMarkerIds: Array.isArray(spawnedMarkerIds) ? [...spawnedMarkerIds] : []
    };

    setCombatantConcentration(desc.targetType, desc.targetId, newConc);
    io.emit('statusFloatingText', {
      targetType: desc.targetType,
      targetId: desc.targetId,
      text: `🔮 Odak: ${newConc.spellName}`,
      color: '#a855f7'
    });
    io.emit('logMessage', {
      message: `🔮 [${desc.name}] is now concentrating on: ${newConc.spellName}`,
      color: '#a855f7'
    });
    return newConc;
  }

  /**
   * Odaklanmayı bozar ve linkedConcentrationId taşıyan tüm hedef token'lardaki durumları (ve Haste->Lethargic cezasını) temizler.
   */
  function breakConcentration(casterType, casterId, options = {}) {
    if (!casterId) return false;
    const desc = resolveTargetDescriptor(casterType, casterId);
    const oldConc = desc ? getCombatantConcentration(desc.targetType, desc.targetId) : null;
    if (!oldConc) return false;

    const concId = oldConc.id;
    cleaningConcentrationIds.add(concId);
    setCombatantConcentration(desc.targetType, desc.targetId, null);

    if (!options.silent) {
      io.emit('statusFloatingText', {
        targetType: desc.targetType,
        targetId: desc.targetId,
        text: 'Concentration Broken!',
        color: '#ef4444'
      });
      io.emit('logMessage', {
        message: `💔 [${desc.name}] lost Concentration on ${oldConc.spellName}${options.reason ? ' — ' + options.reason : ''}.`,
        color: '#ef4444'
      });
    }

    const targetsToRemove = [];
    const hastedTargets = [];

    const collectFromList = (tType, tId, list) => {
      if (!Array.isArray(list)) return;
      list.forEach(eff => {
        if (eff && eff.linkedConcentrationId === concId) {
          targetsToRemove.push({ targetType: tType, targetId: tId, effectId: eff.id });
          if (eff.key === 'hasted' || eff.effects?.hasted || eff.effects?.onBreakApplyConditionKey === 'lethargic') {
            hastedTargets.push({ targetType: tType, targetId: tId });
          }
        }
      });
    };

    Object.values(state.markers).forEach(m => {
      if (m) collectFromList('marker', m.id, m.activeEffects);
    });
    Object.values(state.players).forEach(p => {
      if (p) {
        const tId = p.character?.id || p.id;
        collectFromList('character', tId, p.activeEffects || p.character?.activeEffects);
      }
    });
    if (Array.isArray(state.combatState.combatants)) {
      state.combatState.combatants.forEach(c => {
        const tType = c.isMarker ? 'marker' : 'character';
        const tId = c.isMarker ? c.id : (c.characterId || c.id);
        collectFromList(tType, tId, c.activeEffects);
      });
    }

    const seenRemovals = new Set();
    try {
      targetsToRemove.forEach(item => {
        const sig = `${item.targetType}:${item.targetId}:${item.effectId}`;
        if (seenRemovals.has(sig)) return;
        seenRemovals.add(sig);
        removeStatusEffectFromTarget(item.targetType, item.targetId, item.effectId, { silent: true, skipOrphanConcentrationCheck: true });
      });

      const seenHasted = new Set();
      hastedTargets.forEach(ht => {
        const sig = `${ht.targetType}:${ht.targetId}`;
        if (seenHasted.has(sig)) return;
        seenHasted.add(sig);
        applyStatusEffectToTarget(ht.targetType, ht.targetId, {
          key: 'lethargic',
          duration: 1,
          tickTiming: 'turn_end',
          spellName: oldConc.spellName
        });
        io.emit('statusFloatingText', {
          targetType: ht.targetType,
          targetId: ht.targetId,
          text: '😴 Bitkin (Haste Bozuldu)',
          color: '#f59e0b'
        });
      });

      // Büyüye bağlı geçici saha nesnesi / çağrı varsa temizle
      if (Array.isArray(oldConc.spawnedMarkerIds) && oldConc.spawnedMarkerIds.length > 0) {
        oldConc.spawnedMarkerIds.forEach(mid => {
          if (state.markers[mid] && state.markers[mid].objectType === 'terrain') {
            delete state.markers[mid];
            io.emit('removeMarker', mid);
          }
        });
      }

      // Odaklanmaya bağlı yetenek auralarını temizle
      removeGrantedAurasByConcentration(concId);
    } finally {
      cleaningConcentrationIds.delete(concId);
    }

    if (state.combatState.active) {
      emitCombatStateScoped(io, state);
    }
    return true;
  }

  /**
   * Hasar alan hedef odaklanıyorsa otomatik CON Save (DC = Math.max(10, floor(dmg/2))) atar;
   * 0 HP durumunda doğrudan bozar.
   */
  function checkConcentrationOnDamage(targetType, targetId, damageTaken, options = {}) {
    const dmg = Math.max(0, Number(damageTaken) || 0);
    if (dmg <= 0 || !targetId) return null;

    const desc = resolveTargetDescriptor(targetType, targetId);
    if (!desc) return null;
    const conc = getCombatantConcentration(desc.targetType, desc.targetId);
    if (!conc) return null;

    const hp = desc.isMarker
      ? (desc.marker?.hp ?? desc.combatant?.hpCurrent)
      : (desc.character?.current_hp ?? desc.combatant?.hpCurrent);

    if (hp != null && hp <= 0) {
      breakConcentration(desc.targetType, desc.targetId, { reason: '0 HP (Unconscious / Dead)' });
      return { broke: true, autoFailZeroHp: true, dc: Math.max(10, Math.floor(dmg / 2)), spellName: conc.spellName };
    }

    const mode = state.combatState.concentrationMode || 'auto';
    const dc = Math.max(10, Math.floor(dmg / 2));
    if (mode === 'manual' && !options.forceAuto) {
      io.emit('concentrationCheckPrompt', {
        targetType: desc.targetType,
        targetId: desc.targetId,
        targetName: desc.name,
        spellName: conc.spellName,
        damageTaken: dmg,
        dc
      });
      io.emit('logMessage', {
        message: `🎲 [DM Check]: ${desc.name} (${conc.spellName}) took ${dmg} damage — awaiting Concentration Save DC ${dc}.`,
        color: '#f59e0b'
      });
      return { pendingManual: true, broke: false, dc, spellName: conc.spellName };
    }

    const ent = desc.entity || desc.combatant || {};
    const conScore = Number(
      ent.effectiveStats?.effectiveAbilities?.con
      ?? ent.stats?.con
      ?? ent.con
      ?? 10
    );
    const conMod = getAbilityModifier(conScore);
    const rawProfs = ent.saving_throw_proficiencies || ent.savingThrowProficiencies || [];
    const conSaveProficient = Array.isArray(rawProfs)
      ? rawProfs.some(p => String(p).toUpperCase() === 'CON')
      : Boolean(rawProfs && (rawProfs.con || rawProfs.CON));
    const profBonus = getProficiencyBonus(ent.level || desc.combatant?.level || 1);
    const activeConditions = getTokenActiveEffects(desc.targetType, desc.targetId);
    const computedD20Rolls = Array.isArray(options.d20Rolls)
      ? options.d20Rolls
      : (typeof options.rollFn === 'function'
        ? [Math.floor(options.rollFn() * 20) + 1, Math.floor(options.rollFn() * 20) + 1]
        : undefined);

    const rollRes = rollConcentrationSave({
      damageTaken: dmg,
      conMod,
      conSaveProficient,
      proficiencyBonus: profBonus,
      activeConditions,
      d20Rolls: computedD20Rolls,
      fixedBlessRoll: options.fixedBlessRoll,
      fixedBaneRoll: options.fixedBaneRoll
    });

    const rollModeLabel = rollRes.hasAdvantage ? ' (Adv)' : (rollRes.hasDisadvantage ? ' (Disadv)' : '');
    const extraParts = [
      `d20[${rollRes.d20Rolls.join(',')}→${rollRes.chosenRoll}]${rollModeLabel}`,
      `${conMod >= 0 ? '+' : ''}${conMod} CON`
    ];
    if (rollRes.profApplied > 0) extraParts.push(`+${rollRes.profApplied} Prof`);
    if (rollRes.bonusDetails && rollRes.bonusDetails.length > 0) extraParts.push(rollRes.bonusDetails.join(' '));

    if (rollRes.success) {
      io.emit('statusFloatingText', {
        targetType: desc.targetType,
        targetId: desc.targetId,
        eventType: 'concentration_saved',
        text: 'Concentration Maintained',
        color: '#38bdf8'
      });
      io.emit('logMessage', {
        message: `🔮 [${desc.name}] Concentration Maintained (${conc.spellName})! Damage: ${dmg} → CON Save DC ${rollRes.dc}: ${extraParts.join(' ')} = ${rollRes.total}`,
        color: '#38bdf8',
        fromStructured: true
      });
      emitCombatLog({
        category: 'concentration',
        summary: `🔮 ${desc.name}: Concentration Maintained (${conc.spellName})`,
        badge: 'CONC',
        badgeCode: 'concentration',
        details: {
          actionName: conc.spellName || 'Concentration',
          rollType: 'concentration',
          rollBreakdown: `${extraParts.join(' ')} = ${rollRes.total} vs DC ${rollRes.dc}`,
          advantageState: rollRes.hasAdvantage ? 'advantage' : (rollRes.hasDisadvantage ? 'disadvantage' : 'normal'),
          sideEffects: [`Damage taken: ${dmg} → DC ${rollRes.dc} succeeded`]
        }
      });
      return { broke: false, spellName: conc.spellName, ...rollRes };
    } else {
      io.emit('logMessage', {
        message: `💔 [${desc.name}] Concentration Save Failed (${conc.spellName})! Damage: ${dmg} → CON Save DC ${rollRes.dc}: ${extraParts.join(' ')} = ${rollRes.total}`,
        color: '#ef4444',
        fromStructured: true
      });
      emitCombatLog({
        category: 'concentration',
        summary: `💔 ${desc.name}: Concentration Broken (${conc.spellName})`,
        badge: 'CONC',
        badgeCode: 'concentration',
        details: {
          actionName: conc.spellName || 'Concentration',
          rollType: 'concentration',
          rollBreakdown: `${extraParts.join(' ')} = ${rollRes.total} vs DC ${rollRes.dc}`,
          advantageState: rollRes.hasAdvantage ? 'advantage' : (rollRes.hasDisadvantage ? 'disadvantage' : 'normal'),
          sideEffects: [`Damage taken: ${dmg} → DC ${rollRes.dc} failed, spell ended`]
        }
      });
      breakConcentration(desc.targetType, desc.targetId, {
        reason: `Failed CON Save DC ${rollRes.dc} (${rollRes.total})`
      });
      return { broke: true, spellName: conc.spellName, ...rollRes };
    }
  }

  /**
   * Prone (Yere Düşmüş) durumundan kalkmak için yarım hareket harcar ve prone'u siler.
   */
  function standUpFromProne(combatantOrType, maybeTargetId = null) {
    let c = null;
    if (combatantOrType && typeof combatantOrType === 'object') {
      c = combatantOrType;
    } else if (maybeTargetId) {
      c = state.combatState.combatants.find(
        item => item.id === maybeTargetId || String(item.characterId || '') === String(maybeTargetId)
      );
    }
    if (!c) return { ok: false, error: 'Combatant not found.' };

    const targetType = c.isMarker ? 'marker' : 'character';
    const targetId = c.isMarker ? c.id : (c.characterId || c.id);
    const activeEffects = getTokenActiveEffects(targetType, targetId);
    const standCheck = getStandUpCost(c.turnResources, activeEffects);
    if (!standCheck.hasProne) {
      return { ok: false, error: 'Token is not Prone.' };
    }
    if (!standCheck.canStandUp) {
      return {
        ok: false,
        error: standCheck.immobilized
          ? 'Cannot stand up because Movement is completely blocked.'
          : `Standing up requires at least ${standCheck.cost} ft of Movement (Current: ${standCheck.currentMove} ft).`
      };
    }

    if (c.turnResources && c.turnResources.movement) {
      c.turnResources.movement.current = standCheck.remainingAfter;
    }

    const proneEffects = activeEffects.filter(e => e && (e.key === 'prone' || e.effects?.prone));
    proneEffects.forEach(pe => {
      removeStatusEffectFromTarget(targetType, targetId, pe.id, { silent: true });
    });

    io.emit('statusFloatingText', {
      targetType,
      targetId,
      text: `🤸 Stood Up (-${standCheck.cost} ft)`,
      color: '#10b981'
    });
    io.emit('logMessage', {
      message: `🤸 [${c.name}] stood up (-${standCheck.cost} ft Movement; remaining: ${standCheck.remainingAfter} ft).`,
      color: '#10b981'
    });
    if (state.combatState.active) {
      emitCombatStateScoped(io, state);
    }
    return { ok: true, cost: standCheck.cost, remainingMovement: standCheck.remainingAfter };
  }

  function ensureAliveStateWhenPositiveHp(targetType, targetId, currentHp, options = {}) {
    if (currentHp === null || currentHp === undefined || !Number.isFinite(Number(currentHp)) || Number(currentHp) <= 0) {
      return false;
    }
    const desc = resolveTargetDescriptor(targetType, targetId);
    if (!desc) return false;

    const aliveDs = createDefaultDeathSaves(DEATH_STATUSES.ALIVE);
    let wasDeadOrDown = false;

    if (desc.marker) {
      if (
        desc.marker.isDead ||
        (desc.marker.death_saves && desc.marker.death_saves.status !== DEATH_STATUSES.ALIVE) ||
        (desc.marker.deathSaves && desc.marker.deathSaves.status !== DEATH_STATUSES.ALIVE)
      ) {
        wasDeadOrDown = true;
      }
      desc.marker.death_saves = aliveDs;
      desc.marker.deathSaves = aliveDs;
      desc.marker.isDead = false;
    } else if (desc.player) {
      if (
        desc.player.isDead ||
        (desc.player.death_saves && desc.player.death_saves.status !== DEATH_STATUSES.ALIVE) ||
        (desc.player.deathSaves && desc.player.deathSaves.status !== DEATH_STATUSES.ALIVE) ||
        (desc.character?.death_saves && desc.character.death_saves.status !== DEATH_STATUSES.ALIVE) ||
        (desc.character?.deathSaves && desc.character.deathSaves.status !== DEATH_STATUSES.ALIVE)
      ) {
        wasDeadOrDown = true;
      }
      desc.player.death_saves = aliveDs;
      desc.player.deathSaves = aliveDs;
      desc.player.isDead = false;
      if (desc.character) {
        desc.character.death_saves = aliveDs;
        desc.character.deathSaves = aliveDs;
        desc.character.isDead = false;
      }
    }

    if (desc.combatant) {
      if (desc.combatant.isDead || (desc.combatant.deathSaves && desc.combatant.deathSaves.status !== DEATH_STATUSES.ALIVE)) {
        wasDeadOrDown = true;
      }
      desc.combatant.deathSaves = aliveDs;
      desc.combatant.death_saves = aliveDs;
      desc.combatant.isDead = false;
    }

    const curEffects = getTokenActiveEffects(desc.targetType, desc.targetId);
    const hasDeadOrUnconscious = Array.isArray(curEffects) && curEffects.some(e => {
      if (!e) return false;
      const k = e.key || resolveConditionKey(e);
      return k === 'unconscious' || k === 'dead' || Boolean(e.effects?.unconscious);
    });
    if (hasDeadOrUnconscious) {
      wasDeadOrDown = true;
      removeConditionsByKey(desc.targetType, desc.targetId, ['unconscious', 'dead']);
    }

    if (desc.combatant) {
      desc.combatant.activeEffects = getTokenActiveEffects(desc.targetType, desc.targetId);
      syncCombatantResourcesAfterConditionChange(desc.targetId, desc.combatant.activeEffects);
    }

    if (options.emitUpdates !== false) {
      if (desc.marker) {
        emitMarkerEventScoped(io, state, 'updateMarkerData', desc.marker);
      } else if (desc.player) {
        io.emit('characterUpdated', {
          id: desc.socketId,
          characterId: desc.character?.id || desc.targetId,
          updates: {
            current_hp: Number(currentHp),
            hp_current: Number(currentHp),
            death_saves: aliveDs,
            deathSaves: aliveDs,
            isDead: false,
            activeEffects: desc.player.activeEffects || []
          }
        });
      }
      if (state.combatState.active) {
        emitCombatStateScoped(io, state);
      }
    }

    if (wasDeadOrDown && options.persistDb !== false && !desc.isMarker && (desc.character?.id || desc.targetId)) {
      safeUpdateBg3CharDb(desc.character?.id || desc.targetId, { death_saves: aliveDs });
    }

    return wasDeadOrDown;
  }

  /**
   * Savaşçı can değerini günceller ve değişiklik varsa tüm istemcilere bildirir.
   */
  function syncCombatantHp(id, hpCurrent, hpMax) {
    const aliveDs = createDefaultDeathSaves(DEATH_STATUSES.ALIVE);
    if (hpCurrent !== undefined && hpCurrent !== null && Number(hpCurrent) > 0) {
      if (state.markers[id]) {
        state.markers[id].death_saves = aliveDs;
        state.markers[id].deathSaves = aliveDs;
        state.markers[id].isDead = false;
      } else {
        const pEntry = Object.values(state.players).find(
          p => p && (p.id === id || p.sessionId === id || (p.character && String(p.character.id) === String(id)))
        );
        if (pEntry) {
          pEntry.death_saves = aliveDs;
          pEntry.deathSaves = aliveDs;
          pEntry.isDead = false;
          if (pEntry.character) {
            pEntry.character.death_saves = aliveDs;
            pEntry.character.deathSaves = aliveDs;
            pEntry.character.isDead = false;
          }
        }
      }
    }

    if (!state.combatState.active || !state.combatState.combatants.length) return;
    let changed = false;
    state.combatState.combatants.forEach(c => {
      if (c.id === id || (c.sessionId && c.sessionId === id) || (c.characterId && String(c.characterId) === String(id))) {
        if (hpCurrent !== undefined) c.hpCurrent = hpCurrent;
        if (hpMax !== undefined) c.hpMax = hpMax;
        if (c.hpCurrent !== null && c.hpCurrent !== undefined && Number(c.hpCurrent) > 0) {
          c.deathSaves = aliveDs;
          c.death_saves = aliveDs;
          c.isDead = false;
        } else if (c.deathSaves && typeof c.deathSaves === 'object') {
          c.isDead = c.deathSaves.status === DEATH_STATUSES.DEAD;
        } else {
          const usesDS = shouldUseDeathSaves(c, Boolean(c.isMarker));
          c.isDead = c.hpCurrent !== null && c.hpCurrent <= 0 && !usesDS;
        }
        changed = true;
      }
    });
    if (changed) {
      emitCombatStateScoped(io, state);
    }
  }

  function safeUpdateBg3CharDb(charId, patch, opts = {}) {
    if (!supabase || !charId || !patch || typeof patch !== 'object') return Promise.resolve();
    if (!opts.blocking && persistence && typeof persistence.queueBg3CharacterUpdate === 'function') {
      persistence.queueBg3CharacterUpdate(charId, patch);
      return Promise.resolve();
    }
    const run = (async () => {
      try {
        const { error } = await supabase.from('bg3_characters').update(patch).eq('id', charId);
        if (
          error &&
          /item_ability_uses|column|schema cache/i.test(String(error.message || '')) &&
          Object.prototype.hasOwnProperty.call(patch, 'item_ability_uses')
        ) {
          const { item_ability_uses, ...fallbackPatch } = patch;
          if (Object.keys(fallbackPatch).length > 0) {
            await supabase.from('bg3_characters').update(fallbackPatch).eq('id', charId);
          }
        }
      } catch (err) {
        console.warn('bg3_characters güncelleme uyarısı:', err.message);
      }
    })();
    return opts.blocking ? run : Promise.resolve();
  }

  function applyDirectHpAndTempDeltaToDesc(desc, { healAmount = 0, setTempHp = null, grantTempHp = null, setHp = null } = {}) {
    if (!desc) return null;
    const resolveNextTemp = (oldTemp) => {
      if (setTempHp !== null) return Math.max(0, Number(setTempHp) || 0);
      if (grantTempHp !== null) return Math.max(oldTemp, Math.max(0, Number(grantTempHp) || 0));
      return oldTemp;
    };
    if (desc.marker) {
      const oldHp = Number(desc.marker.hp) || 0;
      const maxHp = Number(desc.marker.maxHp) || oldHp || 10;
      const oldTemp = Number(desc.marker.tempHp) || 0;
      const nextHp = setHp !== null ? clampNumber(setHp, 0, maxHp) : clampNumber(oldHp + healAmount, 0, maxHp);
      const nextTemp = resolveNextTemp(oldTemp);
      desc.marker.hp = nextHp;
      desc.marker.tempHp = nextTemp;
      emitMarkerEventScoped(io, state, 'updateMarkerData', desc.marker);
      if (desc.combatant) {
        desc.combatant.hpCurrent = nextHp;
        desc.combatant.tempHp = nextTemp;
      }
      syncCombatantHp(desc.marker.id, nextHp, maxHp);
      if (nextHp > 0) {
        ensureAliveStateWhenPositiveHp('marker', desc.marker.id, nextHp, { emitUpdates: true, persistDb: false });
      }
      return { oldHp, newHp: nextHp, maxHp, oldTemp, newTemp: nextTemp };
    }
    if (desc.character || desc.player) {
      const charObj = desc.character || desc.player;
      const oldHp = Number(charObj.current_hp ?? charObj.hp_current ?? 0) || 0;
      const maxHp = Number(charObj.max_hp ?? charObj.hp_max ?? 10) || 10;
      const oldTemp = Number(charObj.temp_hp ?? charObj.tempHp ?? 0) || 0;
      const nextHp = setHp !== null ? clampNumber(setHp, 0, maxHp) : clampNumber(oldHp + healAmount, 0, maxHp);
      const nextTemp = resolveNextTemp(oldTemp);
      charObj.current_hp = nextHp;
      charObj.hp_current = nextHp;
      charObj.temp_hp = nextTemp;
      charObj.tempHp = nextTemp;
      if (desc.combatant) {
        desc.combatant.hpCurrent = nextHp;
        desc.combatant.tempHp = nextTemp;
      }
      if (desc.socketId) {
        io.emit('characterUpdated', {
          id: desc.socketId,
          characterId: charObj.id,
          updates: { current_hp: nextHp, hp_current: nextHp, temp_hp: nextTemp, tempHp: nextTemp, max_hp: maxHp, hp_max: maxHp }
        });
      }
      syncCombatantHp(charObj.id || desc.targetId, nextHp, maxHp);
      if (nextHp > 0) {
        ensureAliveStateWhenPositiveHp('character', charObj.id || desc.targetId, nextHp, { emitUpdates: true, persistDb: true });
      }
      return { oldHp, newHp: nextHp, maxHp, oldTemp, newTemp: nextTemp, charId: charObj.id };
    }
    if (desc.combatant) {
      const oldHp = Number(desc.combatant.hpCurrent) || 0;
      const maxHp = Number(desc.combatant.hpMax) || oldHp || 10;
      const oldTemp = Number(desc.combatant.tempHp) || 0;
      const nextHp = setHp !== null ? clampNumber(setHp, 0, maxHp) : clampNumber(oldHp + healAmount, 0, maxHp);
      const nextTemp = resolveNextTemp(oldTemp);
      desc.combatant.hpCurrent = nextHp;
      desc.combatant.tempHp = nextTemp;
      syncCombatantHp(desc.combatant.id, nextHp, maxHp);
      return { oldHp, newHp: nextHp, maxHp, oldTemp, newTemp: nextTemp };
    }
    return null;
  }

  function computeItemDirectDamageOutcome(desc, rawDamage, dmgType) {
    const entity = desc.character || desc.marker || desc.combatant || {};
    const oppEffects = mergeEntityDefensesIntoEffects(entity, getTokenActiveEffects(desc.targetType, desc.targetId));
    const dmgOpts = buildDamageOptionsForType(oppEffects, dmgType);
    let effectiveDmg = Math.max(0, Number(rawDamage) || 0);
    if (dmgOpts.isImmune) effectiveDmg = 0;
    else if (dmgOpts.isVulnerable && !dmgOpts.isResistant) effectiveDmg *= 2;
    else if (dmgOpts.isResistant && !dmgOpts.isVulnerable) effectiveDmg = Math.floor(effectiveDmg / 2);

    const curHp = desc.marker ? (Number(desc.marker.hp) || 0) : (Number(desc.character?.current_hp ?? desc.combatant?.hpCurrent ?? 0) || 0);
    const tempHp = desc.marker ? (Number(desc.marker.tempHp) || 0) : (Number(desc.character?.temp_hp ?? desc.combatant?.tempHp ?? 0) || 0);
    const maxHp = desc.marker ? (Number(desc.marker.maxHp) || curHp || 10) : (Number(desc.character?.max_hp ?? desc.combatant?.hpMax ?? 10) || 10);
    const out = calculateCombatHpOutcome({
      oldHp: curHp,
      oldTempHp: tempHp,
      maxHp,
      damageApplied: effectiveDmg
    });
    return { ...out, curHp, maxHp, appliedDamage: effectiveDmg };
  }

  function syncEntityItemPassiveConditions(targetType, targetId) {
    const desc = resolveTargetDescriptor(targetType, targetId);
    if (!desc) return { changed: false, added: [], removed: [], nextActiveEffects: [] };
    const ent = {
      ...(desc.combatant || {}),
      ...(desc.entity || {}),
      ...(desc.character || {}),
      ...(desc.marker || {})
    };
    const curEffects = getTokenActiveEffects(desc.targetType, desc.targetId);
    const syncOut = computeSyncedPassiveConditions(ent, curEffects, state.bg3Items || []);
    if (!syncOut.changed) return syncOut;

    if (desc.marker) {
      desc.marker.activeEffects = syncOut.nextActiveEffects;
      emitMarkerEventScoped(io, state, 'updateMarkerData', desc.marker);
    } else if (desc.player) {
      desc.player.activeEffects = syncOut.nextActiveEffects;
      if (desc.character) desc.character.activeEffects = syncOut.nextActiveEffects;
      io.emit('tokenEffectsUpdated', {
        id: desc.socketId,
        characterId: desc.character?.id,
        activeEffects: syncOut.nextActiveEffects
      });
    }
    if (desc.combatant) {
      desc.combatant.activeEffects = syncOut.nextActiveEffects;
      syncCombatantResourcesAfterConditionChange(desc.combatant.id, syncOut.nextActiveEffects);
      if (state.combatState.active) emitCombatStateScoped(io, state);
    }

    syncOut.added.forEach(eff => {
      io.emit('logMessage', {
        message: `🔮 [${desc.name}] Passive condition [${eff.label || eff.name}] active from equipped ${eff.sourceItemName || 'Item'}.`,
        color: '#a855f7'
      });
    });
    syncOut.removed.forEach(eff => {
      io.emit('logMessage', {
        message: `🔮 [${desc.name}] Passive condition [${eff.label || eff.name}] removed after unequipping ${eff.sourceItemName || 'Item'}.`,
        color: '#94a3b8'
      });
    });
    return syncOut;
  }

  function applyCustomOrCanonicalStatusEffect(targetType, targetId, ac, context = {}) {
    if (!ac) return null;
    if (ac.customCondition && typeof createCustomConditionInstance === 'function') {
      const customInst = createCustomConditionInstance(ac.customCondition, {
        duration: ac.duration || ac.customCondition.duration || 2,
        sourceTokenId: context.sourceTokenId || null,
        sourceName: context.sourceName || null,
        linkedConcentrationId: context.linkedConcentrationId || null,
        spellName: context.spellName || null
      });
      if (customInst) {
        return applyStatusEffectToTarget(targetType, targetId, customInst);
      }
    }
    if (!ac.key) return null;
    return applyStatusEffectToTarget(targetType, targetId, {
      key: ac.key,
      duration: ac.duration || 1,
      source: context.source || null,
      sourceTokenId: context.sourceTokenId || null,
      sourceType: context.sourceType || null,
      saveAbility: ac.saveAbility || ac.saveStat || null,
      saveDc: ac.saveDc || null,
      repeatSaveTiming: ac.repeatSaveTiming || null,
      linkedConcentrationId: context.linkedConcentrationId || null,
      spellName: context.spellName || null
    });
  }

  function getEntityLiveCenterAndSize(desc) {
    const holder = desc?.marker || desc?.player || null;
    const gs = Math.max(10, Number(state.mapGridSettings?.size) || 50);
    const size = Math.max(10, Number(holder?.size) || gs);
    const x = Number(holder?.x ?? 0);
    const y = Number(holder?.y ?? 0);
    return {
      x,
      y,
      cx: x + size / 2,
      cy: y + size / 2,
      size,
      gs
    };
  }

  function collectAliveTokensForSpatialChecks(excludeType = null, excludeId = null) {
    const gs = Math.max(10, Number(state.mapGridSettings?.size) || 50);
    const tokens = [];
    Object.values(state.markers || {}).forEach(m => {
      if (!m || !m.id) return;
      if (excludeType === 'marker' && String(m.id) === String(excludeId)) return;
      if (m.objectType && m.objectType !== 'creature') return;
      const ds = getEntityDeathSaves('marker', m.id);
      if (ds.status === DEATH_STATUSES.DEAD || m.isDead) return;
      const size = Math.max(10, Number(m.size) || gs);
      tokens.push({
        targetType: 'marker',
        targetId: m.id,
        name: m.name || 'NPC',
        x: Number(m.x) || 0,
        y: Number(m.y) || 0,
        cx: (Number(m.x) || 0) + size / 2,
        cy: (Number(m.y) || 0) + size / 2,
        size,
        altitude: getEntityAltitude('marker', m.id)
      });
    });
    Object.values(state.players || {}).forEach(p => {
      if (!p || !p.character || p.x == null || p.y == null) return;
      const tId = p.character.id || p.id;
      if (excludeType === 'character' && (String(tId) === String(excludeId) || String(p.id) === String(excludeId))) return;
      const ds = getEntityDeathSaves('character', tId);
      if (ds.status === DEATH_STATUSES.DEAD || p.isDead) return;
      const size = Math.max(10, Number(p.size) || gs);
      tokens.push({
        targetType: 'character',
        targetId: tId,
        socketId: p.id,
        name: p.character.name || p.name || 'Player',
        x: Number(p.x) || 0,
        y: Number(p.y) || 0,
        cx: (Number(p.x) || 0) + size / 2,
        cy: (Number(p.y) || 0) + size / 2,
        size,
        altitude: getEntityAltitude('character', tId)
      });
    });
    return tokens;
  }

  /**
   * Zorunlu token itme/çekme (pushCells / pullCells):
   * - Fırsat Saldırısı ASLA tetiklemez.
   * - Duvar/kapalı kapıda durur (`analyzePhysicalPath`), aynı irtifadaki canlı token üstüne binmez.
   * - >=15 ft yükseklikten itilirse düşme hasarı + prone uygular; iniş yüzeyini tetikler.
   */
  async function applyForcedTokenDisplacement({
    sourceType = null,
    sourceId = null,
    targetType,
    targetId,
    direction = 'push',
    cells = 1,
    saveAbility = null,
    saveDc = null,
    reason = 'Zorunlu Movement',
    triggerDepth = 0
  } = {}) {
    const tgtDesc = resolveTargetDescriptor(targetType, targetId);
    const srcDesc = sourceId ? resolveTargetDescriptor(sourceType, sourceId) : null;
    if (!tgtDesc || !srcDesc) return { moved: false, reason: 'not_found' };
    const tgtHolder = tgtDesc.marker || tgtDesc.player;
    const srcHolder = srcDesc.marker || srcDesc.player;
    if (!tgtHolder || !srcHolder || tgtHolder.x == null || srcHolder.x == null) {
      return { moved: false, reason: 'no_position' };
    }

    const moveCells = Math.max(0, Math.min(20, Number(cells) || 0));
    if (moveCells <= 0) return { moved: false, reason: 'zero_cells' };

    if (saveAbility && Number(saveDc) > 0) {
      const abLow = String(saveAbility).trim().toLowerCase();
      const tgtEffects = getTokenActiveEffects(tgtDesc.targetType, tgtDesc.targetId);
      const saveEval = evaluateSavingThrow({ targetEffects: tgtEffects, ability: abLow });
      if (!saveEval.autoFail) {
        const ent = tgtDesc.character || tgtDesc.marker || tgtDesc.entity || tgtDesc.combatant || {};
        const abUp = abLow.toUpperCase();
        const baseMod = ent.effectiveStats?.effectiveSavingThrows?.[abUp] !== undefined
          ? Number(ent.effectiveStats.effectiveSavingThrows[abUp]) || 0
          : getAbilityModifier(Number(ent.stats?.[abLow] ?? ent[abLow] ?? 10));
        let d20 = rollDie(1, 20);
        if (saveEval.netAdvantage) d20 = rollAdvantage(1, 20);
        else if (saveEval.netDisadvantage) d20 = rollDisadvantage(1, 20);
        const total = d20 + baseMod + saveEval.bonusTotal;
        if (total >= Number(saveDc)) {
          io.emit('logMessage', {
            message: `🛡️ [${tgtDesc.name}] succeeded on ${reason} save (${abUp} ${total} vs DC ${saveDc}) — stood firm.`,
            color: '#94a3b8'
          });
          return { moved: false, saved: true, saveTotal: total, saveDc: Number(saveDc) };
        }
      }
    }

    const tgtBox = getEntityLiveCenterAndSize(tgtDesc);
    const srcBox = getEntityLiveCenterAndSize(srcDesc);
    const dx = tgtBox.cx - srcBox.cx;
    const dy = tgtBox.cy - srcBox.cy;
    const distPx = Math.hypot(dx, dy);
    const ux = distPx >= 1 ? (dx / distPx) : 1;
    const uy = distPx >= 1 ? (dy / distPx) : 0;
    const dirSign = direction === 'pull' ? -1 : 1;

    let desiredDistPx = moveCells * tgtBox.gs;
    if (direction === 'pull') {
      const minStopPx = (tgtBox.size + srcBox.size) * 0.52;
      desiredDistPx = Math.max(0, Math.min(desiredDistPx, Math.max(0, distPx - minStopPx)));
      if (desiredDistPx < 4) return { moved: false, reason: 'already_adjacent' };
    }

    const vx = ux * dirSign;
    const vy = uy * dirSign;
    const mapW = Math.max(200, Number(state.mapGridSettings?.width) || 2000);
    const mapH = Math.max(200, Number(state.mapGridSettings?.height) || 1500);
    const scaledFog = state.fogState
      ? scaleFogGeometryToMap(state.fogState, state.fogState.refWidth || mapW, state.fogState.refHeight || mapH)
      : null;

    let destCx = Math.max(tgtBox.size / 2, Math.min(mapW - tgtBox.size / 2, tgtBox.cx + vx * desiredDistPx));
    let destCy = Math.max(tgtBox.size / 2, Math.min(mapH - tgtBox.size / 2, tgtBox.cy + vy * desiredDistPx));
    let blockedByWall = false;

    if (scaledFog && typeof analyzePhysicalPath === 'function') {
      const pathRes = analyzePhysicalPath(tgtBox.cx, tgtBox.cy, destCx, destCy, scaledFog.walls || [], { moverAltitudeFt: getEntityAltitude(tgtDesc.targetType, tgtDesc.targetId) });
      if (pathRes && !pathRes.clear) {
        blockedByWall = true;
        const hitX = Number(pathRes.hitPoint?.x ?? tgtBox.cx);
        const hitY = Number(pathRes.hitPoint?.y ?? tgtBox.cy);
        const hitDist = Math.hypot(hitX - tgtBox.cx, hitY - tgtBox.cy);
        const safeDist = Math.max(0, hitDist - tgtBox.size * 0.45);
        destCx = tgtBox.cx + vx * safeDist;
        destCy = tgtBox.cy + vy * safeDist;
      }
    }

    // Aynı irtifadaki canlı tokenlarla çakışmayı önle
    const oldAlt = getEntityAltitude(tgtDesc.targetType, tgtDesc.targetId);
    const others = collectAliveTokensForSpatialChecks(tgtDesc.targetType, tgtDesc.targetId);
    const stepCount = 12;
    const finalVecDist = Math.hypot(destCx - tgtBox.cx, destCy - tgtBox.cy);
    for (let s = stepCount; s >= 0; s--) {
      const candDist = (finalVecDist * s) / stepCount;
      const cx = tgtBox.cx + vx * candDist;
      const cy = tgtBox.cy + vy * candDist;
      const collides = others.some(o => {
        if (Math.abs((o.altitude || 0) - oldAlt) >= 10) return false;
        const minSep = (tgtBox.size + o.size) * 0.42;
        return Math.hypot(o.cx - cx, o.cy - cy) < minSep;
      });
      if (!collides) {
        destCx = cx;
        destCy = cy;
        break;
      }
    }

    const newX = Math.max(0, Math.min(Math.max(0, mapW - tgtBox.size), Math.round(destCx - tgtBox.size / 2)));
    const newY = Math.max(0, Math.min(Math.max(0, mapH - tgtBox.size), Math.round(destCy - tgtBox.size / 2)));
    const actualCells = Math.round((Math.hypot((newX + tgtBox.size / 2) - tgtBox.cx, (newY + tgtBox.size / 2) - tgtBox.cy) / tgtBox.gs) * 10) / 10;

    if (tgtDesc.marker) {
      tgtDesc.marker.x = newX;
      tgtDesc.marker.y = newY;
      tgtDesc.marker.committedX = newX;
      tgtDesc.marker.committedY = newY;
      emitMarkerEventScoped(io, state, 'moveMarker', { id: tgtDesc.marker.id, x: newX, y: newY, forcedMove: true });
      io.emit('updateTokenPosition', { id: tgtDesc.marker.id, x: newX, y: newY, forcedMove: true });
    } else if (tgtDesc.player) {
      tgtDesc.player.x = newX;
      tgtDesc.player.y = newY;
      tgtDesc.player.committedX = newX;
      tgtDesc.player.committedY = newY;
      io.emit('playerMoved', { id: tgtDesc.socketId, x: newX, y: newY, forcedMove: true });
      io.emit('updateTokenPosition', { id: tgtDesc.socketId, x: newX, y: newY, forcedMove: true });
    }

    const landCx = newX + tgtBox.size / 2;
    const landCy = newY + tgtBox.size / 2;
    const newGroundAlt = scaledFog ? getGroundElevationAt(landCx, landCy, scaledFog, { mode: 'ground', currentAltitude: oldAlt }) : 0;
    const ent = tgtDesc.entity || tgtDesc.combatant || {};
    const caps = getEntityFlightCapabilities(ent, getTokenActiveEffects(tgtDesc.targetType, tgtDesc.targetId));
    let fallApplied = false;
    if (!caps.canFly && !caps.canHover && (oldAlt - newGroundAlt) >= 15) {
      await applyFallDamageToEntity(tgtDesc.targetType, tgtDesc.targetId, oldAlt - newGroundAlt, {
        fromAltitudeFt: oldAlt,
        landAltitudeFt: newGroundAlt,
        reason: `${reason} (Fall from height)`
      });
      fallApplied = true;
    } else if (!caps.canFly && oldAlt !== newGroundAlt) {
      setEntityAltitudeInMemory(tgtDesc.targetType, tgtDesc.targetId, newGroundAlt);
    }

    io.emit('logMessage', {
      message: `💨 [${tgtDesc.name}] ${reason}: ${direction === 'pull' ? 'pulled' : 'pushed'} ${actualCells} cells${blockedByWall ? ' (stopped by wall)' : ''}.`,
      color: '#38bdf8'
    });

    // İniş zemin yüzeyi tetiği (aynı turda zaten tetiklenmediyse)
    const landedAlt = getEntityAltitude(tgtDesc.targetType, tgtDesc.targetId);
    const activeSurfaces = Object.values(state.markers || {}).filter(m => m && m.objectType === 'terrain');
    for (const sMarker of activeSurfaces) {
      const surf = normalizeSurfaceRecord(sMarker);
      if (!surf) continue;
      const sAlt = Number(surf.elevationFt ?? surf.altitude ?? 0) || 0;
      if (Math.abs(sAlt - landedAlt) >= 10) continue;
      if (isPointInsideSurface(landCx, landCy, surf, { tokenAltitudeFt: landedAlt })) {
        await triggerSurfaceEffectForToken(tgtDesc.targetType, tgtDesc.targetId, surf, { reason: 'on_enter' });
        markTargetsTriggeredForSurface(surf.id, [{ targetType: tgtDesc.targetType, targetId: tgtDesc.targetId }]);
      }
    }

    if (triggerDepth < 1) {
      await processAurasForTokenMove(tgtDesc.targetType, tgtDesc.targetId, { triggerDepth: triggerDepth + 1 });
    }

    return {
      moved: true,
      direction,
      actualCells,
      newX,
      newY,
      blockedByWall,
      fallApplied
    };
  }

  /**
   * Güvenli Işınlanma (teleportToTarget):
   * - Fırsat Saldırısı ASLA tetiklemez.
   * - Hedef konumda kapalı duvar/kapı veya aynı irtifada canlı token üstü kontrolü yapar.
   * - Yeni zemin yükseltisine (`getGroundElevationAt`) oturur ve yüzey/aura kontrolü çalıştırır.
   */
  async function applySafeTeleport({
    actorType,
    actorId,
    targetX = null,
    targetY = null,
    targetTokenType = null,
    targetTokenId = null,
    maxRangeCells = 12,
    reason = 'Teleport',
    triggerDepth = 0
  } = {}) {
    const actorDesc = resolveTargetDescriptor(actorType, actorId);
    if (!actorDesc) return { teleported: false, reason: 'actor_not_found' };
    const holder = actorDesc.marker || actorDesc.player;
    if (!holder || holder.x == null || holder.y == null) return { teleported: false, reason: 'no_position' };

    const aBox = getEntityLiveCenterAndSize(actorDesc);
    const mapW = Math.max(200, Number(state.mapGridSettings?.width) || 2000);
    const mapH = Math.max(200, Number(state.mapGridSettings?.height) || 1500);
    const scaledFog = state.fogState
      ? scaleFogGeometryToMap(state.fogState, state.fogState.refWidth || mapW, state.fogState.refHeight || mapH)
      : null;

    let destCx = null;
    let destCy = null;
    const others = collectAliveTokensForSpatialChecks(actorDesc.targetType, actorDesc.targetId);

    const isLandingFree = (cx, cy, alt) => {
      if (cx < aBox.size / 2 || cy < aBox.size / 2 || cx > mapW - aBox.size / 2 || cy > mapH - aBox.size / 2) return false;
      const collide = others.some(o => Math.abs((o.altitude || 0) - alt) < 10 && Math.hypot(o.cx - cx, o.cy - cy) < (aBox.size + o.size) * 0.45);
      return !collide;
    };

    if (targetX != null && targetY != null && Number.isFinite(Number(targetX)) && Number.isFinite(Number(targetY))) {
      destCx = Number(targetX) + aBox.size / 2;
      destCy = Number(targetY) + aBox.size / 2;
    } else if (targetTokenId) {
      const tDesc = resolveTargetDescriptor(targetTokenType, targetTokenId);
      if (!tDesc) return { teleported: false, reason: 'target_not_found' };
      const tBox = getEntityLiveCenterAndSize(tDesc);
      const tAlt = getEntityAltitude(tDesc.targetType, tDesc.targetId);
      const stepDist = (tBox.size + aBox.size) * 0.55;
      const baseAngle = Math.atan2(aBox.cy - tBox.cy, aBox.cx - tBox.cx);
      for (let k = 0; k < 8; k++) {
        const ang = baseAngle + (k * Math.PI) / 4;
        const candCx = tBox.cx + Math.cos(ang) * stepDist;
        const candCy = tBox.cy + Math.sin(ang) * stepDist;
        const candGround = scaledFog ? getGroundElevationAt(candCx, candCy, scaledFog, { mode: 'ground', currentAltitude: tAlt }) : tAlt;
        const wallBlocked = scaledFog && typeof hasLineOfEffect === 'function'
          ? !hasLineOfEffect(tBox.cx, tBox.cy, candCx, candCy, scaledFog.walls || [], scaledFog.interiors || [])
          : false;
        if (!wallBlocked && isLandingFree(candCx, candCy, candGround)) {
          destCx = candCx;
          destCy = candCy;
          break;
        }
      }
      if (destCx === null) return { teleported: false, reason: 'no_free_landing_spot' };
    } else {
      return { teleported: false, reason: 'missing_destination' };
    }

    const oldAlt = getEntityAltitude(actorDesc.targetType, actorDesc.targetId);
    const destAlt = scaledFog ? getGroundElevationAt(destCx, destCy, scaledFog, { mode: 'ground', currentAltitude: oldAlt }) : 0;

    if (!isLandingFree(destCx, destCy, destAlt)) {
      return { teleported: false, reason: 'occupied_destination' };
    }

    const distObj = typeof compute3DDistanceCells === 'function'
      ? compute3DDistanceCells(
          { x: aBox.x, y: aBox.y, size: aBox.size, altitude: oldAlt },
          { x: destCx - aBox.size / 2, y: destCy - aBox.size / 2, size: aBox.size, altitude: destAlt },
          { gridSize: aBox.gs, snapToGrid: Boolean(state.mapGridSettings?.snapToGrid) }
        )
      : null;
    const dist3D = distObj != null && Number.isFinite(Number(distObj.effectiveCells))
      ? Number(distObj.effectiveCells)
      : Math.hypot(destCx - aBox.cx, destCy - aBox.cy) / aBox.gs;

    if (Number(maxRangeCells) > 0 && dist3D > Number(maxRangeCells) + 0.5) {
      return { teleported: false, reason: 'out_of_range' };
    }

    const newX = Math.max(0, Math.min(Math.max(0, mapW - aBox.size), Math.round(destCx - aBox.size / 2)));
    const newY = Math.max(0, Math.min(Math.max(0, mapH - aBox.size), Math.round(destCy - aBox.size / 2)));

    if (actorDesc.marker) {
      actorDesc.marker.x = newX;
      actorDesc.marker.y = newY;
      actorDesc.marker.committedX = newX;
      actorDesc.marker.committedY = newY;
      emitMarkerEventScoped(io, state, 'moveMarker', { id: actorDesc.marker.id, x: newX, y: newY, teleported: true, forcedMove: true });
      io.emit('updateTokenPosition', { id: actorDesc.marker.id, x: newX, y: newY, teleported: true, forcedMove: true });
    } else if (actorDesc.player) {
      actorDesc.player.x = newX;
      actorDesc.player.y = newY;
      actorDesc.player.committedX = newX;
      actorDesc.player.committedY = newY;
      io.emit('playerMoved', { id: actorDesc.socketId, x: newX, y: newY, teleported: true, forcedMove: true });
      io.emit('updateTokenPosition', { id: actorDesc.socketId, x: newX, y: newY, teleported: true, forcedMove: true });
    }

    setEntityAltitudeInMemory(actorDesc.targetType, actorDesc.targetId, destAlt);
    io.emit('logMessage', {
      message: `✨ [${actorDesc.name}] teleported via ${reason} (does not provoke Opportunity Attacks).`,
      color: '#a855f7'
    });

    if (triggerDepth < 1) {
      await processAurasForTokenMove(actorDesc.targetType, actorDesc.targetId, { triggerDepth: triggerDepth + 1 });
    }

    return { teleported: true, newX, newY, altitude: destAlt, distanceCells: dist3D };
  }

  function removeGrantedAurasByConcentration(concId) {
    if (!concId) return;
    let changed = false;
    const cleanList = (holder) => {
      if (!holder || !Array.isArray(holder.grantedAuras)) return;
      const before = holder.grantedAuras.length;
      holder.grantedAuras = holder.grantedAuras.filter(a => a && a.linkedConcentrationId !== concId);
      if (holder.grantedAuras.length !== before) changed = true;
    };
    Object.values(state.markers || {}).forEach(m => cleanList(m));
    Object.values(state.players || {}).forEach(p => { cleanList(p); cleanList(p?.character); });
    (state.combatState.combatants || []).forEach(c => cleanList(c));
    if (changed) syncAllActiveAuraSummaries();
  }

  function grantTokenAura({
    ownerType,
    ownerId,
    auraConfig,
    durationRounds = 10,
    requiresConcentration = false,
    linkedConcentrationId = null,
    spellName = null
  } = {}) {
    const desc = resolveTargetDescriptor(ownerType, ownerId);
    const norm = normalizeAuraConfig(auraConfig, 0);
    if (!desc || !norm) return null;
    const auraKey = `skill:${desc.targetId}:${norm.id}`;
    const entry = {
      ...norm,
      auraKey,
      sourceType: 'skill',
      sourceSpellName: spellName || norm.name,
      durationRounds: Math.max(1, parseInt(durationRounds, 10) || 10),
      remainingRounds: Math.max(1, parseInt(durationRounds, 10) || 10),
      requiresConcentration: Boolean(requiresConcentration),
      linkedConcentrationId: linkedConcentrationId || null,
      isPlayerVisible: true
    };
    const attachTo = (holder) => {
      if (!holder) return;
      const list = Array.isArray(holder.grantedAuras) ? [...holder.grantedAuras] : [];
      const idx = list.findIndex(a => a && a.auraKey === auraKey);
      if (idx >= 0) list[idx] = entry;
      else list.push(entry);
      holder.grantedAuras = list;
    };
    if (desc.marker) {
      attachTo(desc.marker);
      emitMarkerEventScoped(io, state, 'updateMarkerData', desc.marker);
    } else if (desc.player) {
      attachTo(desc.player);
      if (desc.character) attachTo(desc.character);
    }
    if (desc.combatant) attachTo(desc.combatant);

    syncAllActiveAuraSummaries();
    io.emit('logMessage', {
      message: `🌀 [${desc.name}] activated aura "${entry.name}" (${entry.radiusCells} cells).`,
      color: entry.visualColor || '#38bdf8'
    });
    return entry;
  }

  function resolveAuraOwnerDescriptors() {
    const owners = [];
    const seen = new Set();
    const pushOwner = (targetType, targetId, holder, combatant) => {
      if (!targetId || !holder) return;
      const sig = `${targetType}:${targetId}`;
      if (seen.has(sig)) return;
      seen.add(sig);
      const ds = getEntityDeathSaves(targetType, targetId);
      if (ds.status === DEATH_STATUSES.DEAD || holder.isDead) return;
      const ent = {
        ...(combatant || {}),
        ...(holder || {}),
        grantedAuras: holder.grantedAuras || combatant?.grantedAuras || []
      };
      const auras = collectEntityActiveAuras(ent, state.bg3Items || []);
      owners.push({
        targetType,
        targetId,
        desc: resolveTargetDescriptor(targetType, targetId),
        ent,
        auras
      });
    };
    Object.values(state.markers || {}).forEach(m => {
      if (!m || !m.id || (m.objectType && m.objectType !== 'creature')) return;
      const comb = (state.combatState.combatants || []).find(c => c.isMarker && c.id === m.id);
      pushOwner('marker', m.id, m, comb);
    });
    Object.values(state.players || {}).forEach(p => {
      if (!p || !p.character) return;
      const cId = p.character.id || p.id;
      const comb = (state.combatState.combatants || []).find(c => !c.isMarker && (c.characterId === cId || c.id === p.id));
      pushOwner('character', cId, p.character, comb);
    });
    return owners;
  }

  function isTargetAffectedByAura(ownerDesc, aura, tgtDesc, scaledFog, gs) {
    if (!ownerDesc || !tgtDesc || !aura) return false;
    const isSame = ownerDesc.targetType === tgtDesc.targetType && String(ownerDesc.targetId) === String(tgtDesc.targetId);
    const filter = aura.targetFilter || 'enemies';
    if (filter === 'enemies') {
      if (isSame) return false;
      if (!areEntitiesHostile(ownerDesc.entity || ownerDesc.combatant || {}, Boolean(ownerDesc.isMarker), tgtDesc.entity || tgtDesc.combatant || {}, Boolean(tgtDesc.isMarker))) return false;
    } else if (filter === 'allies') {
      if (!isSame && areEntitiesHostile(ownerDesc.entity || ownerDesc.combatant || {}, Boolean(ownerDesc.isMarker), tgtDesc.entity || tgtDesc.combatant || {}, Boolean(tgtDesc.isMarker))) return false;
    } else if (filter === 'all') {
      // Passive allies buffs might include owner, hostile trigger shouldn't unless requested
    }

    const oPos = ownerDesc.marker || ownerDesc.player;
    const tPos = tgtDesc.marker || tgtDesc.player;
    if (!oPos || !tPos || oPos.x == null || tPos.x == null) return false;

    const oSize = Math.max(10, Number(oPos.size) || gs);
    const tSize = Math.max(10, Number(tPos.size) || gs);
    const oAlt = getEntityAltitude(ownerDesc.targetType, ownerDesc.targetId);
    const tAlt = getEntityAltitude(tgtDesc.targetType, tgtDesc.targetId);

    const distObj = compute3DDistanceCells(
      { x: oPos.x, y: oPos.y, size: oSize, altitude: oAlt },
      { x: tPos.x, y: tPos.y, size: tSize, altitude: tAlt },
      { gridSize: gs, snapToGrid: Boolean(state.mapGridSettings?.snapToGrid) }
    );
    const dist = Number(distObj?.effectiveCells ?? 999);
    if (dist > (Number(aura.radiusCells) || 1.5) + 0.05) return false;

    if (aura.requiresLineOfSight !== false && scaledFog && typeof hasLineOfEffect === 'function') {
      const ox = Number(oPos.x) + oSize / 2;
      const oy = Number(oPos.y) + oSize / 2;
      const tx = Number(tPos.x) + tSize / 2;
      const ty = Number(tPos.y) + tSize / 2;
      if (!hasLineOfEffect(ox, oy, tx, ty, scaledFog.walls || [], scaledFog.interiors || [])) return false;
    }
    return true;
  }

  /**
   * Tüm tokenlar üzerindeki görünür aura halkalarını ve birleşik `activeAuraModifiers` özetini günceller.
   */
  function syncAllActiveAuraSummaries() {
    const gs = Math.max(10, Number(state.mapGridSettings?.size) || 50);
    const mapW = Math.max(200, Number(state.mapGridSettings?.width) || 2000);
    const mapH = Math.max(200, Number(state.mapGridSettings?.height) || 1500);
    const scaledFog = state.fogState
      ? scaleFogGeometryToMap(state.fogState, state.fogState.refWidth || mapW, state.fogState.refHeight || mapH)
      : null;

    const owners = resolveAuraOwnerDescriptors();
    const allTargets = [];
    Object.values(state.markers || {}).forEach(m => {
      if (m && m.id && (!m.objectType || m.objectType === 'creature')) {
        allTargets.push(resolveTargetDescriptor('marker', m.id));
      }
    });
    Object.values(state.players || {}).forEach(p => {
      if (p && p.character) {
        allTargets.push(resolveTargetDescriptor('character', p.character.id || p.id));
      }
    });

    // Sahip auralarını ilgili tokenlara yaz
    owners.forEach(o => {
      if (!o.desc) return;
      const aurasList = o.auras || [];
      if (o.desc.marker) o.desc.marker.activeAuras = aurasList;
      if (o.desc.player) o.desc.player.activeAuras = aurasList;
      if (o.desc.character) o.desc.character.activeAuras = aurasList;
      if (o.desc.combatant) o.desc.combatant.activeAuras = aurasList;
    });

    // Etkilenen her hedef için activeAuraModifiers hesapla
    allTargets.filter(Boolean).forEach(tDesc => {
      let acBonus = 0;
      let attackRollBonus = 0;
      let saveBonus = 0;
      const immSet = new Set();
      let difficultTerrain = false;
      const seenKeys = new Set();

      owners.forEach(o => {
        if (!o.desc) return;
        (o.auras || []).forEach(aura => {
          if (!aura.passiveModifiers) return;
          if (seenKeys.has(aura.auraKey)) return;
          if (!isTargetAffectedByAura(o.desc, aura, tDesc, scaledFog, gs)) return;
          seenKeys.add(aura.auraKey);
          const pm = aura.passiveModifiers;
          if (pm.acBonus) acBonus += Number(pm.acBonus) || 0;
          if (pm.attackRollBonus) attackRollBonus += Number(pm.attackRollBonus) || 0;
          if (pm.saveBonus) saveBonus += Number(pm.saveBonus) || 0;
          if (Array.isArray(pm.conditionImmunities)) pm.conditionImmunities.forEach(k => immSet.add(k));
          if (pm.difficultTerrainForEnemies) {
            const isEnemy = o.targetId !== tDesc.targetId && areEntitiesHostile(o.desc.entity || {}, Boolean(o.desc.isMarker), tDesc.entity || {}, Boolean(tDesc.isMarker));
            if (isEnemy) difficultTerrain = true;
          }
        });
      });

      const summary = {
        acBonus,
        attackRollBonus,
        saveBonus,
        conditionImmunities: Array.from(immSet),
        difficultTerrainForEnemies: difficultTerrain
      };
      if (tDesc.marker) tDesc.marker.activeAuraModifiers = summary;
      if (tDesc.player) tDesc.player.activeAuraModifiers = summary;
      if (tDesc.character) tDesc.character.activeAuraModifiers = summary;
      if (tDesc.combatant) tDesc.combatant.activeAuraModifiers = summary;
    });
  }

  function getAuraDifficultTerrainForToken(targetType, targetId) {
    const desc = resolveTargetDescriptor(targetType, targetId);
    if (!desc) return { isDifficult: false, auraNames: [] };
    syncAllActiveAuraSummaries();
    const mod = desc.marker?.activeAuraModifiers || desc.player?.activeAuraModifiers || desc.combatant?.activeAuraModifiers;
    return {
      isDifficult: Boolean(mod?.difficultTerrainForEnemies),
      auraNames: mod?.difficultTerrainForEnemies ? ['Aura'] : []
    };
  }

  function getEntitySavingThrowBonus(desc, abLow) {
    if (!desc) return 0;
    const cleanAb = String(abLow || 'con').trim().toLowerCase();
    const abUp = cleanAb.toUpperCase();
    const ent = desc.character || desc.marker || desc.entity || desc.combatant || {};
    let baseMod = 0;
    if (ent.effectiveStats?.effectiveSavingThrows && ent.effectiveStats.effectiveSavingThrows[abUp] !== undefined) {
      baseMod = Number(ent.effectiveStats.effectiveSavingThrows[abUp]) || 0;
    } else {
      const statVal = Number(ent.stats?.[cleanAb] ?? ent[cleanAb] ?? 10);
      const profs = ent.saving_throw_proficiencies || ent.savingThrowProficiencies || [];
      const hasProf = Array.isArray(profs) ? profs.some(p => String(p).toUpperCase() === abUp) : Boolean(profs?.[cleanAb]);
      baseMod = getAbilityModifier(statVal) + (hasProf ? getProficiencyBonus(ent.level || desc.combatant?.level || 1) : 0);
    }
    const auraMod = desc.marker?.activeAuraModifiers || desc.character?.activeAuraModifiers || desc.player?.activeAuraModifiers || desc.combatant?.activeAuraModifiers || null;
    const auraSaveBonus = Number(auraMod?.saveBonus) || 0;
    const condItemSaveBonus = typeof evaluateConditionalItemModifiers === 'function'
      ? (Number(evaluateConditionalItemModifiers(ent, { isStaticEval: false }, state.bg3Items || [])?.saveBonus) || 0)
      : 0;
    return baseMod + auraSaveBonus + condItemSaveBonus;
  }

  async function triggerAuraOnTarget(ownerDesc, aura, tgtDesc, { reason = 'enter', triggerDepth = 0 } = {}) {
    if (!ownerDesc || !tgtDesc || !aura || !aura.onTrigger) return false;
    const isSame = ownerDesc.targetType === tgtDesc.targetType && String(ownerDesc.targetId) === String(tgtDesc.targetId);
    if (isSame && aura.targetFilter === 'enemies') return false;
    const ot = aura.onTrigger;

    let savePassed = false;
    let saveRollMeta = null;
    if (ot.saveAbility && Number(ot.saveDc) > 0) {
      const abLow = String(ot.saveAbility).trim().toLowerCase();
      const tgtEffects = getTokenActiveEffects(tgtDesc.targetType, tgtDesc.targetId);
      const saveEval = evaluateSavingThrow({ targetEffects: tgtEffects, ability: abLow });
      if (!saveEval.autoFail) {
        const abUp = abLow.toUpperCase();
        const baseMod = getEntitySavingThrowBonus(tgtDesc, abLow);
        let d20 = rollDie(1, 20);
        if (saveEval.netAdvantage) d20 = rollAdvantage(1, 20);
        else if (saveEval.netDisadvantage) d20 = rollDisadvantage(1, 20);
        const total = d20 + baseMod + saveEval.bonusTotal;
        savePassed = total >= Number(ot.saveDc);
        saveRollMeta = { ability: abUp, total, dc: Number(ot.saveDc), passed: savePassed };
      } else {
        saveRollMeta = { ability: abLow.toUpperCase(), total: 0, dc: Number(ot.saveDc), passed: false };
      }
    }

    // Hasar varsa uygula (save geçtiyse halfDamageOnMiss'e göre yarısı veya 0)
    const clonedEffs = JSON.parse(JSON.stringify(ot));
    if (savePassed) {
      if (!ot.halfDamageOnMiss) {
        delete clonedEffs.bonusDamage;
        delete clonedEffs.bonusDamageDice;
        delete clonedEffs.bonusDamageFlat;
      } else if (clonedEffs.bonusDamage) {
        clonedEffs.halfDamageMultiplier = 0.5;
      }
      delete clonedEffs.applyCondition;
      delete clonedEffs.pushCells;
      delete clonedEffs.pullCells;
    }

    const res = await executeAtomicEffectsBundle({
      actorType: ownerDesc.targetType,
      actorId: ownerDesc.targetId,
      targetType: tgtDesc.targetType,
      targetId: tgtDesc.targetId,
      effects: clonedEffs,
      sourceLabel: aura.name || 'Aura',
      triggerDepth: triggerDepth + 1,
      linkedConcentrationId: aura.linkedConcentrationId || null,
      spellName: aura.sourceSpellName || aura.name || 'Aura'
    });

    if (saveRollMeta) {
      io.emit('logMessage', {
        message: `🌀 [${aura.name}] ${tgtDesc.name} ${saveRollMeta.ability} Save: ${saveRollMeta.total} vs DC ${saveRollMeta.dc} (${saveRollMeta.passed ? 'Success' : 'Failed'})`,
        color: saveRollMeta.passed ? '#10b981' : (aura.visualColor || '#a855f7')
      });
    }
    return Boolean(res?.appliedAny || saveRollMeta);
  }

  async function processAurasForTokenMove(movedType, movedId, { triggerDepth = 0 } = {}) {
    syncAllActiveAuraSummaries();
    if (triggerDepth >= 1) return;
    const movedDesc = resolveTargetDescriptor(movedType, movedId);
    if (!movedDesc) return;
    const movedDs = getEntityDeathSaves(movedDesc.targetType, movedDesc.targetId);
    if (movedDs.status === DEATH_STATUSES.DEAD || movedDesc.combatant?.isDead) return;

    const gs = Math.max(10, Number(state.mapGridSettings?.size) || 50);
    const mapW = Math.max(200, Number(state.mapGridSettings?.width) || 2000);
    const mapH = Math.max(200, Number(state.mapGridSettings?.height) || 1500);
    const scaledFog = state.fogState
      ? scaleFogGeometryToMap(state.fogState, state.fogState.refWidth || mapW, state.fogState.refHeight || mapH)
      : null;

    if (!state.combatState._auraEnteredTurnMap || typeof state.combatState._auraEnteredTurnMap !== 'object') {
      state.combatState._auraEnteredTurnMap = {};
    }
    const turnTag = `${state.combatState.round || 0}:${state.combatState.currentTurnIndex || 0}`;
    const owners = resolveAuraOwnerDescriptors();

    // 1. Hareket eden token başka bir auranın 'enter' alanına girdiyse
    for (const o of owners) {
      if (!o.desc) continue;
      for (const aura of (o.auras || [])) {
        if (!aura.onTrigger || !Array.isArray(aura.triggerOn) || !aura.triggerOn.includes('enter')) continue;
        if (!isTargetAffectedByAura(o.desc, aura, movedDesc, scaledFog, gs)) continue;
        const dedupKey = `${turnTag}|${aura.auraKey}|${movedDesc.targetType}:${movedDesc.targetId}`;
        if (state.combatState._auraEnteredTurnMap[dedupKey]) continue;
        state.combatState._auraEnteredTurnMap[dedupKey] = true;
        await triggerAuraOnTarget(o.desc, aura, movedDesc, { reason: 'enter', triggerDepth });
      }
    }

    // 2. Hareket eden token kendi 'wearer_move' aurasını taşıyorsa kapsama giren düşmanlara uygula
    const movedOwner = owners.find(o => o.targetType === movedDesc.targetType && String(o.targetId) === String(movedDesc.targetId));
    if (movedOwner && movedOwner.desc) {
      const wearAuras = (movedOwner.auras || []).filter(a => a.onTrigger && Array.isArray(a.triggerOn) && a.triggerOn.includes('wearer_move'));
      if (wearAuras.length > 0) {
        const allTargets = collectAliveTokensForSpatialChecks(movedDesc.targetType, movedDesc.targetId)
          .map(t => resolveTargetDescriptor(t.targetType, t.targetId))
          .filter(Boolean);
        for (const aura of wearAuras) {
          for (const tgt of allTargets) {
            if (!isTargetAffectedByAura(movedOwner.desc, aura, tgt, scaledFog, gs)) continue;
            const dedupKey = `${turnTag}|${aura.auraKey}|${tgt.targetType}:${tgt.targetId}`;
            if (state.combatState._auraEnteredTurnMap[dedupKey]) continue;
            state.combatState._auraEnteredTurnMap[dedupKey] = true;
            await triggerAuraOnTarget(movedOwner.desc, aura, tgt, { reason: 'wearer_move', triggerDepth });
          }
        }
      }
    }
  }

  async function processTurnStartAurasForEntity(combatant, { triggerDepth = 0 } = {}) {
    if (!combatant) return;
    syncAllActiveAuraSummaries();
    const targetType = combatant.isMarker ? 'marker' : 'character';
    const targetId = combatant.isMarker ? combatant.id : (combatant.characterId || combatant.id);
    const tgtDesc = resolveTargetDescriptor(targetType, targetId);
    if (!tgtDesc) return;

    // Sahip olduğu süreli yetenek auralarının süresini 1 tur azalt (yalnızca birincil kayıttan tick et)
    const primaryHolder = tgtDesc.marker || tgtDesc.character || tgtDesc.player || tgtDesc.combatant || null;
    if (primaryHolder && Array.isArray(primaryHolder.grantedAuras) && primaryHolder.grantedAuras.length > 0) {
      const nextAuras = [];
      primaryHolder.grantedAuras.forEach(a => {
        if (!a) return;
        const rem = (a.remainingRounds != null ? Number(a.remainingRounds) : Number(a.durationRounds || 10)) - 1;
        if (rem > 0) nextAuras.push({ ...a, remainingRounds: rem });
        else io.emit('logMessage', { message: `🌀 [${tgtDesc.name}] aura "${a.name}" ended.`, color: '#94a3b8' });
      });
      const assignClone = (holder) => {
        if (holder) holder.grantedAuras = nextAuras.map(a => ({ ...a }));
      };
      assignClone(tgtDesc.marker);
      assignClone(tgtDesc.player);
      assignClone(tgtDesc.character);
      assignClone(tgtDesc.combatant);
    }
    syncAllActiveAuraSummaries();

    const liveDs = getEntityDeathSaves(targetType, targetId);
    if (combatant.isDead || liveDs.status === DEATH_STATUSES.DEAD) return;
    const gs = Math.max(10, Number(state.mapGridSettings?.size) || 50);
    const mapW = Math.max(200, Number(state.mapGridSettings?.width) || 2000);
    const mapH = Math.max(200, Number(state.mapGridSettings?.height) || 1500);
    const scaledFog = state.fogState
      ? scaleFogGeometryToMap(state.fogState, state.fogState.refWidth || mapW, state.fogState.refHeight || mapH)
      : null;

    const owners = resolveAuraOwnerDescriptors();
    for (const o of owners) {
      if (!o.desc) continue;
      for (const aura of (o.auras || [])) {
        if (!aura.onTrigger || !Array.isArray(aura.triggerOn) || !aura.triggerOn.includes('turn_start')) continue;
        if (!isTargetAffectedByAura(o.desc, aura, tgtDesc, scaledFog, gs)) continue;
        await triggerAuraOnTarget(o.desc, aura, tgtDesc, { reason: 'turn_start', triggerDepth });
      }
    }
  }

  /**
   * Birleşik Atomik Efekt Yürütücüsü (Eşya Tetikleyicileri + Aura + skillEffects ortak motoru).
   */
  async function executeAtomicEffectsBundle({
    actorType,
    actorId,
    targetType = null,
    targetId = null,
    effects = {},
    sourceLabel = 'Effect',
    triggerDepth = 0,
    damageApplied = 0,
    deferDamageToCaller = false,
    rollFn = rollDie,
    linkedConcentrationId = null,
    spellName = null,
    isAoEChild = false
  } = {}) {
    const actorDesc = resolveTargetDescriptor(actorType, actorId);
    const tgtDesc = targetId ? resolveTargetDescriptor(targetType, targetId) : null;
    if (!actorDesc || !effects || typeof effects !== 'object') {
      return { appliedAny: false, bonusDamages: [], logs: [] };
    }

    const bonusDamages = [];
    const logs = [];
    let appliedAny = false;
    let combatNeedsEmit = false;

    // 1. Bonus Hasar
    if (effects.bonusDamage && !deferDamageToCaller && tgtDesc) {
      const rolled = rollSimpleDiceExpr(effects.bonusDamage, rollFn);
      let rawDmg = rolled.total;
      if (effects.halfDamageMultiplier && rawDmg > 0) {
        rawDmg = Math.floor(rawDmg * Number(effects.halfDamageMultiplier));
      }
      const dmgType = effects.bonusDamage.type || 'magic';
      if (rawDmg > 0) {
        const out = computeItemDirectDamageOutcome(tgtDesc, rawDmg, dmgType);
        const delta = applyDirectHpAndTempDeltaToDesc(tgtDesc, { setHp: out.newHp, setTempHp: out.newTempHp });
        if (delta?.charId) await safeUpdateBg3CharDb(delta.charId, { current_hp: out.newHp, temp_hp: out.newTempHp });
        if (tgtDesc.marker && out.newHp <= 0) checkMarkerDestructionHooks(tgtDesc.marker.id, 'damage');
        if (out.appliedDamage > 0) {
          await handleEntityHpTransition(tgtDesc.targetType, tgtDesc.targetId, {
            oldHp: out.curHp, newHp: out.newHp, damageApplied: out.appliedDamage, tempHpAbsorbed: out.tempHpAbsorbed, maxHp: out.maxHp, cause: 'atomic_effect'
          });
          checkConcentrationOnDamage(tgtDesc.targetType, tgtDesc.targetId, out.appliedDamage);
        }
        io.emit('combatDamageImpact', {
          targetType: tgtDesc.targetType,
          targetId: tgtDesc.targetId,
          damage: out.appliedDamage,
          damageType: dmgType,
          isCrit: false,
          isTriggeredEffect: true,
          sourceLabel
        });
        bonusDamages.push({ label: sourceLabel, total: out.appliedDamage, type: dmgType });
        const msg = `⚡ [${actorDesc.name} → ${tgtDesc.name}] ${sourceLabel}: ${out.appliedDamage} ${getDamageTypeLabel(dmgType)} damage!`;
        logs.push(msg);
        io.emit('logMessage', { message: msg, color: '#f59e0b' });
        appliedAny = true;
        combatNeedsEmit = true;
      }
    }

    // 2. Öz İyileştirme (heal + lifestealPercent)
    let totalHealDesired = 0;
    const healPartsDesc = [];
    if (effects.heal) {
      const rolled = rollSimpleDiceExpr(effects.heal, rollFn);
      if (rolled.total > 0) {
        totalHealDesired += rolled.total;
        healPartsDesc.push(`${rolled.breakdown}`);
      }
    }
    if (Number(effects.lifestealPercent) > 0 && Number(damageApplied) > 0) {
      const lsAmt = Math.floor((Number(damageApplied) * Number(effects.lifestealPercent)) / 100);
      if (lsAmt > 0) {
        totalHealDesired += lsAmt;
        healPartsDesc.push(`${effects.lifestealPercent}% Lifesteal (${lsAmt})`);
      }
    }
    if (totalHealDesired > 0) {
      const healTarget = (effects.heal?.target === 'target' && tgtDesc) ? tgtDesc : actorDesc;
      const healTargetDs = getEntityDeathSaves(healTarget.targetType, healTarget.targetId);
      const healTargetEffs = getTokenActiveEffects(healTarget.targetType, healTarget.targetId);
      if (healTargetDs.status === DEATH_STATUSES.DEAD || healTarget.combatant?.isDead) {
        // Dead entities cannot be auto-resurrected by passive/atomic heals
      } else if (healTargetEffs.some(e => e?.effects?.preventHealing)) {
        const blkMsg = `🦴 [${healTarget.name}] ${sourceLabel}: Healing blocked.`;
        logs.push(blkMsg);
        io.emit('logMessage', { message: blkMsg, color: '#94a3b8' });
      } else {
        const delta = applyDirectHpAndTempDeltaToDesc(healTarget, { healAmount: totalHealDesired });
        const actualHealed = delta ? Math.max(0, delta.newHp - delta.oldHp) : 0;
        if (actualHealed > 0) {
          if (delta?.charId) await safeUpdateBg3CharDb(delta.charId, { current_hp: delta.newHp });
          await handleEntityHpTransition(healTarget.targetType, healTarget.targetId, {
            oldHp: delta.oldHp, newHp: delta.newHp, maxHp: delta.maxHp, isHeal: true, cause: 'atomic_heal'
          });
          if (healTarget.combatant) combatNeedsEmit = true;
          io.emit('combatHealImpact', {
            targetType: healTarget.targetType,
            targetId: healTarget.targetId,
            heal: actualHealed,
            sourceLabel
          });
          const logMsg = `💚 [${healTarget.name}] ${sourceLabel}: +${actualHealed} HP (${healPartsDesc.join(' + ')})`;
          logs.push(logMsg);
          io.emit('logMessage', { message: logMsg, color: '#10b981', fromStructured: true });
          emitCombatLog({
            category: 'heal',
            summary: `💚 ${healTarget.name}: +${actualHealed} HP (${sourceLabel})`,
            details: {
              actionName: sourceLabel,
              rollType: 'auto',
              healingDone: actualHealed,
              hpChange: `${delta?.oldHp ?? '?'} → ${delta?.newHp ?? '?'} / ${delta?.maxHp ?? '?'}`
            }
          });
          if (triggerDepth === 0) {
            await executeTriggeredItemActions({
              actorType: healTarget.targetType,
              actorId: healTarget.targetId,
              trigger: 'on_heal',
              context: { isTriggeredEffect: true, triggerDepth: triggerDepth + 1, healAmount: actualHealed, sourceLabel }
            });
          }
          appliedAny = true;
        }
      }
    }

    // 3. Geçici HP
    if (effects.tempHp) {
      const rolled = rollSimpleDiceExpr(effects.tempHp, rollFn);
      if (rolled.total > 0) {
        const tmpTarget = (effects.tempHp.target === 'target' && tgtDesc) ? tgtDesc : actorDesc;
        const delta = applyDirectHpAndTempDeltaToDesc(tmpTarget, { grantTempHp: rolled.total });
        if (delta?.charId) await safeUpdateBg3CharDb(delta.charId, { temp_hp: delta.newTemp });
        if (tmpTarget.combatant) combatNeedsEmit = true;
        io.emit('logMessage', {
          message: `🛡️ [${tmpTarget.name}] ${sourceLabel}: gained +${rolled.total} Temp HP!`,
          color: '#38bdf8'
        });
        appliedAny = true;
      }
    }

    // 4. Durum Uygulama (Hedef veya Öz)
    const applyOneCond = (acSpec, defaultRecv) => {
      if (!acSpec) return;
      let recvDesc = defaultRecv;
      if (acSpec.target === 'self') recvDesc = actorDesc;
      else if (acSpec.target === 'target' && tgtDesc) recvDesc = tgtDesc;
      if (!recvDesc) return;
      let blockedBySave = false;
      if (acSpec.saveAbility && Number(acSpec.saveDc) > 0) {
        const abLow = String(acSpec.saveAbility).trim().toLowerCase();
        const abUp = abLow.toUpperCase();
        const recvEffects = getTokenActiveEffects(recvDesc.targetType, recvDesc.targetId);
        const saveEval = evaluateSavingThrow({ targetEffects: recvEffects, ability: abLow });
        if (!saveEval.autoFail) {
          const baseMod = getEntitySavingThrowBonus(recvDesc, abLow);
          let d20 = rollFn(1, 20);
          if (saveEval.netAdvantage) d20 = rollAdvantage(1, 20);
          else if (saveEval.netDisadvantage) d20 = rollDisadvantage(1, 20);
          const total = d20 + baseMod + saveEval.bonusTotal;
          if (total >= Number(acSpec.saveDc)) {
            blockedBySave = true;
            io.emit('logMessage', {
              message: `🎲 [${recvDesc.name}] ${sourceLabel} Save Success (${abUp} ${total} vs DC ${acSpec.saveDc}) — [${acSpec.customCondition?.label || acSpec.key}] engellendi.`,
              color: '#10b981'
            });
          }
        }
      }
      if (!blockedBySave) {
        applyCustomOrCanonicalStatusEffect(recvDesc.targetType, recvDesc.targetId, acSpec, {
          source: `atomic:${sourceLabel}`,
          sourceTokenId: actorDesc.targetId,
          sourceName: actorDesc.name,
          sourceType: actorDesc.targetType,
          linkedConcentrationId,
          spellName
        });
        appliedAny = true;
      }
    };
    if (effects.applyCondition) applyOneCond(effects.applyCondition, tgtDesc || actorDesc);
    if (effects.applyConditionToSelf) applyOneCond({ ...effects.applyConditionToSelf, target: 'self' }, actorDesc);

    // 5. Öz Durum Temizleme (locked hariç)
    if (Array.isArray(effects.cleanseSelfConditions) && effects.cleanseSelfConditions.length > 0) {
      const currentList = [...getTokenActiveEffects(actorDesc.targetType, actorDesc.targetId)];
      for (const eff of currentList) {
        if (!eff || eff.locked) continue;
        const k = eff.key || resolveConditionKey(eff);
        if (k && effects.cleanseSelfConditions.includes(k)) {
          removeStatusEffectFromTarget(actorDesc.targetType, actorDesc.targetId, eff.id, { silent: false });
          appliedAny = true;
        }
      }
    }

    // 6. Zorunlu Hareket (pushCells / pullCells)
    if (tgtDesc && ((Number(effects.pushCells) || 0) > 0 || (Number(effects.pullCells) || 0) > 0)) {
      const dir = (Number(effects.pullCells) || 0) > 0 && !(Number(effects.pushCells) > 0) ? 'pull' : 'push';
      const cells = dir === 'pull' ? Number(effects.pullCells) : Number(effects.pushCells);
      const disp = await applyForcedTokenDisplacement({
        sourceType: actorDesc.targetType,
        sourceId: actorDesc.targetId,
        targetType: tgtDesc.targetType,
        targetId: tgtDesc.targetId,
        direction: dir,
        cells,
        saveAbility: effects.saveAbility || effects.saveStat || null,
        saveDc: effects.saveDc || null,
        reason: sourceLabel,
        triggerDepth: triggerDepth + 1
      });
      if (disp?.moved) appliedAny = true;
    }

    // 7. Sıçrama Alan Hasarı (splashDamage) — 3D + LoE + triggerDepth korumalı
    if (!isAoEChild && triggerDepth < 1 && effects.splashDamage && tgtDesc) {
      const sp = effects.splashDamage;
      const tPos = tgtDesc.marker || tgtDesc.player;
      const gs = Math.max(10, Number(state.mapGridSettings?.size) || 50);
      const mapW = Math.max(200, Number(state.mapGridSettings?.width) || 2000);
      const mapH = Math.max(200, Number(state.mapGridSettings?.height) || 1500);
      const scaledFog = state.fogState
        ? scaleFogGeometryToMap(state.fogState, state.fogState.refWidth || mapW, state.fogState.refHeight || mapH)
        : null;
      if (tPos && tPos.x != null) {
        const tSize = Math.max(10, Number(tPos.size) || gs);
        const tAlt = getEntityAltitude(tgtDesc.targetType, tgtDesc.targetId);
        const candidates = collectAliveTokensForSpatialChecks(tgtDesc.targetType, tgtDesc.targetId);
        const rolledSplash = rollSimpleDiceExpr({ dice: sp.damageDice || '', flat: sp.damageFlat || 0 }, rollFn);
        if (rolledSplash.total > 0) {
          for (const cand of candidates) {
            if (cand.targetType === actorDesc.targetType && String(cand.targetId) === String(actorDesc.targetId)) continue;
            const candDesc = resolveTargetDescriptor(cand.targetType, cand.targetId);
            if (!candDesc) continue;
            if (sp.targetFilter === 'enemies' && !areEntitiesHostile(actorDesc.entity || {}, Boolean(actorDesc.isMarker), candDesc.entity || {}, Boolean(candDesc.isMarker))) continue;
            const d3Obj = compute3DDistanceCells(
              { x: tPos.x, y: tPos.y, size: tSize, altitude: tAlt },
              { x: cand.x, y: cand.y, size: cand.size, altitude: cand.altitude },
              { gridSize: gs, snapToGrid: Boolean(state.mapGridSettings?.snapToGrid) }
            );
            const d3 = Number(d3Obj?.effectiveCells ?? 999);
            if (d3 > Number(sp.radiusCells) + 0.05) continue;
            if (scaledFog && typeof hasLineOfEffect === 'function') {
              if (!hasLineOfEffect(Number(tPos.x) + tSize / 2, Number(tPos.y) + tSize / 2, cand.cx, cand.cy, scaledFog.walls || [], scaledFog.interiors || [])) continue;
            }
            let dmgAmt = rolledSplash.total;
            if (sp.saveAbility && Number(sp.saveDc) > 0) {
              const abLow = String(sp.saveAbility).trim().toLowerCase();
              const saveEval = evaluateSavingThrow({ targetEffects: getTokenActiveEffects(cand.targetType, cand.targetId), ability: abLow });
              const baseMod = getEntitySavingThrowBonus(candDesc, abLow);
              const d20 = saveEval.netAdvantage ? rollAdvantage(1, 20) : (saveEval.netDisadvantage ? rollDisadvantage(1, 20) : rollFn(1, 20));
              if (!saveEval.autoFail && (d20 + baseMod + saveEval.bonusTotal) >= Number(sp.saveDc)) {
                dmgAmt = sp.halfOnSave ? Math.floor(dmgAmt / 2) : 0;
              }
            }
            if (dmgAmt > 0) {
              const out = computeItemDirectDamageOutcome(candDesc, dmgAmt, sp.damageType || 'fire');
              const delta = applyDirectHpAndTempDeltaToDesc(candDesc, { setHp: out.newHp, setTempHp: out.newTempHp });
              if (delta?.charId) await safeUpdateBg3CharDb(delta.charId, { current_hp: out.newHp, temp_hp: out.newTempHp });
              if (candDesc.marker && out.newHp <= 0) checkMarkerDestructionHooks(candDesc.marker.id, 'damage');
              if (out.appliedDamage > 0) {
                await handleEntityHpTransition(candDesc.targetType, candDesc.targetId, {
                  oldHp: out.curHp, newHp: out.newHp, damageApplied: out.appliedDamage, tempHpAbsorbed: out.tempHpAbsorbed, maxHp: out.maxHp, cause: 'splash_damage'
                });
                checkConcentrationOnDamage(candDesc.targetType, candDesc.targetId, out.appliedDamage);
              }
              io.emit('combatDamageImpact', {
                targetType: candDesc.targetType,
                targetId: candDesc.targetId,
                damage: out.appliedDamage,
                damageType: sp.damageType || 'fire',
                isCrit: false,
                isTriggeredEffect: true,
                sourceLabel: `${sourceLabel} (Chain Bounce)`
              });
              io.emit('logMessage', {
                message: `💥 [${candDesc.name}] ${sourceLabel} chain bounce: ${out.appliedDamage} ${getDamageTypeLabel(sp.damageType || 'fire')} damage!`,
                color: '#f97316'
              });
              appliedAny = true;
            }
          }
        }
      }
    }

    // 8. Hedef konumunda yüzey oluşturma (spawnSurfaceAtTarget)
    if (effects.spawnSurfaceAtTarget && tgtDesc) {
      const sf = effects.spawnSurfaceAtTarget;
      const tPos = tgtDesc.marker || tgtDesc.player;
      if (tPos && tPos.x != null) {
        const gs = Math.max(10, Number(state.mapGridSettings?.size) || 50);
        const tSize = Math.max(10, Number(tPos.size) || gs);
        const cx = Number(tPos.x) + tSize / 2;
        const cy = Number(tPos.y) + tSize / 2;
        const tAlt = getEntityAltitude(tgtDesc.targetType, tgtDesc.targetId);
        const surfNorm = normalizeSurfaceRecord({
          surfaceType: sf.surfaceType,
          x: cx,
          y: cy,
          radiusPx: (Number(sf.radiusCells) || 1.5) * gs,
          durationRounds: sf.durationRounds ?? 2,
          altitude: tAlt,
          ...(sf.saveDc ? { saveDc: sf.saveDc } : {}),
          createdBy: actorDesc.name
        });
        if (surfNorm) {
          const markerRec = toTerrainMarkerRecord(surfNorm);
          state.markers[markerRec.id] = markerRec;
          emitMarkerEventScoped(io, state, 'newMarker', markerRec);
          markTargetsTriggeredForSurface(markerRec.id, [{ targetType: tgtDesc.targetType, targetId: tgtDesc.targetId }]);
          await applySurfaceElementalReactionsAtPoint({
            x: cx,
            y: cy,
            radiusPx: surfNorm.radiusPx,
            surfaceType: surfNorm.surfaceType,
            elevationFt: tAlt,
            excludeSurfaceId: markerRec.id
          });
          io.emit('logMessage', {
            message: `🌊 [${sourceLabel}] created a ${surfNorm.name} surface under ${tgtDesc.name}!`,
            color: '#38bdf8'
          });
          appliedAny = true;
        }
      }
    }

    // 9. Kaynak yenileme (Hareket / Bonus Aksiyon / Aksiyon)
    if (actorDesc.combatant && state.combatState.active) {
      const curRes = actorDesc.combatant.turnResources || {};
      const nextRes = { ...curRes };
      let resChanged = false;
      if (Number(effects.restoreMovementFt || effects.grantMovement) > 0) {
        const bonusFt = parseInt(effects.restoreMovementFt || effects.grantMovement, 10) || 0;
        const baseSpd = actorDesc.combatant.effectiveSpeed ?? actorDesc.combatant.speed ?? 30;
        const prevMove = (nextRes.movement && typeof nextRes.movement === 'object') ? nextRes.movement : { current: baseSpd, max: baseSpd };
        nextRes.movement = {
          ...prevMove,
          max: (Number(prevMove.max) || baseSpd) + bonusFt,
          current: Math.max(0, (Number(prevMove.current) || 0) + bonusFt)
        };
        resChanged = true;
      }
      if (effects.restoreBonusAction && nextRes.bonusAction) {
        nextRes.bonusAction = { ...nextRes.bonusAction, current: Math.min(nextRes.bonusAction.max || 1, (nextRes.bonusAction.current || 0) + 1) };
        resChanged = true;
      }
      if (effects.restoreAction && nextRes.action) {
        nextRes.action = { ...nextRes.action, current: Math.min(nextRes.action.max || 1, (nextRes.action.current || 0) + 1) };
        resChanged = true;
      }
      if (resChanged) {
        actorDesc.combatant.turnResources = nextRes;
        combatNeedsEmit = true;
        appliedAny = true;
      }
    }

    if (combatNeedsEmit && state.combatState.active) {
      emitCombatStateScoped(io, state);
    }
    return { appliedAny, bonusDamages, logs };
  }

  async function executeTriggeredItemActions({ actorType, actorId, trigger, context = {}, oncePerTurnUsed = null } = {}) {
    const actorDesc = resolveTargetDescriptor(actorType, actorId);
    if (!actorDesc) return { triggered: [], bonusDamages: [], logs: [] };

    const actorEnt = {
      ...(actorDesc.combatant || {}),
      ...(actorDesc.entity || {}),
      ...(actorDesc.character || {}),
      ...(actorDesc.marker || {}),
      deathSaves: getEntityDeathSaves(actorDesc.targetType, actorDesc.targetId),
      isDead: Boolean(actorDesc.combatant?.isDead)
    };

    const combatantTracker = actorDesc.combatant;
    let normalizedTrackerObj = null;
    if (combatantTracker) {
      const rawT = combatantTracker._itemOncePerTurnUsed;
      if (rawT && typeof rawT === 'object' && !Array.isArray(rawT) && !(rawT instanceof Set) && !(rawT instanceof Map)) {
        normalizedTrackerObj = rawT;
      } else {
        normalizedTrackerObj = {};
        if (rawT instanceof Map) {
          rawT.forEach((v, k) => { normalizedTrackerObj[String(k)] = Number(v) || 0; });
        } else if (rawT instanceof Set || Array.isArray(rawT)) {
          rawT.forEach(k => {
            const ks = String(k);
            normalizedTrackerObj[ks] = (Number(normalizedTrackerObj[ks]) || 0) + 1;
          });
        }
        combatantTracker._itemOncePerTurnUsed = normalizedTrackerObj;
      }
    }
    const passedTracker = oncePerTurnUsed || normalizedTrackerObj;

    const liveUses = normalizeItemAbilityUses(actorEnt.item_ability_uses ?? actorEnt.itemAbilityUses ?? combatantTracker?.item_ability_uses);
    const evalRes = evaluateTriggeredItemEffects({
      entity: actorEnt,
      trigger,
      context,
      itemsCatalog: state.bg3Items || [],
      oncePerTurnUsed: passedTracker,
      restUsesMap: liveUses
    });

    if (combatantTracker && normalizedTrackerObj && passedTracker !== normalizedTrackerObj && Array.isArray(evalRes.consumedOnceKeys) && evalRes.consumedOnceKeys.length > 0) {
      evalRes.consumedOnceKeys.forEach(k => {
        normalizedTrackerObj[k] = (Number(normalizedTrackerObj[k]) || 0) + 1;
      });
    }
    if (Array.isArray(evalRes.consumedRestKeys) && evalRes.consumedRestKeys.length > 0) {
      evalRes.consumedRestKeys.forEach(rk => { liveUses[rk] = (liveUses[rk] || 0) + 1; });
      if (actorDesc.marker) actorDesc.marker.item_ability_uses = liveUses;
      if (actorDesc.character) {
        actorDesc.character.item_ability_uses = liveUses;
        actorDesc.character.itemAbilityUses = liveUses;
        safeUpdateBg3CharDb(actorDesc.character.id, { item_ability_uses: liveUses });
      }
      if (actorDesc.combatant) actorDesc.combatant.item_ability_uses = liveUses;
    }

    const bonusDamages = [];
    const logs = [];
    let combatNeedsEmit = false;
    const depth = Number(context.triggerDepth || 0);

    for (const trig of evalRes.triggered) {
      const effs = trig.effects || {};
      let floatingText = '';
      let floatingColor = '#f59e0b';

      if (effs.bonusDamage) {
        const rolled = rollSimpleDiceExpr(effs.bonusDamage, rollDie);
        const dmgType = effs.bonusDamage.type || 'magic';
        if (rolled.total > 0) {
          bonusDamages.push({
            itemId: trig.itemId,
            itemName: trig.itemName,
            label: trig.label,
            total: rolled.total,
            rawTotal: rolled.rawTotal,
            breakdown: rolled.breakdown,
            type: dmgType
          });
          if (!context.deferDamageToCaller && context.targetId) {
            const tgtDesc = resolveTargetDescriptor(context.targetType, context.targetId);
            if (tgtDesc) {
              const out = computeItemDirectDamageOutcome(tgtDesc, rolled.total, dmgType);
              const delta = applyDirectHpAndTempDeltaToDesc(tgtDesc, { setHp: out.newHp, setTempHp: out.newTempHp });
              if (delta?.charId) await safeUpdateBg3CharDb(delta.charId, { current_hp: out.newHp, temp_hp: out.newTempHp });
              if (tgtDesc.marker && out.newHp <= 0) checkMarkerDestructionHooks(tgtDesc.marker.id, 'damage');
              if (out.appliedDamage > 0) {
                await handleEntityHpTransition(tgtDesc.targetType, tgtDesc.targetId, {
                  oldHp: out.curHp, newHp: out.newHp, damageApplied: out.appliedDamage, tempHpAbsorbed: out.tempHpAbsorbed, maxHp: out.maxHp, cause: 'item_triggered'
                });
                checkConcentrationOnDamage(tgtDesc.targetType, tgtDesc.targetId, out.appliedDamage);
              }
              io.emit('combatDamageImpact', {
                targetType: tgtDesc.targetType,
                targetId: tgtDesc.targetId,
                damage: out.appliedDamage,
                damageType: dmgType,
                isCrit: false,
                isTriggeredEffect: true,
                sourceLabel: `${trig.itemName} (${trig.label})`
              });
            }
          }
          const logMsg = `⚡ [${actorDesc.name}] ${trig.itemName} (${trig.label}): +${rolled.total} ${getDamageTypeLabel(dmgType)} (${rolled.breakdown})`;
          logs.push(logMsg);
          io.emit('logMessage', { message: logMsg, color: '#f59e0b' });
          floatingText = `⚡ +${rolled.total} ${getDamageTypeLabel(dmgType)}`;
        }
      }

      if (effs.thornsDamage && context.attackerId && depth === 0) {
        const oppDesc = resolveTargetDescriptor(context.attackerType, context.attackerId);
        if (oppDesc) {
          const rolled = rollSimpleDiceExpr(effs.thornsDamage, rollDie);
          const dmgType = effs.thornsDamage.type || 'fire';
          if (rolled.total > 0) {
            const out = computeItemDirectDamageOutcome(oppDesc, rolled.total, dmgType);
            const delta = applyDirectHpAndTempDeltaToDesc(oppDesc, { setHp: out.newHp, setTempHp: out.newTempHp });
            if (delta?.charId) {
              await safeUpdateBg3CharDb(delta.charId, { current_hp: out.newHp, temp_hp: out.newTempHp });
            } else if (oppDesc.marker) {
              oppDesc.marker.hp = out.newHp;
              oppDesc.marker.tempHp = out.newTempHp;
              emitMarkerEventScoped(io, state, 'updateMarkerData', oppDesc.marker);
              if (out.newHp <= 0) checkMarkerDestructionHooks(oppDesc.marker.id, 'damage');
            }
            if (oppDesc.combatant) combatNeedsEmit = true;

            io.emit('combatDamageImpact', {
              targetType: oppDesc.targetType,
              targetId: oppDesc.targetId,
              damage: out.appliedDamage,
              damageType: dmgType,
              isCrit: false,
              isTriggeredEffect: true,
              sourceLabel: `${trig.itemName} (Misilleme)`
            });
            io.emit('statusFloatingText', {
              targetType: oppDesc.targetType,
              targetId: oppDesc.targetId,
              text: `🌹 -${out.appliedDamage} ${getDamageTypeLabel(dmgType)} (${trig.itemName})`,
              color: '#f97316'
            });
            if (out.appliedDamage > 0) {
              await handleEntityHpTransition(oppDesc.targetType, oppDesc.targetId, {
                oldHp: out.curHp,
                newHp: out.newHp,
                damageApplied: out.appliedDamage,
                tempHpAbsorbed: out.tempHpAbsorbed,
                maxHp: out.maxHp,
                cause: 'item_thorns'
              });
              checkConcentrationOnDamage(oppDesc.targetType, oppDesc.targetId, out.appliedDamage);
            }
            const logMsg = `🌹 [${actorDesc.name} → ${oppDesc.name}] ${trig.itemName} (${trig.label}): ${out.appliedDamage} ${getDamageTypeLabel(dmgType)} retaliation damage! (${rolled.breakdown})`;
            logs.push(logMsg);
            io.emit('logMessage', { message: logMsg, color: '#f97316' });
            floatingText = floatingText || `🌹 Misilleme -${out.appliedDamage}`;
            floatingColor = '#f97316';
          }
        }
      }

      // Diğer tüm birleşik atomik efektler (heal, lifestealPercent, tempHp, customCondition, cleanse, push/pull, splash, spawnSurface, resources)
      const restEffects = { ...effs };
      delete restEffects.bonusDamage;
      delete restEffects.thornsDamage;
      if (restEffects.applyCondition && restEffects.applyCondition.target === 'attacker' && context.attackerId) {
        const atkDesc = resolveTargetDescriptor(context.attackerType, context.attackerId);
        if (atkDesc) {
          await executeAtomicEffectsBundle({
            actorType: actorDesc.targetType,
            actorId: actorDesc.targetId,
            targetType: atkDesc.targetType,
            targetId: atkDesc.targetId,
            effects: { applyCondition: { ...restEffects.applyCondition, target: 'target' } },
            sourceLabel: `${trig.itemName} (${trig.label})`,
            triggerDepth: depth,
            damageApplied: Number(context.damageApplied || 0)
          });
          delete restEffects.applyCondition;
        }
      }
      if (Object.keys(restEffects).length > 0) {
        const bundleRes = await executeAtomicEffectsBundle({
          actorType: actorDesc.targetType,
          actorId: actorDesc.targetId,
          targetType: context.targetType || null,
          targetId: context.targetId || null,
          effects: restEffects,
          sourceLabel: `${trig.itemName} (${trig.label})`,
          triggerDepth: depth,
          damageApplied: Number(context.damageApplied || 0),
          deferDamageToCaller: true
        });
        if (Array.isArray(bundleRes.logs)) logs.push(...bundleRes.logs);
      }

      if (floatingText) {
        io.emit('itemEffectTriggered', {
          targetType: actorDesc.targetType,
          targetId: actorDesc.targetId,
          itemId: trig.itemId,
          itemName: trig.itemName,
          label: trig.label,
          trigger: trig.trigger,
          floatingText,
          color: floatingColor
        });
      }
    }

    if (combatNeedsEmit && state.combatState.active) {
      emitCombatStateScoped(io, state);
    }

    return { triggered: evalRes.triggered, bonusDamages, logs };
  }

  async function dmRechargeItemAbilities({ scope = 'single', targetType = null, targetId = null, restType = 'all' } = {}) {
    const targets = scope === 'party'
      ? resolveRestTargets({ scope: 'party' })
      : [resolveTargetDescriptor(targetType, targetId)].filter(Boolean);

    if (targets.length === 0) {
      return { success: false, error: 'Yenilenecek hedef not found.' };
    }

    const recharged = [];
    for (const desc of targets) {
      const ent = desc.character || desc.marker || desc.entity || desc.combatant || {};
      const curUses = normalizeItemAbilityUses(ent.item_ability_uses ?? ent.itemAbilityUses ?? desc.combatant?.item_ability_uses);
      const nextUses = rechargeItemAbilitiesByRest(curUses, ent, state.bg3Items || [], restType || 'all');

      if (desc.marker) {
        desc.marker.item_ability_uses = nextUses;
        emitMarkerEventScoped(io, state, 'updateMarkerData', desc.marker);
      } else if (desc.character) {
        desc.character.item_ability_uses = nextUses;
        desc.character.itemAbilityUses = nextUses;
        await safeUpdateBg3CharDb(desc.character.id, { item_ability_uses: nextUses });
        if (desc.socketId) {
          io.emit('characterUpdated', {
            id: desc.socketId,
            characterId: desc.character.id,
            updates: { item_ability_uses: nextUses, itemAbilityUses: nextUses }
          });
        }
      }
      if (desc.combatant) {
        desc.combatant.item_ability_uses = nextUses;
      }

      io.emit('statusFloatingText', {
        targetType: desc.targetType,
        targetId: desc.targetId,
        text: '✨ Item Charges Restored',
        color: '#a855f7'
      });
      recharged.push(desc.name);
    }

    if (state.combatState.active) {
      emitCombatStateScoped(io, state);
    }
    if (recharged.length > 0) {
      io.emit('logMessage', {
        message: `✨ [DM]: Restored equipped item ability charges for ${recharged.join(', ')} (${restType}).`,
        color: '#a855f7'
      });
    }
    return { success: true, recharged };
  }

  function removeConditionsByKey(targetType, targetId, keys = []) {
    if (!Array.isArray(keys) || keys.length === 0) return;
    const keySet = new Set(keys.map(k => String(k).toLowerCase()));
    const current = [...getTokenActiveEffects(targetType, targetId)];
    current.forEach(eff => {
      if (!eff || !eff.id) return;
      const effKey = String(eff.key || '').toLowerCase();
      if (keySet.has(effKey) || (keySet.has('unconscious') && eff.effects?.unconscious) || (keySet.has('prone') && eff.effects?.prone)) {
        removeStatusEffectFromTarget(targetType, targetId, eff.id, { silent: true });
      }
    });
  }

  function ensureConditionPresent(targetType, targetId, keyName) {
    const current = getTokenActiveEffects(targetType, targetId);
    const already = current.some(e => e && (e.key === keyName || (e.effects && e.effects[keyName])));
    if (already) return;
    applyStatusEffectToTarget(targetType, targetId, {
      id: `bg3_status_${keyName}`,
      key: keyName,
      duration: null
    });
  }

  function getEntityDeathSaves(targetType, targetId) {
    const desc = resolveTargetDescriptor(targetType, targetId);
    if (!desc) return createDefaultDeathSaves(DEATH_STATUSES.ALIVE);
    const ent = desc.entity || desc.combatant || {};
    const curHp = desc.isMarker
      ? (desc.marker?.hp ?? desc.combatant?.hpCurrent)
      : (desc.character?.current_hp ?? desc.character?.hp_current ?? desc.combatant?.hpCurrent);
    return normalizeDeathSaves(
      ent.death_saves ?? ent.deathSaves ?? desc.combatant?.deathSaves,
      curHp,
      shouldUseDeathSaves(ent, desc.isMarker)
    );
  }

  function setEntityDeathSaves(targetType, targetId, dsObj) {
    const desc = resolveTargetDescriptor(targetType, targetId);
    if (!desc) return false;
    const norm = normalizeDeathSaves(dsObj, null, shouldUseDeathSaves(desc.entity || {}, desc.isMarker));

    if (desc.marker) {
      desc.marker.death_saves = norm;
      desc.marker.deathSaves = norm;
      desc.marker.isDead = norm.status === DEATH_STATUSES.DEAD;
      emitMarkerEventScoped(io, state, 'updateMarkerData', desc.marker);
    } else if (desc.player) {
      desc.player.death_saves = norm;
      desc.player.deathSaves = norm;
      desc.player.isDead = norm.status === DEATH_STATUSES.DEAD;
      if (desc.character) {
        desc.character.death_saves = norm;
        desc.character.deathSaves = norm;
        desc.character.isDead = norm.status === DEATH_STATUSES.DEAD;
      }
      io.emit('characterUpdated', {
        id: desc.socketId,
        characterId: desc.character?.id || desc.targetId,
        updates: { death_saves: norm, deathSaves: norm, isDead: norm.status === DEATH_STATUSES.DEAD }
      });
    }

    if (desc.combatant) {
      desc.combatant.deathSaves = norm;
      desc.combatant.death_saves = norm;
      desc.combatant.isDead = norm.status === DEATH_STATUSES.DEAD;
      syncCombatantResourcesAfterConditionChange(desc.targetId, desc.combatant.activeEffects);
    }

    if (state.combatState.active) {
      emitCombatStateScoped(io, state);
    }
    return true;
  }

  function setEntityHpInMemory(desc, nextHp, nextTempHp = undefined) {
    if (!desc) return;
    if (desc.marker) {
      desc.marker.hp = nextHp;
      if (nextTempHp !== undefined) desc.marker.tempHp = nextTempHp;
      emitMarkerEventScoped(io, state, 'updateMarkerData', desc.marker);
      syncCombatantHp(desc.marker.id, nextHp, desc.marker.maxHp);
    } else if (desc.player && desc.character) {
      desc.character.current_hp = nextHp;
      desc.character.hp_current = nextHp;
      if (nextTempHp !== undefined) {
        desc.character.temp_hp = nextTempHp;
        desc.character.tempHp = nextTempHp;
      }
      io.emit('characterUpdated', {
        id: desc.socketId,
        characterId: desc.character.id,
        updates: {
          current_hp: nextHp,
          hp_current: nextHp,
          ...(nextTempHp !== undefined ? { temp_hp: nextTempHp, tempHp: nextTempHp } : {})
        }
      });
      syncCombatantHp(desc.character.id, nextHp, desc.character.max_hp);
    }
    if (desc.combatant) {
      desc.combatant.hpCurrent = nextHp;
      if (nextTempHp !== undefined) desc.combatant.tempHp = nextTempHp;
    }
  }

  /**
   * 0 HP'ye düşme, Aşırı Hasar (Instant Death), yerdeyken darbe ve şifayla uyanma geçişlerini uygular.
   */
  async function handleEntityHpTransition(targetType, targetId, {
    oldHp = 10,
    newHp = 0,
    rawDamageAfterTemp = 0,
    damageApplied = 0,
    tempHpAbsorbed = 0,
    maxHp = 10,
    isCritical = false,
    isMeleeAttack = false,
    isHeal = false,
    reviveDead = false,
    clearProne = false,
    cause = null
  } = {}) {
    const desc = resolveTargetDescriptor(targetType, targetId);
    if (!desc) return null;

    const ent = desc.entity || desc.combatant || {};
    const curDs = getEntityDeathSaves(desc.targetType, desc.targetId);
    const effRawAfterTemp = rawDamageAfterTemp || Math.max(0, (Number(damageApplied) || 0) - (Number(tempHpAbsorbed) || 0));

    let result = null;
    if (isHeal && Number(newHp) > 0) {
      const healRes = applyHealingToDeathState({
        oldHp,
        healAmount: Math.max(1, Number(newHp) - Math.max(0, Number(oldHp) || 0)),
        maxHp,
        deathSaves: curDs,
        reviveDead
      });
      result = {
        deathSaves: healRes.deathSaves,
        transitioned: healRes.revived || curDs.status !== DEATH_STATUSES.ALIVE,
        becameAlive: healRes.revived || curDs.status !== DEATH_STATUSES.ALIVE,
        becameDowned: false,
        becameDead: false,
        damageWhileDowned: false,
        instantDeath: false,
        applyConditions: [],
        removeConditions: ['unconscious'],
        breakConcentration: false
      };
    } else {
      result = evaluateZeroHpTransition({
        oldHp,
        newHp,
        rawDamageAfterTemp: effRawAfterTemp,
        maxHp: maxHp || ent.max_hp || ent.maxHp || 10,
        entity: ent,
        isMarker: desc.isMarker,
        currentDeathSaves: curDs,
        instantDeathEnabled: state.combatState.instantDeathRule !== false,
        isCritical: Boolean(isCritical),
        isMeleeAttack: Boolean(isMeleeAttack)
      });
    }

    setEntityDeathSaves(desc.targetType, desc.targetId, result.deathSaves);
    if (!desc.isMarker && (desc.character?.id || desc.targetId)) {
      await safeUpdateBg3CharDb(desc.character?.id || desc.targetId, { death_saves: result.deathSaves });
    }

    if (result.breakConcentration) {
      breakConcentration(desc.targetType, desc.targetId, {
        reason: result.becameDead ? 'Death' : '0 HP (Unconscious)'
      });
    }

    if (Array.isArray(result.removeConditions) && result.removeConditions.length > 0) {
      removeConditionsByKey(desc.targetType, desc.targetId, result.removeConditions);
    }
    if (clearProne) {
      removeConditionsByKey(desc.targetType, desc.targetId, ['prone']);
    }
    if (Array.isArray(result.applyConditions) && result.applyConditions.length > 0) {
      result.applyConditions.forEach(cKey => ensureConditionPresent(desc.targetType, desc.targetId, cKey));
    }

    // Hedef kalıcı olarak ÖLDÜYSE (dead), üzerindeki başka büyücülere ait concentration koşullarını temizle ve odak kontrolü yap
    if (result.deathSaves && result.deathSaves.status === DEATH_STATUSES.DEAD) {
      const deadEffs = [...getTokenActiveEffects(desc.targetType, desc.targetId)];
      const concIdsToCheck = new Set();
      deadEffs.forEach(eff => {
        if (eff && eff.linkedConcentrationId) {
          concIdsToCheck.add(eff.linkedConcentrationId);
          if (!eff.locked && !eff.permanent) {
            removeStatusEffectFromTarget(desc.targetType, desc.targetId, eff.id, { silent: true, skipOrphanConcentrationCheck: true });
          }
        }
      });
      concIdsToCheck.forEach(concId => {
        checkAndCleanupOrphanedConcentration(concId, `${desc.name} died`);
      });
    } else if (Number(newHp) > 0 && result.deathSaves && result.deathSaves.status === DEATH_STATUSES.ALIVE) {
      ensureAliveStateWhenPositiveHp(desc.targetType, desc.targetId, newHp, { emitUpdates: true, persistDb: false });
    }

    if (result.instantDeath) {
      io.emit('statusFloatingText', { targetType: desc.targetType, targetId: desc.targetId, text: '💀 Instant Death (Massive Damage)!', color: '#dc2626' });
      io.emit('logMessage', {
        message: `💀 [MASSIVE DAMAGE / INSTANT DEATH]: ${desc.name} died instantly as ${result.overflowDamage} overflow damage exceeded Max HP (${maxHp})!`,
        color: '#dc2626'
      });
    } else if (result.becameDead && result.damageWhileDowned) {
      io.emit('statusFloatingText', { targetType: desc.targetType, targetId: desc.targetId, text: '💀 DEAD (3 Fails)!', color: '#dc2626' });
      io.emit('logMessage', {
        message: `💀 [DEAD]: ${desc.name} reached 3 Death Save Failures while Downed and died!`,
        color: '#dc2626'
      });
    } else if (result.damageWhileDowned) {
      io.emit('statusFloatingText', {
        targetType: desc.targetType,
        targetId: desc.targetId,
        text: `💔 +${result.addedFailures} Death Fail (${result.deathSaves.failures}/3)`,
        color: '#ef4444'
      });
      io.emit('logMessage', {
        message: `💔 [0 HP DAMAGE]: ${desc.name} took ${isCritical || isMeleeAttack ? 'Critical ' : ''}damage while Downed (+${result.addedFailures} Failure → ${result.deathSaves.failures}/3).`,
        color: '#ef4444'
      });
    } else if (result.becameDowned) {
      io.emit('statusFloatingText', { targetType: desc.targetType, targetId: desc.targetId, text: '🩸 DOWNED (0 HP)!', color: '#f97316' });
      io.emit('logMessage', {
        message: `🩸 [DOWNED]: ${desc.name} dropped to 0 HP! Must make Death Saving Throws each turn.`,
        color: '#f97316'
      });
    } else if (result.becameDead) {
      io.emit('statusFloatingText', { targetType: desc.targetType, targetId: desc.targetId, text: '💀 DEAD!', color: '#dc2626' });
      io.emit('logMessage', {
        message: `💀 [DEAD]: ${desc.name} dropped to 0 HP and died.`,
        color: '#dc2626'
      });
    } else if (result.becameAlive && oldHp <= 0) {
      io.emit('statusFloatingText', { targetType: desc.targetType, targetId: desc.targetId, text: '💚 Revived!', color: '#22c55e' });
      io.emit('logMessage', {
        message: `💚 [REVIVED]: ${desc.name} regained consciousness (remains Prone).`,
        color: '#22c55e'
      });
    }

    if (desc.combatant) {
      syncCombatantResourcesAfterConditionChange(desc.targetId, getTokenActiveEffects(desc.targetType, desc.targetId));
    }
    if (state.combatState.active) {
      emitCombatStateScoped(io, state);
    }

    return result;
  }

  /**
   * Downed durumundaki savaşçı için BG3 / 5e Ölüm Kurtarma Zarı (Death Save) atar.
   */
  async function rollCombatantDeathSave(targetRef, options = {}) {
    let desc = null;
    if (targetRef && typeof targetRef === 'object' && targetRef.id) {
      const tType = targetRef.isMarker ? 'marker' : 'character';
      const tId = targetRef.isMarker ? targetRef.id : (targetRef.characterId || targetRef.id);
      desc = resolveTargetDescriptor(tType, tId);
    } else if (typeof targetRef === 'string') {
      desc = resolveTargetDescriptor(options.targetType || null, targetRef);
    }
    if (!desc) return { ok: false, error: 'Target not found.' };

    const curDs = getEntityDeathSaves(desc.targetType, desc.targetId);
    if (curDs.status !== DEATH_STATUSES.DOWNED) {
      return { ok: false, error: 'Death Saving Throws can only be rolled for Downed targets.' };
    }

    const activeEffects = getTokenActiveEffects(desc.targetType, desc.targetId);
    let equipSaveBonus = 0;
    try {
      const eff = calculateEffectiveStats(desc.entity || desc.combatant || {}, state.bg3Items || []);
      equipSaveBonus = Number(eff?.savingThrowBonus) || 0;
    } catch (_) {
      equipSaveBonus = 0;
    }

    const rollRes = rollDeathSavingThrow({
      deathSaves: curDs,
      activeConditions: activeEffects,
      savingThrowBonus: equipSaveBonus,
      fixedD20: options.fixedD20,
      fixedBlessRoll: options.fixedBlessRoll,
      fixedBaneRoll: options.fixedBaneRoll
    });

    setEntityDeathSaves(desc.targetType, desc.targetId, rollRes.deathSaves);
    const charDbId = !desc.isMarker ? (desc.character?.id || desc.targetId) : null;

    if (rollRes.outcome === 'nat20_revive') {
      setEntityHpInMemory(desc, 1);
      removeConditionsByKey(desc.targetType, desc.targetId, ['unconscious']);
      if (charDbId) {
        await safeUpdateBg3CharDb(charDbId, { current_hp: 1, death_saves: rollRes.deathSaves });
      }
      if (desc.combatant) {
        desc.combatant.activeEffects = getTokenActiveEffects(desc.targetType, desc.targetId);
        resetTurnResources(desc.combatant, desc.entity || desc.combatant);
      }
      io.emit('statusFloatingText', {
        targetType: desc.targetType,
        targetId: desc.targetId,
        text: '✨ Crit Recovery! +1 HP',
        color: '#22c55e'
      });
      io.emit('logMessage', {
        message: `🎲✨ [NAT 20 — CRITICAL RECOVERY!]: ${desc.name} rolled a Natural 20 on their Death Saving Throw and regained 1 HP! (Remains Prone)`,
        color: '#22c55e',
        fromStructured: true
      });
      emitCombatLog({
        category: 'death_save',
        summary: `🎲 ${desc.name}: Death Save Nat 20! (Revived with +1 HP)`,
        badge: 'CRIT', badgeCode: 'crit',
        details: {
          actionName: 'Death Saving Throw',
          rollType: 'death_save',
          rollBreakdown: `d20(20) → Natural 20 Critical Recovery`,
          hpChange: '0 → 1 HP',
          sideEffects: ['Regained consciousness with 1 HP (Prone)']
        }
      });
    } else {
      if (charDbId) {
        await safeUpdateBg3CharDb(charDbId, { death_saves: rollRes.deathSaves });
      }
      if (rollRes.outcome === 'stabilized') {
        io.emit('statusFloatingText', { targetType: desc.targetType, targetId: desc.targetId, text: '💛 Stabilized!', color: '#f59e0b' });
      } else if (rollRes.outcome === 'dead') {
        removeConditionsByKey(desc.targetType, desc.targetId, ['unconscious']);
        io.emit('statusFloatingText', { targetType: desc.targetType, targetId: desc.targetId, text: '💀 DEAD!', color: '#dc2626' });
      } else {
        const isPos = rollRes.outcome === 'success';
        io.emit('statusFloatingText', {
          targetType: desc.targetType,
          targetId: desc.targetId,
          text: isPos
            ? `💚 Success (${rollRes.deathSaves.successes}/3)`
            : `💔 Failure (${rollRes.deathSaves.failures}/3)`,
          color: isPos ? '#22c55e' : '#ef4444'
        });
      }

      const modParts = [`d20:${rollRes.d20}`];
      if (rollRes.blessRoll > 0) modParts.push(`+${rollRes.blessRoll}(Bless)`);
      if (rollRes.baneRoll > 0) modParts.push(`-${rollRes.baneRoll}(Bane)`);
      if (rollRes.savingThrowBonus !== 0) modParts.push(`${rollRes.savingThrowBonus > 0 ? '+' : ''}${rollRes.savingThrowBonus}(Ekipman)`);
      const detail = `${modParts.join(' ')} = ${rollRes.total}`;
      const outcomeMsg = rollRes.outcome === 'stabilized'
        ? '💛 STABILIZED (3 Successes)'
        : (rollRes.outcome === 'dead'
          ? '💀 DEAD (3 Failures)'
          : (rollRes.outcome === 'crit_fail'
            ? '💥 NAT 1 (+2 Failures)'
            : (rollRes.outcome === 'success' ? '✅ Success (+1)' : '❌ Failure (+1)')));
      io.emit('logMessage', {
        message: `🎲 [Death Saving Throw — ${desc.name}]: [${detail}] → ${outcomeMsg} (${rollRes.deathSaves.successes}B / ${rollRes.deathSaves.failures}K)`,
        color: rollRes.outcome === 'dead' ? '#dc2626' : (rollRes.outcome === 'success' || rollRes.outcome === 'stabilized' ? '#22c55e' : '#f97316'),
        fromStructured: true
      });
      emitCombatLog({
        category: 'death_save',
        summary: `🎲 ${desc.name}: ${outcomeMsg} (${rollRes.deathSaves.successes}B / ${rollRes.deathSaves.failures}K)`,
        badge: rollRes.outcome === 'dead' ? 'DEATH' : (rollRes.outcome === 'crit_fail' ? 'CRIT' : null),
      badgeCode: rollRes.outcome === 'dead' ? 'death' : (rollRes.outcome === 'crit_fail' ? 'crit' : null),
        details: {
          actionName: 'Death Saving Throw',
          rollType: 'death_save',
          rollBreakdown: `${detail} vs DC 10`,
          advantageState: rollRes.hasAdvantage ? 'advantage' : (rollRes.hasDisadvantage ? 'disadvantage' : 'normal'),
          sideEffects: [`Successes: ${rollRes.deathSaves.successes}/3 | Failures: ${rollRes.deathSaves.failures}/3`]
        }
      });
    }

    io.emit('deathSaveRolled', {
      targetType: desc.targetType,
      targetId: desc.targetId,
      name: desc.name,
      result: rollRes
    });

    if (state.combatState.active) {
      emitCombatStateScoped(io, state);
      const activeC = state.combatState.combatants[state.combatState.currentTurnIndex];
      if (rollRes.autoEndTurn && options.autoAdvance !== false && desc.combatant && activeC && String(activeC.id) === String(desc.combatant.id)) {
        await advanceCombatTurn();
      }
    }

    return { ok: true, result: rollRes };
  }

  /**
   * DM manuel ölüm/yaşam kontrolü ve Help (Kaldırma / Stabilize) yardımcısı.
   */
  async function dmManageDeathState(targetType, targetId, payload = {}) {
    const mode = String(payload?.mode || '');
    if (mode === 'set_rules') {
      if (payload.instantDeathRule !== undefined) {
        state.combatState.instantDeathRule = Boolean(payload.instantDeathRule);
      }
      if (payload.helpDownedMode !== undefined) {
        state.combatState.helpDownedMode = payload.helpDownedMode === '5e_stabilize' ? '5e_stabilize' : 'bg3';
      }
      emitCombatStateScoped(io, state);
      return { ok: true };
    }

    const desc = resolveTargetDescriptor(targetType, targetId);
    if (!desc) return { ok: false, error: 'Target not found.' };
    const charDbId = !desc.isMarker ? (desc.character?.id || desc.targetId) : null;
    const ent = desc.entity || desc.combatant || {};
    const maxHp = Math.max(1, Number(ent.max_hp ?? ent.maxHp ?? desc.combatant?.hpMax ?? 10) || 10);
    let ds = getEntityDeathSaves(desc.targetType, desc.targetId);

    if (mode === 'set_uses_death_saves') {
      const enabled = Boolean(payload.usesDeathSaves);
      if (desc.marker) {
        desc.marker.uses_death_saves = enabled;
        desc.marker.usesDeathSaves = enabled;
        emitMarkerEventScoped(io, state, 'updateMarkerData', desc.marker);
      } else if (desc.character) {
        desc.character.uses_death_saves = enabled;
        desc.character.usesDeathSaves = enabled;
        if (charDbId) await safeUpdateBg3CharDb(charDbId, { uses_death_saves: enabled });
      }
      if (desc.combatant) {
        desc.combatant.uses_death_saves = enabled;
        desc.combatant.usesDeathSaves = enabled;
      }
      if (state.combatState.active) emitCombatStateScoped(io, state);
      io.emit('logMessage', {
        message: `⚙️ [DM Death Save]: Death Saves at 0 HP ${enabled ? 'ENABLED' : 'DISABLED'} for ${desc.name}.`,
        color: '#e5c158'
      });
      return { ok: true, usesDeathSaves: enabled };
    }

    if (mode === 'adjust_success' || mode === 'adjust_failure') {
      const delta = parseInt(payload.delta, 10) || 0;
      if (mode === 'adjust_success') {
        const nextS = clampNumber((ds.successes || 0) + delta, 0, 3);
        ds = {
          status: nextS >= 3 ? DEATH_STATUSES.STABILIZED : (ds.failures >= 3 ? DEATH_STATUSES.DEAD : DEATH_STATUSES.DOWNED),
          successes: nextS,
          failures: ds.failures || 0
        };
      } else {
        const nextF = clampNumber((ds.failures || 0) + delta, 0, 3);
        ds = {
          status: nextF >= 3 ? DEATH_STATUSES.DEAD : (ds.successes >= 3 ? DEATH_STATUSES.STABILIZED : DEATH_STATUSES.DOWNED),
          successes: nextF >= 3 ? 0 : (ds.successes || 0),
          failures: nextF
        };
      }
      setEntityDeathSaves(desc.targetType, desc.targetId, ds);
      if (ds.status === DEATH_STATUSES.DEAD) {
        removeConditionsByKey(desc.targetType, desc.targetId, ['unconscious']);
      }
      if (charDbId) await safeUpdateBg3CharDb(charDbId, { death_saves: ds });
      return { ok: true, deathSaves: ds };
    }

    if (mode === 'stabilize') {
      ds = createDefaultDeathSaves(DEATH_STATUSES.STABILIZED);
      setEntityHpInMemory(desc, 0);
      setEntityDeathSaves(desc.targetType, desc.targetId, ds);
      ensureConditionPresent(desc.targetType, desc.targetId, 'unconscious');
      ensureConditionPresent(desc.targetType, desc.targetId, 'prone');
      if (charDbId) await safeUpdateBg3CharDb(charDbId, { current_hp: 0, death_saves: ds });
      io.emit('statusFloatingText', { targetType: desc.targetType, targetId: desc.targetId, text: '💛 Stabilized!', color: '#f59e0b' });
      io.emit('logMessage', { message: `💛 [Stabilize]: ${desc.name} stabilize edildi (0 HP, zar atmayacak).`, color: '#f59e0b' });
      return { ok: true, deathSaves: ds };
    }

    if (mode === 'revive_1hp' || mode === 'revive_full') {
      const nextHp = mode === 'revive_full' ? maxHp : 1;
      ds = createDefaultDeathSaves(DEATH_STATUSES.ALIVE);
      setEntityHpInMemory(desc, nextHp);
      setEntityDeathSaves(desc.targetType, desc.targetId, ds);
      removeConditionsByKey(desc.targetType, desc.targetId, mode === 'revive_full' ? ['unconscious', 'prone'] : ['unconscious']);
      if (desc.combatant) {
        desc.combatant.activeEffects = getTokenActiveEffects(desc.targetType, desc.targetId);
        syncCombatantResourcesAfterConditionChange(desc.targetId, desc.combatant.activeEffects);
      }
      if (charDbId) await safeUpdateBg3CharDb(charDbId, { current_hp: nextHp, death_saves: ds });
      io.emit('statusFloatingText', {
        targetType: desc.targetType,
        targetId: desc.targetId,
        text: mode === 'revive_full' ? `✨ Fully Revived (${nextHp} HP)` : '❤️ Revived (+1 HP)!',
        color: '#22c55e'
      });
      io.emit('logMessage', {
        message: `✨ [${mode === 'revive_full' ? 'Full Revive' : 'Revive'}]: ${desc.name} returned with ${nextHp} HP.`,
        color: '#22c55e'
      });
      return { ok: true, newHp: nextHp, deathSaves: ds };
    }

    if (mode === 'kill') {
      ds = createDefaultDeathSaves(DEATH_STATUSES.DEAD);
      setEntityHpInMemory(desc, 0);
      setEntityDeathSaves(desc.targetType, desc.targetId, ds);
      breakConcentration(desc.targetType, desc.targetId, { reason: 'Death (DM)' });
      removeConditionsByKey(desc.targetType, desc.targetId, ['unconscious']);
      if (charDbId) await safeUpdateBg3CharDb(charDbId, { current_hp: 0, death_saves: ds });
      io.emit('statusFloatingText', { targetType: desc.targetType, targetId: desc.targetId, text: '💀 SLAIN!', color: '#dc2626' });
      io.emit('logMessage', { message: `💀 [DM Slay]: ${desc.name} was marked as Dead.`, color: '#dc2626' });
      return { ok: true, deathSaves: ds };
    }

    if (mode === 'help_downed') {
      const helpMode = payload.helpMode || state.combatState.helpDownedMode || 'bg3';
      const hRes = resolveHelpOnDownedAlly({ deathSaves: ds, helpMode });
      if (!hRes.allowed) return { ok: false, error: 'Dead targets cannot be revived with Help.' };
      setEntityHpInMemory(desc, hRes.newHp);
      setEntityDeathSaves(desc.targetType, desc.targetId, hRes.deathSaves);
      if (hRes.removeUnconscious) {
        removeConditionsByKey(desc.targetType, desc.targetId, ['unconscious']);
      } else {
        ensureConditionPresent(desc.targetType, desc.targetId, 'unconscious');
      }
      ensureConditionPresent(desc.targetType, desc.targetId, 'prone');
      if (desc.combatant) {
        desc.combatant.activeEffects = getTokenActiveEffects(desc.targetType, desc.targetId);
        syncCombatantResourcesAfterConditionChange(desc.targetId, desc.combatant.activeEffects);
      }
      if (charDbId) await safeUpdateBg3CharDb(charDbId, { current_hp: hRes.newHp, death_saves: hRes.deathSaves });
      return { ok: true, ...hRes };
    }

    return { ok: false, error: 'Invalid death state command.' };
  }

  function resolveRestTargets({ scope = 'single', targetType = null, targetId = null, requesterSocketId = null } = {}) {
    const targets = [];
    const seen = new Set();
    const pushTarget = (tType, tId) => {
      const d = resolveTargetDescriptor(tType, tId);
      if (!d) return;
      const key = `${d.targetType}:${d.targetId}`;
      if (seen.has(key)) return;
      seen.add(key);
      targets.push(d);
    };

    if (scope === 'party') {
      Object.entries(state.players).forEach(([, p]) => {
        if (p && p.character && p.character.id) {
          pushTarget('character', p.character.id);
        } else if (p && p.role !== 'dm' && p.id) {
          pushTarget('character', p.id);
        }
      });
      return targets;
    }

    if (targetId) {
      pushTarget(targetType, targetId);
      return targets;
    }

    if (requesterSocketId && state.players[requesterSocketId]?.character?.id) {
      pushTarget('character', state.players[requesterSocketId].character.id);
      return targets;
    }

    if (state.combatState.active && state.combatState.combatants.length > 0) {
      const activeC = state.combatState.combatants[state.combatState.currentTurnIndex || 0];
      if (activeC) {
        pushTarget(activeC.isMarker ? 'marker' : 'character', activeC.isMarker ? activeC.id : (activeC.characterId || activeC.id));
        return targets;
      }
    }

    Object.entries(state.players).forEach(([, p]) => {
      if (p && p.character && p.character.id) pushTarget('character', p.character.id);
    });
    return targets;
  }

  /**
   * BG3 Kısa Dinlenme (Short Rest):
   * - Ölü olmayan hedeflere floor(max_hp / 2) iyileşme, downed/stabilized -> alive
   * - Weapon Actions temizlenir, Warlock Pact slotları yenilenir, short_rests_remaining -1
   */
  async function applyShortRest({ scope = 'single', targetType = null, targetId = null, isDm = true, requesterSocketId = null } = {}) {
    if (!isDm && state.combatState.active) {
      return { success: false, error: 'Players cannot start a Short Rest during Combat.' };
    }
    const targets = resolveRestTargets({ scope, targetType, targetId, requesterSocketId });
    if (targets.length === 0) {
      return { success: false, error: 'Dinlenecek hedef not found.' };
    }

    const rested = [];
    const results = [];
    for (const desc of targets) {
      const ent = desc.entity || desc.combatant || {};
      const out = computeShortRestOutcome(
        {
          ...ent,
          isMarker: desc.isMarker,
          current_hp: desc.isMarker ? desc.marker?.hp : (desc.character?.current_hp ?? desc.character?.hp_current),
          max_hp: desc.isMarker ? desc.marker?.maxHp : (desc.character?.max_hp ?? desc.character?.hp_max),
          death_saves: getEntityDeathSaves(desc.targetType, desc.targetId)
        },
        { isDmOverride: isDm, combatActive: state.combatState.active, itemsCatalog: state.bg3Items || [] }
      );
      if (!out.allowed) {
        return { success: false, error: out.error || out.reason };
      }
      if (out.skippedDead) {
        results.push({ type: desc.targetType, id: desc.targetId, name: desc.name, skippedDead: true });
        continue;
      }

      const nextItemUses = out.itemAbilityUses || {};
      if (desc.marker) {
        desc.marker.hp = out.newHp;
        desc.marker.used_weapon_actions = [];
        desc.marker.item_ability_uses = nextItemUses;
        desc.marker.death_saves = out.deathSaves;
        desc.marker.deathSaves = out.deathSaves;
        desc.marker.isDead = out.deathSaves.status === DEATH_STATUSES.DEAD;
        desc.marker.short_rests_remaining = out.shortRestsRemaining;
        if (out.spellSlots) desc.marker.spell_slots = out.spellSlots;
        emitMarkerEventScoped(io, state, 'updateMarkerData', desc.marker);
        syncCombatantHp(desc.marker.id, out.newHp, desc.marker.maxHp);
      } else if (desc.player && desc.character) {
        desc.player.death_saves = out.deathSaves;
        desc.player.deathSaves = out.deathSaves;
        desc.player.isDead = out.deathSaves.status === DEATH_STATUSES.DEAD;
        desc.character.current_hp = out.newHp;
        desc.character.hp_current = out.newHp;
        desc.character.used_weapon_actions = [];
        desc.character.item_ability_uses = nextItemUses;
        desc.character.itemAbilityUses = nextItemUses;
        desc.character.death_saves = out.deathSaves;
        desc.character.deathSaves = out.deathSaves;
        desc.character.isDead = out.deathSaves.status === DEATH_STATUSES.DEAD;
        desc.character.short_rests_remaining = out.shortRestsRemaining;
        desc.character.shortRestsRemaining = out.shortRestsRemaining;
        if (out.spellSlots) desc.character.spell_slots = out.spellSlots;

        const dbPatch = {
          current_hp: out.newHp,
          used_weapon_actions: [],
          item_ability_uses: nextItemUses,
          death_saves: out.deathSaves,
          short_rests_remaining: out.shortRestsRemaining
        };
        if (out.rechargedWarlockSlots && out.spellSlots) {
          dbPatch.spell_slots = toBg3SpellSlotsDbJson(out.spellSlots);
        }
        await safeUpdateBg3CharDb(desc.character.id, dbPatch);

        io.emit('characterUpdated', {
          id: desc.socketId,
          characterId: desc.character.id,
          updates: {
            current_hp: out.newHp,
            hp_current: out.newHp,
            used_weapon_actions: [],
            item_ability_uses: nextItemUses,
            itemAbilityUses: nextItemUses,
            death_saves: out.deathSaves,
            deathSaves: out.deathSaves,
            short_rests_remaining: out.shortRestsRemaining,
            shortRestsRemaining: out.shortRestsRemaining,
            ...(out.spellSlots ? { spell_slots: out.spellSlots } : {})
          }
        });
        syncCombatantHp(desc.character.id, out.newHp, desc.character.max_hp);
      }

      if (out.removeUnconscious) {
        removeConditionsByKey(desc.targetType, desc.targetId, ['unconscious']);
      }
      if (desc.combatant) {
        desc.combatant.used_weapon_actions = [];
        desc.combatant.item_ability_uses = nextItemUses;
        desc.combatant.deathSaves = out.deathSaves;
        desc.combatant.death_saves = out.deathSaves;
        desc.combatant.short_rests_remaining = out.shortRestsRemaining;
        if (out.spellSlots) desc.combatant.spell_slots = out.spellSlots;
        desc.combatant.activeEffects = getTokenActiveEffects(desc.targetType, desc.targetId);
        syncCombatantResourcesAfterConditionChange(desc.targetId, desc.combatant.activeEffects);
      }

      if (out.healedAmount > 0) {
        io.emit('statusFloatingText', {
          targetType: desc.targetType,
          targetId: desc.targetId,
          text: `⛺ +${out.healedAmount} HP (Short Rest)`,
          color: '#34d399'
        });
      }
      rested.push(desc.name);
      results.push({
        type: desc.targetType,
        id: desc.targetId,
        name: desc.name,
        healedAmount: out.healedAmount,
        newHp: out.newHp,
        shortRestsRemaining: out.shortRestsRemaining
      });
    }

    if (state.combatState.active) {
      emitCombatStateScoped(io, state);
    }

    if (rested.length > 0) {
      io.emit('logMessage', {
        message: `⛺ [SHORT REST]: ${rested.join(', ')} rested — half HP restored and Weapon Actions refreshed!`,
        color: '#34d399',
        fromStructured: true
      });
      emitCombatLog({
        category: 'rest',
        summary: `⛺ Short Rest: ${rested.join(', ')}`,
        badge: 'REST', badgeCode: 'rest',
        details: {
          actionName: 'Short Rest (Short Rest)',
          rollType: 'auto',
          sideEffects: results.map(r => `${r.name}: +${r.healedAmount || 0} HP (Yeni: ${r.newHp})`)
        }
      });
      io.emit('restCompleted', { type: 'short', rested, results });
    }
    return { success: true, rested, results };
  }

  /**
   * BG3 Uzun Dinlenme (Long Rest):
   * - Tam HP, temp_hp = 0, tüm spell_slots 1-9 dolu, weapon actions & short_rests_remaining=max yenilenir
   * - death_saves sıfırlanır, concentration ve geçici condition'lar temizlenir (`locked` olanlar korunur!)
   */
  async function applyLongRest({ scope = 'party', targetType = null, targetId = null, reviveDead = false, isDm = true, requesterSocketId = null } = {}) {
    if (!isDm && state.combatState.active) {
      return { success: false, error: 'Players cannot start a Long Rest during Combat.' };
    }
    const targets = resolveRestTargets({ scope, targetType, targetId, requesterSocketId });
    if (targets.length === 0) {
      return { success: false, error: 'Dinlenecek hedef not found.' };
    }

    const rested = [];
    const results = [];
    for (const desc of targets) {
      const ent = desc.entity || desc.combatant || {};
      const activeEffects = getTokenActiveEffects(desc.targetType, desc.targetId);
      const out = computeLongRestOutcome(
        {
          ...ent,
          isMarker: desc.isMarker,
          current_hp: desc.isMarker ? desc.marker?.hp : (desc.character?.current_hp ?? desc.character?.hp_current),
          max_hp: desc.isMarker ? desc.marker?.maxHp : (desc.character?.max_hp ?? desc.character?.hp_max),
          death_saves: getEntityDeathSaves(desc.targetType, desc.targetId),
          activeEffects
        },
        { reviveDead: Boolean(reviveDead), itemsCatalog: state.bg3Items || [] }
      );
      if (out.skippedDead) {
        results.push({ type: desc.targetType, id: desc.targetId, name: desc.name, skippedDead: true });
        continue;
      }

      breakConcentration(desc.targetType, desc.targetId, { reason: 'Long Rest', silent: true });

      const nextItemUses = out.itemAbilityUses || {};
      if (desc.marker) {
        desc.marker.hp = out.newHp;
        desc.marker.tempHp = 0;
        desc.marker.used_weapon_actions = [];
        desc.marker.item_ability_uses = nextItemUses;
        desc.marker.death_saves = out.deathSaves;
        desc.marker.deathSaves = out.deathSaves;
        desc.marker.isDead = out.deathSaves.status === DEATH_STATUSES.DEAD;
        desc.marker.short_rests_remaining = out.shortRestsRemaining;
        desc.marker.activeEffects = out.remainingConditions;
        desc.marker.concentration = null;
        if (out.spellSlots) desc.marker.spell_slots = out.spellSlots;
        emitMarkerEventScoped(io, state, 'updateMarkerData', desc.marker);
        syncCombatantHp(desc.marker.id, out.newHp, desc.marker.maxHp);
      } else if (desc.player && desc.character) {
        desc.player.activeEffects = out.remainingConditions;
        desc.player.concentration = null;
        desc.player.death_saves = out.deathSaves;
        desc.player.deathSaves = out.deathSaves;
        desc.player.isDead = out.deathSaves.status === DEATH_STATUSES.DEAD;
        desc.character.current_hp = out.newHp;
        desc.character.hp_current = out.newHp;
        desc.character.temp_hp = 0;
        desc.character.tempHp = 0;
        desc.character.used_weapon_actions = [];
        desc.character.item_ability_uses = nextItemUses;
        desc.character.itemAbilityUses = nextItemUses;
        desc.character.death_saves = out.deathSaves;
        desc.character.deathSaves = out.deathSaves;
        desc.character.isDead = out.deathSaves.status === DEATH_STATUSES.DEAD;
        desc.character.short_rests_remaining = out.shortRestsRemaining;
        desc.character.shortRestsRemaining = out.shortRestsRemaining;
        desc.character.activeEffects = out.remainingConditions;
        desc.character.active_conditions = out.remainingConditions;
        desc.character.concentration = null;
        if (out.spellSlots) desc.character.spell_slots = out.spellSlots;

        const dbSlots = toBg3SpellSlotsDbJson(out.spellSlots || {});
        await safeUpdateBg3CharDb(desc.character.id, {
          current_hp: out.newHp,
          temp_hp: 0,
          used_weapon_actions: [],
          item_ability_uses: nextItemUses,
          spell_slots: dbSlots,
          short_rests_remaining: out.shortRestsRemaining,
          death_saves: out.deathSaves,
          active_conditions: out.remainingConditions,
          concentration: null
        });

        io.emit('tokenEffectsUpdated', {
          id: desc.socketId,
          characterId: desc.character.id,
          activeEffects: out.remainingConditions
        });
        io.emit('characterUpdated', {
          id: desc.socketId,
          characterId: desc.character.id,
          updates: {
            current_hp: out.newHp,
            hp_current: out.newHp,
            temp_hp: 0,
            tempHp: 0,
            used_weapon_actions: [],
            item_ability_uses: nextItemUses,
            itemAbilityUses: nextItemUses,
            spell_slots: out.spellSlots,
            short_rests_remaining: out.shortRestsRemaining,
            shortRestsRemaining: out.shortRestsRemaining,
            death_saves: out.deathSaves,
            deathSaves: out.deathSaves,
            activeEffects: out.remainingConditions,
            concentration: null
          }
        });
        syncCombatantHp(desc.character.id, out.newHp, desc.character.max_hp);
      }

      if (desc.combatant) {
        desc.combatant.hpCurrent = out.newHp;
        desc.combatant.tempHp = 0;
        desc.combatant.isDead = false;
        desc.combatant.used_weapon_actions = [];
        desc.combatant.item_ability_uses = nextItemUses;
        desc.combatant.deathSaves = out.deathSaves;
        desc.combatant.death_saves = out.deathSaves;
        desc.combatant.short_rests_remaining = out.shortRestsRemaining;
        if (out.spellSlots) desc.combatant.spell_slots = out.spellSlots;
        desc.combatant.activeEffects = out.remainingConditions;
        desc.combatant.concentration = null;
        resetTurnResources(desc.combatant, desc.entity || desc.combatant);
      }
      syncEntityItemPassiveConditions(desc.targetType, desc.targetId);

      io.emit('statusFloatingText', {
        targetType: desc.targetType,
        targetId: desc.targetId,
        text: '🔥 Long Rest (Tam Refreshed)',
        color: '#fbbf24'
      });
      rested.push(desc.name);
      results.push({
        type: desc.targetType,
        id: desc.targetId,
        name: desc.name,
        newHp: out.newHp,
        shortRestsRemaining: out.shortRestsRemaining
      });
    }

    if (state.combatState.active) {
      emitCombatStateScoped(io, state);
    }

    if (rested.length > 0) {
      io.emit('logMessage', {
        message: `🔥 [LONG REST / CAMP]: ${rested.join(', ')} fully rested — HP, Spell Slots, Short Rests (${results[0]?.shortRestsRemaining ?? 2}), and Weapon Actions restored!`,
        color: '#fbbf24',
        fromStructured: true
      });
      emitCombatLog({
        category: 'rest',
        summary: `🔥 Long Rest: ${rested.join(', ')} tam yenilendi`,
        badge: 'REST', badgeCode: 'rest',
        details: {
          actionName: 'Long Rest (Long Rest)',
          rollType: 'auto',
          sideEffects: results.map(r => r.skippedDead ? `${r.name}: Dead (Skipped)` : `${r.name}: Full HP (${r.newHp}), Spell Slots & Abilities restored`)
        }
      });
      io.emit('restCompleted', { type: 'long', rested, results });
    }
    return { success: true, rested, results };
  }

  /**
   * Bir markerın canı 0'a indiğinde patlayıcı/spawner ölüm zincirini tetikler.
   */
  function checkMarkerDestructionHooks(markerId, cause = 'damage') {
    const m = state.markers[markerId];
    if (!m || m.hp == null || m.hp > 0) return;
    if (m.objectType === 'explosive' && !m.hasExploded) {
      handleExplosiveMarkerDeath(markerId, cause);
    }
    if (m.objectType === 'spawner' && !m.isBroken) {
      handleSpawnerMarkerBreak(markerId, cause);
    }
  }

  /**
   * Koşul / DoT hasarını direnç, zayıflık ve geçici HP kurallarıyla hedefe uygular, Concentration kontrolü tetikler.
   */
  async function applyConditionDotEffect(combatant, eff, timingLabel = 'tur') {
    if (!combatant || !eff || (!eff.effects?.dotDamage && !eff.effects?.dotDice)) return 0;
    const preTargetType = combatant.isMarker ? 'marker' : 'character';
    const preTargetId = combatant.isMarker ? combatant.id : (combatant.characterId || combatant.id);
    if (combatant.isDead || getEntityDeathSaves(preTargetType, preTargetId).status === DEATH_STATUSES.DEAD) return 0;
    let rawDotDmg = 0;
    if (eff.effects?.dotDamage) {
      const minDmg = clampNumber(parseInt(eff.effects.dotDamage.min, 10) || 1, 0, 9999);
      const maxDmg = clampNumber(parseInt(eff.effects.dotDamage.max, 10) || minDmg, minDmg, 9999);
      rawDotDmg = rollDie(minDmg, maxDmg);
    } else if (eff.effects?.dotDice) {
      rawDotDmg = rollSimpleDiceExpr(eff.effects.dotDice, rollDie).total;
    }
    if (rawDotDmg <= 0) return 0;

    const targetType = combatant.isMarker ? 'marker' : 'character';
    const targetId = combatant.isMarker ? combatant.id : (combatant.characterId || combatant.id);
    const activeEffects = getTokenActiveEffects(targetType, targetId);

    const hasShelter = activeEffects.some(e => e.effects?.shelter);
    if (hasShelter) {
      io.emit('logMessage', {
        message: `🛡️ [Sanctuary]: DoT damage from ${eff.label || eff.name} on ${combatant.name} was blocked!`,
        color: '#3498db'
      });
      return 0;
    }

    const liveEntity = resolveLiveEntityForCombatant(combatant) || combatant;
    const dmgType = eff.effects.dotDamage?.type || eff.effects.dotType || 'psychic';
    const mergedEffects = mergeEntityDefensesIntoEffects(liveEntity, activeEffects);
    const defOpts = buildDamageOptionsForType(mergedEffects, dmgType);

    let effectiveDotDmg = rawDotDmg;
    if (defOpts.isImmune) effectiveDotDmg = 0;
    else if (defOpts.isVulnerable) effectiveDotDmg = rawDotDmg * 2;
    else if (defOpts.isResistant) effectiveDotDmg = Math.floor(rawDotDmg / 2);

    let appliedDamage = effectiveDotDmg;
    let newHp = combatant.hpCurrent ?? 0;

    if (combatant.isMarker && state.markers[combatant.id] && state.markers[combatant.id].hp != null) {
      const m = state.markers[combatant.id];
      const oldHpVal = m.hp;
      const oldTempVal = m.tempHp ?? 0;
      const outcome = calculateCombatHpOutcome({
        oldHp: oldHpVal,
        oldTempHp: oldTempVal,
        maxHp: m.maxHp ?? combatant.hpMax ?? 999,
        damageApplied: effectiveDotDmg
      });
      appliedDamage = effectiveDotDmg;
      const tempAbs = Math.max(0, oldTempVal - outcome.newTempHp);
      m.hp = outcome.newHp;
      m.tempHp = outcome.newTempHp;
      newHp = m.hp;
      combatant.hpCurrent = newHp;
      combatant.tempHp = m.tempHp;
      emitMarkerEventScoped(io, state, 'updateMarkerData', m);
      syncCombatantHp(combatant.id, newHp, m.maxHp ?? combatant.hpMax);
      checkMarkerDestructionHooks(combatant.id, 'dot_damage');
      if (effectiveDotDmg > 0) {
        await handleEntityHpTransition('marker', combatant.id, {
          oldHp: oldHpVal,
          newHp,
          damageApplied: effectiveDotDmg,
          tempHpAbsorbed: tempAbs,
          maxHp: m.maxHp ?? combatant.hpMax ?? 999
        });
      }
    } else if (!combatant.isMarker) {
      const playerEntry = Object.entries(state.players).find(
        ([, p]) => p.id === combatant.id || (p.character && combatant.characterId && String(p.character.id) === String(combatant.characterId))
      );
      const charObj = playerEntry?.[1]?.character;
      let curHp = charObj?.current_hp ?? charObj?.hp_current ?? combatant.hpCurrent ?? 0;
      let maxHp = charObj?.max_hp ?? charObj?.hp_max ?? combatant.hpMax ?? 999;
      let tempHp = charObj?.temp_hp ?? charObj?.tempHp ?? combatant.tempHp ?? 0;

      if (!charObj && combatant.characterId && supabase) {
        try {
          const { data: charData } = await supabase
            .from('bg3_characters')
            .select('current_hp, max_hp, temp_hp')
            .eq('id', combatant.characterId)
            .single();
          if (charData) {
            curHp = charData.current_hp ?? curHp;
            maxHp = charData.max_hp ?? maxHp;
            tempHp = charData.temp_hp ?? tempHp;
          }
        } catch (err) {
          console.error('DoT character sorgu hatası:', err);
        }
      }

      const outcome = calculateCombatHpOutcome({
        oldHp: curHp,
        oldTempHp: tempHp,
        maxHp,
        damageApplied: effectiveDotDmg
      });
      appliedDamage = effectiveDotDmg;
      const tempAbsChar = Math.max(0, tempHp - outcome.newTempHp);
      newHp = outcome.newHp;

      combatant.hpCurrent = newHp;
      combatant.tempHp = outcome.newTempHp;
      if (playerEntry && charObj) {
        const [socketId] = playerEntry;
        charObj.current_hp = newHp;
        charObj.hp_current = newHp;
        charObj.temp_hp = outcome.newTempHp;
        charObj.tempHp = outcome.newTempHp;
        io.emit('characterUpdated', {
          id: socketId,
          updates: { current_hp: newHp, hp_current: newHp, temp_hp: outcome.newTempHp, tempHp: outcome.newTempHp, max_hp: maxHp, hp_max: maxHp }
        });
      }
      syncCombatantHp(combatant.id, newHp, maxHp);
      if (combatant.characterId) {
        safeUpdateBg3CharDb(combatant.characterId, { current_hp: newHp, temp_hp: outcome.newTempHp });
      }
      if (effectiveDotDmg > 0) {
        await handleEntityHpTransition('character', combatant.characterId || combatant.id, {
          oldHp: curHp,
          newHp,
          damageApplied: effectiveDotDmg,
          tempHpAbsorbed: tempAbsChar,
          maxHp
        });
      }
    }

    if (appliedDamage > 0) {
      io.emit('combatDamageImpact', {
        targetType,
        targetId,
        damage: appliedDamage,
        damageType: dmgType,
        isCrit: false,
        sourceLabel: eff.label || eff.name
      });
      io.emit('statusFloatingText', {
        targetType,
        targetId,
        text: `${eff.icon || '🔥'} -${appliedDamage} ${getDamageTypeLabel(dmgType)}`,
        color: '#ef4444'
      });
    }

    io.emit('logMessage', {
      message: `${eff.icon || '🔥'} [${eff.label || eff.name}]: ${combatant.name} took ${appliedDamage} ${getDamageTypeLabel(dmgType)} damage (${timingLabel})! (HP: ${newHp})`,
      color: '#e74c3c',
      fromStructured: appliedDamage > 0
    });
    if (appliedDamage > 0) {
      emitCombatLog({
        category: 'damage',
        summary: `${eff.icon || '🔥'} ${combatant.name}: ${appliedDamage} ${getDamageTypeLabel(dmgType)} (${eff.label || eff.name})`,
        details: {
          actionName: `${eff.label || eff.name} (${timingLabel})`,
          rollType: 'auto',
          damageParts: [{
            label: eff.label || eff.name || 'DoT Damage',
            formula: eff.effects?.dotDice || String(rawDotDmg),
            raw: rawDotDmg,
            type: dmgType,
            multiplier: defOpts.isImmune ? 0 : (defOpts.isVulnerable ? 2 : (defOpts.isResistant ? 0.5 : 1)),
            final: appliedDamage,
            modifierTag: defOpts.isImmune ? 'Immune' : (defOpts.isVulnerable ? 'Vulnerable (2x)' : (defOpts.isResistant ? 'Resistant (½)' : null))
          }],
          totalDamage: appliedDamage,
          hpChange: `Kalan: ${newHp} HP`
        }
      });
    }

    if (appliedDamage > 0) {
      checkConcentrationOnDamage(targetType, targetId, appliedDamage);
    }
    return appliedDamage;
  }

  /**
   * Tur biten combatant'ın `turn_end` DoT hasarını, tur sonu tekrar kurtarma zarlarını (repeatSaveTiming)
   * uygular ve süreli efektlerinin duration sayacını 1 azaltır.
   */
  async function processCombatantTurnEnd(combatant) {
    if (!combatant) return;

    const expiredEffects = [];
    const targetType = combatant.isMarker ? 'marker' : 'character';
    const targetId = combatant.isMarker ? combatant.id : (combatant.characterId || combatant.id);
    const liveEntity = resolveLiveEntityForCombatant(combatant) || combatant;

    if (combatant.activeEffects && combatant.activeEffects.length > 0) {
      // 1. Tur Sonu (turn_end) DoT & HoT Kontrolü (turn_start DoT'lar processCombatantTurnStart'ta çalışır)
      for (const eff of [...combatant.activeEffects]) {
      if ((eff.effects?.dotDamage || eff.effects?.dotDice) && eff.tickTiming !== 'turn_start') {
        await applyConditionDotEffect(combatant, eff, 'turn end');
      }

      // 1.5. HoT (Healing over Time / Rejenerasyon / Can Yenileme) Kontrolü
      if (eff.effects?.hotHealing) {
        const curHotDs = getEntityDeathSaves(targetType, targetId);
        const curHotEffs = getTokenActiveEffects(targetType, targetId);
        if (combatant.isDead || curHotDs.status === DEATH_STATUSES.DEAD) {
          continue;
        }
        if (curHotEffs.some(e => e?.effects?.preventHealing)) {
          io.emit('logMessage', {
            message: `🦴 [${combatant.name}] ${eff.label || eff.name}: Healing blocked.`,
            color: '#94a3b8'
          });
          continue;
        }
        const minHeal = clampNumber(parseInt(eff.effects.hotHealing.min, 10) || 1, 0, 9999);
        const maxHeal = clampNumber(parseInt(eff.effects.hotHealing.max, 10) || minHeal, minHeal, 9999);
        const hotHeal = rollDie(minHeal, maxHeal);
        let actualHotHealed = 0;

        if (hotHeal > 0) {
          if (combatant.isMarker && state.markers[combatant.id] && state.markers[combatant.id].hp != null) {
            const oldMarkerHp = Number(state.markers[combatant.id].hp) || 0;
            const maxHp = state.markers[combatant.id].maxHp != null ? state.markers[combatant.id].maxHp : 99999;
            const nextMarkerHp = Math.min(maxHp, oldMarkerHp + hotHeal);
            actualHotHealed = Math.max(0, nextMarkerHp - oldMarkerHp);
            if (actualHotHealed > 0) {
              state.markers[combatant.id].hp = nextMarkerHp;
              combatant.hpCurrent = nextMarkerHp;
              ensureAliveStateWhenPositiveHp('marker', combatant.id, combatant.hpCurrent, { emitUpdates: false, persistDb: false });
              emitMarkerEventScoped(io, state, 'updateMarkerData', state.markers[combatant.id]);
              syncCombatantHp(combatant.id, combatant.hpCurrent, combatant.hpMax);
              io.emit('combatHealImpact', { targetType: 'marker', targetId: combatant.id, heal: actualHotHealed });
            }
          } else if (!combatant.isMarker && combatant.characterId) {
            try {
              const playerEntry = Object.entries(state.players).find(
                ([, p]) => p.character && p.character.id === combatant.characterId
              );
              let curHp = playerEntry?.[1]?.character?.current_hp ?? playerEntry?.[1]?.character?.hp_current ?? combatant.hpCurrent ?? 0;
              let maxHpVal = playerEntry?.[1]?.character?.max_hp ?? playerEntry?.[1]?.character?.hp_max ?? combatant.hpMax ?? 99999;
              if (!playerEntry && supabase) {
                const { data: charData } = await supabase
                  .from('bg3_characters')
                  .select('current_hp, max_hp')
                  .eq('id', combatant.characterId)
                  .single();
                if (charData) {
                  curHp = charData.current_hp ?? curHp;
                  maxHpVal = charData.max_hp ?? maxHpVal;
                }
              }
              const newHp = Math.min(maxHpVal || 99999, (curHp || 0) + hotHeal);
              actualHotHealed = Math.max(0, newHp - (curHp || 0));
              if (actualHotHealed > 0) {
                const aliveDs = createDefaultDeathSaves(DEATH_STATUSES.ALIVE);
                combatant.hpCurrent = newHp;
                safeUpdateBg3CharDb(combatant.characterId, { current_hp: newHp, death_saves: aliveDs });
                if (playerEntry) {
                  const [socketId, p] = playerEntry;
                  p.character.current_hp = newHp;
                  p.character.hp_current = newHp;
                  ensureAliveStateWhenPositiveHp('character', combatant.characterId, newHp, { emitUpdates: false, persistDb: false });
                  io.emit('characterUpdated', {
                    id: socketId,
                    characterId: combatant.characterId,
                    updates: {
                      current_hp: newHp,
                      hp_current: newHp,
                      max_hp: maxHpVal,
                      hp_max: maxHpVal,
                      death_saves: aliveDs,
                      deathSaves: aliveDs,
                      isDead: false
                    }
                  });
                } else {
                  ensureAliveStateWhenPositiveHp('character', combatant.characterId, newHp, { emitUpdates: false, persistDb: false });
                }
                syncCombatantHp(combatant.id, newHp, maxHpVal);
                io.emit('combatHealImpact', { targetType: 'character', targetId: combatant.characterId, heal: actualHotHealed });
              }
            } catch (err) {
              console.error('HoT character iyileşme hatası:', err);
            }
          }

          if (actualHotHealed > 0) {
            io.emit('logMessage', {
              message: `${eff.icon || '💚'} [${eff.label || eff.name}]: ${combatant.name} +${actualHotHealed} can yeniledi! (Mevcut HP: ${combatant.hpCurrent || 0})`,
              color: '#10b981'
            });
          }
        }
      }
    }

    // 2. Tur Sonu Tekrar Kurtarma Zarları (repeatSaveTiming === 'turn_end', örn: Hold Person)
    const savedEffectIds = new Set();
    for (const eff of [...combatant.activeEffects]) {
      if (eff.repeatSaveTiming === 'turn_end' && eff.saveAbility) {
        const abLow = String(eff.saveAbility).trim().toLowerCase();
        const abUp = abLow.toUpperCase();
        const dc = Number(eff.saveDc) > 0 ? Number(eff.saveDc) : 13;

        const saveEval = evaluateSavingThrow({
          targetEffects: combatant.activeEffects,
          ability: abLow
        });

        const targetDescForSave = resolveTargetDescriptor(targetType, targetId);
        const baseSaveMod = getEntitySavingThrowBonus(targetDescForSave || { entity: liveEntity, combatant }, abLow);

        if (saveEval.autoFail) {
          io.emit('logMessage', {
            message: `🎲 [${combatant.name}] End-of-Turn Save (${abUp} DC ${dc}): Auto-Fail (${eff.label || eff.name} persists).`,
            color: '#f59e0b'
          });
        } else {
          let d20 = rollDie(1, 20);
          if (saveEval.netAdvantage) d20 = rollAdvantage(1, 20);
          else if (saveEval.netDisadvantage) d20 = rollDisadvantage(1, 20);
          const total = d20 + baseSaveMod + saveEval.bonusTotal;
          if (total >= dc) {
            savedEffectIds.add(eff.id);
            expiredEffects.push({ ...eff, _savedEnd: true });
            io.emit('statusFloatingText', {
              targetType,
              targetId,
              text: `✅ Kurtuldu! (${eff.label || eff.name})`,
              color: '#10b981'
            });
            io.emit('logMessage', {
              message: `🎲 [${combatant.name}] End-of-Turn Save Success (${abUp} ${total} vs DC ${dc}) → [${eff.label || eff.name}] ended!`,
              color: '#10b981'
            });
          } else {
            io.emit('logMessage', {
              message: `🎲 [${combatant.name}] End-of-Turn Save Failed (${abUp} ${total} vs DC ${dc}) → [${eff.label || eff.name}] persists.`,
              color: '#f59e0b'
            });
          }
        }
      }
    }

    // 3. Süre Azaltma & Süresi Dolanları Ayıklama
    combatant.activeEffects.forEach(eff => {
      if (savedEffectIds.has(eff.id)) return;
      if (eff.expiresOn === 'turn_end') {
        expiredEffects.push(eff);
      } else if (eff.expiresOn !== 'next_turn_start' && eff.duration != null && eff.duration > 0) {
        eff.duration -= 1;
        if (eff.duration <= 0) {
          expiredEffects.push(eff);
        }
      }
    });

    // Süresi dolanları kaldır
    if (expiredEffects.length > 0) {
      expiredEffects.forEach(exp => {
        removeStatusEffectFromTarget(targetType, targetId, exp.id, { silent: Boolean(exp._savedEnd) });
        if (!exp._savedEnd) {
          io.emit('logMessage', {
            message: `✨ [${exp.label || exp.name}] expired on ${combatant.name}.`,
            color: '#9b59b6'
          });
        }
      });
    }

    // Senkronizasyon
    const isEffectAlive = (e) => {
      if (savedEffectIds.has(e.id)) return false;
      if (e.expiresOn === 'turn_end') return false;
      if (e.expiresOn === 'next_turn_start') return true;
      return e.duration == null || e.duration > 0;
    };
    const nextEffects = combatant.activeEffects.filter(isEffectAlive);
    combatant.activeEffects = nextEffects;
    if (combatant.isMarker && state.markers[combatant.id]) {
      state.markers[combatant.id].activeEffects = nextEffects;
      emitMarkerEventScoped(io, state, 'updateMarkerData', state.markers[combatant.id]);
    } else {
      const playerEntry = Object.entries(state.players).find(
        ([, p]) => p.id === combatant.id || (p.character && p.character.id === combatant.characterId)
      );
      if (playerEntry) {
        const [socketId, p] = playerEntry;
        p.activeEffects = nextEffects;
        if (p.character) p.character.activeEffects = nextEffects;
        io.emit('tokenEffectsUpdated', { id: socketId, characterId: p.character?.id, activeEffects: nextEffects });
      }
    }

    syncCombatantResourcesAfterConditionChange(targetId, nextEffects);
    emitCombatStateScoped(io, state);
    }

    // Eşya Tur Sonu (turn_end) Tetikleyicileri
    await executeTriggeredItemActions({
      actorType: targetType,
      actorId: targetId,
      trigger: 'turn_end',
      context: {
        isDead: Boolean(combatant.isDead),
        isDowned: combatant.deathSaves?.status === DEATH_STATUSES.DOWNED
      },
      oncePerTurnUsed: combatant._itemOncePerTurnUsed
    });
  }

  /**
   * Combatant'a bağlı güncel harita varlığını (karakter veya marker) döndürür.
   */
  function resolveLiveEntityForCombatant(combatant) {
    if (!combatant) return null;
    if (combatant.isMarker) {
      return state.markers[combatant.id] || null;
    }
    const playerEntry = Object.values(state.players).find(
      p => p.id === combatant.id || (p.character && combatant.characterId && String(p.character.id) === String(combatant.characterId))
    );
    return playerEntry?.character || null;
  }

  /**
   * Tur sırası gelen combatant için `next_turn_start` efektlerini temizler,
   * `turn_start` DoT hasarlarını (Bleeding, Burning) + Concentration kontrolünü işletir
   * ve tüm BG3 tur kaynaklarını (Condition kilitleri + hareket cezaları dahil) yeniler.
   */
  async function processCombatantTurnStart(combatant, { resourcesOnly = false } = {}) {
    if (!combatant) return null;
    const targetType = combatant.isMarker ? 'marker' : 'character';
    const targetId = combatant.isMarker ? combatant.id : (combatant.characterId || combatant.id);
    combatant._itemOncePerTurnUsed = {};

    const syncCombatantLiveSnapshot = () => {
      const liveEntity = resolveLiveEntityForCombatant(combatant);
      if (liveEntity) {
        combatant.speed = liveEntity.speed ?? combatant.speed ?? 30;
        combatant.effectiveSpeed = liveEntity.effectiveStats?.effectiveSpeed ?? liveEntity.effectiveSpeed ?? combatant.speed ?? 30;
        combatant.max_actions = liveEntity.max_actions ?? combatant.max_actions ?? 1;
        combatant.max_bonus_actions = liveEntity.max_bonus_actions ?? combatant.max_bonus_actions ?? 1;
        combatant.max_reactions = liveEntity.max_reactions ?? combatant.max_reactions ?? 1;
        combatant.extra_attacks = liveEntity.extra_attacks ?? combatant.extra_attacks ?? 1;
        combatant.common_action_overrides = normalizeCommonActionOverrides(
          liveEntity.common_action_overrides ?? liveEntity.commonActionOverrides ?? combatant.common_action_overrides
        );
        combatant.activeEffects = liveEntity.activeEffects || getTokenActiveEffects(targetType, targetId);
        combatant.concentration = liveEntity.concentration || getCombatantConcentration(targetType, targetId) || null;
        combatant.uses_death_saves = shouldUseDeathSaves(liveEntity, Boolean(combatant.isMarker));
        combatant.deathSaves = getEntityDeathSaves(targetType, targetId);
        combatant.death_saves = combatant.deathSaves;
        combatant.isDead = combatant.deathSaves.status === DEATH_STATUSES.DEAD;
        combatant.short_rests_remaining = liveEntity.short_rests_remaining ?? combatant.short_rests_remaining ?? 2;
        combatant.max_short_rests = liveEntity.max_short_rests ?? combatant.max_short_rests ?? 2;
      } else {
        combatant.activeEffects = getTokenActiveEffects(targetType, targetId);
        combatant.deathSaves = getEntityDeathSaves(targetType, targetId);
        combatant.death_saves = combatant.deathSaves;
        combatant.isDead = combatant.deathSaves.status === DEATH_STATUSES.DEAD;
      }
      return liveEntity;
    };

    if (resourcesOnly) {
      const liveSnap = syncCombatantLiveSnapshot();
      return resetTurnResources(combatant, liveSnap || combatant);
    }

    // Eşya pasif condition senkronu + her tur (per_turn) eşya şarj yenilemesi
    syncEntityItemPassiveConditions(targetType, targetId);
    const liveBeforeStart = resolveLiveEntityForCombatant(combatant) || combatant;
    const curUses = normalizeItemAbilityUses(liveBeforeStart.item_ability_uses ?? liveBeforeStart.itemAbilityUses ?? combatant.item_ability_uses);
    const nextUses = rechargeItemAbilitiesByRest(curUses, liveBeforeStart, state.bg3Items || [], 'per_turn');
    if (JSON.stringify(curUses) !== JSON.stringify(nextUses)) {
      combatant.item_ability_uses = nextUses;
      if (combatant.isMarker && state.markers[combatant.id]) {
        state.markers[combatant.id].item_ability_uses = nextUses;
        emitMarkerEventScoped(io, state, 'updateMarkerData', state.markers[combatant.id]);
      } else {
        const pEntry = Object.entries(state.players).find(
          ([, p]) => p.id === combatant.id || (p.character && combatant.characterId && String(p.character.id) === String(combatant.characterId))
        );
        if (pEntry) {
          const [sid, p] = pEntry;
          if (p.character) {
            p.character.item_ability_uses = nextUses;
            p.character.itemAbilityUses = nextUses;
            await safeUpdateBg3CharDb(p.character.id, { item_ability_uses: nextUses });
            io.emit('characterUpdated', {
              id: sid,
              characterId: p.character.id,
              updates: { item_ability_uses: nextUses, itemAbilityUses: nextUses }
            });
          }
        }
      }
    }

    const currentEffects = [...getTokenActiveEffects(targetType, targetId)];

    currentEffects.forEach(eff => {
      if (eff && eff.expiresOn === 'next_turn_start' && eff.id) {
        removeStatusEffectFromTarget(targetType, targetId, eff.id, { silent: true });
        io.emit('logMessage', {
          message: `🛡️ [${eff.label || eff.name}] expired on ${combatant.name} at start of turn.`,
          color: '#9b59b6'
        });
      }
    });

    const isDeadAtStart = () => Boolean(combatant.isDead || getEntityDeathSaves(targetType, targetId).status === DEATH_STATUSES.DEAD);

    if (!isDeadAtStart()) {
      const refreshedEffects = [...getTokenActiveEffects(targetType, targetId)];
      for (const eff of refreshedEffects) {
        if (eff && (eff.effects?.dotDamage || eff.effects?.dotDice) && eff.tickTiming === 'turn_start') {
          await applyConditionDotEffect(combatant, eff, 'turn start');
        }
      }
    }

    // Senkron çağıranlar için (ör. tests/reactions.test.js) kaynakları hazard await'lerinden önce yenile;
    // tur başı yüzey/aura sonrası tekrar senkronize edilerek yeni durum/ölüm kısıtları yansıtılır.
    const preHazardLive = syncCombatantLiveSnapshot();
    resetTurnResources(combatant, preHazardLive || combatant);

    // Tur başı aktif zemin yüzeylerini (Ateş, Asit, Buz, Yağ, Ağ, Su) + Çevre Auralarını uygula
    if (!isDeadAtStart()) {
      await applyTurnStartSurfacesForEntity(targetType, targetId);
    }
    await processTurnStartAurasForEntity(combatant);

    // Tur başı tehlikelerin (DoT, yüzey, aura) uyguladığı durum ve ölüm geçişlerini kaynak yenilemesine yansıt
    const liveEntity = syncCombatantLiveSnapshot();
    const freshRes = resetTurnResources(combatant, liveEntity || combatant);

    // Eşya turn_start tetikleyicilerini kaynak yenilemesinden SONRA çalıştır (restoreMovementFt / restoreAction korunsun)
    const dsBeforeItemTriggers = getEntityDeathSaves(targetType, targetId);
    await executeTriggeredItemActions({
      actorType: targetType,
      actorId: targetId,
      trigger: 'turn_start',
      context: {
        isDead: Boolean(combatant.isDead || dsBeforeItemTriggers.status === DEATH_STATUSES.DEAD),
        isDowned: dsBeforeItemTriggers.status === DEATH_STATUSES.DOWNED
      },
      oncePerTurnUsed: combatant._itemOncePerTurnUsed
    });

    syncCombatantLiveSnapshot();
    if (combatant.deathSaves?.status === DEATH_STATUSES.DOWNED) {
      io.emit('logMessage', {
        message: `🎲 [${combatant.name}] is Downed! Turn started — awaiting Death Saving Throw (${combatant.deathSaves.successes} Success / ${combatant.deathSaves.failures} Failure).`,
        color: '#f97316'
      });
    }
    return freshRes;
  }

  /**
   * Aktif turu bitirip sıradaki combatant'a geçer (DM veya aktif oyuncu tarafından çağrılabilir).
   */
  async function advanceCombatTurn() {
    if (!state.combatState.active || !state.combatState.combatants.length) return false;
    clearPendingReactions('turn_advance');
    surfaceEntryTracker.clear();
    state.combatState._auraEnteredTurnMap = {};

    const currentCombatant = state.combatState.combatants[state.combatState.currentTurnIndex];
    if (currentCombatant) {
      await processCombatantTurnEnd(currentCombatant);
    }

    let nextIndex = state.combatState.currentTurnIndex + 1;
    let roundAdvanced = false;
    if (nextIndex >= state.combatState.combatants.length) {
      nextIndex = 0;
      state.combatState.round += 1;
      roundAdvanced = true;
    }
    state.combatState.currentTurnIndex = nextIndex;

    const nextCombatant = state.combatState.combatants[nextIndex];
    if (nextCombatant) {
      await processCombatantTurnStart(nextCombatant);
    }

    emitCombatStateScoped(io, state);

    if (nextCombatant && nextCombatant.isMarker) {
      const m = state.markers[nextCombatant.id];
      if (m && m.objectType === 'aura' && m.hp !== null && m.hp > 0 && (m.objectConfig?.triggerTiming !== 'round')) {
        await handleAuraMarkerPulse(nextCombatant.id);
      }
      if (m && m.objectType === 'spawner' && m.hp !== null && m.hp > 0 && !m.isBroken && (m.objectConfig?.triggerTiming !== 'round')) {
        await handleSpawnerTrigger(nextCombatant.id);
      }
      if (m && m.objectType === 'terrain' && (m.objectConfig?.triggerTiming !== 'round')) {
        await handleTerrainHazardPulse(nextCombatant.id);
      }
    }

    if (roundAdvanced) {
      await handleRoundStartAuras();
      await handleRoundStartSpawners();
      await handleRoundStartTerrains();
    }

    return true;
  }

  /**
   * BG3 Shove (İtme) müsabakası: Athletics (STR) vs Athletics (STR) / Acrobatics (DEX) + duvar çarpma kontrolü.
   */
  function computeShoveOutcome({
    attackerEntity = {},
    defenderEntity = {},
    attackerPos = { x: 0, y: 0, size: 50 },
    defenderPos = { x: 0, y: 0, size: 50 },
    gridSize = 50,
    snapToGrid = false,
    fogState = null,
    mapWidth = 2000,
    mapHeight = 1500,
    rng = Math.random
  } = {}) {
    const getAbilities = (ent) => {
      const eff = ent?.effectiveStats?.effectiveAbilities;
      const st = ent?.stats || {};
      return {
        str: Number(eff?.str ?? ent?.str ?? st.str ?? 10) + (eff ? 0 : (Number(st.str_bonus) || 0)),
        dex: Number(eff?.dex ?? ent?.dex ?? st.dex ?? 10) + (eff ? 0 : (Number(st.dex_bonus) || 0))
      };
    };
    const getSkillProfs = (ent) => {
      const list = ent?.skill_proficiencies ?? ent?.skillProficiencies ?? [];
      return new Set((Array.isArray(list) ? list : []).map(s => String(s || '').trim().toLowerCase()));
    };

    const atkAbs = getAbilities(attackerEntity);
    const defAbs = getAbilities(defenderEntity);
    const atkProfs = getSkillProfs(attackerEntity);
    const defProfs = getSkillProfs(defenderEntity);
    const atkProfBonus = atkProfs.has('athletics') ? getProficiencyBonus(attackerEntity?.level || 1) : 0;
    const defProfVal = getProficiencyBonus(defenderEntity?.level || 1);

    const atkMod = getAbilityModifier(atkAbs.str) + atkProfBonus;
    const defAthleticsMod = getAbilityModifier(defAbs.str) + (defProfs.has('athletics') ? defProfVal : 0);
    const defAcrobaticsMod = getAbilityModifier(defAbs.dex) + (defProfs.has('acrobatics') ? defProfVal : 0);
    const defUseAcrobatics = defAcrobaticsMod > defAthleticsMod;
    const defMod = defUseAcrobatics ? defAcrobaticsMod : defAthleticsMod;
    const defSkill = defUseAcrobatics ? 'Acrobatics (DEX)' : 'Athletics (STR)';

    const atkRoll = rollDie(1, 20, rng);
    const defRoll = rollDie(1, 20, rng);
    const atkTotal = atkRoll + atkMod;
    const defTotal = defRoll + defMod;
    const success = atkTotal >= defTotal;

    if (!success) {
      return {
        success: false,
        atkRoll,
        atkMod,
        atkTotal,
        defRoll,
        defMod,
        defTotal,
        defSkill,
        pushCells: 0,
        actualCells: 0,
        newX: Number(defenderPos.x) || 0,
        newY: Number(defenderPos.y) || 0,
        blockedByWall: false
      };
    }

    const pushCells = atkAbs.str >= 16 ? 2 : 1;
    const gs = Math.max(10, Number(gridSize) || 50);
    const atkSize = Math.max(10, Number(attackerPos.size) || 50);
    const defSize = Math.max(10, Number(defenderPos.size) || 50);
    const ax = (Number(attackerPos.x) || 0) + atkSize / 2;
    const ay = (Number(attackerPos.y) || 0) + atkSize / 2;
    const dxCenter = (Number(defenderPos.x) || 0) + defSize / 2;
    const dyCenter = (Number(defenderPos.y) || 0) + defSize / 2;

    let vx = dxCenter - ax;
    let vy = dyCenter - ay;
    const dist = Math.hypot(vx, vy);
    if (dist < 1) {
      vx = 1;
      vy = 0;
    } else {
      vx /= dist;
      vy /= dist;
    }

    const pushDistPx = pushCells * gs;
    let txCenter = dxCenter + vx * pushDistPx;
    let tyCenter = dyCenter + vy * pushDistPx;

    const mapW = Math.max(200, Number(mapWidth) || 2000);
    const mapH = Math.max(200, Number(mapHeight) || 1500);
    const scaledWalls = (fogState && Array.isArray(fogState.walls) && fogState.walls.length > 0)
      ? scaleFogGeometryToMap(fogState, mapW, mapH).walls
      : [];

    const findWallMinT = (x1, y1, x2, y2) => {
      let minT = null;
      for (let i = 0; i < scaledWalls.length; i++) {
        const w = scaledWalls[i];
        const hit = segmentsIntersect(x1, y1, x2, y2, w.x1, w.y1, w.x2, w.y2, 1e-4);
        if (hit && hit.t > 0.001 && hit.t <= 1.001) {
          if (minT === null || hit.t < minT) minT = hit.t;
        }
      }
      return minT;
    };

    let blockedByWall = false;
    const wallT = findWallMinT(dxCenter, dyCenter, txCenter, tyCenter);
    if (wallT !== null) {
      blockedByWall = true;
      const backoffT = (defSize * 0.45) / (pushDistPx || 1);
      const safeT = Math.max(0, wallT - backoffT);
      txCenter = dxCenter + vx * pushDistPx * safeT;
      tyCenter = dyCenter + vy * pushDistPx * safeT;
    }

    let rawX = txCenter - defSize / 2;
    let rawY = tyCenter - defSize / 2;

    if (snapToGrid) {
      const col = Math.floor(txCenter / gs);
      const row = Math.floor(tyCenter / gs);
      const cellSpan = Math.max(1, Math.round(defSize / gs));
      const snappedX = cellSpan <= 1
        ? col * gs + (gs - defSize) / 2
        : Math.round(rawX / gs) * gs;
      const snappedY = cellSpan <= 1
        ? row * gs + (gs - defSize) / 2
        : Math.round(rawY / gs) * gs;
      const snappedCx = snappedX + defSize / 2;
      const snappedCy = snappedY + defSize / 2;
      if (findWallMinT(dxCenter, dyCenter, snappedCx, snappedCy) === null) {
        rawX = snappedX;
        rawY = snappedY;
      }
    }

    const newX = Math.max(0, Math.min(Math.max(0, mapW - defSize), Math.round(rawX)));
    const newY = Math.max(0, Math.min(Math.max(0, mapH - defSize), Math.round(rawY)));
    const finalCx = newX + defSize / 2;
    const finalCy = newY + defSize / 2;
    const actualCells = Math.round((Math.hypot(finalCx - dxCenter, finalCy - dyCenter) / gs) * 10) / 10;

    return {
      success: true,
      atkRoll,
      atkMod,
      atkTotal,
      defRoll,
      defMod,
      defTotal,
      defSkill,
      pushCells,
      actualCells,
      newX,
      newY,
      blockedByWall
    };
  }

  /**
   * Haritadaki tüm aktif oyuncu ve marker tokenları için BG3 1d20 + DEX Mod + İnisiyatif Bonusu hesaplayıp
   * inisiyatif listesi oluşturur ve sıralar.
   */
  function calculateInitiativeForCombat() {
    const list = [];

    // 1. Oyuncular (DM Hariç)
    Object.values(state.players).forEach(p => {
      if (p.role === 'dm') return;

      const c = p.character || {};
      const name = c.name || 'Player';
      const characterId = c.id || null;
      const hasDex = c.dex != null || c.stats?.dex != null;
      const dexVal = c.dex ?? c.stats?.dex ?? 10;
      const initExtra = c.initiative_bonus ?? c.initiativeBonus ?? 0;
      const chrStat = c.cha ?? c.stats?.cha ?? c.stats?.chr ?? 10;
      const chrBonus = c.stats?.cha_bonus ?? c.stats?.chr_bonus ?? 0;
      const initMod = hasDex
        ? getBg3InitiativeModifier({ dex: dexVal, initiativeBonus: initExtra })
        : getInitiativeModifier(chrStat, chrBonus);
      const roll = Math.floor(Math.random() * 20) + 1;
      const total = roll + initMod;
      const hpCurrent = c.current_hp ?? c.hp_current ?? null;
      const hpMax = c.max_hp ?? c.hp_max ?? null;
      const charUsesDS = shouldUseDeathSaves(c, false);
      const charDS = normalizeDeathSaves(c.death_saves ?? c.deathSaves, hpCurrent, charUsesDS);

      list.push({
        id: p.id,
        sessionId: p.sessionId,
        characterId: characterId,
        name: name,
        color: p.color || c.color || '#3498db',
        imgUrl: p.imgUrl || c.avatar_url || null,
        isMarker: false,
        role: p.role || 'player',
        level: c.level ?? 1,
        hpCurrent: hpCurrent,
        hpMax: hpMax,
        tempHp: c.temp_hp ?? c.tempHp ?? 0,
        ac: c.ac ?? 10,
        ac_bonus: c.ac_bonus ?? 0,
        stats: c.stats || null,
        darkness: c.darkness != null ? c.darkness : 0,
        maxDarkness: c.max_darkness != null ? c.max_darkness : 100,
        hasDarkness: true,
        dexStat: dexVal,
        initBonus: initExtra,
        initMod: initMod,
        chrStat: chrStat,
        chrBonus: chrBonus,
        chrMod: initMod,
        roll: roll,
        total: total,
        uses_death_saves: charUsesDS,
        usesDeathSaves: charUsesDS,
        death_saves: charDS,
        deathSaves: charDS,
        short_rests_remaining: c.short_rests_remaining ?? 2,
        max_short_rests: c.max_short_rests ?? 2,
        isDead: charDS.status === DEATH_STATUSES.DEAD,
        activeEffects: p.activeEffects || c.activeEffects || [],
        concentration: p.concentration || c.concentration || null,
        assignedAttacks: p.assignedAttacks || c.assignedAttacks || c.presets || [],
        inventory: c.inventory || [],
        equipment: c.equipment || {},
        ac_override: normalizeAcOverride(c.ac_override ?? c.acOverride),
        used_weapon_actions: c.used_weapon_actions || [],
        saving_throw_proficiencies: c.saving_throw_proficiencies || c.savingThrowProficiencies || [],
        skill_proficiencies: c.skill_proficiencies || c.skillProficiencies || [],
        speed: c.speed ?? 30,
        effectiveSpeed: c.effectiveSpeed ?? c.effectiveStats?.effectiveSpeed ?? c.speed ?? 30,
        max_actions: c.max_actions ?? 1,
        max_bonus_actions: c.max_bonus_actions ?? 1,
        max_reactions: c.max_reactions ?? 1,
        extra_attacks: c.extra_attacks ?? 1,
        common_action_overrides: normalizeCommonActionOverrides(c.common_action_overrides ?? c.commonActionOverrides),
        reaction_preferences: normalizeReactionPreferences(c.reaction_preferences ?? c.reactionPreferences, false),
        turnResources: createTurnResources(c, p.activeEffects || c.activeEffects || []),
        effectiveStats: c.effectiveStats || null
      });
    });

    // 2. DM Marker'ları (Canavarlar / NPC'ler)
    Object.values(state.markers).forEach(m => {
      const name = m.name || 'NPC';
      const hasDex = m.dex != null || m.stats?.dex != null;
      const dexVal = m.dex ?? m.stats?.dex ?? 10;
      const initExtra = m.initiative_bonus ?? m.initiativeBonus ?? 0;
      const chrStat = m.cha ?? m.stats?.cha ?? m.stats?.chr ?? 10;
      const chrBonus = m.stats?.cha_bonus ?? m.stats?.chr_bonus ?? 0;
      const initMod = hasDex
        ? getBg3InitiativeModifier({ dex: dexVal, initiativeBonus: initExtra })
        : getInitiativeModifier(chrStat, chrBonus);
      const roll = Math.floor(Math.random() * 20) + 1;
      const total = roll + initMod;
      const hpCurrent = m.hp ?? null;
      const hpMax = m.maxHp ?? null;
      const markerUsesDS = shouldUseDeathSaves(m, true);
      const markerDS = normalizeDeathSaves(m.death_saves ?? m.deathSaves, hpCurrent, markerUsesDS);

      list.push({
        id: m.id,
        name: name,
        color: m.color || '#e74c3c',
        imgUrl: m.imgUrl || null,
        isMarker: true,
        role: 'marker',
        level: m.level ?? 1,
        hpCurrent: hpCurrent,
        hpMax: hpMax,
        tempHp: m.tempHp ?? m.temp_hp ?? 0,
        ac: m.ac != null ? m.ac : 10,
        ac_bonus: m.ac_bonus != null ? m.ac_bonus : 0,
        stats: m.stats || null,
        hasDarkness: Boolean(m.hasDarkness),
        darkness: m.darkness != null ? m.darkness : 0,
        maxDarkness: m.maxDarkness != null ? m.maxDarkness : 100,
        dexStat: dexVal,
        initBonus: initExtra,
        initMod: initMod,
        chrStat: chrStat,
        chrBonus: chrBonus,
        chrMod: initMod,
        roll: roll,
        total: total,
        uses_death_saves: markerUsesDS,
        usesDeathSaves: markerUsesDS,
        death_saves: markerDS,
        deathSaves: markerDS,
        short_rests_remaining: m.short_rests_remaining ?? 2,
        max_short_rests: m.max_short_rests ?? 2,
        isDead: markerDS.status === DEATH_STATUSES.DEAD,
        objectType: m.objectType || 'creature',
        objectConfig: m.objectConfig || null,
        hasExploded: Boolean(m.hasExploded),
        activeEffects: m.activeEffects || [],
        concentration: m.concentration || null,
        assignedAttacks: m.assignedAttacks || [],
        inventory: m.inventory || [],
        equipment: m.equipment || {},
        ac_override: normalizeAcOverride(m.ac_override ?? m.acOverride),
        used_weapon_actions: m.used_weapon_actions || [],
        saving_throw_proficiencies: m.savingThrowProficiencies || m.saving_throw_proficiencies || [],
        skill_proficiencies: m.skillProficiencies || m.skill_proficiencies || [],
        speed: m.speed ?? 30,
        effectiveSpeed: m.effectiveSpeed ?? m.effectiveStats?.effectiveSpeed ?? m.speed ?? 30,
        max_actions: m.max_actions ?? 1,
        max_bonus_actions: m.max_bonus_actions ?? 1,
        max_reactions: m.max_reactions ?? 1,
        extra_attacks: m.extra_attacks ?? 1,
        common_action_overrides: normalizeCommonActionOverrides(m.common_action_overrides ?? m.commonActionOverrides),
        reaction_preferences: normalizeReactionPreferences(m.reaction_preferences ?? m.reactionPreferences, true),
        turnResources: createTurnResources(m, m.activeEffects || []),
        effectiveStats: m.effectiveStats || null
      });
    });

    // 3. Sıralama: toplam puan -> DEX / İnisiyatif değeri -> ham zar -> isim
    list.sort((a, b) => {
      if (b.total !== a.total) return b.total - a.total;
      const aTie = (a.dexStat || 10) + (a.initBonus || 0);
      const bTie = (b.dexStat || 10) + (b.initBonus || 0);
      if (bTie !== aTie) return bTie - aTie;
      if (b.roll !== a.roll) return b.roll - a.roll;
      return a.name.localeCompare(b.name);
    });

    return list;
  }

  /**
   * Yüzey etkileşimi yardımcı fonksiyonu (Su/Buz yanmayı söndürür, Ateş ıslaklığı kurutur).
   */
  function applySurfaceInteractions(theme, targetType, targetId, targetEffects) {
    if (theme === 'water' || theme === 'ice') {
      targetEffects.forEach(te => {
        if (te.id === 'status_burning' || /yanma|burn/i.test(te.name || '')) {
          removeStatusEffectFromTarget(targetType, targetId, te.id);
        }
      });
    } else if (theme === 'fire') {
      targetEffects.forEach(te => {
        if (te.id === 'status_wet' || /ıslak|wet/i.test(te.name || '')) {
          removeStatusEffectFromTarget(targetType, targetId, te.id);
        }
      });
    }
  }

  /**
   * Cansız Patlayıcı Obje öldüğünde (HP <= 0) etrafına patlama hasarı ve durum efekti uygular.
   */
  async function handleExplosiveMarkerDeath(markerId, sourceInfo = null) {
    const marker = state.markers[markerId];
    if (!marker || marker.objectType !== 'explosive' || marker.hasExploded) return;

    marker.hasExploded = true;

    const cfg = marker.objectConfig || {};
    const radius = clampNumber(cfg.radius || 120, 20, 2000);
    const damage = clampNumber(cfg.damage || 20, 0, 99999);
    const damageType = cfg.damageType || 'fire';
    const statusEffects = Array.isArray(cfg.statusEffects) ? cfg.statusEffects : [];
    const targetFilter = cfg.targetFilter || 'all';
    const destroyOnExplode = cfg.destroyOnExplode !== false;

    const markerSize = marker.size || 50;
    const cx = (marker.x || 0) + markerSize / 2;
    const cy = (marker.y || 0) + markerSize / 2;

    const affectedTargets = [];
    const chainedExplosions = [];

    if (targetFilter === 'all' || targetFilter === 'players') {
      for (const [socketId, p] of Object.entries(state.players)) {
        if (p.role === 'dm' || !p.character) continue;
        const pSize = 50;
        const pcx = (p.x || 0) + pSize / 2;
        const pcy = (p.y || 0) + pSize / 2;
        const dist = Math.hypot(pcx - cx, pcy - cy);
        if (dist <= radius + (pSize / 2) * 0.7) {
          const targetEffects = getTokenActiveEffects('character', p.character.id);
          if (targetEffects.some(e => e.effects?.shelter)) continue;

          const oldHp = p.character.current_hp ?? p.character.hp_current ?? 0;
          const newHp = Math.max(0, oldHp - damage);
          p.character.current_hp = newHp;
          p.character.hp_current = newHp;
          const cMax = p.character.max_hp ?? p.character.hp_max ?? 10;

          safeUpdateBg3CharDb(p.character.id, { current_hp: newHp });

          io.emit('characterUpdated', { id: socketId, characterId: p.character.id, updates: { current_hp: newHp, hp_current: newHp, max_hp: cMax, hp_max: cMax } });
          syncCombatantHp(socketId, newHp, cMax);
          if (damage > 0) {
            checkConcentrationOnDamage('character', p.character.id, damage);
            await handleEntityHpTransition('character', p.character.id, { oldHp, newHp, damageApplied: damage, maxHp: cMax });
          }
          applySurfaceInteractions(cfg.theme, 'character', p.character.id, targetEffects);

          for (const eff of deduplicateConditionInputs(statusEffects)) {
            applyStatusEffectToTarget('character', p.character.id, eff);
          }

          affectedTargets.push({ type: 'character', id: p.character.id, name: p.character.name || 'Player', oldHp, newHp, damage });
        }
      }
    }

    if (targetFilter === 'all' || targetFilter === 'markers') {
      for (const [mid, m] of Object.entries(state.markers)) {
        if (mid === markerId || m.hp == null) continue;
        const mSize = m.size || 50;
        const mcx = (m.x || 0) + mSize / 2;
        const mcy = (m.y || 0) + mSize / 2;
        const dist = Math.hypot(mcx - cx, mcy - cy);
        if (dist <= radius + (mSize / 2) * 0.7) {
          const targetEffects = getTokenActiveEffects('marker', mid);
          if (targetEffects.some(e => e.effects?.shelter)) continue;

          const oldHp = m.hp;
          m.hp = Math.max(0, m.hp - damage);
          emitMarkerEventScoped(io, state, 'updateMarkerData', m);
          syncCombatantHp(mid, m.hp, m.maxHp);
          if (damage > 0) {
            checkConcentrationOnDamage('marker', mid, damage);
            await handleEntityHpTransition('marker', mid, { oldHp, newHp: m.hp, damageApplied: damage, maxHp: m.maxHp || 10 });
          }
          applySurfaceInteractions(cfg.theme, 'marker', mid, targetEffects);

          for (const eff of deduplicateConditionInputs(statusEffects)) {
            applyStatusEffectToTarget('marker', mid, eff);
          }

          affectedTargets.push({ type: 'marker', id: mid, name: m.name || 'Marker', oldHp, newHp: m.hp, damage });

          if (m.hp <= 0 && m.objectType === 'explosive' && !m.hasExploded) {
            chainedExplosions.push(mid);
          }
        }
      }
    }

    io.emit('aoeDamageApplied', {
      damage,
      aoeInfo: { x: cx, y: cy, radius, damageType },
      affectedTargets
    });

    const effNames = statusEffects.map(e => e.name).join(', ');
    const effStr = effNames ? ` + [✨ ${effNames}]` : '';
    const names = affectedTargets.map(t => `${t.name} (-${t.damage})`).join(', ');
    io.emit('logMessage', {
      message: `💣💥 [OBJECT EXPLOSION] "${marker.name}" exploded! (${damage} ${damageType} damage${effStr}). Affected: ${names || 'None'}`,
      color: '#ef4444'
    });

    if (destroyOnExplode) {
      setTimeout(() => {
        if (state.markers[markerId]) {
          delete state.markers[markerId];
          io.emit('removeMarker', markerId);
          if (state.combatState.active) {
            state.combatState.combatants = state.combatState.combatants.filter(c => c.id !== markerId);
            if (state.combatState.currentTurnIndex >= state.combatState.combatants.length) {
              state.combatState.currentTurnIndex = Math.max(0, state.combatState.combatants.length - 1);
            }
            emitCombatStateScoped(io, state);
          }
          persistence.backupMapState();
        }
      }, 850);
    } else {
      persistence.backupMapState();
    }

    if (chainedExplosions.length > 0) {
      chainedExplosions.forEach((chainedId, idx) => {
        setTimeout(() => {
          handleExplosiveMarkerDeath(chainedId, 'chain_reaction');
        }, (idx + 1) * 350);
      });
    }
  }

  /**
   * Cansız Aura/Totem Objesi canı olduğu müddetçe çevresine hasar ve/veya durum efekti yayar.
   */
  async function handleAuraMarkerPulse(markerId) {
    const marker = state.markers[markerId];
    if (!marker || marker.objectType !== 'aura' || marker.hp === null || marker.hp <= 0) return;

    const cfg = marker.objectConfig || {};
    const radius = clampNumber(cfg.radius || 150, 20, 2000);
    const damage = clampNumber(cfg.damage || 0, 0, 99999);
    const damageType = cfg.damageType || 'necrotic';
    const statusEffects = Array.isArray(cfg.statusEffects) ? cfg.statusEffects : [];
    const targetFilter = cfg.targetFilter || 'all';

    const markerSize = marker.size || 50;
    const cx = (marker.x || 0) + markerSize / 2;
    const cy = (marker.y || 0) + markerSize / 2;

    const affectedTargets = [];

    if (targetFilter === 'all' || targetFilter === 'players') {
      for (const [socketId, p] of Object.entries(state.players)) {
        if (p.role === 'dm' || !p.character) continue;
        const pSize = 50;
        const pcx = (p.x || 0) + pSize / 2;
        const pcy = (p.y || 0) + pSize / 2;
        const dist = Math.hypot(pcx - cx, pcy - cy);
        if (dist <= radius + (pSize / 2) * 0.7) {
          const targetEffects = getTokenActiveEffects('character', p.character.id);
          if (targetEffects.some(e => e.effects?.shelter)) continue;

          const oldHp = p.character.current_hp ?? p.character.hp_current ?? 0;
          let newHp = oldHp;
          const cMax = p.character.max_hp ?? p.character.hp_max ?? 10;
          if (damage > 0) {
            newHp = Math.max(0, newHp - damage);
            p.character.current_hp = newHp;
            p.character.hp_current = newHp;
            safeUpdateBg3CharDb(p.character.id, { current_hp: newHp });
            io.emit('characterUpdated', { id: socketId, characterId: p.character.id, updates: { current_hp: newHp, hp_current: newHp, max_hp: cMax, hp_max: cMax } });
            syncCombatantHp(socketId, newHp, cMax);
            checkConcentrationOnDamage('character', p.character.id, damage);
            await handleEntityHpTransition('character', p.character.id, { oldHp, newHp, damageApplied: damage, maxHp: cMax });
          }

          for (const eff of deduplicateConditionInputs(statusEffects)) {
            applyStatusEffectToTarget('character', p.character.id, eff);
          }

          affectedTargets.push({ type: 'character', id: p.character.id, name: p.character.name || 'Player', damage, newHp });
        }
      }
    }

    if (targetFilter === 'all' || targetFilter === 'markers') {
      for (const [mid, m] of Object.entries(state.markers)) {
        if (mid === markerId || m.hp == null) continue;
        const mSize = m.size || 50;
        const mcx = (m.x || 0) + mSize / 2;
        const mcy = (m.y || 0) + mSize / 2;
        const dist = Math.hypot(mcx - cx, mcy - cy);
        if (dist <= radius + (mSize / 2) * 0.7) {
          const targetEffects = getTokenActiveEffects('marker', mid);
          if (targetEffects.some(e => e.effects?.shelter)) continue;

          if (damage > 0) {
            const oldHp = m.hp;
            m.hp = Math.max(0, m.hp - damage);
            emitMarkerEventScoped(io, state, 'updateMarkerData', m);
            syncCombatantHp(mid, m.hp, m.maxHp);
            checkConcentrationOnDamage('marker', mid, damage);
            await handleEntityHpTransition('marker', mid, { oldHp, newHp: m.hp, damageApplied: damage, maxHp: m.maxHp || 10 });
            checkMarkerDestructionHooks(mid, 'aura_damage');
          }

          for (const eff of deduplicateConditionInputs(statusEffects)) {
            applyStatusEffectToTarget('marker', mid, eff);
          }

          affectedTargets.push({ type: 'marker', id: mid, name: m.name || 'Marker', damage, newHp: m.hp });
        }
      }
    }

    io.emit('objectAuraPulseApplied', { markerId, cx, cy, radius, damage, damageType, affectedTargets });

    const effNames = statusEffects.map(e => e.name).join(', ');
    const effStr = effNames ? ` + [✨ ${effNames}]` : '';
    const dmgStr = damage > 0 ? `${damage} ${damageType} damage` : 'Aura effect';
    const names = affectedTargets.map(t => `${t.name}${damage > 0 ? ` (-${t.damage})` : ''}`).join(', ');
    io.emit('logMessage', {
      message: `🔮⚡ [AURA / TOTEM] "${marker.name}" pulsed its aura! (${dmgStr}${effStr}). Affected: ${names || 'None'}`,
      color: '#a855f7'
    });
  }

  /**
   * Tur/Round başında 'round' zamanlamalı aura nesnelerini tetikler.
   */
  async function handleRoundStartAuras() {
    for (const [mid, m] of Object.entries(state.markers)) {
      if (m.objectType === 'aura' && m.hp !== null && m.hp > 0 && m.objectConfig?.triggerTiming === 'round') {
        await handleAuraMarkerPulse(mid);
      }
    }
  }

  /**
   * Kurtarma zarı (DEX / STR vb.) gerektiren zemin yüzeyi etkileri için zar atar.
   */
  function rollSurfaceSavingThrow(entity, targetEffects, ability, dc, rng = Math.random) {
    const ab = String(ability || '').toLowerCase().trim();
    if (!ab || ab === 'none' || !(Number(dc) > 0)) {
      return { performed: false, passed: false };
    }
    const saveEval = evaluateSavingThrow({ targetEffects, ability: ab, rollFn: rng });
    if (saveEval.autoFail) {
      return {
        performed: true,
        passed: false,
        total: 0,
        dc: Number(dc),
        ability: ab.toUpperCase(),
        autoFail: true,
        breakdown: 'Auto-Fail'
      };
    }
    const mod = getAbilityModifier(entity?.[ab] ?? entity?.[`${ab}_score`] ?? 10);
    let d20 = 10;
    let rollLabel = '1d20';
    if (saveEval.netAdvantage) {
      const r = rollAdvantage(rng);
      d20 = r.best;
      rollLabel = `2d20kh1(${r.rolls.join(',')})`;
    } else if (saveEval.netDisadvantage) {
      const r = rollDisadvantage(rng);
      d20 = r.worst;
      rollLabel = `2d20kl1(${r.rolls.join(',')})`;
    } else {
      d20 = Math.floor((typeof rng === 'function' ? rng() : Math.random()) * 20) + 1;
      rollLabel = `1d20(${d20})`;
    }
    const bonus = Number(saveEval.bonusTotal) || 0;
    const total = d20 + mod + bonus;
    const numDc = Number(dc);
    return {
      performed: true,
      passed: total >= numDc,
      total,
      dc: numDc,
      ability: ab.toUpperCase(),
      autoFail: false,
      breakdown: `${rollLabel}${mod >= 0 ? `+${mod}` : mod}${bonus ? `${bonus >= 0 ? '+' : ''}${bonus}` : ''} = ${total} vs DC ${numDc}`
    };
  }

  /**
   * Varlığa doğrudan zemin yüzeyi / element patlaması hasarı ve durumu uygular.
   */
  async function triggerSurfaceEffectForToken(targetType, targetId, surfaceInput, options = {}) {
    const surface = normalizeSurfaceRecord(surfaceInput);
    if (!surface || !targetId) return { triggered: false, reason: 'invalid_input' };
    if (options.isJumpingOver) return { triggered: false, reason: 'jumped_over' };

    const reason = options.reason || 'on_enter';
    const desc = resolveTargetDescriptor(targetType, targetId);
    if (!desc) return { triggered: false, reason: 'target_not_found' };

    const ds = getEntityDeathSaves(desc.targetType, desc.targetId);
    if (ds && ds.status === DEATH_STATUSES.DEAD) {
      return { triggered: false, reason: 'dead' };
    }

    const targetEffects = getTokenActiveEffects(desc.targetType, desc.targetId);
    if (targetEffects.some(e => e?.effects?.shelter)) {
      return { triggered: false, reason: 'shelter' };
    }

    const posX = desc.isMarker ? (desc.marker?.x ?? 0) : (desc.player?.x ?? 0);
    const posY = desc.isMarker ? (desc.marker?.y ?? 0) : (desc.player?.y ?? 0);
    const posSize = desc.isMarker ? (desc.marker?.size ?? 50) : 50;
    const alt = getEntityAltitude(desc.targetType, desc.targetId);
    const flightCaps = getEntityFlightCapabilities(desc.entity || desc.combatant || {}, targetEffects);
    const isFlying = Boolean(flightCaps?.isFlying && alt > (surface.elevationFt || 0));

    if (!options.skipElevationCheck) {
      if (Math.abs(alt - (surface.elevationFt || 0)) >= 5 || isFlying) {
        return { triggered: false, reason: isFlying ? 'flying' : 'different_elevation' };
      }
    }

    if (reason === 'on_enter' && !options.forceTrigger) {
      if (surface.triggerMode === 'on_move_per_cell' && !options.overrideDamageExpr) {
        // Dikenli alan (Spike Growth) girişinde sadece pasif/hareket kaydı olur; kare hasarı move_per_cell üzerinden işlenir
        return { triggered: false, reason: 'per_cell_only' };
      }
      if (state.combatState?.active) {
        const trackKey = `${state.combatState.round}:${state.combatState.currentTurnIndex}:${desc.targetType}:${desc.targetId}:${surface.id}`;
        if (surfaceEntryTracker.has(trackKey)) {
          return { triggered: false, reason: 'already_triggered_this_turn' };
        }
        surfaceEntryTracker.add(trackKey);
      }
    }

    const rng = typeof options.rng === 'function' ? options.rng : Math.random;
    const cellsMoved = Math.max(1, Math.round(Number(options.cellsMoved) || 1));
    const liveEntity = resolveLiveEntityForCombatant(desc.combatant) || desc.entity || {};

    const saveAbility = options.overrideSaveAbility !== undefined ? options.overrideSaveAbility : surface.saveAbility;
    const saveDc = options.overrideSaveDc !== undefined ? options.overrideSaveDc : surface.saveDc;
    const saveRes = rollSurfaceSavingThrow(liveEntity, targetEffects, saveAbility, saveDc, rng);

    const rawDamageExpr = options.overrideDamageExpr !== undefined
      ? options.overrideDamageExpr
      : (reason === 'move_per_cell' ? (surface.perCellDamageExpr || surface.damageExpr) : surface.damageExpr);

    let rolledDamage = 0;
    const dmgRolls = [];
    if (rawDamageExpr) {
      const surfaceRollDie = (min, max) => {
        const sMin = Math.ceil(Number(min) || 1);
        const sMax = Math.floor(Number(max) || sMin);
        return Math.floor((typeof rng === 'function' ? rng() : Math.random()) * (sMax - sMin + 1)) + sMin;
      };
      const rollCount = reason === 'move_per_cell' ? cellsMoved : 1;
      for (let i = 0; i < rollCount; i++) {
        const r = rollSimpleDiceExpr(rawDamageExpr, surfaceRollDie);
        const val = typeof r === 'object' ? (Number(r.total) || 0) : (Number(r) || 0);
        rolledDamage += val;
        if (val > 0) dmgRolls.push(val);
      }
    } else if (options.legacyDamage > 0) {
      rolledDamage = Number(options.legacyDamage) || 0;
    }

    const dmgType = String(options.overrideDamageType || surface.damageType || 'fire').toLowerCase();
    let finalDamage = rolledDamage;
    if (rolledDamage > 0) {
      const mergedEffects = mergeEntityDefensesIntoEffects(liveEntity, targetEffects);
      const defOpts = buildDamageOptionsForType(mergedEffects, dmgType);
      if (defOpts.isImmune) finalDamage = 0;
      else if (defOpts.isVulnerable) finalDamage = rolledDamage * 2;
      else if (defOpts.isResistant) finalDamage = Math.floor(rolledDamage / 2);
      if (saveRes.performed && saveRes.passed) {
        finalDamage = Math.floor(finalDamage / 2);
      }
    }

    const oldHp = desc.isMarker
      ? (desc.marker?.hp ?? desc.combatant?.hpCurrent ?? 0)
      : (desc.character?.current_hp ?? desc.character?.hp_current ?? desc.combatant?.hpCurrent ?? 0);
    const oldTemp = desc.isMarker
      ? (desc.marker?.tempHp ?? 0)
      : (desc.character?.temp_hp ?? desc.character?.tempHp ?? 0);
    const maxHp = desc.isMarker
      ? (desc.marker?.maxHp ?? desc.combatant?.hpMax ?? 10)
      : (desc.character?.max_hp ?? desc.character?.hp_max ?? desc.combatant?.hpMax ?? 10);

    let hpOutcome = { newHp: oldHp, newTempHp: oldTemp };
    let tempAbsorbed = 0;

    if (finalDamage > 0) {
      hpOutcome = calculateCombatHpOutcome({
        oldHp,
        oldTempHp: oldTemp,
        maxHp,
        damageApplied: finalDamage
      });
      tempAbsorbed = Math.max(0, (Number(oldTemp) || 0) - (Number(hpOutcome.newTempHp) || 0));

      if (desc.isMarker && desc.marker) {
        desc.marker.hp = hpOutcome.newHp;
        desc.marker.tempHp = hpOutcome.newTempHp;
        emitMarkerEventScoped(io, state, 'updateMarkerData', desc.marker);
      } else if (desc.player && desc.character) {
        desc.character.current_hp = hpOutcome.newHp;
        desc.character.hp_current = hpOutcome.newHp;
        desc.character.temp_hp = hpOutcome.newTempHp;
        desc.character.tempHp = hpOutcome.newTempHp;
        io.emit('characterUpdated', {
          id: desc.socketId,
          characterId: desc.character.id,
          updates: {
            current_hp: hpOutcome.newHp,
            hp_current: hpOutcome.newHp,
            temp_hp: hpOutcome.newTempHp,
            tempHp: hpOutcome.newTempHp,
            max_hp: maxHp,
            hp_max: maxHp
          }
        });
        if (desc.character.id) {
          safeUpdateBg3CharDb(desc.character.id, { current_hp: hpOutcome.newHp, temp_hp: hpOutcome.newTempHp });
        }
      }
      syncCombatantHp(desc.targetId, hpOutcome.newHp, maxHp);
      checkMarkerDestructionHooks(desc.targetId, 'surface_damage');
      checkConcentrationOnDamage(desc.targetType, desc.targetId, finalDamage, typeof options.rng === 'function' ? { rollFn: options.rng } : {});
      await handleEntityHpTransition(desc.targetType, desc.targetId, {
        oldHp,
        newHp: hpOutcome.newHp,
        damageApplied: finalDamage,
        tempHpAbsorbed: tempAbsorbed,
        maxHp
      });
    }

    const appliedConditionsList = [];
    const shouldApplyCondition = (!saveRes.performed || !saveRes.passed) && !options.skipConditions && hpOutcome.newHp > 0;
    if (shouldApplyCondition && surface.appliedCondition) {
      const condRes = applyStatusEffectToTarget(desc.targetType, desc.targetId, {
        key: surface.appliedCondition,
        duration: surface.appliedConditionDuration > 0 ? surface.appliedConditionDuration : 2,
        tickTiming: 'turn_end',
        spellName: surface.name,
        sourceType: 'surface',
        sourceTokenId: surface.id
      });
      if (condRes) appliedConditionsList.push(condRes.label || condRes.name || surface.appliedCondition);
    }

    const actionTitle = options.actionLabel || `${surface.icon} ${surface.name}`;
    const dmgTypeTr = getDamageTypeTurkish ? getDamageTypeLabel(dmgType) : dmgType;

    if (finalDamage > 0) {
      const floatText = `${surface.icon} -${finalDamage} ${dmgTypeTr}`;
      const batch = buildCombatImpactBatch({
        deliveryType: 'area',
        vfx: { kind: 'aoe', color: surface.strokeColor || '#f97316', x: posX + posSize / 2, y: posY + posSize / 2 },
        targets: [{
          targetType: desc.targetType,
          targetId: desc.targetId,
          damage: finalDamage,
          oldHp,
          newHp: hpOutcome.newHp,
          maxHp,
          tempHp: hpOutcome.newTempHp,
          attackType: 'magic',
          damageType: dmgType,
          floatingText: floatText
        }]
      });
      io.emit('combatImpactBatch', batch);
      io.emit('statusFloatingText', {
        targetType: desc.targetType,
        targetId: desc.targetId,
        text: floatText,
        color: '#f97316'
      });
    } else if (saveRes.performed) {
      io.emit('statusFloatingText', {
        targetType: desc.targetType,
        targetId: desc.targetId,
        text: saveRes.passed ? `🛡️ ${saveRes.ability} Save Success` : `⚠️ ${surface.icon} Save Failed`,
        color: saveRes.passed ? '#22c55e' : '#ef4444'
      });
    } else if (appliedConditionsList.length > 0) {
      io.emit('statusFloatingText', {
        targetType: desc.targetType,
        targetId: desc.targetId,
        text: `${surface.icon} ${appliedConditionsList[0]}`,
        color: '#38bdf8'
      });
    }

    if (finalDamage > 0 || saveRes.performed || appliedConditionsList.length > 0) {
      const saveStr = saveRes.performed
        ? ` • ${saveRes.ability} Save ${saveRes.passed ? 'Success' : 'Failed'} (${saveRes.breakdown})`
        : '';
      const condStr = appliedConditionsList.length > 0 ? ` • Condition: ${appliedConditionsList.join(', ')}` : '';
      const dmgStr = finalDamage > 0 ? `${finalDamage} ${dmgTypeTr} damage` : '0 damage';
      const msg = `${surface.icon} [${actionTitle}]: ${desc.name} — ${dmgStr}${saveStr}${condStr}`;

      io.emit('logMessage', {
        message: msg,
        color: finalDamage > 0 ? '#f97316' : '#38bdf8',
        fromStructured: true
      });
      emitCombatLog({
        category: finalDamage > 0 ? 'damage' : 'system',
        summary: `${surface.icon} ${desc.name}: ${actionTitle} (${finalDamage > 0 ? `-${finalDamage} HP` : (saveRes.passed ? 'Kurtuldu' : appliedConditionsList.join(', ') || 'Etki')})`,
        badge: saveRes.performed ? (saveRes.passed ? 'SAVE PASS' : 'SAVE FAIL') : null,
        details: {
          actionName: actionTitle,
          rollType: saveRes.performed ? 'save' : 'auto',
          rollBreakdown: saveRes.performed ? saveRes.breakdown : (dmgRolls.length ? `${rawDamageExpr} [${dmgRolls.join('+')}]` : null),
          damageParts: finalDamage > 0 ? [{ amount: finalDamage, type: dmgType }] : [],
          totalDamage: finalDamage > 0 ? finalDamage : null,
          tempHpAbsorbed: tempAbsorbed,
          hpChange: finalDamage > 0 ? { from: oldHp, to: hpOutcome.newHp, max: maxHp } : null,
          sideEffects: appliedConditionsList
        }
      });
    }

    return {
      triggered: true,
      surface,
      targetType: desc.targetType,
      targetId: desc.targetId,
      targetName: desc.name,
      finalDamage,
      oldHp,
      newHp: hpOutcome.newHp,
      saveResult: saveRes,
      appliedConditions: appliedConditionsList
    };
  }

  /**
   * Aynı aksiyonda doğrudan hasar/save alan hedeflerin, yeni bırakılan yüzeye "ilk giriş (on_enter)"
   * üzerinden aynı tur ikinci kez tetiklenmesini engeller.
   */
  function markTargetsTriggeredForSurface(surfaceId, targets = []) {
    if (!surfaceId || !Array.isArray(targets) || targets.length === 0) return;
    if (!state.combatState?.active) return;
    const round = state.combatState.round;
    const turnIdx = state.combatState.currentTurnIndex;
    for (const tgt of targets) {
      if (!tgt || !tgt.targetId) continue;
      const desc = resolveTargetDescriptor(tgt.targetType, tgt.targetId);
      const tType = desc ? desc.targetType : (tgt.targetType || 'character');
      const tId = desc ? desc.targetId : tgt.targetId;
      surfaceEntryTracker.add(`${round}:${turnIdx}:${tType}:${tId}:${surfaceId}`);
    }
  }

  /**
   * Combatant turu başladığında altında bulunan yüzeylerin tur başı etkilerini uygular.
   */
  async function applyTurnStartSurfacesForEntity(targetType, targetId) {
    const desc = resolveTargetDescriptor(targetType, targetId);
    if (!desc) return [];
    if (desc.combatant?.isDead || getEntityDeathSaves(desc.targetType, desc.targetId).status === DEATH_STATUSES.DEAD) return [];
    const posX = desc.isMarker ? (desc.marker?.x ?? 0) : (desc.player?.x ?? 0);
    const posY = desc.isMarker ? (desc.marker?.y ?? 0) : (desc.player?.y ?? 0);
    const posSize = desc.isMarker ? (desc.marker?.size ?? 50) : 50;
    const cx = posX + posSize / 2;
    const cy = posY + posSize / 2;
    const alt = getEntityAltitude(desc.targetType, desc.targetId);
    const targetEffects = getTokenActiveEffects(desc.targetType, desc.targetId);
    const flightCaps = getEntityFlightCapabilities(desc.entity || desc.combatant || {}, targetEffects);
    const terrainMarkersOnly = Object.values(state.markers || {}).filter(m => m && m.objectType === 'terrain');
    const activeSurfaces = getSurfacesAtPoint(cx, cy, terrainMarkersOnly, {
      altitude: alt,
      isFlying: Boolean(flightCaps?.isFlying)
    });

    const results = [];
    for (const surf of activeSurfaces) {
      if (surf.triggerMode === 'on_enter_and_turn_start' || surf.appliedCondition) {
        const res = await triggerSurfaceEffectForToken(desc.targetType, desc.targetId, surf, {
          reason: 'turn_start'
        });
        if (res.triggered) results.push(res);
      }
    }
    return results;
  }

  function surfaceOverlapsTriggerArea(surface, trigger = {}) {
    if (!surface) return false;
    const trigPts = Array.isArray(trigger.points) ? trigger.points : [];
    const trigRad = Number(trigger.radiusPx) || 0;
    const trigX = Number(trigger.x);
    const trigY = Number(trigger.y);

    // 1. Trigger noktası yüzeyin içinde mi?
    if (Number.isFinite(trigX) && Number.isFinite(trigY)) {
      if (isPointInsideSurface(trigX, trigY, surface, { ignoreElevation: true })) {
        return true;
      }
    }
    // 2. Yüzeyin merkezi veya köşe/kenar noktaları trigger alanında mı?
    const samplePoints = [{ x: surface.cx, y: surface.cy }];
    if (Array.isArray(surface.points) && surface.points.length >= 3) {
      surface.points.forEach(p => samplePoints.push({ x: Number(p.x), y: Number(p.y) }));
    } else if (surface.radiusPx > 0) {
      const r = surface.radiusPx;
      samplePoints.push(
        { x: surface.cx + r, y: surface.cy },
        { x: surface.cx - r, y: surface.cy },
        { x: surface.cx, y: surface.cy + r },
        { x: surface.cx, y: surface.cy - r }
      );
    }
    const trigSurf = trigPts.length >= 3
      ? { points: trigPts }
      : (trigRad > 0 && Number.isFinite(trigX) && Number.isFinite(trigY) ? { cx: trigX, cy: trigY, radiusPx: trigRad } : null);

    if (trigSurf) {
      for (const sp of samplePoints) {
        if (isPointInsideSurface(sp.x, sp.y, trigSurf, { ignoreElevation: true })) {
          return true;
        }
      }
      // 3. Bounding radius fallback
      const surfRadius = surface.radiusPx > 0
        ? surface.radiusPx
        : Math.max(surface.width || 50, surface.height || 50) / 2;
      if (Number.isFinite(trigX) && Number.isFinite(trigY) && trigRad > 0) {
        if (Math.hypot(surface.cx - trigX, surface.cy - trigY) <= (surfRadius + trigRad)) {
          return true;
        }
      }
    }
    return false;
  }

  function detachSurfaceFromConcentration(concId, markerId, reasonLabel = 'Surface sona erdi') {
    if (!concId) return false;
    const owner = findConcentrationOwnerByConcId(concId);
    if (!owner || !owner.desc || !owner.conc) return false;
    if (Array.isArray(owner.conc.spawnedMarkerIds)) {
      owner.conc.spawnedMarkerIds = owner.conc.spawnedMarkerIds.filter(id => String(id) !== String(markerId));
    } else {
      owner.conc.spawnedMarkerIds = [];
    }
    if (owner.conc.spawnedMarkerIds.length === 0) {
      owner.conc.isAreaOrSelf = false;
      owner.conc.targetBound = true;
    }
    setCombatantConcentration(owner.desc.targetType, owner.desc.targetId, owner.conc);
    return checkAndCleanupOrphanedConcentration(concId, reasonLabel);
  }

  /**
   * Belirli bir nokta/AoE alanında oluşan hasar veya yeni yüzeyin mevcut zemin yüzeyleriyle
   * element tepkimelerini (Grease/Web+Fire, Ice+Fire, Fire/Acid+Water, Water+Cold, Water+Fire) çözer.
   * Döngü koruması: options.isTriggeredEffect === true iken tepkime tetiklemez.
   */
  async function applySurfaceElementalReactionsAtPoint({
    x = 0,
    y = 0,
    points = [],
    radiusPx = 100,
    damageType = '',
    surfaceType = '',
    extinguishWater = false,
    elevationFt = 0,
    excludeSurfaceId = null,
    isTriggeredEffect = false,
    rng = Math.random
  } = {}) {
    if (isTriggeredEffect) return [];
    const reactions = [];

    for (const [mId, marker] of Object.entries({ ...state.markers })) {
      if (!marker || marker.objectType !== 'terrain' || mId === excludeSurfaceId) continue;
      const surf = normalizeSurfaceRecord(marker);
      if (!surf) continue;
      if (Math.abs((surf.elevationFt || 0) - (Number(elevationFt) || 0)) >= 5) continue;
      if (!surfaceOverlapsTriggerArea(surf, { x, y, points, radiusPx })) continue;

      const reaction = evaluateSurfaceElementalReaction(
        surf,
        { damageType, surfaceType, extinguishWater },
        { isTriggeredEffect: false }
      );
      if (!reaction.reacted) continue;

      // Büyü odağı (Concentration) bağlantısını temizle: Ateşe dönüşen ağ/yağ odak bozulunca sönmemeli
      const prevConcId = surf.linkedConcentrationId || marker.objectConfig?.linkedConcentrationId || null;
      if (reaction.clearConcentration && prevConcId) {
        detachSurfaceFromConcentration(prevConcId, mId, 'Surface transformed by elemental reaction');
      }

      if (reaction.action === 'remove') {
        delete state.markers[mId];
        io.emit('removeMarker', mId);
        if (state.combatState.active) {
          const prevLen = state.combatState.combatants.length;
          state.combatState.combatants = state.combatState.combatants.filter(c => c.id !== mId);
          if (state.combatState.combatants.length !== prevLen) {
            emitCombatStateScoped(io, state);
          }
        }
        io.emit('logMessage', { message: reaction.logMessage, color: '#38bdf8', fromStructured: true });
        emitCombatLog({
          category: 'system',
          summary: reaction.logMessage.replace(/\*\*/g, ''),
          details: { actionName: 'Element Tepkimesi' }
        });
        reactions.push({ markerId: mId, reaction, surface: null });
        continue;
      }

      const targetPreset = SURFACE_PRESETS[reaction.newSurfaceType] || SURFACE_PRESETS.fire;
      const transformed = normalizeSurfaceRecord({
        ...surf,
        id: mId,
        surfaceType: targetPreset.surfaceType,
        name: targetPreset.name,
        icon: targetPreset.icon,
        theme: targetPreset.theme,
        damageExpr: targetPreset.damageExpr,
        perCellDamageExpr: targetPreset.perCellDamageExpr,
        damageType: targetPreset.damageType,
        triggerMode: targetPreset.triggerMode,
        difficultTerrain: targetPreset.difficultTerrain,
        saveAbility: targetPreset.saveAbility,
        saveDc: targetPreset.saveDc,
        appliedCondition: targetPreset.appliedCondition,
        appliedConditionName: targetPreset.appliedConditionName,
        appliedConditionDuration: targetPreset.appliedConditionDuration,
        durationRounds: reaction.durationRounds ?? targetPreset.defaultDurationRounds,
        remainingRounds: reaction.durationRounds ?? targetPreset.defaultDurationRounds,
        color: targetPreset.visual.fillColor,
        strokeColor: targetPreset.visual.strokeColor,
        patternId: targetPreset.visual.patternId,
        description: targetPreset.description,
        linkedConcentrationId: null,
        casterType: null,
        casterId: null
      });

      state.markers[mId] = toTerrainMarkerRecord(transformed, marker);
      emitMarkerEventScoped(io, state, 'updateMarkerData', state.markers[mId]);
      io.emit('surfaceReactionTriggered', {
        markerId: mId,
        reactionType: reaction.reactionType,
        previousSurfaceType: reaction.previousSurfaceType,
        newSurfaceType: reaction.newSurfaceType,
        surface: transformed
      });
      io.emit('logMessage', {
        message: reaction.logMessage,
        color: reaction.newSurfaceType === 'fire' ? '#f97316' : '#38bdf8',
        fromStructured: true
      });
      emitCombatLog({
        category: 'system',
        summary: reaction.logMessage.replace(/\*\*/g, ''),
        details: { actionName: 'Element Tepkimesi' }
      });

      // Grease / Web tutuşma patlaması hasarı (isTriggeredEffect: true ile sonsuz zincirleme döngü önlenir)
      if (reaction.explosionDamageExpr) {
        const victims = [];
        for (const [sid, p] of Object.entries(state.players)) {
          if (!p || p.role === 'dm' || !p.character) continue;
          const pTok = {
            x: p.x || 0,
            y: p.y || 0,
            size: 50,
            altitude: getEntityAltitude('character', p.character.id)
          };
          if (isTokenAffectedBySurface(pTok, transformed)) {
            victims.push({ targetType: 'character', targetId: p.character.id });
          }
        }
        for (const [vid, vm] of Object.entries(state.markers)) {
          if (!vm || vid === mId || vm.hp == null || vm.objectType === 'terrain') continue;
          const mTok = {
            x: vm.x || 0,
            y: vm.y || 0,
            size: vm.size || 50,
            altitude: getEntityAltitude('marker', vid)
          };
          if (isTokenAffectedBySurface(mTok, transformed)) {
            victims.push({ targetType: 'marker', targetId: vid });
          }
        }
        for (const v of victims) {
          await triggerSurfaceEffectForToken(v.targetType, v.targetId, transformed, {
            reason: 'elemental_explosion',
            forceTrigger: true,
            isTriggeredEffect: true,
            overrideDamageExpr: reaction.explosionDamageExpr,
            overrideDamageType: reaction.explosionDamageType || 'fire',
            overrideSaveAbility: reaction.explosionSaveAbility || 'DEX',
            overrideSaveDc: reaction.explosionSaveDc || 12,
            actionLabel: reaction.previousSurfaceType === 'web' ? '🔥 Web Ignited' : '💥 Grease Explosion',
            rng
          });
        }
      }

      reactions.push({ markerId: mId, reaction, surface: transformed });
    }

    if (reactions.length > 0 && persistence?.backupMapState) {
      Promise.resolve(persistence.backupMapState()).catch(() => {});
    }
    return reactions;
  }

  /**
   * Şekilsiz Tehlikeli Arazi / Birleşik BG3 Yüzey (Surface) Nesnesi Pulse İşleyicisi.
   */
  async function handleTerrainHazardPulse(markerId, options = {}) {
    const marker = state.markers[markerId];
    if (!marker || marker.objectType !== 'terrain') return;

    const surface = normalizeSurfaceRecord(marker);
    if (!surface) return;
    const cfg = marker.objectConfig || {};
    const targetFilter = cfg.targetFilter || 'all';
    const legacyDamage = Number(cfg.damage || 0) || 0;
    const legacyStatuses = Array.isArray(cfg.statusEffects) ? cfg.statusEffects : [];
    const skipStatusSet = new Set(Array.isArray(options.skipStatusForTargets) ? options.skipStatusForTargets.map(String) : []);
    const dedupedLegacyStatuses = deduplicateConditionInputs(legacyStatuses);
    const affectedTargets = [];

    const processCandidate = async (tType, tId, tokObj, name) => {
      if (!isTokenAffectedBySurface(tokObj, surface)) return;
      const res = await triggerSurfaceEffectForToken(tType, tId, surface, {
        reason: 'turn_start',
        forceTrigger: true,
        legacyDamage,
        skipConditions: skipStatusSet.has(`${tType}:${tId}`)
      });
      if (!skipStatusSet.has(`${tType}:${tId}`) && dedupedLegacyStatuses.length > 0) {
        for (const eff of dedupedLegacyStatuses) {
          applyStatusEffectToTarget(tType, tId, eff);
        }
      }
      if (res.triggered || dedupedLegacyStatuses.length > 0) {
        affectedTargets.push({ type: tType, id: tId, name, damage: res.finalDamage || 0, newHp: res.newHp });
      }
    };

    if (targetFilter === 'all' || targetFilter === 'players') {
      for (const [, p] of Object.entries(state.players)) {
        if (!p || p.role === 'dm' || !p.character) continue;
        await processCandidate(
          'character',
          p.character.id,
          { x: p.x || 0, y: p.y || 0, size: 50, altitude: getEntityAltitude('character', p.character.id) },
          p.character.name || 'Player'
        );
      }
    }

    if (targetFilter === 'all' || targetFilter === 'markers') {
      for (const [mid, m] of Object.entries(state.markers)) {
        if (!m || mid === markerId || m.hp == null || m.objectType === 'terrain') continue;
        await processCandidate(
          'marker',
          mid,
          { x: m.x || 0, y: m.y || 0, size: m.size || 50, altitude: getEntityAltitude('marker', mid) },
          m.name || 'Marker'
        );
      }
    }

    io.emit('objectTerrainPulseApplied', {
      markerId,
      name: surface.name,
      surfaceType: surface.surfaceType,
      points: surface.points,
      affectedTargets
    });

    if (!options.skipDurationDecrement && surface.durationRounds > 0) {
      const nextRemaining = Math.max(0, surface.remainingRounds - 1);
      if (nextRemaining <= 0) {
        const concId = surface.linkedConcentrationId;
        delete state.markers[markerId];
        io.emit('removeMarker', markerId);
        if (concId) detachSurfaceFromConcentration(concId, markerId, 'Surface duration expired');
        if (state.combatState.active) {
          state.combatState.combatants = state.combatState.combatants.filter(c => c.id !== markerId);
          if (state.combatState.currentTurnIndex >= state.combatState.combatants.length) {
            state.combatState.currentTurnIndex = Math.max(0, state.combatState.combatants.length - 1);
          }
          emitCombatStateScoped(io, state);
        }
        io.emit('logMessage', {
          message: `⏳ [SURFACE EXPIRED] "${surface.name}" dissipated.`,
          color: '#94a3b8'
        });
        if (persistence?.backupMapState) Promise.resolve(persistence.backupMapState()).catch(() => {});
      } else {
        surface.remainingRounds = nextRemaining;
        marker.objectConfig.remainingRounds = nextRemaining;
        marker.objectConfig.remainingDuration = nextRemaining;
        emitMarkerEventScoped(io, state, 'updateMarkerData', marker);
        if (state.combatState.active) {
          const c = state.combatState.combatants.find(item => item.id === markerId);
          if (c) c.objectConfig = marker.objectConfig;
          emitCombatStateScoped(io, state);
        }
      }
    }
  }

  /**
   * Round başında süreli tüm BG3 zemin yüzeylerinin sayacını düşürür (kalıcı durationRounds === 0 korunur).
   */
  async function handleRoundStartTerrains() {
    for (const [mid, m] of Object.entries({ ...state.markers })) {
      if (!m || m.objectType !== 'terrain') continue;
      if (m.objectConfig?.triggerTiming === 'round') {
        await handleTerrainHazardPulse(mid);
        continue;
      }
      const norm = normalizeSurfaceRecord(m);
      if (!norm || norm.durationRounds <= 0) continue;
      const nextRem = Math.max(0, norm.remainingRounds - 1);
      if (nextRem <= 0) {
        const concId = norm.linkedConcentrationId;
        delete state.markers[mid];
        io.emit('removeMarker', mid);
        if (concId) detachSurfaceFromConcentration(concId, mid, 'Surface duration expired');
        io.emit('logMessage', {
          message: `⏳ [SURFACE EXPIRED] "${norm.name}" expired (${norm.durationRounds} rounds).`,
          color: '#94a3b8'
        });
      } else {
        m.objectConfig = m.objectConfig || {};
        m.objectConfig.remainingRounds = nextRem;
        m.objectConfig.remainingDuration = nextRem;
        emitMarkerEventScoped(io, state, 'updateMarkerData', m);
      }
    }
  }

  /**
   * Çağırıcı / Yuva / Portal nesnesinin kırılıp yok olmasını işler.
   */
  async function handleSpawnerMarkerBreak(markerId, reason = null) {
    const marker = state.markers[markerId];
    if (!marker || marker.objectType !== 'spawner' || marker.isBroken) return;

    marker.isBroken = true;
    marker.hp = 0;

    io.emit('logMessage', {
      message: `🌀💥 [SPAWNER DESTROYED] "${marker.name}" was destroyed and can no longer spawn creatures!`,
      color: '#ef4444'
    });

    io.emit('spawnerDestroyed', { markerId, name: marker.name, x: marker.x, y: marker.y });

    const destroyOnBreak = marker.objectConfig?.destroyOnBreak !== false;
    if (destroyOnBreak) {
      delete state.markers[markerId];
      io.emit('removeMarker', markerId);
      if (state.combatState.active) {
        state.combatState.combatants = state.combatState.combatants.filter(c => c.id !== markerId);
        if (state.combatState.currentTurnIndex >= state.combatState.combatants.length) {
          state.combatState.currentTurnIndex = Math.max(0, state.combatState.combatants.length - 1);
        }
        emitCombatStateScoped(io, state);
      }
    } else {
      emitMarkerEventScoped(io, state, 'updateMarkerData', marker);
    }
  }

  /**
   * Çağırıcı / Yuva nesnesi tetiklendiğinde sahnede önceden hazırlanmış düşmanı doğurur.
   */
  async function handleSpawnerTrigger(spawnerId, manualTrigger = false) {
    const spawner = state.markers[spawnerId];
    if (!spawner || spawner.objectType !== 'spawner') return;
    if (spawner.hp !== null && spawner.hp <= 0) return;
    if (spawner.isBroken) return;

    const config = spawner.objectConfig || {};
    const presetId = config.spawnPresetId;

    let preset = state.tokenPresets.find(p => p.id === presetId);
    if (!preset) {
      preset = state.tokenPresets.find(p => p.objectType === 'creature' || !p.objectType) || {
        name: 'Creature',
        hp: 15,
        maxHp: 15,
        ac: 11,
        acBonus: 0,
        color: '#e74c3c',
        size: 50,
        stats: { str: 10, str_bonus: 0, dex: 10, dex_bonus: 0, con: 10, con_bonus: 0, int: 10, int_bonus: 0, wis: 10, wis_bonus: 0, chr: 10, chr_bonus: 0 }
      };
    }

    const spawnCount = clampNumber(parseInt(config.spawnCount) || 1, 1, 6);
    const spawnRadius = clampNumber(parseInt(config.spawnRadius) || 80, 30, 600);
    const spawnedList = [];

    for (let i = 0; i < spawnCount; i++) {
      config.totalSpawnedSoFar = (parseInt(config.totalSpawnedSoFar) || 0) + 1;
      const waveNum = config.totalSpawnedSoFar;

      const angle = (i * (2 * Math.PI / spawnCount)) + (Math.random() * 0.5 - 0.25);
      const dist = (spawner.size || 50) / 2 + spawnRadius * (0.6 + Math.random() * 0.4);
      const spawnX = clampNumber(Math.round(spawner.x + Math.cos(angle) * dist), 30, 9900);
      const spawnY = clampNumber(Math.round(spawner.y + Math.sin(angle) * dist), 30, 9900);

      const newMarkerId = 'marker_' + Date.now() + '_' + Math.floor(Math.random() * 1000) + '_' + i;
      const newMarker = createNpcMapInstanceFromTemplate(preset, {
        x: spawnX,
        y: spawnY,
        instanceId: newMarkerId,
        customName: `${preset.name} #${waveNum}`,
        itemsCatalog: state.bg3Items
      });

      state.markers[newMarkerId] = newMarker;
      syncEntityItemPassiveConditions('marker', newMarkerId);
      emitMarkerEventScoped(io, state, 'newMarker', newMarker);
      spawnedList.push(newMarker);

      if (state.combatState.active) {
        const hasDex = newMarker.stats?.dex != null;
        const dexVal = newMarker.stats?.dex ?? 10;
        const initExtra = newMarker.initiativeBonus || 0;
        const chrStat = newMarker.stats?.chr != null ? newMarker.stats.chr : 10;
        const chrBonus = newMarker.stats?.chr_bonus != null ? newMarker.stats.chr_bonus : 0;
        const initMod = hasDex
          ? getBg3InitiativeModifier({ dex: dexVal, initiativeBonus: initExtra })
          : getInitiativeModifier(chrStat, chrBonus);
        const roll = Math.floor(Math.random() * 20) + 1;
        const total = roll + initMod;
        state.combatState.combatants.push({
          id: newMarker.id,
          name: newMarker.name,
          color: newMarker.color,
          imgUrl: newMarker.imgUrl,
          isMarker: true,
          role: 'marker',
          level: newMarker.level || 1,
          hpCurrent: newMarker.hp,
          hpMax: newMarker.maxHp,
          tempHp: newMarker.tempHp || 0,
          ac: newMarker.ac,
          ac_bonus: newMarker.ac_bonus,
          stats: newMarker.stats,
          hasDarkness: newMarker.hasDarkness,
          darkness: newMarker.darkness,
          maxDarkness: newMarker.maxDarkness,
          dexStat: dexVal,
          initBonus: initExtra,
          initMod,
          chrStat,
          chrBonus,
          chrMod: initMod,
          roll,
          total,
          uses_death_saves: Boolean(newMarker.uses_death_saves),
          usesDeathSaves: Boolean(newMarker.uses_death_saves),
          death_saves: newMarker.death_saves || createDefaultDeathSaves(),
          deathSaves: newMarker.death_saves || createDefaultDeathSaves(),
          isDead: false,
          objectType: newMarker.objectType,
          objectConfig: newMarker.objectConfig,
          activeEffects: Array.isArray(newMarker.activeEffects) ? [...newMarker.activeEffects] : [],
          assignedAttacks: newMarker.assignedAttacks,
          inventory: newMarker.inventory || [],
          equipment: newMarker.equipment || {},
          ac_override: normalizeAcOverride(newMarker.ac_override ?? newMarker.acOverride),
          used_weapon_actions: newMarker.used_weapon_actions || [],
          item_ability_uses: newMarker.item_ability_uses || {},
          saving_throw_proficiencies: newMarker.savingThrowProficiencies || [],
          skill_proficiencies: newMarker.skillProficiencies || [],
          speed: newMarker.speed ?? 30,
          effectiveSpeed: newMarker.effectiveStats?.effectiveSpeed ?? newMarker.speed ?? 30,
          max_actions: newMarker.max_actions ?? 1,
          max_bonus_actions: newMarker.max_bonus_actions ?? 1,
          max_reactions: newMarker.max_reactions ?? 1,
          extra_attacks: newMarker.extra_attacks ?? 1,
          common_action_overrides: normalizeCommonActionOverrides(newMarker.common_action_overrides),
          reaction_preferences: newMarker.reaction_preferences || normalizeReactionPreferences(null, true),
          turnResources: createTurnResources(newMarker, newMarker.activeEffects || []),
          effectiveStats: newMarker.effectiveStats || null
        });
      }
    }

    spawner.objectConfig = config;
    emitMarkerEventScoped(io, state, 'updateMarkerData', spawner);

    if (state.combatState.active) {
      emitCombatStateScoped(io, state);
    }

    io.emit('spawnerSpawned', {
      spawnerId: spawner.id,
      spawnerName: spawner.name,
      spawnerX: spawner.x,
      spawnerY: spawner.y,
      spawnerSize: spawner.size || 50,
      spawnedMarkers: spawnedList.map(m => ({ id: m.id, name: m.name, x: m.x, y: m.y, color: m.color, size: m.size }))
    });

    const manualTag = manualTrigger ? ' (Manuel)' : '';
    io.emit('logMessage', {
      message: `🌀 [SPAWNER] "${spawner.name}" spawned ${spawnCount} "${preset.name}"!${manualTag}`,
      color: '#10b981'
    });
  }

  /**
   * Tur/Round başında 'round' zamanlamalı çağırıcı yuva nesnelerini tetikler.
   */
  async function handleRoundStartSpawners() {
    for (const [mid, m] of Object.entries(state.markers)) {
      if (m.objectType === 'spawner' && m.hp !== null && m.hp > 0 && !m.isBroken && m.objectConfig?.triggerTiming === 'round') {
        await handleSpawnerTrigger(mid);
      }
    }
  }

  // =========================================================================
  // 6. AŞAMA: TEPKİ (REACTION) SİSTEMİ — OPPORTUNITY ATTACK, SHIELD, COUNTERSPELL, HELLISH REBUKE
  // =========================================================================

  function resolveEntityPosition(targetType, targetId) {
    const desc = resolveTargetDescriptor(targetType, targetId);
    if (!desc) return null;
    if (desc.marker && desc.marker.x != null) {
      return {
        x: Number(desc.marker.x) || 0,
        y: Number(desc.marker.y) || 0,
        size: Number(desc.marker.size) || 50,
        altitude: getEntityAltitude('marker', desc.targetId)
      };
    }
    if (desc.player && desc.player.x != null) {
      return {
        x: Number(desc.player.x) || 0,
        y: Number(desc.player.y) || 0,
        size: Number(desc.player.size) || 50,
        altitude: getEntityAltitude('character', desc.targetId)
      };
    }
    return null;
  }

  function getCombatantLoSAndDistance(actorType, actorId, targetType, targetId) {
    const posA = resolveEntityPosition(actorType, actorId);
    const posB = resolveEntityPosition(targetType, targetId);
    if (!posA || !posB) {
      return { distanceCells: 1, hasLoS: true, posA, posB };
    }
    const gridSize = state.mapGridSettings?.size || 50;
    const snapToGrid = Boolean(state.mapGridSettings?.snapToGrid);
    const distanceCells = computeTokenDistanceCells(posA, posB, { gridSize, snapToGrid });

    let hasLoS = true;
    const fog = state.fogState;
    if (fog && ((Array.isArray(fog.walls) && fog.walls.length > 0) || (Array.isArray(fog.interiors) && fog.interiors.length > 0))) {
      const scaled = scaleFogGeometryToMap(fog, fog.refWidth || 2000, fog.refHeight || 1500);
      const ax = posA.x + (posA.size || 50) / 2;
      const ay = posA.y + (posA.size || 50) / 2;
      const bx = posB.x + (posB.size || 50) / 2;
      const by = posB.y + (posB.size || 50) / 2;
      hasLoS = hasLineOfSight(ax, ay, bx, by, scaled.walls, scaled.interiors, []);
    }

    return { distanceCells, hasLoS, posA, posB };
  }

  async function deductEntitySpellSlot(targetType, targetId, slotLevel = 1) {
    const desc = resolveTargetDescriptor(targetType, targetId);
    if (!desc) return false;
    const lvl = clampNumber(parseInt(slotLevel, 10) || 1, 1, 9);
    const key = String(lvl);

    const mutateSlots = (slotsObj) => {
      if (!slotsObj || typeof slotsObj !== 'object') return null;
      const copy = JSON.parse(JSON.stringify(slotsObj));
      if (copy[key] && typeof copy[key] === 'object') {
        const cur = Math.max(0, Number(copy[key].current) || 0);
        if (cur <= 0) return null;
        copy[key].current = cur - 1;
        copy[`lvl${lvl}`] = copy[key].current;
        return copy;
      }
      if (copy[`lvl${lvl}`] !== undefined) {
        const cur = Math.max(0, Number(copy[`lvl${lvl}`]) || 0);
        if (cur <= 0) return null;
        copy[`lvl${lvl}`] = cur - 1;
        copy[key] = { max: Math.max(cur, Number(copy[`max_lvl${lvl}`]) || cur), current: copy[`lvl${lvl}`] };
        return copy;
      }
      return null;
    };

    const entSlots = desc.entity?.spell_slots || desc.combatant?.spell_slots || null;
    const nextSlots = mutateSlots(entSlots);
    if (!nextSlots) return false;

    if (desc.marker) {
      desc.marker.spell_slots = nextSlots;
      emitMarkerEventScoped(io, state, 'updateMarkerData', desc.marker);
    } else if (desc.character) {
      desc.character.spell_slots = nextSlots;
      io.emit('characterUpdated', {
        id: desc.socketId,
        characterId: desc.character.id,
        updates: { spell_slots: nextSlots }
      });
      await safeUpdateBg3CharDb(desc.character.id, { spell_slots: toBg3SpellSlotsDbJson(nextSlots) });
    }
    if (desc.combatant) {
      desc.combatant.spell_slots = JSON.parse(JSON.stringify(nextSlots));
    }
    return true;
  }

  function spendEntityReaction(targetType, targetId, { isDmOverride = false } = {}) {
    const desc = resolveTargetDescriptor(targetType, targetId);
    if (!desc || !desc.combatant) return { ok: false, wasOverride: false };
    if (!desc.combatant.turnResources) {
      desc.combatant.turnResources = createTurnResources(desc.entity || desc.combatant, desc.combatant.activeEffects || []);
    }
    const rPool = desc.combatant.turnResources.reaction || { current: 1, max: 1 };
    const cur = Number(rPool.current) || 0;
    if (cur <= 0 && !isDmOverride) {
      return { ok: false, wasOverride: false };
    }
    rPool.current = Math.max(0, cur - 1);
    desc.combatant.turnResources.reaction = rPool;
    if (state.combatState.active) {
      emitCombatStateScoped(io, state);
    }
    return { ok: true, wasOverride: cur <= 0 && isDmOverride, remaining: rPool.current };
  }

  function captureEntityDamageSnapshot(targetType, targetId) {
    const desc = resolveTargetDescriptor(targetType, targetId);
    if (!desc) return null;
    const ent = desc.entity || desc.combatant || {};
    const hp = desc.isMarker
      ? (desc.marker?.hp ?? desc.combatant?.hpCurrent ?? 0)
      : (desc.character?.current_hp ?? desc.character?.hp_current ?? desc.combatant?.hpCurrent ?? 0);
    const tempHp = desc.isMarker
      ? (desc.marker?.tempHp ?? desc.combatant?.tempHp ?? 0)
      : (desc.character?.temp_hp ?? desc.character?.tempHp ?? desc.combatant?.tempHp ?? 0);
    const ds = getEntityDeathSaves(desc.targetType, desc.targetId);
    const conc = getCombatantConcentration(desc.targetType, desc.targetId);
    const effIds = getTokenActiveEffects(desc.targetType, desc.targetId).map(e => e && e.id).filter(Boolean);
    return {
      targetType: desc.targetType,
      targetId: desc.targetId,
      oldHp: Number(hp) || 0,
      oldTempHp: Number(tempHp) || 0,
      oldDeathSaves: JSON.parse(JSON.stringify(ds)),
      oldConcentration: conc ? JSON.parse(JSON.stringify(conc)) : null,
      oldEffectIds: effIds,
      maxHp: Number(ent.max_hp ?? ent.maxHp ?? desc.combatant?.hpMax ?? 10) || 10
    };
  }

  async function restoreEntityDamageSnapshot(snap, { keepEffectKeys = ['shielded'] } = {}) {
    if (!snap || !snap.targetId) return false;
    const desc = resolveTargetDescriptor(snap.targetType, snap.targetId);
    if (!desc) return false;

    setEntityHpInMemory(desc, snap.oldHp, snap.oldTempHp);
    if (snap.oldDeathSaves) {
      setEntityDeathSaves(desc.targetType, desc.targetId, snap.oldDeathSaves);
    }

    const oldIdSet = new Set(Array.isArray(snap.oldEffectIds) ? snap.oldEffectIds : []);
    const keepKeySet = new Set(keepEffectKeys);
    const curEffects = [...getTokenActiveEffects(desc.targetType, desc.targetId)];
    curEffects.forEach(eff => {
      if (!eff || !eff.id) return;
      if (!oldIdSet.has(eff.id) && !keepKeySet.has(eff.key)) {
        removeStatusEffectFromTarget(desc.targetType, desc.targetId, eff.id, { silent: true });
      }
    });

    if (snap.oldConcentration) {
      setCombatantConcentration(desc.targetType, desc.targetId, snap.oldConcentration);
    }

    if (!desc.isMarker && desc.character?.id) {
      await safeUpdateBg3CharDb(desc.character.id, {
        current_hp: snap.oldHp,
        temp_hp: snap.oldTempHp,
        death_saves: snap.oldDeathSaves
      });
    }
    return true;
  }

  async function updateEntityReactionPreferences(targetType, targetId, patch = {}) {
    const desc = resolveTargetDescriptor(targetType, targetId);
    if (!desc) return { ok: false, error: 'Target not found.' };
    const prev = desc.entity?.reaction_preferences ?? desc.entity?.reactionPreferences ?? desc.combatant?.reaction_preferences ?? {};
    const merged = normalizeReactionPreferences({ ...prev, ...(patch || {}) }, desc.isMarker);

    if (desc.marker) {
      desc.marker.reaction_preferences = merged;
      desc.marker.reactionPreferences = merged;
      emitMarkerEventScoped(io, state, 'updateMarkerData', desc.marker);
      if (supabase && desc.marker.templateId) {
        try {
          await supabase.from('bg3_npcs').update({ reaction_preferences: merged }).eq('slug', desc.marker.templateId);
        } catch (_) {}
      }
    } else if (desc.character) {
      desc.character.reaction_preferences = merged;
      desc.character.reactionPreferences = merged;
      io.emit('characterUpdated', {
        id: desc.socketId,
        characterId: desc.character.id,
        updates: { reaction_preferences: merged, reactionPreferences: merged }
      });
      await safeUpdateBg3CharDb(desc.character.id, { reaction_preferences: merged });
    }
    if (desc.combatant) {
      desc.combatant.reaction_preferences = merged;
    }
    if (state.combatState.active) {
      emitCombatStateScoped(io, state);
    }
    return { ok: true, reaction_preferences: merged };
  }

  function setCombatReactionMode(mode) {
    const nextMode = GLOBAL_REACTION_MODES.includes(mode) ? mode : 'interactive';
    state.combatState.reactionMode = nextMode;
    if (nextMode === 'off') {
      clearPendingReactions('mode_off');
    }
    const labels = {
      interactive: 'Interactive (Ask Player / Auto)',
      auto_only: 'Sadece Otomatik (Popup Disabled)',
      off: 'All Reactions Disabled'
    };
    emitCombatStateScoped(io, state);
    io.emit('logMessage', {
      message: `⚡ [DM Reaction Modu]: ${labels[nextMode] || nextMode}`,
      color: '#a855f7'
    });
    return { ok: true, reactionMode: nextMode };
  }

  async function executeOpportunityAttack({
    reactorType,
    reactorId,
    moverType,
    moverId,
    isDmOverride = false,
    fixedD20 = null,
    fixedDamage = null
  } = {}) {
    const reactorDesc = resolveTargetDescriptor(reactorType, reactorId);
    const moverDesc = resolveTargetDescriptor(moverType, moverId);
    if (!reactorDesc || !moverDesc) return { executed: false, reason: 'Entity not found' };

    const spendRes = spendEntityReaction(reactorDesc.targetType, reactorDesc.targetId, { isDmOverride });
    if (!spendRes.ok) return { executed: false, reason: 'No Reaction available' };

    const reactorEnt = reactorDesc.entity || reactorDesc.combatant || {};
    const moverEnt = moverDesc.entity || moverDesc.combatant || {};
    const reactorEffects = getTokenActiveEffects(reactorDesc.targetType, reactorDesc.targetId);
    const moverEffects = getTokenActiveEffects(moverDesc.targetType, moverDesc.targetId);

    const generated = generateWeaponCombatActions(reactorEnt, state.bg3Items || []);
    const meleeAction = generated.find(a => a && a.id === 'bg3_auto_mainhand' && a.deliveryType !== 'ranged' && a.deliveryType !== 'projectile')
      || generated.find(a => a && a.id === 'bg3_auto_unarmed')
      || generated[0]
      || {
        name: 'Melee Attack',
        attackBonusTotal: 3,
        physicalDamageType: 'slashing',
        dicePools: { phys: { dice: { d6: 1 }, bonus: 2 } }
      };

    const atkEval = evaluateAttackConditions({
      attackerEffects: reactorEffects,
      targetEffects: moverEffects,
      distanceCells: 1,
      isWeaponAttack: true
    });

    const d20 = fixedD20 != null
      ? Number(fixedD20)
      : (atkEval.netAdvantage ? rollAdvantage(1, 20) : (atkEval.netDisadvantage ? rollDisadvantage(1, 20) : rollDie(1, 20)));

    let diceBonusRoll = 0;
    reactorEffects.forEach(e => {
      if (e?.key === 'blessed' || e?.effects?.attackRollDiceBonus === '1d4') diceBonusRoll += rollDie(1, 4);
      if (e?.key === 'bane' || e?.effects?.attackRollDicePenalty === '1d4') diceBonusRoll -= rollDie(1, 4);
    });

    const atkBonus = Number(meleeAction.attackBonusTotal ?? 3) || 0;
    const modifiedRoll = d20 + atkBonus + diceBonusRoll;

    const acModEval = computeConditionACModifier(moverEnt, moverEffects);
    const baseAc = Number(moverEnt.ac ?? moverDesc.combatant?.ac ?? 10) + (Number(moverEnt.ac_bonus) || 0);
    const targetAC = Math.max(0, baseAc + (acModEval.acModifier || 0));

    const isCritFail = d20 === 1;
    const isCritical = d20 === 20 || Boolean(atkEval.autoCrit);
    const isHit = isCritical || (!isCritFail && modifiedRoll >= targetAC);

    let finalDamage = 0;
    let newHp = moverDesc.isMarker
      ? (moverDesc.marker?.hp ?? moverDesc.combatant?.hpCurrent ?? 0)
      : (moverDesc.character?.current_hp ?? moverDesc.character?.hp_current ?? moverDesc.combatant?.hpCurrent ?? 0);
    const maxHp = Number(moverEnt.max_hp ?? moverEnt.maxHp ?? moverDesc.combatant?.hpMax ?? 10) || 10;

    if (isHit) {
      const mergedDefs = mergeEntityDefensesIntoEffects(moverEnt, moverEffects);
      const dmgType = meleeAction.physicalDamageType || 'bludgeoning';
      const dmgOpts = buildDamageOptionsForType(mergedDefs, dmgType);
      const physPool = meleeAction.dicePools?.phys || { dice: {}, bonus: 1 };
      const dmgRes = fixedDamage != null
        ? { damage: Number(fixedDamage) }
        : rollChannelDamage(physPool, { ...dmgOpts, isCritical });
      let rawDmg = Number(dmgRes.damage) || 0;
      if (fixedDamage == null && atkEval.extraDamageOnHit > 0) {
        rawDmg += Number(atkEval.extraDamageOnHit) || 0;
      }
      finalDamage = Math.max(0, rawDmg);

      const oldHp = newHp;
      const oldTemp = Number(moverEnt.tempHp ?? moverEnt.temp_hp ?? 0) || 0;
      const hpOut = calculateCombatHpOutcome({
        oldHp,
        oldTempHp: oldTemp,
        maxHp,
        damageApplied: finalDamage
      });
      newHp = hpOut.newHp;
      const tempAbs = Math.max(0, oldTemp - hpOut.newTempHp);
      setEntityHpInMemory(moverDesc, hpOut.newHp, hpOut.newTempHp);
      if (!moverDesc.isMarker && moverDesc.character?.id) {
        await safeUpdateBg3CharDb(moverDesc.character.id, { current_hp: hpOut.newHp, temp_hp: hpOut.newTempHp });
      }
      checkMarkerDestructionHooks(moverDesc.targetId, 'opportunity_attack');
      checkConcentrationOnDamage(moverDesc.targetType, moverDesc.targetId, finalDamage);
      await handleEntityHpTransition(moverDesc.targetType, moverDesc.targetId, {
        oldHp,
        newHp: hpOut.newHp,
        damageApplied: finalDamage,
        tempHpAbsorbed: tempAbs,
        maxHp,
        isCritical,
        isMeleeAttack: true
      });
      io.emit('attackHitImpact', {
        targetType: moverDesc.targetType,
        targetId: moverDesc.targetId,
        damage: finalDamage,
        isCritical,
        attackType: 'physical'
      });
    } else {
      io.emit('attackMissImpact', {
        targetType: moverDesc.targetType,
        targetId: moverDesc.targetId,
        missCount: 1,
        attackType: 'physical'
      });
    }

    io.emit('statusFloatingText', {
      targetType: reactorDesc.targetType,
      targetId: reactorDesc.targetId,
      text: isHit ? `⚔️ Opportunity Attack! (${finalDamage})` : '⚔️ Opportunity Attack (ISKA)',
      color: isHit ? '#ef4444' : '#94a3b8'
    });
    io.emit('logMessage', {
      message: isHit
        ? `⚔️ [Opportunity Attack]: ${reactorDesc.name} → ${moverDesc.name} (${meleeAction.name}) — Roll: ${d20}+${atkBonus}=${modifiedRoll} vs AC ${targetAC} → ${finalDamage} Damage!${isCritical ? ' (CRIT!)' : ''}`
        : `⚔️ [Opportunity Attack]: ${reactorDesc.name} → ${moverDesc.name} (${meleeAction.name}) — Roll: ${d20}+${atkBonus}=${modifiedRoll} vs AC ${targetAC} → ISKA!`,
      color: isHit ? '#f87171' : '#94a3b8',
      fromStructured: true
    });
    emitCombatLog({
      category: 'reaction',
      summary: isHit
        ? `⚔️ Opportunity Attack: ${reactorDesc.name} → ${moverDesc.name}: ${finalDamage} Damage${isCritical ? ' (Crit!)' : ''}`
        : `⚔️ Opportunity Attack: ${reactorDesc.name} → ${moverDesc.name}: MISS`,
      badge: isCritical ? 'CRIT' : (isHit ? 'REACTION' : 'MISS'),
        badgeCode: isCritical ? 'crit' : (isHit ? 'reaction' : 'miss'),
      details: {
        actionName: `Opportunity Attack (${meleeAction.name})`,
        rollType: 'attack_roll',
        rollBreakdown: `d20(${d20}) ${atkBonus >= 0 ? '+' : ''}${atkBonus} = ${modifiedRoll} vs AC ${targetAC}`,
        totalDamage: finalDamage,
        hpChange: isHit ? `Yeni: ${newHp} HP` : null
      }
    });
    io.emit('reactionResolved', {
      reactionKey: 'opportunity_attack',
      used: true,
      reactorType: reactorDesc.targetType,
      reactorId: reactorDesc.targetId,
      reactorName: reactorDesc.name,
      targetType: moverDesc.targetType,
      targetId: moverDesc.targetId,
      hit: isHit,
      isCritical,
      damage: finalDamage,
      d20,
      modifiedRoll,
      targetAC,
      newHp
    });

    return { executed: true, hit: isHit, isCritical, damage: finalDamage, d20, modifiedRoll, targetAC, newHp };
  }

  async function executeShieldReaction({
    reactorType,
    reactorId,
    slotLevel = 1,
    attackSnapshot = null,
    isDmOverride = false
  } = {}) {
    const reactorDesc = resolveTargetDescriptor(reactorType, reactorId);
    if (!reactorDesc) return { executed: false, reason: 'Target not found' };

    const avail = getAvailableSpellSlotLevels(reactorDesc.entity?.spell_slots || reactorDesc.combatant?.spell_slots, 1);
    const chosenSlot = slotLevel && avail.includes(Number(slotLevel)) ? Number(slotLevel) : (avail[0] || 1);

    const spendRes = spendEntityReaction(reactorDesc.targetType, reactorDesc.targetId, { isDmOverride });
    if (!spendRes.ok) return { executed: false, reason: 'No Reaction available' };

    if (!isDmOverride || avail.length > 0) {
      const slotOk = await deductEntitySpellSlot(reactorDesc.targetType, reactorDesc.targetId, chosenSlot);
      if (!slotOk && !isDmOverride) {
        return { executed: false, reason: 'No eligible spell slot available' };
      }
    }

    if (attackSnapshot) {
      await restoreEntityDamageSnapshot(attackSnapshot, { keepEffectKeys: ['shielded'] });
    }

    applyStatusEffectToTarget(reactorDesc.targetType, reactorDesc.targetId, {
      id: 'bg3_status_shielded',
      key: 'shielded',
      label: 'Shield (+5 AC)',
      name: 'Shield (+5 AC)',
      icon: '🛡️',
      duration: 1,
      tickTiming: 'turn_start',
      expiresOn: 'next_turn_start',
      spellName: 'Shield',
      effects: { shielded: true, acBonus: 5, immuneMagicMissile: true, tickTiming: 'turn_start' }
    });

    io.emit('statusFloatingText', {
      targetType: reactorDesc.targetType,
      targetId: reactorDesc.targetId,
      text: '🛡️ Shield (+5 AC) → ISKA!',
      color: '#38bdf8'
    });
    io.emit('attackMissImpact', {
      targetType: reactorDesc.targetType,
      targetId: reactorDesc.targetId,
      missCount: 1,
      attackType: attackSnapshot?.attackType || 'physical'
    });
    io.emit('logMessage', {
      message: `🛡️ [Reaction — Shield]: ${reactorDesc.name} spent a Lv.${chosenSlot} slot for +5 AC, turning the attack into a MISS!`,
      color: '#38bdf8',
      fromStructured: true
    });
    emitCombatLog({
      category: 'reaction',
      summary: `🛡️ Shield: ${reactorDesc.name} (+5 AC) turned the hit into a MISS!`,
      badge: 'REACTION', badgeCode: 'reaction',
      details: {
        actionName: `Shield (Lv.${chosenSlot})`,
        rollType: 'auto',
        sideEffects: ['+5 AC bonus (until next turn)', 'Triggering attack damage negated']
      }
    });
    io.emit('reactionResolved', {
      reactionKey: 'shield',
      used: true,
      reactorType: reactorDesc.targetType,
      reactorId: reactorDesc.targetId,
      reactorName: reactorDesc.name,
      slotLevel: chosenSlot,
      convertedToMiss: true
    });

    return { executed: true, slotLevel: chosenSlot, convertedToMiss: true };
  }

  async function executeCounterspellReaction({
    reactorType,
    reactorId,
    slotLevel = 3,
    spellSnapshot = null,
    isDmOverride = false,
    fixedD20 = null,
    fixedBlessRoll = null,
    fixedBaneRoll = null
  } = {}) {
    const reactorDesc = resolveTargetDescriptor(reactorType, reactorId);
    if (!reactorDesc) return { executed: false, reason: 'Caster not found' };

    const avail = getAvailableSpellSlotLevels(reactorDesc.entity?.spell_slots || reactorDesc.combatant?.spell_slots, 3);
    const chosenSlot = slotLevel && avail.includes(Number(slotLevel)) ? Number(slotLevel) : (avail[0] || Math.max(3, Number(slotLevel) || 3));

    const spendRes = spendEntityReaction(reactorDesc.targetType, reactorDesc.targetId, { isDmOverride });
    if (!spendRes.ok) return { executed: false, reason: 'No Reaction available' };

    if (!isDmOverride || avail.length > 0) {
      const slotOk = await deductEntitySpellSlot(reactorDesc.targetType, reactorDesc.targetId, chosenSlot);
      if (!slotOk && !isDmOverride) {
        return { executed: false, reason: 'No Lv.3+ spell slot available' };
      }
    }

    const ent = reactorDesc.entity || reactorDesc.combatant || {};
    const spellAb = String(ent.spellcasting_ability || ent.spellcastingAbility || '').toLowerCase();
    const st = ent.stats || {};
    const score = spellAb && (ent[spellAb] ?? st[spellAb]) != null
      ? Number(ent[spellAb] ?? st[spellAb])
      : Math.max(Number(ent.int ?? st.int ?? 10), Number(ent.wis ?? st.wis ?? 10), Number(ent.cha ?? st.cha ?? 10));
    const mod = getAbilityModifier(score);
    const reactorEffects = getTokenActiveEffects(reactorDesc.targetType, reactorDesc.targetId);

    const outcome = resolveCounterspellOutcome({
      counterspellSlotLevel: chosenSlot,
      incomingSpellLevel: spellSnapshot?.incomingSpellLevel || 1,
      spellcastingAbilityMod: mod,
      activeConditions: reactorEffects,
      fixedD20,
      fixedBlessRoll,
      fixedBaneRoll
    });

    if (outcome.countered && spellSnapshot && Array.isArray(spellSnapshot.targetSnapshots)) {
      for (const snap of spellSnapshot.targetSnapshots) {
        await restoreEntityDamageSnapshot(snap, { keepEffectKeys: [] });
      }
      if (spellSnapshot.casterConcentrationRestored && spellSnapshot.casterType && spellSnapshot.casterId) {
        setCombatantConcentration(spellSnapshot.casterType, spellSnapshot.casterId, spellSnapshot.casterConcentrationRestored);
      }
    }

    const rollDetail = outcome.autoSuccess
      ? `Lv.${chosenSlot} >= Lv.${outcome.incomingSpellLevel} (Otomatik)`
      : `Roll: ${outcome.d20}${mod >= 0 ? `+${mod}` : mod}=${outcome.total} vs DC ${outcome.dc}`;

    io.emit('statusFloatingText', {
      targetType: spellSnapshot?.casterType || reactorDesc.targetType,
      targetId: spellSnapshot?.casterId || reactorDesc.targetId,
      text: outcome.countered ? '✨ Counterspell! Countered' : '❌ Counterspell Failed',
      color: outcome.countered ? '#a855f7' : '#94a3b8'
    });
    io.emit('logMessage', {
      message: outcome.countered
        ? `✨ [Reaction — Counterspell]: ${reactorDesc.name} COUNTERED ${spellSnapshot?.spellName || 'the spell'}! (${rollDetail})`
        : `❌ [Reaction — Counterspell]: ${reactorDesc.name} failed to counter the spell (${rollDetail}).`,
      color: outcome.countered ? '#c084fc' : '#94a3b8',
      fromStructured: true
    });
    emitCombatLog({
      category: 'reaction',
      summary: outcome.countered
        ? `✨ Counterspell: ${reactorDesc.name} COUNTERED ${spellSnapshot?.spellName || 'the spell'}!`
        : `❌ Counterspell: ${reactorDesc.name} failed to counter`,
      badge: 'REACTION', badgeCode: 'reaction',
      details: {
        actionName: `Counterspell (Lv.${chosenSlot})`,
        rollType: outcome.autoSuccess ? 'auto' : 'saving_throw',
        rollBreakdown: rollDetail
      }
    });
    io.emit('reactionResolved', {
      reactionKey: 'counterspell',
      used: true,
      reactorType: reactorDesc.targetType,
      reactorId: reactorDesc.targetId,
      reactorName: reactorDesc.name,
      slotLevel: chosenSlot,
      ...outcome
    });

    return { executed: true, ...outcome, slotLevel: chosenSlot };
  }

  async function executeHellishRebukeReaction({
    reactorType,
    reactorId,
    attackerType,
    attackerId,
    slotLevel = 1,
    isDmOverride = false,
    fixedDiceRolls = null,
    fixedSaveRoll = null
  } = {}) {
    const reactorDesc = resolveTargetDescriptor(reactorType, reactorId);
    const attackerDesc = resolveTargetDescriptor(attackerType, attackerId);
    if (!reactorDesc || !attackerDesc) return { executed: false, reason: 'Entity not found' };

    const avail = getAvailableSpellSlotLevels(reactorDesc.entity?.spell_slots || reactorDesc.combatant?.spell_slots, 1);
    const chosenSlot = slotLevel && avail.includes(Number(slotLevel)) ? Number(slotLevel) : (avail[0] || Math.max(1, Number(slotLevel) || 1));

    const spendRes = spendEntityReaction(reactorDesc.targetType, reactorDesc.targetId, { isDmOverride });
    if (!spendRes.ok) return { executed: false, reason: 'No Reaction available' };

    if (!isDmOverride || avail.length > 0) {
      const slotOk = await deductEntitySpellSlot(reactorDesc.targetType, reactorDesc.targetId, chosenSlot);
      if (!slotOk && !isDmOverride) {
        return { executed: false, reason: 'No Lv.1+ spell slot available' };
      }
    }

    const rEnt = reactorDesc.entity || reactorDesc.combatant || {};
    const spellAb = String(rEnt.spellcasting_ability || rEnt.spellcastingAbility || 'cha').toLowerCase();
    const statScore = Number(rEnt[spellAb] ?? rEnt.stats?.[spellAb] ?? rEnt.cha ?? 14);
    const spellSaveDC = rEnt.spellSaveDC || getBg3SpellSaveDC({ spellStatScore: statScore, level: rEnt.level || 1 });

    const aEnt = attackerDesc.entity || attackerDesc.combatant || {};
    const aEff = calculateEffectiveStats(aEnt, state.bg3Items);
    const dexSaveMod = Number(aEff?.effectiveSavingThrows?.DEX ?? getAbilityModifier(aEnt.dex ?? aEnt.stats?.dex ?? 10));
    const aEffects = getTokenActiveEffects(attackerDesc.targetType, attackerDesc.targetId);

    const out = resolveHellishRebukeOutcome({
      slotLevel: chosenSlot,
      spellSaveDC,
      targetDexSaveMod: dexSaveMod,
      targetEffects: aEffects,
      targetResistances: aEnt.resistances || [],
      targetVulnerabilities: aEnt.vulnerabilities || [],
      targetImmunities: aEnt.immunities || [],
      fixedDiceRolls,
      fixedSaveRoll
    });

    const oldHp = attackerDesc.isMarker
      ? (attackerDesc.marker?.hp ?? attackerDesc.combatant?.hpCurrent ?? 0)
      : (attackerDesc.character?.current_hp ?? attackerDesc.character?.hp_current ?? attackerDesc.combatant?.hpCurrent ?? 0);
    const oldTemp = Number(aEnt.tempHp ?? aEnt.temp_hp ?? 0) || 0;
    const maxHp = Number(aEnt.max_hp ?? aEnt.maxHp ?? attackerDesc.combatant?.hpMax ?? 10) || 10;

    let newHp = oldHp;
    if (out.finalDamage > 0) {
      const hpRes = calculateCombatHpOutcome({ oldHp, oldTempHp: oldTemp, maxHp, damageApplied: out.finalDamage });
      newHp = hpRes.newHp;
      const tempAbs = Math.max(0, oldTemp - hpRes.newTempHp);
      setEntityHpInMemory(attackerDesc, hpRes.newHp, hpRes.newTempHp);
      if (!attackerDesc.isMarker && attackerDesc.character?.id) {
        await safeUpdateBg3CharDb(attackerDesc.character.id, { current_hp: hpRes.newHp, temp_hp: hpRes.newTempHp });
      }
      checkMarkerDestructionHooks(attackerDesc.targetId, 'hellish_rebuke');
      checkConcentrationOnDamage(attackerDesc.targetType, attackerDesc.targetId, out.finalDamage);
      await handleEntityHpTransition(attackerDesc.targetType, attackerDesc.targetId, {
        oldHp,
        newHp: hpRes.newHp,
        damageApplied: out.finalDamage,
        tempHpAbsorbed: tempAbs,
        maxHp
      });
    }

    io.emit('statusFloatingText', {
      targetType: attackerDesc.targetType,
      targetId: attackerDesc.targetId,
      text: `🔥 Hellish Rebuke (-${out.finalDamage})`,
      color: '#f97316'
    });
    if (out.finalDamage > 0) {
      io.emit('attackHitImpact', {
        targetType: attackerDesc.targetType,
        targetId: attackerDesc.targetId,
        damage: out.finalDamage,
        attackType: 'spell',
        damageType: 'fire'
      });
    }
    io.emit('logMessage', {
      message: `🔥 [Reaction — Hellish Rebuke (Lv.${chosenSlot})]: ${reactorDesc.name} → ${attackerDesc.name}! Roll: [${out.diceRolls.join('+')}] = ${out.rawFireDamage} Fire | DEX Save ${out.saveTotal} vs DC ${out.spellSaveDC} (${out.savePassed ? 'Success ½ Damage' : 'Failed Full Damage'}) → ${out.finalDamage} Damage!`,
      color: '#fb923c',
      fromStructured: true
    });
    emitCombatLog({
      category: 'reaction',
      summary: `🔥 Hellish Rebuke: ${reactorDesc.name} → ${attackerDesc.name}: ${out.finalDamage} Fire`,
      badge: 'REACTION', badgeCode: 'reaction',
      details: {
        actionName: `Hellish Rebuke (Lv.${chosenSlot})`,
        rollType: 'saving_throw',
        rollBreakdown: `DEX Save ${out.saveTotal} vs DC ${out.spellSaveDC} (${out.savePassed ? 'Success ½ Damage' : 'Failed Tam Damage'})`,
        damageParts: [{
          label: 'Hellish Rebuke',
          formula: `[${out.diceRolls.join('+')}]`,
          raw: out.rawFireDamage,
          type: 'fire',
          multiplier: out.savePassed ? 0.5 : 1,
          final: out.finalDamage,
          modifierTag: out.savePassed ? '½ Save' : null
        }],
        totalDamage: out.finalDamage,
        hpChange: `${oldHp} → ${newHp} HP`
      }
    });
    io.emit('reactionResolved', {
      reactionKey: 'hellish_rebuke',
      used: true,
      reactorType: reactorDesc.targetType,
      reactorId: reactorDesc.targetId,
      reactorName: reactorDesc.name,
      targetType: attackerDesc.targetType,
      targetId: attackerDesc.targetId,
      newHp,
      ...out
    });

    return { executed: true, newHp, ...out };
  }

  function clearPendingReactions(reason = 'cleared') {
    for (const [, timer] of pendingReactionTimers.entries()) {
      clearTimeout(timer);
    }
    pendingReactionTimers.clear();
    reactionContextStore.clear();
    pendingReactionQueue.length = 0;
    const prev = state.combatState.pendingReaction;
    state.combatState.pendingReaction = null;
    if (prev) {
      io.emit('reactionResolved', { reactionId: prev.id, reactionKey: prev.reactionKey, used: false, decision: reason });
      emitCombatStateScoped(io, state);
    }
  }

  function activateNextPendingReaction() {
    if (state.combatState.pendingReaction || pendingReactionQueue.length === 0) return null;
    const next = pendingReactionQueue.shift();
    if (!next) return null;

    const timeoutMs = Number(next.timeoutMs) > 0 ? Number(next.timeoutMs) : REACTION_TIMEOUT_MS;
    const now = Date.now();
    const publicPayload = {
      id: next.id,
      reactionKey: next.reactionKey,
      label: next.label,
      icon: next.icon,
      reactorType: next.reactorType,
      reactorId: next.reactorId,
      reactorCharacterId: next.reactorCharacterId || (next.reactorType === 'character' ? next.reactorId : null),
      reactorPlayerName: next.reactorPlayerName || null,
      reactorName: next.reactorName,
      reactorSocketId: next.reactorSocketId || null,
      triggerTargetType: next.triggerTargetType || null,
      triggerTargetId: next.triggerTargetId || null,
      triggerTargetName: next.triggerTargetName || '',
      summary: next.summary || '',
      availableSlotLevels: Array.isArray(next.availableSlotLevels) ? next.availableSlotLevels : [],
      defaultSlotLevel: next.defaultSlotLevel ?? null,
      incomingSpellLevel: next.incomingSpellLevel ?? null,
      dc: next.dc ?? null,
      currentAC: next.currentAC ?? null,
      shieldedAC: next.shieldedAC ?? null,
      attackTotal: next.attackTotal ?? null,
      createdAt: now,
      expiresAt: now + timeoutMs,
      timeoutMs
    };

    reactionContextStore.set(next.id, next);
    state.combatState.pendingReaction = publicPayload;

    const timer = setTimeout(() => {
      pendingReactionTimers.delete(next.id);
      resolveReactionDecision(next.id, { decision: 'timeout' }).catch(() => {});
    }, timeoutMs);
    if (typeof timer.unref === 'function') timer.unref();
    pendingReactionTimers.set(next.id, timer);

    io.emit('reactionPrompt', publicPayload);
    emitCombatStateScoped(io, state);
    return publicPayload;
  }

  async function runReactionPayload(item, opts = {}) {
    if (item.reactionKey === 'opportunity_attack') {
      return executeOpportunityAttack({
        reactorType: item.reactorType,
        reactorId: item.reactorId,
        moverType: item.triggerTargetType,
        moverId: item.triggerTargetId,
        isDmOverride: Boolean(opts.byDm),
        fixedD20: opts.fixedD20
      });
    }
    if (item.reactionKey === 'shield') {
      return executeShieldReaction({
        reactorType: item.reactorType,
        reactorId: item.reactorId,
        slotLevel: opts.slotLevel || item.defaultSlotLevel || 1,
        attackSnapshot: item.attackSnapshot || null,
        isDmOverride: Boolean(opts.byDm)
      });
    }
    if (item.reactionKey === 'counterspell') {
      return executeCounterspellReaction({
        reactorType: item.reactorType,
        reactorId: item.reactorId,
        slotLevel: opts.slotLevel || item.defaultSlotLevel || 3,
        spellSnapshot: item.spellSnapshot || null,
        isDmOverride: Boolean(opts.byDm),
        fixedD20: opts.fixedD20,
        fixedBlessRoll: opts.fixedBlessRoll,
        fixedBaneRoll: opts.fixedBaneRoll
      });
    }
    if (item.reactionKey === 'hellish_rebuke') {
      return executeHellishRebukeReaction({
        reactorType: item.reactorType,
        reactorId: item.reactorId,
        attackerType: item.triggerTargetType,
        attackerId: item.triggerTargetId,
        slotLevel: opts.slotLevel || item.defaultSlotLevel || 1,
        isDmOverride: Boolean(opts.byDm),
        fixedDiceRolls: opts.fixedDiceRolls,
        fixedSaveRoll: opts.fixedSaveRoll
      });
    }
    return { executed: false };
  }

  async function enqueueOrExecuteReaction(item, { timeoutMs = REACTION_TIMEOUT_MS } = {}) {
    if (!item || !item.reactionKey) return { status: 'invalid' };
    const globalMode = state.combatState.reactionMode || 'interactive';
    const reactorDesc = resolveTargetDescriptor(item.reactorType, item.reactorId);
    if (!reactorDesc) return { status: 'missing_reactor' };

    const prefs = reactorDesc.entity?.reaction_preferences ?? reactorDesc.entity?.reactionPreferences ?? reactorDesc.combatant?.reaction_preferences;
    const effMode = resolveEffectiveReactionMode(item.reactionKey, prefs, globalMode, reactorDesc.isMarker);
    if (effMode === 'off') {
      return { status: 'off' };
    }
    if (effMode === 'auto') {
      const execRes = await runReactionPayload(item, {});
      return { status: 'auto_executed', result: execRes };
    }

    const def = REACTIONS_REGISTRY[item.reactionKey] || { label: item.reactionKey, icon: '⚡' };
    const id = `rx_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    const queueEntry = {
      id,
      label: item.label || def.label,
      icon: item.icon || def.icon,
      reactorSocketId: reactorDesc.socketId || null,
      reactorCharacterId: !reactorDesc.isMarker ? (reactorDesc.character?.id || reactorDesc.targetId) : null,
      reactorPlayerName: !reactorDesc.isMarker
        ? (reactorDesc.player?.profile?.username || reactorDesc.player?.username || reactorDesc.character?.name || reactorDesc.name || null)
        : null,
      timeoutMs,
      ...item
    };
    pendingReactionQueue.push(queueEntry);
    const active = activateNextPendingReaction();
    return { status: 'pending', reactionId: id, pendingReaction: active || state.combatState.pendingReaction };
  }

  async function resolveReactionDecision(reactionId, { decision = 'use', slotLevel = null, byDm = false, fixedD20 = null, fixedDiceRolls = null, fixedSaveRoll = null, fixedBlessRoll = null, fixedBaneRoll = null } = {}) {
    const active = state.combatState.pendingReaction;
    if (!active || (reactionId && active.id !== reactionId)) {
      return { ok: false, error: 'Active tepki penceresi not found.' };
    }

    const id = active.id;
    const timer = pendingReactionTimers.get(id);
    if (timer) {
      clearTimeout(timer);
      pendingReactionTimers.delete(id);
    }
    const item = reactionContextStore.get(id);
    reactionContextStore.delete(id);
    state.combatState.pendingReaction = null;

    let execRes = null;
    if (decision === 'use' && item) {
      execRes = await runReactionPayload(item, { slotLevel, byDm, fixedD20, fixedDiceRolls, fixedSaveRoll, fixedBlessRoll, fixedBaneRoll });
    } else {
      const reasonTxt = decision === 'timeout' ? 'Timed Out (Auto Pass)' : (decision === 'dm_skip' ? 'Skipped by DM' : 'Passed');
      io.emit('logMessage', {
        message: `⏭️ [Reaction — ${active.label}]: ${active.reactorName} — ${reasonTxt}.`,
        color: '#94a3b8'
      });
      io.emit('reactionResolved', {
        reactionId: id,
        reactionKey: active.reactionKey,
        used: false,
        decision,
        reactorType: active.reactorType,
        reactorId: active.reactorId,
        reactorName: active.reactorName
      });
    }

    if (state.combatState.active) {
      emitCombatStateScoped(io, state);
    }
    activateNextPendingReaction();
    return { ok: true, used: decision === 'use', decision, result: execRes };
  }

  async function dmForceSkipReaction(reactionId = null) {
    const targetId = reactionId || state.combatState.pendingReaction?.id || null;
    if (!targetId) return { ok: false, error: 'No active reaction to skip.' };
    return resolveReactionDecision(targetId, { decision: 'dm_skip', byDm: true });
  }

  async function processMovementOpportunityAttacks({
    moverType,
    moverId,
    startPos,
    endPos,
    forcedMovement = false,
    dmFreeMove = false,
    timeoutMs = REACTION_TIMEOUT_MS
  } = {}) {
    if (!state.combatState.active || forcedMovement || dmFreeMove) return [];
    const moverDesc = resolveTargetDescriptor(moverType, moverId);
    if (!moverDesc || !moverDesc.combatant) return [];

    const moverEffects = getTokenActiveEffects(moverDesc.targetType, moverDesc.targetId);
    const fog = state.fogState;
    const scaledFog = fog ? scaleFogGeometryToMap(fog, fog.refWidth || 2000, fog.refHeight || 1500) : { walls: [], interiors: [] };

    const candidates = findOpportunityAttackCandidates({
      moverCombatant: moverDesc.combatant,
      moverEffects,
      startPos,
      endPos,
      combatants: state.combatState.combatants || [],
      getCombatantContext: (c) => {
        const tType = c.isMarker ? 'marker' : 'character';
        const tId = c.isMarker ? c.id : (c.characterId || c.id);
        const ent = resolveLiveEntityForCombatant(c) || c;
        const pos = resolveEntityPosition(tType, tId);
        const effs = getTokenActiveEffects(tType, tId);
        const ds = getEntityDeathSaves(tType, tId);
        const hp = c.isMarker ? (ent?.hp ?? c.hpCurrent) : (ent?.current_hp ?? ent?.hp_current ?? c.hpCurrent);
        return { entity: ent, pos, activeEffects: effs, deathSaves: ds, currentHp: hp, turnResources: c.turnResources };
      },
      forcedMovement,
      dmFreeMove,
      combatActive: Boolean(state.combatState.active),
      gridSize: state.mapGridSettings?.size || 50,
      snapToGrid: Boolean(state.mapGridSettings?.snapToGrid),
      walls: scaledFog.walls || [],
      interiors: scaledFog.interiors || [],
      bg3Items: state.bg3Items || []
    });

    const results = [];
    for (const cand of candidates) {
      const enq = await enqueueOrExecuteReaction({
        reactionKey: 'opportunity_attack',
        reactorType: cand.reactorType,
        reactorId: cand.reactorId,
        reactorName: cand.reactorName,
        triggerTargetType: moverDesc.targetType,
        triggerTargetId: moverDesc.targetId,
        triggerTargetName: moverDesc.name,
        summary: `${moverDesc.name} left melee reach (${cand.reachCells} cells) — trigger Opportunity Attack?`
      }, { timeoutMs });
      results.push({ candidate: cand, ...enq });
    }
    return results;
  }

  function recordAttackSnapshot(attackerType, attackerId, targetType, targetId, meta = {}) {
    const key = `${attackerType || 'any'}:${attackerId || 'any'}->${targetType}:${targetId}`;
    recentAttackSnapshots.set(key, { ...meta, recordedAt: Date.now() });
    if (recentAttackSnapshots.size > 100) {
      const oldest = recentAttackSnapshots.keys().next().value;
      if (oldest) recentAttackSnapshots.delete(oldest);
    }
  }

  function consumeAttackSnapshot(attackerType, attackerId, targetType, targetId) {
    const key = `${attackerType || 'any'}:${attackerId || 'any'}->${targetType}:${targetId}`;
    const found = recentAttackSnapshots.get(key) || null;
    if (found) recentAttackSnapshots.delete(key);
    return found;
  }

  async function evaluateIncomingSpellCounterspell({
    casterType,
    casterId,
    incomingSpellLevel = 0,
    isSpell = false,
    spellName = 'Spell',
    allPresets = null,
    fixedD20 = null
  } = {}) {
    if (!state.combatState.active || !isSpell || Number(incomingSpellLevel) < 1) {
      return { triggered: false, countered: false, pendingCandidate: null };
    }
    const casterDesc = resolveTargetDescriptor(casterType, casterId);
    if (!casterDesc) return { triggered: false, countered: false, pendingCandidate: null };

    const casterEffects = getTokenActiveEffects(casterDesc.targetType, casterDesc.targetId);
    const presetList = Array.isArray(allPresets) ? allPresets : (state.attackPresets || []);
    const globalMode = state.combatState.reactionMode || 'interactive';
    if (globalMode === 'off') return { triggered: false, countered: false, pendingCandidate: null };

    for (const c of (state.combatState.combatants || [])) {
      if (!c) continue;
      const rType = c.isMarker ? 'marker' : 'character';
      const rId = c.isMarker ? c.id : (c.characterId || c.id);
      if (String(rId) === String(casterDesc.targetId)) continue;

      const rEnt = resolveLiveEntityForCombatant(c) || c;
      const casterEnt = casterDesc.entity || casterDesc.combatant || {};
      if (!areEntitiesHostile(rEnt, Boolean(c.isMarker), casterEnt, Boolean(casterDesc.isMarker))) continue;
      const rEffs = getTokenActiveEffects(rType, rId);
      const rDs = getEntityDeathSaves(rType, rId);
      const rHp = c.isMarker ? (rEnt?.hp ?? c.hpCurrent) : (rEnt?.current_hp ?? rEnt?.hp_current ?? c.hpCurrent);
      const { distanceCells, hasLoS } = getCombatantLoSAndDistance(rType, rId, casterDesc.targetType, casterDesc.targetId);

      const csEval = evaluateCounterspellTrigger({
        incomingSpellLevel,
        isSpell,
        casterEffects,
        reactorEntity: rEnt,
        reactorEffects: rEffs,
        reactorDeathSaves: rDs,
        reactorCurrentHp: rHp,
        reactorTurnResources: c.turnResources,
        reactorIsMarker: Boolean(c.isMarker),
        distanceCells,
        hasLineOfSight: hasLoS,
        combatActive: true,
        allPresets: presetList
      });
      if (!csEval.triggered) continue;

      const prefs = rEnt.reaction_preferences ?? rEnt.reactionPreferences ?? c.reaction_preferences;
      const effMode = resolveEffectiveReactionMode('counterspell', prefs, globalMode, Boolean(c.isMarker));
      if (effMode === 'off') continue;

      if (effMode === 'auto') {
        const res = await executeCounterspellReaction({
          reactorType: rType,
          reactorId: rId,
          slotLevel: csEval.availableSlotLevels[0] || 3,
          spellSnapshot: {
            casterType: casterDesc.targetType,
            casterId: casterDesc.targetId,
            spellName,
            incomingSpellLevel: Number(incomingSpellLevel)
          },
          fixedD20
        });
        return { triggered: true, mode: 'auto', countered: Boolean(res?.countered), reactorName: c.name, result: res, pendingCandidate: null };
      }

      if (effMode === 'ask') {
        return {
          triggered: true,
          mode: 'ask',
          countered: false,
          pendingCandidate: {
            reactionKey: 'counterspell',
            reactorType: rType,
            reactorId: rId,
            reactorName: c.name,
            triggerTargetType: casterDesc.targetType,
            triggerTargetId: casterDesc.targetId,
            triggerTargetName: casterDesc.name,
            availableSlotLevels: csEval.availableSlotLevels,
            defaultSlotLevel: csEval.availableSlotLevels[0] || 3,
            incomingSpellLevel: Number(incomingSpellLevel),
            dc: csEval.dc,
            spellName,
            summary: `${casterDesc.name} is casting Lv.${incomingSpellLevel} "${spellName}" (DC ${csEval.dc}) — cast Counterspell?`
          }
        };
      }
    }
    return { triggered: false, countered: false, pendingCandidate: null };
  }

  async function evaluatePostDamageReactions({
    attackerType,
    attackerId,
    targetType,
    targetId,
    damageApplied = 0,
    targetNewHp = 0,
    attackMeta = null,
    preSnapshot = null,
    spellCounterCandidate = null,
    allPresets = null,
    timeoutMs = REACTION_TIMEOUT_MS
  } = {}) {
    if (!state.combatState.active) return [];
    const presetList = Array.isArray(allPresets) ? allPresets : (state.attackPresets || []);
    const triggered = [];

    if (spellCounterCandidate) {
      const csEnq = await enqueueOrExecuteReaction({
        ...spellCounterCandidate,
        spellSnapshot: {
          casterType: attackerType,
          casterId: attackerId,
          spellName: spellCounterCandidate.spellName || 'Spell',
          incomingSpellLevel: spellCounterCandidate.incomingSpellLevel || 1,
          targetSnapshots: preSnapshot ? [preSnapshot] : []
        }
      }, { timeoutMs });
      triggered.push({ type: 'counterspell', ...csEnq });
    }

    const tgtDesc = resolveTargetDescriptor(targetType, targetId);
    const atkDesc = attackerId ? resolveTargetDescriptor(attackerType, attackerId) : null;
    if (!tgtDesc) return triggered;

    const tgtEnt = tgtDesc.entity || tgtDesc.combatant || {};
    const tgtEffs = getTokenActiveEffects(tgtDesc.targetType, tgtDesc.targetId);
    const tgtDs = getEntityDeathSaves(tgtDesc.targetType, tgtDesc.targetId);

    if (attackMeta && attackMeta.shieldEligible && preSnapshot) {
      const shEval = evaluateShieldReactionTrigger({
        hitRoll: attackMeta.hitRoll,
        modifiedRoll: attackMeta.modifiedRoll,
        targetAC: attackMeta.targetAC,
        isCritical: attackMeta.isCritical,
        isAutoHit: attackMeta.isAutoHit,
        defenderEntity: tgtEnt,
        defenderEffects: tgtEffs,
        defenderDeathSaves: preSnapshot.oldDeathSaves || tgtDs,
        defenderCurrentHp: preSnapshot.oldHp,
        defenderTurnResources: tgtDesc.combatant?.turnResources,
        defenderIsMarker: Boolean(tgtDesc.isMarker),
        combatActive: true,
        allPresets: presetList
      });
      if (shEval.triggered) {
        const shEnq = await enqueueOrExecuteReaction({
          reactionKey: 'shield',
          reactorType: tgtDesc.targetType,
          reactorId: tgtDesc.targetId,
          reactorName: tgtDesc.name,
          triggerTargetType: atkDesc?.targetType || attackerType || null,
          triggerTargetId: atkDesc?.targetId || attackerId || null,
          triggerTargetName: atkDesc?.name || 'Attacker',
          availableSlotLevels: shEval.availableSlotLevels,
          defaultSlotLevel: shEval.availableSlotLevels[0] || 1,
          currentAC: shEval.currentAC,
          shieldedAC: shEval.shieldedAC,
          attackTotal: shEval.attackTotal,
          attackSnapshot: { ...preSnapshot, attackType: attackMeta.attackType || 'physical' },
          summary: `${atkDesc?.name || 'Attacker'} hit (Roll: ${shEval.attackTotal} vs AC ${shEval.currentAC}) — cast Shield (+5 AC → ${shEval.shieldedAC}) to turn into a miss?`
        }, { timeoutMs });
        triggered.push({ type: 'shield', ...shEnq });
      }
    }

    if (Number(damageApplied) > 0 && Number(targetNewHp) > 0 && atkDesc && String(atkDesc.targetId) !== String(tgtDesc.targetId)) {
      const { distanceCells, hasLoS } = getCombatantLoSAndDistance(tgtDesc.targetType, tgtDesc.targetId, atkDesc.targetType, atkDesc.targetId);
      const atkEffs = getTokenActiveEffects(atkDesc.targetType, atkDesc.targetId);
      const hrEval = evaluateHellishRebukeTrigger({
        damageTaken: damageApplied,
        defenderHpAfter: targetNewHp,
        defenderEntity: tgtEnt,
        defenderEffects: tgtEffs,
        defenderDeathSaves: tgtDs,
        defenderTurnResources: tgtDesc.combatant?.turnResources,
        defenderIsMarker: Boolean(tgtDesc.isMarker),
        attackerEffects: atkEffs,
        distanceCells,
        hasLineOfSight: hasLoS,
        combatActive: true,
        allPresets: presetList
      });
      if (hrEval.triggered) {
        const hrEnq = await enqueueOrExecuteReaction({
          reactionKey: 'hellish_rebuke',
          reactorType: tgtDesc.targetType,
          reactorId: tgtDesc.targetId,
          reactorName: tgtDesc.name,
          triggerTargetType: atkDesc.targetType,
          triggerTargetId: atkDesc.targetId,
          triggerTargetName: atkDesc.name,
          availableSlotLevels: hrEval.availableSlotLevels,
          defaultSlotLevel: hrEval.availableSlotLevels[0] || 1,
          summary: `${atkDesc.name} dealt ${damageApplied} damage to you — retaliate with Hellish Rebuke (2d10+ Fire)?`
        }, { timeoutMs });
        triggered.push({ type: 'hellish_rebuke', ...hrEnq });
      }
    }

    return triggered;
  }

  return {
    emitCombatLog,
    getTokenActiveEffects,
    applyStatusEffectToTarget,
    removeStatusEffectFromTarget,
    getCombatantConcentration,
    setCombatantConcentration,
    startConcentration,
    breakConcentration,
    checkAndCleanupOrphanedConcentration,
    checkConcentrationOnDamage,
    standUpFromProne,
    getEntityDeathSaves,
    setEntityDeathSaves,
    ensureAliveStateWhenPositiveHp,
    handleEntityHpTransition,
    rollCombatantDeathSave,
    dmManageDeathState,
    applyShortRest,
    applyLongRest,
    processCombatantTurnStart,
    processCombatantTurnEnd,
    advanceCombatTurn,
    resolveLiveEntityForCombatant,
    computeShoveOutcome,
    calculateInitiativeForCombat,
    syncCombatantHp,
    checkMarkerDestructionHooks,
    handleExplosiveMarkerDeath,
    handleAuraMarkerPulse,
    handleRoundStartAuras,
    handleTerrainHazardPulse,
    handleRoundStartTerrains,
    triggerSurfaceEffectForToken,
    applyTurnStartSurfacesForEntity,
    applySurfaceElementalReactionsAtPoint,
    markTargetsTriggeredForSurface,
    handleSpawnerMarkerBreak,
    handleSpawnerTrigger,
    handleRoundStartSpawners,
    resolveTargetDescriptor,
    updateEntityReactionPreferences,
    setCombatReactionMode,
    executeOpportunityAttack,
    executeShieldReaction,
    executeCounterspellReaction,
    executeHellishRebukeReaction,
    clearPendingReactions,
    enqueueOrExecuteReaction,
    resolveReactionDecision,
    dmForceSkipReaction,
    processMovementOpportunityAttacks,
    captureEntityDamageSnapshot,
    restoreEntityDamageSnapshot,
    recordAttackSnapshot,
    consumeAttackSnapshot,
    evaluateIncomingSpellCounterspell,
    evaluatePostDamageReactions,
    deductEntitySpellSlot,
    spendEntityReaction,
    getCombatantLoSAndDistance,
    syncEntityItemPassiveConditions,
    executeTriggeredItemActions,
    executeAtomicEffectsBundle,
    applyCustomOrCanonicalStatusEffect,
    applyForcedTokenDisplacement,
    applySafeTeleport,
    grantTokenAura,
    removeGrantedAurasByConcentration,
    syncAllActiveAuraSummaries,
    getAuraDifficultTerrainForToken,
    processAurasForTokenMove,
    processTurnStartAurasForEntity,
    dmRechargeItemAbilities,
    getEntityAltitude,
    getEntityGroundElevation,
    setEntityAltitudeInMemory,
    applyFallDamageToEntity,
    resolveFallingFromFlight
  };
}

module.exports = {
  createCombatEngine
};
