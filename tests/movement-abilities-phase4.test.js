const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const movementAbilities = require('../lib/movement-abilities');
const conditions = require('../lib/conditions');
const actionEconomy = require('../lib/action-economy');
const reactions = require('../lib/reactions');
const combatPreview = require('../lib/combat-preview');
const contentImporter = require('../lib/content-importer');
const { createServerState } = require('../server/state');
const { createPersistenceManager } = require('../server/persistence');
const { createCombatEngine } = require('../server/combat-engine');
const { registerApiRoutes } = require('../server/routes/api');
const { registerSocketHandlers } = require('../server/socket-handlers');
const presets = require('../data/bg3-presets');

function createHarness() {
  const emitted = [];
  const io = {
    emit(ev, payload) { emitted.push({ ev, payload }); },
    to() { return { emit: () => {} }; }
  };
  const state = createServerState();
  const persistence = createPersistenceManager({ supabase: null, state, charPatchDebounceMs: 10 });
  const combatEngine = createCombatEngine({ io, supabase: null, state, persistence });

  const handlersBySocket = new Map();
  let connectionHandler = null;
  const fakeIoForReg = {
    ...io,
    on(event, fn) {
      if (event === 'connection') connectionHandler = fn;
    }
  };
  registerSocketHandlers({ io: fakeIoForReg, supabase: null, state, combatEngine, persistence, presets });

  function connectFakeSocket(socketId) {
    const evMap = new Map();
    const sockEmitted = [];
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
    handlersBySocket.set(socketId, sock);
    return sock;
  }

  return { emitted, state, persistence, combatEngine, connectFakeSocket };
}

test('Phase 4: STR-based Jump distance, enhanced_leap 3x multiplier, and item_effects jump modifiers', () => {
  assert.equal(movementAbilities.computeJumpDistance({ str: 10 }).maxFeet, 15);
  assert.equal(movementAbilities.computeJumpDistance({ str: 14 }).maxFeet, 20);
  assert.equal(movementAbilities.computeJumpDistance({ str: 18 }).maxFeet, 25);
  assert.equal(movementAbilities.computeJumpDistance({ str: 20 }).maxFeet, 30);

  // enhanced_leap 3x çarpanı
  const leaping = movementAbilities.computeJumpDistance(
    { str: 14 },
    [conditions.createConditionInstance({ key: 'enhanced_leap', duration: 10 })]
  );
  assert.equal(leaping.hasEnhancedLeap, true);
  assert.equal(leaping.multiplier, 3);
  assert.equal(leaping.maxFeet, 60);
  assert.equal(leaping.maxCells, 12);

  // Eşya bonusu + çarpanı
  const ringJump = {
    id: 'jump_ring',
    name: 'Çekirge Yüzüğü',
    item_type: 'accessory',
    stat_bonuses: { jumpDistanceBonusFt: 10 },
    item_effects: {
      conditionalModifiers: [
        { label: 'Yaylı Çizme', when: { type: 'always' }, modifiers: { jumpMultiplier: 2 } }
      ]
    }
  };
  const itemBoosted = movementAbilities.computeJumpDistance({
    str: 10,
    inventory: [{ invId: 'inv1', item: ringJump }],
    equipment: { ring1: 'inv1' }
  });
  assert.equal(itemBoosted.bonusFt, 10);
  assert.equal(itemBoosted.multiplier, 2);
  assert.equal(itemBoosted.maxFeet, 50); // (15 + 10) * 2
});

