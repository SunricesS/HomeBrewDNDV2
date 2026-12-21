// ============================================================
// WebDND Client — Marker Ekleme, Hazir Tokenlar, Objeler & Oyuncu/DM Editoru
// ============================================================

// ============================================================
// DM ARAÇLARI
// ============================================================

function normClientAcOverride(raw) {
  if (window.__bg3UiHelpers && typeof window.__bg3UiHelpers.normalizeAcOverride === 'function') {
    return window.__bg3UiHelpers.normalizeAcOverride(raw);
  }
  if (raw === undefined || raw === null || raw === '' || typeof raw === 'boolean') return null;
  const n = Number(raw);
  if (!Number.isFinite(n)) return null;
  const intVal = Math.trunc(n);
  if (intVal <= 0) return null;
  return Math.max(1, Math.min(50, intVal));
}

let dmMarkerCreateEquipState = {
  inventory: [],
  equipment: { mainHand: null, offHand: null, ranged: null, armor: null, cloak: null, amulet: null, ring1: null, ring2: null },
  ac_override: null,
  stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
  ac: 10,
  ac_bonus: 0
};

let dmPlayerEquipState = {
  inventory: [],
  equipment: { mainHand: null, offHand: null, ranged: null, armor: null, cloak: null, amulet: null, ring1: null, ring2: null },
  ac_override: null,
  stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
  ac: 10,
  ac_bonus: 0
};

const myCharEquipUiCache = {};

function mountDmMarkerCreateEquipWidget() {
  const bg3H = window.__bg3UiHelpers;
  if (!bg3H || typeof bg3H.mountBg3InventoryWidget !== 'function') return;
  const gNum = (id, def) => {
    const el = document.getElementById(id);
    return el && el.value !== '' ? parseInt(el.value, 10) : def;
  };
  dmMarkerCreateEquipState.level = Math.max(1, gNum('dm-marker-level', 1));
  dmMarkerCreateEquipState.ac_bonus = gNum('dm-marker-ac-bonus', 0);
  dmMarkerCreateEquipState.stats = {
    str: gNum('dm-marker-str', 10),
    str_bonus: gNum('dm-marker-str-bonus', 0),
    dex: gNum('dm-marker-dex', 10),
    dex_bonus: gNum('dm-marker-dex-bonus', 0),
    con: gNum('dm-marker-con', 10),
    con_bonus: gNum('dm-marker-con-bonus', 0),
    int: gNum('dm-marker-int', 10),
    int_bonus: gNum('dm-marker-int-bonus', 0),
    wis: gNum('dm-marker-wis', 10),
    wis_bonus: gNum('dm-marker-wis-bonus', 0),
    cha: gNum('dm-marker-chr', 10),
    cha_bonus: gNum('dm-marker-chr-bonus', 0)
  };
  bg3H.mountBg3InventoryWidget('dm-create-token-equipment-wrap', dmMarkerCreateEquipState, {
    readOnly: false,
    onChange: ({ effectiveStats }) => {
      const acEl = document.getElementById('dm-marker-ac');
      const nextBaseAc = effectiveStats?.effectiveBaseAC ?? effectiveStats?.ac;
      if (acEl && nextBaseAc != null) {
        acEl.value = nextBaseAc;
      }
    }
  });
}

function mountDmPlayerEquipWidget() {
  const bg3H = window.__bg3UiHelpers;
  if (!bg3H || typeof bg3H.mountBg3InventoryWidget !== 'function') return;
  const gNum = (id, def) => {
    const el = document.getElementById(id);
    return el && el.value !== '' ? parseInt(el.value, 10) : def;
  };
  dmPlayerEquipState.level = Math.max(1, gNum('dm-edit-level', 1));
  dmPlayerEquipState.ac_bonus = gNum('dm-edit-ac-bonus', 0);
  dmPlayerEquipState.stats = {
    str: gNum('dm-edit-str', 10),
    str_bonus: gNum('dm-edit-str-bonus', 0),
    dex: gNum('dm-edit-dex', 10),
    dex_bonus: gNum('dm-edit-dex-bonus', 0),
    con: gNum('dm-edit-con', 10),
    con_bonus: gNum('dm-edit-con-bonus', 0),
    int: gNum('dm-edit-int', 10),
    int_bonus: gNum('dm-edit-int-bonus', 0),
    wis: gNum('dm-edit-wis', 10),
    wis_bonus: gNum('dm-edit-wis-bonus', 0),
    cha: gNum('dm-edit-chr', 10),
    cha_bonus: gNum('dm-edit-chr-bonus', 0)
  };
  bg3H.mountBg3InventoryWidget('dm-player-equipment-wrap', dmPlayerEquipState, {
    readOnly: false,
    actorType: 'character',
    actorId: dmPlayerEquipState.id || null,
    onChange: ({ effectiveStats }) => {
      const acEl = document.getElementById('dm-edit-ac');
      const nextBaseAc = effectiveStats?.effectiveBaseAC ?? effectiveStats?.ac;
      if (acEl && nextBaseAc != null) {
        acEl.value = nextBaseAc;
      }
      if (typeof scheduleDmEditorSave === 'function') scheduleDmEditorSave();
    }
  });
}

window.__bg3SyncDmPlayerEquipFromServer = (playerData) => {
  const bg3H = window.__bg3UiHelpers;
  if (!bg3H || !playerData?.character) return;
  const c = playerData.character;
  const search = dmPlayerEquipState._invSearch || '';
  const filter = dmPlayerEquipState._invFilter || 'all';
  const open = Boolean(dmPlayerEquipState._catalogOpen);
  dmPlayerEquipState = {
    ...c,
    inventory: bg3H.normalizeInventory(c.inventory),
    equipment: bg3H.normalizeEquipment(c.equipment),
    ac_override: normClientAcOverride(c.ac_override ?? c.acOverride),
    item_ability_uses: c.item_ability_uses ? { ...c.item_ability_uses } : (c.itemAbilityUses ? { ...c.itemAbilityUses } : {}),
    _invSearch: search,
    _invFilter: filter,
    _catalogOpen: open,
    _warnings: []
  };
  mountDmPlayerEquipWidget();
};

window.__bg3RefreshOpenEquipWidgets = () => {
  mountDmMarkerCreateEquipWidget();
  const dmEditor = document.getElementById('dm-player-editor');
  if (dmEditor && !dmEditor.classList.contains('hidden') && typeof editingPlayerId !== 'undefined' && editingPlayerId) {
    mountDmPlayerEquipWidget();
  }
  if (typeof window.__bg3RefreshMarkerEditEquip === 'function') {
    const mModal = document.getElementById('dm-marker-editor-modal');
    if (mModal && !mModal.classList.contains('hidden')) {
      window.__bg3RefreshMarkerEditEquip();
    }
  }
};

// ---- Marker Ekleme ----
const btnAddMarker = document.getElementById('btn-add-marker');
if (btnAddMarker) {
  btnAddMarker.addEventListener('click', () => {
    const nameEl    = document.getElementById('dm-marker-name');
    const colorEl   = document.getElementById('dm-marker-color');
    const imgEl     = document.getElementById('dm-marker-img');
    const hpEl      = document.getElementById('dm-marker-hp');
    const maxHpEl   = document.getElementById('dm-marker-max-hp');
    const sizeEl    = document.getElementById('dm-marker-size');
    const acEl      = document.getElementById('dm-marker-ac');
    const acBonusEl = document.getElementById('dm-marker-ac-bonus');
    const visionEl  = document.getElementById('dm-marker-vision-range');

    const name   = (nameEl.value || 'X').trim();
    const color  = colorEl.value || '#f1c40f';
    const imgUrl = imgEl ? imgEl.value.trim() : '';
    const hp     = hpEl    && hpEl.value    !== '' ? parseInt(hpEl.value)    : null;
    const maxHp  = maxHpEl && maxHpEl.value !== '' ? parseInt(maxHpEl.value) : null;
    const size   = sizeEl  && sizeEl.value  !== '' ? parseInt(sizeEl.value)  : 50;
    const ac     = acEl    && acEl.value    !== '' ? parseInt(acEl.value)    : 10;
    const acBonus = acBonusEl && acBonusEl.value !== '' ? parseInt(acBonusEl.value) : 0;
    const visionRange = Math.max(1, Math.min(60, parseInt(visionEl?.value, 10) || 6));
    const level = Math.max(1, Math.min(30, parseInt(document.getElementById('dm-marker-level')?.value, 10) || 1));
    const challengeRating = (document.getElementById('dm-marker-cr')?.value || '1').trim();
    const race = (document.getElementById('dm-marker-race')?.value || 'Humanoid').trim();
    const className = (document.getElementById('dm-marker-class')?.value || 'Creature').trim();
    const tempHp = Math.max(0, parseInt(document.getElementById('dm-marker-temp-hp')?.value, 10) || 0);
    const speed = Math.max(0, parseInt(document.getElementById('dm-marker-speed')?.value, 10) || 30);
    const initiativeBonus = parseInt(document.getElementById('dm-marker-init-bonus')?.value, 10) || 0;
    const parseIntClamp = (id, def, min, max) => {
      const raw = document.getElementById(id)?.value;
      if (raw === undefined || raw === null || raw === '') return def;
      const n = parseInt(raw, 10);
      return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : def;
    };
    const max_actions = parseIntClamp('dm-marker-max-actions', 1, 0, 10);
    const max_bonus_actions = parseIntClamp('dm-marker-max-bonus-actions', 1, 0, 10);
    const max_reactions = parseIntClamp('dm-marker-max-reactions', 1, 0, 10);
    const extra_attacks = parseIntClamp('dm-marker-extra-attacks', 1, 1, 10);
    const common_action_overrides = document.getElementById('dm-marker-cunning-action')?.checked
      ? { dash: 'bonus_action', disengage: 'bonus_action', hide: 'bonus_action' }
      : {};
    const spellcastingAbility = document.getElementById('dm-marker-spell-ability')?.value || 'none';
    const dmNotes = (document.getElementById('dm-marker-dm-notes')?.value || '').trim();
    const bg3H = window.__bg3UiHelpers;
    const savingThrowProficiencies = bg3H ? bg3H.readSaveProficiencies('dm-marker') : [];
    const defGrid = bg3H ? bg3H.readBg3DefenseGrid('dm-marker-defenses-grid') : { resistances: [], vulnerabilities: [], immunities: [] };

    // Stat değerleri (BG3 10 Tabanlı)
    const getNum = (id, def = 0) => { const el = document.getElementById(id); return el && el.value !== '' ? parseInt(el.value, 10) : def; };
    const chaVal = getNum('dm-marker-chr', 10);
    const chaBonusVal = getNum('dm-marker-chr-bonus', 0);
    const stats = {
      str:       getNum('dm-marker-str', 10),
      str_bonus: getNum('dm-marker-str-bonus', 0),
      dex:       getNum('dm-marker-dex', 10),
      dex_bonus: getNum('dm-marker-dex-bonus', 0),
      int:       getNum('dm-marker-int', 10),
      int_bonus: getNum('dm-marker-int-bonus', 0),
      con:       getNum('dm-marker-con', 10),
      con_bonus: getNum('dm-marker-con-bonus', 0),
      wis:       getNum('dm-marker-wis', 10),
      wis_bonus: getNum('dm-marker-wis-bonus', 0),
      cha:       chaVal,
      cha_bonus: chaBonusVal,
      chr:       chaVal,
      chr_bonus: chaBonusVal
    };

    // Kenan Modu: Karanlık Değerleri
    const hasDarknessCb = document.getElementById('dm-marker-has-darkness');
    const hasDarkness = Boolean(hasDarknessCb && hasDarknessCb.checked);
    const darknessEl = document.getElementById('dm-marker-darkness');
    const maxDarknessEl = document.getElementById('dm-marker-max-darkness');
    const darkness = darknessEl && darknessEl.value !== '' ? parseInt(darknessEl.value) : 0;
    const maxDarkness = maxDarknessEl && maxDarknessEl.value !== '' ? parseInt(maxDarknessEl.value) : 100;

    // Seçili saldırı presetlerini al (Opsiyonel)
    const createAttacksCbs = document.querySelectorAll('#dm-create-token-attacks-list input[type="checkbox"]:checked');
    const assignedAttacks = Array.from(createAttacksCbs).map(cb => cb.value);

    // Cansız Obje Ayarlarını Al (Opsiyonel)
    const objectType = document.getElementById('dm-marker-type')?.value || 'creature';
    let objectConfig = null;
    let spawnX = 200;
    let spawnY = 200;
    let spawnSize = size;

    if (objectType !== 'creature') {
      const getObjNum = (id, def) => { const el = document.getElementById(id); return el && el.value !== '' ? parseInt(el.value) : def; };
      if (objectType === 'spawner') {
        objectConfig = {
          spawnPresetId: document.getElementById('dm-marker-obj-spawner-preset')?.value || '',
          spawnCount: Math.max(1, Math.min(10, getObjNum('dm-marker-obj-spawner-count', 1))),
          spawnRadius: Math.max(40, Math.min(500, getObjNum('dm-marker-obj-spawner-radius', 85))),
          spawnTiming: document.getElementById('dm-marker-obj-spawner-timing')?.value || 'turn',
          destroyOnBreak: Boolean(document.getElementById('dm-marker-obj-spawner-destroy')?.checked),
          totalSpawnedSoFar: 0
        };
      } else if (objectType === 'terrain') {
        const durationVal = Math.max(0, Math.min(100, getObjNum('dm-marker-obj-terrain-duration', 3)));
        const themeVal = document.getElementById('dm-marker-obj-terrain-theme')?.value || 'fire';
        const resolvedSt = window.WebDndSurfaces?.resolveSurfaceType?.({ theme: themeVal, surfaceType: themeVal }) || themeVal;
        const surfPreset = window.WebDndSurfaces?.SURFACE_PRESETS?.[resolvedSt] || {};
        let terrainPoints = window.__webdnd_pendingTerrainPoints;

        // Serbest çizim yapılmadıysa varsayılan organik bir poligon üret
        if (!Array.isArray(terrainPoints) || terrainPoints.length < 3) {
          const cx = 350, cy = 350, r = 120;
          terrainPoints = [];
          const numPts = 10;
          for (let i = 0; i < numPts; i++) {
            const angle = (i / numPts) * Math.PI * 2;
            const variance = 0.75 + Math.sin(i * 2.3) * 0.25;
            terrainPoints.push({
              x: Math.round(cx + Math.cos(angle) * r * variance),
              y: Math.round(cy + Math.sin(angle) * r * variance)
            });
          }
        }

        // Bounding box ve merkez hesapla
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        terrainPoints.forEach(p => {
          if (p.x < minX) minX = p.x;
          if (p.x > maxX) maxX = p.x;
          if (p.y < minY) minY = p.y;
          if (p.y > maxY) maxY = p.y;
        });
        spawnX = Math.round((minX + maxX) / 2);
        spawnY = Math.round((minY + maxY) / 2);
        spawnSize = Math.max(60, Math.round(Math.max(maxX - minX, maxY - minY)));

        objectConfig = {
          surfaceType: resolvedSt,
          points: terrainPoints,
          duration: durationVal,
          durationRounds: durationVal,
          remainingDuration: durationVal,
          remainingRounds: durationVal,
          difficultTerrain: Boolean(surfPreset.difficultTerrain),
          theme: themeVal,
          damage: getObjNum('dm-marker-obj-damage', 10),
          damageType: document.getElementById('dm-marker-obj-damage-type')?.value || 'fire',
          targetFilter: document.getElementById('dm-marker-obj-target-filter')?.value || 'all',
          triggerTiming: document.getElementById('dm-marker-obj-timing')?.value || 'turn',
          statusEffects: Array.isArray(createObjSelectedEffects) ? [...createObjSelectedEffects] : []
        };

        // Bekleyen noktaları temizle ve butonu sıfırla
        window.__webdnd_pendingTerrainPoints = null;
        const btnDraw = document.getElementById('dm-marker-btn-draw-terrain');
        const statusWrap = document.getElementById('dm-marker-terrain-drawn-status');
        if (btnDraw) {
          btnDraw.innerHTML = '<span>🖌️</span> <span>Haritada Araziyi Çiz (Fare ile Serbest Alan)</span>';
          btnDraw.style.background = '';
          btnDraw.style.borderColor = '';
        }
        if (statusWrap) statusWrap.style.display = 'none';
      } else {
        objectConfig = {
          radius: getObjNum('dm-marker-obj-radius', objectType === 'explosive' ? 120 : 150),
          damage: getObjNum('dm-marker-obj-damage', 0),
          damageType: document.getElementById('dm-marker-obj-damage-type')?.value || (objectType === 'explosive' ? 'fire' : 'necrotic'),
          targetFilter: document.getElementById('dm-marker-obj-target-filter')?.value || 'all',
          destroyOnExplode: Boolean(document.getElementById('dm-marker-obj-destroy')?.checked),
          triggerTiming: document.getElementById('dm-marker-obj-timing')?.value || 'turn',
          statusEffects: Array.isArray(createObjSelectedEffects) ? [...createObjSelectedEffects] : []
        };
      }
    }

    const uses_death_saves = Boolean(document.getElementById('dm-marker-uses-death-saves')?.checked);

    socket.emit('createMarker', {
      name, color, x: spawnX, y: spawnY, imgUrl, hp, maxHp, tempHp, size: spawnSize,
      token_size: Math.max(1, Math.min(10, Math.round(spawnSize / 50) || 1)),
      visionRange, ac, acBonus, stats, level, challengeRating, race, className,
      speed, initiativeBonus,
      max_actions, max_bonus_actions, max_reactions, extra_attacks, common_action_overrides,
      uses_death_saves,
      usesDeathSaves: uses_death_saves,
      spellcastingAbility, savingThrowProficiencies,
      resistances: defGrid.resistances, vulnerabilities: defGrid.vulnerabilities, immunities: defGrid.immunities,
      dmNotes, assignedAttacks,
      inventory: JSON.parse(JSON.stringify(dmMarkerCreateEquipState.inventory || [])),
      equipment: JSON.parse(JSON.stringify(dmMarkerCreateEquipState.equipment || {})),
      ac_override: normClientAcOverride(dmMarkerCreateEquipState.ac_override),
      item_ability_uses: { ...(dmMarkerCreateEquipState.item_ability_uses || {}) },
      hasDarkness, darkness, maxDarkness, objectType, objectConfig
    });

    // Spawn bildirim tostu göster
    const spawnMsg = `🚀 <strong>"${escapeHtml(name)}"</strong> haritaya spawn edildi!`;
    if (window.__webdnd_toast?.show) {
      window.__webdnd_toast.show(spawnMsg, { variant: 'success', category: 'save', groupKey: 'marker_spawn', html: true, durationMs: 2500 });
    }
  });

  // Kenan Modu: Token oluşturma formunda checkbox değişim dinleyicisi
  const createHasDarknessCheckbox = document.getElementById('dm-marker-has-darkness');
  const createDarknessInputsWrap = document.getElementById('dm-marker-darkness-inputs');
  if (createHasDarknessCheckbox && createDarknessInputsWrap) {
    createHasDarknessCheckbox.addEventListener('change', () => {
      createDarknessInputsWrap.classList.toggle('hidden', !createHasDarknessCheckbox.checked);
    });
  }
}

// ============================================================
// TOKEN HAZIR ŞEMALARI (TOKEN PRESETS / SCHEMAS) İSTEMCİ YÖNETİMİ
// ============================================================

function renderTokenPresetsDropdown(presets) {
  if (Array.isArray(presets)) {
    currentTokenPresets = presets;
    window.__currentTokenPresets = presets;
  }
  const select = document.getElementById('dm-token-preset-select');
  const badge = document.getElementById('dm-token-preset-badge');
  const delBtn = document.getElementById('btn-delete-token-preset');

  if (badge) {
    badge.textContent = `${currentTokenPresets.length} Şema`;
  }

  if (select) {
    const currentVal = select.value;
    select.innerHTML = '<option value="">— Hazır Şema Seç (Değerleri Doldur) —</option>';
    currentTokenPresets.forEach(preset => {
      const opt = document.createElement('option');
      opt.value = preset.id;
      const hpStr = preset.hp != null ? `HP: ${preset.hp}` : '';
      const acStr = preset.ac != null ? `AC: ${preset.ac}` : '';
      const meta = [hpStr, acStr].filter(Boolean).join(', ');
      opt.textContent = `${preset.name}${meta ? ` [${meta}]` : ''}`;
      select.appendChild(opt);
    });

    if (currentVal && currentTokenPresets.some(p => p.id === currentVal)) {
      select.value = currentVal;
      if (delBtn) delBtn.style.display = 'inline-flex';
    } else {
      if (delBtn) delBtn.style.display = 'none';
    }
  }

  // Çağırıcı / Yuva için düşman şablonu dropdownlarını doldur
  const populateSpawnerDropdown = (elId) => {
    const spSelect = document.getElementById(elId);
    if (!spSelect) return;
    const oldVal = spSelect.value;
    spSelect.innerHTML = '<option value="">— Doğurulacak Düşman Seçin —</option>';
    currentTokenPresets
      .filter(p => p.objectType === 'creature' || !p.objectType)
      .forEach(p => {
        const opt = document.createElement('option');
        opt.value = p.id;
        const hpStr = p.hp != null ? `HP: ${p.hp}` : '';
        const acStr = p.ac != null ? `AC: ${p.ac}` : '';
        const meta = [hpStr, acStr].filter(Boolean).join(', ');
        opt.textContent = `👾 ${p.name}${meta ? ` [${meta}]` : ''}`;
        spSelect.appendChild(opt);
      });
    if (oldVal && currentTokenPresets.some(p => p.id === oldVal)) {
      spSelect.value = oldVal;
    }
  };
  populateSpawnerDropdown('dm-marker-obj-spawner-preset');
  populateSpawnerDropdown('dm-marker-edit-obj-spawner-preset');

  // Görsel Hızlı Çağırıcı Rafını (Shelf) da güncelle
  const searchInput = document.getElementById('quick-preset-search');
  renderQuickPresetShelf(currentTokenPresets, searchInput ? searchInput.value : '');
}

