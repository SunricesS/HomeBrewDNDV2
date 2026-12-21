'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const dice3d = require('../public/js/dice-3d-engine');
const { handleRollDiceEvent } = require('../server/socket-handlers');

const ROOT = path.resolve(__dirname, '..');

function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function cross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0]
  ];
}
function len(a) { return Math.sqrt(dot(a, a)); }

test('3D polyhedra: all 6 dice (d4..d20) build valid planar unit geometries with right-handed bases', () => {
  const specs = [
    { sides: 4, verts: 4, faces: 4, polySize: 3 },
    { sides: 6, verts: 8, faces: 6, polySize: 4 },
    { sides: 8, verts: 6, faces: 8, polySize: 3 },
    { sides: 10, verts: 12, faces: 10, polySize: 4 },
    { sides: 12, verts: 20, faces: 12, polySize: 5 },
    { sides: 20, verts: 12, faces: 20, polySize: 3 }
  ];

  for (const s of specs) {
    const geom = dice3d.createDieGeometry(s.sides);
    assert.equal(geom.sides, s.sides);
    assert.equal(geom.vertices.length, s.verts, `d${s.sides} vertex count`);
    assert.equal(geom.faces.length, s.faces, `d${s.sides} face count`);

    const seenValues = new Set();
    for (const face of geom.faces) {
      assert.equal(face.indices.length, s.polySize, `d${s.sides} face polygon size`);
      seenValues.add(face.value);

      // Outward unit normal & orthonormal right-handed basis
      assert.ok(Math.abs(len(face.normal) - 1) < 1e-6, `d${s.sides} normal unit length`);
      assert.ok(Math.abs(len(face.up) - 1) < 1e-6, `d${s.sides} up unit length`);
      assert.ok(Math.abs(len(face.right) - 1) < 1e-6, `d${s.sides} right unit length`);
      assert.ok(dot(face.normal, face.center) > 0, `d${s.sides} normal points outward`);
      assert.ok(Math.abs(dot(face.normal, face.up)) < 1e-6, `d${s.sides} normal perpendicular to up`);
      assert.ok(Math.abs(dot(face.normal, face.right)) < 1e-6, `d${s.sides} normal perpendicular to right`);
      assert.ok(Math.abs(dot(face.up, face.right)) < 1e-6, `d${s.sides} up perpendicular to right`);
      const rh = dot(cross(face.right, face.up), face.normal);
      assert.ok(Math.abs(rh - 1) < 1e-6, `d${s.sides} basis must be right-handed, got ${rh}`);

      // Planarity check (crucial for d10 kites & d12 pentagons)
      const p0 = geom.vertices[face.indices[0]];
      for (const vi of face.indices) {
        const pv = geom.vertices[vi];
        const planeDist = Math.abs(dot(sub(pv, p0), face.normal));
        assert.ok(planeDist < 1e-5, `d${s.sides} face ${face.value} must be planar (err=${planeDist})`);
      }
    }

    assert.equal(seenValues.size, s.sides, `d${s.sides} must have unique values 1..${s.sides}`);
    for (let v = 1; v <= s.sides; v++) {
      assert.ok(seenValues.has(v), `d${s.sides} missing value ${v}`);
    }

    // Headless Node projection check
    const rot = dice3d.getDieRotationAtProgress(geom, 1, 0.45);
    const proj = dice3d.projectDieGeometry(geom, rot, { cx: 50, cy: 50, scale: 32 });
    assert.equal(proj.faces.length, s.faces);
    assert.equal(proj.vertices.length, s.verts);
  }
});

