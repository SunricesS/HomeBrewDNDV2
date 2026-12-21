const { clampNumber, normalizeBg3SpellSlots } = require('../lib/game-rules');
const { normalizeFogState } = require('../lib/fog-visibility');

const MAX_DRAW_HISTORY = 10000;
const MAX_COMBAT_LOGS = 120;
const BACKUP_INTERVAL_MS = 30000;
const SESSION_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 saat
const MAP_STATE_ID = parseInt(process.env.MAP_STATE_ID, 10) || 1;
const DISABLE_AUTO_BACKUP = process.env.DISABLE_AUTO_BACKUP === 'true';

/**
 * Tüm sunucu modülleri arasında paylaşılan merkezi bellek-içi (in-memory) durum konteynerini oluşturur.
 */
function createServerState() {
  return {
    players: {},
    markers: {},
    sessionCache: {},
    combatLogs: [],
    mapBgUrl: '',
    drawHistory: [],
    // Fog of War & Duvar / İç Mekân durumu
    fogState: normalizeFogState({
      enabled: false,
      shareVision: true,
      walls: [],
      interiors: [],
      exploredPolygons: [],
      refWidth: 2000,
      refHeight: 1500
    }),
    savedMaps: [],
    mapGridSettings: {
      enabled: true,
      size: 50,
      thickness: 1,
      color: '#ffffff',
      opacity: 0.35,
      style: 'solid',
      snapToGrid: false,
      showCoordinates: false
    },
    customStatusPresets: [],
    attackPresets: [],
    tokenPresets: [],
    bg3Items: [],
    allowPlayerStarterCatalog: true,
    currentGameMode: 'gunes',
    combatState: {
      active: false,
      round: 1,
      currentTurnIndex: 0,
      strictRules: true,
      reactionMode: 'interactive',
      pendingReaction: null,
      combatants: []
    }
  };
}

/**
 * Soket kullanıcısının DM rolüne sahip olup olmadığını doğrular.
 */
function isDmSocket(state, socket) {
  return Boolean(socket && state.players[socket.id] && state.players[socket.id].role === 'dm');
}

/**
 * URL'nin geçerli bir http/https URL olup olmadığını kontrol eder.
 */
function isValidUrl(str) {
  if (!str || typeof str !== 'string') return false;
  try {
    const url = new URL(str);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * String'i belirli uzunluğa kırpar.
 */
function truncateStr(str, maxLen) {
  if (typeof str !== 'string') return '';
  return str.substring(0, maxLen);
}

/**
 * Büyü slotlarının 1..9 ({ max, current }) ve lvl1..lvl9 sayısal alanlarını normalize eder.
 */
function normalizeSpellSlots(raw) {
  return normalizeBg3SpellSlots(raw);
}

/**
 * Süresi dolmuş oturum önbelleği kayıtlarını temizler.
 */
function cleanupSessionCache(state) {
  const now = Date.now();
  for (const key of Object.keys(state.sessionCache)) {
    if (now - (state.sessionCache[key].cachedAt || 0) > SESSION_CACHE_TTL_MS) {
      delete state.sessionCache[key];
    }
  }
}

/**
 * Yeni BG3 karakter sistemi doğrudan `public.bg3_characters` tablosunu kullanır.
 * Eski `characters` tablosuna kesinlikle okuma/yazma yapılmaz.
 */
async function autoMigrateCharacterSpellSlots(_supabase) {
  return;
}

module.exports = {
  MAX_DRAW_HISTORY,
  MAX_COMBAT_LOGS,
  BACKUP_INTERVAL_MS,
  SESSION_CACHE_TTL_MS,
  MAP_STATE_ID,
  DISABLE_AUTO_BACKUP,
  createServerState,
  isDmSocket,
  isValidUrl,
  truncateStr,
  normalizeSpellSlots,
  cleanupSessionCache,
  autoMigrateCharacterSpellSlots
};
