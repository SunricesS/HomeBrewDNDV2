const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {
  CONDITIONS_REGISTRY,
  resolveConditionKey,
  createConditionInstance,
  doesConditionBreakConcentration,
  computeTurnActionModifiers,
  computeConditionACModifier,
  evaluateAttackConditions,
  evaluateOffensiveActionClearances,
  evaluateSavingThrow,
  computeConcentrationDC,
  rollConcentrationSave,
  getStandUpCost,
  formatConditionRichTooltip,
  getWikiSpellConditionSpec
} = require('../lib/conditions');

const {
  createTurnResources,
  computeEffectiveTurnSpeed,
  evaluateActionSpend
} = require('../lib/action-economy');

const {
  WEAPON_ACTIONS_REGISTRY,
  calculateEffectiveStats
} = require('../lib/game-rules');

const { createServerState } = require('../server/state');
const { createPersistenceManager } = require('../server/persistence');
const { createCombatEngine } = require('../server/combat-engine');
const { createPresetsManager } = require('../server/presets');
const { registerSocketHandlers } = require('../server/socket-handlers');
const { registerApiRoutes } = require('../server/routes/api');
const { enrichAttackPresetsWithConditions } = require('../scripts/migrate_wiki_spells_conditions');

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

  return { state, emittedEvents, socketEmitsById, combatEngine, makeFakeSocket, callPost };
}

