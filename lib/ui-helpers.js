/**
 * Shared UMD UI, Toast, Badge & Combat Impact Synchronization Helpers.
 * Works in both Node.js (require) and Browser (window.WebDndUiHelpers).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.WebDndUiHelpers = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DELAYED_VFX_DELIVERY_TYPES = new Set([
    'aoe',
    'ranged_aoe',
    'projectile',
    'explosion',
    'line',
    'cone',
    'cube',
    'sphere',
    'cylinder',
    'circle'
  ]);

  const ROUTINE_COMBAT_TOAST_CATEGORIES = new Set([
    'combat_hit',
    'dot_tick',
    'save_roll',
    'attack_roll',
    'damage_applied'
  ]);

  function resolveImpactDelayMs(deliveryType, hasVfx = true) {
    if (!hasVfx) return 0;
    const norm = String(deliveryType || '').trim().toLowerCase();
    if (DELAYED_VFX_DELIVERY_TYPES.has(norm)) {
      return 200;
    }
    return 40;
  }

  function normalizeImpactTarget(raw = {}) {
    const t = (raw && typeof raw === 'object') ? raw : {};
    const parsedNewHp = t.newHp ?? t.new_hp ?? t.hp ?? t.current_hp;
    const parsedMaxHp = t.maxHp ?? t.max_hp;
    const parsedOldHp = t.oldHp ?? t.old_hp;
    const parsedTempHp = t.tempHp ?? t.temp_hp;

    return {
      targetType: String(t.targetType || t.type || 'marker'),
      targetId: t.targetId != null ? String(t.targetId) : (t.id != null ? String(t.id) : ''),
      damage: Number.isFinite(Number(t.damage)) ? Math.max(0, Number(t.damage)) : 0,
      heal: Number.isFinite(Number(t.heal)) ? Math.max(0, Number(t.heal)) : 0,
      isCritical: Boolean(t.isCritical),
      isMiss: Boolean(t.isMiss),
      missCount: Number.isFinite(Number(t.missCount)) ? Math.max(0, Number(t.missCount)) : 0,
      attackType: t.attackType ? String(t.attackType) : 'physical',
      damageType: t.damageType ? String(t.damageType) : '',
      actionNature: t.actionNature ? String(t.actionNature) : '',
      isImmune: Boolean(t.isImmune),
      newHp: Number.isFinite(Number(parsedNewHp)) ? Number(parsedNewHp) : null,
      maxHp: Number.isFinite(Number(parsedMaxHp)) ? Number(parsedMaxHp) : null,
      tempHp: Number.isFinite(Number(parsedTempHp)) ? Math.max(0, Number(parsedTempHp)) : 0,
      oldHp: Number.isFinite(Number(parsedOldHp)) ? Number(parsedOldHp) : null,
      deathSaves: t.deathSaves || null,
      floatingTexts: (() => {
        const list = Array.isArray(t.floatingTexts) ? t.floatingTexts.filter(Boolean) : [];
        if (list.length === 0 && t.floatingText) list.push(String(t.floatingText));
        return list;
      })(),
      attackOutcomes: Array.isArray(t.attackOutcomes) ? t.attackOutcomes : [],
      impactId: t.impactId ? String(t.impactId) : ''
    };
  }

  function buildCombatImpactBatch(payload = {}) {
    const p = (payload && typeof payload === 'object') ? payload : {};
    const vfx = (p.vfx && typeof p.vfx === 'object') ? p.vfx : null;
    const deliveryType = String(p.deliveryType || (vfx && vfx.kind) || 'melee').trim().toLowerCase();
    const hasExplicitDelay = p.impactDelayMs !== null && p.impactDelayMs !== undefined && p.impactDelayMs !== '' && Number.isFinite(Number(p.impactDelayMs));
    const impactDelayMs = hasExplicitDelay
      ? Math.max(0, Number(p.impactDelayMs))
      : resolveImpactDelayMs(deliveryType, Boolean(vfx) || DELAYED_VFX_DELIVERY_TYPES.has(deliveryType));

    const batchId = p.batchId
      ? String(p.batchId)
      : `cbatch_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    const rawTargets = Array.isArray(p.targets) ? p.targets : [];
    const targets = rawTargets.map(normalizeImpactTarget).filter(t => t.targetId);

    return {
      batchId,
      castBatchId: p.castBatchId ? String(p.castBatchId) : null,
      senderSocketId: p.senderSocketId ? String(p.senderSocketId) : null,
      attackerType: p.attackerType ? String(p.attackerType) : null,
      attackerId: p.attackerId != null ? String(p.attackerId) : null,
      deliveryType,
      actionNature: p.actionNature ? String(p.actionNature) : null,
      consumableType: p.consumableType ? String(p.consumableType) : null,
      impactDelayMs,
      vfx,
      targets,
      timestamp: Number.isFinite(Number(p.timestamp)) ? Number(p.timestamp) : Date.now()
    };
  }

  function truncateBadgeList(items, maxVisible = 3, formatItem = null) {
    const list = Array.isArray(items) ? items : [];
    const limit = Number.isFinite(Number(maxVisible)) ? Math.max(0, Math.floor(Number(maxVisible))) : 3;
    const fmt = typeof formatItem === 'function'
      ? formatItem
      : (it) => {
          if (it && typeof it === 'object') {
            return String(it.name || it.label || it.text || it.key || '').trim();
          }
          return String(it ?? '').trim();
        };

    const visible = list.slice(0, limit);
    const overflowItems = list.slice(limit);
    const overflowCount = overflowItems.length;
    const overflowTooltip = overflowItems.map(fmt).filter(Boolean).join('\n');
    const fullTooltip = list.map(fmt).filter(Boolean).join('\n');

    return {
      visible,
      overflowItems,
      overflowCount,
      overflowTooltip,
      fullTooltip
    };
  }

  function enqueueToastState(queue, entry, options = {}) {
    const list = Array.isArray(queue) ? queue : [];
    const e = (entry && typeof entry === 'object') ? entry : { message: String(entry ?? '') };
    const maxVisible = Number.isFinite(Number(options.maxVisible)) ? Math.max(1, Math.floor(Number(options.maxVisible))) : 3;
    const defaultDurationMs = Number.isFinite(Number(options.defaultDurationMs)) ? Math.max(500, Number(options.defaultDurationMs)) : 2800;
    const now = Number.isFinite(Number(options.now)) ? Number(options.now) : Date.now();
    const durationMs = Number.isFinite(Number(e.durationMs)) ? Math.max(500, Number(e.durationMs)) : defaultDurationMs;

    const active = list
      .filter(item => item && (!Number.isFinite(Number(item.expiresAt)) || Number(item.expiresAt) > now))
      .map(item => ({ ...item }));

    const groupKey = e.groupKey ? String(e.groupKey) : null;
    if (groupKey) {
      const idx = active.findIndex(item => item.groupKey === groupKey);
      if (idx !== -1) {
        const existing = active[idx];
        const updated = {
          ...existing,
          message: e.message !== undefined ? String(e.message) : existing.message,
          html: e.html !== undefined ? Boolean(e.html) : Boolean(existing.html),
          variant: e.variant ? String(e.variant) : (existing.variant || 'info'),
          count: (Number(existing.count) || 1) + 1,
          updatedAt: now,
          expiresAt: now + durationMs
        };
        active.splice(idx, 1);
        active.push(updated);
        return {
          nextQueue: active,
          droppedIds: [],
          updatedExisting: true,
          toast: updated
        };
      }
    }

    const id = e.id
      ? String(e.id)
      : `toast_${now}_${Math.random().toString(36).slice(2, 7)}`;

    const toast = {
      id,
      message: String(e.message ?? ''),
      html: Boolean(e.html),
      variant: e.variant ? String(e.variant) : 'info',
      groupKey,
      count: Number.isFinite(Number(e.count)) ? Math.max(1, Number(e.count)) : 1,
      createdAt: now,
      updatedAt: now,
      expiresAt: now + durationMs
    };

    active.push(toast);
    const droppedIds = [];
    while (active.length > maxVisible) {
      const dropped = active.shift();
      if (dropped && dropped.id) droppedIds.push(dropped.id);
    }

    return {
      nextQueue: active,
      droppedIds,
      updatedExisting: false,
      toast
    };
  }

  function shouldSuppressRoutineCombatToast(category) {
    const cat = String(category || '').trim().toLowerCase();
    if (!cat) return false;
    return ROUTINE_COMBAT_TOAST_CATEGORIES.has(cat);
  }

  return {
    DELAYED_VFX_DELIVERY_TYPES: Array.from(DELAYED_VFX_DELIVERY_TYPES),
    ROUTINE_COMBAT_TOAST_CATEGORIES: Array.from(ROUTINE_COMBAT_TOAST_CATEGORIES),
    resolveImpactDelayMs,
    buildCombatImpactBatch,
    truncateBadgeList,
    enqueueToastState,
    shouldSuppressRoutineCombatToast
  };
}));
