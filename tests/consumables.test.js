const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const consumablesLib = require('../lib/consumables');
const contentImporter = require('../lib/content-importer');
const { normalizeBg3ItemRecord, buildBg3ItemDbPayload } = require('../lib/game-rules');
const { createServerState } = require('../server/state');
const { createPersistenceManager } = require('../server/persistence');
const { createCombatEngine } = require('../server/combat-engine');
const { createPresetsManager } = require('../server/presets');
const { registerApiRoutes } = require('../server/routes/api');

function createSeedTestItems() {
  return [
    normalizeBg3ItemRecord({
      id: '00000000-0000-4000-8000-000000009101',
      slug: 'bg3_cons_healing_potion',
      name: 'İyileşme İksiri',
      item_type: 'consumable',
      rarity: 'common',
      is_player_visible: false,
      consumable_data: {
        consumableType: 'potion',
        actionCost: 'bonus_action',
        targetType: 'single',
        canTargetSelf: true,
        rangeCells: 1.5,
        healDice: '2d4+2'
      }
    }),
    normalizeBg3ItemRecord({
      id: '00000000-0000-4000-8000-000000009102',
      slug: 'bg3_cons_potion_of_speed',
      name: 'Hız İksiri',
      item_type: 'consumable',
      rarity: 'uncommon',
      is_player_visible: false,
      consumable_data: {
        consumableType: 'potion',
        actionCost: 'bonus_action',
        targetType: 'self',
        appliedConditions: [{ key: 'hasted', duration: 3 }]
      }
    }),
    normalizeBg3ItemRecord({
      id: '00000000-0000-4000-8000-000000009103',
      slug: 'bg3_cons_scroll_of_fireball',
      name: 'Ateş Topu Parşömeni',
      item_type: 'consumable',
      rarity: 'rare',
      is_player_visible: false,
      consumable_data: {
        consumableType: 'scroll',
        actionCost: 'action',
        presetName: 'Fireball',
        saveDc: 15,
        consumesSpellSlot: false
      }
    }),
    normalizeBg3ItemRecord({
      id: '00000000-0000-4000-8000-000000009104',
      slug: 'bg3_cons_alchemists_fire',
      name: 'Simyacı Ateşi',
      item_type: 'consumable',
      rarity: 'common',
      is_player_visible: false,
      consumable_data: {
        consumableType: 'throwable',
        actionCost: 'action',
        targetType: 'aoe',
        rangeCells: 6,
        aoeShape: 'circle',
        aoeRadius: 1.5,
        damageDice: '1d4',
        damageType: 'fire',
        saveStat: 'DEX',
        saveDc: 12,
        appliedConditions: [{ key: 'burning', duration: 2 }],
        spawnsSurface: { surfaceType: 'fire', durationRounds: 2 }
      }
    }),
    normalizeBg3ItemRecord({
      id: '00000000-0000-4000-8000-000000009105',
      slug: 'bg3_cons_grease_bottle',
      name: 'Yağ Şişesi',
      item_type: 'consumable',
      rarity: 'common',
      is_player_visible: false,
      consumable_data: {
        consumableType: 'throwable',
        actionCost: 'action',
        targetType: 'aoe',
        rangeCells: 6,
        aoeShape: 'circle',
        aoeRadius: 2,
        damageDice: '',
        damageType: '',
        saveStat: 'DEX',
        saveDc: 13,
        appliedConditions: [{ key: 'prone', duration: 1, saveStat: 'DEX', saveDc: 13 }],
        spawnsSurface: { surfaceType: 'grease', durationRounds: 10, saveDc: 13 }
      }
    })
  ];
}

