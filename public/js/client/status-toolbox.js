// ============================================================
// WebDND Client — Durum Efektleri & Status Toolbox
// ============================================================

// ============================================================
// STATUS EFFECTS & CUSTOM EFFECT BUILDER (DM TOOLBOX)
// ============================================================

/**
 * Durum efekti kural özetini metin olarak üretir.
 */
function describeStatusRules(effects) {
  if (!effects) return '';
  const parts = [];
  if (effects.dotDamage) parts.push(`🔥 Tur sonu ${effects.dotDamage.min}-${effects.dotDamage.max} hasar`);
  if (effects.blind) parts.push('👁️ Kendi saldırıları dezavantajlı');
  if (effects.paralyzed) parts.push('⚡ Kesin vuruş & kritik (2x)');
  if (effects.shelter) parts.push('🛡️ Hasar almaz (Dokunulmaz)');
  if (effects.prepared) parts.push('🎯 Gelen saldırılar dezavantajlı');
  if (effects.unstoppable) parts.push('🦏 Felç bağışıklığı');

  if (effects.acBonus) parts.push(`🛡️ AC ${effects.acBonus > 0 ? '+' : ''}${effects.acBonus}`);
  if (effects.minAc) parts.push(`🪵 Min AC ${effects.minAc}`);
  if (effects.attackRollBonus) parts.push(`🎯 İsabet ${typeof effects.attackRollBonus === 'string' && !effects.attackRollBonus.startsWith('-') ? '+' : ''}${effects.attackRollBonus}`);
  if (effects.attackRollPenalty) parts.push(`📉 İsabet -${effects.attackRollPenalty}`);
  if (effects.advantageOnAttacks) parts.push('✨ Saldırılarda Avantaj');
  if (effects.disadvantageOnAttacks && !effects.blind) parts.push('🌫️ Saldırılarda Dezavantaj');
  if (effects.grantAdvantageToAttackers) parts.push('🎯 Gelen saldırılara Avantaj');
  if (effects.imposeDisadvantageOnAttackers && !effects.prepared) parts.push('🛡️ Gelen saldırılara Dezavantaj');
  if (effects.autoCritWhenHit && !effects.paralyzed) parts.push('💥 Gelen vuruşlar Otomatik Kritik');
  if (effects.silenced) parts.push('🔇 Susturulmuş (Büyü yapılamaz)');
  if (effects.preventHealing) parts.push('🚫 İyileşme Engelli');
  if (effects.maxHeal) parts.push('🌟 Maksimum İyileşme');
  if (effects.deathWard) parts.push('👼 Ölüm Koruması (1 HP ile kurtulur)');
  if (effects.breakOnDamage) parts.push('💤 Hasar alınca bozulur');
  if (effects.tempHp) parts.push(`💙 +${effects.tempHp} Geçici HP`);
  if (effects.thornsDamage) parts.push(`❄️ Saldırgana ${effects.thornsDamage.amount || 5} diken hasarı`);
  if (effects.extraDamageOnHit) parts.push(`⚔️ Vuruş başına +${effects.extraDamageOnHit.dice || '1d4'} ek hasar`);
  if (effects.extraDamageTakenOnHit) parts.push(`🎯 Alınan vuruş başına +${effects.extraDamageTakenOnHit.dice || '1d6'} hasar`);
  if (effects.weakenPhysicalDamage) parts.push('📉 Fiziksel hasarı yarıya düşürür');
  if (effects.incapacitated) parts.push('💫 Etkisiz (Aksiyon alamaz)');

  // Dirençler
  if (effects.res_all_physical) parts.push('🛡️ Tüm Fiziksel Direnç (0.5x)');
  if (effects.res_all_damage) parts.push('🌟 Tüm Hasarlara Direnç (0.5x)');
  if (effects.res_bludgeoning || effects.resistance === 'bludgeoning') parts.push('🔨 Ezme Direnci (0.5x)');
  if (effects.res_slashing || effects.resistance === 'slashing') parts.push('⚔️ Kesme Direnci (0.5x)');
  if (effects.res_piercing || effects.resistance === 'piercing') parts.push('🏹 Delme Direnci (0.5x)');
  if (effects.res_magic || effects.resistance === 'magic') parts.push('🔮 Büyü Direnci (0.5x)');
  if (effects.res_fire) parts.push('🔥 Ateş Direnci (0.5x)');
  if (effects.res_cold) parts.push('❄️ Soğuk Direnci (0.5x)');
  if (effects.res_lightning) parts.push('⚡ Yıldırım Direnci (0.5x)');
  if (effects.res_acid) parts.push('🧪 Asit Direnci (0.5x)');
  if (effects.res_poison) parts.push('☠️ Zehir Direnci (0.5x)');
  if (effects.res_necrotic) parts.push('💀 Nekrotik Direnci (0.5x)');
  if (effects.res_radiant) parts.push('☀️ Radyant Direnci (0.5x)');
  if (effects.res_psychic) parts.push('🧠 Psişik Direnci (0.5x)');
  if (effects.res_thunder) parts.push('🌩️ Gürleme Direnci (0.5x)');
  if (effects.res_force) parts.push('✨ Kuvvet Direnci (0.5x)');

  // Zayıflıklar
  if (effects.vuln_all_damage) parts.push('💥 Tüm Hasarlara Zayıflık (2x)');
  if (effects.vuln_bludgeoning || effects.vulnerability === 'bludgeoning') parts.push('💥🔨 Ezme Zayıflığı (2x)');
  if (effects.vuln_slashing || effects.vulnerability === 'slashing') parts.push('💥⚔️ Kesme Zayıflığı (2x)');
  if (effects.vuln_piercing || effects.vulnerability === 'piercing') parts.push('💥🏹 Delme Zayıflığı (2x)');
  if (effects.vuln_magic || effects.vulnerability === 'magic') parts.push('💥✨ Büyü Zayıflığı (2x)');
  if (effects.vuln_fire) parts.push('💥🔥 Ateş Zayıflığı (2x)');
  if (effects.vuln_cold) parts.push('💥❄️ Soğuk Zayıflığı (2x)');
  if (effects.vuln_lightning) parts.push('💥⚡ Yıldırım Zayıflığı (2x)');
  if (effects.vuln_acid) parts.push('💥🧪 Asit Zayıflığı (2x)');
  if (effects.vuln_poison) parts.push('💥☠️ Zehir Zayıflığı (2x)');
  if (effects.vuln_necrotic) parts.push('💥💀 Nekrotik Zayıflığı (2x)');
  if (effects.vuln_radiant) parts.push('💥☀️ Radyant Zayıflığı (2x)');
  if (effects.vuln_psychic) parts.push('💥🧠 Psişik Zayıflığı (2x)');

  return parts.join(' | ') || 'Özel Durum Efekti';
}