test('Deterministic landing & upright alignment: target face faces camera (0,0,1) with up (0,1,0) and 6/9 underline', () => {
  const dieTypes = [4, 6, 8, 10, 12, 20];
  for (const sides of dieTypes) {
    const geom = dice3d.createDieGeometry(sides);
    const targets = [...new Set([1, Math.min(6, sides), Math.min(9, sides), sides])];

    for (const target of targets) {
      const rot = dice3d.getDieRotationAtProgress(geom, target, 1);
      const proj = dice3d.projectDieGeometry(geom, rot, { cx: 100, cy: 100, scale: 40 });
      const frontMost = proj.faces[proj.faces.length - 1];
      const targetProj = proj.faces.find(f => f.value === target);

      assert.ok(targetProj, `d${sides} target ${target} missing from projection`);
      assert.equal(frontMost.value, target, `d${sides} front-most face at progress=1 must be ${target}`);
      assert.ok(Math.abs(targetProj.rotatedNormal[0]) < 1e-6);
      assert.ok(Math.abs(targetProj.rotatedNormal[1]) < 1e-6);
      assert.ok(Math.abs(targetProj.rotatedNormal[2] - 1) < 1e-6, `d${sides} target ${target} must face +Z`);
      // Strictly upright: rotated up vector equals (0, 1, 0)
      assert.ok(Math.abs(targetProj.rotatedUp[0]) < 1e-6, `d${sides} target ${target} upright X`);
      assert.ok(Math.abs(targetProj.rotatedUp[1] - 1) < 1e-6, `d${sides} target ${target} upright Y`);
      assert.ok(Math.abs(targetProj.rotatedUp[2]) < 1e-6, `d${sides} target ${target} upright Z`);
    }
  }

  // Underline check for 6 and 9 only
  assert.equal(dice3d.shouldUnderlineDigit(6), true);
  assert.equal(dice3d.shouldUnderlineDigit(9), true);
  assert.equal(dice3d.shouldUnderlineDigit(1), false);
  assert.equal(dice3d.shouldUnderlineDigit(8), false);
  assert.equal(dice3d.shouldUnderlineDigit(16), false);
  assert.equal(dice3d.shouldUnderlineDigit(20), false);
});