function createConsumablesHarness() {
  const state = createServerState();
  const emitted = [];
  const bg3CharUpdates = [];

  const io = {
    emit: (ev, payload) => emitted.push({ ev, payload }),
    to: () => ({ emit: () => {} })
  };

  const persistence = createPersistenceManager({ supabase: null, state, charPatchDebounceMs: 10 });
  const origQueuePatch = persistence.queueBg3CharacterUpdate.bind(persistence);
  persistence.queueBg3CharacterUpdate = (charId, patch) => {
    bg3CharUpdates.push({ charId, patch });
    return origQueuePatch(charId, patch);
  };

  const combatEngine = createCombatEngine({ io, supabase: null, state, persistence });
  const presetsMgr = createPresetsManager({ supabase: null, state });
  state.attackPresets = [...presetsMgr.DEFAULT_ATTACK_PRESETS];
  state.bg3Items = createSeedTestItems();

  const routes = { post: {}, put: {}, get: {}, delete: {} };
  const fakeApp = {
    use: () => {},
    get: (p, ...hs) => { routes.get[p] = hs[hs.length - 1]; },
    post: (p, ...hs) => { routes.post[p] = hs[hs.length - 1]; },
    put: (p, ...hs) => { routes.put[p] = hs[hs.length - 1]; },
    delete: (p, ...hs) => { routes.delete[p] = hs[hs.length - 1]; }
  };

  registerApiRoutes({
    app: fakeApp,
    express: { json: () => (_req, _res, next) => next?.() },
    axios: {},
    io,
    supabase: null,
    state,
    combatEngine,
    persistence
  });

  async function postUseConsumable(body, headers = {}) {
    let statusCode = 200;
    let jsonPayload = null;
    const req = { body, headers, query: {} };
    const res = {
      status(code) { statusCode = code; return this; },
      json(data) { jsonPayload = data; return this; }
    };
    await routes.post['/api/combat/use-consumable'](req, res);
    return { statusCode, data: jsonPayload };
  }

  return { state, combatEngine, emitted, bg3CharUpdates, postUseConsumable };
}

test('Inventory verification rejects missing/zero items, enforces ownership, and decrements 2 -> 1 -> removed', async () => {
  const { state, postUseConsumable, bg3CharUpdates } = createConsumablesHarness();
  const healItem = state.bg3Items[0];

  state.players['sock_p1'] = {
    id: 'sock_p1',
    role: 'player',
    x: 100,
    y: 100,
    size: 50,
    character: {
      id: 'char_p1',
      name: 'Shadowheart',
      current_hp: 10,
      max_hp: 25,
      inventory: [{ invId: 'inv_heal_1', itemId: healItem.id, quantity: 2, equippedSlot: null, item: healItem }]
    },
    activeEffects: []
  };
  state.players['sock_p2'] = {
    id: 'sock_p2',
    role: 'player',
    x: 100,
    y: 200,
    size: 50,
    character: { id: 'char_p2', name: 'Thief', current_hp: 10, max_hp: 20, inventory: [] },
    activeEffects: []
  };

  // Unauthorized player trying to spend char_p1's potion -> 403
  const unauthRes = await postUseConsumable({ actorType: 'character', actorId: 'char_p1', itemId: healItem.id, socketId: 'sock_p2' }, { 'x-dnd-role': 'player' });
  assert.equal(unauthRes.statusCode, 403);
  assert.equal(state.players['sock_p1'].character.inventory[0].quantity, 2);

  // Item not in inventory -> 400
  const missingRes = await postUseConsumable({ actorType: 'character', actorId: 'char_p1', itemId: '00000000-0000-4000-8000-000000009102', socketId: 'sock_p1' }, { 'x-dnd-role': 'player' });
  assert.equal(missingRes.statusCode, 400);

  // Quantity 2 -> 1
  const res1 = await postUseConsumable({ actorType: 'character', actorId: 'char_p1', itemId: healItem.id, socketId: 'sock_p1', _testRng: () => 0.5 }, { 'x-dnd-role': 'player' });
  assert.equal(res1.statusCode, 200);
  assert.equal(res1.data.remainingQuantity, 1);
  assert.equal(state.players['sock_p1'].character.inventory.length, 1);
  assert.equal(state.players['sock_p1'].character.inventory[0].quantity, 1);

  // Quantity 1 -> removed (0)
  const res2 = await postUseConsumable({ actorType: 'character', actorId: 'char_p1', itemId: healItem.id, socketId: 'sock_p1', _testRng: () => 0.5 }, { 'x-dnd-role': 'player' });
  assert.equal(res2.statusCode, 200);
  assert.equal(res2.data.remainingQuantity, 0);
  assert.equal(res2.data.removedFromInventory, true);
  assert.equal(state.players['sock_p1'].character.inventory.length, 0);

  // Using again when empty -> rejected 400
  const res3 = await postUseConsumable({ actorType: 'character', actorId: 'char_p1', itemId: healItem.id, socketId: 'sock_p1' }, { 'x-dnd-role': 'player' });
  assert.equal(res3.statusCode, 400);
  assert.ok(bg3CharUpdates.some(u => u.charId === 'char_p1' && Array.isArray(u.patch.inventory)));
});

