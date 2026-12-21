// ============================================================
// WebDND Client — Tokenlar, Surukle-Birak & Marker Editor
// ============================================================

// ============================================================
// TOKEN YÖNETİMİ
// ============================================================

/**
 * Yeni bir token DOM elemanı oluşturur ve haritaya ekler.
 */
function addToken(playerData) {
  // Eğer zaten varsa var olanı temizle (klon engelleme) ve eski pozisyonu koru
  if (tokens[playerData.id]) {
    const existing = tokens[playerData.id];
    const prevX = parseFloat(existing.style.left);
    const prevY = parseFloat(existing.style.top);
    if (!isNaN(prevX) && (playerData.x == null || isNaN(playerData.x))) playerData.x = prevX;
    if (!isNaN(prevY) && (playerData.y == null || isNaN(playerData.y))) playerData.y = prevY;
    existing.remove();
    delete tokens[playerData.id];
  }

  const t = document.createElement('div');
  t.className = 'token';
  t.dataset.id = playerData.id;
  if (playerData.character?.id) {
    t.dataset.characterId = playerData.character.id;
  }

  // Eğer bu token hedef olarak seçiliyse hedef çerçevesini koru
  if (typeof window.__webdnd_isTargetSelected === 'function') {
    const isMarker = Boolean(playerData.isMarker);
    const targetId = isMarker ? playerData.id : (playerData.character?.id || playerData.id);
    const targetType = isMarker ? 'marker' : 'character';
    if (window.__webdnd_isTargetSelected(targetType, targetId)) {
      t.classList.add('token-target-selected');
      if (typeof window.__webdnd_syncAllTargetBeacons === 'function') {
        setTimeout(window.__webdnd_syncAllTargetBeacons, 20);
      }
    }
  }

  // Eğer bu token bize aitse
  if (playerData.id === myId) {
    t.classList.add('my-token');
  }

  // Koordinat yoksa varsayılan 50 ata
  if (playerData.x == null || isNaN(playerData.x)) playerData.x = 50;
  if (playerData.y == null || isNaN(playerData.y)) playerData.y = 50;

  // Pozisyon, Renk, Boyut (yeni eklenirken pozisyonu uygula)
  applyTokenStyles(t, playerData, true);

  // İçine baş harf koyalım
  const initial = getTokenInitial(playerData);

  if (playerData.isMarker) {
    t.classList.add('token-marker');
    const objPrefix = playerData.objectType === 'explosive' ? '💣 Patlayıcı: ' : (playerData.objectType === 'aura' ? '🔮 Totem: ' : (playerData.objectType === 'spawner' ? '🌀 Yuva: ' : 'İşaret: '));
    t.title = objPrefix + escapeHtml(playerData.name);
    if (!playerData.objectType || playerData.objectType === 'creature') {
      t.classList.add('token-creature');
      t.style.borderRadius = '10%';
    }

    // DM eklediği işareti sağ tık ile gelişmiş menü açar (eskiden anında siliyordu!)
    if (role === 'dm') {
      t.addEventListener('contextmenu', (e) => {
        if (window.__webdnd_isTargetingActive && window.__webdnd_isTargetingActive()) return;
        if (window.__webdnd_fog?.isEditorActive?.()) return;
        e.preventDefault();
        e.stopPropagation();
        openUniversalTokenContextMenu(e.clientX, e.clientY, playerData.id, 'marker');
      });
    }
  } else {
    t.title = escapeHtml(getPlayerDisplayName(playerData));
    if (role === 'dm') {
      t.addEventListener('contextmenu', (e) => {
        if (window.__webdnd_isTargetingActive && window.__webdnd_isTargetingActive()) return;
        if (window.__webdnd_fog?.isEditorActive?.()) return;
        e.preventDefault();
        e.stopPropagation();
        openUniversalTokenContextMenu(e.clientX, e.clientY, playerData.id, 'player');
      });
    }
  }

  // Cansız Obje Görsellerini ve Rozetlerini Güncelle
  updateTokenObjectVisuals(t, playerData);

  if (!playerData.imgUrl) {
    t.textContent = initial;
  }

  // Sürükleme yetkisi: Kendi token'ı VEYA kişi DM ise herhangi bir token.
  if (playerData.id === myId || role === 'dm') {
    t.classList.add('my-token');
    setupDragHandlers(t, playerData.id);
  }

  // Çift tıklama — DM için marker veya oyuncu düzenleme penceresini aç
  if (role === 'dm') {
    if (playerData.isMarker) {
      t.addEventListener('dblclick', () => {
        if (window.__webdnd_isTargetingActive && window.__webdnd_isTargetingActive()) return;
        if (window.__webdnd_fog?.isEditorActive?.()) return;
        openMarkerEditor(playerData.id);
      });
    } else if (playerData.character) {
      t.addEventListener('dblclick', () => {
        if (window.__webdnd_isTargetingActive && window.__webdnd_isTargetingActive()) return;
        if (window.__webdnd_fog?.isEditorActive?.()) return;
        showDmEditor(playerData.id);
      });
    }
  }

  // Ctrl+Click ile hedef seçimi (Haritadan çoklu hedef işaretleme)
  t.addEventListener('click', (e) => {
    if (window.__webdnd_isTargetingActive && window.__webdnd_isTargetingActive()) return;
    if (window.__webdnd_fog?.isEditorActive?.()) return;
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    e.stopPropagation();

    // Hedef bilgilerini çöz
    let targetInfo = null;
    if (playerData.isMarker) {
      const currentMarker = (window.__webdnd_markers && window.__webdnd_markers[playerData.id]) || playerData;
      if (currentMarker) {
        targetInfo = { type: 'marker', id: currentMarker.id, name: currentMarker.name, data: currentMarker };
      }
    } else if (playerData.character) {
      const currentPlayer = (typeof allPlayers !== 'undefined') ? allPlayers[playerData.id] : null;
      const char = (currentPlayer && currentPlayer.character) || playerData.character;
      if (char) {
        targetInfo = { type: 'character', id: char.id, name: char.name, data: char };
      }
    }

    if (targetInfo) {
      const dsSt = targetInfo.data?.death_saves?.status || targetInfo.data?.deathSaves?.status || (targetInfo.data?.isDead ? 'dead' : null);
      if (dsSt === 'dead' && (typeof role === 'undefined' || role !== 'dm')) {
        return;
      }
    }
    if (targetInfo && typeof window.__webdnd_ctrlClickTarget === 'function') {
      window.__webdnd_ctrlClickTarget(targetInfo, t);
    }
  });

  // HP Badge
  const { hpCurrent, hpMax } = extractHp(playerData);
  if (hpCurrent !== null && hpMax !== null) {
    updateHpBadge(t, hpCurrent, hpMax);
  }

  // Kenan Modu: Karanlık Barı
  updateTokenDarknessBar(t, playerData);

  // Durum Efekt Rozetleri
  updateTokenStatusBadges(t, playerData);

  gameMap.appendChild(t);
  tokens[playerData.id] = t;

  if (window.__webdnd_fog?.onTokenMoved) {
    setTimeout(() => window.__webdnd_fog.onTokenMoved(), 10);
  }

  // Eğer bu token şu anda aktif turdaysa tur vurgusunu ve beacon'ı hemen ekle
  if (typeof window.__webdnd_combatActive !== 'undefined' && window.__webdnd_combatActive && window.__webdnd_currentActiveCombatant) {
    const activeId = String(window.__webdnd_currentActiveCombatant.id);
    const charId = window.__webdnd_currentActiveCombatant.characterId ? String(window.__webdnd_currentActiveCombatant.characterId) : null;
    const myIdStr = String(playerData.id);
    const myCharIdStr = playerData.character ? String(playerData.character.id) : null;
    if (myIdStr === activeId || (myCharIdStr && myCharIdStr === activeId) || (charId && (myIdStr === charId || myCharIdStr === charId))) {
      if (typeof window.__webdnd_updateActiveTokenHighlight === 'function') {
        setTimeout(() => window.__webdnd_updateActiveTokenHighlight(window.__webdnd_currentActiveCombatant.id), 20);
      }
    }
  }
}

/**
 * Mevcut token'ı DOM'dan kaldırmadan günceller (performans için).
 */
function updateToken(playerData) {
  const t = tokens[playerData.id];
  if (!t) {
    // Token yoksa yeni oluştur
    addToken(playerData);
    return;
  }

  // Mevcut DOM koordinatlarını playerData ile senkronize tut
  const curLeft = parseFloat(t.style.left);
  const curTop = parseFloat(t.style.top);
  if (!isNaN(curLeft)) playerData.x = curLeft;
  if (!isNaN(curTop)) playerData.y = curTop;

  if (playerData.character?.id) {
    t.dataset.characterId = playerData.character.id;
  }

  // Hedef seçim durumunu güncelle
  if (typeof window.__webdnd_isTargetSelected === 'function') {
    const isMarker = Boolean(playerData.isMarker);
    const targetId = isMarker ? playerData.id : (playerData.character?.id || playerData.id);
    const targetType = isMarker ? 'marker' : 'character';
    if (window.__webdnd_isTargetSelected(targetType, targetId)) {
      t.classList.add('token-target-selected');
    } else {
      t.classList.remove('token-target-selected');
      const b = t.querySelector('.token-target-beacon');
      if (b) b.remove();
    }
    if (typeof window.__webdnd_syncAllTargetBeacons === 'function') {
      window.__webdnd_syncAllTargetBeacons();
    }
  }

  // Stil güncelle (POZİSYONU SIFIRLAMADAN: updatePosition = false)
  applyTokenStyles(t, playerData, false);
  updateTokenObjectVisuals(t, playerData);

  // Başlık / İsim güncelle
  if (playerData.isMarker) {
    const objPrefix = playerData.objectType === 'explosive' ? '💣 Patlayıcı: ' : (playerData.objectType === 'aura' ? '🔮 Totem: ' : (playerData.objectType === 'spawner' ? '🌀 Yuva: ' : 'İşaret: '));
    t.title = objPrefix + escapeHtml(playerData.name || '');
  } else {
    t.title = escapeHtml(getPlayerDisplayName(playerData));
  }

  // Text Node / İsim harfini güvenle güncelle (HP badge'i bozmadan)
  if (!playerData.imgUrl) {
    let hasText = false;
    t.childNodes.forEach(node => {
      if (node.nodeType === Node.TEXT_NODE) {
        node.nodeValue = getTokenInitial(playerData);
        hasText = true;
      }
    });
    if (!hasText) {
      t.insertBefore(document.createTextNode(getTokenInitial(playerData)), t.firstChild);
    }
  } else {
    t.childNodes.forEach(node => {
      if (node.nodeType === Node.TEXT_NODE) node.remove();
    });
  }

  // HP Badge güncelle
  const { hpCurrent, hpMax } = extractHp(playerData);
  if (hpCurrent !== null && hpMax !== null) {
    updateHpBadge(t, hpCurrent, hpMax);
  } else {
    const badge = t.querySelector('.token-hp-badge');
    if (badge) badge.remove();
  }

  // Kenan Modu: Karanlık Barı güncelle
  updateTokenDarknessBar(t, playerData);

  // Durum Efekt Rozetleri güncelle
  updateTokenStatusBadges(t, playerData);

  // Eğer bu token aktif turdaysa vurgu sınıfını ve beacon'ı koru
  if (typeof window.__webdnd_combatActive !== 'undefined' && window.__webdnd_combatActive && window.__webdnd_currentActiveCombatant) {
    const activeId = String(window.__webdnd_currentActiveCombatant.id);
    const charId = window.__webdnd_currentActiveCombatant.characterId ? String(window.__webdnd_currentActiveCombatant.characterId) : null;
    const myIdStr = String(playerData.id);
    const myCharIdStr = playerData.character ? String(playerData.character.id) : null;
    if (myIdStr === activeId || (myCharIdStr && myCharIdStr === activeId) || (charId && (myIdStr === charId || myCharIdStr === charId))) {
      t.classList.add('combat-active-token');
      if (!t.querySelector('.token-combat-turn-beacon') && typeof window.__webdnd_updateActiveTokenHighlight === 'function') {
        window.__webdnd_updateActiveTokenHighlight(window.__webdnd_currentActiveCombatant.id);
      }
    }
  }
}

/**
 * Token üzerindeki aktif durum efekt rozetlerini günceller.
 */
