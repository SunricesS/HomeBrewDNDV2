const {
  clampNumber,
  normalizeAcOverride,
  normalizeVisionRange,
  getAbilityModifier,
  getProficiencyBonus,
  getInitiativeModifier,
  getBg3InitiativeModifier,
  normalizePresetTargeting,
  normalizePresetUpcast,
  normalizeTokenSizeCells,
  normalizeSavingThrowProficiencies,
  normalizeDamageTypeList,
  normalizeSpellcastingAbility,
  normalizeUsedWeaponActions,
  normalizeBg3CharacterRecord,
  buildBg3CharacterDbPayload,
  normalizeBg3NpcRecord,
  buildBg3NpcDbPayload,
  normalizeBg3ItemRecord,
  buildBg3ItemDbPayload,
  normalizeBg3Inventory,
  normalizeBg3Equipment,
  calculateEffectiveStats,
  isUuid
} = require('../lib/game-rules');
const { normalizeDeathSaves } = require('../lib/death-saves-rest');
const { normalizeReactionPreferences } = require('../lib/reactions');
const {
  normalizeFogState,
  scaleFogGeometryToMap,
  getGroundElevationAt,
  distancePointToSegment,
  sanitizeFogStateForRole
} = require('../lib/fog-visibility');
const { buildCombatImpactBatch } = require('../lib/ui-helpers');
const {
  computeJumpDistance,
  canEntityJump,
  validateWalkMovement,
  validateJumpDestination,
  getEntityFlightCapabilities,
  isTargetWithinAoE3D,
  evaluateAltitudeChange
} = require('../lib/movement-abilities');
const {
  COMMON_ACTIONS,
  normalizeActionCost,
  normalizeCommonActionOverrides,
  getEffectiveCommonActionCost,
  computeEffectiveTurnSpeed,
  createTurnResources,
  resetTurnResources,
  applyActionSpend,
  calculateMovementCost,
  clampMovementDestination
} = require('../lib/action-economy');
const {
  normalizeSurfaceRecord,
  toTerrainMarkerRecord,
  deduplicateSurfacesById,
  computePathMovementWithSurfaces,
  getSurfacesAtPoint
} = require('../lib/surfaces');
const {
  createConditionInstance,
  resolveConditionKey
} = require('../lib/conditions');
const { rollDie, rollDisadvantage, normalizeDamageType, calculateCombatHpOutcome } = require('../lib/combat-math');
const { computeSyncedPassiveConditions, normalizeItemAbilityUses, normalizeSkillEffects } = require('../lib/item-effects');
const { isDmSocket, isValidUrl, truncateStr, normalizeSpellSlots, MAX_DRAW_HISTORY, MAX_COMBAT_LOGS } = require('./state');
const {
  normalizeDicePoolRequest,
  executeServerDiceRoll,
  formatDiceRollLogEntry
} = require('../public/js/dice-3d-engine');
const {
  emitBg3ItemsToSocket,
  broadcastBg3ItemsToClients,
  emitAttackPresetsToSocket,
  broadcastAttackPresetsToClients,
  emitTokenPresetsToSocket,
  broadcastTokenPresetsToClients,
  sanitizeMarkersMapForRole,
  sanitizeCombatStateForRole,
  emitMarkerEventScoped,
  emitCombatStateScoped,
  emitCombatStartedScoped,
  emitCharacterUpdatedScoped,
  upsertBg3ItemSafe,
  upsertAttackPresetSafe,
  grantBg3ItemToCharacter
} = require('./item-visibility');

function emitScopedEventByDmRole(io, state, eventName, buildPayload) {
  if (!io || !eventName || typeof buildPayload !== 'function') return;
  const dmPayload = buildPayload(true);
  const playerPayload = buildPayload(false);
  const rawSockets = io?.sockets?.sockets;
  if (rawSockets) {
    const list = rawSockets instanceof Map ? Array.from(rawSockets.values()) : Object.values(rawSockets);
    list.forEach(sock => {
      if (!sock || typeof sock.emit !== 'function') return;
      const isDm = isDmSocket(state, sock);
      sock.emit(eventName, isDm ? dmPayload : playerPayload);
    });
    return;
  }

  if (typeof io.to === 'function' && state?.players) {
    Object.keys(state.players).forEach(sid => {
      const p = state.players[sid];
      const target = io.to(sid);
      if (target && typeof target.emit === 'function') {
        target.emit(eventName, p?.role === 'dm' ? dmPayload : playerPayload);
      }
    });
  }
  if (typeof io.emit === 'function') {
    io.emit(eventName, playerPayload);
  }
}

function broadcastFogStateScoped(io, state, extraFlags = {}) {
  const baseFog = state.fogState || normalizeFogState({});
  emitScopedEventByDmRole(io, state, 'fogStateUpdated', (isDm) => ({
    ...sanitizeFogStateForRole(baseFog, isDm),
    ...extraFlags
  }));
}

function broadcastDoorStateScoped(io, state, doorPayload = {}) {
  emitScopedEventByDmRole(io, state, 'doorStateUpdated', (isDm) => ({
    ...doorPayload,
    isLocked: isDm ? Boolean(doorPayload.isLocked) : false
  }));
}

/**
 * Oturum, bağlantı ve oyun modu socket olaylarını bağlar.
 */
function registerSessionHandlers({ socket, io, supabase, state }) {
  socket.on('setGameMode', (mode) => {
    if (!isDmSocket(state, socket)) return;
    if (mode !== 'gunes' && mode !== 'kenan') return;
    state.currentGameMode = mode;
    io.emit('gameModeUpdated', state.currentGameMode);
    console.log('Oyun modu güncellendi:', state.currentGameMode);
  });

  socket.on('playerJoin', async (data) => {
    if (!data || typeof data !== 'object') return;

    let existingPlayerId = null;
    if (data.sessionId) {
      existingPlayerId = Object.keys(state.players).find(k => state.players[k].sessionId === data.sessionId);
    } else {
      existingPlayerId = Object.keys(state.players).find(k => {
        if (data.character && state.players[k].character) return state.players[k].character.id === data.character.id;
        if (data.role === 'dm' && state.players[k].role === 'dm') return true;
        return false;
      });
    }

    let startX = 50;
    let startY = 50;
    let color = data.role === 'dm' ? '#8e44ad' : '#3498db';
    let imgUrl = null;
    let cacheMatch = null;

    if (existingPlayerId && state.players[existingPlayerId]) {
      startX = state.players[existingPlayerId].x;
      startY = state.players[existingPlayerId].y;
      color = state.players[existingPlayerId].color;
      imgUrl = state.players[existingPlayerId].imgUrl;
      cacheMatch = { ...state.players[existingPlayerId] };

      delete state.players[existingPlayerId];
      socket.broadcast.emit('playerDisconnected', existingPlayerId);
    } else {
      if (data.sessionId && state.sessionCache[data.sessionId]) {
        cacheMatch = state.sessionCache[data.sessionId];
      } else {
        cacheMatch = Object.values(state.sessionCache).find(c => {
          if (data.character && c.character) return c.character.id === data.character.id;
          if (data.role === 'dm' && c.role === 'dm') return true;
          return false;
        });
      }

      if (cacheMatch) {
        startX = cacheMatch.x;
        startY = cacheMatch.y;
        if (cacheMatch.color) color = cacheMatch.color;
        if (cacheMatch.imgUrl) imgUrl = cacheMatch.imgUrl;
      }
    }

    let charObj = data.character ? normalizeBg3CharacterRecord(data.character, state.bg3Items) : null;
    if (charObj && charObj.id) {
      let restoredAssigned = null;
      if (Array.isArray(charObj.assignedAttacks) && charObj.assignedAttacks.length > 0) {
        restoredAssigned = charObj.assignedAttacks;
      } else if (charObj.stats && Array.isArray(charObj.stats.assignedAttacks) && charObj.stats.assignedAttacks.length > 0) {
        restoredAssigned = charObj.stats.assignedAttacks;
      } else if (cacheMatch && cacheMatch.character && Array.isArray(cacheMatch.character.assignedAttacks) && cacheMatch.character.assignedAttacks.length > 0) {
        restoredAssigned = cacheMatch.character.assignedAttacks;
      } else if (cacheMatch && cacheMatch.character?.stats && Array.isArray(cacheMatch.character.stats.assignedAttacks) && cacheMatch.character.stats.assignedAttacks.length > 0) {
        restoredAssigned = cacheMatch.character.stats.assignedAttacks;
      }

      if (supabase) {
        try {
          const { data: dbChar } = await supabase
            .from('bg3_characters')
            .select('*')
            .eq('id', charObj.id)
            .single();
          if (dbChar) {
            charObj = normalizeBg3CharacterRecord(dbChar, state.bg3Items);
            if (!restoredAssigned || restoredAssigned.length === 0) {
              restoredAssigned = charObj.assignedAttacks;
            }
          }
        } catch (_) {}
      }

      if (restoredAssigned && restoredAssigned.length > 0) {
        charObj.assignedAttacks = restoredAssigned;
        charObj.presets = restoredAssigned;
        if (!charObj.stats) charObj.stats = {};
        charObj.stats.assignedAttacks = restoredAssigned;
      }
    }

    const playerSize = (cacheMatch && cacheMatch.size) || (charObj && charObj.size) || 50;
    let restoredEffects = Array.isArray(cacheMatch?.activeEffects)
      ? JSON.parse(JSON.stringify(cacheMatch.activeEffects))
      : (Array.isArray(charObj?.activeEffects) ? JSON.parse(JSON.stringify(charObj.activeEffects)) : []);
    if (charObj) {
      const passiveSync = computeSyncedPassiveConditions(charObj, restoredEffects, state.bg3Items || []);
      restoredEffects = passiveSync.nextActiveEffects;
      charObj.activeEffects = restoredEffects;
      charObj.vision_range = normalizeVisionRange(charObj.vision_range ?? charObj.stats?.visionRange, 6);
    }

    const restoredConc = charObj?.concentration || null;
    const restoredDs = charObj?.death_saves || charObj?.deathSaves || null;
    state.players[socket.id] = {
      id: socket.id,
      sessionId: data.sessionId || socket.id,
      x: startX,
      y: startY,
      committedX: startX,
      committedY: startY,
      role: data.role === 'dm' ? 'dm' : 'player',
      profile: data.profile,
      character: charObj,
      activeEffects: restoredEffects,
      concentration: restoredConc,
      death_saves: restoredDs,
      deathSaves: restoredDs,
      isDead: restoredDs?.status === 'dead',
      color: color,
      imgUrl: imgUrl,
      size: playerSize
    };

    let combatantRelinked = false;
    if (state.combatState.active && Array.isArray(state.combatState.combatants)) {
      const matchCombatant = state.combatState.combatants.find(c =>
        (existingPlayerId && c.id === existingPlayerId) ||
        (charObj?.id && c.characterId === charObj.id) ||
        (state.players[socket.id].sessionId && c.sessionId === state.players[socket.id].sessionId)
      );
      if (matchCombatant) {
        matchCombatant.id = socket.id;
        matchCombatant.sessionId = state.players[socket.id].sessionId;
        matchCombatant.disconnected = false;
        if (restoredEffects.length > 0) {
          matchCombatant.activeEffects = restoredEffects;
        } else if (Array.isArray(matchCombatant.activeEffects) && matchCombatant.activeEffects.length > 0) {
          state.players[socket.id].activeEffects = JSON.parse(JSON.stringify(matchCombatant.activeEffects));
          if (charObj) charObj.activeEffects = state.players[socket.id].activeEffects;
        }
        if (matchCombatant.concentration && !state.players[socket.id].concentration) {
          state.players[socket.id].concentration = JSON.parse(JSON.stringify(matchCombatant.concentration));
          if (charObj) charObj.concentration = state.players[socket.id].concentration;
        } else if (state.players[socket.id].concentration && !matchCombatant.concentration) {
          matchCombatant.concentration = JSON.parse(JSON.stringify(state.players[socket.id].concentration));
        }
        combatantRelinked = true;
      }
    }

    socket.emit('currentPlayers', state.players);
    socket.broadcast.emit('newPlayer', state.players[socket.id]);
    emitBg3ItemsToSocket(state, socket);
    emitAttackPresetsToSocket(state, socket);
    emitTokenPresetsToSocket(state, socket);

    if (state.players[socket.id].activeEffects && state.players[socket.id].activeEffects.length > 0) {
      io.emit('tokenEffectsUpdated', {
        id: socket.id,
        characterId: charObj?.id || null,
        activeEffects: state.players[socket.id].activeEffects
      });
    }

    if (charObj && charObj.assignedAttacks && charObj.assignedAttacks.length > 0) {
      socket.emit('characterUpdated', { id: socket.id, updates: { assignedAttacks: charObj.assignedAttacks } });
    }

    const joinedIsDm = isDmSocket(state, socket);
    socket.emit('currentMarkers', sanitizeMarkersMapForRole(state.markers, joinedIsDm));
    socket.emit('drawHistory', state.drawHistory);

    if (state.mapBgUrl) {
      socket.emit('updateBg', state.mapBgUrl);
    }

    socket.emit('mapGridUpdated', state.mapGridSettings);
    socket.emit('fogStateUpdated', sanitizeFogStateForRole(state.fogState || normalizeFogState({}), joinedIsDm));
    socket.emit('savedMapsUpdated', state.savedMaps || []);
    socket.emit('combatLogHistory', Array.isArray(state.combatLogs) ? state.combatLogs : []);

    if (combatantRelinked) {
      emitCombatStateScoped(io, state);
    } else {
      emitCombatStateScoped(io, state, socket);
    }
  });

  socket.on('disconnect', () => {
    console.log('Oyuncu ayrıldı: ' + socket.id);
    if (state.players[socket.id]) {
      const p = state.players[socket.id];
      state.sessionCache[p.sessionId] = {
        x: p.x,
        y: p.y,
        size: p.size || 50,
        color: p.color,
        imgUrl: p.imgUrl,
        role: p.role,
        character: p.character,
        activeEffects: Array.isArray(p.activeEffects) ? JSON.parse(JSON.stringify(p.activeEffects)) : [],
        cachedAt: Date.now()
      };

      delete state.players[socket.id];
      io.emit('playerDisconnected', socket.id);

      if (state.combatState.active) {
        let updated = false;
        state.combatState.combatants.forEach(c => {
          if (c.id === socket.id || (p.character?.id && c.characterId === p.character.id)) {
            c.disconnected = true;
            updated = true;
          }
        });
        if (updated) {
          emitCombatStateScoped(io, state);
        }
      }
    }
  });
}

/**
 * Marker, oyuncu tokenı ve karakter güncelleme socket olaylarını bağlar.
 */
