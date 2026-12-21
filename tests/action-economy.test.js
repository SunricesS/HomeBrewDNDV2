const test = require('node:test');
const assert = require('node:assert/strict');

const {
  COMMON_ACTIONS,
  normalizeActionCost,
  getActionCostLabel,
  normalizeCommonActionOverrides,
  getEffectiveCommonActionCost,
  computeEffectiveTurnSpeed,
  createTurnResources,
  resetTurnResources,
  isWeaponAttackEligibleForExtraAttack,
  evaluateActionSpend,
  applyActionSpend,
  calculateMovementCost,
  clampMovementDestination
} = require('../lib/action-economy');

const {
  DEFAULT_BG3_STARTER_ITEMS,
  normalizeBg3ItemRecord,
  normalizeBg3CharacterRecord,
  buildBg3CharacterDbPayload,
  normalizeBg3NpcRecord,
  buildBg3NpcDbPayload,
  createNpcMapInstanceFromTemplate,
  createEmptyBg3Equipment,
  equipBg3Item,
  generateWeaponCombatActions
} = require('../lib/game-rules');

const { createServerState } = require('../server/state');
const { createPersistenceManager } = require('../server/persistence');
const { createCombatEngine } = require('../server/combat-engine');
const { createPresetsManager } = require('../server/presets');
const { registerSocketHandlers } = require('../server/socket-handlers');
const { registerApiRoutes } = require('../server/routes/api');