// Görsel Hızlı Çağırıcı Rafı (Quick Spawner Shelf)
function renderQuickPresetShelf(presets, filterQuery = '') {
  const shelf = document.getElementById('quick-preset-shelf');
  const countBadge = document.getElementById('quick-preset-count-badge');
  if (!shelf) return;

  const list = Array.isArray(presets) ? presets : currentTokenPresets;
  const q = (filterQuery || '').toLowerCase().trim();
  const filtered = q ? list.filter(p => (p.name || '').toLowerCase().includes(q)) : list;

  if (countBadge) countBadge.textContent = `${filtered.length} Şema`;

  shelf.innerHTML = '';
  if (filtered.length === 0) {
    shelf.innerHTML = `<div style="text-align:center; padding:12px; font-size:11px; color:#94a3b8;">${q ? 'Eşleşen şema bulunamadı.' : 'Henüz kayıtlı şema yok.'}</div>`;
    return;
  }

  filtered.forEach(preset => {
    const item = document.createElement('div');
    item.className = 'quick-preset-item';
    item.title = `${preset.name} — Tıkla: Değerleri forma aktar`;

    const avatarHtml = preset.imgUrl 
      ? `<img src="${escapeHtml(preset.imgUrl)}" alt="" onerror="this.parentNode.textContent='${escapeHtml((preset.name || 'M')[0])}'">`
      : escapeHtml((preset.name || 'M')[0].toUpperCase());

    const hpStr = preset.hp != null ? `HP ${preset.hp}` : 'HP -';
    const acStr = preset.ac != null ? `AC ${preset.ac}` : 'AC 10';
    const cells = Math.max(1, Math.min(10, Math.round((preset.size || 50) / 50) || 1));
    const sizeStr = `${cells}x${cells}`;
    const metaTag = preset.challengeRating ? `CR ${escapeHtml(String(preset.challengeRating))}` : `Lv${preset.level || 1}`;

    item.innerHTML = `
      <div class="quick-preset-avatar" style="background:${preset.color || '#f1c40f'};">
        ${avatarHtml}
      </div>
      <div class="quick-preset-meta">
        <div class="quick-preset-name">${escapeHtml(preset.name)} <span style="font-size:10px; color:#fbbf24; font-weight:600;">(${metaTag})</span></div>
        <div class="quick-preset-stats">
          <span>${hpStr}</span>
          <span>•</span>
          <span>${acStr}</span>
          <span>•</span>
          <span>${sizeStr}</span>
        </div>
      </div>
      <div class="quick-preset-btn-group">
        <button type="button" class="quick-spawn-btn" title="Merkeze Hızlı Spawn Et">⚡ Spawn</button>
        <button type="button" class="quick-place-btn" title="Haritada Tıkladığın Yere Bırak">🎯 Yerleştir</button>
        <button type="button" class="quick-json-btn atk-mini-btn" title="JSON olarak kopyala">📋 JSON</button>
        <button type="button" class="quick-del-btn" style="background:none; border:none; color:#ef4444; font-size:11px; cursor:pointer; opacity:0.6; padding:2px 4px;" title="Şablonu Sil">✕</button>
      </div>
    `;

    // Karta tıklayınca formu doldurur
    item.addEventListener('click', (e) => {
      if (e.target.closest('.quick-spawn-btn, .quick-place-btn, .quick-json-btn, .quick-del-btn')) return;
      applyTokenPresetToForm(preset);
      const collapsible = document.querySelector('.dm-create-token-section');
      if (collapsible) collapsible.open = true;
    });

    // ⚡ Doğrudan Merkez Koordinatına Spawn
    item.querySelector('.quick-spawn-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      spawnTokenFromPreset(preset, null, null);
    });

    // 🎯 Haritaya Tıklayarak Yerleştirme Modu
    item.querySelector('.quick-place-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      activateTokenPlacementMode(preset);
    });

    // 📋 JSON Olarak Kopyala
    item.querySelector('.quick-json-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      window.__webdnd_copyEntityJson?.('npc', preset);
    });

    // ✕ Sil
    item.querySelector('.quick-del-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      if (confirm(`"${preset.name}" şemasını kalıcı olarak silmek istiyor musunuz?`)) {
        socket.emit('deleteTokenPreset', preset.id);
      }
    });

    shelf.appendChild(item);
  });
}

// Şemadan doğrudan token spawn et
function spawnTokenFromPreset(preset, customX = null, customY = null) {
  if (!preset) return;

  const container = document.getElementById('game-map');
  const rect = container ? container.getBoundingClientRect() : { width: 800, height: 600, left: 0, top: 0 };
  const zoom = window.__webdnd_zoom || 1;
  const panX = window.__webdnd_panX || 0;
  const panY = window.__webdnd_panY || 0;

  let x = customX != null ? customX : Math.round(((rect.width / 2) - panX) / zoom);
  let y = customY != null ? customY : Math.round(((rect.height / 2) - panY) / zoom);

  const baseMaxHp = preset.maxHp != null ? preset.maxHp : (preset.max_hp != null ? preset.max_hp : (preset.hp != null ? preset.hp : null));
  const freshHp = baseMaxHp != null ? baseMaxHp : (preset.hp != null ? preset.hp : null);
  const pxSize = preset.size || (preset.token_size ? Number(preset.token_size) * 50 : 50);
  const usesDeathSaves = Boolean(preset.uses_death_saves ?? preset.usesDeathSaves);
  const rxPrefs = preset.reaction_preferences || preset.reactionPreferences;

  const payload = {
    templateId: preset.id || null,
    name: preset.name || 'Token',
    color: preset.color || '#f1c40f',
    x: x,
    y: y,
    imgUrl: preset.imgUrl || preset.avatar_url || '',
    hp: freshHp,
    maxHp: baseMaxHp,
    tempHp: 0,
    size: pxSize,
    token_size: preset.token_size || Math.max(1, Math.min(10, Math.round(pxSize / 50) || 1)),
    visionRange: preset.visionRange ?? preset.vision_range ?? 6,
    ac: preset.ac != null ? preset.ac : 10,
    acBonus: preset.acBonus || preset.ac_bonus || 0,
    level: preset.level || 1,
    challengeRating: preset.challengeRating ?? preset.challenge_rating ?? '1',
    race: preset.race || 'Humanoid',
    className: preset.className ?? preset.class_name ?? 'Creature',
    speed: preset.speed ?? 30,
    can_fly: Boolean(preset.can_fly ?? preset.canFly),
    canFly: Boolean(preset.can_fly ?? preset.canFly),
    fly_speed: Number(preset.fly_speed ?? preset.flySpeed ?? 0) || 0,
    flySpeed: Number(preset.fly_speed ?? preset.flySpeed ?? 0) || 0,
    can_hover: Boolean(preset.can_hover ?? preset.canHover),
    canHover: Boolean(preset.can_hover ?? preset.canHover),
    altitude: 0,
    initiativeBonus: preset.initiativeBonus ?? preset.initiative_bonus ?? 0,
    max_actions: preset.max_actions ?? preset.maxActions ?? 1,
    max_bonus_actions: preset.max_bonus_actions ?? preset.maxBonusActions ?? 1,
    max_reactions: preset.max_reactions ?? preset.maxReactions ?? 1,
    extra_attacks: preset.extra_attacks ?? preset.extraAttacks ?? 1,
    common_action_overrides: preset.common_action_overrides ?? preset.commonActionOverrides ?? {},
    uses_death_saves: usesDeathSaves,
    usesDeathSaves,
    savingThrowProficiencies: Array.isArray(preset.savingThrowProficiencies ?? preset.saving_throw_proficiencies)
      ? [...(preset.savingThrowProficiencies ?? preset.saving_throw_proficiencies)]
      : [],
    resistances: Array.isArray(preset.resistances) ? [...preset.resistances] : [],
    vulnerabilities: Array.isArray(preset.vulnerabilities) ? [...preset.vulnerabilities] : [],
    immunities: Array.isArray(preset.immunities) ? [...preset.immunities] : [],
    spellcastingAbility: preset.spellcastingAbility ?? preset.spellcasting_ability ?? 'none',
    spell_slots: preset.spell_slots || preset.spellSlots || undefined,
    dmNotes: preset.dmNotes ?? preset.dm_notes ?? '',
    stats: preset.stats ? { ...preset.stats } : {},
    assignedAttacks: [...(preset.assignedAttacks || preset.assigned_attacks || preset.presets || [])],
    inventory: Array.isArray(preset.inventory) ? JSON.parse(JSON.stringify(preset.inventory)) : [],
    equipment: preset.equipment ? JSON.parse(JSON.stringify(preset.equipment)) : (window.__bg3UiHelpers ? window.__bg3UiHelpers.createEmptyEquipment() : {}),
    ac_override: normClientAcOverride(preset.ac_override ?? preset.acOverride),
    item_ability_uses: preset.item_ability_uses ? JSON.parse(JSON.stringify(preset.item_ability_uses)) : {},
    ...(rxPrefs && typeof rxPrefs === 'object' ? { reaction_preferences: JSON.parse(JSON.stringify(rxPrefs)) } : {}),
    hasDarkness: Boolean(preset.hasDarkness),
    darkness: preset.darkness || 0,
    maxDarkness: preset.maxDarkness || 100,
    objectType: preset.objectType || preset.object_type || 'creature',
    objectConfig: (preset.objectConfig || preset.object_config) ? JSON.parse(JSON.stringify(preset.objectConfig || preset.object_config)) : null
  };

  socket.emit('createMarker', payload);

  const addMsg = `🚀 <strong>"${escapeHtml(payload.name)}"</strong> haritaya eklendi!`;
  if (window.__webdnd_toast?.show) {
    window.__webdnd_toast.show(addMsg, { variant: 'success', category: 'save', groupKey: 'marker_spawn', html: true, durationMs: 2500 });
  }
}

function activateTokenPlacementMode(preset) {
  pendingPlacementPreset = preset;
  const indicator = document.getElementById('spawner-placement-indicator');
  const textEl = document.getElementById('placement-indicator-text');
  const mapContainer = document.getElementById('game-map');

  if (indicator) indicator.classList.remove('hidden');
  if (textEl) textEl.textContent = `🎯 "${preset.name}" seçildi. Haritada istediğiniz yere tıklayın!`;
  if (mapContainer) mapContainer.classList.add('cursor-placement-mode');
}

function cancelTokenPlacementMode() {
  pendingPlacementPreset = null;
  const indicator = document.getElementById('spawner-placement-indicator');
  const mapContainer = document.getElementById('game-map');
  if (indicator) indicator.classList.add('hidden');
  if (mapContainer) mapContainer.classList.remove('cursor-placement-mode');
}

window.__spawnTokenFromPreset = spawnTokenFromPreset;
window.__activateTokenPlacementMode = activateTokenPlacementMode;

// Arama & İptal Dinleyicileri
document.addEventListener('DOMContentLoaded', () => {
  const searchInput = document.getElementById('quick-preset-search');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      renderQuickPresetShelf(currentTokenPresets, e.target.value);
    });
  }
  const cancelBtn = document.getElementById('btn-cancel-placement');
  if (cancelBtn) {
    cancelBtn.addEventListener('click', cancelTokenPlacementMode);
  }
});

function applyTokenPresetToForm(preset) {
  if (!preset) return;

  const nameEl = document.getElementById('dm-marker-name');
  if (nameEl) nameEl.value = preset.name || '';

  const imgEl = document.getElementById('dm-marker-img');
  if (imgEl) imgEl.value = preset.imgUrl || '';

  const colorEl = document.getElementById('dm-marker-color');
  if (colorEl) colorEl.value = preset.color || '#f1c40f';

  const hpEl = document.getElementById('dm-marker-hp');
  if (hpEl) hpEl.value = preset.hp != null ? preset.hp : '';

  const maxHpEl = document.getElementById('dm-marker-max-hp');
  if (maxHpEl) maxHpEl.value = preset.maxHp != null ? preset.maxHp : '';

  const sizeEl = document.getElementById('dm-marker-size');
  if (sizeEl) sizeEl.value = preset.size || 50;

  const acEl = document.getElementById('dm-marker-ac');
  if (acEl) acEl.value = preset.ac != null ? preset.ac : 10;

  const acBonusEl = document.getElementById('dm-marker-ac-bonus');
  if (acBonusEl) acBonusEl.value = (preset.acBonus != null ? preset.acBonus : (preset.ac_bonus != null ? preset.ac_bonus : 0));
  const visionPresetEl = document.getElementById('dm-marker-vision-range');
  if (visionPresetEl) visionPresetEl.value = preset.visionRange ?? preset.vision_range ?? 6;

  const setTextVal = (id, val, def) => {
    const el = document.getElementById(id);
    if (el) el.value = val != null ? val : def;
  };
  setTextVal('dm-marker-level', preset.level, 1);
  setTextVal('dm-marker-cr', preset.challengeRating ?? preset.challenge_rating, '1');
  setTextVal('dm-marker-race', preset.race, 'Humanoid');
  setTextVal('dm-marker-class', preset.className ?? preset.class_name, 'Creature');
  setTextVal('dm-marker-temp-hp', preset.tempHp ?? preset.temp_hp, 0);
  setTextVal('dm-marker-speed', preset.speed, 30);
  setTextVal('dm-marker-init-bonus', preset.initiativeBonus ?? preset.initiative_bonus, 0);
  setTextVal('dm-marker-dm-notes', preset.dmNotes ?? preset.dm_notes, '');
  setTextVal('dm-marker-max-actions', preset.max_actions ?? preset.maxActions, 1);
  setTextVal('dm-marker-max-bonus-actions', preset.max_bonus_actions ?? preset.maxBonusActions, 1);
  setTextVal('dm-marker-max-reactions', preset.max_reactions ?? preset.maxReactions, 1);
  setTextVal('dm-marker-extra-attacks', preset.extra_attacks ?? preset.extraAttacks, 1);
  const presetCaOverrides = preset.common_action_overrides ?? preset.commonActionOverrides ?? {};
  const createCunningEl = document.getElementById('dm-marker-cunning-action');
  if (createCunningEl) {
    createCunningEl.checked = presetCaOverrides.dash === 'bonus_action' && presetCaOverrides.disengage === 'bonus_action' && presetCaOverrides.hide === 'bonus_action';
  }
  const createUsesDsEl = document.getElementById('dm-marker-uses-death-saves');
  if (createUsesDsEl) {
    createUsesDsEl.checked = Boolean(preset.uses_death_saves ?? preset.usesDeathSaves);
  }

  const spellAbEl = document.getElementById('dm-marker-spell-ability');
  if (spellAbEl) {
    const ab = String(preset.spellcastingAbility ?? preset.spellcasting_ability ?? 'none').toLowerCase();
    spellAbEl.value = (ab === 'int' || ab === 'wis' || ab === 'cha') ? ab : 'none';
  }

  // Statlar
  const setNum = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.value = val != null ? val : 10;
  };
  const stats = preset.stats || {};
  const chaScore = stats.cha ?? stats.chr ?? 10;
  const chaBonus = stats.cha_bonus ?? stats.chr_bonus ?? 0;
  setNum('dm-marker-str', stats.str != null ? stats.str : 10);
  setNum('dm-marker-str-bonus', stats.str_bonus != null ? stats.str_bonus : 0);
  setNum('dm-marker-dex', stats.dex != null ? stats.dex : 10);
  setNum('dm-marker-dex-bonus', stats.dex_bonus != null ? stats.dex_bonus : 0);
  setNum('dm-marker-int', stats.int != null ? stats.int : 10);
  setNum('dm-marker-int-bonus', stats.int_bonus != null ? stats.int_bonus : 0);
  setNum('dm-marker-con', stats.con != null ? stats.con : 10);
  setNum('dm-marker-con-bonus', stats.con_bonus != null ? stats.con_bonus : 0);
  setNum('dm-marker-wis', stats.wis != null ? stats.wis : 10);
  setNum('dm-marker-wis-bonus', stats.wis_bonus != null ? stats.wis_bonus : 0);
  setNum('dm-marker-chr', chaScore);
  setNum('dm-marker-chr-bonus', chaBonus);

  const bg3H = window.__bg3UiHelpers;
  if (bg3H) {
    bg3H.writeSaveProficiencies('dm-marker', preset.savingThrowProficiencies ?? preset.saving_throw_proficiencies ?? []);
    bg3H.renderBg3DefenseGrid('dm-marker-defenses-grid', preset);
    bg3H.syncCellSizePills('#dm-marker-size-presets', preset.size || 50);
    bg3H.updateBg3StatBadgesAndPreview({
      statPrefix: 'dm-marker',
      levelId: 'dm-marker-level',
      initBonusId: 'dm-marker-init-bonus',
      spellAbilityId: 'dm-marker-spell-ability',
      previewId: 'dm-marker-bg3-preview'
    });
  }

  // Kenan Modu Karanlık
  const hasDarknessCb = document.getElementById('dm-marker-has-darkness');
  const darknessInputsWrap = document.getElementById('dm-marker-darkness-inputs');
  if (hasDarknessCb) {
    hasDarknessCb.checked = Boolean(preset.hasDarkness);
    if (darknessInputsWrap) {
      darknessInputsWrap.classList.toggle('hidden', !preset.hasDarkness);
    }
  }
  const darknessEl = document.getElementById('dm-marker-darkness');
  if (darknessEl) darknessEl.value = preset.darkness != null ? preset.darkness : 0;
  const maxDarknessEl = document.getElementById('dm-marker-max-darkness');
  if (maxDarknessEl) maxDarknessEl.value = preset.maxDarkness != null ? preset.maxDarkness : 100;

  // Cansız Obje Ayarları
  const typeSelect = document.getElementById('dm-marker-type');
  if (typeSelect) {
    typeSelect.value = preset.objectType || 'creature';
    typeSelect.dispatchEvent(new Event('change'));
  }
  if (preset.objectConfig) {
    const cfg = preset.objectConfig;
    const rEl = document.getElementById('dm-marker-obj-radius');
    if (rEl && cfg.radius != null) rEl.value = cfg.radius;
    const dEl = document.getElementById('dm-marker-obj-damage');
    if (dEl && cfg.damage != null) dEl.value = cfg.damage;
    const dtEl = document.getElementById('dm-marker-obj-damage-type');
    if (dtEl && cfg.damageType) dtEl.value = cfg.damageType;
    const fEl = document.getElementById('dm-marker-obj-target-filter');
    if (fEl && cfg.targetFilter) fEl.value = cfg.targetFilter;
    const desEl = document.getElementById('dm-marker-obj-destroy');
    if (desEl) desEl.checked = cfg.destroyOnExplode !== false;
    const tmEl = document.getElementById('dm-marker-obj-timing');
    if (tmEl && cfg.triggerTiming) tmEl.value = cfg.triggerTiming;

    // Spawner alanları
    const spPreset = document.getElementById('dm-marker-obj-spawner-preset');
    if (spPreset && cfg.spawnPresetId) spPreset.value = cfg.spawnPresetId;
    const spCount = document.getElementById('dm-marker-obj-spawner-count');
    if (spCount && cfg.spawnCount != null) spCount.value = cfg.spawnCount;
    const spRadius = document.getElementById('dm-marker-obj-spawner-radius');
    if (spRadius && cfg.spawnRadius != null) spRadius.value = cfg.spawnRadius;
    const spTiming = document.getElementById('dm-marker-obj-spawner-timing');
    if (spTiming && cfg.spawnTiming) spTiming.value = cfg.spawnTiming;
    const spDes = document.getElementById('dm-marker-obj-spawner-destroy');
    if (spDes) spDes.checked = cfg.destroyOnBreak !== false;

    // Terrain alanları
    const terrDur = document.getElementById('dm-marker-obj-terrain-duration');
    if (terrDur && cfg.duration != null) terrDur.value = cfg.duration;
    const terrTheme = document.getElementById('dm-marker-obj-terrain-theme');
    if (terrTheme && cfg.theme) terrTheme.value = cfg.theme;
    if (Array.isArray(cfg.points)) {
      window.__webdnd_pendingTerrainPoints = [...cfg.points];
      const ptsCount = document.getElementById('dm-marker-terrain-points-count');
      const statusWrap = document.getElementById('dm-marker-terrain-drawn-status');
      if (ptsCount && statusWrap) {
        ptsCount.textContent = cfg.points.length;
        statusWrap.style.display = 'block';
      }
    }

    if (Array.isArray(cfg.statusEffects) && typeof createObjSelectedEffects !== 'undefined') {
      createObjSelectedEffects = [...cfg.statusEffects];
      if (typeof renderCreateObjSelectedEffects === 'function') {
        renderCreateObjSelectedEffects();
      }
    }
  }

  // Atanmış Saldırılar
  const assignedList = Array.isArray(preset.assignedAttacks) ? preset.assignedAttacks : [];
  const assignedSet = new Set(assignedList);
  const attackCbs = document.querySelectorAll('#dm-create-token-attacks-list input[type="checkbox"]');
  attackCbs.forEach(cb => {
    cb.checked = assignedSet.has(cb.value);
  });

  if (bg3H) {
    dmMarkerCreateEquipState = {
      inventory: bg3H.normalizeInventory(preset.inventory),
      equipment: bg3H.normalizeEquipment(preset.equipment),
      ac_override: normClientAcOverride(preset.ac_override ?? preset.acOverride),
      item_ability_uses: preset.item_ability_uses ? JSON.parse(JSON.stringify(preset.item_ability_uses)) : {},
      _warnings: []
    };
    mountDmMarkerCreateEquipWidget();
  }
}

