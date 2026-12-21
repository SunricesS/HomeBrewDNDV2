const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {
  DEFAULT_BG3_STARTER_ITEMS,
  normalizeBg3ItemRecord,
  normalizeBg3NpcRecord,
  createEmptyBg3Equipment
} = require('../lib/game-rules');
const {
  validateAndNormalizeBundle,
  buildAiSchemaPrompt,
  exportEntityToBundleJson
} = require('../lib/content-importer');
const { normalizeSurfaceRecord } = require('../lib/surfaces');
const { normalizeConsumableData } = require('../lib/consumables');
const { normalizeItemEffects } = require('../lib/item-effects');
const { createServerState } = require('../server/state');
const { createCombatEngine } = require('../server/combat-engine');
const { registerApiRoutes } = require('../server/routes/api');
const { registerSocketHandlers } = require('../server/socket-handlers');
const { createPresetsManager, upsertAttackPresetSafe } = require('../server/presets');
const { createContentImporterService } = require('../server/importer');
const {
  sanitizeMarkerForRole,
  sanitizeCombatStateForRole,
  grantBg3ItemToCharacter
} = require('../server/item-visibility');

const ROOT_DIR = path.join(__dirname, '..');

function createFullHarness() {
  const state = createServerState();
  state.bg3Items = DEFAULT_BG3_STARTER_ITEMS.map(it => normalizeBg3ItemRecord(it));

  const publicSpell = {
    id: 'spell_firebolt',
    name: 'Fire Bolt',
    is_player_visible: true,
    attackType: 'spell',
    actionCost: 'action',
    stat: 'INT'
  };
  const secretBossSpell = {
    id: 'spell_boss_cataclysm',
    name: 'Kül Lordu Kıyameti',
    is_player_visible: false,
    attackType: 'spell',
    actionCost: 'action',
    stat: 'CHA',
    saveStat: 'DEX'
  };
  const secretRingSpell = {
    id: 'spell_shadow_blink',
    name: 'Gölge Sıçraması',
    is_player_visible: false,
    attackType: 'spell',
    actionCost: 'bonus_action',
    stat: 'WIS'
  };
  state.attackPresets = [publicSpell, secretBossSpell, secretRingSpell];

  const secretRingItem = normalizeBg3ItemRecord({
    id: '00000000-0000-4000-8000-000000009901',
    slug: 'golge_sicrama_yuzugu',
    name: 'Gölge Sıçrama Yüzüğü',
    item_type: 'accessory',
    rarity: 'rare',
    is_player_visible: false,
    item_effects: {
      grantedAbilities: [
        {
          name: 'Gölge Sıçraması',
          presetName: 'Gölge Sıçraması',
          actionCost: 'bonus_action',
          maxCharges: 1,
          restType: 'short_rest'
        }
      ]
    }
  });
  state.bg3Items.push(secretRingItem);

  const bossNpcTemplate = normalizeBg3NpcRecord({
    id: 'npc_tpl_malakor',
    name: 'Kül Lordu Malakor',
    max_hp: 150,
    ac: 19,
    dm_notes: 'Gizli faz 2: 50 HP altında patlar.',
    is_template: true
  });
  state.tokenPresets = [bossNpcTemplate];

  state.markers = {
    marker_boss_1: {
      id: 'marker_boss_1',
      name: 'Kül Lordu',
      x: 200,
      y: 200,
      hp: 150,
      maxHp: 150,
      ac: 19,
      dmNotes: 'Gizli DM notu: Güney kapısından takviye gelecek.',
      dm_notes: 'Gizli DM notu: Güney kapısından takviye gelecek.',
      effectiveAc: 19,
      effectiveConditionImmunities: ['frightened', 'poisoned'],
      effectiveStats: {
        effectiveBaseAC: 19,
        conditionImmunities: ['frightened', 'poisoned']
      }
    }
  };

  state.combatState = {
    active: true,
    round: 1,
    currentTurnIndex: 0,
    strictRules: true,
    combatants: [
      {
        id: 'marker_boss_1',
        name: 'Kül Lordu',
        isMarker: true,
        hpCurrent: 150,
        hpMax: 150,
        ac: 19,
        dmNotes: 'Boss gizli taktiği',
        dm_notes: 'Boss gizli taktiği',
        effectiveAc: 19,
        effectiveConditionImmunities: ['frightened'],
        effectiveStats: { effectiveBaseAC: 19, conditionImmunities: ['frightened'] }
      }
    ]
  };

  // Mock Socket.IO server with real per-socket emission tracking
  const socketsMap = new Map();
  let connectionHandler = null;
  const io = {
    sockets: { sockets: socketsMap },
    on: (ev, fn) => {
      if (ev === 'connection') connectionHandler = fn;
    },
    emit: (ev, payload) => {
      socketsMap.forEach(s => s._record(ev, payload));
    },
    to: (sid) => ({
      emit: (ev, payload) => {
        const s = socketsMap.get(sid);
        if (s) s._record(ev, payload);
      }
    })
  };

  function connectMockSocket(id) {
    const listeners = {};
    const emitted = [];
    const sock = {
      id,
      emitted,
      _record: (ev, payload) => emitted.push({ event: ev, payload }),
      emit: (ev, payload) => emitted.push({ event: ev, payload }),
      on: (ev, fn) => {
        listeners[ev] = fn;
      },
      broadcast: {
        emit: (ev, payload) => {
          socketsMap.forEach((other, oid) => {
            if (oid !== id) other._record(ev, payload);
          });
        }
      },
      trigger: async (ev, ...args) => {
        if (listeners[ev]) return listeners[ev](...args);
      },
      lastEmit: (ev) => {
        for (let i = emitted.length - 1; i >= 0; i--) {
          if (emitted[i].event === ev) return emitted[i].payload;
        }
        return undefined;
      },
      allEmits: (ev) => emitted.filter(e => e.event === ev).map(e => e.payload)
    };
    socketsMap.set(id, sock);
    if (connectionHandler) connectionHandler(sock);
    return sock;
  }

  // Mock Express app
  const routes = { GET: {}, POST: {}, PUT: {}, DELETE: {} };
  const app = {
    use: () => {},
    get: (p, fn) => { routes.GET[p] = fn; },
    post: (p, fn) => { routes.POST[p] = fn; },
    put: (p, fn) => { routes.PUT[p] = fn; },
    delete: (p, fn) => { routes.DELETE[p] = fn; }
  };
  const mockExpress = { json: () => (_req, _res, next) => next && next() };

  async function callApi(method, routePath, { body = {}, query = {}, headers = {}, params = {} } = {}) {
    const handler = routes[method]?.[routePath];
    assert.ok(handler, `Route not registered: ${method} ${routePath}`);
    let statusCode = 200;
    let jsonBody = null;
    const res = {
      status: (code) => {
        statusCode = code;
        return res;
      },
      json: (data) => {
        jsonBody = data;
        return res;
      }
    };
    await handler({ body, query, headers, params }, res);
    return { statusCode, body: jsonBody };
  }

  const touchedTables = [];
  const mockSupabase = {
    from: (tableName) => {
      touchedTables.push(tableName);
      return {
        select: () => ({
          eq: () => ({
            single: async () => ({ data: null, error: null }),
            then: (res) => Promise.resolve({ data: [], error: null }).then(res)
          }),
          order: () => ({
            limit: async () => ({ data: [], error: null }),
            then: (res) => Promise.resolve({ data: [], error: null }).then(res)
          })
        }),
        upsert: () => ({
          select: () => ({ single: async () => ({ data: null, error: null }) }),
          then: (res) => Promise.resolve({ data: null, error: null }).then(res)
        }),
        update: () => ({
          eq: () => ({
            select: () => ({ single: async () => ({ data: null, error: null }) }),
            then: (res) => Promise.resolve({ data: null, error: null }).then(res)
          })
        }),
        delete: () => ({
          eq: async () => ({ data: null, error: null })
        })
      };
    }
  };

  const presets = createPresetsManager({ supabase: mockSupabase, state });
  const combatEngine = createCombatEngine({ io, supabase: mockSupabase, state });
  registerSocketHandlers({ io, supabase: mockSupabase, state, combatEngine, persistence: {}, presets });
  registerApiRoutes({ app, express: mockExpress, axios: null, io, supabase: mockSupabase, state, combatEngine, persistence: {} });

  return {
    state,
    io,
    mockSupabase,
    touchedTables,
    connectMockSocket,
    callApi,
    secretRingItem,
    publicSpell,
    secretBossSpell,
    secretRingSpell
  };
}