test('Refinement #1: Healing Potion self quick-use, adjacent downed ally revive, & out-of-range non-consumption', async () => {
  const { state, postUseConsumable } = createConsumablesHarness();
  const healItem = state.bg3Items[0];

  state.players['sock_healer'] = {
    id: 'sock_healer',
    role: 'player',
    x: 100,
    y: 100,
    size: 50,
    character: {
      id: 'char_healer',
      name: 'Tav',
      current_hp: 15,
      max_hp: 20,
      inventory: [{ invId: 'inv_hp', itemId: healItem.id, quantity: 3, equippedSlot: null, item: healItem }]
    },
    activeEffects: []
  };
  state.players['sock_downed'] = {
    id: 'sock_downed',
    role: 'player',
    x: 150, // 1 cell away
    y: 100,
    size: 50,
    character: {
      id: 'char_downed',
      name: 'Gale',
      current_hp: 0,
      max_hp: 24,
      death_saves: { status: 'downed', successes: 1, failures: 1 },
      inventory: []
    },
    activeEffects: []
  };
  state.players['sock_far'] = {
    id: 'sock_far',
    role: 'player',
    x: 500, // 8 cells away (> 1.5!)
    y: 100,
    size: 50,
    character: { id: 'char_far', name: 'Wyll', current_hp: 5, max_hp: 24, inventory: [] },
    activeEffects: []
  };

  // Out-of-range ally rejected without consuming potion
  const farRes = await postUseConsumable({
    actorType: 'character',
    actorId: 'char_healer',
    itemId: healItem.id,
    targetIds: [{ type: 'character', id: 'char_far' }],
    socketId: 'sock_healer'
  }, { 'x-dnd-role': 'player' });
  assert.equal(farRes.statusCode, 400);
  assert.equal(state.players['sock_healer'].character.inventory[0].quantity, 3, 'Out-of-range potion must NOT be spent');

  // Adjacent downed ally revived cleanly!
  const allyRes = await postUseConsumable({
    actorType: 'character',
    actorId: 'char_healer',
    itemId: healItem.id,
    targetIds: [{ type: 'character', id: 'char_downed' }],
    socketId: 'sock_healer',
    _testRng: () => 0.5 // 2d4+2 = 3+3+2 = 8
  }, { 'x-dnd-role': 'player' });
  assert.equal(allyRes.statusCode, 200);
  assert.equal(state.players['sock_downed'].character.current_hp, 8);
  assert.equal(state.players['sock_downed'].character.death_saves.status, 'alive');
  assert.equal(state.players['sock_healer'].character.inventory[0].quantity, 2);

  // Self quick drink capped at max_hp (15 + 8 -> 20)
  const selfRes = await postUseConsumable({
    actorType: 'character',
    actorId: 'char_healer',
    itemId: healItem.id,
    socketId: 'sock_healer',
    _testRng: () => 0.5
  }, { 'x-dnd-role': 'player' });
  assert.equal(selfRes.statusCode, 200);
  assert.equal(state.players['sock_healer'].character.current_hp, 20);
  assert.equal(state.players['sock_healer'].character.inventory[0].quantity, 1);
});

