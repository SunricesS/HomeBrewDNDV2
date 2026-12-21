// ============================================================
// WebDND Client — Sag Tik Context Menu, Token Saldiri Yoneticisi & Toplu Atama
// ============================================================

// ============================================================
// UNIVERSAL TOKEN SAĞ TIK & HIZLI DURUM MENÜSÜ (UNIVERSAL CONTEXT MENU)
// ============================================================
let activeContextMenuTarget = null; // { id, type: 'player' | 'marker' }
const playerContextMenu = document.getElementById('player-token-context-menu');

const STANDARD_STATUS_EFFECTS = {
  burn: { id: 'preset_burn', key: 'burning', name: 'Burning', icon: '🔥', duration: 2, tickTiming: 'turn_start', effects: { burning: true, dotDice: '1d4', dotDamage: { min: 1, max: 4, type: 'fire' } } },
  bleed: { id: 'preset_bleed', key: 'bleeding', name: 'Kanama', icon: '🩸', duration: 2, tickTiming: 'turn_start', effects: { bleeding: true, dotDice: '1d4', dotDamage: { min: 1, max: 4, type: 'slashing' }, saveDisadvantage: ['con'] } },
  blind: { id: 'preset_blind', key: 'blinded', name: 'Blinded', icon: '🙈', duration: 2, effects: { blinded: true, disadvantageOnAttacks: true, grantAdvantageOnIncomingAttacks: true } },
  paralyzed: { id: 'preset_paralyzed', key: 'paralyzed', name: 'Paralyzed', icon: '⚡', duration: 2, effects: { paralyzed: true, noAction: true, noBonusAction: true, noReaction: true, noMovement: true, autoFailSaves: ['str', 'dex'], grantAdvantageOnIncomingAttacks: true, meleeAutoCrit: true, breaksConcentration: true } },
  shelter: { id: 'preset_shelter', name: 'Sanctuary', icon: '🛡️', duration: 2, effects: { shelter: true } },
  poison: { id: 'preset_poison', key: 'poisoned', name: 'Poisoned', icon: '🤢', duration: 2, effects: { poisoned: true, disadvantageOnAttacks: true } },
  stun: { id: 'preset_stun', key: 'stunned', name: 'Stunned', icon: '💫', duration: 1, effects: { stunned: true, noAction: true, noBonusAction: true, noReaction: true, noMovement: true, autoFailSaves: ['str', 'dex'], grantAdvantageOnIncomingAttacks: true, breaksConcentration: true } },
  sleep: { id: 'preset_sleep', key: 'incapacitated', name: 'Etkisiz / Uyku', icon: '💤', duration: 5, effects: { incapacitated: true, noAction: true, noBonusAction: true, noReaction: true, breaksConcentration: true } }
};

function openUniversalTokenContextMenu(clientX, clientY, targetId, targetType) {
  if (!playerContextMenu) return;

  activeContextMenuTarget = { id: targetId, type: targetType };

  let tokenData = null;
  if (targetType === 'player' && allPlayers[targetId]) {
    tokenData = allPlayers[targetId];
  } else if (targetType === 'marker' && window.__webdnd_markers && window.__webdnd_markers[targetId]) {
    tokenData = window.__webdnd_markers[targetId];
  }

  if (!tokenData) return;

  const name = tokenData.character?.name || tokenData.name || 'Token';
  const size = tokenData.size || tokenData.character?.token_size || 50;
  const ac = (tokenData.ac ?? tokenData.character?.ac ?? 10) + (tokenData.acBonus ?? tokenData.ac_bonus ?? tokenData.character?.ac_bonus ?? 0);
  const hp = tokenData.hp != null ? tokenData.hp : (tokenData.character?.hp_current != null ? tokenData.character.hp_current : tokenData.character?.hp_max);
  const maxHp = tokenData.maxHp != null ? tokenData.maxHp : tokenData.character?.hp_max;

  const titleEl = document.getElementById('token-context-player-name');
  const badgeEl = document.getElementById('token-context-size-badge');
  const acBadgeEl = document.getElementById('token-context-ac-badge');
  const avatarEl = document.getElementById('token-context-avatar');

  if (titleEl) titleEl.textContent = name;
  if (badgeEl) badgeEl.textContent = `${size}px`;
  if (acBadgeEl) acBadgeEl.textContent = `AC ${ac}`;
  if (avatarEl) {
    avatarEl.style.background = tokenData.color || '#f1c40f';
    if (tokenData.imgUrl) {
      avatarEl.innerHTML = `<img src="${escapeHtml(tokenData.imgUrl)}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:4px;">`;
    } else {
      avatarEl.textContent = (name[0] || 'T').toUpperCase();
    }
  }

  // HP Barı
  const hpRow = document.getElementById('token-context-hp-row');
  const hpText = document.getElementById('token-context-hp-text');
  const hpFill = document.getElementById('token-context-hp-fill');
  if (hpRow && hpText && hpFill) {
    if (hp != null && maxHp != null) {
      hpRow.style.display = 'block';
      hpText.textContent = `${hp} / ${maxHp}`;
      const pct = Math.max(0, Math.min(100, Math.round((hp / maxHp) * 100)));
      hpFill.style.width = `${pct}%`;
      hpFill.style.background = pct < 25 ? '#ef4444' : (pct < 50 ? '#f59e0b' : '#22c55e');
    } else {
      hpRow.style.display = 'none';
    }
  }

  // DM Hızlı Ölüm & Yaşam Kontrolleri
  const deathCtrls = document.getElementById('token-context-death-controls');
  if (deathCtrls) {
    if (role === 'dm') {
      deathCtrls.classList.remove('hidden');
      const ds = tokenData.deathSaves || tokenData.death_saves || tokenData.character?.death_saves || tokenData.character?.deathSaves || { status: (hp === 0 ? 'downed' : 'alive'), successes: 0, failures: 0 };
      const dsSt = ds.status || 'alive';
      const dsSummaryEl = document.getElementById('token-context-death-summary');
      const succValEl = document.getElementById('ctx-ds-succ-val');
      const failValEl = document.getElementById('ctx-ds-fail-val');
      const statusText = dsSt === 'dead' ? '💀 Dead' : (dsSt === 'stabilized' ? '🕊️ Stabilized (0 HP)' : (dsSt === 'downed' ? '🩸 Downed (0 HP)' : '💚 Alive'));
      if (dsSummaryEl) dsSummaryEl.textContent = `Status: ${statusText}`;
      if (succValEl) succValEl.textContent = String(ds.successes || 0);
      if (failValEl) failValEl.textContent = String(ds.failures || 0);
    } else {
      deathCtrls.classList.add('hidden');
    }
  }

  const activeEffects = getTokenEffectsForContextMenu(tokenData);

  // Token altındaki BG3 zemin yüzeyi kontrolü ("Altındaki Zemin: [Yüzey Adı]")
  const groundSurfBtn = document.getElementById('token-context-ground-surface-btn');
  if (groundSurfBtn) {
    let foundSurf = null;
    const S = window.WebDndSurfaces;
    if (S?.getSurfacesAtPoint && window.__webdnd_markers) {
      const tokCx = (Number(tokenData.x) || 0) + size / 2;
      const tokCy = (Number(tokenData.y) || 0) + size / 2;
      const tokAlt = Number(tokenData.altitude ?? tokenData.character?.altitude ?? 0) || 0;
      const hits = S.getSurfacesAtPoint(tokCx, tokCy, window.__webdnd_markers, { altitude: tokAlt, ignoreElevation: false });
      if (hits.length > 0) foundSurf = hits[hits.length - 1];
    }
    if (foundSurf) {
      groundSurfBtn.classList.remove('hidden');
      groundSurfBtn.dataset.surfaceId = String(foundSurf.id);
      groundSurfBtn.innerHTML = `<span>🔍</span> <span>Surface: ${foundSurf.icon || ''} ${foundSurf.name}</span>`;
    } else {
      groundSurfBtn.classList.add('hidden');
      delete groundSurfBtn.dataset.surfaceId;
    }
  }

  // DM Hızlı Uçuş & İrtifa Kontrolleri
  const flightCtrls = document.getElementById('token-context-flight-controls');
  if (flightCtrls) {
    if (role === 'dm') {
      flightCtrls.classList.remove('hidden');
      const curAlt = Number(tokenData.altitude ?? tokenData.character?.altitude ?? 0) || 0;
      const canFly = Boolean(
        tokenData.can_fly || tokenData.canFly || tokenData.character?.can_fly ||
        activeEffects.some(e => e && (e.key === 'flying' || e.effects?.flying))
      );
      const altValEl = document.getElementById('ctx-flight-alt-val');
      const toggleFlightBtn = document.getElementById('ctx-btn-toggle-flight');
      if (altValEl) altValEl.textContent = `${curAlt} ft`;
      if (toggleFlightBtn) {
        toggleFlightBtn.textContent = canFly ? '🪽 Flight: On' : '🪽 Flight: Off';
        toggleFlightBtn.classList.toggle('active', canFly);
      }
    } else {
      flightCtrls.classList.add('hidden');
    }
  }

  // Durum Efektleri ve Çipler
  refreshContextMenuStatusUI(activeEffects);

  // Silme Butonu (DM için göster)
  const delBtn = document.getElementById('token-context-delete-marker-btn');
  if (delBtn) {
    delBtn.style.display = (role === 'dm') ? 'flex' : 'none';
  }

  // Boyut butonları aktiflik durumu
  playerContextMenu.querySelectorAll('.token-context-size-btn-mini').forEach(btn => {
    btn.classList.toggle('active', parseInt(btn.dataset.size) === parseInt(size));
  });

  // Gerçek boyutu ölçüp ekran / harita sınırına tam yaslayarak konumlandır
  positionPlayerTokenContextMenu(clientX, clientY);
}