test('1. Spoiler Koruması (REST + Socket): Gizli boss büyüleri ve NPC şablonları oyunculara sızmaz; DM hepsini görür; oyuncu kendi atanmış büyüsünü görür', async () => {
  const h = createFullHarness();

  // DM ve iki oyuncu bağlanıyor
  const dmSock = h.connectMockSocket('sock_dm');
  const p1Sock = h.connectMockSocket('sock_p1');
  const p2Sock = h.connectMockSocket('sock_p2');

  // Bağlantı (connection) anında rol henüz belli değil -> kimsede gizli boss büyüsü veya NPC şablonu olmamalı!
  assert.equal(dmSock.lastEmit('attackPresetsUpdated').some(p => p.id === 'spell_boss_cataclysm'), false);
  assert.deepEqual(dmSock.lastEmit('tokenPresetsUpdated'), []);
  assert.equal(p1Sock.lastEmit('attackPresetsUpdated').some(p => p.id === 'spell_boss_cataclysm'), false);
  assert.deepEqual(p1Sock.lastEmit('tokenPresetsUpdated'), []);

  // DM playerJoin -> tam büyü ve NPC listesi alır
  await dmSock.trigger('playerJoin', { role: 'dm', sessionId: 'sess_dm' });
  assert.equal(dmSock.lastEmit('attackPresetsUpdated').length, 3);
  assert.equal(dmSock.lastEmit('tokenPresetsUpdated').length, 1);

  // Oyuncu 1 (kendi karakterine 'spell_boss_cataclysm' atanmamış)
  await p1Sock.trigger('playerJoin', {
    role: 'player',
    sessionId: 'sess_p1',
    character: {
      id: 'char_p1',
      name: 'Gale',
      assignedAttacks: ['spell_firebolt'],
      inventory: [],
      equipment: createEmptyBg3Equipment()
    }
  });
  const p1Presets = p1Sock.lastEmit('attackPresetsUpdated');
  assert.equal(p1Presets.some(p => p.id === 'spell_firebolt'), true);
  assert.equal(p1Presets.some(p => p.id === 'spell_boss_cataclysm'), false, 'Gizli boss büyüsü oyuncuya sızmamalı');
  assert.deepEqual(p1Sock.lastEmit('tokenPresetsUpdated'), [], 'NPC şablonları oyuncuya sızmamalı');

  // Oyuncu 2 (kendi karakterine özel olarak 'spell_boss_cataclysm' atanmış)
  await p2Sock.trigger('playerJoin', {
    role: 'player',
    sessionId: 'sess_p2',
    character: {
      id: 'char_p2',
      name: 'Wyll',
      assignedAttacks: ['spell_boss_cataclysm'],
      inventory: [],
      equipment: createEmptyBg3Equipment()
    }
  });
  const p2Presets = p2Sock.lastEmit('attackPresetsUpdated');
  assert.equal(p2Presets.some(p => p.id === 'spell_boss_cataclysm'), true, 'Oyuncu kendi karakterine atanmış büyüyü görebilmeli');
  assert.equal(p2Presets.some(p => p.id === 'spell_shadow_blink'), false, 'Atanmamış diğer gizli büyü görünmemeli');

  // REST API: GET /api/attack-presets
  const apiPlayerPresets = await h.callApi('GET', '/api/attack-presets', { query: { socketId: 'sock_p1' } });
  assert.equal(apiPlayerPresets.statusCode, 200);
  assert.equal(apiPlayerPresets.body.some(p => p.id === 'spell_boss_cataclysm'), false);

  const apiOwnerPresets = await h.callApi('GET', '/api/attack-presets', { query: { socketId: 'sock_p2' } });
  assert.equal(apiOwnerPresets.body.some(p => p.id === 'spell_boss_cataclysm'), true);

  const apiDmPresets = await h.callApi('GET', '/api/attack-presets', { headers: { 'x-socket-id': 'sock_dm' } });
  assert.equal(apiDmPresets.body.length, 3);

  // REST API: /api/npcs yalnızca DM'e açık (oyuncuya 403)
  const apiPlayerNpcs = await h.callApi('GET', '/api/npcs', { query: { socketId: 'sock_p1' } });
  assert.equal(apiPlayerNpcs.statusCode, 403);
  const apiDmNpcs = await h.callApi('GET', '/api/npcs', { headers: { 'x-socket-id': 'sock_dm' } });
  assert.equal(apiDmNpcs.statusCode, 200);
  assert.equal(apiDmNpcs.body.length, 1);
});

