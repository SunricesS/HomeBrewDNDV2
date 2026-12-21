const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const uiHelpers = require('../lib/ui-helpers');
const { createPersistenceManager } = require('../server/persistence');
const { createServerState } = require('../server/state');
const { createCombatEngine } = require('../server/combat-engine');
const { registerApiRoutes } = require('../server/routes/api');

test('Phase 2: resolveImpactDelayMs separates melee (0-80ms) from projectile/AoE (150-250ms)', () => {
  const melee = uiHelpers.resolveImpactDelayMs('melee', true);
  assert.ok(melee >= 0 && melee <= 80, `Expected melee delay 0-80ms, got ${melee}`);

  for (const kind of ['aoe', 'ranged_aoe', 'projectile', 'explosion']) {
    const delayed = uiHelpers.resolveImpactDelayMs(kind, true);
    assert.ok(delayed >= 150 && delayed <= 250, `Expected ${kind} delay 150-250ms, got ${delayed}`);
  }

  assert.equal(uiHelpers.resolveImpactDelayMs('aoe', false), 0);
});

test('Phase 2: buildCombatImpactBatch bundles multi-target AoE & preserves 0 HP without truthy coercion', () => {
  const batch = uiHelpers.buildCombatImpactBatch({
    deliveryType: 'aoe',
    vfx: { kind: 'aoe', aoeInfo: { x: 400, y: 300, radius: 150 } },
    targets: [
      { targetType: 'marker', targetId: 'gob_1', damage: 18, oldHp: 15, newHp: 0, maxHp: 15, isCritical: false },
      { targetType: 'character', targetId: 'char_1', damage: 12, oldHp: 30, newHp: 18, maxHp: 30, tempHp: 0 }
    ]
  });

  assert.ok(batch.batchId && batch.batchId.startsWith('cbatch_'));
  assert.equal(batch.impactDelayMs, 200);
  assert.equal(batch.targets.length, 2);
  assert.equal(batch.targets[0].newHp, 0);
  assert.equal(batch.targets[1].newHp, 18);
  assert.equal(batch.targets[1].tempHp, 0);
});

test('Phase 2: truncateBadgeList limits visible badges to max 3 and builds +N overflow tooltip', () => {
  const effects = [
    { icon: '🔥', name: 'Yanıyor', duration: 2 },
    { icon: '🩸', name: 'Kanama', duration: 3 },
    { icon: '⚡', name: 'Şok', duration: 1 },
    { icon: '❄️', name: 'Donmuş', duration: 2 },
    { icon: '☠️', name: 'Zehirli', duration: 4 }
  ];

  const truncated = uiHelpers.truncateBadgeList(effects, 3, (e) => `${e.icon} ${e.name} (${e.duration})`);
  assert.equal(truncated.visible.length, 3);
  assert.equal(truncated.overflowCount, 2);
  assert.match(truncated.overflowTooltip, /Donmuş/);
  assert.match(truncated.overflowTooltip, /Zehirli/);
  assert.ok(!truncated.overflowTooltip.includes('Yanıyor'));
  assert.match(truncated.fullTooltip, /Yanıyor/);

  const exact = uiHelpers.truncateBadgeList(effects.slice(0, 3), 3);
  assert.equal(exact.visible.length, 3);
  assert.equal(exact.overflowCount, 0);
  assert.equal(exact.overflowTooltip, '');
});