test('Phase 4: Jump condition blocks (prone/restrained), closed wall block, occupied check, and cancel safety', () => {
  const actor = { id: 'p1', str: 16 }; // 20 ft (15 + 9 = 24 -> 20 ft)
  const trOk = actionEconomy.createTurnResources(actor, []);

  // Prone veya Restrained iken zıplayamaz
  const proneRes = movementAbilities.canEntityJump({
    entity: actor,
    activeEffects: [conditions.createConditionInstance({ key: 'prone', duration: 2 })],
    turnResources: trOk,
    combatActive: true
  });
  assert.equal(proneRes.allowed, false);

  const restRes = movementAbilities.canEntityJump({
    entity: actor,
    activeEffects: [conditions.createConditionInstance({ key: 'restrained', duration: 2 })],
    turnResources: trOk,
    combatActive: true
  });
  assert.equal(restRes.allowed, false);

  // Kalan hareket < 10 ft ise zıplayamaz (0 korunmalı)
  const noMoveRes = movementAbilities.canEntityJump({
    entity: actor,
    activeEffects: [],
    turnResources: { bonusAction: { current: 1, max: 1 }, movement: { current: 5, max: 30 } },
    combatActive: true
  });
  assert.equal(noMoveRes.allowed, false);

  // Duvar kesişimi engeli (x=100'den x=250'ye giderken x=175'te duvar var)
  const wallHit = movementAbilities.validateJumpDestination({
    startPos: { x: 50, y: 100, size: 50 },
    targetPos: { x: 200, y: 100 },
    maxJumpFt: 25,
    walls: [{ x1: 150, y1: 0, x2: 150, y2: 300 }],
    gridSize: 50,
    snapToGrid: true
  });
  assert.equal(wallHit.valid, false);
  assert.equal(wallHit.reasonCode, 'wall_blocked');

  // Başka canlı token üstüne iniş engelli; ama ortadaki bir token'ın üstünden atlamak serbest!
  const midEnemy = { id: 'gob_mid', name: 'Goblin', x: 100, y: 100, size: 50, hp: 10 };
  const overMidOk = movementAbilities.validateJumpDestination({
    startPos: { x: 50, y: 100, size: 50 },
    targetPos: { x: 200, y: 100 },
    maxJumpFt: 25,
    occupiedTokens: [midEnemy],
    moverId: 'p1',
    gridSize: 50,
    snapToGrid: true
  });
  assert.equal(overMidOk.valid, true);

  const landOnToken = movementAbilities.validateJumpDestination({
    startPos: { x: 50, y: 100, size: 50 },
    targetPos: { x: 100, y: 100 },
    maxJumpFt: 25,
    occupiedTokens: [midEnemy],
    moverId: 'p1',
    gridSize: 50,
    snapToGrid: true
  });
  assert.equal(landOnToken.valid, false);
  assert.equal(landOnToken.reasonCode, 'occupied');
});

