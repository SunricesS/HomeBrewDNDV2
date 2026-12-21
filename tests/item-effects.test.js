const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {
  ITEM_EFFECT_TRIGGERS,
  ITEM_CONDITION_TYPES,
  normalizeItemEffects,
  hasAnyItemEffects,
  makeItemAbilityKey,
  computeItemAbilityChargeState,
  checkItemConditionImmunity,
  computeSyncedPassiveConditions,
  evaluateConditionalItemModifiers,
  evaluateTriggeredItemEffects,
  generateItemGrantedAbilities,
  consumeItemAbilityCharge,
  rechargeItemAbilitiesByRest,
  formatItemEffectsSummary
} = require('../lib/item-effects');

const {
  DEFAULT_BG3_STARTER_ITEMS,
  normalizeAcOverride,
  normalizeBg3ItemRecord,
  createEmptyBg3Equipment,
  addBg3ItemToInventory,
  equipBg3Item,
  calculateEffectiveStats,
  normalizeBg3CharacterRecord,
  normalizeBg3NpcRecord,
  createNpcMapInstanceFromTemplate
} = require('../lib/game-rules');

const {
  computeShortRestOutcome,
  computeLongRestOutcome
} = require('../lib/death-saves-rest');

const {
  validateAndNormalizeBundle,
  buildAiSchemaPrompt,
  exportEntityToBundleJson
} = require('../lib/content-importer');

const { createServerState } = require('../server/state');
const { createPersistenceManager } = require('../server/persistence');
const { createCombatEngine } = require('../server/combat-engine');
const { createPresetsManager } = require('../server/presets');
const { createContentImporterService } = require('../server/importer');
const { registerApiRoutes } = require('../server/routes/api');
const { registerSocketHandlers } = require('../server/socket-handlers');

const ROOT_DIR = path.join(__dirname, '..');

function makeTestItems() {
  const ringImmune = normalizeBg3ItemRecord({
    id: 'item_ring_immune',
    name: 'Arınmışlık Yüzüğü',
    item_type: 'accessory',
    slot_hint: 'ring',
    rarity: 'rare',
    is_player_visible: false,
    item_effects: {
      conditionImmunities: ['poisoned'],
      passiveConditions: ['blessed'],
      conditionalModifiers: [
        {
          label: 'Sabit Savunma',
          when: { type: 'always' },
          modifiers: { acBonus: 1, saveBonus: 1, spellSaveDcBonus: 1, critThresholdReduction: 1 }
        }
      ]
    }
  });

  const ringConduit = normalizeBg3ItemRecord({
    id: 'item_ring_conduit',
    name: 'Tuhaf İletken Yüzüğü',
    item_type: 'accessory',
    slot_hint: 'ring',
    rarity: 'rare',
    is_player_visible: false,
    item_effects: {
      conditionalModifiers: [
        {
          label: 'Odak İletimi',
          when: { type: 'is_concentrating', attack_kind: 'weapon' },
          modifiers: { extraDamageDice: '1d4', extraDamageType: 'psychic', attackRollBonus: 2 }
        },
        {
          label: 'Kanlı Hedef Avı',
          when: { type: 'target_has_condition', conditionKey: 'bleeding' },
          modifiers: { grantAdvantage: true, flatDamageBonus: 3, flatDamageType: 'necrotic' }
        }
      ],
      triggeredEffects: [
        {
          id: 'caustic_hit',
          trigger: 'on_hit',
          label: 'Asit İzi',
          oncePerTurn: true,
          effects: { bonusDamage: { dice: '', flat: 2, type: 'acid' } }
        },
        {
          id: 'crit_surge',
          trigger: 'on_crit',
          label: 'Kritik Sıçrama',
          oncePerTurn: false,
          effects: { bonusDamage: { dice: '', flat: 5, type: 'radiant' } }
        }
      ],
      grantedAbilities: [
        {
          id: 'misty_cast',
          name: 'Alev Patlaması',
          presetName: 'Fire Bolt',
          actionCost: 'action',
          maxCharges: 1,
          restType: 'short_rest',
          description: 'Slot harcamaz.'
        },
        {
          id: 'daily_ward',
          name: 'Güneş Kalkanı',
          actionCost: 'bonus_action',
          maxCharges: 1,
          restType: 'long_rest',
          inlinePreset: { attackType: 'spell', actionNature: 'heal', stat: 'CHA', healPool: { dice: { d4: 1 }, max: 4, bonus: 2 }, targetType: 'single' }
        }
      ]
    }
  });

  const armorThorns = normalizeBg3ItemRecord({
    id: 'item_armor_thorns',
    name: 'Kızıl Diken Zırhı',
    item_type: 'armor',
    rarity: 'very_rare',
    is_player_visible: false,
    armor_data: { armorType: 'medium', baseAC: 15, maxDexBonus: 2 },
    item_effects: {
      triggeredEffects: [
        {
          id: 'thorns_retaliate',
          trigger: 'on_damaged',
          label: 'Alev Dikenleri',
          effects: {
            thornsDamage: { dice: '', flat: 6, type: 'fire', meleeOnly: true },
            applyCondition: { key: 'burning', duration: 2, target: 'attacker' }
          }
        },
        {
          id: 'turn_regen',
          trigger: 'turn_start',
          label: 'Can Yenileme',
          allowWhileDowned: false,
          effects: { heal: { dice: '', flat: 3, target: 'self' }, grantMovement: 10 }
        },
        {
          id: 'kill_rush',
          trigger: 'on_kill',
          label: 'Gölge Hamlesi',
          effects: { tempHp: { dice: '', flat: 5, target: 'self' }, grantMovement: 15 }
        }
      ]
    }
  });

  return [ringImmune, ringConduit, armorThorns];
}