/**
 * Token düzenleme pencerelerindeki durum efekti ekleme dropdown'ını doldurur.
 */
function populateTokenEditorEffectSelect(selectEl) {
  if (!selectEl) return;
  const prevVal = selectEl.value;
  selectEl.innerHTML = '<option value="">— Durum Efekti Ekle —</option>';

  const presets = (typeof currentStatusPresets !== 'undefined' && Array.isArray(currentStatusPresets)) ? currentStatusPresets : [];
  if (presets.length === 0) return;

  const groupRes = document.createElement('optgroup');
  groupRes.label = '🛡️ Hasar Dirençleri (0.5x)';

  const groupVuln = document.createElement('optgroup');
  groupVuln.label = '💥 Hasar Zayıflıkları (2x)';

  const groupDebuff = document.createElement('optgroup');
  groupDebuff.label = '🔥 Zararlı Durumlar (Debuff)';

  const groupBuff = document.createElement('optgroup');
  groupBuff.label = '✨ Yararlı / Özel Durumlar';

  const groupOther = document.createElement('optgroup');
  groupOther.label = '📜 Özel Şablonlar';

  presets.forEach(p => {
    const opt = document.createElement('option');
    opt.value = p.id;
    const durLabel = p.duration != null ? ` (${p.duration}T)` : ' (Kalıcı)';
    opt.textContent = `${p.icon || '✨'} ${p.name}${durLabel}`;

    const id = p.id || '';
    const name = (p.name || '').toLowerCase();
    const eff = p.effects || {};
    if (id.startsWith('preset_res_') || eff.resistance || eff.res_bludgeoning || eff.res_slashing || eff.res_piercing || eff.res_magic || name.includes('diren')) {
      groupRes.appendChild(opt);
    } else if (id.startsWith('preset_vuln_') || eff.vulnerability || eff.vuln_bludgeoning || eff.vuln_slashing || eff.vuln_piercing || eff.vuln_magic || name.includes('zayıf')) {
      groupVuln.appendChild(opt);
    } else if (eff.dotDamage || eff.blind || eff.paralyzed || ['preset_burn', 'preset_bleed', 'preset_blind', 'preset_paralyzed', 'preset_poison'].includes(id)) {
      groupDebuff.appendChild(opt);
    } else if (eff.shelter || eff.prepared || eff.unstoppable || ['preset_shelter', 'preset_prepared', 'preset_unstoppable'].includes(id)) {
      groupBuff.appendChild(opt);
    } else {
      groupOther.appendChild(opt);
    }
  });

  if (groupRes.children.length > 0) selectEl.appendChild(groupRes);
  if (groupVuln.children.length > 0) selectEl.appendChild(groupVuln);
  if (groupDebuff.children.length > 0) selectEl.appendChild(groupDebuff);
  if (groupBuff.children.length > 0) selectEl.appendChild(groupBuff);
  if (groupOther.children.length > 0) selectEl.appendChild(groupOther);

  if (prevVal) selectEl.value = prevVal;
}

