const {
  clampNumber,
  normalizeVisionRange,
  getHomebrewAttackModifier,
  getHomebrewSpellDC,
  getAbilityModifier,
  getProficiencyBonus,
  getBg3AttackBonus,
  getBg3SpellSaveDC,
  getBg3InitiativeModifier,
  normalizeBg3CharacterRecord,
  buildBg3CharacterDbPayload,
  normalizeBg3NpcRecord,
  buildBg3NpcDbPayload,
  normalizeBg3ItemRecord,
  buildBg3ItemDbPayload,
  resolveCatalogItemById,
  collectEntityOwnedItemIds,
  filterBg3ItemsForPlayer,
  validatePlayerInventoryMutation,
  normalizeBg3Inventory,
  normalizeBg3Equipment,
  DEFAULT_BG3_STARTER_ITEMS,
  calculateEffectiveStats,
  normalizeUsedWeaponActions,
  isUuid
} = require('../../lib/game-rules');

const {
  normalizeActionCost,
  normalizeCommonActionOverrides,
  computeEffectiveTurnSpeed,
  createTurnResources,
  applyActionSpend
} = require('../../lib/action-economy');

const {
  computeConditionACModifier,
  evaluateAttackConditions,
  evaluateOffensiveActionClearances,
  evaluateSavingThrow,
  createConditionInstance,
  deduplicateConditionInputs,
  resolveConditionKey
} = require('../../lib/conditions');

const {
  resolveEffectiveReactionMode,
  evaluateShieldReactionTrigger,
  getEntityMeleeReachCells,
  areEntitiesHostile
} = require('../../lib/reactions');

const {
  compute3DDistanceCells,
  isTargetWithinAoE3D
} = require('../../lib/movement-abilities');

const {
  normalizeSurfaceRecord,
  toTerrainMarkerRecord
} = require('../../lib/surfaces');

const {
  getGroundElevationAt,
  scaleFogGeometryToMap,
  hasLineOfEffect
} = require('../../lib/fog-visibility');

const {
  normalizeConsumableData,
  resolveScrollSpellPreset,
  decrementInventoryQuantity,
  canActorUseConsumable
} = require('../../lib/consumables');

const {
  buildCombatImpactBatch,
  resolveImpactDelayMs
} = require('../../lib/ui-helpers');

const {
  computeElevationAttackModifier
} = require('../../lib/combat-preview');

const {
  evaluateConditionalItemModifiers,
  generateItemGrantedAbilities,
  consumeItemAbilityCharge,
  rollSimpleDiceExpr,
  normalizeSkillEffects
} = require('../../lib/item-effects');

const {
  rollDie,
  rollAdvantage,
  rollDisadvantage,
  normalizeDamageType,
  getDamageTypeTurkish,
  buildDamageOptionsForType,
  mergeEntityDefensesIntoEffects,
  rollChannelDamage,
  rollSpellDamage,
  calculateCombatHpOutcome
} = require('../../lib/combat-math');

const { buildAttackPresetDbRecord } = require('../presets');

const {
  isValidUrl,
  truncateStr,
  normalizeSpellSlots
} = require('../state');

const { createPersistenceManager } = require('../persistence');
const { createContentImporterService } = require('../importer');
const {
  emitBg3ItemsToSocket,
  broadcastBg3ItemsToClients,
  collectEntityOwnedPresetRefs,
  filterAttackPresetsForPlayer,
  broadcastAttackPresetsToClients,
  broadcastTokenPresetsToClients,
  emitMarkerEventScoped,
  emitCombatStateScoped,
  emitCharacterUpdatedScoped,
  isRequestDmAuthorized,
  isExplicitPlayerRequest,
  upsertBg3ItemSafe,
  upsertAttackPresetSafe,
  grantBg3ItemToCharacter
} = require('../item-visibility');

const { COMPREHENSIVE_STATUS_PRESETS } = require('../../data/bg3-presets');

/**
 * REST API rotalarını Express uygulamasına kaydeder.
 */