function createServerHarness() {
  const state = createServerState();
  const items = makeTestItems();
  state.bg3Items = [
    ...DEFAULT_BG3_STARTER_ITEMS.map(it => normalizeBg3ItemRecord(it)),
    ...items
  ];
  state.attackPresets = [
    {
      id: 'bg3_fire_bolt',
      name: 'Fire Bolt',
      turkishName: 'Fire Bolt',
      stat: 'INT',
      attackType: 'spell',
      actionNature: 'damage',
      actionCost: 'action',
      targetType: 'single',
      baseSpellLevel: 0,
      consumesSpellSlot: false,
      dicePools: { phys: {}, elem1: { d10: 2, damageType: 'fire' }, elem2: {} }
    }
  ];

  const touchedTables = [];
  const charDbRows = {
    char_hero: {
      id: 'char_hero',
      user_id: 'u_hero',
      name: 'Astarion',
      class_name: 'Fighter',
      level: 5,
      max_hp: 40,
      current_hp: 40,
      hp_current: 40,
      hp_max: 40,
      ac: 14,
      speed: 30,
      stats: { str: 16, dex: 16, con: 14, int: 14, wis: 12, cha: 12 },
      saving_throw_proficiencies: ['STR', 'CON'],
      spell_slots: { '1': { current: 2, max: 2 }, '2': { current: 1, max: 1 } },
      inventory: [
        { invId: 'inv_ring_imm', itemId: 'item_ring_immune', quantity: 1, equippedSlot: 'ring1' },
        { invId: 'inv_ring_cond', itemId: 'item_ring_conduit', quantity: 1, equippedSlot: 'ring2' },
        { invId: 'inv_armor_th', itemId: 'item_armor_thorns', quantity: 1, equippedSlot: 'armor' }
      ],
      equipment: { ...createEmptyBg3Equipment(), ring1: 'inv_ring_imm', ring2: 'inv_ring_cond', armor: 'inv_armor_th' },
      item_ability_uses: {}
    },
    char_ally: {
      id: 'char_ally',
      user_id: 'u_ally',
      name: 'Shadowheart',
      class_name: 'Cleric',
      level: 5,
      max_hp: 38,
      current_hp: 38,
      hp_current: 38,
      hp_max: 38,
      ac: 16,
      speed: 30,
      stats: { str: 12, dex: 12, con: 14, int: 10, wis: 16, cha: 12 },
      inventory: [{ invId: 'inv_ring_un', itemId: 'item_ring_immune', quantity: 1, equippedSlot: null }],
      equipment: createEmptyBg3Equipment(),
      item_ability_uses: {}
    }
  };

  const mockSupabase = {
    from: (tableName) => {
      touchedTables.push(tableName);
      return {
        select: () => ({
          eq: (col, val) => ({
            single: async () => ({ data: tableName === 'bg3_characters' && col === 'id' ? (charDbRows[val] || null) : null, error: null }),
            then: (res, rej) => Promise.resolve({ data: [], error: null }).then(res, rej)
          }),
          order: async () => ({ data: [], error: null })
        }),
        update: (updates) => ({
          eq: (col, val) => {
            if (tableName === 'bg3_characters' && col === 'id' && charDbRows[val]) {
              Object.assign(charDbRows[val], updates);
            }
            return {
              select: () => ({
                single: async () => ({ data: tableName === 'bg3_characters' ? charDbRows[val] : null, error: null })
              }),
              then: (res, rej) => Promise.resolve({ data: charDbRows[val] || null, error: null }).then(res, rej)
            };
          }
        }),
        upsert: (payload) => ({
          select: () => ({
            single: async () => ({ data: Array.isArray(payload) ? payload[0] : payload, error: null })
          }),
          then: (res, rej) => Promise.resolve({ data: payload, error: null }).then(res, rej)
        })
      };
    }
  };

  const connectedMap = new Map();
  const globalEmits = [];
  let connListener = null;

  const makeMockSocket = (id) => {
    const handlers = {};
    const emits = [];
    const sock = {
      id,
      handlers,
      emits,
      emit: (ev, payload) => { emits.push({ ev, payload }); },
      on: (ev, cb) => { handlers[ev] = cb; },
      broadcast: { emit: () => {} }
    };
    connectedMap.set(id, sock);
    return sock;
  };

  const io = {
    sockets: { sockets: connectedMap },
    on: (ev, cb) => { if (ev === 'connection') connListener = cb; },
    emit: (ev, payload) => { globalEmits.push({ ev, payload }); },
    to: (id) => ({
      emit: (ev, payload) => {
        const s = connectedMap.get(id);
        if (s) s.emits.push({ ev, payload });
      }
    })
  };

  const postHandlers = {};
  const putHandlers = {};
  const app = {
    use: () => {},
    get: () => {},
    post: (p, h) => { postHandlers[p] = h; },
    put: (p, h) => { putHandlers[p] = h; },
    delete: () => {}
  };

  const persistence = createPersistenceManager({ supabase: mockSupabase, state });
  const combatEngine = createCombatEngine({ io, supabase: mockSupabase, state, persistence });
  const presets = createPresetsManager({ supabase: mockSupabase, state });
  registerApiRoutes({
    app,
    express: { json: () => (_req, _res, next) => next?.() },
    axios: {},
    io,
    supabase: mockSupabase,
    state,
    combatEngine,
    persistence
  });
  registerSocketHandlers({ io, supabase: mockSupabase, state, combatEngine, persistence, presets });

  const sockDm = makeMockSocket('sock_dm');
  const sockHero = makeMockSocket('sock_hero');
  const sockAlly = makeMockSocket('sock_ally');
  if (connListener) {
    connListener(sockDm);
    connListener(sockHero);
    connListener(sockAlly);
  }

  state.dmSocketId = 'sock_dm';
  state.players.sock_dm = { id: 'sock_dm', role: 'dm', x: 50, y: 50 };
  state.players.sock_hero = {
    id: 'sock_hero',
    role: 'player',
    x: 100,
    y: 100,
    character: charDbRows.char_hero,
    activeEffects: []
  };
  state.players.sock_ally = {
    id: 'sock_ally',
    role: 'player',
    x: 200,
    y: 100,
    character: charDbRows.char_ally,
    activeEffects: []
  };

  const goblinMarker = {
    id: 'm_goblin',
    name: 'Goblin Savaşçısı',
    hp: 25,
    maxHp: 25,
    ac: 13,
    x: 150,
    y: 100,
    speed: 30,
    level: 2,
    stats: { str: 12, dex: 14, con: 12, int: 8, wis: 8, cha: 8 },
    activeEffects: [],
    equipment: { ...createEmptyBg3Equipment(), armor: 'item_armor_thorns' },
    inventory: [{ invId: 'm_inv_arm', itemId: 'item_armor_thorns', quantity: 1, equippedSlot: 'armor' }]
  };
  state.markers.m_goblin = goblinMarker;

  return {
    io,
    state,
    items,
    charDbRows,
    touchedTables,
    globalEmits,
    sockDm,
    sockHero,
    sockAlly,
    combatEngine,
    postHandlers,
    putHandlers
  };
}