test('Condition Registry: all 17+ canonical BG3/5e conditions, aliases, tooltips & rule calculations', () => {
  const requiredKeys = [
    'prone', 'stunned', 'paralyzed', 'incapacitated', 'lethargic',
    'restrained', 'frightened', 'blinded', 'poisoned', 'invisible', 'greater_invisible',
    'dazed', 'gaping_wounds', 'hamstrung', 'bleeding', 'burning', 'acid',
    'blessed', 'bane', 'hasted'
  ];
  for (const key of requiredKeys) {
    assert.ok(CONDITIONS_REGISTRY[key], `Missing canonical condition: ${key}`);
  }

  assert.equal(resolveConditionKey('bg3_wa_bleeding'), 'bleeding');
  assert.equal(resolveConditionKey('Yere Düşmüş'), 'prone');
  assert.equal(resolveConditionKey('Greater Invisibility'), 'greater_invisible');
  assert.equal(resolveConditionKey('unknown_homebrew_foo'), null);

  // Prone: melee (<=1 cell) gets Advantage, ranged (>1 cell) gets Disadvantage, attacker gets Disadvantage
  const proneEff = createConditionInstance({ key: 'prone', duration: 2 });
  const meleeVsProne = evaluateAttackConditions({ attackerEffects: [], targetEffects: [proneEff], distanceCells: 1 });
  assert.equal(meleeVsProne.netAdvantage, true);
  const rangedVsProne = evaluateAttackConditions({ attackerEffects: [], targetEffects: [proneEff], distanceCells: 4 });
  assert.equal(rangedVsProne.netDisadvantage, true);
  const proneAttacking = evaluateAttackConditions({ attackerEffects: [proneEff], targetEffects: [], distanceCells: 1 });
  assert.equal(proneAttacking.netDisadvantage, true);

  // Paralyzed: STR/DEX saves auto-fail, incoming Advantage, Auto-Crit only on melee (<=1 cell)
  const paraEff = createConditionInstance({ key: 'paralyzed', duration: 2, spellName: 'Hold Person' });
  const meleeVsPara = evaluateAttackConditions({ attackerEffects: [], targetEffects: [paraEff], distanceCells: 1 });
  assert.equal(meleeVsPara.netAdvantage, true);
  assert.equal(meleeVsPara.autoCrit, true);
  const rangedVsPara = evaluateAttackConditions({ attackerEffects: [], targetEffects: [paraEff], distanceCells: 5 });
  assert.equal(rangedVsPara.netAdvantage, true);
  assert.equal(rangedVsPara.autoCrit, false);

  const paraStrSave = evaluateSavingThrow({ targetEffects: [paraEff], ability: 'str' });
  const paraDexSave = evaluateSavingThrow({ targetEffects: [paraEff], ability: 'dex' });
  const paraWisSave = evaluateSavingThrow({ targetEffects: [paraEff], ability: 'wis' });
  assert.equal(paraStrSave.autoFail, true);
  assert.equal(paraDexSave.autoFail, true);
  assert.equal(paraWisSave.autoFail, false);

  // Stunned: 0 resources + STR/DEX auto-fail + breaks concentration
  const stunEff = createConditionInstance({ key: 'stunned', duration: 1 });
  assert.equal(doesConditionBreakConcentration(stunEff), true);
  const stunRes = createTurnResources({ speed: 30, max_actions: 1, max_bonus_actions: 1, max_reactions: 1 }, [stunEff]);
  assert.equal(stunRes.action.current, 0);
  assert.equal(stunRes.bonusAction.current, 0);
  assert.equal(stunRes.reaction.current, 0);
  assert.equal(stunRes.movement.current, 0);
  assert.equal(stunRes.conditionLocks.action, true);

  // Restrained, Frightened, Blinded, Poisoned, Hamstrung, Hasted
  const restEff = createConditionInstance({ key: 'restrained', duration: 2 });
  assert.equal(computeEffectiveTurnSpeed({ speed: 30 }, [restEff]), 0);
  assert.equal(evaluateSavingThrow({ targetEffects: [restEff], ability: 'dex' }).netDisadvantage, true);
  const restAtk = evaluateAttackConditions({ attackerEffects: [restEff], targetEffects: [restEff] });
  assert.equal(restAtk.hasConditionAdvantage, true);
  assert.equal(restAtk.hasConditionDisadvantage, true);
  assert.equal(restAtk.netAdvantage, false);
  assert.equal(restAtk.netDisadvantage, false); // Adv + Disadv cancel out per 5e

  const hamEff = createConditionInstance({ key: 'hamstrung', duration: 2 });
  assert.equal(computeEffectiveTurnSpeed({ speed: 30 }, [hamEff]), 15);

  const hasteEff = createConditionInstance({ key: 'hasted', duration: 10 });
  const hasteRes = createTurnResources({ speed: 30, max_actions: 1 }, [hasteEff]);
  assert.equal(hasteRes.movement.max, 60);
  assert.equal(hasteRes.action.max, 2);
  assert.equal(hasteRes.action.current, 2);

  // Dazed: no reaction, WIS save Disadvantage, disables positive DEX bonus to AC
  const dazedEff = createConditionInstance({ key: 'dazed', duration: 1 });
  const dazedRes = createTurnResources({ speed: 30, max_actions: 1, max_reactions: 1 }, [dazedEff]);
  assert.equal(dazedRes.reaction.current, 0);
  assert.equal(dazedRes.action.current, 1);
  assert.equal(dazedRes.conditionLocks.reaction, true);
  assert.equal(evaluateSavingThrow({ targetEffects: [dazedEff], ability: 'wis' }).netDisadvantage, true);

  const dexCharStats = calculateEffectiveStats({ dex: 16, activeEffects: [dazedEff] }, []);
  assert.equal(dexCharStats.effectiveAC, 10); // 10 + 3 DEX disabled by Dazed = 10
  const heavyArmorStats = calculateEffectiveStats({
    dex: 16,
    inventory: [
      { invId: 'a1', itemId: 'plate', qty: 1, item: { id: 'plate', item_type: 'armor', name: 'Plate', armor_data: { armorType: 'heavy', baseAC: 18 } } }
    ],
    equipment: { armor: 'a1' },
    activeEffects: [dazedEff]
  }, []);
  assert.equal(heavyArmorStats.effectiveAC, 18); // Heavy armor added 0 DEX, so Dazed removes 0

  // Acid (-2 AC) & Hasted (+2 AC)
  const acidEff = createConditionInstance({ key: 'acid', duration: 2 });
  const acidAc = computeConditionACModifier({ dex: 12 }, [acidEff]);
  assert.equal(acidAc.acModifier, -2);
  const hasteAc = computeConditionACModifier({ dex: 12 }, [hasteEff]);
  assert.equal(hasteAc.acModifier, 2);

  // Gaping Wounds (+2 piercing on weapon hit only)
  const gwEff = createConditionInstance({ key: 'gaping_wounds', duration: 2 });
  assert.equal(evaluateAttackConditions({ targetEffects: [gwEff], isWeaponAttack: true }).extraDamageOnHit, 2);
  assert.equal(evaluateAttackConditions({ targetEffects: [gwEff], isWeaponAttack: false }).extraDamageOnHit, 0);

  // Rich tooltip formatting
  const tip = formatConditionRichTooltip(createConditionInstance({
    key: 'paralyzed',
    duration: 2,
    saveAbility: 'wis',
    saveDc: 14,
    repeatSaveTiming: 'turn_end',
    spellName: 'Hold Person',
    linkedConcentrationId: 'conc_1'
  }));
  assert.match(tip, /Paralyzed \(2 Rounds\)/);
  assert.match(tip, /Turn-End Repeat Save: WIS/);
  assert.match(tip, /Hold Person \(Conc\)/);
});

