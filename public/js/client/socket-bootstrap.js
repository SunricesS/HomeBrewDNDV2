// ============================================================
// WebDND Client — Socket Olaylari, Zar Atma, Vuruş Efektleri & Yasam Dongusu
// ============================================================

// ============================================================
// SOCKET BAĞLANTI YÖNETİMİ
// ============================================================

socket.on('connect', () => {
  console.log("Sunucuya bağlandım!");
  myId = socket.id;
  document.getElementById('status').innerText = t('connected', {}, 'Connected!');

  // Bağlantı koptuğunda haritada kalan eski klonları temizle
  Object.values(tokens).forEach(t => t.remove());
  for (let key in tokens) delete tokens[key];
  for (let key in allPlayers) delete allPlayers[key];

  // Sunucuya giriş bilgisini ilet
  socket.emit('playerJoin', { role, profile: profileData, character: characterData, sessionId });

  // Log
  const logName = role === 'dm' ? t('logged_in_as_dm', {}, 'Logged in as DM.') : t('logged_in_as_player', { name: characterData?.name || t('player_fallback', {}, 'Player') }, `${characterData?.name || 'Player'} logged in.`);
  addLog(logName);

  // Supabase'deki güncel şablonları sunucudan talep et
  socket.emit('getCustomEffects');
  socket.emit('getAttackPresets');
  socket.emit('getTokenPresets');
  socket.emit('getBg3Items');

  if (window.__bg3UiHelpers && window.__bg3UiHelpers.getBg3ItemsCatalog().length === 0) {
    const charIdParam = characterData?.id ? `?characterId=${encodeURIComponent(characterData.id)}&socketId=${encodeURIComponent(socket.id || '')}` : `?socketId=${encodeURIComponent(socket.id || '')}`;
    fetch(`/api/items${charIdParam}`, {
      headers: {
        'x-dnd-role': role || 'player',
        'x-socket-id': socket.id || ''
      }
    })
      .then(r => (r.ok ? r.json() : []))
      .then(items => {
        if (Array.isArray(items) && window.__bg3UiHelpers) {
          window.__bg3UiHelpers.setBg3ItemsCatalog(items);
          if (typeof window.__bg3RefreshItemForge === 'function') window.__bg3RefreshItemForge();
          if (typeof renderMyCharacterCard === 'function' && role !== 'dm') renderMyCharacterCard();
          if (typeof window.__bg3RefreshOpenEquipWidgets === 'function') window.__bg3RefreshOpenEquipWidgets();
        }
      })
      .catch(() => {});
  }

  if (role === 'dm') {
    document.getElementById('dm-tools').classList.remove('hidden');
    setupTokenPresetControls();
  } else {
    document.getElementById('player-info-panel').classList.remove('hidden');
  }
});

// Oyun Modu Değiştirme Butonları Dinleyicileri
const btnModeGunes = document.getElementById('btn-mode-gunes');
const btnModeKenan = document.getElementById('btn-mode-kenan');
if (btnModeGunes) {
  btnModeGunes.addEventListener('click', () => {
    socket.emit('setGameMode', 'gunes');
    applyGameMode('gunes');
  });
}
if (btnModeKenan) {
  btnModeKenan.addEventListener('click', () => {
    socket.emit('setGameMode', 'kenan');
    applyGameMode('kenan');
  });
}

// ============================================================
// SOCKET EVENT HANDLER'LARI
// ============================================================

socket.on('gameModeUpdated', (mode) => {
  applyGameMode(mode);
  if (role !== 'dm') {
    renderMyCharacterCard();
  }
});

socket.on('currentPlayers', (players) => {
  Object.assign(allPlayers, players);
  Object.values(players).forEach(player => addToken(player));
  renderPlayerInfo();
  if (typeof renderMapTokensList === 'function') renderMapTokensList();
});

socket.on('newPlayer', (playerData) => {
  allPlayers[playerData.id] = playerData;
  addToken(playerData);
  addLog(t('player_joined_log', { name: getPlayerDisplayName(playerData) }, `${getPlayerDisplayName(playerData)} joined.`));
  renderPlayerInfo();
  if (typeof renderMapTokensList === 'function') renderMapTokensList();
});

socket.on('currentMarkers', (markers) => {
  Object.assign(window.__webdnd_markers, markers);
  Object.values(markers).forEach(marker => {
    addToken(marker);
    if (marker && marker.objectType === 'terrain' && typeof window.__webdnd_renderTerrainHazard === 'function') {
      window.__webdnd_renderTerrainHazard(marker);
    }
  });
  if (typeof renderMapTokensList === 'function') renderMapTokensList();
});

socket.on('newMarker', (markerData) => {
  window.__webdnd_markers[markerData.id] = markerData;
  addToken(markerData);
  if (markerData && markerData.objectType === 'terrain' && typeof window.__webdnd_renderTerrainHazard === 'function') {
    window.__webdnd_renderTerrainHazard(markerData);
  }
  if (typeof window.updateDeclarativeAuraRings === 'function') {
    window.updateDeclarativeAuraRings(markerData.id, markerData.x, markerData.y, markerData.size || 50, markerData.activeAuras);
  }
  if (typeof renderMapTokensList === 'function') renderMapTokensList();
});

socket.on('removeMarker', (markerId) => {
  delete window.__webdnd_markers[markerId];
  if (tokens[markerId]) {
    tokens[markerId].remove();
    delete tokens[markerId];
  }
  removeObjectMapRings(markerId);
  if (typeof window.__webdnd_removeTerrainHazard === 'function') {
    window.__webdnd_removeTerrainHazard(markerId);
  }
  if (typeof window.__webdnd_removeTarget === 'function') {
    window.__webdnd_removeTarget('marker', markerId);
  }
  if (typeof renderMapTokensList === 'function') renderMapTokensList();
});

const pendingDeferredHpVisuals = new Map();

function queueDeferredHpVisual(batchId, key, fn, maxDelayMs = 260) {
  if (!batchId) {
    fn();
    return;
  }
  const bKey = String(batchId);
  if (!pendingDeferredHpVisuals.has(bKey)) {
    pendingDeferredHpVisuals.set(bKey, new Map());
  }
  pendingDeferredHpVisuals.get(bKey).set(String(key), fn);
  setTimeout(() => {
    flushDeferredHpVisuals(bKey);
  }, Math.min(340, Math.max(40, Number(maxDelayMs) || 220)));
}

function flushDeferredHpVisuals(batchId) {
  if (!batchId) return;
  const bKey = String(batchId);
  const map = pendingDeferredHpVisuals.get(bKey);
  if (!map) return;
  pendingDeferredHpVisuals.delete(bKey);
  map.forEach(fn => {
    try { fn(); } catch (_) {}
  });
}
window.__webdnd_flushDeferredHpVisuals = flushDeferredHpVisuals;

socket.on('updateMarkerData', (markerData) => {
  const existingMarker = window.__webdnd_markers[markerData.id];
  const prevHp = existingMarker ? existingMarker.hp : markerData.hp;
  const deferMs = Number(markerData.deferVisualHpMs) || 0;
  const deferBatchId = markerData.batchId || null;
  const t = tokens[markerData.id];
  if (t && t.style.left && (markerData.x == null || isNaN(markerData.x))) {
    markerData.x = parseFloat(t.style.left);
    markerData.y = parseFloat(t.style.top);
  } else if (existingMarker && (markerData.x == null || isNaN(markerData.x))) {
    markerData.x = existingMarker.x;
    markerData.y = existingMarker.y;
  }
  window.__webdnd_markers[markerData.id] = markerData;
  if (deferMs > 0 && deferBatchId && t) {
    const finalHp = markerData.hp;
    const finalMaxHp = markerData.maxHp;
    const tmpMarker = { ...markerData, hp: prevHp };
    updateToken(tmpMarker);
    window.__webdnd_markers[markerData.id] = markerData;
    queueDeferredHpVisual(deferBatchId, `marker:${markerData.id}`, () => {
      const liveEl = tokens[markerData.id];
      if (liveEl) updateHpBadge(liveEl, finalHp, finalMaxHp);
    }, deferMs);
  } else {
    updateToken(markerData);
    if (existingMarker && Number.isFinite(Number(prevHp)) && Number(prevHp) > 0 && markerData.hp != null && Number.isFinite(Number(markerData.hp)) && Number(markerData.hp) <= 0) {
      window.__webdnd_sfx?.play?.('downed_death');
    }
  }
  if (markerData && markerData.objectType === 'terrain' && typeof window.__webdnd_renderTerrainHazard === 'function') {
    window.__webdnd_renderTerrainHazard(markerData);
  }
  if (typeof window.updateDeclarativeAuraRings === 'function') {
    window.updateDeclarativeAuraRings(markerData.id, markerData.x, markerData.y, markerData.size || 50, markerData.activeAuras);
  }
  if (editingMarkerId === markerData.id) {
    renderMarkerEditorActiveEffects(markerData);
    renderMarkerAssignedAttacks(markerData);
  }
  if (typeof refreshBatchAssignModalIfOpen === 'function') {
    refreshBatchAssignModalIfOpen();
  }
  // Kenan Modu: Aktif tur kartı bu marker ise güncelle
  if (window.__webdnd_currentActiveCombatant && window.__webdnd_currentActiveCombatant.id === markerData.id) {
    Object.assign(window.__webdnd_currentActiveCombatant, {
      name: markerData.name,
      imgUrl: markerData.imgUrl,
      color: markerData.color,
      hpCurrent: markerData.hp,
      hpMax: markerData.maxHp,
      darkness: markerData.darkness,
      maxDarkness: markerData.maxDarkness,
      hasDarkness: markerData.hasDarkness,
      ac: markerData.ac,
      ac_bonus: markerData.ac_bonus,
      stats: markerData.stats
    });
    renderKenanTurnInfo(window.__webdnd_currentActiveCombatant);
  }
  if (typeof renderMapTokensList === 'function') renderMapTokensList();
});

