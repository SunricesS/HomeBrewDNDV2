const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const combatPreview = require('../lib/combat-preview');
const combatMath = require('../lib/combat-math');
const { createServerState, MAX_COMBAT_LOGS } = require('../server/state');
const { createPersistenceManager } = require('../server/persistence');
const { createCombatEngine } = require('../server/combat-engine');
const { registerApiRoutes } = require('../server/routes/api');

test('Phase 3: computeAttackRollChance enforces Nat 1 miss, Nat 20 hit, critThreshold, Adv/Disadv and exact Bless/Bane', () => {
  // AC 35 ile +5 saldırı → yalnızca Nat 20 isabet (%5)
  const impossible = combatPreview.computeAttackRollChance({
    attackBonus: 5,
    targetAC: 35,
    advantageState: 'normal'
  });
  assert.equal(impossible.percent, 5);
  assert.equal(impossible.critChancePct, 5);

  // AC 2 ile +20 saldırı → Nat 1 ıska olduğu için %95
  const easy = combatPreview.computeAttackRollChance({
    attackBonus: 20,
    targetAC: 2,
    advantageState: 'normal'
  });
  assert.equal(easy.percent, 95);

  // Crit eşiği 19 → hem %10 kritik hem AC 35'e karşı %10 isabet
  const expandedCrit = combatPreview.computeAttackRollChance({
    attackBonus: 2,
    targetAC: 35,
    advantageState: 'normal',
    critThreshold: 19
  });
  assert.equal(expandedCrit.percent, 10);
  assert.equal(expandedCrit.critChancePct, 10);

  // +5 saldırı vs AC 16 → 11..20 isabet = 10/20 = %50 normal, Adv = %75, Disadv = %25
  const norm = combatPreview.computeAttackRollChance({ attackBonus: 5, targetAC: 16, advantageState: 'normal' });
  const adv = combatPreview.computeAttackRollChance({ attackBonus: 5, targetAC: 16, advantageState: 'advantage' });
  const dis = combatPreview.computeAttackRollChance({ attackBonus: 5, targetAC: 16, advantageState: 'disadvantage' });
  assert.equal(norm.percent, 50);
  assert.equal(adv.percent, 75);
  assert.equal(dis.percent, 25);

  // Bless (+1d4): +5 vs AC 17 → d=8(+4=17):1/4, d=9:2/4, d=10:3/4, d=11:4/4, d=12..20:36/4 → 46/80 = %57.5 → yuvarla %58
  const withBless = combatPreview.computeAttackRollChance({
    attackBonus: 5,
    targetAC: 17,
    advantageState: 'normal',
    hasBless: true
  });
  assert.equal(withBless.hitOutcomes, 46);
  assert.equal(withBless.totalOutcomes, 80);
  assert.equal(withBless.percent, 58);

  // Bane (-1d4): +5 vs AC 17 → d=12(0), d=13(1/4), d=14(2/4), d=15(3/4), d=16..19(16/4), d=20(4/4 nat20 always hits) → 26/80 = %32.5 → %33
  const withBane = combatPreview.computeAttackRollChance({
    attackBonus: 5,
    targetAC: 17,
    advantageState: 'normal',
    hasBane: true
  });
  assert.equal(withBane.hitOutcomes, 26);
  assert.equal(withBane.totalOutcomes, 80);
  assert.equal(withBane.percent, 33);
});

test('Phase 3: computeSaveFailChance handles DC math, Adv/Disadv, and autoFail', () => {
  const auto = combatPreview.computeSaveFailChance({ saveDC: 5, saveBonus: 10, autoFail: true });
  assert.equal(auto.percent, 100);

  // DC 15, +2 save bonus → fails on d20 <= 12 (12/20 = 60%)
  const norm = combatPreview.computeSaveFailChance({ saveDC: 15, saveBonus: 2, advantageState: 'normal' });
  const adv = combatPreview.computeSaveFailChance({ saveDC: 15, saveBonus: 2, advantageState: 'advantage' });
  const dis = combatPreview.computeSaveFailChance({ saveDC: 15, saveBonus: 2, advantageState: 'disadvantage' });
  assert.equal(norm.percent, 60);
  assert.equal(adv.percent, 36);
  assert.equal(dis.percent, 84);
});

