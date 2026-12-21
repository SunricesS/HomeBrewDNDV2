/**
 * WebDND — BG3 Tek Kullanımlık Eşyalar (Consumables: İksir, Parşömen, El Bombası) Motoru (UMD)
 * Sunucu (Node.js) ve İstemci (window.WebDndConsumables) tarafından ortak kullanılır.
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.WebDndConsumables = api;
  }
}(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function (root) {
  'use strict';

  const CONSUMABLE_SUBTYPES = Object.freeze(['potion', 'scroll', 'throwable']);
  const CONSUMABLE_BLOCKING_CONDITIONS = Object.freeze([
    'dead',
    'downed',
    'unconscious',
    'paralyzed',
    'stunned',
    'incapacitated'
  ]);

  function getDeps() {
    let gameRules = root?.WebDndGameRules || root?.Bg3UiHelpers || null;
    let conditions = root?.WebDndConditions || null;
    let actionEconomy = root?.WebDndActionEconomy || null;
    let surfaces = root?.WebDndSurfaces || null;
    let fallbackAttackPresets = null;

    if (typeof module === 'object' && typeof require === 'function') {
      try { gameRules = require('./game-rules'); } catch (_) {}
      try { conditions = require('./conditions'); } catch (_) {}
      try { actionEconomy = require('./action-economy'); } catch (_) {}
      try { surfaces = require('./surfaces'); } catch (_) {}
      try {
        const pMod = require('../data/bg3-presets');
        if (Array.isArray(pMod?.COMPREHENSIVE_ATTACK_PRESETS)) {
          fallbackAttackPresets = pMod.COMPREHENSIVE_ATTACK_PRESETS;
        }
      } catch (_) {}
    }
    return { gameRules, conditions, actionEconomy, surfaces, fallbackAttackPresets };
  }

  function sanitizeDamageTypeValue(rawType) {
    const t = String(rawType ?? '').trim().toLowerCase();
    if (!t || t === 'none' || t === 'null' || t === 'undefined') return '';
    return t.slice(0, 32);
  }

  function normalizeSubType(raw) {
    const s = String(raw || '').toLowerCase().trim();
    if (s === 'scroll' || s === 'parşömen' || s === 'parsomen') return 'scroll';
    if (s === 'throwable' || s === 'grenade' || s === 'bomb' || s === 'bomba' || s === 'fırlatılabilir') return 'throwable';
    return 'potion';
  }

  function normalizeConsumableConditionList(rawList) {
    if (!Array.isArray(rawList)) return [];
    const { conditions } = getDeps();
    const out = [];
    for (const item of rawList) {
      if (!item) continue;
      if (typeof item === 'string') {
        const key = conditions?.resolveConditionKey ? (conditions.resolveConditionKey(item) || item.trim().toLowerCase()) : item.trim().toLowerCase();
        if (key) out.push({ key, duration: 2, saveStat: '', saveDc: 0 });
        continue;
      }
      if (typeof item === 'object') {
        const rawKey = item.key || item.id || item.name || '';
        const key = conditions?.resolveConditionKey ? (conditions.resolveConditionKey(item) || String(rawKey).trim().toLowerCase()) : String(rawKey).trim().toLowerCase();
        if (!key) continue;
        const durRaw = Number(item.duration);
        const duration = Number.isFinite(durRaw) ? Math.max(0, Math.round(durRaw)) : 2;
        const dcRaw = Number(item.saveDc);
        out.push({
          key,
          duration,
          saveStat: String(item.saveStat || item.save_stat || item.saveAbility || item.save_ability || '').trim().toUpperCase(),
          saveDc: Number.isFinite(dcRaw) && dcRaw > 0 ? Math.round(dcRaw) : 0
        });
      }
    }
    return out;
  }

  function normalizeCleanseList(rawList) {
    if (!Array.isArray(rawList)) return [];
    return Array.from(new Set(
      rawList
        .map(v => String(v || '').trim().toLowerCase())
        .filter(Boolean)
    ));
  }

  function normalizeSpawnsSurface(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const rawType = String(raw.surfaceType || raw.type || raw.theme || '').trim().toLowerCase();
    if (!rawType || rawType === 'none') return null;
    const { surfaces } = getDeps();
    const resolved = surfaces?.resolveSurfaceType ? surfaces.resolveSurfaceType(rawType) : rawType;
    const durRaw = Number(raw.durationRounds ?? raw.duration);
    const dcRaw = Number(raw.saveDc);
    const rawSave = String(raw.saveAbility || raw.save_ability || raw.saveStat || raw.save_stat || '').trim().toUpperCase().slice(0, 8);
    return {
      surfaceType: resolved,
      durationRounds: Number.isFinite(durRaw) ? Math.max(0, Math.round(durRaw)) : 3,
      saveDc: Number.isFinite(dcRaw) && dcRaw > 0 ? Math.round(dcRaw) : 0,
      ...(rawSave ? { saveAbility: rawSave } : {})
    };
  }

  function normalizeConsumableData(raw = {}) {
    const src = (raw && typeof raw === 'object') ? raw : {};
    const subType = normalizeSubType(src.consumableType ?? src.subType ?? src.subtype);
    const { actionEconomy } = getDeps();

    const defaultAction = subType === 'potion' ? 'bonus_action' : 'action';
    const rawCost = src.actionCost ?? src.action_cost ?? defaultAction;
    const actionCost = actionEconomy?.normalizeActionCost
      ? actionEconomy.normalizeActionCost(rawCost)
      : (['action', 'bonus_action', 'reaction', 'free'].includes(String(rawCost).toLowerCase()) ? String(rawCost).toLowerCase() : defaultAction);

    const rawTgt = String(src.targetType || '').toLowerCase().trim();
    const defaultTarget = subType === 'potion' ? 'self' : (subType === 'throwable' ? 'aoe' : 'single');
    const targetType = ['self', 'single', 'aoe'].includes(rawTgt) ? rawTgt : defaultTarget;

    const canTargetSelf = src.canTargetSelf !== undefined
      ? Boolean(src.canTargetSelf)
      : (subType === 'potion' || targetType === 'self');

    const defaultRange = targetType === 'self' ? 0 : (subType === 'potion' ? 1.5 : (subType === 'throwable' ? 6 : 12));
    const rangeRaw = Number(src.rangeCells ?? src.range);
    const rangeCells = Number.isFinite(rangeRaw) ? Math.max(0, Math.round(rangeRaw * 10) / 10) : defaultRange;

    const rawShape = String(src.aoeShape || 'circle').toLowerCase().trim();
    const aoeShape = ['circle', 'cone', 'line', 'square'].includes(rawShape) ? rawShape : 'circle';
    const radRaw = Number(src.aoeRadius);
    const aoeRadius = Number.isFinite(radRaw) && radRaw > 0 ? Math.max(0.5, Math.min(30, radRaw)) : (subType === 'throwable' ? 1.5 : 2);

    const flatHealRaw = Number(src.flatHeal);
    const flatTempRaw = Number(src.flatTempHp);
    const saveDcRaw = Number(src.saveDc);
    const atkBonusRaw = Number(src.attackBonus);
    const slotRestoreRaw = Number(src.restoreSpellSlotLevel);

    return {
      consumableType: subType,
      actionCost,
      targetType,
      canTargetSelf,
      rangeCells,
      aoeShape,
      aoeRadius,
      healDice: String(src.healDice || '').trim().slice(0, 40),
      flatHeal: Number.isFinite(flatHealRaw) ? Math.max(0, Math.round(flatHealRaw)) : 0,
      tempHpDice: String(src.tempHpDice || '').trim().slice(0, 40),
      flatTempHp: Number.isFinite(flatTempRaw) ? Math.max(0, Math.round(flatTempRaw)) : 0,
      damageDice: String(src.damageDice || '').trim().slice(0, 40),
      damageType: sanitizeDamageTypeValue(src.damageType),
      saveStat: String(src.saveStat || src.save_stat || src.saveAbility || src.save_ability || '').trim().toUpperCase().slice(0, 8),
      saveDc: Number.isFinite(saveDcRaw) && saveDcRaw > 0 ? Math.round(saveDcRaw) : 0,
      halfDamageOnMiss: Boolean(src.halfDamageOnMiss),
      attackRoll: Boolean(src.attackRoll),
      attackBonus: Number.isFinite(atkBonusRaw) ? Math.round(atkBonusRaw) : null,
      appliedConditions: normalizeConsumableConditionList(src.appliedConditions),
      cleanseConditions: normalizeCleanseList(src.cleanseConditions),
      restoreSpellSlotLevel: Number.isFinite(slotRestoreRaw) && slotRestoreRaw >= 1 && slotRestoreRaw <= 9 ? Math.round(slotRestoreRaw) : null,
      presetName: String(src.presetName || '').trim().slice(0, 120),
      inlinePreset: (src.inlinePreset && typeof src.inlinePreset === 'object') ? JSON.parse(JSON.stringify(src.inlinePreset)) : null,
      consumesSpellSlot: false,
      spawnsSurface: normalizeSpawnsSurface(src.spawnsSurface)
    };
  }

  function resolveActorSpellCastStats(actorEntity = {}) {
    const { gameRules } = getDeps();
    const getMod = gameRules?.getAbilityModifier || ((score) => Math.floor(((Number(score) || 10) - 10) / 2));
    const getProf = gameRules?.getProficiencyBonus || ((lvl) => Math.ceil(Math.max(1, Number(lvl) || 1) / 4) + 1);

    const ent = actorEntity || {};
    const stats = ent.effectiveStats?.effectiveAbilities || ent.stats || ent;
    const level = Number(ent.level || 1) || 1;
    const prof = getProf(level);

    const castAbRaw = String(ent.spellcasting_ability || ent.spellcastingAbility || '').toLowerCase().trim();
    const intScore = Number(stats.int ?? ent.int ?? 10);
    const wisScore = Number(stats.wis ?? ent.wis ?? 10);
    const chaScore = Number(stats.cha ?? ent.cha ?? 10);

    let chosenScore = Math.max(intScore, wisScore, chaScore);
    if (castAbRaw === 'int') chosenScore = intScore;
    else if (castAbRaw === 'wis') chosenScore = wisScore;
    else if (castAbRaw === 'cha') chosenScore = chaScore;

    const mod = getMod(chosenScore);
    const spellBonus = Number(ent.effectiveStats?.spellSaveDcBonus ?? 0) || 0;
    const atkExtra = Number(ent.effectiveStats?.spellAttackBonus ?? 0) || 0;

    return {
      spellSaveDc: 8 + prof + mod + spellBonus,
      spellAttackBonus: prof + mod + atkExtra,
      proficiencyBonus: prof,
      abilityMod: mod
    };
  }

  function findPresetByNameOrId(presetName, allPresets = []) {
    const query = String(presetName || '').trim().toLowerCase();
    if (!query) return null;
    const { fallbackAttackPresets } = getDeps();
    const pools = [
      ...(Array.isArray(allPresets) ? allPresets : []),
      ...(Array.isArray(fallbackAttackPresets) ? fallbackAttackPresets : [])
    ];
    for (const p of pools) {
      if (!p) continue;
      const candidates = [p.id, p.name, p.englishName, p.turkishName]
        .filter(Boolean)
        .map(s => String(s).trim().toLowerCase());
      if (candidates.includes(query)) return p;
    }
    for (const p of pools) {
      if (!p) continue;
      const candidates = [p.name, p.englishName, p.turkishName]
        .filter(Boolean)
        .map(s => String(s).trim().toLowerCase());
      if (candidates.some(c => c.startsWith(query) || c.includes(query))) return p;
    }
    return null;
  }

  function extractDiceFormulaFromPreset(preset = {}) {
    if (preset.damageDice) return String(preset.damageDice);
    const pools = preset.dicePools || preset.dice_pools || {};
    const parts = [];
    let flat = 0;
    for (const k of ['phys', 'elem1', 'elem2', 'spell']) {
      const pool = pools[k];
      if (!pool || typeof pool !== 'object') continue;
      if (pool.dice && typeof pool.dice === 'object') {
        Object.entries(pool.dice).forEach(([dk, cnt]) => {
          const n = parseInt(cnt, 10) || 0;
          if (n > 0) parts.push(`${n}${dk}`);
        });
      }
      flat += parseInt(pool.bonus, 10) || 0;
    }
    if (flat > 0) parts.push(String(flat));
    return parts.join('+') || '';
  }

  function resolveScrollSpellPreset(consumableData, actorEntity = {}, allPresets = []) {
    const cd = normalizeConsumableData(consumableData);
    const basePreset = cd.inlinePreset
      ? { ...cd.inlinePreset }
      : findPresetByNameOrId(cd.presetName, allPresets);
    if (!basePreset) return null;

    const actorStats = resolveActorSpellCastStats(actorEntity);
    const { actionEconomy, gameRules } = getDeps();

    const spellActionCost = cd.actionCost && basePreset.actionCost
      ? (actionEconomy?.normalizeActionCost ? actionEconomy.normalizeActionCost(basePreset.actionCost) : basePreset.actionCost)
      : cd.actionCost;

    const tgtNorm = gameRules?.normalizePresetTargeting ? gameRules.normalizePresetTargeting(basePreset) : {};
    const rawTarget = basePreset.targetType || tgtNorm.targetType || (basePreset.isAoe ? 'aoe' : 'single');
    const aoeShape = basePreset.aoeShape || tgtNorm.aoeShape || 'circle';
    const aoeRadius = Number(basePreset.aoeRadius ?? tgtNorm.aoeRadius) || 2;
    const rangeCells = Number(basePreset.rangeCells) > 0 ? Number(basePreset.rangeCells) : (cd.rangeCells || 12);

    const damageDice = extractDiceFormulaFromPreset(basePreset);
    const damageType = sanitizeDamageTypeValue(
      basePreset.damageType
      || basePreset.dicePools?.phys?.damageType
      || basePreset.dicePools?.elem1?.damageType
      || basePreset.physicalDamageType
      || cd.damageType
    );

    const healDice = basePreset.healDice
      || (basePreset.healPool?.dice ? Object.entries(basePreset.healPool.dice).map(([dk, cnt]) => `${cnt}${dk}`).join('+') : '');

    return {
      ...basePreset,
      id: basePreset.id || `scroll_${cd.presetName || 'inline'}`,
      name: basePreset.turkishName || basePreset.englishName || basePreset.name || cd.presetName || 'Büyü Parşömeni',
      actionCost: spellActionCost,
      consumesSpellSlot: false,
      spellLevel: Number(basePreset.spellLevel ?? basePreset.baseSpellLevel ?? 0) || 0,
      requiresConcentration: Boolean(basePreset.requiresConcentration),
      targetType: rawTarget,
      isAoe: rawTarget === 'aoe' || Boolean(basePreset.isAoe),
      aoeShape,
      aoeRadius,
      rangeCells,
      saveStat: String(basePreset.saveStat || basePreset.save_stat || basePreset.saveAbility || basePreset.save_ability || cd.saveStat || '').trim().toUpperCase(),
      saveDc: cd.saveDc > 0 ? cd.saveDc : (Number(basePreset.saveDc) > 0 ? Number(basePreset.saveDc) : actorStats.spellSaveDc),
      attackBonus: cd.attackBonus != null ? cd.attackBonus : actorStats.spellAttackBonus,
      damageDice,
      damageType,
      healDice,
      halfDamageOnMiss: Boolean(basePreset.halfDamageOnMiss ?? cd.halfDamageOnMiss),
      autoHit: Boolean(basePreset.autoHit),
      spawnTerrainConfig: basePreset.spawnTerrainConfig || (cd.spawnsSurface ? {
        surfaceType: cd.spawnsSurface.surfaceType,
        duration: cd.spawnsSurface.durationRounds,
        saveDc: cd.spawnsSurface.saveDc || cd.saveDc || actorStats.spellSaveDc,
        radiusCells: aoeRadius
      } : null),
      appliedConditions: [
        ...(Array.isArray(basePreset.appliedConditions) ? basePreset.appliedConditions : []),
        ...(Array.isArray(basePreset.statusEffectsToApply) ? basePreset.statusEffectsToApply : []),
        ...cd.appliedConditions
      ]
    };
  }

  function buildConsumableTargetingSpec(item, actorEntity = {}, allPresets = []) {
    if (!item || typeof item !== 'object') return null;
    const cd = normalizeConsumableData(item.consumable_data ?? item.consumableData);

    if (cd.consumableType === 'scroll') {
      const resolvedSpell = resolveScrollSpellPreset(cd, actorEntity, allPresets);
      if (resolvedSpell) {
        const isSelfSpell = resolvedSpell.targetType === 'self' || resolvedSpell.actionNature === 'self';
        return {
          ...resolvedSpell,
          id: `cons_scroll_${item.id || item.slug || 'item'}`,
          name: `${item.name} (${resolvedSpell.name})`,
          targetType: isSelfSpell ? 'self' : (resolvedSpell.isAoe ? 'aoe' : (resolvedSpell.targetType || 'single')),
          isAoe: Boolean(resolvedSpell.isAoe),
          aoeShape: resolvedSpell.aoeShape || 'circle',
          aoeRadius: resolvedSpell.aoeRadius || 2,
          rangeCells: isSelfSpell ? 0 : (resolvedSpell.rangeCells || 12),
          maxRangeCells: isSelfSpell ? 0 : (resolvedSpell.rangeCells || 12),
          rangeNormal: isSelfSpell ? 0 : (resolvedSpell.rangeCells || 12),
          attackType: 'spell',
          consumesSpellSlot: false,
          _consumableItemId: item.id || item.dbId || item.slug,
          _consumableSubType: 'scroll',
          canTargetSelf: isSelfSpell
        };
      }
    }

    const isHealing = Boolean(cd.healDice || cd.flatHeal > 0) && !cd.damageDice;
    const dmgType = cd.damageType || '';
    const diceParts = {};
    if (cd.damageDice) {
      const m = cd.damageDice.match(/(\d*)d(\d+)/i);
      if (m) diceParts[`d${m[2]}`] = parseInt(m[1] || '1', 10);
    }

    return {
      id: `cons_${cd.consumableType}_${item.id || item.slug || 'item'}`,
      name: item.name || 'Sarf Eşyası',
      actionCost: cd.actionCost,
      consumesSpellSlot: false,
      targetType: cd.targetType,
      isAoe: cd.targetType === 'aoe',
      aoeShape: cd.aoeShape,
      aoeRadius: cd.aoeRadius,
      rangeCells: cd.rangeCells,
      maxRangeCells: cd.rangeCells,
      rangeNormal: cd.rangeCells,
      deliveryType: cd.targetType === 'aoe' ? 'ranged_aoe' : (cd.rangeCells <= 1.5 ? 'melee' : 'projectile'),
      attackType: cd.consumableType === 'scroll' ? 'spell' : 'physical',
      physicalDamageType: dmgType || 'fire',
      actionNature: isHealing ? 'heal' : (cd.damageDice ? 'damage' : 'utility'),
      saveStat: cd.saveStat || '',
      saveDc: cd.saveDc || 0,
      autoHit: Boolean(!cd.attackRoll && !cd.saveStat),
      halfDamageOnMiss: Boolean(cd.halfDamageOnMiss),
      dicePools: cd.damageDice ? {
        phys: { dice: diceParts, bonus: 0, damageType: dmgType || 'fire' },
        elem1: {},
        elem2: {}
      } : { phys: {}, elem1: {}, elem2: {} },
      damageDice: cd.damageDice,
      damageType: dmgType,
      healDice: cd.healDice,
      flatHeal: cd.flatHeal,
      appliedConditions: cd.appliedConditions,
      canTargetSelf: cd.canTargetSelf,
      _consumableItemId: item.id || item.dbId || item.slug,
      _consumableSubType: cd.consumableType
    };
  }

  function findInventoryEntryForItem(inventory, itemId, catalogItem = null) {
    if (!Array.isArray(inventory) || !itemId) return null;
    const candidates = new Set([String(itemId).trim()]);
    if (catalogItem && typeof catalogItem === 'object') {
      [catalogItem.id, catalogItem.dbId, catalogItem.slug].filter(Boolean).forEach(v => candidates.add(String(v).trim()));
    }
    return inventory.find(entry => {
      if (!entry || (Number(entry.quantity) || 0) < 1) return false;
      const eid = String(entry.itemId || entry.item_id || '').trim();
      if (candidates.has(eid)) return true;
      const snap = entry.item;
      if (snap && typeof snap === 'object') {
        return [snap.id, snap.dbId, snap.slug].filter(Boolean).some(v => candidates.has(String(v).trim()));
      }
      return false;
    }) || null;
  }

  function decrementInventoryQuantity(inventory, itemId, catalogItem = null) {
    const list = Array.isArray(inventory) ? inventory.map(e => ({ ...e })) : [];
    const targetEntry = findInventoryEntryForItem(list, itemId, catalogItem);
    if (!targetEntry) {
      return { ok: false, error: 'Bu eşya envanterde bulunmuyor veya adedi tükenmiş.', inventory: list, remainingQuantity: 0, removed: false };
    }

    const curQty = Math.max(0, parseInt(targetEntry.quantity, 10) || 0);
    if (curQty < 1) {
      return { ok: false, error: 'Bu eşyanın adedi 0.', inventory: list, remainingQuantity: 0, removed: false };
    }

    const nextQty = curQty - 1;
    let nextInventory;
    if (nextQty <= 0) {
      nextInventory = list.filter(e => e.invId !== targetEntry.invId);
    } else {
      nextInventory = list.map(e => (e.invId === targetEntry.invId ? { ...e, quantity: nextQty } : e));
    }

    return {
      ok: true,
      inventory: nextInventory,
      remainingQuantity: nextQty,
      removed: nextQty <= 0,
      usedEntry: targetEntry
    };
  }

  function canActorUseConsumable({
    item,
    inventory = [],
    activeEffects = [],
    deathSaves = null,
    turnResources = null,
    combatActive = false,
    strictRules = true,
    isMyTurn = true,
    dmOverride = false,
    allPresets = []
  } = {}) {
    if (!item || item.item_type !== 'consumable') {
      return { allowed: false, reason: 'Bu eşya tek kullanımlık (consumable) değil.' };
    }

    const invEntry = findInventoryEntryForItem(inventory, item.id || item.dbId || item.slug, item);
    if (!invEntry) {
      return { allowed: false, reason: `${item.name} çantanda bulunmuyor veya tükendi.` };
    }

    const cd = normalizeConsumableData(item.consumable_data ?? item.consumableData);
    let actionCost = cd.actionCost;
    if (cd.consumableType === 'scroll') {
      const sp = resolveScrollSpellPreset(cd, {}, allPresets);
      if (sp?.actionCost) actionCost = sp.actionCost;
    }

    if (!dmOverride) {
      const dsStatus = String(deathSaves?.status || '').toLowerCase();
      if (dsStatus === 'dead' || dsStatus === 'downed' || dsStatus === 'stabilized') {
        return { allowed: false, reason: 'Baygın veya ölü karakter eşya kullanamaz.' };
      }

      const effList = Array.isArray(activeEffects) ? activeEffects : [];
      for (const eff of effList) {
        const key = String(eff?.key || '').toLowerCase();
        const flags = eff?.effects || {};
        if (CONSUMABLE_BLOCKING_CONDITIONS.includes(key) || flags.noActions || flags.paralyzed || flags.unconscious) {
          return { allowed: false, reason: `${eff.label || eff.name || key} durumu eşya kullanımını engelliyor.` };
        }
      }

      if (combatActive && strictRules) {
        if (!isMyTurn) {
          return { allowed: false, reason: 'Savaşta eşya kullanmak için kendi sıranı beklemelisin.' };
        }
        if (turnResources && actionCost !== 'free') {
          if (actionCost === 'bonus_action' && (Number(turnResources.bonusAction?.current) || 0) < 1) {
            return { allowed: false, reason: 'Bu turda Bonus Aksiyon hakkın kalmadı.' };
          }
          if (actionCost === 'action' && (Number(turnResources.action?.current) || 0) < 1) {
            return { allowed: false, reason: 'Bu turda Aksiyon hakkın kalmadı.' };
          }
          if (actionCost === 'reaction' && (Number(turnResources.reaction?.current) || 0) < 1) {
            return { allowed: false, reason: 'Bu turda Tepki (Reaction) hakkın kalmadı.' };
          }
        }
      }
    }

    return {
      allowed: true,
      actionCost,
      consumableData: cd,
      entry: invEntry
    };
  }

  function formatConsumableShortSpec(item) {
    if (!item || item.item_type !== 'consumable') return '';
    const cd = normalizeConsumableData(item.consumable_data ?? item.consumableData);
    const typeLbl = cd.consumableType === 'scroll' ? 'Parşömen' : (cd.consumableType === 'throwable' ? 'Fırlatılabilir' : 'İksir');
    const costLbl = cd.actionCost === 'bonus_action' ? 'Bonus' : (cd.actionCost === 'free' ? 'Serbest' : 'Aksiyon');
    const parts = [typeLbl, costLbl];
    if (cd.healDice) parts.push(`${cd.healDice} Şifa`);
    else if (cd.flatHeal > 0) parts.push(`+${cd.flatHeal} Şifa`);
    if (cd.presetName) parts.push(cd.presetName);
    if (cd.damageDice) parts.push(`${cd.damageDice}${cd.damageType ? ` ${cd.damageType}` : ''}`);
    if (cd.spawnsSurface?.surfaceType) parts.push(`Zemin: ${cd.spawnsSurface.surfaceType}`);
    return parts.join(' • ');
  }

  return {
    CONSUMABLE_SUBTYPES,
    CONSUMABLE_BLOCKING_CONDITIONS,
    normalizeConsumableData,
    resolveActorSpellCastStats,
    resolveScrollSpellPreset,
    buildConsumableTargetingSpec,
    findInventoryEntryForItem,
    decrementInventoryQuantity,
    canActorUseConsumable,
    formatConsumableShortSpec
  };
}));
