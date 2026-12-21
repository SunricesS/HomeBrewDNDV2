// ============================================================
// WebDND — Saldırı Paneli (Attack Panel) Modülü
// DNDWPSV2 WPF saldırı sistemi web portu
//
// İki seçici:
//   1. SALDIRAN — statları vuruş hesabında kullanılır, slotları düşürülür
//   2. HEDEF(LER) — Ctrl+Click ile çoklu seçim, AC kontrolü + hasar
// ============================================================

(function () {
  'use strict';

  // Panel sadece DM için aktif
  if (typeof role === 'undefined' || role !== 'dm') return;

  // === I18N HELPER ===
  const t = (key, params, fallback) => (window.I18n ? window.I18n.t(key, params, fallback) : (fallback || key));

  // === STATE ===
  let selectedAttacker = null; // { type, id, name, data }
  let selectedTargets = [];    // Array of { type, id, name, data, tokenEl }
  let lastAttackResults = [];  // Array of { totalDamage, targetId, targetType, targetName, attackerName, statusEffectsToApply }
  let pendingAoEExplosions = []; // Array of { cx, cy, radiusPx, damage, affectedTargets }
  let pendingTargetPoint = null; // { x, y, radiusPx, targets }
  let pendingDashDest = null;    // { destX, destY, targets }
  let allCharactersCache = [];

  // === HAZIR SALDIRI PRESETLERİ STATE ===
  let attackPresetsCache = [];
  const lastEquippedAttackByToken = new Map(); // tokenKey ('type:id') -> presetId
  let activeEquippedPreset = null;

  // === SALDIRAN FORM CACHE ===
  // Her saldıran için form değerlerini hafızada tutar (type:id → { field: value, ... })
  const attackerFormCache = new Map();

  // DOM REFERANSLARI
  const panel = document.getElementById('attack-panel-container');
  if (!panel) return;

  // Preset Referansları
  const presetSelect = document.getElementById('atk-preset-select');
  const btnOpenPresets = document.getElementById('btn-open-attack-presets');
  const presetInfoBanner = document.getElementById('atk-preset-info-banner');
  const presetBadgeStat = document.getElementById('atk-preset-badge-stat');
  const presetBadgeType = document.getElementById('atk-preset-badge-type');
  const presetBadgeHalfMiss = document.getElementById('atk-preset-badge-halfmiss');
  const presetBadgeStatus = document.getElementById('atk-preset-badge-status');
  const presetBadgeAoe = document.getElementById('atk-preset-badge-aoe');
  const presetDescText = document.getElementById('atk-preset-desc-text');

  const attackerSelect = document.getElementById('atk-attacker-select');
  const attackerInfo = document.getElementById('atk-attacker-info');
  const targetSelect = document.getElementById('atk-target-select');
  const targetInfo = document.getElementById('atk-target-info');
  const selectedTargetsList = document.getElementById('atk-selected-targets-list');
  const modifierSelect = document.getElementById('atk-modifier');
  const targetACInput = document.getElementById('atk-target-ac');
  const extraDmgInput = document.getElementById('atk-extra-damage');
  const attackCountInput = document.getElementById('atk-attack-count');
  const advantageCheck = document.getElementById('atk-advantage');
  const disadvantageCheck = document.getElementById('atk-disadvantage');

  // Büyü slotları (saldıranın slotları - Lvl 1..9)
  const slotDisplays = {
    1: document.getElementById('atk-slot-lvl1'),
    2: document.getElementById('atk-slot-lvl2'),
    3: document.getElementById('atk-slot-lvl3'),
    4: document.getElementById('atk-slot-lvl4'),
    5: document.getElementById('atk-slot-lvl5'),
    6: document.getElementById('atk-slot-lvl6'),
    7: document.getElementById('atk-slot-lvl7'),
    8: document.getElementById('atk-slot-lvl8'),
    9: document.getElementById('atk-slot-lvl9')
  };

  function getSlotCountFromObj(slots, lvl) {
    if (!slots) return 0;
    const obj = slots[String(lvl)];
    if (obj && typeof obj === 'object') return Math.max(0, parseInt(obj.current ?? 0, 10) || 0);
    return Math.max(0, parseInt(slots[`lvl${lvl}`], 10) || 0);
  }

  function getSlotMaxFromObj(slots, lvl) {
    if (!slots) return 0;
    const obj = slots[String(lvl)];
    if (obj && typeof obj === 'object') return Math.max(0, parseInt(obj.max ?? obj.current ?? 0, 10) || 0);
    return Math.max(0, parseInt(slots[`max_lvl${lvl}`] ?? slots[`lvl${lvl}`], 10) || 0);
  }

  // Log
  const combatLog = document.getElementById('atk-combat-log');

  // Butonlar
  const btnAttack = document.getElementById('atk-btn-attack');
  const btnApplyDamage = document.getElementById('atk-btn-apply-damage');
  const btnClearLog = document.getElementById('atk-btn-clear-log');
  const btnRefreshTargets = document.getElementById('atk-btn-refresh');

  // Büyü Slotu Kontrol DOM Referansları
  const spellSlotControlGroup = document.getElementById('atk-spell-slot-control-group');
  const spellSlotBadge = document.getElementById('atk-slot-control-badge');
  const slotScalingNote = document.getElementById('atk-slot-scaling-note');

  // === YARDIMCI ===

  function intVal(el) {
    return parseInt(el?.value) || 0;
  }

  function escapeHtml(text) {
    if (!text) return '';
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function hasAnyDice(pools) {
    if (!pools) return false;
    const checkPool = (p) => {
      if (!p) return false;
      if (p.bonus && p.bonus !== 0) return true;
      const d = p.dice || {};
      return Object.values(d).some(c => parseInt(c) > 0);
    };
    return checkPool(pools.phys || pools.physical) || checkPool(pools.elem1) || checkPool(pools.elem2);
  }

  // ============================================================
  // VURUŞ HİSSİ (MERKEZİ SFX MOTORU ÜZERİNDEN SES & DARBE)
  // ============================================================

  function playExplosionSound() {
    if (window.__webdnd_sfx && typeof window.__webdnd_sfx.play === 'function') {
      window.__webdnd_sfx.play('explosion');
    }
  }

  function findTokenElement(targetType, targetId) {
    if (!targetId) return null;
    const idStr = String(targetId);
    if (typeof tokens !== 'undefined' && tokens[idStr]) return tokens[idStr];
    if (targetType === 'character' && typeof allPlayers !== 'undefined') {
      const p = Object.values(allPlayers).find(pl => pl.character && String(pl.character.id) === idStr);
      if (p && tokens[p.id]) return tokens[p.id];
    }
    return document.querySelector(`.token[data-id="${idStr}"]`) ||
           document.querySelector(`.token[data-character-id="${idStr}"]`);
  }

  function triggerHitImpact(data) {
    if (typeof window.__webdnd_triggerHitImpact === 'function') {
      window.__webdnd_triggerHitImpact(data);
    }
  }

  function triggerMissImpact(data) {
    if (typeof window.__webdnd_triggerMissImpact === 'function') {
      window.__webdnd_triggerMissImpact(data);
    }
  }

  // ============================================================
  // GOOGLE DICE ROLLER — ZAR HAVUZU YÖNETİCİSİ (DICE POOL CHANNEL)
  // ============================================================

  class DicePoolChannel {
    constructor(key, label) {
      this.key = key;
      this.label = label;
      this.dice = { 4: 0, 6: 0, 8: 0, 10: 0, 12: 0, 20: 0 };
      this.bonus = 0;

      // DOM Referansları
      this.badgesEl = document.getElementById(`atk-${key}-badges`);
      this.resultEl = document.getElementById(`atk-${key}-result`);
      this.totalValEl = document.getElementById(`atk-${key}-total-val`);
      this.breakdownValEl = document.getElementById(`atk-${key}-breakdown-val`);
      this.bonusInput = document.getElementById(`atk-${key}-bonus`);
      this.weakRadio = document.getElementById(`atk-${key}-weak`);
      this.resRadio = document.getElementById(`atk-${key}-resist`);
      this.rollBtn = document.getElementById(`atk-${key}-roll`);
      this.clearBtn = document.getElementById(`atk-${key}-clear`);
      this.container = document.querySelector(`.atk-damage-channel[data-channel="${key}"]`);

      this.init();
    }

    init() {
      if (!this.container) return;

      // Zar butonları (d4, d6, d8, d10, d12, d20)
      const dieButtons = this.container.querySelectorAll('.atk-die-btn');
      dieButtons.forEach(btn => {
        btn.addEventListener('click', () => {
          const sides = parseInt(btn.getAttribute('data-die'));
          if (sides) this.addDie(sides);
        });
      });

      // Bonus stepper (+ / -)
      const minusBtn = this.container.querySelector('.atk-bonus-minus');
      const plusBtn = this.container.querySelector('.atk-bonus-plus');

      minusBtn?.addEventListener('click', (e) => {
        const step = e.shiftKey ? 5 : 1;
        this.setBonus(this.bonus - step);
      });

      plusBtn?.addEventListener('click', (e) => {
        const step = e.shiftKey ? 5 : 1;
        this.setBonus(this.bonus + step);
      });

      // Bonus input direkt giriş
      this.bonusInput?.addEventListener('input', () => {
        this.bonus = parseInt(this.bonusInput.value) || 0;
        this.renderBadges();
      });

      this.bonusInput?.addEventListener('change', () => {
        this.setBonus(parseInt(this.bonusInput.value) || 0);
      });

      // Zar At (Roll) ve Temizle (Clear) butonları
      this.rollBtn?.addEventListener('click', () => this.rollLocal());
      this.clearBtn?.addEventListener('click', () => this.clear());

      this.renderBadges();
    }

    addDie(sides) {
      if (![4, 6, 8, 10, 12, 20].includes(sides)) return;
      this.dice[sides] = (this.dice[sides] || 0) + 1;
      this.renderBadges();
    }

    removeDie(sides) {
      if (this.dice[sides] > 0) {
        this.dice[sides]--;
        this.renderBadges();
      }
    }

    setBonus(val) {
      this.bonus = parseInt(val) || 0;
      if (this.bonusInput) this.bonusInput.value = this.bonus;
      this.renderBadges();
    }

    hasActiveDice() {
      return Object.values(this.dice).some(c => c > 0) || this.bonus !== 0;
    }

    clear() {
      for (const sides of [4, 6, 8, 10, 12, 20]) {
        this.dice[sides] = 0;
      }
      this.bonus = 0;
      if (this.bonusInput) this.bonusInput.value = '0';
      if (this.weakRadio) this.weakRadio.checked = false;
      if (this.resRadio) this.resRadio.checked = false;
      this.hideResult();
      this.renderBadges();
    }

    hideResult() {
      if (this.resultEl) this.resultEl.classList.add('hidden');
    }

    showResult(total, breakdown) {
      if (this.totalValEl) this.totalValEl.textContent = total;
      if (this.breakdownValEl) this.breakdownValEl.textContent = breakdown;
      if (this.resultEl) this.resultEl.classList.remove('hidden');
    }

    renderBadges() {
      if (!this.badgesEl) return;
      this.badgesEl.innerHTML = '';

      let hasItems = false;
      const sidesList = [4, 6, 8, 10, 12, 20];

      sidesList.forEach(sides => {
        const count = this.dice[sides] || 0;
        if (count > 0) {
          hasItems = true;
          const chip = document.createElement('span');
          chip.className = `atk-die-chip atk-die-chip-${sides}`;
          chip.title = `1 adet d${sides} çıkar (Mevcut: ${count}d${sides})`;
          chip.innerHTML = `<span class="atk-chip-label">${count}d${sides}</span><span class="atk-die-chip-remove" title="Kaldır">✕</span>`;
          chip.addEventListener('click', () => this.removeDie(sides));
          this.badgesEl.appendChild(chip);
        }
      });

      if (this.bonus !== 0) {
        hasItems = true;
        const bonusChip = document.createElement('span');
        bonusChip.className = 'atk-die-chip atk-die-chip-bonus';
        bonusChip.title = 'Bonusu sıfırla';
        const sign = this.bonus > 0 ? `+${this.bonus}` : `${this.bonus}`;
        bonusChip.innerHTML = `<span class="atk-chip-label">Bonus ${sign}</span><span class="atk-die-chip-remove" title="Sıfırla">✕</span>`;
        bonusChip.addEventListener('click', () => this.setBonus(0));
        this.badgesEl.appendChild(bonusChip);
      }

      if (!hasItems) {
        this.badgesEl.innerHTML = '<span class="atk-pool-empty-hint">Zar seçilmedi</span>';
      }
    }

    rollLocal() {
      let rawTotal = 0;
      const breakdownParts = [];
      const sidesList = [4, 6, 8, 10, 12, 20];
      let hasAnyDice = false;

      sidesList.forEach(sides => {
        const count = this.dice[sides] || 0;
        if (count > 0) {
          hasAnyDice = true;
          const rolls = [];
          for (let i = 0; i < count; i++) {
            const r = Math.floor(Math.random() * sides) + 1;
            rolls.push(r);
            rawTotal += r;
          }
          breakdownParts.push(`${count}d${sides} [${rolls.join(' + ')}]`);
        }
      });

      if (this.bonus !== 0) {
        rawTotal += this.bonus;
        breakdownParts.push(this.bonus > 0 ? `+${this.bonus}` : `${this.bonus}`);
      }

      if (!hasAnyDice && this.bonus === 0) {
        this.showResult(0, 'Zar havuzu boş (0)');
        return { total: 0, breakdown: '0' };
      }

      let finalDmg = Math.max(0, rawTotal);
      if (selectedTargets.length === 1) {
        const t = selectedTargets[0];
        const effects = getTargetEffects(t);
        let dt = 'slashing';
        if (this.key === 'phys') {
          dt = document.getElementById('atk-phys-damage-type')?.value || 'slashing';
        } else if (this.key === 'spell') {
          dt = 'magic';
        }
        const hasImm = hasDamageImmunity(effects, dt);
        const hasRes = hasDamageResistance(effects, dt);
        const hasVuln = hasDamageVulnerability(effects, dt);
        if (hasImm) {
          finalDmg = 0;
          breakdownParts.push(`(${getDamageTypeTurkish(dt)} Bağışıklığı 0x)`);
        } else if (hasVuln && !hasRes) {
          finalDmg *= 2;
          breakdownParts.push(`(${getDamageTypeTurkish(dt)} Zayıflığı 2x)`);
        } else if (hasRes && !hasVuln) {
          finalDmg = Math.floor(finalDmg / 2);
          breakdownParts.push(`(${getDamageTypeTurkish(dt)} Direnci 0.5x)`);
        }
      } else {
        if (this.weakRadio?.checked) {
          finalDmg *= 2;
          breakdownParts.push('(Zayıf 2x)');
        } else if (this.resRadio?.checked) {
          finalDmg = Math.floor(finalDmg / 2);
          breakdownParts.push('(Dirençli 0.5x)');
        }
      }

      const breakdown = breakdownParts.length > 0 ? breakdownParts.join(' + ') : '0';
      this.showResult(finalDmg, breakdown);

      addCombatLog(
        `🎲 <strong>${this.label} Zarı:</strong> <span class="atk-log-hit">${finalDmg} Hasar</span> <span class="atk-log-roll">(Döküm: ${escapeHtml(breakdown)})</span>`,
        'hit'
      );

      return { total: finalDmg, breakdown };
    }

    getState() {
      return {
        dice: {
          d4: this.dice[4] || 0,
          d6: this.dice[6] || 0,
          d8: this.dice[8] || 0,
          d10: this.dice[10] || 0,
          d12: this.dice[12] || 0,
          d20: this.dice[20] || 0
        },
        bonus: this.bonus,
        weakness: this.weakRadio?.checked || false,
        resistance: this.resRadio?.checked || false
      };
    }

    setState(state) {
      if (!state) {
        this.clear();
        return;
      }

      const d = state.dice || {};
      this.dice = {
        4: parseInt(d.d4 ?? d['4'] ?? 0) || 0,
        6: parseInt(d.d6 ?? d['6'] ?? 0) || 0,
        8: parseInt(d.d8 ?? d['8'] ?? 0) || 0,
        10: parseInt(d.d10 ?? d['10'] ?? 0) || 0,
        12: parseInt(d.d12 ?? d['12'] ?? 0) || 0,
        20: parseInt(d.d20 ?? d['20'] ?? 0) || 0
      };

      this.bonus = parseInt(state.bonus) || 0;
      if (this.bonusInput) this.bonusInput.value = this.bonus;
      if (this.weakRadio) this.weakRadio.checked = !!state.weakness;
      if (this.resRadio) this.resRadio.checked = !!state.resistance;

      this.hideResult();
      this.renderBadges();
    }
  }

  // Havuz Kanallarını Başlat
  const dicePools = {
    phys: new DicePoolChannel('phys', 'Fiziksel'),
    elem1: new DicePoolChannel('elem1', 'Ateş/El.1'),
    elem2: new DicePoolChannel('elem2', 'Buz/El.2')
  };

  // ============================================================
  // SEÇİCİ DOLDURMA
  // ============================================================

  /**
   * Her iki seçiciyi de (saldıran + hedef) doldurur.
   */
  async function loadSelectors() {
    try {
      const res = await fetch('/api/characters');
      if (res.ok) allCharactersCache = await res.json();
    } catch (e) {
      console.error('Karakter listesi çekilemedi:', e);
    }

    populateSelect(attackerSelect, '— Saldıran Seç —');
    populateSelect(targetSelect, '— Hedef Seç —');
  }

  function populateSelect(selectEl, placeholder) {
    if (!selectEl) return;
    const prevVal = selectEl.value;
    selectEl.innerHTML = `<option value="">${placeholder}</option>`;

    // Grup 1: Bağlı oyuncular
    const playerGroup = document.createElement('optgroup');
    playerGroup.label = '🎭 Bağlı Oyuncular';
    let hasPlayers = false;

    if (typeof allPlayers !== 'undefined') {
      Object.values(allPlayers).forEach(p => {
        if (!p.character || p.role === 'dm') return;
        hasPlayers = true;
        const opt = document.createElement('option');
        opt.value = `character:${p.character.id}`;
        opt.textContent = `${p.character.name} (HP: ${p.character.hp_current}/${p.character.hp_max})`;
        playerGroup.appendChild(opt);
      });
    }
    if (hasPlayers) selectEl.appendChild(playerGroup);

    // Grup 2: DB'deki tüm karakterler (bağlı olmayanlar)
    const connectedIds = new Set();
    if (typeof allPlayers !== 'undefined') {
      Object.values(allPlayers).forEach(p => {
        if (p.character) connectedIds.add(p.character.id);
      });
    }

    const dbGroup = document.createElement('optgroup');
    dbGroup.label = '📋 Tüm Karakterler (DB)';
    let hasDbChars = false;

    allCharactersCache.forEach(c => {
      if (connectedIds.has(c.id)) return;
      hasDbChars = true;
      const opt = document.createElement('option');
      opt.value = `character:${c.id}`;
      opt.textContent = `${c.name} (HP: ${c.hp_current}/${c.hp_max})`;
      dbGroup.appendChild(opt);
    });
    if (hasDbChars) selectEl.appendChild(dbGroup);

    // Grup 3: İşaretler/NPC
    if (window.__webdnd_markers) {
      const markerGroup = document.createElement('optgroup');
      markerGroup.label = '⚔️ İşaretler/NPC';
      let hasMarkers = false;

      Object.values(window.__webdnd_markers).forEach(m => {
        hasMarkers = true;
        const opt = document.createElement('option');
        opt.value = `marker:${m.id}`;
        const hpInfo = m.hp != null ? ` (HP: ${m.hp}/${m.maxHp || '?'})` : '';
        opt.textContent = `[M] ${m.name}${hpInfo}`;
        markerGroup.appendChild(opt);
      });
      if (hasMarkers) selectEl.appendChild(markerGroup);
    }

    // Önceki seçimi koru
    if (prevVal) selectEl.value = prevVal;
  }

  // ============================================================
  // VERİ ÇÖZME
  // ============================================================

  function resolveSelection(val) {
    if (!val) return null;
    const [type, id] = val.split(':');

    if (type === 'character') {
      let charData = null;
      if (typeof allPlayers !== 'undefined') {
        const entry = Object.values(allPlayers).find(p => p.character && p.character.id === id);
        if (entry) charData = entry.character;
      }
      if (!charData) charData = allCharactersCache.find(c => c.id === id);
      if (charData) return { type: 'character', id: charData.id, name: charData.name, data: charData };
    } else if (type === 'marker') {
      const markerData = window.__webdnd_markers?.[id];
      if (markerData) return { type: 'marker', id: markerData.id, name: markerData.name, data: markerData };
    }
    return null;
  }

  // ============================================================
  // HAZIR SALDIRI PRESETLERİ (ATTACK PRESETS) & AKILLI KUŞANMA
  // ============================================================

  /**
   * Preset dropdown'ını günceller.
   */
  function populatePresetSelect() {
    if (!presetSelect) return;
    const currentVal = presetSelect.value;
    presetSelect.innerHTML = '<option value="">— Serbest Saldırı (Özel Zar Havuzu) —</option>';

    attackPresetsCache.forEach(p => {
      const opt = document.createElement('option');
      opt.value = p.id;
      const typeIcon = p.attackType === 'spell' ? '✨' : '⚔️';
      const halfIcon = p.halfDamageOnMiss ? ' [½]' : '';
      const statusIcon = p.statusEffectsToApply?.length ? ` [${p.statusEffectsToApply[0].icon || '✨'}]` : '';
      const targetBadge = p.targetType === 'aoe'
        ? ` [💥 ${p.aoeRadius || 2} Kare]`
        : (p.targetType === 'multi'
          ? ` [🎯x${p.maxTargets || p.attackCount || 3}]`
          : (p.isAoe ? ` [💥 ${p.aoeRadius || 1}m]` : ''));
      opt.textContent = `${typeIcon} ${p.name} (${p.stat})${halfIcon}${statusIcon}${targetBadge}`;
      presetSelect.appendChild(opt);
    });

    if (currentVal && attackPresetsCache.some(p => p.id === currentVal)) {
      presetSelect.value = currentVal;
    }
  }

  /**
   * Paneldeki büyü seviyesini değiştirir ve o seviyeye ait özel zar havuzunu (varsa) uygular.
   */
  function selectActiveSpellLevel(level, preset = activeEquippedPreset) {
    const lvl = Math.max(1, Math.min(9, parseInt(level, 10) || 1));
    const radio = document.getElementById(`atk-active-spell-lvl${lvl}`);
    if (radio) radio.checked = true;

    // Aktif kart & radyo görsel vurgusu
    for (let i = 1; i <= 9; i++) {
      const slotCard = document.querySelector(`.atk-slot[data-slot-level="${i}"]`);
      if (slotCard) {
        if (i === lvl) slotCard.classList.add('is-active-level');
        else slotCard.classList.remove('is-active-level');
      }
      const radioLabel = document.getElementById(`atk-active-spell-lvl${i}`)?.closest('.atk-level-radio-label');
      if (radioLabel) {
        if (i === lvl) radioLabel.classList.add('is-selected');
        else radioLabel.classList.remove('is-selected');
      }
    }

    // Preset büyü slotu harcıyorsa zarları ve çoklu hedef sayısını seviyeye göre ölçekle
    if (preset && preset.consumesSpellSlot) {
      const eff = window.__webdnd_targeting?.computeUpcastEffectivePreset
        ? window.__webdnd_targeting.computeUpcastEffectivePreset(preset, lvl)
        : null;

      if (eff && eff.dicePools) {
        const pools = eff.dicePools;
        dicePools.phys.setState(pools.phys || pools.physical);
        dicePools.elem1.setState(pools.elem1);
        dicePools.elem2.setState(pools.elem2);
        if (attackCountInput && (eff.targetType === 'multi' || eff.maxTargets > 1)) {
          attackCountInput.value = eff.maxTargets;
        }
        if (slotScalingNote) {
          const baseLvl = eff.baseSpellLevel || 1;
          const summaryBit = eff.scaledSummaryText ? ` (${escapeHtml(eff.scaledSummaryText)})` : '';
          const noteBit = (lvl > baseLvl && eff.upcastScaling?.customNote) ? ` • ${escapeHtml(eff.upcastScaling.customNote)}` : '';
          if (lvl > baseLvl) {
            slotScalingNote.innerHTML = `⚡ <strong style="color:#38bdf8;">Seviye ${lvl} Upcast Aktif</strong>${summaryBit}${noteBit}`;
          } else {
            slotScalingNote.innerHTML = `📌 <strong>Seviye ${lvl} (Taban Etki)</strong>${summaryBit}`;
          }
        }
      } else {
        const scaling = preset.slotScaling && preset.slotScaling[lvl];
        const hasCustomDice = scaling && hasAnyDice(scaling.dicePools || scaling);
        const pools = hasCustomDice ? (scaling.dicePools || scaling) : (preset.dicePools || {});
        dicePools.phys.setState(pools.phys || pools.physical);
        dicePools.elem1.setState(pools.elem1);
        dicePools.elem2.setState(pools.elem2);
        if (slotScalingNote) {
          slotScalingNote.innerHTML = hasCustomDice
            ? `✨ <strong style="color:#38bdf8;">Seviye ${lvl} Özel Etkisi Aktif</strong>: Seviyeye özel zar havuzu yüklendi.`
            : `📌 <strong>Seviye ${lvl}</strong>: Standart büyü etkisi geçerli.`;
        }
      }

      // Slot sayısı kontrolü (NPC / Marker tokenler sınırsız büyü slotuna sahiptir)
      const isNpcAttacker = selectedAttacker && selectedAttacker.type === 'marker';
      const currentSlots = parseInt(slotDisplays[lvl]?.textContent || '0', 10) || 0;
      if (isNpcAttacker && slotScalingNote) {
        slotScalingNote.innerHTML += ` <span style="color:#38bdf8; font-weight:600;">✨ (NPC: Sınırsız Büyü)</span>`;
      } else if (!isNpcAttacker && currentSlots <= 0 && slotScalingNote) {
        slotScalingNote.innerHTML += ` <span style="color:#ef4444; font-weight:bold;">⚠️ (0 Slot Kaldı!)</span>`;
      }
    }
  }

  /**
   * Belirli bir preseti kuşanır ve paneldeki havuz/stat alanlarını doldurur.
   */
  function equipPreset(presetOrId, persistForToken = true, options = {}) {
    let preset = typeof presetOrId === 'string'
      ? (Array.isArray(window.__webdnd_dynamicWeaponPresets) ? window.__webdnd_dynamicWeaponPresets.find(p => p.id === presetOrId) : null) ||
        (Array.isArray(window.__webdnd_dynamicItemAbilities) ? window.__webdnd_dynamicItemAbilities.find(p => p.id === presetOrId) : null) ||
        attackPresetsCache.find(p => p.id === presetOrId)
      : presetOrId;
    if (!preset) return;

    if (options.startTargeting !== true && window.__webdnd_targeting?.isActive?.()) {
      window.__webdnd_targeting.cancel(true);
    }

    activeEquippedPreset = preset;

    // Dropdown seçimi güncelle
    if (presetSelect) presetSelect.value = preset.id || '';

    // Stat Modifikatör
    if (modifierSelect && preset.stat) modifierSelect.value = preset.stat;

    const isNpcAttacker = selectedAttacker && selectedAttacker.type === 'marker';

    // Ekstra Parametreler (dinamik silah aksiyonlarında eski preset artığı kalmaması için sıfırla)
    if (extraDmgInput) {
      if (preset.extraDamage != null) extraDmgInput.value = preset.extraDamage;
      else if (preset.isWeaponAutoAction) extraDmgInput.value = 0;
    }
    if (attackCountInput) {
      if (preset.attackCount != null) attackCountInput.value = preset.attackCount;
      else if (preset.isWeaponAutoAction) attackCountInput.value = 1;
    }

    // Büyü Slotu Kontrolü
    if (preset.consumesSpellSlot && !preset.isItemAbility) {
      if (spellSlotControlGroup) {
        spellSlotControlGroup.style.display = 'block';
        if (spellSlotBadge) {
          if (isNpcAttacker) {
            spellSlotBadge.textContent = `✨ NPC: Sınırsız Büyü (Seviye ${preset.baseSpellLevel || 1}+)`;
            spellSlotBadge.style.color = '#38bdf8';
          } else {
            spellSlotBadge.textContent = `Gerekli: Min Lvl ${preset.baseSpellLevel || 1}`;
            spellSlotBadge.style.color = '';
          }
        }
      }

      // Uygun ilk seviyeyi seç (NPC için direkt taban seviye, oyuncu için slotu olan seviye)
      const minLvl = Math.max(1, preset.baseSpellLevel || 1);
      let chosenLvl = minLvl;
      if (!isNpcAttacker) {
        for (let l = minLvl; l <= 9; l++) {
          const cnt = parseInt(slotDisplays[l]?.textContent || '0', 10);
          if (cnt > 0) {
            chosenLvl = l;
            break;
          }
        }
      }
      selectActiveSpellLevel(chosenLvl, preset);
    } else {
      if (spellSlotControlGroup) spellSlotControlGroup.style.display = 'none';

      // Standart Zar Havuzları
      const pools = preset.dicePools || {};
      dicePools.phys.setState(pools.phys || pools.physical);
      dicePools.elem1.setState(pools.elem1);
      dicePools.elem2.setState(pools.elem2);
    }

    // Hasar türü
    if (preset.physicalDamageType) {
      const pTypeSelect = document.getElementById('atk-phys-damage-type');
      if (pTypeSelect) pTypeSelect.value = preset.physicalDamageType;
    }

    // Banner ve Direnç Rozetleri Güncelle
    updatePresetBanner(preset);
    updateTargetResistanceBadges();

    // Yeni: Saldırı Çeşidine göre "Haritada Hedef Seç" Butonunu ve Ana Butonu Güncelle
    const btnTargetLoc = document.getElementById('atk-btn-target-location');
    const isSummonPreset = preset.actionNature === 'summon' || Boolean(preset.spawnTokenConfig);
    const isTeleportPreset = preset.actionNature === 'teleport';
    const isHazardOrAoe = preset.deliveryType === 'ranged_aoe' || preset.actionNature === 'hazard' || Boolean(preset.spawnTerrainConfig);
    const isSelfBuffOrHeal = ['buff', 'utility'].includes(preset.actionNature) || (preset.actionNature === 'heal' && preset.healTarget === 'self');

    if (btnTargetLoc) {
      if (isSummonPreset) {
        btnTargetLoc.classList.remove('hidden');
        btnTargetLoc.textContent = '🐉 Haritada Çağrı Konumu Seç';
        btnTargetLoc.style.borderColor = '#38bdf8';
        btnTargetLoc.style.color = '#bae6fd';
      } else if (isTeleportPreset) {
        btnTargetLoc.classList.remove('hidden');
        btnTargetLoc.textContent = '🌀 Haritada Işınlanma Konumu Seç';
        btnTargetLoc.style.borderColor = '#a855f7';
        btnTargetLoc.style.color = '#e9d5ff';
      } else if (isHazardOrAoe || preset.targetType === 'aoe' || preset.isAoe) {
        btnTargetLoc.classList.remove('hidden');
        btnTargetLoc.textContent = t('btn_select_aoe_target', {}, '🎯 Haritada Hedef Alanı Seç');
        btnTargetLoc.style.borderColor = '#f59e0b';
        btnTargetLoc.style.color = '#fef08a';
      } else if (preset.deliveryType === 'dash') {
        btnTargetLoc.classList.remove('hidden');
        btnTargetLoc.textContent = t('btn_select_dash_target', {}, '⚡ Haritada Atılma Hücresini Seç');
        btnTargetLoc.style.borderColor = '#38bdf8';
        btnTargetLoc.style.color = '#7dd3fc';
      } else if (preset.targetType === 'multi') {
        btnTargetLoc.classList.remove('hidden');
        btnTargetLoc.textContent = `🎯 Haritada Çoklu Hedef Seç (Maks ${preset.maxTargets || preset.attackCount || 3})`;
        btnTargetLoc.style.borderColor = '#10b981';
        btnTargetLoc.style.color = '#6ee7b7';
      } else {
        btnTargetLoc.classList.remove('hidden');
        btnTargetLoc.textContent = '🎯 Haritada Hedef Seç & Uygula';
        btnTargetLoc.style.borderColor = '#e5c158';
        btnTargetLoc.style.color = '#fef08a';
      }
    }

    // Ana Aksiyon Butonu Etiketini ve Rengini Güncelle
    if (btnAttack) {
      if (isSummonPreset) {
        btnAttack.textContent = '🐉 ÇAĞRIYI HARİTAYA BIRAK';
        btnAttack.className = 'atk-btn atk-btn-attack atk-btn-summon';
      } else if (isTeleportPreset) {
        btnAttack.textContent = '🌀 HARİTADA IŞINLAN';
        btnAttack.className = 'atk-btn atk-btn-attack atk-btn-teleport';
      } else if (isHazardOrAoe) {
        btnAttack.textContent = '🌋 ALANI HARİTAYA YERLEŞTİR';
        btnAttack.className = 'atk-btn atk-btn-attack atk-btn-hazard';
      } else if (preset.actionNature === 'utility') {
        btnAttack.textContent = '🗣️ SOSYAL / ROL BÜYÜSÜNÜ KULLAN';
        btnAttack.className = 'atk-btn atk-btn-attack atk-btn-utility';
      } else if (preset.actionNature === 'heal') {
        btnAttack.textContent = '💚 ŞİFA VER';
        btnAttack.className = 'atk-btn atk-btn-attack atk-btn-heal';
      } else {
        btnAttack.textContent = preset.consumesSpellSlot ? '✨ BÜYÜYÜ KULLAN' : '⚔️ SALDIR';
        btnAttack.className = 'atk-btn atk-btn-attack atk-btn-physical';
      }
    }

    // Alt hotbar veya panel üzerinden hedefleme akışı
    if (options.startTargeting === true && window.__webdnd_targeting) {
      pendingTargetPoint = null;
      pendingDashDest = null;
      if (isSummonPreset || isTeleportPreset) {
        selectedTargets = [];
        renderSelectedTargets();
      }
      setTimeout(() => {
        const enrichedAttacker = selectedAttacker ? {
          ...selectedAttacker,
          spell_slots: selectedAttacker.data?.spell_slots || selectedAttacker.spell_slots
        } : null;
        window.__webdnd_targeting.startForEquippedPreset(preset, enrichedAttacker, options);
      }, 20);
    } else if (!options.fromTurnSwitch) {
      if (isSummonPreset || isTeleportPreset) {
        selectedTargets = [];
        pendingTargetPoint = null;
        renderSelectedTargets();
        setTimeout(() => startMapLocationSelection(false), 80);
      } else if (isHazardOrAoe && selectedTargets.length === 0) {
        setTimeout(() => startMapLocationSelection(false), 80);
      } else if (isSelfBuffOrHeal && selectedTargets.length === 0 && selectedAttacker) {
        addTargetToList({
          type: selectedAttacker.type,
          id: selectedAttacker.id,
          name: selectedAttacker.name,
          data: selectedAttacker.data
        }, findTokenElement(selectedAttacker.type, selectedAttacker.id));
      }
    }

    // Saldıran token için kuşanma hafızasını kaydet
    if (persistForToken && selectedAttacker) {
      const key = `${selectedAttacker.type}:${selectedAttacker.id}`;
      lastEquippedAttackByToken.set(key, preset.id);
    }

    // Alt hotbar ile senkronizasyon
    if (typeof window.__webdnd_onPresetEquipped === 'function') {
      window.__webdnd_onPresetEquipped(preset.id);
    }
  }

  /**
   * Kuşanılmış preseti çıkarır (serbest moda geçer).
   */
  function unequipPreset(persistForToken = true) {
    activeEquippedPreset = null;
    if (presetSelect) presetSelect.value = '';
    if (presetInfoBanner) presetInfoBanner.classList.add('hidden');
    if (spellSlotControlGroup) spellSlotControlGroup.style.display = 'none';

    const btnTargetLoc = document.getElementById('atk-btn-target-location');
    if (btnTargetLoc) btnTargetLoc.classList.add('hidden');
    pendingTargetPoint = null;
    pendingDashDest = null;

    if (persistForToken && selectedAttacker) {
      const key = `${selectedAttacker.type}:${selectedAttacker.id}`;
      lastEquippedAttackByToken.delete(key);
    }

    // Alt hotbar ile senkronizasyon
    if (typeof window.__webdnd_onPresetEquipped === 'function') {
      window.__webdnd_onPresetEquipped(null);
    }
  }

  /**
   * Kuşanılmış preset bilgi banner'ını günceller.
   */
  function updatePresetBanner(preset) {
    if (!presetInfoBanner) return;

    if (!preset) {
      presetInfoBanner.classList.add('hidden');
      return;
    }

    presetInfoBanner.classList.remove('hidden');

    if (presetBadgeStat) presetBadgeStat.textContent = `Stat: ${preset.stat || 'STR'}`;
    if (presetBadgeType) {
      if (preset.consumesSpellSlot) {
        presetBadgeType.textContent = `✨ Büyü Slotu (Min Lvl ${preset.baseSpellLevel || 1})`;
      } else if (preset.attackType === 'spell') {
        presetBadgeType.textContent = `✨ Cantrip (${getDamageTypeTurkish(preset.physicalDamageType)})`;
      } else {
        presetBadgeType.textContent = `⚔️ ${getDamageTypeTurkish(preset.physicalDamageType)}`;
      }
    }

    if (presetBadgeHalfMiss) {
      if (preset.halfDamageOnMiss) {
        presetBadgeHalfMiss.classList.remove('hidden');
        presetBadgeHalfMiss.textContent = '🛡️ Iska: ½ Hasar';
      } else {
        presetBadgeHalfMiss.classList.add('hidden');
      }
    }

    if (presetBadgeStatus) {
      if (preset.statusEffectsToApply && preset.statusEffectsToApply.length > 0) {
        presetBadgeStatus.classList.remove('hidden');
        const eff = preset.statusEffectsToApply[0];
        presetBadgeStatus.textContent = `${eff.icon || '✨'} ${eff.name || 'Durum'}`;
      } else {
        presetBadgeStatus.classList.add('hidden');
      }
    }

    if (presetBadgeAoe) {
      if (preset.targetType === 'aoe' || preset.isAoe) {
        const shapeMap = { circle: 'Daire', cone: 'Koni', line: 'Hat', square: 'Kare' };
        const shapeTxt = shapeMap[preset.aoeShape] || 'Daire';
        presetBadgeAoe.classList.remove('hidden');
        presetBadgeAoe.style.background = 'rgba(239,68,68,0.25)';
        presetBadgeAoe.style.borderColor = '#ef4444';
        presetBadgeAoe.style.color = '#fca5a5';
        presetBadgeAoe.textContent = `💥 Alan (${shapeTxt}: ${preset.aoeRadius || 2} Kare)`;
      } else if (preset.targetType === 'multi') {
        presetBadgeAoe.classList.remove('hidden');
        presetBadgeAoe.style.background = 'rgba(16,185,129,0.22)';
        presetBadgeAoe.style.borderColor = '#10b981';
        presetBadgeAoe.style.color = '#6ee7b7';
        presetBadgeAoe.textContent = `🎯 Çoklu (${preset.maxTargets || preset.attackCount || 3} Hedef)`;
      } else {
        presetBadgeAoe.classList.add('hidden');
      }
    }

    if (presetDescText) {
      presetDescText.textContent = preset.description || '';
      presetDescText.style.display = preset.description ? 'block' : 'none';
    }
  }

  // ============================================================
  // SALDIRAN FORM STATE KAYDET / GERİ YÜKLE
  // ============================================================

  /**
   * Mevcut saldıranın tüm form değerlerini cache'e kaydeder.
   */
  function saveAttackerForm() {
    if (!selectedAttacker) return;
    const key = `${selectedAttacker.type}:${selectedAttacker.id}`;

    const formState = {
      // Modifikatörler
      modifier: modifierSelect?.value || 'STR',
      extraDamage: extraDmgInput?.value || '0',
      attackCount: attackCountInput?.value || '1',
      advantage: advantageCheck?.checked || false,
      disadvantage: disadvantageCheck?.checked || false,

      // Zar Havuzları
      phys: dicePools.phys.getState(),
      elem1: dicePools.elem1.getState(),
      elem2: dicePools.elem2.getState(),

      // Büyü seviyesi
      spellLevel: (function () {
        for (let i = 1; i <= 9; i++) {
          const radio = document.getElementById(`atk-active-spell-lvl${i}`);
          if (radio?.checked) return i;
        }
        return 1;
      })()
    };

    attackerFormCache.set(key, formState);
  }

  /**
   * Verilen anahtar için kaydedilmiş form değerlerini geri yükler.
   */
  function restoreAttackerForm(key) {
    const state = attackerFormCache.get(key);

    if (state) {
      // Modifikatörler
      if (modifierSelect) modifierSelect.value = state.modifier || 'STR';
      if (extraDmgInput) extraDmgInput.value = state.extraDamage || '0';
      if (attackCountInput) attackCountInput.value = state.attackCount || '1';
      if (advantageCheck) advantageCheck.checked = !!state.advantage;
      if (disadvantageCheck) disadvantageCheck.checked = !!state.disadvantage;

      // Zar Havuzları
      dicePools.phys.setState(state.phys);
      dicePools.elem1.setState(state.elem1);
      dicePools.elem2.setState(state.elem2);

      // Büyü seviyesi
      for (let i = 1; i <= 9; i++) {
        const radio = document.getElementById(`atk-active-spell-lvl${i}`);
        if (radio) radio.checked = (i === (state.spellLevel || 1));
      }
    } else {
      // Kayıt yok — tüm alanları varsayılana sıfırla
      if (modifierSelect) modifierSelect.value = 'STR';
      if (extraDmgInput) extraDmgInput.value = '0';
      if (attackCountInput) attackCountInput.value = '1';
      if (advantageCheck) advantageCheck.checked = false;
      if (disadvantageCheck) disadvantageCheck.checked = false;

      dicePools.phys.clear();
      dicePools.elem1.clear();
      dicePools.elem2.clear();

      const lvl1Radio = document.getElementById('atk-active-spell-lvl1');
      if (lvl1Radio) lvl1Radio.checked = true;
      for (let i = 2; i <= 9; i++) {
        const radio = document.getElementById(`atk-active-spell-lvl${i}`);
        if (radio) radio.checked = false;
      }
    }
  }

  // ============================================================
  // SALDIRAN SEÇİMİ — Statlarını, slotlarını ve presetini gösterir
  // ============================================================

  function onAttackerChange() {
    // Önceki saldıranın form değerlerini kaydet
    saveAttackerForm();

    lastAttackResults = [];
    pendingSpellSlotToConsume = null;
    if (btnApplyDamage) btnApplyDamage.classList.add('hidden');

    selectedAttacker = resolveSelection(attackerSelect?.value);
    if (!selectedAttacker) {
      if (attackerInfo) attackerInfo.innerHTML = '<span class="atk-hint">Saldıran seçilmedi</span>';
      fillSpellSlots(null);
      unequipPreset(false);
      return;
    }

    const key = `${selectedAttacker.type}:${selectedAttacker.id}`;
    const d = selectedAttacker.data;
    const stats = d.stats || {};

    if (selectedAttacker.type === 'character') {
      const chaStat = stats.cha ?? stats.chr ?? d.cha ?? 10;
      const chaB = stats.cha_bonus ?? stats.chr_bonus ?? 0;
      attackerInfo.innerHTML = `
        <div class="atk-target-card atk-card-attacker">
          <div class="atk-target-name">🗡️ ${escapeHtml(d.name)} <span style="font-size:10px; color:#fbbf24;">(Lv${d.level || 1})</span></div>
          <div class="atk-target-hp">❤️ ${d.current_hp ?? d.hp_current ?? '?'} / ${d.max_hp ?? d.hp_max ?? '?'}</div>
          <div class="atk-target-stats">
            <span>STR:${stats.str ?? d.str ?? 10}+${stats.str_bonus ?? 0}</span>
            <span>DEX:${stats.dex ?? d.dex ?? 10}+${stats.dex_bonus ?? 0}</span>
            <span>INT:${stats.int ?? d.int ?? 10}+${stats.int_bonus ?? 0}</span>
            <span>CON:${stats.con ?? d.con ?? 10}+${stats.con_bonus ?? 0}</span>
            <span>WIS:${stats.wis ?? d.wis ?? 10}+${stats.wis_bonus ?? 0}</span>
            <span>CHA:${chaStat}+${chaB}</span>
          </div>
        </div>
      `;
      fillSpellSlots(d.spell_slots);
    } else {
      // marker / NPC
      const chaStat = stats.cha ?? stats.chr ?? 10;
      const chaB = stats.cha_bonus ?? stats.chr_bonus ?? 0;
      attackerInfo.innerHTML = `
        <div class="atk-target-card atk-card-attacker">
          <div class="atk-target-name">🗡️ [İşaret / NPC] ${escapeHtml(d.name)} <span style="font-size:10px; color:#fbbf24;">(Lv${d.level || 1})</span></div>
          <div class="atk-target-hp">❤️ ${d.hp ?? '?'} / ${d.maxHp ?? '?'}</div>
          ${d.stats ? `<div class="atk-target-stats">
            <span>STR:${stats.str ?? 10}+${stats.str_bonus ?? 0}</span>
            <span>DEX:${stats.dex ?? 10}+${stats.dex_bonus ?? 0}</span>
            <span>INT:${stats.int ?? 10}+${stats.int_bonus ?? 0}</span>
            <span>CON:${stats.con ?? 10}+${stats.con_bonus ?? 0}</span>
            <span>WIS:${stats.wis ?? 10}+${stats.wis_bonus ?? 0}</span>
            <span>CHA:${chaStat}+${chaB}</span>
          </div>` : ''}
          <div style="font-size:10px; color:#38bdf8; margin-top:3px; font-weight:600;">✨ NPC: Büyü slotları sınırsızdır (Slot harcanmaz)</div>
        </div>
      `;
      if (!d.spell_slots) {
        d.spell_slots = { lvl1: 4, lvl2: 3, lvl3: 3, lvl4: 3, lvl5: 2, lvl6: 2, lvl7: 1, lvl8: 1, lvl9: 1 };
      }
      fillSpellSlots(d.spell_slots);
    }

    // Akıllı Kuşanma: Bu token'ın kayıtlı saldırı preseti var mı? (Slotlar yüklendikten sonra kuşan!)
    const savedPresetId = lastEquippedAttackByToken.get(key);
    if (savedPresetId && attackPresetsCache.some(p => p.id === savedPresetId)) {
      equipPreset(savedPresetId, false, { fromTurnSwitch: true });
    } else {
      restoreAttackerForm(key);
      unequipPreset(false);
    }
  }

  /**
   * Dışarıdan (örn. BG3 Combat Tracker'dan) saldıran seçmek için global API
   */
  window.__webdnd_selectAttacker = function (selectionKey) {
    if (!attackerSelect) return;
    if (!selectionKey) {
      attackerSelect.value = '';
      onAttackerChange();
      return;
    }

    // Seçenek henüz select listesinde yoksa güncelle
    let option = attackerSelect.querySelector(`option[value="${selectionKey}"]`);
    if (!option) {
      populateSelect(attackerSelect, '— Saldıran Seç —');
      option = attackerSelect.querySelector(`option[value="${selectionKey}"]`);
    }

    attackerSelect.value = selectionKey;
    onAttackerChange();
  };

  // ============================================================
  // HEDEF SEÇİMİ — Çoklu hedef desteği
  // ============================================================

  /**
   * Tüm seçili hedefleri ve haritadaki seçim halkalarını sıfırlar.
   */
  function clearAllTargets() {
    clearAllTargetHighlights();
    selectedTargets = [];
    lastAttackResults = [];
    if (targetSelect) targetSelect.value = '';
    renderSelectedTargets();
    if (typeof window.__webdnd_refreshStatusToolbox === 'function') {
      window.__webdnd_refreshStatusToolbox();
    }
  }

  /**
   * Combobox'tan hedef seçildiğinde: Eski hedefleri temizler, seçileni ekler.
   */
  function onTargetChange() {
    if (!targetSelect?.value) {
      clearAllTargets();
      return;
    }
    const resolved = resolveSelection(targetSelect?.value);
    if (!resolved) return;

    // Önceki hedeflerin token çerçevesini kaldır
    clearAllTargetHighlights();
    selectedTargets = [];

    // Yeni hedefi ekle
    addTargetToList(resolved, null);
  }

  /**
   * Hedefe karşılık gelen DOM token elemanını bulur.
   */
  function findTokenElForTarget(targetInfo) {
    if (!targetInfo) return null;
    const targetIdStr = String(targetInfo.id);

    if (typeof tokens !== 'undefined') {
      if (tokens[targetInfo.id]) return tokens[targetInfo.id];
      if (tokens[targetIdStr]) return tokens[targetIdStr];
      if (typeof allPlayers !== 'undefined') {
        const p = Object.values(allPlayers).find(p => {
          if (p.character && String(p.character.id) === targetIdStr) return true;
          if (String(p.id) === targetIdStr) return true;
          return false;
        });
        if (p && tokens[p.id]) return tokens[p.id];
      }
    }

    const byDataId = document.querySelector(`.token[data-id="${targetIdStr}"]`) ||
                     document.querySelector(`.token[data-character-id="${targetIdStr}"]`);
    if (byDataId) return byDataId;

    return null;
  }

  /**
   * Ctrl+Click ile haritadan hedef eklenir/kaldırılır (toggle).
   */
  function onCtrlClickTarget(targetInfo, tokenEl) {
    if (!targetInfo) return;
    const targetIdStr = String(targetInfo.id);

    // Zaten seçili mi kontrol et (tip ve string ID bazlı)
    const existingIdx = selectedTargets.findIndex(t => t.type === targetInfo.type && String(t.id) === targetIdStr);

    if (existingIdx >= 0) {
      // Kaldır (toggle off)
      const removed = selectedTargets.splice(existingIdx, 1)[0];
      const el = tokenEl || removed.tokenEl || findTokenElForTarget(removed);
      if (el) {
        el.classList.remove('token-target-selected');
        const b = el.querySelector('.token-target-beacon');
        if (b) b.remove();
      }
      const freshEl = findTokenElForTarget(removed);
      if (freshEl) {
        freshEl.classList.remove('token-target-selected');
        const b = freshEl.querySelector('.token-target-beacon');
        if (b) b.remove();
      }
    } else {
      // Ölü (dead) hedef koruması (oyuncular dead hedef seçemez, DM seçebilir)
      const targetDsStatus = targetInfo.data?.death_saves?.status || targetInfo.data?.deathSaves?.status || (targetInfo.data?.isDead ? 'dead' : null);
      if (targetDsStatus === 'dead' && (typeof role === 'undefined' || role !== 'dm')) {
        addCombatLog(
          `<span class="atk-log-miss">💀 ${escapeHtml(targetInfo.name || 'Hedef')} ölü durumda (yalnızca diriltme/DM müdahalesi mümkün).</span>`,
          'miss'
        );
        return;
      }
      // Görüş & Duvar (Line of Effect) kontrolü (Ctrl+Click seçimi)
      if (window.__webdnd_fog?.canTargetToken && selectedAttacker) {
        const atkEl = findTokenElement(selectedAttacker.type, selectedAttacker.id);
        const tgtEl = tokenEl || findTokenElForTarget(targetInfo);
        const atkOrigin = atkEl ? {
          x: (parseFloat(atkEl.style.left) || atkEl.offsetLeft || 0) + (atkEl.offsetWidth || 50) / 2,
          y: (parseFloat(atkEl.style.top) || atkEl.offsetTop || 0) + (atkEl.offsetHeight || 50) / 2
        } : null;
        const tgtCenter = tgtEl ? {
          x: (parseFloat(tgtEl.style.left) || tgtEl.offsetLeft || 0) + (tgtEl.offsetWidth || 50) / 2,
          y: (parseFloat(tgtEl.style.top) || tgtEl.offsetTop || 0) + (tgtEl.offsetHeight || 50) / 2
        } : null;
        const chk = window.__webdnd_fog.canTargetToken(atkOrigin, tgtCenter, { ...targetInfo, tokenEl: tgtEl });
        if (!chk.allowed) {
          addCombatLog(
            `<span class="atk-log-miss">🚫 ${escapeHtml(targetInfo.name || 'Hedef')} ${chk.reason === 'wall_blocked' ? 'duvar arkasında (seçilemez)' : 'görüş alanı dışında'}.</span>`,
            'miss'
          );
          return;
        }
      }
      // Ekle
      addTargetToList(targetInfo, tokenEl);
    }

    renderSelectedTargets();
    syncAllTargetBeacons();
    // Combobox'u temizle (çoklu seçim Ctrl+Click üzerinden yönetiliyor)
    if (targetSelect) targetSelect.value = '';
    if (typeof window.__webdnd_refreshStatusToolbox === 'function') {
      window.__webdnd_refreshStatusToolbox();
    }
  }

  /**
   * Hedef listesine yeni bir hedef ekler.
   */
  function addTargetToList(targetInfo, tokenEl) {
    if (!targetInfo) return;
    const targetIdStr = String(targetInfo.id);

    // Duplicate kontrolü
    const exists = selectedTargets.some(t => t.type === targetInfo.type && String(t.id) === targetIdStr);
    if (exists) return;

    const resolvedTokenEl = tokenEl || findTokenElForTarget(targetInfo);

    selectedTargets.push({
      type: targetInfo.type,
      id: targetInfo.id,
      name: targetInfo.name,
      data: targetInfo.data,
      tokenEl: resolvedTokenEl || null,
      count: Math.max(1, parseInt(targetInfo.count, 10) || 1),
      autoDisadvantage: Boolean(targetInfo.autoDisadvantage)
    });

    // Token'a hedef çerçevesi ekle
    if (resolvedTokenEl) resolvedTokenEl.classList.add('token-target-selected');

    renderSelectedTargets();
    syncAllTargetBeacons();
    if (typeof window.__webdnd_refreshStatusToolbox === 'function') {
      window.__webdnd_refreshStatusToolbox();
    }
  }

  /**
   * Hedef listesinden belirli bir hedefi kaldırır.
   */
  function removeTargetById(type, id) {
    if (id == null) return;
    const idStr = String(id);
    const idx = selectedTargets.findIndex(t => t.type === type && String(t.id) === idStr);
    if (idx >= 0) {
      const removed = selectedTargets.splice(idx, 1)[0];
      const el = removed.tokenEl || findTokenElForTarget(removed);
      if (el) {
        el.classList.remove('token-target-selected');
        const b = el.querySelector('.token-target-beacon');
        if (b) b.remove();
      }
      const freshEl = findTokenElForTarget(removed);
      if (freshEl) {
        freshEl.classList.remove('token-target-selected');
        const b = freshEl.querySelector('.token-target-beacon');
        if (b) b.remove();
      }
      renderSelectedTargets();
      syncAllTargetBeacons();
      if (typeof window.__webdnd_refreshStatusToolbox === 'function') {
        window.__webdnd_refreshStatusToolbox();
      }
    }
  }

  /**
   * Haritadaki tüm hedef tokenlara tactical reticle, kırmızı beacon halkası
   * ve çoklu hedef seçiminde numaralandırılmış rozetleri (🎯 #1, 🎯 #2 ...) senkronize eder.
   * Durum efekti veya obje türü ne olursa olsun hedefin seçili olduğunu kesinleştirir.
   */
  function syncAllTargetBeacons() {
    const isMulti = selectedTargets.length > 1;
    const activeTargetElements = new Set();

    selectedTargets.forEach((target, index) => {
      const el = target.tokenEl || findTokenElForTarget(target);
      if (!el) return;
      target.tokenEl = el;
      activeTargetElements.add(el);

      el.classList.add('token-target-selected');

      const badgeNumber = index + 1;
      const hitCount = Math.max(1, parseInt(target.count, 10) || 1);
      const countTag = hitCount > 1 ? ` x${hitCount}` : '';
      const badgeText = isMulti ? `🎯 #${badgeNumber}${countTag}` : (hitCount > 1 ? `🎯 x${hitCount}` : `🎯 HEDEF`);

      let beacon = el.querySelector('.token-target-beacon');
      if (!beacon) {
        beacon = document.createElement('div');
        beacon.className = 'token-target-beacon';
        beacon.innerHTML = `
          <div class="target-beacon-ring"></div>
          <div class="target-beacon-reticle">
            <span class="target-corner corner-tl"></span>
            <span class="target-corner corner-tr"></span>
            <span class="target-corner corner-bl"></span>
            <span class="target-corner corner-br"></span>
          </div>
          <div class="target-beacon-badge"></div>
        `;
        el.appendChild(beacon);
      }

      const badgeEl = beacon.querySelector('.target-beacon-badge');
      if (badgeEl && badgeEl.textContent !== badgeText) {
        badgeEl.textContent = badgeText;
      }
    });

    // Artık seçili olmayan ama hedef beacon veya class taşıyan elemanları temizle
    document.querySelectorAll('.token.token-target-selected').forEach(el => {
      if (!activeTargetElements.has(el)) {
        el.classList.remove('token-target-selected');
        const b = el.querySelector('.token-target-beacon');
        if (b) b.remove();
      }
    });

    document.querySelectorAll('.token-target-beacon').forEach(b => {
      const parent = b.closest('.token');
      if (!parent || !activeTargetElements.has(parent)) {
        b.remove();
      }
    });

    if (typeof window.__webdnd_refreshCombatCardsTargeting === 'function') {
      window.__webdnd_refreshCombatCardsTargeting();
    }
  }

  /**
   * Tüm hedeflerin token çerçevesini ve beacon elemanlarını kaldırır.
   */
  function clearAllTargetHighlights() {
    selectedTargets.forEach(t => {
      const el = t.tokenEl || findTokenElForTarget(t);
      if (el) {
        el.classList.remove('token-target-selected');
        const b = el.querySelector('.token-target-beacon');
        if (b) b.remove();
      }
    });
    document.querySelectorAll('.token.token-target-selected, .token-target-selected').forEach(el => {
      el.classList.remove('token-target-selected');
    });
    document.querySelectorAll('.token-target-beacon').forEach(el => {
      el.remove();
    });
    if (typeof window.__webdnd_refreshCombatCardsTargeting === 'function') {
      window.__webdnd_refreshCombatCardsTargeting();
    }
  }

  /**
   * Belirli bir hedefin seçili olup olmadığını kontrol eder.
   */
  function isTargetSelected(type, id) {
    if (id == null) return false;
    const idStr = String(id);
    return selectedTargets.some(t => t.type === type && String(t.id) === idStr);
  }

  /**
   * Bir hedefin AC değerini döndürür.
   */
  function getTargetAC(target) {
    const d = target.data;
    if (target.type === 'character') {
      return (d.ac || 10) + (d.ac_bonus || 0);
    } else {
      return (d.ac || 10) + (d.ac_bonus || 0);
    }
  }

  /**
   * Seçili hedefler listesini DOM'a render eder.
   */
  function renderSelectedTargets() {
    if (!selectedTargetsList) return;
    selectedTargetsList.innerHTML = '';

    if (selectedTargets.length === 0) {
      if (targetInfo) targetInfo.innerHTML = '<span class="atk-hint">Hedef seçilmedi</span>';
      // AC inputu sıfırla
      if (targetACInput) targetACInput.value = 10;
      return;
    }

    // Tekil hedefte AC inputunu doldur
    if (selectedTargets.length === 1) {
      const ac = getTargetAC(selectedTargets[0]);
      if (targetACInput) targetACInput.value = ac;
    }

    // Bilgi alanını güncelle
    if (targetInfo) {
      if (selectedTargets.length === 1) {
        const t = selectedTargets[0];
        const d = t.data;
        const ac = getTargetAC(t);
        const isMarker = t.type === 'marker';
        const hp = isMarker ? (d.hp ?? '?') : (d.hp_current ?? '?');
        const maxHp = isMarker ? (d.maxHp ?? '?') : (d.hp_max ?? '?');
        targetInfo.innerHTML = `
          <div class="atk-target-card atk-card-target">
            <div class="atk-target-name">${isMarker ? '[İşaret] ' : ''}${escapeHtml(d.name)}</div>
            <div class="atk-target-hp">HP: ${hp} / ${maxHp}</div>
            <div class="atk-target-ac">AC: ${ac}</div>
          </div>
        `;
      } else {
        targetInfo.innerHTML = `<span class="atk-hint">${selectedTargets.length} hedef seçili — her hedefe ayrı saldırı atılacak</span>`;
      }
    }

    // Target Item Kartlarını oluştur
    selectedTargets.forEach(t => {
      const d = t.data;
      const ac = getTargetAC(t);
      const isMarker = t.type === 'marker';
      const hp = isMarker ? (d.hp ?? '?') : (d.hp_current ?? '?');
      const maxHp = isMarker ? (d.maxHp ?? '?') : (d.hp_max ?? '?');

      const card = document.createElement('div');
      card.className = 'atk-target-item-card';
      const countBadge = (t.count && t.count > 1)
        ? `<span class="atk-target-badge-count" style="background:rgba(245,158,11,0.25);border:1px solid #f59e0b;color:#fde68a;border-radius:4px;padding:1px 5px;font-size:10px;font-weight:800;">x${t.count}</span>`
        : '';
      card.innerHTML = `
        <div class="atk-target-item-left">
          <span class="atk-target-item-name">${isMarker ? '[M] ' : ''}${escapeHtml(d.name)}</span>
          <div class="atk-target-item-badges">
            ${countBadge}
            <span class="atk-target-badge-hp">HP: ${hp}/${maxHp}</span>
            <span class="atk-target-badge-ac">AC: ${ac}</span>
          </div>
        </div>
        <button type="button" class="atk-target-item-remove" title="Hedefi kaldır">✕</button>
      `;

      card.querySelector('.atk-target-item-remove').addEventListener('click', (e) => {
        e.stopPropagation();
        removeTargetById(t.type, t.id);
      });

      selectedTargetsList.appendChild(card);
    });

    updateTargetResistanceBadges();
    syncAllTargetBeacons();
  }

  // Ctrl+Click callback'ini kaydet
  window.__webdnd_ctrlClickTarget = onCtrlClickTarget;

  // ============================================================
  // HASAR TÜRLERİ & HEDEF DİRENÇ/ZAYIFLIK KONTROLLERİ
  // ============================================================

  function normalizeDamageType(type) {
    if (!type) return 'slashing';
    const t = String(type).toLowerCase().trim();
    if (t === 'ezme' || t === 'bludgeoning') return 'bludgeoning';
    if (t === 'delme' || t === 'piercing') return 'piercing';
    if (t === 'kesme' || t === 'slashing' || t === 'physical') return 'slashing';
    if (t === 'ateş' || t === 'ates' || t === 'fire') return 'fire';
    if (t === 'buz' || t === 'soğuk' || t === 'soguk' || t === 'cold') return 'cold';
    if (t === 'yıldırım' || t === 'yildirim' || t === 'elektrik' || t === 'lightning') return 'lightning';
    if (t === 'gök gürültüsü' || t === 'thunder') return 'thunder';
    if (t === 'asit' || t === 'acid') return 'acid';
    if (t === 'zehir' || t === 'poison') return 'poison';
    if (t === 'nekrotik' || t === 'necrotic') return 'necrotic';
    if (t === 'ışıltı' || t === 'isilti' || t === 'kutsal' || t === 'radiant') return 'radiant';
    if (t === 'güç' || t === 'guc' || t === 'force') return 'force';
    if (t === 'psişik' || t === 'psisik' || t === 'psychic') return 'psychic';
    if (t === 'büyü' || t === 'buyu' || t === 'magic' || t === 'spell') return 'magic';
    return t;
  }

  function getDamageTypeTurkish(type) {
    const norm = normalizeDamageType(type);
    const map = {
      bludgeoning: 'Ezme',
      piercing: 'Delme',
      slashing: 'Kesme',
      fire: 'Ateş',
      cold: 'Buz',
      lightning: 'Yıldırım',
      thunder: 'Gök Gürültüsü',
      acid: 'Asit',
      poison: 'Zehir',
      necrotic: 'Nekrotik',
      radiant: 'Işıltı',
      force: 'Güç',
      psychic: 'Psişik',
      magic: 'Büyü'
    };
    return map[norm] || type || 'Fiziksel';
  }

  function hasDamageImmunity(effects, damageType) {
    if (!Array.isArray(effects) || !damageType) return false;
    const dt = normalizeDamageType(damageType);
    const isPhys = ['bludgeoning', 'piercing', 'slashing'].includes(dt);
    return effects.some(e => {
      if (!e) return false;
      const eff = e.effects || {};
      if (eff.imm_all || eff.immunity_all) return true;
      if (isPhys && (eff.imm_physical || eff.immunity_physical)) return true;
      if (eff[`imm_${dt}`] || eff[`immunity_${dt}`]) return true;
      if (typeof eff.immunity === 'string' && normalizeDamageType(eff.immunity) === dt) return true;
      if (Array.isArray(eff.immunity) && eff.immunity.some(r => normalizeDamageType(r) === dt)) return true;
      if (typeof eff.immunity === 'object' && eff.immunity && eff.immunity[dt]) return true;
      return false;
    });
  }

  function hasDamageResistance(effects, damageType) {
    if (!Array.isArray(effects) || !damageType) return false;
    const dt = normalizeDamageType(damageType);
    const isPhys = ['bludgeoning', 'piercing', 'slashing'].includes(dt);
    const isElemOrMagic = !isPhys;
    return effects.some(e => {
      if (!e) return false;
      const eff = e.effects || {};
      if (eff.res_all || eff.resistance_all) return true;
      if (isPhys && (eff.res_physical || eff.resistance_physical)) return true;
      if (isElemOrMagic && (eff.res_magic || eff.resistance_magic)) return true;
      if (eff[`res_${dt}`] || eff[`resistance_${dt}`]) return true;
      if (typeof eff.resistance === 'string' && normalizeDamageType(eff.resistance) === dt) return true;
      if (Array.isArray(eff.resistance) && eff.resistance.some(r => normalizeDamageType(r) === dt)) return true;
      if (typeof eff.resistance === 'object' && eff.resistance && eff.resistance[dt]) return true;
      return false;
    });
  }

  function hasDamageVulnerability(effects, damageType) {
    if (!Array.isArray(effects) || !damageType) return false;
    const dt = normalizeDamageType(damageType);
    const isPhys = ['bludgeoning', 'piercing', 'slashing'].includes(dt);
    return effects.some(e => {
      if (!e) return false;
      const eff = e.effects || {};
      if (eff.vuln_all || eff.vulnerability_all) return true;
      if (isPhys && (eff.vuln_physical || eff.vulnerability_physical)) return true;
      if (eff[`vuln_${dt}`] || eff[`vulnerability_${dt}`]) return true;
      if (typeof eff.vulnerability === 'string' && normalizeDamageType(eff.vulnerability) === dt) return true;
      if (Array.isArray(eff.vulnerability) && eff.vulnerability.some(r => normalizeDamageType(r) === dt)) return true;
      if (typeof eff.vulnerability === 'object' && eff.vulnerability && eff.vulnerability[dt]) return true;
      return false;
    });
  }

  function getTargetEffects(target) {
    if (!target) return [];
    let entity = null;
    let baseEffects = [];
    if (target.type === 'marker') {
      entity = (window.__webdnd_markers && window.__webdnd_markers[target.id]) || target.data || null;
      baseEffects = entity?.activeEffects || [];
    } else {
      const p = (typeof allPlayers !== 'undefined' && allPlayers[target.id]) || null;
      entity = p?.character || target.data || null;
      baseEffects = (p && (p.activeEffects || p.character?.activeEffects)) || target.data?.activeEffects || [];
    }
    const merged = Array.isArray(baseEffects) ? [...baseEffects] : [];
    if (entity) {
      const res = Array.isArray(entity.resistances) ? entity.resistances : [];
      const vuln = Array.isArray(entity.vulnerabilities) ? entity.vulnerabilities : [];
      const imm = Array.isArray(entity.immunities) ? entity.immunities : [];
      if (res.length > 0 || vuln.length > 0 || imm.length > 0) {
        merged.push({
          id: '__bg3_innate_defenses__',
          name: 'Doğuştan Dirençler',
          effects: {
            resistance: [...res],
            vulnerability: [...vuln],
            immunity: [...imm]
          }
        });
      }
    }
    return merged;
  }

  function updateTargetResistanceBadges() {
    const physBadgeEl = document.getElementById('atk-phys-target-status');
    if (!physBadgeEl) return;

    if (selectedTargets.length === 0) {
      physBadgeEl.innerHTML = '';
      return;
    }

    if (selectedTargets.length > 1) {
      physBadgeEl.innerHTML = `<span class="atk-target-res-chip is-multi">👥 ${selectedTargets.length} Hedef</span>`;
      return;
    }

    const target = selectedTargets[0];
    const effects = getTargetEffects(target);
    const physType = document.getElementById('atk-phys-damage-type')?.value || 'slashing';
    const typeLabel = getDamageTypeTurkish(physType);

    // Fiziksel Hasar Bağışıklık / Direnç / Zayıflık Kontrolü
    const hasPhysImm = hasDamageImmunity(effects, physType);
    const hasPhysRes = hasDamageResistance(effects, physType);
    const hasPhysVuln = hasDamageVulnerability(effects, physType);

    if (hasPhysImm) {
      physBadgeEl.innerHTML = `<span class="atk-target-res-chip is-resist" title="${typeLabel} Bağışıklığı: Hasar almaz (0x)">🚫 ${typeLabel} Bağışıklığı (0x)</span>`;
    } else if (hasPhysRes && !hasPhysVuln) {
      physBadgeEl.innerHTML = `<span class="atk-target-res-chip is-resist" title="${typeLabel} Direnci: Alınan hasar yarıya (0.5x) düşer">🛡️ ${typeLabel} Direnci (0.5x)</span>`;
    } else if (hasPhysVuln && !hasPhysRes) {
      physBadgeEl.innerHTML = `<span class="atk-target-res-chip is-vuln" title="${typeLabel} Zayıflığı: Alınan hasar iki katına (2x) çıkar">💥 ${typeLabel} Zayıflığı (2x)</span>`;
    } else if (hasPhysRes && hasPhysVuln) {
      physBadgeEl.innerHTML = `<span class="atk-target-res-chip is-neutral" title="Direnç ve Zayıflık birbirini nötrler">⚖️ Nötr (1x)</span>`;
    } else {
      physBadgeEl.innerHTML = `<span class="atk-target-res-chip is-normal" title="Normal hasar">Normal (1x)</span>`;
    }
  }

  // ============================================================
  // YARDIMCILAR
  // ============================================================

  function fillSpellSlots(slots) {
    const isNpc = selectedAttacker && selectedAttacker.type === 'marker';
    if (!slots) slots = {};
    for (let i = 1; i <= 9; i++) {
      const cnt = isNpc ? '∞' : getSlotCountFromObj(slots, i);
      if (slotDisplays[i]) slotDisplays[i].textContent = cnt;
      const slotCard = document.querySelector(`.atk-slot[data-slot-level="${i}"]`);
      if (slotCard) {
        if (!isNpc && cnt <= 0) slotCard.classList.add('is-out-of-slots');
        else slotCard.classList.remove('is-out-of-slots');
      }
    }
  }

  /**
   * SALDIRAN'ın seçilen modifier'a karşılık gelen stat + bonusunu + BG3 seviyesini döndürür
   */
  function getAttackerStats(statOverride = null) {
    if (!selectedAttacker || !selectedAttacker.data) return { stat: 10, bonus: 0, level: 1, useBg3Math: true };
    const d = selectedAttacker.data;
    const mod = (statOverride || modifierSelect?.value || 'STR').toUpperCase();
    const stats = d.stats || {};
    const keyMap = {
      'STR': { stat: 'str', bonus: 'str_bonus' },
      'DEX': { stat: 'dex', bonus: 'dex_bonus' },
      'INT': { stat: 'int', bonus: 'int_bonus' },
      'CON': { stat: 'con', bonus: 'con_bonus' },
      'WIS': { stat: 'wis', bonus: 'wis_bonus' },
      'CHR': { stat: 'cha', altStat: 'chr', bonus: 'cha_bonus', altBonus: 'chr_bonus' },
      'CHA': { stat: 'cha', altStat: 'chr', bonus: 'cha_bonus', altBonus: 'chr_bonus' }
    };
    const keys = keyMap[mod] || keyMap['STR'];
    const statVal = stats[keys.stat] ?? (keys.altStat ? stats[keys.altStat] : undefined) ?? d[keys.stat] ?? 10;
    const bonusVal = stats[keys.bonus] ?? (keys.altBonus ? stats[keys.altBonus] : undefined) ?? 0;
    return {
      stat: statVal,
      bonus: bonusVal,
      level: Math.max(1, parseInt(d.level, 10) || 1),
      useBg3Math: true,
      spellcastingAbility: d.spellcasting_ability ?? d.spellcastingAbility ?? null
    };
  }

  function addCombatLog(html, type = 'info') {
    if (!combatLog) return;
    const entry = document.createElement('div');
    entry.className = `atk-log-entry atk-log-${type}`;
    entry.innerHTML = html;
    combatLog.appendChild(entry);
    combatLog.scrollTop = combatLog.scrollHeight;
  }

  // ============================================================
  // SALDIRI İŞLEMLERİ (TEKİL SALDIR BUTONU)
  // ============================================================

  let pendingSpellSlotToConsume = null;

  /**
   * "Hasarı Uygula" butonuna basıldığında bekleyen büyü slotunu düşürür ve veritabanını günceller.
   */
  async function consumePendingSpellSlot() {
    if (!pendingSpellSlotToConsume) return;
    const { attacker, spellLevel } = pendingSpellSlotToConsume;
    pendingSpellSlotToConsume = null;

    // NPC / Marker tokenler büyü slotu harcamaz
    if (!attacker || attacker.type === 'marker') {
      return;
    }

    const slotKey = `lvl${spellLevel}`;
    const existingSlots = { ...(attacker.data?.spell_slots || {}) };
    const isSameAttackerInUI = Boolean(
      selectedAttacker &&
      selectedAttacker.type === attacker.type &&
      String(selectedAttacker.id) === String(attacker.id)
    );
    const currentFromObj = getSlotCountFromObj(existingSlots, spellLevel);
    const hasSlotInObj = existingSlots[String(spellLevel)] != null || existingSlots[slotKey] != null;
    const currentSlots = hasSlotInObj
      ? currentFromObj
      : (isSameAttackerInUI ? parseInt(slotDisplays[spellLevel]?.textContent || '0', 10) : 0);
    const newSlotCount = Math.max(0, (isNaN(currentSlots) ? 0 : currentSlots) - 1);

    const updatedSlots = { ...existingSlots };
    for (let i = 1; i <= 9; i++) {
      const k = `lvl${i}`;
      const mk = `max_lvl${i}`;
      const curVal = (updatedSlots[String(i)] != null || updatedSlots[k] != null)
        ? getSlotCountFromObj(updatedSlots, i)
        : (isSameAttackerInUI ? (parseInt(slotDisplays[i]?.textContent || '0', 10) || 0) : 0);
      const prevMax = getSlotMaxFromObj(existingSlots, i);
      const safeMax = Math.max(curVal, prevMax);
      updatedSlots[k] = curVal;
      updatedSlots[mk] = safeMax;
      updatedSlots[String(i)] = { max: safeMax, current: curVal };
    }
    updatedSlots[slotKey] = newSlotCount;
    updatedSlots[String(spellLevel)] = {
      max: Math.max(newSlotCount, updatedSlots[`max_lvl${spellLevel}`] || newSlotCount),
      current: newSlotCount
    };

    if (attacker.data) {
      attacker.data.spell_slots = updatedSlots;
    }
    if (typeof allPlayers !== 'undefined') {
      const liveP = Object.values(allPlayers).find(pl => pl.character && String(pl.character.id) === String(attacker.id));
      if (liveP?.character) {
        liveP.character.spell_slots = updatedSlots;
      }
    }
    if (typeof myCharacter !== 'undefined' && myCharacter && String(myCharacter.id) === String(attacker.id)) {
      myCharacter.spell_slots = updatedSlots;
    }
    if (window.__webdnd_currentActiveCombatant && String(window.__webdnd_currentActiveCombatant.characterId || window.__webdnd_currentActiveCombatant.id) === String(attacker.id)) {
      window.__webdnd_currentActiveCombatant.spell_slots = updatedSlots;
    }

    if (isSameAttackerInUI && slotDisplays[spellLevel]) {
      slotDisplays[spellLevel].textContent = newSlotCount;
      const slotCard = document.querySelector(`.atk-slot[data-slot-level="${spellLevel}"]`);
      if (slotCard) {
        slotCard.classList.toggle('is-out-of-slots', newSlotCount <= 0);
      }
    }

    addCombatLog(
      `<span class="atk-log-slot" style="color:#38bdf8; font-weight:600;">✨ [BÜYÜ SLOTU]: ${escapeHtml(attacker.name || 'Saldıran')} — Seviye ${spellLevel} büyü slotu harcandı (Kalan: ${newSlotCount}).</span>`,
      'slot'
    );

    if (attacker.type === 'character' && attacker.id) {
      try {
        await fetch(`/api/characters/${attacker.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ spell_slots: updatedSlots })
        });
      } catch (e) {
        console.error('Slot güncelleme hatası:', e);
      }
    }

    if (isSameAttackerInUI) {
      selectActiveSpellLevel(spellLevel);
    }
  }

  function getTargetCoordinates(target) {
    if (pendingTargetPoint && pendingTargetPoint.x != null && pendingTargetPoint.y != null) {
      return { x: Math.round(pendingTargetPoint.x - 25), y: Math.round(pendingTargetPoint.y - 25) };
    }
    if (pendingDashDest && pendingDashDest.destX != null && pendingDashDest.destY != null) {
      return { x: Math.round(pendingDashDest.destX - 25), y: Math.round(pendingDashDest.destY - 25) };
    }
    if (target) {
      if (target.x != null && target.y != null) {
        return { x: Math.round(target.x), y: Math.round(target.y) };
      }
      const tgtEl = target.tokenEl || findTokenElement(target.type, target.id);
      if (tgtEl) {
        const lx = parseFloat(tgtEl.style.left) || tgtEl.offsetLeft || 0;
        const ty = parseFloat(tgtEl.style.top) || tgtEl.offsetTop || 0;
        return { x: Math.round(lx), y: Math.round(ty) };
      }
      if (target.type === 'marker' && window.__webdnd_markers?.[target.id]) {
        const m = window.__webdnd_markers[target.id];
        return { x: Math.round(m.x || 300), y: Math.round(m.y || 300) };
      }
      if (target.type === 'character' && typeof allPlayers !== 'undefined') {
        const p = Object.values(allPlayers).find(pl => pl.character && String(pl.character.id) === String(target.id));
        if (p) return { x: Math.round(p.x || 300), y: Math.round(p.y || 300) };
      }
    }
    return { x: 300, y: 300 };
  }

  function startMapLocationSelection(autoExecute = false) {
    if (!activeEquippedPreset || !window.__webdnd_combat_effects) return false;
    const btnTargetLoc = document.getElementById('atk-btn-target-location');
    const isSummonPreset = activeEquippedPreset.actionNature === 'summon' || Boolean(activeEquippedPreset.spawnTokenConfig);
    const isTeleportPreset = activeEquippedPreset.actionNature === 'teleport';
    const isDashOnly = activeEquippedPreset.deliveryType === 'dash' && !isTeleportPreset && !isSummonPreset;

    if (isDashOnly) {
      if (!selectedAttacker) {
        alert('Önce saldıran bir karakter/yaratık seçmelisiniz!');
        return false;
      }
      const attackerTokenEl = findTokenElement(selectedAttacker.type, selectedAttacker.id);
      const attackerPos = attackerTokenEl ? {
        x: (parseFloat(attackerTokenEl.style.left) || attackerTokenEl.offsetLeft || 0) + (attackerTokenEl.offsetWidth || 50) / 2,
        y: (parseFloat(attackerTokenEl.style.top) || attackerTokenEl.offsetTop || 0) + (attackerTokenEl.offsetHeight || 50) / 2
      } : { x: 100, y: 100 };

      window.__webdnd_combat_effects.startDashTargeting({
        attackerPos,
        dashWidth: activeEquippedPreset.dashWidth || 50,
        onConfirmed: (result) => {
          pendingDashDest = result;
          selectedTargets = [];
          if (result.targets && result.targets.length > 0) {
            result.targets.forEach(tgt => {
              addTargetToList({ type: tgt.type, id: tgt.id, name: tgt.name, data: tgt }, tgt.tokenEl);
            });
          } else {
            addTargetToList({
              type: 'ground',
              id: 'ground_point',
              name: `Harita Konumu (${Math.round(result.destX)}, ${Math.round(result.destY)})`,
              x: Math.round(result.destX - 25),
              y: Math.round(result.destY - 25),
              data: { name: `Harita Konumu (${Math.round(result.destX)}, ${Math.round(result.destY)})`, ac: 10, hp: 100, maxHp: 100 }
            }, null);
          }
          renderSelectedTargets();
          if (btnTargetLoc) btnTargetLoc.textContent = `✅ Atılma Hedefi Kilitlendi (${result.targets.length} Hedef)`;
          addCombatLog(`<span class="atk-log-aoe" style="color:#38bdf8;">⚡ Atılma hedefi kilitlendi: (${Math.round(result.destX)}, ${Math.round(result.destY)}) • ${result.targets.length} hedef hatta yakalandı.</span>`, 'aoe');
          if (autoExecute) performAttack();
        },
        onCancel: () => {
          if (btnTargetLoc) btnTargetLoc.textContent = t('btn_select_dash_target', {}, '⚡ Haritada Atılma Hücresini Seç');
        }
      });
      return true;
    }

    const effectiveRadius = (isSummonPreset || isTeleportPreset) ? 1 : (activeEquippedPreset.aoeRadius || activeEquippedPreset.spawnTerrainConfig?.radiusCells || 2);
    window.__webdnd_combat_effects.startRangedAoeTargeting({
      aoeRadius: effectiveRadius,
      onSelected: (result) => {
        pendingTargetPoint = result;
        selectedTargets = [];
        if (!isSummonPreset && !isTeleportPreset && result.targets && result.targets.length > 0) {
          result.targets.forEach(tgt => {
            addTargetToList({ type: tgt.type, id: tgt.id, name: tgt.name, data: tgt }, tgt.tokenEl);
          });
        } else {
          const labelPrefix = isSummonPreset ? 'Çağrı Konumu' : (isTeleportPreset ? 'Işınlanma Konumu' : 'Harita Konumu');
          addTargetToList({
            type: 'ground',
            id: 'ground_point',
            name: `${labelPrefix} (${Math.round(result.x)}, ${Math.round(result.y)})`,
            x: Math.round(result.x - 25),
            y: Math.round(result.y - 25),
            data: { name: `${labelPrefix} (${Math.round(result.x)}, ${Math.round(result.y)})`, ac: 10, hp: 100, maxHp: 100 }
          }, null);
        }
        renderSelectedTargets();
        if (btnTargetLoc) {
          btnTargetLoc.textContent = isSummonPreset
            ? `✅ Çağrı Konumu Seçildi (${Math.round(result.x)}, ${Math.round(result.y)})`
            : (isTeleportPreset
              ? `✅ Işınlanma Konumu Seçildi (${Math.round(result.x)}, ${Math.round(result.y)})`
              : `✅ Alan Seçildi (${result.targets.length} Hedef)`);
        }
        addCombatLog(`<span class="atk-log-aoe" style="color:#f59e0b;">🎯 Harita konumu kilitlendi: (${Math.round(result.x)}, ${Math.round(result.y)}) • ${result.targets.length} token alanda.</span>`, 'aoe');
        if (autoExecute) performAttack();
      },
      onCancel: () => {
        if (btnTargetLoc) {
          btnTargetLoc.textContent = isSummonPreset
            ? '🐉 Haritada Çağrı Konumu Seç'
            : (isTeleportPreset ? '🌀 Haritada Işınlanma Konumu Seç' : t('btn_select_aoe_target', {}, '🎯 Haritada Hedef Alanı Seç'));
        }
      }
    });
    return true;
  }

  async function performAttack(options = {}) {
    if (!selectedAttacker) { alert(t('alert_select_attacker', {}, 'Please select an ATTACKER!')); return; }

    const opts = (options && !(options instanceof Event)) ? options : {};
    const isAutoApply = Boolean(opts.autoApply);
    const activePreset = opts.effectivePreset || activeEquippedPreset;
    if (activePreset?.isOnCooldown) {
      alert(`⏳ "${activePreset.name}" bu kısa dinlenme periyodunda kullanıldı! Yenilemek için Kısa Dinlenme yapın.`);
      return;
    }
    const nature = activePreset?.actionNature || 'damage';
    const effectiveTargetType = opts.targetType || activePreset?.targetType || (activePreset?.isAoe ? 'aoe' : 'single');
    const aoeCenter = opts.aoeCenter || null;
    const isSummonOrTeleport = nature === 'summon' || nature === 'teleport' || Boolean(activePreset?.spawnTokenConfig);
    const isHazardOrAoe = nature === 'hazard' || Boolean(activePreset?.spawnTerrainConfig) || activePreset?.deliveryType === 'ranged_aoe';
    const isSelfOrEnv = ['buff', 'summon', 'hazard', 'teleport', 'utility'].includes(nature) ||
                        Boolean(activePreset?.spawnTokenConfig) ||
                        Boolean(activePreset?.spawnTerrainConfig) ||
                        (nature === 'heal' && activePreset?.healTarget === 'self');

    let isEmptyAoeCast = false;
    if (isSummonOrTeleport) {
      // Çağrı ve Işınlanma büyülerinde düşman hedef seçilmez, harita konumu aranır
      if (!pendingTargetPoint && !pendingDashDest && selectedTargets.length === 0) {
        startMapLocationSelection(true);
        return;
      }
    } else if (selectedTargets.length === 0) {
      if (isAutoApply && effectiveTargetType === 'aoe' && aoeCenter) {
        if (activeEquippedPreset?.spawnTerrainConfig || activeEquippedPreset?.spawnTokenConfig || isHazardOrAoe) {
          selectedTargets.push({
            type: 'ground',
            id: 'ground_point',
            name: `Harita Alanı (${Math.round(aoeCenter.x)}, ${Math.round(aoeCenter.y)})`,
            x: Math.round(aoeCenter.x - 25),
            y: Math.round(aoeCenter.y - 25),
            data: { name: activeEquippedPreset?.name || 'Alan', ac: 10, hp: 100, maxHp: 100 },
            count: 1
          });
        } else {
          isEmptyAoeCast = true;
        }
      } else {
        if (isHazardOrAoe && !pendingTargetPoint && !pendingDashDest) {
          if (startMapLocationSelection(true)) {
            return;
          }
        }
        if (isSelfOrEnv && selectedAttacker) {
          // Kendi üzerine uygulanan büyülerde hedef seçilmediyse saldıranı hedef olarak kullan
          addTargetToList({
            type: selectedAttacker.type,
            id: selectedAttacker.id,
            name: selectedAttacker.name,
            data: selectedAttacker.data
          }, findTokenElement(selectedAttacker.type, selectedAttacker.id));
        } else {
          alert(t('alert_select_target', {}, 'Lütfen en az bir HEDEF seçin!'));
          return;
        }
      }
    }

    const isNpcAttacker = selectedAttacker && selectedAttacker.type === 'marker';
    const consumesSlot = Boolean(activePreset?.consumesSpellSlot) && !activePreset?.isItemAbility && !isNpcAttacker;
    let chosenSpellLevel = opts.chosenSpellLevel != null
      ? Math.max(1, parseInt(opts.chosenSpellLevel, 10) || 1)
      : Math.max(1, activePreset?.baseSpellLevel || 1);

    if (opts.chosenSpellLevel == null) {
      // Aktif radyo butonundan seçilen seviyeyi al (NPC ve oyuncu için seviye ölçeklendirmesi)
      for (let i = 1; i <= 9; i++) {
        const radio = document.getElementById(`atk-active-spell-lvl${i}`);
        if (radio?.checked) { chosenSpellLevel = i; break; }
      }
    }

    const effectiveForRoll = opts.effectivePreset || ((activePreset?.consumesSpellSlot && !activePreset?.isItemAbility && window.__webdnd_targeting?.computeUpcastEffectivePreset)
      ? window.__webdnd_targeting.computeUpcastEffectivePreset(activePreset, chosenSpellLevel)
      : activePreset);

    if (opts.effectivePreset && activeEquippedPreset?.consumesSpellSlot && !activeEquippedPreset?.isItemAbility) {
      selectActiveSpellLevel(chosenSpellLevel, activeEquippedPreset);
    }

    if (consumesSlot) {
      const minLevel = Math.max(1, activePreset.baseSpellLevel || 1);
      if (chosenSpellLevel < minLevel) {
        alert(t('alert_spell_slot_req', { lvl: minLevel }, `This attack requires at least a Level ${minLevel} spell slot!`));
        return;
      }

      const attackerSlots = selectedAttacker?.data?.spell_slots || selectedAttacker?.spell_slots || {};
      const hasExplicitSlot = attackerSlots[String(chosenSpellLevel)] != null || attackerSlots[`lvl${chosenSpellLevel}`] != null;
      const currentSlots = hasExplicitSlot
        ? getSlotCountFromObj(attackerSlots, chosenSpellLevel)
        : (parseInt(slotDisplays[chosenSpellLevel]?.textContent ?? '0', 10) || 0);
      if (currentSlots <= 0) {
        alert(t('alert_no_spell_slots', { name: escapeHtml(selectedAttacker.name), lvl: chosenSpellLevel }, `${escapeHtml(selectedAttacker.name)} has no Level ${chosenSpellLevel} spell slots left! Please select another level or rest.`));
        return;
      }

      // Büyü slotunu hemen düşürme, "Hasarı Uygula" anına ertele
      pendingSpellSlotToConsume = {
        attacker: { type: selectedAttacker.type, id: selectedAttacker.id, name: selectedAttacker.name, data: selectedAttacker.data },
        spellLevel: chosenSpellLevel
      };
    } else {
      pendingSpellSlotToConsume = null;
    }

    const halfDamageOnMiss = Boolean(effectiveForRoll?.halfDamageOnMiss);
    const statusEffectsToApply = effectiveForRoll?.statusEffectsToApply || [];

    // Her hedef için ayrı saldırı
    lastAttackResults = [];
    pendingAoEExplosions = [];
    if (btnAttack) btnAttack.disabled = true;

    const reqPhysState = opts.effectivePreset?.dicePools ? (opts.effectivePreset.dicePools.phys || opts.effectivePreset.dicePools.physical || {}) : dicePools.phys.getState();
    const elem1State = opts.effectivePreset?.dicePools?.elem1 ? { ...opts.effectivePreset.dicePools.elem1 } : dicePools.elem1.getState();
    if (effectiveForRoll?.dicePools?.elem1?.damageType) {
      elem1State.damageType = effectiveForRoll.dicePools.elem1.damageType;
    }
    const elem2State = opts.effectivePreset?.dicePools?.elem2 ? { ...opts.effectivePreset.dicePools.elem2 } : dicePools.elem2.getState();
    if (effectiveForRoll?.dicePools?.elem2?.damageType) {
      elem2State.damageType = effectiveForRoll.dicePools.elem2.damageType;
    }

    const originalTargetsSnapshot = selectedTargets.map(tgt => ({
      type: tgt.type,
      id: tgt.id,
      name: tgt.name,
      count: Math.max(1, parseInt(tgt.count, 10) || 1)
    }));

    if (isEmptyAoeCast && aoeCenter) {
      addCombatLog(
        `<span class="atk-log-aoe" style="color:#f59e0b;">💥 [${escapeHtml(effectiveForRoll?.name || 'Alan Saldırısı')}]: (${Math.round(aoeCenter.x)}, ${Math.round(aoeCenter.y)}) konumuna atıldı (Alanda 0 hedef).</span>`,
        'aoe'
      );
    }

    for (const target of selectedTargets) {
      const targetAC = selectedTargets.length === 1 ? intVal(targetACInput) : getTargetAC(target);
      const targetHitCount = effectiveTargetType === 'multi'
        ? Math.max(1, parseInt(target.count, 10) || 1)
        : (effectiveTargetType === 'aoe'
          ? 1
          : ((consumesSlot && chosenSpellLevel && effectiveForRoll?.slotScaling?.[chosenSpellLevel]?.attackCount) || intVal(attackCountInput) || 1));

      const body = {
        attacker: { type: selectedAttacker.type, id: selectedAttacker.id },
        attackerStats: getAttackerStats(effectiveForRoll?.stat),
        target: { type: target.type, id: target.id },
        targetAC: targetAC,
        attackType: effectiveForRoll?.attackType || (consumesSlot ? 'spell' : 'physical'),
        actionNature: nature,
        healPool: effectiveForRoll?.healPool || (activeEquippedPreset?.consumesSpellSlot && chosenSpellLevel && activeEquippedPreset?.slotScaling?.[chosenSpellLevel]?.healPool) || activeEquippedPreset?.healPool || null,
        healTarget: effectiveForRoll?.healTarget || 'self',
        lifestealPercent: effectiveForRoll?.lifestealPercent || 0,
        advantage: advantageCheck?.checked || false,
        disadvantage: Boolean(disadvantageCheck?.checked || opts.autoDisadvantage || target.autoDisadvantage),
        attackCount: targetHitCount,
        extraDamage: intVal(extraDmgInput),
        damageMultiplier: effectiveForRoll?.damageMultiplier ?? 1,
        flatAttackBonus: Number(effectiveForRoll?.enchantBonus) || 0,
        onHitSave: effectiveForRoll?.onHitSave || null,
        weaponActionKey: effectiveForRoll?.weaponActionKey || null,
        itemAbilityKey: effectiveForRoll?.itemAbilityKey || null,
        dmOverride: typeof role !== 'undefined' && role === 'dm',
        halfDamageOnMiss: halfDamageOnMiss,
        autoHit: Boolean(effectiveForRoll?.autoHit),
        saveStat: effectiveForRoll?.saveStat || null,
        cleanseTags: effectiveForRoll?.cleanseTags || null,
        reviveDead: Boolean(effectiveForRoll?.reviveDead),
        reduceMaxHp: effectiveForRoll?.reduceMaxHp || 0,
        spawnTerrainConfig: effectiveForRoll?.spawnTerrainConfig || null,
        spawnTokenConfig: effectiveForRoll?.spawnTokenConfig || null,
        statusEffectsToApply: statusEffectsToApply,
        appliedConditions: effectiveForRoll?.appliedConditions || [],
        requiresConcentration: Boolean(effectiveForRoll?.requiresConcentration),
        presetId: effectiveForRoll?.id || null,
        skillEffects: effectiveForRoll?.skillEffects || null,
        spellName: effectiveForRoll?.turkishName || effectiveForRoll?.englishName || effectiveForRoll?.name || '',
        usedSpellLevel: consumesSlot ? chosenSpellLevel : null,
        baseSpellLevel: effectiveForRoll?.level || effectiveForRoll?.baseSpellLevel || null,
        physicalDamageType: effectiveForRoll?.physicalDamageType || document.getElementById('atk-phys-damage-type')?.value || 'slashing',
        physical: reqPhysState,
        element1: elem1State,
        element2: elem2State
      };

      await sendAttackForTarget(body, target, consumesSlot ? chosenSpellLevel : null);
    }

    // Çoklu sonuçlar varsa toplam hasar uygulama butonu
    showMultiApplyButton();

    if (btnAttack) btnAttack.disabled = false;

    const shouldAutoApply = isAutoApply || (lastAttackResults.length > 0 && (
      lastAttackResults.every(r => (r.totalDamage || 0) === 0 && (r.totalHeal || 0) === 0) ||
      Boolean(effectiveForRoll?.spawnTerrainConfig) ||
      Boolean(effectiveForRoll?.spawnTokenConfig) ||
      effectiveForRoll?.actionNature === 'teleport'
    ));
    if (shouldAutoApply) {
      await applyDamage({
        autoApply: isAutoApply,
        targetType: effectiveTargetType,
        aoeCenter,
        originalTargets: originalTargetsSnapshot,
        chosenSpellLevel: consumesSlot ? chosenSpellLevel : null
      });
    }
  }

  /**
   * Tek bir hedefe saldırı isteği gönderir ve sonucu loglar.
   */
  async function sendAttackForTarget(body, target, usedSpellLevel = null) {
    try {
      const res = await fetch('/api/combat/attack', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });

      const result = await res.json();
      if (!res.ok) throw new Error(result.error || 'Bilinmeyen hata');

      if (result.countered) {
        addCombatLog(
          `<span class="atk-log-miss" style="color:#c084fc; font-weight:700;">✨ <strong>KARŞI BÜYÜ (COUNTERSPELL)!</strong> ${escapeHtml(result.counteredBy || 'Rakip')}${result.counterRollDetails ? ` (${escapeHtml(result.counterRollDetails)})` : ''} büyünü iptal etti!</span>`,
          'miss'
        );
        return;
      }

      // Durum efektleri bildirim etiketleri
      const notes = [];
      if (result.shieldTriggered) {
        notes.push('🛡️ Kalkan (+5 AC Tepkisi)');
      }
      if (result.statusNotes?.attackerBlind) notes.push('👁️ Körlük (Dezavantaj)');
      if (result.statusNotes?.targetPrepared) notes.push('🎯 Hedef Hazır (Dezavantaj)');
      if (result.statusNotes?.targetParalyzed) notes.push('⚡ Hedef Felçli (Kesin Kritik 2x)');
      if (result.statusNotes?.halfDamageOnMiss) notes.push('🛡️ Iska: ½ Hasar');
      if (result.statusNotes?.targetResistant) notes.push(`🛡️ ${result.statusNotes.damageType} Direnci (0.5x)`);
      if (result.statusNotes?.targetVulnerable) notes.push(`💥 ${result.statusNotes.damageType} Zayıflığı (2x)`);
      const notesLabel = notes.length > 0 ? ` [${notes.join(', ')}]` : '';

      // Log başlığı: Saldıran → Hedef
      const isHeal = result.actionNature === 'heal';
      const isHybrid = result.actionNature === 'hybrid';
      const hasSaveOrRollGate = Boolean(body.saveStat || result.saveStat || (!result.autoHit && result.actionNature === 'debuff'));
      const isSupportOrEnv = ['buff', 'cleanse', 'summon', 'hazard', 'teleport', 'utility'].includes(result.actionNature) && result.totalDamage <= 0 && !hasSaveOrRollGate;
      const atkLabel = isHeal 
        ? (usedSpellLevel ? `✨ KUTSAL ŞİFA (Lvl ${usedSpellLevel})` : '💚 ŞİFA / CAN YENİLEME')
        : (isHybrid 
          ? (usedSpellLevel ? `🩸 HİBRİT BÜYÜ (Lvl ${usedSpellLevel})` : '🩸 HİBRİT (HASAR + ŞİFA)')
          : (isSupportOrEnv
            ? (usedSpellLevel ? `✨ BÜYÜ ETKİSİ (Lvl ${usedSpellLevel})` : '✨ AKSİYON / BÜYÜ')
            : (usedSpellLevel ? `✨ BÜYÜ (Lvl ${usedSpellLevel})` : '⚔️ SALDIRI')));

      const attackerName = escapeHtml(selectedAttacker?.name || '?');
      const targetName = escapeHtml(target.name || '?');
      addCombatLog(
        `<span class="atk-log-header">--- ${atkLabel}: ${attackerName} → ${targetName} (${isHeal ? 'Şifa' : (isSupportOrEnv ? 'Etki' : `${body.attackCount} Vuruş, AC:${body.targetAC}`)})${notesLabel} ---</span>`,
        (isHeal || isSupportOrEnv) ? 'apply' : 'header'
      );

      if (isHeal) {
        // Doğrudan Şifa logu
        const atk = result.attacks?.[0] || {};
        const critTag = atk.isCritical ? ' <span class="atk-crit">KRİTİK ŞİFA! (1.5x)</span>' : '';
        const breakdownHtml = atk.breakdown ? `<div class="atk-result-breakdown" style="margin-top:2px;">💚 ${escapeHtml(atk.breakdown)}</div>` : '';
        let statusAppliedTag = '';
        if (result.statusEffectsToApply && result.statusEffectsToApply.length > 0) {
          statusAppliedTag = ` <span class="atk-log-status" style="color:#34d399; font-weight:bold;">[✨ ${result.statusEffectsToApply.map(e => e.name).join(', ')} uygulandı]</span>`;
        }
        addCombatLog(
          `<span class="atk-log-hit" style="color:#34d399;">💚 Şifa: <strong>+${result.totalHeal}</strong> Can Yenilendi${critTag}${statusAppliedTag}</span>${breakdownHtml}`,
          'crit'
        );
        addCombatLog(`<span class="atk-log-total" style="color:#10b981; border-color:#10b981;">=== ${escapeHtml(target.name)}: TOPLAM ŞİFA: +${result.totalHeal} ===</span>`, 'total');
      } else if (isSupportOrEnv) {
        const effectSummary = [];
        if (result.statusEffectsToApply?.length) {
          effectSummary.push(`✨ Durum: ${result.statusEffectsToApply.map(e => `${e.icon || '✨'} ${e.name}`).join(', ')}`);
        }
        if (result.cleanseTags?.length) {
          effectSummary.push(`🧼 Arındırma (${result.cleanseTags.join(', ')})`);
        }
        if (result.reviveDead) {
          effectSummary.push(`👼 Diriltme (Revivify)`);
        }
        if (result.spawnTokenConfig) {
          effectSummary.push(`🐉 Çağrı: ${result.spawnTokenConfig.name || result.spawnTokenConfig.presetId || 'Yaratık'}`);
        }
        if (result.spawnTerrainConfig) {
          effectSummary.push(`🌋 Arazi: ${result.spawnTerrainConfig.name || 'Tehlikeli Alan'}`);
        }
        const summaryStr = effectSummary.length > 0 ? effectSummary.join(' | ') : (activeEquippedPreset?.description || 'Büyü etkisi hazır.');
        addCombatLog(
          `<span class="atk-log-hit" style="color:#38bdf8;">✨ <strong>${escapeHtml(activeEquippedPreset?.name || 'Büyü')}</strong>: ${escapeHtml(summaryStr)}</span>`,
          'hit'
        );
      } else {
        result.attacks.forEach(atk => {
          if (atk.hit) {
            const critTag = atk.isCritical ? ' <span class="atk-crit">KRİTİK!</span>' : '';
            const typeLabel = usedSpellLevel ? `Büyü (Lvl ${usedSpellLevel})` : 'Saldırı';
            const breakdownHtml = atk.breakdown ? `<div class="atk-result-breakdown" style="margin-top:2px;">🎲 ${escapeHtml(atk.breakdown)}</div>` : '';
            let statusAppliedTag = '';
            if (result.statusEffectsToApply && result.statusEffectsToApply.length > 0) {
              statusAppliedTag = ` <span class="atk-log-status" style="color:#f1c40f; font-weight:bold;">[✨ ${result.statusEffectsToApply.map(e => e.name).join(', ')} uygulandı]</span>`;
            }
            const healSnippet = (isHybrid && atk.heal > 0) ? ` <span style="color:#34d399; font-weight:700;">(+${atk.heal} Şifa)</span>` : '';
            addCombatLog(
              `<span class="atk-log-hit">${atk.index}. ${typeLabel}: <strong>${atk.damage}</strong> Hasar${healSnippet}${critTag}${statusAppliedTag}</span> <span class="atk-log-roll">(Zar: ${atk.hitRoll} | Toplam: ${atk.modifiedRoll})</span>${breakdownHtml}`,
              atk.isCritical ? 'crit' : 'hit'
            );
          } else if (atk.halfDamageMiss) {
            const breakdownHtml = atk.breakdown ? `<div class="atk-result-breakdown" style="margin-top:2px;">🎲 ${escapeHtml(atk.breakdown)}</div>` : '';
            addCombatLog(
              `<span class="atk-log-miss" style="color:#e67e22;">🛡️ ${atk.index}. ISKA (Yarım Hasar): <strong>${atk.damage}</strong> Hasar</span> <span class="atk-log-roll">(Zar: ${atk.hitRoll} | Toplam: ${atk.modifiedRoll})</span>${breakdownHtml}`,
              'miss'
            );
          } else {
            const failTag = atk.isCritFail ? ' <span class="atk-critfail">KRİTİK BAŞARISIZLIK!</span>' : '';
            addCombatLog(
              `<span class="atk-log-miss">${atk.index}. Saldırı: ISKA${failTag}</span> <span class="atk-log-roll">(Zar: ${atk.hitRoll} | Toplam: ${atk.modifiedRoll})</span>`,
              atk.isCritFail ? 'critfail' : 'miss'
            );
          }
        });

        const hybridSummary = (isHybrid && result.totalHeal > 0) ? ` | TOPLAM ŞİFA: +${result.totalHeal}` : '';
        addCombatLog(`<span class="atk-log-total">=== ${escapeHtml(target.name)}: TOPLAM HASAR: ${result.totalDamage}${hybridSummary} ===</span>`, 'total');
      }

      if (result.onHitSaveResult) {
        const sr = result.onHitSaveResult;
        addCombatLog(
          sr.passed
            ? `<span class="atk-log-status" style="color:#94a3b8;">🛡️ ${escapeHtml(target.name)} [${escapeHtml(sr.stat)} Save ${sr.total} ≥ DC ${sr.dc}]: ${escapeHtml(sr.effectName)} direnildi</span>`
            : `<span class="atk-log-status" style="color:#f59e0b; font-weight:700;">⚡ ${escapeHtml(target.name)} [${escapeHtml(sr.stat)} Save ${sr.total} &lt; DC ${sr.dc}]: ${escapeHtml(sr.effectName)} uygulandı!</span>`,
          'status'
        );
      }

      // Sonucu sakla (çoklu hasar ve ıska bildirimi uygulama için)
      const hasCritical = result.attacks ? result.attacks.some(a => a.isCritical) : false;
      const isSuccessfulHit = result.attacks ? result.attacks.some(a => a.hit) : false;
      const hasMisses = Array.isArray(result.attacks) && result.attacks.some(a => !a.hit && !a.halfDamageMiss);
      const attackOutcomes = Array.isArray(result.attacks)
        ? result.attacks.map(a => ({
            hit: Boolean(a.hit || a.halfDamageMiss),
            damage: Number(a.damage) || 0,
            isCritical: Boolean(a.isCritical),
            attackType: body.attackType || 'physical',
            damageType: body.physicalDamageType || 'slashing'
          }))
        : [];
      const reqConcFlag = Boolean(result.requiresConcentration ?? body.requiresConcentration ?? activeEquippedPreset?.requiresConcentration);
      const allowCondApply = Boolean(isSuccessfulHit || isHeal || isSupportOrEnv);
      const resolvedAppliedConds = allowCondApply
        ? (result.appliedConditions || body.appliedConditions || activeEquippedPreset?.appliedConditions || [])
        : [];
      const hasSpecialAction = Boolean(result.cleanseTags?.length) || Boolean(result.reviveDead) || Boolean(result.spawnTerrainConfig) || Boolean(result.spawnTokenConfig) || isSupportOrEnv || (reqConcFlag && allowCondApply);
      const isEffective = result.totalDamage > 0 || result.totalHeal > 0 || (allowCondApply && ((result.statusEffectsToApply && result.statusEffectsToApply.length > 0) || resolvedAppliedConds.length > 0)) || hasSpecialAction;

      if (isEffective || hasMisses) {
        const coords = getTargetCoordinates(target);
        const tgtX = coords.x;
        const tgtY = coords.y;
        const failedOnHitSave = result.onHitSaveResult && !result.onHitSaveResult.passed ? result.onHitSaveResult : null;

        lastAttackResults.push({
          totalDamage: result.totalDamage || 0,
          totalHeal: result.totalHeal || 0,
          healTarget: result.healTarget || (body.healTarget || 'self'),
          actionNature: result.actionNature || 'damage',
          targetId: target.id,
          targetType: target.type,
          targetName: target.name,
          targetX: tgtX,
          targetY: tgtY,
          attackerName: selectedAttacker?.name,
          statusEffectsToApply: allowCondApply ? (result.statusEffectsToApply || []) : [],
          appliedConditions: resolvedAppliedConds,
          requiresConcentration: reqConcFlag,
          saveDc: result.spellSaveDC || result.saveDc || null,
          saveAbility: result.saveAbility || body.saveStat || null,
          cleanseTags: isEffective ? (result.cleanseTags || body.cleanseTags || null) : null,
          reviveDead: isEffective && Boolean(result.reviveDead || body.reviveDead),
          reduceMaxHp: isEffective ? (result.reduceMaxHp || body.reduceMaxHp || 0) : 0,
          spawnTerrainConfig: isEffective ? (result.spawnTerrainConfig || body.spawnTerrainConfig || null) : null,
          spawnTokenConfig: isEffective ? (result.spawnTokenConfig || body.spawnTokenConfig || null) : null,
          isCritical: hasCritical,
          attackType: body.attackType || 'physical',
          physicalDamageType: body.physicalDamageType || 'slashing',
          attackCount: body.attackCount || 1,
          attackOutcomes,
          isMissOnly: !isEffective && hasMisses,
          onHitFloatingText: failedOnHitSave ? (failedOnHitSave.floatingText || failedOnHitSave.effectName || null) : null,
          weaponActionKey: result.weaponActionKey || body.weaponActionKey || null,
          itemAbilityKey: result.itemAbilityKey || body.itemAbilityKey || null,
          skillEffects: result.skillEffects || body.skillEffects || null,
          saveFailed: Boolean(result.saveFailed),
          pushCells: activeEquippedPreset?.pushCells || 0,
          pullCells: activeEquippedPreset?.pullCells || 0,
          distanceCells: result.distanceCells ?? null,
          actionName: activeEquippedPreset?.turkishName || activeEquippedPreset?.name || body.spellName || 'Saldırı',
          logDetails: result.structuredLogDetails || result.attacks?.[0]?.logDetails || null
        });

        // Alan Etkisi (AoE) kontrolü ve çevre hedeflere yayılım:
        // Eğer kullanıcı harita alan seçicisini (pendingTargetPoint) kullanmadan doğrudan tek bir token'ı hedef aldıysa çevredekileri de etkile!
        const usedAreaReticle = Boolean(pendingTargetPoint || pendingDashDest || selectedTargets.length > 1 || target.type === 'ground');
        if (isEffective && activeEquippedPreset && activeEquippedPreset.isAoe && !usedAreaReticle && !isHeal && (isSuccessfulHit || isSupportOrEnv || (body.halfDamageOnMiss && result.totalDamage > 0))) {
          triggerAoEForTarget(target, result.totalDamage, body);
        }
      }

    } catch (err) {
      console.error('Saldırı hatası:', err);
      addCombatLog(`<span class="atk-log-error">HATA (${escapeHtml(target.name)}): ${escapeHtml(err.message)}</span>`, 'error');
    }
  }

  /**
   * Alan hasarlı bir saldırı başarılı olduğunda çevre tokenları tespit eder,
   * patlama görseli ve sesini tetikler, hasar listesine ekler.
   */
  function triggerAoEForTarget(target, damage, body) {
    const hasAoEEffect = damage > 0 || (body.statusEffectsToApply && body.statusEffectsToApply.length > 0) || (body.cleanseTags && body.cleanseTags.length > 0);
    if (!activeEquippedPreset || !activeEquippedPreset.isAoe || !hasAoEEffect) return;

    const tokenEl = findTokenElement(target.type, target.id);
    if (!tokenEl) {
      addCombatLog(
        `<span class="atk-log-aoe" style="color:#f59e0b; font-size:11px;">⚠️ "${escapeHtml(target.name)}" tokenı haritada tespit edilemediği için alan hasarı uygulanamadı.</span>`,
        'error'
      );
      return;
    }

    const tLeft = parseFloat(tokenEl.style.left) || tokenEl.offsetLeft || 0;
    const tTop = parseFloat(tokenEl.style.top) || tokenEl.offsetTop || 0;
    const tSize = tokenEl.offsetWidth || 50;
    const cx = Math.round(tLeft + tSize / 2);
    const cy = Math.round(tTop + tSize / 2);

    const aoeRadiusMeters = Math.max(0.5, parseFloat(activeEquippedPreset.aoeRadius) || 1);
    const aoeRadiusPx = Math.round(aoeRadiusMeters * 50); // 1m = 50px

    // Çevredeki tokenları tespit et
    let nearbyTokens = [];
    if (typeof window.__webdnd_detectTokensInAoe === 'function') {
      nearbyTokens = window.__webdnd_detectTokensInAoe(cx, cy, aoeRadiusPx, false);
    } else {
      const allMapTokens = document.querySelectorAll('#map-content .token');
      allMapTokens.forEach(el => {
        const tid = el.dataset.id;
        if (!tid) return;
        const l = parseFloat(el.style.left) || el.offsetLeft || 0;
        const t = parseFloat(el.style.top) || el.offsetTop || 0;
        const sz = el.offsetWidth || 50;
        const ex = l + sz / 2;
        const ey = t + sz / 2;
        const dist = Math.hypot(ex - cx, ey - cy);
        const hasLoe = !window.__webdnd_fog?.hasLineOfEffect || window.__webdnd_fog.hasLineOfEffect(cx, cy, ex, ey);
        const isHiddenFog = el.classList.contains('token-fog-hidden');
        if (dist <= aoeRadiusPx + (sz / 2) * 0.7 && hasLoe && !isHiddenFog) {
          if (window.__webdnd_markers && window.__webdnd_markers[tid]) {
            const m = window.__webdnd_markers[tid];
            nearbyTokens.push({ type: 'marker', id: m.id, name: m.name || 'İşaret' });
          } else if (typeof allPlayers !== 'undefined' && allPlayers[tid]?.character) {
            const p = allPlayers[tid];
            nearbyTokens.push({ type: 'character', id: p.character.id, name: p.character.name || 'Oyuncu' });
          }
        }
      });
    }

    // Ana hedefi, saldıranı, duvar arkasındakileri ve zaten listelenmiş hedefleri filtrele
    const splashTargets = nearbyTokens.filter(t => {
      if (!t || !t.id) return false;
      // 1. Ana hedefin kendisi hariç
      if (String(t.id) === String(target.id) && t.type === target.type) return false;
      // 2. Saldıranın kendisi hariç (kendi kendini vurmasın)
      if (selectedAttacker && String(t.id) === String(selectedAttacker.id) && t.type === selectedAttacker.type) return false;
      // 3. Bu turda zaten hasar listesinde olanlar hariç
      if (lastAttackResults.some(r => String(r.targetId) === String(t.id) && r.targetType === t.type)) return false;
      // 4. Doğrudan hedef listesinde (selectedTargets) bulunanlar hariç (2 kez hasar almalarını engelle)
      if (selectedTargets.some(st => String(st.id) === String(t.id) && st.type === t.type)) return false;
      // 5. Duvar arkası kontrolü (Line of Effect)
      if (window.__webdnd_fog?.hasLineOfEffect) {
        const splashEl = findTokenElement(t.type, t.id);
        if (splashEl) {
          if (splashEl.classList.contains('token-fog-hidden')) return false;
          const sx = (parseFloat(splashEl.style.left) || splashEl.offsetLeft || 0) + (splashEl.offsetWidth || 50) / 2;
          const sy = (parseFloat(splashEl.style.top) || splashEl.offsetTop || 0) + (splashEl.offsetHeight || 50) / 2;
          if (!window.__webdnd_fog.hasLineOfEffect(cx, cy, sx, sy)) return false;
        }
      }
      return true;
    });

    // Çevre hedefleri hasar kuyruğuna ekle
    splashTargets.forEach(st => {
      lastAttackResults.push({
        totalDamage: damage,
        targetId: st.id,
        targetType: st.type,
        targetName: st.name,
        attackerName: selectedAttacker?.name,
        statusEffectsToApply: body.statusEffectsToApply || [],
        isCritical: false,
        attackType: body.attackType || 'spell',
        physicalDamageType: body.physicalDamageType || 'slashing',
        isAoESplash: true,
        splashCenterTargetName: target.name
      });
    });

    // Savaş günlüğüne alan hasarı dökümünü yazdır
    if (splashTargets.length > 0) {
      addCombatLog(
        `<span class="atk-log-aoe" style="color:#f87171; font-weight:bold;">💥 [ALAN HASARI (${aoeRadiusMeters}m)]: "${escapeHtml(activeEquippedPreset.name)}" patladı! ${escapeHtml(target.name)} çevresindeki ${splashTargets.length} hedef etkilendi:</span>`,
        'header'
      );
      splashTargets.forEach(st => {
        const effLabel = (body.statusEffectsToApply?.length) ? ` <span style="color:#f1c40f;">[✨ ${body.statusEffectsToApply.map(e => e.name).join(', ')}]</span>` : '';
        addCombatLog(
          `<span class="atk-log-hit" style="color:#fca5a5; padding-left:14px;">↳ 💥 <strong>${escapeHtml(st.name)}</strong>: ${damage} Hasar${effLabel}</span>`,
          'hit'
        );
      });
    } else {
      addCombatLog(
        `<span class="atk-log-aoe" style="color:#94a3b8; font-size:11px; padding-left:8px;">💥 [ALAN HASARI (${aoeRadiusMeters}m)]: ${escapeHtml(target.name)} çevresinde başka hedef bulunamadı.</span>`,
        'aoe'
      );
    }

    // Patlama ve görsel efektleri "Hasarı Uygula" anında oynatılmak üzere kaydet
    const allAffectedForVisual = [
      { type: target.type, id: target.id, damage: damage },
      ...splashTargets.map(st => ({ type: st.type, id: st.id, damage: damage }))
    ];

    pendingAoEExplosions.push({
      cx,
      cy,
      radiusPx: aoeRadiusPx,
      damage,
      affectedTargets: allAffectedForVisual
    });
  }

  /**
   * Çoklu hedef sonuçları için "Hasarı Uygula" butonunu gösterir.
   */
  function showMultiApplyButton() {
    if (lastAttackResults.length === 0 && !pendingSpellSlotToConsume) {
      if (btnApplyDamage) btnApplyDamage.classList.add('hidden');
      return;
    }

    if (btnApplyDamage) {
      btnApplyDamage.classList.remove('hidden');
      const splashCount = lastAttackResults.filter(r => r.isAoESplash).length;
      const slotNote = pendingSpellSlotToConsume ? ` (✨ Lvl ${pendingSpellSlotToConsume.spellLevel} Slot)` : '';
      if (lastAttackResults.length === 1) {
        const r = lastAttackResults[0];
        if (r.totalDamage > 0 && r.totalHeal > 0) {
          btnApplyDamage.textContent = `💀 ${r.totalDamage} Hasar | 💚 ${r.totalHeal} Şifa Uygula${slotNote}`;
        } else if (r.totalHeal > 0) {
          btnApplyDamage.textContent = `💚 +${r.totalHeal} Şifa Bas${slotNote} → ${escapeHtml(r.targetName)}`;
        } else if (r.totalDamage > 0) {
          btnApplyDamage.textContent = `💀 ${r.totalDamage} Hasar Uygula${slotNote} → ${escapeHtml(r.targetName)}`;
        } else {
          btnApplyDamage.textContent = `✨ Etkiyi / Büyüyü Uygula${slotNote} → ${escapeHtml(r.targetName)}`;
        }
      } else if (lastAttackResults.length > 1) {
        const totalAll = lastAttackResults.reduce((sum, r) => sum + r.totalDamage, 0);
        const totalHealAll = lastAttackResults.reduce((sum, r) => sum + (r.totalHeal || 0), 0);
        const splashNote = splashCount > 0 ? ` (${splashCount} alan)` : '';
        if (totalAll > 0 && totalHealAll > 0) {
          btnApplyDamage.textContent = `⚡ Tümünü Uygula (💀 ${totalAll} Hasar | 💚 ${totalHealAll} Şifa)${slotNote}`;
        } else if (totalHealAll > 0) {
          btnApplyDamage.textContent = `💚 Tüm Şifaları Uygula (${lastAttackResults.length} hedef, +${totalHealAll} can)${slotNote}`;
        } else {
          btnApplyDamage.textContent = `💀 Tüm Hasarları Uygula (${lastAttackResults.length} hedef${splashNote}, toplam ${totalAll})${slotNote}`;
        }
      } else if (pendingSpellSlotToConsume) {
        btnApplyDamage.textContent = `✨ Büyüyü Uygula / Slot Harca${slotNote}`;
      }
    }
  }

  /**
   * Son hesaplanan hasarları, büyü slotunu ve bağlı durum efektlerini tüm hedeflere uygular.
   */
  async function applyDamage(options = {}) {
    const opts = (options && !(options instanceof Event)) ? options : {};
    const aoeCenterOpt = opts.aoeCenter || null;
    const originalTargetsOpt = Array.isArray(opts.originalTargets) ? opts.originalTargets : [];
    const hasVisualOrMissAction = Boolean(aoeCenterOpt || originalTargetsOpt.length > 0 || opts.autoApply);

    if (lastAttackResults.length === 0 && !pendingSpellSlotToConsume && !hasVisualOrMissAction) {
      alert(t('alert_no_damage_or_spell', {}, 'No damage or spell to apply!'));
      return;
    }

    // Asenkron işlemler (slot harcama / projectile animasyonu) sırasında gelen socket olaylarının
    // lastAttackResults dizisini sıfırlamasını önlemek için anlık kopyasını (snapshot) al!
    const resultsSnapshot = [...lastAttackResults];
    const attackerSnapshot = selectedAttacker ? { ...selectedAttacker } : null;
    const presetSnapshot = activeEquippedPreset;
    const chosenAreaCoords = aoeCenterOpt
      ? { x: Math.round(aoeCenterOpt.x), y: Math.round(aoeCenterOpt.y) }
      : (pendingTargetPoint ? { x: Math.round(pendingTargetPoint.x), y: Math.round(pendingTargetPoint.y) } : (pendingDashDest ? { x: Math.round(pendingDashDest.destX), y: Math.round(pendingDashDest.destY) } : null));
    lastAttackResults = [];

    try {
      btnApplyDamage.disabled = true;
      btnApplyDamage.textContent = t('applying', {}, 'Applying...');

      if (btnApplyDamage) {
        btnApplyDamage.classList.add('btn-apply-damage-hit');
        setTimeout(() => btnApplyDamage.classList.remove('btn-apply-damage-hit'), 350);
      }

      // Bekleyen büyü slotunu sadece "Hasarı Uygula" anında düşür
      if (pendingSpellSlotToConsume) {
        await consumePendingSpellSlot();
      }

      // 1. Bekleyen AoE hedef koordinatını belirle (yerel erken patlama YAPILMAZ; sunucu tek combatImpactBatch ile yayınlar)
      let aoeDestPoint = null;
      if (pendingAoEExplosions.length > 0 && activeEquippedPreset?.deliveryType !== 'ranged_aoe' && !aoeCenterOpt) {
        const firstExp = pendingAoEExplosions[0];
        aoeDestPoint = { x: firstExp.cx, y: firstExp.cy, radius: firstExp.radiusPx };
      }
      pendingAoEExplosions = [];

      // 2. Saldıran Token ve Başlangıç Konumunu Belirle
      const attackerTokenEl = selectedAttacker ? findTokenElement(selectedAttacker.type, selectedAttacker.id) : null;
      const attackerPos = attackerTokenEl ? {
        x: (parseFloat(attackerTokenEl.style.left) || attackerTokenEl.offsetLeft || 0) + (attackerTokenEl.offsetWidth || 50) / 2,
        y: (parseFloat(attackerTokenEl.style.top) || attackerTokenEl.offsetTop || 0) + (attackerTokenEl.offsetHeight || 50) / 2
      } : { x: 100, y: 100 };

      // 3. Atılma Saldırısı (Dash Charge) Animasyonu
      if (activeEquippedPreset && activeEquippedPreset.deliveryType === 'dash' && pendingDashDest) {
        if (window.__webdnd_combat_effects) {
          await window.__webdnd_combat_effects.playDash(
            attackerTokenEl,
            attackerPos,
            { x: pendingDashDest.destX, y: pendingDashDest.destY },
            activeEquippedPreset.dashWidth || 50
          );
          if (selectedAttacker && attackerTokenEl) {
            const tWidth = attackerTokenEl.offsetWidth || 50;
            const tHeight = attackerTokenEl.offsetHeight || 50;
            const newLeft = pendingDashDest.destX - tWidth / 2;
            const newTop = pendingDashDest.destY - tHeight / 2;
            attackerTokenEl.style.left = `${newLeft}px`;
            attackerTokenEl.style.top = `${newTop}px`;
            let moveId = selectedAttacker.id;
            if (selectedAttacker.type === 'character' && typeof allPlayers !== 'undefined') {
              const p = Object.values(allPlayers).find(pl => pl.character && String(pl.character.id) === String(selectedAttacker.id));
              if (p) {
                moveId = p.id;
                p.x = newLeft;
                p.y = newTop;
              }
            }
            socket.emit('playerMovement', { id: moveId, x: newLeft, y: newTop });
          }
        }
        pendingDashDest = null;
        const btnTargetLoc = document.getElementById('atk-btn-target-location');
        if (btnTargetLoc) btnTargetLoc.textContent = t('btn_select_dash_target', {}, '⚡ Haritada Atılma Hücresini Seç');
      }

      // 4. Alan Hasarlı Saldırı (AoE) veya Projectile VFX Metadata Hazırla
      const isAoeDelivery = Boolean(
        aoeDestPoint ||
        (presetSnapshot && (presetSnapshot.deliveryType === 'ranged_aoe' || (presetSnapshot.targetType === 'aoe' && (aoeCenterOpt || pendingTargetPoint))))
      );
      if (!aoeDestPoint && isAoeDelivery) {
        aoeDestPoint = aoeCenterOpt
          ? { x: aoeCenterOpt.x, y: aoeCenterOpt.y, radius: aoeCenterOpt.radiusPx || (presetSnapshot.aoeRadius || 2) * 50 }
          : (pendingTargetPoint || (() => {
              if (resultsSnapshot.length > 0) {
                const firstTgtEl = findTokenElement(resultsSnapshot[0].targetType, resultsSnapshot[0].targetId);
                if (firstTgtEl) {
                  return {
                    x: (parseFloat(firstTgtEl.style.left) || firstTgtEl.offsetLeft || 0) + (firstTgtEl.offsetWidth || 50) / 2,
                    y: (parseFloat(firstTgtEl.style.top) || firstTgtEl.offsetTop || 0) + (firstTgtEl.offsetHeight || 50) / 2,
                    radius: (presetSnapshot.aoeRadius || 2) * 50
                  };
                }
                if (resultsSnapshot[0].targetX != null && resultsSnapshot[0].targetY != null) {
                  return {
                    x: resultsSnapshot[0].targetX + 25,
                    y: resultsSnapshot[0].targetY + 25,
                    radius: (presetSnapshot.aoeRadius || 2) * 50
                  };
                }
              }
              return null;
            })());
        pendingTargetPoint = null;
        const btnTargetLoc = document.getElementById('atk-btn-target-location');
        if (btnTargetLoc) btnTargetLoc.textContent = t('btn_select_aoe_target', {}, '🎯 Haritada Hedef Alanı Seç');
      }

      const senderSocketId = (typeof socket !== 'undefined' && socket.id) ? socket.id : null;

      // Hedefleri tekilleştir (Aynı hedefin birden fazla kez hasar almasını mutlak olarak engelle)
      const uniqueResults = [];
      const seenTargets = new Set();
      for (const r of resultsSnapshot) {
        const key = `${r.targetType}:${r.targetId}`;
        if (!seenTargets.has(key)) {
          seenTargets.add(key);
          uniqueResults.push(r);
        }
      }

      const pendingWaKey = presetSnapshot?.weaponActionKey || resultsSnapshot.find(r => r.weaponActionKey)?.weaponActionKey || null;
      const pendingItemAbKey = presetSnapshot?.itemAbilityKey || resultsSnapshot.find(r => r.itemAbilityKey)?.itemAbilityKey || null;
      const castBatchId = `batch_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

      const deliveryType = presetSnapshot?.deliveryType || (aoeDestPoint ? 'ranged_aoe' : (uniqueResults.length > 1 ? 'aoe' : 'melee'));
      let vfxPayload = null;
      if (aoeDestPoint) {
        vfxPayload = {
          kind: presetSnapshot?.deliveryType === 'ranged_aoe' ? 'ranged_aoe' : 'aoe',
          fromPos: attackerPos,
          aoeCenter: { x: aoeDestPoint.x, y: aoeDestPoint.y },
          aoeInfo: { x: aoeDestPoint.x, y: aoeDestPoint.y, radius: aoeDestPoint.radius || (presetSnapshot?.aoeRadius || 2) * 50 },
          style: presetSnapshot?.attackType === 'spell' ? 'fire' : 'fire'
        };
      } else if (deliveryType === 'projectile') {
        const projTargets = uniqueResults.length > 0
          ? uniqueResults.map(r => ({ targetType: r.targetType, targetId: r.targetId }))
          : originalTargetsOpt.map(ot => ({ targetType: ot.type, targetId: ot.id }));
        const targetPositions = projTargets.map(pt => {
          const el = findTokenElement(pt.targetType, pt.targetId);
          if (!el) return null;
          const sz = el.offsetWidth || 50;
          return {
            x: (parseFloat(el.style.left) || el.offsetLeft || 0) + sz / 2,
            y: (parseFloat(el.style.top) || el.offsetTop || 0) + sz / 2
          };
        }).filter(Boolean);
        vfxPayload = {
          kind: 'projectile',
          fromPos: attackerPos,
          targetPositions,
          style: presetSnapshot?.attackType === 'spell' ? 'arcane' : 'arrow'
        };
      }

      const batchTargetsPayload = uniqueResults.map((attackResult, idx) => {
        const impactId = `imp_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
        const isMissOnly = Boolean(attackResult.isMissOnly);
        return {
          targetType: attackResult.targetType,
          targetId: attackResult.targetId,
          damage: isMissOnly ? 0 : (attackResult.totalDamage || 0),
          heal: isMissOnly ? 0 : (attackResult.totalHeal || 0),
          healTarget: attackResult.healTarget || 'self',
          actionNature: attackResult.actionNature || presetSnapshot?.actionNature || 'damage',
          statusEffectsToApply: isMissOnly ? [] : attackResult.statusEffectsToApply,
          appliedConditions: isMissOnly ? [] : (attackResult.appliedConditions !== undefined ? attackResult.appliedConditions : (presetSnapshot?.appliedConditions || [])),
          requiresConcentration: isMissOnly ? false : Boolean(attackResult.requiresConcentration ?? presetSnapshot?.requiresConcentration),
          presetId: presetSnapshot?.id || null,
          skillEffects: attackResult.skillEffects || presetSnapshot?.skillEffects || null,
          saveFailed: Boolean(attackResult.saveFailed),
          pushCells: attackResult.pushCells ?? presetSnapshot?.pushCells ?? 0,
          pullCells: attackResult.pullCells ?? presetSnapshot?.pullCells ?? 0,
          spellName: presetSnapshot?.turkishName || presetSnapshot?.englishName || presetSnapshot?.name || '',
          saveDc: attackResult.saveDc || null,
          saveAbility: attackResult.saveAbility || presetSnapshot?.saveStat || null,
          cleanseTags: isMissOnly ? null : (attackResult.cleanseTags || null),
          reviveDead: isMissOnly ? false : Boolean(attackResult.reviveDead),
          reduceMaxHp: isMissOnly ? 0 : (attackResult.reduceMaxHp || 0),
          spawnTerrainConfig: idx === 0 ? (attackResult.spawnTerrainConfig || null) : null,
          spawnTokenConfig: idx === 0 ? (attackResult.spawnTokenConfig || null) : null,
          targetX: (attackResult.spawnTerrainConfig || attackResult.spawnTokenConfig || attackResult.actionNature === 'teleport') && chosenAreaCoords
            ? chosenAreaCoords.x
            : attackResult.targetX,
          targetY: (attackResult.spawnTerrainConfig || attackResult.spawnTokenConfig || attackResult.actionNature === 'teleport') && chosenAreaCoords
            ? chosenAreaCoords.y
            : attackResult.targetY,
          isCritical: Boolean(attackResult.isCritical),
          attackType: attackResult.attackType || presetSnapshot?.attackType || 'physical',
          damageType: attackResult.physicalDamageType || 'slashing',
          impactId,
          castBatchId,
          attackOutcomes: Array.isArray(attackResult.attackOutcomes)
            ? attackResult.attackOutcomes
            : (isMissOnly ? [{ hit: false, damage: 0, attackType: attackResult.attackType || 'physical' }] : null),
          onHitFloatingText: !isMissOnly ? (attackResult.onHitFloatingText || null) : null,
          distanceCells: attackResult.distanceCells ?? null,
          actionName: attackResult.actionName || presetSnapshot?.turkishName || presetSnapshot?.name || 'Saldırı',
          attackerName: attackResult.attackerName || attackerSnapshot?.name || 'Saldıran',
          targetName: attackResult.targetName || 'Hedef',
          logDetails: attackResult.logDetails || null
        };
      });

      if (batchTargetsPayload.length > 0 || pendingWaKey || pendingItemAbKey) {
        try {
          const res = await fetch('/api/combat/apply-batch', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              batchId: castBatchId,
              castBatchId,
              deliveryType,
              vfx: vfxPayload,
              attackerType: attackerSnapshot?.type || selectedAttacker?.type,
              attackerId: attackerSnapshot?.id || selectedAttacker?.id,
              senderSocketId,
              actionNature: presetSnapshot?.actionNature || 'damage',
              weaponActionKey: pendingWaKey,
              itemAbilityKey: pendingItemAbKey,
              targets: batchTargetsPayload
            })
          });
          const batchRes = await res.json();
          if (!res.ok) throw new Error(batchRes.error || 'Bilinmeyen hata');
          const resultsList = Array.isArray(batchRes.results) ? batchRes.results : [];

          uniqueResults.forEach((attackResult, idx) => {
            const result = resultsList[idx] || {};
            if (attackResult.totalDamage > 0 && !attackResult.isMissOnly) {
              addCombatLog(
                `<span class="atk-log-apply">💀 ${attackResult.totalDamage} hasar uygulandı → ${escapeHtml(attackResult.targetName)}. Yeni HP: ${result.newHp}${result.tempHpAbsorbed ? ` (🛡️ ${result.tempHpAbsorbed} Geçici HP emildi)` : ''}</span>`,
                'apply'
              );
            }
            if (result.deathWardTriggered) {
              addCombatLog(
                `<span class="atk-log-apply" style="color:#fde047; font-weight:700;">👼 ÖLÜM KORUMASI (Death Ward): ${escapeHtml(attackResult.targetName)} ölümcül hasardan kurtuldu ve 1 HP'de kaldı!</span>`,
                'apply'
              );
            }
            if ((result.healApplied || result.healed || 0) > 0) {
              const hAmt = result.healApplied || result.healed;
              addCombatLog(
                `<span class="atk-log-apply" style="color:#34d399;">💚 +${hAmt} can yenilendi → ${escapeHtml(attackResult.targetName)}.</span>`,
                'apply'
              );
            }
            if (result.spawnedTerrain) {
              addCombatLog(
                `<span class="atk-log-apply" style="color:#f59e0b;">🌋 Haritada Tehlikeli Arazi Oluşturuldu: <strong>${escapeHtml(result.spawnedTerrain.name)}</strong></span>`,
                'apply'
              );
            }
            if (result.spawnedTokens && result.spawnedTokens.length > 0) {
              addCombatLog(
                `<span class="atk-log-apply" style="color:#a855f7;">🐉 Haritaya Çağrılan Yaratık: <strong>${result.spawnedTokens.map(tk => escapeHtml(tk.name)).join(', ')}</strong></span>`,
                'apply'
              );
            }
            if (!attackResult.isMissOnly && attackResult.totalDamage === 0 && !(result.healApplied || result.healed) && attackResult.statusEffectsToApply?.length > 0) {
              addCombatLog(
                `<span class="atk-log-apply" style="color:#38bdf8;">✨ Durum Etkisi Uygulandı → ${escapeHtml(attackResult.targetName)}: ${attackResult.statusEffectsToApply.map(e => `${e.icon || '✨'} ${escapeHtml(e.name)}`).join(', ')}</span>`,
                'apply'
              );
            }
            if (attackResult.totalDamage > 0 && !attackResult.isMissOnly && activeEquippedPreset && window.__webdnd_combat_effects) {
              const tgtEl = findTokenElement(attackResult.targetType, attackResult.targetId);
              if (!result.serverHandledDisplacement && tgtEl && (activeEquippedPreset.pushCells > 0 || activeEquippedPreset.pullCells > 0)) {
                window.__webdnd_combat_effects.applyPushOrPull(
                  attackerPos,
                  tgtEl,
                  attackResult.targetId,
                  {
                    pushCells: activeEquippedPreset.pushCells,
                    pullCells: activeEquippedPreset.pullCells
                  }
                );
                if (activeEquippedPreset.pushCells > 0) {
                  addCombatLog(`<span class="atk-log-aoe" style="color:#60a5fa;">💨 ${escapeHtml(attackResult.targetName)} ${activeEquippedPreset.pushCells} hücre geriye savruldu!</span>`, 'apply');
                } else if (activeEquippedPreset.pullCells > 0) {
                  addCombatLog(`<span class="atk-log-aoe" style="color:#c084fc;">🧲 ${escapeHtml(attackResult.targetName)} ${activeEquippedPreset.pullCells} hücre saldırgana doğru çekildi!</span>`, 'apply');
                }
              }
            }
          });
        } catch (err) {
          addCombatLog(
            `<span class="atk-log-error">HATA (Toplu Uygulama): ${escapeHtml(err.message)}</span>`,
            'error'
          );
        }
      }

      // Combat Aksiyon Ekonomisi: Sadece aksiyon gerçekten uygulandığında kaynağı tüket (iptalde asla harcanmaz)
      if (typeof socket !== 'undefined' && socket && window.__webdnd_combatActive && attackerSnapshot) {
        const cs = typeof window.__webdnd_getCombatState === 'function' ? window.__webdnd_getCombatState() : null;
        const combatants = Array.isArray(cs?.combatants) ? cs.combatants : [];
        const matchedCombatant = combatants.find(c => {
          if (attackerSnapshot.type === 'marker') {
            return c.isMarker && String(c.id) === String(attackerSnapshot.id);
          }
          return !c.isMarker && (
            String(c.characterId) === String(attackerSnapshot.id) ||
            String(c.id) === String(attackerSnapshot.id)
          );
        });
        if (matchedCombatant) {
          socket.emit('consumeCombatResource', {
            combatantId: matchedCombatant.id,
            actionCost: presetSnapshot?.actionCost || 'action',
            actionName: presetSnapshot?.name || 'Saldırı',
            isWeaponAutoAction: Boolean(presetSnapshot?.isWeaponAutoAction),
            isWeaponAbility: Boolean(presetSnapshot?.isWeaponAbility),
            isOffHandAttack: Boolean(presetSnapshot?.isOffHandAttack),
            attackType: presetSnapshot?.attackType || 'physical',
            actionNature: presetSnapshot?.actionNature || 'damage',
            consumesSpellSlot: Boolean(presetSnapshot?.consumesSpellSlot) && !presetSnapshot?.isItemAbility,
            forceOverride: true
          });
        }
      }

      // Odadaki diğer istemcilere uygulanan aksiyonu (hedef ID'leri, tekrar sayıları ve AoE merkezi) ilet
      if (typeof socket !== 'undefined' && socket) {
        const broadcastTargets = uniqueResults.length > 0
          ? uniqueResults.map(r => {
              const matchedOrig = originalTargetsOpt.find(ot => ot.type === r.targetType && String(ot.id) === String(r.targetId));
              return {
                type: r.targetType,
                id: r.targetId,
                name: r.targetName,
                count: matchedOrig?.count || r.attackCount || 1,
                totalDamage: r.totalDamage || 0,
                totalHeal: r.totalHeal || 0
              };
            })
          : originalTargetsOpt.map(ot => ({
              type: ot.type,
              id: ot.id,
              name: ot.name,
              count: ot.count || 1,
              totalDamage: 0,
              totalHeal: 0
            }));

        socket.emit('combatActionExecuted', {
          actionId: 'act_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
          attacker: attackerSnapshot ? {
            type: attackerSnapshot.type,
            id: attackerSnapshot.id,
            name: attackerSnapshot.name
          } : null,
          preset: presetSnapshot ? {
            id: presetSnapshot.id,
            name: presetSnapshot.name,
            targetType: opts.targetType || presetSnapshot.targetType || 'single',
            attackType: presetSnapshot.attackType || 'physical',
            actionNature: presetSnapshot.actionNature || 'damage',
            aoeShape: presetSnapshot.aoeShape || 'circle',
            aoeRadius: presetSnapshot.aoeRadius || 2
          } : null,
          targetType: opts.targetType || presetSnapshot?.targetType || (aoeCenterOpt ? 'aoe' : 'single'),
          targets: broadcastTargets,
          aoeCenter: aoeCenterOpt || (chosenAreaCoords ? {
            x: chosenAreaCoords.x,
            y: chosenAreaCoords.y,
            radiusPx: (presetSnapshot?.aoeRadius || 2) * 50,
            aoeShape: presetSnapshot?.aoeShape || 'circle',
            aoeRadius: presetSnapshot?.aoeRadius || 2
          } : null),
          chosenSpellLevel: opts.chosenSpellLevel ?? null
        });
      }

      lastAttackResults = [];
      pendingAoEExplosions = [];
      pendingSpellSlotToConsume = null;
      btnApplyDamage.classList.add('hidden');

      // Seçicileri yenile
      await loadSelectors();
      if (selectedAttacker) { attackerSelect.value = `${selectedAttacker.type}:${selectedAttacker.id}`; onAttackerChange(); }
      // Hedef listesini güncelle
      renderSelectedTargets();
    } catch (err) {
      console.error('Hasar uygulama hatası:', err);
      addCombatLog(`<span class="atk-log-error">HATA: ${escapeHtml(err.message)}</span>`, 'error');
    } finally {
      btnApplyDamage.disabled = false;
    }
  }


  function playHealChimeSound() {
    if (window.__webdnd_sfx && typeof window.__webdnd_sfx.play === 'function') {
      window.__webdnd_sfx.play('heal_potion');
    }
  }

  // ============================================================
  // PRESET MODALI KOPRUSU (attack-presets-modal.js)
  // ============================================================
  window.__webdnd_attackPresetsBridge = {
    getPresets: () => attackPresetsCache,
    upsertPreset: (preset) => {
      const idx = attackPresetsCache.findIndex(p => p.id === preset.id);
      if (idx >= 0) attackPresetsCache[idx] = preset;
      else attackPresetsCache.push(preset);
    },
    getActivePreset: () => activeEquippedPreset,
    equipPreset,
    populatePresetSelect,
    hasAnyDice,
    getDamageTypeTurkish,
    escapeHtml
  };

  // === EVENT LISTENERS ===
  attackerSelect?.addEventListener('change', onAttackerChange);
  targetSelect?.addEventListener('change', onTargetChange);

  // Preset seçimi değiştiğinde
  presetSelect?.addEventListener('change', () => {
    const val = presetSelect.value;
    if (val) {
      equipPreset(val, true);
    } else {
      unequipPreset(true);
    }
  });

  // Preset modal açma
  btnOpenPresets?.addEventListener('click', () => window.__webdnd_attackPresetsModal?.open());

  // Haritada Hedef Alanı / Atılma / Çağrı / Işınlanma Konumu Seç Butonu Dinleyicisi
  const btnTargetLoc = document.getElementById('atk-btn-target-location');
  if (btnTargetLoc) {
    btnTargetLoc.addEventListener('click', () => {
      if (activeEquippedPreset && activeEquippedPreset.deliveryType !== 'dash' && window.__webdnd_targeting) {
        window.__webdnd_targeting.startForEquippedPreset(activeEquippedPreset, selectedAttacker);
      } else {
        startMapLocationSelection(false);
      }
    });
  }


  // Saldırı Panelindeki Büyü Slotu Kartlarına Tıklama ve Hızlı +/- Düzenleme
  document.querySelectorAll('.atk-slot[data-slot-level]').forEach(slotCard => {
    const lvl = parseInt(slotCard.getAttribute('data-slot-level'));
    if (!lvl) return;
    slotCard.style.cursor = 'pointer';
    slotCard.style.display = 'flex';
    slotCard.style.alignItems = 'center';
    slotCard.style.justifyContent = 'space-between';
    slotCard.style.gap = '2px';

    if (!slotCard.querySelector('.atk-slot-quick-btns')) {
      const btnWrap = document.createElement('span');
      btnWrap.className = 'atk-slot-quick-btns';
      btnWrap.style.cssText = 'display:inline-flex;gap:2px;margin-left:auto;';
      btnWrap.innerHTML = `
        <button type="button" class="atk-slot-step-minus" title="Seviye ${lvl} Slot Azalt" style="background:rgba(239,68,68,0.25);border:1px solid rgba(239,68,68,0.5);color:#fca5a5;border-radius:3px;padding:0 4px;font-size:10px;line-height:1.2;cursor:pointer;">-</button>
        <button type="button" class="atk-slot-step-plus" title="Seviye ${lvl} Slot Artır" style="background:rgba(34,197,94,0.25);border:1px solid rgba(34,197,94,0.5);color:#86efac;border-radius:3px;padding:0 4px;font-size:10px;line-height:1.2;cursor:pointer;">+</button>
      `;
      slotCard.appendChild(btnWrap);

      const adjustSlot = async (delta, ev) => {
        ev.stopPropagation();
        if (!selectedAttacker) return;
        const curr = parseInt(slotDisplays[lvl]?.textContent || '0');
        const nextVal = Math.max(0, Math.min(20, curr + delta));
        if (slotDisplays[lvl]) slotDisplays[lvl].textContent = nextVal;
        if (nextVal <= 0) slotCard.classList.add('is-out-of-slots');
        else slotCard.classList.remove('is-out-of-slots');

        const prevSlots = selectedAttacker.data?.spell_slots || {};
        const updatedSlots = {};
        for (let i = 1; i <= 9; i++) {
          const curVal = parseInt(slotDisplays[i]?.textContent || '0', 10) || 0;
          const prevMax = getSlotMaxFromObj(prevSlots, i);
          const safeMax = Math.max(curVal, prevMax);
          updatedSlots[`lvl${i}`] = curVal;
          updatedSlots[`max_lvl${i}`] = safeMax;
          updatedSlots[String(i)] = { max: safeMax, current: curVal };
        }
        if (selectedAttacker.data) {
          selectedAttacker.data.spell_slots = updatedSlots;
        }
        if (selectedAttacker.type === 'character' && selectedAttacker.id) {
          const cached = allCharactersCache.find(c => String(c.id) === String(selectedAttacker.id));
          if (cached) cached.spell_slots = updatedSlots;
          try {
            await fetch(`/api/characters/${selectedAttacker.id}`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ spell_slots: updatedSlots })
            });
          } catch (err) {
            console.error('Slot hızlı güncelleme hatası:', err);
          }
        } else if (selectedAttacker.type === 'marker' && selectedAttacker.id && typeof socket !== 'undefined') {
          socket.emit('editMarker', { id: selectedAttacker.id, spell_slots: updatedSlots });
        }
        selectActiveSpellLevel(lvl);
      };

      btnWrap.querySelector('.atk-slot-step-minus')?.addEventListener('click', (e) => adjustSlot(-1, e));
      btnWrap.querySelector('.atk-slot-step-plus')?.addEventListener('click', (e) => adjustSlot(1, e));
    }

    slotCard.addEventListener('click', () => {
      selectActiveSpellLevel(lvl);
    });
  });

  // Saldırı Panelindeki Büyü Slotu Radyo Butonları
  document.querySelectorAll('input[name="atk-active-spell-level"]').forEach(radio => {
    radio.addEventListener('change', (e) => {
      if (e.target.checked) {
        selectActiveSpellLevel(e.target.value);
      }
    });
  });


  // Tekil Saldır butonu
  btnAttack?.addEventListener('click', performAttack);
  btnApplyDamage?.addEventListener('click', applyDamage);
  btnClearLog?.addEventListener('click', () => { if (combatLog) combatLog.innerHTML = ''; });
  btnRefreshTargets?.addEventListener('click', loadSelectors);

  advantageCheck?.addEventListener('change', () => {
    if (advantageCheck.checked && disadvantageCheck) disadvantageCheck.checked = false;
  });
  disadvantageCheck?.addEventListener('change', () => {
    if (disadvantageCheck.checked && advantageCheck) advantageCheck.checked = false;
  });

  // Clear Targets Butonu
  document.getElementById('atk-btn-clear-targets')?.addEventListener('click', clearAllTargets);

  // Dışa açılan API'ler
  window.__webdnd_clearTargets = clearAllTargets;
  window.__webdnd_removeTarget = removeTargetById;
  window.__webdnd_isTargetSelected = isTargetSelected;
  window.__webdnd_syncAllTargetBeacons = syncAllTargetBeacons;
  window.__webdnd_equipAttackPreset = equipPreset;
  window.__webdnd_unequipAttackPreset = unequipPreset;
  window.__webdnd_getAttackPresets = () => attackPresetsCache;
  window.__webdnd_getActiveEquippedPreset = () => activeEquippedPreset;
  window.__webdnd_selectSpellLevel = (lvl, effPreset) => selectActiveSpellLevel(lvl, effPreset || activeEquippedPreset);
  window.__webdnd_getAttackerSpellSlots = (atk) => {
    const targetAtk = atk || selectedAttacker;
    if (!targetAtk) return null;
    const isNpc = targetAtk.type === 'marker' || Boolean(targetAtk.isMarker);
    if (isNpc) {
      const mSlots = (typeof markers !== 'undefined' && targetAtk.id && markers[targetAtk.id]?.spell_slots) || targetAtk.data?.spell_slots || targetAtk.spell_slots || {};
      return { slots: mSlots, isNpc: true };
    }
    const charId = targetAtk.characterId || targetAtk.id;
    let slots = targetAtk.data?.spell_slots || targetAtk.spell_slots;
    if (!slots && typeof allPlayers !== 'undefined' && charId) {
      const p = Object.values(allPlayers).find(pl => pl.character && String(pl.character.id) === String(charId));
      if (p?.character?.spell_slots) slots = p.character.spell_slots;
    }
    if (!slots && typeof myCharacter !== 'undefined' && myCharacter && (!charId || String(myCharacter.id) === String(charId))) {
      slots = myCharacter.spell_slots;
    }
    return { slots: slots || {}, isNpc: false };
  };

  window.__webdnd_executeTargetedAction = async function (payload) {
    if (!payload || !payload.preset) return;

    // 1. Önce seçili hedefleri hedefleme sonucuna göre ayarla
    clearAllTargets();
    const targets = Array.isArray(payload.targets) ? payload.targets : [];
    targets.forEach(tgt => {
      addTargetToList({
        type: tgt.type,
        id: tgt.id,
        name: tgt.name,
        x: tgt.x,
        y: tgt.y,
        data: tgt.data || { name: tgt.name, ac: 10, hp: 100, maxHp: 100 },
        count: Math.max(1, parseInt(tgt.count, 10) || 1),
        autoDisadvantage: Boolean(tgt.autoDisadvantage)
      }, tgt.tokenEl || null);
    });

    // 2. AoE merkezi varsa pendingTargetPoint olarak sakla
    if (payload.aoeCenter) {
      pendingTargetPoint = {
        x: payload.aoeCenter.x,
        y: payload.aoeCenter.y,
        radius: payload.aoeCenter.radiusPx || (payload.preset.aoeRadius || 2) * 50,
        targets
      };
    } else {
      pendingTargetPoint = null;
    }

    renderSelectedTargets();

    // 3. Aksiyonu anında hesapla ve uygula
    await performAttack({
      autoApply: true,
      targetType: payload.targetType || payload.preset.targetType || 'single',
      aoeCenter: payload.aoeCenter || null,
      chosenSpellLevel: payload.chosenSpellLevel ?? payload.preset?.chosenSpellLevel ?? null,
      effectivePreset: payload.preset,
      autoDisadvantage: Boolean(payload.autoDisadvantage)
    });
  };

  window.__webdnd_onCombatTurnActive = function (combatant) {
    if (!combatant) return;
    if (window.__webdnd_targeting?.isActive?.()) {
      window.__webdnd_targeting.cancel(true);
    }
    // Tur değiştiğinde / geçtiğinde önceki hedefleri ve seçim halkalarını temizle
    clearAllTargets();

    const targetKey = combatant.isMarker ? `marker:${combatant.id}` : `character:${combatant.characterId || combatant.id}`;
    if (typeof window.__webdnd_selectAttacker === 'function') {
      window.__webdnd_selectAttacker(targetKey);
    }

    const dynWeapons = (window.__bg3UiHelpers && typeof window.__bg3UiHelpers.generateWeaponCombatActions === 'function')
      ? window.__bg3UiHelpers.generateWeaponCombatActions(combatant)
      : [];
    const assigned = Array.isArray(combatant.assignedAttacks) ? combatant.assignedAttacks : [];
    const rememberedId = lastEquippedAttackByToken.get(targetKey);

    let presetToEquip = null;
    if (rememberedId) {
      const matchedDyn = dynWeapons.find(p => p.id === rememberedId && !p.isOnCooldown);
      if (matchedDyn) presetToEquip = matchedDyn;
      else if (assigned.includes(rememberedId)) presetToEquip = rememberedId;
    }
    if (!presetToEquip) {
      presetToEquip = dynWeapons.find(p => !p.isOnCooldown) || dynWeapons[0] || assigned[0] || null;
    }
    if (presetToEquip) {
      equipPreset(presetToEquip, false, { startTargeting: false, fromTurnSwitch: true });
    }
  };


  window.__webdnd_openAttackPresetsModal = () => window.__webdnd_attackPresetsModal?.open();
  window.__webdnd_openNewPresetBuilder = () => window.__webdnd_attackPresetsModal?.openNewBuilder();
  window.__webdnd_resetPresetBuilder = () => window.__webdnd_attackPresetsModal?.resetBuilder();

  // === SOCKET SENKRONİZASYON ===
  if (typeof socket !== 'undefined') {
    socket.on('attackPresetsUpdated', (presets) => {
      if (Array.isArray(presets)) {
        attackPresetsCache = presets;
        populatePresetSelect();
        window.__webdnd_attackPresetsModal?.renderCatalog();
      }
    });

    socket.on('combatStarted', () => {
      clearAllTargets();
    });

    socket.on('combatEnded', () => {
      clearAllTargets();
    });

    socket.on('currentPlayers', () => setTimeout(loadSelectors, 500));
    socket.on('newPlayer', () => loadSelectors());
    socket.on('playerDisconnected', (id) => {
      if (typeof allPlayers !== 'undefined' && allPlayers[id]) {
        const p = allPlayers[id];
        const charId = p?.character?.id;
        if (charId) {
          removeTargetById('character', charId);
          if (selectedAttacker && selectedAttacker.type === 'character' && String(selectedAttacker.id) === String(charId)) {
            selectedAttacker = null;
            if (attackerSelect) attackerSelect.value = '';
            onAttackerChange();
          }
        }
      }
      loadSelectors();
    });
    socket.on('newMarker', () => loadSelectors());
    socket.on('removeMarker', (markerId) => {
      if (markerId) {
        removeTargetById('marker', markerId);
        if (selectedAttacker && selectedAttacker.type === 'marker' && String(selectedAttacker.id) === String(markerId)) {
          selectedAttacker = null;
          if (attackerSelect) attackerSelect.value = '';
          onAttackerChange();
        }
      }
      loadSelectors();
    });
    socket.on('updateMarkerData', () => {
      loadSelectors();
      updateTargetResistanceBadges();
    });
    socket.on('tokenEffectsUpdated', () => updateTargetResistanceBadges());
    socket.on('characterUpdated', (payload) => {
      if (payload && payload.updates) {
        const charId = payload.characterId || (typeof allPlayers !== 'undefined' && allPlayers[payload.id]?.character?.id) || payload.id;
        if (charId) {
          const cached = allCharactersCache.find(c => String(c.id) === String(charId));
          if (cached) Object.assign(cached, payload.updates);
          if (selectedAttacker && selectedAttacker.type === 'character' && String(selectedAttacker.id) === String(charId)) {
            Object.assign(selectedAttacker.data, payload.updates);
            if (payload.updates.spell_slots) {
              fillSpellSlots(selectedAttacker.data.spell_slots);
            }
            const hpEl = attackerInfo?.querySelector('.atk-target-hp');
            if (hpEl) {
              hpEl.textContent = `❤️ ${selectedAttacker.data.hp_current ?? '?'} / ${selectedAttacker.data.hp_max ?? '?'}`;
            }
          }
        }
      }
      if (selectedTargets.length > 0) {
        setTimeout(() => {
          renderSelectedTargets();
          updateTargetResistanceBadges();
        }, 150);
      }
    });

    // Hasar türü dropdown değişikliği
    document.getElementById('atk-phys-damage-type')?.addEventListener('change', updateTargetResistanceBadges);

    // İlk yüklemede ve yeniden bağlanmada presetleri sorgula (zaten yüklüyse tekrar çekme)
    socket.on('connect', () => {
      if (!Array.isArray(attackPresetsCache) || attackPresetsCache.length === 0) {
        socket.emit('getAttackPresets');
      }
    });
    if (!Array.isArray(attackPresetsCache) || attackPresetsCache.length === 0) {
      socket.emit('getAttackPresets');
    }
  }

  setTimeout(loadSelectors, 1000);

})();