socket.on('attackPresetsUpdated', (presets) => {
  if (Array.isArray(presets)) {
    window.__webdnd_attackPresetsCache = presets;
  }
  if (typeof role !== 'undefined' && role !== 'dm' && typeof renderMyCharacterCard === 'function') {
    renderMyCharacterCard();
  }
  const createTokenAttacksEl = document.getElementById('dm-create-token-attacks-list');
  const createTokenDetails = createTokenAttacksEl?.closest('details');
  if (createTokenDetails?.open && typeof populateCreateTokenAttacksList === 'function') {
    populateCreateTokenAttacksList();
  }
  if (typeof editingPlayerId !== 'undefined' && editingPlayerId && allPlayers && allPlayers[editingPlayerId]) {
    renderPlayerAssignedAttacks(allPlayers[editingPlayerId]);
  }
  if (typeof editingMarkerId !== 'undefined' && editingMarkerId && window.__webdnd_markers && window.__webdnd_markers[editingMarkerId]) {
    renderMarkerAssignedAttacks(window.__webdnd_markers[editingMarkerId]);
  }
  if (typeof refreshBatchAssignModalIfOpen === 'function') {
    refreshBatchAssignModalIfOpen();
  }
});

let lastAppliedBgUrl = undefined;
socket.on('updateBg', (url) => {
  const normUrl = url || '';
  if (normUrl === lastAppliedBgUrl) return;
  lastAppliedBgUrl = normUrl;
  if (url) {
    const img = new Image();
    img.onload = () => {
      gameMap.style.backgroundImage = `url('${encodeURI(url)}')`;
      gameMap.style.backgroundSize = '100% 100%';
      gameMap.style.backgroundPosition = 'top left';
      gameMap.style.width = Math.max(img.width, 800) + 'px';
      gameMap.style.height = Math.max(img.height, 600) + 'px';
      if (typeof resizeCanvas === 'function') resizeCanvas();
      if (window.__webdnd_grid && typeof window.__webdnd_grid.onBackgroundLoaded === 'function') {
        window.__webdnd_grid.onBackgroundLoaded(img.width, img.height);
      }
    };
    img.onerror = () => {
      lastAppliedBgUrl = undefined;
      console.error('Arka plan resmi yüklenemedi:', url);
    };
    img.src = url;
  } else {
    gameMap.style.backgroundImage = 'none';
    gameMap.style.width = '2000px';
    gameMap.style.height = '1500px';
    if (typeof resizeCanvas === 'function') resizeCanvas();
    if (window.__webdnd_grid && typeof window.__webdnd_grid.onBackgroundLoaded === 'function') {
      window.__webdnd_grid.onBackgroundLoaded(2000, 1500);
    }
  }
});

socket.on('playerDisconnected', (id) => {
  if (tokens[id]) {
    tokens[id].remove();
    delete tokens[id];
  }
  if (allPlayers[id]) {
    const charId = allPlayers[id]?.character?.id;
    if (charId && typeof window.__webdnd_removeTarget === 'function') {
      window.__webdnd_removeTarget('character', charId);
    }
    delete allPlayers[id];
    renderPlayerInfo();
    if (editingPlayerId === id) {
      document.getElementById('dm-player-editor').classList.add('hidden');
      if (typeof clearEditingTokenHighlight === 'function') clearEditingTokenHighlight();
    }
    if (typeof renderMapTokensList === 'function') renderMapTokensList();
  }
});

socket.on('tokenAppearanceUpdated', (data) => {
  if (!allPlayers[data.id]) return;

  allPlayers[data.id].imgUrl = data.imgUrl;
  allPlayers[data.id].color = data.color;

  const t = tokens[data.id];
  if (!t) return;

  t.style.borderColor = data.color;
  if (data.imgUrl) {
    t.style.backgroundImage = `url('${encodeURI(data.imgUrl)}')`;
    t.style.backgroundSize = 'cover';
    t.style.backgroundPosition = 'center';
    t.style.backgroundColor = 'transparent';
    // Text child'ını temizle
    Array.from(t.childNodes).forEach(n => {
      if (n.nodeType === Node.TEXT_NODE) n.remove();
    });
  } else {
    t.style.backgroundImage = 'none';
    t.style.backgroundColor = data.color;
    // Text yoksa ekle
    const hasText = Array.from(t.childNodes).some(n => n.nodeType === Node.TEXT_NODE && n.textContent.trim());
    if (!hasText) {
      const initial = getTokenInitial(allPlayers[data.id]);
      t.insertBefore(document.createTextNode(initial), t.firstChild);
    }
  }
});

socket.on('characterUpdated', (data) => {
  if (!allPlayers[data.id] || !allPlayers[data.id].character) return;

  const prevHp = allPlayers[data.id].character.current_hp ?? allPlayers[data.id].character.hp_current;
  Object.assign(allPlayers[data.id].character, data.updates);
  const ch = allPlayers[data.id].character;
  if (ch.current_hp !== undefined && ch.hp_current === undefined) ch.hp_current = ch.current_hp;
  if (ch.max_hp !== undefined && ch.hp_max === undefined) ch.hp_max = ch.max_hp;
  if (data.updates.current_hp !== undefined) ch.hp_current = data.updates.current_hp;
  if (data.updates.max_hp !== undefined) ch.hp_max = data.updates.max_hp;
  if (data.updates.concentration !== undefined) {
    allPlayers[data.id].concentration = data.updates.concentration;
  }
    if (data.updates.activeEffects !== undefined) {
    allPlayers[data.id].activeEffects = data.updates.activeEffects;
  }
  if (data.updates.activeAuras !== undefined) {
    allPlayers[data.id].activeAuras = data.updates.activeAuras;
    if (typeof window.updateDeclarativeAuraRings === 'function') {
      window.updateDeclarativeAuraRings(data.id, allPlayers[data.id].x, allPlayers[data.id].y, allPlayers[data.id].size || 50, data.updates.activeAuras);
    }
  }

  const liveHpVal = ch.current_hp ?? ch.hp_current;
  if (liveHpVal !== undefined && liveHpVal !== null && Number(liveHpVal) > 0) {
    const aliveDs = { status: 'alive', successes: 0, failures: 0 };
    ch.death_saves = aliveDs;
    ch.deathSaves = aliveDs;
    ch.isDead = false;
    allPlayers[data.id].death_saves = aliveDs;
    allPlayers[data.id].deathSaves = aliveDs;
    allPlayers[data.id].isDead = false;
  } else if (data.updates.death_saves !== undefined || data.updates.deathSaves !== undefined) {
    const nextDs = data.updates.death_saves ?? data.updates.deathSaves;
    allPlayers[data.id].death_saves = nextDs;
    allPlayers[data.id].deathSaves = nextDs;
    allPlayers[data.id].isDead = nextDs?.status === 'dead';
  }

  // Token boyutu güncellemesi varsa
  if (data.updates.size !== undefined || data.updates.token_size !== undefined) {
    const rawSz = data.updates.size ?? data.updates.token_size;
    const parsedSz = Number(rawSz) || 50;
    const newSize = (parsedSz > 0 && parsedSz <= 10) ? Math.round(parsedSz * 50) : parsedSz;
    allPlayers[data.id].size = newSize;
    if (allPlayers[data.id].character) {
      allPlayers[data.id].character.size = newSize;
    }
    const t = tokens[data.id];
    if (t) {
      applyTokenStyles(t, allPlayers[data.id], false);
    }
    if (typeof editingPlayerId !== 'undefined' && editingPlayerId === data.id) {
      const sizeInput = document.getElementById('dm-edit-size');
      if (sizeInput && document.activeElement !== sizeInput) sizeInput.value = newSize;
      if (typeof updateDmSizePillActive === 'function') updateDmSizePillActive(newSize);
    }
  }

  renderPlayerInfo();

  // HP Badge & Ölüm/Durum Görsellerini güncelle (AoE/projectile paketlerinde tam vuruş karesinde)
  const t = tokens[data.id];
  if (t) {
    const finalHp = ch.current_hp ?? ch.hp_current;
    const finalMax = ch.max_hp ?? ch.hp_max;
    const deferMs = Number(data.deferVisualHpMs) || 0;
    if (deferMs > 0 && data.batchId && prevHp !== finalHp) {
      queueDeferredHpVisual(data.batchId, `char:${data.id}`, () => {
        const liveEl = tokens[data.id];
        if (liveEl) {
          updateHpBadge(liveEl, finalHp, finalMax);
          updateTokenDarknessBar(liveEl, allPlayers[data.id]);
          if (typeof updateTokenStatusBadges === 'function') {
            updateTokenStatusBadges(liveEl, allPlayers[data.id]);
          }
        }
      }, deferMs);
    } else {
      updateHpBadge(t, finalHp, finalMax);
      updateTokenDarknessBar(t, allPlayers[data.id]);
      if (typeof updateTokenStatusBadges === 'function') {
        updateTokenStatusBadges(t, allPlayers[data.id]);
      }
      if (prevHp != null && Number.isFinite(Number(prevHp)) && Number(prevHp) > 0 && finalHp != null && Number.isFinite(Number(finalHp)) && Number(finalHp) <= 0) {
        window.__webdnd_sfx?.play?.('downed_death');
      }
    }
  }

  // Kenan Modu: Aktif turdaki savaşçı bu oyuncuysa tur kartını güncelle
  if (window.__webdnd_currentActiveCombatant && 
      (window.__webdnd_currentActiveCombatant.id === data.id || 
       window.__webdnd_currentActiveCombatant.characterId === ch.id)) {
    Object.assign(window.__webdnd_currentActiveCombatant, {
      hpCurrent: ch.current_hp ?? ch.hp_current,
      hpMax: ch.max_hp ?? ch.hp_max,
      tempHp: ch.temp_hp ?? ch.tempHp ?? 0,
      darkness: ch.darkness,
      maxDarkness: ch.max_darkness,
      ac: ch.ac,
      ac_bonus: ch.ac_bonus,
      stats: ch.stats,
      spell_slots: ch.spell_slots
    });
    renderKenanTurnInfo(window.__webdnd_currentActiveCombatant);
  }

  // DM editör kayıt butonu güncelle
  const btn = document.getElementById('dm-edit-save-btn');
  if (btn && !dmEditTimeout) {
    btn.innerText = "Saved";
    btn.style.backgroundColor = '#27ae60';
  }

  if (editingPlayerId === data.id) {
    renderPlayerAssignedAttacks(allPlayers[data.id]);
    const dmEditAcEl = document.getElementById('dm-edit-ac');
    if (dmEditAcEl && data.updates?.ac !== undefined && document.activeElement !== dmEditAcEl) {
      dmEditAcEl.value = data.updates.ac;
    }
    if (typeof window.__bg3SyncDmPlayerEquipFromServer === 'function' &&
        (data.updates?.inventory !== undefined || data.updates?.equipment !== undefined || data.updates?.ac_override !== undefined)) {
      window.__bg3SyncDmPlayerEquipFromServer(allPlayers[data.id]);
    }
  }

  // Kendi hesabıysa SessionStorage da güncelleyelim.
  if (data.id === myId) {
    sessionStorage.setItem('dnd_character', JSON.stringify(allPlayers[myId].character));
  }
});