test('Concentration DC formula (Math.max(10, floor(dmg/2))) & CON Save with Bleeding/Bless/Bane/Proficiency', () => {
  assert.equal(computeConcentrationDC(1), 10);
  assert.equal(computeConcentrationDC(18), 10);
  assert.equal(computeConcentrationDC(22), 11);
  assert.equal(computeConcentrationDC(45), 22);

  // CON 14 (+2), CON save proficient Lv5 (+3), Blessed (+3 on 1d4), taking 24 dmg -> DC 12
  const resPass = rollConcentrationSave({
    damageTaken: 24,
    conMod: 2,
    conSaveProficient: true,
    proficiencyBonus: 3,
    activeConditions: [createConditionInstance({ key: 'blessed' })],
    d20Rolls: [5],
    fixedBlessRoll: 3
  });
  assert.equal(resPass.dc, 12);
  assert.equal(resPass.total, 13); // 5 + 2 + 3 + 3
  assert.equal(resPass.success, true);

  // Bleeding imposes CON save Disadvantage (picks lower d20: 4 vs 18 -> 4), Bane subtracts 2 -> fails DC 12
  const resBleedBane = rollConcentrationSave({
    damageTaken: 24,
    conMod: 2,
    conSaveProficient: false,
    proficiencyBonus: 2,
    activeConditions: [
      createConditionInstance({ key: 'bleeding' }),
      createConditionInstance({ key: 'bane' })
    ],
    d20Rolls: [18, 4],
    fixedBaneRoll: 2
  });
  assert.equal(resBleedBane.hasDisadvantage, true);
  assert.equal(resBleedBane.chosenRoll, 4);
  assert.equal(resBleedBane.total, 4); // 4 + 2 - 2
  assert.equal(resBleedBane.success, false);
});