test('2. dm_notes Maskelemesi (connection -> playerJoin DM F5 akışı + Combat Preview özet alanlarının korunması)', async () => {
  const h = createFullHarness();

  const dmSock = h.connectMockSocket('sock_dm_f5');
  const playerSock = h.connectMockSocket('sock_player_1');

  // İlk connection anında (rol henüz belli değilken) dmNotes/dm_notes kimsede olmamalı
  const connMarkers = dmSock.lastEmit('currentMarkers');
  assert.equal(connMarkers.marker_boss_1.dmNotes, undefined);
  assert.equal(connMarkers.marker_boss_1.dm_notes, undefined);
  const connCombat = dmSock.lastEmit('combatStateUpdated');
  assert.equal(connCombat.combatants[0].dmNotes, undefined);
  assert.equal(connCombat.combatants[0].dm_notes, undefined);

  // DM F5 sonrası playerJoin ile doğrulandığında tam dmNotes verisini geri almalı
  await dmSock.trigger('playerJoin', { role: 'dm', sessionId: 'sess_dm_f5' });
  const dmMarkers = dmSock.lastEmit('currentMarkers');
  assert.match(dmMarkers.marker_boss_1.dmNotes, /Güney kapısından/);
  const dmCombat = dmSock.lastEmit('combatStateUpdated');
  assert.match(dmCombat.combatants[0].dmNotes, /Boss gizli taktiği/);

  // Oyuncu playerJoin sonrası dmNotes/dm_notes kesinlikle maskeli, özet combat-preview alanları sağlam olmalı
  await playerSock.trigger('playerJoin', {
    role: 'player',
    sessionId: 'sess_p_mask',
    character: { id: 'char_m1', name: 'Shadowheart', inventory: [], equipment: createEmptyBg3Equipment() }
  });
  const playerMarkers = playerSock.lastEmit('currentMarkers');
  assert.equal('dmNotes' in playerMarkers.marker_boss_1, false);
  assert.equal('dm_notes' in playerMarkers.marker_boss_1, false);
  assert.equal(playerMarkers.marker_boss_1.effectiveAc, 19, 'effectiveAc korunmalı');
  assert.deepEqual(playerMarkers.marker_boss_1.effectiveConditionImmunities, ['frightened', 'poisoned'], 'effectiveConditionImmunities korunmalı');
  assert.equal(playerMarkers.marker_boss_1.effectiveStats.effectiveBaseAC, 19);

  const playerCombat = playerSock.lastEmit('combatStateUpdated');
  assert.equal('dmNotes' in playerCombat.combatants[0], false);
  assert.equal('dm_notes' in playerCombat.combatants[0], false);
  assert.equal(playerCombat.combatants[0].effectiveAc, 19);
  assert.deepEqual(playerCombat.combatants[0].effectiveConditionImmunities, ['frightened']);

  // Canlı editMarker -> updateMarkerData yayınında da DM görür, oyuncu görmez
  await dmSock.trigger('editMarker', { id: 'marker_boss_1', dmNotes: 'Yeni gizli tuzak notu' });
  assert.equal(dmSock.lastEmit('updateMarkerData').dmNotes, 'Yeni gizli tuzak notu');
  assert.equal('dmNotes' in playerSock.lastEmit('updateMarkerData'), false);
  assert.equal('dm_notes' in playerSock.lastEmit('updateMarkerData'), false);

  // Doğrudan sanitizer fonksiyonu orijinal RAM nesnesini bozmaz
  const orig = h.state.markers.marker_boss_1;
  const sanitized = sanitizeMarkerForRole(orig, false);
  assert.equal('dmNotes' in sanitized, false);
  assert.equal(orig.dmNotes, 'Yeni gizli tuzak notu');
  assert.equal(sanitizeCombatStateForRole(h.state.combatState, false).combatants[0].effectiveAc, 19);
});

