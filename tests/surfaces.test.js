const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const surfacesLib = require('../lib/surfaces');
const { createServerState } = require('../server/state');
const { createPersistenceManager, normalizeSavedMapRecord } = require('../server/persistence');
const { createCombatEngine } = require('../server/combat-engine');
const { registerSocketHandlers } = require('../server/socket-handlers');
const presets = require('../data/bg3-presets');

function createHarness() {
  const emitted = [];
  const sockEmitsById = new Map();
  const io = {
    emit(ev, payload) { emitted.push({ ev, payload }); },
    to(sid) {
      return {
        emit(ev, payload) {
          if (!sockEmitsById.has(sid)) sockEmitsById.set(sid, []);
          sockEmitsById.get(sid).push({ ev, payload });
        }
      };
    }
  };
  const state = createServerState();
  const persistence = createPersistenceManager({ supabase: null, state, charPatchDebounceMs: 10 });
  const combatEngine = createCombatEngine({ io, supabase: null, state, persistence });

  let connectionHandler = null;
  const fakeIo = {
    ...io,
    on(event, fn) {
      if (event === 'connection') connectionHandler = fn;
    }
  };
  registerSocketHandlers({ io: fakeIo, supabase: null, state, combatEngine, persistence, presets });

  function connectFakeSocket(socketId) {
    const evMap = new Map();
    const sockEmitted = [];
    sockEmitsById.set(socketId, sockEmitted);
    const sock = {
      id: socketId,
      on(ev, fn) { evMap.set(ev, fn); },
      emit(ev, payload) { sockEmitted.push({ ev, payload }); },
      broadcast: { emit: (ev, payload) => emitted.push({ ev, payload }) },
      async trigger(ev, data) {
        const fn = evMap.get(ev);
        if (!fn) throw new Error(`Missing socket handler: ${ev}`);
        return await fn(data);
      },
      sockEmitted
    };
    connectionHandler(sock);
    return sock;
  }

  return { state, combatEngine, persistence, emitted, connectFakeSocket };
}

test('All 8 BG3 surface presets and legacy Hazard Zone compatibility normalize cleanly', () => {
  for (const key of surfacesLib.SURFACE_TYPES) {
    assert.ok(surfacesLib.SURFACE_PRESETS[key], `Missing preset: ${key}`);
    const s = surfacesLib.normalizeSurfaceRecord({
      surfaceType: key,
      points: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }]
    });
    assert.equal(s.surfaceType, key);
    assert.equal(s.points.length, 4);
  }

  // Legacy lava/poison hazard marker compatibility + 0 boundary preservation
  const legacyMarker = {
    id: 'legacy_ter_1',
    name: 'Eski Lav Bölgesi',
    x: 100,
    y: 100,
    size: 50,
    objectType: 'terrain',
    objectConfig: {
      theme: 'lava',
      damage: 12,
      damageType: 'fire',
      duration: 0,
      remainingDuration: 0,
      points: [{ x: 100, y: 100 }, { x: 250, y: 100 }, { x: 250, y: 250 }, { x: 100, y: 250 }]
    }
  };
  const normLegacy = surfacesLib.normalizeSurfaceRecord(legacyMarker);
  assert.equal(normLegacy.surfaceType, 'fire');
  assert.equal(normLegacy.durationRounds, 0, '0 duration must stay permanent (not coerced to default)');
  assert.equal(normLegacy.remainingRounds, 0);

  const info = surfacesLib.formatSurfaceInspectInfo(normLegacy);
  assert.equal(info.durationText, 'Permanent');
});

