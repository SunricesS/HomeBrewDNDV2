const { clampNumber } = require('./game-rules');

/**
 * Güvenli zar atma yardımcıları (testlerde deterministik rollFn enjekte edilebilir).
 */
function rollDie(min, max, rng = Math.random) {
  if (max <= 0 || min > max) return 0;
  return Math.floor(rng() * (max - min + 1)) + min;
}

function rollAdvantage(min, max, rng = Math.random) {
  return Math.max(rollDie(min, max, rng), rollDie(min, max, rng));
}

function rollDisadvantage(min, max, rng = Math.random) {
  return Math.min(rollDie(min, max, rng), rollDie(min, max, rng));
}

/**
 * Türkçe ve İngilizce hasar türü adlarını kanonik anahtarlara dönüştürür.
 */
function normalizeDamageType(type) {
  if (!type) return 'slashing';
  const t = String(type).toLowerCase().trim();
  if (t === 'ezme' || t === 'bludgeoning' || t === 'bludgeon') return 'bludgeoning';
  if (t === 'delme' || t === 'piercing' || t === 'pierce') return 'piercing';
  if (t === 'kesme' || t === 'slashing' || t === 'slash') return 'slashing';
  if (t === 'ateş' || t === 'ates' || t === 'fire') return 'fire';
  if (t === 'buz' || t === 'soğuk' || t === 'soguk' || t === 'cold' || t === 'ice') return 'cold';
  if (t === 'yıldırım' || t === 'yildirim' || t === 'elektrik' || t === 'lightning') return 'lightning';
  if (t === 'gök gürültüsü' || t === 'gok gurultusu' || t === 'ses' || t === 'thunder') return 'thunder';
  if (t === 'asit' || t === 'acid') return 'acid';
  if (t === 'zehir' || t === 'poison') return 'poison';
  if (t === 'nekrotik' || t === 'necrotic' || t === 'dark') return 'necrotic';
  if (t === 'ışıltı' || t === 'isilti' || t === 'kutsal' || t === 'radiant' || t === 'holy') return 'radiant';
  if (t === 'kuvvet' || t === 'force') return 'force';
  if (t === 'psişik' || t === 'psisik' || t === 'zihin' || t === 'psychic') return 'psychic';
  if (t === 'büyü' || t === 'buyu' || t === 'magic' || t === 'spell') return 'magic';
  return t;
}

function getDamageTypeLabel(type) {
  const norm = normalizeDamageType(type);
  const map = {
    bludgeoning: 'Bludgeoning',
    piercing: 'Piercing',
    slashing: 'Slashing',
    fire: 'Fire',
    cold: 'Cold',
    lightning: 'Lightning',
    thunder: 'Thunder',
    acid: 'Acid',
    poison: 'Poison',
    necrotic: 'Necrotic',
    radiant: 'Radiant',
    force: 'Force',
    psychic: 'Psychic',
    magic: 'Magic'
  };
  return map[norm] || type || 'Physical';
}

// Backward-compatible alias for legacy callers
function getDamageTypeTurkish(type) {
  return getDamageTypeLabel(type);
}

function hasDamageImmunity(effects, damageType) {
  if (!Array.isArray(effects) || !damageType) return false;
  const dt = normalizeDamageType(damageType);
  return effects.some(e => {
    if (!e) return false;
    const eff = e.effects || {};
    if (eff.immune_all || eff.shelter) return true;
    if (eff[`immune_${dt}`] || eff[`immunity_${dt}`]) return true;
    if (dt === 'thunder' && eff.silenced) return true;
    if (typeof eff.immunity === 'string' && normalizeDamageType(eff.immunity) === dt) return true;
    if (Array.isArray(eff.immunity) && eff.immunity.some(r => normalizeDamageType(r) === dt)) return true;
    return false;
  });
}

