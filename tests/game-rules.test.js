const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {
  clampNumber,
  getHomebrewAttackModifier,
  getHomebrewSpellDC,
  getInitiativeModifier,
  mergeCharacterStats,
  mergeSeedPresets,
  applyRestoredMapState,
  normalizePresetTargeting,
  parseDiceFormula,
  normalizePresetUpcast,
  computeUpcastEffectivePreset,
  getAbilityModifier,
  getProficiencyBonus,
  getBg3AttackBonus,
  getBg3SpellSaveDC,
  getBg3InitiativeModifier,
  normalizeTokenSizeCells,
  normalizeBg3SpellSlots,
  getDefaultSpellSlotsForClassLevel,
  normalizeBg3CharacterRecord,
  buildBg3CharacterDbPayload,
  normalizeBg3NpcRecord,
  buildBg3NpcDbPayload,
  createNpcMapInstanceFromTemplate,
  isUuid,
  deterministicUuidFromSlug,
  BG3_EQUIPMENT_SLOTS,
  DEFAULT_BG3_STARTER_ITEMS,
  createEmptyBg3Equipment,
  normalizeBg3ItemRecord,
  addBg3ItemToInventory,
  removeBg3ItemFromInventory,
  unequipBg3Slot,
  equipBg3Item,
  calculateEffectiveStats,
  BG3_WEAPON_SUBTYPES,
  WEAPON_ACTIONS_REGISTRY,
  deriveDefaultWeaponActions,
  normalizeUsedWeaponActions,
  generateWeaponCombatActions
} = require('../lib/game-rules');
const { normalizeSpellSlots } = require('../server/state');

const bg3Presets = require('../data/bg3-presets');

test('Homebrew combat modifiers and initiative formula', () => {
  assert.equal(getHomebrewAttackModifier(16, 2), 9);
  assert.equal(getHomebrewSpellDC(16, 2), 17);
  // Initiative uses floor((stat + bonus) / 10)
  assert.equal(getInitiativeModifier(10, 0), 1);
  assert.equal(getInitiativeModifier(18, 2), 2);
  assert.equal(getInitiativeModifier(14, 3), 1);
  assert.equal(clampNumber(999, 0, 50), 50);
  assert.equal(clampNumber('bad', 5, 50), 5);
});

test('mergeCharacterStats preserves base stats on partial assignedAttacks update', () => {
  const existing = { str: 18, dex: 14, int: 10, con: 16, wis: 12, chr: 8 };
  const merged = mergeCharacterStats(existing, ['bg3_fireball', 'bg3_bless']);
  assert.equal(merged.str, 18);
  assert.equal(merged.dex, 14);
  assert.deepEqual(merged.assignedAttacks, ['bg3_fireball', 'bg3_bless']);
  // Does not mutate existing object
  assert.equal(existing.assignedAttacks, undefined);
});

test('mergeSeedPresets preserves DM-edited DB rows and only seeds missing presets', () => {
  const dbRows = new Map([
    ['bg3_fireball', { id: 'bg3_fireball', name: 'DM Custom Fireball', extraDamage: 5 }]
  ]);
  const defaults = [
    { id: 'bg3_fireball', name: 'Fireball', extraDamage: 0 },
    { id: 'bg3_bless', name: 'Bless', extraDamage: 0 }
  ];
  const { merged, missing } = mergeSeedPresets(dbRows, defaults);
  assert.equal(merged.length, 2);
  assert.equal(merged.find(p => p.id === 'bg3_fireball').name, 'DM Custom Fireball');
  assert.equal(missing.length, 1);
  assert.equal(missing[0].id, 'bg3_bless');
});

test('applyRestoredMapState mutates markers in-place without reassigning const reference and restores drawHistory & game_mode', () => {
  const constMarkersRef = { old_m: { id: 'old_m' } };
  const stateRefs = {
    mapBgUrl: '',
    mapGridSettings: { enabled: true, size: 50 },
    markers: constMarkersRef,
    drawHistory: [],
    currentGameMode: 'gunes'
  };

  const restored = applyRestoredMapState(stateRefs, {
    current_map: 'https://example.com/map.png',
    grid_data: { size: 70, snapToGrid: true },
    markers: { gob1: { id: 'gob1', name: 'Goblin' } },
    draw_history: [{ type: 'line', x0: 1, y0: 2, x1: 3, y1: 4 }],
    game_mode: 'kenan'
  });

  assert.equal(restored.markers, constMarkersRef);
  assert.equal(constMarkersRef.old_m, undefined);
  assert.equal(constMarkersRef.gob1.name, 'Goblin');
  assert.equal(restored.currentGameMode, 'kenan');
  assert.equal(restored.mapGridSettings.size, 70);
  assert.equal(restored.drawHistory.length, 1);
});

test('All BG3 preset iconUrl assets exist under public/', () => {
  const allPresets = [
    ...(bg3Presets.COMPREHENSIVE_ATTACK_PRESETS || []),
    ...(bg3Presets.COMPREHENSIVE_STATUS_PRESETS || []),
    ...(bg3Presets.COMPREHENSIVE_TOKEN_PRESETS || [])
  ];
  const missing = allPresets.filter(p => {
    if (!p.iconUrl) return false;
    const diskPath = path.join(__dirname, '..', 'public', p.iconUrl.replace(/^\//, ''));
    return !fs.existsSync(diskPath);
  });
  assert.deepEqual(missing, []);
});

test('All data-i18n keys in public/game.html exist in public/js/i18n.js', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'game.html'), 'utf8');
  const i18n = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'i18n.js'), 'utf8');
  const keys = [...new Set([...html.matchAll(/data-i18n(?:-html|-placeholder|-title|-aria)?=["']([^"']+)["']/g)].map(m => m[1]))];
  const missing = keys.filter(k => !i18n.includes(`      ${k}:`));
  assert.deepEqual(missing, []);
});

test('Regression guards for modular client/HTML patterns', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'game.html'), 'utf8');
  const clientDir = path.join(__dirname, '..', 'public', 'js', 'client');
  const clientJs = fs.readdirSync(clientDir)
    .filter(f => f.endsWith('.js'))
    .map(f => fs.readFileSync(path.join(clientDir, f), 'utf8'))
    .join('\n');
  const drawingJs = fs.readFileSync(path.join(clientDir, 'drawing-camera.js'), 'utf8');
  const trackerJs = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'combat-tracker.js'), 'utf8');
  const terrainJs = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'terrain-hazard.js'), 'utf8');
  const attackJs = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'attack-panel.js'), 'utf8');
  const attackModalJs = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'attack-presets-modal.js'), 'utf8');
  const panelJs = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'panel-manager.js'), 'utf8');

  assert.equal(html.includes('id="dm-marker-edit-name" maxlength="2"'), false);
  assert.equal(clientJs.includes('`${target.type}_${target.id}`'), false);
  assert.equal(trackerJs.includes('combatState.turnOrder'), false);
  assert.equal(terrainJs.includes('dm-marker-modal'), false);
  assert.equal(clientJs.includes('window.__webdnd_findTargetTokenEl(targetType, targetId)'), true);
  assert.equal(drawingJs.includes('window.__webdnd_drawing'), true);
  assert.equal(drawingJs.includes('window.__webdnd_fogHost'), true);
  assert.equal(html.includes('id="atk-builder-revive-dead"'), true);
  assert.equal(html.includes('id="atk-builder-reduce-maxhp"'), true);
  assert.equal(html.includes('id="atk-builder-cleanse-debuffs"'), true);
  assert.equal(html.includes('js/client/core-state.js'), true);
  assert.equal(html.includes('js/client/socket-bootstrap.js'), true);
  assert.equal(html.includes('js/attack-presets-modal.js'), true);
  assert.equal(html.includes('src="js/client.js'), false);
  assert.equal(attackJs.includes('__webdnd_attackPresetsBridge'), true);
  assert.equal(attackModalJs.includes('atk-builder-revive-dead'), true);
  assert.equal(attackJs.includes('atk-btn-clear-resist'), false);
  assert.equal(clientJs.includes('btn-draw-clear-mine'), false);
  assert.equal(clientJs.includes('btn-toggle-pan-tool'), false);
  assert.equal(panelJs.includes('modern-control-panel'), false);
});

