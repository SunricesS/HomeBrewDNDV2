const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {
  normalizeCustomConditionSpec,
  createCustomConditionInstance,
  computeTurnActionModifiers,
  computeConditionACModifier,
  evaluateAttackConditions,
  evaluateSavingThrow,
  rollDiceExpression
} = require('../lib/conditions');

const {
  computeEffectiveTurnSpeed
} = require('../lib/action-economy');

const {
  ITEM_EFFECT_TRIGGERS,
  normalizeItemEffects,
  normalizeAuraConfig,
  normalizeSkillEffects,
  evaluateTriggeredItemEffects,
  rechargeItemTriggerUsesByRest,
  collectEntityActiveAuras,
  sanitizeAurasForPlayerView,
  rollSimpleDiceExpr
} = require('../lib/item-effects');

const {
  computeActionPreview,
  resolveTargetEffectiveAC,
  resolveTargetSaveModifier
} = require('../lib/combat-preview');

const {
  DEFAULT_BG3_STARTER_ITEMS,
  normalizeBg3ItemRecord,
  createEmptyBg3Equipment
} = require('../lib/game-rules');

const {
  getDynamicSchemaMetadata,
  validateAndNormalizeBundle,
  buildAiSchemaPrompt,
  exportEntityToBundleJson
} = require('../lib/content-importer');

const { createServerState } = require('../server/state');
const { createPersistenceManager } = require('../server/persistence');
const { createCombatEngine } = require('../server/combat-engine');
const {
  createPresetsManager,
  buildAttackPresetDbRecord
} = require('../server/presets');
const {
  sanitizeMarkerForRole,
  sanitizeCombatantForRole
} = require('../server/item-visibility');
const { registerApiRoutes } = require('../server/routes/api');
const { registerSocketHandlers } = require('../server/socket-handlers');