function getContextMenuViewportMetrics() {
  const mapRect = gameMapContainer
    ? gameMapContainer.getBoundingClientRect()
    : { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
  const availW = Math.max(0, Math.min(mapRect.width, window.innerWidth - mapRect.left));
  const availH = Math.max(0, Math.min(mapRect.height, window.innerHeight - mapRect.top));
  return { mapRect, availW, availH };
}

function positionPlayerTokenContextMenu(clientX, clientY) {
  if (!playerContextMenu) return;
  const pad = 10;

  // Gerçek genişlik ve yüksekliği ölçmek için önce görünür yap (aynı event turn içinde boyanmaz)
  playerContextMenu.classList.remove('hidden');
  const rect = playerContextMenu.getBoundingClientRect();
  const menuW = Math.ceil(rect.width || playerContextMenu.offsetWidth || 260);
  const menuH = Math.ceil(rect.height || playerContextMenu.offsetHeight || 360);

  const { mapRect, availW, availH } = getContextMenuViewportMetrics();
  let posX = clientX - mapRect.left;
  let posY = clientY - mapRect.top;

  if (posX + menuW > availW - pad) posX = availW - menuW - pad;
  if (posY + menuH > availH - pad) posY = availH - menuH - pad;
  posX = Math.max(pad, posX);
  posY = Math.max(pad, posY);

  playerContextMenu.style.left = `${Math.round(posX)}px`;
  playerContextMenu.style.top = `${Math.round(posY)}px`;
}

function clampOpenPlayerTokenContextMenu() {
  if (!playerContextMenu || playerContextMenu.classList.contains('hidden')) return;
  const pad = 10;
  const rect = playerContextMenu.getBoundingClientRect();
  const menuW = Math.ceil(rect.width || playerContextMenu.offsetWidth || 260);
  const menuH = Math.ceil(rect.height || playerContextMenu.offsetHeight || 360);

  const { availW, availH } = getContextMenuViewportMetrics();
  let posX = Number.parseFloat(playerContextMenu.style.left);
  let posY = Number.parseFloat(playerContextMenu.style.top);
  if (!Number.isFinite(posX)) posX = pad;
  if (!Number.isFinite(posY)) posY = pad;

  if (posX + menuW > availW - pad) posX = availW - menuW - pad;
  if (posY + menuH > availH - pad) posY = availH - menuH - pad;
  posX = Math.max(pad, posX);
  posY = Math.max(pad, posY);

  playerContextMenu.style.left = `${Math.round(posX)}px`;
  playerContextMenu.style.top = `${Math.round(posY)}px`;
}

function getTokenEffectsForContextMenu(tokenData) {
  if (!tokenData) return [];
  if (Array.isArray(tokenData.activeEffects)) return tokenData.activeEffects;
  if (Array.isArray(tokenData.character?.activeEffects)) return tokenData.character.activeEffects;
  if (Array.isArray(tokenData.statusEffects)) return tokenData.statusEffects;
  if (Array.isArray(tokenData.character?.status_effects)) return tokenData.character.status_effects;
  return [];
}

function resolveContextTargetSelectValue(target) {
  if (!target) return '';
  if (target.type === 'marker') return `marker:${target.id}`;
  const playerObj = allPlayers[target.id];
  const charId = playerObj?.character?.id || target.id;
  return `character:${charId}`;
}

function refreshContextMenuStatusUI(activeEffects = []) {
  if (!playerContextMenu) return;

  const effectKeys = new Set(activeEffects.map(e => (e.id || '').toLowerCase()));
  const effectNames = new Set(activeEffects.map(e => (e.name || '').toLowerCase()));

  // Butonların aktiflik durumunu güncelle
  playerContextMenu.querySelectorAll('.ctx-status-btn').forEach(btn => {
    const key = btn.dataset.statusKey;
    const effPreset = STANDARD_STATUS_EFFECTS[key];
    const isAct = effPreset && (effectKeys.has(effPreset.id.toLowerCase()) || effectNames.has(effPreset.name.toLowerCase()));
    btn.classList.toggle('active', Boolean(isAct));
  });

  // Aktif durum çipleri (Zengin tooltip + DM +1/-1/∞/Kaldır)
  const chipsContainer = document.getElementById('token-context-active-effects');
  if (chipsContainer) {
    chipsContainer.innerHTML = '';
    if (activeEffects.length > 0) {
      activeEffects.forEach(eff => {
        const chip = document.createElement('span');
        const durTxt = eff.duration != null ? `${eff.duration}T` : '∞';
        const richTip = window.WebDndConditions?.formatConditionRichTooltip
          ? window.WebDndConditions.formatConditionRichTooltip(eff)
          : `${eff.name || 'Effect'} (${durTxt})`;
        chip.title = richTip;
        chip.style.cssText = 'display:inline-flex; align-items:center; gap:3px; font-size:9px; background:rgba(217,119,6,0.3); border:1px solid #f59e0b; color:#fef08a; padding:1px 5px; border-radius:4px;';
        chip.innerHTML = `<span>${eff.icon || '✨'} ${escapeHtml(eff.label || eff.name)} (${durTxt})</span>`
          + (role === 'dm'
            ? `<button type="button" data-ctx-dur="-1" style="background:none;border:none;color:#fca5a5;cursor:pointer;font-size:9px;padding:0 1px;" title="-1 Round">-</button>`
              + `<button type="button" data-ctx-dur="1" style="background:none;border:none;color:#86efac;cursor:pointer;font-size:9px;padding:0 1px;" title="+1 Round">+</button>`
              + `<button type="button" data-ctx-del="1" style="background:none;border:none;color:#fff;cursor:pointer;font-size:9px;font-weight:bold;padding:0 1px;" title="Remove">✕</button>`
            : '');

        const refreshCtx = () => setTimeout(() => {
          if (!activeContextMenuTarget) return;
          const updated = activeContextMenuTarget.type === 'player' ? allPlayers[activeContextMenuTarget.id] : window.__webdnd_markers[activeContextMenuTarget.id];
          refreshContextMenuStatusUI(getTokenEffectsForContextMenu(updated));
        }, 180);

        chip.querySelectorAll('[data-ctx-dur]').forEach(btn => {
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (!activeContextMenuTarget) return;
            const tType = activeContextMenuTarget.type === 'player' ? 'character' : 'marker';
            const tgtObj = activeContextMenuTarget.type === 'player' ? allPlayers[activeContextMenuTarget.id] : null;
            const tId = activeContextMenuTarget.type === 'player' ? (tgtObj?.character?.id || activeContextMenuTarget.id) : activeContextMenuTarget.id;
            socket.emit('dmManageCondition', { mode: 'adjust_duration', targetType: tType, targetId: tId, effectId: eff.id, delta: parseInt(btn.dataset.ctxDur, 10) });
            refreshCtx();
          });
        });

        chip.querySelector('[data-ctx-del]')?.addEventListener('click', (e) => {
          e.stopPropagation();
          if (activeContextMenuTarget) {
            socket.emit('removeStatusEffect', {
              targetType: activeContextMenuTarget.type,
              targetId: activeContextMenuTarget.id,
              effectId: eff.id
            });
            refreshCtx();
          }
        });
        chipsContainer.appendChild(chip);
      });
    }
  }
  clampOpenPlayerTokenContextMenu();
}