test('Modular server modules load cleanly and Express combat routes handle requests', async () => {
  const express = require('express');
  const http = require('node:http');
  const { createServerState } = require('../server/state');
  const { createPresetsManager } = require('../server/presets');
  const { createPersistenceManager } = require('../server/persistence');
  const { createCombatEngine } = require('../server/combat-engine');
  const { registerApiRoutes } = require('../server/routes/api');
  const { registerSocketHandlers } = require('../server/socket-handlers');

  const state = createServerState();
  assert.equal('fogState' in state, true);
  assert.equal(state.fogState.enabled, false);
  assert.deepEqual(state.fogState.walls, []);
  assert.deepEqual(state.fogState.interiors, []);
  assert.deepEqual(state.savedMaps, []);

  const emitted = [];
  const fakeIo = {
    emit: (ev, payload) => emitted.push({ ev, payload }),
    to: () => ({ emit: () => {} }),
    on: () => {}
  };

  const persistence = createPersistenceManager({ supabase: null, state });
  const presets = createPresetsManager({ supabase: null, state });
  const combatEngine = createCombatEngine({ io: fakeIo, supabase: null, state, persistence });

  state.markers.m_test = {
    id: 'm_test',
    name: 'Test Goblin',
    hp: 20,
    maxHp: 20,
    ac: 12,
    stats: { chr: 18, chr_bonus: 2 },
    activeEffects: []
  };

  const initOrder = combatEngine.calculateInitiativeForCombat();
  assert.equal(initOrder.length, 1);
  assert.equal(initOrder[0].chrMod, 2);

  const app = express();
  app.use(express.json());
  registerApiRoutes({
    app,
    express,
    axios: { post: async () => ({ data: {} }) },
    io: fakeIo,
    supabase: null,
    state,
    combatEngine
  });

  // Verify socket registration function wires without throwing
  let registeredConnect = false;
  registerSocketHandlers({
    io: { ...fakeIo, on: (ev) => { if (ev === 'connection') registeredConnect = true; } },
    supabase: null,
    state,
    combatEngine,
    persistence,
    presets
  });
  assert.equal(registeredConnect, true);

  const server = http.createServer(app);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const port = server.address().port;
    const atkRes = await fetch(`http://127.0.0.1:${port}/api/combat/attack`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        attackerStats: { stat: 16, bonus: 2 },
        targetAC: 10,
        targetId: 'm_test',
        targetType: 'marker',
        autoHit: true,
        physical: { min: 4, max: 4 }
      })
    });
    assert.equal(atkRes.status, 200);
    const atkData = await atkRes.json();
    assert.equal(atkData.attacks.length, 1);
    assert.equal(atkData.totalDamage >= 4, true);

    const dmgRes = await fetch(`http://127.0.0.1:${port}/api/combat/apply-damage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        targetType: 'marker',
        targetId: 'm_test',
        damage: 5
      })
    });
    assert.equal(dmgRes.status, 200);
    const dmgData = await dmgRes.json();
    assert.equal(dmgData.success, true);
    assert.equal(dmgData.newHp, 15);
    assert.equal(state.markers.m_test.hp, 15);

    // Multi-target stacked shot count (e.g. Magic Missile x3 on one target)
    const multiAtkRes = await fetch(`http://127.0.0.1:${port}/api/combat/attack`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        attackerStats: { stat: 16, bonus: 2 },
        targetAC: 10,
        targetId: 'm_test',
        targetType: 'marker',
        autoHit: true,
        attackCount: 3,
        physical: { min: 2, max: 5 }
      })
    });
    assert.equal(multiAtkRes.status, 200);
    const multiAtkData = await multiAtkRes.json();
    assert.equal(multiAtkData.attacks.length, 3);
    assert.equal(multiAtkData.totalDamage >= 6, true);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});

test('normalizePresetTargeting handles backward compatibility and new targeting schemas', () => {
  // Empty/legacy single-target preset defaults to 'single'
  const single = normalizePresetTargeting({ id: 'sword', name: 'Sword' });
  assert.deepEqual(single, {
    targetType: 'single',
    maxTargets: 1,
    allowDuplicateTargets: true,
    aoeShape: 'circle',
    aoeRadius: 2,
    isAoe: false
  });

  // Legacy AoE sphere maps to aoe + circle
  const legacyAoe = normalizePresetTargeting({ isAoe: true, aoeShape: 'sphere', aoeRadius: 4, deliveryType: 'ranged_aoe' });
  assert.equal(legacyAoe.targetType, 'aoe');
  assert.equal(legacyAoe.aoeShape, 'circle');
  assert.equal(legacyAoe.aoeRadius, 4);
  assert.equal(legacyAoe.isAoe, true);

  // Legacy cone & cube map properly
  assert.equal(normalizePresetTargeting({ isAoe: true, aoeShape: 'cube' }).aoeShape, 'square');
  assert.equal(normalizePresetTargeting({ isAoe: true, aoeShape: 'cone' }).aoeShape, 'cone');

  // Legacy multi-hit spell (Magic Missile: attackCount=3, isAoe=false) -> 'multi'
  const magicMissile = normalizePresetTargeting({ attackCount: 3, isAoe: false, deliveryType: 'projectile' });
  assert.equal(magicMissile.targetType, 'multi');
  assert.equal(magicMissile.maxTargets, 3);
  assert.equal(magicMissile.allowDuplicateTargets, true);
  assert.equal(magicMissile.isAoe, false);

  // DB JSONB row restore with explicit _targeting
  const dbRow = {
    id: 'custom_multi',
    name: 'Arcane Volley',
    attack_count: 1,
    dice_pools: {
      _targeting: {
        targetType: 'multi',
        maxTargets: 5,
        allowDuplicateTargets: false,
        aoeShape: 'cone',
        aoeRadius: 3
      }
    }
  };
  const restored = normalizePresetTargeting(dbRow);
  assert.equal(restored.targetType, 'multi');
  assert.equal(restored.maxTargets, 5);
  assert.equal(restored.allowDuplicateTargets, false);
});

test('Presets serialization & combatActionExecuted Socket.IO synchronization', async () => {
  const { createServerState } = require('../server/state');
  const { buildAttackPresetDbRecord, createPresetsManager } = require('../server/presets');
  const { createPersistenceManager } = require('../server/persistence');
  const { createCombatEngine } = require('../server/combat-engine');
  const { registerSocketHandlers } = require('../server/socket-handlers');

  const customPreset = {
    id: 'custom_volley_5',
    name: 'Beşli Ok',
    stat: 'DEX',
    attackType: 'physical',
    targetType: 'multi',
    maxTargets: 5,
    allowDuplicateTargets: true,
    aoeShape: 'circle',
    aoeRadius: 2
  };
  const dbRecord = buildAttackPresetDbRecord(customPreset);
  assert.equal(dbRecord.dice_pools._targeting.targetType, 'multi');
  assert.equal(dbRecord.dice_pools._targeting.maxTargets, 5);
  assert.equal(dbRecord.dice_pools._targeting.allowDuplicateTargets, true);

  // Simulate DB restore round-trip
  const fakeSupabase = {
    from: () => ({
      select: () => ({
        order: () => ({
          limit: async () => ({
            data: [{ ...dbRecord, created_at: '2026-01-01T00:00:00Z' }],
            error: null
          })
        })
      }),
      upsert: async () => ({ error: null })
    })
  };
  const state = createServerState();
  const presetsMgr = createPresetsManager({ supabase: fakeSupabase, state });
  await presetsMgr.restoreAttackPresets();
  const restoredVolley = state.attackPresets.find(p => p.id === 'custom_volley_5');
  assert.ok(restoredVolley);
  assert.equal(restoredVolley.targetType, 'multi');
  assert.equal(restoredVolley.maxTargets, 5);
  assert.equal(restoredVolley.allowDuplicateTargets, true);

  // Test combatActionExecuted -> combatActionBroadcast socket event
  const listeners = {};
  const ioEmits = [];
  let onConnectionCb = null;
  const fakeIo = {
    emit: (ev, payload) => ioEmits.push({ ev, payload }),
    to: () => ({ emit: () => {} }),
    on: (ev, cb) => { if (ev === 'connection') onConnectionCb = cb; }
  };
  const persistence = createPersistenceManager({ supabase: null, state });
  const combatEngine = createCombatEngine({ io: fakeIo, supabase: null, state, persistence });
  registerSocketHandlers({ io: fakeIo, supabase: null, state, combatEngine, persistence, presets: presetsMgr });

  const fakeSocket = {
    id: 'dm_sock_1',
    emit: () => {},
    broadcast: { emit: () => {} },
    on: (ev, cb) => { listeners[ev] = cb; }
  };
  state.players['dm_sock_1'] = { id: 'dm_sock_1', role: 'dm' };
  onConnectionCb(fakeSocket);

  assert.equal(typeof listeners['combatActionExecuted'], 'function');
  listeners['combatActionExecuted']({
    actionId: 'act_test_1',
    attacker: { type: 'character', id: 'char_1', name: 'Gale' },
    preset: { id: 'bg3_fireball', name: 'Fireball', targetType: 'aoe', attackType: 'spell', actionNature: 'damage', aoeShape: 'circle', aoeRadius: 4 },
    targetType: 'aoe',
    targets: [{ type: 'marker', id: 'm_1', name: 'Goblin', count: 3, totalDamage: 18, totalHeal: 0 }],
    aoeCenter: { x: 450, y: 320, radiusPx: 200, aoeShape: 'circle', aoeRadius: 4 }
  });

  const broadcastEvt = ioEmits.find(e => e.ev === 'combatActionBroadcast');
  assert.ok(broadcastEvt);
  assert.equal(broadcastEvt.payload.senderSocketId, 'dm_sock_1');
  assert.equal(broadcastEvt.payload.targetType, 'aoe');
  assert.equal(broadcastEvt.payload.targets[0].id, 'm_1');
  assert.equal(broadcastEvt.payload.targets[0].count, 3);
  assert.equal(broadcastEvt.payload.aoeCenter.x, 450);
  assert.equal(broadcastEvt.payload.aoeCenter.y, 320);

  // Verify BG3 targeting files & guards exist
  const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'game.html'), 'utf8');
  const targetingJs = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'combat-targeting.js'), 'utf8');
  const tokensJs = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'client', 'tokens-dnd.js'), 'utf8');
  assert.equal(html.includes('js/combat-targeting.js'), true);
  assert.equal(html.match(/id="atk-builder-aoe-radius"/g)?.length, 1);
  assert.equal(html.includes('id="atk-builder-target-type"'), true);
  assert.equal(targetingJs.includes('window.__webdnd_targeting'), true);
  assert.equal(targetingJs.includes('AoeShapeGeometry'), true);
  assert.equal(tokensJs.includes('__webdnd_isTargetingActive'), true);
});

