const {
  isUuid,
  createEmptyBg3Equipment,
  normalizeBg3ItemRecord,
  buildBg3ItemDbPayload,
  resolveCatalogItemById,
  collectEntityOwnedItemIds,
  filterBg3ItemsForPlayer,
  getAllowedSlotsForItem,
  addBg3ItemToInventory,
  equipBg3Item,
  normalizeBg3CharacterRecord,
  buildBg3CharacterDbPayload
} = require('../lib/game-rules');
const { computeSyncedPassiveConditions, sanitizeAurasForPlayerView } = require('../lib/item-effects');
const { isDmSocket } = require('./state');
const { upsertAttackPresetSafe } = require('./presets');

function isSocketDm(state, socket) {
  if (!socket) return false;
  return Boolean(isDmSocket(state, socket) || (state?.dmSocketId && socket.id === state.dmSocketId));
}

function normalizePresetRefKey(val) {
  return String(val ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
}

function collectEntityOwnedPresetRefs(entityOrList, itemsCatalog = []) {
  const refs = new Set();
  const list = Array.isArray(entityOrList) ? entityOrList : (entityOrList ? [entityOrList] : []);
  const catalog = Array.isArray(itemsCatalog) ? itemsCatalog : [];

  const addRef = (v) => {
    const k = normalizePresetRefKey(v);
    if (k) refs.add(k);
  };

  const inspectItemObj = (itemObj) => {
    if (!itemObj || typeof itemObj !== 'object') return;
    const granted = itemObj.item_effects?.grantedAbilities || itemObj.itemEffects?.grantedAbilities || [];
    if (Array.isArray(granted)) {
      granted.forEach(ab => {
        if (ab?.presetName) addRef(ab.presetName);
        if (ab?.presetId) addRef(ab.presetId);
      });
    }
    const cd = itemObj.consumable_data || itemObj.consumableData || null;
    if (cd && typeof cd === 'object') {
      if (cd.presetName) addRef(cd.presetName);
      if (cd.presetId) addRef(cd.presetId);
    }
  };

  list.forEach(entity => {
    if (!entity || typeof entity !== 'object') return;
    const rawAssigned = [
      ...(Array.isArray(entity.assignedAttacks) ? entity.assignedAttacks : []),
      ...(Array.isArray(entity.presets) ? entity.presets : []),
      ...(Array.isArray(entity.stats?.assignedAttacks) ? entity.stats.assignedAttacks : [])
    ];
    rawAssigned.forEach(entry => {
      if (typeof entry === 'string') addRef(entry);
      else if (entry && typeof entry === 'object') {
        addRef(entry.id);
        addRef(entry.name);
        addRef(entry.englishName);
        addRef(entry.turkishName);
      }
    });

    const ownedItemIds = collectEntityOwnedItemIds(entity);
    ownedItemIds.forEach(iid => {
      const cat = resolveCatalogItemById(iid, catalog);
      if (cat) inspectItemObj(cat);
    });
    if (Array.isArray(entity.inventory)) {
      entity.inventory.forEach(inv => {
        if (inv?.item) inspectItemObj(inv.item);
      });
    }
  });

  return Array.from(refs);
}

function filterAttackPresetsForPlayer(allPresets, { ownedPresetRefs = [] } = {}) {
  if (!Array.isArray(allPresets)) return [];
  const ownedSet = new Set(
    (Array.isArray(ownedPresetRefs) ? ownedPresetRefs : [])
      .map(normalizePresetRefKey)
      .filter(Boolean)
  );
  return allPresets.filter(p => {
    if (!p || typeof p !== 'object') return false;
    if (p.is_player_visible !== false && p.isPlayerVisible !== false) return true;
    const candidates = [p.id, p.name, p.englishName, p.turkishName];
    return candidates.some(c => {
      const k = normalizePresetRefKey(c);
      return k && ownedSet.has(k);
    });
  });
}

function getFilteredAttackPresetsForSocket(state, socket) {
  const allPresets = Array.isArray(state?.attackPresets) ? state.attackPresets : [];
  if (!socket) {
    return filterAttackPresetsForPlayer(allPresets, { ownedPresetRefs: [] });
  }
  if (isSocketDm(state, socket)) {
    return allPresets;
  }
  const player = socket.id && state?.players ? state.players[socket.id] : null;
  const ownedPresetRefs = collectEntityOwnedPresetRefs(player?.character || null, state?.bg3Items || []);
  return filterAttackPresetsForPlayer(allPresets, { ownedPresetRefs });
}

function emitAttackPresetsToSocket(state, socket) {
  if (!socket || typeof socket.emit !== 'function') return;
  socket.emit('attackPresetsUpdated', getFilteredAttackPresetsForSocket(state, socket));
}

function broadcastAttackPresetsToClients(io, state) {
  if (!io) return;
  const allPresets = Array.isArray(state?.attackPresets) ? state.attackPresets : [];
  const connectedSockets = extractSocketListFromIo(io);
  if (connectedSockets) {
    connectedSockets.forEach(sock => emitAttackPresetsToSocket(state, sock));
    return;
  }
  if (typeof io.to === 'function' && state?.players) {
    Object.keys(state.players).forEach(sid => {
      const p = state.players[sid];
      const payload = p?.role === 'dm'
        ? allPresets
        : filterAttackPresetsForPlayer(allPresets, {
            ownedPresetRefs: collectEntityOwnedPresetRefs(p?.character || null, state?.bg3Items || [])
          });
      io.to(sid)?.emit?.('attackPresetsUpdated', payload);
    });
  }
  if (typeof io.emit === 'function') {
    io.emit('attackPresetsUpdated', filterAttackPresetsForPlayer(allPresets, { ownedPresetRefs: [] }));
  }
}

function getFilteredTokenPresetsForSocket(state, socket) {
  if (isSocketDm(state, socket)) {
    return Array.isArray(state?.tokenPresets) ? state.tokenPresets : [];
  }
  return [];
}

function emitTokenPresetsToSocket(state, socket) {
  if (!socket || typeof socket.emit !== 'function') return;
  socket.emit('tokenPresetsUpdated', getFilteredTokenPresetsForSocket(state, socket));
}

function broadcastTokenPresetsToClients(io, state) {
  if (!io) return;
  const dmList = Array.isArray(state?.tokenPresets) ? state.tokenPresets : [];
  const connectedSockets = extractSocketListFromIo(io);
  if (connectedSockets) {
    connectedSockets.forEach(sock => {
      if (!sock || typeof sock.emit !== 'function') return;
      sock.emit('tokenPresetsUpdated', isSocketDm(state, sock) ? dmList : []);
    });
    return;
  }
  if (typeof io.to === 'function' && state?.players) {
    Object.keys(state.players).forEach(sid => {
      const p = state.players[sid];
      io.to(sid)?.emit?.('tokenPresetsUpdated', p?.role === 'dm' ? dmList : []);
    });
  }
  if (typeof io.emit === 'function') {
    io.emit('tokenPresetsUpdated', []);
  }
}

function sanitizeMarkerForRole(marker, isDm = false) {
  if (!marker || typeof marker !== 'object' || isDm) return marker;
  const copy = { ...marker };
  delete copy.dmNotes;
  delete copy.dm_notes;
  if (Array.isArray(copy.activeAuras)) {
    copy.activeAuras = sanitizeAurasForPlayerView(copy.activeAuras);
  }
  delete copy.grantedAuras;
  return copy;
}

function sanitizeMarkersMapForRole(markersMap, isDm = false) {
  if (!markersMap || typeof markersMap !== 'object') return {};
  if (isDm) return markersMap;
  const out = {};
  Object.entries(markersMap).forEach(([id, m]) => {
    out[id] = sanitizeMarkerForRole(m, false);
  });
  return out;
}

function sanitizeCombatantForRole(combatant, isDm = false) {
  if (!combatant || typeof combatant !== 'object' || isDm) return combatant;
  const copy = { ...combatant };
  delete copy.dmNotes;
  delete copy.dm_notes;
  if (Array.isArray(copy.activeAuras)) {
    copy.activeAuras = sanitizeAurasForPlayerView(copy.activeAuras);
  }
  delete copy.grantedAuras;
  return copy;
}

function sanitizeCombatStateForRole(combatState, isDm = false) {
  if (!combatState || typeof combatState !== 'object' || isDm) return combatState;
  return {
    ...combatState,
    combatants: Array.isArray(combatState.combatants)
      ? combatState.combatants.map(c => sanitizeCombatantForRole(c, false))
      : []
  };
}

function emitScopedByRole(io, state, eventName, buildPayloadForRole) {
  if (!io || !eventName || typeof buildPayloadForRole !== 'function') return;
  const dmPayload = buildPayloadForRole(true);
  const playerPayload = buildPayloadForRole(false);
  const connectedSockets = extractSocketListFromIo(io);
  if (connectedSockets) {
    connectedSockets.forEach(sock => {
      if (!sock || typeof sock.emit !== 'function') return;
      sock.emit(eventName, isSocketDm(state, sock) ? dmPayload : playerPayload);
    });
    return;
  }
  if (typeof io.to === 'function' && state?.players) {
    Object.keys(state.players).forEach(sid => {
      const p = state.players[sid];
      io.to(sid)?.emit?.(eventName, p?.role === 'dm' ? dmPayload : playerPayload);
    });
  }
  if (typeof io.emit === 'function') {
    io.emit(eventName, playerPayload);
  }
}

function emitMarkerEventScoped(io, state, eventName, markerObj) {
  emitScopedByRole(io, state, eventName, (isDm) => sanitizeMarkerForRole(markerObj, isDm));
}

function emitCombatStateScoped(io, state, targetSocket = null) {
  if (targetSocket && typeof targetSocket.emit === 'function') {
    targetSocket.emit('combatStateUpdated', sanitizeCombatStateForRole(state?.combatState, isSocketDm(state, targetSocket)));
    return;
  }
  emitScopedByRole(io, state, 'combatStateUpdated', (isDm) => sanitizeCombatStateForRole(state?.combatState, isDm));
}

function emitCombatStartedScoped(io, state, payload = {}) {
  emitScopedByRole(io, state, 'combatStarted', (isDm) => {
    if (isDm || !payload || typeof payload !== 'object') return payload;
    return {
      ...payload,
      combatants: Array.isArray(payload.combatants)
        ? payload.combatants.map(c => sanitizeCombatantForRole(c, false))
        : []
    };
  });
}

function extractSocketListFromIo(io) {
  const raw = io?.sockets?.sockets;
  if (!raw) return null;
  if (raw instanceof Map) return Array.from(raw.values());
  if (typeof raw === 'object') return Object.values(raw);
  return null;
}

function getFilteredBg3ItemsForSocket(state, socket) {
  const allItems = Array.isArray(state?.bg3Items) ? state.bg3Items : [];
  if (!socket) {
    return filterBg3ItemsForPlayer(allItems, {
      ownedItemIds: [],
      allowStarterCatalog: state?.allowPlayerStarterCatalog !== false
    });
  }
  const sid = socket.id;
  if (isDmSocket(state, socket) || (state?.dmSocketId && sid === state.dmSocketId)) {
    return allItems;
  }
  const player = sid && state?.players ? state.players[sid] : null;
  const ownedItemIds = collectEntityOwnedItemIds(player?.character || null);
  return filterBg3ItemsForPlayer(allItems, {
    ownedItemIds,
    allowStarterCatalog: state?.allowPlayerStarterCatalog !== false
  });
}

function emitBg3ItemsToSocket(state, socket) {
  if (!socket || typeof socket.emit !== 'function') return;
  socket.emit('itemCatalogSettingsUpdated', {
    allowPlayerStarterCatalog: state?.allowPlayerStarterCatalog !== false
  });
  socket.emit('bg3ItemsUpdated', getFilteredBg3ItemsForSocket(state, socket));
}

function broadcastBg3ItemsToClients(io, state) {
  if (!io) return;
  const allowStarter = state?.allowPlayerStarterCatalog !== false;
  const connectedSockets = extractSocketListFromIo(io);
  if (connectedSockets) {
    connectedSockets.forEach(sock => {
      emitBg3ItemsToSocket(state, sock);
    });
    return;
  }

  // Test/Mock io uyumluluğu: io.sockets yoksa yalnızca güvenli (spoileri temizlenmiş) fallback veya io.to kullan
  if (typeof io.to === 'function' && state?.players) {
    Object.keys(state.players).forEach(sid => {
      const p = state.players[sid];
      const targetPayload = p?.role === 'dm'
        ? (state.bg3Items || [])
        : filterBg3ItemsForPlayer(state.bg3Items || [], {
            ownedItemIds: collectEntityOwnedItemIds(p?.character || null),
            allowStarterCatalog: allowStarter
          });
      const emitter = io.to(sid);
      if (emitter && typeof emitter.emit === 'function') {
        emitter.emit('itemCatalogSettingsUpdated', { allowPlayerStarterCatalog: allowStarter });
        emitter.emit('bg3ItemsUpdated', targetPayload);
      }
    });
  }

  if (typeof io.emit === 'function') {
    const publicSafeItems = filterBg3ItemsForPlayer(state?.bg3Items || [], {
      ownedItemIds: [],
      allowStarterCatalog: allowStarter
    });
    io.emit('itemCatalogSettingsUpdated', { allowPlayerStarterCatalog: allowStarter });
    io.emit('bg3ItemsUpdated', publicSafeItems);
  }
}

function isRequestDmAuthorized(state, req = {}, body = {}) {
  const socketId = body.socketId || req.query?.socketId || req.headers?.['x-socket-id'] || null;
  const roleVal = body.role ?? req.query?.role ?? req.headers?.['x-dnd-role'] ?? null;
  const isDmFlag = body.isDm !== undefined
    ? body.isDm
    : (req.headers?.['x-dnd-is-dm'] !== undefined ? req.headers['x-dnd-is-dm'] === 'true' : undefined);

  const normRole = String(roleVal || '').trim().toLowerCase();
  if (normRole === 'player' || isDmFlag === false) {
    return { ok: false, error: 'Bu işlem yalnızca DM yetkisine açıktır.' };
  }
  if (socketId && state?.players?.[socketId]) {
    if (state.players[socketId].role !== 'dm') {
      return { ok: false, error: 'Bu işlem yalnızca DM yetkisine açıktır.' };
    }
    return { ok: true };
  }
  if (socketId && state?.dmSocketId && socketId === state.dmSocketId) {
    return { ok: true };
  }
  if (normRole === 'dm' || isDmFlag === true) {
    return { ok: true };
  }
  return { ok: false, error: 'DM kimliği doğrulanamadı. Bu işlem yalnızca DM yetkisine açıktır.' };
}

function isExplicitPlayerRequest(state, req = {}, body = {}) {
  const socketId = body.socketId || req.query?.socketId || req.headers?.['x-socket-id'] || null;
  const roleVal = String(body.role ?? req.query?.role ?? req.headers?.['x-dnd-role'] ?? '').trim().toLowerCase();
  if (roleVal === 'player' || body.isDm === false || req.headers?.['x-dnd-is-dm'] === 'false') {
    return true;
  }
  if (socketId && state?.players?.[socketId] && state.players[socketId].role !== 'dm') {
    return true;
  }
  return false;
}

async function upsertBg3ItemSafe(supabase, itemRecord, { isUpdate = false, targetCol = 'id', targetVal = null } = {}) {
  if (!supabase) return { data: null, error: null };
  const payload = buildBg3ItemDbPayload(itemRecord, { isUpdate });

  const runQuery = async (dbObj) => {
    if (isUpdate) {
      return supabase.from('bg3_items').update(dbObj).eq(targetCol, targetVal).select().single();
    }
    return supabase.from('bg3_items').upsert(dbObj).select().single();
  };

  let { data, error } = await runQuery(payload);
  let guard = 0;
  let activeDbObj = { ...payload };
  while (error && error.message && /(is_player_visible|item_effects|consumable_data)/i.test(error.message) && guard < 3) {
    guard++;
    if (/is_player_visible/i.test(error.message) && 'is_player_visible' in activeDbObj) {
      delete activeDbObj.is_player_visible;
      console.warn('[Supabase] bg3_items "is_player_visible" sütunu şemada yok; scripts/supabase_bg3_item_visibility_migration.sql çalıştırın.');
    } else if (/item_effects/i.test(error.message) && 'item_effects' in activeDbObj) {
      delete activeDbObj.item_effects;
      console.warn('[Supabase] bg3_items "item_effects" sütunu şemada yok; scripts/supabase_bg3_item_effects_migration.sql çalıştırın.');
    } else if (/consumable_data/i.test(error.message) && 'consumable_data' in activeDbObj) {
      delete activeDbObj.consumable_data;
      console.warn('[Supabase] bg3_items "consumable_data" sütunu şemada yok; scripts/supabase_bg3_consumables_migration.sql çalıştırın.');
    } else {
      break;
    }
    const retry = await runQuery(activeDbObj);
    data = retry.data;
    error = retry.error;
  }
  return { data, error };
}

async function grantBg3ItemToCharacter({
  io,
  supabase,
  state,
  characterId = null,
  playerId = null,
  itemId,
  quantity = 1,
  autoEquip = false
}) {
  if (!itemId) {
    return { ok: false, statusCode: 400, error: 'Verilecek eşya ID değeri zorunludur.' };
  }

  const catalogItem = resolveCatalogItemById(itemId, state?.bg3Items || []);
  if (!catalogItem) {
    return { ok: false, statusCode: 404, error: 'Eşya kütüphanede bulunamadı.' };
  }

  const qty = Math.max(1, parseInt(quantity, 10) || 1);
  let targetSocketId = null;
  let playerData = null;

  if (playerId && state?.players?.[playerId]) {
    targetSocketId = playerId;
    playerData = state.players[playerId];
  } else if (characterId && state?.players) {
    const match = Object.entries(state.players).find(
      ([, p]) => p && p.character && String(p.character.id) === String(characterId)
    );
    if (match) {
      targetSocketId = match[0];
      playerData = match[1];
    }
  }

  let charRecord = playerData?.character ? { ...playerData.character } : null;
  const resolvedCharId = charRecord?.id || characterId || null;

  if (!charRecord && resolvedCharId && supabase) {
    const { data: dbChar, error } = await supabase
      .from('bg3_characters')
      .select('*')
      .eq('id', resolvedCharId)
      .single();
    if (!error && dbChar) {
      charRecord = normalizeBg3CharacterRecord(dbChar, state?.bg3Items || []);
    }
  }

  if (!charRecord) {
    return { ok: false, statusCode: 404, error: 'Hedef oyuncu karakteri bulunamadı.' };
  }

  const prevInv = Array.isArray(charRecord.inventory) ? charRecord.inventory : [];
  const nextInvBase = addBg3ItemToInventory({ inventory: prevInv, item: catalogItem, quantity: qty });
  const newlyAddedEntry = nextInvBase.length > prevInv.length
    ? nextInvBase[nextInvBase.length - 1]
    : nextInvBase.find(e => !e.equippedSlot && (e.itemId === catalogItem.id || e.itemId === catalogItem.slug || e.itemId === catalogItem.dbId));
  if (newlyAddedEntry) {
    newlyAddedEntry.item = normalizeBg3ItemRecord(catalogItem);
  }

  let finalInventory = nextInvBase;
  let finalEquipment = charRecord.equipment || createEmptyBg3Equipment();
  let autoEquippedSlot = null;
  const equipWarnings = [];

  if (autoEquip && newlyAddedEntry) {
    const allowedSlots = getAllowedSlotsForItem(catalogItem);
    if (allowedSlots.length > 0) {
      const targetSlot = allowedSlots.find(s => !finalEquipment[s]) || allowedSlots[0];
      const eqRes = equipBg3Item({
        inventory: finalInventory,
        equipment: finalEquipment,
        invId: newlyAddedEntry.invId,
        item: catalogItem,
        targetSlot,
        itemsCatalog: state?.bg3Items || []
      });
      if (eqRes.ok) {
        finalInventory = eqRes.inventory;
        finalEquipment = eqRes.equipment;
        autoEquippedSlot = eqRes.slot || targetSlot;
        if (Array.isArray(eqRes.warnings)) equipWarnings.push(...eqRes.warnings);
      }
    }
  }

  const updatedNorm = normalizeBg3CharacterRecord(
    {
      ...charRecord,
      inventory: finalInventory,
      equipment: finalEquipment
    },
    state?.bg3Items || []
  );
  const nextBaseAc = updatedNorm.effectiveStats?.effectiveBaseAC ?? updatedNorm.ac;
  updatedNorm.ac = nextBaseAc;

  if (supabase && updatedNorm.id && !String(updatedNorm.id).startsWith('local_')) {
    const dbUpdates = buildBg3CharacterDbPayload(
      {
        inventory: updatedNorm.inventory,
        equipment: updatedNorm.equipment,
        ac: nextBaseAc
      },
      { isUpdate: true, itemsCatalog: state?.bg3Items || [] }
    );
    const { error: updErr } = await supabase
      .from('bg3_characters')
      .update(dbUpdates)
      .eq('id', updatedNorm.id);
    if (updErr) {
      console.error('DM eşya verirken bg3_characters Supabase güncelleme hatası:', updErr.message);
    }
  }

  if (playerData && playerData.character) {
    Object.assign(playerData.character, updatedNorm);
    if (playerData.sessionId && state?.sessionCache?.[playerData.sessionId]) {
      state.sessionCache[playerData.sessionId].character = playerData.character;
    }
  }

  let passiveEffectsSynced = null;
  const syncOut = computeSyncedPassiveConditions(
    updatedNorm,
    playerData?.activeEffects || playerData?.character?.activeEffects || [],
    state?.bg3Items || []
  );
  if (syncOut.changed) {
    passiveEffectsSynced = syncOut.nextActiveEffects;
    updatedNorm.activeEffects = syncOut.nextActiveEffects;
    if (playerData) {
      playerData.activeEffects = syncOut.nextActiveEffects;
      if (playerData.character) playerData.character.activeEffects = syncOut.nextActiveEffects;
    }
    if (io && targetSocketId) {
      io.emit('tokenEffectsUpdated', {
        id: targetSocketId,
        characterId: updatedNorm.id,
        activeEffects: syncOut.nextActiveEffects
      });
    }
  }

  let combatUpdated = false;
  if (state?.combatState?.active && Array.isArray(state.combatState.combatants)) {
    const combatant = state.combatState.combatants.find(
      c => !c.isMarker && (
        (resolvedCharId && String(c.characterId) === String(resolvedCharId)) ||
        (targetSocketId && c.id === targetSocketId)
      )
    );
    if (combatant) {
      combatant.inventory = updatedNorm.inventory;
      combatant.equipment = updatedNorm.equipment;
      combatant.ac = updatedNorm.ac;
      if (passiveEffectsSynced) combatant.activeEffects = passiveEffectsSynced;
      combatUpdated = true;
    }
  }

  // Hedef soketi ve DM soketlerini bilgilendir (gizli eşya başka oyunculara sızdırılmaz)
  const grantNotice = {
    characterId: updatedNorm.id,
    characterName: updatedNorm.name,
    targetSocketId,
    item: catalogItem,
    quantity: qty,
    autoEquippedSlot,
    warnings: equipWarnings
  };

  if (io) {
    const connectedSockets = extractSocketListFromIo(io);
    if (connectedSockets) {
      connectedSockets.forEach(sock => {
        if (sock.id === targetSocketId) {
          emitBg3ItemsToSocket(state, sock);
          emitAttackPresetsToSocket(state, sock);
          sock.emit('characterUpdated', {
            id: targetSocketId,
            characterId: updatedNorm.id,
            updates: updatedNorm
          });
          sock.emit('itemGrantedNotification', grantNotice);
        } else if (isDmSocket(state, sock) || sock.id === state?.dmSocketId) {
          sock.emit('characterUpdated', {
            id: targetSocketId || updatedNorm.id,
            characterId: updatedNorm.id,
            updates: updatedNorm
          });
          sock.emit('itemGrantedNotification', grantNotice);
        }
      });
    } else if (typeof io.to === 'function') {
      if (targetSocketId) {
        const filteredTargetItems = filterBg3ItemsForPlayer(state?.bg3Items || [], {
          ownedItemIds: collectEntityOwnedItemIds(updatedNorm),
          allowStarterCatalog: state?.allowPlayerStarterCatalog !== false
        });
        const filteredTargetPresets = filterAttackPresetsForPlayer(state?.attackPresets || [], {
          ownedPresetRefs: collectEntityOwnedPresetRefs(updatedNorm, state?.bg3Items || [])
        });
        io.to(targetSocketId)?.emit?.('bg3ItemsUpdated', filteredTargetItems);
        io.to(targetSocketId)?.emit?.('attackPresetsUpdated', filteredTargetPresets);
        io.to(targetSocketId)?.emit?.('characterUpdated', {
          id: targetSocketId,
          characterId: updatedNorm.id,
          updates: updatedNorm
        });
        io.to(targetSocketId)?.emit?.('itemGrantedNotification', grantNotice);
      }
      if (state?.players) {
        Object.entries(state.players).forEach(([sid, p]) => {
          if (sid !== targetSocketId && p?.role === 'dm') {
            io.to(sid)?.emit?.('characterUpdated', {
              id: targetSocketId || updatedNorm.id,
              characterId: updatedNorm.id,
              updates: updatedNorm
            });
            io.to(sid)?.emit?.('itemGrantedNotification', grantNotice);
          }
        });
      }
    }

    if (combatUpdated) {
      emitCombatStateScoped(io, state);
    }
  }

  return {
    ok: true,
    character: updatedNorm,
    item: catalogItem,
    quantity: qty,
    autoEquippedSlot,
    warnings: equipWarnings
  };
}

function sanitizeCharacterUpdatesForPeer(updates) {
  if (!updates || typeof updates !== 'object') return updates;
  const copy = { ...updates };
  if (Array.isArray(copy.inventory)) {
    copy.inventory = copy.inventory.filter(entry => entry && entry.item?.is_player_visible !== false);
  }
  return copy;
}

function emitCharacterUpdatedScoped(io, state, targetSocketId, charId, updates, tokenSizeUpdate = null) {
  if (!io) return;
  const payload = { id: targetSocketId || charId, characterId: charId, updates };
  const connectedSockets = extractSocketListFromIo(io);
  if (connectedSockets) {
    const peerUpdates = sanitizeCharacterUpdatesForPeer(updates);
    connectedSockets.forEach(sock => {
      const isOwnerOrDm = sock.id === targetSocketId || isDmSocket(state, sock) || sock.id === state?.dmSocketId;
      sock.emit('characterUpdated', isOwnerOrDm ? payload : { ...payload, updates: peerUpdates });
      if (tokenSizeUpdate !== null && tokenSizeUpdate !== undefined) {
        sock.emit('tokenSizeUpdated', { id: payload.id, size: tokenSizeUpdate });
      }
    });
    return;
  }
  if (typeof io.emit === 'function') {
    io.emit('characterUpdated', payload);
    if (tokenSizeUpdate !== null && tokenSizeUpdate !== undefined) {
      io.emit('tokenSizeUpdated', { id: payload.id, size: tokenSizeUpdate });
    }
  }
}

module.exports = {
  getFilteredBg3ItemsForSocket,
  emitBg3ItemsToSocket,
  broadcastBg3ItemsToClients,
  collectEntityOwnedPresetRefs,
  filterAttackPresetsForPlayer,
  getFilteredAttackPresetsForSocket,
  emitAttackPresetsToSocket,
  broadcastAttackPresetsToClients,
  getFilteredTokenPresetsForSocket,
  emitTokenPresetsToSocket,
  broadcastTokenPresetsToClients,
  sanitizeMarkerForRole,
  sanitizeMarkersMapForRole,
  sanitizeCombatantForRole,
  sanitizeCombatStateForRole,
  emitScopedByRole,
  emitMarkerEventScoped,
  emitCombatStateScoped,
  emitCombatStartedScoped,
  emitCharacterUpdatedScoped,
  isRequestDmAuthorized,
  isExplicitPlayerRequest,
  upsertBg3ItemSafe,
  upsertAttackPresetSafe,
  grantBg3ItemToCharacter
};
