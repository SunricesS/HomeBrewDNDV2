const crypto = require('crypto');
const {
  clampNumber,
  isUuid,
  createEmptyBg3Equipment,
  addBg3ItemToInventory,
  equipBg3Item,
  normalizeBg3ItemRecord,
  buildBg3ItemDbPayload,
  normalizeBg3NpcRecord,
  buildBg3NpcDbPayload,
  normalizePresetTargeting,
  normalizePresetUpcast
} = require('../lib/game-rules');
const { normalizeActionCost } = require('../lib/action-economy');
const { inferPresetReactionKey } = require('../lib/reactions');
const { normalizeSkillEffects } = require('../lib/item-effects');
const {
  normNameKey,
  validateAndNormalizeBundle
} = require('../lib/content-importer');
const { buildAttackPresetDbRecord } = require('./presets');
const { COMPREHENSIVE_ATTACK_PRESETS } = require('../data/bg3-presets');
const {
  broadcastBg3ItemsToClients,
  broadcastAttackPresetsToClients,
  broadcastTokenPresetsToClients,
  upsertBg3ItemSafe,
  upsertAttackPresetSafe
} = require('./item-visibility');

const VALID_CONFLICT_POLICIES = ['reuse', 'overwrite', 'duplicate'];

function normalizeConflictPolicy(raw) {
  const val = String(raw || '').trim().toLowerCase();
  return VALID_CONFLICT_POLICIES.includes(val) ? val : 'reuse';
}

function generateUuid() {
  if (typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : ((r & 0x3) | 0x8);
    return v.toString(16);
  });
}

function isSelectedEntry(entryKey, selectedKeys) {
  if (!selectedKeys) return true;
  if (Array.isArray(selectedKeys)) {
    return selectedKeys.includes(entryKey);
  }
  if (typeof selectedKeys === 'object') {
    const cat = entryKey.startsWith('item_')
      ? selectedKeys.items
      : (entryKey.startsWith('preset_') ? selectedKeys.presets : selectedKeys.npcs);
    if (!Array.isArray(cat)) return true;
    return cat.includes(entryKey);
  }
  return true;
}

function collectExistingLookupMaps(state) {
  const itemsList = Array.isArray(state.bg3Items) ? state.bg3Items : [];
  const itemByName = new Map();
  itemsList.forEach(it => {
    if (!it || !it.name) return;
    const k = normNameKey(it.name);
    if (k && !itemByName.has(k)) itemByName.set(k, it);
    if (it.slug) {
      const sk = normNameKey(it.slug);
      if (sk && !itemByName.has(sk)) itemByName.set(sk, it);
    }
  });

  const basePresets = Array.isArray(state.attackPresets) && state.attackPresets.length > 0
    ? state.attackPresets
    : COMPREHENSIVE_ATTACK_PRESETS;
  const presetByName = new Map();
  const addPresetKey = (keyStr, preset) => {
    const k = normNameKey(keyStr);
    if (k && !presetByName.has(k)) presetByName.set(k, preset);
  };
  basePresets.forEach(p => {
    if (!p) return;
    addPresetKey(p.name, p);
    addPresetKey(p.turkishName, p);
    addPresetKey(p.englishName, p);
    addPresetKey(p.id, p);
  });
  // Ensure wiki spells are always resolvable by name even if state.attackPresets was partial
  COMPREHENSIVE_ATTACK_PRESETS.forEach(p => {
    if (!p) return;
    addPresetKey(p.name, p);
    addPresetKey(p.turkishName, p);
    addPresetKey(p.englishName, p);
    addPresetKey(p.id, p);
  });

  const npcList = Array.isArray(state.tokenPresets) ? state.tokenPresets : [];
  const npcByName = new Map();
  npcList.forEach(n => {
    if (!n || !n.name) return;
    const k = normNameKey(n.name);
    if (k && !npcByName.has(k)) npcByName.set(k, n);
  });

  return { itemByName, presetByName, npcByName };
}

function computeResolutionStatus(hasErrors, conflictExisting, policy) {
  if (hasErrors) return { status: 'error', resolutionAction: 'error' };
  if (!conflictExisting) return { status: 'new', resolutionAction: 'create' };
  return { status: 'conflict', resolutionAction: policy };
}