test('Multi-dice pool, mixed Adv/Dis (d20 only), max 20 physical dice cap, invalid faces & legacy compat', () => {
  // Normal mixed pool: 2d6 + 1d20 + 3
  const seq1 = [4, 6, 18];
  let idx1 = 0;
  const roll1 = dice3d.executeServerDiceRoll(
    { dice: [{ sides: 6, count: 2 }, { sides: 20, count: 1 }], modifier: 3, mode: 'normal' },
    { isDm: false, rollerName: 'Aldric', rollerRole: 'player' },
    () => seq1[idx1++]
  );
  assert.equal(roll1.formula, '2d6 + 1d20 + 3');
  assert.equal(roll1.subtotal, 28);
  assert.equal(roll1.total, 31);
  assert.equal(roll1.rolls.length, 3);
  assert.equal(roll1.hasNat20, false);
  assert.equal(roll1.hasNat1, false);

  // Mixed pool with Adv: ONLY d20 rolls 2 dice, d6 rolls 1 die, dropped d20 excluded from total and hasNat1
  const seqAdv = [5, 1, 17]; // d6=5, d20 pair=(1, 17) -> drop 1, keep 17
  let idxAdv = 0;
  const rollAdv = dice3d.executeServerDiceRoll(
    { dice: [{ sides: 6, count: 1 }, { sides: 20, count: 1 }], modifier: 2, mode: 'adv' },
    { isDm: false, rollerName: 'Lyra', rollerRole: 'player' },
    () => seqAdv[idxAdv++]
  );
  assert.equal(rollAdv.rolls.length, 3, 'Adv on mixed pool (1d6+1d20) rolls 3 physical dice');
  assert.equal(rollAdv.subtotal, 22, '5 + 17 = 22 (dropped 1 excluded)');
  assert.equal(rollAdv.total, 24);
  assert.equal(rollAdv.hasNat1, false, 'dropped Nat 1 must not flag hasNat1');
  assert.equal(rollAdv.rolls.filter(r => r.dropped).length, 1);
  assert.equal(rollAdv.rolls.find(r => r.dropped).value, 1);

  // Mixed pool with Dis: ONLY d20 rolls 2 dice, dropped Nat 20 ignored
  const seqDis = [4, 20, 7]; // d8=4, d20 pair=(20, 7) -> drop 20, keep 7
  let idxDis = 0;
  const rollDis = dice3d.executeServerDiceRoll(
    { dice: [{ sides: 8, count: 1 }, { sides: 20, count: 1 }], modifier: -1, mode: 'dis' },
    { isDm: true, rollerName: 'DM', rollerRole: 'dm' },
    () => seqDis[idxDis++]
  );
  assert.equal(rollDis.subtotal, 11);
  assert.equal(rollDis.total, 10);
  assert.equal(rollDis.hasNat20, false, 'dropped Nat 20 must not flag hasNat20');

  // Max 20 physical dice cap counting extra Adv/Dis d20 dice
  const capped = dice3d.normalizeDicePoolRequest({
    dice: [{ sides: 20, count: 12 }],
    mode: 'adv'
  });
  assert.equal(capped.valid, true);
  assert.equal(capped.dice[0].count, 10, '12 d20 with Adv must clamp to 10 (20 physical dice)');
  assert.equal(capped.totalPhysicalDice, 20);
  assert.equal(capped.truncated, true);

  // Mixed pool cap: 15d6 + 5d20 with Adv -> 15 + floor(5/2)*2 = 19 physical dice (2 d20 kept)
  const mixedCap = dice3d.normalizeDicePoolRequest({
    dice: [{ sides: 6, count: 15 }, { sides: 20, count: 5 }],
    mode: 'adv'
  });
  assert.equal(mixedCap.valid, true);
  assert.deepEqual(mixedCap.dice, [{ sides: 6, count: 15 }, { sides: 20, count: 2 }]);
  assert.equal(mixedCap.totalPhysicalDice, 19);

  // Invalid faces rejected
  const invalid = dice3d.normalizeDicePoolRequest({
    dice: [{ sides: 7, count: 2 }, { sides: 999, count: 1 }, { sides: 0, count: 1 }]
  });
  assert.equal(invalid.valid, false);

  // Legacy { diceType } backward compatibility
  const legacy = dice3d.normalizeDicePoolRequest({ diceType: 12, rollerName: 'Ignored' });
  assert.equal(legacy.valid, true);
  assert.deepEqual(legacy.dice, [{ sides: 12, count: 1 }]);
  assert.equal(legacy.modifier, 0);
  assert.equal(legacy.mode, 'normal');
});

test('Theme sanitization: allowlist + strict #RRGGBB hex fallback to obsidian_gold', () => {
  assert.deepEqual(dice3d.sanitizeDiceTheme('classic_vivid'), { id: 'classic_vivid' });
  assert.deepEqual(dice3d.sanitizeDiceTheme({ id: 'blood_ruby' }), { id: 'blood_ruby' });
  assert.deepEqual(
    dice3d.sanitizeDiceTheme({ id: 'custom', faceColor: '#1a2b3c', numberColor: '#fedcba' }),
    { id: 'custom', faceColor: '#1A2B3C', numberColor: '#FEDCBA' }
  );

  // Invalid theme ids & malformed/injection custom hex values must fall back to obsidian_gold
  assert.deepEqual(dice3d.sanitizeDiceTheme('nonexistent'), { id: 'obsidian_gold' });
  assert.deepEqual(dice3d.sanitizeDiceTheme('custom'), { id: 'obsidian_gold' });
  assert.deepEqual(dice3d.sanitizeDiceTheme({ id: 'custom', faceColor: '#123', numberColor: '#FFFFFF' }), { id: 'obsidian_gold' });
  assert.deepEqual(dice3d.sanitizeDiceTheme({ id: 'custom', faceColor: 'red', numberColor: '#FFFFFF' }), { id: 'obsidian_gold' });
  assert.deepEqual(dice3d.sanitizeDiceTheme({ id: 'custom', faceColor: '#112233', numberColor: 'javascript:alert(1)' }), { id: 'obsidian_gold' });
  assert.deepEqual(dice3d.sanitizeDiceTheme({ id: 'custom', faceColor: '#112233;background:red', numberColor: '#FFFFFF' }), { id: 'obsidian_gold' });
  assert.deepEqual(dice3d.sanitizeDiceTheme(null), { id: 'obsidian_gold' });
});