test('Phase 4: Socket executeJump spends Bonus Action + 10 ft movement, triggers OA unless Disengaged, and preserves cancel safety', async () => {
  const { emitted, state, connectFakeSocket } = createHarness();
  const dmSock = connectFakeSocket('dm_1');
  const pSock = connectFakeSocket('p_1');

  state.players['dm_1'] = { id: 'dm_1', role: 'dm' };
  state.players['p_1'] = {
    id: 'p_1',
    role: 'player',
    x: 100,
    y: 100,
    committedX: 100,
    committedY: 100,
    size: 50,
    activeEffects: [],
    character: { id: 'char_p1', name: 'Karlach', str: 18, speed: 30, ac: 15, current_hp: 40, max_hp: 40 }
  };
  // Düşman 150,100'de bitişik (yakın dövüş erişiminde), Tepki tercihi 'ask' veya 'auto'
  state.markers['orc_1'] = {
    id: 'orc_1',
    name: 'Ork Savaşçısı',
    isMarker: true,
    x: 150,
    y: 100,
    size: 50,
    hp: 30,
    maxHp: 30,
    ac: 12,
    str: 16,
    activeEffects: [],
    assignedAttacks: [],
    reaction_preferences: { opportunity_attack: 'auto', shield: 'auto', counterspell: 'auto', hellish_rebuke: 'auto' }
  };
  state.mapGridSettings = { enabled: true, size: 50, snapToGrid: true };
  state.combatState.active = true;
  state.combatState.strictRules = true;
  state.combatState.round = 1;
  state.combatState.currentTurnIndex = 0;
  state.combatState.combatants = [
    {
      id: 'p_1',
      characterId: 'char_p1',
      name: 'Karlach',
      isMarker: false,
      initiative: 18,
      hpCurrent: 40,
      hpMax: 40,
      activeEffects: [],
      turnResources: actionEconomy.createTurnResources(state.players['p_1'].character, [])
    },
    {
      id: 'orc_1',
      name: 'Ork Savaşçısı',
      isMarker: true,
      initiative: 12,
      hpCurrent: 30,
      hpMax: 30,
      activeEffects: [],
      turnResources: actionEconomy.createTurnResources(state.markers['orc_1'], [])
    }
  ];

  // İptal güvenliği: executeJump gönderilmeden Bonus veya Hareket asla düşmez
  assert.equal(state.combatState.combatants[0].turnResources.bonusAction.current, 1);
  assert.equal(state.combatState.combatants[0].turnResources.movement.current, 30);

  // Zıpla: 100,100 -> 300,100 (4 kare = 20 ft; STR 18 = 25 ft menzil içi; Ork erişiminden çıkar!)
  await pSock.trigger('executeJump', { combatantId: 'p_1', toX: 300, toY: 100 });

  assert.equal(state.players['p_1'].x, 300);
  assert.equal(state.combatState.combatants[0].turnResources.bonusAction.current, 0);
  assert.equal(state.combatState.combatants[0].turnResources.movement.current, 20); // 30 - 10 = 20 ft
  assert.ok(emitted.some(e => e.ev === 'tokenJumped' && e.payload.toX === 300));
  assert.ok(emitted.some(e => e.ev === 'combatLogEntry' && e.payload.category === 'movement'));
  // Ork'un Fırsat Saldırısı tepkisi harcanmış olmalı
  assert.equal(state.combatState.combatants[1].turnResources.reaction.current, 0);
  assert.ok(emitted.some(e => e.ev === 'reactionResolved' && e.payload.reactionKey === 'opportunity_attack'));

  // Disengaged aktifken 2. zıplama (DM override ile) Fırsat Saldırısı tetiklemez
  state.markers['orc_2'] = {
    id: 'orc_2',
    name: 'Ork 2',
    isMarker: true,
    x: 350,
    y: 100,
    size: 50,
    hp: 30,
    maxHp: 30,
    ac: 12,
    str: 16,
    activeEffects: [],
    assignedAttacks: [],
    reaction_preferences: { opportunity_attack: 'auto' }
  };
  state.combatState.combatants.push({
    id: 'orc_2',
    name: 'Ork 2',
    isMarker: true,
    initiative: 10,
    hpCurrent: 30,
    hpMax: 30,
    activeEffects: [],
    turnResources: actionEconomy.createTurnResources(state.markers['orc_2'], [])
  });
  state.players['p_1'].activeEffects = [conditions.createConditionInstance({ id: 'bg3_ca_disengaged', name: 'Disengaged', effects: { disengaged: true } })];
  state.combatState.combatants[0].activeEffects = state.players['p_1'].activeEffects;
  state.combatState.combatants[0].turnResources.bonusAction.current = 1;
  state.combatState.combatants[0].turnResources.movement.current = 20;

  emitted.length = 0;
  await pSock.trigger('executeJump', { combatantId: 'p_1', toX: 50, toY: 100 });
  assert.equal(state.combatState.combatants[2].turnResources.reaction.current, 1);
  assert.equal(emitted.filter(e => e.ev === 'reactionResolved' && e.payload.reactorId === 'orc_2').length, 0);
});