function closePlayerTokenContextMenu() {
  if (playerContextMenu) {
    playerContextMenu.classList.add('hidden');
  }
  activeContextMenuTarget = null;
}

if (playerContextMenu) {
  // 1-Click Hızlı Durum Efektleri Tıklama Dinleyicisi
  playerContextMenu.querySelectorAll('.ctx-status-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!activeContextMenuTarget) return;

      const key = btn.dataset.statusKey;
      const effPreset = STANDARD_STATUS_EFFECTS[key];
      if (!effPreset) return;

      const target = activeContextMenuTarget.type === 'player'
        ? allPlayers[activeContextMenuTarget.id]
        : (window.__webdnd_markers && window.__webdnd_markers[activeContextMenuTarget.id]);

      const activeEffects = getTokenEffectsForContextMenu(target);
      const existing = activeEffects.find(eff => 
        (eff.id && eff.id.toLowerCase() === effPreset.id.toLowerCase()) || 
        (eff.name && eff.name.toLowerCase() === effPreset.name.toLowerCase())
      );

      if (existing) {
        // Zaten var -> Kaldır
        socket.emit('removeStatusEffect', {
          targetType: activeContextMenuTarget.type,
          targetId: activeContextMenuTarget.id,
          effectId: existing.id
        });
      } else {
        // Yok -> Uygula
        socket.emit('applyStatusEffect', {
          targetType: activeContextMenuTarget.type,
          targetId: activeContextMenuTarget.id,
          effect: effPreset
        });
      }

      btn.classList.toggle('active');
      setTimeout(() => {
        const updated = activeContextMenuTarget.type === 'player' ? allPlayers[activeContextMenuTarget.id] : window.__webdnd_markers[activeContextMenuTarget.id];
        refreshContextMenuStatusUI(getTokenEffectsForContextMenu(updated));
      }, 250);
    });
  });

  // DM Hızlı Boyut Butonları & Uçuş/İrtifa Butonları
  const toggleFlightBtn = document.getElementById('ctx-btn-toggle-flight');
  if (toggleFlightBtn) {
    toggleFlightBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!activeContextMenuTarget || role !== 'dm') return;
      const tType = activeContextMenuTarget.type === 'player' ? 'character' : 'marker';
      const pObj = activeContextMenuTarget.type === 'player' ? allPlayers[activeContextMenuTarget.id] : null;
      const tId = activeContextMenuTarget.type === 'player' ? (pObj?.character?.id || activeContextMenuTarget.id) : activeContextMenuTarget.id;
      socket.emit('dmToggleFlight', { targetType: tType, targetId: tId });
      closePlayerTokenContextMenu();
    });
  }

  playerContextMenu.querySelectorAll('[data-ctx-alt-delta], [data-ctx-alt-zero]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!activeContextMenuTarget || role !== 'dm') return;
      const tType = activeContextMenuTarget.type === 'player' ? 'character' : 'marker';
      const pObj = activeContextMenuTarget.type === 'player' ? allPlayers[activeContextMenuTarget.id] : null;
      const tId = activeContextMenuTarget.type === 'player' ? (pObj?.character?.id || activeContextMenuTarget.id) : activeContextMenuTarget.id;
      const isZero = Boolean(btn.dataset.ctxAltZero);
      socket.emit('setTokenAltitude', {
        targetType: tType,
        targetId: tId,
        ...(isZero ? { altitude: 0 } : { delta: parseInt(btn.dataset.ctxAltDelta, 10) || 0 }),
        dmOverride: true
      });
      closePlayerTokenContextMenu();
    });
  });

  // Hızlı Boyut Butonları
  playerContextMenu.querySelectorAll('.token-context-size-btn-mini').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!activeContextMenuTarget) return;
      const targetSize = parseInt(btn.dataset.size);
      if (activeContextMenuTarget.type === 'player') {
        setPlayerTokenSize(activeContextMenuTarget.id, targetSize);
      } else if (activeContextMenuTarget.type === 'marker') {
        socket.emit('editMarker', { id: activeContextMenuTarget.id, size: targetSize });
      }
      closePlayerTokenContextMenu();
    });
  });

  // Aksiyon & Büyü Ekle / Yönet Butonu (Büyük Pencerede Aç)
  const managePresetsBtn = document.getElementById('token-context-manage-presets-btn');
  if (managePresetsBtn) {
    managePresetsBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!activeContextMenuTarget) return;
      const target = { ...activeContextMenuTarget };
      closePlayerTokenContextMenu();
      openTokenPresetManagerModal(target.id, target.type);
    });
  }

  // Karakteri / Marker'ı Düzenle Butonu
  const openEditorBtn = document.getElementById('token-context-open-editor-btn');
  if (openEditorBtn) {
    openEditorBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!activeContextMenuTarget) return;
      const target = { ...activeContextMenuTarget };
      closePlayerTokenContextMenu();
      if (target.type === 'player') {
        showDmEditor(target.id);
      } else {
        openMarkerEditor(target.id);
      }
    });
  }

  // Saldırı Panelinde Hedefle Butonu
  const selectTargetBtn = document.getElementById('token-context-select-target-btn');
  if (selectTargetBtn) {
    selectTargetBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!activeContextMenuTarget) return;
      const target = { ...activeContextMenuTarget };
      const targetKey = resolveContextTargetSelectValue(target);
      closePlayerTokenContextMenu();

      const combatTabBtn = document.querySelector('.panel-tab-btn[data-tab-target="combat"]');
      if (combatTabBtn) combatTabBtn.click();

      const targetSelect = document.getElementById('atk-target-select');
      if (targetSelect && targetKey) {
        targetSelect.value = targetKey;
        targetSelect.dispatchEvent(new Event('change'));
      }
      const atkPanel = document.getElementById('attack-panel-container');
      if (atkPanel) {
        atkPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  }

  // Altındaki Zemin Yüzeyi İnceleme Butonu
  const groundSurfBtn = document.getElementById('token-context-ground-surface-btn');
  if (groundSurfBtn) {
    groundSurfBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const surfId = groundSurfBtn.dataset.surfaceId;
      const rect = playerContextMenu?.getBoundingClientRect?.() || { left: e.clientX, top: e.clientY };
      closePlayerTokenContextMenu();
      if (surfId && typeof window.__webdnd_openSurfaceInspector === 'function') {
        window.__webdnd_openSurfaceInspector(surfId, rect.left + 12, rect.top + 12);
      }
    });
  }

  // Tüm Durumlar Modalı Butonu
  const allStatusBtn = document.getElementById('token-context-all-status-btn');
  if (allStatusBtn) {
    allStatusBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const target = activeContextMenuTarget ? { ...activeContextMenuTarget } : null;
      const targetKey = resolveContextTargetSelectValue(target);
      closePlayerTokenContextMenu();
      openStatusToolboxModal();
      if (targetKey) {
        const select = document.getElementById('status-target-select');
        if (select) {
          select.value = targetKey;
          select.dispatchEvent(new Event('change'));
        }
      }
    });
  }

  // Tokeni Kaldır / Sil Butonu (DM yetkisi ile hem marker hem oyuncu tokenlarını kaldırır)
  const deleteMarkerBtn = document.getElementById('token-context-delete-marker-btn');
  if (deleteMarkerBtn) {
    deleteMarkerBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!activeContextMenuTarget) return;
      const target = { ...activeContextMenuTarget };
      closePlayerTokenContextMenu();

      if (target.type === 'marker') {
        socket.emit('deleteMarker', target.id);
        if (tokens[target.id]) {
          tokens[target.id].remove();
          delete tokens[target.id];
        }
        if (window.__webdnd_markers) {
          delete window.__webdnd_markers[target.id];
        }
        if (typeof removeObjectMapRings === 'function') {
          removeObjectMapRings(target.id);
        }
        if (typeof window.__webdnd_removeTarget === 'function') {
          window.__webdnd_removeTarget('marker', target.id);
        }
      } else if (target.type === 'player' && role === 'dm') {
        socket.emit('removePlayerToken', target.id);
        if (tokens[target.id]) {
          tokens[target.id].remove();
          delete tokens[target.id];
        }
        delete allPlayers[target.id];
        if (typeof window.__webdnd_removeTarget === 'function') {
          window.__webdnd_removeTarget('character', target.id);
        }
      }

      if (editingMarkerId === target.id || editingPlayerId === target.id) {
        clearEditingTokenHighlight();
        const markerModal = document.getElementById('dm-marker-editor-modal');
        const playerEditor = document.getElementById('dm-player-editor');
        if (markerModal) markerModal.classList.add('hidden');
        if (playerEditor) playerEditor.classList.add('hidden');
        editingMarkerId = null;
        editingPlayerId = null;
      }
      if (typeof renderMapTokensList === 'function') renderMapTokensList();
    });
  }

  playerContextMenu.querySelectorAll('[data-ctx-death-act]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!activeContextMenuTarget || role !== 'dm') return;
      const tType = activeContextMenuTarget.type === 'player' ? 'character' : 'marker';
      const pObj = activeContextMenuTarget.type === 'player' ? allPlayers[activeContextMenuTarget.id] : null;
      const tId = activeContextMenuTarget.type === 'player' ? (pObj?.character?.id || activeContextMenuTarget.id) : activeContextMenuTarget.id;
      socket.emit('dmManageDeathState', { mode: btn.dataset.ctxDeathAct, targetType: tType, targetId: tId });
      closePlayerTokenContextMenu();
    });
  });

  playerContextMenu.querySelectorAll('[data-ctx-death-adj]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!activeContextMenuTarget || role !== 'dm') return;
      const [kind, rawD] = String(btn.dataset.ctxDeathAdj || '').split(':');
      const delta = parseInt(rawD, 10) || 0;
      if (!delta) return;
      const tType = activeContextMenuTarget.type === 'player' ? 'character' : 'marker';
      const tokenObj = activeContextMenuTarget.type === 'player' ? allPlayers[activeContextMenuTarget.id] : (window.__webdnd_markers?.[activeContextMenuTarget.id] || null);
      const tId = activeContextMenuTarget.type === 'player' ? (tokenObj?.character?.id || activeContextMenuTarget.id) : activeContextMenuTarget.id;
      const ds = tokenObj?.deathSaves || tokenObj?.death_saves || tokenObj?.character?.death_saves || tokenObj?.character?.deathSaves || { status: 'downed', successes: 0, failures: 0 };
      const nextSucc = Math.max(0, Math.min(3, (Number(ds.successes) || 0) + (kind === 'succ' ? delta : 0)));
      const nextFail = Math.max(0, Math.min(3, (Number(ds.failures) || 0) + (kind === 'fail' ? delta : 0)));
      socket.emit('dmManageDeathState', { mode: kind === 'succ' ? 'adjust_success' : 'adjust_failure', targetType: tType, targetId: tId, delta });
      const succValEl = document.getElementById('ctx-ds-succ-val');
      const failValEl = document.getElementById('ctx-ds-fail-val');
      if (succValEl) succValEl.textContent = String(nextSucc);
      if (failValEl) failValEl.textContent = String(nextFail);
    });
  });

  playerContextMenu.addEventListener('mousedown', (e) => e.stopPropagation());
  playerContextMenu.addEventListener('click', (e) => e.stopPropagation());
}