async function callRoute(handler, { params = {}, body = {}, headers = {} } = {}) {
  let statusCode = 200;
  let jsonBody = null;
  const req = { params, body, headers };
  const res = {
    status(code) { statusCode = code; return this; },
    json(payload) { jsonBody = payload; return this; }
  };
  await handler(req, res);
  return { statusCode, json: jsonBody };
}

test('lib/item-effects normalizer, immunities, passive condition sync, conditionals, triggers & rest charges', () => {
  const catalog = makeTestItems();
  const norm = normalizeItemEffects({
    conditionImmunities: ['POISONED', 'poisoned', 'unknown_bad'],
    passiveConditions: ['blessed'],
    conditionalModifiers: [
      { label: 'Can Az', when: { type: 'hp_below_pct', threshold: 50, attack_kind: 'melee' }, modifiers: { acBonus: 2 } }
    ],
    triggeredEffects: [
      { trigger: 'on_hit', oncePerTurn: true, effects: { bonusDamage: { dice: '1d6', flat: 0, type: 'fire' } } }
    ]
  });
  assert.equal(hasAnyItemEffects(norm), true);
  assert.deepEqual(norm.conditionImmunities, ['poisoned', 'unknown_bad']);
  assert.deepEqual(norm.passiveConditions, ['blessed']);
  assert.equal(norm.conditionalModifiers[0].modifiers.acBonus, 2);
  assert.equal(ITEM_EFFECT_TRIGGERS.includes('on_damaged'), true);
  assert.equal(ITEM_CONDITION_TYPES.includes('is_concentrating'), true);

  const entity = {
    current_hp: 15,
    max_hp: 40,
    concentration: { spellName: 'Hex' },
    equipment: { ...createEmptyBg3Equipment(), ring1: 'item_ring_immune', ring2: 'item_ring_conduit', armor: 'item_armor_thorns' },
    inventory: [
      { invId: 'item_ring_immune', itemId: 'item_ring_immune', quantity: 1, equippedSlot: 'ring1' },
      { invId: 'item_ring_conduit', itemId: 'item_ring_conduit', quantity: 1, equippedSlot: 'ring2' },
      { invId: 'item_armor_thorns', itemId: 'item_armor_thorns', quantity: 1, equippedSlot: 'armor' }
    ]
  };

  // Immunity check
  const immHit = checkItemConditionImmunity(entity, { key: 'poisoned' }, catalog);
  assert.equal(immHit.immune, true);
  assert.equal(immHit.itemName, 'Arınmışlık Yüzüğü');
  const immMiss = checkItemConditionImmunity(entity, { key: 'stunned' }, catalog);
  assert.equal(immMiss.immune, false);

  // Passive condition sync adds source:item:... while keeping existing non-item effects
  const existingEffects = [{ id: 'spell_haste', key: 'hasted', name: 'Hasted', duration: 3 }];
  const syncIn = computeSyncedPassiveConditions(entity, existingEffects, catalog);
  assert.equal(syncIn.changed, true);
  assert.equal(syncIn.nextActiveEffects.some(e => e.id === 'spell_haste'), true);
  assert.equal(syncIn.nextActiveEffects.some(e => e.key === 'blessed' && String(e.source).startsWith('item:')), true);

  // Unequip removes ONLY the item's passive condition, never the spell condition
  const unequipped = { ...entity, equipment: { ...entity.equipment, ring1: null } };
  const syncOut = computeSyncedPassiveConditions(unequipped, syncIn.nextActiveEffects, catalog);
  assert.equal(syncOut.changed, true);
  assert.equal(syncOut.nextActiveEffects.some(e => e.id === 'spell_haste'), true);
  assert.equal(syncOut.nextActiveEffects.some(e => e.key === 'blessed'), false);

  // Conditional modifiers: always + is_concentrating (weapon) + target_has_condition (bleeding)
  const condEval = evaluateConditionalItemModifiers(
    entity,
    { attackType: 'physical', isWeapon: true, isMelee: true, targetEffects: [{ key: 'bleeding' }] },
    catalog
  );
  assert.equal(condEval.acBonus, 1);
  assert.equal(condEval.attackRollBonus, 2);
  assert.equal(condEval.saveBonus, 1);
  assert.equal(condEval.spellSaveDcBonus, 1);
  assert.equal(condEval.critThresholdReduction, 1);
  assert.equal(condEval.grantAdvantage, true);
  assert.equal(condEval.extraDamageParts.length, 2);

  // Triggered effects: oncePerTurn + downed skip + infinite loop guard
  const onceSet = new Set();
  const firstHit = evaluateTriggeredItemEffects({ entity, trigger: 'on_hit', itemsCatalog: catalog, oncePerTurnUsed: onceSet });
  assert.equal(firstHit.triggered.length, 1);
  const secondHit = evaluateTriggeredItemEffects({ entity, trigger: 'on_hit', itemsCatalog: catalog, oncePerTurnUsed: onceSet });
  assert.equal(secondHit.triggered.length, 0);

  const downedTurn = evaluateTriggeredItemEffects({
    entity: { ...entity, deathSaves: { status: 'downed' } },
    trigger: 'turn_start',
    itemsCatalog: catalog
  });
  assert.equal(downedTurn.triggered.length, 0);

  const loopBlocked = evaluateTriggeredItemEffects({
    entity,
    trigger: 'on_damaged',
    context: { isTriggeredEffect: true, isMelee: true },
    itemsCatalog: catalog
  });
  assert.equal(loopBlocked.triggered.length, 0);

  const rangedThornsBlocked = evaluateTriggeredItemEffects({
    entity,
    trigger: 'on_damaged',
    context: { isMelee: false },
    itemsCatalog: catalog
  });
  assert.equal(rangedThornsBlocked.triggered.length, 0);

  // Granted abilities + charge consumption + Short/Long rest
  const abs = generateItemGrantedAbilities(entity, catalog, []);
  assert.equal(abs.length, 2);
  assert.equal(abs[0].consumesSpellSlot, false);
  const kShort = abs[0].itemAbilityKey;
  const kLong = abs[1].itemAbilityKey;
  let uses = consumeItemAbilityCharge({}, kShort, 1).nextUses;
  uses = consumeItemAbilityCharge(uses, kLong, 1).nextUses;
  assert.equal(uses[kShort], 1);
  assert.equal(uses[kLong], 1);

  const afterShort = rechargeItemAbilitiesByRest(uses, entity, catalog, 'short_rest');
  assert.equal(afterShort[kShort], undefined);
  assert.equal(afterShort[kLong], 1);
  const afterLong = rechargeItemAbilitiesByRest(afterShort, entity, catalog, 'long_rest');
  assert.deepEqual(afterLong, {});
});