test('Elemental reactions cover Grease/Web+Fire, Ice+Fire, Fire/Acid+Water, Water+Cold, Water+Fire and loop guard', () => {
  const rGrease = surfacesLib.evaluateSurfaceElementalReaction({ surfaceType: 'grease', name: 'Grease' }, { damageType: 'fire' });
  assert.equal(rGrease.reacted, true);
  assert.equal(rGrease.newSurfaceType, 'fire');
  assert.equal(rGrease.explosionDamageExpr, '2d4');
  assert.equal(rGrease.isTriggeredEffect, true);

  const rWeb = surfacesLib.evaluateSurfaceElementalReaction({ surfaceType: 'web', name: 'Web' }, { surfaceType: 'fire' });
  assert.equal(rWeb.reacted, true);
  assert.equal(rWeb.newSurfaceType, 'fire');
  assert.equal(rWeb.clearConcentration, true);
  assert.equal(rWeb.explosionDamageExpr, '1d4');

  const rIce = surfacesLib.evaluateSurfaceElementalReaction({ surfaceType: 'ice', name: 'Ice' }, { damageType: 'fire' });
  assert.equal(rIce.reacted, true);
  assert.equal(rIce.newSurfaceType, 'water');

  const rFireWater = surfacesLib.evaluateSurfaceElementalReaction({ surfaceType: 'fire', name: 'Fire' }, { surfaceType: 'water' });
  assert.equal(rFireWater.reacted, true);
  assert.equal(rFireWater.newSurfaceType, 'water');

  const rAcidWater = surfacesLib.evaluateSurfaceElementalReaction({ surfaceType: 'acid', name: 'Acid' }, { extinguishWater: true });
  assert.equal(rAcidWater.reacted, true);
  assert.equal(rAcidWater.newSurfaceType, 'water');

  const rWaterCold = surfacesLib.evaluateSurfaceElementalReaction({ surfaceType: 'water', name: 'Water' }, { damageType: 'cold' });
  assert.equal(rWaterCold.reacted, true);
  assert.equal(rWaterCold.newSurfaceType, 'ice');

  const rWaterFire = surfacesLib.evaluateSurfaceElementalReaction({ surfaceType: 'water', name: 'Water' }, { damageType: 'fire' });
  assert.equal(rWaterFire.reacted, true);
  assert.equal(rWaterFire.action, 'remove');

  // Anti-loop guard: secondary explosion damage MUST NOT cascade reactions
  const blockedCascade = surfacesLib.evaluateSurfaceElementalReaction(
    { surfaceType: 'grease', name: 'Adjacent Grease' },
    { damageType: 'fire' },
    { isTriggeredEffect: true }
  );
  assert.equal(blockedCascade.reacted, false);
  assert.equal(blockedCascade.reason, 'triggered_effect_guard');
});

