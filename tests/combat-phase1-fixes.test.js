const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {
  resolveConditionKey,
  upsertConditionInList,
  deduplicateConditionInputs
} = require('../lib/conditions');

const {
  normalizeReactionPreferences,
  resolveEffectiveReactionMode,
  resolveMainHandWeapon,
  getEntityMeleeReachCells,
  areEntitiesHostile
} = require('../lib/reactions');

const {
  normalizeBg3CharacterRecord,
  buildBg3CharacterDbPayload,
  createNpcMapInstanceFromTemplate,
  DEFAULT_BG3_STARTER_ITEMS
} = require('../lib/game-rules');

const { createTurnResources } = require('../lib/action-economy');
const { createServerState } = require('../server/state');
const { createPersistenceManager } = require('../server/persistence');
const { createCombatEngine } = require('../server/combat-engine');
const { createPresetsManager } = require('../server/presets');
const { registerSocketHandlers } = require('../server/socket-handlers');
const { registerApiRoutes } = require('../server/routes/api');

function createPhase1Harness() {
  const state = createServerState();
  state.bg3Items = DEFAULT_BG3_STARTER_ITEMS.map(it => ({ ...it }));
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
    on: (ev, cb) => {
      if (ev === 'connection') onConnectionCb = cb;
    }
  };

  const persistence = createPersistenceManager({ supabase: null, state });
  const combatEngine = createCombatEngine({ io: fakeIo, supabase: null, state, persistence });
  const presets = createPresetsManager({ supabase: null, state });
  state.attackPresets = [...presets.DEFAULT_ATTACK_PRESETS];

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

  function connectMockSocket(id) {
    const handlers = {};
    const localEmits = [];
    const sock = {
      id,
      handshake: { auth: {} },
      on: (ev, fn) => { handlers[ev] = fn; },
      emit: (ev, payload) => { localEmits.push({ ev, payload }); },
      broadcast: {
        emit: (ev, payload) => { emittedEvents.push({ ev, payload, broadcastFrom: id }); }
      }
    };
    if (onConnectionCb) onConnectionCb(sock);
    return { sock, handlers, localEmits };
  }

  async function callApi(method, routePath, body = {}, params = {}, headers = {}) {
    const handler = routes[method]?.[routePath];
    assert.ok(handler, `Route bulunamadı: ${method.toUpperCase()} ${routePath}`);
    let statusCode = 200;
    let jsonPayload = null;
    const req = { body, params, query: {}, headers };
    const res = {
      status(code) {
        statusCode = code;
        return this;
      },
      json(data) {
        jsonPayload = data;
        return this;
      }
    };
    await handler(req, res);
    return { statusCode, data: jsonPayload };
  }

  return {
    state,
    emittedEvents,
    socketEmitsById,
    combatEngine,
    connectMockSocket,
    callApi
  };
}