test('Spell upcasting schema, scaling calculations, spell_slots max preservation & ISKA miss events', async () => {
  const { createServerState } = require('../server/state');
  const { createPersistenceManager } = require('../server/persistence');
  const { createCombatEngine } = require('../server/combat-engine');
  const { buildAttackPresetDbRecord, createPresetsManager } = require('../server/presets');
  const { registerSocketHandlers } = require('../server/socket-handlers');
  const { registerApiRoutes } = require('../server/routes/api');

  // 1. parseDiceFormula
  const d1 = parseDiceFormula('1d6');
  assert.deepEqual(d1.dice, { d6: 1 });
  assert.equal(d1.bonus, 0);
  assert.equal(d1.normalized, '1d6');

  const d2 = parseDiceFormula(' 2d8 + 3 ');
  assert.deepEqual(d2.dice, { d8: 2 });
  assert.equal(d2.bonus, 3);
  assert.equal(d2.normalized, '2d8+3');

  const d3 = parseDiceFormula('1d4+1');
  assert.deepEqual(d3.dice, { d4: 1 });
  assert.equal(d3.bonus, 1);

  // 2. Cantrip vs Leveled Spell normalization
  const cantripNorm = normalizePresetUpcast({ id: 'firebolt', attackType: 'spell', baseSpellLevel: 0 });
  assert.equal(cantripNorm.isSpell, true);
  assert.equal(cantripNorm.baseSpellLevel, 0);
  assert.equal(cantripNorm.consumesSpellSlot, false);

  // 3. Fireball upcasting
  const fireball = bg3Presets.COMPREHENSIVE_ATTACK_PRESETS.find(p => p.id === 'bg3_fireball');
  assert.ok(fireball);
  const fbLv3 = computeUpcastEffectivePreset(fireball, 3);
  const fbLv5 = computeUpcastEffectivePreset(fireball, 5);
  assert.equal(fbLv3.chosenSpellLevel, 3);
  assert.equal(fbLv3.dicePools.phys.dice.d6, 8);
  assert.equal(fbLv5.chosenSpellLevel, 5);
  assert.equal(fbLv5.dicePools.phys.dice.d6, 10);

  // 4. Multi-projectile BG3 spells (Magic Missile & Scorching Ray)
  const mm = bg3Presets.COMPREHENSIVE_ATTACK_PRESETS.find(p => p.id === 'bg3_magic_missile');
  assert.ok(mm);
  const mmLv1 = computeUpcastEffectivePreset(mm, 1);
  const mmLv3 = computeUpcastEffectivePreset(mm, 3);
  assert.equal(mmLv1.maxTargets, 3);
  assert.equal(mmLv1.dicePools.phys.dice.d4, 1);
  assert.equal(mmLv1.dicePools.phys.bonus, 1);
  assert.equal(mmLv3.maxTargets, 5);
  assert.equal(mmLv3.dicePools.phys.dice.d4, 1);
  assert.equal(mmLv3.dicePools.phys.bonus, 1);

  const sr = bg3Presets.COMPREHENSIVE_ATTACK_PRESETS.find(p => p.id === 'bg3_scorching_ray');
  assert.ok(sr);
  const srLv2 = computeUpcastEffectivePreset(sr, 2);
  const srLv4 = computeUpcastEffectivePreset(sr, 4);
  assert.equal(srLv2.maxTargets, 3);
  assert.equal(srLv2.dicePools.phys.dice.d6, 2);
  assert.equal(srLv4.maxTargets, 5);
  assert.equal(srLv4.dicePools.phys.dice.d6, 2);

  // 5. Custom spell with explicit extraDamageDicePerLevel + extraTargetsPerLevel
  const customMulti = computeUpcastEffectivePreset({
    id: 'custom_arc_bolts',
    attackType: 'spell',
    isSpell: true,
    baseSpellLevel: 1,
    consumesSpellSlot: true,
    targetType: 'multi',
    maxTargets: 2,
    upcastScaling: { extraDamageDicePerLevel: '1d8', extraTargetsPerLevel: 1, customNote: '+1 ok' },
    dicePools: { phys: { dice: { d8: 1 }, bonus: 0, damageType: 'lightning' }, elem1: {}, elem2: {} }
  }, 3);
  assert.equal(customMulti.maxTargets, 4);
  assert.equal(customMulti.dicePools.phys.dice.d8, 3);

  // 6. normalizeSpellSlots preserves max_lvl1..max_lvl6
  const normSlots = normalizeSpellSlots({ lvl1: 2, max_lvl1: 4, lvl2: 3, lvl3: 99 });
  assert.equal(normSlots.lvl1, 2);
  assert.equal(normSlots.max_lvl1, 4);
  assert.equal(normSlots.lvl2, 3);
  assert.equal(normSlots.max_lvl2, 3);
  assert.equal(normSlots.lvl3, 20);
  assert.equal(normSlots.max_lvl3, 20);

  // 7. DB record round-trip preserves upcastScaling
  const state = createServerState();
  const presetsMgr = createPresetsManager({ supabase: null, state });
  const dbRecord = buildAttackPresetDbRecord({
    id: 'custom_upcast_test',
    name: 'Upcast Bolt',
    stat: 'INT',
    attackType: 'spell',
    isSpell: true,
    baseSpellLevel: 1,
    consumesSpellSlot: true,
    upcastScaling: { extraDamageDicePerLevel: '1d10', extraTargetsPerLevel: 0, customNote: 'Büyük patlama' },
    dicePools: { phys: { dice: { d10: 2 }, damageType: 'fire' } }
  });
  assert.equal(dbRecord.dice_pools._spellSlotConfig.isSpell, true);
  assert.equal(dbRecord.dice_pools._spellSlotConfig.upcastScaling.extraDamageDicePerLevel, '1d10');
  const restored = normalizePresetUpcast(dbRecord);
  assert.equal(restored.upcastScaling.extraDamageDicePerLevel, '1d10');
  assert.equal(restored.consumesSpellSlot, true);

  // 8. Socket triggerAttackMiss -> attackMissImpact & API apply-damage attackOutcomes
  const listeners = {};
  const ioEmits = [];
  let onConnectionCb = null;
  const fakeIo = {
    emit: (ev, payload) => ioEmits.push({ ev, payload }),
    to: () => ({ emit: () => {} }),
    on: (ev, cb) => { if (ev === 'connection') onConnectionCb = cb; }
  };
  const persistence = createPersistenceManager({ supabase: null, state });
  const combatEngine = createCombatEngine({ io: fakeIo, supabase: null, state, persistence });
  registerSocketHandlers({ io: fakeIo, supabase: null, state, combatEngine, persistence, presets: presetsMgr });

  const postHandlers = {};
  const fakeApp = {
    use: () => {},
    get: () => {},
    put: () => {},
    delete: () => {},
    post: (routePath, handler) => { postHandlers[routePath] = handler; }
  };
  registerApiRoutes({
    app: fakeApp,
    express: { json: () => (_req, _res, next) => next?.() },
    axios: {},
    io: fakeIo,
    supabase: null,
    state,
    combatEngine
  });

  const fakeSocket = {
    id: 'player_sock_1',
    emit: () => {},
    broadcast: { emit: () => {} },
    on: (ev, cb) => { listeners[ev] = cb; }
  };
  state.players['player_sock_1'] = { id: 'player_sock_1', role: 'player', character: { id: 'char_1', name: 'Astarion' } };
  onConnectionCb(fakeSocket);

  assert.equal(typeof listeners['triggerAttackMiss'], 'function');
  listeners['triggerAttackMiss']({
    targetType: 'marker',
    targetId: 'gob_1',
    missCount: 2,
    attackType: 'physical',
    impactId: 'imp_miss_test_1',
    attackOutcomes: [{ hit: false, damage: 0 }, { hit: false, damage: 0 }]
  });
  const missEvt = ioEmits.find(e => e.ev === 'attackMissImpact');
  assert.ok(missEvt);
  assert.equal(missEvt.payload.targetId, 'gob_1');
  assert.equal(missEvt.payload.missCount, 2);
  assert.equal(missEvt.payload.impactId, 'imp_miss_test_1');

  // API apply-damage preserves attackOutcomes in attackHitImpact
  ioEmits.length = 0;
  state.markers['gob_1'] = { id: 'gob_1', name: 'Goblin', hp: 30, maxHp: 30, ac: 12 };
  const fakeRes = {
    statusCode: 200,
    body: null,
    status(c) { this.statusCode = c; return this; },
    json(b) { this.body = b; return this; }
  };
  await postHandlers['/api/combat/apply-damage']({
    body: {
      targetType: 'marker',
      targetId: 'gob_1',
      damage: 14,
      heal: 0,
      attackerType: 'character',
      attackerId: 'char_1',
      attackType: 'spell',
      damageType: 'fire',
      impactId: 'imp_mix_1',
      attackOutcomes: [
        { hit: true, damage: 7, isCritical: false, attackType: 'spell', damageType: 'fire' },
        { hit: false, damage: 0, isCritical: false, attackType: 'spell', damageType: 'fire' },
        { hit: true, damage: 7, isCritical: false, attackType: 'spell', damageType: 'fire' }
      ]
    }
  }, fakeRes);
  assert.equal(fakeRes.statusCode, 200);
  const hitEvt = ioEmits.find(e => e.ev === 'attackHitImpact');
  assert.ok(hitEvt);
  assert.equal(hitEvt.payload.attackOutcomes.length, 3);
  assert.equal(hitEvt.payload.attackOutcomes[1].hit, false);

  // 9. Client DOM/JS/CSS wiring assertions
  const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'game.html'), 'utf8');
  const targetingJs = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'combat-targeting.js'), 'utf8');
  const socketBootJs = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'client', 'socket-bootstrap.js'), 'utf8');
  const i18nJs = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'i18n.js'), 'utf8');
  const styleCss = fs.readFileSync(path.join(__dirname, '..', 'public', 'css', 'style.css'), 'utf8');
  assert.equal(html.includes('id="atk-builder-upcast-dice"'), true);
  assert.equal(html.includes('id="atk-builder-upcast-targets"'), true);
  assert.equal(html.includes('id="atk-builder-upcast-note"'), true);
  assert.equal(targetingJs.includes('openSpellSlotSelector'), true);
  assert.equal(socketBootJs.includes('triggerMissImpactShared'), true);
  assert.equal(i18nJs.includes("floating_miss_text: 'ISKA'"), true);
  assert.equal(i18nJs.includes("floating_miss_text: 'MISS'"), true);
  assert.equal(styleCss.includes('.token-floating-miss'), true);
  assert.equal(styleCss.includes('.bg3-spell-slot-popover'), true);
});

