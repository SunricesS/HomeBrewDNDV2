const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {
  DEATH_STATUSES,
  createDefaultDeathSaves,
  shouldUseDeathSaves,
  normalizeDeathSaves,
  applyDamageWhileDowned,
  evaluateZeroHpTransition,
  rollDeathSavingThrow,
  applyHealingToDeathState,
  resolveHelpOnDownedAlly,
  refillSpellSlots,
  computeShortRestOutcome,
  computeLongRestOutcome
} = require('../lib/death-saves-rest');

const {
  CONDITIONS_REGISTRY,
  evaluateAttackConditions,
  evaluateSavingThrow,
  computeTurnActionModifiers,
  doesConditionBreakConcentration
} = require('../lib/conditions');

const {
  normalizeBg3CharacterRecord,
  normalizeBg3NpcRecord,
  createNpcMapInstanceFromTemplate
} = require('../lib/game-rules');

const { createServerState } = require('../server/state');
const { createPersistenceManager } = require('../server/persistence');
const { createCombatEngine } = require('../server/combat-engine');
const { createPresetsManager } = require('../server/presets');
const { registerSocketHandlers } = require('../server/socket-handlers');
const { registerApiRoutes } = require('../server/routes/api');

function createHarness() {
  const state = createServerState();
  const emittedEvents = [];
  const socketEmitsById = {};

  const fakeIo = {
    emit: (ev, payload) => emittedEvents.push({ ev, payload }),
    to: (sid) => ({
      emit: (ev, payload) => {
        if (!socketEmitsById[sid]) socketEmitsById[sid] = [];
        socketEmitsById[sid].push({ ev, payload });
      }
    }),
    on: () => {}
  };

  let onConnectionCb = null;
  const mockIoServer = {
    ...fakeIo,
    on: (ev, cb) => { if (ev === 'connection') onConnectionCb = cb; }
  };

  const persistence = createPersistenceManager({ supabase: null, state });
  const combatEngine = createCombatEngine({ io: fakeIo, supabase: null, state, persistence });
  const presets = createPresetsManager({ supabase: null, state });

  const postHandlers = {};
  const fakeApp = {
    use: () => {},
    get: () => {},
    post: (p, h) => { postHandlers[p] = h; },
    put: () => {},
    delete: () => {}
  };

  registerApiRoutes({
    app: fakeApp,
    express: { json: () => (_req, _res, next) => next?.() },
    axios: {},
    io: fakeIo,
    supabase: null,
    state,
    combatEngine,
    persistence
  });
  registerSocketHandlers({
    io: mockIoServer,
    supabase: null,
    state,
    combatEngine,
    persistence,
    presets
  });

  const makeFakeSocket = (sid) => {
    const handlers = {};
    const sock = {
      id: sid,
      emit: (ev, payload) => {
        if (!socketEmitsById[sid]) socketEmitsById[sid] = [];
        socketEmitsById[sid].push({ ev, payload });
      },
      broadcast: { emit: () => {} },
      on: (ev, cb) => { handlers[ev] = cb; }
    };
    onConnectionCb(sock);
    return { sock, handlers };
  };

  const callPost = async (route, body) => {
    let statusCode = 200;
    let jsonBody = null;
    const res = {
      status: (c) => { statusCode = c; return res; },
      json: (obj) => { jsonBody = obj; return res; }
    };
    await postHandlers[route]({ body }, res);
    return { statusCode, body: jsonBody };
  };

  return { state, combatEngine, persistence, emittedEvents, socketEmitsById, makeFakeSocket, callPost };
}

test('unconscious condition enforces BG3/5e lockouts, incoming advantage, melee <=1 auto-crit, and auto-fail STR/DEX', () => {
  const eff = CONDITIONS_REGISTRY.unconscious;
  assert.ok(eff, 'unconscious exists in CONDITIONS_REGISTRY');
  assert.equal(doesConditionBreakConcentration({ key: 'unconscious' }), true);

  const mods = computeTurnActionModifiers([{ key: 'unconscious' }], 30);
  assert.equal(mods.disableAction, true);
  assert.equal(mods.disableBonusAction, true);
  assert.equal(mods.disableReaction, true);
  assert.equal(mods.immobilized, true);
  assert.equal(mods.movementMultiplier, 0);

  const strSave = evaluateSavingThrow({ ability: 'str', targetEffects: [{ key: 'unconscious' }] });
  const dexSave = evaluateSavingThrow({ ability: 'dex', targetEffects: [{ key: 'unconscious' }] });
  const wisSave = evaluateSavingThrow({ ability: 'wis', targetEffects: [{ key: 'unconscious' }] });
  assert.equal(strSave.autoFail, true);
  assert.equal(dexSave.autoFail, true);
  assert.equal(wisSave.autoFail, false);

  const meleeEval = evaluateAttackConditions({
    attackerEffects: [],
    targetEffects: [{ key: 'unconscious' }],
    distanceCells: 1,
    isWeaponAttack: true
  });
  assert.equal(meleeEval.hasConditionAdvantage, true);
  assert.equal(meleeEval.autoCrit, true);

  const rangedEval = evaluateAttackConditions({
    attackerEffects: [],
    targetEffects: [{ key: 'unconscious' }],
    distanceCells: 4,
    isWeaponAttack: true
  });
  assert.equal(rangedEval.hasConditionAdvantage, true);
  assert.equal(rangedEval.autoCrit, false);
});

