const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { createServerState } = require('../server/state');
const { createPersistenceManager } = require('../server/persistence');
const { resolveValidPresetIconUrl, createPresetsManager } = require('../server/presets');

const ROOT_DIR = path.join(__dirname, '..');

test('resolveValidPresetIconUrl repairs stale/missing hash suffixes using disk icons', () => {
  const repairedMagicWeapon = resolveValidPresetIconUrl(
    '/icons/spells/bg3-magic-weapon-icon_v9p3.avif',
    'bg3_magic_weapon'
  );
  assert.ok(repairedMagicWeapon.startsWith('/icons/spells/bg3-magic-weapon-icon_'), `Expected repaired magic weapon icon, got: ${repairedMagicWeapon}`);
  assert.notEqual(repairedMagicWeapon, '/icons/spells/bg3-magic-weapon-icon_v9p3.avif');
  const diskPath = path.join(ROOT_DIR, 'public', repairedMagicWeapon.replace(/^\/+/, ''));
  assert.equal(fs.existsSync(diskPath), true, `Repaired icon must exist on disk: ${diskPath}`);

  // Prefix matching even without presetId hint
  const repairedByPrefix = resolveValidPresetIconUrl('/icons/spells/bg3-magic-weapon-icon_XXXX.avif');
  assert.equal(repairedByPrefix, repairedMagicWeapon);

  // Completely unknown missing file strips broken path instead of causing 404 storms
  const missingUnknown = resolveValidPresetIconUrl('/icons/spells/definitely-nonexistent-spell_9999.avif');
  assert.equal(missingUnknown, '');

  // Valid icon stays intact
  assert.equal(resolveValidPresetIconUrl(repairedMagicWeapon, 'bg3_magic_weapon'), repairedMagicWeapon);
});

test('restoreAttackPresets heals broken DB icon URLs and syncs repaired preset without touching legacy tables', async () => {
  const state = createServerState();
  const touchedTables = [];
  const upsertedPayloads = [];

  const mockSupabase = {
    from: (tableName) => {
      touchedTables.push(tableName);
      return {
        select: () => ({
          order: () => ({
            limit: async () => ({
              data: [
                {
                  id: 'bg3_magic_weapon',
                  name: 'Magic Weapon',
                  stat: 'INT',
                  attack_type: 'spell',
                  spell_level: 2,
                  dice_pools: {
                    phys: {},
                    elem1: {},
                    elem2: {},
                    _meta: {
                      iconUrl: '/icons/spells/bg3-magic-weapon-icon_v9p3.avif'
                    }
                  }
                }
              ],
              error: null
            })
          })
        }),
        upsert: async (payload) => {
          upsertedPayloads.push(payload);
          return { error: null };
        }
      };
    }
  };

  const presetsMgr = createPresetsManager({ supabase: mockSupabase, state });
  await presetsMgr.restoreAttackPresets();

  const restored = state.attackPresets.find(p => p.id === 'bg3_magic_weapon');
  assert.ok(restored, 'bg3_magic_weapon should be restored');
  assert.notEqual(restored.iconUrl, '/icons/spells/bg3-magic-weapon-icon_v9p3.avif');
  assert.ok(restored.iconUrl.startsWith('/icons/spells/bg3-magic-weapon-icon_'));

  assert.equal(touchedTables.includes('characters'), false, 'Legacy table characters must never be touched');
  assert.equal(touchedTables.includes('token_presets'), false, 'Legacy table token_presets must never be touched');
  assert.ok(upsertedPayloads.length >= 1, 'Repaired icon preset should sync back to attack_presets');
});

test('persistence backupMapState caches missing columns (current_map) and debounces writes', async () => {
  const state = createServerState();
  state.mapBgUrl = '/uploads/dungeon.webp';
  const upsertPayloads = [];
  let failMissingCurrentMap = true;

  const mockSupabase = {
    from: (tableName) => {
      assert.equal(tableName, 'map_state');
      return {
        upsert: async (payload) => {
          upsertPayloads.push({ ...payload });
          if (failMissingCurrentMap && Object.prototype.hasOwnProperty.call(payload, 'current_map')) {
            return {
              error: {
                code: 'PGRST204',
                message: "Could not find the 'current_map' column of 'map_state' in the schema cache"
              }
            };
          }
          return { error: null };
        }
      };
    }
  };

  const persistence = createPersistenceManager({ supabase: mockSupabase, state });

  // 1. Immediate backup hits PGRST204 once, strips current_map, retries and caches it as missing
  await persistence.backupMapState({ immediate: true });
  assert.equal(upsertPayloads.length, 2);
  assert.equal('current_map' in upsertPayloads[0], true);
  assert.equal('current_map' in upsertPayloads[1], false);

  // 2. Subsequent call skips current_map upfront -> single upsert only
  await persistence.flushBackupMapState();
  assert.equal(upsertPayloads.length, 3);
  assert.equal('current_map' in upsertPayloads[2], false);

  // 3. Burst of debounced calls collapses into a single Supabase write
  const countBeforeBurst = upsertPayloads.length;
  await Promise.all([
    persistence.backupMapState({ delayMs: 25 }),
    persistence.backupMapState({ delayMs: 25 }),
    persistence.backupMapState({ delayMs: 25 })
  ]);
  assert.equal(upsertPayloads.length, countBeforeBurst + 1);
});