// DM Oyuncu Token Boyutu Anlık Soket Güncellemesi
socket.on('tokenSizeUpdated', ({ id, size }) => {
  if (allPlayers[id]) {
    allPlayers[id].size = size;
    if (allPlayers[id].character) {
      allPlayers[id].character.token_size = size;
      allPlayers[id].character.size = size;
    }
  }
  const t = tokens[id];
  if (t) {
    applyTokenStyles(t, allPlayers[id] || { size }, false);
    const hpData = extractHp(allPlayers[id] || {});
    if (hpData.hpCurrent != null) updateHpBadge(t, hpData.hpCurrent, hpData.hpMax);
    if (allPlayers[id]) updateTokenDarknessBar(t, allPlayers[id]);
  }
  renderPlayerInfo();
  if (typeof editingPlayerId !== 'undefined' && editingPlayerId === id) {
    const sizeInput = document.getElementById('dm-edit-size');
    if (sizeInput && document.activeElement !== sizeInput) sizeInput.value = size;
    if (typeof updateDmSizePillActive === 'function') updateDmSizePillActive(size);
  }
});

socket.on('updateTokenPosition', (position) => {
  if (tokens[position.id]) {
    const animUntil = Number(tokens[position.id].dataset?.jumpAnimatingUntil || 0);
    if (!animUntil || Date.now() > animUntil) {
      tokens[position.id].style.left = position.x + 'px';
      tokens[position.id].style.top = position.y + 'px';
    }
  }
  if (allPlayers[position.id]) {
    allPlayers[position.id].x = position.x;
    allPlayers[position.id].y = position.y;
    if (Array.isArray(allPlayers[position.id].activeAuras) && allPlayers[position.id].activeAuras.length > 0 && typeof window.updateDeclarativeAuraRings === 'function') {
      window.updateDeclarativeAuraRings(position.id, position.x, position.y, allPlayers[position.id].size || 50, allPlayers[position.id].activeAuras);
    }
  }
  if (window.__webdnd_markers && window.__webdnd_markers[position.id]) {
    const m = window.__webdnd_markers[position.id];
    m.x = position.x;
    m.y = position.y;
    if (m.objectType === 'explosive' || m.objectType === 'aura' || m.objectType === 'spawner') {
      updateObjectMapRings(position.id, position.x, position.y, m.size || 50, m.objectType, m.objectConfig);
    }
    if (Array.isArray(m.activeAuras) && m.activeAuras.length > 0 && typeof window.updateDeclarativeAuraRings === 'function') {
      window.updateDeclarativeAuraRings(position.id, position.x, position.y, m.size || 50, m.activeAuras);
    }
  }
  if (window.__webdnd_fog?.onTokenMoved) {
    window.__webdnd_fog.onTokenMoved(position?.id || null);
  }
});


socket.on('tokenPresetsUpdated', (presets) => {
  if (Array.isArray(presets)) {
    renderTokenPresetsDropdown(presets);
  }
});

socket.on('itemCatalogSettingsUpdated', (payload) => {
  const allow = payload?.allowPlayerStarterCatalog !== false;
  if (window.__bg3UiHelpers?.setAllowPlayerStarterCatalog) {
    window.__bg3UiHelpers.setAllowPlayerStarterCatalog(allow);
  }
  const dmToggle = document.getElementById('dm-toggle-starter-catalog');
  if (dmToggle) dmToggle.checked = allow;
  if (typeof renderMyCharacterCard === 'function' && role !== 'dm') renderMyCharacterCard();
  if (typeof window.__bg3RefreshOpenEquipWidgets === 'function') window.__bg3RefreshOpenEquipWidgets();
});

socket.on('bg3ItemsUpdated', (items) => {
  if (Array.isArray(items) && window.__bg3UiHelpers) {
    window.__bg3UiHelpers.setBg3ItemsCatalog(items);
    if (typeof window.__bg3RefreshItemForge === 'function') window.__bg3RefreshItemForge();
    if (typeof renderMyCharacterCard === 'function' && role !== 'dm') renderMyCharacterCard();
    if (typeof window.__bg3RefreshOpenEquipWidgets === 'function') window.__bg3RefreshOpenEquipWidgets();
  }
});

socket.on('itemGrantedNotification', (data) => {
  if (!data || !data.item) return;
  const bg3H = window.__bg3UiHelpers;
  const grantedItem = data.item;
  if (bg3H && typeof bg3H.getBg3ItemsCatalog === 'function' && typeof bg3H.setBg3ItemsCatalog === 'function') {
    const cur = bg3H.getBg3ItemsCatalog();
    if (!cur.some(it => it && (it.id === grantedItem.id || (grantedItem.dbId && it.dbId === grantedItem.dbId)))) {
      bg3H.setBg3ItemsCatalog([...cur, grantedItem]);
    }
  }

  const isTargetMe = (data.targetSocketId && typeof myId !== 'undefined' && data.targetSocketId === myId) ||
    (data.characterId && typeof characterData !== 'undefined' && characterData && String(characterData.id) === String(data.characterId));

  const esc = (str) => String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const rarityLabel = (bg3H?.BG3_RARITY_LABELS && bg3H.BG3_RARITY_LABELS[grantedItem.rarity]) || grantedItem.rarity || 'Common';
  const qtyText = Number(data.quantity) > 1 ? ` x${data.quantity}` : '';
  const eqText = data.autoEquippedSlot ? ' (auto-equipped)' : '';

  if (isTargetMe && typeof renderMyCharacterCard === 'function' && role !== 'dm') {
    renderMyCharacterCard();
  }

  if (isTargetMe || (typeof role !== 'undefined' && role === 'dm')) {
    const grantMsg = isTargetMe
      ? `🎁 DM sana <strong>[${esc(grantedItem.name)}]</strong> (${esc(rarityLabel)})${qtyText} verdi!${esc(eqText)}`
      : `🎁 <strong>${esc(grantedItem.name)}</strong>${qtyText} → <strong>${esc(data.characterName || 'Player')}</strong> inventory!`;
    if (window.__webdnd_toast?.show) {
      window.__webdnd_toast.show(grantMsg, {
        variant: 'success',
        category: 'item_grant',
        groupKey: `item_grant:${grantedItem.id || grantedItem.name}`,
        html: true,
        durationMs: 3200
      });
    }
  }
});

// Sayfa ilk yüklendiğinde kontrolleri bağla
setupTokenPresetControls();


// Socket Dinleyicisi: Aura Dalgası Tetiklendiğinde
socket.on('objectAuraPulseApplied', (data) => {
  const { markerId, cx, cy, radius, damage, damageType, affectedTargets } = data || {};
  if (!gameMap) return;

  // Harita üzerinde genişleyen mistik dalga oluştur
  const wave = document.createElement('div');
  wave.className = 'aura-pulse-wave';
  wave.style.setProperty('--wave-diameter', `${(radius || 150) * 2}px`);
  wave.style.left = `${cx}px`;
  wave.style.top = `${cy}px`;
  gameMap.appendChild(wave);
  setTimeout(() => wave.remove(), 800);

  // Etkilenen hedefler üzerinde stagger'lı floating hasar/aura yazısı göster
  if (Array.isArray(affectedTargets)) {
    affectedTargets.forEach(at => {
      const txt = damage > 0 ? `-${damage}` : '✨ AURA';
      if (typeof window.__webdnd_triggerStatusImpact === 'function') {
        window.__webdnd_triggerStatusImpact({
          targetType: at.type || 'marker',
          targetId: at.id,
          text: txt,
          color: '#c084fc'
        });
      }
    });
  }
});

socket.on('saveComplete', () => {
  const btn = document.getElementById('btn-force-save');
  if (btn) {
    btn.innerText = t('save_map', {}, 'Save Map');
    btn.style.backgroundColor = '#e67e22';
  }
  addLog(t('map_manually_saved_log', {}, 'Map manually saved.'), '#27ae60');
});


// ============================================================
// CIZIM SOCKET DINLEYICILERI
// ============================================================
socket.on('draw', (data) => {
  window.__webdnd_drawing?.pushAndRenderRemote(data);
});