test('Action Economy pure engine: cost normalization, extra attack sequencing, DM override & overflow', () => {
  assert.equal(normalizeActionCost(undefined), 'action');
  assert.equal(normalizeActionCost('Action'), 'action');
  assert.equal(normalizeActionCost('bonus'), 'bonus_action');
  assert.equal(normalizeActionCost('Bonus Action'), 'bonus_action');
  assert.equal(normalizeActionCost('Tepki'), 'reaction');
  assert.equal(normalizeActionCost('free'), 'free');
  assert.equal(normalizeActionCost('serbest'), 'free');
  assert.equal(getActionCostLabel('bonus'), 'Bonus Aksiyon');

  // Boss / özel karakter varsayılanları
  const bossRes = createTurnResources({
    speed: 40,
    max_actions: 2,
    max_bonus_actions: 1,
    max_reactions: 3,
    extra_attacks: 3
  }, []);
  assert.equal(bossRes.action.current, 2);
  assert.equal(bossRes.action.max, 2);
  assert.equal(bossRes.bonusAction.current, 1);
  assert.equal(bossRes.reaction.current, 3);
  assert.equal(bossRes.reaction.max, 3);
  assert.equal(bossRes.movement.current, 40);
  assert.equal(bossRes.extraAttacks.max, 3);
  assert.equal(bossRes.extraAttacks.remaining, 0);

  // Haste & Immobilized hız etkisi
  assert.equal(computeEffectiveTurnSpeed({ speed: 30 }, [{ effects: { movementMultiplier: 2 } }]), 60);
  assert.equal(computeEffectiveTurnSpeed({ speed: 30 }, [{ effects: { immobilized: true } }]), 0);

  // Extra Attack zinciri: Lv5 Fighter (extra_attacks = 3, max_actions = 1)
  const fighterRes = createTurnResources({ speed: 30, extra_attacks: 3 }, []);
  // 1. Ana silah saldırısı -> 1 Action düşer, remaining = 2 açılır
  const firstAtk = applyActionSpend(fighterRes, { actionCost: 'action', isWeaponAutoAction: true }, { isDm: false, strictRules: true });
  assert.equal(firstAtk.consumed, true);
  assert.equal(firstAtk.usedExtraAttack, false);
  assert.equal(fighterRes.action.current, 0);
  assert.equal(fighterRes.extraAttacks.remaining, 2);

  // Büyü Action harcar mı? Action 0 olduğu için ekstra saldırıyı büyü için KULLANAMAZ!
  const blockedSpell = evaluateActionSpend(fighterRes, { actionCost: 'action', attackType: 'spell', consumesSpellSlot: true }, { isDm: false, strictRules: true });
  assert.equal(blockedSpell.allowed, false);
  assert.equal(blockedSpell.reason, 'Aksiyon gerekli');

  // 2. Ekstra saldırı -> Action değil, extraAttacks.remaining düşer
  const secondAtk = applyActionSpend(fighterRes, { actionCost: 'action', isWeaponAutoAction: true }, { isDm: false, strictRules: true });
  assert.equal(secondAtk.consumed, true);
  assert.equal(secondAtk.usedExtraAttack, true);
  assert.equal(fighterRes.extraAttacks.remaining, 1);

  // Yan el (off-hand) Bonus Action harcar, extraAttacks.remaining değerine dokunmaz
  const offHandSpend = applyActionSpend(fighterRes, { actionCost: 'bonus_action', isWeaponAutoAction: true, isOffHandAttack: true }, { isDm: false, strictRules: true });
  assert.equal(offHandSpend.consumed, true);
  assert.equal(offHandSpend.costType, 'bonus_action');
  assert.equal(fighterRes.bonusAction.current, 0);
  assert.equal(fighterRes.extraAttacks.remaining, 1);

  // 3. Ekstra saldırı -> extraAttacks.remaining = 0
  const thirdAtk = applyActionSpend(fighterRes, { actionCost: 'action', isWeaponAutoAction: true }, { isDm: false, strictRules: true });
  assert.equal(thirdAtk.consumed, true);
  assert.equal(fighterRes.extraAttacks.remaining, 0);

  // Artık Action 0 ve extraAttacks 0 -> oyuncuya engellenir, Serbest Modda serbest, DM için Override!
  assert.equal(evaluateActionSpend(fighterRes, { actionCost: 'action', isWeaponAutoAction: true }, { isDm: false, strictRules: true }).allowed, false);
  assert.equal(evaluateActionSpend(fighterRes, { actionCost: 'action', isWeaponAutoAction: true }, { isDm: false, strictRules: false }).allowed, true);
  const dmOvEval = evaluateActionSpend(fighterRes, { actionCost: 'action', isWeaponAutoAction: true }, { isDm: true, strictRules: true });
  assert.equal(dmOvEval.allowed, true);
  assert.equal(dmOvEval.requiresOverride, true);
  const dmOvSpend = applyActionSpend(fighterRes, { actionCost: 'action', isWeaponAutoAction: true }, { isDm: true, strictRules: true });
  assert.equal(dmOvSpend.consumed, true);
  assert.equal(dmOvSpend.wasOverride, true);

  // Rogue Cunning Action ortak aksiyon maliyet esnetme
  const ov = normalizeCommonActionOverrides({ dash: 'bonus', disengage: 'bonus_action', hide: 'bonus_action' });
  assert.equal(getEffectiveCommonActionCost('dash', { common_action_overrides: ov }), 'bonus_action');
  assert.equal(getEffectiveCommonActionCost('dodge', { common_action_overrides: ov }), 'action');
  assert.equal(getEffectiveCommonActionCost('shove', { common_action_overrides: ov }), 'bonus_action');

  // isWeaponAttackEligibleForExtraAttack kontrolleri
  assert.equal(isWeaponAttackEligibleForExtraAttack({ actionCost: 'action', isWeaponAutoAction: true }), true);
  assert.equal(isWeaponAttackEligibleForExtraAttack({ actionCost: 'action', isWeaponAutoAction: true, isOffHandAttack: true }), false);
  assert.equal(isWeaponAttackEligibleForExtraAttack({ actionCost: 'action', isWeaponAbility: true }), false);

  // resetTurnResources tüm kaynakları yeniler (Reaction dahil)
  fighterRes.reaction.current = 0;
  resetTurnResources({ speed: 35, max_actions: 1, max_bonus_actions: 2, max_reactions: 1, extra_attacks: 2, turnResources: fighterRes });
  assert.equal(fighterRes.action.current, 0); // yeni nesne döndürür; combatant üzerine yazar:
  const mockComb = { speed: 35, max_actions: 1, max_bonus_actions: 2, max_reactions: 1, extra_attacks: 2 };
  resetTurnResources(mockComb);
  assert.equal(mockComb.turnResources.bonusAction.current, 2);
  assert.equal(mockComb.turnResources.reaction.current, 1);
  assert.equal(mockComb.turnResources.movement.current, 35);
});