function registerMarkerAndTokenHandlers({ socket, io, supabase, state, combatEngine, persistence }) {
  const {
    getTokenActiveEffects,
    applyStatusEffectToTarget,
    syncCombatantHp,
    checkMarkerDestructionHooks,
    handleExplosiveMarkerDeath,
    handleSpawnerMarkerBreak,
    checkConcentrationOnDamage,
    ensureAliveStateWhenPositiveHp,
    handleEntityHpTransition,
    processMovementOpportunityAttacks,
    syncEntityItemPassiveConditions,
    syncAllActiveAuraSummaries,
    getAuraDifficultTerrainForToken,
    processAurasForTokenMove,
    getEntityAltitude,
    setEntityAltitudeInMemory,
    triggerSurfaceEffectForToken
  } = combatEngine;

  socket.on('createMarker', (markerData) => {
    if (!isDmSocket(state, socket)) return;
    if (!markerData || typeof markerData !== 'object') return;

    const markerId = 'marker_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
    const sizeInfo = normalizeTokenSizeCells(markerData.token_size ?? markerData.size ?? 50, 50);
    const rawStats = markerData.stats || {};
    const chaVal = clampNumber(rawStats.cha ?? rawStats.chr ?? markerData.cha ?? 10, 1, 30);
    const chaBonusVal = clampNumber(rawStats.cha_bonus ?? rawStats.chr_bonus ?? 0, -20, 30);
    const normalizedStats = {
      str: clampNumber(rawStats.str ?? markerData.str ?? 10, 1, 30),
      str_bonus: clampNumber(rawStats.str_bonus ?? 0, -20, 30),
      dex: clampNumber(rawStats.dex ?? markerData.dex ?? 10, 1, 30),
      dex_bonus: clampNumber(rawStats.dex_bonus ?? 0, -20, 30),
      con: clampNumber(rawStats.con ?? markerData.con ?? 10, 1, 30),
      con_bonus: clampNumber(rawStats.con_bonus ?? 0, -20, 30),
      int: clampNumber(rawStats.int ?? markerData.int ?? 10, 1, 30),
      int_bonus: clampNumber(rawStats.int_bonus ?? 0, -20, 30),
      wis: clampNumber(rawStats.wis ?? markerData.wis ?? 10, 1, 30),
      wis_bonus: clampNumber(rawStats.wis_bonus ?? 0, -20, 30),
      cha: chaVal,
      chr: chaVal,
      cha_bonus: chaBonusVal,
      chr_bonus: chaBonusVal
    };

    const initialHp = markerData.hp != null ? clampNumber(markerData.hp, 0, 99999) : null;
    const usesDeathSaves = Boolean(markerData.uses_death_saves ?? markerData.usesDeathSaves);
    const markerDeathSaves = normalizeDeathSaves(markerData.death_saves ?? markerData.deathSaves, initialHp, usesDeathSaves);
    const markerReactionPrefs = normalizeReactionPreferences(markerData.reaction_preferences ?? markerData.reactionPreferences, true);

    const newMarker = {
      id: markerId,
      templateId: markerData.templateId || markerData.template_id || null,
      isTemplate: false,
      x: clampNumber(markerData.x, 0, 10000),
      y: clampNumber(markerData.y, 0, 10000),
      committedX: clampNumber(markerData.x, 0, 10000),
      committedY: clampNumber(markerData.y, 0, 10000),
      name: truncateStr(markerData.name || 'X', 60),
      color: truncateStr(markerData.color || '#f1c40f', 9),
      imgUrl: (isValidUrl(markerData.imgUrl) || String(markerData.imgUrl || '').startsWith('/')) ? markerData.imgUrl : null,
      race: truncateStr(markerData.race || 'Humanoid', 50),
      className: truncateStr(markerData.className || markerData.class_name || 'Monster', 50),
      level: clampNumber(parseInt(markerData.level, 10) || 1, 1, 30),
      challengeRating: truncateStr(String(markerData.challengeRating ?? markerData.challenge_rating ?? '1'), 12),
      hp: initialHp,
      maxHp: markerData.maxHp != null ? clampNumber(markerData.maxHp, 0, 99999) : null,
      tempHp: markerData.tempHp != null ? clampNumber(markerData.tempHp, 0, 99999) : 0,
      ac: markerData.ac != null ? clampNumber(markerData.ac, 0, 50) : 10,
      ac_bonus: markerData.acBonus != null ? clampNumber(markerData.acBonus, -20, 50) : 0,
      speed: clampNumber(parseInt(markerData.speed, 10) || 30, 0, 300),
      can_fly: Boolean(markerData.can_fly ?? markerData.canFly),
      canFly: Boolean(markerData.can_fly ?? markerData.canFly),
      fly_speed: (() => { const n = parseInt(markerData.fly_speed ?? markerData.flySpeed, 10); return Number.isFinite(n) ? clampNumber(n, 0, 300) : 0; })(),
      flySpeed: (() => { const n = parseInt(markerData.fly_speed ?? markerData.flySpeed, 10); return Number.isFinite(n) ? clampNumber(n, 0, 300) : 0; })(),
      can_hover: Boolean(markerData.can_hover ?? markerData.canHover),
      canHover: Boolean(markerData.can_hover ?? markerData.canHover),
      altitude: Math.max(0, clampNumber(parseInt(markerData.altitude, 10) || 0, 0, 300)),
      initiativeBonus: clampNumber(parseInt(markerData.initiativeBonus ?? markerData.initiative_bonus, 10) || 0, -20, 50),
      stats: normalizedStats,
      savingThrowProficiencies: normalizeSavingThrowProficiencies(markerData.savingThrowProficiencies ?? markerData.saving_throw_proficiencies ?? []),
      resistances: normalizeDamageTypeList(markerData.resistances ?? []),
      vulnerabilities: normalizeDamageTypeList(markerData.vulnerabilities ?? []),
      immunities: normalizeDamageTypeList(markerData.immunities ?? []),
      spellcastingAbility: normalizeSpellcastingAbility(markerData.spellcastingAbility ?? markerData.spellcasting_ability),
      spell_slots: markerData.spell_slots ? normalizeSpellSlots(markerData.spell_slots) : normalizeSpellSlots({}),
      dmNotes: truncateStr(String(markerData.dmNotes ?? markerData.dm_notes ?? ''), 1500),
      inventory: normalizeBg3Inventory(markerData.inventory),
      equipment: normalizeBg3Equipment(markerData.equipment),
      ac_override: normalizeAcOverride(markerData.ac_override ?? markerData.acOverride),
      used_weapon_actions: normalizeUsedWeaponActions(markerData.used_weapon_actions ?? markerData.usedWeaponActions),
      item_ability_uses: normalizeItemAbilityUses(markerData.item_ability_uses ?? markerData.itemAbilityUses),
      uses_death_saves: usesDeathSaves,
      usesDeathSaves,
      death_saves: markerDeathSaves,
      deathSaves: markerDeathSaves,
      reaction_preferences: markerReactionPrefs,
      reactionPreferences: markerReactionPrefs,
      activeEffects: Array.isArray(markerData.activeEffects) ? markerData.activeEffects : [],
      token_size: sizeInfo.cells,
      size: sizeInfo.pixels,
      visionRange: normalizeVisionRange(markerData.visionRange ?? markerData.vision_range, 6),
      hasDarkness: Boolean(markerData.hasDarkness),
      darkness: markerData.darkness != null ? clampNumber(markerData.darkness, 0, 99999) : 0,
      maxDarkness: markerData.maxDarkness != null ? clampNumber(markerData.maxDarkness, 1, 99999) : 100,
      isMarker: true,
      isAlly: Boolean(markerData.isAlly || markerData.ally || markerData.isFriendly),
      faction: markerData.faction ? truncateStr(String(markerData.faction), 24) : null,
      assignedAttacks: Array.isArray(markerData.assignedAttacks) ? markerData.assignedAttacks : [],
      skillProficiencies: Array.isArray(markerData.skillProficiencies ?? markerData.skill_proficiencies)
        ? (markerData.skillProficiencies ?? markerData.skill_proficiencies)
        : [],
      max_actions: (() => { const n = parseInt(markerData.max_actions ?? markerData.maxActions, 10); return Number.isFinite(n) ? clampNumber(n, 0, 10) : 1; })(),
      max_bonus_actions: (() => { const n = parseInt(markerData.max_bonus_actions ?? markerData.maxBonusActions, 10); return Number.isFinite(n) ? clampNumber(n, 0, 10) : 1; })(),
      max_reactions: (() => { const n = parseInt(markerData.max_reactions ?? markerData.maxReactions, 10); return Number.isFinite(n) ? clampNumber(n, 0, 10) : 1; })(),
      extra_attacks: (() => { const n = parseInt(markerData.extra_attacks ?? markerData.extraAttacks, 10); return Number.isFinite(n) ? clampNumber(n, 1, 10) : 1; })(),
      common_action_overrides: normalizeCommonActionOverrides(markerData.common_action_overrides ?? markerData.commonActionOverrides),
      objectType: (markerData.objectType === 'explosive' || markerData.objectType === 'aura' || markerData.objectType === 'spawner' || markerData.objectType === 'terrain') ? markerData.objectType : 'creature',
      objectConfig: (markerData.objectType === 'explosive' || markerData.objectType === 'aura' || markerData.objectType === 'spawner' || markerData.objectType === 'terrain') && markerData.objectConfig && typeof markerData.objectConfig === 'object' ? {
        radius: clampNumber(markerData.objectConfig.radius || (markerData.objectType === 'explosive' ? 120 : (markerData.objectType === 'spawner' ? 80 : 150)), 20, 2000),
        damage: clampNumber(markerData.objectConfig.damage || 0, 0, 99999),
        damageType: truncateStr(markerData.objectConfig.damageType || (markerData.objectType === 'explosive' ? 'fire' : (markerData.objectType === 'terrain' ? (markerData.objectConfig.damageType || 'fire') : 'necrotic')), 20),
        statusEffects: Array.isArray(markerData.objectConfig.statusEffects) ? markerData.objectConfig.statusEffects : [],
        targetFilter: markerData.objectConfig.targetFilter || 'all',
        destroyOnExplode: markerData.objectConfig.destroyOnExplode !== false,
        destroyOnBreak: markerData.objectConfig.destroyOnBreak !== false,
        triggerTiming: markerData.objectConfig.triggerTiming || 'turn',
        spawnPresetId: truncateStr(markerData.objectConfig.spawnPresetId || '', 100),
        spawnCount: clampNumber(parseInt(markerData.objectConfig.spawnCount) || 1, 1, 10),
        spawnRadius: clampNumber(parseInt(markerData.objectConfig.spawnRadius) || 80, 20, 1000),
        totalSpawnedSoFar: clampNumber(parseInt(markerData.objectConfig.totalSpawnedSoFar) || 0, 0, 9999),
        points: Array.isArray(markerData.objectConfig.points) ? markerData.objectConfig.points : [],
        duration: clampNumber(parseInt(markerData.objectConfig.duration ?? markerData.objectConfig.durationRounds) ?? 5, 0, 999),
        remainingDuration: clampNumber(parseInt(markerData.objectConfig.remainingDuration ?? markerData.objectConfig.remainingRounds ?? markerData.objectConfig.duration) ?? 5, 0, 999),
        theme: truncateStr(markerData.objectConfig.theme || 'fire', 20),
        surfaceType: markerData.objectConfig.surfaceType ? truncateStr(markerData.objectConfig.surfaceType, 30) : undefined,
        shape: markerData.objectConfig.shape || undefined,
        radiusPx: markerData.objectConfig.radiusPx ? Number(markerData.objectConfig.radiusPx) : undefined,
        cx: Number.isFinite(Number(markerData.objectConfig.cx)) ? Number(markerData.objectConfig.cx) : undefined,
        cy: Number.isFinite(Number(markerData.objectConfig.cy)) ? Number(markerData.objectConfig.cy) : undefined,
        elevationFt: Number.isFinite(Number(markerData.objectConfig.elevationFt)) ? Number(markerData.objectConfig.elevationFt) : undefined,
        damageExpr: markerData.objectConfig.damageExpr !== undefined ? String(markerData.objectConfig.damageExpr) : undefined,
        perCellDamageExpr: markerData.objectConfig.perCellDamageExpr !== undefined ? String(markerData.objectConfig.perCellDamageExpr) : undefined,
        triggerMode: markerData.objectConfig.triggerMode || undefined,
        difficultTerrain: markerData.objectConfig.difficultTerrain !== undefined ? Boolean(markerData.objectConfig.difficultTerrain) : undefined,
        saveAbility: markerData.objectConfig.saveAbility || undefined,
        saveDc: Number.isFinite(Number(markerData.objectConfig.saveDc)) ? Number(markerData.objectConfig.saveDc) : undefined,
        appliedCondition: markerData.objectConfig.appliedCondition !== undefined ? String(markerData.objectConfig.appliedCondition) : undefined,
        appliedConditionName: markerData.objectConfig.appliedConditionName || undefined,
        appliedConditionDuration: Number.isFinite(Number(markerData.objectConfig.appliedConditionDuration)) ? Number(markerData.objectConfig.appliedConditionDuration) : undefined,
        durationRounds: Number.isFinite(Number(markerData.objectConfig.durationRounds)) ? Number(markerData.objectConfig.durationRounds) : undefined,
        remainingRounds: Number.isFinite(Number(markerData.objectConfig.remainingRounds)) ? Number(markerData.objectConfig.remainingRounds) : undefined,
        strokeColor: markerData.objectConfig.strokeColor || undefined,
        patternId: markerData.objectConfig.patternId || undefined,
        description: markerData.objectConfig.description ? truncateStr(markerData.objectConfig.description, 400) : undefined
      } : null,
      hasExploded: false,
      isBroken: false
    };
    const markerEff = calculateEffectiveStats(newMarker, state.bg3Items);
    newMarker.effectiveStats = markerEff;
    newMarker.acBreakdown = markerEff.acBreakdown;
    newMarker.equippedWeapons = markerEff.equippedWeapons;
    if (newMarker.ac_override !== null || markerEff.hasEquippedArmorOrShieldOrItem) {
      newMarker.ac = markerEff.effectiveBaseAC;
    }
    state.markers[markerId] = newMarker;
    syncEntityItemPassiveConditions('marker', markerId);
    syncAllActiveAuraSummaries();
    emitMarkerEventScoped(io, state, 'newMarker', newMarker);

    if (state.combatState.active) {
      const initMod = getBg3InitiativeModifier({ dex: normalizedStats.dex, initiativeBonus: newMarker.initiativeBonus });
      const roll = Math.floor(Math.random() * 20) + 1;
      const total = roll + initMod;
      state.combatState.combatants.push({
        id: newMarker.id,
        name: newMarker.name || 'NPC',
        color: newMarker.color || '#e74c3c',
        imgUrl: newMarker.imgUrl || null,
        isMarker: true,
        role: 'marker',
        level: newMarker.level,
        hpCurrent: newMarker.hp,
        hpMax: newMarker.maxHp,
        tempHp: newMarker.tempHp,
        ac: newMarker.ac != null ? newMarker.ac : 10,
        ac_bonus: newMarker.ac_bonus != null ? newMarker.ac_bonus : 0,
        stats: newMarker.stats || null,
        inventory: newMarker.inventory || [],
        equipment: newMarker.equipment || {},
        ac_override: normalizeAcOverride(newMarker.ac_override ?? newMarker.acOverride),
        used_weapon_actions: newMarker.used_weapon_actions || [],
        item_ability_uses: newMarker.item_ability_uses || {},
        uses_death_saves: newMarker.uses_death_saves,
        usesDeathSaves: newMarker.uses_death_saves,
        death_saves: newMarker.death_saves,
        deathSaves: newMarker.death_saves,
        reaction_preferences: newMarker.reaction_preferences,
        saving_throw_proficiencies: newMarker.savingThrowProficiencies || [],
        skill_proficiencies: newMarker.skillProficiencies || [],
        speed: newMarker.speed ?? 30,
        effectiveSpeed: newMarker.effectiveStats?.effectiveSpeed ?? newMarker.speed ?? 30,
        max_actions: newMarker.max_actions ?? 1,
        max_bonus_actions: newMarker.max_bonus_actions ?? 1,
        max_reactions: newMarker.max_reactions ?? 1,
        extra_attacks: newMarker.extra_attacks ?? 1,
        common_action_overrides: normalizeCommonActionOverrides(newMarker.common_action_overrides),
        turnResources: createTurnResources(newMarker, newMarker.activeEffects || []),
        effectiveStats: newMarker.effectiveStats || null,
        hasDarkness: newMarker.hasDarkness,
        darkness: newMarker.darkness,
        maxDarkness: newMarker.maxDarkness,
        dexStat: normalizedStats.dex,
        initBonus: newMarker.initiativeBonus,
        initMod,
        chrStat: normalizedStats.cha,
        chrBonus: normalizedStats.cha_bonus,
        chrMod: initMod,
        roll,
        total,
        isDead: newMarker.death_saves?.status === 'dead',
        objectType: newMarker.objectType,
        objectConfig: newMarker.objectConfig,
        hasExploded: newMarker.hasExploded,
        activeEffects: newMarker.activeEffects || [],
        assignedAttacks: newMarker.assignedAttacks || []
      });
      emitCombatStateScoped(io, state);
    }
  });

  socket.on('deleteMarker', (markerId) => {
    if (!isDmSocket(state, socket)) return;
    if (typeof markerId !== 'string') return;

    if (state.markers[markerId]) {
      delete state.markers[markerId];
    }
    io.emit('removeMarker', markerId);

    if (state.combatState.active) {
      state.combatState.combatants = state.combatState.combatants.filter(c => c.id !== markerId);
      if (state.combatState.currentTurnIndex >= state.combatState.combatants.length) {
        state.combatState.currentTurnIndex = Math.max(0, state.combatState.combatants.length - 1);
      }
      emitCombatStateScoped(io, state);
    }
  });

  socket.on('removePlayerToken', (targetPlayerId) => {
    if (!isDmSocket(state, socket)) return;
    if (typeof targetPlayerId !== 'string') return;

    if (state.players[targetPlayerId]) {
      delete state.players[targetPlayerId];
    }
    io.emit('playerDisconnected', targetPlayerId);

    if (state.combatState.active) {
      state.combatState.combatants = state.combatState.combatants.filter(c => c.id !== targetPlayerId);
      if (state.combatState.currentTurnIndex >= state.combatState.combatants.length) {
        state.combatState.currentTurnIndex = Math.max(0, state.combatState.combatants.length - 1);
      }
      emitCombatStateScoped(io, state);
    }
  });

  socket.on('editMarker', (data) => {
    if (!isDmSocket(state, socket)) return;
    if (!data || typeof data !== 'object' || !state.markers[data.id]) return;

    const m = state.markers[data.id];

    if (data.name !== undefined) m.name = truncateStr(data.name || 'X', 60);
    if (data.color !== undefined) m.color = truncateStr(data.color || '#f1c40f', 9);
    if (data.imgUrl !== undefined) m.imgUrl = (isValidUrl(data.imgUrl) || String(data.imgUrl || '').startsWith('/')) ? data.imgUrl : null;
    if (data.race !== undefined) m.race = truncateStr(data.race || 'Humanoid', 50);
    if (data.className !== undefined || data.class_name !== undefined) {
      m.className = truncateStr(data.className ?? data.class_name ?? 'Monster', 50);
    }
    if (data.level !== undefined) m.level = clampNumber(parseInt(data.level, 10) || 1, 1, 30);
    if (data.challengeRating !== undefined || data.challenge_rating !== undefined) {
      m.challengeRating = truncateStr(String(data.challengeRating ?? data.challenge_rating ?? '1'), 12);
    }
    if (data.hp !== undefined) m.hp = data.hp != null ? clampNumber(data.hp, 0, 99999) : null;
    if (data.maxHp !== undefined) m.maxHp = data.maxHp != null ? clampNumber(data.maxHp, 0, 99999) : null;
    if (data.tempHp !== undefined || data.temp_hp !== undefined) {
      m.tempHp = clampNumber(parseInt(data.tempHp ?? data.temp_hp, 10) || 0, 0, 99999);
    }
    if (data.size !== undefined || data.token_size !== undefined) {
      const sz = normalizeTokenSizeCells(data.token_size ?? data.size ?? 50, 50);
      m.token_size = sz.cells;
      m.size = sz.pixels;
    }
    if (data.visionRange !== undefined || data.vision_range !== undefined) {
      m.visionRange = normalizeVisionRange(data.visionRange ?? data.vision_range, 6);
    }
    if (data.ac !== undefined) m.ac = clampNumber(data.ac, 0, 50);
    if (data.ac_bonus !== undefined || data.acBonus !== undefined) {
      m.ac_bonus = clampNumber(data.ac_bonus ?? data.acBonus, -20, 50);
    }
    if (data.speed !== undefined) m.speed = clampNumber(parseInt(data.speed, 10) || 30, 0, 300);
    if (data.can_fly !== undefined || data.canFly !== undefined) {
      m.can_fly = Boolean(data.can_fly ?? data.canFly);
      m.canFly = m.can_fly;
    }
    if (data.fly_speed !== undefined || data.flySpeed !== undefined) {
      const fs = parseInt(data.fly_speed ?? data.flySpeed, 10);
      m.fly_speed = Number.isFinite(fs) ? clampNumber(fs, 0, 300) : 0;
      m.flySpeed = m.fly_speed;
    }
    if (data.can_hover !== undefined || data.canHover !== undefined) {
      m.can_hover = Boolean(data.can_hover ?? data.canHover);
      m.canHover = m.can_hover;
    }
    if (data.altitude !== undefined) {
      m.altitude = Math.max(0, clampNumber(parseInt(data.altitude, 10) || 0, 0, 300));
    }
    if (data.initiativeBonus !== undefined || data.initiative_bonus !== undefined) {
      m.initiativeBonus = clampNumber(parseInt(data.initiativeBonus ?? data.initiative_bonus, 10) || 0, -20, 50);
    }
    if (data.savingThrowProficiencies !== undefined || data.saving_throw_proficiencies !== undefined) {
      m.savingThrowProficiencies = normalizeSavingThrowProficiencies(data.savingThrowProficiencies ?? data.saving_throw_proficiencies);
    }
    if (data.resistances !== undefined) m.resistances = normalizeDamageTypeList(data.resistances);
    if (data.vulnerabilities !== undefined) m.vulnerabilities = normalizeDamageTypeList(data.vulnerabilities);
    if (data.immunities !== undefined) m.immunities = normalizeDamageTypeList(data.immunities);
    if (data.spellcastingAbility !== undefined || data.spellcasting_ability !== undefined) {
      m.spellcastingAbility = normalizeSpellcastingAbility(data.spellcastingAbility ?? data.spellcasting_ability);
    }
    if (data.dmNotes !== undefined || data.dm_notes !== undefined) {
      m.dmNotes = truncateStr(String(data.dmNotes ?? data.dm_notes ?? ''), 1500);
    }
    if (data.assignedAttacks !== undefined && Array.isArray(data.assignedAttacks)) {
      m.assignedAttacks = data.assignedAttacks;
    }
    if (data.inventory !== undefined) {
      m.inventory = normalizeBg3Inventory(data.inventory);
    }
    if (data.equipment !== undefined) {
      m.equipment = normalizeBg3Equipment(data.equipment);
    }
    if (data.ac_override !== undefined || data.acOverride !== undefined) {
      m.ac_override = normalizeAcOverride(data.ac_override ?? data.acOverride);
    }
    if (data.used_weapon_actions !== undefined || data.usedWeaponActions !== undefined) {
      const rawUsed = data.used_weapon_actions ?? data.usedWeaponActions;
      m.used_weapon_actions = Array.isArray(rawUsed) ? rawUsed.map(s => String(s || '').trim().toLowerCase()).filter(Boolean) : [];
    }
    if (data.item_ability_uses !== undefined || data.itemAbilityUses !== undefined) {
      m.item_ability_uses = normalizeItemAbilityUses(data.item_ability_uses ?? data.itemAbilityUses);
    }
    if (data.skillProficiencies !== undefined || data.skill_proficiencies !== undefined) {
      const rawSk = data.skillProficiencies ?? data.skill_proficiencies;
      m.skillProficiencies = Array.isArray(rawSk) ? rawSk : [];
    }
    if (data.max_actions !== undefined || data.maxActions !== undefined) {
      const v = parseInt(data.max_actions ?? data.maxActions, 10);
      m.max_actions = clampNumber(Number.isFinite(v) ? v : 1, 0, 10);
    }
    if (data.max_bonus_actions !== undefined || data.maxBonusActions !== undefined) {
      const v = parseInt(data.max_bonus_actions ?? data.maxBonusActions, 10);
      m.max_bonus_actions = clampNumber(Number.isFinite(v) ? v : 1, 0, 10);
    }
    if (data.max_reactions !== undefined || data.maxReactions !== undefined) {
      const v = parseInt(data.max_reactions ?? data.maxReactions, 10);
      m.max_reactions = clampNumber(Number.isFinite(v) ? v : 1, 0, 10);
    }
    if (data.extra_attacks !== undefined || data.extraAttacks !== undefined) {
      const v = parseInt(data.extra_attacks ?? data.extraAttacks, 10);
      m.extra_attacks = clampNumber(Number.isFinite(v) ? v : 1, 1, 10);
    }
    if (data.uses_death_saves !== undefined || data.usesDeathSaves !== undefined) {
      m.uses_death_saves = Boolean(data.uses_death_saves ?? data.usesDeathSaves);
      m.usesDeathSaves = m.uses_death_saves;
    }
    if (data.common_action_overrides !== undefined || data.commonActionOverrides !== undefined) {
      m.common_action_overrides = normalizeCommonActionOverrides(data.common_action_overrides ?? data.commonActionOverrides);
    }
    if (data.spell_slots && typeof data.spell_slots === 'object') {
      m.spell_slots = normalizeSpellSlots(data.spell_slots);
    }
    if (data.hasDarkness !== undefined) m.hasDarkness = Boolean(data.hasDarkness);
    if (data.darkness !== undefined) m.darkness = data.darkness != null ? clampNumber(data.darkness, 0, 99999) : 0;
    if (data.maxDarkness !== undefined) m.maxDarkness = data.maxDarkness != null ? clampNumber(data.maxDarkness, 1, 99999) : 100;
    if (data.stats && typeof data.stats === 'object') {
      const chaVal = clampNumber(data.stats.cha ?? data.stats.chr ?? 10, 1, 30);
      const chaB = clampNumber(data.stats.cha_bonus ?? data.stats.chr_bonus ?? 0, -20, 30);
      m.stats = {
        str: clampNumber(data.stats.str ?? 10, 1, 30),
        str_bonus: clampNumber(data.stats.str_bonus ?? 0, -20, 30),
        dex: clampNumber(data.stats.dex ?? 10, 1, 30),
        dex_bonus: clampNumber(data.stats.dex_bonus ?? 0, -20, 30),
        int: clampNumber(data.stats.int ?? 10, 1, 30),
        int_bonus: clampNumber(data.stats.int_bonus ?? 0, -20, 30),
        con: clampNumber(data.stats.con ?? 10, 1, 30),
        con_bonus: clampNumber(data.stats.con_bonus ?? 0, -20, 30),
        wis: clampNumber(data.stats.wis ?? 10, 1, 30),
        wis_bonus: clampNumber(data.stats.wis_bonus ?? 0, -20, 30),
        cha: chaVal,
        chr: chaVal,
        cha_bonus: chaB,
        chr_bonus: chaB
      };
    }
    if (data.objectType !== undefined) {
      m.objectType = (data.objectType === 'explosive' || data.objectType === 'aura' || data.objectType === 'spawner' || data.objectType === 'terrain') ? data.objectType : 'creature';
    }
    if (data.objectConfig !== undefined) {
      if (data.objectConfig && typeof data.objectConfig === 'object') {
        m.objectConfig = {
          radius: clampNumber(data.objectConfig.radius || (m.objectType === 'explosive' ? 120 : (m.objectType === 'spawner' ? 80 : 150)), 20, 2000),
          damage: clampNumber(data.objectConfig.damage || 0, 0, 99999),
          damageType: truncateStr(data.objectConfig.damageType || (m.objectType === 'explosive' ? 'fire' : (m.objectType === 'terrain' ? (data.objectConfig.damageType || 'fire') : 'necrotic')), 20),
          statusEffects: Array.isArray(data.objectConfig.statusEffects) ? data.objectConfig.statusEffects : [],
          targetFilter: data.objectConfig.targetFilter || 'all',
          destroyOnExplode: data.objectConfig.destroyOnExplode !== false,
          destroyOnBreak: data.objectConfig.destroyOnBreak !== false,
          triggerTiming: data.objectConfig.triggerTiming || 'turn',
          spawnPresetId: truncateStr(data.objectConfig.spawnPresetId || '', 100),
          spawnCount: clampNumber(parseInt(data.objectConfig.spawnCount) || 1, 1, 10),
          spawnRadius: clampNumber(parseInt(data.objectConfig.spawnRadius) || 80, 20, 1000),
          totalSpawnedSoFar: clampNumber(parseInt(data.objectConfig.totalSpawnedSoFar) || (m.objectConfig?.totalSpawnedSoFar || 0), 0, 9999),
          points: Array.isArray(data.objectConfig.points) ? data.objectConfig.points : (m.objectConfig?.points || []),
          duration: clampNumber(parseInt(data.objectConfig.duration ?? data.objectConfig.durationRounds ?? m.objectConfig?.duration) ?? 5, 0, 999),
          remainingDuration: clampNumber(parseInt(data.objectConfig.remainingDuration ?? data.objectConfig.remainingRounds ?? data.objectConfig.duration ?? m.objectConfig?.remainingDuration) ?? 5, 0, 999),
          theme: truncateStr(data.objectConfig.theme || (m.objectConfig?.theme || 'fire'), 20),
          surfaceType: data.objectConfig.surfaceType ?? m.objectConfig?.surfaceType,
          shape: data.objectConfig.shape ?? m.objectConfig?.shape,
          radiusPx: data.objectConfig.radiusPx ?? m.objectConfig?.radiusPx,
          cx: data.objectConfig.cx ?? m.objectConfig?.cx,
          cy: data.objectConfig.cy ?? m.objectConfig?.cy,
          elevationFt: data.objectConfig.elevationFt ?? m.objectConfig?.elevationFt,
          damageExpr: data.objectConfig.damageExpr ?? m.objectConfig?.damageExpr,
          perCellDamageExpr: data.objectConfig.perCellDamageExpr ?? m.objectConfig?.perCellDamageExpr,
          triggerMode: data.objectConfig.triggerMode ?? m.objectConfig?.triggerMode,
          difficultTerrain: data.objectConfig.difficultTerrain !== undefined ? Boolean(data.objectConfig.difficultTerrain) : m.objectConfig?.difficultTerrain,
          saveAbility: data.objectConfig.saveAbility ?? m.objectConfig?.saveAbility,
          saveDc: data.objectConfig.saveDc ?? m.objectConfig?.saveDc,
          appliedCondition: data.objectConfig.appliedCondition ?? m.objectConfig?.appliedCondition,
          appliedConditionName: data.objectConfig.appliedConditionName ?? m.objectConfig?.appliedConditionName,
          appliedConditionDuration: data.objectConfig.appliedConditionDuration ?? m.objectConfig?.appliedConditionDuration,
          durationRounds: data.objectConfig.durationRounds ?? m.objectConfig?.durationRounds,
          remainingRounds: data.objectConfig.remainingRounds ?? m.objectConfig?.remainingRounds,
          strokeColor: data.objectConfig.strokeColor ?? m.objectConfig?.strokeColor,
          patternId: data.objectConfig.patternId ?? m.objectConfig?.patternId,
          description: data.objectConfig.description ?? m.objectConfig?.description
        };
      } else {
        m.objectConfig = null;
      }
    }
    if (data.hasExploded !== undefined) {
      m.hasExploded = Boolean(data.hasExploded);
    }
    if (data.isBroken !== undefined) {
      m.isBroken = Boolean(data.isBroken);
    }

    if (m.hp !== null && m.hp <= 0 && m.objectType === 'explosive' && !m.hasExploded) {
      handleExplosiveMarkerDeath(m.id, 'edit_hp_zero');
    }
    if (m.hp !== null && m.hp <= 0 && m.objectType === 'spawner' && !m.isBroken) {
      handleSpawnerMarkerBreak(m.id, 'edit_hp_zero');
    }

    const updatedEff = calculateEffectiveStats(m, state.bg3Items);
    m.effectiveStats = updatedEff;
    m.acBreakdown = updatedEff.acBreakdown;
    m.equippedWeapons = updatedEff.equippedWeapons;
    if (m.ac_override !== null && m.ac_override !== undefined) {
      m.ac = updatedEff.effectiveBaseAC;
    } else if (updatedEff.hasEquippedArmorOrShieldOrItem || data.equipment !== undefined) {
      m.ac = updatedEff.effectiveBaseAC;
    }

    if (data.equipment !== undefined || data.inventory !== undefined) {
      syncEntityItemPassiveConditions('marker', m.id);
      syncAllActiveAuraSummaries();
    }

    if (data.isAlly !== undefined || data.ally !== undefined || data.isFriendly !== undefined) {
      m.isAlly = Boolean(data.isAlly ?? data.ally ?? data.isFriendly);
    }
    if (data.faction !== undefined) {
      m.faction = data.faction ? truncateStr(String(data.faction), 24) : null;
    }

    if (m.hp !== null && m.hp !== undefined && Number(m.hp) > 0) {
      ensureAliveStateWhenPositiveHp('marker', m.id, m.hp, { emitUpdates: false, persistDb: false });
    } else if (m.hp !== null && m.hp !== undefined && Number(m.hp) <= 0) {
      const usesDs = Boolean(m.uses_death_saves ?? m.usesDeathSaves);
      const nextDs = normalizeDeathSaves(m.death_saves ?? m.deathSaves, m.hp, usesDs);
      m.death_saves = nextDs;
      m.deathSaves = nextDs;
      m.isDead = nextDs.status === 'dead';
    }

    emitMarkerEventScoped(io, state, 'updateMarkerData', m);

    if (state.combatState.active) {
      const c = state.combatState.combatants.find(item => item.id === data.id);
      if (c) {
        if (data.name !== undefined) c.name = m.name;
        if (data.color !== undefined) c.color = m.color;
        if (data.imgUrl !== undefined) c.imgUrl = m.imgUrl;
        if (data.hp !== undefined) c.hpCurrent = m.hp;
        if (data.maxHp !== undefined) c.hpMax = m.maxHp;
        if (data.assignedAttacks !== undefined) c.assignedAttacks = m.assignedAttacks;
        if (data.hasDarkness !== undefined) c.hasDarkness = m.hasDarkness;
        if (data.darkness !== undefined) c.darkness = m.darkness;
        if (data.maxDarkness !== undefined) c.maxDarkness = m.maxDarkness;
        c.ac = m.ac;
        c.ac_bonus = m.ac_bonus;
        c.stats = m.stats;
        c.inventory = m.inventory || [];
        c.equipment = m.equipment || {};
        c.ac_override = normalizeAcOverride(m.ac_override ?? m.acOverride);
        c.used_weapon_actions = m.used_weapon_actions || [];
        c.item_ability_uses = m.item_ability_uses || {};
        if (data.uses_death_saves !== undefined || data.usesDeathSaves !== undefined) {
          c.uses_death_saves = Boolean(m.uses_death_saves);
          c.usesDeathSaves = Boolean(m.uses_death_saves);
        }
        if (m.isAlly !== undefined) c.isAlly = m.isAlly;
        if (m.faction !== undefined) c.faction = m.faction;
        if (Array.isArray(m.activeEffects)) c.activeEffects = m.activeEffects;
        c.saving_throw_proficiencies = m.savingThrowProficiencies || [];
        c.skill_proficiencies = m.skillProficiencies || [];
        c.speed = m.speed ?? 30;
        c.effectiveSpeed = m.effectiveStats?.effectiveSpeed ?? m.speed ?? 30;
        c.max_actions = m.max_actions ?? 1;
        c.max_bonus_actions = m.max_bonus_actions ?? 1;
        c.max_reactions = m.max_reactions ?? 1;
        c.extra_attacks = m.extra_attacks ?? 1;
        c.common_action_overrides = normalizeCommonActionOverrides(m.common_action_overrides);
        if (c.turnResources) {
          c.turnResources.action.max = c.max_actions;
          c.turnResources.bonusAction.max = c.max_bonus_actions;
          c.turnResources.reaction.max = c.max_reactions;
          c.turnResources.extraAttacks.max = c.extra_attacks;
          c.turnResources.movement.max = computeEffectiveTurnSpeed(c, c.activeEffects || []);
          c.turnResources.commonActionOverrides = c.common_action_overrides;
        }
        c.effectiveStats = m.effectiveStats;
        c.objectType = m.objectType;
        c.objectConfig = m.objectConfig;
        c.hasExploded = m.hasExploded;
        if (m.death_saves) {
          c.death_saves = m.death_saves;
          c.deathSaves = m.deathSaves || m.death_saves;
        }
        c.isDead = m.death_saves?.status === 'dead' || (m.hp !== null && m.hp <= 0 && !Boolean(m.uses_death_saves));
      }
      emitCombatStateScoped(io, state);
    }
  });

  socket.on('batchAssignAttacks', ({ markerIds, attackPresetIds, mode }) => {
    if (!isDmSocket(state, socket)) return;
    if (!Array.isArray(markerIds) || !Array.isArray(attackPresetIds)) return;

    let updatedCount = 0;
    markerIds.forEach(mid => {
      const m = state.markers[mid];
      if (!m) return;

      if (mode === 'append') {
        const current = Array.isArray(m.assignedAttacks) ? m.assignedAttacks : [];
        const set = new Set([...current, ...attackPresetIds]);
        m.assignedAttacks = Array.from(set);
      } else {
        m.assignedAttacks = [...attackPresetIds];
      }

      emitMarkerEventScoped(io, state, 'updateMarkerData', m);

      if (state.combatState.active) {
        const c = state.combatState.combatants.find(item => item.id === mid);
        if (c) c.assignedAttacks = m.assignedAttacks;
      }
      updatedCount++;
    });

    if (state.combatState.active && updatedCount > 0) {
      emitCombatStateScoped(io, state);
    }

    persistence.backupMapState();

    socket.emit('batchAssignAttacksResult', { success: true, count: updatedCount });
    io.emit('logMessage', {
      message: `⚡ DM batch-assigned ${attackPresetIds.length} preset(s) to ${updatedCount} token(s).`,
      color: '#38bdf8'
    });
  });

  socket.on('applyAoEDamage', async (data) => {
    if (!isDmSocket(state, socket)) return;
    const { damage, targets, aoeInfo, deliveryType, vfx, batchId: incomingBatchId } = data || {};
    const safeDamage = clampNumber(damage, 0, 99999);
    if (!safeDamage || !Array.isArray(targets) || targets.length === 0) return;

    const batchId = incomingBatchId ? String(incomingBatchId) : `aoe_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const impactDelayMs = 200;
    const affectedTargets = [];
    const batchTargets = [];
    const offlineFallbackTargets = [];

    const queueCharPatch = (charId, patch) => {
      if (!charId || !patch || Object.keys(patch).length === 0) return;
      if (persistence && typeof persistence.queueBg3CharacterUpdate === 'function') {
        persistence.queueBg3CharacterUpdate(charId, patch);
      } else if (supabase) {
        Promise.resolve(supabase.from('bg3_characters').update(patch).eq('id', charId)).catch(() => {});
      }
    };

    const gridSize = state.mapGridSettings?.size || 50;
    const hasSpatialAoe = Boolean(aoeInfo && aoeInfo.x != null && aoeInfo.y != null && (Number(aoeInfo.radiusPx || aoeInfo.radius || 0) > 0));
    const aoeRadiusPx = hasSpatialAoe
      ? (Number(aoeInfo.radiusPx) || ((Number(aoeInfo.radius) || 1) * gridSize))
      : 0;
    const aoeOriginAlt = Number(aoeInfo?.altitude || 0) || 0;

    for (const t of targets) {
      if (!t || !t.id || !t.type) continue;

      const targetEffects = getTokenActiveEffects(t.type, t.id);
      if (targetEffects.some(e => e.effects?.shelter)) continue;

      if (hasSpatialAoe) {
        let tgtPos = null;
        if (t.type === 'marker' && state.markers[t.id]) {
          const mk = state.markers[t.id];
          tgtPos = { x: mk.x || 0, y: mk.y || 0, size: mk.size || gridSize, altitude: Number(mk.altitude) || 0 };
        } else if (t.type === 'character') {
          const pe = Object.values(state.players).find(p => p && (p.id === t.id || (p.character && String(p.character.id) === String(t.id))));
          if (pe) {
            tgtPos = { x: pe.x || 0, y: pe.y || 0, size: pe.size || gridSize, altitude: Number(pe.altitude ?? pe.character?.altitude ?? 0) || 0 };
          }
        }
        if (tgtPos && !isTargetWithinAoE3D({
          aoeOriginX: Number(aoeInfo.x) || 0,
          aoeOriginY: Number(aoeInfo.y) || 0,
          aoeAltitude: aoeOriginAlt,
          aoeRadiusPx,
          aoeShape: aoeInfo.shape || aoeInfo.aoeShape || 'circle',
          targetPos: tgtPos,
          gridSize
        })) {
          continue;
        }
      }

      if (t.type === 'marker') {
        const marker = state.markers[t.id];
        if (marker && marker.hp != null) {
          const oldHp = marker.hp;
          marker.hp = Math.max(0, marker.hp - safeDamage);
          emitMarkerEventScoped(io, state, 'updateMarkerData', { ...marker, deferVisualHpMs: impactDelayMs, batchId });
          syncCombatantHp(t.id, marker.hp, marker.maxHp);
          affectedTargets.push({
            type: 'marker',
            id: t.id,
            name: marker.name || 'Creature',
            oldHp,
            newHp: marker.hp,
            damage: safeDamage
          });
          batchTargets.push({
            targetType: 'marker',
            targetId: t.id,
            damage: safeDamage,
            heal: 0,
            oldHp,
            newHp: marker.hp,
            maxHp: marker.maxHp ?? null,
            tempHp: marker.tempHp || 0,
            attackType: 'spell'
          });
          checkMarkerDestructionHooks(t.id, 'aoe_damage');
          checkConcentrationOnDamage('marker', t.id, safeDamage);
          await handleEntityHpTransition('marker', t.id, {
            oldHp,
            newHp: marker.hp,
            damageApplied: safeDamage,
            maxHp: marker.maxHp || 10
          });
        }
      } else if (t.type === 'character') {
        const playerEntry = Object.entries(state.players).find(
          ([, p]) => p.character && String(p.character.id) === String(t.id)
        );
        if (!playerEntry) {
          offlineFallbackTargets.push(t);
          continue;
        }
        const [socketId, pData] = playerEntry;
        const c = pData.character;
        const oldHp = c.current_hp ?? c.hp_current ?? 0;
        const oldTempHp = c.temp_hp ?? c.tempHp ?? 0;
        const maxHp = c.max_hp ?? c.hp_max ?? 10;
        const charName = c.name || 'Player';

        const { newHp, newTempHp } = calculateCombatHpOutcome({
          oldHp,
          oldTempHp,
          maxHp,
          damageApplied: safeDamage
        });

        c.current_hp = newHp;
        c.hp_current = newHp;
        c.temp_hp = newTempHp;
        c.tempHp = newTempHp;
        queueCharPatch(t.id, { current_hp: newHp, temp_hp: newTempHp });

        io.emit('characterUpdated', {
          id: socketId,
          deferVisualHpMs: impactDelayMs,
          batchId,
          updates: { current_hp: newHp, hp_current: newHp, temp_hp: newTempHp, tempHp: newTempHp, max_hp: maxHp, hp_max: maxHp }
        });
        syncCombatantHp(socketId, newHp, maxHp);

        affectedTargets.push({
          type: 'character',
          id: t.id,
          name: charName,
          oldHp,
          newHp,
          damage: safeDamage
        });
        batchTargets.push({
          targetType: 'character',
          targetId: t.id,
          damage: safeDamage,
          heal: 0,
          oldHp,
          newHp,
          maxHp,
          tempHp: newTempHp,
          attackType: 'spell'
        });
        checkConcentrationOnDamage('character', t.id, safeDamage);
        await handleEntityHpTransition('character', t.id, {
          oldHp,
          newHp,
          damageApplied: safeDamage,
          tempHpAbsorbed: Math.max(0, oldTempHp - newTempHp),
          maxHp
        });
      }
    }

    // Çevrimdışı karakter varsa paralel olarak DB'den okuyup güncelle
    if (offlineFallbackTargets.length > 0 && supabase) {
      await Promise.all(offlineFallbackTargets.map(async (t) => {
        try {
          const { data: charData, error: fetchErr } = await supabase
            .from('bg3_characters')
            .select('current_hp, max_hp, temp_hp, name')
            .eq('id', t.id)
            .single();
          if (fetchErr || !charData) return;
          const oldHp = charData.current_hp || 0;
          const oldTempHp = charData.temp_hp || 0;
          const maxHp = charData.max_hp || 10;
          const { newHp, newTempHp } = calculateCombatHpOutcome({
            oldHp,
            oldTempHp,
            maxHp,
            damageApplied: safeDamage
          });
          queueCharPatch(t.id, { current_hp: newHp, temp_hp: newTempHp });
          syncCombatantHp(t.id, newHp, maxHp);
          affectedTargets.push({
            type: 'character',
            id: t.id,
            name: charData.name || 'Player',
            oldHp,
            newHp,
            damage: safeDamage
          });
          batchTargets.push({
            targetType: 'character',
            targetId: t.id,
            damage: safeDamage,
            heal: 0,
            oldHp,
            newHp,
            maxHp,
            tempHp: newTempHp,
            attackType: 'spell'
          });
        } catch (err) {
          console.error('AoE çevrimdışı karakter hatası:', err);
        }
      }));
    }

    if (affectedTargets.length > 0) {
      const impactBatch = buildCombatImpactBatch({
        batchId,
        deliveryType: deliveryType || 'aoe',
        impactDelayMs,
        vfx: vfx || { kind: 'aoe', aoeInfo },
        targets: batchTargets
      });
      persistence.backupMapState();
      io.emit('combatImpactBatch', impactBatch);
      io.emit('aoeDamageApplied', {
        damage: safeDamage,
        aoeInfo,
        affectedTargets,
        batchId,
        impactDelayMs,
        viaBatch: true
      });
      const names = affectedTargets.map(at => `${at.name} (-${at.damage})`).join(', ');
      io.emit('logMessage', {
        message: `💥 [ALAN HASARI] DM ${safeDamage} hasar vurdu! Etkilenenler: ${names}`,
        color: '#ef4444',
        fromStructured: true
      });
      if (typeof combatEngine?.emitCombatLog === 'function') {
        combatEngine.emitCombatLog({
          category: 'spell',
          summary: `💥 DM Area Damage: ${safeDamage} damage to ${affectedTargets.length} target(s)`,
          badge: null,
          details: {
            actionName: 'DM Area Damage (AoE)',
            rollType: 'auto',
            totalDamage: safeDamage,
            sideEffects: affectedTargets.map(at => `${at.name}: -${at.damage} HP (${at.oldHp} → ${at.newHp} HP)`)
          }
        });
      }
    }
  });

  socket.on('triggerAoeExplosion', (data) => {
    if (!isDmSocket(state, socket)) return;
    if (!data || typeof data !== 'object') return;
    socket.broadcast.emit('aoeDamageApplied', data);
  });

  socket.on('triggerCombatEffect', (data) => {
    if (!isDmSocket(state, socket)) return;
    if (!data || typeof data !== 'object') return;
    socket.broadcast.emit('combatEffectTriggered', data);
  });

  socket.on('updateTokenAppearance', (data) => {
    if (!state.players[socket.id] || !data || typeof data !== 'object') return;

    if (data.imgUrl !== undefined) {
      state.players[socket.id].imgUrl = isValidUrl(data.imgUrl) ? data.imgUrl : null;
    }
    if (data.color !== undefined) {
      state.players[socket.id].color = truncateStr(data.color, 9);
    }
    io.emit('tokenAppearanceUpdated', {
      id: socket.id,
      imgUrl: state.players[socket.id].imgUrl,
      color: state.players[socket.id].color
    });

    if (state.combatState.active) {
      const c = state.combatState.combatants.find(item => item.id === socket.id);
      if (c) {
        if (data.imgUrl !== undefined) c.imgUrl = state.players[socket.id].imgUrl;
        if (data.color !== undefined) c.color = state.players[socket.id].color;
        emitCombatStateScoped(io, state);
      }
    }
  });

  socket.on('updateCharacter', async (data) => {
    if (!isDmSocket(state, socket)) return;
    if (!data || typeof data !== 'object' || !data.characterId) return;

    const existingPlayer = state.players[data.id] || Object.values(state.players).find(p => p.character?.id === data.characterId);
    const prevChar = existingPlayer?.character || {};

    const mergedInput = {
      ...prevChar,
      ...data,
      id: data.characterId,
      stats: { ...(prevChar.stats || {}), ...(data.stats || {}) }
    };
    const normChar = normalizeBg3CharacterRecord(mergedInput, state.bg3Items);
    const dbPayload = buildBg3CharacterDbPayload({
      ...mergedInput,
      ac: (normChar.ac_override !== null || normChar.effectiveStats?.hasEquippedArmorOrShieldOrItem || data.equipment !== undefined)
        ? normChar.effectiveStats.effectiveBaseAC
        : normChar.ac
    }, { isUpdate: true, itemsCatalog: state.bg3Items });

    let error = null;
    if (supabase) {
      let resUpd = await supabase.from('bg3_characters').update(dbPayload).eq('id', data.characterId);
      error = resUpd.error;
      if (
        error &&
        /item_ability_uses|column|schema cache/i.test(String(error.message || '')) &&
        Object.prototype.hasOwnProperty.call(dbPayload, 'item_ability_uses')
      ) {
        const { item_ability_uses, ...fallbackPayload } = dbPayload;
        if (Object.keys(fallbackPayload).length > 0) {
          const retryRes = await supabase.from('bg3_characters').update(fallbackPayload).eq('id', data.characterId);
          error = retryRes.error;
        } else {
          error = null;
        }
      }
    }

    if (error) {
      console.error('Supabase bg3_characters güncelleme hatası (bellek güncelleniyor):', error.message);
    }

    if (state.players[data.id] && state.players[data.id].character) {
      Object.assign(state.players[data.id].character, normChar);
      state.players[data.id].death_saves = normChar.death_saves;
      state.players[data.id].deathSaves = normChar.deathSaves;
      state.players[data.id].isDead = normChar.death_saves?.status === 'dead';
      const tokenSizePx = data.size && Number(data.size) > 10 ? clampNumber(Number(data.size), 20, 500) : normChar.size;
      state.players[data.id].size = tokenSizePx;
      state.players[data.id].character.size = tokenSizePx;

      if (Number(normChar.current_hp) > 0) {
        ensureAliveStateWhenPositiveHp('character', data.characterId, normChar.current_hp, { emitUpdates: false, persistDb: false });
      }
      if (data.equipment !== undefined || data.inventory !== undefined) {
        syncEntityItemPassiveConditions('character', data.characterId);
        syncAllActiveAuraSummaries();
      }

      if (state.players[data.id].sessionId && state.sessionCache[state.players[data.id].sessionId]) {
        state.sessionCache[state.players[data.id].sessionId].size = tokenSizePx;
        state.sessionCache[state.players[data.id].sessionId].character = state.players[data.id].character;
      }

      emitCharacterUpdatedScoped(
        io,
        state,
        data.id,
        data.characterId,
        state.players[data.id].character,
        (data.size !== undefined || data.token_size !== undefined) ? tokenSizePx : null
      );
      if (data.inventory !== undefined || data.equipment !== undefined) {
        broadcastBg3ItemsToClients(io, state);
      }
      syncCombatantHp(data.id, normChar.current_hp, normChar.max_hp);

      if (state.combatState.active) {
        const c = state.combatState.combatants.find(item => item.id === data.id || item.characterId === data.characterId);
        if (c) {
          c.assignedAttacks = normChar.assignedAttacks;
          c.stats = normChar.stats;
          c.ac = normChar.ac;
          c.ac_bonus = normChar.ac_bonus;
          c.level = normChar.level;
          c.spell_slots = normChar.spell_slots;
          c.inventory = normChar.inventory;
          c.equipment = normChar.equipment;
          c.ac_override = normChar.ac_override;
          c.used_weapon_actions = normChar.used_weapon_actions || [];
          c.item_ability_uses = normChar.item_ability_uses || {};
          if (Array.isArray(state.players[data.id].activeEffects)) {
            c.activeEffects = state.players[data.id].activeEffects;
          }
          c.saving_throw_proficiencies = normChar.saving_throw_proficiencies || [];
          c.skill_proficiencies = normChar.skill_proficiencies || [];
          c.speed = normChar.speed;
          c.effectiveSpeed = normChar.effectiveSpeed ?? normChar.speed;
          c.max_actions = normChar.max_actions;
          c.max_bonus_actions = normChar.max_bonus_actions;
          c.max_reactions = normChar.max_reactions;
          c.extra_attacks = normChar.extra_attacks;
          c.common_action_overrides = normChar.common_action_overrides || {};
          if (c.turnResources) {
            c.turnResources.action.max = c.max_actions;
            c.turnResources.bonusAction.max = c.max_bonus_actions;
            c.turnResources.reaction.max = c.max_reactions;
            c.turnResources.extraAttacks.max = c.extra_attacks;
            c.turnResources.movement.max = computeEffectiveTurnSpeed(c, c.activeEffects || []);
            c.turnResources.commonActionOverrides = c.common_action_overrides;
          }
          c.effectiveStats = normChar.effectiveStats;
          c.darkness = normChar.darkness;
          c.maxDarkness = normChar.max_darkness;
          emitCombatStateScoped(io, state);
        }
      }
    }
  });

  socket.on('updatePlayerTokenSize', async ({ playerId, size }) => {
    if (!isDmSocket(state, socket)) return;
    if (!playerId || !state.players[playerId]) return;

    const { cells, pixels } = normalizeTokenSizeCells(size, 50);
    const safeSize = Number(size) > 10 ? clampNumber(Number(size), 20, 500) : pixels;
    state.players[playerId].size = safeSize;
    if (state.players[playerId].character) {
      state.players[playerId].character.token_size = cells;
      state.players[playerId].character.size = safeSize;
    }
    if (state.players[playerId].sessionId && state.sessionCache[state.players[playerId].sessionId]) {
      state.sessionCache[state.players[playerId].sessionId].size = safeSize;
    }

    io.emit('tokenSizeUpdated', { id: playerId, size: safeSize });

    const charName = state.players[playerId].character?.name || 'Player';
    io.emit('logMessage', {
      message: `📏 DM set ${charName}'s token size to ${safeSize}px (${cells} Cell(s)).`,
      color: '#c5a059'
    });

    if (supabase && state.players[playerId].character?.id) {
      try {
        await supabase.from('bg3_characters').update({ token_size: cells }).eq('id', state.players[playerId].character.id);
      } catch (_) {}
    }
  });

  function findCombatantByToken(idOrCharId) {
    if (!state.combatState.active || !Array.isArray(state.combatState.combatants)) return null;
    const key = String(idOrCharId || '');
    if (!key) return null;
    return state.combatState.combatants.find(
      c => String(c.id) === key || (c.characterId && String(c.characterId) === key)
    ) || null;
  }

  socket.on('playerMovement', async (movementData) => {
    if (!movementData || typeof movementData !== 'object') return;
    const sender = state.players[socket.id];
    if (!sender) return;

    let x = clampNumber(movementData.x, -500, 20000);
    let y = clampNumber(movementData.y, -500, 20000);

    let movedType = null;
    let movedId = null;
    let movedSize = 50;
    let startFromX = null;
    let startFromY = null;
    let finalMovedX = x;
    let finalMovedY = y;
    let dmFreeMove = false;
    const gridSize = state.mapGridSettings?.size || 50;
    const snapToGrid = Boolean(state.mapGridSettings?.snapToGrid);
    const strictRules = state.combatState.strictRules !== false;

    const scaledFog = state.fogState
      ? scaleFogGeometryToMap(state.fogState, state.fogState.refWidth || 2000, state.fogState.refHeight || 1500)
      : { walls: [], interiors: [], elevationZones: [] };

    const evaluatePathWithSurfaces = (tType, tId, posHolder, fromXVal, fromYVal, toXVal, toYVal, sizePx) => {
      const effs = tId ? getTokenActiveEffects(tType, tId) : (posHolder?.activeEffects || []);
      const ent = tType === 'marker' ? state.markers[tId] : (posHolder?.character || posHolder || {});
      const caps = getEntityFlightCapabilities(ent, effs);
      const curAlt = tId ? getEntityAltitude(tType, tId) : 0;
      const startGround = getGroundElevationAt((Number(fromXVal) || 0) + sizePx / 2, (Number(fromYVal) || 0) + sizePx / 2, scaledFog, { mode: 'walk', currentAltitude: curAlt });
      const isFlyingNow = Boolean((caps.canFly && curAlt > startGround) || caps.hasFlyingCondition);
      const surfRes = computePathMovementWithSurfaces({
        fromX: fromXVal,
        fromY: fromYVal,
        toX: toXVal,
        toY: toYVal,
        tokenSize: sizePx,
        gridSize,
        snapToGrid,
        surfaces: state.markers,
        altitude: curAlt,
        isFlying: isFlyingNow
      });
      if (tType && tId && !isFlyingNow && typeof getAuraDifficultTerrainForToken === 'function') {
        const auraDiff = getAuraDifficultTerrainForToken(tType, tId);
        if (auraDiff?.isDifficult && !surfRes.hasDifficultTerrain) {
          const baseFt = Number(surfRes.rawFeet ?? surfRes.effectiveFeet ?? 0);
          return {
            ...surfRes,
            hasDifficultTerrain: true,
            effectiveFeet: Math.round(baseFt * 2 * 10) / 10
          };
        }
      }
      return surfRes;
    };

    const clampPathForSurfaces = (tType, tId, posHolder, fromXVal, fromYVal, toXVal, toYVal, maxFeet, sizePx) => {
      const direct = evaluatePathWithSurfaces(tType, tId, posHolder, fromXVal, fromYVal, toXVal, toYVal, sizePx);
      if (direct.effectiveFeet <= maxFeet) {
        return { x: toXVal, y: toYVal, feet: direct.effectiveFeet, exceeded: false, path: direct };
      }
      // İlk geometrik sınır ve Zorlu Arazi (2x) adım küçültme araması
      let bestX = fromXVal;
      let bestY = fromYVal;
      let bestPath = evaluatePathWithSurfaces(tType, tId, posHolder, fromXVal, fromYVal, fromXVal, fromYVal, sizePx);
      const steps = 12;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const candRawX = fromXVal + (toXVal - fromXVal) * t;
        const candRawY = fromYVal + (toYVal - fromYVal) * t;
        const clamped = clampMovementDestination({
          fromX: fromXVal,
          fromY: fromYVal,
          toX: candRawX,
          toY: candRawY,
          maxFeet,
          tokenSize: sizePx,
          gridSize,
          snapToGrid
        });
        const pRes = evaluatePathWithSurfaces(tType, tId, posHolder, fromXVal, fromYVal, clamped.x, clamped.y, sizePx);
        if (pRes.effectiveFeet <= maxFeet) {
          bestX = clamped.x;
          bestY = clamped.y;
          bestPath = pRes;
        }
      }
      return { x: bestX, y: bestY, feet: bestPath.effectiveFeet, exceeded: true, path: bestPath };
    };

    const syncWalkElevation = (tType, tId, posHolder, fromXVal, fromYVal, toXVal, toYVal, sizePx) => {
      if (!tType || !tId || !posHolder || posHolder.altitudeLocked) return;
      const curAlt = getEntityAltitude(tType, tId);
      const effs = getTokenActiveEffects(tType, tId);
      const ent = tType === 'marker' ? state.markers[tId] : (posHolder.character || posHolder);
      const caps = getEntityFlightCapabilities(ent || {}, effs);
      const sCx = (Number(fromXVal) || 0) + sizePx / 2;
      const sCy = (Number(fromYVal) || 0) + sizePx / 2;
      const startGround = getGroundElevationAt(sCx, sCy, scaledFog, { mode: 'walk', currentAltitude: curAlt });
      const wasAirborne = curAlt > startGround && caps.canFly;
      const eCx = (Number(toXVal) || 0) + sizePx / 2;
      const eCy = (Number(toYVal) || 0) + sizePx / 2;
      const endGround = getGroundElevationAt(eCx, eCy, scaledFog, { mode: 'walk', currentAltitude: curAlt, isFlying: wasAirborne });
      const nextAlt = wasAirborne ? Math.max(curAlt, endGround) : endGround;
      if (nextAlt !== curAlt) {
        setEntityAltitudeInMemory(tType, tId, nextAlt);
      }
    };

    if (movementData.id === socket.id) {
      const pSelf = state.players[socket.id];
      movedSize = pSelf.size || 50;
      if (pSelf.character) {
        movedType = 'character';
        movedId = pSelf.character.id;
      }
      if (pSelf.committedX === undefined || pSelf.committedX === null) pSelf.committedX = pSelf.x ?? x;
      if (pSelf.committedY === undefined || pSelf.committedY === null) pSelf.committedY = pSelf.y ?? y;
      const fromX = pSelf.committedX ?? pSelf.x ?? x;
      const fromY = pSelf.committedY ?? pSelf.y ?? y;

      // Oyuncular için duvar ve yüksek platform kenarı doğrulaması (DM asla engellenmez)
      if (sender.role !== 'dm') {
        const effs = movedId ? getTokenActiveEffects('character', movedId) : (pSelf.activeEffects || []);
        const caps = getEntityFlightCapabilities(pSelf.character || pSelf, effs);
        const curAlt = getEntityAltitude('character', movedId || socket.id);
        const startGround = getGroundElevationAt(fromX + movedSize / 2, fromY + movedSize / 2, scaledFog, { mode: 'walk', currentAltitude: curAlt });
        const walkChk = validateWalkMovement({
          startPos: { x: fromX, y: fromY, size: movedSize },
          targetPos: { x, y },
          walls: scaledFog.walls || [],
          interiors: scaledFog.interiors || [],
          elevationZones: scaledFog.elevationZones || [],
          moverAltitudeFt: curAlt,
          isFlying: Boolean((caps.canFly && curAlt > startGround) || caps.hasFlyingCondition),
          gridSize,
          isDmOverride: false
        });
        if (!walkChk.valid) {
          pSelf.x = fromX;
          pSelf.y = fromY;
          io.emit('updateTokenPosition', { id: socket.id, x: fromX, y: fromY });
          if (movementData.drop) {
            socket.emit('turnResourceError', { message: `🚫 ${walkChk.reason}` });
          }
          return;
        }
      }

      if (!state.combatState.active) {
        pSelf.x = x;
        pSelf.y = y;
        if (movementData.drop) {
          pSelf.committedX = x;
          pSelf.committedY = y;
          syncWalkElevation('character', movedId || socket.id, pSelf, fromX, fromY, x, y, movedSize);
        }
        socket.broadcast.emit('updateTokenPosition', { id: socket.id, x, y });
      } else {
        const myCombatant = findCombatantByToken(socket.id) || (movedId ? findCombatantByToken(movedId) : null);
        const activeCombatant = state.combatState.combatants[state.combatState.currentTurnIndex] || null;
        const isMyTurn = Boolean(
          activeCombatant &&
          myCombatant &&
          (activeCombatant.id === myCombatant.id || (myCombatant.characterId && String(activeCombatant.characterId) === String(myCombatant.characterId)))
        );

        if (sender.role !== 'dm' && strictRules) {
          if (!isMyTurn) {
            const safeX = pSelf.committedX ?? pSelf.x ?? 50;
            const safeY = pSelf.committedY ?? pSelf.y ?? 50;
            socket.emit('updateTokenPosition', { id: socket.id, x: safeX, y: safeY });
            if (movementData.drop) {
              socket.emit('turnResourceError', { message: '⏳ It is not your turn!' });
            }
            return;
          }

          if (!movementData.drop) {
            pSelf.x = x;
            pSelf.y = y;
            socket.broadcast.emit('updateTokenPosition', { id: socket.id, x, y });
            return;
          }

          if (myCombatant && !myCombatant.turnResources) {
            myCombatant.turnResources = createTurnResources(pSelf.character || myCombatant, pSelf.activeEffects || []);
          }
          startFromX = fromX;
          startFromY = fromY;
          const pathRes = evaluatePathWithSurfaces('character', movedId || socket.id, pSelf, fromX, fromY, x, y, movedSize);
          const remFt = myCombatant ? (Number(myCombatant.turnResources?.movement?.current) || 0) : 9999;

          if (myCombatant && pathRes.effectiveFeet > remFt) {
            const clamped = clampPathForSurfaces('character', movedId || socket.id, pSelf, fromX, fromY, x, y, remFt, movedSize);
            x = clamped.x;
            y = clamped.y;
            finalMovedX = x;
            finalMovedY = y;
            pSelf.x = x;
            pSelf.y = y;
            pSelf.committedX = x;
            pSelf.committedY = y;
            myCombatant.turnResources.movement.current = Math.max(0, remFt - clamped.feet);
            io.emit('updateTokenPosition', { id: socket.id, x, y });
            socket.emit('turnResourceError', {
              message: pathRes.hasDifficultTerrain
                ? `🚫 Exceeded remaining Movement (${remFt} ft, incl. 2x Difficult Terrain); stopped at limit.`
                : `🚫 Exceeded remaining Movement (${remFt} ft); stopped at limit.`
            });
            syncWalkElevation('character', movedId || socket.id, pSelf, fromX, fromY, x, y, movedSize);
            emitCombatStateScoped(io, state);
          } else {
            finalMovedX = x;
            finalMovedY = y;
            pSelf.x = x;
            pSelf.y = y;
            pSelf.committedX = x;
            pSelf.committedY = y;
            socket.broadcast.emit('updateTokenPosition', { id: socket.id, x, y });
            syncWalkElevation('character', movedId || socket.id, pSelf, fromX, fromY, x, y, movedSize);
            if (myCombatant && myCombatant.turnResources?.movement) {
              myCombatant.turnResources.movement.current = Math.max(0, remFt - pathRes.effectiveFeet);
              emitCombatStateScoped(io, state);
            }
          }
        } else {
          // DM kendi veya Serbest Mod hareketi: ASLA engelleme
          const dmFromX = pSelf.committedX ?? movementData.startX ?? pSelf.x ?? x;
          const dmFromY = pSelf.committedY ?? movementData.startY ?? pSelf.y ?? y;
          pSelf.x = x;
          pSelf.y = y;
          socket.broadcast.emit('updateTokenPosition', { id: socket.id, x, y });
          if (movementData.drop) {
            startFromX = dmFromX;
            startFromY = dmFromY;
            finalMovedX = x;
            finalMovedY = y;
            pSelf.committedX = x;
            pSelf.committedY = y;
            syncWalkElevation('character', movedId || socket.id, pSelf, dmFromX, dmFromY, x, y, movedSize);
            const explicitDmFree = movementData.dmFreeMove !== undefined
              ? Boolean(movementData.dmFreeMove)
              : (movementData.deductMovement !== undefined ? !Boolean(movementData.deductMovement) : false);
            const shouldDeduct = sender.role === 'dm' ? !explicitDmFree : true;
            dmFreeMove = sender.role === 'dm' && explicitDmFree;
            if (shouldDeduct && myCombatant) {
              if (!myCombatant.turnResources) {
                myCombatant.turnResources = createTurnResources(pSelf.character || myCombatant, pSelf.activeEffects || []);
              }
              const pathRes = evaluatePathWithSurfaces('character', movedId || socket.id, pSelf, dmFromX, dmFromY, x, y, movedSize);
              const remFt = Number(myCombatant.turnResources.movement?.current) || 0;
              myCombatant.turnResources.movement.current = Math.max(0, remFt - pathRes.effectiveFeet);
              emitCombatStateScoped(io, state);
            }
          }
        }
      }
    } else if (sender.role === 'dm') {
      const resolveDmFreeFlag = () => {
        if (movementData.dmFreeMove !== undefined) return Boolean(movementData.dmFreeMove);
        if (movementData.deductMovement !== undefined) return !Boolean(movementData.deductMovement);
        return false;
      };
      const targetPlayerSocketId = state.players[movementData.id]
        ? movementData.id
        : Object.keys(state.players).find(k => state.players[k].character && state.players[k].character.id === movementData.id);
      if (targetPlayerSocketId && state.players[targetPlayerSocketId]) {
        const tp = state.players[targetPlayerSocketId];
        if (tp.committedX === undefined || tp.committedX === null) tp.committedX = tp.x ?? x;
        if (tp.committedY === undefined || tp.committedY === null) tp.committedY = tp.y ?? y;
        const fromX = tp.committedX ?? movementData.startX ?? tp.x ?? x;
        const fromY = tp.committedY ?? movementData.startY ?? tp.y ?? y;
        tp.x = x;
        tp.y = y;
        movedSize = tp.size || 50;
        io.emit('updateTokenPosition', { id: targetPlayerSocketId, x, y });
        if (tp.character) {
          movedType = 'character';
          movedId = tp.character.id;
        }
        if (movementData.drop) {
          startFromX = fromX;
          startFromY = fromY;
          finalMovedX = x;
          finalMovedY = y;
          dmFreeMove = resolveDmFreeFlag();
          tp.committedX = x;
          tp.committedY = y;
          syncWalkElevation('character', movedId || targetPlayerSocketId, tp, fromX, fromY, x, y, movedSize);
          if (state.combatState.active && !dmFreeMove) {
            const c = findCombatantByToken(targetPlayerSocketId) || (movedId ? findCombatantByToken(movedId) : null);
            if (c) {
              if (!c.turnResources) c.turnResources = createTurnResources(tp.character || c, tp.activeEffects || []);
              const pathRes = evaluatePathWithSurfaces('character', movedId || targetPlayerSocketId, tp, fromX, fromY, x, y, movedSize);
              c.turnResources.movement.current = Math.max(0, (Number(c.turnResources.movement?.current) || 0) - pathRes.effectiveFeet);
              emitCombatStateScoped(io, state);
            }
          }
        }
      } else if (state.markers[movementData.id]) {
        const tm = state.markers[movementData.id];
        if (tm.committedX === undefined || tm.committedX === null) tm.committedX = tm.x ?? x;
        if (tm.committedY === undefined || tm.committedY === null) tm.committedY = tm.y ?? y;
        const fromX = tm.committedX ?? movementData.startX ?? tm.x ?? x;
        const fromY = tm.committedY ?? movementData.startY ?? tm.y ?? y;
        tm.x = x;
        tm.y = y;
        movedSize = tm.size || 50;
        io.emit('updateTokenPosition', { id: movementData.id, x, y });
        movedType = 'marker';
        movedId = movementData.id;
        if (movementData.drop) {
          startFromX = fromX;
          startFromY = fromY;
          finalMovedX = x;
          finalMovedY = y;
          dmFreeMove = resolveDmFreeFlag();
          tm.committedX = x;
          tm.committedY = y;
          syncWalkElevation('marker', movedId, tm, fromX, fromY, x, y, movedSize);
          if (state.combatState.active && !dmFreeMove) {
            const c = findCombatantByToken(movementData.id);
            if (c) {
              if (!c.turnResources) c.turnResources = createTurnResources(tm, tm.activeEffects || []);
              const pathRes = evaluatePathWithSurfaces('marker', movedId, tm, fromX, fromY, x, y, movedSize);
              c.turnResources.movement.current = Math.max(0, (Number(c.turnResources.movement?.current) || 0) - pathRes.effectiveFeet);
              emitCombatStateScoped(io, state);
            }
          }
        }
      }
    }

    if (movementData.drop && movedType && movedId) {
      const movedEffs = getTokenActiveEffects(movedType, movedId);
      const movedPlayerHolder = movedType === 'character'
        ? (Object.values(state.players || {}).find(p => p?.character?.id === movedId || p?.id === movedId) || state.players[socket.id])
        : null;
      const movedEnt = movedType === 'marker'
        ? state.markers[movedId]
        : (movedPlayerHolder?.character || movedPlayerHolder || {});
      const movedAlt = movedType === 'marker'
        ? (Number(state.markers[movedId]?.altitude) || 0)
        : (Number(movedPlayerHolder?.altitude ?? movedPlayerHolder?.character?.altitude ?? 0) || 0);
      const movedCaps = getEntityFlightCapabilities(movedEnt || {}, movedEffs);
      const dropStartGround = getGroundElevationAt(
        (startFromX ?? finalMovedX) + movedSize / 2,
        (startFromY ?? finalMovedY) + movedSize / 2,
        scaledFog,
        { mode: 'walk', currentAltitude: movedAlt }
      );
      const isMovedFlying = Boolean((movedCaps?.canFly && movedAlt > dropStartGround) || movedCaps?.hasFlyingCondition);

      const dropPath = computePathMovementWithSurfaces({
        fromX: startFromX ?? finalMovedX,
        fromY: startFromY ?? finalMovedY,
        toX: finalMovedX,
        toY: finalMovedY,
        tokenSize: movedSize,
        gridSize,
        snapToGrid,
        surfaces: state.markers,
        altitude: movedAlt,
        isFlying: isMovedFlying
      });

      if (typeof triggerSurfaceEffectForToken === 'function') {
        for (const st of dropPath.spikeTriggers || []) {
          await triggerSurfaceEffectForToken(movedType, movedId, st.surface, {
            reason: 'move_per_cell',
            cellsMoved: st.cellsMoved
          });
        }
        const enterCandidates = new Map();
        for (const s of [...(dropPath.touchedSurfaces || []), ...(dropPath.destinationSurfaces || [])]) {
          if (s && s.id && s.triggerMode !== 'on_move_per_cell') {
            enterCandidates.set(s.id, s);
          }
        }
        for (const surf of enterCandidates.values()) {
          await triggerSurfaceEffectForToken(movedType, movedId, surf, {
            reason: 'on_enter'
          });
        }
      }

      if (state.combatState.active && startFromX !== null && startFromY !== null) {
        await processMovementOpportunityAttacks({
          moverType: movedType,
          moverId: movedId,
          startPos: { x: startFromX, y: startFromY, size: movedSize, altitude: movedAlt },
          endPos: { x: finalMovedX, y: finalMovedY, size: movedSize, altitude: movedAlt },
          forcedMovement: Boolean(movementData.forcedMovement),
          dmFreeMove
        });
      }

      if (typeof processAurasForTokenMove === 'function') {
        await processAurasForTokenMove(movedType, movedId, { triggerDepth: 0 });
      }
    }
  });
}