function updateTokenStatusBadges(tokenEl, playerData) {
  let badgeWrap = tokenEl.querySelector('.token-status-badges');
  let concBadge = tokenEl.querySelector('.token-concentration-badge');
  const activeEffects = playerData.activeEffects || (playerData.character && playerData.character.activeEffects) || [];
  const activeConc = playerData.concentration || (playerData.character && playerData.character.concentration) || null;

  tokenEl.classList.toggle('token-has-concentration', Boolean(activeConc));
  if (activeConc) {
    if (!concBadge) {
      concBadge = document.createElement('div');
      concBadge.className = 'token-concentration-badge';
      tokenEl.appendChild(concBadge);
    }
    concBadge.textContent = 'C';
    concBadge.title = `🔮 Odaklanma: ${activeConc.spellName || 'Büyü'}${role === 'dm' ? ' (DM Sağ tık: Boz)' : ''}`;
    if (role === 'dm' && !concBadge._boundCtx) {
      concBadge._boundCtx = true;
      concBadge.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const tType = playerData.isMarker ? 'marker' : 'character';
        const tId = playerData.isMarker ? playerData.id : (playerData.character?.id || playerData.id);
        socket.emit('dmManageConcentration', { mode: 'break', targetType: tType, targetId: tId });
      });
    }
  } else if (concBadge) {
    concBadge.remove();
  }

  // 5. Aşama: Ölüm Zarı & 0 HP Durum Göstergeleri (Her zaman activeEffects kontrolünden önce çalışır)
  const rawDs = playerData.character?.death_saves || playerData.character?.deathSaves || playerData.deathSaves || playerData.death_saves || null;
  const rawCharHp = playerData.character
    ? (playerData.character.current_hp ?? playerData.character.hp_current ?? null)
    : null;
  const curHpVal = playerData.hp != null ? Number(playerData.hp) : (rawCharHp != null ? Number(rawCharHp) : null);
  const usesDs = playerData.isMarker ? Boolean(playerData.uses_death_saves ?? playerData.usesDeathSaves) : true;
  let dsStatus = rawDs?.status || 'alive';
  if (curHpVal !== null && Number.isFinite(curHpVal) && curHpVal > 0) {
    dsStatus = 'alive';
  } else if (!rawDs?.status && (playerData.isDead || (curHpVal !== null && curHpVal <= 0 && !usesDs))) {
    dsStatus = 'dead';
  } else if (!rawDs?.status && curHpVal !== null && curHpVal <= 0 && usesDs) {
    dsStatus = 'downed';
  }
  const dsSucc = Number(rawDs?.successes) || 0;
  const dsFail = Number(rawDs?.failures) || 0;

  tokenEl.classList.toggle('token-state-dead', dsStatus === 'dead');
  tokenEl.classList.toggle('token-state-downed', dsStatus === 'downed');
  tokenEl.classList.toggle('token-state-stabilized', dsStatus === 'stabilized');

  let deathPipsEl = tokenEl.querySelector('.token-death-pips');
  let skullBadgeEl = tokenEl.querySelector('.token-dead-skull-badge');
  let stabBadgeEl = tokenEl.querySelector('.token-stabilized-badge');

  if (dsStatus === 'dead') {
    if (!skullBadgeEl) {
      skullBadgeEl = document.createElement('div');
      skullBadgeEl.className = 'token-dead-skull-badge';
      tokenEl.appendChild(skullBadgeEl);
    }
    skullBadgeEl.textContent = '💀';
    skullBadgeEl.title = 'Öldü (0 HP)';
  } else if (skullBadgeEl) {
    skullBadgeEl.remove();
  }

  if (dsStatus === 'stabilized') {
    if (!stabBadgeEl) {
      stabBadgeEl = document.createElement('div');
      stabBadgeEl.className = 'token-stabilized-badge';
      tokenEl.appendChild(stabBadgeEl);
    }
    stabBadgeEl.textContent = '🕊️';
    stabBadgeEl.title = 'Stabilize (0 HP — Ölüm Zarı Atmaz)';
  } else if (stabBadgeEl) {
    stabBadgeEl.remove();
  }

  if (dsStatus === 'downed' || dsStatus === 'stabilized') {
    if (!deathPipsEl) {
      deathPipsEl = document.createElement('div');
      deathPipsEl.className = 'token-death-pips';
      tokenEl.appendChild(deathPipsEl);
    }
    let pipsHtml = '';
    for (let i = 0; i < 3; i++) {
      pipsHtml += `<span class="token-death-dot is-succ ${i < dsSucc ? 'is-filled' : ''}"></span>`;
    }
    pipsHtml += '<span class="token-death-sep"></span>';
    for (let i = 0; i < 3; i++) {
      pipsHtml += `<span class="token-death-dot is-fail ${i < dsFail ? 'is-filled' : ''}"></span>`;
    }
    deathPipsEl.innerHTML = pipsHtml;
    deathPipsEl.title = `Ölüm Zarları — Başarı: ${dsSucc}/3 | Hata: ${dsFail}/3`;
  } else if (deathPipsEl) {
    deathPipsEl.remove();
  }

  // Görsel efekt sınıflarını hesapla ve tokene uygula (Felçli: Mor parıltı, Yanan: Alev dalgası, Durdurulamaz: Altın kalkan)
  const hasParalyzed = activeEffects.some(e => {
    const n = (e.name || '').toLowerCase();
    return Boolean(e.key === 'paralyzed' || e.effects?.paralyzed || e.id === 'preset_paralyzed' || n.includes('felç') || n.includes('paralyz') || e.icon === '⚡');
  });

  const hasBurning = activeEffects.some(e => {
    const n = (e.name || '').toLowerCase();
    return Boolean(e.key === 'burning' || e.id === 'preset_burn' || e.icon === '🔥' || n.includes('yan') || n.includes('burn') || n.includes('ateş') || n.includes('alev') || (e.effects?.dotDamage && !n.includes('zehir') && !n.includes('kan')));
  });

  const hasUnstoppable = activeEffects.some(e => {
    const n = (e.name || '').toLowerCase();
    return Boolean(e.effects?.unstoppable || e.id === 'preset_unstoppable' || n.includes('durdurulamaz') || n.includes('unstoppable'));
  });

  const hasShelter = activeEffects.some(e => {
    const n = (e.name || '').toLowerCase();
    return Boolean(e.effects?.shelter || e.id === 'preset_shelter' || n.includes('barınak') || n.includes('shelter') || e.icon === '🛡️');
  });

  const hasWet = activeEffects.some(e => {
    const n = (e.name || '').toLowerCase();
    return Boolean(e.id === 'status_wet' || e.icon === '💧' || n.includes('ıslak') || n.includes('wet') || (e.tags && e.tags.includes('water')));
  });

  const hasFrozen = activeEffects.some(e => {
    const n = (e.name || '').toLowerCase();
    return Boolean(e.id === 'status_frozen' || e.id === 'status_chilled' || e.icon === '❄️' || n.includes('don') || n.includes('buz') || n.includes('frost') || n.includes('cold'));
  });

  const hasPoisoned = activeEffects.some(e => {
    const n = (e.name || '').toLowerCase();
    return Boolean(e.key === 'poisoned' || e.id === 'status_poisoned' || e.id === 'preset_poison' || e.icon === '🤢' || e.icon === '🧪' || n.includes('zehir') || n.includes('poison'));
  });

  const hasBlind = activeEffects.some(e => {
    const n = (e.name || '').toLowerCase();
    return Boolean(e.key === 'blinded' || e.effects?.blind || e.effects?.blinded || e.id === 'preset_blind' || e.id === 'status_blinded' || e.icon === '🌑' || e.icon === '🙈' || n.includes('kör') || n.includes('blind'));
  });

  const hasBlessed = activeEffects.some(e => {
    const n = (e.name || '').toLowerCase();
    return Boolean(e.key === 'blessed' || e.id === 'preset_blessed' || e.id === 'status_bless' || e.id === 'status_shield_of_faith' || e.icon === '✨' || e.icon === '☀️' || n.includes('kutsan') || n.includes('bless'));
  });

  const hasHaste = activeEffects.some(e => {
    const n = (e.name || '').toLowerCase();
    return Boolean(e.key === 'hasted' || e.id === 'status_haste' || e.icon === '⏩' || e.icon === '💨' || n.includes('hız') || n.includes('haste'));
  });

  const hasInvisible = activeEffects.some(e => {
    const n = (e.name || '').toLowerCase();
    return Boolean(e.key === 'invisible' || e.key === 'greater_invisible' || e.effects?.invisible || e.id === 'status_invisible' || e.id === 'status_greater_invisibility' || e.icon === '👻' || n.includes('görünmez') || n.includes('invis'));
  });

  const hasSilenced = activeEffects.some(e => {
    const n = (e.name || '').toLowerCase();
    return Boolean(e.effects?.silenced || e.id === 'status_silenced' || e.icon === '🔇' || n.includes('sustur') || n.includes('silence'));
  });

  const hasAsleep = activeEffects.some(e => {
    const n = (e.name || '').toLowerCase();
    return Boolean(e.id === 'status_asleep' || e.id === 'preset_sleep' || e.icon === '💤' || n.includes('uyku') || n.includes('sleep'));
  });

  const hasSocial = activeEffects.some(e => {
    const n = (e.name || '').toLowerCase();
    return Boolean(e.id === 'status_social_rp' || e.icon === '🗣️' || e.icon === '🎭' || n.includes('sosyal') || n.includes('rol'));
  });

  const hasDodging = activeEffects.some(e => {
    const n = (e.name || '').toLowerCase();
    return Boolean(e.id === 'bg3_ca_dodging' || e.effects?.dodging || n.includes('savunma') || n.includes('dodg'));
  });

  const hasDisengaged = activeEffects.some(e => {
    const n = (e.name || '').toLowerCase();
    return Boolean(e.id === 'bg3_ca_disengaged' || e.effects?.disengaged || n.includes('geri çekil') || n.includes('disengag'));
  });

  const hasHidden = activeEffects.some(e => {
    const n = (e.name || '').toLowerCase();
    return Boolean(e.id === 'bg3_ca_hidden' || e.effects?.hidden || n.includes('gizli') || n.includes('hidden'));
  });

  const hasHelped = activeEffects.some(e => {
    const n = (e.name || '').toLowerCase();
    return Boolean(e.id === 'bg3_ca_helped' || e.effects?.helped || n.includes('yardım') || n.includes('help'));
  });

  tokenEl.classList.toggle('token-status-paralyzed', hasParalyzed);
  tokenEl.classList.toggle('token-status-burning', hasBurning);
  tokenEl.classList.toggle('token-status-unstoppable', hasUnstoppable);
  tokenEl.classList.toggle('token-status-shelter', hasShelter);
  tokenEl.classList.toggle('token-status-wet', hasWet);
  tokenEl.classList.toggle('token-status-frozen', hasFrozen);
  tokenEl.classList.toggle('token-status-poisoned', hasPoisoned);
  tokenEl.classList.toggle('token-status-blind', hasBlind);
  tokenEl.classList.toggle('token-status-blessed', hasBlessed);
  tokenEl.classList.toggle('token-status-haste', hasHaste);
  tokenEl.classList.toggle('token-status-invisible', hasInvisible);
  tokenEl.classList.toggle('token-status-silenced', hasSilenced);
  tokenEl.classList.toggle('token-status-asleep', hasAsleep);
  tokenEl.classList.toggle('token-status-social', hasSocial);
  tokenEl.classList.toggle('token-status-dodging', hasDodging);
  tokenEl.classList.toggle('token-status-disengaged', hasDisengaged);
  tokenEl.classList.toggle('token-status-hidden', hasHidden);
  tokenEl.classList.toggle('token-status-helped', hasHelped);

  // Faz 4 & Yükselti: İrtifa (Altitude) görünümü — Havada Uçuş (🪽) vs Zemin Platform/Çatı (⛰️)
  const altVal = Number(playerData.altitude ?? playerData.character?.altitude ?? 0) || 0;
  let groundElev = 0;
  if (window.WebDndFogMath?.getGroundElevationAt && window.__webdnd_fog?.getState) {
    try {
      const fg = window.__webdnd_fog.getState();
      const tSize = parseFloat(tokenEl.dataset?.size) || tokenEl.offsetWidth || 50;
      const cx = (parseFloat(tokenEl.style.left) || tokenEl.offsetLeft || 0) + tSize / 2;
      const cy = (parseFloat(tokenEl.style.top) || tokenEl.offsetTop || 0) + tSize / 2;
      groundElev = Number(window.WebDndFogMath.getGroundElevationAt(cx, cy, fg, { mode: 'ground', currentAltitude: altVal })) || 0;
    } catch (_) {}
  }
  const hasFlyingCond = Boolean(activeEffects?.some(e => e?.key === 'flying' || e?.effects?.flying));
  const isFlyingAirborne = altVal > groundElev || (hasFlyingCond && altVal > 0);

  tokenEl.classList.toggle('token-airborne', isFlyingAirborne);
  let altBadgeEl = tokenEl.querySelector('.token-altitude-badge');
  if (altVal !== 0) {
    if (!altBadgeEl) {
      altBadgeEl = document.createElement('div');
      tokenEl.appendChild(altBadgeEl);
    }
    if (isFlyingAirborne) {
      altBadgeEl.className = 'token-altitude-badge';
      altBadgeEl.textContent = `🪽 ${altVal}ft`;
      altBadgeEl.title = `Havada: ${altVal} ft irtifa`;
    } else {
      altBadgeEl.className = 'token-altitude-badge is-ground-elev';
      altBadgeEl.textContent = `⛰️ ${altVal > 0 ? `+${altVal}` : altVal}ft`;
      altBadgeEl.title = `Platform / Zemin Yükseltisi: ${altVal} ft`;
    }
  } else if (altBadgeEl) {
    altBadgeEl.remove();
  }

  if (!activeEffects || activeEffects.length === 0) {
    if (badgeWrap) badgeWrap.remove();
    return;
  }

  if (!badgeWrap) {
    badgeWrap = document.createElement('div');
    badgeWrap.className = 'token-status-badges';
    tokenEl.appendChild(badgeWrap);
  }

  badgeWrap.innerHTML = '';
  const buildRichTip = (eff) => {
    const durText = (eff.duration != null && eff.duration > 0) ? `${eff.duration}` : '∞';
    if (window.WebDndConditions && typeof window.WebDndConditions.formatConditionRichTooltip === 'function') {
      return window.WebDndConditions.formatConditionRichTooltip(eff);
    }
    const ruleDesc = typeof describeStatusRules === 'function' ? describeStatusRules(eff.effects) : '';
    return `${eff.icon || '✨'} ${eff.name || 'Efekt'} (${durText === '∞' ? 'Süresiz' : durText + ' Tur'})${ruleDesc ? ' — ' + ruleDesc : ''}`;
  };

  const trunc = window.WebDndUiHelpers?.truncateBadgeList
    ? window.WebDndUiHelpers.truncateBadgeList(activeEffects, 3, buildRichTip)
    : {
        visible: activeEffects.slice(0, 3),
        overflowCount: Math.max(0, activeEffects.length - 3),
        overflowTooltip: activeEffects.slice(3).map(buildRichTip).join('\n'),
        fullTooltip: activeEffects.map(buildRichTip).join('\n')
      };

  badgeWrap.title = trunc.fullTooltip;

  trunc.visible.forEach(eff => {
    const badge = document.createElement('span');
    badge.className = 'token-status-badge';
    if (eff.linkedConcentrationId) badge.classList.add('is-concentration-linked');
    const durText = (eff.duration != null && eff.duration > 0) ? `${eff.duration}` : '∞';
    const richTip = buildRichTip(eff);
    badge.title = `${richTip}${role === 'dm' ? ' • Sağ tık: Kaldır' : ''}`;
    badge.innerHTML = `<span class="eff-icon">${eff.icon || '✨'}</span><span class="eff-dur">${durText}</span>`;

    if (role === 'dm') {
      badge.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const targetType = playerData.isMarker ? 'marker' : 'character';
        const targetId = playerData.isMarker ? playerData.id : (playerData.character?.id || playerData.id);
        socket.emit('removeStatusEffect', { targetType, targetId, effectId: eff.id });
      });
    }

    badgeWrap.appendChild(badge);
  });

  if (trunc.overflowCount > 0) {
    const overBadge = document.createElement('span');
    overBadge.className = 'token-status-badge is-overflow';
    overBadge.textContent = `+${trunc.overflowCount}`;
    overBadge.title = trunc.overflowTooltip || trunc.fullTooltip;
    badgeWrap.appendChild(overBadge);
  }
}

