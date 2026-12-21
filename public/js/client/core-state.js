// ============================================================
// WebDND Client — v3 (Refactored)
// ============================================================

// === Giriş Kontrolü ===
const role = sessionStorage.getItem('dnd_role');
if (!role) {
  window.location.href = '/';
}
if (document.body) {
  document.body.classList.toggle('role-dm', role === 'dm');
  document.body.classList.toggle('role-player', role !== 'dm');
} else {
  document.addEventListener('DOMContentLoaded', () => {
    document.body.classList.toggle('role-dm', role === 'dm');
    document.body.classList.toggle('role-player', role !== 'dm');
  });
}

const profileData = JSON.parse(sessionStorage.getItem('dnd_profile') || 'null');
const characterData = JSON.parse(sessionStorage.getItem('dnd_character') || 'null');

const socket = io();

let sessionId = sessionStorage.getItem('dnd_session_id');
if (!sessionId) {
  sessionId = 'sess_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  sessionStorage.setItem('dnd_session_id', sessionId);
}

// === State ===
let myId = null;
const tokens = {};
const allPlayers = {};
let editingMarkerId = null;
let editingPlayerId = null;
const gameMapContainer = document.getElementById('game-map');
const gameMap = document.getElementById('map-content');

// === Oyun Modu & Savaş State ===
let currentGameMode = 'gunes';
window.__webdnd_gameMode = currentGameMode;
window.__webdnd_combatActive = false;
window.__webdnd_currentActiveCombatant = null;

// Marker verilerini attack-panel.js için global olarak expose et
window.__webdnd_markers = {};

let isDragging = false;
let draggedToken = null;
let offsetX = 0;
let offsetY = 0;


// Paylasilan Moduller Arasi Preset/Yerlesim State'i
let currentTokenPresets = [];
let pendingPlacementPreset = null;
let currentStatusPresets = [];

// ============================================================
// YARDIMCI FONKSİYONLAR (DRY)
// ============================================================
const t = (key, params, fallback) => (window.I18n ? window.I18n.t(key, params, fallback) : (fallback || key));

/**
 * XSS koruması — kullanıcı girdilerini güvenli hale getirir.
 */
function escapeHtml(str) {
  if (str == null) return '';
  const div = document.createElement('div');
  div.textContent = String(str);
  return div.innerHTML;
}

/**
 * Oturum içi Tıklanabilir Detaylı Combat Log (RAM, maks 120 kayıt)
 */
const MAX_CLIENT_LOGS = 120;
const combatLogEntries = [];
const combatLogExpandedIds = new Set();
let activeCombatLogFilter = 'all';

function matchesCombatLogFilter(entry, filter) {
  if (!entry || !filter || filter === 'all') return true;
  const cat = String(entry.category || 'plain').toLowerCase();
  if (filter === 'dice') return cat === 'dice';
  if (filter === 'attack') return cat === 'attack' || cat === 'spell';
  if (filter === 'damage_heal') return cat === 'damage' || cat === 'heal';
  if (filter === 'status_conc') return cat === 'status' || cat === 'condition' || cat === 'concentration' || cat === 'rest';
  if (filter === 'reaction_death') return cat === 'reaction' || cat === 'death_save';
  return cat === filter;
}

function getCombatLogBadgeClass(badge, badgeCode) {
  const code = String(badgeCode || '').toLowerCase();
  if (code === 'crit' || code === 'death') return 'is-crit';
  if (code === 'crit_fail') return 'is-crit-fail';
  if (code === 'secret') return 'is-secret';
  if (code === 'dice') return 'is-dice';
  if (code === 'miss') return 'is-miss';
  if (code === 'immune') return 'is-immune';
  if (code === 'concentration') return 'is-conc';
  if (code === 'reaction') return 'is-reaction';
  if (code === 'heal') return 'is-heal';
  if (code === 'rest') return 'is-rest';

  const b = String(badge || '').toUpperCase();
  if (b === 'NAT 1') return 'is-crit-fail';
  if (b === 'SECRET') return 'is-secret';
  if (b === 'NAT 20' || b === 'CRIT' || b === 'DEATH' || b === 'KRİTİK' || b === 'KRITIK' || b === 'ÖLÜM' || b === 'OLUM') return 'is-crit';
  if (b === 'MISS' || b === 'ISKA') return 'is-miss';
  if (b === 'IMMUNE' || b === 'BLOCKED' || b === 'BAĞIŞIK' || b === 'BAGISIK') return 'is-immune';
  if (b === 'CONC' || b === 'ODAK') return 'is-conc';
  if (b === 'REACTION' || b === 'TEPKİ' || b === 'TEPKI') return 'is-reaction';
  if (b === 'HEAL' || b === 'ŞİFA' || b === 'SIFA') return 'is-heal';
  if (b === 'REST' || b === 'DİNLENME' || b === 'DINLENME') return 'is-rest';
  return 'is-default';
}

function getDamageTypeLabelForLog(type) {
  if (window.WebDndCombatPreview) {
    if (typeof window.WebDndCombatPreview.getDamageTypeLabel === 'function') {
      return window.WebDndCombatPreview.getDamageTypeLabel(type);
    }
    if (typeof window.WebDndCombatPreview.getDamageTypeTurkish === 'function') {
      return window.WebDndCombatPreview.getDamageTypeTurkish(type);
    }
  }
  return String(type || 'Damage');
}

function formatLogTime(ts) {
  const d = ts ? new Date(ts) : new Date();
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function buildCombatLogDetailsHtml(entry) {
  const details = entry?.details;
  if (!details || typeof details !== 'object') return '';
  const rows = [];

  if (details.actionName) {
    rows.push(`<div class="clog-detail-row"><span class="clog-detail-key">Action</span><span class="clog-detail-val">${escapeHtml(details.actionName)}</span></div>`);
  }

  const advState = String(details.advantageState || '');
  const advReasons = Array.isArray(details.advantageReasons) ? details.advantageReasons : [];
  if (details.rollBreakdown || (advState && advState !== 'normal') || advReasons.length > 0) {
    let advHtml = '';
    if (advState === 'advantage') advHtml = '<span class="clog-adv-pill is-adv">Avantaj</span>';
    else if (advState === 'disadvantage') advHtml = '<span class="clog-adv-pill is-dis">Dezavantaj</span>';
    const reasonsText = advReasons.length > 0 ? ` <span class="clog-reasons">(${escapeHtml(advReasons.join(', '))})</span>` : '';
    rows.push(`<div class="clog-detail-row"><span class="clog-detail-key">Roll</span><span class="clog-detail-val">${escapeHtml(details.rollBreakdown || 'Otomatik')} ${advHtml}${reasonsText}</span></div>`);
  }

  const dmgParts = Array.isArray(details.damageParts) ? details.damageParts : [];
  if (dmgParts.length > 0) {
    const trs = dmgParts.map(p => {
      const multTag = p.modifierTag
        ? `<span class="clog-mult-pill">${escapeHtml(p.modifierTag)}</span>`
        : (Number(p.multiplier) === 0 ? '<span class="clog-mult-pill">Immune</span>' : (Number(p.multiplier) === 0.5 ? '<span class="clog-mult-pill">½</span>' : (Number(p.multiplier) === 2 ? '<span class="clog-mult-pill">2x</span>' : '')));
      return `<tr>
        <td>${escapeHtml(p.label || 'Damage')}</td>
        <td>${escapeHtml(p.formula || String(p.raw ?? 0))}</td>
        <td>${escapeHtml(getDamageTypeLabelForLog(p.type))}</td>
        <td class="clog-dmg-final">${Number(p.final) || 0} ${multTag}</td>
      </tr>`;
    }).join('');
    rows.push(`
      <table class="clog-dmg-table">
        <thead><tr><th>Kaynak</th><th>Roll</th><th>Type</th><th>Net</th></tr></thead>
        <tbody>${trs}</tbody>
      </table>
    `);
  }

  if (Number(details.tempHpAbsorbed) > 0) {
    rows.push(`<div class="clog-detail-row"><span class="clog-detail-key">Temp HP</span><span class="clog-detail-val">${Number(details.tempHpAbsorbed)} absorbed</span></div>`);
  }
  if (details.hpChange) {
    rows.push(`<div class="clog-detail-row"><span class="clog-detail-key">HP</span><span class="clog-detail-val">${escapeHtml(details.hpChange)}</span></div>`);
  }

  const sideEffects = Array.isArray(details.sideEffects) ? details.sideEffects.filter(Boolean) : [];
  if (sideEffects.length > 0) {
    rows.push(`<ul class="clog-side-effects">${sideEffects.map(s => `<li>• ${escapeHtml(s)}</li>`).join('')}</ul>`);
  }

  const timeStr = formatLogTime(entry.timestamp);
  if (timeStr) {
    rows.push(`<div class="clog-timestamp">⏱ ${escapeHtml(timeStr)}</div>`);
  }

  return rows.join('');
}

function createCombatLogElement(entry) {
  const li = document.createElement('li');
  const hasDetails = Boolean(entry.details && typeof entry.details === 'object' && (
    entry.details.actionName ||
    entry.details.rollBreakdown ||
    (Array.isArray(entry.details.damageParts) && entry.details.damageParts.length > 0) ||
    entry.details.hpChange ||
    (Array.isArray(entry.details.sideEffects) && entry.details.sideEffects.length > 0)
  ));
  li.className = `clog-entry cat-${escapeHtml(entry.category || 'plain')}${hasDetails ? ' is-expandable' : ''}`;
  li.dataset.logId = String(entry.id || '');

  if (entry.plainHtml) {
    li.classList.add('is-plain');
    li.innerHTML = entry.plainHtml;
    return li;
  }

  const isExpanded = hasDetails && combatLogExpandedIds.has(entry.id);
  const roundHtml = Number(entry.round) > 0 ? `<span class="clog-round">T${Number(entry.round)}</span>` : '';
  const badgeHtml = entry.badge
    ? `<span class="clog-badge ${getCombatLogBadgeClass(entry.badge, entry.badgeCode)}">${escapeHtml(entry.badge)}</span>`
    : '';
  const caretHtml = hasDetails ? `<span class="clog-caret">${isExpanded ? '▾' : '▸'}</span>` : '';
  const colorStyle = entry.color ? ` style="color:${escapeHtml(entry.color)}"` : '';

  li.innerHTML = `
    <div class="clog-row-header"${hasDetails ? ' role="button" tabindex="0"' : ''}>
      ${roundHtml}
      <span class="clog-summary"${colorStyle}>${escapeHtml(entry.summary || '')}</span>
      ${badgeHtml}
      ${caretHtml}
    </div>
    ${hasDetails ? `<div class="clog-details-drawer${isExpanded ? '' : ' hidden'}">${buildCombatLogDetailsHtml(entry)}</div>` : ''}
  `;

  if (hasDetails) {
    const header = li.querySelector('.clog-row-header');
    const drawer = li.querySelector('.clog-details-drawer');
    const caret = li.querySelector('.clog-caret');
    const toggle = () => {
      if (!drawer) return;
      const open = drawer.classList.toggle('hidden');
      if (!open) {
        combatLogExpandedIds.add(entry.id);
        if (caret) caret.textContent = '▾';
      } else {
        combatLogExpandedIds.delete(entry.id);
        if (caret) caret.textContent = '▸';
      }
    };
    if (header) {
      header.addEventListener('click', toggle);
      header.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          toggle();
        }
      });
    }
  }
  return li;
}

function renderCombatLogs() {
  const logs = document.getElementById('logs');
  if (!logs) return;
  const nearBottom = (logs.scrollHeight - logs.scrollTop - logs.clientHeight) < 36;
  const visible = combatLogEntries.filter(e => matchesCombatLogFilter(e, activeCombatLogFilter));
  logs.innerHTML = '';
  if (visible.length === 0) {
    const emptyLi = document.createElement('li');
    emptyLi.className = 'clog-empty';
    emptyLi.textContent = combatLogEntries.length === 0 ? t('logs_waiting', null, 'Waiting for logs...') : 'No entries match this filter.';
    logs.appendChild(emptyLi);
    return;
  }
  const frag = document.createDocumentFragment();
  for (const entry of visible) {
    frag.appendChild(createCombatLogElement(entry));
  }
  logs.appendChild(frag);
  if (nearBottom || visible.length <= 8) {
    logs.scrollTop = logs.scrollHeight;
  }
}

function pushCombatLogEntry(entry) {
  if (!entry) return null;
  const normalized = {
    id: entry.id || `cl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: entry.timestamp || new Date().toISOString(),
    round: Number(entry.round) || 0,
    category: entry.category || 'plain',
    summary: String(entry.summary || ''),
    badge: entry.badge || null,
    badgeCode: entry.badgeCode || null,
    color: entry.color || null,
    plainHtml: entry.plainHtml || null,
    details: entry.details && typeof entry.details === 'object' ? entry.details : null
  };
  if (combatLogEntries.some(e => e.id === normalized.id)) return normalized;
  combatLogEntries.push(normalized);

  const evictedIds = [];
  while (combatLogEntries.length > MAX_CLIENT_LOGS) {
    const removed = combatLogEntries.shift();
    if (removed) {
      combatLogExpandedIds.delete(removed.id);
      evictedIds.push(String(removed.id));
    }
  }

  // True incremental DOM append (avoids rebuilding the entire #logs list)
  const logs = document.getElementById('logs');
  if (!logs) return normalized;

  if (evictedIds.length > 0) {
    for (const evId of evictedIds) {
      const stale = logs.querySelector(`[data-log-id="${evId.replace(/"/g, '\\"')}"]`);
      if (stale) stale.remove();
    }
  }

  if (matchesCombatLogFilter(normalized, activeCombatLogFilter)) {
    const nearBottom = (logs.scrollHeight - logs.scrollTop - logs.clientHeight) < 42;
    const emptyPlaceholder = logs.querySelector('.clog-empty');
    if (emptyPlaceholder) emptyPlaceholder.remove();
    // Also drop initial static "Waiting for room..." placeholder if present
    if (logs.children.length === 1 && !logs.firstElementChild.dataset?.logId) {
      logs.firstElementChild.remove();
    }
    logs.appendChild(createCombatLogElement(normalized));
    if (nearBottom || logs.children.length <= 8) {
      logs.scrollTop = logs.scrollHeight;
    }
  }
  return normalized;
}