test('Fog of War 2D raycasting, walls/interiors blocking, AoE LOE, visionRange & saved_maps sync', async () => {
  const {
    normalizeWallSegment,
    normalizeInteriorZone,
    normalizeFogState,
    scaleFogGeometryToMap,
    segmentsIntersect,
    isPointInPolygon,
    hasLineOfSight,
    hasLineOfEffect,
    computeVisibilityPolygon,
    isPointVisibleToViewers
  } = require('../lib/fog-visibility');
  const { normalizeVisionRange } = require('../lib/game-rules');
  const { createServerState } = require('../server/state');
  const { createPersistenceManager } = require('../server/persistence');
  const { createCombatEngine } = require('../server/combat-engine');
  const { createPresetsManager } = require('../server/presets');
  const { registerSocketHandlers } = require('../server/socket-handlers');
  const { registerApiRoutes } = require('../server/routes/api');

  // 1. visionRange normalizasyonu
  assert.equal(normalizeVisionRange(undefined, 6), 6);
  assert.equal(normalizeVisionRange(12, 6), 12);
  assert.equal(normalizeVisionRange(0, 6), 1);
  assert.equal(normalizeVisionRange(120, 6), 60);

  // 2. Duvar ve normalize koordinat ölçekleme
  const wall = normalizeWallSegment({ x1: 500, y1: 100, x2: 500, y2: 400 }, 2000, 1500);
  assert.equal(wall.nx1, 0.25);
  assert.equal(wall.nx2, 0.25);
  const scaledFog = scaleFogGeometryToMap({ walls: [wall], interiors: [], refWidth: 2000, refHeight: 1500 }, 4000, 3000);
  assert.equal(scaledFog.walls[0].x1, 1000);
  assert.equal(scaledFog.walls[0].y2, 800);

  // 3. Segment kesişimi & Duvar arkası Line of Sight / Line of Effect blokajı
  const hit = segmentsIntersect(400, 250, 600, 250, wall.x1, wall.y1, wall.x2, wall.y2);
  assert.ok(hit);
  assert.equal(Math.round(hit.x), 500);
  assert.equal(Math.round(hit.y), 250);

  // Düşman duvarın arkasındaysa (400,250) -> (600,250) engellenir; yukarıdan dolaşan hat (400,50) -> (600,50) açık
  assert.equal(hasLineOfSight(400, 250, 600, 250, [wall]), false);
  assert.equal(hasLineOfEffect(400, 250, 600, 250, [wall]), false);
  assert.equal(hasLineOfEffect(400, 50, 600, 50, [wall]), true);

  // 4. İç mekân (interior zone) maskeleme & içeri girince veya manuallyRevealed=true açılması
  const tavernRoom = normalizeInteriorZone({
    id: 'room_tavern',
    name: 'Taverna',
    points: [
      { x: 700, y: 200 },
      { x: 950, y: 200 },
      { x: 950, y: 450 },
      { x: 700, y: 450 }
    ],
    manuallyRevealed: false
  }, 2000, 1500);
  assert.equal(isPointInPolygon(800, 300, tavernRoom.points), true);
  assert.equal(isPointInPolygon(600, 300, tavernRoom.points), false);

  const outsideViewer = [{ x: 600, y: 300, visionRange: 10 }]; // 10*50 = 500px menzilde ama oda kapalı!
  assert.equal(isPointVisibleToViewers(800, 300, outsideViewer, [], [tavernRoom], 50), false);

  const insideViewer = [{ x: 760, y: 300, visionRange: 6 }]; // Oyuncu odaya adım attı
  assert.equal(isPointVisibleToViewers(800, 300, insideViewer, [], [tavernRoom], 50), true);

  // DM manuel açtığında dışarıdaki görüş menzilindeki oyuncu da görür
  const revealedRoom = { ...tavernRoom, manuallyRevealed: true };
  assert.equal(isPointVisibleToViewers(800, 300, outsideViewer, [], [revealedRoom], 50), true);

  // 5. 2D Raycasting görüş poligonu üretimi ve duvarın arkasını gölgede bırakması
  const poly = computeVisibilityPolygon(400, 250, 300, [wall], 72);
  assert.ok(poly.length >= 72);
  // Işının duvar düzlemine (x=500) çarptığı açıda x <= 500.5 olmalı, duvarı delip x=700'e geçemez
  const eastRay = poly.find(p => Math.abs(Math.atan2(p.y - 250, p.x - 400)) < 0.05);
  assert.ok(eastRay);
  assert.ok(eastRay.x <= 501);

  // 6. Sunucu Fog & Saved Maps Socket.IO + REST API akışı
  const state = createServerState();
  const presetsMgr = createPresetsManager({ supabase: null, state });
  const persistence = createPersistenceManager({ supabase: null, state });
  const combatEngine = createCombatEngine({ io: null, supabase: null, state, persistence });
  const listeners = {};
  const ioEmits = [];
  let onConnectionCb = null;
  const fakeIo = {
    emit: (ev, payload) => ioEmits.push({ ev, payload }),
    to: () => ({ emit: () => {} }),
    on: (ev, cb) => { if (ev === 'connection') onConnectionCb = cb; }
  };
  registerSocketHandlers({ io: fakeIo, supabase: null, state, combatEngine, persistence, presets: presetsMgr });

  const postHandlers = {};
  const getHandlers = {};
  const delHandlers = {};
  const fakeApp = {
    use: () => {},
    get: (p, h) => { getHandlers[p] = h; },
    put: () => {},
    delete: (p, h) => { delHandlers[p] = h; },
    post: (p, h) => { postHandlers[p] = h; }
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

  const dmSocket = {
    id: 'dm_fog_1',
    emit: () => {},
    broadcast: { emit: () => {} },
    on: (ev, cb) => { listeners[ev] = cb; }
  };
  state.players['dm_fog_1'] = { id: 'dm_fog_1', role: 'dm' };
  onConnectionCb(dmSocket);

  // updateFogState -> fogStateUpdated
  listeners['updateFogState']({
    enabled: true,
    shareVision: true,
    walls: [wall],
    interiors: [tavernRoom],
    refWidth: 2000,
    refHeight: 1500
  });
  const fogBroadcast = ioEmits.find(e => e.ev === 'fogStateUpdated');
  assert.ok(fogBroadcast);
  assert.equal(fogBroadcast.payload.enabled, true);
  assert.equal(fogBroadcast.payload.walls.length, 1);
  assert.equal(fogBroadcast.payload.interiors.length, 1);

  // POST /api/maps -> savedMapsUpdated + GET /api/maps
  ioEmits.length = 0;
  const mkRes = () => ({ statusCode: 200, body: null, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; return this; } });
  const saveRes = mkRes();
  await postHandlers['/api/maps']({
    body: {
      id: 'map_dungeon_1',
      name: 'Zindan Kat 1',
      background_url: 'https://example.com/dungeon.jpg',
      grid_settings: { enabled: true, size: 60 },
      walls: [wall],
      interiors: [tavernRoom],
      fog_enabled: true
    }
  }, saveRes);
  assert.equal(saveRes.statusCode, 200);
  assert.equal(saveRes.body.map.name, 'Zindan Kat 1');
  assert.ok(ioEmits.some(e => e.ev === 'savedMapsUpdated'));

  // applyMapPreset -> updateBg + mapGridUpdated + fogStateUpdated
  ioEmits.length = 0;
  await listeners['applyMapPreset']({ id: 'map_dungeon_1' });
  assert.ok(ioEmits.some(e => e.ev === 'updateBg' && e.payload === 'https://example.com/dungeon.jpg'));
  assert.ok(ioEmits.some(e => e.ev === 'mapGridUpdated' && e.payload.size === 60));
  assert.ok(ioEmits.some(e => e.ev === 'fogStateUpdated' && e.payload.enabled === true && e.payload.resetExplored === true));

  // DELETE /api/maps/:mapId
  const delRes = mkRes();
  await delHandlers['/api/maps/:mapId']({ params: { mapId: 'map_dungeon_1' } }, delRes);
  assert.equal(delRes.statusCode, 200);
  assert.equal(state.savedMaps.length, 0);

  // 7. DOM, JS, CSS ve SQL Migration dosyası bütünlük kontrolleri
  const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'game.html'), 'utf8');
  const fogClientJs = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'fog-of-war.js'), 'utf8');
  const targetingJs = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'combat-targeting.js'), 'utf8');
  const sqlMigration = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'supabase_fog_maps_migration.sql'), 'utf8');
  assert.equal(html.includes('id="module-fog-editor"'), true);
  assert.equal(html.includes('id="module-saved-maps"'), true);
  assert.equal(html.includes('id="dm-edit-vision-range"'), true);
  assert.equal(html.includes('js/fog-visibility.js'), true);
  assert.equal(html.includes('js/fog-of-war.js'), true);
  assert.equal(fogClientJs.includes('window.__webdnd_fog'), true);
  assert.equal(targetingJs.includes('hasLineOfEffect'), true);
  assert.equal(sqlMigration.includes('CREATE TABLE IF NOT EXISTS public.saved_maps'), true);
  assert.equal(sqlMigration.includes('ADD COLUMN IF NOT EXISTS vision_range'), true);
});