/**
 * Token DOM elemanına pozisyon, renk ve boyut stillerini uygular.
 */
function applyTokenStyles(t, data, updatePosition = true) {
  if (updatePosition) {
    if (data.x !== undefined && data.x !== null && !isNaN(data.x)) {
      t.style.left = data.x + 'px';
    }
    if (data.y !== undefined && data.y !== null && !isNaN(data.y)) {
      t.style.top = data.y + 'px';
    }
  }
  t.style.borderColor = data.color || '#e74c3c';

  const rawSize = data.size || (data.character && (data.character.size || data.character.token_size)) || 50;
  const parsedSize = Number(rawSize) || 50;
  const size = (parsedSize > 0 && parsedSize <= 10) ? Math.round(parsedSize * 50) : parsedSize;
  data.size = size;
  t.style.width = size + 'px';
  t.style.height = size + 'px';
  t.dataset.size = size;

  // Token büyüklüğüne göre barların ve rozetlerin dinamik ölçek faktörü
  const tokenScale = Math.max(0.8, Math.min(2.8, Math.sqrt(size / 50)));
  t.style.setProperty('--token-scale', tokenScale.toFixed(3));
  t.style.setProperty('--token-size-px', size + 'px');

  if (data.objectType === 'explosive') {
    t.style.borderRadius = '8px';
  } else if (data.objectType === 'aura') {
    t.style.borderRadius = '50%';
  } else if (data.isMarker) {
    t.style.borderRadius = '10%';
  } else {
    t.style.borderRadius = '50%';
  }

  if (data.imgUrl) {
    t.style.backgroundImage = `url('${encodeURI(data.imgUrl)}')`;
    t.style.backgroundSize = 'cover';
    t.style.backgroundPosition = 'center';
    t.style.backgroundColor = 'transparent';
  } else {
    t.style.backgroundImage = 'none';
    t.style.backgroundColor = data.color || '#e74c3c';
  }
}

/**
 * Bir playerData'dan HP bilgisini çıkartır.
 */
function extractHp(playerData) {
  let hpCurrent = null;
  let hpMax = null;

  if (playerData.isMarker && playerData.hp != null && !isNaN(playerData.hp)) {
    hpCurrent = playerData.hp;
    hpMax = playerData.maxHp;
  } else if (!playerData.isMarker && playerData.character && (playerData.character.current_hp !== undefined || playerData.character.hp_current !== undefined)) {
    hpCurrent = playerData.character.current_hp ?? playerData.character.hp_current;
    hpMax = playerData.character.max_hp ?? playerData.character.hp_max;
  }

  return { hpCurrent, hpMax };
}

window.__webdnd_dmDeductMovement = true;

let dragStartX = 0;
let dragStartY = 0;
let draggedCombatantRef = null;
let lastDragAltKey = false;
let lastRawCursorX = 0;
let lastRawCursorY = 0;

function showDragWarningToast(msg) {
  const mapEl = document.getElementById('game-map');
  if (!mapEl) return;
  const existing = document.getElementById('bg3-drag-warning-toast');
  if (existing) existing.remove();
  const toast = document.createElement('div');
  toast.id = 'bg3-drag-warning-toast';
  toast.className = 'dice-toast bg3-resource-toast is-error';
  toast.textContent = msg;
  mapEl.appendChild(toast);
  setTimeout(() => { if (toast.parentNode) toast.parentNode.removeChild(toast); }, 2400);
}

function findCombatantForTokenDrag(tokenId) {
  const cs = typeof window.__webdnd_getCombatState === 'function' ? window.__webdnd_getCombatState() : null;
  if (!cs || !cs.active || !Array.isArray(cs.combatants)) return null;
  const idStr = String(tokenId || '');
  if (!idStr) return null;
  let found = cs.combatants.find(c => String(c.id) === idStr || (c.characterId && String(c.characterId) === idStr));
  if (!found && typeof allPlayers !== 'undefined' && allPlayers[idStr]?.character?.id) {
    const chId = String(allPlayers[idStr].character.id);
    found = cs.combatants.find(c => c.characterId && String(c.characterId) === chId);
  }
  return found || null;
}

function ensureMovePreviewElements() {
  if (!gameMap) return { svg: null, badge: null };
  let svg = document.getElementById('bg3-move-preview-layer');
  if (!svg) {
    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.id = 'bg3-move-preview-layer';
    svg.setAttribute('class', 'bg3-move-preview-layer');
    gameMap.appendChild(svg);
  }
  let badge = document.getElementById('bg3-move-preview-badge');
  if (!badge) {
    badge = document.createElement('div');
    badge.id = 'bg3-move-preview-badge';
    badge.className = 'bg3-move-preview-badge hidden';
    gameMap.appendChild(badge);
  }
  return { svg, badge };
}

let lastOaPreviewCache = { key: null, centers: [] };

function clearMovePreview() {
  lastOaPreviewCache = { key: null, centers: [] };
  const svg = document.getElementById('bg3-move-preview-layer');
  if (svg) svg.innerHTML = '';
  const badge = document.getElementById('bg3-move-preview-badge');
  if (badge) {
    badge.classList.add('hidden');
    badge.classList.remove('is-exceeded', 'is-dm-free', 'is-oa-warning');
  }
}

function resolveCombatantMapBox(c) {
  if (!c) return null;
  const idStr = String(c.id || '');
  const markerObj = (window.__webdnd_markers && window.__webdnd_markers[idStr]) || null;
  const playerObj = (typeof allPlayers !== 'undefined' && allPlayers) ? allPlayers[idStr] : null;
  const src = markerObj || playerObj || null;
  const domEl = src
    ? null
    : document.querySelector(`.token[data-id="${CSS?.escape ? CSS.escape(idStr) : idStr}"]`);
  const x = src ? (Number(src.x) || 0) : (domEl ? (parseFloat(domEl.style.left) || domEl.offsetLeft || 0) : null);
  const y = src ? (Number(src.y) || 0) : (domEl ? (parseFloat(domEl.style.top) || domEl.offsetTop || 0) : null);
  if (x === null || y === null) return null;
  const size = Math.max(20, Number(src?.size ?? c.size ?? domEl?.offsetWidth) || 50);
  const entity = src?.character || src || c;
  return {
    pos: { x, y, size },
    entity,
    activeEffects: entity.activeEffects || c.activeEffects || [],
    deathSaves: entity.deathSaves || entity.death_saves || c.deathSaves || c.death_saves || null,
    currentHp: c.isMarker ? (src?.hp ?? c.hpCurrent ?? null) : (entity.hp_current ?? entity.current_hp ?? c.hpCurrent ?? null)
  };
}

function evaluateClientWalkMovement(tokenEl, startX, startY, targetX, targetY) {
  const ma = window.WebDndMovementAbilities;
  if (!ma || typeof ma.validateWalkMovement !== 'function') {
    return { valid: true, reasonCode: null, reason: '', elevationDeltaFt: 0, targetElevationFt: 0 };
  }
  const tSize = parseFloat(tokenEl?.dataset?.size) || tokenEl?.offsetWidth || 50;
  const gridSize = Math.max(10, Number(window.__webdnd_grid?.getSettings?.()?.size) || 50);
  const fogGeom = window.__webdnd_fog?.getState?.() || {};
  const id = tokenEl?.dataset?.id;
  const pData = (id && (allPlayers?.[id] || window.__webdnd_markers?.[id])) || null;
  const altVal = Number(pData?.altitude ?? pData?.character?.altitude ?? 0) || 0;
  const effs = pData?.activeEffects || pData?.character?.activeEffects || [];
  const startGround = window.WebDndFogMath?.getGroundElevationAt
    ? window.WebDndFogMath.getGroundElevationAt(startX + tSize / 2, startY + tSize / 2, fogGeom, { mode: 'walk', currentAltitude: altVal })
    : 0;
  const caps = ma.getEntityFlightCapabilities?.(pData?.character || pData || {}, effs) || { canFly: false, hasFlyingCondition: false };
  return ma.validateWalkMovement({
    startPos: { x: startX, y: startY, size: tSize },
    targetPos: { x: targetX, y: targetY },
    walls: fogGeom.walls || [],
    interiors: fogGeom.interiors || [],
    elevationZones: fogGeom.elevationZones || [],
    moverAltitudeFt: altVal,
    isFlying: Boolean((caps.canFly && altVal > startGround) || caps.hasFlyingCondition),
    gridSize,
    isDmOverride: role === 'dm'
  });
}

function renderMovePreview({
  startX, startY, appliedX, appliedY, rawX, rawY, tSize,
  rawCost, shownCost, remFeet, remCells, exceeded, isPlayerStrict, effectiveDmDeduct, strictRules,
  moverCombatant, gridSize, snapToGrid, walkCheck = null, explorationOnly = false, surfacePathInfo = null
}) {
  const { svg, badge } = ensureMovePreviewElements();
  if (!svg || !badge) return;

  const half = (Number(tSize) || 50) / 2;
  const sx = startX + half;
  const sy = startY + half;
  const ex = appliedX + half;
  const ey = appliedY + half;
  const rx = rawX + half;
  const ry = rawY + half;

  const walkBlocked = Boolean(walkCheck && !walkCheck.valid);
  const isDmFree = (role === 'dm' && !effectiveDmDeduct) || (role !== 'dm' && !strictRules);
  let lineColor = '#38bdf8';
  if (walkBlocked || exceeded) lineColor = '#ef4444';
  else if (isDmFree) lineColor = '#2dd4bf';
  else if (role === 'dm' && effectiveDmDeduct) lineColor = '#f59e0b';

  const ghostLine = (isPlayerStrict && exceeded && (Math.abs(rx - ex) > 2 || Math.abs(ry - ey) > 2))
    ? `<line x1="${ex}" y1="${ey}" x2="${rx}" y2="${ry}" stroke="rgba(239,68,68,0.45)" stroke-width="2" stroke-dasharray="4 4" />`
    : '';

  let oaWarningLines = '';
  let oaCount = 0;
  const Rx = window.WebDndReactions;
  if (window.__webdnd_combatActive && !walkBlocked && !isDmFree && moverCombatant && Rx?.findOpportunityAttackCandidates) {
    const cs = typeof window.__webdnd_getCombatState === 'function' ? window.__webdnd_getCombatState() : null;
    const cellPx = Math.max(1, Number(gridSize) || 50);
    const oaBucketX = snapToGrid ? Math.round(appliedX / cellPx) : Math.floor(appliedX / 4);
    const oaBucketY = snapToGrid ? Math.round(appliedY / cellPx) : Math.floor(appliedY / 4);
    const oaKey = `${moverCombatant.id}|${Math.round(startX)},${Math.round(startY)}|${oaBucketX},${oaBucketY}|r${cs?.round || 0}t${cs?.currentTurnIndex ?? -1}|g${cellPx}|s${snapToGrid ? 1 : 0}`;
    let centers = null;
    if (lastOaPreviewCache.key === oaKey) {
      centers = lastOaPreviewCache.centers;
    } else {
      const fogGeom = window.__webdnd_fog?.getState?.() || {};
      const moverEffects = moverCombatant.activeEffects || [];
      const oaCandidates = Rx.findOpportunityAttackCandidates({
        moverCombatant,
        moverEffects,
        startPos: { x: startX, y: startY, size: tSize },
        endPos: { x: appliedX, y: appliedY, size: tSize },
        combatants: cs?.combatants || [],
        getCombatantContext: resolveCombatantMapBox,
        dmFreeMove: false,
        combatActive: Boolean(cs?.active),
        gridSize: cellPx,
        snapToGrid: Boolean(snapToGrid),
        walls: fogGeom.walls || [],
        interiors: fogGeom.interiors || [],
        bg3Items: window.__bg3UiHelpers?.getBg3ItemsCatalog?.() || []
      });
      centers = Array.isArray(oaCandidates)
        ? oaCandidates.map(cand => {
            const ctx = resolveCombatantMapBox(cand.combatant);
            if (!ctx?.pos) return null;
            return {
              rcx: ctx.pos.x + (ctx.pos.size || 50) / 2,
              rcy: ctx.pos.y + (ctx.pos.size || 50) / 2
            };
          }).filter(Boolean)
        : [];
      lastOaPreviewCache = { key: oaKey, centers };
    }
    if (centers.length > 0) {
      oaCount = centers.length;
      oaWarningLines = centers.map(({ rcx, rcy }) => `
        <line x1="${rcx}" y1="${rcy}" x2="${ex}" y2="${ey}" stroke="#ef4444" stroke-width="2.5" stroke-dasharray="5 4" />
        <circle cx="${rcx}" cy="${rcy}" r="8" fill="rgba(239,68,68,0.18)" stroke="#ef4444" stroke-width="2" />
      `).join('');
    }
  }

  svg.innerHTML = `
    ${oaWarningLines}
    <circle cx="${sx}" cy="${sy}" r="5" fill="${lineColor}" stroke="#0f172a" stroke-width="2" />
    ${ghostLine}
    <line x1="${sx}" y1="${sy}" x2="${ex}" y2="${ey}" stroke="${lineColor}" stroke-width="3" stroke-dasharray="7 5" stroke-linecap="round" />
    <circle cx="${ex}" cy="${ey}" r="6" fill="none" stroke="${lineColor}" stroke-width="2.5" />
  `;

  badge.classList.remove('hidden', 'is-exceeded', 'is-dm-free', 'is-oa-warning');
  if (walkBlocked) {
    badge.classList.add('is-exceeded');
    badge.textContent = `🚫 ${walkCheck.reason}`;
  } else if (explorationOnly) {
    badge.textContent = walkCheck?.elevationDeltaFt
      ? `⛰️ → ${walkCheck.targetElevationFt > 0 ? `+${walkCheck.targetElevationFt}` : walkCheck.targetElevationFt} ft`
      : '';
    if (!badge.textContent) badge.classList.add('hidden');
  } else if (isDmFree) {
    badge.classList.add('is-dm-free');
    if (role === 'dm') {
      badge.textContent = `🕊️ Serbest Taşı • ${rawCost.cells} hücre • ${rawCost.feet} ft (Alt: Bütçe)`;
    } else {
      badge.textContent = `🕊️ Serbest Mod • ${rawCost.cells} hücre • ${rawCost.feet} ft`;
    }
  } else if (role === 'dm') {
    if (exceeded) badge.classList.add('is-exceeded');
    badge.textContent = `👣 ${rawCost.cells} / ${remCells} hücre • ${rawCost.feet} / ${remFeet} ft (Alt: Serbest)`;
  } else {
    if (exceeded) badge.classList.add('is-exceeded');
    badge.textContent = `${shownCost.cells} / ${remCells} hücre • ${shownCost.feet} / ${remFeet} ft${exceeded ? ' (Limit!)' : ''}`;
  }
  if (!walkBlocked && !explorationOnly && walkCheck && walkCheck.elevationDeltaFt) {
    const tgtFt = walkCheck.targetElevationFt;
    badge.textContent += ` • ⛰️ ${tgtFt > 0 ? `+${tgtFt}` : tgtFt} ft`;
  }
  if (!walkBlocked && !explorationOnly && surfacePathInfo) {
    if (surfacePathInfo.hasDifficultTerrain) {
      badge.textContent += ' • ⚠️ Zorlu Arazi (2x)';
    }
    if (Array.isArray(surfacePathInfo.spikeTriggers) && surfacePathInfo.spikeTriggers.length > 0) {
      const totalSpikeCells = surfacePathInfo.spikeTriggers.reduce((s, item) => s + (item.cellsMoved || 0), 0);
      if (totalSpikeCells > 0) {
        badge.classList.add('is-oa-warning');
        badge.textContent += ` • 🌿 Diken (+${totalSpikeCells * 2}d4)`;
      }
    }
  }
  if (!walkBlocked && oaCount > 0) {
    badge.classList.add('is-oa-warning');
    badge.textContent += ` • ⚠ Fırsat Saldırısı Riski!`;
  }

  badge.style.left = `${Math.round(ex)}px`;
  badge.style.top = `${Math.round(Math.max(8, sy < ey ? ey + 26 : ey - 32))}px`;
}