function hasDamageResistance(effects, damageType) {
  if (!Array.isArray(effects) || !damageType) return false;
  const dt = normalizeDamageType(damageType);
  const isPhysical = dt === 'bludgeoning' || dt === 'piercing' || dt === 'slashing';
  return effects.some(e => {
    if (!e) return false;
    const eff = e.effects || {};
    if (eff.res_all || eff.resistance_all) return true;
    if (isPhysical && (eff.res_physical || eff.resistance_physical)) return true;
    if (eff[`res_${dt}`] || eff[`resistance_${dt}`]) return true;
    if (typeof eff.resistance === 'string' && normalizeDamageType(eff.resistance) === dt) return true;
    if (Array.isArray(eff.resistance) && eff.resistance.some(r => normalizeDamageType(r) === dt)) return true;
    if (typeof eff.resistance === 'object' && eff.resistance && eff.resistance[dt]) return true;
    const name = (e.name || '').toLowerCase();
    if (dt === 'bludgeoning' && (/ezme.*diren/i.test(name) || /bludgeon.*resist/i.test(name))) return true;
    if (dt === 'slashing' && (/kesme.*diren/i.test(name) || /slash.*resist/i.test(name))) return true;
    if (dt === 'piercing' && (/delme.*diren/i.test(name) || /pierc.*resist/i.test(name))) return true;
    if (dt === 'fire' && (/ate[şs].*diren/i.test(name) || /fire.*resist/i.test(name))) return true;
    if (dt === 'cold' && (/buz.*diren/i.test(name) || /so[ğg]uk.*diren/i.test(name) || /cold.*resist/i.test(name))) return true;
    if (dt === 'lightning' && (/y[ıi]ld[ıi]r[ıi]m.*diren/i.test(name) || /lightning.*resist/i.test(name))) return true;
    if (dt === 'poison' && (/zehir.*diren/i.test(name) || /poison.*resist/i.test(name))) return true;
    if (dt === 'magic' && (/b[üy]y[üu].*diren/i.test(name) || /magic.*resist/i.test(name))) return true;
    return false;
  });
}

function hasDamageVulnerability(effects, damageType) {
  if (!Array.isArray(effects) || !damageType) return false;
  const dt = normalizeDamageType(damageType);
  return effects.some(e => {
    if (!e) return false;
    const eff = e.effects || {};
    if (eff.vuln_all || eff.vulnerability_all) return true;
    if (eff[`vuln_${dt}`] || eff[`vulnerability_${dt}`]) return true;
    if (typeof eff.vulnerability === 'string' && normalizeDamageType(eff.vulnerability) === dt) return true;
    if (Array.isArray(eff.vulnerability) && eff.vulnerability.some(r => normalizeDamageType(r) === dt)) return true;
    if (typeof eff.vulnerability === 'object' && eff.vulnerability && eff.vulnerability[dt]) return true;
    const name = (e.name || '').toLowerCase();
    if (dt === 'bludgeoning' && (/ezme.*zay/i.test(name) || /bludgeon.*vuln/i.test(name))) return true;
    if (dt === 'slashing' && (/kesme.*zay/i.test(name) || /slash.*vuln/i.test(name))) return true;
    if (dt === 'piercing' && (/delme.*zay/i.test(name) || /pierc.*vuln/i.test(name))) return true;
    if (dt === 'fire' && (/ate[şs].*zay/i.test(name) || /fire.*vuln/i.test(name))) return true;
    if (dt === 'cold' && (/buz.*zay/i.test(name) || /cold.*vuln/i.test(name))) return true;
    if (dt === 'lightning' && (/y[ıi]ld[ıi]r[ıi]m.*zay/i.test(name) || /lightning.*vuln/i.test(name))) return true;
    if (dt === 'magic' && (/b[üy]y[üu].*zay/i.test(name) || /magic.*vuln/i.test(name))) return true;
    return false;
  });
}

function buildDamageOptionsForType(effects, damageType) {
  const dt = normalizeDamageType(damageType || 'slashing');
  const immune = hasDamageImmunity(effects, dt);
  const res = hasDamageResistance(effects, dt);
  const vuln = hasDamageVulnerability(effects, dt);
  const effectiveRes = !immune && res && !vuln;
  const effectiveVuln = !immune && vuln && !res;
  const trName = getDamageTypeLabel(dt);
  return {
    damageType: dt,
    trName,
    isImmune: immune,
    isResistant: effectiveRes,
    isVulnerable: effectiveVuln,
    typeLabel: immune ? `${trName} Immunity` : `${trName} ${effectiveRes ? 'Resistance' : 'Vulnerability'}`
  };
}

/**
 * Varlığın (karakter veya NPC) doğuştan gelen resistances/vulnerabilities/immunities
 * listelerini aktif durum efektleriyle birleştirir.
 */