test('Stage 2 Weapon Actions, Stage 3 Miss Cleanup (Hidden/Helped/Invisible) & Paralyzed Melee Auto-Crit via API', async () => {
  const { state, combatEngine, callPost } = createHarness();

  state.players['sock_hero'] = {
    id: 'sock_hero',
    role: 'player',
    x: 0,
    y: 0,
    size: 50,
    activeEffects: [],
    character: {
      id: 'char_hero',
      name: 'Laezel',
      level: 5,
      str: 18,
      con: 16,
      ac: 18,
      current_hp: 45,
      max_hp: 45,
      temp_hp: 0,
      saving_throw_proficiencies: ['STR', 'CON'],
      activeEffects: []
    }
  };
  state.markers['m_goblin'] = {
    id: 'm_goblin',
    name: 'Goblin',
    x: 50,
    y: 0,
    size: 50,
    hp: 30,
    maxHp: 30,
    ac: 15,
    stats: { str: 8, dex: 14, con: 10, int: 8, wis: 8, cha: 8 },
    activeEffects: []
  };

  // Stage 2 Weapon Action registry links directly to Stage 4 canonical keys
  assert.equal(WEAPON_ACTIONS_REGISTRY.lacerate.onHitSave.key, 'bleeding');
  assert.equal(WEAPON_ACTIONS_REGISTRY.pommel_strike.onHitSave.key, 'dazed');
  assert.equal(WEAPON_ACTIONS_REGISTRY.piercing_strike.onHitSave.key, 'gaping_wounds');
  assert.equal(WEAPON_ACTIONS_REGISTRY.topple.onHitSave.key, 'prone');
  assert.equal(WEAPON_ACTIONS_REGISTRY.hamstring_shot.onHitSave.key, 'hamstrung');

  // Stage 3 Bug Fix: Hidden, Helped, and normal Invisible must clear even when an attack MISSES (ISKA)
  // DM-locked condition & greater_invisible must NOT auto-clear
  combatEngine.applyStatusEffectToTarget('character', 'char_hero', {
    id: 'bg3_ca_hidden', name: 'Gizli (Hidden)', icon: '🥷', effects: { hidden: true }
  });
  combatEngine.applyStatusEffectToTarget('character', 'char_hero', {
    id: 'bg3_ca_helped', name: 'Desteklendi (Help)', icon: '🤝', effects: { helped: true }
  });
  combatEngine.applyStatusEffectToTarget('character', 'char_hero', { key: 'invisible', duration: 10 });
  combatEngine.applyStatusEffectToTarget('character', 'char_hero', { key: 'greater_invisible', duration: 10 });

  assert.equal(combatEngine.getTokenActiveEffects('character', 'char_hero').length, 4);

  // Force a guaranteed miss against impossibly high AC (50) — unless Nat 20, let's check both clearance helper and API
  const clearList = evaluateOffensiveActionClearances(combatEngine.getTokenActiveEffects('character', 'char_hero'), true);
  assert.deepEqual(clearList.map(c => c.key).sort(), ['helped', 'hidden', 'invisible']);

  await callPost('/api/combat/attack', {
    attacker: { type: 'character', id: 'char_hero' },
    attackerStats: { stat: 10, bonus: 0, level: 1, useBg3Math: true },
    target: { type: 'marker', id: 'm_goblin' },
    targetAC: 50,
    attackType: 'physical',
    actionNature: 'damage',
    attackCount: 1,
    physical: { dice: { d8: 1 }, bonus: 0, damageType: 'slashing' }
  });

  const remainingAtkEffs = combatEngine.getTokenActiveEffects('character', 'char_hero');
  assert.equal(remainingAtkEffs.length, 1);
  assert.equal(remainingAtkEffs[0].key, 'greater_invisible');

  // Paralyzed target at melee distance (<=1 cell) + Gaping Wounds (+2 piercing) + Acid (-2 AC)
  combatEngine.applyStatusEffectToTarget('marker', 'm_goblin', { key: 'paralyzed', duration: 2 });
  combatEngine.applyStatusEffectToTarget('marker', 'm_goblin', { key: 'gaping_wounds', duration: 2 });
  combatEngine.applyStatusEffectToTarget('marker', 'm_goblin', { key: 'acid', duration: 2 });

  const atkVsPara = await callPost('/api/combat/attack', {
    attacker: { type: 'character', id: 'char_hero' },
    attackerStats: { stat: 18, bonus: 20, level: 5, useBg3Math: true },
    target: { type: 'marker', id: 'm_goblin' },
    targetAC: 15,
    distanceCells: 1,
    attackType: 'physical',
    actionNature: 'damage',
    attackCount: 1,
    physical: { dice: { d8: 1 }, bonus: 4, damageType: 'slashing' }
  });
  assert.equal(atkVsPara.body.effectiveTargetAC, 13); // 15 base - 2 Acid
  assert.equal(atkVsPara.body.attacks[0].hit, true);
  assert.equal(atkVsPara.body.attacks[0].isCritical, true); // Paralyzed melee Auto-Crit!
  assert.match(atkVsPara.body.attacks[0].breakdown, /Gaping Wounds: \+2 Piercing/);

  // Apply Lacerate weapon action with impossibly high DC (35) so Goblin fails CON save and receives canonical Bleeding
  const lacRes = await callPost('/api/combat/attack', {
    attacker: { type: 'character', id: 'char_hero' },
    attackerStats: { stat: 18, bonus: 20, level: 5, useBg3Math: true },
    target: { type: 'marker', id: 'm_goblin' },
    targetAC: 10,
    distanceCells: 1,
    attackType: 'physical',
    actionNature: 'damage',
    weaponActionKey: 'lacerate',
    onHitSave: { ...WEAPON_ACTIONS_REGISTRY.lacerate.onHitSave, dc: 35 },
    physical: { dice: { d8: 1 }, bonus: 4, damageType: 'slashing' }
  });
  assert.equal(lacRes.body.onHitSaveResult.passed, false);
  assert.equal(lacRes.body.statusEffectsToApply[0].key, 'bleeding');
  assert.equal(lacRes.body.statusEffectsToApply[0].tickTiming, 'turn_start');
});