test('lib/game-rules calculateEffectiveStats & lib/death-saves-rest Short/Long Rest integrate item_effects', () => {
  const catalog = makeTestItems();
  const ch = {
    level: 5,
    current_hp: 20,
    max_hp: 40,
    stats: { str: 10, dex: 14, con: 12, int: 16, wis: 10, cha: 10 },
    spellcasting_ability: 'INT',
    equipment: { ...createEmptyBg3Equipment(), ring1: 'item_ring_immune', armor: 'item_armor_thorns' },
    inventory: [
      { invId: 'inv1', itemId: 'item_ring_immune', quantity: 1, equippedSlot: 'ring1' },
      { invId: 'inv2', itemId: 'item_armor_thorns', quantity: 1, equippedSlot: 'armor' }
    ],
    item_ability_uses: {
      [makeItemAbilityKey(catalog[1], catalog[1].item_effects.grantedAbilities[0])]: 1,
      [makeItemAbilityKey(catalog[1], catalog[1].item_effects.grantedAbilities[1])]: 1
    }
  };
  ch.equipment.ring2 = 'inv_c';
  ch.inventory.push({ invId: 'inv_c', itemId: 'item_ring_conduit', quantity: 1, equippedSlot: 'ring2' });

  const eff = calculateEffectiveStats(ch, catalog);
  // Base medium armor 15 + DEX(+2) + Always AC(+1) = 18
  assert.equal(eff.effectiveBaseAC, 18);
  assert.equal(eff.spellSaveDcBonus, 1);
  assert.equal(eff.critThresholdReduction, 1);
  const normCh = normalizeBg3CharacterRecord(ch, catalog);
  assert.equal(normCh.spellSaveDC, 8 + 3 + 3 + 1); // 8 + Prof(3) + INT(3) + item_effects(+1)

  const shortOut = computeShortRestOutcome(ch, { itemsCatalog: catalog });
  const kShort = makeItemAbilityKey(catalog[1], catalog[1].item_effects.grantedAbilities[0]);
  const kLong = makeItemAbilityKey(catalog[1], catalog[1].item_effects.grantedAbilities[1]);
  assert.equal(shortOut.itemAbilityUses[kShort], undefined);
  assert.equal(shortOut.itemAbilityUses[kLong], 1);

  const longOut = computeLongRestOutcome(ch, { itemsCatalog: catalog });
  assert.deepEqual(longOut.itemAbilityUses, {});
});

