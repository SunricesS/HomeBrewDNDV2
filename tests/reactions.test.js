const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {
  REACTION_TIMEOUT_MS,
  REACTIONS_REGISTRY,
  getDefaultReactionPreferences,
  normalizeReactionPreferences,
  resolveEffectiveReactionMode,
  canUseReaction,
  evaluateOpportunityAttackTrigger,
  findOpportunityAttackCandidates,
  evaluateShieldReactionTrigger,
  evaluateCounterspellTrigger,
  resolveCounterspellOutcome,
  evaluateHellishRebukeTrigger,
  resolveHellishRebukeOutcome
} = require('../lib/reactions');

const {
  CONDITIONS_REGISTRY,
  resolveConditionKey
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

  return {
    state,
    emittedEvents,
    socketEmitsById,
    combatEngine,
    presets,
    makeFakeSocket,
    callPost
  };
}

test('Condition & Reaction registry contracts + default reaction preferences', () => {
  assert.ok(CONDITIONS_REGISTRY.shielded);
  assert.equal(CONDITIONS_REGISTRY.shielded.effects.acBonus, 5);
  assert.equal(CONDITIONS_REGISTRY.shielded.effects.immuneMagicMissile, true);
  assert.equal(CONDITIONS_REGISTRY.shielded.tickTiming, 'turn_start');
  assert.equal(resolveConditionKey({ name: 'Kalkan Büyüsü (+5 AC)' }), 'shielded');

  assert.equal(REACTION_TIMEOUT_MS, 10000);
  assert.deepEqual(Object.keys(REACTIONS_REGISTRY).sort(), ['counterspell', 'hellish_rebuke', 'opportunity_attack', 'shield']);

  const pcDefaults = getDefaultReactionPreferences(false);
  const npcDefaults = getDefaultReactionPreferences(true);
  assert.equal(pcDefaults.opportunity_attack, 'ask');
  assert.equal(pcDefaults.shield, 'ask');
  assert.equal(npcDefaults.opportunity_attack, 'auto');
  assert.equal(npcDefaults.counterspell, 'auto');

  const normPc = normalizeReactionPreferences({ shield: 'AUTO', counterspell: 'invalid', hellish_rebuke: 'off' }, false);
  assert.deepEqual(normPc, {
    opportunity_attack: 'ask',
    shield: 'auto',
    counterspell: 'ask',
    hellish_rebuke: 'off'
  });

  assert.equal(resolveEffectiveReactionMode('shield', normPc, 'off', false), 'off');
  assert.equal(resolveEffectiveReactionMode('shield', normPc, 'auto_only', false), 'auto');
  assert.equal(resolveEffectiveReactionMode('opportunity_attack', normPc, 'auto_only', false), 'off');
  assert.equal(resolveEffectiveReactionMode('opportunity_attack', normPc, 'interactive', false), 'ask');

  const chNorm = normalizeBg3CharacterRecord({ id: 'c1', name: 'Gale', reaction_preferences: { counterspell: 'auto' } });
  assert.equal(chNorm.reaction_preferences.counterspell, 'auto');
  assert.equal(chNorm.reaction_preferences.shield, 'ask');

  const npcNorm = normalizeBg3NpcRecord({ id: 'n1', name: 'Goblin', reaction_preferences: { shield: 'off' } });
  const npcInst = createNpcMapInstanceFromTemplate(npcNorm, { id: 'm1', x: 100, y: 100 });
  assert.equal(npcInst.reaction_preferences.shield, 'off');
  assert.equal(npcInst.reaction_preferences.opportunity_attack, 'auto');
});