function mergeEntityDefensesIntoEffects(entity = {}, activeEffects = []) {
  const baseEffects = Array.isArray(activeEffects) ? [...activeEffects] : [];
  if (!entity || typeof entity !== 'object') return baseEffects;

  const res = Array.isArray(entity.resistances)
    ? entity.resistances
    : (Array.isArray(entity.stats?.resistances) ? entity.stats.resistances : []);
  const vuln = Array.isArray(entity.vulnerabilities)
    ? entity.vulnerabilities
    : (Array.isArray(entity.stats?.vulnerabilities) ? entity.stats.vulnerabilities : []);
  const imm = Array.isArray(entity.immunities)
    ? entity.immunities
    : (Array.isArray(entity.stats?.immunities) ? entity.stats.immunities : []);

  if (res.length > 0 || vuln.length > 0 || imm.length > 0) {
    baseEffects.push({
      id: '__innate_defenses__',
      name: 'Innate Defenses',
      effects: {
        resistance: res,
        vulnerability: vuln,
        immunity: imm
      }
    });
  }
  return baseEffects;
}

function applyModifierMultiplier(rawDamage, { isImmune, isResistant, isVulnerable, resLabel, parts }) {
  if (isImmune) {
    parts.push(`(${resLabel} 0x)`);
    return 0;
  }
  let finalDmg = Math.max(0, rawDamage);
  if (isVulnerable && !isResistant) {
    finalDmg *= 2;
    parts.push(`(${resLabel} 2x)`);
  } else if (isResistant && !isVulnerable) {
    finalDmg = Math.floor(finalDmg / 2);
    parts.push(`(${resLabel} 0.5x)`);
  }
  return finalDmg;
}

function rollChannelDamage(channel, resWeakOptions, rollFn = rollDie) {
  if (!channel) return { damage: 0, breakdown: '' };

  const isImmune = resWeakOptions ? Boolean(resWeakOptions.isImmune) : false;
  const isResistant = resWeakOptions ? Boolean(resWeakOptions.isResistant) : Boolean(channel.resistance);
  const isVulnerable = resWeakOptions ? Boolean(resWeakOptions.isVulnerable) : Boolean(channel.weakness);
  const forceMax = resWeakOptions ? Boolean(resWeakOptions.forceMax) : false;
  const isCritical = resWeakOptions ? Boolean(resWeakOptions.isCritical) : false;
  const resLabel = (resWeakOptions && resWeakOptions.typeLabel) || (isImmune ? 'Immune 0x' : (isResistant ? 'Resistant ½' : 'Vulnerable 2x'));

  if (channel.dice && typeof channel.dice === 'object') {
    let rawTotal = 0;
    const parts = [];
    const sidesList = [4, 6, 8, 10, 12, 20];
    let hasDice = false;

    for (const sides of sidesList) {
      const baseCount = clampNumber(parseInt(channel.dice[`d${sides}`] ?? channel.dice[sides] ?? 0), 0, 50);
      if (baseCount > 0) {
        hasDice = true;
        const effectiveCount = isCritical ? baseCount * 2 : baseCount;
        const rolls = [];
        for (let i = 0; i < effectiveCount; i++) {
          const r = forceMax ? sides : rollFn(1, sides);
          rolls.push(r);
          rawTotal += r;
        }
        parts.push(`${effectiveCount}d${sides}${isCritical ? ' (CRIT x2 dice)' : ''} [${rolls.join(' + ')}]${forceMax ? ' (MAX)' : ''}`);
      }
    }

    const bonus = clampNumber(parseInt(channel.bonus) || 0, -1000, 1000);
    if (bonus !== 0) {
      rawTotal += bonus;
      parts.push(bonus > 0 ? `+${bonus}` : `${bonus}`);
    }

    if (hasDice || bonus !== 0) {
      const damage = applyModifierMultiplier(rawTotal, { isImmune, isResistant, isVulnerable, resLabel, parts });
      const multiplier = isImmune ? 0 : (isVulnerable && !isResistant ? 2 : (isResistant && !isVulnerable ? 0.5 : 1));
      const modifierTag = isImmune ? 'Immune' : (multiplier === 2 ? 'Vulnerable (2x)' : (multiplier === 0.5 ? 'Resistant (½)' : null));
      return {
        damage,
        rawDamage: rawTotal,
        multiplier,
        modifierTag,
        formula: parts.join(' '),
        breakdown: parts.join(' ')
      };
    }
  }

  let dmg = 0;
  const parts = [];
  const pMin = clampNumber(channel.min, 0, 1000);
  const pMax = clampNumber(channel.max, 0, 1000);
  const peMin = clampNumber(channel.extraMin, 0, 1000);
  const peMax = clampNumber(channel.extraMax, 0, 1000);

  if (pMax > 0) {
    const r1 = forceMax ? pMax : rollFn(pMin, pMax);
    const critExtra = isCritical ? (forceMax ? pMax : rollFn(pMin, pMax)) : 0;
    dmg += r1 + critExtra;
    parts.push(isCritical ? `[${r1} + ${critExtra} CRIT]` : `[${r1}]`);
  }
  if (peMax > 0) {
    const r2 = forceMax ? peMax : rollFn(peMin, peMax);
    dmg += r2;
    parts.push(`Extra:[${r2}]`);
  }

  const rawMinMax = dmg;
  if (pMax > 0 || peMax > 0) {
    dmg = applyModifierMultiplier(dmg, { isImmune, isResistant, isVulnerable, resLabel, parts });
  }
  const mmMult = isImmune ? 0 : (isVulnerable && !isResistant ? 2 : (isResistant && !isVulnerable ? 0.5 : 1));
  const mmTag = isImmune ? 'Immune' : (mmMult === 2 ? 'Vulnerable (2x)' : (mmMult === 0.5 ? 'Resistant (½)' : null));

  return {
    damage: dmg,
    rawDamage: rawMinMax,
    multiplier: mmMult,
    modifierTag: mmTag,
    formula: parts.join(' + '),
    breakdown: parts.join(' + ')
  };
}