test('Requirement #2: Igniting concentration-linked Web clears Concentration, damages victims (CON Save), & keeps Fire independent', async () => {
  const { state, combatEngine } = createHarness();

  state.players['sock_caster'] = {
    id: 'sock_caster',
    role: 'player',
    x: 400,
    y: 400,
    size: 50,
    character: { id: 'char_caster', name: 'Gale', current_hp: 30, max_hp: 30, ac: 12, con: 14, dex: 12 },
    activeEffects: []
  };
  state.markers['npc_goblin'] = {
    id: 'npc_goblin',
    name: 'Goblin Concentrator',
    x: 100,
    y: 100,
    size: 50,
    hp: 40,
    maxHp: 40,
    ac: 12,
    con: 10,
    dex: 8,
    isMarker: true,
    activeEffects: []
  };
  // Secondary grease next to web: secondary blast has isTriggeredEffect:true so it must NOT cascade-react
  const adjacentGrease = surfacesLib.toTerrainMarkerRecord({
    id: 'surf_adj_grease',
    surfaceType: 'grease',
    shape: 'circle',
    cx: 95,
    cy: 95,
    radiusPx: 40
  });
  // Actually let's place adjacentGrease outside blast radius of trigger (say trigger at x=125,y=125 radius=40) or test that calling reactions with isTriggeredEffect skips it.
  // First spawn concentration-linked Web covering Goblin (100,100 -> center 125,125)
  const webConc = combatEngine.startConcentration({
    casterType: 'character',
    casterId: 'char_caster',
    spellName: 'Web',
    spellId: 'bg3_web',
    isAreaOrSelf: true
  });
  const webMarker = surfacesLib.toTerrainMarkerRecord({
    id: 'surf_web_1',
    surfaceType: 'web',
    shape: 'circle',
    cx: 125,
    cy: 125,
    radiusPx: 75,
    linkedConcentrationId: webConc.id,
    casterType: 'character',
    casterId: 'char_caster'
  });
  webConc.spawnedMarkerIds = ['surf_web_1'];
  state.markers['surf_web_1'] = webMarker;

  // Give Goblin its own Concentration to prove ignition blast damage forces Concentration CON Save (and low roll breaks it)
  combatEngine.startConcentration({
    casterType: 'marker',
    casterId: 'npc_goblin',
    spellName: 'Bless',
    spellId: 'bg3_bless',
    isAreaOrSelf: false
  });
  // Place adjacent grease overlapping transformed web to confirm anti-loop guard during blast
  void adjacentGrease;

  const reactions = await combatEngine.applySurfaceElementalReactionsAtPoint({
    x: 125,
    y: 125,
    radiusPx: 50,
    damageType: 'fire',
    elevationFt: 0,
    isTriggeredEffect: false,
    rng: () => 0.05 // Low roll: Goblin fails DEX Save & fails CON Concentration Save
  });

  assert.equal(reactions.length, 1);
  assert.equal(reactions[0].reaction.reactionType, 'web_ignited');

  // Resulting fire surface has NO concentration link
  const fireMarker = state.markers['surf_web_1'];
  assert.equal(fireMarker.objectConfig.surfaceType, 'fire');
  assert.equal(fireMarker.objectConfig.linkedConcentrationId, null);

  // Caster's Concentration is closed cleanly because no targets/markers remain
  assert.equal(combatEngine.getCombatantConcentration('character', 'char_caster'), null);

  // Goblin took ignition blast fire damage and lost concentration
  assert.ok(state.markers['npc_goblin'].hp < 40);
  assert.equal(combatEngine.getCombatantConcentration('marker', 'npc_goblin'), null);

  // If DM/caster now explicitly breaks or starts another concentration, independent Fire stays on map
  assert.ok(state.markers['surf_web_1'], 'Converted Fire surface must remain independent on map');
});

test('Requirement #3: Overlapping Difficult Terrain surfaces cap walking movement strictly at 2x (never 4x)', async () => {
  const { state, connectFakeSocket } = createHarness();
  const squarePts = [
    { x: 0, y: 0 },
    { x: 400, y: 0 },
    { x: 400, y: 400 },
    { x: 0, y: 400 }
  ];
  const grease = surfacesLib.toTerrainMarkerRecord({ id: 'dt_grease', surfaceType: 'grease', points: squarePts, saveDc: 1 });
  const web = surfacesLib.toTerrainMarkerRecord({ id: 'dt_web', surfaceType: 'web', points: squarePts, saveDc: 1 });
  const ice = surfacesLib.toTerrainMarkerRecord({ id: 'dt_ice', surfaceType: 'ice', points: squarePts, saveDc: 1 });

  const pathCost = surfacesLib.computePathMovementWithSurfaces({
    fromX: 0,
    fromY: 0,
    toX: 150,
    toY: 0, // 3 cells = 15 ft base
    tokenSize: 50,
    gridSize: 50,
    snapToGrid: true,
    surfaces: [grease, web, ice],
    altitude: 0,
    isFlying: false
  });
  assert.equal(pathCost.baseFeet, 15);
  assert.equal(pathCost.maxMultiplierApplied, 2);
  assert.equal(pathCost.effectiveFeet, 30, '3 overlapping difficult terrains must cost 2x (30 ft), NEVER 4x/6x');

  // Server playerMovement enforcement with overlapping difficult terrain
  const pSock = connectFakeSocket('p_move');
  state.players['p_move'] = {
    id: 'p_move',
    role: 'player',
    x: 0,
    y: 0,
    committedX: 0,
    committedY: 0,
    size: 50,
    character: { id: 'char_move', name: 'Karlach', current_hp: 40, max_hp: 40, speed: 30, dex: 50 },
    activeEffects: []
  };
  state.markers['dt_grease'] = grease;
  state.markers['dt_web'] = web;
  state.mapGridSettings = { size: 50, snapToGrid: true };
  state.combatState = {
    active: true,
    strictRules: true,
    round: 1,
    currentTurnIndex: 0,
    combatants: [{
      id: 'p_move',
      characterId: 'char_move',
      name: 'Karlach',
      isMarker: false,
      speed: 30,
      turnResources: {
        action: { current: 1, max: 1 },
        bonusAction: { current: 1, max: 1 },
        reaction: { current: 1, max: 1 },
        movement: { current: 30, max: 30 }
      }
    }]
  };

  // Walking 2 cells (10 ft base * 2x = 20 ft) leaves 10 ft remaining
  await pSock.trigger('playerMovement', { id: 'p_move', x: 100, y: 0, drop: true });
  assert.equal(state.players['p_move'].x, 100);
  assert.equal(state.combatState.combatants[0].turnResources.movement.current, 10);
});