test('0 HP transition differentiates Player vs Standard NPC vs Boss NPC with uses_death_saves and Massive Damage Instant Death', () => {
  // Player at 5 HP taking 10 dmg (maxHp = 30 -> overflow 5 < 30 -> downed)
  const playerDown = evaluateZeroHpTransition({
    oldHp: 5,
    newHp: 0,
    rawDamageAfterTemp: 10,
    maxHp: 30,
    entity: { name: 'Shadowheart' },
    isMarker: false,
    instantDeathEnabled: true
  });
  assert.equal(playerDown.deathSaves.status, DEATH_STATUSES.DOWNED);
  assert.deepEqual(playerDown.applyConditions, ['unconscious', 'prone']);
  assert.equal(playerDown.breakConcentration, true);
  assert.equal(playerDown.instantDeath, false);

  // Player at 5 HP taking 35 dmg (maxHp = 30 -> overflow 30 >= 30 -> instant dead when enabled)
  const instantDead = evaluateZeroHpTransition({
    oldHp: 5,
    newHp: 0,
    rawDamageAfterTemp: 35,
    maxHp: 30,
    entity: { name: 'Gale' },
    isMarker: false,
    instantDeathEnabled: true
  });
  assert.equal(instantDead.deathSaves.status, DEATH_STATUSES.DEAD);
  assert.equal(instantDead.instantDeath, true);
  assert.equal(instantDead.becameDead, true);

  // Instant Death disabled -> still goes downed instead of dead
  const massiveNoInstant = evaluateZeroHpTransition({
    oldHp: 5,
    newHp: 0,
    rawDamageAfterTemp: 35,
    maxHp: 30,
    entity: { name: 'Gale' },
    isMarker: false,
    instantDeathEnabled: false
  });
  assert.equal(massiveNoInstant.deathSaves.status, DEATH_STATUSES.DOWNED);
  assert.equal(massiveNoInstant.instantDeath, false);

  // Standard NPC (isMarker: true, uses_death_saves default false) -> dead on 0 HP
  const stdNpc = evaluateZeroHpTransition({
    oldHp: 4,
    newHp: 0,
    rawDamageAfterTemp: 6,
    maxHp: 12,
    entity: { name: 'Goblin' },
    isMarker: true
  });
  assert.equal(stdNpc.deathSaves.status, DEATH_STATUSES.DEAD);
  assert.equal(stdNpc.becameDead, true);

  // Boss/Ally NPC with uses_death_saves: true -> downed instead of dead
  const bossNpc = evaluateZeroHpTransition({
    oldHp: 8,
    newHp: 0,
    rawDamageAfterTemp: 10,
    maxHp: 120,
    entity: { name: 'Minthara', uses_death_saves: true },
    isMarker: true
  });
  assert.equal(bossNpc.deathSaves.status, DEATH_STATUSES.DOWNED);
  assert.equal(bossNpc.becameDowned, true);
  assert.equal(shouldUseDeathSaves({ uses_death_saves: true }, true), true);
  assert.equal(shouldUseDeathSaves({}, true), false);
  assert.equal(shouldUseDeathSaves({}, false), true);
});