test('Phase 3: computeActionPreview prioritizes Immunity (🛡️ Bağışık) over %0, handles mixed damage/conditions/obstacles', () => {
  const caster = { id: 'c1', level: 5, str: 10, dex: 14, int: 18, activeEffects: [] };

  // 1. Tam Ateş Bağışıklığı → Fireball "%0" yerine "🛡️ Bağışık" dönmeli
  const fireElemental = {
    id: 'm1',
    name: 'Fire Elemental',
    dex: 16,
    ac: 14,
    immunities: ['fire'],
    activeEffects: []
  };
  const fireball = {
    id: 'fireball',
    name: 'Ateş Topu',
    attackType: 'spell',
    saveStat: 'dex',
    stat: 'int',
    spell: { dice: { d6: 8 }, damageType: 'fire' }
  };
  const firePreview = combatPreview.computeActionPreview({ attacker: caster, target: fireElemental, action: fireball });
  assert.equal(firePreview.status, 'immune');
  assert.equal(firePreview.badgeText, '🛡️ Immune');
  assert.equal(firePreview.tone, 'immune');

  // 2. Durum Bağışıklığı (hasarsız Büyülenme/Charm büyüsü vs Charmed bağışıklığı)
  const elfTarget = {
    id: 'm2',
    name: 'Fey Muhafızı',
    wis: 12,
    conditionImmunities: ['charmed'],
    activeEffects: []
  };
  const charmSpell = {
    id: 'charm_person',
    name: 'Büyüleme',
    attackType: 'spell',
    saveStat: 'wis',
    stat: 'int',
    statusEffectsToApply: [{ key: 'charmed', label: 'Büyülenmiş' }]
  };
  const charmPreview = combatPreview.computeActionPreview({ attacker: caster, target: elfTarget, action: charmSpell });
  assert.equal(charmPreview.status, 'immune');
  assert.equal(charmPreview.badgeText, '🛡️ Immune');

  // 3. Karma Hasar (Slashing + Fire) vs Fire Immune → İmmün değil, normal yüzde + "Ateş: Bağışık" alt etiketi
  const flamingSword = {
    id: 'flame_blade',
    name: 'Alevli Kılıç',
    attackType: 'physical',
    stat: 'str',
    physical: { dice: { d8: 1 }, damageType: 'slashing' },
    element1: { dice: { d6: 1 }, damageType: 'fire' }
  };
  const mixedPreview = combatPreview.computeActionPreview({
    attacker: { ...caster, str: 16 },
    target: fireElemental,
    action: flamingSword,
    distanceCells: 1
  });
  assert.equal(mixedPreview.status, 'ok');
  assert.ok(typeof mixedPreview.chancePct === 'number' && mixedPreview.chancePct > 0);
  assert.ok(mixedPreview.subTags.some(t => t.includes('Fire: Immune')));

  // 4. Magic Missile vs Shielded (+5 AC & Büyülü Ok bağışıklığı)
  const shieldedTarget = {
    id: 'm3',
    name: 'Büyücü',
    ac: 12,
    activeEffects: [{ key: 'shielded', label: 'Kalkan', effects: { acBonus: 5, immuneMagicMissile: true } }]
  };
  const magicMissile = {
    id: 'bg3_magic_missile',
    name: 'Büyülü Ok (Magic Missile)',
    autoHit: true,
    attackType: 'spell',
    spell: { dice: { d4: 1 }, bonus: 1, damageType: 'force' }
  };
  const mmPreview = combatPreview.computeActionPreview({ attacker: caster, target: shieldedTarget, action: magicMissile });
  assert.equal(mmPreview.status, 'immune');
  assert.equal(mmPreview.badgeText, '🛡️ Immune');

  // 5. Direnç / Zayıflık alt etiketi
  const frostTarget = { id: 'm4', dex: 12, vulnerabilities: ['fire'], activeEffects: [] };
  const vulnPreview = combatPreview.computeActionPreview({ attacker: caster, target: frostTarget, action: fireball });
  assert.equal(vulnPreview.status, 'ok');
  assert.ok(vulnPreview.subTags.includes('Vulnerable (2x)'));

  // 6. Engeller: Ölü / Görüş Engelli / Menzil Dışı
  assert.equal(combatPreview.computeActionPreview({ attacker: caster, target: { ...fireElemental, isDead: true }, action: fireball }).badgeText, '💀 Dead');
  assert.equal(combatPreview.computeActionPreview({ attacker: caster, target: fireElemental, action: fireball, hasLineOfSight: false }).badgeText, '🧱 Line of Sight Blocked');
  assert.equal(combatPreview.computeActionPreview({ attacker: caster, target: fireElemental, action: fireball, inRange: false }).badgeText, '📏 Out of Range');
});