function setupTokenPresetControls() {
  const select = document.getElementById('dm-token-preset-select');
  const delBtn = document.getElementById('btn-delete-token-preset');
  const saveBtn = document.getElementById('btn-save-token-preset');

  if (select && !select._bound) {
    select._bound = true;
    select.addEventListener('change', () => {
      const presetId = select.value;
      if (!presetId) {
        if (delBtn) delBtn.style.display = 'none';
        return;
      }
      const preset = currentTokenPresets.find(p => p.id === presetId);
      if (preset) {
        applyTokenPresetToForm(preset);
        if (delBtn) delBtn.style.display = 'inline-flex';
      }
    });
  }

  if (delBtn && !delBtn._bound) {
    delBtn._bound = true;
    delBtn.addEventListener('click', () => {
      const presetId = select ? select.value : '';
      if (!presetId) return;
      const preset = currentTokenPresets.find(p => p.id === presetId);
      const name = preset ? preset.name : 'Bu şemayı';
      if (confirm(`"${name}" şablonunu kalıcı olarak silmek istediğinize emin misiniz?`)) {
        socket.emit('deleteTokenPreset', presetId);
        if (select) select.value = '';
        delBtn.style.display = 'none';
      }
    });
  }

  if (saveBtn && !saveBtn._bound) {
    saveBtn._bound = true;
    saveBtn.addEventListener('click', () => {
      const nameEl = document.getElementById('dm-marker-name');
      let name = (nameEl ? nameEl.value : '').trim();

      if (!name) {
        name = prompt('Lütfen bu şema için bir isim girin (Örn: Goblin Okçu):', 'Yeni Şema');
        if (!name || !name.trim()) return;
        name = name.trim();
        if (nameEl) nameEl.value = name;
      }

      // Mevcut seçili şema var mı?
      const selectedId = select ? select.value : '';
      const existingPreset = currentTokenPresets.find(p => p.id === selectedId);
      let presetId = null;

      if (existingPreset && existingPreset.name === name) {
        presetId = existingPreset.id;
      } else {
        presetId = 'tp_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
      }

      const colorEl = document.getElementById('dm-marker-color');
      const imgEl = document.getElementById('dm-marker-img');
      const hpEl = document.getElementById('dm-marker-hp');
      const maxHpEl = document.getElementById('dm-marker-max-hp');
      const sizeEl = document.getElementById('dm-marker-size');
      const acEl = document.getElementById('dm-marker-ac');
      const acBonusEl = document.getElementById('dm-marker-ac-bonus');
      const visionEl = document.getElementById('dm-marker-vision-range');

      const color = colorEl ? colorEl.value : '#f1c40f';
      const imgUrl = imgEl ? imgEl.value.trim() : '';
      const hp = hpEl && hpEl.value !== '' ? parseInt(hpEl.value) : null;
      const maxHp = maxHpEl && maxHpEl.value !== '' ? parseInt(maxHpEl.value) : null;
      const size = sizeEl && sizeEl.value !== '' ? parseInt(sizeEl.value) : 50;
      const ac = acEl && acEl.value !== '' ? parseInt(acEl.value) : 10;
      const acBonus = acBonusEl && acBonusEl.value !== '' ? parseInt(acBonusEl.value) : 0;
      const visionRange = Math.max(1, Math.min(60, parseInt(visionEl?.value, 10) || 6));
      const level = Math.max(1, Math.min(30, parseInt(document.getElementById('dm-marker-level')?.value, 10) || 1));
      const challengeRating = (document.getElementById('dm-marker-cr')?.value || '1').trim();
      const race = (document.getElementById('dm-marker-race')?.value || 'Humanoid').trim();
      const className = (document.getElementById('dm-marker-class')?.value || 'Creature').trim();
      const tempHp = Math.max(0, parseInt(document.getElementById('dm-marker-temp-hp')?.value, 10) || 0);
      const speed = Math.max(0, parseInt(document.getElementById('dm-marker-speed')?.value, 10) || 30);
      const initiativeBonus = parseInt(document.getElementById('dm-marker-init-bonus')?.value, 10) || 0;
      const parseIntClamp = (id, def, min, max) => {
        const raw = document.getElementById(id)?.value;
        if (raw === undefined || raw === null || raw === '') return def;
        const n = parseInt(raw, 10);
        return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : def;
      };
      const max_actions = parseIntClamp('dm-marker-max-actions', 1, 0, 10);
      const max_bonus_actions = parseIntClamp('dm-marker-max-bonus-actions', 1, 0, 10);
      const max_reactions = parseIntClamp('dm-marker-max-reactions', 1, 0, 10);
      const extra_attacks = parseIntClamp('dm-marker-extra-attacks', 1, 1, 10);
      const common_action_overrides = document.getElementById('dm-marker-cunning-action')?.checked
        ? { dash: 'bonus_action', disengage: 'bonus_action', hide: 'bonus_action' }
        : {};
      const spellcastingAbility = document.getElementById('dm-marker-spell-ability')?.value || 'none';
      const dmNotes = (document.getElementById('dm-marker-dm-notes')?.value || '').trim();
      const bg3H = window.__bg3UiHelpers;
      const savingThrowProficiencies = bg3H ? bg3H.readSaveProficiencies('dm-marker') : [];
      const defGrid = bg3H ? bg3H.readBg3DefenseGrid('dm-marker-defenses-grid') : { resistances: [], vulnerabilities: [], immunities: [] };

      const getNum = (id, def = 0) => { const el = document.getElementById(id); return el && el.value !== '' ? parseInt(el.value, 10) : def; };
      const chaVal = getNum('dm-marker-chr', 10);
      const chaBonusVal = getNum('dm-marker-chr-bonus', 0);
      const stats = {
        str:       getNum('dm-marker-str', 10),
        str_bonus: getNum('dm-marker-str-bonus', 0),
        dex:       getNum('dm-marker-dex', 10),
        dex_bonus: getNum('dm-marker-dex-bonus', 0),
        int:       getNum('dm-marker-int', 10),
        int_bonus: getNum('dm-marker-int-bonus', 0),
        con:       getNum('dm-marker-con', 10),
        con_bonus: getNum('dm-marker-con-bonus', 0),
        wis:       getNum('dm-marker-wis', 10),
        wis_bonus: getNum('dm-marker-wis-bonus', 0),
        cha:       chaVal,
        cha_bonus: chaBonusVal,
        chr:       chaVal,
        chr_bonus: chaBonusVal
      };

      const hasDarknessCb = document.getElementById('dm-marker-has-darkness');
      const hasDarkness = Boolean(hasDarknessCb && hasDarknessCb.checked);
      const darknessEl = document.getElementById('dm-marker-darkness');
      const maxDarknessEl = document.getElementById('dm-marker-max-darkness');
      const darkness = darknessEl && darknessEl.value !== '' ? parseInt(darknessEl.value) : 0;
      const maxDarkness = maxDarknessEl && maxDarknessEl.value !== '' ? parseInt(maxDarknessEl.value) : 100;

      const createAttacksCbs = document.querySelectorAll('#dm-create-token-attacks-list input[type="checkbox"]:checked');
      const assignedAttacks = Array.from(createAttacksCbs).map(cb => cb.value);

      const objectType = document.getElementById('dm-marker-type')?.value || 'creature';
      let objectConfig = null;
      if (objectType !== 'creature') {
        const getObjNum = (id, def) => { const el = document.getElementById(id); return el && el.value !== '' ? parseInt(el.value) : def; };
        if (objectType === 'spawner') {
          objectConfig = {
            spawnPresetId: document.getElementById('dm-marker-obj-spawner-preset')?.value || '',
            spawnCount: Math.max(1, Math.min(10, getObjNum('dm-marker-obj-spawner-count', 1))),
            spawnRadius: Math.max(40, Math.min(500, getObjNum('dm-marker-obj-spawner-radius', 85))),
            spawnTiming: document.getElementById('dm-marker-obj-spawner-timing')?.value || 'turn',
            destroyOnBreak: Boolean(document.getElementById('dm-marker-obj-spawner-destroy')?.checked),
            totalSpawnedSoFar: 0
          };
        } else if (objectType === 'terrain') {
          const durationVal = Math.max(0, Math.min(100, getObjNum('dm-marker-obj-terrain-duration', 3)));
          const themeVal = document.getElementById('dm-marker-obj-terrain-theme')?.value || 'fire';
          const resolvedSt = window.WebDndSurfaces?.resolveSurfaceType?.({ theme: themeVal, surfaceType: themeVal }) || themeVal;
          objectConfig = {
            surfaceType: resolvedSt,
            duration: durationVal,
            durationRounds: durationVal,
            remainingDuration: durationVal,
            remainingRounds: durationVal,
            theme: themeVal,
            damage: getObjNum('dm-marker-obj-damage', 0),
            damageType: document.getElementById('dm-marker-obj-damage-type')?.value || 'fire',
            targetFilter: document.getElementById('dm-marker-obj-target-filter')?.value || 'all',
            triggerTiming: document.getElementById('dm-marker-obj-timing')?.value || 'turn',
            statusEffects: Array.isArray(createObjSelectedEffects) ? [...createObjSelectedEffects] : [],
            points: window.__webdnd_pendingTerrainPoints || null
          };
        } else {
          objectConfig = {
            radius: getObjNum('dm-marker-obj-radius', objectType === 'explosive' ? 120 : 150),
            damage: getObjNum('dm-marker-obj-damage', 0),
            damageType: document.getElementById('dm-marker-obj-damage-type')?.value || (objectType === 'explosive' ? 'fire' : 'necrotic'),
            targetFilter: document.getElementById('dm-marker-obj-target-filter')?.value || 'all',
            destroyOnExplode: Boolean(document.getElementById('dm-marker-obj-destroy')?.checked),
            triggerTiming: document.getElementById('dm-marker-obj-timing')?.value || 'turn',
            statusEffects: Array.isArray(createObjSelectedEffects) ? [...createObjSelectedEffects] : []
          };
        }
      }

      const presetData = {
        id: presetId,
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
        acBonus,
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
        uses_death_saves: Boolean(document.getElementById('dm-marker-uses-death-saves')?.checked),
        savingThrowProficiencies,
        resistances: defGrid.resistances,
        vulnerabilities: defGrid.vulnerabilities,
        immunities: defGrid.immunities,
        spellcastingAbility,
        dmNotes,
        stats,
        hasDarkness,
        darkness,
        maxDarkness,
        assignedAttacks,
        inventory: JSON.parse(JSON.stringify(dmMarkerCreateEquipState.inventory || [])),
        equipment: JSON.parse(JSON.stringify(dmMarkerCreateEquipState.equipment || {})),
        ac_override: normClientAcOverride(dmMarkerCreateEquipState.ac_override),
        objectType,
        objectConfig
      };

      socket.emit('saveTokenPreset', presetData);

      // Toast bildirim göster
      const saveMsg = `💾 <strong>"${escapeHtml(name)}"</strong> şeması başarıyla kaydedildi!`;
      if (window.__webdnd_toast?.show) {
        window.__webdnd_toast.show(saveMsg, { variant: 'success', category: 'save', groupKey: 'preset_save', html: true, durationMs: 2800 });
      }
    });
  }
}

// Sayfa ilk yüklendiğinde kontrolleri bağla
setupTokenPresetControls();

(function initBg3MarkerCreateControls() {
  const bg3H = window.__bg3UiHelpers;
  if (!bg3H) return;

  bg3H.renderBg3DefenseGrid('dm-marker-defenses-grid', {});
  bg3H.wireBg3StatInputsAndPreview({
    statPrefix: 'dm-marker',
    levelId: 'dm-marker-level',
    initBonusId: 'dm-marker-init-bonus',
    spellAbilityId: 'dm-marker-spell-ability',
    previewId: 'dm-marker-bg3-preview'
  });
  mountDmMarkerCreateEquipWidget();
  ['dm-marker-str', 'dm-marker-str-bonus', 'dm-marker-dex', 'dm-marker-dex-bonus', 'dm-marker-ac-bonus'].forEach(id => {
    const inp = document.getElementById(id);
    if (inp) {
      inp.addEventListener('input', () => mountDmMarkerCreateEquipWidget());
    }
  });

  // Cell Size pills -> #dm-marker-size sync
  document.querySelectorAll('#dm-marker-size-presets .dm-size-pill').forEach(pill => {
    pill.addEventListener('click', () => {
      const sz = parseInt(pill.dataset.size, 10) || 50;
      const sizeEl = document.getElementById('dm-marker-size');
      if (sizeEl) sizeEl.value = sz;
      bg3H.syncCellSizePills('#dm-marker-size-presets', sz);
    });
  });
  const markerSizeEl = document.getElementById('dm-marker-size');
  if (markerSizeEl) {
    markerSizeEl.addEventListener('input', () => {
      bg3H.syncCellSizePills('#dm-marker-size-presets', markerSizeEl.value);
    });
  }

  // Quick Stat Rollers (4d6 Drop Lowest / Standard Array)
  const rollBtn = document.getElementById('btn-dm-marker-roll-stats');
  if (rollBtn) {
    rollBtn.addEventListener('click', () => {
      const r4 = () => {
        const d = [1, 2, 3, 4].map(() => Math.floor(Math.random() * 6) + 1).sort((a, b) => a - b);
        return d[1] + d[2] + d[3];
      };
      ['str', 'dex', 'con', 'int', 'wis', 'chr'].forEach(k => {
        const el = document.getElementById(`dm-marker-${k}`);
        if (el) el.value = r4();
      });
      bg3H.updateBg3StatBadgesAndPreview({
        statPrefix: 'dm-marker',
        levelId: 'dm-marker-level',
        initBonusId: 'dm-marker-init-bonus',
        spellAbilityId: 'dm-marker-spell-ability',
        previewId: 'dm-marker-bg3-preview'
      });
    });
  }

  const stdBtn = document.getElementById('btn-dm-marker-std-array');
  if (stdBtn) {
    stdBtn.addEventListener('click', () => {
      const std = { str: 15, dex: 14, con: 13, int: 12, wis: 10, chr: 8 };
      Object.entries(std).forEach(([k, v]) => {
        const el = document.getElementById(`dm-marker-${k}`);
        if (el) el.value = v;
      });
      bg3H.updateBg3StatBadgesAndPreview({
        statPrefix: 'dm-marker',
        levelId: 'dm-marker-level',
        initBonusId: 'dm-marker-init-bonus',
        spellAbilityId: 'dm-marker-spell-ability',
        previewId: 'dm-marker-bg3-preview'
      });
    });
  }
})();

// ============================================================
// CANSIZ OBJELER (INANIMATE OBJECTS) İSTEMCİ YÖNETİMİ
// ============================================================

const objectMapRings = {}; // markerId -> { auraRingEl, hazardRingEl }
let createObjSelectedEffects = [];
let editObjSelectedEffects = [];

/**
 * Cansız nesnelerin durum efekti çiplerini render eder.
 */
function renderObjSelectedEffects(containerEl, effectsArray) {
  if (!containerEl) return;
  containerEl.innerHTML = '';
  if (!effectsArray || effectsArray.length === 0) {
    containerEl.innerHTML = '<span style="font-size:10px; color:#64748b; font-style:italic;">Seçili durum efekti yok.</span>';
    return;
  }
  effectsArray.forEach((eff, idx) => {
    const chip = document.createElement('span');
    chip.className = 'status-target-chip';
    const durText = eff.duration != null ? `${eff.duration}T` : '∞';
    chip.innerHTML = `
      <span>${eff.icon || '✨'}</span>
      <strong>${escapeHtml(eff.name || 'Efekt')}</strong>
      <span style="font-size:10px; opacity:0.8;">(${durText})</span>
      <span class="chip-del-btn" title="Kaldır">✕</span>
    `;
    chip.querySelector('.chip-del-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      effectsArray.splice(idx, 1);
      renderObjSelectedEffects(containerEl, effectsArray);
    });
    containerEl.appendChild(chip);
  });
}

/**
 * Harita üzerindeki menzil halkalarını (Aura ve Patlama Tehlike Halkaları) günceller.
 */
function updateObjectMapRings(tokenId, x, y, size, objectType, objectConfig) {
  if (!gameMap) return;

  const currentCenter = {
    x: (x || 0) + (size || 50) / 2,
    y: (y || 0) + (size || 50) / 2
  };

  let ringData = objectMapRings[tokenId];
  if (!ringData) {
    ringData = { auraRingEl: null, hazardRingEl: null, spawnerRingEl: null };
    objectMapRings[tokenId] = ringData;
  }

  const radius = objectConfig?.radius || (objectType === 'explosive' ? 120 : (objectType === 'spawner' ? (objectConfig?.spawnRadius || 85) : 150));
  const diameter = radius * 2;

  // 1. Aura Totem Halkası (Sürekli görünür, mistik dönen daire)
  if (objectType === 'aura') {
    if (!ringData.auraRingEl) {
      ringData.auraRingEl = document.createElement('div');
      ringData.auraRingEl.className = 'token-aura-ring';
      ringData.auraRingEl.dataset.forToken = tokenId;
      gameMap.appendChild(ringData.auraRingEl);
    }
    ringData.auraRingEl.style.width = diameter + 'px';
    ringData.auraRingEl.style.height = diameter + 'px';
    ringData.auraRingEl.style.left = currentCenter.x + 'px';
    ringData.auraRingEl.style.top = currentCenter.y + 'px';
  } else if (ringData.auraRingEl) {
    ringData.auraRingEl.remove();
    ringData.auraRingEl = null;
  }

  // 2. Patlayıcı Tehlike Halkası (Hover ve hedef seçiminde görünür)
  if (objectType === 'explosive') {
    if (!ringData.hazardRingEl) {
      ringData.hazardRingEl = document.createElement('div');
      ringData.hazardRingEl.className = 'token-hazard-ring';
      ringData.hazardRingEl.dataset.forToken = tokenId;
      gameMap.appendChild(ringData.hazardRingEl);
    }
    ringData.hazardRingEl.style.width = diameter + 'px';
    ringData.hazardRingEl.style.height = diameter + 'px';
    ringData.hazardRingEl.style.left = currentCenter.x + 'px';
    ringData.hazardRingEl.style.top = currentCenter.y + 'px';
  } else if (ringData.hazardRingEl) {
    ringData.hazardRingEl.remove();
    ringData.hazardRingEl = null;
  }

  // 3. Spawner Çağırıcı Halkası (Sürekli görünür, zümrüt mistik rünik daire)
  if (objectType === 'spawner') {
    if (!ringData.spawnerRingEl) {
      ringData.spawnerRingEl = document.createElement('div');
      ringData.spawnerRingEl.className = 'token-spawner-ring';
      ringData.spawnerRingEl.dataset.forToken = tokenId;
      gameMap.appendChild(ringData.spawnerRingEl);
    }
    ringData.spawnerRingEl.style.width = diameter + 'px';
    ringData.spawnerRingEl.style.height = diameter + 'px';
    ringData.spawnerRingEl.style.left = currentCenter.x + 'px';
    ringData.spawnerRingEl.style.top = currentCenter.y + 'px';
  } else if (ringData.spawnerRingEl) {
    ringData.spawnerRingEl.remove();
    ringData.spawnerRingEl = null;
  }
}

/**
 * Haritadaki halkaları temizler.
 */
function removeObjectMapRings(tokenId) {
  if (objectMapRings[tokenId]) {
    if (objectMapRings[tokenId].auraRingEl) {
      objectMapRings[tokenId].auraRingEl.remove();
    }
    if (objectMapRings[tokenId].hazardRingEl) {
      objectMapRings[tokenId].hazardRingEl.remove();
    }
    if (objectMapRings[tokenId].spawnerRingEl) {
      objectMapRings[tokenId].spawnerRingEl.remove();
    }
    delete objectMapRings[tokenId];
  }
  if (typeof removeDeclarativeAuraRings === 'function') {
    removeDeclarativeAuraRings(tokenId);
  }
}

const declarativeAuraRingEls = {};

function removeDeclarativeAuraRings(tokenId) {
  if (!tokenId) return;
  const list = declarativeAuraRingEls[tokenId];
  if (Array.isArray(list)) {
    list.forEach(el => { if (el && el.remove) el.remove(); });
  }
  delete declarativeAuraRingEls[tokenId];
  if (gameMap) {
    gameMap.querySelectorAll(`.token-declarative-aura-ring[data-aura-owner="${CSS?.escape ? CSS.escape(String(tokenId)) : String(tokenId)}"]`).forEach(el => el.remove());
  }
}

/**
 * Token üzerindeki eşya/yetenek kaynaklı 3D çevre auralarını ince, metinsiz halka olarak çizer.
 * Fog of War anti-spoiler: Oyuncu görünümünde gizli/görünmeyen tokenların aura halkası çizilmez.
 */
function updateDeclarativeAuraRings(tokenId, x, y, size, activeAuras) {
  if (!gameMap || !tokenId) return;
  removeDeclarativeAuraRings(tokenId);
  const auras = Array.isArray(activeAuras) ? activeAuras : [];
  if (auras.length === 0) return;

  const isDmRole = typeof role !== 'undefined' && role === 'dm';
  const ownerEl = (typeof tokens !== 'undefined' && tokens[tokenId])
    ? tokens[tokenId]
    : gameMap.querySelector(`.token[data-id="${String(tokenId)}"]`);
  if (!isDmRole && ownerEl) {
    if (
      ownerEl.style.display === 'none' ||
      ownerEl.style.opacity === '0' ||
      ownerEl.classList.contains('fog-hidden') ||
      ownerEl.classList.contains('token-fog-hidden')
    ) {
      return;
    }
  }

  const gridSize = (typeof window !== 'undefined' && window.__webdnd_grid?.getGridSize)
    ? (Number(window.__webdnd_grid.getGridSize()) || 50)
    : 50;
  const sz = Number(size) || (ownerEl ? ownerEl.offsetWidth : 50) || gridSize;
  const cx = (Number(x) || 0) + sz / 2;
  const cy = (Number(y) || 0) + sz / 2;
  const created = [];

  auras.forEach(aura => {
    if (!aura || typeof aura !== 'object') return;
    const radCells = Math.max(0.5, Number(aura.radiusCells) || 1.5);
    const diameter = radCells * 2 * gridSize;
    const color = aura.visualColor || '#38bdf8';
    const el = document.createElement('div');
    el.className = 'token-declarative-aura-ring';
    el.dataset.auraOwner = String(tokenId);
    el.style.setProperty('--aura-color', color);
    el.style.borderColor = color;
    el.style.width = `${diameter}px`;
    el.style.height = `${diameter}px`;
    el.style.left = `${cx}px`;
    el.style.top = `${cy}px`;
    gameMap.appendChild(el);
    created.push(el);
  });

  if (created.length > 0) {
    declarativeAuraRingEls[tokenId] = created;
  }
}

if (typeof window !== 'undefined') {
  window.updateDeclarativeAuraRings = updateDeclarativeAuraRings;
  window.removeDeclarativeAuraRings = removeDeclarativeAuraRings;
}

/**
 * Token DOM elemanına nesneye özgü sınıfları, rozetleri ve harita halkalarını uygular.
 */
function updateTokenObjectVisuals(t, data) {
  if (!t || !data) return;

  let badgeEl = t.querySelector('.token-object-badge');

  if (data.isMarker && data.objectType === 'explosive') {
    t.classList.add('token-object', 'token-object-explosive');
    t.classList.remove('token-object-aura', 'token-object-spawner');
    if (!badgeEl) {
      badgeEl = document.createElement('span');
      badgeEl.className = 'token-object-badge badge-explosive';
      t.appendChild(badgeEl);
    }
    badgeEl.className = 'token-object-badge badge-explosive';
    badgeEl.textContent = '💣';
    badgeEl.title = 'Patlayıcı Nesne';
  } else if (data.isMarker && data.objectType === 'aura') {
    t.classList.add('token-object', 'token-object-aura');
    t.classList.remove('token-object-explosive', 'token-object-spawner');
    if (!badgeEl) {
      badgeEl = document.createElement('span');
      badgeEl.className = 'token-object-badge badge-aura';
      t.appendChild(badgeEl);
    }
    badgeEl.className = 'token-object-badge badge-aura';
    badgeEl.textContent = '🔮';
    badgeEl.title = 'Aura / Totem Nesnesi';
  } else if (data.isMarker && data.objectType === 'spawner') {
    t.classList.add('token-object', 'token-object-spawner');
    t.classList.remove('token-object-explosive', 'token-object-aura');
    if (!badgeEl) {
      badgeEl = document.createElement('span');
      badgeEl.className = 'token-object-badge badge-spawner';
      t.appendChild(badgeEl);
    }
    badgeEl.className = 'token-object-badge badge-spawner';
    badgeEl.textContent = '🌀';
    badgeEl.title = 'Çağırıcı / Yuva';
  } else if (data.isMarker && data.objectType === 'terrain') {
    t.classList.add('token-object', 'token-object-terrain');
    t.classList.remove('token-object-explosive', 'token-object-aura', 'token-object-spawner');
    if (badgeEl) badgeEl.remove();
  } else {
    t.classList.remove('token-object', 'token-object-explosive', 'token-object-aura', 'token-object-spawner', 'token-object-terrain');
    if (badgeEl) badgeEl.remove();
  }

  // Harita menzil halkalarını güncelle
  const x = parseFloat(t.style.left) || data.x || 0;
  const y = parseFloat(t.style.top) || data.y || 0;
  const size = data.size || 50;
  if (data.isMarker && (data.objectType === 'explosive' || data.objectType === 'aura' || data.objectType === 'spawner')) {
    updateObjectMapRings(data.id, x, y, size, data.objectType, data.objectConfig);
  } else {
    removeObjectMapRings(data.id);
  }
  if (Array.isArray(data.activeAuras) && data.activeAuras.length > 0) {
    updateDeclarativeAuraRings(data.id, x, y, size, data.activeAuras);
  } else {
    removeDeclarativeAuraRings(data.id);
  }
}

/**
 * Cansız nesne form kontrollerini ve etkileşim dinleyicilerini bağlar.
 */