test('map_state SQL migration is idempotent and never modifies legacy tables', () => {
  const sqlPath = path.join(ROOT_DIR, 'scripts', 'supabase_bg3_map_state_fix.sql');
  const sql = fs.readFileSync(sqlPath, 'utf8');

  assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.map_state/i);
  assert.match(sql, /ADD COLUMN IF NOT EXISTS current_map/i);
  assert.match(sql, /ADD COLUMN IF NOT EXISTS markers/i);
  assert.match(sql, /ADD COLUMN IF NOT EXISTS fog_uncovered/i);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.saved_maps/i);
  assert.match(sql, /ALTER COLUMN data DROP NOT NULL/i);

  const nonCommentSql = sql
    .split(/\r?\n/)
    .filter(line => !line.trim().startsWith('--'))
    .join('\n');
  assert.equal(/\b(public\.)?(characters|token_presets)\b/i.test(nonCommentSql), false);
});

test('host.js, server.js, and client scripts enforce production mode, compression, caching, and rAF/DOM fast paths', () => {
  const hostSrc = fs.readFileSync(path.join(ROOT_DIR, 'scripts', 'host.js'), 'utf8');
  assert.match(hostSrc, /const isDev = process\.argv\.includes\('--dev'\)/);
  assert.match(hostSrc, /const isProd = !isDev/);
  assert.match(hostSrc, /NODE_ENV:\s*isProd \? 'production' : 'development'/);
  assert.match(hostSrc, /function ensureProductionBuild\(\)/);

  const serverSrc = fs.readFileSync(path.join(ROOT_DIR, 'server.js'), 'utf8');
  assert.match(serverSrc, /function createGzipCompressionMiddleware\(\)/);
  assert.match(serverSrc, /app\.use\(createGzipCompressionMiddleware\(\)\)/);
  assert.match(serverSrc, /maxAge:\s*'7d'/);
  assert.match(serverSrc, /immutable:\s*true/);
  assert.match(serverSrc, /type\('image\/svg\+xml'\)/);
  assert.match(serverSrc, /backupMapState\(\{\s*immediate:\s*true\s*\}\)/);

  const fogSrc = fs.readFileSync(path.join(ROOT_DIR, 'public', 'js', 'fog-of-war.js'), 'utf8');
  assert.match(fogSrc, /offscreenFogCanvas/);
  assert.match(fogSrc, /function computeFogSignature/);
  assert.match(fogSrc, /function scheduleFogRender/);
  assert.match(fogSrc, /function updateSingleMarkerFogVisibility/);

  const dndSrc = fs.readFileSync(path.join(ROOT_DIR, 'public', 'js', 'client', 'tokens-dnd.js'), 'utf8');
  assert.match(dndSrc, /lastOaPreviewCache/);
  assert.match(dndSrc, /function scheduleDragMove/);
  assert.match(dndSrc, /\},\s*40\)/);

  const targetingSrc = fs.readFileSync(path.join(ROOT_DIR, 'public', 'js', 'combat-targeting.js'), 'utf8');
  assert.match(targetingSrc, /moveRafId/);
  assert.match(targetingSrc, /lastAoeBucketKey/);

  const modalSrc = fs.readFileSync(path.join(ROOT_DIR, 'public', 'js', 'attack-presets-modal.js'), 'utf8');
  assert.match(modalSrc, /catalogNeedsRender/);
  assert.match(modalSrc, /catalogSearchDebounceTimer/);

  const statusSrc = fs.readFileSync(path.join(ROOT_DIR, 'public', 'js', 'client', 'status-toolbox.js'), 'utf8');
  assert.match(statusSrc, /statusGridNeedsRender/);
  assert.match(statusSrc, /statusSearchDebounceTimer/);
  assert.equal(/setTimeout\(populateCreateTokenAttacksList,\s*1000\)/.test(statusSrc), false);

  const trackerSrc = fs.readFileSync(path.join(ROOT_DIR, 'public', 'js', 'combat-tracker.js'), 'utf8');
  assert.match(trackerSrc, /function buildCombatCardRenderKey/);
  assert.match(trackerSrc, /lastHotbarStructureSig/);

  const pageSrc = fs.readFileSync(path.join(ROOT_DIR, 'app', 'page.jsx'), 'utf8');
  assert.match(pageSrc, /window\.location\.href\s*=\s*['"]\/game['"]/);
});