test('Death Saving Throw rules: Nat 20 revives 1 HP, Nat 1 adds +2 fail, >=10 +1 succ (3 -> stabilized), <=9 +1 fail (3 -> dead), Bless/Bane/Equip bonus', () => {
  // Nat 20
  const nat20 = rollDeathSavingThrow({
    deathSaves: { status: 'downed', successes: 1, failures: 2 },
    fixedD20: 20
  });
  assert.equal(nat20.outcome, 'nat20_revive');
  assert.equal(nat20.hpGain, 1);
  assert.equal(nat20.deathSaves.status, DEATH_STATUSES.ALIVE);
  assert.equal(nat20.removeUnconscious, true);
  assert.equal(nat20.keepProne, true);
  assert.equal(nat20.autoEndTurn, false);

  // Nat 1 -> +2 fail -> 3 failures -> dead
  const nat1Dead = rollDeathSavingThrow({
    deathSaves: { status: 'downed', successes: 0, failures: 1 },
    fixedD20: 1
  });
  assert.equal(nat1Dead.outcome, 'dead');
  assert.equal(nat1Dead.deathSaves.failures, 3);
  assert.equal(nat1Dead.deathSaves.status, DEATH_STATUSES.DEAD);
  assert.equal(nat1Dead.autoEndTurn, true);

  // Bless (+3) pushes d20=7 to total 10 -> success; 3rd success -> stabilized
  const blessStab = rollDeathSavingThrow({
    deathSaves: { status: 'downed', successes: 2, failures: 1 },
    activeConditions: [{ key: 'blessed' }],
    fixedD20: 7,
    fixedBlessRoll: 3
  });
  assert.equal(blessStab.total, 10);
  assert.equal(blessStab.outcome, 'stabilized');
  assert.equal(blessStab.deathSaves.status, DEATH_STATUSES.STABILIZED);
  assert.equal(blessStab.deathSaves.successes, 3);

  // Bane (-3) drops d20=11 + equipBonus=1 = 12 - 3 = 9 -> failure
  const baneFail = rollDeathSavingThrow({
    deathSaves: { status: 'downed', successes: 0, failures: 0 },
    activeConditions: [{ key: 'bane' }],
    savingThrowBonus: 1,
    fixedD20: 11,
    fixedBaneRoll: 3
  });
  assert.equal(baneFail.total, 9);
  assert.equal(baneFail.outcome, 'failure');
  assert.equal(baneFail.deathSaves.failures, 1);
});

test('Damage at 0 HP adds +1 fail (ranged/normal) or +2 fail (crit / melee auto-crit) and breaks stabilized', () => {
  // Normal hit breaks stabilized back to downed + 1 fail
  const hitStab = applyDamageWhileDowned({
    deathSaves: { status: 'stabilized', successes: 3, failures: 0 },
    isCritical: false,
    isMeleeAttack: false
  });
  assert.equal(hitStab.brokeStabilized, true);
  assert.equal(hitStab.addedFailures, 1);
  assert.equal(hitStab.deathSaves.status, DEATH_STATUSES.DOWNED);
  assert.equal(hitStab.deathSaves.failures, 1);

  // Melee attack while downed -> +2 failures -> dead if already >= 1 fail
  const meleeHit = applyDamageWhileDowned({
    deathSaves: { status: 'downed', successes: 2, failures: 1 },
    isCritical: false,
    isMeleeAttack: true
  });
  assert.equal(meleeHit.addedFailures, 2);
  assert.equal(meleeHit.becameDead, true);
  assert.equal(meleeHit.deathSaves.status, DEATH_STATUSES.DEAD);
});

test('Healing and Help on downed ally behave per BG3 and 5e rules, and Dead blocks normal healing unless reviveDead', () => {
  const blockDead = applyHealingToDeathState({
    oldHp: 0,
    healAmount: 15,
    maxHp: 30,
    deathSaves: { status: 'dead', successes: 0, failures: 3 },
    reviveDead: false
  });
  assert.equal(blockDead.allowed, false);
  assert.equal(blockDead.blockedDead, true);

  const revivify = applyHealingToDeathState({
    oldHp: 0,
    healAmount: 1,
    maxHp: 30,
    deathSaves: { status: 'dead', successes: 0, failures: 3 },
    reviveDead: true
  });
  assert.equal(revivify.allowed, true);
  assert.equal(revivify.newHp, 1);
  assert.equal(revivify.deathSaves.status, DEATH_STATUSES.ALIVE);

  const helpBg3 = resolveHelpOnDownedAlly({
    deathSaves: { status: 'downed', successes: 1, failures: 2 },
    helpMode: 'bg3'
  });
  assert.equal(helpBg3.allowed, true);
  assert.equal(helpBg3.newHp, 1);
  assert.equal(helpBg3.deathSaves.status, DEATH_STATUSES.ALIVE);
  assert.equal(helpBg3.removeUnconscious, true);
  assert.equal(helpBg3.keepProne, true);

  const help5e = resolveHelpOnDownedAlly({
    deathSaves: { status: 'downed', successes: 1, failures: 2 },
    helpMode: '5e_stabilize'
  });
  assert.equal(help5e.allowed, true);
  assert.equal(help5e.newHp, 0);
  assert.equal(help5e.deathSaves.status, DEATH_STATUSES.STABILIZED);
  assert.equal(help5e.removeUnconscious, false);
});