test('Opportunity Attack reach (1 vs 2 reach weapon), Grid vs Freeform, exemptions & condition locks', () => {
  const reactorPos = { x: 100, y: 100, size: 50 };
  const startAdjacentGrid = { x: 150, y: 100, size: 50 }; // 1 cell away on 50px grid
  const endTwoCellsGrid = { x: 200, y: 100, size: 50 };   // 2 cells away
  const endThreeCellsGrid = { x: 250, y: 100, size: 50 }; // 3 cells away

  // Standard 1-cell melee weapon triggers OA when leaving 1->2
  const normalOA = evaluateOpportunityAttackTrigger({
    startPos: startAdjacentGrid,
    endPos: endTwoCellsGrid,
    reactorPos,
    gridSize: 50,
    snapToGrid: true
  });
  assert.equal(normalOA.triggered, true);
  assert.equal(normalOA.reachCells, 1);

  // Freeform mode triggers OA when moving outside 1-cell melee reach
  const freeformOA = evaluateOpportunityAttackTrigger({
    startPos: { x: 152, y: 100, size: 50 },
    endPos: { x: 260, y: 100, size: 50 },
    reactorPos,
    gridSize: 50,
    snapToGrid: false
  });
  assert.equal(freeformOA.triggered, true);

  // Reach weapon (2 cells): 1->2 does NOT trigger OA, 2->3 DOES trigger OA
  const reachEntity = {
    equippedWeapons: {
      mainHand: { name: 'Glaive', category: 'melee', properties: ['heavy', 'reach', 'two-handed'] }
    }
  };
  const reachStayInside = evaluateOpportunityAttackTrigger({
    startPos: startAdjacentGrid,
    endPos: endTwoCellsGrid,
    reactorPos,
    reactorEntity: reachEntity,
    gridSize: 50,
    snapToGrid: true
  });
  assert.equal(reachStayInside.triggered, false);
  assert.equal(reachStayInside.reachCells, 2);

  const reachLeaveOutside = evaluateOpportunityAttackTrigger({
    startPos: endTwoCellsGrid,
    endPos: endThreeCellsGrid,
    reactorPos,
    reactorEntity: reachEntity,
    gridSize: 50,
    snapToGrid: true
  });
  assert.equal(reachLeaveOutside.triggered, true);
  assert.equal(reachLeaveOutside.reachCells, 2);

  // Exemptions: Disengaged, Forced Movement (Shove), DM Free Move, Invisible Mover, Wall blocking LoS
  assert.equal(
    evaluateOpportunityAttackTrigger({
      moverEffects: [{ id: 'bg3_ca_disengaged', key: 'disengaged', effects: { disengaged: true } }],
      startPos: startAdjacentGrid,
      endPos: endTwoCellsGrid,
      reactorPos,
      gridSize: 50,
      snapToGrid: true
    }).triggered,
    false
  );
  assert.equal(
    evaluateOpportunityAttackTrigger({
      forcedMovement: true,
      startPos: startAdjacentGrid,
      endPos: endTwoCellsGrid,
      reactorPos,
      gridSize: 50,
      snapToGrid: true
    }).triggered,
    false
  );
  assert.equal(
    evaluateOpportunityAttackTrigger({
      dmFreeMove: true,
      startPos: startAdjacentGrid,
      endPos: endTwoCellsGrid,
      reactorPos,
      gridSize: 50,
      snapToGrid: true
    }).triggered,
    false
  );
  assert.equal(
    evaluateOpportunityAttackTrigger({
      moverEffects: [{ key: 'invisible', effects: { invisible: true } }],
      startPos: startAdjacentGrid,
      endPos: endTwoCellsGrid,
      reactorPos,
      gridSize: 50,
      snapToGrid: true
    }).triggered,
    false
  );
  assert.equal(
    evaluateOpportunityAttackTrigger({
      startPos: startAdjacentGrid,
      endPos: endTwoCellsGrid,
      reactorPos,
      gridSize: 50,
      snapToGrid: true,
      walls: [{ x1: 148, y1: 0, x2: 148, y2: 300 }]
    }).triggered,
    false
  );

  // Reactor Condition Locks (Dazed, Stunned, Paralyzed, Unconscious, Downed, 0 Reaction)
  for (const condKey of ['dazed', 'stunned', 'paralyzed', 'unconscious', 'incapacitated', 'lethargic']) {
    const chk = canUseReaction({
      combatActive: true,
      activeEffects: [{ key: condKey, effects: CONDITIONS_REGISTRY[condKey].effects }],
      reactionKey: 'opportunity_attack'
    });
    assert.equal(chk.allowed, false, `${condKey} should block reaction`);
  }
  assert.equal(
    canUseReaction({ combatActive: true, deathSaves: { status: 'downed' }, reactionKey: 'opportunity_attack' }).allowed,
    false
  );
  assert.equal(
    canUseReaction({ combatActive: true, turnResources: { reaction: { current: 0, max: 1 } }, reactionKey: 'opportunity_attack' }).allowed,
    false
  );
  assert.equal(
    canUseReaction({ combatActive: true, turnResources: { reaction: { current: 0, max: 1 } }, reactionKey: 'opportunity_attack', isDmOverride: true }).allowed,
    true
  );

  // Multi-combatant finder picks only opposing enemy in reach
  const found = findOpportunityAttackCandidates({
    moverCombatant: { id: 'pc1', isMarker: false },
    startPos: startAdjacentGrid,
    endPos: endTwoCellsGrid,
    combatants: [
      { id: 'pc1', isMarker: false },
      { id: 'pc2', isMarker: false },
      { id: 'npc1', isMarker: true, name: 'Orc' }
    ],
    getCombatantContext: (c) => ({
      pos: c.id === 'npc1' ? reactorPos : { x: 150, y: 150, size: 50 },
      entity: c,
      activeEffects: []
    }),
    gridSize: 50,
    snapToGrid: true
  });
  assert.equal(found.length, 1);
  assert.equal(found[0].reactorId, 'npc1');
});