test('server gzip compression streams >300KB game.html without backpressure stall', async () => {
  const express = require('express');
  const http = require('node:http');
  const zlib = require('node:zlib');
  const vm = require('node:vm');

  const serverSrc = fs.readFileSync(path.join(ROOT_DIR, 'server.js'), 'utf8');
  const startIdx = serverSrc.indexOf('const COMPRESSIBLE_CT_RE');
  const endIdx = serverSrc.indexOf('// === MIDDLEWARE & ROTALAR ===');
  assert.ok(startIdx >= 0 && endIdx > startIdx, 'Could not locate createGzipCompressionMiddleware in server.js');

  const sandbox = { zlib };
  vm.runInNewContext(
    `${serverSrc.slice(startIdx, endIdx)}\nthis.createGzipCompressionMiddleware = createGzipCompressionMiddleware;`,
    sandbox
  );

  const app = express();
  app.use(sandbox.createGzipCompressionMiddleware());
  const gameHtmlPath = path.join(ROOT_DIR, 'public', 'game.html');
  app.get('/game', (req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(gameHtmlPath);
  });

  const expectedRaw = fs.readFileSync(gameHtmlPath);
  assert.ok(expectedRaw.length > 64 * 1024, 'game.html should exceed 64KB highWaterMark to exercise backpressure');

  const srv = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const port = srv.address().port;
    const result = await new Promise((resolve, reject) => {
      const req = http.get(
        { host: '127.0.0.1', port, path: '/game', headers: { 'Accept-Encoding': 'gzip, deflate' }, timeout: 5000 },
        (res) => {
          const chunks = [];
          res.on('data', (c) => chunks.push(c));
          res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
          res.on('error', reject);
        }
      );
      req.on('timeout', () => {
        req.destroy(new Error('HTTP response timed out (gzip backpressure stall)'));
      });
      req.on('error', reject);
    });

    assert.equal(result.status, 200);
    assert.equal(result.headers['content-encoding'], 'gzip');
    const decompressed = zlib.gunzipSync(result.body);
    assert.equal(decompressed.length, expectedRaw.length);
    assert.equal(Buffer.compare(decompressed, expectedRaw), 0);
  } finally {
    await new Promise((resolve) => srv.close(resolve));
  }
});

test('persistence backupMapState and restoreMapState fall back to legacy data JSONB column without errors', async () => {
  const state = createServerState();
  state.mapBgUrl = '/uploads/keep.webp';
  state.currentGameMode = 'ay';
  state.markers = { m1: { id: 'm1', name: 'Goblin', x: 100, y: 150 } };
  state.drawHistory = [{ type: 'line', points: [0, 0, 10, 10] }];

  let storedRow = null;
  const knownCols = new Set(['id', 'data']);

  const mockSupabase = {
    from: (tableName) => {
      assert.equal(tableName, 'map_state');
      return {
        upsert: async (payload) => {
          for (const key of Object.keys(payload)) {
            if (!knownCols.has(key)) {
              return {
                error: {
                  code: 'PGRST204',
                  message: `Could not find the '${key}' column of 'map_state' in the schema cache`
                }
              };
            }
          }
          if (payload.data === undefined || payload.data === null) {
            return {
              error: {
                code: '23502',
                message: 'null value in column "data" of relation "map_state" violates not-null constraint'
              }
            };
          }
          storedRow = { id: payload.id, data: payload.data };
          return { error: null };
        },
        select: () => ({
          eq: () => ({
            single: async () => ({ data: storedRow, error: null })
          })
        })
      };
    }
  };

  const persistence = createPersistenceManager({ supabase: mockSupabase, state });
  await persistence.backupMapState({ immediate: true });
  assert.ok(storedRow && storedRow.data, 'Backup should store snapshot inside data column');
  assert.equal(storedRow.data.current_map, '/uploads/keep.webp');
  assert.equal(storedRow.data.game_mode, 'ay');
  assert.deepEqual(storedRow.data.markers, state.markers);

  const restoredTargetState = createServerState();
  const persistence2 = createPersistenceManager({ supabase: mockSupabase, state: restoredTargetState });
  await persistence2.restoreMapState();

  assert.equal(restoredTargetState.mapBgUrl, '/uploads/keep.webp');
  assert.equal(restoredTargetState.currentGameMode, 'ay');
  assert.deepEqual(restoredTargetState.markers, { m1: { id: 'm1', name: 'Goblin', x: 100, y: 150 } });
  assert.deepEqual(restoredTargetState.drawHistory, [{ type: 'line', points: [0, 0, 10, 10] }]);
});
