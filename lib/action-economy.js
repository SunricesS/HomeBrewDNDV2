/**
 * WebDND — BG3 (5e) Aksiyon Ekonomisi, Tur Kaynakları, Temel Aksiyonlar ve Hareket Hesaplayıcısı
 * Hem Node.js (sunucu / testler) hem Tarayıcı (window.WebDndActionEconomy) tarafından ortak kullanılır.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.WebDndActionEconomy = api;
  }
}(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function () {
  'use strict';

  function getConditionsApi() {
    if (typeof module === 'object' && typeof require === 'function') {
      try {
        return require('./conditions');
      } catch (_) {
        return null;
      }
    }
    return (typeof globalThis !== 'undefined' && globalThis.WebDndConditions)
      || (typeof window !== 'undefined' && window.WebDndConditions)
      || null;
  }

  const ACTION_COST_TYPES = ['action', 'bonus_action', 'reaction', 'free'];
  const COMMON_ACTION_IDS = ['dash', 'disengage', 'dodge', 'shove', 'hide', 'help'];

  const COMMON_ACTIONS = {
    dash: {
      id: 'dash',
      name: 'Koş (Dash)',
      englishName: 'Dash',
      icon: '💨',
      actionCost: 'action',
      targeting: 'self',
      rangeCells: 0,
      description: 'Bu tur için hareket puanına hızın kadar ekstra mesafe ekler.'
    },
    disengage: {
      id: 'disengage',
      name: 'Geri Çekil (Disengage)',
      englishName: 'Disengage',
      icon: '🏃',
      actionCost: 'action',
      targeting: 'self',
      rangeCells: 0,
      description: 'Tur sonuna kadar Disengaged durumu sağlar; fırsat saldırısı yemeden uzaklaşılır.'
    },
    dodge: {
      id: 'dodge',
      name: 'Savunma (Dodge)',
      englishName: 'Dodge',
      icon: '🛡️',
      actionCost: 'action',
      targeting: 'self',
      rangeCells: 0,
      description: 'Bir sonraki turuna kadar Dodging durumu ekler; gelen saldırı zarlarına Disadvantage uygulanır.'
    },
    shove: {
      id: 'shove',
      name: 'İtme (Shove)',
      englishName: 'Shove',
      icon: '🫸',
      actionCost: 'bonus_action',
      targeting: 'single_melee',
      rangeCells: 1,
      description: 'Yakın menzildeki (1 hücre) hedefe karşı Athletics vs Athletics/Acrobatics atar; başarılıysa geri iter.'
    },
    hide: {
      id: 'hide',
      name: 'Gizlen (Hide)',
      englishName: 'Hide',
      icon: '🥷',
      actionCost: 'action',
      targeting: 'self',
      rangeCells: 0,
      description: 'Stealth (DEX) zarı atar ve token üzerinde Gizli rozeti açar (saldırınca kapanır).'
    },
    help: {
      id: 'help',
      name: 'Yardım (Help)',
      englishName: 'Help',
      icon: '🤝',
      actionCost: 'action',
      targeting: 'single_melee',
      rangeCells: 1,
      description: 'Yakındaki bir müttefike sonraki saldırısında Advantage veya yerden kaldırma desteği verir.'
    }
  };

  function clampInt(val, min, max, fallback = min) {
    if (val === undefined || val === null || val === '') return fallback;
    const n = parseInt(val, 10);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }

  /**
   * Herhangi bir actionCost metnini kanonik `'action' | 'bonus_action' | 'reaction' | 'free'` değerine çevirir.
   */
  function normalizeActionCost(raw) {
    if (raw === undefined || raw === null || raw === '') return 'action';
    const s = String(raw).trim().toLowerCase().replace(/[\s-]+/g, '_');
    if (s === 'bonus' || s === 'bonus_action' || s === 'bonusaction' || s === 'bonus_aksiyon') {
      return 'bonus_action';
    }
    if (s === 'reaction' || s === 'tepki') {
      return 'reaction';
    }
    if (s === 'free' || s === 'none' || s === 'serbest' || s === '0') {
      return 'free';
    }
    return 'action';
  }

  function getActionCostLabel(cost) {
    const norm = normalizeActionCost(cost);
    if (norm === 'bonus_action') return 'Bonus Aksiyon';
    if (norm === 'reaction') return 'Tepki';
    if (norm === 'free') return 'Serbest';
    return 'Aksiyon';
  }

  function normalizeCommonActionOverrides(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    COMMON_ACTION_IDS.forEach(id => {
      if (raw[id] !== undefined && raw[id] !== null && raw[id] !== '') {
        out[id] = normalizeActionCost(raw[id]);
      }
    });
    return out;
  }

  function getEffectiveCommonActionCost(actionId, entityOrResources) {
    const def = COMMON_ACTIONS[actionId];
    const baseCost = def ? def.actionCost : 'action';
    if (!entityOrResources || typeof entityOrResources !== 'object') return baseCost;
    const overrides =
      entityOrResources.commonActionOverrides ||
      entityOrResources.common_action_overrides ||
      entityOrResources.turnResources?.commonActionOverrides ||
      {};
    if (overrides[actionId]) {
      return normalizeActionCost(overrides[actionId]);
    }
    return baseCost;
  }

  /**
   * Karakter hızını ve aktif durum efektlerini (Hamstrung, Haste, Immobilized, Paralyzed) dikkate alarak
   * tur başı kullanılabilir maksimum hareket mesafesini (feet) hesaplar.
   */
  function computeEffectiveTurnSpeed(entity = {}, activeEffects = null) {
    const src = (entity && typeof entity === 'object') ? entity : {};
    const rawSpeed = src.effectiveStats?.effectiveSpeed ?? src.effectiveSpeed ?? src.speed ?? 30;
    let speed = Math.max(0, Math.min(300, parseInt(rawSpeed, 10) || (rawSpeed === 0 ? 0 : 30)));
    const innateCanFly = Boolean(src.can_fly ?? src.canFly ?? src.character?.can_fly ?? src.character?.canFly);
    const innateFlySpeed = innateCanFly
      ? Math.max(0, Math.min(300, parseInt(src.fly_speed ?? src.flySpeed ?? src.character?.fly_speed ?? src.character?.flySpeed ?? 0, 10) || 0))
      : 0;
    if (innateCanFly && innateFlySpeed > 0) {
      speed = Math.max(speed, innateFlySpeed);
    }

    const effects = Array.isArray(activeEffects)
      ? activeEffects
      : (Array.isArray(src.activeEffects) ? src.activeEffects : []);

    const condApi = getConditionsApi();
    if (condApi && typeof condApi.computeTurnActionModifiers === 'function') {
      const mods = condApi.computeTurnActionModifiers(effects);
      if (mods.immobilized) return 0;
      const baseWithFly = (mods.flying && Number(mods.flySpeed) > 0)
        ? Math.max(speed, Number(mods.flySpeed))
        : speed;
      return Math.max(0, Math.min(600, Math.round((baseWithFly + mods.speedBonus) * mods.movementMultiplier)));
    }

    let immobilized = false;
    let mult = 1;
    let bonusFt = 0;

    for (let i = 0; i < effects.length; i++) {
      const eff = effects[i]?.effects;
      if (!eff || typeof eff !== 'object') continue;
      if (eff.immobilized || eff.paralyzed || eff.stunned || eff.restrained || eff.noMovement) {
        immobilized = true;
      }
      const rawMult = eff.movementMultiplier !== undefined ? eff.movementMultiplier : eff.speedMultiplier;
      if (rawMult != null && Number.isFinite(Number(rawMult))) {
        const m = Number(rawMult);
        if (m <= 0) immobilized = true;
        else mult *= m;
      }
      if (eff.speedBonus != null && Number.isFinite(Number(eff.speedBonus))) {
        bonusFt += Number(eff.speedBonus);
      }
    }

    if (immobilized) return 0;
    return Math.max(0, Math.min(600, Math.round((speed + bonusFt) * mult)));
  }

  function buildConditionLocks(effects) {
    const condApi = getConditionsApi();
    if (condApi && typeof condApi.computeTurnActionModifiers === 'function') {
      const mods = condApi.computeTurnActionModifiers(effects);
      return {
        action: Boolean(mods.disableAction),
        bonusAction: Boolean(mods.disableBonusAction),
        reaction: Boolean(mods.disableReaction),
        immobilized: Boolean(mods.immobilized),
        extraActions: Number(mods.extraActions) || 0,
        reasons: mods.lockingConditions || []
      };
    }
    return {
      action: false,
      bonusAction: false,
      reaction: false,
      immobilized: false,
      extraActions: 0,
      reasons: []
    };
  }

  /**
   * Bir combatant için başlangıç tur kaynakları yapısını oluşturur.
   */
  function createTurnResources(entity = {}, activeEffects = null) {
    const src = (entity && typeof entity === 'object') ? entity : {};
    const effects = Array.isArray(activeEffects)
      ? activeEffects
      : (Array.isArray(src.activeEffects) ? src.activeEffects : []);
    const locks = buildConditionLocks(effects);

    const baseActions = clampInt(src.max_actions ?? src.maxActions, 0, 10, 1);
    const maxActions = clampInt(baseActions + locks.extraActions, 0, 10, 1);
    const maxBonus = clampInt(src.max_bonus_actions ?? src.maxBonusActions, 0, 10, 1);
    const maxReactions = clampInt(src.max_reactions ?? src.maxReactions, 0, 10, 1);
    const extraMax = clampInt(src.extra_attacks ?? src.extraAttacks, 1, 10, 1);
    const speed = computeEffectiveTurnSpeed(src, effects);
    const overrides = normalizeCommonActionOverrides(src.common_action_overrides ?? src.commonActionOverrides);

    return {
      action: { current: locks.action ? 0 : maxActions, max: maxActions },
      bonusAction: { current: locks.bonusAction ? 0 : maxBonus, max: maxBonus },
      reaction: { current: locks.reaction ? 0 : maxReactions, max: maxReactions },
      movement: { current: locks.immobilized ? 0 : speed, max: speed },
      extraAttacks: { remaining: 0, max: extraMax, usedMainAttack: false },
      commonActionOverrides: overrides,
      conditionLocks: {
        action: locks.action,
        bonusAction: locks.bonusAction,
        reaction: locks.reaction,
        immobilized: locks.immobilized,
        reasons: locks.reasons
      }
    };
  }

  /**
   * Tur ortasında condition eklendiğinde veya silindiğinde mevcut harcanmış kaynakları sıfırlamadan
   * kilitleri, hız limitini ve Haste ekstra aksiyonlarını canlı günceller.
   */
  function syncTurnResourcesWithConditions(turnResources, entity = {}, activeEffects = null) {
    if (!turnResources || typeof turnResources !== 'object') return createTurnResources(entity, activeEffects);
    const src = (entity && typeof entity === 'object') ? entity : {};
    const effects = Array.isArray(activeEffects)
      ? activeEffects
      : (Array.isArray(src.activeEffects) ? src.activeEffects : []);
    const locks = buildConditionLocks(effects);

    const baseActions = clampInt(src.max_actions ?? src.maxActions, 0, 10, 1);
    const targetMaxActions = clampInt(baseActions + locks.extraActions, 0, 10, 1);
    const prevMaxActions = Number(turnResources.action?.max) || baseActions;
    const actionDelta = targetMaxActions - prevMaxActions;

    if (!turnResources.action) turnResources.action = { current: targetMaxActions, max: targetMaxActions };
    turnResources.action.max = targetMaxActions;
    if (locks.action) {
      turnResources.action.current = 0;
      if (turnResources.extraAttacks) turnResources.extraAttacks.remaining = 0;
    } else if (actionDelta > 0) {
      turnResources.action.current = Math.min(targetMaxActions, (Number(turnResources.action.current) || 0) + actionDelta);
    } else {
      turnResources.action.current = Math.min(targetMaxActions, Number(turnResources.action.current) || 0);
    }

    if (turnResources.bonusAction) {
      if (locks.bonusAction) turnResources.bonusAction.current = 0;
      else turnResources.bonusAction.current = Math.min(turnResources.bonusAction.max || 1, Number(turnResources.bonusAction.current) || 0);
    }
    if (turnResources.reaction) {
      if (locks.reaction) turnResources.reaction.current = 0;
      else turnResources.reaction.current = Math.min(turnResources.reaction.max || 1, Number(turnResources.reaction.current) || 0);
    }

    const newMaxSpeed = computeEffectiveTurnSpeed(src, effects);
    if (!turnResources.movement) turnResources.movement = { current: newMaxSpeed, max: newMaxSpeed };
    const oldMaxSpeed = Number(turnResources.movement.max) || 0;
    const oldCurrSpeed = Number(turnResources.movement.current) || 0;
    turnResources.movement.max = newMaxSpeed;
    if (locks.immobilized || newMaxSpeed <= 0) {
      turnResources.movement.current = 0;
    } else if (newMaxSpeed > oldMaxSpeed) {
      turnResources.movement.current = Math.min(newMaxSpeed, oldCurrSpeed + (newMaxSpeed - oldMaxSpeed));
    } else {
      turnResources.movement.current = Math.min(newMaxSpeed, oldCurrSpeed);
    }

    turnResources.conditionLocks = {
      action: locks.action,
      bonusAction: locks.bonusAction,
      reaction: locks.reaction,
      immobilized: locks.immobilized,
      reasons: locks.reasons
    };
    return turnResources;
  }

  /**
   * Combatant'ın kendi sırası geldiğinde tüm tur kaynaklarını maksimum değerlerine sıfırlar.
   */
  function resetTurnResources(combatant, entity = null) {
    if (!combatant || typeof combatant !== 'object') return null;
    const src = entity || combatant;
    const effects = entity?.activeEffects ?? combatant.activeEffects ?? [];
    const fresh = createTurnResources({
      ...combatant,
      ...src,
      common_action_overrides:
        src.common_action_overrides ??
        src.commonActionOverrides ??
        combatant.common_action_overrides ??
        combatant.turnResources?.commonActionOverrides
    }, effects);
    combatant.turnResources = fresh;
    return fresh;
  }

  /**
   * Bu aksiyonun Extra Attack zincirini tetikleyip tetikleyemeyeceğini veya ekstra saldırı hakkından
   * harcanıp harcanamayacağını belirler (sadece Ana El / Menzilli / Fiziksel silah saldırıları).
   */
  function isWeaponAttackEligibleForExtraAttack(actionMeta = {}) {
    if (!actionMeta || typeof actionMeta !== 'object') return false;
    const cost = normalizeActionCost(actionMeta.actionCost);
    if (cost !== 'action') return false;
    if (actionMeta.isOffHandAttack || actionMeta.isWeaponAbility || actionMeta.isCommonAction) {
      return false;
    }
    if (actionMeta.isWeaponAutoAction) return true;
    const nature = actionMeta.actionNature || 'damage';
    return actionMeta.attackType === 'physical' && nature === 'damage' && !actionMeta.consumesSpellSlot;
  }

  function getPoolKeyForCost(costType) {
    if (costType === 'bonus_action') return 'bonusAction';
    if (costType === 'reaction') return 'reaction';
    if (costType === 'action') return 'action';
    return null;
  }

  function resolveEffectiveMetaCost(turnResources, actionMeta = {}) {
    if (actionMeta.isCommonAction && actionMeta.commonActionId && actionMeta.actionCost == null) {
      return getEffectiveCommonActionCost(actionMeta.commonActionId, turnResources);
    }
    return normalizeActionCost(actionMeta.actionCost);
  }

  /**
   * Aksiyon harcamadan önce kaynak uygunluğunu ve gerekirse DM Override durumunu değerlendirir.
   */
  function evaluateActionSpend(turnResources, actionMeta = {}, options = {}) {
    const isDm = Boolean(options.isDm);
    const strictRules = options.strictRules !== false;
    const costType = resolveEffectiveMetaCost(turnResources, actionMeta);

    if (!turnResources || typeof turnResources !== 'object') {
      return {
        allowed: true,
        requiresOverride: false,
        usedExtraAttack: false,
        costType,
        reason: '',
        reasonCode: null
      };
    }

    if (costType === 'free') {
      return {
        allowed: true,
        requiresOverride: false,
        usedExtraAttack: false,
        costType: 'free',
        reason: '',
        reasonCode: null
      };
    }

    const poolKey = getPoolKeyForCost(costType);
    const locks = turnResources.conditionLocks || null;
    const isPoolLockedByCondition = Boolean(poolKey && locks && locks[poolKey]);
    if (isPoolLockedByCondition) {
      const lockLabels = Array.isArray(locks.reasons) && locks.reasons.length > 0
        ? locks.reasons.map(r => r.label).join(', ')
        : 'Durum Etkisi';
      if (!strictRules) {
        return {
          allowed: true,
          requiresOverride: false,
          conditionLocked: false,
          usedExtraAttack: false,
          costType,
          reason: '',
          reasonCode: null
        };
      }
      if (isDm) {
        return {
          allowed: true,
          requiresOverride: true,
          conditionLocked: true,
          usedExtraAttack: false,
          costType,
          reason: `Durum Kilidi (${lockLabels}) — DM Override`,
          reasonCode: 'condition_locked'
        };
      }
      return {
        allowed: false,
        requiresOverride: false,
        conditionLocked: true,
        usedExtraAttack: false,
        costType,
        reason: `Durum Etkisi ile Kilitli (${lockLabels})`,
        reasonCode: 'condition_locked'
      };
    }

    const extraEligible = isWeaponAttackEligibleForExtraAttack({ ...actionMeta, actionCost: costType });
    const extraRemain = Number(turnResources.extraAttacks?.remaining) || 0;
    if (costType === 'action' && extraEligible && extraRemain > 0) {
      return {
        allowed: true,
        requiresOverride: false,
        usedExtraAttack: true,
        costType: 'action',
        reason: '',
        reasonCode: null
      };
    }

    const currentVal = poolKey ? (Number(turnResources[poolKey]?.current) || 0) : 0;
    if (currentVal > 0) {
      return {
        allowed: true,
        requiresOverride: false,
        usedExtraAttack: false,
        costType,
        reason: '',
        reasonCode: null
      };
    }

    const reasonByCost = {
      action: 'Aksiyon gerekli',
      bonus_action: 'Bonus Aksiyon gerekli',
      reaction: 'Tepki gerekli'
    };
    const codeByCost = {
      action: 'no_action',
      bonus_action: 'no_bonus_action',
      reaction: 'no_reaction'
    };

    if (!strictRules) {
      return {
        allowed: true,
        requiresOverride: false,
        usedExtraAttack: false,
        costType,
        reason: '',
        reasonCode: null
      };
    }

    if (isDm) {
      return {
        allowed: true,
        requiresOverride: true,
        usedExtraAttack: false,
        costType,
        reason: reasonByCost[costType] || 'Kaynak tükendi',
        reasonCode: codeByCost[costType] || 'no_resource'
      };
    }

    return {
      allowed: false,
      requiresOverride: false,
      usedExtraAttack: false,
      costType,
      reason: reasonByCost[costType] || 'Kaynak tükendi',
      reasonCode: codeByCost[costType] || 'no_resource'
    };
  }

  /**
   * Kaynak uygunluğuna göre tur kaynağından düşer; uygun silah saldırısında Extra Attack haklarını açar.
   */
  function applyActionSpend(turnResources, actionMeta = {}, options = {}) {
    const evalRes = evaluateActionSpend(turnResources, actionMeta, options);
    if (!evalRes.allowed) {
      return {
        turnResources,
        consumed: false,
        usedExtraAttack: false,
        wasOverride: false,
        costType: evalRes.costType,
        reason: evalRes.reason,
        reasonCode: evalRes.reasonCode
      };
    }

    if (!turnResources || typeof turnResources !== 'object' || evalRes.costType === 'free') {
      return {
        turnResources,
        consumed: false,
        usedExtraAttack: false,
        wasOverride: false,
        costType: evalRes.costType,
        reason: '',
        reasonCode: null
      };
    }

    if (evalRes.usedExtraAttack) {
      turnResources.extraAttacks.remaining = Math.max(0, (Number(turnResources.extraAttacks.remaining) || 0) - 1);
      return {
        turnResources,
        consumed: true,
        usedExtraAttack: true,
        wasOverride: false,
        costType: 'action',
        reason: '',
        reasonCode: null
      };
    }

    const poolKey = getPoolKeyForCost(evalRes.costType);
    const pool = poolKey ? turnResources[poolKey] : null;
    const prevVal = pool ? (Number(pool.current) || 0) : 0;
    if (pool) {
      pool.current = Math.max(0, prevVal - 1);
    }

    const extraEligible = isWeaponAttackEligibleForExtraAttack({ ...actionMeta, actionCost: evalRes.costType });
    if (evalRes.costType === 'action' && prevVal > 0 && extraEligible) {
      const extraMax = Math.max(1, Number(turnResources.extraAttacks?.max) || 1);
      if (extraMax > 1) {
        if (!turnResources.extraAttacks) {
          turnResources.extraAttacks = { remaining: 0, max: extraMax, usedMainAttack: false };
        }
        turnResources.extraAttacks.remaining = (Number(turnResources.extraAttacks.remaining) || 0) + (extraMax - 1);
        turnResources.extraAttacks.usedMainAttack = true;
      }
    }

    return {
      turnResources,
      consumed: true,
      usedExtraAttack: false,
      wasOverride: Boolean(evalRes.requiresOverride),
      costType: evalRes.costType,
      reason: '',
      reasonCode: null
    };
  }

  /**
   * İki konum arasındaki hareket maliyetini (hücre ve feet cinsinden) hesaplar.
   * snapToGrid=true iken D&D 5e Chebyshev (1 hücre = 5 ft); false iken serbest Öklid hesabı kullanır.
   */
  function calculateMovementCost({
    fromX = 0,
    fromY = 0,
    toX = 0,
    toY = 0,
    tokenSize = 50,
    gridSize = 50,
    snapToGrid = false
  } = {}) {
    const gs = Math.max(10, Number(gridSize) || 50);
    const ts = Math.max(10, Number(tokenSize) || 50);
    const fx = Number(fromX) || 0;
    const fy = Number(fromY) || 0;
    const tx = Number(toX) || 0;
    const ty = Number(toY) || 0;
    const distPx = Math.hypot(tx - fx, ty - fy);

    if (snapToGrid) {
      const col1 = Math.floor((fx + ts / 2) / gs);
      const row1 = Math.floor((fy + ts / 2) / gs);
      const col2 = Math.floor((tx + ts / 2) / gs);
      const row2 = Math.floor((ty + ts / 2) / gs);
      const dc = col2 - col1;
      const dr = row2 - row1;
      const cells = Math.max(Math.abs(dc), Math.abs(dr));
      return {
        cells,
        feet: cells * 5,
        distPx,
        dc,
        dr
      };
    }

    if (distPx < 3) {
      return { cells: 0, feet: 0, distPx: 0 };
    }
    const rawCells = distPx / gs;
    const cells = Math.round(rawCells * 10) / 10;
    const feet = Math.round(rawCells * 5);
    return { cells, feet, distPx };
  }

  /**
   * Kalan hareket bütçesi aşıldığında hedef koordinatı bütçe sınırına kenetler.
   */
  function clampMovementDestination({
    fromX = 0,
    fromY = 0,
    toX = 0,
    toY = 0,
    maxFeet = 30,
    tokenSize = 50,
    gridSize = 50,
    snapToGrid = false
  } = {}) {
    const fx = Number(fromX) || 0;
    const fy = Number(fromY) || 0;
    const tx = Number(toX) || 0;
    const ty = Number(toY) || 0;
    const gs = Math.max(10, Number(gridSize) || 50);
    const ts = Math.max(10, Number(tokenSize) || 50);
    const safeMaxFeet = Math.max(0, Number(maxFeet) || 0);

    const cost = calculateMovementCost({ fromX: fx, fromY: fy, toX: tx, toY: ty, tokenSize: ts, gridSize: gs, snapToGrid });
    if (cost.feet <= safeMaxFeet) {
      return {
        x: tx,
        y: ty,
        cells: cost.cells,
        feet: cost.feet,
        exceeded: false
      };
    }

    if (snapToGrid) {
      const maxCells = Math.floor(safeMaxFeet / 5);
      const dc = clampInt(cost.dc, -maxCells, maxCells, 0);
      const dr = clampInt(cost.dr, -maxCells, maxCells, 0);
      if (dc === 0 && dr === 0) {
        return { x: fx, y: fy, cells: 0, feet: 0, exceeded: true };
      }
      const cellSpan = Math.max(1, Math.round(ts / gs));
      let clampedX;
      let clampedY;
      if (cellSpan <= 1) {
        const col1 = Math.floor((fx + ts / 2) / gs);
        const row1 = Math.floor((fy + ts / 2) / gs);
        const tc = Math.max(0, col1 + dc);
        const tr = Math.max(0, row1 + dr);
        clampedX = Math.max(0, Math.round(tc * gs + (gs - ts) / 2));
        clampedY = Math.max(0, Math.round(tr * gs + (gs - ts) / 2));
      } else {
        clampedX = Math.max(0, Math.round(fx + dc * gs));
        clampedY = Math.max(0, Math.round(fy + dr * gs));
      }
      const finalCost = calculateMovementCost({ fromX: fx, fromY: fy, toX: clampedX, toY: clampedY, tokenSize: ts, gridSize: gs, snapToGrid: true });
      return {
        x: clampedX,
        y: clampedY,
        cells: finalCost.cells,
        feet: finalCost.feet,
        exceeded: true
      };
    }

    const dx = tx - fx;
    const dy = ty - fy;
    const dist = Math.hypot(dx, dy) || 1;
    const maxPx = (safeMaxFeet / 5) * gs;
    const clampedX = Math.max(0, Math.round((fx + (dx / dist) * maxPx) * 10) / 10);
    const clampedY = Math.max(0, Math.round((fy + (dy / dist) * maxPx) * 10) / 10);
    const finalCost = calculateMovementCost({ fromX: fx, fromY: fy, toX: clampedX, toY: clampedY, tokenSize: ts, gridSize: gs, snapToGrid: false });
    return {
      x: clampedX,
      y: clampedY,
      cells: finalCost.cells,
      feet: finalCost.feet,
      exceeded: true
    };
  }

  return {
    ACTION_COST_TYPES,
    COMMON_ACTION_IDS,
    COMMON_ACTIONS,
    normalizeActionCost,
    getActionCostLabel,
    normalizeCommonActionOverrides,
    getEffectiveCommonActionCost,
    computeEffectiveTurnSpeed,
    createTurnResources,
    syncTurnResourcesWithConditions,
    resetTurnResources,
    isWeaponAttackEligibleForExtraAttack,
    evaluateActionSpend,
    applyActionSpend,
    calculateMovementCost,
    clampMovementDestination
  };
}));