test('1. Condition Tekilleştirme: appliedConditions + statusEffectsToApply, Türkçe/Preset alias ve Math.max süre yenileme', async () => {
  // 1.a. Eski preset ID'leri ve bileşik Türkçe adlar kanonik CONDITIONS_REGISTRY anahtarına çözülmeli
  assert.equal(resolveConditionKey({ id: 'preset_burn', name: 'Yanma' }), 'burning');
  assert.equal(resolveConditionKey({ id: 'preset_bleed', name: 'Kanama' }), 'bleeding');
  assert.equal(resolveConditionKey({ id: 'preset_blind', name: 'Körlük' }), 'blinded');
  assert.equal(resolveConditionKey({ id: 'status_entangled', name: 'Sarılmış / Dolanmış (Entangled)' }), 'restrained');
  assert.equal(resolveConditionKey({ id: 'preset_sleep', name: 'Uyku' }), 'unconscious');
  assert.equal(resolveConditionKey({ id: 'preset_paralyzed', name: 'Felç' }), 'paralyzed');
  assert.equal(resolveConditionKey({ id: 'preset_stun', name: 'Sersemleme' }), 'stunned');

  // 1.b. Tek listede hem statusEffectsToApply hem appliedConditions geldiğinde tek kayda inmeli ve en uzun süreyi almalı
  const deduped = deduplicateConditionInputs([
    { id: 'preset_burn', name: 'Yanma', duration: 2, effects: { dotDamage: { min: 1, max: 4, type: 'fire' } } },
    { key: 'burning', duration: 4 },
    { id: 'bg3_spell_restrained', name: 'Kısıtlanmış', duration: 3 },
    { id: 'status_entangled', name: 'Sarılmış / Dolanmış (Entangled)', duration: 5 }
  ]);
  assert.equal(deduped.length, 2);
  assert.equal(deduped[0].key, 'burning');
  assert.equal(deduped[0].duration, 4);
  assert.equal(deduped[1].key, 'restrained');
  assert.equal(deduped[1].duration, 5);

  // 1.c. Sunucu combatEngine ve /api/combat/apply-damage üzerinde tekrarlı çağrılar çift kopya oluşturmamalı
  const h = createPhase1Harness();
  h.state.markers.npc_orc = {
    id: 'npc_orc',
    name: 'Ork Savaşçı',
    isMarker: true,
    x: 200,
    y: 200,
    committedX: 200,
    committedY: 200,
    hp: 30,
    maxHp: 30,
    ac: 13,
    activeEffects: []
  };
  h.state.players.sock_wiz = {
    id: 'sock_wiz',
    role: 'player',
    x: 100,
    y: 200,
    character: normalizeBg3CharacterRecord({
      id: 'char_wiz',
      name: 'Gale',
      class_name: 'Wizard',
      level: 5,
      int: 18,
      spellcasting_ability: 'INT',
      max_hp: 32,
      current_hp: 32
    })
  };
  h.state.combatState.active = true;
  h.state.combatState.combatants = [
    { id: 'sock_wiz', characterId: 'char_wiz', name: 'Gale', isMarker: false, hpCurrent: 32, hpMax: 32, activeEffects: [] },
    { id: 'npc_orc', name: 'Ork Savaşçı', isMarker: true, hpCurrent: 30, hpMax: 30, activeEffects: [] }
  ];

  // Aynı büyünün hem statusEffectsToApply hem appliedConditions hem de spawnTerrainConfig ile uygulanması
  await h.callApi('post', '/api/combat/apply-damage', {
    targetType: 'marker',
    targetId: 'npc_orc',
    attackerType: 'character',
    attackerId: 'char_wiz',
    damage: 4,
    actionNature: 'debuff',
    statusEffectsToApply: [
      { id: 'preset_burn', name: 'Yanma', duration: 2 },
      { id: 'status_burning', name: 'Yanıyor', duration: 3 }
    ],
    appliedConditions: [
      { key: 'burning', duration: 4 }
    ],
    spawnTerrainConfig: {
      name: 'Alev Yüzeyi',
      radiusCells: 2,
      duration: 2,
      damageType: 'fire',
      statusPresetId: 'preset_burn'
    },
    targetX: 225,
    targetY: 225
  });

  const orcEffects = h.combatEngine.getTokenActiveEffects('marker', 'npc_orc');
  const burningEntries = orcEffects.filter(e => resolveConditionKey(e) === 'burning');
  assert.equal(burningEntries.length, 1, 'Aynı durum etkisi hedefte yalnızca 1 kez bulunmalı');
  assert.equal(burningEntries[0].key, 'burning');
  assert.equal(burningEntries[0].duration, 4);

  // Daha kısa süreli (2 tur) tekrar uygulandığında süre 4'te kalmalı, daha uzun (6 tur) uygulandığında 6 olmalı
  h.combatEngine.applyStatusEffectToTarget('marker', 'npc_orc', { id: 'preset_burn', name: 'Yanma', duration: 2, sourceTokenId: 'char_other' });
  assert.equal(h.combatEngine.getTokenActiveEffects('marker', 'npc_orc').filter(e => e.key === 'burning').length, 1);
  assert.equal(h.combatEngine.getTokenActiveEffects('marker', 'npc_orc').find(e => e.key === 'burning').duration, 4);
  assert.equal(h.combatEngine.getTokenActiveEffects('marker', 'npc_orc').find(e => e.key === 'burning').sourceTokenId, 'char_other');

  h.combatEngine.applyStatusEffectToTarget('marker', 'npc_orc', { key: 'burning', duration: 6 });
  assert.equal(h.combatEngine.getTokenActiveEffects('marker', 'npc_orc').find(e => e.key === 'burning').duration, 6);
});