function createHarness() {
  const state = createServerState();
  state.mapGridSettings = { size: 50, width: 2000, height: 1500, snapToGrid: true };

  const vampBlade = normalizeBg3ItemRecord({
    id: 'item_vamp_blade',
    name: 'Kanlı Ayaz Bıçağı',
    item_type: 'weapon',
    rarity: 'very_rare',
    is_player_visible: false,
    weapon_data: { category: 'melee', weaponSubtype: 'shortsword', damageDice: '1d6', damageType: 'piercing', enchantBonus: 1 },
    item_effects: {
      triggeredEffects: [
        {
          id: 'vamp_drain',
          trigger: 'on_hit',
          label: 'Kan Emme',
          maxPerTurn: 1,
          effects: { lifestealPercent: 50 }
        },
        {
          id: 'ice_bloom',
          trigger: 'on_crit',
          label: 'Kritik Buz',
          effects: { spawnSurfaceAtTarget: { surfaceType: 'ice', radiusCells: 1.5, durationRounds: 2 } }
        },
        {
          id: 'on_heal_surge',
          trigger: 'on_heal',
          label: 'İyileşme Akışı',
          effects: { tempHpSelfFlat: 3 }
        }
      ],
      auras: [
        {
          id: 'secret_boss_aura',
          name: 'Gizli Karanlık Halesi',
          radiusCells: 2,
          targetFilter: 'enemies',
          requiresLineOfSight: true,
          triggerOn: ['enter', 'turn_start'],
          visualColor: '#a855f7',
          passiveModifiers: {
            acBonus: -2,
            difficultTerrainForEnemies: true
          },
          onTrigger: {
            saveStat: 'CON',
            saveDc: 14,
            halfDamageOnMiss: true,
            bonusDamage: { dice: '', flat: 6, type: 'necrotic' },
            applyCondition: {
              key: 'frost_mark',
              duration: 2,
              customCondition: {
                name: 'Ayaz Mührü',
                duration: 2,
                acDelta: -1,
                attackDelta: -2,
                saveDelta: -1,
                speedMultiplier: 0.5,
                dotDice: '1d4',
                dotType: 'cold',
                grantsAdvantageAgainst: true
              }
            }
          }
        }
      ]
    }
  });

  state.bg3Items = [
    ...DEFAULT_BG3_STARTER_ITEMS.map(it => normalizeBg3ItemRecord(it)),
    vampBlade
  ];

  const touchedTables = [];
  const charDbRows = {
    char_hero: {
      id: 'char_hero',
      user_id: 'u_hero',
      name: 'Kaelen',
      class_name: 'Fighter',
      level: 5,
      max_hp: 40,
      current_hp: 30,
      hp_current: 30,
      hp_max: 40,
      temp_hp: 0,
      ac: 16,
      speed: 30,
      stats: { str: 16, dex: 14, con: 14, int: 14, wis: 12, cha: 12 },
      saving_throw_proficiencies: ['STR', 'CON'],
      spell_slots: { '1': { current: 2, max: 2 }, '3': { current: 2, max: 2 } },
      inventory: [
        { invId: 'inv_vb', itemId: 'item_vamp_blade', quantity: 1, equippedSlot: null }
      ],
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
          order: () => {
            const p = Promise.resolve({ data: [], error: null });
            p.limit = async () => ({ data: [], error: null });
            return p;
          }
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

  const invokeApi = async (method, urlPath, body = {}, headers = {}) => {
    const handler = method === 'PUT' ? putHandlers[urlPath] : postHandlers[urlPath];
    assert.ok(handler, `Missing handler for ${method} ${urlPath}`);
    let statusCode = 200;
    let jsonPayload = null;
    const req = { body, headers: { 'x-dm-key': 'dm', ...headers }, params: {} };
    const res = {
      status(code) { statusCode = code; return this; },
      json(data) { jsonPayload = data; return this; }
    };
    await handler(req, res);
    return { statusCode, data: jsonPayload };
  };

  const dmSock = makeMockSocket('sock_dm');
  const heroSock = makeMockSocket('sock_hero');
  connListener(dmSock);
  connListener(heroSock);
  state.dmSocketId = 'sock_dm';
  state.players.sock_dm = { id: 'sock_dm', role: 'dm', x: 50, y: 50 };
  state.players.sock_hero = {
    id: 'sock_hero',
    role: 'player',
    x: 100,
    y: 100,
    size: 50,
    character: charDbRows.char_hero,
    activeEffects: []
  };

  return {
    state,
    io,
    combatEngine,
    presets,
    mockSupabase,
    dmSock,
    heroSock,
    globalEmits,
    touchedTables,
    charDbRows,
    invokeApi
  };
}

test('1. Expanded declarative triggers, filters, maxPerTurn, maxPerRest & triggerDepth infinite-loop guard', () => {
  assert.equal(ITEM_EFFECT_TRIGGERS.length, 10);
  ['on_hit', 'on_crit', 'on_damaged', 'on_kill', 'on_miss', 'on_evade', 'turn_start', 'turn_end', 'on_heal', 'on_spell_cast'].forEach(t => {
    assert.ok(ITEM_EFFECT_TRIGGERS.includes(t), `Missing trigger ${t}`);
  });

  const item = normalizeBg3ItemRecord({
    id: 'item_trig_test',
    name: 'Test Yayı',
    item_type: 'weapon',
    item_effects: {
      triggeredEffects: [
        {
          id: 'cold_ranged_exec',
          trigger: 'on_hit',
          filter: { attackCategory: 'ranged', damageType: 'cold', targetHpBelowPercent: 50 },
          maxPerTurn: 2,
          maxPerRest: { count: 2, rest: 'short_rest' },
          effects: { healSelfFlat: 4, restoreBonusAction: true }
        },
        {
          id: 'evade_counter',
          trigger: 'on_evade',
          effects: { applyConditionToSelf: { key: 'blessed', duration: 1 } }
        },
        {
          id: 'turn_start_alias',
          trigger: 'on_turn_start',
          effects: { restoreMovementFt: 10 }
        },
        {
          id: 'turn_end_alias',
          trigger: 'on_turn_end',
          effects: { tempHpSelfFlat: 2 }
        },
        {
          id: 'miss_focus',
          trigger: 'on_miss',
          effects: { cleanseSelfConditions: ['poisoned'] }
        },
        {
          id: 'spell_surge',
          trigger: 'on_spell_cast',
          effects: { restoreAction: true }
        }
      ]
    }
  });

  assert.equal(item.item_effects.triggeredEffects[2].trigger, 'turn_start');
  assert.equal(item.item_effects.triggeredEffects[3].trigger, 'turn_end');

  const entity = {
    inventory: [{ invId: 'i1', itemId: 'item_trig_test', quantity: 1, equippedSlot: 'ranged' }],
    equipment: { ...createEmptyBg3Equipment(), ranged: 'i1' },
    item_ability_uses: {}
  };
  const catalog = [item];

  // Filter mismatch (melee / fire / high HP) blocks trigger
  const missFilter = evaluateTriggeredItemEffects({
    entity,
    trigger: 'on_hit',
    context: { attackCategory: 'melee', damageType: 'fire', targetHpAfter: 80, targetMaxHp: 100 },
    itemsCatalog: catalog
  });
  assert.equal(missFilter.triggered.length, 0);

  // Filter match + maxPerTurn=2 + maxPerRest=2
  const turnTracker = new Map();
  const restUses = {};
  const ctxMatch = { attackCategory: 'ranged', damageType: 'cold', targetHpAfter: 30, targetMaxHp: 100 };

  const t1 = evaluateTriggeredItemEffects({ entity, trigger: 'on_hit', context: ctxMatch, itemsCatalog: catalog, oncePerTurnUsed: turnTracker, restUsesMap: restUses });
  assert.equal(t1.triggered.length, 1);
  t1.consumedRestKeys.forEach(k => { restUses[k] = (restUses[k] || 0) + 1; });

  const t2 = evaluateTriggeredItemEffects({ entity, trigger: 'on_hit', context: ctxMatch, itemsCatalog: catalog, oncePerTurnUsed: turnTracker, restUsesMap: restUses });
  assert.equal(t2.triggered.length, 1);
  t2.consumedRestKeys.forEach(k => { restUses[k] = (restUses[k] || 0) + 1; });

  // 3rd attempt in same turn blocked by maxPerTurn: 2
  const t3 = evaluateTriggeredItemEffects({ entity, trigger: 'on_hit', context: ctxMatch, itemsCatalog: catalog, oncePerTurnUsed: turnTracker, restUsesMap: restUses });
  assert.equal(t3.triggered.length, 0);

  // New turn, but maxPerRest (2/2 exhausted) still blocks!
  const tNewTurn = evaluateTriggeredItemEffects({ entity, trigger: 'on_hit', context: ctxMatch, itemsCatalog: catalog, oncePerTurnUsed: new Map(), restUsesMap: restUses });
  assert.equal(tNewTurn.triggered.length, 0);

  // Short rest recharges short_rest triggers
  const afterShort = rechargeItemTriggerUsesByRest(restUses, entity, catalog, 'short_rest');
  const tAfterRest = evaluateTriggeredItemEffects({ entity, trigger: 'on_hit', context: ctxMatch, itemsCatalog: catalog, oncePerTurnUsed: new Map(), restUsesMap: afterShort });
  assert.equal(tAfterRest.triggered.length, 1);

  // Infinite loop guard: triggerDepth >= 1 blocks even on_evade / on_miss / on_heal
  const blockedDepth = evaluateTriggeredItemEffects({
    entity,
    trigger: 'on_evade',
    context: { triggerDepth: 1 },
    itemsCatalog: catalog
  });
  assert.equal(blockedDepth.triggered.length, 0);
});

test('2. customCondition real mechanics (no double counting) across conditions, action-economy, combat-preview & combat-engine DoT', async () => {
  const customInst = createCustomConditionInstance({
    name: 'Kızıl Lanet',
    duration: 2,
    acDelta: -2,
    attackDelta: -3,
    saveDelta: -2,
    speedMultiplier: 0.5,
    dotDice: '1d4',
    dotType: 'necrotic',
    grantsAdvantageOnAttack: false,
    grantsAdvantageAgainst: true
  });
  assert.ok(customInst);
  assert.equal(customInst.isCustomCondition, true);
  assert.equal(customInst.tickTiming, 'turn_start');

  // AC delta applied exactly once (-2, not -4)
  const acMod = computeConditionACModifier({ dex: 14 }, [customInst]);
  assert.equal(acMod.acModifier, -2);

  // Speed multiplier applied exactly once (0.5x)
  const turnMod = computeTurnActionModifiers([customInst]);
  assert.equal(turnMod.movementMultiplier, 0.5);
  const speedEff = computeEffectiveTurnSpeed({ speed: 30 }, [customInst]);
  assert.equal(speedEff, 15);

  // Attack delta & Advantage against target
  const atkEvalAttacker = evaluateAttackConditions({ attackerEffects: [customInst], targetEffects: [] });
  assert.equal(atkEvalAttacker.attackFlatBonus, -3);
  const atkEvalIncoming = evaluateAttackConditions({ attackerEffects: [], targetEffects: [customInst] });
  assert.equal(atkEvalIncoming.hasConditionAdvantage, true);

  // Save delta applied exactly once (-2)
  const saveEval = evaluateSavingThrow({ targetEffects: [customInst], ability: 'dex' });
  assert.equal(saveEval.saveFlatBonus, -2);
  assert.equal(saveEval.bonusTotal, -2);

  // combat-preview incorporates customCondition attackDelta, saveDelta, acDelta, grantsAdvantageAgainst
  const prevWithCustom = computeActionPreview({
    attacker: { level: 5, str: 16, activeEffects: [customInst] },
    target: { level: 5, ac: 15, ac_override: 15, dex: 12, activeEffects: [customInst] },
    action: { attackType: 'physical', stat: 'STR', damageDice: '1d8', damageType: 'slashing' },
    distanceCells: 1
  });
  // Attacker has +3(STR)+3(Prof)-3(attackDelta)=+3; Target has 15-2(acDelta)=13 AC; Target grants Adv
  assert.equal(prevWithCustom.attackBonus, 3);
  assert.equal(prevWithCustom.targetAC, 13);
  assert.equal(prevWithCustom.advantageState, 'advantage');

  // Server combat-engine applies dotDice/dotType at turn_start and emits combatLogEntry
  const h = createHarness();
  h.state.markers.m_dot = { id: 'm_dot', name: 'DoT Hedefi', objectType: 'creature', hp: 20, maxHp: 20, ac: 12, x: 200, y: 200, size: 50, activeEffects: [customInst] };
  const combatant = { id: 'm_dot', name: 'DoT Hedefi', isMarker: true, hpCurrent: 20, hpMax: 20, activeEffects: [customInst] };
  h.state.combatState.active = true;
  h.state.combatState.combatants = [combatant];

  await h.combatEngine.processCombatantTurnStart(combatant);
  assert.ok(h.state.markers.m_dot.hp < 20 && h.state.markers.m_dot.hp >= 16, `Expected necrotic DoT 1d4 on 20 HP, got ${h.state.markers.m_dot.hp}`);
  const dotLog = h.globalEmits.find(e => e.ev === 'combatLogEntry' && /Kızıl Lanet/i.test(e.payload?.summary || ''));
  assert.ok(dotLog, 'Expected structured Combat Log entry for customCondition dotDice');
});

test('3. Forced displacement (push/pull) & Safe Teleport: walls, alive tokens, >=15ft fall+prone, surface on_enter, ZERO OA', async () => {
  const h = createHarness();
  h.state.fogState = {
    enabled: false,
    refWidth: 2000,
    refHeight: 1500,
    walls: [
      { id: 'w1', x1: 350, y1: 0, x2: 350, y2: 500, isOpen: false }
    ],
    elevationZones: [
      { id: 'ledge_1', elevationFt: 20, points: [{ x: 400, y: 400 }, { x: 600, y: 400 }, { x: 600, y: 600 }, { x: 400, y: 600 }] }
    ]
  };

  // Hostile ally watching m_tgt to verify ZERO Opportunity Attacks trigger on forced push or teleport!
  h.state.markers.m_src = { id: 'm_src', name: 'İtici', hp: 30, maxHp: 30, ac: 14, x: 150, y: 150, size: 50, isAlly: true };
  h.state.markers.m_tgt = { id: 'm_tgt', name: 'Hedef', hp: 30, maxHp: 30, ac: 12, x: 250, y: 150, size: 50, isEnemy: true };
  h.state.markers.m_watcher = { id: 'm_watcher', name: 'Gözcü', hp: 30, maxHp: 30, ac: 14, x: 250, y: 200, size: 50, isAlly: true, max_reactions: 1 };
  h.state.combatState.active = true;
  h.state.combatState.combatants = [
    { id: 'm_src', name: 'İtici', isMarker: true, hpCurrent: 30, hpMax: 30, isAlly: true, turnResources: { reaction: { current: 1, max: 1 } } },
    { id: 'm_tgt', name: 'Hedef', isMarker: true, hpCurrent: 30, hpMax: 30, isEnemy: true, turnResources: { reaction: { current: 1, max: 1 } } },
    { id: 'm_watcher', name: 'Gözcü', isMarker: true, hpCurrent: 30, hpMax: 30, isAlly: true, turnResources: { reaction: { current: 1, max: 1 } } }
  ];

  // A. Push 4 cells east -> wall at x=350 stops target before x=350, zero OA triggered!
  const pushWall = await h.combatEngine.applyForcedTokenDisplacement({
    sourceType: 'marker',
    sourceId: 'm_src',
    targetType: 'marker',
    targetId: 'm_tgt',
    direction: 'push',
    cells: 4,
    reason: 'Fırtına İtmesi'
  });
  assert.equal(pushWall.moved, true);
  assert.equal(pushWall.blockedByWall, true);
  assert.ok(h.state.markers.m_tgt.x + 50 <= 355, `Target should stop before wall x=350, got x=${h.state.markers.m_tgt.x}`);
  const oaReactions = h.globalEmits.filter(e => e.ev === 'reactionPrompt' || (e.ev === 'logMessage' && /Fırsat Saldırısı/i.test(e.payload?.message || '')));
  assert.equal(oaReactions.length, 0, 'Forced push MUST NOT trigger Opportunity Attacks');

  // B. Push off 20 ft ledge onto fire surface -> fall damage + prone + surface on_enter + zero OA
  h.state.markers.surf_fire = {
    id: 'surf_fire',
    name: 'Ateş Yüzeyi',
    objectType: 'terrain',
    x: 600,
    y: 450,
    width: 150,
    height: 150,
    elevationFt: 0,
    objectConfig: {
      surfaceType: 'fire',
      x: 675,
      y: 525,
      radiusPx: 80,
      damageExpr: '1d4',
      damageType: 'fire',
      elevationFt: 0,
      triggerMode: 'on_enter'
    }
  };
  h.state.markers.m_src2 = { id: 'm_src2', name: 'Yüksek İtici', hp: 30, maxHp: 30, ac: 14, x: 450, y: 500, size: 50, altitude: 20, isAlly: true };
  h.state.markers.m_ledge = { id: 'm_ledge', name: 'Kenardaki Düşman', hp: 40, maxHp: 40, ac: 12, x: 550, y: 500, size: 50, altitude: 20, isEnemy: true, activeEffects: [] };
  h.state.combatState.combatants.push({ id: 'm_ledge', name: 'Kenardaki Düşman', isMarker: true, hpCurrent: 40, hpMax: 40, isEnemy: true, altitude: 20, activeEffects: [] });

  const ledgePush = await h.combatEngine.applyForcedTokenDisplacement({
    sourceType: 'marker',
    sourceId: 'm_src2',
    targetType: 'marker',
    targetId: 'm_ledge',
    direction: 'push',
    cells: 2,
    reason: 'Uçurum İtmesi'
  });
  assert.equal(ledgePush.moved, true);
  assert.equal(ledgePush.fallApplied, true);
  assert.equal(h.state.markers.m_ledge.altitude, 0);
  assert.ok(h.state.markers.m_ledge.hp < 40, 'Target pushed >=15ft should take fall damage + fire surface damage');
  assert.ok((h.state.markers.m_ledge.activeEffects || []).some(e => e.key === 'prone'), 'Target should become prone after >=15ft fall');

  // C. Safe Teleport: rejects occupied destination, seats on ledge elevation when valid, zero OA
  h.state.markers.m_blocker = { id: 'm_blocker', name: 'Engel', hp: 20, maxHp: 20, ac: 12, x: 450, y: 450, size: 50, altitude: 20 };
  const tpBlocked = await h.combatEngine.applySafeTeleport({
    actorType: 'marker',
    actorId: 'm_src2',
    targetX: 450,
    targetY: 450,
    maxRangeCells: 10
  });
  assert.equal(tpBlocked.teleported, false);
  assert.equal(tpBlocked.reason, 'occupied_destination');

  // Teleport from ground (0ft) up onto unoccupied 20ft ledge
  h.state.markers.m_tp_actor = { id: 'm_tp_actor', name: 'Işınlanan', hp: 30, maxHp: 30, ac: 14, x: 250, y: 450, size: 50, altitude: 0 };
  const tpOk = await h.combatEngine.applySafeTeleport({
    actorType: 'marker',
    actorId: 'm_tp_actor',
    targetX: 500,
    targetY: 450,
    maxRangeCells: 10,
    reason: 'Fırtına Adımı'
  });
  assert.equal(tpOk.teleported, true);
  assert.equal(h.state.markers.m_tp_actor.altitude, 20, 'Teleport onto 20ft elevationZone should seat at altitude 20');
  const oaAfterTp = h.globalEmits.filter(e =>
    e.ev === 'reactionPrompt' ||
    (e.ev === 'logMessage' && /Fırsat Saldırısı/i.test(e.payload?.message || '') && !/tetiklemez/i.test(e.payload?.message || ''))
  );
  assert.equal(oaAfterTp.length, 0, 'Safe teleport MUST NOT trigger Opportunity Attacks');
});

test('4. 3D Aura Engine: LoE wall blocking, passiveModifiers in preview, 2x difficult terrain cap, 1x/turn on_enter, concentration unlink, anti-spoiler', async () => {
  const h = createHarness();
  const bossAuras = [
    {
      id: 'boss_aura',
      name: 'Korkunç Gizli Halesi',
      radiusCells: 3,
      targetFilter: 'enemies',
      requiresLineOfSight: true,
      triggerOn: ['enter', 'turn_start'],
      visualColor: '#ef4444',
      passiveModifiers: { acBonus: -2, saveBonus: -1, difficultTerrainForEnemies: true },
      onTrigger: { saveStat: 'CON', saveDc: 15, bonusDamage: { dice: '', flat: 5, type: 'necrotic' } }
    }
  ];

  h.state.markers.m_boss = {
    id: 'm_boss',
    name: 'Vampir Lordu',
    hp: 100,
    maxHp: 100,
    ac: 18,
    x: 100,
    y: 100,
    size: 50,
    isEnemy: true,
    inventory: [{ invId: 'inv_vb', itemId: 'item_vamp_blade', quantity: 1, equippedSlot: 'mainHand' }],
    equipment: { ...createEmptyBg3Equipment(), mainHand: 'inv_vb' }
  };

  // Player within 1.5 cells (x=150, y=100) — clear LoE
  h.state.players.sock_hero.x = 150;
  h.state.players.sock_hero.y = 100;
  h.state.players.sock_hero.committedX = 150;
  h.state.players.sock_hero.committedY = 100;
  h.combatEngine.syncAllActiveAuraSummaries();

  const heroChar = h.state.players.sock_hero.character;
  assert.equal(heroChar.activeAuraModifiers.acBonus, -2);
  assert.equal(heroChar.activeAuraModifiers.difficultTerrainForEnemies, true);

  // Preview reflects aura passive AC bonus (-2) cleanly
  const acFromPreview = resolveTargetEffectiveAC(heroChar, h.state.bg3Items);
  assert.equal(acFromPreview, 14, 'Hero AC 16 with -2 aura modifier should preview as 14 AC');

  // Anti-spoiler: boss marker sanitized for player hides secret item aura name/ID, keeps color & radius & modifiers
  const sanitizedBoss = sanitizeMarkerForRole(h.state.markers.m_boss, false);
  assert.ok(Array.isArray(sanitizedBoss.activeAuras) && sanitizedBoss.activeAuras.length === 1);
  assert.equal(sanitizedBoss.activeAuras[0].name, 'Aura');
  assert.notEqual(sanitizedBoss.activeAuras[0].id, 'secret_boss_aura');
  assert.equal(sanitizedBoss.activeAuras[0].isHiddenSource, true);

  // Difficult terrain cap: aura difficultTerrain + surface difficultTerrain MUST NOT exceed 2x
  h.state.markers.surf_web = {
    id: 'surf_web',
    name: 'Zorlu Bataklık',
    objectType: 'terrain',
    x: 100,
    y: 50,
    width: 250,
    height: 150,
    elevationFt: 0,
    objectConfig: {
      surfaceType: 'custom',
      difficultTerrain: true,
      appliedCondition: null,
      damageExpr: '',
      x: 225,
      y: 125,
      radiusPx: 120,
      points: [{ x: 100, y: 50 }, { x: 350, y: 50 }, { x: 350, y: 200 }, { x: 100, y: 200 }]
    }
  };
  h.state.combatState.active = true;
  h.state.combatState.combatants = [
    { id: 'sock_hero', characterId: 'char_hero', name: 'Kaelen', isMarker: false, hpCurrent: 30, hpMax: 40, turnResources: { movement: { current: 30, max: 30 }, action: { current: 1, max: 1 }, bonusAction: { current: 1, max: 1 }, reaction: { current: 1, max: 1 } } }
  ];
  h.state.combatState.currentTurnIndex = 0;

  // Move 2 cells (10ft raw) inside web + enemy difficult aura -> capped at 2x = 20ft (not 40ft!)
  await h.heroSock.handlers.playerMovement({ id: 'sock_hero', x: 250, y: 100, drop: true });
  const heroComb = h.state.combatState.combatants[0];
  assert.equal(heroComb.turnResources.movement.current, 10, '10ft move through overlapping aura + web difficult terrain must cost 20ft (2x cap, remaining 10ft)');

  // Closed wall blocks LoE -> passiveModifiers clear
  h.state.fogState = { enabled: false, refWidth: 2000, refHeight: 1500, walls: [{ id: 'w_block', x1: 140, y1: 0, x2: 140, y2: 400, isOpen: false }] };
  h.combatEngine.syncAllActiveAuraSummaries();
  assert.equal(heroChar.activeAuraModifiers.acBonus, 0, 'Closed wall must block enemy aura LoE');

  // Open wall + place hero at x=200 (2 cells from m_boss) & test 1x/turn on_enter dedup
  h.state.fogState.walls = [];
  h.state.players.sock_hero.x = 200;
  h.state.players.sock_hero.y = 100;
  h.state.combatState._auraEnteredTurnMap = {};
  const hpBeforeMove = heroChar.current_hp;
  await h.combatEngine.processAurasForTokenMove('character', 'char_hero');
  const hpAfterFirstEnter = heroChar.current_hp;
  assert.ok(hpAfterFirstEnter < hpBeforeMove, 'Entering enemy necrotic aura should trigger onTrigger damage once');
  await h.combatEngine.processAurasForTokenMove('character', 'char_hero');
  assert.equal(heroChar.current_hp, hpAfterFirstEnter, 'Second enter in same turn must NOT re-trigger aura on_enter');

  // Concentration-linked skill aura removed on breakConcentration
  const conc = h.combatEngine.startConcentration({ casterType: 'character', casterId: 'char_hero', spellName: 'Spirit Guardians' });
  h.combatEngine.grantTokenAura({
    ownerType: 'character',
    ownerId: 'char_hero',
    auraConfig: bossAuras[0],
    durationRounds: 10,
    requiresConcentration: true,
    linkedConcentrationId: conc.id,
    spellName: 'Spirit Guardians'
  });
  assert.ok(heroChar.grantedAuras.length === 1);
  h.combatEngine.breakConcentration('character', 'char_hero', { reason: 'Test' });
  assert.equal(heroChar.grantedAuras.length, 0, 'Concentration break must remove concentration-linked grantedAura');
});

test('5. skillEffects: hpCost, requiresTargetCondition, lifestealPercent, teleportToTarget, chainBounce (single batch), onFailSaveEffects & onKillEffects', async () => {
  const h = createHarness();
  const specialPreset = {
    id: 'atk_blood_lightning',
    name: 'Kan Yıldırımı',
    stat: 'INT',
    attackType: 'spell',
    actionNature: 'damage',
    actionCost: 'action',
    targetType: 'single',
    rangeCells: 12,
    saveStat: 'DEX',
    dicePools: { phys: {}, elem1: {}, elem2: {} },
    skillEffects: {
      hpCost: 10,
      requiresTargetCondition: 'bleeding',
      teleportToTarget: { mode: 'after_hit', rangeCells: 8 },
      chainBounce: { maxBounces: 2, bounceRangeCells: 4, damageMultiplierPerBounce: 0.5, damageType: 'lightning' },
      onHitEffects: { lifestealPercent: 50 },
      onFailSaveEffects: { pushCells: 1 },
      onKillEffects: { tempHpSelfFlat: 6, restoreMovementFt: 15 }
    }
  };
  h.state.attackPresets.push(specialPreset);

  h.state.players.sock_hero.x = 100;
  h.state.players.sock_hero.y = 100;
  h.state.players.sock_hero.character.current_hp = 8; // <= hpCost (10) -> blocked!
  h.state.markers.m_e1 = { id: 'm_e1', name: 'Düşman 1', hp: 10, maxHp: 10, ac: 10, x: 250, y: 100, size: 50, isEnemy: true, activeEffects: [] };
  h.state.markers.m_e2 = { id: 'm_e2', name: 'Düşman 2', hp: 20, maxHp: 20, ac: 10, x: 350, y: 100, size: 50, isEnemy: true, activeEffects: [] };
  h.state.markers.m_e3 = { id: 'm_e3', name: 'Düşman 3', hp: 20, maxHp: 20, ac: 10, x: 450, y: 100, size: 50, isEnemy: true, activeEffects: [] };

  // A. combat-preview blocks insufficient hpCost
  const prevHpBlock = computeActionPreview({
    attacker: h.state.players.sock_hero.character,
    target: h.state.markers.m_e1,
    action: specialPreset,
    distanceCells: 3
  });
  assert.equal(prevHpBlock.status, 'blocked');
  assert.equal(prevHpBlock.reasonCode, 'insufficient_hp_cost');

  const apiHpBlock = await h.invokeApi('POST', '/api/combat/attack', {
    attacker: { type: 'character', id: 'char_hero' },
    target: { type: 'marker', id: 'm_e1' },
    presetId: 'atk_blood_lightning',
    targetAC: 10
  });
  assert.equal(apiHpBlock.statusCode, 400);
  assert.equal(apiHpBlock.data.reasonCode, 'insufficient_hp_cost');

  // Raise HP > hpCost -> now requiresTargetCondition ('bleeding') blocks both preview and API!
  h.state.players.sock_hero.character.current_hp = 25;
  const prevCondBlock = computeActionPreview({
    attacker: h.state.players.sock_hero.character,
    target: h.state.markers.m_e1,
    action: specialPreset,
    distanceCells: 3
  });
  assert.equal(prevCondBlock.status, 'blocked');
  assert.equal(prevCondBlock.reasonCode, 'requires_target_condition');

  const apiCondBlock = await h.invokeApi('POST', '/api/combat/attack', {
    attacker: { type: 'character', id: 'char_hero' },
    target: { type: 'marker', id: 'm_e1' },
    presetId: 'atk_blood_lightning',
    targetAC: 10
  });
  assert.equal(apiCondBlock.statusCode, 400);
  assert.equal(apiCondBlock.data.reasonCode, 'requires_target_condition');

  // Apply bleeding to target -> preview & attack pass, then apply-batch runs hpCost (-10 -> 15), 10 dmg kills m_e1, +5 lifesteal (20), +6 tempHp, teleport after_hit, push, and chainBounce hits m_e2 (5) -> m_e3 (2) in ONE combatImpactBatch!
  h.combatEngine.applyStatusEffectToTarget('marker', 'm_e1', { key: 'bleeding', duration: 2 });
  h.globalEmits.length = 0;

  const batchRes = await h.invokeApi('POST', '/api/combat/apply-batch', {
    attackerType: 'character',
    attackerId: 'char_hero',
    presetId: 'atk_blood_lightning',
    deliveryType: 'projectile',
    targets: [
      {
        targetType: 'marker',
        targetId: 'm_e1',
        damage: 10,
        attackType: 'spell',
        damageType: 'lightning',
        saveAbility: 'DEX',
        saveFailed: true
      }
    ]
  });
  assert.equal(batchRes.statusCode, 200);
  assert.equal(h.state.markers.m_e1.hp, 0, 'Primary target killed');
  assert.equal(h.state.markers.m_e2.hp, 15, 'Chain bounce 1 deals floor(10*0.5)=5 dmg');
  assert.equal(h.state.markers.m_e3.hp, 18, 'Chain bounce 2 deals floor(5*0.5)=2 dmg');
  // Hero started at 25 -> -10 hpCost = 15 -> +5 lifesteal (floor(10*0.5)) = 20 HP, plus +6 temp_hp from onKillEffects!
  assert.equal(h.state.players.sock_hero.character.current_hp, 20);
  assert.equal(h.state.players.sock_hero.character.temp_hp, 6);
  // Hero teleported near m_e1 (around x~250) without triggering OA
  assert.ok(h.state.players.sock_hero.x >= 180, `Hero should teleport toward m_e1, got x=${h.state.players.sock_hero.x}`);

  const batchEmits = h.globalEmits.filter(e => e.ev === 'combatImpactBatch');
  assert.equal(batchEmits.length, 1, 'Chain bounce must bundle all hits into ONE combatImpactBatch');
  assert.equal(batchEmits[0].payload.targets.length, 3, 'Batch should include primary target + 2 chain bounces');
});

test('6. AI Importer schema, prompt, preset dice_pools._meta.skillEffects round-trip & Legacy Supabase table protection', async () => {
  const meta = getDynamicSchemaMetadata();
  assert.ok(meta.itemTriggers.includes('on_evade'));
  assert.ok(meta.itemTriggers.includes('on_spell_cast'));
  assert.ok(meta.auraTargetFilters.includes('enemies'));

  const prompt = buildAiSchemaPrompt('full_bundle');
  assert.ok(prompt.includes('auras'), 'AI prompt must document item_effects.auras');
  assert.ok(prompt.includes('skillEffects'), 'AI prompt must document skillEffects');
  assert.ok(prompt.includes('customCondition'), 'AI prompt must document customCondition');

  const bundle = {
    items: [
      {
        name: 'Ayaz Halesi Zırhı',
        item_type: 'armor',
        rarity: 'rare',
        armor_data: { armorType: 'medium', baseAC: 15, maxDexBonus: 2 },
        item_effects: {
          triggeredEffects: [
            {
              trigger: 'on_crit',
              maxPerTurn: 1,
              effects: {
                applyCondition: {
                  key: 'custom_frost',
                  duration: 2,
                  saveStat: 'CON',
                  saveDc: 14,
                  customCondition: { name: 'Donmuş Damar', duration: 2, speedMultiplier: 0.5, dotDice: '1d4', dotType: 'cold' }
                }
              }
            }
          ],
          auras: [
            {
              id: 'frost_ring',
              name: 'Ayaz Çemberi',
              radiusCells: 1.5,
              targetFilter: 'enemies',
              triggerOn: ['enter', 'turn_start'],
              passiveModifiers: { difficultTerrainForEnemies: true },
              onTrigger: { saveStat: 'CON', saveDc: 13, bonusDamage: { dice: '1d4', type: 'cold' } }
            }
          ]
        }
      }
    ],
    presets: [
      {
        name: 'Kan Sıçraması',
        attackType: 'spell',
        stat: 'CHA',
        saveStat: 'CON',
        baseSpellLevel: 2,
        consumesSpellSlot: true,
        damageDice: '3d6',
        damageType: 'necrotic',
        skillEffects: {
          hpCost: 5,
          requiresTargetCondition: 'bleeding',
          chainBounce: { maxBounces: 2, bounceRangeCells: 3, damageMultiplierPerBounce: 0.5 },
          onHitEffects: { lifestealPercent: 50, pushCells: 1 },
          onKillEffects: { tempHpSelfFlat: 5 }
        }
      }
    ]
  };

  const val = validateAndNormalizeBundle(bundle);
  assert.equal(val.items[0].errors.length, 0);
  assert.equal(val.presets[0].errors.length, 0);
  assert.equal(val.items[0].normalized.item_effects.auras.length, 1);
  assert.equal(val.items[0].normalized.item_effects.triggeredEffects[0].effects.applyCondition.saveAbility, 'CON');
  assert.equal(val.presets[0].normalized.skillEffects.hpCost, 5);

  // DB Record round-trip (dice_pools._meta.skillEffects -> restoreAttackPresets) with ZERO SQL changes
  const dbRec = buildAttackPresetDbRecord({ ...val.presets[0].normalized, id: 'atk_roundtrip_test' });
  assert.ok(dbRec.dice_pools._meta.skillEffects);
  assert.equal(dbRec.dice_pools._meta.skillEffects.hpCost, 5);
  assert.equal(dbRec.dice_pools._meta.skillEffects.chainBounce.maxBounces, 2);

  // Export round-trip keeps skillEffects and auras
  const exportedPreset = JSON.parse(exportEntityToBundleJson('preset', val.presets[0].normalized));
  assert.equal(exportedPreset.presets[0].skillEffects.hpCost, 5);
  const exportedItem = JSON.parse(exportEntityToBundleJson('item', val.items[0].normalized));
  assert.equal(exportedItem.items[0].item_effects.auras.length, 1);

  // Legacy Supabase table protection guard
  const h = createHarness();
  await h.presets.restoreAttackPresets();
  assert.ok(!h.touchedTables.includes('characters'), 'Legacy public.characters must NEVER be touched');
  assert.ok(!h.touchedTables.includes('token_presets'), 'Legacy public.token_presets must NEVER be touched');
  const allCode = fs.readFileSync(path.join(__dirname, '..', 'server', 'combat-engine.js'), 'utf8') +
    fs.readFileSync(path.join(__dirname, '..', 'server', 'presets.js'), 'utf8');
  assert.ok(!/from\(['"]characters['"]\)|from\(['"]token_presets['"]\)/.test(allCode), 'No Supabase queries to legacy tables');
});

test('7. Helm of Steady Mending (1d1), dice parsers, maxPerTurn>1 server counter, healing guards & turn-start priority', async () => {
  // A. Exact dice parser regression checks
  for (let i = 0; i < 100; i++) {
    assert.equal(rollSimpleDiceExpr('1d1').total, 1, '1d1 must ALWAYS roll 1 (never 2)');
    assert.equal(rollDiceExpression('1d1'), 1, 'conditions.rollDiceExpression("1d1") must ALWAYS roll 1');
  }
  const fixedMax = (min, max) => max;
  assert.equal(rollSimpleDiceExpr('d6', fixedMax).total, 6);
  assert.equal(rollSimpleDiceExpr('0d6', fixedMax).total, 0);
  assert.equal(rollSimpleDiceExpr('1d4+1d6+2', fixedMax).total, 12);
  assert.equal(rollSimpleDiceExpr('2d1-1', fixedMax).total, 1);
  assert.equal(rollSimpleDiceExpr('1d1-5', fixedMax).total, 0);
  assert.equal(rollDiceExpression('d6', fixedMax), 6);
  assert.equal(rollDiceExpression('0d6', fixedMax), 0);
  assert.equal(rollDiceExpression('2d1-1', fixedMax), 1);

  // B. Exact user JSON item: Helm of Steady Mending heals exactly +1 HP per turn (never +2)
  const h = createHarness();
  const helm = normalizeBg3ItemRecord({
    id: 'item_helm_steady_mending',
    name: 'Helm of Steady Mending',
    item_type: 'accessory',
    slot_hint: 'cloak',
    rarity: 'uncommon',
    is_player_visible: false,
    weight: 3,
    value_gp: 350,
    description: 'A burnished steel helm etched with restorative runes. At the start of each of your turns, you regain 1 hit point.',
    item_effects: {
      triggeredEffects: [
        {
          trigger: 'turn_start',
          label: 'Steady Mending',
          maxPerTurn: 1,
          effects: {
            healSelfDice: '1d1'
          }
        }
      ]
    }
  });
  const onHealCharm = normalizeBg3ItemRecord({
    id: 'item_on_heal_charm',
    name: 'Charm of Vitality',
    item_type: 'accessory',
    item_effects: {
      triggeredEffects: [
        { trigger: 'on_heal', label: 'Vital Pulse', effects: { tempHpSelfFlat: 2 } }
      ]
    }
  });
  const doubleTapGloves = normalizeBg3ItemRecord({
    id: 'item_double_tap',
    name: 'Double Tap Gloves',
    item_type: 'accessory',
    item_effects: {
      triggeredEffects: [
        { trigger: 'on_hit', label: 'Double Pulse', maxPerTurn: 2, effects: { bonusDamageFlat: 1, damageType: 'force' } }
      ]
    }
  });
  h.state.bg3Items.push(helm, onHealCharm, doubleTapGloves);

  h.state.markers.m_helm_npc = {
    id: 'm_helm_npc',
    name: 'Mending Guard',
    objectType: 'creature',
    x: 500,
    y: 500,
    size: 50,
    hp: 10,
    maxHp: 13,
    tempHp: 0,
    ac: 14,
    stats: { str: 12, dex: 10, con: 14, int: 10, wis: 10, cha: 10 },
    savingThrowProficiencies: ['CON'],
    inventory: [
      { invId: 'inv_helm', itemId: 'item_helm_steady_mending', quantity: 1, equippedSlot: 'cloak' },
      { invId: 'inv_charm', itemId: 'item_on_heal_charm', quantity: 1, equippedSlot: 'amulet' },
      { invId: 'inv_dtap', itemId: 'item_double_tap', quantity: 1, equippedSlot: 'ring1' }
    ],
    equipment: { ...createEmptyBg3Equipment(), cloak: 'inv_helm', amulet: 'inv_charm', ring1: 'inv_dtap' },
    activeEffects: [],
    grantedAuras: []
  };

  const comb = {
    id: 'm_helm_npc',
    name: 'Mending Guard',
    isMarker: true,
    hpCurrent: 10,
    hpMax: 13,
    tempHp: 0,
    speed: 30,
    max_actions: 1,
    max_bonus_actions: 1,
    max_reactions: 1,
    activeEffects: [],
    turnResources: null
  };
  h.state.combatState = { active: true, round: 1, currentTurnIndex: 0, combatants: [comb] };

  // Turn 1..3: 10 -> 11 -> 12 -> 13 (strictly +1 each turn)
  for (let turn = 1; turn <= 3; turn++) {
    h.globalEmits.length = 0;
    await h.combatEngine.processCombatantTurnStart(comb);
    assert.equal(h.state.markers.m_helm_npc.hp, 10 + turn, `Turn ${turn} must heal exactly +1 HP`);
    const healEmits = h.globalEmits.filter(e => e.ev === 'combatHealImpact' && e.payload.targetId === 'm_helm_npc');
    assert.equal(healEmits.length, 1);
    assert.equal(healEmits[0].payload.heal, 1);
  }

  // Turn 4 at FULL HP (13/13): must NOT emit combatHealImpact or trigger on_heal temp HP
  h.state.markers.m_helm_npc.tempHp = 0;
  h.globalEmits.length = 0;
  await h.combatEngine.processCombatantTurnStart(comb);
  assert.equal(h.state.markers.m_helm_npc.hp, 13);
  assert.equal(h.globalEmits.filter(e => e.ev === 'combatHealImpact' && e.payload.targetId === 'm_helm_npc').length, 0);
  assert.equal(h.state.markers.m_helm_npc.tempHp, 0, 'Full HP must not trigger false on_heal');

  // C. DM reset_turn refreshes resources without re-triggering Helm of Steady Mending
  h.state.markers.m_helm_npc.hp = 10;
  comb.hpCurrent = 10;
  h.dmSock.handlers['dmAdjustTurnResources']({ combatantId: 'm_helm_npc', mode: 'reset_turn' });
  assert.equal(h.state.markers.m_helm_npc.hp, 10, 'DM reset_turn must NOT fire turn_start heal');
  assert.equal(comb.turnResources.action.current, 1);

  // D. Server-side maxPerTurn: 2 fires exactly twice and blocks the 3rd attempt
  const r1 = await h.combatEngine.executeTriggeredItemActions({ actorType: 'marker', actorId: 'm_helm_npc', trigger: 'on_hit', context: { deferDamageToCaller: true } });
  const r2 = await h.combatEngine.executeTriggeredItemActions({ actorType: 'marker', actorId: 'm_helm_npc', trigger: 'on_hit', context: { deferDamageToCaller: true } });
  const r3 = await h.combatEngine.executeTriggeredItemActions({ actorType: 'marker', actorId: 'm_helm_npc', trigger: 'on_hit', context: { deferDamageToCaller: true } });
  assert.equal(r1.triggered.length, 1);
  assert.equal(r2.triggered.length, 1);
  assert.equal(r3.triggered.length, 0, '3rd trigger in same turn must be blocked by maxPerTurn: 2');

  // E. preventHealing blocks atomic heal; DEAD entity cannot be auto-resurrected
  h.state.markers.m_helm_npc.hp = 8;
  h.state.markers.m_helm_npc.activeEffects = [{ id: 'eff_no_heal', key: 'bone_chilled', name: 'Bone Chilled', effects: { preventHealing: true } }];
  await h.combatEngine.processCombatantTurnStart(comb);
  assert.equal(h.state.markers.m_helm_npc.hp, 8, 'preventHealing must block turn_start heal');

  h.state.markers.m_helm_npc.activeEffects = [];
  h.state.markers.m_helm_npc.hp = 0;
  h.state.markers.m_helm_npc.death_saves = { status: 'dead', successes: 0, failures: 3 };
  h.state.markers.m_helm_npc.deathSaves = { status: 'dead', successes: 0, failures: 3 };
  h.state.markers.m_helm_npc.isDead = true;
  comb.hpCurrent = 0;
  comb.isDead = true;
  await h.combatEngine.executeAtomicEffectsBundle({
    actorType: 'marker',
    actorId: 'm_helm_npc',
    effects: { heal: { flat: 5 } },
    sourceLabel: 'Test Heal'
  });
  assert.equal(h.state.markers.m_helm_npc.hp, 0, 'Dead entity must NOT be auto-resurrected by atomic heal');

  // F. Turn-start priority: lethal DoT kills NPC BEFORE Helm of Steady Mending; stunned constrains turnResources
  h.state.markers.m_helm_npc.hp = 1;
  h.state.markers.m_helm_npc.death_saves = { status: 'alive', successes: 0, failures: 0 };
  h.state.markers.m_helm_npc.deathSaves = { status: 'alive', successes: 0, failures: 0 };
  h.state.markers.m_helm_npc.isDead = false;
  comb.hpCurrent = 1;
  comb.isDead = false;
  h.state.markers.m_helm_npc.activeEffects = [
    { id: 'eff_lethal_dot', key: 'burning', name: 'Inferno', tickTiming: 'turn_start', effects: { dotDamage: { min: 10, max: 10, type: 'fire' } } }
  ];
  await h.combatEngine.processCombatantTurnStart(comb);
  assert.equal(h.state.markers.m_helm_npc.hp, 0, 'Lethal turn_start DoT must prevent subsequent turn_start heal');
  assert.equal(comb.isDead, true);

  // Stunned turn-start condition constrains turnResources.action to 0
  h.state.markers.m_helm_npc.hp = 10;
  h.state.markers.m_helm_npc.death_saves = { status: 'alive', successes: 0, failures: 0 };
  h.state.markers.m_helm_npc.deathSaves = { status: 'alive', successes: 0, failures: 0 };
  h.state.markers.m_helm_npc.isDead = false;
  comb.hpCurrent = 10;
  comb.isDead = false;
  h.state.markers.m_helm_npc.activeEffects = [
    { id: 'eff_stun', key: 'stunned', name: 'Stunned', effects: { noActions: true, speedZero: true } }
  ];
  await h.combatEngine.processCombatantTurnStart(comb);
  assert.equal(comb.turnResources.action.current, 0, 'Stunned condition must keep action at 0 after turn start');
  assert.equal(comb.turnResources.movement.current, 0, 'Stunned condition must keep movement at 0 after turn start');

  // G. processTurnStartAurasForEntity logs aura expiration ONCE (not 3-4 times)
  h.state.markers.m_helm_npc.activeEffects = [];
  const expAura = { id: 'tmp_aura', name: 'Fleeting Ward', radiusCells: 2, targetFilter: 'allies', durationRounds: 1, remainingRounds: 1 };
  h.state.markers.m_helm_npc.grantedAuras = [{ ...expAura }];
  comb.grantedAuras = [{ ...expAura }];
  h.globalEmits.length = 0;
  await h.combatEngine.processTurnStartAurasForEntity(comb);
  const auraEndLogs = h.globalEmits.filter(e => e.ev === 'logMessage' && /Fleeting Ward.*ended/.test(e.payload?.message || ''));
  assert.equal(auraEndLogs.length, 1, 'Aura expiration log must emit exactly once');

  // H. Silenced caster must NOT trigger on_spell_cast
  const spellTrigItem = normalizeBg3ItemRecord({
    id: 'item_spell_trig',
    name: 'Sigil of Echoes',
    item_type: 'accessory',
    item_effects: {
      triggeredEffects: [
        { trigger: 'on_spell_cast', label: 'Echo Ward', effects: { tempHpSelfFlat: 4 } }
      ]
    }
  });
  h.state.bg3Items.push(spellTrigItem);
  h.charDbRows.char_hero.inventory.push({ invId: 'inv_st', itemId: 'item_spell_trig', quantity: 1, equippedSlot: 'amulet' });
  h.charDbRows.char_hero.equipment.amulet = 'inv_st';
  h.charDbRows.char_hero.temp_hp = 0;
  h.state.players.sock_hero.activeEffects = [{ id: 'eff_sil', key: 'silenced', name: 'Silenced', effects: { silenced: true } }];
  await h.invokeApi('POST', '/api/combat/attack', {
    attacker: { type: 'character', id: 'char_hero' },
    attackerStats: { stat: 14, bonus: 2 },
    target: { type: 'marker', id: 'm_helm_npc' },
    targetAC: 10,
    attackType: 'spell',
    spell: { dice: { d4: 1 }, bonus: 0, damageType: 'force' }
  });
  assert.equal(h.charDbRows.char_hero.temp_hp, 0, 'Silenced caster blocked from casting must NOT fire on_spell_cast');

  // I. Explicit saveFailed: false skips onFailSaveEffects
  h.state.players.sock_hero.activeEffects = [];
  h.state.markers.m_helm_npc.activeEffects = [];
  h.state.attackPresets = [{
    id: 'atk_save_test',
    name: 'Save Check Blast',
    attackType: 'spell',
    saveStat: 'DEX',
    saveDc: 15,
    skillEffects: {
      onFailSaveEffects: {
        applyCondition: { key: 'prone', duration: 2 }
      }
    }
  }];
  await h.invokeApi('POST', '/api/combat/apply-damage', {
    presetId: 'atk_save_test',
    attackerType: 'character',
    attackerId: 'char_hero',
    targetType: 'marker',
    targetId: 'm_helm_npc',
    damage: 3,
    saveStat: 'DEX',
    saveFailed: false,
    halfDamageMiss: false,
    skipReactions: true
  });
  assert.equal(h.state.markers.m_helm_npc.activeEffects.some(e => e.key === 'prone'), false, 'Explicit saveFailed: false must skip onFailSaveEffects');

  // J. Aura saving throw includes effectiveSavingThrows + activeAuraModifiers.saveBonus
  h.state.markers.m_save_owner = {
    id: 'm_save_owner',
    name: 'Aura Caster',
    objectType: 'creature',
    x: 500,
    y: 500,
    size: 50,
    hp: 20,
    maxHp: 20,
    faction: 'enemy',
    stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
    inventory: [],
    equipment: createEmptyBg3Equipment(),
    activeEffects: [],
    grantedAuras: [{
      id: 'dc_save_aura',
      name: 'DC Test Aura',
      radiusCells: 4,
      targetFilter: 'enemies',
      triggerOn: ['turn_start'],
      onTrigger: {
        saveStat: 'STR',
        saveDc: 35,
        applyCondition: { key: 'prone', duration: 1 }
      }
    }]
  };
  h.state.markers.m_ally_ward = {
    id: 'm_ally_ward',
    name: 'Paladin Ward',
    objectType: 'creature',
    x: 550,
    y: 500,
    size: 50,
    hp: 30,
    maxHp: 30,
    faction: 'player',
    stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
    inventory: [],
    equipment: createEmptyBg3Equipment(),
    activeEffects: [],
    grantedAuras: [{
      id: 'ally_save_aura',
      name: 'Aura of Protection',
      radiusCells: 4,
      targetFilter: 'allies',
      passiveModifiers: { saveBonus: 15 }
    }]
  };
  h.charDbRows.char_hero.activeEffects = [];
  h.state.players.sock_hero.activeEffects = [];
  h.state.players.sock_hero.x = 550;
  h.state.players.sock_hero.y = 500;
  h.charDbRows.char_hero.effectiveStats = { effectiveSavingThrows: { STR: 20 } };
  h.state.markers.m_helm_npc.grantedAuras = [];
  await h.combatEngine.processTurnStartAurasForEntity({
    id: 'char_hero',
    characterId: 'char_hero',
    name: 'Kaelen',
    isMarker: false,
    isDead: false
  });
  // Total STR save is d20 + 20 (effectiveSavingThrows) + 15 (activeAuraModifiers from ally aura) >= 36 > DC 35 -> ALWAYS passes
  assert.equal(h.state.players.sock_hero.activeEffects.some(e => e.key === 'prone'), false, 'Aura save must include effectiveSavingThrows + activeAuraModifiers.saveBonus');
});
