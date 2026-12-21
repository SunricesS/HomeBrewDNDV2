const fs = require('fs');
const path = require('path');
const {
  clampNumber,
  mergeSeedPresets,
  normalizePresetTargeting,
  normalizePresetUpcast,
  normalizeBg3NpcRecord,
  buildBg3NpcDbPayload,
  DEFAULT_BG3_STARTER_ITEMS,
  normalizeBg3ItemRecord,
  buildBg3ItemDbPayload
} = require('../lib/game-rules');
const { normalizeActionCost } = require('../lib/action-economy');
const { getWikiSpellConditionSpec } = require('../lib/conditions');
const { inferPresetReactionKey } = require('../lib/reactions');
const { normalizeSkillEffects } = require('../lib/item-effects');
const {
  COMPREHENSIVE_STATUS_PRESETS,
  COMPREHENSIVE_TOKEN_PRESETS,
  COMPREHENSIVE_ATTACK_PRESETS
} = require('../data/bg3-presets');

const DEFAULT_STATUS_PRESETS = COMPREHENSIVE_STATUS_PRESETS;
const DEFAULT_ATTACK_PRESETS = COMPREHENSIVE_ATTACK_PRESETS.map(p => ({
  ...p,
  is_player_visible: p.is_player_visible !== false,
  requiresConcentration: Boolean(p.requiresConcentration),
  appliedConditions: Array.isArray(p.appliedConditions) ? p.appliedConditions : [],
  actionCost: normalizeActionCost(p.actionCost),
  reactionKey: p.reactionKey || p.reaction_key || inferPresetReactionKey(p) || null,
  ...normalizePresetTargeting(p),
  ...normalizePresetUpcast(p)
}));
const DEFAULT_TOKEN_PRESETS = COMPREHENSIVE_TOKEN_PRESETS.map(p => normalizeBg3NpcRecord(p));
const DEFAULT_BG3_ITEMS = DEFAULT_BG3_STARTER_ITEMS.map(it => normalizeBg3ItemRecord(it));
const DEFAULT_ATTACK_BY_ID = new Map(DEFAULT_ATTACK_PRESETS.map(p => [p.id, p]));

const PUBLIC_ICONS_DIR = path.join(__dirname, '..', 'public', 'icons');
const SPELLS_ICONS_DIR = path.join(PUBLIC_ICONS_DIR, 'spells');
const SPELL_ICON_FILES = new Set();
const SPELL_ICON_PREFIX_MAP = new Map();
try {
  if (fs.existsSync(SPELLS_ICONS_DIR)) {
    fs.readdirSync(SPELLS_ICONS_DIR).forEach(file => {
      SPELL_ICON_FILES.add(file);
      const basePrefix = file.replace(/_[A-Za-z0-9]{2,10}\.(?:avif|png|webp|jpe?g|svg)$/i, '').toLowerCase();
      if (basePrefix && !SPELL_ICON_PREFIX_MAP.has(basePrefix)) {
        SPELL_ICON_PREFIX_MAP.set(basePrefix, `/icons/spells/${file}`);
      }
    });
  }
} catch (_) {}

function resolveValidPresetIconUrl(iconUrl, presetId = null, defaultPreset = null) {
  const raw = String(iconUrl || '').trim();
  const defPreset = defaultPreset || (presetId ? DEFAULT_ATTACK_BY_ID.get(presetId) : null);

  const existsOnDisk = (relUrl) => {
    if (!relUrl || typeof relUrl !== 'string') return false;
    if (!relUrl.startsWith('/icons/')) return true;
    const sub = relUrl.slice('/icons/'.length);
    if (sub.startsWith('spells/') && !sub.slice('spells/'.length).includes('/')) {
      return SPELL_ICON_FILES.has(sub.slice('spells/'.length));
    }
    return fs.existsSync(path.join(PUBLIC_ICONS_DIR, sub));
  };

  if (!raw) {
    return defPreset?.iconUrl && existsOnDisk(defPreset.iconUrl) ? defPreset.iconUrl : '';
  }
  if (existsOnDisk(raw)) return raw;

  if (defPreset?.iconUrl && existsOnDisk(defPreset.iconUrl)) {
    return defPreset.iconUrl;
  }

  const fileName = path.posix.basename(raw);
  const strippedPrefix = fileName
    .replace(/_[A-Za-z0-9]{2,10}\.(?:avif|png|webp|jpe?g|svg)$/i, '')
    .replace(/\.(?:avif|png|webp|jpe?g|svg)$/i, '')
    .toLowerCase();
  if (strippedPrefix && SPELL_ICON_PREFIX_MAP.has(strippedPrefix)) {
    return SPELL_ICON_PREFIX_MAP.get(strippedPrefix);
  }

  return '';
}