test('Phase 4: Fly / Altitude movement deduction, 3D distance in preview + /api/combat/attack + AoE 3D filter', async () => {
  const { emitted, state, persistence, combatEngine, connectFakeSocket } = createHarness();
  const dmSock = connectFakeSocket('dm_fly');
  const pSock = connectFakeSocket('p_fly');

  const flyEff = conditions.createConditionInstance({ key: 'flying', duration: 10 });
  state.players['dm_fly'] = { id: 'dm_fly', role: 'dm' };
  state.players['p_fly'] = {
    id: 'p_fly',
    role: 'player',
    x: 100,
    y: 100,
    altitude: 0,
    size: 50,
    activeEffects: [flyEff],
    character: { id: 'c_fly', name: 'Gale', str: 10, int: 18, speed: 30, level: 5, ac: 14, current_hp: 30, max_hp: 30, activeEffects: [flyEff] }
  };
  state.markers['gob_ground'] = {
    id: 'gob_ground',
    name: 'Goblin',
    isMarker: true,
    x: 150,
    y: 100,
    altitude: 0,
    size: 50,
    hp: 20,
    maxHp: 20,
    ac: 13,
    str: 10,
    activeEffects: [],
    assignedAttacks: [],
    reaction_preferences: { opportunity_attack: 'auto' }
  };
  state.mapGridSettings = { enabled: true, size: 50, snapToGrid: true };
  state.combatState.active = true;
  state.combatState.round = 1;
  state.combatState.currentTurnIndex = 0;
  state.combatState.combatants = [
    {
      id: 'p_fly',
      characterId: 'c_fly',
      name: 'Gale',
      isMarker: false,
      initiative: 15,
      hpCurrent: 30,
      hpMax: 30,
      activeEffects: [flyEff],
      turnResources: actionEconomy.createTurnResources(state.players['p_fly'].character, [flyEff])
    },
    {
      id: 'gob_ground',
      name: 'Goblin',
      isMarker: true,
      initiative: 10,
      hpCurrent: 20,
      hpMax: 20,
      activeEffects: [],
      turnResources: actionEconomy.createTurnResources(state.markers['gob_ground'], [])
    }
  ];

  // Fly büyüsü hızı 60 ft olmalı
  assert.equal(state.combatState.combatants[0].turnResources.movement.max, 60);

  // 0 ft -> 20 ft yükselme: 20 ft hareket düşer ve Goblin erişiminden çıktığı için OA tetikler
  await pSock.trigger('setTokenAltitude', { combatantId: 'p_fly', delta: 20 });
  assert.equal(state.players['p_fly'].altitude, 20);
  assert.equal(state.combatState.combatants[0].turnResources.movement.current, 40);
  assert.equal(state.combatState.combatants[1].turnResources.reaction.current, 0);

  // Yerdeki Goblin (x:150, 0 ft) 1 kare yanindaki 20 ft havadaki Gale'e (x:100, 20 ft) saldiriyor -> 3D = hypot(1, 4) = 4.123
  const d3d = movementAbilities.compute3DDistanceCells(
    { x: 150, y: 100, size: 50, altitude: 0 },
    { x: 100, y: 100, size: 50, altitude: 20 },
    { gridSize: 50, snapToGrid: true }
  );
  assert.equal(d3d.horizontalCells, 1);
  assert.equal(d3d.verticalCells, 4);
  assert.ok(Math.abs(d3d.effectiveCells - 4.123) < 0.01);

  const previewOut = combatPreview.computeActionPreview({
    attacker: state.markers['gob_ground'],
    target: state.players['p_fly'].character,
    action: { name: 'Pala', attackType: 'physical', deliveryType: 'melee', maxRangeCells: 1 },
    distanceCells: d3d.effectiveCells,
    attackerAltitude: 0,
    targetAltitude: 20,
    distanceIs3D: true,
    inRange: false,
    inRangeReason: 'out_of_range_airborne'
  });
  assert.equal(previewOut.badgeText, '📏 Out of Range (Airborne)');

  // /api/combat/attack 3D mesafeyi sunucuda da zorunlu kılar
  const routes = {};
  const fakeApp = { use: () => {}, get: () => {}, post: (p, fn) => { routes[p] = fn; }, put: () => {}, delete: () => {} };
  registerApiRoutes({ app: fakeApp, express: { json: () => (req, res, next) => next && next() }, axios: {}, io: { emit: () => {} }, supabase: null, state, combatEngine, persistence });
  let apiStatus = 200;
  let apiBody = null;
  await routes['/api/combat/attack']({
    body: {
      attacker: { type: 'marker', id: 'gob_ground' },
      target: { type: 'character', id: 'c_fly' },
      actionName: 'Pala',
      attackType: 'physical',
      deliveryType: 'melee',
      attackerStats: { stat: 12, bonus: 2 },
      targetAC: 14,
      physical: { dice: { d6: 1 }, bonus: 1, damageType: 'slashing' }
    }
  }, { status(c) { apiStatus = c; return this; }, json(o) { apiBody = o; return o; } });
  assert.equal(apiStatus, 400);
  assert.equal(apiBody.reasonCode, 'out_of_range_airborne');

  // Yerdeki AoE (radius 2 kare = 100 px, yani 10 ft küre) 25 ft havadaki hedefi VURMAMALI
  await dmSock.trigger('setTokenAltitude', { combatantId: 'p_fly', altitude: 25, dmOverride: true });
  assert.equal(state.players['p_fly'].altitude, 25);
  const hpBeforeAoe = state.players['p_fly'].character.current_hp;
  await dmSock.trigger('applyAoEDamage', {
    damage: 15,
    aoeInfo: { x: 125, y: 125, radius: 2, radiusPx: 100, shape: 'circle', altitude: 0 },
    targets: [
      { type: 'marker', id: 'gob_ground' },
      { type: 'character', id: 'c_fly' }
    ]
  });
  assert.equal(state.markers['gob_ground'].hp, 5); // Yerdeki Goblin hasar aldı
  assert.equal(state.players['p_fly'].character.current_hp, hpBeforeAoe); // 25 ft havadaki Gale vurulmadı!
});

