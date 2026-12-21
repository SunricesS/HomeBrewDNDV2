/**
 * WebDND Merkezi Kompleks Eşya Efektleri Motoru (UMD - İstemci & Sunucu Tek Kaynak)
 * - Durum Bağışıklıkları (conditionImmunities) & Pasif Durumlar (passiveConditions)
 * - Koşullu Bonuslar (conditionalModifiers)
 * - Olay Tetikleyicili Pasifler (triggeredEffects + oncePerTurn + thorns sonsuz döngü koruması)
 * - Kuşanınca alt combat barına düşen Şarjlı Aktif Eşya Yetenekleri (grantedAbilities)
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(root);
  } else {
    root.WebDndItemEffects = factory(root);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';

  function getDeps() {
    let conditions = root.WebDndConditions || null;
    let actionEconomy = root.WebDndActionEconomy || null;
    if (typeof require === 'function') {
      try { if (!conditions) conditions = require('./conditions'); } catch (_) {}
      try { if (!actionEconomy) actionEconomy = require('./action-economy'); } catch (_) {}
    }
    return { conditions, actionEconomy };
  }

  const EQUIPMENT_SLOTS = Object.freeze(['mainHand', 'offHand', 'ranged', 'armor', 'cloak', 'amulet', 'ring1', 'ring2']);
  const ITEM_EFFECT_TRIGGERS = Object.freeze([
    'on_hit', 'on_crit', 'on_damaged', 'on_kill', 'on_miss', 'on_evade',
    'turn_start', 'turn_end', 'on_heal', 'on_spell_cast'
  ]);
  const TRIGGER_ALIASES = Object.freeze({
    on_turn_start: 'turn_start',
    on_turn_end: 'turn_end'
  });
  const ITEM_CONDITION_TYPES = Object.freeze(['always', 'is_concentrating', 'hp_below_pct', 'hp_full', 'target_has_condition']);
  const ITEM_ATTACK_KINDS = Object.freeze(['melee', 'ranged', 'weapon', 'spell']);
  const ITEM_ABILITY_REST_TYPES = Object.freeze(['short_rest', 'long_rest', 'per_turn']);
  const ITEM_APPLY_TARGETS = Object.freeze(['self', 'target', 'attacker']);
  const AURA_TARGET_FILTERS = Object.freeze(['enemies', 'allies', 'all']);
  const AURA_TRIGGER_EVENTS = Object.freeze(['enter', 'turn_start', 'wearer_move']);
  const TELEPORT_MODES = Object.freeze(['before_hit', 'after_hit', 'to_ground']);
  const CANONICAL_DAMAGE_TYPES = Object.freeze([
    'slashing', 'piercing', 'bludgeoning', 'fire', 'cold', 'lightning',
    'thunder', 'poison', 'acid', 'necrotic', 'radiant', 'force', 'psychic', 'magic'
  ]);

  const DAMAGE_LABELS_TR = Object.freeze({
    slashing: 'Slashing',
    piercing: 'Piercing',
    bludgeoning: 'Bludgeoning',
    fire: 'Fire',
    cold: 'Cold',
    lightning: 'Lightning',
    thunder: 'Thunder',
    poison: 'Poison',
    acid: 'Acid',
    necrotic: 'Necrotic',
    radiant: 'Radiant',
    force: 'Force',
    psychic: 'Psychic',
    magic: 'Magic'
  });

  const REST_TYPE_LABELS_TR = Object.freeze({
    short_rest: 'Short Rest',
    long_rest: 'Long Rest',
    per_turn: 'Per Turn'
  });

  const TRIGGER_LABELS_TR = Object.freeze({
    on_hit: 'Vurunca',
    on_crit: 'On Crit',
    on_damaged: 'On Damaged',
    on_kill: 'On Kill',
    on_miss: 'On Miss',
    on_evade: 'On Evade',
    turn_start: 'Turn Start',
    turn_end: 'Turn End',
    on_heal: 'On Heal',
    on_spell_cast: 'On Spell Cast'
  });

  function normalizeTriggerName(raw) {
    const clean = normStr(raw, 40).toLowerCase();
    return TRIGGER_ALIASES[clean] || clean;
  }

  function normalizeSaveFields(obj) {
    if (!obj || typeof obj !== 'object') return {};
    const rawAbility = normStr(obj.saveAbility || obj.save_ability || obj.saveStat || obj.save_stat || '', 16).toLowerCase();
    const abilityMap = {
      strength: 'str', str: 'str', kuvvet: 'str',
      dexterity: 'dex', dex: 'dex', ceviklik: 'dex', çeviklik: 'dex',
      constitution: 'con', con: 'con', dayaniklilik: 'con', dayanıklılık: 'con',
      intelligence: 'int', int: 'int', zeka: 'int',
      wisdom: 'wis', wis: 'wis', bilgelik: 'wis',
      charisma: 'cha', cha: 'cha', karizma: 'cha'
    };
    const normLower = abilityMap[rawAbility] || (rawAbility.length >= 3 ? rawAbility.slice(0, 3) : '');
    const saveStat = ['str', 'dex', 'con', 'int', 'wis', 'cha'].includes(normLower) ? normLower.toUpperCase() : null;
    const rawDc = obj.saveDc ?? obj.save_dc;
    const hasDc = rawDc !== undefined && rawDc !== null && rawDc !== '';
    const saveDc = hasDc ? clampInt(rawDc, 1, 40, 12) : null;
    return {
      ...(saveStat ? { saveAbility: saveStat, saveStat } : {}),
      ...(saveDc !== null ? { saveDc } : {})
    };
  }

  function normalizeApplyConditionEntry(acRaw, defaultTarget = 'target') {
    if (!acRaw) return null;
    const { conditions } = getDeps();
    if (typeof acRaw === 'string') {
      const k = resolveCanonicalConditionKey(acRaw);
      if (!k) return null;
      return { target: defaultTarget, key: k, duration: 1 };
    }
    if (typeof acRaw !== 'object') return null;
    const tgtRaw = normStr(acRaw.target || defaultTarget, 20).toLowerCase();
    const target = ITEM_APPLY_TARGETS.includes(tgtRaw) ? tgtRaw : defaultTarget;
    const timingRaw = normStr(acRaw.repeatSaveTiming || acRaw.repeat_save_timing || '', 20).toLowerCase();
    const saveFields = normalizeSaveFields(acRaw);
    const customRaw = acRaw.customCondition || acRaw.custom_condition || null;
    if (customRaw && typeof customRaw === 'object') {
      const spec = conditions?.normalizeCustomConditionSpec ? conditions.normalizeCustomConditionSpec(customRaw) : null;
      if (spec) {
        return {
          target,
          key: spec.key,
          duration: clampInt(acRaw.duration ?? spec.duration ?? 2, 1, 99, 2),
          ...saveFields,
          ...(timingRaw === 'turn_start' || timingRaw === 'turn_end' ? { repeatSaveTiming: timingRaw } : {}),
          customCondition: spec
        };
      }
    }
    const rawName = acRaw.key || acRaw.conditionKey || acRaw.condition || acRaw.name;
    const condKey = resolveCanonicalConditionKey(rawName);
    if (!condKey) return null;
    // Inline customCondition metrikleri doğrudan üst nesnede geldiyse destekle
    const hasCustomStats = (
      acRaw.acDelta !== undefined || acRaw.attackDelta !== undefined ||
      acRaw.saveDelta !== undefined || acRaw.speedMultiplier !== undefined ||
      acRaw.dotDice !== undefined || acRaw.grantsAdvantageOnAttack || acRaw.grantsAdvantageAgainst
    );
    const inlineSpec = hasCustomStats && conditions?.normalizeCustomConditionSpec
      ? conditions.normalizeCustomConditionSpec(acRaw)
      : null;
    return {
      target,
      key: inlineSpec ? inlineSpec.key : condKey,
      duration: clampInt(acRaw.duration ?? 1, 1, 99, 1),
      ...saveFields,
      ...(timingRaw === 'turn_start' || timingRaw === 'turn_end' ? { repeatSaveTiming: timingRaw } : {}),
      ...(inlineSpec ? { customCondition: inlineSpec } : {})
    };
  }

  /**
   * Eşya tetikleyicisi, aura ve özel yeteneklerin (skillEffects) ortak atomik efekt havuzu normalizer'ı.
   */
  function normalizeAtomicEffects(eRaw) {
    if (!eRaw || typeof eRaw !== 'object') return {};
    const out = {};

    // Bonus / tetiklenen hasar (legacy nesne veya düz alanlar)
    let bonusDamage = normalizeDiceOrFlatPayload(eRaw.bonusDamage || eRaw.bonus_damage, 'magic');
    if (!bonusDamage && (eRaw.bonusDamageDice || eRaw.bonusDamageFlat || eRaw.damageDice || eRaw.damageFlat)) {
      bonusDamage = normalizeDiceOrFlatPayload({
        dice: eRaw.bonusDamageDice ?? eRaw.damageDice ?? '',
        flat: eRaw.bonusDamageFlat ?? eRaw.damageFlat ?? 0,
        type: eRaw.damageType ?? eRaw.bonusDamageType ?? 'magic'
      }, 'magic');
    }
    if (bonusDamage) {
      out.bonusDamage = bonusDamage;
      if (bonusDamage.dice) out.bonusDamageDice = bonusDamage.dice;
      if (bonusDamage.flat) out.bonusDamageFlat = bonusDamage.flat;
      if (bonusDamage.type) out.damageType = bonusDamage.type;
    }

    // Misilleme / thorns
    let thornsDamage = normalizeDiceOrFlatPayload(eRaw.thornsDamage || eRaw.thorns_damage || eRaw.retaliateMeleeDamage, 'fire');
    if (thornsDamage) out.thornsDamage = thornsDamage;

    // Öz iyileştirme (heal / healSelfDice / healSelfFlat / healDice)
    let heal = normalizeDiceOrFlatPayload(eRaw.heal, null);
    if (!heal && (eRaw.healSelfDice || eRaw.healSelfFlat || eRaw.healDice || eRaw.healFlat)) {
      heal = normalizeDiceOrFlatPayload({
        dice: eRaw.healSelfDice ?? eRaw.healDice ?? '',
        flat: eRaw.healSelfFlat ?? eRaw.healFlat ?? 0
      }, null);
    }
    if (heal) {
      out.heal = heal;
      if (heal.dice) out.healSelfDice = heal.dice;
      if (heal.flat) out.healSelfFlat = heal.flat;
    }

    // Can çalma (%)
    const lsRaw = eRaw.lifestealPercent ?? eRaw.lifesteal_percent ?? eRaw.lifestealPct;
    const lifestealPercent = clampInt(lsRaw ?? 0, 0, 100, 0);
    if (lifestealPercent > 0) out.lifestealPercent = lifestealPercent;

    // Geçici HP (tempHp / tempHpSelfDice / tempHpSelfFlat)
    let tempHp = normalizeDiceOrFlatPayload(eRaw.tempHp || eRaw.temp_hp, null);
    if (!tempHp && (eRaw.tempHpSelfDice || eRaw.tempHpSelfFlat || eRaw.tempHpDice || eRaw.tempHpFlat)) {
      tempHp = normalizeDiceOrFlatPayload({
        dice: eRaw.tempHpSelfDice ?? eRaw.tempHpDice ?? '',
        flat: eRaw.tempHpSelfFlat ?? eRaw.tempHpFlat ?? 0
      }, null);
    }
    if (tempHp) {
      out.tempHp = tempHp;
      if (tempHp.dice) out.tempHpSelfDice = tempHp.dice;
      if (tempHp.flat) out.tempHpSelfFlat = tempHp.flat;
    }

    // Zorunlu itme / çekme
    const pushCells = clampInt(eRaw.pushCells ?? eRaw.push_cells ?? 0, 0, 20, 0);
    const pullCells = clampInt(eRaw.pullCells ?? eRaw.pull_cells ?? 0, 0, 20, 0);
    if (pushCells > 0) out.pushCells = pushCells;
    if (pullCells > 0) out.pullCells = pullCells;
    if (pushCells > 0 || pullCells > 0) {
      const saveFields = normalizeSaveFields(eRaw.forceMoveSave || eRaw);
      if (saveFields.saveAbility) {
        out.saveAbility = saveFields.saveAbility;
        out.saveStat = saveFields.saveStat;
        if (saveFields.saveDc !== undefined) out.saveDc = saveFields.saveDc;
      }
    }

    // Splash alan hasarı (splashDamage)
    const spRaw = eRaw.splashDamage || eRaw.splash_damage;
    if (spRaw && typeof spRaw === 'object') {
      const spDice = normStr(spRaw.damageDice || spRaw.dice || '', 32);
      const spFlat = clampInt(spRaw.damageFlat ?? spRaw.flat ?? 0, 0, 200, 0);
      if (spDice || spFlat > 0) {
        const spSave = normalizeSaveFields(spRaw);
        const radiusNum = Number(spRaw.radiusCells ?? spRaw.radius_cells ?? 1.5);
        out.splashDamage = {
          radiusCells: Number.isFinite(radiusNum) && radiusNum > 0 ? Math.min(12, radiusNum) : 1.5,
          ...(spDice ? { damageDice: spDice } : {}),
          ...(spFlat > 0 ? { damageFlat: spFlat } : {}),
          damageType: cleanDamageType(spRaw.damageType || spRaw.type || 'fire', 'fire'),
          targetFilter: spRaw.targetFilter === 'all' ? 'all' : 'enemies',
          ...spSave,
          ...(spRaw.halfOnSave !== undefined ? { halfOnSave: Boolean(spRaw.halfOnSave) } : {})
        };
      }
    }

    // Hedef konumunda yüzey oluşturma (spawnSurfaceAtTarget)
    const sfRaw = eRaw.spawnSurfaceAtTarget || eRaw.spawn_surface_at_target || eRaw.spawnSurface;
    if (sfRaw && typeof sfRaw === 'object') {
      const st = normStr(sfRaw.surfaceType || sfRaw.surface_type || sfRaw.type || '', 40).toLowerCase();
      if (st) {
        const radiusNum = Number(sfRaw.radiusCells ?? sfRaw.radius_cells ?? 1.5);
        out.spawnSurfaceAtTarget = {
          surfaceType: st,
          radiusCells: Number.isFinite(radiusNum) && radiusNum > 0 ? Math.min(12, radiusNum) : 1.5,
          durationRounds: clampInt(sfRaw.durationRounds ?? sfRaw.duration_rounds ?? sfRaw.duration ?? 2, 0, 99, 2),
          ...(sfRaw.saveDc !== undefined && sfRaw.saveDc !== null && sfRaw.saveDc !== '' ? { saveDc: clampInt(sfRaw.saveDc, 1, 40, 12) } : {})
        };
      }
    }

    // Durum uygulama (hedef / saldıran / kendi)
    const applyCondition = normalizeApplyConditionEntry(eRaw.applyCondition || eRaw.apply_condition, 'target');
    if (applyCondition) out.applyCondition = applyCondition;

    const applyConditionToSelf = normalizeApplyConditionEntry(eRaw.applyConditionToSelf || eRaw.apply_condition_to_self, 'self');
    if (applyConditionToSelf) {
      applyConditionToSelf.target = 'self';
      out.applyConditionToSelf = applyConditionToSelf;
    }

    // Öz durum temizleme (cleanseSelfConditions)
    const rawCleanse = Array.isArray(eRaw.cleanseSelfConditions || eRaw.cleanse_self_conditions)
      ? (eRaw.cleanseSelfConditions || eRaw.cleanse_self_conditions)
      : [];
    const cleanseList = [];
    rawCleanse.forEach(c => {
      const k = resolveCanonicalConditionKey(c);
      if (k && !cleanseList.includes(k)) cleanseList.push(k);
    });
    if (cleanseList.length > 0) out.cleanseSelfConditions = cleanseList;

    // Hareket / kaynak yenileme
    const grantMovement = clampInt(eRaw.restoreMovementFt ?? eRaw.restore_movement_ft ?? eRaw.grantMovement ?? eRaw.grant_movement ?? 0, 0, 120, 0);
    if (grantMovement > 0) {
      out.grantMovement = grantMovement;
      out.restoreMovementFt = grantMovement;
    }
    if (eRaw.restoreBonusAction || eRaw.restore_bonus_action) out.restoreBonusAction = true;
    if (eRaw.restoreAction || eRaw.restore_action) out.restoreAction = true;

    return out;
  }

  /**
   * 3D Çevre Aurası normalizer'ı (item_effects.auras[] & skillEffects.grantsAura).
   */
  function normalizeAuraConfig(rawAura, idx = 0) {
    if (!rawAura || typeof rawAura !== 'object') return null;
    const name = normStr(rawAura.name || rawAura.label || `Aura ${idx + 1}`, 80);
    const id = normStr(rawAura.id || `aura_${idx + 1}`, 64) || `aura_${idx + 1}`;
    const rawRadius = Number(rawAura.radiusCells ?? rawAura.radius_cells ?? 1.5);
    const radiusCells = Number.isFinite(rawRadius) && rawRadius > 0 ? Math.min(12, Math.max(0.5, rawRadius)) : 1.5;
    const tfRaw = normStr(rawAura.targetFilter || rawAura.target_filter || 'enemies', 20).toLowerCase();
    const targetFilter = AURA_TARGET_FILTERS.includes(tfRaw) ? tfRaw : 'enemies';
    const requiresLineOfSight = rawAura.requiresLineOfSight !== false && rawAura.requires_line_of_sight !== false;

    const rawTrigOn = Array.isArray(rawAura.triggerOn || rawAura.trigger_on)
      ? (rawAura.triggerOn || rawAura.trigger_on)
      : ['enter', 'turn_start'];
    const triggerOn = [];
    rawTrigOn.forEach(ev => {
      const clean = normStr(ev, 24).toLowerCase();
      if (AURA_TRIGGER_EVENTS.includes(clean) && !triggerOn.includes(clean)) triggerOn.push(clean);
    });
    if (triggerOn.length === 0) triggerOn.push('enter', 'turn_start');

    let passiveModifiers = null;
    const pmRaw = rawAura.passiveModifiers || rawAura.passive_modifiers;
    if (pmRaw && typeof pmRaw === 'object') {
      const acBonus = clampInt(pmRaw.acBonus ?? pmRaw.ac_bonus ?? 0, -20, 20, 0);
      const attackRollBonus = clampInt(pmRaw.attackRollBonus ?? pmRaw.attack_roll_bonus ?? 0, -20, 20, 0);
      const saveBonus = clampInt(pmRaw.saveBonus ?? pmRaw.save_bonus ?? 0, -20, 20, 0);
      const condImm = [];
      (Array.isArray(pmRaw.conditionImmunities || pmRaw.condition_immunities) ? (pmRaw.conditionImmunities || pmRaw.condition_immunities) : []).forEach(c => {
        const k = resolveCanonicalConditionKey(c);
        if (k && !condImm.includes(k)) condImm.push(k);
      });
      const difficultTerrainForEnemies = Boolean(pmRaw.difficultTerrainForEnemies ?? pmRaw.difficult_terrain_for_enemies);
      if (acBonus !== 0 || attackRollBonus !== 0 || saveBonus !== 0 || condImm.length > 0 || difficultTerrainForEnemies) {
        passiveModifiers = {
          ...(acBonus !== 0 ? { acBonus } : {}),
          ...(attackRollBonus !== 0 ? { attackRollBonus } : {}),
          ...(saveBonus !== 0 ? { saveBonus } : {}),
          ...(condImm.length > 0 ? { conditionImmunities: condImm } : {}),
          ...(difficultTerrainForEnemies ? { difficultTerrainForEnemies: true } : {})
        };
      }
    }

    let onTrigger = null;
    const otRaw = rawAura.onTrigger || rawAura.on_trigger;
    if (otRaw && typeof otRaw === 'object') {
      const saveFields = normalizeSaveFields(otRaw);
      const atomic = normalizeAtomicEffects(otRaw);
      if (Object.keys(atomic).length > 0 || saveFields.saveAbility) {
        onTrigger = {
          ...saveFields,
          halfDamageOnMiss: Boolean(otRaw.halfDamageOnMiss ?? otRaw.halfOnSave ?? otRaw.half_on_save),
          ...atomic
        };
      }
    }

    const rawColor = normStr(rawAura.visualColor || rawAura.visual_color || '#38bdf8', 24);
    const visualColor = /^#[0-9a-f]{3,8}$/i.test(rawColor) ? rawColor : '#38bdf8';

    return {
      id,
      name,
      radiusCells,
      targetFilter,
      requiresLineOfSight,
      triggerOn,
      ...(passiveModifiers ? { passiveModifiers } : {}),
      ...(onTrigger ? { onTrigger } : {}),
      visualColor,
      ...(rawAura.durationRounds != null ? { durationRounds: clampInt(rawAura.durationRounds, 1, 99, 10) } : {}),
      ...(rawAura.requiresConcentration != null ? { requiresConcentration: Boolean(rawAura.requiresConcentration) } : {})
    };
  }

  /**
   * attack_presets.dice_pools._meta.skillEffects normalizer'ı.
   */
  function normalizeSkillEffects(raw) {
    if (!raw || typeof raw !== 'object') return {};
    const out = {};

    const hpCost = clampInt(raw.hpCost ?? raw.hp_cost ?? 0, 0, 999, 0);
    if (hpCost > 0) out.hpCost = hpCost;

    const reqRaw = raw.requiresTargetCondition ?? raw.requires_target_condition;
    if (Array.isArray(reqRaw)) {
      const list = reqRaw.map(c => resolveCanonicalConditionKey(c) || normStr(c, 48).toLowerCase()).filter(Boolean);
      if (list.length > 0) out.requiresTargetCondition = list;
    } else if (typeof reqRaw === 'string' && reqRaw.trim()) {
      const k = resolveCanonicalConditionKey(reqRaw) || normStr(reqRaw, 48).toLowerCase();
      if (k) out.requiresTargetCondition = k;
    }

    const tpRaw = raw.teleportToTarget || raw.teleport_to_target;
    if (tpRaw && typeof tpRaw === 'object') {
      const mRaw = normStr(tpRaw.mode || 'after_hit', 24).toLowerCase();
      const mode = TELEPORT_MODES.includes(mRaw) ? mRaw : 'after_hit';
      const rangeNum = Number(tpRaw.rangeCells ?? tpRaw.range_cells ?? 6);
      out.teleportToTarget = {
        mode,
        rangeCells: Number.isFinite(rangeNum) && rangeNum > 0 ? Math.min(30, rangeNum) : 6
      };
    }

    const cbRaw = raw.chainBounce || raw.chain_bounce;
    if (cbRaw && typeof cbRaw === 'object') {
      const maxBounces = clampInt(cbRaw.maxBounces ?? cbRaw.max_bounces ?? 2, 1, 8, 2);
      const bounceRange = Number(cbRaw.bounceRangeCells ?? cbRaw.bounce_range_cells ?? 3);
      let mult = Number(cbRaw.damageMultiplierPerBounce ?? cbRaw.damage_multiplier_per_bounce);
      if (!Number.isFinite(mult) && cbRaw.damageDecayPercent != null) {
        const decay = Number(cbRaw.damageDecayPercent);
        if (Number.isFinite(decay)) mult = Math.max(0.1, 1 - decay / 100);
      }
      if (!Number.isFinite(mult)) mult = 0.75;
      out.chainBounce = {
        maxBounces,
        bounceRangeCells: Number.isFinite(bounceRange) && bounceRange > 0 ? Math.min(12, bounceRange) : 3,
        damageMultiplierPerBounce: Math.max(0.1, Math.min(1.5, mult)),
        ...(cbRaw.damageType ? { damageType: cleanDamageType(cbRaw.damageType, 'lightning') } : {})
      };
    }

    const gaRaw = raw.grantsAura || raw.grants_aura;
    if (gaRaw && typeof gaRaw === 'object') {
      const normAura = normalizeAuraConfig(gaRaw, 0);
      if (normAura) {
        normAura.durationRounds = clampInt(gaRaw.durationRounds ?? gaRaw.duration_rounds ?? normAura.durationRounds ?? 10, 1, 99, 10);
        normAura.requiresConcentration = Boolean(gaRaw.requiresConcentration ?? gaRaw.requires_concentration ?? normAura.requiresConcentration);
        out.grantsAura = normAura;
      }
    }

    const onHitEffects = normalizeAtomicEffects(raw.onHitEffects || raw.on_hit_effects);
    if (Object.keys(onHitEffects).length > 0) out.onHitEffects = onHitEffects;

    const selfEffects = normalizeAtomicEffects(raw.selfEffects || raw.self_effects);
    if (Object.keys(selfEffects).length > 0) out.selfEffects = selfEffects;

    const onFailSaveEffects = normalizeAtomicEffects(raw.onFailSaveEffects || raw.on_fail_save_effects);
    if (Object.keys(onFailSaveEffects).length > 0) out.onFailSaveEffects = onFailSaveEffects;

    const onKillEffects = normalizeAtomicEffects(raw.onKillEffects || raw.on_kill_effects);
    if (Object.keys(onKillEffects).length > 0) out.onKillEffects = onKillEffects;

    return out;
  }

  function clampInt(val, min, max, fallback = 0) {
    const n = parseInt(val, 10);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }

  function normStr(val, maxLen = 120) {
    if (val === null || val === undefined) return '';
    return String(val).trim().slice(0, maxLen);
  }

  function cleanDamageType(raw, fallback = 'magic') {
    const clean = normStr(raw, 40).toLowerCase();
    if (CANONICAL_DAMAGE_TYPES.includes(clean)) return clean;
    const aliasMap = {
      ates: 'fire', ateş: 'fire', alev: 'fire',
      buz: 'cold', soguk: 'cold', soğuk: 'cold',
      yildirim: 'lightning', yıldırım: 'lightning', elektrik: 'lightning',
      gokgurultusu: 'thunder', şok: 'thunder',
      zehir: 'poison', asit: 'acid',
      nekrotik: 'necrotic', isildayan: 'radiant', işıldayan: 'radiant', kutsal: 'radiant',
      kuvvet: 'force', psisik: 'psychic', psişik: 'psychic',
      kesici: 'slashing', delici: 'piercing', ezici: 'bludgeoning', buyu: 'magic', büyü: 'magic'
    };
    return aliasMap[clean] || fallback;
  }

  function resolveCanonicalConditionKey(raw) {
    if (!raw) return null;
    const { conditions } = getDeps();
    if (conditions && typeof conditions.resolveConditionKey === 'function') {
      const k = conditions.resolveConditionKey(raw);
      if (k) return k;
    }
    const rawKey = typeof raw === 'object' ? (raw.key || raw.conditionKey || raw.id || raw.name) : raw;
    const s = normStr(rawKey, 64).toLowerCase().replace(/[\s-]+/g, '_');
    return s || null;
  }

  function normalizeWhenClause(rawWhen) {
    if (!rawWhen) return { type: 'always' };
    if (typeof rawWhen === 'string') {
      const clean = rawWhen.trim().toLowerCase();
      if (ITEM_ATTACK_KINDS.includes(clean)) {
        return { type: 'always', attack_kind: clean };
      }
      return {
        type: ITEM_CONDITION_TYPES.includes(clean) ? clean : 'always'
      };
    }
    if (typeof rawWhen !== 'object') return { type: 'always' };

    let type = normStr(rawWhen.type || rawWhen.condition || rawWhen.when || '', 40).toLowerCase();
    if (!type) {
      if (rawWhen.is_concentrating) type = 'is_concentrating';
      else if (rawWhen.hp_below_pct !== undefined || rawWhen.threshold !== undefined) type = 'hp_below_pct';
      else if (rawWhen.hp_full) type = 'hp_full';
      else if (rawWhen.conditionKey || rawWhen.target_has_condition) type = 'target_has_condition';
      else type = 'always';
    }
    if (!ITEM_CONDITION_TYPES.includes(type)) type = 'always';

    const atkKindRaw = normStr(rawWhen.attack_kind ?? rawWhen.attackKind ?? '', 20).toLowerCase();
    const attack_kind = ITEM_ATTACK_KINDS.includes(atkKindRaw) ? atkKindRaw : null;

    const out = { type };
    if (type === 'hp_below_pct') {
      out.threshold = clampInt(rawWhen.threshold ?? rawWhen.hp_below_pct ?? 50, 1, 100, 50);
    }
    if (type === 'target_has_condition') {
      const ck = resolveCanonicalConditionKey(rawWhen.conditionKey || rawWhen.target_has_condition || 'bleeding');
      out.conditionKey = ck || 'bleeding';
    }
    if (attack_kind) {
      out.attack_kind = attack_kind;
    }
    return out;
  }

  function normalizeDiceOrFlatPayload(raw, defaultDamageType = null) {
    if (!raw || typeof raw !== 'object') return null;
    const dice = normStr(raw.dice || raw.damageDice || '', 32);
    const flatRaw = raw.flat ?? raw.bonus ?? null;
    const flat = (flatRaw !== null && flatRaw !== undefined && flatRaw !== '')
      ? clampInt(flatRaw, -50, 500, 0)
      : 0;
    if (!dice && flat === 0) return null;
    const res = {};
    if (dice) res.dice = dice;
    if (flat !== 0 || !dice) res.flat = flat;
    if (defaultDamageType !== null || raw.type || raw.damageType) {
      res.type = cleanDamageType(raw.type || raw.damageType || defaultDamageType || 'magic');
    }
    if (raw.meleeOnly !== undefined || raw.melee_only !== undefined) {
      res.meleeOnly = Boolean(raw.meleeOnly ?? raw.melee_only);
    }
    return res;
  }

  function normalizeItemEffects(raw) {
    const src = (raw && typeof raw === 'object') ? raw : {};

    const conditionImmunities = [];
    const rawImm = Array.isArray(src.conditionImmunities || src.condition_immunities)
      ? (src.conditionImmunities || src.condition_immunities)
      : [];
    rawImm.forEach(entry => {
      const k = resolveCanonicalConditionKey(entry);
      if (k && !conditionImmunities.includes(k)) conditionImmunities.push(k);
    });

    const passiveConditions = [];
    const rawPassive = Array.isArray(src.passiveConditions || src.passive_conditions)
      ? (src.passiveConditions || src.passive_conditions)
      : [];
    rawPassive.forEach(entry => {
      const k = resolveCanonicalConditionKey(entry);
      if (k && !passiveConditions.includes(k)) passiveConditions.push(k);
    });

    const conditionalModifiers = [];
    const rawConds = Array.isArray(src.conditionalModifiers || src.conditional_modifiers)
      ? (src.conditionalModifiers || src.conditional_modifiers)
      : [];
    rawConds.forEach((entry, idx) => {
      if (!entry || typeof entry !== 'object') return;
      const m = (entry.modifiers && typeof entry.modifiers === 'object') ? entry.modifiers : {};
      const acBonus = clampInt(m.acBonus ?? m.ac_bonus ?? 0, -20, 20, 0);
      const attackRollBonus = clampInt(m.attackRollBonus ?? m.attack_roll_bonus ?? 0, -20, 20, 0);
      const saveBonus = clampInt(m.saveBonus ?? m.save_bonus ?? 0, -20, 20, 0);
      const spellSaveDcBonus = clampInt(m.spellSaveDcBonus ?? m.spell_save_dc_bonus ?? 0, -10, 20, 0);
      const extraDamageDice = normStr(m.extraDamageDice ?? m.extra_damage_dice ?? '', 32);
      const extraDamageType = cleanDamageType(m.extraDamageType ?? m.extra_damage_type ?? 'magic');
      const flatDamageBonus = clampInt(m.flatDamageBonus ?? m.flat_damage_bonus ?? 0, -20, 200, 0);
      const flatDamageType = cleanDamageType(m.flatDamageType ?? m.flat_damage_type ?? extraDamageType);
      const grantAdvantage = Boolean(m.grantAdvantage ?? m.grant_advantage);
      const critThresholdReduction = clampInt(m.critThresholdReduction ?? m.crit_threshold_reduction ?? 0, 0, 5, 0);
      const jumpDistanceBonusFt = clampInt(m.jumpDistanceBonusFt ?? m.jump_distance_bonus_ft ?? 0, -30, 100, 0);
      const jumpMultiplier = clampInt(m.jumpMultiplier ?? m.jump_multiplier ?? 1, 1, 5, 1);

      conditionalModifiers.push({
        id: normStr(entry.id || `cond_${idx + 1}`, 64) || `cond_${idx + 1}`,
        label: normStr(entry.label || entry.name || 'Conditional Bonus', 80) || 'Conditional Bonus',
        when: normalizeWhenClause(entry.when),
        modifiers: {
          acBonus,
          attackRollBonus,
          saveBonus,
          spellSaveDcBonus,
          ...(extraDamageDice ? { extraDamageDice, extraDamageType } : {}),
          ...(flatDamageBonus !== 0 ? { flatDamageBonus, flatDamageType } : {}),
          grantAdvantage,
          critThresholdReduction,
          ...(jumpDistanceBonusFt !== 0 ? { jumpDistanceBonusFt } : {}),
          ...(jumpMultiplier > 1 ? { jumpMultiplier } : {})
        }
      });
    });

    const triggeredEffects = [];
    const rawTrigs = Array.isArray(src.triggeredEffects || src.triggered_effects)
      ? (src.triggeredEffects || src.triggered_effects)
      : [];
    rawTrigs.forEach((entry, idx) => {
      if (!entry || typeof entry !== 'object') return;
      const trigRaw = normalizeTriggerName(entry.trigger || '');
      const trigger = ITEM_EFFECT_TRIGGERS.includes(trigRaw) ? trigRaw : 'on_hit';
      const eRaw = (entry.effects && typeof entry.effects === 'object') ? entry.effects : {};
      const normalizedEffects = normalizeAtomicEffects(eRaw);

      let filter = null;
      const fRaw = entry.filter || entry.filters;
      if (fRaw && typeof fRaw === 'object') {
        const atkCatRaw = normStr(fRaw.attackCategory || fRaw.attack_category || '', 20).toLowerCase();
        const attackCategory = ITEM_ATTACK_KINDS.includes(atkCatRaw) ? atkCatRaw : null;
        const dmgTypeRaw = normStr(fRaw.damageType || fRaw.damage_type || '', 30);
        const damageType = dmgTypeRaw ? cleanDamageType(dmgTypeRaw, '') : null;
        const thPctRaw = fRaw.targetHpBelowPercent ?? fRaw.target_hp_below_percent;
        const targetHpBelowPercent = thPctRaw !== undefined && thPctRaw !== null && thPctRaw !== ''
          ? clampInt(thPctRaw, 1, 100, 50)
          : null;
        if (attackCategory || damageType || targetHpBelowPercent !== null) {
          filter = {
            ...(attackCategory ? { attackCategory } : {}),
            ...(damageType ? { damageType } : {}),
            ...(targetHpBelowPercent !== null ? { targetHpBelowPercent } : {})
          };
        }
      }

      const rawMaxPerTurn = entry.maxPerTurn ?? entry.max_per_turn;
      const oncePerTurn = Boolean(entry.oncePerTurn ?? entry.once_per_turn);
      const maxPerTurn = rawMaxPerTurn !== undefined && rawMaxPerTurn !== null && rawMaxPerTurn !== ''
        ? clampInt(rawMaxPerTurn, 0, 99, 0)
        : (oncePerTurn ? 1 : 0);

      let maxPerRest = null;
      const mprRaw = entry.maxPerRest || entry.max_per_rest;
      if (mprRaw && typeof mprRaw === 'object') {
        const restRaw = normStr(mprRaw.rest || mprRaw.restType || 'short_rest', 20).toLowerCase();
        const rest = restRaw === 'long_rest' ? 'long_rest' : 'short_rest';
        const count = clampInt(mprRaw.count ?? 1, 1, 99, 1);
        maxPerRest = { count, rest };
      }

      triggeredEffects.push({
        id: normStr(entry.id || `trig_${idx + 1}`, 64) || `trig_${idx + 1}`,
        label: normStr(entry.label || entry.name || TRIGGER_LABELS_TR[trigger] || 'Item Effect', 80),
        trigger,
        ...(entry.when ? { when: normalizeWhenClause(entry.when) } : {}),
        ...(filter ? { filter } : {}),
        allowWhileDowned: Boolean(entry.allowWhileDowned ?? entry.allow_while_downed),
        oncePerTurn: oncePerTurn || maxPerTurn === 1,
        ...(maxPerTurn > 0 ? { maxPerTurn } : {}),
        ...(maxPerRest ? { maxPerRest } : {}),
        effects: normalizedEffects
      });
    });

    const auras = [];
    const rawAuras = Array.isArray(src.auras) ? src.auras : [];
    rawAuras.forEach((rawAura, idx) => {
      const normalized = normalizeAuraConfig(rawAura, idx);
      if (normalized) auras.push(normalized);
    });

    const grantedAbilities = [];
    const rawAbs = Array.isArray(src.grantedAbilities || src.granted_abilities)
      ? (src.grantedAbilities || src.granted_abilities)
      : [];
    rawAbs.forEach((ab, idx) => {
      if (!ab || typeof ab !== 'object') return;
      const restRaw = normStr(ab.restType || ab.rest_type || 'short_rest', 20).toLowerCase();
      const restType = ITEM_ABILITY_REST_TYPES.includes(restRaw) ? restRaw : 'short_rest';
      const { actionEconomy } = getDeps();
      const rawCost = ab.actionCost ?? ab.action_cost ?? null;
      const actionCost = rawCost
        ? (actionEconomy?.normalizeActionCost ? actionEconomy.normalizeActionCost(rawCost) : normStr(rawCost, 20).toLowerCase())
        : null;

      const inlinePreset = (ab.inlinePreset && typeof ab.inlinePreset === 'object')
        ? JSON.parse(JSON.stringify(ab.inlinePreset))
        : (ab.inline_preset && typeof ab.inline_preset === 'object' ? JSON.parse(JSON.stringify(ab.inline_preset)) : null);

      const presetName = normStr(ab.presetName || ab.preset_name || '', 100) || null;
      const name = normStr(ab.name || inlinePreset?.name || presetName || `Item Ability ${idx + 1}`, 100);
      if (!presetName && !inlinePreset) return;

      grantedAbilities.push({
        id: normStr(ab.id || `ab_${idx + 1}`, 64) || `ab_${idx + 1}`,
        name,
        icon: normStr(ab.icon || ab.iconEmoji || '✨', 16) || '✨',
        ...(ab.iconUrl ? { iconUrl: normStr(ab.iconUrl, 300) } : {}),
        description: normStr(ab.description || inlinePreset?.description || '', 500),
        ...(presetName ? { presetName } : {}),
        ...(inlinePreset ? { inlinePreset } : {}),
        maxCharges: clampInt(ab.maxCharges ?? ab.max_charges ?? ab.charges ?? 1, 1, 99, 1),
        restType,
        ...(actionCost ? { actionCost } : {})
      });
    });

    return {
      conditionImmunities,
      passiveConditions,
      conditionalModifiers,
      triggeredEffects,
      auras,
      grantedAbilities
    };
  }

  function hasAnyItemEffects(raw) {
    const n = normalizeItemEffects(raw);
    return (
      n.conditionImmunities.length > 0 ||
      n.passiveConditions.length > 0 ||
      n.conditionalModifiers.length > 0 ||
      n.triggeredEffects.length > 0 ||
      n.auras.length > 0 ||
      n.grantedAbilities.length > 0
    );
  }

  function normalizeItemAbilityUses(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    const out = {};
    Object.entries(raw).forEach(([k, v]) => {
      const cleanKey = normStr(k, 160);
      if (!cleanKey) return;
      const num = parseInt(v, 10);
      out[cleanKey] = Number.isFinite(num) ? Math.max(0, Math.min(999, num)) : 0;
    });
    return out;
  }

  function makeItemAbilityKey(item, ability) {
    const iKey = normStr(item?.slug || item?.dbId || item?.id || 'item', 80);
    const aKey = normStr(ability?.id || ability?.presetName || ability?.name || 'ability', 64);
    return `item_ab:${iKey}:${aKey}`;
  }

  function computeItemAbilityChargeState(item, ability, usesMap = null) {
    const maxCharges = clampInt(ability?.maxCharges ?? ability?.max_charges ?? ability?.charges ?? 1, 1, 99, 1);
    const abilityKey = makeItemAbilityKey(item, ability);
    const normUses = usesMap ? normalizeItemAbilityUses(usesMap) : {};
    const rawUsed = normUses[abilityKey];
    const usedCharges = Number.isFinite(rawUsed) ? Math.max(0, rawUsed) : 0;
    const remainingCharges = Math.max(0, Math.min(maxCharges, maxCharges - usedCharges));
    return { abilityKey, maxCharges, usedCharges, remainingCharges };
  }

  function collectEquippedItems(entity = {}, itemsCatalog = []) {
    const src = (entity && typeof entity === 'object') ? entity : {};
    const inv = Array.isArray(src.inventory) ? src.inventory : [];
    const eq = (src.equipment && typeof src.equipment === 'object') ? src.equipment : {};
    const catList = Array.isArray(itemsCatalog) ? itemsCatalog : [];

    const findInCatalog = (ref) => {
      if (!ref) return null;
      const t = String(ref).trim();
      return catList.find(it => it && (it.id === t || it.dbId === t || it.slug === t)) || null;
    };

    const collected = [];
    const seenInvOrItem = new Set();

    EQUIPMENT_SLOTS.forEach(slot => {
      const rawRef = eq[slot];
      if (!rawRef) return;
      const refStr = typeof rawRef === 'object'
        ? String(rawRef.invId || rawRef.id || rawRef.itemId || '').trim()
        : String(rawRef).trim();
      if (!refStr) return;

      const invMatch = inv.find(e => e && (e.invId === refStr || e.id === refStr));
      let itemObj = null;
      if (invMatch) {
        const snap = (invMatch.item && typeof invMatch.item === 'object') ? invMatch.item : null;
        const cat = findInCatalog(invMatch.itemId || invMatch.item_id || snap?.id || snap?.slug);
        if (snap || cat) {
          const snapHasEff = snap?.item_effects && hasAnyItemEffects(snap.item_effects);
          const mergedEffects = normalizeItemEffects(snapHasEff ? snap.item_effects : (cat?.item_effects || snap?.item_effects || {}));
          itemObj = {
            ...(cat || {}),
            ...(snap || {}),
            id: snap?.id || cat?.id || invMatch.itemId,
            dbId: snap?.dbId || cat?.dbId || snap?.id || cat?.id,
            slug: snap?.slug || cat?.slug || null,
            item_effects: mergedEffects,
            equippedSlot: slot,
            invId: invMatch.invId
          };
        }
      } else {
        const cat = findInCatalog(refStr);
        if (cat) {
          itemObj = {
            ...cat,
            item_effects: normalizeItemEffects(cat.item_effects),
            equippedSlot: slot
          };
        }
      }

      if (itemObj) {
        const uniq = itemObj.invId || `${slot}:${itemObj.id}`;
        if (!seenInvOrItem.has(uniq)) {
          seenInvOrItem.add(uniq);
          collected.push(itemObj);
        }
      }
    });

    return collected;
  }

  function getItemConditionImmunities(entity = {}, itemsCatalog = []) {
    const equipped = collectEquippedItems(entity, itemsCatalog);
    const out = [];
    equipped.forEach(item => {
      const imms = item.item_effects?.conditionImmunities || [];
      imms.forEach(condKey => {
        const canonical = resolveCanonicalConditionKey(condKey);
        if (canonical) {
          out.push({
            key: canonical,
            itemId: item.dbId || item.id,
            itemName: item.name || 'Item'
          });
        }
      });
    });
    return out;
  }

  function checkItemConditionImmunity(entity = {}, conditionKeyOrEffect, itemsCatalog = []) {
    const { conditions } = getDeps();
    let targetKey = resolveCanonicalConditionKey(conditionKeyOrEffect);

    // Efekt objesi içinde boolean bayraklar varsa (örn. { effects: { frightened: true } })
    const candidateKeys = new Set();
    if (targetKey) candidateKeys.add(targetKey);
    if (conditionKeyOrEffect && typeof conditionKeyOrEffect === 'object') {
      const effFlags = conditionKeyOrEffect.effects;
      if (effFlags && typeof effFlags === 'object') {
        if (effFlags.paralyzed) candidateKeys.add('paralyzed');
        if (effFlags.blind) candidateKeys.add('blinded');
        if (effFlags.immobilized) candidateKeys.add('restrained');
        if (effFlags.noActions && /stun|sersem/i.test(conditionKeyOrEffect.name || '')) candidateKeys.add('stunned');
        if (effFlags.prone) candidateKeys.add('prone');
      }
      const fromName = resolveCanonicalConditionKey(conditionKeyOrEffect.label || conditionKeyOrEffect.name);
      if (fromName && (!conditions || conditions.CONDITIONS_REGISTRY?.[fromName])) {
        candidateKeys.add(fromName);
      }
    }

    const immunities = getItemConditionImmunities(entity, itemsCatalog);
    for (const imm of immunities) {
      if (candidateKeys.has(imm.key)) {
        return { immune: true, key: imm.key, itemId: imm.itemId, itemName: imm.itemName };
      }
    }
    return { immune: false, key: targetKey || null, itemId: null, itemName: null };
  }

  function buildItemPassiveConditionInstance(item, condKey) {
    const { conditions } = getDeps();
    const itemIdStr = String(item.dbId || item.id || item.slug || 'item');
    const sourceTag = `item:${itemIdStr}`;
    const effId = `item_passive_${itemIdStr}_${condKey}`;
    if (conditions && typeof conditions.createConditionInstance === 'function') {
      const base = conditions.createConditionInstance({
        id: effId,
        key: condKey,
        duration: null,
        permanent: true,
        source: sourceTag,
        sourceItemId: itemIdStr,
        sourceItemName: item.name || 'Item',
        allowDuplicate: true
      });
      return {
        ...base,
        id: effId,
        duration: null,
        permanent: true,
        source: sourceTag,
        sourceItemId: itemIdStr,
        sourceItemName: item.name || 'Item',
        allowDuplicate: true
      };
    }
    return {
      id: effId,
      key: condKey,
      name: condKey,
      label: condKey,
      icon: '✨',
      duration: null,
      permanent: true,
      source: sourceTag,
      sourceItemId: itemIdStr,
      sourceItemName: item.name || 'Item',
      allowDuplicate: true,
      effects: {}
    };
  }

  function computeSyncedPassiveConditions(entity = {}, currentActiveEffects = [], itemsCatalog = []) {
    const equipped = collectEquippedItems(entity, itemsCatalog);
    const desiredList = [];
    const desiredIds = new Set();

    equipped.forEach(item => {
      const pKeys = item.item_effects?.passiveConditions || [];
      pKeys.forEach(rawKey => {
        const canonical = resolveCanonicalConditionKey(rawKey);
        if (!canonical) return;
        const inst = buildItemPassiveConditionInstance(item, canonical);
        if (inst && !desiredIds.has(inst.id)) {
          desiredIds.add(inst.id);
          desiredList.push(inst);
        }
      });
    });

    const cur = Array.isArray(currentActiveEffects) ? currentActiveEffects : [];
    const nonItemEffects = [];
    const existingItemEffects = [];
    cur.forEach(eff => {
      if (!eff || typeof eff !== 'object') return;
      if (typeof eff.source === 'string' && eff.source.startsWith('item:')) {
        existingItemEffects.push(eff);
      } else {
        nonItemEffects.push(eff);
      }
    });

    const existingIds = new Set(existingItemEffects.map(e => e.id));
    const added = desiredList.filter(d => !existingIds.has(d.id));
    const removed = existingItemEffects.filter(e => !desiredIds.has(e.id));
    const changed = added.length > 0 || removed.length > 0;

    return {
      nextActiveEffects: [...nonItemEffects, ...desiredList],
      added,
      removed,
      changed
    };
  }

  function extractEntityHpSnapshot(entity = {}) {
    const curHp = parseInt(entity.current_hp ?? entity.hp_current ?? entity.hp ?? entity.hpCurrent, 10);
    const maxHp = parseInt(entity.max_hp ?? entity.hp_max ?? entity.maxHp ?? entity.hpMax, 10);
    return {
      curHp: Number.isFinite(curHp) ? curHp : null,
      maxHp: Number.isFinite(maxHp) ? maxHp : null
    };
  }

  function matchesAttackKind(expectedKind, context = {}) {
    if (!expectedKind) return true;
    if (context.isStaticEval) return false;
    const kind = String(expectedKind).toLowerCase();
    const atkType = String(context.attackType || '').toLowerCase();
    const isSpell = context.isSpell !== undefined ? Boolean(context.isSpell) : (atkType === 'spell');
    const isWeapon = context.isWeapon !== undefined ? Boolean(context.isWeapon) : (atkType === 'physical' || !isSpell);
    const isMelee = context.isMelee !== undefined ? Boolean(context.isMelee) : null;
    const isRanged = context.isRanged !== undefined ? Boolean(context.isRanged) : (isMelee === null ? null : !isMelee);

    if (kind === 'weapon') return Boolean(isWeapon);
    if (kind === 'spell') return Boolean(isSpell);
    if (kind === 'melee') return isMelee === null ? Boolean(context.attackKinds?.includes('melee')) : Boolean(isMelee);
    if (kind === 'ranged') return isRanged === null ? Boolean(context.attackKinds?.includes('ranged')) : Boolean(isRanged);
    return true;
  }

  function entityHasCondition(effectsList = [], targetConditionKey) {
    if (!targetConditionKey || !Array.isArray(effectsList) || effectsList.length === 0) return false;
    const target = resolveCanonicalConditionKey(targetConditionKey);
    if (!target) return false;
    return effectsList.some(eff => {
      if (!eff) return false;
      if (typeof eff === 'string') return resolveCanonicalConditionKey(eff) === target;
      const effKey = resolveCanonicalConditionKey(eff.key || eff.id || eff.name);
      if (effKey === target) return true;
      if (eff.effects && typeof eff.effects === 'object') {
        if (target === 'paralyzed' && eff.effects.paralyzed) return true;
        if (target === 'blinded' && eff.effects.blind) return true;
        if (target === 'restrained' && eff.effects.immobilized) return true;
      }
      return false;
    });
  }

  function matchesWhenCondition(entity = {}, rawWhen = null, context = {}) {
    const when = normalizeWhenClause(rawWhen);
    if (when.attack_kind && !matchesAttackKind(when.attack_kind, context)) {
      return false;
    }

    switch (when.type) {
      case 'always':
        return true;
      case 'is_concentrating': {
        const conc = context.concentration !== undefined ? context.concentration : entity.concentration;
        return Boolean(conc && (conc.spellName || conc.spellId || conc.id || conc === true));
      }
      case 'hp_below_pct': {
        const { curHp, maxHp } = extractEntityHpSnapshot(entity);
        if (curHp === null || maxHp === null || maxHp <= 0) return false;
        const pct = (curHp / maxHp) * 100;
        return pct < (when.threshold ?? 50);
      }
      case 'hp_full': {
        const { curHp, maxHp } = extractEntityHpSnapshot(entity);
        if (curHp === null || maxHp === null || maxHp <= 0) return false;
        return curHp >= maxHp;
      }
      case 'target_has_condition': {
        if (context.isStaticEval) return false;
        const targetEffects = context.targetEffects || context.targetConditions || [];
        return entityHasCondition(targetEffects, when.conditionKey);
      }
      default:
        return false;
    }
  }

  function formatModifierDescription(entry) {
    const m = entry.modifiers || {};
    const bits = [];
    if (m.acBonus) bits.push(`${m.acBonus > 0 ? '+' : ''}${m.acBonus} AC`);
    if (m.attackRollBonus) bits.push(`${m.attackRollBonus > 0 ? '+' : ''}${m.attackRollBonus} Attack`);
    if (m.saveBonus) bits.push(`${m.saveBonus > 0 ? '+' : ''}${m.saveBonus} Save`);
    if (m.spellSaveDcBonus) bits.push(`${m.spellSaveDcBonus > 0 ? '+' : ''}${m.spellSaveDcBonus} Spell DC`);
    if (m.extraDamageDice) bits.push(`+${m.extraDamageDice} ${DAMAGE_LABELS_TR[m.extraDamageType] || m.extraDamageType || ''}`.trim());
    if (m.flatDamageBonus) bits.push(`+${m.flatDamageBonus} ${DAMAGE_LABELS_TR[m.flatDamageType] || m.flatDamageType || ''}`.trim());
    if (m.grantAdvantage) bits.push('Avantaj');
    if (m.critThresholdReduction) bits.push(`Kritik ${20 - m.critThresholdReduction}–20`);
    if (m.jumpDistanceBonusFt) bits.push(`${m.jumpDistanceBonusFt > 0 ? '+' : ''}${m.jumpDistanceBonusFt} ft Jump`);
    if (m.jumpMultiplier > 1) bits.push(`${m.jumpMultiplier}x Jump`);
    return bits.join(', ');
  }

  function formatWhenLabelTr(rawWhen) {
    const w = normalizeWhenClause(rawWhen);
    const kindPrefix = w.attack_kind
      ? ({ melee: 'Melee ', ranged: 'Ranged ', weapon: 'Weapon ', spell: 'Spell ' }[w.attack_kind] || '')
      : '';
    switch (w.type) {
      case 'is_concentrating': return `${kindPrefix}While Concentrating`.trim();
      case 'hp_below_pct': return `${kindPrefix}Can <%${w.threshold ?? 50} iken`.trim();
      case 'hp_full': return `${kindPrefix}Can Tamken`.trim();
      case 'target_has_condition': return `${kindPrefix}Vs [${w.conditionKey}] Target`.trim();
      default: return kindPrefix ? `${kindPrefix.trim()} Attack` : 'Always';
    }
  }

  function evaluateConditionalItemModifiers(entity = {}, context = {}, itemsCatalog = []) {
    const equipped = collectEquippedItems(entity, itemsCatalog);
    const result = {
      acBonus: 0,
      acParts: [],
      attackRollBonus: 0,
      saveBonus: 0,
      spellSaveDcBonus: 0,
      extraDamageParts: [],
      grantAdvantage: false,
      critThresholdReduction: 0,
      jumpDistanceBonusFt: 0,
      jumpMultiplier: 1,
      activeSources: [],
      allEvaluated: []
    };

    equipped.forEach(item => {
      const mods = item.item_effects?.conditionalModifiers || [];
      mods.forEach(entry => {
        const active = matchesWhenCondition(entity, entry.when, context);
        const modDesc = formatModifierDescription(entry);
        const whenDesc = formatWhenLabelTr(entry.when);
        result.allEvaluated.push({
          itemId: item.dbId || item.id,
          itemName: item.name || 'Item',
          label: entry.label || 'Conditional Bonus',
          active,
          whenLabel: whenDesc,
          summary: modDesc
        });

        if (!active) return;

        const m = entry.modifiers || {};
        if (m.acBonus) {
          result.acBonus += m.acBonus;
          result.acParts.push({ itemName: item.name || 'Item', label: entry.label, amount: m.acBonus });
        }
        if (m.attackRollBonus) result.attackRollBonus += m.attackRollBonus;
        if (m.saveBonus) result.saveBonus += m.saveBonus;
        if (m.spellSaveDcBonus) result.spellSaveDcBonus += m.spellSaveDcBonus;
        if (m.extraDamageDice) {
          result.extraDamageParts.push({
            itemId: item.dbId || item.id,
            itemName: item.name || 'Item',
            label: entry.label || item.name || 'Item',
            dice: m.extraDamageDice,
            flat: 0,
            type: m.extraDamageType || 'magic'
          });
        }
        if (m.flatDamageBonus) {
          result.extraDamageParts.push({
            itemId: item.dbId || item.id,
            itemName: item.name || 'Item',
            label: entry.label || item.name || 'Item',
            dice: '',
            flat: m.flatDamageBonus,
            type: m.flatDamageType || 'magic'
          });
        }
        if (m.grantAdvantage) result.grantAdvantage = true;
        if (m.critThresholdReduction) {
          result.critThresholdReduction = Math.min(5, result.critThresholdReduction + m.critThresholdReduction);
        }
        if (m.jumpDistanceBonusFt) result.jumpDistanceBonusFt += Number(m.jumpDistanceBonusFt) || 0;
        if (m.jumpMultiplier > 1) result.jumpMultiplier = Math.max(result.jumpMultiplier, Number(m.jumpMultiplier) || 1);
        result.activeSources.push({
          itemId: item.dbId || item.id,
          itemName: item.name || 'Item',
          label: entry.label || item.name || 'Conditional Bonus',
          summary: `${whenDesc}: ${modDesc}`
        });
      });
    });

    return result;
  }

  function makeItemTriggerRestKey(item, entry) {
    const iKey = normStr(item?.slug || item?.dbId || item?.id || 'item', 80);
    const tKey = normStr(entry?.id || entry?.trigger || 'trig', 64);
    return `item_trig:${iKey}:${tKey}`;
  }

  function matchesTriggerFilter(filter, context = {}) {
    if (!filter || typeof filter !== 'object') return true;
    if (filter.attackCategory) {
      const cat = normStr(context.attackCategory || context.attackKind || '', 20).toLowerCase();
      const isMelee = context.isMelee === true || cat === 'melee';
      const isRanged = context.isMelee === false || cat === 'ranged';
      const isSpell = context.isSpell === true || cat === 'spell';
      const isWeapon = context.isWeapon === true || cat === 'weapon' || (!isSpell && (isMelee || isRanged));
      if (filter.attackCategory === 'melee' && !isMelee) return false;
      if (filter.attackCategory === 'ranged' && !isRanged) return false;
      if (filter.attackCategory === 'spell' && !isSpell) return false;
      if (filter.attackCategory === 'weapon' && !isWeapon) return false;
    }
    if (filter.damageType) {
      const ctxDmg = cleanDamageType(context.damageType || '', '');
      if (ctxDmg && ctxDmg !== filter.damageType) return false;
      if (!ctxDmg && Array.isArray(context.damageTypes) && !context.damageTypes.map(t => cleanDamageType(t, '')).includes(filter.damageType)) {
        return false;
      }
      if (!ctxDmg && !context.damageTypes) return false;
    }
    if (filter.targetHpBelowPercent != null) {
      const tMax = Number(context.targetMaxHp ?? context.target?.max_hp ?? context.target?.maxHp ?? 0);
      const tHp = Number(context.targetHpAfter ?? context.targetHpBefore ?? context.target?.current_hp ?? context.target?.hp ?? 0);
      if (tMax <= 0) return false;
      const pct = (tHp / tMax) * 100;
      if (pct > filter.targetHpBelowPercent) return false;
    }
    return true;
  }

  function evaluateTriggeredItemEffects({ entity = {}, trigger, context = {}, itemsCatalog = [], oncePerTurnUsed = null, restUsesMap = null } = {}) {
    const normTrigger = normalizeTriggerName(trigger);
    if (!ITEM_EFFECT_TRIGGERS.includes(normTrigger)) {
      return { triggered: [], consumedOnceKeys: [], consumedRestKeys: [] };
    }

    // Sonsuz döngü & spam koruması: triggerDepth >= 1 veya zincirlenmiş iç olaylar yeniden tetiklenemez
    const triggerDepth = Number(context.triggerDepth || 0);
    if (triggerDepth >= 1) {
      return { triggered: [], consumedOnceKeys: [], consumedRestKeys: [] };
    }
    if (context.isTriggeredEffect === true && (normTrigger === 'on_damaged' || normTrigger === 'on_heal')) {
      return { triggered: [], consumedOnceKeys: [], consumedRestKeys: [] };
    }

    const turnCountMap = new Map();
    if (oncePerTurnUsed instanceof Map) {
      oncePerTurnUsed.forEach((v, k) => turnCountMap.set(String(k), Number(v) || 0));
    } else if (oncePerTurnUsed instanceof Set) {
      oncePerTurnUsed.forEach(k => turnCountMap.set(String(k), 1));
    } else if (Array.isArray(oncePerTurnUsed)) {
      oncePerTurnUsed.forEach(k => {
        const ks = String(k);
        turnCountMap.set(ks, (turnCountMap.get(ks) || 0) + 1);
      });
    } else if (oncePerTurnUsed && typeof oncePerTurnUsed === 'object') {
      Object.entries(oncePerTurnUsed).forEach(([k, v]) => turnCountMap.set(String(k), Number(v) || 0));
    }
    const restUses = normalizeItemAbilityUses(restUsesMap ?? entity.item_ability_uses ?? entity.itemAbilityUses);

    const dsStatus = entity.deathSaves?.status || entity.death_saves?.status || null;
    const isDead = Boolean(context.isDead || entity.isDead || dsStatus === 'dead');
    const isDowned = Boolean(context.isDowned || dsStatus === 'downed');

    const equipped = collectEquippedItems(entity, itemsCatalog);
    const triggered = [];
    const consumedOnceKeys = [];
    const consumedRestKeys = [];

    equipped.forEach(item => {
      const trigs = item.item_effects?.triggeredEffects || [];
      const itemIdStr = String(item.dbId || item.id || item.slug || 'item');

      trigs.forEach(entry => {
        if (entry.trigger !== normTrigger) return;
        if (normTrigger === 'turn_start' || normTrigger === 'turn_end') {
          if (isDead) return;
          if (isDowned && !entry.allowWhileDowned) return;
        }

        if (normTrigger === 'on_damaged' && entry.effects?.thornsDamage?.meleeOnly && context.isMelee === false) {
          return;
        }

        if (entry.filter && !matchesTriggerFilter(entry.filter, context)) {
          return;
        }

        if (entry.when && !matchesWhenCondition(entity, entry.when, context)) {
          return;
        }

        const onceKey = `${itemIdStr}:${entry.id}`;
        const maxPerTurn = entry.maxPerTurn > 0 ? entry.maxPerTurn : (entry.oncePerTurn ? 1 : 0);
        if (maxPerTurn > 0 && (turnCountMap.get(onceKey) || 0) >= maxPerTurn) {
          return;
        }

        let restKey = null;
        if (entry.maxPerRest && entry.maxPerRest.count > 0) {
          restKey = makeItemTriggerRestKey(item, entry);
          const usedRest = restUses[restKey] || 0;
          if (usedRest >= entry.maxPerRest.count) {
            return;
          }
          restUses[restKey] = usedRest + 1;
          consumedRestKeys.push(restKey);
        }

        if (maxPerTurn > 0) {
          turnCountMap.set(onceKey, (turnCountMap.get(onceKey) || 0) + 1);
          consumedOnceKeys.push(onceKey);
          if (oncePerTurnUsed instanceof Set) {
            oncePerTurnUsed.add(onceKey);
          } else if (oncePerTurnUsed instanceof Map) {
            oncePerTurnUsed.set(onceKey, (oncePerTurnUsed.get(onceKey) || 0) + 1);
          } else if (Array.isArray(oncePerTurnUsed)) {
            oncePerTurnUsed.push(onceKey);
          } else if (oncePerTurnUsed && typeof oncePerTurnUsed === 'object') {
            oncePerTurnUsed[onceKey] = (Number(oncePerTurnUsed[onceKey]) || 0) + 1;
          }
        }

        triggered.push({
          onceKey,
          restKey,
          itemId: itemIdStr,
          itemName: item.name || 'Item',
          label: entry.label || item.name || 'Item Effect',
          trigger: normTrigger,
          oncePerTurn: Boolean(entry.oncePerTurn),
          maxPerTurn,
          effects: entry.effects || {}
        });
      });
    });

    return { triggered, consumedOnceKeys, consumedRestKeys };
  }

  /**
   * Bir varlığın (kuşandığı eşyalar + aktif skill/büyü kaynaklı) tüm aktif auralarını toplar.
   */
  function collectEntityActiveAuras(entity = {}, itemsCatalog = []) {
    const results = [];
    const ownerId = entity?.id || entity?.tokenId || entity?.dbId || null;
    const equipped = collectEquippedItems(entity, itemsCatalog);
    equipped.forEach(item => {
      const itemAuras = item.item_effects?.auras || [];
      itemAuras.forEach((aura, idx) => {
        results.push({
          ...aura,
          auraKey: `item:${String(item.dbId || item.id || item.slug || 'item')}:${aura.id || idx}`,
          sourceType: 'item',
          sourceItemId: item.dbId || item.id || item.slug || null,
          sourceItemName: item.name || 'Item',
          isPlayerVisible: item.is_player_visible !== false,
          ownerId
        });
      });
    });

    const grantedList = Array.isArray(entity.grantedAuras) ? entity.grantedAuras : [];
    grantedList.forEach((ga, idx) => {
      const norm = normalizeAuraConfig(ga, idx);
      if (!norm) return;
      results.push({
        ...norm,
        auraKey: ga.auraKey || `skill:${String(ownerId || 'caster')}:${norm.id || idx}`,
        sourceType: ga.sourceType || 'skill',
        sourceSpellName: ga.sourceSpellName || norm.name,
        linkedConcentrationId: ga.linkedConcentrationId || null,
        expiresRound: ga.expiresRound ?? null,
        remainingRounds: ga.remainingRounds ?? norm.durationRounds ?? null,
        isPlayerVisible: ga.isPlayerVisible !== false,
        ownerId
      });
    });
    return results;
  }

  /**
   * Anti-Spoiler: Oyuncu görünümünde gizli boss eşyasının adını/kimliğini gizler,
   * yalnızca görsel halka rengini, yarıçapını ve nötr etiketi bırakır.
   */
  function sanitizeAurasForPlayerView(auras = []) {
    const list = Array.isArray(auras) ? auras : [];
    return list.map(a => {
      if (!a || typeof a !== 'object') return null;
      const visible = a.isPlayerVisible !== false;
      return {
        auraKey: visible ? a.auraKey : 'hidden_aura',
        id: visible ? a.id : 'hidden_aura',
        name: visible ? (a.name || 'Aura') : 'Aura',
        radiusCells: Number(a.radiusCells) || 1.5,
        targetFilter: a.targetFilter || 'enemies',
        requiresLineOfSight: a.requiresLineOfSight !== false,
        visualColor: a.visualColor || '#38bdf8',
        ownerId: a.ownerId || null,
        sourceType: visible ? (a.sourceType || 'item') : 'aura',
        isHiddenSource: !visible
      };
    }).filter(Boolean);
  }

  function rollSimpleDiceExpr(exprOrSpec, rollDieFn = null) {
    const roller = typeof rollDieFn === 'function'
      ? rollDieFn
      : (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

    let diceStr = '';
    let flatBonus = 0;

    if (typeof exprOrSpec === 'string' || typeof exprOrSpec === 'number') {
      diceStr = String(exprOrSpec).trim();
    } else if (exprOrSpec && typeof exprOrSpec === 'object') {
      diceStr = normStr(exprOrSpec.dice || '', 32);
      flatBonus = parseInt(exprOrSpec.flat ?? 0, 10) || 0;
    }

    let total = flatBonus;
    const parts = [];
    if (flatBonus !== 0) parts.push(`${flatBonus > 0 ? '+' : ''}${flatBonus}`);

    if (diceStr) {
      const cleaned = diceStr.replace(/\s+/g, '').replace(/\u2212/g, '-');
      const tokenRe = /([+-]?)(?:(\d*)d(\d+)|(\d+))/gi;
      let matchedAny = false;
      let m;
      while ((m = tokenRe.exec(cleaned)) !== null) {
        if (!m[0]) break;
        matchedAny = true;
        const sign = m[1] === '-' ? -1 : 1;
        if (m[3] !== undefined) {
          const rawCount = m[2] === '' ? 1 : parseInt(m[2], 10);
          const count = Number.isFinite(rawCount) ? Math.max(0, Math.min(50, rawCount)) : 1;
          const rawSides = parseInt(m[3], 10);
          const sides = Number.isFinite(rawSides) ? Math.max(1, Math.min(1000, rawSides)) : 6;
          if (count === 0) {
            parts.push(`${sign < 0 ? '-' : (parts.length > 0 ? '+' : '')}0d${sides}(0)`);
            continue;
          }
          let rolledSum = 0;
          const rolls = [];
          for (let i = 0; i < count; i++) {
            const r = sides === 1 ? roller(1, 1) : roller(1, sides);
            rolls.push(r);
            rolledSum += r;
          }
          total += sign * rolledSum;
          const prefix = sign < 0 ? '-' : (parts.length > 0 ? '+' : '');
          parts.push(`${prefix}${count}d${sides}(${rolls.join('+')})`);
        } else if (m[4] !== undefined) {
          const num = parseInt(m[4], 10) || 0;
          total += sign * num;
          const prefix = sign < 0 ? '-' : (parts.length > 0 ? '+' : '');
          parts.push(`${prefix}${num}`);
        }
      }
      if (!matchedAny && /^[+-]?\d+$/.test(cleaned)) {
        const num = parseInt(cleaned, 10) || 0;
        total += num;
        parts.push(String(num));
      }
    }

    return {
      total: Math.max(0, total),
      rawTotal: total,
      breakdown: parts.join(' ') || '0'
    };
  }

  function resolvePresetByNameOrId(presetName, allPresets = []) {
    if (!presetName || !Array.isArray(allPresets) || allPresets.length === 0) return null;
    const needle = String(presetName).trim().toLowerCase();
    return allPresets.find(p => {
      if (!p) return false;
      const candidates = [p.id, p.name, p.turkishName, p.englishName].filter(Boolean);
      return candidates.some(c => String(c).trim().toLowerCase() === needle);
    }) || null;
  }

  function generateItemGrantedAbilities(entity = {}, itemsCatalog = [], allPresets = []) {
    const equipped = collectEquippedItems(entity, itemsCatalog);
    const usesMap = normalizeItemAbilityUses(entity.item_ability_uses ?? entity.itemAbilityUses);
    const results = [];
    const seenKeys = new Set();

    equipped.forEach(item => {
      const abilities = item.item_effects?.grantedAbilities || [];
      abilities.forEach(ab => {
        const {
          abilityKey,
          maxCharges,
          usedCharges,
          remainingCharges
        } = computeItemAbilityChargeState(item, ab, usesMap);
        if (seenKeys.has(abilityKey)) return;
        seenKeys.add(abilityKey);

        const basePreset = (ab.presetName ? resolvePresetByNameOrId(ab.presetName, allPresets) : null) || ab.inlinePreset || null;

        const mergedBase = basePreset ? JSON.parse(JSON.stringify(basePreset)) : {};
        results.push({
          ...mergedBase,
          id: abilityKey,
          itemAbilityKey: abilityKey,
          isItemAbility: true,
          isWeaponAbility: false,
          consumesSpellSlot: false,
          sourceItemId: item.dbId || item.id,
          sourceItemName: item.name || 'Item',
          name: ab.name || mergedBase.name || ab.presetName || 'Item Ability',
          iconEmoji: ab.icon || mergedBase.iconEmoji || '✨',
          iconUrl: ab.iconUrl || mergedBase.iconUrl || '',
          description: ab.description || mergedBase.description || '',
          actionCost: ab.actionCost || mergedBase.actionCost || 'action',
          targetType: mergedBase.targetType || (mergedBase.isAoe ? 'aoe' : 'single'),
          stat: mergedBase.stat || 'CHA',
          attackType: mergedBase.attackType || 'spell',
          maxCharges,
          usedCharges,
          remainingCharges,
          restType: ab.restType || 'short_rest',
          isOnCooldown: remainingCharges <= 0
        });
      });
    });

    return results;
  }

  function consumeItemAbilityCharge(usesMap = {}, abilityKey, maxCharges = 1) {
    const nextUses = normalizeItemAbilityUses(usesMap);
    if (!abilityKey) return { nextUses, used: 0, remaining: 0, consumed: false };
    const cap = Math.max(1, parseInt(maxCharges, 10) || 1);
    const prev = nextUses[abilityKey] ?? 0;
    if (prev >= cap) {
      return { nextUses, used: prev, remaining: 0, consumed: false };
    }
    const updated = prev + 1;
    nextUses[abilityKey] = updated;
    return { nextUses, used: updated, remaining: Math.max(0, cap - updated), consumed: true };
  }

  function rechargeItemAbilitiesByRest(usesMap = {}, entity = {}, itemsCatalog = [], restType = 'short_rest') {
    const nextUses = normalizeItemAbilityUses(usesMap);
    const equipped = collectEquippedItems(entity, itemsCatalog);
    const cleanRest = normStr(restType, 20).toLowerCase();

    const shouldReset = (abRestType) => {
      if (cleanRest === 'all' || cleanRest === 'long_rest') return true;
      if (cleanRest === 'short_rest') return abRestType === 'short_rest' || abRestType === 'per_turn';
      if (cleanRest === 'per_turn') return abRestType === 'per_turn';
      return false;
    };

    equipped.forEach(item => {
      (item.item_effects?.grantedAbilities || []).forEach(ab => {
        if (!shouldReset(ab.restType)) return;
        const key = makeItemAbilityKey(item, ab);
        if (key in nextUses) delete nextUses[key];
      });
      (item.item_effects?.triggeredEffects || []).forEach(entry => {
        if (!entry.maxPerRest) return;
        if (!shouldReset(entry.maxPerRest.rest)) return;
        const tKey = makeItemTriggerRestKey(item, entry);
        if (tKey in nextUses) delete nextUses[tKey];
      });
    });

    if (cleanRest === 'all' || cleanRest === 'long_rest') {
      return {};
    }
    return nextUses;
  }

  function formatTriggeredEffectSummary(entry) {
    const trigLabel = TRIGGER_LABELS_TR[entry.trigger] || entry.trigger;
    const e = entry.effects || {};
    const parts = [];
    if (e.bonusDamage) {
      const dmgBit = [e.bonusDamage.dice || '', e.bonusDamage.flat ? `+${e.bonusDamage.flat}` : ''].filter(Boolean).join('');
      parts.push(`${dmgBit} ${DAMAGE_LABELS_TR[e.bonusDamage.type] || e.bonusDamage.type || ''}`.trim());
    }
    if (e.thornsDamage) {
      const tdBit = [e.thornsDamage.dice || '', e.thornsDamage.flat ? `+${e.thornsDamage.flat}` : ''].filter(Boolean).join('');
      parts.push(`${e.thornsDamage.meleeOnly ? 'Melee ' : ''}Retaliate ${tdBit} ${DAMAGE_LABELS_TR[e.thornsDamage.type] || e.thornsDamage.type || ''}`.trim());
    }
    if (e.heal) {
      parts.push(`Heal +${[e.heal.dice || '', e.heal.flat ? `+${e.heal.flat}` : ''].filter(Boolean).join('')}`);
    }
    if (e.lifestealPercent) {
      parts.push(`%${e.lifestealPercent} Lifesteal`);
    }
    if (e.tempHp) {
      parts.push(`Temp HP +${[e.tempHp.dice || '', e.tempHp.flat ? `+${e.tempHp.flat}` : ''].filter(Boolean).join('')}`);
    }
    if (e.pushCells) parts.push(`${e.pushCells} cells Push`);
    if (e.pullCells) parts.push(`${e.pullCells} cells Pull`);
    if (e.splashDamage) {
      parts.push(`Splash ${e.splashDamage.damageDice || e.splashDamage.damageFlat || ''} ${DAMAGE_LABELS_TR[e.splashDamage.damageType] || e.splashDamage.damageType}`.trim());
    }
    if (e.spawnSurfaceAtTarget) {
      parts.push(`Surface: ${e.spawnSurfaceAtTarget.surfaceType}`);
    }
    if (e.applyCondition) {
      parts.push(`Condition: ${e.applyCondition.customCondition?.label || e.applyCondition.key} (${e.applyCondition.duration || 1}r)`);
    }
    if (e.applyConditionToSelf) {
      parts.push(`Self Condition: ${e.applyConditionToSelf.customCondition?.label || e.applyConditionToSelf.key} (${e.applyConditionToSelf.duration || 1}t)`);
    }
    if (Array.isArray(e.cleanseSelfConditions) && e.cleanseSelfConditions.length > 0) {
      parts.push(`Temizle: ${e.cleanseSelfConditions.join(', ')}`);
    }
    if (e.grantMovement) parts.push(`+${e.grantMovement} ft Movement`);
    if (e.restoreBonusAction) parts.push('+Bonus Action');
    if (e.restoreAction) parts.push('+Action');
    return `⚡ ${trigLabel}: ${parts.join(', ') || entry.label}`;
  }

  function formatItemEffectsSummary(item = {}, entityContext = null) {
    const eff = normalizeItemEffects(item?.item_effects);
    const { conditions } = getDeps();
    const usesMap = entityContext
      ? normalizeItemAbilityUses(entityContext.item_ability_uses ?? entityContext.itemAbilityUses)
      : null;

    const lines = [];
    if (eff.conditionImmunities.length > 0) {
      const labels = eff.conditionImmunities.map(k => conditions?.CONDITIONS_REGISTRY?.[k]?.label || k);
      lines.push({ kind: 'immunity', active: true, text: `🛡 Immunity: ${labels.join(', ')}` });
    }
    if (eff.passiveConditions.length > 0) {
      const labels = eff.passiveConditions.map(k => conditions?.CONDITIONS_REGISTRY?.[k]?.label || k);
      lines.push({ kind: 'passive', active: true, text: `🔮 Equipped: ${labels.join(', ')}` });
    }
    eff.conditionalModifiers.forEach(cm => {
      const whenLbl = formatWhenLabelTr(cm.when);
      const modDesc = formatModifierDescription(cm);
      const isActive = entityContext ? matchesWhenCondition(entityContext, cm.when, entityContext._evalContext || {}) : false;
      lines.push({
        kind: 'conditional',
        active: isActive,
        text: `✨ ${whenLbl}: ${modDesc || cm.label}`
      });
    });
    eff.triggeredEffects.forEach(tr => {
      lines.push({
        kind: 'triggered',
        active: true,
        text: formatTriggeredEffectSummary(tr)
      });
    });
    eff.auras.forEach(aura => {
      const tgtLbl = aura.targetFilter === 'allies' ? 'Allies' : (aura.targetFilter === 'all' ? 'Everyone' : 'Enemies');
      lines.push({
        kind: 'aura',
        active: true,
        text: `🌀 Aura (${aura.radiusCells} cells · ${tgtLbl}): ${aura.name}`
      });
    });
    eff.grantedAbilities.forEach(ab => {
      const restLbl = REST_TYPE_LABELS_TR[ab.restType] || ab.restType;
      const { maxCharges, usedCharges, remainingCharges } = computeItemAbilityChargeState(item, ab, usesMap);
      const chargeText = `${remainingCharges}/${maxCharges} (${restLbl})`;
      lines.push({
        kind: 'ability',
        active: remainingCharges > 0,
        remainingCharges,
        maxCharges,
        usedCharges,
        text: `✨ Active: ${ab.name} (${chargeText})`
      });
    });
    return lines;
  }

  return {
    EQUIPMENT_SLOTS,
    ITEM_EFFECT_TRIGGERS,
    ITEM_CONDITION_TYPES,
    ITEM_ATTACK_KINDS,
    ITEM_ABILITY_REST_TYPES,
    ITEM_APPLY_TARGETS,
    CANONICAL_DAMAGE_TYPES,
    DAMAGE_LABELS_TR,
    REST_TYPE_LABELS_TR,
    TRIGGER_LABELS_TR,
    normalizeWhenClause,
    normalizeTriggerName,
    normalizeSaveFields,
    normalizeAtomicEffects,
    normalizeAuraConfig,
    normalizeSkillEffects,
    normalizeItemEffects,
    hasAnyItemEffects,
    normalizeItemAbilityUses,
    makeItemAbilityKey,
    makeItemTriggerRestKey,
    computeItemAbilityChargeState,
    collectEquippedItems,
    getItemConditionImmunities,
    checkItemConditionImmunity,
    computeSyncedPassiveConditions,
    evaluateConditionalItemModifiers,
    evaluateTriggeredItemEffects,
    collectEntityActiveAuras,
    sanitizeAurasForPlayerView,
    rollSimpleDiceExpr,
    generateItemGrantedAbilities,
    consumeItemAbilityCharge,
    rechargeItemAbilitiesByRest,
    rechargeItemTriggerUsesByRest: rechargeItemAbilitiesByRest,
    formatTriggeredEffectSummary,
    formatItemEffectsSummary
  };
});