function buildAttackPresetDbRecord(p) {
  const targeting = normalizePresetTargeting(p);
  const upcast = normalizePresetUpcast(p);
  const reactionKey = p.reactionKey || p.reaction_key || inferPresetReactionKey(p) || null;
  const normSkillEffects = normalizeSkillEffects(p.skillEffects || p.dicePools?._meta?.skillEffects || {});
  const isPlayerVisible = typeof p.is_player_visible === 'boolean'
    ? p.is_player_visible
    : (typeof p.isPlayerVisible === 'boolean' ? p.isPlayerVisible : true);
  return {
    id: p.id,
    name: p.name,
    stat: p.stat || 'STR',
    attack_type: p.attackType || 'spell',
    spell_level: upcast.baseSpellLevel,
    is_player_visible: isPlayerVisible,
    dice_pools: {
      ...(p.dicePools || { phys: {}, elem1: {}, elem2: {} }),
      _meta: {
        isPlayerVisible,
        physicalDamageType: p.physicalDamageType || 'slashing',
        englishName: p.englishName || '',
        turkishName: p.turkishName || '',
        school: p.school || '',
        iconUrl: p.iconUrl || '',
        saveStat: p.saveStat || '',
        autoHit: Boolean(p.autoHit),
        subNature: p.subNature || p.actionNature || 'damage',
        actionCost: normalizeActionCost(p.actionCost),
        reactionKey,
        requiresConcentration: Boolean(p.requiresConcentration),
        appliedConditions: Array.isArray(p.appliedConditions) ? p.appliedConditions : [],
        aoeShape: targeting.isAoe ? targeting.aoeShape : 'none',
        rangeCells: p.rangeCells || 12,
        cleanseTags: Array.isArray(p.cleanseTags) ? p.cleanseTags : [],
        reviveDead: Boolean(p.reviveDead),
        reduceMaxHp: Boolean(p.reduceMaxHp),
        spawnTerrainConfig: p.spawnTerrainConfig || null,
        spawnTokenConfig: p.spawnTokenConfig || null,
        ...(Object.keys(normSkillEffects).length > 0 ? { skillEffects: normSkillEffects } : {})
      },
      _aoe: {
        isAoe: targeting.isAoe,
        radius: targeting.aoeRadius,
        shape: targeting.aoeShape
      },
      _targeting: {
        targetType: targeting.targetType,
        maxTargets: targeting.maxTargets,
        allowDuplicateTargets: targeting.allowDuplicateTargets,
        aoeShape: targeting.aoeShape,
        aoeRadius: targeting.aoeRadius
      },
      _spellSlotConfig: {
        isSpell: upcast.isSpell,
        consumesSpellSlot: upcast.consumesSpellSlot,
        baseSpellLevel: upcast.baseSpellLevel,
        upcastScaling: upcast.upcastScaling,
        slotScaling: p.slotScaling || {}
      },
      _healConfig: {
        actionNature: p.actionNature || 'damage',
        healPool: p.healPool || null,
        healTarget: p.healTarget || 'self',
        lifestealPercent: p.lifestealPercent || 0
      },
      _delivery: {
        deliveryType: p.deliveryType || 'normal',
        dashWidth: p.dashWidth || 50,
        pushCells: p.pushCells || 0,
        pullCells: p.pullCells || 0
      }
    },
    status_effects_to_apply: Array.isArray(p.statusEffectsToApply) ? p.statusEffectsToApply : [],
    half_damage_on_miss: Boolean(p.halfDamageOnMiss),
    extra_damage: p.extraDamage || 0,
    attack_count: p.attackCount || 1,
    description: p.description || ''
  };
}