function setupObjectTypeControls() {
  const createTypeSelect = document.getElementById('dm-marker-type');
  const createObjConfigWrap = document.getElementById('dm-marker-object-config-wrap');
  const createDestroyRow = document.getElementById('dm-marker-obj-destroy-row');
  const createTimingRow = document.getElementById('dm-marker-obj-timing-row');
  const createBadgeTitle = document.getElementById('dm-marker-object-badge-title');
  const createSpawnerSection = document.getElementById('dm-marker-obj-spawner-section');
  const createTerrainSection = document.getElementById('dm-marker-obj-terrain-section');

  const updateCreateUI = (val) => {
    if (!createObjConfigWrap) return;
    if (val === 'explosive') {
      createObjConfigWrap.classList.remove('hidden');
      if (createDestroyRow) createDestroyRow.classList.remove('hidden');
      if (createTimingRow) createTimingRow.classList.add('hidden');
      if (createSpawnerSection) createSpawnerSection.classList.add('hidden');
      if (createTerrainSection) createTerrainSection.classList.add('hidden');
      if (createBadgeTitle) createBadgeTitle.textContent = '💣 Patlayıcı Nesne Ayarları';
      const dmgType = document.getElementById('dm-marker-obj-damage-type');
      if (dmgType && (!dmgType.value || dmgType.value === 'necrotic')) dmgType.value = 'fire';
      createObjConfigWrap.querySelectorAll('.stats-grid-2col').forEach(el => el.classList.remove('hidden'));
    } else if (val === 'aura') {
      createObjConfigWrap.classList.remove('hidden');
      if (createDestroyRow) createDestroyRow.classList.add('hidden');
      if (createTimingRow) createTimingRow.classList.remove('hidden');
      if (createSpawnerSection) createSpawnerSection.classList.add('hidden');
      if (createTerrainSection) createTerrainSection.classList.add('hidden');
      if (createBadgeTitle) createBadgeTitle.textContent = '🔮 Aura / Totem Ayarları';
      const dmgType = document.getElementById('dm-marker-obj-damage-type');
      if (dmgType && (!dmgType.value || dmgType.value === 'fire')) dmgType.value = 'necrotic';
      createObjConfigWrap.querySelectorAll('.stats-grid-2col').forEach(el => el.classList.remove('hidden'));
    } else if (val === 'spawner') {
      createObjConfigWrap.classList.remove('hidden');
      if (createDestroyRow) createDestroyRow.classList.add('hidden');
      if (createTimingRow) createTimingRow.classList.add('hidden');
      if (createSpawnerSection) createSpawnerSection.classList.remove('hidden');
      if (createTerrainSection) createTerrainSection.classList.add('hidden');
      if (createBadgeTitle) createBadgeTitle.textContent = '🌀 Çağırıcı / Yuva Ayarları';
      createObjConfigWrap.querySelectorAll('.stats-grid-2col').forEach(el => el.classList.add('hidden'));
    } else if (val === 'terrain') {
      createObjConfigWrap.classList.remove('hidden');
      if (createDestroyRow) createDestroyRow.classList.add('hidden');
      if (createTimingRow) createTimingRow.classList.remove('hidden');
      if (createSpawnerSection) createSpawnerSection.classList.add('hidden');
      if (createTerrainSection) createTerrainSection.classList.remove('hidden');
      if (createBadgeTitle) createBadgeTitle.textContent = '🌋 Tehlikeli Arazi Ayarları';
      const dmgType = document.getElementById('dm-marker-obj-damage-type');
      if (dmgType && (!dmgType.value || dmgType.value === 'necrotic')) dmgType.value = 'fire';
      createObjConfigWrap.querySelectorAll('.stats-grid-2col').forEach(el => {
        if (el.querySelector('#dm-marker-obj-radius')) el.classList.add('hidden');
        else el.classList.remove('hidden');
      });
    } else {
      createObjConfigWrap.classList.add('hidden');
    }
  };

  if (createTypeSelect && createObjConfigWrap && !createTypeSelect._bound) {
    createTypeSelect._bound = true;
    createTypeSelect.addEventListener('change', () => updateCreateUI(createTypeSelect.value));
  }

  const editTypeSelect = document.getElementById('dm-marker-edit-type');
  const editObjConfigWrap = document.getElementById('dm-marker-edit-object-config-wrap');
  const editDestroyRow = document.getElementById('dm-marker-edit-obj-destroy-row');
  const editTimingRow = document.getElementById('dm-marker-edit-obj-timing-row');
  const editBadgeTitle = document.getElementById('dm-marker-edit-object-badge-title');
  const editSpawnerSection = document.getElementById('dm-marker-edit-obj-spawner-section');
  const editTerrainSection = document.getElementById('dm-marker-edit-obj-terrain-section');
  const btnDetonate = document.getElementById('dm-marker-btn-test-detonate');
  const btnAura = document.getElementById('dm-marker-btn-test-aura');
  const btnTestSpawn = document.getElementById('dm-marker-btn-test-spawn');
  const btnTestTerrain = document.getElementById('dm-marker-btn-test-terrain');

  const updateEditUI = (val) => {
    if (!editObjConfigWrap) return;
    if (val === 'explosive') {
      editObjConfigWrap.classList.remove('hidden');
      if (editDestroyRow) editDestroyRow.classList.remove('hidden');
      if (editTimingRow) editTimingRow.classList.add('hidden');
      if (editSpawnerSection) editSpawnerSection.classList.add('hidden');
      if (editTerrainSection) editTerrainSection.classList.add('hidden');
      if (btnDetonate) btnDetonate.style.display = 'inline-block';
      if (btnAura) btnAura.style.display = 'none';
      if (btnTestSpawn) btnTestSpawn.style.display = 'none';
      if (btnTestTerrain) btnTestTerrain.style.display = 'none';
      if (editBadgeTitle) editBadgeTitle.textContent = '💣 Patlayıcı Nesne Ayarları';
      editObjConfigWrap.querySelectorAll('.stats-grid-2col').forEach(el => el.classList.remove('hidden'));
    } else if (val === 'aura') {
      editObjConfigWrap.classList.remove('hidden');
      if (editDestroyRow) editDestroyRow.classList.add('hidden');
      if (editTimingRow) editTimingRow.classList.remove('hidden');
      if (editSpawnerSection) editSpawnerSection.classList.add('hidden');
      if (editTerrainSection) editTerrainSection.classList.add('hidden');
      if (btnDetonate) btnDetonate.style.display = 'none';
      if (btnAura) btnAura.style.display = 'inline-block';
      if (btnTestSpawn) btnTestSpawn.style.display = 'none';
      if (btnTestTerrain) btnTestTerrain.style.display = 'none';
      if (editBadgeTitle) editBadgeTitle.textContent = '🔮 Aura / Totem Ayarları';
      editObjConfigWrap.querySelectorAll('.stats-grid-2col').forEach(el => el.classList.remove('hidden'));
    } else if (val === 'spawner') {
      editObjConfigWrap.classList.remove('hidden');
      if (editDestroyRow) editDestroyRow.classList.add('hidden');
      if (editTimingRow) editTimingRow.classList.add('hidden');
      if (editSpawnerSection) editSpawnerSection.classList.remove('hidden');
      if (editTerrainSection) editTerrainSection.classList.add('hidden');
      if (btnDetonate) btnDetonate.style.display = 'none';
      if (btnAura) btnAura.style.display = 'none';
      if (btnTestSpawn) btnTestSpawn.style.display = 'inline-block';
      if (btnTestTerrain) btnTestTerrain.style.display = 'none';
      if (editBadgeTitle) editBadgeTitle.textContent = '🌀 Çağırıcı / Yuva Ayarları';
      editObjConfigWrap.querySelectorAll('.stats-grid-2col').forEach(el => el.classList.add('hidden'));
    } else if (val === 'terrain') {
      editObjConfigWrap.classList.remove('hidden');
      if (editDestroyRow) editDestroyRow.classList.add('hidden');
      if (editTimingRow) editTimingRow.classList.remove('hidden');
      if (editSpawnerSection) editSpawnerSection.classList.add('hidden');
      if (editTerrainSection) editTerrainSection.classList.remove('hidden');
      if (btnDetonate) btnDetonate.style.display = 'none';
      if (btnAura) btnAura.style.display = 'none';
      if (btnTestSpawn) btnTestSpawn.style.display = 'none';
      if (btnTestTerrain) btnTestTerrain.style.display = 'inline-block';
      if (editBadgeTitle) editBadgeTitle.textContent = '🌋 Tehlikeli Arazi Ayarları';
      editObjConfigWrap.querySelectorAll('.stats-grid-2col').forEach(el => {
        if (el.querySelector('#dm-marker-edit-obj-radius')) el.classList.add('hidden');
        else el.classList.remove('hidden');
      });
    } else {
      editObjConfigWrap.classList.add('hidden');
      if (btnDetonate) btnDetonate.style.display = 'none';
      if (btnAura) btnAura.style.display = 'none';
      if (btnTestSpawn) btnTestSpawn.style.display = 'none';
      if (btnTestTerrain) btnTestTerrain.style.display = 'none';
    }
  };

  if (editTypeSelect && editObjConfigWrap && !editTypeSelect._bound) {
    editTypeSelect._bound = true;
    editTypeSelect.addEventListener('change', () => updateEditUI(editTypeSelect.value));
  }

  if (btnTestTerrain && !btnTestTerrain._bound) {
    btnTestTerrain._bound = true;
    btnTestTerrain.addEventListener('click', () => {
      if (!editingMarkerId) return;
      socket.emit('triggerObjectTerrain', editingMarkerId);
      btnTestTerrain.textContent = '⚡ Tetiklendi!';
      setTimeout(() => { if (btnTestTerrain) btnTestTerrain.textContent = '🌋 Alanı Tetikle'; }, 1200);
    });
  }

  if (btnTestSpawn && !btnTestSpawn._bound) {
    btnTestSpawn._bound = true;
    btnTestSpawn.addEventListener('click', () => {
      if (!editingMarkerId) return;
      socket.emit('triggerObjectSpawner', { spawnerId: editingMarkerId });
      btnTestSpawn.textContent = '✨ Doğuruldu!';
      setTimeout(() => { if (btnTestSpawn) btnTestSpawn.textContent = '🌀 Doğur (Test)'; }, 1400);
    });
  }

  // Create form durum efekti ekleme butonu
  const btnCreateAddObjEff = document.getElementById('dm-marker-obj-btn-add-effect');
  if (btnCreateAddObjEff && !btnCreateAddObjEff._bound) {
    btnCreateAddObjEff._bound = true;
    btnCreateAddObjEff.addEventListener('click', () => {
      const select = document.getElementById('dm-marker-obj-effect-select');
      const durInput = document.getElementById('dm-marker-obj-effect-duration');
      const presetId = select?.value;
      if (!presetId) return;
      const preset = currentStatusPresets.find(p => p.id === presetId);
      if (!preset) return;
      const eff = JSON.parse(JSON.stringify(preset));
      eff.id = 'eff_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
      const customDur = durInput && durInput.value.trim() !== '' ? parseInt(durInput.value) : null;
      if (customDur !== null && !isNaN(customDur)) eff.duration = Math.max(1, customDur);
      createObjSelectedEffects.push(eff);
      renderObjSelectedEffects(document.getElementById('dm-marker-obj-selected-effects'), createObjSelectedEffects);
      if (select) select.value = '';
      if (durInput) durInput.value = '';
    });
  }

  // Edit modal durum efekti ekleme butonu
  const btnEditAddObjEff = document.getElementById('dm-marker-edit-obj-btn-add-effect');
  if (btnEditAddObjEff && !btnEditAddObjEff._bound) {
    btnEditAddObjEff._bound = true;
    btnEditAddObjEff.addEventListener('click', () => {
      const select = document.getElementById('dm-marker-edit-obj-effect-select');
      const durInput = document.getElementById('dm-marker-edit-obj-effect-duration');
      const presetId = select?.value;
      if (!presetId) return;
      const preset = currentStatusPresets.find(p => p.id === presetId);
      if (!preset) return;
      const eff = JSON.parse(JSON.stringify(preset));
      eff.id = 'eff_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
      const customDur = durInput && durInput.value.trim() !== '' ? parseInt(durInput.value) : null;
      if (customDur !== null && !isNaN(customDur)) eff.duration = Math.max(1, customDur);
      editObjSelectedEffects.push(eff);
      renderObjSelectedEffects(document.getElementById('dm-marker-edit-obj-selected-effects'), editObjSelectedEffects);
      if (select) select.value = '';
      if (durInput) durInput.value = '';
    });
  }

  // Test butonları: Şimdi Patlat (İki tıkla güvenli tetikleme)
  const btnTestDetonate = document.getElementById('dm-marker-btn-test-detonate');
  if (btnTestDetonate && !btnTestDetonate._bound) {
    btnTestDetonate._bound = true;
    let detonateConfirmPending = false;
    btnTestDetonate.addEventListener('click', () => {
      if (!editingMarkerId) return;
      if (!detonateConfirmPending) {
        detonateConfirmPending = true;
        btnTestDetonate.textContent = 'Emin misin? 💥';
        btnTestDetonate.style.background = '#b91c1c';
        setTimeout(() => {
          detonateConfirmPending = false;
          if (btnTestDetonate) {
            btnTestDetonate.textContent = '💥 Patlat';
            btnTestDetonate.style.background = '#dc2626';
          }
        }, 3000);
        return;
      }
      detonateConfirmPending = false;
      socket.emit('detonateObject', editingMarkerId);
      document.getElementById('dm-marker-editor-modal').classList.add('hidden');
      editingMarkerId = null;
    });
  }

  // Test butonları: Nabız Ver
  const btnTestAura = document.getElementById('dm-marker-btn-test-aura');
  if (btnTestAura && !btnTestAura._bound) {
    btnTestAura._bound = true;
    btnTestAura.addEventListener('click', () => {
      if (!editingMarkerId) return;
      socket.emit('triggerObjectAura', editingMarkerId);
    });
  }
}

// Sayfa yüklendiğinde kontrolleri hazırla
setupObjectTypeControls();

// Socket Dinleyicisi: Aura Dalgası Tetiklendiğinde

const btnUpdateDmPen = document.getElementById('btn-update-dm-pen');
if (btnUpdateDmPen) {
  btnUpdateDmPen.addEventListener('click', () => {
    const color = document.getElementById('dm-pen-color').value;
    socket.emit('updateTokenAppearance', { color });
    if (allPlayers[myId]) allPlayers[myId].color = color;
  });
}

// ---- Arka Plan ----
const btnSetBg = document.getElementById('btn-set-bg');
if (btnSetBg) {
  btnSetBg.addEventListener('click', () => {
    const url = document.getElementById('dm-bg-url').value;
    socket.emit('updateBg', url);
    document.getElementById('dm-bg-url').value = '';
  });
}

// ---- Manuel Kaydet ----
const btnForceSave = document.getElementById('btn-force-save');
if (btnForceSave) {
  btnForceSave.addEventListener('click', () => {
    socket.emit('forceSave');
    btnForceSave.innerText = 'Bekleniyor...';
    btnForceSave.style.backgroundColor = '#f39c12';
  });
}


const btnUpdateToken = document.getElementById('btn-update-token');
if (btnUpdateToken) {
  btnUpdateToken.addEventListener('click', () => {
    const imgUrl = document.getElementById('player-token-img').value;
    const color = document.getElementById('player-token-color').value;
    socket.emit('updateTokenAppearance', { imgUrl, color });
    if (allPlayers[myId]) {
      allPlayers[myId].imgUrl = imgUrl;
      allPlayers[myId].color = color;
    }
  });
}

// ============================================================
// OYUNCU BİLGİ PANELİ RENDER
// ============================================================

function renderPlayerInfo() {
  const othersList = document.getElementById('other-players-list');
  const dmPlayerList = document.getElementById('dm-player-list');

  if (othersList) othersList.innerHTML = '';
  if (dmPlayerList) dmPlayerList.innerHTML = '';

  let hasOthers = false;

  Object.values(allPlayers).forEach(p => {
    if (p.role === 'dm' || !p.character) return;

    const c = p.character;

    // DM Görünümündeki Editör Listesi
    if (role === 'dm' && p.id !== myId) {
      hasOthers = true;
      const listBtn = document.createElement('div');
      listBtn.className = 'list-item';

      const nameSpan = document.createElement('span');
      const strong = document.createElement('strong');
      strong.textContent = c.name;
      nameSpan.appendChild(strong);

      const curSize = p.size || c.token_size || c.size || 50;
      const sizeSpan = document.createElement('span');
      sizeSpan.className = 'dm-player-size-tag';
      sizeSpan.textContent = `${curSize}px`;
      sizeSpan.title = 'Token Boyutu';
      nameSpan.appendChild(sizeSpan);

      const hpSpan = document.createElement('span');
      hpSpan.className = 'dm-player-hp-tag';
      hpSpan.textContent = `HP: ${c.hp_current}/${c.hp_max}`;

      listBtn.appendChild(nameSpan);
      listBtn.appendChild(hpSpan);
      listBtn.addEventListener('click', () => showDmEditor(p));
      dmPlayerList.appendChild(listBtn);
    }

    // Oyuncu Görünümündeki "Diğer Oyuncular"
    if (role !== 'dm' && p.id !== myId) {
      hasOthers = true;
      const div = document.createElement('div');
      div.className = 'other-player-item';

      const nameSpan = document.createElement('span');
      nameSpan.className = 'other-player-name';
      nameSpan.textContent = c.name;

      const hpSpan = document.createElement('span');
      hpSpan.className = 'char-hp';
      hpSpan.textContent = `${c.hp_current} / ${c.hp_max}`;

      div.appendChild(nameSpan);
      div.appendChild(hpSpan);
      othersList.appendChild(div);
    }
  });

  if (!hasOthers) {
    if (role === 'dm' && dmPlayerList) {
      dmPlayerList.innerHTML = `<p class="empty-state-text">${escapeHtml(t('no_connected_players', {}, 'No connected players.'))}</p>`;
    } else if (othersList) {
      othersList.innerHTML = `<p class="empty-state-text">${escapeHtml(t('no_other_players', {}, 'No other players in room.'))}</p>`;
    }
  }

  // Oyuncunun kendi kartını render et
  if (role !== 'dm') {
    renderMyCharacterCard();
  }
}