function startTokenDragSession(tokenEl, tokenId, clientX, clientY, altKey) {
  const cs = typeof window.__webdnd_getCombatState === 'function' ? window.__webdnd_getCombatState() : null;
  const strictRules = cs ? cs.strictRules !== false : true;
  const combatant = findCombatantForTokenDrag(tokenId);

  if (window.__webdnd_combatActive && role !== 'dm' && strictRules) {
    const activeC = cs?.combatants?.[cs.currentTurnIndex] || null;
    if (!combatant || !activeC || String(activeC.id) !== String(combatant.id)) {
      showDragWarningToast('⏳ Hareket etmek için kendi sıranı bekle!');
      return false;
    }
    const remFt = Number(combatant.turnResources?.movement?.current) || 0;
    if (remFt <= 0) {
      showDragWarningToast('🚫 Bu turdaki hareket puanın tükendi!');
      return false;
    }
  }

  isDragging = true;
  draggedToken = tokenEl;
  draggedToken.dataset.id = tokenId;
  dragStartX = parseFloat(tokenEl.style.left) || tokenEl.offsetLeft || 0;
  dragStartY = parseFloat(tokenEl.style.top) || tokenEl.offsetTop || 0;
  draggedCombatantRef = combatant;
  lastDragAltKey = Boolean(altKey);
  lastRawCursorX = dragStartX;
  lastRawCursorY = dragStartY;

  const rect = tokenEl.getBoundingClientRect();
  const currentZoom = window.__webdnd_zoom || 1;
  offsetX = (clientX - rect.left) / currentZoom;
  offsetY = (clientY - rect.top) / currentZoom;
  return true;
}

/**
 * Token'a sürükleme (drag) event handler'larını ekler.
 */
function setupDragHandlers(tokenEl, tokenId) {
  tokenEl.addEventListener('mousedown', (e) => {
    if (window.__webdnd_isTargetingActive && window.__webdnd_isTargetingActive()) return;
    if (window.__webdnd_fog?.isEditorActive?.()) return;
    // Ctrl+Click hedef seçimi sırasında sürüklemeyi engelle
    if (e.ctrlKey || e.metaKey || e.button !== 0) return;
    e.stopPropagation();
    startTokenDragSession(tokenEl, tokenId, e.clientX, e.clientY, e.altKey);
  });

  tokenEl.addEventListener('touchstart', (e) => {
    if (window.__webdnd_isTargetingActive && window.__webdnd_isTargetingActive()) return;
    if (window.__webdnd_fog?.isEditorActive?.()) return;
    if (e.touches.length > 1) return;
    e.stopPropagation();
    const touch = e.touches[0];
    startTokenDragSession(tokenEl, tokenId, touch.clientX, touch.clientY, false);
  }, { passive: true });
}

// === Throttled Hareket Emit ===
const lastEmittedPosById = new Map();
const throttledMovementEmit = throttle((id, x, y) => {
  const key = String(id);
  const prev = lastEmittedPosById.get(key);
  if (prev && Math.hypot(x - prev.x, y - prev.y) < 2) return;
  lastEmittedPosById.set(key, { x, y });
  socket.emit('playerMovement', { id, x, y });
}, 40); // ~25fps network sync + >=2px delta

function processTokenDragMove(rawX, rawY, altKey) {
  if (!isDragging || !draggedToken) return;
  lastRawCursorX = rawX;
  lastRawCursorY = rawY;
  if (typeof altKey === 'boolean') lastDragAltKey = altKey;

  let appliedX = rawX;
  let appliedY = rawY;

  const AE = window.WebDndActionEconomy;
  const id = draggedToken.dataset.id;

  if (window.__webdnd_combatActive && AE) {
    const cs = typeof window.__webdnd_getCombatState === 'function' ? window.__webdnd_getCombatState() : null;
    const strictRules = cs ? cs.strictRules !== false : true;
    const liveCombatant = findCombatantForTokenDrag(id) || draggedCombatantRef;
    draggedCombatantRef = liveCombatant;

    const gridSettings = window.__webdnd_grid?.getSettings?.() || {};
    const gridSize = Math.max(10, Number(gridSettings.size) || 50);
    const snapToGrid = typeof window.__webdnd_grid?.isSnapEnabled === 'function'
      ? window.__webdnd_grid.isSnapEnabled()
      : Boolean(gridSettings.snapToGrid);
    const tSize = parseFloat(draggedToken.dataset?.size) || draggedToken.offsetWidth || 50;

    const Surf = window.WebDndSurfaces;
    const pData = (id && (allPlayers?.[id] || window.__webdnd_markers?.[id])) || null;
    const altVal = Number(pData?.altitude ?? pData?.character?.altitude ?? 0) || 0;
    const effs = pData?.activeEffects || pData?.character?.activeEffects || [];
    const ma = window.WebDndMovementAbilities;
    const caps = ma?.getEntityFlightCapabilities?.(pData?.character || pData || {}, effs) || { canFly: false, hasFlyingCondition: false };
    const fogGeom = window.__webdnd_fog?.getState?.() || {};
    const startGround = window.WebDndFogMath?.getGroundElevationAt
      ? window.WebDndFogMath.getGroundElevationAt(dragStartX + tSize / 2, dragStartY + tSize / 2, fogGeom, { mode: 'walk', currentAltitude: altVal })
      : 0;
    const isFlyingNow = Boolean((caps.canFly && altVal > startGround) || caps.hasFlyingCondition);

    const calcSurfaceAwareCost = (destX, destY) => {
      if (Surf?.computePathMovementWithSurfaces) {
        const res = Surf.computePathMovementWithSurfaces({
          fromX: dragStartX,
          fromY: dragStartY,
          toX: destX,
          toY: destY,
          tokenSize: tSize,
          gridSize,
          snapToGrid,
          surfaces: window.__webdnd_markers || {},
          altitude: altVal,
          isFlying: isFlyingNow
        });
        return { cells: res.baseCells, feet: res.effectiveFeet, baseFeet: res.baseFeet, pathInfo: res };
      }
      return {
        ...AE.calculateMovementCost({ fromX: dragStartX, fromY: dragStartY, toX: destX, toY: destY, tokenSize: tSize, gridSize, snapToGrid }),
        pathInfo: null
      };
    };

    const rawCost = calcSurfaceAwareCost(rawX, rawY);

    const remFeet = liveCombatant?.turnResources?.movement?.current ?? 30;
    const remCells = Math.round((remFeet / 5) * 10) / 10;
    const isPlayerStrict = role !== 'dm' && strictRules && Boolean(liveCombatant);
    const effectiveDmDeduct = role === 'dm'
      ? (lastDragAltKey ? !window.__webdnd_dmDeductMovement : Boolean(window.__webdnd_dmDeductMovement))
      : true;
    const exceeded = rawCost.feet > remFeet + 0.001;

    if (isPlayerStrict && exceeded) {
      let bestX = dragStartX;
      let bestY = dragStartY;
      for (let step = 1; step <= 10; step++) {
        const t = step / 10;
        const clamped = AE.clampMovementDestination({
          fromX: dragStartX,
          fromY: dragStartY,
          toX: dragStartX + (rawX - dragStartX) * t,
          toY: dragStartY + (rawY - dragStartY) * t,
          maxFeet: remFeet,
          tokenSize: tSize,
          gridSize,
          snapToGrid
        });
        const chk = calcSurfaceAwareCost(clamped.x, clamped.y);
        if (chk.feet <= remFeet + 0.001) {
          bestX = clamped.x;
          bestY = clamped.y;
        }
      }
      appliedX = bestX;
      appliedY = bestY;
    }

    const shownEval = (isPlayerStrict && exceeded)
      ? calcSurfaceAwareCost(appliedX, appliedY)
      : rawCost;
    const shownCost = shownEval;

    const walkCheck = evaluateClientWalkMovement(draggedToken, dragStartX, dragStartY, appliedX, appliedY);
    renderMovePreview({
      startX: dragStartX,
      startY: dragStartY,
      appliedX,
      appliedY,
      rawX,
      rawY,
      surfacePathInfo: shownEval.pathInfo,
      tSize,
      rawCost,
      shownCost,
      remFeet,
      remCells,
      exceeded,
      isPlayerStrict,
      effectiveDmDeduct,
      strictRules,
      moverCombatant: liveCombatant,
      gridSize,
      snapToGrid,
      walkCheck
    });
    if (!walkCheck.valid && role !== 'dm') {
      draggedToken.style.left = appliedX + 'px';
      draggedToken.style.top = appliedY + 'px';
      return;
    }
  } else {
    const tSizeExp = parseFloat(draggedToken.dataset?.size) || draggedToken.offsetWidth || 50;
    const walkCheck = evaluateClientWalkMovement(draggedToken, dragStartX, dragStartY, appliedX, appliedY);
    if (!walkCheck.valid || walkCheck.elevationDeltaFt !== 0) {
      renderMovePreview({
        startX: dragStartX,
        startY: dragStartY,
        appliedX,
        appliedY,
        rawX,
        rawY,
        tSize: tSizeExp,
        walkCheck,
        explorationOnly: true
      });
    } else {
      clearMovePreview();
    }
    if (!walkCheck.valid && role !== 'dm') {
      draggedToken.style.left = appliedX + 'px';
      draggedToken.style.top = appliedY + 'px';
      return;
    }
  }

  draggedToken.style.left = appliedX + 'px';
  draggedToken.style.top = appliedY + 'px';

  if (id) {
    if (allPlayers[id]) {
      allPlayers[id].x = appliedX;
      allPlayers[id].y = appliedY;
      if (Array.isArray(allPlayers[id].activeAuras) && allPlayers[id].activeAuras.length > 0 && typeof window.updateDeclarativeAuraRings === 'function') {
        window.updateDeclarativeAuraRings(id, appliedX, appliedY, allPlayers[id].size || 50, allPlayers[id].activeAuras);
      }
    }
    if (window.__webdnd_markers && window.__webdnd_markers[id]) {
      const m = window.__webdnd_markers[id];
      m.x = appliedX;
      m.y = appliedY;
      if (m.objectType === 'explosive' || m.objectType === 'aura' || m.objectType === 'spawner') {
        updateObjectMapRings(id, appliedX, appliedY, m.size || 50, m.objectType, m.objectConfig);
      }
      if (Array.isArray(m.activeAuras) && m.activeAuras.length > 0 && typeof window.updateDeclarativeAuraRings === 'function') {
        window.updateDeclarativeAuraRings(id, appliedX, appliedY, m.size || 50, m.activeAuras);
      }
    }
    throttledMovementEmit(id, appliedX, appliedY);
    if (window.__webdnd_fog?.onTokenMoved) window.__webdnd_fog.onTokenMoved(id);
  }
}