test('computeShortRestOutcome and computeLongRestOutcome respect BG3 Short/Long Rest rules & locked condition preservation', () => {
  // Blocked for player in combat or 0 charges
  const blockedCombat = computeShortRestOutcome({ max_hp: 24, current_hp: 4, short_rests_remaining: 2 }, { isDmOverride: false, combatActive: true });
  assert.equal(blockedCombat.allowed, false);

  const blockedNoCharge = computeShortRestOutcome({ max_hp: 24, current_hp: 4, short_rests_remaining: 0 }, { isDmOverride: false, combatActive: false });
  assert.equal(blockedNoCharge.allowed, false);

  // Warlock downed at 0 HP receives floor(25/2)=12 HP, revives, clears used_weapon_actions, refills Pact slots (1..5), decrements short_rests_remaining
  const warlockShort = computeShortRestOutcome({
    class_name: 'Warlock',
    max_hp: 25,
    current_hp: 0,
    death_saves: { status: 'downed', successes: 1, failures: 2 },
    used_weapon_actions: ['lacerate', 'pommel_strike'],
    short_rests_remaining: 2,
    max_short_rests: 2,
    spell_slots: { 1: { max: 2, current: 0 }, 3: { max: 2, current: 0 }, 6: { max: 1, current: 0 } }
  });
  assert.equal(warlockShort.allowed, true);
  assert.equal(warlockShort.newHp, 12);
  assert.equal(warlockShort.revived, true);
  assert.equal(warlockShort.deathSaves.status, DEATH_STATUSES.ALIVE);
  assert.deepEqual(warlockShort.usedWeaponActions, []);
  assert.equal(warlockShort.rechargedWarlockSlots, true);
  assert.equal(warlockShort.spellSlots['1'].current, 2);
  assert.equal(warlockShort.spellSlots['3'].current, 2);
  assert.equal(warlockShort.spellSlots['6'].current, 0); // 6+ mystic arcanum not pact slot
  assert.equal(warlockShort.shortRestsRemaining, 1);

  // Long Rest: restores full HP, zeroes tempHp, refills all spell slots (1..9), resets short_rests_remaining = max_short_rests, preserves locked conditions only
  const longOutcome = computeLongRestOutcome({
    max_hp: 42,
    current_hp: 3,
    temp_hp: 9,
    short_rests_remaining: 0,
    max_short_rests: 2,
    used_weapon_actions: ['cleave'],
    death_saves: { status: 'stabilized', successes: 3, failures: 2 },
    spell_slots: { 1: { max: 4, current: 1 }, 7: { max: 1, current: 0 } },
    activeEffects: [
      { id: 'c1', key: 'poisoned', locked: false },
      { id: 'c2', key: 'frightened', locked: true },
      { id: 'c3', key: 'custom_curse', permanent: true }
    ]
  });
  assert.equal(longOutcome.newHp, 42);
  assert.equal(longOutcome.tempHp, 0);
  assert.equal(longOutcome.shortRestsRemaining, 2);
  assert.equal(longOutcome.spellSlots['1'].current, 4);
  assert.equal(longOutcome.spellSlots['7'].current, 1);
  assert.equal(longOutcome.deathSaves.status, DEATH_STATUSES.ALIVE);
  assert.deepEqual(longOutcome.usedWeaponActions, []);
  assert.equal(longOutcome.remainingConditions.map(c => c.id).join(','), 'c2,c3');
  assert.equal(longOutcome.clearedConditions.length, 1);
});