test('Server authority & anti-spoiler: handleRollDiceEvent enforces identity, theme sanitize, and secret DM guard', () => {
  const ioEvents = [];
  const dmEvents = [];
  const playerEvents = [];

  const ioMock = {
    emit(event, payload) {
      ioEvents.push({ event, payload });
    }
  };
  const dmSocket = {
    id: 'sock_dm',
    emit(event, payload) {
      dmEvents.push({ event, payload });
    }
  };
  const playerSocket = {
    id: 'sock_p1',
    emit(event, payload) {
      playerEvents.push({ event, payload });
    }
  };

  const state = {
    combatLogs: [],
    players: {
      sock_dm: { id: 'sock_dm', role: 'dm', profile: { username: 'GameMaster' } },
      sock_p1: { id: 'sock_p1', role: 'player', character: { name: 'Shadowheart' }, profile: { username: 'PlayerOne' } }
    }
  };

  // 1. Player tries to spoof rollerName='DM', secret=true, and malicious custom hex
  const pRes = handleRollDiceEvent(
    ioMock,
    state,
    playerSocket,
    {
      rollerName: 'DM',
      secret: true,
      dice: [{ sides: 20, count: 1 }],
      modifier: 4,
      theme: { id: 'custom', faceColor: 'url(evil)', numberColor: '#FFFFFF' }
    },
    () => 15
  );
  assert.equal(pRes.rollerName, 'Shadowheart', 'server must ignore client spoofed rollerName');
  assert.equal(pRes.rollerRole, 'player');
  assert.equal(pRes.secret, false, 'player secret:true must be coerced to false');
  assert.deepEqual(pRes.theme, { id: 'obsidian_gold' }, 'invalid theme hex must fall back to obsidian_gold');
  assert.equal(ioEvents.length, 1, 'coerced player roll must broadcast publicly');
  assert.equal(playerEvents.length, 0, 'player roll must not emit privately');
  assert.equal(state.combatLogs.length, 1, 'public roll enters shared combatLogs history');

  // 2. DM secret roll MUST only emit to DM socket and NEVER enter io.emit or state.combatLogs
  const dmSecretRes = handleRollDiceEvent(
    ioMock,
    state,
    dmSocket,
    {
      rollerName: 'Shadowheart',
      secret: true,
      dice: [{ sides: 20, count: 1 }],
      theme: { id: 'blood_ruby' }
    },
    () => 20
  );
  assert.equal(dmSecretRes.rollerName, 'DM');
  assert.equal(dmSecretRes.rollerRole, 'dm');
  assert.equal(dmSecretRes.secret, true);
  assert.equal(dmSecretRes.hasNat20, true);
  assert.equal(dmEvents.length, 1, 'DM secret roll emits to DM socket only');
  assert.equal(ioEvents.length, 1, 'DM secret roll MUST NOT broadcast via io.emit');
  assert.equal(state.combatLogs.length, 1, 'DM secret roll MUST NOT enter shared combatLogs');

  // 3. DM public roll broadcasts to all and records in combatLogs
  const dmPublicRes = handleRollDiceEvent(
    ioMock,
    state,
    dmSocket,
    { dice: [{ sides: 6, count: 2 }], modifier: 1, mode: 'normal', secret: false },
    () => 4
  );
  assert.equal(dmPublicRes.total, 9);
  assert.equal(ioEvents.length, 2);
  assert.equal(state.combatLogs.length, 2);
});

