const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {
  getDynamicSchemaMetadata,
  extractAndParseBundle,
  validateAndNormalizeBundle,
  buildAiSchemaPrompt,
  getSampleImportBundle,
  exportEntityToBundleJson
} = require('../lib/content-importer');

const {
  WEAPON_ACTIONS_REGISTRY,
  CANONICAL_DAMAGE_TYPES,
  DEFAULT_BG3_STARTER_ITEMS,
  normalizeBg3ItemRecord,
  isUuid
} = require('../lib/game-rules');
const { CONDITIONS_REGISTRY } = require('../lib/conditions');
const { REACTIONS_REGISTRY } = require('../lib/reactions');
const { COMPREHENSIVE_ATTACK_PRESETS } = require('../data/bg3-presets');

const { createServerState } = require('../server/state');
const { createPersistenceManager } = require('../server/persistence');
const { createCombatEngine } = require('../server/combat-engine');
const { createPresetsManager } = require('../server/presets');
const { registerApiRoutes } = require('../server/routes/api');

function createImporterHarness() {
  const state = createServerState();
  const emittedEvents = [];
  const dbOperations = [];
  const fakeIo = {
    emit: (ev, payload) => emittedEvents.push({ ev, payload }),
    to: () => ({ emit: () => {} })
  };

  const mockSupabase = {
    from: (tableName) => {
      dbOperations.push({ op: 'from', table: tableName });
      const makeBuilder = (action, payload) => {
        const exec = async () => {
          dbOperations.push({ op: action, table: tableName, payload });
          if (action === 'upsert') {
            return { data: Array.isArray(payload) ? payload[0] : payload, error: null };
          }
          return { data: [], error: null };
        };
        return {
          select: () => ({
            single: async () => {
              dbOperations.push({ op: `${action}.select.single`, table: tableName, payload });
              return { data: Array.isArray(payload) ? payload[0] : payload, error: null };
            },
            then: (res, rej) => exec().then(res, rej)
          }),
          eq: () => ({ select: () => ({ single: async () => ({ data: payload, error: null }) }) }),
          then: (res, rej) => exec().then(res, rej)
        };
      };
      return {
        upsert: (payload) => makeBuilder('upsert', payload),
        update: (payload) => makeBuilder('update', payload),
        insert: (payload) => makeBuilder('insert', payload),
        select: () => makeBuilder('select', null),
        delete: () => makeBuilder('delete', null)
      };
    }
  };

  const persistence = createPersistenceManager({ supabase: mockSupabase, state });
  const combatEngine = createCombatEngine({ io: fakeIo, supabase: mockSupabase, state, persistence });
  const presets = createPresetsManager({ supabase: mockSupabase, state });
  state.attackPresets = JSON.parse(JSON.stringify(presets.DEFAULT_ATTACK_PRESETS));
  state.bg3Items = DEFAULT_BG3_STARTER_ITEMS.map(it => normalizeBg3ItemRecord(it));
  state.tokenPresets = [];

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
    supabase: mockSupabase,
    state,
    combatEngine,
    persistence
  });

  const callPost = async (route, body = {}, headers = {}) => {
    let statusCode = 200;
    let jsonBody = null;
    const res = {
      status: (c) => { statusCode = c; return res; },
      json: (obj) => { jsonBody = obj; return res; }
    };
    await postHandlers[route]({ body, headers }, res);
    return { statusCode, body: jsonBody };
  };

  return { state, emittedEvents, dbOperations, callPost };
}

