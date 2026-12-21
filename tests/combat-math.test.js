const test = require('node:test');
const assert = require('node:assert/strict');

const {
  rollDie,
  rollAdvantage,
  rollDisadvantage,
  normalizeDamageType,
  getDamageTypeLabel,
  getDamageTypeTurkish,
  hasDamageImmunity,
  hasDamageResistance,
  hasDamageVulnerability,
  buildDamageOptionsForType,
  mergeEntityDefensesIntoEffects,
  rollChannelDamage,
  rollSpellDamage,
  calculateCombatHpOutcome
} = require('../lib/combat-math');

test('normalizeDamageType and getDamageTypeTurkish handle TR and EN aliases', () => {
  assert.equal(normalizeDamageType('Ateş'), 'fire');
  assert.equal(normalizeDamageType('soğuk'), 'cold');
  assert.equal(normalizeDamageType('kesme'), 'slashing');
  assert.equal(normalizeDamageType('Gök Gürültüsü'), 'thunder');
  assert.equal(getDamageTypeLabel('radiant'), 'Radiant');
  assert.equal(getDamageTypeTurkish('radiant'), 'Radiant');
  assert.equal(getDamageTypeTurkish('ates'), 'Fire');
});

test('hasDamageImmunity, Resistance, Vulnerability and cancellation rules', () => {
  const effects = [
    { name: 'Ateş Direnci', effects: { res_fire: true } },
    { name: 'Susturulmuş', effects: { silenced: true } },
    { name: 'Buz Zayıflığı', effects: { vuln_cold: true } },
    { name: 'Islak', effects: { vuln_fire: true } }
  ];

  // Fire has both res_fire and vuln_fire -> neutralize each other
  const fireOpts = buildDamageOptionsForType(effects, 'fire');
  assert.equal(fireOpts.isImmune, false);
  assert.equal(fireOpts.isResistant, false);
  assert.equal(fireOpts.isVulnerable, false);

  // Silenced grants thunder immunity
  const thunderOpts = buildDamageOptionsForType(effects, 'thunder');
  assert.equal(thunderOpts.isImmune, true);

  // Cold has only vulnerability
  const coldOpts = buildDamageOptionsForType(effects, 'cold');
  assert.equal(coldOpts.isVulnerable, true);
  assert.equal(coldOpts.isResistant, false);
});

test('rollChannelDamage applies deterministic dice, forceMax, immunity, resistance and vulnerability', () => {
  const rollMax = (_min, max) => max;
  const rollFixed3 = () => 3;

  // 2d6 + 4 with deterministic roll=3 -> 6 + 4 = 10
  const base = rollChannelDamage({ dice: { d6: 2 }, bonus: 4 }, null, rollFixed3);
  assert.equal(base.damage, 10);

  // Resistant -> floor(10 / 2) = 5
  const res = rollChannelDamage({ dice: { d6: 2 }, bonus: 4 }, { isResistant: true }, rollFixed3);
  assert.equal(res.damage, 5);

  // Vulnerable -> 10 * 2 = 20
  const vuln = rollChannelDamage({ dice: { d6: 2 }, bonus: 4 }, { isVulnerable: true }, rollFixed3);
  assert.equal(vuln.damage, 20);

  // Immune -> 0
  const imm = rollChannelDamage({ dice: { d6: 2 }, bonus: 4 }, { isImmune: true }, rollMax);
  assert.equal(imm.damage, 0);

  // forceMax (Beacon of Hope) ignores low RNG and rolls max sides: 2d8 + 2 -> 18
  const maxHeal = rollChannelDamage({ dice: { d8: 2 }, bonus: 2 }, { forceMax: true }, () => 1);
  assert.equal(maxHeal.damage, 18);
});

test('rollSpellDamage scales by spell slot level multiplier', () => {
  const roll4 = () => 4;
  // Lvl 3 multiplier is 2x: (2d6 [4+4] + 2) * 2 = 20
  const lvl3 = rollSpellDamage({ level: 3, dice: { d6: 2 }, bonus: 2 }, null, roll4);
  assert.equal(lvl3.damage, 20);

  // Lvl 2 multiplier is 1.5x with Resistance: floor(10 * 1.5) = 15 -> floor(15 / 2) = 7
  const lvl2Res = rollSpellDamage({ level: 2, dice: { d6: 2 }, bonus: 2 }, { isResistant: true }, roll4);
  assert.equal(lvl2Res.damage, 7);
});