test('Potion of Speed (Hasted without Concentration), Cleanse Potion & Spell Slot Restore', async () => {
  const { state, combatEngine, postUseConsumable, emitted } = createConsumablesHarness();
  const speedPotion = state.bg3Items[1];
  const antidoteAndMana = normalizeBg3ItemRecord({
    id: '00000000-0000-4000-8000-000000009199',
    slug: 'bg3_cons_panacea',
    name: 'Elixir of Clarity & Antidote',
    item_type: 'consumable',
    consumable_data: {
      consumableType: 'potion',
      actionCost: 'bonus_action',
      targetType: 'self',
      cleanseConditions: ['poisoned'],
      restoreSpellSlotLevel: 1
    }
  });
  state.bg3Items.push(antidoteAndMana);

  state.players['sock_m'] = {
    id: 'sock_m',
    role: 'player',
    x: 100,
    y: 100,
    size: 50,
    character: {
      id: 'char_m',
      name: 'Astarion',
      current_hp: 25,
      max_hp: 25,
      spell_slots: { '1': { current: 1, max: 3 } },
      inventory: [
        { invId: 'inv_spd', itemId: speedPotion.id, quantity: 1, item: speedPotion },
        { invId: 'inv_pan', itemId: antidoteAndMana.id, quantity: 1, item: antidoteAndMana }
      ]
    },
    activeEffects: []
  };
  state.combatState = {
    active: true,
    strictRules: true,
    round: 1,
    currentTurnIndex: 0,
    combatants: [{
      id: 'sock_m',
      characterId: 'char_m',
      name: 'Astarion',
      isMarker: false,
      turnResources: {
        action: { current: 1, max: 1 },
        bonusAction: { current: 1, max: 1 },
        reaction: { current: 1, max: 1 },
        movement: { current: 30, max: 30 }
      }
    }]
  };

  combatEngine.applyStatusEffectToTarget('character', 'char_m', { key: 'poisoned', duration: 3 });
  assert.ok(combatEngine.getTokenActiveEffects('character', 'char_m').some(e => e.key === 'poisoned'));

  // Use Potion of Speed -> bonus_action spent, hasted applied WITHOUT Concentration!
  const spdRes = await postUseConsumable({ actorType: 'character', actorId: 'char_m', itemId: speedPotion.id, socketId: 'sock_m' }, { 'x-dnd-role': 'player' });
  assert.equal(spdRes.statusCode, 200);
  assert.equal(state.combatState.combatants[0].turnResources.bonusAction.current, 0);
  assert.equal(combatEngine.getCombatantConcentration('character', 'char_m'), null, 'Potion Hasted must NOT require Concentration');
  assert.ok(combatEngine.getTokenActiveEffects('character', 'char_m').some(e => e.key === 'hasted'));
  assert.ok(emitted.some(e => e.ev === 'combatImpactBatch'));
  assert.ok(emitted.some(e => e.ev === 'combatLogEntry' && e.payload.badge === 'POTION' && e.payload.badgeCode === 'potion'));

  // Second bonus action potion in same turn rejected -> restore bonusAction & use Antidote+Mana
  const blockedRes = await postUseConsumable({ actorType: 'character', actorId: 'char_m', itemId: antidoteAndMana.id, socketId: 'sock_m' }, { 'x-dnd-role': 'player' });
  assert.equal(blockedRes.statusCode, 400);
  assert.equal(state.players['sock_m'].character.inventory.length, 1, 'Antidote must stay in bag when bonus action is depleted');

  state.combatState.combatants[0].turnResources.bonusAction.current = 1;
  const panRes = await postUseConsumable({ actorType: 'character', actorId: 'char_m', itemId: antidoteAndMana.id, socketId: 'sock_m' }, { 'x-dnd-role': 'player' });
  assert.equal(panRes.statusCode, 200);
  assert.equal(combatEngine.getTokenActiveEffects('character', 'char_m').some(e => e.key === 'poisoned'), false);
  assert.equal(state.players['sock_m'].character.spell_slots['1'].current, 2);
});