test('2. Konsantrasyon: Saf buff/kontrol başlangıcı, 3 müttefikli castBatchId, CON Save ve son hedef kurtulunca otomatik temizlik', async () => {
  const h = createPhase1Harness();

  const clericChar = normalizeBg3CharacterRecord({
    id: 'char_cleric',
    name: 'Shadowheart',
    class_name: 'Cleric',
    level: 5,
    wis: 18,
    con: 14,
    spellcasting_ability: 'WIS',
    max_hp: 38,
    current_hp: 38
  });
  const ally1 = normalizeBg3CharacterRecord({ id: 'char_a1', name: 'Laezel', max_hp: 44, current_hp: 44 });
  const ally2 = normalizeBg3CharacterRecord({ id: 'char_a2', name: 'Astarion', max_hp: 35, current_hp: 35 });
  const ally3 = normalizeBg3CharacterRecord({ id: 'char_a3', name: 'Karlach', max_hp: 52, current_hp: 52 });

  h.state.players.s_cleric = { id: 's_cleric', role: 'player', x: 100, y: 100, character: clericChar, activeEffects: [] };
  h.state.players.s_a1 = { id: 's_a1', role: 'player', x: 150, y: 100, character: ally1, activeEffects: [] };
  h.state.players.s_a2 = { id: 's_a2', role: 'player', x: 200, y: 100, character: ally2, activeEffects: [] };
  h.state.players.s_a3 = { id: 's_a3', role: 'player', x: 250, y: 100, character: ally3, activeEffects: [] };

  h.state.markers.enemy_1 = { id: 'enemy_1', name: 'Haydut 1', isMarker: true, x: 350, y: 100, hp: 22, maxHp: 22, ac: 12, stats: { wis: 8 }, activeEffects: [] };
  h.state.markers.enemy_2 = { id: 'enemy_2', name: 'Haydut 2', isMarker: true, x: 400, y: 100, hp: 22, maxHp: 22, ac: 12, stats: { wis: 20 }, activeEffects: [] };

  h.state.combatState.active = true;
  h.state.combatState.round = 1;
  h.state.combatState.combatants = [
    { id: 's_cleric', characterId: 'char_cleric', name: 'Shadowheart', isMarker: false, level: 5, hpCurrent: 38, hpMax: 38, activeEffects: [] },
    { id: 's_a1', characterId: 'char_a1', name: 'Laezel', isMarker: false, hpCurrent: 44, hpMax: 44, activeEffects: [] },
    { id: 's_a2', characterId: 'char_a2', name: 'Astarion', isMarker: false, hpCurrent: 35, hpMax: 35, activeEffects: [] },
    { id: 's_a3', characterId: 'char_a3', name: 'Karlach', isMarker: false, hpCurrent: 52, hpMax: 52, activeEffects: [] },
    { id: 'enemy_1', name: 'Haydut 1', isMarker: true, level: 2, hpCurrent: 22, hpMax: 22, stats: { wis: 8 }, activeEffects: [] },
    { id: 'enemy_2', name: 'Haydut 2', isMarker: true, level: 2, hpCurrent: 22, hpMax: 22, stats: { wis: 20 }, activeEffects: [] }
  ];

  // 2.a. 3 müttefike 0 hasarlı Bless (aynı castBatchId, farklı impactId'ler!)
  const blessBatchId = 'batch_bless_triple';
  for (const [idx, targetCharId] of ['char_a1', 'char_a2', 'char_a3'].entries()) {
    await h.callApi('post', '/api/combat/apply-damage', {
      targetType: 'character',
      targetId: targetCharId,
      attackerType: 'character',
      attackerId: 'char_cleric',
      damage: 0,
      heal: 0,
      actionNature: 'buff',
      appliedConditions: [{ key: 'blessed', duration: 10 }],
      requiresConcentration: true,
      spellName: 'Bless',
      presetId: 'bg3_bless',
      impactId: `imp_each_${idx}`,
      castBatchId: blessBatchId
    });
  }

  const blessConc = h.combatEngine.getCombatantConcentration('character', 'char_cleric');
  assert.ok(blessConc, '0 hasarlı Bless büyüsünde odaklanma başlamalı');
  assert.equal(blessConc.spellName, 'Bless');
  assert.equal(blessConc.linkedTargets.length, 3, '3 müttefikin tamamı aynı konsantrasyona bağlı olmalı');

  for (const cid of ['char_a1', 'char_a2', 'char_a3']) {
    const effs = h.combatEngine.getTokenActiveEffects('character', cid);
    assert.equal(effs.length, 1);
    assert.equal(effs[0].key, 'blessed');
    assert.equal(effs[0].linkedConcentrationId, blessConc.id);
  }

  // 2.b. Yeni bir odaklanma büyüsü (Hold Person) 2 düşmana atıldığında önceki Bless 3 müttefikten de anında kalkmalı!
  const holdAttackCheck = await h.callApi('post', '/api/combat/attack', {
    attacker: { type: 'character', id: 'char_cleric' },
    attackerStats: { stat: 18, bonus: 0, level: 5, useBg3Math: true },
    target: { type: 'marker', id: 'enemy_1' },
    targetAC: 12,
    attackType: 'spell',
    actionNature: 'debuff',
    saveStat: 'WIS',
    requiresConcentration: true,
    appliedConditions: [{ key: 'paralyzed', duration: 10, saveAbility: 'wis', repeatSaveTiming: 'turn_end' }],
    spellName: 'Hold Person'
  });
  assert.equal(holdAttackCheck.data.spellSaveDC, 15, 'Seviye 5 (+3 Prof) ve WIS 18 (+4) için Spell Save DC 15 dönmeli');
  assert.equal(holdAttackCheck.data.requiresConcentration, true);

  const holdBatchId = 'batch_hold_person_2';
  for (const enemyId of ['enemy_1', 'enemy_2']) {
    await h.callApi('post', '/api/combat/apply-damage', {
      targetType: 'marker',
      targetId: enemyId,
      attackerType: 'character',
      attackerId: 'char_cleric',
      damage: 0,
      actionNature: 'debuff',
      appliedConditions: [{ key: 'paralyzed', duration: 10, saveAbility: 'wis', repeatSaveTiming: 'turn_end' }],
      requiresConcentration: true,
      spellName: 'Hold Person',
      saveDc: holdAttackCheck.data.spellSaveDC,
      saveAbility: 'wis',
      castBatchId: holdBatchId,
      impactId: `imp_${enemyId}`
    });
  }

  // Eski Bless tüm müttefiklerden kalkmış olmalı
  for (const cid of ['char_a1', 'char_a2', 'char_a3']) {
    assert.equal(h.combatEngine.getTokenActiveEffects('character', cid).length, 0);
  }

  const holdConc = h.combatEngine.getCombatantConcentration('character', 'char_cleric');
  assert.ok(holdConc && holdConc.id !== blessConc.id);
  assert.equal(holdConc.spellName, 'Hold Person');
  assert.equal(holdConc.linkedTargets.length, 2);

  // 2.c. İlk düşman (enemy_1) öldüğünde konsantrasyon devam etmeli (çünkü enemy_2 hâlâ felçli!)
  await h.callApi('post', '/api/combat/apply-damage', {
    targetType: 'marker',
    targetId: 'enemy_1',
    attackerType: 'character',
    attackerId: 'char_a1',
    damage: 30,
    actionNature: 'damage'
  });
  const concAfterFirstKill = h.combatEngine.getCombatantConcentration('character', 'char_cleric');
  assert.ok(concAfterFirstKill, 'İkinci hedef hâlâ etkideyken odaklanma düşmemeli');
  assert.equal(concAfterFirstKill.linkedTargets.length, 1);
  assert.equal(concAfterFirstKill.linkedTargets[0].targetId, 'enemy_2');

  // 2.d. Son hedef (enemy_2) üzerindeki etki kalktığında / kurtulduğunda büyücünün odaklanması OTOMATİK sonlanmalı!
  const enemy2Paralyze = h.combatEngine.getTokenActiveEffects('marker', 'enemy_2').find(e => e.key === 'paralyzed');
  assert.ok(enemy2Paralyze);
  h.combatEngine.removeStatusEffectFromTarget('marker', 'enemy_2', enemy2Paralyze.id);

  assert.equal(
    h.combatEngine.getCombatantConcentration('character', 'char_cleric'),
    null,
    'Son bağlı hedef kurtulduğunda büyücünün C odaklanması otomatik temizlenmeli'
  );
  assert.equal(h.state.players.s_cleric.concentration, null);
  assert.equal(h.state.combatState.combatants[0].concentration, null);

  // 2.e. Kendine/Alana bağlı (self/terrain) odaklanma büyüsü dış hedef koşulu olmasa bile erken düşmemeli, ağır hasarda CON Save ile düşebilmeli
  await h.callApi('post', '/api/combat/apply-damage', {
    targetType: 'character',
    targetId: 'char_cleric',
    attackerType: 'character',
    attackerId: 'char_cleric',
    damage: 0,
    actionNature: 'buff',
    requiresConcentration: true,
    spellName: 'Shield of Faith',
    castBatchId: 'batch_self_sof'
  });
  assert.equal(h.combatEngine.getCombatantConcentration('character', 'char_cleric')?.spellName, 'Shield of Faith');

  // Ağır hasar (30 hasar -> DC 15) + düşük zar (d20 = 2) ile CON Save kırılımı ve tam state senkronu
  const saveRes = h.combatEngine.checkConcentrationOnDamage('character', 'char_cleric', 30, { d20Rolls: [2] });
  assert.equal(saveRes.dc, 15);
  assert.equal(saveRes.broke, true);
  assert.equal(h.combatEngine.getCombatantConcentration('character', 'char_cleric'), null);
});