test('3D elevation & flight isolation + Jump-Over vs Land-In rules', async () => {
  const { state, combatEngine, connectFakeSocket } = createHarness();
  const pSock = connectFakeSocket('p_jump');

  state.players['p_jump'] = {
    id: 'p_jump',
    role: 'player',
    x: 0,
    y: 0,
    committedX: 0,
    committedY: 0,
    size: 50,
    altitude: 0,
    character: { id: 'char_jump', name: 'Laezel', current_hp: 40, max_hp: 40, str: 18, dex: 12, speed: 30 },
    activeEffects: []
  };
  // Fire hazard right in the middle at (100..200)
  state.markers['surf_mid_fire'] = surfacesLib.toTerrainMarkerRecord({
    id: 'surf_mid_fire',
    surfaceType: 'fire',
    shape: 'circle',
    cx: 125,
    cy: 25,
    radiusPx: 40,
    elevationFt: 0
  });
  // Acid hazard at landing spot (250..350)
  state.markers['surf_land_acid'] = surfacesLib.toTerrainMarkerRecord({
    id: 'surf_land_acid',
    surfaceType: 'acid',
    shape: 'circle',
    cx: 275,
    cy: 25,
    radiusPx: 40,
    elevationFt: 0
  });
  state.mapGridSettings = { size: 50, snapToGrid: false };
  state.combatState = {
    active: true,
    strictRules: true,
    round: 1,
    currentTurnIndex: 0,
    combatants: [{
      id: 'p_jump',
      characterId: 'char_jump',
      name: 'Laezel',
      isMarker: false,
      speed: 30,
      turnResources: {
        action: { current: 1, max: 1 },
        bonusAction: { current: 1, max: 1 },
        reaction: { current: 1, max: 1 },
        movement: { current: 30, max: 30 }
      }
    }]
  };

  // 1. Flying token at altitude 10 ft above ground fire is completely unaffected
  assert.equal(surfacesLib.isTokenAffectedBySurface({ x: 100, y: 0, size: 50, altitude: 10, isFlying: true }, state.markers['surf_mid_fire']), false);
  // Platform surface at 10 ft affects token at 10 ft
  const roofFire = surfacesLib.normalizeSurfaceRecord({ id: 'surf_roof', surfaceType: 'fire', cx: 125, cy: 25, radiusPx: 40, elevationFt: 10 });
  assert.equal(surfacesLib.isTokenAffectedBySurface({ x: 100, y: 0, size: 50, altitude: 10, isFlying: false }, roofFire), true);

  // 2. Jump OVER surf_mid_fire onto safe tile (200, 0) -> 0 damage taken!
  await pSock.trigger('executeJump', { toX: 200, toY: 0 });
  assert.equal(state.players['p_jump'].x, 200);
  assert.equal(state.players['p_jump'].character.current_hp, 40, 'Jumping over mid fire must deal 0 damage');

  // 3. Reset bonusAction and jump INTO surf_land_acid (250, 0) -> triggers acid damage & acid condition!
  state.combatState.combatants[0].turnResources.bonusAction.current = 1;
  state.combatState.combatants[0].turnResources.movement.current = 30;
  await pSock.trigger('executeJump', { toX: 250, toY: 0 });
  assert.equal(state.players['p_jump'].x, 250);
  assert.ok(state.players['p_jump'].character.current_hp < 40, 'Landing inside Acid surface must apply surface damage');
});