function finalizeTokenDragDrop() {
  clearMovePreview();
  if (isDragging && draggedToken) {
    const id = draggedToken.dataset.id;
    let finalX = parseFloat(draggedToken.style.left);
    let finalY = parseFloat(draggedToken.style.top);
    const tSize = parseFloat(draggedToken.dataset?.size) || draggedToken.offsetWidth || 50;
    const isSnap = window.__webdnd_grid && typeof window.__webdnd_grid.isSnapEnabled === 'function' && window.__webdnd_grid.isSnapEnabled();

    // Hücreye Hizalama (Snap to Grid)
    if (isSnap) {
      const snapped = window.__webdnd_grid.snap(finalX, finalY, tSize);
      finalX = snapped.x;
      finalY = snapped.y;
    }

    const AE = window.WebDndActionEconomy;
    const cs = typeof window.__webdnd_getCombatState === 'function' ? window.__webdnd_getCombatState() : null;
    const strictRules = cs ? cs.strictRules !== false : true;
    const liveCombatant = findCombatantForTokenDrag(id) || draggedCombatantRef;
    const effectiveDmDeduct = role === 'dm'
      ? (lastDragAltKey ? !window.__webdnd_dmDeductMovement : Boolean(window.__webdnd_dmDeductMovement))
      : true;

    if (window.__webdnd_combatActive && AE && role !== 'dm' && strictRules && liveCombatant) {
      const gridSize = Math.max(10, Number(window.__webdnd_grid?.getSettings?.()?.size) || 50);
      const remFeet = Number(liveCombatant.turnResources?.movement?.current) || 0;
      const postSnapCost = AE.calculateMovementCost({
        fromX: dragStartX,
        fromY: dragStartY,
        toX: finalX,
        toY: finalY,
        tokenSize: tSize,
        gridSize,
        snapToGrid: Boolean(isSnap)
      });
      if (postSnapCost.feet > remFeet + 0.001) {
        const clamped = AE.clampMovementDestination({
          fromX: dragStartX,
          fromY: dragStartY,
          toX: finalX,
          toY: finalY,
          maxFeet: remFeet,
          tokenSize: tSize,
          gridSize,
          snapToGrid: Boolean(isSnap)
        });
        finalX = clamped.x;
        finalY = clamped.y;
      }
    }

    const finalWalkCheck = evaluateClientWalkMovement(draggedToken, dragStartX, dragStartY, finalX, finalY);
    if (role !== 'dm' && finalWalkCheck && !finalWalkCheck.valid) {
      draggedToken.style.left = dragStartX + 'px';
      draggedToken.style.top = dragStartY + 'px';
      if (id && allPlayers[id]) {
        allPlayers[id].x = dragStartX;
        allPlayers[id].y = dragStartY;
      }
      if (id && window.__webdnd_markers && window.__webdnd_markers[id]) {
        window.__webdnd_markers[id].x = dragStartX;
        window.__webdnd_markers[id].y = dragStartY;
      }
      showDragWarningToast(`🚫 ${finalWalkCheck.reason}`);
      cancelPendingDragMoveRaf();
      lastEmittedPosById.clear();
      isDragging = false;
      draggedToken = null;
      draggedCombatantRef = null;
      lastDragAltKey = false;
      return;
    }

    if (isSnap) {
      const tokenAnim = draggedToken;
      tokenAnim.style.transition = 'left 0.15s cubic-bezier(0.2, 0.9, 0.3, 1.2), top 0.15s cubic-bezier(0.2, 0.9, 0.3, 1.2)';
      tokenAnim.style.left = finalX + 'px';
      tokenAnim.style.top = finalY + 'px';
      setTimeout(() => {
        tokenAnim.style.transition = '';
      }, 160);
    } else {
      draggedToken.style.left = finalX + 'px';
      draggedToken.style.top = finalY + 'px';
    }

    if (id && !isNaN(finalX) && !isNaN(finalY)) {
      if (allPlayers[id]) {
        allPlayers[id].x = finalX;
        allPlayers[id].y = finalY;
      }
      if (window.__webdnd_markers && window.__webdnd_markers[id]) {
        window.__webdnd_markers[id].x = finalX;
        window.__webdnd_markers[id].y = finalY;
      }
      socket.emit('playerMovement', {
        id,
        x: finalX,
        y: finalY,
        startX: dragStartX,
        startY: dragStartY,
        drop: true,
        deductMovement: role === 'dm' ? effectiveDmDeduct : true,
        dmFreeMove: role === 'dm' ? !effectiveDmDeduct : false
      });
      if (window.__webdnd_fog?.onTokenMoved) {
        const movedTokenId = draggedToken?.dataset?.id || draggedToken?.id || null;
        setTimeout(() => window.__webdnd_fog.onTokenMoved(movedTokenId), 20);
      }
    }
  }
  cancelPendingDragMoveRaf();
  lastEmittedPosById.clear();
  isDragging = false;
  draggedToken = null;
  draggedCombatantRef = null;
  lastDragAltKey = false;
}

let dragMoveRafId = null;
let pendingDragMoveArgs = null;

function cancelPendingDragMoveRaf() {
  if (dragMoveRafId !== null) {
    cancelAnimationFrame(dragMoveRafId);
    dragMoveRafId = null;
  }
  pendingDragMoveArgs = null;
}

function scheduleDragMove(newX, newY, altKey) {
  pendingDragMoveArgs = { newX, newY, altKey };
  if (dragMoveRafId !== null) return;
  dragMoveRafId = requestAnimationFrame(() => {
    dragMoveRafId = null;
    const args = pendingDragMoveArgs;
    pendingDragMoveArgs = null;
    if (!args || !isDragging || !draggedToken) return;
    processTokenDragMove(args.newX, args.newY, args.altKey);
  });
}

document.addEventListener('mousemove', (e) => {
  if (!isDragging || !draggedToken) return;
  const mapRect = gameMap.getBoundingClientRect();
  const currentZoom = window.__webdnd_zoom || 1;
  const newX = (e.clientX - mapRect.left) / currentZoom - offsetX;
  const newY = (e.clientY - mapRect.top) / currentZoom - offsetY;
  scheduleDragMove(newX, newY, e.altKey);
});

document.addEventListener('touchmove', (e) => {
  if (!isDragging || !draggedToken || e.touches.length > 1) return;
  e.preventDefault();
  const touch = e.touches[0];
  const mapRect = gameMap.getBoundingClientRect();
  const currentZoom = window.__webdnd_zoom || 1;
  const newX = (touch.clientX - mapRect.left) / currentZoom - offsetX;
  const newY = (touch.clientY - mapRect.top) / currentZoom - offsetY;
  scheduleDragMove(newX, newY, false);
}, { passive: false });

document.addEventListener('touchcancel', cancelPendingDragMoveRaf);

window.addEventListener('keydown', (e) => {
  if (e.key === 'Alt' && isDragging && draggedToken && role === 'dm' && window.__webdnd_combatActive) {
    processTokenDragMove(lastRawCursorX, lastRawCursorY, true);
  }
});
window.addEventListener('keyup', (e) => {
  if (e.key === 'Alt' && isDragging && draggedToken && role === 'dm' && window.__webdnd_combatActive) {
    processTokenDragMove(lastRawCursorX, lastRawCursorY, false);
  }
});

document.addEventListener('mouseup', finalizeTokenDragDrop);
document.addEventListener('touchend', finalizeTokenDragDrop);

document.addEventListener('touchcancel', () => {
  clearMovePreview();
  isDragging = false;
  draggedToken = null;
  draggedCombatantRef = null;
  lastDragAltKey = false;
});


// ============================================================
// TOKEN DÜZENLEME HARİTA VURGUSU (EDITING HIGHLIGHT & BADGE)
// ============================================================
function setEditingTokenHighlight(tokenId) {
  clearEditingTokenHighlight();
  if (!tokenId) return;

  const tokenEl = tokens[tokenId];
  if (tokenEl) {
    tokenEl.classList.add('token-editing-highlight');

    let badge = tokenEl.querySelector('.token-editing-floating-badge');
    if (!badge) {
      badge = document.createElement('div');
      badge.className = 'token-editing-floating-badge';
      const badgeText = t('token_editing_badge_text', {}, 'DÜZENLENİYOR');
      badge.innerHTML = `<span>✏️ ${escapeHtml(badgeText)}</span>`;
      tokenEl.appendChild(badge);
    }

    // Haritada bu tokenin merkezine yumuşakça odakla
    const tokenLeft = parseFloat(tokenEl.style.left) || tokenEl.offsetLeft || 0;
    const tokenTop = parseFloat(tokenEl.style.top) || tokenEl.offsetTop || 0;
    const tokenSize = parseFloat(tokenEl.style.width) || tokenEl.offsetWidth || 50;
    if (typeof window.__webdnd_centerMapOn === 'function') {
      const offsetX = window.innerWidth > 1200 ? -240 : (window.innerWidth > 900 ? -180 : 0);
      window.__webdnd_centerMapOn(tokenLeft + tokenSize / 2, tokenTop + tokenSize / 2, true, offsetX, 0);
    }
  }

  // Haritadaki tokenler listesinde aktif satırı işaretle
  document.querySelectorAll('.map-token-item').forEach(item => {
    item.classList.toggle('is-editing', item.dataset.tokenId === tokenId);
  });
}

function clearEditingTokenHighlight() {
  document.querySelectorAll('.token.token-editing-highlight').forEach(el => {
    el.classList.remove('token-editing-highlight');
    const badge = el.querySelector('.token-editing-floating-badge');
    if (badge) badge.remove();
  });
  document.querySelectorAll('.map-token-item.is-editing').forEach(item => {
    item.classList.remove('is-editing');
  });
}
window.clearEditingTokenHighlight = clearEditingTokenHighlight;
window.setEditingTokenHighlight = setEditingTokenHighlight;

// ============================================================
// HARİTADAKİ TOKENLER LİSTESİ (MAP TOKENS LIST MODULE)
// ============================================================
let mapTokensFilterQuery = '';

function renderMapTokensList() {
  const container = document.getElementById('map-tokens-list-container');
  const countBadge = document.getElementById('map-tokens-count-badge');
  if (!container) return;

  const currentActiveEditingId = editingMarkerId || editingPlayerId || null;
  const items = [];

  // 1. NPC ve Yaratık Markerları
  if (window.__webdnd_markers) {
    Object.values(window.__webdnd_markers).forEach(m => {
      if (!m || !m.id) return;
      items.push({
        id: m.id,
        type: 'marker',
        name: m.name || 'NPC',
        color: m.color || '#f1c40f',
        imgUrl: m.imgUrl || '',
        hp: m.hp != null ? m.hp : null,
        maxHp: m.maxHp != null ? m.maxHp : (m.hp != null ? m.hp : null),
        ac: m.ac != null ? (m.ac + (m.ac_bonus || m.acBonus || 0)) : 10,
        size: m.size || 50,
        objectType: m.objectType || 'creature',
        activeEffects: m.activeEffects || [],
        raw: m
      });
    });
  }

  // 2. Oyuncu Tokenları (DM kendisi hariç)
  if (allPlayers) {
    Object.values(allPlayers).forEach(p => {
      if (!p || p.role === 'dm' || !p.character) return;
      const c = p.character;
      items.push({
        id: p.id,
        type: 'player',
        name: c.name || 'Oyuncu',
        color: p.color || '#3498db',
        imgUrl: c.avatar_url || p.imgUrl || '',
        hp: (c.current_hp ?? c.hp_current) != null ? (c.current_hp ?? c.hp_current) : null,
        maxHp: (c.max_hp ?? c.hp_max) != null ? (c.max_hp ?? c.hp_max) : null,
        ac: c.ac != null ? (c.ac + (c.ac_bonus || 0)) : 10,
        size: p.size || c.size || (c.token_size && c.token_size <= 10 ? c.token_size * 50 : c.token_size) || 50,
        objectType: 'player',
        activeEffects: p.activeEffects || c.activeEffects || [],
        raw: p
      });
    });
  }

  // Filtreleme
  const q = (mapTokensFilterQuery || '').toLowerCase().trim();
  const filtered = q ? items.filter(it => (it.name || '').toLowerCase().includes(q)) : items;

  if (countBadge) {
    countBadge.textContent = `${items.length} Token`;
  }

  container.innerHTML = '';

  if (filtered.length === 0) {
    const emptyMsg = items.length === 0
      ? t('map_tokens_empty', {}, 'Haritada henüz aktif token bulunmuyor.')
      : `"${escapeHtml(q)}" ile eşleşen token bulunamadı.`;
    container.innerHTML = `<div class="map-tokens-empty-state">${escapeHtml(emptyMsg)}</div>`;
    return;
  }

  filtered.forEach(it => {
    const row = document.createElement('div');
    row.className = 'map-token-item' + (currentActiveEditingId === it.id ? ' is-editing' : '');
    row.dataset.tokenId = it.id;
    row.title = t('map_token_click_edit_hint', {}, 'Detayları gör ve düzenle');

    // Role icon
    let roleIcon = '👾';
    if (it.type === 'player') roleIcon = '🛡️';
    else if (it.objectType === 'explosive') roleIcon = '💣';
    else if (it.objectType === 'aura') roleIcon = '🔮';
    else if (it.objectType === 'spawner') roleIcon = '🌀';

    // Avatar
    const avatarHtml = it.imgUrl
      ? `<img src="${escapeHtml(it.imgUrl)}" alt="" onerror="this.parentNode.textContent='${escapeHtml((it.name || 'T')[0])}'">`
      : escapeHtml((it.name || 'T')[0].toUpperCase());

    // HP Tag
    let hpTagHtml = '';
    if (it.hp != null && it.maxHp != null) {
      const pct = it.maxHp > 0 ? (it.hp / it.maxHp) * 100 : 0;
      const hpClass = pct <= 25 ? 'hp-low' : (pct <= 50 ? 'hp-mid' : 'hp-high');
      hpTagHtml = `<span class="map-token-hp-tag ${hpClass}">${it.hp}/${it.maxHp} HP</span>`;
    }

    // Effects icons
    let effectsHtml = '';
    if (Array.isArray(it.activeEffects) && it.activeEffects.length > 0) {
      const icons = it.activeEffects.slice(0, 3).map(e => `<span>${e.icon || '✨'}</span>`).join('');
      const more = it.activeEffects.length > 3 ? `<span style="font-size:8px; opacity:0.8;">+${it.activeEffects.length - 3}</span>` : '';
      effectsHtml = `<div class="map-token-effects">${icons}${more}</div>`;
    }

    row.innerHTML = `
      <div class="map-token-item-left">
        <div class="map-token-avatar" style="background:${it.color};">
          ${avatarHtml}
          <span class="map-token-role-badge">${roleIcon}</span>
        </div>
        <div class="map-token-info">
          <div class="map-token-name-row">
            <span class="map-token-name">${escapeHtml(it.name)}</span>
          </div>
          <div class="map-token-stats">
            ${hpTagHtml}
            <span class="map-token-ac-tag">AC ${it.ac}</span>
            <span class="map-token-size-tag">${it.size}px</span>
            ${effectsHtml}
          </div>
        </div>
      </div>
      <div class="map-token-actions">
        <span class="map-token-edit-hint">✏️</span>
        <button type="button" class="map-token-quick-delete-btn" title="${escapeHtml(t('map_token_quick_remove_title', {}, 'Haritadan Hızlı Kaldır'))}">✕</button>
      </div>
    `;

    // Row Click: Düzenleme ve Haritada Vurgulama
    row.addEventListener('click', (e) => {
      if (e.target.closest('.map-token-quick-delete-btn')) return;
      if (it.type === 'marker') {
        openMarkerEditor(it.id);
      } else {
        showDmEditor(it.id);
      }
      setEditingTokenHighlight(it.id);
    });

    // Quick Delete (✕) Click: Edit açmadan anında haritadan sil
    const quickDelBtn = row.querySelector('.map-token-quick-delete-btn');
    if (quickDelBtn) {
      quickDelBtn.addEventListener('click', (e) => {
        e.stopPropagation();

        if (it.type === 'marker') {
          socket.emit('deleteMarker', it.id);
          if (tokens[it.id]) {
            tokens[it.id].remove();
            delete tokens[it.id];
          }
          if (window.__webdnd_markers) {
            delete window.__webdnd_markers[it.id];
          }
          if (typeof removeObjectMapRings === 'function') {
            removeObjectMapRings(it.id);
          }
          if (typeof window.__webdnd_removeTarget === 'function') {
            window.__webdnd_removeTarget('marker', it.id);
          }
        } else if (it.type === 'player' && role === 'dm') {
          socket.emit('removePlayerToken', it.id);
          if (tokens[it.id]) {
            tokens[it.id].remove();
            delete tokens[it.id];
          }
          delete allPlayers[it.id];
          if (typeof window.__webdnd_removeTarget === 'function') {
            window.__webdnd_removeTarget('character', it.id);
          }
        }

        if (editingMarkerId === it.id || editingPlayerId === it.id) {
          clearEditingTokenHighlight();
          const markerModal = document.getElementById('dm-marker-editor-modal');
          const playerEditor = document.getElementById('dm-player-editor');
          if (markerModal) markerModal.classList.add('hidden');
          if (playerEditor) playerEditor.classList.add('hidden');
          editingMarkerId = null;
          editingPlayerId = null;
        }

        renderMapTokensList();

        const mapContainer = document.getElementById('game-map');
        if (mapContainer) {
          const toast = document.createElement('div');
          toast.className = 'dice-toast';
          toast.innerHTML = `🗑️ <strong>"${escapeHtml(it.name)}"</strong> haritadan kaldırıldı.`;
          mapContainer.appendChild(toast);
          setTimeout(() => { if (toast.parentNode) toast.parentNode.removeChild(toast); }, 2000);
        }
      });
    }

    container.appendChild(row);
  });
}
window.renderMapTokensList = renderMapTokensList;