// Dışarı tıklandığında menüyü kapat
document.addEventListener('mousedown', (e) => {
  if (playerContextMenu && !playerContextMenu.classList.contains('hidden')) {
    if (!e.target.closest('#player-token-context-menu')) {
      closePlayerTokenContextMenu();
    }
  }
});

// ============================================================
// TOKEN AKSİYON & BÜYÜ YÖNETİCİSİ (GENİŞ SEÇİM MODALI)
// ============================================================

let tpmCurrentTokenId = null;
let tpmCurrentTokenType = null; // 'marker' or 'player'
let tpmSelectedAttackIds = new Set();
let tpmCurrentCategory = 'all';
let tpmSearchTerm = '';

function openTokenPresetManagerModal(tokenId, tokenType) {
  const modal = document.getElementById('token-preset-manager-modal');
  if (!modal) return;

  tpmCurrentTokenId = tokenId;
  tpmCurrentTokenType = tokenType;
  tpmSelectedAttackIds.clear();
  tpmCurrentCategory = 'all';
  tpmSearchTerm = '';

  let tokenData = null;
  if (tokenType === 'player' && allPlayers[tokenId]) {
    tokenData = allPlayers[tokenId];
  } else if (tokenType === 'marker' && window.__webdnd_markers && window.__webdnd_markers[tokenId]) {
    tokenData = window.__webdnd_markers[tokenId];
  }

  if (!tokenData) return;

  const name = tokenData.character?.name || tokenData.name || 'Token';
  const assigned = tokenData.assignedAttacks || (tokenData.character && tokenData.character.assignedAttacks) || [];
  assigned.forEach(id => tpmSelectedAttackIds.add(id));

  // Modal başlık & avatar
  const titleEl = document.getElementById('tpm-token-title');
  const typeBadgeEl = document.getElementById('tpm-token-type-badge');
  const avatarEl = document.getElementById('tpm-token-avatar');
  const searchInput = document.getElementById('tpm-search-input');

  if (titleEl) titleEl.textContent = `${name} — Actions & Spells`;
  if (typeBadgeEl) {
    if (tokenType === 'player') {
      typeBadgeEl.textContent = 'Player Character';
      typeBadgeEl.style.background = 'rgba(56,189,248,0.2)';
      typeBadgeEl.style.color = '#7dd3fc';
      typeBadgeEl.style.borderColor = 'rgba(56,189,248,0.4)';
    } else {
      typeBadgeEl.textContent = 'Creature / NPC';
      typeBadgeEl.style.background = 'rgba(168,85,247,0.2)';
      typeBadgeEl.style.color = '#d8b4fe';
      typeBadgeEl.style.borderColor = 'rgba(168,85,247,0.4)';
    }
  }

  if (avatarEl) {
    avatarEl.style.background = tokenData.color || '#f1c40f';
    if (tokenData.imgUrl) {
      avatarEl.innerHTML = `<img src="${escapeHtml(tokenData.imgUrl)}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:50%;">`;
    } else {
      avatarEl.textContent = (name[0] || 'T').toUpperCase();
    }
  }

  if (searchInput) searchInput.value = '';

  // Kategori butonlarını sıfırla
  const catContainer = document.getElementById('tpm-category-pills');
  if (catContainer) {
    catContainer.querySelectorAll('.preset-cat-btn').forEach(b => {
      b.classList.toggle('active', (b.dataset.cat || 'all') === 'all');
    });
  }

  // Olay dinleyicilerini bir defa bağla
  if (!modal._bound) {
    modal._bound = true;

    document.getElementById('btn-close-tpm-modal')?.addEventListener('click', closeTokenPresetManagerModal);
    document.getElementById('btn-cancel-tpm')?.addEventListener('click', closeTokenPresetManagerModal);
    document.getElementById('btn-save-tpm')?.addEventListener('click', saveTokenPresetManagerChanges);

    // Dışarıya (overlay arka planına) tıklayınca kapatma
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeTokenPresetManagerModal();
    });

    // ESC tuşu ile kapatma
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !modal.classList.contains('hidden')) {
        closeTokenPresetManagerModal();
      }
    });

    document.getElementById('tpm-search-input')?.addEventListener('input', (e) => {
      tpmSearchTerm = e.target.value.toLowerCase().trim();
      renderTokenPresetManagerGrid();
    });

    document.getElementById('tpm-btn-select-all')?.addEventListener('click', () => {
      const allPresets = typeof window.__webdnd_getAttackPresets === 'function' ? window.__webdnd_getAttackPresets() : [];
      const query = (tpmSearchTerm || '').toLowerCase().trim();
      allPresets.forEach(p => {
        if (!filterAttackPresetByCategory(p, tpmCurrentCategory)) return;
        if (query && !((p.name || '').toLowerCase().includes(query) || (p.stat || '').toLowerCase().includes(query))) return;
        tpmSelectedAttackIds.add(p.id);
      });
      renderTokenPresetManagerGrid();
      updateTokenPresetManagerSummary();
    });

    document.getElementById('tpm-btn-clear-all')?.addEventListener('click', () => {
      const allPresets = typeof window.__webdnd_getAttackPresets === 'function' ? window.__webdnd_getAttackPresets() : [];
      const query = (tpmSearchTerm || '').toLowerCase().trim();
      allPresets.forEach(p => {
        if (!filterAttackPresetByCategory(p, tpmCurrentCategory)) return;
        if (query && !((p.name || '').toLowerCase().includes(query) || (p.stat || '').toLowerCase().includes(query))) return;
        tpmSelectedAttackIds.delete(p.id);
      });
      renderTokenPresetManagerGrid();
      updateTokenPresetManagerSummary();
    });

    catContainer?.querySelectorAll('.preset-cat-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        catContainer.querySelectorAll('.preset-cat-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        tpmCurrentCategory = btn.dataset.cat || 'all';
        renderTokenPresetManagerGrid();
      });
    });
  }

  renderTokenPresetManagerGrid();
  updateTokenPresetManagerSummary();

  modal.classList.remove('hidden');
}