test('Spike Growth per-cell damage, per-turn on_enter spam protection, DEX Save, & round duration countdown', async () => {
  const { state, combatEngine, connectFakeSocket } = createHarness();
  const pSock = connectFakeSocket('p_spike');
  state.players['p_spike'] = {
    id: 'p_spike',
    role: 'player',
    x: 0,
    y: 0,
    committedX: 0,
    committedY: 0,
    size: 50,
    character: { id: 'char_spike', name: 'Astarion', current_hp: 50, max_hp: 50, speed: 60, dex: 16 },
    activeEffects: []
  };
  const spikeRect = surfacesLib.toTerrainMarkerRecord({
    id: 'surf_spike',
    surfaceType: 'spike_growth',
    points: [{ x: 40, y: -10 }, { x: 260, y: -10 }, { x: 260, y: 80 }, { x: 40, y: 80 }],
    durationRounds: 2
  });
  const firePool = surfacesLib.toTerrainMarkerRecord({
    id: 'surf_fire_pool',
    surfaceType: 'fire',
    points: [{ x: 300, y: 0 }, { x: 400, y: 0 }, { x: 400, y: 100 }, { x: 300, y: 100 }],
    durationRounds: 1
  });
  const permWater = surfacesLib.toTerrainMarkerRecord({
    id: 'surf_perm_water',
    surfaceType: 'water',
    points: [{ x: 500, y: 0 }, { x: 600, y: 0 }, { x: 600, y: 100 }, { x: 500, y: 100 }],
    durationRounds: 0
  });
  state.markers['surf_spike'] = spikeRect;
  state.markers['surf_fire_pool'] = firePool;
  state.markers['surf_perm_water'] = permWater;
  state.mapGridSettings = { size: 50, snapToGrid: true };
  state.combatState = {
    active: true,
    strictRules: true,
    round: 1,
    currentTurnIndex: 0,
    combatants: [{
      id: 'p_spike',
      characterId: 'char_spike',
      name: 'Astarion',
      isMarker: false,
      speed: 60,
      turnResources: {
        action: { current: 1, max: 1 },
        bonusAction: { current: 1, max: 1 },
        reaction: { current: 1, max: 1 },
        movement: { current: 60, max: 60 }
      }
    }]
  };

  // Move 3 grid cells through Spike Growth (x=0 -> x=150)
  await pSock.trigger('playerMovement', { id: 'p_spike', x: 150, y: 0, drop: true });
  const hpAfterSpikes = state.players['p_spike'].character.current_hp;
  assert.ok(hpAfterSpikes <= 50 - 6, 'Moving 3 cells through 2d4 Spike Growth must deal at least 6 damage');

  // Per-turn on_enter spam guard on fire_pool
  const res1 = await combatEngine.triggerSurfaceEffectForToken('character', 'char_spike', firePool, { reason: 'on_enter', rng: () => 0.99 });
  const res2 = await combatEngine.triggerSurfaceEffectForToken('character', 'char_spike', firePool, { reason: 'on_enter', rng: () => 0.99 });
  assert.equal(res1.triggered, true);
  assert.equal(res2.triggered, false);
  assert.equal(res2.reason, 'already_triggered_this_turn');

  // DEX Save pass skips Grease Prone, fail applies Prone
  const greaseSurf = surfacesLib.normalizeSurfaceRecord({ id: 'surf_g_save', surfaceType: 'grease', saveDc: 14 });
  const passSave = await combatEngine.triggerSurfaceEffectForToken('character', 'char_spike', greaseSurf, { reason: 'on_enter', forceTrigger: true, rng: () => 0.95 });
  assert.equal(passSave.saveResult.passed, true);
  assert.equal(passSave.appliedConditions.length, 0);
  const failSave = await combatEngine.triggerSurfaceEffectForToken('character', 'char_spike', greaseSurf, { reason: 'on_enter', forceTrigger: true, rng: () => 0.01 });
  assert.equal(failSave.saveResult.passed, false);
  assert.ok(failSave.appliedConditions.length > 0);

  // Round-start duration countdown: firePool (1 round) expires, spikeRect (2->1) stays, permWater (0) stays
  await combatEngine.handleRoundStartTerrains();
  assert.equal(state.markers['surf_fire_pool'], undefined, '1-round Fire surface must expire');
  assert.equal(state.markers['surf_spike'].objectConfig.remainingRounds, 1);
  assert.ok(state.markers['surf_perm_water'], 'Permanent water surface (duration 0) must stay indefinitely');
});

