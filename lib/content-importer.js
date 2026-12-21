(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(
      require('./game-rules'),
      require('./conditions'),
      require('./action-economy'),
      require('./reactions'),
      require('./item-effects'),
      require('./consumables'),
      require('./surfaces')
    );
  } else {
    root.WebDndContentImporter = factory(
      root.__bg3UiHelpers || null,
      root.WebDndConditions || null,
      root.WebDndActionEconomy || null,
      root.WebDndReactions || null,
      root.WebDndItemEffects || null,
      root.WebDndConsumables || null,
      root.WebDndSurfaces || null
    );
  }
}(typeof self !== 'undefined' ? self : this, function (initialGameRules, initialConditions, initialActionEcon, initialReactions, initialItemEffects, initialConsumables, initialSurfaces) {
  'use strict';

  const FALLBACK_ITEM_TYPES = ['weapon', 'armor', 'shield', 'accessory', 'consumable'];
  const FALLBACK_RARITIES = ['common', 'uncommon', 'rare', 'very_rare', 'legendary'];
  const FALLBACK_WEAPON_PROPERTIES = ['finesse', 'light', 'heavy', 'two_handed', 'versatile', 'thrown', 'reach', 'loading'];
  const FALLBACK_WEAPON_SUBTYPES = [
    'longsword', 'greatsword', 'shortsword', 'dagger', 'rapier', 'scimitar',
    'handaxe', 'battleaxe', 'greataxe', 'mace', 'warhammer', 'maul',
    'quarterstaff', 'spear', 'halberd', 'shortbow', 'longbow',
    'light_crossbow', 'heavy_crossbow', 'other'
  ];
  const FALLBACK_EQUIPMENT_SLOTS = ['mainHand', 'offHand', 'ranged', 'armor', 'cloak', 'amulet', 'ring1', 'ring2'];
  const FALLBACK_DAMAGE_TYPES = [
    'slashing', 'piercing', 'bludgeoning', 'fire', 'cold', 'lightning',
    'thunder', 'acid', 'poison', 'necrotic', 'radiant', 'force', 'psychic'
  ];
  const FALLBACK_ACTION_COSTS = ['action', 'bonus_action', 'reaction', 'free'];
  const FALLBACK_WEAPON_ACTIONS = ['cleave', 'lacerate', 'pommel_strike', 'piercing_strike', 'topple', 'concussive_smash', 'hamstring_shot'];
  const FALLBACK_REACTIONS = ['opportunity_attack', 'shield', 'counterspell', 'hellish_rebuke'];

  const ABILITY_KEYS = ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'];
  const SPELLCASTING_ABILITIES = ['INT', 'WIS', 'CHA'];
  const TARGET_TYPES = ['single', 'multi', 'aoe'];
  const AOE_SHAPES = ['circle', 'cone', 'line', 'square'];
  const ACTION_NATURES = ['damage', 'heal', 'hybrid', 'buff', 'debuff', 'cleanse', 'summon', 'hazard', 'teleport', 'utility'];
  const PHYSICAL_DAMAGE_TYPES = new Set(['slashing', 'piercing', 'bludgeoning']);
  const VALID_DIE_FACES = new Set([4, 6, 8, 10, 12, 20]);

  const DAMAGE_TYPE_ALIASES = {
    kesme: 'slashing',
    delme: 'piercing',
    ezme: 'bludgeoning',
    ates: 'fire',
    'ateş': 'fire',
    buz: 'cold',
    soguk: 'cold',
    'soğuk': 'cold',
    yildirim: 'lightning',
    'yıldırım': 'lightning',
    elektrik: 'lightning',
    gokgurultusu: 'thunder',
    'gökgürültüsü': 'thunder',
    asit: 'acid',
    zehir: 'poison',
    nekrotik: 'necrotic',
    isik: 'radiant',
    'ışık': 'radiant',
    radyant: 'radiant',
    guc: 'force',
    'güç': 'force',
    psikik: 'psychic',
    zihinsel: 'psychic'
  };

  function getDeps() {
    const g = typeof globalThis !== 'undefined' ? globalThis : {};
    return {
      gameRules: initialGameRules || g.__bg3UiHelpers || null,
      conditions: initialConditions || g.WebDndConditions || null,
      actionEcon: initialActionEcon || g.WebDndActionEconomy || null,
      reactions: initialReactions || g.WebDndReactions || null,
      itemEffects: initialItemEffects || g.WebDndItemEffects || null
    };
  }

  /**
   * Projedeki aktif UMD modüllerinden geçerli tüm BG3 enum ve registry anahtarlarını okur.
   */
  function getDynamicSchemaMetadata() {
    const { gameRules, conditions, actionEcon, reactions, itemEffects } = getDeps();

    const itemTypes = Array.isArray(gameRules?.BG3_ITEM_TYPES) ? [...gameRules.BG3_ITEM_TYPES] : [...FALLBACK_ITEM_TYPES];
    const rarities = Array.isArray(gameRules?.BG3_RARITIES)
      ? [...gameRules.BG3_RARITIES]
      : (gameRules?.BG3_RARITY_LABELS ? Object.keys(gameRules.BG3_RARITY_LABELS) : [...FALLBACK_RARITIES]);
    const weaponProperties = Array.isArray(gameRules?.BG3_WEAPON_PROPERTIES)
      ? [...gameRules.BG3_WEAPON_PROPERTIES]
      : [...FALLBACK_WEAPON_PROPERTIES];
    const weaponSubtypes = Array.isArray(gameRules?.BG3_WEAPON_SUBTYPES)
      ? [...gameRules.BG3_WEAPON_SUBTYPES]
      : [...FALLBACK_WEAPON_SUBTYPES];
    const equipmentSlots = Array.isArray(gameRules?.BG3_EQUIPMENT_SLOTS)
      ? [...gameRules.BG3_EQUIPMENT_SLOTS]
      : [...FALLBACK_EQUIPMENT_SLOTS];
    const damageTypes = Array.isArray(gameRules?.CANONICAL_DAMAGE_TYPES)
      ? [...gameRules.CANONICAL_DAMAGE_TYPES]
      : (Array.isArray(gameRules?.BG3_CANONICAL_DAMAGE_TYPES)
        ? [...gameRules.BG3_CANONICAL_DAMAGE_TYPES]
        : [...FALLBACK_DAMAGE_TYPES]);
    const weaponActions = gameRules?.WEAPON_ACTIONS_REGISTRY && typeof gameRules.WEAPON_ACTIONS_REGISTRY === 'object'
      ? Object.keys(gameRules.WEAPON_ACTIONS_REGISTRY)
      : [...FALLBACK_WEAPON_ACTIONS];
    const conditionKeys = conditions?.CONDITIONS_REGISTRY && typeof conditions.CONDITIONS_REGISTRY === 'object'
      ? Object.keys(conditions.CONDITIONS_REGISTRY)
      : [];
    const reactionKeys = Array.isArray(reactions?.REACTION_KEYS)
      ? [...reactions.REACTION_KEYS]
      : (reactions?.REACTIONS_REGISTRY ? Object.keys(reactions.REACTIONS_REGISTRY) : [...FALLBACK_REACTIONS]);
    const actionCosts = Array.isArray(actionEcon?.ACTION_COST_VALUES)
      ? [...actionEcon.ACTION_COST_VALUES]
      : [...FALLBACK_ACTION_COSTS];

    return {
      itemTypes,
      rarities,
      weaponProperties,
      weaponSubtypes,
      equipmentSlots,
      damageTypes,
      weaponActions,
      conditions: conditionKeys,
      reactions: reactionKeys,
      actionCosts,
      abilityKeys: [...ABILITY_KEYS],
      spellcastingAbilities: [...SPELLCASTING_ABILITIES],
      targetTypes: [...TARGET_TYPES],
      aoeShapes: [...AOE_SHAPES],
      actionNatures: [...ACTION_NATURES],
      races: Array.isArray(gameRules?.BG3_RACES) ? [...gameRules.BG3_RACES] : [],
      classes: Array.isArray(gameRules?.BG3_CLASSES) ? [...gameRules.BG3_CLASSES] : [],
      itemTriggers: Array.isArray(itemEffects?.ITEM_EFFECT_TRIGGERS)
        ? [...itemEffects.ITEM_EFFECT_TRIGGERS]
        : ['on_hit', 'on_crit', 'on_damaged', 'on_kill', 'on_miss', 'on_evade', 'turn_start', 'turn_end', 'on_heal', 'on_spell_cast'],
      itemConditionTypes: Array.isArray(itemEffects?.ITEM_CONDITION_TYPES)
        ? [...itemEffects.ITEM_CONDITION_TYPES]
        : ['always', 'is_concentrating', 'hp_below_pct', 'hp_full', 'target_has_condition'],
      itemAttackKinds: Array.isArray(itemEffects?.ITEM_ATTACK_KINDS)
        ? [...itemEffects.ITEM_ATTACK_KINDS]
        : ['melee', 'ranged', 'weapon', 'spell'],
      itemAbilityRestTypes: Array.isArray(itemEffects?.ITEM_ABILITY_REST_TYPES)
        ? [...itemEffects.ITEM_ABILITY_REST_TYPES]
        : ['per_turn', 'short_rest', 'long_rest'],
      auraTargetFilters: ['enemies', 'allies', 'all'],
      auraTriggerEvents: ['enter', 'turn_start', 'wearer_move'],
      teleportModes: ['before_hit', 'after_hit', 'to_ground']
    };
  }

  function normNameKey(val) {
    return String(val ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
  }

  function hasValue(val) {
    return val !== undefined && val !== null && val !== '';
  }

  function finiteIntOrNull(val) {
    if (!hasValue(val)) return null;
    if (typeof val === 'boolean') return null;
    const n = Number(val);
    if (!Number.isFinite(n)) return null;
    return Math.trunc(n);
  }

  function finiteNumOrNull(val) {
    if (!hasValue(val)) return null;
    if (typeof val === 'boolean') return null;
    const n = Number(val);
    return Number.isFinite(n) ? n : null;
  }

  function clamp(n, min, max) {
    return Math.max(min, Math.min(max, n));
  }

  function normalizeAcOverrideValue(raw) {
    const n = finiteIntOrNull(raw);
    if (n === null || n <= 0) return null;
    return clamp(n, 1, 50);
  }

  function computeLineColumn(text, offset) {
    const safeText = String(text || '');
    const safeOffset = clamp(Number(offset) || 0, 0, safeText.length);
    const slice = safeText.slice(0, safeOffset);
    const lines = slice.split(/\r?\n/);
    return {
      line: lines.length,
      column: (lines[lines.length - 1] || '').length + 1
    };
  }

  function extractPosFromSyntaxError(err, text) {
    const msg = String(err?.message || '');
    const mLineCol = msg.match(/line\s+(\d+)\s+column\s+(\d+)/i);
    if (mLineCol) {
      return { line: parseInt(mLineCol[1], 10) || 1, column: parseInt(mLineCol[2], 10) || 1 };
    }
    const mPos = msg.match(/position\s+(\d+)/i);
    if (mPos) {
      return computeLineColumn(text, parseInt(mPos[1], 10) || 0);
    }
    return { line: 1, column: 1 };
  }

  function stripTrailingCommasOutsideStrings(jsonStr) {
    let out = '';
    let inString = false;
    let escaped = false;
    for (let i = 0; i < jsonStr.length; i++) {
      const ch = jsonStr[i];
      if (inString) {
        out += ch;
        if (escaped) {
          escaped = false;
        } else if (ch === '\\') {
          escaped = true;
        } else if (ch === '"') {
          inString = false;
        }
        continue;
      }
      if (ch === '"') {
        inString = true;
        out += ch;
        continue;
      }
      if (ch === ',') {
        let j = i + 1;
        while (j < jsonStr.length && /\s/.test(jsonStr[j])) j++;
        if (jsonStr[j] === '}' || jsonStr[j] === ']') {
          continue;
        }
      }
      out += ch;
    }
    return out;
  }

  function extractBalancedJsonSpan(text) {
    const str = String(text || '');
    let startIdx = -1;
    let openChar = null;
    for (let i = 0; i < str.length; i++) {
      if (str[i] === '{' || str[i] === '[') {
        startIdx = i;
        openChar = str[i];
        break;
      }
    }
    if (startIdx < 0) return null;
    const closeChar = openChar === '{' ? '}' : ']';

    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let i = startIdx; i < str.length; i++) {
      const ch = str[i];
      if (inString) {
        if (escaped) escaped = false;
        else if (ch === '\\') escaped = true;
        else if (ch === '"') inString = false;
        continue;
      }
      if (ch === '"') {
        inString = true;
        continue;
      }
      if (ch === openChar) depth++;
      else if (ch === closeChar) {
        depth--;
        if (depth === 0) {
          return { slice: str.slice(startIdx, i + 1), startOffset: startIdx };
        }
      }
    }
    return { slice: str.slice(startIdx), startOffset: startIdx };
  }

  function tryParseJsonCandidate(candidateText) {
    const cleaned = stripTrailingCommasOutsideStrings(String(candidateText || '').trim());
    try {
      return { ok: true, value: JSON.parse(cleaned), text: cleaned };
    } catch (err) {
      return { ok: false, error: err, text: cleaned };
    }
  }

  function detectSingleEntityCategory(obj) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
    if (
      hasValue(obj.item_type) || hasValue(obj.itemType) ||
      (obj.weapon_data && typeof obj.weapon_data === 'object') ||
      (obj.armor_data && typeof obj.armor_data === 'object') ||
      (obj.stat_bonuses && typeof obj.stat_bonuses === 'object') ||
      hasValue(obj.slot_hint) || hasValue(obj.rarity)
    ) {
      return 'items';
    }
    if (
      hasValue(obj.max_hp) || hasValue(obj.maxHp) || hasValue(obj.hp) ||
      hasValue(obj.challenge_rating) || hasValue(obj.challengeRating) ||
      (obj.equipByName && typeof obj.equipByName === 'object') ||
      Array.isArray(obj.inventoryByName) ||
      Array.isArray(obj.presetNames) ||
      (obj.stats && typeof obj.stats === 'object') ||
      hasValue(obj.str) || hasValue(obj.vision_range) || hasValue(obj.visionRange)
    ) {
      return 'npcs';
    }
    if (
      (obj.dicePools && typeof obj.dicePools === 'object') ||
      (obj.dice_pools && typeof obj.dice_pools === 'object') ||
      hasValue(obj.damageDice) || hasValue(obj.damageFormula) ||
      hasValue(obj.healDice) || hasValue(obj.actionCost) || hasValue(obj.action_cost) ||
      hasValue(obj.actionNature) || hasValue(obj.baseSpellLevel) || hasValue(obj.spellLevel) ||
      hasValue(obj.spell_level) || hasValue(obj.aoeShape) || hasValue(obj.reactionKey)
    ) {
      return 'presets';
    }
    return null;
  }

  function coerceParsedToBundle(parsed) {
    const bundle = { items: [], presets: [], npcs: [] };
    const warnings = [];

    if (Array.isArray(parsed)) {
      let uncategorized = 0;
      parsed.forEach((entry) => {
        const cat = detectSingleEntityCategory(entry);
        if (cat) bundle[cat].push(entry);
        else uncategorized++;
      });
      if (uncategorized > 0) {
        warnings.push(`${uncategorized} adet kategori tespit edilemeyen dizi öğesi atlandı.`);
      }
      return { bundle, warnings, recognizedContainer: true };
    }

    if (!parsed || typeof parsed !== 'object') {
      return { bundle, warnings: ['Geçerli bir JSON nesnesi veya dizisi bekleniyor.'], recognizedContainer: false };
    }

    const rawItems = parsed.items ?? parsed.equipment ?? parsed.gear;
    const rawPresets = parsed.presets ?? parsed.attacks ?? parsed.spells ?? parsed.actions;
    const rawNpcs = parsed.npcs ?? parsed.monsters ?? parsed.creatures ?? parsed.templates;

    if (rawItems !== undefined || rawPresets !== undefined || rawNpcs !== undefined) {
      if (Array.isArray(rawItems)) bundle.items = rawItems;
      else if (rawItems && typeof rawItems === 'object') bundle.items = [rawItems];

      if (Array.isArray(rawPresets)) bundle.presets = rawPresets;
      else if (rawPresets && typeof rawPresets === 'object') bundle.presets = [rawPresets];

      if (Array.isArray(rawNpcs)) bundle.npcs = rawNpcs;
      else if (rawNpcs && typeof rawNpcs === 'object') bundle.npcs = [rawNpcs];

      return { bundle, warnings, recognizedContainer: true };
    }

    const singleCat = detectSingleEntityCategory(parsed);
    if (singleCat) {
      bundle[singleCat].push(parsed);
      return { bundle, warnings, recognizedContainer: true };
    }

    return { bundle, warnings, recognizedContainer: false };
  }

  /**
   * AI metni, markdown kod bloğu veya ham JSON stringini pakete dönüştürür.
   */
  function extractAndParseBundle(rawInput) {
    if (rawInput && typeof rawInput === 'object') {
      const coerced = coerceParsedToBundle(rawInput);
      return {
        ok: coerced.recognizedContainer,
        bundle: coerced.bundle,
        warnings: coerced.warnings,
        error: coerced.recognizedContainer ? null : 'JSON nesnesi items, presets veya npcs alanlarından birini içermelidir.'
      };
    }

    const rawStr = String(rawInput ?? '').replace(/^\uFEFF/, '');
    if (!rawStr.trim()) {
      return {
        ok: false,
        bundle: { items: [], presets: [], npcs: [] },
        warnings: [],
        error: 'İçe aktarılacak JSON içeriği boş. Lütfen JSON yapıştırın veya dosya yükleyin.',
        line: 1,
        column: 1
      };
    }

    const candidates = [];
    const fenceRe = /```(?:json|json5|javascript|js)?\s*\r?\n?([\s\S]*?)```/gi;
    let match;
    while ((match = fenceRe.exec(rawStr)) !== null) {
      if (match[1] && match[1].trim()) {
        candidates.push({ text: match[1].trim(), source: 'fenced' });
      }
    }

    const trimmedRaw = rawStr.trim();
    if (trimmedRaw.startsWith('{') || trimmedRaw.startsWith('[')) {
      candidates.push({ text: trimmedRaw, source: 'direct' });
    }

    const span = extractBalancedJsonSpan(rawStr);
    if (span && span.slice) {
      candidates.push({ text: span.slice, source: 'extracted' });
    }

    if (candidates.length === 0) {
      return {
        ok: false,
        bundle: { items: [], presets: [], npcs: [] },
        warnings: [],
        error: 'Metin içinde geçerli bir JSON nesnesi ({...}) veya dizisi ([...]) bulunamadı.',
        line: 1,
        column: 1
      };
    }

    let lastFailure = null;
    for (let i = 0; i < candidates.length; i++) {
      const cand = candidates[i];
      const attempt = tryParseJsonCandidate(cand.text);
      if (attempt.ok) {
        const coerced = coerceParsedToBundle(attempt.value);
        if (!coerced.recognizedContainer) {
          return {
            ok: false,
            bundle: coerced.bundle,
            warnings: coerced.warnings,
            error: 'Ayrıştırılan JSON bilinen bir BG3 eşya, büyü veya NPC şemasıyla eşleşmiyor.',
            line: 1,
            column: 1
          };
        }
        return {
          ok: true,
          bundle: coerced.bundle,
          warnings: coerced.warnings,
          error: null,
          sourceType: cand.source
        };
      }
      lastFailure = { err: attempt.error, text: attempt.text };
    }

    const pos = extractPosFromSyntaxError(lastFailure?.err, lastFailure?.text || trimmedRaw);
    const rawMsg = String(lastFailure?.err?.message || 'Bilinmeyen ayrıştırma hatası');
    return {
      ok: false,
      bundle: { items: [], presets: [], npcs: [] },
      warnings: [],
      error: `JSON sözdizimi hatası (Satır ${pos.line}, Sütun ${pos.column}): ${rawMsg}`,
      line: pos.line,
      column: pos.column
    };
  }

  function normalizeDamageTypeStrict(val, validDamageTypes) {
    const raw = String(val ?? '').trim().toLowerCase();
    if (!raw) return { key: null, recognized: false };
    if (validDamageTypes.includes(raw)) return { key: raw, recognized: true };
    const aliased = DAMAGE_TYPE_ALIASES[raw];
    if (aliased && validDamageTypes.includes(aliased)) return { key: aliased, recognized: true };
    return { key: null, recognized: false };
  }

  /**
   * "2d8+4" / "8d6" / "1d10 - 1" biçimindeki zar ifadelerini doğrular ve { dice, bonus } çıkarır.
   */
  function parseDiceExprStrict(expr) {
    if (typeof expr === 'number' && Number.isFinite(expr)) {
      const bonusInt = Math.trunc(expr);
      return { ok: true, dice: {}, bonus: bonusInt, normalized: bonusInt !== 0 ? String(bonusInt) : '' };
    }
    const raw = String(expr ?? '').trim();
    if (!raw) return { ok: true, dice: {}, bonus: 0, normalized: '' };

    const stripped = raw.replace(/\s+/g, '').replace(/\u2212/g, '-');
    const tokenRe = /([+-]?)(\d+d\d+|\d+)/gi;
    let consumed = '';
    const dice = {};
    let bonus = 0;
    let m;
    while ((m = tokenRe.exec(stripped)) !== null) {
      consumed += m[0];
      const sign = m[1] === '-' ? -1 : 1;
      const body = m[2].toLowerCase();
      if (body.includes('d')) {
        if (sign < 0) return { ok: false, error: `Negatif zar terimi desteklenmiyor: "${raw}"` };
        const [cntStr, faceStr] = body.split('d');
        const cnt = parseInt(cntStr, 10);
        const face = parseInt(faceStr, 10);
        if (!Number.isFinite(cnt) || cnt <= 0 || cnt > 50 || !VALID_DIE_FACES.has(face)) {
          return { ok: false, error: `Geçersiz zar ifadesi "${raw}" (geçerli zar yüzleri: d4, d6, d8, d10, d12, d20)` };
        }
        const key = `d${face}`;
        dice[key] = (dice[key] || 0) + cnt;
      } else {
        bonus += sign * parseInt(body, 10);
      }
    }

    if (consumed !== stripped || (Object.keys(dice).length === 0 && !/^[+-]?\d+$/.test(stripped))) {
      return { ok: false, error: `Bozuk zar ifadesi: "${raw}"` };
    }

    return { ok: true, dice, bonus, normalized: raw };
  }

  function validateDicePoolObj(pool, label, errors, warnings, validDamageTypes, defaultDamageType) {
    if (!pool || typeof pool !== 'object') return {};
    const outDice = {};
    const rawDice = pool.dice && typeof pool.dice === 'object' ? pool.dice : {};
    for (const [rawKey, rawCnt] of Object.entries(rawDice)) {
      const faceNum = parseInt(String(rawKey).replace(/^d/i, ''), 10);
      const cnt = finiteIntOrNull(rawCnt);
      if (!VALID_DIE_FACES.has(faceNum) || cnt === null || cnt < 0 || cnt > 50) {
        errors.push(`${label} içinde geçersiz zar tanımı (${rawKey}: ${rawCnt}).`);
      } else if (cnt > 0) {
        outDice[`d${faceNum}`] = cnt;
      }
    }
    const rawBonus = finiteIntOrNull(pool.bonus);
    if (hasValue(pool.bonus) && rawBonus === null) {
      errors.push(`${label} bonus değeri geçerli bir tamsayı olmalıdır.`);
    }
    const bonus = clamp(rawBonus ?? 0, -50, 200);
    let damageType = defaultDamageType || null;
    if (hasValue(pool.damageType)) {
      const dt = normalizeDamageTypeStrict(pool.damageType, validDamageTypes);
      if (dt.recognized) damageType = dt.key;
      else warnings.push(`${label} içinde tanınmayan hasar türü ("${pool.damageType}") varsayılana (${damageType || 'slashing'}) çekildi.`);
    }
    const res = { dice: outDice, bonus };
    if (damageType) res.damageType = damageType;
    return res;
  }

  function validateItemRecord(raw, idx, meta) {
    const errors = [];
    const warnings = [];
    const src = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : null;
    if (!src) {
      return {
        index: idx,
        key: `item_${idx}`,
        rawName: 'Geçersiz Eşya',
        normalized: null,
        errors: ['Eşya kaydı geçerli bir JSON nesnesi olmalıdır.'],
        warnings: [],
        meta: {}
      };
    }

    const name = String(src.name || '').trim();
    if (!name) errors.push('Zorunlu eşya adı (name) eksik.');

    const rawType = src.item_type ?? src.itemType;
    let itemType = null;
    if (hasValue(rawType)) {
      const lowType = String(rawType).trim().toLowerCase();
      if (meta.itemTypes.includes(lowType)) {
        itemType = lowType;
      } else {
        errors.push(`Geçersiz eşya türü (item_type: "${rawType}"). Geçerliler: ${meta.itemTypes.join(', ')}`);
      }
    } else if (src.weapon_data) {
      itemType = 'weapon';
      warnings.push('Eksik item_type alanı weapon_data üzerinden "weapon" olarak atandı.');
    } else if (src.armor_data) {
      itemType = src.armor_data.armorType === 'shield' ? 'shield' : 'armor';
      warnings.push(`Eksik item_type alanı armor_data üzerinden "${itemType}" olarak atandı.`);
    } else if (src.consumable_data || src.consumableData) {
      itemType = 'consumable';
      warnings.push('Eksik item_type alanı consumable_data üzerinden "consumable" olarak atandı.');
    } else {
      errors.push(`Zorunlu item_type eksik. Geçerliler: ${meta.itemTypes.join(', ')}`);
    }

    const rawRarity = src.rarity;
    let rarity = 'common';
    if (!hasValue(rawRarity)) {
      warnings.push('Eksik nadirlik (rarity) alanı "common" olarak atandı.');
    } else {
      const lowRarity = String(rawRarity).trim().toLowerCase();
      if (meta.rarities.includes(lowRarity)) {
        rarity = lowRarity;
      } else {
        warnings.push(`Tanınmayan nadirlik ("${rawRarity}") "common" olarak düzeltildi.`);
      }
    }

    const weightVal = finiteNumOrNull(src.weight);
    const weight = weightVal !== null ? Math.max(0, weightVal) : 1;
    const valueGpVal = finiteIntOrNull(src.value_gp ?? src.valueGp);
    const value_gp = valueGpVal !== null ? Math.max(0, valueGpVal) : 10;

    let weapon_data = null;
    if (itemType === 'weapon') {
      const wRaw = (src.weapon_data && typeof src.weapon_data === 'object') ? src.weapon_data : {};
      const cat = wRaw.category === 'ranged' ? 'ranged' : 'melee';
      if (hasValue(wRaw.category) && !['melee', 'ranged'].includes(wRaw.category)) {
        warnings.push(`Tanınmayan silah kategorisi ("${wRaw.category}") "${cat}" olarak düzeltildi.`);
      }

      const rawDmgDice = hasValue(wRaw.damageDice) ? String(wRaw.damageDice).trim() : null;
      let damageDice = '1d6';
      if (!rawDmgDice) {
        warnings.push('Silah damageDice belirtilmedi; varsayılan "1d6" atandı.');
      } else {
        const dp = parseDiceExprStrict(rawDmgDice);
        if (!dp.ok || Object.keys(dp.dice).length === 0) {
          errors.push(dp.error || `Bozuk silah damageDice ifadesi: "${rawDmgDice}"`);
        } else {
          damageDice = rawDmgDice;
        }
      }

      let versatileDice = null;
      if (hasValue(wRaw.versatileDice)) {
        const vp = parseDiceExprStrict(wRaw.versatileDice);
        if (!vp.ok || Object.keys(vp.dice).length === 0) {
          errors.push(vp.error || `Bozuk versatileDice ifadesi: "${wRaw.versatileDice}"`);
        } else {
          versatileDice = String(wRaw.versatileDice).trim();
        }
      }

      const defDmgType = cat === 'ranged' ? 'piercing' : 'slashing';
      let damageType = defDmgType;
      if (!hasValue(wRaw.damageType)) {
        warnings.push(`Silah damageType belirtilmedi; "${defDmgType}" atandı.`);
      } else {
        const dt = normalizeDamageTypeStrict(wRaw.damageType, meta.damageTypes);
        if (dt.recognized) damageType = dt.key;
        else warnings.push(`Tanınmayan silah hasar türü ("${wRaw.damageType}") "${defDmgType}" olarak düzeltildi.`);
      }

      const extraDamage = [];
      if (Array.isArray(wRaw.extraDamage)) {
        wRaw.extraDamage.forEach((ed, edIdx) => {
          if (!ed || typeof ed !== 'object') return;
          const edDiceRaw = hasValue(ed.dice) ? String(ed.dice).trim() : '';
          if (edDiceRaw) {
            const edParse = parseDiceExprStrict(edDiceRaw);
            if (!edParse.ok) {
              errors.push(`Ek hasar #${edIdx + 1} zar ifadesi bozuk: "${edDiceRaw}"`);
              return;
            }
          }
          let edType = 'fire';
          if (hasValue(ed.type)) {
            const edt = normalizeDamageTypeStrict(ed.type, meta.damageTypes);
            if (edt.recognized) edType = edt.key;
            else warnings.push(`Ek hasar türü ("${ed.type}") tanınmadığı için "fire" olarak ayarlandı.`);
          }
          const edBonus = finiteIntOrNull(ed.bonus) ?? 0;
          extraDamage.push({ dice: edDiceRaw || '1d4', type: edType, bonus: edBonus });
        });
      }

      const rawProps = Array.isArray(wRaw.properties) ? wRaw.properties : [];
      const cleanProps = [];
      const droppedProps = [];
      rawProps.forEach(p => {
        const k = String(p ?? '').trim().toLowerCase();
        if (meta.weaponProperties.includes(k)) cleanProps.push(k);
        else if (k) droppedProps.push(k);
      });
      if (droppedProps.length > 0) {
        warnings.push(`Tanınmayan silah özellikleri ayıklandı: ${droppedProps.join(', ')}`);
      }

      let cleanWeaponActions;
      const rawWa = wRaw.weaponActions ?? wRaw.weapon_actions;
      if (Array.isArray(rawWa)) {
        cleanWeaponActions = [];
        const droppedWa = [];
        rawWa.forEach(wa => {
          const k = String(wa ?? '').trim().toLowerCase();
          if (meta.weaponActions.includes(k)) cleanWeaponActions.push(k);
          else if (k) droppedWa.push(k);
        });
        if (droppedWa.length > 0) {
          warnings.push(`Tanınmayan silah yetenekleri (weaponActions) ayıklandı: ${droppedWa.join(', ')}`);
        }
      }

      const rawSub = String(wRaw.weaponSubtype ?? wRaw.weapon_subtype ?? '').trim().toLowerCase();
      let weaponSubtype = 'other';
      if (rawSub) {
        if (meta.weaponSubtypes.includes(rawSub)) weaponSubtype = rawSub;
        else warnings.push(`Tanınmayan silah alt tipi ("${rawSub}") "other" olarak ayarlandı.`);
      }

      const ench = finiteIntOrNull(wRaw.enchantBonus);
      const rNorm = finiteIntOrNull(wRaw.rangeNormal);
      const rLong = finiteIntOrNull(wRaw.rangeLong);

      weapon_data = {
        category: cat,
        weaponGroup: wRaw.weaponGroup === 'simple' ? 'simple' : 'martial',
        weaponSubtype,
        damageDice,
        versatileDice,
        damageType,
        extraDamage,
        enchantBonus: clamp(ench ?? 0, -5, 10),
        rangeNormal: clamp(rNorm ?? (cat === 'ranged' ? 16 : 1), 1, 200),
        rangeLong: clamp(rLong ?? (cat === 'ranged' ? 64 : 1), 1, 500),
        properties: Array.from(new Set(cleanProps)),
        ...(cleanWeaponActions !== undefined ? { weaponActions: Array.from(new Set(cleanWeaponActions)) } : {})
      };
    }

    let armor_data = null;
    if (itemType === 'armor' || itemType === 'shield') {
      const aRaw = (src.armor_data && typeof src.armor_data === 'object') ? src.armor_data : {};
      const armorType = itemType === 'shield'
        ? 'shield'
        : (['light', 'medium', 'heavy'].includes(aRaw.armorType) ? aRaw.armorType : 'light');
      if (itemType === 'armor' && hasValue(aRaw.armorType) && !['light', 'medium', 'heavy'].includes(aRaw.armorType)) {
        warnings.push(`Tanınmayan zırh sınıfı ("${aRaw.armorType}") "light" olarak düzeltildi.`);
      }

      let baseAC = itemType === 'shield' ? 2 : 11;
      if (hasValue(aRaw.baseAC)) {
        const parsedAc = finiteIntOrNull(aRaw.baseAC);
        if (parsedAc === null || parsedAc < 0 || parsedAc > 30) {
          errors.push(`Geçersiz baseAC değeri ("${aRaw.baseAC}"). 0 ile 30 arasında olmalıdır.`);
        } else {
          baseAC = parsedAc;
        }
      } else {
        warnings.push(`Zırh baseAC belirtilmedi; varsayılan ${baseAC} atandı.`);
      }

      const maxDex = finiteIntOrNull(aRaw.maxDexBonus);
      const minStr = finiteIntOrNull(aRaw.minStrength);
      const aEnch = finiteIntOrNull(aRaw.enchantBonus);

      armor_data = {
        armorType,
        baseAC,
        maxDexBonus: armorType === 'heavy' ? 0 : (maxDex !== null ? clamp(maxDex, 0, 10) : (armorType === 'medium' ? 2 : null)),
        enchantBonus: clamp(aEnch ?? 0, -5, 10),
        stealthDisadvantage: Boolean(aRaw.stealthDisadvantage),
        minStrength: minStr !== null ? clamp(minStr, 1, 30) : null
      };
    }

    const sbRaw = (src.stat_bonuses && typeof src.stat_bonuses === 'object') ? src.stat_bonuses : {};
    const rawRes = Array.isArray(sbRaw.resistances) ? sbRaw.resistances : [];
    const cleanRes = [];
    const droppedRes = [];
    rawRes.forEach(r => {
      const dt = normalizeDamageTypeStrict(r, meta.damageTypes);
      if (dt.recognized) cleanRes.push(dt.key);
      else if (String(r || '').trim()) droppedRes.push(String(r).trim());
    });
    if (droppedRes.length > 0) {
      warnings.push(`Eşya dirençlerinde tanınmayan hasar türleri ayıklandı: ${droppedRes.join(', ')}`);
    }

    const stat_bonuses = {
      acBonus: clamp(finiteIntOrNull(sbRaw.acBonus) ?? 0, -10, 20),
      savingThrowBonus: clamp(finiteIntOrNull(sbRaw.savingThrowBonus) ?? 0, -10, 20),
      speedBonus: clamp(finiteIntOrNull(sbRaw.speedBonus) ?? 0, -60, 120),
      visionRangeBonus: clamp(finiteIntOrNull(sbRaw.visionRangeBonus) ?? 0, -30, 60),
      abilityBonuses: sbRaw.abilityBonuses && typeof sbRaw.abilityBonuses === 'object' ? sbRaw.abilityBonuses : {},
      resistances: Array.from(new Set(cleanRes))
    };

    const isPlayerVisible = typeof src.is_player_visible === 'boolean'
      ? src.is_player_visible
      : (typeof src.isPlayerVisible === 'boolean' ? src.isPlayerVisible : false);

    const { gameRules, itemEffects } = getDeps();
    const rawItemEffects = src.item_effects ?? src.itemEffects;
    if (rawItemEffects !== undefined && rawItemEffects !== null && (typeof rawItemEffects !== 'object' || Array.isArray(rawItemEffects))) {
      warnings.push('item_effects alanı nesne formatında olmalıdır; varsayılan boş yapı uygulandı.');
    }
    const rawEffObj = (rawItemEffects && typeof rawItemEffects === 'object' && !Array.isArray(rawItemEffects)) ? JSON.parse(JSON.stringify(rawItemEffects)) : null;
    if (rawEffObj) {
      const checkCondKey = (rawKey, ctxLabel) => {
        const clean = String(rawKey || '').trim().toLowerCase();
        if (!clean) return;
        if (meta.conditions.length > 0 && !meta.conditions.includes(clean)) {
          warnings.push(`item_effects ${ctxLabel} içinde tanınmayan durum anahtarı: "${rawKey}".`);
        }
      };
      (Array.isArray(rawEffObj.conditionImmunities) ? rawEffObj.conditionImmunities : []).forEach(k => checkCondKey(k, 'conditionImmunities'));
      (Array.isArray(rawEffObj.passiveConditions) ? rawEffObj.passiveConditions : []).forEach(k => checkCondKey(k, 'passiveConditions'));
      (Array.isArray(rawEffObj.conditionalModifiers) ? rawEffObj.conditionalModifiers : []).forEach(cm => {
        if (cm?.when) {
          const wt = typeof cm.when === 'string' ? cm.when : cm.when.type;
          if (wt && !meta.itemConditionTypes.includes(String(wt).toLowerCase())) {
            warnings.push(`conditionalModifiers içinde tanınmayan koşul türü ("${wt}") "always" olarak ele alınabilir.`);
          }
          if (cm.when.conditionKey) checkCondKey(cm.when.conditionKey, 'target_has_condition');
        }
      });
      (Array.isArray(rawEffObj.triggeredEffects) ? rawEffObj.triggeredEffects : []).forEach(tr => {
        if (tr?.trigger) {
          const normTrig = typeof itemEffects?.normalizeTriggerName === 'function'
            ? itemEffects.normalizeTriggerName(tr.trigger)
            : String(tr.trigger).toLowerCase();
          if (!meta.itemTriggers.includes(normTrig)) {
            warnings.push(`triggeredEffects içinde tanınmayan tetikleyici ("${tr.trigger}"). Geçerli: ${meta.itemTriggers.join(', ')}`);
          }
        }
        [tr?.effects?.applyCondition, tr?.effects?.applyConditionToSelf].forEach(ac => {
          if (!ac || typeof ac !== 'object') return;
          if (ac.key && !ac.customCondition) checkCondKey(ac.key, 'triggered applyCondition');
        });
      });
      (Array.isArray(rawEffObj.auras) ? rawEffObj.auras : []).forEach((au, auIdx) => {
        if (!au || typeof au !== 'object') return;
        const rawR = Number(au.radiusCells ?? au.radius_cells);
        if (hasValue(au.radiusCells ?? au.radius_cells) && (!Number.isFinite(rawR) || rawR <= 0 || rawR > 12)) {
          warnings.push(`auras[${auIdx}] radiusCells ("${au.radiusCells}") 0.5-12 aralığına sıkıştırıldı.`);
        }
        if (au.targetFilter && !meta.auraTargetFilters.includes(String(au.targetFilter).toLowerCase())) {
          warnings.push(`auras[${auIdx}] tanınmayan targetFilter ("${au.targetFilter}"); enemies kullanıldı.`);
        }
        const acOt = au.onTrigger?.applyCondition;
        if (acOt && acOt.key && !acOt.customCondition) {
          checkCondKey(acOt.key, 'aura onTrigger applyCondition');
        }
      });
      (Array.isArray(rawEffObj.grantedAbilities) ? rawEffObj.grantedAbilities : []).forEach((ab, abIdx) => {
        if (!ab || typeof ab !== 'object') return;
        if (ab.restType && !meta.itemAbilityRestTypes.includes(String(ab.restType).toLowerCase())) {
          warnings.push(`grantedAbilities "${ab.name || ''}" için tanınmayan yenilenme türü ("${ab.restType}"); short_rest kullanıldı.`);
        }
        const pName = String(ab.presetName ?? ab.preset_name ?? '').trim();
        const inl = (ab.inlinePreset && typeof ab.inlinePreset === 'object' && !Array.isArray(ab.inlinePreset))
          ? ab.inlinePreset
          : ((ab.inline_preset && typeof ab.inline_preset === 'object' && !Array.isArray(ab.inline_preset)) ? ab.inline_preset : null);
        if (inl) {
          const inlSave = inl.saveStat ?? inl.save_stat ?? inl.saveAbility ?? inl.save_ability;
          if (hasValue(inlSave)) {
            const up = String(inlSave).trim().toUpperCase();
            if (meta.abilityKeys.includes(up)) inl.saveStat = up;
            delete inl.saveAbility;
            delete inl.save_ability;
            delete inl.save_stat;
          }
        }
        if (pName && inl) {
          const hasInlineKeys = Object.keys(inl).length > 0;
          if (hasInlineKeys) {
            delete ab.presetName;
            delete ab.preset_name;
            warnings.push(`grantedAbilities "${ab.name || `#${abIdx + 1}`}": hem presetName hem inlinePreset birlikte verilmiş; çakışmayı önlemek için yalnızca inlinePreset korundu.`);
          } else {
            delete ab.inlinePreset;
            delete ab.inline_preset;
            warnings.push(`grantedAbilities "${ab.name || `#${abIdx + 1}`}": boş inlinePreset kaldırılıp yalnızca presetName ("${pName}") korundu.`);
          }
        }
      });
    }
    const normalizedItemEffects = typeof itemEffects?.normalizeItemEffects === 'function'
      ? itemEffects.normalizeItemEffects(rawEffObj)
      : (rawEffObj || {});

    let consumable_data = {};
    if (itemType === 'consumable') {
      const rawConsSrc = src.consumable_data ?? src.consumableData ?? {};
      const rawCons = (rawConsSrc && typeof rawConsSrc === 'object' && !Array.isArray(rawConsSrc))
        ? JSON.parse(JSON.stringify(rawConsSrc))
        : {};
      const cApi = initialConsumables || (typeof window !== 'undefined' ? window.WebDndConsumables : null);
      const sApi = initialSurfaces || (typeof window !== 'undefined' ? window.WebDndSurfaces : null);
      if (rawCons && typeof rawCons === 'object') {
        const subRaw = String(rawCons.consumableType ?? rawCons.subType ?? rawCons.subtype ?? 'potion').toLowerCase().trim();
        if (rawCons.consumableType && !['potion', 'scroll', 'throwable', 'grenade', 'bomb'].includes(subRaw)) {
          warnings.push(`Tanınmayan sarf alt türü ("${rawCons.consumableType}") "potion" olarak düzeltildi.`);
        }
        const cPresetName = String(rawCons.presetName ?? rawCons.preset_name ?? '').trim();
        const cInline = (rawCons.inlinePreset && typeof rawCons.inlinePreset === 'object' && !Array.isArray(rawCons.inlinePreset))
          ? rawCons.inlinePreset
          : ((rawCons.inline_preset && typeof rawCons.inline_preset === 'object' && !Array.isArray(rawCons.inline_preset)) ? rawCons.inline_preset : null);
        if (cInline) {
          const cInlSave = cInline.saveStat ?? cInline.save_stat ?? cInline.saveAbility ?? cInline.save_ability;
          if (hasValue(cInlSave)) {
            const up = String(cInlSave).trim().toUpperCase();
            if (meta.abilityKeys.includes(up)) cInline.saveStat = up;
            delete cInline.saveAbility;
            delete cInline.save_ability;
            delete cInline.save_stat;
          }
        }
        if (cPresetName && cInline) {
          if (Object.keys(cInline).length > 0) {
            delete rawCons.presetName;
            delete rawCons.preset_name;
            warnings.push(`consumable_data: hem presetName hem inlinePreset birlikte verilmiş; çakışmayı önlemek için yalnızca inlinePreset korundu.`);
          } else {
            delete rawCons.inlinePreset;
            delete rawCons.inline_preset;
            warnings.push(`consumable_data: boş inlinePreset kaldırılıp yalnızca presetName ("${cPresetName}") korundu.`);
          }
        }
        consumable_data = cApi?.normalizeConsumableData ? cApi.normalizeConsumableData(rawCons) : { ...rawCons };
        if (consumable_data.damageType && !meta.damageTypes.includes(consumable_data.damageType)) {
          warnings.push(`Sarf eşyasında tanınmayan hasar türü ("${consumable_data.damageType}").`);
        }
        (consumable_data.appliedConditions || []).forEach(c => {
          if (c?.key && conditions?.resolveConditionKey && !conditions.resolveConditionKey(c.key) && !conditions?.CONDITIONS_REGISTRY?.[c.key]) {
            warnings.push(`Sarf condition anahtarı tanınmadı: "${c.key}"`);
          }
        });
        if (consumable_data.spawnsSurface?.surfaceType && sApi?.SURFACE_TYPES && !sApi.SURFACE_TYPES.includes(consumable_data.spawnsSurface.surfaceType)) {
          warnings.push(`Tanınmayan yüzey türü: "${consumable_data.spawnsSurface.surfaceType}"`);
        }
      }
    }

    const preNormalized = {
      ...src,
      name: name || 'Eşya',
      item_type: itemType || 'weapon',
      rarity,
      weight,
      value_gp,
      description: String(src.description || '').slice(0, 1500),
      weapon_data,
      armor_data,
      stat_bonuses,
      item_effects: normalizedItemEffects,
      consumable_data,
      is_system_default: false,
      is_player_visible: isPlayerVisible
    };
    const normalized = errors.length === 0
      ? (typeof gameRules?.normalizeBg3ItemRecord === 'function' ? gameRules.normalizeBg3ItemRecord(preNormalized) : preNormalized)
      : preNormalized;
    // Preserve 0 baseAC cleanly if normalizeBg3ItemRecord wasn't updated or had older logic
    if (normalized?.armor_data && armor_data && armor_data.baseAC === 0) {
      normalized.armor_data.baseAC = 0;
    }

    const presetRefs = [
      ...(normalized.item_effects?.grantedAbilities || []).map(a => a.presetName).filter(Boolean),
      ...(normalized.consumable_data?.presetName ? [normalized.consumable_data.presetName] : [])
    ];

    return {
      index: idx,
      key: `item_${idx}`,
      rawName: name || `#${idx + 1}`,
      normalized,
      errors,
      warnings,
      meta: {
        itemType: itemType || 'unknown',
        rarity,
        hasItemEffects: Boolean(itemEffects?.hasAnyItemEffects?.(normalized.item_effects)),
        abilityPresetRefs: presetRefs
      }
    };
  }

  function validatePresetRecord(raw, idx, meta) {
    const errors = [];
    const warnings = [];
    const { conditions, actionEcon, reactions, gameRules } = getDeps();

    const src = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : null;
    if (!src) {
      return {
        index: idx,
        key: `preset_${idx}`,
        rawName: 'Geçersiz Preset',
        normalized: null,
        errors: ['Preset kaydı geçerli bir JSON nesnesi olmalıdır.'],
        warnings: [],
        meta: {}
      };
    }

    const name = String(src.name || '').trim();
    if (!name) errors.push('Zorunlu büyü/aksiyon adı (name) eksik.');

    // Action cost
    const rawCost = src.actionCost ?? src.action_cost;
    let actionCost = 'action';
    if (!hasValue(rawCost)) {
      warnings.push('Eksik actionCost alanı varsayılan "action" olarak atandı.');
    } else {
      const normalizedCost = typeof actionEcon?.normalizeActionCost === 'function'
        ? actionEcon.normalizeActionCost(rawCost)
        : (String(rawCost).trim().toLowerCase() === 'bonus' ? 'bonus_action' : String(rawCost).trim().toLowerCase());
      const rawLow = String(rawCost).trim().toLowerCase();
      if (meta.actionCosts.includes(normalizedCost) && (meta.actionCosts.includes(rawLow) || rawLow === 'bonus' || rawLow === 'bonus action')) {
        actionCost = normalizedCost;
      } else {
        warnings.push(`Tanınmayan actionCost ("${rawCost}") "action" olarak düzeltildi.`);
      }
    }

    // Reaction key
    let reactionKey = null;
    const rawRxKey = src.reactionKey ?? src.reaction_key;
    if (hasValue(rawRxKey)) {
      const rxLow = String(rawRxKey).trim().toLowerCase();
      if (meta.reactions.includes(rxLow)) {
        reactionKey = rxLow;
      } else {
        warnings.push(`Tanınmayan reactionKey ("${rawRxKey}") temizlendi.`);
      }
    } else if (typeof reactions?.inferPresetReactionKey === 'function') {
      reactionKey = reactions.inferPresetReactionKey({ ...src, actionCost }) || null;
    }

    // Spell level (0 is valid Cantrip!)
    const rawLvl = src.baseSpellLevel ?? src.spellLevel ?? src.spell_level;
    let baseSpellLevel = 0;
    if (hasValue(rawLvl)) {
      const lvlNum = finiteIntOrNull(rawLvl);
      if (lvlNum === null || lvlNum < 0 || lvlNum > 9) {
        errors.push(`Geçersiz büyü seviyesi ("${rawLvl}"). 0 ile 9 arasında olmalıdır.`);
      } else {
        baseSpellLevel = lvlNum;
      }
    }

    const rawAttackType = String(src.attackType ?? src.attack_type ?? '').trim().toLowerCase();
    const consumesSpellSlot = src.consumesSpellSlot !== undefined
      ? Boolean(src.consumesSpellSlot)
      : (baseSpellLevel >= 1);
    const isSpell = src.isSpell !== undefined
      ? Boolean(src.isSpell)
      : (rawAttackType === 'spell' || consumesSpellSlot || baseSpellLevel >= 1);
    const attackType = rawAttackType === 'physical' ? 'physical' : (rawAttackType === 'spell' || isSpell ? 'spell' : 'physical');

    // Damage type
    const rawDmgType = src.physicalDamageType ?? src.damageType ?? src.damage_type;
    let damageType = attackType === 'spell' ? 'fire' : 'slashing';
    if (hasValue(rawDmgType)) {
      const dt = normalizeDamageTypeStrict(rawDmgType, meta.damageTypes);
      if (dt.recognized) damageType = dt.key;
      else warnings.push(`Tanınmayan hasar türü ("${rawDmgType}") "${damageType}" olarak düzeltildi.`);
    }

    // Action nature
    const rawNature = String(src.actionNature || 'damage').trim().toLowerCase();
    let actionNature = 'damage';
    if (meta.actionNatures.includes(rawNature)) {
      actionNature = rawNature;
    } else {
      warnings.push(`Tanınmayan actionNature ("${src.actionNature}") "damage" olarak düzeltildi.`);
    }

    // Stat & Save Stat
    const rawStat = String(src.stat || (attackType === 'spell' ? 'INT' : 'STR')).trim().toUpperCase();
    const stat = meta.abilityKeys.includes(rawStat) ? rawStat : 'STR';
    if (hasValue(src.stat) && !meta.abilityKeys.includes(rawStat)) {
      warnings.push(`Tanınmayan stat ("${src.stat}") "STR" olarak düzeltildi.`);
    }
    let saveStat = '';
    const rawSaveStat = src.saveStat ?? src.save_stat ?? src.saveAbility ?? src.save_ability;
    if (hasValue(rawSaveStat)) {
      const ss = String(rawSaveStat).trim().toUpperCase();
      if (meta.abilityKeys.includes(ss)) saveStat = ss;
      else warnings.push(`Tanınmayan saveStat ("${ss}") temizlendi.`);
    }

    // Target type & AoE
    let targetType = 'single';
    const rawTargetType = String(src.targetType || '').trim().toLowerCase();
    if (hasValue(src.targetType)) {
      if (meta.targetTypes.includes(rawTargetType)) targetType = rawTargetType;
      else warnings.push(`Tanınmayan targetType ("${src.targetType}") "single" olarak düzeltildi.`);
    } else if (src.isAoe || hasValue(src.aoeShape)) {
      targetType = 'aoe';
    }
    let aoeShape = 'circle';
    if (hasValue(src.aoeShape)) {
      const shLow = String(src.aoeShape).trim().toLowerCase();
      if (meta.aoeShapes.includes(shLow)) aoeShape = shLow;
      else warnings.push(`Tanınmayan aoeShape ("${src.aoeShape}") "circle" olarak düzeltildi.`);
    }

    // Dice pools (both explicit dicePools and AI shortcut fields: damageDice / extraDamageDice / healDice)
    const rawPools = src.dicePools ?? src.dice_pools;
    let dicePools = { phys: { dice: {}, bonus: 0 }, elem1: {}, elem2: {} };
    if (rawPools && typeof rawPools === 'object') {
      dicePools = {
        phys: validateDicePoolObj(rawPools.phys, 'dicePools.phys', errors, warnings, meta.damageTypes, damageType),
        elem1: validateDicePoolObj(rawPools.elem1, 'dicePools.elem1', errors, warnings, meta.damageTypes, null),
        elem2: validateDicePoolObj(rawPools.elem2, 'dicePools.elem2', errors, warnings, meta.damageTypes, null)
      };
    }

    const dmgExpr = src.damageDice ?? src.damageFormula ?? src.dice;
    if (hasValue(dmgExpr)) {
      const dp = parseDiceExprStrict(dmgExpr);
      if (!dp.ok) {
        errors.push(dp.error);
      } else {
        const isPhysType = PHYSICAL_DAMAGE_TYPES.has(damageType) && attackType === 'physical';
        if (isPhysType) {
          dicePools.phys = { dice: dp.dice, bonus: dp.bonus, damageType };
        } else {
          dicePools.elem1 = { dice: dp.dice, bonus: dp.bonus, damageType };
          if (!dicePools.phys || !dicePools.phys.dice) dicePools.phys = { dice: {}, bonus: 0 };
        }
      }
    }

    const exExpr = src.extraDamageDice ?? src.bonusDamageDice;
    if (hasValue(exExpr)) {
      const ep = parseDiceExprStrict(exExpr);
      if (!ep.ok) {
        errors.push(ep.error);
      } else {
        let exType = 'fire';
        if (hasValue(src.extraDamageType)) {
          const dt = normalizeDamageTypeStrict(src.extraDamageType, meta.damageTypes);
          if (dt.recognized) exType = dt.key;
          else warnings.push(`Ek hasar türü ("${src.extraDamageType}") tanınmadığı için "fire" seçildi.`);
        }
        const slotKey = (dicePools.elem1 && Object.keys(dicePools.elem1.dice || {}).length > 0) ? 'elem2' : 'elem1';
        dicePools[slotKey] = { dice: ep.dice, bonus: ep.bonus, damageType: exType };
      }
    }

    // Heal pool
    let healPool = (src.healPool && typeof src.healPool === 'object') ? src.healPool : null;
    if (hasValue(src.healDice ?? src.healFormula)) {
      const hp = parseDiceExprStrict(src.healDice ?? src.healFormula);
      if (!hp.ok) {
        errors.push(hp.error);
      } else {
        healPool = { dice: hp.dice, bonus: hp.bonus };
      }
    }

    // Upcast scaling
    const rawUp = (src.upcastScaling && typeof src.upcastScaling === 'object') ? src.upcastScaling : {};
    let extraDicePerLevel = String(rawUp.extraDamageDicePerLevel || '').trim();
    if (extraDicePerLevel) {
      const upCheck = parseDiceExprStrict(extraDicePerLevel);
      if (!upCheck.ok) {
        errors.push(`Upcast ekstra zar ifadesi bozuk: "${extraDicePerLevel}"`);
        extraDicePerLevel = '';
      }
    }

    // Conditions validation against CONDITIONS_REGISTRY
    const rawCondInputs = Array.isArray(src.appliedConditions)
      ? src.appliedConditions
      : (Array.isArray(src.conditions) ? src.conditions : []);
    const appliedConditions = [];
    const statusEffectsToApply = Array.isArray(src.statusEffectsToApply) ? [...src.statusEffectsToApply] : [];
    const droppedConds = [];

    rawCondInputs.forEach(item => {
      const obj = typeof item === 'string' ? { key: item } : (item && typeof item === 'object' ? item : null);
      if (!obj) return;
      const rawKey = obj.key || obj.conditionKey || obj.name || obj.id;
      const resolvedKey = typeof conditions?.resolveConditionKey === 'function'
        ? conditions.resolveConditionKey(rawKey)
        : (meta.conditions.includes(String(rawKey || '').trim().toLowerCase()) ? String(rawKey).trim().toLowerCase() : null);

      if (!resolvedKey || (meta.conditions.length > 0 && !meta.conditions.includes(resolvedKey))) {
        droppedConds.push(String(rawKey || '?'));
        return;
      }
      const regDef = conditions?.CONDITIONS_REGISTRY?.[resolvedKey] || null;
      const condDuration = clamp(finiteIntOrNull(obj.duration) ?? regDef?.defaultDuration ?? 2, 1, 99);
      const rawCondSave = obj.saveStat ?? obj.save_stat ?? obj.saveAbility ?? obj.save_ability;
      const condSave = hasValue(rawCondSave) && meta.abilityKeys.includes(String(rawCondSave).trim().toUpperCase())
        ? String(rawCondSave).trim().toUpperCase()
        : (saveStat || regDef?.defaultSaveStat || null);
      appliedConditions.push({
        key: resolvedKey,
        duration: condDuration,
        ...(condSave ? { saveStat: condSave, saveAbility: condSave } : {})
      });
      if (regDef && typeof conditions?.createConditionInstance === 'function' && !statusEffectsToApply.some(e => e?.key === resolvedKey)) {
        statusEffectsToApply.push(conditions.createConditionInstance(resolvedKey, {
          name: regDef.label,
          duration: condDuration,
          saveStat: condSave,
          saveAbility: condSave,
          spellName: name
        }));
      }
    });
    if (droppedConds.length > 0) {
      warnings.push(`Tanınmayan durum etkileri (conditions) ayıklandı: ${droppedConds.join(', ')}`);
    }

    const extraDamageVal = finiteIntOrNull(src.extraDamage) ?? 0;
    const attackCountVal = clamp(finiteIntOrNull(src.attackCount) ?? 1, 1, 20);
    const maxTargetsVal = clamp(finiteIntOrNull(src.maxTargets) ?? (targetType === 'multi' ? Math.max(2, attackCountVal) : 1), 1, 20);
    const aoeRadiusVal = clamp(finiteNumOrNull(src.aoeRadius) ?? 2, 0.5, 500);
    const rangeCellsVal = clamp(finiteIntOrNull(src.rangeCells) ?? 12, 1, 200);
    const pushCellsVal = clamp(finiteIntOrNull(src.pushCells) ?? 0, 0, 50);
    const pullCellsVal = clamp(finiteIntOrNull(src.pullCells) ?? 0, 0, 50);
    const lifestealVal = clamp(finiteIntOrNull(src.lifestealPercent) ?? 0, 0, 100);

    // Surface spawning config (spawnsSurface / spawnTerrainConfig) with saveAbility/saveStat alias normalization
    let spawnTerrainConfig = null;
    const rawSurfSrc = src.spawnTerrainConfig ?? src.spawnsSurface ?? src.spawn_terrain_config ?? null;
    if (rawSurfSrc && typeof rawSurfSrc === 'object' && !Array.isArray(rawSurfSrc)) {
      const sApi = initialSurfaces || (typeof window !== 'undefined' ? window.WebDndSurfaces : null);
      const rawSType = String(rawSurfSrc.surfaceType || rawSurfSrc.type || rawSurfSrc.theme || '').trim().toLowerCase();
      if (rawSType && rawSType !== 'none') {
        const resolvedSType = sApi?.resolveSurfaceType ? sApi.resolveSurfaceType(rawSType) : rawSType;
        if (sApi?.SURFACE_TYPES && !sApi.SURFACE_TYPES.includes(resolvedSType)) {
          warnings.push(`Preset yüzey türü tanınmadı: "${rawSType}"`);
        }
        const surfDur = finiteIntOrNull(rawSurfSrc.durationRounds ?? rawSurfSrc.duration);
        const surfSaveRaw = rawSurfSrc.saveAbility ?? rawSurfSrc.save_ability ?? rawSurfSrc.saveStat ?? rawSurfSrc.save_stat;
        const surfSave = hasValue(surfSaveRaw) && meta.abilityKeys.includes(String(surfSaveRaw).trim().toUpperCase())
          ? String(surfSaveRaw).trim().toUpperCase()
          : (saveStat || null);
        const surfDc = finiteIntOrNull(rawSurfSrc.saveDc ?? rawSurfSrc.save_dc);
        spawnTerrainConfig = {
          ...rawSurfSrc,
          surfaceType: resolvedSType,
          duration: surfDur !== null ? Math.max(0, surfDur) : 3,
          durationRounds: surfDur !== null ? Math.max(0, surfDur) : 3,
          ...(surfSave ? { saveAbility: surfSave } : {}),
          ...(surfDc !== null && surfDc > 0 ? { saveDc: surfDc } : {})
        };
        delete spawnTerrainConfig.saveStat;
        delete spawnTerrainConfig.save_stat;
        delete spawnTerrainConfig.save_ability;
      }
    }

    const { itemEffects } = getDeps();
    const rawSkillEff = src.skillEffects ?? src.skill_effects ?? src.dicePools?._meta?.skillEffects ?? null;
    const skillEffects = (rawSkillEff && typeof rawSkillEff === 'object' && typeof itemEffects?.normalizeSkillEffects === 'function')
      ? itemEffects.normalizeSkillEffects(rawSkillEff)
      : {};
    if (rawSkillEff && typeof rawSkillEff === 'object') {
      if (rawSkillEff.teleportToTarget?.mode && !meta.teleportModes.includes(String(rawSkillEff.teleportToTarget.mode).toLowerCase())) {
        warnings.push(`skillEffects.teleportToTarget.mode ("${rawSkillEff.teleportToTarget.mode}") geçersiz; after_hit kullanıldı.`);
      }
    }

    // AI Importer ile gelen yeni özel büyüler varsayılan olarak oyunculara GİZLİ (is_player_visible: false)
    const isPlayerVisible = typeof src.is_player_visible === 'boolean'
      ? src.is_player_visible
      : (typeof src.isPlayerVisible === 'boolean' ? src.isPlayerVisible : false);

    const presetBase = {
      ...(src.id ? { id: String(src.id) } : {}),
      name: name || 'Büyü / Aksiyon',
      is_player_visible: isPlayerVisible,
      englishName: String(src.englishName || '').trim(),
      turkishName: String(src.turkishName || '').trim(),
      school: String(src.school || '').trim(),
      iconUrl: String(src.iconUrl || '').trim(),
      stat,
      saveStat,
      attackType,
      physicalDamageType: damageType,
      actionNature,
      subNature: String(src.subNature || actionNature),
      actionCost,
      reactionKey,
      requiresConcentration: Boolean(src.requiresConcentration),
      appliedConditions,
      statusEffectsToApply,
      healPool,
      healTarget: ['self', 'target', 'both'].includes(src.healTarget) ? src.healTarget : 'self',
      lifestealPercent: lifestealVal,
      isSpell,
      consumesSpellSlot,
      spellLevel: baseSpellLevel,
      baseSpellLevel,
      upcastScaling: {
        extraDamageDicePerLevel: extraDicePerLevel,
        extraTargetsPerLevel: clamp(finiteIntOrNull(rawUp.extraTargetsPerLevel) ?? 0, 0, 20),
        customNote: String(rawUp.customNote || '').trim()
      },
      slotScaling: (src.slotScaling && typeof src.slotScaling === 'object') ? src.slotScaling : {},
      dicePools,
      halfDamageOnMiss: Boolean(src.halfDamageOnMiss),
      autoHit: Boolean(src.autoHit),
      extraDamage: clamp(extraDamageVal, 0, 1000),
      attackCount: attackCountVal,
      targetType,
      maxTargets: maxTargetsVal,
      allowDuplicateTargets: src.allowDuplicateTargets !== false,
      isAoe: targetType === 'aoe',
      aoeShape,
      aoeRadius: aoeRadiusVal,
      rangeCells: rangeCellsVal,
      deliveryType: src.deliveryType || (targetType === 'aoe' ? 'ranged_aoe' : 'normal'),
      dashWidth: finiteNumOrNull(src.dashWidth) ?? 50,
      pushCells: pushCellsVal,
      pullCells: pullCellsVal,
      ...(spawnTerrainConfig ? { spawnTerrainConfig } : {}),
      ...(Object.keys(skillEffects).length > 0 ? { skillEffects } : {}),
      description: String(src.description || '').slice(0, 600)
    };

    const targeting = typeof gameRules?.normalizePresetTargeting === 'function'
      ? gameRules.normalizePresetTargeting(presetBase)
      : {};
    const upcast = typeof gameRules?.normalizePresetUpcast === 'function'
      ? gameRules.normalizePresetUpcast(presetBase)
      : {};
    const normalized = { ...presetBase, ...targeting, ...upcast, baseSpellLevel, spellLevel: baseSpellLevel, consumesSpellSlot };

    return {
      index: idx,
      key: `preset_${idx}`,
      rawName: name || `#${idx + 1}`,
      normalized,
      errors,
      warnings,
      meta: {
        actionCost,
        reactionKey,
        baseSpellLevel,
        targetType,
        isSpell
      }
    };
  }

  function validateNpcRecord(raw, idx, meta) {
    const errors = [];
    const warnings = [];
    const { gameRules, conditions, reactions } = getDeps();

    const src = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : null;
    if (!src) {
      return {
        index: idx,
        key: `npc_${idx}`,
        rawName: 'Geçersiz NPC',
        normalized: null,
        errors: ['NPC kaydı geçerli bir JSON nesnesi olmalıdır.'],
        warnings: [],
        meta: {}
      };
    }

    const name = String(src.name || '').trim();
    if (!name) errors.push('Zorunlu NPC adı (name) eksik.');

    // HP validation (max_hp >= 1)
    const rawMaxHp = src.max_hp ?? src.maxHp ?? src.hp;
    let maxHp = 20;
    if (!hasValue(rawMaxHp)) {
      warnings.push('Eksik max_hp değeri varsayılan 20 olarak atandı.');
    } else {
      const hpNum = finiteIntOrNull(rawMaxHp);
      if (hpNum === null || hpNum <= 0 || hpNum > 99999) {
        errors.push(`Geçersiz NPC can değeri ("${rawMaxHp}"). 1 ile 99999 arasında tamsayı olmalıdır.`);
      } else {
        maxHp = hpNum;
      }
    }

    // Level & AC
    let level = 1;
    if (hasValue(src.level)) {
      const lvlNum = finiteIntOrNull(src.level);
      if (lvlNum === null || lvlNum < 1 || lvlNum > 30) {
        errors.push(`Geçersiz NPC seviyesi ("${src.level}"). 1–30 arasında olmalıdır.`);
      } else {
        level = lvlNum;
      }
    }
    let ac = 12;
    if (hasValue(src.ac)) {
      const acNum = finiteIntOrNull(src.ac);
      if (acNum === null || acNum < 0 || acNum > 50) {
        errors.push(`Geçersiz NPC AC değeri ("${src.ac}"). 0–50 arasında olmalıdır.`);
      } else {
        ac = acNum;
      }
    }

    // 6 stats
    const rawStats = (src.stats && typeof src.stats === 'object') ? src.stats : {};
    const stats = {};
    const missingStats = [];
    ['str', 'dex', 'con', 'int', 'wis', 'cha'].forEach(k => {
      const rawVal = src[k] ?? src[k.toUpperCase()] ?? rawStats[k] ?? rawStats[k.toUpperCase()] ?? (k === 'cha' ? (src.chr ?? rawStats.chr) : undefined);
      if (!hasValue(rawVal)) {
        stats[k] = 10;
        missingStats.push(k.toUpperCase());
      } else {
        const parsed = finiteIntOrNull(rawVal);
        if (parsed === null || parsed < 1 || parsed > 30) {
          errors.push(`Geçersiz ${k.toUpperCase()} stat değeri ("${rawVal}"). 1–30 arasında olmalıdır.`);
          stats[k] = 10;
        } else {
          stats[k] = parsed;
        }
      }
    });
    if (missingStats.length > 0) {
      warnings.push(`Eksik statlar varsayılan 10 olarak atandı: ${missingStats.join(', ')}`);
    }

    // Vision range & Action economy (0 preserved!)
    const rawVision = src.vision_range ?? src.visionRange;
    let vision_range = 6;
    if (!hasValue(rawVision)) {
      warnings.push('Eksik vision_range varsayılan 6 hücre olarak atandı.');
    } else {
      const vn = finiteIntOrNull(rawVision);
      if (vn === null || vn < 0 || vn > 100) {
        warnings.push(`Geçersiz vision_range ("${rawVision}") varsayılan 6 olarak düzeltildi.`);
      } else {
        vision_range = vn;
      }
    }

    const rawMaxAct = src.max_actions ?? src.maxActions;
    let max_actions = 1;
    if (!hasValue(rawMaxAct)) {
      warnings.push('Eksik max_actions varsayılan 1 olarak atandı.');
    } else {
      const ma = finiteIntOrNull(rawMaxAct);
      max_actions = ma !== null ? clamp(ma, 0, 10) : 1;
    }
    const max_bonus_actions = clamp(finiteIntOrNull(src.max_bonus_actions ?? src.maxBonusActions) ?? 1, 0, 10);
    const max_reactions = clamp(finiteIntOrNull(src.max_reactions ?? src.maxReactions) ?? 1, 0, 10);
    const extra_attacks = clamp(finiteIntOrNull(src.extra_attacks ?? src.extraAttacks) ?? 1, 1, 10);

    // Defenses
    const sanitizeDamageList = (arr, fieldLabel) => {
      if (!Array.isArray(arr)) return [];
      const ok = [];
      const bad = [];
      arr.forEach(item => {
        const dt = normalizeDamageTypeStrict(item, meta.damageTypes);
        if (dt.recognized) ok.push(dt.key);
        else if (String(item || '').trim()) bad.push(String(item).trim());
      });
      if (bad.length > 0) {
        warnings.push(`NPC ${fieldLabel} içinde tanınmayan hasar türleri ayıklandı: ${bad.join(', ')}`);
      }
      return Array.from(new Set(ok));
    };

    const resistances = sanitizeDamageList(src.resistances, 'resistances');
    const vulnerabilities = sanitizeDamageList(src.vulnerabilities, 'vulnerabilities');
    const immunities = sanitizeDamageList(src.immunities, 'immunities');

    // Reaction preferences (NPC default = 'auto')
    const rawRxPrefs = src.reaction_preferences ?? src.reactionPreferences;
    let reaction_preferences = typeof reactions?.normalizeReactionPreferences === 'function'
      ? reactions.normalizeReactionPreferences(rawRxPrefs, true)
      : { opportunity_attack: 'auto', shield: 'auto', counterspell: 'auto', hellish_rebuke: 'auto' };
    if (rawRxPrefs && typeof rawRxPrefs === 'object') {
      const invalidRx = [];
      Object.entries(rawRxPrefs).forEach(([k, v]) => {
        const val = String(v ?? '').trim().toLowerCase();
        if (!['auto', 'ask', 'off'].includes(val)) invalidRx.push(`${k}=${v}`);
      });
      if (invalidRx.length > 0) {
        warnings.push(`Geçersiz reaction_preferences değerleri "auto" olarak düzeltildi: ${invalidRx.join(', ')}`);
      }
    }

    // Active conditions check
    const rawActiveConds = src.active_conditions ?? src.activeEffects;
    const cleanActiveConds = [];
    if (Array.isArray(rawActiveConds)) {
      const badConds = [];
      rawActiveConds.forEach(c => {
        const keyGuess = typeof c === 'string' ? c : (c?.key || c?.conditionKey || c?.name);
        const resKey = typeof conditions?.resolveConditionKey === 'function'
          ? conditions.resolveConditionKey(keyGuess)
          : (meta.conditions.includes(String(keyGuess || '').toLowerCase()) ? String(keyGuess).toLowerCase() : null);
        if (resKey && (meta.conditions.length === 0 || meta.conditions.includes(resKey))) {
          cleanActiveConds.push(typeof c === 'object' ? { ...c, key: resKey } : { key: resKey });
        } else if (String(keyGuess || '').trim()) {
          badConds.push(String(keyGuess).trim());
        }
      });
      if (badConds.length > 0) {
        warnings.push(`NPC başlangıç durumlarında tanınmayan condition ayıklandı: ${badConds.join(', ')}`);
      }
    }

    // Collect equipByName, inventoryByName, presetNames
    const equipByName = {};
    const rawEquipByName = (src.equipByName && typeof src.equipByName === 'object') ? src.equipByName : {};
    Object.entries(rawEquipByName).forEach(([slot, itemName]) => {
      if (!meta.equipmentSlots.includes(slot)) {
        warnings.push(`Tanınmayan ekipman slotu yoksayıldı: "${slot}"`);
        return;
      }
      const cleanName = String(itemName ?? '').trim();
      if (cleanName) equipByName[slot] = cleanName;
    });

    const inventoryByName = [];
    const rawInvByName = Array.isArray(src.inventoryByName) ? src.inventoryByName : [];
    rawInvByName.forEach(entry => {
      if (typeof entry === 'string' && entry.trim()) {
        inventoryByName.push({ name: entry.trim(), quantity: 1 });
      } else if (entry && typeof entry === 'object' && String(entry.name || '').trim()) {
        inventoryByName.push({
          name: String(entry.name).trim(),
          quantity: Math.max(1, finiteIntOrNull(entry.quantity) ?? 1)
        });
      }
    });

    const rawPresetNames = src.presetNames ?? src.preset_names ?? src.spellNames ?? [];
    const presetNames = Array.isArray(rawPresetNames)
      ? Array.from(new Set(rawPresetNames.map(s => String(s ?? '').trim()).filter(Boolean)))
      : [];

    const acOverrideVal = normalizeAcOverrideValue(src.ac_override ?? src.acOverride);
    const acBonusNum = finiteIntOrNull(src.ac_bonus ?? src.acBonus);
    const initBonusNum = finiteIntOrNull(src.initiative_bonus ?? src.initiativeBonus);
    const tempHpNum = finiteIntOrNull(src.temp_hp ?? src.tempHp);
    const maxSrNum = finiteIntOrNull(src.max_short_rests ?? src.maxShortRests);
    const remSrNum = finiteIntOrNull(src.short_rests_remaining ?? src.shortRestsRemaining);

    const can_fly = Boolean(src.can_fly ?? src.canFly);
    const rawFlySpeed = finiteIntOrNull(src.fly_speed ?? src.flySpeed);
    let fly_speed = 0;
    if (rawFlySpeed !== null) {
      fly_speed = clamp(rawFlySpeed, 0, 300);
    } else if (can_fly) {
      fly_speed = 30;
    }
    const can_hover = Boolean(src.can_hover ?? src.canHover);

    const preNormalized = {
      ...src,
      name: name || 'NPC',
      level,
      challenge_rating: String(src.challenge_rating ?? src.challengeRating ?? level).trim(),
      ...stats,
      stats,
      max_hp: maxHp,
      current_hp: maxHp,
      temp_hp: tempHpNum !== null ? clamp(tempHpNum, 0, 99999) : 0,
      ac,
      ac_override: acOverrideVal,
      ac_bonus: acBonusNum !== null ? clamp(acBonusNum, -20, 50) : 0,
      speed: clamp(finiteIntOrNull(src.speed) ?? 30, 0, 300),
      can_fly,
      fly_speed,
      can_hover,
      initiative_bonus: initBonusNum !== null ? clamp(initBonusNum, -20, 50) : 0,
      vision_range,
      token_size: clamp(finiteIntOrNull(src.token_size ?? src.tokenSize) ?? 1, 1, 10),
      resistances,
      vulnerabilities,
      immunities,
      max_actions,
      max_bonus_actions,
      max_reactions,
      extra_attacks,
      max_short_rests: maxSrNum !== null ? clamp(maxSrNum, 0, 10) : 2,
      short_rests_remaining: remSrNum !== null ? clamp(remSrNum, 0, 10) : (maxSrNum !== null ? clamp(maxSrNum, 0, 10) : 2),
      active_conditions: cleanActiveConds,
      reaction_preferences,
      uses_death_saves: src.uses_death_saves !== undefined ? Boolean(src.uses_death_saves) : Boolean(src.usesDeathSaves),
      dm_notes: String(src.dm_notes ?? src.dmNotes ?? '').slice(0, 1500),
      is_template: true
    };

    const normalized = errors.length === 0 && typeof gameRules?.normalizeBg3NpcRecord === 'function'
      ? gameRules.normalizeBg3NpcRecord(preNormalized)
      : preNormalized;

    return {
      index: idx,
      key: `npc_${idx}`,
      rawName: name || `#${idx + 1}`,
      normalized,
      errors,
      warnings,
      meta: {
        equipByName,
        inventoryByName,
        presetNames
      }
    };
  }

  /**
   * Ayrıştırılan paketi tüm BG3 kayıt defterlerine göre doğrular ve normalize eder.
   */
  function validateAndNormalizeBundle(rawInput) {
    const parsed = extractAndParseBundle(rawInput);
    const meta = getDynamicSchemaMetadata();

    if (!parsed.ok) {
      return {
        ok: false,
        parseError: parsed.error,
        line: parsed.line || 1,
        column: parsed.column || 1,
        items: [],
        presets: [],
        npcs: [],
        errors: [parsed.error],
        warnings: parsed.warnings || [],
        summary: { totalCount: 0, itemCount: 0, presetCount: 0, npcCount: 0, errorCount: 1, warningCount: (parsed.warnings || []).length }
      };
    }

    const items = (parsed.bundle.items || []).map((it, idx) => validateItemRecord(it, idx, meta));
    const presets = (parsed.bundle.presets || []).map((pr, idx) => validatePresetRecord(pr, idx, meta));
    const npcs = (parsed.bundle.npcs || []).map((npc, idx) => validateNpcRecord(npc, idx, meta));

    const allEntries = [...items, ...presets, ...npcs];
    const errors = [];
    const warnings = [...(parsed.warnings || [])];

    allEntries.forEach(entry => {
      entry.errors.forEach(e => errors.push(`[${entry.rawName}] ${e}`));
      entry.warnings.forEach(w => warnings.push(`[${entry.rawName}] ${w}`));
    });

    if (allEntries.length === 0) {
      errors.push('Paket içinde içe aktarılacak eşya, büyü/preset veya NPC bulunamadı.');
    }

    return {
      ok: errors.length === 0 && allEntries.length > 0,
      parseError: null,
      items,
      presets,
      npcs,
      errors,
      warnings,
      summary: {
        totalCount: allEntries.length,
        itemCount: items.length,
        presetCount: presets.length,
        npcCount: npcs.length,
        errorCount: errors.length,
        warningCount: warnings.length
      }
    };
  }

  /**
   * Mevcut BG3 kayıt defterlerinden dinamik okunan LLM şema promptu üretir.
   */
  function buildAiSchemaPrompt(templateType = 'full_bundle') {
    const meta = getDynamicSchemaMetadata();
    const mode = ['full_bundle', 'items_only', 'presets_only', 'npcs_only'].includes(templateType)
      ? templateType
      : 'full_bundle';

    const sections = [
      'Aşağıdaki BG3 / D&D 5e VTT JSON şemasına %100 uyarak SADECE geçerli bir JSON çıktısı üret (açıklama yazma, varsa ```json bloğu içinde ver).',
      '',
      '=== GEÇERLİ SİSTEM ANAHTARLARI (CANLI ŞEMA) ===',
      `- damageTypes: ${meta.damageTypes.join(', ')}`,
      `- conditions: ${meta.conditions.length > 0 ? meta.conditions.join(', ') : 'blinded, charmed, frightened, poisoned, prone, restrained, stunned, paralyzed, incapacitated, bleeding, dazed, gaping_wounds, hamstrung, hasted, blessed, bane, shielded'}`,
      `- actionCosts: ${meta.actionCosts.join(', ')}`,
      `- reactionKeys: ${meta.reactions.join(', ')}`,
      `- itemTypes: ${meta.itemTypes.join(', ')} | rarities: ${meta.rarities.join(', ')}`,
      `- weaponProperties: ${meta.weaponProperties.join(', ')}`,
      `- weaponSubtypes: ${meta.weaponSubtypes.join(', ')}`,
      `- weaponActions: ${meta.weaponActions.join(', ')}`,
      `- equipmentSlots: ${meta.equipmentSlots.join(', ')}`,
      `- targetTypes: ${meta.targetTypes.join(', ')} | aoeShapes: ${meta.aoeShapes.join(', ')}`,
      `- actionNatures: ${meta.actionNatures.join(', ')}`,
      `- itemTriggers: ${meta.itemTriggers.join(', ')}`,
      `- itemConditionTypes: ${meta.itemConditionTypes.join(', ')} | itemAttackKinds: ${meta.itemAttackKinds.join(', ')}`,
      `- itemAbilityRestTypes: ${meta.itemAbilityRestTypes.join(', ')}`,
      '- surfaceTypes (spawnsSurface): fire, acid, ice, grease, web, spike_growth, water',
      ''
    ];

    if (mode === 'full_bundle' || mode === 'items_only') {
      sections.push(
        '--- EŞYA ŞEMASI ("items") ---',
        'Not: Tüm özel/boss eşyaları varsayılan olarak oyunculara GİZLİ (is_player_visible: false) kaydedilir; yalnızca temel başlangıç eşyalarında is_player_visible: true belirtilebilir.',
        'Silah: { "name", "item_type": "weapon", "rarity", "is_player_visible": false, "weight", "value_gp", "description", "weapon_data": { "category": "melee|ranged", "weaponSubtype", "damageDice": "1d8", "versatileDice": "1d10|null", "damageType", "enchantBonus": 1, "properties": [], "weaponActions": [], "extraDamage": [{ "dice": "1d6", "type": "fire" }] }, "stat_bonuses": { "acBonus": 0, "savingThrowBonus": 0, "resistances": [] }, "item_effects": { ... } }',
        'Zırh/Kalkan: { "name", "item_type": "armor|shield", "rarity", "is_player_visible": false, "armor_data": { "armorType": "light|medium|heavy|shield", "baseAC": 16, "maxDexBonus": 2, "enchantBonus": 0, "stealthDisadvantage": false, "minStrength": null }, "stat_bonuses": {}, "item_effects": { ... } }',
        'Takı: { "name", "item_type": "accessory", "slot_hint": "ring|amulet|cloak", "rarity", "is_player_visible": false, "stat_bonuses": { "acBonus": 1, "savingThrowBonus": 1, "speedBonus": 5, "visionRangeBonus": 3, "abilityBonuses": { "con": 2 }, "resistances": ["fire"] }, "item_effects": { ... } }',
        'Sarf Eşyası ("item_type": "consumable") — yalnızca ilgili alt türe ait alanları yaz:',
        '  - İksir (potion): { "consumableType": "potion", "actionCost": "bonus_action", "targetType": "self|single", "canTargetSelf": true, "rangeCells": 1.5, "healDice": "2d4+2", "appliedConditions": [{ "key": "hasted", "duration": 3 }], "cleanseConditions": ["poisoned"] }',
        '  - Parşömen (scroll) KURALI: YA mevcut/paketteki bir büyü için yalnızca "presetName" kullan YA DA özgün yetenek için yalnızca "inlinePreset" yaz (ikisini aynı objeye koyma!):',
        '    • Mevcut büyü: { "consumableType": "scroll", "actionCost": "action", "presetName": "Fireball", "saveDc": 15 }',
        '    • Özgün büyü:  { "consumableType": "scroll", "actionCost": "action", "inlinePreset": { "name": "Kül Dalgası", "attackType": "spell", "actionNature": "damage", "damageDice": "4d6", "damageType": "fire", "saveStat": "DEX", "halfDamageOnMiss": true, "targetType": "aoe", "aoeShape": "circle", "aoeRadius": 2, "rangeCells": 12 } }',
        '  - Fırlatılabilir / Bomba (throwable): { "consumableType": "throwable", "actionCost": "action", "targetType": "aoe", "rangeCells": 6, "aoeShape": "circle", "aoeRadius": 1.5, "damageDice": "1d4", "damageType": "fire", "saveStat": "DEX", "saveDc": 12, "appliedConditions": [{ "key": "burning", "duration": 2 }], "spawnsSurface": { "surfaceType": "fire|acid|ice|grease|web|spike_growth|water", "durationRounds": 3 } }',
        'Kompleks item_effects (opsiyonel — yalnızca ilgili alanları yaz, alakasız/boş alanları ekleme): {',
        '  "conditionImmunities": ["poisoned", "frightened", "paralyzed"],',
        '  "passiveConditions": ["hasted", "blessed"],',
        '  "conditionalModifiers": [ /* when ve modifiers içine yalnızca ilgili koşul/bonus alanlarını yaz, alakasız alanları ekleme */ { "label": "Odak Bonusu", "when": { "type": "is_concentrating" }, "modifiers": { "acBonus": 1, "saveBonus": 1 } } ],',
        '    (Geçerli when alanları: type="always|is_concentrating|hp_below_pct|hp_full|target_has_condition", threshold [hp_below_pct için], conditionKey [target_has_condition için], attack_kind="melee|ranged|weapon|spell")',
        '    (Geçerli modifiers alanları: acBonus, attackRollBonus, saveBonus, spellSaveDcBonus, extraDamageDice, extraDamageType, flatDamageBonus, flatDamageType, grantAdvantage, critThresholdReduction, jumpDistanceBonusFt, jumpMultiplier)',
        '  "triggeredEffects": [{ "trigger": "on_hit|on_crit|on_damaged|on_kill|on_miss|on_evade|turn_start|turn_end|on_heal|on_spell_cast", "label": "Kül Misillemesi", "maxPerTurn": 1, "maxPerRest": { "count": 1, "rest": "short_rest|long_rest" }, "filter": { "attackCategory": "melee|ranged|spell|weapon", "damageType": "cold", "targetHpBelowPercent": 50 }, "effects": { "bonusDamage": { "dice": "1d4", "flat": 0, "type": "acid" }, "thornsDamage": { "dice": "1d6", "type": "fire", "meleeOnly": true }, "healSelfDice": "1d4", "lifestealPercent": 50, "tempHpSelfFlat": 5, "pushCells": 2, "pullCells": 0, "saveAbility": "STR", "saveDc": 13, "splashDamage": { "radiusCells": 1.5, "damageDice": "1d6", "damageType": "cold", "targetFilter": "enemies" }, "spawnSurfaceAtTarget": { "surfaceType": "ice", "radiusCells": 1.5, "durationRounds": 2 }, "applyCondition": { "key": "burning", "duration": 2, "saveAbility": "DEX", "saveDc": 13, "customCondition": { "name": "Buz Mührü", "duration": 2, "acDelta": -2, "speedMultiplier": 0.5, "dotDice": "1d4", "dotType": "cold" } }, "applyConditionToSelf": { "key": "blessed", "duration": 1 }, "cleanseSelfConditions": ["poisoned"], "restoreMovementFt": 10, "restoreBonusAction": false, "restoreAction": false } }],',
        '  "auras": [{ "id": "frost_aura", "name": "Ayaz Halesi", "radiusCells": 1.5, "targetFilter": "enemies|allies|all", "requiresLineOfSight": true, "triggerOn": ["enter", "turn_start", "wearer_move"], "visualColor": "#38bdf8", "passiveModifiers": { "acBonus": 0, "attackRollBonus": 0, "saveBonus": 0, "conditionImmunities": [], "difficultTerrainForEnemies": true }, "onTrigger": { "saveAbility": "CON", "saveDc": 14, "halfDamageOnMiss": true, "bonusDamage": { "dice": "1d6", "type": "cold" }, "applyCondition": { "key": "slowed", "duration": 1 } } }],',
        '  "grantedAbilities": [ /* KURAL: YA mevcut/paketteki büyü için yalnızca presetName kullan YA DA özgün yetenek için yalnızca inlinePreset yaz (ikisini aynı objeye koyma!) */',
        '    { "name": "Misty Step", "presetName": "Misty Step", "actionCost": "bonus_action", "maxCharges": 1, "restType": "short_rest", "icon": "✨" },',
        '    { "name": "Alev Patlaması", "actionCost": "action", "maxCharges": 1, "restType": "long_rest", "icon": "🔥", "inlinePreset": { "attackType": "spell", "actionNature": "damage", "damageDice": "3d6", "damageType": "fire", "saveStat": "DEX", "targetType": "single", "rangeCells": 12 } }',
        '  ]',
        '}',
        ''
      );
    }

    if (mode === 'full_bundle' || mode === 'presets_only') {
      sections.push(
        '--- BÜYÜ / AKSİYON PRESET ŞEMASI ("presets") ---',
        'Notlar:',
        '- Yeni özel/boss büyüleri varsayılan olarak oyunculara GİZLİ ("is_player_visible": false) kaydedilir; oyuncuların da kütüphanede görmesi isteniyorsa açıkça "is_player_visible": true yaz.',
        '- "halfDamageOnMiss": Kurtarma zarını geçen hedef yarı hasar alıyorsa true, yoksa false.',
        '- Zemin yüzeyi bırakan büyülerde opsiyonel "spawnsSurface": { "surfaceType": "fire|acid|ice|grease|web|spike_growth|water", "durationRounds": 3, "saveAbility": "DEX", "saveDc": 14 } eklenebilir.',
        '- Eşsiz özel skiller için opsiyonel "skillEffects": { "hpCost": 5, "requiresTargetCondition": "bleeding", "teleportToTarget": { "mode": "before_hit|after_hit|to_ground", "rangeCells": 6 }, "chainBounce": { "maxBounces": 2, "bounceRangeCells": 3, "damageMultiplierPerBounce": 0.75, "damageType": "lightning" }, "grantsAura": { ...auraŞeması, "durationRounds": 10, "requiresConcentration": true }, "onHitEffects": { ...atomicEffects }, "selfEffects": { ...atomicEffects }, "onFailSaveEffects": { ...atomicEffects }, "onKillEffects": { ...atomicEffects } } eklenebilir.',
        '{ "name", "is_player_visible": false, "actionCost": "action|bonus_action|reaction|free", "reactionKey": "shield|counterspell|hellish_rebuke|null", "attackType": "spell|physical", "actionNature": "damage|heal|buff|debuff", "stat": "STR|DEX|INT|WIS|CHA", "saveStat": "DEX|CON|WIS|...", "baseSpellLevel": 0..9, "consumesSpellSlot": true|false, "damageDice": "3d8", "damageType": "fire", "extraDamageDice": "", "extraDamageType": "", "healDice": "", "halfDamageOnMiss": true, "autoHit": false, "targetType": "single|multi|aoe", "maxTargets": 1, "aoeShape": "circle|cone|line|square", "aoeRadius": 3, "rangeCells": 12, "requiresConcentration": false, "appliedConditions": [{ "key": "burning|frightened|prone|...", "duration": 2, "saveStat": "DEX" }], "spawnsSurface": { "surfaceType": "fire", "durationRounds": 3 }, "skillEffects": {}, "upcastScaling": { "extraDamageDicePerLevel": "1d6", "extraTargetsPerLevel": 0 }, "description": "..." }',
        ''
      );
    }

    if (mode === 'full_bundle' || mode === 'npcs_only') {
      sections.push(
        '--- NPC / BOSS ŞEMASI ("npcs") ---',
        '{ "name", "race", "class_name", "level": 5, "challenge_rating": "5", "max_hp": 85, "ac": 16, "ac_override": null, "speed": 30, "can_fly": false, "fly_speed": 0, "can_hover": false, "vision_range": 9, "token_size": 1, "stats": { "str": 18, "dex": 14, "con": 16, "int": 12, "wis": 13, "cha": 16 }, "saving_throw_proficiencies": ["STR", "CON"], "resistances": ["fire"], "immunities": [], "vulnerabilities": [], "extra_attacks": 2, "max_actions": 1, "max_bonus_actions": 1, "max_reactions": 1, "spellcasting_ability": "CHA|INT|WIS|null", "spell_slots": { "1": { "current": 4, "max": 4 }, "3": { "current": 2, "max": 2 } }, "uses_death_saves": true, "equipByName": { "mainHand": "Paketteki veya Kütüphanedeki Silah Adı", "armor": "Zırh Adı" }, "inventoryByName": ["Eşya Adı"], "presetNames": ["Paketteki Büyü Adı", "Fireball"], "dm_notes": "..." }',
        ''
      );
    }

    const exampleObj = mode === 'items_only'
      ? {
          items: [{
            name: 'Vampirik Ayaz Kılıcı +1',
            item_type: 'weapon',
            rarity: 'very_rare',
            weapon_data: { category: 'melee', weaponSubtype: 'longsword', damageDice: '1d8', damageType: 'slashing', enchantBonus: 1, properties: ['versatile'], weaponActions: ['lacerate'] },
            item_effects: {
              triggeredEffects: [{ trigger: 'on_hit', label: 'Can Emme', maxPerTurn: 1, effects: { lifestealPercent: 50, spawnSurfaceAtTarget: { surfaceType: 'ice', radiusCells: 1.5, durationRounds: 2 } } }],
              auras: [{ id: 'frost_cloak', name: 'Buzul Halesi', radiusCells: 1.5, targetFilter: 'enemies', requiresLineOfSight: true, triggerOn: ['enter', 'turn_start'], visualColor: '#38bdf8', passiveModifiers: { difficultTerrainForEnemies: true } }]
            }
          }]
        }
      : (mode === 'presets_only'
        ? {
            presets: [{
              name: 'Fırtına Sıçrayışı',
              actionCost: 'action',
              attackType: 'spell',
              actionNature: 'damage',
              stat: 'INT',
              baseSpellLevel: 3,
              consumesSpellSlot: true,
              damageDice: '3d8',
              damageType: 'lightning',
              targetType: 'single',
              rangeCells: 8,
              skillEffects: {
                teleportToTarget: { mode: 'after_hit', rangeCells: 8 },
                chainBounce: { maxBounces: 2, bounceRangeCells: 3, damageMultiplierPerBounce: 0.75, damageType: 'lightning' },
                onHitEffects: { pushCells: 1 }
              }
            }]
          }
        : (mode === 'npcs_only'
          ? { npcs: [{ name: 'Gölge Avcısı Kaelen', race: 'Drow', class_name: 'Ranger', level: 6, challenge_rating: '6', max_hp: 72, ac: 16, speed: 35, vision_range: 12, extra_attacks: 2, stats: { str: 12, dex: 18, con: 14, int: 11, wis: 15, cha: 10 }, resistances: ['poison'], equipByName: {}, presetNames: ['Hunter\'s Mark'] }] }
          : getSampleImportBundle('full_bundle')));

    sections.push(
      '=== ÇIKTI ÖRNEK YAPISI ===',
      JSON.stringify(exampleObj, null, 2),
      '',
      'İsteğim: [Buraya istediğin NPC, silah veya büyüyü yaz]'
    );

    return sections.join('\n');
  }

  function getSampleImportBundle(templateType = 'full_bundle') {
    const sampleItems = [
      {
        name: 'Kül Lordunun Alev Kılıcı +1',
        item_type: 'weapon',
        rarity: 'rare',
        weight: 6,
        value_gp: 1250,
        description: 'Kömürleşmiş rünlerle kaplı çift elli alev kılıcı (+1 büyü bonusu, +1d6 Ateş hasarı).',
        weapon_data: {
          category: 'melee',
          weaponGroup: 'martial',
          weaponSubtype: 'greatsword',
          damageDice: '2d6',
          damageType: 'slashing',
          enchantBonus: 1,
          properties: ['heavy', 'two_handed'],
          weaponActions: ['cleave', 'lacerate', 'pommel_strike'],
          extraDamage: [{ dice: '1d6', type: 'fire' }]
        }
      },
      {
        name: 'Kara Demir Plaka Zırh',
        item_type: 'armor',
        rarity: 'uncommon',
        weight: 65,
        value_gp: 1600,
        description: 'Ağır dövme plaka zırh (AC 18) ve Ateş direnci sağlar.',
        armor_data: {
          armorType: 'heavy',
          baseAC: 18,
          maxDexBonus: 0,
          enchantBonus: 0,
          stealthDisadvantage: true,
          minStrength: 15
        },
        stat_bonuses: {
          resistances: ['fire']
        }
      }
    ];

    const samplePresets = [
      {
        name: 'Kül Yağmuru',
        actionCost: 'action',
        attackType: 'spell',
        actionNature: 'damage',
        stat: 'CHA',
        saveStat: 'DEX',
        baseSpellLevel: 3,
        consumesSpellSlot: true,
        damageDice: '6d6',
        damageType: 'fire',
        halfDamageOnMiss: true,
        targetType: 'aoe',
        aoeShape: 'circle',
        aoeRadius: 3,
        rangeCells: 12,
        appliedConditions: [{ key: 'burning', duration: 2, saveStat: 'DEX' }],
        upcastScaling: { extraDamageDicePerLevel: '1d6', extraTargetsPerLevel: 0 },
        description: 'Seçili alana yanan kül dalgası indirir (DEX kurtarma ile yarı hasar, ıskalamazsa 2 tur Yanıyor).'
      }
    ];

    const sampleNpcs = [
      {
        name: 'Kül Lordu Malakor',
        race: 'Tiefling',
        class_name: 'Paladin',
        level: 7,
        challenge_rating: '7',
        max_hp: 112,
        ac: 18,
        speed: 30,
        vision_range: 12,
        token_size: 2,
        extra_attacks: 2,
        max_actions: 1,
        max_bonus_actions: 1,
        max_reactions: 1,
        stats: { str: 18, dex: 12, con: 16, int: 11, wis: 13, cha: 17 },
        saving_throw_proficiencies: ['WIS', 'CHA'],
        resistances: ['fire', 'necrotic'],
        spellcasting_ability: 'CHA',
        spell_slots: { '1': { current: 4, max: 4 }, '2': { current: 3, max: 3 }, '3': { current: 2, max: 2 } },
        uses_death_saves: true,
        equipByName: {
          mainHand: 'Kül Lordunun Alev Kılıcı +1',
          armor: 'Kara Demir Plaka Zırh'
        },
        presetNames: ['Kül Yağmuru', 'Hellish Rebuke'],
        dm_notes: 'Kendi kalesinde Ateş temalı mini-boss. İlk turda Kül Yağmuru ile alanı yakar.'
      }
    ];

    if (templateType === 'items_only') return { items: sampleItems };
    if (templateType === 'presets_only') return { presets: samplePresets };
    if (templateType === 'npcs_only') return { npcs: sampleNpcs };
    return { items: sampleItems, presets: samplePresets, npcs: sampleNpcs };
  }

  /**
   * Mevcut bir Eşya, Preset veya NPC'yi AI ile düzenlenebilir temiz JSON paketine çevirir.
   */
  function exportEntityToBundleJson(entityType, entity, { itemsCatalog = [], presetsCatalog = [] } = {}) {
    if (!entity || typeof entity !== 'object') return '{}';
    const type = String(entityType || '').toLowerCase();

    if (type === 'item') {
      const { itemEffects } = getDeps();
      const hasEffects = itemEffects?.hasAnyItemEffects ? itemEffects.hasAnyItemEffects(entity.item_effects) : Boolean(entity.item_effects && Object.keys(entity.item_effects).length > 0);
      const clean = {
        name: entity.name || 'Eşya',
        item_type: entity.item_type || 'weapon',
        rarity: entity.rarity || 'common',
        is_player_visible: Boolean(entity.is_player_visible),
        weight: finiteNumOrNull(entity.weight) ?? 1,
        value_gp: finiteIntOrNull(entity.value_gp) ?? 0,
        ...(entity.slot_hint ? { slot_hint: entity.slot_hint } : {}),
        ...(entity.description ? { description: entity.description } : {}),
        ...(entity.weapon_data ? { weapon_data: entity.weapon_data } : {}),
        ...(entity.armor_data ? { armor_data: entity.armor_data } : {}),
        ...(entity.stat_bonuses && Object.keys(entity.stat_bonuses).length > 0 ? { stat_bonuses: entity.stat_bonuses } : {}),
        ...(hasEffects ? { item_effects: entity.item_effects } : {}),
        ...(entity.item_type === 'consumable' && entity.consumable_data && Object.keys(entity.consumable_data).length > 0 ? { consumable_data: entity.consumable_data } : {})
      };
      return JSON.stringify({ items: [clean] }, null, 2);
    }

    if (type === 'preset') {
      const clean = {
        name: entity.name || 'Büyü / Aksiyon',
        is_player_visible: entity.is_player_visible !== false,
        actionCost: entity.actionCost || 'action',
        ...(entity.reactionKey ? { reactionKey: entity.reactionKey } : {}),
        attackType: entity.attackType || 'physical',
        actionNature: entity.actionNature || 'damage',
        stat: entity.stat || 'STR',
        ...(entity.saveStat ? { saveStat: entity.saveStat } : {}),
        baseSpellLevel: finiteIntOrNull(entity.baseSpellLevel ?? entity.spellLevel) ?? 0,
        consumesSpellSlot: Boolean(entity.consumesSpellSlot),
        targetType: entity.targetType || 'single',
        maxTargets: finiteIntOrNull(entity.maxTargets) ?? 1,
        ...(entity.targetType === 'aoe' || entity.isAoe ? { aoeShape: entity.aoeShape || 'circle', aoeRadius: entity.aoeRadius || 2 } : {}),
        rangeCells: finiteIntOrNull(entity.rangeCells) ?? 12,
        requiresConcentration: Boolean(entity.requiresConcentration),
        halfDamageOnMiss: Boolean(entity.halfDamageOnMiss),
        autoHit: Boolean(entity.autoHit),
        dicePools: entity.dicePools || { phys: {}, elem1: {}, elem2: {} },
        ...(entity.healPool ? { healPool: entity.healPool } : {}),
        ...(Array.isArray(entity.appliedConditions) && entity.appliedConditions.length > 0 ? { appliedConditions: entity.appliedConditions } : {}),
        ...(entity.spawnTerrainConfig ? { spawnTerrainConfig: entity.spawnTerrainConfig } : {}),
        ...(entity.skillEffects && Object.keys(entity.skillEffects).length > 0 ? { skillEffects: entity.skillEffects } : {}),
        ...(entity.upcastScaling ? { upcastScaling: entity.upcastScaling } : {}),
        ...(entity.description ? { description: entity.description } : {})
      };
      return JSON.stringify({ presets: [clean] }, null, 2);
    }

    if (type === 'npc') {
      const inv = Array.isArray(entity.inventory) ? entity.inventory : [];
      const eq = (entity.equipment && typeof entity.equipment === 'object') ? entity.equipment : {};
      const itemsList = Array.isArray(itemsCatalog) ? itemsCatalog : [];
      const presetsList = Array.isArray(presetsCatalog) ? presetsCatalog : [];

      const findItemNameByRef = (invIdOrItemId) => {
        if (!invIdOrItemId) return null;
        const invEntry = inv.find(e => e && (e.invId === invIdOrItemId || e.itemId === invIdOrItemId));
        if (invEntry?.item?.name) return invEntry.item.name;
        const targetItemId = invEntry?.itemId || invIdOrItemId;
        const cat = itemsList.find(it => it && (it.id === targetItemId || it.dbId === targetItemId || it.slug === targetItemId));
        return cat?.name || null;
      };

      const equipByName = {};
      FALLBACK_EQUIPMENT_SLOTS.forEach(slot => {
        if (eq[slot]) {
          const itemName = findItemNameByRef(eq[slot]);
          if (itemName) equipByName[slot] = itemName;
        }
      });

      const inventoryByName = [];
      inv.forEach(entry => {
        if (!entry || entry.equippedSlot) return;
        const n = entry.item?.name || findItemNameByRef(entry.itemId);
        if (n) {
          inventoryByName.push((entry.quantity || 1) > 1 ? { name: n, quantity: entry.quantity } : n);
        }
      });

      const rawPresetIds = Array.isArray(entity.assignedAttacks) ? entity.assignedAttacks : (Array.isArray(entity.presets) ? entity.presets : []);
      const presetNames = rawPresetIds.map(pid => {
        const found = presetsList.find(p => p && p.id === pid);
        return found?.name || String(pid);
      }).filter(Boolean);

      const st = entity.stats || {};
      const exportAcOverride = normalizeAcOverrideValue(entity.ac_override ?? entity.acOverride);
      const cleanNpc = {
        name: entity.name || 'NPC',
        race: entity.race || 'Humanoid',
        class_name: entity.class_name || entity.className || 'Monster',
        level: finiteIntOrNull(entity.level) ?? 1,
        challenge_rating: String(entity.challenge_rating ?? entity.challengeRating ?? '1'),
        max_hp: finiteIntOrNull(entity.max_hp ?? entity.maxHp ?? entity.hp) ?? 20,
        ac: finiteIntOrNull(entity.ac) ?? 12,
        ...(exportAcOverride !== null ? { ac_override: exportAcOverride } : {}),
        speed: finiteIntOrNull(entity.speed) ?? 30,
        ...(entity.can_fly || entity.canFly ? { can_fly: true, fly_speed: finiteIntOrNull(entity.fly_speed ?? entity.flySpeed) ?? 30 } : {}),
        ...(entity.can_hover || entity.canHover ? { can_hover: true } : {}),
        vision_range: finiteIntOrNull(entity.vision_range ?? entity.visionRange) ?? 6,
        token_size: finiteIntOrNull(entity.token_size) ?? 1,
        stats: {
          str: finiteIntOrNull(st.str ?? entity.str) ?? 10,
          dex: finiteIntOrNull(st.dex ?? entity.dex) ?? 10,
          con: finiteIntOrNull(st.con ?? entity.con) ?? 10,
          int: finiteIntOrNull(st.int ?? entity.int) ?? 10,
          wis: finiteIntOrNull(st.wis ?? entity.wis) ?? 10,
          cha: finiteIntOrNull(st.cha ?? entity.cha) ?? 10
        },
        saving_throw_proficiencies: entity.saving_throw_proficiencies ?? entity.savingThrowProficiencies ?? [],
        resistances: entity.resistances || [],
        vulnerabilities: entity.vulnerabilities || [],
        immunities: entity.immunities || [],
        extra_attacks: finiteIntOrNull(entity.extra_attacks ?? entity.extraAttacks) ?? 1,
        max_actions: finiteIntOrNull(entity.max_actions ?? entity.maxActions) ?? 1,
        max_bonus_actions: finiteIntOrNull(entity.max_bonus_actions ?? entity.maxBonusActions) ?? 1,
        max_reactions: finiteIntOrNull(entity.max_reactions ?? entity.maxReactions) ?? 1,
        ...(entity.spellcasting_ability || entity.spellcastingAbility ? { spellcasting_ability: entity.spellcasting_ability || entity.spellcastingAbility } : {}),
        ...(entity.spell_slots ? { spell_slots: entity.spell_slots } : {}),
        uses_death_saves: Boolean(entity.uses_death_saves ?? entity.usesDeathSaves),
        ...(entity.reaction_preferences ? { reaction_preferences: entity.reaction_preferences } : {}),
        ...(Object.keys(equipByName).length > 0 ? { equipByName } : {}),
        ...(inventoryByName.length > 0 ? { inventoryByName } : {}),
        ...(presetNames.length > 0 ? { presetNames } : {}),
        ...(entity.dm_notes || entity.dmNotes ? { dm_notes: entity.dm_notes || entity.dmNotes } : {})
      };
      return JSON.stringify({ npcs: [cleanNpc] }, null, 2);
    }

    return '{}';
  }

  return {
    getDynamicSchemaMetadata,
    normNameKey,
    extractAndParseBundle,
    parseDiceExprStrict,
    validateAndNormalizeBundle,
    buildAiSchemaPrompt,
    getSampleImportBundle,
    exportEntityToBundleJson
  };
}));