function createContentImporterService({ io, supabase, state }) {
  function verifyDmAuthorized({ socketId = null, role = null, isDm = undefined } = {}) {
    const normRole = String(role || '').trim().toLowerCase();
    if (normRole === 'player' || isDm === false) {
      return { ok: false, error: 'This action is restricted to the DM.' };
    }
    if (socketId && state.players && state.players[socketId]) {
      if (state.players[socketId].role !== 'dm') {
        return { ok: false, error: 'This action is restricted to the DM.' };
      }
      return { ok: true };
    }
    if (socketId && state.dmSocketId && socketId === state.dmSocketId) {
      return { ok: true };
    }
    if (normRole === 'dm' || isDm === true) {
      return { ok: true };
    }
    return { ok: false, error: 'DM identity could not be verified. This action is restricted to the DM.' };
  }

  function analyzeImportBundle({ bundle, conflictPolicy = 'reuse', selectedKeys = null }) {
    const policy = normalizeConflictPolicy(conflictPolicy);
    const validation = validateAndNormalizeBundle(bundle);
    const { itemByName, presetByName, npcByName } = collectExistingLookupMaps(state);

    const bundleItemByName = new Map();
    const analyzedItems = validation.items.map(entry => {
      const selected = isSelectedEntry(entry.key, selectedKeys);
      const nameKey = normNameKey(entry.normalized?.name || entry.rawName);
      const conflictExisting = nameKey ? (itemByName.get(nameKey) || null) : null;
      const { status, resolutionAction } = computeResolutionStatus(entry.errors.length > 0, conflictExisting, policy);

      if (selected && entry.errors.length === 0 && nameKey && !bundleItemByName.has(nameKey)) {
        bundleItemByName.set(nameKey, entry);
      }

      return {
        ...entry,
        selected,
        status,
        resolutionAction,
        conflictWith: conflictExisting ? { id: conflictExisting.id, name: conflictExisting.name } : null
      };
    });

    const bundlePresetByName = new Map();
    const analyzedPresets = validation.presets.map(entry => {
      const selected = isSelectedEntry(entry.key, selectedKeys);
      const nameKey = normNameKey(entry.normalized?.name || entry.rawName);
      const conflictExisting = nameKey ? (presetByName.get(nameKey) || null) : null;
      const { status, resolutionAction } = computeResolutionStatus(entry.errors.length > 0, conflictExisting, policy);

      if (selected && entry.errors.length === 0 && nameKey && !bundlePresetByName.has(nameKey)) {
        bundlePresetByName.set(nameKey, entry);
      }

      return {
        ...entry,
        selected,
        status,
        resolutionAction,
        conflictWith: conflictExisting ? { id: conflictExisting.id, name: conflictExisting.name } : null
      };
    });

    // Eşyaların grantedAbilities[].presetName ve parşömen (consumable_data.presetName) referanslarını çözümle
    analyzedItems.forEach(itemEntry => {
      const abilities = itemEntry.normalized?.item_effects?.grantedAbilities || [];
      const scrollPresetName = itemEntry.normalized?.item_type === 'consumable'
        ? (itemEntry.normalized?.consumable_data?.presetName || '')
        : '';
      if (abilities.length === 0 && !scrollPresetName) return;
      const abilityRefs = [];
      const pushRef = (labelName, presetName, inlineObj = null, warnText = null) => {
        if (!presetName) return;
        const lk = normNameKey(presetName);
        if (lk && bundlePresetByName.has(lk)) {
          const bPreset = bundlePresetByName.get(lk);
          abilityRefs.push({ abilityName: labelName, presetName, resolved: true, source: 'bundle', matchedId: bPreset.key, matchedName: bPreset.rawName, hasInlinePreset: Boolean(inlineObj) });
        } else if (lk && presetByName.has(lk)) {
          const exPreset = presetByName.get(lk);
          abilityRefs.push({ abilityName: labelName, presetName, resolved: true, source: 'existing', matchedId: exPreset.id, matchedName: exPreset.name, hasInlinePreset: Boolean(inlineObj) });
        } else {
          if (!inlineObj && warnText) itemEntry.warnings.push(warnText);
          abilityRefs.push({ abilityName: labelName, presetName, resolved: false, source: inlineObj ? 'inline' : null, matchedId: null, matchedName: null, hasInlinePreset: Boolean(inlineObj) });
        }
      };
      abilities.forEach(ab => pushRef(ab?.name, ab?.presetName, ab?.inlinePreset, `Item ability spell "${ab?.presetName}" was not found in the bundle or library.`));
      if (scrollPresetName) {
        pushRef(itemEntry.normalized.name, scrollPresetName, itemEntry.normalized?.consumable_data?.inlinePreset, `Scroll spell "${scrollPresetName}" was not found in the bundle or library.`);
      }
      if (abilityRefs.length > 0) {
        itemEntry.references = { ...(itemEntry.references || {}), abilities: abilityRefs };
      }
    });

    const analyzedNpcs = validation.npcs.map(entry => {
      const selected = isSelectedEntry(entry.key, selectedKeys);
      const nameKey = normNameKey(entry.normalized?.name || entry.rawName);
      const conflictExisting = nameKey ? (npcByName.get(nameKey) || null) : null;
      const { status, resolutionAction } = computeResolutionStatus(entry.errors.length > 0, conflictExisting, policy);

      const extraWarnings = [...entry.warnings];
      const eqRefs = [];
      const invRefs = [];
      const presetRefs = [];

      const resolveItemRef = (itemName, slot = null) => {
        const lk = normNameKey(itemName);
        if (lk && bundleItemByName.has(lk)) {
          const bEntry = bundleItemByName.get(lk);
          return { name: itemName, slot, resolved: true, source: 'bundle', matchedId: bEntry.key, matchedName: bEntry.rawName };
        }
        if (lk && itemByName.has(lk)) {
          const exItem = itemByName.get(lk);
          return { name: itemName, slot, resolved: true, source: 'existing', matchedId: exItem.id, matchedName: exItem.name };
        }
        extraWarnings.push(`Item "${itemName}" was not found in the bundle or library.`);
        return { name: itemName, slot, resolved: false, source: null, matchedId: null, matchedName: null };
      };

      Object.entries(entry.meta?.equipByName || {}).forEach(([slot, itemName]) => {
        eqRefs.push(resolveItemRef(itemName, slot));
      });
      (entry.meta?.inventoryByName || []).forEach(invObj => {
        const ref = resolveItemRef(invObj.name, null);
        invRefs.push({ ...ref, quantity: invObj.quantity || 1 });
      });

      (entry.meta?.presetNames || []).forEach(pName => {
        const lk = normNameKey(pName);
        if (lk && bundlePresetByName.has(lk)) {
          const bPreset = bundlePresetByName.get(lk);
          presetRefs.push({ name: pName, resolved: true, source: 'bundle', matchedId: bPreset.key, matchedName: bPreset.rawName });
        } else if (lk && presetByName.has(lk)) {
          const exPreset = presetByName.get(lk);
          presetRefs.push({ name: pName, resolved: true, source: 'existing', matchedId: exPreset.id, matchedName: exPreset.name });
        } else {
          extraWarnings.push(`Spell/preset "${pName}" was not found in the bundle or library.`);
          presetRefs.push({ name: pName, resolved: false, source: null, matchedId: null, matchedName: null });
        }
      });

      return {
        ...entry,
        selected,
        status,
        resolutionAction,
        conflictWith: conflictExisting ? { id: conflictExisting.id, name: conflictExisting.name } : null,
        warnings: extraWarnings,
        references: {
          equipment: eqRefs,
          inventory: invRefs,
          presets: presetRefs
        }
      };
    });

    const selectedAll = [
      ...analyzedItems.filter(x => x.selected),
      ...analyzedPresets.filter(x => x.selected),
      ...analyzedNpcs.filter(x => x.selected)
    ];

    const blockingErrors = [];
    if (validation.parseError) blockingErrors.push(validation.parseError);
    selectedAll.forEach(entry => {
      entry.errors.forEach(e => blockingErrors.push(`[${entry.rawName}] ${e}`));
    });
    if (selectedAll.length === 0 && !validation.parseError) {
      blockingErrors.push('No valid selected entries to import.');
    }

    const combinedWarnings = [];
    if (Array.isArray(validation.warnings)) {
      validation.warnings.forEach(w => {
        if (!combinedWarnings.includes(w)) combinedWarnings.push(w);
      });
    }
    selectedAll.forEach(entry => {
      entry.warnings.forEach(w => {
        const tagged = `[${entry.rawName}] ${w}`;
        if (!combinedWarnings.includes(tagged)) combinedWarnings.push(tagged);
      });
    });

    return {
      ok: blockingErrors.length === 0,
      parseError: validation.parseError,
      conflictPolicy: policy,
      canImport: blockingErrors.length === 0 && selectedAll.length > 0,
      items: analyzedItems,
      presets: analyzedPresets,
      npcs: analyzedNpcs,
      errors: blockingErrors,
      warnings: combinedWarnings,
      summary: {
        totalCount: analyzedItems.length + analyzedPresets.length + analyzedNpcs.length,
        selectedCount: selectedAll.length,
        itemCount: analyzedItems.filter(x => x.selected).length,
        presetCount: analyzedPresets.filter(x => x.selected).length,
        npcCount: analyzedNpcs.filter(x => x.selected).length,
        newCount: selectedAll.filter(x => x.status === 'new').length,
        conflictCount: selectedAll.filter(x => x.status === 'conflict').length,
        errorCount: blockingErrors.length,
        warningCount: combinedWarnings.length
      }
    };
  }

  function buildPresetEntityForSave(normPreset, presetId) {
    const targeting = normalizePresetTargeting(normPreset);
    const upcast = normalizePresetUpcast(normPreset);
    const baseSpellLevel = Number.isFinite(Number(normPreset.baseSpellLevel)) ? Number(normPreset.baseSpellLevel) : upcast.baseSpellLevel;
    const isPlayerVisible = typeof normPreset.is_player_visible === 'boolean'
      ? normPreset.is_player_visible
      : (typeof normPreset.isPlayerVisible === 'boolean' ? normPreset.isPlayerVisible : false);
    return {
      ...normPreset,
      id: presetId,
      name: String(normPreset.name || 'Spell / Action').trim().slice(0, 85),
      is_player_visible: isPlayerVisible,
      englishName: normPreset.englishName || '',
      turkishName: normPreset.turkishName || '',
      school: normPreset.school || '',
      iconUrl: normPreset.iconUrl || '',
      stat: String(normPreset.stat || 'STR').toUpperCase(),
      saveStat: normPreset.saveStat || normPreset.saveAbility || '',
      attackType: normPreset.attackType === 'spell' ? 'spell' : 'physical',
      physicalDamageType: normPreset.physicalDamageType || 'slashing',
      actionNature: normPreset.actionNature || 'damage',
      subNature: normPreset.subNature || normPreset.actionNature || 'damage',
      actionCost: normalizeActionCost(normPreset.actionCost),
      reactionKey: normPreset.reactionKey || inferPresetReactionKey(normPreset) || null,
      requiresConcentration: Boolean(normPreset.requiresConcentration),
      appliedConditions: Array.isArray(normPreset.appliedConditions) ? normPreset.appliedConditions : [],
      statusEffectsToApply: Array.isArray(normPreset.statusEffectsToApply) ? normPreset.statusEffectsToApply : [],
      healPool: normPreset.healPool || null,
      healTarget: normPreset.healTarget || 'self',
      lifestealPercent: clampNumber(Number(normPreset.lifestealPercent) || 0, 0, 100),
      isSpell: Boolean(upcast.isSpell || normPreset.isSpell),
      consumesSpellSlot: normPreset.consumesSpellSlot !== undefined ? Boolean(normPreset.consumesSpellSlot) : upcast.consumesSpellSlot,
      spellLevel: baseSpellLevel,
      baseSpellLevel,
      upcastScaling: upcast.upcastScaling,
      slotScaling: (normPreset.slotScaling && typeof normPreset.slotScaling === 'object') ? normPreset.slotScaling : {},
      dicePools: normPreset.dicePools || { phys: {}, elem1: {}, elem2: {} },
      skillEffects: normalizeSkillEffects(normPreset.skillEffects || normPreset.dicePools?._meta?.skillEffects || {}),
      halfDamageOnMiss: Boolean(normPreset.halfDamageOnMiss),
      autoHit: Boolean(normPreset.autoHit),
      extraDamage: Number.isFinite(Number(normPreset.extraDamage)) ? Number(normPreset.extraDamage) : 0,
      attackCount: clampNumber(Number(normPreset.attackCount) || 1, 1, 20),
      ...targeting,
      rangeCells: Number.isFinite(Number(normPreset.rangeCells)) ? Number(normPreset.rangeCells) : 12,
      deliveryType: normPreset.deliveryType || (targeting.isAoe ? 'ranged_aoe' : 'normal'),
      dashWidth: Number.isFinite(Number(normPreset.dashWidth)) ? Number(normPreset.dashWidth) : 50,
      pushCells: Number.isFinite(Number(normPreset.pushCells)) ? Number(normPreset.pushCells) : 0,
      pullCells: Number.isFinite(Number(normPreset.pullCells)) ? Number(normPreset.pullCells) : 0,
      spawnTerrainConfig: normPreset.spawnTerrainConfig || null,
      spawnTokenConfig: normPreset.spawnTokenConfig || null,
      description: String(normPreset.description || '').slice(0, 600)
    };
  }

  async function importBundle({ bundle, conflictPolicy = 'reuse', dryRun = true, selectedKeys = null, itemVisibilityOverrides = null, presetVisibilityOverrides = null }) {
    const analysis = analyzeImportBundle({ bundle, conflictPolicy, selectedKeys });
    if (dryRun) {
      return {
        success: true,
        dryRun: true,
        ...analysis
      };
    }

    if (!analysis.canImport) {
      return {
        success: false,
        dryRun: false,
        statusCode: 400,
        error: analysis.errors[0] || 'Import cancelled due to validation error.',
        ...analysis
      };
    }

    const policy = analysis.conflictPolicy;
    const { itemByName, presetByName, npcByName } = collectExistingLookupMaps(state);
    if (!Array.isArray(state.bg3Items)) state.bg3Items = [];
    if (!Array.isArray(state.attackPresets)) state.attackPresets = [];
    if (!Array.isArray(state.tokenPresets)) state.tokenPresets = [];

    const importedItemByName = new Map();
    const importedPresetByName = new Map();
    const importedItems = [];
    const importedPresets = [];
    const importedNpcs = [];

    // 1. ADIM: EŞYALAR (bg3_items)
    for (const entry of analysis.items) {
      if (!entry.selected) continue;
      const nameKey = normNameKey(entry.normalized.name);
      const existing = entry.conflictWith ? itemByName.get(nameKey) : null;

      if (existing && policy === 'reuse') {
        importedItemByName.set(nameKey, existing);
        importedItems.push({ ...existing, action: 'reused' });
        continue;
      }

      let targetUuid = generateUuid();
      let targetSlug = targetUuid;
      if (existing && policy === 'overwrite') {
        targetUuid = isUuid(existing.dbId) ? existing.dbId : (isUuid(existing.id) ? existing.id : generateUuid());
        targetSlug = existing.slug || targetUuid;
      }

      const overrideVis = (itemVisibilityOverrides && typeof itemVisibilityOverrides === 'object' && typeof itemVisibilityOverrides[entry.key] === 'boolean')
        ? itemVisibilityOverrides[entry.key]
        : undefined;

      let savedItem = normalizeBg3ItemRecord({
        ...entry.normalized,
        ...(overrideVis !== undefined ? { is_player_visible: overrideVis } : {}),
        id: existing && policy === 'overwrite' ? (existing.id || targetUuid) : targetUuid,
        dbId: targetUuid,
        slug: targetSlug
      });
      if (entry.normalized?.armor_data?.baseAC === 0 && savedItem?.armor_data) {
        savedItem.armor_data.baseAC = 0;
      }

      if (supabase) {
        const { data, error } = await upsertBg3ItemSafe(supabase, savedItem, { isUpdate: false });
        if (error) throw error;
        if (data) savedItem = normalizeBg3ItemRecord(data);
      }

      if (existing && policy === 'overwrite') {
        const idx = state.bg3Items.findIndex(x => x.id === existing.id || (existing.dbId && x.dbId === existing.dbId));
        if (idx >= 0) state.bg3Items[idx] = savedItem;
        else state.bg3Items.push(savedItem);
      } else {
        state.bg3Items.push(savedItem);
      }

      if (nameKey) importedItemByName.set(nameKey, savedItem);
      importedItems.push({ ...savedItem, action: existing ? policy : 'created' });
    }

    // 2. ADIM: BÜYÜ / AKSİYON PRESETLERİ (attack_presets)
    for (const entry of analysis.presets) {
      if (!entry.selected) continue;
      const nameKey = normNameKey(entry.normalized.name);
      const existing = entry.conflictWith ? presetByName.get(nameKey) : null;

      if (existing && policy === 'reuse') {
        importedPresetByName.set(nameKey, existing);
        importedPresets.push({ ...existing, action: 'reused' });
        continue;
      }

      const targetId = (existing && policy === 'overwrite')
        ? existing.id
        : `atk_imp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

      const overridePresetVis = (presetVisibilityOverrides && typeof presetVisibilityOverrides === 'object' && typeof presetVisibilityOverrides[entry.key] === 'boolean')
        ? presetVisibilityOverrides[entry.key]
        : undefined;

      const savedPreset = buildPresetEntityForSave({
        ...entry.normalized,
        ...(overridePresetVis !== undefined ? { is_player_visible: overridePresetVis } : {})
      }, targetId);

      if (supabase) {
        try {
          const { error } = await upsertAttackPresetSafe(supabase, savedPreset);
          if (error) throw error;
        } catch (dbErr) {
          console.warn('Preset DB upsert uyarısı:', dbErr.message);
        }
      }

      if (existing && policy === 'overwrite') {
        const idx = state.attackPresets.findIndex(x => x.id === existing.id);
        if (idx >= 0) state.attackPresets[idx] = savedPreset;
        else state.attackPresets.push(savedPreset);
      } else {
        state.attackPresets.push(savedPreset);
      }

      if (nameKey) importedPresetByName.set(nameKey, savedPreset);
      importedPresets.push({ ...savedPreset, action: existing ? policy : 'created' });
    }

    // 3. ADIM: NPC'LER VE İSİM → UUID OTOMATİK BAĞLAMA (bg3_npcs)
    const resolveItemForNpc = (itemName) => {
      const k = normNameKey(itemName);
      if (k && importedItemByName.has(k)) return importedItemByName.get(k);
      if (k && itemByName.has(k)) return itemByName.get(k);
      return null;
    };

    const resolvePresetIdForNpc = (pName) => {
      const k = normNameKey(pName);
      if (k && importedPresetByName.has(k)) return importedPresetByName.get(k).id;
      if (k && presetByName.has(k)) return presetByName.get(k).id;
      return null;
    };

    for (const entry of analysis.npcs) {
      if (!entry.selected) continue;
      const nameKey = normNameKey(entry.normalized.name);
      const existing = entry.conflictWith ? npcByName.get(nameKey) : null;

      if (existing && policy === 'reuse') {
        importedNpcs.push({ ...existing, action: 'reused' });
        continue;
      }

      let inventory = [];
      let equipment = createEmptyBg3Equipment();
      const linkWarnings = [];

      // Envanter eşyaları
      for (const invReq of (entry.meta?.inventoryByName || [])) {
        const foundItem = resolveItemForNpc(invReq.name);
        if (foundItem) {
          inventory = addBg3ItemToInventory({ inventory, item: foundItem, quantity: invReq.quantity || 1 });
        } else {
          linkWarnings.push(`Could not add "${invReq.name}" to inventory.`);
        }
      }

      // Ekipman slotları (kuşan ve envantere bağla)
      for (const [slot, itemName] of Object.entries(entry.meta?.equipByName || {})) {
        const foundItem = resolveItemForNpc(itemName);
        if (!foundItem) {
          linkWarnings.push(`"${itemName}" (${slot}) was not equipped because it was not found.`);
          continue;
        }
        const eqRes = equipBg3Item({
          inventory,
          equipment,
          item: foundItem,
          targetSlot: slot,
          itemsCatalog: state.bg3Items
        });
        if (eqRes.ok) {
          inventory = eqRes.inventory;
          equipment = eqRes.equipment;
        } else {
          linkWarnings.push(eqRes.error || `Could not equip "${itemName}" in slot ${slot}.`);
        }
      }

      // Büyü / Preset ID çözümleme
      const resolvedPresetIds = [];
      for (const pName of (entry.meta?.presetNames || [])) {
        const pid = resolvePresetIdForNpc(pName);
        if (pid) {
          if (!resolvedPresetIds.includes(pid)) resolvedPresetIds.push(pid);
        } else {
          linkWarnings.push(`Preset "${pName}" was not assigned because it was not found.`);
        }
      }

      let targetUuid = generateUuid();
      let targetSlug = targetUuid;
      let targetPublicId = targetUuid;
      if (existing && policy === 'overwrite') {
        targetUuid = isUuid(existing.dbId) ? existing.dbId : (isUuid(existing.id) ? existing.id : generateUuid());
        targetSlug = existing.slug || targetUuid;
        targetPublicId = existing.id || targetUuid;
      }

      let finalNpc = normalizeBg3NpcRecord({
        ...entry.normalized,
        id: targetPublicId,
        dbId: targetUuid,
        slug: targetSlug,
        inventory,
        equipment,
        presets: resolvedPresetIds,
        assignedAttacks: resolvedPresetIds,
        is_template: true
      }, state.bg3Items);

      if (supabase) {
        const dbPayload = buildBg3NpcDbPayload(finalNpc, state.bg3Items);
        let { data, error } = await supabase.from('bg3_npcs').upsert(dbPayload).select().single();
        if (
          error &&
          /item_ability_uses|can_fly|fly_speed|can_hover|column|schema cache/i.test(String(error.message || ''))
        ) {
          const fallbackPayload = { ...dbPayload };
          if (/item_ability_uses/i.test(String(error.message || ''))) delete fallbackPayload.item_ability_uses;
          if (/can_fly|fly_speed|can_hover|schema cache|column/i.test(String(error.message || ''))) {
            delete fallbackPayload.can_fly;
            delete fallbackPayload.fly_speed;
            delete fallbackPayload.can_hover;
          }
          const retryRes = await supabase.from('bg3_npcs').upsert(fallbackPayload).select().single();
          data = retryRes.data;
          error = retryRes.error;
        }
        if (error && error.code !== 'PGRST205') throw error;
        if (data) finalNpc = normalizeBg3NpcRecord(data, state.bg3Items);
      }

      if (existing && policy === 'overwrite') {
        const idx = state.tokenPresets.findIndex(x => x.id === existing.id || (existing.dbId && x.dbId === existing.dbId));
        if (idx >= 0) state.tokenPresets[idx] = finalNpc;
        else state.tokenPresets.push(finalNpc);
      } else {
        state.tokenPresets.push(finalNpc);
      }

      importedNpcs.push({
        ...finalNpc,
        action: existing ? policy : 'created',
        linkWarnings
      });
    }

    // 4. ADIM: CANLI SOCKET.IO YAYINI
    if (importedItems.some(i => i.action !== 'reused')) {
      broadcastBg3ItemsToClients(io, state);
    }
    if (importedPresets.some(p => p.action !== 'reused')) {
      broadcastAttackPresetsToClients(io, state);
    }
    if (importedNpcs.some(n => n.action !== 'reused')) {
      broadcastTokenPresetsToClients(io, state);
    }

    return {
      success: true,
      dryRun: false,
      conflictPolicy: policy,
      summary: {
        itemsCount: importedItems.length,
        presetsCount: importedPresets.length,
        npcsCount: importedNpcs.length,
        createdCount: [...importedItems, ...importedPresets, ...importedNpcs].filter(x => x.action === 'created').length,
        reusedCount: [...importedItems, ...importedPresets, ...importedNpcs].filter(x => x.action === 'reused').length,
        overwrittenCount: [...importedItems, ...importedPresets, ...importedNpcs].filter(x => x.action === 'overwrite').length,
        duplicatedCount: [...importedItems, ...importedPresets, ...importedNpcs].filter(x => x.action === 'duplicate').length
      },
      imported: {
        items: importedItems,
        presets: importedPresets,
        npcs: importedNpcs
      },
      warnings: analysis.warnings
    };
  }

  return {
    verifyDmAuthorized,
    analyzeImportBundle,
    importBundle
  };
}

module.exports = {
  VALID_CONFLICT_POLICIES,
  normalizeConflictPolicy,
  createContentImporterService
};