function setupMapTokensSearch() {
  const searchInput = document.getElementById('map-tokens-search-input');
  if (searchInput && !searchInput._bound) {
    searchInput._bound = true;
    searchInput.addEventListener('input', (e) => {
      mapTokensFilterQuery = e.target.value;
      renderMapTokensList();
    });
  }
}

// Haritadaki tokenler listesini ve arama filtresini ilk açılışta bağla
setupMapTokensSearch();
renderMapTokensList();

// ---- Marker Düzenleme Modalı ----
editingMarkerId = null;
let dmMarkerEditEquipState = {
  inventory: [],
  equipment: { mainHand: null, offHand: null, ranged: null, armor: null, cloak: null, amulet: null, ring1: null, ring2: null },
  ac_override: null,
  stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
  ac: 10,
  ac_bonus: 0
};

function mountDmMarkerEditEquipWidget() {
  const bg3H = window.__bg3UiHelpers;
  if (!bg3H || typeof bg3H.mountBg3InventoryWidget !== 'function') return;
  const gNum = (id, def) => {
    const el = document.getElementById(id);
    return el && el.value !== '' ? parseInt(el.value, 10) : def;
  };
  dmMarkerEditEquipState.level = Math.max(1, gNum('dm-marker-edit-level', 1));
  dmMarkerEditEquipState.ac_bonus = gNum('dm-marker-edit-ac-bonus', 0);
  dmMarkerEditEquipState.stats = {
    str: gNum('dm-marker-edit-str', 10),
    str_bonus: gNum('dm-marker-edit-str-bonus', 0),
    dex: gNum('dm-marker-edit-dex', 10),
    dex_bonus: gNum('dm-marker-edit-dex-bonus', 0),
    con: gNum('dm-marker-edit-con', 10),
    con_bonus: gNum('dm-marker-edit-con-bonus', 0),
    int: gNum('dm-marker-edit-int', 10),
    int_bonus: gNum('dm-marker-edit-int-bonus', 0),
    wis: gNum('dm-marker-edit-wis', 10),
    wis_bonus: gNum('dm-marker-edit-wis-bonus', 0),
    cha: gNum('dm-marker-edit-chr', 10),
    cha_bonus: gNum('dm-marker-edit-chr-bonus', 0)
  };
  bg3H.mountBg3InventoryWidget('dm-marker-edit-equipment-wrap', dmMarkerEditEquipState, {
    readOnly: false,
    actorType: 'npc',
    actorId: dmMarkerEditEquipState.id || (typeof currentEditingMarkerId !== 'undefined' ? currentEditingMarkerId : null),
    onChange: ({ effectiveStats }) => {
      const editAcEl = document.getElementById('dm-marker-edit-ac');
      const nextBaseAc = effectiveStats?.effectiveBaseAC ?? effectiveStats?.ac;
      if (editAcEl && nextBaseAc != null) {
        editAcEl.value = nextBaseAc;
      }
    }
  });
}
window.__bg3RefreshMarkerEditEquip = mountDmMarkerEditEquipWidget;

function openMarkerEditor(markerInput) {
  const markerId = typeof markerInput === 'string' ? markerInput : (markerInput ? markerInput.id : null);
  if (!markerId) return;

  // Her zaman window.__webdnd_markers içerisindeki en güncel (o anki) veriyi al
  const markerData = (window.__webdnd_markers && window.__webdnd_markers[markerId]) 
    || (typeof markerInput === 'object' ? markerInput : null);
  if (!markerData) return;

  editingMarkerId = markerData.id;

  const titleEl = document.getElementById('dm-marker-edit-title');
  if (titleEl) titleEl.textContent = `"${markerData.name || 'Token'}" Düzenle`;

  const nameEl = document.getElementById('dm-marker-edit-name');
  if (nameEl) nameEl.value = markerData.name || '';

  const imgEl = document.getElementById('dm-marker-edit-img');
  if (imgEl) imgEl.value = markerData.imgUrl || '';

  const colorEl = document.getElementById('dm-marker-edit-color');
  if (colorEl) colorEl.value = markerData.color || '#f1c40f';

  const tplBadge = document.getElementById('dm-marker-edit-template-badge');
  if (tplBadge) tplBadge.classList.toggle('hidden', !markerData.templateId);

  const setTextVal = (id, v, def) => { const el = document.getElementById(id); if (el) el.value = v != null ? v : def; };
  setTextVal('dm-marker-edit-level', markerData.level, 1);
  setTextVal('dm-marker-edit-cr', markerData.challengeRating ?? markerData.challenge_rating, '1');
  setTextVal('dm-marker-edit-race', markerData.race, 'Humanoid');
  setTextVal('dm-marker-edit-class', markerData.className ?? markerData.class_name, 'Creature');
  setTextVal('dm-marker-edit-temp-hp', markerData.tempHp ?? markerData.temp_hp, 0);
  setTextVal('dm-marker-edit-speed', markerData.speed, 30);
  setTextVal('dm-marker-edit-init-bonus', markerData.initiativeBonus ?? markerData.initiative_bonus, 0);
  setTextVal('dm-marker-edit-dm-notes', markerData.dmNotes ?? markerData.dm_notes, '');
  setTextVal('dm-marker-edit-max-actions', markerData.max_actions ?? markerData.maxActions, 1);
  setTextVal('dm-marker-edit-max-bonus-actions', markerData.max_bonus_actions ?? markerData.maxBonusActions, 1);
  setTextVal('dm-marker-edit-max-reactions', markerData.max_reactions ?? markerData.maxReactions, 1);
  setTextVal('dm-marker-edit-extra-attacks', markerData.extra_attacks ?? markerData.extraAttacks, 1);
  const editMarkerOverrides = markerData.common_action_overrides ?? markerData.commonActionOverrides ?? {};
  const editCunningCb = document.getElementById('dm-marker-edit-cunning-action');
  if (editCunningCb) {
    editCunningCb.checked = editMarkerOverrides.dash === 'bonus_action' && editMarkerOverrides.disengage === 'bonus_action' && editMarkerOverrides.hide === 'bonus_action';
  }
  const editUsesDsCb = document.getElementById('dm-marker-edit-uses-death-saves');
  if (editUsesDsCb) {
    editUsesDsCb.checked = Boolean(markerData.uses_death_saves ?? markerData.usesDeathSaves);
  }

  const editSpellAbEl = document.getElementById('dm-marker-edit-spell-ability');
  if (editSpellAbEl) {
    const ab = String(markerData.spellcastingAbility ?? markerData.spellcasting_ability ?? 'none').toLowerCase();
    editSpellAbEl.value = (ab === 'int' || ab === 'wis' || ab === 'cha') ? ab : 'none';
  }

  const hpEl = document.getElementById('dm-marker-edit-hp');
  if (hpEl) hpEl.value = markerData.hp != null ? markerData.hp : '';

  const maxHpEl = document.getElementById('dm-marker-edit-max-hp');
  if (maxHpEl) maxHpEl.value = markerData.maxHp != null ? markerData.maxHp : '';

  const sizeEl = document.getElementById('dm-marker-edit-size');
  const pxSize = markerData.size || 50;
  if (sizeEl) sizeEl.value = pxSize;

  const acEl = document.getElementById('dm-marker-edit-ac');
  if (acEl) acEl.value = markerData.ac != null ? markerData.ac : 10;

  const acBonusEl = document.getElementById('dm-marker-edit-ac-bonus');
  if (acBonusEl) acBonusEl.value = markerData.ac_bonus != null ? markerData.ac_bonus : (markerData.acBonus != null ? markerData.acBonus : 0);

  const visionEl = document.getElementById('dm-marker-edit-vision-range');
  if (visionEl) visionEl.value = markerData.visionRange ?? markerData.vision_range ?? 6;

  // Kenan Modu: Marker Karanlık Alanları
  const editHasDarknessCb = document.getElementById('dm-marker-edit-has-darkness');
  const editDarknessInputsWrap = document.getElementById('dm-marker-edit-darkness-inputs');
  const editDarknessInput = document.getElementById('dm-marker-edit-darkness');
  const editMaxDarknessInput = document.getElementById('dm-marker-edit-max-darkness');

  const hasDarkness = Boolean(markerData.hasDarkness);
  if (editHasDarknessCb) editHasDarknessCb.checked = hasDarkness;
  if (editDarknessInputsWrap) editDarknessInputsWrap.classList.toggle('hidden', !hasDarkness);
  if (editDarknessInput) editDarknessInput.value = markerData.darkness != null ? markerData.darkness : 0;
  if (editMaxDarknessInput) editMaxDarknessInput.value = markerData.maxDarkness != null ? markerData.maxDarkness : 100;

  // Stat değerleri (BG3 10 Tabanlı)
  const stats = markerData.stats || {};
  const setVal = (id, val, def = 10) => {
    const el = document.getElementById(id);
    if (el) el.value = (val !== undefined && val !== null) ? val : def;
  };

  setVal('dm-marker-edit-str', stats.str, 10);
  setVal('dm-marker-edit-str-bonus', stats.str_bonus, 0);
  setVal('dm-marker-edit-dex', stats.dex, 10);
  setVal('dm-marker-edit-dex-bonus', stats.dex_bonus, 0);
  setVal('dm-marker-edit-int', stats.int, 10);
  setVal('dm-marker-edit-int-bonus', stats.int_bonus, 0);
  setVal('dm-marker-edit-con', stats.con, 10);
  setVal('dm-marker-edit-con-bonus', stats.con_bonus, 0);
  setVal('dm-marker-edit-wis', stats.wis, 10);
  setVal('dm-marker-edit-wis-bonus', stats.wis_bonus, 0);
  setVal('dm-marker-edit-chr', stats.cha ?? stats.chr, 10);
  setVal('dm-marker-edit-chr-bonus', stats.cha_bonus ?? stats.chr_bonus, 0);

  const bg3H = window.__bg3UiHelpers;
  if (bg3H) {
    bg3H.writeSaveProficiencies('dm-marker-edit', markerData.savingThrowProficiencies ?? markerData.saving_throw_proficiencies ?? []);
    bg3H.renderBg3DefenseGrid('dm-marker-edit-defenses-grid', markerData);
    bg3H.syncCellSizePills('#dm-marker-edit-size-presets', pxSize);
    if (!window._bg3EditSizePillsWired) {
      window._bg3EditSizePillsWired = true;
      document.querySelectorAll('#dm-marker-edit-size-presets .dm-size-pill').forEach(pill => {
        pill.addEventListener('click', () => {
          const sz = parseInt(pill.dataset.size, 10) || 50;
          if (sizeEl) sizeEl.value = sz;
          bg3H.syncCellSizePills('#dm-marker-edit-size-presets', sz);
        });
      });
      if (sizeEl) {
        sizeEl.addEventListener('input', () => {
          bg3H.syncCellSizePills('#dm-marker-edit-size-presets', sizeEl.value);
        });
      }
    }
    bg3H.wireBg3StatInputsAndPreview({
      statPrefix: 'dm-marker-edit',
      levelId: 'dm-marker-edit-level',
      initBonusId: 'dm-marker-edit-init-bonus',
      spellAbilityId: 'dm-marker-edit-spell-ability',
      previewId: 'dm-marker-edit-bg3-preview'
    });
    dmMarkerEditEquipState = {
      ...markerData,
      inventory: bg3H.normalizeInventory(markerData.inventory),
      equipment: bg3H.normalizeEquipment(markerData.equipment),
      ac_override: typeof bg3H.normalizeAcOverride === 'function'
        ? bg3H.normalizeAcOverride(markerData.ac_override ?? markerData.acOverride)
        : (markerData.ac_override !== undefined ? markerData.ac_override : null),
      item_ability_uses: markerData.item_ability_uses
        ? { ...markerData.item_ability_uses }
        : (markerData.itemAbilityUses ? { ...markerData.itemAbilityUses } : {}),
      _warnings: []
    };
    mountDmMarkerEditEquipWidget();
    if (!window._bg3EditEqStatListenersWired) {
      window._bg3EditEqStatListenersWired = true;
      ['dm-marker-edit-str', 'dm-marker-edit-str-bonus', 'dm-marker-edit-dex', 'dm-marker-edit-dex-bonus', 'dm-marker-edit-ac-bonus'].forEach(id => {
        const inp = document.getElementById(id);
        if (inp) {
          inp.addEventListener('input', () => {
            if (editingMarkerId) mountDmMarkerEditEquipWidget();
          });
        }
      });
    }
  }

  // Cansız Obje Ayarlarını Doldur
  const markerTypeSelect = document.getElementById('dm-marker-edit-type');
  const objType = markerData.objectType || 'creature';
  if (markerTypeSelect) markerTypeSelect.value = objType;

  const cfg = markerData.objectConfig || {};
  const setElVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
  setElVal('dm-marker-edit-obj-radius', cfg.radius || (objType === 'explosive' ? 120 : 150));
  setElVal('dm-marker-edit-obj-damage', cfg.damage != null ? cfg.damage : (objType === 'explosive' ? 20 : 0));
  setElVal('dm-marker-edit-obj-damage-type', cfg.damageType || (objType === 'explosive' ? 'fire' : 'necrotic'));
  setElVal('dm-marker-edit-obj-target-filter', cfg.targetFilter || 'all');
  setElVal('dm-marker-edit-obj-timing', cfg.triggerTiming || 'turn');

  // Spawner alanları
  setElVal('dm-marker-edit-obj-spawner-preset', cfg.spawnPresetId || '');
  setElVal('dm-marker-edit-obj-spawner-count', cfg.spawnCount != null ? cfg.spawnCount : 1);
  setElVal('dm-marker-edit-obj-spawner-radius', cfg.spawnRadius != null ? cfg.spawnRadius : 85);
  setElVal('dm-marker-edit-obj-spawner-timing', cfg.spawnTiming || 'turn');
  const editSpawnerDestroyCb = document.getElementById('dm-marker-edit-obj-spawner-destroy');
  if (editSpawnerDestroyCb) editSpawnerDestroyCb.checked = cfg.destroyOnBreak !== false;

  // Terrain alanları
  setElVal('dm-marker-edit-obj-terrain-duration', cfg.remainingDuration != null ? cfg.remainingDuration : (cfg.duration != null ? cfg.duration : 5));
  setElVal('dm-marker-edit-obj-terrain-theme', cfg.theme || 'fire');

  const destroyCb = document.getElementById('dm-marker-edit-obj-destroy');
  if (destroyCb) destroyCb.checked = cfg.destroyOnExplode !== false;

  editObjSelectedEffects = Array.isArray(cfg.statusEffects) ? JSON.parse(JSON.stringify(cfg.statusEffects)) : [];
  renderObjSelectedEffects(document.getElementById('dm-marker-edit-obj-selected-effects'), editObjSelectedEffects);

  if (markerTypeSelect) {
    markerTypeSelect.dispatchEvent(new Event('change'));
  }

  renderMarkerEditorActiveEffects(markerData);
  renderMarkerAssignedAttacks(markerData);
  populateTokenEditorEffectSelect(document.getElementById('dm-marker-add-effect-select'));
  populateTokenEditorEffectSelect(document.getElementById('dm-marker-edit-obj-effect-select'));

  document.getElementById('dm-marker-editor-modal').classList.remove('hidden');
  setEditingTokenHighlight(markerData.id);
}