test('3. Ölüm / Grayscale Sıfırlama: dead -> diriltme, DM HP artışı, editMarker, API update ve Rest sonrası alive geçişi', async () => {
  const h = createPhase1Harness();
  const dmSock = h.connectMockSocket('sock_dm');
  dmSock.handlers.playerJoin({ role: 'dm', sessionId: 'sess_dm', profile: { username: 'DM' } });

  const fighterChar = normalizeBg3CharacterRecord({
    id: 'char_fighter',
    name: 'Wyll',
    class_name: 'Warlock',
    level: 4,
    max_hp: 30,
    current_hp: 10
  });
  h.state.players.sock_p1 = {
    id: 'sock_p1',
    sessionId: 'sess_p1',
    role: 'player',
    x: 100,
    y: 100,
    character: fighterChar,
    activeEffects: []
  };
  h.state.markers.npc_boss = {
    id: 'npc_boss',
    name: 'Mezar Şövalyesi',
    isMarker: true,
    x: 200,
    y: 100,
    hp: 15,
    maxHp: 40,
    ac: 16,
    uses_death_saves: false,
    activeEffects: []
  };
  h.state.combatState.active = true;
  h.state.combatState.combatants = [
    { id: 'sock_p1', characterId: 'char_fighter', name: 'Wyll', isMarker: false, hpCurrent: 10, hpMax: 30, uses_death_saves: true, activeEffects: [] },
    { id: 'npc_boss', name: 'Mezar Şövalyesi', isMarker: true, hpCurrent: 15, hpMax: 40, uses_death_saves: false, activeEffects: [] }
  ];

  // 3.a. Oyuncuyu Instant Death (10 HP + 45 hasar -> 35 >= 30 maxHp) ile DEAD yap
  await h.callApi('post', '/api/combat/apply-damage', {
    targetType: 'character',
    targetId: 'char_fighter',
    attackerType: 'marker',
    attackerId: 'npc_boss',
    damage: 45,
    actionNature: 'damage'
  });
  assert.equal(h.state.players.sock_p1.deathSaves.status, 'dead');
  assert.equal(h.state.players.sock_p1.character.death_saves.status, 'dead');
  assert.equal(h.state.combatState.combatants[0].isDead, true);

  // 3.b. Diriltme büyüsü (reviveDead: true) ile iyileştirildiğinde TÜM katmanlarda alive ve 0/0 olmalı
  await h.callApi('post', '/api/combat/apply-damage', {
    targetType: 'character',
    targetId: 'char_fighter',
    attackerType: 'character',
    attackerId: 'char_fighter',
    damage: 0,
    heal: 8,
    healTarget: 'target',
    actionNature: 'heal',
    reviveDead: true
  });
  assert.equal(h.state.players.sock_p1.deathSaves.status, 'alive');
  assert.equal(h.state.players.sock_p1.death_saves.status, 'alive');
  assert.equal(h.state.players.sock_p1.character.death_saves.status, 'alive');
  assert.equal(h.state.players.sock_p1.character.death_saves.failures, 0);
  assert.equal(h.state.combatState.combatants[0].deathSaves.status, 'alive');
  assert.equal(h.state.combatState.combatants[0].isDead, false);

  // 3.c. Tekrar öldürüp DM updateCharacter ile manuel HP verildiğinde de üst seviye bayat deathSaves temizlenmeli
  await h.combatEngine.dmManageDeathState('character', 'char_fighter', { mode: 'kill' });
  assert.equal(h.state.players.sock_p1.deathSaves.status, 'dead');
  assert.equal(h.state.combatState.combatants[0].isDead, true);

  await dmSock.handlers.updateCharacter({
    id: 'sock_p1',
    characterId: 'char_fighter',
    current_hp: 18,
    max_hp: 30
  });
  assert.equal(h.state.players.sock_p1.deathSaves.status, 'alive');
  assert.equal(h.state.players.sock_p1.character.death_saves.status, 'alive');
  assert.equal(h.state.players.sock_p1.isDead, false);
  assert.equal(h.state.combatState.combatants[0].deathSaves.status, 'alive');
  assert.equal(h.state.combatState.combatants[0].isDead, false);

  // 3.d. PUT /api/characters/:charId ve buildBg3CharacterDbPayload da current_hp > 0 iken death_saves'i sıfırlamalı
  const dbPatch = buildBg3CharacterDbPayload({ current_hp: 12 }, { isUpdate: true });
  assert.deepEqual(dbPatch.death_saves, { status: 'alive', successes: 0, failures: 0 });

  await h.combatEngine.dmManageDeathState('character', 'char_fighter', { mode: 'kill' });
  await h.callApi('put', '/api/characters/:charId', { current_hp: 20 }, { charId: 'char_fighter' });
  assert.equal(h.state.players.sock_p1.deathSaves.status, 'alive');
  assert.equal(h.state.combatState.combatants[0].isDead, false);

  // 3.e. Long Rest (reviveDead: true) sonrası üst seviye player.deathSaves de sıfırlanmalı
  await h.combatEngine.dmManageDeathState('character', 'char_fighter', { mode: 'kill' });
  await h.combatEngine.applyLongRest({ scope: 'party', reviveDead: true, isDm: true });
  assert.equal(h.state.players.sock_p1.deathSaves.status, 'alive');
  assert.equal(h.state.players.sock_p1.character.current_hp, 30);
  assert.equal(h.state.combatState.combatants[0].isDead, false);

  // 3.f. NPC Marker 0 HP (dead) olduktan sonra DM editMarker ile HP > 0 yapınca gri/dead durumu sıfırlanmalı
  await h.callApi('post', '/api/combat/apply-damage', {
    targetType: 'marker',
    targetId: 'npc_boss',
    attackerType: 'character',
    attackerId: 'char_fighter',
    damage: 25,
    actionNature: 'damage'
  });
  assert.equal(h.state.markers.npc_boss.death_saves.status, 'dead');
  assert.equal(h.state.combatState.combatants[1].isDead, true);

  dmSock.handlers.editMarker({ id: 'npc_boss', hp: 25 });
  assert.equal(h.state.markers.npc_boss.hp, 25);
  assert.equal(h.state.markers.npc_boss.death_saves.status, 'alive');
  assert.equal(h.state.markers.npc_boss.isDead, false);
  assert.equal(h.state.combatState.combatants[1].deathSaves.status, 'alive');
  assert.equal(h.state.combatState.combatants[1].isDead, false);
});