test('Turn Lifecycle: Turn-Start DoTs (with resistance), Turn-End Repeat Save, Duration Decrement & Prone Stand-Up', async () => {
  const { state, combatEngine, makeFakeSocket } = createHarness();
  const { handlers: dmHandlers } = makeFakeSocket('dm_sock');

  state.players['dm_sock'] = { id: 'dm_sock', role: 'dm', x: 0, y: 0, size: 50 };
  state.players['p1_sock'] = {
    id: 'p1_sock',
    role: 'player',
    x: 50,
    y: 50,
    size: 50,
    activeEffects: [],
    character: {
      id: 'c_p1',
      name: 'Gale',
      level: 5,
      con: 14,
      wis: 20,
      ac: 14,
      speed: 30,
      current_hp: 40,
      max_hp: 40,
      temp_hp: 0,
      resistances: ['fire'],
      saving_throw_proficiencies: ['INT', 'WIS'],
      activeEffects: []
    }
  };
  state.markers['m_orc'] = {
    id: 'm_orc',
    name: 'Orc',
    x: 100,
    y: 100,
    size: 50,
    hp: 30,
    maxHp: 30,
    ac: 13,
    speed: 30,
    stats: { str: 16, dex: 12, con: 14, int: 7, wis: 10, cha: 10 },
    activeEffects: []
  };

  await dmHandlers.startCombat();
  assert.equal(state.combatState.active, true);

  // Set combatant 0 (Gale or Orc) to Gale directly for deterministic turn test
  const galeCombatant = state.combatState.combatants.find(c => !c.isMarker);
  const galeIdx = state.combatState.combatants.indexOf(galeCombatant);
  state.combatState.currentTurnIndex = galeIdx;

  // Apply Prone (2t) + Burning (2t, turn_start 1d4 fire with resistance) + Hold Person repeatSave (DC 2 -> Gale WIS +8 auto-passes at turn_end)
  combatEngine.applyStatusEffectToTarget('character', 'c_p1', { key: 'prone', duration: 2 });
  combatEngine.applyStatusEffectToTarget('character', 'c_p1', { key: 'burning', duration: 2 });
  combatEngine.applyStatusEffectToTarget('character', 'c_p1', {
    key: 'paralyzed',
    duration: 10,
    saveAbility: 'wis',
    saveDc: 2,
    repeatSaveTiming: 'turn_end',
    spellName: 'Hold Person'
  });

  // Reset turn to simulate turn start DoT tick
  const hpBeforeTurnStart = state.players['p1_sock'].character.current_hp;
  await combatEngine.processCombatantTurnStart(galeCombatant);
  const hpAfterTurnStart = state.players['p1_sock'].character.current_hp;
  const fireDmg = hpBeforeTurnStart - hpAfterTurnStart;
  // 1d4 fire (1..4) with resistance -> floor((1..4)/2) = 0..2
  assert.ok(fireDmg >= 0 && fireDmg <= 2, `Expected fire damage with resistance in 0..2, got ${fireDmg}`);

  // Remove paralyzed briefly or test Turn End repeat WIS save against DC 2 -> should remove Paralyzed!
  await combatEngine.processCombatantTurnEnd(galeCombatant);
  const effAfterEnd = combatEngine.getTokenActiveEffects('character', 'c_p1');
  assert.equal(effAfterEnd.some(e => e.key === 'paralyzed'), false, 'Repeat WIS save vs DC 2 should break Paralyzed at turn end');
  assert.equal(effAfterEnd.find(e => e.key === 'prone')?.duration, 1, 'Prone duration should decrement from 2 to 1');

  // Stand up from Prone costs floor(30 / 2) = 15 ft
  await combatEngine.processCombatantTurnStart(galeCombatant);
  const moveBeforeStand = galeCombatant.turnResources.movement.current;
  const standRes = combatEngine.standUpFromProne(galeCombatant);
  assert.equal(standRes.ok, true);
  assert.equal(standRes.cost, Math.floor(moveBeforeStand / 2));
  assert.equal(galeCombatant.turnResources.movement.current, moveBeforeStand - standRes.cost);
  assert.equal(combatEngine.getTokenActiveEffects('character', 'c_p1').some(e => e.key === 'prone'), false);
});

