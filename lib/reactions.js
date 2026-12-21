/**
 * WebDND — BG3 (5e) Merkezi Tepki (Reaction) Motoru
 * Opportunity Attack, Shield, Counterspell, Hellish Rebuke ve masayı kilitlemeyen
 * Auto / Ask / Off tercih & bekleme penceresi kuralları.
 * UMD ortak modül: hem Node.js sunucu/test ortamında hem de tarayıcıda çalışır.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.WebDndReactions = api;
  }
}(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function () {
  'use strict';

  function getConditionsApi() {
    if (typeof module === 'object' && typeof require === 'function') {
      try { return require('./conditions'); } catch (_) { return null; }
    }
    return (typeof globalThis !== 'undefined' && globalThis.WebDndConditions)
      || (typeof window !== 'undefined' && window.WebDndConditions)
      || null;
  }

  function getFogMathApi() {
    if (typeof module === 'object' && typeof require === 'function') {
      try { return require('./fog-visibility'); } catch (_) { return null; }
    }
    return (typeof globalThis !== 'undefined' && globalThis.WebDndFogMath)
      || (typeof window !== 'undefined' && window.WebDndFogMath)
      || null;
  }

  function getGameRulesApi() {
    if (typeof module === 'object' && typeof require === 'function') {
      try { return require('./game-rules'); } catch (_) { return null; }
    }
    return (typeof globalThis !== 'undefined' && globalThis.WebDndGameRules)
      || (typeof window !== 'undefined' && window.WebDndGameRules)
      || null;
  }

  const REACTION_PREF_VALUES = Object.freeze(['auto', 'ask', 'off']);
  const GLOBAL_REACTION_MODES = Object.freeze(['interactive', 'auto_only', 'off']);
  const REACTION_TIMEOUT_MS = 10000;

  const REACTIONS_REGISTRY = Object.freeze({
    opportunity_attack: {
      key: 'opportunity_attack',
      label: 'Fırsat Saldırısı',
      englishName: 'Opportunity Attack',
      icon: '⚔️',
      triggerType: 'movement_leave_reach',
      isSpell: false,
      minSpellLevel: 0,
      presetIds: [],
      rangeCells: null,
      description: 'Yakın dövüş erişiminden (Reach) çıkan düşmana 1 Tepki harcayarak yakın silah saldırısı yapar.'
    },
    shield: {
      key: 'shield',
      label: 'Kalkan (Shield)',
      englishName: 'Shield',
      icon: '🛡️',
      triggerType: 'on_attack_hit',
      isSpell: true,
      minSpellLevel: 1,
      presetIds: ['bg3_shield'],
      rangeCells: 0,
      acBonus: 5,
      conditionKey: 'shielded',
      description: 'Sana isabet eden saldırıya (Nat 20 hariç) +5 AC ile tepki verip vuruşu ISKA\'ya çevirir.'
    },
    counterspell: {
      key: 'counterspell',
      label: 'Karşı Büyü (Counterspell)',
      englishName: 'Counterspell',
      icon: '✨',
      triggerType: 'on_enemy_spell_cast',
      isSpell: true,
      minSpellLevel: 3,
      presetIds: ['bg3_counterspell'],
      rangeCells: 12,
      description: '12 hücre (60 ft) içindeki düşman büyüsünü iptal eder (Slot >= Seviye oto iptal, düşükse DC = 10 + Seviye zarı).'
    },
    hellish_rebuke: {
      key: 'hellish_rebuke',
      label: 'Cehennem Azarı (Hellish Rebuke)',
      englishName: 'Hellish Rebuke',
      icon: '🔥',
      triggerType: 'on_damage_taken',
      isSpell: true,
      minSpellLevel: 1,
      presetIds: ['bg3_hellish_rebuke'],
      rangeCells: 12,
      saveAbility: 'DEX',
      halfDamageOnSave: true,
      baseDice: '2d10',
      upcastDicePerLevel: '1d10',
      damageType: 'fire',
      description: 'Sana hasar veren 12 hücre (60 ft) içindeki düşmana 2d10 Ateş hasarı (+1d10/seviye, DEX Save yarı hasar) vurur.'
    }
  });

  const REACTION_KEYS = Object.freeze(Object.keys(REACTIONS_REGISTRY));

  function getDefaultReactionPreferences(isMarker = false) {
    const defVal = isMarker ? 'auto' : 'ask';
    return {
      opportunity_attack: defVal,
      shield: defVal,
      counterspell: defVal,
      hellish_rebuke: defVal
    };
  }

  function normalizeReactionPreferences(raw = null, isMarker = false) {
    const base = getDefaultReactionPreferences(isMarker);
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
    REACTION_KEYS.forEach(k => {
      if (raw[k] !== undefined && raw[k] !== null) {
        const val = String(raw[k]).trim().toLowerCase();
        if (REACTION_PREF_VALUES.includes(val)) {
          base[k] = val;
        }
      }
    });
    return base;
  }

  function resolveEffectiveReactionMode(reactionKey, entityPreferences, globalReactionMode = 'interactive', isMarker = false) {
    const globalMode = GLOBAL_REACTION_MODES.includes(globalReactionMode) ? globalReactionMode : 'interactive';
    if (globalMode === 'off') return 'off';
    const prefs = normalizeReactionPreferences(entityPreferences, isMarker);
    const localMode = prefs[reactionKey] || (isMarker ? 'auto' : 'ask');
    if (globalMode === 'auto_only') {
      return localMode === 'auto' ? 'auto' : 'off';
    }
    return localMode;
  }

  function getAvailableSpellSlotLevels(spellSlots = null, minLevel = 1, maxLevel = 9) {
    if (!spellSlots || typeof spellSlots !== 'object') return [];
    const levels = [];
    const start = Math.max(1, parseInt(minLevel, 10) || 1);
    const end = Math.min(9, parseInt(maxLevel, 10) || 9);
    for (let lvl = start; lvl <= end; lvl++) {
      const objEntry = spellSlots[String(lvl)];
      let cur = 0;
      if (objEntry && typeof objEntry === 'object') {
        cur = Number(objEntry.current) || 0;
      } else if (spellSlots[`lvl${lvl}`] !== undefined) {
        cur = Number(spellSlots[`lvl${lvl}`]) || 0;
      }
      if (cur > 0) levels.push(lvl);
    }
    return levels;
  }

  function inferPresetReactionKey(preset = null) {
    if (!preset || typeof preset !== 'object') return null;
    const explicit = String(preset.reactionKey || preset.reaction_key || preset.dice_pools?._meta?.reactionKey || '').trim().toLowerCase();
    if (REACTIONS_REGISTRY[explicit]) return explicit;
    const id = String(preset.id || '').trim().toLowerCase();
    if (id === 'bg3_shield') return 'shield';
    if (id === 'bg3_counterspell') return 'counterspell';
    if (id === 'bg3_hellish_rebuke') return 'hellish_rebuke';
    const cost = String(preset.actionCost || preset.action_cost || '').trim().toLowerCase();
    const names = [preset.englishName, preset.name, preset.turkishName]
      .filter(Boolean)
      .map(s => String(s).trim().toLowerCase());
    if (cost === 'reaction' || id.startsWith('bg3_')) {
      if (names.some(n => n === 'shield' || n.startsWith('shield ('))) return 'shield';
      if (names.some(n => n.includes('counterspell') || n.includes('karşı büyü'))) return 'counterspell';
      if (names.some(n => n.includes('hellish rebuke') || n.includes('cehennem azarı'))) return 'hellish_rebuke';
    }
    return null;
  }

  function collectEntityAssignedPresetIds(entity = {}) {
    if (!entity || typeof entity !== 'object') return [];
    const raw = [
      ...(Array.isArray(entity.assignedAttacks) ? entity.assignedAttacks : []),
      ...(Array.isArray(entity.presets) ? entity.presets : []),
      ...(Array.isArray(entity.assigned_attacks) ? entity.assigned_attacks : []),
      ...(Array.isArray(entity.known_spells) ? entity.known_spells : [])
    ];
    return Array.from(new Set(raw.filter(Boolean).map(v => (typeof v === 'object' ? String(v.id || '') : String(v))).filter(Boolean)));
  }

  function doesEntityKnowReactionSpell(entity = {}, reactionKey = '', allPresets = []) {
    const def = REACTIONS_REGISTRY[reactionKey];
    if (!def) return false;
    if (!def.isSpell) return true;
    const ids = collectEntityAssignedPresetIds(entity);
    if (ids.length === 0) return false;
    const canonicalIds = new Set(Array.isArray(def.presetIds) ? def.presetIds : []);
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      if (canonicalIds.has(id) || id.toLowerCase() === reactionKey) return true;
      const preset = Array.isArray(allPresets) ? allPresets.find(p => p && String(p.id) === String(id)) : null;
      if (preset && inferPresetReactionKey(preset) === reactionKey) return true;
    }
    return false;
  }

  function getAvailableReactionsForEntity(entity = {}, allPresets = []) {
    return REACTION_KEYS
      .filter(k => doesEntityKnowReactionSpell(entity, k, allPresets))
      .map(k => REACTIONS_REGISTRY[k]);
  }

  function hasReactionBlockingCondition(activeEffects = [], deathSaves = null, currentHp = null) {
    const dsStatus = deathSaves?.status ? String(deathSaves.status).toLowerCase() : null;
    if (dsStatus && ['dead', 'downed', 'stabilized'].includes(dsStatus)) {
      return { blocked: true, reason: `Durum engeli (${dsStatus})`, blockingKeys: [dsStatus] };
    }
    if (currentHp !== null && currentHp !== undefined && Number.isFinite(Number(currentHp)) && Number(currentHp) <= 0) {
      return { blocked: true, reason: '0 HP durumunda tepki kullanılamaz', blockingKeys: ['zero_hp'] };
    }
    const list = Array.isArray(activeEffects) ? activeEffects : [];
    const blockingKeys = [];
    const condApi = getConditionsApi();

    for (let i = 0; i < list.length; i++) {
      const eff = list[i];
      if (!eff) continue;
      const key = eff.key || (condApi?.resolveConditionKey ? condApi.resolveConditionKey(eff) : null);
      const flags = eff.effects || {};
      const isBlockingKey = ['dead', 'downed', 'unconscious', 'incapacitated', 'lethargic', 'stunned', 'paralyzed', 'dazed'].includes(key);
      if (isBlockingKey || flags.noReaction || flags.noActions || flags.stunned || flags.paralyzed || flags.incapacitated || flags.unconscious || flags.dazed) {
        blockingKeys.push(key || eff.label || eff.name || 'blocked');
      }
    }

    if (blockingKeys.length > 0) {
      return {
        blocked: true,
        reason: `Durum kilidi nedeniyle tepki kullanılamaz (${blockingKeys.join(', ')})`,
        blockingKeys
      };
    }
    return { blocked: false, reason: null, blockingKeys: [] };
  }

  function isTargetInvisible(targetEffects = []) {
    if (!Array.isArray(targetEffects)) return false;
    const condApi = getConditionsApi();
    return targetEffects.some(eff => {
      if (!eff) return false;
      const key = eff.key || (condApi?.resolveConditionKey ? condApi.resolveConditionKey(eff) : null);
      return Boolean(key === 'invisible' || key === 'greater_invisible' || eff.effects?.invisible || eff.effects?.greaterInvisible);
    });
  }

  function canUseReaction({
    combatActive = true,
    turnResources = null,
    activeEffects = [],
    deathSaves = null,
    currentHp = null,
    entity = {},
    isMarker = false,
    reactionKey = 'opportunity_attack',
    triggerTargetEffects = [],
    hasLineOfSight = true,
    allPresets = [],
    isDmOverride = false
  } = {}) {
    const def = REACTIONS_REGISTRY[reactionKey];
    if (!def) {
      return { allowed: false, reason: 'Bilinmeyen tepki anahtarı', reasonCode: 'invalid_reaction', availableSlotLevels: [] };
    }
    if (!combatActive && !isDmOverride) {
      return { allowed: false, reason: 'Tepkiler yalnızca aktif savaşta kullanılabilir', reasonCode: 'combat_inactive', availableSlotLevels: [] };
    }

    const condBlock = hasReactionBlockingCondition(activeEffects, deathSaves, currentHp);
    if (condBlock.blocked && !isDmOverride) {
      return { allowed: false, reason: condBlock.reason, reasonCode: 'condition_locked', availableSlotLevels: [] };
    }

    const curReact = turnResources ? (Number(turnResources.reaction?.current) || 0) : 1;
    if (curReact < 1 && !isDmOverride) {
      return { allowed: false, reason: 'Bu tur Tepki (Reaction) hakkın kalmadı', reasonCode: 'no_reaction', availableSlotLevels: [] };
    }

    if (!hasLineOfSight && !isDmOverride) {
      return { allowed: false, reason: 'Görüş hattı (Line of Sight) duvarla kapalı', reasonCode: 'no_los', availableSlotLevels: [] };
    }
    if (reactionKey !== 'shield' && isTargetInvisible(triggerTargetEffects) && !isDmOverride) {
      return { allowed: false, reason: 'Görünmez (Invisible) hedefe tepki verilemez', reasonCode: 'target_invisible', availableSlotLevels: [] };
    }

    if (def.isSpell) {
      const knows = doesEntityKnowReactionSpell(entity, reactionKey, allPresets);
      if (!knows && !isDmOverride) {
        return { allowed: false, reason: `${def.label} büyüsü karakter listesinde yok`, reasonCode: 'spell_not_known', availableSlotLevels: [] };
      }
      const slots = getAvailableSpellSlotLevels(entity?.spell_slots || entity?.spellSlots, def.minSpellLevel);
      if (slots.length === 0 && !isDmOverride) {
        return { allowed: false, reason: `Seviye ${def.minSpellLevel}+ büyü slotu kalmadı`, reasonCode: 'no_spell_slot', availableSlotLevels: [] };
      }
      return {
        allowed: true,
        reason: '',
        reasonCode: null,
        availableSlotLevels: slots.length > 0 ? slots : [def.minSpellLevel]
      };
    }

    return { allowed: true, reason: '', reasonCode: null, availableSlotLevels: [] };
  }

  function unwrapWeaponObject(candidate, bg3Items = []) {
    if (!candidate || typeof candidate !== 'object') return null;
    const inner = (candidate.item && typeof candidate.item === 'object') ? candidate.item : null;
    const lookupKeys = [
      candidate.itemId,
      candidate.itemSlug,
      candidate.slug,
      candidate.id,
      inner?.id,
      inner?.slug
    ].filter(Boolean).map(v => String(v));
    const catalog = (Array.isArray(bg3Items) && lookupKeys.length > 0)
      ? bg3Items.find(b => b && (lookupKeys.includes(String(b.id || '')) || lookupKeys.includes(String(b.slug || ''))))
      : null;
    const mergedWeaponData = candidate.weapon_data || inner?.weapon_data || catalog?.weapon_data || null;
    return {
      ...(catalog || {}),
      ...(inner || {}),
      ...candidate,
      ...(mergedWeaponData ? { weapon_data: mergedWeaponData } : {})
    };
  }

  function resolveMainHandWeapon(entity = {}, bg3Items = []) {
    const eq = entity?.equipment;
    const eqWeapons = entity?.equippedWeapons;
    if (eqWeapons?.mainHand && typeof eqWeapons.mainHand === 'object') {
      return unwrapWeaponObject(eqWeapons.mainHand, bg3Items);
    }
    const rawMh = eq?.mainHand;
    if (!rawMh) return null;
    if (typeof rawMh === 'object') {
      return unwrapWeaponObject(rawMh, bg3Items);
    }
    const mhKey = String(rawMh);
    const inv = Array.isArray(entity?.inventory) ? entity.inventory : [];
    const fromInv = inv.find(it => {
      if (!it || typeof it !== 'object') return false;
      const inner = (it.item && typeof it.item === 'object') ? it.item : null;
      return (
        String(it.invId || '') === mhKey ||
        String(it.id || '') === mhKey ||
        String(it.itemId || '') === mhKey ||
        String(it.itemSlug || it.slug || '') === mhKey ||
        (inner && (String(inner.id || '') === mhKey || String(inner.slug || '') === mhKey))
      );
    });
    if (fromInv) {
      return unwrapWeaponObject(fromInv, bg3Items);
    }
    if (Array.isArray(bg3Items) && bg3Items.length > 0) {
      const fromCatalog = bg3Items.find(b => b && (String(b.id || '') === mhKey || String(b.slug || '') === mhKey));
      if (fromCatalog) return fromCatalog;
    }
    const gr = getGameRulesApi();
    if (gr && typeof gr.calculateEffectiveStats === 'function') {
      try {
        const eff = gr.calculateEffectiveStats(entity, Array.isArray(bg3Items) ? bg3Items : []);
        return eff?.equippedWeapons?.mainHand ? unwrapWeaponObject(eff.equippedWeapons.mainHand, bg3Items) : null;
      } catch (_) {
        return null;
      }
    }
    return null;
  }

  function getEntityMeleeReachCells(entity = {}, bg3Items = []) {
    const mh = resolveMainHandWeapon(entity, bg3Items);
    if (!mh) return 1;
    const w = mh.weapon_data || mh.item?.weapon_data || mh;
    const rawProps = Array.isArray(w.properties)
      ? w.properties
      : (Array.isArray(mh.properties) ? mh.properties : (Array.isArray(mh.item?.properties) ? mh.item.properties : []));
    const props = rawProps.map(p => String(p).toLowerCase());
    const cat = String(w.category || mh.weaponRangeType || '').toLowerCase();
    const isRangedOnly = Boolean(cat === 'ranged' || (props.includes('ammunition') && !props.includes('thrown')));
    if (isRangedOnly) return 1; // Unarmed strike reach when holding bow/crossbow
    const extraReach = Number(w.extraReachCells ?? mh.extraReachCells ?? 0);
    if (props.includes('reach') || extraReach > 0) {
      return 1 + (extraReach > 0 ? extraReach : 1);
    }
    if (cat === 'melee' && Number(w.rangeNormal) >= 2) {
      return Math.max(2, Number(w.rangeNormal));
    }
    return 1;
  }

  function isEntityAlliedToPlayers(entity = {}, isMarker = false) {
    if (!entity || typeof entity !== 'object') return !isMarker;
    if (!isMarker) {
      const pSide = String(entity.faction || entity.disposition || entity.team || '').trim().toLowerCase();
      if (entity.isEnemy === true || pSide === 'enemy' || pSide === 'hostile') return false;
      return true;
    }
    if (entity.isAlly === true || entity.ally === true || entity.isFriendly === true) return true;
    if (entity.isEnemy === true || entity.hostile === true) return false;
    const mSide = String(entity.faction || entity.disposition || entity.team || entity.allegiance || '').trim().toLowerCase();
    if (['ally', 'allied', 'friendly', 'party', 'player', 'companion'].includes(mSide)) return true;
    return false;
  }

  function areEntitiesHostile(entityA = {}, isMarkerA = false, entityB = {}, isMarkerB = false) {
    if (!entityA || !entityB) return false;
    if (entityA.role === 'dm' || entityB.role === 'dm') return false;
    if (isMarkerA && entityA.objectType && entityA.objectType !== 'creature') return false;
    if (isMarkerB && entityB.objectType && entityB.objectType !== 'creature') return false;
    const allyA = isEntityAlliedToPlayers(entityA, Boolean(isMarkerA));
    const allyB = isEntityAlliedToPlayers(entityB, Boolean(isMarkerB));
    return allyA !== allyB;
  }

  function normalizePos(pos = {}) {
    const x = Number(pos.x) || 0;
    const y = Number(pos.y) || 0;
    const size = Math.max(10, Number(pos.size) || 50);
    return { x, y, size, cx: x + size / 2, cy: y + size / 2 };
  }

  function computeTokenDistanceCells(posA = {}, posB = {}, { gridSize = 50, snapToGrid = false } = {}) {
    const gs = Math.max(10, Number(gridSize) || 50);
    const a = normalizePos(posA);
    const b = normalizePos(posB);
    const altA = Number(posA.altitude) || 0;
    const altB = Number(posB.altitude) || 0;
    const verticalCells = Math.abs(altA - altB) / 5;

    let horizontalCells = 0;
    if (snapToGrid) {
      const pad = Math.min(4, gs * 0.08);
      const aColMin = Math.floor((a.x + pad) / gs);
      const aColMax = Math.floor((a.x + a.size - pad) / gs);
      const aRowMin = Math.floor((a.y + pad) / gs);
      const aRowMax = Math.floor((a.y + a.size - pad) / gs);

      const bColMin = Math.floor((b.x + pad) / gs);
      const bColMax = Math.floor((b.x + b.size - pad) / gs);
      const bRowMin = Math.floor((b.y + pad) / gs);
      const bRowMax = Math.floor((b.y + b.size - pad) / gs);

      const dc = Math.max(0, bColMin - aColMax, aColMin - bColMax);
      const dr = Math.max(0, bRowMin - aRowMax, aRowMin - bRowMax);
      horizontalCells = Math.max(dc, dr);
    } else {
      const centerDist = Math.hypot(a.cx - b.cx, a.cy - b.cy);
      const edgePx = Math.max(0, centerDist - (a.size + b.size) / 2);
      horizontalCells = Math.round((edgePx / gs) * 1000) / 1000;
    }

    if (verticalCells === 0) return horizontalCells;
    return Math.round(Math.hypot(horizontalCells, verticalCells) * 1000) / 1000;
  }

  function isWithinMeleeReach(posA, posB, reachCells = 1, { gridSize = 50, snapToGrid = false } = {}) {
    const dist = computeTokenDistanceCells(posA, posB, { gridSize, snapToGrid });
    const reach = Math.max(1, Number(reachCells) || 1);
    const hasVertical = Math.abs((Number(posA?.altitude) || 0) - (Number(posB?.altitude) || 0)) > 0;
    if (snapToGrid && !hasVertical) {
      return dist <= reach;
    }
    if (snapToGrid && hasVertical) {
      return dist <= reach + 0.5;
    }
    const maxFreeformEdgeGap = (reach - 1) * 1.42 + 0.52;
    return dist <= maxFreeformEdgeGap;
  }

  function isMoverDisengaged(moverEffects = []) {
    if (!Array.isArray(moverEffects)) return false;
    return moverEffects.some(e => e && (e.id === 'bg3_ca_disengaged' || e.key === 'disengaged' || Boolean(e.effects?.disengaged)));
  }

  function evaluateOpportunityAttackTrigger({
    moverEffects = [],
    startPos,
    endPos,
    reactorEntity = {},
    reactorEffects = [],
    reactorDeathSaves = null,
    reactorCurrentHp = null,
    reactorTurnResources = null,
    reactorPos,
    reactorIsMarker = true,
    isEnemy = true,
    forcedMovement = false,
    dmFreeMove = false,
    combatActive = true,
    gridSize = 50,
    snapToGrid = false,
    walls = [],
    interiors = [],
    viewerPositions = [],
    bg3Items = [],
    hasLineOfSightOverride = null
  } = {}) {
    if (!combatActive || !isEnemy || forcedMovement || dmFreeMove) {
      return { triggered: false, reason: 'İstisna / Savaş dışı' };
    }
    if (!startPos || !endPos || !reactorPos) {
      return { triggered: false, reason: 'Konum eksik' };
    }
    if (isMoverDisengaged(moverEffects)) {
      return { triggered: false, reason: 'Hedef Disengaged durumunda' };
    }

    const reachCells = getEntityMeleeReachCells(reactorEntity, bg3Items);
    const opts = { gridSize, snapToGrid };
    const startedInReach = isWithinMeleeReach(reactorPos, startPos, reachCells, opts);
    const endedInReach = isWithinMeleeReach(reactorPos, endPos, reachCells, opts);

    if (!startedInReach || endedInReach) {
      return {
        triggered: false,
        reason: !startedInReach ? 'Başlangıçta erişim dışında' : 'Hâlâ erişim içinde',
        reachCells,
        startedInReach,
        endedInReach
      };
    }

    let hasLoS = true;
    if (typeof hasLineOfSightOverride === 'boolean') {
      hasLoS = hasLineOfSightOverride;
    } else {
      const fogApi = getFogMathApi();
      const rNorm = normalizePos(reactorPos);
      const sNorm = normalizePos(startPos);
      if (fogApi && typeof fogApi.hasLineOfSight === 'function' && ((walls && walls.length > 0) || (interiors && interiors.length > 0))) {
        hasLoS = fogApi.hasLineOfSight(rNorm.cx, rNorm.cy, sNorm.cx, sNorm.cy, walls, interiors, viewerPositions);
      }
    }

    const elig = canUseReaction({
      combatActive,
      turnResources: reactorTurnResources,
      activeEffects: reactorEffects,
      deathSaves: reactorDeathSaves,
      currentHp: reactorCurrentHp,
      entity: reactorEntity,
      isMarker: reactorIsMarker,
      reactionKey: 'opportunity_attack',
      triggerTargetEffects: moverEffects,
      hasLineOfSight: hasLoS
    });

    if (!elig.allowed) {
      return { triggered: false, reason: elig.reason, reasonCode: elig.reasonCode, reachCells };
    }

    return {
      triggered: true,
      reactionKey: 'opportunity_attack',
      reachCells,
      startDistCells: computeTokenDistanceCells(reactorPos, startPos, opts),
      endDistCells: computeTokenDistanceCells(reactorPos, endPos, opts)
    };
  }

  function findOpportunityAttackCandidates({
    moverCombatant,
    moverEffects = [],
    startPos,
    endPos,
    combatants = [],
    getCombatantContext,
    forcedMovement = false,
    dmFreeMove = false,
    combatActive = true,
    gridSize = 50,
    snapToGrid = false,
    walls = [],
    interiors = [],
    viewerPositions = [],
    bg3Items = []
  } = {}) {
    if (!combatActive || forcedMovement || dmFreeMove || !moverCombatant || isMoverDisengaged(moverEffects)) {
      return [];
    }
    const candidates = [];
    const moverIsMarker = Boolean(moverCombatant.isMarker);
    const moverObjType = moverCombatant.objectType || 'creature';
    if (moverIsMarker && moverObjType !== 'creature') return [];

    const moverCtx = typeof getCombatantContext === 'function' ? getCombatantContext(moverCombatant) : null;
    const moverEntity = { ...(moverCombatant || {}), ...(moverCtx?.entity || {}) };

    for (let i = 0; i < combatants.length; i++) {
      const c = combatants[i];
      if (!c || String(c.id) === String(moverCombatant.id)) continue;
      if (c.isMarker && (c.objectType || 'creature') !== 'creature') continue;

      const ctx = typeof getCombatantContext === 'function' ? getCombatantContext(c) : null;
      if (!ctx || !ctx.pos) continue;

      const reactorEntityMerged = { ...(c || {}), ...(ctx.entity || {}) };
      const isEnemy = areEntitiesHostile(reactorEntityMerged, Boolean(c.isMarker), moverEntity, moverIsMarker);
      if (!isEnemy) continue;

      const evalRes = evaluateOpportunityAttackTrigger({
        moverEffects,
        startPos,
        endPos,
        reactorEntity: ctx.entity || c,
        reactorEffects: ctx.activeEffects || c.activeEffects || [],
        reactorDeathSaves: ctx.deathSaves || c.deathSaves || null,
        reactorCurrentHp: ctx.currentHp ?? c.hpCurrent ?? null,
        reactorTurnResources: c.turnResources || ctx.turnResources || null,
        reactorPos: ctx.pos,
        reactorIsMarker: Boolean(c.isMarker),
        isEnemy: true,
        forcedMovement,
        dmFreeMove,
        combatActive,
        gridSize,
        snapToGrid,
        walls,
        interiors,
        viewerPositions,
        bg3Items
      });

      if (evalRes.triggered) {
        candidates.push({
          combatant: c,
          reactorType: c.isMarker ? 'marker' : 'character',
          reactorId: c.isMarker ? c.id : (c.characterId || c.id),
          reactorName: c.name || ctx.entity?.name || 'Savaşçı',
          reactorPos: ctx.pos,
          reachCells: evalRes.reachCells,
          startDistCells: evalRes.startDistCells,
          endDistCells: evalRes.endDistCells
        });
      }
    }
    return candidates;
  }

  function evaluateShieldReactionTrigger({
    hitRoll = 10,
    modifiedRoll = 15,
    targetAC = 14,
    isCritical = false,
    isAutoHit = false,
    defenderEntity = {},
    defenderEffects = [],
    defenderDeathSaves = null,
    defenderCurrentHp = null,
    defenderTurnResources = null,
    defenderIsMarker = false,
    hasLineOfSight = true,
    combatActive = true,
    allPresets = [],
    isDmOverride = false
  } = {}) {
    const rawD20 = Number(hitRoll);
    const total = Number(modifiedRoll);
    const ac = Number(targetAC) || 10;

    if (isAutoHit) {
      return { triggered: false, reason: 'Otomatik isabet Shield ile engellenemez', reasonCode: 'auto_hit' };
    }
    if (isCritical || rawD20 === 20) {
      return { triggered: false, reason: 'Natural 20 kritik isabet Shield ile engellenemez', reasonCode: 'nat20_crit' };
    }
    if (total < ac) {
      return { triggered: false, reason: 'Saldırı zaten ıskaladı', reasonCode: 'already_miss' };
    }
    // Akıllı tetikleyici: +5 AC bile vuruşu ıskalatmıyorsa boşuna pencere açma
    if (total >= ac + 5) {
      return { triggered: false, reason: `Saldırı sonucu (${total}) Kalkan AC değerini (${ac + 5}) aşıyor`, reasonCode: 'overkill_ac' };
    }

    const condApi = getConditionsApi();
    const alreadyShielded = Array.isArray(defenderEffects) && defenderEffects.some(e => {
      const k = e?.key || (condApi?.resolveConditionKey ? condApi.resolveConditionKey(e) : null);
      return k === 'shielded' || Boolean(e?.effects?.shielded);
    });
    if (alreadyShielded) {
      return { triggered: false, reason: 'Kalkan (+5 AC) zaten aktif', reasonCode: 'already_shielded' };
    }

    const elig = canUseReaction({
      combatActive,
      turnResources: defenderTurnResources,
      activeEffects: defenderEffects,
      deathSaves: defenderDeathSaves,
      currentHp: defenderCurrentHp,
      entity: defenderEntity,
      isMarker: defenderIsMarker,
      reactionKey: 'shield',
      hasLineOfSight,
      allPresets,
      isDmOverride
    });

    if (!elig.allowed) {
      return { triggered: false, reason: elig.reason, reasonCode: elig.reasonCode };
    }

    return {
      triggered: true,
      reactionKey: 'shield',
      currentAC: ac,
      shieldedAC: ac + 5,
      attackTotal: total,
      hitRoll: rawD20,
      availableSlotLevels: elig.availableSlotLevels
    };
  }

  function evaluateCounterspellTrigger({
    incomingSpellLevel = 0,
    isSpell = false,
    casterEffects = [],
    reactorEntity = {},
    reactorEffects = [],
    reactorDeathSaves = null,
    reactorCurrentHp = null,
    reactorTurnResources = null,
    reactorIsMarker = false,
    distanceCells = 1,
    hasLineOfSight = true,
    combatActive = true,
    allPresets = [],
    isDmOverride = false
  } = {}) {
    const lvl = parseInt(incomingSpellLevel, 10) || 0;
    if (!isSpell || lvl < 1) {
      return { triggered: false, reason: 'Yalnızca Seviye 1+ büyülere Counterspell atılabilir', reasonCode: 'not_spell' };
    }
    const dist = distanceCells != null && Number.isFinite(Number(distanceCells)) ? Number(distanceCells) : 1;
    if (dist > 12.5 && !isDmOverride) {
      return { triggered: false, reason: 'Karşı Büyü menzili (12 hücre / 60 ft) dışında', reasonCode: 'out_of_range' };
    }

    const elig = canUseReaction({
      combatActive,
      turnResources: reactorTurnResources,
      activeEffects: reactorEffects,
      deathSaves: reactorDeathSaves,
      currentHp: reactorCurrentHp,
      entity: reactorEntity,
      isMarker: reactorIsMarker,
      reactionKey: 'counterspell',
      triggerTargetEffects: casterEffects,
      hasLineOfSight,
      allPresets,
      isDmOverride
    });

    if (!elig.allowed) {
      return { triggered: false, reason: elig.reason, reasonCode: elig.reasonCode };
    }

    return {
      triggered: true,
      reactionKey: 'counterspell',
      incomingSpellLevel: lvl,
      dc: 10 + lvl,
      availableSlotLevels: elig.availableSlotLevels
    };
  }

  function resolveCounterspellOutcome({
    counterspellSlotLevel = 3,
    incomingSpellLevel = 1,
    spellcastingAbilityMod = 0,
    activeConditions = [],
    rollFn = null,
    fixedD20 = null,
    fixedBlessRoll = null,
    fixedBaneRoll = null
  } = {}) {
    const slotLvl = Math.max(3, parseInt(counterspellSlotLevel, 10) || 3);
    const incLvl = Math.max(1, parseInt(incomingSpellLevel, 10) || 1);
    const dc = 10 + incLvl;

    if (slotLvl >= incLvl) {
      return {
        autoSuccess: true,
        countered: true,
        slotLevel: slotLvl,
        incomingSpellLevel: incLvl,
        dc,
        d20: null,
        spellcastingMod: Number(spellcastingAbilityMod) || 0,
        blessRoll: 0,
        baneRoll: 0,
        total: null
      };
    }

    const rollOne = (min, max) => (typeof rollFn === 'function' ? rollFn(min, max) : (Math.floor(Math.random() * (max - min + 1)) + min));
    const d20 = fixedD20 != null ? Number(fixedD20) : rollOne(1, 20);
    const conds = Array.isArray(activeConditions) ? activeConditions : [];
    const hasBless = conds.some(c => c && (c.key === 'blessed' || c.effects?.blessed));
    const hasBane = conds.some(c => c && (c.key === 'bane' || c.effects?.bane));
    const blessRoll = hasBless ? (fixedBlessRoll != null ? Number(fixedBlessRoll) : rollOne(1, 4)) : 0;
    const baneRoll = hasBane ? (fixedBaneRoll != null ? Number(fixedBaneRoll) : rollOne(1, 4)) : 0;
    const mod = Number(spellcastingAbilityMod) || 0;
    const total = d20 + mod + blessRoll - baneRoll;

    return {
      autoSuccess: false,
      countered: total >= dc,
      slotLevel: slotLvl,
      incomingSpellLevel: incLvl,
      dc,
      d20,
      spellcastingMod: mod,
      blessRoll,
      baneRoll,
      total
    };
  }

  function evaluateHellishRebukeTrigger({
    damageTaken = 0,
    defenderHpAfter = 1,
    defenderEntity = {},
    defenderEffects = [],
    defenderDeathSaves = null,
    defenderTurnResources = null,
    defenderIsMarker = false,
    attackerEffects = [],
    distanceCells = 1,
    hasLineOfSight = true,
    combatActive = true,
    allPresets = [],
    isDmOverride = false
  } = {}) {
    if (Number(damageTaken) <= 0) {
      return { triggered: false, reason: 'Hasar alınmadığı için tetiklenmez', reasonCode: 'no_damage' };
    }
    if (Number(defenderHpAfter) <= 0 || (defenderDeathSaves && defenderDeathSaves.status && defenderDeathSaves.status !== 'alive')) {
      return { triggered: false, reason: '0 HP / baygın veya ölü hedefler tepki veremez', reasonCode: 'not_alive' };
    }
    const dist = distanceCells != null && Number.isFinite(Number(distanceCells)) ? Number(distanceCells) : 1;
    if (dist > 12.5 && !isDmOverride) {
      return { triggered: false, reason: 'Cehennem Azarı menzili (12 hücre / 60 ft) dışında', reasonCode: 'out_of_range' };
    }

    const elig = canUseReaction({
      combatActive,
      turnResources: defenderTurnResources,
      activeEffects: defenderEffects,
      deathSaves: defenderDeathSaves,
      currentHp: defenderHpAfter,
      entity: defenderEntity,
      isMarker: defenderIsMarker,
      reactionKey: 'hellish_rebuke',
      triggerTargetEffects: attackerEffects,
      hasLineOfSight,
      allPresets,
      isDmOverride
    });

    if (!elig.allowed) {
      return { triggered: false, reason: elig.reason, reasonCode: elig.reasonCode };
    }

    return {
      triggered: true,
      reactionKey: 'hellish_rebuke',
      availableSlotLevels: elig.availableSlotLevels
    };
  }

  function resolveHellishRebukeOutcome({
    slotLevel = 1,
    spellSaveDC = 13,
    targetDexSaveMod = 0,
    targetEffects = [],
    targetResistances = [],
    targetVulnerabilities = [],
    targetImmunities = [],
    rollFn = null,
    fixedDiceRolls = null,
    fixedSaveRoll = null
  } = {}) {
    const lvl = Math.max(1, Math.min(9, parseInt(slotLevel, 10) || 1));
    const diceCount = 2 + (lvl - 1);
    const rollOne = (min, max) => (typeof rollFn === 'function' ? rollFn(min, max) : (Math.floor(Math.random() * (max - min + 1)) + min));

    const diceRolls = [];
    for (let i = 0; i < diceCount; i++) {
      const val = Array.isArray(fixedDiceRolls) && fixedDiceRolls[i] != null
        ? Number(fixedDiceRolls[i])
        : rollOne(1, 10);
      diceRolls.push(val);
    }
    const rawFireDamage = diceRolls.reduce((s, v) => s + v, 0);

    const condApi = getConditionsApi();
    const saveEval = condApi?.evaluateSavingThrow
      ? condApi.evaluateSavingThrow({ targetEffects, ability: 'dex', rollFn })
      : { autoFail: false, netAdvantage: false, netDisadvantage: false, bonusTotal: 0 };

    let saveRoll = 0;
    let saveTotal = 0;
    let savePassed = false;
    if (!saveEval.autoFail) {
      if (fixedSaveRoll != null) {
        saveRoll = Number(fixedSaveRoll);
      } else if (saveEval.netAdvantage) {
        saveRoll = Math.max(rollOne(1, 20), rollOne(1, 20));
      } else if (saveEval.netDisadvantage) {
        saveRoll = Math.min(rollOne(1, 20), rollOne(1, 20));
      } else {
        saveRoll = rollOne(1, 20);
      }
      saveTotal = saveRoll + (Number(targetDexSaveMod) || 0) + (Number(saveEval.bonusTotal) || 0);
      savePassed = saveTotal >= (Number(spellSaveDC) || 10);
    }

    const damageBeforeDefense = savePassed ? Math.floor(rawFireDamage / 2) : rawFireDamage;

    const normList = arr => (Array.isArray(arr) ? arr.map(x => String(x || '').trim().toLowerCase()) : []);
    const effs = Array.isArray(targetEffects) ? targetEffects : [];
    const isImmune = normList(targetImmunities).includes('fire') || normList(targetImmunities).includes('ateş') || effs.some(e => e?.effects?.immune_fire);
    const isRes = normList(targetResistances).includes('fire') || normList(targetResistances).includes('ateş') || effs.some(e => e?.effects?.resist_fire);
    const isVuln = normList(targetVulnerabilities).includes('fire') || normList(targetVulnerabilities).includes('ateş') || effs.some(e => e?.effects?.vuln_fire);

    let finalDamage = damageBeforeDefense;
    if (isImmune) {
      finalDamage = 0;
    } else if (isVuln && !isRes) {
      finalDamage = damageBeforeDefense * 2;
    } else if (isRes && !isVuln) {
      finalDamage = Math.floor(damageBeforeDefense / 2);
    }

    return {
      slotLevel: lvl,
      diceCount,
      diceRolls,
      rawFireDamage,
      saveRoll,
      saveTotal,
      spellSaveDC: Number(spellSaveDC) || 10,
      savePassed,
      autoFail: Boolean(saveEval.autoFail),
      damageBeforeDefense,
      finalDamage,
      isImmune,
      isResistant: Boolean(isRes && !isVuln),
      isVulnerable: Boolean(isVuln && !isRes)
    };
  }

  return {
    REACTION_PREF_VALUES,
    GLOBAL_REACTION_MODES,
    REACTION_TIMEOUT_MS,
    REACTIONS_REGISTRY,
    REACTION_KEYS,
    getDefaultReactionPreferences,
    normalizeReactionPreferences,
    resolveEffectiveReactionMode,
    getAvailableSpellSlotLevels,
    inferPresetReactionKey,
    doesEntityKnowReactionSpell,
    getAvailableReactionsForEntity,
    hasReactionBlockingCondition,
    isTargetInvisible,
    canUseReaction,
    resolveMainHandWeapon,
    getEntityMeleeReachCells,
    isEntityAlliedToPlayers,
    areEntitiesHostile,
    computeTokenDistanceCells,
    isWithinMeleeReach,
    isMoverDisengaged,
    evaluateOpportunityAttackTrigger,
    findOpportunityAttackCandidates,
    evaluateShieldReactionTrigger,
    evaluateCounterspellTrigger,
    resolveCounterspellOutcome,
    evaluateHellishRebukeTrigger,
    resolveHellishRebukeOutcome
  };
}));