test('Phase 3: computeActionPreview applies Paralyzed auto-crit/auto-fail, Prone distance rules, and Adv+Disadv cancellation', () => {
  const warrior = { id: 'w1', level: 5, str: 16, dex: 14, activeEffects: [] };
  const meleeStrike = {
    id: 'slash',
    name: 'Uzun Kılıç',
    attackType: 'physical',
    deliveryType: 'melee',
    stat: 'str',
    physical: { dice: { d8: 1 }, damageType: 'slashing' }
  };
  const rangedBow = {
    id: 'bow',
    name: 'Uzun Yay',
    attackType: 'physical',
    deliveryType: 'ranged',
    stat: 'dex',
    physical: { dice: { d8: 1 }, damageType: 'piercing' }
  };

  // Paralyzed yakında Oto-Kritik + DEX Save %100
  const paralyzed = {
    id: 't_para',
    ac: 14,
    dex: 16,
    activeEffects: [{ key: 'paralyzed', label: 'Felçli', duration: 2 }]
  };
  const paraMelee = combatPreview.computeActionPreview({ attacker: warrior, target: paralyzed, action: meleeStrike, distanceCells: 1 });
  assert.equal(paraMelee.autoCrit, true);
  assert.equal(paraMelee.advantageState, 'advantage');
  assert.ok(paraMelee.subTags.includes('💥 Auto-Crit'));

  const dexSaveSpell = {
    id: 'sacred_flame',
    name: 'Kutsal Alev',
    attackType: 'spell',
    saveStat: 'dex',
    stat: 'wis',
    spell: { dice: { d8: 2 }, damageType: 'radiant' }
  };
  const paraSave = combatPreview.computeActionPreview({ attacker: { ...warrior, wis: 16 }, target: paralyzed, action: dexSaveSpell });
  assert.equal(paraSave.chancePct, 100);
  assert.equal(paraSave.badgeText, '%100');

  // Prone hedef: yakında Avantaj, uzakta Dezavantaj
  const proneTarget = { id: 't_prone', ac: 14, activeEffects: [{ key: 'prone', label: 'Yere Düşmüş', duration: 2 }] };
  const proneClose = combatPreview.computeActionPreview({ attacker: warrior, target: proneTarget, action: meleeStrike, distanceCells: 1 });
  const proneFar = combatPreview.computeActionPreview({ attacker: warrior, target: proneTarget, action: rangedBow, distanceCells: 6 });
  assert.equal(proneClose.advantageState, 'advantage');
  assert.equal(proneFar.advantageState, 'disadvantage');

  // Avantaj + Dezavantaj birbirini nötrler -> normal
  const cancelled = combatPreview.computeActionPreview({
    attacker: warrior,
    target: proneTarget,
    action: meleeStrike,
    distanceCells: 1,
    manualDisadvantage: true
  });
  assert.equal(cancelled.advantageState, 'normal');
});

test('Phase 3: rollChannelDamage returns rawDamage, multiplier, modifierTag and formula breakdown', () => {
  const pool = { dice: { d6: 2 }, bonus: 3, damageType: 'fire' };
  const fixedRolls = [4, 5];
  let idx = 0;
  const res = combatMath.rollChannelDamage(pool, { isResistant: true }, () => fixedRolls[idx++] ?? 1);
  assert.equal(res.rawDamage, 12); // 4 + 5 + 3
  assert.equal(res.multiplier, 0.5);
  assert.equal(res.damage, 6);
  assert.equal(res.modifierTag, 'Resistant (½)');
  assert.match(res.formula, /2d6 \[4 \+ 5\] \+3/);
});

