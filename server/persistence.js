const { applyRestoredMapState, clampNumber } = require('../lib/game-rules');
const { normalizeFogState } = require('../lib/fog-visibility');
const { deduplicateSurfacesById } = require('../lib/surfaces');
const { MAX_DRAW_HISTORY, MAP_STATE_ID, isValidUrl, truncateStr } = require('./state');

/**
 * Harita preset'ini güvenli biçimde normalize eder.
 */
function normalizeSavedMapRecord(raw = {}) {
  const src = (raw && typeof raw === 'object') ? raw : {};
  const walls = Array.isArray(src.walls) ? src.walls : [];
  const interiors = Array.isArray(src.interiors) ? src.interiors : [];
  const rawGridSettings = (src.grid_settings || src.gridSettings) && typeof (src.grid_settings || src.gridSettings) === 'object'
    ? (src.grid_settings || src.gridSettings)
    : {};
  const rawElevationZones = Array.isArray(src.elevationZones)
    ? src.elevationZones
    : (Array.isArray(src.elevation_zones)
      ? src.elevation_zones
      : (Array.isArray(rawGridSettings._elevationZones) ? rawGridSettings._elevationZones : []));
  const refW = clampNumber(src.ref_width ?? src.refWidth ?? 2000, 200, 10000) || 2000;
  const refH = clampNumber(src.ref_height ?? src.refHeight ?? 1500, 200, 10000) || 1500;
  const normFog = normalizeFogState({
    enabled: Boolean(src.fog_enabled ?? src.fogEnabled),
    walls,
    interiors,
    elevationZones: rawElevationZones,
    refWidth: refW,
    refHeight: refH
  }, refW, refH);

  const rawSurfaces = [
    ...(Array.isArray(rawGridSettings._surfaces) ? rawGridSettings._surfaces : []),
    ...(Array.isArray(src.surfaces) ? src.surfaces : [])
  ];
  const dedupedSurfaces = deduplicateSurfacesById(rawSurfaces);

  const bgRaw = String(src.background_url ?? src.backgroundUrl ?? '').trim();
  const safeBg = bgRaw && (isValidUrl(bgRaw) || bgRaw.startsWith('/')) ? bgRaw : '';
  const mergedGridSettings = {
    ...rawGridSettings,
    _elevationZones: normFog.elevationZones,
    _surfaces: dedupedSurfaces
  };

  return {
    id: truncateStr(String(src.id || (`map_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`)), 80),
    name: truncateStr(String(src.name || 'İsimsiz Harita').trim(), 80) || 'İsimsiz Harita',
    background_url: safeBg,
    grid_settings: mergedGridSettings,
    walls: normFog.walls,
    interiors: normFog.interiors,
    elevationZones: normFog.elevationZones,
    surfaces: dedupedSurfaces,
    fog_enabled: Boolean(src.fog_enabled ?? src.fogEnabled),
    ref_width: normFog.refWidth,
    ref_height: normFog.refHeight,
    created_at: src.created_at || new Date().toISOString(),
    updated_at: new Date().toISOString()
  };
}

/**
 * Harita durumunun (arka plan, grid, markerlar, çizim geçmişi, oyun modu, Fog of War)
 * ve kayıtlı harita kütüphanesinin Supabase yedekleme ve geri yükleme işlemlerini yönetir.
 */