test('Phase 4: Falling from Flight on Concentration break & Prone/Stunned, resistance + 20d6 cap, can_hover & innate can_fly exemptions', async () => {
  const { emitted, state, combatEngine } = createHarness();

  // 1. Büyü ile 30 ft havada olan karakter: Odak bozulunca 3d6 Ezici hasar + Prone + altitude 0
  state.players['s_mage'] = {
    id: 's_mage',
    role: 'player',
    x: 100,
    y: 100,
    altitude: 30,
    activeEffects: [],
    character: {
      id: 'c_mage',
      name: 'Shadowheart',
      altitude: 30,
      current_hp: 40,
      max_hp: 40,
      temp_hp: 0,
      resistances: ['bludgeoning'],
      activeEffects: []
    }
  };

  combatEngine.startConcentration({ casterType: 'character', casterId: 'c_mage', spellName: 'Fly' });
  const conc = combatEngine.getCombatantConcentration('character', 'c_mage');
  combatEngine.applyStatusEffectToTarget('character', 'c_mage', {
    key: 'flying',
    duration: 10,
    linkedConcentrationId: conc.id,
    sourceTokenId: 'c_mage',
    sourceType: 'character'
  });

  // Sabit d6 = 4 -> 30 ft = 3d6 (12 ham) -> Ezici direnç ½ = 6 hasar
  const fallDmgTest = movementAbilities.computeFallingDamage({
    altitudeFt: 30,
    targetEntity: state.players['s_mage'].character,
    rollFn: () => 4
  });
  assert.equal(fallDmgTest.diceCount, 3);
  assert.equal(fallDmgTest.rawDamage, 12);
  assert.equal(fallDmgTest.finalDamage, 6);
  assert.equal(fallDmgTest.appliesProne, true);

  // 250 ft düşme maks 20d6 sınırında kalmalı
  const capTest = movementAbilities.computeFallingDamage({
    altitudeFt: 250,
    targetEntity: { resistances: [] },
    rollFn: () => 3
  });
  assert.equal(capTest.diceCount, 20);
  assert.equal(capTest.rawDamage, 60);

  // Odaklanma bozulduğunda otomatik düşme
  combatEngine.breakConcentration('character', 'c_mage', { reason: 'Test Odak Kırılması' });
  await new Promise(r => setTimeout(r, 20));
  assert.equal(state.players['s_mage'].altitude, 0);
  assert.ok(state.players['s_mage'].character.current_hp < 40);
  assert.ok(state.players['s_mage'].activeEffects.some(e => e.key === 'prone'));
  assert.ok(emitted.some(e => e.ev === 'combatLogEntry' && e.payload.summary.includes('Fell 30 ft')));

  // 2. KRİTİK KURAL #2: Doğuştan can_fly: true olan yaratıkta flying büyüsü bitse bile DÜŞMEZ;
  //    ancak üzerine Paralyzed uygulanırsa DÜŞER!
  state.markers['dragon_1'] = {
    id: 'dragon_1',
    name: 'Genç Ejderha',
    isMarker: true,
    x: 400,
    y: 400,
    altitude: 40,
    hp: 120,
    maxHp: 120,
    can_fly: true,
    fly_speed: 60,
    can_hover: false,
    activeEffects: []
  };
  const flyBuff = combatEngine.applyStatusEffectToTarget('marker', 'dragon_1', { key: 'flying', duration: 5 });
  combatEngine.removeStatusEffectFromTarget('marker', 'dragon_1', flyBuff.id);
  await new Promise(r => setTimeout(r, 20));
  assert.equal(state.markers['dragon_1'].altitude, 40); // Doğuştan can_fly olduğu için düşmedi!

  combatEngine.applyStatusEffectToTarget('marker', 'dragon_1', { key: 'paralyzed', duration: 2 });
  await new Promise(r => setTimeout(r, 20));
  assert.equal(state.markers['dragon_1'].altitude, 0); // Paralyzed uygulanınca düştü!
  assert.ok(state.markers['dragon_1'].hp < 120);

  // 3. can_hover: true olan ruhani yaratık Paralyzed olsa bile HAVADAN DÜŞMEZ
  state.markers['specter_1'] = {
    id: 'specter_1',
    name: 'Wraith',
    isMarker: true,
    x: 500,
    y: 500,
    altitude: 20,
    hp: 50,
    maxHp: 50,
    can_fly: true,
    fly_speed: 40,
    can_hover: true,
    activeEffects: []
  };
  combatEngine.applyStatusEffectToTarget('marker', 'specter_1', { key: 'paralyzed', duration: 2 });
  await new Promise(r => setTimeout(r, 20));
  assert.equal(state.markers['specter_1'].altitude, 20);
  assert.equal(state.markers['specter_1'].hp, 50);
});