function rollSpellDamage(spell, resWeakOptions, rollFn = rollDie) {
  if (!spell) return { damage: 0, breakdown: '' };
  const slotMultipliers = { 0: 1, 1: 1, 2: 1.5, 3: 2, 4: 2.5, 5: 3, 6: 3.5 };
  const sLevel = clampNumber(spell.level ?? 1, 0, 6);
  const mult = slotMultipliers[sLevel] || 1;

  const isImmune = resWeakOptions ? Boolean(resWeakOptions.isImmune) : false;
  const isResistant = resWeakOptions ? Boolean(resWeakOptions.isResistant) : false;
  const isVulnerable = resWeakOptions ? Boolean(resWeakOptions.isVulnerable) : false;
  const isCritical = resWeakOptions ? Boolean(resWeakOptions.isCritical) : false;
  const resLabel = (resWeakOptions && resWeakOptions.typeLabel) || (isImmune ? 'Spell Immunity 0x' : (isResistant ? 'Spell Resistance ½' : 'Spell Vulnerability 2x'));

  if (spell.dice && typeof spell.dice === 'object') {
    let rawTotal = 0;
    const parts = [];
    const sidesList = [4, 6, 8, 10, 12, 20];
    let hasDice = false;

    for (const sides of sidesList) {
      const baseCount = clampNumber(parseInt(spell.dice[`d${sides}`] ?? spell.dice[sides] ?? 0), 0, 50);
      if (baseCount > 0) {
        hasDice = true;
        const effectiveCount = isCritical ? baseCount * 2 : baseCount;
        const rolls = [];
        for (let i = 0; i < effectiveCount; i++) {
          const r = rollFn(1, sides);
          rolls.push(r);
          rawTotal += r;
        }
        parts.push(`${effectiveCount}d${sides}${isCritical ? ' (CRIT x2 dice)' : ''} [${rolls.join(' + ')}]`);
      }
    }

    const bonus = clampNumber(parseInt(spell.bonus) || 0, -1000, 1000);
    if (bonus !== 0) {
      rawTotal += bonus;
      parts.push(bonus > 0 ? `+${bonus}` : `${bonus}`);
    }

    if (hasDice || bonus !== 0) {
      if (isImmune) {
        parts.push(`(${resLabel} 0x)`);
        return { damage: 0, rawDamage: rawTotal, multiplier: 0, modifierTag: 'Immune', formula: parts.join(' '), breakdown: parts.join(' ') };
      }
      const scaledRaw = Math.max(0, Math.floor(rawTotal * mult));
      if (mult !== 1) {
        parts.push(`(Lvl ${sLevel}: ${mult}x)`);
      }
      const damage = applyModifierMultiplier(scaledRaw, { isImmune: false, isResistant, isVulnerable, resLabel, parts });
      const effMult = isVulnerable && !isResistant ? 2 : (isResistant && !isVulnerable ? 0.5 : 1);
      const modifierTag = effMult === 2 ? 'Vulnerable (2x)' : (effMult === 0.5 ? 'Resistant (½)' : null);
      return { damage, rawDamage: scaledRaw, multiplier: effMult, modifierTag, formula: parts.join(' '), breakdown: parts.join(' ') };
    }
  }

  const sMin = clampNumber(spell.min, 0, 1000);
  const sMax = clampNumber(spell.max, 0, 1000);
  const seMin = clampNumber(spell.extraMin, 0, 1000);
  const seMax = clampNumber(spell.extraMax, 0, 1000);

  let spellDmg = 0;
  const parts = [];
  if (sMax > 0) {
    const r1 = rollFn(Math.floor(sMin * mult), Math.floor(sMax * mult));
    const critExtra = isCritical ? rollFn(Math.floor(sMin * mult), Math.floor(sMax * mult)) : 0;
    spellDmg += r1 + critExtra;
    parts.push(isCritical ? `[${r1} + ${critExtra} CRIT]` : `[${r1}]`);
    if (seMax > 0) {
      const r2 = rollFn(Math.floor(seMin * mult), Math.floor(seMax * mult));
      spellDmg += r2;
      parts.push(`Extra:[${r2}]`);
    }
  }
  const rawSpell = spellDmg;
  if (sMax > 0) {
    spellDmg = applyModifierMultiplier(spellDmg, { isImmune, isResistant, isVulnerable, resLabel, parts });
  }
  const spMult = isImmune ? 0 : (isVulnerable && !isResistant ? 2 : (isResistant && !isVulnerable ? 0.5 : 1));
  const spTag = isImmune ? 'Immune' : (spMult === 2 ? 'Vulnerable (2x)' : (spMult === 0.5 ? 'Resistant (½)' : null));
  return { damage: spellDmg, rawDamage: rawSpell, multiplier: spMult, modifierTag: spTag, formula: parts.join(' + '), breakdown: parts.join(' + ') };
}