test('Movement calculations & clamping work accurately in both Grid and Freeform modes', () => {
  // Grid mode (Chebyshev): (0,0) -> (150, 100) with cellSize=50 => 3 cells = 15 ft
  const gridCost = calculateMovementCost({ fromX: 0, fromY: 0, toX: 150, toY: 100, tokenSize: 50, gridSize: 50, snapToGrid: true });
  assert.equal(gridCost.cells, 3);
  assert.equal(gridCost.feet, 15);

  // Grid clamp when maxFeet=10 (2 cells): should clamp dc/dr to +/-2 => (100, 100)
  const gridClamped = clampMovementDestination({ fromX: 0, fromY: 0, toX: 250, toY: 200, maxFeet: 10, tokenSize: 50, gridSize: 50, snapToGrid: true });
  assert.equal(gridClamped.exceeded, true);
  assert.equal(gridClamped.feet, 10);
  assert.equal(gridClamped.cells, 2);
  assert.equal(gridClamped.x, 100);
  assert.equal(gridClamped.y, 100);

  // Freeform mode (Euclidean): 3-4-5 triangle -> (0,0) to (150, 200) = 250px = 5 cells = 25 ft
  const freeCost = calculateMovementCost({ fromX: 0, fromY: 0, toX: 150, toY: 200, tokenSize: 50, gridSize: 50, snapToGrid: false });
  assert.equal(freeCost.cells, 5);
  assert.equal(freeCost.feet, 25);

  // Freeform clamp to 15 ft (150px along vector)
  const freeClamped = clampMovementDestination({ fromX: 0, fromY: 0, toX: 150, toY: 200, maxFeet: 15, tokenSize: 50, gridSize: 50, snapToGrid: false });
  assert.equal(freeClamped.exceeded, true);
  assert.equal(freeClamped.feet, 15);
  assert.equal(Math.round(freeClamped.x), 90);
  assert.equal(Math.round(freeClamped.y), 120);
});