function closeTokenPresetManagerModal() {
  const modal = document.getElementById('token-preset-manager-modal');
  if (modal) modal.classList.add('hidden');
  tpmCurrentTokenId = null;
  tpmCurrentTokenType = null;
}

function updateTokenPresetManagerSummary() {
  const countBadge = document.getElementById('tpm-selected-count-badge');
  const bottomSummary = document.getElementById('tpm-bottom-summary');
  const allPresets = typeof window.__webdnd_getAttackPresets === 'function' ? window.__webdnd_getAttackPresets() : [];

  const count = tpmSelectedAttackIds.size;
  if (countBadge) countBadge.textContent = `(${count} / ${allPresets.length} Selected)`;
  if (bottomSummary) bottomSummary.textContent = `${count} action(s)/spell(s) selected`;
}

function renderTokenPresetManagerGrid() {
  const container = document.getElementById('tpm-presets-grid');
  if (!container) return;

  const allPresets = typeof window.__webdnd_getAttackPresets === 'function' ? window.__webdnd_getAttackPresets() : [];
  const query = (tpmSearchTerm || '').toLowerCase().trim();

  const filtered = allPresets.filter(p => {
    if (!filterAttackPresetByCategory(p, tpmCurrentCategory)) return false;
    if (!query) return true;
    return (p.name || '').toLowerCase().includes(query) ||
           (p.stat || '').toLowerCase().includes(query) ||
           (p.description || '').toLowerCase().includes(query);
  });

  if (filtered.length === 0) {
    container.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 36px 12px; color: #64748b; font-size: 13px;">
        ${query ? `No actions/spells match "${escapeHtml(query)}".` : 'No actions/spells in this category.'}
      </div>
    `;
    return;
  }

  container.innerHTML = '';
  filtered.forEach(p => {
    const isSelected = tpmSelectedAttackIds.has(p.id);
    const card = document.createElement('div');
    card.className = `tpm-preset-card ${isSelected ? 'is-selected' : ''}`;

    const stat = (p.stat || 'STR').toUpperCase();
    const isSpell = p.attackType === 'spell' || p.consumesSpellSlot;
    const lvl = p.baseSpellLevel != null ? Number(p.baseSpellLevel) : (p.spellLevel != null ? Number(p.spellLevel) : 0);
    const lvlBadge = p.consumesSpellSlot
      ? `<span class="batch-pill-lvl">Lvl ${lvl || 1}</span>`
      : (isSpell ? `<span class="batch-pill-cantrip">Cantrip</span>` : `<span class="batch-pill-lvl" style="background:rgba(234,179,8,0.15); color:#fde047; border-color:rgba(234,179,8,0.3);">Silah</span>`);

    const diceFormula = formatPresetShortDiceClient(p);
    const iconEmoji = getPresetIconEmojiClient(p);

    let natureBadge = '';
    if (p.actionNature === 'hazard' || Boolean(p.spawnTerrainConfig)) natureBadge = '<span style="color:#f59e0b; font-size:10px; font-weight:600;">🌊 Alan (Hazard)</span>';
    else if (p.actionNature === 'summon' || Boolean(p.spawnTokenConfig)) natureBadge = '<span style="color:#ec4899; font-size:10px; font-weight:600;">🐉 Summon</span>';
    else if (p.actionNature === 'heal') natureBadge = '<span style="color:#10b981; font-size:10px; font-weight:600;">💚 Heal</span>';

    const rangeInfo = p.deliveryType === 'melee' ? '⚔️ Melee' : (p.range ? `🎯 ${p.range}m` : '');
    const aoeInfo = p.isAoe ? `💥 Alan: ${p.aoeRadius || 1}m` : '';
    const saveInfo = p.saveStat ? `🎲 DC ${p.saveStat}` : '';
    const descText = p.description ? escapeHtml(p.description) : 'Standart aksiyon etkisi.';

    card.innerHTML = `
      <input type="checkbox" value="${escapeHtml(p.id)}" ${isSelected ? 'checked' : ''} style="margin-top:4px; cursor:pointer;">
      <div class="tpm-preset-card-icon">${iconEmoji}</div>
      <div class="tpm-preset-card-body">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:6px;">
          <span class="tpm-preset-card-title">${escapeHtml(p.name)}</span>
          <div style="display:flex; gap:4px; align-items:center; flex-shrink:0;">
            ${lvlBadge}
            <span class="batch-pill-stat ${stat.toLowerCase()}">${stat}</span>
          </div>
        </div>
        <div style="display:flex; align-items:center; gap:8px; font-size:11px; color:#cbd5e1; margin-top:1px;">
          <span style="color:#ffd700; font-weight:700;">${diceFormula ? `🎲 ${diceFormula}` : 'Direct Effect'}</span>
          ${natureBadge}
          ${rangeInfo ? `<span style="color:#94a3b8;">${rangeInfo}</span>` : ''}
          ${aoeInfo ? `<span style="color:#f87171;">${aoeInfo}</span>` : ''}
          ${saveInfo ? `<span style="color:#38bdf8;">${saveInfo}</span>` : ''}
        </div>
        <div class="tpm-preset-card-desc" title="${descText}">${descText}</div>
      </div>
    `;

    const cb = card.querySelector('input[type="checkbox"]');
    card.addEventListener('click', (e) => {
      if (e.target !== cb) {
        cb.checked = !cb.checked;
      }
      if (cb.checked) {
        tpmSelectedAttackIds.add(p.id);
        card.classList.add('is-selected');
      } else {
        tpmSelectedAttackIds.delete(p.id);
        card.classList.remove('is-selected');
      }
      updateTokenPresetManagerSummary();
    });

    cb.addEventListener('change', (e) => {
      e.stopPropagation();
      if (cb.checked) {
        tpmSelectedAttackIds.add(p.id);
        card.classList.add('is-selected');
      } else {
        tpmSelectedAttackIds.delete(p.id);
        card.classList.remove('is-selected');
      }
      updateTokenPresetManagerSummary();
    });

    container.appendChild(card);
  });
}

async function saveTokenPresetManagerChanges() {
  if (!tpmCurrentTokenId || !tpmCurrentTokenType) return;

  const newAssignedList = Array.from(tpmSelectedAttackIds);

  if (tpmCurrentTokenType === 'marker') {
    if (typeof socket !== 'undefined') {
      socket.emit('editMarker', {
        id: tpmCurrentTokenId,
        assignedAttacks: newAssignedList
      });
    }
    if (window.__webdnd_markers && window.__webdnd_markers[tpmCurrentTokenId]) {
      window.__webdnd_markers[tpmCurrentTokenId].assignedAttacks = newAssignedList;
      if (typeof renderMarkerAssignedAttacks === 'function') {
        renderMarkerAssignedAttacks(window.__webdnd_markers[tpmCurrentTokenId]);
      }
    }
  } else if (tpmCurrentTokenType === 'player') {
    const playerObj = allPlayers[tpmCurrentTokenId];
    const charId = playerObj?.character?.id || tpmCurrentTokenId;

    try {
      await fetch(`/api/characters/${charId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assignedAttacks: newAssignedList })
      });
    } catch (err) {
      console.error('Karakter aksiyonlarını kaydetme hatası:', err);
    }

    if (typeof socket !== 'undefined') {
      socket.emit('dmUpdateCharacter', {
        id: charId,
        assignedAttacks: newAssignedList
      });
    }

    if (playerObj) {
      playerObj.assignedAttacks = newAssignedList;
      if (playerObj.character) playerObj.character.assignedAttacks = newAssignedList;
      if (typeof renderPlayerAssignedAttacks === 'function') {
        renderPlayerAssignedAttacks(playerObj);
      }
    }
  }

  // Combat tracker alt hotbar'ını güncelle (eğer aktif tur bu tokendaysa)
  if (typeof window.__webdnd_combatActive !== 'undefined' && window.__webdnd_combatActive) {
    if (typeof renderCombatBar === 'function') renderCombatBar();
  }

  // Toast bildirimi göster
  if (typeof addLogHtml === 'function') {
    addLogHtml(`<span style="color:#4ade80; font-weight:700;">✅ Updated token actions (${newAssignedList.length} assigned).</span>`);
  }

  closeTokenPresetManagerModal();
}