/**
 * Harita arka planı, ızgara, çizim, zar ve yedekleme socket olaylarını bağlar.
 */
function registerMapAndDrawingHandlers({ socket, io, state, persistence, combatEngine }) {
  socket.on('updateBg', (url) => {
    if (!isDmSocket(state, socket)) return;
    if (url && !isValidUrl(url)) return;
    state.mapBgUrl = url || '';
    io.emit('updateBg', state.mapBgUrl);
  });

  socket.on('updateMapGrid', (settings) => {
    if (!isDmSocket(state, socket)) return;
    if (!settings || typeof settings !== 'object') return;

    state.mapGridSettings = {
      ...state.mapGridSettings,
      enabled: settings.enabled !== undefined ? !!settings.enabled : state.mapGridSettings.enabled,
      size: settings.size !== undefined ? Math.max(10, Math.min(500, Number(settings.size) || 50)) : state.mapGridSettings.size,
      thickness: settings.thickness !== undefined ? Math.max(0.5, Math.min(20, Number(settings.thickness) || 1)) : state.mapGridSettings.thickness,
      color: typeof settings.color === 'string' ? settings.color : state.mapGridSettings.color,
      opacity: settings.opacity !== undefined ? Math.max(0, Math.min(1, Number(settings.opacity) ?? 0.35)) : state.mapGridSettings.opacity,
      style: ['solid', 'dashed', 'dotted'].includes(settings.style) ? settings.style : state.mapGridSettings.style,
      snapToGrid: settings.snapToGrid !== undefined ? !!settings.snapToGrid : state.mapGridSettings.snapToGrid,
      showCoordinates: settings.showCoordinates !== undefined ? !!settings.showCoordinates : state.mapGridSettings.showCoordinates
    };

    io.emit('mapGridUpdated', state.mapGridSettings);
  });

  socket.on('drawLine', (data) => {
    if (!data || typeof data !== 'object') return;

    const line = {
      playerId: socket.id,
      type: truncateStr(data.type || 'line', 20),
      x0: clampNumber(data.x0, -10000, 20000),
      y0: clampNumber(data.y0, -10000, 20000),
      x1: clampNumber(data.x1, -10000, 20000),
      y1: clampNumber(data.y1, -10000, 20000),
      width: clampNumber(data.width || data.lineWidth || 3, 1, 100),
      color: truncateStr(data.color || '#e74c3c', 35),
      fill: Boolean(data.fill)
    };

    state.drawHistory.push(line);
    if (state.drawHistory.length > MAX_DRAW_HISTORY) {
      state.drawHistory = state.drawHistory.slice(-MAX_DRAW_HISTORY);
    }

    socket.broadcast.emit('draw', line);
  });

  socket.on('undoDraw', () => {
    for (let i = state.drawHistory.length - 1; i >= 0; i--) {
      if (state.drawHistory[i].playerId === socket.id) {
        state.drawHistory.splice(i, 1);
        io.emit('drawHistory', state.drawHistory);
        break;
      }
    }
  });

  socket.on('requestClearAllDrawings', () => {
    if (!isDmSocket(state, socket)) return;
    state.drawHistory = [];
    io.emit('drawHistory', state.drawHistory);
    io.emit('clearDrawing');
  });

  socket.on('restoreDrawings', (items) => {
    if (!isDmSocket(state, socket)) return;
    if (!Array.isArray(items)) return;
    state.drawHistory = items.slice(0, MAX_DRAW_HISTORY).map(data => ({
      playerId: socket.id,
      type: truncateStr(data.type || 'line', 20),
      x0: clampNumber(data.x0, -10000, 20000),
      y0: clampNumber(data.y0, -10000, 20000),
      x1: clampNumber(data.x1, -10000, 20000),
      y1: clampNumber(data.y1, -10000, 20000),
      width: clampNumber(data.width || data.lineWidth || 3, 1, 100),
      color: truncateStr(data.color || '#e74c3c', 35),
      fill: Boolean(data.fill)
    }));
    io.emit('drawHistory', state.drawHistory);
  });

  socket.on('requestClearMyDrawings', () => {
    state.drawHistory = state.drawHistory.filter(line => line.playerId !== socket.id);
    io.emit('drawHistory', state.drawHistory);
  });

  socket.on('rollDice', (data) => {
    handleRollDiceEvent(io, state, socket, data);
  });

  socket.on('forceSave', async () => {
    if (!isDmSocket(state, socket)) return;
    await persistence.backupMapState();
    socket.emit('saveComplete');
  });

  socket.on('requestMapBackup', async () => {
    if (!isDmSocket(state, socket)) return;
    await persistence.backupMapState();
    socket.emit('backupCompleted', { success: true, timestamp: new Date().toLocaleTimeString('tr-TR') });
  });

  // === FOG OF WAR & DUVAR / İÇ MEKÂN YÖNETİMİ ===
  socket.on('updateFogState', (incoming) => {
    if (!isDmSocket(state, socket)) return;
    if (!incoming || typeof incoming !== 'object') return;
    const prev = state.fogState || normalizeFogState({});
    const merged = normalizeFogState({
      enabled: incoming.enabled !== undefined ? incoming.enabled : prev.enabled,
      shareVision: incoming.shareVision !== undefined ? incoming.shareVision : prev.shareVision,
      walls: incoming.walls !== undefined ? incoming.walls : prev.walls,
      interiors: incoming.interiors !== undefined ? incoming.interiors : prev.interiors,
      elevationZones: incoming.elevationZones !== undefined ? incoming.elevationZones : (prev.elevationZones || []),
      exploredPolygons: incoming.resetExplored
        ? []
        : (incoming.exploredPolygons !== undefined ? incoming.exploredPolygons : prev.exploredPolygons),
      refWidth: incoming.refWidth ?? prev.refWidth,
      refHeight: incoming.refHeight ?? prev.refHeight
    });
    state.fogState = merged;
    broadcastFogStateScoped(io, state, { resetExplored: Boolean(incoming.resetExplored) });
  });

  socket.on('toggleDoor', (payload = {}) => {
    if (!payload || typeof payload !== 'object' || !payload.wallId) return;
    if (!state.fogState || !Array.isArray(state.fogState.walls)) return;
    const wall = state.fogState.walls.find(w => w && String(w.id) === String(payload.wallId));
    if (!wall || (!wall.isDoor && !wall.isOpen && !wall.isLocked)) return;

    const isDm = isDmSocket(state, socket);
    const action = payload.action === 'toggle_lock' ? 'toggle_lock' : 'toggle_open';
    const scaledFog = scaleFogGeometryToMap(
      state.fogState,
      state.fogState.refWidth || 2000,
      state.fogState.refHeight || 1500
    );
    const scaledWall = (scaledFog.walls || []).find(w => w && String(w.id) === String(wall.id)) || wall;
    const midX = ((Number(scaledWall.x1) || 0) + (Number(scaledWall.x2) || 0)) / 2;
    const midY = ((Number(scaledWall.y1) || 0) + (Number(scaledWall.y2) || 0)) / 2;

    if (!isDm) {
      if (action === 'toggle_lock') {
        socket.emit('doorActionFeedback', {
          wallId: wall.id,
          ok: false,
          reasonCode: 'not_authorized',
          message: '🔒 Only the DM can lock or unlock doors.',
          x: midX,
          y: midY
        });
        return;
      }

      const p = state.players[socket.id];
      if (!p || p.x == null || p.y == null) return;
      if (payload.tokenId && String(payload.tokenId) !== String(socket.id) && String(payload.tokenId) !== String(p.character?.id || '')) {
        return;
      }

      const charId = p.character?.id || socket.id;
      const hp = p.character?.current_hp ?? p.character?.hp_current ?? p.hp;
      const ds = combatEngine?.getEntityDeathSaves
        ? combatEngine.getEntityDeathSaves('character', charId)
        : (p.character?.death_saves || p.death_saves || null);
      const dsStatus = String(ds?.status || '').toLowerCase();
      const effs = combatEngine?.getTokenActiveEffects
        ? combatEngine.getTokenActiveEffects('character', charId)
        : (p.activeEffects || p.character?.activeEffects || []);
      const BLOCK_DOOR_KEYS = new Set(['dead', 'downed', 'unconscious', 'paralyzed', 'stunned', 'incapacitated']);
      const isIncapacitated = Boolean(
        p.isDead ||
        (hp !== undefined && hp !== null && Number.isFinite(Number(hp)) && Number(hp) <= 0) ||
        ['dead', 'downed', 'stabilized'].includes(dsStatus) ||
        (Array.isArray(effs) && effs.some(e => {
          if (!e) return false;
          const k = String(e.key || resolveConditionKey(e) || '').toLowerCase();
          return BLOCK_DOOR_KEYS.has(k) || Boolean(e.effects?.unconscious || e.effects?.paralyzed || e.effects?.stunned || e.effects?.incapacitated);
        }))
      );
      if (isIncapacitated) {
        socket.emit('doorActionFeedback', {
          wallId: wall.id,
          ok: false,
          reasonCode: 'incapacitated',
          message: '🚫 Cannot operate doors while incapacitated or unconscious!',
          x: midX,
          y: midY
        });
        return;
      }

      const gridSize = state.mapGridSettings?.size || 50;
      const tSize = Math.max(10, Number(p.size) || gridSize);
      const cx = (Number(p.x) || 0) + tSize / 2;
      const cy = (Number(p.y) || 0) + tSize / 2;
      const distInfo = distancePointToSegment(cx, cy, scaledWall);
      if (distInfo.distance > gridSize * 1.5 + 2) {
        socket.emit('doorActionFeedback', {
          wallId: wall.id,
          ok: false,
          reasonCode: 'too_far',
          message: '🚪 Move closer to the door',
          x: midX,
          y: midY
        });
        return;
      }

      const tokenAlt = combatEngine?.getEntityAltitude
        ? combatEngine.getEntityAltitude('character', charId)
        : (Number(p.altitude ?? p.character?.altitude ?? 0) || 0);
      const doorElev = getGroundElevationAt(midX, midY, scaledFog, { mode: 'ground', currentAltitude: 0 });
      if (Math.abs(tokenAlt - doorElev) >= 10) {
        socket.emit('doorActionFeedback', {
          wallId: wall.id,
          ok: false,
          reasonCode: 'altitude_mismatch',
          message: '🚪 You are not on the same elevation as this door',
          x: midX,
          y: midY
        });
        return;
      }

      if (wall.isLocked) {
        socket.emit('doorActionFeedback', {
          wallId: wall.id,
          ok: false,
          reasonCode: 'locked',
          message: '🔒 This door is locked!',
          x: midX,
          y: midY
        });
        return;
      }

      wall.isDoor = true;
      wall.isOpen = !wall.isOpen;
    } else {
      wall.isDoor = true;
      if (action === 'toggle_lock') {
        wall.isLocked = !wall.isLocked;
        if (wall.isLocked) wall.isOpen = false;
      } else {
        wall.isOpen = !wall.isOpen;
        if (wall.isOpen) wall.isLocked = false;
      }
    }

    const actorName = isDm
      ? 'DM'
      : (state.players[socket.id]?.character?.name || state.players[socket.id]?.username || 'Player');

    broadcastFogStateScoped(io, state);
    broadcastDoorStateScoped(io, state, {
      wallId: wall.id,
      isDoor: true,
      isOpen: Boolean(wall.isOpen),
      isLocked: Boolean(wall.isLocked),
      action,
      actorName,
      byDm: isDm,
      x: midX,
      y: midY
    });

    if (persistence?.backupMapState) {
      Promise.resolve(persistence.backupMapState()).catch(() => {});
    }

    if (state.combatState.active && action === 'toggle_open' && typeof combatEngine?.emitCombatLog === 'function') {
      const verb = wall.isOpen ? 'opened' : 'closed';
      combatEngine.emitCombatLog({
        category: 'movement',
        summary: `🚪 ${actorName} ${verb} a door`,
        badge: isDm ? 'DM' : null,
        details: {
          actionName: wall.isOpen ? 'Door Opened' : 'Door Closed',
          rollType: 'auto',
          sideEffects: [`Door state: ${wall.isOpen ? 'Open' : 'Closed'}`]
        }
      });
    }
  });

  socket.on('toggleInteriorReveal', (payload) => {
    if (!isDmSocket(state, socket)) return;
    const id = typeof payload === 'string' ? payload : payload?.id;
    if (!id || !state.fogState || !Array.isArray(state.fogState.interiors)) return;
    const zone = state.fogState.interiors.find(z => z.id === id);
    if (!zone) return;
    zone.manuallyRevealed = (typeof payload === 'object' && payload.revealed !== undefined)
      ? Boolean(payload.revealed)
      : !zone.manuallyRevealed;
    broadcastFogStateScoped(io, state);
  });

  socket.on('getSavedMaps', async () => {
    if (persistence?.restoreSavedMaps && (!Array.isArray(state.savedMaps) || state.savedMaps.length === 0)) {
      await persistence.restoreSavedMaps();
    }
    socket.emit('savedMapsUpdated', state.savedMaps || []);
  });

  socket.on('saveMapPreset', async (rawMap) => {
    if (!isDmSocket(state, socket)) return;
    if (!rawMap || typeof rawMap !== 'object') return;
    if (!persistence?.saveMapPresetRecord) return;
    const { record, savedToSupabase } = await persistence.saveMapPresetRecord(rawMap);
    io.emit('savedMapsUpdated', state.savedMaps || []);
    socket.emit('mapPresetSaved', { success: true, map: record, savedToSupabase });
  });

  socket.on('deleteMapPreset', async (mapId) => {
    if (!isDmSocket(state, socket)) return;
    if (!mapId || !persistence?.deleteMapPresetRecord) return;
    await persistence.deleteMapPresetRecord(mapId);
    io.emit('savedMapsUpdated', state.savedMaps || []);
  });

  socket.on('applyMapPreset', async (payload) => {
    if (!isDmSocket(state, socket)) return;
    const targetId = typeof payload === 'string' ? payload : payload?.id;
    const preset = (targetId && (state.savedMaps || []).find(m => m.id === targetId))
      || (typeof payload === 'object' && payload ? payload : null);
    if (!preset) return;

    const bgUrl = String(preset.background_url ?? preset.backgroundUrl ?? '').trim();
    state.mapBgUrl = (bgUrl && (isValidUrl(bgUrl) || bgUrl.startsWith('/'))) ? bgUrl : '';

    const gs = preset.grid_settings || preset.gridSettings;
    if (gs && typeof gs === 'object') {
      state.mapGridSettings = {
        ...state.mapGridSettings,
        enabled: gs.enabled !== undefined ? !!gs.enabled : state.mapGridSettings.enabled,
        size: gs.size !== undefined ? clampNumber(gs.size, 10, 500) : state.mapGridSettings.size,
        thickness: gs.thickness !== undefined ? clampNumber(gs.thickness, 0.5, 20) : state.mapGridSettings.thickness,
        color: typeof gs.color === 'string' ? gs.color : state.mapGridSettings.color,
        opacity: gs.opacity !== undefined ? clampNumber(gs.opacity, 0, 1) : state.mapGridSettings.opacity,
        style: ['solid', 'dashed', 'dotted'].includes(gs.style) ? gs.style : state.mapGridSettings.style,
        snapToGrid: gs.snapToGrid !== undefined ? !!gs.snapToGrid : state.mapGridSettings.snapToGrid,
        showCoordinates: gs.showCoordinates !== undefined ? !!gs.showCoordinates : state.mapGridSettings.showCoordinates
      };
    }

    const refW = clampNumber(preset.ref_width ?? preset.refWidth ?? state.fogState?.refWidth ?? 2000, 200, 10000) || 2000;
    const refH = clampNumber(preset.ref_height ?? preset.refHeight ?? state.fogState?.refHeight ?? 1500, 200, 10000) || 1500;
    const presetElevs = Array.isArray(preset.elevationZones)
      ? preset.elevationZones
      : (Array.isArray(preset.elevation_zones)
        ? preset.elevation_zones
        : (Array.isArray(gs?._elevationZones) ? gs._elevationZones : []));
    state.fogState = normalizeFogState({
      enabled: Boolean(preset.fog_enabled ?? preset.fogEnabled ?? state.fogState?.enabled),
      shareVision: state.fogState?.shareVision !== undefined ? state.fogState.shareVision : true,
      walls: Array.isArray(preset.walls) ? preset.walls : [],
      interiors: Array.isArray(preset.interiors) ? preset.interiors : [],
      elevationZones: presetElevs,
      exploredPolygons: [],
      refWidth: refW,
      refHeight: refH
    }, refW, refH);

    const presetSurfaces = deduplicateSurfacesById([
      ...(Array.isArray(gs?._surfaces) ? gs._surfaces : []),
      ...(Array.isArray(preset.surfaces) ? preset.surfaces : [])
    ]);
    if (presetSurfaces.length > 0) {
      // Aynı ID'li yüzeylerin haritada yinelenmesini önle (id bazlı tekilleştirme)
      presetSurfaces.forEach(surf => {
        const existing = state.markers[surf.id] || null;
        const rec = toTerrainMarkerRecord(surf, existing);
        if (!rec) return;
        state.markers[surf.id] = rec;
        if (existing) {
          emitMarkerEventScoped(io, state, 'updateMarkerData', rec);
        } else {
          emitMarkerEventScoped(io, state, 'newMarker', rec);
        }
      });
    }

    io.emit('updateBg', state.mapBgUrl);
    io.emit('mapGridUpdated', state.mapGridSettings);
    broadcastFogStateScoped(io, state, { resetExplored: true });
    io.emit('logMessage', {
      message: `🗺️ DM loaded map "${truncateStr(preset.name || 'Map', 60)}"!`,
      color: '#38bdf8'
    });

    if (persistence?.backupMapState) {
      await persistence.backupMapState();
    }
  });

  // DM BG3 Zemin Yüzeyi Oluşturma / Güncelleme / Silme (Memory-First + Element Tepkimesi)
  socket.on('createSurface', async (rawSurface) => {
    if (!isDmSocket(state, socket)) return;
    if (!rawSurface || typeof rawSurface !== 'object') return;
    const normInput = { ...rawSurface };
    if (normInput.elevationFt === undefined && normInput.altitude === undefined && state.fogState) {
      const scaled = scaleFogGeometryToMap(state.fogState, state.fogState.refWidth || 2000, state.fogState.refHeight || 1500);
      const tmp = normalizeSurfaceRecord(normInput);
      if (tmp) {
        normInput.elevationFt = getGroundElevationAt(tmp.cx, tmp.cy, scaled, { mode: 'walk', currentAltitude: 0 });
      }
    }
    const norm = normalizeSurfaceRecord(normInput);
    if (!norm) return;
    const markerRec = toTerrainMarkerRecord(norm);
    state.markers[norm.id] = markerRec;
    emitMarkerEventScoped(io, state, 'newMarker', markerRec);
    io.emit('logMessage', {
      message: `${norm.icon} [SURFACE]: DM placed "${norm.name}" (${norm.durationRounds > 0 ? `${norm.durationRounds} Rounds` : 'Permanent'}).`,
      color: norm.strokeColor || '#f97316'
    });
    if (combatEngine?.applySurfaceElementalReactionsAtPoint) {
      await combatEngine.applySurfaceElementalReactionsAtPoint({
        x: norm.cx,
        y: norm.cy,
        points: norm.points,
        radiusPx: norm.radiusPx || Math.max(norm.width, norm.height) / 2,
        surfaceType: norm.surfaceType,
        damageType: norm.damageType,
        extinguishWater: norm.surfaceType === 'water',
        elevationFt: norm.elevationFt,
        excludeSurfaceId: norm.id,
        isTriggeredEffect: false
      });
    }
    if (persistence?.backupMapState) {
      Promise.resolve(persistence.backupMapState()).catch(() => {});
    }
  });

  socket.on('updateSurface', (rawUpdate) => {
    if (!isDmSocket(state, socket)) return;
    if (!rawUpdate || typeof rawUpdate !== 'object' || !rawUpdate.id) return;
    const existing = state.markers[rawUpdate.id];
    if (!existing || existing.objectType !== 'terrain') return;
    const curNorm = normalizeSurfaceRecord(existing);
    const merged = normalizeSurfaceRecord({
      ...curNorm,
      ...rawUpdate,
      id: existing.id
    });
    if (!merged) return;
    const updatedRec = toTerrainMarkerRecord(merged, existing);
    state.markers[existing.id] = updatedRec;
    emitMarkerEventScoped(io, state, 'updateMarkerData', updatedRec);
    if (persistence?.backupMapState) {
      Promise.resolve(persistence.backupMapState()).catch(() => {});
    }
  });

  socket.on('deleteSurface', (surfaceId) => {
    if (!isDmSocket(state, socket)) return;
    const sid = typeof surfaceId === 'string' ? surfaceId : surfaceId?.id;
    if (!sid || !state.markers[sid] || state.markers[sid].objectType !== 'terrain') return;
    const concId = state.markers[sid].objectConfig?.linkedConcentrationId || null;
    const sName = state.markers[sid].name || 'Surface';
    delete state.markers[sid];
    io.emit('removeMarker', sid);
    if (concId && combatEngine?.checkAndCleanupOrphanedConcentration) {
      combatEngine.checkAndCleanupOrphanedConcentration(concId, 'Surface removed by DM');
    }
    io.emit('logMessage', {
      message: `🗑️ [SURFACE REMOVED]: "${sName}" was cleared from the map.`,
      color: '#94a3b8'
    });
    if (persistence?.backupMapState) {
      Promise.resolve(persistence.backupMapState()).catch(() => {});
    }
  });
}