/**
 * Hedef seçim kutusunu doldurur.
 */
function populateStatusTargetSelect() {
  const select = document.getElementById('status-target-select');
  if (!select) return;

  const currentVal = select.value;
  select.innerHTML = '<option value="selected">-- Seçili Hedefler (Haritadakiler) --</option>';

  // Markerlar
  const markerGroup = document.createElement('optgroup');
  markerGroup.label = '👾 Canavarlar / Markerlar';
  Object.values(window.__webdnd_markers || {}).forEach(m => {
    const opt = document.createElement('option');
    opt.value = `marker:${m.id}`;
    opt.textContent = `[Marker] ${m.name || 'NPC'} (HP: ${m.hp ?? '?'})`;
    markerGroup.appendChild(opt);
  });
  if (markerGroup.children.length > 0) select.appendChild(markerGroup);

  // Oyuncular
  const playerGroup = document.createElement('optgroup');
  playerGroup.label = '🛡️ Oyuncular';
  Object.values(allPlayers).forEach(p => {
    if (p.role === 'dm' || !p.character) return;
    const opt = document.createElement('option');
    opt.value = `character:${p.character.id || p.id}`;
    opt.textContent = `[Oyuncu] ${p.character.name} (HP: ${p.character.hp_current}/${p.character.hp_max})`;
    playerGroup.appendChild(opt);
  });
  if (playerGroup.children.length > 0) select.appendChild(playerGroup);

  if (currentVal) select.value = currentVal;
  renderTargetActiveEffectsList();
}

/**
 * Seçili hedefin üzerindeki aktif efektleri listeler.
 */