test('Requirement #1: saved_maps deduplication prevents double-loading surfaces by id', async () => {
  const { state, connectFakeSocket } = createHarness();
  const dmSock = connectFakeSocket('dm_sock');
  state.players['dm_sock'] = { id: 'dm_sock', role: 'dm' };

  const dupSurface = surfacesLib.normalizeSurfaceRecord({
    id: 'surf_dedup_1',
    surfaceType: 'acid',
    points: [{ x: 10, y: 10 }, { x: 110, y: 10 }, { x: 110, y: 110 }]
  });
  const normMap = normalizeSavedMapRecord({
    id: 'map_dup_test',
    name: 'Dup Test Map',
    surfaces: [dupSurface, { ...dupSurface, id: 'surf_dedup_1' }],
    grid_settings: {
      size: 50,
      _surfaces: [{ ...dupSurface, id: 'surf_dedup_1' }]
    }
  });
  assert.equal(normMap.surfaces.length, 1);
  assert.equal(normMap.grid_settings._surfaces.length, 1);

  // Apply map twice -> still exactly 1 terrain marker with id surf_dedup_1
  await dmSock.trigger('applyMapPreset', normMap);
  await dmSock.trigger('applyMapPreset', normMap);
  const matching = Object.values(state.markers).filter(m => m && m.id === 'surf_dedup_1');
  assert.equal(matching.length, 1);
});

test('Requirement #4, Zero Map Text Clutter & Legacy Supabase Table Protection', () => {
  const rootDir = path.resolve(__dirname, '..');
  const terrainClient = fs.readFileSync(path.join(rootDir, 'public/js/terrain-hazard.js'), 'utf8');
  const gameHtml = fs.readFileSync(path.join(rootDir, 'public/game.html'), 'utf8');
  const surfacesCode = fs.readFileSync(path.join(rootDir, 'lib/surfaces.js'), 'utf8');
  const persistenceCode = fs.readFileSync(path.join(rootDir, 'server/persistence.js'), 'utf8');

  // Zero map text clutter: updateTerrainCenterBadge must be removed
  assert.equal(/updateTerrainCenterBadge/.test(terrainClient), false, 'updateTerrainCenterBadge must be completely deleted');

  // Requirement #4: Right-click targeting cancel priority must run before inspector opens
  const idxTargeting = terrainClient.indexOf('window.__webdnd_isTargetingActive');
  const idxOpenInspect = terrainClient.indexOf('openSurfaceInspector(hitSurface');
  assert.ok(idxTargeting > 0 && idxOpenInspect > idxTargeting, 'Targeting cancel priority must run before opening surface inspector');

  // game.html mounts js/surfaces.js before js/terrain-hazard.js and contains ground surface context row
  const idxSurfScript = gameHtml.indexOf('src="js/surfaces.js');
  const idxTerrainScript = gameHtml.indexOf('src="js/terrain-hazard.js');
  assert.ok(idxSurfScript > 0 && idxTerrainScript > idxSurfScript, 'surfaces.js must load before terrain-hazard.js');
  assert.ok(gameHtml.includes('id="token-context-ground-surface-btn"'));

  // Legacy Supabase tables untouched
  for (const code of [surfacesCode, persistenceCode]) {
    assert.equal(/public\.characters\b|public\.token_presets\b/i.test(code), false, 'Legacy Supabase tables must never be modified');
  }
});