test('BG3 (5e) 10-based ability mods, proficiency, spell DC, initiative, slots 1-9 & normalizers', () => {
  // Modifier formula: floor((score - 10) / 2)
  assert.equal(getAbilityModifier(8), -1);
  assert.equal(getAbilityModifier(10), 0);
  assert.equal(getAbilityModifier(15), 2);
  assert.equal(getAbilityModifier(18), 4);
  assert.equal(getAbilityModifier(20), 5);

  // Proficiency Bonus: ceil(level / 4) + 1
  assert.equal(getProficiencyBonus(1), 2);
  assert.equal(getProficiencyBonus(4), 2);
  assert.equal(getProficiencyBonus(5), 3);
  assert.equal(getProficiencyBonus(9), 4);
  assert.equal(getProficiencyBonus(13), 5);
  assert.equal(getProficiencyBonus(17), 6);

  // Attack Bonus & Spell Save DC
  assert.equal(getBg3AttackBonus({ statScore: 16, level: 5, proficient: true, extraBonus: 1 }), 7); // +3 +3 +1
  assert.equal(getBg3AttackBonus({ statScore: 16, level: 5, proficient: false }), 3);
  assert.equal(getBg3SpellSaveDC({ spellStatScore: 18, level: 5 }), 15); // 8 + 3 + 4

  // Initiative: DEX mod + initBonus
  const initTotalMod = getBg3InitiativeModifier({ dex: 16, initiativeBonus: 2 });
  assert.equal(getAbilityModifier(16), 3);
  assert.equal(initTotalMod, 5);

  // Token Size Cells <-> Pixels
  assert.deepEqual(normalizeTokenSizeCells(1, 50), { cells: 1, pixels: 50 });
  assert.deepEqual(normalizeTokenSizeCells(3, 50), { cells: 3, pixels: 150 });
  assert.deepEqual(normalizeTokenSizeCells(100, 50), { cells: 2, pixels: 100 });

  // Lv 1-9 Spell Slots normalization + Wizard Level 5 default
  const wiz5Slots = getDefaultSpellSlotsForClassLevel('Wizard', 5);
  const normWiz5 = normalizeBg3SpellSlots(wiz5Slots);
  assert.deepEqual(normWiz5['1'], { max: 4, current: 4 });
  assert.deepEqual(normWiz5['2'], { max: 3, current: 3 });
  assert.deepEqual(normWiz5['3'], { max: 2, current: 2 });
  assert.deepEqual(normWiz5['9'], { max: 0, current: 0 });
  assert.equal(normWiz5.lvl3, 2);

  // Character DB payload + Cha/Chr parity
  const dbCharPayload = buildBg3CharacterDbPayload({
    user_id: '00000000-0000-4000-8000-000000000001',
    name: 'Shadowheart',
    race: 'Half-Elf',
    class_name: 'Cleric',
    level: 5,
    token_size: 100,
    wis: 18,
    cha: 14,
    max_hp: 38,
    current_hp: 38,
    temp_hp: 5,
    saving_throw_proficiencies: { wis: true, cha: true },
    resistances: ['necrotic'],
    spellcasting_ability: 'wis',
    spell_slots: wiz5Slots,
    presets: ['bg3_guiding_bolt']
  });
  assert.equal(dbCharPayload.token_size, 2); // stored as grid cells 1..10
  assert.deepEqual(dbCharPayload.saving_throw_proficiencies, ['WIS', 'CHA']);
  assert.equal(dbCharPayload.spellcasting_ability, 'WIS');
  assert.equal(dbCharPayload.cha, 14);

  const clientChar = normalizeBg3CharacterRecord({ id: 'c1', ...dbCharPayload });
  assert.equal(clientChar.size, 100);
  assert.equal(clientChar.token_size, 2);
  assert.equal(clientChar.stats.cha, 14);
  assert.equal(clientChar.stats.chr, 14); // legacy chr alias kept in sync
  assert.equal(clientChar.temp_hp, 5);

  // Deterministic UUID from slug works without node:crypto (browser-safe)
  const uuidA = deterministicUuidFromSlug('goblin_archer');
  const uuidB = deterministicUuidFromSlug('goblin_archer');
  assert.equal(isUuid(uuidA), true);
  assert.equal(uuidA, uuidB);
});

test('NPC Template vs. Map Instance Isolation: damaging one instance never alters sibling instances or bg3_npcs template', async () => {
  const { createServerState } = require('../server/state');
  const { createPersistenceManager } = require('../server/persistence');
  const { createCombatEngine } = require('../server/combat-engine');
  const { registerApiRoutes } = require('../server/routes/api');

  const npcTemplate = normalizeBg3NpcRecord({
    id: 'tpl_goblin_archer',
    name: 'Goblin Archer',
    level: 2,
    challenge_rating: '1/4',
    token_size: 1,
    max_hp: 20,
    ac: 15,
    dex: 16,
    resistances: ['poison'],
    presets: ['preset_atk_shortbow']
  });
  const npcPayload = buildBg3NpcDbPayload(npcTemplate);
  assert.equal(npcPayload.is_template, true);
  assert.equal(npcPayload.max_hp, 20);

  // Spawn 3 independent map instances from the same template
  const inst1 = createNpcMapInstanceFromTemplate(npcTemplate, { x: 100, y: 100, instanceId: 'm_gob_1' });
  const inst2 = createNpcMapInstanceFromTemplate(npcTemplate, { x: 200, y: 100, instanceId: 'm_gob_2' });
  const inst3 = createNpcMapInstanceFromTemplate(npcTemplate, { x: 300, y: 100, instanceId: 'm_gob_3' });

  const state = createServerState();
  state.markers[inst1.id] = inst1;
  state.markers[inst2.id] = inst2;
  state.markers[inst3.id] = inst3;

  const supabaseWrites = [];
  const spySupabase = {
    from(table) {
      const chain = {
        select: () => chain,
        eq: () => chain,
        single: async () => ({ data: null, error: null }),
        update: (vals) => { supabaseWrites.push({ table, op: 'update', vals }); return chain; },
        insert: (vals) => { supabaseWrites.push({ table, op: 'insert', vals }); return chain; },
        upsert: (vals) => { supabaseWrites.push({ table, op: 'upsert', vals }); return chain; },
        delete: () => { supabaseWrites.push({ table, op: 'delete' }); return chain; }
      };
      return chain;
    }
  };

  const persistence = createPersistenceManager({ supabase: spySupabase, state });
  const combatEngine = createCombatEngine({ io: null, supabase: spySupabase, state, persistence });
  const postHandlers = {};
  const fakeApp = {
    use: () => {},
    get: () => {},
    put: () => {},
    delete: () => {},
    post: (p, h) => { postHandlers[p] = h; }
  };
  const fakeIo = { emit: () => {}, to: () => ({ emit: () => {} }), on: () => {} };
  registerApiRoutes({
    app: fakeApp,
    express: { json: () => (_req, _res, next) => next?.() },
    axios: {},
    io: fakeIo,
    supabase: spySupabase,
    state,
    combatEngine,
    persistence
  });

  const req = {
    body: {
      targetType: 'marker',
      targetId: inst1.id,
      damage: 12,
      damageType: 'slashing'
    }
  };
  const res = {
    statusCode: 200,
    body: null,
    status(c) { this.statusCode = c; return this; },
    json(b) { this.body = b; return this; }
  };
  await postHandlers['/api/combat/apply-damage'](req, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.newHp, 8);

  // Only inst1 took damage; inst2, inst3 and original template are completely untouched
  assert.equal(state.markers[inst1.id].hp, 8);
  assert.equal(state.markers[inst2.id].hp, 20);
  assert.equal(state.markers[inst3.id].hp, 20);
  assert.equal(npcTemplate.max_hp, 20);

  // Zero writes occurred against bg3_npcs or legacy tables during combat damage
  assert.equal(supabaseWrites.some(w => w.table === 'bg3_npcs'), false);
  assert.equal(supabaseWrites.some(w => w.table === 'characters' || w.table === 'token_presets'), false);
});

