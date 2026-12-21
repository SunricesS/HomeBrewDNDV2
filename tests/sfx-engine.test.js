const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const sfx = require('../public/js/sfx-engine');

const ROOT_DIR = path.join(__dirname, '..');

test('normalizeSfxPreferences: clamps volume, preserves 0, and fills defaults safely', () => {
  const def = sfx.normalizeSfxPreferences(null);
  assert.deepEqual(def, {
    muted: false,
    volume: 0.5,
    categories: { combat: true, alerts: true, environment: true }
  });

  const zeroVol = sfx.normalizeSfxPreferences({ volume: 0, muted: false });
  assert.equal(zeroVol.volume, 0);
  assert.equal(zeroVol.muted, false);

  const clampedHigh = sfx.normalizeSfxPreferences({ volume: 3.4, muted: 1, categories: { alerts: false } });
  assert.equal(clampedHigh.volume, 1);
  assert.equal(clampedHigh.muted, true);
  assert.deepEqual(clampedHigh.categories, { combat: true, alerts: false, environment: true });

  const clampedLow = sfx.normalizeSfxPreferences({ volume: -0.5, categories: { combat: false, environment: false } });
  assert.equal(clampedLow.volume, 0);
  assert.deepEqual(clampedLow.categories, { combat: false, alerts: true, environment: false });

  const nanVol = sfx.normalizeSfxPreferences({ volume: 'not-a-number' });
  assert.equal(nanVol.volume, 0.5);
});

test('shouldPlaySfx: respects mute, disabled categories, and AoE ~100ms cooldown', () => {
  const prefs = sfx.normalizeSfxPreferences({ muted: false, volume: 0.6 });
  const lastMap = new Map();

  // AoE hits 5 targets in the same 100ms window -> plays only once
  assert.equal(sfx.shouldPlaySfx('explosion', 'combat', prefs, lastMap, 1000, 100), true);
  assert.equal(sfx.shouldPlaySfx('explosion', 'combat', prefs, lastMap, 1015, 100), false);
  assert.equal(sfx.shouldPlaySfx('explosion', 'combat', prefs, lastMap, 1040, 100), false);
  assert.equal(sfx.shouldPlaySfx('explosion', 'combat', prefs, lastMap, 1075, 100), false);
  assert.equal(sfx.shouldPlaySfx('explosion', 'combat', prefs, lastMap, 1099, 100), false);

  // After cooldown elapses -> plays again
  assert.equal(sfx.shouldPlaySfx('explosion', 'combat', prefs, lastMap, 1100, 100), true);

  // Muted -> blocked
  const mutedPrefs = sfx.normalizeSfxPreferences({ muted: true, volume: 0.8 });
  assert.equal(sfx.shouldPlaySfx('melee_hit', 'combat', mutedPrefs, new Map(), 2000), false);

  // Volume 0 -> blocked
  const zeroPrefs = sfx.normalizeSfxPreferences({ muted: false, volume: 0 });
  assert.equal(sfx.shouldPlaySfx('melee_hit', 'combat', zeroPrefs, new Map(), 2000), false);

  // Category disabled -> blocked for that category only
  const noAlerts = sfx.normalizeSfxPreferences({ categories: { alerts: false } });
  const plainObjMap = {};
  assert.equal(sfx.shouldPlaySfx('your_turn', null, noAlerts, plainObjMap, 3000), false);
  assert.equal(sfx.shouldPlaySfx('door_open', null, noAlerts, plainObjMap, 3000), true);
});