test('Shield smart trigger, Counterspell contest, and Hellish Rebuke upcasting/saves', () => {
  const wizardEntity = {
    assignedAttacks: ['bg3_shield', 'bg3_counterspell', 'bg3_hellish_rebuke'],
    spell_slots: { '1': { current: 2, max: 4 }, '3': { current: 1, max: 2 } }
  };

  // Shield: miss (14 vs 15), overkill (20 vs 15), Nat20 crit (19 with d20=20), autoHit all suppressed; 18 triggers
  assert.equal(evaluateShieldReactionTrigger({ hitRoll: 10, modifiedRoll: 14, targetAC: 15, defenderEntity: wizardEntity }).reasonCode, 'already_miss');
  assert.equal(evaluateShieldReactionTrigger({ hitRoll: 14, modifiedRoll: 20, targetAC: 15, defenderEntity: wizardEntity }).reasonCode, 'overkill_ac');
  assert.equal(evaluateShieldReactionTrigger({ hitRoll: 20, modifiedRoll: 19, targetAC: 15, isCritical: true, defenderEntity: wizardEntity }).reasonCode, 'nat20_crit');
  assert.equal(evaluateShieldReactionTrigger({ hitRoll: 10, modifiedRoll: 18, targetAC: 15, isAutoHit: true, defenderEntity: wizardEntity }).reasonCode, 'auto_hit');

  const shieldOk = evaluateShieldReactionTrigger({ hitRoll: 12, modifiedRoll: 18, targetAC: 15, defenderEntity: wizardEntity });
  assert.equal(shieldOk.triggered, true);
  assert.equal(shieldOk.shieldedAC, 20);
  assert.deepEqual(shieldOk.availableSlotLevels, [1, 3]);

  // Counterspell: Cantrip (0) or out of range (>12) ignored; Lv5 enemy spell triggers; same-slot auto vs lower-slot DC 10+lvl check
  assert.equal(evaluateCounterspellTrigger({ incomingSpellLevel: 0, isSpell: true, reactorEntity: wizardEntity }).reasonCode, 'not_spell');
  assert.equal(evaluateCounterspellTrigger({ incomingSpellLevel: 3, isSpell: true, distanceCells: 13, reactorEntity: wizardEntity }).reasonCode, 'out_of_range');
  const csOk = evaluateCounterspellTrigger({ incomingSpellLevel: 5, isSpell: true, distanceCells: 6, reactorEntity: wizardEntity });
  assert.equal(csOk.triggered, true);
  assert.equal(csOk.dc, 15);
  assert.deepEqual(csOk.availableSlotLevels, [3]);

  const csAuto = resolveCounterspellOutcome({ counterspellSlotLevel: 3, incomingSpellLevel: 3 });
  assert.equal(csAuto.autoSuccess, true);
  assert.equal(csAuto.countered, true);

  const csFail = resolveCounterspellOutcome({ counterspellSlotLevel: 3, incomingSpellLevel: 5, spellcastingAbilityMod: 4, fixedD20: 10 });
  assert.equal(csFail.autoSuccess, false);
  assert.equal(csFail.total, 14);
  assert.equal(csFail.countered, false);

  const csBlessPass = resolveCounterspellOutcome({
    counterspellSlotLevel: 3,
    incomingSpellLevel: 5,
    spellcastingAbilityMod: 4,
    activeConditions: [{ key: 'blessed', effects: { blessed: true } }],
    fixedD20: 10,
    fixedBlessRoll: 2
  });
  assert.equal(csBlessPass.total, 16);
  assert.equal(csBlessPass.countered, true);

  // Hellish Rebuke: 0 HP defender cannot cast; upcast Lv2 deals 3d10 Fire with DEX save half + resistance
  assert.equal(
    evaluateHellishRebukeTrigger({ damageTaken: 10, defenderHpAfter: 0, defenderEntity: wizardEntity }).reasonCode,
    'not_alive'
  );
  assert.equal(
    evaluateHellishRebukeTrigger({ damageTaken: 10, defenderHpAfter: 12, distanceCells: 6, defenderEntity: wizardEntity }).triggered,
    true
  );

  const hrFail = resolveHellishRebukeOutcome({ slotLevel: 2, spellSaveDC: 14, targetDexSaveMod: 2, fixedDiceRolls: [8, 7, 5], fixedSaveRoll: 5 });
  assert.equal(hrFail.diceCount, 3);
  assert.equal(hrFail.rawFireDamage, 20);
  assert.equal(hrFail.savePassed, false);
  assert.equal(hrFail.finalDamage, 20);

  const hrPassRes = resolveHellishRebukeOutcome({
    slotLevel: 2,
    spellSaveDC: 14,
    targetDexSaveMod: 2,
    targetResistances: ['fire'],
    fixedDiceRolls: [8, 7, 5],
    fixedSaveRoll: 15
  });
  assert.equal(hrPassRes.savePassed, true);
  assert.equal(hrPassRes.damageBeforeDefense, 10);
  assert.equal(hrPassRes.finalDamage, 5);
});