test('Server integration: condition immunity, equip sync, attack modifiers, thorns loop guard, on_kill & item abilities', async () => {
  const h = createServerHarness();

  // 1. Condition immunity blocks non-DM poison, DM Override bypasses
  const blocked = h.combatEngine.applyStatusEffectToTarget('character', 'char_hero', { key: 'poisoned', duration: 2 });
  assert.equal(blocked, false);
  assert.equal(h.state.players.sock_hero.activeEffects.some(e => e.key === 'poisoned'), false);
  assert.equal(h.globalEmits.some(e => e.ev === 'itemEffectTriggered' && e.payload.trigger === 'immunity'), true);

  const forced = h.combatEngine.applyStatusEffectToTarget('character', 'char_hero', { key: 'poisoned', duration: 2, dmOverride: true });
  assert.ok(forced);
  assert.equal(h.state.players.sock_hero.activeEffects.some(e => e.key === 'poisoned'), true);

  // 2. Equip via PUT /api/characters/:charId syncs passiveConditions and unequip removes them
  const equipRes = await callRoute(h.putHandlers['/api/characters/:charId'], {
    params: { charId: 'char_ally' },
    body: {
      socketId: 'sock_dm',
      equipment: { ...createEmptyBg3Equipment(), ring1: 'inv_ring_un' }
    }
  });
  assert.equal(equipRes.statusCode, 200);
  assert.equal(h.state.players.sock_ally.activeEffects.some(e => e.key === 'blessed' && String(e.source).startsWith('item:')), true);

  const unequipRes = await callRoute(h.putHandlers['/api/characters/:charId'], {
    params: { charId: 'char_ally' },
    body: {
      socketId: 'sock_dm',
      equipment: createEmptyBg3Equipment()
    }
  });
  assert.equal(unequipRes.statusCode, 200);
  assert.equal(h.state.players.sock_ally.activeEffects.some(e => e.key === 'blessed'), false);

  // 3. Attack with concentration + critThresholdReduction (roll 19 -> crit!) + on_hit + on_crit
  h.state.combatState.active = true;
  h.state.combatState.combatants = [
    { id: 'sock_hero', characterId: 'char_hero', name: 'Astarion', isMarker: false, hpCurrent: 40, hpMax: 40, ac: 18, activeEffects: [], turnResources: { movement: { current: 30, max: 30 } }, equipment: h.charDbRows.char_hero.equipment, inventory: h.charDbRows.char_hero.inventory },
    { id: 'm_goblin', name: 'Goblin Savaşçısı', isMarker: true, hpCurrent: 25, hpMax: 25, ac: 13, activeEffects: [], equipment: h.state.markers.m_goblin.equipment, inventory: h.state.markers.m_goblin.inventory }
  ];
  h.charDbRows.char_hero.concentration = { id: 'conc_1', spellName: 'Hex' };

  const atkRes = await callRoute(h.postHandlers['/api/combat/attack'], {
    body: {
      attacker: { type: 'character', id: 'char_hero' },
      attackerStats: { stat: 16, bonus: 0, useBg3Math: true, level: 5 },
      target: { type: 'marker', id: 'm_goblin' },
      targetAC: 13,
      attackType: 'physical',
      fixedD20: 19,
      distanceCells: 1,
      skipReactions: true,
      physical: { dice: { d8: 1 }, bonus: 3, damageType: 'slashing' }
    }
  });
  assert.equal(atkRes.statusCode, 200);
  assert.equal(atkRes.json.attacks[0].isCritical, true);
  assert.match(atkRes.json.attacks[0].breakdown, /Tuhaf İletken Yüzüğü|Asit İzi|Kritik Sıçrama/);

  // 4. Melee damage triggers Goblin's on_damaged thorns (6 fire) WITHOUT infinite loop
  const preHeroHp = h.charDbRows.char_hero.current_hp;
  const dmgRes = await callRoute(h.postHandlers['/api/combat/apply-damage'], {
    body: {
      targetType: 'marker',
      targetId: 'm_goblin',
      damage: 10,
      attackerType: 'character',
      attackerId: 'char_hero',
      attackType: 'physical',
      damageType: 'slashing',
      distanceCells: 1,
      skipReactions: true
    }
  });
  assert.equal(dmgRes.statusCode, 200);
  assert.equal(h.charDbRows.char_hero.current_hp, preHeroHp - 6);

  // Killing Goblin triggers Hero's on_kill (Temp HP +5 and +15 ft movement)
  const killRes = await callRoute(h.postHandlers['/api/combat/apply-damage'], {
    body: {
      targetType: 'marker',
      targetId: 'm_goblin',
      damage: 20,
      attackerType: 'character',
      attackerId: 'char_hero',
      attackType: 'physical',
      damageType: 'slashing',
      distanceCells: 6, // Ranged avoids meleeOnly thorns
      skipReactions: true
    }
  });
  assert.equal(killRes.statusCode, 200);
  assert.equal(h.state.markers.m_goblin.hp, 0);
  assert.equal(h.charDbRows.char_hero.temp_hp, 5);
  assert.equal(h.state.combatState.combatants[0].turnResources.movement.current, 45);

  // 5. Item-granted ability spends charge WITHOUT spending spell slots; DM recharge works & non-DM blocked
  const conduitKey = makeItemAbilityKey(h.items[1], h.items[1].item_effects.grantedAbilities[0]);
  const abAtk = await callRoute(h.postHandlers['/api/combat/attack'], {
    body: {
      attacker: { type: 'character', id: 'char_hero' },
      attackerStats: { stat: 14, bonus: 0, useBg3Math: true, level: 5 },
      target: { type: 'marker', id: 'm_goblin' },
      targetAC: 10,
      attackType: 'spell',
      itemAbilityKey: conduitKey,
      fixedD20: 15,
      skipReactions: true,
      element1: { dice: { d10: 1 }, damageType: 'fire' }
    }
  });
  assert.equal(abAtk.statusCode, 200);
  assert.equal(abAtk.json.isItemAbility, true);

  await callRoute(h.postHandlers['/api/combat/apply-damage'], {
    body: {
      targetType: 'ground',
      targetId: null,
      damage: 0,
      attackerType: 'character',
      attackerId: 'char_hero',
      itemAbilityKey: conduitKey,
      skipReactions: true
    }
  });
  assert.equal(h.charDbRows.char_hero.item_ability_uses[conduitKey], 1);
  // Spell slots untouched!
  assert.equal(h.charDbRows.char_hero.spell_slots['1'].current, 2);

  // Depleted charge blocked for normal player, allowed for DM Override
  const depletedAtk = await callRoute(h.postHandlers['/api/combat/attack'], {
    body: {
      attacker: { type: 'character', id: 'char_hero' },
      attackerStats: { stat: 14, bonus: 0, useBg3Math: true, level: 5 },
      target: { type: 'marker', id: 'm_goblin' },
      targetAC: 10,
      itemAbilityKey: conduitKey,
      skipReactions: true
    }
  });
  assert.equal(depletedAtk.statusCode, 400);

  const playerRecharge = await callRoute(h.postHandlers['/api/dm/recharge-item-abilities'], {
    body: { targetType: 'character', targetId: 'char_hero', socketId: 'sock_hero' }
  });
  assert.equal(playerRecharge.statusCode, 403);

  const dmRecharge = await callRoute(h.postHandlers['/api/dm/recharge-item-abilities'], {
    body: { targetType: 'character', targetId: 'char_hero', socketId: 'sock_dm', restType: 'all' }
  });
  assert.equal(dmRecharge.statusCode, 200);
  assert.deepEqual(h.charDbRows.char_hero.item_ability_uses, {});

  // 6. Legacy tables untouched
  assert.equal(h.touchedTables.includes('characters'), false);
  assert.equal(h.touchedTables.includes('token_presets'), false);
});