function createPersistenceManager({ supabase, state, charPatchDebounceMs = 80 } = {}) {
  const knownMissingMapStateCols = new Set();
  let loggedMissingColsHint = false;
  let mapStateUsesDataColumn = false;
  let backupDebounceTimer = null;
  let backupDebounceWaiters = [];
  let backupInFlight = null;
  const pendingCharPatches = new Map();
  const inFlightCharWrites = new Map();
  const safeDebounceMs = Number.isFinite(Number(charPatchDebounceMs)) ? Math.max(0, Number(charPatchDebounceMs)) : 80;

  async function writeBg3CharacterPatchWithFallback(charId, patch) {
    if (!supabase || !charId || !patch || typeof patch !== 'object' || Object.keys(patch).length === 0) return;
    try {
      const { error } = await supabase.from('bg3_characters').update(patch).eq('id', charId);
      if (
        error &&
        /item_ability_uses|column|schema cache/i.test(String(error.message || '')) &&
        Object.prototype.hasOwnProperty.call(patch, 'item_ability_uses')
      ) {
        const { item_ability_uses, ...fallbackPatch } = patch;
        if (Object.keys(fallbackPatch).length > 0) {
          const retry = await supabase.from('bg3_characters').update(fallbackPatch).eq('id', charId);
          if (retry && retry.error) {
            console.warn('[Supabase Async] bg3_characters fallback yazma uyarısı:', retry.error.message);
          }
        }
      } else if (error) {
        console.warn('[Supabase Async] bg3_characters yazma uyarısı:', error.message);
      }
    } catch (err) {
      console.warn('[Supabase Async] bg3_characters yazma istisnası:', err?.message || err);
    }
  }

  function flushSingleBg3CharPatch(charKey) {
    const entry = pendingCharPatches.get(charKey);
    if (!entry) return Promise.resolve();
    if (entry.timer) {
      clearTimeout(entry.timer);
      entry.timer = null;
    }
    const patch = entry.patch;
    const waiters = entry.waiters.splice(0, entry.waiters.length);
    pendingCharPatches.delete(charKey);

    const prevFlight = inFlightCharWrites.get(charKey) || Promise.resolve();
    const run = prevFlight
      .then(() => writeBg3CharacterPatchWithFallback(charKey, patch))
      .catch((err) => {
        console.warn('[Supabase Async] bg3_characters kuyruk uyarısı:', err?.message || err);
      })
      .finally(() => {
        if (inFlightCharWrites.get(charKey) === run) {
          inFlightCharWrites.delete(charKey);
        }
        waiters.forEach(fn => { try { fn(); } catch (_) {} });
      });
    inFlightCharWrites.set(charKey, run);
    return run;
  }

  function queueBg3CharacterUpdate(charId, patch, options = {}) {
    if (!supabase || !charId || !patch || typeof patch !== 'object') return { queued: false };
    const cleanPatch = {};
    for (const [k, v] of Object.entries(patch)) {
      if (v !== undefined) cleanPatch[k] = v;
    }
    if (Object.keys(cleanPatch).length === 0) return { queued: false };

    const charKey = String(charId);
    let entry = pendingCharPatches.get(charKey);
    if (!entry) {
      entry = { patch: {}, timer: null, waiters: [] };
      pendingCharPatches.set(charKey, entry);
    }
    Object.assign(entry.patch, cleanPatch);

    if (entry.timer) {
      clearTimeout(entry.timer);
      entry.timer = null;
    }

    const delayMs = Number.isFinite(Number(options?.delayMs))
      ? Math.max(0, Number(options.delayMs))
      : safeDebounceMs;

    entry.timer = setTimeout(() => {
      flushSingleBg3CharPatch(charKey);
    }, delayMs);
    if (typeof entry.timer.unref === 'function') {
      entry.timer.unref();
    }
    return { queued: true, charId: charKey };
  }

  async function flushBg3CharacterUpdates() {
    const pendingKeys = Array.from(pendingCharPatches.keys());
    const flushes = pendingKeys.map(k => flushSingleBg3CharPatch(k));
    const activeFlights = Array.from(inFlightCharWrites.values());
    await Promise.all([...flushes, ...activeFlights]);
  }

  function buildMapStateSnapshot() {
    return {
      current_map: typeof state.mapBgUrl !== 'undefined' ? state.mapBgUrl : '',
      grid_data: typeof state.mapGridSettings !== 'undefined' ? state.mapGridSettings : null,
      fog_data: state.fogState ? normalizeFogState(state.fogState) : null,
      fog_uncovered: null,
      markers: typeof state.markers !== 'undefined' ? state.markers : {},
      draw_history: Array.isArray(state.drawHistory) ? state.drawHistory.slice(-MAX_DRAW_HISTORY) : [],
      game_mode: state.currentGameMode,
      updated_at: new Date().toISOString()
    };
  }

  async function executeBackupMapStateNow() {
    if (!supabase) return;
    if (backupInFlight) return backupInFlight;

    backupInFlight = (async () => {
      try {
        const optionalCols = [
          'current_map',
          'fog_uncovered',
          'draw_history',
          'game_mode',
          'grid_data',
          'fog_data',
          'markers',
          'updated_at'
        ];
        const fullSnapshot = buildMapStateSnapshot();
        const activePayload = { id: MAP_STATE_ID, ...fullSnapshot };
        knownMissingMapStateCols.forEach(col => {
          delete activePayload[col];
        });
        if (mapStateUsesDataColumn) {
          activePayload.data = fullSnapshot;
        }

        let { error } = await supabase.from('map_state').upsert(activePayload);

        let guard = 0;
        const maxRetries = optionalCols.length + 3;
        while (error && error.message && guard < maxRetries) {
          guard++;
          const errMsg = error.message;
          const isDataNotNull = /(?:column\s+["']?data["']?.*not-null|null value in column ["']?data["']?)/i.test(errMsg);

          if (isDataNotNull) {
            mapStateUsesDataColumn = true;
            activePayload.data = fullSnapshot;
            const retry = await supabase.from('map_state').upsert(activePayload);
            error = retry.error;
            continue;
          }

          if (!/column/i.test(errMsg)) break;

          if (
            'data' in activePayload &&
            /(?:['"]data['"]\s+column|column\s+["']?data["']?\s+.*does not exist)/i.test(errMsg)
          ) {
            mapStateUsesDataColumn = false;
            delete activePayload.data;
            const retry = await supabase.from('map_state').upsert(activePayload);
            error = retry.error;
            continue;
          }

          const quotedMatch = errMsg.match(/['"]([a-zA-Z0-9_]+)['"]\s+column/i);
          const matchedCol = quotedMatch && optionalCols.includes(quotedMatch[1])
            ? quotedMatch[1]
            : optionalCols.find(col => col in activePayload && errMsg.includes(col));

          const colToDrop = matchedCol || optionalCols.find(col => col in activePayload);
          if (!colToDrop) break;

          knownMissingMapStateCols.add(colToDrop);
          delete activePayload[colToDrop];
          if (!loggedMissingColsHint) {
            loggedMissingColsHint = true;
            console.warn('[Supabase] map_state tablosunda eksik sütunlar tespit edildi; bu oturumda otomatik uyarlanıyor (scripts/supabase_bg3_map_state_fix.sql çalıştırın).');
          }

          if (!('data' in activePayload) && optionalCols.every(col => !(col in activePayload))) {
            mapStateUsesDataColumn = true;
            activePayload.data = fullSnapshot;
          }

          const retry = await supabase.from('map_state').upsert(activePayload);
          error = retry.error;
        }

        if (error) {
          if (error.code !== 'PGRST116' && error.code !== 'PGRST205') {
            console.error('Harita durumu yedeklenirken Supabase hatası:', error.message);
          } else if (error.code === 'PGRST205') {
            console.log('map_state tablosu henüz veritabanında oluşturulmamış.');
          }
        } else {
          console.log(`Map durumu yedeklendi (Slot #${MAP_STATE_ID}).`);
        }
      } catch (err) {
        console.error('Harita durumu yedeklenirken beklenmeyen hata:', err.message);
      } finally {
        backupInFlight = null;
      }
    })();

    return backupInFlight;
  }

  function backupMapState(options = {}) {
    if (!supabase) return Promise.resolve();
    const immediate = Boolean(options && options.immediate);
    const delayMs = Number.isFinite(Number(options?.delayMs)) ? Math.max(0, Number(options.delayMs)) : 2500;

    if (immediate || delayMs === 0) {
      if (backupDebounceTimer) {
        clearTimeout(backupDebounceTimer);
        backupDebounceTimer = null;
      }
      const waiters = backupDebounceWaiters.splice(0, backupDebounceWaiters.length);
      return executeBackupMapStateNow().finally(() => {
        waiters.forEach(resolve => resolve());
      });
    }

    if (backupDebounceTimer) {
      clearTimeout(backupDebounceTimer);
    }
    return new Promise((resolve) => {
      backupDebounceWaiters.push(resolve);
      backupDebounceTimer = setTimeout(() => {
        backupDebounceTimer = null;
        const waiters = backupDebounceWaiters.splice(0, backupDebounceWaiters.length);
        executeBackupMapStateNow().finally(() => {
          waiters.forEach(fn => fn());
        });
      }, delayMs);
      if (typeof backupDebounceTimer.unref === 'function') {
        backupDebounceTimer.unref();
      }
    });
  }

  function flushBackupMapState() {
    return backupMapState({ immediate: true });
  }

  async function restoreMapState() {
    if (!supabase) return;
    try {
      let { data, error } = await supabase
        .from('map_state')
        .select('*')
        .eq('id', MAP_STATE_ID)
        .single();

      if ((error && error.code === 'PGRST116') && MAP_STATE_ID !== 1) {
        console.log(`Harita Slotu #${MAP_STATE_ID} boş; başlangıç için Canlı Harita (Slot #1) durumu baz alınıyor...`);
        const fallback = await supabase
          .from('map_state')
          .select('*')
          .eq('id', 1)
          .single();
        data = fallback.data;
        error = fallback.error;
      }

      if (error) {
        if (error.code !== 'PGRST116' && error.code !== 'PGRST205') {
          console.error('Harita durumu yüklenirken Supabase hatası:', error.message);
        } else if (error.code === 'PGRST205') {
          console.log('map_state tablosu henüz veritabanında oluşturulmamış.');
        }
        return;
      }

      if (data) {
        const nested = (data.data && typeof data.data === 'object') ? data.data : null;
        const effectiveRow = nested
          ? {
              ...nested,
              ...Object.fromEntries(Object.entries(data).filter(([k, v]) => k !== 'data' && v !== null && v !== undefined))
            }
          : data;
        const restoredState = applyRestoredMapState(
          {
            mapBgUrl: state.mapBgUrl,
            mapGridSettings: state.mapGridSettings,
            markers: state.markers,
            drawHistory: state.drawHistory,
            currentGameMode: state.currentGameMode,
            fogState: state.fogState
          },
          effectiveRow,
          MAX_DRAW_HISTORY
        );
        state.mapBgUrl = restoredState.mapBgUrl;
        state.mapGridSettings = restoredState.mapGridSettings;
        state.drawHistory = restoredState.drawHistory;
        state.currentGameMode = restoredState.currentGameMode;
        if (effectiveRow.fog_data !== undefined && effectiveRow.fog_data !== null) {
          state.fogState = normalizeFogState(effectiveRow.fog_data);
        }
        console.log(`Map durumu başarıyla geri yüklendi (Aktif Slot: #${MAP_STATE_ID}).`);
      } else {
        console.log('Geri yüklenecek map durumu bulunamadı veya tablo boş.');
      }
    } catch (err) {
      console.error('Harita durumu geri yüklenirken beklenmeyen hata:', err.message);
    }
  }

  async function restoreSavedMaps() {
    if (!supabase) return Array.isArray(state.savedMaps) ? state.savedMaps : [];
    try {
      const { data, error } = await supabase
        .from('saved_maps')
        .select('*')
        .order('updated_at', { ascending: false });

      if (error) {
        if (error.code === 'PGRST205') {
          console.log('saved_maps tablosu henüz veritabanında oluşturulmamış (yerel/bellek modu aktif).');
        } else if (error.code !== 'PGRST116') {
          console.error('Kayıtlı haritalar yüklenirken Supabase hatası:', error.message);
        }
        return state.savedMaps || [];
      }

      state.savedMaps = Array.isArray(data) ? data.map(row => normalizeSavedMapRecord(row)) : [];
      console.log(`Toplam ${state.savedMaps.length} kayıtlı harita kütüphaneye yüklendi.`);
      return state.savedMaps;
    } catch (err) {
      console.error('Kayıtlı haritalar yüklenirken beklenmeyen hata:', err.message);
      return state.savedMaps || [];
    }
  }

  async function saveMapPresetRecord(rawMap) {
    const record = normalizeSavedMapRecord(rawMap);
    const list = Array.isArray(state.savedMaps) ? state.savedMaps : [];
    const idx = list.findIndex(m => m.id === record.id);
    if (idx >= 0) {
      record.created_at = list[idx].created_at || record.created_at;
      list[idx] = record;
    } else {
      list.unshift(record);
    }
    state.savedMaps = list;

    let savedToSupabase = false;
    let dbError = null;
    if (supabase) {
      try {
        const { elevationZones: _omitTopElev, ...dbRecord } = record;
        const { error } = await supabase.from('saved_maps').upsert(dbRecord);
        if (!error) {
          savedToSupabase = true;
        } else {
          dbError = error.message;
          if (error.code !== 'PGRST205') {
            console.error('Harita preset kaydetme Supabase hatası:', error.message);
          }
        }
      } catch (err) {
        dbError = err.message;
      }
    }

    return { record, savedToSupabase, dbError };
  }

  async function deleteMapPresetRecord(mapId) {
    const cleanId = truncateStr(String(mapId || ''), 80);
    if (!cleanId) return { deleted: false };
    state.savedMaps = (state.savedMaps || []).filter(m => m.id !== cleanId);

    if (supabase) {
      try {
        const { error } = await supabase.from('saved_maps').delete().eq('id', cleanId);
        if (error && error.code !== 'PGRST205') {
          console.error('Harita preset silme Supabase hatası:', error.message);
        }
      } catch (_) {}
    }

    return { deleted: true, id: cleanId };
  }

  return {
    backupMapState,
    flushBackupMapState,
    restoreMapState,
    restoreSavedMaps,
    saveMapPresetRecord,
    deleteMapPresetRecord,
    queueBg3CharacterUpdate,
    flushBg3CharacterUpdates
  };
}

module.exports = {
  createPersistenceManager,
  normalizeSavedMapRecord
};