// Marker ve Player Editörlerindeki "Büyük Pencerede Seç" butonlarını bağla
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('btn-open-marker-tpm')?.addEventListener('click', () => {
    if (editingMarkerId) openTokenPresetManagerModal(editingMarkerId, 'marker');
  });

  document.getElementById('btn-open-player-tpm')?.addEventListener('click', () => {
    if (editingPlayerId) openTokenPresetManagerModal(editingPlayerId, 'player');
  });
});


// ============================================================
// DM TOPLU SALDIRI ATAMA (BATCH ASSIGN ATTACKS) SİSTEMİ
// ============================================================

let batchSelectedTokenIds = new Set();
let batchSelectedAttackIds = new Set();

function openBatchAssignModal() {
  const modal = document.getElementById('dm-batch-attacks-modal');
  if (!modal) return;

  batchSelectedTokenIds.clear();
  batchSelectedAttackIds.clear();

  // Haritadaki mevcut tüm markerları varsayılan olarak seçili yapalım
  const markersObj = window.__webdnd_markers || {};
  Object.keys(markersObj).forEach(id => batchSelectedTokenIds.add(id));

  const searchTokens = document.getElementById('batch-tokens-search');
  if (searchTokens) searchTokens.value = '';
  const searchAttacks = document.getElementById('batch-attacks-search');
  if (searchAttacks) searchAttacks.value = '';

  renderBatchAssignTokens();
  renderBatchAssignPresets();
  updateBatchAssignSummary();

  modal.classList.remove('hidden');
}

function closeBatchAssignModal() {
  const modal = document.getElementById('dm-batch-attacks-modal');
  if (modal) modal.classList.add('hidden');
}

function refreshBatchAssignModalIfOpen() {
  const modal = document.getElementById('dm-batch-attacks-modal');
  if (modal && !modal.classList.contains('hidden')) {
    const searchTokens = document.getElementById('batch-tokens-search')?.value || '';
    const searchAttacks = document.getElementById('batch-attacks-search')?.value || '';
    renderBatchAssignTokens(searchTokens);
    renderBatchAssignPresets(searchAttacks);
    updateBatchAssignSummary();
  }
}