test('Engine + API + Socket integration: 0 HP downed + Concentration break + Melee Auto-Crit kill + Help revival + DM Overrides + Short/Long Rest', async () => {
  const h = createHarness();
  const dm = h.makeFakeSocket('sock_dm');
  const p1 = h.makeFakeSocket('sock_p1');
  const p2 = h.makeFakeSocket('sock_p2');

  h.state.dmSocketId = 'sock_dm';
  h.state.players.sock_dm = { id: 'sock_dm', role: 'dm', name: 'DM' };

  const charA = normalizeBg3CharacterRecord({
    id: 'char_a',
    name: 'Shadowheart',
    class_name: 'Cleric',
    level: 5,
    max_hp: 30,
    current_hp: 10,
    ac: 16,
    spell_slots: { 1: { max: 4, current: 1 }, 2: { max: 3, current: 0 } },
    short_rests_remaining: 2,
    max_short_rests: 2
  });
  const charB = normalizeBg3CharacterRecord({
    id: 'char_b',
    name: 'Laezel',
    class_name: 'Fighter',
    level: 5,
    max_hp: 40,
    current_hp: 35,
    ac: 18
  });

  h.state.players.sock_p1 = {
    id: 'sock_p1',
    role: 'player',
    name: 'P1',
    x: 100,
    y: 100,
    size: 50,
    character: charA,
    activeEffects: [],
    concentration: { id: 'conc_bless', spellName: 'Bless' }
  };
  h.state.players.sock_p2 = {
    id: 'sock_p2',
    role: 'player',
    name: 'P2',
    x: 150,
    y: 100,
    size: 50,
    character: charB,
    activeEffects: []
  };

  const bossMarker = createNpcMapInstanceFromTemplate({
    id: 'tpl_boss',
    name: 'Minthara',
    max_hp: 60,
    ac: 17,
    uses_death_saves: true
  }, { instanceId: 'marker_boss', x: 50, y: 100 });
  assert.equal(bossMarker.uses_death_saves, true);
  h.state.markers.marker_boss = bossMarker;

  h.state.combatState.active = true;
  h.state.combatState.round = 1;
  h.state.combatState.currentTurnIndex = 0;
  h.state.combatState.combatants = [
    { id: 'sock_p1', characterId: 'char_a', name: 'Shadowheart', hpCurrent: 10, hpMax: 30, isMarker: false, activeEffects: [], turnResources: null },
    { id: 'sock_p2', characterId: 'char_b', name: 'Laezel', hpCurrent: 35, hpMax: 40, isMarker: false, activeEffects: [], turnResources: null },
    { id: 'marker_boss', name: 'Minthara', hpCurrent: 60, hpMax: 60, isMarker: true, uses_death_saves: true, activeEffects: [], turnResources: null }
  ];

  // 1. Reduce Shadowheart to 0 HP via /api/combat/apply-damage -> Downed + Unconscious + Prone + Concentration Broken
  const dmg1 = await h.callPost('/api/combat/apply-damage', {
    targetType: 'character',
    targetId: 'char_a',
    damage: 12,
    attackerType: 'marker',
    attackerId: 'marker_boss',
    distanceCells: 1,
    attackType: 'physical'
  });
  assert.equal(dmg1.statusCode, 200);
  assert.equal(dmg1.body.newHp, 0);
  assert.equal(dmg1.body.deathSaves.status, 'downed');
  assert.equal(charA.death_saves.status, 'downed');
  assert.equal(h.state.players.sock_p1.concentration, null);
  assert.ok(h.combatEngine.getTokenActiveEffects('character', 'char_a').some(e => e.key === 'unconscious'));
  assert.ok(h.combatEngine.getTokenActiveEffects('character', 'char_a').some(e => e.key === 'prone'));

  // 2. Roll Death Save via API with fixedD20: 12 -> 1 success
  const dsRoll1 = await h.callPost('/api/combat/death-save', {
    targetType: 'character',
    targetId: 'char_a',
    fixedD20: 12,
    autoAdvance: false
  });
  assert.equal(dsRoll1.statusCode, 200);
  assert.equal(dsRoll1.body.result.deathSaves.successes, 1);

  // 3. Turn-start skips nothing and leaves turn playable while locking action economy on downed combatant
  h.state.combatState.currentTurnIndex = 0;
  await h.combatEngine.processCombatantTurnStart(h.state.combatState.combatants[0]);
  assert.equal(h.state.combatState.combatants[0].turnResources.action.current, 0);
  assert.equal(h.state.combatState.combatants[0].turnResources.movement.current, 0);

  // 4. Nat 20 revives Shadowheart at 1 HP and keeps Prone while removing Unconscious
  const nat20Res = await h.callPost('/api/combat/death-save', {
    targetType: 'character',
    targetId: 'char_a',
    fixedD20: 20,
    autoAdvance: false
  });
  assert.equal(nat20Res.statusCode, 200);
  assert.equal(charA.current_hp, 1);
  assert.equal(charA.death_saves.status, 'alive');
  assert.equal(h.combatEngine.getTokenActiveEffects('character', 'char_a').some(e => e.key === 'unconscious'), false);
  assert.equal(h.combatEngine.getTokenActiveEffects('character', 'char_a').some(e => e.key === 'prone'), true);

  // 5. Drop Shadowheart to 0 HP again, stabilize via DM socket, then hit with melee <=1 cell -> breaks stabilized & adds +2 failures
  await h.callPost('/api/combat/apply-damage', { targetType: 'character', targetId: 'char_a', damage: 2 });
  await dm.handlers.dmManageDeathState({ mode: 'stabilize', targetType: 'character', targetId: 'char_a' });
  assert.equal(charA.death_saves.status, 'stabilized');

  await h.callPost('/api/combat/apply-damage', {
    targetType: 'character',
    targetId: 'char_a',
    damage: 3,
    attackType: 'physical',
    distanceCells: 1
  });
  assert.equal(charA.death_saves.status, 'downed');
  assert.equal(charA.death_saves.failures, 2);

  // 6. Help action from Laezel (1 cell away) in BG3 mode brings Shadowheart back at 1 HP
  h.state.combatState.currentTurnIndex = 1;
  await h.combatEngine.processCombatantTurnStart(h.state.combatState.combatants[1]);
  await p2.handlers.executeCommonAction({
    actionId: 'help',
    combatantId: 'sock_p2',
    target: { type: 'character', id: 'char_a' }
  });
  assert.equal(charA.current_hp, 1);
  assert.equal(charA.death_saves.status, 'alive');

  // 7. Player cannot trigger Short Rest while combat is active; DM CAN
  await p1.handlers.triggerShortRest({ targetType: 'character', targetId: 'char_a' });
  const p1Errors = h.socketEmitsById.sock_p1?.filter(e => e.ev === 'turnResourceError') || [];
  assert.ok(p1Errors.length >= 1, 'player short rest blocked in combat');

  // Kill Shadowheart, verify normal healing blocked, DM Long Rest with reviveDead restores full HP + slots + short_rests_remaining
  await dm.handlers.dmManageDeathState({ mode: 'kill', targetType: 'character', targetId: 'char_a' });
  assert.equal(charA.death_saves.status, 'dead');

  const healDeadAttempt = await h.callPost('/api/combat/apply-damage', {
    targetType: 'character',
    targetId: 'char_a',
    heal: 15,
    actionNature: 'heal',
    healTarget: 'target',
    reviveDead: false
  });
  assert.equal(healDeadAttempt.statusCode, 200);
  assert.equal(healDeadAttempt.body.healApplied, 0);
  assert.equal(healDeadAttempt.body.newHp, 0);
  assert.equal(charA.current_hp, 0);
  assert.equal(charA.death_saves.status, 'dead');

  await dm.handlers.triggerLongRest({ scope: 'party', reviveDead: true });
  assert.equal(charA.current_hp, 30);
  assert.equal(charA.death_saves.status, 'alive');
  assert.equal(charA.spell_slots['2'].current, 3);
  assert.equal(charA.short_rests_remaining, 2);

  // Boss marker with uses_death_saves: true goes downed instead of dead at 0 HP
  const bossHit = await h.callPost('/api/combat/apply-damage', {
    targetType: 'marker',
    targetId: 'marker_boss',
    damage: 65
  });
  assert.equal(bossHit.body.newHp, 0);
  assert.equal(bossHit.body.deathSaves.status, 'downed');
});

test('Supabase Phase 5 SQL migration strictly targets only bg3_characters and bg3_npcs without touching legacy tables', () => {
  const sqlPath = path.join(__dirname, '..', 'scripts', 'supabase_bg3_death_saves_rest_migration.sql');
  const rawSql = fs.readFileSync(sqlPath, 'utf8');
  const execSql = rawSql.replace(/\/\*[\s\S]*?\*\//g, '').replace(/--[^\n]*/g, '');
  assert.match(execSql, /public\.bg3_characters/i);
  assert.match(execSql, /public\.bg3_npcs/i);
  assert.match(execSql, /ADD COLUMN IF NOT EXISTS death_saves/i);
  assert.match(execSql, /ADD COLUMN IF NOT EXISTS uses_death_saves/i);
  assert.match(execSql, /ADD COLUMN IF NOT EXISTS short_rests_remaining/i);
  assert.match(execSql, /ADD COLUMN IF NOT EXISTS max_short_rests/i);
  assert.doesNotMatch(execSql, /\bpublic\.characters\b/i);
  assert.doesNotMatch(execSql, /\btoken_presets\b/i);
});