test('Phase 2: enqueueToastState caps visible rows at 3, drops oldest on overflow, and groups matching groupKey', () => {
  let queue = [];
  const baseNow = 10000;

  let res = uiHelpers.enqueueToastState(queue, { id: 't1', message: 'Birinci', groupKey: 'g1' }, { maxVisible: 3, now: baseNow });
  queue = res.nextQueue;
  res = uiHelpers.enqueueToastState(queue, { id: 't2', message: 'İkinci', groupKey: 'g2' }, { maxVisible: 3, now: baseNow + 10 });
  queue = res.nextQueue;
  res = uiHelpers.enqueueToastState(queue, { id: 't3', message: 'Üçüncü', groupKey: 'g3' }, { maxVisible: 3, now: baseNow + 20 });
  queue = res.nextQueue;
  assert.equal(queue.length, 3);

  // Aynı groupKey ile gelen bildirim yeni satır eklemez, sayacı artırır
  res = uiHelpers.enqueueToastState(queue, { message: 'İkinci (güncel)', groupKey: 'g2' }, { maxVisible: 3, now: baseNow + 30 });
  queue = res.nextQueue;
  assert.equal(res.updatedExisting, true);
  assert.equal(queue.length, 3);
  const grouped = queue.find(t => t.groupKey === 'g2');
  assert.equal(grouped.count, 2);

  // 4. farklı bildirim geldiğinde en eski (t1) düşer
  res = uiHelpers.enqueueToastState(queue, { id: 't4', message: 'Dördüncü', groupKey: 'g4' }, { maxVisible: 3, now: baseNow + 40 });
  queue = res.nextQueue;
  assert.equal(queue.length, 3);
  assert.deepEqual(res.droppedIds, ['t1']);
  assert.ok(!queue.some(t => t.id === 't1'));

  // Rutin savaş bildirimleri toast olarak bastırılır
  assert.equal(uiHelpers.shouldSuppressRoutineCombatToast('combat_hit'), true);
  assert.equal(uiHelpers.shouldSuppressRoutineCombatToast('dot_tick'), true);
  assert.equal(uiHelpers.shouldSuppressRoutineCombatToast('save_roll'), true);
  assert.equal(uiHelpers.shouldSuppressRoutineCombatToast('turn_start'), false);
  assert.equal(uiHelpers.shouldSuppressRoutineCombatToast('item_grant'), false);
  assert.equal(uiHelpers.shouldSuppressRoutineCombatToast('concentration_break'), false);
  assert.equal(uiHelpers.shouldSuppressRoutineCombatToast('downed_dead'), false);
  assert.equal(uiHelpers.shouldSuppressRoutineCombatToast('rest'), false);
});

test('Phase 2: queueBg3CharacterUpdate coalesces patches, returns without blocking, and swallows DB errors safely', async () => {
  const updateCalls = [];
  const slowSupabase = {
    from(table) {
      return {
        update(patch) {
          return {
            async eq(col, id) {
              await new Promise(r => setTimeout(r, 120));
              updateCalls.push({ table, patch, col, id });
              return { error: null };
            }
          };
        }
      };
    }
  };

  const state = createServerState();
  const pm = createPersistenceManager({ supabase: slowSupabase, state, charPatchDebounceMs: 15 });

  const t0 = Date.now();
  const r1 = pm.queueBg3CharacterUpdate('char-1', { current_hp: 14 });
  const r2 = pm.queueBg3CharacterUpdate('char-1', { temp_hp: 5 });
  const elapsedMs = Date.now() - t0;

  assert.equal(r1.queued, true);
  assert.equal(r2.queued, true);
  assert.ok(elapsedMs < 35, `queueBg3CharacterUpdate must not block on slow DB (took ${elapsedMs}ms)`);
  assert.equal(updateCalls.length, 0);

  await pm.flushBg3CharacterUpdates();
  assert.equal(updateCalls.length, 1);
  assert.equal(updateCalls[0].table, 'bg3_characters');
  assert.equal(updateCalls[0].id, 'char-1');
  assert.deepEqual(updateCalls[0].patch, { current_hp: 14, temp_hp: 5 });

  // DB hatasında çökme olmaz
  const failingSupabase = {
    from() {
      return {
        update() {
          return {
            async eq() {
              throw new Error('simulated network timeout');
            }
          };
        }
      };
    }
  };
  const pmErr = createPersistenceManager({ supabase: failingSupabase, state, charPatchDebounceMs: 5 });
  pmErr.queueBg3CharacterUpdate('char-2', { current_hp: 0 });
  await pmErr.flushBg3CharacterUpdates();
});