function renderBatchAssignTokens(filterText = '') {
  const container = document.getElementById('batch-tokens-list');
  const countBadge = document.getElementById('batch-tokens-count');
  if (!container) return;

  const markersObj = window.__webdnd_markers || {};
  const markerList = Object.values(markersObj);

  if (countBadge) {
    countBadge.textContent = `${markerList.length} Token`;
  }

  const query = (filterText || '').toLowerCase().trim();
  const filtered = markerList.filter(m => {
    if (!query) return true;
    return (m.name || '').toLowerCase().includes(query) || String(m.hp || '').includes(query);
  });

  if (filtered.length === 0) {
    container.innerHTML = `
      <div style="text-align: center; padding: 24px 8px; color: #64748b; font-size: 12px;">
        ${query ? `No tokens match "${escapeHtml(query)}".` : 'No tokens on the map yet.'}
      </div>
    `;
    return;
  }

  container.innerHTML = '';
  filtered.forEach(m => {
    const item = document.createElement('div');
    const isSelected = batchSelectedTokenIds.has(m.id);
    item.className = `batch-check-item ${isSelected ? 'selected' : ''}`;

    const assignedCount = Array.isArray(m.assignedAttacks) ? m.assignedAttacks.length : 0;
    const hpText = m.hp != null ? `HP: ${m.hp}/${m.maxHp || m.hp}` : 'NPC';

    item.innerHTML = `
      <input type="checkbox" value="${escapeHtml(m.id)}" ${isSelected ? 'checked' : ''}>
      <div class="batch-token-avatar" style="background-color: ${escapeHtml(m.color || '#e5c158')};">
        ${m.imgUrl ? `<img src="${escapeHtml(m.imgUrl)}" style="width:100%; height:100%; border-radius:50%; object-fit:cover;">` : escapeHtml(m.name || '?')}
      </div>
      <div class="batch-item-info">
        <span class="batch-item-name">${escapeHtml(m.name || 'Token')}</span>
        <div class="batch-item-meta">
          <span style="color:#64748b; margin-right:4px;">${hpText}</span>
          <span class="batch-badge-count">${assignedCount} Actions</span>
        </div>
      </div>
    `;

    const cb = item.querySelector('input[type="checkbox"]');
    item.addEventListener('click', (e) => {
      if (e.target !== cb) {
        cb.checked = !cb.checked;
      }
      if (cb.checked) {
        batchSelectedTokenIds.add(m.id);
        item.classList.add('selected');
      } else {
        batchSelectedTokenIds.delete(m.id);
        item.classList.remove('selected');
      }
      updateBatchAssignSummary();
    });

    cb.addEventListener('change', (e) => {
      e.stopPropagation();
      if (cb.checked) {
        batchSelectedTokenIds.add(m.id);
        item.classList.add('selected');
      } else {
        batchSelectedTokenIds.delete(m.id);
        item.classList.remove('selected');
      }
      updateBatchAssignSummary();
    });

    container.appendChild(item);
  });
}

let batchAttacksCategory = 'all';

function formatPoolDiceClient(pool) {
  if (!pool) return '';
  if (pool.diceCount && pool.diceType) {
    return `${pool.diceCount}d${pool.diceType}`;
  }
  const diceObj = pool.dice || {};
  const sub = [];
  for (const sides of [4, 6, 8, 10, 12, 20, 100]) {
    const count = parseInt(diceObj[sides] || diceObj[String(sides)] || 0, 10);
    if (count > 0) sub.push(`${count}d${sides}`);
  }
  const bonus = parseInt(pool.bonus || 0, 10);
  if (bonus > 0) sub.push(`+${bonus}`);
  return sub.join('+');
}

function formatPresetShortDiceClient(preset) {
  if (!preset) return '';
  const pools = preset.dicePools || {};
  const parts = [];
  const pStr = formatPoolDiceClient(pools.phys || pools.physical);
  if (pStr) parts.push(pStr);
  const e1Str = formatPoolDiceClient(pools.elem1);
  if (e1Str) parts.push(e1Str);
  const e2Str = formatPoolDiceClient(pools.elem2);
  if (e2Str) parts.push(e2Str);
  if (parts.length === 0 && preset.healPool) {
    const hStr = formatPoolDiceClient(preset.healPool);
    if (hStr) parts.push(`${hStr}💚`);
  }
  return parts.join('+');
}

function getPresetIconEmojiClient(preset) {
  if (!preset) return '⚔️';
  if (preset.iconUrl) {
    return `<img src="${escapeHtml(preset.iconUrl)}" style="width:20px; height:20px; border-radius:3px; object-fit:cover; display:block;" onerror="this.parentElement.textContent='✨'">`;
  }
  const nature = preset.actionNature || '';
  const name = (preset.name || '').toLowerCase();
  if (nature === 'heal' || name.includes('heal') || name.includes('şifa') || name.includes('cure')) return '💚';
  if (nature === 'summon' || Boolean(preset.spawnTokenConfig)) return '🐉';
  if (nature === 'teleport' || name.includes('teleport') || name.includes('misty step') || name.includes('ışınlan')) return '🌀';
  if (nature === 'hazard' || Boolean(preset.spawnTerrainConfig)) return '🌊';
  if (name.includes('fire') || name.includes('ateş') || name.includes('alev')) return '🔥';
  if (name.includes('water') || name.includes('su ') || name.includes('ice') || name.includes('buz')) return '💧';
  if (name.includes('thunder') || name.includes('lightn') || name.includes('şimşek') || name.includes('yıldırım')) return '⚡';
  if (name.includes('poison') || name.includes('zehir') || name.includes('acid') || name.includes('asit')) return '🧪';
  if (name.includes('arrow') || name.includes('bow') || name.includes('ok ') || name.includes('yay')) return '🏹';
  if (preset.attackType === 'spell' || preset.consumesSpellSlot) return '✨';
  return '⚔️';
}

function filterAttackPresetByCategory(p, cat) {
  if (!cat || cat === 'all') return true;
  const lvl = p.baseSpellLevel != null ? Number(p.baseSpellLevel) : (p.spellLevel != null ? Number(p.spellLevel) : 0);
  const nature = p.actionNature || '';
  const isSpell = p.attackType === 'spell' || p.consumesSpellSlot;

  if (cat === 'cantrip') {
    return isSpell && !p.consumesSpellSlot && lvl === 0;
  }
  if (cat === 'lvl1_2') {
    return p.consumesSpellSlot && (lvl === 1 || lvl === 2);
  }
  if (cat === 'lvl3_4') {
    return p.consumesSpellSlot && (lvl === 3 || lvl === 4);
  }
  if (cat === 'lvl5_6') {
    return p.consumesSpellSlot && (lvl === 5 || lvl === 6);
  }
  if (cat === 'weapon') {
    return p.attackType === 'weapon' || p.attackType === 'physical' || (!p.consumesSpellSlot && !isSpell);
  }
  if (cat === 'heal') {
    return nature === 'heal' || (p.name || '').toLowerCase().includes('heal') || (p.name || '').toLowerCase().includes('şifa') || (p.name || '').toLowerCase().includes('cure');
  }
  if (cat === 'hazard') {
    return nature === 'hazard' || Boolean(p.spawnTerrainConfig) || Boolean(p.isAoe);
  }
  if (cat === 'summon') {
    return nature === 'summon' || Boolean(p.spawnTokenConfig);
  }
  return true;
}