test('Tolerant JSON extraction: AI prose, markdown fences, trailing commas, smart routing & line/col syntax error', () => {
  const aiText = [
    'İşte istediğin içerikler! Aşağıda bulabilirsin:',
    '',
    '```json',
    '{',
    '  "items": [',
    '    { "name": "Buzul Hançeri", "item_type": "weapon", "rarity": "uncommon", "weapon_data": { "damageDice": "1d4", "damageType": "piercing", }, },',
    '  ],',
    '  "spells": [',
    '    { "name": "Ay Işığı Oku", "actionCost": "bonus_action", "damageDice": "2d6", "damageType": "radiant", "baseSpellLevel": 1 },',
    '  ],',
    '  "monsters": [',
    '    { "name": "Ay Muhafızı", "max_hp": 42, "ac": 15, "equipByName": { "mainHand": "Buzul Hançeri" }, "presetNames": ["Ay Işığı Oku"] }',
    '  ]',
    '}',
    '```',
    '',
    'Keyifli oyunlar!'
  ].join('\n');

  const parsed = extractAndParseBundle(aiText);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.bundle.items.length, 1);
  assert.equal(parsed.bundle.presets.length, 1);
  assert.equal(parsed.bundle.npcs.length, 1);

  // Array mixed objects auto-routing
  const arrParsed = extractAndParseBundle(JSON.stringify([
    { name: 'Kalkanım', item_type: 'shield', armor_data: { baseAC: 2 } },
    { name: 'Şifa Eli', actionCost: 'action', actionNature: 'heal', healDice: '2d8+3', baseSpellLevel: 1 },
    { name: 'Zombi', max_hp: 22, stats: { str: 13 } }
  ]));
  assert.equal(arrParsed.ok, true);
  assert.equal(arrParsed.bundle.items.length, 1);
  assert.equal(arrParsed.bundle.presets.length, 1);
  assert.equal(arrParsed.bundle.npcs.length, 1);

  // Broken JSON produces informative Turkish line/column error
  const broken = extractAndParseBundle('{\n  "items": [\n    { "name": "Bozuk" "rarity": "rare" }\n  ]\n}');
  assert.equal(broken.ok, false);
  assert.match(broken.error, /JSON sözdizimi hatası/i);
  assert.match(broken.error, /Satır \d+/i);
});

test('BG3 validation enforces blocking errors, strips unknown registry keys with warnings, and preserves 0 boundaries', () => {
  const bundle = {
    items: [
      {
        name: 'Sıfır Büyülü Hafif Zırh',
        item_type: 'armor',
        weight: 0,
        value_gp: 0,
        armor_data: { armorType: 'light', baseAC: 0, enchantBonus: 0 },
        stat_bonuses: { acBonus: 0, resistances: ['fire', 'plazma_uydurma'] }
      },
      {
        name: 'Kırık Kılıç',
        item_type: 'weapon',
        weapon_data: { damageDice: '2d7', damageType: 'slashing', properties: ['finesse', 'laser_beam'], weaponActions: ['lacerate', 'mega_spin'] }
      },
      {
        name: 'Uzay Gemisi',
        item_type: 'spaceship'
      }
    ],
    presets: [
      {
        name: 'Kıvılcım Dokunuşu (Cantrip)',
        actionCost: 'action',
        baseSpellLevel: 0,
        extraDamage: 0,
        pushCells: 0,
        damageDice: '1d10',
        damageType: 'fire',
        appliedConditions: ['burning', 'moon_curse_fake']
      },
      {
        name: '',
        baseSpellLevel: 12,
        damageDice: 'invalid_dice'
      }
    ],
    npcs: [
      {
        name: 'Yorgun Golem',
        max_hp: 55,
        ac: 14,
        max_actions: 0,
        max_bonus_actions: 0,
        max_reactions: 0,
        ac_bonus: 0,
        initiative_bonus: 0,
        short_rests_remaining: 0,
        max_short_rests: 0,
        temp_hp: 0,
        resistances: ['cold', 'kriptonit'],
        reaction_preferences: { shield: 'ask', counterspell: 'bogus_mode' }
      },
      {
        name: 'Ölü Başlangıç',
        max_hp: 0,
        str: 99
      }
    ]
  };

  const res = validateAndNormalizeBundle(bundle);
  assert.equal(res.ok, false);

  // Item 0: valid, 0 values preserved, unknown resistance stripped with warning
  const arm = res.items[0];
  assert.equal(arm.errors.length, 0);
  assert.equal(arm.normalized.weight, 0);
  assert.equal(arm.normalized.value_gp, 0);
  assert.equal(arm.normalized.armor_data.baseAC, 0);
  assert.equal(arm.normalized.armor_data.enchantBonus, 0);
  assert.equal(arm.normalized.stat_bonuses.acBonus ?? 0, 0);
  assert.deepEqual(arm.normalized.stat_bonuses.resistances, ['fire']);
  assert.ok(arm.warnings.some(w => w.includes('plazma_uydurma')));

  // Item 1 & 2: blocking errors
  assert.ok(res.items[1].errors.some(e => e.includes('2d7')));
  assert.ok(res.items[1].warnings.some(w => w.includes('laser_beam')));
  assert.ok(res.items[1].warnings.some(w => w.includes('mega_spin')));
  assert.ok(res.items[2].errors.some(e => e.includes('spaceship')));

  // Preset 0: 0 boundary & condition filtering
  const cantrip = res.presets[0];
  assert.equal(cantrip.errors.length, 0);
  assert.equal(cantrip.normalized.baseSpellLevel, 0);
  assert.equal(cantrip.normalized.spellLevel, 0);
  assert.equal(cantrip.normalized.consumesSpellSlot, false);
  assert.equal(cantrip.normalized.extraDamage, 0);
  assert.equal(cantrip.normalized.pushCells, 0);
  assert.deepEqual(cantrip.normalized.appliedConditions.map(c => c.key), ['burning']);
  assert.ok(cantrip.warnings.some(w => w.includes('moon_curse_fake')));

  // Preset 1: blocking errors
  assert.ok(res.presets[1].errors.length >= 3);

  // NPC 0: 0 boundaries & defaults + warning checks
  const golem = res.npcs[0];
  assert.equal(golem.errors.length, 0);
  assert.equal(golem.normalized.max_actions, 0);
  assert.equal(golem.normalized.max_bonus_actions, 0);
  assert.equal(golem.normalized.max_reactions, 0);
  assert.equal(golem.normalized.ac_bonus, 0);
  assert.equal(golem.normalized.initiative_bonus, 0);
  assert.equal(golem.normalized.short_rests_remaining, 0);
  assert.equal(golem.normalized.max_short_rests, 0);
  assert.equal(golem.normalized.temp_hp, 0);
  assert.equal(golem.normalized.vision_range, 6);
  assert.deepEqual(golem.normalized.resistances, ['cold']);
  assert.equal(golem.normalized.reaction_preferences.shield, 'ask');
  assert.equal(golem.normalized.reaction_preferences.counterspell, 'auto');
  assert.ok(golem.warnings.some(w => w.includes('kriptonit')));

  // NPC 1: max_hp <= 0 & str > 30 errors
  assert.ok(res.npcs[1].errors.length >= 2);
});