test('Schema normalizers & weapon action costs preserve action economy defaults (including zero)', () => {
  const charRow = normalizeBg3CharacterRecord({
    id: 'c1',
    name: 'Boss Slayer',
    max_actions: 2,
    max_bonus_actions: 0,
    max_reactions: 3,
    extra_attacks: 2,
    common_action_overrides: { dash: 'bonus_action' }
  });
  assert.equal(charRow.max_actions, 2);
  assert.equal(charRow.max_bonus_actions, 0);
  assert.equal(charRow.max_reactions, 3);
  assert.equal(charRow.extra_attacks, 2);
  assert.deepEqual(charRow.common_action_overrides, { dash: 'bonus_action' });

  const dbPayload = buildBg3CharacterDbPayload(charRow);
  assert.equal(dbPayload.max_actions, 2);
  assert.equal(dbPayload.max_bonus_actions, 0);
  assert.equal(dbPayload.max_reactions, 3);
  assert.equal(dbPayload.extra_attacks, 2);
  assert.deepEqual(dbPayload.common_action_overrides, { dash: 'bonus_action' });

  const npcTpl = normalizeBg3NpcRecord({
    id: 'n1',
    name: 'Legendary Boss',
    max_actions: 2,
    max_bonus_actions: 1,
    max_reactions: 3,
    extra_attacks: 3,
    common_action_overrides: { disengage: 'bonus' }
  });
  assert.equal(npcTpl.max_actions, 2);
  assert.equal(npcTpl.max_reactions, 3);
  assert.equal(npcTpl.extra_attacks, 3);
  assert.deepEqual(npcTpl.common_action_overrides, { disengage: 'bonus_action' });

  const npcPayload = buildBg3NpcDbPayload(npcTpl);
  assert.equal(npcPayload.max_actions, 2);
  assert.equal(npcPayload.extra_attacks, 3);

  const npcInstance = createNpcMapInstanceFromTemplate(npcTpl, { instanceId: 'm_boss_1', x: 100, y: 100 });
  assert.equal(npcInstance.max_actions, 2);
  assert.equal(npcInstance.max_reactions, 3);
  assert.equal(npcInstance.extra_attacks, 3);

  // Off-hand & Pommel Strike canonical bonus_action (gerçek BG3 envanter / equip akışıyla)
  const catalog = DEFAULT_BG3_STARTER_ITEMS.map(it => normalizeBg3ItemRecord(it));
  const swordItem = catalog.find(it => it.slug === 'bg3_item_longsword');
  const daggerItem = catalog.find(it => it.slug === 'bg3_item_dagger');
  const shortswordItem = catalog.find(it => it.slug === 'bg3_item_shortsword') || swordItem;
  let eqState = equipBg3Item({ inventory: [], equipment: createEmptyBg3Equipment(), item: shortswordItem, targetSlot: 'mainHand', itemsCatalog: catalog });
  eqState = equipBg3Item({ inventory: eqState.inventory, equipment: eqState.equipment, item: daggerItem, targetSlot: 'offHand', itemsCatalog: catalog });
  const dualWielder = {
    level: 5,
    str: 16,
    dex: 16,
    con: 14,
    int: 10,
    wis: 10,
    cha: 10,
    ...eqState
  };
  const acts = generateWeaponCombatActions(dualWielder, catalog);
  const mainAct = acts.find(a => a.id === 'bg3_auto_mainhand');
  const offAct = acts.find(a => a.id === 'bg3_auto_offhand');
  assert.equal(mainAct.actionCost, 'action');
  assert.equal(offAct.actionCost, 'bonus_action');

  // Pommel Strike on Longsword
  const pommelEq = equipBg3Item({ inventory: [], equipment: createEmptyBg3Equipment(), item: swordItem, targetSlot: 'mainHand', itemsCatalog: catalog });
  const swordActs = generateWeaponCombatActions({ level: 5, str: 16, dex: 10, ...pommelEq }, catalog);
  const pommelAct = swordActs.find(a => a.weaponActionKey === 'pommel_strike');
  assert.equal(pommelAct.actionCost, 'bonus_action');
});