test('Legacy Supabase table protection guard: zero reads/writes to public.characters or public.token_presets', () => {
  const rootDir = path.join(__dirname, '..');
  const filesToScan = [
    path.join(rootDir, 'server.js'),
    path.join(rootDir, 'server', 'state.js'),
    path.join(rootDir, 'server', 'presets.js'),
    path.join(rootDir, 'server', 'persistence.js'),
    path.join(rootDir, 'server', 'combat-engine.js'),
    path.join(rootDir, 'server', 'socket-handlers.js'),
    path.join(rootDir, 'server', 'routes', 'api.js'),
    path.join(rootDir, 'scripts', 'test_db.js'),
    path.join(rootDir, 'scripts', 'supabase_bg3_rework_migration.sql'),
    path.join(rootDir, 'scripts', 'supabase_bg3_weapon_actions_migration.sql')
  ];

  filesToScan.forEach((filePath) => {
    const content = fs.readFileSync(filePath, 'utf8');
    assert.equal(
      /\.from\(\s*['"](characters|token_presets)['"]\s*\)/.test(content),
      false,
      `Legacy table reference found in ${filePath}`
    );
    assert.equal(
      /\b(ALTER|DROP)\s+TABLE\s+(IF\s+EXISTS\s+)?(public\.)?(characters|token_presets)\b/i.test(content),
      false,
      `Unsafe DDL on legacy table found in ${filePath}`
    );
  });

  const sqlBg3 = fs.readFileSync(path.join(rootDir, 'scripts', 'supabase_bg3_rework_migration.sql'), 'utf8');
  assert.equal(sqlBg3.includes('CREATE TABLE IF NOT EXISTS public.bg3_characters'), true);
  assert.equal(sqlBg3.includes('CREATE TABLE IF NOT EXISTS public.bg3_npcs'), true);

  const sqlItems = fs.readFileSync(path.join(rootDir, 'scripts', 'supabase_bg3_items_migration.sql'), 'utf8');
  assert.equal(sqlItems.includes('CREATE TABLE IF NOT EXISTS public.bg3_items'), true);
  assert.equal(/\b(ALTER|DROP)\s+TABLE\s+(IF\s+EXISTS\s+)?(public\.)?(characters|token_presets)\b/i.test(sqlItems), false);

  const sqlWeaponActions = fs.readFileSync(path.join(rootDir, 'scripts', 'supabase_bg3_weapon_actions_migration.sql'), 'utf8');
  assert.equal(sqlWeaponActions.includes('ADD COLUMN IF NOT EXISTS used_weapon_actions'), true);
  assert.equal(/\b(ALTER|DROP)\s+TABLE\s+(IF\s+EXISTS\s+)?(public\.)?(characters|token_presets)\b/i.test(sqlWeaponActions), false);
});

// ============================================================
// PHASE 1: BG3 ITEMS, 8-SLOT EQUIPMENT & EFFECTIVE STATS TESTS
// ============================================================

test('BG3 calculateEffectiveStats computes AC across Unarmored, Light, Medium, Heavy, Shield, Passive Bonuses & Override', () => {
  const catalog = DEFAULT_BG3_STARTER_ITEMS.map(it => normalizeBg3ItemRecord(it));
  const findBySlug = (slug) => catalog.find(i => i.slug === slug);

  // 1. Unarmored: DEX 16 (+3) => AC 13
  let entity = { dex: 16, str: 14, inventory: [], equipment: createEmptyBg3Equipment() };
  let eff = calculateEffectiveStats(entity, catalog);
  assert.equal(eff.effectiveBaseAC, 13);
  assert.equal(eff.effectiveAC, 13);
  assert.match(eff.acBreakdown, /AC 13/);

  // 2. Light Armor (Studded Leather +1: 12 + 1 + DEX +3 = 16)
  const studded = findBySlug('bg3_item_studded_leather_plus1');
  let res = equipBg3Item({ inventory: [], equipment: createEmptyBg3Equipment(), item: studded, itemsCatalog: catalog });
  assert.equal(res.ok, true);
  eff = calculateEffectiveStats({ dex: 16, str: 14, inventory: res.inventory, equipment: res.equipment }, catalog);
  assert.equal(eff.effectiveBaseAC, 16);

  // 3. Medium Armor (Scale Mail: 14 + min(DEX +4, maxDex 2) = 16, stealthDisadvantage = true)
  const scaleMail = findBySlug('bg3_item_scale_mail');
  res = equipBg3Item({ inventory: [], equipment: createEmptyBg3Equipment(), item: scaleMail, itemsCatalog: catalog });
  eff = calculateEffectiveStats({ dex: 18, str: 14, inventory: res.inventory, equipment: res.equipment }, catalog);
  assert.equal(eff.effectiveBaseAC, 16);
  assert.equal(eff.stealthDisadvantage, true);

  // 4. Heavy Armor (Plate Armor: Base 18, maxDex 0 -> ignores DEX +4; warns when STR < 15)
  const plate = findBySlug('bg3_item_plate_armor');
  res = equipBg3Item({ inventory: [], equipment: createEmptyBg3Equipment(), item: plate, itemsCatalog: catalog });
  eff = calculateEffectiveStats({ dex: 18, str: 12, inventory: res.inventory, equipment: res.equipment }, catalog);
  assert.equal(eff.effectiveBaseAC, 18);
  assert.ok(eff.minStrengthWarning && eff.minStrengthWarning.includes('15'));

  // With STR 16 -> no warning + add Wooden Shield (+2) => 20
  const shield = findBySlug('bg3_item_wooden_shield');
  res = equipBg3Item({ inventory: res.inventory, equipment: res.equipment, item: shield, itemsCatalog: catalog });
  eff = calculateEffectiveStats({ dex: 18, str: 16, inventory: res.inventory, equipment: res.equipment }, catalog);
  assert.equal(eff.minStrengthWarning, null);
  assert.equal(eff.effectiveBaseAC, 20);

  // 5. Passive Accessories: Ring of Protection (+1 AC, +1 Save) & Cloak of Fire Resistance (+1 AC, fire resist)
  const ring = findBySlug('bg3_item_ring_of_protection');
  const cloak = findBySlug('bg3_item_cloak_of_fire_resistance');
  res = equipBg3Item({ inventory: res.inventory, equipment: res.equipment, item: ring, itemsCatalog: catalog });
  res = equipBg3Item({ inventory: res.inventory, equipment: res.equipment, item: cloak, itemsCatalog: catalog });
  eff = calculateEffectiveStats({ dex: 18, str: 16, inventory: res.inventory, equipment: res.equipment }, catalog);
  assert.equal(eff.effectiveBaseAC, 22);
  assert.equal(eff.savingThrowBonus, 1);
  assert.equal(eff.effectiveResistances.includes('fire'), true);

  // 6. Ability Score Bonus Accessory: Gauntlets +2 STR (16 -> 18 => mod +4)
  const strBelt = normalizeBg3ItemRecord({
    id: 'bg3_item_belt_hill_giant',
    slug: 'bg3_item_belt_hill_giant',
    name: 'Dev Gücü Kemeri',
    item_type: 'accessory',
    slot_hint: 'amulet',
    stat_bonuses: { abilityBonuses: { str: 2 }, speedBonus: 10, visionRangeBonus: 2 }
  });
  res = equipBg3Item({ inventory: res.inventory, equipment: res.equipment, item: strBelt, itemsCatalog: [...catalog, strBelt] });
  eff = calculateEffectiveStats({ dex: 18, str: 16, speed: 30, vision_range: 6, inventory: res.inventory, equipment: res.equipment }, [...catalog, strBelt]);
  assert.equal(eff.effectiveAbilities.str, 18);
  assert.equal(eff.effectiveMods.str, 4);
  assert.equal(eff.effectiveSpeed, 40);
  assert.equal(eff.effectiveVisionRange, 8);

  // 7. Manual AC Override beats equipment calculation
  eff = calculateEffectiveStats({ dex: 18, str: 16, ac_override: 15, inventory: res.inventory, equipment: res.equipment }, catalog);
  assert.equal(eff.effectiveBaseAC, 15);
  assert.match(eff.acBreakdown, /15/);
});

test('BG3 equipBg3Item enforces 2H vs off-hand conflict, ranged independence, shield slot guard & stack split', () => {
  const catalog = DEFAULT_BG3_STARTER_ITEMS.map(it => normalizeBg3ItemRecord(it));
  const findBySlug = (slug) => catalog.find(i => i.slug === slug);
  const longsword = findBySlug('bg3_item_longsword');
  const greatsword = findBySlug('bg3_item_greatsword');
  const shield = findBySlug('bg3_item_wooden_shield');
  const longbow = findBySlug('bg3_item_longbow');
  const dagger = findBySlug('bg3_item_dagger');

  // Cannot equip Shield to mainHand
  const badShield = equipBg3Item({ inventory: [], equipment: createEmptyBg3Equipment(), item: shield, targetSlot: 'mainHand', itemsCatalog: catalog });
  assert.equal(badShield.ok, false);

  // Equip Longsword (mainHand) + Shield (offHand) + Longbow (ranged) together
  let r = equipBg3Item({ inventory: [], equipment: createEmptyBg3Equipment(), item: longsword, targetSlot: 'mainHand', itemsCatalog: catalog });
  r = equipBg3Item({ inventory: r.inventory, equipment: r.equipment, item: shield, targetSlot: 'offHand', itemsCatalog: catalog });
  r = equipBg3Item({ inventory: r.inventory, equipment: r.equipment, item: longbow, targetSlot: 'ranged', itemsCatalog: catalog });
  assert.ok(r.equipment.mainHand && r.equipment.offHand && r.equipment.ranged);

  // Equip Greatsword (two_handed) -> auto unequips Shield from offHand, keeps ranged Longbow intact
  r = equipBg3Item({ inventory: r.inventory, equipment: r.equipment, item: greatsword, targetSlot: 'mainHand', itemsCatalog: catalog });
  assert.equal(r.ok, true);
  assert.ok(r.equipment.mainHand);
  assert.equal(r.equipment.offHand, null);
  assert.ok(r.equipment.ranged);
  assert.equal(r.warnings.length > 0, true);

  // Now equip Shield -> auto unequips 2H Greatsword from mainHand
  r = equipBg3Item({ inventory: r.inventory, equipment: r.equipment, item: shield, targetSlot: 'offHand', itemsCatalog: catalog });
  assert.equal(r.ok, true);
  assert.equal(r.equipment.mainHand, null);
  assert.ok(r.equipment.offHand);

  // Non-light Longsword in offHand produces warning
  r = equipBg3Item({ inventory: [], equipment: createEmptyBg3Equipment(), item: longsword, targetSlot: 'offHand', itemsCatalog: catalog });
  assert.equal(r.ok, true);
  assert.ok(r.warnings.some(w => w?.code === 'non_light_offhand' || /Light|Hafif/i.test(w?.message || String(w))));

  // Unequip works cleanly
  const afterUnequip = unequipBg3Slot({ inventory: r.inventory, equipment: r.equipment, slot: 'offHand' });
  assert.equal(afterUnequip.equipment.offHand, null);
  assert.equal(afterUnequip.inventory.every(e => e.equippedSlot === null), true);

  // Stack split when quantity=2 in bag and equipping one Dagger
  let inv = addBg3ItemToInventory({ inventory: [], item: dagger, quantity: 2 });
  assert.equal(inv.length, 1);
  inv[0].quantity = 2;
  const dualRes = equipBg3Item({ inventory: inv, equipment: createEmptyBg3Equipment(), invId: inv[0].invId, targetSlot: 'mainHand', itemsCatalog: catalog });
  assert.equal(dualRes.ok, true);
  assert.equal(dualRes.inventory.length, 2);
  assert.equal(dualRes.inventory.filter(e => e.equippedSlot === 'mainHand').length, 1);
  assert.equal(dualRes.inventory.filter(e => e.equippedSlot === null && e.quantity === 1).length, 1);

  // Remove item cleans equipment slot too
  const rmRes = removeBg3ItemFromInventory({ inventory: dualRes.inventory, equipment: dualRes.equipment, invId: dualRes.equipment.mainHand });
  assert.equal(rmRes.equipment.mainHand, null);
});

test('API /api/items CRUD and PUT /api/characters/:charId auto-recalculate effective AC', async () => {
  const { createServerState } = require('../server/state');
  const { createPersistenceManager } = require('../server/persistence');
  const { createCombatEngine } = require('../server/combat-engine');
  const { registerApiRoutes } = require('../server/routes/api');

  const state = createServerState();
  state.bg3Items = DEFAULT_BG3_STARTER_ITEMS.map(it => normalizeBg3ItemRecord(it));
  const catalog = state.bg3Items;

  const getHandlers = {};
  const postHandlers = {};
  const putHandlers = {};
  const deleteHandlers = {};
  const emittedEvents = [];

  const fakeApp = {
    use: () => {},
    get: (p, h) => { getHandlers[p] = h; },
    post: (p, h) => { postHandlers[p] = h; },
    put: (p, h) => { putHandlers[p] = h; },
    delete: (p, h) => { deleteHandlers[p] = h; }
  };
  const fakeIo = {
    emit: (ev, payload) => emittedEvents.push({ ev, payload }),
    to: () => ({ emit: () => {} }),
    on: () => {}
  };
  const persistence = createPersistenceManager({ supabase: null, state });
  const combatEngine = createCombatEngine({ io: fakeIo, supabase: null, state, persistence });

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

  const makeRes = () => ({
    statusCode: 200,
    body: null,
    status(c) { this.statusCode = c; return this; },
    json(b) { this.body = b; return this; }
  });

  // 1. GET /api/items returns seeded catalog
  let res = makeRes();
  await getHandlers['/api/items']({ params: {}, body: {} }, res);
  assert.equal(res.statusCode, 200);
  assert.ok(Array.isArray(res.body) && res.body.length >= 10);

  // 2. POST /api/items adds a new item & broadcasts bg3ItemsUpdated
  res = makeRes();
  await postHandlers['/api/items']({
    body: {
      name: 'Mithral Zincir Zırh',
      item_type: 'armor',
      rarity: 'uncommon',
      armor_data: { armorType: 'medium', baseAC: 15, maxDexBonus: 2, enchantBonus: 0, stealthDisadvantage: false }
    }
  }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  const createdId = res.body.item.id;
  assert.ok(emittedEvents.some(e => e.ev === 'bg3ItemsUpdated'));

  // 3. PUT /api/items/:itemId updates rarity & name
  res = makeRes();
  await putHandlers['/api/items/:itemId']({
    params: { itemId: createdId },
    body: { name: 'Mithral Zırh +1', rarity: 'rare' }
  }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.item.name, 'Mithral Zırh +1');
  assert.equal(res.body.item.rarity, 'rare');

  // 4. PUT /api/characters/:charId equips Plate Armor (18) + Wooden Shield (+2) -> AC becomes 20
  const plate = catalog.find(i => i.slug === 'bg3_item_plate_armor');
  const shield = catalog.find(i => i.slug === 'bg3_item_wooden_shield');
  let eqState = equipBg3Item({ inventory: [], equipment: createEmptyBg3Equipment(), item: plate, itemsCatalog: catalog });
  eqState = equipBg3Item({ inventory: eqState.inventory, equipment: eqState.equipment, item: shield, itemsCatalog: catalog });

  state.players['sock_p1'] = {
    id: 'sock_p1',
    character: {
      id: 'char_uuid_1',
      name: 'Shadowheart',
      str: 16,
      dex: 14,
      ac: 12,
      ac_bonus: 0,
      inventory: [],
      equipment: createEmptyBg3Equipment()
    }
  };

  res = makeRes();
  await putHandlers['/api/characters/:charId']({
    params: { charId: 'char_uuid_1' },
    body: { inventory: eqState.inventory, equipment: eqState.equipment }
  }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(state.players['sock_p1'].character.ac, 20);
  assert.ok(emittedEvents.some(e => e.ev === 'characterUpdated' && e.payload.updates.ac === 20));

  // 5. DELETE /api/items/:itemId removes custom item
  res = makeRes();
  await deleteHandlers['/api/items/:itemId']({ params: { itemId: createdId } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(state.bg3Items.some(i => i.id === createdId), false);
});

// ============================================================
// PHASE 2: WEAPON HOTBAR GENERATION, RULES, WEAPON ACTIONS & SHORT REST TESTS
// ============================================================

test('BG3 generateWeaponCombatActions handles Unarmed Strike, Versatile, Finesse/Thrown, Off-Hand, Ranged, Reach/Cleave & Cooldowns', () => {
  assert.ok(Array.isArray(BG3_WEAPON_SUBTYPES) && BG3_WEAPON_SUBTYPES.includes('longsword'));
  assert.ok(WEAPON_ACTIONS_REGISTRY.cleave && WEAPON_ACTIONS_REGISTRY.lacerate && WEAPON_ACTIONS_REGISTRY.pommel_strike);
  assert.deepEqual(deriveDefaultWeaponActions({ weaponSubtype: 'longsword', properties: ['versatile'] }), ['lacerate', 'pommel_strike']);
  assert.deepEqual(normalizeUsedWeaponActions(['Lacerate', 'unknown_key', 'lacerate']), ['lacerate']);

  const catalog = DEFAULT_BG3_STARTER_ITEMS.map(it => normalizeBg3ItemRecord(it));
  const findBySlug = (slug) => catalog.find(i => i.slug === slug);

  // 1. Empty mainHand -> Unarmed Strike (1 + STR mod bludgeoning)
  const monkChar = { str: 16, dex: 12, level: 1, inventory: [], equipment: createEmptyBg3Equipment() };
  const unarmedActions = generateWeaponCombatActions(monkChar, catalog);
  assert.equal(unarmedActions.length, 1);
  assert.equal(unarmedActions[0].id, 'bg3_auto_unarmed');
  assert.equal(unarmedActions[0].dicePools.phys.bonus, 4); // 1 + STR(+3)
  assert.equal(unarmedActions[0].physicalDamageType, 'bludgeoning');

  // 2. Versatile Longsword: 1d10 when offHand empty -> 1d8 when shield equipped; also generates Lacerate + Pommel Strike
  const longsword = findBySlug('bg3_item_longsword');
  const shield = findBySlug('bg3_item_wooden_shield');
  let eq = equipBg3Item({ inventory: [], equipment: createEmptyBg3Equipment(), item: longsword, itemsCatalog: catalog });
  const warrior1 = { str: 16, dex: 10, level: 1, ...eq };
  const actsEmptyOff = generateWeaponCombatActions(warrior1, catalog);
  const mainAct1 = actsEmptyOff.find(a => a.id === 'bg3_auto_mainhand');
  assert.equal(mainAct1.isVersatileActive, true);
  assert.equal(mainAct1.dicePools.phys.dice.d10, 1);
  assert.equal(mainAct1.dicePools.phys.dice.d8, undefined);
  assert.ok(actsEmptyOff.some(a => a.weaponActionKey === 'lacerate'));
  assert.ok(actsEmptyOff.some(a => a.weaponActionKey === 'pommel_strike' && a.actionCost === 'bonus_action'));

  eq = equipBg3Item({ inventory: eq.inventory, equipment: eq.equipment, item: shield, itemsCatalog: catalog });
  const warriorShield = { str: 16, dex: 10, level: 1, ...eq };
  const mainActShield = generateWeaponCombatActions(warriorShield, catalog).find(a => a.id === 'bg3_auto_mainhand');
  assert.equal(mainActShield.isVersatileActive, false);
  assert.equal(mainActShield.dicePools.phys.dice.d8, 1);

  // 3. Finesse + Thrown + Off-Hand Bonus Action rule (omits positive stat mod from damage, keeps negative mod)
  const dagger = findBySlug('bg3_item_dagger');
  const longbow = findBySlug('bg3_item_longbow');
  let rogueEq = equipBg3Item({ inventory: [], equipment: createEmptyBg3Equipment(), item: longsword, itemsCatalog: catalog });
  // Swap to dagger mainHand + dagger offHand + longbow ranged
  rogueEq = equipBg3Item({ inventory: rogueEq.inventory, equipment: rogueEq.equipment, item: dagger, targetSlot: 'mainHand', itemsCatalog: catalog });
  rogueEq = equipBg3Item({ inventory: rogueEq.inventory, equipment: rogueEq.equipment, item: dagger, targetSlot: 'offHand', itemsCatalog: catalog });
  rogueEq = equipBg3Item({ inventory: rogueEq.inventory, equipment: rogueEq.equipment, item: longbow, targetSlot: 'ranged', itemsCatalog: catalog });

  const roguePos = { str: 10, dex: 16, level: 1, ...rogueEq };
  const rogueActs = generateWeaponCombatActions(roguePos, catalog);
  const rogueMain = rogueActs.find(a => a.id === 'bg3_auto_mainhand');
  const rogueThrow = rogueActs.find(a => a.id === 'bg3_auto_throw_main');
  const rogueOff = rogueActs.find(a => a.id === 'bg3_auto_offhand');
  const rogueRanged = rogueActs.find(a => a.id === 'bg3_auto_ranged');
  const rogueHamstring = rogueActs.find(a => a.weaponActionKey === 'hamstring_shot');

  assert.equal(rogueMain.stat, 'DEX');
  assert.equal(rogueMain.dicePools.phys.bonus, 3);
  assert.equal(rogueThrow.deliveryType, 'projectile');
  assert.equal(rogueOff.actionCost, 'bonus_action');
  assert.equal(rogueOff.isOffHandAttack, true);
  assert.equal(rogueOff.dicePools.phys.bonus, 0); // Positive DEX(+3) NOT added to off-hand damage
  assert.ok(rogueRanged && rogueRanged.deliveryType === 'projectile' && rogueRanged.stat === 'DEX');
  assert.ok(rogueHamstring && rogueHamstring.onHitSave?.stat === 'CON');

  const rogueNeg = { str: 6, dex: 8, level: 1, ...rogueEq };
  const rogueNegOff = generateWeaponCombatActions(rogueNeg, catalog).find(a => a.id === 'bg3_auto_offhand');
  assert.equal(rogueNegOff.dicePools.phys.bonus, -1); // Negative DEX(-1) IS deducted from off-hand damage

  // 4. Reach (2 cells) + Cleave AoE cone (maxTargets: 3, 0.5x damageMultiplier, excludeAttacker) + Short Rest cooldown flag
  const halberd = findBySlug('bg3_item_halberd');
  let polearmEq = equipBg3Item({ inventory: [], equipment: createEmptyBg3Equipment(), item: halberd, itemsCatalog: catalog });
  const sentinel = {
    str: 18,
    dex: 10,
    level: 5,
    used_weapon_actions: ['cleave'],
    ...polearmEq
  };
  const sentinelActs = generateWeaponCombatActions(sentinel, catalog);
  const halberdMain = sentinelActs.find(a => a.id === 'bg3_auto_mainhand');
  const cleaveAct = sentinelActs.find(a => a.weaponActionKey === 'cleave');
  assert.equal(halberdMain.rangeNormal, 2);
  assert.equal(halberdMain.maxRangeCells, 2);
  assert.equal(cleaveAct.targetType, 'aoe');
  assert.equal(cleaveAct.aoeShape, 'cone');
  assert.equal(cleaveAct.maxTargets, 3);
  assert.equal(cleaveAct.damageMultiplier, 0.5);
  assert.equal(cleaveAct.excludeAttacker, true);
  assert.equal(cleaveAct.isOnCooldown, true);
});

test('API /api/combat/attack, /api/combat/apply-damage & /api/combat/short-rest handle Cleave 0.5x, Lacerate onHitSave, Cooldowns & Short Rest', async () => {
  const { createServerState } = require('../server/state');
  const { createPersistenceManager } = require('../server/persistence');
  const { createCombatEngine } = require('../server/combat-engine');
  const { registerApiRoutes } = require('../server/routes/api');

  const state = createServerState();
  state.bg3Items = DEFAULT_BG3_STARTER_ITEMS.map(it => normalizeBg3ItemRecord(it));

  const postHandlers = {};
  const emittedEvents = [];
  const fakeApp = {
    use: () => {},
    get: () => {},
    post: (p, h) => { postHandlers[p] = h; },
    put: () => {},
    delete: () => {}
  };
  const fakeIo = {
    emit: (ev, payload) => emittedEvents.push({ ev, payload }),
    to: () => ({ emit: () => {} }),
    on: () => {}
  };
  const persistence = createPersistenceManager({ supabase: null, state });
  const combatEngine = createCombatEngine({ io: fakeIo, supabase: null, state, persistence });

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

  state.players['sock_hero'] = {
    id: 'sock_hero',
    name: 'Lae\'zel',
    character: {
      id: 'char_hero_1',
      name: 'Lae\'zel',
      str: 18,
      dex: 12,
      con: 16,
      level: 5,
      ac: 18,
      current_hp: 44,
      max_hp: 44,
      used_weapon_actions: []
    }
  };
  state.markers['npc_gob_1'] = {
    id: 'npc_gob_1',
    name: 'Goblin Bruiser',
    ac: 13,
    hp: 30,
    maxHp: 30,
    level: 1,
    stats: { str: 10, dex: 12, con: 8, int: 8, wis: 8, cha: 8 },
    saving_throw_proficiencies: []
  };

  const makeRes = () => ({
    statusCode: 200,
    body: null,
    status(c) { this.statusCode = c; return this; },
    json(b) { this.body = b; return this; }
  });

  // 1. Cleave (0.5x damageMultiplier) + onHitSave Lacerate test via /api/combat/attack
  let res = makeRes();
  await postHandlers['/api/combat/attack']({
    body: {
      attacker: { type: 'character', id: 'char_hero_1' },
      attackerStats: { stat: 18, bonus: 0, level: 5, useBg3Math: true },
      target: { type: 'marker', id: 'npc_gob_1' },
      targetAC: 13,
      attackType: 'physical',
      actionNature: 'damage',
      autoHit: true,
      attackCount: 1,
      damageMultiplier: 0.5,
      flatAttackBonus: 2,
      weaponActionKey: 'lacerate',
      onHitSave: {
        stat: 'CON',
        dc: 35,
        effectId: 'bg3_wa_lacerate',
        effectName: 'Kanama (Bleeding)',
        icon: '🩸',
        duration: 2,
        floatingText: '🩸 KANAMA!',
        effects: { dotDamage: { min: 1, max: 4, type: 'slashing' } }
      },
      physical: { dice: {}, bonus: 11, damageType: 'slashing' },
      element1: { dice: {}, bonus: 0, damageType: 'fire' },
      element2: { dice: {}, bonus: 0, damageType: 'cold' }
    }
  }, res);

  assert.equal(res.statusCode, 200);
  // 11 base damage * 0.5 = floor(5.5) = 5
  assert.equal(res.body.totalDamage, 5);
  assert.equal(res.body.weaponActionKey, 'lacerate');
  assert.ok(res.body.onHitSaveResult);
  assert.equal(res.body.onHitSaveResult.passed, false);
  assert.equal(res.body.onHitSaveResult.stat, 'CON');
  assert.equal(res.body.onHitSaveResult.floatingText, '🩸 KANAMA!');
  assert.ok(res.body.statusEffectsToApply.some(e => e.name === 'Kanama (Bleeding)'));
  const attackResBody = res.body;

  // 1b. Non-autoHit with large flatAttackBonus vs AC guarantees hit and reflects flatAttackBonus in modifiedRoll
  res = makeRes();
  await postHandlers['/api/combat/attack']({
    body: {
      attacker: { type: 'character', id: 'char_hero_1' },
      attackerStats: { stat: 18, bonus: 0, level: 5, useBg3Math: true },
      target: { type: 'marker', id: 'npc_gob_1' },
      targetAC: 13,
      attackType: 'physical',
      actionNature: 'damage',
      autoHit: false,
      attackCount: 1,
      flatAttackBonus: 20,
      physical: { dice: {}, bonus: 4, damageType: 'slashing' },
      element1: { dice: {}, bonus: 0, damageType: 'fire' },
      element2: { dice: {}, bonus: 0, damageType: 'cold' }
    }
  }, res);
  assert.equal(res.statusCode, 200);
  assert.ok(res.body.attacks[0].modifiedRoll >= res.body.attacks[0].hitRoll + 20);

  // 2. Apply Damage records weaponActionKey into used_weapon_actions & emits weaponActionStatusImpact
  res = makeRes();
  await postHandlers['/api/combat/apply-damage']({
    body: {
      targetType: 'marker',
      targetId: 'npc_gob_1',
      damage: 5,
      attackerType: 'character',
      attackerId: 'char_hero_1',
      statusEffectsToApply: attackResBody.statusEffectsToApply || [],
      weaponActionKey: 'lacerate',
      onHitFloatingText: '🩸 KANAMA!'
    }
  }, res);

  assert.equal(res.statusCode, 200);
  assert.equal(state.markers['npc_gob_1'].hp, 25);
  assert.deepEqual(state.players['sock_hero'].character.used_weapon_actions, ['lacerate']);
  assert.ok(emittedEvents.some(e => e.ev === 'weaponActionStatusImpact' && e.payload.text === '🩸 KANAMA!'));

  // 3. Short Rest resets used_weapon_actions back to []
  res = makeRes();
  await postHandlers['/api/combat/short-rest']({
    body: { targetType: 'character', targetId: 'char_hero_1' }
  }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.deepEqual(state.players['sock_hero'].character.used_weapon_actions, []);
});