async function upsertAttackPresetSafe(supabase, presetObj) {
  if (!supabase || !presetObj) return { data: null, error: null };
  const dbRecord = buildAttackPresetDbRecord(presetObj);
  let { data, error } = await supabase.from('attack_presets').upsert(dbRecord);
  if (error && error.message && /is_player_visible|schema cache|column/i.test(error.message) && 'is_player_visible' in dbRecord) {
    const { is_player_visible, ...fallbackRecord } = dbRecord;
    console.warn('[Supabase] attack_presets "is_player_visible" sütunu şemada yok; scripts/supabase_bg3_spoiler_cleanup_migration.sql çalıştırın.');
    const retry = await supabase.from('attack_presets').upsert(fallbackRecord);
    data = retry.data;
    error = retry.error;
  }
  return { data, error };
}

/**
 * Attack, Status ve Token şablonlarının Supabase ile senkronizasyonunu yönetir.
 */
function createPresetsManager({ supabase, state }) {
  async function syncDefaultAttackPresetsToSupabase(presetsToSync) {
    if (!Array.isArray(presetsToSync) || presetsToSync.length === 0) return;
    try {
      const records = presetsToSync.map(buildAttackPresetDbRecord);
      const chunkSize = 50;
      for (let i = 0; i < records.length; i += chunkSize) {
        const chunk = records.slice(i, i + chunkSize);
        let { error } = await supabase.from('attack_presets').upsert(chunk);
        if (error && error.message && /is_player_visible|schema cache|column/i.test(error.message)) {
          const fallbackChunk = chunk.map(({ is_player_visible, ...rest }) => rest);
          const retry = await supabase.from('attack_presets').upsert(fallbackChunk);
          error = retry.error;
        }
        if (error && error.code !== 'PGRST205') {
          console.error('Supabase attack_presets toplu senkronizasyon hatası:', error.message);
          break;
        }
      }
      console.log(`[Supabase] ${records.length} adet aksiyon/büyü preseti senkronize edildi.`);
    } catch (err) {
      console.error('Varsayılan attack presetleri senkronize edilirken hata:', err.message);
    }
  }

  async function syncDefaultStatusPresetsToSupabase(statusList) {
    if (!Array.isArray(statusList) || statusList.length === 0) return;
    try {
      const records = statusList.map(s => ({
        id: s.id,
        name: s.name,
        icon: s.icon || '✨',
        duration: s.duration != null ? s.duration : null,
        effects: {
          ...(s.effects || {}),
          _meta: {
            color: s.color || '#e5c158',
            category: s.category || 'debuff',
            description: s.description || '',
            tags: Array.isArray(s.tags) ? s.tags : []
          }
        }
      }));
      const chunkSize = 50;
      for (let i = 0; i < records.length; i += chunkSize) {
        const chunk = records.slice(i, i + chunkSize);
        const { error } = await supabase.from('status_presets').upsert(chunk);
        if (error && error.code !== 'PGRST205') {
          console.error('Supabase status_presets toplu senkronizasyon hatası:', error.message);
          break;
        }
      }
      console.log(`[Supabase] ${records.length} adet durum efekti preseti senkronize edildi.`);
    } catch (err) {
      console.error('Varsayılan status presetleri senkronize edilirken hata:', err.message);
    }
  }

  async function syncDefaultTokenPresetsToSupabase(tokenList) {
    if (!supabase || !Array.isArray(tokenList) || tokenList.length === 0) return;
    try {
      const records = tokenList.map(t => buildBg3NpcDbPayload({ ...t, is_template: true }));
      const { error } = await supabase.from('bg3_npcs').upsert(records, { onConflict: 'slug' });
      if (error && error.code !== 'PGRST205') {
        console.error('Supabase bg3_npcs toplu senkronizasyon hatası:', error.message);
      } else if (!error) {
        console.log(`[Supabase] ${records.length} adet BG3 NPC şablonu bg3_npcs tablosuna senkronize edildi.`);
      }
    } catch (err) {
      console.error('Varsayılan NPC şablonları senkronize edilirken hata:', err.message);
    }
  }

  async function syncDefaultBg3ItemsToSupabase(itemsList) {
    if (!supabase || !Array.isArray(itemsList) || itemsList.length === 0) return;
    try {
      const records = itemsList.map(it => buildBg3ItemDbPayload({ ...it, is_system_default: true, is_player_visible: true }));
      let { error } = await supabase.from('bg3_items').upsert(records, { onConflict: 'slug' });
      if (error && error.message && /(is_player_visible|item_effects|consumable_data)/i.test(error.message)) {
        const legacyRecords = records.map(({ is_player_visible, item_effects, consumable_data, ...rest }) => rest);
        const retry = await supabase.from('bg3_items').upsert(legacyRecords, { onConflict: 'slug' });
        error = retry.error;
      }
      if (error && error.code !== 'PGRST205') {
        console.error('Supabase bg3_items toplu senkronizasyon hatası:', error.message);
      } else if (!error) {
        console.log(`[Supabase] ${records.length} adet BG3 başlangıç eşyası bg3_items tablosuna senkronize edildi.`);
      }
    } catch (err) {
      console.error('Varsayılan BG3 eşyaları senkronize edilirken hata:', err.message);
    }
  }

  async function restoreAttackPresets() {
    try {
      const { data, error } = await supabase
        .from('attack_presets')
        .select('*')
        .order('created_at', { ascending: true })
        .limit(10000);

      if (error) {
        if (error.code !== 'PGRST116' && error.code !== 'PGRST205') {
          console.error('Attack presets yüklenirken Supabase hatası:', error.message);
        } else if (error.code === 'PGRST205') {
          console.log('attack_presets tablosu henüz veritabanında oluşturulmamış.');
        }
        state.attackPresets = [...DEFAULT_ATTACK_PRESETS];
        return;
      }

      const dbMap = new Map();
      const repairedIconRows = [];
      if (data) {
        data.forEach(row => {
          const meta = row.dice_pools?._meta || {};
          const slotConfig = row.dice_pools?._spellSlotConfig || {};
          const healCfg = row.heal_config || row.dice_pools?._healConfig || {};
          const deliveryCfg = row.delivery_config || row.dice_pools?._delivery || {};
          const rawBaseLvl = row.base_spell_level ?? row.baseSpellLevel ?? slotConfig.baseSpellLevel ?? row.spell_level ?? 0;
          const parsedBaseLvl = parseInt(rawBaseLvl);
          const targeting = normalizePresetTargeting(row);
          const upcast = normalizePresetUpcast({
            ...row,
            attackType: row.attack_type || row.attackType || 'physical',
            actionNature: row.action_nature || healCfg.actionNature || 'damage',
            healPool: row.heal_pool || healCfg.healPool || null,
            dicePools: row.dice_pools || row.dicePools || { phys: {}, elem1: {}, elem2: {} },
            slotScaling: row.slot_scaling || row.slotScaling || slotConfig.slotScaling || {},
            baseSpellLevel: isNaN(parsedBaseLvl) ? 0 : parsedBaseLvl,
            consumesSpellSlot: row.consumes_spell_slot ?? row.consumesSpellSlot ?? slotConfig.consumesSpellSlot,
            isSpell: slotConfig.isSpell,
            upcastScaling: slotConfig.upcastScaling,
            attackCount: row.attack_count ?? row.attackCount ?? 1
          });

          const wikiSpec = getWikiSpellConditionSpec({
            id: row.id,
            englishName: meta.englishName || '',
            name: row.name || '',
            turkishName: meta.turkishName || ''
          });
          const hasStage4Meta = Array.isArray(meta.appliedConditions);
          const resolvedRequiresConc = (hasStage4Meta && meta.requiresConcentration !== undefined)
            ? Boolean(meta.requiresConcentration)
            : Boolean(meta.requiresConcentration || row.requires_concentration || wikiSpec?.requiresConcentration);
          const resolvedAppliedConditions = Array.isArray(meta.appliedConditions)
            ? meta.appliedConditions
            : (Array.isArray(row.applied_conditions)
              ? row.applied_conditions
              : (Array.isArray(wikiSpec?.appliedConditions) ? wikiSpec.appliedConditions : []));
          const safeIconUrl = resolveValidPresetIconUrl(meta.iconUrl || '', row.id, DEFAULT_ATTACK_BY_ID.get(row.id));
          const resolvedPlayerVisible = typeof row.is_player_visible === 'boolean'
            ? row.is_player_visible
            : (typeof meta.isPlayerVisible === 'boolean' ? meta.isPlayerVisible : true);
          const presetObj = {
            id: row.id,
            name: row.name,
            is_player_visible: resolvedPlayerVisible,
            englishName: meta.englishName || '',
            turkishName: meta.turkishName || '',
            school: meta.school || '',
            iconUrl: safeIconUrl,
            stat: row.stat || 'STR',
            saveStat: meta.saveStat || '',
            attackType: row.attack_type || row.attackType || 'physical',
            physicalDamageType: meta.physicalDamageType || row.physical_damage_type || 'slashing',
            actionNature: row.action_nature || healCfg.actionNature || 'damage',
            subNature: meta.subNature || row.action_nature || healCfg.actionNature || 'damage',
            actionCost: normalizeActionCost(meta.actionCost),
            reactionKey: row.reaction_key || row.reactionKey || meta.reactionKey || inferPresetReactionKey({ id: row.id, name: row.name, ...meta }) || null,
            requiresConcentration: resolvedRequiresConc,
            appliedConditions: resolvedAppliedConditions,
            healPool: row.heal_pool || healCfg.healPool || null,
            healTarget: row.heal_target || healCfg.healTarget || (healCfg.actionNature === 'heal' ? 'target' : 'self'),
            lifestealPercent: clampNumber(parseInt(row.lifesteal_percent ?? healCfg.lifestealPercent) || 0, 0, 100),
            spellLevel: clampNumber(parseInt(row.spell_level ?? row.spellLevel ?? upcast.baseSpellLevel) || 0, 0, 9),
            isSpell: upcast.isSpell,
            consumesSpellSlot: upcast.consumesSpellSlot,
            baseSpellLevel: upcast.baseSpellLevel,
            upcastScaling: upcast.upcastScaling,
            slotScaling: row.slot_scaling || row.slotScaling || slotConfig.slotScaling || {},
            dicePools: row.dice_pools || row.dicePools || { phys: {}, elem1: {}, elem2: {} },
            statusEffectsToApply: Array.isArray(row.status_effects_to_apply)
              ? row.status_effects_to_apply
              : (Array.isArray(row.statusEffectsToApply) ? row.statusEffectsToApply : []),
            halfDamageOnMiss: Boolean(row.half_damage_on_miss ?? row.halfDamageOnMiss),
            autoHit: Boolean(meta.autoHit),
            extraDamage: row.extra_damage ?? row.extraDamage ?? 0,
            attackCount: row.attack_count ?? row.attackCount ?? 1,
            targetType: targeting.targetType,
            maxTargets: targeting.maxTargets,
            allowDuplicateTargets: targeting.allowDuplicateTargets,
            isAoe: targeting.isAoe,
            aoeRadius: targeting.aoeRadius,
            aoeShape: targeting.aoeShape,
            rangeCells: meta.rangeCells || 12,
            deliveryType: row.delivery_type || deliveryCfg.deliveryType || (targeting.isAoe ? 'ranged_aoe' : 'normal'),
            dashWidth: parseFloat(row.dash_width ?? deliveryCfg.dashWidth) || 50,
            pushCells: parseInt(row.push_cells ?? deliveryCfg.pushCells) || 0,
            pullCells: parseInt(row.pull_cells ?? deliveryCfg.pullCells) || 0,
            cleanseTags: Array.isArray(meta.cleanseTags) ? meta.cleanseTags : [],
            reviveDead: Boolean(meta.reviveDead),
            reduceMaxHp: Boolean(meta.reduceMaxHp),
            spawnTerrainConfig: meta.spawnTerrainConfig || null,
            spawnTokenConfig: meta.spawnTokenConfig || null,
            skillEffects: normalizeSkillEffects(row.skill_effects || meta.skillEffects || {}),
            description: row.description || ''
          };
          dbMap.set(row.id, presetObj);
          if (meta.iconUrl && safeIconUrl !== meta.iconUrl) {
            repairedIconRows.push(presetObj);
          }
        });
      }

      const { merged, missing: missingFromDb } = mergeSeedPresets(dbMap, DEFAULT_ATTACK_PRESETS);
      state.attackPresets = merged;
      console.log(`Toplam ${state.attackPresets.length} adet aksiyon/büyü preseti yüklendi.`);

      const toSync = [...missingFromDb, ...repairedIconRows];
      if (toSync.length > 0) {
        syncDefaultAttackPresetsToSupabase(toSync);
      }
    } catch (err) {
      console.error('Attack presets geri yüklenirken beklenmeyen hata:', err.message);
      state.attackPresets = [...DEFAULT_ATTACK_PRESETS];
    }
  }

  async function restoreStatusPresets() {
    try {
      const { data, error } = await supabase
        .from('status_presets')
        .select('*')
        .order('created_at', { ascending: true });

      if (error) {
        if (error.code !== 'PGRST116' && error.code !== 'PGRST205') {
          console.error('Status presets yüklenirken Supabase hatası:', error.message);
        } else if (error.code === 'PGRST205') {
          console.log('status_presets tablosu henüz veritabanında oluşturulmamış.');
        }
        state.customStatusPresets = [...DEFAULT_STATUS_PRESETS];
        return;
      }

      const dbMap = new Map();
      if (data) {
        data.forEach(row => {
          const meta = row.effects?._meta || {};
          dbMap.set(row.id, {
            id: row.id,
            name: row.name,
            icon: row.icon || '✨',
            color: meta.color || '#e5c158',
            category: meta.category || 'debuff',
            description: meta.description || '',
            tags: Array.isArray(meta.tags) ? meta.tags : [],
            duration: row.duration != null ? row.duration : null,
            effects: row.effects || {}
          });
        });
      }

      const { merged: mergedStatuses, missing: missingStatus } = mergeSeedPresets(dbMap, DEFAULT_STATUS_PRESETS);
      state.customStatusPresets = mergedStatuses;
      console.log(`Toplam ${state.customStatusPresets.length} adet durum efekti preseti yüklendi.`);

      if (missingStatus.length > 0) {
        syncDefaultStatusPresetsToSupabase(missingStatus);
      }
    } catch (err) {
      console.error('Status presets geri yüklenirken beklenmeyen hata:', err.message);
      state.customStatusPresets = [...DEFAULT_STATUS_PRESETS];
    }
  }

  async function restoreTokenPresets() {
    if (!supabase) {
      state.tokenPresets = [...DEFAULT_TOKEN_PRESETS];
      return;
    }
    try {
      const { data, error } = await supabase
        .from('bg3_npcs')
        .select('*')
        .eq('is_template', true)
        .order('created_at', { ascending: true })
        .limit(10000);

      if (error) {
        if (error.code !== 'PGRST116' && error.code !== 'PGRST205') {
          console.error('BG3 NPC şablonları yüklenirken Supabase hatası:', error.message);
        } else if (error.code === 'PGRST205') {
          console.log('bg3_npcs tablosu henüz veritabanında oluşturulmamış.');
        }
        state.tokenPresets = [...DEFAULT_TOKEN_PRESETS];
        return;
      }

      const dbMap = new Map();
      if (data) {
        data.forEach(row => {
          const norm = normalizeBg3NpcRecord(row);
          dbMap.set(norm.id, norm);
        });
      }

      const { merged: mergedTokens, missing: missingTokens } = mergeSeedPresets(dbMap, DEFAULT_TOKEN_PRESETS);
      state.tokenPresets = mergedTokens;
      console.log(`Toplam ${state.tokenPresets.length} adet BG3 NPC şablonu yüklendi.`);

      if (missingTokens.length > 0) {
        syncDefaultTokenPresetsToSupabase(missingTokens);
      }
    } catch (err) {
      console.error('BG3 NPC şablonları geri yüklenirken beklenmeyen hata:', err.message);
      state.tokenPresets = [...DEFAULT_TOKEN_PRESETS];
    }
  }

  async function restoreBg3Items() {
    if (!supabase) {
      state.bg3Items = [...DEFAULT_BG3_ITEMS];
      return;
    }
    try {
      const { data, error } = await supabase
        .from('bg3_items')
        .select('*')
        .order('created_at', { ascending: true })
        .limit(10000);

      if (error) {
        if (error.code !== 'PGRST116' && error.code !== 'PGRST205') {
          console.error('BG3 eşyaları yüklenirken Supabase hatası:', error.message);
        } else if (error.code === 'PGRST205') {
          console.log('bg3_items tablosu henüz veritabanında oluşturulmamış.');
        }
        state.bg3Items = [...DEFAULT_BG3_ITEMS];
        return;
      }

      const dbMap = new Map();
      if (data) {
        data.forEach(row => {
          const norm = normalizeBg3ItemRecord(row);
          const mapKey = norm.slug || norm.id;
          dbMap.set(mapKey, norm);
        });
      }

      const seedWithSlugKey = DEFAULT_BG3_ITEMS.map(it => ({ ...it, id: it.slug || it.id }));
      const { merged: mergedItems, missing: missingItems } = mergeSeedPresets(dbMap, seedWithSlugKey);
      state.bg3Items = mergedItems;
      console.log(`Toplam ${state.bg3Items.length} adet BG3 eşyası yüklendi.`);

      if (missingItems.length > 0) {
        syncDefaultBg3ItemsToSupabase(missingItems);
      }
    } catch (err) {
      console.error('BG3 eşyaları geri yüklenirken beklenmeyen hata:', err.message);
      state.bg3Items = [...DEFAULT_BG3_ITEMS];
    }
  }

  return {
    DEFAULT_STATUS_PRESETS,
    DEFAULT_ATTACK_PRESETS,
    DEFAULT_TOKEN_PRESETS,
    DEFAULT_BG3_ITEMS,
    buildAttackPresetDbRecord,
    syncDefaultAttackPresetsToSupabase,
    syncDefaultStatusPresetsToSupabase,
    syncDefaultTokenPresetsToSupabase,
    syncDefaultBg3ItemsToSupabase,
    restoreAttackPresets,
    restoreStatusPresets,
    restoreTokenPresets,
    restoreBg3Items
  };
}

module.exports = {
  DEFAULT_STATUS_PRESETS,
  DEFAULT_ATTACK_PRESETS,
  DEFAULT_TOKEN_PRESETS,
  DEFAULT_BG3_ITEMS,
  resolveValidPresetIconUrl,
  buildAttackPresetDbRecord,
  upsertAttackPresetSafe,
  createPresetsManager
};
