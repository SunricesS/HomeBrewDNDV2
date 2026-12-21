// ============================================================
// WebDND — DM AI / JSON Toplu İçerik İçe Aktarıcı & Dışa Aktarma UI
// ============================================================

(function () {
  'use strict';

  const escapeHtml = (str) => String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

  const isDmUser = () => (typeof role !== 'undefined' && role === 'dm');
  const getCI = () => window.WebDndContentImporter || null;

  function showImporterToast(htmlMsg, isError = false) {
    if (window.__webdnd_toast?.show) {
      window.__webdnd_toast.show(htmlMsg, {
        variant: isError ? 'error' : 'success',
        category: isError ? 'error' : 'save',
        groupKey: isError ? 'importer_err' : 'importer_ok',
        html: true,
        durationMs: isError ? 3800 : 2800
      });
      return;
    }
    const host = document.getElementById('game-map') || document.body;
    if (!host) return;
    const toast = document.createElement('div');
    toast.className = `webdnd-toast ${isError ? 'is-error' : 'is-success'}`;
    toast.innerHTML = htmlMsg;
    host.appendChild(toast);
    setTimeout(() => {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 2800);
  }

  async function copyTextToClipboard(text, successMsg) {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      showImporterToast(successMsg || '📋 Panoya kopyalandı!');
      return true;
    } catch (err) {
      showImporterToast(`⚠️ Kopyalanamadı: ${escapeHtml(err.message)}`, true);
      return false;
    }
  }

  window.__webdnd_copyEntityJson = async function (entityType, entity) {
    const CI = getCI();
    if (!CI || typeof CI.exportEntityToBundleJson !== 'function') {
      showImporterToast('⚠️ İçerik modülü henüz hazır değil.', true);
      return;
    }
    const itemsCatalog = window.__bg3UiHelpers?.getBg3ItemsCatalog?.() || [];
    const presetsCatalog = (typeof window.__webdnd_getAttackPresets === 'function' ? window.__webdnd_getAttackPresets() : null)
      || window.__webdnd_attackPresetsBridge?.getPresets?.()
      || window.__webdnd_attackPresetsCache
      || [];
    const jsonStr = CI.exportEntityToBundleJson(entityType, entity, { itemsCatalog, presetsCatalog });
    const labelMap = { item: 'Eşya', preset: 'Büyü/Preset', npc: 'NPC Şablonu' };
    await copyTextToClipboard(
      jsonStr,
      `📋 <strong>${escapeHtml(entity?.name || labelMap[entityType] || 'Kayıt')}</strong> JSON paketi panoya kopyalandı!`
    );
  };

  let currentStep = 1;
  let lastAnalysis = null;
  let activePreviewTab = 'all';
  let selectedKeysSet = new Set();

  function getEl(id) {
    return document.getElementById(id);
  }

  function switchImporterStep(step) {
    currentStep = step === 2 ? 2 : 1;
    const s1 = getEl('dm-imp-step-1');
    const s2 = getEl('dm-imp-step-2');
    const pill1 = getEl('dm-imp-step-pill-1');
    const pill2 = getEl('dm-imp-step-pill-2');
    if (s1) s1.classList.toggle('hidden', currentStep !== 1);
    if (s2) s2.classList.toggle('hidden', currentStep !== 2);
    if (pill1) pill1.classList.toggle('is-active', currentStep === 1);
    if (pill2) pill2.classList.toggle('is-active', currentStep === 2);
  }

  function setImporterInlineError(msg = '') {
    const errInline = getEl('dm-imp-inline-error');
    if (!errInline) return;
    const txtEl = getEl('dm-imp-inline-error-text') || errInline;
    if (!msg) {
      errInline.classList.add('hidden');
      txtEl.textContent = '';
    } else {
      txtEl.textContent = msg;
      errInline.classList.remove('hidden');
    }
  }

  function openAiImporterModal(templateType = 'full_bundle') {
    if (!isDmUser()) {
      showImporterToast('🚫 Bu araç yalnızca DM yetkisine açıktır.', true);
      return;
    }
    const modal = getEl('dm-ai-importer-modal');
    if (!modal) return;

    const sel = getEl('dm-imp-template-type');
    if (sel && ['full_bundle', 'items_only', 'presets_only', 'npcs_only'].includes(templateType)) {
      sel.value = templateType;
    }
    setImporterInlineError('');
    switchImporterStep(1);
    modal.classList.remove('hidden');
  }

  function closeAiImporterModal() {
    const modal = getEl('dm-ai-importer-modal');
    if (modal) modal.classList.add('hidden');
  }

  function formatMod(score) {
    const n = Number(score);
    const val = Number.isFinite(n) ? n : 10;
    const mod = Math.floor((val - 10) / 2);
    return mod >= 0 ? `+${mod}` : `${mod}`;
  }

  function getStatusBadgeHtml(entry) {
    if (entry.status === 'error') {
      return `<span class="dm-imp-status-badge is-error">Hatalı</span>`;
    }
    if (entry.status === 'new') {
      return `<span class="dm-imp-status-badge is-new">Yeni</span>`;
    }
    if (entry.resolutionAction === 'overwrite') {
      return `<span class="dm-imp-status-badge is-overwrite">Üzerine Yazılacak</span>`;
    }
    if (entry.resolutionAction === 'duplicate') {
      return `<span class="dm-imp-status-badge is-duplicate">Kopya Eklenecek</span>`;
    }
    return `<span class="dm-imp-status-badge is-reuse">Mevcut Kullanılacak</span>`;
  }

  function formatDiceObjSummary(diceObj, bonus) {
    if (!diceObj || typeof diceObj !== 'object') return bonus ? `${bonus > 0 ? '+' : ''}${bonus}` : '';
    const parts = [];
    Object.entries(diceObj).forEach(([k, v]) => {
      const cnt = Number(v) || 0;
      if (cnt > 0) parts.push(`${cnt}${k.startsWith('d') ? k : `d${k}`}`);
    });
    if (Number(bonus) > 0) parts.push(`+${Number(bonus)}`);
    else if (Number(bonus) < 0) parts.push(`${Number(bonus)}`);
    return parts.join(' ');
  }

  function buildItemPreviewCard(entry) {
    const it = entry.normalized || {};
    const rarity = it.rarity || 'common';
    const checked = selectedKeysSet.has(entry.key);
    const wd = it.weapon_data || null;
    const ad = it.armor_data || null;
    const sb = it.stat_bonuses || {};

    const chips = [];
    chips.push(`<span class="dm-imp-chip">${escapeHtml(it.item_type || 'item')}</span>`);
    chips.push(`<span class="dm-imp-chip is-rarity-${escapeHtml(rarity)}">${escapeHtml(rarity)}</span>`);
    if (wd) {
      const ench = Number(wd.enchantBonus) || 0;
      chips.push(`<span class="dm-imp-chip">🎲 ${escapeHtml(wd.damageDice || '1d6')}${ench !== 0 ? ` (${ench > 0 ? '+' : ''}${ench})` : ''} ${escapeHtml(wd.damageType || '')}</span>`);
      (wd.properties || []).forEach(p => chips.push(`<span class="dm-imp-chip">${escapeHtml(p)}</span>`));
      (wd.weaponActions || []).forEach(wa => chips.push(`<span class="dm-imp-chip is-accent">⚔️ ${escapeHtml(wa)}</span>`));
    }
    if (ad) {
      const ench = Number(ad.enchantBonus) || 0;
      chips.push(`<span class="dm-imp-chip">🛡️ AC ${ad.baseAC ?? 0}${ench !== 0 ? ` (${ench > 0 ? '+' : ''}${ench})` : ''} (${escapeHtml(ad.armorType || '')})</span>`);
    }
    if (Number(sb.acBonus)) chips.push(`<span class="dm-imp-chip">+${sb.acBonus} AC</span>`);
    if (Array.isArray(sb.resistances) && sb.resistances.length > 0) {
      chips.push(`<span class="dm-imp-chip">🛡️ Direnç: ${escapeHtml(sb.resistances.join(', '))}</span>`);
    }

    const itemEffectsHelper = window.WebDndItemEffects || null;
    if (itemEffectsHelper?.hasAnyItemEffects?.(it.item_effects)) {
      const fxLines = itemEffectsHelper.formatItemEffectsSummary(it) || [];
      const trunc = window.WebDndUiHelpers?.truncateBadgeList
        ? window.WebDndUiHelpers.truncateBadgeList(fxLines, 2, l => l.text)
        : { visible: fxLines.slice(0, 2), overflowCount: Math.max(0, fxLines.length - 2), overflowTooltip: fxLines.slice(2).map(l => l.text).join('\n') };
      trunc.visible.forEach(line => {
        chips.push(`<span class="dm-imp-chip is-accent is-compact-fx" title="${escapeHtml(line.text)}" style="border-color: rgba(168,85,247,0.45); background: rgba(168,85,247,0.14); color:#e9d5ff;">${escapeHtml(line.text)}</span>`);
      });
      if (trunc.overflowCount > 0) {
        chips.push(`<span class="dm-imp-chip is-overflow" title="${escapeHtml(trunc.overflowTooltip)}">+${trunc.overflowCount}</span>`);
      }
    }
    const abilityRefs = entry.references?.abilities || [];
    abilityRefs.forEach(ref => {
      const cls = ref.resolved ? 'is-resolved' : (ref.hasInlinePreset ? 'is-accent' : 'is-unresolved');
      const badgeTxt = ref.resolved
        ? (ref.source === 'bundle' ? 'Pakette' : 'Kütüphanede')
        : (ref.hasInlinePreset ? 'Inline Şablon' : 'Bulunamadı');
      chips.push(`<span class="dm-imp-chip ${cls}">🔗 ${escapeHtml(ref.presetName)} (${badgeTxt})</span>`);
    });

    const isVis = Boolean(it.is_player_visible);
    const visBtn = `<button type="button" class="dm-imp-chip dm-imp-vis-toggle ${isVis ? 'is-resolved' : 'is-unresolved'}" data-vis-entry-key="${escapeHtml(entry.key)}" style="cursor:pointer; font-weight:700;" title="Tıkla: Oyuncu görünürlüğünü aç/kapat">${isVis ? '🌐 Açık' : '🔒 Sadece DM (Gizli)'}</button>`;

    const msgHtml = [
      ...entry.errors.map(e => `<div class="dm-imp-card-msg is-error">⛔ ${escapeHtml(e)}</div>`),
      ...entry.warnings.map(w => `<div class="dm-imp-card-msg is-warn">⚠️ ${escapeHtml(w)}</div>`)
    ].join('');

    return `
      <div class="dm-imp-card is-item is-rarity-${escapeHtml(rarity)} ${entry.status === 'error' ? 'has-error' : ''}">
        <div class="dm-imp-card-top">
          <label class="dm-imp-card-check">
            <input type="checkbox" class="dm-imp-card-cb" data-entry-key="${escapeHtml(entry.key)}" ${checked ? 'checked' : ''} />
            <span class="dm-imp-card-title">⚔️ ${escapeHtml(entry.rawName)}</span>
          </label>
          <div style="display:flex; align-items:center; gap:5px;">
            ${visBtn}
            ${getStatusBadgeHtml(entry)}
          </div>
        </div>
        <div class="dm-imp-chip-row">${chips.join('')}</div>
        ${it.description ? `<div class="dm-imp-card-desc">${escapeHtml(it.description)}</div>` : ''}
        ${msgHtml}
      </div>
    `;
  }

  function buildPresetPreviewCard(entry) {
    const p = entry.normalized || {};
    const checked = selectedKeysSet.has(entry.key);
    const costMap = {
      action: '🟢 Aksiyon',
      bonus_action: '🟠 Bonus',
      reaction: '🟣 Tepki',
      free: '⚪ Serbest'
    };
    const tgtMap = { single: '🎯 Tek', multi: '🎯 Çoklu', aoe: '💥 AoE' };
    const chips = [];
    chips.push(`<span class="dm-imp-chip">${costMap[p.actionCost] || '🟢 Aksiyon'}</span>`);
    chips.push(`<span class="dm-imp-chip">${tgtMap[p.targetType] || '🎯 Tek'}${p.targetType === 'aoe' ? ` (${escapeHtml(p.aoeShape || 'circle')} ${p.aoeRadius || 2})` : ''}</span>`);
    if (p.isSpell) {
      const lvl = Number(p.baseSpellLevel) || 0;
      chips.push(`<span class="dm-imp-chip">✨ ${lvl === 0 ? 'Cantrip (0)' : `Sev. ${lvl}`}</span>`);
    }
    if (p.requiresConcentration) {
      chips.push(`<span class="dm-imp-chip is-conc">🧪 C</span>`);
    }
    if (p.saveStat) {
      chips.push(`<span class="dm-imp-chip">🛡️ ${escapeHtml(p.saveStat)} Save</span>`);
    }
    const poolStr = [
      formatDiceObjSummary(p.dicePools?.phys?.dice, p.dicePools?.phys?.bonus),
      formatDiceObjSummary(p.dicePools?.elem1?.dice, p.dicePools?.elem1?.bonus),
      formatDiceObjSummary(p.dicePools?.elem2?.dice, p.dicePools?.elem2?.bonus)
    ].filter(Boolean).join(' + ');
    if (poolStr) chips.push(`<span class="dm-imp-chip">🎲 ${escapeHtml(poolStr)} (${escapeHtml(p.physicalDamageType || '')})</span>`);
    if (p.healPool) {
      const hStr = formatDiceObjSummary(p.healPool.dice, p.healPool.bonus);
      if (hStr) chips.push(`<span class="dm-imp-chip is-resolved">💚 Şifa ${escapeHtml(hStr)}</span>`);
    }
    (p.appliedConditions || []).forEach(c => {
      chips.push(`<span class="dm-imp-chip is-accent">✨ ${escapeHtml(c.key)}${c.duration ? ` (${c.duration}t)` : ''}</span>`);
    });

    const isVis = Boolean(p.is_player_visible);
    const visBtn = `<button type="button" class="dm-imp-chip dm-imp-vis-toggle ${isVis ? 'is-resolved' : 'is-unresolved'}" data-vis-entry-key="${escapeHtml(entry.key)}" style="cursor:pointer; font-weight:700;" title="Tıkla: Oyuncu görünürlüğünü aç/kapat">${isVis ? '🌐 Açık' : '🔒 Sadece DM (Gizli)'}</button>`;

    const msgHtml = [
      ...entry.errors.map(e => `<div class="dm-imp-card-msg is-error">⛔ ${escapeHtml(e)}</div>`),
      ...entry.warnings.map(w => `<div class="dm-imp-card-msg is-warn">⚠️ ${escapeHtml(w)}</div>`)
    ].join('');

    return `
      <div class="dm-imp-card is-preset ${entry.status === 'error' ? 'has-error' : ''}">
        <div class="dm-imp-card-top">
          <label class="dm-imp-card-check">
            <input type="checkbox" class="dm-imp-card-cb" data-entry-key="${escapeHtml(entry.key)}" ${checked ? 'checked' : ''} />
            <span class="dm-imp-card-title">✨ ${escapeHtml(entry.rawName)}</span>
          </label>
          <div style="display:flex; align-items:center; gap:5px;">
            ${visBtn}
            ${getStatusBadgeHtml(entry)}
          </div>
        </div>
        <div class="dm-imp-chip-row">${chips.join('')}</div>
        ${p.description ? `<div class="dm-imp-card-desc">${escapeHtml(p.description)}</div>` : ''}
        ${msgHtml}
      </div>
    `;
  }

  function buildNpcPreviewCard(entry) {
    const n = entry.normalized || {};
    const st = n.stats || n;
    const checked = selectedKeysSet.has(entry.key);
    const refs = entry.references || { equipment: [], inventory: [], presets: [] };

    const statLine = ['str', 'dex', 'con', 'int', 'wis', 'cha'].map(k => {
      const val = st[k] ?? 10;
      return `<span class="dm-imp-stat-box"><strong>${k.toUpperCase()}</strong> ${val} <small>(${formatMod(val)})</small></span>`;
    }).join('');

    const eqChips = [...(refs.equipment || []), ...(refs.inventory || [])].map(r => {
      const cls = r.resolved ? 'is-resolved' : 'is-unresolved';
      const icon = r.resolved ? '✅' : '⚠️';
      const srcTag = r.resolved ? (r.source === 'bundle' ? 'Paket' : 'Kütüphane') : 'Bulunamadı';
      const slotPrefix = r.slot ? `${r.slot}: ` : '';
      return `<span class="dm-imp-chip ${cls}" title="${r.resolved ? `Eşleşen ID: ${escapeHtml(r.matchedId || '')}` : 'Kütüphanede veya pakette bulunamadı'}">${icon} ${escapeHtml(slotPrefix + r.name)} (${srcTag})</span>`;
    });

    const presetChips = (refs.presets || []).map(r => {
      const cls = r.resolved ? 'is-resolved' : 'is-unresolved';
      const icon = r.resolved ? '✅' : '⚠️';
      const srcTag = r.resolved ? (r.source === 'bundle' ? 'Paket' : 'Kütüphane/Wiki') : 'Bulunamadı';
      return `<span class="dm-imp-chip ${cls}">${icon} ${escapeHtml(r.name)} (${srcTag})</span>`;
    });

    const msgHtml = [
      ...entry.errors.map(e => `<div class="dm-imp-card-msg is-error">⛔ ${escapeHtml(e)}</div>`),
      ...entry.warnings.map(w => `<div class="dm-imp-card-msg is-warn">⚠️ ${escapeHtml(w)}</div>`)
    ].join('');

    return `
      <div class="dm-imp-card is-npc ${entry.status === 'error' ? 'has-error' : ''}">
        <div class="dm-imp-card-top">
          <label class="dm-imp-card-check">
            <input type="checkbox" class="dm-imp-card-cb" data-entry-key="${escapeHtml(entry.key)}" ${checked ? 'checked' : ''} />
            <span class="dm-imp-card-title">🐉 ${escapeHtml(entry.rawName)} <small style="opacity:0.8;">(Lv${n.level || 1} • CR ${escapeHtml(String(n.challenge_rating || '1'))})</small></span>
          </label>
          ${getStatusBadgeHtml(entry)}
        </div>
        <div class="dm-imp-chip-row">
          <span class="dm-imp-chip">❤️ HP ${n.max_hp || 20}</span>
          <span class="dm-imp-chip">🛡️ AC ${n.ac ?? 12}</span>
          <span class="dm-imp-chip">👁️ Görüş ${n.vision_range ?? 6}h</span>
          <span class="dm-imp-chip">⚔️ Ekstra Saldırı: ${n.extra_attacks ?? 1}</span>
          <span class="dm-imp-chip">🟢 Aksiyon: ${n.max_actions ?? 1}</span>
        </div>
        <div class="dm-imp-stat-grid">${statLine}</div>
        ${(eqChips.length > 0 || presetChips.length > 0) ? `
          <div class="dm-imp-ref-section">
            ${eqChips.length > 0 ? `<div class="dm-imp-ref-row"><span class="dm-imp-ref-lbl">Ekipman/Envanter:</span>${eqChips.join('')}</div>` : ''}
            ${presetChips.length > 0 ? `<div class="dm-imp-ref-row"><span class="dm-imp-ref-lbl">Büyüler/Aksiyonlar:</span>${presetChips.join('')}</div>` : ''}
          </div>
        ` : ''}
        ${msgHtml}
      </div>
    `;
  }

  function renderPreviewStep(analysis) {
    lastAnalysis = analysis;
    const summaryEl = getEl('dm-imp-summary-bar');
    const errBox = getEl('dm-imp-errors-box');
    const warnBox = getEl('dm-imp-warnings-box');
    const gridEl = getEl('dm-imp-preview-grid');
    const confirmBtn = getEl('dm-imp-confirm-btn');

    const items = analysis.items || [];
    const presets = analysis.presets || [];
    const npcs = analysis.npcs || [];

    const selectedItems = items.filter(x => selectedKeysSet.has(x.key));
    const selectedPresets = presets.filter(x => selectedKeysSet.has(x.key));
    const selectedNpcs = npcs.filter(x => selectedKeysSet.has(x.key));
    const selectedEntries = [...selectedItems, ...selectedPresets, ...selectedNpcs];
    const hasBlockingError = selectedEntries.some(e => e.errors && e.errors.length > 0) || Boolean(analysis.parseError) || selectedEntries.length === 0;

    if (summaryEl) {
      summaryEl.innerHTML = `
        <span class="dm-imp-sum-pill">⚔️ ${selectedItems.length}/${items.length} Eşya</span>
        <span class="dm-imp-sum-pill">✨ ${selectedPresets.length}/${presets.length} Büyü</span>
        <span class="dm-imp-sum-pill">🐉 ${selectedNpcs.length}/${npcs.length} NPC</span>
        <span class="dm-imp-sum-pill is-new">🟢 ${selectedEntries.filter(x => x.status === 'new').length} Yeni</span>
        <span class="dm-imp-sum-pill is-conflict">🟡 ${selectedEntries.filter(x => x.status === 'conflict').length} Çakışma</span>
        ${analysis.warnings?.length ? `<span class="dm-imp-sum-pill is-warn">⚠️ ${analysis.warnings.length} Uyarı</span>` : ''}
      `;
    }

    const activeErrs = [];
    if (analysis.parseError) activeErrs.push(analysis.parseError);
    selectedEntries.forEach(e => (e.errors || []).forEach(msg => activeErrs.push(`[${e.rawName}] ${msg}`)));
    if (selectedEntries.length === 0 && !analysis.parseError) {
      activeErrs.push('İçe aktarmak için en az bir geçerli kayıt seçmelisiniz.');
    }

    if (errBox) {
      errBox.classList.toggle('hidden', activeErrs.length === 0);
      errBox.innerHTML = activeErrs.length > 0
        ? `<strong>⛔ Engelleyici Hatalar:</strong><ul>${activeErrs.map(e => `<li>${escapeHtml(e)}</li>`).join('')}</ul>`
        : '';
    }

    const warns = analysis.warnings || [];
    if (warnBox) {
      warnBox.classList.toggle('hidden', warns.length === 0);
      warnBox.innerHTML = warns.length > 0
        ? `<strong>⚠️ Otomatik Düzeltme & Referans Uyarıları (${warns.length}):</strong><ul>${warns.map(w => `<li>${escapeHtml(w)}</li>`).join('')}</ul>`
        : '';
    }

    document.querySelectorAll('#dm-imp-preview-tabs .dm-imp-tab-btn').forEach(btn => {
      const tab = btn.dataset.impTab;
      btn.classList.toggle('is-active', tab === activePreviewTab);
      if (tab === 'all') btn.textContent = `Tümü (${items.length + presets.length + npcs.length})`;
      if (tab === 'items') btn.textContent = `Eşyalar (${items.length})`;
      if (tab === 'presets') btn.textContent = `Büyüler (${presets.length})`;
      if (tab === 'npcs') btn.textContent = `NPC'ler (${npcs.length})`;
    });

    if (gridEl) {
      const cards = [];
      if (activePreviewTab === 'all' || activePreviewTab === 'items') {
        items.forEach(it => cards.push(buildItemPreviewCard(it)));
      }
      if (activePreviewTab === 'all' || activePreviewTab === 'presets') {
        presets.forEach(pr => cards.push(buildPresetPreviewCard(pr)));
      }
      if (activePreviewTab === 'all' || activePreviewTab === 'npcs') {
        npcs.forEach(np => cards.push(buildNpcPreviewCard(np)));
      }
      gridEl.innerHTML = cards.length > 0
        ? cards.join('')
        : '<div style="padding:20px; text-align:center; color:#94a3b8;">Bu kategoride kayıt bulunamadı.</div>';

      gridEl.querySelectorAll('.dm-imp-card-cb').forEach(cb => {
        cb.addEventListener('change', () => {
          const k = cb.dataset.entryKey;
          if (!k) return;
          if (cb.checked) selectedKeysSet.add(k);
          else selectedKeysSet.delete(k);
          renderPreviewStep(lastAnalysis);
        });
      });

      gridEl.querySelectorAll('.dm-imp-vis-toggle').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const k = btn.dataset.visEntryKey;
          const targetEntry = (lastAnalysis?.items || []).find(x => x.key === k)
            || (lastAnalysis?.presets || []).find(x => x.key === k);
          if (!targetEntry || !targetEntry.normalized) return;
          targetEntry.normalized.is_player_visible = !Boolean(targetEntry.normalized.is_player_visible);
          renderPreviewStep(lastAnalysis);
        });
      });
    }

    if (confirmBtn) {
      confirmBtn.disabled = hasBlockingError;
      confirmBtn.title = hasBlockingError ? 'Devam etmek için engelleyici hataları düzeltin veya hatalı kartın seçimini kaldırın.' : 'Seçili içerikleri veritabanına aktar';
    }
  }

  async function runDryRunAnalysis() {
    const rawText = getEl('dm-imp-textarea')?.value || '';
    const conflictPolicy = getEl('dm-imp-conflict-policy')?.value || 'reuse';
    const analyzeBtn = getEl('dm-imp-analyze-btn');

    const CI = getCI();
    if (CI && typeof CI.extractAndParseBundle === 'function') {
      const quickParse = CI.extractAndParseBundle(rawText);
      if (!quickParse.ok) {
        setImporterInlineError(quickParse.error);
        return;
      }
    }

    setImporterInlineError('');
    if (analyzeBtn) {
      analyzeBtn.disabled = true;
      analyzeBtn.textContent = '⏳ Analiz ediliyor...';
    }

    try {
      const res = await fetch('/api/dm/import-bundle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bundle: rawText,
          conflictPolicy,
          dryRun: true,
          socketId: typeof socket !== 'undefined' ? socket.id : null,
          role: typeof role !== 'undefined' ? role : null
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setImporterInlineError(data.error || data.parseError || 'Analiz başarısız oldu.');
        return;
      }

      selectedKeysSet = new Set([
        ...(data.items || []).filter(x => x.errors?.length === 0).map(x => x.key),
        ...(data.presets || []).filter(x => x.errors?.length === 0).map(x => x.key),
        ...(data.npcs || []).filter(x => x.errors?.length === 0).map(x => x.key)
      ]);
      activePreviewTab = 'all';
      renderPreviewStep(data);
      switchImporterStep(2);
    } catch (err) {
      setImporterInlineError(`Sunucu bağlantı hatası: ${err.message}`);
    } finally {
      if (analyzeBtn) {
        analyzeBtn.disabled = false;
        analyzeBtn.textContent = '🔍 Analiz Et ve Önizle';
      }
    }
  }

  async function confirmAndCommitImport() {
    if (!lastAnalysis) return;
    const rawText = getEl('dm-imp-textarea')?.value || '';
    const conflictPolicy = getEl('dm-imp-conflict-policy')?.value || 'reuse';
    const confirmBtn = getEl('dm-imp-confirm-btn');

    const selectedKeys = {
      items: (lastAnalysis.items || []).filter(x => selectedKeysSet.has(x.key)).map(x => x.key),
      presets: (lastAnalysis.presets || []).filter(x => selectedKeysSet.has(x.key)).map(x => x.key),
      npcs: (lastAnalysis.npcs || []).filter(x => selectedKeysSet.has(x.key)).map(x => x.key)
    };
    const itemVisibilityOverrides = {};
    (lastAnalysis.items || []).forEach(x => {
      if (x && x.key && x.normalized) {
        itemVisibilityOverrides[x.key] = Boolean(x.normalized.is_player_visible);
      }
    });
    const presetVisibilityOverrides = {};
    (lastAnalysis.presets || []).forEach(x => {
      if (x && x.key && x.normalized) {
        presetVisibilityOverrides[x.key] = Boolean(x.normalized.is_player_visible);
      }
    });

    if (confirmBtn) {
      confirmBtn.disabled = true;
      confirmBtn.textContent = '⏳ Kaydediliyor...';
    }

    try {
      const res = await fetch('/api/dm/import-bundle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bundle: rawText,
          conflictPolicy,
          dryRun: false,
          selectedKeys,
          itemVisibilityOverrides,
          presetVisibilityOverrides,
          socketId: typeof socket !== 'undefined' ? socket.id : null,
          role: typeof role !== 'undefined' ? role : null
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showImporterToast(`⛔ ${escapeHtml(data.error || 'İçe aktarma başarısız.')}`, true);
        if (data.items || data.presets || data.npcs) {
          renderPreviewStep(data);
        }
        return;
      }

      const sum = data.summary || {};
      if (typeof window.__bg3RefreshItemForge === 'function') window.__bg3RefreshItemForge();
      if (window.__webdnd_attackPresetsModal?.renderCatalog) window.__webdnd_attackPresetsModal.renderCatalog();
      if (typeof window.__bg3RefreshOpenEquipWidgets === 'function') window.__bg3RefreshOpenEquipWidgets();

      closeAiImporterModal();
      showImporterToast(
        `✅ İçerik aktarıldı! <strong>${sum.itemsCount || 0} Eşya</strong>, <strong>${sum.presetsCount || 0} Büyü</strong>, <strong>${sum.npcsCount || 0} NPC</strong> işlendi.`
      );
    } catch (err) {
      showImporterToast(`⛔ Kayıt hatası: ${escapeHtml(err.message)}`, true);
    } finally {
      if (confirmBtn) {
        confirmBtn.disabled = false;
        confirmBtn.textContent = '✅ Onayla ve Kaydet';
      }
    }
  }

  function initDmContentImporterUi() {
    document.querySelectorAll('[data-open-ai-importer]').forEach(btn => {
      if (btn._impBound) return;
      btn._impBound = true;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        openAiImporterModal(btn.dataset.openAiImporter || 'full_bundle');
      });
    });

    getEl('dm-imp-close-btn')?.addEventListener('click', closeAiImporterModal);
    getEl('dm-imp-inline-error-close')?.addEventListener('click', () => setImporterInlineError(''));
    getEl('dm-imp-back-btn')?.addEventListener('click', () => switchImporterStep(1));
    getEl('dm-ai-importer-modal')?.addEventListener('click', (e) => {
      if (e.target.id === 'dm-ai-importer-modal') closeAiImporterModal();
    });

    getEl('dm-imp-copy-prompt-btn')?.addEventListener('click', async () => {
      const CI = getCI();
      if (!CI?.buildAiSchemaPrompt) return;
      const tpl = getEl('dm-imp-template-type')?.value || 'full_bundle';
      const promptTxt = CI.buildAiSchemaPrompt(tpl);
      await copyTextToClipboard(promptTxt, '🤖 Güncel BG3 AI Şema Promptu panoya kopyalandı! İstediğin AI sohbetine yapıştır.');
    });

    getEl('dm-imp-fill-sample-btn')?.addEventListener('click', () => {
      const CI = getCI();
      if (!CI?.getSampleImportBundle) return;
      const tpl = getEl('dm-imp-template-type')?.value || 'full_bundle';
      const ta = getEl('dm-imp-textarea');
      if (ta) {
        ta.value = JSON.stringify(CI.getSampleImportBundle(tpl), null, 2);
      }
      setImporterInlineError('');
    });

    const loadFileObj = (file) => {
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const ta = getEl('dm-imp-textarea');
        if (ta) ta.value = String(reader.result || '');
        setImporterInlineError('');
      };
      reader.readAsText(file, 'utf-8');
    };

    getEl('dm-imp-file-input')?.addEventListener('change', (e) => {
      const f = e.target.files?.[0];
      loadFileObj(f);
      e.target.value = '';
    });

    const dropZone = getEl('dm-imp-dropzone');
    if (dropZone) {
      dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropZone.classList.add('is-dragover');
      });
      dropZone.addEventListener('dragleave', () => {
        dropZone.classList.remove('is-dragover');
      });
      dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZone.classList.remove('is-dragover');
        const f = e.dataTransfer?.files?.[0];
        if (f) loadFileObj(f);
      });
    }

    getEl('dm-imp-analyze-btn')?.addEventListener('click', runDryRunAnalysis);
    getEl('dm-imp-confirm-btn')?.addEventListener('click', confirmAndCommitImport);

    document.querySelectorAll('#dm-imp-preview-tabs .dm-imp-tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        activePreviewTab = btn.dataset.impTab || 'all';
        if (lastAnalysis) renderPreviewStep(lastAnalysis);
      });
    });

    getEl('dm-imp-select-all-btn')?.addEventListener('click', () => {
      if (!lastAnalysis) return;
      const all = [...(lastAnalysis.items || []), ...(lastAnalysis.presets || []), ...(lastAnalysis.npcs || [])];
      const allChecked = all.every(x => selectedKeysSet.has(x.key));
      if (allChecked) selectedKeysSet.clear();
      else all.filter(x => x.errors?.length === 0).forEach(x => selectedKeysSet.add(x.key));
      renderPreviewStep(lastAnalysis);
    });
  }

  window.__webdnd_openAiImporterModal = openAiImporterModal;
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDmContentImporterUi);
  } else {
    initDmContentImporterUi();
  }
})();