test('3. Eşya Verildiğinde Anında Preset Senkronu + DELETE/POST Yetki Koruması', async () => {
  const h = createFullHarness();

  const dmSock = h.connectMockSocket('sock_dm_g');
  const p1Sock = h.connectMockSocket('sock_p1_g');
  const p2Sock = h.connectMockSocket('sock_p2_g');

  await dmSock.trigger('playerJoin', { role: 'dm', sessionId: 'sess_dm_g' });
  await p1Sock.trigger('playerJoin', {
    role: 'player',
    sessionId: 'sess_p1_g',
    character: { id: 'char_g1', name: 'Astarion', assignedAttacks: [], inventory: [], equipment: createEmptyBg3Equipment() }
  });
  await p2Sock.trigger('playerJoin', {
    role: 'player',
    sessionId: 'sess_p2_g',
    character: { id: 'char_g2', name: 'Karlach', assignedAttacks: [], inventory: [], equipment: createEmptyBg3Equipment() }
  });

  // Başta iki oyuncu da 'Gölge Sıçraması' büyüsünü görmüyor
  assert.equal(p1Sock.lastEmit('attackPresetsUpdated').some(p => p.id === 'spell_shadow_blink'), false);
  assert.equal(p2Sock.lastEmit('attackPresetsUpdated').some(p => p.id === 'spell_shadow_blink'), false);

  // DM, Astarion'a gizli presetName içeren Gölge Sıçrama Yüzüğü veriyor
  const grantRes = await grantBg3ItemToCharacter({
    io: h.io,
    supabase: h.mockSupabase,
    state: h.state,
    playerId: 'sock_p1_g',
    itemId: h.secretRingItem.id,
    quantity: 1,
    autoEquip: true
  });
  assert.equal(grantRes.ok, true);

  // Astarion F5 atmadan hemen attackPresetsUpdated içinde 'Gölge Sıçraması' büyüsünü almalı
  assert.equal(p1Sock.lastEmit('attackPresetsUpdated').some(p => p.id === 'spell_shadow_blink'), true);
  // Diğer oyuncu (Karlach) hâlâ gizli büyüyü görmemeli
  assert.equal(p2Sock.lastEmit('attackPresetsUpdated').some(p => p.id === 'spell_shadow_blink'), false);

  // DELETE /api/attack-presets/:presetId -> Oyuncu silemez (403)
  const delAsPlayer = await h.callApi('DELETE', '/api/attack-presets/:presetId', {
    params: { presetId: 'spell_boss_cataclysm' },
    headers: { 'x-socket-id': 'sock_p1_g', 'x-dnd-role': 'player' }
  });
  assert.equal(delAsPlayer.statusCode, 403);
  assert.equal(h.state.attackPresets.some(p => p.id === 'spell_boss_cataclysm'), true);

  // POST /api/attack-presets -> Oyuncu mevcut DM preset'inin üzerine yazamaz (403)
  const overwriteAsPlayer = await h.callApi('POST', '/api/attack-presets', {
    body: { id: 'spell_boss_cataclysm', name: 'Hacklendi', role: 'player', socketId: 'sock_p1_g' }
  });
  assert.equal(overwriteAsPlayer.statusCode, 403);

  // Socket deleteAttackPreset -> Oyuncu soketinden gelirse yoksayılır
  await p1Sock.trigger('deleteAttackPreset', 'spell_boss_cataclysm');
  assert.equal(h.state.attackPresets.some(p => p.id === 'spell_boss_cataclysm'), true);

  // DM sildiğinde başarılı olur
  const delAsDm = await h.callApi('DELETE', '/api/attack-presets/:presetId', {
    params: { presetId: 'spell_boss_cataclysm' },
    headers: { 'x-socket-id': 'sock_dm_g' }
  });
  assert.equal(delAsDm.statusCode, 200);
  assert.equal(h.state.attackPresets.some(p => p.id === 'spell_boss_cataclysm'), false);
});