function renderTargetActiveEffectsList() {
  const container = document.getElementById('status-target-active-effects');
  const select = document.getElementById('status-target-select');
  if (!container || !select) return;

  container.innerHTML = '';
  const val = select.value;
  const targets = resolveStatusSelectedTargets(val);

  if (targets.length === 0) {
    container.innerHTML = '<span style="font-size:11px; color:#7f8c8d; font-style:italic;">Hedef seçilmedi veya efekt yok.</span>';
    return;
  }

  targets.forEach(t => {
    const activeEffects = t.data?.activeEffects || (t.data?.character && t.data.character.activeEffects) || [];
    if (activeEffects.length === 0) return;

    activeEffects.forEach(eff => {
      const chip = document.createElement('span');
      chip.className = 'status-target-chip';
      const durText = eff.duration != null ? `${eff.duration}T` : '∞';
      chip.innerHTML = `
        <span>${eff.icon || '✨'}</span>
        <strong>${escapeHtml(t.name)}:</strong>
        <span>${escapeHtml(eff.name)} (${durText})</span>
        <span class="chip-del-btn" title="Efekti Kaldır">✕</span>
      `;

      chip.querySelector('.chip-del-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        socket.emit('removeStatusEffect', {
          targetType: t.type,
          targetId: t.id,
          effectId: eff.id
        });
      });

      container.appendChild(chip);
    });
  });

  if (container.children.length === 0) {
    container.innerHTML = '<span style="font-size:11px; color:#7f8c8d; font-style:italic;">Seçili hedef(ler) üzerinde aktif efekt yok.</span>';
  }
}

/**
 * Seçim string'ini hedef nesnelerine dönüştürür.
 */
function resolveStatusSelectedTargets(selectVal) {
  const results = [];
  if (selectVal === 'selected') {
    // Saldırı panelinde veya haritada seçili hedefler varsa onları al
    if (typeof selectedTargets !== 'undefined' && Array.isArray(selectedTargets) && selectedTargets.length > 0) {
      selectedTargets.forEach(st => {
        const liveData = st.type === 'marker' ? window.__webdnd_markers[st.id] : (allPlayers[st.id] || Object.values(allPlayers).find(p => p.character?.id === st.id));
        results.push({ type: st.type, id: st.id, name: st.name, data: liveData || st.data });
      });
    } else {
      // Haritadaki tüm tokenlar arasından ilki veya varsa seçili
      Object.values(window.__webdnd_markers || {}).forEach(m => {
        results.push({ type: 'marker', id: m.id, name: m.name, data: m });
      });
      Object.values(allPlayers).forEach(p => {
        if (p.role !== 'dm' && p.character) {
          results.push({ type: 'character', id: p.character.id || p.id, name: p.character.name, data: p });
        }
      });
    }
  } else if (selectVal && selectVal.includes(':')) {
    const [type, id] = selectVal.split(':');
    if (type === 'marker') {
      const m = window.__webdnd_markers[id];
      if (m) results.push({ type: 'marker', id: m.id, name: m.name, data: m });
    } else if (type === 'character') {
      const p = Object.values(allPlayers).find(item => item.id === id || item.character?.id === id);
      if (p && p.character) results.push({ type: 'character', id: p.character.id || p.id, name: p.character.name, data: p });
    }
  }
  return results;
}

let statusPresetsSearchQuery = '';

let statusPresetsCategory = 'all';

function filterStatusPresetByCategory(preset, cat) {
  if (!cat || cat === 'all') return true;
  const name = (preset.name || '').toLowerCase();
  const eff = preset.effects || {};
  if (cat === 'dot') {
    return Boolean(eff.dotDamage);
  }
  if (cat === 'cc') {
    return Boolean(eff.paralyzed || eff.blind || eff.silenced || name.includes('asleep') || name.includes('uyku') || name.includes('don') || name.includes('dondurul') || name.includes('sersem') || name.includes('proned') || name.includes('frightened') || name.includes('korku'));
  }
  if (cat === 'buff') {
    return Boolean(eff.shelter || eff.prepared || eff.unstoppable || eff.deathWard || eff.advantageOnAttacks || eff.imposeDisadvantageOnAttackers || (eff.acBonus && eff.acBonus > 0) || (eff.attackRollBonus && eff.attackRollBonus > 0) || eff.tempHp || name.includes('bless') || name.includes('haste') || name.includes('invis'));
  }
  if (cat === 'debuff') {
    return Boolean(eff.disadvantageOnAttacks || eff.grantAdvantageToAttackers || eff.preventHealing || (eff.acBonus && eff.acBonus < 0) || eff.breakOnDamage || name.includes('curse') || name.includes('bane') || name.includes('hex') || name.includes('faerie'));
  }
  if (cat === 'env') {
    return name.includes('wet') || name.includes('ıslak') || name.includes('mud') || name.includes('çamur') || name.includes('electr') || name.includes('slip') || name.includes('kaygan') || name.includes('web') || name.includes('ağ') || name.includes('acid') || name.includes('asit');
  }
  return true;
}