test('Scrolls: consumesSpellSlot=false, wall/range safety without spend, & Concentration scroll starts Concentration', async () => {
  const { state, combatEngine, postUseConsumable } = createConsumablesHarness();
  const fireballScroll = state.bg3Items[2];
  const concScroll = normalizeBg3ItemRecord({
    id: '00000000-0000-4000-8000-000000009198',
    slug: 'bg3_cons_scroll_bless',
    name: 'Bless Parşömeni',
    item_type: 'consumable',
    consumable_data: {
      consumableType: 'scroll',
      actionCost: 'action',
      inlinePreset: {
        name: 'Bless',
        actionCost: 'action',
        targetType: 'single',
        rangeCells: 6,
        requiresConcentration: true,
        appliedConditions: [{ key: 'blessed', duration: 3 }]
      }
    }
  });
  state.bg3Items.push(concScroll);

  state.players['sock_wiz'] = {
    id: 'sock_wiz',
    role: 'player',
    x: 100,
    y: 100,
    size: 50,
    character: {
      id: 'char_wiz',
      name: 'Gale',
      level: 5,
      int: 16,
      current_hp: 30,
      max_hp: 30,
      spell_slots: { '3': { current: 2, max: 2 } },
      inventory: [
        { invId: 'inv_fb', itemId: fireballScroll.id, quantity: 1, item: fireballScroll },
        { invId: 'inv_bl', itemId: concScroll.id, quantity: 1, item: concScroll }
      ]
    },
    activeEffects: []
  };
  state.markers['npc_target'] = { id: 'npc_target', name: 'Orc', x: 300, y: 100, size: 50, hp: 50, maxHp: 50, ac: 12, dex: 10, isMarker: true, activeEffects: [] };
  // Closed wall blocking line of effect at x=220
  state.fogState = { enabled: false, refWidth: 2000, refHeight: 1500, walls: [{ id: 'w1', x1: 220, y1: 0, x2: 220, y2: 300, isDoor: true, isOpen: false }], interiors: [] };

  // Behind closed door -> rejected WITHOUT consuming scroll!
  const blockedScroll = await postUseConsumable({
    actorType: 'character',
    actorId: 'char_wiz',
    itemId: fireballScroll.id,
    targetPoint: { x: 325, y: 125 },
    socketId: 'sock_wiz'
  }, { 'x-dnd-role': 'player' });
  assert.equal(blockedScroll.statusCode, 400);
  assert.equal(state.players['sock_wiz'].character.inventory.length, 2, 'Blocked scroll must NOT be consumed');

  // Open door -> Fireball hits Orc without spending level-3 spell slot!
  state.fogState.walls[0].isOpen = true;
  const okFb = await postUseConsumable({
    actorType: 'character',
    actorId: 'char_wiz',
    itemId: fireballScroll.id,
    targetPoint: { x: 325, y: 125 },
    socketId: 'sock_wiz',
    _testRng: () => 0.1
  }, { 'x-dnd-role': 'player' });
  assert.equal(okFb.statusCode, 200);
  assert.equal(state.players['sock_wiz'].character.spell_slots['3'].current, 2, 'Scroll MUST NOT spend spell slots');
  assert.ok(state.markers['npc_target'].hp < 50);
  assert.ok(okFb.data.spawnedSurfaceId, 'Fireball scroll should spawn Fire surface');

  // Concentration scroll starts Concentration
  const okConc = await postUseConsumable({
    actorType: 'character',
    actorId: 'char_wiz',
    itemId: concScroll.id,
    targetIds: [{ type: 'character', id: 'char_wiz' }],
    socketId: 'sock_wiz'
  }, { 'x-dnd-role': 'player' });
  assert.equal(okConc.statusCode, 200);
  assert.ok(combatEngine.getCombatantConcentration('character', 'char_wiz'), 'Concentration scroll must start Concentration');
});

