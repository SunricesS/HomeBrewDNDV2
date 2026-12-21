// ============================================================
// WebDND — Baldur's Gate 3 Tarzı Combat & İnisiyatif Takip Modülü
// ============================================================

(function () {
  'use strict';

  // === STATE ===
  let combatState = {
    active: false,
    round: 1,
    currentTurnIndex: 0,
    strictRules: true,
    reactionMode: 'interactive',
    pendingReaction: null,
    combatants: []
  };

  window.__webdnd_getCombatState = () => combatState;
  const getIsDm = () => typeof role !== 'undefined' && role === 'dm';
  const getAE = () => window.WebDndActionEconomy || null;

  function isMyCombatant(c) {
    if (!c || c.isMarker) return false;
    if (typeof myId !== 'undefined' && myId && String(c.id) === String(myId)) return true;
    const chId = (typeof characterData !== 'undefined' && characterData?.id) || (typeof myCharacter !== 'undefined' && myCharacter?.id) || null;
    if (chId && c.characterId && String(c.characterId) === String(chId)) return true;
    return false;
  }

  function isMyActiveTurn(c) {
    if (!combatState.active || !c) return false;
    const active = combatState.combatants?.[combatState.currentTurnIndex] || null;
    if (!active || String(active.id) !== String(c.id)) return false;
    return isMyCombatant(c);
  }
  window.__webdnd_isMyActiveTurn = isMyActiveTurn;

  function resolveLiveCombatantEntity(c) {
    if (!c) return null;
    if (c.isMarker) {
      return window.__webdnd_markers?.[c.id] || c;
    }
    if (typeof allPlayers !== 'undefined') {
      const p = Object.values(allPlayers).find(pl =>
        pl && (String(pl.id) === String(c.id) || (pl.character && String(pl.character.id) === String(c.characterId || c.id)))
      );
      if (p) {
        return {
          ...(p.character || {}),
          ...p,
          activeEffects: p.activeEffects || p.character?.activeEffects || c.activeEffects || []
        };
      }
    }
    return c;
  }

  window.__webdnd_refreshCombatUi = function () {
    const active = combatState.combatants?.[combatState.currentTurnIndex] || currentHotbarCombatant || null;
    if (active && typeof renderResourceStrip === 'function') {
      renderResourceStrip(active);
      if (typeof renderCommonActionsStrip === 'function') renderCommonActionsStrip(active);
    }
  };

  function showCombatWarningToast(msg, isError = true) {
    if (!msg) return;
    if (window.__webdnd_toast?.show) {
      window.__webdnd_toast.show(msg, {
        variant: isError ? 'error' : 'warning',
        category: isError ? 'warning' : 'info',
        groupKey: `combat_warn:${String(msg).slice(0, 32)}`,
        durationMs: 2600
      });
      return;
    }
    if (typeof window.__webdnd_showResourceToast === 'function') {
      window.__webdnd_showResourceToast(msg, { icon: isError ? '⚠️' : '✨', color: isError ? '#ef4444' : '#fbbf24', isError });
    }
  }

  function buildResourceSvg(kind) {
    if (kind === 'bonusAction') {
      return `<svg viewBox="0 0 24 24" class="bg3-res-svg is-bonus"><polygon points="12,3 21,20 3,20" /></svg>`;
    }
    if (kind === 'reaction') {
      return `<svg viewBox="0 0 24 24" class="bg3-res-svg is-reaction"><path d="M12 2L14.8 9.2L22 12L14.8 14.8L12 22L9.2 14.8L2 12L9.2 9.2Z" /></svg>`;
    }
    return `<svg viewBox="0 0 24 24" class="bg3-res-svg is-action"><circle cx="12" cy="12" r="8.5" /></svg>`;
  }

  function getMergedOverridesForCombatant(combatant, entity) {
    return {
      ...(entity?.common_action_overrides || entity?.commonActionOverrides || {}),
      ...(combatant?.common_action_overrides || combatant?.commonActionOverrides || {}),
      ...(combatant?.turnResources?.commonActionOverrides || {})
    };
  }

  function getActionCostShortBadge(costNorm) {
    if (costNorm === 'bonus_action') return { code: 'B', cls: 'cost-bonus', label: 'Bonus Aksiyon', dot: '🟠' };
    if (costNorm === 'reaction') return { code: 'R', cls: 'cost-reaction', label: 'Tepki', dot: '🟣' };
    if (costNorm === 'free') return { code: 'F', cls: 'cost-free', label: 'Serbest', dot: '⚪' };
    return { code: 'A', cls: 'cost-action', label: 'Aksiyon', dot: '🟢' };
  }

  // === I18N HELPER ===
  const t = (key, params, fallback) => (window.I18n ? window.I18n.t(key, params, fallback) : (fallback || key));

  // === DOM ELEMENTLERİ ===
  const container = document.getElementById('bg3-combat-bar-container');
  const cardsTrack = document.getElementById('bg3-cards-track');
  const cardsWrapper = document.getElementById('bg3-cards-wrapper');
  const roundDisplay = document.getElementById('bg3-round-display');
  const btnPrev = document.getElementById('bg3-btn-prev');
  const btnNext = document.getElementById('bg3-btn-next');
  const btnReroll = document.getElementById('bg3-btn-reroll');
  const btnClose = document.getElementById('bg3-btn-close');

  const floatingBtn = document.getElementById('combat-mode-toggle-btn');
  const floatingBtnBadge = document.getElementById('combat-btn-status-badge');
  const dmCombatBtn = document.getElementById('btn-dm-toggle-combat');
  const dmAoeBtn = document.getElementById('dm-aoe-damage-btn');
  const gameMap = document.getElementById('game-map');

  // Alt Hotbar Elementleri
  const bottomHotbar = document.getElementById('bg3-bottom-hotbar');
  if (bottomHotbar) {
    bottomHotbar.classList.add('hidden');
    bottomHotbar.style.display = 'none';
  }
  const hotbarAvatarWrap = document.getElementById('bg3-hotbar-avatar-wrap');
  const hotbarCharName = document.getElementById('bg3-hotbar-char-name');
  const hotbarSlotsTrack = document.getElementById('bg3-hotbar-slots-track');
  const hotbarOpenPanelBtn = document.getElementById('bg3-hotbar-open-panel-btn');

  if (!container || !cardsTrack) {
    console.warn('BG3 Combat Bar elementleri bulunamadı.');
    return;
  }

  // === YARDIMCI FONKSİYONLAR ===

  function escapeHtml(text) {
    if (!text) return '';
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function formatEffectDescription(effRules) {
    if (!effRules) return '';
    if (typeof window.describeStatusRules === 'function') {
      return window.describeStatusRules(effRules);
    }
    const parts = [];
    if (effRules.dotDamage) {
      parts.push(`Tur sonu ${effRules.dotDamage.min}-${effRules.dotDamage.max} hasar`);
    }
    if (effRules.blind) {
      parts.push('Kendi saldırıları dezavantajlı');
    }
    if (effRules.paralyzed) {
      parts.push('Gelen saldırılar kesin vuruş & kritik (2x)');
    }
    if (effRules.shelter) {
      parts.push('Hasar almaz (Dokunulmaz)');
    }
    if (effRules.prepared) {
      parts.push('Gelen saldırılar dezavantajlı');
    }
    if (effRules.unstoppable) {
      parts.push('Felç bağışıklığı');
    }
    return parts.join(', ') || 'Özel Efekt';
  }

  /**
   * Haritadaki belirli bir token'a yumuşakça odaklanır ve vurgu efekti uygular.
   */
  function focusTokenOnMap(tokenId) {
    if (typeof tokens === 'undefined') return;
    const tokenEl = tokens[tokenId];
    if (!tokenEl || !gameMap) return;

    // Token pozisyonu
    const tokenLeft = parseFloat(tokenEl.style.left) || tokenEl.offsetLeft || 0;
    const tokenTop = parseFloat(tokenEl.style.top) || tokenEl.offsetTop || 0;
    const tokenSize = parseFloat(tokenEl.dataset?.size) || tokenEl.offsetWidth || 50;

    // Haritayı token ortalayacak şekilde kamera ile odakla veya scroll et
    if (typeof window.__webdnd_centerMapOn === 'function') {
      window.__webdnd_centerMapOn(tokenLeft + tokenSize / 2, tokenTop + tokenSize / 2, true);
    } else {
      const mapWidth = gameMap.clientWidth;
      const mapHeight = gameMap.clientHeight;
      gameMap.scrollTo({
        left: Math.max(0, tokenLeft - mapWidth / 2 + 30),
        top: Math.max(0, tokenTop - mapHeight / 2 + 30),
        behavior: 'smooth'
      });
    }

    // Ping animasyonu
    tokenEl.classList.remove('combat-ping-pulse');
    void tokenEl.offsetWidth; // Reflow
    tokenEl.classList.add('combat-ping-pulse');
    setTimeout(() => {
      tokenEl.classList.remove('combat-ping-pulse');
    }, 1800);
  }

  /**
   * Haritadaki tüm tokenlar arasından sadece aktif sıradakine tur vurgusu halkası ekler.
   */
  function updateMapActiveTokenHighlight(activeCombatantId) {
    // Önceki tüm aktif halkaları ve beacon elemanlarını temizle
    document.querySelectorAll('.combat-active-token').forEach(el => {
      el.classList.remove('combat-active-token');
      const beacon = el.querySelector('.token-combat-turn-beacon');
      if (beacon) beacon.remove();
    });

    if (!combatState.active || !activeCombatantId) return;

    const idStr = String(activeCombatantId);
    let activeEl = null;

    if (typeof tokens !== 'undefined') {
      if (tokens[activeCombatantId]) activeEl = tokens[activeCombatantId];
      else if (tokens[idStr]) activeEl = tokens[idStr];
      else if (typeof allPlayers !== 'undefined') {
        const p = Object.values(allPlayers).find(p => {
          if (p.character && String(p.character.id) === idStr) return true;
          if (String(p.id) === idStr) return true;
          return false;
        });
        if (p && tokens[p.id]) activeEl = tokens[p.id];
      }
    }

    if (!activeEl) {
      activeEl = document.querySelector(`.token[data-id="${idStr}"]`) ||
                 document.querySelector(`.token[data-character-id="${idStr}"]`);
    }

    if (activeEl) {
      activeEl.classList.add('combat-active-token');

      // Aktif tur göstergesi (Her türlü status efektinde net parlayan dış halka, radar dalgası ve SIRA ▼ oku)
      let beacon = activeEl.querySelector('.token-combat-turn-beacon');
      if (!beacon) {
        beacon = document.createElement('div');
        beacon.className = 'token-combat-turn-beacon';
        beacon.innerHTML = `
          <div class="turn-beacon-ring"></div>
          <div class="turn-beacon-pulse-wave"></div>
          <div class="turn-beacon-arrow">
            <span class="turn-beacon-text">SIRA</span>
            <span class="turn-beacon-arrow-icon">▼</span>
          </div>
        `;
        activeEl.appendChild(beacon);
      }

      // Ping dalgası
      activeEl.classList.remove('combat-ping-pulse');
      void activeEl.offsetWidth; // Reflow
      activeEl.classList.add('combat-ping-pulse');
    }
  }

  window.__webdnd_updateActiveTokenHighlight = updateMapActiveTokenHighlight;

  /**
   * Combat tracker inisiyatif kartlarındaki kırmızı hedef seçim çerçevelerini günceller.
   */
  function refreshCombatCardsTargeting() {
    document.querySelectorAll('.bg3-combat-card').forEach(card => {
      const isMarker = card.dataset.isMarker === "true";
      const targetId = isMarker ? card.dataset.id : (card.dataset.characterId || card.dataset.id);
      const targetType = isMarker ? 'marker' : 'character';
      const isTargeted = typeof window.__webdnd_isTargetSelected === 'function' &&
                         window.__webdnd_isTargetSelected(targetType, targetId);
      if (isTargeted) {
        card.classList.add('card-target-selected');
      } else {
        card.classList.remove('card-target-selected');
      }
    });
  }
  window.__webdnd_refreshCombatCardsTargeting = refreshCombatCardsTargeting;

  // === RENDER İŞLEMLERİ ===

  let lastSyncedAttackerTurnKey = null;
  let openDmPopoverCombatantId = null;

  function closeDmResourcePopover() {
    openDmPopoverCombatantId = null;
    const pop = document.getElementById('bg3-dm-res-popover');
    if (pop) pop.remove();
  }

  function openDmResourcePopover(combatantId, anchorEl) {
    if (!getIsDm()) return;
    const c = (combatState.combatants || []).find(item => String(item.id) === String(combatantId));
    if (!c) return;
    openDmPopoverCombatantId = String(c.id);

    let pop = document.getElementById('bg3-dm-res-popover');
    if (!pop) {
      pop = document.createElement('div');
      pop.id = 'bg3-dm-res-popover';
      pop.className = 'bg3-dm-res-popover';
      document.body.appendChild(pop);
    }

    const tr = c.turnResources || (getAE() ? getAE().createTurnResources(c, c.activeEffects || []) : {
      action: { current: 1, max: 1 },
      bonusAction: { current: 1, max: 1 },
      reaction: { current: 1, max: 1 },
      movement: { current: c.speed || 30, max: c.speed || 30 },
      extraAttacks: { remaining: 0, max: c.extra_attacks || 1 },
      commonActionOverrides: c.common_action_overrides || {}
    });

    const ov = getMergedOverridesForCombatant(c, null);
    const isCunning = ov.dash === 'bonus_action' && ov.disengage === 'bonus_action' && ov.hide === 'bonus_action';
    const actCur = Number(tr.action?.current) || 0;
    const actMax = Number(tr.action?.max) ?? 1;
    const bonCur = Number(tr.bonusAction?.current) || 0;
    const bonMax = Number(tr.bonusAction?.max) ?? 1;
    const reaCur = Number(tr.reaction?.current) || 0;
    const reaMax = Number(tr.reaction?.max) ?? 1;
    const movCur = Number(tr.movement?.current) || 0;
    const movMax = Number(tr.movement?.max) ?? 30;

    pop.innerHTML = `
      <div class="bg3-dm-pop-header">
        <span class="bg3-dm-pop-title">⚡ ${escapeHtml(c.name || 'Savaşçı')} — DM Kaynakları</span>
        <button type="button" class="bg3-dm-pop-close" id="bg3-dm-pop-close-btn">✕</button>
      </div>
      <div class="bg3-dm-pop-rows">
        <div class="bg3-dm-pop-row">
          <span class="bg3-dm-pop-lbl is-action">🟢 Aksiyon</span>
          <div class="bg3-dm-pop-ctrl">
            <button type="button" class="bg3-dm-step-btn is-minus" data-pop-adj="action:-1">-</button>
            <span class="bg3-dm-pop-val ${actCur > actMax ? 'is-overflow' : ''}">${actCur} / ${actMax}</span>
            <button type="button" class="bg3-dm-step-btn is-plus" data-pop-adj="action:1">+</button>
          </div>
        </div>
        <div class="bg3-dm-pop-row">
          <span class="bg3-dm-pop-lbl is-bonus">🟠 Bonus</span>
          <div class="bg3-dm-pop-ctrl">
            <button type="button" class="bg3-dm-step-btn is-minus" data-pop-adj="bonusAction:-1">-</button>
            <span class="bg3-dm-pop-val ${bonCur > bonMax ? 'is-overflow' : ''}">${bonCur} / ${bonMax}</span>
            <button type="button" class="bg3-dm-step-btn is-plus" data-pop-adj="bonusAction:1">+</button>
          </div>
        </div>
        <div class="bg3-dm-pop-row">
          <span class="bg3-dm-pop-lbl is-reaction">🟣 Tepki</span>
          <div class="bg3-dm-pop-ctrl">
            <button type="button" class="bg3-dm-step-btn is-minus" data-pop-adj="reaction:-1">-</button>
            <span class="bg3-dm-pop-val ${reaCur > reaMax ? 'is-overflow' : ''}">${reaCur} / ${reaMax}</span>
            <button type="button" class="bg3-dm-step-btn is-plus" data-pop-adj="reaction:1">+</button>
          </div>
        </div>
        <div class="bg3-dm-pop-row is-col">
          <div class="bg3-dm-pop-move-head">
            <span class="bg3-dm-pop-lbl is-move">👣 Hareket</span>
            <span class="bg3-dm-pop-val ${movCur > movMax ? 'is-overflow' : ''}">${movCur} / ${movMax} ft</span>
          </div>
          <div class="bg3-dm-pop-move-btns">
            <button type="button" class="bg3-dm-mini-pill" data-pop-move="10">+10 ft</button>
            <button type="button" class="bg3-dm-mini-pill" data-pop-move="15">+15 ft</button>
            <button type="button" class="bg3-dm-mini-pill" id="bg3-pop-fill-move">Doldur</button>
            <input type="number" id="bg3-pop-custom-move" class="bg3-dm-custom-move-input" placeholder="ft" step="5">
            <button type="button" class="bg3-dm-mini-pill" id="bg3-pop-apply-custom-move">+</button>
          </div>
        </div>
        <label class="bg3-dm-pop-cunning">
          <input type="checkbox" id="bg3-pop-cunning-cb" ${isCunning ? 'checked' : ''}>
          <span>Cunning Action (Dash/Disengage/Hide = Bonus)</span>
        </label>
        <div class="bg3-dm-pop-cond-box" style="margin-top:6px; padding-top:6px; border-top:1px solid rgba(255,255,255,0.12);">
          <div style="font-size:10px; font-weight:700; color:#e5c158; margin-bottom:4px;">⚡ Durum Etkisi Ekle / Yönet</div>
          <div style="display:flex; gap:4px; margin-bottom:4px;">
            <select id="bg3-dm-pop-cond-key" class="atk-select" style="flex:2; font-size:10px; padding:2px 4px;">
              ${(window.WebDndConditions?.listCanonicalConditions?.() || []).map(cd => `<option value="${cd.key}">${cd.icon} ${cd.label}</option>`).join('')}
              <option value="__custom__">✏️ Özel Homebrew Durum</option>
            </select>
            <input type="number" id="bg3-dm-pop-cond-dur" value="2" min="1" max="99" style="width:42px; font-size:10px; padding:2px;" title="Tur sayısı">
            <label style="display:flex; align-items:center; gap:2px; font-size:9px; color:#cbd5e1;" title="Süresiz (∞)"><input type="checkbox" id="bg3-dm-pop-cond-inf">∞</label>
            <button type="button" class="bg3-dm-mini-pill" id="bg3-dm-pop-cond-add">Ekle</button>
          </div>
          <input type="text" id="bg3-dm-pop-cond-custom" placeholder="Özel durum adı (örn: Büyülenmiş)" class="input-light hidden" style="width:100%; font-size:10px; padding:3px 6px; margin-bottom:4px;">
          <div id="bg3-dm-pop-cond-list" style="display:flex; flex-direction:column; gap:3px; max-height:95px; overflow-y:auto;">
            ${(c.activeEffects || []).map(eff => {
              const durTxt = eff.duration != null ? `${eff.duration}T` : '∞';
              const tip = window.WebDndConditions?.formatConditionRichTooltip ? window.WebDndConditions.formatConditionRichTooltip(eff) : (eff.name || '');
              return `<div style="display:flex; align-items:center; justify-content:space-between; gap:4px; background:rgba(15,23,42,0.7); padding:2px 5px; border-radius:4px; font-size:10px;" title="${escapeHtml(tip)}">
                <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${eff.icon || '✨'} ${escapeHtml(eff.label || eff.name)} (${durTxt})${eff.locked ? ' 🔒' : ''}</span>
                <span style="display:flex; gap:2px; flex-shrink:0;">
                  <button type="button" class="bg3-dm-step-btn" data-pop-cond-adj="${escapeHtml(eff.id)}:-1" title="-1 Tur">-</button>
                  <button type="button" class="bg3-dm-step-btn" data-pop-cond-adj="${escapeHtml(eff.id)}:1" title="+1 Tur">+</button>
                  <button type="button" class="bg3-dm-step-btn" data-pop-cond-lock="${escapeHtml(eff.id)}" title="DM Kilidi (Otomatik Kalkmasın)">${eff.locked ? '🔓' : '🔒'}</button>
                  <button type="button" class="bg3-dm-step-btn" data-pop-cond-del="${escapeHtml(eff.id)}" title="Kaldır">✕</button>
                </span>
              </div>`;
            }).join('') || '<span style="font-size:10px; color:#64748b;">Aktif durum yok</span>'}
          </div>
        </div>
        <div class="bg3-dm-pop-conc-box" style="margin-top:6px; padding-top:6px; border-top:1px solid rgba(255,255,255,0.12);">
          <div style="display:flex; align-items:center; justify-content:space-between; font-size:10px; margin-bottom:4px;">
            <span style="font-weight:700; color:#c084fc;">🔮 Odaklanma: ${c.concentration ? escapeHtml(c.concentration.spellName) : 'Yok'}</span>
            <button type="button" class="bg3-dm-mini-pill" id="bg3-dm-pop-conc-mode" title="Hasar alındığında CON Save otomatik atılsın mı yoksa DM onayına mı düşsün?">${(combatState.concentrationMode || 'auto') === 'manual' ? '🎲 Mod: Manuel' : '⚡ Mod: Oto Save'}</button>
          </div>
          ${c.concentration ? `<div style="display:flex; gap:4px;">
            <button type="button" class="bg3-dm-mini-pill" data-pop-conc="roll_save" style="flex:1;">🎲 CON Save At</button>
            <button type="button" class="bg3-dm-mini-pill" data-pop-conc="maintain" style="flex:1;">🛡️ Koru</button>
            <button type="button" class="bg3-dm-mini-pill" data-pop-conc="break" style="flex:1; border-color:#ef4444; color:#fca5a5;">💔 Boz</button>
          </div>` : ''}
        </div>
        <div class="bg3-dm-pop-death-box" style="margin-top:6px; padding-top:6px; border-top:1px solid rgba(255,255,255,0.12);">
          ${(() => {
            const ds = c.deathSaves || c.death_saves || { status: 'alive', successes: 0, failures: 0 };
            const dsSt = ds.status || 'alive';
            const dsLbl = dsSt === 'dead' ? '💀 Öldü' : (dsSt === 'stabilized' ? '🕊️ Stabil (0 HP)' : (dsSt === 'downed' ? '🩸 Yerde (0 HP)' : '💚 Hayatta'));
            const usesDs = c.isMarker ? Boolean(c.uses_death_saves ?? c.usesDeathSaves) : true;
            return `<div style="display:flex; align-items:center; justify-content:space-between; font-size:10px; margin-bottom:4px;">
              <span style="font-weight:700; color:#fca5a5;">💀 Ölüm Zarı: ${dsLbl}</span>
              ${c.isMarker ? `<label style="display:flex;align-items:center;gap:3px;font-size:9px;color:#cbd5e1;cursor:pointer;"><input type="checkbox" id="bg3-dm-pop-uses-ds" ${usesDs ? 'checked' : ''}>Boss/NPC DS</label>` : ''}
            </div>
            <div style="display:flex; align-items:center; justify-content:space-between; font-size:10px; margin-bottom:4px; color:#cbd5e1;">
              <span>✓ <button type="button" class="bg3-dm-step-btn" data-pop-death-adj="succ:-1">-</button> <b>${ds.successes || 0}/3</b> <button type="button" class="bg3-dm-step-btn" data-pop-death-adj="succ:1">+</button></span>
              <span>✕ <button type="button" class="bg3-dm-step-btn" data-pop-death-adj="fail:-1">-</button> <b>${ds.failures || 0}/3</b> <button type="button" class="bg3-dm-step-btn" data-pop-death-adj="fail:1">+</button></span>
              <button type="button" class="bg3-dm-mini-pill" id="bg3-dm-pop-death-save-roll" title="Şimdi Ölüm Kurtarma Zarı At">🎲 At</button>
            </div>
            <div style="display:flex; gap:3px; margin-bottom:5px;">
              <button type="button" class="bg3-dm-mini-pill" data-pop-death-act="stabilize" style="flex:1;">🕊️ Stabil</button>
              <button type="button" class="bg3-dm-mini-pill" data-pop-death-act="revive_1hp" style="flex:1;">+1 HP</button>
              <button type="button" class="bg3-dm-mini-pill" data-pop-death-act="revive_full" style="flex:1;">✨ Dirilt</button>
              <button type="button" class="bg3-dm-mini-pill" data-pop-death-act="kill" style="flex:1; border-color:#ef4444; color:#fca5a5;">💀 Öldür</button>
            </div>
            <div style="display:flex; gap:4px; font-size:9px; color:#94a3b8; align-items:center; justify-content:space-between;">
              <label style="display:flex;align-items:center;gap:3px;cursor:pointer;" title="Taşan tek hasar >= Max HP ise anında ölür"><input type="checkbox" id="bg3-dm-pop-instant-death" ${combatState.instantDeathRule !== false ? 'checked' : ''}>Anında Ölüm</label>
              <button type="button" class="bg3-dm-mini-pill" id="bg3-dm-pop-help-mode" title="Help Aksiyonu Kaldırma Kuralı">🤝 Help: ${(combatState.helpDownedMode || 'bg3') === '5e_stabilize' ? '5e Stabil' : 'BG3 1HP'}</button>
            </div>`;
          })()}
        </div>
      </div>
      <div class="bg3-dm-pop-footer" style="display:flex; gap:4px; flex-wrap:wrap;">
        <button type="button" class="bg3-dm-toggle-pill" id="bg3-pop-reset-turn-btn" style="flex:1;">🔄 Turu Yenile</button>
        <button type="button" class="bg3-dm-toggle-pill" id="bg3-pop-recharge-items-btn" style="flex:1; border-color:rgba(168,85,247,0.55); color:#e9d5ff;">✨ Eşya Şarjlarını Yenile</button>
      </div>
    `;

    if (anchorEl) {
      const rect = anchorEl.getBoundingClientRect();
      const popW = 290;
      const left = Math.max(8, Math.min(window.innerWidth - popW - 8, rect.left + rect.width / 2 - popW / 2));
      const top = Math.min(window.innerHeight - 280, rect.bottom + 8);
      pop.style.left = `${Math.round(left)}px`;
      pop.style.top = `${Math.round(top)}px`;
    }

    pop.querySelector('#bg3-dm-pop-close-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      closeDmResourcePopover();
    });

    pop.querySelectorAll('[data-pop-adj]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const [field, rawDelta] = String(btn.dataset.popAdj || '').split(':');
        const deltaVal = parseInt(rawDelta, 10) || 0;
        if (field && deltaVal && typeof socket !== 'undefined') {
          socket.emit('dmAdjustTurnResources', { combatantId: c.id, mode: 'adjust', resource: field, delta: deltaVal });
        }
      });
    });

    pop.querySelectorAll('[data-pop-move]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const ft = parseInt(btn.dataset.popMove, 10) || 0;
        if (ft && typeof socket !== 'undefined') {
          socket.emit('dmAdjustTurnResources', { combatantId: c.id, mode: 'adjust', resource: 'movement', delta: ft });
        }
      });
    });

    pop.querySelector('#bg3-pop-fill-move')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (typeof socket !== 'undefined') {
        socket.emit('dmAdjustTurnResources', { combatantId: c.id, mode: 'fill_movement' });
      }
    });

    pop.querySelector('#bg3-pop-apply-custom-move')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const inp = pop.querySelector('#bg3-pop-custom-move');
      const ft = parseInt(inp?.value, 10);
      if (Number.isFinite(ft) && ft !== 0 && typeof socket !== 'undefined') {
        socket.emit('dmAdjustTurnResources', { combatantId: c.id, mode: 'adjust', resource: 'movement', delta: ft });
        if (inp) inp.value = '';
      }
    });

    pop.querySelector('#bg3-pop-cunning-cb')?.addEventListener('change', (e) => {
      e.stopPropagation();
      if (typeof socket !== 'undefined') {
        socket.emit('dmAdjustTurnResources', {
          combatantId: c.id,
          mode: 'set_common_override',
          cunningAction: Boolean(e.target.checked)
        });
      }
    });

    pop.querySelector('#bg3-pop-reset-turn-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (typeof socket !== 'undefined') {
        socket.emit('dmAdjustTurnResources', { combatantId: c.id, mode: 'reset_turn' });
      }
    });

    const popTargetType = c.isMarker ? 'marker' : 'character';
    const popTargetId = c.isMarker ? c.id : (c.characterId || c.id);

    pop.querySelector('#bg3-pop-recharge-items-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (typeof socket !== 'undefined') {
        socket.emit('dmRechargeItemAbilities', { scope: 'single', targetType: popTargetType, targetId: popTargetId, restType: 'all' });
      }
    });

    const condKeySel = pop.querySelector('#bg3-dm-pop-cond-key');
    const condCustomInp = pop.querySelector('#bg3-dm-pop-cond-custom');
    condKeySel?.addEventListener('change', (e) => {
      e.stopPropagation();
      if (condCustomInp) condCustomInp.classList.toggle('hidden', condKeySel.value !== '__custom__');
    });

    pop.querySelector('#bg3-dm-pop-cond-add')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (typeof socket === 'undefined') return;
      const selVal = condKeySel?.value || 'prone';
      const isCustom = selVal === '__custom__';
      const customName = condCustomInp?.value?.trim();
      if (isCustom && !customName) return;
      const isInf = Boolean(pop.querySelector('#bg3-dm-pop-cond-inf')?.checked);
      const durVal = parseInt(pop.querySelector('#bg3-dm-pop-cond-dur')?.value, 10) || 2;
      socket.emit('dmManageCondition', {
        mode: 'add',
        targetType: popTargetType,
        targetId: popTargetId,
        infinite: isInf,
        condition: isCustom
          ? { key: 'custom_' + Date.now(), label: customName, name: customName, duration: isInf ? null : durVal }
          : { key: selVal, duration: isInf ? null : durVal }
      });
    });

    pop.querySelectorAll('[data-pop-cond-adj]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const [effectId, rawDelta] = String(btn.dataset.popCondAdj || '').split(':');
        const delta = parseInt(rawDelta, 10) || 0;
        if (effectId && delta && typeof socket !== 'undefined') {
          socket.emit('dmManageCondition', { mode: 'adjust_duration', targetType: popTargetType, targetId: popTargetId, effectId, delta });
        }
      });
    });

    pop.querySelectorAll('[data-pop-cond-lock]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const effectId = btn.dataset.popCondLock;
        if (effectId && typeof socket !== 'undefined') {
          socket.emit('dmManageCondition', { mode: 'toggle_lock', targetType: popTargetType, targetId: popTargetId, effectId });
        }
      });
    });

    pop.querySelectorAll('[data-pop-cond-del]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const effectId = btn.dataset.popCondDel;
        if (effectId && typeof socket !== 'undefined') {
          socket.emit('dmManageCondition', { mode: 'remove', targetType: popTargetType, targetId: popTargetId, effectId });
        }
      });
    });

    pop.querySelector('#bg3-dm-pop-conc-mode')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (typeof socket === 'undefined') return;
      const nextMode = (combatState.concentrationMode || 'auto') === 'manual' ? 'auto' : 'manual';
      socket.emit('dmManageConcentration', { mode: 'set_mode', concentrationMode: nextMode });
    });

    pop.querySelectorAll('[data-pop-conc]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (typeof socket === 'undefined') return;
        socket.emit('dmManageConcentration', { mode: btn.dataset.popConc, targetType: popTargetType, targetId: popTargetId, damageTaken: 10 });
      });
    });

    pop.querySelectorAll('[data-pop-death-act]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (typeof socket === 'undefined') return;
        socket.emit('dmManageDeathState', { mode: btn.dataset.popDeathAct, targetType: popTargetType, targetId: popTargetId });
      });
    });

    pop.querySelectorAll('[data-pop-death-adj]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (typeof socket === 'undefined') return;
        const [kind, rawD] = String(btn.dataset.popDeathAdj || '').split(':');
        const delta = parseInt(rawD, 10) || 0;
        if (!delta) return;
        socket.emit('dmManageDeathState', {
          mode: kind === 'succ' ? 'adjust_success' : 'adjust_failure',
          targetType: popTargetType,
          targetId: popTargetId,
          delta
        });
      });
    });

    pop.querySelector('#bg3-dm-pop-death-save-roll')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (typeof socket !== 'undefined') socket.emit('rollDeathSave', { combatantId: c.id });
    });

    pop.querySelector('#bg3-dm-pop-uses-ds')?.addEventListener('change', (e) => {
      e.stopPropagation();
      if (typeof socket !== 'undefined') {
        socket.emit('dmManageDeathState', { mode: 'set_uses_death_saves', targetType: popTargetType, targetId: popTargetId, usesDeathSaves: Boolean(e.target.checked) });
      }
    });

    pop.querySelector('#bg3-dm-pop-instant-death')?.addEventListener('change', (e) => {
      e.stopPropagation();
      if (typeof socket !== 'undefined') {
        socket.emit('dmManageDeathState', { mode: 'set_rules', instantDeathRule: Boolean(e.target.checked) });
      }
    });

    pop.querySelector('#bg3-dm-pop-help-mode')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (typeof socket !== 'undefined') {
        const nextHelp = (combatState.helpDownedMode || 'bg3') === '5e_stabilize' ? 'bg3' : '5e_stabilize';
        socket.emit('dmManageDeathState', { mode: 'set_rules', helpDownedMode: nextHelp });
      }
    });
  }

  if (!window._bg3DmPopGlobalClickBound) {
    window._bg3DmPopGlobalClickBound = true;
    document.addEventListener('mousedown', (e) => {
      const pop = document.getElementById('bg3-dm-res-popover');
      if (!pop) return;
      if (pop.contains(e.target) || e.target.closest?.('.bg3-card-dm-res-btn')) return;
      closeDmResourcePopover();
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeDmResourcePopover();
    });
  }

  function renderStrictRulesToggles() {
    const strict = combatState.strictRules !== false;
    const topBtn = document.getElementById('bg3-btn-strict-rules');
    const stripBtn = document.getElementById('bg3-btn-strip-strict-rules');
    const resourceStrip = document.getElementById('bg3-resource-strip');

    if (topBtn) {
      topBtn.textContent = strict ? '🔒' : '🕊️';
      topBtn.classList.toggle('is-strict', strict);
      topBtn.classList.toggle('is-free', !strict);
      topBtn.title = strict
        ? 'Kurallar Modu: Sert Kurallar (Tıkla -> Serbest Mod)'
        : 'Kurallar Modu: Serbest Mod (Kısıtlar Kapalı — Tıkla -> Sert Kurallar)';
    }
    if (stripBtn) {
      stripBtn.textContent = strict ? '🔒 Sert Mod' : '🕊️ Serbest';
      stripBtn.classList.toggle('is-strict-active', strict);
      stripBtn.classList.toggle('is-free-active', !strict);
    }
    if (resourceStrip) {
      resourceStrip.classList.toggle('is-free-rules-mode', !strict);
    }
    renderReactionModeToggleAndPill();
  }

  let activeReactionPromptState = null;
  let activeReactionTimerInterval = null;
  let selectedReactionSlotLevel = null;
  let lastSfxReactionPromptId = null;

  function stopReactionTimerLoop() {
    if (activeReactionTimerInterval) {
      clearInterval(activeReactionTimerInterval);
      activeReactionTimerInterval = null;
    }
  }

  function getReactionKeyFromObj(pr) {
    return pr?.id || pr?.reactionId || pr?.promptId || null;
  }

  function isPendingReactionForMe(pr) {
    if (!pr) return false;
    if (getIsDm()) return true;
    const mySid = typeof socket !== 'undefined' ? socket.id : null;
    if (mySid && pr.reactorSocketId && String(pr.reactorSocketId) === String(mySid)) return true;
    if (typeof myId !== 'undefined' && myId && pr.reactorId && String(pr.reactorId) === String(myId)) return true;
    const playerCharId = (mySid && typeof allPlayers !== 'undefined' && allPlayers?.[mySid]?.character?.id)
      || (typeof myId !== 'undefined' && myId && typeof allPlayers !== 'undefined' && allPlayers?.[myId]?.character?.id)
      || null;
    const chId = (typeof characterData !== 'undefined' && characterData?.id)
      || (typeof myCharacter !== 'undefined' && myCharacter?.id)
      || playerCharId
      || null;
    if (chId && (
      (pr.reactorId && String(pr.reactorId) === String(chId)) ||
      (pr.reactorCharacterId && String(pr.reactorCharacterId) === String(chId))
    )) {
      return true;
    }
    const combatant = (combatState.combatants || []).find(c =>
      String(c.id) === String(pr.reactorId) ||
      (c.characterId && (String(c.characterId) === String(pr.reactorId) || (pr.reactorCharacterId && String(c.characterId) === String(pr.reactorCharacterId))))
    );
    if (combatant && isMyCombatant(combatant)) return true;
    return false;
  }

  function renderReactionModeToggleAndPill() {
    const modeBtn = document.getElementById('bg3-btn-reaction-mode');
    const mode = combatState.reactionMode || 'interactive';
    if (modeBtn) {
      modeBtn.classList.toggle('is-interactive', mode === 'interactive');
      modeBtn.classList.toggle('is-auto-only', mode === 'auto_only');
      modeBtn.classList.toggle('is-off', mode === 'off');
      if (mode === 'auto_only') {
        modeBtn.textContent = '🤖';
        modeBtn.title = 'Tepki Modu: Sadece Otomatik (Açılır pencere yok — Tıkla -> Kapalı)';
      } else if (mode === 'off') {
        modeBtn.textContent = '🚫';
        modeBtn.title = 'Tepki Modu: Kapalı (Tüm Tepkiler Devre Dışı — Tıkla -> Etkileşimli)';
      } else {
        modeBtn.textContent = '⚡';
        modeBtn.title = 'Tepki Modu: Etkileşimli (Tıkla -> Sadece Otomatik / Kapalı)';
      }
    }

    const pill = document.getElementById('bg3-pending-reaction-pill');
    const pillText = document.getElementById('bg3-pending-reaction-text');
    const pr = activeReactionPromptState || combatState.pendingReaction || null;
    if (pill && pillText) {
      if (combatState.active && pr && getReactionKeyFromObj(pr)) {
        pill.classList.remove('hidden');
        const remSec = pr.expiresAt ? Math.max(0, Math.ceil((pr.expiresAt - Date.now()) / 1000)) : Math.ceil((pr.timeoutMs || 10000) / 1000);
        pillText.textContent = `⏳ ${pr.reactorName || 'Hedef'} (${pr.label || pr.reactionKey || 'Tepki'}) • ${remSec}s`;
      } else {
        pill.classList.add('hidden');
      }
    }
  }

  function hideReactionPromptCard() {
    stopReactionTimerLoop();
    activeReactionPromptState = null;
    selectedReactionSlotLevel = null;
    lastSfxReactionPromptId = null;
    const card = document.getElementById('bg3-reaction-prompt');
    if (card) card.classList.add('hidden');
    renderReactionModeToggleAndPill();
  }

  function renderReactionPromptCard(pr) {
    stopReactionTimerLoop();
    activeReactionPromptState = pr || null;
    if (!pr || !combatState.active) {
      hideReactionPromptCard();
      return;
    }

    renderReactionModeToggleAndPill();
    const card = document.getElementById('bg3-reaction-prompt');
    if (!card || !isPendingReactionForMe(pr)) {
      if (card) card.classList.add('hidden');
      return;
    }

    const rxSfxKey = getReactionKeyFromObj(pr) || `${pr.reactionKey || 'rx'}:${pr.reactorId || ''}`;
    if (rxSfxKey && rxSfxKey !== lastSfxReactionPromptId) {
      lastSfxReactionPromptId = rxSfxKey;
      window.__webdnd_sfx?.play?.('reaction_prompt');
    }

    const titleEl = document.getElementById('bg3-rx-title');
    const summaryEl = document.getElementById('bg3-rx-summary');
    const timerTextEl = document.getElementById('bg3-rx-timer-text');
    const timerFillEl = document.getElementById('bg3-rx-timer-fill');
    const slotRowEl = document.getElementById('bg3-rx-slot-row');
    const slotOptsEl = document.getElementById('bg3-rx-slot-options');
    const btnUse = document.getElementById('bg3-rx-btn-use');

    const iconMap = {
      opportunity_attack: '⚔️',
      shield: '🛡️',
      counterspell: '✨',
      hellish_rebuke: '🔥'
    };
    const rxIcon = pr.icon || iconMap[pr.reactionKey] || '⚡';
    if (titleEl) {
      titleEl.textContent = `${rxIcon} ${pr.label || 'Tepki Fırsatı'} — ${pr.reactorName || ''}`;
    }
    if (summaryEl) {
      summaryEl.textContent = pr.summary || pr.summaryText || 'Tepki tetikleyicisi oluştu. Kullanmak istiyor musun?';
    }

    const slots = Array.isArray(pr.availableSlotLevels) ? pr.availableSlotLevels.map(Number).filter(n => n > 0) : [];
    if (slots.length > 0 && slotRowEl && slotOptsEl) {
      if (!selectedReactionSlotLevel || !slots.includes(selectedReactionSlotLevel)) {
        selectedReactionSlotLevel = (pr.defaultSlotLevel && slots.includes(Number(pr.defaultSlotLevel)))
          ? Number(pr.defaultSlotLevel)
          : slots[0];
      }
      slotRowEl.classList.remove('hidden');
      slotOptsEl.innerHTML = slots.map(lvl => (
        `<button type="button" class="bg3-rx-slot-pill ${lvl === selectedReactionSlotLevel ? 'is-selected' : ''}" data-rx-slot="${lvl}">Sev.${lvl}</button>`
      )).join('');
      slotOptsEl.querySelectorAll('[data-rx-slot]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          selectedReactionSlotLevel = parseInt(btn.dataset.rxSlot, 10) || slots[0];
          slotOptsEl.querySelectorAll('[data-rx-slot]').forEach(b => b.classList.toggle('is-selected', b === btn));
        });
      });
    } else if (slotRowEl) {
      selectedReactionSlotLevel = null;
      slotRowEl.classList.add('hidden');
    }

    if (btnUse) {
      btnUse.textContent = `${rxIcon} Tepki Ver`;
    }

    const totalMs = Math.max(1000, Number(pr.timeoutMs) || 10000);
    const expiresAt = Number(pr.expiresAt) || (Date.now() + totalMs);
    const updateCountdown = () => {
      const remMs = Math.max(0, expiresAt - Date.now());
      const pct = Math.max(0, Math.min(100, Math.round((remMs / totalMs) * 100)));
      if (timerTextEl) timerTextEl.textContent = `${(remMs / 1000).toFixed(1)}s`;
      if (timerFillEl) timerFillEl.style.width = `${pct}%`;
      renderReactionModeToggleAndPill();
      if (remMs <= 0) {
        stopReactionTimerLoop();
      }
    };

    card.classList.remove('hidden');
    updateCountdown();
    activeReactionTimerInterval = setInterval(updateCountdown, 100);
  }

  function closeReactionPrefsPopover() {
    const pop = document.getElementById('bg3-reaction-prefs-popover');
    if (pop) pop.classList.add('hidden');
  }

  function renderReactionPrefsPopoverContent() {
    const pop = document.getElementById('bg3-reaction-prefs-popover');
    if (!pop) return;
    const Rx = window.WebDndReactions;
    const c = currentHotbarCombatant || combatState.combatants?.[combatState.currentTurnIndex] || null;
    if (!c) {
      pop.classList.add('hidden');
      return;
    }
    const isDmUser = getIsDm();
    const canEdit = isDmUser || isMyCombatant(c);
    const isNpc = Boolean(c.isMarker);
    const rawPrefs = c.reaction_preferences || c.reactionPreferences
      || (typeof allPlayers !== 'undefined' ? allPlayers?.[c.id]?.character?.reaction_preferences : null)
      || (window.__webdnd_markers?.[c.id]?.reaction_preferences);
    const prefs = Rx?.normalizeReactionPreferences
      ? Rx.normalizeReactionPreferences(rawPrefs, isNpc)
      : { opportunity_attack: isNpc ? 'auto' : 'ask', shield: isNpc ? 'auto' : 'ask', counterspell: isNpc ? 'auto' : 'ask', hellish_rebuke: isNpc ? 'auto' : 'ask', ...(rawPrefs || {}) };

    const rows = [
      { key: 'opportunity_attack', label: '⚔️ Fırsat Saldırısı' },
      { key: 'shield', label: '🛡️ Kalkan (Shield)' },
      { key: 'counterspell', label: '✨ Karşı Büyü' },
      { key: 'hellish_rebuke', label: '🔥 Cehennem Azabı' }
    ];
    const modeBtns = [
      { val: 'auto', txt: 'Oto' },
      { val: 'ask', txt: 'Sor' },
      { val: 'off', txt: 'Kapalı' }
    ];

    pop.innerHTML = `
      <div class="bg3-rx-pref-header">
        <span>⚡ Tepki Tercihleri (${escapeHtml(c.name || 'Karakter')})</span>
        <button type="button" class="bg3-dm-pop-close" id="bg3-rx-pref-close">✕</button>
      </div>
      <div class="bg3-rx-pref-list">
        ${rows.map(r => `
          <div class="bg3-rx-pref-row">
            <span class="bg3-rx-pref-name">${r.label}</span>
            <div class="bg3-rx-pref-seg">
              ${modeBtns.map(m => `
                <button type="button" class="bg3-rx-pref-opt ${(prefs[r.key] || 'ask') === m.val ? 'is-active' : ''}" data-pref-key="${r.key}" data-pref-val="${m.val}" ${canEdit ? '' : 'disabled'}>${m.txt}</button>
              `).join('')}
            </div>
          </div>
        `).join('')}
      </div>
    `;

    pop.querySelector('#bg3-rx-pref-close')?.addEventListener('click', (e) => {
      e.stopPropagation();
      closeReactionPrefsPopover();
    });

    pop.querySelectorAll('[data-pref-key]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!canEdit || typeof socket === 'undefined') return;
        const k = btn.dataset.prefKey;
        const v = btn.dataset.prefVal;
        const nextPrefs = { ...prefs, [k]: v };
        c.reaction_preferences = nextPrefs;
        const tType = c.isMarker ? 'marker' : 'character';
        const tId = c.isMarker ? c.id : (c.characterId || c.id);
        socket.emit('updateReactionPreferences', {
          targetType: tType,
          targetId: tId,
          combatantId: c.id,
          preferences: nextPrefs
        });
        renderReactionPrefsPopoverContent();
      });
    });
  }

  /**
   * BG3 İnisiyatif Barını ve Kartlarını Çizer
   */
  function resolveCombatantCardDeathStatus(c) {
    const ds = c.deathSaves || c.death_saves || null;
    const curHpNum = c.hpCurrent !== null && c.hpCurrent !== undefined ? Number(c.hpCurrent) : null;
    if (curHpNum !== null && Number.isFinite(curHpNum) && curHpNum > 0) {
      return 'alive';
    }
    if (ds?.status) return ds.status;
    const usesDs = c.isMarker ? Boolean(c.uses_death_saves ?? c.usesDeathSaves) : true;
    if (c.isDead || (curHpNum !== null && curHpNum <= 0 && !usesDs)) return 'dead';
    if (curHpNum !== null && curHpNum <= 0 && usesDs) return 'downed';
    return 'alive';
  }

  function buildCombatCardRenderKey(c, idx, isActive, isSelectedTarget, isDm) {
    const ds = c.deathSaves || c.death_saves || null;
    const dsStatus = resolveCombatantCardDeathStatus(c);
    const effSig = Array.isArray(c.activeEffects)
      ? c.activeEffects.map(e => `${e.id || ''}:${e.duration ?? ''}:${e.icon || ''}:${e.name || ''}`).join(',')
      : '';
    const r = c.turnResources;
    const resSig = r
      ? `${r.action?.current ?? ''}/${r.action?.max ?? ''};${r.bonusAction?.current ?? ''}/${r.bonusAction?.max ?? ''};${r.reaction?.current ?? ''}/${r.reaction?.max ?? ''};${r.movement?.current ?? ''}/${r.movement?.max ?? ''}`
      : 'none';
    return [
      c.id,
      idx,
      isActive ? 1 : 0,
      isSelectedTarget ? 1 : 0,
      isDm ? 1 : 0,
      c.isMarker ? 1 : 0,
      c.role || '',
      c.objectType || '',
      c.name || '',
      c.imgUrl || '',
      c.color || '',
      c.hpCurrent ?? '',
      c.hpMax ?? '',
      dsStatus,
      ds?.successes ?? 0,
      ds?.failures ?? 0,
      c.total ?? 0,
      c.roll ?? 0,
      c.chrMod ?? '',
      c.dexMod ?? '',
      c.dexStat ?? '',
      c.stats?.dex ?? '',
      c.chrStat ?? '',
      c.chrBonus ?? '',
      c.concentration ? (c.concentration.spellName || '1') : '',
      effSig,
      resSig
    ].join('|');
  }

  function renderCombatBar() {
    if (!combatState.active || !combatState.combatants || combatState.combatants.length === 0) {
      lastHotbarStructureSig = null;
      window.__webdnd_combatActive = false;
      if (typeof window.__webdnd_refreshDarknessBars === 'function') {
        window.__webdnd_refreshDarknessBars();
      }
      if (typeof window.__webdnd_updateTurnInfo === 'function') {
        window.__webdnd_updateTurnInfo(null);
      }

      if (window.__webdnd_targeting?.isActive?.()) {
        window.__webdnd_targeting.cancel(true);
      }
      container.classList.add('hidden');
      closeDmResourcePopover();
      closeReactionPrefsPopover();
      hideReactionPromptCard();
      if (bottomHotbar) {
        bottomHotbar.classList.add('hidden');
        bottomHotbar.style.display = 'none';
      }
      if (floatingBtn) floatingBtn.classList.remove('active');
      if (floatingBtnBadge) floatingBtnBadge.classList.add('hidden');
      if (dmCombatBtn) dmCombatBtn.classList.remove('active');
      if (dmAoeBtn) dmAoeBtn.classList.add('hidden');
      updateMapActiveTokenHighlight(null);
      lastSyncedAttackerTurnKey = null;
      renderGlobalRestBar();
      return;
    }

    window.__webdnd_combatActive = true;
    if (typeof window.__webdnd_refreshDarknessBars === 'function') {
      window.__webdnd_refreshDarknessBars();
    }

    // Barı göster
    container.classList.remove('hidden');
    if (floatingBtn) floatingBtn.classList.add('active');
    if (floatingBtnBadge) {
      floatingBtnBadge.classList.remove('hidden');
      floatingBtnBadge.textContent = t('combat_round_display', { n: combatState.round }, `Round ${combatState.round}`);
    }
    if (dmCombatBtn) dmCombatBtn.classList.add('active');
    if (dmAoeBtn && typeof role !== 'undefined' && role === 'dm') {
      dmAoeBtn.classList.remove('hidden');
    }

    // Tur sayacı
    if (roundDisplay) {
      roundDisplay.textContent = t('combat_round_display', { n: combatState.round }, `Round ${combatState.round}`);
    }
    renderStrictRulesToggles();
    renderGlobalRestBar();
    if (combatState.pendingReaction) {
      if (getReactionKeyFromObj(activeReactionPromptState) !== getReactionKeyFromObj(combatState.pendingReaction)) {
        renderReactionPromptCard(combatState.pendingReaction);
      }
    } else if (activeReactionPromptState) {
      hideReactionPromptCard();
    }

    const activeIdx = combatState.currentTurnIndex;
    const activeCombatant = combatState.combatants[activeIdx] || null;

    if (activeCombatant) {
      updateMapActiveTokenHighlight(activeCombatant.id);
      renderBottomHotbar(activeCombatant);

      // Kenan modu kontrol paneli tur kartını güncelle
      if (typeof window.__webdnd_updateTurnInfo === 'function') {
        window.__webdnd_updateTurnInfo(activeCombatant);
      }

      // Turu olan tokeni otomatik olarak DM saldırı panelinde "Saldıran" olarak seç ve önceki hedefleri temizle
      const currentTurnKey = `${combatState.round}:${activeIdx}:${activeCombatant.id}`;
      if (lastSyncedAttackerTurnKey !== currentTurnKey) {
        lastSyncedAttackerTurnKey = currentTurnKey;
        if (typeof role !== 'undefined' && role === 'dm' && typeof window.__webdnd_onCombatTurnActive === 'function') {
          window.__webdnd_onCombatTurnActive(activeCombatant);
        }
      }
    } else {
      lastSyncedAttackerTurnKey = null;
      if (bottomHotbar) {
        bottomHotbar.classList.add('hidden');
        bottomHotbar.style.display = 'none';
      }
      if (typeof window.__webdnd_updateTurnInfo === 'function') {
        window.__webdnd_updateTurnInfo(null);
      }
    }

    const buildCombatCardElement = (c, idx, isSelectedTarget) => {
      const isActive = idx === activeIdx;
      const ds = c.deathSaves || c.death_saves || null;
      const dsStatus = resolveCombatantCardDeathStatus(c);
      const isDead = Boolean(dsStatus === 'dead');
      const isDowned = Boolean(dsStatus === 'downed');
      const isStabilized = Boolean(dsStatus === 'stabilized');

      const card = document.createElement('div');
      card.className = 'bg3-combat-card';
      card.dataset.id = c.id;
      card.dataset.index = idx;

      if (isActive) {
        card.classList.add('active-turn');
      }
      if (isDead) {
        card.classList.add('is-dead', 'card-state-dead');
      } else if (isDowned) {
        card.classList.add('card-state-downed');
      } else if (isStabilized) {
        card.classList.add('card-state-stabilized');
      }

      // Tip / Rol Sınıfları
      if (c.isMarker) {
        card.classList.add('card-enemy');
        if (c.objectType === 'explosive') {
          card.classList.add('card-object-explosive');
        } else if (c.objectType === 'aura') {
          card.classList.add('card-object-aura');
        } else if (c.objectType === 'spawner') {
          card.classList.add('card-object-spawner');
        }
      } else if (c.role === 'dm') {
        card.classList.add('card-dm');
      } else {
        card.classList.add('card-player');
      }

      card.dataset.id = String(c.id);
      if (c.characterId) card.dataset.characterId = String(c.characterId);
      if (c.isMarker) card.dataset.isMarker = "true";

      if (isSelectedTarget) {
        card.classList.add('card-target-selected');
      }

      // Border rengini token rengine uyarla
      if (c.color) {
        card.style.setProperty('--token-theme-color', c.color);
      }

      // Aktif Durum Efektleri Görsel Vurgusu (Felçli, Yanan, Durdurulamaz, Barınak)
      if (c.activeEffects && c.activeEffects.length > 0) {
        const hasParalyzed = c.activeEffects.some(e => {
          const n = (e.name || '').toLowerCase();
          return Boolean(e.effects?.paralyzed || e.id === 'preset_paralyzed' || n.includes('felç') || n.includes('paralyz') || e.icon === '⚡');
        });
        const hasBurning = c.activeEffects.some(e => {
          const n = (e.name || '').toLowerCase();
          return Boolean(e.id === 'preset_burn' || e.icon === '🔥' || n.includes('yan') || n.includes('burn') || n.includes('ateş') || n.includes('alev') || (e.effects?.dotDamage && !n.includes('zehir') && !n.includes('kan')));
        });
        const hasUnstoppable = c.activeEffects.some(e => {
          const n = (e.name || '').toLowerCase();
          return Boolean(e.effects?.unstoppable || e.id === 'preset_unstoppable' || n.includes('durdurulamaz') || n.includes('unstoppable'));
        });
        const hasShelter = c.activeEffects.some(e => {
          const n = (e.name || '').toLowerCase();
          return Boolean(e.effects?.shelter || e.id === 'preset_shelter' || n.includes('barınak') || n.includes('shelter') || e.icon === '🛡️');
        });

        if (hasParalyzed) card.classList.add('card-status-paralyzed');
        if (hasBurning) card.classList.add('card-status-burning');
        if (hasUnstoppable) card.classList.add('card-status-unstoppable');
        if (hasShelter) card.classList.add('card-status-shelter');
      }

      // 1. Portre / Görsel Alanı
      const portraitWrap = document.createElement('div');
      portraitWrap.className = 'bg3-card-portrait-wrap';

      if (c.imgUrl) {
        const img = document.createElement('img');
        img.className = 'bg3-card-avatar';
        img.src = c.imgUrl;
        img.alt = c.name;
        img.loading = 'lazy';
        img.onerror = () => {
          img.style.display = 'none';
          const initSpan = document.createElement('span');
          initSpan.className = 'bg3-card-initial-fallback';
          initSpan.textContent = (c.name || '?').charAt(0).toUpperCase();
          portraitWrap.appendChild(initSpan);
        };
        portraitWrap.appendChild(img);
      } else {
        const initial = document.createElement('div');
        initial.className = 'bg3-card-initial';
        initial.style.backgroundColor = c.color || '#3498db';
        initial.textContent = (c.name || '?').charAt(0).toUpperCase();
        portraitWrap.appendChild(initial);
      }

      // 2. Ölüm & Baygınlık Katmanı (Dead / Downed / Stabilized overlay)
      if (isDead) {
        const deathOverlay = document.createElement('div');
        deathOverlay.className = 'bg3-card-death-overlay';
        deathOverlay.innerHTML = '<span class="bg3-death-skull">💀</span>';
        portraitWrap.appendChild(deathOverlay);
      } else if (isDowned || isStabilized) {
        const dsPips = document.createElement('div');
        dsPips.className = 'bg3-card-death-pips';
        if (isStabilized) {
          dsPips.innerHTML = '<span title="Stabilize (0 HP)">🕊️ Stabil</span>';
        } else {
          const sCnt = Number(ds?.successes) || 0;
          const fCnt = Number(ds?.failures) || 0;
          let pHtml = '';
          for (let i = 0; i < 3; i++) pHtml += `<span class="token-death-dot is-succ ${i < sCnt ? 'is-filled' : ''}"></span>`;
          pHtml += '<span class="token-death-sep"></span>';
          for (let i = 0; i < 3; i++) pHtml += `<span class="token-death-dot is-fail ${i < fCnt ? 'is-filled' : ''}"></span>`;
          dsPips.innerHTML = pHtml;
          dsPips.title = `Ölüm Zarları — Başarı: ${sCnt}/3 | Hata: ${fCnt}/3`;
        }
        portraitWrap.appendChild(dsPips);
      }

      // 3. İnisiyatif Rozeti (Zar sonucu - Mouse hover ile gözükür)
      const initBadge = document.createElement('div');
      initBadge.className = 'bg3-card-init-badge';
      const hasDexInit = c.dexStat != null || c.stats?.dex != null;
      const initMod = c.chrMod ?? c.dexMod ?? 0;
      const modSign = initMod >= 0 ? `+${initMod}` : `${initMod}`;
      if (hasDexInit) {
        const dScore = c.dexStat ?? c.stats?.dex ?? 10;
        initBadge.title = `İnisiyatif: 1d20(${c.roll || 0}) + İnisiyatif Mod(${modSign}) = ${c.total || 0}\nDEX: ${dScore} (Ek Bonus: ${c.chrBonus || 0})`;
      } else {
        initBadge.title = `İnisiyatif: 1d20(${c.roll || 0}) + Mod(${modSign}) = ${c.total || 0}\nStat: ${c.chrStat || 10} (+${c.chrBonus || 0})`;
      }
      initBadge.innerHTML = `<span class="bg3-badge-val">${c.total || 0}</span>`;
      portraitWrap.appendChild(initBadge);

      // 4. Mini HP Barı
      if (c.hpCurrent != null && c.hpMax != null && c.hpMax > 0) {
        const hpBarContainer = document.createElement('div');
        hpBarContainer.className = 'bg3-card-hp-track';
        const hpPercent = Math.min(100, Math.max(0, (c.hpCurrent / c.hpMax) * 100));
        
        let hpColor = '#22c55e'; // Yeşil
        if (hpPercent <= 25) hpColor = '#ef4444'; // Kırmızı
        else if (hpPercent <= 50) hpColor = '#f59e0b'; // Sarı

        hpBarContainer.innerHTML = `
          <div class="bg3-card-hp-fill" style="width: ${hpPercent}%; background-color: ${hpColor};"></div>
          <span class="bg3-card-hp-text">${c.hpCurrent}/${c.hpMax}</span>
        `;
        portraitWrap.appendChild(hpBarContainer);
      }

      // 4.5. Aktif Durum Efektleri Şeridi (Status Strip) & Odaklanma Rozeti
      if (c.concentration) {
        const concDot = document.createElement('span');
        concDot.className = 'bg3-card-conc-badge';
        concDot.textContent = 'C';
        concDot.title = `🔮 Odaklanma: ${c.concentration.spellName || 'Büyü'}${getIsDm() ? ' (Sağ tık: Boz)' : ''}`;
        if (getIsDm()) {
          concDot.addEventListener('contextmenu', (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            if (typeof socket !== 'undefined') {
              const targetType = c.isMarker ? 'marker' : 'character';
              const targetId = c.isMarker ? c.id : (c.characterId || c.id);
              socket.emit('dmManageConcentration', { mode: 'break', targetType, targetId });
            }
          });
        }
        portraitWrap.appendChild(concDot);
      }
      if (c.activeEffects && c.activeEffects.length > 0) {
        const statusStrip = document.createElement('div');
        statusStrip.className = 'bg3-card-status-strip';
        const formatChipTip = (eff) => {
          const durText = (eff.duration != null && eff.duration > 0) ? `${eff.duration}` : '∞';
          return window.WebDndConditions?.formatConditionRichTooltip
            ? window.WebDndConditions.formatConditionRichTooltip(eff)
            : `${eff.icon || '✨'} ${eff.name} (${durText}): ${formatEffectDescription(eff.effects)}`;
        };
        const trunc = window.WebDndUiHelpers?.truncateBadgeList
          ? window.WebDndUiHelpers.truncateBadgeList(c.activeEffects, 3, formatChipTip)
          : {
              visible: c.activeEffects.slice(0, 3),
              overflowCount: Math.max(0, c.activeEffects.length - 3),
              overflowTooltip: c.activeEffects.slice(3).map(formatChipTip).join('\n'),
              fullTooltip: c.activeEffects.map(formatChipTip).join('\n')
            };

        trunc.visible.forEach(eff => {
          const chip = document.createElement('span');
          chip.className = 'bg3-status-chip';
          const durText = (eff.duration != null && eff.duration > 0) ? `${eff.duration}` : '∞';
          const richDesc = formatChipTip(eff);
          chip.title = `${richDesc}${getIsDm() ? '\n(DM: Sağ tık ile kaldır)' : ''}`;
          chip.innerHTML = `
            <span class="status-chip-icon">${eff.icon || '✨'}</span>
            <span class="status-chip-dur">${durText}</span>
          `;

          // DM sağ tık ile efekti silebilir
          chip.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (typeof role !== 'undefined' && role === 'dm' && typeof socket !== 'undefined') {
              const targetType = c.isMarker ? 'marker' : 'character';
              const targetId = c.isMarker ? c.id : (c.characterId || c.id);
              socket.emit('removeStatusEffect', { targetType, targetId, effectId: eff.id });
            }
          });

          statusStrip.appendChild(chip);
        });
        if (trunc.overflowCount > 0) {
          const overChip = document.createElement('span');
          overChip.className = 'bg3-status-chip is-overflow';
          overChip.textContent = `+${trunc.overflowCount}`;
          overChip.title = trunc.overflowTooltip || trunc.fullTooltip;
          statusStrip.appendChild(overChip);
        }
        portraitWrap.appendChild(statusStrip);
      }

      card.appendChild(portraitWrap);

      // 5. Karakter Adı Etiketi
      const nameLabel = document.createElement('div');
      nameLabel.className = 'bg3-card-name-label';
      if (c.objectType === 'explosive') {
        nameLabel.innerHTML = `<span class="bg3-card-object-tag tag-explosive">💣 ${t('explosive_tag', {}, 'EXPLOSIVE')}</span> ${escapeHtml(c.name || t('object_fallback', {}, 'Object'))}`;
      } else if (c.objectType === 'aura') {
        nameLabel.innerHTML = `<span class="bg3-card-object-tag tag-aura">🔮 ${t('totem_tag', {}, 'TOTEM')}</span> ${escapeHtml(c.name || t('object_fallback', {}, 'Object'))}`;
      } else if (c.objectType === 'spawner') {
        nameLabel.innerHTML = `<span class="bg3-card-object-tag tag-spawner">🌀 ${t('spawner_tag', {}, 'SPAWNER')}</span> ${escapeHtml(c.name || t('nest_fallback', {}, 'Spawner'))}`;
      } else {
        nameLabel.textContent = c.name || t('unknown', {}, 'Unknown');
      }
      nameLabel.title = c.name || t('unknown', {}, 'Unknown');
      card.appendChild(nameLabel);

      // 6. Aktif Sıra Banner'ı (Görseldeki "Za'krug" gibi alt banner)
      if (isActive) {
        const activeBanner = document.createElement('div');
        activeBanner.className = 'bg3-active-name-banner';
        const objBadge = c.objectType === 'explosive' ? '💣 ' : (c.objectType === 'aura' ? '🔮 ' : (c.objectType === 'spawner' ? '🌀 ' : ''));
        activeBanner.innerHTML = `<span class="bg3-active-name-text">${objBadge}${escapeHtml(c.name)}</span>`;
        card.appendChild(activeBanner);
      }

      // 7. Mini Kaynak Göstergeleri (Action / Bonus / Reaction) & DM Hızlı Kaynak Butonu
      const cRes = c.turnResources;
      if (cRes) {
        const pipRow = document.createElement('div');
        pipRow.className = 'bg3-card-res-pips';
        const mkPips = (pool, kind) => {
          const cur = Math.max(0, Number(pool?.current) ?? 1);
          const max = Math.max(0, Number(pool?.max) ?? 1);
          const total = Math.max(cur, max);
          let out = '';
          for (let i = 0; i < total; i++) {
            const cls = i < cur ? (i >= max ? 'is-overflow' : 'is-filled') : 'is-empty';
            out += `<span class="bg3-card-pip is-${kind} ${cls}"></span>`;
          }
          return out;
        };
        const moveCur = Math.max(0, Number(cRes.movement?.current) || 0);
        const moveMax = Math.max(0, Number(cRes.movement?.max) || 30);
        pipRow.innerHTML = `${mkPips(cRes.action, 'action')}${mkPips(cRes.bonusAction, 'bonus')}${mkPips(cRes.reaction, 'reaction')}`;
        pipRow.title = `Aksiyon: ${cRes.action?.current ?? 0}/${cRes.action?.max ?? 1} • Bonus: ${cRes.bonusAction?.current ?? 0}/${cRes.bonusAction?.max ?? 1} • Tepki: ${cRes.reaction?.current ?? 0}/${cRes.reaction?.max ?? 1} • Hareket: ${moveCur}/${moveMax} ft`;
        card.appendChild(pipRow);
      }

      if (getIsDm()) {
        const dmResBtn = document.createElement('button');
        dmResBtn.type = 'button';
        dmResBtn.className = 'bg3-card-dm-res-btn';
        dmResBtn.textContent = '⚡';
        dmResBtn.title = 'Tur Kaynaklarını Düzenle / DM Override';
        dmResBtn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          if (openDmPopoverCombatantId === String(c.id)) {
            closeDmResourcePopover();
          } else {
            openDmResourcePopover(c.id, card);
          }
        });
        card.appendChild(dmResBtn);
      }

      // Tıklama Olayı: Haritada tokene git / Ctrl+Click ile hedef seç / DM ise sırayı geçir
      card.addEventListener('click', (e) => {
        if (window.__webdnd_isTargetingActive && window.__webdnd_isTargetingActive()) return;
        e.stopPropagation();

        // Ctrl+Click ile kart üzerinden de doğrudan hedef seçilebilsin
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          const targetInfo = {
            type: c.isMarker ? 'marker' : 'character',
            id: c.isMarker ? c.id : (c.characterId || c.id),
            name: c.name,
            data: c
          };
          if (typeof window.__webdnd_ctrlClickTarget === 'function') {
            window.__webdnd_ctrlClickTarget(targetInfo, null);
          }
          return;
        }

        focusTokenOnMap(c.id);

        if (typeof role !== 'undefined' && role === 'dm') {
          if (typeof window.__webdnd_onCombatTurnActive === 'function') {
            window.__webdnd_onCombatTurnActive(c);
          }
          if (idx !== combatState.currentTurnIndex && typeof socket !== 'undefined') {
            socket.emit('setCombatTurn', idx);
          }
        }
      });

      return card;
    };

    const viewerIsDm = getIsDm();
    const existingCardsById = new Map();
    Array.from(cardsTrack.children).forEach(node => {
      const idKey = node.dataset?.id ? String(node.dataset.id) : null;
      if (idKey && !existingCardsById.has(idKey)) {
        existingCardsById.set(idKey, node);
      } else {
        node.remove();
      }
    });

    const nextIdsSet = new Set();
    const nextNodes = combatState.combatants.map((c, idx) => {
      const idStr = String(c.id);
      nextIdsSet.add(idStr);
      const isActive = idx === activeIdx;
      const cardTargetType = c.isMarker ? 'marker' : 'character';
      const cardTargetId = c.isMarker ? c.id : (c.characterId || c.id);
      const isSelectedTarget = Boolean(
        typeof window.__webdnd_isTargetSelected === 'function' &&
        window.__webdnd_isTargetSelected(cardTargetType, cardTargetId)
      );
      const renderKey = buildCombatCardRenderKey(c, idx, isActive, isSelectedTarget, viewerIsDm);
      const existingCard = existingCardsById.get(idStr);
      if (existingCard && existingCard.dataset.renderKey === renderKey) {
        return existingCard;
      }
      const freshCard = buildCombatCardElement(c, idx, isSelectedTarget);
      freshCard.dataset.renderKey = renderKey;
      if (existingCard) {
        existingCard.replaceWith(freshCard);
      }
      return freshCard;
    });

    existingCardsById.forEach((node, idStr) => {
      if (!nextIdsSet.has(idStr)) node.remove();
    });

    nextNodes.forEach((node, idx) => {
      const curAtIdx = cardsTrack.children[idx];
      if (curAtIdx !== node) {
        cardsTrack.insertBefore(node, curAtIdx || null);
      }
    });

    if (openDmPopoverCombatantId) {
      const stillPresent = combatState.combatants.find(item => String(item.id) === String(openDmPopoverCombatantId));
      const pop = document.getElementById('bg3-dm-res-popover');
      if (stillPresent && pop) {
        openDmResourcePopover(openDmPopoverCombatantId, null);
      } else {
        closeDmResourcePopover();
      }
    }

    // Kartların çizimi tamamlandı
  }

  /**
   * Belirli bir presetin kısa zar özetini üretir (örn: 2d6+STR).
   */
  function formatPresetShortDice(preset) {
    if (!preset) return '';
    const parts = [];
    const pools = preset.dicePools || {};

    const extractDice = (p) => {
      if (!p) return;
      if (p.dice && typeof p.dice === 'object') {
        [4, 6, 8, 10, 12, 20].forEach(sides => {
          const count = p.dice[sides] || p.dice[`d${sides}`] || 0;
          if (count > 0) parts.push(`${count}d${sides}`);
        });
      } else if (p.count > 0 && p.sides > 0) {
        parts.push(`${p.count}d${p.sides}`);
      }
    };

    extractDice(pools.phys || pools.physical);
    extractDice(pools.elem1);
    extractDice(pools.elem2);
    extractDice(pools.spell);

    let diceStr = parts.join('+') || '1d20';
    if (preset.stat) {
      diceStr += `+${preset.stat}`;
    }
    if (preset.extraDamage) {
      const sign = preset.extraDamage > 0 ? `+${preset.extraDamage}` : `${preset.extraDamage}`;
      diceStr += sign;
    }
    return diceStr;
  }

  let activeHotbarCategory = 'all'; // 'all' | 'weapons' | 'spells' | 'custom'
  let lastHotbarStructureSig = null;

  function resolveFullCombatantEntity(combatant) {
    if (!combatant) return null;
    if (combatant.isMarker) {
      const m = window.__webdnd_markers?.[combatant.id];
      if (m) {
        return {
          ...combatant,
          ...m,
          stats: m.stats || combatant.stats,
          inventory: m.inventory || combatant.inventory || [],
          equipment: m.equipment || combatant.equipment || {},
          used_weapon_actions: m.used_weapon_actions || combatant.used_weapon_actions || [],
          item_ability_uses: m.item_ability_uses || combatant.item_ability_uses || {}
        };
      }
    } else if (typeof allPlayers !== 'undefined') {
      const pEntry = Object.values(allPlayers).find(
        p => p.id === combatant.id || (p.character && String(p.character.id) === String(combatant.characterId || combatant.id))
      );
      if (pEntry?.character) {
        const ch = pEntry.character;
        return {
          ...combatant,
          ...ch,
          id: combatant.id,
          characterId: ch.id,
          stats: ch.stats || combatant.stats,
          inventory: ch.inventory || combatant.inventory || [],
          equipment: ch.equipment || combatant.equipment || {},
          used_weapon_actions: ch.used_weapon_actions || combatant.used_weapon_actions || [],
          item_ability_uses: ch.item_ability_uses || combatant.item_ability_uses || {},
          spell_slots: ch.spell_slots || combatant.spell_slots || {}
        };
      }
    }
    return combatant;
  }

  let currentHotbarCombatant = null;
  let currentHotbarSelectedPreset = null;

  function evaluateSlotResourceAccess(actionObj, activeCombatant) {
    const AE = getAE();
    const isDm = getIsDm();
    const strictRules = combatState.strictRules !== false;
    const normCost = AE
      ? AE.normalizeActionCost(actionObj.actionCost)
      : (actionObj.actionCost === 'bonus' ? 'bonus_action' : (actionObj.actionCost || 'action'));

    const mergedOv = getMergedOverridesForCombatant(activeCombatant, currentHotbarCombatant);
    const effectiveCost = (actionObj.isCommonAction && actionObj.commonActionId && AE)
      ? AE.getEffectiveCommonActionCost(actionObj.commonActionId, { commonActionOverrides: mergedOv })
      : normCost;

    const canPlayerTurn = isDm || !strictRules || isMyActiveTurn(activeCombatant) || (effectiveCost === 'reaction' && isMyCombatant(activeCombatant));
    const tr = activeCombatant?.turnResources || (AE ? AE.createTurnResources(currentHotbarCombatant || activeCombatant, activeCombatant?.activeEffects || []) : null);

    const evalRes = AE && tr
      ? AE.evaluateActionSpend(tr, {
          actionCost: effectiveCost,
          isWeaponAutoAction: Boolean(actionObj.isWeaponAutoAction),
          isWeaponAbility: Boolean(actionObj.isWeaponAbility),
          isOffHandAttack: Boolean(actionObj.isOffHandAttack),
          isCommonAction: Boolean(actionObj.isCommonAction),
          commonActionId: actionObj.commonActionId || null,
          attackType: actionObj.attackType || 'physical',
          actionNature: actionObj.actionNature || 'damage',
          consumesSpellSlot: Boolean(actionObj.consumesSpellSlot)
        }, { isDm, strictRules })
      : { allowed: true, requiresOverride: false, usedExtraAttack: false, costType: effectiveCost, reason: '' };

    return {
      cost: effectiveCost,
      costLabel: AE ? AE.getActionCostLabel(effectiveCost) : getActionCostShortBadge(effectiveCost).label,
      canPlayerTurn,
      allowed: canPlayerTurn && evalRes.allowed,
      requiresOverride: evalRes.requiresOverride,
      conditionLocked: Boolean(evalRes.conditionLocked),
      reasonCode: evalRes.reasonCode || null,
      usedExtraAttack: evalRes.usedExtraAttack,
      reason: !canPlayerTurn ? 'Sadece kendi turunda kullanabilirsin' : (evalRes.reason || '')
    };
  }

  function showHotbarRichTooltip(slotEl, actionObj, activeCombatant) {
    const tt = document.getElementById('bg3-hotbar-rich-tooltip');
    if (!tt || !actionObj) return;

    const meta = actionObj.bg3TooltipMeta;
    const rarity = meta?.rarity || actionObj.rarity || 'common';
    const targetingObj = window.__webdnd_targeting?.normalizeTargeting
      ? window.__webdnd_targeting.normalizeTargeting(actionObj)
      : { targetType: actionObj.targetType || 'single', aoeRadius: actionObj.aoeRadius || 2, maxTargets: actionObj.maxTargets || 1 };

    const access = evaluateSlotResourceAccess(actionObj, activeCombatant);
    let economyNoteHtml = '';
    if (!access.canPlayerTurn) {
      economyNoteHtml = `<div class="bg3-tt-economy is-blocked">⏳ ${escapeHtml(access.reason)}</div>`;
    } else if (!access.allowed) {
      economyNoteHtml = `<div class="bg3-tt-economy is-blocked">🚫 ${escapeHtml(access.reason)}</div>`;
    } else if (access.requiresOverride) {
      const ovMsg = access.reasonCode === 'condition_locked'
        ? (access.reason || 'Durum Kilidi — DM Override')
        : 'Kaynak tükendi — DM olarak zorla kullan';
      economyNoteHtml = `<div class="bg3-tt-economy is-override">⚠️ ${escapeHtml(ovMsg)}</div>`;
    } else if (access.usedExtraAttack) {
      const rem = Number(activeCombatant?.turnResources?.extraAttacks?.remaining) || 1;
      economyNoteHtml = `<div class="bg3-tt-economy is-extra">⚔️ Ekstra Saldırı hakkı harcar (${rem} hak kalan)</div>`;
    }

    let html = '';
    if (meta) {
      const propChips = (meta.properties || []).map(p => `<span class="bg3-tt-prop-chip">${escapeHtml(p)}</span>`).join('');
      html = `
        <div class="bg3-tt-header">
          <div>
            <div class="bg3-tt-title rarity-${escapeHtml(rarity)}">${escapeHtml(actionObj.name)}</div>
            <div style="font-size:10px; color:#94a3b8;">${escapeHtml(meta.weaponName || '')}</div>
          </div>
          <span class="bg3-tt-slot-pill">${escapeHtml(meta.slotLabel)} • ${escapeHtml(access.costLabel)}</span>
        </div>
        <div class="bg3-tt-row"><span class="bg3-tt-label">Saldırı Statı:</span><span class="bg3-tt-val">${escapeHtml(meta.statLabel)}</span></div>
        <div class="bg3-tt-row"><span class="bg3-tt-label">İsabet Zarı:</span><span class="bg3-tt-val" style="color:#6ee7b7;">${escapeHtml(meta.attackBonusText)}</span></div>
        <div class="bg3-tt-row"><span class="bg3-tt-label">Menzil:</span><span class="bg3-tt-val">${escapeHtml(meta.rangeText)}</span></div>
        <div class="bg3-tt-dmg">💥 Hasar: ${escapeHtml(meta.damageFormulaText)}</div>
        ${meta.saveDcText ? `<div class="bg3-tt-save">🎲 ${escapeHtml(meta.saveDcText)}</div>` : ''}
        ${propChips ? `<div class="bg3-tt-props">${propChips}</div>` : ''}
        ${meta.cooldownText ? `<div class="bg3-tt-cooldown" style="color:${actionObj.isOnCooldown ? '#f87171' : '#fcd34d'};">${escapeHtml(meta.cooldownText)}</div>` : ''}
        ${economyNoteHtml}
      `;
    } else {
      const diceStr = formatPresetShortDice(actionObj);
      const restLblMap = { per_turn: 'Her Tur', short_rest: 'Kısa Dinlenme', long_rest: 'Uzun Dinlenme' };
      const kindLabel = actionObj.isItemAbility
        ? `✨ ${actionObj.sourceItemName || 'Eşya Yeteneği'}`
        : (actionObj.consumesSpellSlot
            ? `Seviye ${actionObj.baseSpellLevel || 1} Büyü`
            : (actionObj.attackType === 'spell' ? 'Cantrip' : 'Özel Yetenek'));
      const tgtText = targetingObj.targetType === 'aoe'
        ? `Alan (${targetingObj.aoeRadius} Kare)`
        : (targetingObj.targetType === 'multi' ? `Çoklu (${targetingObj.maxTargets} Hedef)` : 'Tek Hedef');
      let remainHtml = '';
      if (actionObj.isItemAbility) {
        const restLbl = restLblMap[actionObj.restType] || 'Kısa Dinlenme';
        const cap = Math.max(1, Number(actionObj.maxCharges ?? 1));
        const rem = Number(actionObj.remainingCharges ?? cap);
        remainHtml = `<div class="bg3-tt-row"><span class="bg3-tt-label">Eşya Şarjı:</span><span class="bg3-tt-val" style="color:${rem > 0 ? '#e9d5ff' : '#f87171'};">${rem} / ${cap} (${escapeHtml(restLbl)} • Slot Harcamaz)</span></div>`;
      } else if (actionObj.consumesSpellSlot && activeCombatant) {
        const bLvl = Math.max(1, parseInt(actionObj.baseSpellLevel || 1, 10) || 1);
        const slots = activeCombatant.spell_slots || {};
        const entry = slots[String(bLvl)];
        const curS = entry && typeof entry === 'object' ? parseInt(entry.current ?? 0, 10) : parseInt(slots[`lvl${bLvl}`], 10);
        const maxS = entry && typeof entry === 'object' ? parseInt(entry.max ?? curS ?? 0, 10) : parseInt(slots[`max_lvl${bLvl}`], 10);
        if (!Number.isNaN(curS)) {
          remainHtml = `<div class="bg3-tt-row"><span class="bg3-tt-label">Kalan Slot (Lv${bLvl}):</span><span class="bg3-tt-val" style="color:#7dd3fc;">${curS} / ${Number.isNaN(maxS) ? curS : Math.max(curS, maxS)}</span></div>`;
        }
      }
      html = `
        <div class="bg3-tt-header">
          <div class="bg3-tt-title">${escapeHtml(actionObj.name)}</div>
          <span class="bg3-tt-slot-pill">${escapeHtml(kindLabel)} • ${escapeHtml(access.costLabel)}</span>
        </div>
        <div class="bg3-tt-row"><span class="bg3-tt-label">Hedefleme:</span><span class="bg3-tt-val">${escapeHtml(tgtText)}</span></div>
        ${actionObj.requiresConcentration ? `<div class="bg3-tt-row"><span class="bg3-tt-label" style="color:#c084fc;">Odaklanma:</span><span class="bg3-tt-val" style="color:#e9d5ff;">🔮 Gerektirir</span></div>` : ''}
        ${actionObj.stat ? `<div class="bg3-tt-row"><span class="bg3-tt-label">Stat:</span><span class="bg3-tt-val">${escapeHtml(actionObj.stat)}</span></div>` : ''}
        ${remainHtml}
        ${diceStr ? `<div class="bg3-tt-dmg">🎲 ${escapeHtml(diceStr)}</div>` : ''}
        ${actionObj.description ? `<div style="font-size:10px; color:#cbd5e1; margin-top:4px;">${escapeHtml(actionObj.description.slice(0, 160))}</div>` : ''}
        ${economyNoteHtml}
      `;
    }

    tt.innerHTML = html;
    tt.classList.remove('hidden');

    const rect = slotEl.getBoundingClientRect();
    const ttW = tt.offsetWidth || 280;
    const ttH = tt.offsetHeight || 140;
    const left = Math.max(10, Math.min(window.innerWidth - ttW - 10, rect.left + rect.width / 2 - ttW / 2));
    const top = Math.max(10, rect.top - ttH - 10);
    tt.style.left = `${left}px`;
    tt.style.top = `${top}px`;
  }

  function hideHotbarRichTooltip() {
    const tt = document.getElementById('bg3-hotbar-rich-tooltip');
    if (tt) tt.classList.add('hidden');
  }

  function bindResourceStripControls() {
    const strip = document.getElementById('bg3-resource-strip');
    if (!strip || strip._bound) return;
    strip._bound = true;

    strip.querySelectorAll('[data-dm-res-adj]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!getIsDm() || !currentHotbarCombatant || typeof socket === 'undefined') return;
        const [field, rawDelta] = String(btn.dataset.dmResAdj || '').split(':');
        const deltaVal = parseInt(rawDelta, 10) || 0;
        if (field && deltaVal) {
          socket.emit('dmAdjustTurnResources', { combatantId: currentHotbarCombatant.id, mode: 'adjust', resource: field, delta: deltaVal });
        }
      });
    });

    strip.querySelectorAll('[data-dm-move-add]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!getIsDm() || !currentHotbarCombatant || typeof socket === 'undefined') return;
        const ft = parseInt(btn.dataset.dmMoveAdd, 10) || 0;
        if (ft) {
          socket.emit('dmAdjustTurnResources', { combatantId: currentHotbarCombatant.id, mode: 'adjust', resource: 'movement', delta: ft });
        }
      });
    });

    document.getElementById('bg3-btn-dm-fill-move')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!getIsDm() || !currentHotbarCombatant || typeof socket === 'undefined') return;
      socket.emit('dmAdjustTurnResources', { combatantId: currentHotbarCombatant.id, mode: 'fill_movement' });
    });

    document.getElementById('bg3-btn-dm-custom-move')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!getIsDm() || !currentHotbarCombatant || typeof socket === 'undefined') return;
      const inp = document.getElementById('bg3-dm-custom-move-input');
      const ft = parseInt(inp?.value, 10);
      if (Number.isFinite(ft) && ft !== 0) {
        socket.emit('dmAdjustTurnResources', { combatantId: currentHotbarCombatant.id, mode: 'adjust', resource: 'movement', delta: ft });
        if (inp) inp.value = '';
      }
    });

    document.getElementById('bg3-btn-dm-reset-turn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!getIsDm() || !currentHotbarCombatant || typeof socket === 'undefined') return;
      socket.emit('dmAdjustTurnResources', { combatantId: currentHotbarCombatant.id, mode: 'reset_turn' });
    });

    document.getElementById('bg3-btn-dm-drag-mode')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!getIsDm()) return;
      window.__webdnd_dmDeductMovement = !Boolean(window.__webdnd_dmDeductMovement);
      const activeC = combatState.combatants?.[combatState.currentTurnIndex] || null;
      if (activeC) renderResourceStrip(activeC);
    });

    document.getElementById('bg3-btn-strip-strict-rules')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!getIsDm() || typeof socket === 'undefined') return;
      const nextStrict = !(combatState.strictRules !== false);
      socket.emit('toggleCombatStrictRules', nextStrict);
    });

    document.getElementById('bg3-stand-up-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (typeof socket === 'undefined' || !combatState.active || !currentHotbarCombatant) return;
      socket.emit('standUpFromProne', { combatantId: currentHotbarCombatant.id });
    });

    const emitAltitudeStep = (deltaVal) => {
      if (typeof socket === 'undefined' || !currentHotbarCombatant) return;
      const tType = currentHotbarCombatant.isMarker ? 'marker' : 'character';
      const tId = currentHotbarCombatant.isMarker
        ? currentHotbarCombatant.id
        : (currentHotbarCombatant.characterId || currentHotbarCombatant.id);
      socket.emit('setTokenAltitude', {
        combatantId: currentHotbarCombatant.id,
        targetType: tType,
        targetId: tId,
        delta: deltaVal
      });
    };
    document.getElementById('bg3-alt-down-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      emitAltitudeStep(-10);
    });
    document.getElementById('bg3-alt-up-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      emitAltitudeStep(10);
    });

    document.getElementById('bg3-btn-roll-death-save')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (typeof socket === 'undefined' || !combatState.active) return;
      const activeC = combatState.combatants?.[combatState.currentTurnIndex] || currentHotbarCombatant;
      if (!activeC) return;
      socket.emit('rollDeathSave', { combatantId: activeC.id });
    });

    document.getElementById('bg3-conc-drop-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (typeof socket === 'undefined' || !currentHotbarCombatant) return;
      const tType = currentHotbarCombatant.isMarker ? 'marker' : 'character';
      const tId = currentHotbarCombatant.isMarker ? currentHotbarCombatant.id : (currentHotbarCombatant.characterId || currentHotbarCombatant.id);
      socket.emit('dropConcentration', {
        combatantId: currentHotbarCombatant.id,
        targetType: tType,
        targetId: tId,
        fromDm: getIsDm()
      });
    });

    document.getElementById('bg3-btn-end-turn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (typeof socket === 'undefined' || !combatState.active) return;
      const activeC = combatState.combatants?.[combatState.currentTurnIndex] || null;
      if (getIsDm()) {
        socket.emit('nextCombatTurn');
      } else if (activeC && isMyActiveTurn(activeC)) {
        socket.emit('endMyTurn');
      } else {
        showCombatWarningToast('⏳ Sadece kendi sıran geldiğinde turu bitirebilirsin!', true);
      }
    });

    const reactionGroup = document.getElementById('bg3-res-reaction-group');
    if (reactionGroup) {
      reactionGroup.addEventListener('click', (e) => {
        if (e.target.closest('.bg3-dm-step-btns') || e.target.closest('#bg3-reaction-prefs-popover')) return;
        e.stopPropagation();
        const pop = document.getElementById('bg3-reaction-prefs-popover');
        if (!pop) return;
        const willOpen = pop.classList.contains('hidden');
        if (willOpen) {
          renderReactionPrefsPopoverContent();
          pop.classList.remove('hidden');
        } else {
          pop.classList.add('hidden');
        }
      });
    }

    const dmToolsWrap = document.getElementById('bg3-dm-tools-wrap');
    const dmToolsBtn = document.getElementById('bg3-btn-dm-tools-menu');
    const dmToolsPop = document.getElementById('bg3-dm-tools-popover');
    if (dmToolsBtn && dmToolsPop) {
      dmToolsBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        dmToolsPop.classList.toggle('hidden');
      });
    }

    const consBtn = document.getElementById('bg3-consumables-btn');
    const consPop = document.getElementById('bg3-consumables-popover');
    if (consBtn && consPop) {
      consBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const willOpen = consPop.classList.contains('hidden');
        if (dmToolsPop) dmToolsPop.classList.add('hidden');
        closeReactionPrefsPopover();
        if (willOpen) {
          renderConsumablesPopoverContent();
          consPop.classList.remove('hidden');
        } else {
          consPop.classList.add('hidden');
        }
      });
    }

    document.addEventListener('click', (e) => {
      if (!e.target.closest('#bg3-res-reaction-group')) {
        closeReactionPrefsPopover();
      }
      if (dmToolsWrap && dmToolsPop && !e.target.closest('#bg3-dm-tools-wrap')) {
        dmToolsPop.classList.add('hidden');
      }
      if (consPop && !e.target.closest('#bg3-consumables-wrap')) {
        consPop.classList.add('hidden');
      }
    });
  }

  function getActiveActorConsumablesContext() {
    const actorC = currentHotbarCombatant || combatState.combatants?.[combatState.currentTurnIndex] || null;
    if (!actorC) return null;
    if (!getIsDm() && !isMyCombatant(actorC)) return null;
    const liveEnt = typeof resolveLiveCombatantEntity === 'function' ? (resolveLiveCombatantEntity(actorC) || actorC) : actorC;
    const inv = Array.isArray(liveEnt?.inventory) ? liveEnt.inventory : [];
    const bg3H = window.__bg3UiHelpers;
    const catalog = bg3H?.getBg3ItemsCatalog ? bg3H.getBg3ItemsCatalog() : [];
    const items = [];
    inv.forEach(entry => {
      if (!entry || (Number(entry.quantity) || 0) < 1) return;
      const item = entry.item || (bg3H?.resolveCatalogItem ? bg3H.resolveCatalogItem(entry.itemId, catalog) : catalog.find(x => String(x.id) === String(entry.itemId)));
      if (item && item.item_type === 'consumable') {
        items.push({ entry, item });
      }
    });
    const actorType = actorC.isMarker ? 'npc' : 'character';
    const actorId = actorC.isMarker ? actorC.id : (actorC.characterId || liveEnt?.id || actorC.id);
    return { actorC, liveEnt, actorType, actorId, items };
  }

  function renderConsumablesPopoverContent() {
    const pop = document.getElementById('bg3-consumables-popover');
    if (!pop) return;
    const ctx = getActiveActorConsumablesContext();
    if (!ctx || ctx.items.length === 0) {
      pop.innerHTML = '<div style="font-size:11px; color:#94a3b8; padding:4px;">Çantada sarf eşyası yok.</div>';
      return;
    }
    const CMod = window.WebDndConsumables;
    pop.innerHTML = `
      <div class="bg3-cons-pop-title">🎒 Çantadaki Sarf Eşyaları (${escapeHtml(ctx.liveEnt?.name || ctx.actorC?.name || '')})</div>
      ${ctx.items.map(({ entry, item }) => {
        const cd = CMod?.normalizeConsumableData ? CMod.normalizeConsumableData(item.consumable_data ?? item.consumableData) : {};
        const sub = cd.consumableType || 'potion';
        const costLbl = cd.actionCost === 'bonus_action' ? 'Bonus' : (cd.actionCost === 'free' ? 'Serbest' : 'Aksiyon');
        const specTxt = CMod?.formatConsumableShortSpec ? CMod.formatConsumableShortSpec(item) : costLbl;
        let btns = '';
        if (sub === 'potion') {
          btns += `<button type="button" class="atk-mini-btn bg3-bag-btn is-use-consumable" data-pop-cons="${escapeHtml(item.id)}" data-force-self="1">🧪 İç</button>`;
          if (cd.targetType === 'single') {
            btns += `<button type="button" class="atk-mini-btn bg3-bag-btn is-use-consumable" data-pop-cons="${escapeHtml(item.id)}" title="Yakındaki müttefike uygula">🤝</button>`;
          }
        } else if (sub === 'scroll') {
          btns += `<button type="button" class="atk-mini-btn bg3-bag-btn is-use-consumable" data-pop-cons="${escapeHtml(item.id)}">📜 Oku</button>`;
        } else {
          btns += `<button type="button" class="atk-mini-btn bg3-bag-btn is-use-consumable" data-pop-cons="${escapeHtml(item.id)}">💣 At</button>`;
        }
        return `
          <div class="bg3-cons-pop-card">
            <div class="bg3-cons-pop-info">
              <div class="bg3-cons-pop-name">${escapeHtml(item.name)} <span class="bg3-bag-qty">x${entry.quantity}</span></div>
              <div class="bg3-cons-pop-meta">${escapeHtml(specTxt)}</div>
            </div>
            <div class="bg3-cons-pop-actions">${btns}</div>
          </div>
        `;
      }).join('')}
    `;

    pop.querySelectorAll('[data-pop-cons]').forEach(btn => {
      btn.addEventListener('click', async (ev) => {
        ev.stopPropagation();
        const itemId = btn.dataset.popCons;
        const forceSelf = btn.dataset.forceSelf === '1';
        const pair = ctx.items.find(x => String(x.item.id) === String(itemId));
        if (!pair || typeof window.__webdnd_useConsumableItem !== 'function') return;
        await window.__webdnd_useConsumableItem({
          actorType: ctx.actorType,
          actorId: ctx.actorId,
          actorEntity: ctx.liveEnt,
          item: pair.item,
          forceSelf,
          triggerBtn: btn
        });
      });
    });
  }

  function renderResourceStrip(activeCombatant) {
    bindResourceStripControls();
    const AE = getAE();
    const tr = activeCombatant?.turnResources || (AE ? AE.createTurnResources(currentHotbarCombatant || activeCombatant, activeCombatant?.activeEffects || []) : null);
    if (!tr) return;

    const renderPool = (iconsId, countId, pool, kind) => {
      const iconsEl = document.getElementById(iconsId);
      const countEl = document.getElementById(countId);
      const cur = Math.max(0, Number(pool?.current) ?? 0);
      const max = Math.max(0, Number(pool?.max) ?? 1);
      if (countEl) {
        countEl.textContent = `${cur}/${max}`;
        countEl.classList.toggle('is-overflow', cur > max);
        countEl.classList.toggle('is-depleted', cur <= 0);
      }
      if (iconsEl) {
        const total = Math.max(max, cur, 1);
        let html = '';
        for (let i = 0; i < total; i++) {
          const stateCls = i < cur ? (i >= max ? 'is-overflow' : 'is-filled') : 'is-empty';
          html += `<span class="bg3-res-icon ${stateCls}">${buildResourceSvg(kind)}</span>`;
        }
        iconsEl.innerHTML = html;
      }
    };

    renderPool('bg3-res-action-icons', 'bg3-res-action-count', tr.action, 'action');
    renderPool('bg3-res-bonus-icons', 'bg3-res-bonus-count', tr.bonusAction, 'bonusAction');
    renderPool('bg3-res-reaction-icons', 'bg3-res-reaction-count', tr.reaction, 'reaction');

    const extraPill = document.getElementById('bg3-extra-attack-pill');
    const extraRem = Number(tr.extraAttacks?.remaining) || 0;
    if (extraPill) {
      extraPill.classList.toggle('hidden', extraRem <= 0);
      if (extraRem > 0) {
        extraPill.textContent = `⚔️ ×${extraRem}`;
        extraPill.title = `Kalan Ekstra Saldırı Hakkı: ${extraRem}`;
      }
    }

    const moveCur = Math.max(0, Number(tr.movement?.current) || 0);
    const moveMax = Math.max(0, Number(tr.movement?.max) || 30);
    const movePct = moveMax > 0 ? Math.min(100, Math.round((moveCur / moveMax) * 100)) : 0;
    const moveCells = Math.round((moveCur / 5) * 10) / 10;
    const fillEl = document.getElementById('bg3-res-move-fill');
    const textEl = document.getElementById('bg3-res-move-text');
    const moveGroup = document.getElementById('bg3-res-movement-group');
    if (fillEl) {
      fillEl.style.width = `${movePct}%`;
      fillEl.classList.toggle('is-overflow', moveCur > moveMax);
      fillEl.classList.toggle('is-depleted', moveCur <= 0);
    }
    if (textEl) {
      textEl.textContent = `${moveCur}/${moveMax} ft`;
      textEl.classList.toggle('is-overflow', moveCur > moveMax);
    }
    if (moveGroup) {
      moveGroup.title = `Tur Hareket Mesafesi: ${moveCur} / ${moveMax} ft (${moveCells} hücre)`;
    }

    const dragBtn = document.getElementById('bg3-btn-dm-drag-mode');
    if (dragBtn) {
      const deduct = Boolean(window.__webdnd_dmDeductMovement);
      dragBtn.textContent = deduct ? '👣 Bütçe' : '🕊️ Serbest';
      dragBtn.title = deduct ? 'DM taşırken hareket bütçesinden düşülür' : 'DM serbest taşır (bütçe düşmez)';
      dragBtn.classList.toggle('is-deduct-drag', deduct);
      dragBtn.classList.toggle('is-free-drag', !deduct);
    }

    renderStrictRulesToggles();
    renderGlobalRestBar();
    if (combatState.pendingReaction) {
      if (getReactionKeyFromObj(activeReactionPromptState) !== getReactionKeyFromObj(combatState.pendingReaction)) {
        renderReactionPromptCard(combatState.pendingReaction);
      }
    } else if (activeReactionPromptState) {
      hideReactionPromptCard();
    }

    // 4. Aşama: Prone Yerden Kalkma Butonu, Concentration Rozeti ve Aktif Condition Şeridi
    const activeEffectsList = activeCombatant?.activeEffects || currentHotbarCombatant?.activeEffects || [];
    const altPill = document.getElementById('bg3-altitude-pill');
    if (altPill) {
      const ma = window.WebDndMovementAbilities;
      const liveSrc = resolveLiveCombatantEntity ? (resolveLiveCombatantEntity(activeCombatant) || activeCombatant) : activeCombatant;
      const curAlt = Number(liveSrc?.altitude ?? activeCombatant?.altitude ?? 0) || 0;
      const caps = ma?.getEntityFlightCapabilities
        ? ma.getEntityFlightCapabilities(liveSrc || {}, activeEffectsList)
        : { canFly: activeEffectsList.some(e => e?.key === 'flying' || e?.effects?.flying) || Boolean(liveSrc?.can_fly) };
      const canActHere = getIsDm() || isMyActiveTurn(activeCombatant);
      const showAlt = Boolean(combatState.active && (caps.canFly || curAlt > 0) && canActHere);
      altPill.classList.toggle('hidden', !showAlt);
      if (showAlt) {
        altPill.classList.toggle('is-airborne', curAlt > 0);
        const valEl = document.getElementById('bg3-alt-val');
        const downBtn = document.getElementById('bg3-alt-down-btn');
        const upBtn = document.getElementById('bg3-alt-up-btn');
        if (valEl) valEl.textContent = `🪽 ${curAlt}ft`;
        if (downBtn) downBtn.disabled = curAlt <= 0;
        if (upBtn) upBtn.disabled = !caps.canFly && !getIsDm();
      }
    }

    // Kompakt "🎒 Sarf (N)" Butonu (Yalnızca çantada >= 1 sarf eşyası varsa görünür)
    const consBtn = document.getElementById('bg3-consumables-btn');
    const consCountEl = document.getElementById('bg3-consumables-count');
    const consPopEl = document.getElementById('bg3-consumables-popover');
    if (consBtn) {
      const cCtx = getActiveActorConsumablesContext();
      const totalCons = cCtx ? cCtx.items.reduce((s, it) => s + (Number(it.entry?.quantity) || 1), 0) : 0;
      consBtn.classList.toggle('hidden', totalCons <= 0);
      if (consCountEl) consCountEl.textContent = String(totalCons);
      if (totalCons <= 0 && consPopEl) {
        consPopEl.classList.add('hidden');
      } else if (consPopEl && !consPopEl.classList.contains('hidden')) {
        renderConsumablesPopoverContent();
      }
    }
    window.__webdnd_refreshResourceStrip = () => {
      if (currentHotbarCombatant) renderResourceStrip(currentHotbarCombatant);
    };
    const standUpBtn = document.getElementById('bg3-stand-up-btn');
    if (standUpBtn) {
      const standInfo = window.WebDndConditions?.getStandUpCost
        ? window.WebDndConditions.getStandUpCost(tr, activeEffectsList)
        : { hasProne: activeEffectsList.some(e => e.key === 'prone' || e.effects?.prone), cost: Math.floor(moveMax / 2), canStandUp: moveCur >= Math.floor(moveMax / 2) };
      const showStand = Boolean(standInfo.hasProne && (getIsDm() || isMyActiveTurn(activeCombatant)));
      standUpBtn.classList.toggle('hidden', !showStand);
      if (showStand) {
        standUpBtn.disabled = !standInfo.canStandUp;
        standUpBtn.textContent = `🤸 Kalk (-${standInfo.cost}ft)`;
        standUpBtn.title = standInfo.canStandUp
          ? `Yere Düşmüş (Prone) durumundan kalkmak için ${standInfo.cost} ft hareket harca`
          : `Kalkmak için ${standInfo.cost} ft hareket gerekiyor (Mevcut: ${moveCur} ft)`;
      }
    }

    const concPill = document.getElementById('bg3-concentration-pill');
    const concSpellEl = document.getElementById('bg3-conc-spell-name');
    const concDropBtn = document.getElementById('bg3-conc-drop-btn');
    const activeConc = activeCombatant?.concentration || currentHotbarCombatant?.concentration || null;
    if (concPill) {
      concPill.classList.toggle('hidden', !activeConc);
      if (activeConc) {
        if (concSpellEl) concSpellEl.textContent = activeConc.spellName || 'Odaklanma';
        concPill.title = `🔮 Odaklanma Aktif: ${activeConc.spellName || 'Büyü'} (Her hasarda DC = max(10, floor(Hasar/2)) CON Save)`;
        if (concDropBtn) {
          const canDrop = getIsDm() || isMyCombatant(activeCombatant);
          concDropBtn.classList.toggle('hidden', !canDrop);
        }
      }
    }

    const condStrip = document.getElementById('bg3-active-conditions-strip');
    if (condStrip) {
      const fmtCondTip = (eff) => {
        const durTxt = (eff.duration != null && eff.duration > 0) ? `${eff.duration}` : '∞';
        return window.WebDndConditions?.formatConditionRichTooltip
          ? window.WebDndConditions.formatConditionRichTooltip(eff)
          : `${eff.label || eff.name || 'Durum'} (${durTxt})`;
      };
      const trunc = window.WebDndUiHelpers?.truncateBadgeList
        ? window.WebDndUiHelpers.truncateBadgeList(activeEffectsList, 3, fmtCondTip)
        : {
            visible: activeEffectsList.slice(0, 3),
            overflowCount: Math.max(0, activeEffectsList.length - 3),
            overflowTooltip: activeEffectsList.slice(3).map(fmtCondTip).join('\n')
          };
      const pillsHtml = trunc.visible.map(eff => {
        const durTxt = (eff.duration != null && eff.duration > 0) ? `${eff.duration}` : '∞';
        const tip = fmtCondTip(eff);
        const concCls = eff.linkedConcentrationId ? 'is-conc-linked' : '';
        return `<span class="bg3-cond-chip ${concCls}" title="${escapeHtml(tip)}">${eff.icon || '✨'}<span>${escapeHtml(durTxt)}</span></span>`;
      }).join('');
      const overHtml = trunc.overflowCount > 0
        ? `<span class="bg3-cond-chip is-overflow" title="${escapeHtml(trunc.overflowTooltip)}">+${trunc.overflowCount}</span>`
        : '';
      condStrip.innerHTML = pillsHtml + overHtml;
    }

    const dsStrip = document.getElementById('bg3-death-save-strip');
    if (dsStrip) {
      const ds = activeCombatant?.deathSaves || activeCombatant?.death_saves || currentHotbarCombatant?.deathSaves || currentHotbarCombatant?.death_saves || null;
      const dsStatus = ds?.status || ((activeCombatant?.hpCurrent !== null && activeCombatant?.hpCurrent <= 0) ? (activeCombatant?.isDead ? 'dead' : 'downed') : 'alive');
      const showDs = dsStatus === 'downed' || dsStatus === 'stabilized' || dsStatus === 'dead';
      dsStrip.classList.toggle('hidden', !showDs);
      dsStrip.classList.toggle('is-stabilized', dsStatus === 'stabilized');
      if (showDs) {
        const succ = Number(ds?.successes) || 0;
        const fail = Number(ds?.failures) || 0;
        const lblEl = document.getElementById('bg3-ds-status-label');
        const succEl = document.getElementById('bg3-ds-success-pips');
        const failEl = document.getElementById('bg3-ds-failure-pips');
        const rollBtn = document.getElementById('bg3-btn-roll-death-save');
        if (lblEl) {
          lblEl.textContent = dsStatus === 'dead' ? '💀 Öldü' : (dsStatus === 'stabilized' ? '🕊️ Stabil (0 HP)' : '🩸 Yerde (0 HP)');
        }
        if (succEl) {
          succEl.innerHTML = [0, 1, 2].map(i => `<span class="token-death-dot is-succ ${i < succ ? 'is-filled' : ''}"></span>`).join('');
        }
        if (failEl) {
          failEl.innerHTML = [0, 1, 2].map(i => `<span class="token-death-dot is-fail ${i < fail ? 'is-filled' : ''}"></span>`).join('');
        }
        if (rollBtn) {
          const canRoll = dsStatus === 'downed' && (getIsDm() || isMyActiveTurn(activeCombatant));
          rollBtn.classList.toggle('hidden', dsStatus !== 'downed');
          rollBtn.disabled = !canRoll;
          rollBtn.title = canRoll
            ? 'Ölüm Kurtarma Zarı At (1d20 + Bless/Bane + Ekipman Save Bonus)'
            : 'Yalnızca sırası gelen yere düşmüş karakter/DM zar atabilir';
        }
      }
    }

    const endBtn = document.getElementById('bg3-btn-end-turn');
    if (endBtn) {
      const canEnd = getIsDm() || isMyActiveTurn(activeCombatant);
      endBtn.disabled = !canEnd;
      endBtn.classList.toggle('is-disabled', !canEnd);
      endBtn.title = canEnd ? 'Turu Bitir' : 'Sadece kendi sıran geldiğinde turu bitirebilirsin';
    }
  }

  function renderCommonActionsStrip(activeCombatant) {
    const grid = document.getElementById('bg3-common-actions-grid');
    if (!grid) return;
    const AE = getAE();
    if (!AE || !AE.COMMON_ACTIONS) {
      grid.innerHTML = '';
      return;
    }

    grid.innerHTML = '';
    const isDm = getIsDm();
    const list = Object.values(AE.COMMON_ACTIONS);

    list.forEach(ca => {
      const syntheticAction = {
        id: `common_${ca.id}`,
        name: ca.name,
        description: ca.description,
        isCommonAction: true,
        commonActionId: ca.id,
        actionCost: ca.actionCost,
        attackType: ca.id === 'shove' ? 'physical' : 'utility',
        actionNature: ca.id === 'help' ? 'buff' : 'utility'
      };
      const access = evaluateSlotResourceAccess(syntheticAction, activeCombatant);
      const badge = getActionCostShortBadge(access.cost);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `bg3-common-action-btn ${badge.cls}`;
      if (!access.allowed) btn.classList.add('is-resource-depleted');
      else if (access.requiresOverride) btn.classList.add('is-resource-depleted', 'is-dm-override-ready');

      const shortName = ca.englishName || ca.name;
      btn.innerHTML = `
        <span class="bg3-ca-icon">${ca.icon}</span>
        <span class="bg3-ca-name">${escapeHtml(shortName)}</span>
        <span class="bg3-ca-cost-pip ${badge.cls}">${badge.code}</span>
      `;

      let tt = `${ca.name} (${access.costLabel})\n${ca.description}`;
      if (!access.canPlayerTurn) tt += `\n⏳ ${access.reason}`;
      else if (!access.allowed) tt += `\n🚫 ${access.reason}`;
      else if (access.requiresOverride) tt += `\n⚠️ Kaynak tükendi — DM olarak zorla kullan`;
      btn.title = tt;

      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!combatState.active || !activeCombatant) return;

        if (!access.canPlayerTurn) {
          showCombatWarningToast(`⏳ ${access.reason || 'Sıra sende değil!'}`, true);
          return;
        }
        if (!access.allowed) {
          showCombatWarningToast(`🚫 ${access.reason || 'Kaynak tükendi!'}`, true);
          return;
        }

        if (ca.targeting === 'self') {
          if (typeof socket !== 'undefined') {
            socket.emit('executeCommonAction', { combatantId: activeCombatant.id, actionId: ca.id });
          }
          return;
        }

        // Targeted Common Actions: Shove (1 cell) / Help (1.5 cells) — ONLY spend on confirm
        const rangeCells = ca.id === 'help' ? 1.5 : 1;
        const atkObj = {
          type: activeCombatant.isMarker ? 'marker' : 'character',
          id: activeCombatant.isMarker ? activeCombatant.id : (activeCombatant.characterId || activeCombatant.id),
          characterId: activeCombatant.characterId || activeCombatant.id,
          isMarker: Boolean(activeCombatant.isMarker),
          name: activeCombatant.name
        };

        if (!window.__webdnd_targeting?.startTargeting) {
          showCombatWarningToast('⚠️ Hedefleme modülü yüklenemedi.', true);
          return;
        }

        window.__webdnd_targeting.startTargeting({
          preset: {
            id: `common_${ca.id}`,
            name: ca.name,
            targetType: 'single',
            deliveryType: 'melee',
            actionNature: ca.id === 'help' ? 'buff' : 'debuff',
            isWeaponAutoAction: false,
            maxRangeCells: rangeCells,
            rangeNormal: rangeCells,
            rangeLong: rangeCells,
            excludeSelf: true
          },
          attacker: atkObj,
          onConfirm: (result) => {
            const firstTarget = result?.targets?.[0];
            if (!firstTarget || typeof socket === 'undefined') return;
            socket.emit('executeCommonAction', {
              combatantId: activeCombatant.id,
              actionId: ca.id,
              target: { type: firstTarget.type, id: firstTarget.id }
            });
          },
          onCancel: () => {
            // İptal edilirse kaynak harcanmaz
          }
        });
      });

      grid.appendChild(btn);
    });

    // Faz 4: BG3 Zıplama (Jump) Butonu — 1 Bonus Aksiyon + 10 ft Hareket (ESC/Sağ tık iptalinde düşülmez)
    {
      const ma = window.WebDndMovementAbilities;
      const liveEnt = typeof resolveLiveCombatantEntity === 'function'
        ? (resolveLiveCombatantEntity(activeCombatant) || activeCombatant)
        : activeCombatant;
      const itemsCat = window.__bg3UiHelpers?.getBg3ItemsCatalog ? window.__bg3UiHelpers.getBg3ItemsCatalog() : [];
      const jumpDist = ma?.computeJumpDistance
        ? ma.computeJumpDistance(liveEnt || {}, activeCombatant?.activeEffects || [], itemsCat)
        : { maxFeet: 15, maxCells: 3, hasEnhancedLeap: false };
      const jumpEval = ma?.canEntityJump
        ? ma.canEntityJump({
            entity: liveEnt || activeCombatant || {},
            activeEffects: activeCombatant?.activeEffects || [],
            turnResources: activeCombatant?.turnResources || null,
            combatActive: Boolean(combatState.active),
            isDmOverride: false
          })
        : evaluateSlotResourceAccess({ id: 'common_jump', name: 'Zıpla (Jump)', actionCost: 'bonus_action' }, activeCombatant);

      const canMyTurn = isDm || isMyActiveTurn(activeCombatant);
      const jumpAllowed = Boolean(canMyTurn && (jumpEval.allowed || isDm));
      const needsOverride = Boolean(canMyTurn && isDm && !jumpEval.allowed);

      const jBtn = document.createElement('button');
      jBtn.type = 'button';
      jBtn.className = 'bg3-common-action-btn is-bonus';
      jBtn.dataset.commonAction = 'jump';
      if (!jumpAllowed) jBtn.classList.add('is-resource-depleted');
      else if (needsOverride) jBtn.classList.add('is-resource-depleted', 'is-dm-override-ready');

      jBtn.innerHTML = `
        <span class="bg3-ca-icon">🦘</span>
        <span class="bg3-ca-name">Zıpla</span>
        <span class="bg3-ca-cost-pip is-bonus">B+10ft</span>
      `;
      let jTip = `Zıpla (Jump): ${jumpDist.maxFeet} ft / ${jumpDist.maxCells} kare${jumpDist.hasEnhancedLeap ? ' (3x Güçlü Sıçrayış)' : ''} • 1 Bonus + 10 ft Hareket`;
      if (!canMyTurn) jTip += '\n⏳ Sıra sende değil!';
      else if (!jumpEval.allowed) jTip += `\n${isDm ? '⚠️ ' + jumpEval.reason + ' (DM Override ile kullanabilirsin)' : '🚫 ' + jumpEval.reason}`;
      jBtn.title = jTip;

      jBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!combatState.active || !activeCombatant) return;
        if (!canMyTurn) {
          showCombatWarningToast('⏳ Şu anda senin turun değil!', true);
          return;
        }
        if (!jumpAllowed) {
          showCombatWarningToast(`🦘 ${jumpEval.reason || 'Zıplama şu an kullanılamaz!'}`, true);
          return;
        }
        if (!window.__webdnd_targeting?.startJumpTargeting) {
          showCombatWarningToast('⚠️ Zıplama hedefleme modülü yüklenemedi.', true);
          return;
        }
        const atkObj = {
          type: activeCombatant.isMarker ? 'marker' : 'character',
          id: activeCombatant.isMarker ? activeCombatant.id : (activeCombatant.characterId || activeCombatant.id),
          characterId: activeCombatant.characterId || activeCombatant.id,
          isMarker: Boolean(activeCombatant.isMarker),
          name: activeCombatant.name
        };
        window.__webdnd_targeting.startJumpTargeting({
          attacker: atkObj,
          maxJumpFt: jumpDist.maxFeet,
          combatActive: Boolean(combatState.active),
          isDmOverride: needsOverride,
          onConfirm: (res) => {
            if (!res || typeof socket === 'undefined') return;
            socket.emit('executeJump', {
              combatantId: activeCombatant.id,
              targetType: atkObj.type,
              targetId: atkObj.id,
              toX: res.x,
              toY: res.y,
              dmOverride: needsOverride
            });
          },
          onCancel: () => {}
        });
      });
      grid.appendChild(jBtn);
    }
  }

  function bindHotbarCategoryAndRestControls() {
    const tabsWrap = document.getElementById('bg3-hotbar-cat-tabs');
    if (tabsWrap && !tabsWrap._catBound) {
      tabsWrap._catBound = true;
      tabsWrap.querySelectorAll('.bg3-hotbar-cat-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          activeHotbarCategory = btn.dataset.hotbarCat || 'all';
          tabsWrap.querySelectorAll('.bg3-hotbar-cat-btn').forEach(b => {
            b.classList.toggle('is-active', (b.dataset.hotbarCat || 'all') === activeHotbarCategory);
          });
          if (currentHotbarCombatant) renderBottomHotbar(currentHotbarCombatant);
        });
      });
    }

    const emitRest = async (restType, scope = 'single') => {
      const target = resolveRestTarget();
      if (scope === 'single' && !target) return;
      const reviveDead = Boolean(document.getElementById('bg3-rest-revive-dead')?.checked);
      const payload = {
        scope,
        targetType: target?.targetType || 'character',
        targetId: target?.targetId || null,
        fromDm: getIsDm(),
        reviveDead: getIsDm() ? reviveDead : false
      };
      if (typeof socket !== 'undefined') {
        socket.emit(restType === 'long' ? 'triggerLongRest' : 'triggerShortRest', payload, (ack) => {
          if (ack && ack.error) {
            showCombatWarningToast(`🚫 ${ack.error}`, true);
          }
        });
        return;
      }
      const endpoint = restType === 'long' ? '/api/combat/long-rest' : '/api/combat/short-rest';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        if (data?.error) showCombatWarningToast(`🚫 ${data.error}`, true);
      }
    };

    const resolveRestTarget = () => {
      if (currentHotbarCombatant) {
        return {
          targetType: currentHotbarCombatant.isMarker ? 'marker' : 'character',
          targetId: currentHotbarCombatant.isMarker
            ? currentHotbarCombatant.id
            : (currentHotbarCombatant.characterId || currentHotbarCombatant.id)
        };
      }
      if (typeof allPlayers !== 'undefined' && typeof socket !== 'undefined' && allPlayers[socket.id]) {
        const me = allPlayers[socket.id];
        return { targetType: 'character', targetId: me.character?.id || socket.id };
      }
      return null;
    };

    const gShortBtn = document.getElementById('bg3-global-short-rest-btn');
    if (gShortBtn && !gShortBtn._restBound) {
      gShortBtn._restBound = true;
      gShortBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        emitRest('short', getIsDm() && !currentHotbarCombatant ? 'party' : 'single');
      });
    }
    const gLongBtn = document.getElementById('bg3-global-long-rest-btn');
    if (gLongBtn && !gLongBtn._restBound) {
      gLongBtn._restBound = true;
      gLongBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        emitRest('long', getIsDm() ? 'party' : 'single');
      });
    }

    const shortRestBtn = document.getElementById('bg3-hotbar-short-rest-btn');
    if (shortRestBtn && !shortRestBtn._restBound) {
      shortRestBtn._restBound = true;
      shortRestBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        shortRestBtn.disabled = true;
        try {
          await emitRest('short', 'single');
        } finally {
          shortRestBtn.disabled = false;
        }
      });
    }

    const longRestBtn = document.getElementById('bg3-hotbar-long-rest-btn');
    if (longRestBtn && !longRestBtn._restBound) {
      longRestBtn._restBound = true;
      longRestBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        longRestBtn.disabled = true;
        try {
          await emitRest('long', getIsDm() ? 'party' : 'single');
        } finally {
          longRestBtn.disabled = false;
        }
      });
    }

    const restOptsBtn = document.getElementById('bg3-hotbar-rest-opts-btn');
    const restPopover = document.getElementById('bg3-rest-popover');
    if (restOptsBtn && restPopover && !restOptsBtn._restBound) {
      restOptsBtn._restBound = true;
      restOptsBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!getIsDm()) return;
        restPopover.classList.toggle('hidden');
      });
      restPopover.addEventListener('click', (e) => e.stopPropagation());
      document.getElementById('bg3-rest-short-single')?.addEventListener('click', () => { restPopover.classList.add('hidden'); emitRest('short', 'single'); });
      document.getElementById('bg3-rest-short-party')?.addEventListener('click', () => { restPopover.classList.add('hidden'); emitRest('short', 'party'); });
      document.getElementById('bg3-rest-long-single')?.addEventListener('click', () => { restPopover.classList.add('hidden'); emitRest('long', 'single'); });
      document.getElementById('bg3-rest-long-party')?.addEventListener('click', () => { restPopover.classList.add('hidden'); emitRest('long', 'party'); });
      const emitItemRecharge = (scope) => {
        if (!getIsDm()) return;
        const tgt = scope === 'single' ? resolveRestTarget() : null;
        if (scope === 'single' && !tgt) return;
        const payload = { scope, targetType: tgt?.targetType || null, targetId: tgt?.targetId || null, restType: 'all' };
        if (typeof socket !== 'undefined') {
          socket.emit('dmRechargeItemAbilities', payload);
        } else {
          fetch('/api/dm/recharge-item-abilities', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-dnd-role': 'dm',
              'x-dnd-is-dm': 'true'
            },
            body: JSON.stringify({ ...payload, isDm: true })
          }).catch(() => {});
        }
      };
      document.getElementById('bg3-rest-recharge-items-single')?.addEventListener('click', () => { restPopover.classList.add('hidden'); emitItemRecharge('single'); });
      document.getElementById('bg3-rest-recharge-items-party')?.addEventListener('click', () => { restPopover.classList.add('hidden'); emitItemRecharge('party'); });
    }
  }

  /**
   * Baldur's Gate 3 Alt Aksiyon / Yetenek Barını Çizer (3 Kategori: Silahlar & Yetenekleri | Büyüler | Özel Presetler)
   */
  function renderBottomHotbar(activeCombatant) {
    if (!bottomHotbar) return;

    if (!combatState.active || !activeCombatant) {
      bottomHotbar.classList.add('hidden');
      bottomHotbar.style.display = 'none';
      hideHotbarRichTooltip();
      return;
    }

    bottomHotbar.classList.remove('hidden');
    bottomHotbar.style.display = 'flex';
    bindHotbarCategoryAndRestControls();

    // 1. Portre & İsim
    if (hotbarCharName) {
      hotbarCharName.textContent = activeCombatant.name || t('character', {}, 'Character');
      hotbarCharName.title = activeCombatant.name || t('character', {}, 'Character');
    }

    if (hotbarAvatarWrap) {
      hotbarAvatarWrap.innerHTML = '';
      if (activeCombatant.imgUrl) {
        const img = document.createElement('img');
        img.className = 'bg3-hotbar-avatar';
        img.src = activeCombatant.imgUrl;
        img.alt = activeCombatant.name || '';
        img.onerror = () => {
          img.style.display = 'none';
          const init = document.createElement('span');
          init.className = 'bg3-hotbar-initial';
          init.textContent = (activeCombatant.name || '?').charAt(0).toUpperCase();
          hotbarAvatarWrap.appendChild(init);
        };
        hotbarAvatarWrap.appendChild(img);
      } else {
        const init = document.createElement('span');
        init.className = 'bg3-hotbar-initial';
        init.style.backgroundColor = activeCombatant.color || '#3498db';
        init.textContent = (activeCombatant.name || '?').charAt(0).toUpperCase();
        hotbarAvatarWrap.appendChild(init);
      }

      hotbarAvatarWrap.classList.remove('status-glow-paralyzed', 'status-glow-burning', 'status-glow-unstoppable', 'status-glow-shelter');
      if (activeCombatant.activeEffects && activeCombatant.activeEffects.length > 0) {
        const hasParalyzed = activeCombatant.activeEffects.some(e => {
          const n = (e.name || '').toLowerCase();
          return Boolean(e.effects?.paralyzed || e.id === 'preset_paralyzed' || n.includes('felç') || n.includes('paralyz') || e.icon === '⚡');
        });
        const hasBurning = activeCombatant.activeEffects.some(e => {
          const n = (e.name || '').toLowerCase();
          return Boolean(e.id === 'preset_burn' || e.icon === '🔥' || n.includes('yan') || n.includes('burn') || n.includes('ateş') || n.includes('alev') || (e.effects?.dotDamage && !n.includes('zehir') && !n.includes('kan')));
        });
        const hasUnstoppable = activeCombatant.activeEffects.some(e => {
          const n = (e.name || '').toLowerCase();
          return Boolean(e.effects?.unstoppable || e.id === 'preset_unstoppable' || n.includes('durdurulamaz') || n.includes('unstoppable'));
        });
        const hasShelter = activeCombatant.activeEffects.some(e => {
          const n = (e.name || '').toLowerCase();
          return Boolean(e.effects?.shelter || e.id === 'preset_shelter' || n.includes('barınak') || n.includes('shelter') || e.icon === '🛡️');
        });

        if (hasParalyzed) hotbarAvatarWrap.classList.add('status-glow-paralyzed');
        if (hasBurning) hotbarAvatarWrap.classList.add('status-glow-burning');
        if (hasUnstoppable) hotbarAvatarWrap.classList.add('status-glow-unstoppable');
        if (hasShelter) hotbarAvatarWrap.classList.add('status-glow-shelter');
      }
    }

    const mergedEntity = resolveFullCombatantEntity(activeCombatant);
    currentHotbarCombatant = mergedEntity || activeCombatant;

    renderResourceStrip(activeCombatant);
    renderCommonActionsStrip(activeCombatant);

    const openPanelBtnEl = document.getElementById('bg3-hotbar-open-panel-btn');
    const detailOpenPanelBtnEl = document.getElementById('bg3-hotbar-detail-open-panel-btn');
    const showDmPanelBtns = getIsDm();
    if (openPanelBtnEl) openPanelBtnEl.style.display = showDmPanelBtns ? '' : 'none';
    if (detailOpenPanelBtnEl) detailOpenPanelBtnEl.style.display = showDmPanelBtns ? '' : 'none';

    const shortRestBtnEl = document.getElementById('bg3-hotbar-short-rest-btn');
    const shortRestPipsEl = document.getElementById('bg3-short-rest-pips');
    const longRestBtnEl = document.getElementById('bg3-hotbar-long-rest-btn');
    const canRest = showDmPanelBtns || isMyCombatant(activeCombatant);
    const shortRestRem = Math.max(0, Number(currentHotbarCombatant?.short_rests_remaining ?? 2));
    const maxShortRest = Math.max(1, Number(currentHotbarCombatant?.max_short_rests ?? 2));
    if (shortRestBtnEl) {
      shortRestBtnEl.style.display = canRest ? '' : 'none';
      const blockedByPlayerRule = !showDmPanelBtns && (combatState.active || shortRestRem <= 0);
      shortRestBtnEl.disabled = blockedByPlayerRule;
      shortRestBtnEl.title = !showDmPanelBtns && combatState.active
        ? 'Savaş sırasında kısa dinlenme yapılamaz (DM yapabilir)'
        : (!showDmPanelBtns && shortRestRem <= 0
          ? 'Kısa dinlenme hakkı tükendi (0/' + maxShortRest + ') — Uzun Dinlenme gerekli'
          : `Kısa Dinlenme (${shortRestRem}/${maxShortRest}): Yarı HP + Silah Yetenekleri + Warlock Slotları`);
    }
    if (shortRestPipsEl) {
      shortRestPipsEl.style.display = (canRest && !currentHotbarCombatant?.isMarker) ? 'inline-flex' : 'none';
      shortRestPipsEl.innerHTML = Array.from({ length: maxShortRest }, (_, idx) => `<span class="bg3-rest-pip ${idx < shortRestRem ? 'is-available' : ''}"></span>`).join('');
      shortRestPipsEl.title = `Kalan Kısa Dinlenme Hakları: ${shortRestRem}/${maxShortRest}`;
    }
    if (longRestBtnEl) {
      longRestBtnEl.style.display = canRest ? '' : 'none';
      const blockedLong = !showDmPanelBtns && combatState.active;
      longRestBtnEl.disabled = blockedLong;
      longRestBtnEl.title = blockedLong
        ? 'Savaş sırasında uzun dinlenme yapılamaz (DM yapabilir)'
        : 'Uzun Dinlenme (Tam HP, Tüm Büyü Slotları, Tüm Kısa Dinlenme Hakları)';
    }

    // 2. Kuşanılan Silahlardan Otomatik Aksiyonlar & Silah Yetenekleri + Atanmış Büyü/Özel Presetler
    if (hotbarSlotsTrack) {
      const bg3H = window.__bg3UiHelpers;
      const weaponActions = (bg3H && typeof bg3H.generateWeaponCombatActions === 'function')
        ? bg3H.generateWeaponCombatActions(currentHotbarCombatant)
        : [];
      window.__webdnd_dynamicWeaponPresets = weaponActions;

      const allPresets = (typeof window.__webdnd_getAttackPresets === 'function' ? window.__webdnd_getAttackPresets() : null) || window.__webdnd_attackPresetsCache || [];
      const bg3Catalog = (bg3H && typeof bg3H.getBg3ItemsCatalog === 'function') ? bg3H.getBg3ItemsCatalog() : [];
      const itemAbilities = (window.WebDndItemEffects && typeof window.WebDndItemEffects.generateItemGrantedAbilities === 'function')
        ? window.WebDndItemEffects.generateItemGrantedAbilities(currentHotbarCombatant, bg3Catalog, allPresets)
        : [];
      window.__webdnd_dynamicItemAbilities = itemAbilities;

      const currentEquipped = typeof window.__webdnd_getActiveEquippedPreset === 'function' ? window.__webdnd_getActiveEquippedPreset() : null;
      const equippedId = currentEquipped ? currentEquipped.id : null;

      const assignedIds = Array.isArray(currentHotbarCombatant.assignedAttacks) ? currentHotbarCombatant.assignedAttacks : [];
      const spellPresets = [];
      const customPresets = [];
      assignedIds.forEach(pid => {
        const preset = allPresets.find(p => p.id === pid);
        if (!preset) return;
        const isSpell = Boolean(preset.consumesSpellSlot || preset.isSpell || preset.attackType === 'spell' || preset.category === 'spell' || Number(preset.baseSpellLevel) > 0);
        if (isSpell) spellPresets.push(preset);
        else customPresets.push(preset);
      });

      const groups = [];
      if ((activeHotbarCategory === 'all' || activeHotbarCategory === 'weapons') && weaponActions.length > 0) {
        groups.push({ key: 'weapons', title: '⚔️ Silahlar & Yetenekleri', titleCls: '', items: weaponActions });
      }
      if ((activeHotbarCategory === 'all' || activeHotbarCategory === 'spells') && spellPresets.length > 0) {
        groups.push({ key: 'spells', title: '✨ Büyüler', titleCls: 'is-spells', items: spellPresets });
      }
      if ((activeHotbarCategory === 'all' || activeHotbarCategory === 'items') && itemAbilities.length > 0) {
        groups.push({ key: 'items', title: '✨ Eşya Yetenekleri', titleCls: 'is-items', items: itemAbilities });
      }
      if ((activeHotbarCategory === 'all' || activeHotbarCategory === 'custom') && customPresets.length > 0) {
        groups.push({ key: 'custom', title: '⚡ Özel Presetler', titleCls: 'is-custom', items: customPresets });
      }

      const allCombined = [...weaponActions, ...spellPresets, ...itemAbilities, ...customPresets];
      const firstPreset = groups[0]?.items?.[0] || allCombined[0] || null;

      if (groups.length === 0) {
        const emptySig = `empty:${currentHotbarCombatant.id || ''}:${activeHotbarCategory}`;
        if (lastHotbarStructureSig !== emptySig) {
          lastHotbarStructureSig = emptySig;
          hotbarSlotsTrack.innerHTML = '';
          const notice = document.createElement('span');
          notice.className = 'bg3-hotbar-empty-notice';
          notice.textContent = t('no_attacks_assigned_notice', {}, '⚠️ Bu sekmede gösterilecek aksiyon/büyü yok.');
          hotbarSlotsTrack.appendChild(notice);
        }
        updateHotbarDetailBanner(null, currentHotbarCombatant);
        return;
      }

      const slotEntries = [];
      const structureParts = [
        String(currentHotbarCombatant.id || activeCombatant.id || ''),
        activeHotbarCategory,
        getIsDm() ? 'dm' : 'player'
      ];
      groups.forEach(grp => {
        const itemSigs = grp.items.map(preset => {
          const access = evaluateSlotResourceAccess(preset, activeCombatant);
          const costBadge = getActionCostShortBadge(access.cost);
          slotEntries.push({ preset, access, costBadge });
          return [
            preset.id,
            preset.isOnCooldown ? 1 : 0,
            preset.isItemAbility ? `${preset.remainingCharges ?? preset.maxCharges ?? 1}/${preset.maxCharges ?? 1}` : '',
            preset.iconUrl || '',
            preset.iconEmoji || '',
            access.cost,
            access.usedExtraAttack ? 1 : 0,
            costBadge.code
          ].join(':');
        });
        structureParts.push(`${grp.key}[${itemSigs.join(',')}]`);
      });

      const structureSig = structureParts.join('|');
      const isTargetingActive = Boolean(window.__webdnd_isTargetingActive?.());

      if (structureSig === lastHotbarStructureSig) {
        const existingSlots = hotbarSlotsTrack.querySelectorAll('.bg3-hotbar-slot');
        if (existingSlots.length === slotEntries.length) {
          slotEntries.forEach(({ preset, access }, idx) => {
            const slot = existingSlots[idx];
            slot._hotbarCtx = { preset, access, activeCombatant, currentHotbarCombatant };
            slot.classList.toggle('is-cooldown', Boolean(preset.isOnCooldown));
            slot.classList.toggle('is-resource-depleted', !access.allowed || Boolean(access.requiresOverride));
            slot.classList.toggle('is-dm-override-ready', Boolean(access.allowed && access.requiresOverride));
            const isSelected = equippedId ? equippedId === preset.id : (preset === firstPreset);
            const isEquippedOn = Boolean(isSelected && !preset.isOnCooldown && access.allowed);
            slot.classList.toggle('is-equipped', isEquippedOn);
            slot.classList.toggle('is-targeting-active', Boolean(isEquippedOn && isTargetingActive && equippedId === preset.id));
          });

          const activePreset = allCombined.find(p => p.id === equippedId) || firstPreset;
          if (activePreset) {
            updateHotbarDetailBanner(activePreset, currentHotbarCombatant);
          }
          return;
        }
      }

      lastHotbarStructureSig = structureSig;
      hotbarSlotsTrack.innerHTML = '';

      let flatIdx = 0;
      groups.forEach((grp, gIdx) => {
        if (gIdx > 0) {
          const sep = document.createElement('div');
          sep.className = 'bg3-hotbar-group-sep';
          hotbarSlotsTrack.appendChild(sep);
        }

        const grpDiv = document.createElement('div');
        grpDiv.className = 'bg3-hotbar-group';

        const grpTitle = document.createElement('div');
        grpTitle.className = `bg3-hotbar-group-title ${grp.titleCls}`;
        grpTitle.textContent = grp.title;
        grpDiv.appendChild(grpTitle);

        const grpGrid = document.createElement('div');
        grpGrid.className = 'bg3-hotbar-group-grid';

        grp.items.forEach(preset => {
          const { access, costBadge } = slotEntries[flatIdx++];
          const slot = document.createElement('div');
          slot.className = 'bg3-hotbar-slot';
          if (preset.isWeaponAbility) slot.classList.add('is-weapon-ability');
          if (preset.isItemAbility) slot.classList.add('is-item-ability');
          if (access.cost === 'bonus_action') slot.classList.add('is-bonus-action');
          if (access.cost === 'reaction') slot.classList.add('is-reaction-action');
          if (access.cost === 'free') slot.classList.add('is-free-action');
          if (access.usedExtraAttack) slot.classList.add('is-extra-attack-ready');
          if (preset.isOnCooldown) slot.classList.add('is-cooldown');
          if (!access.allowed) slot.classList.add('is-resource-depleted');
          else if (access.requiresOverride) slot.classList.add('is-resource-depleted', 'is-dm-override-ready');
          slot.dataset.presetId = preset.id;
          slot._hotbarCtx = { preset, access, activeCombatant, currentHotbarCombatant };

          const isSelected = equippedId ? equippedId === preset.id : (preset === firstPreset);
          if (isSelected && (!preset.isOnCooldown || getIsDm()) && access.allowed) {
            slot.classList.add('is-equipped');
            if (isTargetingActive && equippedId === preset.id) {
              slot.classList.add('is-targeting-active');
            }
          }

          const iconEmoji = preset.iconEmoji || getPresetIconEmoji(preset);
          const iconHtml = preset.iconUrl
            ? `<img src="${escapeHtml(preset.iconUrl)}" alt="" loading="lazy" decoding="async" onerror="this.parentElement.textContent='${iconEmoji}'">`
            : iconEmoji;

          let cornerBadgeHtml = '';
          if (preset.isItemAbility) {
            const maxC = Math.max(1, Number(preset.maxCharges ?? 1));
            const remC = Number(preset.remainingCharges ?? maxC);
            cornerBadgeHtml = `<span class="bg3-hotbar-corner-badge item-charge" title="Eşya Yeteneği Şarjı: ${remC}/${maxC}">${remC}/${maxC}</span>`;
          } else if (preset.isWeaponAbility) {
            cornerBadgeHtml = access.cost === 'bonus_action'
              ? `<span class="bg3-hotbar-corner-badge bonus" title="Bonus Aksiyon + Kısa Dinlenme">B</span>`
              : `<span class="bg3-hotbar-corner-badge wa" title="Silah Yeteneği (Kısa Dinlenme)">⚡</span>`;
          } else if (access.cost === 'bonus_action' || preset.isOffHandAttack) {
            cornerBadgeHtml = `<span class="bg3-hotbar-corner-badge bonus" title="Bonus Aksiyon">B</span>`;
          } else if (access.cost === 'reaction') {
            cornerBadgeHtml = `<span class="bg3-hotbar-corner-badge reaction" title="Tepki">R</span>`;
          } else if (preset.consumesSpellSlot) {
            cornerBadgeHtml = `<span class="bg3-hotbar-corner-badge lvl">${preset.baseSpellLevel || 1}</span>`;
          } else if (preset.attackType === 'spell') {
            cornerBadgeHtml = `<span class="bg3-hotbar-corner-badge cantrip">C</span>`;
          } else {
            cornerBadgeHtml = `<span class="bg3-hotbar-corner-badge weapon">⚔</span>`;
          }

          const costCornerDot = `<span class="bg3-hotbar-cost-dot ${costBadge.cls}" title="${escapeHtml(access.costLabel)}">${costBadge.code}</span>`;
          const extraCornerBadge = access.usedExtraAttack
            ? `<span class="bg3-hotbar-extra-atk-dot" title="Ekstra Saldırı Hakkı Hazır">2×</span>`
            : '';
          const cooldownTitle = preset.isItemAbility ? 'Şarj Tükendi (Dinlenme / DM Yenileme Gerekli)' : 'Kısa Dinlenme Gerekli';
          const cooldownOverlay = preset.isOnCooldown ? `<span class="bg3-hotbar-cooldown-lock" title="${cooldownTitle}">🔒</span>` : '';

          slot.innerHTML = `
            <div class="bg3-hotbar-slot-icon">${iconHtml}</div>
            ${costCornerDot}
            ${extraCornerBadge}
            ${cornerBadgeHtml}
            ${cooldownOverlay}
          `;

          slot.addEventListener('mouseenter', () => {
            const ctx = slot._hotbarCtx;
            showHotbarRichTooltip(slot, ctx.preset, ctx.activeCombatant);
          });
          slot.addEventListener('mouseleave', hideHotbarRichTooltip);

          slot.addEventListener('click', (e) => {
            e.stopPropagation();
            hideHotbarRichTooltip();

            const ctx = slot._hotbarCtx;
            const p = ctx.preset;
            const acc = ctx.access;
            const actC = ctx.activeCombatant;
            const curHotC = ctx.currentHotbarCombatant;

            if (p.isOnCooldown && !getIsDm()) {
              showCombatWarningToast(
                p.isItemAbility
                  ? `⏳ "${p.name}" şarjı tükendi. Dinlenin veya DM şarj yenilemesi isteyin.`
                  : `⏳ "${p.name}" kullanıldı. Yenilemek için "⛺ Kısa Dinlenme" butonuna tıklayın.`,
                true
              );
              return;
            }

            if (!acc.canPlayerTurn) {
              showCombatWarningToast(`⏳ ${acc.reason || 'Sadece kendi turunda aksiyon kullanabilirsin!'}`, true);
              return;
            }
            if (!acc.allowed) {
              showCombatWarningToast(`🚫 ${acc.reason || 'Kaynak tükendi!'}`, true);
              return;
            }

            hotbarSlotsTrack.querySelectorAll('.bg3-hotbar-slot').forEach(s => s.classList.remove('is-equipped'));
            slot.classList.add('is-equipped');
            updateHotbarDetailBanner(p, curHotC);

            if (getIsDm()) {
              if (curHotC && typeof window.__webdnd_selectAttacker === 'function') {
                const atkKey = curHotC.isMarker
                  ? `marker:${curHotC.id}`
                  : `character:${curHotC.characterId || curHotC.id}`;
                const atkSelect = document.getElementById('atk-attacker-select');
                if (atkSelect && atkSelect.value !== atkKey) {
                  window.__webdnd_selectAttacker(atkKey);
                }
              }
              if (typeof window.__webdnd_equipAttackPreset === 'function') {
                window.__webdnd_equipAttackPreset(p, true, { startTargeting: true });
              }
            } else {
              launchPlayerTargetingForPreset(p, curHotC || actC);
            }
          });

          grpGrid.appendChild(slot);
        });

        grpDiv.appendChild(grpGrid);
        hotbarSlotsTrack.appendChild(grpDiv);
      });

      const activePreset = allCombined.find(p => p.id === equippedId) || firstPreset;
      if (activePreset) {
        updateHotbarDetailBanner(activePreset, currentHotbarCombatant);
        if (!equippedId && typeof window.__webdnd_equipAttackPreset === 'function') {
          window.__webdnd_equipAttackPreset(activePreset, false, { startTargeting: false, fromTurnSwitch: true });
        }
      }
    }
  }

  /**
   * Alt hotbar'daki seçili aksiyonun tam adı, zarı, türü ve etkilerini gösteren detay kartı
   */
  function updateHotbarDetailBanner(preset, combatant) {
    const banner = document.getElementById('bg3-hotbar-detail-banner');
    if (!banner) return;
    if (!preset) {
      banner.style.display = 'none';
      return;
    }
    banner.style.display = 'flex';

    currentHotbarSelectedPreset = preset;

    const iconEl = document.getElementById('bg3-hotbar-detail-icon');
    const nameEl = document.getElementById('bg3-hotbar-detail-name');
    const typeBadge = document.getElementById('bg3-hotbar-detail-type-badge');
    const targetingBadge = document.getElementById('bg3-hotbar-detail-targeting-badge');
    const npcBadge = document.getElementById('bg3-hotbar-detail-npc-badge');
    const diceEl = document.getElementById('bg3-hotbar-detail-dice');
    const rangeEl = document.getElementById('bg3-hotbar-detail-range');
    const effectsEl = document.getElementById('bg3-hotbar-detail-effects');

    if (targetingBadge) {
      const tCfg = window.__webdnd_targeting
        ? window.__webdnd_targeting.normalizeTargeting(preset)
        : { targetType: preset.targetType || (preset.isAoe ? 'aoe' : 'single'), maxTargets: preset.maxTargets || 1, aoeShape: preset.aoeShape || 'circle', aoeRadius: preset.aoeRadius || 2, allowDuplicateTargets: preset.allowDuplicateTargets !== false };
      targetingBadge.style.display = 'inline-flex';
      if (tCfg.targetType === 'aoe') {
        const shapes = { circle: 'Daire', cone: 'Koni', line: 'Hat', square: 'Kare' };
        targetingBadge.textContent = `💥 Alan: ${shapes[tCfg.aoeShape] || 'Daire'} (${tCfg.aoeRadius} Kare)`;
        targetingBadge.style.background = 'rgba(239, 68, 68, 0.22)';
        targetingBadge.style.borderColor = '#ef4444';
        targetingBadge.style.color = '#fca5a5';
      } else if (tCfg.targetType === 'multi') {
        targetingBadge.textContent = `🎯 Çoklu: Maks ${tCfg.maxTargets}${tCfg.allowDuplicateTargets ? ' (xN)' : ''}`;
        targetingBadge.style.background = 'rgba(16, 185, 129, 0.22)';
        targetingBadge.style.borderColor = '#10b981';
        targetingBadge.style.color = '#6ee7b7';
      } else {
        targetingBadge.textContent = '🎯 Tek Hedef';
        targetingBadge.style.background = 'rgba(148, 163, 184, 0.18)';
        targetingBadge.style.borderColor = 'rgba(148, 163, 184, 0.45)';
        targetingBadge.style.color = '#e2e8f0';
      }
    }

    if (iconEl) {
      if (preset.iconUrl) {
        iconEl.innerHTML = `<img src="${escapeHtml(preset.iconUrl)}" alt="" onerror="this.parentElement.textContent='✨'">`;
      } else {
        iconEl.textContent = getPresetIconEmoji(preset);
      }
    }

    if (nameEl) {
      nameEl.textContent = preset.name || 'Saldırı';
    }

    if (typeBadge) {
      const meta = preset.bg3TooltipMeta;
      if (meta) {
        if (preset.isWeaponAbility) {
          typeBadge.textContent = preset.isOnCooldown ? '🔒 Silah Yeteneği (Beklemede)' : '⚡ Silah Yeteneği';
          typeBadge.style.background = preset.isOnCooldown ? 'rgba(239, 68, 68, 0.2)' : 'rgba(245, 158, 11, 0.22)';
          typeBadge.style.borderColor = preset.isOnCooldown ? '#ef4444' : '#f59e0b';
          typeBadge.style.color = preset.isOnCooldown ? '#fca5a5' : '#fde68a';
        } else if ((getAE()?.normalizeActionCost?.(preset.actionCost) === 'bonus_action') || preset.actionCost === 'bonus' || preset.isOffHandAttack) {
          typeBadge.textContent = '🔸 Bonus Aksiyon';
          typeBadge.style.background = 'rgba(249, 115, 22, 0.22)';
          typeBadge.style.borderColor = '#f97316';
          typeBadge.style.color = '#fdba74';
        } else {
          typeBadge.textContent = `⚔️ ${meta.weaponName || 'Silah Saldırısı'}`;
          typeBadge.style.background = 'rgba(234, 179, 8, 0.2)';
          typeBadge.style.borderColor = '#eab308';
          typeBadge.style.color = '#fde047';
        }
      } else if (preset.consumesSpellSlot) {
        typeBadge.textContent = `✨ Seviye ${preset.baseSpellLevel || 1} Büyü`;
        typeBadge.style.background = 'rgba(56, 189, 248, 0.2)';
        typeBadge.style.borderColor = '#38bdf8';
        typeBadge.style.color = '#7dd3fc';
      } else if (preset.attackType === 'spell') {
        typeBadge.textContent = '✨ Cantrip';
        typeBadge.style.background = 'rgba(168, 85, 247, 0.2)';
        typeBadge.style.borderColor = '#a855f7';
        typeBadge.style.color = '#d8b4fe';
      } else {
        typeBadge.textContent = '⚔️ Fiziksel / Silah';
        typeBadge.style.background = 'rgba(234, 179, 8, 0.2)';
        typeBadge.style.borderColor = '#eab308';
        typeBadge.style.color = '#fde047';
      }
    }

    const isNpc = Boolean(combatant && combatant.isMarker);
    if (npcBadge) {
      if (isNpc) {
        npcBadge.style.display = 'inline-flex';
        npcBadge.textContent = '✨ NPC: Sınırsız Büyü';
      } else {
        npcBadge.style.display = 'none';
      }
    }

    if (diceEl) {
      const meta = preset.bg3TooltipMeta;
      if (meta && meta.damageFormulaText) {
        diceEl.textContent = `🎲 ${meta.damageFormulaText}${meta.attackBonusText ? ` (${meta.attackBonusText})` : ''}`;
      } else {
        const dice = formatPresetShortDice(preset);
        diceEl.textContent = dice ? `🎲 ${dice}` : '🎲 Doğrudan Etki';
      }
    }

    if (rangeEl) {
      const meta = preset.bg3TooltipMeta;
      const parts = [];
      if (meta) {
        if (meta.rangeText) parts.push(`🎯 ${meta.rangeText}`);
        if (meta.statLabel) parts.push(`📊 ${meta.statLabel}`);
        if (meta.saveDcText) parts.push(`🎲 ${meta.saveDcText}`);
        if (preset.halfDamageOnMiss) parts.push('½ Hasar');
      } else {
        if (preset.deliveryType === 'melee') parts.push('⚔️ Yakın');
        else if (preset.range) parts.push(`🎯 ${preset.range}m`);
        if (preset.isAoe) parts.push(`💥 Alan: ${preset.aoeRadius || 1}m`);
        if (preset.saveStat) parts.push(`🎲 DC ${preset.saveStat}`);
        if (preset.autoHit) parts.push('🎯 Kesin İsabet');
        if (preset.halfDamageOnMiss) parts.push('½ Iska');
      }
      rangeEl.textContent = parts.join(' | ') || '🎯 Doğrudan Hedef';
    }

    if (effectsEl) {
      const meta = preset.bg3TooltipMeta;
      const effParts = [];
      if (meta?.properties?.length > 0) {
        effParts.push(`🏷️ ${meta.properties.join(' • ')}`);
      }
      if (meta?.cooldownText) {
        effParts.push(meta.cooldownText);
      }
      if (preset.statusEffectsToApply && preset.statusEffectsToApply.length > 0) {
        const statuses = preset.statusEffectsToApply.map(s => s.name || s.id).join(', ');
        effParts.push(`⚡ Durum: ${statuses}`);
      }
      if (preset.spawnTerrainConfig) {
        effParts.push('🌊 Alan/Zemin Yaratır');
      }
      if (preset.spawnTokenConfig) {
        effParts.push('🐉 Yaratık Çağırır');
      }
      if (preset.description) {
        effParts.push(preset.description.slice(0, 95));
      }
      effectsEl.textContent = effParts.join(' — ') || 'Seçildiğinde kuşanılır.';
    }
  }

  function getPresetIconEmoji(preset) {
    if (!preset) return '⚔️';
    const nature = preset.actionNature || '';
    const name = (preset.name || '').toLowerCase();
    if (nature === 'heal' || name.includes('heal') || name.includes('şifa') || name.includes('cure') || name.includes('iyileş')) return '💚';
    if (nature === 'summon' || Boolean(preset.spawnTokenConfig)) return '🐉';
    if (nature === 'teleport' || name.includes('teleport') || name.includes('misty step') || name.includes('ışınlan')) return '🌀';
    if (nature === 'hazard' || Boolean(preset.spawnTerrainConfig)) return '🌊';
    if (name.includes('fire') || name.includes('ateş') || name.includes('alev') || name.includes('ignite')) return '🔥';
    if (name.includes('water') || name.includes('su ') || name.includes('ice') || name.includes('buz') || name.includes('frost')) return '💧';
    if (name.includes('thunder') || name.includes('lightn') || name.includes('şimşek') || name.includes('yıldırım')) return '⚡';
    if (name.includes('poison') || name.includes('zehir') || name.includes('acid') || name.includes('asit')) return '🧪';
    if (name.includes('arrow') || name.includes('bow') || name.includes('ok ') || name.includes('yay')) return '🏹';
    if (preset.attackType === 'spell') return '✨';
    return '⚔️';
  }

  /**
   * "Attack Panele Götür" butonunun tam ve hatasız yönlendirmesi
   */
  function navigateToAttackPanel() {
    // 1. Mobile control panel'i aç (varsa)
    const panel = document.getElementById('control-panel');
    const overlay = document.getElementById('sidebar-overlay');
    if (panel) panel.classList.add('panel-open');
    if (overlay) overlay.classList.add('active');

    // 2. Tab'ı 'combat' sekmesine geçir
    const combatTabBtn = document.querySelector('.panel-tab-btn[data-tab-target="combat"]');
    if (combatTabBtn) combatTabBtn.click();

    // 3. Sıradaki aktif combatant varsa onu saldırgan olarak seç
    if (currentHotbarCombatant) {
      const key = currentHotbarCombatant.isMarker ? `marker:${currentHotbarCombatant.id}` : `character:${currentHotbarCombatant.characterId || currentHotbarCombatant.id}`;
      if (typeof window.__webdnd_selectAttacker === 'function') {
        window.__webdnd_selectAttacker(key);
      }
    } else if (combatState && combatState.combatants && combatState.combatants.length > 0) {
      const activeIdx = combatState.currentTurnIndex || 0;
      const activeCombatant = combatState.combatants[activeIdx];
      if (activeCombatant) {
        const key = activeCombatant.isMarker ? `marker:${activeCombatant.id}` : `character:${activeCombatant.characterId || activeCombatant.id}`;
        if (typeof window.__webdnd_selectAttacker === 'function') {
          window.__webdnd_selectAttacker(key);
        }
      }
    }

    // 4. Seçili preseti kuşan
    if (currentHotbarSelectedPreset && typeof window.__webdnd_equipAttackPreset === 'function') {
      window.__webdnd_equipAttackPreset(currentHotbarSelectedPreset.id);
    }

    // 5. Attack panel konteynerine yumuşakça kaydır ve dikkat çekmek için altın çerçeve yak
    const atkPanelContainer = document.getElementById('attack-panel-container');
    if (atkPanelContainer) {
      atkPanelContainer.scrollIntoView({ behavior: 'smooth', block: 'start' });
      atkPanelContainer.classList.add('hotbar-highlight-pulse');
      setTimeout(() => {
        atkPanelContainer.classList.remove('hotbar-highlight-pulse');
      }, 1800);
    }
  }

  // Preset kuşanıldığında hotbar'daki seçili slotu ve detay kartını güncelleme
  window.__webdnd_onPresetEquipped = function (presetId) {
    if (!hotbarSlotsTrack) return;
    const slots = hotbarSlotsTrack.querySelectorAll('.bg3-hotbar-slot');
    const dynPresets = Array.isArray(window.__webdnd_dynamicWeaponPresets) ? window.__webdnd_dynamicWeaponPresets : [];
    const allPresets = typeof window.__webdnd_getAttackPresets === 'function' ? window.__webdnd_getAttackPresets() : [];
    const matchedPreset = dynPresets.find(p => p.id === presetId) || allPresets.find(p => p.id === presetId);

    slots.forEach(slot => {
      if (presetId && slot.dataset.presetId === presetId) {
        slot.classList.add('is-equipped');
      } else {
        slot.classList.remove('is-equipped');
      }
    });

    if (matchedPreset) {
      updateHotbarDetailBanner(matchedPreset, currentHotbarCombatant);
    }
  };

  // Hotbar yatay tekerlek (mouse wheel) kaydırma desteği
  const hotbarSlotsWrapper = document.getElementById('bg3-hotbar-slots-wrapper');
  if (hotbarSlotsWrapper) {
    hotbarSlotsWrapper.addEventListener('wheel', (e) => {
      if (e.deltaY !== 0) {
        e.preventDefault();
        hotbarSlotsWrapper.scrollLeft += e.deltaY;
      }
    }, { passive: false });
  }

  // Saldırı panelini aç / odakla butonları (Her iki buton için de)
  if (hotbarOpenPanelBtn) {
    hotbarOpenPanelBtn.addEventListener('click', navigateToAttackPanel);
  }
  const detailOpenBtn = document.getElementById('bg3-hotbar-detail-open-panel-btn');
  if (detailOpenBtn) {
    detailOpenBtn.addEventListener('click', navigateToAttackPanel);
  }
  function buildPlayerAttackerObject(entity) {
    if (!entity) return null;
    const chId = entity.characterId || entity.id;
    return {
      type: entity.isMarker ? 'marker' : 'character',
      id: chId,
      characterId: chId,
      isMarker: Boolean(entity.isMarker),
      name: entity.name || 'Karakter',
      data: entity,
      spell_slots: entity.spell_slots || {}
    };
  }

  function launchPlayerTargetingForPreset(preset, entity) {
    if (!preset || !window.__webdnd_targeting?.startForEquippedPreset) return;
    const atkObj = buildPlayerAttackerObject(entity || currentHotbarCombatant);
    if (!atkObj) return;
    window.__webdnd_targeting.startForEquippedPreset(preset, atkObj);
  }

  // Oyuncu (non-DM) için Hotbar üzerinden aksiyon & büyü yürütme desteği (attack-panel.js sadece DM içindir)
  if (!getIsDm()) {
    if (typeof window.__webdnd_getAttackerSpellSlots !== 'function') {
      window.__webdnd_getAttackerSpellSlots = (atk) => {
        const targetEntity = currentHotbarCombatant || combatState.combatants?.[combatState.currentTurnIndex] || null;
        const slots = atk?.spell_slots || atk?.data?.spell_slots || targetEntity?.spell_slots || (typeof characterData !== 'undefined' ? characterData?.spell_slots : {}) || {};
        return { slots, isNpc: Boolean(atk?.isMarker) };
      };
    }

    if (typeof window.__webdnd_executeTargetedAction !== 'function') {
      const computePlayerAttackerStats = (entity, statOverride) => {
        const mod = String(statOverride || 'STR').toUpperCase();
        const stats = entity?.stats || {};
        const keyMap = {
          STR: { stat: 'str', bonus: 'str_bonus' },
          DEX: { stat: 'dex', bonus: 'dex_bonus' },
          INT: { stat: 'int', bonus: 'int_bonus' },
          CON: { stat: 'con', bonus: 'con_bonus' },
          WIS: { stat: 'wis', bonus: 'wis_bonus' },
          CHR: { stat: 'cha', alt: 'chr', bonus: 'cha_bonus', altBonus: 'chr_bonus' },
          CHA: { stat: 'cha', alt: 'chr', bonus: 'cha_bonus', altBonus: 'chr_bonus' }
        };
        const keys = keyMap[mod] || keyMap.STR;
        const statVal = stats[keys.stat] ?? (keys.alt ? stats[keys.alt] : undefined) ?? entity?.[keys.stat] ?? 10;
        const bonusVal = stats[keys.bonus] ?? (keys.altBonus ? stats[keys.altBonus] : undefined) ?? 0;
        return {
          stat: statVal,
          bonus: bonusVal,
          level: Math.max(1, parseInt(entity?.level, 10) || 1),
          useBg3Math: true,
          spellcastingAbility: entity?.spellcasting_ability ?? entity?.spellcastingAbility ?? null
        };
      };

      const findTargetElClient = (tgtType, tgtId) => {
        if (typeof window.__webdnd_findTargetTokenEl === 'function') {
          const f = window.__webdnd_findTargetTokenEl(tgtType, tgtId);
          if (f) return f;
        }
        return document.querySelector(`.token[data-id="${tgtId}"]`) ||
               document.querySelector(`.token[data-character-id="${tgtId}"]`);
      };

      const deductPlayerSpellSlot = async (entity, spellLevel) => {
        if (!entity || entity.isMarker) return;
        const charId = entity.characterId || entity.id;
        const existingSlots = { ...(entity.spell_slots || {}) };
        const slotKey = `lvl${spellLevel}`;
        const entry = existingSlots[String(spellLevel)];
        const curVal = entry && typeof entry === 'object' ? (parseInt(entry.current, 10) || 0) : (parseInt(existingSlots[slotKey], 10) || 0);
        const nextVal = Math.max(0, curVal - 1);
        const maxVal = entry && typeof entry === 'object' ? Math.max(nextVal, parseInt(entry.max, 10) || curVal) : Math.max(nextVal, parseInt(existingSlots[`max_lvl${spellLevel}`], 10) || curVal);

        const updatedSlots = { ...existingSlots };
        updatedSlots[slotKey] = nextVal;
        updatedSlots[`max_lvl${spellLevel}`] = maxVal;
        updatedSlots[String(spellLevel)] = { max: maxVal, current: nextVal };
        entity.spell_slots = updatedSlots;
        if (typeof characterData !== 'undefined' && characterData && String(characterData.id) === String(charId)) {
          characterData.spell_slots = updatedSlots;
        }
        try {
          await fetch(`/api/characters/${charId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ spell_slots: updatedSlots })
          });
        } catch (err) {
          console.warn('Oyuncu büyü slotu düşürme hatası:', err);
        }
      };

      window.__webdnd_executeTargetedAction = async function (payload) {
        if (!payload || !payload.preset || !combatState.active) return;
        const activeC = combatState.combatants?.[combatState.currentTurnIndex] || null;
        if (!activeC) return;

        const entity = resolveFullCombatantEntity(activeC) || activeC;
        const preset = payload.preset;
        const access = evaluateSlotResourceAccess(preset, activeC);
        if (!access.allowed) {
          showCombatWarningToast(`🚫 ${access.reason || 'Kaynak tükendi!'}`, true);
          return;
        }

        const charId = entity.characterId || entity.id;
        const strictRules = combatState.strictRules !== false;
        const consumesSlot = Boolean(preset.consumesSpellSlot) && !preset.isItemAbility && !entity.isMarker;
        const chosenLvl = Math.max(1, parseInt(payload.chosenSpellLevel || preset.chosenSpellLevel || preset.baseSpellLevel || 1, 10) || 1);

        if (consumesSlot) {
          const slots = entity.spell_slots || {};
          const entry = slots[String(chosenLvl)];
          const curSlot = entry && typeof entry === 'object' ? (parseInt(entry.current, 10) || 0) : (parseInt(slots[`lvl${chosenLvl}`], 10) || 0);
          if (strictRules && curSlot <= 0) {
            showCombatWarningToast(`🚫 Seviye ${chosenLvl} büyü slotu kalmadı!`, true);
            return;
          }
        }

        const targets = Array.isArray(payload.targets) ? [...payload.targets] : [];
        const effectiveTargetType = payload.targetType || preset.targetType || 'single';
        if (targets.length === 0 && (['buff', 'summon', 'hazard', 'teleport', 'utility'].includes(preset.actionNature || 'damage') || Boolean(preset.requiresConcentration)) && effectiveTargetType !== 'aoe') {
          targets.push({ type: 'character', id: charId, name: entity.name, data: entity, count: 1 });
        }

        const atkEl = findTargetElClient('character', charId);
        const atkPos = atkEl
          ? { x: (parseFloat(atkEl.style.left) || atkEl.offsetLeft || 0) + (atkEl.offsetWidth || 50) / 2, y: (parseFloat(atkEl.style.top) || atkEl.offsetTop || 0) + (atkEl.offsetHeight || 50) / 2 }
          : { x: 100, y: 100 };

        const broadcastTargets = [];
        const senderSocketId = (typeof socket !== 'undefined' && socket.id) ? socket.id : null;
        const castBatchId = `batch_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

        // Tüm hedeflerin saldırı zarlarını paralel hesapla (erken yerel patlama YOK; sunucu tek combatImpactBatch ile yayınlar)
        const attackEntries = await Promise.all(targets.map(async (tgt) => {
          try {
            const targetAC = (Number(tgt.data?.ac) || 10) + (Number(tgt.data?.ac_bonus) || 0);
            const hitCount = effectiveTargetType === 'multi' ? Math.max(1, parseInt(tgt.count, 10) || 1) : 1;
            const atkBody = {
              attacker: { type: 'character', id: charId },
              attackerStats: computePlayerAttackerStats(entity, preset.stat),
              target: { type: tgt.type, id: tgt.id },
              targetAC,
              attackType: preset.attackType || (consumesSlot ? 'spell' : 'physical'),
              actionNature: preset.actionNature || 'damage',
              healPool: preset.healPool || null,
              healTarget: preset.healTarget || 'self',
              lifestealPercent: preset.lifestealPercent || 0,
              advantage: false,
              disadvantage: Boolean(payload.autoDisadvantage || tgt.autoDisadvantage),
              attackCount: hitCount,
              extraDamage: preset.extraDamage || 0,
              damageMultiplier: preset.damageMultiplier ?? 1,
              flatAttackBonus: Number(preset.enchantBonus) || 0,
              onHitSave: preset.onHitSave || null,
              weaponActionKey: preset.weaponActionKey || null,
              itemAbilityKey: preset.itemAbilityKey || null,
              dmOverride: Boolean(getIsDm()),
              halfDamageOnMiss: Boolean(preset.halfDamageOnMiss),
              autoHit: Boolean(preset.autoHit),
              saveStat: preset.saveStat || null,
              cleanseTags: preset.cleanseTags || null,
              reviveDead: Boolean(preset.reviveDead),
              reduceMaxHp: preset.reduceMaxHp || 0,
              spawnTerrainConfig: preset.spawnTerrainConfig || null,
              spawnTokenConfig: preset.spawnTokenConfig || null,
              statusEffectsToApply: preset.statusEffectsToApply || [],
              appliedConditions: preset.appliedConditions || [],
              requiresConcentration: Boolean(preset.requiresConcentration),
              presetId: preset.id || null,
              skillEffects: preset.skillEffects || null,
              spellName: preset.turkishName || preset.englishName || preset.name || '',
              usedSpellLevel: consumesSlot ? chosenLvl : null,
              baseSpellLevel: preset.baseSpellLevel || preset.spellLevel || preset.level || null,
              physicalDamageType: preset.physicalDamageType || 'slashing',
              physical: preset.dicePools?.phys || preset.dicePools?.physical || {},
              element1: preset.dicePools?.elem1 || {},
              element2: preset.dicePools?.elem2 || {}
            };

            const res = await fetch('/api/combat/attack', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(atkBody)
            });
            const atkRes = await res.json();
            if (!res.ok) {
              if (atkRes?.reasonCode === 'insufficient_hp_cost' || atkRes?.reasonCode === 'requires_target_condition') {
                showCombatWarningToast(atkRes.error || 'Hedef/koşul şartı sağlanamadı!', true);
              }
              throw new Error(atkRes.error || 'Saldırı hatası');
            }
            return { tgt, hitCount, atkBody, atkRes };
          } catch (err) {
            console.warn('Oyuncu saldırı hatası:', err);
            return null;
          }
        }));

        const batchTargets = [];
        for (const entry of attackEntries) {
          if (!entry) continue;
          const { tgt, hitCount, atkBody, atkRes } = entry;
          if (atkRes.countered) {
            showCombatWarningToast(`✨ Karşı Büyü! ${atkRes.counteredBy || 'Rakip'} büyünü iptal etti!`, true);
            broadcastTargets.push({ type: tgt.type, id: tgt.id, name: tgt.name, count: 0, totalDamage: 0, totalHeal: 0, countered: true });
            continue;
          }
          if (atkRes.shieldTriggered) {
            showCombatWarningToast(`🛡️ ${tgt.name || 'Hedef'} Kalkan (+5 AC) tepkisiyle karşıladı!`, false);
          }

          const isCrit = Array.isArray(atkRes.attacks) && atkRes.attacks.some(a => a.isCritical);
          const isHit = Array.isArray(atkRes.attacks) && atkRes.attacks.some(a => a.hit);
          const outcomes = Array.isArray(atkRes.attacks)
            ? atkRes.attacks.map(a => ({ hit: Boolean(a.hit || a.halfDamageMiss), damage: Number(a.damage) || 0, isCritical: Boolean(a.isCritical), attackType: atkBody.attackType, damageType: atkBody.physicalDamageType }))
            : [];
          const impactId = `imp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

          const effectiveActNature = atkRes.actionNature || preset.actionNature || 'damage';
          const isUnconditionalSupport = ['heal', 'buff', 'cleanse', 'summon', 'hazard', 'teleport', 'utility'].includes(effectiveActNature) && !atkBody.saveStat;
          const allowConditions = Boolean(isHit || isUnconditionalSupport);
          const statusesForApply = allowConditions ? (atkRes.statusEffectsToApply || []) : [];
          const appliedCondsForApply = allowConditions ? (atkRes.appliedConditions || preset.appliedConditions || []) : [];
          const reqConc = Boolean(atkRes.requiresConcentration ?? preset.requiresConcentration);

          const hasEffectToApply = (atkRes.totalDamage || 0) > 0 || (atkRes.totalHeal || 0) > 0 || statusesForApply.length > 0 || appliedCondsForApply.length > 0 || (reqConc && allowConditions) || atkRes.cleanseTags?.length || atkRes.reviveDead || atkRes.spawnTerrainConfig || atkRes.spawnTokenConfig;
          if (hasEffectToApply || outcomes.some(o => !o.hit)) {
            batchTargets.push({
              targetType: tgt.type,
              targetId: tgt.id,
              damage: atkRes.totalDamage || 0,
              heal: atkRes.totalHeal || 0,
              healTarget: atkRes.healTarget || 'self',
              actionNature: effectiveActNature,
              statusEffectsToApply: statusesForApply,
              appliedConditions: appliedCondsForApply,
              requiresConcentration: reqConc && allowConditions,
              presetId: preset.id || null,
              skillEffects: atkRes.skillEffects || preset.skillEffects || null,
              saveFailed: Boolean(atkRes.saveFailed),
              pushCells: preset.pushCells || 0,
              pullCells: preset.pullCells || 0,
              spellName: preset.turkishName || preset.englishName || preset.name || '',
              saveDc: atkRes.spellSaveDC || atkRes.saveDc || null,
              saveAbility: atkRes.saveAbility || atkBody.saveStat || null,
              cleanseTags: atkRes.cleanseTags || null,
              reviveDead: Boolean(atkRes.reviveDead),
              reduceMaxHp: atkRes.reduceMaxHp || 0,
              spawnTerrainConfig: tgt === targets[0] ? (atkRes.spawnTerrainConfig || null) : null,
              spawnTokenConfig: tgt === targets[0] ? (atkRes.spawnTokenConfig || null) : null,
              targetX: payload.aoeCenter ? Math.round(payload.aoeCenter.x - 25) : tgt.x,
              targetY: payload.aoeCenter ? Math.round(payload.aoeCenter.y - 25) : tgt.y,
              isCritical: isCrit,
              attackType: atkBody.attackType,
              damageType: atkBody.physicalDamageType,
              impactId,
              castBatchId,
              attackOutcomes: outcomes,
              distanceCells: atkRes.distanceCells ?? null,
              actionName: preset.turkishName || preset.englishName || preset.name || 'Saldırı',
              attackerName: entity?.name || 'Saldıran',
              targetName: tgt.name || tgt.data?.name || 'Hedef',
              logDetails: atkRes.structuredLogDetails || atkRes.attacks?.[0]?.logDetails || null
            });
          }

          broadcastTargets.push({ type: tgt.type, id: tgt.id, name: tgt.name, count: hitCount, totalDamage: atkRes.totalDamage || 0, totalHeal: atkRes.totalHeal || 0 });
        }

        const deliveryType = preset.deliveryType || (payload.aoeCenter ? 'aoe' : (batchTargets.length > 1 ? 'aoe' : 'melee'));
        let vfxPayload = null;
        if (payload.aoeCenter) {
          vfxPayload = {
            kind: preset.deliveryType === 'ranged_aoe' ? 'ranged_aoe' : 'aoe',
            fromPos: atkPos,
            aoeCenter: { x: payload.aoeCenter.x, y: payload.aoeCenter.y },
            aoeInfo: { x: payload.aoeCenter.x, y: payload.aoeCenter.y, radius: payload.aoeCenter.radiusPx || (preset.aoeRadius || 2) * 50 },
            style: preset.attackType === 'spell' ? 'arcane' : 'fire'
          };
        } else if (deliveryType === 'projectile' && targets.length > 0) {
          const targetPositions = targets.map(tgt => {
            const el = tgt.tokenEl || findTargetElClient(tgt.type, tgt.id);
            if (!el) return null;
            const sz = el.offsetWidth || 50;
            return { x: (parseFloat(el.style.left) || el.offsetLeft || 0) + sz / 2, y: (parseFloat(el.style.top) || el.offsetTop || 0) + sz / 2 };
          }).filter(Boolean);
          vfxPayload = {
            kind: 'projectile',
            fromPos: atkPos,
            targetPositions,
            style: preset.attackType === 'spell' ? 'arcane' : 'arrow'
          };
        }

        if (batchTargets.length > 0 || preset.weaponActionKey || preset.itemAbilityKey) {
          try {
            await fetch('/api/combat/apply-batch', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                batchId: castBatchId,
                castBatchId,
                deliveryType,
                vfx: vfxPayload,
                attackerType: 'character',
                attackerId: charId,
                senderSocketId,
                actionNature: preset.actionNature || 'damage',
                weaponActionKey: preset.weaponActionKey || null,
                itemAbilityKey: preset.itemAbilityKey || null,
                targets: batchTargets
              })
            });
          } catch (err) {
            console.warn('Toplu saldırı uygulama hatası:', err);
          }
        }

        if (consumesSlot) {
          await deductPlayerSpellSlot(entity, chosenLvl);
        }

        if (typeof socket !== 'undefined') {
          socket.emit('consumeCombatResource', {
            combatantId: activeC.id,
            actionCost: access.cost,
            actionName: preset.name || 'Saldırı',
            isWeaponAutoAction: Boolean(preset.isWeaponAutoAction),
            isWeaponAbility: Boolean(preset.isWeaponAbility),
            isOffHandAttack: Boolean(preset.isOffHandAttack),
            attackType: preset.attackType || 'physical',
            actionNature: preset.actionNature || 'damage',
            consumesSpellSlot: consumesSlot
          });

          socket.emit('combatActionExecuted', {
            actionId: 'act_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
            attacker: { type: 'character', id: charId, name: entity.name },
            preset: { id: preset.id, name: preset.name, targetType: effectiveTargetType, attackType: preset.attackType || 'physical', actionNature: preset.actionNature || 'damage', aoeShape: preset.aoeShape || 'circle', aoeRadius: preset.aoeRadius || 2 },
            targetType: effectiveTargetType,
            targets: broadcastTargets,
            aoeCenter: payload.aoeCenter || null,
            chosenSpellLevel: consumesSlot ? chosenLvl : null
          });
        }
      };
    }
  }

  const detailTargetBtn = document.getElementById('bg3-hotbar-detail-target-btn');
  if (detailTargetBtn) {
    detailTargetBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!currentHotbarSelectedPreset) return;
      if (currentHotbarSelectedPreset.isOnCooldown && !getIsDm()) {
        showCombatWarningToast(
          currentHotbarSelectedPreset.isItemAbility
            ? `⏳ "${currentHotbarSelectedPreset.name}" şarjı tükendi. Dinlenin veya DM şarj yenilemesi isteyin.`
            : `⏳ "${currentHotbarSelectedPreset.name}" kullanıldı. Yenilemek için "⛺ Kısa Dinlenme" butonuna tıklayın.`,
          true
        );
        return;
      }
      const activeC = combatState.combatants?.[combatState.currentTurnIndex] || null;
      const access = evaluateSlotResourceAccess(currentHotbarSelectedPreset, activeC);
      if (!access.canPlayerTurn) {
        showCombatWarningToast(`⏳ ${access.reason || 'Sadece kendi turunda aksiyon kullanabilirsin!'}`, true);
        return;
      }
      if (!access.allowed) {
        showCombatWarningToast(`🚫 ${access.reason || 'Kaynak tükendi!'}`, true);
        return;
      }
      if (getIsDm() && typeof window.__webdnd_equipAttackPreset === 'function') {
        window.__webdnd_equipAttackPreset(currentHotbarSelectedPreset, true, { startTargeting: true });
      } else {
        launchPlayerTargetingForPreset(currentHotbarSelectedPreset, currentHotbarCombatant || activeC);
      }
    });
  }

  // === SOCKET DINLEYICILERI ===

  if (typeof socket !== 'undefined') {
    socket.on('combatStateUpdated', (state) => {
      if (!state) return;
      combatState = state;
      renderCombatBar();
    });

    socket.on('attackPresetsUpdated', () => {
      if (combatState.active && combatState.combatants) {
        const activeC = combatState.combatants[combatState.currentTurnIndex];
        if (activeC) renderBottomHotbar(activeC);
      }
    });

    socket.on('characterUpdated', (data) => {
      const updates = data?.updates;
      if (!updates) return;
      if (updates.short_rests_remaining !== undefined || updates.max_short_rests !== undefined || updates.death_saves !== undefined || updates.deathSaves !== undefined) {
        renderGlobalRestBar();
      }
      if (!combatState.active || !Array.isArray(combatState.combatants)) return;
      const syncKeys = [
        'spell_slots', 'inventory', 'equipment', 'used_weapon_actions', 'item_ability_uses', 'itemAbilityUses', 'ac', 'stats',
        'assignedAttacks', 'effectiveStats', 'level', 'proficiency_bonus', 'speed',
        'max_actions', 'max_bonus_actions', 'max_reactions', 'extra_attacks', 'common_action_overrides', 'activeEffects', 'concentration',
        'death_saves', 'deathSaves', 'short_rests_remaining', 'max_short_rests', 'uses_death_saves', 'hp_current', 'current_hp', 'max_hp', 'hp_max', 'isDead', 'reaction_preferences'
      ];
      if (!syncKeys.some(k => updates[k] !== undefined)) return;

      let changed = false;
      combatState.combatants.forEach(c => {
        if (!c.isMarker && (
          c.id === data.id ||
          (data.characterId && String(c.characterId) === String(data.characterId)) ||
          (updates.id && String(c.characterId) === String(updates.id))
        )) {
          if (updates.spell_slots) c.spell_slots = { ...(c.spell_slots || {}), ...updates.spell_slots };
          if (updates.inventory !== undefined) c.inventory = updates.inventory;
          if (updates.equipment !== undefined) c.equipment = updates.equipment;
          if (updates.used_weapon_actions !== undefined) c.used_weapon_actions = updates.used_weapon_actions;
          if (updates.item_ability_uses !== undefined || updates.itemAbilityUses !== undefined) {
            c.item_ability_uses = updates.item_ability_uses || updates.itemAbilityUses || {};
          }
          if (updates.ac !== undefined) c.ac = updates.ac;
          if (updates.stats !== undefined) c.stats = updates.stats;
          if (updates.assignedAttacks !== undefined) c.assignedAttacks = updates.assignedAttacks;
          if (updates.effectiveStats !== undefined) c.effectiveStats = updates.effectiveStats;
          if (updates.level !== undefined) c.level = updates.level;
          if (updates.proficiency_bonus !== undefined) c.proficiency_bonus = updates.proficiency_bonus;
          if (updates.speed !== undefined) c.speed = updates.speed;
          if (updates.max_actions !== undefined) c.max_actions = updates.max_actions;
          if (updates.max_bonus_actions !== undefined) c.max_bonus_actions = updates.max_bonus_actions;
          if (updates.max_reactions !== undefined) c.max_reactions = updates.max_reactions;
          if (updates.extra_attacks !== undefined) c.extra_attacks = updates.extra_attacks;
          if (updates.common_action_overrides !== undefined) c.common_action_overrides = updates.common_action_overrides;
          if (updates.activeEffects !== undefined) c.activeEffects = updates.activeEffects;
          if (updates.concentration !== undefined) c.concentration = updates.concentration;
          if (updates.hp_current !== undefined || updates.current_hp !== undefined) {
            c.hpCurrent = updates.current_hp ?? updates.hp_current;
          }
          if (updates.max_hp !== undefined || updates.hp_max !== undefined) {
            c.hpMax = updates.max_hp ?? updates.hp_max;
          }
          if (c.hpCurrent !== null && c.hpCurrent !== undefined && Number(c.hpCurrent) > 0) {
            c.deathSaves = { status: 'alive', successes: 0, failures: 0 };
            c.death_saves = c.deathSaves;
            c.isDead = false;
          } else if (updates.death_saves !== undefined || updates.deathSaves !== undefined) {
            c.deathSaves = updates.deathSaves || updates.death_saves;
            c.death_saves = c.deathSaves;
            c.isDead = c.deathSaves?.status === 'dead';
          }
          if (updates.short_rests_remaining !== undefined) c.short_rests_remaining = updates.short_rests_remaining;
          if (updates.max_short_rests !== undefined) c.max_short_rests = updates.max_short_rests;
          if (updates.uses_death_saves !== undefined) c.uses_death_saves = updates.uses_death_saves;
          if (updates.reaction_preferences !== undefined) c.reaction_preferences = updates.reaction_preferences;
          changed = true;
        }
      });
      if (changed) {
        renderCombatBar();
      }
    });

    socket.on('updateMarkerData', (markerData) => {
      if (!markerData?.id || !combatState.active || !Array.isArray(combatState.combatants)) return;
      let changed = false;
      combatState.combatants.forEach(c => {
        if (c.isMarker && c.id === markerData.id) {
          if (markerData.inventory !== undefined) c.inventory = markerData.inventory;
          if (markerData.equipment !== undefined) c.equipment = markerData.equipment;
          if (markerData.used_weapon_actions !== undefined) c.used_weapon_actions = markerData.used_weapon_actions;
          if (markerData.item_ability_uses !== undefined) c.item_ability_uses = markerData.item_ability_uses;
          if (markerData.ac !== undefined) c.ac = markerData.ac;
          if (markerData.stats !== undefined) c.stats = markerData.stats;
          if (markerData.assignedAttacks !== undefined) c.assignedAttacks = markerData.assignedAttacks;
          if (markerData.effectiveStats !== undefined) c.effectiveStats = markerData.effectiveStats;
          if (markerData.level !== undefined) c.level = markerData.level;
          if (markerData.proficiency_bonus !== undefined) c.proficiency_bonus = markerData.proficiency_bonus;
          if (markerData.speed !== undefined) c.speed = markerData.speed;
          if (markerData.max_actions !== undefined) c.max_actions = markerData.max_actions;
          if (markerData.max_bonus_actions !== undefined) c.max_bonus_actions = markerData.max_bonus_actions;
          if (markerData.max_reactions !== undefined) c.max_reactions = markerData.max_reactions;
          if (markerData.extra_attacks !== undefined) c.extra_attacks = markerData.extra_attacks;
          if (markerData.common_action_overrides !== undefined) c.common_action_overrides = markerData.common_action_overrides;
          if (markerData.activeEffects !== undefined) c.activeEffects = markerData.activeEffects;
          if (markerData.concentration !== undefined) c.concentration = markerData.concentration;
          if (markerData.uses_death_saves !== undefined) c.uses_death_saves = markerData.uses_death_saves;
          if (markerData.hp !== undefined) c.hpCurrent = markerData.hp;
          if (markerData.maxHp !== undefined) c.hpMax = markerData.maxHp;
          if (c.hpCurrent !== null && c.hpCurrent !== undefined && Number(c.hpCurrent) > 0) {
            c.deathSaves = { status: 'alive', successes: 0, failures: 0 };
            c.death_saves = c.deathSaves;
            c.isDead = false;
          } else if (markerData.death_saves !== undefined || markerData.deathSaves !== undefined) {
            c.deathSaves = markerData.deathSaves || markerData.death_saves;
            c.death_saves = c.deathSaves;
            c.isDead = c.deathSaves?.status === 'dead';
          }
          if (markerData.reaction_preferences !== undefined) c.reaction_preferences = markerData.reaction_preferences;
          changed = true;
        }
      });
      if (changed) {
        renderCombatBar();
      }
    });

    socket.on('concentrationUpdated', (data) => {
      if (!data || !combatState.active || !Array.isArray(combatState.combatants)) return;
      let touched = false;
      combatState.combatants.forEach(c => {
        const cId = c.isMarker ? c.id : (c.characterId || c.id);
        if (String(cId) === String(data.targetId) || String(c.id) === String(data.socketId || '')) {
          c.concentration = data.concentration || null;
          touched = true;
        }
      });
      if (touched) renderCombatBar();
    });

    socket.on('bg3ItemsUpdated', (items) => {
      if (Array.isArray(items) && window.__bg3UiHelpers?.setBg3ItemsCatalog) {
        window.__bg3UiHelpers.setBg3ItemsCatalog(items);
      }
      if (combatState.active && Array.isArray(combatState.combatants)) {
        const activeC = combatState.combatants[combatState.currentTurnIndex];
        if (activeC) renderBottomHotbar(activeC);
      }
    });

    socket.on('combatStarted', (data) => {
      window.__webdnd_combatActive = true;
      if (typeof window.__webdnd_refreshDarknessBars === 'function') {
        window.__webdnd_refreshDarknessBars();
      }
      if (typeof addLogHtml === 'function') {
        addLogHtml('<span style="color:var(--gold, #fbbf24); font-weight:700;">' + t('combat_started_log', {}, '⚔️ Combat Mode Started! Initiative rolls completed.') + '</span>');
      }
    });

    socket.on('combatEnded', () => {
      window.__webdnd_combatActive = false;
      hideReactionPromptCard();
      closeReactionPrefsPopover();
      if (window.__webdnd_targeting?.isActive?.()) {
        window.__webdnd_targeting.cancel(true);
      }
      if (typeof window.__webdnd_refreshDarknessBars === 'function') {
        window.__webdnd_refreshDarknessBars();
      }
      if (typeof window.__webdnd_updateTurnInfo === 'function') {
        window.__webdnd_updateTurnInfo(null);
      }
      updateMapActiveTokenHighlight(null);
      if (bottomHotbar) {
        bottomHotbar.classList.add('hidden');
        bottomHotbar.style.display = 'none';
      }
      if (dmAoeBtn) {
        dmAoeBtn.classList.add('hidden');
      }
      if (typeof window.__webdnd_clearTargets === 'function') {
        window.__webdnd_clearTargets();
      }
      if (typeof addLogHtml === 'function') {
        addLogHtml('<span style="color:var(--text-muted, #94a3b8);">' + t('combat_ended_log', {}, '🏳️ Combat Mode Ended.') + '</span>');
      }
    });

    socket.on('reactionPrompt', (promptData) => {
      if (!promptData || !combatState.active) return;
      combatState.pendingReaction = promptData;
      renderReactionPromptCard(promptData);
    });

    socket.on('reactionResolved', (resData) => {
      const resolvedKey = getReactionKeyFromObj(resData);
      const activeKey = getReactionKeyFromObj(activeReactionPromptState);
      if (!activeKey || !resolvedKey || activeKey === resolvedKey) {
        combatState.pendingReaction = null;
        hideReactionPromptCard();
      }
      if (resData?.toastMessage) {
        showCombatWarningToast(resData.toastMessage, Boolean(resData.isError));
      }
    });
  }

  // === BUTON ETKİLEŞİMLERİ ===

  // 1. Sol Alt Floating Buton
  if (floatingBtn) {
    floatingBtn.addEventListener('click', () => {
      if (typeof socket !== 'undefined') {
        socket.emit('toggleCombat');
      }
    });
  }

  // 2. DM Tools Butonu
  if (dmCombatBtn) {
    dmCombatBtn.addEventListener('click', () => {
      if (typeof socket !== 'undefined') {
        socket.emit('toggleCombat');
      }
    });
  }

  // 3. Sonraki Tur (Next Turn)
  if (btnNext) {
    btnNext.addEventListener('click', () => {
      if (typeof socket !== 'undefined') {
        socket.emit('nextCombatTurn');
      }
    });
  }

  // 4. Önceki Tur (Prev Turn)
  if (btnPrev) {
    btnPrev.addEventListener('click', () => {
      if (typeof socket !== 'undefined') {
        socket.emit('prevCombatTurn');
      }
    });
  }

  // 5. Zarları Yeniden At (Reroll)
  if (btnReroll) {
    btnReroll.addEventListener('click', (e) => {
      e.stopPropagation();
      window.__webdnd_sfx?.play?.('dice_roll');
      if (typeof socket !== 'undefined') {
        socket.emit('rerollCombatInitiative');
      }
    });
  }

  // 6. Savaştan Çık / Kapat (Close)
  if (btnClose) {
    btnClose.addEventListener('click', (e) => {
      e.stopPropagation();
      if (typeof socket !== 'undefined') {
        socket.emit('endCombat');
      }
    });
  }

  // 7. Status Efektleri Butonu
  const btnStatus = document.getElementById('bg3-btn-status');
  if (btnStatus) {
    btnStatus.addEventListener('click', (e) => {
      e.stopPropagation();
      if (typeof window.__webdnd_openStatusToolbox === 'function') {
        window.__webdnd_openStatusToolbox();
      }
    });
  }

  // 8. Sert Kurallar / Serbest Mod Üst Bar Butonu (DM)
  const btnStrictTop = document.getElementById('bg3-btn-strict-rules');
  if (btnStrictTop) {
    btnStrictTop.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!getIsDm() || typeof socket === 'undefined') return;
      const nextStrict = !(combatState.strictRules !== false);
      socket.emit('toggleCombatStrictRules', nextStrict);
    });
  }

  // 9. Tepki Modu & Bekleyen Tepki Kontrolleri (6. Aşama)
  const btnReactionModeTop = document.getElementById('bg3-btn-reaction-mode');
  if (btnReactionModeTop) {
    btnReactionModeTop.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!getIsDm() || typeof socket === 'undefined') return;
      const cur = combatState.reactionMode || 'interactive';
      const nextMode = cur === 'interactive' ? 'auto_only' : (cur === 'auto_only' ? 'off' : 'interactive');
      socket.emit('toggleCombatReactionMode', nextMode);
    });
  }

  const btnDmSkipReaction = document.getElementById('bg3-btn-dm-skip-reaction');
  if (btnDmSkipReaction) {
    btnDmSkipReaction.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!getIsDm() || typeof socket === 'undefined') return;
      const pr = activeReactionPromptState || combatState.pendingReaction || null;
      socket.emit('dmForceSkipReaction', { reactionId: getReactionKeyFromObj(pr) });
      hideReactionPromptCard();
    });
  }

  const btnRxUse = document.getElementById('bg3-rx-btn-use');
  if (btnRxUse) {
    btnRxUse.addEventListener('click', (e) => {
      e.stopPropagation();
      const pr = activeReactionPromptState || combatState.pendingReaction || null;
      const rxId = getReactionKeyFromObj(pr);
      if (!rxId || typeof socket === 'undefined') return;
      socket.emit('resolveReactionDecision', {
        reactionId: rxId,
        decision: 'use',
        slotLevel: selectedReactionSlotLevel || null
      });
      hideReactionPromptCard();
    });
  }

  const btnRxPass = document.getElementById('bg3-rx-btn-pass');
  if (btnRxPass) {
    btnRxPass.addEventListener('click', (e) => {
      e.stopPropagation();
      const pr = activeReactionPromptState || combatState.pendingReaction || null;
      const rxId = getReactionKeyFromObj(pr);
      if (!rxId || typeof socket === 'undefined') return;
      socket.emit('resolveReactionDecision', {
        reactionId: rxId,
        decision: 'pass',
        slotLevel: null
      });
      hideReactionPromptCard();
    });
  }

  // === KLAVYE KISAYOLLARI ===
  window.addEventListener('keydown', (e) => {
    // Sadece DM savaş/tur kısayollarını tetikleyebilir ve tuş basılı tutulurken tekrar etmemelidir
    if (typeof role === 'undefined' || role !== 'dm' || e.repeat) return;
    if (e.ctrlKey || e.altKey || e.metaKey) return;

    // Input, textarea veya contenteditable içindeyken kısayolları devre dışı bırak
    const activeTag = document.activeElement?.tagName?.toLowerCase();
    if (activeTag === 'input' || activeTag === 'textarea' || activeTag === 'select' || document.activeElement?.isContentEditable) {
      return;
    }

    // 'Shift+C' -> Combat Modu Aç / Kapat (Tek 'C' çizim dairesi aracı ile çakışmasın)
    if (e.shiftKey && (e.key === 'c' || e.key === 'C')) {
      e.preventDefault();
      if (typeof socket !== 'undefined') {
        socket.emit('toggleCombat');
      }
      return;
    }

    // 'N' -> Savaş aktifse Sonraki Tur ('Space' harita Pan aracı ile çakışmasın)
    if (combatState.active && !e.shiftKey && (e.key === 'n' || e.key === 'N')) {
      e.preventDefault();
      if (typeof socket !== 'undefined') {
        socket.emit('nextCombatTurn');
      }
    }
  });

  function renderGlobalRestBar() {
    const gShortBtn = document.getElementById('bg3-global-short-rest-btn');
    const gLongBtn = document.getElementById('bg3-global-long-rest-btn');
    const gPips = document.getElementById('bg3-global-rest-pips');
    const isDmUser = getIsDm();
    const myPl = (typeof allPlayers !== 'undefined' && typeof socket !== 'undefined') ? allPlayers[socket.id] : null;
    const refEntity = currentHotbarCombatant || myPl?.character || myPl || null;
    const rem = Math.max(0, Number(refEntity?.short_rests_remaining ?? 2));
    const maxSr = Math.max(1, Number(refEntity?.max_short_rests ?? 2));
    if (gPips) {
      gPips.innerHTML = Array.from({ length: maxSr }, (_, i) => `<span class="bg3-rest-pip ${i < rem ? 'is-available' : ''}"></span>`).join('');
      gPips.title = `Kalan Kısa Dinlenme Hakları: ${rem}/${maxSr}`;
    }
    if (gShortBtn) {
      const disShort = !isDmUser && (Boolean(combatState.active) || rem <= 0);
      gShortBtn.disabled = disShort;
      gShortBtn.title = !isDmUser && combatState.active
        ? 'Savaş sırasında dinlenme yapılamaz'
        : (!isDmUser && rem <= 0 ? 'Kısa dinlenme hakkı tükendi' : `Kısa Dinlenme (${rem}/${maxSr})`);
    }
    if (gLongBtn) {
      const disLong = !isDmUser && Boolean(combatState.active);
      gLongBtn.disabled = disLong;
      gLongBtn.title = disLong ? 'Savaş sırasında uzun dinlenme yapılamaz' : 'Uzun Dinlenme';
    }
  }

  // İlk yüklemede durum sorgula & global dinlenme barını bağla
  bindHotbarCategoryAndRestControls();
  renderGlobalRestBar();
  if (typeof socket !== 'undefined') {
    socket.emit('getCombatState');
  }

  // Dil değiştiğinde arayüzü güncelle
  window.addEventListener('dnd:languageChange', () => {
    if (combatState.active) {
      renderCombatBar();
      if (combatState.combatants && combatState.combatants[combatState.currentTurnIndex]) {
        renderBottomHotbar(combatState.combatants[combatState.currentTurnIndex]);
      }
    }
  });

  console.log('BG3 Combat Tracker modülü yüklendi.');
})();