test('Backend Phase 6: Auto Counterspell, Auto Shield (+expiry), Magic Missile Immunity, and Ask Shield Rollback', async () => {
  const h = createHarness();
  const { state, combatEngine, callPost, presets } = h;

  state.attackPresets = presets.DEFAULT_ATTACK_PRESETS;
  state.players['pc_sock'] = {
    id: 'pc_sock',
    name: 'Gale',
    x: 100,
    y: 100,
    size: 50,
    isMarker: false,
    character: {
      id: 'char_pc',
      name: 'Gale',
      ac: 14,
      hp_current: 30,
      hp_max: 30,
      speed: 30,
      stats: { str: 10, dex: 14, con: 14, int: 18, wis: 12, cha: 10 },
      spell_slots: { '1': { current: 2, max: 4 }, '3': { current: 2, max: 2 } },
      assignedAttacks: ['bg3_shield', 'bg3_hellish_rebuke'],
      reaction_preferences: { opportunity_attack: 'ask', shield: 'auto', counterspell: 'ask', hellish_rebuke: 'ask' }
    }
  };

  state.markers['npc_mage'] = {
    id: 'npc_mage',
    name: 'Drow Mage',
    objectType: 'creature',
    x: 200,
    y: 100,
    size: 50,
    ac: 14,
    hp: 40,
    maxHp: 40,
    stats: { str: 10, dex: 14, con: 12, int: 18, wis: 12, cha: 12 },
    spell_slots: { '1': { current: 2, max: 2 }, '3': { current: 1, max: 1 } },
    assignedAttacks: ['bg3_counterspell', 'bg3_magic_missile'],
    reaction_preferences: { opportunity_attack: 'auto', shield: 'auto', counterspell: 'auto', hellish_rebuke: 'auto' }
  };

  state.combatState = {
    active: true,
    round: 1,
    currentTurnIndex: 0,
    strictRules: true,
    reactionMode: 'interactive',
    pendingReaction: null,
    combatants: [
      {
        id: 'pc_sock',
        characterId: 'char_pc',
        isMarker: false,
        name: 'Gale',
        turnResources: { action: { current: 1, max: 1 }, bonusAction: { current: 1, max: 1 }, reaction: { current: 1, max: 1 }, movement: { current: 30, max: 30 } }
      },
      {
        id: 'npc_mage',
        isMarker: true,
        objectType: 'creature',
        name: 'Drow Mage',
        turnResources: { action: { current: 1, max: 1 }, bonusAction: { current: 1, max: 1 }, reaction: { current: 1, max: 1 }, movement: { current: 30, max: 30 } }
      }
    ]
  };

  // 1. PC casts Lv 3 Fireball -> Drow Mage (auto Counterspell) cancels it cleanly!
  const csAtk = await callPost('/api/combat/attack', {
    attacker: { type: 'character', id: 'char_pc' },
    attackerStats: { int: 18 },
    target: { type: 'marker', id: 'npc_mage' },
    targetAC: 14,
    attackType: 'spell',
    actionNature: 'damage',
    usedSpellLevel: 3,
    baseSpellLevel: 3,
    spellName: 'Fireball',
    physical: {},
    element1: { d6: 8 }
  });
  assert.equal(csAtk.statusCode, 200);
  assert.equal(csAtk.body.countered, true);
  assert.equal(csAtk.body.totalDamage, 0);
  assert.equal(state.combatState.combatants[1].turnResources.reaction.current, 0);
  assert.equal(state.markers['npc_mage'].spell_slots['3'].current, 0);

  // 2. NPC attacks Gale with hitRoll=10, modified=16 vs AC=14 -> Gale Auto-Shield turns Hit into Miss + grants shielded (+5 AC)
  const shAtk = await callPost('/api/combat/attack', {
    attacker: { type: 'marker', id: 'npc_mage' },
    attackerStats: { str: 18, dex: 14, proficiency: 2 },
    flatAttackBonus: 6,
    target: { type: 'character', id: 'char_pc' },
    targetAC: 14,
    attackType: 'physical',
    actionNature: 'damage',
    fixedD20: 10,
    attackCount: 1,
    physical: { d6: 2 }
  });
  assert.equal(shAtk.statusCode, 200);
  assert.equal(shAtk.body.shieldTriggered, true);
  assert.equal(shAtk.body.attacks[0].hit, false);
  assert.equal(shAtk.body.totalDamage, 0);
  assert.equal(state.players['pc_sock'].character.spell_slots['1'].current, 1);
  assert.equal(state.combatState.combatants[0].turnResources.reaction.current, 0);
  assert.ok(combatEngine.getTokenActiveEffects('character', 'char_pc').some(e => e.key === 'shielded'));

  // 3. Magic Missile against shielded Gale is completely negated
  const mmAtk = await callPost('/api/combat/attack', {
    attacker: { type: 'marker', id: 'npc_mage' },
    target: { type: 'character', id: 'char_pc' },
    targetAC: 14,
    attackType: 'spell',
    actionNature: 'damage',
    autoHit: true,
    presetId: 'bg3_magic_missile',
    spellName: 'Magic Missile',
    attackCount: 3,
    element1: { d4: 1 }
  });
  assert.equal(mmAtk.statusCode, 200);
  assert.equal(mmAtk.body.attacks[0].hit, false);
  assert.match(mmAtk.body.attacks[0].breakdown, /Magic Missile/i);
  assert.equal(mmAtk.body.totalDamage, 0);

  // 4. Advance turn back to Gale -> Shield expires on next_turn_start!
  combatEngine.processCombatantTurnStart(state.combatState.combatants[0]);
  assert.equal(combatEngine.getTokenActiveEffects('character', 'char_pc').some(e => e.key === 'shielded'), false);
  assert.equal(state.combatState.combatants[0].turnResources.reaction.current, 1);

  // 5. Switch Gale Shield pref to 'ask' -> attack hits & applies 8 dmg, then 'use' rolls HP back 22 -> 30 & applies shielded!
  state.players['pc_sock'].character.reaction_preferences.shield = 'ask';
  const askAtk = await callPost('/api/combat/attack', {
    attacker: { type: 'marker', id: 'npc_mage' },
    attackerStats: { str: 18, dex: 14, proficiency: 2 },
    flatAttackBonus: 6,
    target: { type: 'character', id: 'char_pc' },
    targetAC: 14,
    attackType: 'physical',
    actionNature: 'damage',
    fixedD20: 10,
    attackCount: 1,
    physical: { d6: 1 }
  });
  assert.equal(askAtk.statusCode, 200);
  assert.equal(askAtk.body.shieldTriggered, false);
  assert.equal(askAtk.body.attacks[0].hit, true);

  const dmgRes = await callPost('/api/combat/apply-damage', {
    targetType: 'character',
    targetId: 'char_pc',
    damage: 8,
    attackerType: 'marker',
    attackerId: 'npc_mage',
    attackType: 'physical'
  });
  assert.equal(dmgRes.statusCode, 200);
  assert.equal(state.players['pc_sock'].character.hp_current, 22);
  assert.ok(state.combatState.pendingReaction);
  assert.equal(state.combatState.pendingReaction.reactionKey, 'shield');

  const decRes = await combatEngine.resolveReactionDecision(state.combatState.pendingReaction.id, {
    decision: 'use',
    slotLevel: 1
  });
  assert.equal(decRes.ok, true);
  assert.equal(decRes.used, true);
  assert.equal(state.players['pc_sock'].character.hp_current, 30);
  assert.equal(state.players['pc_sock'].character.spell_slots['1'].current, 0);
  assert.ok(combatEngine.getTokenActiveEffects('character', 'char_pc').some(e => e.key === 'shielded'));
});