test('DM AI Content Importer validates item_effects, resolves ability presetName, builds schema prompt & exports', () => {
  const bundle = {
    items: [
      {
        name: 'Alev Mührü Yüzüğü',
        item_type: 'accessory',
        rarity: 'rare',
        item_effects: {
          conditionImmunities: ['burning'],
          conditionalModifiers: [{ label: 'Odak', when: { type: 'is_concentrating' }, modifiers: { acBonus: 1 } }],
          triggeredEffects: [{ trigger: 'on_damaged', effects: { thornsDamage: { dice: '1d4', type: 'fire', meleeOnly: true } } }],
          grantedAbilities: [{ name: 'Ateş Topu', presetName: 'Fireball', actionCost: 'action', maxCharges: 1, restType: 'long_rest' }]
        }
      }
    ],
    presets: [
      {
        name: 'Fireball',
        actionCost: 'action',
        attackType: 'spell',
        saveStat: 'DEX',
        baseSpellLevel: 3,
        consumesSpellSlot: true,
        damageDice: '8d6',
        damageType: 'fire',
        targetType: 'aoe',
        aoeShape: 'circle',
        aoeRadius: 4
      }
    ]
  };

  const val = validateAndNormalizeBundle(bundle);
  assert.equal(val.parseError, null);
  assert.equal(val.items[0].errors.length, 0);
  assert.equal(val.items[0].normalized.is_player_visible, false);
  assert.equal(val.items[0].normalized.item_effects.grantedAbilities[0].presetName, 'Fireball');

  const importer = createContentImporterService({
    io: { emit: () => {}, sockets: { sockets: new Map() } },
    supabase: null,
    state: createServerState()
  });
  const analyzed = importer.analyzeImportBundle({ bundle, conflictPolicy: 'reuse' });
  assert.equal(analyzed.ok, true);
  assert.equal(analyzed.items[0].references.abilities[0].resolved, true);
  assert.equal(analyzed.items[0].references.abilities[0].source, 'bundle');

  const prompt = buildAiSchemaPrompt('items_only');
  assert.match(prompt, /item_effects/);
  assert.match(prompt, /conditionImmunities/);
  assert.match(prompt, /on_damaged/);

  const exportedJson = exportEntityToBundleJson('item', val.items[0].normalized);
  const parsedExport = JSON.parse(exportedJson);
  assert.ok(parsedExport.items[0].item_effects);
  assert.deepEqual(parsedExport.items[0].item_effects.conditionImmunities, ['burning']);
});

test('SQL migration scripts/supabase_bg3_item_effects_migration.sql is idempotent, hidden-by-default & protects legacy tables', () => {
  const sqlPath = path.join(ROOT_DIR, 'scripts', 'supabase_bg3_item_effects_migration.sql');
  const sql = fs.readFileSync(sqlPath, 'utf8');

  assert.match(sql, /ALTER\s+TABLE\s+(?:IF\s+EXISTS\s+)?public\.bg3_items\s+ADD\s+COLUMN\s+IF\s+NOT\s+EXISTS\s+item_effects/i);
  assert.match(sql, /ALTER\s+TABLE\s+(?:IF\s+EXISTS\s+)?public\.bg3_characters\s+ADD\s+COLUMN\s+IF\s+NOT\s+EXISTS\s+item_ability_uses/i);
  assert.match(sql, /ALTER\s+TABLE\s+(?:IF\s+EXISTS\s+)?public\.bg3_npcs\s+ADD\s+COLUMN\s+IF\s+NOT\s+EXISTS\s+item_ability_uses/i);
  assert.match(sql, /ON\s+CONFLICT\s*\(slug\)\s+DO\s+(?:NOTHING|UPDATE)/i);

  // All 4 complex seed items exist and have is_player_visible = false
  ['bg3_item_acid_seal_ring', 'bg3_item_strange_conduit_ring', 'bg3_item_crimson_thorns_armor', 'bg3_item_shadowstep_regen_ring'].forEach(slug => {
    assert.ok(sql.includes(slug), `Seed slug missing: ${slug}`);
  });
  assert.equal(/\bis_player_visible\b[^\n;]*,\s*true\b/i.test(sql), false);

  // Zero executable SQL statements touching legacy tables public.characters or public.token_presets
  const sqlNoComments = sql.replace(/--[^\n]*/g, '');
  assert.equal(/\bpublic\.characters\b/i.test(sqlNoComments), false);
  assert.equal(/\bpublic\.token_presets\b/i.test(sqlNoComments), false);
});

test('Bug Fix #1: normalizeAcOverride protects equipped AC from null/empty/zero and allows positive overrides', () => {
  [null, undefined, '', 0, '0', -3, '-10', 'null', 'abc', false, true].forEach(bad => {
    assert.equal(normalizeAcOverride(bad), null, `Expected null for ${String(bad)}`);
  });
  assert.equal(normalizeAcOverride(1), 1);
  assert.equal(normalizeAcOverride('19'), 19);
  assert.equal(normalizeAcOverride(99), 50);

  const platePlus1 = normalizeBg3ItemRecord({
    id: 'item_glacial_plate_p1',
    name: 'Buzul Plaka +1',
    item_type: 'armor',
    rarity: 'very_rare',
    armor_data: { armorType: 'heavy', baseAC: 18, enchantBonus: 1 }
  });

  [null, '', 0, '0', 'null'].forEach(rawOv => {
    const eff = calculateEffectiveStats({
      level: 8,
      stats: { str: 16, dex: 12, con: 16, int: 18, wis: 14, cha: 14 },
      ac_override: rawOv,
      equipment: { ...createEmptyBg3Equipment(), armor: 'inv_plate' },
      inventory: [{ invId: 'inv_plate', itemId: platePlus1.id, quantity: 1, equippedSlot: 'armor', item: platePlus1 }]
    }, [platePlus1]);

    assert.equal(eff.acOverride, null);
    assert.equal(eff.effectiveBaseAC, 19);
    assert.equal(eff.acBreakdown.includes('Manuel AC Override'), false);
    assert.match(eff.acBreakdown, /AC 19 = 18\+1/);
  });

  const withOverride = calculateEffectiveStats({
    level: 8,
    stats: { str: 16, dex: 12, con: 16, int: 18, wis: 14, cha: 14 },
    ac_override: 22,
    equipment: { ...createEmptyBg3Equipment(), armor: 'inv_plate' },
    inventory: [{ invId: 'inv_plate', itemId: platePlus1.id, quantity: 1, equippedSlot: 'armor', item: platePlus1 }]
  }, [platePlus1]);
  assert.equal(withOverride.acOverride, 22);
  assert.equal(withOverride.effectiveBaseAC, 22);
  assert.match(withOverride.acBreakdown, /22 \(Manuel AC Override\)/);
});

