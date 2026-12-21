/**
 * WebDND Merkezi BG3 İsabet/Tutma Yüzdesi, Immunelık ve Savunma Önizleme Motoru (UMD)
 * Sunucu (Node.js) ve İstemci (Tarayıcı) için Tek Kaynak.
 * lib/game-rules.js, lib/conditions.js ve lib/item-effects.js kurallarını kullanır.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(root);
  } else {
    root.WebDndCombatPreview = factory(root);
  }
}(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';

  function getDeps() {
    let gameRules = root.__bg3UiHelpers || null;
    let conditions = root.WebDndConditions || null;
    let itemEffects = root.WebDndItemEffects || null;
    if (typeof require === 'function') {
      try { if (!gameRules || !gameRules.calculateEffectiveStats) gameRules = require('./game-rules'); } catch (_) {}
      try { if (!conditions) conditions = require('./conditions'); } catch (_) {}
      try { if (!itemEffects) itemEffects = require('./item-effects'); } catch (_) {}
    }
    return { gameRules, conditions, itemEffects };
  }

  const DAMAGE_LABELS_EN = Object.freeze({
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
  });

  function normalizeDamageType(type) {
    if (!type) return 'slashing';
    const t = String(type).toLowerCase().trim();
    if (t === 'ezme' || t === 'bludgeoning' || t === 'bludgeon') return 'bludgeoning';
    if (t === 'delme' || t === 'piercing' || t === 'pierce') return 'piercing';
    if (t === 'kesme' || t === 'slashing' || t === 'slash') return 'slashing';
    if (t === 'ateş' || t === 'ates' || t === 'alev' || t === 'fire') return 'fire';
    if (t === 'buz' || t === 'soğuk' || t === 'soguk' || t === 'cold' || t === 'ice') return 'cold';
    if (t === 'yıldırım' || t === 'yildirim' || t === 'elektrik' || t === 'lightning') return 'lightning';
    if (t === 'gök gürültüsü' || t === 'gok gurultusu' || t === 'ses' || t === 'thunder') return 'thunder';
    if (t === 'asit' || t === 'acid') return 'acid';
    if (t === 'zehir' || t === 'poison') return 'poison';
    if (t === 'nekrotik' || t === 'necrotic' || t === 'dark') return 'necrotic';
    if (t === 'ışıltı' || t === 'isilti' || t === 'işıldayan' || t === 'isildayan' || t === 'kutsal' || t === 'radiant' || t === 'holy') return 'radiant';
    if (t === 'kuvvet' || t === 'force') return 'force';
    if (t === 'psişik' || t === 'psisik' || t === 'zihin' || t === 'psychic') return 'psychic';
    if (t === 'büyü' || t === 'buyu' || t === 'magic' || t === 'spell') return 'magic';
    return t;
  }

  function getDamageTypeLabel(type) {
    const norm = normalizeDamageType(type);
    return DAMAGE_LABELS_EN[norm] || type || 'Fiziksel';
  }

  function getAbilityModifier(score) {
    const n = Number(score);
    const clean = Number.isFinite(n) ? n : 10;
    return Math.floor((clean - 10) / 2);
  }

  function getProficiencyBonus(level) {
    const n = Number(level);
    const clean = Number.isFinite(n) ? Math.max(1, Math.min(20, Math.floor(n))) : 1;
    return Math.ceil(clean / 4) + 1;
  }

  function getBg3AttackBonus({ statScore = 10, level = 1, proficient = true, extraBonus = 0 } = {}) {
    const mod = getAbilityModifier(statScore);
    const prof = proficient ? getProficiencyBonus(level) : 0;
    const extra = Number(extraBonus) || 0;
    return mod + prof + extra;
  }

  function getBg3SpellSaveDC({ spellStatScore = 10, level = 1, extraBonus = 0 } = {}) {
    const mod = getAbilityModifier(spellStatScore);
    const prof = getProficiencyBonus(level);
    const extra = Number(extraBonus) || 0;
    return 8 + prof + mod + extra;
  }

  /**
   * Attack zarında kesin ayrık olasılık hesaplar:
   * - Nat 1 daima ıska, Nat >= critThreshold daima isabet.
   * - Bless (+1d4) ve Bane (-1d4) için kesin kombinasyon sayımı (ortalama yaklaşımı yok).
   * - Adv: max(d1,d2), Disadv: min(d1,d2).
   */
  function computeAttackRollChance({
    attackBonus = 0,
    targetAC = 10,
    advantageState = 'normal',
    critThreshold = 20,
    hasBless = false,
    hasBane = false
  } = {}) {
    const atkB = Number.isFinite(Number(attackBonus)) ? Number(attackBonus) : 0;
    const ac = Number.isFinite(Number(targetAC)) ? Number(targetAC) : 10;
    const critMin = Number.isFinite(Number(critThreshold)) ? Math.max(2, Math.min(20, Math.trunc(Number(critThreshold)))) : 20;
    const adv = advantageState === 'advantage' || advantageState === 'disadvantage' ? advantageState : 'normal';

    const blessOutcomes = hasBless ? [1, 2, 3, 4] : [0];
    const baneOutcomes = hasBane ? [-1, -2, -3, -4] : [0];
    const modCombos = [];
    for (let i = 0; i < blessOutcomes.length; i++) {
      for (let j = 0; j < baneOutcomes.length; j++) {
        modCombos.push(blessOutcomes[i] + baneOutcomes[j]);
      }
    }

    let hitCount = 0;
    let critCount = 0;
    let totalCount = 0;

    if (adv === 'normal') {
      for (let d = 1; d <= 20; d++) {
        for (let m = 0; m < modCombos.length; m++) {
          totalCount++;
          if (d === 1) continue;
          if (d >= critMin) {
            hitCount++;
            critCount++;
          } else if (d + atkB + modCombos[m] >= ac) {
            hitCount++;
          }
        }
      }
    } else {
      for (let a = 1; a <= 20; a++) {
        for (let b = 1; b <= 20; b++) {
          const d = adv === 'advantage' ? Math.max(a, b) : Math.min(a, b);
          for (let m = 0; m < modCombos.length; m++) {
            totalCount++;
            if (d === 1) continue;
            if (d >= critMin) {
              hitCount++;
              critCount++;
            } else if (d + atkB + modCombos[m] >= ac) {
              hitCount++;
            }
          }
        }
      }
    }

    const probability = totalCount > 0 ? hitCount / totalCount : 0;
    const critProbability = totalCount > 0 ? critCount / totalCount : 0;
    function getDamageTypeTurkish(type) { return getDamageTypeLabel(type); }

  return {
      probability,
      percent: totalCount > 0 ? Math.round((hitCount * 100) / totalCount) : 0,
      critProbability,
      critChancePct: totalCount > 0 ? Math.round((critCount * 100) / totalCount) : 0,
      hitOutcomes: hitCount,
      totalOutcomes: totalCount
    };
  }

  /**
   * Kurtarma zarında hedefin kurtulamama (büyünün tam tutma) olasılığını hesaplar.
   */
  function computeSaveFailChance({
    saveDC = 12,
    saveBonus = 0,
    advantageState = 'normal',
    autoFail = false,
    hasBless = false,
    hasBane = false
  } = {}) {
    if (autoFail) {
      return {
        probability: 1,
        percent: 100,
        passPct: 0,
        failOutcomes: 1,
        totalOutcomes: 1
      };
    }

    const dc = Number.isFinite(Number(saveDC)) ? Number(saveDC) : 12;
    const sb = Number.isFinite(Number(saveBonus)) ? Number(saveBonus) : 0;
    const adv = advantageState === 'advantage' || advantageState === 'disadvantage' ? advantageState : 'normal';

    const blessOutcomes = hasBless ? [1, 2, 3, 4] : [0];
    const baneOutcomes = hasBane ? [-1, -2, -3, -4] : [0];
    const modCombos = [];
    for (let i = 0; i < blessOutcomes.length; i++) {
      for (let j = 0; j < baneOutcomes.length; j++) {
        modCombos.push(blessOutcomes[i] + baneOutcomes[j]);
      }
    }

    let failCount = 0;
    let totalCount = 0;

    if (adv === 'normal') {
      for (let d = 1; d <= 20; d++) {
        for (let m = 0; m < modCombos.length; m++) {
          totalCount++;
          if (d + sb + modCombos[m] < dc) failCount++;
        }
      }
    } else {
      for (let a = 1; a <= 20; a++) {
        for (let b = 1; b <= 20; b++) {
          const d = adv === 'advantage' ? Math.max(a, b) : Math.min(a, b);
          for (let m = 0; m < modCombos.length; m++) {
            totalCount++;
            if (d + sb + modCombos[m] < dc) failCount++;
          }
        }
      }
    }

    const probability = totalCount > 0 ? failCount / totalCount : 0;
    const percent = totalCount > 0 ? Math.round((failCount * 100) / totalCount) : 0;
    return {
      probability,
      percent,
      passPct: 100 - percent,
      failOutcomes: failCount,
      totalOutcomes: totalCount
    };
  }

  function hasNonEmptyDicePool(pool) {
    if (!pool || typeof pool !== 'object') return false;
    if (pool.dice && typeof pool.dice === 'object') {
      if (Object.values(pool.dice).some(v => (parseInt(v, 10) || 0) > 0)) return true;
    }
    if ((parseInt(pool.bonus, 10) || 0) > 0) return true;
    if ((parseInt(pool.max, 10) || 0) > 0) return true;
    return false;
  }

  function extractTargetDefenseSet(target = {}, itemsCatalog = [], deps = {}) {
    const activeEffects = Array.isArray(target?.activeEffects) ? target.activeEffects : [];
    const immunities = new Set();
    const resistances = new Set();
    const vulnerabilities = new Set();
    let immuneAll = false;
    let resAll = false;
    let vulnAll = false;
    let resPhysical = false;
    let immuneMagicMissile = false;

    const addNorm = (set, list) => {
      if (!list) return;
      const arr = Array.isArray(list) ? list : [list];
      arr.forEach(item => {
        if (!item) return;
        const n = normalizeDamageType(item);
        if (n === 'all' || n === 'tümü') return;
        set.add(n);
      });
    };

    addNorm(immunities, target?.immunities || target?.stats?.immunities || target?.effectiveStats?.immunities);
    addNorm(resistances, target?.resistances || target?.stats?.resistances || target?.effectiveStats?.resistances);
    addNorm(vulnerabilities, target?.vulnerabilities || target?.stats?.vulnerabilities || target?.effectiveStats?.vulnerabilities);

    if (deps.gameRules?.calculateEffectiveStats) {
      try {
        const eff = deps.gameRules.calculateEffectiveStats(target, itemsCatalog);
        addNorm(immunities, eff?.immunities);
        addNorm(resistances, eff?.resistances);
        addNorm(vulnerabilities, eff?.vulnerabilities);
      } catch (_) {}
    }

    activeEffects.forEach(e => {
      if (!e) return;
      const eff = e.effects || {};
      if (eff.immune_all || eff.shelter) immuneAll = true;
      if (eff.res_all || eff.resistance_all) resAll = true;
      if (eff.vuln_all || eff.vulnerability_all) vulnAll = true;
      if (eff.res_physical || eff.resistance_physical) resPhysical = true;
      if (eff.silenced) immunities.add('thunder');
      if (eff.immuneMagicMissile || e.key === 'shielded') immuneMagicMissile = true;

      if (eff.immunity) addNorm(immunities, eff.immunity);
      if (eff.resistance) {
        if (typeof eff.resistance === 'object' && !Array.isArray(eff.resistance)) {
          Object.entries(eff.resistance).forEach(([k, v]) => { if (v) resistances.add(normalizeDamageType(k)); });
        } else addNorm(resistances, eff.resistance);
      }
      if (eff.vulnerability) {
        if (typeof eff.vulnerability === 'object' && !Array.isArray(eff.vulnerability)) {
          Object.entries(eff.vulnerability).forEach(([k, v]) => { if (v) vulnerabilities.add(normalizeDamageType(k)); });
        } else addNorm(vulnerabilities, eff.vulnerability);
      }

      Object.keys(eff).forEach(k => {
        if (!eff[k]) return;
        if (k.startsWith('immune_') && k !== 'immune_all') immunities.add(normalizeDamageType(k.slice(7)));
        else if (k.startsWith('immunity_')) immunities.add(normalizeDamageType(k.slice(9)));
        else if (k.startsWith('res_') && k !== 'res_all' && k !== 'res_physical') resistances.add(normalizeDamageType(k.slice(4)));
        else if (k.startsWith('resistance_') && k !== 'resistance_all' && k !== 'resistance_physical') resistances.add(normalizeDamageType(k.slice(11)));
        else if (k.startsWith('vuln_') && k !== 'vuln_all') vulnerabilities.add(normalizeDamageType(k.slice(5)));
        else if (k.startsWith('vulnerability_') && k !== 'vulnerability_all') vulnerabilities.add(normalizeDamageType(k.slice(14)));
      });
    });

    const conditionImmunities = new Set();
    const addCondImm = (list) => {
      if (!Array.isArray(list)) return;
      list.forEach(c => {
        const resolved = deps.conditions?.resolveConditionKey
          ? deps.conditions.resolveConditionKey(c)
          : null;
        const key = String(resolved || c?.key || c?.id || c || '').toLowerCase().trim();
        if (key) conditionImmunities.add(key);
      });
    };
    addCondImm(target?.conditionImmunities || target?.condition_immunities || target?.stats?.conditionImmunities);
    addCondImm(target?.effectiveConditionImmunities);
    addCondImm(target?.activeAuraModifiers?.conditionImmunities);
    if (deps.itemEffects?.getEffectiveConditionImmunities) {
      try {
        addCondImm(deps.itemEffects.getEffectiveConditionImmunities(target, itemsCatalog));
      } catch (_) {}
    }

    return {
      immuneAll,
      resAll,
      vulnAll,
      resPhysical,
      immuneMagicMissile,
      immunities,
      resistances,
      vulnerabilities,
      conditionImmunities
    };
  }

  function classifyDamageType(dt, def) {
    const norm = normalizeDamageType(dt || 'slashing');
    const isPhys = norm === 'bludgeoning' || norm === 'piercing' || norm === 'slashing';
    const isImmune = def.immuneAll || def.immunities.has(norm);
    const hasRes = def.resAll || (isPhys && def.resPhysical) || def.resistances.has(norm);
    const hasVuln = def.vulnAll || def.vulnerabilities.has(norm);
    return {
      type: norm,
      labelTr: getDamageTypeTurkish(norm),
      isImmune,
      isResistant: !isImmune && hasRes && !hasVuln,
      isVulnerable: !isImmune && hasVuln && !hasRes
    };
  }

  function extractActionChannels(action = {}) {
    const channels = [];
    const pools = action.dicePools || action.dice_pools || {};
    const physPool = action.physical || pools.phys || pools.physical;
    const elem1Pool = action.element1 || pools.elem1;
    const elem2Pool = action.element2 || pools.elem2;
    const spellPool = action.spell;

    if (hasNonEmptyDicePool(physPool) || (Number(action.extraDamage) || 0) > 0 && action.attackType !== 'spell') {
      channels.push({
        key: 'phys',
        type: normalizeDamageType(physPool?.damageType || action.physicalDamageType || 'slashing')
      });
    }
    if (hasNonEmptyDicePool(elem1Pool)) {
      channels.push({
        key: 'elem1',
        type: normalizeDamageType(elem1Pool?.damageType || action.element1DamageType || 'fire')
      });
    }
    if (hasNonEmptyDicePool(elem2Pool)) {
      channels.push({
        key: 'elem2',
        type: normalizeDamageType(elem2Pool?.damageType || action.element2DamageType || 'cold')
      });
    }
    if (hasNonEmptyDicePool(spellPool) || (channels.length === 0 && (Number(action.extraDamage) || 0) > 0 && action.attackType === 'spell')) {
      channels.push({
        key: 'spell',
        type: normalizeDamageType(spellPool?.damageType || action.spellDamageType || action.damageType || 'magic')
      });
    }

    if (channels.length === 0 && action.actionNature !== 'heal' && action.actionNature !== 'buff' && action.actionNature !== 'utility') {
      const explicitType = action.physicalDamageType || action.damageType || action.spellDamageType;
      if (explicitType && (action.actionNature === 'damage' || action.actionNature === 'hybrid' || hasNonEmptyDicePool(action.damagePool))) {
        channels.push({ key: 'base', type: normalizeDamageType(explicitType) });
      }
    }
    return channels;
  }

  function extractActionConditions(action = {}, deps = {}) {
    const list = [
      ...(Array.isArray(action.statusEffectsToApply) ? action.statusEffectsToApply : []),
      ...(Array.isArray(action.appliedConditions) ? action.appliedConditions : [])
    ];
    if (action.onHitSave && (action.onHitSave.key || action.onHitSave.effectName)) {
      list.push({ key: action.onHitSave.key || action.onHitSave.effectName, label: action.onHitSave.effectName || action.onHitSave.key });
    }
    const out = [];
    const seen = new Set();
    list.forEach(c => {
      if (!c) return;
      const resolved = deps.conditions?.resolveConditionKey
        ? deps.conditions.resolveConditionKey(c)
        : null;
      const key = String(resolved || c.key || c.id || c.name || c || '').toLowerCase().trim();
      const label = String(c.label || c.name || (deps.conditions?.CONDITIONS_REGISTRY?.[key]?.label) || key || 'Condition').trim();
      if (key && !seen.has(key)) {
        seen.add(key);
        out.push({ key, label });
      }
    });
    return out;
  }

  function resolveStatScore(entity = {}, abilityKey = 'str') {
    let k = String(abilityKey || 'str').toLowerCase().trim();
    if (k === 'chr') k = 'cha';
    const st = entity.stats || {};
    const eff = entity.effectiveStats?.effectiveStats || entity.effectiveStats || {};
    const base = Number(
      eff[k] ?? (k === 'cha' ? (entity.cha ?? entity.chr ?? st.cha ?? st.chr) : (entity[k] ?? st[k])) ?? 10
    );
    const bonus = Number((k === 'cha' ? (st.cha_bonus ?? st.chr_bonus) : st[`${k}_bonus`]) ?? 0);
    return (Number.isFinite(base) ? base : 10) + (Number.isFinite(bonus) ? bonus : 0);
  }

  function resolveTargetEffectiveAC(target = {}, itemsCatalog = [], deps = {}) {
    let baseAc = 10;
    let effStats = null;
    if (deps.gameRules?.calculateEffectiveStats) {
      try {
        effStats = deps.gameRules.calculateEffectiveStats(target, itemsCatalog);
        // calculateEffectiveStats already includes conditionAcModifier and conditionalItemEffects.acBonus;
        // subtract them here so resolveTargetEffectiveAC applies each layer cleanly once without double-counting.
        const rawEffAc = Number(effStats?.effectiveAC ?? target.ac ?? 10) || 10;
        const alreadyCondAc = Number(effStats?.conditionAcModifier || 0) || 0;
        const alreadyItemCondAc = Number(effStats?.conditionalItemEffects?.acBonus || 0) || 0;
        baseAc = rawEffAc - alreadyCondAc - alreadyItemCondAc;
      } catch (_) {
        baseAc = (Number(target.ac) || 10) + (Number(target.ac_bonus) || 0);
      }
    } else {
      baseAc = (Number(target.ac) || 10) + (Number(target.ac_bonus) || 0);
    }

    if (deps.itemEffects?.evaluateConditionalItemModifiers) {
      try {
        const tgtCond = deps.itemEffects.evaluateConditionalItemModifiers(target, { isStaticEval: false }, itemsCatalog);
        baseAc += Number(tgtCond?.acBonus) || 0;
      } catch (_) {}
    }

    const activeEffects = Array.isArray(target.activeEffects) ? target.activeEffects : [];
    if (deps.conditions?.computeConditionACModifier) {
      const mod = deps.conditions.computeConditionACModifier({
        ...target,
        effectiveStats: effStats || target.effectiveStats,
        dex: resolveStatScore(target, 'dex'),
        armorType: effStats?.armorType || target.armorType || ''
      }, activeEffects);
      baseAc += Number(mod?.acModifier) || 0;
    }

    if (target?.activeAuraModifiers && Number.isFinite(Number(target.activeAuraModifiers.acBonus))) {
      baseAc += Number(target.activeAuraModifiers.acBonus);
    }

    return Math.max(0, Math.min(55, Math.round(baseAc)));
  }

  function resolveTargetSaveModifier(target = {}, saveAbility = 'dex', itemsCatalog = [], deps = {}) {
    let key = String(saveAbility || 'dex').toLowerCase().trim();
    if (key === 'chr') key = 'cha';
    const upper = key.toUpperCase();

    let mod = null;
    if (deps.gameRules?.calculateEffectiveStats) {
      try {
        const eff = deps.gameRules.calculateEffectiveStats(target, itemsCatalog);
        if (eff?.effectiveSavingThrows && Number.isFinite(Number(eff.effectiveSavingThrows[upper]))) {
          mod = Number(eff.effectiveSavingThrows[upper]);
        }
      } catch (_) {}
    }

    if (mod === null) {
      const score = resolveStatScore(target, key);
      const level = Math.max(1, parseInt(target.level, 10) || 1);
      const profs = Array.isArray(target.saving_throw_proficiencies || target.savingThrowProficiencies)
        ? (target.saving_throw_proficiencies || target.savingThrowProficiencies).map(s => String(s).toUpperCase())
        : [];
      const hasProf = profs.includes(upper);
      mod = getAbilityModifier(score) + (hasProf ? getProficiencyBonus(level) : 0);
    }

    if (deps.itemEffects?.evaluateConditionalItemModifiers) {
      try {
        const tgtMods = deps.itemEffects.evaluateConditionalItemModifiers(target, { isStaticEval: false }, itemsCatalog);
        mod += Number(tgtMods?.saveBonus) || 0;
      } catch (_) {}
    }

    if (target?.activeAuraModifiers && Number.isFinite(Number(target.activeAuraModifiers.saveBonus))) {
      mod += Number(target.activeAuraModifiers.saveBonus);
    }

    return mod;
  }

  /**
   * BG3 High Ground (High Ground +2) / Low Ground (Low Ground -2) saldırı zarı modifikatörü.
   * Yalnızca menzilli saldırı zarlarına uygulanır; yakın dövüş, kurtarma zarı ve oto-isabet etkilenmez.
   */
  function computeElevationAttackModifier({
    isMeleeAttack = false,
    isSaveSpell = false,
    isAutoHit = false,
    attackerAltitude = 0,
    targetAltitude = 0
  } = {}) {
    const atkAlt = Number(attackerAltitude) || 0;
    const tgtAlt = Number(targetAltitude) || 0;
    const diffFt = atkAlt - tgtAlt;
    if (isMeleeAttack || isSaveSpell || isAutoHit) {
      return { bonus: 0, state: 'level', label: null, diffFt };
    }
    if (diffFt >= 10) {
      return { bonus: 2, state: 'high_ground', label: '↑ High Ground (+2)', diffFt };
    }
    if (diffFt <= -10) {
      return { bonus: -2, state: 'low_ground', label: '↓ Low Ground (-2)', diffFt };
    }
    return { bonus: 0, state: 'level', label: null, diffFt };
  }

  /**
   * BG3 Targetleme Önizlemesi Ana Fonksiyonu.
   */
  function computeActionPreview({
    attacker = null,
    target = null,
    action = null,
    distanceCells = 1,
    attackerAltitude = null,
    targetAltitude = null,
    distanceIs3D = false,
    inRangeReason = null,
    itemsCatalog = [],
    inRange = true,
    hasLineOfSight = true,
    longRangeDisadvantage = false,
    manualAdvantage = false,
    manualDisadvantage = false
  } = {}) {
    const deps = getDeps();
    const act = action || {};
    const tgt = target || {};
    const atk = attacker || {};

    const altAtk = Number(attackerAltitude ?? atk.altitude ?? 0) || 0;
    const altTgt = Number(targetAltitude ?? tgt.altitude ?? 0) || 0;
    const altDiffFt = Math.abs(altTgt - altAtk);
    const atkTypeGuess = String(act.attackType || (act.saveStat ? 'spell' : 'physical')).toLowerCase();
    const isMeleeGuess = act.deliveryType
      ? (act.deliveryType === 'melee' || act.deliveryType === 'dash')
      : (atkTypeGuess === 'physical' && !act.rangeLong && (Number(act.rangeNormal || act.maxRangeCells || 1) <= 2));
    const effDistanceCells = distanceIs3D
      ? (Number(distanceCells) || 0)
      : Math.round(Math.hypot(Number(distanceCells) || 0, altDiffFt / 5) * 100) / 100;

    // 1. Ölüm / Görüş / Menzil Engel Kontrolleri
    const dsStatus = tgt.death_saves?.status || tgt.deathSaves?.status || (tgt.isDead ? 'dead' : 'alive');
    if ((dsStatus === 'dead' || tgt.isDead) && !act.reviveDead) {
      return {
        status: 'blocked',
        reasonCode: 'dead',
        badgeText: '💀 Dead',
        tone: 'blocked',
        chancePct: null,
        reason: 'Target is dead',
        subTags: []
      };
    }

    const skillEffects = act.skillEffects || act.dice_pools?._meta?.skillEffects || {};
    const hpCostVal = Number(skillEffects.hpCost ?? act.hpCost ?? 0);
    if (Number.isFinite(hpCostVal) && hpCostVal > 0) {
      const atkCurrentHp = Number(atk.current_hp ?? atk.currentHp ?? atk.hp ?? 0);
      if (atkCurrentHp <= hpCostVal) {
        return {
          status: 'blocked',
          reasonCode: 'insufficient_hp_cost',
          badgeText: `🩸 Yetersiz HP (>${hpCostVal})`,
          tone: 'blocked',
          chancePct: null,
          reason: `Requires current HP > ${hpCostVal}`,
          subTags: []
        };
      }
    }

    if (!hasLineOfSight) {
      return {
        status: 'blocked',
        reasonCode: 'los_blocked',
        badgeText: '🧱 Line of Sight Blocked',
        tone: 'blocked',
        chancePct: null,
        reason: 'Wall / Line of Sight Blocked',
        subTags: []
      };
    }

    const meleeAirborneBlocked = isMeleeGuess && altDiffFt >= 10 && effDistanceCells > (Number(act.maxRangeCells || act.rangeNormal || 1) + 0.5);
    if (!inRange || meleeAirborneBlocked) {
      const isAirborneOut = inRangeReason === 'out_of_range_airborne' || (isMeleeGuess && altDiffFt >= 10);
      return {
        status: 'blocked',
        reasonCode: isAirborneOut ? 'out_of_range_airborne' : 'out_of_range',
        badgeText: isAirborneOut ? '📏 Out of Range (Airborne)' : '📏 Out of Range',
        tone: 'blocked',
        chancePct: null,
        reason: isAirborneOut ? 'Target is airborne (out of melee reach)' : 'Out of Range',
        subTags: []
      };
    }

    const reqTargetCondRaw = skillEffects.requiresTargetCondition ?? act.requiresTargetCondition;
    const reqCondList = Array.isArray(reqTargetCondRaw)
      ? reqTargetCondRaw.filter(Boolean)
      : (typeof reqTargetCondRaw === 'string' && reqTargetCondRaw.trim() ? [reqTargetCondRaw.trim()] : []);
    if (reqCondList.length > 0) {
      const tgtCondKeys = new Set();
      const tEffectsList = Array.isArray(tgt.activeEffects) ? tgt.activeEffects : [];
      tEffectsList.forEach(c => {
        if (!c) return;
        const rk = deps.conditions?.resolveConditionKey ? deps.conditions.resolveConditionKey(c) : null;
        if (rk) tgtCondKeys.add(String(rk).toLowerCase());
        if (c.key) tgtCondKeys.add(String(c.key).toLowerCase());
        if (c.id) tgtCondKeys.add(String(c.id).toLowerCase());
      });
      const matchesAny = reqCondList.some(rc => {
        const normRc = (deps.conditions?.resolveConditionKey ? deps.conditions.resolveConditionKey(rc) : null) || String(rc).toLowerCase().trim();
        return tgtCondKeys.has(normRc);
      });
      if (!matchesAny) {
        const reqLabels = reqCondList.map(rc => deps.conditions?.CONDITIONS_REGISTRY?.[rc]?.label || rc);
        return {
          status: 'blocked',
          reasonCode: 'requires_target_condition',
          badgeText: `🔒 Requires: ${reqLabels[0]}`,
          tone: 'blocked',
          chancePct: null,
          reason: `Target must have condition: ${reqLabels.join(' / ')}`,
          subTags: []
        };
      }
    }

    // 2. Savunma ve Immunelık Önceliği Analizi
    const def = extractTargetDefenseSet(tgt, itemsCatalog, deps);
    const isMagicMissile = String(act.id || '').toLowerCase() === 'bg3_magic_missile' || /magic missile|büyülü ok/i.test(String(act.name || ''));
    if (isMagicMissile && def.immuneMagicMissile) {
      return {
        status: 'immune',
        reasonCode: 'shield_magic_missile',
        badgeText: '🛡️ Immune',
        tone: 'immune',
        chancePct: null,
        reason: 'Shield (Blocks Magic Missile)',
        subTags: ['Shield (+5 AC)']
      };
    }

    const damageChannels = extractActionChannels(act);
    const channelClassifications = damageChannels.map(ch => classifyDamageType(ch.type, def));
    const appliedConds = extractActionConditions(act, deps);
    const condClassifications = appliedConds.map(c => ({
      ...c,
      isImmune: def.immuneAll || def.conditionImmunities.has(c.key)
    }));

    const nature = String(act.actionNature || 'damage').toLowerCase();
    const isHealOrSupport = nature === 'heal' || nature === 'buff' || nature === 'cleanse' || nature === 'teleport' || nature === 'utility' || nature === 'summon';
    const hasHeal = isHealOrSupport || hasNonEmptyDicePool(act.healPool);

    const hasAnyDamage = channelClassifications.length > 0;
    const immuneDmgChannels = channelClassifications.filter(c => c.isImmune);
    const nonImmuneDmgChannels = channelClassifications.filter(c => !c.isImmune);
    const hasAnyCond = condClassifications.length > 0;
    const immuneConds = condClassifications.filter(c => c.isImmune);
    const nonImmuneConds = condClassifications.filter(c => !c.isImmune);

    // Tam Hasar Immunelığı (saf hasar aksiyonu + tüm hasar kanalları bağışık + bağışık olunmayan durum/şifa yok)
    if (hasAnyDamage && nonImmuneDmgChannels.length === 0 && nonImmuneConds.length === 0 && !hasHeal) {
      const reasonName = immuneDmgChannels.length === 1
        ? `${immuneDmgChannels[0].labelTr} Immunity`
        : 'Damage Immunity';
      return {
        status: 'immune',
        reasonCode: 'damage_immune',
        badgeText: '🛡️ Immune',
        tone: 'immune',
        chancePct: null,
        reason: reasonName,
        subTags: [reasonName]
      };
    }

    // Tam Durum Immunelığı (hasarsız saf kontrol/debuff + tüm uygulanan durumlar bağışık)
    if (!hasAnyDamage && !hasHeal && hasAnyCond && nonImmuneConds.length === 0) {
      const reasonName = immuneConds.length === 1
        ? `${immuneConds[0].label} Immunity`
        : 'Condition Immunity';
      return {
        status: 'immune',
        reasonCode: 'condition_immune',
        badgeText: '🛡️ Immune',
        tone: 'immune',
        chancePct: null,
        reason: reasonName,
        subTags: [reasonName]
      };
    }

    const subTags = [];
    const pushSubTag = (txt) => {
      if (txt && !subTags.includes(txt)) subTags.push(txt);
    };

    // Kısmi / Karma Immunelık & Resistant-Zafiyet Etiketleri
    if (hasAnyDamage && nonImmuneDmgChannels.length === 0 && nonImmuneConds.length > 0) {
      pushSubTag('Damage: Immune');
    } else if (hasAnyDamage && immuneDmgChannels.length > 0 && nonImmuneDmgChannels.length > 0) {
      pushSubTag(`${immuneDmgChannels[0].labelTr}: Immune`);
    }
    if (hasAnyCond && immuneConds.length > 0 && (nonImmuneDmgChannels.length > 0 || nonImmuneConds.length > 0)) {
      pushSubTag('Condition: Immune');
    }

    if (nonImmuneDmgChannels.length > 0) {
      const primary = nonImmuneDmgChannels[0];
      if (primary.isResistant) pushSubTag('Resistant (½)');
      else if (primary.isVulnerable) pushSubTag('Vulnerable (2x)');
    }

    const attackerEffects = Array.isArray(atk.activeEffects) ? atk.activeEffects : [];
    const targetEffects = Array.isArray(tgt.activeEffects) ? tgt.activeEffects : [];
    const atkType = String(act.attackType || (act.saveStat ? 'spell' : 'physical')).toLowerCase();
    const isSpell = atkType === 'spell' || Boolean(act.isSpell);
    const isWeaponAttack = !isSpell;
    const isMeleeAttack = act.deliveryType
      ? (act.deliveryType === 'melee' || act.deliveryType === 'dash')
      : Number(effDistanceCells) <= 1.5;

    let atkItemMods = { attackRollBonus: 0, spellSaveDcBonus: 0, grantAdvantage: false, critThresholdReduction: 0 };
    if (deps.itemEffects?.evaluateConditionalItemModifiers) {
      try {
        atkItemMods = deps.itemEffects.evaluateConditionalItemModifiers(atk, {
          isStaticEval: false,
          isMelee: isMeleeAttack,
          isRanged: !isMeleeAttack,
          isWeapon: isWeaponAttack,
          isSpell,
          attackType: atkType,
          targetEffects
        }, itemsCatalog);
      } catch (_) {}
    }

    // 3A. Otomatik İsabet / Şifa / Destek
    if (act.autoHit || (isHealOrSupport && !act.saveStat && nature !== 'hybrid')) {
      return {
        status: 'ok',
        rollType: 'auto',
        badgeText: '%100',
        tone: 'high',
        chancePct: 100,
        advantageState: 'normal',
        autoCrit: false,
        subTags: subTags.slice(0, 2)
      };
    }

    // 3B. Kurtarma Zarı (Saving Throw)
    if (act.saveStat) {
      const atkLevel = Math.max(1, parseInt(atk.level, 10) || 1);
      let statKey = String(act.stat || (isSpell ? (atk.spellcasting_ability || atk.spellcastingAbility || 'int') : 'str')).toLowerCase();
      if (statKey === 'chr') statKey = 'cha';
      const statScore = resolveStatScore(atk, statKey);
      const flatBonus = Number(act.enchantBonus || act.flatDcBonus || 0) || 0;
      const explicitDc = Number(act.saveDc ?? act.spellSaveDC);
      const saveDC = (Number.isFinite(explicitDc) && explicitDc > 0)
        ? explicitDc
        : (getBg3SpellSaveDC({ spellStatScore: statScore, level: atkLevel, extraBonus: flatBonus }) + (Number(atkItemMods.spellSaveDcBonus) || 0));

      let saveStatKey = String(act.saveStat || 'dex').toLowerCase();
      if (saveStatKey === 'chr') saveStatKey = 'cha';
      const saveEval = deps.conditions?.evaluateSavingThrow
        ? deps.conditions.evaluateSavingThrow({ targetEffects, ability: saveStatKey, fixedBlessRoll: 0, fixedBaneRoll: 0 })
        : { autoFail: false, autoFailSources: [], netAdvantage: false, netDisadvantage: false, advSources: [], disadvSources: [], hasBless: false, hasBane: false, saveFlatBonus: 0 };
      const targetSaveBonus = resolveTargetSaveModifier(tgt, saveStatKey, itemsCatalog, deps) + (Number(saveEval.saveFlatBonus) || 0);

      const saveAdvState = saveEval.netAdvantage ? 'advantage' : (saveEval.netDisadvantage ? 'disadvantage' : 'normal');
      const saveCalc = computeSaveFailChance({
        saveDC,
        saveBonus: targetSaveBonus,
        advantageState: saveAdvState,
        autoFail: Boolean(saveEval.autoFail),
        hasBless: Boolean(saveEval.hasBless),
        hasBane: Boolean(saveEval.hasBane)
      });

      if (saveEval.autoFail) {
        const srcLbl = saveEval.autoFailSources?.[0]?.label || 'Auto-Fail';
        pushSubTag(`💥 ${srcLbl}`);
      } else if (saveAdvState === 'disadvantage') {
        const srcLbl = saveEval.disadvSources?.[0]?.label || 'Dezavantaj';
        pushSubTag(`↑ Save Dez.: ${srcLbl}`);
      } else if (saveAdvState === 'advantage') {
        const srcLbl = saveEval.advSources?.[0]?.label || 'Avantaj';
        pushSubTag(`↓ Save Av.: ${srcLbl}`);
      }
      if (act.halfDamageOnMiss) {
        pushSubTag('Half on Save');
      }

      const pct = saveCalc.percent;
      const tone = pct >= 70 ? 'high' : (pct >= 40 ? 'mid' : 'low');
      return {
        status: 'ok',
        rollType: 'saving_throw',
        badgeText: `%${pct}`,
        tone,
        chancePct: pct,
        saveDC,
        saveBonus: targetSaveBonus,
        saveStat: saveStatKey.toUpperCase(),
        advantageState: saveAdvState,
        autoCrit: false,
        subTags: subTags.slice(0, 2)
      };
    }

    // 3C. Attack Zarı (Attack Roll)
    const atkLevel = Math.max(1, parseInt(atk.level, 10) || 1);
    let atkStatKey = String(act.stat || (isSpell ? (atk.spellcasting_ability || atk.spellcastingAbility || 'int') : 'str')).toLowerCase();
    if (atkStatKey === 'chr') atkStatKey = 'cha';
    const statScore = resolveStatScore(atk, atkStatKey);
    const weaponEnchant = (Number(act.enchantBonus) || 0) + (Number(act.flatAttackBonus) || 0);
    const elevMod = computeElevationAttackModifier({
      isMeleeAttack,
      isSaveSpell: false,
      isAutoHit: false,
      attackerAltitude: altAtk,
      targetAltitude: altTgt
    });
    const targetAC = resolveTargetEffectiveAC(tgt, itemsCatalog, deps);
    const condAtk = deps.conditions?.evaluateAttackConditions
      ? deps.conditions.evaluateAttackConditions({
          attackerEffects,
          targetEffects,
          distanceCells: effDistanceCells,
          isWeaponAttack,
          isMeleeAttack
        })
      : {
          advantageSources: [],
          disadvantageSources: [],
          hasConditionAdvantage: false,
          hasConditionDisadvantage: false,
          autoCrit: false,
          autoCritSources: [],
          attackBonusDice: [],
          attackPenaltyDice: [],
          attackFlatBonus: 0
        };
    const auraAttackBonus = Number(atk?.activeAuraModifiers?.attackRollBonus || 0) || 0;
    const condFlatAttackBonus = Number(condAtk?.attackFlatBonus || 0) || 0;
    const totalAttackBonus = getBg3AttackBonus({
      statScore,
      level: atkLevel,
      proficient: act.proficient !== false,
      extraBonus: weaponEnchant + (Number(atkItemMods.attackRollBonus) || 0) + auraAttackBonus + condFlatAttackBonus + elevMod.bonus
    });

    const advReasons = (condAtk.advantageSources || []).map(s => s.label);
    const disadvReasons = (condAtk.disadvantageSources || []).map(s => s.label);
    if (atkItemMods.grantAdvantage) advReasons.push('Item Advantage');
    if (manualAdvantage) advReasons.push('Avantaj');
    if (longRangeDisadvantage) disadvReasons.push('Long Range');
    if (manualDisadvantage) disadvReasons.push('Dezavantaj');

    const hasAdv = advReasons.length > 0;
    const hasDisadv = disadvReasons.length > 0;
    const netAdvState = (hasAdv && !hasDisadv)
      ? 'advantage'
      : (hasDisadv && !hasAdv ? 'disadvantage' : 'normal');

    const hasBless = (condAtk.attackBonusDice || []).some(d => d.key === 'blessed' || d.dice === '1d4');
    const hasBane = (condAtk.attackPenaltyDice || []).some(d => d.key === 'bane' || d.dice === '1d4');
    const critThreshold = Math.max(15, 20 - (Number(atkItemMods.critThresholdReduction) || 0));

    const hitCalc = computeAttackRollChance({
      attackBonus: totalAttackBonus,
      targetAC,
      advantageState: netAdvState,
      critThreshold,
      hasBless,
      hasBane
    });

    if (condAtk.autoCrit) {
      pushSubTag('💥 Auto-Crit');
    }
    if (elevMod.label) {
      pushSubTag(elevMod.label);
    }
    if (netAdvState === 'advantage' && advReasons.length > 0) {
      pushSubTag(`↑ Avantaj: ${advReasons[0]}`);
    } else if (netAdvState === 'disadvantage' && disadvReasons.length > 0) {
      pushSubTag(`↓ Dezavantaj: ${disadvReasons[0]}`);
    }

    const pct = hitCalc.percent;
    const tone = pct >= 70 ? 'high' : (pct >= 40 ? 'mid' : 'low');

    return {
      status: 'ok',
      rollType: 'attack_roll',
      badgeText: `${pct}%`,
      tone,
      chancePct: pct,
      critChancePct: hitCalc.critChancePct,
      attackBonus: totalAttackBonus,
      elevationModifier: elevMod,
      targetAC,
      advantageState: netAdvState,
      advantageReasons: advReasons,
      disadvantageReasons: disadvReasons,
      autoCrit: Boolean(condAtk.autoCrit),
      subTags: subTags.slice(0, 2)
    };
  }

  // Backward-compatible alias for legacy callers
  function getDamageTypeTurkish(type) {
    return getDamageTypeLabel(type);
  }

  return {
    normalizeDamageType,
    getDamageTypeLabel,
    getDamageTypeTurkish,
    computeAttackRollChance,
    computeSaveFailChance,
    computeElevationAttackModifier,
    resolveTargetEffectiveAC,
    resolveTargetSaveModifier,
    computeActionPreview
  };
}));