socket.on('drawHistory', (history) => {
  window.__webdnd_drawing?.setHistory(history);
});

socket.on('clearDrawing', () => {
  window.__webdnd_drawing?.clearAll();
});

// ============================================================
// 3D POLYHEDRAL QUICK DICE POOL (Server-authoritative rolls)
// ============================================================

(function setupQuickDicePool() {
  const diceApi = window.__webdnd_dice3d;
  if (!diceApi) return;

  const MAX_PHYSICAL = diceApi.MAX_TOTAL_DICE || 20;
  const diceBtns = Array.from(document.querySelectorAll('#dice-panel .dice-btn'));
  const formulaEl = document.getElementById('dice-pool-formula');
  const modInput = document.getElementById('dice-mod-input');
  const modMinusBtn = document.getElementById('dice-mod-minus');
  const modPlusBtn = document.getElementById('dice-mod-plus');
  const modeBtns = Array.from(document.querySelectorAll('#dice-mode-group .dice-mode-btn'));
  const secretBtn = document.getElementById('dice-secret-toggle-btn');
  const rollBtn = document.getElementById('btn-dice-pool-roll');
  const clearBtn = document.getElementById('btn-dice-pool-clear');
  const themeBtn = document.getElementById('dice-theme-btn');
  const themePopover = document.getElementById('bg3-dice-theme-popover');
  const themeSwatches = document.getElementById('dice-theme-swatches');
  const customRow = document.getElementById('dice-custom-colors-row');
  const customFaceInput = document.getElementById('dice-custom-face-color');
  const customNumInput = document.getElementById('dice-custom-number-color');
  const animToggleCb = document.getElementById('dice-anim-toggle-cb');

  const poolState = {
    counts: { 4: 0, 6: 0, 8: 0, 10: 0, 12: 0, 20: 0 },
    order: [],
    modifier: 0,
    mode: 'normal',
    secret: false
  };

  let prefs = diceApi.loadDicePreferences();

  function getActiveThemePayload() {
    if (prefs.theme?.id === 'custom') {
      return {
        id: 'custom',
        faceColor: prefs.customFaceColor,
        numberColor: prefs.customNumberColor
      };
    }
    return diceApi.sanitizeDiceTheme(prefs.theme);
  }

  function getPhysicalCount() {
    let total = 0;
    for (const [sidesStr, cnt] of Object.entries(poolState.counts)) {
      const c = Number(cnt) || 0;
      if (c <= 0) continue;
      const sides = Number(sidesStr);
      const mult = (sides === 20 && (poolState.mode === 'adv' || poolState.mode === 'dis')) ? 2 : 1;
      total += c * mult;
    }
    return total;
  }

  function buildDiceArray() {
    const out = [];
    for (const sides of poolState.order) {
      const cnt = poolState.counts[sides] || 0;
      if (cnt > 0) out.push({ sides, count: cnt });
    }
    return out;
  }

  function clampModifierLocal(val) {
    if (val === '' || val === null || val === undefined) return 0;
    const n = Number(val);
    if (!Number.isFinite(n)) return 0;
    return Math.max(-20, Math.min(20, Math.trunc(n)));
  }

  function enforcePoolCap() {
    while (getPhysicalCount() > MAX_PHYSICAL) {
      if ((poolState.counts[20] || 0) > 0) {
        poolState.counts[20]--;
        if (poolState.counts[20] <= 0) {
          poolState.order = poolState.order.filter(s => s !== 20);
        }
      } else {
        const last = poolState.order[poolState.order.length - 1];
        if (!last) break;
        poolState.counts[last]--;
        if (poolState.counts[last] <= 0) poolState.order.pop();
      }
    }
  }

  function renderPoolUi() {
    diceBtns.forEach(btn => {
      const sides = Number(btn.getAttribute('data-dice'));
      const cnt = poolState.counts[sides] || 0;
      const badge = btn.querySelector('.dice-btn-count');
      btn.classList.toggle('has-queued', cnt > 0);
      if (badge) {
        if (cnt > 0) {
          badge.textContent = `x${cnt}`;
          badge.classList.remove('hidden');
        } else {
          badge.textContent = '';
          badge.classList.add('hidden');
        }
      }
    });

    const list = buildDiceArray();
    if (formulaEl) {
      if (list.length === 0) {
        formulaEl.textContent = 'Select dice to build a pool';
        formulaEl.classList.add('is-empty');
      } else {
        formulaEl.textContent = diceApi.formatDiceFormula(list, poolState.modifier, poolState.mode);
        formulaEl.classList.remove('is-empty');
      }
    }

    if (modInput && document.activeElement !== modInput) {
      modInput.value = String(poolState.modifier);
    }

    modeBtns.forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-dice-mode') === poolState.mode);
    });

    if (secretBtn) {
      const activeSecret = (role === 'dm') && poolState.secret;
      secretBtn.classList.toggle('active', activeSecret);
      secretBtn.setAttribute('aria-pressed', activeSecret ? 'true' : 'false');
    }

    if (rollBtn) {
      rollBtn.disabled = list.length === 0;
    }
    if (clearBtn) {
      clearBtn.disabled = list.length === 0 && poolState.modifier === 0;
    }
  }

  function emitDiceRoll(diceArray, modifierVal) {
    if (!Array.isArray(diceArray) || diceArray.length === 0) return;
    socket.emit('rollDice', {
      dice: diceArray,
      modifier: clampModifierLocal(modifierVal),
      mode: poolState.mode,
      secret: role === 'dm' && poolState.secret,
      theme: getActiveThemePayload()
    });
  }

  function addDieToPool(sides) {
    const mult = (sides === 20 && (poolState.mode === 'adv' || poolState.mode === 'dis')) ? 2 : 1;
    if (getPhysicalCount() + mult > MAX_PHYSICAL) {
      if (window.__webdnd_toast?.show) {
        window.__webdnd_toast.show(`Max ${MAX_PHYSICAL} physical dice per roll.`, {
          variant: 'warning',
          category: 'dice_limit',
          durationMs: 2200
        });
      }
      return;
    }
    if (!poolState.counts[sides]) {
      poolState.counts[sides] = 0;
      poolState.order.push(sides);
    }
    poolState.counts[sides]++;
    renderPoolUi();
  }

  diceBtns.forEach(btn => {
    const sides = Number(btn.getAttribute('data-dice'));
    if (!sides) return;

    // Left-click: queue +1 die into pool
    btn.addEventListener('click', (ev) => {
      ev.preventDefault();
      addDieToPool(sides);
    });

    // Right-click: suppress browser context menu & instant-roll 1 die without clearing pool
    btn.addEventListener('contextmenu', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      emitDiceRoll([{ sides, count: 1 }], poolState.modifier);
    });
  });

  if (modMinusBtn) {
    modMinusBtn.addEventListener('click', () => {
      poolState.modifier = clampModifierLocal(poolState.modifier - 1);
      renderPoolUi();
    });
  }
  if (modPlusBtn) {
    modPlusBtn.addEventListener('click', () => {
      poolState.modifier = clampModifierLocal(poolState.modifier + 1);
      renderPoolUi();
    });
  }
  if (modInput) {
    modInput.addEventListener('input', () => {
      poolState.modifier = clampModifierLocal(modInput.value);
      renderPoolUi();
    });
    modInput.addEventListener('change', () => {
      poolState.modifier = clampModifierLocal(modInput.value);
      modInput.value = String(poolState.modifier);
      renderPoolUi();
    });
  }

  modeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const m = btn.getAttribute('data-dice-mode');
      poolState.mode = (m === 'adv' || m === 'dis') ? m : 'normal';
      enforcePoolCap();
      renderPoolUi();
    });
  });

  if (secretBtn) {
    secretBtn.addEventListener('click', () => {
      if (role !== 'dm') {
        poolState.secret = false;
        return;
      }
      poolState.secret = !poolState.secret;
      renderPoolUi();
    });
  }

  if (rollBtn) {
    rollBtn.addEventListener('click', () => {
      const list = buildDiceArray();
      if (list.length === 0) return;
      emitDiceRoll(list, poolState.modifier);
      // Clear queued dice after rolling while preserving modifier/mode/theme preferences
      Object.keys(poolState.counts).forEach(k => { poolState.counts[k] = 0; });
      poolState.order = [];
      renderPoolUi();
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      Object.keys(poolState.counts).forEach(k => { poolState.counts[k] = 0; });
      poolState.order = [];
      poolState.modifier = 0;
      renderPoolUi();
    });
  }

  // Theme Popover UI
  function renderThemePopover() {
    if (!themeSwatches) return;
    themeSwatches.innerHTML = '';
    const activeId = prefs.theme?.id || 'obsidian_gold';

    diceApi.ALLOWED_THEME_IDS.forEach(themeId => {
      const def = diceApi.DICE_THEMES[themeId];
      if (!def) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `dice-theme-swatch-btn${activeId === themeId ? ' active' : ''}`;
      btn.dataset.themeId = themeId;

      const dotStyle = themeId === 'custom'
        ? `background:${prefs.customFaceColor}; color:${prefs.customNumberColor};`
        : `background:${def.swatch}; color:${def.swatchAccent};`;

      btn.innerHTML = `<span class="dice-theme-dot" style="${dotStyle}">20</span><span class="dice-theme-name">${escapeHtml(def.label)}</span>`;
      btn.addEventListener('click', () => {
        const nextTheme = themeId === 'custom'
          ? { id: 'custom', faceColor: prefs.customFaceColor, numberColor: prefs.customNumberColor }
          : { id: themeId };
        prefs = diceApi.saveDicePreferences({
          ...prefs,
          theme: nextTheme
        });
        renderThemePopover();
      });
      themeSwatches.appendChild(btn);
    });

    if (customRow) {
      customRow.classList.toggle('hidden', activeId !== 'custom');
    }
    if (customFaceInput) customFaceInput.value = prefs.customFaceColor;
    if (customNumInput) customNumInput.value = prefs.customNumberColor;
    if (animToggleCb) animToggleCb.checked = prefs.animationsEnabled !== false;
  }

  if (customFaceInput) {
    customFaceInput.addEventListener('input', () => {
      if (!diceApi.isValidHexColor(customFaceInput.value)) return;
      prefs = diceApi.saveDicePreferences({
        ...prefs,
        customFaceColor: customFaceInput.value.toUpperCase(),
        theme: { id: 'custom', faceColor: customFaceInput.value.toUpperCase(), numberColor: prefs.customNumberColor }
      });
      renderThemePopover();
    });
  }

  if (customNumInput) {
    customNumInput.addEventListener('input', () => {
      if (!diceApi.isValidHexColor(customNumInput.value)) return;
      prefs = diceApi.saveDicePreferences({
        ...prefs,
        customNumberColor: customNumInput.value.toUpperCase(),
        theme: { id: 'custom', faceColor: prefs.customFaceColor, numberColor: customNumInput.value.toUpperCase() }
      });
      renderThemePopover();
    });
  }

  if (animToggleCb) {
    animToggleCb.addEventListener('change', () => {
      prefs = diceApi.saveDicePreferences({
        ...prefs,
        animationsEnabled: Boolean(animToggleCb.checked)
      });
    });
  }

  if (themeBtn && themePopover) {
    const closeThemePopover = () => {
      themePopover.classList.add('hidden');
      themeBtn.setAttribute('aria-expanded', 'false');
    };

    themeBtn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const willOpen = themePopover.classList.contains('hidden');
      if (willOpen) {
        prefs = diceApi.loadDicePreferences();
        renderThemePopover();
        themePopover.classList.remove('hidden');
        themeBtn.setAttribute('aria-expanded', 'true');
      } else {
        closeThemePopover();
      }
    });

    themePopover.addEventListener('click', (ev) => ev.stopPropagation());
    document.addEventListener('click', closeThemePopover);
    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && !themePopover.classList.contains('hidden')) {
        closeThemePopover();
      }
    });
  }

  renderThemePopover();
  renderPoolUi();
}());