test('Phase 4: Wiki presets (Fly/Jump), AI Importer can_fly/fly_speed/can_hover, and SQL legacy protection', () => {
  const flyPreset = presets.COMPREHENSIVE_ATTACK_PRESETS.find(p => p.id === 'bg3_fly');
  const jumpPreset = presets.COMPREHENSIVE_ATTACK_PRESETS.find(p => p.id === 'bg3_jump');
  assert.ok(presets.COMPREHENSIVE_ATTACK_PRESETS.length >= 224);
  assert.equal(flyPreset.requiresConcentration, true);
  assert.ok(flyPreset.appliedConditions.some(c => c.key === 'flying'));
  assert.equal(jumpPreset.requiresConcentration, false);
  assert.ok(jumpPreset.appliedConditions.some(c => c.key === 'enhanced_leap'));

  const validation = contentImporter.validateAndNormalizeBundle(JSON.stringify({
    npcs: [{
      name: 'Kanatlı Şeytan',
      level: 7,
      max_hp: 95,
      ac: 16,
      speed: 30,
      can_fly: true,
      fly_speed: 60,
      can_hover: true,
      stats: { str: 16, dex: 14, con: 16, int: 10, wis: 12, cha: 14 }
    }]
  }));
  assert.equal(validation.ok, true);
  assert.equal(validation.npcs[0].normalized.can_fly, true);
  assert.equal(validation.npcs[0].normalized.fly_speed, 60);
  assert.equal(validation.npcs[0].normalized.can_hover, true);

  const schemaPrompt = contentImporter.buildAiSchemaPrompt('npcs_only');
  assert.match(schemaPrompt, /flying/);
  assert.match(schemaPrompt, /enhanced_leap/);
  assert.match(schemaPrompt, /can_fly/);

  const sql = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'supabase_bg3_movement_abilities_migration.sql'), 'utf8');
  assert.match(sql, /ALTER TABLE public\.bg3_characters/);
  assert.match(sql, /ALTER TABLE public\.bg3_npcs/);
  assert.match(sql, /NOTIFY pgrst, 'reload schema';/);
  assert.doesNotMatch(sql, /(?:ALTER|DROP|UPDATE|DELETE|INSERT\s+INTO)\s+(?:TABLE\s+)?(?:public\.)?(?:characters|token_presets)\b/i);
  assert.ok(!/public\.characters|public\.token_presets/.test(sql), 'SQL migration must never reference legacy tables');
});