test('Concentration Lifecycle: Single Concentration, Auto CON Save, Haste->Lethargic, 0 HP & Hard CC Break, DM Override', async () => {
  const { state, combatEngine, makeFakeSocket, callPost } = createHarness();
  const { handlers: dmHandlers } = makeFakeSocket('dm_sock');

  state.players['dm_sock'] = { id: 'dm_sock', role: 'dm', x: 0, y: 0, size: 50 };
  state.players['p_caster'] = {
    id: 'p_caster',
    role: 'player',
    x: 0,
    y: 0,
    size: 50,
    activeEffects: [],
    concentration: null,
    character: {
      id: 'char_caster',
      name: 'Shadowheart',
      level: 5,
      con: 14,
      wis: 18,
      ac: 18,
      speed: 30,
      current_hp: 40,
      max_hp: 40,
      temp_hp: 0,
      saving_throw_proficiencies: ['WIS', 'CHA'],
      activeEffects: [],
      concentration: null
    }
  };
  state.markers['m_ally'] = {
    id: 'm_ally',
    name: 'Karlach',
    x: 50,
    y: 0,
    size: 50,
    hp: 60,
    maxHp: 60,
    ac: 16,
    speed: 30,
    stats: { str: 18, dex: 14, con: 16, int: 8, wis: 10, cha: 10 },
    activeEffects: [],
    concentration: null
  };
  state.markers['m_boss'] = {
    id: 'm_boss',
    name: 'Gortash Boss',
    x: 100,
    y: 0,
    size: 50,
    hp: 100,
    maxHp: 100,
    ac: 17,
    speed: 30,
    max_actions: 2,
    stats: { str: 14, dex: 16, con: 16, int: 18, wis: 14, cha: 18 },
    activeEffects: [],
    concentration: null
  };

  await dmHandlers.startCombat();

  // 1. Cast Haste (Concentration) on Karlach
  await callPost('/api/combat/apply-damage', {
    targetType: 'marker',
    targetId: 'm_ally',
    attackerType: 'character',
    attackerId: 'char_caster',
    actionNature: 'buff',
    damage: 0,
    requiresConcentration: true,
    spellName: 'Haste',
    appliedConditions: [{ key: 'hasted', duration: 10 }]
  });

  const conc1 = combatEngine.getCombatantConcentration('character', 'char_caster');
  assert.ok(conc1 && conc1.spellName === 'Haste');
  const allyEffects1 = combatEngine.getTokenActiveEffects('marker', 'm_ally');
  assert.equal(allyEffects1.some(e => e.key === 'hasted' && e.linkedConcentrationId === conc1.id), true);

  // 2. Single Concentration Rule: casting Bless breaks Haste, cleans Haste from Karlach & applies 1-turn Lethargic!
  await callPost('/api/combat/apply-damage', {
    targetType: 'marker',
    targetId: 'm_boss',
    attackerType: 'character',
    attackerId: 'char_caster',
    actionNature: 'buff',
    damage: 0,
    requiresConcentration: true,
    spellName: 'Bless',
    appliedConditions: [{ key: 'blessed', duration: 10 }]
  });
  const conc2 = combatEngine.getCombatantConcentration('character', 'char_caster');
  assert.ok(conc2 && conc2.spellName === 'Bless' && conc2.id !== conc1.id);
  const allyAfterBreak = combatEngine.getTokenActiveEffects('marker', 'm_ally');
  assert.equal(allyAfterBreak.some(e => e.key === 'hasted'), false);
  assert.equal(allyAfterBreak.some(e => e.key === 'lethargic' && e.duration === 1), true);

  // 3. Taking damage triggers CON save: huge damage (100 -> DC 50, impossible) breaks Concentration & removes Bless from boss
  // Wait: let's test saving first (deterministic high roll [19] on 10 damage -> DC 10)
  const maintainRes = combatEngine.checkConcentrationOnDamage('character', 'char_caster', 10, { d20Rolls: [19] });
  assert.equal(maintainRes.broke, false);
  assert.ok(combatEngine.getCombatantConcentration('character', 'char_caster'));

  // Low roll [1] on 30 damage -> DC 15 fails & cleans linked Blessed
  const breakRes = combatEngine.checkConcentrationOnDamage('character', 'char_caster', 30, { d20Rolls: [1] });
  assert.equal(breakRes.broke, true);
  assert.equal(combatEngine.getCombatantConcentration('character', 'char_caster'), null);
  assert.equal(combatEngine.getTokenActiveEffects('marker', 'm_boss').some(e => e.key === 'blessed'), false);

  // 4. Hard CC (Stunned / Incapacitated / Paralyzed) & 0 HP break Concentration immediately without save
  combatEngine.startConcentration({ casterType: 'character', casterId: 'char_caster', spellName: 'Hold Person' });
  assert.ok(combatEngine.getCombatantConcentration('character', 'char_caster'));
  combatEngine.applyStatusEffectToTarget('character', 'char_caster', { key: 'incapacitated', duration: 1 });
  assert.equal(combatEngine.getCombatantConcentration('character', 'char_caster'), null);

  // Drop via 0 HP
  combatEngine.startConcentration({ casterType: 'marker', casterId: 'm_boss', spellName: 'Darkness' });
  assert.ok(combatEngine.getCombatantConcentration('marker', 'm_boss'));
  await callPost('/api/combat/apply-damage', {
    targetType: 'marker',
    targetId: 'm_boss',
    attackerType: 'character',
    attackerId: 'char_caster',
    actionNature: 'damage',
    damage: 150
  });
  assert.equal(combatEngine.getCombatantConcentration('marker', 'm_boss'), null);

  // 5. Player Free Action manual drop + DM condition/concentration management & DM override on Stunned boss
  const { handlers: playerHandlers } = makeFakeSocket('p_caster');
  combatEngine.startConcentration({ casterType: 'character', casterId: 'char_caster', spellName: 'Hex' });
  playerHandlers.dropConcentration({});
  assert.equal(combatEngine.getCombatantConcentration('character', 'char_caster'), null);

  // DM adds infinite condition, adjusts duration, locks, removes
  dmHandlers.dmManageCondition({
    mode: 'add',
    targetType: 'marker',
    targetId: 'm_boss',
    infinite: true,
    condition: { key: 'custom_boss_enrage', label: 'Öfkeli', duration: null }
  });
  let bossEffs = combatEngine.getTokenActiveEffects('marker', 'm_boss');
  const rageEff = bossEffs.find(e => e.label === 'Öfkeli');
  assert.ok(rageEff && rageEff.duration === null);

  // DM adds Stunned to Boss -> Player blocked, DM allowed via override with condition_locked!
  dmHandlers.dmManageCondition({
    mode: 'add',
    targetType: 'marker',
    targetId: 'm_boss',
    condition: { key: 'stunned', duration: 2 }
  });
  const bossCombatant = state.combatState.combatants.find(c => c.id === 'm_boss');
  assert.equal(bossCombatant.turnResources.action.current, 0);
  const playerSpend = evaluateActionSpend(bossCombatant.turnResources, { actionCost: 'action' }, { isDm: false, strictRules: true });
  assert.equal(playerSpend.allowed, false);
  assert.equal(playerSpend.reasonCode, 'condition_locked');
  const dmOverrideSpend = evaluateActionSpend(bossCombatant.turnResources, { actionCost: 'action' }, { isDm: true, strictRules: true });
  assert.equal(dmOverrideSpend.allowed, true);
  assert.equal(dmOverrideSpend.requiresOverride, true);
  assert.equal(dmOverrideSpend.reasonCode, 'condition_locked');
});