socket.on('diceRolled', (data) => {
  if (!data || typeof data !== 'object') return;
  window.__webdnd_sfx?.play?.('dice_roll');

  const diceApi = window.__webdnd_dice3d;
  if (diceApi && typeof diceApi.showRollStage === 'function') {
    diceApi.showRollStage(data);
  }

  if (diceApi && typeof diceApi.formatDiceRollLogEntry === 'function' && window.__webdnd_combatLog?.add) {
    const logEntry = diceApi.formatDiceRollLogEntry(data);
    window.__webdnd_combatLog.add(logEntry);
  } else {
    const safeRollerName = escapeHtml(data.rollerName || 'Player');
    const total = Number.isFinite(Number(data.total)) ? Number(data.total) : (Number(data.result) || 0);
    addLogHtml(`<span style="font-weight:bold;">${safeRollerName}</span> rolled ${escapeHtml(data.formula || `d${data.diceType || 20}`)}: <strong>${total}</strong>`);
  }
});


// Socket senkronizasyonu
socket.on('customEffectsUpdated', (presets) => {
  if (Array.isArray(presets)) {
    currentStatusPresets = presets;
    renderStatusPresets();
    populateTokenEditorEffectSelect(document.getElementById('dm-marker-add-effect-select'));
    populateTokenEditorEffectSelect(document.getElementById('dm-player-add-effect-select'));
    populateTokenEditorEffectSelect(document.getElementById('dm-marker-obj-effect-select'));
    populateTokenEditorEffectSelect(document.getElementById('dm-marker-edit-obj-effect-select'));
  }
});

socket.on('tokenEffectsUpdated', (data) => {
  if (allPlayers[data.id]) {
    allPlayers[data.id].activeEffects = data.activeEffects;
    if (allPlayers[data.id].character) {
      allPlayers[data.id].character.activeEffects = data.activeEffects;
    }
    const t = tokens[data.id];
    if (t) {
      updateTokenStatusBadges(t, allPlayers[data.id]);
    } else {
      updateToken(allPlayers[data.id]);
    }
    if (editingPlayerId === data.id) {
      renderPlayerEditorActiveEffects(allPlayers[data.id]);
    }
    if (role !== 'dm' && data.id === myId) {
      renderMyCharacterCard();
    }
  }
  refreshStatusToolboxTargets();
});

socket.on('concentrationUpdated', (data) => {
  if (!data) return;
  if (data.targetType === 'marker' && window.__webdnd_markers && window.__webdnd_markers[data.targetId]) {
    window.__webdnd_markers[data.targetId].concentration = data.concentration || null;
    updateToken(window.__webdnd_markers[data.targetId]);
  } else {
    const p = (data.socketId && allPlayers[data.socketId])
      || Object.values(allPlayers).find(pl => pl.id === data.targetId || (pl.character && String(pl.character.id) === String(data.targetId)));
    if (p) {
      p.concentration = data.concentration || null;
      if (p.character) p.character.concentration = data.concentration || null;
      const t = tokens[p.id];
      if (t) updateTokenStatusBadges(t, p);
      else updateToken(p);
    }
  }
});

socket.on('logMessage', (data) => {
  if (!data || !data.message) return;
  if (data.fromStructured && window.__webdnd_combatLog) return;
  addLog(data.message, data.color || '#e5c158');
});

socket.on('combatLogEntry', (entry) => {
  if (!entry) return;
  if (window.__webdnd_combatLog && typeof window.__webdnd_combatLog.add === 'function') {
    window.__webdnd_combatLog.add(entry);
  } else if (entry.summary) {
    addLog(entry.summary, '#e5c158');
  }
});

socket.on('combatLogHistory', (entries) => {
  if (!Array.isArray(entries)) return;
  if (window.__webdnd_combatLog && typeof window.__webdnd_combatLog.setHistory === 'function') {
    window.__webdnd_combatLog.setHistory(entries);
  }
});

socket.on('tokenJumped', (data) => {
  if (!data) return;
  const domKey = data.id || data.targetId;
  const tokEl = tokens[domKey] || tokens[data.targetId];
  if (allPlayers[domKey]) {
    allPlayers[domKey].x = data.toX;
    allPlayers[domKey].y = data.toY;
  }
  if (window.__webdnd_markers && window.__webdnd_markers[domKey]) {
    window.__webdnd_markers[domKey].x = data.toX;
    window.__webdnd_markers[domKey].y = data.toY;
  }
  if (tokEl && typeof window.__webdnd_animateTokenJumpArc === 'function') {
    window.__webdnd_animateTokenJumpArc(tokEl, data.fromX, data.fromY, data.toX, data.toY, data.durationMs || 250);
  } else if (tokEl) {
    tokEl.style.left = `${data.toX}px`;
    tokEl.style.top = `${data.toY}px`;
  }
  const sfx = window.__webdnd_sfx;
  if (sfx && typeof sfx.play === 'function') {
    const fog = window.__webdnd_fog;
    const isDmUser = typeof role !== 'undefined' && role === 'dm';
    const tType = data.targetType || (window.__webdnd_markers?.[domKey] ? 'marker' : 'character');
    let isVisible = true;
    if (!isDmUser && fog && fog.isFogEnabled?.()) {
      if (typeof fog.isTokenVisibleToCurrentClient === 'function') {
        const startVis = (data.fromX != null && data.fromY != null)
          ? fog.isTokenVisibleToCurrentClient(tType, domKey, { x: Number(data.fromX) + 25, y: Number(data.fromY) + 25 })
          : false;
        const endVis = (data.toX != null && data.toY != null)
          ? fog.isTokenVisibleToCurrentClient(tType, domKey, { x: Number(data.toX) + 25, y: Number(data.toY) + 25 })
          : false;
        isVisible = startVis || endVis;
      } else {
        isVisible = !tokEl || !tokEl.classList.contains('token-fog-hidden');
      }
    }
    const allowed = typeof sfx.shouldPlaySpatialSfx === 'function'
      ? sfx.shouldPlaySpatialSfx({ isDm: isDmUser, fogEnabled: Boolean(fog?.isFogEnabled?.()), isVisibleToPlayer: isVisible })
      : isVisible;
    if (allowed) {
      sfx.play('jump');
    }
  }
});

socket.on('tokenAltitudeUpdated', (data) => {
  if (!data) return;
  const alt = Number(data.altitude) || 0;
  if (data.targetType === 'marker' && window.__webdnd_markers?.[data.targetId]) {
    const m = window.__webdnd_markers[data.targetId];
    m.altitude = alt;
    if (data.altitudeLocked !== undefined) m.altitudeLocked = Boolean(data.altitudeLocked);
    if (data.canFly !== undefined) { m.can_fly = Boolean(data.canFly); m.canFly = m.can_fly; }
    if (data.flySpeed !== undefined) { m.fly_speed = Number(data.flySpeed) || 0; m.flySpeed = m.fly_speed; }
    if (data.canHover !== undefined) { m.can_hover = Boolean(data.canHover); m.canHover = m.can_hover; }
    const t = tokens[data.targetId];
    if (t) updateTokenStatusBadges(t, m);
  } else {
    const pKey = data.socketId && allPlayers[data.socketId]
      ? data.socketId
      : Object.keys(allPlayers || {}).find(k => allPlayers[k]?.id === data.targetId || allPlayers[k]?.character?.id === data.targetId);
    if (pKey && allPlayers[pKey]) {
      const p = allPlayers[pKey];
      p.altitude = alt;
      if (data.altitudeLocked !== undefined) p.altitudeLocked = Boolean(data.altitudeLocked);
      if (p.character) p.character.altitude = alt;
      const t = tokens[pKey];
      if (t) updateTokenStatusBadges(t, p);
    }
  }
  if (typeof window.__webdnd_refreshCombatUi === 'function') {
    window.__webdnd_refreshCombatUi();
  }
});