test('Dynamic AI Schema Prompt reads live registries & Export round-trips NPC equipment/presets', () => {
  const meta = getDynamicSchemaMetadata();
  for (const key of Object.keys(WEAPON_ACTIONS_REGISTRY)) {
    assert.ok(meta.weaponActions.includes(key));
  }
  for (const key of Object.keys(CONDITIONS_REGISTRY)) {
    assert.ok(meta.conditions.includes(key));
  }
  for (const key of Object.keys(REACTIONS_REGISTRY)) {
    assert.ok(meta.reactions.includes(key));
  }
  for (const dt of CANONICAL_DAMAGE_TYPES) {
    assert.ok(meta.damageTypes.includes(dt));
  }

  for (const tpl of ['full_bundle', 'items_only', 'presets_only', 'npcs_only']) {
    const prompt = buildAiSchemaPrompt(tpl);
    assert.ok(prompt.includes('İsteğim: [Buraya istediğin NPC, silah veya büyüyü yaz]'));
    assert.ok(prompt.includes('hellish_rebuke'));
    assert.ok(prompt.includes('gaping_wounds'));
    assert.ok(prompt.includes('hamstring_shot'));
  }

  const sample = getSampleImportBundle('full_bundle');
  const validSample = validateAndNormalizeBundle(sample);
  assert.equal(validSample.ok, true);

  // Round-trip export
  const itemA = normalizeBg3ItemRecord({ id: 'uuid-item-1', name: 'Ejderha Dişi', item_type: 'weapon', weapon_data: { damageDice: '1d8' } });
  const exportedJson = exportEntityToBundleJson(
    'npc',
    {
      name: 'Boss',
      max_hp: 90,
      inventory: [{ invId: 'inv_1', itemId: 'uuid-item-1', quantity: 1, equippedSlot: 'mainHand', item: itemA }],
      equipment: { mainHand: 'inv_1' },
      assignedAttacks: ['bg3_fireball']
    },
    { itemsCatalog: [itemA], presetsCatalog: COMPREHENSIVE_ATTACK_PRESETS }
  );
  const parsedBack = JSON.parse(exportedJson);
  assert.equal(parsedBack.npcs[0].equipByName.mainHand, 'Ejderha Dişi');
  assert.match(parsedBack.npcs[0].presetNames[0], /Fireball/i);
});