test('Phase 2: POST /api/combat/apply-batch emits single combatImpactBatch in RAM without waiting on slow DB', async () => {
  const emitted = [];
  const io = { emit: (ev, payload) => emitted.push({ ev, payload }) };
  let dbUpdates = 0;

  const slowSupabase = {
    from(table) {
      return {
        update(patch) {
          return {
            async eq(col, id) {
              await new Promise(r => setTimeout(r, 160));
              dbUpdates++;
              return { error: null };
            }
          };
        },
        select() {
          return {
            eq() {
              return {
                async single() {
                  throw new Error('Should not block on DB select for online RAM player');
                }
              };
            }
          };
        }
      };
    }
  };

  const state = createServerState();
  state.players['sock_1'] = {
    id: 'sock_1',
    role: 'player',
    character: { id: 'char_online_1', name: 'Astarion', current_hp: 25, max_hp: 30, temp_hp: 0, ac: 15, activeEffects: [] }
  };
  state.markers['gob_1'] = {
    id: 'gob_1',
    name: 'Goblin',
    hp: 12,
    maxHp: 12,
    tempHp: 0,
    ac: 13,
    isMarker: true,
    activeEffects: []
  };

  const persistence = createPersistenceManager({ supabase: slowSupabase, state, charPatchDebounceMs: 20 });
  const combatEngine = createCombatEngine({ io, supabase: slowSupabase, state, persistence });

  const routes = {};
  const fakeApp = {
    use: () => {},
    get: () => {},
    post: (p, fn) => { routes[p] = fn; },
    put: () => {},
    delete: () => {}
  };
  const fakeExpress = { json: () => (req, res, next) => next && next() };
  registerApiRoutes({ app: fakeApp, express: fakeExpress, axios: {}, io, supabase: slowSupabase, state, combatEngine, persistence });

  const applyBatchHandler = routes['/api/combat/apply-batch'];
  assert.equal(typeof applyBatchHandler, 'function');

  let jsonOut = null;
  const req = {
    body: {
      deliveryType: 'aoe',
      vfx: { kind: 'aoe', aoeInfo: { x: 250, y: 250, radius: 150 } },
      attackerType: 'character',
      attackerId: 'char_online_1',
      targets: [
        { targetType: 'character', targetId: 'char_online_1', damage: 10, attackType: 'spell' },
        { targetType: 'marker', targetId: 'gob_1', damage: 12, attackType: 'spell' }
      ]
    }
  };
  const res = {
    statusCode: 200,
    status(c) { this.statusCode = c; return this; },
    json(obj) { jsonOut = obj; return obj; }
  };

  const t0 = Date.now();
  await applyBatchHandler(req, res);
  const elapsedMs = Date.now() - t0;

  assert.equal(res.statusCode, 200);
  assert.ok(elapsedMs < 100, `apply-batch must broadcast in RAM without awaiting slow 160ms DB (took ${elapsedMs}ms)`);
  assert.equal(jsonOut.success, true);
  assert.equal(jsonOut.impactDelayMs, 200);
  assert.equal(state.players['sock_1'].character.current_hp, 15);
  assert.equal(state.markers['gob_1'].hp, 0);

  const batches = emitted.filter(e => e.ev === 'combatImpactBatch');
  assert.equal(batches.length, 1);
  assert.equal(batches[0].payload.targets.length, 2);
  assert.equal(batches[0].payload.targets[0].newHp, 15);
  assert.equal(batches[0].payload.targets[1].newHp, 0);

  // Bireysel attackHitImpact fırlatılmamalı (tek batch yayınlanır)
  assert.equal(emitted.filter(e => e.ev === 'attackHitImpact').length, 0);

  await persistence.flushBg3CharacterUpdates();
  assert.ok(dbUpdates >= 1);
});

test('Phase 2: Legacy Supabase tables (public.characters, public.token_presets) are never mutated', () => {
  const filesToCheck = [
    'lib/ui-helpers.js',
    'server/persistence.js',
    'server/combat-engine.js',
    'server/routes/api.js',
    'server/socket-handlers.js',
    'public/js/combat-effects.js',
    'public/js/aoe-damage.js',
    'public/js/attack-panel.js',
    'public/js/combat-tracker.js'
  ];

  const dangerousPattern = /(from\(['"](?:public\.)?(?:characters|token_presets)['"]\)\s*\.\s*(?:insert|update|upsert|delete))|((?:DROP|ALTER|UPDATE|DELETE)\s+(?:TABLE\s+)?(?:IF\s+EXISTS\s+)?(?:public\.)?(?:characters|token_presets)\b)/i;

  for (const relPath of filesToCheck) {
    const absPath = path.join(__dirname, '..', relPath);
    const content = fs.readFileSync(absPath, 'utf8');
    assert.ok(!dangerousPattern.test(content), `Legacy table mutation detected in ${relPath}`);
  }
});