test('Refinement #2: Throwables avoid same-turn surface double-trigger & trigger Grease + Alchemist Fire reaction + clean damageType', async () => {
  const { state, combatEngine, postUseConsumable, emitted } = createConsumablesHarness();
  const alcFire = state.bg3Items[3];
  const greaseBottle = state.bg3Items[4];

  assert.equal(greaseBottle.consumable_data.damageType, '', 'Grease Bottle damageType must be clean empty string, not "none"');

  state.players['sock_throw'] = {
    id: 'sock_throw',
    role: 'player',
    x: 50,
    y: 100,
    size: 50,
    character: {
      id: 'char_throw',
      name: 'Karlach',
      current_hp: 40,
      max_hp: 40,
      inventory: [
        { invId: 'inv_gr', itemId: greaseBottle.id, quantity: 1, item: greaseBottle },
        { invId: 'inv_af', itemId: alcFire.id, quantity: 1, item: alcFire }
      ]
    },
    activeEffects: []
  };
  state.markers['npc_ogre'] = { id: 'npc_ogre', name: 'Ogre', x: 200, y: 100, size: 50, hp: 50, maxHp: 50, ac: 10, dex: 6, isMarker: true, activeEffects: [] };
  state.combatState = {
    active: true,
    strictRules: false,
    round: 1,
    currentTurnIndex: 0,
    combatants: [{ id: 'sock_throw', characterId: 'char_throw', name: 'Karlach', isMarker: false }]
  };

  // 1. Throw Grease Bottle -> spawns Grease surface & prevents same-turn on_enter double-trigger
  const grRes = await postUseConsumable({
    actorType: 'character',
    actorId: 'char_throw',
    itemId: greaseBottle.id,
    targetPoint: { x: 225, y: 125 },
    socketId: 'sock_throw',
    _testRng: () => 0.05
  }, { 'x-dnd-role': 'player' });
  assert.equal(grRes.statusCode, 200);
  const greaseId = grRes.data.spawnedSurfaceId;
  assert.ok(state.markers[greaseId]);
  assert.equal(state.markers[greaseId].objectConfig.surfaceType, 'grease');
  const dupCheck = await combatEngine.triggerSurfaceEffectForToken('marker', 'npc_ogre', state.markers[greaseId], { reason: 'on_enter' });
  assert.equal(dupCheck.triggered, false);
  assert.equal(dupCheck.reason, 'already_triggered_this_turn');

  // 2. Throw Alchemist's Fire onto Grease -> deals 1d4 fire, ignites Grease -> Fire + 2d4 explosion!
  const hpBeforeFire = state.markers['npc_ogre'].hp;
  const afRes = await postUseConsumable({
    actorType: 'character',
    actorId: 'char_throw',
    itemId: alcFire.id,
    targetPoint: { x: 225, y: 125 },
    socketId: 'sock_throw',
    _testRng: () => 0.05
  }, { 'x-dnd-role': 'player' });
  assert.equal(afRes.statusCode, 200);
  assert.ok(state.markers['npc_ogre'].hp < hpBeforeFire - 1, 'Ogre should take fire + grease ignition damage');
  assert.equal(state.markers[greaseId].objectConfig.surfaceType, 'fire', 'Grease must ignite into Fire surface');
  assert.ok(emitted.some(e => e.ev === 'surfaceReactionTriggered' && e.payload.reactionType === 'grease_ignited'));
});