test('Bug Fix #3: Item ability charges show Remaining/Max (2/2) cleanly when unused and decrement accurately', () => {
  const frostOrb = normalizeBg3ItemRecord({
    id: 'item_frost_conduit',
    slug: 'item_frost_conduit',
    name: 'Buzul Engizitörü Asa',
    item_type: 'weapon',
    rarity: 'very_rare',
    weapon_data: { category: 'melee', weaponSubtype: 'quarterstaff', damageDice: '1d6', damageType: 'bludgeoning', enchantBonus: 1 },
    item_effects: {
      grantedAbilities: [
        {
          id: 'frost_burst',
          name: 'Buz Patlaması',
          actionCost: 'action',
          maxCharges: 2,
          restType: 'short_rest',
          inlinePreset: {
            attackType: 'spell',
            actionNature: 'damage',
            damageDice: '3d8',
            damageType: 'cold',
            targetType: 'aoe',
            aoeRadius: 2
          }
        }
      ]
    }
  });

  const ability = frostOrb.item_effects.grantedAbilities[0];
  const abKey = makeItemAbilityKey(frostOrb, ability);

  // Unused state with empty {}, undefined object, and null entityContext all display 2/2 (Kısa Dinlenme)
  const freshEntity = {
    stats: { str: 10, dex: 12, con: 14, int: 18, wis: 12, cha: 12 },
    equipment: { ...createEmptyBg3Equipment(), mainHand: 'inv_frost_staff' },
    inventory: [{ invId: 'inv_frost_staff', itemId: frostOrb.id, quantity: 1, equippedSlot: 'mainHand' }],
    item_ability_uses: {}
  };

  [freshEntity, {}, null].forEach(ctx => {
    const lines = formatItemEffectsSummary(frostOrb, ctx);
    const abLine = lines.find(l => l.kind === 'ability');
    assert.ok(abLine);
    assert.equal(abLine.remainingCharges, 2);
    assert.equal(abLine.maxCharges, 2);
    assert.match(abLine.text, /\(2\/2 \(Kısa Dinlenme\)\)/);
  });

  let abs = generateItemGrantedAbilities(freshEntity, [frostOrb], []);
  assert.equal(abs.length, 1);
  assert.equal(abs[0].maxCharges, 2);
  assert.equal(abs[0].usedCharges, 0);
  assert.equal(abs[0].remainingCharges, 2);
  assert.equal(abs[0].isOnCooldown, false);

  // After 1st use -> 1/2
  const use1 = consumeItemAbilityCharge(freshEntity.item_ability_uses, abKey, 2);
  assert.equal(use1.remaining, 1);
  freshEntity.item_ability_uses = use1.nextUses;
  const lineAfter1 = formatItemEffectsSummary(frostOrb, freshEntity).find(l => l.kind === 'ability');
  assert.match(lineAfter1.text, /\(1\/2 \(Kısa Dinlenme\)\)/);
  abs = generateItemGrantedAbilities(freshEntity, [frostOrb], []);
  assert.equal(abs[0].remainingCharges, 1);
  assert.equal(abs[0].isOnCooldown, false);

  // After 2nd use -> 0/2 (cooldown)
  const use2 = consumeItemAbilityCharge(freshEntity.item_ability_uses, abKey, 2);
  assert.equal(use2.remaining, 0);
  freshEntity.item_ability_uses = use2.nextUses;
  const lineAfter2 = formatItemEffectsSummary(frostOrb, freshEntity).find(l => l.kind === 'ability');
  assert.match(lineAfter2.text, /\(0\/2 \(Kısa Dinlenme\)\)/);
  abs = generateItemGrantedAbilities(freshEntity, [frostOrb], []);
  assert.equal(abs[0].remainingCharges, 0);
  assert.equal(abs[0].isOnCooldown, true);

  // After Short Rest -> back to 2/2
  const resetUses = rechargeItemAbilitiesByRest(freshEntity.item_ability_uses, freshEntity, [frostOrb], 'short_rest');
  freshEntity.item_ability_uses = resetUses;
  const chargeAfterReset = computeItemAbilityChargeState(frostOrb, ability, freshEntity.item_ability_uses);
  assert.equal(chargeAfterReset.remainingCharges, 2);
  const lineReset = formatItemEffectsSummary(frostOrb, freshEntity).find(l => l.kind === 'ability');
  assert.match(lineReset.text, /\(2\/2 \(Kısa Dinlenme\)\)/);
});