test('4. AI Importer: Varsayılan is_player_visible:false, saveAbility/saveStat alias, presetName vs inlinePreset ayrımı ve Prompt kontrolü', async () => {
  const bundle = {
    items: [
      {
        name: 'Çift Tanımlı Rün Yüzüğü',
        item_type: 'accessory',
        rarity: 'rare',
        item_effects: {
          triggeredEffects: [
            {
              trigger: 'on_hit',
              label: 'Zehirli Tılsım',
              effects: {
                applyCondition: { key: 'poisoned', duration: 2, target: 'target', saveStat: 'CON', saveDc: 14 }
              }
            }
          ],
          grantedAbilities: [
            {
              name: 'Köz Sıçraması',
              presetName: 'Fireball',
              actionCost: 'action',
              maxCharges: 1,
              restType: 'short_rest',
              inlinePreset: { attackType: 'spell', damageDice: '3d6', damageType: 'fire', saveAbility: 'DEX', targetType: 'single', rangeCells: 12 }
            }
          ]
        }
      },
      {
        name: 'Çift Tanımlı Parşömen',
        item_type: 'consumable',
        rarity: 'uncommon',
        consumable_data: {
          consumableType: 'scroll',
          actionCost: 'action',
          presetName: 'Fireball',
          saveAbility: 'WIS',
          inlinePreset: { name: 'Özel Parşömen Büyüsü', damageDice: '2d8', damageType: 'radiant', saveAbility: 'CON' }
        }
      }
    ],
    presets: [
      {
        name: 'Karanlık Alev Dalgası',
        actionCost: 'action',
        attackType: 'spell',
        saveAbility: 'DEX',
        damageDice: '5d6',
        damageType: 'fire',
        halfDamageOnMiss: true,
        targetType: 'aoe',
        aoeShape: 'cone',
        aoeRadius: 3,
        appliedConditions: [{ key: 'burning', duration: 2, saveAbility: 'CON' }],
        spawnsSurface: { surfaceType: 'fire', durationRounds: 3, saveStat: 'DEX', saveDc: 15 }
      },
      {
        name: 'Açık Oyuncu Büyüsü',
        is_player_visible: true,
        actionCost: 'action',
        attackType: 'spell',
        damageDice: '1d10',
        damageType: 'fire'
      }
    ]
  };

  const res = validateAndNormalizeBundle(bundle);
  assert.equal(res.ok, true, `Beklenmeyen doğrulama hatası: ${res.errors.join('; ')}`);

  // 1) triggeredEffects.applyCondition: saveStat -> canonical saveAbility
  const trigCond = res.items[0].normalized.item_effects.triggeredEffects[0].effects.applyCondition;
  assert.equal(trigCond.saveAbility, 'CON');

  // 2) grantedAbilities: presetName + inlinePreset çakışması -> inlinePreset korunur, presetName temizlenir, uyarı üretilir
  const ab0 = res.items[0].normalized.item_effects.grantedAbilities[0];
  assert.equal(ab0.presetName, undefined);
  assert.ok(ab0.inlinePreset);
  assert.equal(ab0.inlinePreset.saveStat, 'DEX');
  assert.ok(res.items[0].warnings.some(w => /both presetName and inlinePreset/i.test(w)));

  // 3) consumable_data: presetName + inlinePreset çakışması + saveAbility -> saveStat
  const cd1 = res.items[1].normalized.consumable_data;
  assert.equal(cd1.presetName, '');
  assert.ok(cd1.inlinePreset);
  assert.equal(cd1.saveStat, 'WIS');
  assert.equal(cd1.inlinePreset.saveStat, 'CON');
  assert.ok(res.items[1].warnings.some(w => /both presetName and inlinePreset/i.test(w)));

  // 4) presets: varsayılan is_player_visible:false, açıkça true ise true; saveAbility -> saveStat; spawnsSurface saveStat -> saveAbility
  const pHidden = res.presets[0].normalized;
  const pPublic = res.presets[1].normalized;
  assert.equal(pHidden.is_player_visible, false);
  assert.equal(pPublic.is_player_visible, true);
  assert.equal(pHidden.saveStat, 'DEX');
  assert.equal(pHidden.appliedConditions[0].saveStat, 'CON');
  assert.equal(pHidden.appliedConditions[0].saveAbility, 'CON');
  assert.equal(pHidden.spawnTerrainConfig.surfaceType, 'fire');
  assert.equal(pHidden.spawnTerrainConfig.saveAbility, 'DEX');

  // 5) Doğrudan normalizeSurfaceRecord, normalizeConsumableData, normalizeItemEffects alias kontrolleri
  assert.equal(normalizeSurfaceRecord({ surfaceType: 'grease', saveStat: 'DEX' }).saveAbility, 'DEX');
  assert.equal(normalizeConsumableData({ consumableType: 'throwable', saveAbility: 'CON' }).saveStat, 'CON');
  assert.equal(
    normalizeItemEffects({ triggeredEffects: [{ trigger: 'on_hit', effects: { applyCondition: { key: 'prone', save_stat: 'STR' } } }] })
      .triggeredEffects[0].effects.applyCondition.saveAbility,
    'STR'
  );

  // 6) Round-trip export is_player_visible korur
  const exported = JSON.parse(exportEntityToBundleJson('preset', pHidden));
  assert.equal(exported.presets[0].is_player_visible, false);

  // 7) Server importer presetVisibilityOverrides + scoped broadcast testi
  const h = createFullHarness();
  const impSvc = createContentImporterService({ io: h.io, supabase: h.mockSupabase, state: h.state });
  const commit = await impSvc.importBundle({
    bundle,
    dryRun: false,
    presetVisibilityOverrides: { preset_0: true }
  });
  assert.equal(commit.success, true);
  assert.equal(commit.imported.presets[0].is_player_visible, true);

  // 8) buildAiSchemaPrompt kontrolleri
  const prompt = buildAiSchemaPrompt('full_bundle');
  assert.match(prompt, /never both in the same/i);
  assert.match(prompt, /spike_growth/);
  assert.match(prompt, /can_fly/);
  assert.match(prompt, /fly_speed/);
  assert.match(prompt, /can_hover/);
  assert.match(prompt, /successful Saving Throw halves damage/i);
  assert.match(prompt, /omit.*unrelated|never.*unrelated|do not.*add/i);
  assert.match(prompt, /"is_player_visible": false/);
});