test('Backend Phase 6: OA via playerMovement, Hellish Rebuke ask, Timeout auto-pass, DM skip & global reactionMode', async () => {
  const h = createHarness();
  const { state, combatEngine, makeFakeSocket, presets } = h;
  state.attackPresets = presets.DEFAULT_ATTACK_PRESETS;

  const dmSock = makeFakeSocket('dm_sock');
  const pcSock = makeFakeSocket('pc_sock');
  state.dmSocketId = 'dm_sock';
  state.players['dm_sock'] = { id: 'dm_sock', name: 'DM', role: 'dm' };
  state.players['pc_sock'] = {
    id: 'pc_sock',
    name: 'Wyll',
    x: 150,
    y: 100,
    size: 50,
    isMarker: false,
    character: {
      id: 'char_wyll',
      name: 'Wyll',
      ac: 15,
      hp_current: 28,
      hp_max: 28,
      speed: 30,
      stats: { str: 10, dex: 14, con: 14, int: 10, wis: 10, cha: 18 },
      spell_slots: { '1': { current: 2, max: 2 } },
      assignedAttacks: ['bg3_hellish_rebuke'],
      reaction_preferences: { opportunity_attack: 'ask', shield: 'ask', counterspell: 'ask', hellish_rebuke: 'ask' }
    }
  };

  state.markers['orc_1'] = {
    id: 'orc_1',
    name: 'Orc Brute',
    objectType: 'creature',
    x: 100,
    y: 100,
    size: 50,
    ac: 13,
    hp: 30,
    maxHp: 30,
    stats: { str: 16, dex: 12, con: 14, int: 8, wis: 10, cha: 8 },
    reaction_preferences: { opportunity_attack: 'auto', shield: 'off', counterspell: 'off', hellish_rebuke: 'off' }
  };

  state.combatState = {
    active: true,
    round: 1,
    currentTurnIndex: 0,
    strictRules: true,
    reactionMode: 'interactive',
    pendingReaction: null,
    combatants: [
      {
        id: 'pc_sock',
        characterId: 'char_wyll',
        isMarker: false,
        name: 'Wyll',
        turnResources: { action: { current: 1, max: 1 }, bonusAction: { current: 1, max: 1 }, reaction: { current: 1, max: 1 }, movement: { current: 30, max: 30 } }
      },
      {
        id: 'orc_1',
        isMarker: true,
        objectType: 'creature',
        name: 'Orc Brute',
        turnResources: { action: { current: 1, max: 1 }, bonusAction: { current: 1, max: 1 }, reaction: { current: 1, max: 1 }, movement: { current: 30, max: 30 } }
      }
    ]
  };
  state.players['pc_sock'].committedX = 150;
  state.players['pc_sock'].committedY = 100;

  // 1. DM toggles reactionMode to 'off' -> PC walks out of reach -> NO OA triggered
  dmSock.handlers['toggleCombatReactionMode']('off');
  assert.equal(state.combatState.reactionMode, 'off');
  await pcSock.handlers['playerMovement']({ id: 'pc_sock', x: 250, y: 100, drop: true });
  assert.equal(state.combatState.combatants[1].turnResources.reaction.current, 1);

  // Reset position & set reactionMode back to 'interactive' -> PC drops out of melee reach -> Orc auto-OA spends reaction!
  state.players['pc_sock'].x = 150;
  state.players['pc_sock'].committedX = 150;
  state.players['pc_sock'].committedY = 100;
  state.combatState.combatants[0].turnResources.movement.current = 30;
  dmSock.handlers['toggleCombatReactionMode']('interactive');
  await pcSock.handlers['playerMovement']({ id: 'pc_sock', x: 250, y: 100, drop: true });
  assert.equal(state.combatState.combatants[1].turnResources.reaction.current, 0);

  // 2. Enqueue Hellish Rebuke ('ask') and verify 35ms timeout auto-passes without blocking!
  const hrTimeout = await combatEngine.enqueueOrExecuteReaction({
    reactionKey: 'hellish_rebuke',
    reactorType: 'character',
    reactorId: 'char_wyll',
    reactorName: 'Wyll',
    triggerTargetType: 'marker',
    triggerTargetId: 'orc_1',
    triggerTargetName: 'Orc Brute',
    availableSlotLevels: [1],
    defaultSlotLevel: 1,
    summary: 'Cehennem Azabı?'
  }, { timeoutMs: 35 });
  assert.equal(hrTimeout.status, 'pending');
  assert.ok(state.combatState.pendingReaction);

  await new Promise(resolve => setTimeout(resolve, 90));
  assert.equal(state.combatState.pendingReaction, null);
  assert.equal(state.players['pc_sock'].character.spell_slots['1'].current, 2);

  // 3. Enqueue Hellish Rebuke ('ask') again and resolve via 'use' -> deals fire damage & deducts slot + reaction!
  const hrUse = await combatEngine.enqueueOrExecuteReaction({
    reactionKey: 'hellish_rebuke',
    reactorType: 'character',
    reactorId: 'char_wyll',
    reactorName: 'Wyll',
    triggerTargetType: 'marker',
    triggerTargetId: 'orc_1',
    triggerTargetName: 'Orc Brute',
    availableSlotLevels: [1],
    defaultSlotLevel: 1,
    summary: 'Cehennem Azabı?'
  }, { timeoutMs: 5000 });
  assert.equal(hrUse.status, 'pending');

  const execHr = await combatEngine.resolveReactionDecision(hrUse.reactionId, {
    decision: 'use',
    slotLevel: 1,
    fixedDiceRolls: [7, 6],
    fixedSaveRoll: 3
  });
  assert.equal(execHr.ok, true);
  assert.equal(execHr.used, true);
  assert.equal(state.markers['orc_1'].hp, 17); // 30 - 13
  assert.equal(state.players['pc_sock'].character.spell_slots['1'].current, 1);
  assert.equal(state.combatState.combatants[0].turnResources.reaction.current, 0);

  // 4. DM force-skip clears pending reaction immediately
  state.combatState.combatants[0].turnResources.reaction.current = 1;
  const hrDmSkip = await combatEngine.enqueueOrExecuteReaction({
    reactionKey: 'opportunity_attack',
    reactorType: 'character',
    reactorId: 'char_wyll',
    reactorName: 'Wyll',
    triggerTargetType: 'marker',
    triggerTargetId: 'orc_1',
    triggerTargetName: 'Orc Brute',
    summary: 'Fırsat Saldırısı?'
  }, { timeoutMs: 5000 });
  assert.ok(state.combatState.pendingReaction);
  await dmSock.handlers['dmForceSkipReaction']({ reactionId: hrDmSkip.reactionId });
  assert.equal(state.combatState.pendingReaction, null);
  assert.equal(state.combatState.combatants[0].turnResources.reaction.current, 1);
});