// Socket batch atama sonucu dinleyicisi
socket.on('batchAssignAttacksResult', (res) => {
  if (res && res.success) {
    const msg = `⚡ Batch-assigned actions to <strong>${res.count} token(s)</strong>!`;
    if (window.__webdnd_toast?.show) {
      window.__webdnd_toast.show(msg, { variant: 'success', category: 'save', groupKey: 'batch_assign', html: true, durationMs: 2800 });
    }
  }
});

// Spawner düşman doğurma görsel ve ses animasyonu
socket.on('spawnerSpawned', (data) => {
  const mapContent = document.getElementById('map-content');
  if (mapContent && data && data.x != null && data.y != null) {
    const burst = document.createElement('div');
    burst.className = 'spawner-summon-burst';
    burst.style.left = `${data.x + 25}px`;
    burst.style.top = `${data.y + 25}px`;
    mapContent.appendChild(burst);
    setTimeout(() => { if (burst.parentNode) burst.parentNode.removeChild(burst); }, 1500);
  }
  window.__webdnd_sfx?.play?.('spell_cast');
});

// Paylaşımlı Saldırı Darbe / Vuruş Efekti Motoru (Hem DM hem tüm Oyuncular için)
(function setupSharedHitImpactEngine() {
  const localExecutedImpactIds = new Set();
  const tokenFloatingQueues = new Map();
  const FLOAT_OFFSETS = [
    { dx: 0, dy: 0 },
    { dx: -22, dy: -14 },
    { dx: 22, dy: -10 },
    { dx: -16, dy: -26 },
    { dx: 18, dy: -24 },
    { dx: 0, dy: -32 }
  ];

  function scheduleTokenFloatingEntry(targetType, targetId, renderFn) {
    const key = `${targetType || 'marker'}:${targetId || ''}`;
    const now = Date.now();
    const stateQ = tokenFloatingQueues.get(key) || { nextAt: 0, idx: 0 };
    const scheduledAt = Math.max(now, stateQ.nextAt);
    const delay = Math.max(0, scheduledAt - now);
    const offset = FLOAT_OFFSETS[stateQ.idx % FLOAT_OFFSETS.length];
    tokenFloatingQueues.set(key, {
      nextAt: scheduledAt + 185,
      idx: (stateQ.idx + 1) % FLOAT_OFFSETS.length
    });
    if (delay === 0) {
      renderFn(offset);
    } else {
      setTimeout(() => renderFn(offset), delay);
    }
  }

  function getMissFloatingLabel() {
    if (window.I18n && typeof window.I18n.t === 'function') {
      const fallback = window.I18n.getLanguage?.() === 'en' ? 'MISS' : 'ISKA';
      return window.I18n.t('floating_miss_text', {}, fallback);
    }
    return 'ISKA';
  }

  function playMissSoundShared() {
    window.__webdnd_sfx?.play?.('miss');
  }

  function playHitSoundShared(options = {}) {
    const sfx = window.__webdnd_sfx;
    if (!sfx || typeof sfx.play !== 'function') return;
    const { isCritical = false, attackType = 'physical', damageType = '', damage = 10 } = options;
    const cue = typeof sfx.resolveImpactSfxCue === 'function'
      ? sfx.resolveImpactSfxCue({ isCritical, attackType, damageType, damage })
      : (isCritical ? 'crit_hit' : (attackType === 'spell' ? 'spell_cast' : 'melee_hit'));
    if (cue) {
      sfx.play(cue, { damageType });
    }
  }

  function findTargetTokenEl(targetType, targetId) {
    if (!targetId) return null;
    const idStr = String(targetId);
    if (tokens && tokens[idStr]) return tokens[idStr];
    if (targetType === 'character' && allPlayers) {
      const p = Object.values(allPlayers).find(pl => pl.character && String(pl.character.id) === idStr);
      if (p && tokens[p.id]) return tokens[p.id];
    }
    return document.querySelector(`.token[data-id="${idStr}"]`) ||
           document.querySelector(`.token[data-character-id="${idStr}"]`);
  }

  function spawnSingleHitOnToken({ targetType, targetId, damage, isCritical, attackType, offset, silentSound = false, silentShake = false }) {
    if (!silentSound) {
      playHitSoundShared({ isCritical, attackType, damage });
    }

    if (!silentShake) {
      const gameMapEl = document.getElementById('game-map');
      if (gameMapEl) {
        const shakeClass = isCritical ? 'map-screen-shake-crit' : 'map-screen-shake';
        gameMapEl.classList.remove('map-screen-shake', 'map-screen-shake-crit');
        void gameMapEl.offsetWidth;
        gameMapEl.classList.add(shakeClass);
        setTimeout(() => gameMapEl.classList.remove(shakeClass), isCritical ? 360 : 250);
      }
    }

    const mapContent = document.getElementById('map-content');
    const tokenEl = findTargetTokenEl(targetType, targetId);
    if (!tokenEl || !mapContent) return;

    tokenEl.classList.remove('token-impact-shake');
    void tokenEl.offsetWidth;
    tokenEl.classList.add('token-impact-shake');
    setTimeout(() => tokenEl.classList.remove('token-impact-shake'), 460);

    const tokenLeft = parseFloat(tokenEl.style.left) || tokenEl.offsetLeft || 0;
    const tokenTop = parseFloat(tokenEl.style.top) || tokenEl.offsetTop || 0;
    const tokenSize = tokenEl.offsetWidth || 50;
    const cx = tokenLeft + tokenSize / 2;
    const cy = tokenTop + tokenSize / 2;

    const strikeFx = document.createElement('div');
    strikeFx.className = `impact-strike-fx ${isCritical ? 'is-critical' : ''}`;
    strikeFx.style.left = `${cx}px`;
    strikeFx.style.top = `${cy}px`;

    const slash = document.createElement('div');
    slash.className = 'impact-strike-slash';
    strikeFx.appendChild(slash);

    const ring = document.createElement('div');
    ring.className = 'impact-strike-ring';
    strikeFx.appendChild(ring);

    mapContent.appendChild(strikeFx);
    setTimeout(() => strikeFx.remove(), 550);

    const floatText = document.createElement('div');
    floatText.className = `token-floating-dmg ${isCritical ? 'is-critical' : ''}`;
    floatText.textContent = isCritical ? `💥 CRIT! -${damage}` : `-${damage}`;
    floatText.style.left = `${cx + (offset?.dx || 0)}px`;
    floatText.style.top = `${tokenTop + (offset?.dy || 0)}px`;

    mapContent.appendChild(floatText);
    setTimeout(() => floatText.remove(), 1700);
  }

  function spawnSingleMissOnToken({ targetType, targetId, offset, silentSound = false }) {
    if (!silentSound) {
      playMissSoundShared();
    }

    const mapContent = document.getElementById('map-content');
    const tokenEl = findTargetTokenEl(targetType, targetId);
    if (!tokenEl || !mapContent) return;

    tokenEl.classList.remove('token-miss-dodge');
    void tokenEl.offsetWidth;
    tokenEl.classList.add('token-miss-dodge');
    setTimeout(() => tokenEl.classList.remove('token-miss-dodge'), 380);

    const tokenLeft = parseFloat(tokenEl.style.left) || tokenEl.offsetLeft || 0;
    const tokenTop = parseFloat(tokenEl.style.top) || tokenEl.offsetTop || 0;
    const tokenSize = tokenEl.offsetWidth || 50;
    const cx = tokenLeft + tokenSize / 2;

    const missText = document.createElement('div');
    missText.className = 'token-floating-miss';
    missText.textContent = getMissFloatingLabel();
    missText.style.left = `${cx + (offset?.dx || 0)}px`;
    missText.style.top = `${tokenTop + (offset?.dy || 0)}px`;

    mapContent.appendChild(missText);
    setTimeout(() => missText.remove(), 1550);
  }

  function recordImpactId(impactId) {
    if (!impactId) return;
    localExecutedImpactIds.add(impactId);
    setTimeout(() => localExecutedImpactIds.delete(impactId), 20000);
  }

  function triggerHitImpactShared(data) {
    const { targetType, targetId, damage, isCritical, attackType, impactId, attackOutcomes, silentSound = false, silentShake = false } = data || {};
    recordImpactId(impactId);

    if (Array.isArray(attackOutcomes) && attackOutcomes.length > 0) {
      let scheduledHit = false;
      attackOutcomes.forEach((outcome, idx) => {
        if (outcome.hit && (Number(outcome.damage) || 0) > 0) {
          scheduledHit = true;
          scheduleTokenFloatingEntry(targetType, targetId, (offset) => {
            spawnSingleHitOnToken({
              targetType,
              targetId,
              damage: outcome.damage,
              isCritical: Boolean(outcome.isCritical),
              attackType: outcome.attackType || attackType,
              offset,
              silentSound: silentSound || idx > 0,
              silentShake: silentShake || idx > 0
            });
          });
        } else if (!outcome.hit) {
          scheduleTokenFloatingEntry(targetType, targetId, (offset) => {
            spawnSingleMissOnToken({ targetType, targetId, offset, silentSound: silentSound || idx > 0 });
          });
        }
      });
      if (!scheduledHit && (Number(damage) || 0) > 0) {
        scheduleTokenFloatingEntry(targetType, targetId, (offset) => {
          spawnSingleHitOnToken({ targetType, targetId, damage, isCritical, attackType, offset, silentSound, silentShake });
        });
      }
      return;
    }

    if ((Number(damage) || 0) > 0) {
      scheduleTokenFloatingEntry(targetType, targetId, (offset) => {
        spawnSingleHitOnToken({ targetType, targetId, damage, isCritical, attackType, offset, silentSound, silentShake });
      });
    }
  }

  function triggerMissImpactShared(data) {
    const { targetType, targetId, missCount = 1, impactId, attackOutcomes, silentSound = false } = data || {};
    recordImpactId(impactId);

    if (Array.isArray(attackOutcomes) && attackOutcomes.length > 0) {
      const misses = attackOutcomes.filter(o => !o.hit);
      const count = misses.length || Math.max(1, parseInt(missCount, 10) || 1);
      for (let i = 0; i < count; i++) {
        scheduleTokenFloatingEntry(targetType, targetId, (offset) => {
          spawnSingleMissOnToken({ targetType, targetId, offset, silentSound: silentSound || i > 0 });
        });
      }
      return;
    }

    const total = Math.max(1, Math.min(20, parseInt(missCount, 10) || 1));
    for (let i = 0; i < total; i++) {
      scheduleTokenFloatingEntry(targetType, targetId, (offset) => {
        spawnSingleMissOnToken({ targetType, targetId, offset, silentSound: silentSound || i > 0 });
      });
    }
  }

  function spawnStatusFloatingOnToken({ targetType, targetId, text, color = '#fbbf24', offset }) {
    const mapContent = document.getElementById('map-content');
    const tokenEl = findTargetTokenEl(targetType, targetId);
    if (!tokenEl || !mapContent || !text) return;

    const tokenLeft = parseFloat(tokenEl.style.left) || tokenEl.offsetLeft || 0;
    const tokenTop = parseFloat(tokenEl.style.top) || tokenEl.offsetTop || 0;
    const tokenSize = tokenEl.offsetWidth || 50;
    const cx = tokenLeft + tokenSize / 2;

    const stEl = document.createElement('div');
    stEl.className = 'token-floating-miss';
    stEl.style.color = color;
    stEl.style.borderColor = color;
    stEl.textContent = text;
    stEl.style.left = `${cx + (offset?.dx || 0)}px`;
    stEl.style.top = `${tokenTop - 10 + (offset?.dy || 0)}px`;

    mapContent.appendChild(stEl);
    setTimeout(() => stEl.remove(), 1850);
  }

  function triggerStatusImpactShared(data) {
    const { targetType, targetId, text, color = '#f87171', impactId } = data || {};
    if (!text) return;
    recordImpactId(impactId);
    scheduleTokenFloatingEntry(targetType, targetId, (offset) => {
      spawnStatusFloatingOnToken({ targetType, targetId, text, color, offset });
    });
  }

  window.__webdnd_triggerHitImpact = triggerHitImpactShared;
  window.__webdnd_triggerMissImpact = triggerMissImpactShared;
  window.__webdnd_triggerStatusImpact = triggerStatusImpactShared;
  window.__webdnd_recordImpactId = recordImpactId;

  socket.on('combatImpactBatch', (batch) => {
    if (!batch || typeof batch !== 'object') return;
    if (typeof window.__webdnd_playCombatImpactBatch === 'function') {
      window.__webdnd_playCombatImpactBatch(batch);
    }
  });

  socket.on('attackHitImpact', (data) => {
    if (!data) return;
    if (data.senderSocketId && typeof socket !== 'undefined' && data.senderSocketId === socket.id) return;
    if (data.impactId && localExecutedImpactIds.has(data.impactId)) return;
    triggerHitImpactShared(data);
  });

  socket.on('attackMissImpact', (data) => {
    if (!data) return;
    if (data.senderSocketId && typeof socket !== 'undefined' && data.senderSocketId === socket.id) return;
    if (data.impactId && localExecutedImpactIds.has(data.impactId)) return;
    triggerMissImpactShared(data);
  });

  socket.on('weaponActionStatusImpact', (data) => {
    if (!data) return;
    if (data.senderSocketId && typeof socket !== 'undefined' && data.senderSocketId === socket.id) return;
    if (data.impactId && localExecutedImpactIds.has(data.impactId)) return;
    triggerStatusImpactShared(data);
  });

  window.__webdnd_findTargetTokenEl = findTargetTokenEl;

  // Modalları ESC tuşu ve arka plan (backdrop) tıklamasıyla tutarlı kapatma
  const closableModalIds = [
    'dm-marker-editor-modal',
    'dm-attack-presets-modal',
    'dm-status-toolbox-modal',
    'dm-batch-attacks-modal',
    'token-preset-manager-modal'
  ];

  closableModalIds.forEach(id => {
    const modal = document.getElementById(id);
    if (!modal) return;
    let backdropMouseDown = false;
    modal.addEventListener('mousedown', (e) => {
      backdropMouseDown = (e.target === modal);
    });
    modal.addEventListener('click', (e) => {
      if (backdropMouseDown && e.target === modal) {
        modal.classList.add('hidden');
      }
      backdropMouseDown = false;
    });
  });

  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    for (const id of closableModalIds) {
      const m = document.getElementById(id);
      if (m && !m.classList.contains('hidden')) {
        m.classList.add('hidden');
      }
    }
  });
})();