let markerAssignedSearchTerm = '';

function updateMarkerAssignedCountBadge(count, total) {
  const badge = document.getElementById('dm-marker-assigned-count');
  if (badge) {
    badge.textContent = `(${count} / ${total} Seçili)`;
    badge.classList.toggle('has-selected', count > 0);
  }
}

/**
 * Marker düzenleme modalındaki atanmış saldırı presetlerini listeler ve seçim sunar (Sınırsız).
 */
let markerAssignedCategory = 'all';

function renderMarkerAssignedAttacks(markerData) {
  const container = document.getElementById('dm-marker-assigned-attacks');
  if (!container) return;

  container.innerHTML = '';
  const allPresets = typeof window.__webdnd_getAttackPresets === 'function' ? window.__webdnd_getAttackPresets() : [];
  if (!markerData) return;
  const currentMarker = (window.__webdnd_markers && window.__webdnd_markers[markerData.id]) || markerData;
  const assigned = currentMarker.assignedAttacks || [];

  updateMarkerAssignedCountBadge(assigned.length, allPresets.length);

  // Kategori butonlarını bir kere bağla
  const catContainer = document.getElementById('dm-marker-category-pills');
  if (catContainer && !catContainer._bound) {
    catContainer._bound = true;
    catContainer.querySelectorAll('.preset-cat-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        catContainer.querySelectorAll('.preset-cat-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        markerAssignedCategory = btn.dataset.cat || 'all';
        if (editingMarkerId && window.__webdnd_markers && window.__webdnd_markers[editingMarkerId]) {
          renderMarkerAssignedAttacks(window.__webdnd_markers[editingMarkerId]);
        }
      });
    });
  }

  // Arama ve aksiyon butonlarını bağla
  const searchInput = document.getElementById('dm-marker-assigned-search');
  if (searchInput && !searchInput._bound) {
    searchInput._bound = true;
    searchInput.addEventListener('input', (e) => {
      markerAssignedSearchTerm = e.target.value.toLowerCase().trim();
      if (editingMarkerId && window.__webdnd_markers && window.__webdnd_markers[editingMarkerId]) {
        renderMarkerAssignedAttacks(window.__webdnd_markers[editingMarkerId]);
      }
    });
  }

  const selectAllBtn = document.getElementById('dm-marker-assigned-select-all');
  if (selectAllBtn && !selectAllBtn._bound) {
    selectAllBtn._bound = true;
    selectAllBtn.addEventListener('click', () => {
      const cbs = container.querySelectorAll('input[type="checkbox"]');
      cbs.forEach(cb => {
        cb.checked = true;
        cb.closest('.batch-preset-card')?.classList.add('is-selected');
      });
      const selected = Array.from(container.querySelectorAll('input[type="checkbox"]:checked')).map(c => c.value);
      updateMarkerAssignedCountBadge(selected.length, allPresets.length);
    });
  }

  const clearAllBtn = document.getElementById('dm-marker-assigned-clear-all');
  if (clearAllBtn && !clearAllBtn._bound) {
    clearAllBtn._bound = true;
    clearAllBtn.addEventListener('click', () => {
      const cbs = container.querySelectorAll('input[type="checkbox"]');
      cbs.forEach(cb => {
        cb.checked = false;
        cb.closest('.batch-preset-card')?.classList.remove('is-selected');
      });
      updateMarkerAssignedCountBadge(0, allPresets.length);
    });
  }

  if (allPresets.length === 0) {
    container.innerHTML = '<span style="font-size:11px; color:#7f8c8d; font-style:italic;">Kayıtlı saldırı preseti bulunamadı.</span>';
    return;
  }

  const filteredPresets = allPresets.filter(preset => {
    if (!filterAttackPresetByCategory(preset, markerAssignedCategory)) return false;
    if (!markerAssignedSearchTerm) return true;
    const name = (preset.name || '').toLowerCase();
    const stat = (preset.stat || '').toLowerCase();
    const type = (preset.attackType || '').toLowerCase();
    return name.includes(markerAssignedSearchTerm) || stat.includes(markerAssignedSearchTerm) || type.includes(markerAssignedSearchTerm);
  });

  if (filteredPresets.length === 0) {
    container.innerHTML = `<span style="font-size:11px; color:#7f8c8d; font-style:italic; grid-column: 1 / -1;">Bu filtre veya aramada eşleşen aksiyon bulunamadı.</span>`;
    return;
  }

  filteredPresets.forEach(preset => {
    const isSelected = assigned.includes(preset.id);
    const card = document.createElement('div');
    card.className = 'batch-preset-card' + (isSelected ? ' is-selected' : '');

    const stat = (preset.stat || 'STR').toUpperCase();
    const isSpell = preset.attackType === 'spell' || preset.consumesSpellSlot;
    const lvl = preset.baseSpellLevel != null ? Number(preset.baseSpellLevel) : (preset.spellLevel != null ? Number(preset.spellLevel) : 0);
    const lvlBadge = preset.consumesSpellSlot
      ? `<span class="batch-pill-lvl">Lvl ${lvl || 1}</span>`
      : (isSpell ? `<span class="batch-pill-cantrip">Cantrip</span>` : '');

    const diceFormula = formatPresetShortDiceClient(preset);
    const iconEmoji = getPresetIconEmojiClient(preset);

    card.innerHTML = `
      <input type="checkbox" value="${escapeHtml(preset.id)}" ${isSelected ? 'checked' : ''} style="margin:0 4px 0 0; cursor:pointer;">
      <span class="batch-preset-icon">${iconEmoji}</span>
      <div class="batch-preset-body">
        <div class="batch-preset-title-row">
          <span class="batch-preset-name">${escapeHtml(preset.name)}</span>
          ${lvlBadge}
          <span class="batch-pill-stat ${stat.toLowerCase()}">${stat}</span>
        </div>
        <div class="batch-preset-meta-row">
          <span style="color:#e5c158; font-weight:600;">${diceFormula ? `🎲 ${diceFormula}` : ''}</span>
          ${preset.saveStat ? `<span style="color:#94a3b8;">DC ${preset.saveStat}</span>` : ''}
          ${preset.isAoe ? `<span style="color:#f87171;">💥 ${preset.aoeRadius || 1}m</span>` : ''}
        </div>
      </div>
    `;

    const checkbox = card.querySelector('input[type="checkbox"]');
    card.addEventListener('click', (e) => {
      if (e.target !== checkbox) {
        checkbox.checked = !checkbox.checked;
      }
      card.classList.toggle('is-selected', checkbox.checked);
      const totalChecked = container.querySelectorAll('input[type="checkbox"]:checked').length;
      updateMarkerAssignedCountBadge(totalChecked, allPresets.length);
    });

    checkbox.addEventListener('change', () => {
      card.classList.toggle('is-selected', checkbox.checked);
      const totalChecked = container.querySelectorAll('input[type="checkbox"]:checked').length;
      updateMarkerAssignedCountBadge(totalChecked, allPresets.length);
    });

    container.appendChild(card);
  });
}

/**
 * Marker düzenleme modalındaki aktif durum efektlerini listeler ve silme seçeneği sunar.
 */
function renderMarkerEditorActiveEffects(markerData) {
  const container = document.getElementById('dm-marker-active-effects');
  const clearAllBtn = document.getElementById('dm-marker-clear-all-effects');
  if (!container) return;

  container.innerHTML = '';
  const currentMarker = (window.__webdnd_markers && window.__webdnd_markers[markerData.id]) || markerData;
  const activeEffects = currentMarker.activeEffects || [];

  if (clearAllBtn) {
    clearAllBtn.style.display = activeEffects.length > 0 ? 'inline-block' : 'none';
    clearAllBtn.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      socket.emit('removeStatusEffect', {
        targetType: 'marker',
        targetId: currentMarker.id,
        effectId: 'all'
      });
      currentMarker.activeEffects = [];
      renderMarkerEditorActiveEffects(currentMarker);
    };
  }

  if (activeEffects.length === 0) {
    container.innerHTML = '<span style="font-size:11px; color:#7f8c8d; font-style:italic;">Aktif durum efekti yok.</span>';
    return;
  }

  activeEffects.forEach(eff => {
    const chip = document.createElement('span');
    chip.className = 'status-target-chip';
    const durText = eff.duration != null ? `${eff.duration}T` : '∞';
    const ruleDesc = typeof describeStatusRules === 'function' ? describeStatusRules(eff.effects) : '';
    chip.title = `${eff.icon || '✨'} ${eff.name || 'Efekt'} (${durText})${ruleDesc ? ': ' + ruleDesc : ''}`;
    chip.innerHTML = `
      <span>${eff.icon || '✨'}</span>
      <strong>${escapeHtml(eff.name || 'Efekt')}</strong>
      <span style="font-size:10px; opacity:0.8;">(${durText})</span>
      <span class="chip-del-btn" title="Efekti Kaldır">✕</span>
    `;

    const delBtn = chip.querySelector('.chip-del-btn');
    if (delBtn) {
      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        socket.emit('removeStatusEffect', {
          targetType: 'marker',
          targetId: currentMarker.id,
          effectId: eff.id
        });
        currentMarker.activeEffects = currentMarker.activeEffects.filter(item => item.id !== eff.id);
        renderMarkerEditorActiveEffects(currentMarker);
      });
    }

    container.appendChild(chip);
  });
}

// Marker Düzenleme Modalında Durum Efekti Ekleme Butonu
const btnMarkerAddEffect = document.getElementById('dm-marker-btn-add-effect');
if (btnMarkerAddEffect && !btnMarkerAddEffect._bound) {
  btnMarkerAddEffect._bound = true;
  btnMarkerAddEffect.addEventListener('click', () => {
    if (!editingMarkerId || !window.__webdnd_markers || !window.__webdnd_markers[editingMarkerId]) {
      alert(t('alert_token_not_found', {}, 'Edited token could not be found!'));
      return;
    }
    const select = document.getElementById('dm-marker-add-effect-select');
    const durInput = document.getElementById('dm-marker-add-effect-duration');
    const presetId = select?.value;
    if (!presetId) {
      alert(t('alert_select_status', {}, 'Please select a status effect to add!'));
      return;
    }
    const preset = currentStatusPresets.find(p => p.id === presetId);
    if (!preset) return;

    const effectToApply = JSON.parse(JSON.stringify(preset));
    effectToApply.id = 'eff_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
    const customDur = durInput && durInput.value.trim() !== '' ? parseInt(durInput.value) : null;
    if (customDur !== null && !isNaN(customDur)) {
      effectToApply.duration = Math.max(1, customDur);
    }

    socket.emit('applyStatusEffect', {
      targetType: 'marker',
      targetId: editingMarkerId,
      effect: effectToApply
    });

    // Anında yerel olarak da kanonik tekilleştirme ile ekle ve listeyi tazele
    const m = window.__webdnd_markers[editingMarkerId];
    if (!m.activeEffects) m.activeEffects = [];
    if (window.WebDndConditions?.upsertConditionInList) {
      m.activeEffects = window.WebDndConditions.upsertConditionInList(m.activeEffects, effectToApply).list;
    } else {
      const idx = m.activeEffects.findIndex(e => e.id === effectToApply.id || e.name === effectToApply.name);
      if (idx >= 0) m.activeEffects[idx] = effectToApply;
      else m.activeEffects.push(effectToApply);
    }
    renderMarkerEditorActiveEffects(m);

    if (select) select.value = '';
    if (durInput) durInput.value = '';
  });
}

const btnCancelMarkerEdit = document.getElementById('btn-cancel-marker-edit');
if (btnCancelMarkerEdit) {
  btnCancelMarkerEdit.addEventListener('click', () => {
    document.getElementById('dm-marker-editor-modal').classList.add('hidden');
    editingMarkerId = null;
    clearEditingTokenHighlight();
    renderMapTokensList();
  });
}