test('4. Oyuncu Fırsat Saldırısı: DM normal sürükleme (ask & auto), Envanter Reach (2 kare) silahı, Müttefik NPC muafiyeti ve Alt serbest taşıma', async () => {
  const h = createPhase1Harness();
  h.state.mapGridSettings = { enabled: true, size: 50, snapToGrid: true };

  const dmSock = h.connectMockSocket('sock_dm');
  dmSock.handlers.playerJoin({ role: 'dm', sessionId: 'sess_dm', profile: { username: 'DM' } });

  // Oyuncu 1: Boş reaction_preferences ({}) -> varsayılan 'ask' olmalı; standart kılıç (1 kare reach)
  const p1Sock = h.connectMockSocket('sock_p1');
  const p1Char = normalizeBg3CharacterRecord({
    id: 'char_p1',
    name: 'Savaşçı Kaya',
    level: 5,
    str: 18,
    max_hp: 44,
    current_hp: 44,
    reaction_preferences: {},
    inventory: [
      {
        invId: 'inv_sword_1',
        itemId: 'wpn_longsword',
        equippedSlot: 'mainHand',
        item: {
          id: 'wpn_longsword',
          name: 'Uzun Kılıç',
          item_type: 'weapon',
          weapon_data: { category: 'melee', damageDice: '1d8', damageType: 'slashing', properties: ['versatile'] }
        }
      }
    ],
    equipment: { mainHand: 'inv_sword_1' }
  }, h.state.bg3Items);

  assert.equal(normalizeReactionPreferences({}, false).opportunity_attack, 'ask');
  assert.equal(resolveEffectiveReactionMode('opportunity_attack', {}, 'interactive', false), 'ask');
  assert.equal(getEntityMeleeReachCells(p1Char, h.state.bg3Items), 1);

  h.state.players.sock_p1 = {
    id: 'sock_p1',
    sessionId: 'sess_p1',
    role: 'player',
    x: 100,
    y: 100,
    committedX: 100,
    committedY: 100,
    size: 50,
    character: p1Char,
    activeEffects: []
  };

  // Oyuncu 2: Envanter sarmallı Reach (Halberd — 2 kare) silahı + 'auto' tercih
  const halberdInvEntry = {
    invId: 'inv_halberd_99',
    itemId: 'custom_halberd',
    equippedSlot: 'mainHand',
    item: {
      id: 'custom_halberd',
      name: 'Muhafız Teberi',
      item_type: 'weapon',
      weapon_data: {
        category: 'melee',
        damageDice: '1d10',
        damageType: 'slashing',
        properties: ['heavy', 'reach', 'two_handed']
      }
    }
  };
  const p2Char = normalizeBg3CharacterRecord({
    id: 'char_p2',
    name: 'Mızrakçı Eren',
    level: 5,
    str: 18,
    max_hp: 40,
    current_hp: 40,
    reaction_preferences: { opportunity_attack: 'auto' },
    inventory: [halberdInvEntry],
    equipment: { mainHand: 'inv_halberd_99' }
  });
  // equippedWeapons olmadan (ham JSON/state üzerinden) da invId ve Reach = 2 kare doğru çözülmeli
  const rawUnnormalizedP2 = {
    inventory: [halberdInvEntry],
    equipment: { mainHand: 'inv_halberd_99' }
  };
  assert.ok(resolveMainHandWeapon(rawUnnormalizedP2, []));
  assert.equal(getEntityMeleeReachCells(rawUnnormalizedP2, []), 2, 'Envanter sarmallı Reach silahı 2 kare erişim vermeli');

  h.state.players.sock_p2 = {
    id: 'sock_p2',
    sessionId: 'sess_p2',
    role: 'player',
    x: 400,
    y: 100,
    committedX: 400,
    committedY: 100,
    size: 50,
    character: p2Char,
    activeEffects: []
  };

  // Düşman 1 (committedX/Y başlangıçta tanımsız — savaş ortası spawn simülasyonu!) P1'in dibinde (150, 100 -> 1 kare)
  h.state.markers.goblin_1 = {
    id: 'goblin_1',
    name: 'Goblin İzci',
    isMarker: true,
    objectType: 'creature',
    x: 150,
    y: 100,
    size: 50,
    hp: 20,
    maxHp: 20,
    ac: 8,
    speed: 30,
    activeEffects: []
  };

  // Düşman 2: P2'nin (400, 100) yanında (450, 100 -> 1 kare)
  const goblin2 = createNpcMapInstanceFromTemplate({
    id: 'tpl_goblin_2',
    name: 'Goblin Yağmacı',
    max_hp: 24,
    ac: 8,
    speed: 30
  }, { x: 450, y: 100, instanceId: 'goblin_2' });
  h.state.markers.goblin_2 = goblin2;
  assert.equal(goblin2.committedX, 450);

  // Müttefik NPC: P1'in yanında (100, 150) — hareket ettiğinde oyuncudan OA yememeli!
  h.state.markers.ally_guard = {
    id: 'ally_guard',
    name: 'Dost Muhafız',
    isMarker: true,
    isAlly: true,
    faction: 'ally',
    objectType: 'creature',
    x: 100,
    y: 150,
    committedX: 100,
    committedY: 150,
    size: 50,
    hp: 25,
    maxHp: 25,
    ac: 14,
    activeEffects: []
  };

  assert.equal(areEntitiesHostile(p1Char, false, h.state.markers.goblin_1, true), true);
  assert.equal(areEntitiesHostile(h.state.markers.goblin_1, true, p1Char, false), true);
  assert.equal(areEntitiesHostile(p1Char, false, h.state.markers.ally_guard, true), false);

  h.state.combatState.active = true;
  h.state.combatState.round = 1;
  h.state.combatState.currentTurnIndex = 2;
  h.state.combatState.combatants = [
    {
      id: 'sock_p1',
      characterId: 'char_p1',
      name: 'Savaşçı Kaya',
      isMarker: false,
      hpCurrent: 44,
      hpMax: 44,
      turnResources: createTurnResources(p1Char, []),
      activeEffects: []
    },
    {
      id: 'sock_p2',
      characterId: 'char_p2',
      name: 'Mızrakçı Eren',
      isMarker: false,
      hpCurrent: 40,
      hpMax: 40,
      turnResources: createTurnResources(p2Char, []),
      activeEffects: []
    },
    {
      id: 'goblin_1',
      name: 'Goblin İzci',
      isMarker: true,
      objectType: 'creature',
      hpCurrent: 20,
      hpMax: 20,
      turnResources: createTurnResources(h.state.markers.goblin_1, []),
      activeEffects: []
    },
    {
      id: 'goblin_2',
      name: 'Goblin Yağmacı',
      isMarker: true,
      objectType: 'creature',
      hpCurrent: 24,
      hpMax: 24,
      turnResources: createTurnResources(goblin2, []),
      activeEffects: []
    },
    {
      id: 'ally_guard',
      name: 'Dost Muhafız',
      isMarker: true,
      isAlly: true,
      faction: 'ally',
      objectType: 'creature',
      hpCurrent: 25,
      hpMax: 25,
      turnResources: createTurnResources(h.state.markers.ally_guard, []),
      activeEffects: []
    }
  ];

  // 4.a. Müttefik NPC oyuncunun yanından uzaklaştığında Fırsat Saldırısı TETİKLENMEMELİ
  await dmSock.handlers.playerMovement({ id: 'ally_guard', x: 100, y: 300, drop: true, deductMovement: true });
  assert.equal(h.state.combatState.pendingReaction, null, 'Müttefik NPC hareketi oyuncuda OA tetiklememeli');

  // 4.b. DM Alt tuşuyla (dmFreeMove: true / deductMovement: false) düşman taşıdığında Fırsat Saldırısı TETİKLENMEMELİ
  await dmSock.handlers.playerMovement({ id: 'goblin_1', x: 250, y: 100, drop: true, deductMovement: false, dmFreeMove: true });
  assert.equal(h.state.combatState.pendingReaction, null, 'Alt / Tepkisiz Serbest Taşımada OA bastırılmalı');
  // Goblini tekrar P1'in yanına (150, 100) koy ve committedX'i silerek ara sürükleme paketlerini simüle et
  h.state.markers.goblin_1.x = 150;
  h.state.markers.goblin_1.y = 100;
  delete h.state.markers.goblin_1.committedX;
  delete h.state.markers.goblin_1.committedY;

  // 4.c. DM normal combat sürüklemesi (önce ara paketler drop:false, sonra drop:true, deductMovement:true):
  // Oyuncu 1'de ('ask') Fırsat Saldırısı penceresi açılmalı ve oyuncu tarafından onaylanabilmeli!
  await dmSock.handlers.playerMovement({ id: 'goblin_1', x: 200, y: 100 });
  await dmSock.handlers.playerMovement({ id: 'goblin_1', x: 250, y: 100 });
  await dmSock.handlers.playerMovement({ id: 'goblin_1', x: 250, y: 100, drop: true, deductMovement: true, dmFreeMove: false });

  const pendingPrompt = h.state.combatState.pendingReaction;
  assert.ok(pendingPrompt, 'DM normal NPC sürüklemesinde oyuncunun Fırsat Saldırısı (ask) tetiklenmeli');
  assert.equal(pendingPrompt.reactionKey, 'opportunity_attack');
  assert.equal(pendingPrompt.reactorId, 'char_p1');
  assert.equal(pendingPrompt.reactorCharacterId, 'char_p1');
  assert.equal(pendingPrompt.reactorSocketId, 'sock_p1');

  // Oyuncu 1 kendi socket'inden tepkiyi onaylar ('use')
  await p1Sock.handlers.resolveReactionDecision({ reactionId: pendingPrompt.id, decision: 'use' });
  assert.equal(h.state.combatState.pendingReaction, null);
  assert.equal(h.state.combatState.combatants[0].turnResources.reaction.current, 0, 'Oyuncunun 1 Reaction hakkı harcanmalı');

  // 4.d. Reach (2 kare) silahlı Oyuncu 2 ('auto' mod):
  // Goblin 2, 1 kareden (450,100) -> 2 kareye (500,100) gittiğinde hâlâ Reach içinde olduğu için tetiklenmemeli!
  await dmSock.handlers.playerMovement({ id: 'goblin_2', x: 500, y: 100, drop: true, deductMovement: true });
  assert.equal(h.state.combatState.combatants[1].turnResources.reaction.current, 1, '2 kare Reach içindeyken OA tetiklenmemeli');

  // Goblin 2, 2 kareden (500,100) -> 3 kareye (550,100) çıktığında 'auto' Fırsat Saldırısı anında çalışmalı!
  await dmSock.handlers.playerMovement({ id: 'goblin_2', x: 550, y: 100, drop: true, deductMovement: true });
  assert.equal(h.state.combatState.combatants[1].turnResources.reaction.current, 0, '2 kare Reach dışına çıkıldığında auto OA çalışmalı');
  const oaResolvedEv = h.emittedEvents.find(
    e => e.ev === 'reactionResolved' && e.payload?.reactionKey === 'opportunity_attack' && e.payload?.reactorId === 'char_p2'
  );
  assert.ok(oaResolvedEv, 'Reach silahlı oyuncunun otomatik Fırsat Saldırısı çözümlenmeli');
});

test('5. Legacy Supabase Tablo Koruması: Eski characters ve token_presets tablolarına dokunulmamalı', () => {
  const rootDir = path.join(__dirname, '..');
  const checkedFiles = [
    'lib/conditions.js',
    'lib/reactions.js',
    'lib/game-rules.js',
    'server/combat-engine.js',
    'server/routes/api.js',
    'server/socket-handlers.js',
    'public/js/client/tokens-dnd.js',
    'public/js/client/socket-bootstrap.js',
    'public/js/combat-tracker.js',
    'public/js/attack-panel.js'
  ];

  for (const rel of checkedFiles) {
    const content = fs.readFileSync(path.join(rootDir, rel), 'utf8');
    assert.equal(/\.from\(\s*['"]characters['"]\s*\)/.test(content), false, `${rel} eski characters tablosuna erişmemeli`);
    assert.equal(/\.from\(\s*['"]token_presets['"]\s*\)/.test(content), false, `${rel} eski token_presets tablosuna erişmemeli`);
  }
});