window.__webdnd_combatLog = {
  add: pushCombatLogEntry,
  setHistory(list) {
    if (!Array.isArray(list)) return;
    combatLogEntries.length = 0;
    combatLogExpandedIds.clear();
    const slice = list.slice(-MAX_CLIENT_LOGS);
    for (const item of slice) {
      combatLogEntries.push({
        id: item.id || `cl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        timestamp: item.timestamp || new Date().toISOString(),
        round: Number(item.round) || 0,
        category: item.category || 'plain',
        summary: String(item.summary || ''),
        badge: item.badge || null,
        badgeCode: item.badgeCode || null,
        color: item.color || null,
        plainHtml: item.plainHtml || null,
        details: item.details && typeof item.details === 'object' ? item.details : null
      });
    }
    renderCombatLogs();
  },
  clear() {
    combatLogEntries.length = 0;
    combatLogExpandedIds.clear();
    renderCombatLogs();
  },
  setFilter(filter) {
    activeCombatLogFilter = filter || 'all';
    document.querySelectorAll('#combat-log-filters .clog-filter-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.filter === activeCombatLogFilter);
    });
    renderCombatLogs();
  },
  getEntries() {
    return combatLogEntries.slice();
  }
};

document.addEventListener('DOMContentLoaded', () => {
  const filterBar = document.getElementById('combat-log-filters');
  if (filterBar) {
    filterBar.addEventListener('click', (ev) => {
      const filterBtn = ev.target.closest('.clog-filter-btn');
      if (filterBtn) {
        window.__webdnd_combatLog.setFilter(filterBtn.dataset.filter || 'all');
        return;
      }
      if (ev.target.closest('#btn-clear-combat-logs')) {
        window.__webdnd_combatLog.clear();
      }
    });
  }
});

/**
 * Log paneline yeni bir mesaj ekler, maksimum 120 satır tutar.
 */
function addLog(message, color) {
  pushCombatLogEntry({
    category: 'plain',
    summary: String(message || ''),
    color: color || null
  });
}

/**
 * Log paneline HTML içerikli mesaj ekler (zar sonuçları için).
 */
function addLogHtml(html) {
  pushCombatLogEntry({
    category: 'plain',
    summary: '',
    plainHtml: String(html || '')
  });
}

/**
 * HP oranına göre badge rengi döndürür.
 */
function getHpColor(current, max) {
  const ratio = max > 0 ? current / max : 0;
  if (ratio <= 0.25) return '#c0392b';
  if (ratio <= 0.5) return '#d35400';
  return '#27ae60';
}

/**
 * Token üzerindeki HP barını / badge'ini oluşturur veya günceller.
 */
function updateHpBadge(tokenEl, hpCurrent, hpMax) {
  if (hpCurrent == null || hpMax == null || isNaN(hpCurrent)) return;

  let hpBadge = tokenEl.querySelector('.token-hp-badge');
  if (!hpBadge) {
    hpBadge = document.createElement('div');
    hpBadge.className = 'token-hp-badge';
    hpBadge.innerHTML = `
      <div class="token-hp-bar-track">
        <div class="token-hp-bar-fill"></div>
      </div>
      <span class="token-hp-text"></span>
    `;
    tokenEl.appendChild(hpBadge);
  }

  let fillEl = hpBadge.querySelector('.token-hp-bar-fill');
  let textEl = hpBadge.querySelector('.token-hp-text');
  if (!fillEl || !textEl) {
    hpBadge.innerHTML = `
      <div class="token-hp-bar-track">
        <div class="token-hp-bar-fill"></div>
      </div>
      <span class="token-hp-text"></span>
    `;
    fillEl = hpBadge.querySelector('.token-hp-bar-fill');
    textEl = hpBadge.querySelector('.token-hp-text');
  }

  const pct = hpMax > 0 ? Math.min(100, Math.max(0, (hpCurrent / hpMax) * 100)) : 0;
  const color = getHpColor(hpCurrent, hpMax);

  if (fillEl) {
    fillEl.style.width = pct + '%';
    fillEl.style.background = color;
  }
  if (textEl) {
    textEl.textContent = `${hpCurrent} / ${hpMax}`;
  }
}

/**
 * Token üzerindeki Karanlık (Darkness) barını oluşturur veya günceller.
 * Kenan oyun modunda (hem normalde hem de savaş modunda) görünür.
 */
function updateTokenDarknessBar(tokenEl, playerData) {
  if (!tokenEl || !playerData) return;
  let darknessBar = tokenEl.querySelector('.token-darkness-bar');

  if (currentGameMode !== 'kenan') {
    if (darknessBar) darknessBar.remove();
    return;
  }

  // Eğer bir NPC / Marker ise ve karanlığa sahip değilse bar olmasın
  if (playerData.isMarker && !playerData.hasDarkness) {
    if (darknessBar) darknessBar.remove();
    return;
  }

  // Eğer bir oyuncu ise ve henüz karakter verisi atanmamışsa bar olmasın
  if (!playerData.isMarker && !playerData.character) {
    if (darknessBar) darknessBar.remove();
    return;
  }

  let curDarkness = 0;
  let maxDarkness = 100;
  if (playerData.isMarker) {
    curDarkness = playerData.darkness != null ? playerData.darkness : 0;
    maxDarkness = playerData.maxDarkness != null ? playerData.maxDarkness : 100;
  } else if (playerData.character) {
    curDarkness = playerData.character.darkness != null ? playerData.character.darkness : 0;
    maxDarkness = playerData.character.max_darkness != null ? playerData.character.max_darkness : 100;
  }

  if (!darknessBar) {
    darknessBar = document.createElement('div');
    darknessBar.className = 'token-darkness-bar';
    darknessBar.innerHTML = `
      <div class="token-darkness-bar-fill"></div>
      <span class="token-darkness-bar-text"></span>
    `;
    tokenEl.appendChild(darknessBar);
  }

  const fillEl = darknessBar.querySelector('.token-darkness-bar-fill');
  const textEl = darknessBar.querySelector('.token-darkness-bar-text');
  const pct = maxDarkness > 0 ? Math.min(100, Math.max(0, (curDarkness / maxDarkness) * 100)) : 0;
  if (fillEl) fillEl.style.width = pct + '%';
  if (textEl) textEl.textContent = `🌑 ${curDarkness}/${maxDarkness}`;
}

/**
 * Haritadaki tüm tokenların karanlık barlarını yeniden kontrol edip çizer.
 */
function refreshAllDarknessBars() {
  Object.keys(tokens).forEach(id => {
    const el = tokens[id];
    const pData = allPlayers[id] || (window.__webdnd_markers && window.__webdnd_markers[id]);
    if (el && pData) {
      updateTokenDarknessBar(el, pData);
    }
  });
}
window.__webdnd_refreshDarknessBars = refreshAllDarknessBars;

/**
 * Oyun modunu uygular ('gunes' veya 'kenan')
 */
function applyGameMode(mode) {
  currentGameMode = mode || 'gunes';
  window.__webdnd_gameMode = currentGameMode;
  document.body.dataset.gameMode = currentGameMode;

  const btnGunes = document.getElementById('btn-mode-gunes');
  const btnKenan = document.getElementById('btn-mode-kenan');
  if (btnGunes) btnGunes.classList.toggle('active', currentGameMode === 'gunes');
  if (btnKenan) btnKenan.classList.toggle('active', currentGameMode === 'kenan');

  refreshAllDarknessBars();
  renderKenanTurnInfo(window.__webdnd_currentActiveCombatant);
}

/**
 * Kontrol Paneli Aktif Tur Kartını çizer (Kenan Modu)
 */
function renderKenanTurnInfo(combatant) {
  const container = document.getElementById('kenan-turn-info-card');
  if (!container) return;

  if (currentGameMode !== 'kenan' || !combatant || !window.__webdnd_combatActive) {
    container.innerHTML = `
      <div class="kenan-turn-idle-state">
        <span class="idle-icon">⚔️</span>
        <span class="idle-text">The active combatant's details appear here when Combat Mode begins.</span>
      </div>
    `;
    return;
  }

  const isEnemy = Boolean(combatant.isMarker);
  const name = combatant.name || (isEnemy ? 'NPC' : 'Player');
  const roleBadge = isEnemy ? '👹 Enemy / NPC' : '🛡️ Player';
  const hpCur = combatant.hpCurrent != null ? combatant.hpCurrent : (combatant.hp != null ? combatant.hp : 0);
  const hpMax = combatant.hpMax != null ? combatant.hpMax : (combatant.maxHp != null ? combatant.maxHp : 100);
  const hpPct = hpMax > 0 ? Math.min(100, Math.max(0, (hpCur / hpMax) * 100)) : 0;

  const hasDarkness = isEnemy ? Boolean(combatant.hasDarkness) : true;
  const darkCur = combatant.darkness != null ? combatant.darkness : 0;
  const darkMax = combatant.maxDarkness != null ? combatant.maxDarkness : 100;
  const darkPct = darkMax > 0 ? Math.min(100, Math.max(0, (darkCur / darkMax) * 100)) : 0;

  const ac = combatant.ac != null ? combatant.ac : 10;
  const acBonus = combatant.ac_bonus != null ? combatant.ac_bonus : 0;
  const acTotal = ac + acBonus;

  const stats = combatant.stats || {};
  const str = stats.str ?? 10;
  const dex = stats.dex ?? 10;
  const con = stats.con ?? 10;
  const chr = stats.cha ?? stats.chr ?? combatant.chrStat ?? 10;

  let avatarHtml = '';
  if (combatant.imgUrl) {
    avatarHtml = `<img src="${escapeHtml(combatant.imgUrl)}" class="kenan-turn-card-avatar" alt="Avatar" />`;
  } else {
    const initial = (name.charAt(0) || '?').toUpperCase();
    const bgCol = combatant.color || '#4c1d95';
    avatarHtml = `<div class="kenan-turn-card-avatar" style="background:${bgCol};">${escapeHtml(initial)}</div>`;
  }

  let darknessBarHtml = '';
  if (hasDarkness) {
    darknessBarHtml = `
      <div class="kenan-turn-bar-item">
        <div class="kenan-turn-bar-header">
          <span style="color:#c084fc;">🌑 Darkness</span>
          <span style="color:#e9d5ff;">${darkCur} / ${darkMax}</span>
        </div>
        <div class="kenan-turn-bar-track">
          <div class="kenan-turn-bar-fill-darkness" style="width: ${darkPct}%;"></div>
        </div>
      </div>
    `;
  }

  container.innerHTML = `
    <div class="kenan-turn-card-header">
      ${avatarHtml}
      <div class="kenan-turn-card-title-wrap">
        <div class="kenan-turn-card-name" title="${escapeHtml(name)}">${escapeHtml(name)}</div>
        <span class="kenan-turn-card-role-badge ${isEnemy ? 'is-enemy' : ''}">${roleBadge}</span>
      </div>
    </div>

    <div class="kenan-turn-card-bars">
      <div class="kenan-turn-bar-item">
        <div class="kenan-turn-bar-header">
          <span style="color:#4ade80;">❤️ HP</span>
          <span style="color:#bbf7d0;">${hpCur} / ${hpMax}</span>
        </div>
        <div class="kenan-turn-bar-track">
          <div class="kenan-turn-bar-fill-hp" style="width: ${hpPct}%;"></div>
        </div>
      </div>
      ${darknessBarHtml}
    </div>

    <div class="kenan-turn-stats-row">
      <div class="kenan-turn-stat-box">
        <span class="kenan-turn-stat-label">🛡️ AC</span>
        <span class="kenan-turn-stat-value">${acTotal}</span>
      </div>
      <div class="kenan-turn-stat-box">
        <span class="kenan-turn-stat-label">STR</span>
        <span class="kenan-turn-stat-value">${str}</span>
      </div>
      <div class="kenan-turn-stat-box">
        <span class="kenan-turn-stat-label">DEX</span>
        <span class="kenan-turn-stat-value">${dex}</span>
      </div>
      <div class="kenan-turn-stat-box">
        <span class="kenan-turn-stat-label">CHR</span>
        <span class="kenan-turn-stat-value">${chr}</span>
      </div>
    </div>
  `;
}
window.__webdnd_updateTurnInfo = (combatant) => {
  window.__webdnd_currentActiveCombatant = combatant;
  renderKenanTurnInfo(combatant);
};

/**
 * Bir fonksiyonu belirli bir aralıkla sınırlar (throttle).
 */
function throttle(fn, delay) {
  let lastCall = 0;
  let pending = null;
  return function (...args) {
    const now = Date.now();
    if (now - lastCall >= delay) {
      lastCall = now;
      fn.apply(this, args);
    } else {
      // Son hareketi kaçırmamak için pending olarak kaydet
      clearTimeout(pending);
      pending = setTimeout(() => {
        lastCall = Date.now();
        fn.apply(this, args);
      }, delay - (now - lastCall));
    }
  };
}

/**
 * Oyuncu adını güvenli şekilde döndürür.
 */
function getPlayerDisplayName(playerData) {
  if (playerData.role === 'dm') return 'DM';
  if (playerData.character && playerData.character.name) return playerData.character.name;
  return 'A Player';
}

/**
 * Token üzerindeki baş harfi döndürür.
 */
function getTokenInitial(playerData) {
  if (playerData.isMarker) {
    if (!playerData.name) return '?';
    return playerData.name.length <= 2 ? playerData.name : playerData.name.substring(0, 2).toUpperCase();
  }
  if (playerData.role === 'dm') return 'DM';
  if (playerData.character && playerData.character.name) return playerData.character.name.charAt(0).toUpperCase();
  return '?';
}

// ============================================================
// PAYLAŞILAN BG3 (5e) UI & MATEMATİK YARDIMCILARI
// ============================================================
(function () {
  const DAMAGE_TYPES = [
    { key: 'slashing', tr: 'Kesici', en: 'Slashing' },
    { key: 'piercing', tr: 'Delici', en: 'Piercing' },
    { key: 'bludgeoning', tr: 'Ezici', en: 'Bludgeon' },
    { key: 'fire', tr: 'Ateş', en: 'Fire' },
    { key: 'cold', tr: 'Buz', en: 'Cold' },
    { key: 'lightning', tr: 'Yıldırım', en: 'Lightning' },
    { key: 'thunder', tr: 'Gök Gürült.', en: 'Thunder' },
    { key: 'acid', tr: 'Asit', en: 'Acid' },
    { key: 'poison', tr: 'Zehir', en: 'Poison' },
    { key: 'necrotic', tr: 'Nekrotik', en: 'Necrotic' },
    { key: 'radiant', tr: 'Işıltı', en: 'Radiant' },
    { key: 'psychic', tr: 'Psişik', en: 'Psychic' },
    { key: 'force', tr: 'Kuvvet', en: 'Force' }
  ];

  function getBg3Mod(score) {
    const n = Number(score);
    const safe = Number.isFinite(n) ? n : 10;
    return Math.floor((safe - 10) / 2);
  }

  function formatSignedMod(n) {
    const v = Number(n) || 0;
    return v >= 0 ? `+${v}` : `${v}`;
  }

  function getBg3ProfBonus(level) {
    const lvl = Math.max(1, Math.min(30, parseInt(level, 10) || 1));
    return Math.ceil(lvl / 4) + 1;
  }

  function normalizeDefenseArray(arr) {
    return Array.isArray(arr)
      ? arr.map(s => String(s || '').trim().toLowerCase()).filter(Boolean)
      : [];
  }

  function renderBg3DefenseGrid(containerId, stateObj = {}, onChange = null) {
    const wrap = document.getElementById(containerId);
    if (!wrap) return;
    const resSet = new Set(normalizeDefenseArray(stateObj.resistances));
    const vulnSet = new Set(normalizeDefenseArray(stateObj.vulnerabilities));
    const immSet = new Set(normalizeDefenseArray(stateObj.immunities));

    wrap.innerHTML = '';
    DAMAGE_TYPES.forEach(({ key, tr }) => {
      const row = document.createElement('div');
      row.className = 'bg3-defense-row';
      row.dataset.dmgType = key;

      const lbl = document.createElement('span');
      lbl.className = 'bg3-defense-label';
      lbl.textContent = tr;

      const btnGroup = document.createElement('div');
      btnGroup.className = 'bg3-defense-btns';

      const modes = [
        { code: 'resist', label: 'R', title: 'Resistant (½ Damage)', active: resSet.has(key) },
        { code: 'vuln', label: 'V', title: 'Vulnerable (2x Damage)', active: vulnSet.has(key) },
        { code: 'immune', label: 'I', title: 'Immune (0 Damage)', active: immSet.has(key) }
      ];

      modes.forEach(m => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `bg3-def-btn is-${m.code}${m.active ? ' active' : ''}`;
        b.dataset.mode = m.code;
        b.textContent = m.label;
        b.title = m.title;
        b.addEventListener('click', () => {
          const wasActive = b.classList.contains('active');
          btnGroup.querySelectorAll('.bg3-def-btn').forEach(sib => sib.classList.remove('active'));
          if (!wasActive) b.classList.add('active');
          if (typeof onChange === 'function') onChange();
        });
        btnGroup.appendChild(b);
      });

      row.appendChild(lbl);
      row.appendChild(btnGroup);
      wrap.appendChild(row);
    });
  }

  function readBg3DefenseGrid(containerId) {
    const wrap = document.getElementById(containerId);
    const resistances = [];
    const vulnerabilities = [];
    const immunities = [];
    if (!wrap) return { resistances, vulnerabilities, immunities };

    wrap.querySelectorAll('.bg3-defense-row').forEach(row => {
      const key = row.dataset.dmgType;
      const activeBtn = row.querySelector('.bg3-def-btn.active');
      if (!key || !activeBtn) return;
      const mode = activeBtn.dataset.mode;
      if (mode === 'resist') resistances.push(key);
      else if (mode === 'vuln') vulnerabilities.push(key);
      else if (mode === 'immune') immunities.push(key);
    });

    return { resistances, vulnerabilities, immunities };
  }

  function readSaveProficiencies(prefix) {
    const keys = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
    const out = [];
    keys.forEach(k => {
      const cb = document.getElementById(`${prefix}-save-${k}`);
      if (cb && cb.checked) out.push(k.toUpperCase());
    });
    return out;
  }

  function writeSaveProficiencies(prefix, listOrMap) {
    const activeSet = new Set();
    if (Array.isArray(listOrMap)) {
      listOrMap.forEach(item => {
        let up = String(item || '').trim().toUpperCase();
        if (up === 'CHR') up = 'CHA';
        if (up) activeSet.add(up);
      });
    } else if (listOrMap && typeof listOrMap === 'object') {
      Object.entries(listOrMap).forEach(([k, v]) => {
        if (!v) return;
        let up = String(k || '').trim().toUpperCase();
        if (up === 'CHR') up = 'CHA';
        if (up) activeSet.add(up);
      });
    }
    ['str', 'dex', 'con', 'int', 'wis', 'cha'].forEach(k => {
      const cb = document.getElementById(`${prefix}-save-${k}`);
      if (cb) cb.checked = activeSet.has(k.toUpperCase());
    });
  }

  function updateBg3StatBadgesAndPreview(opts = {}) {
    const { statPrefix, levelId, initBonusId, spellAbilityId, previewId } = opts;
    const readInt = (id, fallback) => {
      const el = id ? document.getElementById(id) : null;
      if (!el || el.value === '') return fallback;
      const parsed = parseInt(el.value, 10);
      return Number.isFinite(parsed) ? parsed : fallback;
    };

    const keys = [
      { input: 'str', mod: 'str' },
      { input: 'dex', mod: 'dex' },
      { input: 'int', mod: 'int' },
      { input: 'con', mod: 'con' },
      { input: 'wis', mod: 'wis' },
      { input: 'chr', mod: 'chr' }
    ];

    const mods = {};
    keys.forEach(({ input, mod }) => {
      const score = readInt(`${statPrefix}-${input}`, 10);
      const m = getBg3Mod(score);
      mods[input === 'chr' ? 'cha' : input] = m;
      const badge = document.getElementById(`${statPrefix}-${mod}-mod`);
      if (badge) {
        badge.textContent = formatSignedMod(m);
        badge.classList.toggle('is-pos', m > 0);
        badge.classList.toggle('is-neg', m < 0);
      }
    });

    const previewEl = previewId ? document.getElementById(previewId) : null;
    if (previewEl) {
      const lvl = Math.max(1, Math.min(30, readInt(levelId, 1)));
      const prof = getBg3ProfBonus(lvl);
      const initBonus = readInt(initBonusId, 0);
      const totalInit = (mods.dex ?? 0) + initBonus;
      const spellAb = (document.getElementById(spellAbilityId)?.value || 'none').toLowerCase();
      let dcText = '';
      if (spellAb !== 'none' && mods[spellAb] != null) {
        const dc = 8 + prof + mods[spellAb];
        dcText = ` • Spell DC: ${dc} (${spellAb.toUpperCase()})`;
      }
      previewEl.textContent = `Lv ${lvl} • Prof: +${prof} • Init: ${formatSignedMod(totalInit)}${dcText}`;
    }
  }

  function wireBg3StatInputsAndPreview(opts = {}) {
    const { statPrefix, levelId, initBonusId, spellAbilityId } = opts;
    const ids = [
      `${statPrefix}-str`, `${statPrefix}-dex`, `${statPrefix}-int`,
      `${statPrefix}-con`, `${statPrefix}-wis`, `${statPrefix}-chr`,
      levelId, initBonusId, spellAbilityId
    ].filter(Boolean);

    const handler = () => updateBg3StatBadgesAndPreview(opts);
    ids.forEach(id => {
      const el = document.getElementById(id);
      if (el && !el._bg3Wired) {
        el._bg3Wired = true;
        el.addEventListener('input', handler);
        el.addEventListener('change', handler);
      }
    });
    handler();
  }

  function syncCellSizePills(containerSelector, sizePx) {
    const pills = document.querySelectorAll(`${containerSelector} .dm-size-pill`);
    const target = parseInt(sizePx, 10) || 50;
    pills.forEach(p => {
      p.classList.toggle('active', parseInt(p.dataset.size, 10) === target);
    });
  }

  // ============================================================
  // BG3 (5e) SİLAH, ZIRH, ENVANTER & EFEKTİF AC İSTEMCİ MOTORU
  // ============================================================
  const EQUIPMENT_SLOTS = ['mainHand', 'offHand', 'ranged', 'armor', 'cloak', 'amulet', 'ring1', 'ring2'];
  const SLOT_LABELS = {
    mainHand: '⚔️ Ana El',
    offHand: '🛡️ Yan El',
    ranged: '🏹 Menzilli',
    armor: '🦺 Armor',
    cloak: '🧥 Pelerin',
    amulet: '📿 Amulet',
    ring1: '💍 Ring 1',
    ring2: '💍 Ring 2'
  };
  const RARITY_LABELS = {
    common: 'Common',
    uncommon: 'Uncommon',
    rare: 'Rare',
    very_rare: 'Very Rare',
    legendary: 'Legendary'
  };

  window.__webdnd_bg3Items = window.__webdnd_bg3Items || [];
  window.__webdnd_allowPlayerStarterCatalog = window.__webdnd_allowPlayerStarterCatalog !== false;

  function setBg3ItemsCatalog(list) {
    window.__webdnd_bg3Items = Array.isArray(list) ? list : [];
  }

  function getBg3ItemsCatalog() {
    return Array.isArray(window.__webdnd_bg3Items) ? window.__webdnd_bg3Items : [];
  }

  function setAllowPlayerStarterCatalog(allow) {
    window.__webdnd_allowPlayerStarterCatalog = Boolean(allow);
  }

  function getAllowPlayerStarterCatalog() {
    return window.__webdnd_allowPlayerStarterCatalog !== false;
  }

  function resolveCatalogItemClient(itemIdOrSlug, catalog = null) {
    if (!itemIdOrSlug) return null;
    const list = Array.isArray(catalog) ? catalog : getBg3ItemsCatalog();
    const target = String(itemIdOrSlug).trim();
    return list.find(it => it && (it.id === target || it.dbId === target || it.slug === target)) || null;
  }

  function createEmptyEquipmentClient() {
    return { mainHand: null, offHand: null, ranged: null, armor: null, cloak: null, amulet: null, ring1: null, ring2: null };
  }

  function cloneJsonClient(v) {
    return v ? JSON.parse(JSON.stringify(v)) : v;
  }

  function normalizeAcOverrideClient(raw) {
    if (raw === undefined || raw === null || raw === '' || typeof raw === 'boolean') return null;
    const n = Number(raw);
    if (!Number.isFinite(n)) return null;
    const intVal = Math.trunc(n);
    if (intVal <= 0) return null;
    return Math.max(1, Math.min(50, intVal));
  }

  function normalizeInventoryClient(rawInv) {
    if (!Array.isArray(rawInv)) return [];
    const seen = new Set();
    const out = [];
    rawInv.forEach((e, idx) => {
      if (!e || typeof e !== 'object') return;
      const itemId = String(e.itemId || e.item_id || e.item?.id || '').trim();
      if (!itemId) return;
      let invId = String(e.invId || e.id || `inv_${idx}_${itemId}`).trim();
      while (seen.has(invId)) invId += '_x';
      seen.add(invId);
      out.push({
        invId,
        itemId,
        quantity: Math.max(1, parseInt(e.quantity, 10) || 1),
        equippedSlot: EQUIPMENT_SLOTS.includes(e.equippedSlot) ? e.equippedSlot : null,
        item: e.item ? cloneJsonClient(e.item) : null
      });
    });
    return out;
  }

  function normalizeEquipmentClient(rawEq) {
    const out = createEmptyEquipmentClient();
    if (!rawEq || typeof rawEq !== 'object') return out;
    EQUIPMENT_SLOTS.forEach(s => {
      const v = rawEq[s];
      if (!v) out[s] = null;
      else if (typeof v === 'string') out[s] = v;
      else if (typeof v === 'object') out[s] = v.invId || v.id || v.itemId || null;
    });
    return out;
  }

  function getAllowedSlotsForItemClient(item) {
    if (!item) return [];
    if (item.item_type === 'armor') return ['armor'];
    if (item.item_type === 'shield') return ['offHand'];
    if (item.item_type === 'weapon') {
      if (item.weapon_data?.category === 'ranged') return ['ranged'];
      if (Array.isArray(item.weapon_data?.properties) && item.weapon_data.properties.includes('two_handed')) return ['mainHand'];
      return ['mainHand', 'offHand'];
    }
    if (item.item_type === 'accessory') {
      if (item.slot_hint === 'cloak') return ['cloak'];
      if (item.slot_hint === 'amulet') return ['amulet'];
      if (item.slot_hint === 'ring') return ['ring1', 'ring2'];
      return ['cloak', 'amulet', 'ring1', 'ring2'];
    }
    return [];
  }

  function addBg3ItemToInventoryClient(inventory, item, quantity = 1) {
    const inv = normalizeInventoryClient(inventory);
    if (!item) return inv;
    const qty = Math.max(1, parseInt(quantity, 10) || 1);
    const existing = inv.find(e => !e.equippedSlot && (e.itemId === item.id || e.itemId === item.slug));
    if (existing && item.item_type === 'consumable') {
      existing.quantity += qty;
      return inv;
    }
    inv.push({
      invId: `inv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      itemId: item.id,
      quantity: qty,
      equippedSlot: null,
      item: cloneJsonClient(item)
    });
    return inv;
  }

  function removeBg3ItemFromInventoryClient(inventory, equipment, invId) {
    const inv = normalizeInventoryClient(inventory);
    const eq = normalizeEquipmentClient(equipment);
    const idx = inv.findIndex(e => e.invId === invId);
    if (idx === -1) return { inventory: inv, equipment: eq };
    EQUIPMENT_SLOTS.forEach(s => { if (eq[s] === invId) eq[s] = null; });
    inv.splice(idx, 1);
    return { inventory: inv, equipment: eq };
  }

  function unequipBg3SlotClient(inventory, equipment, slot) {
    const inv = normalizeInventoryClient(inventory);
    const eq = normalizeEquipmentClient(equipment);
    const prevId = eq[slot];
    eq[slot] = null;
    inv.forEach(e => {
      if (e.equippedSlot === slot || (prevId && e.invId === prevId)) e.equippedSlot = null;
    });
    return { inventory: inv, equipment: eq };
  }

  function equipBg3ItemClient({ inventory, equipment, invId, item, targetSlot, itemsCatalog = null }) {
    let inv = normalizeInventoryClient(inventory);
    const eq = normalizeEquipmentClient(equipment);
    const warnings = [];
    let entry = invId ? inv.find(e => e.invId === invId) : null;
    const resolvedItem = item || entry?.item || resolveCatalogItemClient(entry?.itemId, itemsCatalog);

    if (!entry && resolvedItem) {
      inv = addBg3ItemToInventoryClient(inv, resolvedItem, 1);
      entry = inv[inv.length - 1];
    }
    if (!entry || !resolvedItem) {
      return { ok: false, error: 'Item not found.', inventory: inv, equipment: eq, warnings };
    }
    if (!entry.item) entry.item = cloneJsonClient(resolvedItem);

    const allowed = getAllowedSlotsForItemClient(resolvedItem);
    if (allowed.length === 0) {
      return { ok: false, error: 'This item cannot be equipped.', inventory: inv, equipment: eq, warnings };
    }
    let slot = targetSlot;
    if (!slot) {
      slot = (allowed.includes('ring1') && eq.ring1 && !eq.ring2) ? 'ring2' : allowed[0];
    }
    if (!allowed.includes(slot)) {
      return { ok: false, error: `"${resolvedItem.name}" cannot be equipped in this slot.`, inventory: inv, equipment: eq, warnings };
    }

    if (entry.quantity > 1 && entry.equippedSlot !== slot) {
      entry.quantity -= 1;
      const splitEntry = {
        invId: `inv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
        itemId: entry.itemId,
        quantity: 1,
        equippedSlot: null,
        item: cloneJsonClient(resolvedItem)
      };
      inv.push(splitEntry);
      entry = splitEntry;
    }

    if (slot === 'mainHand' && resolvedItem.weapon_data?.properties?.includes('two_handed') && eq.offHand) {
      const prevOff = inv.find(e => e.invId === eq.offHand);
      if (prevOff) prevOff.equippedSlot = null;
      eq.offHand = null;
      warnings.push(`Off-hand item moved to bag because "${resolvedItem.name}" is two-handed.`);
    }
    if (slot === 'offHand') {
      if (eq.mainHand) {
        const mainEntry = inv.find(e => e.invId === eq.mainHand);
        const mainItem = mainEntry?.item || resolveCatalogItemClient(mainEntry?.itemId, itemsCatalog);
        if (mainItem?.weapon_data?.properties?.includes('two_handed')) {
          if (mainEntry) mainEntry.equippedSlot = null;
          eq.mainHand = null;
          warnings.push(`Two-handed "${mainItem.name}" unequipped to bag.`);
        }
      }
      if (resolvedItem.item_type === 'weapon' && !resolvedItem.weapon_data?.properties?.includes('light')) {
        warnings.push(`Note: "${resolvedItem.name}" lacks the Light property; off-hand may require Dual Wielder.`);
      }
    }

    EQUIPMENT_SLOTS.forEach(s => { if (eq[s] === entry.invId && s !== slot) eq[s] = null; });
    if (eq[slot] && eq[slot] !== entry.invId) {
      const prev = inv.find(e => e.invId === eq[slot]);
      if (prev) prev.equippedSlot = null;
    }
    eq[slot] = entry.invId;
    entry.equippedSlot = slot;

    return { ok: true, slot, inventory: inv, equipment: eq, warnings };
  }

  function calculateEffectiveStatsClient(entity = {}, itemsCatalog = null) {
    const src = entity || {};
    const catalog = Array.isArray(itemsCatalog) ? itemsCatalog : getBg3ItemsCatalog();
    const st = src.stats || {};
    const baseAbilities = {
      str: parseInt(src.str ?? st.str, 10) || 10,
      dex: parseInt(src.dex ?? st.dex, 10) || 10,
      con: parseInt(src.con ?? st.con, 10) || 10,
      int: parseInt(src.int ?? st.int, 10) || 10,
      wis: parseInt(src.wis ?? st.wis, 10) || 10,
      cha: parseInt(src.cha ?? src.chr ?? st.cha ?? st.chr, 10) || 10
    };
    const inv = normalizeInventoryClient(src.inventory);
    const eq = normalizeEquipmentClient(src.equipment);
    const equippedBySlot = createEmptyEquipmentClient();

    EQUIPMENT_SLOTS.forEach(s => {
      const ref = eq[s];
      if (!ref) return;
      const match = inv.find(e => e.invId === ref);
      if (match) equippedBySlot[s] = match.item || resolveCatalogItemClient(match.itemId, catalog);
      else equippedBySlot[s] = resolveCatalogItemClient(ref, catalog);
    });

    const abilityBonuses = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };
    let passiveAcBonus = 0;
    let savingThrowBonus = 0;
    let speedBonus = 0;
    let visionRangeBonus = 0;
    let stealthDisadvantage = false;
    const itemResistances = [];

    EQUIPMENT_SLOTS.forEach(s => {
      const it = equippedBySlot[s];
      if (!it) return;
      const sb = it.stat_bonuses || {};
      if (sb.abilityBonuses) {
        Object.keys(abilityBonuses).forEach(k => { abilityBonuses[k] += parseInt(sb.abilityBonuses[k], 10) || 0; });
      }
      if (sb.acBonus) passiveAcBonus += parseInt(sb.acBonus, 10) || 0;
      if (sb.savingThrowBonus) savingThrowBonus += parseInt(sb.savingThrowBonus, 10) || 0;
      if (sb.speedBonus) speedBonus += parseInt(sb.speedBonus, 10) || 0;
      if (sb.visionRangeBonus) visionRangeBonus += parseInt(sb.visionRangeBonus, 10) || 0;
      if (Array.isArray(sb.resistances)) {
        sb.resistances.forEach(r => { if (r && !itemResistances.includes(r)) itemResistances.push(r); });
      }
      if (it.armor_data?.stealthDisadvantage) stealthDisadvantage = true;
    });

    const effectiveAbilities = {};
    const effectiveMods = {};
    Object.keys(baseAbilities).forEach(k => {
      effectiveAbilities[k] = Math.max(1, Math.min(30, baseAbilities[k] + abilityBonuses[k]));
      effectiveMods[k] = getBg3Mod(effectiveAbilities[k]);
    });

    const acOverride = normalizeAcOverrideClient(src.ac_override ?? src.acOverride);
    const entityAcBonus = parseInt(src.ac_bonus ?? src.acBonus, 10) || 0;
    const armorItem = equippedBySlot.armor;
    const offHandItem = equippedBySlot.offHand;
    const hasShield = Boolean(offHandItem && (offHandItem.item_type === 'shield' || offHandItem.armor_data?.armorType === 'shield'));

    const acParts = [];
    let effectiveBaseAC = 10 + effectiveMods.dex;
    let minStrengthWarning = null;

    if (acOverride !== null) {
      effectiveBaseAC = acOverride;
      acParts.push(`${acOverride} (Manuel AC Override)`);
    } else {
      if (armorItem && armorItem.armor_data) {
        const aData = armorItem.armor_data;
        const aType = String(aData.armorType || 'light').toLowerCase();
        const aBase = Number(aData.baseAC) || 10;
        const aEnch = Number(aData.enchantBonus) || 0;
        let dexContrib = 0;
        if (aType === 'light') {
          dexContrib = (aData.maxDexBonus !== null && aData.maxDexBonus !== undefined)
            ? Math.min(effectiveMods.dex, Number(aData.maxDexBonus))
            : effectiveMods.dex;
        } else if (aType === 'medium') {
          dexContrib = Math.min(effectiveMods.dex, (aData.maxDexBonus !== null && aData.maxDexBonus !== undefined) ? Number(aData.maxDexBonus) : 2);
        }
        effectiveBaseAC = aBase + aEnch + dexContrib;
        acParts.push(`${aBase}${aEnch ? `+${aEnch}` : ''} (${armorItem.name})`);
        if (aType !== 'heavy' && dexContrib !== 0) {
          const dLbl = (aType === 'medium' && effectiveMods.dex > (aData.maxDexBonus ?? 2)) ? `DEX maks +${aData.maxDexBonus ?? 2}` : 'DEX';
          acParts.push(`${dexContrib >= 0 ? '+' : ''}${dexContrib} (${dLbl})`);
        }
        if (aData.minStrength && effectiveAbilities.str < aData.minStrength) {
          minStrengthWarning = `"${armorItem.name}" requires STR ${aData.minStrength} (Current: ${effectiveAbilities.str}).`;
        }
      } else {
        effectiveBaseAC = 10 + effectiveMods.dex;
        acParts.push('10 (Unarmored)');
        if (effectiveMods.dex !== 0) acParts.push(`${effectiveMods.dex >= 0 ? '+' : ''}${effectiveMods.dex} (DEX)`);
      }

      if (hasShield) {
        const sTotal = (Number(offHandItem.armor_data?.baseAC) || 2) + (Number(offHandItem.armor_data?.enchantBonus) || 0);
        effectiveBaseAC += sTotal;
        acParts.push(`+${sTotal} (${offHandItem.name})`);
      }
      if (passiveAcBonus !== 0) {
        effectiveBaseAC += passiveAcBonus;
        acParts.push(`${passiveAcBonus > 0 ? '+' : ''}${passiveAcBonus} (Ekipman)`);
      }
      if (window.WebDndItemEffects?.evaluateConditionalItemModifiers) {
        const condFx = window.WebDndItemEffects.evaluateConditionalItemModifiers(
          src,
          { isStaticEval: true, concentration: src.concentration },
          catalog
        );
        if (condFx.acBonus) {
          effectiveBaseAC += condFx.acBonus;
          (condFx.acParts || []).forEach(p => acParts.push(`${p.amount > 0 ? '+' : ''}${p.amount} (${p.itemName})`));
        }
        if (condFx.saveBonus) {
          savingThrowBonus += condFx.saveBonus;
        }
      }
    }

    effectiveBaseAC = Math.max(0, effectiveBaseAC);
    const effectiveAC = Math.max(0, effectiveBaseAC + entityAcBonus);
    if (entityAcBonus !== 0) acParts.push(`${entityAcBonus > 0 ? '+' : ''}${entityAcBonus} (Ek Bonus)`);

    const hasEquippedArmorOrShieldOrItem = Boolean(
      armorItem || hasShield || passiveAcBonus !== 0 || Object.values(abilityBonuses).some(v => v !== 0)
    );

    return {
      effectiveAbilities,
      effectiveMods,
      acOverride,
      hasEquippedArmorOrShieldOrItem,
      effectiveBaseAC,
      effectiveAC,
      acBreakdown: `AC ${effectiveAC} = ${acParts.join(' ')}`,
      savingThrowBonus,
      speedBonus,
      visionRangeBonus,
      stealthDisadvantage,
      minStrengthWarning,
      itemResistances,
      equippedBySlot
    };
  }

  function formatItemShortSpec(item) {
    if (!item) return '';
    if (item.item_type === 'weapon' && item.weapon_data) {
      const w = item.weapon_data;
      const ench = w.enchantBonus ? ` +${w.enchantBonus}` : '';
      const extra = Array.isArray(w.extraDamage) && w.extraDamage[0] ? ` +${w.extraDamage[0].dice} ${w.extraDamage[0].type}` : '';
      return `${w.damageDice} ${w.damageType}${ench}${extra}`;
    }
    if ((item.item_type === 'armor' || item.item_type === 'shield') && item.armor_data) {
      const a = item.armor_data;
      const ench = a.enchantBonus ? `+${a.enchantBonus}` : '';
      if (a.armorType === 'shield') return `+${(Number(a.baseAC) || 2) + (Number(a.enchantBonus) || 0)} AC`;
      return `AC ${a.baseAC}${ench} (${a.armorType})`;
    }
    if (item.item_type === 'consumable') {
      const consSpec = window.WebDndConsumables?.formatConsumableShortSpec?.(item);
      if (consSpec) return consSpec;
    }
    const sb = item.stat_bonuses || {};
    const bits = [];
    if (sb.acBonus) bits.push(`+${sb.acBonus} AC`);
    if (sb.savingThrowBonus) bits.push(`+${sb.savingThrowBonus} Save`);
    if (Array.isArray(sb.resistances) && sb.resistances.length) bits.push(`Res: ${sb.resistances.join(',')}`);
    return bits.join(' • ') || (item.item_type || 'item');
  }

  function escapeClientHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatItemEffectsPillsHtml(item, entityCtx = null) {
    const fxMod = window.WebDndItemEffects;
    if (!fxMod || !fxMod.hasAnyItemEffects?.(item?.item_effects)) return '';
    const lines = fxMod.formatItemEffectsSummary(item, entityCtx) || [];
    if (lines.length === 0) return '';
    const trunc = window.WebDndUiHelpers?.truncateBadgeList
      ? window.WebDndUiHelpers.truncateBadgeList(lines, 2, l => l.text)
      : {
          visible: lines.slice(0, 2),
          overflowCount: Math.max(0, lines.length - 2),
          overflowTooltip: lines.slice(2).map(l => l.text).join('\n'),
          fullTooltip: lines.map(l => l.text).join('\n')
        };
    const pills = trunc.visible.map(l => {
      const stateCls = l.kind === 'conditional'
        ? (l.active ? 'is-active' : 'is-inactive')
        : `is-${l.kind || 'passive'}`;
      return `<span class="bg3-bag-fx-pill ${stateCls}" title="${escapeClientHtml(l.text)}">${escapeClientHtml(l.text)}</span>`;
    }).join('');
    const overflow = trunc.overflowCount > 0
      ? `<span class="bg3-bag-fx-pill is-overflow" title="${escapeClientHtml(trunc.overflowTooltip || trunc.fullTooltip)}">+${trunc.overflowCount}</span>`
      : '';
    return `<div class="bg3-equip-fx-list" title="${escapeClientHtml(trunc.fullTooltip)}">${pills}${overflow}</div>`;
  }

  function formatItemEffectsTitle(item, entityCtx = null) {
    const base = String(item?.description || '').trim();
    const fxMod = window.WebDndItemEffects;
    if (!fxMod || !fxMod.hasAnyItemEffects?.(item?.item_effects)) return base;
    const lines = (fxMod.formatItemEffectsSummary(item, entityCtx) || []).map(l => l.text);
    return [base, ...lines].filter(Boolean).join('\n');
  }

  window.__webdnd_consumableUseLock = false;

  async function executeConsumableApiCall({ actorType, actorId, itemId, targetIds = [], targetPoint = null, triggerBtn = null, onUpdated = null }) {
    if (window.__webdnd_consumableUseLock) {
      return { ok: false, busy: true };
    }
    window.__webdnd_consumableUseLock = true;
    const prevText = triggerBtn ? triggerBtn.textContent : '';
    if (triggerBtn) {
      triggerBtn.disabled = true;
      triggerBtn.textContent = '⏳';
    }
    try {
      const sockId = window.socket?.id || (typeof socket !== 'undefined' ? socket?.id : '') || '';
      const roleVal = typeof role !== 'undefined' ? role : 'player';
      const res = await fetch('/api/combat/use-consumable', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-socket-id': sockId,
          'x-dnd-role': roleVal
        },
        body: JSON.stringify({
          actorType: actorType === 'npc' || actorType === 'marker' ? 'npc' : 'character',
          actorId,
          itemId,
          targetIds,
          targetPoint,
          dmOverride: roleVal === 'dm',
          socketId: sockId || null
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        const msg = data.error || 'Failed to use consumable.';
        if (window.__webdnd_toast?.show) {
          window.__webdnd_toast.show(`🚫 ${msg}`, { variant: 'error', durationMs: 2800 });
        } else if (typeof alert === 'function') {
          alert(msg);
        }
        return { ok: false, error: msg };
      }
      if (typeof onUpdated === 'function') onUpdated(data);
      if (typeof window.__bg3RefreshOpenEquipWidgets === 'function') window.__bg3RefreshOpenEquipWidgets();
      if (typeof window.__webdnd_refreshResourceStrip === 'function') window.__webdnd_refreshResourceStrip();
      return { ok: true, data };
    } catch (err) {
      if (window.__webdnd_toast?.show) {
        window.__webdnd_toast.show(`🚫 Connection error: ${err.message}`, { variant: 'error', durationMs: 2600 });
      }
      return { ok: false, error: err.message };
    } finally {
      window.__webdnd_consumableUseLock = false;
      if (triggerBtn) {
        triggerBtn.disabled = false;
        triggerBtn.textContent = prevText;
      }
    }
  }

  window.__webdnd_useConsumableItem = async function ({
    actorType = 'character',
    actorId = null,
    actorEntity = null,
    item = null,
    forceSelf = false,
    triggerBtn = null,
    onUpdated = null
  } = {}) {
    if (!actorId || !item) return { ok: false };
    if (window.__webdnd_consumableUseLock) return { ok: false, busy: true };

    const C = window.WebDndConsumables;
    const cd = C?.normalizeConsumableData ? C.normalizeConsumableData(item.consumable_data ?? item.consumableData) : {};
    const allPresets = (typeof window.__webdnd_getAttackPresets === 'function' ? window.__webdnd_getAttackPresets() : null)
      || window.__webdnd_attackPresetsCache || [];
    const spec = C?.buildConsumableTargetingSpec ? C.buildConsumableTargetingSpec(item, actorEntity || {}, allPresets) : null;
    const needsTargeting = !forceSelf && spec && spec.targetType !== 'self';

    if (needsTargeting && window.__webdnd_targeting?.startTargeting) {
      document.querySelectorAll('.modal:not(.hidden), #bg3-consumables-popover').forEach(el => {
        if (el.id === 'bg3-consumables-popover' || el.id === 'my-char-modal' || el.id === 'dm-edit-modal' || el.id === 'dm-marker-edit-modal') {
          el.classList.add('hidden');
        }
      });
      const attackerRef = {
        type: (actorType === 'npc' || actorType === 'marker') ? 'marker' : 'character',
        id: actorId,
        characterId: actorId,
        socketId: (actorType !== 'npc' && actorType !== 'marker') ? (window.socket?.id || null) : null,
        name: actorEntity?.name || 'User'
      };
      window.__webdnd_targeting.startTargeting({
        preset: spec,
        attacker: attackerRef,
        onConfirm: async (result) => {
          const targetIds = Array.isArray(result?.targets)
            ? result.targets.map(t => ({ type: t.type || (t.isMarker ? 'marker' : 'character'), id: t.id }))
            : (result?.target ? [{ type: result.target.type || 'character', id: result.target.id }] : []);
          const targetPoint = result?.aoeCenter ? { x: result.aoeCenter.x, y: result.aoeCenter.y } : null;
          await executeConsumableApiCall({
            actorType,
            actorId,
            itemId: item.id || item.dbId || item.slug,
            targetIds,
            targetPoint,
            triggerBtn: null,
            onUpdated
          });
        },
        onCancel: () => {}
      });
      return { ok: true, targeting: true };
    }

    return executeConsumableApiCall({
      actorType,
      actorId,
      itemId: item.id || item.dbId || item.slug,
      targetIds: forceSelf ? [{ type: (actorType === 'npc' || actorType === 'marker') ? 'marker' : 'character', id: actorId }] : [],
      triggerBtn,
      onUpdated
    });
  };

  function mountBg3InventoryWidget(containerId, entityState, { readOnly = false, onChange = null, actorType = null, actorId = null } = {}) {
    const root = document.getElementById(containerId);
    if (!root) return;

    if (!entityState._invSearch) entityState._invSearch = '';
    if (!entityState._invFilter) entityState._invFilter = 'all';
    if (!Array.isArray(entityState._warnings)) entityState._warnings = [];

    const emitChange = () => {
      const eff = calculateEffectiveStatsClient(entityState);
      if (typeof onChange === 'function') {
        onChange({
          inventory: entityState.inventory,
          equipment: entityState.equipment,
          ac_override: entityState.ac_override,
          effectiveStats: eff
        });
      }
    };

    const render = () => {
      entityState.inventory = normalizeInventoryClient(entityState.inventory);
      entityState.equipment = normalizeEquipmentClient(entityState.equipment);
      entityState.ac_override = normalizeAcOverrideClient(entityState.ac_override ?? entityState.acOverride);
      const eff = calculateEffectiveStatsClient(entityState);
      const catalog = getBg3ItemsCatalog();

      const allWarnings = [...(entityState._warnings || [])];
      if (eff.minStrengthWarning) allWarnings.push(eff.minStrengthWarning);
      if (eff.stealthDisadvantage) allWarnings.push('Warning: Equipped armor imposes Disadvantage on Stealth.');

      const ovVal = entityState.ac_override !== null ? entityState.ac_override : '';

      const slotsHtml = EQUIPMENT_SLOTS.map(slot => {
        const it = eff.equippedBySlot[slot];
        const rarityCls = it ? `is-rarity-${it.rarity || 'common'}` : 'is-empty';
        const tip = it ? formatItemEffectsTitle(it, entityState) : '';
        const fxHtml = it ? formatItemEffectsPillsHtml(it, entityState) : '';
        return `
          <div class="bg3-equip-slot-card ${rarityCls}">
            <div class="bg3-equip-slot-head">
              <span class="bg3-equip-slot-label">${SLOT_LABELS[slot]}</span>
              ${it && !readOnly ? `<button type="button" class="bg3-slot-unequip-btn" data-unequip-slot="${slot}" title="Unequip">✕</button>` : ''}
            </div>
            <div class="bg3-equip-slot-body">
              ${it ? `<div class="bg3-equip-item-name" title="${escapeClientHtml(tip)}">${escapeClientHtml(it.name)}</div><div class="bg3-equip-item-spec">${escapeClientHtml(formatItemShortSpec(it))}</div>${fxHtml}` : '<span class="bg3-equip-empty">— Empty —</span>'}
            </div>
          </div>
        `;
      }).join('');

      const isDmViewer = typeof role !== 'undefined' && role === 'dm';
      const starterCatalogAllowed = getAllowPlayerStarterCatalog();
      const visiblePickerItems = isDmViewer
        ? catalog
        : (starterCatalogAllowed ? catalog.filter(it => it && it.is_player_visible === true) : []);

      const bagHtml = entityState.inventory.length === 0
        ? `<div class="bg3-bag-empty">${isDmViewer || starterCatalogAllowed ? 'Inventory is empty. Add items from the catalog below.' : 'Inventory is empty. Items granted by the DM will appear here.'}</div>`
        : entityState.inventory.map(entry => {
            const it = entry.item || resolveCatalogItemClient(entry.itemId, catalog);
            if (!it) return '';
            const allowed = getAllowedSlotsForItemClient(it);
            const rarityCls = `is-rarity-${it.rarity || 'common'}`;
            const equippedLabel = entry.equippedSlot ? `<span class="bg3-bag-eq-badge">${SLOT_LABELS[entry.equippedSlot] || entry.equippedSlot}</span>` : '';

            const resolvedActorType = actorType || (containerId === 'dm-marker-edit-equipment-wrap' ? 'npc' : 'character');
            const resolvedActorId = actorId || entityState.id || (containerId === 'my-char-equipment-mount' ? window.myCharacterId : null) || null;
            const CMod = window.WebDndConsumables;
            const consData = it.item_type === 'consumable' && CMod?.normalizeConsumableData
              ? CMod.normalizeConsumableData(it.consumable_data ?? it.consumableData)
              : null;

            let actionBtns = '';
            if (!readOnly) {
              if (it.item_type === 'consumable' && resolvedActorId && (Number(entry.quantity) || 0) >= 1) {
                const subT = consData?.consumableType || 'potion';
                const costTag = consData?.actionCost === 'bonus_action' ? 'Bonus' : (consData?.actionCost === 'free' ? 'Free' : 'Action');
                if (subT === 'potion') {
                  actionBtns += `<button type="button" class="atk-mini-btn bg3-bag-btn is-use-consumable" data-bag-use-cons="${escapeClientHtml(it.id)}" data-force-self="1" title="Drink on self (${costTag})">🧪 Drink</button>`;
                  if (consData?.targetType === 'single') {
                    actionBtns += `<button type="button" class="atk-mini-btn bg3-bag-btn is-use-consumable" data-bag-use-cons="${escapeClientHtml(it.id)}" title="Use on nearby ally (${costTag})">🤝 Ally</button>`;
                  }
                } else if (subT === 'scroll') {
                  actionBtns += `<button type="button" class="atk-mini-btn bg3-bag-btn is-use-consumable" data-bag-use-cons="${escapeClientHtml(it.id)}" title="Cast (${costTag}) • No Spell Slot">📜 Cast</button>`;
                } else {
                  actionBtns += `<button type="button" class="atk-mini-btn bg3-bag-btn is-use-consumable" data-bag-use-cons="${escapeClientHtml(it.id)}" title="Throw at target (${costTag})">💣 Throw</button>`;
                }
              }
              if (entry.equippedSlot) {
                actionBtns += `<button type="button" class="atk-mini-btn bg3-bag-btn" data-bag-unequip="${entry.equippedSlot}">Unequip</button>`;
              } else if (allowed.length === 1) {
                actionBtns += `<button type="button" class="atk-mini-btn bg3-bag-btn is-equip" data-bag-equip="${escapeClientHtml(entry.invId)}" data-slot="${allowed[0]}">Equip</button>`;
              } else if (allowed.length > 1) {
                actionBtns += allowed.slice(0, 2).map(sl =>
                  `<button type="button" class="atk-mini-btn bg3-bag-btn is-equip" data-bag-equip="${escapeClientHtml(entry.invId)}" data-slot="${sl}">${SLOT_LABELS[sl]?.replace(/^[^\s]+\s/, '') || sl}</button>`
                ).join('');
              }
              actionBtns += `<button type="button" class="atk-mini-btn bg3-bag-btn is-del" data-bag-del="${escapeClientHtml(entry.invId)}" title="Remove from Bag">🗑</button>`;
            }

            const showQty = entry.quantity > 1 || it.item_type === 'consumable';
            return `
              <div class="bg3-bag-row ${rarityCls}" title="${escapeClientHtml(formatItemEffectsTitle(it, entityState))}">
                <div class="bg3-bag-info">
                  <div class="bg3-bag-title">
                    <span>${escapeClientHtml(it.name)}</span>
                    ${showQty ? `<span class="bg3-bag-qty">x${entry.quantity}</span>` : ''}
                    ${equippedLabel}
                  </div>
                  <div class="bg3-bag-spec">${escapeClientHtml(formatItemShortSpec(it))}</div>
                  ${formatItemEffectsPillsHtml(it, entityState)}
                </div>
                <div class="bg3-bag-actions">${actionBtns}</div>
              </div>
            `;
          }).join('');

      const q = (entityState._invSearch || '').toLowerCase().trim();
      const flt = entityState._invFilter || 'all';
      const filteredCatalog = visiblePickerItems.filter(it => {
        if (flt !== 'all' && it.item_type !== flt) return false;
        if (!q) return true;
        return `${it.name || ''} ${it.description || ''}`.toLowerCase().includes(q);
      });

      const showCatalogPicker = !readOnly && (isDmViewer || (starterCatalogAllowed && visiblePickerItems.length > 0));
      const catalogHtml = !showCatalogPicker ? '' : `
        <details class="dm-collapsible bg3-catalog-picker" ${entityState._catalogOpen ? 'open' : ''}>
          <summary style="font-size:11px; color:#38bdf8; cursor:pointer;">➕ Add Item from Catalog (${visiblePickerItems.length})</summary>
          <div style="margin-top:6px;">
            <div style="display:flex; gap:4px; margin-bottom:5px;">
              <input type="text" class="input-light bg3-cat-search" value="${escapeClientHtml(entityState._invSearch)}" placeholder="Search items..." style="flex:1; font-size:11px; padding:3px 6px;">
              <select class="atk-select bg3-cat-filter" style="font-size:11px; width:95px;">
                <option value="all" ${flt === 'all' ? 'selected' : ''}>All</option>
                <option value="weapon" ${flt === 'weapon' ? 'selected' : ''}>Silah</option>
                <option value="armor" ${flt === 'armor' ? 'selected' : ''}>Armor</option>
                <option value="shield" ${flt === 'shield' ? 'selected' : ''}>Shield</option>
                <option value="accessory" ${flt === 'accessory' ? 'selected' : ''}>Accessory</option>
                <option value="consumable" ${flt === 'consumable' ? 'selected' : ''}>Consumable</option>
              </select>
            </div>
            <div class="bg3-catalog-mini-list">
              ${filteredCatalog.length === 0 ? '<div style="font-size:10px; color:#94a3b8; padding:4px;">No matching items.</div>' : filteredCatalog.map(it => {
                const hasFx = window.WebDndItemEffects?.hasAnyItemEffects?.(it.item_effects);
                return `
                <div class="bg3-cat-mini-row is-rarity-${it.rarity || 'common'}" title="${escapeClientHtml(formatItemEffectsTitle(it, null))}">
                  <div style="min-width:0; flex:1;">
                    <div style="font-size:11px; font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${isDmViewer && it.is_player_visible === false ? '🔒 ' : ''}${escapeClientHtml(it.name)}</div>
                    <div style="font-size:9px; color:#94a3b8;">${escapeClientHtml(RARITY_LABELS[it.rarity] || 'Common')} • ${escapeClientHtml(formatItemShortSpec(it))}${hasFx ? ' • <span style="color:#e9d5ff;">✨ Special Effects</span>' : ''}</div>
                  </div>
                  <button type="button" class="atk-mini-btn bg3-cat-add-btn" data-add-item-id="${escapeClientHtml(it.id)}" style="font-size:10px; padding:2px 6px;">+ Add</button>
                </div>
              `; }).join('')}
            </div>
          </div>
        </details>
      `;

      root.innerHTML = `
        <div class="bg3-eq-widget">
          <div class="bg3-ac-breakdown-bar" title="${escapeClientHtml(eff.acBreakdown)}">
            <div>
              <strong style="color:#fbbf24;">🛡️ ${escapeClientHtml(eff.acBreakdown)}</strong>
              ${eff.visionRangeBonus ? `<span style="margin-left:6px; font-size:10px; color:#6ee7b7;">👁️ +${eff.visionRangeBonus}</span>` : ''}
              ${eff.speedBonus ? `<span style="margin-left:6px; font-size:10px; color:#7dd3fc;">🏃 +${eff.speedBonus}ft</span>` : ''}
              ${eff.savingThrowBonus ? `<span style="margin-left:6px; font-size:10px; color:#ddd6fe;">✨ +${eff.savingThrowBonus} Save</span>` : ''}
            </div>
            ${!readOnly ? `
              <label style="display:flex; align-items:center; gap:4px; font-size:10px; color:#cbd5e1; white-space:nowrap; margin:0;">
                <span>AC Override:</span>
                <input type="number" class="bg3-ac-override-input" min="1" max="50" placeholder="Oto" value="${escapeClientHtml(ovVal)}" style="width:46px; font-size:11px; padding:2px 4px; text-align:center;">
              </label>
            ` : ''}
          </div>
          ${allWarnings.length > 0 ? `<div class="bg3-eq-warning-box">${allWarnings.map(w => `<div>⚠️ ${escapeClientHtml(w)}</div>`).join('')}</div>` : ''}
          <div class="bg3-equip-grid">${slotsHtml}</div>
          <div class="bg3-bag-header">🎒 Bag (${entityState.inventory.length} Items)</div>
          <div class="bg3-bag-list">${bagHtml}</div>
          ${catalogHtml}
        </div>
      `;

      // Bind events
      const ovInput = root.querySelector('.bg3-ac-override-input');
      if (ovInput) {
        ovInput.addEventListener('change', () => {
          entityState.ac_override = normalizeAcOverrideClient(ovInput.value);
          entityState._warnings = [];
          render();
          emitChange();
        });
      }

      root.querySelectorAll('[data-unequip-slot], [data-bag-unequip]').forEach(btn => {
        btn.addEventListener('click', () => {
          const slot = btn.dataset.unequipSlot || btn.dataset.bagUnequip;
          const res = unequipBg3SlotClient(entityState.inventory, entityState.equipment, slot);
          entityState.inventory = res.inventory;
          entityState.equipment = res.equipment;
          entityState._warnings = [];
          render();
          emitChange();
        });
      });

      root.querySelectorAll('[data-bag-equip]').forEach(btn => {
        btn.addEventListener('click', () => {
          const invId = btn.dataset.bagEquip;
          const targetSlot = btn.dataset.slot;
          const res = equipBg3ItemClient({
            inventory: entityState.inventory,
            equipment: entityState.equipment,
            invId,
            targetSlot
          });
          if (!res.ok) {
            entityState._warnings = [res.error || 'Failed to equip.'];
            render();
            return;
          }
          entityState.inventory = res.inventory;
          entityState.equipment = res.equipment;
          entityState._warnings = res.warnings || [];
          render();
          emitChange();
        });
      });

      root.querySelectorAll('[data-bag-del]').forEach(btn => {
        btn.addEventListener('click', () => {
          const invId = btn.dataset.bagDel;
          const res = removeBg3ItemFromInventoryClient(entityState.inventory, entityState.equipment, invId);
          entityState.inventory = res.inventory;
          entityState.equipment = res.equipment;
          entityState._warnings = [];
          render();
          emitChange();
        });
      });

      root.querySelectorAll('[data-bag-use-cons]').forEach(btn => {
        btn.addEventListener('click', async (e) => {
          e.stopPropagation();
          const targetItemId = btn.dataset.bagUseCons;
          const forceSelf = btn.dataset.forceSelf === '1';
          const item = resolveCatalogItemClient(targetItemId, catalog)
            || entityState.inventory.find(x => String(x.itemId || x.item?.id || '') === String(targetItemId))?.item;
          if (!item || typeof window.__webdnd_useConsumableItem !== 'function') return;
          const resolvedType = actorType || (containerId === 'dm-marker-edit-equipment-wrap' ? 'npc' : 'character');
          const resolvedId = actorId || entityState.id || (containerId === 'my-char-equipment-mount' ? window.myCharacterId : null) || null;
          await window.__webdnd_useConsumableItem({
            actorType: resolvedType,
            actorId: resolvedId,
            actorEntity: entityState,
            item,
            forceSelf,
            triggerBtn: btn,
            onUpdated: (data) => {
              if (Array.isArray(data?.inventory)) {
                entityState.inventory = data.inventory;
                render();
              }
            }
          });
        });
      });

      const detailsEl = root.querySelector('.bg3-catalog-picker');
      if (detailsEl) {
        detailsEl.addEventListener('toggle', () => { entityState._catalogOpen = detailsEl.open; });
      }
      const searchEl = root.querySelector('.bg3-cat-search');
      if (searchEl) {
        searchEl.addEventListener('input', () => {
          entityState._invSearch = searchEl.value;
          const pos = searchEl.selectionStart;
          render();
          const nextSearch = root.querySelector('.bg3-cat-search');
          if (nextSearch) {
            nextSearch.focus();
            if (typeof pos === 'number') nextSearch.setSelectionRange(pos, pos);
          }
        });
      }
      const filterEl = root.querySelector('.bg3-cat-filter');
      if (filterEl) {
        filterEl.addEventListener('change', () => {
          entityState._invFilter = filterEl.value;
          render();
        });
      }
      root.querySelectorAll('[data-add-item-id]').forEach(btn => {
        btn.addEventListener('click', () => {
          const item = resolveCatalogItemClient(btn.dataset.addItemId);
          if (!item) return;
          entityState.inventory = addBg3ItemToInventoryClient(entityState.inventory, item, 1);
          entityState._warnings = [];
          render();
          emitChange();
        });
      });
    };

    render();
  }

  const BG3_WEAPON_SUBTYPES = [
    'longsword', 'greatsword', 'shortsword', 'dagger', 'rapier', 'scimitar',
    'handaxe', 'battleaxe', 'greataxe', 'mace', 'warhammer', 'maul',
    'quarterstaff', 'spear', 'halberd', 'shortbow', 'longbow',
    'light_crossbow', 'heavy_crossbow', 'other'
  ];

  const WEAPON_ACTIONS_REGISTRY = {
    cleave: {
      id: 'cleave',
      name: 'Yarma (Cleave)',
      englishName: 'Cleave',
      icon: '🪓',
      actionCost: 'action',
      cooldown: 'short_rest',
      targetType: 'aoe',
      aoeShape: 'cone',
      aoeRadius: 2,
      maxTargets: 3,
      excludeAttacker: true,
      damageMultiplier: 0.5,
      description: 'Sweeping cone attack hitting up to 3 targets for half weapon damage.'
    },
    lacerate: {
      id: 'lacerate',
      name: 'Derin Kesik (Lacerate)',
      englishName: 'Lacerate',
      icon: '🩸',
      actionCost: 'action',
      cooldown: 'short_rest',
      targetType: 'single',
      onHitSave: {
        stat: 'CON',
        effectId: 'bg3_wa_bleeding',
        effectName: 'Kanama (Bleeding)',
        icon: '🩸',
        duration: 2,
        floatingText: '🩸 BLEEDING (2 Rounds)!',
        effects: { dotDamage: { min: 2, max: 2, type: 'slashing' } }
      },
      description: 'Deep slash: target must pass a CON save or suffer Bleeding for 2 rounds.'
    },
    pommel_strike: {
      id: 'pommel_strike',
      name: 'Pommel Strike',
      englishName: 'Pommel Strike',
      icon: '🔨',
      actionCost: 'bonus_action',
      cooldown: 'short_rest',
      targetType: 'single',
      overrideDice: '1d4',
      overrideDamageType: 'bludgeoning',
      ignoreExtraDamage: true,
      onHitSave: {
        stat: 'CON',
        effectId: 'bg3_wa_dazed',
        effectName: 'Sersemledi (Dazed)',
        icon: '💫',
        duration: 1,
        floatingText: '💫 DAZED!',
        effects: { disadvantageOnAttacks: true }
      },
      description: 'Bonus Action melee hit dealing 1d4 + mod Bludgeoning; target must pass a CON save or become Dazed.'
    },
    piercing_strike: {
      id: 'piercing_strike',
      name: 'Piercing Strike',
      englishName: 'Piercing Strike',
      icon: '🗡️',
      actionCost: 'action',
      cooldown: 'short_rest',
      targetType: 'single',
      overrideDamageType: 'piercing',
      onHitSave: {
        stat: 'CON',
        effectId: 'bg3_wa_gaping_wounds',
        effectName: 'Gaping Wounds',
        icon: '🎯',
        duration: 2,
        floatingText: '🎯 GAPING WOUNDS (2 Rounds)!',
        effects: { extraDamageTakenOnHit: { min: 2, max: 2, type: 'piercing' } }
      },
      description: 'Armor-piercing strike: failed CON save inflicts Gaping Wounds (+2 Piercing taken on hit).' 
    },
    topple: {
      id: 'topple',
      name: 'Devirme (Topple)',
      englishName: 'Topple',
      icon: '🦯',
      actionCost: 'action',
      cooldown: 'short_rest',
      targetType: 'single',
      onHitSave: {
        stat: 'DEX',
        effectId: 'bg3_wa_prone',
        effectName: 'Prone',
        icon: '⬇️',
        duration: 1,
        floatingText: '⬇️ PRONE!',
        effects: { grantAdvantageToAttackers: true, disadvantageOnAttacks: true }
      },
      description: 'Unbalancing blow: failed DEX save knocks the target Prone for 1 round.'
    },
    concussive_smash: {
      id: 'concussive_smash',
      name: 'Concussive Smash',
      englishName: 'Concussive Smash',
      icon: '💥',
      actionCost: 'action',
      cooldown: 'short_rest',
      targetType: 'single',
      onHitSave: {
        stat: 'CON',
        effectId: 'bg3_wa_dazed',
        effectName: 'Sersemledi (Dazed)',
        icon: '💫',
        duration: 1,
        floatingText: '💫 DAZED!',
        effects: { disadvantageOnAttacks: true }
      },
      description: 'Heavy bludgeoning blow: failed CON save Dazes the target for 1 round.'
    },
    hamstring_shot: {
      id: 'hamstring_shot',
      name: 'Hamstring Shot',
      englishName: 'Hamstring Shot',
      icon: '🏹',
      actionCost: 'action',
      cooldown: 'short_rest',
      targetType: 'single',
      deliveryType: 'projectile',
      onHitSave: {
        stat: 'CON',
        effectId: 'bg3_wa_hamstrung',
        effectName: 'Hamstrung',
        icon: '🦶',
        duration: 2,
        floatingText: '🦶 HAMSTRUNG!',
        effects: { movementMultiplier: 0.5 }
      },
      description: 'Ranged shot: failed CON save inflicts Hamstrung (halved speed) for 2 rounds.'
    }
  };

  const WEAPON_SUBTYPE_DEFAULT_ACTIONS = {
    longsword: ['lacerate', 'pommel_strike'],
    greatsword: ['cleave', 'lacerate', 'pommel_strike'],
    shortsword: ['piercing_strike'],
    dagger: ['piercing_strike'],
    rapier: ['piercing_strike'],
    scimitar: ['lacerate'],
    handaxe: ['lacerate'],
    battleaxe: ['cleave', 'lacerate'],
    greataxe: ['cleave', 'lacerate'],
    mace: ['concussive_smash'],
    warhammer: ['concussive_smash', 'topple'],
    maul: ['concussive_smash', 'topple'],
    quarterstaff: ['topple'],
    spear: ['piercing_strike'],
    halberd: ['cleave', 'lacerate'],
    shortbow: ['hamstring_shot'],
    longbow: ['hamstring_shot'],
    light_crossbow: ['piercing_strike'],
    heavy_crossbow: ['piercing_strike'],
    other: []
  };

  function deriveDefaultWeaponActionsClient(w = {}) {
    const sub = String(w.weaponSubtype || w.weapon_subtype || '').toLowerCase().trim();
    if (sub && Array.isArray(WEAPON_SUBTYPE_DEFAULT_ACTIONS[sub])) {
      return [...WEAPON_SUBTYPE_DEFAULT_ACTIONS[sub]];
    }
    if (w.category === 'ranged') return ['hamstring_shot'];
    const props = Array.isArray(w.properties) ? w.properties : [];
    if (props.includes('two_handed') && w.damageType === 'slashing') return ['cleave', 'lacerate'];
    if (w.damageType === 'slashing') return ['lacerate'];
    if (w.damageType === 'piercing') return ['piercing_strike'];
    if (w.damageType === 'bludgeoning') return ['concussive_smash'];
    return [];
  }

  function parseDiceStrClient(input) {
    const dice = {};
    let bonus = 0;
    const raw = String(input || '').trim();
    if (raw) {
      const tokens = raw.replace(/\s+/g, '').match(/[+-]?[^+-]+/g) || [];
      tokens.forEach(tok => {
        const m = tok.match(/^([+-]?)(\d*)d(\d+)$/i);
        if (m) {
          const sign = m[1] === '-' ? -1 : 1;
          const cnt = m[2] === '' ? 1 : parseInt(m[2], 10);
          const dk = `d${m[3]}`;
          const next = (dice[dk] || 0) + sign * (Number.isFinite(cnt) ? cnt : 0);
          if (next > 0) dice[dk] = next;
          else delete dice[dk];
        } else if (/^[+-]?\d+$/.test(tok)) {
          bonus += parseInt(tok, 10) || 0;
        }
      });
    }
    return { dice, bonus };
  }

  function formatDiceStrClient(dice, bonus = 0) {
    const order = ['d4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd100'];
    const keys = Object.keys(dice || {}).filter(k => Number(dice[k]) > 0)
      .sort((a, b) => (order.indexOf(a) - order.indexOf(b)));
    const parts = keys.map(k => `${dice[k]}${k}`);
    const b = parseInt(bonus, 10) || 0;
    if (b > 0) parts.push(parts.length ? `+${b}` : `${b}`);
    else if (b < 0) parts.push(`${b}`);
    return parts.join('');
  }

  function dmgTrClient(t = 'slashing') {
    const m = {
      slashing: 'Slashing', piercing: 'Piercing', bludgeoning: 'Bludgeoning', fire: 'Fire',
      cold: 'Cold', lightning: 'Lightning', thunder: 'Thunder', acid: 'Acid',
      poison: 'Poison', necrotic: 'Necrotic', radiant: 'Radiant', force: 'Force', psychic: 'Psychic'
    };
    return m[String(t || 'slashing').toLowerCase()] || t;
  }

  function weaponIconBySubtypeClient(w = {}) {
    const sub = String(w.weaponSubtype || w.weapon_subtype || '').toLowerCase();
    if (w.category === 'ranged' || sub.includes('bow')) return '🏹';
    if (sub === 'dagger' || sub === 'rapier' || sub === 'shortsword') return '🗡️';
    if (sub.includes('axe') || sub === 'halberd') return '🪓';
    if (sub === 'quarterstaff') return '🪄';
    if (sub === 'mace' || sub === 'warhammer' || sub === 'maul') return '🔨';
    if (sub === 'spear') return '🔱';
    return '⚔️';
  }

  function generateWeaponCombatActionsClient(entity = {}, itemsCatalog = null) {
    const src = (entity && typeof entity === 'object') ? entity : {};
    const catalog = Array.isArray(itemsCatalog) ? itemsCatalog : getBg3ItemsCatalog();
    const eff = calculateEffectiveStatsClient(src, catalog);
    const mods = eff.effectiveMods || { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };
    const profBonus = getBg3ProfBonus(src.level || 1);
    const equipped = eff.equippedBySlot || {};
    const rawUsed = src.used_weapon_actions ?? src.usedWeaponActions;
    const usedSet = new Set(
      Array.isArray(rawUsed) ? rawUsed.map(k => String(k || '').trim().toLowerCase()).filter(Boolean) : []
    );

    const mainItem = equipped.mainHand?.item_type === 'weapon' ? equipped.mainHand : null;
    const offItem = equipped.offHand?.item_type === 'weapon' ? equipped.offHand : null;
    const rangedItem = equipped.ranged?.item_type === 'weapon' ? equipped.ranged : null;

    const pickStat = (w, isThrown = false) => {
      if (!isThrown && w.category === 'ranged') return { stat: 'DEX', mod: mods.dex, reason: 'Menzilli (DEX)' };
      const props = Array.isArray(w.properties) ? w.properties : [];
      if (props.includes('finesse')) {
        if (mods.dex >= mods.str) return { stat: 'DEX', mod: mods.dex, reason: 'Finesse (DEX)' };
        return { stat: 'STR', mod: mods.str, reason: 'Finesse (STR)' };
      }
      return { stat: 'STR', mod: mods.str, reason: isThrown ? 'Thrown (STR)' : 'Melee (STR)' };
    };

    const buildPools = (w, { diceStr, dmgBonus, dmgType, ignoreExtra = false }) => {
      const parsed = parseDiceStrClient(diceStr || '1d6');
      const extra = !ignoreExtra && Array.isArray(w.extraDamage) ? w.extraDamage : [];
      const buildEx = (ex) => {
        if (!ex || (!ex.dice && !ex.bonus)) return { dice: {}, bonus: 0, damageType: 'fire' };
        const pe = parseDiceStrClient(ex.dice || '');
        return { dice: pe.dice, bonus: (Number(pe.bonus) || 0) + (Number(ex.bonus) || 0), damageType: ex.type || 'fire' };
      };
      return {
        phys: { dice: parsed.dice, bonus: (Number(dmgBonus) || 0) + (Number(parsed.bonus) || 0), damageType: dmgType || w.damageType || 'slashing' },
        elem1: buildEx(extra[0]),
        elem2: buildEx(extra[1])
      };
    };

    const buildFormulaText = (pools, note = '') => {
      const parts = [];
      if (pools.phys) {
        const dp = formatDiceStrClient(pools.phys.dice, pools.phys.bonus) || '0';
        parts.push(`${dp} ${dmgTrClient(pools.phys.damageType)}${note ? ` (${note})` : ''}`);
      }
      [pools.elem1, pools.elem2].forEach(p => {
        if (p && (Object.keys(p.dice || {}).length > 0 || p.bonus)) {
          parts.push(`${formatDiceStrClient(p.dice, p.bonus)} ${dmgTrClient(p.damageType)}`);
        }
      });
      return parts.join(' + ');
    };

    const buildObj = ({
      id, name, slot, item, w, statPick, isOffHandAttack = false, isThrown = false,
      isVersatileActive = false, diceStr, dmgBonus, dmgType, ignoreExtra = false,
      actionCost = 'action', deliveryType = 'melee', targetType = 'single', aoeShape = 'circle',
      aoeRadius = 1, maxTargets = 1, excludeAttacker = false, damageMultiplier = 1,
      rangeNormal = 1, rangeLong = 1, weaponActionKey = null, onHitSave = null, iconEmoji = null, description = ''
    }) => {
      const enchant = Number(w.enchantBonus) || 0;
      const ae = typeof window !== 'undefined' ? window.WebDndActionEconomy : null;
      const normCost = ae ? ae.normalizeActionCost(actionCost) : (actionCost === 'bonus' ? 'bonus_action' : (actionCost || 'action'));
      const costLabel = ae ? ae.getActionCostLabel(normCost) : (normCost === 'bonus_action' ? 'Bonus Action' : (normCost === 'reaction' ? 'Reaction' : (normCost === 'free' ? 'Free' : 'Action')));
      const attackBonusTotal = statPick.mod + profBonus + enchant;
      const pools = buildPools(w, { diceStr, dmgBonus, dmgType, ignoreExtra });
      const dmgText = buildFormulaText(
        pools,
        isVersatileActive ? 'Two-Handed / Versatile Active' : (isOffHandAttack ? 'Off-Hand • No Stat Mod to Damage' : '')
      );
      const props = Array.isArray(w.properties) ? [...w.properties] : [];
      const slotMap = { mainHand: 'Main Hand', offHand: 'Off-Hand', ranged: 'Ranged', unarmed: 'Unarmed' };
      const isCooldown = Boolean(weaponActionKey && usedSet.has(weaponActionKey));
      const saveDcVal = onHitSave ? (8 + profBonus + statPick.mod) : null;
      const resolvedSave = onHitSave ? { ...onHitSave, dc: saveDcVal } : null;
      const rangeText = deliveryType === 'projectile'
        ? `${rangeNormal} / ${rangeLong} Cells${rangeLong > rangeNormal ? ` (${rangeNormal}+ Cells Disadvantage)` : ''}`
        : (targetType === 'aoe'
          ? `Cone ${aoeRadius} Cells (Max ${maxTargets} Targets)`
          : `${rangeNormal} Cells${props.includes('reach') ? ' (Reach)' : ''}`);

      return {
        id,
        name,
        englishName: name,
        description: description || item?.description || dmgText,
        category: 'weapon',
        actionNature: 'damage',
        attackType: 'physical',
        attackMode: 'attack_roll',
        deliveryType,
        targetType,
        aoeShape,
        aoeRadius,
        maxTargets,
        allowDuplicateTargets: false,
        excludeAttacker,
        stat: statPick.stat,
        statReason: statPick.reason,
        enchantBonus: enchant,
        proficiencyBonus: profBonus,
        attackBonusTotal,
        physicalDamageType: pools.phys.damageType,
        dicePools: pools,
        maxRangeCells: deliveryType === 'projectile' ? rangeLong : rangeNormal,
        rangeNormal,
        rangeLong,
        range: rangeNormal,
        isWeaponAutoAction: true,
        isWeaponAbility: Boolean(weaponActionKey),
        weaponActionKey: weaponActionKey || null,
        weaponSlot: slot,
        weaponItemId: item?.id || null,
        weaponName: item?.name || name,
        rarity: item?.rarity || 'common',
        iconUrl: item?.icon_url || null,
        iconEmoji: iconEmoji || weaponIconBySubtypeClient(w),
        actionCost: normCost,
        isOffHandAttack,
        isThrown,
        isVersatileActive,
        damageMultiplier,
        onHitSave: resolvedSave,
        isOnCooldown: isCooldown,
        weaponProperties: props,
        bg3TooltipMeta: {
          weaponName: item?.name || name,
          rarity: item?.rarity || 'common',
          slotLabel: slotMap[slot] || slot,
          actionCostLabel: costLabel,
          statLabel: `${statPick.stat} (${formatSignedMod(statPick.mod)}) • ${statPick.reason}`,
          attackBonus: attackBonusTotal,
          attackBonusText: `${formatSignedMod(attackBonusTotal)} to Hit (1d20 + ${statPick.stat}${profBonus ? ` + Prof +${profBonus}` : ''}${enchant ? ` + Enh +${enchant}` : ''})`,
          damageFormulaText: dmgText,
          rangeText,
          properties: props,
          saveDcText: resolvedSave ? `${resolvedSave.stat} Save DC ${saveDcVal} → ${resolvedSave.effectName}` : null,
          cooldownText: weaponActionKey ? (isCooldown ? '🔒 Used (Short Rest Required)' : '⏳ Once per Short Rest') : null
        }
      };
    };

    const actions = [];
    const abilityQueue = [];

    if (mainItem && mainItem.weapon_data) {
      const w = mainItem.weapon_data;
      const props = Array.isArray(w.properties) ? w.properties : [];
      const statPick = pickStat(w, false);
      const enchant = Number(w.enchantBonus) || 0;
      const isVersatileActive = Boolean(props.includes('versatile') && w.versatileDice && !equipped.offHand);
      const activeDice = isVersatileActive ? w.versatileDice : (w.damageDice || '1d8');
      const hasReach = props.includes('reach');
      const meleeRange = hasReach ? 2 : Math.max(1, Number(w.rangeNormal) || 1);

      actions.push(buildObj({
        id: 'bg3_auto_mainhand',
        name: mainItem.name,
        slot: 'mainHand',
        item: mainItem,
        w,
        statPick,
        isVersatileActive,
        diceStr: activeDice,
        dmgBonus: statPick.mod + enchant,
        dmgType: w.damageType || 'slashing',
        deliveryType: w.category === 'ranged' ? 'projectile' : 'melee',
        rangeNormal: meleeRange,
        rangeLong: w.category === 'ranged' ? Math.max(meleeRange, Number(w.rangeLong) || 16) : meleeRange,
        description: `Main-hand attack with ${mainItem.name}.${isVersatileActive ? ' (Two-handed Versatile active!)' : ''}`
      }));

      if (props.includes('thrown')) {
        const tNorm = Number(w.rangeNormal) > 1 ? Number(w.rangeNormal) : 4;
        const tLong = Number(w.rangeLong) > tNorm ? Number(w.rangeLong) : Math.max(tNorm * 3, 12);
        const thrownPick = pickStat(w, true);
        actions.push(buildObj({
          id: 'bg3_auto_throw_main',
          name: `Throw: ${mainItem.name}`,
          slot: 'mainHand',
          item: mainItem,
          w,
          statPick: thrownPick,
          isThrown: true,
          diceStr: w.damageDice || '1d4',
          dmgBonus: thrownPick.mod + enchant,
          dmgType: w.damageType || 'piercing',
          deliveryType: 'projectile',
          rangeNormal: tNorm,
          rangeLong: tLong,
          iconEmoji: '🎯',
          description: `Throw ${mainItem.name} at target (${tNorm}/${tLong} Cells).`
        }));
      }

      const wActions = Array.isArray(w.weaponActions) ? w.weaponActions : deriveDefaultWeaponActionsClient(w);
      wActions.forEach(ak => {
        abilityQueue.push({ actionKey: ak, slot: 'mainHand', item: mainItem, w, statPick, isVersatileActive, hasReach, meleeRange });
      });
    } else {
      const unarmedDmg = Math.max(0, 1 + mods.str);
      actions.push({
        id: 'bg3_auto_unarmed',
        name: 'Unarmed Strike',
        englishName: 'Unarmed Strike',
        description: `Unarmed melee strike: 1 + STR (${unarmedDmg}) Bludgeoning damage.`,
        category: 'weapon',
        actionNature: 'damage',
        attackType: 'physical',
        attackMode: 'attack_roll',
        deliveryType: 'melee',
        targetType: 'single',
        aoeShape: 'circle',
        aoeRadius: 1,
        maxTargets: 1,
        allowDuplicateTargets: false,
        excludeAttacker: false,
        stat: 'STR',
        statReason: 'Unarmed (STR)',
        enchantBonus: 0,
        proficiencyBonus: profBonus,
        attackBonusTotal: mods.str + profBonus,
        physicalDamageType: 'bludgeoning',
        dicePools: {
          phys: { dice: {}, bonus: unarmedDmg, damageType: 'bludgeoning' },
          elem1: { dice: {}, bonus: 0, damageType: 'fire' },
          elem2: { dice: {}, bonus: 0, damageType: 'cold' }
        },
        maxRangeCells: 1,
        rangeNormal: 1,
        rangeLong: 1,
        range: 1,
        isWeaponAutoAction: true,
        isWeaponAbility: false,
        weaponActionKey: null,
        weaponSlot: 'unarmed',
        weaponItemId: null,
        weaponName: 'Unarmed Strike',
        rarity: 'common',
        iconUrl: null,
        iconEmoji: '👊',
        actionCost: 'action',
        isOffHandAttack: false,
        isThrown: false,
        isVersatileActive: false,
        damageMultiplier: 1,
        onHitSave: null,
        isOnCooldown: false,
        weaponProperties: [],
        bg3TooltipMeta: {
          weaponName: 'Unarmed Strike',
          rarity: 'common',
          slotLabel: 'Unarmed',
          actionCostLabel: 'Action',
          statLabel: `STR (${formatSignedMod(mods.str)})`,
          attackBonus: mods.str + profBonus,
          attackBonusText: `${formatSignedMod(mods.str + profBonus)} to Hit`,
          damageFormulaText: `${unarmedDmg} Ezici (1 + STR ${formatSignedMod(mods.str)})`,
          rangeText: '1 Cell',
          properties: [],
          saveDcText: null,
          cooldownText: null
        }
      });
    }

    if (offItem && offItem.weapon_data) {
      const w = offItem.weapon_data;
      const props = Array.isArray(w.properties) ? w.properties : [];
      const statPick = pickStat(w, false);
      const enchant = Number(w.enchantBonus) || 0;
      const offHandDmgBonus = Math.min(0, statPick.mod) + enchant;
      const hasReach = props.includes('reach');
      const meleeRange = hasReach ? 2 : Math.max(1, Number(w.rangeNormal) || 1);

      actions.push(buildObj({
        id: 'bg3_auto_offhand',
        name: `Yan El: ${offItem.name}`,
        slot: 'offHand',
        item: offItem,
        w,
        statPick,
        isOffHandAttack: true,
        diceStr: w.damageDice || '1d4',
        dmgBonus: offHandDmgBonus,
        dmgType: w.damageType || 'piercing',
        actionCost: 'bonus_action',
        deliveryType: 'melee',
        rangeNormal: meleeRange,
        rangeLong: meleeRange,
        description: `Bonus Action off-hand strike (no stat mod added to damage; ${enchant ? `+${enchant} Enh` : 'dice only'}).`
      }));

      if (props.includes('thrown')) {
        const tNorm = Number(w.rangeNormal) > 1 ? Number(w.rangeNormal) : 4;
        const tLong = Number(w.rangeLong) > tNorm ? Number(w.rangeLong) : Math.max(tNorm * 3, 12);
        const thrownPick = pickStat(w, true);
        actions.push(buildObj({
          id: 'bg3_auto_throw_off',
          name: `Off-Hand Throw: ${offItem.name}`,
          slot: 'offHand',
          item: offItem,
          w,
          statPick: thrownPick,
          isOffHandAttack: true,
          isThrown: true,
          diceStr: w.damageDice || '1d4',
          dmgBonus: Math.min(0, thrownPick.mod) + enchant,
          dmgType: w.damageType || 'piercing',
          actionCost: 'bonus_action',
          deliveryType: 'projectile',
          rangeNormal: tNorm,
          rangeLong: tLong,
          iconEmoji: '🎯',
          description: `Throw off-hand weapon as Bonus Action (${tNorm}/${tLong} Cells).`
        }));
      }

      const wActions = Array.isArray(w.weaponActions) ? w.weaponActions : deriveDefaultWeaponActionsClient(w);
      wActions.forEach(ak => {
        abilityQueue.push({ actionKey: ak, slot: 'offHand', item: offItem, w, statPick, isVersatileActive: false, hasReach, meleeRange });
      });
    }

    if (rangedItem && rangedItem.weapon_data) {
      const w = rangedItem.weapon_data;
      const statPick = pickStat({ ...w, category: 'ranged' }, false);
      const enchant = Number(w.enchantBonus) || 0;
      const rNorm = Math.max(1, Number(w.rangeNormal) || 16);
      const rLong = Math.max(rNorm, Number(w.rangeLong) || 64);

      actions.push(buildObj({
        id: 'bg3_auto_ranged',
        name: rangedItem.name,
        slot: 'ranged',
        item: rangedItem,
        w,
        statPick,
        diceStr: w.damageDice || '1d6',
        dmgBonus: statPick.mod + enchant,
        dmgType: w.damageType || 'piercing',
        deliveryType: 'projectile',
        rangeNormal: rNorm,
        rangeLong: rLong,
        iconEmoji: '🏹',
        description: `Ranged attack with ${rangedItem.name} (${rNorm}/${rLong} Cells, DEX).`
      }));

      const wActions = Array.isArray(w.weaponActions) ? w.weaponActions : deriveDefaultWeaponActionsClient(w);
      wActions.forEach(ak => {
        abilityQueue.push({ actionKey: ak, slot: 'ranged', item: rangedItem, w, statPick, isVersatileActive: false, hasReach: false, meleeRange: rNorm, rangeLong: rLong });
      });
    }

    const seenKeys = new Set();
    abilityQueue.forEach(({ actionKey, slot, item, w, statPick, isVersatileActive, hasReach, meleeRange, rangeLong }) => {
      const regDef = WEAPON_ACTIONS_REGISTRY[actionKey];
      if (!regDef || seenKeys.has(actionKey)) return;
      seenKeys.add(actionKey);

      const enchant = Number(w.enchantBonus) || 0;
      const activeDice = regDef.overrideDice
        ? regDef.overrideDice
        : (isVersatileActive && w.versatileDice ? w.versatileDice : (w.damageDice || '1d8'));
      const delivery = regDef.deliveryType || (slot === 'ranged' ? 'projectile' : 'melee');
      const rNorm = meleeRange || (slot === 'ranged' ? 16 : 1);
      const rLong = rangeLong || (slot === 'ranged' ? 64 : rNorm);
      const coneRadius = regDef.targetType === 'aoe'
        ? (hasReach ? (Number(regDef.aoeRadius) || 2) + 0.5 : (Number(regDef.aoeRadius) || 2))
        : 1;

      actions.push(buildObj({
        id: `bg3_wa_${actionKey}_${slot}`,
        name: regDef.name,
        slot,
        item,
        w,
        statPick,
        isOffHandAttack: false,
        isVersatileActive: !regDef.overrideDice && isVersatileActive,
        diceStr: activeDice,
        dmgBonus: statPick.mod + enchant,
        dmgType: regDef.overrideDamageType || w.damageType || 'slashing',
        ignoreExtra: Boolean(regDef.ignoreExtraDamage),
        actionCost: regDef.actionCost || 'action',
        deliveryType: delivery,
        targetType: regDef.targetType || 'single',
        aoeShape: regDef.aoeShape || 'circle',
        aoeRadius: coneRadius,
        maxTargets: regDef.maxTargets || 1,
        excludeAttacker: Boolean(regDef.excludeAttacker),
        damageMultiplier: regDef.damageMultiplier ?? 1,
        rangeNormal: rNorm,
        rangeLong: rLong,
        weaponActionKey: actionKey,
        onHitSave: regDef.onHitSave || null,
        iconEmoji: regDef.icon,
        description: regDef.description
      }));
    });

    return actions;
  }

  window.__bg3UiHelpers = {
    BG3_CANONICAL_DAMAGE_TYPES: DAMAGE_TYPES.map(d => d.key),
    BG3_EQUIPMENT_SLOTS: EQUIPMENT_SLOTS,
    BG3_WEAPON_SUBTYPES,
    WEAPON_ACTIONS_REGISTRY,
    WEAPON_SUBTYPE_DEFAULT_ACTIONS,
    deriveDefaultWeaponActions: deriveDefaultWeaponActionsClient,
    BG3_SLOT_LABELS: SLOT_LABELS,
    BG3_RARITY_LABELS: RARITY_LABELS,
    getBg3Mod,
    formatSignedMod,
    getBg3ProfBonus,
    renderBg3DefenseGrid,
    readBg3DefenseGrid,
    readSaveProficiencies,
    writeSaveProficiencies,
    updateBg3StatBadgesAndPreview,
    wireBg3StatInputsAndPreview,
    syncCellSizePills,
    setBg3ItemsCatalog,
    getBg3ItemsCatalog,
    setAllowPlayerStarterCatalog,
    getAllowPlayerStarterCatalog,
    createEmptyEquipment: createEmptyEquipmentClient,
    normalizeInventory: normalizeInventoryClient,
    normalizeEquipment: normalizeEquipmentClient,
    getAllowedSlotsForItem: getAllowedSlotsForItemClient,
    addBg3ItemToInventory: addBg3ItemToInventoryClient,
    removeBg3ItemFromInventory: removeBg3ItemFromInventoryClient,
    unequipBg3Slot: unequipBg3SlotClient,
    equipBg3Item: equipBg3ItemClient,
    calculateEffectiveStats: calculateEffectiveStatsClient,
    normalizeAcOverride: normalizeAcOverrideClient,
    generateWeaponCombatActions: generateWeaponCombatActionsClient,
    formatItemShortSpec,
    mountBg3InventoryWidget
  };

  // ============================================================
  // BİRLEŞİK KÖŞE TOAST YÖNETİCİSİ (Max 3 ince satır, gruplama & otomatik kapanış)
  // ============================================================
  function createWebDndToastManager() {
    let queue = [];
    const timers = new Map();

    function getStackEl() {
      let el = document.getElementById('webdnd-toast-stack');
      if (!el && typeof document !== 'undefined') {
        const host = document.getElementById('game-map') || document.body;
        if (!host) return null;
        el = document.createElement('div');
        el.id = 'webdnd-toast-stack';
        el.className = 'webdnd-toast-stack';
        host.appendChild(el);
      }
      return el;
    }

    function dismiss(id) {
      if (!id) return;
      if (timers.has(id)) {
        clearTimeout(timers.get(id));
        timers.delete(id);
      }
      queue = queue.filter(item => item.id !== id);
      render();
    }

    function render() {
      const stackEl = getStackEl();
      if (!stackEl) return;
      const now = Date.now();
      queue = queue.filter(it => !it.expiresAt || it.expiresAt > now);
      stackEl.innerHTML = '';
      queue.forEach(item => {
        const row = document.createElement('div');
        row.className = `webdnd-toast is-${item.variant || 'info'}`;
        row.dataset.toastId = item.id;

        const body = document.createElement('div');
        body.className = 'webdnd-toast-body';
        if (item.html) body.innerHTML = item.message;
        else body.textContent = item.message;
        row.appendChild(body);

        if (item.count > 1) {
          const badge = document.createElement('span');
          badge.className = 'webdnd-toast-count';
          badge.textContent = `×${item.count}`;
          row.appendChild(badge);
        }

        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'webdnd-toast-close';
        closeBtn.setAttribute('aria-label', 'Close');
        closeBtn.textContent = '×';
        closeBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          dismiss(item.id);
        });
        row.appendChild(closeBtn);
        stackEl.appendChild(row);
      });
    }

    function show(message, opts = {}) {
      if (!message) return null;
      const uiH = window.WebDndUiHelpers;
      const category = opts.category || 'info';
      if (uiH?.shouldSuppressRoutineCombatToast?.(category)) {
        return null;
      }
      const variant = opts.variant || (opts.isError ? 'error' : 'info');
      const durationMs = Number.isFinite(Number(opts.durationMs))
        ? Math.max(800, Number(opts.durationMs))
        : (variant === 'error' ? 3800 : 2800);

      if (uiH?.enqueueToastState) {
        const res = uiH.enqueueToastState(queue, {
          message,
          html: Boolean(opts.html),
          variant,
          groupKey: opts.groupKey || null,
          durationMs
        }, { maxVisible: 3, defaultDurationMs: 2800 });
        queue = res.nextQueue;
        (res.droppedIds || []).forEach(did => {
          if (timers.has(did)) {
            clearTimeout(timers.get(did));
            timers.delete(did);
          }
        });
        const activeId = res.toast.id;
        if (timers.has(activeId)) clearTimeout(timers.get(activeId));
        timers.set(activeId, setTimeout(() => dismiss(activeId), durationMs));
        render();
        return activeId;
      }

      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      queue.push({ id, message, html: Boolean(opts.html), variant, count: 1, expiresAt: Date.now() + durationMs });
      while (queue.length > 3) {
        const old = queue.shift();
        if (old && timers.has(old.id)) {
          clearTimeout(timers.get(old.id));
          timers.delete(old.id);
        }
      }
      timers.set(id, setTimeout(() => dismiss(id), durationMs));
      render();
      return id;
    }

    return { show, dismiss, clear: () => { queue = []; timers.forEach(t => clearTimeout(t)); timers.clear(); render(); } };
  }

  if (typeof window !== 'undefined' && !window.__webdnd_toast) {
    window.__webdnd_toast = createWebDndToastManager();
  }
})();