let statusGridNeedsRender = false;
let statusSearchDebounceTimer = null;

/**
 * Hazır ve Özel Efekt Şablonlarını çizer.
 */
function renderStatusPresets() {
  const modal = document.getElementById('dm-status-toolbox-modal');
  if (modal && modal.classList.contains('hidden')) {
    statusGridNeedsRender = true;
    return;
  }
  statusGridNeedsRender = false;

  const grid = document.getElementById('status-presets-grid');
  if (!grid) return;

  // Kategori pillerini bir kere bağla
  const catPills = document.getElementById('status-presets-category-pills');
  if (catPills && !catPills._bound) {
    catPills._bound = true;
    catPills.querySelectorAll('.preset-cat-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        catPills.querySelectorAll('.preset-cat-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        statusPresetsCategory = btn.dataset.cat || 'all';
        renderStatusPresets();
      });
    });
  }

  grid.innerHTML = '';

  const allList = Array.isArray(currentStatusPresets) ? currentStatusPresets : [];
  const filtered = allList.filter(preset => {
    if (!filterStatusPresetByCategory(preset, statusPresetsCategory)) return false;
    if (!statusPresetsSearchQuery) return true;
    const n = (preset.name || '').toLowerCase();
    const desc = describeStatusRules(preset.effects).toLowerCase();
    return n.includes(statusPresetsSearchQuery) || desc.includes(statusPresetsSearchQuery);
  });

  const countBadge = document.getElementById('status-presets-count-badge');
  if (countBadge) {
    countBadge.textContent = `${filtered.length} / ${allList.length} Efekt`;
  }

  if (filtered.length === 0) {
    grid.innerHTML = '<div style="grid-column: 1 / -1; text-align: center; padding: 24px 10px; color: #888; font-size: 13px;">Bu kategoride veya aramada eşleşen durum efekti bulunamadı.</div>';
    return;
  }

  filtered.forEach(preset => {
    const card = document.createElement('div');
    card.className = 'status-preset-card';

    const durLabel = preset.duration != null ? `${preset.duration} Tur` : 'Kalıcı';

    card.innerHTML = `
      <div>
        <div class="preset-header">
          <span class="preset-icon">${preset.icon || '✨'}</span>
          <div class="preset-title-wrap">
            <div class="preset-name">${escapeHtml(preset.name)}</div>
          </div>
          <span class="preset-dur-badge">${durLabel}</span>
        </div>
        <div class="preset-desc">${describeStatusRules(preset.effects)}</div>
      </div>
      <div class="preset-actions">
        <button type="button" class="btn-apply-preset" title="Hedefe Uygula">⚡ Uygula</button>
        <button type="button" class="btn-del-preset" title="Şablonu Sil">🗑️</button>
      </div>
    `;

    // Uygula butonu
    card.querySelector('.btn-apply-preset').addEventListener('click', () => {
      applyEffectToCurrentTargets(preset);
    });

    // Sil butonu
    card.querySelector('.btn-del-preset').addEventListener('click', (e) => {
      e.stopPropagation();
      if (confirm(t('confirm_delete_template', { name: preset.name }, `Are you sure you want to permanently delete the "${preset.name}" template?`))) {
        socket.emit('deleteCustomEffect', preset.id);
      }
    });

    grid.appendChild(card);
  });
}

/**
 * Belirli bir efekti o an seçili hedeflere uygular.
 */