// Şifa etki göstergesi (Floating Combat Healing)
socket.on('combatHealImpact', (data) => {
  if (!data) return;
  const amount = data.amount || data.heal;
  const targetType = data.targetType || data.recipientType;
  const targetId = data.targetId || data.recipientId;
  if (!amount || !targetId) return;
  window.__webdnd_sfx?.play?.('heal_potion');

  const targetEl = typeof window.__webdnd_findTargetTokenEl === 'function'
    ? window.__webdnd_findTargetTokenEl(targetType, targetId)
    : document.querySelector(`.token[data-id="${targetId}"]`);
  const mapContent = document.getElementById('map-content');
  if (targetEl && mapContent) {
    const tLeft = parseFloat(targetEl.style.left) || targetEl.offsetLeft || 0;
    const tTop = parseFloat(targetEl.style.top) || targetEl.offsetTop || 0;
    const tSize = targetEl.offsetWidth || 50;

    const floatHeal = document.createElement('div');
    floatHeal.className = 'token-floating-heal';
    floatHeal.textContent = `💚 +${amount}`;
    floatHeal.style.left = `${tLeft + tSize / 2}px`;
    floatHeal.style.top = `${tTop}px`;
    mapContent.appendChild(floatHeal);
    setTimeout(() => { if (floatHeal.parentNode) floatHeal.parentNode.removeChild(floatHeal); }, 1800);
  }
});

// DM Kaynak Müdahalesi & Hata Bildirim Toastları (BG3 Action Economy)
function showResourceToastBanner(message, { icon = '✨', color = '#fbbf24', isError = false, category = null, groupKey = null } = {}) {
  if (!message) return;
  if (window.__webdnd_toast?.show) {
    window.__webdnd_toast.show(`${icon} ${escapeHtml(message)}`, {
      variant: isError ? 'error' : 'info',
      category: category || (isError ? 'warning' : 'info'),
      groupKey: groupKey || `res_toast:${String(message).slice(0, 32)}`,
      html: true,
      durationMs: isError ? 2800 : 2800
    });
    return;
  }
  const mapEl = document.getElementById('game-map');
  if (!mapEl) return;
  const toast = document.createElement('div');
  toast.className = `webdnd-toast ${isError ? 'is-error' : 'is-info'}`;
  if (color) toast.style.borderColor = color;
  toast.innerHTML = `<span>${icon} ${escapeHtml(message)}</span>`;
  mapEl.appendChild(toast);
  setTimeout(() => {
    if (toast.parentNode) toast.parentNode.removeChild(toast);
  }, 2800);
}
window.__webdnd_showResourceToast = showResourceToastBanner;

socket.on('turnResourceNotification', (data) => {
  if (!data || !data.message) return;
  showResourceToastBanner(data.message, {
    icon: data.icon || '🎁',
    color: data.color || '#fbbf24',
    isError: false
  });
});

socket.on('turnResourceError', (data) => {
  if (!data || !data.message) return;
  showResourceToastBanner(data.message, {
    icon: '⚠️',
    color: '#ef4444',
    isError: true
  });
});

function spawnMapTokenFloatingText(data) {
  if (!data || !data.text) return;
  const targetType = data.targetType || 'character';
  const targetId = data.targetId || data.combatantId;
  if (typeof window.__webdnd_triggerStatusImpact === 'function') {
    window.__webdnd_triggerStatusImpact({
      targetType,
      targetId,
      text: data.text,
      color: data.color || '#fbbf24',
      impactId: data.impactId || null
    });
    return;
  }
  let targetEl = null;
  if (targetId && typeof window.__webdnd_findTargetTokenEl === 'function') {
    targetEl = window.__webdnd_findTargetTokenEl(targetType, targetId);
  }
  if (!targetEl && targetId) {
    targetEl = document.querySelector(`.token[data-id="${targetId}"]`) ||
               document.querySelector(`.token[data-character-id="${targetId}"]`);
  }
  const mapContent = document.getElementById('map-content');
  if (targetEl && mapContent) {
    const tLeft = parseFloat(targetEl.style.left) || targetEl.offsetLeft || 0;
    const tTop = parseFloat(targetEl.style.top) || targetEl.offsetTop || 0;
    const tSize = targetEl.offsetWidth || 50;
    const floatEl = document.createElement('div');
    floatEl.className = 'token-floating-common-action';
    if (data.color) {
      floatEl.style.color = data.color;
      floatEl.style.borderColor = data.color;
    }
    floatEl.textContent = data.text;
    floatEl.style.left = `${tLeft + tSize / 2}px`;
    floatEl.style.top = `${Math.max(4, tTop - 12)}px`;
    mapContent.appendChild(floatEl);
    setTimeout(() => { if (floatEl.parentNode) floatEl.parentNode.removeChild(floatEl); }, 1750);
  }
}