function renderBatchAssignPresets(filterText = '') {
  const container = document.getElementById('batch-attacks-list');
  const countBadge = document.getElementById('batch-attacks-count');
  if (!container) return;

  const allPresets = typeof window.__webdnd_getAttackPresets === 'function' ? window.__webdnd_getAttackPresets() : [];

  // Kategori butonlarını bir kere bağla
  const catContainer = document.getElementById('batch-attacks-category-pills');
  if (catContainer && !catContainer._bound) {
    catContainer._bound = true;
    catContainer.querySelectorAll('.preset-cat-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        catContainer.querySelectorAll('.preset-cat-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        batchAttacksCategory = btn.dataset.cat || 'all';
        renderBatchAssignPresets(document.getElementById('batch-attacks-search')?.value || '');
      });
    });
  }

  // Arama girişini bağla
  const searchInput = document.getElementById('batch-attacks-search');
  if (searchInput && !searchInput._bound) {
    searchInput._bound = true;
    searchInput.addEventListener('input', (e) => {
      renderBatchAssignPresets(e.target.value);
    });
  }

  const query = (filterText || '').toLowerCase().trim();
  const filtered = allPresets.filter(p => {
    if (!filterAttackPresetByCategory(p, batchAttacksCategory)) return false;
    if (!query) return true;
    return (p.name || '').toLowerCase().includes(query) ||
           (p.stat || '').toLowerCase().includes(query) ||
           (p.description || '').toLowerCase().includes(query);
  });

  if (countBadge) {
    countBadge.textContent = `${filtered.length} / ${allPresets.length} Actions`;
  }

  if (filtered.length === 0) {
    container.innerHTML = `
      <div style="text-align: center; padding: 24px 8px; color: #64748b; font-size: 12px;">
        ${query ? `No presets match "${escapeHtml(query)}".` : 'No presets in this category.'}
      </div>
    `;
    return;
  }

  container.innerHTML = '';
  filtered.forEach(p => {
    const isSelected = batchSelectedAttackIds.has(p.id);
    const card = document.createElement('div');
    card.className = `batch-preset-card ${isSelected ? 'is-selected' : ''}`;

    const stat = (p.stat || 'STR').toUpperCase();
    const isSpell = p.attackType === 'spell' || p.consumesSpellSlot;
    const lvl = p.baseSpellLevel != null ? Number(p.baseSpellLevel) : (p.spellLevel != null ? Number(p.spellLevel) : 0);
    const lvlBadge = p.consumesSpellSlot
      ? `<span class="batch-pill-lvl">Lvl ${lvl || 1}</span>`
      : (isSpell ? `<span class="batch-pill-cantrip">Cantrip</span>` : '');

    const diceFormula = formatPresetShortDiceClient(p);
    const iconEmoji = getPresetIconEmojiClient(p);

    let natureBadge = '';
    if (p.actionNature === 'hazard' || Boolean(p.spawnTerrainConfig)) natureBadge = '<span style="color:#f59e0b; font-size:9px; font-weight:600;">🌊 Alan</span>';
    else if (p.actionNature === 'summon' || Boolean(p.spawnTokenConfig)) natureBadge = '<span style="color:#ec4899; font-size:9px; font-weight:600;">🐉 Summon</span>';
    else if (p.actionNature === 'heal') natureBadge = '<span style="color:#10b981; font-size:9px; font-weight:600;">💚 Heal</span>';

    card.innerHTML = `
      <input type="checkbox" value="${escapeHtml(p.id)}" ${isSelected ? 'checked' : ''} style="margin:0 4px 0 0; cursor:pointer;">
      <span class="batch-preset-icon">${iconEmoji}</span>
      <div class="batch-preset-body">
        <div class="batch-preset-title-row">
          <span class="batch-preset-name">${escapeHtml(p.name)}</span>
          ${lvlBadge}
          <span class="batch-pill-stat ${stat.toLowerCase()}">${stat}</span>
        </div>
        <div class="batch-preset-meta-row">
          <span style="color:#e5c158; font-weight:600;">${diceFormula ? `🎲 ${diceFormula}` : ''}</span>
          ${natureBadge}
          ${p.saveStat ? `<span style="color:#94a3b8;">DC ${p.saveStat}</span>` : ''}
          ${p.isAoe ? `<span style="color:#f87171;">💥 ${p.aoeRadius || 1}m</span>` : ''}
        </div>
      </div>
    `;

    const cb = card.querySelector('input[type="checkbox"]');
    card.addEventListener('click', (e) => {
      if (e.target !== cb) {
        cb.checked = !cb.checked;
      }
      if (cb.checked) {
        batchSelectedAttackIds.add(p.id);
        card.classList.add('is-selected');
      } else {
        batchSelectedAttackIds.delete(p.id);
        card.classList.remove('is-selected');
      }
      updateBatchAssignSummary();
    });

    cb.addEventListener('change', (e) => {
      e.stopPropagation();
      if (cb.checked) {
        batchSelectedAttackIds.add(p.id);
        card.classList.add('is-selected');
      } else {
        batchSelectedAttackIds.delete(p.id);
        card.classList.remove('is-selected');
      }
      updateBatchAssignSummary();
    });

    container.appendChild(card);
  });
}

function updateBatchAssignSummary() {
  const badge = document.getElementById('batch-assign-summary-badge');
  const btnSubmit = document.getElementById('btn-submit-batch-attacks');

  const tokenCount = batchSelectedTokenIds.size;
  const attackCount = batchSelectedAttackIds.size;

  if (badge) {
    badge.textContent = `${tokenCount} Token(s) | ${attackCount} Action(s) selected`;
  }

  if (btnSubmit) {
    btnSubmit.disabled = (tokenCount === 0 || attackCount === 0);
  }
}

function submitBatchAssign() {
  const tokenIds = Array.from(batchSelectedTokenIds);
  const attackIds = Array.from(batchSelectedAttackIds);

  if (tokenIds.length === 0) {
    alert(t('alert_select_batch_tokens', {}, 'Please select at least one target token.'));
    return;
  }
  if (attackIds.length === 0) {
    alert(t('alert_select_batch_attacks', {}, 'Please select at least one attack preset to assign.'));
    return;
  }

  const modeRadio = document.querySelector('input[name="batch-assign-mode"]:checked');
  const mode = modeRadio ? modeRadio.value : 'append';

  socket.emit('batchAssignAttacks', {
    markerIds: tokenIds,
    attackPresetIds: attackIds,
    mode: mode
  });

  closeBatchAssignModal();
}

function populateCreateTokenAttacksList() {
  const container = document.getElementById('dm-create-token-attacks-list');
  if (!container) return;

  const allPresets = typeof window.__webdnd_getAttackPresets === 'function' ? window.__webdnd_getAttackPresets() : [];
  if (allPresets.length === 0) {
    container.innerHTML = '<span style="font-size: 11px; color: #64748b;">No attack presets saved yet.</span>';
    return;
  }

  const previouslyChecked = new Set(Array.from(container.querySelectorAll('input[type="checkbox"]:checked')).map(cb => cb.value));
  container.innerHTML = '';

  allPresets.forEach(preset => {
    const label = document.createElement('label');
    label.className = 'assigned-attack-item';
    label.style.fontSize = '11px';
    label.style.padding = '4px 6px';
    const isChecked = previouslyChecked.has(preset.id);
    label.innerHTML = `
      <input type="checkbox" class="dm-create-token-attack-checkbox" value="${escapeHtml(preset.id)}" ${isChecked ? 'checked' : ''}>
      <span class="assigned-attack-stat-badge ${preset.stat ? preset.stat.toLowerCase() : 'str'}">${preset.stat || 'STR'}</span>
      <span class="assigned-attack-name">${escapeHtml(preset.name)}</span>
    `;
    container.appendChild(label);
  });
}

