const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {
  DEFAULT_BG3_STARTER_ITEMS,
  normalizeBg3ItemRecord,
  createEmptyBg3Equipment,
  addBg3ItemToInventory,
  equipBg3Item,
  unequipBg3Slot,
  collectEntityOwnedItemIds,
  filterBg3ItemsForPlayer,
  validatePlayerInventoryMutation
} = require('../lib/game-rules');
const {
  validateAndNormalizeBundle,
  buildAiSchemaPrompt
} = require('../lib/content-importer');
const { createServerState } = require('../server/state');
const { createPersistenceManager } = require('../server/persistence');
const { createCombatEngine } = require('../server/combat-engine');
const { registerApiRoutes } = require('../server/routes/api');
const { registerSocketHandlers } = require('../server/socket-handlers');
const { createPresetsManager } = require('../server/presets');

const ROOT_DIR = path.join(__dirname, '..');

function createHarness() {
  const state = createServerState();
  state.bg3Items = DEFAULT_BG3_STARTER_ITEMS.map(it => normalizeBg3ItemRecord(it));

  const secretSword = normalizeBg3ItemRecord({
    id: '00000000-0000-4000-8000-000000000777',
    slug: 'kizil_yemin_kilici',
    name: 'Kızıl Yemin Kılıcı',
    item_type: 'weapon',
    rarity: 'very_rare',
    description: 'Patron ganimeti gizli efsanevi kılıç.',
    weapon_data: {
      category: 'melee',
      weaponGroup: 'martial',
      weaponSubtype: 'longsword',
      damageDice: '1d8',
      versatileDice: '1d10',
      damageType: 'slashing',
      enchantBonus: 2,
      extraDamage: [{ dice: '1d6', type: 'necrotic' }],
      properties: ['versatile']
    },
    is_system_default: false
  });
  state.bg3Items.push(secretSword);

  const secretArmor = normalizeBg3ItemRecord({
    id: '00000000-0000-4000-8000-000000000888',
    slug: 'golge_plaka_zirh',
    name: 'Gölge Plaka Zırh',
    item_type: 'armor',
    rarity: 'rare',
    description: 'Sadece DM tarafından görülebilen gizli patron zırhı.',
    armor_data: { armorType: 'heavy', baseAC: 18, maxDexBonus: 0, enchantBonus: 1 },
    is_system_default: false,
    is_player_visible: false
  });
  state.bg3Items.push(secretArmor);

  const touchedTables = [];
  const charDbRows = {
    char_x: {
      id: 'char_x',
      user_id: 'user_x',
      name: 'Laezel',
      class_name: 'Fighter',
      level: 5,
      max_hp: 44,
      hp_current: 44,
      hp_max: 44,
      ac: 10,
      stats: { str: 16, dex: 12, con: 14, int: 10, wis: 10, cha: 10 },
      inventory: [],
      equipment: createEmptyBg3Equipment()
    },
    char_y: {
      id: 'char_y',
      user_id: 'user_y',
      name: 'Gale',
      class_name: 'Wizard',
      level: 5,
      max_hp: 30,
      hp_current: 30,
      hp_max: 30,
      ac: 11,
      stats: { str: 8, dex: 12, con: 14, int: 17, wis: 12, cha: 10 },
      inventory: [],
      equipment: createEmptyBg3Equipment()
    }
  };

  const mockSupabase = {
    from: (tableName) => {
      touchedTables.push(tableName);
      const makeUpdateBuilder = (updates) => ({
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
      });
      return {
        select: () => ({
          eq: (col, val) => ({
            single: async () => ({ data: tableName === 'bg3_characters' && col === 'id' ? (charDbRows[val] || null) : null, error: null }),
            order: async () => ({ data: [], error: null }),
            then: (res, rej) => Promise.resolve({
              data: tableName === 'bg3_characters' && col === 'user_id'
                ? Object.values(charDbRows).filter(c => c.user_id === val)
                : [],
              error: null
            }).then(res, rej)
          }),
          order: async () => ({ data: [], error: null })
        }),
        upsert: (payload) => ({
          select: () => ({
            single: async () => ({ data: Array.isArray(payload) ? payload[0] : payload, error: null })
          }),
          then: (res, rej) => Promise.resolve({ data: payload, error: null }).then(res, rej)
        }),
        update: makeUpdateBuilder
      };
    }
  };

  const connectedMap = new Map();
  const globalEmits = [];
  const socketLogs = new Map();
  let connListener = null;

  const makeMockSocket = (id) => {
    const handlers = {};
    const emits = [];
    socketLogs.set(id, emits);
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

  const getHandlers = {};
  const postHandlers = {};
  const putHandlers = {};
  const deleteHandlers = {};
  const app = {
    use: () => {},
    get: (p, h) => { getHandlers[p] = h; },
    post: (p, h) => { postHandlers[p] = h; },
    put: (p, h) => { putHandlers[p] = h; },
    delete: (p, h) => { deleteHandlers[p] = h; }
  };

  const persistence = createPersistenceManager({ supabase: mockSupabase, state });
  const combatEngine = createCombatEngine({ io, supabase: mockSupabase, state, persistence });
  const presets = createPresetsManager({ supabase: mockSupabase, state });

  registerSocketHandlers({ io, supabase: mockSupabase, state, combatEngine, persistence, presets });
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

  const makeRes = () => ({
    statusCode: 200,
    body: null,
    status(c) { this.statusCode = c; return this; },
    json(b) { this.body = b; return this; }
  });

  return {
    state,
    secretSword,
    secretArmor,
    touchedTables,
    charDbRows,
    makeRes,
    getHandlers,
    postHandlers,
    putHandlers,
    deleteHandlers,
    globalEmits,
    socketLogs,
    connectSocket: (id) => {
      const sock = makeMockSocket(id);
      if (connListener) connListener(sock);
      return sock;
    }
  };
}

test('normalizeBg3ItemRecord and AI Content Importer default custom/imported items to hidden (is_player_visible: false)', () => {
  const starter = normalizeBg3ItemRecord({
    name: 'Longsword',
    item_type: 'weapon',
    is_system_default: true
  });
  assert.equal(starter.is_player_visible, true);

  const customItem = normalizeBg3ItemRecord({
    name: 'Patron Baltası',
    item_type: 'weapon',
    is_system_default: false
  });
  assert.equal(customItem.is_player_visible, false);

  const validation = validateAndNormalizeBundle({
    items: [
      {
        name: 'Karanlık Kalp Kılıcı',
        item_type: 'weapon',
        rarity: 'very_rare',
        weapon_data: { category: 'melee', damageDice: '2d6', damageType: 'slashing' }
      },
      {
        name: 'Açık Gezgin Pelerini',
        item_type: 'accessory',
        slot_hint: 'cloak',
        rarity: 'common',
        is_player_visible: true
      }
    ]
  });

  assert.equal(validation.ok, true);
  assert.equal(validation.items[0].normalized.is_player_visible, false);
  assert.equal(validation.items[1].normalized.is_player_visible, true);

  const prompt = buildAiSchemaPrompt('items_only');
  assert.match(prompt, /is_player_visible/);
});

test('Server anti-spoiler isolation: players never receive hidden items over HTTP or Socket.IO unless DM grants to that specific player', async () => {
  const h = createHarness();

  const sockDm = h.connectSocket('sock_dm');
  const sockX = h.connectSocket('sock_x');
  const sockY = h.connectSocket('sock_y');

  // On initial raw connection (before playerJoin), hidden items must NOT leak
  for (const sock of [sockDm, sockX, sockY]) {
    const initialList = sock.emits.filter(e => e.ev === 'bg3ItemsUpdated').pop()?.payload || [];
    assert.equal(initialList.some(it => it.id === h.secretSword.id), false);
    assert.equal(initialList.some(it => it.id === h.secretArmor.id), false);
  }

  sockDm.handlers.playerJoin({ role: 'dm', profile: { id: 'dm', username: 'DM' } });
  sockX.handlers.playerJoin({ role: 'player', profile: { id: 'user_x', username: 'PX' }, character: h.charDbRows.char_x });
  sockY.handlers.playerJoin({ role: 'player', profile: { id: 'user_y', username: 'PY' }, character: h.charDbRows.char_y });

  // DM receives all items including secretSword & secretArmor
  const dmSockItems = sockDm.emits.filter(e => e.ev === 'bg3ItemsUpdated').pop()?.payload || [];
  assert.equal(dmSockItems.some(it => it.id === h.secretSword.id), true);
  assert.equal(dmSockItems.some(it => it.id === h.secretArmor.id), true);

  // Player X & Player Y do NOT receive hidden items over socket or HTTP
  const xSockItems0 = sockX.emits.filter(e => e.ev === 'bg3ItemsUpdated').pop()?.payload || [];
  const ySockItems0 = sockY.emits.filter(e => e.ev === 'bg3ItemsUpdated').pop()?.payload || [];
  assert.equal(xSockItems0.some(it => it.id === h.secretSword.id), false);
  assert.equal(ySockItems0.some(it => it.id === h.secretSword.id), false);

  let res = h.makeRes();
  await h.getHandlers['/api/items']({ params: {}, query: { socketId: 'sock_x', characterId: 'char_x' }, headers: { 'x-dnd-role': 'player' } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.some(it => it.id === h.secretSword.id), false);
  assert.equal(res.body.some(it => it.id === h.secretArmor.id), false);

  res = h.makeRes();
  await h.getHandlers['/api/items']({ params: {}, query: {}, headers: { 'x-dnd-role': 'dm' } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.some(it => it.id === h.secretSword.id), true);

  // Non-DM grant attempt rejected with 403
  res = h.makeRes();
  await h.postHandlers['/api/dm/grant-item']({
    body: { characterId: 'char_x', itemId: h.secretSword.id, role: 'player', socketId: 'sock_x' },
    headers: { 'x-dnd-role': 'player' }
  }, res);
  assert.equal(res.statusCode, 403);

  // DM grants secretSword ONLY to Player X (autoEquip: true)
  sockX.emits.length = 0;
  sockY.emits.length = 0;
  res = h.makeRes();
  await h.postHandlers['/api/dm/grant-item']({
    body: { characterId: 'char_x', itemId: h.secretSword.id, quantity: 1, autoEquip: true, role: 'dm', socketId: 'sock_dm' },
    headers: { 'x-dnd-role': 'dm' }
  }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.autoEquippedSlot, 'mainHand');

  // Player X now receives secretSword in socket bg3ItemsUpdated, GET /api/items, and itemGrantedNotification
  const xNotif = sockX.emits.find(e => e.ev === 'itemGrantedNotification');
  assert.ok(xNotif && xNotif.payload.item.name === 'Kızıl Yemin Kılıcı');
  const xSockItems1 = sockX.emits.filter(e => e.ev === 'bg3ItemsUpdated').pop()?.payload || [];
  assert.equal(xSockItems1.some(it => it.id === h.secretSword.id), true);
  assert.equal(xSockItems1.some(it => it.id === h.secretArmor.id), false);

  res = h.makeRes();
  await h.getHandlers['/api/items']({ params: {}, query: { socketId: 'sock_x', characterId: 'char_x' }, headers: { 'x-dnd-role': 'player' } }, res);
  assert.equal(res.body.some(it => it.id === h.secretSword.id), true);
  assert.equal(res.body.some(it => it.id === h.secretArmor.id), false);

  // Player Y MUST STILL NOT see secretSword anywhere (no notification, no bg3ItemsUpdated leak, no GET /api/items leak)
  assert.equal(sockY.emits.some(e => e.ev === 'itemGrantedNotification'), false);
  const yAllPayloadsJson = JSON.stringify(sockY.emits);
  assert.equal(yAllPayloadsJson.includes('Kızıl Yemin Kılıcı'), false);

  res = h.makeRes();
  await h.getHandlers['/api/items']({ params: {}, query: { socketId: 'sock_y', characterId: 'char_y' }, headers: { 'x-dnd-role': 'player' } }, res);
  assert.equal(res.body.some(it => it.id === h.secretSword.id), false);
});

test('Anti-cheat inventory guard blocks player secret/disallowed item injection with 403 while allowing equip/unequip of granted items', async () => {
  const h = createHarness();
  const sockDm = h.connectSocket('sock_dm');
  const sockX = h.connectSocket('sock_x');
  const sockY = h.connectSocket('sock_y');
  sockDm.handlers.playerJoin({ role: 'dm', profile: { id: 'dm', username: 'DM' } });
  sockX.handlers.playerJoin({ role: 'player', profile: { id: 'user_x', username: 'PX' }, character: h.charDbRows.char_x });
  sockY.handlers.playerJoin({ role: 'player', profile: { id: 'user_y', username: 'PY' }, character: h.charDbRows.char_y });

  // Player Y tries to inject secretSword via PUT /api/characters/:charId -> 403
  let res = h.makeRes();
  await h.putHandlers['/api/characters/:charId']({
    params: { charId: 'char_y' },
    headers: { 'x-dnd-role': 'player', 'x-socket-id': 'sock_y' },
    body: {
      inventory: addBg3ItemToInventory({ inventory: [], item: h.secretSword, quantity: 1 })
    }
  }, res);
  assert.equal(res.statusCode, 403);
  assert.equal(res.body.success, false);

  // Player Y tries to spoof client-side item object claiming is_player_visible: true -> STILL 403!
  res = h.makeRes();
  await h.putHandlers['/api/characters/:charId']({
    params: { charId: 'char_y' },
    headers: { 'x-dnd-role': 'player', 'x-socket-id': 'sock_y' },
    body: {
      inventory: [{
        invId: 'inv_spoof',
        itemId: h.secretArmor.id,
        quantity: 1,
        equippedSlot: null,
        item: { ...h.secretArmor, is_player_visible: true }
      }]
    }
  }, res);
  assert.equal(res.statusCode, 403);

  // DM grants secretSword to Player X, then Player X unequips/re-equips via PUT /api/characters/:charId -> 200 OK
  res = h.makeRes();
  await h.postHandlers['/api/dm/grant-item']({
    body: { characterId: 'char_x', itemId: h.secretSword.id, autoEquip: true, role: 'dm', socketId: 'sock_dm' },
    headers: { 'x-dnd-role': 'dm' }
  }, res);
  assert.equal(res.statusCode, 200);

  const grantedChar = h.state.players.sock_x.character;
  const unequipped = unequipBg3Slot({
    inventory: grantedChar.inventory,
    equipment: grantedChar.equipment,
    slot: 'mainHand'
  });
  sockY.emits.length = 0;

  res = h.makeRes();
  await h.putHandlers['/api/characters/:charId']({
    params: { charId: 'char_x' },
    headers: { 'x-dnd-role': 'player', 'x-socket-id': 'sock_x' },
    body: { inventory: unequipped.inventory, equipment: unequipped.equipment }
  }, res);
  assert.equal(res.statusCode, 200);
  // Peer Player Y characterUpdated packet must not leak hidden item metadata
  assert.equal(JSON.stringify(sockY.emits).includes('Kızıl Yemin Kılıcı'), false);

  // Player X re-equips existing secret item
  const reEquipped = equipBg3Item({
    inventory: unequipped.inventory,
    equipment: unequipped.equipment,
    invId: unequipped.inventory[0].invId,
    targetSlot: 'mainHand',
    itemsCatalog: h.state.bg3Items
  });
  res = h.makeRes();
  await h.putHandlers['/api/characters/:charId']({
    params: { charId: 'char_x' },
    headers: { 'x-dnd-role': 'player', 'x-socket-id': 'sock_x' },
    body: { inventory: reEquipped.inventory, equipment: reEquipped.equipment }
  }, res);
  assert.equal(res.statusCode, 200);

  // DM turns off allowPlayerStarterCatalog -> Player Y cannot even self-add starter Longsword (403)
  res = h.makeRes();
  await h.postHandlers['/api/dm/item-catalog-settings']({
    body: { allowPlayerStarterCatalog: false, role: 'dm', socketId: 'sock_dm' },
    headers: { 'x-dnd-role': 'dm' }
  }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(h.state.allowPlayerStarterCatalog, false);

  const starterSword = h.state.bg3Items.find(it => it.slug === 'bg3_item_longsword');
  res = h.makeRes();
  await h.putHandlers['/api/characters/:charId']({
    params: { charId: 'char_y' },
    headers: { 'x-dnd-role': 'player', 'x-socket-id': 'sock_y' },
    body: { inventory: addBg3ItemToInventory({ inventory: [], item: starterSword, quantity: 1 }) }
  }, res);
  assert.equal(res.statusCode, 403);
});

test('SQL migration and item visibility runtime never touch legacy tables public.characters or public.token_presets', async () => {
  const sqlPath = path.join(ROOT_DIR, 'scripts', 'supabase_bg3_item_visibility_migration.sql');
  const sql = fs.readFileSync(sqlPath, 'utf8');

  assert.match(sql, /ALTER TABLE public\.bg3_items/i);
  assert.match(sql, /ADD COLUMN IF NOT EXISTS is_player_visible BOOLEAN NOT NULL DEFAULT false/i);
  assert.match(sql, /UPDATE public\.bg3_items/i);

  const nonCommentSql = sql
    .split(/\r?\n/)
    .filter(line => !line.trim().startsWith('--'))
    .join('\n');
  assert.equal(/\b(public\.)?(characters|token_presets)\b/i.test(nonCommentSql), false);

  const h = createHarness();
  const sockDm = h.connectSocket('sock_dm');
  sockDm.handlers.playerJoin({ role: 'dm', profile: { id: 'dm', username: 'DM' } });
  const res = h.makeRes();
  await h.postHandlers['/api/dm/grant-item']({
    body: { characterId: 'char_x', itemId: h.secretSword.id, role: 'dm', socketId: 'sock_dm' },
    headers: { 'x-dnd-role': 'dm' }
  }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(h.touchedTables.includes('characters'), false);
  assert.equal(h.touchedTables.includes('token_presets'), false);
});