test('resolveImpactSfxCue & resolveBatchImpactSfx: enforces priority crit_hit > immune_block > explosion > heal_potion > melee_hit/spell_cast > miss', () => {
  assert.equal(
    sfx.resolveImpactSfxCue({ isCritical: true, isImmune: true, isExplosion: true, heal: 10, damage: 25 }),
    'crit_hit'
  );
  assert.equal(
    sfx.resolveImpactSfxCue({ isImmune: true, damage: 0, floatingTexts: ['🛡️ Bağışık'] }, { deliveryType: 'aoe' }),
    'immune_block'
  );
  assert.equal(
    sfx.resolveImpactSfxCue({ damage: 0, floatingTexts: ['🛡️ KALKAN (Shield): Engellendi'] }),
    'immune_block'
  );
  assert.equal(
    sfx.resolveImpactSfxCue({ damage: 24, heal: 5 }, { deliveryType: 'ranged_aoe' }),
    'explosion'
  );
  // AoE heal (0 damage, >0 heal) must play heal_potion instead of explosion
  assert.equal(
    sfx.resolveImpactSfxCue({ damage: 0, heal: 14 }, { deliveryType: 'aoe' }),
    'heal_potion'
  );
  assert.equal(
    sfx.resolveImpactSfxCue({ damage: 9, attackType: 'physical', damageType: 'slashing' }),
    'melee_hit'
  );
  assert.equal(
    sfx.resolveImpactSfxCue({ damage: 11, attackType: 'spell' }),
    'spell_cast'
  );
  assert.equal(
    sfx.resolveImpactSfxCue({ damage: 0, isMiss: true, missCount: 1 }),
    'miss'
  );

  // Batch resolution picks highest priority across targets and detects downed/dead transitions
  const batchRes = sfx.resolveBatchImpactSfx({
    deliveryType: 'aoe',
    targets: [
      { targetType: 'marker', targetId: 'm1', damage: 0, isMiss: true, oldHp: 12, newHp: 12 },
      { targetType: 'marker', targetId: 'm2', damage: 18, isCritical: true, oldHp: 15, newHp: 0, deathSaves: { status: 'dead' } }
    ]
  });
  assert.equal(batchRes.cue, 'crit_hit');
  assert.equal(batchRes.hasDownedOrDead, true);
});

test('detectTurnAlertTransition: skips initial load and same-turn updates, alerts on own turn, and resets on combat end', () => {
  const viewer = { role: 'player', mySocketId: 'sock_p1', myCharacterId: 'char_1' };
  let tracker = { initialized: false, active: false, turnKey: null };

  // 1. Initial mid-combat load -> silent
  const initState = {
    active: true,
    round: 1,
    currentTurnIndex: 0,
    combatants: [
      { id: 'sock_p1', characterId: 'char_1', isMarker: false },
      { id: 'm_gob', isMarker: true }
    ]
  };
  let res = sfx.detectTurnAlertTransition(tracker, initState, viewer);
  assert.equal(res.shouldPlay, false);
  tracker = res.nextState;

  // 2. Same turn HP update -> silent
  res = sfx.detectTurnAlertTransition(tracker, { ...initState, round: 1, currentTurnIndex: 0 }, viewer);
  assert.equal(res.shouldPlay, false);
  tracker = res.nextState;

  // 3. Turn advances to NPC -> silent for player
  res = sfx.detectTurnAlertTransition(tracker, { ...initState, currentTurnIndex: 1 }, viewer);
  assert.equal(res.shouldPlay, false);
  tracker = res.nextState;

  // 4. Turn advances back to player's character -> alerts
  res = sfx.detectTurnAlertTransition(tracker, { ...initState, round: 2, currentTurnIndex: 0 }, viewer);
  assert.equal(res.shouldPlay, true);
  tracker = res.nextState;

  // 5. Combat ends -> resets turnKey so next combat's first turn alerts properly
  res = sfx.detectTurnAlertTransition(tracker, { active: false, combatants: [] }, viewer);
  assert.equal(res.shouldPlay, false);
  assert.equal(res.nextState.active, false);
  assert.equal(res.nextState.turnKey, null);
  tracker = res.nextState;

  // 6. New combat starts with player at Turn 0 -> alerts immediately!
  res = sfx.detectTurnAlertTransition(tracker, initState, viewer);
  assert.equal(res.shouldPlay, true);

  // 7. DM receives alert on NPC turn, not on terrain marker
  let dmTracker = { initialized: true, active: true, turnKey: '1:0:sock_p1' };
  const dmResNpc = sfx.detectTurnAlertTransition(dmTracker, { ...initState, currentTurnIndex: 1 }, { role: 'dm' });
  assert.equal(dmResNpc.shouldPlay, true);
  const dmResTerrain = sfx.detectTurnAlertTransition(
    dmTracker,
    { active: true, round: 1, currentTurnIndex: 1, combatants: [initState.combatants[0], { id: 'terr_1', isMarker: true, objectType: 'terrain' }] },
    { role: 'dm' }
  );
  assert.equal(dmResTerrain.shouldPlay, false);
});

test('Requirement 1: drops audio before first user gesture without queuing, allows test gesture & background tabs when running', () => {
  assert.equal(sfx.canPlayWithAudioState('uninitialized'), false);
  assert.equal(sfx.canPlayWithAudioState('suspended'), false);
  assert.equal(sfx.canPlayWithAudioState('suspended', { fromUserGesture: true }), true);
  assert.equal(sfx.canPlayWithAudioState('closed', { fromUserGesture: true }), false);

  // Once running, background tab (document.hidden = true) must still play alerts like your_turn / reaction_prompt
  assert.equal(sfx.canPlayWithAudioState('running', { documentHidden: true }), true);
  assert.equal(sfx.canPlayWithAudioState('running', { documentHidden: false }), true);
});

