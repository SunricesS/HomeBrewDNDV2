/**
 * WebDND BG3 (5e) — Merkezi Ölüm Kurtarma Zarları (Death Saving Throws),
 * Stabilize/Kaldırma ve Kısa / Uzun Dinlenme (Short / Long Rest) Motoru
 * UMD ortak modül: hem Node.js sunucu/test ortamında hem de tarayıcıda çalışır.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.WebDndDeathSavesRest = api;
  }
}(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function () {
  'use strict';

  const DEATH_STATUSES = Object.freeze({
    ALIVE: 'alive',
    DOWNED: 'downed',
    STABILIZED: 'stabilized',
    DEAD: 'dead'
  });

  function getItemEffectsApi() {
    if (typeof globalThis !== 'undefined' && globalThis.WebDndItemEffects) return globalThis.WebDndItemEffects;
    if (typeof window !== 'undefined' && window.WebDndItemEffects) return window.WebDndItemEffects;
    if (typeof require === 'function') {
      try { return require('./item-effects'); } catch (_) {}
    }
    return null;
  }

  const VALID_DEATH_STATUSES = Object.freeze(['alive', 'downed', 'stabilized', 'dead']);

  function clampInt(val, min, max, fallback = min) {
    if (val === undefined || val === null || val === '') return fallback;
    const n = parseInt(val, 10);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }

  function createDefaultDeathSaves(status = DEATH_STATUSES.ALIVE) {
    const safeStatus = VALID_DEATH_STATUSES.includes(status) ? status : DEATH_STATUSES.ALIVE;
    return {
      status: safeStatus,
      successes: safeStatus === DEATH_STATUSES.STABILIZED ? 3 : 0,
      failures: safeStatus === DEATH_STATUSES.DEAD ? 3 : 0
    };
  }

  /**
   * Bir karakter/NPC'nin ölüm zarı kullanıp kullanmadığını belirler.
   * Oyuncular varsayılan TRUE, NPC marker'lar DM açmadıkça varsayılan FALSE döner.
   */
  function shouldUseDeathSaves(entity = {}, isMarker = false) {
    const src = (entity && typeof entity === 'object') ? entity : {};
    if (src.uses_death_saves !== undefined) return Boolean(src.uses_death_saves);
    if (src.usesDeathSaves !== undefined) return Boolean(src.usesDeathSaves);
    return !Boolean(isMarker);
  }

  /**
   * death_saves JSONB nesnesini kanonik `{ status, successes, failures }` yapısına normalleştirir.
   */
  function normalizeDeathSaves(raw = null, currentHp = null, usesDeathSaves = true) {
    const obj = (raw && typeof raw === 'object') ? raw : {};
    let status = VALID_DEATH_STATUSES.includes(obj.status) ? obj.status : DEATH_STATUSES.ALIVE;
    let successes = clampInt(obj.successes, 0, 3, 0);
    let failures = clampInt(obj.failures, 0, 3, 0);

    if (currentHp !== undefined && currentHp !== null && Number.isFinite(Number(currentHp))) {
      const hp = Number(currentHp);
      if (hp > 0) {
        return createDefaultDeathSaves(DEATH_STATUSES.ALIVE);
      }
      if (hp <= 0 && status === DEATH_STATUSES.ALIVE) {
        return usesDeathSaves
          ? { status: DEATH_STATUSES.DOWNED, successes: 0, failures: 0 }
          : { status: DEATH_STATUSES.DEAD, successes: 0, failures: 3 };
      }
    }

    if (status === DEATH_STATUSES.DEAD) {
      failures = 3;
    } else if (status === DEATH_STATUSES.STABILIZED) {
      successes = 3;
    } else if (status === DEATH_STATUSES.ALIVE) {
      successes = 0;
      failures = 0;
    }

    return { status, successes, failures };
  }

  /**
   * 0 HP (downed veya stabilized) durumundaki bir tokene hasar vurulduğunda başarısızlık sayacını artırır.
   * Normal hasar +1, Kritik İsabet veya ≤1 hücre yakın saldırı (auto-crit) +2 failure ekler.
   */
  function applyDamageWhileDowned({ deathSaves = null, isCritical = false, isMeleeAttack = false } = {}) {
    const cur = normalizeDeathSaves(deathSaves, 0, true);
    if (cur.status === DEATH_STATUSES.DEAD) {
      return {
        deathSaves: cur,
        addedFailures: 0,
        becameDead: false,
        brokeStabilized: false
      };
    }

    const addedFailures = (isCritical || isMeleeAttack) ? 2 : 1;
    const nextFailures = Math.min(3, cur.failures + addedFailures);
    const becameDead = nextFailures >= 3;
    const brokeStabilized = cur.status === DEATH_STATUSES.STABILIZED;

    return {
      deathSaves: {
        status: becameDead ? DEATH_STATUSES.DEAD : DEATH_STATUSES.DOWNED,
        successes: becameDead ? 0 : (brokeStabilized ? 0 : cur.successes),
        failures: nextFailures
      },
      addedFailures,
      becameDead,
      brokeStabilized
    };
  }

  /**
   * Hasar sonrası 0 HP'ye düşüşü, Aşırı Hasar (Instant Death) kuralını ve 0 HP'de hasarı değerlendirir.
   */
  function evaluateZeroHpTransition({
    oldHp = 10,
    newHp = 0,
    rawDamageAfterTemp = 0,
    maxHp = 10,
    entity = {},
    isMarker = false,
    currentDeathSaves = null,
    instantDeathEnabled = true,
    isCritical = false,
    isMeleeAttack = false
  } = {}) {
    const usesDS = shouldUseDeathSaves(entity, isMarker);
    const prevDs = normalizeDeathSaves(currentDeathSaves, oldHp, usesDS);
    const prevHp = Number(oldHp) || 0;
    const nextHp = Number(newHp) || 0;
    const dmgAfterTemp = Math.max(0, Number(rawDamageAfterTemp) || 0);
    const maxHpNum = Math.max(1, Number(maxHp) || 10);

    // 1. Hedef canlı kalıyorsa veya ayağa kalktıysa
    if (nextHp > 0) {
      const wasDownOrDead = prevDs.status !== DEATH_STATUSES.ALIVE || prevHp <= 0;
      return {
        deathSaves: createDefaultDeathSaves(DEATH_STATUSES.ALIVE),
        transitioned: wasDownOrDead,
        becameAlive: wasDownOrDead,
        becameDowned: false,
        becameDead: false,
        damageWhileDowned: false,
        instantDeath: false,
        applyConditions: [],
        removeConditions: wasDownOrDead ? ['unconscious'] : [],
        breakConcentration: false
      };
    }

    // 2. Zaten 0 HP'de (downed veya stabilized) iken hasar aldı
    if (prevHp <= 0 && (prevDs.status === DEATH_STATUSES.DOWNED || prevDs.status === DEATH_STATUSES.STABILIZED)) {
      if (dmgAfterTemp <= 0) {
        return {
          deathSaves: prevDs,
          transitioned: false,
          becameAlive: false,
          becameDowned: false,
          becameDead: false,
          damageWhileDowned: false,
          instantDeath: false,
          applyConditions: [],
          removeConditions: [],
          breakConcentration: false
        };
      }
      const dmgRes = applyDamageWhileDowned({ deathSaves: prevDs, isCritical, isMeleeAttack });
      return {
        deathSaves: dmgRes.deathSaves,
        transitioned: true,
        becameAlive: false,
        becameDowned: !dmgRes.becameDead,
        becameDead: dmgRes.becameDead,
        damageWhileDowned: true,
        addedFailures: dmgRes.addedFailures,
        brokeStabilized: dmgRes.brokeStabilized,
        instantDeath: false,
        applyConditions: dmgRes.becameDead ? [] : ['unconscious', 'prone'],
        removeConditions: dmgRes.becameDead ? ['unconscious'] : [],
        breakConcentration: true
      };
    }

    // 3. Pozitif HP'den 0 HP'ye düştü
    if (prevHp > 0 && nextHp <= 0) {
      if (!usesDS) {
        return {
          deathSaves: createDefaultDeathSaves(DEATH_STATUSES.DEAD),
          transitioned: true,
          becameAlive: false,
          becameDowned: false,
          becameDead: true,
          damageWhileDowned: false,
          instantDeath: false,
          cause: 'npc_zero_hp',
          applyConditions: [],
          removeConditions: ['unconscious'],
          breakConcentration: true
        };
      }

      const overflowDamage = Math.max(0, dmgAfterTemp - prevHp);
      if (instantDeathEnabled && overflowDamage >= maxHpNum) {
        return {
          deathSaves: createDefaultDeathSaves(DEATH_STATUSES.DEAD),
          transitioned: true,
          becameAlive: false,
          becameDowned: false,
          becameDead: true,
          damageWhileDowned: false,
          instantDeath: true,
          overflowDamage,
          cause: 'instant_death',
          applyConditions: [],
          removeConditions: ['unconscious'],
          breakConcentration: true
        };
      }

      return {
        deathSaves: createDefaultDeathSaves(DEATH_STATUSES.DOWNED),
        transitioned: true,
        becameAlive: false,
        becameDowned: true,
        becameDead: false,
        damageWhileDowned: false,
        instantDeath: false,
        overflowDamage,
        cause: 'downed',
        applyConditions: ['unconscious', 'prone'],
        removeConditions: [],
        breakConcentration: true
      };
    }

    return {
      deathSaves: prevDs,
      transitioned: false,
      becameAlive: false,
      becameDowned: false,
      becameDead: false,
      damageWhileDowned: false,
      instantDeath: false,
      applyConditions: [],
      removeConditions: [],
      breakConcentration: false
    };
  }

  function hasConditionKey(activeConditions, keyName, effProp) {
    if (!Array.isArray(activeConditions)) return false;
    return activeConditions.some(c => {
      if (!c) return false;
      if (c.key === keyName) return true;
      if (effProp && c.effects && c.effects[effProp]) return true;
      const nm = String(c.label || c.name || '').toLowerCase();
      if (keyName === 'blessed' && (nm.includes('bless') || nm.includes('kutsan'))) return true;
      if (keyName === 'bane' && (nm.includes('bane') || nm.includes('lanetli'))) return true;
      return false;
    });
  }

  /**
   * 5e / BG3 Ölüm Kurtarma Zarı (Death Saving Throw):
   * - 1d20 + Bless (+1d4) - Bane (-1d4) + ekipman savingThrowBonus (temel stat mod eklenmez)
   * - Nat 20: 1 HP ile uyanış
   * - Nat 1: +2 failure
   * - >= 10: +1 success (3 -> stabilized)
   * - <= 9: +1 failure (3 -> dead)
   */
  function rollDeathSavingThrow({
    deathSaves = null,
    activeConditions = [],
    savingThrowBonus = 0,
    rollFn = null,
    fixedD20 = null,
    fixedBlessRoll = null,
    fixedBaneRoll = null
  } = {}) {
    const prev = normalizeDeathSaves(deathSaves, 0, true);
    const rollOne = (min, max) => (typeof rollFn === 'function' ? rollFn(min, max) : (Math.floor(Math.random() * (max - min + 1)) + min));

    const d20 = fixedD20 != null ? clampInt(fixedD20, 1, 20, 10) : rollOne(1, 20);
    const isBlessed = hasConditionKey(activeConditions, 'blessed', 'blessed') || activeConditions?.some?.(c => Boolean(c?.effects?.saveRollDiceBonus));
    const isBaned = hasConditionKey(activeConditions, 'bane', 'bane') || activeConditions?.some?.(c => Boolean(c?.effects?.saveRollDicePenalty));

    const blessRoll = isBlessed ? (fixedBlessRoll != null ? Number(fixedBlessRoll) : rollOne(1, 4)) : 0;
    const baneRoll = isBaned ? (fixedBaneRoll != null ? Number(fixedBaneRoll) : rollOne(1, 4)) : 0;
    const equipBonus = Number(savingThrowBonus) || 0;
    const total = d20 + blessRoll - baneRoll + equipBonus;

    // Natural 20: Anında 1 HP ile uyanır!
    if (d20 === 20) {
      return {
        d20,
        blessRoll,
        baneRoll,
        savingThrowBonus: equipBonus,
        total,
        outcome: 'nat20_revive',
        hpGain: 1,
        deathSaves: createDefaultDeathSaves(DEATH_STATUSES.ALIVE),
        removeUnconscious: true,
        keepProne: true,
        autoEndTurn: false
      };
    }

    // Natural 1: +2 Başarısızlık
    if (d20 === 1) {
      const nextFail = Math.min(3, prev.failures + 2);
      const isDead = nextFail >= 3;
      return {
        d20,
        blessRoll,
        baneRoll,
        savingThrowBonus: equipBonus,
        total,
        outcome: isDead ? 'dead' : 'crit_fail',
        hpGain: 0,
        deathSaves: {
          status: isDead ? DEATH_STATUSES.DEAD : DEATH_STATUSES.DOWNED,
          successes: isDead ? 0 : prev.successes,
          failures: nextFail
        },
        removeUnconscious: isDead,
        keepProne: true,
        autoEndTurn: true
      };
    }

    // Başarı (>= 10)
    if (total >= 10) {
      const nextSucc = Math.min(3, prev.successes + 1);
      const isStabilized = nextSucc >= 3;
      return {
        d20,
        blessRoll,
        baneRoll,
        savingThrowBonus: equipBonus,
        total,
        outcome: isStabilized ? 'stabilized' : 'success',
        hpGain: 0,
        deathSaves: {
          status: isStabilized ? DEATH_STATUSES.STABILIZED : DEATH_STATUSES.DOWNED,
          successes: nextSucc,
          failures: prev.failures
        },
        removeUnconscious: false,
        keepProne: true,
        autoEndTurn: true
      };
    }

    // Başarısızlık (<= 9)
    const nextFail = Math.min(3, prev.failures + 1);
    const isDead = nextFail >= 3;
    return {
      d20,
      blessRoll,
      baneRoll,
      savingThrowBonus: equipBonus,
      total,
      outcome: isDead ? 'dead' : 'failure',
      hpGain: 0,
      deathSaves: {
        status: isDead ? DEATH_STATUSES.DEAD : DEATH_STATUSES.DOWNED,
        successes: isDead ? 0 : prev.successes,
        failures: nextFail
      },
      removeUnconscious: isDead,
      keepProne: true,
      autoEndTurn: true
    };
  }

  /**
   * İyileştirme (Heal / İksir / DM HP ekleme) sonucu ölüm/baygın durumunu günceller.
   * Ölü (`dead`) hedefler `reviveDead: true` olmadıkça normal şifa ile diriltilemez.
   */
  function applyHealingToDeathState({
    oldHp = 0,
    healAmount = 0,
    maxHp = 10,
    deathSaves = null,
    reviveDead = false
  } = {}) {
    const ds = normalizeDeathSaves(deathSaves, oldHp, true);
    const curHp = Math.max(0, Number(oldHp) || 0);
    const safeHeal = Math.max(0, Number(healAmount) || 0);
    const capHp = Math.max(1, Number(maxHp) || 10);

    if (ds.status === DEATH_STATUSES.DEAD && !reviveDead) {
      return {
        allowed: false,
        blockedDead: true,
        newHp: 0,
        deathSaves: ds,
        removeUnconscious: false,
        keepProne: false,
        revived: false
      };
    }

    if (safeHeal > 0 || (reviveDead && (curHp <= 0 || ds.status === DEATH_STATUSES.DEAD))) {
      const gain = safeHeal > 0 ? safeHeal : Math.min(capHp, 10);
      const newHp = Math.min(capHp, curHp + gain);
      const wasDownOrDead = curHp <= 0 || ds.status !== DEATH_STATUSES.ALIVE;
      return {
        allowed: true,
        blockedDead: false,
        newHp,
        deathSaves: createDefaultDeathSaves(DEATH_STATUSES.ALIVE),
        removeUnconscious: wasDownOrDead,
        keepProne: wasDownOrDead,
        revived: wasDownOrDead
      };
    }

    return {
      allowed: true,
      blockedDead: false,
      newHp: curHp,
      deathSaves: ds,
      removeUnconscious: false,
      keepProne: false,
      revived: false
    };
  }

  /**
   * 3. Aşama `Help` aksiyonunu yerde yatan (downed / stabilized) müttefik üzerinde çözer.
   * - `'bg3'` (Varsayılan): Müttefiki 1 HP ile ayağa kaldırır (`alive`, `unconscious` silinir, `prone` kalır).
   * - `'5e_stabilize'`: Müttefiki `0 HP` `stabilized` yapar (`unconscious` kalır).
   */
  function resolveHelpOnDownedAlly({ deathSaves = null, helpMode = 'bg3' } = {}) {
    const mode = helpMode === '5e_stabilize' ? '5e_stabilize' : 'bg3';
    const cur = normalizeDeathSaves(deathSaves, 0, true);
    if (cur.status === DEATH_STATUSES.DEAD) {
      return { allowed: false, mode, newHp: 0, deathSaves: cur, removeUnconscious: false, keepProne: false };
    }
    if (mode === '5e_stabilize') {
      return {
        allowed: true,
        mode,
        newHp: 0,
        deathSaves: { status: DEATH_STATUSES.STABILIZED, successes: 3, failures: cur.failures },
        removeUnconscious: false,
        keepProne: true
      };
    }
    return {
      allowed: true,
      mode: 'bg3',
      newHp: 1,
      deathSaves: createDefaultDeathSaves(DEATH_STATUSES.ALIVE),
      removeUnconscious: true,
      keepProne: true
    };
  }

  function refillSpellSlots(rawSlots = {}, { levels = [1, 2, 3, 4, 5, 6, 7, 8, 9] } = {}) {
    const src = (rawSlots && typeof rawSlots === 'object') ? JSON.parse(JSON.stringify(rawSlots)) : {};
    levels.forEach(lvl => {
      const k = String(lvl);
      const entry = src[k];
      if (entry && typeof entry === 'object') {
        const maxVal = Math.max(0, parseInt(entry.max, 10) || 0);
        src[k] = { max: maxVal, current: maxVal };
        src[`lvl${lvl}`] = maxVal;
        src[`max_lvl${lvl}`] = maxVal;
      } else if (src[`max_lvl${lvl}`] !== undefined || src[`lvl${lvl}`] !== undefined) {
        const maxVal = Math.max(0, parseInt(src[`max_lvl${lvl}`] ?? src[`lvl${lvl}`], 10) || 0);
        src[`lvl${lvl}`] = maxVal;
        src[`max_lvl${lvl}`] = maxVal;
        src[k] = { max: maxVal, current: maxVal };
      }
    });
    return src;
  }

  /**
   * BG3 Kısa Dinlenme (Short Rest) hesaplayıcısı:
   * - Ölü olmayan hedeflere `Math.floor(max_hp / 2)` iyileşme (max_hp'yi aşmaz)
   * - Downed/Stabilized hedefler ayağa kalkar (`alive`, `death_saves` sıfırlanır, `unconscious` kalkar)
   * - Tüm `used_weapon_actions` temizlenir
   * - Warlock Pact slotları (`class_name === 'Warlock'`, seviye 1..5) yenilenir
   * - `short_rests_remaining` 1 azalır
   */
  function computeShortRestOutcome(entity = {}, { isDmOverride = false, combatActive = false, itemsCatalog = [] } = {}) {
    const src = (entity && typeof entity === 'object') ? entity : {};
    const maxHp = Math.max(1, parseInt(src.max_hp ?? src.maxHp ?? 10, 10) || 10);
    const curHp = Math.max(0, parseInt(src.current_hp ?? src.hp_current ?? src.hp ?? maxHp, 10) || 0);
    const maxRests = clampInt(src.max_short_rests ?? src.maxShortRests, 0, 10, 2);
    const remRests = clampInt(src.short_rests_remaining ?? src.shortRestsRemaining, 0, 10, maxRests);
    const ds = normalizeDeathSaves(src.death_saves ?? src.deathSaves, curHp, shouldUseDeathSaves(src, Boolean(src.isMarker)));
    const ieApi = getItemEffectsApi();
    const rawItemUses = src.item_ability_uses ?? src.itemAbilityUses ?? {};

    if (!isDmOverride) {
      if (combatActive) {
        return { allowed: false, reason: 'Savaş devam ederken oyuncular Kısa Dinlenme başlatamaz.' };
      }
      if (remRests <= 0) {
        return { allowed: false, reason: 'Kısa Dinlenme hakkın kalmadı (Uzun Dinlenme gerekli).' };
      }
    }

    const isDead = ds.status === DEATH_STATUSES.DEAD;
    if (isDead) {
      return {
        allowed: true,
        skippedDead: true,
        healedAmount: 0,
        newHp: 0,
        maxHp,
        deathSaves: ds,
        usedWeaponActions: [],
        itemAbilityUses: rawItemUses,
        spellSlots: src.spell_slots || null,
        shortRestsRemaining: remRests,
        maxShortRests: maxRests,
        removeUnconscious: false
      };
    }

    const healPotential = Math.floor(maxHp / 2);
    const newHp = Math.min(maxHp, curHp + healPotential);
    const healedAmount = Math.max(0, newHp - curHp);
    const revived = curHp <= 0 || ds.status !== DEATH_STATUSES.ALIVE;
    const nextRestsRemaining = Math.max(0, remRests - 1);

    const clsLower = String(src.class_name ?? src.className ?? '').trim().toLowerCase();
    const isWarlock = clsLower === 'warlock';
    const nextSlots = isWarlock
      ? refillSpellSlots(src.spell_slots || {}, { levels: [1, 2, 3, 4, 5] })
      : (src.spell_slots || null);
    const nextItemAbilityUses = ieApi?.rechargeItemAbilitiesByRest
      ? ieApi.rechargeItemAbilitiesByRest(rawItemUses, src, itemsCatalog, 'short_rest')
      : rawItemUses;

    return {
      allowed: true,
      skippedDead: false,
      revived,
      healedAmount,
      newHp,
      maxHp,
      deathSaves: createDefaultDeathSaves(DEATH_STATUSES.ALIVE),
      usedWeaponActions: [],
      itemAbilityUses: nextItemAbilityUses,
      spellSlots: nextSlots,
      rechargedWarlockSlots: isWarlock,
      shortRestsRemaining: nextRestsRemaining,
      maxShortRests: maxRests,
      removeUnconscious: revived
    };
  }

  /**
   * BG3 Uzun Dinlenme (Long Rest) hesaplayıcısı:
   * - Ölü olmayanlarda (veya `reviveDead: true` seçildiyse tümünde) `current_hp = max_hp`, `temp_hp = 0`
   * - Tüm `spell_slots` (1..9) tam dolar
   * - `used_weapon_actions` temizlenir, `short_rests_remaining = max_short_rests`
   * - `death_saves` sıfırlanır, `concentration = null`
   * - `locked: true` veya kalıcı işaretli olmayan tüm `activeEffects` temizlenir
   */
  function computeLongRestOutcome(entity = {}, { reviveDead = false, itemsCatalog = [] } = {}) {
    const src = (entity && typeof entity === 'object') ? entity : {};
    const maxHp = Math.max(1, parseInt(src.max_hp ?? src.maxHp ?? 10, 10) || 10);
    const curHp = Math.max(0, parseInt(src.current_hp ?? src.hp_current ?? src.hp ?? maxHp, 10) || 0);
    const maxRests = clampInt(src.max_short_rests ?? src.maxShortRests, 0, 10, 2);
    const ds = normalizeDeathSaves(src.death_saves ?? src.deathSaves, curHp, shouldUseDeathSaves(src, Boolean(src.isMarker)));
    const ieApi = getItemEffectsApi();
    const rawItemUses = src.item_ability_uses ?? src.itemAbilityUses ?? {};

    const isDead = ds.status === DEATH_STATUSES.DEAD;
    if (isDead && !reviveDead) {
      return {
        allowed: true,
        skippedDead: true,
        revived: false,
        newHp: 0,
        tempHp: 0,
        maxHp,
        deathSaves: ds,
        usedWeaponActions: Array.isArray(src.used_weapon_actions) ? [...src.used_weapon_actions] : [],
        itemAbilityUses: rawItemUses,
        spellSlots: src.spell_slots || null,
        shortRestsRemaining: clampInt(src.short_rests_remaining ?? src.shortRestsRemaining, 0, 10, maxRests),
        maxShortRests: maxRests,
        concentration: null,
        remainingConditions: Array.isArray(src.activeEffects || src.active_conditions)
          ? (src.activeEffects || src.active_conditions).filter(e => e && (e.locked || e.permanent))
          : []
      };
    }

    const rawConds = Array.isArray(src.activeEffects)
      ? src.activeEffects
      : (Array.isArray(src.active_conditions) ? src.active_conditions : []);
    const remainingConditions = rawConds.filter(eff => eff && (eff.locked || eff.permanent));
    const clearedConditions = rawConds.filter(eff => eff && !eff.locked && !eff.permanent);
    const nextItemAbilityUses = ieApi?.rechargeItemAbilitiesByRest
      ? ieApi.rechargeItemAbilitiesByRest(rawItemUses, src, itemsCatalog, 'long_rest')
      : {};

    return {
      allowed: true,
      skippedDead: false,
      revived: isDead && Boolean(reviveDead),
      newHp: maxHp,
      tempHp: 0,
      maxHp,
      deathSaves: createDefaultDeathSaves(DEATH_STATUSES.ALIVE),
      usedWeaponActions: [],
      itemAbilityUses: nextItemAbilityUses,
      spellSlots: refillSpellSlots(src.spell_slots || {}),
      shortRestsRemaining: maxRests,
      maxShortRests: maxRests,
      concentration: null,
      remainingConditions,
      clearedConditions
    };
  }

  return {
    DEATH_STATUSES,
    VALID_DEATH_STATUSES,
    createDefaultDeathSaves,
    shouldUseDeathSaves,
    normalizeDeathSaves,
    applyDamageWhileDowned,
    evaluateZeroHpTransition,
    rollDeathSavingThrow,
    applyHealingToDeathState,
    resolveHelpOnDownedAlly,
    refillSpellSlots,
    computeShortRestOutcome,
    computeLongRestOutcome
  };
}));