test('Phase 6 presets & Supabase SQL migration protect legacy tables', () => {
  const { COMPREHENSIVE_ATTACK_PRESETS } = require('../data/bg3-presets');
  const shield = COMPREHENSIVE_ATTACK_PRESETS.find(p => p.id === 'bg3_shield');
  const cs = COMPREHENSIVE_ATTACK_PRESETS.find(p => p.id === 'bg3_counterspell');
  const hr = COMPREHENSIVE_ATTACK_PRESETS.find(p => p.id === 'bg3_hellish_rebuke');

  assert.ok(shield);
  assert.equal(shield.actionCost, 'reaction');
  assert.equal(shield.reactionKey, 'shield');
  assert.equal(cs.actionCost, 'reaction');
  assert.equal(cs.reactionKey, 'counterspell');
  assert.equal(hr.actionCost, 'reaction');
  assert.equal(hr.reactionKey, 'hellish_rebuke');

  const sql = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'supabase_bg3_reactions_migration.sql'), 'utf8');
  assert.match(sql, /public\.bg3_characters/i);
  assert.match(sql, /public\.bg3_npcs/i);
  assert.match(sql, /public\.attack_presets/i);
  assert.equal(/public\.characters\b/i.test(sql), false);
  assert.equal(/public\.token_presets\b/i.test(sql), false);
});