test('Requirement 2: Fog of War spatial anti-spoiler blocks secret lock and hidden door/jump/surface SFX for players', () => {
  // Secret lock toggle -> DM hears, player never hears
  assert.equal(sfx.shouldPlaySpatialSfx({ isDm: false, fogEnabled: false, isVisibleToPlayer: true, isSecretLockAction: true }), false);
  assert.equal(sfx.shouldPlaySpatialSfx({ isDm: true, fogEnabled: true, isVisibleToPlayer: false, isSecretLockAction: true }), true);

  // Fog enabled -> hidden door/jump/surface blocked for players, visible allowed
  assert.equal(sfx.shouldPlaySpatialSfx({ isDm: false, fogEnabled: true, isVisibleToPlayer: false }), false);
  assert.equal(sfx.shouldPlaySpatialSfx({ isDm: false, fogEnabled: true, isVisibleToPlayer: true }), true);

  // DM always hears even under Fog
  assert.equal(sfx.shouldPlaySpatialSfx({ isDm: true, fogEnabled: true, isVisibleToPlayer: false }), true);

  // Fog disabled -> non-secret events allowed for players
  assert.equal(sfx.shouldPlaySpatialSfx({ isDm: false, fogEnabled: false, isVisibleToPlayer: false }), true);
});

test('Requirement 3 + Headless & Legacy Guard: Node headless safety, player UI accessibility, pan filter, and no legacy DB touches', () => {
  // Headless Node safety (no AudioContext / window / document)
  assert.equal(sfx.getAudioState(), 'uninitialized');
  assert.doesNotThrow(() => {
    assert.equal(sfx.play('melee_hit'), false);
    assert.equal(sfx.testSound(), false);
    const p = sfx.setPrefs({ volume: 0.75, muted: false });
    assert.equal(p.volume, 0.75);
    const toggled = sfx.toggleMute();
    assert.equal(toggled.muted, true);
    sfx.setPrefs({ volume: 0.5, muted: false });
  });

  // UI player accessibility in public/game.html
  const gameHtml = fs.readFileSync(path.join(ROOT_DIR, 'public', 'game.html'), 'utf8');
  assert.match(gameHtml, /id="bg3-sfx-toggle-btn"/);
  assert.match(gameHtml, /id="bg3-sfx-popover"/);
  assert.match(gameHtml, /src="js\/sfx-engine\.js/);
  const sfxWrapMatch = gameHtml.match(/<div class="bg3-sfx-wrap"[\s\S]*?<button[\s\S]*?id="bg3-sfx-toggle-btn"[\s\S]*?>/);
  assert.ok(sfxWrapMatch, 'SFX wrap and toggle button must exist in game.html');
  assert.ok(!/dm-only/.test(sfxWrapMatch[0]), 'SFX control must remain visible to players (no dm-only class)');

  // Pan filter exclusion in drawing-camera.js
  const drawingCam = fs.readFileSync(path.join(ROOT_DIR, 'public', 'js', 'client', 'drawing-camera.js'), 'utf8');
  assert.match(drawingCam, /#bg3-sfx-wrap/);
  assert.match(drawingCam, /#bg3-sfx-toggle-btn/);
  assert.match(drawingCam, /#bg3-sfx-popover/);

  // No raw AudioContext construction outside public/js/sfx-engine.js
  const clientFiles = [
    path.join(ROOT_DIR, 'public', 'js', 'combat-effects.js'),
    path.join(ROOT_DIR, 'public', 'js', 'client', 'socket-bootstrap.js'),
    path.join(ROOT_DIR, 'public', 'js', 'attack-panel.js')
  ];
  for (const f of clientFiles) {
    const src = fs.readFileSync(f, 'utf8');
    assert.ok(!/new\s*\(\s*window\.AudioContext|new\s+AudioCtx\b/.test(src), `No raw AudioContext should remain in ${path.basename(f)}`);
  }

  // Legacy Supabase tables untouched in sfx-engine.js & api.js patch
  const sfxSrc = fs.readFileSync(path.join(ROOT_DIR, 'public', 'js', 'sfx-engine.js'), 'utf8');
  assert.ok(!/public\.characters|public\.token_presets|supabase/i.test(sfxSrc));
});
