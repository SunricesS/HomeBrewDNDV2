// ============================================================
// WebDND — Hazir Saldiri Presetleri Katalog & Olusturucu Modali
// Attack Panel yeniden tasarimi icin izole edilmis modal modulu
// ============================================================

(function () {
  'use strict';

  if (typeof role === 'undefined' || role !== 'dm') return;

  const t = (key, params, fallback) => (window.I18n ? window.I18n.t(key, params, fallback) : (fallback || key));

  const bridge = {
    getPresets: () => window.__webdnd_attackPresetsBridge?.getPresets?.() || [],
    upsertPreset: (preset) => window.__webdnd_attackPresetsBridge?.upsertPreset?.(preset),
    getActivePreset: () => window.__webdnd_attackPresetsBridge?.getActivePreset?.() || null,
    equipPreset: (presetOrId, persist) => window.__webdnd_attackPresetsBridge?.equipPreset?.(presetOrId, persist),
    populatePresetSelect: () => window.__webdnd_attackPresetsBridge?.populatePresetSelect?.(),
    hasAnyDice: (pools) => Boolean(window.__webdnd_attackPresetsBridge?.hasAnyDice?.(pools)),
    getDamageTypeTurkish: (type) => window.__webdnd_attackPresetsBridge?.getDamageTypeTurkish?.(type) || type,
    escapeHtml: (text) => window.__webdnd_attackPresetsBridge?.escapeHtml?.(text) ?? String(text || '')
  };

  // ============================================================
  // HAZIR SALDIRI PRESETLERİ MODAL CONTROLLER
  // ============================================================

  let builderActiveLvl = 1;
  let builderSlotScaling = { 1: null, 2: null, 3: null, 4: null, 5: null, 6: null };
  let builderEditingOriginalPreset = null;

  function readCurrentBuilderPools() {
    const readSteppers = (prefix) => {
      const dice = {};
      [4, 6, 8, 10, 12, 20].forEach(sides => {
        const val = parseInt(document.getElementById(`atk-bpool-${prefix}-d${sides}`)?.value) || 0;
        if (val > 0) dice[sides] = val;
      });
      const bonus = parseInt(document.getElementById(`atk-bpool-${prefix}-bonus`)?.value) || 0;
      return { dice, bonus, weakness: false, resistance: false };
    };

    return {
      phys: readSteppers('phys'),
      elem1: readSteppers('elem1'),
      elem2: readSteppers('elem2')
    };
  }

  function writeBuilderPools(pools) {
    const writeSteppers = (prefix, p) => {
      const d = (p && p.dice) || {};
      [4, 6, 8, 10, 12, 20].forEach(sides => {
        const el = document.getElementById(`atk-bpool-${prefix}-d${sides}`);
        if (el) el.value = d[sides] || d[`d${sides}`] || 0;
      });
      const bonusEl = document.getElementById(`atk-bpool-${prefix}-bonus`);
      if (bonusEl) bonusEl.value = (p && p.bonus) || 0;
    };

    writeSteppers('phys', pools ? (pools.phys || pools.physical) : null);
    writeSteppers('elem1', pools ? pools.elem1 : null);
    writeSteppers('elem2', pools ? pools.elem2 : null);
  }

  function readBuilderHealPool() {
    const dice = {};
    [4, 6, 8, 10, 12, 20].forEach(sides => {
      const val = parseInt(document.getElementById(`atk-bpool-heal-d${sides}`)?.value) || 0;
      if (val > 0) dice[sides] = val;
    });
    const bonus = parseInt(document.getElementById('atk-bpool-heal-bonus')?.value) || 0;
    return { dice, bonus };
  }

  function writeBuilderHealPool(healPool) {
    const d = (healPool && healPool.dice) || {};
    [4, 6, 8, 10, 12, 20].forEach(sides => {
      const el = document.getElementById(`atk-bpool-heal-d${sides}`);
      if (el) el.value = d[sides] || d[`d${sides}`] || 0;
    });
    const bonusEl = document.getElementById('atk-bpool-heal-bonus');
    if (bonusEl) bonusEl.value = (healPool && healPool.bonus) || 0;
  }

  function updateBuilderNatureUI(nature) {
    const healSection = document.getElementById('atk-builder-heal-section');
    const lifestealWrap = document.getElementById('atk-builder-lifesteal-wrap');
    if (nature === 'heal') {
      if (healSection) healSection.style.display = 'block';
      if (lifestealWrap) lifestealWrap.style.display = 'none';
    } else if (nature === 'hybrid') {
      if (healSection) healSection.style.display = 'block';
      if (lifestealWrap) lifestealWrap.style.display = 'block';
    } else {
      if (healSection) healSection.style.display = 'none';
    }
  }

  function updateBuilderLvlTabsUI(lvl) {
    document.querySelectorAll('.atk-lvl-tab-btn').forEach(btn => {
      const btnLvl = parseInt(btn.dataset.lvl);
      if (btnLvl === lvl) btn.classList.add('active');
      else btn.classList.remove('active');
    });

    const tagEl = document.getElementById('atk-builder-pools-lvl-tag');
    if (tagEl) {
      if (lvl === 1) tagEl.textContent = '[Seviye 1 - Taban]';
      else tagEl.textContent = `[Seviye ${lvl} Özel Zar]`;
    }

    const hintEl = document.getElementById('atk-lvl-tab-hint');
    const copyBtn = document.getElementById('btn-copy-base-to-lvl');
    const clearBtn = document.getElementById('btn-clear-curr-lvl');

    if (lvl === 1) {
      if (hintEl) hintEl.innerHTML = `📌 <strong>Seviye 1 (Taban Zar Havuzu)</strong>: Bu seviyedeki zarlar varsayılan hasar olarak kullanılır.`;
      if (copyBtn) copyBtn.style.display = 'none';
      if (clearBtn) clearBtn.style.display = 'none';
    } else {
      const hasCustom = builderSlotScaling[lvl] && bridge.hasAnyDice(builderSlotScaling[lvl]);
      if (hintEl) {
        if (hasCustom) {
          hintEl.innerHTML = `✨ <strong>Seviye ${lvl} Özel Etkisi</strong>: Bu seviyeye özel hasar zarları tanımlandı.`;
        } else {
          hintEl.innerHTML = `ℹ️ <strong>Seviye ${lvl} (Boş)</strong>: Özel zar tanımlanmadı, kullanılırsa <strong>Taban (Lvl 1)</strong> hasarı geçerli olur.`;
        }
      }
      if (copyBtn) copyBtn.style.display = 'inline-block';
      if (clearBtn) clearBtn.style.display = 'inline-block';
    }
  }

  function switchBuilderLevel(targetLvl, saveCurrent = true) {
    const lvl = Math.max(1, Math.min(6, parseInt(targetLvl) || 1));
    if (saveCurrent) {
      const current = readCurrentBuilderPools();
      if (builderActiveLvl === 1 || bridge.hasAnyDice(current)) {
        builderSlotScaling[builderActiveLvl] = current;
      } else {
        builderSlotScaling[builderActiveLvl] = null;
      }
    }

    builderActiveLvl = lvl;
    updateBuilderLvlTabsUI(lvl);

    const poolToLoad = builderSlotScaling[lvl];
    writeBuilderPools(poolToLoad || null);
  }

  function formatPoolSummary(pools) {
    if (!pools) return 'Havuz boş';
    const parts = [];
    const formatPool = (p, label) => {
      if (!p) return;
      const diceParts = [];
      const d = p.dice || {};
      [4, 6, 8, 10, 12, 20].forEach(sides => {
        const count = d[sides] || d[`d${sides}`] || 0;
        if (count > 0) diceParts.push(`${count}d${sides}`);
      });
      if (p.bonus) diceParts.push(p.bonus > 0 ? `+${p.bonus}` : `${p.bonus}`);
      if (diceParts.length > 0) parts.push(`${label}: ${diceParts.join('+')}`);
    };

    formatPool(pools.phys || pools.physical, 'Ana');
    formatPool(pools.elem1, 'Ateş');
    formatPool(pools.elem2, 'Buz');

    return parts.join(' | ') || 'Havuz boş';
  }

  let catalogSearchTerm = '';
  let catalogLevelFilter = 'all';
  let catalogNeedsRender = false;
  let catalogSearchDebounceTimer = null;

  function updateBuilderModeBanner(preset = null) {
    const banner = document.getElementById('atk-builder-mode-banner');
    const text = document.getElementById('atk-builder-mode-text');
    const resetBtn = document.getElementById('btn-builder-reset');
    const saveBtn = document.getElementById('btn-save-atk-preset');

    if (preset && preset.id) {
      if (banner) banner.className = 'atk-builder-mode-banner is-editing';
      if (text) text.innerHTML = `✏️ <strong>Preset Düzenleniyor:</strong> "${bridge.escapeHtml(preset.name)}"`;
      if (resetBtn) resetBtn.style.display = 'inline-block';
      if (saveBtn) saveBtn.textContent = '💾 Değişiklikleri Güncelle';
    } else {
      if (banner) banner.className = 'atk-builder-mode-banner';
      if (text) text.innerHTML = `✨ <strong>Yeni Saldırı Preseti Yarat</strong> <span style="font-size:11px; opacity:0.8;">(Sınırsız)</span>`;
      if (resetBtn) resetBtn.style.display = 'none';
      if (saveBtn) saveBtn.textContent = '💾 Preseti Kaydet';
    }
  }

  function resetPresetBuilder() {
    builderEditingOriginalPreset = null;
    const idInput = document.getElementById('atk-builder-id');
    if (idInput) idInput.value = '';

    const nameInput = document.getElementById('atk-builder-name');
    if (nameInput) nameInput.value = '';

    const statSelect = document.getElementById('atk-builder-stat');
    if (statSelect) statSelect.value = 'STR';

    const physTypeSelect = document.getElementById('atk-builder-phys-type');
    if (physTypeSelect) physTypeSelect.value = 'slashing';

    const countInput = document.getElementById('atk-builder-count');
    if (countInput) countInput.value = '1';

    const isSpellCheck = document.getElementById('atk-builder-is-spell');
    if (isSpellCheck) isSpellCheck.checked = false;

    const consumesSlotCheck = document.getElementById('atk-builder-consumes-slot');
    if (consumesSlotCheck) consumesSlotCheck.checked = false;

    const spellSlotSection = document.getElementById('atk-builder-spell-slot-section');
    if (spellSlotSection) spellSlotSection.style.display = 'none';

    const baseSpellLvlSelect = document.getElementById('atk-builder-base-spell-level');
    if (baseSpellLvlSelect) baseSpellLvlSelect.value = '1';

    const upcastDiceInput = document.getElementById('atk-builder-upcast-dice');
    if (upcastDiceInput) upcastDiceInput.value = '';
    const upcastTargetsInput = document.getElementById('atk-builder-upcast-targets');
    if (upcastTargetsInput) upcastTargetsInput.value = '0';
    const upcastNoteInput = document.getElementById('atk-builder-upcast-note');
    if (upcastNoteInput) upcastNoteInput.value = '';

    const halfMissCheck = document.getElementById('atk-builder-half-miss');
    if (halfMissCheck) halfMissCheck.checked = false;

    const autoHitCheck = document.getElementById('atk-builder-auto-hit');
    if (autoHitCheck) autoHitCheck.checked = false;

    const reviveDeadCheck = document.getElementById('atk-builder-revive-dead');
    if (reviveDeadCheck) reviveDeadCheck.checked = false;

    const reduceMaxHpCheck = document.getElementById('atk-builder-reduce-maxhp');
    if (reduceMaxHpCheck) reduceMaxHpCheck.checked = false;

    const cleanseDebuffsCheck = document.getElementById('atk-builder-cleanse-debuffs');
    if (cleanseDebuffsCheck) cleanseDebuffsCheck.checked = false;

    const saveStatSelect = document.getElementById('atk-builder-save-stat');
    if (saveStatSelect) saveStatSelect.value = '';

    const iconUrlInput = document.getElementById('atk-builder-icon-url');
    if (iconUrlInput) iconUrlInput.value = '';

    const aoeCheck = document.getElementById('atk-builder-is-aoe');
    if (aoeCheck) aoeCheck.checked = false;

    const targetTypeSelect = document.getElementById('atk-builder-target-type');
    if (targetTypeSelect) targetTypeSelect.value = 'single';

    const maxTargetsInput = document.getElementById('atk-builder-max-targets');
    if (maxTargetsInput) maxTargetsInput.value = '3';

    const allowDupCheck = document.getElementById('atk-builder-allow-duplicates');
    if (allowDupCheck) allowDupCheck.checked = true;

    const aoeShapeSelect = document.getElementById('atk-builder-aoe-shape');
    if (aoeShapeSelect) aoeShapeSelect.value = 'circle';

    const aoeRadiusInput = document.getElementById('atk-builder-aoe-radius');
    if (aoeRadiusInput) aoeRadiusInput.value = '2';

    updateTargetingParamsUI('single');

    // Yeni: Delivery Type ve Parametreleri Sıfırla
    const deliverySelect = document.getElementById('atk-builder-delivery-type');
    if (deliverySelect) {
      deliverySelect.value = 'normal';
      updateDeliveryParamsUI('normal');
    }
    const pushInput = document.getElementById('atk-builder-push-cells');
    if (pushInput) pushInput.value = '0';
    const pullInput = document.getElementById('atk-builder-pull-cells');
    if (pullInput) pullInput.value = '0';
    const dashWidthInput = document.getElementById('atk-builder-dash-width');
    if (dashWidthInput) dashWidthInput.value = '50';

    const descInput = document.getElementById('atk-builder-desc');
    if (descInput) descInput.value = '';
    const visCb = document.getElementById('atk-builder-player-visible');
    if (visCb) visCb.checked = true;

    builderSlotScaling = { 1: null, 2: null, 3: null, 4: null, 5: null, 6: null };
    builderActiveLvl = 1;
    writeBuilderPools(null);
    updateBuilderLvlTabsUI(1);

    populateStatusEffectsSelect();
    const statusSelect = document.getElementById('atk-builder-status-effect');
    if (statusSelect) statusSelect.value = '';

    const concCheck = document.getElementById('atk-builder-requires-concentration');
    if (concCheck) concCheck.checked = false;
    const condKeySel = document.getElementById('atk-builder-condition-key');
    if (condKeySel) condKeySel.value = '';
    const condDurInp = document.getElementById('atk-builder-condition-duration');
    if (condDurInp) condDurInp.value = '2';
    const condSaveSel = document.getElementById('atk-builder-condition-save-ability');
    if (condSaveSel) condSaveSel.value = '';
    const condRepeatCb = document.getElementById('atk-builder-condition-repeat-save');
    if (condRepeatCb) condRepeatCb.checked = false;

    // Şifa / Hibrit alanlarını sıfırla
    const natureSelect = document.getElementById('atk-builder-action-nature');
    if (natureSelect) natureSelect.value = 'damage';
    const costSelect = document.getElementById('atk-builder-action-cost');
    if (costSelect) costSelect.value = 'action';
    const reactionKeySelect = document.getElementById('atk-builder-reaction-key');
    if (reactionKeySelect) reactionKeySelect.value = '';
    updateReactionKeyWrapUI('action');
    updateBuilderNatureUI('damage');
    writeBuilderHealPool(null);
    const healTargetSelect = document.getElementById('atk-builder-heal-target');
    if (healTargetSelect) healTargetSelect.value = 'self';
    const lifestealInput = document.getElementById('atk-builder-lifesteal-percent');
    if (lifestealInput) lifestealInput.value = '0';

    updateBuilderModeBanner(null);
  }

  function openNewPresetBuilder() {
    resetPresetBuilder();
    const builderTabBtn = document.querySelector('.atk-tab-btn[data-tab="builder"]');
    if (builderTabBtn) builderTabBtn.click();
  }

  function renderAttackPresetsCatalog() {
    const modal = document.getElementById('dm-attack-presets-modal');
    if (modal && modal.classList.contains('hidden')) {
      catalogNeedsRender = true;
      return;
    }
    catalogNeedsRender = false;

    const grid = document.getElementById('atk-presets-grid');
    if (!grid) return;

    grid.innerHTML = '';

    const term = (catalogSearchTerm || '').toLowerCase().trim();
    const lvlFilter = catalogLevelFilter || 'all';

    const filtered = (bridge.getPresets() || []).filter(preset => {
      if (lvlFilter !== 'all') {
        const pLvl = preset.baseSpellLevel ?? preset.spellLevel ?? 0;
        if (lvlFilter === 'weapon') {
          if (preset.attackType === 'spell' || preset.consumesSpellSlot) return false;
        } else if (lvlFilter === '0') {
          if (preset.attackType !== 'spell' || preset.consumesSpellSlot || pLvl !== 0) return false;
        } else if (['1', '2', '3', '4', '5', '6'].includes(lvlFilter)) {
          if (!preset.consumesSpellSlot || String(pLvl) !== lvlFilter) return false;
        } else if (lvlFilter === 'heal') {
          if (!['heal', 'hybrid', 'buff'].includes(preset.actionNature) && !preset.cleanseTags?.length && !preset.reviveDead) return false;
        } else if (lvlFilter === 'summon') {
          if (!['summon', 'hazard'].includes(preset.actionNature) && !preset.spawnTokenConfig && !preset.spawnTerrainConfig) return false;
        }
      }
      if (!term) return true;
      const matchName = (preset.name || '').toLowerCase().includes(term);
      const matchStat = (preset.stat || '').toLowerCase().includes(term);
      const matchType = (preset.attackType || '').toLowerCase().includes(term) || (preset.physicalDamageType || '').toLowerCase().includes(term);
      const matchSchool = (preset.school || '').toLowerCase().includes(term);
      const matchDesc = (preset.description || '').toLowerCase().includes(term);
      return matchName || matchStat || matchType || matchSchool || matchDesc;
    });

    const countBadge = document.getElementById('atk-catalog-count-badge');
    if (countBadge) {
      countBadge.textContent = filtered.length === (bridge.getPresets() || []).length
        ? `${(bridge.getPresets() || []).length} Preset`
        : `${filtered.length} / ${(bridge.getPresets() || []).length} Preset`;
    }

    if (filtered.length === 0) {
      grid.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 28px 10px; color: #888;">
          <p style="margin: 0 0 12px 0; font-size: 13px;">${term || lvlFilter !== 'all' ? `Seçili filtreyle eşleşen saldırı/büyü preseti bulunamadı.` : 'Henüz kayıtlı saldırı preseti yok.'}</p>
          <div style="display:flex; justify-content:center; gap:8px; flex-wrap:wrap;">
            <button type="button" class="btn primary action-btn" id="btn-empty-create-preset">+ Yeni Preset Yarat</button>
            <button type="button" class="btn secondary" id="btn-empty-load-defaults">📦 210 BG3 Büyüsünü Yükle</button>
          </div>
        </div>
      `;
      const emptyBtn = grid.querySelector('#btn-empty-create-preset');
      if (emptyBtn) emptyBtn.addEventListener('click', openNewPresetBuilder);
      const defaultsBtn = grid.querySelector('#btn-empty-load-defaults');
      if (defaultsBtn) {
        defaultsBtn.addEventListener('click', () => {
          if (confirm('Tüm BG3 büyülerini ve varsayılan saldırı şablonlarını yüklemek istiyor musunuz?')) {
            if (typeof socket !== 'undefined') {
              socket.emit('restoreDefaultAttackPresets');
            }
          }
        });
      }
      return;
    }

    filtered.forEach(preset => {
      const card = document.createElement('div');
      card.className = 'atk-preset-card';
      if (bridge.getActivePreset() && bridge.getActivePreset().id === preset.id) {
        card.classList.add('equipped-active');
      }

      const pLvl = preset.baseSpellLevel ?? preset.spellLevel ?? 0;
      const typeLabel = preset.consumesSpellSlot
        ? `✨ Seviye ${pLvl} Büyü`
        : (preset.attackType === 'spell' ? '✨ Cantrip (Lvl 0)' : `⚔️ ${bridge.getDamageTypeTurkish(preset.physicalDamageType)}`);
      const halfBadge = preset.halfDamageOnMiss ? `<span class="atk-preset-chip" style="background:rgba(230,126,34,0.2); border-color:#e67e22;">🛡️ Iska: ½</span>` : '';
      const autoHitBadge = preset.autoHit ? `<span class="atk-preset-chip" style="background:rgba(250,204,21,0.2); border-color:#facc15; color:#fef08a;">🎯 Kesin İsabet</span>` : '';
      const saveBadge = preset.saveStat ? `<span class="atk-preset-chip" style="background:rgba(148,163,184,0.2); border-color:#94a3b8;">🛡️ ${preset.saveStat} Save</span>` : '';
      const resolvedTargetType = ['single', 'multi', 'aoe'].includes(preset.targetType)
        ? preset.targetType
        : ((preset.isAoe || preset.deliveryType === 'ranged_aoe') ? 'aoe' : ((preset.attackCount || 1) > 1 ? 'multi' : 'single'));
      const shapeLabels = { circle: 'Daire', cone: 'Koni', line: 'Hat', square: 'Kare' };
      const shapeText = shapeLabels[preset.aoeShape] || 'Daire';
      const targetingBadge = resolvedTargetType === 'aoe'
        ? `<span class="atk-preset-chip" style="background:rgba(239,68,68,0.25); border-color:#ef4444; color:#fca5a5;">💥 Alan (${shapeText} ${preset.aoeRadius || 2} Kare)</span>`
        : (resolvedTargetType === 'multi'
          ? `<span class="atk-preset-chip" style="background:rgba(16,185,129,0.22); border-color:#10b981; color:#6ee7b7;">🎯 Çoklu (${preset.maxTargets || Math.max(2, preset.attackCount || 3)} Hedef${preset.allowDuplicateTargets !== false ? ' • xN' : ''})</span>`
          : `<span class="atk-preset-chip" style="background:rgba(148,163,184,0.16); border-color:rgba(148,163,184,0.45); color:#cbd5e1;">🎯 Tek Hedef</span>`);
      const statusBadge = preset.statusEffectsToApply?.length
        ? `<span class="atk-preset-chip" style="background:rgba(241,196,15,0.2); border-color:#f1c40f;">${preset.statusEffectsToApply[0].icon || '✨'} ${bridge.escapeHtml(preset.statusEffectsToApply[0].name)}</span>`
        : '';
      const summonBadge = preset.spawnTokenConfig
        ? `<span class="atk-preset-chip" style="background:rgba(168,85,247,0.25); border-color:#a855f7; color:#e9d5ff;">🐉 Çağrı</span>`
        : '';
      const terrainBadge = preset.spawnTerrainConfig
        ? `<span class="atk-preset-chip" style="background:rgba(217,119,6,0.25); border-color:#f59e0b; color:#fde68a;">🌋 Arazi</span>`
        : '';

      let scalingBadge = '';
      const upScaling = preset.upcastScaling || {};
      const upParts = [];
      if (upScaling.extraDamageDicePerLevel) upParts.push(`+${bridge.escapeHtml(upScaling.extraDamageDicePerLevel)}/Sev`);
      if (Number(upScaling.extraTargetsPerLevel) > 0) upParts.push(`+${upScaling.extraTargetsPerLevel} Hedef/Sev`);
      if (upParts.length > 0) {
        scalingBadge = `<span class="atk-preset-chip" style="background:rgba(56,189,248,0.2); border-color:#38bdf8; color:#7dd3fc;">⚡ Upcast (${upParts.join(', ')})</span>`;
      } else if (preset.consumesSpellSlot && preset.slotScaling) {
        const scaledLvls = Object.keys(preset.slotScaling).filter(l => parseInt(l) > (pLvl || 1) && preset.slotScaling[l] && bridge.hasAnyDice(preset.slotScaling[l].dicePools || preset.slotScaling[l]));
        if (scaledLvls.length > 0) {
          scalingBadge = `<span class="atk-preset-chip" style="background:rgba(56,189,248,0.2); border-color:#38bdf8; color:#7dd3fc;">⚡ Upcast (Lvl ${scaledLvls[0]}-6)</span>`;
        }
      }

      let natureBadge = '';
      if (preset.actionNature === 'heal') {
        natureBadge = `<span class="atk-preset-chip" style="background:rgba(16,185,129,0.25); border-color:#10b981; color:#6ee7b7; font-weight:700;">💚 Şifa</span>`;
      } else if (preset.actionNature === 'hybrid') {
        natureBadge = `<span class="atk-preset-chip" style="background:rgba(239,68,68,0.25); border-color:#ef4444; color:#fca5a5; font-weight:700;">🩸 Hasar + Şifa</span>`;
      } else if (preset.actionNature === 'buff') {
        natureBadge = `<span class="atk-preset-chip" style="background:rgba(56,189,248,0.22); border-color:#38bdf8; color:#bae6fd;">✨ Buff</span>`;
      } else if (preset.actionNature === 'debuff') {
        natureBadge = `<span class="atk-preset-chip" style="background:rgba(244,63,94,0.22); border-color:#f43f5e; color:#fda4af;">🔮 Kontrol</span>`;
      }

      const normCost = window.WebDndActionEconomy ? window.WebDndActionEconomy.normalizeActionCost(preset.actionCost) : (preset.actionCost === 'bonus' ? 'bonus_action' : (preset.actionCost || 'action'));
      const costChip = normCost === 'bonus_action'
        ? `<span class="atk-preset-chip" style="background:rgba(249,115,22,0.22); border-color:#f97316; color:#fdba74;">🟠 Bonus</span>`
        : (normCost === 'reaction'
          ? `<span class="atk-preset-chip" style="background:rgba(168,85,247,0.22); border-color:#a855f7; color:#d8b4fe;">🟣 Tepki</span>`
          : (normCost === 'free'
            ? `<span class="atk-preset-chip" style="background:rgba(148,163,184,0.2); border-color:#94a3b8; color:#e2e8f0;">⚪ Serbest</span>`
            : `<span class="atk-preset-chip" style="background:rgba(34,197,94,0.2); border-color:#22c55e; color:#86efac;">🟢 Aksiyon</span>`));

      let poolSummaryText = formatPoolSummary(preset.dicePools);
      if (preset.healPool && (preset.actionNature === 'heal' || preset.actionNature === 'hybrid')) {
        const healDiceParts = [];
        const hd = preset.healPool.dice || {};
        [4, 6, 8, 10, 12, 20].forEach(s => {
          const c = hd[s] || hd[`d${s}`] || 0;
          if (c > 0) healDiceParts.push(`${c}d${s}`);
        });
        if (preset.healPool.bonus) healDiceParts.push(`+${preset.healPool.bonus}`);
        const healDiceStr = healDiceParts.length > 0 ? healDiceParts.join(' ') : (preset.lifestealPercent ? `%${preset.lifestealPercent} Can Çalma` : '0');
        if (preset.actionNature === 'heal') {
          poolSummaryText = `<span style="color:#34d399; font-weight:600;">💚 Şifa: ${healDiceStr}</span>`;
        } else {
          poolSummaryText += ` | <span style="color:#34d399; font-weight:600;">💚 Şifa: ${healDiceStr}</span>`;
        }
      }

      const iconHtml = preset.iconUrl
        ? `<img src="${bridge.escapeHtml(preset.iconUrl)}" alt="" loading="lazy" decoding="async" style="width:26px; height:26px; border-radius:5px; object-fit:cover; border:1px solid rgba(255,255,255,0.2); flex-shrink:0;" onerror="this.style.display='none'">`
        : '';
      const isPlayerVisible = preset.is_player_visible !== false;
      const visToggleHtml = `<button type="button" class="atk-preset-chip btn-toggle-preset-vis" title="Tıkla: Oyuncu görünürlüğünü değiştir (${isPlayerVisible ? 'Şu an Açık' : 'Şu an Sadece DM'})" style="cursor:pointer; font-weight:700; ${isPlayerVisible ? 'background:rgba(16,185,129,0.18); border-color:#10b981; color:#6ee7b7;' : 'background:rgba(244,63,94,0.22); border-color:#f43f5e; color:#fda4af;'}">${isPlayerVisible ? '🌐 Açık' : '🔒 Gizli'}</button>`;

      card.innerHTML = `
        <div>
          <div class="atk-preset-card-header" style="display:flex; align-items:center; gap:7px;">
            ${iconHtml}
            <span class="atk-preset-card-title" style="flex:1;">${bridge.escapeHtml(preset.name)}</span>
            ${visToggleHtml}
            <span class="atk-preset-chip">${preset.stat}</span>
          </div>
          <div class="atk-preset-badge-row" style="margin: 4px 0; flex-wrap:wrap; gap:3px;">
            ${costChip}
            ${natureBadge}
            <span class="atk-preset-chip">${typeLabel}</span>
            ${scalingBadge}
            ${autoHitBadge}
            ${saveBadge}
            ${halfBadge}
            ${targetingBadge}
            ${summonBadge}
            ${terrainBadge}
            ${statusBadge}
          </div>
          <div class="atk-preset-card-pools">${poolSummaryText}</div>
          ${preset.description ? `<div class="atk-preset-card-desc" style="margin-top:4px;">${bridge.escapeHtml(preset.description)}</div>` : ''}
        </div>
        <div class="atk-preset-card-actions">
          <button type="button" class="btn-equip-preset" title="Bu Saldırıyı Kuşan">⚡ Kuşan</button>
          <button type="button" class="btn-edit-preset" title="Düzenle">✏️</button>
          <button type="button" class="btn-duplicate-preset" title="Kopyala / Çoğalt">📄</button>
          <button type="button" class="btn-export-preset-json dm-only" title="JSON olarak kopyala">📋 JSON</button>
          <button type="button" class="btn-delete-atk-preset" title="Sil">🗑️</button>
        </div>
      `;

      // Görünürlük (🔒 Gizli / 🌐 Açık) hızlı değiştirme butonu
      card.querySelector('.btn-toggle-preset-vis')?.addEventListener('click', (e) => {
        e.stopPropagation();
        const updatedPreset = { ...preset, is_player_visible: preset.is_player_visible === false };
        if (typeof socket !== 'undefined') {
          socket.emit('saveAttackPreset', updatedPreset);
        }
        if (typeof bridge.upsertPreset === 'function') {
          bridge.upsertPreset(updatedPreset);
        }
        renderAttackPresetsCatalog();
      });

      // Kuşan butonu
      card.querySelector('.btn-equip-preset').addEventListener('click', () => {
        bridge.equipPreset(preset.id, true);
        closeAttackPresetsModal();
      });

      // Düzenle butonu
      card.querySelector('.btn-edit-preset').addEventListener('click', () => {
        editPresetInBuilder(preset);
      });

      // Çoğalt (Duplicate) butonu
      card.querySelector('.btn-duplicate-preset').addEventListener('click', () => {
        duplicatePresetInBuilder(preset);
      });

      // JSON Dışa Aktar butonu (DM)
      card.querySelector('.btn-export-preset-json')?.addEventListener('click', (e) => {
        e.stopPropagation();
        window.__webdnd_copyEntityJson?.('preset', preset);
      });

      // Sil butonu
      card.querySelector('.btn-delete-atk-preset').addEventListener('click', (e) => {
        e.stopPropagation();
        if (confirm(t('confirm_delete_preset', { name: preset.name }, `Are you sure you want to delete the "${preset.name}" preset?`))) {
          if (typeof socket !== 'undefined') {
            socket.emit('deleteAttackPreset', preset.id);
          }
        }
      });

      grid.appendChild(card);
    });
  }

  function populateStatusEffectsSelect() {
    const select = document.getElementById('atk-builder-status-effect');
    if (!select) return;

    const currentVal = select.value;
    select.innerHTML = '<option value="">— Durum Etkisi Yok —</option>';

    // Custom status presets listesinden al
    const statusPresets = (typeof currentStatusPresets !== 'undefined' ? currentStatusPresets : []) || [];
    statusPresets.forEach(eff => {
      const opt = document.createElement('option');
      opt.value = eff.id;
      opt.textContent = `${eff.icon || '✨'} ${eff.name} (${eff.duration ? eff.duration + ' Tur' : 'Kalıcı'})`;
      select.appendChild(opt);
    });

    if (currentVal) select.value = currentVal;

    const condSel = document.getElementById('atk-builder-condition-key');
    if (condSel) {
      const prevCond = condSel.value;
      condSel.innerHTML = '<option value="">— Durum Etkisi Yok —</option>';
      const list = window.WebDndConditions?.listCanonicalConditions?.() || [];
      list.forEach(c => {
        const opt = document.createElement('option');
        opt.value = c.key;
        opt.textContent = `${c.icon} ${c.label} (${c.englishName})`;
        condSel.appendChild(opt);
      });
      if (prevCond) condSel.value = prevCond;
    }
  }

  function openAttackPresetsModal() {
    const modal = document.getElementById('dm-attack-presets-modal');
    if (modal) modal.classList.remove('hidden');
    populateStatusEffectsSelect();
    renderAttackPresetsCatalog();
  }

  function closeAttackPresetsModal() {
    const modal = document.getElementById('dm-attack-presets-modal');
    if (modal) modal.classList.add('hidden');
  }

  function editPresetInBuilder(preset) {
    if (!preset) return;
    builderEditingOriginalPreset = preset;

    // Builder alanlarını doldur
    document.getElementById('atk-builder-id').value = preset.id || '';
    document.getElementById('atk-builder-name').value = preset.name || '';
    document.getElementById('atk-builder-stat').value = preset.stat || 'STR';
    document.getElementById('atk-builder-count').value = preset.attackCount || 1;
    const physTypeSelect = document.getElementById('atk-builder-phys-type');
    if (physTypeSelect) physTypeSelect.value = preset.physicalDamageType || (preset.attackType === 'spell' ? 'magic' : 'slashing');
    document.getElementById('atk-builder-half-miss').checked = Boolean(preset.halfDamageOnMiss);

    const autoHitCheck = document.getElementById('atk-builder-auto-hit');
    if (autoHitCheck) autoHitCheck.checked = Boolean(preset.autoHit);

    const reviveDeadCheck = document.getElementById('atk-builder-revive-dead');
    if (reviveDeadCheck) reviveDeadCheck.checked = Boolean(preset.reviveDead);

    const reduceMaxHpCheck = document.getElementById('atk-builder-reduce-maxhp');
    if (reduceMaxHpCheck) reduceMaxHpCheck.checked = Boolean(preset.reduceMaxHp);

    const cleanseDebuffsCheck = document.getElementById('atk-builder-cleanse-debuffs');
    if (cleanseDebuffsCheck) cleanseDebuffsCheck.checked = Array.isArray(preset.cleanseTags) && preset.cleanseTags.length > 0;

    const saveStatSelect = document.getElementById('atk-builder-save-stat');
    if (saveStatSelect) saveStatSelect.value = preset.saveStat || '';

    const iconUrlInput = document.getElementById('atk-builder-icon-url');
    if (iconUrlInput) iconUrlInput.value = preset.iconUrl || '';

    const resolvedTargetType = ['single', 'multi', 'aoe'].includes(preset.targetType)
      ? preset.targetType
      : ((preset.isAoe || preset.deliveryType === 'ranged_aoe') ? 'aoe' : ((preset.attackCount || 1) > 1 ? 'multi' : 'single'));

    const targetTypeSelect = document.getElementById('atk-builder-target-type');
    if (targetTypeSelect) targetTypeSelect.value = resolvedTargetType;

    const maxTargetsInput = document.getElementById('atk-builder-max-targets');
    if (maxTargetsInput) maxTargetsInput.value = preset.maxTargets || Math.max(2, preset.attackCount || 3);

    const allowDupCheck = document.getElementById('atk-builder-allow-duplicates');
    if (allowDupCheck) allowDupCheck.checked = preset.allowDuplicateTargets !== false;

    const aoeShapeSelect = document.getElementById('atk-builder-aoe-shape');
    if (aoeShapeSelect) {
      const normalizedShape = preset.aoeShape === 'sphere' ? 'circle' : (preset.aoeShape === 'cube' ? 'square' : preset.aoeShape);
      aoeShapeSelect.value = ['circle', 'cone', 'line', 'square'].includes(normalizedShape) ? normalizedShape : 'circle';
    }

    const aoeCheck = document.getElementById('atk-builder-is-aoe');
    if (aoeCheck) aoeCheck.checked = resolvedTargetType === 'aoe';

    const aoeRadiusInput = document.getElementById('atk-builder-aoe-radius');
    if (aoeRadiusInput) aoeRadiusInput.value = preset.aoeRadius || 2;

    updateTargetingParamsUI(resolvedTargetType);

    // Delivery Type & Parametreleri Doldur
    const deliverySelect = document.getElementById('atk-builder-delivery-type');
    if (deliverySelect) {
      deliverySelect.value = preset.deliveryType || (preset.isAoe ? 'ranged_aoe' : 'normal');
      updateDeliveryParamsUI(deliverySelect.value);
    }
    const dashWidthInput = document.getElementById('atk-builder-dash-width');
    if (dashWidthInput) dashWidthInput.value = preset.dashWidth || 50;
    const pushInput = document.getElementById('atk-builder-push-cells');
    if (pushInput) pushInput.value = preset.pushCells || 0;
    const pullInput = document.getElementById('atk-builder-pull-cells');
    if (pullInput) pullInput.value = preset.pullCells || 0;

    document.getElementById('atk-builder-desc').value = preset.description || '';
    const visCb = document.getElementById('atk-builder-player-visible');
    if (visCb) visCb.checked = preset.is_player_visible !== false;

    // Aksiyon Niteliği, Maliyet & Şifa Yapılandırması
    const natureSelect = document.getElementById('atk-builder-action-nature');
    if (natureSelect) {
      natureSelect.value = preset.actionNature || 'damage';
      updateBuilderNatureUI(natureSelect.value);
    }
    const costSelect = document.getElementById('atk-builder-action-cost');
    if (costSelect) {
      costSelect.value = window.WebDndActionEconomy
        ? window.WebDndActionEconomy.normalizeActionCost(preset.actionCost)
        : (preset.actionCost === 'bonus' ? 'bonus_action' : (preset.actionCost || 'action'));
    }
    const reactionKeySelect = document.getElementById('atk-builder-reaction-key');
    if (reactionKeySelect) {
      reactionKeySelect.value = preset.reactionKey || '';
    }
    updateReactionKeyWrapUI(costSelect?.value || 'action');
    writeBuilderHealPool(preset.healPool);
    const healTargetSelect = document.getElementById('atk-builder-heal-target');
    if (healTargetSelect) healTargetSelect.value = preset.healTarget || 'self';
    const lifestealInput = document.getElementById('atk-builder-lifesteal-percent');
    if (lifestealInput) lifestealInput.value = preset.lifestealPercent || 0;

    // Büyü Slotu Yapılandırması
    const isSpellCheck = document.getElementById('atk-builder-is-spell');
    if (isSpellCheck) isSpellCheck.checked = preset.attackType === 'spell';

    const consumesCheck = document.getElementById('atk-builder-consumes-slot');
    if (consumesCheck) consumesCheck.checked = Boolean(preset.consumesSpellSlot);

    const spellSection = document.getElementById('atk-builder-spell-slot-section');
    if (spellSection) spellSection.style.display = preset.consumesSpellSlot ? 'block' : 'none';

    const baseLvlSelect = document.getElementById('atk-builder-base-spell-level');
    if (baseLvlSelect) baseLvlSelect.value = preset.baseSpellLevel ?? preset.spellLevel ?? 1;

    const upDiceEl = document.getElementById('atk-builder-upcast-dice');
    if (upDiceEl) upDiceEl.value = preset.upcastScaling?.extraDamageDicePerLevel || '';
    const upTargetsEl = document.getElementById('atk-builder-upcast-targets');
    if (upTargetsEl) upTargetsEl.value = String(preset.upcastScaling?.extraTargetsPerLevel ?? 0);
    const upNoteEl = document.getElementById('atk-builder-upcast-note');
    if (upNoteEl) upNoteEl.value = preset.upcastScaling?.customNote || '';

    // Seviye zarlarını builder state'e yükle
    builderSlotScaling = { 1: null, 2: null, 3: null, 4: null, 5: null, 6: null };
    builderSlotScaling[1] = preset.dicePools || null;

    if (preset.slotScaling) {
      for (let l = 2; l <= 6; l++) {
        const s = preset.slotScaling[l];
        if (s) {
          builderSlotScaling[l] = s.dicePools || s;
        }
      }
    }

    switchBuilderLevel(1, false);

    // Status Effect & 4. Aşama Condition / Concentration
    populateStatusEffectsSelect();
    const statusSelect = document.getElementById('atk-builder-status-effect');
    if (statusSelect) {
      if (preset.statusEffectsToApply && preset.statusEffectsToApply.length > 0) {
        statusSelect.value = preset.statusEffectsToApply[0].id || '';
      } else {
        statusSelect.value = '';
      }
    }

    const concCheck = document.getElementById('atk-builder-requires-concentration');
    if (concCheck) concCheck.checked = Boolean(preset.requiresConcentration);

    const firstCond = (Array.isArray(preset.appliedConditions) && preset.appliedConditions[0]) || null;
    const condKeySel = document.getElementById('atk-builder-condition-key');
    if (condKeySel) condKeySel.value = firstCond?.key || '';
    const condDurInp = document.getElementById('atk-builder-condition-duration');
    if (condDurInp) condDurInp.value = String(firstCond?.duration ?? 2);
    const condSaveSel = document.getElementById('atk-builder-condition-save-ability');
    if (condSaveSel) condSaveSel.value = firstCond?.saveAbility || '';
    const condRepeatCb = document.getElementById('atk-builder-condition-repeat-save');
    if (condRepeatCb) condRepeatCb.checked = firstCond?.repeatSaveTiming === 'turn_end';

    updateBuilderModeBanner(preset);

    // Builder Sekmesini Aktif Et
    const builderTabBtn = document.querySelector('.atk-tab-btn[data-tab="builder"]');
    if (builderTabBtn) {
      document.querySelectorAll('.atk-tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.atk-tab-pane').forEach(p => p.classList.remove('active'));
      builderTabBtn.classList.add('active');
      const pane = document.getElementById('atk-tab-builder');
      if (pane) pane.classList.add('active');
    }
  }

  function duplicatePresetInBuilder(preset) {
    if (!preset) return;
    editPresetInBuilder(preset);
    // Yeni bağımsız kopya oluşturmak için ID'yi boşalt ve isme (Kopya) ekle
    const idInput = document.getElementById('atk-builder-id');
    if (idInput) idInput.value = '';
    const nameInput = document.getElementById('atk-builder-name');
    if (nameInput) nameInput.value = `${preset.name} (Kopya)`;
    updateBuilderModeBanner(null);
  }

  function readPresetFromBuilder() {
    const id = document.getElementById('atk-builder-id')?.value.trim();
    const name = document.getElementById('atk-builder-name')?.value.trim();
    if (!name) {
      alert(t('alert_give_preset_name', {}, 'Please enter a Name for the attack preset!'));
      return null;
    }

    // Aktif seviyedeki son değişiklikleri kaydet
    const currPools = readCurrentBuilderPools();
    if (builderActiveLvl === 1 || bridge.hasAnyDice(currPools)) {
      builderSlotScaling[builderActiveLvl] = currPools;
    } else {
      builderSlotScaling[builderActiveLvl] = null;
    }

    const rawConsumesSlot = Boolean(document.getElementById('atk-builder-consumes-slot')?.checked);
    const rawBaseLvl = parseInt(document.getElementById('atk-builder-base-spell-level')?.value);
    const baseSpellLevel = Math.max(0, Math.min(9, Number.isNaN(rawBaseLvl) ? (rawConsumesSlot ? 1 : 0) : rawBaseLvl));
    const consumesSpellSlot = Boolean(rawConsumesSlot && baseSpellLevel >= 1);
    const upcastScaling = {
      extraDamageDicePerLevel: (document.getElementById('atk-builder-upcast-dice')?.value || '').trim(),
      extraTargetsPerLevel: Math.max(0, Math.min(20, parseInt(document.getElementById('atk-builder-upcast-targets')?.value, 10) || 0)),
      customNote: (document.getElementById('atk-builder-upcast-note')?.value || '').trim()
    };
    const physicalDamageType = document.getElementById('atk-builder-phys-type')?.value || 'slashing';
    const stat = document.getElementById('atk-builder-stat')?.value || 'STR';
    const attackCount = parseInt(document.getElementById('atk-builder-count')?.value) || 1;
    const halfDamageOnMiss = document.getElementById('atk-builder-half-miss')?.checked || false;
    const autoHit = Boolean(document.getElementById('atk-builder-auto-hit')?.checked);
    const saveStat = document.getElementById('atk-builder-save-stat')?.value || null;
    const iconUrl = document.getElementById('atk-builder-icon-url')?.value.trim() || builderEditingOriginalPreset?.iconUrl || '';
    const targetTypeVal = document.getElementById('atk-builder-target-type')?.value || 'single';
    const targetType = ['single', 'multi', 'aoe'].includes(targetTypeVal) ? targetTypeVal : 'single';
    const maxTargets = targetType === 'multi'
      ? Math.max(1, Math.min(20, parseInt(document.getElementById('atk-builder-max-targets')?.value) || 3))
      : 1;
    const allowDuplicateTargets = document.getElementById('atk-builder-allow-duplicates')?.checked !== false;
    const aoeShapeVal = document.getElementById('atk-builder-aoe-shape')?.value || 'circle';
    const aoeShape = ['circle', 'cone', 'line', 'square'].includes(aoeShapeVal) ? aoeShapeVal : 'circle';
    const isAoe = targetType === 'aoe' || Boolean(document.getElementById('atk-builder-is-aoe')?.checked);
    const aoeRadius = Math.max(0.5, parseFloat(document.getElementById('atk-builder-aoe-radius')?.value) || 2);
    const description = document.getElementById('atk-builder-desc')?.value.trim() || '';

    // Taban zar havuzu (Seviye 1)
    const basePools = builderSlotScaling[1] || currPools;

    // Seviye ölçeklemeleri
    const slotScaling = {};
    if (consumesSpellSlot) {
      for (let lvl = 1; lvl <= 6; lvl++) {
        if (lvl === 1) {
          slotScaling[1] = { dicePools: basePools };
        } else if (builderSlotScaling[lvl] && bridge.hasAnyDice(builderSlotScaling[lvl])) {
          slotScaling[lvl] = { dicePools: builderSlotScaling[lvl] };
        } else {
          // Boş bırakılmış seviye -> varsayılan taban kullanılacak
          slotScaling[lvl] = null;
        }
      }
    }

    // Status effect & 4. Aşama Kanonik Condition / Concentration
    const statusEffectsToApply = [];
    const statusId = document.getElementById('atk-builder-status-effect')?.value;
    if (statusId) {
      const statusPresets = (typeof currentStatusPresets !== 'undefined' ? currentStatusPresets : []) || [];
      const foundEff = statusPresets.find(e => e.id === statusId);
      if (foundEff) statusEffectsToApply.push(foundEff);
    }

    const requiresConcentration = Boolean(document.getElementById('atk-builder-requires-concentration')?.checked);
    const condKey = (document.getElementById('atk-builder-condition-key')?.value || '').trim();
    const condDur = Math.max(1, parseInt(document.getElementById('atk-builder-condition-duration')?.value, 10) || 2);
    const condSaveAbility = (document.getElementById('atk-builder-condition-save-ability')?.value || '').trim() || null;
    const condRepeatSave = Boolean(document.getElementById('atk-builder-condition-repeat-save')?.checked);
    const appliedConditions = [];
    if (condKey) {
      const condDef = window.WebDndConditions?.CONDITIONS_REGISTRY?.[condKey];
      const condItem = {
        key: condKey,
        label: condDef ? condDef.label : condKey,
        icon: condDef ? condDef.icon : '✨',
        duration: condDur,
        tickTiming: condDef ? condDef.tickTiming : 'turn_end',
        saveAbility: condSaveAbility,
        repeatSaveTiming: (condRepeatSave && condSaveAbility) ? 'turn_end' : null
      };
      appliedConditions.push(condItem);
      if (Array.isArray(builderEditingOriginalPreset?.appliedConditions) && builderEditingOriginalPreset.appliedConditions.length > 1) {
        builderEditingOriginalPreset.appliedConditions.slice(1).forEach(extra => {
          if (extra && extra.key && extra.key !== condKey) appliedConditions.push(extra);
        });
      }
      if (statusEffectsToApply.length === 0 && window.WebDndConditions?.createConditionInstance) {
        statusEffectsToApply.push(window.WebDndConditions.createConditionInstance({
          ...condItem,
          id: `bg3_spell_${condKey}`,
          spellName: name
        }));
      }
    }

    // Aksiyon Niteliği & Şifa
    const actionNature = document.getElementById('atk-builder-action-nature')?.value || 'damage';
    const healPool = (actionNature === 'heal' || actionNature === 'hybrid') ? readBuilderHealPool() : null;
    const healTarget = document.getElementById('atk-builder-heal-target')?.value || 'self';
    const lifestealPercent = parseInt(document.getElementById('atk-builder-lifesteal-percent')?.value) || 0;

    const deliveryType = document.getElementById('atk-builder-delivery-type')?.value || (isAoe ? 'ranged_aoe' : 'normal');
    const dashWidth = Math.max(20, parseFloat(document.getElementById('atk-builder-dash-width')?.value) || 50);
    const pushCells = Math.max(0, parseInt(document.getElementById('atk-builder-push-cells')?.value) || 0);
    const pullCells = Math.max(0, parseInt(document.getElementById('atk-builder-pull-cells')?.value) || 0);

    const isSpellExplicit = Boolean(document.getElementById('atk-builder-is-spell')?.checked);
    const isSpellAction = isSpellExplicit || consumesSpellSlot || ['buff', 'debuff', 'summon', 'hazard', 'teleport'].includes(actionNature);
    const reviveDead = Boolean(document.getElementById('atk-builder-revive-dead')?.checked);
    const reduceMaxHp = Boolean(document.getElementById('atk-builder-reduce-maxhp')?.checked);
    const cleanseChecked = Boolean(document.getElementById('atk-builder-cleanse-debuffs')?.checked);
    const defaultCleanseTags = ['poison', 'blindness', 'paralysis', 'stun', 'charm', 'fear', 'curse', 'disease', 'movement', 'bleed'];
    const cleanseTags = cleanseChecked
      ? (Array.isArray(builderEditingOriginalPreset?.cleanseTags) && builderEditingOriginalPreset.cleanseTags.length > 0
          ? builderEditingOriginalPreset.cleanseTags
          : defaultCleanseTags)
      : null;

    const rawActionCost = document.getElementById('atk-builder-action-cost')?.value || builderEditingOriginalPreset?.actionCost || 'action';
    const actionCost = window.WebDndActionEconomy
      ? window.WebDndActionEconomy.normalizeActionCost(rawActionCost)
      : (rawActionCost === 'bonus' ? 'bonus_action' : rawActionCost);

    const reactionKey = actionCost === 'reaction'
      ? (document.getElementById('atk-builder-reaction-key')?.value || null)
      : null;

    const visEl = document.getElementById('atk-builder-player-visible');
    const is_player_visible = visEl ? Boolean(visEl.checked) : (builderEditingOriginalPreset ? builderEditingOriginalPreset.is_player_visible !== false : true);

    return {
      id: id || ('atk_custom_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7)),
      name,
      is_player_visible,
      iconUrl,
      school: builderEditingOriginalPreset?.school || '',
      actionCost,
      reactionKey,
      stat,
      isSpell: isSpellAction,
      attackType: isSpellAction ? 'spell' : 'physical',
      physicalDamageType,
      actionNature,
      healPool,
      healTarget,
      lifestealPercent,
      consumesSpellSlot,
      baseSpellLevel,
      spellLevel: baseSpellLevel,
      upcastScaling,
      slotScaling,
      attackCount,
      dicePools: basePools,
      requiresConcentration,
      appliedConditions,
      statusEffectsToApply,
      halfDamageOnMiss,
      autoHit,
      saveStat,
      cleanseTags,
      reviveDead,
      reduceMaxHp: reduceMaxHp ? (builderEditingOriginalPreset?.reduceMaxHp || true) : 0,
      spawnTerrainConfig: builderEditingOriginalPreset?.spawnTerrainConfig || null,
      spawnTokenConfig: builderEditingOriginalPreset?.spawnTokenConfig || null,
      targetType,
      maxTargets,
      allowDuplicateTargets,
      aoeShape,
      isAoe: targetType === 'aoe' || isAoe || deliveryType === 'ranged_aoe',
      aoeRadius,
      deliveryType,
      dashWidth,
      pushCells,
      pullCells,
      extraDamage: 0,
      description
    };
  }

  function savePresetFromBuilder(equipAfter = false) {
    const preset = readPresetFromBuilder();
    if (!preset) return;

    if (typeof socket !== 'undefined') {
      socket.emit('saveAttackPreset', preset);
    }

    // Yerel onbellege de ekle/guncelle
    if (typeof bridge.upsertPreset === 'function') {
      bridge.upsertPreset(preset);
    }
    bridge.populatePresetSelect();

    // Formu sifirla ki sonraki kayitlar bunun ID'si uzerine yazmasin!
    resetPresetBuilder();

    if (equipAfter) {
      bridge.equipPreset(preset, true);
      closeAttackPresetsModal();
    } else {
      alert(t('alert_preset_saved', { name: preset.name }, `"${preset.name}" attack preset saved!`));
      // Katalog sekmesine gec
      const listTabBtn = document.querySelector('.atk-tab-btn[data-tab="list"]');
      if (listTabBtn) listTabBtn.click();
    }
  }

  // === MODAL EVENT LISTENERS ===
  document.getElementById('btn-close-attack-presets')?.addEventListener('click', closeAttackPresetsModal);
  document.getElementById('btn-cancel-attack-presets')?.addEventListener('click', closeAttackPresetsModal);

  // Katalog arama & Yeni preset butonları
  document.getElementById('atk-catalog-search')?.addEventListener('input', (e) => {
    catalogSearchTerm = e.target.value;
    clearTimeout(catalogSearchDebounceTimer);
    catalogSearchDebounceTimer = setTimeout(() => {
      renderAttackPresetsCatalog();
    }, 120);
  });
  document.getElementById('atk-catalog-level-filter')?.addEventListener('change', (e) => {
    catalogLevelFilter = e.target.value;
    renderAttackPresetsCatalog();
  });
  document.getElementById('btn-restore-default-atk-presets')?.addEventListener('click', () => {
    if (confirm('Tüm 210 BG3 büyüsünü ve varsayılan saldırı şablonlarını veritabanına yüklemek istiyor musunuz?')) {
      if (typeof socket !== 'undefined') {
        socket.emit('restoreDefaultAttackPresets');
      }
    }
  });
  document.getElementById('btn-catalog-new-preset')?.addEventListener('click', openNewPresetBuilder);
  document.getElementById('btn-builder-reset')?.addEventListener('click', resetPresetBuilder);

  // Hedefleme Tipi (Single / Multi / AoE) Parametre Görünürlüğü
  function updateTargetingParamsUI(targetType) {
    const multiRow = document.getElementById('atk-builder-multi-params');
    const aoeRow = document.getElementById('atk-builder-aoe-params');
    const aoeCheck = document.getElementById('atk-builder-is-aoe');
    if (multiRow) multiRow.style.display = (targetType === 'multi') ? 'block' : 'none';
    if (aoeRow) aoeRow.style.display = (targetType === 'aoe') ? 'block' : 'none';
    if (aoeCheck) aoeCheck.checked = (targetType === 'aoe');
  }

  document.getElementById('atk-builder-target-type')?.addEventListener('change', (e) => {
    const val = e.target.value;
    updateTargetingParamsUI(val);
    const deliverySelect = document.getElementById('atk-builder-delivery-type');
    if (deliverySelect) {
      if (val === 'aoe' && deliverySelect.value === 'normal') {
        deliverySelect.value = 'ranged_aoe';
        updateDeliveryParamsUI('ranged_aoe');
      } else if (val !== 'aoe' && deliverySelect.value === 'ranged_aoe') {
        deliverySelect.value = 'normal';
        updateDeliveryParamsUI('normal');
      }
    }
  });

  // Delivery Type Parametre Görünürlüğü Fonksiyonu
  function updateDeliveryParamsUI(type) {
    const dashRow = document.getElementById('atk-builder-dash-param-row');
    if (dashRow) dashRow.style.display = (type === 'dash') ? 'block' : 'none';
  }

  function updateReactionKeyWrapUI(costVal) {
    const wrap = document.getElementById('atk-builder-reaction-key-wrap');
    if (!wrap) return;
    const isReact = costVal === 'reaction';
    wrap.classList.toggle('hidden', !isReact);
  }

  document.getElementById('atk-builder-action-cost')?.addEventListener('change', (e) => {
    updateReactionKeyWrapUI(e.target.value);
  });

  // Delivery Type Select Değişimi
  document.getElementById('atk-builder-delivery-type')?.addEventListener('change', (e) => {
    const val = e.target.value;
    updateDeliveryParamsUI(val);
    if (val === 'ranged_aoe') {
      const targetTypeSelect = document.getElementById('atk-builder-target-type');
      if (targetTypeSelect) targetTypeSelect.value = 'aoe';
      updateTargetingParamsUI('aoe');
    }
  });


  // Büyü Slotu Harcar Checkbox değişiminde slot bölümünü göster/gizle
  document.getElementById('atk-builder-consumes-slot')?.addEventListener('change', (e) => {
    const spellSection = document.getElementById('atk-builder-spell-slot-section');
    if (spellSection) {
      spellSection.style.display = e.target.checked ? 'block' : 'none';
    }
  });

  // Aksiyon Niteliği (Hasar / Şifa / Hibrit) Değişimi
  document.getElementById('atk-builder-action-nature')?.addEventListener('change', (e) => {
    updateBuilderNatureUI(e.target.value);
  });

  // Builder Seviye Sekmeleri Tıklama
  document.querySelectorAll('.atk-lvl-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const lvl = parseInt(btn.dataset.lvl);
      if (lvl) switchBuilderLevel(lvl, true);
    });
  });

  // Builder Tabanı Kopyala & Seviyeyi Sıfırla Butonları
  document.getElementById('btn-copy-base-to-lvl')?.addEventListener('click', () => {
    if (builderActiveLvl <= 1) return;
    const base = builderSlotScaling[1] || readCurrentBuilderPools();
    if (base) {
      builderSlotScaling[builderActiveLvl] = JSON.parse(JSON.stringify(base));
      writeBuilderPools(builderSlotScaling[builderActiveLvl]);
      updateBuilderLvlTabsUI(builderActiveLvl);
    }
  });

  document.getElementById('btn-clear-curr-lvl')?.addEventListener('click', () => {
    if (builderActiveLvl <= 1) return;
    builderSlotScaling[builderActiveLvl] = null;
    writeBuilderPools(null);
    updateBuilderLvlTabsUI(builderActiveLvl);
  });


  // Modal Sekmeleri
  document.querySelectorAll('.atk-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const tabName = btn.dataset.tab;

      // Eğer kullanıcı doğrudan Builder tabına tıkladıysa ve şu an bir düzenleme ID'si varsa,
      // düzenlemeyi sıfırla ki yanlışlıkla eski presetin üzerine yazmasın
      if (tabName === 'builder' && btn.id === 'btn-tab-atk-builder') {
        const idVal = document.getElementById('atk-builder-id')?.value;
        if (idVal) {
          resetPresetBuilder();
        }
      }

      document.querySelectorAll('.atk-tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.atk-tab-pane').forEach(p => p.classList.remove('active'));

      btn.classList.add('active');
      const pane = document.getElementById(`atk-tab-${tabName}`);
      if (pane) pane.classList.add('active');

      if (tabName === 'list') renderAttackPresetsCatalog();
    });
  });

  // Modal builder kaydet butonları
  document.getElementById('btn-save-atk-preset')?.addEventListener('click', () => savePresetFromBuilder(false));
  document.getElementById('btn-equip-and-save-preset')?.addEventListener('click', () => savePresetFromBuilder(true));


  // Disa acilan modal API
  window.__webdnd_attackPresetsModal = {
    open: openAttackPresetsModal,
    close: closeAttackPresetsModal,
    renderCatalog: renderAttackPresetsCatalog,
    openNewBuilder: openNewPresetBuilder,
    resetBuilder: resetPresetBuilder,
    editPreset: editPresetInBuilder,
    duplicatePreset: duplicatePresetInBuilder
  };

  window.__webdnd_openAttackPresetsModal = openAttackPresetsModal;
  window.__webdnd_openNewPresetBuilder = openNewPresetBuilder;
  window.__webdnd_resetPresetBuilder = resetPresetBuilder;
})();