test('rollDie, rollAdvantage, rollDisadvantage respect injected RNG', () => {
  const seq = [0.1, 0.9];
  let idx = 0;
  const rng = () => seq[idx++];
  assert.equal(rollAdvantage(1, 20, rng), 19);

  idx = 0;
  assert.equal(rollDisadvantage(1, 20, rng), 3);

  assert.equal(rollDie(1, 0), 0);
});

test('calculateCombatHpOutcome handles Death Ward, Revivify, Harm reduceMaxHp, and tempHp isolation', () => {
  // Death Ward saves lethal hit at 1 HP
  const dw = calculateCombatHpOutcome({
    oldHp: 12,
    maxHp: 30,
    damageApplied: 25,
    hasDeathWard: true
  });
  assert.equal(dw.newHp, 1);
  assert.equal(dw.deathWardTriggered, true);

  // Revivify restores dead 0 HP token to min(maxHp, 10)
  const rev = calculateCombatHpOutcome({
    oldHp: 0,
    maxHp: 24,
    reviveDead: true,
    safeHeal: 0
  });
  assert.equal(rev.newHp, 10);

  // Self heal does NOT heal the enemy target; target tempHp only raises target HP cap above maxHp
  const tempIsolated = calculateCombatHpOutcome({
    oldHp: 20,
    maxHp: 20,
    damageApplied: 0,
    safeHeal: 12,
    healTarget: 'self',
    targetTempHpGain: 5
  });
  assert.equal(tempIsolated.targetDirectHeal, 0);
  assert.equal(tempIsolated.totalTargetGain, 5);
  assert.equal(tempIsolated.newHp, 25);

  // Harm (reduceMaxHp) lowers effectiveMaxHp down to at least 1
  const harm = calculateCombatHpOutcome({
    oldHp: 30,
    maxHp: 30,
    damageApplied: 18,
    reduceMaxHp: true
  });
  assert.equal(harm.newHp, 12);
  assert.equal(harm.effectiveMaxHp, 12);

  // Temp HP absorbs incoming damage before real HP drops
  const tempAbsorb = calculateCombatHpOutcome({
    oldHp: 30,
    oldTempHp: 10,
    maxHp: 30,
    damageApplied: 14
  });
  assert.equal(tempAbsorb.tempHpAbsorbed, 10);
  assert.equal(tempAbsorb.newTempHp, 0);
  assert.equal(tempAbsorb.newHp, 26);

  const partialTemp = calculateCombatHpOutcome({
    oldHp: 30,
    oldTempHp: 10,
    maxHp: 30,
    damageApplied: 6
  });
  assert.equal(partialTemp.tempHpAbsorbed, 6);
  assert.equal(partialTemp.newTempHp, 4);
  assert.equal(partialTemp.newHp, 30);
});

test('mergeEntityDefensesIntoEffects and Nat-20 critical 2x dice math (bonus not doubled)', () => {
  const npcEntity = {
    resistances: ['fire', 'slashing'],
    vulnerabilities: ['cold'],
    immunities: ['poison']
  };
  const merged = mergeEntityDefensesIntoEffects(npcEntity, [{ name: 'Bless', effects: {} }]);
  assert.equal(hasDamageResistance(merged, 'fire'), true);
  assert.equal(hasDamageResistance(merged, 'slashing'), true);
  assert.equal(hasDamageVulnerability(merged, 'cold'), true);
  assert.equal(hasDamageImmunity(merged, 'poison'), true);

  // Nat-20 Critical doubles dice (2d6+3 -> 4d6+3) without doubling +3 flat bonus
  const fixedMaxDie = (_min, max) => max;
  const critHit = rollChannelDamage(
    { dice: { d6: 2 }, bonus: 3 },
    { isCritical: true },
    fixedMaxDie
  );
  // 4d6 max = 24, +3 flat bonus = 27
  assert.equal(critHit.damage, 27);
  assert.match(critHit.breakdown, /4d6 \(CRIT x2 dice\)/);

  // Critical Spell Damage via dice object doubles dice count without doubling flat bonus
  const critSpell = rollSpellDamage(
    { dice: { d8: 3 }, bonus: 4 },
    { isCritical: true },
    fixedMaxDie
  );
  assert.equal(critSpell.damage, 6 * 8 + 4);
});