function renderMyCharacterCard() {
  const myCard = document.getElementById('my-character-card');
  if (!myCard) return;
  myCard.innerHTML = '';

  const me = allPlayers[myId];
  if (!me || !me.character) {
    const emptyP = document.createElement('p');
    emptyP.textContent = 'Karakter bilgisi yüklenemedi.';
    myCard.appendChild(emptyP);
    return;
  }

  const c = me.character;
  const bg3H = window.__bg3UiHelpers;
  const eff = (bg3H && typeof bg3H.calculateEffectiveStats === 'function')
    ? bg3H.calculateEffectiveStats(c)
    : null;
  const charStats = c.stats || {};
  const level = Math.max(1, parseInt(c.level, 10) || 1);
  const profBonus = bg3H ? bg3H.getBg3ProfBonus(level) : (Math.ceil(level / 4) + 1);
  const totalAc = eff ? (eff.effectiveAC ?? ((c.ac ?? 10) + (c.ac_bonus ?? 0))) : ((c.ac ?? 10) + (c.ac_bonus ?? 0));
  const acBreakdownText = eff?.acBreakdown || c.acBreakdown || c.effectiveStats?.acBreakdown || `AC: ${totalAc}`;
  const curHp = c.current_hp ?? c.hp_current ?? 0;
  const maxHp = c.max_hp ?? c.hp_max ?? 0;
  const tempHp = c.temp_hp ?? c.tempHp ?? 0;
  const speed = (Number(c.speed ?? 30) || 30) + (eff?.speedBonus || 0);
  const dexEffVal = eff?.effectiveMods ? (eff?.effectiveAbilities?.dex ?? (c.dex ?? charStats.dex ?? 10)) : (c.dex ?? charStats.dex ?? 10);
  const initModVal = (bg3H ? bg3H.getBg3Mod(dexEffVal) : 0) + (parseInt(c.initiative_bonus ?? c.initiativeBonus, 10) || 0);

  // Avatar & Header
  const header = document.createElement('div');
  header.className = 'char-header';

  if (c.avatar_url) {
    const avatarImg = document.createElement('img');
    avatarImg.src = c.avatar_url;
    avatarImg.className = 'char-avatar';
    avatarImg.alt = 'Avatar';
    header.appendChild(avatarImg);
  } else {
    const avatarDiv = document.createElement('div');
    avatarDiv.className = 'char-avatar';
    avatarDiv.textContent = (c.name || '?').charAt(0).toUpperCase();
    header.appendChild(avatarDiv);
  }

  const infoDiv = document.createElement('div');
  const nameH3 = document.createElement('h3');
  nameH3.className = 'char-name';
  nameH3.textContent = c.name || 'Karakter';
  infoDiv.appendChild(nameH3);

  const subMeta = document.createElement('div');
  subMeta.style.cssText = 'font-size:11px; color:#fbbf24; font-weight:600; margin-bottom:3px;';
  subMeta.textContent = `Lv ${level} ${c.race || 'Human'} • ${c.class_name || 'Adventurer'}`;
  infoDiv.appendChild(subMeta);

  const vitalsRow = document.createElement('div');
  vitalsRow.style.cssText = 'display:flex; align-items:center; gap:6px; flex-wrap:wrap; margin-top:2px;';

  const hpDiv = document.createElement('div');
  hpDiv.className = 'char-hp';
  hpDiv.textContent = `❤️ HP: ${curHp} / ${maxHp}` + (tempHp > 0 ? ` (+${tempHp} Temp)` : '');
  vitalsRow.appendChild(hpDiv);

  const acBadge = document.createElement('span');
  acBadge.id = 'my-char-ac-badge';
  acBadge.style.cssText = 'font-size:11px; font-weight:700; padding:2px 6px; border-radius:4px; background:rgba(56,189,248,0.18); color:#7dd3fc; border:1px solid rgba(56,189,248,0.35); cursor:help;';
  acBadge.title = acBreakdownText;
  acBadge.textContent = `🛡️ AC: ${totalAc}`;
  vitalsRow.appendChild(acBadge);

  const metaBadge = document.createElement('span');
  metaBadge.style.cssText = 'font-size:10px; font-weight:700; padding:2px 6px; border-radius:4px; background:rgba(245,158,11,0.15); color:#fcd34d; border:1px solid rgba(245,158,11,0.35);';
  const saveBonusTxt = eff?.savingThrowBonus ? ` • +${eff.savingThrowBonus} Save` : '';
  metaBadge.textContent = `★ Prof +${profBonus} • 🏃 ${speed}ft • Init ${bg3H ? bg3H.formatSignedMod(initModVal) : initModVal}${saveBonusTxt}`;
  vitalsRow.appendChild(metaBadge);

  const spellAb = String(c.spellcasting_ability || c.spellcastingAbility || 'none').toLowerCase();
  if (spellAb !== 'none' && bg3H) {
    const scScore = c[spellAb] ?? charStats[spellAb] ?? (spellAb === 'cha' ? (c.cha ?? charStats.chr ?? 10) : 10);
    const scMod = bg3H.getBg3Mod(scScore);
    const spellDc = 8 + profBonus + scMod;
    const spellAtk = profBonus + scMod;
    const spellPill = document.createElement('span');
    spellPill.style.cssText = 'font-size:10px; font-weight:700; padding:2px 6px; border-radius:4px; background:rgba(139,92,246,0.2); color:#ddd6fe; border:1px solid rgba(167,139,250,0.4);';
    spellPill.textContent = `✨ DC ${spellDc} / Atk ${bg3H.formatSignedMod(spellAtk)} (${spellAb.toUpperCase()})`;
    vitalsRow.appendChild(spellPill);
  }

  const curVision = Math.max(1, Math.min(60, parseInt(c.vision_range ?? c.stats?.visionRange ?? 6, 10) || 6));
  const visionWrap = document.createElement('label');
  visionWrap.style.cssText = 'display:inline-flex; align-items:center; gap:4px; font-size:11px; font-weight:700; padding:1px 6px; border-radius:4px; background:rgba(16,185,129,0.16); color:#6ee7b7; border:1px solid rgba(16,185,129,0.38);';
  visionWrap.title = 'Görüş Menzili (Grid Hücresi)';
  const visionText = document.createElement('span');
  visionText.textContent = '👁️ Görüş:';
  const visionInput = document.createElement('input');
  visionInput.type = 'number';
  visionInput.min = '1';
  visionInput.max = '60';
  visionInput.value = String(curVision);
  visionInput.style.cssText = 'width:40px; background:rgba(0,0,0,0.45); border:1px solid rgba(110,231,183,0.45); border-radius:4px; color:#ecfdf5; font-size:11px; font-weight:700; text-align:center; padding:1px 2px;';
  visionInput.addEventListener('change', async () => {
    const nextVal = Math.max(1, Math.min(60, parseInt(visionInput.value, 10) || 6));
    visionInput.value = String(nextVal);
    c.vision_range = nextVal;
    if (!c.stats) c.stats = {};
    c.stats.visionRange = nextVal;
    if (window.__webdnd_fog?.onTokenMoved) window.__webdnd_fog.onTokenMoved();
    if (c.id) {
      try {
        await fetch(`/api/characters/${encodeURIComponent(c.id)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ vision_range: nextVal })
        });
      } catch (_) {}
    }
  });
  const unitSpan = document.createElement('span');
  unitSpan.textContent = 'Hücre';
  visionWrap.appendChild(visionText);
  visionWrap.appendChild(visionInput);
  visionWrap.appendChild(unitSpan);
  vitalsRow.appendChild(visionWrap);

  infoDiv.appendChild(vitalsRow);
  header.appendChild(infoDiv);
  myCard.appendChild(header);

  // Kenan Modu Karanlık Barı
  if (typeof currentGameMode !== 'undefined' && currentGameMode === 'kenan') {
    const darkVal = c.darkness != null ? c.darkness : 0;
    const darkMax = c.max_darkness != null ? c.max_darkness : 100;
    const darkPct = Math.max(0, Math.min(100, Math.round((darkVal / Math.max(1, darkMax)) * 100)));
    const darkBox = document.createElement('div');
    darkBox.style.cssText = 'margin:8px 0; padding:6px 8px; border-radius:6px; background:rgba(15,10,25,0.65); border:1px solid rgba(168,85,247,0.35);';
    const darkLabel = document.createElement('div');
    darkLabel.style.cssText = 'display:flex; justify-content:space-between; font-size:11px; color:#d8b4fe; margin-bottom:4px; font-weight:600;';
    darkLabel.textContent = `🌑 Karanlık: ${darkVal} / ${darkMax}`;
    const barTrack = document.createElement('div');
    barTrack.style.cssText = 'height:6px; border-radius:4px; background:rgba(255,255,255,0.08); overflow:hidden;';
    const barFill = document.createElement('div');
    barFill.style.cssText = `height:100%; width:${darkPct}%; background:linear-gradient(90deg, #9333ea, #c084fc);`;
    barTrack.appendChild(barFill);
    darkBox.appendChild(darkLabel);
    darkBox.appendChild(barTrack);
    myCard.appendChild(darkBox);
  }

  // Stats Grid (BG3 Modifiers + Save Proficiencies)
  const statsGrid = document.createElement('div');
  statsGrid.className = 'char-stats-grid';

  const statNames = ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'];
  const statKeys = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
  const saveProfList = Array.isArray(c.saving_throw_proficiencies)
    ? c.saving_throw_proficiencies.map(s => String(s).toUpperCase())
    : [];

  statNames.forEach((label, i) => {
    const key = statKeys[i];
    const isSaveProf = saveProfList.includes(label);
    const box = document.createElement('div');
    box.className = 'stat-box';

    const labelSpan = document.createElement('span');
    labelSpan.className = 'stat-label';
    labelSpan.textContent = isSaveProf ? `★ ${label}` : label;
    if (isSaveProf) labelSpan.title = `${label} Saving Throw Yetkinliği`;

    const valueSpan = document.createElement('span');
    valueSpan.className = 'stat-value';
    const baseVal = c[key] ?? charStats[key] ?? (key === 'cha' ? charStats.chr : undefined) ?? 10;
    const modVal = bg3H ? bg3H.getBg3Mod(baseVal) : Math.floor(((Number(baseVal) || 10) - 10) / 2);
    const modStr = bg3H ? bg3H.formatSignedMod(modVal) : (modVal >= 0 ? `+${modVal}` : `${modVal}`);
    const bonusVal = charStats[`${key}_bonus`] ?? (key === 'cha' ? charStats.chr_bonus : 0) ?? 0;
    valueSpan.textContent = `${baseVal} (${modStr})` + (bonusVal ? ` +${bonusVal}` : '');

    box.appendChild(labelSpan);
    box.appendChild(valueSpan);
    statsGrid.appendChild(box);
  });

  myCard.appendChild(statsGrid);

  // Doğuştan + Ekipman Dirençler / Zayıflıklar / Bağışıklıklar
  const baseResList = Array.isArray(c.resistances) ? c.resistances : [];
  const itemResList = Array.isArray(eff?.itemResistances) ? eff.itemResistances : [];
  const innateRes = Array.from(new Set([...baseResList, ...itemResList]));
  const innateVuln = Array.isArray(c.vulnerabilities) ? c.vulnerabilities : [];
  const innateImm = Array.isArray(c.immunities) ? c.immunities : [];
  if (innateRes.length || innateVuln.length || innateImm.length) {
    const defWrap = document.createElement('div');
    defWrap.style.cssText = 'display:flex; flex-wrap:wrap; gap:4px; margin-top:6px;';
    innateRes.forEach(r => {
      const sp = document.createElement('span');
      sp.style.cssText = 'font-size:10px; padding:1px 5px; border-radius:4px; background:rgba(14,165,233,0.2); border:1px solid rgba(56,189,248,0.4); color:#bae6fd;';
      sp.textContent = `Res: ${r}`;
      defWrap.appendChild(sp);
    });
    innateVuln.forEach(v => {
      const sp = document.createElement('span');
      sp.style.cssText = 'font-size:10px; padding:1px 5px; border-radius:4px; background:rgba(249,115,22,0.2); border:1px solid rgba(251,146,60,0.4); color:#fed7aa;';
      sp.textContent = `Vuln: ${v}`;
      defWrap.appendChild(sp);
    });
    innateImm.forEach(im => {
      const sp = document.createElement('span');
      sp.style.cssText = 'font-size:10px; padding:1px 5px; border-radius:4px; background:rgba(16,185,129,0.2); border:1px solid rgba(52,211,153,0.4); color:#a7f3d0;';
      sp.textContent = `Imm: ${im}`;
      defWrap.appendChild(sp);
    });
    myCard.appendChild(defWrap);
  }

  // Spell Slots (Seviye 1 - 9)
  const slots = c.spell_slots || {};
  const slotEntries = [1, 2, 3, 4, 5, 6, 7, 8, 9]
    .map(lvl => {
      const entry = slots[String(lvl)];
      const cur = entry && typeof entry === 'object' ? (entry.current ?? 0) : slots[`lvl${lvl}`];
      const max = entry && typeof entry === 'object' ? (entry.max ?? cur ?? 0) : (slots[`max_lvl${lvl}`] ?? cur ?? 0);
      return { lvl, cur: Number(cur) || 0, max: Number(max) || 0 };
    })
    .filter(item => item.max > 0 || item.cur > 0);
  if (slotEntries.length > 0) {
    const slotWrap = document.createElement('div');
    slotWrap.style.cssText = 'margin-top:8px; padding-top:6px; border-top:1px solid rgba(255,255,255,0.08);';
    const slotTitle = document.createElement('div');
    slotTitle.style.cssText = 'font-size:11px; color:#93c5fd; font-weight:700; margin-bottom:4px;';
    slotTitle.textContent = '✨ Büyü Slotları';
    const slotRow = document.createElement('div');
    slotRow.style.cssText = 'display:flex; flex-wrap:wrap; gap:4px;';
    slotEntries.forEach(({ lvl, cur, max }) => {
      const pill = document.createElement('span');
      pill.style.cssText = 'font-size:10px; padding:2px 6px; border-radius:4px; background:rgba(59,130,246,0.2); border:1px solid rgba(96,165,250,0.4); color:#dbeafe; font-weight:600;';
      pill.textContent = `Lv${lvl}: ${cur}/${max}`;
      slotRow.appendChild(pill);
    });
    slotWrap.appendChild(slotTitle);
    slotWrap.appendChild(slotRow);
    myCard.appendChild(slotWrap);
  }

  // Aktif Durum Efektleri
  const effects = me.activeEffects || c.activeEffects || [];
  if (Array.isArray(effects) && effects.length > 0) {
    const effWrap = document.createElement('div');
    effWrap.style.cssText = 'margin-top:8px; padding-top:6px; border-top:1px solid rgba(255,255,255,0.08);';
    const effTitle = document.createElement('div');
    effTitle.style.cssText = 'font-size:11px; color:#fcd34d; font-weight:700; margin-bottom:4px;';
    effTitle.textContent = '🌟 Aktif Durum Efektleri';
    const effRow = document.createElement('div');
    effRow.style.cssText = 'display:flex; flex-wrap:wrap; gap:4px;';
    effects.forEach(eff => {
      const chip = document.createElement('span');
      chip.style.cssText = 'font-size:10px; padding:2px 6px; border-radius:4px; background:rgba(217,119,6,0.25); border:1px solid rgba(245,158,11,0.5); color:#fef08a;';
      const durText = eff.duration ? ` (${eff.duration}t)` : '';
      chip.textContent = `${eff.icon || '✨'} ${eff.name || 'Efekt'}${durText}`;
      effRow.appendChild(chip);
    });
    effWrap.appendChild(effTitle);
    effWrap.appendChild(effRow);
    myCard.appendChild(effWrap);
  }

  // Atanmış Saldırılar / Aksiyonlar (Salt Okunur Özet)
  const assignedIds = Array.isArray(c.presets) && c.presets.length > 0
    ? c.presets
    : (Array.isArray(c.assignedAttacks) ? c.assignedAttacks : (Array.isArray(charStats.assignedAttacks) ? charStats.assignedAttacks : []));
  if (assignedIds.length > 0) {
    const presetCatalog = (typeof window.__webdnd_getAttackPresets === 'function' ? window.__webdnd_getAttackPresets() : null)
      || window.__webdnd_attackPresetsCache
      || [];
    const atkWrap = document.createElement('div');
    atkWrap.style.cssText = 'margin-top:8px; padding-top:6px; border-top:1px solid rgba(255,255,255,0.08);';
    const atkTitle = document.createElement('div');
    atkTitle.style.cssText = 'font-size:11px; color:#fca5a5; font-weight:700; margin-bottom:4px;';
    atkTitle.textContent = `⚔️ Atanmış Saldırılar (${assignedIds.length})`;
    const atkList = document.createElement('div');
    atkList.style.cssText = 'display:flex; flex-direction:column; gap:3px; max-height:130px; overflow-y:auto;';
    assignedIds.forEach(aid => {
      const preset = presetCatalog.find(p => p.id === aid);
      const item = document.createElement('div');
      item.style.cssText = 'display:flex; justify-content:space-between; align-items:center; font-size:11px; padding:3px 6px; border-radius:4px; background:rgba(255,255,255,0.05); color:#f3f4f6;';
      const left = document.createElement('span');
      left.textContent = preset ? preset.name : aid;
      const right = document.createElement('span');
      right.style.cssText = 'font-size:10px; color:#ffd700; margin-left:6px; flex-shrink:0;';
      right.textContent = preset ? (formatPresetShortDiceClient(preset) || preset.stat || '') : '';
      item.appendChild(left);
      item.appendChild(right);
      atkList.appendChild(item);
    });
    atkWrap.appendChild(atkTitle);
    atkWrap.appendChild(atkList);
    myCard.appendChild(atkWrap);
  }

  // BG3 Envanter & Ekipman (8 Yuva + Canlı AC Hesabı)
  if (bg3H && typeof bg3H.mountBg3InventoryWidget === 'function') {
    const eqMount = document.createElement('div');
    eqMount.id = 'my-char-equipment-mount';
    eqMount.style.cssText = 'margin-top:8px;';
    myCard.appendChild(eqMount);

    const charKey = String(c.id || myId || 'me');
    if (!myCharEquipUiCache[charKey]) {
      myCharEquipUiCache[charKey] = {};
    }
    const uiObj = myCharEquipUiCache[charKey];
    Object.assign(uiObj, {
      ...c,
      inventory: bg3H.normalizeInventory(c.inventory),
      equipment: bg3H.normalizeEquipment(c.equipment),
      ac_override: normClientAcOverride(c.ac_override ?? c.acOverride),
      item_ability_uses: c.item_ability_uses ? { ...c.item_ability_uses } : (c.itemAbilityUses ? { ...c.itemAbilityUses } : {})
    });

    bg3H.mountBg3InventoryWidget('my-char-equipment-mount', uiObj, {
      readOnly: false,
      actorType: 'character',
      actorId: c.id || null,
      onChange: async ({ inventory, equipment, ac_override, effectiveStats }) => {
        c.inventory = inventory;
        c.equipment = equipment;
        c.ac_override = ac_override;
        const nextBaseAc = effectiveStats?.effectiveBaseAC;
        const nextTotalAc = effectiveStats?.effectiveAC ?? nextBaseAc;
        if (nextBaseAc != null) {
          c.ac = nextBaseAc;
        }
        if (nextTotalAc != null) {
          acBadge.textContent = `🛡️ AC: ${nextTotalAc}`;
          acBadge.title = effectiveStats?.acBreakdown || `AC: ${nextTotalAc}`;
        }
        if (effectiveStats) {
          c.effectiveStats = effectiveStats;
        }
        try {
          sessionStorage.setItem('dnd_character', JSON.stringify(c));
        } catch (_) {}
        if (c.id) {
          try {
            const res = await fetch(`/api/characters/${encodeURIComponent(c.id)}`, {
              method: 'PUT',
              headers: {
                'Content-Type': 'application/json',
                'x-dnd-role': typeof role !== 'undefined' ? role : 'player',
                'x-socket-id': typeof socket !== 'undefined' ? (socket.id || '') : ''
              },
              body: JSON.stringify({ inventory, equipment, ac_override })
            });
            if (!res.ok) {
              const errData = await res.json().catch(() => ({}));
              const errTxt = `🚫 ${errData.error || 'Envanter güncellemesi sunucu tarafından reddedildi.'}`;
              if (window.__webdnd_toast?.show) {
                window.__webdnd_toast.show(errTxt, { variant: 'error', category: 'error', groupKey: 'inv_err', durationMs: 3000 });
              }
            }
          } catch (err) {
            console.warn('Envanter/Ekipman senkronizasyon hatası:', err);
          }
        }
      }
    });
  }
}

// ============================================================
// DM OYUNCU EDİTÖRÜ
// ============================================================

editingPlayerId = null;
let dmEditTimeout = null;

function showDmEditor(playerInput) {
  if (typeof flushDmEdit === 'function') flushDmEdit();

  const playerId = typeof playerInput === 'string' ? playerInput : (playerInput ? playerInput.id : null);
  if (!playerId) return;

  const playerData = (allPlayers && allPlayers[playerId]) || (typeof playerInput === 'object' ? playerInput : null);
  if (!playerData || !playerData.character) return;

  editingPlayerId = playerData.id;
  const c = playerData.character;

  document.getElementById('dm-edit-name').textContent = c.name + " Düzenleniyor";
  document.getElementById('dm-edit-hp').value = c.current_hp ?? c.hp_current ?? 0;
  document.getElementById('dm-edit-max-hp').value = c.max_hp ?? c.hp_max ?? 10;

  const tempHpEl = document.getElementById('dm-edit-temp-hp');
  const lvlEl = document.getElementById('dm-edit-level');
  const raceEl = document.getElementById('dm-edit-race');
  const classEl = document.getElementById('dm-edit-class');
  const speedEl = document.getElementById('dm-edit-speed');
  const initEl = document.getElementById('dm-edit-init-bonus');
  const spellAbEl = document.getElementById('dm-edit-spell-ability');
  if (tempHpEl) tempHpEl.value = c.temp_hp ?? c.tempHp ?? 0;
  if (lvlEl) lvlEl.value = c.level ?? 1;
  if (raceEl) raceEl.value = c.race || 'Human';
  if (classEl) classEl.value = c.class_name || 'Fighter';
  if (speedEl) speedEl.value = c.speed ?? 30;
  if (initEl) initEl.value = c.initiative_bonus ?? c.initiativeBonus ?? 0;
  const maxActEl = document.getElementById('dm-edit-max-actions');
  const maxBonusEl = document.getElementById('dm-edit-max-bonus-actions');
  const maxReactEl = document.getElementById('dm-edit-max-reactions');
  const extraAtkEl = document.getElementById('dm-edit-extra-attacks');
  const cunningEl = document.getElementById('dm-edit-cunning-action');
  if (maxActEl) maxActEl.value = c.max_actions ?? c.maxActions ?? 1;
  if (maxBonusEl) maxBonusEl.value = c.max_bonus_actions ?? c.maxBonusActions ?? 1;
  if (maxReactEl) maxReactEl.value = c.max_reactions ?? c.maxReactions ?? 1;
  if (extraAtkEl) extraAtkEl.value = c.extra_attacks ?? c.extraAttacks ?? 1;
  if (cunningEl) {
    const ov = c.common_action_overrides ?? c.commonActionOverrides ?? {};
    cunningEl.checked = ov.dash === 'bonus_action' && ov.disengage === 'bonus_action' && ov.hide === 'bonus_action';
  }
  if (spellAbEl) {
    const ab = String(c.spellcasting_ability ?? c.spellcastingAbility ?? 'none').toLowerCase();
    spellAbEl.value = (ab === 'int' || ab === 'wis' || ab === 'cha') ? ab : 'none';
  }

  // Token Boyutu (px)
  const sizeEl = document.getElementById('dm-edit-size');
  const rawTokenSz = playerData.size || c.size || (c.token_size && c.token_size <= 10 ? c.token_size * 50 : c.token_size) || 50;
  if (sizeEl) sizeEl.value = rawTokenSz;
  updateDmSizePillActive(rawTokenSz);

  // AC, Corruption & Vision Range
  const acEl = document.getElementById('dm-edit-ac');
  const acBonusEl = document.getElementById('dm-edit-ac-bonus');
  const corruptionEl = document.getElementById('dm-edit-corruption');
  const visionEl = document.getElementById('dm-edit-vision-range');
  if (acEl) acEl.value = c.ac ?? 10;
  if (acBonusEl) acBonusEl.value = c.ac_bonus ?? 0;
  if (corruptionEl) corruptionEl.value = c.corruption ?? 0;
  if (visionEl) visionEl.value = c.vision_range ?? c.stats?.visionRange ?? 6;

  // Kenan Modu: Darkness
  const darknessEl = document.getElementById('dm-edit-darkness');
  const maxDarknessEl = document.getElementById('dm-edit-max-darkness');
  if (darknessEl) darknessEl.value = c.darkness != null ? c.darkness : 0;
  if (maxDarknessEl) maxDarknessEl.value = c.max_darkness != null ? c.max_darkness : 100;

  // Stats & Bonuslar
  document.getElementById('dm-edit-str').value = c.str ?? c.stats?.str ?? 10;
  document.getElementById('dm-edit-dex').value = c.dex ?? c.stats?.dex ?? 10;
  document.getElementById('dm-edit-int').value = c.int ?? c.stats?.int ?? 10;
  document.getElementById('dm-edit-con').value = c.con ?? c.stats?.con ?? 10;
  document.getElementById('dm-edit-wis').value = c.wis ?? c.stats?.wis ?? 10;
  document.getElementById('dm-edit-chr').value = c.cha ?? c.stats?.cha ?? c.stats?.chr ?? 10;

  const strBonusEl = document.getElementById('dm-edit-str-bonus');
  const dexBonusEl = document.getElementById('dm-edit-dex-bonus');
  const intBonusEl = document.getElementById('dm-edit-int-bonus');
  const conBonusEl = document.getElementById('dm-edit-con-bonus');
  const wisBonusEl = document.getElementById('dm-edit-wis-bonus');
  const chrBonusEl = document.getElementById('dm-edit-chr-bonus');
  if (strBonusEl) strBonusEl.value = c.stats?.str_bonus ?? 0;
  if (dexBonusEl) dexBonusEl.value = c.stats?.dex_bonus ?? 0;
  if (intBonusEl) intBonusEl.value = c.stats?.int_bonus ?? 0;
  if (conBonusEl) conBonusEl.value = c.stats?.con_bonus ?? 0;
  if (wisBonusEl) wisBonusEl.value = c.stats?.wis_bonus ?? 0;
  if (chrBonusEl) chrBonusEl.value = c.stats?.cha_bonus ?? c.stats?.chr_bonus ?? 0;

  const bg3H = window.__bg3UiHelpers;
  if (bg3H) {
    bg3H.writeSaveProficiencies('dm-edit', c.saving_throw_proficiencies ?? []);
    bg3H.renderBg3DefenseGrid('dm-player-defenses-grid', c, () => {
      if (typeof scheduleDmEditorSave === 'function') scheduleDmEditorSave();
    });
    bg3H.wireBg3StatInputsAndPreview({
      statPrefix: 'dm-edit',
      levelId: 'dm-edit-level',
      initBonusId: 'dm-edit-init-bonus',
      spellAbilityId: 'dm-edit-spell-ability',
      previewId: 'dm-edit-bg3-preview'
    });
    dmPlayerEquipState = {
      ...c,
      inventory: bg3H.normalizeInventory(c.inventory),
      equipment: bg3H.normalizeEquipment(c.equipment),
      ac_override: normClientAcOverride(c.ac_override ?? c.acOverride),
      item_ability_uses: c.item_ability_uses ? { ...c.item_ability_uses } : (c.itemAbilityUses ? { ...c.itemAbilityUses } : {}),
      _warnings: []
    };
    mountDmPlayerEquipWidget();
    if (!window._bg3PlayerEqStatListenersWired) {
      window._bg3PlayerEqStatListenersWired = true;
      ['dm-edit-str', 'dm-edit-str-bonus', 'dm-edit-dex', 'dm-edit-dex-bonus', 'dm-edit-ac-bonus'].forEach(id => {
        const inp = document.getElementById(id);
        if (inp) {
          inp.addEventListener('input', () => {
            if (typeof editingPlayerId !== 'undefined' && editingPlayerId) {
              mountDmPlayerEquipWidget();
            }
          });
        }
      });
    }
  }

  // Spell Slots (Lvl 1 - 9)
  const slots = c.spell_slots || {};
  for (let lvl = 1; lvl <= 9; lvl++) {
    const slEl = document.getElementById(`dm-edit-spell-lvl${lvl}`);
    if (!slEl) continue;
    const objEntry = slots[String(lvl)];
    const val = objEntry && typeof objEntry === 'object' ? (objEntry.current ?? 0) : (slots[`lvl${lvl}`] ?? 0);
    slEl.value = val;
  }

  renderPlayerEditorActiveEffects(playerData);
  renderPlayerAssignedAttacks(playerData);
  populateTokenEditorEffectSelect(document.getElementById('dm-player-add-effect-select'));

  document.getElementById('dm-player-editor').classList.remove('hidden');
  setEditingTokenHighlight(playerData.id);
}

let playerAssignedSearchTerm = '';

function updatePlayerAssignedCountBadge(count, total) {
  const badge = document.getElementById('dm-player-assigned-count');
  if (badge) {
    badge.textContent = `(${count} / ${total} Seçili)`;
    badge.classList.toggle('has-selected', count > 0);
  }
}

let playerAssignedCategory = 'all';

/**
 * Oyuncu düzenleme modalındaki atanmış saldırı presetlerini listeler ve seçim sunar (Sınırsız).
 */
function renderPlayerAssignedAttacks(playerData) {
  const container = document.getElementById('dm-player-assigned-attacks');
  if (!container) return;

  container.innerHTML = '';
  const allPresets = typeof window.__webdnd_getAttackPresets === 'function' ? window.__webdnd_getAttackPresets() : [];
  if (!playerData) return;
  const current = (allPlayers && allPlayers[playerData.id]) || playerData;
  const assigned = current.assignedAttacks || (current.character && current.character.assignedAttacks) || [];

  updatePlayerAssignedCountBadge(assigned.length, allPresets.length);

  // Kategori butonlarını bir kere bağla
  const catContainer = document.getElementById('dm-player-category-pills');
  if (catContainer && !catContainer._bound) {
    catContainer._bound = true;
    catContainer.querySelectorAll('.preset-cat-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        catContainer.querySelectorAll('.preset-cat-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        playerAssignedCategory = btn.dataset.cat || 'all';
        if (editingPlayerId && allPlayers && allPlayers[editingPlayerId]) {
          renderPlayerAssignedAttacks(allPlayers[editingPlayerId]);
        }
      });
    });
  }

  // Arama ve aksiyon butonlarını bağla
  const searchInput = document.getElementById('dm-player-assigned-search');
  if (searchInput && !searchInput._bound) {
    searchInput._bound = true;
    searchInput.addEventListener('input', (e) => {
      playerAssignedSearchTerm = e.target.value.toLowerCase().trim();
      if (editingPlayerId && allPlayers && allPlayers[editingPlayerId]) {
        renderPlayerAssignedAttacks(allPlayers[editingPlayerId]);
      }
    });
  }

  const selectAllBtn = document.getElementById('dm-player-assigned-select-all');
  if (selectAllBtn && !selectAllBtn._bound) {
    selectAllBtn._bound = true;
    selectAllBtn.addEventListener('click', () => {
      const cbs = container.querySelectorAll('input[type="checkbox"]');
      cbs.forEach(cb => {
        cb.checked = true;
        cb.closest('.batch-preset-card')?.classList.add('is-selected');
      });
      const selected = Array.from(container.querySelectorAll('input[type="checkbox"]:checked')).map(c => c.value);
      updatePlayerAssignedCountBadge(selected.length, allPresets.length);
      if (typeof flushDmEdit === 'function') {
        saveDmEditorState(editingPlayerId);
      }
    });
  }

  const clearAllBtn = document.getElementById('dm-player-assigned-clear-all');
  if (clearAllBtn && !clearAllBtn._bound) {
    clearAllBtn._bound = true;
    clearAllBtn.addEventListener('click', () => {
      const cbs = container.querySelectorAll('input[type="checkbox"]');
      cbs.forEach(cb => {
        cb.checked = false;
        cb.closest('.batch-preset-card')?.classList.remove('is-selected');
      });
      updatePlayerAssignedCountBadge(0, allPresets.length);
      if (typeof flushDmEdit === 'function') {
        saveDmEditorState(editingPlayerId);
      }
    });
  }

  if (allPresets.length === 0) {
    container.innerHTML = '<span style="font-size:11px; color:#7f8c8d; font-style:italic;">Kayıtlı saldırı preseti bulunamadı.</span>';
    return;
  }

  const filteredPresets = allPresets.filter(preset => {
    if (!filterAttackPresetByCategory(preset, playerAssignedCategory)) return false;
    if (!playerAssignedSearchTerm) return true;
    const name = (preset.name || '').toLowerCase();
    const stat = (preset.stat || '').toLowerCase();
    const type = (preset.attackType || '').toLowerCase();
    return name.includes(playerAssignedSearchTerm) || stat.includes(playerAssignedSearchTerm) || type.includes(playerAssignedSearchTerm);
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
      updatePlayerAssignedCountBadge(totalChecked, allPresets.length);
      if (typeof flushDmEdit === 'function') {
        saveDmEditorState(editingPlayerId);
      }
    });

    checkbox.addEventListener('change', () => {
      card.classList.toggle('is-selected', checkbox.checked);
      const totalChecked = container.querySelectorAll('input[type="checkbox"]:checked').length;
      updatePlayerAssignedCountBadge(totalChecked, allPresets.length);
      if (typeof flushDmEdit === 'function') {
        saveDmEditorState(editingPlayerId);
      }
    });

    container.appendChild(card);
  });
}