function registerApiRoutes({ app, express, axios, io, supabase, state, combatEngine, persistence }) {
  const mapPersistence = persistence || createPersistenceManager({ supabase, state });
  const queueBg3CharPatch = (charId, patch) => {
    if (!charId || !patch || typeof patch !== 'object') return;
    if (typeof mapPersistence.queueBg3CharacterUpdate === 'function') {
      mapPersistence.queueBg3CharacterUpdate(charId, patch);
    }
  };
  const contentImporter = createContentImporterService({ io, supabase, state });
  const {
    emitCombatLog,
    getTokenActiveEffects,
    applyStatusEffectToTarget,
    removeStatusEffectFromTarget,
    startConcentration,
    breakConcentration,
    checkConcentrationOnDamage,
    getEntityDeathSaves,
    ensureAliveStateWhenPositiveHp,
    handleEntityHpTransition,
    rollCombatantDeathSave,
    applyShortRest,
    applyLongRest,
    syncCombatantHp,
    checkMarkerDestructionHooks,
    handleTerrainHazardPulse,
    applySurfaceElementalReactionsAtPoint,
    markTargetsTriggeredForSurface,
    resolveTargetDescriptor,
    getEntityAltitude,
    resolveLiveEntityForCombatant,
    updateEntityReactionPreferences,
    executeShieldReaction,
    resolveReactionDecision,
    captureEntityDamageSnapshot,
    recordAttackSnapshot,
    consumeAttackSnapshot,
    evaluateIncomingSpellCounterspell,
    evaluatePostDamageReactions,
    syncEntityItemPassiveConditions,
    executeTriggeredItemActions,
    executeAtomicEffectsBundle,
    applyCustomOrCanonicalStatusEffect,
    applyForcedTokenDisplacement,
    applySafeTeleport,
    grantTokenAura,
    syncAllActiveAuraSummaries,
    dmRechargeItemAbilities
  } = combatEngine;

  // ---- ImgBB Resim Yükleme (yüksek limit) ----
  app.post('/upload', express.json({ limit: '10mb' }), async (req, res) => {
    try {
      const base64Image = req.body.image;
      const fileName = truncateStr(req.body.name || 'İsimsiz Resim', 100);
      if (!base64Image || typeof base64Image !== 'string') {
        return res.status(400).json({ error: 'Resim verisi bulunamadı.' });
      }

      // data URI şemasını kaldır (ör. "data:image/png;base64,")
      const base64Data = base64Image.replace(/^data:.*?;base64,/, '');

      const payload = { image: base64Data };
      if (fileName && fileName !== 'İsimsiz Resim') {
        payload.name = fileName;
      }

      const response = await axios.post(`https://api.imgbb.com/1/upload?key=${process.env.IMGBB_API_KEY}`, payload, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      if (response.data && response.data.data && response.data.data.url) {
        const imgUrl = response.data.data.url;

        const { error: dbError } = await supabase
          .from('images')
          .insert([{ name: fileName, url: imgUrl }]);

        if (dbError) {
          console.error('Supabase resim kaydetme hatası:', dbError);
        }

        res.json({ url: imgUrl });
      } else {
        res.status(500).json({ error: 'Resim yüklenemedi.' });
      }
    } catch (error) {
      let errMessage = error.message;
      if (error.response && error.response.data) {
        errMessage = typeof error.response.data === 'string' ? error.response.data : JSON.stringify(error.response.data);
      }
      console.error('ImgBB yükleme hatası:', errMessage);
      res.status(500).json({ error: `Resim yüklenirken hata oluştu: ${errMessage}` });
    }
  });

  // ---- Galeri Resimleri ----
  app.get('/api/gallery-images', async (req, res) => {
    try {
      const { data, error } = await supabase
        .from('images')
        .select('id, name, url');

      if (error) throw error;
      res.json(data);
    } catch (err) {
      console.error('Galeri çekme hatası:', err);
      res.status(500).json({ error: 'Resimler getirilemedi.' });
    }
  });

  // ---- Profil Listesi ----
  app.get('/api/profiles', async (req, res) => {
    try {
      const { data, error } = await supabase.from('profiles').select('*');
      if (error) throw error;
      res.json(data);
    } catch (err) {
      console.error('Profil çekme hatası:', err);
      res.status(500).json({ error: 'Profiller getirilemedi.' });
    }
  });

  // ---- Kullanıcı Karakter Listesi (bg3_characters) ----
  app.get('/api/characters/:userId', async (req, res) => {
    try {
      const userId = req.params.userId;
      if (!supabase) return res.json([]);
      const { data, error } = await supabase
        .from('bg3_characters')
        .select('*')
        .eq('user_id', userId)
        .order('updated_at', { ascending: false });
      if (error) throw error;
      const formatted = (data || []).map(c => normalizeBg3CharacterRecord(c, state.bg3Items));
      res.json(formatted);
    } catch (err) {
      console.error('BG3 karakter çekme hatası:', err);
      res.status(500).json({ error: 'Karakterler getirilemedi.' });
    }
  });

  // ---- Tüm Karakterler (DM Saldırı Paneli için - bg3_characters) ----
  app.get('/api/characters', async (req, res) => {
    try {
      if (!supabase) return res.json([]);
      const { data, error } = await supabase
        .from('bg3_characters')
        .select('*')
        .order('updated_at', { ascending: false });
      if (error) throw error;
      const isDm = isRequestDmAuthorized(state, req).ok;
      const formatted = (data || []).map(c => {
        const norm = normalizeBg3CharacterRecord(c, state.bg3Items);
        if (!isDm && Array.isArray(norm.inventory)) {
          norm.inventory = norm.inventory.filter(e => e && e.item?.is_player_visible !== false);
        }
        return norm;
      });
      res.json(formatted);
    } catch (err) {
      console.error('Tüm BG3 karakterleri çekme hatası:', err);
      res.status(500).json({ error: 'Karakterler getirilemedi.' });
    }
  });

  // ---- Merkezi Eşya Kütüphanesi (bg3_items) ----
  app.get('/api/items', async (req, res) => {
    try {
      if ((!Array.isArray(state.bg3Items) || state.bg3Items.length === 0)) {
        if (supabase) {
          const { data, error } = await supabase
            .from('bg3_items')
            .select('*')
            .order('created_at', { ascending: true });
          if (!error && Array.isArray(data) && data.length > 0) {
            state.bg3Items = data.map(row => normalizeBg3ItemRecord(row));
          } else {
            state.bg3Items = DEFAULT_BG3_STARTER_ITEMS.map(it => normalizeBg3ItemRecord(it));
          }
        } else {
          state.bg3Items = DEFAULT_BG3_STARTER_ITEMS.map(it => normalizeBg3ItemRecord(it));
        }
      }

      const dmAuth = isRequestDmAuthorized(state, req);
      if (dmAuth.ok) {
        return res.json(state.bg3Items);
      }

      // Oyuncu / Yetkisiz GET isteklerinde sadece oyuncunun kendi çantasında/ekipmanında bulunanlar + açıksa is_player_visible:true
      const ownedIds = new Set();
      const socketId = req.query?.socketId || req.headers?.['x-socket-id'] || null;
      const characterId = req.query?.characterId || null;
      const userId = req.query?.userId || null;

      if (socketId && state.players?.[socketId]?.character) {
        collectEntityOwnedItemIds(state.players[socketId].character).forEach(id => ownedIds.add(id));
      }
      if (characterId && state.players) {
        Object.values(state.players).forEach(p => {
          if (p?.character && String(p.character.id) === String(characterId)) {
            collectEntityOwnedItemIds(p.character).forEach(id => ownedIds.add(id));
          }
        });
      }
      if (userId && state.players) {
        Object.values(state.players).forEach(p => {
          if (p?.character && String(p.character.user_id) === String(userId)) {
            collectEntityOwnedItemIds(p.character).forEach(id => ownedIds.add(id));
          }
        });
      }

      if (supabase && characterId) {
        try {
          const { data: charRow } = await supabase
            .from('bg3_characters')
            .select('inventory, equipment')
            .eq('id', characterId)
            .single();
          if (charRow) collectEntityOwnedItemIds(charRow).forEach(id => ownedIds.add(id));
        } catch (_) {}
      }
      if (supabase && userId) {
        try {
          const { data: userChars } = await supabase
            .from('bg3_characters')
            .select('inventory, equipment')
            .eq('user_id', userId);
          if (Array.isArray(userChars)) {
            collectEntityOwnedItemIds(userChars).forEach(id => ownedIds.add(id));
          }
        } catch (_) {}
      }

      const isBuilderContext = req.query?.context === 'builder';
      const allowStarterCatalog = isBuilderContext ? true : (state.allowPlayerStarterCatalog !== false);
      const filtered = filterBg3ItemsForPlayer(state.bg3Items, {
        ownedItemIds: Array.from(ownedIds),
        allowStarterCatalog
      });
      return res.json(filtered);
    } catch (err) {
      console.error('BG3 eşyaları getirilemedi:', err);
      res.status(500).json({ error: 'Eşya kütüphanesi getirilemedi.' });
    }
  });

  app.post('/api/items', async (req, res) => {
    try {
      const body = req.body || {};
      if (isExplicitPlayerRequest(state, req, body)) {
        return res.status(403).json({ success: false, error: 'Bu işlem yalnızca DM yetkisine açıktır.' });
      }
      if (!body.name || !String(body.name).trim()) {
        return res.status(400).json({ error: 'Eşya adı zorunludur.' });
      }
      const norm = normalizeBg3ItemRecord(body);
      const idx = state.bg3Items.findIndex(it => it.id === norm.id || (norm.dbId && it.dbId === norm.dbId) || (norm.slug && it.slug === norm.slug));
      let savedItem = norm;

      if (supabase) {
        const { data, error } = await upsertBg3ItemSafe(supabase, norm, { isUpdate: false });
        if (error) throw error;
        if (data) savedItem = normalizeBg3ItemRecord(data);
      }

      if (!Array.isArray(state.bg3Items)) state.bg3Items = [];
      if (idx >= 0) state.bg3Items[idx] = savedItem;
      else state.bg3Items.push(savedItem);

      broadcastBg3ItemsToClients(io, state);
      res.json({ success: true, item: savedItem });
    } catch (err) {
      console.error('BG3 eşya oluşturma hatası:', err);
      res.status(500).json({ error: 'Eşya oluşturulamadı: ' + err.message });
    }
  });

  app.put('/api/items/:itemId', async (req, res) => {
    try {
      const itemId = req.params.itemId;
      const body = req.body || {};
      if (isExplicitPlayerRequest(state, req, body)) {
        return res.status(403).json({ success: false, error: 'Bu işlem yalnızca DM yetkisine açıktır.' });
      }
      const existing = (state.bg3Items || []).find(it => it.id === itemId || it.dbId === itemId || it.slug === itemId) || {};
      const merged = normalizeBg3ItemRecord({ ...existing, ...body, id: existing.dbId || itemId });

      let savedItem = merged;
      if (supabase) {
        const targetCol = isUuid(merged.dbId || itemId) ? 'id' : 'slug';
        const targetVal = targetCol === 'id' ? (merged.dbId || itemId) : itemId;
        const { data, error } = await upsertBg3ItemSafe(supabase, merged, { isUpdate: true, targetCol, targetVal });
        if (error) throw error;
        if (data) savedItem = normalizeBg3ItemRecord(data);
      }

      const idx = (state.bg3Items || []).findIndex(it => it.id === itemId || it.dbId === itemId || it.slug === itemId);
      if (idx >= 0) state.bg3Items[idx] = savedItem;
      else state.bg3Items.push(savedItem);

      broadcastBg3ItemsToClients(io, state);
      res.json({ success: true, item: savedItem });
    } catch (err) {
      console.error('BG3 eşya güncelleme hatası:', err);
      res.status(500).json({ error: 'Eşya güncellenemedi.' });
    }
  });

  app.delete('/api/items/:itemId', async (req, res) => {
    try {
      const itemId = req.params.itemId;
      if (isExplicitPlayerRequest(state, req, req.body || {})) {
        return res.status(403).json({ success: false, error: 'Bu işlem yalnızca DM yetkisine açıktır.' });
      }
      const matched = (state.bg3Items || []).find(it => it.id === itemId || it.dbId === itemId || it.slug === itemId);
      state.bg3Items = (state.bg3Items || []).filter(it => it.id !== itemId && it.dbId !== itemId && it.slug !== itemId);

      if (supabase) {
        const targetDbId = matched?.dbId || (isUuid(itemId) ? itemId : null);
        const query = targetDbId
          ? supabase.from('bg3_items').delete().eq('id', targetDbId)
          : supabase.from('bg3_items').delete().eq('slug', itemId);
        const { error } = await query;
        if (error) throw error;
      }

      broadcastBg3ItemsToClients(io, state);
      res.json({ success: true, id: itemId });
    } catch (err) {
      console.error('BG3 eşya silme hatası:', err);
      res.status(500).json({ error: 'Eşya silinemedi.' });
    }
  });

  // ---- Saldırı / Büyü Presetleri (Wiki Kütüphanesi & Özel Silahlar) ----
  app.get('/api/attack-presets', async (req, res) => {
    try {
      const allPresets = Array.isArray(state.attackPresets) ? state.attackPresets : [];
      const dmAuth = isRequestDmAuthorized(state, req);
      if (dmAuth.ok) {
        return res.json(allPresets);
      }

      const ownedRefs = new Set();
      const socketId = req.query?.socketId || req.headers?.['x-socket-id'] || null;
      const characterId = req.query?.characterId || null;
      const userId = req.query?.userId || null;

      if (socketId && state.players?.[socketId]?.character) {
        collectEntityOwnedPresetRefs(state.players[socketId].character, state.bg3Items || []).forEach(r => ownedRefs.add(r));
      }
      if (characterId && state.players) {
        Object.values(state.players).forEach(p => {
          if (p?.character && String(p.character.id) === String(characterId)) {
            collectEntityOwnedPresetRefs(p.character, state.bg3Items || []).forEach(r => ownedRefs.add(r));
          }
        });
      }
      if (userId && state.players) {
        Object.values(state.players).forEach(p => {
          if (p?.character && String(p.character.user_id) === String(userId)) {
            collectEntityOwnedPresetRefs(p.character, state.bg3Items || []).forEach(r => ownedRefs.add(r));
          }
        });
      }

      if (supabase && characterId) {
        try {
          const { data: charRow } = await supabase
            .from('bg3_characters')
            .select('assigned_attacks, presets, inventory, equipment')
            .eq('id', characterId)
            .single();
          if (charRow) {
            collectEntityOwnedPresetRefs({
              assignedAttacks: charRow.assigned_attacks || charRow.presets || [],
              presets: charRow.presets || [],
              inventory: charRow.inventory || [],
              equipment: charRow.equipment || {}
            }, state.bg3Items || []).forEach(r => ownedRefs.add(r));
          }
        } catch (_) {}
      }
      if (supabase && userId) {
        try {
          const { data: userChars } = await supabase
            .from('bg3_characters')
            .select('assigned_attacks, presets, inventory, equipment')
            .eq('user_id', userId);
          if (Array.isArray(userChars)) {
            userChars.forEach(charRow => {
              collectEntityOwnedPresetRefs({
                assignedAttacks: charRow.assigned_attacks || charRow.presets || [],
                presets: charRow.presets || [],
                inventory: charRow.inventory || [],
                equipment: charRow.equipment || {}
              }, state.bg3Items || []).forEach(r => ownedRefs.add(r));
            });
          }
        } catch (_) {}
      }

      return res.json(filterAttackPresetsForPlayer(allPresets, { ownedPresetRefs: Array.from(ownedRefs) }));
    } catch (err) {
      console.error('Attack presets getirilemedi:', err);
      res.status(500).json({ error: 'Saldırı presetleri getirilemedi.' });
    }
  });

  app.post('/api/attack-presets', async (req, res) => {
    try {
      const p = req.body || {};
      if (!p.name || !String(p.name).trim()) {
        return res.status(400).json({ error: 'Aksiyon/saldırı adı zorunludur.' });
      }
      const dmAuth = isRequestDmAuthorized(state, req, p);
      const existingIdx = p.id ? state.attackPresets.findIndex(item => item.id === p.id) : -1;
      if (existingIdx >= 0 && !dmAuth.ok) {
        return res.status(403).json({ success: false, error: 'Mevcut saldırı/büyü presetlerini yalnızca DM güncelleyebilir.' });
      }
      if ((p.is_player_visible === false || p.isPlayerVisible === false) && !dmAuth.ok) {
        return res.status(403).json({ success: false, error: 'Gizli (DM-only) preset oluşturma yalnızca DM yetkisine açıktır.' });
      }
      const existingPreset = existingIdx >= 0 ? state.attackPresets[existingIdx] : null;
      const resolvedVisible = typeof p.is_player_visible === 'boolean'
        ? p.is_player_visible
        : (typeof p.isPlayerVisible === 'boolean'
          ? p.isPlayerVisible
          : (existingPreset ? existingPreset.is_player_visible !== false : true));

      const newPreset = {
        id: p.id || (`atk_custom_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`),
        name: truncateStr(String(p.name).trim(), 85),
        is_player_visible: resolvedVisible,
        englishName: p.englishName || '',
        turkishName: p.turkishName || '',
        school: p.school || '',
        iconUrl: p.iconUrl || '',
        stat: String(p.stat || 'STR').toUpperCase(),
        saveStat: p.saveStat || p.saveAbility || '',
        attackType: p.attackType === 'spell' ? 'spell' : 'physical',
        physicalDamageType: normalizeDamageType(p.physicalDamageType || 'slashing'),
        actionNature: p.actionNature || 'damage',
        subNature: p.subNature || p.actionNature || 'damage',
        actionCost: normalizeActionCost(p.actionCost),
        reactionKey: p.reactionKey || p.reaction_key || null,
        requiresConcentration: Boolean(p.requiresConcentration),
        appliedConditions: Array.isArray(p.appliedConditions) ? p.appliedConditions : [],
        healPool: (p.healPool && typeof p.healPool === 'object') ? p.healPool : null,
        healTarget: p.healTarget || 'self',
        lifestealPercent: clampNumber(parseInt(p.lifestealPercent, 10) || 0, 0, 100),
        spellLevel: clampNumber(parseInt(p.spellLevel ?? p.baseSpellLevel ?? 0, 10) || 0, 0, 9),
        isSpell: Boolean(p.isSpell || p.attackType === 'spell'),
        consumesSpellSlot: Boolean(p.consumesSpellSlot),
        baseSpellLevel: clampNumber(parseInt(p.baseSpellLevel ?? p.spellLevel ?? 0, 10) || 0, 0, 9),
        upcastScaling: p.upcastScaling || { extraDamageDicePerLevel: '', extraTargetsPerLevel: 0, customNote: '' },
        slotScaling: (p.slotScaling && typeof p.slotScaling === 'object') ? p.slotScaling : {},
        dicePools: p.dicePools || { phys: { dice: { d8: 1 }, bonus: 0 }, elem1: {}, elem2: {} },
        statusEffectsToApply: Array.isArray(p.statusEffectsToApply) ? p.statusEffectsToApply : [],
        halfDamageOnMiss: Boolean(p.halfDamageOnMiss),
        autoHit: Boolean(p.autoHit),
        extraDamage: clampNumber(parseInt(p.extraDamage, 10) || 0, 0, 1000),
        attackCount: clampNumber(parseInt(p.attackCount, 10) || 1, 1, 20),
        targetType: ['single', 'multi', 'aoe'].includes(p.targetType) ? p.targetType : 'single',
        maxTargets: clampNumber(parseInt(p.maxTargets, 10) || 1, 1, 20),
        allowDuplicateTargets: p.allowDuplicateTargets !== false,
        isAoe: p.targetType === 'aoe' || Boolean(p.isAoe),
        aoeRadius: clampNumber(parseFloat(p.aoeRadius) || 2, 0.5, 500),
        aoeShape: ['circle', 'cone', 'line', 'square'].includes(p.aoeShape) ? p.aoeShape : 'circle',
        rangeCells: parseInt(p.rangeCells, 10) || 12,
        deliveryType: p.deliveryType || 'normal',
        dashWidth: parseFloat(p.dashWidth) || 50,
        pushCells: parseInt(p.pushCells, 10) || 0,
        pullCells: parseInt(p.pullCells, 10) || 0,
        spawnTerrainConfig: p.spawnTerrainConfig || null,
        spawnTokenConfig: p.spawnTokenConfig || null,
        description: truncateStr(String(p.description || ''), 600)
      };

      if (existingIdx >= 0) state.attackPresets[existingIdx] = newPreset;
      else state.attackPresets.push(newPreset);

      if (supabase) {
        try {
          await upsertAttackPresetSafe(supabase, newPreset);
        } catch (dbErr) {
          console.warn('Attack preset DB yazım uyarısı:', dbErr.message);
        }
      }

      broadcastAttackPresetsToClients(io, state);
      res.json({ success: true, preset: newPreset });
    } catch (err) {
      console.error('Attack preset oluşturma hatası:', err);
      res.status(500).json({ error: 'Saldırı preseti oluşturulamadı.' });
    }
  });

  app.delete('/api/attack-presets/:presetId', async (req, res) => {
    try {
      const auth = isRequestDmAuthorized(state, req, req.body || {});
      if (!auth.ok) {
        return res.status(403).json({ success: false, error: auth.error || 'Saldırı/büyü presetlerini yalnızca DM silebilir.' });
      }
      const presetId = String(req.params.presetId || '').trim();
      if (!presetId) return res.status(400).json({ error: 'Geçersiz preset ID.' });

      state.attackPresets = (state.attackPresets || []).filter(p => p.id !== presetId);
      if (supabase) {
        try {
          await supabase.from('attack_presets').delete().eq('id', presetId);
        } catch (dbErr) {
          console.warn('Attack preset DB silme uyarısı:', dbErr.message);
        }
      }

      broadcastAttackPresetsToClients(io, state);
      res.json({ success: true, id: presetId });
    } catch (err) {
      console.error('Attack preset silme hatası:', err);
      res.status(500).json({ error: 'Saldırı preseti silinemedi.' });
    }
  });

  // ---- NPC Şablon Kütüphanesi (bg3_npcs — Yalnızca DM) ----
  app.get('/api/npcs', (req, res) => {
    const auth = isRequestDmAuthorized(state, req);
    if (!auth.ok) {
      return res.status(403).json({ success: false, error: auth.error || 'NPC şablon kütüphanesi yalnızca DM yetkisine açıktır.' });
    }
    res.json(Array.isArray(state.tokenPresets) ? state.tokenPresets : []);
  });

  app.post('/api/npcs', async (req, res) => {
    try {
      const body = req.body || {};
      const auth = isRequestDmAuthorized(state, req, body);
      if (!auth.ok) {
        return res.status(403).json({ success: false, error: auth.error || 'Bu işlem yalnızca DM yetkisine açıktır.' });
      }
      if (!body.name || !String(body.name).trim()) {
        return res.status(400).json({ error: 'NPC şablon adı zorunludur.' });
      }
      const normalized = normalizeBg3NpcRecord({ ...body, is_template: true });
      const idx = state.tokenPresets.findIndex(p => p.id === normalized.id || (normalized.dbId && p.dbId === normalized.dbId));
      if (idx >= 0) state.tokenPresets[idx] = normalized;
      else state.tokenPresets.push(normalized);

      if (supabase) {
        const dbPayload = buildBg3NpcDbPayload(normalized);
        const { data, error } = await supabase.from('bg3_npcs').upsert(dbPayload).select().single();
        if (error && error.code !== 'PGRST205') throw error;
        if (data) {
          const savedNorm = normalizeBg3NpcRecord(data);
          const sIdx = state.tokenPresets.findIndex(p => p.id === savedNorm.id || p.id === normalized.id);
          if (sIdx >= 0) state.tokenPresets[sIdx] = savedNorm;
        }
      }

      broadcastTokenPresetsToClients(io, state);
      res.json({ success: true, npc: normalized });
    } catch (err) {
      console.error('BG3 NPC şablon kaydetme hatası:', err);
      res.status(500).json({ error: 'NPC şablonu kaydedilemedi.' });
    }
  });

  app.delete('/api/npcs/:npcId', async (req, res) => {
    try {
      const auth = isRequestDmAuthorized(state, req, req.body || {});
      if (!auth.ok) {
        return res.status(403).json({ success: false, error: auth.error || 'Bu işlem yalnızca DM yetkisine açıktır.' });
      }
      const npcId = String(req.params.npcId || '').trim();
      if (!npcId) return res.status(400).json({ error: 'Geçersiz NPC ID.' });

      const matched = (state.tokenPresets || []).find(p => p.id === npcId || p.dbId === npcId || p.slug === npcId);
      state.tokenPresets = (state.tokenPresets || []).filter(p => p.id !== npcId && p.dbId !== npcId && p.slug !== npcId);

      if (supabase) {
        const targetDbId = matched?.dbId || (isUuid(npcId) ? npcId : null);
        if (targetDbId) {
          await supabase.from('bg3_npcs').delete().eq('id', targetDbId);
        } else {
          await supabase.from('bg3_npcs').delete().eq('slug', npcId);
        }
      }

      broadcastTokenPresetsToClients(io, state);
      res.json({ success: true, id: npcId });
    } catch (err) {
      console.error('BG3 NPC silme hatası:', err);
      res.status(500).json({ error: 'NPC şablonu silinemedi.' });
    }
  });

  // ---- Saldırı / Aksiyon Hesapla ----
  app.post('/api/combat/attack', async (req, res) => {
    try {
      const {
        attacker,
        attackerStats,
        target,
        targetAC,
        attackType,
        actionNature,
        healPool,
        healTarget,
        lifestealPercent,
        advantage,
        disadvantage,
        autoHit,
        saveStat,
        attackCount,
        extraDamage,
        halfDamageOnMiss,
        statusEffectsToApply,
        appliedConditions,
        requiresConcentration,
        physicalDamageType,
        cleanseTags,
        reviveDead,
        reduceMaxHp,
        spawnTerrainConfig,
        spawnTokenConfig,
        damageMultiplier,
        flatAttackBonus,
        onHitSave,
        weaponActionKey,
        itemAbilityKey,
        dmOverride,
        distanceCells,
        targetAcIncludesConditions,
        deliveryType,
        presetId,
        usedSpellLevel,
        baseSpellLevel,
        skipReactions,
        spellName,
        physical,
        element1,
        element2,
        spell
      } = req.body;

      let safeAC = clampNumber(targetAC, 0, 50);
      const safeCount = clampNumber(attackCount, 1, 20);
      const safeStat = clampNumber(attackerStats?.stat, 0, 30);
      const safeBonus = clampNumber(attackerStats?.bonus, 0, 30);
      const safeExtra = clampNumber(extraDamage, 0, 1000);
      const safeLifesteal = clampNumber(parseInt(lifestealPercent) || 0, 0, 100);

      const hasHealDice = Boolean(healPool && (healPool.bonus || healPool.max > 0 || Object.values(healPool.dice || {}).some(v => parseInt(v) > 0)));
      const hasDmgDice = Boolean(
        (physical && (physical.bonus || physical.max > 0 || Object.values(physical.dice || {}).some(v => parseInt(v) > 0))) ||
        (element1 && (element1.bonus || element1.max > 0 || Object.values(element1.dice || {}).some(v => parseInt(v) > 0))) ||
        (element2 && (element2.bonus || element2.max > 0 || Object.values(element2.dice || {}).some(v => parseInt(v) > 0))) ||
        (spell && (spell.bonus || spell.max > 0 || Object.values(spell.dice || {}).some(v => parseInt(v) > 0)))
      );

      let effectiveNature = actionNature;
      if (!effectiveNature) {
        if (hasHealDice && !hasDmgDice && safeLifesteal === 0) effectiveNature = 'heal';
        else if (hasHealDice && hasDmgDice) effectiveNature = 'hybrid';
        else effectiveNature = 'damage';
      }

      const isSupportNature = ['heal', 'buff', 'cleanse', 'summon', 'teleport', 'utility', 'hazard'].includes(effectiveNature) && !hasDmgDice;
      const isGuaranteedHit = Boolean(autoHit || isSupportNature);
      const effectiveHealTarget = healTarget || (['heal', 'buff', 'cleanse'].includes(effectiveNature) ? 'target' : 'self');

      const rawAttackerEffects = attacker ? getTokenActiveEffects(attacker.type, attacker.id) : [];
      const rawTargetEffects = target ? getTokenActiveEffects(target.type, target.id) : [];

      let attackerEntity = null;
      let attackerPos = null;
      if (attacker?.type === 'marker' && state.markers[attacker.id]) {
        attackerEntity = state.markers[attacker.id];
        attackerPos = state.markers[attacker.id];
      } else if (attacker?.type === 'character' && attacker.id) {
        const pAtk = Object.values(state.players).find(pl => pl.id === attacker.id || pl.character?.id === attacker.id);
        attackerEntity = pAtk?.character || null;
        attackerPos = pAtk || null;
      }

      let targetEntity = null;
      let targetPos = null;
      if (target?.type === 'marker' && state.markers[target.id]) {
        targetEntity = state.markers[target.id];
        targetPos = state.markers[target.id];
      } else if (target?.type === 'character' && target.id) {
        const pTgt = Object.values(state.players).find(pl => pl.id === target.id || pl.character?.id === target.id);
        targetEntity = pTgt?.character || null;
        targetPos = pTgt || null;
      }

      const matchedAtkPreset = presetId ? state.attackPresets.find(p => p.id === presetId) : null;
      const skillEffects = normalizeSkillEffects(
        req.body?.skillEffects ||
        matchedAtkPreset?.skillEffects ||
        matchedAtkPreset?.dice_pools?._meta?.skillEffects ||
        {}
      );

      if (!dmOverride && skillEffects.hpCost > 0 && attackerEntity) {
        const curAtkHp = attacker?.type === 'marker'
          ? Number(attackerEntity.hp ?? attackerEntity.hpCurrent ?? 0)
          : Number(attackerEntity.current_hp ?? attackerEntity.hp_current ?? 0);
        if (curAtkHp <= skillEffects.hpCost) {
          return res.status(400).json({
            error: `🩸 Yetersiz Can: Bu yetenek için mevcut HP > ${skillEffects.hpCost} olmalıdır.`,
            reasonCode: 'insufficient_hp_cost'
          });
        }
      }

      if (!dmOverride && skillEffects.requiresTargetCondition && target?.id && target.type !== 'ground') {
        const reqList = Array.isArray(skillEffects.requiresTargetCondition)
          ? skillEffects.requiresTargetCondition
          : [skillEffects.requiresTargetCondition];
        const tgtCondKeys = new Set();
        rawTargetEffects.forEach(e => {
          if (!e) return;
          const rk = resolveConditionKey(e);
          if (rk) tgtCondKeys.add(String(rk).toLowerCase());
          if (e.key) tgtCondKeys.add(String(e.key).toLowerCase());
        });
        const okCond = reqList.some(rc => tgtCondKeys.has(String(resolveConditionKey(rc) || rc).toLowerCase()));
        if (!okCond) {
          return res.status(400).json({
            error: `🔒 Hedef Şartı Eksik: Hedef [${reqList.join(' / ')}] durumuna sahip olmalıdır.`,
            reasonCode: 'requires_target_condition'
          });
        }
      }

      // 3D Mesafe (hücre): Prone / Paralyzed yakın vs menzilli & havada menzil dışı kontrolü
      const attackerAlt = Number(attackerPos?.altitude ?? attackerEntity?.altitude ?? 0) || 0;
      const targetAlt = Number(targetPos?.altitude ?? targetEntity?.altitude ?? 0) || 0;
      const altDiffFt = Math.abs(targetAlt - attackerAlt);
      let resolvedDistanceCells = null;
      if (distanceCells != null && Number.isFinite(Number(distanceCells))) {
        resolvedDistanceCells = Number(distanceCells);
      } else if (attackerPos?.x != null && targetPos?.x != null) {
        const gs = state.mapGridSettings?.size || 50;
        const snap = Boolean(state.mapGridSettings?.snapToGrid);
        const aSize = Number(attackerPos.size || (attackerEntity?.token_size || 1) * gs) || gs;
        const tSize = Number(targetPos.size || (targetEntity?.token_size || 1) * gs) || gs;
        const dist3d = compute3DDistanceCells(
          { x: attackerPos.x, y: attackerPos.y, size: aSize, altitude: attackerAlt },
          { x: targetPos.x, y: targetPos.y, size: tSize, altitude: targetAlt },
          { gridSize: gs, snapToGrid: snap }
        );
        resolvedDistanceCells = Math.max(1, Math.round(dist3d.effectiveCells * 10) / 10);
      } else if (deliveryType === 'projectile') {
        resolvedDistanceCells = Math.max(6, Math.round(Math.hypot(6, altDiffFt / 5) * 10) / 10);
      } else {
        resolvedDistanceCells = Math.max(1, Math.round(Math.hypot(1, altDiffFt / 5) * 10) / 10);
      }

      const isExplicitMeleeDelivery = (deliveryType === 'melee' || deliveryType === 'dash') || (attackType !== 'spell' && !deliveryType && !req.body?.rangeLong);
      if (!dmOverride && isExplicitMeleeDelivery && altDiffFt >= 10) {
        const meleeReachCells = getEntityMeleeReachCells(attackerEntity || {}, state.bg3Items || []);
        if (resolvedDistanceCells > (meleeReachCells + 0.5)) {
          return res.status(400).json({
            error: `📏 Menzil Dışı (Havada): Hedef ${targetAlt} ft irtifada, yakın dövüş erişimi (${meleeReachCells} kare / ${resolvedDistanceCells} hücre) dışında.`,
            reasonCode: 'out_of_range_airborne'
          });
        }
      }

      const attackerEffects = rawAttackerEffects;
      const targetEffects = mergeEntityDefensesIntoEffects(targetEntity, rawTargetEffects);

      // Condition AC modifikatörleri (Acid -2, Hasted +2, Dazed pozitif DEX devre dışı)
      const condAcEval = targetAcIncludesConditions
        ? { acModifier: 0, disabledDexAc: 0, sources: [] }
        : computeConditionACModifier(targetEntity || {}, rawTargetEffects);
      const auraAcBonus = (!targetAcIncludesConditions && targetEntity?.activeAuraModifiers?.acBonus)
        ? Number(targetEntity.activeAuraModifiers.acBonus) || 0
        : 0;
      if (condAcEval.acModifier !== 0 || auraAcBonus !== 0) {
        safeAC = clampNumber(safeAC + condAcEval.acModifier + auraAcBonus, 0, 55);
      }

      // Merkezi Condition Saldırı Değerlendirmesi
      const isWeaponAtk = (attackType !== 'spell') || Boolean(weaponActionKey);
      const condAtkEval = evaluateAttackConditions({
        attackerEffects: rawAttackerEffects,
        targetEffects: rawTargetEffects,
        distanceCells: resolvedDistanceCells,
        isWeaponAttack: isWeaponAtk
      });

      const useBg3Rules = Boolean(
        attackerStats?.useBg3Math ||
        attackerEntity?.level != null ||
        targetEntity?.level != null
      );
      const attackerLevel = clampNumber(parseInt(attackerStats?.level ?? attackerEntity?.level ?? 1, 10) || 1, 1, 30);

      const hasAttackerSilenced = attackerEffects.some(e => e.effects?.silenced);
      const hasAttackerBlind = attackerEffects.some(e => e.effects?.blind || e.effects?.blinded || e.effects?.disadvantageOnAttacks);
      const hasAttackerAdvantage = attackerEffects.some(e => e.effects?.advantageOnAttacks);
      const hasAttackerHelped = attackerEffects.some(e => e.effects?.helped);
      const hasAttackerHidden = attackerEffects.some(e => e.effects?.hidden);
      const hasTargetDodging = targetEffects.some(e => e.effects?.dodging);
      const hasTargetPrepared = targetEffects.some(e => e.effects?.prepared || e.effects?.imposeDisadvantageOnAttackers || e.effects?.dodging);
      const hasTargetGrantAdvantage = targetEffects.some(e => e.effects?.grantAdvantageToAttackers);
      const hasTargetUnstoppable = targetEffects.some(e => e.effects?.unstoppable);
      const hasTargetLegacyAutoCrit = targetEffects.some(e => e.effects?.autoCritWhenHit) && !hasTargetUnstoppable;
      const hasTargetMeleeParalyzeCrit = Boolean(condAtkEval.autoCrit && !hasTargetUnstoppable);
      const hasTargetParalyzed = hasTargetLegacyAutoCrit || hasTargetMeleeParalyzeCrit;

      let targetMinAc = 0;
      targetEffects.forEach(e => {
        if (e.effects?.minAc && e.effects.minAc > targetMinAc) {
          targetMinAc = e.effects.minAc;
        }
      });
      if (targetMinAc > safeAC) {
        safeAC = targetMinAc;
      }

      const healRecipientEffects = effectiveHealTarget === 'target' ? targetEffects : attackerEffects;
      const hasMaxHeal = healRecipientEffects.some(e => e.effects?.maxHeal);

      let weakenMultiplier = 1;
      attackerEffects.forEach(e => {
        if (e.effects?.weakenDamageMultiplier != null && e.effects.weakenDamageMultiplier < weakenMultiplier) {
          weakenMultiplier = Number(e.effects.weakenDamageMultiplier);
        }
      });

      const physType = normalizeDamageType(physical?.damageType || physicalDamageType || 'slashing');
      const elem1Type = normalizeDamageType(element1?.damageType || 'fire');
      const elem2Type = normalizeDamageType(element2?.damageType || 'cold');
      const spellType = normalizeDamageType(spell?.damageType || physicalDamageType || 'magic');

      const physResOptions = buildDamageOptionsForType(targetEffects, physType);
      const elem1ResOptions = buildDamageOptionsForType(targetEffects, elem1Type);
      const elem2ResOptions = buildDamageOptionsForType(targetEffects, elem2Type);
      const magicResOptions = buildDamageOptionsForType(targetEffects, spellType);

      const isMeleeAtk = resolvedDistanceCells <= 1.5 && deliveryType !== 'projectile';
      const attackerCondItemMods = attackerEntity
        ? evaluateConditionalItemModifiers(
            attackerEntity,
            {
              attackType: attackType || 'physical',
              isWeapon: isWeaponAtk,
              isSpell: attackType === 'spell',
              isMelee: isMeleeAtk,
              isRanged: !isMeleeAtk,
              concentration: attackerEntity.concentration || (attackerPos?.concentration ?? null),
              targetEffects: rawTargetEffects
            },
            state.bg3Items || []
          )
        : null;
      const effectiveCritThreshold = Math.max(15, 20 - (attackerCondItemMods?.critThresholdReduction || 0));

      const matchedItemAbility = (itemAbilityKey && attackerEntity)
        ? generateItemGrantedAbilities(attackerEntity, state.bg3Items || [], state.attackPresets || [])
            .find(ab => ab.itemAbilityKey === String(itemAbilityKey).trim())
        : null;
      if (matchedItemAbility && matchedItemAbility.remainingCharges <= 0 && !dmOverride) {
        return res.status(400).json({
          error: `${matchedItemAbility.name} için kullanılabilir şarj kalmadı (${matchedItemAbility.restType}).`
        });
      }

      const effectiveAdvantage = Boolean(advantage || hasAttackerAdvantage || hasTargetGrantAdvantage || condAtkEval.hasConditionAdvantage || attackerCondItemMods?.grantAdvantage);
      const effectiveDisadvantage = Boolean(disadvantage || hasAttackerBlind || hasTargetPrepared || condAtkEval.hasConditionDisadvantage);

      const attacks = [];
      let totalDamage = 0;
      let totalHeal = 0;
      const onHitTriggeredEffects = [];
      const onHitSaveResults = [];
      const safeDmgMult = (damageMultiplier != null && Number.isFinite(Number(damageMultiplier)))
        ? Math.max(0.1, Math.min(4, Number(damageMultiplier)))
        : 1;

      const effectiveSpellLevel = clampNumber(parseInt(usedSpellLevel ?? baseSpellLevel ?? matchedAtkPreset?.baseSpellLevel ?? matchedAtkPreset?.spellLevel ?? 0, 10) || 0, 0, 9);
      const itemSaveDcBonusTop = attackerCondItemMods?.spellSaveDcBonus || 0;
      const computedSpellSaveDC = (useBg3Rules
        ? getBg3SpellSaveDC({ spellStatScore: safeStat, level: attackerLevel, extraBonus: safeBonus })
        : getHomebrewSpellDC(safeStat, safeBonus)) + itemSaveDcBonusTop;
      const effectiveRequiresConcentration = requiresConcentration !== undefined
        ? Boolean(requiresConcentration)
        : Boolean(matchedAtkPreset?.requiresConcentration);
      const isCastSpell = Boolean((attackType === 'spell' || effectiveSpellLevel >= 1) && !isSupportNature);
      let shieldAutoExecuted = false;
      let shieldAskMeta = null;
      let pendingCounterCandidate = null;
      const isMagicMissileCast = Boolean(matchedAtkPreset?.id === 'bg3_magic_missile' || /magic\s*missile|büyülü\s*ok/i.test(spellName || matchedAtkPreset?.name || ''));

      if (!skipReactions && (attackType === 'spell' || effectiveSpellLevel >= 1) && attacker?.id && state.combatState.active) {
        const csRes = await evaluateIncomingSpellCounterspell({
          casterType: attacker.type,
          casterId: attacker.id,
          incomingSpellLevel: effectiveSpellLevel,
          isSpell: true,
          spellName: spellName || matchedAtkPreset?.turkishName || matchedAtkPreset?.name || 'Büyü',
          allPresets: state.attackPresets
        });
        if (csRes.countered) {
          return res.json({
            attacks: [],
            totalDamage: 0,
            totalHeal: 0,
            countered: true,
            counteredBy: csRes.reactorName,
            counterspellResult: csRes.result,
            actionNature: effectiveNature,
            healTarget: effectiveHealTarget,
            lifestealPercent: safeLifesteal,
            attackType,
            autoHit: false,
            saveStat: saveStat || '',
            effectiveTargetAC: safeAC,
            distanceCells: resolvedDistanceCells,
            clearedAttackerEffects: [],
            statusEffectsToApply: [],
            statusNotes: {}
          });
        }
        if (csRes.pendingCandidate) {
          pendingCounterCandidate = csRes.pendingCandidate;
        }
      }

      const advState = (effectiveAdvantage && !effectiveDisadvantage)
        ? 'advantage'
        : (effectiveDisadvantage && !effectiveAdvantage ? 'disadvantage' : 'normal');
      const advReasonsList = [
        ...(condAtkEval.advantageSources || []).map(s => `↑ ${s.label}`),
        ...(condAtkEval.disadvantageSources || []).map(s => `↓ ${s.label}`),
        ...(attackerCondItemMods?.grantAdvantage ? ['↑ Eşya Avantajı'] : []),
        ...(hasTargetGrantAdvantage ? ['↑ Hedef Açık Veriyor'] : []),
        ...(hasTargetDodging ? ['↓ Savunmada (Dodge)'] : []),
        ...(hasAttackerBlind ? ['↓ Körlük/Dezavantaj'] : [])
      ];

        const resolvedActionName = spellName || matchedAtkPreset?.turkishName || matchedAtkPreset?.name || (attackType === 'spell' ? 'Büyü Saldırısı' : 'Saldırı');
      const firstHitLogDetails = {
        actionName: resolvedActionName,
        rollType: isGuaranteedHit ? 'auto' : (saveStat ? 'saving_throw' : 'attack_roll'),
        rollBreakdown: null,
        advantageState: advState,
        advantageReasons: advReasonsList,
        damageParts: [],
        isImmuneAll: false,
        sideEffects: []
      };

      if ((attackType === 'spell' || effectiveSpellLevel >= 1) && attacker?.id) {
        await executeTriggeredItemActions({
          actorType: attacker.type,
          actorId: attacker.id,
          trigger: 'on_spell_cast',
          context: {
            isSpell: true,
            attackType: 'spell',
            spellLevel: effectiveSpellLevel,
            targetType: target?.type || null,
            targetId: target?.id || null
          }
        });
      }

      let anyHit = false;
      let anySaveFailed = false;

      for (let i = 0; i < safeCount; i++) {
        if (attackType === 'spell' && hasAttackerSilenced) {
          attacks.push({
            index: i + 1,
            hit: false,
            halfDamageMiss: false,
            hitRoll: 0,
            modifiedRoll: 0,
            isCritical: false,
            isCritFail: true,
            damage: 0,
            heal: 0,
            breakdown: '🔇 ENGELLENDİ (Susturulmuş / Silenced: Büyü yapılamaz!)'
          });
          continue;
        }

        let hitRoll = 0;
        if (req.body.fixedD20 != null && Number.isFinite(Number(req.body.fixedD20))) {
          hitRoll = clampNumber(Number(req.body.fixedD20), 1, 20);
        } else if (effectiveAdvantage && !effectiveDisadvantage) {
          hitRoll = rollAdvantage(1, 20);
        } else if (effectiveDisadvantage && !effectiveAdvantage) {
          hitRoll = rollDisadvantage(1, 20);
        } else {
          hitRoll = rollDie(1, 20);
        }

        let statusRollBonus = 0;
        const rollBonusNotes = [];
        attackerEffects.forEach(e => {
          const rb = e.effects?.attackRollBonus;
          if (rb) {
            const rolled = (rb.max > 0 ? rollDie(rb.min || 1, rb.max) : 0) + (rb.flat || 0);
            if (rolled !== 0) {
              statusRollBonus += rolled;
              rollBonusNotes.push(`${e.label || e.name}: +${rolled}`);
            }
          } else if (e.effects?.attackRollDiceBonus === '1d4' || e.key === 'blessed') {
            const rolled = rollDie(1, 4);
            statusRollBonus += rolled;
            rollBonusNotes.push(`${e.label || 'Kutsanmış'}: +${rolled}`);
          }
          const rp = e.effects?.attackRollPenalty;
          if (rp) {
            const rolled = (rp.max > 0 ? rollDie(rp.min || 1, rp.max) : 0) + (rp.flat || 0);
            if (rolled !== 0) {
              statusRollBonus -= rolled;
              rollBonusNotes.push(`${e.label || e.name}: -${rolled}`);
            }
          } else if (e.effects?.attackRollDicePenalty === '1d4' || e.key === 'bane') {
            const rolled = rollDie(1, 4);
            statusRollBonus -= rolled;
            rollBonusNotes.push(`${e.label || 'Lanetli'}: -${rolled}`);
          }
        });

        const itemAtkBonus = attackerCondItemMods?.attackRollBonus || 0;
        if (itemAtkBonus !== 0) {
          rollBonusNotes.push(`Eşya: ${itemAtkBonus > 0 ? `+${itemAtkBonus}` : itemAtkBonus}`);
        }
        const auraAtkBonus = Number(attackerEntity?.activeAuraModifiers?.attackRollBonus || 0) || 0;
        if (auraAtkBonus !== 0) {
          rollBonusNotes.push(`Aura: ${auraAtkBonus > 0 ? `+${auraAtkBonus}` : auraAtkBonus}`);
        }
        const condFlatAtk = Number(condAtkEval?.attackFlatBonus || 0) || 0;
        if (condFlatAtk !== 0 && Array.isArray(condAtkEval?.attackFlatDetails)) {
          condAtkEval.attackFlatDetails.forEach(d => rollBonusNotes.push(d));
        }
        const elevAtkMod = computeElevationAttackModifier({
          isMeleeAttack: isMeleeAtk,
          isSaveSpell: Boolean(saveStat),
          isAutoHit: Boolean(isGuaranteedHit),
          attackerAltitude: attackerAlt,
          targetAltitude: targetAlt
        });
        if (elevAtkMod.bonus !== 0 && elevAtkMod.label) {
          rollBonusNotes.push(elevAtkMod.label);
        }
        const extraFlatAtk = clampNumber(parseInt(flatAttackBonus, 10) || 0, -10, 20);
        const attackBonusVal = (useBg3Rules
          ? getBg3AttackBonus({ statScore: safeStat, level: attackerLevel, proficient: true, extraBonus: safeBonus })
          : getHomebrewAttackModifier(safeStat, safeBonus)) + extraFlatAtk + itemAtkBonus + auraAtkBonus + condFlatAtk + elevAtkMod.bonus;
        const modifiedRoll = hitRoll + attackBonusVal + statusRollBonus;

        let isCritical = hitRoll >= effectiveCritThreshold;
        let isCritFail = hitRoll === 1;
        let isHit = false;
        let saveNote = null;

        let shieldPreventedHit = false;
        let magicMissileBlocked = false;

        if (isGuaranteedHit) {
          if (isMagicMissileCast && rawTargetEffects.some(e => e?.key === 'shielded' || e?.effects?.immuneMagicMissile)) {
            isHit = false;
            magicMissileBlocked = true;
          } else {
            isHit = true;
            isCritFail = false;
          }
        } else if (hasTargetLegacyAutoCrit) {
          isHit = true;
          isCritical = true;
        } else if (saveStat) {
          const itemSaveDcBonus = attackerCondItemMods?.spellSaveDcBonus || 0;
          const spellDC = (useBg3Rules
            ? getBg3SpellSaveDC({ spellStatScore: safeStat, level: attackerLevel, extraBonus: safeBonus })
            : getHomebrewSpellDC(safeStat, safeBonus)) + itemSaveDcBonus;
          let statKey = String(saveStat).toLowerCase();
          if (statKey === 'chr') statKey = 'cha';
          const upperSaveKey = statKey.toUpperCase();
          let targetStatVal = 10;
          let targetBonusVal = 0;
          let targetLevel = 1;
          let targetSaveProfs = [];

          if (target?.type === 'marker' && state.markers[target.id]) {
            const mTgt = state.markers[target.id];
            const st = mTgt.stats || {};
            targetStatVal = (statKey === 'cha' ? (mTgt.cha ?? st.cha ?? st.chr) : (mTgt[statKey] ?? st[statKey])) ?? 10;
            targetBonusVal = (statKey === 'cha' ? (st.cha_bonus ?? st.chr_bonus) : st[`${statKey}_bonus`]) ?? 0;
            targetLevel = clampNumber(parseInt(mTgt.level, 10) || 1, 1, 30);
            targetSaveProfs = Array.isArray(mTgt.savingThrowProficiencies || mTgt.saving_throw_proficiencies)
              ? (mTgt.savingThrowProficiencies || mTgt.saving_throw_proficiencies)
              : [];
          } else if (target?.type === 'character' && target.id) {
            const p = Object.values(state.players).find(pl => pl.character?.id === target.id || pl.id === target.id);
            if (p?.character) {
              const ch = p.character;
              const st = ch.stats || {};
              targetStatVal = (statKey === 'cha' ? (ch.cha ?? st.cha ?? st.chr) : (ch[statKey] ?? st[statKey])) ?? 10;
              targetBonusVal = (statKey === 'cha' ? (st.cha_bonus ?? st.chr_bonus) : st[`${statKey}_bonus`]) ?? 0;
              targetLevel = clampNumber(parseInt(ch.level, 10) || 1, 1, 30);
              targetSaveProfs = Array.isArray(ch.saving_throw_proficiencies || ch.savingThrowProficiencies)
                ? (ch.saving_throw_proficiencies || ch.savingThrowProficiencies)
                : [];
            }
          }
          const isTargetSaveProf = targetSaveProfs.map(s => String(s).toUpperCase()).includes(upperSaveKey);
          const saveProfBonus = isTargetSaveProf ? getProficiencyBonus(targetLevel) : 0;
          const auraSaveBonus = Number(targetEntity?.activeAuraModifiers?.saveBonus || 0) || 0;
          const targetMod = Math.floor((targetStatVal + targetBonusVal - 10) / 2) + saveProfBonus + auraSaveBonus;

          const condSaveEval = evaluateSavingThrow({
            targetEffects: rawTargetEffects,
            ability: statKey,
            rollFn: (min, max) => rollDie(min, max)
          });

          if (condSaveEval.autoFail) {
            isHit = true;
            isCritical = false;
            isCritFail = false;
            saveNote = `💥 [${upperSaveKey} Kurtarma Zarı]: OTOMATİK BAŞARISIZ (${condSaveEval.autoFailSources.map(s => s.label).join(', ')}) vs DC ${spellDC}`;
          } else {
            const saveRoll = condSaveEval.netAdvantage
              ? rollAdvantage(1, 20)
              : (condSaveEval.netDisadvantage ? rollDisadvantage(1, 20) : rollDie(1, 20));
            const targetTotalSave = saveRoll + targetMod + condSaveEval.bonusTotal;
            const saveSucceeded = targetTotalSave >= spellDC;
            isHit = !saveSucceeded;
            if (isHit) anySaveFailed = true;
            isCritical = false;
            isCritFail = false;
            const extraSaveNote = condSaveEval.bonusDetails.length > 0 ? ` [${condSaveEval.bonusDetails.join(', ')}]` : '';
            const advNote = condSaveEval.netAdvantage ? ' (Adv)' : (condSaveEval.netDisadvantage ? ' (Disadv)' : '');
            saveNote = saveSucceeded
              ? `🛡️ [${upperSaveKey} Kurtarma Zarı]: ${targetTotalSave} (Zar: ${saveRoll}${advNote}${targetMod >= 0 ? `+${targetMod}` : targetMod}${isTargetSaveProf ? ' +Prof' : ''}${extraSaveNote}) vs DC ${spellDC} -> BAŞARILI (${halfDamageOnMiss ? '½ Hasar' : 'Etkisiz'})`
              : `💥 [${upperSaveKey} Kurtarma Zarı]: ${targetTotalSave} (Zar: ${saveRoll}${advNote}${targetMod >= 0 ? `+${targetMod}` : targetMod}${isTargetSaveProf ? ' +Prof' : ''}${extraSaveNote}) vs DC ${spellDC} -> BAŞARISIZ (Tam Etki)`;
          }
        } else {
          isHit = isCritical || (!isCritFail && modifiedRoll >= safeAC);
          if (isHit && hasTargetMeleeParalyzeCrit) {
            isCritical = true;
          }
          if (isHit && !skipReactions && !isGuaranteedHit && state.combatState.active && target?.id) {
            const targetCombatant = state.combatState.combatants?.find(
              cb => String(cb.id) === String(target.id) || (cb.characterId && String(cb.characterId) === String(target.id))
            ) || null;
            const shEval = evaluateShieldReactionTrigger({
              hitRoll,
              modifiedRoll,
              targetAC: safeAC,
              isCritical,
              isAutoHit: false,
              defenderEntity: targetEntity || targetCombatant || {},
              defenderEffects: rawTargetEffects,
              defenderDeathSaves: getEntityDeathSaves(target.type, target.id),
              defenderCurrentHp: targetEntity ? (targetEntity.current_hp ?? targetEntity.hp ?? targetCombatant?.hpCurrent ?? 10) : (targetCombatant?.hpCurrent ?? 10),
              defenderTurnResources: targetCombatant?.turnResources || null,
              defenderIsMarker: target.type === 'marker',
              combatActive: true,
              allPresets: state.attackPresets
            });
            if (shEval.triggered) {
              const tgtPrefs = targetEntity?.reaction_preferences ?? targetEntity?.reactionPreferences ?? targetCombatant?.reaction_preferences;
              const effShMode = resolveEffectiveReactionMode('shield', tgtPrefs, state.combatState.reactionMode || 'interactive', target.type === 'marker');
              if (effShMode === 'auto') {
                if (!shieldAutoExecuted) {
                  await executeShieldReaction({
                    reactorType: target.type,
                    reactorId: target.id,
                    slotLevel: shEval.availableSlotLevels[0] || 1
                  });
                  safeAC = clampNumber(safeAC + 5, 0, 55);
                  shieldAutoExecuted = true;
                }
                isHit = false;
                shieldPreventedHit = true;
              } else if (effShMode === 'ask' && !shieldAskMeta) {
                shieldAskMeta = {
                  shieldEligible: true,
                  hitRoll,
                  modifiedRoll,
                  targetAC: safeAC,
                  isCritical,
                  isAutoHit: false,
                  attackType: attackType || 'physical'
                };
              }
            }
          }
        }

        if (isSupportNature) {
          const healRes = rollChannelDamage(healPool || {}, { forceMax: hasMaxHeal });
          let healAmount = healRes.damage + (hasHealDice ? safeExtra : 0);
          const healParts = [];

          if (healRes.breakdown) healParts.push(`Şifa Zarı: ${healRes.breakdown}`);
          if (hasHealDice && safeExtra > 0) healParts.push(`Ek Şifa: +${safeExtra}`);
          if (hasMaxHeal && healAmount > 0) healParts.push('(🌅 Umut Işığı: Maksimum Şifa!)');

          if (isCritical && healAmount > 0) {
            healAmount = Math.floor(healAmount * 1.5);
            healParts.push('(✨ KRİTİK ŞİFA x1.5)');
          }

          totalHeal += healAmount;

          let defaultSupportLabel = '✨ Aksiyon Başarılı';
          if (healAmount > 0) defaultSupportLabel = `💚 +${healAmount} Can`;
          else if (effectiveNature === 'summon' || spawnTokenConfig) defaultSupportLabel = `🌀 Çağrı: ${spawnTokenConfig?.name || 'Varlık Çağrıldı'}`;
          else if (effectiveNature === 'teleport') defaultSupportLabel = '⚡ Işınlanma Başarılı';
          else if (effectiveNature === 'cleanse') defaultSupportLabel = '✨ Arındırma / Temizleme Başarılı';
          else if (effectiveNature === 'hazard' || spawnTerrainConfig) defaultSupportLabel = `🌋 Arazi: ${spawnTerrainConfig?.name || 'Tehlikeli Alan'}`;
          else if (effectiveNature === 'utility') defaultSupportLabel = '🗣️ Sosyal / Rol Etkisi Devrede';
          else if (Array.isArray(statusEffectsToApply) && statusEffectsToApply.length > 0) {
            defaultSupportLabel = `✨ Etki: ${statusEffectsToApply.map(s => s.name).join(', ')}`;
          }

          attacks.push({
            index: i + 1,
            hit: true,
            halfDamageMiss: false,
            hitRoll,
            modifiedRoll,
            isCritical,
            isCritFail: false,
            damage: 0,
            heal: healAmount,
            breakdown: healParts.join(' | ') || defaultSupportLabel
          });
          continue;
        }

        if (!isHit) {
          let missDamage = 0;
          let missHeal = 0;
          let missReason = saveNote || (saveStat ? `KURTARMA BAŞARILI (${saveStat} Save - Iska)` : 'ISKA');

          if (halfDamageOnMiss && hasDmgDice) {
            let rawDmg = 0;
            const missParts = [];

            if (attackType === 'physical' || physical || element1 || element2) {
              const physRes = rollChannelDamage(physical, physResOptions);
              const elem1Res = rollChannelDamage(element1, elem1ResOptions);
              const elem2Res = rollChannelDamage(element2, elem2ResOptions);

              if (physRes.breakdown) missParts.push(`${getDamageTypeTurkish(physType)}: ${physRes.breakdown}`);
              if (elem1Res.breakdown) missParts.push(`${getDamageTypeTurkish(elem1Type)}: ${elem1Res.breakdown}`);
              if (elem2Res.breakdown) missParts.push(`${getDamageTypeTurkish(elem2Type)}: ${elem2Res.breakdown}`);

              rawDmg = physRes.damage + elem1Res.damage + elem2Res.damage + safeExtra;
              if (safeExtra > 0) missParts.push(`Manuel Ek: +${safeExtra}`);
            } else {
              const spellRes = rollSpellDamage(spell, magicResOptions);
              if (spellRes.breakdown) missParts.push(`${getDamageTypeTurkish(spellType)}: ${spellRes.breakdown}`);
              rawDmg = spellRes.damage + safeExtra;
              if (safeExtra > 0) missParts.push(`Manuel Ek: +${safeExtra}`);
            }

            if (weakenMultiplier < 1 && rawDmg > 0) {
              rawDmg = Math.floor(rawDmg * weakenMultiplier);
            }

            missDamage = rawDmg > 0 ? Math.max(1, Math.floor(rawDmg / 2)) : 0;
            totalDamage += missDamage;

            if (effectiveNature === 'hybrid' && safeLifesteal > 0 && missDamage > 0) {
              missHeal = Math.max(0, Math.floor(missDamage * (safeLifesteal / 100)));
              totalHeal += missHeal;
            }

            missReason = `KURTARMA / YARI HASAR (½ Hasar: ${missDamage}${missHeal > 0 ? `, 💚 Can Çalma: +${missHeal}` : ''}) [Ham: ${rawDmg}]`;
          } else {
            if (magicMissileBlocked) missReason = '🛡️ KALKAN (Shield): Büyülü Ok (Magic Missile) tamamen engellendi!';
            else if (shieldPreventedHit) missReason = '🛡️ KALKAN (Shield +5 AC) → ISKA!';
            else if (hasAttackerBlind) missReason = 'ISKA (Dezavantaj / Körlük)';
            else if (hasTargetDodging) missReason = 'ISKA (Hedef Savunmada / Dodging)';
            else if (hasTargetPrepared) missReason = 'ISKA (Hedef Koruması / Bulanıklık)';
          }

          attacks.push({
            index: i + 1,
            hit: false,
            halfDamageMiss: Boolean(halfDamageOnMiss && missDamage > 0),
            hitRoll,
            modifiedRoll,
            isCritical: false,
            isCritFail,
            damage: missDamage,
            heal: missHeal,
            breakdown: missReason
          });
          continue;
        }

        anyHit = true;
        let damage = 0;
        const breakdownParts = [];
        const structuredDmgParts = [];
        if (saveNote) breakdownParts.push(saveNote);
        if (rollBonusNotes.length > 0) breakdownParts.push(`Zar Bonusu [${rollBonusNotes.join(', ')}]`);
        if (isGuaranteedHit && hasDmgDice) breakdownParts.push('🎯 Kesin İsabet');

        if (attackType === 'physical' || physical || element1 || element2) {
          const physRes = rollChannelDamage(physical, { ...physResOptions, isCritical });
          const elem1Res = rollChannelDamage(element1, { ...elem1ResOptions, isCritical });
          const elem2Res = rollChannelDamage(element2, { ...elem2ResOptions, isCritical });

          if (physRes.breakdown) {
            breakdownParts.push(`${getDamageTypeTurkish(physType)}: ${physRes.breakdown}`);
            structuredDmgParts.push({
              label: resolvedActionName,
              formula: physRes.formula || physRes.breakdown,
              raw: physRes.rawDamage ?? physRes.damage,
              type: physType,
              multiplier: physRes.multiplier ?? 1,
              final: physRes.damage,
              modifierTag: physRes.modifierTag || null
            });
          }
          if (elem1Res.breakdown) {
            breakdownParts.push(`${getDamageTypeTurkish(elem1Type)}: ${elem1Res.breakdown}`);
            structuredDmgParts.push({
              label: `${getDamageTypeTurkish(elem1Type)} Eki`,
              formula: elem1Res.formula || elem1Res.breakdown,
              raw: elem1Res.rawDamage ?? elem1Res.damage,
              type: elem1Type,
              multiplier: elem1Res.multiplier ?? 1,
              final: elem1Res.damage,
              modifierTag: elem1Res.modifierTag || null
            });
          }
          if (elem2Res.breakdown) {
            breakdownParts.push(`${getDamageTypeTurkish(elem2Type)}: ${elem2Res.breakdown}`);
            structuredDmgParts.push({
              label: `${getDamageTypeTurkish(elem2Type)} Eki`,
              formula: elem2Res.formula || elem2Res.breakdown,
              raw: elem2Res.rawDamage ?? elem2Res.damage,
              type: elem2Type,
              multiplier: elem2Res.multiplier ?? 1,
              final: elem2Res.damage,
              modifierTag: elem2Res.modifierTag || null
            });
          }

          damage = physRes.damage + elem1Res.damage + elem2Res.damage + (hasDmgDice ? safeExtra : 0);
          if (hasDmgDice && safeExtra > 0) {
            breakdownParts.push(`Manuel Ek: +${safeExtra}`);
            structuredDmgParts.push({ label: 'Sabit Ek', formula: `+${safeExtra}`, raw: safeExtra, type: physType, multiplier: 1, final: safeExtra, modifierTag: null });
          }
        } else if (spell) {
          const spellRes = rollSpellDamage(spell, { ...magicResOptions, isCritical });
          if (spellRes.breakdown) {
            breakdownParts.push(`${getDamageTypeTurkish(spellType)}: ${spellRes.breakdown}`);
            structuredDmgParts.push({
              label: resolvedActionName,
              formula: spellRes.formula || spellRes.breakdown,
              raw: spellRes.rawDamage ?? spellRes.damage,
              type: spellType,
              multiplier: spellRes.multiplier ?? 1,
              final: spellRes.damage,
              modifierTag: spellRes.modifierTag || null
            });
          }
          damage = spellRes.damage + (hasDmgDice ? safeExtra : 0);
          if (hasDmgDice && safeExtra > 0) {
            breakdownParts.push(`Manuel Ek: +${safeExtra}`);
            structuredDmgParts.push({ label: 'Sabit Ek', formula: `+${safeExtra}`, raw: safeExtra, type: spellType, multiplier: 1, final: safeExtra, modifierTag: null });
          }
        }

        if (hasDmgDice || damage > 0) {
          attackerEffects.forEach(e => {
            const ed = e.effects?.extraDamageOnHit;
            if (ed && ed.max > 0) {
              const extraType = normalizeDamageType(ed.type || 'magic');
              const opts = buildDamageOptionsForType(targetEffects, extraType);
              if (!opts.isImmune) {
                let val = rollDie(ed.min || 1, ed.max);
                if (opts.isVulnerable) val *= 2;
                else if (opts.isResistant) val = Math.floor(val / 2);
                damage += val;
                breakdownParts.push(`⚔️ ${e.name}: +${val} ${getDamageTypeTurkish(extraType)}`);
              }
            }
          });

          targetEffects.forEach(e => {
            const et = e.effects?.extraDamageTakenOnHit;
            if (et && typeof et === 'object' && et.max > 0) {
              const extraType = normalizeDamageType(et.type || 'necrotic');
              const opts = buildDamageOptionsForType(targetEffects, extraType);
              if (!opts.isImmune) {
                let val = rollDie(et.min || 1, et.max);
                if (opts.isVulnerable) val *= 2;
                else if (opts.isResistant) val = Math.floor(val / 2);
                damage += val;
                breakdownParts.push(`🎯 ${e.label || e.name}: +${val} ${getDamageTypeTurkish(extraType)}`);
              }
            }
          });

          // Gaping Wounds (+2 Delici hasar sadece silah saldırılarında)
          if (condAtkEval.extraDamageOnHit > 0 && Array.isArray(condAtkEval.extraDamageParts)) {
            condAtkEval.extraDamageParts.forEach(part => {
              const pType = normalizeDamageType(part.type || 'piercing');
              const opts = buildDamageOptionsForType(targetEffects, pType);
              if (!opts.isImmune) {
                let val = Number(part.amount) || 0;
                if (opts.isVulnerable) val *= 2;
                else if (opts.isResistant) val = Math.floor(val / 2);
                if (val > 0) {
                  damage += val;
                  breakdownParts.push(`💢 ${part.label || 'Açık Yara'}: +${val} ${getDamageTypeTurkish(pType)}`);
                }
              }
            });
          }
        }

        // Kompleks Eşya Efektleri: Koşullu Ek Hasar + on_hit / on_crit Tetikleyicileri
        if (!isSupportNature) {
          if (Array.isArray(attackerCondItemMods?.extraDamageParts) && attackerCondItemMods.extraDamageParts.length > 0) {
            attackerCondItemMods.extraDamageParts.forEach(part => {
              const pType = normalizeDamageType(part.type || 'magic');
              const opts = buildDamageOptionsForType(targetEffects, pType);
              if (opts.isImmune) return;
              const baseRoll = rollSimpleDiceExpr(part, rollDie);
              let rawVal = baseRoll.total;
              let critNote = '';
              if (isCritical && part.dice) {
                const critRoll = rollSimpleDiceExpr({ dice: part.dice, flat: 0 }, rollDie);
                rawVal += critRoll.total;
                critNote = ' (Kritik)';
              }
              let finalVal = rawVal;
              if (opts.isVulnerable) finalVal *= 2;
              else if (opts.isResistant) finalVal = Math.floor(finalVal / 2);
              if (finalVal > 0) {
                damage += finalVal;
                breakdownParts.push(`✨ ${part.itemName} (${part.label}): +${finalVal} ${getDamageTypeTurkish(pType)}${critNote}`);
              }
            });
          }

          if (attacker?.id) {
            const inCombatAtk = state.combatState.active
              ? state.combatState.combatants?.find(cb => String(cb.id) === String(attacker.id) || (cb.characterId && String(cb.characterId) === String(attacker.id)))
              : null;
            const reqOnceSet = inCombatAtk ? null : new Set();
            const trigCtx = {
              isMelee: isMeleeAtk,
              isRanged: !isMeleeAtk,
              isWeapon: isWeaponAtk,
              isSpell: attackType === 'spell',
              attackCategory: attackType === 'spell' ? 'spell' : (isMeleeAtk ? 'melee' : 'ranged'),
              damageType: attackType === 'spell' ? spellType : physType,
              damageApplied: damage,
              targetHpAfter: targetEntity ? Math.max(0, Number(targetEntity.current_hp ?? targetEntity.hp ?? 0) - damage) : null,
              targetMaxHp: targetEntity ? Number(targetEntity.max_hp ?? targetEntity.maxHp ?? 0) : null,
              attackType: attackType || 'physical',
              targetType: target?.type || null,
              targetId: target?.id || null,
              deferDamageToCaller: true,
              targetEffects: rawTargetEffects,
              triggerDepth: 0
            };
            const onHitRes = await executeTriggeredItemActions({
              actorType: attacker.type,
              actorId: attacker.id,
              trigger: 'on_hit',
              context: trigCtx,
              oncePerTurnUsed: reqOnceSet
            });
            const onCritRes = isCritical
              ? await executeTriggeredItemActions({
                  actorType: attacker.type,
                  actorId: attacker.id,
                  trigger: 'on_crit',
                  context: trigCtx,
                  oncePerTurnUsed: reqOnceSet
                })
              : { bonusDamages: [] };

            [...(onHitRes.bonusDamages || []), ...(onCritRes.bonusDamages || [])].forEach(bd => {
              const bType = normalizeDamageType(bd.type || 'magic');
              const opts = buildDamageOptionsForType(targetEffects, bType);
              if (opts.isImmune) return;
              let val = Number(bd.total) || 0;
              if (opts.isVulnerable) val *= 2;
              else if (opts.isResistant) val = Math.floor(val / 2);
              if (val > 0) {
                damage += val;
                breakdownParts.push(`⚡ ${bd.itemName} (${bd.label}): +${val} ${getDamageTypeTurkish(bType)}`);
              }
            });
          }
        }

        if (weakenMultiplier < 1 && damage > 0) {
          damage = Math.floor(damage * weakenMultiplier);
          breakdownParts.push(`(🥀 Güçten Düşmüş ${weakenMultiplier}x)`);
        }

        if (isCritical && damage > 0) {
          if (hasTargetParalyzed) {
            breakdownParts.push('(⚡ FELÇ/UYKU OTO-KRİTİK — 2x Zar)');
          } else {
            breakdownParts.push('(✨ KRİTİK İSABET — 2x Zar)');
          }
        }

        if (safeDmgMult !== 1 && damage > 0) {
          damage = Math.max(1, Math.floor(damage * safeDmgMult));
          breakdownParts.push(`(🪓 Alan/Yarım Çarpan ${safeDmgMult}x → ${damage})`);
        }

        if (onHitSave && onHitSave.stat && !isSupportNature) {
          let upperOhStat = String(onHitSave.stat || 'CON').trim().toUpperCase();
          if (upperOhStat === 'CHR') upperOhStat = 'CHA';
          const saveDc = clampNumber(parseInt(onHitSave.dc, 10) || 12, 1, 40);
          let tgtSaveMod = 0;
          if (targetEntity) {
            const tgtEff = calculateEffectiveStats(targetEntity, state.bg3Items);
            tgtSaveMod = tgtEff.effectiveSavingThrows?.[upperOhStat] ?? 0;
          }
          const ohCondEval = evaluateSavingThrow({
            targetEffects: rawTargetEffects,
            ability: upperOhStat.toLowerCase(),
            rollFn: (min, max) => rollDie(min, max)
          });
          let ohRoll = 0;
          let ohTotal = 0;
          let ohPassed = false;
          if (!ohCondEval.autoFail) {
            ohRoll = ohCondEval.netAdvantage
              ? rollAdvantage(1, 20)
              : (ohCondEval.netDisadvantage ? rollDisadvantage(1, 20) : rollDie(1, 20));
            ohTotal = ohRoll + tgtSaveMod + ohCondEval.bonusTotal;
            ohPassed = ohTotal >= saveDc;
          }
          onHitSaveResults.push({
            stat: upperOhStat,
            roll: ohRoll,
            total: ohTotal,
            dc: saveDc,
            passed: ohPassed,
            autoFail: ohCondEval.autoFail,
            effectName: onHitSave.effectName || 'Etki',
            floatingText: onHitSave.floatingText || onHitSave.effectName || ''
          });
          if (ohPassed) {
            breakdownParts.push(`🛡️ [${upperOhStat} Save]: ${ohTotal} (${ohRoll}${tgtSaveMod >= 0 ? `+${tgtSaveMod}` : tgtSaveMod}) vs DC ${saveDc} → KURTULDU`);
          } else {
            const failTag = ohCondEval.autoFail
              ? 'OTOMATİK BAŞARISIZ'
              : `${ohTotal} (${ohRoll}${tgtSaveMod >= 0 ? `+${tgtSaveMod}` : tgtSaveMod})`;
            breakdownParts.push(`⚡ [${upperOhStat} Save]: ${failTag} vs DC ${saveDc} → BAŞARISIZ (${onHitSave.effectName})`);
            const alreadyQueued = onHitTriggeredEffects.some(e => e.name === onHitSave.effectName || (onHitSave.key && e.key === onHitSave.key));
            if (!alreadyQueued) {
              const condInstance = createConditionInstance({
                id: onHitSave.effectId || (`bg3_wa_${weaponActionKey || 'eff'}`),
                key: onHitSave.key || undefined,
                label: onHitSave.effectName || 'Silah Etkisi',
                icon: onHitSave.icon || '⚡',
                duration: clampNumber(parseInt(onHitSave.duration, 10) || 1, 1, 20),
                tickTiming: onHitSave.tickTiming || undefined,
                sourceTokenId: attacker?.id || null,
                effects: (onHitSave.effects && typeof onHitSave.effects === 'object') ? onHitSave.effects : {}
              });
              onHitTriggeredEffects.push(condInstance);
            }
          }
        }

        totalDamage += damage;

        let attackHeal = 0;
        if (effectiveNature === 'hybrid' || hasHealDice || safeLifesteal > 0) {
          const healRes = rollChannelDamage(healPool || {}, { forceMax: hasMaxHeal });
          let rolledHeal = healRes.damage;
          const healDetail = [];

          if (healRes.breakdown) healDetail.push(`${healRes.breakdown}`);

          const hasLifestealBuff = attackerEffects.some(e => e.effects?.lifesteal);
          const effectiveLs = safeLifesteal > 0 ? safeLifesteal : (hasLifestealBuff ? 50 : 0);
          if (effectiveLs > 0 && damage > 0) {
            const lifestealVal = Math.max(0, Math.floor(damage * (effectiveLs / 100)));
            rolledHeal += lifestealVal;
            healDetail.push(`%${effectiveLs} Çalma: +${lifestealVal}`);
          }

          if (isCritical && rolledHeal > 0) {
            rolledHeal = Math.floor(rolledHeal * 1.5);
            healDetail.push('(KRİTİK x1.5)');
          }

          attackHeal = rolledHeal;
          totalHeal += attackHeal;

          if (attackHeal > 0) {
            breakdownParts.push(`💚 Şifa: +${attackHeal} Can (${healDetail.join(' ') || attackHeal})`);
          }
        }

        if (breakdownParts.length === 0 && Array.isArray(statusEffectsToApply) && statusEffectsToApply.length > 0) {
          breakdownParts.push(`✨ Durum Etkisi: ${statusEffectsToApply.map(s => s.name).join(', ')}`);
        }

        const rollFormulaText = isGuaranteedHit
          ? '🎯 Otomatik İsabet'
          : (saveStat
            ? (saveNote || `${String(saveStat).toUpperCase()} Save vs DC ${computedSpellSaveDC}`)
            : `d20(${hitRoll}) ${attackBonusVal >= 0 ? `+${attackBonusVal}` : attackBonusVal}${elevAtkMod.bonus !== 0 ? ` (${elevAtkMod.label})` : ''}${statusRollBonus ? ` ${statusRollBonus >= 0 ? `+${statusRollBonus}` : statusRollBonus}(Durum)` : ''} = ${modifiedRoll} vs AC ${safeAC}`);
        const atkLogDet = {
          actionName: resolvedActionName,
          rollType: isGuaranteedHit ? 'auto' : (saveStat ? 'saving_throw' : 'attack_roll'),
          rollBreakdown: rollFormulaText,
          advantageState: advState,
          advantageReasons: advReasonsList,
          damageParts: structuredDmgParts,
          isImmuneAll: Boolean(structuredDmgParts.length > 0 && structuredDmgParts.every(dp => dp.multiplier === 0)),
          sideEffects: elevAtkMod.bonus !== 0 && elevAtkMod.label ? [elevAtkMod.label] : []
        };
        if (i === 0) {
          Object.assign(firstHitLogDetails, atkLogDet);
        }

        attacks.push({
          index: i + 1,
          hit: true,
          halfDamageMiss: false,
          hitRoll,
          modifiedRoll,
          isCritical,
          isCritFail: false,
          damage,
          heal: attackHeal,
          breakdown: breakdownParts.join(' | ') || `${damage}`,
          logDetails: atkLogDet
        });
      }

      const activeDmgOpts = attackType === 'physical' ? physResOptions : magicResOptions;
      const baseStatuses = Array.isArray(statusEffectsToApply) ? statusEffectsToApply : [];
      const rawAppliedConds = Array.isArray(appliedConditions)
        ? appliedConditions
        : (Array.isArray(matchedAtkPreset?.appliedConditions) ? matchedAtkPreset.appliedConditions : []);
      const mergedStatuses = deduplicateConditionInputs([...baseStatuses, ...onHitTriggeredEffects]);
      const dedupedAppliedConditions = deduplicateConditionInputs(rawAppliedConds);
      const normSaveAb = saveStat ? (String(saveStat).toLowerCase() === 'chr' ? 'cha' : String(saveStat).toLowerCase()) : null;

      // 3. Aşama hata düzeltmesi + 4. Aşama Görünmezlik kuralı:
      // Saldırı İSABET ETSE DE ISKALASA DA (`ISKA`), bg3_ca_hidden, bg3_ca_helped ve normal invisible kalkar!
      const clearedAttackerEffects = [];
      if (attacker?.type && attacker?.id && !isSupportNature) {
        const toClear = evaluateOffensiveActionClearances(rawAttackerEffects, true);
        toClear.forEach(item => {
          removeStatusEffectFromTarget(attacker.type, attacker.id, item.id, { silent: false });
          clearedAttackerEffects.push(item);
        });
      }

      if (!anyHit && !isGuaranteedHit && !isSupportNature && attacks.length > 0 && attacks.every(a => !a.hit && !a.halfDamageMiss)) {
        if (attacker?.id) {
          await executeTriggeredItemActions({
            actorType: attacker.type,
            actorId: attacker.id,
            trigger: 'on_miss',
            context: {
              isMelee: isMeleeAtk,
              isRanged: !isMeleeAtk,
              isWeapon: isWeaponAtk,
              isSpell: attackType === 'spell',
              attackType: attackType || 'physical',
              targetType: target?.type || null,
              targetId: target?.id || null,
              triggerDepth: 0
            }
          });
        }
        if (target?.id && target.type !== 'ground') {
          await executeTriggeredItemActions({
            actorType: target.type,
            actorId: target.id,
            trigger: 'on_evade',
            context: {
              isMelee: isMeleeAtk,
              isRanged: !isMeleeAtk,
              isWeapon: isWeaponAtk,
              isSpell: attackType === 'spell',
              attackType: attackType || 'physical',
              attackerType: attacker?.type || null,
              attackerId: attacker?.id || null,
              triggerDepth: 0
            }
          });
        }
      }

      if (!skipReactions && target?.id && (shieldAskMeta || pendingCounterCandidate)) {
        recordAttackSnapshot(attacker?.type, attacker?.id, target.type, target.id, {
          shieldMeta: shieldAskMeta,
          pendingCounterCandidate,
          effectiveSpellLevel
        });
      }

      res.json({
        attacks,
        totalDamage,
        totalHeal,
        actionNature: effectiveNature,
        healTarget: effectiveHealTarget,
        lifestealPercent: safeLifesteal,
        attackType,
        autoHit: isGuaranteedHit,
        saveStat: saveStat || '',
        effectiveTargetAC: safeAC,
        distanceCells: resolvedDistanceCells,
        shieldTriggered: shieldAutoExecuted,
        shieldReactionEligible: Boolean(shieldAskMeta),
        counterspellEligible: Boolean(pendingCounterCandidate),
        effectiveSpellLevel,
        clearedAttackerEffects,
        cleanseTags: Array.isArray(cleanseTags) ? cleanseTags : [],
        reviveDead: Boolean(reviveDead),
        reduceMaxHp: Boolean(reduceMaxHp),
        spawnTerrainConfig: spawnTerrainConfig || null,
        spawnTokenConfig: spawnTokenConfig || null,
        statusEffectsToApply: mergedStatuses,
        appliedConditions: dedupedAppliedConditions,
        skillEffects,
        saveFailed: Boolean(anySaveFailed),
        anyHit: Boolean(anyHit),
        requiresConcentration: effectiveRequiresConcentration,
        spellSaveDC: computedSpellSaveDC,
        saveDc: computedSpellSaveDC,
        saveAbility: normSaveAb,
        structuredLogDetails: attacks[0]?.logDetails || {
          ...firstHitLogDetails,
          rollBreakdown: attacks[0]?.breakdown || (saveStat ? `${String(saveStat).toUpperCase()} Save` : `AC ${safeAC}`)
        },
        onHitSaveResult: onHitSaveResults[0] || null,
        onHitSaveResults,
        weaponActionKey: weaponActionKey || null,
        itemAbilityKey: itemAbilityKey || null,
        isItemAbility: Boolean(itemAbilityKey),
        itemConditionalEffects: attackerCondItemMods?.activeSources || [],
        statusNotes: {
          attackerBlind: hasAttackerBlind,
          attackerSilenced: hasAttackerSilenced,
          attackerAdvantage: hasAttackerAdvantage,
          attackerHelped: hasAttackerHelped,
          attackerHidden: hasAttackerHidden,
          targetDodging: hasTargetDodging,
          targetPrepared: hasTargetPrepared,
          targetGrantAdvantage: hasTargetGrantAdvantage,
          targetParalyzed: hasTargetParalyzed,
          halfDamageOnMiss: Boolean(halfDamageOnMiss),
          targetImmune: activeDmgOpts.isImmune,
          targetResistant: activeDmgOpts.isResistant,
          targetVulnerable: activeDmgOpts.isVulnerable,
          damageType: activeDmgOpts.trName
        }
      });
    } catch (err) {
      console.error('Saldırı hesaplama hatası:', err);
      res.status(500).json({ error: 'Saldırı hesaplanamadı.' });
    }
  });

  // ---- Hasar, Şifa, Can Çalma, Arındırma, Misilleme, Çağrı & Alan Etkisi Uygula ----
  async function executeApplyDamageBody(body = {}, options = {}) {
    const emitIndividualImpact = options.emitIndividualImpact !== false;
    const deferVisualHpMs = Number.isFinite(Number(options.deferVisualHpMs)) ? Math.max(0, Number(options.deferVisualHpMs)) : 0;
    const batchIdOpt = options.batchId ? String(options.batchId) : null;
    const deferCombatStateEmit = Boolean(options.deferCombatStateEmit);

      const {
        targetType,
        targetId,
        damage,
        heal,
        healTarget,
        attackerType,
        attackerId,
        actionNature,
        statusEffectsToApply,
        cleanseTags,
        reviveDead,
        reduceMaxHp,
        spawnTerrainConfig,
        spawnTokenConfig,
        targetX,
        targetY,
        isCritical,
        attackType,
        damageType,
        impactId,
        castBatchId,
        isAreaOrSelf,
        senderSocketId,
        attackOutcomes,
        weaponActionKey,
        onHitFloatingText,
        requiresConcentration,
        appliedConditions,
        spellName,
        presetId,
        saveDc,
        saveAbility,
        distanceCells,
        isMelee,
        itemAbilityKey,
        isTriggeredEffect,
        skillEffects: rawSkillEffects,
        pushCells,
        pullCells,
        saveFailed,
        skipCasterSelfOnce,
        isChainBounce,
        dmOverride,
        actionName,
        attackerName,
        targetName,
        logDetails
      } = body || {};

      const isMeleeHit = distanceCells != null ? Number(distanceCells) <= 1.5 : Boolean(isMelee);

      const safeDamage = clampNumber(damage, 0, 99999);
      let safeHeal = clampNumber(heal, 0, 99999);
      const safeAttackOutcomes = Array.isArray(attackOutcomes)
        ? attackOutcomes.slice(0, 20).map(o => ({
            hit: Boolean(o?.hit),
            damage: clampNumber(o?.damage, 0, 99999),
            isCritical: Boolean(o?.isCritical),
            attackType: o?.attackType === 'spell' ? 'spell' : 'physical',
            damageType: truncateStr(String(o?.damageType || damageType || 'slashing'), 30)
          }))
        : null;

      function emitCombatImpact(tType, tId, dmgVal) {
        if (!emitIndividualImpact) return;
        if (dmgVal > 0) {
          io.emit('attackHitImpact', {
            targetType: tType,
            targetId: tId,
            damage: dmgVal,
            isCritical: Boolean(isCritical),
            attackType: attackType || 'physical',
            damageType: damageType || 'slashing',
            impactId: impactId || null,
            senderSocketId: senderSocketId || null,
            attackOutcomes: safeAttackOutcomes
          });
        } else if (Array.isArray(safeAttackOutcomes) && safeAttackOutcomes.some(o => !o.hit)) {
          io.emit('attackMissImpact', {
            targetType: tType,
            targetId: tId,
            missCount: safeAttackOutcomes.filter(o => !o.hit).length,
            attackType: attackType || 'physical',
            impactId: impactId || null,
            senderSocketId: senderSocketId || null,
            attackOutcomes: safeAttackOutcomes
          });
        }
      }

      const targetEffects = getTokenActiveEffects(targetType, targetId);
      const hasShelter = targetEffects.some(e => e.effects?.shelter || e.effects?.immune_all);

      let damageApplied = safeDamage;
      let targetPreDamageHp = null;
      if (hasShelter && safeDamage > 0) {
        damageApplied = 0;
        io.emit('logMessage', { message: '🛡️ Barınak / Dokunulmazlık: Hasar tamamen engellendi!', color: '#3498db' });
      }

      if (Array.isArray(cleanseTags) && cleanseTags.length > 0 && targetId && (targetType === 'character' || targetType === 'marker')) {
        const currentEffs = [...getTokenActiveEffects(targetType, targetId)];
        const cleansedNames = [];
        currentEffs.forEach(eff => {
          const effTags = Array.isArray(eff.tags) ? eff.tags.map(t => String(t).toLowerCase()) : [];
          const effName = String(eff.name || '').toLowerCase();
          const r = eff.effects || {};
          const matches = cleanseTags.some(tag => {
            const t = String(tag).toLowerCase();
            if (effTags.includes(t) || effName.includes(t)) return true;
            if (t === 'poison' && (r.dotDamage?.type === 'poison' || /zehir|poison/i.test(effName))) return true;
            if (t === 'blindness' && (r.blind || /kör|blind/i.test(effName))) return true;
            if (t === 'paralysis' && (r.paralyzed || /felç|paraly|hold/i.test(effName))) return true;
            if (t === 'stun' && (r.noActions || /sersem|stun/i.test(effName))) return true;
            if (t === 'charm' && (r.breakOnDamage || /büyüle|charm|delilik|kahkaha|hipno/i.test(effName))) return true;
            if (t === 'fear' && (/kork|fear|fright|dehşet|panik/i.test(effName))) return true;
            if (t === 'curse' && (r.extraDamageTakenOnHit || r.attackRollPenalty || /lanet|curse|hex|bane/i.test(effName))) return true;
            if (t === 'disease' && (r.vuln_all || /veba|hastal|contagion|sickness/i.test(effName))) return true;
            if (t === 'movement' && (r.immobilized || (r.movementMultiplier != null && r.movementMultiplier < 1))) return true;
            if (t === 'bleed' && (/kanama|bleed/i.test(effName))) return true;
            return false;
          });
          if (matches && eff.id) {
            cleansedNames.push(eff.name);
            removeStatusEffectFromTarget(targetType, targetId, eff.id);
          }
        });
        if (cleansedNames.length > 0) {
          io.emit('logMessage', {
            message: `✨ [ARINDIRMA]: Hedef üzerindeki olumsuz durumlar temizlendi: ${cleansedNames.join(', ')}!`,
            color: '#38bdf8'
          });
        }
      }

      if (Array.isArray(cleanseTags) && cleanseTags.some(t => String(t).toLowerCase() === 'wet')) {
        const tx = parseInt(targetX) || 300;
        const ty = parseInt(targetY) || 300;
        for (const [mid, m] of Object.entries(state.markers)) {
          if (m.objectType === 'terrain' && (m.objectConfig?.theme === 'water' || /su|water|sis|fog/i.test(m.name || ''))) {
            const dist = Math.hypot((m.x || 0) - tx, (m.y || 0) - ty);
            if (dist <= (m.objectConfig?.radius || 150) + 120) {
              delete state.markers[mid];
              io.emit('removeMarker', mid);
              io.emit('logMessage', {
                message: `💨 [SU YOK ETME]: "${m.name}" alanı buharlaştırılarak yok edildi!`,
                color: '#38bdf8'
              });
            }
          }
        }
      }

      if (safeHeal > 0) {
        const healRecType = healTarget === 'self' ? attackerType : targetType;
        const healRecId = healTarget === 'self' ? attackerId : targetId;
        const recEffects = getTokenActiveEffects(healRecType, healRecId);
        const recDs = getEntityDeathSaves(healRecType, healRecId);
        if (recDs.status === 'dead' && !reviveDead) {
          safeHeal = 0;
          io.emit('logMessage', {
            message: '💀 [Ölü Hedef]: Ölü hedefler normal iyileştirme ile diriltilemez (Diriltme büyüsü / DM müdahalesi gerekir).',
            color: '#ef4444'
          });
        } else if (recEffects.some(e => e.effects?.preventHealing)) {
          safeHeal = 0;
          io.emit('logMessage', {
            message: '🦴 [Mezar Soğuğu / Bone Chilled]: Hedef üzerindeki iyileşme (Şifa) etkisi engellendi!',
            color: '#ef4444'
          });
        }
      }

      const atkSnapMeta = targetId ? consumeAttackSnapshot(attackerType, attackerId, targetType, targetId) : null;
      const preDamageSnapshot = (targetId && (targetType === 'character' || targetType === 'marker'))
        ? captureEntityDamageSnapshot(targetType, targetId)
        : null;

      const matchedPreset = presetId ? state.attackPresets.find(p => p.id === presetId) : null;
      const skillEff = normalizeSkillEffects(
        rawSkillEffects ||
        matchedPreset?.skillEffects ||
        matchedPreset?.dice_pools?._meta?.skillEffects ||
        {}
      );
      const effectiveActionTitle = actionName || spellName || matchedPreset?.turkishName || matchedPreset?.name || (attackType === 'spell' ? 'Büyü' : 'Saldırı');
      const effectiveReqConcentration = requiresConcentration !== undefined
        ? Boolean(requiresConcentration)
        : Boolean(matchedPreset?.requiresConcentration || skillEff.grantsAura?.requiresConcentration);
      const effectiveSpellName = spellName || matchedPreset?.turkishName || matchedPreset?.englishName || matchedPreset?.name || 'Odaklanma Büyüsü';
      const effectiveCastBatchId = castBatchId || impactId || null;
      const effectiveIsAreaOrSelf = Boolean(
        isAreaOrSelf ||
        spawnTerrainConfig ||
        spawnTokenConfig ||
        skillEff.grantsAura ||
        ['summon', 'hazard', 'teleport'].includes(actionNature || matchedPreset?.actionNature || '')
      );

      let activeConcObj = null;
      let serverHandledTeleport = false;
      if (effectiveReqConcentration && attackerType && attackerId && attackerType !== 'ground') {
        activeConcObj = startConcentration({
          casterType: attackerType,
          casterId: attackerId,
          spellName: effectiveSpellName,
          spellId: presetId || null,
          castBatchId: effectiveCastBatchId,
          isAreaOrSelf: effectiveIsAreaOrSelf
        });
      }

      // skillEffects: HP Maliyeti (hpCost), before_hit / to_ground ışınlanma, grantsAura ve selfEffects (cast başına 1 kez)
      if (!skipCasterSelfOnce && !isTriggeredEffect && !isChainBounce && attackerType && attackerId && attackerType !== 'ground') {
        if (skillEff.hpCost > 0) {
          const atkDesc = resolveTargetDescriptor(attackerType, attackerId);
          if (atkDesc) {
            if (atkDesc.marker && atkDesc.marker.hp != null) {
              const curAtkHp = Number(atkDesc.marker.hp) || 0;
              if (!dmOverride && curAtkHp <= skillEff.hpCost) {
                return { success: false, error: `Yetersiz HP (>${skillEff.hpCost} gerekir)`, reasonCode: 'insufficient_hp_cost' };
              }
              const nextAtkHp = Math.max(1, curAtkHp - skillEff.hpCost);
              atkDesc.marker.hp = nextAtkHp;
              emitMarkerEventScoped(io, state, 'updateMarkerData', atkDesc.marker);
              syncCombatantHp(atkDesc.targetId, nextAtkHp, atkDesc.marker.maxHp);
              io.emit('logMessage', { message: `🩸 [${atkDesc.name}] ${effectiveActionTitle} için -${skillEff.hpCost} HP harcadı (Kalan: ${nextAtkHp}).`, color: '#ef4444' });
            } else if (atkDesc.character) {
              const curAtkHp = Number(atkDesc.character.current_hp ?? atkDesc.character.hp_current ?? 0);
              if (!dmOverride && curAtkHp <= skillEff.hpCost) {
                return { success: false, error: `Yetersiz HP (>${skillEff.hpCost} gerekir)`, reasonCode: 'insufficient_hp_cost' };
              }
              const nextAtkHp = Math.max(1, curAtkHp - skillEff.hpCost);
              atkDesc.character.current_hp = nextAtkHp;
              atkDesc.character.hp_current = nextAtkHp;
              if (atkDesc.character.id) queueBg3CharPatch(atkDesc.character.id, { current_hp: nextAtkHp });
              syncCombatantHp(atkDesc.targetId, nextAtkHp, atkDesc.character.max_hp || 10);
              if (atkDesc.socketId) {
                io.emit('characterUpdated', {
                  id: atkDesc.socketId,
                  characterId: atkDesc.character.id,
                  updates: { current_hp: nextAtkHp, hp_current: nextAtkHp }
                });
              }
              io.emit('logMessage', { message: `🩸 [${atkDesc.name}] ${effectiveActionTitle} için -${skillEff.hpCost} HP harcadı (Kalan: ${nextAtkHp}).`, color: '#ef4444' });
            }
          }
        }

        if (skillEff.teleportToTarget && (skillEff.teleportToTarget.mode === 'before_hit' || (skillEff.teleportToTarget.mode === 'to_ground' && targetType === 'ground'))) {
          await applySafeTeleport({
            actorType: attackerType,
            actorId: attackerId,
            targetX: targetType === 'ground' ? targetX : null,
            targetY: targetType === 'ground' ? targetY : null,
            targetTokenType: targetType !== 'ground' ? targetType : null,
            targetTokenId: targetType !== 'ground' ? targetId : null,
            maxRangeCells: skillEff.teleportToTarget.rangeCells || 12,
            reason: effectiveActionTitle
          });
          serverHandledTeleport = true;
        }

        if (skillEff.grantsAura) {
          grantTokenAura({
            ownerType: attackerType,
            ownerId: attackerId,
            auraConfig: skillEff.grantsAura,
            durationRounds: skillEff.grantsAura.durationRounds || 10,
            requiresConcentration: Boolean(skillEff.grantsAura.requiresConcentration || effectiveReqConcentration),
            linkedConcentrationId: activeConcObj?.id || null,
            spellName: effectiveSpellName
          });
        }

        if (skillEff.selfEffects) {
          await executeAtomicEffectsBundle({
            actorType: attackerType,
            actorId: attackerId,
            targetType,
            targetId,
            effects: skillEff.selfEffects,
            sourceLabel: effectiveActionTitle,
            triggerDepth: 0,
            linkedConcentrationId: activeConcObj?.id || null,
            spellName: effectiveSpellName
          });
        }
      }

      const incomingStatuses = Array.isArray(statusEffectsToApply) ? statusEffectsToApply : [];
      const incomingAppliedConds = appliedConditions !== undefined
        ? (Array.isArray(appliedConditions) ? appliedConditions : [])
        : ((incomingStatuses.length > 0 || safeDamage > 0 || safeHeal > 0 || ['buff', 'heal', 'utility', 'hazard', 'summon'].includes(actionNature || ''))
            && Array.isArray(matchedPreset?.appliedConditions)
          ? matchedPreset.appliedConditions
          : []);
      const rawAppliedList = deduplicateConditionInputs([
        ...incomingStatuses,
        ...incomingAppliedConds
      ]);

      let bonusTempHpFromStatus = 0;
      let bonusMaxHpFromStatus = 0;
      const effRecipientType = (targetType === 'ground' && actionNature === 'teleport') ? attackerType : targetType;
      const effRecipientId = (targetType === 'ground' && actionNature === 'teleport') ? attackerId : targetId;
      if (rawAppliedList.length > 0 && effRecipientId && (effRecipientType === 'character' || effRecipientType === 'marker')) {
        rawAppliedList.forEach(rawEff => {
          if (rawEff && rawEff.customCondition && typeof applyCustomOrCanonicalStatusEffect === 'function') {
            applyCustomOrCanonicalStatusEffect(effRecipientType, effRecipientId, {
              ...rawEff,
              duration: rawEff.duration ?? rawEff.customCondition.duration ?? 2,
              saveDc: rawEff.saveDc || saveDc || null,
              saveAbility: rawEff.saveAbility || saveAbility || null
            }, {
              sourceTokenId: rawEff.sourceTokenId || attackerId || null,
              sourceType: rawEff.sourceType || attackerType || null,
              spellName: rawEff.spellName || (effectiveReqConcentration ? effectiveSpellName : null),
              linkedConcentrationId: rawEff.linkedConcentrationId || (activeConcObj ? activeConcObj.id : null)
            });
            return;
          }
          const enriched = createConditionInstance({
            ...rawEff,
            sourceTokenId: rawEff.sourceTokenId || attackerId || null,
            sourceType: rawEff.sourceType || attackerType || null,
            spellName: rawEff.spellName || (effectiveReqConcentration ? effectiveSpellName : null),
            linkedConcentrationId: rawEff.linkedConcentrationId || (activeConcObj ? activeConcObj.id : null),
            saveDc: rawEff.saveDc || saveDc || null,
            saveAbility: rawEff.saveAbility || saveAbility || null
          });
          if (rawEff.id) enriched.id = rawEff.id;
          applyStatusEffectToTarget(effRecipientType, effRecipientId, enriched);
          if (enriched.effects?.tempHp > 0) {
            bonusTempHpFromStatus += Number(enriched.effects.tempHp) || 0;
          }
          if (enriched.effects?.increaseMaxHp > 0) {
            bonusMaxHpFromStatus += Number(enriched.effects.increaseMaxHp) || 0;
          }
        });
      }
      const targetTempHpGain = (effRecipientType === targetType && effRecipientId === targetId) ? bonusTempHpFromStatus : 0;

      let targetNewHp = null;
      let targetMaxHpVal = null;
      let targetTempHpVal = 0;
      let targetTempHpAbsorbed = 0;
      let deathSaveTransitionResult = null;
      const targetFloatingTexts = [];

      if (targetType === 'character' && targetId) {
        const liveEntry = Object.entries(state.players).find(
          ([, p]) => p.character && String(p.character.id) === String(targetId)
        );
        let charData = null;
        if (liveEntry) {
          const c = liveEntry[1].character;
          charData = {
            current_hp: c.current_hp ?? c.hp_current ?? 10,
            max_hp: c.max_hp ?? c.hp_max ?? 10,
            temp_hp: c.temp_hp ?? c.tempHp ?? 0,
            name: c.name
          };
        } else if (supabase) {
          const { data: dbChar, error: fetchErr } = await supabase
            .from('bg3_characters')
            .select('current_hp, max_hp, temp_hp, name')
            .eq('id', targetId)
            .single();
          if (fetchErr) throw fetchErr;
          charData = dbChar;
        }
        if (!charData) throw new Error('Karakter bulunamadı.');

        const oldHp = charData.current_hp || 0;
        targetPreDamageHp = oldHp;
        const oldTempHp = charData.temp_hp || 0;
        const deathWardEff = getTokenActiveEffects('character', targetId).find(e => e.effects?.deathWard);
        const { newHp, newTempHp, tempHpAbsorbed, effectiveMaxHp, totalTargetGain, deathWardTriggered } = calculateCombatHpOutcome({
          oldHp,
          oldTempHp,
          maxHp: charData.max_hp || 10,
          damageApplied,
          safeHeal,
          healTarget,
          targetTempHpGain,
          bonusMaxHpFromStatus,
          reduceMaxHp,
          reviveDead,
          hasDeathWard: Boolean(deathWardEff)
        });

        if (deathWardTriggered && deathWardEff) {
          removeStatusEffectFromTarget('character', targetId, deathWardEff.id);
          io.emit('logMessage', {
            message: `👼 [${deathWardEff.name}]: ${charData.name || 'Hedef'} ölümcül darbeden korundu ve 1 HP ile hayatta kaldı!`,
            color: '#facc15'
          });
        }

        targetNewHp = newHp;
        targetMaxHpVal = effectiveMaxHp;
        targetTempHpVal = newTempHp;
        targetTempHpAbsorbed = tempHpAbsorbed;

        const charUpdates = { current_hp: newHp, temp_hp: newTempHp };
        if (effectiveMaxHp !== charData.max_hp) {
          charUpdates.max_hp = effectiveMaxHp;
        }

        const clientUpdates = {
          current_hp: newHp,
          hp_current: newHp,
          temp_hp: newTempHp,
          tempHp: newTempHp,
          max_hp: effectiveMaxHp,
          hp_max: effectiveMaxHp
        };

        if (liveEntry) {
          const [socketId, playerData] = liveEntry;
          Object.assign(playerData.character, clientUpdates);
          io.emit('characterUpdated', {
            id: socketId,
            deferVisualHpMs,
            batchId: batchIdOpt,
            updates: clientUpdates
          });
          syncCombatantHp(socketId, newHp, effectiveMaxHp);
        } else {
          syncCombatantHp(targetId, newHp, effectiveMaxHp);
        }

        queueBg3CharPatch(targetId, charUpdates);

        deathSaveTransitionResult = await handleEntityHpTransition('character', targetId, {
          oldHp,
          newHp,
          damageApplied,
          tempHpAbsorbed,
          maxHp: effectiveMaxHp,
          isCritical: Boolean(isCritical),
          isMeleeAttack: isMeleeHit,
          isHeal: totalTargetGain > 0 && damageApplied === 0,
          reviveDead: Boolean(reviveDead)
        });

        emitCombatImpact('character', targetId, damageApplied);

        if (totalTargetGain > 0) {
          if (emitIndividualImpact) {
            io.emit('combatHealImpact', {
              recipientType: 'character',
              recipientId: targetId,
              targetType: 'character',
              targetId: targetId,
              heal: totalTargetGain,
              amount: totalTargetGain,
              newHp,
              maxHp: effectiveMaxHp,
              recipientName: charData.name,
              impactId,
              senderSocketId
            });
          } else {
            targetFloatingTexts.push({ text: `+${totalTargetGain} HP`, color: '#10b981' });
          }
          io.emit('logMessage', {
            message: `💚 [ŞİFA / KORUMA] ${charData.name || 'Hedef'} +${totalTargetGain} Can Puanı Kazandı! (${newHp}/${effectiveMaxHp})`,
            color: '#10b981'
          });
        }
      } else if (targetType === 'marker' && targetId) {
        if (state.markers[targetId] && state.markers[targetId].hp != null) {
          const oldHp = state.markers[targetId].hp;
          targetPreDamageHp = oldHp;
          const oldTempHp = state.markers[targetId].tempHp || 0;
          const deathWardEff = getTokenActiveEffects('marker', targetId).find(e => e.effects?.deathWard);
          const { newHp, newTempHp, tempHpAbsorbed, effectiveMaxHp, totalTargetGain, deathWardTriggered } = calculateCombatHpOutcome({
            oldHp,
            oldTempHp,
            maxHp: state.markers[targetId].maxHp != null ? state.markers[targetId].maxHp : 99999,
            damageApplied,
            safeHeal,
            healTarget,
            targetTempHpGain,
            bonusMaxHpFromStatus,
            reduceMaxHp,
            reviveDead,
            hasDeathWard: Boolean(deathWardEff)
          });

          if (reduceMaxHp && damageApplied > 0) {
            state.markers[targetId].maxHp = effectiveMaxHp;
          } else if (bonusMaxHpFromStatus > 0 && state.markers[targetId].maxHp != null) {
            state.markers[targetId].maxHp = effectiveMaxHp;
          }

          if (deathWardTriggered && deathWardEff) {
            removeStatusEffectFromTarget('marker', targetId, deathWardEff.id);
            io.emit('logMessage', {
              message: `👼 [${deathWardEff.name}]: "${state.markers[targetId].name}" ölümcül darbeden korundu ve 1 HP ile hayatta kaldı!`,
              color: '#facc15'
            });
          }

          state.markers[targetId].hp = newHp;
          state.markers[targetId].tempHp = newTempHp;
          targetNewHp = newHp;
          targetMaxHpVal = state.markers[targetId].maxHp ?? effectiveMaxHp;
          targetTempHpVal = newTempHp;
          targetTempHpAbsorbed = tempHpAbsorbed;

          emitMarkerEventScoped(io, state, 'updateMarkerData', deferVisualHpMs > 0 ? { ...state.markers[targetId], deferVisualHpMs, batchId: batchIdOpt } : state.markers[targetId]);
          syncCombatantHp(targetId, state.markers[targetId].hp, state.markers[targetId].maxHp);
          checkMarkerDestructionHooks(targetId, 'attack_damage');

          deathSaveTransitionResult = await handleEntityHpTransition('marker', targetId, {
            oldHp,
            newHp,
            damageApplied,
            tempHpAbsorbed,
            maxHp: effectiveMaxHp,
            isCritical: Boolean(isCritical),
            isMeleeAttack: isMeleeHit,
            isHeal: totalTargetGain > 0 && damageApplied === 0,
            reviveDead: Boolean(reviveDead)
          });

          emitCombatImpact('marker', targetId, damageApplied);

          if (totalTargetGain > 0) {
            if (emitIndividualImpact) {
              io.emit('combatHealImpact', {
                recipientType: 'marker',
                recipientId: targetId,
                targetType: 'marker',
                targetId: targetId,
                heal: totalTargetGain,
                amount: totalTargetGain,
                newHp: state.markers[targetId].hp,
                maxHp: state.markers[targetId].maxHp,
                recipientName: state.markers[targetId].name,
                impactId,
                senderSocketId
              });
            } else {
              targetFloatingTexts.push({ text: `+${totalTargetGain} HP`, color: '#10b981' });
            }
            io.emit('logMessage', {
              message: `💚 [ŞİFA / KORUMA] "${state.markers[targetId].name}" +${totalTargetGain} Can Puanı Kazandı! (${state.markers[targetId].hp}/${state.markers[targetId].maxHp || '?'})`,
              color: '#10b981'
            });
          }
        }
      }

      if (damageApplied > 0 && targetId) {
        const currentTargetEffects = [...getTokenActiveEffects(targetType, targetId)];

        currentTargetEffects.forEach(eff => {
          if (eff.effects?.breakOnDamage && eff.id) {
            const justApplied = Array.isArray(statusEffectsToApply) && statusEffectsToApply.some(s => s.name === eff.name);
            if (!justApplied) {
              removeStatusEffectFromTarget(targetType, targetId, eff.id);
              io.emit('logMessage', {
                message: `💥 [ETKİ BOZULDU]: Alınan hasar nedeniyle "${eff.name}" etkisi kırıldı!`,
                color: '#f59e0b'
              });
            }
          }
        });

        if (attackerType && attackerId && !(attackerType === targetType && attackerId === targetId)) {
          for (const eff of currentTargetEffects) {
            const td = eff.effects?.thornsDamage;
            if (td && td.max > 0) {
              const thornsVal = rollDie(td.min || 1, td.max);
              const thornsType = normalizeDamageType(td.type || 'cold');
              if (thornsVal > 0) {
                if (attackerType === 'marker' && state.markers[attackerId] && state.markers[attackerId].hp != null) {
                  const oldAtkHp = state.markers[attackerId].hp;
                  const newAtkHp = Math.max(0, oldAtkHp - thornsVal);
                  state.markers[attackerId].hp = newAtkHp;
                  emitMarkerEventScoped(io, state, 'updateMarkerData', state.markers[attackerId]);
                  syncCombatantHp(attackerId, newAtkHp, state.markers[attackerId].maxHp);
                  checkMarkerDestructionHooks(attackerId, 'thorns_damage');
                  checkConcentrationOnDamage('marker', attackerId, thornsVal);
                  await handleEntityHpTransition('marker', attackerId, {
                    oldHp: oldAtkHp,
                    newHp: newAtkHp,
                    damageApplied: thornsVal,
                    maxHp: state.markers[attackerId].maxHp || 10
                  });
                  io.emit('attackHitImpact', { targetType: 'marker', targetId: attackerId, damage: thornsVal, isCritical: false, attackType: 'spell', damageType: thornsType });
                } else if (attackerType === 'character') {
                  const pEntry = Object.entries(state.players).find(([, p]) => p.character && String(p.character.id) === String(attackerId));
                  let atkData = null;
                  if (pEntry) {
                    const c = pEntry[1].character;
                    atkData = { current_hp: c.current_hp ?? c.hp_current ?? 0, max_hp: c.max_hp ?? c.hp_max ?? 10, name: c.name };
                  } else if (supabase) {
                    const resDb = await supabase.from('bg3_characters').select('current_hp, max_hp, name').eq('id', attackerId).single();
                    atkData = resDb?.data || null;
                  }
                  if (atkData) {
                    const oldAtkHp = atkData.current_hp || 0;
                    const newAtkHp = Math.max(0, oldAtkHp - thornsVal);
                    if (pEntry) {
                      const [sId, pData] = pEntry;
                      pData.character.current_hp = newAtkHp;
                      pData.character.hp_current = newAtkHp;
                      io.emit('characterUpdated', {
                        id: sId,
                        updates: { current_hp: newAtkHp, hp_current: newAtkHp, max_hp: atkData.max_hp, hp_max: atkData.max_hp }
                      });
                      syncCombatantHp(sId, newAtkHp, atkData.max_hp);
                    } else {
                      syncCombatantHp(attackerId, newAtkHp, atkData.max_hp);
                    }
                    queueBg3CharPatch(attackerId, { current_hp: newAtkHp });
                    checkConcentrationOnDamage('character', attackerId, thornsVal);
                    await handleEntityHpTransition('character', attackerId, {
                      oldHp: oldAtkHp,
                      newHp: newAtkHp,
                      damageApplied: thornsVal,
                      maxHp: atkData.max_hp || 10
                    });
                    io.emit('attackHitImpact', { targetType: 'character', targetId: attackerId, damage: thornsVal, isCritical: false, attackType: 'spell', damageType: thornsType });
                  }
                }
                io.emit('logMessage', {
                  message: `🛡️⚡ [MİSİLLEME — ${eff.name}]: Saldırana ${thornsVal} ${getDamageTypeTurkish(thornsType)} misilleme hasarı yansıtıldı!`,
                  color: '#38bdf8'
                });
              }
            }
          }
        }

        // Kompleks Eşya Efektleri: Savunmacının `on_damaged` tetikleyicileri (Sonsuz döngü koruması!)
        if (!isTriggeredEffect) {
          await executeTriggeredItemActions({
            actorType: targetType,
            actorId: targetId,
            trigger: 'on_damaged',
            context: {
              isTriggeredEffect: Boolean(isTriggeredEffect),
              isMelee: isMeleeHit,
              isRanged: !isMeleeHit,
              attackType: attackType || 'physical',
              damageApplied,
              damageType: damageType || 'slashing',
              attackerType: attackerType || null,
              attackerId: attackerId || null
            }
          });
        }
      }

      // 4. Aşama: Hasar alan hedef odaklanıyorsa otomatik CON Save / 0 HP bozulma kontrolü
      let concentrationCheckResult = null;
      if (targetId && (targetType === 'character' || targetType === 'marker')) {
        if (damageApplied > 0) {
          concentrationCheckResult = checkConcentrationOnDamage(targetType, targetId, damageApplied);
        } else if (targetNewHp !== null && targetNewHp <= 0) {
          breakConcentration(targetType, targetId, { reason: '0 HP (Baygın / Ölü)' });
        }
      }

      // Kompleks Eşya Efektleri: Saldıranın `on_kill` tetikleyicisi
      if (
        damageApplied > 0 &&
        targetPreDamageHp != null &&
        targetPreDamageHp > 0 &&
        targetNewHp === 0 &&
        attackerType &&
        attackerId &&
        !(attackerType === targetType && attackerId === targetId) &&
        !isTriggeredEffect
      ) {
        await executeTriggeredItemActions({
          actorType: attackerType,
          actorId: attackerId,
          trigger: 'on_kill',
          context: {
            isTriggeredEffect: Boolean(isTriggeredEffect),
            isMelee: isMeleeHit,
            isRanged: !isMeleeHit,
            attackType: attackType || 'physical',
            targetType,
            targetId
          }
        });
      }

      if (safeHeal > 0 && healTarget === 'self' && attackerType && attackerId) {
        if (attackerType === 'character') {
          const playerEntry = Object.entries(state.players).find(
            ([, p]) => p.character && String(p.character.id) === String(attackerId)
          );
          let atkCharData = null;
          if (playerEntry) {
            const c = playerEntry[1].character;
            atkCharData = { current_hp: c.current_hp ?? c.hp_current ?? 0, max_hp: c.max_hp ?? c.hp_max ?? 10, name: c.name };
          } else if (supabase) {
            const resDb = await supabase
              .from('bg3_characters')
              .select('current_hp, max_hp, name')
              .eq('id', attackerId)
              .single();
            atkCharData = resDb?.data || null;
          }

          if (atkCharData) {
            const currentHp = (attackerId === targetId && targetType === 'character' && targetNewHp !== null)
              ? targetNewHp
              : (atkCharData.current_hp || 0);
            const healedHp = Math.min(atkCharData.max_hp || 99999, currentHp + safeHeal);

            if (playerEntry) {
              const [socketId, pData] = playerEntry;
              pData.character.current_hp = healedHp;
              pData.character.hp_current = healedHp;
              ensureAliveStateWhenPositiveHp('character', attackerId, healedHp, { emitUpdates: false, persistDb: false });
              io.emit('characterUpdated', {
                id: socketId,
                characterId: attackerId,
                updates: {
                  current_hp: healedHp,
                  hp_current: healedHp,
                  max_hp: atkCharData.max_hp,
                  hp_max: atkCharData.max_hp,
                  ...(healedHp > 0 ? { death_saves: pData.character.death_saves, deathSaves: pData.character.deathSaves, isDead: false } : {})
                }
              });
              syncCombatantHp(socketId, healedHp, atkCharData.max_hp);
            } else {
              ensureAliveStateWhenPositiveHp('character', attackerId, healedHp, { emitUpdates: false, persistDb: false });
              syncCombatantHp(attackerId, healedHp, atkCharData.max_hp);
            }
            queueBg3CharPatch(attackerId, { current_hp: healedHp });

            io.emit('combatHealImpact', {
              recipientType: 'character',
              recipientId: attackerId,
              targetType: 'character',
              targetId: attackerId,
              heal: safeHeal,
              amount: safeHeal,
              newHp: healedHp,
              maxHp: atkCharData.max_hp,
              recipientName: atkCharData.name,
              impactId,
              senderSocketId
            });

            io.emit('logMessage', {
              message: `💚 [CAN ÇALMA / ŞİFA] ${atkCharData.name || 'Saldıran'} +${safeHeal} Can Yeniledi! (${healedHp}/${atkCharData.max_hp})`,
              color: '#10b981'
            });
          }
        } else if (attackerType === 'marker') {
          if (state.markers[attackerId] && state.markers[attackerId].hp != null) {
            const mAttacker = state.markers[attackerId];
            const maxHp = mAttacker.maxHp != null ? mAttacker.maxHp : 99999;
            const currentHp = (attackerId === targetId && targetType === 'marker' && targetNewHp !== null)
              ? targetNewHp
              : (mAttacker.hp || 0);

            mAttacker.hp = Math.min(maxHp, currentHp + safeHeal);
            ensureAliveStateWhenPositiveHp('marker', attackerId, mAttacker.hp, { emitUpdates: false, persistDb: false });
            emitMarkerEventScoped(io, state, 'updateMarkerData', mAttacker);
            syncCombatantHp(attackerId, mAttacker.hp, mAttacker.maxHp);

            io.emit('combatHealImpact', {
              recipientType: 'marker',
              recipientId: attackerId,
              targetType: 'marker',
              targetId: attackerId,
              heal: safeHeal,
              amount: safeHeal,
              newHp: mAttacker.hp,
              maxHp: mAttacker.maxHp,
              recipientName: mAttacker.name,
              impactId,
              senderSocketId
            });

            io.emit('logMessage', {
              message: `💚 [CAN ÇALMA / ŞİFA] "${mAttacker.name}" +${safeHeal} Can Yeniledi! (${mAttacker.hp}/${maxHp})`,
              color: '#10b981'
            });
          }
        }
      }

      let spawnedTerrain = null;
      const spawnedTokens = [];
      if (spawnTerrainConfig && typeof spawnTerrainConfig === 'object' && spawnTerrainConfig.name) {
        let baseX = clampNumber(parseInt(targetX) || 0, 50, 9900);
        let baseY = clampNumber(parseInt(targetY) || 0, 50, 9900);
        if (!targetX && !targetY) {
          if (targetType === 'marker' && state.markers[targetId]) {
            baseX = state.markers[targetId].x || 300;
            baseY = state.markers[targetId].y || 300;
          } else {
            const pEntry = Object.values(state.players).find(p => p.id === targetId || p.character?.id === targetId || p.id === attackerId || p.character?.id === attackerId);
            if (pEntry) {
              baseX = pEntry.x || 300;
              baseY = pEntry.y || 300;
            }
          }
        }
        const radPx = clampNumber((spawnTerrainConfig.radiusCells || 2) * 50, 50, 600);
        const cx = baseX;
        const cy = baseY;
        const pts = [];
        for (let i = 0; i < 8; i++) {
          const ang = (i / 8) * Math.PI * 2;
          const r = radPx * (0.88 + Math.sin(i * 3) * 0.12);
          pts.push({ x: Math.round(cx + Math.cos(ang) * r), y: Math.round(cy + Math.sin(ang) * r) });
        }
        const resolvedTerrainStatus = [];
        if (spawnTerrainConfig.statusPresetId) {
          const foundSt = state.customStatusPresets.find(s => s.id === spawnTerrainConfig.statusPresetId) ||
                          COMPREHENSIVE_STATUS_PRESETS.find(s => s.id === spawnTerrainConfig.statusPresetId);
          if (foundSt) resolvedTerrainStatus.push(foundSt);
        }
        if (resolvedTerrainStatus.length === 0 && Array.isArray(statusEffectsToApply) && statusEffectsToApply.length > 0) {
          resolvedTerrainStatus.push(...statusEffectsToApply);
        }

        const scaledFogForSurf = state.fogState
          ? scaleFogGeometryToMap(state.fogState, state.fogState.refWidth || 2000, state.fogState.refHeight || 1500)
          : { walls: [], interiors: [], elevationZones: [] };
        const groundElev = getGroundElevationAt(cx, cy, scaledFogForSurf, { mode: 'walk', currentAltitude: 0 });

        let casterSaveDc = Number(saveDc);
        if (!Number.isFinite(casterSaveDc) || casterSaveDc <= 0) {
          const casterChar = attackerType === 'character'
            ? Object.values(state.players || {}).find(p => p?.character?.id === attackerId || p?.id === attackerId)?.character
            : state.markers?.[attackerId];
          if (casterChar) {
            casterSaveDc = getBg3SpellSaveDC(casterChar, matchedPreset?.stat || 'INT');
          }
        }

        const terrainId = 'marker_terrain_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
        const normSurf = normalizeSurfaceRecord({
          ...spawnTerrainConfig,
          id: terrainId,
          shape: 'circle',
          points: pts,
          radiusPx: radPx,
          cx,
          cy,
          elevationFt: groundElev,
          damageExpr: spawnTerrainConfig.damageDice ?? spawnTerrainConfig.damageExpr,
          durationRounds: spawnTerrainConfig.duration ?? spawnTerrainConfig.durationRounds,
          saveDc: Number.isFinite(Number(spawnTerrainConfig.saveDc)) && Number(spawnTerrainConfig.saveDc) > 0
            ? Number(spawnTerrainConfig.saveDc)
            : (Number.isFinite(casterSaveDc) && casterSaveDc > 0 ? casterSaveDc : undefined),
          linkedConcentrationId: activeConcObj ? activeConcObj.id : null,
          casterType: attackerType || null,
          casterId: attackerId || null,
          sourceSpellId: presetId || null,
          sourceSpellName: effectiveSpellName || null
        });
        const terrainMarker = toTerrainMarkerRecord(normSurf);
        if (resolvedTerrainStatus.length > 0) {
          terrainMarker.objectConfig.statusEffects = resolvedTerrainStatus;
        }
        terrainMarker.objectConfig.radius = radPx;
        terrainMarker.objectConfig.triggerTiming = 'round';
        terrainMarker.objectConfig.targetFilter = 'all';

        state.markers[terrainId] = terrainMarker;
        spawnedTerrain = terrainMarker;
        if (activeConcObj) {
          activeConcObj.isAreaOrSelf = true;
          activeConcObj.spawnedMarkerIds = Array.from(new Set([...(activeConcObj.spawnedMarkerIds || []), terrainId]));
        }
        emitMarkerEventScoped(io, state, 'newMarker', terrainMarker);
        io.emit('logMessage', {
          message: `${normSurf.icon} [YÜZEY OLUŞTU]: "${normSurf.name}" sahneye yayıldı (${normSurf.durationRounds > 0 ? `${normSurf.durationRounds} Tur` : 'Kalıcı'}).`,
          color: normSurf.strokeColor || '#e67e22'
        });
        await handleTerrainHazardPulse(terrainId, {
          skipDurationDecrement: true,
          skipStatusForTargets: (rawAppliedList.length > 0 && effRecipientId) ? [`${effRecipientType}:${effRecipientId}`] : []
        });
        if (!isTriggeredEffect && typeof applySurfaceElementalReactionsAtPoint === 'function') {
          await applySurfaceElementalReactionsAtPoint({
            x: cx,
            y: cy,
            points: pts,
            radiusPx: radPx,
            surfaceType: normSurf.surfaceType,
            damageType: normSurf.damageType,
            extinguishWater: normSurf.surfaceType === 'water',
            elevationFt: groundElev,
            excludeSurfaceId: terrainId,
            isTriggeredEffect: false
          });
        }
      }

      if (spawnTokenConfig && typeof spawnTokenConfig === 'object' && spawnTokenConfig.name) {
        let baseX = clampNumber(parseInt(targetX) || 0, 50, 9900);
        let baseY = clampNumber(parseInt(targetY) || 0, 50, 9900);
        if (!targetX && !targetY) {
          if (attackerType === 'marker' && state.markers[attackerId]) {
            baseX = (state.markers[attackerId].x || 300) + 60;
            baseY = (state.markers[attackerId].y || 300);
          } else {
            const pEntry = Object.values(state.players).find(p => p.id === attackerId || p.character?.id === attackerId);
            if (pEntry) {
              baseX = (pEntry.x || 300) + 60;
              baseY = (pEntry.y || 300);
            } else {
              baseX = 350;
              baseY = 350;
            }
          }
        }
        const sumId = 'marker_summon_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
        const tokenSize = (spawnTokenConfig.size && spawnTokenConfig.size <= 5) ? spawnTokenConfig.size * 50 : (spawnTokenConfig.size || 50);
        const chaVal = spawnTokenConfig.stats?.cha ?? spawnTokenConfig.stats?.chr ?? 10;
        const summonMarker = {
          id: sumId,
          x: Math.round(baseX - tokenSize / 2),
          y: Math.round(baseY - tokenSize / 2),
          committedX: Math.round(baseX - tokenSize / 2),
          committedY: Math.round(baseY - tokenSize / 2),
          name: spawnTokenConfig.name,
          color: spawnTokenConfig.color || '#38bdf8',
          imgUrl: spawnTokenConfig.imgUrl || null,
          hp: spawnTokenConfig.hp || 20,
          maxHp: spawnTokenConfig.maxHp || spawnTokenConfig.hp || 20,
          tempHp: 0,
          ac: spawnTokenConfig.ac || 13,
          ac_bonus: 0,
          level: spawnTokenConfig.level ?? 1,
          speed: spawnTokenConfig.speed ?? 30,
          visionRange: spawnTokenConfig.visionRange ?? 6,
          initiativeBonus: spawnTokenConfig.initiativeBonus ?? 0,
          stats: {
            str: spawnTokenConfig.stats?.str ?? 14, str_bonus: spawnTokenConfig.stats?.str_bonus ?? 0,
            dex: spawnTokenConfig.stats?.dex ?? 14, dex_bonus: spawnTokenConfig.stats?.dex_bonus ?? 0,
            con: spawnTokenConfig.stats?.con ?? 14, con_bonus: spawnTokenConfig.stats?.con_bonus ?? 0,
            int: spawnTokenConfig.stats?.int ?? 10, int_bonus: spawnTokenConfig.stats?.int_bonus ?? 0,
            wis: spawnTokenConfig.stats?.wis ?? 12, wis_bonus: spawnTokenConfig.stats?.wis_bonus ?? 0,
            cha: chaVal, cha_bonus: spawnTokenConfig.stats?.cha_bonus ?? spawnTokenConfig.stats?.chr_bonus ?? 0,
            chr: chaVal, chr_bonus: spawnTokenConfig.stats?.chr_bonus ?? spawnTokenConfig.stats?.cha_bonus ?? 0
          },
          size: tokenSize,
          isMarker: true,
          objectType: 'creature',
          activeEffects: [],
          assignedAttacks: Array.isArray(spawnTokenConfig.assignedAttacks) && spawnTokenConfig.assignedAttacks.length > 0
            ? spawnTokenConfig.assignedAttacks
            : ['preset_atk_longsword']
        };
        state.markers[sumId] = summonMarker;
        spawnedTokens.push(summonMarker);
        emitMarkerEventScoped(io, state, 'newMarker', summonMarker);

        if (state.combatState.active) {
          const roll = Math.floor(Math.random() * 20) + 1;
          const dexStat = summonMarker.stats.dex;
          const dexMod = getAbilityModifier(dexStat);
          const initExtra = summonMarker.initiativeBonus || 0;
          const initMod = getBg3InitiativeModifier({ dex: dexStat, initiativeBonus: initExtra });
          state.combatState.combatants.push({
            id: summonMarker.id,
            name: summonMarker.name,
            color: summonMarker.color,
            imgUrl: summonMarker.imgUrl,
            isMarker: true,
            role: 'marker',
            hpCurrent: summonMarker.hp,
            hpMax: summonMarker.maxHp,
            tempHp: summonMarker.tempHp || 0,
            ac: summonMarker.ac,
            ac_bonus: 0,
            stats: summonMarker.stats,
            dexStat,
            dexMod,
            chrStat: dexMod,
            chrBonus: initExtra,
            chrMod: initMod,
            roll,
            total: roll + initMod,
            isDead: false,
            objectType: 'creature',
            activeEffects: [],
            assignedAttacks: summonMarker.assignedAttacks
          });
          emitCombatStateScoped(io, state);
        }

        io.emit('logMessage', {
          message: `🌀 [ÇAĞRI BÜYÜSÜ]: "${summonMarker.name}" (${summonMarker.hp} HP, ${summonMarker.ac} AC) savaş alanına çağrıldı!`,
          color: '#38bdf8'
        });
      }

      if (!serverHandledTeleport && actionNature === 'teleport' && attackerType && attackerId && (targetX != null || targetY != null)) {
        const destX = clampNumber(parseInt(targetX) || 300, 0, 19900);
        const destY = clampNumber(parseInt(targetY) || 300, 0, 19900);
        if (attackerType === 'marker' && state.markers[attackerId]) {
          state.markers[attackerId].x = destX;
          state.markers[attackerId].y = destY;
          state.markers[attackerId].committedX = destX;
          state.markers[attackerId].committedY = destY;
          io.emit('updateTokenPosition', { id: attackerId, x: destX, y: destY });
          io.emit('logMessage', {
            message: `🌀 [IŞINLANMA]: "${state.markers[attackerId].name}" (${destX}, ${destY}) konumuna ışınlandı!`,
            color: '#a855f7'
          });
        } else if (attackerType === 'character') {
          const pEntry = Object.entries(state.players).find(([, p]) => p.id === attackerId || (p.character && String(p.character.id) === String(attackerId)));
          if (pEntry) {
            const [sId, pData] = pEntry;
            pData.x = destX;
            pData.y = destY;
            pData.committedX = destX;
            pData.committedY = destY;
            io.emit('updateTokenPosition', { id: sId, x: destX, y: destY });
            io.emit('logMessage', {
              message: `🌀 [IŞINLANMA]: "${pData.character?.name || 'Karakter'}" (${destX}, ${destY}) konumuna ışınlandı!`,
              color: '#a855f7'
            });
          }
        }
      }

      // BG3 Silah Yeteneği (Weapon Action) Kullanım Hakkı & Token Üstü Durum Bildirimi
      if (weaponActionKey && attackerType && attackerId) {
        const cleanWaKey = String(weaponActionKey || '').trim().toLowerCase();
        if (cleanWaKey) {
          if (attackerType === 'marker' && state.markers[attackerId]) {
            const mAtk = state.markers[attackerId];
            const prevUsed = Array.isArray(mAtk.used_weapon_actions) ? mAtk.used_weapon_actions : [];
            if (!prevUsed.includes(cleanWaKey)) {
              mAtk.used_weapon_actions = [...prevUsed, cleanWaKey];
              emitMarkerEventScoped(io, state, 'updateMarkerData', mAtk);
              if (state.combatState.active) {
                const c = state.combatState.combatants.find(it => it.id === attackerId);
                if (c) c.used_weapon_actions = [...mAtk.used_weapon_actions];
                emitCombatStateScoped(io, state);
              }
            }
          } else if (attackerType === 'character') {
            const pEntry = Object.entries(state.players).find(
              ([sid, p]) => sid === attackerId || (p.character && String(p.character.id) === String(attackerId))
            );
            if (pEntry) {
              const [sid, pData] = pEntry;
              const prevUsed = Array.isArray(pData.character.used_weapon_actions) ? pData.character.used_weapon_actions : [];
              if (!prevUsed.includes(cleanWaKey)) {
                const nextUsed = [...prevUsed, cleanWaKey];
                pData.character.used_weapon_actions = nextUsed;
                if (pData.character.id) {
                  queueBg3CharPatch(pData.character.id, { used_weapon_actions: nextUsed });
                }
                io.emit('characterUpdated', {
                  id: sid,
                  characterId: pData.character.id,
                  updates: { used_weapon_actions: nextUsed }
                });
                if (state.combatState.active) {
                  const c = state.combatState.combatants.find(it => it.id === sid || (pData.character.id && String(it.characterId) === String(pData.character.id)));
                  if (c) c.used_weapon_actions = [...nextUsed];
                  if (!deferCombatStateEmit) emitCombatStateScoped(io, state);
                }
              }
            } else if (supabase) {
              try {
                const { data: dbChar } = await supabase
                  .from('bg3_characters')
                  .select('id, used_weapon_actions')
                  .eq('id', attackerId)
                  .single();
                if (dbChar) {
                  const prevUsed = Array.isArray(dbChar.used_weapon_actions) ? dbChar.used_weapon_actions : [];
                  if (!prevUsed.includes(cleanWaKey)) {
                    const nextUsed = [...prevUsed, cleanWaKey];
                    queueBg3CharPatch(attackerId, { used_weapon_actions: nextUsed });
                  }
                }
              } catch (dbErr) {
                console.error('Weapon action fallback DB hatası:', dbErr.message);
              }
            }
          }
        }
      }

      // Kompleks Eşya Aktif Yeteneği (itemAbilityKey) Şarj Tüketimi (Büyü Slotu Harcamaz)
      if (itemAbilityKey && attackerType && attackerId) {
        const cleanItemAbKey = String(itemAbilityKey || '').trim();
        if (cleanItemAbKey) {
          if (attackerType === 'marker' && state.markers[attackerId]) {
            const mAtk = state.markers[attackerId];
            const matchedAb = generateItemGrantedAbilities(mAtk, state.bg3Items || [], state.attackPresets || [])
              .find(ab => ab.itemAbilityKey === cleanItemAbKey);
            const cap = matchedAb?.maxCharges || 1;
            const chargeRes = consumeItemAbilityCharge(mAtk.item_ability_uses, cleanItemAbKey, cap);
            if (chargeRes.consumed) {
              mAtk.item_ability_uses = chargeRes.nextUses;
              emitMarkerEventScoped(io, state, 'updateMarkerData', mAtk);
              if (state.combatState.active) {
                const c = state.combatState.combatants.find(it => it.id === attackerId);
                if (c) c.item_ability_uses = { ...chargeRes.nextUses };
                emitCombatStateScoped(io, state);
              }
              io.emit('logMessage', {
                message: `✨ [Eşya Yeteneği]: ${mAtk.name || 'Token'} → "${matchedAb?.name || cleanItemAbKey}" kullanıldı (Kalan: ${chargeRes.remaining}/${cap}).`,
                color: '#a855f7'
              });
            }
          } else if (attackerType === 'character') {
            const pEntry = Object.entries(state.players).find(
              ([sid, p]) => sid === attackerId || (p.character && String(p.character.id) === String(attackerId))
            );
            if (pEntry) {
              const [sid, pData] = pEntry;
              const matchedAb = generateItemGrantedAbilities(pData.character, state.bg3Items || [], state.attackPresets || [])
                .find(ab => ab.itemAbilityKey === cleanItemAbKey);
              const cap = matchedAb?.maxCharges || 1;
              const chargeRes = consumeItemAbilityCharge(pData.character.item_ability_uses, cleanItemAbKey, cap);
              if (chargeRes.consumed) {
                pData.character.item_ability_uses = chargeRes.nextUses;
                pData.character.itemAbilityUses = chargeRes.nextUses;
                if (pData.character.id) {
                  queueBg3CharPatch(pData.character.id, { item_ability_uses: chargeRes.nextUses });
                }
                io.emit('characterUpdated', {
                  id: sid,
                  characterId: pData.character.id,
                  updates: { item_ability_uses: chargeRes.nextUses, itemAbilityUses: chargeRes.nextUses }
                });
                if (state.combatState.active) {
                  const c = state.combatState.combatants.find(it => it.id === sid || (pData.character.id && String(it.characterId) === String(pData.character.id)));
                  if (c) c.item_ability_uses = { ...chargeRes.nextUses };
                  if (!deferCombatStateEmit) emitCombatStateScoped(io, state);
                }
                io.emit('logMessage', {
                  message: `✨ [Eşya Yeteneği]: ${pData.character.name || 'Karakter'} → "${matchedAb?.name || cleanItemAbKey}" kullanıldı (Kalan: ${chargeRes.remaining}/${cap}).`,
                  color: '#a855f7'
                });
              }
            }
          }
        }
      }

      if (onHitFloatingText && targetId && (targetType === 'character' || targetType === 'marker')) {
        if (emitIndividualImpact) {
          io.emit('weaponActionStatusImpact', {
            targetType,
            targetId,
            text: truncateStr(String(onHitFloatingText), 65),
            impactId: impactId || null,
            senderSocketId: senderSocketId || null
          });
        } else {
          targetFloatingTexts.push({ text: truncateStr(String(onHitFloatingText), 65), color: '#fbbf24' });
        }
      }

      // Element (Ateş / Soğuk) hasarı zemin yüzeyi tepkimelerini tetikler (isTriggeredEffect döngü korumalı)
      if (!isTriggeredEffect && !spawnTerrainConfig && typeof applySurfaceElementalReactionsAtPoint === 'function') {
        const elemHitTypes = [
          String(damageType || '').toLowerCase(),
          ...(Array.isArray(safeAttackOutcomes) ? safeAttackOutcomes.filter(o => o.hit).map(o => String(o.damageType || '').toLowerCase()) : [])
        ];
        const reactingType = elemHitTypes.find(t => t === 'fire' || t === 'cold') || '';
        if (reactingType && (safeDamage > 0 || (Array.isArray(safeAttackOutcomes) && safeAttackOutcomes.some(o => o.hit)))) {
          let rx = Number(targetX);
          let ry = Number(targetY);
          let rxElev = 0;
          if (!Number.isFinite(rx) || !Number.isFinite(ry)) {
            if (targetType === 'marker' && state.markers[targetId]) {
              const tm = state.markers[targetId];
              rx = (tm.x || 0) + (tm.size || 50) / 2;
              ry = (tm.y || 0) + (tm.size || 50) / 2;
              rxElev = Number(tm.altitude) || 0;
            } else {
              const tp = Object.values(state.players || {}).find(p => p?.character?.id === targetId || p?.id === targetId);
              if (tp) {
                rx = (tp.x || 0) + 25;
                ry = (tp.y || 0) + 25;
                rxElev = Number(tp.altitude ?? tp.character?.altitude) || 0;
              }
            }
          }
          if (Number.isFinite(rx) && Number.isFinite(ry)) {
            const reactRadius = clampNumber((Number(body.aoeRadius) || 1.2) * 50, 50, 400);
            await applySurfaceElementalReactionsAtPoint({
              x: rx,
              y: ry,
              radiusPx: reactRadius,
              damageType: reactingType,
              elevationFt: rxElev,
              isTriggeredEffect: false
            });
          }
        }
      }

      // Saldırı sonrası saldıranın tek kullanımlık / gizlilik durumlarını (Gizli / Yardım / Görünmez) otomatik kapat
      if (attackerType && attackerId && !['utility', 'buff', 'heal', 'cleanse'].includes(actionNature || 'damage')) {
        const atkEffects = [...getTokenActiveEffects(attackerType, attackerId)];
        const toClear = evaluateOffensiveActionClearances(atkEffects, true);
        toClear.forEach(item => {
          removeStatusEffectFromTarget(attackerType, attackerId, item.id);
        });
      }

      const reactionsTriggered = (!body.skipReactions && targetId && (targetType === 'character' || targetType === 'marker'))
        ? await evaluatePostDamageReactions({
            attackerType,
            attackerId,
            targetType,
            targetId,
            damageApplied,
            targetNewHp,
            attackMeta: atkSnapMeta?.shieldMeta || (body.hitRoll != null && body.modifiedRoll != null ? {
              shieldEligible: true,
              hitRoll: body.hitRoll,
              modifiedRoll: body.modifiedRoll,
              targetAC: body.targetAC,
              isCritical: Boolean(isCritical),
              isAutoHit: false,
              attackType: attackType || 'physical'
            } : null),
            preSnapshot: preDamageSnapshot,
            spellCounterCandidate: atkSnapMeta?.pendingCounterCandidate || null,
            allPresets: state.attackPresets
          })
        : [];

      const missCount = Array.isArray(safeAttackOutcomes) ? safeAttackOutcomes.filter(o => !o.hit).length : 0;
      const isMissOnly = Boolean(targetId && damageApplied === 0 && safeHeal === 0 && missCount > 0);
      let serverHandledDisplacement = false;

      // skillEffects: onHitEffects, onFailSaveEffects, onKillEffects, teleportToTarget('after_hit'), sunucu itme/çekme
      if (!isMissOnly && !isTriggeredEffect && !isChainBounce && targetId && (targetType === 'character' || targetType === 'marker')) {
        if (skillEff.onHitEffects && attackerType && attackerId) {
          await executeAtomicEffectsBundle({
            actorType: attackerType,
            actorId: attackerId,
            targetType,
            targetId,
            effects: skillEff.onHitEffects,
            sourceLabel: effectiveActionTitle,
            triggerDepth: 0,
            damageApplied,
            linkedConcentrationId: activeConcObj?.id || null,
            spellName: effectiveSpellName
          });
          if ((skillEff.onHitEffects.pushCells || 0) > 0 || (skillEff.onHitEffects.pullCells || 0) > 0) {
            serverHandledDisplacement = true;
          }
        }

        const effectiveSaveFailed = Boolean(saveFailed) || Boolean(saveAbility && !body.halfDamageMiss && damageApplied > 0);
        if (skillEff.onFailSaveEffects && effectiveSaveFailed && attackerType && attackerId) {
          await executeAtomicEffectsBundle({
            actorType: attackerType,
            actorId: attackerId,
            targetType,
            targetId,
            effects: skillEff.onFailSaveEffects,
            sourceLabel: `${effectiveActionTitle} (Kurtarma Başarısız)`,
            triggerDepth: 0,
            damageApplied,
            linkedConcentrationId: activeConcObj?.id || null,
            spellName: effectiveSpellName
          });
          if ((skillEff.onFailSaveEffects.pushCells || 0) > 0 || (skillEff.onFailSaveEffects.pullCells || 0) > 0) {
            serverHandledDisplacement = true;
          }
        }

        if (
          skillEff.onKillEffects &&
          damageApplied > 0 &&
          targetPreDamageHp != null &&
          targetPreDamageHp > 0 &&
          targetNewHp === 0 &&
          attackerType &&
          attackerId &&
          !(attackerType === targetType && attackerId === targetId)
        ) {
          await executeAtomicEffectsBundle({
            actorType: attackerType,
            actorId: attackerId,
            targetType,
            targetId,
            effects: skillEff.onKillEffects,
            sourceLabel: `${effectiveActionTitle} (Öldürme)`,
            triggerDepth: 0,
            damageApplied,
            linkedConcentrationId: activeConcObj?.id || null,
            spellName: effectiveSpellName
          });
        }

        const legacyPush = Math.max(0, parseInt(pushCells ?? matchedPreset?.pushCells ?? 0, 10) || 0);
        const legacyPull = Math.max(0, parseInt(pullCells ?? matchedPreset?.pullCells ?? 0, 10) || 0);
        if (!serverHandledDisplacement && attackerType && attackerId && (legacyPush > 0 || legacyPull > 0)) {
          await applyForcedTokenDisplacement({
            sourceType: attackerType,
            sourceId: attackerId,
            targetType,
            targetId,
            direction: legacyPull > 0 && legacyPush <= 0 ? 'pull' : 'push',
            cells: legacyPull > 0 && legacyPush <= 0 ? legacyPull : legacyPush,
            reason: effectiveActionTitle,
            triggerDepth: 0
          });
          serverHandledDisplacement = true;
        }

        if (skillEff.teleportToTarget?.mode === 'after_hit' && attackerType && attackerId) {
          await applySafeTeleport({
            actorType: attackerType,
            actorId: attackerId,
            targetTokenType: targetType,
            targetTokenId: targetId,
            maxRangeCells: skillEff.teleportToTarget.rangeCells || 6,
            reason: effectiveActionTitle
          });
          serverHandledTeleport = true;
        }
      }

      if (targetId && (targetType === 'character' || targetType === 'marker') && !isTriggeredEffect) {
        const atkEntName = attackerName || (attackerType === 'marker'
          ? state.markers[attackerId]?.name
          : Object.values(state.players).find(p => p.id === attackerId || p.character?.id === attackerId)?.character?.name) || 'Saldıran';
        const tgtEntName = targetName || (targetType === 'marker'
          ? state.markers[targetId]?.name
          : Object.values(state.players).find(p => p.id === targetId || p.character?.id === targetId)?.character?.name) || 'Hedef';
        const actLabel = actionName || effectiveSpellName || (attackType === 'spell' ? 'Büyü' : 'Saldırı');
        const baseDet = (logDetails && typeof logDetails === 'object') ? logDetails : {};
        const sideEffects = Array.isArray(baseDet.sideEffects) ? [...baseDet.sideEffects] : [];
        if (rawAppliedList.length > 0 && effRecipientId) {
          sideEffects.push(`✨ Durum: ${rawAppliedList.map(e => `${e.icon || ''}${e.label || e.name || e.key}`).join(', ')}`);
        }
        if (concentrationCheckResult && !concentrationCheckResult.pendingManual) {
          sideEffects.push(
            concentrationCheckResult.broke
              ? `💔 Odak Bozuldu (${concentrationCheckResult.spellName || 'Büyü'})`
              : `🔮 Odak Korundu (${concentrationCheckResult.total ?? '?'} vs DC ${concentrationCheckResult.dc ?? 10})`
          );
        }
        if (hasShelter && safeDamage > 0) {
          sideEffects.push('🛡️ Barınak/Dokunulmazlık: Hasar engellendi');
        }

        const isImmuneAll = Boolean(baseDet.isImmuneAll) || Boolean(hasShelter && safeDamage > 0);
        let badge = null;
        if (isImmuneAll && damageApplied === 0) badge = 'BAĞIŞIK';
        else if (isCritical && damageApplied > 0) badge = 'KRİTİK';
        else if (isMissOnly) badge = 'ISKA';
        else if (safeHeal > 0 && damageApplied === 0) badge = 'ŞİFA';

        const summaryText = isImmuneAll && damageApplied === 0
          ? `🛡️ ${atkEntName} → ${tgtEntName}: Bağışık (${actLabel})`
          : (isMissOnly
            ? `⚔️ ${atkEntName} → ${tgtEntName}: ISKA (${actLabel})`
            : (safeHeal > 0 && damageApplied === 0
              ? `💚 ${atkEntName} → ${tgtEntName}: +${safeHeal} Şifa (${actLabel})`
              : `⚔️ ${atkEntName} → ${tgtEntName}: ${damageApplied} Hasar${isCritical ? ' (Kritik!)' : ''} (${actLabel})`));

        emitCombatLog({
          category: isImmuneAll || isMissOnly || damageApplied > 0 ? (attackType === 'spell' ? 'spell' : 'attack') : (safeHeal > 0 ? 'heal' : 'condition'),
          summary: summaryText,
          badge,
          details: {
            actionName: baseDet.actionName || actLabel,
            rollType: baseDet.rollType || (isMissOnly ? 'attack_roll' : null),
            rollBreakdown: baseDet.rollBreakdown || null,
            advantageState: baseDet.advantageState || 'normal',
            advantageReasons: baseDet.advantageReasons || [],
            damageParts: Array.isArray(baseDet.damageParts) ? baseDet.damageParts : [],
            totalDamage: damageApplied,
            totalHeal: safeHeal,
            tempHpAbsorbed: targetTempHpAbsorbed || 0,
            hpChange: (targetPreDamageHp !== null && targetNewHp !== null) ? `${targetPreDamageHp} → ${targetNewHp} HP` : null,
            sideEffects
          }
        });
      }

      return {
        success: true,
        newHp: targetNewHp,
        maxHp: targetMaxHpVal,
        oldHp: targetPreDamageHp,
        tempHp: targetTempHpVal,
        tempHpAbsorbed: targetTempHpAbsorbed,
        targetType,
        targetId,
        damageApplied,
        healApplied: safeHeal,
        shelterBlocked: Boolean(hasShelter && safeDamage > 0),
        concentrationCheck: concentrationCheckResult,
        concentrationStarted: activeConcObj || null,
        deathSaves: deathSaveTransitionResult?.deathSaves || null,
        deathTransition: deathSaveTransitionResult || null,
        reactionsTriggered,
        spawnedTerrain,
        spawnedTokens,
        serverHandledDisplacement,
        appliedSkillEffects: skillEff,
        impactEntry: targetId ? {
          targetType,
          targetId,
          damage: damageApplied,
          heal: healTarget === 'self' ? 0 : safeHeal,
          isCritical: Boolean(isCritical),
          isMiss: isMissOnly,
          missCount,
          attackType: attackType || 'physical',
          damageType: damageType || 'slashing',
          actionNature: actionNature || '',
          isImmune: Boolean((logDetails?.isImmuneAll || (hasShelter && safeDamage > 0)) && damageApplied === 0),
          newHp: targetNewHp,
          maxHp: targetMaxHpVal,
          oldHp: targetPreDamageHp,
          tempHp: targetTempHpVal,
          deathSaves: deathSaveTransitionResult?.deathSaves || null,
          floatingTexts: targetFloatingTexts,
          attackOutcomes: safeAttackOutcomes || [],
          impactId: impactId || ''
        } : null
      };
  }

  async function resolveChainBounceImpacts({
    primaryResult,
    body = {},
    visitedSet = new Set(),
    deferVisualHpMs = 0,
    batchId = null
  }) {
    const bouncedResults = [];
    const bouncedEntries = [];
    const matchedPreset = body.presetId ? state.attackPresets.find(p => p.id === body.presetId) : null;
    const skillEff = normalizeSkillEffects(
      body.skillEffects ||
      primaryResult?.appliedSkillEffects ||
      matchedPreset?.skillEffects ||
      matchedPreset?.dice_pools?._meta?.skillEffects ||
      {}
    );
    const chain = skillEff.chainBounce;
    if (!chain || !primaryResult || !(Number(primaryResult.damageApplied) > 0) || !primaryResult.targetId) {
      return { bouncedResults, bouncedEntries };
    }

    const attackerType = body.attackerType || null;
    const attackerId = body.attackerId || null;
    const atkDesc = attackerId ? resolveTargetDescriptor(attackerType, attackerId) : null;
    const gs = Math.max(10, Number(state.mapGridSettings?.size) || 50);
    const mapW = Math.max(200, Number(state.mapGridSettings?.width) || 2000);
    const mapH = Math.max(200, Number(state.mapGridSettings?.height) || 1500);
    const scaledFog = state.fogState
      ? scaleFogGeometryToMap(state.fogState, state.fogState.refWidth || mapW, state.fogState.refHeight || mapH)
      : null;

    if (attackerId) visitedSet.add(`${attackerType}:${attackerId}`);
    visitedSet.add(`${primaryResult.targetType}:${primaryResult.targetId}`);

    let curType = primaryResult.targetType;
    let curId = primaryResult.targetId;
    let curDmg = Number(primaryResult.damageApplied) || 0;
    const mult = Number(chain.damageMultiplierPerBounce) || 0.75;
    const dmgType = chain.damageType || body.damageType || 'lightning';
    const baseLabel = body.actionName || body.spellName || matchedPreset?.turkishName || matchedPreset?.name || 'Zincir Saldırısı';

    for (let b = 0; b < (Number(chain.maxBounces) || 1); b++) {
      curDmg = Math.max(1, Math.floor(curDmg * mult));
      const curDesc = resolveTargetDescriptor(curType, curId);
      const curHolder = curDesc?.marker || curDesc?.player;
      if (!curDesc || !curHolder || curHolder.x == null) break;
      const curSize = Math.max(10, Number(curHolder.size) || gs);
      const curAlt = getEntityAltitude(curType, curId);

      const candidates = [];
      Object.values(state.markers || {}).forEach(m => {
        if (!m || !m.id || (m.objectType && m.objectType !== 'creature')) return;
        const sig = `marker:${m.id}`;
        if (visitedSet.has(sig)) return;
        const ds = getEntityDeathSaves('marker', m.id);
        if (ds.status === 'dead' || m.isDead || (m.hp != null && m.hp <= 0)) return;
        candidates.push({ targetType: 'marker', targetId: m.id, holder: m, isMarker: true, ent: m });
      });
      Object.values(state.players || {}).forEach(p => {
        if (!p || !p.character || p.x == null) return;
        const cId = p.character.id || p.id;
        const sig = `character:${cId}`;
        if (visitedSet.has(sig)) return;
        const ds = getEntityDeathSaves('character', cId);
        if (ds.status === 'dead' || p.isDead || (Number(p.character.current_hp) <= 0)) return;
        candidates.push({ targetType: 'character', targetId: cId, holder: p, isMarker: false, ent: p.character });
      });

      let best = null;
      let bestDist = Infinity;
      for (const cand of candidates) {
        if (atkDesc && !areEntitiesHostile(atkDesc.entity || {}, Boolean(atkDesc.isMarker), cand.ent, cand.isMarker)) continue;
        const cSize = Math.max(10, Number(cand.holder.size) || gs);
        const cAlt = getEntityAltitude(cand.targetType, cand.targetId);
        const dObj = compute3DDistanceCells(
          { x: curHolder.x, y: curHolder.y, size: curSize, altitude: curAlt },
          { x: cand.holder.x, y: cand.holder.y, size: cSize, altitude: cAlt },
          { gridSize: gs, snapToGrid: Boolean(state.mapGridSettings?.snapToGrid) }
        );
        const dist = Number(dObj?.effectiveCells ?? 999);
        if (dist > (Number(chain.bounceRangeCells) || 3) + 0.05) continue;
        if (scaledFog && !hasLineOfEffect(Number(curHolder.x) + curSize / 2, Number(curHolder.y) + curSize / 2, Number(cand.holder.x) + cSize / 2, Number(cand.holder.y) + cSize / 2, scaledFog.walls || [], scaledFog.interiors || [])) {
          continue;
        }
        if (dist < bestDist) {
          bestDist = dist;
          best = cand;
        }
      }
      if (!best) break;

      visitedSet.add(`${best.targetType}:${best.targetId}`);
      const bounceRes = await executeApplyDamageBody({
        targetType: best.targetType,
        targetId: best.targetId,
        damage: curDmg,
        attackerType,
        attackerId,
        attackType: body.attackType || 'spell',
        damageType: dmgType,
        actionNature: 'damage',
        actionName: `${baseLabel} (Sekme ${b + 1})`,
        isTriggeredEffect: true,
        isChainBounce: true,
        skipCasterSelfOnce: true,
        skipReactions: true,
        castBatchId: body.castBatchId || batchId
      }, {
        emitIndividualImpact: false,
        deferVisualHpMs,
        batchId,
        deferCombatStateEmit: true
      });
      const { impactEntry: bEntry, ...bPub } = bounceRes;
      bouncedResults.push(bPub);
      if (bEntry) bouncedEntries.push(bEntry);
      curType = best.targetType;
      curId = best.targetId;
    }

    return { bouncedResults, bouncedEntries };
  }

  app.post('/api/combat/apply-damage', async (req, res) => {
    try {
      const body = req.body || {};
      const hasVfx = Boolean(body.vfx || body.deliveryType || body.skillEffects?.chainBounce);
      const batchId = hasVfx ? (body.batchId || `cbatch_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`) : null;
      const delayMs = hasVfx ? resolveImpactDelayMs(body.deliveryType || body.vfx?.kind || 'melee', true) : 0;
      const result = await executeApplyDamageBody(body, {
        emitIndividualImpact: !hasVfx,
        deferVisualHpMs: delayMs,
        batchId
      });
      if (result && result.success === false && result.reasonCode === 'insufficient_hp_cost') {
        return res.status(400).json(result);
      }
      const { bouncedResults, bouncedEntries } = await resolveChainBounceImpacts({
        primaryResult: result,
        body,
        deferVisualHpMs: delayMs,
        batchId
      });
      if (hasVfx && (result.impactEntry || bouncedEntries.length > 0)) {
        const allImpactEntries = [...(result.impactEntry ? [result.impactEntry] : []), ...bouncedEntries];
        const batch = buildCombatImpactBatch({
          batchId,
          castBatchId: body.castBatchId || null,
          senderSocketId: body.senderSocketId || null,
          attackerType: body.attackerType || null,
          attackerId: body.attackerId || null,
          deliveryType: body.deliveryType || body.vfx?.kind || 'melee',
          impactDelayMs: delayMs,
          vfx: body.vfx || null,
          targets: allImpactEntries
        });
        io.emit('combatImpactBatch', batch);
      }
      const { impactEntry, appliedSkillEffects, ...publicResult } = result;
      res.json({
        ...publicResult,
        ...(bouncedResults.length > 0 ? { chainBounces: bouncedResults } : {})
      });
    } catch (err) {
      console.error('Hasar/şifa uygulama hatası:', err);
      res.status(500).json({ error: 'Hasar/şifa uygulanamadı.' });
    }
  });

  // ---- Toplu Hedef / AoE Senkronize Hasar-Şifa & VFX Paketi (RAM-öncelikli tek broadcast) ----
  app.post('/api/combat/apply-batch', async (req, res) => {
    try {
      const {
        batchId: incomingBatchId,
        castBatchId,
        deliveryType,
        vfx,
        impactDelayMs,
        attackerType,
        attackerId,
        senderSocketId,
        weaponActionKey,
        itemAbilityKey,
        spawnTerrainConfig,
        spawnTokenConfig,
        targetX,
        targetY,
        targets
      } = req.body || {};

      const list = Array.isArray(targets) ? targets : [];
      const batchId = incomingBatchId
        ? String(incomingBatchId)
        : `cbatch_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const resolvedDelayMs = Number.isFinite(Number(impactDelayMs))
        ? Math.max(0, Number(impactDelayMs))
        : resolveImpactDelayMs(deliveryType || vfx?.kind || (list.length > 1 ? 'aoe' : 'melee'), Boolean(vfx) || list.length > 1);

      const results = [];
      const impactEntries = [];
      let usedOnceExtras = false;

      const visitedForChain = new Set();
      list.forEach(item => {
        if (item?.targetType && item?.targetId) visitedForChain.add(`${item.targetType}:${item.targetId}`);
      });

      if (list.length === 0 && (spawnTerrainConfig || spawnTokenConfig || weaponActionKey || itemAbilityKey || req.body?.skillEffects)) {
        const singleRes = await executeApplyDamageBody({
          ...(req.body || {}),
          castBatchId: castBatchId || batchId,
          targetType: req.body?.targetType || 'ground',
          targetId: req.body?.targetId || null,
          damage: 0,
          heal: 0
        }, {
          emitIndividualImpact: false,
          deferVisualHpMs: resolvedDelayMs,
          batchId,
          deferCombatStateEmit: true
        });
        if (singleRes && singleRes.success === false && singleRes.reasonCode === 'insufficient_hp_cost') {
          return res.status(400).json(singleRes);
        }
        const { impactEntry, appliedSkillEffects, ...pub } = singleRes;
        results.push(pub);
        if (impactEntry) impactEntries.push(impactEntry);
      } else {
        let primaryBounceCandidate = null;
        for (let i = 0; i < list.length; i++) {
          const item = list[i] || {};
          const attachOnce = !usedOnceExtras;
          if (attachOnce) usedOnceExtras = true;
          const singleRes = await executeApplyDamageBody({
            ...item,
            attackerType: item.attackerType ?? attackerType,
            attackerId: item.attackerId ?? attackerId,
            senderSocketId: item.senderSocketId ?? senderSocketId,
            castBatchId: item.castBatchId ?? castBatchId ?? batchId,
            targetX: item.targetX ?? targetX,
            targetY: item.targetY ?? targetY,
            presetId: item.presetId ?? req.body?.presetId ?? null,
            skillEffects: item.skillEffects ?? req.body?.skillEffects ?? null,
            pushCells: item.pushCells ?? req.body?.pushCells ?? 0,
            pullCells: item.pullCells ?? req.body?.pullCells ?? 0,
            skipCasterSelfOnce: !attachOnce,
            weaponActionKey: attachOnce ? (item.weaponActionKey ?? weaponActionKey ?? null) : null,
            itemAbilityKey: attachOnce ? (item.itemAbilityKey ?? itemAbilityKey ?? null) : null,
            spawnTerrainConfig: attachOnce ? (item.spawnTerrainConfig ?? spawnTerrainConfig ?? null) : null,
            spawnTokenConfig: attachOnce ? (item.spawnTokenConfig ?? spawnTokenConfig ?? null) : null
          }, {
            emitIndividualImpact: false,
            deferVisualHpMs: resolvedDelayMs,
            batchId,
            deferCombatStateEmit: true
          });
          if (singleRes && singleRes.success === false && singleRes.reasonCode === 'insufficient_hp_cost') {
            return res.status(400).json(singleRes);
          }
          if (!primaryBounceCandidate && Number(singleRes?.damageApplied) > 0) {
            primaryBounceCandidate = { result: singleRes, item };
          }
          const { impactEntry, appliedSkillEffects, ...pub } = singleRes;
          results.push(pub);
          if (impactEntry) impactEntries.push(impactEntry);
        }
        if (primaryBounceCandidate) {
          const { bouncedResults, bouncedEntries } = await resolveChainBounceImpacts({
            primaryResult: primaryBounceCandidate.result,
            body: {
              ...(req.body || {}),
              ...(primaryBounceCandidate.item || {}),
              attackerType: primaryBounceCandidate.item?.attackerType ?? attackerType,
              attackerId: primaryBounceCandidate.item?.attackerId ?? attackerId
            },
            visitedSet: visitedForChain,
            deferVisualHpMs: resolvedDelayMs,
            batchId
          });
          results.push(...bouncedResults);
          impactEntries.push(...bouncedEntries);
        }
      }

      const batch = buildCombatImpactBatch({
        batchId,
        castBatchId: castBatchId || null,
        senderSocketId: senderSocketId || null,
        attackerType: attackerType || null,
        attackerId: attackerId || null,
        deliveryType: deliveryType || vfx?.kind || (list.length > 1 ? 'aoe' : 'melee'),
        impactDelayMs: resolvedDelayMs,
        vfx: vfx || null,
        targets: impactEntries
      });

      io.emit('combatImpactBatch', batch);
      if (state.combatState.active) {
        emitCombatStateScoped(io, state);
      }

      res.json({
        success: true,
        batchId: batch.batchId,
        impactDelayMs: batch.impactDelayMs,
        results
      });
    } catch (err) {
      console.error('Toplu hasar/etki uygulama hatası:', err);
      res.status(500).json({ error: 'Toplu hasar/etki uygulanamadı.' });
    }
  });

  // ---- BG3 Tek Kullanımlık Eşya Kullanımı (İksir, Parşömen, El Bombası / Fırlatılabilir) ----
  app.post('/api/combat/use-consumable', async (req, res) => {
    try {
      const body = req.body || {};
      const {
        actorType: rawActorType,
        actorId: rawActorId,
        itemId,
        targetIds = [],
        targetPoint = null,
        dmOverride = false,
        socketId: bodySocketId = null
      } = body;

      if (!rawActorId || !itemId) {
        return res.status(400).json({ success: false, error: 'actorId ve itemId alanları zorunludur.' });
      }

      const authDm = isRequestDmAuthorized(state, req, body);
      const reqSocketId = bodySocketId || req.headers?.['x-socket-id'] || null;
      const isNpcReq = rawActorType === 'npc' || rawActorType === 'marker' || (!rawActorType && Boolean(state.markers[rawActorId]));

      if (!authDm.ok) {
        if (isNpcReq) {
          return res.status(403).json({ success: false, error: 'NPC sarf eşyalarını yalnızca DM kullanabilir.' });
        }
        const senderPlayer = reqSocketId ? state.players[reqSocketId] : null;
        const ownsActor = Boolean(
          senderPlayer &&
          senderPlayer.role !== 'dm' &&
          (String(senderPlayer.character?.id || '') === String(rawActorId) || String(senderPlayer.id || '') === String(rawActorId))
        );
        if (!ownsActor) {
          return res.status(403).json({ success: false, error: 'Bu karakterin sarf eşyasını kullanma yetkiniz yok.' });
        }
      }

      // Aktörü çöz (Oyuncu karakteri veya NPC/Marker)
      let resolvedActorType = isNpcReq ? 'marker' : 'character';
      let resolvedActorId = String(rawActorId);
      let actorPlayerSocketId = null;
      let actorPlayer = null;
      let actorMarker = null;
      let actorEntity = null;
      let actorCombatant = null;

      if (isNpcReq) {
        actorMarker = state.markers[resolvedActorId];
        if (!actorMarker) {
          return res.status(404).json({ success: false, error: 'NPC / token bulunamadı.' });
        }
        actorEntity = actorMarker;
        actorCombatant = state.combatState.combatants.find(c => String(c.id) === resolvedActorId) || null;
      } else {
        const pEntry = Object.entries(state.players || {}).find(
          ([sid, p]) => p && (String(p.id) === resolvedActorId || String(p.character?.id || '') === resolvedActorId)
        );
        if (!pEntry || !pEntry[1].character) {
          return res.status(404).json({ success: false, error: 'Oyuncu karakteri bulunamadı.' });
        }
        actorPlayerSocketId = pEntry[0];
        actorPlayer = pEntry[1];
        actorEntity = actorPlayer.character;
        resolvedActorId = String(actorEntity.id || actorPlayer.id);
        actorCombatant = state.combatState.combatants.find(
          c => String(c.id) === actorPlayerSocketId || String(c.id) === resolvedActorId || String(c.characterId || '') === resolvedActorId
        ) || null;
      }

      const actorEffects = getTokenActiveEffects(resolvedActorType, resolvedActorId);
      const actorDeathSaves = getEntityDeathSaves(resolvedActorType, resolvedActorId);
      const actorInventory = Array.isArray(actorEntity.inventory) ? actorEntity.inventory : [];
      const catalogItem = resolveCatalogItemById(itemId, state.bg3Items || [])
        || actorInventory.find(e => String(e?.itemId || e?.item_id || e?.item?.id || '') === String(itemId))?.item
        || null;

      if (!catalogItem) {
        return res.status(404).json({ success: false, error: 'Sarf eşyası katalogda veya envanterde bulunamadı.' });
      }

      const combatActive = Boolean(state.combatState.active);
      const strictRules = state.combatState.strictRules !== false;
      const effectiveDmOverride = Boolean(dmOverride) && authDm.ok;
      const activeCombatant = combatActive ? state.combatState.combatants[state.combatState.currentTurnIndex] : null;
      const isMyTurn = !combatActive || Boolean(
        activeCombatant &&
        actorCombatant &&
        (String(activeCombatant.id) === String(actorCombatant.id) ||
         (actorCombatant.characterId && String(activeCombatant.characterId) === String(actorCombatant.characterId)))
      );

      if (actorCombatant && !actorCombatant.turnResources) {
        const liveEnt = resolveLiveEntityForCombatant ? (resolveLiveEntityForCombatant(actorCombatant) || actorEntity) : actorEntity;
        actorCombatant.turnResources = createTurnResources(liveEnt, actorEffects);
      }

      const useCheck = canActorUseConsumable({
        item: catalogItem,
        inventory: actorInventory,
        activeEffects: actorEffects,
        deathSaves: actorDeathSaves,
        turnResources: actorCombatant?.turnResources || null,
        combatActive,
        strictRules,
        isMyTurn,
        dmOverride: effectiveDmOverride,
        allPresets: state.attackPresets
      });

      if (!useCheck.allowed) {
        return res.status(400).json({ success: false, error: useCheck.reason });
      }

      const cd = useCheck.consumableData;
      const subType = cd.consumableType;
      const actionCost = useCheck.actionCost;
      const gridSize = Math.max(10, Number(state.mapGridSettings?.size) || 50);
      const snapToGrid = Boolean(state.mapGridSettings?.snapToGrid);
      const scaledFog = state.fogState
        ? scaleFogGeometryToMap(state.fogState, state.fogState.refWidth || 2000, state.fogState.refHeight || 1500)
        : { walls: [], interiors: [], elevationZones: [] };

      const actorPosX = isNpcReq ? (actorMarker.x || 0) : (actorPlayer.x || 0);
      const actorPosY = isNpcReq ? (actorMarker.y || 0) : (actorPlayer.y || 0);
      const actorSize = isNpcReq ? (actorMarker.size || 50) : (actorPlayer.size || 50);
      const actorAlt = typeof getEntityAltitude === 'function'
        ? getEntityAltitude(resolvedActorType, resolvedActorId)
        : (Number(isNpcReq ? actorMarker.altitude : actorPlayer.altitude) || 0);
      const actorBox = { x: actorPosX, y: actorPosY, size: actorSize, altitude: actorAlt };
      const actorCenter = { x: actorPosX + actorSize / 2, y: actorPosY + actorSize / 2 };

      // Parşömen büyüsünü çöz
      let scrollSpell = null;
      if (subType === 'scroll') {
        scrollSpell = resolveScrollSpellPreset(cd, actorEntity, state.attackPresets || []);
        if (!scrollSpell) {
          return res.status(400).json({ success: false, error: 'Parşömen üzerindeki büyü tarifi çözülemedi.' });
        }
      }

      const effTargetType = scrollSpell
        ? (scrollSpell.targetType === 'self' || scrollSpell.actionNature === 'self' ? 'self' : (scrollSpell.isAoe ? 'aoe' : (scrollSpell.targetType || 'single')))
        : cd.targetType;
      const effRangeCells = scrollSpell ? (effTargetType === 'self' ? 0 : (Number(scrollSpell.rangeCells) || 12)) : cd.rangeCells;
      const effAoeShape = scrollSpell ? (scrollSpell.aoeShape || 'circle') : cd.aoeShape;
      const effAoeRadius = scrollSpell ? (Number(scrollSpell.aoeRadius) || 2) : cd.aoeRadius;

      const normalizeTargetRef = (rawT) => {
        if (!rawT) return null;
        if (typeof rawT === 'string') {
          const desc = resolveTargetDescriptor(null, rawT);
          return desc ? { type: desc.targetType, id: desc.targetId, desc } : null;
        }
        if (typeof rawT === 'object') {
          const tid = rawT.id || rawT.targetId || rawT.characterId;
          const ttype = rawT.type || rawT.targetType || null;
          const desc = resolveTargetDescriptor(ttype, tid);
          return desc ? { type: desc.targetType, id: desc.targetId, desc } : null;
        }
        return null;
      };

      const explicitTargets = (Array.isArray(targetIds) ? targetIds : [])
        .map(normalizeTargetRef)
        .filter(Boolean);

      const getDescBox = (desc) => {
        const px = desc.isMarker ? (desc.marker?.x || 0) : (desc.player?.x || 0);
        const py = desc.isMarker ? (desc.marker?.y || 0) : (desc.player?.y || 0);
        const psz = desc.isMarker ? (desc.marker?.size || 50) : (desc.player?.size || 50);
        const palt = typeof getEntityAltitude === 'function'
          ? getEntityAltitude(desc.targetType, desc.targetId)
          : (Number(desc.isMarker ? desc.marker?.altitude : desc.player?.altitude) || 0);
        return { x: px, y: py, size: psz, altitude: palt, cx: px + psz / 2, cy: py + psz / 2 };
      };

      // Tüketim ÖNCESİ menzil & LoE doğrulaması (İptal / Hile koruması — geçemezse eşya HARCANMAZ!)
      const isSelfPotionShortcut = subType === 'potion' && cd.canTargetSelf && (
        effTargetType === 'self' ||
        explicitTargets.length === 0 ||
        (explicitTargets.length === 1 && String(explicitTargets[0].id) === resolvedActorId && explicitTargets[0].type === resolvedActorType)
      );

      let aoeOriginPoint = null;
      if (effTargetType === 'aoe') {
        if (targetPoint && Number.isFinite(Number(targetPoint.x)) && Number.isFinite(Number(targetPoint.y))) {
          aoeOriginPoint = { x: Number(targetPoint.x), y: Number(targetPoint.y) };
        } else if (explicitTargets.length > 0) {
          const b0 = getDescBox(explicitTargets[0].desc);
          aoeOriginPoint = { x: b0.cx, y: b0.cy };
        } else {
          return res.status(400).json({ success: false, error: 'Alan hedefli sarf eşyası için hedef koordinatı gereklidir.' });
        }

        if (!effectiveDmOverride) {
          const ptBox = { x: aoeOriginPoint.x - gridSize / 2, y: aoeOriginPoint.y - gridSize / 2, size: gridSize, altitude: getGroundElevationAt(aoeOriginPoint.x, aoeOriginPoint.y, scaledFog) };
          const distRes = compute3DDistanceCells(actorBox, ptBox, { gridSize, snapToGrid });
          const distPt = Number(distRes?.effectiveCells ?? distRes) || 0;
          if (effRangeCells > 0 && distPt > effRangeCells + 0.35) {
            return res.status(400).json({
              success: false,
              error: `Hedef noktası menzil dışında (${Math.round(distPt * 10) / 10} / Maks ${effRangeCells} kare). Eşya harcanmadı.`
            });
          }
          const loeClear = hasLineOfEffect(actorCenter.x, actorCenter.y, aoeOriginPoint.x, aoeOriginPoint.y, scaledFog.walls || [], scaledFog.interiors || [], [actorCenter]);
          if (!loeClear) {
            return res.status(400).json({
              success: false,
              error: 'Hedef noktası duvar veya kapalı kapı arkasında! Eşya harcanmadı.'
            });
          }
        }
      } else if (effTargetType === 'single' && !isSelfPotionShortcut) {
        if (explicitTargets.length === 0) {
          return res.status(400).json({ success: false, error: 'Geçerli bir hedef seçilmedi. Eşya harcanmadı.' });
        }
        if (!effectiveDmOverride) {
          for (const tgt of explicitTargets) {
            const tgtBox = getDescBox(tgt.desc);
            const distRes = compute3DDistanceCells(actorBox, tgtBox, { gridSize, snapToGrid });
            const distCells = Number(distRes?.effectiveCells ?? distRes) || 0;
            if (effRangeCells > 0 && distCells > effRangeCells + 0.1) {
              return res.status(400).json({
                success: false,
                error: `${tgt.desc.name} menzil dışında (${Math.round(distCells * 10) / 10} / Maks ${effRangeCells} kare). Eşya harcanmadı.`
              });
            }
            const loeClear = hasLineOfEffect(actorCenter.x, actorCenter.y, tgtBox.cx, tgtBox.cy, scaledFog.walls || [], scaledFog.interiors || [], [actorCenter]);
            if (!loeClear) {
              return res.status(400).json({
                success: false,
                error: `${tgt.desc.name} duvar veya kapalı kapı arkasında! Eşya harcanmadı.`
              });
            }
          }
        }
      }

      // ---- Tüm Doğrulamalar Geçti: Atomik Envanter Tüketimi & Aksiyon Harcaması ----
      const decRes = decrementInventoryQuantity(actorInventory, itemId, catalogItem);
      if (!decRes.ok) {
        return res.status(400).json({ success: false, error: decRes.error });
      }

      if (isNpcReq) {
        actorMarker.inventory = decRes.inventory;
        emitMarkerEventScoped(io, state, 'updateMarkerData', actorMarker);
      } else {
        actorEntity.inventory = decRes.inventory;
        queueBg3CharPatch(resolvedActorId, { inventory: decRes.inventory });
        io.emit('characterUpdated', {
          id: actorPlayerSocketId,
          characterId: resolvedActorId,
          updates: { inventory: decRes.inventory }
        });
      }

      if (combatActive && strictRules && !effectiveDmOverride && actorCombatant?.turnResources && actionCost !== 'free') {
        applyActionSpend(actorCombatant.turnResources, { actionCost, consumesExtraAttack: false });
      }

      const rng = typeof body._testRng === 'function' ? body._testRng : Math.random;
      const rollDieFn = (min, max) => {
        const sMin = Math.ceil(Number(min) || 1);
        const sMax = Math.floor(Number(max) || sMin);
        return Math.floor(rng() * (sMax - sMin + 1)) + sMin;
      };
      const evalDiceExpr = (expr) => {
        const s = String(expr || '').trim();
        if (!s) return { total: 0, breakdown: '' };
        const resRoll = rollSimpleDiceExpr(s, rollDieFn);
        const total = typeof resRoll === 'object' ? Math.max(0, Number(resRoll.total) || 0) : Math.max(0, Number(resRoll) || 0);
        return { total, breakdown: `${s}=${total}` };
      };

      const actorName = actorEntity.name || actorCombatant?.name || 'Kullanıcı';
      const impactEntries = [];
      const affectedDescriptors = [];
      const logSideEffects = [];
      let totalHealSum = 0;
      let totalDamageSum = 0;
      let spawnedSurfaceMarker = null;
      const breakdownParts = [];

      const applyHpAndSync = async (desc, { healAmt = 0, dmgAmt = 0, tempHpAmt = 0, damageTypeLabel = '', floatingText = '', isCrit = false, isImmune = false } = {}) => {
        const isMk = desc.isMarker;
        const maxHp = isMk ? (desc.marker?.maxHp ?? desc.combatant?.hpMax ?? 10) : (desc.character?.max_hp ?? desc.character?.hp_max ?? 10);
        const oldHp = isMk ? (desc.marker?.hp ?? desc.combatant?.hpCurrent ?? 0) : (desc.character?.current_hp ?? desc.character?.hp_current ?? 0);
        const oldTemp = isMk ? (desc.marker?.tempHp ?? 0) : (desc.character?.temp_hp ?? desc.character?.tempHp ?? 0);
        let newHp = oldHp;
        let newTemp = oldTemp;
        let tempAbs = 0;

        if (healAmt > 0) {
          const effList = getTokenActiveEffects(desc.targetType, desc.targetId);
          const ds = getEntityDeathSaves(desc.targetType, desc.targetId);
          if (ds?.status === 'dead') {
            logSideEffects.push(`💀 ${desc.name}: Ölü hedefe şifa etki etmez`);
          } else if (effList.some(e => e.effects?.preventHealing)) {
            logSideEffects.push(`🦴 ${desc.name}: İyileşme engellendi`);
          } else {
            newHp = Math.min(maxHp, oldHp + healAmt);
            totalHealSum += healAmt;
          }
        } else if (dmgAmt > 0) {
          const outcome = calculateCombatHpOutcome({
            oldHp,
            oldTempHp: oldTemp,
            maxHp,
            damageApplied: dmgAmt
          });
          newHp = outcome.newHp;
          newTemp = outcome.newTempHp;
          tempAbs = Math.max(0, (Number(oldTemp) || 0) - (Number(newTemp) || 0));
          totalDamageSum += dmgAmt;
        }

        if (tempHpAmt > 0) {
          newTemp = Math.max(newTemp, tempHpAmt);
        }

        if (isMk && desc.marker) {
          desc.marker.hp = newHp;
          desc.marker.tempHp = newTemp;
          if (healAmt > 0 && newHp > 0) {
            ensureAliveStateWhenPositiveHp('marker', desc.targetId, newHp, { emitUpdates: false, persistDb: false });
          }
          emitMarkerEventScoped(io, state, 'updateMarkerData', desc.marker);
          syncCombatantHp(desc.targetId, newHp, maxHp);
        } else if (desc.player && desc.character) {
          desc.character.current_hp = newHp;
          desc.character.hp_current = newHp;
          desc.character.temp_hp = newTemp;
          desc.character.tempHp = newTemp;
          if (healAmt > 0 && newHp > 0) {
            ensureAliveStateWhenPositiveHp('character', desc.targetId, newHp, { emitUpdates: false, persistDb: false });
          }
          queueBg3CharPatch(desc.targetId, { current_hp: newHp, temp_hp: newTemp });
          io.emit('characterUpdated', {
            id: desc.socketId,
            characterId: desc.targetId,
            updates: {
              current_hp: newHp,
              hp_current: newHp,
              temp_hp: newTemp,
              tempHp: newTemp,
              max_hp: maxHp,
              hp_max: maxHp,
              ...(healAmt > 0 && newHp > 0 && desc.character.death_saves ? { death_saves: desc.character.death_saves, deathSaves: desc.character.deathSaves, isDead: false } : {})
            }
          });
          syncCombatantHp(desc.socketId || desc.targetId, newHp, maxHp);
        }

        if (dmgAmt > 0) {
          checkMarkerDestructionHooks(desc.targetId, 'consumable_damage');
          checkConcentrationOnDamage(desc.targetType, desc.targetId, dmgAmt, {
            d20Rolls: [Math.floor(rng() * 20) + 1, Math.floor(rng() * 20) + 1]
          });
          await handleEntityHpTransition(desc.targetType, desc.targetId, {
            oldHp,
            newHp,
            damageApplied: dmgAmt,
            tempHpAbsorbed: tempAbs,
            maxHp
          });
        } else if (healAmt > 0 && newHp > oldHp) {
          await handleEntityHpTransition(desc.targetType, desc.targetId, {
            oldHp,
            newHp,
            healApplied: healAmt,
            maxHp
          });
        }

        impactEntries.push({
          targetType: desc.targetType,
          targetId: desc.targetId,
          damage: dmgAmt,
          heal: healAmt,
          isCritical: isCrit,
          isImmune: Boolean(isImmune && dmgAmt === 0),
          oldHp,
          newHp,
          maxHp,
          tempHp: newTemp,
          attackType: subType === 'scroll' ? 'spell' : 'physical',
          damageType: damageTypeLabel || (healAmt > 0 ? 'healing' : 'magic'),
          floatingText: floatingText || (healAmt > 0 ? `💚 +${healAmt}` : (dmgAmt > 0 ? `💥 -${dmgAmt}` : ''))
        });
      };

      const rollTargetSave = (desc, ability, dc) => {
        const ab = String(ability || '').toLowerCase().trim();
        if (!ab || ab === 'none' || !(Number(dc) > 0)) return { performed: false, passed: false };
        const effs = getTokenActiveEffects(desc.targetType, desc.targetId);
        const saveEval = evaluateSavingThrow({ targetEffects: effs, ability: ab, rollFn: rng });
        if (saveEval.autoFail) {
          return { performed: true, passed: false, total: 0, dc: Number(dc), ability: ab.toUpperCase(), breakdown: 'Auto-Fail' };
        }
        const ent = desc.entity || desc.combatant || {};
        const mod = getAbilityModifier(ent[ab] ?? ent.stats?.[ab] ?? 10);
        let d20 = Math.floor(rng() * 20) + 1;
        if (saveEval.netAdvantage) {
          const r = rollAdvantage(rng);
          d20 = r.best;
        } else if (saveEval.netDisadvantage) {
          const r = rollDisadvantage(rng);
          d20 = r.worst;
        }
        const total = d20 + mod + (Number(saveEval.bonusTotal) || 0);
        return {
          performed: true,
          passed: total >= Number(dc),
          total,
          dc: Number(dc),
          ability: ab.toUpperCase(),
          breakdown: `1d20(${d20})${mod >= 0 ? `+${mod}` : mod} = ${total} vs DC ${dc}`
        };
      };

      const actionSourceConc = (subType === 'scroll' && scrollSpell?.requiresConcentration)
        ? startConcentration({
            casterType: resolvedActorType,
            casterId: resolvedActorId,
            spellName: `${catalogItem.name} (${scrollSpell.name})`,
            spellId: scrollSpell.id,
            isAreaOrSelf: Boolean(scrollSpell.isAoe || scrollSpell.spawnTerrainConfig)
          })
        : null;

      if (subType === 'potion') {
        const selfDesc = resolveTargetDescriptor(resolvedActorType, resolvedActorId);
        const targetDesc = (!isSelfPotionShortcut && explicitTargets[0]?.desc) ? explicitTargets[0].desc : selfDesc;
        affectedDescriptors.push({ targetType: targetDesc.targetType, targetId: targetDesc.targetId });

        const healRoll = evalDiceExpr(cd.healDice);
        const healAmt = healRoll.total + cd.flatHeal;
        const tempRoll = evalDiceExpr(cd.tempHpDice);
        const tempAmt = tempRoll.total + cd.flatTempHp;
        if (healRoll.breakdown) breakdownParts.push(`Şifa: ${healRoll.breakdown}${cd.flatHeal > 0 ? `+${cd.flatHeal}` : ''}`);
        if (tempRoll.breakdown) breakdownParts.push(`Geçici HP: ${tempRoll.breakdown}`);

        await applyHpAndSync(targetDesc, {
          healAmt,
          tempHpAmt: tempAmt,
          floatingText: healAmt > 0 ? `🧪 +${healAmt} HP` : (tempAmt > 0 ? `🛡️ +${tempAmt} Geçici HP` : `🧪 ${catalogItem.name}`)
        });

        // İksir durum etkileri ASLA Concentration gerektirmez (linkedConcentrationId: null)
        for (const condSpec of cd.appliedConditions) {
          const applied = applyStatusEffectToTarget(targetDesc.targetType, targetDesc.targetId, {
            key: condSpec.key,
            duration: condSpec.duration > 0 ? condSpec.duration : 2,
            tickTiming: 'turn_end',
            spellName: catalogItem.name,
            sourceType: 'consumable',
            sourceTokenId: catalogItem.id,
            linkedConcentrationId: null
          });
          if (applied) {
            logSideEffects.push(`✨ ${applied.label || applied.name || condSpec.key} (${condSpec.duration} Tur)`);
          }
        }

        // Temizlenecek durumlar (Panzehir vb.)
        if (cd.cleanseConditions.length > 0) {
          const curEffs = [...getTokenActiveEffects(targetDesc.targetType, targetDesc.targetId)];
          for (const eff of curEffs) {
            const effKey = String(eff?.key || '').toLowerCase();
            const effName = String(eff?.name || eff?.label || '').toLowerCase();
            const match = cd.cleanseConditions.some(ck =>
              effKey === ck || effName.includes(ck) || (ck === 'poisoned' && (effKey === 'poison' || eff?.effects?.dotDamage?.type === 'poison'))
            );
            if (match && eff.id) {
              removeStatusEffectFromTarget(targetDesc.targetType, targetDesc.targetId, eff.id);
              logSideEffects.push(`🧼 Temizlendi: ${eff.label || eff.name || effKey}`);
            }
          }
        }

        // Büyü slotu yenileme iksiri
        if (cd.restoreSpellSlotLevel && !isNpcReq && actorEntity.spell_slots) {
          const lvlKey = String(cd.restoreSpellSlotLevel);
          const slotObj = actorEntity.spell_slots[lvlKey];
          if (slotObj && Number.isFinite(Number(slotObj.max)) && Number(slotObj.current) < Number(slotObj.max)) {
            slotObj.current = Number(slotObj.current) + 1;
            queueBg3CharPatch(resolvedActorId, { spell_slots: actorEntity.spell_slots });
            io.emit('characterUpdated', {
              id: actorPlayerSocketId,
              characterId: resolvedActorId,
              updates: { spell_slots: actorEntity.spell_slots }
            });
            logSideEffects.push(`🔮 +1 Seviye ${lvlKey} Büyü Slotu yenilendi`);
          }
        }
      } else {
        // Büyü Parşömeni veya El Bombası / Fırlatılabilir
        const activeDmgDice = scrollSpell ? (scrollSpell.damageDice || '') : cd.damageDice;
        const rawDT = String((scrollSpell ? scrollSpell.damageType : cd.damageType) || '').trim().toLowerCase();
        const activeDmgType = (!rawDT || rawDT === 'none') ? '' : normalizeDamageType(rawDT);
        const activeHealDice = scrollSpell ? (scrollSpell.healDice || '') : cd.healDice;
        const activeSaveStat = scrollSpell ? (scrollSpell.saveStat || '') : cd.saveStat;
        const activeSaveDc = scrollSpell ? (Number(scrollSpell.saveDc) || 0) : cd.saveDc;
        const activeHalfOnSave = scrollSpell ? Boolean(scrollSpell.halfDamageOnMiss) : Boolean(cd.halfDamageOnMiss);
        const activeConditions = scrollSpell ? (scrollSpell.appliedConditions || []) : cd.appliedConditions;
        const useAttackRoll = !activeSaveStat && (Boolean(cd.attackRoll) || (scrollSpell && !scrollSpell.autoHit && Boolean(activeDmgDice)));

        let targetDescs = [];
        if (effTargetType === 'self') {
          const selfDesc = resolveTargetDescriptor(resolvedActorType, resolvedActorId);
          if (selfDesc) targetDescs.push(selfDesc);
        } else if (effTargetType === 'aoe' && aoeOriginPoint) {
          const aoeRadPx = Math.round(effAoeRadius * gridSize);
          const groundElev = getGroundElevationAt(aoeOriginPoint.x, aoeOriginPoint.y, scaledFog);
          const candidateDescs = [];
          Object.values(state.players || {}).forEach(p => {
            if (!p || p.role === 'dm' || !p.character) return;
            const d = resolveTargetDescriptor('character', p.character.id);
            if (d) candidateDescs.push(d);
          });
          Object.entries(state.markers || {}).forEach(([mid, m]) => {
            if (!m || m.objectType === 'terrain' || m.hp == null) return;
            const d = resolveTargetDescriptor('marker', mid);
            if (d) candidateDescs.push(d);
          });
          for (const d of candidateDescs) {
            const box = getDescBox(d);
            const dist2D = Math.hypot(box.cx - aoeOriginPoint.x, box.cy - aoeOriginPoint.y);
            const horizHit = effAoeShape === 'square'
              ? (Math.abs(box.cx - aoeOriginPoint.x) <= aoeRadPx + box.size / 2 && Math.abs(box.cy - aoeOriginPoint.y) <= aoeRadPx + box.size / 2)
              : (dist2D <= aoeRadPx + box.size / 2);
            if (!horizHit) continue;
            const hit3D = isTargetWithinAoE3D({
              aoeOriginX: aoeOriginPoint.x,
              aoeOriginY: aoeOriginPoint.y,
              aoeAltitude: groundElev,
              aoeRadiusPx: aoeRadPx,
              aoeShape: effAoeShape,
              targetPos: box,
              gridSize
            });
            if (!hit3D) continue;
            const loeClear = hasLineOfEffect(aoeOriginPoint.x, aoeOriginPoint.y, box.cx, box.cy, scaledFog.walls || [], scaledFog.interiors || [], [aoeOriginPoint]);
            if (loeClear) targetDescs.push(d);
          }
        } else {
          targetDescs = explicitTargets.map(t => t.desc);
        }

        for (const tDesc of targetDescs) {
          affectedDescriptors.push({ targetType: tDesc.targetType, targetId: tDesc.targetId });
          if (activeHealDice) {
            const hRoll = evalDiceExpr(activeHealDice);
            if (hRoll.breakdown) breakdownParts.push(`${tDesc.name} Şifa: ${hRoll.breakdown}`);
            await applyHpAndSync(tDesc, { healAmt: hRoll.total, floatingText: `💚 +${hRoll.total}` });
            continue;
          }

          let mainHit = true;
          let saveRes = { performed: false, passed: false };
          let isCrit = false;

          if (activeSaveStat && activeSaveDc > 0) {
            saveRes = rollTargetSave(tDesc, activeSaveStat, activeSaveDc);
            if (saveRes.performed) {
              breakdownParts.push(`${tDesc.name} ${saveRes.ability} Save: ${saveRes.breakdown} (${saveRes.passed ? 'Başarılı' : 'Başarısız'})`);
              mainHit = !saveRes.passed;
            }
          } else if (useAttackRoll) {
            const d20 = Math.floor(rng() * 20) + 1;
            isCrit = d20 === 20;
            const atkBonus = scrollSpell ? (scrollSpell.attackBonus ?? 5) : (cd.attackBonus ?? 4);
            const effStats = calculateEffectiveStats(tDesc.entity || {}, getTokenActiveEffects(tDesc.targetType, tDesc.targetId));
            const tgtAc = effStats.effectiveBaseAC ?? (tDesc.entity?.ac || 10);
            const totalAtk = d20 + atkBonus;
            mainHit = isCrit || (d20 !== 1 && totalAtk >= tgtAc);
            breakdownParts.push(`${tDesc.name} Saldırı: 1d20(${d20})+${atkBonus}=${totalAtk} vs AC ${tgtAc}`);
          }

          let dmgFinal = 0;
          let isImmuneTarget = false;
          if (activeDmgDice && (mainHit || (saveRes.performed && saveRes.passed && activeHalfOnSave))) {
            const dRoll = evalDiceExpr(activeDmgDice);
            let rawDmg = dRoll.total;
            if (isCrit) {
              rawDmg += evalDiceExpr(activeDmgDice).total;
            }
            const tEffects = getTokenActiveEffects(tDesc.targetType, tDesc.targetId);
            const mergedDef = mergeEntityDefensesIntoEffects(tDesc.entity || {}, tEffects);
            const defOpts = buildDamageOptionsForType(mergedDef, activeDmgType || 'fire');
            if (defOpts.isImmune) { rawDmg = 0; isImmuneTarget = true; }
            else if (defOpts.isVulnerable) rawDmg = rawDmg * 2;
            else if (defOpts.isResistant) rawDmg = Math.floor(rawDmg / 2);
            if (saveRes.performed && saveRes.passed && activeHalfOnSave) {
              rawDmg = Math.floor(rawDmg / 2);
            }
            dmgFinal = Math.max(0, rawDmg);
            breakdownParts.push(`${tDesc.name} Hasar: ${dRoll.breakdown} → ${dmgFinal}`);
          }

          const iconLead = subType === 'scroll' ? '📜' : '💣';
          const dmgTr = activeDmgType ? (getDamageTypeTurkish(activeDmgType) || activeDmgType) : '';
          await applyHpAndSync(tDesc, {
            dmgAmt: dmgFinal,
            isCrit,
            isImmune: isImmuneTarget && dmgFinal === 0,
            damageTypeLabel: activeDmgType || 'magic',
            floatingText: dmgFinal > 0 ? `${iconLead} -${dmgFinal} ${dmgTr}`.trim() : (isImmuneTarget ? '🛡️ Bağışık' : (saveRes.passed ? `🛡️ ${saveRes.ability} Save` : `${iconLead} İska`))
          });

          // Durum efektlerini uygula (kendi saveStat/saveDc varsa ayrı save, yoksa ana isabet/save başarısızlığı)
          for (const condRaw of activeConditions) {
            const condKey = condRaw?.key || condRaw?.id;
            if (!condKey) continue;
            let applyThis = mainHit;
            const cSaveStat = condRaw.saveStat || condRaw.saveAbility || '';
            const cSaveDc = Number(condRaw.saveDc) || 0;
            if (cSaveStat && cSaveDc > 0 && String(cSaveStat).toUpperCase() !== String(activeSaveStat).toUpperCase()) {
              const csRes = rollTargetSave(tDesc, cSaveStat, cSaveDc);
              applyThis = !csRes.passed;
              breakdownParts.push(`${tDesc.name} (${condKey}) ${csRes.ability} Save: ${csRes.breakdown}`);
            }
            if (applyThis) {
              const applied = applyStatusEffectToTarget(tDesc.targetType, tDesc.targetId, {
                ...condRaw,
                key: condKey,
                duration: condRaw.duration > 0 ? condRaw.duration : 2,
                spellName: scrollSpell?.name || catalogItem.name,
                sourceType: resolvedActorType,
                sourceTokenId: resolvedActorId,
                linkedConcentrationId: actionSourceConc ? actionSourceConc.id : null
              });
              if (applied) {
                logSideEffects.push(`${tDesc.name}: ✨ ${applied.label || applied.name || condKey}`);
              }
            }
          }
        }

        // Bırakılacak Zemin Yüzeyi (spawnsSurface / scroll spawnTerrainConfig) — ÇİFT TETİKLENME ÖNLEMLİ!
        const surfCfg = cd.spawnsSurface || scrollSpell?.spawnTerrainConfig || null;
        if (surfCfg && (aoeOriginPoint || explicitTargets[0]?.desc)) {
          const pt = aoeOriginPoint || getDescBox(explicitTargets[0].desc);
          const surfRadPx = Math.round((Number(surfCfg.radiusCells || effAoeRadius || 1.5)) * gridSize);
          const groundElev = getGroundElevationAt(pt.x, pt.y, scaledFog, { mode: 'walk', currentAltitude: 0 });
          const terrainId = `marker_terrain_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
          const normSurf = normalizeSurfaceRecord({
            ...surfCfg,
            id: terrainId,
            shape: 'circle',
            cx: pt.x,
            cy: pt.y,
            radiusPx: surfRadPx,
            elevationFt: groundElev,
            durationRounds: surfCfg.durationRounds ?? surfCfg.duration,
            saveDc: surfCfg.saveDc || activeSaveDc || undefined,
            linkedConcentrationId: actionSourceConc ? actionSourceConc.id : null,
            casterType: resolvedActorType,
            casterId: resolvedActorId,
            sourceSpellName: catalogItem.name
          });
          if (normSurf) {
            const terrainMarker = toTerrainMarkerRecord(normSurf);
            state.markers[terrainId] = terrainMarker;
            spawnedSurfaceMarker = terrainMarker;
            if (actionSourceConc) {
              actionSourceConc.isAreaOrSelf = true;
              actionSourceConc.spawnedMarkerIds = Array.from(new Set([...(actionSourceConc.spawnedMarkerIds || []), terrainId]));
            }
            // Düzeltme #2: Patlama anında etki/save alan hedefler aynı aksiyonda on_enter ile çift tetiklenmesin
            markTargetsTriggeredForSurface(terrainId, affectedDescriptors);
            emitMarkerEventScoped(io, state, 'newMarker', terrainMarker);
            logSideEffects.push(`${normSurf.icon} Yüzey: ${normSurf.name} (${normSurf.durationRounds > 0 ? `${normSurf.durationRounds} Tur` : 'Kalıcı'})`);

            await applySurfaceElementalReactionsAtPoint({
              x: pt.x,
              y: pt.y,
              points: normSurf.points,
              radiusPx: surfRadPx,
              surfaceType: normSurf.surfaceType,
              damageType: activeDmgType || normSurf.damageType,
              extinguishWater: normSurf.surfaceType === 'water',
              elevationFt: groundElev,
              excludeSurfaceId: terrainId,
              isTriggeredEffect: false,
              rng
            });
          }
        } else if ((activeDmgType === 'fire' || activeDmgType === 'cold') && (aoeOriginPoint || explicitTargets[0]?.desc)) {
          const pt = aoeOriginPoint || getDescBox(explicitTargets[0].desc);
          await applySurfaceElementalReactionsAtPoint({
            x: pt.x,
            y: pt.y,
            radiusPx: Math.round((effAoeRadius || 1.5) * gridSize),
            damageType: activeDmgType,
            elevationFt: getGroundElevationAt(pt.x, pt.y, scaledFog),
            isTriggeredEffect: false,
            rng
          });
        }
      }

      const batch = buildCombatImpactBatch({
        batchId: `cons_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        attackerType: resolvedActorType,
        attackerId: resolvedActorId,
        consumableType: subType,
        deliveryType: effTargetType === 'aoe' ? 'aoe' : (subType === 'potion' && isSelfPotionShortcut ? 'self' : 'projectile'),
        vfx: aoeOriginPoint
          ? { kind: 'aoe', shape: effAoeShape, x: aoeOriginPoint.x, y: aoeOriginPoint.y, radiusPx: Math.round(effAoeRadius * gridSize), color: cd.damageType === 'fire' ? '#f97316' : '#38bdf8' }
          : null,
        targets: impactEntries
      });
      io.emit('combatImpactBatch', batch);

      if (combatActive) {
        emitCombatStateScoped(io, state);
      }

      const qtyBadge = decRes.remainingQuantity > 0 ? `(Kalan: x${decRes.remainingQuantity})` : '(Tükendi)';
      const summaryIcon = subType === 'potion' ? '🧪' : (subType === 'scroll' ? '📜' : '💣');
      const summaryOutcome = totalHealSum > 0
        ? `+${totalHealSum} HP`
        : (totalDamageSum > 0 ? `${totalDamageSum} Toplam Hasar` : (logSideEffects[0] || 'Etki uygulandı'));
      const logMsg = `${summaryIcon} [${actorName}] **${catalogItem.name}** kullandı → ${summaryOutcome} ${qtyBadge}`;

      io.emit('logMessage', {
        message: logMsg.replace(/\*\*/g, ''),
        color: subType === 'potion' ? '#10b981' : (subType === 'scroll' ? '#a855f7' : '#f97316'),
        fromStructured: true
      });
      emitCombatLog({
        category: subType === 'potion' ? (totalHealSum > 0 ? 'heal' : 'condition') : (subType === 'scroll' ? 'spell' : 'attack'),
        summary: `${summaryIcon} ${actorName}: ${catalogItem.name} → ${summaryOutcome} ${qtyBadge}`,
        badge: subType === 'scroll' ? 'PARŞÖMEN' : (subType === 'potion' ? 'İKSİR' : 'BOMBA'),
        details: {
          actionName: `${catalogItem.name} (${qtyBadge})`,
          rollType: cd.saveStat ? 'save' : (cd.healDice ? 'heal' : 'auto'),
          rollBreakdown: breakdownParts.join(' | ') || null,
          totalHeal: totalHealSum > 0 ? totalHealSum : null,
          totalDamage: totalDamageSum > 0 ? totalDamageSum : null,
          sideEffects: logSideEffects
        }
      });

      res.json({
        success: true,
        itemId: catalogItem.id,
        itemName: catalogItem.name,
        consumableType: subType,
        remainingQuantity: decRes.remainingQuantity,
        removedFromInventory: decRes.removed,
        inventory: decRes.inventory,
        totalHeal: totalHealSum,
        totalDamage: totalDamageSum,
        spawnedSurfaceId: spawnedSurfaceMarker?.id || null,
        sideEffects: logSideEffects,
        batchId: batch.batchId
      });
    } catch (err) {
      console.error('Sarf eşyası kullanım hatası:', err);
      res.status(500).json({ success: false, error: 'Sarf eşyası kullanılamadı.' });
    }
  });

  // ---- Kısa Dinlenme (BG3 Short Rest — ½ HP + Silah Yetenekleri + Warlock Slotları) ----
  app.post('/api/combat/short-rest', async (req, res) => {
    try {
      const { targetType, targetId, scope, isDm } = req.body || {};
      const restRes = await applyShortRest({
        scope: scope || (targetId ? 'single' : 'active_or_party'),
        targetType,
        targetId,
        isDm: isDm !== false
      });
      if (!restRes.success) {
        return res.status(400).json({ success: false, error: restRes.error });
      }
      res.json(restRes);
    } catch (err) {
      console.error('Kısa dinlenme hatası:', err);
      res.status(500).json({ error: 'Kısa dinlenme uygulanamadı.' });
    }
  });

  // ---- Uzun Dinlenme (BG3 Long Rest — Tam HP + Tüm Büyü Slotları + Dinlenme Hakları) ----
  app.post('/api/combat/long-rest', async (req, res) => {
    try {
      const { targetType, targetId, scope, reviveDead, isDm } = req.body || {};
      const restRes = await applyLongRest({
        scope: scope || (targetId ? 'single' : 'party'),
        targetType,
        targetId,
        reviveDead: Boolean(reviveDead),
        isDm: isDm !== false
      });
      if (!restRes.success) {
        return res.status(400).json({ success: false, error: restRes.error });
      }
      res.json(restRes);
    } catch (err) {
      console.error('Uzun dinlenme hatası:', err);
      res.status(500).json({ error: 'Uzun dinlenme uygulanamadı.' });
    }
  });

  // ---- Ölüm Kurtarma Zarı (Death Saving Throw) ----
  app.post('/api/combat/death-save', async (req, res) => {
    try {
      const { targetType, targetId, fixedD20, fixedBlessRoll, fixedBaneRoll, autoAdvance } = req.body || {};
      const rollRes = await rollCombatantDeathSave(targetId, {
        targetType,
        fixedD20,
        fixedBlessRoll,
        fixedBaneRoll,
        autoAdvance
      });
      if (!rollRes.ok) {
        return res.status(400).json({ success: false, error: rollRes.error });
      }
      res.json({ success: true, ...rollRes });
    } catch (err) {
      console.error('Ölüm zarı hatası:', err);
      res.status(500).json({ error: 'Ölüm kurtarma zarı atılamadı.' });
    }
  });

  // ---- Tepki (Reaction) Kararı & Tercihleri ----
  app.post('/api/combat/reaction-decision', async (req, res) => {
    try {
      const { reactionId, decision, slotLevel, byDm, fixedD20, fixedDiceRolls, fixedSaveRoll } = req.body || {};
      const out = await resolveReactionDecision(reactionId || null, {
        decision: decision === 'pass' || decision === 'timeout' || decision === 'dm_skip' ? decision : 'use',
        slotLevel: slotLevel != null ? parseInt(slotLevel, 10) : null,
        byDm: Boolean(byDm),
        fixedD20,
        fixedDiceRolls,
        fixedSaveRoll
      });
      if (!out.ok) {
        return res.status(400).json({ success: false, error: out.error });
      }
      res.json({ success: true, ...out });
    } catch (err) {
      console.error('Tepki kararı hatası:', err);
      res.status(500).json({ error: 'Tepki kararı işlenemedi.' });
    }
  });

  app.post('/api/combat/reaction-preferences', async (req, res) => {
    try {
      const { targetType, targetId, preferences } = req.body || {};
      const out = await updateEntityReactionPreferences(targetType || 'character', targetId, preferences || {});
      if (!out.ok) {
        return res.status(400).json({ success: false, error: out.error });
      }
      res.json({ success: true, ...out });
    } catch (err) {
      console.error('Tepki tercihi güncelleme hatası:', err);
      res.status(500).json({ error: 'Tepki tercihi güncellenemedi.' });
    }
  });

  // ---- BG3 Karakter Güncelle (bg3_characters) ----
  app.put('/api/characters/:charId', async (req, res) => {
    try {
      const charId = req.params.charId;
      const body = req.body || {};
      const playerEntry = Object.entries(state.players).find(
        ([, p]) => p.character && p.character.id === charId
      );

      let prevChar = playerEntry?.[1]?.character || {};
      const needsRecalcFromFull =
        body.equipment !== undefined ||
        body.inventory !== undefined ||
        body.ac_override !== undefined ||
        body.acOverride !== undefined;

      if (needsRecalcFromFull && supabase && !playerEntry) {
        const { data: existingRow } = await supabase.from('bg3_characters').select('*').eq('id', charId).single();
        if (existingRow) prevChar = existingRow;
      }

      // Anti-cheat & Spoiler Koruması: DM olmayan istekler gizli veya yetkisiz eşya enjekte edemez
      const dmAuth = isRequestDmAuthorized(state, req, body);
      if (!dmAuth.ok && (body.inventory !== undefined || body.equipment !== undefined)) {
        const prevInv = Array.isArray(prevChar.inventory) ? prevChar.inventory : [];
        if (body.inventory !== undefined) {
          const mutCheck = validatePlayerInventoryMutation({
            prevInventory: prevInv,
            nextInventory: body.inventory,
            itemsCatalog: state.bg3Items || [],
            allowStarterCatalog: state.allowPlayerStarterCatalog !== false
          });
          if (!mutCheck.allowed) {
            return res.status(403).json({
              success: false,
              error: mutCheck.error || 'Bu eşyayı envanterinize ekleyemezsiniz.',
              forbiddenItemId: mutCheck.forbiddenItemId || null
            });
          }
        }
        if (body.equipment !== undefined && body.equipment && typeof body.equipment === 'object') {
          const checkInv = normalizeBg3Inventory(body.inventory !== undefined ? body.inventory : prevInv);
          const invIds = new Set(checkInv.map(e => String(e.invId)));
          const prevOwned = new Set(collectEntityOwnedItemIds(prevChar));
          const normEq = normalizeBg3Equipment(body.equipment);
          for (const slotVal of Object.values(normEq)) {
            if (!slotVal || invIds.has(String(slotVal)) || prevOwned.has(String(slotVal))) continue;
            const eqCatItem = resolveCatalogItemById(slotVal, state.bg3Items || []);
            if (!eqCatItem || eqCatItem.is_player_visible !== true || state.allowPlayerStarterCatalog === false) {
              return res.status(403).json({
                success: false,
                error: 'Envanterinizde bulunmayan veya gizli eşya kuşanma isteği reddedildi.',
                forbiddenItemId: slotVal
              });
            }
          }
        }
      }

      const mergedForStats = needsRecalcFromFull
        ? { ...prevChar, ...body, stats: { ...(prevChar.stats || {}), ...(body.stats || {}) } }
        : body;

      const dbUpdates = buildBg3CharacterDbPayload(body, { isUpdate: true, itemsCatalog: state.bg3Items });
      if (needsRecalcFromFull) {
        const normPreview = normalizeBg3CharacterRecord(mergedForStats, state.bg3Items);
        const eff = normPreview.effectiveStats;
        if (eff) {
          dbUpdates.ac = (normPreview.ac_override !== null || eff.hasEquippedArmorOrShieldOrItem || body.equipment !== undefined)
            ? eff.effectiveBaseAC
            : normPreview.ac;
        }
      }

      if (Object.keys(dbUpdates).length === 0) {
        return res.status(400).json({ error: 'Güncellenecek alan yok.' });
      }

      let updatedRow = null;
      if (supabase) {
        let { data, error } = await supabase
          .from('bg3_characters')
          .update(dbUpdates)
          .eq('id', charId)
          .select()
          .single();
        if (error && /item_ability_uses|column|schema cache/i.test(String(error.message || '')) && Object.prototype.hasOwnProperty.call(dbUpdates, 'item_ability_uses')) {
          const { item_ability_uses, ...fallbackUpdates } = dbUpdates;
          if (Object.keys(fallbackUpdates).length > 0) {
            const retryRes = await supabase
              .from('bg3_characters')
              .update(fallbackUpdates)
              .eq('id', charId)
              .select()
              .single();
            data = retryRes.data;
            error = retryRes.error;
          } else {
            error = null;
          }
        }
        if (error) throw error;
        updatedRow = data;
      }

      const clientUpdates = updatedRow
        ? normalizeBg3CharacterRecord(updatedRow, state.bg3Items)
        : normalizeBg3CharacterRecord({ ...(playerEntry?.[1]?.character || {}), ...body, ...dbUpdates, id: charId }, state.bg3Items);

      if (playerEntry) {
        const [socketId, playerData] = playerEntry;
        Object.assign(playerData.character, clientUpdates);
        playerData.size = clientUpdates.size || playerData.size;
        playerData.death_saves = clientUpdates.death_saves;
        playerData.deathSaves = clientUpdates.deathSaves;
        playerData.isDead = clientUpdates.death_saves?.status === 'dead';
        if (Number(clientUpdates.current_hp) > 0) {
          ensureAliveStateWhenPositiveHp('character', charId, clientUpdates.current_hp, { emitUpdates: false, persistDb: false });
          clientUpdates.activeEffects = playerData.activeEffects || [];
        }
        if (body.equipment !== undefined || body.inventory !== undefined) {
          const syncOut = syncEntityItemPassiveConditions('character', charId);
          if (syncOut?.changed && Array.isArray(syncOut.nextActiveEffects)) {
            clientUpdates.activeEffects = syncOut.nextActiveEffects;
          }
        }
        emitCharacterUpdatedScoped(
          io,
          state,
          socketId,
          charId,
          clientUpdates,
          dbUpdates.token_size !== undefined ? clientUpdates.size : null
        );
      } else {
        if (Number(clientUpdates.current_hp) > 0) {
          ensureAliveStateWhenPositiveHp('character', charId, clientUpdates.current_hp, { emitUpdates: false, persistDb: false });
        }
        emitCharacterUpdatedScoped(io, state, null, charId, clientUpdates);
      }

      if (state.combatState.active && Array.isArray(state.combatState.combatants)) {
        const c = state.combatState.combatants.find(
          item => !item.isMarker && (String(item.characterId) === String(charId) || (playerEntry && item.id === playerEntry[0]))
        );
        if (c) {
          c.hpCurrent = clientUpdates.current_hp;
          c.hpMax = clientUpdates.max_hp;
          c.tempHp = clientUpdates.temp_hp ?? 0;
          c.deathSaves = clientUpdates.deathSaves;
          c.death_saves = clientUpdates.death_saves;
          c.isDead = clientUpdates.death_saves?.status === 'dead';
          c.speed = clientUpdates.speed;
          c.effectiveSpeed = clientUpdates.effectiveSpeed ?? clientUpdates.speed;
          c.max_actions = clientUpdates.max_actions;
          c.max_bonus_actions = clientUpdates.max_bonus_actions;
          c.max_reactions = clientUpdates.max_reactions;
          c.extra_attacks = clientUpdates.extra_attacks;
          c.skill_proficiencies = clientUpdates.skill_proficiencies || [];
          c.common_action_overrides = normalizeCommonActionOverrides(clientUpdates.common_action_overrides);
          if (c.turnResources) {
            c.turnResources.action.max = c.max_actions;
            c.turnResources.bonusAction.max = c.max_bonus_actions;
            c.turnResources.reaction.max = c.max_reactions;
            c.turnResources.extraAttacks.max = c.extra_attacks;
            c.turnResources.movement.max = computeEffectiveTurnSpeed(c, c.activeEffects || []);
            c.turnResources.commonActionOverrides = c.common_action_overrides;
          }
          emitCombatStateScoped(io, state);
        }
      }

      res.json({ success: true, character: clientUpdates, updates: clientUpdates });
    } catch (err) {
      console.error('BG3 karakter güncelleme hatası:', err);
      res.status(500).json({ error: 'Karakter güncellenemedi.' });
    }
  });

  // ---- Yeni BG3 Karakter Oluşturma (bg3_characters) ----
  app.post('/api/characters', async (req, res) => {
    try {
      const body = req.body || {};
      if (!body.user_id || !body.name || !(body.max_hp || body.hp_max)) {
        return res.status(400).json({ error: 'user_id, name ve max_hp zorunludur.' });
      }
      if (body.avatar_url && !isValidUrl(body.avatar_url) && !String(body.avatar_url).startsWith('/')) {
        body.avatar_url = null;
      }

      const dmAuth = isRequestDmAuthorized(state, req, body);
      if (!dmAuth.ok && Array.isArray(body.inventory) && body.inventory.length > 0) {
        const mutCheck = validatePlayerInventoryMutation({
          prevInventory: [],
          nextInventory: body.inventory,
          itemsCatalog: state.bg3Items || [],
          allowStarterCatalog: true
        });
        if (!mutCheck.allowed) {
          return res.status(403).json({
            success: false,
            error: mutCheck.error || 'Gizli eşyalarla karakter oluşturulamaz.',
            forbiddenItemId: mutCheck.forbiddenItemId || null
          });
        }
      }

      const insertPayload = buildBg3CharacterDbPayload(body, { isUpdate: false, itemsCatalog: state.bg3Items });
      if (!supabase) {
        const localNorm = normalizeBg3CharacterRecord({ id: `local_${Date.now()}`, ...insertPayload }, state.bg3Items);
        return res.json([localNorm]);
      }

      const { data, error } = await supabase
        .from('bg3_characters')
        .insert([insertPayload])
        .select();

      if (error) throw error;
      const normalizedRows = (data || []).map(row => normalizeBg3CharacterRecord(row, state.bg3Items));
      res.json(normalizedRows);
    } catch (err) {
      console.error('BG3 karakter oluşturma hatası:', err);
      res.status(500).json({ error: 'Karakter oluşturulamadı: ' + err.message });
    }
  });

  // ---- BG3 Karakter Silme (bg3_characters) ----
  app.delete('/api/characters/:charId', async (req, res) => {
    try {
      const charId = req.params.charId;
      if (supabase) {
        const { error } = await supabase
          .from('bg3_characters')
          .delete()
          .eq('id', charId);
        if (error) throw error;
      }
      res.json({ success: true, id: charId });
    } catch (err) {
      console.error('BG3 karakter silme hatası:', err);
      res.status(500).json({ error: 'Karakter silinemedi.' });
    }
  });

  // ---- Harita Kütüphanesi (Saved Maps — Supabase + Bellek Senkronizasyonu) ----
  app.get('/api/maps', async (req, res) => {
    try {
      if (supabase && (!Array.isArray(state.savedMaps) || state.savedMaps.length === 0)) {
        await mapPersistence.restoreSavedMaps();
      }
      res.json(Array.isArray(state.savedMaps) ? state.savedMaps : []);
    } catch (err) {
      res.status(500).json({ error: 'Kayıtlı haritalar alınamadı.' });
    }
  });

  app.post('/api/maps', async (req, res) => {
    try {
      const { record, savedToSupabase, dbError } = await mapPersistence.saveMapPresetRecord(req.body);
      io.emit('savedMapsUpdated', state.savedMaps);
      res.json({ success: true, map: record, savedToSupabase, dbError });
    } catch (err) {
      console.error('Harita preset kaydetme hatası:', err);
      res.status(500).json({ error: 'Harita kaydedilemedi.' });
    }
  });

  app.delete('/api/maps/:mapId', async (req, res) => {
    try {
      const { deleted, id } = await mapPersistence.deleteMapPresetRecord(req.params.mapId);
      io.emit('savedMapsUpdated', state.savedMaps);
      res.json({ success: deleted, id });
    } catch (err) {
      res.status(500).json({ error: 'Harita silinemedi.' });
    }
  });

  // ---- DM Toplu AI / JSON İçerik İçe Aktarıcı (Bulk Content Importer) ----
  app.post('/api/dm/import-bundle', async (req, res) => {
    try {
      const body = req.body || {};
      const auth = contentImporter.verifyDmAuthorized({
        socketId: body.socketId || req.headers?.['x-socket-id'] || null,
        role: body.role || req.headers?.['x-dnd-role'] || null,
        isDm: body.isDm
      });
      if (!auth.ok) {
        return res.status(403).json({ success: false, error: auth.error || 'Yetkisiz erişim: Sadece DM.' });
      }

      const rawBundle = body.bundle !== undefined ? body.bundle : (body.rawText !== undefined ? body.rawText : body);
      const conflictPolicy = body.conflictPolicy || 'reuse';
      const dryRun = body.dryRun !== undefined ? Boolean(body.dryRun) : true;
      const selectedKeys = body.selectedKeys || null;
      const itemVisibilityOverrides = body.itemVisibilityOverrides || null;
      const presetVisibilityOverrides = body.presetVisibilityOverrides || null;

      const result = await contentImporter.importBundle({
        bundle: rawBundle,
        conflictPolicy,
        dryRun,
        selectedKeys,
        itemVisibilityOverrides,
        presetVisibilityOverrides
      });

      if (!result.success) {
        return res.status(result.statusCode || 400).json(result);
      }
      return res.json(result);
    } catch (err) {
      console.error('DM toplu içerik içe aktarma hatası:', err);
      return res.status(500).json({ success: false, error: 'Toplu içe aktarma hatası: ' + err.message });
    }
  });

  // ---- DM: Tek Tıkla Oyuncuya Eşya Ver (🎁 Grant Item) ----
  app.post('/api/dm/grant-item', async (req, res) => {
    try {
      const body = req.body || {};
      const auth = isRequestDmAuthorized(state, req, body);
      if (!auth.ok) {
        return res.status(403).json({ success: false, error: auth.error || 'Yetkisiz erişim: Sadece DM.' });
      }

      const result = await grantBg3ItemToCharacter({
        io,
        supabase,
        state,
        characterId: body.characterId || null,
        playerId: body.playerId || null,
        itemId: body.itemId,
        quantity: body.quantity,
        autoEquip: Boolean(body.autoEquip)
      });

      if (!result.ok) {
        return res.status(result.statusCode || 400).json({ success: false, error: result.error });
      }
      return res.json({
        success: true,
        character: result.character,
        item: result.item,
        quantity: result.quantity,
        autoEquippedSlot: result.autoEquippedSlot,
        warnings: result.warnings || []
      });
    } catch (err) {
      console.error('DM eşya verme hatası:', err);
      return res.status(500).json({ success: false, error: 'Eşya verilemedi: ' + err.message });
    }
  });

  // ---- DM: Oyuncu Başlangıç Eşya Kataloğu Ayarı ----
  app.post('/api/dm/item-catalog-settings', (req, res) => {
    const body = req.body || {};
    const auth = isRequestDmAuthorized(state, req, body);
    if (!auth.ok) {
      return res.status(403).json({ success: false, error: auth.error || 'Yetkisiz erişim: Sadece DM.' });
    }
    if (body.allowPlayerStarterCatalog !== undefined) {
      state.allowPlayerStarterCatalog = Boolean(body.allowPlayerStarterCatalog);
    }
    broadcastBg3ItemsToClients(io, state);
    return res.json({
      success: true,
      allowPlayerStarterCatalog: state.allowPlayerStarterCatalog !== false
    });
  });

  // ---- DM: Eşya Yetenek Şarjlarını Yenile ----
  app.post('/api/dm/recharge-item-abilities', async (req, res) => {
    try {
      const body = req.body || {};
      const auth = isRequestDmAuthorized(state, req, body);
      if (!auth.ok) {
        return res.status(403).json({ success: false, error: auth.error || 'Yetkisiz erişim: Sadece DM.' });
      }
      const result = await dmRechargeItemAbilities({
        scope: body.scope || (body.targetId ? 'single' : 'party'),
        targetType: body.targetType || null,
        targetId: body.targetId || null,
        restType: body.restType || 'all'
      });
      return res.status(result.success ? 200 : 400).json(result);
    } catch (err) {
      console.error('DM eşya şarj yenileme hatası:', err);
      return res.status(500).json({ success: false, error: 'Eşya şarjları yenilenemedi: ' + err.message });
    }
  });
}

module.exports = {
  registerApiRoutes
};