test('Wiki Spells Migration & Legacy Supabase Table Protection Guard', () => {
  const { COMPREHENSIVE_ATTACK_PRESETS } = require('../data/bg3-presets');
  assert.ok(COMPREHENSIVE_ATTACK_PRESETS.length >= 220);

  const expectedConcSpells = ['bg3_bless', 'bg3_bane', 'bg3_hold_person', 'bg3_haste', 'bg3_faerie_fire', 'bg3_web', 'bg3_hex'];
  for (const sid of expectedConcSpells) {
    const preset = COMPREHENSIVE_ATTACK_PRESETS.find(p => p.id === sid);
    assert.ok(preset, `Preset missing: ${sid}`);
    assert.equal(preset.requiresConcentration, true, `${sid} must have requiresConcentration=true`);
  }
  const bless = COMPREHENSIVE_ATTACK_PRESETS.find(p => p.id === 'bg3_bless');
  assert.equal(bless.appliedConditions[0].key, 'blessed');
  const holdPerson = COMPREHENSIVE_ATTACK_PRESETS.find(p => p.id === 'bg3_hold_person');
  assert.equal(holdPerson.appliedConditions[0].key, 'paralyzed');
  assert.equal(holdPerson.appliedConditions[0].repeatSaveTiming, 'turn_end');
  assert.equal(holdPerson.appliedConditions[0].saveAbility, 'wis');
  const blindness = COMPREHENSIVE_ATTACK_PRESETS.find(p => p.id === 'bg3_blindness');
  assert.equal(blindness.requiresConcentration, false);
  assert.equal(blindness.appliedConditions[0].key, 'blinded');

  // Migration idempotency check
  assert.ok(getWikiSpellConditionSpec('Hold Person')?.requiresConcentration);
  const { presets: secondPass, summary } = enrichAttackPresetsWithConditions(COMPREHENSIVE_ATTACK_PRESETS);
  assert.equal(secondPass.length, COMPREHENSIVE_ATTACK_PRESETS.length);
  assert.equal(summary.updatedCount, 0, 'Wiki spell migration should be idempotent');

  // Legacy Supabase table protection guard in Stage 4 SQL migration
  const sqlPath = path.join(__dirname, '..', 'scripts', 'supabase_bg3_conditions_concentration_migration.sql');
  const sqlText = fs.readFileSync(sqlPath, 'utf8');
  assert.match(sqlText, /ALTER TABLE public\.bg3_characters/i);
  assert.match(sqlText, /ALTER TABLE public\.bg3_npcs/i);
  assert.doesNotMatch(sqlText, /ALTER TABLE\s+(?:public\.)?characters\b/i);
  assert.doesNotMatch(sqlText, /ALTER TABLE\s+(?:public\.)?token_presets\b/i);
  assert.doesNotMatch(sqlText, /UPDATE\s+(?:public\.)?(characters|token_presets)\b/i);
});