/**
 * DM Oyuncu düzenleme panelindeki aktif durum efektlerini listeler ve silme seçeneği sunar.
 */
function renderPlayerEditorActiveEffects(playerData) {
  const container = document.getElementById('dm-player-active-effects');
  const clearAllBtn = document.getElementById('dm-player-clear-all-effects');
  if (!container) return;

  container.innerHTML = '';
  const current = (allPlayers && allPlayers[playerData.id]) || playerData;
  const activeEffects = current.activeEffects || (current.character && current.character.activeEffects) || [];

  if (clearAllBtn) {
    clearAllBtn.style.display = activeEffects.length > 0 ? 'inline-block' : 'none';
    clearAllBtn.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      socket.emit('removeStatusEffect', {
        targetType: 'player',
        targetId: current.id,
        effectId: 'all'
      });
      current.activeEffects = [];
      if (current.character) current.character.activeEffects = [];
      renderPlayerEditorActiveEffects(current);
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
          targetType: 'player',
          targetId: current.id,
          effectId: eff.id
        });
        current.activeEffects = activeEffects.filter(item => item.id !== eff.id);
        if (current.character) current.character.activeEffects = current.activeEffects;
        renderPlayerEditorActiveEffects(current);
      });
    }

    container.appendChild(chip);
  });
}

// Oyuncu Düzenleme Modalında Durum Efekti Ekleme Butonu
const btnPlayerAddEffect = document.getElementById('dm-player-btn-add-effect');
if (btnPlayerAddEffect && !btnPlayerAddEffect._bound) {
  btnPlayerAddEffect._bound = true;
  btnPlayerAddEffect.addEventListener('click', () => {
    if (!editingPlayerId || !allPlayers || !allPlayers[editingPlayerId]) {
      alert(t('alert_player_not_found', {}, 'Edited player could not be found!'));
      return;
    }
    const select = document.getElementById('dm-player-add-effect-select');
    const durInput = document.getElementById('dm-player-add-effect-duration');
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
      targetType: 'player',
      targetId: editingPlayerId,
      effect: effectToApply
    });

    const p = allPlayers[editingPlayerId];
    if (!p.activeEffects) p.activeEffects = [];
    if (p.character && !p.character.activeEffects) p.character.activeEffects = [];
    const idx = p.activeEffects.findIndex(e => e.id === effectToApply.id || e.name === effectToApply.name);
    if (idx >= 0) {
      p.activeEffects[idx] = effectToApply;
      if (p.character) p.character.activeEffects[idx] = effectToApply;
    } else {
      p.activeEffects.push(effectToApply);
      if (p.character) p.character.activeEffects.push(effectToApply);
    }
    renderPlayerEditorActiveEffects(p);

    if (select) select.value = '';
    if (durInput) durInput.value = '';
  });
}

function saveDmEditorState(playerId) {
  if (!playerId || !allPlayers[playerId] || !allPlayers[playerId].character) return;

  const assignedCheckboxes = document.querySelectorAll('#dm-player-assigned-attacks input[type="checkbox"]:checked');
  const assignedAttacks = Array.from(assignedCheckboxes).map(cb => cb.value);

  const bg3H = window.__bg3UiHelpers;
  const defGrid = bg3H ? bg3H.readBg3DefenseGrid('dm-player-defenses-grid') : { resistances: [], vulnerabilities: [], immunities: [] };
  const savingThrowProficiencies = bg3H ? bg3H.readSaveProficiencies('dm-edit') : [];
  const chaVal = parseInt(document.getElementById('dm-edit-chr')?.value, 10) || 10;
  const chaBonus = parseInt(document.getElementById('dm-edit-chr-bonus')?.value, 10) || 0;
  const curHpVal = parseInt(document.getElementById('dm-edit-hp').value, 10) || 0;
  const maxHpVal = parseInt(document.getElementById('dm-edit-max-hp').value, 10) || 1;
  const sizePx = parseInt(document.getElementById('dm-edit-size')?.value, 10) || 50;

  const parseDmNum = (id, def, min, max) => {
    const raw = document.getElementById(id)?.value;
    if (raw === undefined || raw === null || raw === '') return def;
    const n = parseInt(raw, 10);
    return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : def;
  };
  const prevCharOv = allPlayers[playerId].character.common_action_overrides || {};
  const nextCharOv = { ...prevCharOv };
  const dmCunningCb = document.getElementById('dm-edit-cunning-action');
  if (dmCunningCb) {
    if (dmCunningCb.checked) {
      nextCharOv.dash = 'bonus_action';
      nextCharOv.disengage = 'bonus_action';
      nextCharOv.hide = 'bonus_action';
    } else {
      delete nextCharOv.dash;
      delete nextCharOv.disengage;
      delete nextCharOv.hide;
    }
  }

  const updatedData = {
    id: playerId,
    characterId: allPlayers[playerId].character.id,
    level: Math.max(1, Math.min(20, parseInt(document.getElementById('dm-edit-level')?.value, 10) || 1)),
    race: (document.getElementById('dm-edit-race')?.value || 'Human').trim(),
    class_name: (document.getElementById('dm-edit-class')?.value || 'Fighter').trim(),
    current_hp: curHpVal,
    max_hp: maxHpVal,
    hp_current: curHpVal,
    hp_max: maxHpVal,
    temp_hp: Math.max(0, parseInt(document.getElementById('dm-edit-temp-hp')?.value, 10) || 0),
    speed: Math.max(0, parseInt(document.getElementById('dm-edit-speed')?.value, 10) || 30),
    initiative_bonus: parseInt(document.getElementById('dm-edit-init-bonus')?.value, 10) || 0,
    max_actions: parseDmNum('dm-edit-max-actions', 1, 0, 10),
    max_bonus_actions: parseDmNum('dm-edit-max-bonus-actions', 1, 0, 10),
    max_reactions: parseDmNum('dm-edit-max-reactions', 1, 0, 10),
    extra_attacks: parseDmNum('dm-edit-extra-attacks', 1, 1, 10),
    common_action_overrides: nextCharOv,
    size: sizePx,
    token_size: sizePx,
    str: parseInt(document.getElementById('dm-edit-str')?.value, 10) || 10,
    dex: parseInt(document.getElementById('dm-edit-dex')?.value, 10) || 10,
    con: parseInt(document.getElementById('dm-edit-con')?.value, 10) || 10,
    int: parseInt(document.getElementById('dm-edit-int')?.value, 10) || 10,
    wis: parseInt(document.getElementById('dm-edit-wis')?.value, 10) || 10,
    cha: chaVal,
    stats: {
      str: parseInt(document.getElementById('dm-edit-str').value, 10) || 10,
      str_bonus: parseInt(document.getElementById('dm-edit-str-bonus')?.value, 10) || 0,
      dex: parseInt(document.getElementById('dm-edit-dex').value, 10) || 10,
      dex_bonus: parseInt(document.getElementById('dm-edit-dex-bonus')?.value, 10) || 0,
      int: parseInt(document.getElementById('dm-edit-int').value, 10) || 10,
      int_bonus: parseInt(document.getElementById('dm-edit-int-bonus')?.value, 10) || 0,
      con: parseInt(document.getElementById('dm-edit-con').value, 10) || 10,
      con_bonus: parseInt(document.getElementById('dm-edit-con-bonus')?.value, 10) || 0,
      wis: parseInt(document.getElementById('dm-edit-wis').value, 10) || 10,
      wis_bonus: parseInt(document.getElementById('dm-edit-wis-bonus')?.value, 10) || 0,
      cha: chaVal,
      cha_bonus: chaBonus,
      chr: chaVal,
      chr_bonus: chaBonus
    },
    ac: parseInt(document.getElementById('dm-edit-ac')?.value, 10) || 10,
    ac_bonus: parseInt(document.getElementById('dm-edit-ac-bonus')?.value, 10) || 0,
    corruption: parseInt(document.getElementById('dm-edit-corruption')?.value, 10) || 0,
    darkness: parseInt(document.getElementById('dm-edit-darkness')?.value, 10) || 0,
    max_darkness: parseInt(document.getElementById('dm-edit-max-darkness')?.value, 10) || 100,
    vision_range: Math.max(1, Math.min(60, parseInt(document.getElementById('dm-edit-vision-range')?.value, 10) || 6)),
    saving_throw_proficiencies: savingThrowProficiencies,
    resistances: defGrid.resistances,
    vulnerabilities: defGrid.vulnerabilities,
    immunities: defGrid.immunities,
    spellcasting_ability: document.getElementById('dm-edit-spell-ability')?.value || 'none',
    assignedAttacks: assignedAttacks,
    presets: assignedAttacks,
    inventory: JSON.parse(JSON.stringify(dmPlayerEquipState.inventory || [])),
    equipment: JSON.parse(JSON.stringify(dmPlayerEquipState.equipment || {})),
    ac_override: normClientAcOverride(dmPlayerEquipState.ac_override)
  };

  // Spell slots (Lvl 1 - 9)
  const prevSlots = (typeof allPlayers !== 'undefined' && allPlayers?.[playerId]?.character?.spell_slots) || {};
  const nextSlots = {};
  let hasSlotInput = false;
  for (let i = 1; i <= 9; i++) {
    const slEl = document.getElementById(`dm-edit-spell-lvl${i}`);
    if (slEl) hasSlotInput = true;
    const curVal = slEl ? Math.max(0, parseInt(slEl.value, 10) || 0) : 0;
    const prevEntry = prevSlots[String(i)];
    const prevMax = (prevEntry && typeof prevEntry === 'object' ? parseInt(prevEntry.max, 10) : parseInt(prevSlots[`max_lvl${i}`], 10)) || 0;
    const safeMax = curVal === 0 && prevMax === 0 ? 0 : Math.max(curVal, prevMax);
    nextSlots[String(i)] = { max: safeMax, current: curVal };
    nextSlots[`lvl${i}`] = curVal;
    nextSlots[`max_lvl${i}`] = safeMax;
  }
  if (hasSlotInput) {
    updatedData.spell_slots = nextSlots;
  }

  const btn = document.getElementById('dm-edit-save-btn');
  if (btn) {
    btn.innerText = "Kaydediliyor...";
    btn.style.backgroundColor = '#3498db';
  }

  socket.emit('updateCharacter', updatedData);
}

function scheduleDmEditorSave() {
  const btn = document.getElementById('dm-edit-save-btn');
  if (btn) {
    btn.innerText = "Bekleniyor...";
    btn.style.backgroundColor = '#f39c12';
  }

  if (dmEditTimeout) clearTimeout(dmEditTimeout);

  const currentEditId = editingPlayerId;
  dmEditTimeout = setTimeout(() => {
    dmEditTimeout = null;
    saveDmEditorState(currentEditId);
  }, 1500);
}

function flushDmEdit() {
  if (dmEditTimeout) {
    clearTimeout(dmEditTimeout);
    dmEditTimeout = null;
    saveDmEditorState(editingPlayerId);
  }
}

const formDmEdit = document.getElementById('dm-edit-form');
if (formDmEdit) {
  formDmEdit.addEventListener('submit', (e) => e.preventDefault());

  const inputs = formDmEdit.querySelectorAll('input, select, textarea');
  inputs.forEach(input => {
    const ev = (input.tagName === 'SELECT' || input.type === 'checkbox') ? 'change' : 'input';
    input.addEventListener(ev, scheduleDmEditorSave);
  });
}

// ============================================================
// DM OYUNCU TOKEN BOYUTU AYARLARI & SAĞ TIK HIZLI MENÜSÜ
// ============================================================

function updateDmSizePillActive(val) {
  const pills = document.querySelectorAll('#dm-player-size-presets .dm-size-pill');
  pills.forEach(p => {
    p.classList.toggle('active', parseInt(p.dataset.size) === parseInt(val));
  });
}

function setPlayerTokenSize(playerId, newSize) {
  if (!playerId || !allPlayers[playerId]) return;
  const safeSize = Math.max(20, Math.min(500, parseInt(newSize) || 50));

  allPlayers[playerId].size = safeSize;
  if (allPlayers[playerId].character) {
    allPlayers[playerId].character.token_size = safeSize;
    allPlayers[playerId].character.size = safeSize;
  }

  // Editör açıksa input ve pill güncelle
  if (editingPlayerId === playerId) {
    const sizeInput = document.getElementById('dm-edit-size');
    if (sizeInput && document.activeElement !== sizeInput) {
      sizeInput.value = safeSize;
    }
    updateDmSizePillActive(safeSize);
  }

  // Token DOM güncelle
  const t = tokens[playerId];
  if (t) {
    applyTokenStyles(t, allPlayers[playerId], false);
    const hpData = extractHp(allPlayers[playerId]);
    if (hpData.hpCurrent != null) updateHpBadge(t, hpData.hpCurrent, hpData.hpMax);
    updateTokenDarknessBar(t, allPlayers[playerId]);
  }

  // Sunucuya bildir
  socket.emit('updatePlayerTokenSize', { playerId, size: safeSize });
  renderPlayerInfo();
}

// Editördeki hızlı boyut hapları (Presets)
document.querySelectorAll('#dm-player-size-presets .dm-size-pill').forEach(pill => {
  pill.addEventListener('click', () => {
    if (!editingPlayerId) return;
    const targetSize = parseInt(pill.dataset.size);
    setPlayerTokenSize(editingPlayerId, targetSize);
  });
});

// Editördeki boyut inputu
const dmEditSizeInput = document.getElementById('dm-edit-size');
if (dmEditSizeInput) {
  dmEditSizeInput.addEventListener('input', (e) => {
    if (!editingPlayerId) return;
    const targetSize = parseInt(e.target.value);
    if (!isNaN(targetSize) && targetSize >= 20) {
      setPlayerTokenSize(editingPlayerId, targetSize);
    }
  });
}

// ============================================================
// DM ITEM FORGE & EŞYA KÜTÜPHANESİ (#module-item-forge)
// ============================================================

function getBg3DmHeaders() {
  return {
    'Content-Type': 'application/json',
    'x-dnd-role': typeof role !== 'undefined' ? role : 'player',
    'x-socket-id': typeof socket !== 'undefined' ? (socket.id || '') : ''
  };
}

function closeGrantItemPopover() {
  const existing = document.getElementById('bg3-grant-item-popover');
  if (existing) existing.remove();
  if (window.__bg3GrantPopoverCleanup) {
    window.__bg3GrantPopoverCleanup();
    window.__bg3GrantPopoverCleanup = null;
  }
}

async function openGrantItemPopover(anchorBtn, item) {
  closeGrantItemPopover();
  if (!item || !anchorBtn) return;

  const esc = (str) => String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const pop = document.createElement('div');
  pop.id = 'bg3-grant-item-popover';
  pop.className = 'bg3-grant-popover';

  pop.innerHTML = `
    <div class="bg3-grant-pop-header">
      <span>🎁 <strong>${esc(item.name)}</strong> Ver</span>
      <button type="button" class="bg3-grant-pop-close" title="Kapat">✕</button>
    </div>
    <div class="bg3-grant-pop-controls">
      <label>Adet: <input type="number" id="bg3-grant-qty" min="1" max="99" value="1"></label>
      <label style="cursor:pointer;"><input type="checkbox" id="bg3-grant-auto-equip"> Otomatik Kuşan</label>
    </div>
    <div id="bg3-grant-targets-list" class="bg3-grant-targets-list"></div>
  `;

  document.body.appendChild(pop);

  const rect = anchorBtn.getBoundingClientRect();
  const popWidth = 248;
  const leftPx = Math.max(8, Math.min(window.innerWidth - popWidth - 8, rect.left - 120));
  const topPx = Math.max(8, Math.min(window.innerHeight - 260, rect.bottom + 6));
  pop.style.left = `${leftPx}px`;
  pop.style.top = `${topPx}px`;

  const targetsEl = pop.querySelector('#bg3-grant-targets-list');
  const seenCharIds = new Set();
  const candidates = [];

  if (typeof allPlayers !== 'undefined' && allPlayers) {
    Object.entries(allPlayers).forEach(([sid, p]) => {
      if (!p || p.role === 'dm' || !p.character) return;
      const cid = p.character.id || null;
      if (cid) seenCharIds.add(String(cid));
      candidates.push({
        playerId: sid,
        characterId: cid,
        name: p.character.name || p.profile?.username || 'Oyuncu',
        className: p.character.class_name || '',
        level: p.character.level || 1,
        online: true
      });
    });
  }

  const renderTargetRows = () => {
    if (!targetsEl) return;
    if (candidates.length === 0) {
      targetsEl.innerHTML = '<div style="font-size:11px; color:#94a3b8; padding:6px;">Oyuncu karakteri bulunamadı.</div>';
      return;
    }
    targetsEl.innerHTML = candidates.map((c, idx) => `
      <button type="button" class="bg3-grant-target-btn" data-grant-idx="${idx}">
        <span class="bg3-grant-dot ${c.online ? 'is-online' : ''}" title="${c.online ? 'Masada Aktif' : 'Kayıtlı Karakter'}"></span>
        <span class="bg3-grant-char-name">${esc(c.name)}</span>
        <span class="bg3-grant-char-meta">${esc(c.className ? `${c.className} ` : '')}Sv.${c.level}</span>
      </button>
    `).join('');

    targetsEl.querySelectorAll('.bg3-grant-target-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const target = candidates[parseInt(btn.dataset.grantIdx, 10)];
        if (!target) return;
        const qty = Math.max(1, parseInt(pop.querySelector('#bg3-grant-qty')?.value, 10) || 1);
        const autoEquip = Boolean(pop.querySelector('#bg3-grant-auto-equip')?.checked);
        btn.disabled = true;

        try {
          const res = await fetch('/api/dm/grant-item', {
            method: 'POST',
            headers: getBg3DmHeaders(),
            body: JSON.stringify({
              characterId: target.characterId,
              playerId: target.playerId,
              itemId: item.id,
              quantity: qty,
              autoEquip,
              socketId: typeof socket !== 'undefined' ? (socket.id || null) : null,
              role: typeof role !== 'undefined' ? role : null
            })
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok || !data.success) {
            alert(data.error || 'Eşya verilemedi.');
            btn.disabled = false;
            return;
          }
          closeGrantItemPopover();
          const grantHtml = `🎁 <strong>${esc(item.name)}</strong>${qty > 1 ? ` x${qty}` : ''} → <strong>${esc(target.name)}</strong> çantasına verildi!`;
          if (window.__webdnd_toast?.show) {
            window.__webdnd_toast.show(grantHtml, { variant: 'success', category: 'item_grant', groupKey: 'item_grant', html: true, durationMs: 3000 });
          }
        } catch (err) {
          alert('Eşya verilirken hata oluştu: ' + err.message);
          btn.disabled = false;
        }
      });
    });
  };

  renderTargetRows();

  // Kayıtlı (çevrimdışı) karakterleri de /api/characters üzerinden ekle
  fetch('/api/characters', { headers: getBg3DmHeaders() })
    .then(r => (r.ok ? r.json() : []))
    .then(list => {
      if (!document.getElementById('bg3-grant-item-popover') || !Array.isArray(list)) return;
      let added = false;
      list.forEach(ch => {
        if (!ch || !ch.id || seenCharIds.has(String(ch.id))) return;
        seenCharIds.add(String(ch.id));
        candidates.push({
          playerId: null,
          characterId: ch.id,
          name: ch.name || 'Karakter',
          className: ch.class_name || '',
          level: ch.level || 1,
          online: false
        });
        added = true;
      });
      if (added) renderTargetRows();
    })
    .catch(() => {});

  pop.querySelector('.bg3-grant-pop-close')?.addEventListener('click', closeGrantItemPopover);
  const onDocClick = (e) => {
    if (!pop.contains(e.target) && e.target !== anchorBtn && !anchorBtn.contains(e.target)) {
      closeGrantItemPopover();
    }
  };
  const onDocKey = (e) => {
    if (e.key === 'Escape') closeGrantItemPopover();
  };
  setTimeout(() => {
    document.addEventListener('click', onDocClick);
    document.addEventListener('keydown', onDocKey);
  }, 0);
  window.__bg3GrantPopoverCleanup = () => {
    document.removeEventListener('click', onDocClick);
    document.removeEventListener('keydown', onDocKey);
  };
}