test('Refinement #3 & CC/DM Override: NPC consumable usage, hard CC lock, DM Override, Importer validation & SQL/Legacy guards', async () => {
  const { state, combatEngine, postUseConsumable, emitted, bg3CharUpdates } = createConsumablesHarness();
  const healItem = state.bg3Items[0];

  state.markers['npc_mage'] = {
    id: 'npc_mage',
    name: 'Cult Fanatic',
    x: 100,
    y: 100,
    size: 50,
    hp: 12,
    maxHp: 30,
    ac: 12,
    isMarker: true,
    inventory: [{ invId: 'inv_npc_hp', itemId: healItem.id, quantity: 2, item: healItem }],
    activeEffects: []
  };

  // NPC Stunned -> DM non-override rejected; DM Override succeeds and NEVER calls queueBg3CharacterUpdate
  combatEngine.applyStatusEffectToTarget('marker', 'npc_mage', { key: 'stunned', duration: 2 });
  const ccBlocked = await postUseConsumable({ actorType: 'npc', actorId: 'npc_mage', itemId: healItem.id, dmOverride: false }, { 'x-dnd-role': 'dm' });
  assert.equal(ccBlocked.statusCode, 400);
  assert.equal(state.markers['npc_mage'].inventory[0].quantity, 2);

  const npcOk = await postUseConsumable({ actorType: 'npc', actorId: 'npc_mage', itemId: healItem.id, dmOverride: true, _testRng: () => 0.5 }, { 'x-dnd-role': 'dm' });
  assert.equal(npcOk.statusCode, 200);
  assert.equal(state.markers['npc_mage'].hp, 20);
  assert.equal(state.markers['npc_mage'].inventory[0].quantity, 1);
  assert.ok(emitted.some(e => e.ev === 'updateMarkerData' && e.payload.id === 'npc_mage'));
  assert.equal(bg3CharUpdates.some(u => u.charId === 'npc_mage'), false, 'NPC must NOT call queueBg3CharacterUpdate');

  // Content Importer validation for consumables (including presetName ref & empty damageType)
  const imported = contentImporter.validateAndNormalizeBundle({
    items: [
      {
        name: 'Test Yağ Şişesi',
        item_type: 'consumable',
        rarity: 'common',
        consumable_data: { consumableType: 'throwable', damageType: '', spawnsSurface: { surfaceType: 'grease', durationRounds: 5 } }
      },
      {
        name: 'Test Parşömen',
        item_type: 'consumable',
        rarity: 'rare',
        consumable_data: { consumableType: 'scroll', presetName: 'Fireball', saveDc: 15 }
      }
    ]
  });
  assert.equal(imported.items[0].errors.length, 0);
  assert.equal(imported.items[0].warnings.length, 0);
  assert.ok(imported.items[1].meta.abilityPresetRefs.includes('Fireball'));

  // SQL idempotency, schema reload & client double-click lock + Legacy Supabase table protection
  const rootDir = path.resolve(__dirname, '..');
  const sqlText = fs.readFileSync(path.join(rootDir, 'scripts/supabase_bg3_consumables_migration.sql'), 'utf8');
  const coreStateText = fs.readFileSync(path.join(rootDir, 'public/js/client/core-state.js'), 'utf8');
  const gameHtmlText = fs.readFileSync(path.join(rootDir, 'public/game.html'), 'utf8');
  const consumablesCode = fs.readFileSync(path.join(rootDir, 'lib/consumables.js'), 'utf8');

  assert.ok(sqlText.includes('ADD COLUMN IF NOT EXISTS consumable_data'));
  assert.ok(sqlText.includes("NOTIFY pgrst, 'reload schema';"));
  assert.equal(/bg3_cons_grease_bottle[\s\S]*"damageType":\s*"none"/.test(sqlText), false);
  assert.ok(coreStateText.includes('window.__webdnd_consumableUseLock'));
  assert.ok(gameHtmlText.includes('id="bg3-consumables-btn"'));
  assert.ok(gameHtmlText.includes('id="item-forge-consumable-fields"'));
  assert.equal(/public\.characters\b|public\.token_presets\b/i.test(consumablesCode), false);
  assert.equal(/UPDATE\s+public\.(characters|token_presets)|ALTER\s+TABLE\s+public\.(characters|token_presets)|DROP\s+TABLE\s+public\.(characters|token_presets)/i.test(sqlText), false);
});