test('5. Migrasyon Öncesi DB Fallback (upsertAttackPresetSafe), SQL Güvenliği & Legacy Koruması + Kural Dosyası Senkronu', async () => {
  // upsertAttackPresetSafe eksik is_player_visible sütunu olduğunda fallback yapmalı
  const calls = [];
  const fakeSb = {
    from: (tbl) => ({
      upsert: async (rec) => {
        calls.push({ tbl, keys: Object.keys(rec) });
        if ('is_player_visible' in rec) {
          return { data: null, error: { message: 'Could not find the \'is_player_visible\' column of \'attack_presets\' in the schema cache' } };
        }
        return { data: rec, error: null };
      }
    })
  };
  const safeRes = await upsertAttackPresetSafe(fakeSb, { id: 'p_fb', name: 'Fallback Spell', is_player_visible: false });
  assert.equal(safeRes.error, null);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].keys.includes('is_player_visible'), true);
  assert.equal(calls[1].keys.includes('is_player_visible'), false);

  // SQL migrasyon dosyası denetimi
  const sqlPath = path.join(ROOT_DIR, 'scripts', 'supabase_bg3_spoiler_cleanup_migration.sql');
  const sqlContent = fs.readFileSync(sqlPath, 'utf8');
  assert.match(sqlContent, /ALTER TABLE public\.attack_presets/i);
  assert.match(sqlContent, /ADD COLUMN IF NOT EXISTS is_player_visible BOOLEAN NOT NULL DEFAULT true/i);
  assert.match(sqlContent, /NOTIFY pgrst,\s*'reload schema';/i);
  assert.equal(/\b(ALTER|DROP|UPDATE|DELETE|INSERT)\b[\s\S]*\bpublic\.(characters|token_presets)\b/i.test(sqlContent), false, 'Legacy tablolara kesinlikle dokunulmamalı!');

  // Kalıcı kural dosyası (.agents/rules/webdnd-core.md) güncel 12 UMD modülünü içermeli
  const rulesPath = path.join(ROOT_DIR, '.agents', 'rules', 'webdnd-core.md');
  const rulesContent = fs.readFileSync(rulesPath, 'utf8');
  [
    'game-rules.js',
    'conditions.js',
    'action-economy.js',
    'death-saves-rest.js',
    'reactions.js',
    'fog-visibility.js',
    'item-effects.js',
    'combat-preview.js',
    'movement-abilities.js',
    'surfaces.js',
    'consumables.js',
    'content-importer.js',
    'combatImpactBatch',
    'compute3DDistanceCells',
    'NOTIFY pgrst'
  ].forEach(token => {
    assert.ok(rulesContent.includes(token), `webdnd-core.md içinde eksik kural/modül: ${token}`);
  });
});