function renderItemForgeCatalog() {
  const listEl = document.getElementById('item-forge-catalog-list');
  const bg3H = window.__bg3UiHelpers;
  if (!listEl || !bg3H) return;

  const catalog = bg3H.getBg3ItemsCatalog();
  const q = (document.getElementById('item-forge-search')?.value || '').toLowerCase().trim();
  const flt = document.getElementById('item-forge-filter-type')?.value || 'all';
  const visFlt = document.getElementById('item-forge-filter-visibility')?.value || 'all';

  const filtered = catalog.filter(it => {
    if (!it) return false;
    if (flt !== 'all' && it.item_type !== flt) return false;
    if (visFlt === 'hidden' && it.is_player_visible === true) return false;
    if (visFlt === 'visible' && it.is_player_visible !== true) return false;
    if (!q) return true;
    return `${it.name || ''} ${it.description || ''} ${it.item_type || ''}`.toLowerCase().includes(q);
  });

  if (filtered.length === 0) {
    listEl.innerHTML = `<span style="font-size:11px; color:#94a3b8;">${q ? 'Aramayla eşleşen eşya yok.' : 'Bu filtrede eşya yok.'}</span>`;
    return;
  }

  const esc = (str) => String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  listEl.innerHTML = filtered.map(it => {
    const rarity = it.rarity || 'common';
    const rarityLabel = (bg3H.BG3_RARITY_LABELS && bg3H.BG3_RARITY_LABELS[rarity]) || rarity;
    const spec = typeof bg3H.formatItemShortSpec === 'function' ? bg3H.formatItemShortSpec(it) : (it.item_type || '');
    const isVis = Boolean(it.is_player_visible);
    return `
      <div class="bg3-item-catalog-card is-rarity-${esc(rarity)}">
        <div class="bg3-item-catalog-card-meta">
          <div class="bg3-item-catalog-card-title" title="${esc(it.description || '')}">${esc(it.name)}</div>
          <div class="bg3-item-catalog-card-sub">${esc(rarityLabel)} • ${esc(spec)}</div>
        </div>
        <div style="display:flex; gap:3px; flex-shrink:0; align-items:center;">
          <button type="button" class="atk-mini-btn bg3-forge-vis-btn ${isVis ? 'is-open' : 'is-hidden'}" data-item-id="${esc(it.id)}" title="${isVis ? 'Oyuncular görebilir (Tıkla: Gizle)' : 'Sadece DM görür (Tıkla: Oyunculara Aç)'}">${isVis ? '🌐 Açık' : '🔒 Gizli'}</button>
          <button type="button" class="atk-mini-btn bg3-forge-grant-btn" data-item-id="${esc(it.id)}" title="Bu eşyayı bir oyuncuya ver">🎁 Ver</button>
          <button type="button" class="atk-mini-btn bg3-forge-json-btn" data-item-id="${esc(it.id)}" title="JSON olarak kopyala">📋</button>
          <button type="button" class="atk-mini-btn bg3-forge-edit-btn" data-item-id="${esc(it.id)}" title="Düzenle">✏️</button>
          <button type="button" class="atk-mini-btn is-del bg3-forge-del-btn" data-item-id="${esc(it.id)}" title="Sil">🗑</button>
        </div>
      </div>
    `;
  }).join('');

  listEl.querySelectorAll('.bg3-forge-vis-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const targetItem = catalog.find(x => x.id === btn.dataset.itemId);
      if (!targetItem) return;
      const nextVis = !Boolean(targetItem.is_player_visible);
      btn.disabled = true;
      try {
        const res = await fetch(`/api/items/${encodeURIComponent(targetItem.id)}`, {
          method: 'PUT',
          headers: getBg3DmHeaders(),
          body: JSON.stringify({ is_player_visible: nextVis })
        });
        if (res.ok) {
          const data = await res.json();
          const savedItem = data?.item || { ...targetItem, is_player_visible: nextVis };
          const next = catalog.map(x => (x.id === savedItem.id ? savedItem : x));
          bg3H.setBg3ItemsCatalog(next);
          renderItemForgeCatalog();
          if (typeof window.__bg3RefreshOpenEquipWidgets === 'function') window.__bg3RefreshOpenEquipWidgets();
        }
      } catch (err) {
        console.warn('Görünürlük değiştirme hatası:', err);
      } finally {
        btn.disabled = false;
      }
    });
  });

  listEl.querySelectorAll('.bg3-forge-grant-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const targetItem = catalog.find(x => x.id === btn.dataset.itemId);
      if (targetItem) openGrantItemPopover(btn, targetItem);
    });
  });

  listEl.querySelectorAll('.bg3-forge-json-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const targetItem = catalog.find(x => x.id === btn.dataset.itemId);
      if (targetItem) window.__webdnd_copyEntityJson?.('item', targetItem);
    });
  });

  listEl.querySelectorAll('.bg3-forge-edit-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const targetItem = catalog.find(x => x.id === btn.dataset.itemId);
      if (targetItem) loadItemIntoForgeForm(targetItem);
    });
  });

  listEl.querySelectorAll('.bg3-forge-del-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.itemId;
      if (!id || !confirm('Bu eşyayı kütüphaneden silmek istiyor musunuz?')) return;
      try {
        const res = await fetch(`/api/items/${encodeURIComponent(id)}`, {
          method: 'DELETE',
          headers: getBg3DmHeaders()
        });
        if (res.ok) {
          const next = catalog.filter(x => x.id !== id);
          bg3H.setBg3ItemsCatalog(next);
          renderItemForgeCatalog();
          if (typeof window.__bg3RefreshOpenEquipWidgets === 'function') window.__bg3RefreshOpenEquipWidgets();
        }
      } catch (err) {
        console.warn('Eşya silme hatası:', err);
      }
    });
  });
}

function syncItemForgeVisibility() {
  const typeEl = document.getElementById('item-forge-type');
  const wBox = document.getElementById('item-forge-weapon-fields');
  const aBox = document.getElementById('item-forge-armor-fields');
  const cBox = document.getElementById('item-forge-consumable-fields');
  const aTypeEl = document.getElementById('item-forge-a-type');
  const aBaseAcEl = document.getElementById('item-forge-a-baseac');
  const val = typeEl?.value || 'weapon';
  if (wBox) wBox.classList.toggle('hidden', val !== 'weapon');
  if (aBox) aBox.classList.toggle('hidden', val !== 'armor' && val !== 'shield');
  if (cBox) cBox.classList.toggle('hidden', val !== 'consumable');
  if (val === 'shield' && aTypeEl && aTypeEl.value !== 'shield') {
    aTypeEl.value = 'shield';
    if (aBaseAcEl && (!aBaseAcEl.value || Number(aBaseAcEl.value) > 5)) aBaseAcEl.value = '2';
  }
}

function getItemForgeConditionChoices() {
  const list = window.WebDndConditions?.listCanonicalConditions?.();
  if (Array.isArray(list) && list.length > 0) {
    return list.map(c => ({ key: c.key, label: `${c.icon || ''} ${c.label || c.key}`.trim() }));
  }
  return [
    'poisoned', 'frightened', 'charmed', 'paralyzed', 'stunned', 'blinded',
    'prone', 'restrained', 'bleeding', 'burning', 'blessed', 'hasted', 'acid'
  ].map(k => ({ key: k, label: k }));
}

function renderItemForgeConditionCheckboxes() {
  const choices = getItemForgeConditionChoices();
  ['item-forge-fx-immunities', 'item-forge-fx-passives'].forEach(containerId => {
    const el = document.getElementById(containerId);
    if (!el || el.children.length > 0) return;
    el.innerHTML = choices.map(ch => `
      <label class="bg3-forge-fx-check-pill">
        <input type="checkbox" value="${escapeHtml(ch.key)}">
        <span>${escapeHtml(ch.label)}</span>
      </label>
    `).join('');
  });
}

function refreshItemForgePresetDatalist() {
  const dl = document.getElementById('item-forge-preset-datalist');
  if (!dl) return;
  const presets = (typeof window.__webdnd_getAttackPresets === 'function' ? window.__webdnd_getAttackPresets() : null)
    || window.__webdnd_attackPresetsCache
    || (typeof attackPresets !== 'undefined' ? attackPresets : [])
    || [];
  dl.innerHTML = presets.slice(0, 300).map(p => `<option value="${escapeHtml(p.name || p.turkishName || p.id)}"></option>`).join('');
}

function createItemForgeCondRow(data = {}) {
  const row = document.createElement('div');
  row.className = 'bg3-forge-fx-card';
  const w = (data.when && typeof data.when === 'object') ? data.when : { type: typeof data.when === 'string' ? data.when : 'always' };
  const m = data.modifiers || {};
  row.innerHTML = `
    <div class="bg3-forge-fx-card-top">
      <input type="text" class="input-light fx-c-label" placeholder="Etiket (örn: Odak Bonusu)" value="${escapeHtml(data.label || '')}" style="flex:1; font-size:10.5px;">
      <button type="button" class="atk-mini-btn fx-row-del" title="Sil" style="color:#f87171;">✕</button>
    </div>
    <div class="bg3-forge-fx-grid">
      <select class="atk-select fx-c-when">
        <option value="always" ${w.type === 'always' ? 'selected' : ''}>Her Zaman</option>
        <option value="is_concentrating" ${w.type === 'is_concentrating' ? 'selected' : ''}>Odaklanırken</option>
        <option value="hp_below_pct" ${w.type === 'hp_below_pct' ? 'selected' : ''}>Can % Altında</option>
        <option value="hp_full" ${w.type === 'hp_full' ? 'selected' : ''}>Can Tamken</option>
        <option value="target_has_condition" ${w.type === 'target_has_condition' ? 'selected' : ''}>Hedefte Durum Varsa</option>
      </select>
      <select class="atk-select fx-c-kind">
        <option value="" ${!w.attack_kind ? 'selected' : ''}>Tüm Saldırılar</option>
        <option value="melee" ${w.attack_kind === 'melee' ? 'selected' : ''}>Yakın (Melee)</option>
        <option value="ranged" ${w.attack_kind === 'ranged' ? 'selected' : ''}>Menzilli (Ranged)</option>
        <option value="weapon" ${w.attack_kind === 'weapon' ? 'selected' : ''}>Silah (Weapon)</option>
        <option value="spell" ${w.attack_kind === 'spell' ? 'selected' : ''}>Büyü (Spell)</option>
      </select>
      <input type="number" class="input-light fx-c-thresh" placeholder="% (50)" value="${w.threshold ?? ''}" title="hp_below_pct eşiği">
      <input type="text" class="input-light fx-c-condkey" placeholder="Durum key (bleeding)" value="${escapeHtml(w.conditionKey || '')}" title="target_has_condition anahtarı">
    </div>
    <div class="bg3-forge-fx-grid">
      <input type="number" class="input-light fx-c-ac" placeholder="+AC" value="${m.acBonus || ''}" title="+AC">
      <input type="number" class="input-light fx-c-atk" placeholder="+Atk" value="${m.attackRollBonus || ''}" title="+Saldırı Zarı">
      <input type="number" class="input-light fx-c-save" placeholder="+Save" value="${m.saveBonus || ''}" title="+Save">
      <input type="number" class="input-light fx-c-dc" placeholder="+DC" value="${m.spellSaveDcBonus || ''}" title="+Spell Save DC">
      <input type="number" class="input-light fx-c-crit" placeholder="Crit-" value="${m.critThresholdReduction || ''}" title="Kritik eşik azaltma">
    </div>
    <div class="bg3-forge-fx-grid">
      <input type="text" class="input-light fx-c-edice" placeholder="Zar (1d4)" value="${escapeHtml(m.extraDamageDice || '')}">
      <input type="text" class="input-light fx-c-etype" placeholder="Tür (psychic)" value="${escapeHtml(m.extraDamageType || '')}">
      <input type="number" class="input-light fx-c-flat" placeholder="Düz Hasar" value="${m.flatDamageBonus || ''}">
      <input type="text" class="input-light fx-c-ftype" placeholder="Tür (acid)" value="${escapeHtml(m.flatDamageType || '')}">
      <label class="bg3-forge-fx-mini-cb"><input type="checkbox" class="fx-c-adv" ${m.grantAdvantage ? 'checked' : ''}>Adv</label>
    </div>
  `;
  row.querySelector('.fx-row-del')?.addEventListener('click', () => row.remove());
  return row;
}

function createItemForgeTrigRow(data = {}) {
  const row = document.createElement('div');
  row.className = 'bg3-forge-fx-card';
  const e = data.effects || {};
  let initKind = 'bonusDamage';
  let spec = e.bonusDamage || {};
  if (e.thornsDamage) { initKind = 'thornsDamage'; spec = e.thornsDamage; }
  else if (e.heal) { initKind = 'heal'; spec = e.heal; }
  else if (e.tempHp) { initKind = 'tempHp'; spec = e.tempHp; }
  else if (e.applyCondition) { initKind = 'applyCondition'; spec = e.applyCondition; }
  else if (e.grantMovement) { initKind = 'grantMovement'; spec = { flat: e.grantMovement }; }
  row._extraEffects = JSON.parse(JSON.stringify(e));

  const condChoices = getItemForgeConditionChoices();
  row.innerHTML = `
    <div class="bg3-forge-fx-card-top">
      <select class="atk-select fx-t-trigger" style="width:110px;">
        <option value="on_hit" ${data.trigger === 'on_hit' ? 'selected' : ''}>on_hit (İsabet)</option>
        <option value="on_crit" ${data.trigger === 'on_crit' ? 'selected' : ''}>on_crit (Kritik)</option>
        <option value="on_damaged" ${data.trigger === 'on_damaged' ? 'selected' : ''}>on_damaged (Hasar Alınca)</option>
        <option value="turn_start" ${data.trigger === 'turn_start' ? 'selected' : ''}>turn_start (Tur Başı)</option>
        <option value="turn_end" ${data.trigger === 'turn_end' ? 'selected' : ''}>turn_end (Tur Sonu)</option>
        <option value="on_kill" ${data.trigger === 'on_kill' ? 'selected' : ''}>on_kill (Öldürünce)</option>
      </select>
      <input type="text" class="input-light fx-t-label" placeholder="Etiket" value="${escapeHtml(data.label || '')}" style="flex:1; font-size:10.5px;">
      <label class="bg3-forge-fx-mini-cb" title="Tur başına en fazla 1 kez"><input type="checkbox" class="fx-t-once" ${data.oncePerTurn ? 'checked' : ''}>1/Tur</label>
      <button type="button" class="atk-mini-btn fx-row-del" title="Sil" style="color:#f87171;">✕</button>
    </div>
    <div class="bg3-forge-fx-grid">
      <select class="atk-select fx-t-kind">
        <option value="bonusDamage" ${initKind === 'bonusDamage' ? 'selected' : ''}>Ek Hasar</option>
        <option value="thornsDamage" ${initKind === 'thornsDamage' ? 'selected' : ''}>Diken/Misilleme</option>
        <option value="heal" ${initKind === 'heal' ? 'selected' : ''}>Şifa (+HP)</option>
        <option value="tempHp" ${initKind === 'tempHp' ? 'selected' : ''}>Geçici HP</option>
        <option value="applyCondition" ${initKind === 'applyCondition' ? 'selected' : ''}>Durum Uygula</option>
        <option value="grantMovement" ${initKind === 'grantMovement' ? 'selected' : ''}>+Hareket (ft)</option>
      </select>
      <input type="text" class="input-light fx-t-dice" placeholder="Zar (1d6)" value="${escapeHtml(spec.dice || '')}">
      <input type="number" class="input-light fx-t-flat" placeholder="Sabit / ft" value="${spec.flat ?? ''}">
      <input type="text" class="input-light fx-t-type" placeholder="Tür (fire/acid)" value="${escapeHtml(spec.type || '')}">
      <label class="bg3-forge-fx-mini-cb" title="Diken hasarı sadece yakın saldırıda"><input type="checkbox" class="fx-t-melee" ${spec.meleeOnly ? 'checked' : ''}>Yakın</label>
    </div>
    <div class="bg3-forge-fx-grid">
      <select class="atk-select fx-t-condkey">
        <option value="">— Durum (isteğe bağlı) —</option>
        ${condChoices.map(c => `<option value="${escapeHtml(c.key)}" ${spec.key === c.key ? 'selected' : ''}>${escapeHtml(c.label)}</option>`).join('')}
      </select>
      <input type="number" class="input-light fx-t-dur" placeholder="Tur" value="${spec.duration || ''}" title="Durum süresi">
      <select class="atk-select fx-t-target">
        <option value="target" ${(spec.target || '') === 'target' ? 'selected' : ''}>Hedef</option>
        <option value="self" ${spec.target === 'self' ? 'selected' : ''}>Kendi</option>
        <option value="attacker" ${spec.target === 'attacker' ? 'selected' : ''}>Saldıran</option>
      </select>
      <input type="text" class="input-light fx-t-saveab" placeholder="Save (DEX)" value="${escapeHtml(spec.saveAbility || '')}">
      <input type="number" class="input-light fx-t-savedc" placeholder="DC" value="${spec.saveDc || ''}">
    </div>
  `;
  row.querySelector('.fx-row-del')?.addEventListener('click', () => row.remove());
  return row;
}

function createItemForgeAbRow(data = {}) {
  const row = document.createElement('div');
  row.className = 'bg3-forge-fx-card';
  row._inlinePreset = data.inlinePreset ? JSON.parse(JSON.stringify(data.inlinePreset)) : null;
  row._abId = data.id || null;
  row.innerHTML = `
    <div class="bg3-forge-fx-card-top">
      <input type="text" class="input-light fx-a-name" placeholder="Yetenek Adı (Misty Step)" value="${escapeHtml(data.name || '')}" style="flex:1; font-size:10.5px;">
      <button type="button" class="atk-mini-btn fx-row-del" title="Sil" style="color:#f87171;">✕</button>
    </div>
    <div class="bg3-forge-fx-grid">
      <input type="text" class="input-light fx-a-preset" list="item-forge-preset-datalist" placeholder="Bağlı Büyü/Preset" value="${escapeHtml(data.presetName || '')}">
      <select class="atk-select fx-a-cost">
        <option value="action" ${(data.actionCost || 'action') === 'action' ? 'selected' : ''}>Aksiyon</option>
        <option value="bonus_action" ${data.actionCost === 'bonus_action' ? 'selected' : ''}>Bonus</option>
        <option value="reaction" ${data.actionCost === 'reaction' ? 'selected' : ''}>Tepki</option>
        <option value="free" ${data.actionCost === 'free' ? 'selected' : ''}>Serbest</option>
      </select>
      <input type="number" class="input-light fx-a-charges" min="1" max="20" placeholder="Şarj" value="${data.maxCharges ?? 1}" title="Maksimum Şarj">
      <select class="atk-select fx-a-rest">
        <option value="short_rest" ${(data.restType || 'short_rest') === 'short_rest' ? 'selected' : ''}>Kısa Dinlenme</option>
        <option value="long_rest" ${data.restType === 'long_rest' ? 'selected' : ''}>Uzun Dinlenme</option>
        <option value="per_turn" ${data.restType === 'per_turn' ? 'selected' : ''}>Her Tur</option>
      </select>
    </div>
    <input type="text" class="input-light fx-a-desc" placeholder="Kısa açıklama (isteğe bağlı)..." value="${escapeHtml(data.description || '')}" style="width:100%; font-size:10px; margin-top:3px;">
  `;
  row.querySelector('.fx-row-del')?.addEventListener('click', () => row.remove());
  return row;
}

function setItemForgeEffectsForm(rawEffects) {
  renderItemForgeConditionCheckboxes();
  refreshItemForgePresetDatalist();
  const norm = window.WebDndItemEffects?.normalizeItemEffects
    ? window.WebDndItemEffects.normalizeItemEffects(rawEffects)
    : (rawEffects || { conditionImmunities: [], passiveConditions: [], conditionalModifiers: [], triggeredEffects: [], grantedAbilities: [] });

  const immSet = new Set(norm.conditionImmunities || []);
  document.querySelectorAll('#item-forge-fx-immunities input[type="checkbox"]').forEach(cb => { cb.checked = immSet.has(cb.value); });
  const passSet = new Set(norm.passiveConditions || []);
  document.querySelectorAll('#item-forge-fx-passives input[type="checkbox"]').forEach(cb => { cb.checked = passSet.has(cb.value); });

  const condWrap = document.getElementById('item-forge-fx-cond-list');
  if (condWrap) {
    condWrap.innerHTML = '';
    (norm.conditionalModifiers || []).forEach(c => condWrap.appendChild(createItemForgeCondRow(c)));
  }
  const trigWrap = document.getElementById('item-forge-fx-trig-list');
  if (trigWrap) {
    trigWrap.innerHTML = '';
    (norm.triggeredEffects || []).forEach(t => trigWrap.appendChild(createItemForgeTrigRow(t)));
  }
  const abWrap = document.getElementById('item-forge-fx-ab-list');
  if (abWrap) {
    abWrap.innerHTML = '';
    (norm.grantedAbilities || []).forEach(a => abWrap.appendChild(createItemForgeAbRow(a)));
  }

  const sec = document.getElementById('item-forge-effects-section');
  if (sec && window.WebDndItemEffects?.hasAnyItemEffects?.(norm)) {
    sec.open = true;
  }
}