/**
 * İnisiyatif takibi ve cansız obje tetikleme socket olaylarını bağlar.
 */
function registerCombatHandlers({ socket, io, state, combatEngine, persistence }) {
  const {
    emitCombatLog,
    getTokenActiveEffects,
    applyStatusEffectToTarget,
    removeStatusEffectFromTarget,
    startConcentration,
    breakConcentration,
    checkConcentrationOnDamage,
    getCombatantConcentration,
    standUpFromProne,
    getEntityDeathSaves,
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
    handleExplosiveMarkerDeath,
    handleAuraMarkerPulse,
    handleTerrainHazardPulse,
    handleSpawnerTrigger,
    clearPendingReactions,
    updateEntityReactionPreferences,
    setCombatReactionMode,
    resolveReactionDecision,
    dmForceSkipReaction,
    dmRechargeItemAbilities,
    processMovementOpportunityAttacks,
    processAurasForTokenMove,
    syncAllActiveAuraSummaries,
    getEntityAltitude,
    getEntityGroundElevation,
    setEntityAltitudeInMemory,
    applyFallDamageToEntity,
    resolveFallingFromFlight,
    syncCombatantResourcesAfterConditionChange,
    triggerSurfaceEffectForToken
  } = combatEngine;

  function syncCommittedPositionsOnCombatStart() {
    Object.values(state.players).forEach(p => {
      if (p) {
        p.committedX = p.x;
        p.committedY = p.y;
      }
    });
    Object.values(state.markers).forEach(m => {
      if (m) {
        m.committedX = m.x;
        m.committedY = m.y;
      }
    });
  }

  function findCombatantEntry(combatantId) {
    if (!state.combatState.active || !Array.isArray(state.combatState.combatants)) return null;
    if (!combatantId) return state.combatState.combatants[state.combatState.currentTurnIndex] || null;
    const key = String(combatantId);
    return state.combatState.combatants.find(
      c => String(c.id) === key || (c.characterId && String(c.characterId) === key)
    ) || null;
  }

  function isPlayerOwnerOfCombatant(combatant) {
    const sender = state.players[socket.id];
    if (!sender || !combatant || combatant.isMarker) return false;
    if (String(combatant.id) === String(socket.id)) return true;
    if (sender.character?.id && combatant.characterId && String(sender.character.id) === String(combatant.characterId)) {
      return true;
    }
    return false;
  }

  function getCombatantPositionAndSize(combatant) {
    if (!combatant) return { x: 100, y: 100, size: 50 };
    if (combatant.isMarker) {
      const m = state.markers[combatant.id];
      return { x: m?.x ?? 100, y: m?.y ?? 100, size: m?.size ?? 50 };
    }
    const p = state.players[combatant.id] || Object.values(state.players).find(
      pl => pl.character && combatant.characterId && String(pl.character.id) === String(combatant.characterId)
    );
    return { x: p?.x ?? 100, y: p?.y ?? 100, size: p?.size ?? 50 };
  }

  socket.on('getCombatState', () => {
    emitCombatStateScoped(io, state, socket);
  });

  socket.on('startCombat', async () => {
    if (!isDmSocket(state, socket)) return;
    syncCommittedPositionsOnCombatStart();
    syncAllActiveAuraSummaries();
    state.combatState.combatants = calculateInitiativeForCombat();
    state.combatState.active = true;
    state.combatState.round = 1;
    state.combatState.currentTurnIndex = 0;
    if (state.combatState.strictRules === undefined) {
      state.combatState.strictRules = true;
    }
    if (state.combatState.combatants[0]) {
      await processCombatantTurnStart(state.combatState.combatants[0]);
    }
    emitCombatStateScoped(io, state);
    emitCombatStartedScoped(io, state, { round: state.combatState.round, combatants: state.combatState.combatants });
  });

  socket.on('endCombat', () => {
    if (!isDmSocket(state, socket)) return;
    clearPendingReactions?.('combat_end');
    state.combatState.active = false;
    state.combatState.currentTurnIndex = 0;
    state.combatState.round = 1;
    state.combatState.combatants = [];
    emitCombatStateScoped(io, state);
    io.emit('combatEnded');
  });

  socket.on('toggleCombat', async () => {
    if (!isDmSocket(state, socket)) return;
    if (state.combatState.active) {
      clearPendingReactions?.('combat_end');
      state.combatState.active = false;
      state.combatState.currentTurnIndex = 0;
      state.combatState.round = 1;
      state.combatState.combatants = [];
      emitCombatStateScoped(io, state);
      io.emit('combatEnded');
    } else {
      syncCommittedPositionsOnCombatStart();
      syncAllActiveAuraSummaries();
      state.combatState.combatants = calculateInitiativeForCombat();
      state.combatState.active = true;
      state.combatState.round = 1;
      state.combatState.currentTurnIndex = 0;
      if (state.combatState.strictRules === undefined) {
        state.combatState.strictRules = true;
      }
      if (state.combatState.combatants[0]) {
        await processCombatantTurnStart(state.combatState.combatants[0]);
      }
      emitCombatStateScoped(io, state);
      emitCombatStartedScoped(io, state, { round: state.combatState.round, combatants: state.combatState.combatants });
    }
  });

  socket.on('nextCombatTurn', async () => {
    if (!isDmSocket(state, socket)) return;
    await advanceCombatTurn();
  });

  socket.on('endMyTurn', async () => {
    if (!state.combatState.active || !state.combatState.combatants.length) return;
    const activeCombatant = state.combatState.combatants[state.combatState.currentTurnIndex];
    if (!isDmSocket(state, socket) && !isPlayerOwnerOfCombatant(activeCombatant)) {
      socket.emit('turnResourceError', { message: '⏳ Only the active player or the DM can end the turn!' });
      return;
    }
    await advanceCombatTurn();
  });

  socket.on('prevCombatTurn', () => {
    if (!isDmSocket(state, socket)) return;
    if (!state.combatState.active || !state.combatState.combatants.length) return;

    if (state.combatState.currentTurnIndex > 0) {
      state.combatState.currentTurnIndex -= 1;
    } else if (state.combatState.round > 1) {
      state.combatState.round -= 1;
      state.combatState.currentTurnIndex = state.combatState.combatants.length - 1;
    }
    emitCombatStateScoped(io, state);
  });




  socket.on('setCombatTurn', async (index) => {
    if (!isDmSocket(state, socket)) return;
    if (!state.combatState.active || !state.combatState.combatants.length) return;
    const safeIdx = clampNumber(index, 0, state.combatState.combatants.length - 1);

    const currentCombatant = state.combatState.combatants[state.combatState.currentTurnIndex];
    const indexChanged = safeIdx !== state.combatState.currentTurnIndex;
    if (currentCombatant && indexChanged) {
      await processCombatantTurnEnd(currentCombatant);
    }

    state.combatState.currentTurnIndex = safeIdx;
    const targetCombatant = state.combatState.combatants[safeIdx];
    if (targetCombatant && indexChanged) {
      await processCombatantTurnStart(targetCombatant);
    }
    emitCombatStateScoped(io, state);

    if (targetCombatant && targetCombatant.isMarker) {
      const m = state.markers[targetCombatant.id];
      if (m && m.objectType === 'aura' && m.hp !== null && m.hp > 0) {
        await handleAuraMarkerPulse(targetCombatant.id);
      }
      if (m && m.objectType === 'spawner' && m.hp !== null && m.hp > 0 && !m.isBroken) {
        await handleSpawnerTrigger(targetCombatant.id);
      }
      if (m && m.objectType === 'terrain') {
        await handleTerrainHazardPulse(targetCombatant.id);
      }
    }
  });

  socket.on('rerollCombatInitiative', async () => {
    if (!isDmSocket(state, socket)) return;
    if (!state.combatState.active) return;
    state.combatState.combatants = calculateInitiativeForCombat();
    state.combatState.currentTurnIndex = 0;
    if (state.combatState.combatants[0]) {
      await processCombatantTurnStart(state.combatState.combatants[0]);
    }
    emitCombatStateScoped(io, state);
  });

  socket.on('toggleCombatStrictRules', (enabled) => {
    if (!isDmSocket(state, socket)) return;
    state.combatState.strictRules = enabled !== undefined ? Boolean(enabled) : !(state.combatState.strictRules !== false);
    emitCombatStateScoped(io, state);
    io.emit('logMessage', {
      message: state.combatState.strictRules
        ? '🔒 [DM Rule]: Strict BG3 Rules ENABLED (action and movement budgets enforced).'
        : '🕊️ [DM Rule]: Free Mode ENABLED (all resource and movement limits lifted).',
      color: state.combatState.strictRules ? '#f59e0b' : '#34d399'
    });
  });

  socket.on('dmAdjustTurnResources', async (data = {}) => {
    if (!isDmSocket(state, socket)) return;
    if (!state.combatState.active || !state.combatState.combatants.length) return;
    const combatant = findCombatantEntry(data.combatantId);
    if (!combatant) return;

    if (!combatant.turnResources) {
      const liveEnt = resolveLiveEntityForCombatant(combatant) || combatant;
      combatant.turnResources = createTurnResources(liveEnt, combatant.activeEffects || []);
    }

    const tr = combatant.turnResources;
    const mode = String(data.mode || 'adjust');
    let toastMsg = '';
    let toastIcon = '✨';
    let logText = '';

    if (mode === 'reset_turn') {
      await processCombatantTurnStart(combatant, { resourcesOnly: true });
      toastMsg = 'DM refreshed all your turn resources!';
      toastIcon = '🔄';
      logText = `🔄 [DM Resource]: Refreshed all turn resources for ${combatant.name}.`;
    } else if (mode === 'fill_movement') {
      const maxMove = Math.max(0, Number(tr.movement?.max) || 30);
      tr.movement.current = Math.max(Number(tr.movement?.current) || 0, maxMove);
      toastMsg = `DM refilled your Movement (${tr.movement.current} ft)!`;
      toastIcon = '👣';
      logText = `👣 [DM Kaynak]: ${combatant.name} hareketi dolduruldu (${tr.movement.current} ft).`;
    } else if (mode === 'set_common_override') {
      if (data.cunningAction !== undefined) {
        const enabled = Boolean(data.cunningAction);
        const nextOv = { ...(tr.commonActionOverrides || {}) };
        if (enabled) {
          nextOv.dash = 'bonus_action';
          nextOv.disengage = 'bonus_action';
          nextOv.hide = 'bonus_action';
        } else {
          delete nextOv.dash;
          delete nextOv.disengage;
          delete nextOv.hide;
        }
        tr.commonActionOverrides = normalizeCommonActionOverrides(nextOv);
        combatant.common_action_overrides = tr.commonActionOverrides;
        toastMsg = enabled ? 'DM enabled Cunning Action (Dash/Disengage/Hide = Bonus Action)!' : 'DM disabled Cunning Action.';
        toastIcon = '⚡';
        logText = `⚡ [DM Resource]: Updated Common Action costs for ${combatant.name}.`;
      } else if (data.actionId && COMMON_ACTIONS[data.actionId]) {
        const nextOv = { ...(tr.commonActionOverrides || {}) };
        if (data.actionCost) nextOv[data.actionId] = normalizeActionCost(data.actionCost);
        else delete nextOv[data.actionId];
        tr.commonActionOverrides = normalizeCommonActionOverrides(nextOv);
        combatant.common_action_overrides = tr.commonActionOverrides;
        logText = `⚡ [DM Resource]: Updated ${COMMON_ACTIONS[data.actionId].name} cost for ${combatant.name}.`;
      }
      const liveEnt = resolveLiveEntityForCombatant(combatant);
      if (liveEnt) {
        liveEnt.common_action_overrides = { ...(tr.commonActionOverrides || {}) };
      }
    } else if (mode === 'set' || mode === 'adjust') {
      const resKey = ['action', 'bonusAction', 'reaction', 'movement'].includes(data.resource) ? data.resource : null;
      if (!resKey || !tr[resKey]) return;

      const prevVal = Number(tr[resKey].current) || 0;
      const nextVal = mode === 'set'
        ? Math.max(0, Math.min(999, parseInt(data.value, 10) || 0))
        : Math.max(0, Math.min(999, prevVal + (parseInt(data.delta, 10) || 0)));
      tr[resKey].current = nextVal;

      const diff = nextVal - prevVal;
      const labelMap = {
        action: 'Action',
        bonusAction: 'Bonus Action',
        reaction: 'Reaction',
        movement: 'ft hareket'
      };
      const iconMap = {
        action: '🟢',
        bonusAction: '🔶',
        reaction: '🟣',
        movement: '👣'
      };
      toastIcon = iconMap[resKey] || '✨';
      if (diff > 0) {
        toastMsg = resKey === 'movement'
          ? `DM sana +${diff} ft hareket ekledi`
          : `DM sana +${diff} ${labelMap[resKey]} ekledi`;
      } else if (diff < 0) {
        toastMsg = resKey === 'movement'
          ? `DM reduced your Movement by ${diff} ft`
          : `DM deducted ${diff} ${labelMap[resKey]}`;
      }
      logText = `${toastIcon} [DM Kaynak]: ${combatant.name} → ${labelMap[resKey]}: ${nextVal} / ${tr[resKey].max}`;
    }

    emitCombatStateScoped(io, state);
    if (logText) {
      io.emit('logMessage', { message: logText, color: '#fbbf24' });
    }
    if (toastMsg && !combatant.isMarker) {
      const targetPlayer = Object.values(state.players).find(
        p => p.id === combatant.id || (p.character && combatant.characterId && String(p.character.id) === String(combatant.characterId))
      );
      if (targetPlayer?.id) {
        io.to(targetPlayer.id).emit('turnResourceNotification', {
          message: toastMsg,
          icon: toastIcon,
          color: '#fbbf24'
        });
      }
    }
  });

  socket.on('consumeCombatResource', (data = {}) => {
    if (!state.combatState.active || !state.combatState.combatants.length) return;
    const combatant = findCombatantEntry(data.combatantId);
    if (!combatant) return;

    const isDm = isDmSocket(state, socket);
    const activeCombatant = state.combatState.combatants[state.combatState.currentTurnIndex];
    const costNorm = normalizeActionCost(data.actionCost);

    if (!isDm) {
      if (!isPlayerOwnerOfCombatant(combatant)) return;
      if (costNorm !== 'reaction' && activeCombatant && activeCombatant.id !== combatant.id) {
        socket.emit('turnResourceError', { message: '⏳ It is not your turn!' });
        return;
      }
    }

    if (!combatant.turnResources) {
      const liveEnt = resolveLiveEntityForCombatant(combatant) || combatant;
      combatant.turnResources = createTurnResources(liveEnt, combatant.activeEffects || []);
    }

    const spendRes = applyActionSpend(combatant.turnResources, {
      actionCost: costNorm,
      isWeaponAutoAction: Boolean(data.isWeaponAutoAction),
      isWeaponAbility: Boolean(data.isWeaponAbility),
      isOffHandAttack: Boolean(data.isOffHandAttack),
      isCommonAction: Boolean(data.isCommonAction),
      commonActionId: data.commonActionId || null,
      attackType: data.attackType || 'physical',
      actionNature: data.actionNature || 'damage',
      consumesSpellSlot: Boolean(data.consumesSpellSlot)
    }, {
      isDm,
      strictRules: state.combatState.strictRules !== false
    });

    if (!spendRes.consumed && spendRes.reason) {
      socket.emit('turnResourceError', { message: `🚫 ${spendRes.reason}` });
      return;
    }

    if (spendRes.wasOverride) {
      const actName = truncateStr(String(data.actionName || 'Action'), 60);
      const locks = combatant.turnResources?.conditionLocks;
      if (spendRes.reasonCode === 'condition_locked' && locks?.reasons?.length) {
        const lockLabels = locks.reasons.map(r => r.label).join(', ');
        io.emit('logMessage', {
          message: `⚠️ [DM Condition Override]: ${combatant.name} used "${actName}" via DM Override despite being locked (${lockLabels})!`,
          color: '#f59e0b'
        });
      } else {
        io.emit('logMessage', {
          message: `⚠️ [DM Override]: ${combatant.name} used "${actName}" without remaining resource!`,
          color: '#f59e0b'
        });
      }
    }

    emitCombatStateScoped(io, state);
  });

  socket.on('executeCommonAction', async (data = {}) => {
    const actionId = String(data?.actionId || '').trim().toLowerCase();
    const actionDef = COMMON_ACTIONS[actionId];
    if (!actionDef) return;

    if (!state.combatState.active || !state.combatState.combatants.length) {
      socket.emit('turnResourceError', { message: '⚔️ Common Actions are used while Combat Mode is active.' });
      return;
    }

    const combatant = findCombatantEntry(data.combatantId);
    if (!combatant) return;

    const isDm = isDmSocket(state, socket);
    const activeCombatant = state.combatState.combatants[state.combatState.currentTurnIndex];
    const effectiveCost = getEffectiveCommonActionCost(actionId, combatant);

    if (!isDm) {
      if (!isPlayerOwnerOfCombatant(combatant)) return;
      if (effectiveCost !== 'reaction' && activeCombatant && activeCombatant.id !== combatant.id) {
        socket.emit('turnResourceError', { message: '⏳ It is not your turn!' });
        return;
      }
    }

    if (!combatant.turnResources) {
      const liveEnt = resolveLiveEntityForCombatant(combatant) || combatant;
      combatant.turnResources = createTurnResources(liveEnt, combatant.activeEffects || []);
    }

    const spendRes = applyActionSpend(combatant.turnResources, {
      actionCost: effectiveCost,
      isCommonAction: true,
      commonActionId: actionId
    }, {
      isDm,
      strictRules: state.combatState.strictRules !== false
    });

    if (!spendRes.consumed && effectiveCost !== 'free' && spendRes.reason) {
      socket.emit('turnResourceError', { message: `🚫 ${spendRes.reason}` });
      return;
    }

    const overrideTag = spendRes.wasOverride ? ' [DM Override]' : '';
    const liveEntity = resolveLiveEntityForCombatant(combatant) || combatant;
    const actorType = combatant.isMarker ? 'marker' : 'character';
    const actorId = combatant.isMarker ? combatant.id : (combatant.characterId || combatant.id);

    if (actionId === 'dash') {
      const addFt = computeEffectiveTurnSpeed(liveEntity, combatant.activeEffects || []);
      combatant.turnResources.movement.current = Math.max(0, (Number(combatant.turnResources.movement?.current) || 0) + addFt);
      io.emit('commonActionFeedback', { targetType: actorType, targetId: actorId, text: `💨 +${addFt} ft (Dash)`, color: '#38bdf8' });
      io.emit('logMessage', {
        message: `💨 [Dash]${overrideTag}: ${combatant.name} gained +${addFt} ft Movement (Total: ${combatant.turnResources.movement.current} ft).`,
        color: '#38bdf8'
      });
    } else if (actionId === 'disengage') {
      applyStatusEffectToTarget(actorType, actorId, {
        id: 'bg3_ca_disengaged',
        name: 'Disengaged',
        icon: '🏃',
        color: '#38bdf8',
        category: 'buff',
        duration: 1,
        expiresOn: 'turn_end',
        description: 'Movement does not provoke Opportunity Attacks until end of turn.',
        effects: { disengaged: true }
      });
      io.emit('commonActionFeedback', { targetType: actorType, targetId: actorId, text: '🏃 Disengaged', color: '#38bdf8' });
      io.emit('logMessage', {
        message: `🏃 [Disengage]${overrideTag}: ${combatant.name} will not provoke Opportunity Attacks until end of turn.`,
        color: '#38bdf8'
      });
    } else if (actionId === 'dodge') {
      applyStatusEffectToTarget(actorType, actorId, {
        id: 'bg3_ca_dodging',
        name: 'Dodging',
        icon: '🛡️',
        color: '#60a5fa',
        category: 'buff',
        duration: 1,
        expiresOn: 'next_turn_start',
        description: 'Incoming attack rolls have Disadvantage until your next turn.',
        effects: { dodging: true, imposeDisadvantageOnAttackers: true }
      });
      io.emit('commonActionFeedback', { targetType: actorType, targetId: actorId, text: '🛡️ Dodging', color: '#60a5fa' });
      io.emit('logMessage', {
        message: `🛡️ [Dodge]${overrideTag}: ${combatant.name} is Dodging — incoming attacks have Disadvantage until next turn!`,
        color: '#60a5fa'
      });
    } else if (actionId === 'hide') {
      const effDex = liveEntity.effectiveStats?.effectiveAbilities?.dex ?? liveEntity.dex ?? liveEntity.stats?.dex ?? 10;
      const skillList = liveEntity.skill_proficiencies ?? liveEntity.skillProficiencies ?? [];
      const hasStealthProf = Array.isArray(skillList) && skillList.some(s => String(s || '').toLowerCase() === 'stealth');
      const prof = hasStealthProf ? getProficiencyBonus(liveEntity.level || 1) : 0;
      const stealthMod = getAbilityModifier(effDex) + prof;
      const hasStealthDisadv = Boolean(liveEntity.effectiveStats?.stealthDisadvantage);
      const roll = hasStealthDisadv ? rollDisadvantage(1, 20) : rollDie(1, 20);
      const total = roll + stealthMod;
      applyStatusEffectToTarget(actorType, actorId, {
        id: 'bg3_ca_hidden',
        name: 'Gizli (Hidden)',
        icon: '🥷',
        color: '#a855f7',
        category: 'buff',
        duration: null,
        description: `Stealth (${total}). Ends automatically when attacking.`,
        effects: { hidden: true, advantageOnAttacks: true }
      });
      io.emit('commonActionFeedback', { targetType: actorType, targetId: actorId, text: `🥷 Gizli (${total})`, color: '#c084fc' });
      io.emit('logMessage', {
        message: `🥷 [Hide]${overrideTag}: ${combatant.name} Stealth (DEX): ${total} (Roll: ${roll}${stealthMod >= 0 ? `+${stealthMod}` : stealthMod}${hasStealthDisadv ? ' • Armor Disadvantage' : ''}) — Hidden!`,
        color: '#c084fc'
      });
    } else if (actionId === 'shove') {
      const tgt = data.target || {};
      const tgtType = tgt.type === 'marker' ? 'marker' : 'character';
      const tgtId = String(tgt.id || '');
      if (!tgtId) return;

      let defenderEntity = null;
      let defenderPos = null;
      let defenderSocketOrMarkerId = tgtId;

      if (tgtType === 'marker' && state.markers[tgtId]) {
        const mDef = state.markers[tgtId];
        defenderEntity = mDef;
        defenderPos = { x: mDef.x ?? 100, y: mDef.y ?? 100, size: mDef.size ?? 50 };
      } else {
        const pEntry = Object.entries(state.players).find(
          ([sid, pl]) => sid === tgtId || (pl.character && String(pl.character.id) === tgtId)
        );
        if (pEntry) {
          const [sid, pl] = pEntry;
          defenderSocketOrMarkerId = sid;
          defenderEntity = pl.character || {};
          defenderPos = { x: pl.x ?? 100, y: pl.y ?? 100, size: pl.size ?? 50 };
        }
      }

      if (!defenderEntity || !defenderPos) return;
      const attackerPos = getCombatantPositionAndSize(combatant);
      const shoveRes = computeShoveOutcome({
        attackerEntity: liveEntity,
        defenderEntity,
        attackerPos,
        defenderPos,
        gridSize: state.mapGridSettings?.size || 50,
        snapToGrid: Boolean(state.mapGridSettings?.snapToGrid),
        fogState: state.fogState,
        mapWidth: state.fogState?.refWidth || 2000,
        mapHeight: state.fogState?.refHeight || 1500
      });

      const defName = defenderEntity.name || 'Target';
      if (shoveRes.success) {
        if (tgtType === 'marker' && state.markers[defenderSocketOrMarkerId]) {
          state.markers[defenderSocketOrMarkerId].x = shoveRes.newX;
          state.markers[defenderSocketOrMarkerId].y = shoveRes.newY;
          state.markers[defenderSocketOrMarkerId].committedX = shoveRes.newX;
          state.markers[defenderSocketOrMarkerId].committedY = shoveRes.newY;
        } else if (state.players[defenderSocketOrMarkerId]) {
          state.players[defenderSocketOrMarkerId].x = shoveRes.newX;
          state.players[defenderSocketOrMarkerId].y = shoveRes.newY;
          state.players[defenderSocketOrMarkerId].committedX = shoveRes.newX;
          state.players[defenderSocketOrMarkerId].committedY = shoveRes.newY;
        }
        io.emit('updateTokenPosition', { id: defenderSocketOrMarkerId, x: shoveRes.newX, y: shoveRes.newY });
        io.emit('commonActionFeedback', {
          targetType: tgtType,
          targetId: tgtId,
          text: `🫸 Shoved! (${shoveRes.actualCells} Cells)`,
          color: '#fb923c'
        });
        io.emit('logMessage', {
          message: `🫸 [Shove]${overrideTag}: ${combatant.name} Athletics ${shoveRes.atkTotal} (${shoveRes.atkRoll}${shoveRes.atkMod >= 0 ? `+${shoveRes.atkMod}` : shoveRes.atkMod}) vs ${defName} ${shoveRes.defSkill} ${shoveRes.defTotal} → SUCCESS! Shoved ${defName} ${shoveRes.actualCells} cell(s)${shoveRes.blockedByWall ? ' (🧱 stopped by wall)' : ''}.`,
          color: '#fb923c'
        });
      } else {
        io.emit('commonActionFeedback', {
          targetType: tgtType,
          targetId: tgtId,
          text: '🛡️ Resisted Shove!',
          color: '#94a3b8'
        });
        io.emit('logMessage', {
          message: `🫸 [Shove]${overrideTag}: ${combatant.name} Athletics ${shoveRes.atkTotal} vs ${defName} ${shoveRes.defSkill} ${shoveRes.defTotal} → FAILED!`,
          color: '#94a3b8'
        });
      }
    } else if (actionId === 'help') {
      const tgt = data.target || {};
      const tgtType = tgt.type === 'marker' ? 'marker' : 'character';
      const tgtId = String(tgt.id || '');
      if (!tgtId) return;

      const allyDs = getEntityDeathSaves(tgtType, tgtId);
      const allyName = tgtType === 'marker'
        ? (state.markers[tgtId]?.name || 'Ally')
        : (Object.values(state.players).find(p => p.id === tgtId || p.character?.id === tgtId)?.character?.name || 'Ally');

      if (allyDs.status === 'dead') {
        socket.emit('turnResourceError', { message: `💀 ${allyName} is dead and cannot be revived with Help!` });
        return;
      }

      if (allyDs.status === 'downed' || allyDs.status === 'stabilized') {
        const actorPos = getCombatantPositionAndSize(combatant);
        let tgtX = actorPos.x;
        let tgtY = actorPos.y;
        let tgtSize = 50;
        let hasTgtPos = false;
        if (tgtType === 'marker' && state.markers[tgtId]) {
          tgtX = state.markers[tgtId].x ?? tgtX;
          tgtY = state.markers[tgtId].y ?? tgtY;
          tgtSize = state.markers[tgtId].size ?? 50;
          hasTgtPos = state.markers[tgtId].x != null;
        } else {
          const pl = Object.values(state.players).find(p => p.id === tgtId || (p.character && String(p.character.id) === tgtId));
          if (pl && pl.x != null) {
            tgtX = pl.x;
            tgtY = pl.y ?? tgtY;
            tgtSize = pl.size ?? 50;
            hasTgtPos = true;
          }
        }
        if (hasTgtPos && !isDm) {
          const acx = actorPos.x + (actorPos.size || 50) / 2;
          const acy = actorPos.y + (actorPos.size || 50) / 2;
          const tcx = tgtX + tgtSize / 2;
          const tcy = tgtY + tgtSize / 2;
          const distCells = (Math.max(Math.abs(acx - tcx), Math.abs(acy - tcy)) - ((actorPos.size || 50) + tgtSize - 100) / 2) / 50;
          if (distCells > 1.5) {
            socket.emit('turnResourceError', { message: `🤝 You must be within 1 cell of ${allyName} to Help (${Math.round(distCells * 10) / 10} cells away).` });
            return;
          }
        }

        const helpRes = await dmManageDeathState(tgtType, tgtId, {
          mode: 'help_downed',
          helpMode: data.helpMode || state.combatState.helpDownedMode || 'bg3'
        });
        if (helpRes?.ok) {
          const isStab = helpRes.mode === '5e_stabilize';
          io.emit('commonActionFeedback', {
            targetType: tgtType,
            targetId: tgtId,
            text: isStab ? '💛 Stabilized!' : '🤝 Revived (+1 HP)!',
            color: isStab ? '#f59e0b' : '#34d399'
          });
          io.emit('logMessage', {
            message: isStab
              ? `💛 [Help / Stabilize]${overrideTag}: ${combatant.name} stabilized Downed ${allyName} (0 HP).`
              : `🤝 [Help / Revive]${overrideTag}: ${combatant.name} helped Downed ${allyName} back up with 1 HP!`,
            color: isStab ? '#f59e0b' : '#34d399'
          });
        }
      } else {
        const allyEffects = [...getTokenActiveEffects(tgtType, tgtId)];
        let stoodUp = false;
        allyEffects.forEach(eff => {
          if (eff && eff.id && (eff.id === 'bg3_wa_prone' || eff.key === 'prone' || /prone|yere\s*düştü/i.test(eff.name || ''))) {
            removeStatusEffectFromTarget(tgtType, tgtId, eff.id);
            stoodUp = true;
          }
        });

        applyStatusEffectToTarget(tgtType, tgtId, {
          id: 'bg3_ca_helped',
          name: 'Helped',
          icon: '🤝',
          color: '#34d399',
          category: 'buff',
          duration: 1,
          description: 'Grants Advantage on the next attack roll.',
          effects: { helped: true, advantageOnAttacks: true }
        });

        io.emit('commonActionFeedback', {
          targetType: tgtType,
          targetId: tgtId,
          text: stoodUp ? '🤝 Helped Up + Adv!' : '🤝 Helped (+Adv)',
          color: '#34d399'
        });
        io.emit('logMessage', {
          message: `🤝 [Help]${overrideTag}: ${combatant.name} assisted ${allyName}${stoodUp ? ' (stood up + next attack has Advantage)' : ' (next attack has Advantage)'}.`,
          color: '#34d399'
        });
      }
    }

    emitCombatStateScoped(io, state);
  });



  // =========================================================================
  // FAZ 4: BG3 ZIPLAMA (JUMP) & UÇUŞ / İRTİFA (FLY / ALTITUDE) HANDLER'LARI
  // =========================================================================

  function resolveMovementActorContext(targetType, targetId, combatantId = null) {
    let combatant = combatantId ? findCombatantEntry(combatantId) : null;
    if (!combatant && targetId) combatant = findCombatantEntry(targetId);

    const isMarker = targetType === 'marker' || (combatant ? Boolean(combatant.isMarker) : Boolean(state.markers[targetId]));
    if (isMarker) {
      const mid = combatant?.id || targetId;
      const m = state.markers[mid];
      if (!m) return null;
      return {
        targetType: 'marker',
        targetId: mid,
        socketOrMarkerId: mid,
        isMarker: true,
        entity: m,
        posHolder: m,
        combatant,
        name: m.name || combatant?.name || 'Token'
      };
    }

    const pEntry = Object.entries(state.players).find(([, p]) =>
      p && (
        String(p.id) === String(targetId) ||
        (p.character && String(p.character.id) === String(targetId)) ||
        (combatant && (String(p.id) === String(combatant.id) || (p.character && String(p.character.id) === String(combatant.characterId))))
      )
    );
    if (pEntry) {
      const [sockId, p] = pEntry;
      return {
        targetType: 'character',
        targetId: p.character?.id || sockId,
        socketOrMarkerId: sockId,
        isMarker: false,
        entity: p.character || p,
        posHolder: p,
        combatant,
        name: p.character?.name || p.username || combatant?.name || 'Player'
      };
    }

    if (combatant) {
      return {
        targetType: 'character',
        targetId: combatant.characterId || combatant.id,
        socketOrMarkerId: combatant.id,
        isMarker: false,
        entity: combatant,
        posHolder: combatant,
        combatant,
        name: combatant.name || 'Combatant'
      };
    }
    return null;
  }

  socket.on('executeJump', async (data = {}) => {
    const isDm = isDmSocket(state, socket);
    const sender = state.players[socket.id];
    if (!sender) return;

    const actor = resolveMovementActorContext(data.targetType, data.targetId || (data.combatantId ? null : (sender.character?.id || socket.id)), data.combatantId);
    if (!actor || !actor.posHolder) return;

    if (!isDm) {
      if (actor.isMarker || String(actor.socketOrMarkerId) !== String(socket.id)) return;
      if (state.combatState.active && state.combatState.strictRules !== false) {
        const activeC = state.combatState.combatants[state.combatState.currentTurnIndex];
        if (activeC && actor.combatant && activeC.id !== actor.combatant.id) {
          socket.emit('turnResourceError', { message: '⏳ It is not your turn!' });
          return;
        }
      }
    }

    const combatActive = Boolean(state.combatState.active);
    const strictRules = state.combatState.strictRules !== false;
    const isDmOverride = isDm && (Boolean(data.dmOverride) || !strictRules);
    const activeEffects = getTokenActiveEffects(actor.targetType, actor.targetId);
    const deathSaves = getEntityDeathSaves(actor.targetType, actor.targetId);

    if (actor.combatant && !actor.combatant.turnResources) {
      const liveEnt = resolveLiveEntityForCombatant(actor.combatant) || actor.entity;
      actor.combatant.turnResources = createTurnResources(liveEnt, activeEffects);
    }

    const canJump = canEntityJump({
      entity: actor.entity,
      activeEffects,
      deathSaves,
      turnResources: actor.combatant?.turnResources || null,
      combatActive,
      isDmOverride
    });

    if (!canJump.allowed) {
      socket.emit('turnResourceError', { message: `🦘 ${canJump.reason}` });
      return;
    }

    const gridSize = state.mapGridSettings?.size || 50;
    const snapToGrid = Boolean(state.mapGridSettings?.snapToGrid);
    const size = Math.max(10, Number(actor.posHolder.size) || gridSize);
    const fromX = Number(actor.posHolder.committedX ?? actor.posHolder.x ?? 0);
    const fromY = Number(actor.posHolder.committedY ?? actor.posHolder.y ?? 0);

    const jumpStats = computeJumpDistance(actor.entity, activeEffects, state.bg3Items || []);
    const fog = state.fogState;
    const scaledFog = fog ? scaleFogGeometryToMap(fog, fog.refWidth || 2000, fog.refHeight || 1500) : { walls: [], interiors: [], elevationZones: [] };

    const occupiedTokens = [
      ...Object.values(state.markers || {}),
      ...Object.values(state.players || {}).filter(p => p && p.role !== 'dm' && p.x != null)
    ];

    const startAlt = getEntityAltitude(actor.targetType, actor.targetId);
    const caps = getEntityFlightCapabilities(actor.entity, activeEffects);
    const startGroundElev = getGroundElevationAt(fromX + size / 2, fromY + size / 2, scaledFog, { mode: 'jump', currentAltitude: startAlt });
    const hasFeatherFall = activeEffects.some(e => Boolean(e?.effects?.featherFall || e?.effects?.ignoreFallDamage || e?.key === 'feather_fall'));

    const validation = validateJumpDestination({
      startPos: { x: fromX, y: fromY, size },
      targetPos: { x: Number(data.toX ?? data.x ?? fromX), y: Number(data.toY ?? data.y ?? fromY), isCenter: Boolean(data.isCenter) },
      maxJumpFt: jumpStats.maxFeet,
      walls: scaledFog.walls || [],
      interiors: scaledFog.interiors || [],
      elevationZones: scaledFog.elevationZones || [],
      occupiedTokens,
      moverId: actor.isMarker ? actor.targetId : actor.socketOrMarkerId,
      moverAltitudeFt: startAlt,
      isFlying: Boolean(caps.canFly && startAlt > startGroundElev),
      targetRoof: data.targetRoof,
      hasFeatherFall,
      gridSize,
      snapToGrid,
      isDmOverride
    });

    if (!validation.valid) {
      socket.emit('turnResourceError', { message: `🦘 ${validation.reason}` });
      return;
    }

    // Savaşta Bonus Action + 10 ft Hareket düşümü (onaylandıktan sonra!)
    let overrideTag = '';
    if (combatActive && strictRules && actor.combatant?.turnResources) {
      if (!isDmOverride) {
        actor.combatant.turnResources.bonusAction.current = Math.max(0, Number(actor.combatant.turnResources.bonusAction.current) - 1);
        actor.combatant.turnResources.movement.current = Math.max(0, Number(actor.combatant.turnResources.movement.current) - 10);
      } else {
        overrideTag = ' [DM Override]';
      }
    }

    const toX = validation.snappedX;
    const toY = validation.snappedY;
    actor.posHolder.x = toX;
    actor.posHolder.y = toY;
    actor.posHolder.committedX = toX;
    actor.posHolder.committedY = toY;

    const nextAlt = validation.nextAltitudeFt ?? startAlt;
    if (nextAlt !== startAlt && !actor.posHolder.altitudeLocked) {
      setEntityAltitudeInMemory(actor.targetType, actor.targetId, nextAlt);
    }

    io.emit('tokenJumped', {
      id: actor.socketOrMarkerId,
      targetType: actor.targetType,
      targetId: actor.targetId,
      fromX,
      fromY,
      toX,
      toY,
      fromAltitudeFt: validation.startElevationFt ?? startAlt,
      toAltitudeFt: nextAlt,
      distanceFt: Math.round(validation.distanceFt),
      durationMs: 250
    });
    io.emit('updateTokenPosition', { id: actor.socketOrMarkerId, x: toX, y: toY });

    // Yakın dövüş erişiminden zıplayarak çıkışta Fırsat Saldırısı (Disengaged yoksa & pendingReaction uyumlu)
    if (combatActive) {
      await processMovementOpportunityAttacks({
        moverType: actor.targetType,
        moverId: actor.targetId,
        startPos: { x: fromX, y: fromY, size, altitude: validation.startElevationFt ?? startAlt },
        endPos: { x: toX, y: toY, size, altitude: nextAlt },
        forcedMovement: false,
        dmFreeMove: isDmOverride
      });
    }

    if (!isDmOverride && validation.fallDamageRisk && validation.fallDamageAltitudeFt >= 15 && typeof applyFallDamageToEntity === 'function') {
      await applyFallDamageToEntity(actor.targetType, actor.targetId, validation.fallDamageAltitudeFt, {
        fromAltitudeFt: validation.startElevationFt ?? startAlt,
        landAltitudeFt: nextAlt,
        reason: 'High jump landing',
        logPrefix: 'Jump Fall'
      });
    }

    // Zıplama sırasında aradaki yüzeylerin üstünden güvenle geçilir; YALNIZCA iniş noktasındaki yüzey tetiklenir
    if (typeof triggerSurfaceEffectForToken === 'function') {
      const landSurfaces = getSurfacesAtPoint(toX + size / 2, toY + size / 2, state.markers, {
        altitude: nextAlt,
        isFlying: Boolean(caps.canFly && nextAlt > (validation.landGroundElev ?? nextAlt))
      });
      for (const lSurf of landSurfaces) {
        await triggerSurfaceEffectForToken(actor.targetType, actor.targetId, lSurf, {
          reason: 'on_enter'
        });
      }
    }

    if (typeof processAurasForTokenMove === 'function') {
      await processAurasForTokenMove(actor.targetType, actor.targetId, { triggerDepth: 0 });
    }

    const roundedDist = Math.round(validation.distanceFt);
    const elevDeltaTag = validation.elevationDeltaFt
      ? ` (${validation.elevationDeltaFt > 0 ? `+${validation.elevationDeltaFt}` : validation.elevationDeltaFt} ft ${validation.isOnRoof ? 'roof' : 'elevation'})`
      : '';
    io.emit('logMessage', {
      message: `🦘 [Jump]${overrideTag}: ${actor.name} jumped ${roundedDist} ft (${validation.distanceCells} cells)${elevDeltaTag}!`,
      color: '#38bdf8',
      fromStructured: true
    });
    if (typeof emitCombatLog === 'function') {
      emitCombatLog({
        category: 'movement',
        summary: `🦘 ${actor.name}: Jumped ${roundedDist} ft${elevDeltaTag}`,
        badge: isDmOverride ? 'DM' : null,
        details: {
          actionName: `Jump / Jump (${roundedDist} ft / ${validation.distanceCells} kare${elevDeltaTag})`,
          rollType: 'auto',
          sideEffects: combatActive && !isDmOverride
            ? ['Cost: 1 Bonus Action + 10 ft Movement', `Max Range: ${jumpStats.maxFeet} ft${jumpStats.hasEnhancedLeap ? ' (3x Enhanced Leap)' : ''}`]
            : ['Exploration / Free Jump']
        }
      });
    }
    if (combatActive) {
      emitCombatStateScoped(io, state);
    }
  });

  socket.on('setTokenAltitude', async (data = {}) => {
    const isDm = isDmSocket(state, socket);
    const sender = state.players[socket.id];
    if (!sender) return;

    const actor = resolveMovementActorContext(data.targetType, data.targetId || (data.combatantId ? null : (sender.character?.id || socket.id)), data.combatantId);
    if (!actor || !actor.posHolder) return;

    if (!isDm) {
      if (actor.isMarker || String(actor.socketOrMarkerId) !== String(socket.id)) return;
      if (state.combatState.active && state.combatState.strictRules !== false) {
        const activeC = state.combatState.combatants[state.combatState.currentTurnIndex];
        if (activeC && actor.combatant && activeC.id !== actor.combatant.id) {
          socket.emit('turnResourceError', { message: '⏳ You can only change Altitude on your own turn!' });
          return;
        }
      }
    }

    const combatActive = Boolean(state.combatState.active);
    const strictRules = state.combatState.strictRules !== false;
    const isDmOverride = isDm && (Boolean(data.dmOverride) || Boolean(data.dmFreeMove) || !strictRules);
    const activeEffects = getTokenActiveEffects(actor.targetType, actor.targetId);

    if (actor.combatant && !actor.combatant.turnResources) {
      const liveEnt = resolveLiveEntityForCombatant(actor.combatant) || actor.entity;
      actor.combatant.turnResources = createTurnResources(liveEnt, activeEffects);
    }

    const oldAlt = getEntityAltitude(actor.targetType, actor.targetId);
    const groundElev = typeof getEntityGroundElevation === 'function'
      ? getEntityGroundElevation(actor.targetType, actor.targetId, { mode: 'ground', currentAltitude: oldAlt })
      : 0;
    const targetAlt = data.delta != null
      ? (oldAlt + (Number(data.delta) || 0))
      : Number(data.altitude ?? groundElev);

    const evalRes = evaluateAltitudeChange({
      entity: actor.entity,
      activeEffects,
      currentAltitude: oldAlt,
      targetAltitude: targetAlt,
      groundElevationFt: groundElev,
      turnResources: actor.combatant?.turnResources || null,
      combatActive,
      isDmOverride
    });

    if (!evalRes.allowed) {
      socket.emit('turnResourceError', { message: `🪽 ${evalRes.reason}` });
      return;
    }

    if (evalRes.nextAltitude === evalRes.currentAltitude) return;

    if (combatActive && !isDmOverride && actor.combatant?.turnResources?.movement) {
      actor.combatant.turnResources.movement.current = Math.max(
        0,
        Number(actor.combatant.turnResources.movement.current) - evalRes.movementCostFt
      );
    }

    setEntityAltitudeInMemory(actor.targetType, actor.targetId, evalRes.nextAltitude);

    const size = Math.max(10, Number(actor.posHolder.size) || (state.mapGridSettings?.size || 50));
    const curX = Number(actor.posHolder.committedX ?? actor.posHolder.x ?? 0);
    const curY = Number(actor.posHolder.committedY ?? actor.posHolder.y ?? 0);
    if (combatActive && evalRes.nextAltitude > evalRes.currentAltitude) {
      await processMovementOpportunityAttacks({
        moverType: actor.targetType,
        moverId: actor.targetId,
        startPos: { x: curX, y: curY, size, altitude: evalRes.currentAltitude },
        endPos: { x: curX, y: curY, size, altitude: evalRes.nextAltitude },
        forcedMovement: false,
        dmFreeMove: isDmOverride
      });
    }

    io.emit('logMessage', {
      message: `🪽 [Altitude]: ${actor.name} ${evalRes.nextAltitude > evalRes.currentAltitude ? 'ascended' : 'descended'} from ${evalRes.currentAltitude} ft to ${evalRes.nextAltitude} ft.`,
      color: '#38bdf8',
      fromStructured: true
    });
    if (typeof emitCombatLog === 'function') {
      emitCombatLog({
        category: 'movement',
        summary: `🪽 ${actor.name}: Altitude ${evalRes.currentAltitude} → ${evalRes.nextAltitude} ft`,
        badge: isDmOverride ? 'DM' : null,
        details: {
          actionName: 'Altitude Change (Fly)',
          rollType: 'auto',
          sideEffects: combatActive && !isDmOverride
            ? [`Harcanan Movement: ${evalRes.movementCostFt} ft`]
            : ['Free Altitude Adjustment']
        }
      });
    }
    if (combatActive) {
      emitCombatStateScoped(io, state);
    }
  });

  socket.on('dmToggleFlight', async (data = {}) => {
    if (!isDmSocket(state, socket)) return;
    const actor = resolveMovementActorContext(data.targetType, data.targetId, data.combatantId);
    if (!actor || !actor.entity) return;

    const activeEffects = getTokenActiveEffects(actor.targetType, actor.targetId);
    const caps = getEntityFlightCapabilities(actor.entity, activeEffects);
    const nextCanFly = data.canFly !== undefined ? Boolean(data.canFly) : !caps.innateCanFly;
    const nextSpeed = nextCanFly
      ? Math.max(30, Number(data.flySpeed ?? actor.entity.fly_speed ?? actor.entity.flySpeed ?? 60) || 60)
      : 0;
    const nextHover = data.canHover !== undefined ? Boolean(data.canHover) : Boolean(actor.entity.can_hover ?? actor.entity.canHover);

    if (actor.isMarker && state.markers[actor.targetId]) {
      state.markers[actor.targetId].can_fly = nextCanFly;
      state.markers[actor.targetId].canFly = nextCanFly;
      state.markers[actor.targetId].fly_speed = nextSpeed;
      state.markers[actor.targetId].flySpeed = nextSpeed;
      state.markers[actor.targetId].can_hover = nextHover;
      state.markers[actor.targetId].canHover = nextHover;
      emitMarkerEventScoped(io, state, 'updateMarkerData', state.markers[actor.targetId]);
    } else if (actor.posHolder) {
      actor.posHolder.can_fly = nextCanFly;
      actor.posHolder.canFly = nextCanFly;
      actor.posHolder.fly_speed = nextSpeed;
      actor.posHolder.flySpeed = nextSpeed;
      actor.posHolder.can_hover = nextHover;
      actor.posHolder.canHover = nextHover;
      if (actor.posHolder.character) {
        actor.posHolder.character.can_fly = nextCanFly;
        actor.posHolder.character.canFly = nextCanFly;
        actor.posHolder.character.fly_speed = nextSpeed;
        actor.posHolder.character.flySpeed = nextSpeed;
        actor.posHolder.character.can_hover = nextHover;
        actor.posHolder.character.canHover = nextHover;
        io.emit('characterUpdated', {
          id: actor.socketOrMarkerId,
          characterId: actor.posHolder.character.id,
          updates: { can_fly: nextCanFly, fly_speed: nextSpeed, can_hover: nextHover }
        });
      }
    }

    if (actor.combatant && typeof syncCombatantResourcesAfterConditionChange === 'function') {
      actor.combatant.can_fly = nextCanFly;
      actor.combatant.fly_speed = nextSpeed;
      actor.combatant.can_hover = nextHover;
      syncCombatantResourcesAfterConditionChange(actor.targetId, activeEffects);
    }

    const curAlt = getEntityAltitude(actor.targetType, actor.targetId);
    if (data.altitude !== undefined) {
      setEntityAltitudeInMemory(actor.targetType, actor.targetId, Number(data.altitude) || 0, {
        locked: data.altitudeLocked
      });
    } else if (!nextCanFly && curAlt > 0) {
      // Uçuş kapatıldığında eğer `flying` büyüsü de yoksa düşme tetikle
      await resolveFallingFromFlight(actor.targetType, actor.targetId, { reason: 'Flight disabled' });
    } else {
      setEntityAltitudeInMemory(actor.targetType, actor.targetId, curAlt, {
        locked: data.altitudeLocked
      });
    }

    io.emit('logMessage', {
      message: `🪽 [DM Flight]: Innate flight for ${actor.name} ${nextCanFly ? `ENABLED (${nextSpeed} ft${nextHover ? ', Hover' : ''})` : 'DISABLED'}.`,
      color: '#38bdf8'
    });
    if (state.combatState.active) {
      emitCombatStateScoped(io, state);
    }
  });

  socket.on('detonateObject', async (data) => {
    if (!isDmSocket(state, socket)) return;
    const markerId = typeof data === 'string' ? data : (data?.markerId || data?.id);
    if (markerId && state.markers[markerId] && state.markers[markerId].objectType === 'explosive') {
      await handleExplosiveMarkerDeath(markerId, 'dm_manual');
    }
  });

  socket.on('triggerObjectAura', async (data) => {
    if (!isDmSocket(state, socket)) return;
    const markerId = typeof data === 'string' ? data : (data?.markerId || data?.id);
    if (markerId && state.markers[markerId] && state.markers[markerId].objectType === 'aura') {
      await handleAuraMarkerPulse(markerId);
    }
  });

  socket.on('triggerObjectTerrain', async (data) => {
    if (!isDmSocket(state, socket)) return;
    const markerId = typeof data === 'string' ? data : (data?.markerId || data?.id);
    if (markerId && state.markers[markerId] && state.markers[markerId].objectType === 'terrain') {
      await handleTerrainHazardPulse(markerId);
    }
  });

  socket.on('triggerObjectSpawner', async (data) => {
    if (!isDmSocket(state, socket)) return;
    const markerId = typeof data === 'string' ? data : (data?.spawnerId || data?.markerId || data?.id);
    if (markerId && state.markers[markerId] && state.markers[markerId].objectType === 'spawner') {
      await handleSpawnerTrigger(markerId, true);
    }
  });

  socket.on('combatActionExecuted', (data) => {
    if (!data || typeof data !== 'object') return;
    const sender = state.players[socket.id];
    if (!sender && !isDmSocket(state, socket)) return;

    const payload = {
      actionId: truncateStr(data.actionId || ('act_' + Date.now()), 60),
      senderSocketId: socket.id,
      attacker: data.attacker ? {
        type: data.attacker.type === 'character' ? 'character' : 'marker',
        id: truncateStr(String(data.attacker.id || ''), 80),
        name: truncateStr(String(data.attacker.name || ''), 60)
      } : null,
      preset: data.preset ? {
        id: truncateStr(String(data.preset.id || ''), 80),
        name: truncateStr(String(data.preset.name || 'Attack'), 85),
        targetType: ['single', 'multi', 'aoe'].includes(data.preset.targetType) ? data.preset.targetType : 'single',
        attackType: data.preset.attackType === 'spell' ? 'spell' : 'physical',
        actionNature: truncateStr(String(data.preset.actionNature || 'damage'), 30),
        aoeShape: ['circle', 'cone', 'line', 'square'].includes(data.preset.aoeShape) ? data.preset.aoeShape : 'circle',
        aoeRadius: clampNumber(parseFloat(data.preset.aoeRadius) || 1, 0.5, 500)
      } : null,
      targetType: ['single', 'multi', 'aoe'].includes(data.targetType) ? data.targetType : 'single',
      targets: Array.isArray(data.targets) ? data.targets.slice(0, 50).map(t => ({
        type: t.type === 'character' ? 'character' : (t.type === 'ground' ? 'ground' : 'marker'),
        id: truncateStr(String(t.id || ''), 80),
        name: truncateStr(String(t.name || ''), 60),
        count: clampNumber(parseInt(t.count, 10) || 1, 1, 20),
        totalDamage: clampNumber(parseInt(t.totalDamage, 10) || 0, 0, 99999),
        totalHeal: clampNumber(parseInt(t.totalHeal, 10) || 0, 0, 99999)
      })) : [],
      aoeCenter: (data.aoeCenter && typeof data.aoeCenter === 'object') ? {
        x: clampNumber(parseFloat(data.aoeCenter.x) || 0, -5000, 25000),
        y: clampNumber(parseFloat(data.aoeCenter.y) || 0, -5000, 25000),
        radiusPx: clampNumber(parseFloat(data.aoeCenter.radiusPx) || 100, 10, 5000),
        aoeShape: ['circle', 'cone', 'line', 'square'].includes(data.aoeCenter.aoeShape) ? data.aoeCenter.aoeShape : 'circle',
        aoeRadius: clampNumber(parseFloat(data.aoeCenter.aoeRadius) || 2, 0.5, 500)
      } : null,
      chosenSpellLevel: data.chosenSpellLevel != null ? clampNumber(parseInt(data.chosenSpellLevel, 10) || 0, 0, 9) : null,
      timestamp: Date.now()
    };

    io.emit('combatActionBroadcast', payload);
  });

  socket.on('triggerAttackMiss', (data) => {
    if (!data || typeof data !== 'object') return;
    const sender = state.players[socket.id];
    if (!sender && !isDmSocket(state, socket)) return;
    const targetType = data.targetType === 'character' ? 'character' : 'marker';
    const targetId = truncateStr(String(data.targetId || ''), 80);
    if (!targetId) return;

    const safeOutcomes = Array.isArray(data.attackOutcomes)
      ? data.attackOutcomes.slice(0, 20).map(o => ({
          hit: Boolean(o?.hit),
          damage: clampNumber(o?.damage, 0, 99999),
          isCritical: Boolean(o?.isCritical),
          attackType: o?.attackType === 'spell' ? 'spell' : 'physical',
          damageType: truncateStr(String(o?.damageType || 'slashing'), 30)
        }))
      : null;

    io.emit('attackMissImpact', {
      targetType,
      targetId,
      missCount: clampNumber(parseInt(data.missCount, 10) || 1, 1, 20),
      attackType: data.attackType === 'spell' ? 'spell' : 'physical',
      impactId: data.impactId ? truncateStr(String(data.impactId), 80) : null,
      senderSocketId: socket.id,
      attackOutcomes: safeOutcomes
    });
  });

  socket.on('shortRestWeaponActions', async (data = {}) => {
    const isDm = isDmSocket(state, socket);
    const res = await applyShortRest({
      scope: data.scope || (data.targetId ? 'single' : 'active_or_party'),
      targetType: data.targetType || null,
      targetId: data.targetId || null,
      isDm,
      requesterSocketId: socket.id
    });
    if (!res.success && res.error) {
      socket.emit('turnResourceError', { message: `⛺ ${res.error}` });
    }
  });

  socket.on('dmRechargeItemAbilities', async (data = {}) => {
    if (!isDmSocket(state, socket)) return;
    const res = await dmRechargeItemAbilities({
      scope: data.scope || (data.targetId ? 'single' : 'party'),
      targetType: data.targetType || null,
      targetId: data.targetId || null,
      restType: data.restType || 'all'
    });
    if (!res.success && res.error) {
      socket.emit('turnResourceError', { message: `✨ ${res.error}` });
    }
  });

  // ---- 4. Aşama: Prone Yerden Kalkma, Odak Bırakma & DM Condition/Odak Kontrolleri ----
  socket.on('standUpFromProne', (data = {}) => {
    if (!state.combatState.active || !state.combatState.combatants.length) return;
    const combatant = findCombatantEntry(data.combatantId);
    if (!combatant) return;

    const isDm = isDmSocket(state, socket);
    const activeCombatant = state.combatState.combatants[state.combatState.currentTurnIndex];
    if (!isDm) {
      if (!isPlayerOwnerOfCombatant(combatant)) return;
      if (activeCombatant && activeCombatant.id !== combatant.id) {
        socket.emit('turnResourceError', { message: '⏳ Wait for your turn to stand up!' });
        return;
      }
    }

    const res = standUpFromProne(combatant);
    if (!res.ok) {
      socket.emit('turnResourceError', { message: `🤸 ${res.error}` });
    }
  });

  socket.on('dropConcentration', (data = {}) => {
    const isDm = isDmSocket(state, socket);
    let targetType = data.targetType || null;
    let targetId = data.targetId || null;
    let combatant = data.combatantId ? findCombatantEntry(data.combatantId) : null;

    if (!targetId && combatant) {
      targetType = combatant.isMarker ? 'marker' : 'character';
      targetId = combatant.isMarker ? combatant.id : (combatant.characterId || combatant.id);
    }
    if (!targetId && !isDm) {
      const sender = state.players[socket.id];
      if (!sender) return;
      targetType = 'character';
      targetId = sender.character?.id || socket.id;
    }
    if (!targetId) return;

    if (!isDm) {
      const sender = state.players[socket.id];
      const isOwnChar = sender && (String(sender.id) === String(targetId) || (sender.character && String(sender.character.id) === String(targetId)));
      if (!isOwnChar) return;
    }

    breakConcentration(targetType, targetId, { reason: isDm && data.fromDm ? 'Ended by DM' : 'Dropped manually (Free Action)' });
  });

  socket.on('dmManageCondition', (data = {}) => {
    if (!isDmSocket(state, socket)) return;
    const { targetType, targetId, mode, condition, effectId, delta, infinite } = data || {};
    if (!targetId) return;

    const inferredType = targetType || (state.markers[targetId] ? 'marker' : 'character');
    if (mode === 'add' && condition) {
      const condObj = createConditionInstance({
        ...condition,
        key: condition.key || resolveConditionKey(condition.name || condition.label) || undefined,
        duration: (infinite || condition.duration === null || condition.duration === '∞' || condition.duration === 'infinite') ? null : condition.duration
      });
      applyStatusEffectToTarget(inferredType, targetId, condObj);
      persistence.backupMapState();
      return;
    }

    if (mode === 'remove' && effectId) {
      removeStatusEffectFromTarget(inferredType, targetId, effectId);
      persistence.backupMapState();
      return;
    }

    const updateEffectList = (arr, updater) => {
      if (!Array.isArray(arr)) return false;
      const idx = arr.findIndex(e => e && e.id === effectId);
      if (idx < 0) return false;
      const res = updater(arr[idx]);
      if (res === 'remove') arr.splice(idx, 1);
      return true;
    };

    if ((mode === 'adjust_duration' || mode === 'toggle_lock') && effectId) {
      let shouldRemove = false;
      const mutateEff = (eff) => {
        if (mode === 'toggle_lock') {
          eff.locked = !eff.locked;
          return 'keep';
        }
        if (infinite) {
          eff.duration = null;
          return 'keep';
        }
        const cur = eff.duration == null ? 1 : Number(eff.duration);
        const next = cur + Number(delta || 0);
        if (next <= 0) {
          shouldRemove = true;
          return 'remove';
        }
        eff.duration = next;
        return 'keep';
      };

      let touchedLabel = 'Condition';
      const existing = getTokenActiveEffects(inferredType, targetId).find(e => e.id === effectId);
      if (existing) touchedLabel = existing.label || existing.name || 'Condition';

      if (inferredType === 'marker' && state.markers[targetId]) {
        updateEffectList(state.markers[targetId].activeEffects, mutateEff);
        emitMarkerEventScoped(io, state, 'updateMarkerData', state.markers[targetId]);
      } else {
        const pEntry = Object.entries(state.players).find(
          ([, p]) => p.id === targetId || (p.character && String(p.character.id) === String(targetId))
        );
        if (pEntry) {
          const [sid, p] = pEntry;
          updateEffectList(p.activeEffects, mutateEff);
          if (p.character && p.character.activeEffects !== p.activeEffects) {
            updateEffectList(p.character.activeEffects, mutateEff);
          }
          io.emit('tokenEffectsUpdated', { id: sid, characterId: p.character?.id, activeEffects: p.activeEffects || [] });
        }
      }

      if (state.combatState.active) {
        const c = state.combatState.combatants.find(item => item.id === targetId || String(item.characterId || '') === String(targetId));
        if (c) {
          updateEffectList(c.activeEffects, mutateEff);
          emitCombatStateScoped(io, state);
        }
      }

      if (shouldRemove) {
        io.emit('logMessage', { message: `✨ [${touchedLabel}] removed at 0 rounds remaining (DM).`, color: '#95a5a6' });
      } else if (mode === 'toggle_lock') {
        io.emit('logMessage', { message: `🔒 [${touchedLabel}] DM lock toggled.`, color: '#f59e0b' });
      } else {
        const updatedEff = getTokenActiveEffects(inferredType, targetId).find(e => e.id === effectId);
        io.emit('logMessage', {
          message: `⏱️ [${touchedLabel}] duration updated (${updatedEff?.duration ? updatedEff.duration + ' Rounds' : 'Permanent ∞'}).`,
          color: '#38bdf8'
        });
      }
      persistence.backupMapState();
    }
  });

  socket.on('dmManageConcentration', (data = {}) => {
    if (!isDmSocket(state, socket)) return;
    const { mode, targetType, targetId, damageTaken, concentrationMode } = data || {};

    if (mode === 'set_mode') {
      state.combatState.concentrationMode = concentrationMode === 'manual' ? 'manual' : 'auto';
      emitCombatStateScoped(io, state);
      io.emit('logMessage', {
        message: state.combatState.concentrationMode === 'manual'
          ? '🎲 [DM Setting]: Concentration CON Save Mode → MANUAL DM APPROVAL.'
          : '⚡ [DM Setting]: Concentration CON Save Mode → AUTO ROLL.',
        color: '#a855f7'
      });
      return;
    }

    if (!targetId) return;
    const inferredType = targetType || (state.markers[targetId] ? 'marker' : 'character');
    const conc = getCombatantConcentration(inferredType, targetId);
    if (!conc) return;

    if (mode === 'break') {
      breakConcentration(inferredType, targetId, { reason: 'Broken by DM' });
    } else if (mode === 'maintain') {
      io.emit('statusFloatingText', {
        targetType: inferredType,
        targetId,
        text: 'Concentration Maintained (DM)',
        color: '#38bdf8'
      });
      io.emit('logMessage', {
        message: `🔮 [DM Approval]: Concentration on ${conc.spellName} maintained!`,
        color: '#38bdf8'
      });
    } else if (mode === 'roll_save') {
      checkConcentrationOnDamage(inferredType, targetId, Number(damageTaken) || 10, { forceAuto: true });
    }
  });

  // ---- 5. Aşama: Ölüm Kurtarma Zarları & Kısa / Uzun Dinlenme Socket Olayları ----
  socket.on('rollDeathSave', async (data = {}) => {
    const isDm = isDmSocket(state, socket);
    let combatant = data.combatantId ? findCombatantEntry(data.combatantId) : null;
    if (!combatant && state.combatState.active && !data.targetId) {
      combatant = state.combatState.combatants[state.combatState.currentTurnIndex];
    }

    let targetType = data.targetType || (combatant ? (combatant.isMarker ? 'marker' : 'character') : 'character');
    let targetId = data.targetId || (combatant ? (combatant.isMarker ? combatant.id : (combatant.characterId || combatant.id)) : null);
    if (!targetId && state.players[socket.id]) {
      targetType = 'character';
      targetId = state.players[socket.id].character?.id || socket.id;
    }
    if (!targetId) return;

    if (!isDm) {
      if (combatant && !isPlayerOwnerOfCombatant(combatant)) return;
      if (state.combatState.active) {
        const activeC = state.combatState.combatants[state.combatState.currentTurnIndex];
        if (activeC && combatant && String(activeC.id) !== String(combatant.id)) {
          socket.emit('turnResourceError', { message: '⏳ Death Saving Throws can only be rolled on your turn!' });
          return;
        }
      }
    }

    const res = await rollCombatantDeathSave(targetId, {
      targetType,
      fixedD20: isDm ? data.fixedD20 : undefined,
      autoAdvance: data.autoAdvance
    });
    if (!res.ok && res.error) {
      socket.emit('turnResourceError', { message: `🎲 ${res.error}` });
    }
  });

  socket.on('dmManageDeathState', async (data = {}) => {
    if (!isDmSocket(state, socket)) return;
    const { targetType, targetId, mode, delta, usesDeathSaves, instantDeathRule, helpDownedMode, helpMode } = data || {};
    const inferredType = targetType || (targetId && state.markers[targetId] ? 'marker' : 'character');
    await dmManageDeathState(inferredType, targetId, {
      mode,
      delta,
      usesDeathSaves,
      instantDeathRule,
      helpDownedMode,
      helpMode
    });
    persistence?.backupMapState?.();
  });

  socket.on('triggerShortRest', async (data = {}) => {
    const isDm = isDmSocket(state, socket);
    const scope = isDm ? (data.scope || (data.targetId ? 'single' : 'party')) : 'single';
    const res = await applyShortRest({
      scope,
      targetType: data.targetType || null,
      targetId: isDm ? (data.targetId || null) : (state.players[socket.id]?.character?.id || data.targetId || null),
      isDm,
      requesterSocketId: socket.id
    });
    if (!res.success && res.error) {
      socket.emit('turnResourceError', { message: `⛺ ${res.error}` });
    } else {
      persistence?.backupMapState?.();
    }
  });

  socket.on('triggerLongRest', async (data = {}) => {
    const isDm = isDmSocket(state, socket);
    const scope = isDm ? (data.scope || (data.targetId ? 'single' : 'party')) : 'single';
    const res = await applyLongRest({
      scope,
      targetType: data.targetType || null,
      targetId: isDm ? (data.targetId || null) : (state.players[socket.id]?.character?.id || data.targetId || null),
      reviveDead: isDm ? Boolean(data.reviveDead) : false,
      isDm,
      requesterSocketId: socket.id
    });
    if (!res.success && res.error) {
      socket.emit('turnResourceError', { message: `🔥 ${res.error}` });
    } else {
      persistence?.backupMapState?.();
    }
  });

  // ---- 6. Aşama: Tepki (Reaction) Tercihleri, Karar & DM Kontrolleri ----
  socket.on('updateReactionPreferences', async (data = {}) => {
    const isDm = isDmSocket(state, socket);
    let targetType = data.targetType === 'marker' ? 'marker' : 'character';
    let targetId = data.targetId || null;
    if (!isDm) {
      const sender = state.players[socket.id];
      if (!sender) return;
      targetType = 'character';
      targetId = sender.character?.id || socket.id;
    }
    if (!targetId) return;
    await updateEntityReactionPreferences(targetType, targetId, data.preferences || {});
  });

  socket.on('toggleCombatReactionMode', (data = {}) => {
    if (!isDmSocket(state, socket)) return;
    const requested = typeof data === 'string' ? data : data?.mode;
    const order = ['interactive', 'auto_only', 'off'];
    const cur = state.combatState.reactionMode || 'interactive';
    const nextMode = order.includes(requested)
      ? requested
      : order[(order.indexOf(cur) + 1) % order.length];
    setCombatReactionMode(nextMode);
  });

  socket.on('resolveReactionDecision', async (data = {}) => {
    const active = state.combatState.pendingReaction;
    if (!active) return;
    const isDm = isDmSocket(state, socket);
    if (!isDm) {
      const sender = state.players[socket.id];
      const myCharId = sender?.character?.id || socket.id;
      const myName = String(sender?.profile?.username || sender?.username || sender?.character?.name || '').trim().toLowerCase();
      const targetPlayerName = String(active.reactorPlayerName || '').trim().toLowerCase();
      const isReactorOwner = active.reactorType === 'character' && (
        String(active.reactorId) === String(myCharId) ||
        (active.reactorCharacterId && String(active.reactorCharacterId) === String(myCharId)) ||
        String(active.reactorSocketId) === String(socket.id) ||
        (myName && targetPlayerName && myName === targetPlayerName)
      );
      if (!isReactorOwner) {
        socket.emit('turnResourceError', { message: '🚫 This reaction prompt does not belong to you.' });
        return;
      }
    }
    await resolveReactionDecision(data.reactionId || active.id, {
      decision: data.decision === 'pass' ? 'pass' : 'use',
      slotLevel: data.slotLevel != null ? parseInt(data.slotLevel, 10) : null,
      byDm: isDm
    });
  });

  socket.on('dmForceSkipReaction', async (data = {}) => {
    if (!isDmSocket(state, socket)) return;
    await dmForceSkipReaction(data?.reactionId || null);
  });
}