test('Game Logs formatter: normal, Adv/Dis dropped strike, NAT 20, NAT 1, SECRET, XSS escape', () => {
  const nat20Payload = dice3d.executeServerDiceRoll(
    { dice: [{ sides: 20, count: 1 }], modifier: 5, mode: 'adv' },
    { isDm: false, rollerName: '<script>alert(1)</script>Aldric', rollerRole: 'player' },
    (() => { const v = [4, 20]; let i = 0; return () => v[i++]; })()
  );
  const nat20Log = dice3d.formatDiceRollLogEntry(nat20Payload);
  assert.equal(nat20Log.category, 'dice');
  assert.equal(nat20Log.badge, 'NAT 20');
  assert.equal(nat20Log.badgeCode, 'crit');
  assert.ok(!nat20Log.plainHtml.includes('<script>'), 'XSS script tag must be escaped');
  assert.ok(nat20Log.plainHtml.includes('&lt;script&gt;'));
  assert.ok(nat20Log.plainHtml.includes('<del class="dice-log-dropped">4</del>'));
  assert.ok(nat20Log.plainHtml.includes('NAT 20'));
  assert.ok(nat20Log.plainHtml.includes('= </span><span class="dice-log-total is-nat20">25</span>') || nat20Log.plainHtml.includes('25</span>'));

  const nat1Payload = dice3d.executeServerDiceRoll(
    { dice: [{ sides: 20, count: 1 }], mode: 'normal' },
    { isDm: true, rollerName: 'DM', rollerRole: 'dm', secret: false },
    () => 1
  );
  const nat1Log = dice3d.formatDiceRollLogEntry(nat1Payload);
  assert.equal(nat1Log.badge, 'NAT 1');
  assert.equal(nat1Log.badgeCode, 'crit_fail');
  assert.ok(nat1Log.plainHtml.includes('👑 DM'));
  assert.ok(nat1Log.plainHtml.includes('NAT 1'));

  const secretPayload = dice3d.executeServerDiceRoll(
    { dice: [{ sides: 6, count: 2 }], secret: true },
    { isDm: true, rollerName: 'DM', rollerRole: 'dm' },
    () => 3
  );
  const secretLog = dice3d.formatDiceRollLogEntry(secretPayload);
  assert.equal(secretLog.badge, 'SECRET');
  assert.equal(secretLog.badgeCode, 'secret');
  assert.equal(secretLog.secret, true);
  assert.ok(secretLog.plainHtml.includes('🔒 SECRET'));
});

test('Stage controller: cancels prior RAF & 3.8s auto-hide timer on rapid rolls; respects animationsEnabled: false', () => {
  let nextRafId = 1;
  let nextTimerId = 100;
  let nowMs = 0;
  const cancelledRafs = [];
  const clearedTimers = [];
  const activeTimers = new Map();
  const activeRafs = new Map();
  const frames = [];

  const stage = dice3d.createStageController({
    now: () => nowMs,
    getPrefs: () => ({ animationsEnabled: true }),
    requestAnimationFrame(cb) {
      const id = nextRafId++;
      activeRafs.set(id, cb);
      return id;
    },
    cancelAnimationFrame(id) {
      cancelledRafs.push(id);
      activeRafs.delete(id);
    },
    setTimeout(cb, ms) {
      const id = nextTimerId++;
      activeTimers.set(id, { cb, ms });
      return id;
    },
    clearTimeout(id) {
      clearedTimers.push(id);
      activeTimers.delete(id);
    },
    onRenderFrame(info) {
      frames.push(info);
    }
  });

  // First roll starts RAF #1
  stage.showRollStage({ rollId: 'roll_1', diceType: 20, total: 12, rolls: [{ sides: 20, value: 12 }] });
  const s1 = stage.getStageState();
  assert.equal(s1.isVisible, true);
  assert.equal(s1.activeRafId, 1);

  // Rapid second roll MUST cancel RAF #1 before starting RAF #2
  stage.showRollStage({ rollId: 'roll_2', diceType: 20, total: 19, rolls: [{ sides: 20, value: 19 }] });
  assert.ok(cancelledRafs.includes(1), 'rapid roll must cancel previous RAF loop');
  assert.equal(activeRafs.size, 1, 'only one RAF loop may be active at a time');
  assert.equal(stage.getStageState().currentRollId, 'roll_2');

  // Complete second roll animation -> schedules 3800ms auto-hide timer
  // (real browser removes RAF callback from pending queue upon firing)
  nowMs = 1000;
  const rafCb = activeRafs.get(2);
  assert.ok(typeof rafCb === 'function');
  activeRafs.delete(2);
  rafCb();
  const s2Settled = stage.getStageState();
  assert.equal(s2Settled.currentProgress, 1);
  assert.ok(s2Settled.autoHideTimerId !== null);
  const firstHideTimer = s2Settled.autoHideTimerId;
  assert.equal(activeTimers.get(firstHideTimer).ms, 3800);

  // Third roll during auto-hide window cancels pending 3.8s timer and skips RAF when animationsEnabled: false
  stage.showRollStage(
    { rollId: 'roll_3', diceType: 6, total: 5, rolls: [{ sides: 6, value: 5 }] },
    { animationsEnabled: false }
  );
  assert.ok(clearedTimers.includes(firstHideTimer), 'new roll must cancel previous 3.8s auto-hide timer');
  assert.equal(activeRafs.size, 0, 'animationsEnabled: false must skip RAF loop');
  assert.equal(stage.getStageState().currentProgress, 1, 'animationsEnabled: false lands immediately at progress=1');
  assert.equal(stage.getStageState().currentRollId, 'roll_3');
});