test('Phase 3: emitCombatLog maintains 120-entry RAM cap and /api/combat/attack + apply-batch emits structured combatLogEntry', async () => {
  const emitted = [];
  const io = { emit: (ev, payload) => emitted.push({ ev, payload }) };
  const state = createServerState();
  assert.equal(MAX_COMBAT_LOGS, 120);

  state.combatState.active = true;
  state.combatState.round = 3;
  state.players['sock_atk'] = {
    id: 'sock_atk',
    role: 'player',
    character: {
      id: 'char_atk',
      name: 'Laezel',
      level: 5,
      str: 18,
      dex: 12,
      con: 14,
      ac: 16,
      current_hp: 40,
      max_hp: 40,
      temp_hp: 0,
      activeEffects: []
    }
  };
  state.markers['gob_tgt'] = {
    id: 'gob_tgt',
    name: 'Goblin Şefi',
    ac: 12,
    hp: 30,
    maxHp: 30,
    tempHp: 0,
    isMarker: true,
    activeEffects: []
  };

  const persistence = createPersistenceManager({ supabase: null, state, charPatchDebounceMs: 10 });
  const combatEngine = createCombatEngine({ io, supabase: null, state, persistence });

  // RAM limit testi (135 kayıt -> son 120 tutulmalı)
  for (let i = 1; i <= 135; i++) {
    combatEngine.emitCombatLog({ category: 'plain', summary: `Log #${i}` });
  }
  assert.equal(state.combatLogs.length, 120);
  assert.equal(state.combatLogs[0].summary, 'Log #16');
  assert.equal(state.combatLogs[119].summary, 'Log #135');
  assert.equal(state.combatLogs[119].round, 3);

  // /api/combat/attack + /api/combat/apply-batch entegrasyon testi
  const routes = {};
  const fakeApp = {
    use: () => {},
    get: () => {},
    post: (p, fn) => { routes[p] = fn; },
    put: () => {},
    delete: () => {}
  };
  registerApiRoutes({
    app: fakeApp,
    express: { json: () => (req, res, next) => next && next() },
    axios: {},
    io,
    supabase: null,
    state,
    combatEngine,
    persistence
  });

  const makeRes = () => {
    const resObj = {
      statusCode: 200,
      body: null,
      status(c) { this.statusCode = c; return this; },
      json(obj) { this.body = obj; return obj; }
    };
    return resObj;
  };

  // Deterministik yüksek zar (Math.random -> 0.7 => d20=15, d8=6)
  const atkRes = makeRes();
  const origRandom = Math.random;
  Math.random = () => 0.7;
  try {
    await routes['/api/combat/attack']({
      body: {
        attacker: { type: 'character', id: 'char_atk' },
        target: { type: 'marker', id: 'gob_tgt' },
        actionName: 'Dev Kılıç',
        attackType: 'physical',
        attackerStats: { stat: 18, bonus: 3 },
        targetAC: 12,
        physical: { dice: { d8: 1 }, bonus: 4, damageType: 'slashing' }
      }
    }, atkRes);
  } finally {
    Math.random = origRandom;
  }

  assert.equal(atkRes.statusCode, 200);
  assert.equal(atkRes.body.attacks.length, 1);
  const atk = atkRes.body.attacks[0];
  assert.equal(atk.hit, true);
  assert.ok(atk.logDetails);
  assert.ok(Array.isArray(atk.logDetails.damageParts) && atk.logDetails.damageParts.length > 0);
  assert.match(atk.logDetails.rollBreakdown, /15/);

  emitted.length = 0;
  const applyRes = makeRes();
  await routes['/api/combat/apply-batch']({
    body: {
      deliveryType: 'melee',
      attackerType: 'character',
      attackerId: 'char_atk',
      attackerName: 'Laezel',
      actionName: 'Dev Kılıç',
      targets: [
        {
          targetType: 'marker',
          targetId: 'gob_tgt',
          targetName: 'Goblin Şefi',
          damage: atk.damage,
          attackType: 'physical',
          actionName: 'Dev Kılıç',
          attackerName: 'Laezel',
          logDetails: atk.logDetails
        }
      ]
    }
  }, applyRes);

  assert.equal(applyRes.statusCode, 200);
  const logEvents = emitted.filter(e => e.ev === 'combatLogEntry');
  assert.equal(logEvents.length, 1);
  const logPayload = logEvents[0].payload;
  assert.equal(logPayload.category, 'attack');
  assert.equal(logPayload.round, 3);
  assert.match(logPayload.summary, /Laezel → Goblin Şefi/);
  assert.ok(Array.isArray(logPayload.details.damageParts) && logPayload.details.damageParts.length > 0);
  assert.ok(logPayload.details.hpChange.includes('30 →'));
});

test('Phase 3: Legacy Supabase tables (public.characters, public.token_presets) remain untouched', () => {
  const files = [
    'lib/combat-preview.js',
    'public/js/combat-targeting.js',
    'public/js/client/core-state.js',
    'public/js/client/socket-bootstrap.js'
  ];
  for (const rel of files) {
    const content = fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');
    assert.ok(!/public\.characters|public\.token_presets/.test(content), `${rel} must not touch legacy Supabase tables`);
  }
});