const btnCloseMarkerEditor = document.getElementById('btn-close-marker-editor');
if (btnCloseMarkerEditor) {
  btnCloseMarkerEditor.addEventListener('click', () => {
    document.getElementById('dm-marker-editor-modal').classList.add('hidden');
    editingMarkerId = null;
    clearEditingTokenHighlight();
    renderMapTokensList();
  });
}

const markerEditorModal = document.getElementById('dm-marker-editor-modal');
if (markerEditorModal && !markerEditorModal._backdropBound) {
  markerEditorModal._backdropBound = true;
  markerEditorModal.addEventListener('click', (e) => {
    if (e.target === markerEditorModal) {
      markerEditorModal.classList.add('hidden');
      editingMarkerId = null;
      clearEditingTokenHighlight();
      renderMapTokensList();
    }
  });
}

const btnSaveMarkerEdit = document.getElementById('btn-save-marker-edit');
if (btnSaveMarkerEdit) {
  btnSaveMarkerEdit.addEventListener('click', () => {
    if (!editingMarkerId) return;

    const nameEl = document.getElementById('dm-marker-edit-name');
    const imgEl = document.getElementById('dm-marker-edit-img');
    const colorEl = document.getElementById('dm-marker-edit-color');
    const hpEl = document.getElementById('dm-marker-edit-hp');
    const maxHpEl = document.getElementById('dm-marker-edit-max-hp');
    const sizeEl = document.getElementById('dm-marker-edit-size');
    const acEl = document.getElementById('dm-marker-edit-ac');
    const acBonusEl = document.getElementById('dm-marker-edit-ac-bonus');
    const visionEl = document.getElementById('dm-marker-edit-vision-range');

    const name = nameEl ? (nameEl.value.trim().substring(0, 40) || 'X') : 'X';
    const imgUrl = imgEl ? imgEl.value : '';
    const color = colorEl ? colorEl.value : '#f1c40f';
    const hp = hpEl && hpEl.value !== '' ? parseInt(hpEl.value) : null;
    const maxHp = maxHpEl && maxHpEl.value !== '' ? parseInt(maxHpEl.value) : null;
    const size = sizeEl && sizeEl.value !== '' ? parseInt(sizeEl.value) : 50;
    const ac = acEl && acEl.value !== '' ? parseInt(acEl.value) : 10;
    const ac_bonus = acBonusEl && acBonusEl.value !== '' ? parseInt(acBonusEl.value) : 0;
    const visionRange = Math.max(1, Math.min(60, parseInt(visionEl?.value, 10) || 6));
    const level = Math.max(1, Math.min(30, parseInt(document.getElementById('dm-marker-edit-level')?.value, 10) || 1));
    const challengeRating = (document.getElementById('dm-marker-edit-cr')?.value || '1').trim();
    const race = (document.getElementById('dm-marker-edit-race')?.value || 'Humanoid').trim();
    const className = (document.getElementById('dm-marker-edit-class')?.value || 'Creature').trim();
    const tempHp = Math.max(0, parseInt(document.getElementById('dm-marker-edit-temp-hp')?.value, 10) || 0);
    const speed = Math.max(0, parseInt(document.getElementById('dm-marker-edit-speed')?.value, 10) || 30);
    const initiativeBonus = parseInt(document.getElementById('dm-marker-edit-init-bonus')?.value, 10) || 0;
    const parseIntClamp = (id, def, min, max) => {
      const raw = document.getElementById(id)?.value;
      if (raw === undefined || raw === null || raw === '') return def;
      const n = parseInt(raw, 10);
      return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : def;
    };
    const max_actions = parseIntClamp('dm-marker-edit-max-actions', 1, 0, 10);
    const max_bonus_actions = parseIntClamp('dm-marker-edit-max-bonus-actions', 1, 0, 10);
    const max_reactions = parseIntClamp('dm-marker-edit-max-reactions', 1, 0, 10);
    const extra_attacks = parseIntClamp('dm-marker-edit-extra-attacks', 1, 1, 10);
    const prevMarkerObj = window.__webdnd_markers?.[editingMarkerId] || {};
    const common_action_overrides = { ...(prevMarkerObj.common_action_overrides || prevMarkerObj.commonActionOverrides || {}) };
    const editCunningCb = document.getElementById('dm-marker-edit-cunning-action');
    if (editCunningCb) {
      if (editCunningCb.checked) {
        common_action_overrides.dash = 'bonus_action';
        common_action_overrides.disengage = 'bonus_action';
        common_action_overrides.hide = 'bonus_action';
      } else {
        delete common_action_overrides.dash;
        delete common_action_overrides.disengage;
        delete common_action_overrides.hide;
      }
    }
    const spellcastingAbility = document.getElementById('dm-marker-edit-spell-ability')?.value || 'none';
    const dmNotes = (document.getElementById('dm-marker-edit-dm-notes')?.value || '').trim();
    const bg3H = window.__bg3UiHelpers;
    const savingThrowProficiencies = bg3H ? bg3H.readSaveProficiencies('dm-marker-edit') : [];
    const defGrid = bg3H ? bg3H.readBg3DefenseGrid('dm-marker-edit-defenses-grid') : { resistances: [], vulnerabilities: [], immunities: [] };

    const getNum = (id, def = 0) => { const el = document.getElementById(id); return el && el.value !== '' ? parseInt(el.value, 10) : def; };
    const chaVal = getNum('dm-marker-edit-chr', 10);
    const chaBonusVal = getNum('dm-marker-edit-chr-bonus', 0);
    const stats = {
      str: getNum('dm-marker-edit-str', 10),
      str_bonus: getNum('dm-marker-edit-str-bonus', 0),
      dex: getNum('dm-marker-edit-dex', 10),
      dex_bonus: getNum('dm-marker-edit-dex-bonus', 0),
      int: getNum('dm-marker-edit-int', 10),
      int_bonus: getNum('dm-marker-edit-int-bonus', 0),
      con: getNum('dm-marker-edit-con', 10),
      con_bonus: getNum('dm-marker-edit-con-bonus', 0),
      wis: getNum('dm-marker-edit-wis', 10),
      wis_bonus: getNum('dm-marker-edit-wis-bonus', 0),
      cha: chaVal,
      cha_bonus: chaBonusVal,
      chr: chaVal,
      chr_bonus: chaBonusVal,
    };

    const assignedCheckboxes = document.querySelectorAll('#dm-marker-assigned-attacks input[type="checkbox"]:checked');
    const assignedAttacks = Array.from(assignedCheckboxes).map(cb => cb.value);

    // Kenan Modu: Marker Karanlık Değerleri
    const editHasDarknessCb = document.getElementById('dm-marker-edit-has-darkness');
    const hasDarkness = Boolean(editHasDarknessCb && editHasDarknessCb.checked);
    const editDarknessEl = document.getElementById('dm-marker-edit-darkness');
    const editMaxDarknessEl = document.getElementById('dm-marker-edit-max-darkness');
    const darkness = editDarknessEl && editDarknessEl.value !== '' ? parseInt(editDarknessEl.value) : 0;
    const maxDarkness = editMaxDarknessEl && editMaxDarknessEl.value !== '' ? parseInt(editMaxDarknessEl.value) : 100;

    // Cansız Obje Ayarlarını Al
    const objectType = document.getElementById('dm-marker-edit-type')?.value || 'creature';
    let objectConfig = null;
    if (objectType !== 'creature') {
      const getObjNum = (id, def) => { const el = document.getElementById(id); return el && el.value !== '' ? parseInt(el.value) : def; };
      if (objectType === 'spawner') {
        objectConfig = {
          spawnPresetId: document.getElementById('dm-marker-edit-obj-spawner-preset')?.value || '',
          spawnCount: Math.max(1, Math.min(10, getObjNum('dm-marker-edit-obj-spawner-count', 1))),
          spawnRadius: Math.max(40, Math.min(500, getObjNum('dm-marker-edit-obj-spawner-radius', 85))),
          spawnTiming: document.getElementById('dm-marker-edit-obj-spawner-timing')?.value || 'turn',
          destroyOnBreak: Boolean(document.getElementById('dm-marker-edit-obj-spawner-destroy')?.checked),
          totalSpawnedSoFar: 0
        };
      } else if (objectType === 'terrain') {
        const existingM = window.__webdnd_markers ? window.__webdnd_markers[editingMarkerId] : null;
        const existingCfg = existingM?.objectConfig || {};
        const pts = (window.__webdnd_pendingTerrainPoints && window.__webdnd_pendingTerrainPoints.length >= 3)
          ? window.__webdnd_pendingTerrainPoints
          : (existingCfg.points || []);
        const durationVal = Math.max(0, Math.min(100, getObjNum('dm-marker-edit-obj-terrain-duration', 5)));
        objectConfig = {
          points: pts,
          duration: existingCfg.duration || durationVal,
          remainingDuration: durationVal,
          theme: document.getElementById('dm-marker-edit-obj-terrain-theme')?.value || existingCfg.theme || 'fire',
          damage: getObjNum('dm-marker-edit-obj-damage', 0),
          damageType: document.getElementById('dm-marker-edit-obj-damage-type')?.value || 'fire',
          targetFilter: document.getElementById('dm-marker-edit-obj-target-filter')?.value || 'all',
          triggerTiming: document.getElementById('dm-marker-edit-obj-timing')?.value || 'turn',
          statusEffects: Array.isArray(editObjSelectedEffects) ? [...editObjSelectedEffects] : []
        };
        window.__webdnd_pendingTerrainPoints = null;
      } else {
        objectConfig = {
          radius: getObjNum('dm-marker-edit-obj-radius', objectType === 'explosive' ? 120 : 150),
          damage: getObjNum('dm-marker-edit-obj-damage', 0),
          damageType: document.getElementById('dm-marker-edit-obj-damage-type')?.value || (objectType === 'explosive' ? 'fire' : 'necrotic'),
          targetFilter: document.getElementById('dm-marker-edit-obj-target-filter')?.value || 'all',
          destroyOnExplode: Boolean(document.getElementById('dm-marker-edit-obj-destroy')?.checked),
          triggerTiming: document.getElementById('dm-marker-edit-obj-timing')?.value || 'turn',
          statusEffects: Array.isArray(editObjSelectedEffects) ? [...editObjSelectedEffects] : []
        };
      }
    }

    socket.emit('editMarker', {
      id: editingMarkerId,
      name,
      imgUrl,
      color,
      hp,
      maxHp,
      tempHp,
      size,
      token_size: Math.max(1, Math.min(10, Math.round(size / 50) || 1)),
      visionRange,
      ac,
      ac_bonus,
      level,
      challengeRating,
      race,
      className,
      speed,
      initiativeBonus,
      max_actions,
      max_bonus_actions,
      max_reactions,
      extra_attacks,
      common_action_overrides,
      uses_death_saves: Boolean(document.getElementById('dm-marker-edit-uses-death-saves')?.checked),
      savingThrowProficiencies,
      resistances: defGrid.resistances,
      vulnerabilities: defGrid.vulnerabilities,
      immunities: defGrid.immunities,
      spellcastingAbility,
      dmNotes,
      stats,
      assignedAttacks,
      inventory: JSON.parse(JSON.stringify(dmMarkerEditEquipState.inventory || [])),
      equipment: JSON.parse(JSON.stringify(dmMarkerEditEquipState.equipment || {})),
      ac_override: window.__bg3UiHelpers?.normalizeAcOverride
        ? window.__bg3UiHelpers.normalizeAcOverride(dmMarkerEditEquipState.ac_override)
        : ((dmMarkerEditEquipState.ac_override != null && Number(dmMarkerEditEquipState.ac_override) > 0) ? Math.trunc(Number(dmMarkerEditEquipState.ac_override)) : null),
      hasDarkness,
      darkness,
      maxDarkness,
      objectType,
      objectConfig
    });

    document.getElementById('dm-marker-editor-modal').classList.add('hidden');
    editingMarkerId = null;
    clearEditingTokenHighlight();
    renderMapTokensList();
  });

  // Modal içindeki checkbox dinleyicisi
  const editHasDarknessCb = document.getElementById('dm-marker-edit-has-darkness');
  const editDarknessInputsWrap = document.getElementById('dm-marker-edit-darkness-inputs');
  if (editHasDarknessCb && editDarknessInputsWrap) {
    editHasDarknessCb.addEventListener('change', () => {
      editDarknessInputsWrap.classList.toggle('hidden', !editHasDarknessCb.checked);
    });
  }

  // Cansız Obje UI Dinleyicilerini Kur
  setupObjectTypeControls();
}

/**
 * Faz 4: Zıplama (Jump) sırasında tokeni ~250ms yumuşak parabol yayında taşır.
 */
window.__webdnd_animateTokenJumpArc = function animateTokenJumpArc(tokenEl, fromX, fromY, toX, toY, durationMs = 250) {
  if (!tokenEl) return;
  const startX = Number(fromX);
  const startY = Number(fromY);
  const endX = Number(toX);
  const endY = Number(toY);
  if (!Number.isFinite(startX) || !Number.isFinite(startY) || !Number.isFinite(endX) || !Number.isFinite(endY)) {
    return;
  }
  const dur = Math.max(120, Math.min(450, Number(durationMs) || 250));
  tokenEl.dataset.jumpAnimatingUntil = String(Date.now() + dur + 40);
  const peakHeight = Math.min(54, Math.max(18, Math.hypot(endX - startX, endY - startY) * 0.22));
  const t0 = performance.now();

  function step(now) {
    const u = Math.min(1, Math.max(0, (now - t0) / dur));
    const ease = 1 - Math.pow(1 - u, 2);
    const curX = startX + (endX - startX) * ease;
    const curY = startY + (endY - startY) * ease;
    const lift = Math.sin(u * Math.PI) * peakHeight;
    tokenEl.style.left = `${curX}px`;
    tokenEl.style.top = `${curY}px`;
    tokenEl.style.transform = lift > 0.5 ? `translateY(${-lift.toFixed(1)}px) scale(${(1 + 0.08 * Math.sin(u * Math.PI)).toFixed(3)})` : '';
    if (u < 1) {
      requestAnimationFrame(step);
    } else {
      tokenEl.style.left = `${endX}px`;
      tokenEl.style.top = `${endY}px`;
      tokenEl.style.transform = '';
      delete tokenEl.dataset.jumpAnimatingUntil;
    }
  }
  requestAnimationFrame(step);
};