/**
 * Hasar, Temp HP emilimi, Death Ward, Revivify, reduceMaxHp ve hedef şifasını
 * karakter ve marker tokenları için tek ortak matematikle hesaplar.
 */
function calculateCombatHpOutcome({
  oldHp = 0,
  oldTempHp = 0,
  maxHp = 10,
  damageApplied = 0,
  safeHeal = 0,
  healTarget = 'self',
  targetTempHpGain = 0,
  bonusMaxHpFromStatus = 0,
  reduceMaxHp = false,
  reviveDead = false,
  hasDeathWard = false
}) {
  let newTempHp = Math.max(0, Number(oldTempHp) || 0);
  const absorbedByTemp = Math.min(newTempHp, Math.max(0, Number(damageApplied) || 0));
  newTempHp = Math.max(0, newTempHp - absorbedByTemp);
  const remainingDamage = Math.max(0, (Number(damageApplied) || 0) - absorbedByTemp);

  let effectiveMaxHp = (maxHp || 10) + (bonusMaxHpFromStatus || 0);
  if (reduceMaxHp && remainingDamage > 0) {
    effectiveMaxHp = Math.max(1, effectiveMaxHp - remainingDamage);
  }

  let newHp = Math.max(0, (oldHp || 0) - remainingDamage);
  let deathWardTriggered = false;

  if ((oldHp || 0) > 0 && remainingDamage > 0 && newHp <= 0 && hasDeathWard) {
    newHp = 1;
    deathWardTriggered = true;
  }

  if (reviveDead && (oldHp || 0) <= 0 && safeHeal === 0) {
    newHp = Math.min(effectiveMaxHp, 10);
  }

  const targetDirectHeal = (safeHeal > 0 && healTarget === 'target') ? safeHeal : 0;
  const totalTargetGain = targetDirectHeal + (targetTempHpGain || 0);
  if (totalTargetGain > 0) {
    const capMax = targetTempHpGain > 0 ? (effectiveMaxHp + targetTempHpGain) : effectiveMaxHp;
    newHp = Math.min(capMax, newHp + totalTargetGain);
  }

  return {
    newHp,
    newTempHp,
    tempHpAbsorbed: absorbedByTemp,
    effectiveMaxHp,
    targetDirectHeal,
    totalTargetGain,
    deathWardTriggered
  };
}

module.exports = {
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
};