function readItemForgeEffectsForm() {
  const conditionImmunities = Array.from(document.querySelectorAll('#item-forge-fx-immunities input[type="checkbox"]:checked')).map(cb => cb.value);
  const passiveConditions = Array.from(document.querySelectorAll('#item-forge-fx-passives input[type="checkbox"]:checked')).map(cb => cb.value);

  const conditionalModifiers = [];
  document.querySelectorAll('#item-forge-fx-cond-list .bg3-forge-fx-card').forEach(row => {
    const val = cls => String(row.querySelector(`.${cls}`)?.value || '').trim();
    const num = cls => { const n = parseInt(row.querySelector(`.${cls}`)?.value, 10); return Number.isFinite(n) ? n : 0; };
    const whenType = val('fx-c-when') || 'always';
    const when = { type: whenType };
    const atkKind = val('fx-c-kind');
    if (atkKind) when.attack_kind = atkKind;
    if (whenType === 'hp_below_pct') when.threshold = Math.max(1, Math.min(99, num('fx-c-thresh') || 50));
    if (whenType === 'target_has_condition' && val('fx-c-condkey')) when.conditionKey = val('fx-c-condkey');
    conditionalModifiers.push({
      label: val('fx-c-label') || 'Koşullu Bonus',
      when,
      modifiers: {
        acBonus: num('fx-c-ac'),
        attackRollBonus: num('fx-c-atk'),
        saveBonus: num('fx-c-save'),
        spellSaveDcBonus: num('fx-c-dc'),
        critThresholdReduction: Math.max(0, num('fx-c-crit')),
        extraDamageDice: val('fx-c-edice'),
        extraDamageType: val('fx-c-etype') || 'magic',
        flatDamageBonus: num('fx-c-flat'),
        flatDamageType: val('fx-c-ftype') || 'magic',
        grantAdvantage: Boolean(row.querySelector('.fx-c-adv')?.checked)
      }
    });
  });

  const triggeredEffects = [];
  document.querySelectorAll('#item-forge-fx-trig-list .bg3-forge-fx-card').forEach(row => {
    const val = cls => String(row.querySelector(`.${cls}`)?.value || '').trim();
    const num = cls => { const n = parseInt(row.querySelector(`.${cls}`)?.value, 10); return Number.isFinite(n) ? n : 0; };
    const kind = val('fx-t-kind') || 'bonusDamage';
    const effects = {};
    if (kind === 'bonusDamage') {
      effects.bonusDamage = { dice: val('fx-t-dice'), flat: num('fx-t-flat'), type: val('fx-t-type') || 'magic' };
    } else if (kind === 'thornsDamage') {
      effects.thornsDamage = { dice: val('fx-t-dice'), flat: num('fx-t-flat'), type: val('fx-t-type') || 'fire', meleeOnly: Boolean(row.querySelector('.fx-t-melee')?.checked) };
    } else if (kind === 'heal') {
      effects.heal = { dice: val('fx-t-dice'), flat: num('fx-t-flat'), target: val('fx-t-target') || 'self' };
    } else if (kind === 'tempHp') {
      effects.tempHp = { dice: val('fx-t-dice'), flat: num('fx-t-flat'), target: val('fx-t-target') || 'self' };
    } else if (kind === 'applyCondition' && val('fx-t-condkey')) {
      effects.applyCondition = {
        key: val('fx-t-condkey'),
        duration: Math.max(1, num('fx-t-dur') || 1),
        target: val('fx-t-target') || 'target',
        saveAbility: val('fx-t-saveab') || null,
        saveDc: num('fx-t-savedc') || null
      };
    } else if (kind === 'grantMovement') {
      effects.grantMovement = Math.max(0, num('fx-t-flat'));
    }
    triggeredEffects.push({
      trigger: val('fx-t-trigger') || 'on_hit',
      label: val('fx-t-label') || 'Eşya Efekti',
      oncePerTurn: Boolean(row.querySelector('.fx-t-once')?.checked),
      effects
    });
  });

  const grantedAbilities = [];
  document.querySelectorAll('#item-forge-fx-ab-list .bg3-forge-fx-card').forEach(row => {
    const val = cls => String(row.querySelector(`.${cls}`)?.value || '').trim();
    const num = cls => { const n = parseInt(row.querySelector(`.${cls}`)?.value, 10); return Number.isFinite(n) ? n : 1; };
    const name = val('fx-a-name') || val('fx-a-preset');
    if (!name) return;
    grantedAbilities.push({
      ...(row._abId ? { id: row._abId } : {}),
      name,
      presetName: val('fx-a-preset') || '',
      actionCost: val('fx-a-cost') || 'action',
      maxCharges: Math.max(1, num('fx-a-charges') || 1),
      restType: val('fx-a-rest') || 'short_rest',
      description: val('fx-a-desc') || '',
      ...(row._inlinePreset ? { inlinePreset: row._inlinePreset } : {})
    });
  });

  const raw = { conditionImmunities, passiveConditions, conditionalModifiers, triggeredEffects, grantedAbilities };
  return window.WebDndItemEffects?.normalizeItemEffects ? window.WebDndItemEffects.normalizeItemEffects(raw) : raw;
}

function resetItemForgeForm() {
  const setV = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
  setV('item-forge-edit-id', '');
  setV('item-forge-name', '');
  setV('item-forge-type', 'weapon');
  setV('item-forge-rarity', 'common');
  setV('item-forge-weight', '2');
  setV('item-forge-value', '15');
  setV('item-forge-slot-hint', '');
  setV('item-forge-icon', '');
  setV('item-forge-w-cat', 'melee');
  setV('item-forge-w-group', 'martial');
  setV('item-forge-w-subtype', 'other');
  setV('item-forge-w-ench', '0');
  setV('item-forge-w-dice', '1d8');
  setV('item-forge-w-vdice', '');
  setV('item-forge-w-dtype', 'slashing');
  setV('item-forge-w-extra-dice', '');
  setV('item-forge-w-extra-type', 'fire');
  setV('item-forge-w-range', '1');
  document.querySelectorAll('#item-forge-w-props input[type="checkbox"]').forEach(cb => { cb.checked = false; });
  document.querySelectorAll('#item-forge-w-actions input[type="checkbox"]').forEach(cb => { cb.checked = false; });
  setV('item-forge-a-type', 'light');
  setV('item-forge-a-baseac', '12');
  setV('item-forge-a-ench', '0');
  setV('item-forge-a-maxdex', '');
  setV('item-forge-a-minstr', '');
  const stCb = document.getElementById('item-forge-a-stealth');
  if (stCb) stCb.checked = false;
  ['ac', 'save', 'speed', 'vision', 'str', 'dex', 'con', 'int', 'wis', 'cha'].forEach(k => setV(`item-forge-b-${k}`, '0'));
  setV('item-forge-b-res', '');
  setV('item-forge-desc', '');
  const pvCb = document.getElementById('item-forge-player-visible');
  if (pvCb) pvCb.checked = false;
  setV('item-forge-c-subtype', 'potion');
  setV('item-forge-c-action', 'bonus_action');
  setV('item-forge-c-target', 'self');
  setV('item-forge-c-range', '1.5');
  setV('item-forge-c-radius', '1.5');
  setV('item-forge-c-heal', '');
  setV('item-forge-c-temphp', '');
  setV('item-forge-c-dmg', '');
  setV('item-forge-c-dmgtype', '');
  setV('item-forge-c-savestat', '');
  setV('item-forge-c-savedc', '0');
  setV('item-forge-c-preset', '');
  setV('item-forge-c-slot', '0');
  setV('item-forge-c-conds', '');
  setV('item-forge-c-cleanse', '');
  setV('item-forge-c-surface', '');
  setV('item-forge-c-surfdur', '3');
  const cSelfCb = document.getElementById('item-forge-c-self');
  if (cSelfCb) cSelfCb.checked = true;
  setItemForgeEffectsForm(null);
  syncItemForgeVisibility();
}

function loadItemIntoForgeForm(item) {
  if (!item) return;
  const setV = (id, v) => { const el = document.getElementById(id); if (el) el.value = v ?? ''; };
  setV('item-forge-edit-id', item.id || '');
  setV('item-forge-name', item.name || '');
  setV('item-forge-type', item.item_type || 'weapon');
  setV('item-forge-rarity', item.rarity || 'common');
  setV('item-forge-weight', item.weight ?? 1);
  setV('item-forge-value', item.value_gp ?? 0);
  setV('item-forge-slot-hint', item.slot_hint || '');
  setV('item-forge-icon', item.icon_url || '');
  setV('item-forge-desc', item.description || '');
  const pvCb = document.getElementById('item-forge-player-visible');
  if (pvCb) pvCb.checked = Boolean(item.is_player_visible);

  const w = item.weapon_data || {};
  setV('item-forge-w-cat', w.category || 'melee');
  setV('item-forge-w-group', w.weaponGroup || 'martial');
  setV('item-forge-w-subtype', w.weaponSubtype || 'other');
  setV('item-forge-w-ench', w.enchantBonus ?? 0);
  setV('item-forge-w-dice', w.damageDice || '1d8');
  setV('item-forge-w-vdice', w.versatileDice || '');
  setV('item-forge-w-dtype', w.damageType || 'slashing');
  const ex = Array.isArray(w.extraDamage) && w.extraDamage[0] ? w.extraDamage[0] : null;
  setV('item-forge-w-extra-dice', ex ? (ex.dice || '') : '');
  setV('item-forge-w-extra-type', ex ? (ex.type || 'fire') : 'fire');
  setV('item-forge-w-range', w.rangeNormal ?? 1);
  const propSet = new Set(Array.isArray(w.properties) ? w.properties : []);
  document.querySelectorAll('#item-forge-w-props input[type="checkbox"]').forEach(cb => {
    cb.checked = propSet.has(cb.value);
  });
  const actList = Array.isArray(w.weaponActions)
    ? w.weaponActions
    : (window.__bg3UiHelpers?.deriveDefaultWeaponActions ? window.__bg3UiHelpers.deriveDefaultWeaponActions(w) : []);
  const actSet = new Set(actList);
  document.querySelectorAll('#item-forge-w-actions input[type="checkbox"]').forEach(cb => {
    cb.checked = actSet.has(cb.value);
  });

  const a = item.armor_data || {};
  setV('item-forge-a-type', a.armorType || (item.item_type === 'shield' ? 'shield' : 'light'));
  setV('item-forge-a-baseac', a.baseAC ?? (item.item_type === 'shield' ? 2 : 12));
  setV('item-forge-a-ench', a.enchantBonus ?? 0);
  setV('item-forge-a-maxdex', a.maxDexBonus !== null && a.maxDexBonus !== undefined ? a.maxDexBonus : '');
  setV('item-forge-a-minstr', a.minStrength !== null && a.minStrength !== undefined ? a.minStrength : '');
  const stCb = document.getElementById('item-forge-a-stealth');
  if (stCb) stCb.checked = Boolean(a.stealthDisadvantage);

  const sb = item.stat_bonuses || {};
  const ab = sb.abilityBonuses || {};
  setV('item-forge-b-ac', sb.acBonus ?? 0);
  setV('item-forge-b-save', sb.savingThrowBonus ?? 0);
  setV('item-forge-b-speed', sb.speedBonus ?? 0);
  setV('item-forge-b-vision', sb.visionRangeBonus ?? 0);
  ['str', 'dex', 'con', 'int', 'wis', 'cha'].forEach(k => setV(`item-forge-b-${k}`, ab[k] ?? 0));
  setV('item-forge-b-res', Array.isArray(sb.resistances) ? sb.resistances.join(', ') : '');

  const cd = item.consumable_data || item.consumableData || {};
  setV('item-forge-c-subtype', cd.consumableType || 'potion');
  setV('item-forge-c-action', cd.actionCost || (cd.consumableType === 'potion' ? 'bonus_action' : 'action'));
  setV('item-forge-c-target', cd.targetType || 'self');
  setV('item-forge-c-range', cd.rangeCells ?? 1.5);
  setV('item-forge-c-radius', cd.aoeRadius ?? 1.5);
  setV('item-forge-c-heal', cd.healDice || '');
  setV('item-forge-c-temphp', cd.tempHpDice || '');
  setV('item-forge-c-dmg', cd.damageDice || '');
  setV('item-forge-c-dmgtype', cd.damageType || '');
  setV('item-forge-c-savestat', cd.saveStat || '');
  setV('item-forge-c-savedc', cd.saveDc ?? 0);
  setV('item-forge-c-preset', cd.presetName || '');
  setV('item-forge-c-slot', cd.restoreSpellSlotLevel ?? 0);
  setV('item-forge-c-conds', Array.isArray(cd.appliedConditions)
    ? cd.appliedConditions.map(c => `${c.key}:${c.duration ?? 2}`).join(', ')
    : '');
  setV('item-forge-c-cleanse', Array.isArray(cd.cleanseConditions) ? cd.cleanseConditions.join(', ') : '');
  setV('item-forge-c-surface', cd.spawnsSurface?.surfaceType || '');
  setV('item-forge-c-surfdur', cd.spawnsSurface?.durationRounds ?? 3);
  const cSelfCb = document.getElementById('item-forge-c-self');
  if (cSelfCb) cSelfCb.checked = cd.canTargetSelf !== false;

  setItemForgeEffectsForm(item.item_effects || null);
  syncItemForgeVisibility();
}

function initItemForgeModule() {
  const typeEl = document.getElementById('item-forge-type');
  if (typeEl && !typeEl._forgeBound) {
    typeEl._forgeBound = true;
    typeEl.addEventListener('change', syncItemForgeVisibility);
    syncItemForgeVisibility();
  }

  const subtypeEl = document.getElementById('item-forge-w-subtype');
  if (subtypeEl && !subtypeEl._forgeBound) {
    subtypeEl._forgeBound = true;
    subtypeEl.addEventListener('change', () => {
      const bg3H = window.__bg3UiHelpers;
      const defaults = bg3H?.WEAPON_SUBTYPE_DEFAULT_ACTIONS?.[subtypeEl.value] || [];
      const defSet = new Set(defaults);
      document.querySelectorAll('#item-forge-w-actions input[type="checkbox"]').forEach(cb => {
        cb.checked = defSet.has(cb.value);
      });
      // Range veya category için akıllı öneri
      const catEl = document.getElementById('item-forge-w-cat');
      const rangeEl = document.getElementById('item-forge-w-range');
      if (['shortbow', 'longbow', 'light_crossbow', 'heavy_crossbow'].includes(subtypeEl.value)) {
        if (catEl) catEl.value = 'ranged';
        if (rangeEl && Number(rangeEl.value) < 6) rangeEl.value = subtypeEl.value === 'longbow' ? '30' : '16';
      } else if (subtypeEl.value === 'halberd') {
        if (catEl) catEl.value = 'melee';
        if (rangeEl) rangeEl.value = '2';
      }
    });
  }

  const searchEl = document.getElementById('item-forge-search');
  if (searchEl && !searchEl._forgeBound) {
    searchEl._forgeBound = true;
    searchEl.addEventListener('input', renderItemForgeCatalog);
  }
  const filterEl = document.getElementById('item-forge-filter-type');
  if (filterEl && !filterEl._forgeBound) {
    filterEl._forgeBound = true;
    filterEl.addEventListener('change', renderItemForgeCatalog);
  }
  const visFilterEl = document.getElementById('item-forge-filter-visibility');
  if (visFilterEl && !visFilterEl._forgeBound) {
    visFilterEl._forgeBound = true;
    visFilterEl.addEventListener('change', renderItemForgeCatalog);
  }
  const starterToggleEl = document.getElementById('dm-toggle-starter-catalog');
  if (starterToggleEl && !starterToggleEl._forgeBound) {
    starterToggleEl._forgeBound = true;
    if (window.__bg3UiHelpers?.getAllowPlayerStarterCatalog) {
      starterToggleEl.checked = window.__bg3UiHelpers.getAllowPlayerStarterCatalog();
    }
    starterToggleEl.addEventListener('change', async () => {
      const allow = Boolean(starterToggleEl.checked);
      if (window.__bg3UiHelpers?.setAllowPlayerStarterCatalog) {
        window.__bg3UiHelpers.setAllowPlayerStarterCatalog(allow);
      }
      if (typeof socket !== 'undefined') {
        socket.emit('setAllowPlayerStarterCatalog', { allow });
      } else {
        await fetch('/api/dm/item-catalog-settings', {
          method: 'POST',
          headers: getBg3DmHeaders(),
          body: JSON.stringify({ allowPlayerStarterCatalog: allow })
        }).catch(() => {});
      }
    });
  }

  const resetBtn = document.getElementById('btn-item-forge-reset');
  if (resetBtn && !resetBtn._forgeBound) {
    resetBtn._forgeBound = true;
    resetBtn.addEventListener('click', resetItemForgeForm);
  }

  const saveBtn = document.getElementById('btn-item-forge-save');
  if (saveBtn && !saveBtn._forgeBound) {
    saveBtn._forgeBound = true;
    saveBtn.addEventListener('click', async () => {
      const bg3H = window.__bg3UiHelpers;
      const gStr = (id, def = '') => (document.getElementById(id)?.value ?? def).trim();
      const gInt = (id, def = 0) => {
        const v = document.getElementById(id)?.value;
        return (v !== undefined && v !== '') ? (parseInt(v, 10) || 0) : def;
      };

      const name = gStr('item-forge-name');
      if (!name) {
        alert('Lütfen eşya adını girin.');
        return;
      }

      const editId = gStr('item-forge-edit-id');
      const itemType = gStr('item-forge-type', 'weapon');
      const props = Array.from(document.querySelectorAll('#item-forge-w-props input[type="checkbox"]:checked')).map(cb => cb.value);
      const selectedWActions = Array.from(document.querySelectorAll('#item-forge-w-actions input[type="checkbox"]:checked')).map(cb => cb.value);
      const wSubtype = gStr('item-forge-w-subtype', 'other');
      const exDice = gStr('item-forge-w-extra-dice');

      const weapon_data = itemType === 'weapon' ? {
        category: gStr('item-forge-w-cat', 'melee'),
        weaponGroup: gStr('item-forge-w-group', 'martial'),
        weaponSubtype: wSubtype || 'other',
        enchantBonus: gInt('item-forge-w-ench', 0),
        damageDice: gStr('item-forge-w-dice', '1d8') || '1d8',
        versatileDice: gStr('item-forge-w-vdice') || null,
        damageType: gStr('item-forge-w-dtype', 'slashing'),
        extraDamage: exDice ? [{ dice: exDice, type: gStr('item-forge-w-extra-type', 'fire') }] : [],
        rangeNormal: Math.max(1, gInt('item-forge-w-range', 1)),
        rangeLong: gStr('item-forge-w-cat', 'melee') === 'ranged' ? Math.max(4, gInt('item-forge-w-range', 16) * 4) : 1,
        properties: props,
        weaponActions: selectedWActions
      } : null;

      const maxDexRaw = gStr('item-forge-a-maxdex');
      const minStrRaw = gStr('item-forge-a-minstr');
      const armor_data = (itemType === 'armor' || itemType === 'shield') ? {
        armorType: itemType === 'shield' ? 'shield' : gStr('item-forge-a-type', 'light'),
        baseAC: Math.max(0, gInt('item-forge-a-baseac', itemType === 'shield' ? 2 : 12)),
        enchantBonus: gInt('item-forge-a-ench', 0),
        maxDexBonus: maxDexRaw !== '' ? Math.max(0, parseInt(maxDexRaw, 10) || 0) : null,
        minStrength: minStrRaw !== '' ? Math.max(0, parseInt(minStrRaw, 10) || 0) : null,
        stealthDisadvantage: Boolean(document.getElementById('item-forge-a-stealth')?.checked)
      } : null;

      const abilityBonuses = {};
      ['str', 'dex', 'con', 'int', 'wis', 'cha'].forEach(k => {
        const val = gInt(`item-forge-b-${k}`, 0);
        if (val !== 0) abilityBonuses[k] = val;
      });
      const resRaw = gStr('item-forge-b-res');
      const resistances = resRaw ? resRaw.split(',').map(s => s.trim().toLowerCase()).filter(Boolean) : [];
      const stat_bonuses = {
        acBonus: gInt('item-forge-b-ac', 0),
        savingThrowBonus: gInt('item-forge-b-save', 0),
        speedBonus: gInt('item-forge-b-speed', 0),
        visionRangeBonus: gInt('item-forge-b-vision', 0),
        abilityBonuses,
        resistances
      };

      const rawCondStr = gStr('item-forge-c-conds');
      const parsedConsConds = rawCondStr
        ? rawCondStr.split(',').map(part => {
            const [k, d] = part.split(':').map(s => s.trim());
            if (!k) return null;
            return { key: k.toLowerCase(), duration: d !== undefined && d !== '' ? Math.max(0, parseInt(d, 10) || 2) : 2 };
          }).filter(Boolean)
        : [];
      const rawCleanseStr = gStr('item-forge-c-cleanse');
      const parsedCleanse = rawCleanseStr ? rawCleanseStr.split(',').map(s => s.trim().toLowerCase()).filter(Boolean) : [];
      const surfTypeVal = gStr('item-forge-c-surface');
      const rawConsumableData = itemType === 'consumable' ? {
        consumableType: gStr('item-forge-c-subtype', 'potion'),
        actionCost: gStr('item-forge-c-action', 'bonus_action'),
        targetType: gStr('item-forge-c-target', 'self'),
        canTargetSelf: Boolean(document.getElementById('item-forge-c-self')?.checked),
        rangeCells: parseFloat(gStr('item-forge-c-range', '1.5')) || 0,
        aoeRadius: parseFloat(gStr('item-forge-c-radius', '1.5')) || 1.5,
        healDice: gStr('item-forge-c-heal'),
        tempHpDice: gStr('item-forge-c-temphp'),
        damageDice: gStr('item-forge-c-dmg'),
        damageType: gStr('item-forge-c-dmgtype'),
        saveStat: gStr('item-forge-c-savestat'),
        saveDc: gInt('item-forge-c-savedc', 0),
        presetName: gStr('item-forge-c-preset'),
        restoreSpellSlotLevel: gInt('item-forge-c-slot', 0) || null,
        appliedConditions: parsedConsConds,
        cleanseConditions: parsedCleanse,
        spawnsSurface: surfTypeVal ? { surfaceType: surfTypeVal, durationRounds: Math.max(0, gInt('item-forge-c-surfdur', 3)) } : null
      } : {};
      const consumable_data = (itemType === 'consumable' && window.WebDndConsumables?.normalizeConsumableData)
        ? window.WebDndConsumables.normalizeConsumableData(rawConsumableData)
        : rawConsumableData;

      const payload = {
        name,
        item_type: itemType,
        rarity: gStr('item-forge-rarity', 'common'),
        weight: parseFloat(gStr('item-forge-weight', '1')) || 0,
        value_gp: Math.max(0, gInt('item-forge-value', 0)),
        slot_hint: gStr('item-forge-slot-hint') || null,
        icon_url: gStr('item-forge-icon') || null,
        description: gStr('item-forge-desc') || null,
        is_player_visible: Boolean(document.getElementById('item-forge-player-visible')?.checked),
        weapon_data,
        armor_data,
        stat_bonuses,
        item_effects: readItemForgeEffectsForm(),
        consumable_data
      };

      try {
        const res = await fetch(editId ? `/api/items/${encodeURIComponent(editId)}` : '/api/items', {
          method: editId ? 'PUT' : 'POST',
          headers: getBg3DmHeaders(),
          body: JSON.stringify(payload)
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          alert(err.error || 'Eşya kaydedilemedi.');
          return;
        }
        const saved = await res.json();
        const savedItem = saved?.item || saved;
        if (bg3H && savedItem?.id) {
          const cur = bg3H.getBg3ItemsCatalog();
          const idx = cur.findIndex(x => x.id === savedItem.id);
          const next = idx >= 0 ? cur.map(x => (x.id === savedItem.id ? savedItem : x)) : [savedItem, ...cur];
          bg3H.setBg3ItemsCatalog(next);
          renderItemForgeCatalog();
          if (typeof window.__bg3RefreshOpenEquipWidgets === 'function') window.__bg3RefreshOpenEquipWidgets();
        }
        resetItemForgeForm();
        const itemMsg = `⚒️ <strong>"${escapeHtml(name)}"</strong> eşya kütüphanesine kaydedildi!`;
        if (window.__webdnd_toast?.show) {
          window.__webdnd_toast.show(itemMsg, { variant: 'success', category: 'save', groupKey: 'item_save', html: true, durationMs: 2600 });
        }
      } catch (err) {
        console.warn('Item Forge kayıt hatası:', err);
      }
    });
  }

  document.getElementById('btn-item-forge-add-cond')?.addEventListener('click', () => {
    document.getElementById('item-forge-fx-cond-list')?.appendChild(createItemForgeCondRow({ when: { type: 'always' } }));
  });
  document.getElementById('btn-item-forge-add-trig')?.addEventListener('click', () => {
    document.getElementById('item-forge-fx-trig-list')?.appendChild(createItemForgeTrigRow({ trigger: 'on_hit' }));
  });
  document.getElementById('btn-item-forge-add-ab')?.addEventListener('click', () => {
    refreshItemForgePresetDatalist();
    document.getElementById('item-forge-fx-ab-list')?.appendChild(createItemForgeAbRow({ actionCost: 'action', maxCharges: 1, restType: 'short_rest' }));
  });
  renderItemForgeConditionCheckboxes();
  refreshItemForgePresetDatalist();
  renderItemForgeCatalog();
}

window.__bg3RefreshItemForge = renderItemForgeCatalog;
initItemForgeModule();

// ---- DM Oyuncu Token Sağ Tık Hızlı Menüsü ----