socket.on('commonActionFeedback', spawnMapTokenFloatingText);
socket.on('statusFloatingText', (data) => {
  if (data) {
    // Structural codes first (never depend solely on localized display strings)
    const cue = String(data.sfxCue || '').toLowerCase();
    const evt = String(data.eventType || '').toLowerCase();
    if (cue === 'concentration_break' || evt === 'concentration_break') {
      window.__webdnd_sfx?.play?.('concentration_break');
    } else if (cue === 'immune_block' || evt === 'immune_block' || evt === 'shield_block' || data.status === 'immune') {
      window.__webdnd_sfx?.play?.('immune_block');
    } else if (data.text) {
      const txt = String(data.text);
      if (/concentration broken|odak bozuldu/i.test(txt)) {
        window.__webdnd_sfx?.play?.('concentration_break');
      } else if (/immune|blocked|shield|bağışık|kalkan/i.test(txt)) {
        window.__webdnd_sfx?.play?.('immune_block');
      }
    }
  }
  spawnMapTokenFloatingText(data);
});
socket.on('concentrationBroken', () => {
  window.__webdnd_sfx?.play?.('concentration_break');
});
socket.on('itemEffectTriggered', (data) => {
  if (!data) return;
  const text = data.floatingText || data.text || (data.itemName ? `✨ ${data.itemName}` : '');
  if (!text) return;
  if (
    data.sfxCue === 'immune_block' ||
    data.eventType === 'immune_block' ||
    data.status === 'immune' ||
    data.trigger === 'immunity' ||
    /immune|bağışık/i.test(String(text))
  ) {
    window.__webdnd_sfx?.play?.('immune_block');
  }
  spawnMapTokenFloatingText({ ...data, text, color: data.color || '#c084fc' });
});

socket.on('concentrationUpdated', (data) => {
  if (!data) return;
  if (data.targetType === 'marker' && data.targetId && window.__webdnd_markers?.[data.targetId]) {
    const m = window.__webdnd_markers[data.targetId];
    m.concentration = data.concentration || null;
    const tEl = tokens[data.targetId];
    if (tEl && typeof updateTokenStatusBadges === 'function') {
      updateTokenStatusBadges(tEl, m);
    }
  } else {
    const sid = data.socketId || Object.keys(allPlayers || {}).find(
      k => String(k) === String(data.targetId) || String(allPlayers[k]?.character?.id || '') === String(data.targetId)
    );
    if (sid && allPlayers[sid]) {
      allPlayers[sid].concentration = data.concentration || null;
      if (allPlayers[sid].character) {
        allPlayers[sid].character.concentration = data.concentration || null;
      }
      const tEl = tokens[sid];
      if (tEl && typeof updateTokenStatusBadges === 'function') {
        updateTokenStatusBadges(tEl, allPlayers[sid]);
      }
    }
  }
});

socket.on('concentrationCheckPrompt', (data) => {
  if (role !== 'dm' || !data) return;
  const mapContainer = document.getElementById('game-map');
  if (!mapContainer) return;
  const promptEl = document.createElement('div');
  promptEl.className = 'bg3-conc-dm-prompt';
  promptEl.innerHTML = `
    <div style="font-weight:800; color:#e9d5ff; margin-bottom:4px;">🔮 Concentration Check (DC ${data.dc})</div>
    <div style="font-size:11px; color:#cbd5e1; margin-bottom:8px;">${data.targetName || 'Target'} (${data.spellName || 'Spell'}) — took ${data.damageTaken || 0} damage</div>
    <div style="display:flex; gap:6px;">
      <button type="button" class="bg3-dm-mini-pill" data-conc-act="roll_save">🎲 Roll Save</button>
      <button type="button" class="bg3-dm-mini-pill" data-conc-act="maintain">🛡️ Koru</button>
      <button type="button" class="bg3-dm-mini-pill" data-conc-act="break" style="background:rgba(239,68,68,0.28);border-color:#ef4444;">💔 Boz</button>
    </div>
  `;
  promptEl.querySelectorAll('[data-conc-act]').forEach(btn => {
    btn.addEventListener('click', () => {
      socket.emit('dmManageConcentration', {
        mode: btn.dataset.concAct,
        targetType: data.targetType,
        targetId: data.targetId,
        damageTaken: data.damageTaken
      });
      if (promptEl.parentNode) promptEl.parentNode.removeChild(promptEl);
    });
  });
  mapContainer.appendChild(promptEl);
  setTimeout(() => { if (promptEl.parentNode) promptEl.parentNode.removeChild(promptEl); }, 12000);
});

socket.on('deathSaveRolled', (data) => {
  if (!data) return;
  const r = data.result || data;
  window.__webdnd_sfx?.play?.('dice_roll');
  if (r.outcome === 'dead') {
    window.__webdnd_sfx?.play?.('downed_death');
  }
  const isNat20 = r.outcome === 'nat20_revive' || r.d20 === 20;
  const isNat1 = r.d20 === 1;
  const isPositive = isNat20 || r.outcome === 'stabilized' || r.outcome === 'success';
  const rollTxt = isNat20
    ? '✨ Nat 20! Revived (+1 HP)!'
    : (isNat1 ? '💀 Nat 1! (+2 Failures)' : `🎲 Death Save: ${r.total ?? r.d20 ?? '?'} (${isPositive ? 'Success' : 'Failure'})`);
  const tType = data.targetType || 'character';
  const tId = data.targetId;
  if (typeof spawnMapTokenFloatingText === 'function' && tId) {
    spawnMapTokenFloatingText({
      targetType: tType,
      targetId: tId,
      text: rollTxt,
      color: isPositive ? '#4ade80' : '#f87171'
    });
  }
  if (typeof showDiceToast === 'function') {
    showDiceToast(`${data.name || data.combatantName || 'Karakter'}: ${rollTxt}`, isNat20 ? '#4ade80' : (r.outcome === 'dead' || isNat1 ? '#ef4444' : '#fbbf24'));
  }
});

socket.on('restCompleted', (data) => {
  if (!data) return;
  const label = data.restType === 'long' ? '🔥 Long Rest Complete!' : '⛺ Short Rest Complete!';
  const cnt = Array.isArray(data.results) ? data.results.filter(r => r.applied).length : 0;
  if (window.__webdnd_toast?.show) {
    window.__webdnd_toast.show(`${label} (${cnt} hedef yenilendi)`, {
      variant: data.restType === 'long' ? 'warning' : 'info',
      category: 'rest',
      groupKey: `rest_${data.restType}`,
      durationMs: 2800
    });
  } else if (typeof showDiceToast === 'function') {
    showDiceToast(`${label} (${cnt} hedef yenilendi)`, data.restType === 'long' ? '#fb923c' : '#38bdf8');
  }
});

let sfxTurnTrackerState = { initialized: false, active: false, turnKey: null };

socket.on('combatStateUpdated', (state) => {
  if (state && Array.isArray(state.combatants) && typeof window.updateDeclarativeAuraRings === 'function') {
    state.combatants.forEach(c => {
      if (!c) return;
      if (c.isMarker && window.__webdnd_markers?.[c.id]) {
        const m = window.__webdnd_markers[c.id];
        m.activeAuras = c.activeAuras;
        m.activeAuraModifiers = c.activeAuraModifiers;
        window.updateDeclarativeAuraRings(c.id, m.x, m.y, m.size || 50, c.activeAuras);
      } else if (!c.isMarker && typeof allPlayers !== 'undefined' && allPlayers[c.id]) {
        allPlayers[c.id].activeAuras = c.activeAuras;
        allPlayers[c.id].activeAuraModifiers = c.activeAuraModifiers;
        window.updateDeclarativeAuraRings(c.id, allPlayers[c.id].x, allPlayers[c.id].y, allPlayers[c.id].size || 50, c.activeAuras);
      }
    });
  }
  const sfx = window.__webdnd_sfx;
  if (!sfx || typeof sfx.detectTurnAlertTransition !== 'function') return;
  const res = sfx.detectTurnAlertTransition(sfxTurnTrackerState, state, {
    role: typeof role !== 'undefined' ? role : 'player',
    mySocketId: typeof myId !== 'undefined' ? myId : (socket?.id || null),
    myCharacterId: (typeof characterData !== 'undefined' && characterData?.id) ? characterData.id : null
  });
  sfxTurnTrackerState = res.nextState;
  if (res.shouldPlay) {
    sfx.play('your_turn');
  }
});

socket.on('combatEnded', () => {
  const sfx = window.__webdnd_sfx;
  if (sfx && typeof sfx.detectTurnAlertTransition === 'function') {
    sfxTurnTrackerState = sfx.detectTurnAlertTransition(sfxTurnTrackerState, { active: false }).nextState;
  } else {
    sfxTurnTrackerState = { initialized: true, active: false, turnKey: null };
  }
});


// ============================================================
// KEEP-ALIVE PING (Render.com free plan için)
// ============================================================

setInterval(() => {
  fetch('/ping')
    .then(() => console.log('Sunucu uyanık tutuluyor...'))
    .catch(err => console.error('Ping hatası:', err));
}, 10 * 60 * 1000);

// Dil değiştiğinde arayüzü güncelle
window.addEventListener('dnd:languageChange', () => {
  renderPlayerInfo();
  if (typeof renderCharacterList === 'function') {
    renderCharacterList();
  }
  if (typeof renderMapTokensList === 'function') {
    renderMapTokensList();
  }
  const statusEl = document.getElementById('status');
  if (statusEl && socket && socket.connected) {
    statusEl.innerText = t('connected', {}, 'Connected!');
  }
});