test('POST /api/dm/import-bundle: DM authorization, dryRun isolation, Name->UUID linking, conflict policies & legacy table protection', async () => {
  const h = createImporterHarness();
  const { state, emittedEvents, dbOperations, callPost } = h;

  state.dmSocketId = 'dm_sock';
  state.players['dm_sock'] = { id: 'dm_sock', role: 'dm', name: 'DM' };
  state.players['pl_sock'] = { id: 'pl_sock', role: 'player', name: 'Player' };

  const bundleText = JSON.stringify({
    items: [
      {
        name: 'Alev Kılıcı +1',
        item_type: 'weapon',
        rarity: 'rare',
        weapon_data: { category: 'melee', weaponSubtype: 'longsword', damageDice: '1d8', versatileDice: '1d10', damageType: 'slashing', enchantBonus: 1, properties: ['versatile'], weaponActions: ['lacerate', 'pommel_strike'], extraDamage: [{ dice: '1d6', type: 'fire' }] }
      },
      {
        name: 'Runik Plaka Zırh',
        item_type: 'armor',
        rarity: 'rare',
        armor_data: { armorType: 'heavy', baseAC: 17, enchantBonus: 1, maxDexBonus: 0, minStrength: 15 }
      }
    ],
    presets: [
      {
        name: 'Kül Dalgaları',
        actionCost: 'action',
        attackType: 'spell',
        actionNature: 'damage',
        stat: 'CHA',
        saveStat: 'DEX',
        baseSpellLevel: 2,
        consumesSpellSlot: true,
        damageDice: '4d6',
        damageType: 'fire',
        requiresConcentration: true,
        appliedConditions: [{ key: 'burning', duration: 2 }],
        targetType: 'aoe',
        aoeShape: 'cone',
        aoeRadius: 3
      }
    ],
    npcs: [
      {
        name: 'Kül Lordu Malakor',
        level: 6,
        max_hp: 95,
        stats: { str: 18, dex: 14, con: 16, int: 10, wis: 12, cha: 16 },
        equipByName: {
          mainHand: 'Alev Kılıcı +1',
          armor: 'Runik Plaka Zırh',
          offHand: 'Tahta Kalkan (Wooden Shield)'
        },
        inventoryByName: ['Alev Kılıcı +1'],
        presetNames: ['Kül Dalgaları', 'Fireball']
      }
    ]
  });

  // 1. DM Auth Enforcement
  assert.equal((await callPost('/api/dm/import-bundle', { bundle: bundleText, role: 'player', socketId: 'pl_sock' })).statusCode, 403);
  assert.equal((await callPost('/api/dm/import-bundle', { bundle: bundleText, role: 'dm', socketId: 'pl_sock' })).statusCode, 403);
  assert.equal((await callPost('/api/dm/import-bundle', { bundle: bundleText, isDm: false })).statusCode, 403);
  assert.equal((await callPost('/api/dm/import-bundle', { bundle: bundleText })).statusCode, 403);

  // 2. dryRun: true -> No state/DB mutation, accurate status & reference resolution report
  const initialItemCount = state.bg3Items.length;
  const initialPresetCount = state.attackPresets.length;
  const dryRes = await callPost('/api/dm/import-bundle', {
    bundle: bundleText,
    conflictPolicy: 'reuse',
    dryRun: true,
    socketId: 'dm_sock',
    role: 'dm'
  });
  assert.equal(dryRes.statusCode, 200);
  assert.equal(dryRes.body.dryRun, true);
  assert.equal(dryRes.body.canImport, true);
  assert.equal(dryRes.body.summary.itemCount, 2);
  assert.equal(dryRes.body.summary.presetCount, 1);
  assert.equal(dryRes.body.summary.npcCount, 1);
  assert.equal(dryRes.body.items[0].status, 'new');
  assert.equal(state.bg3Items.length, initialItemCount);
  assert.equal(state.attackPresets.length, initialPresetCount);
  assert.equal(state.tokenPresets.length, 0);
  assert.equal(dbOperations.filter(op => op.op.startsWith('upsert')).length, 0);

  const npcRefs = dryRes.body.npcs[0].references;
  assert.equal(npcRefs.equipment.find(r => r.slot === 'mainHand')?.source, 'bundle');
  assert.equal(npcRefs.equipment.find(r => r.slot === 'offHand')?.source, 'existing');
  assert.equal(npcRefs.presets.find(r => r.name === 'Kül Dalgaları')?.source, 'bundle');
  assert.equal(npcRefs.presets.find(r => r.name === 'Fireball')?.source, 'existing');

  // 3. dryRun: false -> Sequential Save + Real UUID Linking + Effective AC + Socket Broadcasts
  const commitRes = await callPost('/api/dm/import-bundle', {
    bundle: bundleText,
    conflictPolicy: 'reuse',
    dryRun: false,
    socketId: 'dm_sock',
    role: 'dm'
  });
  assert.equal(commitRes.statusCode, 200);
  assert.equal(commitRes.body.success, true);
  assert.equal(commitRes.body.dryRun, false);
  assert.equal(state.bg3Items.length, initialItemCount + 2);
  assert.equal(state.attackPresets.length, initialPresetCount + 1);
  assert.equal(state.tokenPresets.length, 1);

  const savedSword = state.bg3Items.find(x => x.name === 'Alev Kılıcı +1');
  const savedArmor = state.bg3Items.find(x => x.name === 'Runik Plaka Zırh');
  const savedSpell = state.attackPresets.find(x => x.name === 'Kül Dalgaları');
  const savedNpc = state.tokenPresets.find(x => x.name === 'Kül Lordu Malakor');
  assert.ok(savedSword && isUuid(savedSword.dbId));
  assert.ok(savedArmor && isUuid(savedArmor.dbId));
  assert.ok(savedSpell && savedSpell.requiresConcentration === true);
  assert.ok(savedNpc);

  // Equipment UUID links match NPC inventory & calculateEffectiveStats AC = 17 + 1 (enchant) + 2 (shield) = 20
  const mainHandInv = savedNpc.inventory.find(e => e.invId === savedNpc.equipment.mainHand);
  const armorInv = savedNpc.inventory.find(e => e.invId === savedNpc.equipment.armor);
  const offHandInv = savedNpc.inventory.find(e => e.invId === savedNpc.equipment.offHand);
  assert.equal(mainHandInv?.itemId, savedSword.id);
  assert.equal(armorInv?.itemId, savedArmor.id);
  assert.ok(offHandInv);
  assert.equal(savedNpc.ac, 20);
  assert.ok(savedNpc.assignedAttacks.includes(savedSpell.id));
  assert.ok(savedNpc.assignedAttacks.includes('bg3_fireball'));

  // Socket events broadcasted
  assert.ok(emittedEvents.some(e => e.ev === 'bg3ItemsUpdated'));
  assert.ok(emittedEvents.some(e => e.ev === 'attackPresetsUpdated'));
  assert.ok(emittedEvents.some(e => e.ev === 'tokenPresetsUpdated'));

  // 4. Conflict policies: 'reuse', 'overwrite', 'duplicate' + selectedKeys
  const overwriteRes = await callPost('/api/dm/import-bundle', {
    bundle: { items: [{ name: 'Alev Kılıcı +1', item_type: 'weapon', rarity: 'legendary', weapon_data: { damageDice: '1d10', enchantBonus: 2 } }] },
    conflictPolicy: 'overwrite',
    dryRun: false,
    socketId: 'dm_sock'
  });
  assert.equal(overwriteRes.statusCode, 200);
  assert.equal(state.bg3Items.filter(x => x.name === 'Alev Kılıcı +1').length, 1);
  assert.equal(state.bg3Items.find(x => x.name === 'Alev Kılıcı +1').rarity, 'legendary');

  const dupRes = await callPost('/api/dm/import-bundle', {
    bundle: { items: [{ name: 'Alev Kılıcı +1', item_type: 'weapon', rarity: 'common', weapon_data: { damageDice: '1d6' } }] },
    conflictPolicy: 'duplicate',
    dryRun: false,
    socketId: 'dm_sock'
  });
  assert.equal(dupRes.statusCode, 200);
  assert.equal(state.bg3Items.filter(x => x.name === 'Alev Kılıcı +1').length, 2);

  // selectedKeys skips unchecked items
  const partialRes = await callPost('/api/dm/import-bundle', {
    bundle: {
      items: [
        { name: 'Seçili Yüzük', item_type: 'accessory', rarity: 'uncommon' },
        { name: 'Atlanan Yüzük', item_type: 'accessory', rarity: 'uncommon' }
      ]
    },
    selectedKeys: { items: ['item_0'], presets: [], npcs: [] },
    dryRun: false,
    socketId: 'dm_sock'
  });
  assert.equal(partialRes.statusCode, 200);
  assert.ok(state.bg3Items.some(x => x.name === 'Seçili Yüzük'));
  assert.equal(state.bg3Items.some(x => x.name === 'Atlanan Yüzük'), false);

  // 5. Legacy Supabase Table Protection Guard & Wiki Spells Preserved
  const touchedTables = Array.from(new Set(dbOperations.map(o => o.table)));
  assert.equal(touchedTables.includes('characters'), false);
  assert.equal(touchedTables.includes('token_presets'), false);
  assert.ok(touchedTables.includes('bg3_items'));
  assert.ok(touchedTables.includes('attack_presets'));
  assert.ok(touchedTables.includes('bg3_npcs'));

  const importerSrc = fs.readFileSync(path.join(__dirname, '..', 'server', 'importer.js'), 'utf8');
  assert.equal(/from\s*\(\s*['"](?:public\.)?(?:characters|token_presets)['"]\s*\)/i.test(importerSrc), false);
  assert.ok(COMPREHENSIVE_ATTACK_PRESETS.length >= 210);
});