test('DOM & client integration contract: dice-log outside #dm-tools, no duplicate .dice-toast, right-click blocked, incremental append', () => {
  const html = fs.readFileSync(path.join(ROOT, 'public', 'game.html'), 'utf8');
  const diceLogIdx = html.indexOf('data-tab-content="dice-log"');
  const dmToolsIdx = html.indexOf('id="dm-tools"');
  assert.ok(diceLogIdx !== -1, 'dice-log tab must exist');
  assert.ok(dmToolsIdx !== -1, '#dm-tools must exist');
  assert.ok(diceLogIdx < dmToolsIdx, 'data-tab-content="dice-log" must be placed OUTSIDE (before) #dm-tools so players can see it');
  assert.match(html, /id="dice-secret-toggle-btn"[^>]*dm-only/, 'secret roll button must have .dm-only class');
  assert.match(html, /src="js\/dice-3d-engine\.js/, 'game.html must load dice-3d-engine.js');
  assert.match(html, /id="bg3-dice-stage-overlay"/, 'game.html must contain #bg3-dice-stage-overlay');

  const bootstrap = fs.readFileSync(path.join(ROOT, 'public', 'js', 'client', 'socket-bootstrap.js'), 'utf8');
  const diceRolledBlock = bootstrap.slice(bootstrap.indexOf("socket.on('diceRolled'"));
  assert.ok(!diceRolledBlock.includes('dice-toast'), 'diceRolled handler must not spawn legacy .dice-toast');
  assert.match(bootstrap, /addEventListener\(\s*'contextmenu'[\s\S]{0,120}preventDefault/, '.dice-btn right-click must preventDefault context menu');

  const coreState = fs.readFileSync(path.join(ROOT, 'public', 'js', 'client', 'core-state.js'), 'utf8');
  const pushFnStart = coreState.indexOf('function pushCombatLogEntry');
  const pushFnEnd = coreState.indexOf('window.__webdnd_combatLog =');
  const pushBody = coreState.slice(pushFnStart, pushFnEnd);
  assert.ok(!pushBody.includes('renderCombatLogs()'), 'pushCombatLogEntry must append incrementally instead of calling renderCombatLogs()');
  assert.ok(pushBody.includes('logs.appendChild(createCombatLogElement(normalized))'));

  const styleCss = fs.readFileSync(path.join(ROOT, 'public', 'css', 'style.css'), 'utf8');
  const diceCssStart = styleCss.indexOf('12. 3D POLYHEDRAL QUICK DICE POOL');
  assert.ok(diceCssStart !== -1, '3D dice CSS section must exist');
  const diceCss = styleCss.slice(diceCssStart);
  assert.ok(!/backdrop-filter\s*:/i.test(diceCss), '3D dice CSS must NOT use backdrop-filter');
});