test('Socket.IO & API integration: Combat OFF free move, Combat ON clamping, DM Override, Turn Reset & all 6 BG3 Common Actions', async () => {
  const state = createServerState();
  const ioEmits = [];
  const socketEmitsById = { dm_sock: [], p1_sock: [], p2_sock: [] };

  const fakeIo = {
    emit: (ev, payload) => ioEmits.push({ ev, payload }),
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

  state.players['dm_sock'] = { id: 'dm_sock', role: 'dm', x: 0, y: 0, size: 50 };
  state.players['p1_sock'] = {
    id: 'p1_sock',
    role: 'player',
    x: 100,
    y: 100,
    size: 50,
    activeEffects: [],
    character: {
      id: 'char_p1',
      name: 'Shadowheart',
      speed: 30,
      str: 18,
      dex: 14,
      con: 14,
      level: 5,
      ac: 16,
      current_hp: 38,
      max_hp: 38,
      initiative_bonus: 20, // Garantili 1. sıra
      max_actions: 1,
      max_bonus_actions: 1,
      max_reactions: 1,
      extra_attacks: 2,
      skill_proficiencies: ['athletics', 'stealth'],
      common_action_overrides: {},
      stats: { str: 18, dex: 14, con: 14, int: 10, wis: 16, cha: 12, chr: 12 }
    }
  };
  state.markers['npc_1'] = {
    id: 'npc_1',
    name: 'Goblin Target',
    isMarker: true,
    x: 150,
    y: 100,
    size: 50,
    hp: 30,
    maxHp: 30,
    ac: 14,
    speed: 30,
    max_actions: 1,
    max_bonus_actions: 1,
    max_reactions: 1,
    extra_attacks: 1,
    stats: { str: 8, dex: 12, con: 10, int: 8, wis: 8, cha: 8, chr: 8 },
    initiativeBonus: -10,
    activeEffects: []
  };

  const dm = makeFakeSocket('dm_sock');
  const p1 = makeFakeSocket('p1_sock');

  // 1. Combat Mode OFF -> oyuncu kısıtlamasız istediği yere hareket edebilir
  state.combatState.active = false;
  p1.handlers['playerMovement']({ id: 'p1_sock', x: 900, y: 900, drop: true });
  assert.equal(state.players['p1_sock'].x, 900);
  assert.equal(state.players['p1_sock'].y, 900);
  p1.handlers['playerMovement']({ id: 'p1_sock', x: 100, y: 100, drop: true });

  // 2. startCombat -> Shadowheart 1. sırada, turnResources hazır
  dm.handlers['startCombat']();
  assert.equal(state.combatState.active, true);
  assert.equal(state.combatState.combatants[0].id, 'p1_sock');
  const p1Comb = state.combatState.combatants[0];
  assert.equal(p1Comb.turnResources.action.current, 1);
  assert.equal(p1Comb.turnResources.bonusAction.current, 1);
  assert.equal(p1Comb.turnResources.reaction.current, 1);
  assert.equal(p1Comb.turnResources.movement.current, 30);
  assert.equal(p1Comb.turnResources.extraAttacks.max, 2);

  // 3. Combat Mode ON (Serbest Mod kapalı / strict) -> Oyuncu bütçeyi aşarsa sınıra kenetlenir
  socketEmitsById['p1_sock'].length = 0;
  p1.handlers['playerMovement']({ id: 'p1_sock', x: 600, y: 100, drop: true }); // +500px = 50 ft > 30 ft (300px)
  assert.equal(state.players['p1_sock'].x, 400); // 100 + 300 = 400px (30 ft sınır!)
  assert.equal(p1Comb.turnResources.movement.current, 0);
  assert.ok(socketEmitsById['p1_sock'].some(e => e.ev === 'turnResourceError'));

  // 4. DM Kaynak Müdahalesi: overflow Action (+1 -> 2/1) & +15 ft hareket -> oyuncuya toast gider!
  socketEmitsById['p1_sock'].length = 0;
  dm.handlers['dmAdjustTurnResources']({ combatantId: 'p1_sock', mode: 'adjust', resource: 'action', delta: 1 });
  assert.equal(p1Comb.turnResources.action.current, 2);
  assert.equal(p1Comb.turnResources.action.max, 1);
  dm.handlers['dmAdjustTurnResources']({ combatantId: 'p1_sock', mode: 'adjust', resource: 'movement', delta: 15 });
  assert.equal(p1Comb.turnResources.movement.current, 15);
  assert.ok(socketEmitsById['p1_sock'].some(e => e.ev === 'turnResourceNotification' && e.payload.message.includes('+15 ft')));

  // 5. DM token taşıması hiçbir zaman kısıtlanmaz; default serbest, deductMovement:true ise düşer
  dm.handlers['playerMovement']({ id: 'p1_sock', x: 100, y: 100, drop: true, deductMovement: false });
  assert.equal(state.players['p1_sock'].x, 100);
  assert.equal(p1Comb.turnResources.movement.current, 15); // düşmedi!

  // 6. Common Actions: Dash -> +30 ft ekler (Action harcar)
  p1.handlers['executeCommonAction']({ combatantId: 'p1_sock', actionId: 'dash' });
  assert.equal(p1Comb.turnResources.movement.current, 45);
  assert.equal(p1Comb.turnResources.action.current, 1);

  // Disengage -> Disengaged durumu (expiresOn: 'turn_end')
  p1.handlers['executeCommonAction']({ combatantId: 'p1_sock', actionId: 'disengage' });
  assert.equal(p1Comb.turnResources.action.current, 0);
  assert.ok(state.players['p1_sock'].activeEffects.some(e => e.id === 'bg3_ca_disengaged' && e.expiresOn === 'turn_end'));

  // Oyuncunun Action'ı 0 -> strict mode'da Dodge engellenir!
  socketEmitsById['p1_sock'].length = 0;
  p1.handlers['executeCommonAction']({ combatantId: 'p1_sock', actionId: 'dodge' });
  assert.ok(socketEmitsById['p1_sock'].some(e => e.ev === 'turnResourceError'));
  assert.equal(state.players['p1_sock'].activeEffects.some(e => e.id === 'bg3_ca_dodging'), false);

  // DM Override ile Dodge -> DM ASLA engellenmez ve [DM Override] logu atar!
  ioEmits.length = 0;
  dm.handlers['executeCommonAction']({ combatantId: 'p1_sock', actionId: 'dodge' });
  assert.ok(state.players['p1_sock'].activeEffects.some(e => e.id === 'bg3_ca_dodging' && e.expiresOn === 'next_turn_start'));
  assert.ok(ioEmits.some(e => e.ev === 'logMessage' && e.payload.message.includes('[DM Override]')));

  // Dodge aktifken NPC Shadowheart'a saldırırsa /api/combat/attack Disadvantage uygular!
  const fakeRes = () => ({ statusCode: 200, body: null, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; return this; } });
  let res = fakeRes();
  await postHandlers['/api/combat/attack']({
    body: {
      attacker: { type: 'marker', id: 'npc_1' },
      attackerStats: { stat: 10, bonus: 0 },
      target: { type: 'character', id: 'char_p1' },
      targetAC: 16,
      attackType: 'physical',
      physical: { dice: {}, bonus: 4, damageType: 'slashing' }
    }
  }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.statusNotes.targetDodging, true);

  // Tur geçişi (endMyTurn): Shadowheart'tan Disengaged SİLİNİR (turn_end), Dodging KALIR (next_turn_start)!
  await p1.handlers['endMyTurn']();
  assert.equal(state.combatState.currentTurnIndex, 1); // Goblin Target sırası
  assert.equal(state.players['p1_sock'].activeEffects.some(e => e.id === 'bg3_ca_disengaged'), false);
  assert.equal(state.players['p1_sock'].activeEffects.some(e => e.id === 'bg3_ca_dodging'), true);

  // Goblin'den sonraki tura (Shadowheart'ın yeni turuna) geç -> Dodging SİLİNİR ve Action/Bonus/Reaction/Movement yenilenir!
  p1Comb.turnResources.reaction.current = 0;
  await dm.handlers['nextCombatTurn']();
  assert.equal(state.combatState.currentTurnIndex, 0);
  assert.equal(state.players['p1_sock'].activeEffects.some(e => e.id === 'bg3_ca_dodging'), false);
  assert.equal(p1Comb.turnResources.action.current, 1);
  assert.equal(p1Comb.turnResources.bonusAction.current, 1);
  assert.equal(p1Comb.turnResources.reaction.current, 1);
  assert.equal(p1Comb.turnResources.movement.current, 30);

  // Shove testi + Fog Duvarı Çarpışma Kontrolü
  // Shadowheart (100,100), Goblin (150,100). Duvar x=210'da (Goblin'in önünde)!
  state.fogState.walls = [{ id: 'w1', x1: 210, y1: 0, x2: 210, y2: 400, nx1: 0.105, ny1: 0, nx2: 0.105, ny2: 400 / 1500 }];
  state.fogState.refWidth = 2000;
  state.fogState.refHeight = 1500;
  // Shadowheart'a büyük Athletics garantisi veya STR 30 test edelim ki shove kesin kazansın
  state.players['p1_sock'].character.str = 30;
  state.players['p1_sock'].character.stats.str = 30;
  state.markers['npc_1'].stats.str = 1;
  state.markers['npc_1'].stats.dex = 1;
  // Tekrar deneyelim — 1d20(1..20)+13 vs 1d20(1..20)-5 arada nadiren kaybetme ihtimalini kaldırmak için stats + proficiency yeterli (en düşük: 1+13=14, goblin max: 20-5=15; goblin stat -10 olursa 20-10=10 < 14 -> %100 kesin!)
  state.players['p1_sock'].character.stats.str_bonus = 20;
  p1.handlers['executeCommonAction']({
    combatantId: 'p1_sock',
    actionId: 'shove',
    target: { type: 'marker', id: 'npc_1' }
  });
  assert.equal(p1Comb.turnResources.bonusAction.current, 0); // Bonus Action harcadı
  // Duvar x=210 olduğu için Goblin x=250'ye geçemez, duvar önünde durur!
  assert.equal(state.markers['npc_1'].x < 210, true);
  state.fogState.walls = [];

  // Hide + Saldırıda otomatik Hide silinmesi
  p1.handlers['executeCommonAction']({ combatantId: 'p1_sock', actionId: 'hide' });
  assert.equal(p1Comb.turnResources.action.current, 0);
  assert.ok(state.players['p1_sock'].activeEffects.some(e => e.id === 'bg3_ca_hidden'));

  res = fakeRes();
  await postHandlers['/api/combat/apply-damage']({
    body: {
      targetType: 'marker',
      targetId: 'npc_1',
      damage: 4,
      attackerType: 'character',
      attackerId: 'char_p1',
      actionNature: 'damage'
    }
  }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(state.players['p1_sock'].activeEffects.some(e => e.id === 'bg3_ca_hidden'), false);

  // Help + Advantage tüketimi
  dm.handlers['dmAdjustTurnResources']({ combatantId: 'p1_sock', mode: 'reset_turn' });
  assert.equal(p1Comb.turnResources.action.current, 1);
  // Goblin Prone yapıp Help deneyelim
  state.markers['npc_1'].activeEffects.push({ id: 'bg3_wa_prone', name: 'Yere Düştü (Prone)' });
  p1.handlers['executeCommonAction']({
    combatantId: 'p1_sock',
    actionId: 'help',
    target: { type: 'marker', id: 'npc_1' }
  });
  assert.equal(state.markers['npc_1'].activeEffects.some(e => e.id === 'bg3_wa_prone'), false);
  assert.ok(state.markers['npc_1'].activeEffects.some(e => e.id === 'bg3_ca_helped'));

  // Helped birisi saldırı yaptığında /api/combat/attack statusNotes.attackerHelped = true döner ve apply-damage siler
  res = fakeRes();
  await postHandlers['/api/combat/attack']({
    body: {
      attacker: { type: 'marker', id: 'npc_1' },
      attackerStats: { stat: 10, bonus: 0 },
      target: { type: 'character', id: 'char_p1' },
      targetAC: 10,
      attackType: 'physical',
      physical: { dice: {}, bonus: 2, damageType: 'slashing' }
    }
  }, res);
  assert.equal(res.body.statusNotes.attackerHelped, true);

  res = fakeRes();
  await postHandlers['/api/combat/apply-damage']({
    body: {
      targetType: 'character',
      targetId: 'char_p1',
      damage: 2,
      attackerType: 'marker',
      attackerId: 'npc_1',
      actionNature: 'damage'
    }
  }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(state.markers['npc_1'].activeEffects.some(e => e.id === 'bg3_ca_helped'), false);

  // Serbest Mod (toggleCombatStrictRules)
  dm.handlers['toggleCombatStrictRules'](false);
  assert.equal(state.combatState.strictRules, false);
  p1Comb.turnResources.action.current = 0;
  socketEmitsById['p1_sock'].length = 0;
  p1.handlers['consumeCombatResource']({
    combatantId: 'p1_sock',
    actionCost: 'action',
    actionName: 'Longsword',
    isWeaponAutoAction: true
  });
  // Serbest Modda Action 0 iken bile turnResourceError üretmez!
  const freeErrs = socketEmitsById['p1_sock'].filter(e => e.ev === 'turnResourceError');
  assert.equal(freeErrs.length, 0);

  // Serbest Modda hareket kısıtlaması kalkar
  p1Comb.turnResources.movement.current = 0;
  p1.handlers['playerMovement']({ id: 'p1_sock', x: 750, y: 750, drop: true });
  assert.equal(state.players['p1_sock'].x, 750);
});