/**
 * Durum efekti, saldırı/büyü ve token şablonu (preset) socket olaylarını bağlar.
 */
function registerPresetHandlers({ socket, io, supabase, state, combatEngine, presets }) {
  const { applyStatusEffectToTarget, removeStatusEffectFromTarget } = combatEngine;
  const {
    DEFAULT_STATUS_PRESETS,
    DEFAULT_ATTACK_PRESETS,
    buildAttackPresetDbRecord,
    syncDefaultStatusPresetsToSupabase,
    syncDefaultAttackPresetsToSupabase
  } = presets;

  socket.on('getCustomEffects', () => {
    socket.emit('customEffectsUpdated', state.customStatusPresets);
  });

  socket.on('saveCustomEffect', async (effectTemplate) => {
    if (!isDmSocket(state, socket)) return;
    if (!effectTemplate || !effectTemplate.name) return;

    const newEffect = {
      id: effectTemplate.id || ('custom_' + Date.now()),
      name: truncateStr(effectTemplate.name, 65),
      icon: effectTemplate.icon || '✨',
      color: effectTemplate.color || '#e5c158',
      category: effectTemplate.category || 'debuff',
      description: truncateStr(effectTemplate.description || '', 400),
      tags: Array.isArray(effectTemplate.tags) ? effectTemplate.tags : [],
      duration: effectTemplate.duration != null && effectTemplate.duration !== '' ? clampNumber(parseInt(effectTemplate.duration), 1, 99) : null,
      effects: effectTemplate.effects || {}
    };

    const existingIdx = state.customStatusPresets.findIndex(e => e.id === newEffect.id);
    if (existingIdx >= 0) {
      state.customStatusPresets[existingIdx] = newEffect;
    } else {
      state.customStatusPresets.push(newEffect);
    }

    io.emit('customEffectsUpdated', state.customStatusPresets);

    try {
      const dbRecord = {
        id: newEffect.id,
        name: newEffect.name,
        icon: newEffect.icon,
        duration: newEffect.duration,
        effects: {
          ...newEffect.effects,
          _meta: {
            color: newEffect.color,
            category: newEffect.category,
            description: newEffect.description,
            tags: newEffect.tags
          }
        }
      };
      const { error } = await supabase.from('status_presets').upsert(dbRecord);
      if (error && error.code !== 'PGRST205') {
        console.error('Supabase status preset kaydetme hatası:', error.message);
      }
    } catch (err) {
      console.error('Supabase status preset kaydetme istisnası:', err.message);
    }
  });

  socket.on('restoreDefaultStatusPresets', async () => {
    if (!isDmSocket(state, socket)) return;
    const mergedMap = new Map();
    state.customStatusPresets.forEach(s => mergedMap.set(s.id, s));
    DEFAULT_STATUS_PRESETS.forEach(s => mergedMap.set(s.id, s));
    state.customStatusPresets = Array.from(mergedMap.values());
    io.emit('customEffectsUpdated', state.customStatusPresets);
    await syncDefaultStatusPresetsToSupabase(DEFAULT_STATUS_PRESETS);
  });

  socket.on('deleteCustomEffect', async (effectId) => {
    if (!isDmSocket(state, socket)) return;
    state.customStatusPresets = state.customStatusPresets.filter(e => e.id !== effectId);
    io.emit('customEffectsUpdated', state.customStatusPresets);

    try {
      const { error } = await supabase.from('status_presets').delete().eq('id', effectId);
      if (error && error.code !== 'PGRST205') {
        console.error('Supabase status preset silme hatası:', error.message);
      }
    } catch (err) {
      console.error('Supabase status preset silme istisnası:', err.message);
    }
  });

  socket.on('applyStatusEffect', ({ targetType, targetId, effect }) => {
    if (!isDmSocket(state, socket)) return;
    const dmEffect = effect && typeof effect === 'object'
      ? { ...effect, dmOverride: effect.dmOverride !== undefined ? Boolean(effect.dmOverride) : true }
      : effect;
    applyStatusEffectToTarget(targetType, targetId, dmEffect);
  });

  socket.on('removeStatusEffect', ({ targetType, targetId, effectId }) => {
    if (!isDmSocket(state, socket)) return;
    removeStatusEffectFromTarget(targetType, targetId, effectId);
  });

  socket.on('getAttackPresets', () => {
    emitAttackPresetsToSocket(state, socket);
  });

  socket.on('saveAttackPreset', async (preset) => {
    if (!isDmSocket(state, socket)) return;
    if (!preset || !preset.name) return;

    const existingPreset = preset.id ? state.attackPresets.find(p => p.id === preset.id) : null;
    const resolvedPlayerVisible = typeof preset.is_player_visible === 'boolean'
      ? preset.is_player_visible
      : (typeof preset.isPlayerVisible === 'boolean'
        ? preset.isPlayerVisible
        : (existingPreset ? existingPreset.is_player_visible !== false : true));

    const parsedSpellLvl = preset.spellLevel != null ? parseInt(preset.spellLevel) : 1;
    const parsedBaseLvl = preset.baseSpellLevel != null ? parseInt(preset.baseSpellLevel) : parsedSpellLvl;
    const targeting = normalizePresetTargeting(preset);
    const upcast = normalizePresetUpcast({
      ...preset,
      baseSpellLevel: isNaN(parsedBaseLvl) ? 0 : parsedBaseLvl
    });

    const newPreset = {
      id: preset.id || ('atk_custom_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7)),
      name: truncateStr(preset.name, 85),
      is_player_visible: resolvedPlayerVisible,
      englishName: preset.englishName || '',
      turkishName: preset.turkishName || '',
      school: preset.school || '',
      iconUrl: preset.iconUrl || '',
      stat: preset.stat || 'STR',
      saveStat: preset.saveStat || preset.saveAbility || '',
      attackType: preset.attackType === 'spell' ? 'spell' : 'physical',
      physicalDamageType: normalizeDamageType(preset.physicalDamageType || 'slashing'),
      actionNature: preset.actionNature || 'damage',
      subNature: preset.subNature || preset.actionNature || 'damage',
      actionCost: normalizeActionCost(preset.actionCost),
      reactionKey: preset.reactionKey || preset.reaction_key || null,
      requiresConcentration: Boolean(preset.requiresConcentration),
      appliedConditions: Array.isArray(preset.appliedConditions) ? preset.appliedConditions : [],
      healPool: (preset.healPool && typeof preset.healPool === 'object') ? preset.healPool : null,
      healTarget: preset.healTarget || (preset.actionNature === 'heal' ? 'target' : 'self'),
      lifestealPercent: clampNumber(parseInt(preset.lifestealPercent) || 0, 0, 100),
      spellLevel: clampNumber(isNaN(parsedSpellLvl) ? upcast.baseSpellLevel : parsedSpellLvl, 0, 9),
      isSpell: upcast.isSpell,
      consumesSpellSlot: upcast.consumesSpellSlot,
      baseSpellLevel: upcast.baseSpellLevel,
      upcastScaling: upcast.upcastScaling,
      slotScaling: (typeof preset.slotScaling === 'object' && preset.slotScaling !== null) ? preset.slotScaling : {},
      dicePools: preset.dicePools || { phys: {}, elem1: {}, elem2: {} },
      statusEffectsToApply: Array.isArray(preset.statusEffectsToApply) ? preset.statusEffectsToApply : [],
      halfDamageOnMiss: Boolean(preset.halfDamageOnMiss),
      autoHit: Boolean(preset.autoHit),
      extraDamage: clampNumber(parseInt(preset.extraDamage) || 0, 0, 1000),
      attackCount: clampNumber(parseInt(preset.attackCount) || 1, 1, 20),
      targetType: targeting.targetType,
      maxTargets: targeting.maxTargets,
      allowDuplicateTargets: targeting.allowDuplicateTargets,
      isAoe: targeting.isAoe,
      aoeRadius: targeting.aoeRadius,
      aoeShape: targeting.aoeShape,
      rangeCells: parseInt(preset.rangeCells) || 12,
      deliveryType: ['normal', 'projectile', 'ranged_aoe', 'dash'].includes(preset.deliveryType) ? preset.deliveryType : (targeting.isAoe ? 'ranged_aoe' : 'normal'),
      dashWidth: Math.max(20, Math.min(500, parseFloat(preset.dashWidth) || 50)),
      pushCells: Math.max(0, Math.min(20, parseInt(preset.pushCells) || 0)),
      pullCells: Math.max(0, Math.min(20, parseInt(preset.pullCells) || 0)),
      cleanseTags: Array.isArray(preset.cleanseTags) ? preset.cleanseTags : [],
      reviveDead: Boolean(preset.reviveDead),
      reduceMaxHp: Boolean(preset.reduceMaxHp),
      spawnTerrainConfig: preset.spawnTerrainConfig || null,
      spawnTokenConfig: preset.spawnTokenConfig || null,
      skillEffects: normalizeSkillEffects(preset.skillEffects || preset.dicePools?._meta?.skillEffects || {}),
      description: truncateStr(preset.description || '', 600)
    };

    const existingIdx = state.attackPresets.findIndex(p => p.id === newPreset.id);
    if (existingIdx >= 0) {
      state.attackPresets[existingIdx] = newPreset;
    } else {
      state.attackPresets.push(newPreset);
    }

    broadcastAttackPresetsToClients(io, state);

    try {
      const { error } = await upsertAttackPresetSafe(supabase, newPreset);
      if (error && error.code !== 'PGRST205') {
        console.error('Supabase attack preset kaydetme hatası:', error.message);
      } else {
        console.log(`[Supabase] "${newPreset.name}" (${newPreset.id}) başarıyla kaydedildi.`);
      }
    } catch (err) {
      console.error('Supabase attack preset kaydetme istisnası:', err.message);
    }
  });

  socket.on('deleteAttackPreset', async (presetId) => {
    if (!isDmSocket(state, socket)) return;
    if (!presetId) return;

    state.attackPresets = state.attackPresets.filter(p => p.id !== presetId);
    broadcastAttackPresetsToClients(io, state);

    try {
      const { error } = await supabase.from('attack_presets').delete().eq('id', presetId);
      if (error && error.code !== 'PGRST205') {
        console.error('Supabase attack preset silme hatası:', error.message);
      }
    } catch (err) {
      console.error('Supabase attack preset silme istisnası:', err.message);
    }
  });

  socket.on('restoreDefaultAttackPresets', async () => {
    if (!isDmSocket(state, socket)) return;
    const mergedMap = new Map();
    state.attackPresets.forEach(p => mergedMap.set(p.id, p));
    DEFAULT_ATTACK_PRESETS.forEach(p => mergedMap.set(p.id, p));
    state.attackPresets = Array.from(mergedMap.values());
    broadcastAttackPresetsToClients(io, state);

    await syncDefaultAttackPresetsToSupabase(DEFAULT_ATTACK_PRESETS);
  });

  socket.on('getTokenPresets', () => {
    emitTokenPresetsToSocket(state, socket);
  });

  socket.on('saveTokenPreset', async (preset) => {
    if (!isDmSocket(state, socket)) return;
    if (!preset || !preset.name) return;

    const newPreset = normalizeBg3NpcRecord({
      ...preset,
      is_template: true
    }, state.bg3Items);

    const existingIdx = state.tokenPresets.findIndex(p => p.id === newPreset.id || (newPreset.dbId && p.dbId === newPreset.dbId));
    if (existingIdx >= 0) {
      state.tokenPresets[existingIdx] = newPreset;
    } else {
      state.tokenPresets.push(newPreset);
    }

    broadcastTokenPresetsToClients(io, state);

    if (supabase) {
      try {
        const dbRecord = buildBg3NpcDbPayload(newPreset, state.bg3Items);
        const { error } = await supabase.from('bg3_npcs').upsert(dbRecord);
        if (error && error.code !== 'PGRST205') {
          console.error('Supabase bg3_npcs şablon kaydetme hatası:', error.message);
        } else if (!error) {
          console.log(`[Supabase] "${newPreset.name}" (${newPreset.id}) NPC şablonu bg3_npcs tablosuna kaydedildi.`);
        }
      } catch (err) {
        console.error('Supabase bg3_npcs şablon kaydetme istisnası:', err.message);
      }
    }
  });

  // ---- Merkezi Eşya Kütüphanesi (bg3_items) Socket Olayları ----
  socket.on('getBg3Items', () => {
    emitBg3ItemsToSocket(state, socket);
  });

  socket.on('setAllowPlayerStarterCatalog', (payload) => {
    if (!isDmSocket(state, socket)) return;
    state.allowPlayerStarterCatalog = Boolean(payload?.allow);
    broadcastBg3ItemsToClients(io, state);
  });

  socket.on('dmGrantItemToCharacter', async (payload, ack) => {
    if (!isDmSocket(state, socket)) {
      if (typeof ack === 'function') ack({ success: false, error: 'This action is restricted to the DM.' });
      return;
    }
    try {
      const res = await grantBg3ItemToCharacter({
        io,
        supabase,
        state,
        characterId: payload?.characterId || null,
        playerId: payload?.playerId || null,
        itemId: payload?.itemId,
        quantity: payload?.quantity,
        autoEquip: Boolean(payload?.autoEquip)
      });
      if (typeof ack === 'function') ack({ success: res.ok, ...res });
    } catch (err) {
      if (typeof ack === 'function') ack({ success: false, error: err.message });
    }
  });

  socket.on('saveBg3Item', async (item) => {
    if (!isDmSocket(state, socket)) return;
    if (!item || !item.name) return;

    const norm = normalizeBg3ItemRecord(item);
    if (!Array.isArray(state.bg3Items)) state.bg3Items = [];
    const idx = state.bg3Items.findIndex(it => it.id === norm.id || (norm.dbId && it.dbId === norm.dbId) || (norm.slug && it.slug === norm.slug));
    if (idx >= 0) state.bg3Items[idx] = norm;
    else state.bg3Items.push(norm);

    broadcastBg3ItemsToClients(io, state);

    if (supabase) {
      try {
        const { error } = await upsertBg3ItemSafe(supabase, norm, { isUpdate: false });
        if (error && error.code !== 'PGRST205') {
          console.error('Supabase bg3_items kaydetme hatası:', error.message);
        }
      } catch (err) {
        console.error('Supabase bg3_items kaydetme istisnası:', err.message);
      }
    }
  });

  socket.on('deleteBg3Item', async (itemId) => {
    if (!isDmSocket(state, socket)) return;
    if (!itemId) return;

    const matched = (state.bg3Items || []).find(it => it.id === itemId || it.dbId === itemId || it.slug === itemId);
    state.bg3Items = (state.bg3Items || []).filter(it => it.id !== itemId && it.dbId !== itemId && it.slug !== itemId);
    broadcastBg3ItemsToClients(io, state);

    if (supabase) {
      try {
        const targetDbId = matched?.dbId || (isUuid(itemId) ? itemId : null);
        const query = targetDbId
          ? supabase.from('bg3_items').delete().eq('id', targetDbId)
          : supabase.from('bg3_items').delete().eq('slug', itemId);
        await query;
      } catch (err) {
        console.error('Supabase bg3_items silme hatası:', err.message);
      }
    }
  });

  socket.on('deleteTokenPreset', async (presetId) => {
    if (!isDmSocket(state, socket)) return;
    if (!presetId) return;

    const matched = state.tokenPresets.find(p => p.id === presetId || p.dbId === presetId || p.slug === presetId);
    state.tokenPresets = state.tokenPresets.filter(p => p.id !== presetId && p.dbId !== presetId && p.slug !== presetId);
    broadcastTokenPresetsToClients(io, state);

    if (supabase) {
      try {
        const targetDbId = matched?.dbId || (isUuid(presetId) ? presetId : null);
        const query = targetDbId
          ? supabase.from('bg3_npcs').delete().eq('id', targetDbId)
          : supabase.from('bg3_npcs').delete().eq('slug', presetId);
        const { error } = await query;
        if (error && error.code !== 'PGRST205') {
          console.error('Supabase bg3_npcs şablon silme hatası:', error.message);
        } else if (!error) {
          console.log(`[Supabase] "${presetId}" NPC şablonu bg3_npcs tablosundan silindi.`);
        }
      } catch (err) {
        console.error('Supabase bg3_npcs şablon silme istisnası:', err.message);
      }
    }
  });
}

/**
 * Tüm Socket.IO bağlantı ve olay dinleyicilerini kaydeder.
 */
function registerSocketHandlers({ io, supabase, state, combatEngine, persistence, presets }) {
  io.on('connection', (socket) => {
    console.log('Bir oyuncu bağlandı: ' + socket.id);

    socket.emit('customEffectsUpdated', state.customStatusPresets);
    emitAttackPresetsToSocket(state, socket);
    emitTokenPresetsToSocket(state, socket);
    emitBg3ItemsToSocket(state, socket);
    socket.emit('currentMarkers', sanitizeMarkersMapForRole(state.markers, false));
    socket.emit('combatStateUpdated', sanitizeCombatStateForRole(state.combatState, false));
    socket.emit('gameModeUpdated', state.currentGameMode);

    registerSessionHandlers({ socket, io, supabase, state });
    registerMarkerAndTokenHandlers({ socket, io, supabase, state, combatEngine, persistence });
    registerMapAndDrawingHandlers({ socket, io, state, persistence, combatEngine });
    registerCombatHandlers({ socket, io, state, combatEngine, persistence });
    registerPresetHandlers({ socket, io, supabase, state, combatEngine, presets });
  });
}

/**
 * Server-authoritative rollDice handler (shared with unit tests for anti-spoiler verification).
 * Derives rollerName/rollerRole strictly from server state, sanitizes themes/colors,
 * keeps DM secret rolls exclusively on the DM socket and out of shared combatLogs history.
 */
function handleRollDiceEvent(io, state, socket, data, rngFn) {
  if (!data || typeof data !== 'object' || !socket || !state) return null;

  const isDm = isDmSocket(state, socket);
  const playerObj = (state.players && state.players[socket.id]) || null;
  const rollerRole = isDm ? 'dm' : 'player';
  const derivedName = isDm
    ? 'DM'
    : truncateStr(
      playerObj?.character?.name
      || playerObj?.profile?.username
      || playerObj?.profile?.display_name
      || playerObj?.profile?.name
      || 'Player',
      40
    );

  const norm = normalizeDicePoolRequest(data);
  if (!norm || !norm.valid) return null;

  const payload = executeServerDiceRoll(
    norm,
    { isDm, rollerName: derivedName, rollerRole },
    rngFn
  );
  if (!payload) return null;

  // Anti-spoiler: secret rolls only emit to the DM socket and are never added to shared history
  if (payload.secret === true) {
    if (typeof socket.emit === 'function') {
      socket.emit('diceRolled', payload);
    }
    return payload;
  }

  // Persist formatted public roll entry into RAM combatLogs for reconnect history
  // (no live combatLogEntry emit so clients only process diceRolled once, and refresh never replays 3D/SFX)
  if (!Array.isArray(state.combatLogs)) state.combatLogs = [];
  const logEntry = formatDiceRollLogEntry(payload);
  state.combatLogs.push(logEntry);
  const maxLogs = Number(MAX_COMBAT_LOGS) || 120;
  if (state.combatLogs.length > maxLogs) {
    state.combatLogs.splice(0, state.combatLogs.length - maxLogs);
  }

  if (io && typeof io.emit === 'function') {
    io.emit('diceRolled', payload);
  }
  return payload;
}

module.exports = {
  registerSocketHandlers,
  handleRollDiceEvent
};