function applyEffectToCurrentTargets(effect) {
  const select = document.getElementById('status-target-select');
  const targets = resolveStatusSelectedTargets(select ? select.value : 'selected');

  if (targets.length === 0) {
    alert(t('alert_select_target_status', {}, 'Please select at least one TARGET to apply the effect!'));
    return;
  }

  targets.forEach(t => {
    socket.emit('applyStatusEffect', {
      targetType: t.type,
      targetId: t.id,
      effect: effect
    });
  });

  setTimeout(renderTargetActiveEffectsList, 300);
}

/**
 * Status Toolbox Modalı açılış fonksiyonu
 */
function openStatusToolboxModal() {
  const modal = document.getElementById('dm-status-toolbox-modal');
  if (modal) modal.classList.remove('hidden');
  populateStatusTargetSelect();
  renderStatusPresets();
}

function refreshStatusToolboxTargets() {
  const modal = document.getElementById('dm-status-toolbox-modal');
  if (modal && !modal.classList.contains('hidden')) {
    populateStatusTargetSelect();
    renderTargetActiveEffectsList();
  }
}

// Global köprüler
window.__webdnd_openStatusToolbox = openStatusToolboxModal;
window.__webdnd_refreshStatusToolbox = refreshStatusToolboxTargets;

// UI Olay Dinleyicileri
document.addEventListener('DOMContentLoaded', () => {
  // Modal açma & kapama
  const btnOpenToolbox = document.getElementById('btn-dm-status-toolbox');
  if (btnOpenToolbox) {
    btnOpenToolbox.addEventListener('click', openStatusToolboxModal);
  }

  const btnCloseToolbox = document.getElementById('btn-close-status-toolbox');
  if (btnCloseToolbox) {
    btnCloseToolbox.addEventListener('click', () => {
      document.getElementById('dm-status-toolbox-modal').classList.add('hidden');
    });
  }

  const btnCancelToolbox = document.getElementById('btn-cancel-status-toolbox');
  if (btnCancelToolbox) {
    btnCancelToolbox.addEventListener('click', () => {
      document.getElementById('dm-status-toolbox-modal').classList.add('hidden');
    });
  }

  // Hedef değişimi
  const targetSelect = document.getElementById('status-target-select');
  if (targetSelect) {
    targetSelect.addEventListener('change', renderTargetActiveEffectsList);
  }

  // Tab Geçişleri
  document.querySelectorAll('.status-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.status-tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.status-tab-pane').forEach(p => p.classList.remove('active'));

      btn.classList.add('active');
      const tabName = btn.dataset.tab;
      const pane = document.getElementById(`status-tab-${tabName}`);
      if (pane) pane.classList.add('active');
    });
  });

  // Hızlı Emoji Seçici
  const iconInput = document.getElementById('status-builder-icon');
  document.querySelectorAll('.quick-icon-btn').forEach(qBtn => {
    qBtn.addEventListener('click', () => {
      if (iconInput) iconInput.value = qBtn.textContent.trim();
    });
  });

  // DoT Checkbox Toggle
  const dotCheck = document.getElementById('status-rule-dot');
  const dotRow = document.getElementById('status-dot-inputs-row');
  if (dotCheck && dotRow) {
    dotCheck.addEventListener('change', () => {
      if (dotCheck.checked) dotRow.classList.remove('hidden');
      else dotRow.classList.add('hidden');
    });
  }

  // Süresiz Checkbox Toggle
  const permCheck = document.getElementById('status-builder-permanent');
  const durInput = document.getElementById('status-builder-duration');
  if (permCheck && durInput) {
    permCheck.addEventListener('change', () => {
      durInput.disabled = permCheck.checked;
    });
  }

  // Durum Efektleri Arama & Varsayılanları Yükle
  const statusPresetsSearchEl = document.getElementById('status-presets-search');
  if (statusPresetsSearchEl) {
    statusPresetsSearchEl.addEventListener('input', (e) => {
      statusPresetsSearchQuery = (e.target.value || '').toLowerCase().trim();
      clearTimeout(statusSearchDebounceTimer);
      statusSearchDebounceTimer = setTimeout(() => {
        renderStatusPresets();
      }, 120);
    });
  }

  const btnRestoreStatusPresets = document.getElementById('btn-restore-status-presets');
  if (btnRestoreStatusPresets) {
    btnRestoreStatusPresets.addEventListener('click', () => {
      if (confirm('Tüm BG3 durum efekti şablonları (88 adet) varsayılan listeyle senkronize edilsin mi?')) {
        socket.emit('restoreDefaultStatusPresets');
      }
    });
  }

  function readCustomStatusFromBuilder(defaultName = '') {
    const name = document.getElementById('status-builder-name')?.value.trim() || defaultName;
    if (!name) return null;

    const icon = document.getElementById('status-builder-icon')?.value.trim() || '✨';
    const isPermanent = document.getElementById('status-builder-permanent')?.checked;
    const duration = isPermanent ? null : (parseInt(document.getElementById('status-builder-duration')?.value) || 2);

    const hasDot = document.getElementById('status-rule-dot')?.checked;
    const dotMin = parseInt(document.getElementById('status-builder-dot-min')?.value) || 1;
    const dotMax = parseInt(document.getElementById('status-builder-dot-max')?.value) || dotMin;

    const effects = {};
    if (hasDot) effects.dotDamage = { min: dotMin, max: dotMax };
    if (document.getElementById('status-rule-blind')?.checked) effects.blind = true;
    if (document.getElementById('status-rule-paralyzed')?.checked) effects.paralyzed = true;
    if (document.getElementById('status-rule-shelter')?.checked) effects.shelter = true;
    if (document.getElementById('status-rule-prepared')?.checked) effects.prepared = true;
    if (document.getElementById('status-rule-unstoppable')?.checked) effects.unstoppable = true;

    // BG3 Yeni Kurallar
    if (document.getElementById('status-rule-adv-atk')?.checked) effects.advantageOnAttacks = true;
    if (document.getElementById('status-rule-disadv-atk')?.checked) effects.disadvantageOnAttacks = true;
    if (document.getElementById('status-rule-grant-adv')?.checked) effects.grantAdvantageToAttackers = true;
    if (document.getElementById('status-rule-impose-disadv')?.checked) effects.imposeDisadvantageOnAttackers = true;
    if (document.getElementById('status-rule-auto-crit')?.checked) effects.autoCritWhenHit = true;
    if (document.getElementById('status-rule-silenced')?.checked) effects.silenced = true;
    if (document.getElementById('status-rule-prevent-heal')?.checked) effects.preventHealing = true;
    if (document.getElementById('status-rule-max-heal')?.checked) effects.maxHeal = true;
    if (document.getElementById('status-rule-death-ward')?.checked) effects.deathWard = true;
    if (document.getElementById('status-rule-break-dmg')?.checked) effects.breakOnDamage = true;

    const acBonusVal = parseInt(document.getElementById('status-builder-ac-bonus')?.value) || 0;
    if (acBonusVal !== 0) effects.acBonus = acBonusVal;
    const atkBonusVal = parseInt(document.getElementById('status-builder-atk-bonus')?.value) || 0;
    if (atkBonusVal !== 0) effects.attackRollBonus = atkBonusVal;
    const tempHpVal = parseInt(document.getElementById('status-builder-temp-hp')?.value) || 0;
    if (tempHpVal > 0) effects.tempHp = tempHpVal;

    // Hasar Dirençleri
    ['bludgeoning', 'slashing', 'piercing', 'magic', 'fire', 'cold', 'lightning', 'acid', 'poison', 'necrotic', 'radiant', 'psychic'].forEach(dt => {
      if (document.getElementById(`status-rule-res-${dt}`)?.checked) effects[`res_${dt}`] = true;
      if (document.getElementById(`status-rule-vuln-${dt}`)?.checked) effects[`vuln_${dt}`] = true;
    });

    return { name, icon, duration, effects };
  }

  // Özel Efekti Kaydet
  const btnSaveCustom = document.getElementById('btn-save-custom-status');
  if (btnSaveCustom) {
    btnSaveCustom.addEventListener('click', () => {
      const effectObj = readCustomStatusFromBuilder('');
      if (!effectObj) {
        alert(t('alert_give_status_name', {}, 'Please give the effect a Name!'));
        return;
      }

      socket.emit('saveCustomEffect', effectObj);
      alert(t('alert_status_saved', { name: effectObj.name }, `"${effectObj.name}" custom status template saved!`));

      // Şablonlar sekmesine dön
      const presetTabBtn = document.querySelector('.status-tab-btn[data-tab="presets"]');
      if (presetTabBtn) presetTabBtn.click();
    });
  }

  // Özel Efekti Doğrudan Hedefe Uygula
  const btnApplyCustom = document.getElementById('btn-apply-custom-status');
  if (btnApplyCustom) {
    btnApplyCustom.addEventListener('click', () => {
      const effectObj = readCustomStatusFromBuilder('Özel Efekt');
      if (effectObj) applyEffectToCurrentTargets(effectObj);
    });
  }

  // Toplu Saldırı Atama Modal Dinleyicileri
  document.getElementById('btn-dm-batch-assign-attacks')?.addEventListener('click', openBatchAssignModal);
  document.getElementById('btn-close-batch-attacks')?.addEventListener('click', closeBatchAssignModal);
  document.getElementById('btn-cancel-batch-attacks')?.addEventListener('click', closeBatchAssignModal);
  document.getElementById('btn-submit-batch-attacks')?.addEventListener('click', submitBatchAssign);

  // Token arama ve seçim butonları
  document.getElementById('batch-tokens-search')?.addEventListener('input', (e) => {
    renderBatchAssignTokens(e.target.value);
  });
  document.getElementById('batch-tokens-select-all')?.addEventListener('click', () => {
    const markersObj = window.__webdnd_markers || {};
    const query = (document.getElementById('batch-tokens-search')?.value || '').toLowerCase().trim();
    Object.values(markersObj).forEach(m => {
      if (!query || (m.name || '').toLowerCase().includes(query)) {
        batchSelectedTokenIds.add(m.id);
      }
    });
    renderBatchAssignTokens(query);
    updateBatchAssignSummary();
  });
  document.getElementById('batch-tokens-clear-all')?.addEventListener('click', () => {
    batchSelectedTokenIds.clear();
    renderBatchAssignTokens(document.getElementById('batch-tokens-search')?.value || '');
    updateBatchAssignSummary();
  });

  // Saldırı arama ve seçim butonları
  document.getElementById('batch-attacks-search')?.addEventListener('input', (e) => {
    renderBatchAssignPresets(e.target.value);
  });
  document.getElementById('batch-attacks-select-all')?.addEventListener('click', () => {
    const allPresets = typeof window.__webdnd_getAttackPresets === 'function' ? window.__webdnd_getAttackPresets() : [];
    const query = (document.getElementById('batch-attacks-search')?.value || '').toLowerCase().trim();
    allPresets.forEach(p => {
      if (!query || (p.name || '').toLowerCase().includes(query) || (p.stat || '').toLowerCase().includes(query)) {
        batchSelectedAttackIds.add(p.id);
      }
    });
    renderBatchAssignPresets(query);
    updateBatchAssignSummary();
  });
  document.getElementById('batch-attacks-clear-all')?.addEventListener('click', () => {
    batchSelectedAttackIds.clear();
    renderBatchAssignPresets(document.getElementById('batch-attacks-search')?.value || '');
    updateBatchAssignSummary();
  });

  // Token oluşturma saldırı listesini yalnızca ilgili akordeon açıldığında tembel yükle
  const createTokenAttacksEl = document.getElementById('dm-create-token-attacks-list');
  const createTokenDetails = createTokenAttacksEl?.closest('details');
  if (createTokenDetails) {
    if (createTokenDetails.open && typeof populateCreateTokenAttacksList === 'function') {
      populateCreateTokenAttacksList();
    }
    createTokenDetails.addEventListener('toggle', () => {
      if (createTokenDetails.open && typeof populateCreateTokenAttacksList === 'function') {
        populateCreateTokenAttacksList();
      }
    });
  }
});