test('Bug Fix #1/#2/#3 E2E: Importing & spawning "Buzul Engizitörü Veyra" preserves armor AC (19), uses_death_saves=true & 2/2 charges', async () => {
  const h = createServerHarness();
  const importer = createContentImporterService({
    io: h.io,
    supabase: null,
    state: h.state
  });

  const bundle = {
    items: [
      {
        name: 'Engizitör Buzul Zırhı +1',
        item_type: 'armor',
        rarity: 'very_rare',
        armor_data: { armorType: 'heavy', baseAC: 18, enchantBonus: 1 },
        item_effects: {
          passiveConditions: ['shielded'],
          grantedAbilities: [
            {
              id: 'veyra_frost_pulse',
              name: 'Kırağı Darbesi',
              actionCost: 'action',
              maxCharges: 2,
              restType: 'short_rest',
              inlinePreset: {
                attackType: 'spell',
                actionNature: 'damage',
                damageDice: '3d6',
                damageType: 'cold',
                targetType: 'single',
                rangeCells: 8
              }
            }
          ]
        }
      }
    ],
    npcs: [
      {
        name: 'Buzul Engizitörü Veyra',
        race: 'High Elf',
        class_name: 'Cryomancer Boss',
        level: 8,
        challenge_rating: '8',
        max_hp: 112,
        ac: 19,
        ac_override: null,
        uses_death_saves: true,
        speed: 30,
        vision_range: 12,
        stats: { str: 16, dex: 12, con: 16, int: 18, wis: 14, cha: 15 },
        equipByName: { armor: 'Engizitör Buzul Zırhı +1' }
      }
    ]
  };

  // Validate both ac_override: null and accidental ac_override: 0 inputs
  const valNull = validateAndNormalizeBundle(bundle);
  assert.equal(valNull.npcs[0].normalized.ac_override, null);
  assert.equal(valNull.npcs[0].normalized.uses_death_saves, true);

  const valZero = validateAndNormalizeBundle({
    ...bundle,
    npcs: [{ ...bundle.npcs[0], ac_override: 0 }]
  });
  assert.equal(valZero.npcs[0].normalized.ac_override, null);

  // Execute server import
  const impRes = await importer.importBundle({ bundle, conflictPolicy: 'overwrite', dryRun: false });
  assert.equal(impRes.success, true);
  assert.equal(impRes.imported.npcs.length, 1);

  const savedVeyra = h.state.tokenPresets.find(n => n.name === 'Buzul Engizitörü Veyra');
  assert.ok(savedVeyra);
  assert.equal(savedVeyra.ac_override, null);
  assert.equal(savedVeyra.ac, 19);
  assert.equal(savedVeyra.uses_death_saves, true);
  assert.equal(savedVeyra.usesDeathSaves, true);
  assert.deepEqual(savedVeyra.item_ability_uses, {});

  // Map instance helper check
  const mapInst = createNpcMapInstanceFromTemplate(savedVeyra, {
    x: 400,
    y: 400,
    itemsCatalog: h.state.bg3Items
  });
  assert.equal(mapInst.ac_override, null);
  assert.equal(mapInst.ac, 19);
  assert.equal(mapInst.uses_death_saves, true);
  assert.equal(mapInst.usesDeathSaves, true);

  // Socket spawn while combat is active (mirrors spawnTokenFromPreset payload + tests defensive ac_override: 0 sanitization)
  h.state.combatState.active = true;
  h.sockDm.handlers.createMarker({
    templateId: savedVeyra.id,
    name: savedVeyra.name,
    x: 450,
    y: 350,
    hp: savedVeyra.max_hp,
    maxHp: savedVeyra.max_hp,
    ac: savedVeyra.ac,
    ac_override: 0, // Even if a stale client sends 0, server normalizes to null!
    uses_death_saves: savedVeyra.uses_death_saves,
    usesDeathSaves: savedVeyra.usesDeathSaves,
    stats: { ...savedVeyra.stats },
    inventory: JSON.parse(JSON.stringify(savedVeyra.inventory)),
    equipment: JSON.parse(JSON.stringify(savedVeyra.equipment)),
    item_ability_uses: { ...(savedVeyra.item_ability_uses || {}) }
  });

  const spawnedEntry = Object.values(h.state.markers).find(m => m.name === 'Buzul Engizitörü Veyra');
  assert.ok(spawnedEntry);
  assert.equal(spawnedEntry.ac_override, null);
  assert.equal(spawnedEntry.ac, 19);
  assert.equal(spawnedEntry.uses_death_saves, true);
  assert.equal(spawnedEntry.usesDeathSaves, true);
  assert.equal(spawnedEntry.effectiveStats.acBreakdown.includes('Manuel AC Override'), false);
  assert.equal(spawnedEntry.activeEffects.some(e => e.key === 'shielded' && String(e.source).startsWith('item:')), true);

  // Active combatant sync check
  const spawnedCombatant = h.state.combatState.combatants.find(c => c.id === spawnedEntry.id);
  assert.ok(spawnedCombatant);
  assert.equal(spawnedCombatant.ac_override, null);
  assert.equal(spawnedCombatant.ac, 19);
  assert.equal(spawnedCombatant.uses_death_saves, true);
  assert.deepEqual(spawnedCombatant.item_ability_uses, {});

  // Verify item summary & hotbar abilities on spawned token both report 2/2 charges
  const veyraArmor = h.state.bg3Items.find(it => it.name === 'Engizitör Buzul Zırhı +1');
  const cardLine = formatItemEffectsSummary(veyraArmor, spawnedEntry).find(l => l.kind === 'ability');
  assert.match(cardLine.text, /\(2\/2 \(Kısa Dinlenme\)\)/);
  const hotbarAbs = generateItemGrantedAbilities(spawnedEntry, h.state.bg3Items, h.state.attackPresets);
  assert.equal(hotbarAbs.length, 1);
  assert.equal(hotbarAbs[0].remainingCharges, 2);
  assert.equal(hotbarAbs[0].maxCharges, 2);

  // editMarker: positive override (22) applies, then 0 or '' reverts cleanly to equipped armor AC 19
  h.sockDm.handlers.editMarker({ id: spawnedEntry.id, ac_override: 22 });
  assert.equal(spawnedEntry.ac_override, 22);
  assert.equal(spawnedEntry.ac, 22);
  assert.equal(spawnedCombatant.ac_override, 22);
  assert.equal(spawnedCombatant.ac, 22);

  h.sockDm.handlers.editMarker({ id: spawnedEntry.id, ac_override: '' });
  assert.equal(spawnedEntry.ac_override, null);
  assert.equal(spawnedEntry.ac, 19);
  assert.equal(spawnedCombatant.ac_override, null);
  assert.equal(spawnedCombatant.ac, 19);

  // Export check omits null ac_override and preserves uses_death_saves
  const exported = JSON.parse(exportEntityToBundleJson('npc', savedVeyra));
  assert.equal('ac_override' in exported.npcs[0], false);
  assert.equal(exported.npcs[0].uses_death_saves, true);

  // Also test normalizeBg3NpcRecord direct resilience against DB row with ac_override: 0
  const dbZeroNpc = normalizeBg3NpcRecord({
    name: 'Test Zero AC NPC',
    ac_override: 0,
    uses_death_saves: true,
    inventory: savedVeyra.inventory,
    equipment: savedVeyra.equipment
  }, h.state.bg3Items);
  assert.equal(dbZeroNpc.ac_override, null);
  assert.equal(dbZeroNpc.ac, 19);
  assert.equal(dbZeroNpc.uses_death_saves, true);
});
