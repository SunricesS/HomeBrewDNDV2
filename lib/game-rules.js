/**
 * Homebrew DnD & BG3 (5e) VTT — Core Game Rules & Persistence Helpers
 * Shared by server modules, Next.js client UI, and automated tests.
 */

const {
  normalizeActionCost,
  getActionCostLabel,
  normalizeCommonActionOverrides
} = require('./action-economy');

const {
  CONDITIONS_REGISTRY,
  normalizeActiveConditions,
  computeConditionACModifier
} = require('./conditions');

const {
  normalizeDeathSaves,
  shouldUseDeathSaves
} = require('./death-saves-rest');

const {
  normalizeReactionPreferences
} = require('./reactions');

const {
  normalizeItemEffects,
  normalizeItemAbilityUses,
  evaluateConditionalItemModifiers
} = require('./item-effects');

function normalizeConcentrationState(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (!raw.spellName && !raw.spellId && !raw.id) return null;
  return {
    id: raw.id || ('conc_' + Date.now().toString(36)),
    spellName: String(raw.spellName || raw.name || 'Odaklanma'),
    spellId: raw.spellId || null,
    startedRound: Number.isFinite(Number(raw.startedRound)) ? Number(raw.startedRound) : 1,
    linkedTargets: Array.isArray(raw.linkedTargets) ? raw.linkedTargets.map(t => ({
      targetType: t.targetType === 'character' ? 'character' : 'marker',
      targetId: String(t.targetId || ''),
      conditionId: String(t.conditionId || '')
    })).filter(t => t.targetId && t.conditionId) : []
  };
}

function clampNumber(val, min, max) {
  const n = Number(val);
  if (Number.isNaN(n)) return min;
  return Math.max(min, Math.min(max, n));
}

function parseBoundedInt(val, min, max, fallback) {
  if (val === undefined || val === null || val === '') return fallback;
  const n = parseInt(val, 10);
  return Number.isFinite(n) ? clampNumber(n, min, max) : fallback;
}

/**
 * Manuel AC Override değerini normalize eder.
 * `null`, `undefined`, `""`, boolean, sayısal olmayan veya `<= 0` değerlerde `null` döndürür
 * (manuel override yok → ekipmandan otomatik AC hesaplanır).
 */
function normalizeAcOverride(raw) {
  if (raw === undefined || raw === null || raw === '' || typeof raw === 'boolean') return null;
  const n = Number(raw);
  if (!Number.isFinite(n)) return null;
  const intVal = Math.trunc(n);
  if (intVal <= 0) return null;
  return clampNumber(intVal, 1, 50);
}

// ============================================================
// BG3 (10 Tabanlı 5e) TEMEL KURALLAR & MATEMATİK
// ============================================================

const BG3_ABILITY_KEYS = ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'];

const BG3_ITEM_TYPES = ['weapon', 'armor', 'shield', 'accessory', 'consumable'];
const BG3_RARITIES = ['common', 'uncommon', 'rare', 'very_rare', 'legendary'];
const BG3_WEAPON_PROPERTIES = ['finesse', 'light', 'heavy', 'two_handed', 'versatile', 'thrown', 'reach', 'loading'];
const BG3_WEAPON_SUBTYPES = [
  'longsword', 'greatsword', 'shortsword', 'dagger', 'rapier', 'scimitar',
  'handaxe', 'battleaxe', 'greataxe', 'mace', 'warhammer', 'maul',
  'quarterstaff', 'spear', 'halberd', 'shortbow', 'longbow',
  'light_crossbow', 'heavy_crossbow', 'other'
];
const BG3_EQUIPMENT_SLOTS = ['mainHand', 'offHand', 'ranged', 'armor', 'cloak', 'amulet', 'ring1', 'ring2'];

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
    description: 'Önündeki geniş koni alanında en fazla 3 hedefe aynı anda saldırı zarı atar; isabet edenlere silah hasarının yarısını vurur.'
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
      key: 'bleeding',
      effectId: 'bg3_wa_bleeding',
      effectName: 'Kanama',
      icon: '🩸',
      duration: 2,
      tickTiming: 'turn_start',
      floatingText: '🩸 KANAMA (2 Tur)!',
      effects: { ...CONDITIONS_REGISTRY.bleeding.effects }
    },
    description: 'Derin kesici darbe: İsabet ederse hedef CON kurtarma zarı atar; başarısız olursa 2 tur Kanama (tur başı 1d4 Kesici, CON save Disadvantage) alır.'
  },
  pommel_strike: {
    id: 'pommel_strike',
    name: 'Kabza Vuruşu (Pommel Strike)',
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
      key: 'dazed',
      effectId: 'bg3_wa_dazed',
      effectName: 'Şaşkın',
      icon: '🤯',
      duration: 1,
      tickTiming: 'turn_end',
      floatingText: '🤯 ŞAŞKIN (Dazed)!',
      effects: { ...CONDITIONS_REGISTRY.dazed.effects }
    },
    description: 'Bonus Aksiyon yakın saldırı: 1d4 + Stat Mod ezici hasar vurur; hedef CON save başarısızsa 1 tur Şaşkın (Dazed: Tepki yok, WIS save Disadvantage, DEX AC yok) olur.'
  },
  piercing_strike: {
    id: 'piercing_strike',
    name: 'Delici Vuruş (Piercing Strike)',
    englishName: 'Piercing Strike',
    icon: '🗡️',
    actionCost: 'action',
    cooldown: 'short_rest',
    targetType: 'single',
    overrideDamageType: 'piercing',
    onHitSave: {
      stat: 'CON',
      key: 'gaping_wounds',
      effectId: 'bg3_wa_gaping_wounds',
      effectName: 'Açık Yara',
      icon: '💢',
      duration: 2,
      tickTiming: 'turn_end',
      floatingText: '💢 AÇIK YARA (2 Tur)!',
      effects: { ...CONDITIONS_REGISTRY.gaping_wounds.effects }
    },
    description: 'Delici zırh yarıcı saldırı: Hedef CON save başarısızsa 2 tur Açık Yara (silah vuruşlarında +2 Delici hasar) alır.'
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
      key: 'prone',
      effectId: 'bg3_wa_prone',
      effectName: 'Yere Düşmüş',
      icon: '🤸',
      duration: 2,
      tickTiming: 'turn_end',
      floatingText: '🤸 YERE DÜŞTÜ (Prone)!',
      effects: { ...CONDITIONS_REGISTRY.prone.effects }
    },
    description: 'Denge bozan darbe: İsabet halinde hedef DEX kurtarma zarı atar; başarısızsa 2 tur Yere Düşer (Prone).'
  },
  concussive_smash: {
    id: 'concussive_smash',
    name: 'Sarsıcı Darbe (Concussive Smash)',
    englishName: 'Concussive Smash',
    icon: '💥',
    actionCost: 'action',
    cooldown: 'short_rest',
    targetType: 'single',
    onHitSave: {
      stat: 'CON',
      key: 'dazed',
      effectId: 'bg3_wa_dazed',
      effectName: 'Şaşkın',
      icon: '🤯',
      duration: 1,
      tickTiming: 'turn_end',
      floatingText: '🤯 ŞAŞKIN (Dazed)!',
      effects: { ...CONDITIONS_REGISTRY.dazed.effects }
    },
    description: 'Ağır ezici darbe: Hedef CON save başarısızsa 1 tur Şaşkın (Dazed) olur.'
  },
  hamstring_shot: {
    id: 'hamstring_shot',
    name: 'Tendon Atışı (Hamstring Shot)',
    englishName: 'Hamstring Shot',
    icon: '🏹',
    actionCost: 'action',
    cooldown: 'short_rest',
    targetType: 'single',
    deliveryType: 'projectile',
    onHitSave: {
      stat: 'CON',
      key: 'hamstrung',
      effectId: 'bg3_wa_hamstrung',
      effectName: 'Tendon Kesilmiş',
      icon: '🦵',
      duration: 2,
      tickTiming: 'turn_end',
      floatingText: '🦵 TENDON KESİLDİ (Hamstrung)!',
      effects: { ...CONDITIONS_REGISTRY.hamstrung.effects }
    },
    description: 'Menzilli tendon atışı: İsabet ederse hedef CON save atar; başarısız olursa 2 tur Hareket %50 (Hamstrung) olur.'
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

function deriveDefaultWeaponActions(weaponData = {}) {
  const w = weaponData || {};
  const sub = String(w.weaponSubtype || '').toLowerCase().trim();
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

const CANONICAL_DAMAGE_TYPES = [
  'slashing',
  'piercing',
  'bludgeoning',
  'fire',
  'cold',
  'lightning',
  'thunder',
  'acid',
  'poison',
  'necrotic',
  'radiant',
  'force',
  'psychic'
];

const BG3_RACES = [
  'Human',
  'Elf',
  'Half-Elf',
  'Drow',
  'Dwarf',
  'Tiefling',
  'Githyanki',
  'Half-Orc',
  'Halfling',
  'Dragonborn',
  'Gnome'
];

const BG3_CLASSES = [
  'Fighter',
  'Wizard',
  'Cleric',
  'Rogue',
  'Paladin',
  'Warlock',
  'Sorcerer',
  'Ranger',
  'Bard',
  'Barbarian',
  'Druid',
  'Monk'
];

const CLASS_HIT_DIE_MAP = {
  Barbarian: 12,
  Fighter: 10,
  Paladin: 10,
  Ranger: 10,
  Bard: 8,
  Cleric: 8,
  Druid: 8,
  Monk: 8,
  Rogue: 8,
  Warlock: 8,
  Sorcerer: 6,
  Wizard: 6
};

const CLASS_DEFAULT_SAVES = {
  Barbarian: ['STR', 'CON'],
  Bard: ['DEX', 'CHA'],
  Cleric: ['WIS', 'CHA'],
  Druid: ['INT', 'WIS'],
  Fighter: ['STR', 'CON'],
  Monk: ['STR', 'DEX'],
  Paladin: ['WIS', 'CHA'],
  Ranger: ['STR', 'DEX'],
  Rogue: ['DEX', 'INT'],
  Sorcerer: ['CON', 'CHA'],
  Warlock: ['WIS', 'CHA'],
  Wizard: ['INT', 'WIS']
};

const FULL_CASTER_SLOTS_BY_LEVEL = {
  1:  [2],
  2:  [3],
  3:  [4, 2],
  4:  [4, 3],
  5:  [4, 3, 2],
  6:  [4, 3, 3],
  7:  [4, 3, 3, 1],
  8:  [4, 3, 3, 2],
  9:  [4, 3, 3, 3, 1],
  10: [4, 3, 3, 3, 2],
  11: [4, 3, 3, 3, 2, 1],
  12: [4, 3, 3, 3, 2, 1],
  13: [4, 3, 3, 3, 2, 1, 1],
  14: [4, 3, 3, 3, 2, 1, 1],
  15: [4, 3, 3, 3, 2, 1, 1, 1],
  16: [4, 3, 3, 3, 2, 1, 1, 1],
  17: [4, 3, 3, 3, 2, 1, 1, 1, 1],
  18: [4, 3, 3, 3, 3, 1, 1, 1, 1],
  19: [4, 3, 3, 3, 3, 2, 1, 1, 1],
  20: [4, 3, 3, 3, 3, 2, 2, 1, 1]
};

const HALF_CASTER_SLOTS_BY_LEVEL = {
  1: [],
  2: [2],
  3: [3],
  4: [3],
  5: [4, 2],
  6: [4, 2],
  7: [4, 3],
  8: [4, 3],
  9: [4, 3, 2],
  10: [4, 3, 2],
  11: [4, 3, 3],
  12: [4, 3, 3],
  13: [4, 3, 3, 1],
  14: [4, 3, 3, 1],
  15: [4, 3, 3, 2],
  16: [4, 3, 3, 2],
  17: [4, 3, 3, 3, 1],
  18: [4, 3, 3, 3, 1],
  19: [4, 3, 3, 3, 2],
  20: [4, 3, 3, 3, 2]
};

/**
 * BG3 / D&D 5e stat modifier formülü: floor((statScore - 10) / 2)
 */
function getAbilityModifier(score = 10) {
  const s = Number(score);
  const safe = Number.isFinite(s) ? s : 10;
  return Math.floor((safe - 10) / 2);
}

/**
 * Karakter seviyesine göre Proficiency Bonus: ceil(level / 4) + 1 (Lv1-4:+2 .. Lv17-20:+6)
 */
function getProficiencyBonus(level = 1) {
  const lvl = clampNumber(parseInt(level, 10) || 1, 1, 30);
  return Math.ceil(lvl / 4) + 1;
}

/**
 * BG3 Saldırı / Büyü Saldırı Bonusu: AbilityMod + (Proficient ? ProfBonus : 0) + EkBonus
 */
function getBg3AttackBonus({ statScore = 10, level = 1, proficient = true, extraBonus = 0 } = {}) {
  const mod = getAbilityModifier(statScore);
  const prof = proficient ? getProficiencyBonus(level) : 0;
  const extra = Number(extraBonus) || 0;
  return mod + prof + extra;
}

/**
 * BG3 Spell Save DC: 8 + ProficiencyBonus + SpellcastingMod + EkBonus
 */
function getBg3SpellSaveDC({ spellStatScore = 10, level = 1, extraBonus = 0 } = {}) {
  const mod = getAbilityModifier(spellStatScore);
  const prof = getProficiencyBonus(level);
  const extra = Number(extraBonus) || 0;
  return 8 + prof + mod + extra;
}

/**
 * BG3 İnisiyatif Modifikatörü: DEX_MOD + initiativeBonus
 */
function getBg3InitiativeModifier({ dex = 10, initiativeBonus = 0 } = {}) {
  return getAbilityModifier(dex) + (Number(initiativeBonus) || 0);
}

/**
 * Karakter / token görüş menzilini (grid hücresi cinsinden, varsayılan 6) normalize eder.
 */
function normalizeVisionRange(val, fallback = 6) {
  if (val === undefined || val === null || val === '') return fallback;
  const n = parseInt(val, 10);
  if (Number.isNaN(n)) return fallback;
  return clampNumber(n, 1, 60);
}

/**
 * Token boyutunu hücre (1..10) ve piksel (20..500) olarak normalize eder.
 * DB'de (bg3_characters / bg3_npcs) token_size daima hücre cinsinden saklanır.
 */
function normalizeTokenSizeCells(rawSize, gridSize = 50) {
  const gs = Math.max(20, Number(gridSize) || 50);
  const parsed = Number(rawSize);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return { cells: 1, pixels: gs };
  }
  if (parsed <= 10) {
    const cells = clampNumber(Math.round(parsed), 1, 10);
    return { cells, pixels: Math.round(cells * gs) };
  }
  const pixels = clampNumber(Math.round(parsed), 20, 500);
  const cells = clampNumber(Math.round(pixels / gs), 1, 10);
  return { cells, pixels };
}

function normalizeSavingThrowProficiencies(list) {
  const allowed = new Set(BG3_ABILITY_KEYS);
  const out = [];
  if (Array.isArray(list)) {
    list.forEach(item => {
      let key = String(item || '').trim().toUpperCase();
      if (key === 'CHR') key = 'CHA';
      if (allowed.has(key) && !out.includes(key)) {
        out.push(key);
      }
    });
  } else if (list && typeof list === 'object') {
    Object.entries(list).forEach(([rawKey, val]) => {
      if (!val) return;
      let key = String(rawKey || '').trim().toUpperCase();
      if (key === 'CHR') key = 'CHA';
      if (allowed.has(key) && !out.includes(key)) {
        out.push(key);
      }
    });
  }
  return out;
}

function normalizeDamageTypeList(list) {
  if (!Array.isArray(list)) return [];
  const aliases = {
    kesme: 'slashing', slash: 'slashing', physical: 'slashing',
    delme: 'piercing', pierce: 'piercing',
    ezme: 'bludgeoning', bludgeon: 'bludgeoning',
    ates: 'fire', 'ateş': 'fire',
    soguk: 'cold', 'soğuk': 'cold', buz: 'cold', ice: 'cold',
    yildirim: 'lightning', 'yıldırım': 'lightning', elektrik: 'lightning',
    'gök gürültüsü': 'thunder', 'gok gurultusu': 'thunder', ses: 'thunder',
    asit: 'acid',
    zehir: 'poison',
    nekrotik: 'necrotic', dark: 'necrotic',
    isilti: 'radiant', 'ışıltı': 'radiant', 'ışıma': 'radiant', kutsal: 'radiant', holy: 'radiant',
    kuvvet: 'force', 'güç': 'force', guc: 'force',
    psisik: 'psychic', 'psişik': 'psychic', zihin: 'psychic'
  };
  const out = [];
  list.forEach(item => {
    let key = String(item || '').trim().toLowerCase();
    if (aliases[key]) key = aliases[key];
    if (key && !out.includes(key)) {
      out.push(key);
    }
  });
  return out;
}

function normalizeSpellcastingAbility(val) {
  if (val === null || val === undefined || val === '' || val === 'none' || val === 'NONE') {
    return null;
  }
  const upper = String(val).trim().toUpperCase();
  if (upper === 'CHR') return 'CHA';
  if (upper === 'INT' || upper === 'WIS' || upper === 'CHA') return upper;
  return null;
}

/**
 * BG3 büyü slotlarını Level 1..9 arasında normalize eder:
 * Hem `{ "1": { max, current }, ..., "9": { max, current } }` yapısını
 * hem de istemci geriye dönük uyumluluğu için `lvl1..lvl9`, `max_lvl1..max_lvl9` anahtarlarını döndürür.
 */
function normalizeBg3SpellSlots(raw) {
  const src = (raw && typeof raw === 'object') ? raw : {};
  const result = {};

  for (let lvl = 1; lvl <= 9; lvl++) {
    const objEntry = src[String(lvl)] || src[lvl];
    let cur = 0;
    let rawMax = null;

    if (objEntry && typeof objEntry === 'object') {
      cur = Math.max(0, Math.min(20, parseInt(objEntry.current ?? objEntry.cur ?? objEntry.value ?? 0, 10) || 0));
      if (objEntry.max !== undefined && objEntry.max !== null) {
        rawMax = Math.max(0, Math.min(20, parseInt(objEntry.max, 10) || 0));
      }
    } else {
      cur = Math.max(0, Math.min(20, parseInt(src[`lvl${lvl}`], 10) || 0));
      const hasExplicitMax = src[`max_lvl${lvl}`] !== undefined && src[`max_lvl${lvl}`] !== null;
      if (hasExplicitMax) {
        rawMax = Math.max(0, Math.min(20, parseInt(src[`max_lvl${lvl}`], 10) || 0));
      }
    }

    const safeMax = rawMax !== null ? Math.max(cur, rawMax) : cur;
    result[String(lvl)] = { max: safeMax, current: cur };
    result[`lvl${lvl}`] = cur;
    result[`max_lvl${lvl}`] = safeMax;
  }

  return result;
}

/**
 * Veritabanında (JSONB) saklanacak temiz Level 1..9 `{ "1": { max, current }, ..., "9": { max, current } }` objesi.
 */
function toBg3SpellSlotsDbJson(raw) {
  const norm = normalizeBg3SpellSlots(raw);
  const dbJson = {};
  for (let lvl = 1; lvl <= 9; lvl++) {
    dbJson[String(lvl)] = {
      max: norm[String(lvl)].max,
      current: norm[String(lvl)].current
    };
  }
  return dbJson;
}

/**
 * Sınıf ve seviyeye göre varsayılan BG3/5e büyü slotlarını hesaplar.
 */
function getDefaultSpellSlotsForClassLevel(className = 'Wizard', level = 1) {
  const lvl = clampNumber(parseInt(level, 10) || 1, 1, 20);
  const cls = String(className || '').trim();
  const input = {};

  if (['Wizard', 'Sorcerer', 'Cleric', 'Druid', 'Bard'].includes(cls)) {
    const arr = FULL_CASTER_SLOTS_BY_LEVEL[lvl] || [];
    arr.forEach((cnt, idx) => {
      input[String(idx + 1)] = { max: cnt, current: cnt };
    });
  } else if (['Paladin', 'Ranger'].includes(cls)) {
    const arr = HALF_CASTER_SLOTS_BY_LEVEL[lvl] || [];
    arr.forEach((cnt, idx) => {
      input[String(idx + 1)] = { max: cnt, current: cnt };
    });
  } else if (cls === 'Warlock') {
    const pactSlots = lvl === 1 ? 1 : (lvl <= 10 ? 2 : (lvl <= 16 ? 3 : 4));
    const pactLevel = Math.min(5, Math.ceil(lvl / 2));
    input[String(pactLevel)] = { max: pactSlots, current: pactSlots };
    if (lvl >= 11) input['6'] = { max: 1, current: 1 };
    if (lvl >= 13) input['7'] = { max: 1, current: 1 };
    if (lvl >= 15) input['8'] = { max: 1, current: 1 };
    if (lvl >= 17) input['9'] = { max: 1, current: 1 };
  }

  return normalizeBg3SpellSlots(input);
}

function isUuid(str) {
  return typeof str === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str.trim());
}

function sha256Hex(ascii) {
  const rightRotate = (value, amount) => (value >>> amount) | (value << (32 - amount));
  const mathPow = Math.pow;
  const maxWord = mathPow(2, 32);
  let result = '';
  const words = [];
  const asciiBitLength = ascii.length * 8;
  const hash = [];
  const k = [];
  let primeCounter = 0;

  const isComposite = {};
  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
      hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
      k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
    }
  }

  let padded = ascii + '\x80';
  while ((padded.length % 64) - 56) padded += '\x00';
  for (let i = 0; i < padded.length; i++) {
    const j = padded.charCodeAt(i);
    words[i >> 2] |= j << ((3 - i) % 4) * 8;
  }
  words[words.length] = (asciiBitLength / maxWord) | 0;
  words[words.length] = asciiBitLength;

  for (let j = 0; j < words.length;) {
    const w = words.slice(j, (j += 16));
    const oldHash = hash.slice(0);
    for (let i = 0; i < 64; i++) {
      const w15 = w[i - 15];
      const w2 = w[i - 2];
      const a = hash[0];
      const e = hash[4];
      const temp1 =
        hash[7] +
        (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
        ((e & hash[5]) ^ (~e & hash[6])) +
        k[i] +
        (w[i] = i < 16 ? w[i] : (
          w[i - 16] +
          (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
          w[i - 7] +
          (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))
        ) | 0);
      const temp2 =
        (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
        ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
      hash[7] = hash[6];
      hash[6] = hash[5];
      hash[5] = hash[4];
      hash[4] = (hash[3] + temp1) | 0;
      hash[3] = hash[2];
      hash[2] = hash[1];
      hash[1] = hash[0];
      hash[0] = (temp1 + temp2) | 0;
    }
    for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
  }

  for (let i = 0; i < 8; i++) {
    for (let j = 3; j + 1; j--) {
      const b = (hash[i] >> (j * 8)) & 255;
      result += (b < 16 ? '0' : '') + b.toString(16);
    }
  }
  return result;
}

function generateUuidV4() {
  if (typeof globalThis !== 'undefined' && globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function deterministicUuidFromSlug(slug) {
  const input = unescape(encodeURIComponent(`webdnd_bg3:${String(slug || 'seed')}`));
  const hash = sha256Hex(input);
  return [
    hash.slice(0, 8),
    hash.slice(8, 12),
    '4' + hash.slice(13, 16),
    'a' + hash.slice(17, 20),
    hash.slice(20, 32)
  ].join('-');
}

function normalizePresetsList(rawPresets) {
  if (!Array.isArray(rawPresets)) return [];
  const seen = new Set();
  const out = [];
  rawPresets.forEach(item => {
    const id = typeof item === 'string' ? item.trim() : String(item?.id || '').trim();
    if (id && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  });
  return out;
}

function extractSixStats(raw = {}) {
  const st = (raw.stats && typeof raw.stats === 'object') ? raw.stats : {};
  const str = clampNumber(parseInt(raw.str ?? st.str, 10) || 10, 1, 30);
  const dex = clampNumber(parseInt(raw.dex ?? st.dex, 10) || 10, 1, 30);
  const con = clampNumber(parseInt(raw.con ?? st.con, 10) || 10, 1, 30);
  const intVal = clampNumber(parseInt(raw.int ?? st.int, 10) || 10, 1, 30);
  const wis = clampNumber(parseInt(raw.wis ?? st.wis, 10) || 10, 1, 30);
  const cha = clampNumber(parseInt(raw.cha ?? raw.chr ?? st.cha ?? st.chr, 10) || 10, 1, 30);

  return {
    str,
    dex,
    con,
    int: intVal,
    wis,
    cha,
    chr: cha,
    str_bonus: clampNumber(parseInt(st.str_bonus, 10) || 0, -20, 30),
    dex_bonus: clampNumber(parseInt(st.dex_bonus, 10) || 0, -20, 30),
    con_bonus: clampNumber(parseInt(st.con_bonus, 10) || 0, -20, 30),
    int_bonus: clampNumber(parseInt(st.int_bonus, 10) || 0, -20, 30),
    wis_bonus: clampNumber(parseInt(st.wis_bonus, 10) || 0, -20, 30),
    cha_bonus: clampNumber(parseInt(st.cha_bonus ?? st.chr_bonus, 10) || 0, -20, 30),
    chr_bonus: clampNumber(parseInt(st.cha_bonus ?? st.chr_bonus, 10) || 0, -20, 30)
  };
}

// ============================================================
// BG3 (5e) SİLAH, ZIRH, ENVANTER & EFEKTİF STAT MOTORU (1. AŞAMA)
// ============================================================

const DEFAULT_BG3_STARTER_ITEMS = [
  {
    slug: 'bg3_item_longsword',
    name: 'Uzun Kılıç (Longsword)',
    item_type: 'weapon',
    rarity: 'common',
    icon_url: '/icons/presets/atk_longsword.svg',
    description: 'Tek elle (1d8) veya iki elle (1d10) kullanılabilen çok yönlü şövalye kılıcı.',
    weight: 3.0,
    value_gp: 15,
    slot_hint: 'mainHand',
    weapon_data: {
      category: 'melee', weaponGroup: 'martial', weaponSubtype: 'longsword', damageDice: '1d8', versatileDice: '1d10',
      damageType: 'slashing', extraDamage: [], enchantBonus: 0, rangeNormal: 1, rangeLong: 1,
      properties: ['versatile'], weaponActions: ['lacerate', 'pommel_strike']
    },
    armor_data: null,
    stat_bonuses: {},
    is_system_default: true
  },
  {
    slug: 'bg3_item_dagger',
    name: 'Hançer (Dagger)',
    item_type: 'weapon',
    rarity: 'common',
    icon_url: '/icons/presets/atk_dagger.svg',
    description: 'Hafif ve çevik bıçak. STR veya DEX (Finesse) ile kullanılabilir, yan ele (off-hand) kuşanılabilir.',
    weight: 1.0,
    value_gp: 2,
    slot_hint: 'mainHand',
    weapon_data: {
      category: 'melee', weaponGroup: 'simple', weaponSubtype: 'dagger', damageDice: '1d4', versatileDice: null,
      damageType: 'piercing', extraDamage: [], enchantBonus: 0, rangeNormal: 1, rangeLong: 12,
      properties: ['finesse', 'light', 'thrown'], weaponActions: ['piercing_strike']
    },
    armor_data: null,
    stat_bonuses: {},
    is_system_default: true
  },
  {
    slug: 'bg3_item_greatsword',
    name: 'Çift Elli Kılıç (Greatsword)',
    item_type: 'weapon',
    rarity: 'common',
    icon_url: '/icons/presets/atk_greatsword.svg',
    description: 'İki elle tutulan ağır savaş kılıcı (2d6 kesici). Kuşanıldığında yan el (off-hand) boşalır.',
    weight: 6.0,
    value_gp: 50,
    slot_hint: 'mainHand',
    weapon_data: {
      category: 'melee', weaponGroup: 'martial', weaponSubtype: 'greatsword', damageDice: '2d6', versatileDice: null,
      damageType: 'slashing', extraDamage: [], enchantBonus: 0, rangeNormal: 1, rangeLong: 1,
      properties: ['heavy', 'two_handed'], weaponActions: ['cleave', 'lacerate', 'pommel_strike']
    },
    armor_data: null,
    stat_bonuses: {},
    is_system_default: true
  },
  {
    slug: 'bg3_item_flaming_longsword_plus1',
    name: 'Alevli Uzun Kılıç +1 (Everburn Blade)',
    item_type: 'weapon',
    rarity: 'uncommon',
    icon_url: '/icons/presets/atk_longsword.svg',
    description: '+1 büyülü saldırı/hasar bonusu ve her vuruşta ekstra +1d4 Ateş hasarı veren büyülü kılıç.',
    weight: 3.0,
    value_gp: 250,
    slot_hint: 'mainHand',
    weapon_data: {
      category: 'melee', weaponGroup: 'martial', weaponSubtype: 'longsword', damageDice: '1d8', versatileDice: '1d10',
      damageType: 'slashing', extraDamage: [{ dice: '1d4', type: 'fire' }], enchantBonus: 1,
      rangeNormal: 1, rangeLong: 1, properties: ['versatile'], weaponActions: ['lacerate', 'pommel_strike']
    },
    armor_data: null,
    stat_bonuses: {},
    is_system_default: true
  },
  {
    slug: 'bg3_item_shortbow',
    name: 'Kısa Yay (Shortbow)',
    item_type: 'weapon',
    rarity: 'common',
    icon_url: '/icons/presets/atk_shortbow.svg',
    description: 'Hafif menzilli yay (1d6 delici, DEX tabanlı). Yakın dövüş silahlarını çıkarmadan Ranged slotuna kuşanılır.',
    weight: 2.0,
    value_gp: 25,
    slot_hint: 'ranged',
    weapon_data: {
      category: 'ranged', weaponGroup: 'simple', weaponSubtype: 'shortbow', damageDice: '1d6', versatileDice: null,
      damageType: 'piercing', extraDamage: [], enchantBonus: 0, rangeNormal: 16, rangeLong: 64,
      properties: ['two_handed'], weaponActions: ['hamstring_shot']
    },
    armor_data: null,
    stat_bonuses: {},
    is_system_default: true
  },
  {
    slug: 'bg3_item_longbow',
    name: 'Uzun Yay (Longbow)',
    item_type: 'weapon',
    rarity: 'common',
    icon_url: '/icons/presets/atk_longbow.svg',
    description: 'Uzun menzilli ağır savaş yayı (1d8 delici, DEX tabanlı).',
    weight: 2.0,
    value_gp: 50,
    slot_hint: 'ranged',
    weapon_data: {
      category: 'ranged', weaponGroup: 'martial', weaponSubtype: 'longbow', damageDice: '1d8', versatileDice: null,
      damageType: 'piercing', extraDamage: [], enchantBonus: 0, rangeNormal: 30, rangeLong: 120,
      properties: ['heavy', 'two_handed'], weaponActions: ['hamstring_shot']
    },
    armor_data: null,
    stat_bonuses: {},
    is_system_default: true
  },
  {
    slug: 'bg3_item_quarterstaff',
    name: 'Büyücü Asası (Quarterstaff)',
    item_type: 'weapon',
    rarity: 'common',
    icon_url: '/icons/presets/atk_quarterstaff.svg',
    description: 'Ahşap büyücü ve keşiş asası (1d6 ezici, çift elle 1d8).',
    weight: 4.0,
    value_gp: 10,
    slot_hint: 'mainHand',
    weapon_data: {
      category: 'melee', weaponGroup: 'simple', weaponSubtype: 'quarterstaff', damageDice: '1d6', versatileDice: '1d8',
      damageType: 'bludgeoning', extraDamage: [], enchantBonus: 0, rangeNormal: 1, rangeLong: 1,
      properties: ['versatile'], weaponActions: ['topple']
    },
    armor_data: null,
    stat_bonuses: {},
    is_system_default: true
  },
  {
    slug: 'bg3_item_battleaxe',
    name: 'Savaş Baltası (Battleaxe)',
    item_type: 'weapon',
    rarity: 'common',
    icon_url: '/icons/presets/atk_greataxe.svg',
    description: 'Tek elle (1d8) veya iki elle (1d10) kullanılabilen ağır savaş baltası. Cleave ve Lacerate yeteneklerini açar.',
    weight: 4.0,
    value_gp: 10,
    slot_hint: 'mainHand',
    weapon_data: {
      category: 'melee', weaponGroup: 'martial', weaponSubtype: 'battleaxe', damageDice: '1d8', versatileDice: '1d10',
      damageType: 'slashing', extraDamage: [], enchantBonus: 0, rangeNormal: 1, rangeLong: 1,
      properties: ['versatile'], weaponActions: ['cleave', 'lacerate']
    },
    armor_data: null,
    stat_bonuses: {},
    is_system_default: true
  },
  {
    slug: 'bg3_item_warhammer',
    name: 'Savaş Çekici (Warhammer)',
    item_type: 'weapon',
    rarity: 'common',
    icon_url: '/icons/presets/atk_mace.svg',
    description: 'Zırhları ezen ağır çekiç (1d8 ezici, çift elle 1d10). Concussive Smash ve Topple yeteneklerini açar.',
    weight: 2.0,
    value_gp: 15,
    slot_hint: 'mainHand',
    weapon_data: {
      category: 'melee', weaponGroup: 'martial', weaponSubtype: 'warhammer', damageDice: '1d8', versatileDice: '1d10',
      damageType: 'bludgeoning', extraDamage: [], enchantBonus: 0, rangeNormal: 1, rangeLong: 1,
      properties: ['versatile'], weaponActions: ['concussive_smash', 'topple']
    },
    armor_data: null,
    stat_bonuses: {},
    is_system_default: true
  },
  {
    slug: 'bg3_item_handaxe',
    name: 'El Baltası (Handaxe)',
    item_type: 'weapon',
    rarity: 'common',
    icon_url: '/icons/presets/atk_handaxe.svg',
    description: 'Hafif ve fırlatılabilir balta (1d6 kesici). Yan ele kuşanılabilir veya uzaktaki hedeflere fırlatılabilir.',
    weight: 2.0,
    value_gp: 5,
    slot_hint: 'mainHand',
    weapon_data: {
      category: 'melee', weaponGroup: 'simple', weaponSubtype: 'handaxe', damageDice: '1d6', versatileDice: null,
      damageType: 'slashing', extraDamage: [], enchantBonus: 0, rangeNormal: 1, rangeLong: 12,
      properties: ['light', 'thrown'], weaponActions: ['lacerate']
    },
    armor_data: null,
    stat_bonuses: {},
    is_system_default: true
  },
  {
    slug: 'bg3_item_halberd',
    name: 'Teber / Halberd (Reach)',
    item_type: 'weapon',
    rarity: 'uncommon',
    icon_url: '/icons/presets/atk_halberd.svg',
    description: 'Uzun menzilli (2 Kare Reach) çift elli gönderli silah (1d10 kesici). Cleave ve Lacerate yeteneklerini açar.',
    weight: 6.0,
    value_gp: 20,
    slot_hint: 'mainHand',
    weapon_data: {
      category: 'melee', weaponGroup: 'martial', weaponSubtype: 'halberd', damageDice: '1d10', versatileDice: null,
      damageType: 'slashing', extraDamage: [], enchantBonus: 0, rangeNormal: 2, rangeLong: 2,
      properties: ['heavy', 'reach', 'two_handed'], weaponActions: ['cleave', 'lacerate']
    },
    armor_data: null,
    stat_bonuses: {},
    is_system_default: true
  },
  {
    slug: 'bg3_item_leather_armor',
    name: 'Deri Zırh (Leather Armor)',
    item_type: 'armor',
    rarity: 'common',
    icon_url: null,
    description: 'Hafif zırh (Taban AC 11 + sınırsız DEX modifier). Gizlilik dezavantajı vermez.',
    weight: 10.0,
    value_gp: 10,
    slot_hint: 'armor',
    weapon_data: null,
    armor_data: { armorType: 'light', baseAC: 11, maxDexBonus: null, enchantBonus: 0, stealthDisadvantage: false, minStrength: null },
    stat_bonuses: {},
    is_system_default: true
  },
  {
    slug: 'bg3_item_studded_leather_plus1',
    name: 'Çivili Deri Zırh +1 (Studded Leather +1)',
    item_type: 'armor',
    rarity: 'uncommon',
    icon_url: null,
    description: 'Güçlendirilmiş hafif zırh (Taban AC 12 + 1 Büyü Bonusu + sınırsız DEX modifier).',
    weight: 13.0,
    value_gp: 180,
    slot_hint: 'armor',
    weapon_data: null,
    armor_data: { armorType: 'light', baseAC: 12, maxDexBonus: null, enchantBonus: 1, stealthDisadvantage: false, minStrength: null },
    stat_bonuses: {},
    is_system_default: true
  },
  {
    slug: 'bg3_item_scale_mail',
    name: 'Pullu Zırh (Scale Mail)',
    item_type: 'armor',
    rarity: 'common',
    icon_url: null,
    description: 'Orta zırh (Taban AC 14 + maksimum +2 DEX modifier). Gizlilik zarlarında dezavantaj verir.',
    weight: 45.0,
    value_gp: 50,
    slot_hint: 'armor',
    weapon_data: null,
    armor_data: { armorType: 'medium', baseAC: 14, maxDexBonus: 2, enchantBonus: 0, stealthDisadvantage: true, minStrength: null },
    stat_bonuses: {},
    is_system_default: true
  },
  {
    slug: 'bg3_item_plate_armor',
    name: 'Plaka Zırh (Plate Armor)',
    item_type: 'armor',
    rarity: 'rare',
    icon_url: null,
    description: 'Ağır şövalye zırhı (Sabit AC 18, DEX eklenmez). Min STR 15 gerektirir.',
    weight: 65.0,
    value_gp: 1500,
    slot_hint: 'armor',
    weapon_data: null,
    armor_data: { armorType: 'heavy', baseAC: 18, maxDexBonus: 0, enchantBonus: 0, stealthDisadvantage: true, minStrength: 15 },
    stat_bonuses: {},
    is_system_default: true
  },
  {
    slug: 'bg3_item_wooden_shield',
    name: 'Tahta Kalkan (Wooden Shield)',
    item_type: 'shield',
    rarity: 'common',
    icon_url: null,
    description: 'Yan ele (off-hand) kuşanıldığında +2 AC sağlar. Çift elli yakın dövüş silahlarıyla aynı anda tutulamaz.',
    weight: 6.0,
    value_gp: 10,
    slot_hint: 'offHand',
    weapon_data: null,
    armor_data: { armorType: 'shield', baseAC: 2, maxDexBonus: null, enchantBonus: 0, stealthDisadvantage: false, minStrength: null },
    stat_bonuses: {},
    is_system_default: true
  },
  {
    slug: 'bg3_item_ring_of_protection',
    name: 'Koruma Yüzüğü (Ring of Protection)',
    item_type: 'accessory',
    rarity: 'rare',
    icon_url: null,
    description: 'Kuşanan kişiye +1 AC ve tüm Kurtarma Zarlarına (Saving Throws) +1 bonus kazandırır.',
    weight: 0.1,
    value_gp: 400,
    slot_hint: 'ring',
    weapon_data: null,
    armor_data: null,
    stat_bonuses: { acBonus: 1, savingThrowBonus: 1 },
    is_system_default: true
  },
  {
    slug: 'bg3_item_cloak_of_fire_resistance',
    name: 'Ateş Direnci Pelerini (Cloak of Fire Resistance)',
    item_type: 'accessory',
    rarity: 'uncommon',
    icon_url: null,
    description: 'Kuşanan kişiye Ateş (Fire) hasarına karşı doğuştan Direnç (0.5x hasar) ve +1 AC kazandırır.',
    weight: 1.0,
    value_gp: 220,
    slot_hint: 'cloak',
    weapon_data: null,
    armor_data: null,
    stat_bonuses: { acBonus: 1, resistances: ['fire'] },
    is_system_default: true
  }
];

function createEmptyBg3Equipment() {
  return {
    mainHand: null,
    offHand: null,
    ranged: null,
    armor: null,
    cloak: null,
    amulet: null,
    ring1: null,
    ring2: null
  };
}

function normalizeWeaponData(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const props = Array.isArray(raw.properties)
    ? raw.properties.map(p => String(p || '').trim().toLowerCase()).filter(p => BG3_WEAPON_PROPERTIES.includes(p))
    : [];
  const rawSubtype = String(raw.weaponSubtype ?? raw.weapon_subtype ?? '').trim().toLowerCase();
  const weaponSubtype = BG3_WEAPON_SUBTYPES.includes(rawSubtype) ? rawSubtype : '';
  const extraDamage = Array.isArray(raw.extraDamage)
    ? raw.extraDamage
        .filter(e => e && (e.dice || e.bonus))
        .map(e => ({
          dice: String(e.dice || '1d4').trim(),
          type: String(e.type || 'fire').trim().toLowerCase(),
          bonus: parseInt(e.bonus, 10) || 0
        }))
    : [];
  const normalizedBase = {
    category: raw.category === 'ranged' ? 'ranged' : 'melee',
    weaponGroup: raw.weaponGroup === 'simple' ? 'simple' : 'martial',
    weaponSubtype: weaponSubtype || 'other',
    damageDice: String(raw.damageDice || '1d6').trim() || '1d6',
    versatileDice: raw.versatileDice ? String(raw.versatileDice).trim() : null,
    damageType: String(raw.damageType || (raw.category === 'ranged' ? 'piercing' : 'slashing')).trim().toLowerCase(),
    extraDamage,
    enchantBonus: clampNumber(parseInt(raw.enchantBonus, 10) || 0, -5, 10),
    rangeNormal: clampNumber(parseInt(raw.rangeNormal, 10) || (raw.category === 'ranged' ? 16 : 1), 1, 200),
    rangeLong: clampNumber(parseInt(raw.rangeLong, 10) || (raw.category === 'ranged' ? 64 : 1), 1, 500),
    properties: Array.from(new Set(props))
  };
  let weaponActions = null;
  if (Array.isArray(raw.weaponActions ?? raw.weapon_actions)) {
    const rawList = raw.weaponActions ?? raw.weapon_actions;
    weaponActions = Array.from(new Set(
      rawList
        .map(k => String(k || '').trim().toLowerCase())
        .filter(k => Boolean(WEAPON_ACTIONS_REGISTRY[k]))
    ));
  } else {
    weaponActions = deriveDefaultWeaponActions(normalizedBase);
  }
  return {
    ...normalizedBase,
    weaponActions
  };
}

function normalizeArmorData(raw, itemType = 'armor') {
  if (!raw || typeof raw !== 'object') return null;
  const isShield = itemType === 'shield' || raw.armorType === 'shield';
  const armorType = isShield
    ? 'shield'
    : (['light', 'medium', 'heavy'].includes(raw.armorType) ? raw.armorType : 'light');
  let maxDexBonus = null;
  if (armorType === 'medium') {
    maxDexBonus = raw.maxDexBonus !== undefined && raw.maxDexBonus !== null && raw.maxDexBonus !== ''
      ? clampNumber(parseInt(raw.maxDexBonus, 10), 0, 10)
      : 2;
  } else if (armorType === 'heavy') {
    maxDexBonus = 0;
  } else if (armorType === 'light' && raw.maxDexBonus !== undefined && raw.maxDexBonus !== null && raw.maxDexBonus !== '') {
    maxDexBonus = clampNumber(parseInt(raw.maxDexBonus, 10), 0, 10);
  }
  const minStrength = raw.minStrength !== undefined && raw.minStrength !== null && raw.minStrength !== ''
    ? clampNumber(parseInt(raw.minStrength, 10), 1, 30)
    : null;
  const parsedBaseAc = parseInt(raw.baseAC, 10);
  return {
    armorType,
    baseAC: clampNumber(Number.isFinite(parsedBaseAc) ? parsedBaseAc : (isShield ? 2 : 11), 0, 30),
    maxDexBonus,
    enchantBonus: clampNumber(parseInt(raw.enchantBonus, 10) || 0, -5, 10),
    stealthDisadvantage: Boolean(raw.stealthDisadvantage),
    minStrength
  };
}

function normalizeStatBonuses(raw) {
  const src = (raw && typeof raw === 'object') ? raw : {};
  const ab = (src.abilityBonuses && typeof src.abilityBonuses === 'object') ? src.abilityBonuses : {};
  const abilityBonuses = {};
  ['str', 'dex', 'con', 'int', 'wis', 'cha'].forEach(k => {
    const val = parseInt(ab[k] ?? (k === 'cha' ? ab.chr : undefined), 10) || 0;
    if (val !== 0) abilityBonuses[k] = clampNumber(val, -10, 20);
  });
  const out = {};
  const acBonus = parseInt(src.acBonus, 10) || 0;
  const savingThrowBonus = parseInt(src.savingThrowBonus, 10) || 0;
  const speedBonus = parseInt(src.speedBonus, 10) || 0;
  const visionRangeBonus = parseInt(src.visionRangeBonus, 10) || 0;
  const jumpDistanceBonusFt = parseInt(src.jumpDistanceBonusFt, 10) || 0;
  const jumpMultiplier = parseInt(src.jumpMultiplier, 10) || 1;
  const resistances = normalizeDamageTypeList(src.resistances || []);
  if (acBonus !== 0) out.acBonus = clampNumber(acBonus, -10, 20);
  if (Object.keys(abilityBonuses).length > 0) out.abilityBonuses = abilityBonuses;
  if (savingThrowBonus !== 0) out.savingThrowBonus = clampNumber(savingThrowBonus, -10, 20);
  if (speedBonus !== 0) out.speedBonus = clampNumber(speedBonus, -60, 120);
  if (visionRangeBonus !== 0) out.visionRangeBonus = clampNumber(visionRangeBonus, -30, 60);
  if (jumpDistanceBonusFt !== 0) out.jumpDistanceBonusFt = clampNumber(jumpDistanceBonusFt, -30, 100);
  if (jumpMultiplier > 1) out.jumpMultiplier = clampNumber(jumpMultiplier, 1, 5);
  if (resistances.length > 0) out.resistances = resistances;
  return out;
}

function normalizeBg3ItemRecord(raw = {}) {
  const src = (raw && typeof raw === 'object') ? raw : {};
  const itemType = BG3_ITEM_TYPES.includes(src.item_type) ? src.item_type : 'weapon';
  const rarity = BG3_RARITIES.includes(src.rarity) ? src.rarity : 'common';
  const weaponData = itemType === 'weapon' ? normalizeWeaponData(src.weapon_data || { category: 'melee', damageDice: '1d6' }) : null;
  const armorData = (itemType === 'armor' || itemType === 'shield')
    ? normalizeArmorData(src.armor_data || {}, itemType)
    : null;
  const statBonuses = normalizeStatBonuses(src.stat_bonuses);

  let slotHint = src.slot_hint || null;
  const validHints = ['mainHand', 'offHand', 'ranged', 'armor', 'cloak', 'amulet', 'ring'];
  if (!validHints.includes(slotHint)) {
    if (itemType === 'armor') slotHint = 'armor';
    else if (itemType === 'shield') slotHint = 'offHand';
    else if (itemType === 'weapon') slotHint = weaponData?.category === 'ranged' ? 'ranged' : 'mainHand';
    else if (itemType === 'accessory') slotHint = 'ring';
    else slotHint = null;
  }

  const slug = src.slug || (src.id && !isUuid(src.id) ? String(src.id) : null);
  const dbId = isUuid(src.dbId)
    ? src.dbId
    : (isUuid(src.id) ? src.id : (slug ? deterministicUuidFromSlug(slug) : generateUuidV4()));

  const isSystemDefault = Boolean(src.is_system_default);
  const isPlayerVisible = typeof src.is_player_visible === 'boolean'
    ? src.is_player_visible
    : (typeof src.isPlayerVisible === 'boolean' ? src.isPlayerVisible : isSystemDefault);

  const consumableData = (itemType === 'consumable' && (src.consumable_data ?? src.consumableData) && typeof (src.consumable_data ?? src.consumableData) === 'object')
    ? JSON.parse(JSON.stringify(src.consumable_data ?? src.consumableData))
    : (itemType === 'consumable' ? {} : {});

  return {
    id: src.id || slug || dbId,
    dbId,
    slug,
    name: String(src.name || 'Eşya').trim().slice(0, 100) || 'Eşya',
    item_type: itemType,
    rarity,
    icon_url: src.icon_url || null,
    description: String(src.description || '').slice(0, 1500),
    weight: Math.max(0, Number(src.weight) || 0),
    value_gp: Math.max(0, parseInt(src.value_gp, 10) || 0),
    slot_hint: slotHint,
    weapon_data: weaponData,
    armor_data: armorData,
    stat_bonuses: statBonuses,
    item_effects: normalizeItemEffects(src.item_effects ?? src.itemEffects),
    consumable_data: consumableData,
    is_system_default: isSystemDefault,
    is_player_visible: isPlayerVisible,
    created_by: src.created_by || null,
    created_at: src.created_at || null,
    updated_at: src.updated_at || null
  };
}

function buildBg3ItemDbPayload(raw = {}, { isUpdate = false } = {}) {
  const norm = normalizeBg3ItemRecord(raw);
  const payload = {
    name: norm.name,
    item_type: norm.item_type,
    rarity: norm.rarity,
    icon_url: norm.icon_url || null,
    description: norm.description,
    weight: norm.weight,
    value_gp: norm.value_gp,
    slot_hint: norm.slot_hint,
    weapon_data: norm.weapon_data,
    armor_data: norm.armor_data,
    stat_bonuses: norm.stat_bonuses,
    item_effects: norm.item_effects,
    consumable_data: norm.consumable_data || {},
    is_system_default: norm.is_system_default,
    is_player_visible: norm.is_player_visible
  };
  if (!isUpdate) {
    payload.id = norm.dbId;
    payload.slug = norm.slug || norm.dbId;
    if (norm.created_by) payload.created_by = norm.created_by;
  }
  return payload;
}

function normalizeBg3Inventory(rawInv) {
  if (!Array.isArray(rawInv)) return [];
  const seen = new Set();
  const out = [];
  rawInv.forEach((entry, idx) => {
    if (!entry || typeof entry !== 'object') return;
    const itemSnap = entry.item ? normalizeBg3ItemRecord(entry.item) : null;
    const itemId = String(entry.itemId || entry.item_id || itemSnap?.id || '').trim();
    if (!itemId) return;
    let invId = String(entry.invId || entry.id || `inv_${idx}_${itemId}`).trim();
    while (seen.has(invId)) invId += '_x';
    seen.add(invId);
    const equippedSlot = BG3_EQUIPMENT_SLOTS.includes(entry.equippedSlot) ? entry.equippedSlot : null;
    out.push({
      invId,
      itemId,
      quantity: Math.max(1, parseInt(entry.quantity, 10) || 1),
      equippedSlot,
      item: itemSnap
    });
  });
  return out;
}

function normalizeBg3Equipment(rawEq) {
  const base = createEmptyBg3Equipment();
  if (!rawEq || typeof rawEq !== 'object') return base;
  BG3_EQUIPMENT_SLOTS.forEach(slot => {
    const val = rawEq[slot];
    if (val === null || val === undefined || val === '') {
      base[slot] = null;
    } else if (typeof val === 'string') {
      base[slot] = val;
    } else if (typeof val === 'object') {
      base[slot] = val.invId || val.id || val.itemId || null;
    }
  });
  return base;
}

function resolveCatalogItemById(itemIdOrSlug, itemsCatalog = []) {
  if (!itemIdOrSlug) return null;
  const target = String(itemIdOrSlug).trim();
  const list = Array.isArray(itemsCatalog) ? itemsCatalog : [];
  const found = list.find(it => it && (it.id === target || it.dbId === target || it.slug === target));
  return found ? normalizeBg3ItemRecord(found) : null;
}

function collectEntityOwnedItemIds(entityOrList) {
  const owned = new Set();
  const list = Array.isArray(entityOrList) ? entityOrList : [entityOrList];
  list.forEach(entity => {
    if (!entity || typeof entity !== 'object') return;
    const inv = Array.isArray(entity.inventory) ? entity.inventory : [];
    const invByInvId = new Map();
    inv.forEach(entry => {
      if (!entry || typeof entry !== 'object') return;
      if (entry.invId) invByInvId.set(String(entry.invId), entry);
      if (entry.id) invByInvId.set(String(entry.id), entry);
      const candidates = [entry.itemId, entry.item_id, entry.item?.id, entry.item?.dbId, entry.item?.slug];
      candidates.forEach(val => {
        if (val !== null && val !== undefined && String(val).trim() !== '') {
          owned.add(String(val).trim());
        }
      });
    });

    const eq = entity.equipment && typeof entity.equipment === 'object' ? entity.equipment : {};
    BG3_EQUIPMENT_SLOTS.forEach(slot => {
      const ref = eq[slot];
      if (!ref) return;
      if (typeof ref === 'string') {
        const trimmed = ref.trim();
        if (!trimmed) return;
        const linked = invByInvId.get(trimmed);
        if (linked) {
          [linked.itemId, linked.item_id, linked.item?.id, linked.item?.dbId, linked.item?.slug]
            .filter(Boolean)
            .forEach(v => owned.add(String(v).trim()));
        } else {
          owned.add(trimmed);
        }
      } else if (typeof ref === 'object') {
        [ref.itemId, ref.item_id, ref.id, ref.dbId, ref.slug]
          .filter(Boolean)
          .forEach(v => owned.add(String(v).trim()));
      }
    });
  });
  return Array.from(owned);
}

function filterBg3ItemsForPlayer(itemsCatalog = [], { ownedItemIds = [], allowStarterCatalog = false } = {}) {
  const list = Array.isArray(itemsCatalog) ? itemsCatalog : [];
  const ownedSet = new Set(
    ownedItemIds instanceof Set
      ? Array.from(ownedItemIds, v => String(v).trim())
      : (Array.isArray(ownedItemIds) ? ownedItemIds.map(v => String(v).trim()) : [])
  );
  const starterOpen = Boolean(allowStarterCatalog);

  return list.filter(it => {
    if (!it || typeof it !== 'object') return false;
    const isOwned =
      (it.id && ownedSet.has(String(it.id).trim())) ||
      (it.dbId && ownedSet.has(String(it.dbId).trim())) ||
      (it.slug && ownedSet.has(String(it.slug).trim()));
    if (isOwned) return true;
    return starterOpen && it.is_player_visible === true;
  });
}

function validatePlayerInventoryMutation({ prevInventory = [], nextInventory = [], itemsCatalog = [], allowStarterCatalog = false } = {}) {
  const prevNorm = normalizeBg3Inventory(prevInventory);
  const nextNorm = normalizeBg3Inventory(nextInventory);

  const canonicalKey = (itemId) => {
    const resolved = resolveCatalogItemById(itemId, itemsCatalog);
    if (resolved) return String(resolved.dbId || resolved.id);
    return String(itemId || '').trim();
  };

  const prevCounts = new Map();
  prevNorm.forEach(entry => {
    const key = canonicalKey(entry.itemId);
    if (!key) return;
    prevCounts.set(key, (prevCounts.get(key) || 0) + (Math.max(1, parseInt(entry.quantity, 10) || 1)));
  });

  const nextCounts = new Map();
  const sampleEntryByKey = new Map();
  nextNorm.forEach(entry => {
    const key = canonicalKey(entry.itemId);
    if (!key) return;
    nextCounts.set(key, (nextCounts.get(key) || 0) + (Math.max(1, parseInt(entry.quantity, 10) || 1)));
    if (!sampleEntryByKey.has(key)) sampleEntryByKey.set(key, entry);
  });

  for (const [key, nextQty] of nextCounts.entries()) {
    const prevQty = prevCounts.get(key) || 0;
    if (nextQty > prevQty) {
      const sampleEntry = sampleEntryByKey.get(key);
      const catItem = resolveCatalogItemById(sampleEntry?.itemId || key, itemsCatalog);
      if (!allowStarterCatalog) {
        return {
          allowed: false,
          forbiddenItemId: sampleEntry?.itemId || key,
          error: 'Oyuncu başlangıç kataloğu kapalı; yalnızca DM envantere yeni eşya ekleyebilir.'
        };
      }
      if (!catItem || catItem.is_player_visible !== true) {
        return {
          allowed: false,
          forbiddenItemId: sampleEntry?.itemId || key,
          error: 'Gizli (DM-özel) eşyalar oyuncu tarafından envantere eklenemez.'
        };
      }
    }
  }

  return { allowed: true };
}

function getAllowedSlotsForItem(item) {
  const norm = normalizeBg3ItemRecord(item);
  if (norm.item_type === 'armor') return ['armor'];
  if (norm.item_type === 'shield') return ['offHand'];
  if (norm.item_type === 'weapon') {
    if (norm.weapon_data?.category === 'ranged') return ['ranged'];
    if (norm.weapon_data?.properties?.includes('two_handed')) return ['mainHand'];
    return ['mainHand', 'offHand'];
  }
  if (norm.item_type === 'accessory') {
    if (norm.slot_hint === 'cloak') return ['cloak'];
    if (norm.slot_hint === 'amulet') return ['amulet'];
    if (norm.slot_hint === 'ring') return ['ring1', 'ring2'];
    return ['cloak', 'amulet', 'ring1', 'ring2'];
  }
  return [];
}

function addBg3ItemToInventory({ inventory = [], item, quantity = 1 } = {}) {
  const normInv = normalizeBg3Inventory(inventory);
  if (!item) return normInv;
  const normItem = normalizeBg3ItemRecord(item);
  const qty = Math.max(1, parseInt(quantity, 10) || 1);

  // Üst üste istiflenebilir eşyalarda (consumable veya kuşanılmamış aynı tip eşya) biriktirilebilir, ancak silah/zırhlar ayrı invId veya yığın olabilir.
  const existingUnEquipped = normInv.find(
    e => !e.equippedSlot && (e.itemId === normItem.id || e.itemId === normItem.slug || e.itemId === normItem.dbId)
  );
  if (existingUnEquipped && normItem.item_type === 'consumable') {
    existingUnEquipped.quantity += qty;
    if (!existingUnEquipped.item) existingUnEquipped.item = normItem;
    return normInv;
  }

  normInv.push({
    invId: `inv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    itemId: normItem.id,
    quantity: qty,
    equippedSlot: null,
    item: normItem
  });
  return normInv;
}

function removeBg3ItemFromInventory({ inventory = [], equipment = {}, invId, quantity = null } = {}) {
  const normInv = normalizeBg3Inventory(inventory);
  const normEq = normalizeBg3Equipment(equipment);
  const idx = normInv.findIndex(e => e.invId === invId);
  if (idx === -1) return { inventory: normInv, equipment: normEq };

  const target = normInv[idx];
  if (quantity !== null && target.quantity > quantity) {
    target.quantity -= Math.max(1, parseInt(quantity, 10) || 1);
    return { inventory: normInv, equipment: normEq };
  }

  if (target.equippedSlot && normEq[target.equippedSlot] === invId) {
    normEq[target.equippedSlot] = null;
  }
  BG3_EQUIPMENT_SLOTS.forEach(s => {
    if (normEq[s] === invId) normEq[s] = null;
  });
  normInv.splice(idx, 1);
  return { inventory: normInv, equipment: normEq };
}

function unequipBg3Slot({ inventory = [], equipment = {}, slot } = {}) {
  const normInv = normalizeBg3Inventory(inventory);
  const normEq = normalizeBg3Equipment(equipment);
  if (!BG3_EQUIPMENT_SLOTS.includes(slot)) {
    return { inventory: normInv, equipment: normEq, unequippedInvId: null };
  }
  const prevInvId = normEq[slot];
  normEq[slot] = null;
  normInv.forEach(e => {
    if (e.equippedSlot === slot || (prevInvId && e.invId === prevInvId)) {
      e.equippedSlot = null;
    }
  });
  return { inventory: normInv, equipment: normEq, unequippedInvId: prevInvId };
}

function equipBg3Item({
  inventory = [],
  equipment = {},
  invId = null,
  item = null,
  targetSlot = null,
  allowNonLightOffhand = true,
  itemsCatalog = []
} = {}) {
  let normInv = normalizeBg3Inventory(inventory);
  const normEq = normalizeBg3Equipment(equipment);
  const warnings = [];
  const unequipped = [];

  let entry = invId ? normInv.find(e => e.invId === invId) : null;
  let resolvedItem = item
    ? normalizeBg3ItemRecord(item)
    : (entry?.item || resolveCatalogItemById(entry?.itemId, itemsCatalog));

  if (!entry && resolvedItem) {
    normInv = addBg3ItemToInventory({ inventory: normInv, item: resolvedItem, quantity: 1 });
    entry = normInv[normInv.length - 1];
  }
  if (!entry || !resolvedItem) {
    return { ok: false, error: 'Eşya bulunamadı.', inventory: normInv, equipment: normEq, warnings, unequipped };
  }
  if (!entry.item) entry.item = resolvedItem;

  const allowedSlots = getAllowedSlotsForItem(resolvedItem);
  if (allowedSlots.length === 0) {
    return { ok: false, error: 'Bu eşya ekipman slotuna kuşanılabilir türde değil.', inventory: normInv, equipment: normEq, warnings, unequipped };
  }

  let slot = targetSlot;
  if (!slot) {
    if (allowedSlots.includes('ring1') && normEq.ring1 && !normEq.ring2) {
      slot = 'ring2';
    } else {
      slot = allowedSlots[0];
    }
  }

  if (!allowedSlots.includes(slot)) {
    return {
      ok: false,
      error: `"${resolvedItem.name}" bu slota (${slot}) kuşanılmaz. Uygun slotlar: ${allowedSlots.join(', ')}`,
      inventory: normInv,
      equipment: normEq,
      warnings,
      unequipped
    };
  }

  // Çoklu stoklu eşya başka slotta değilse tek birimini ayırıp kuşan
  if (entry.quantity > 1 && entry.equippedSlot !== slot) {
    entry.quantity -= 1;
    const splitEntry = {
      invId: `inv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      itemId: entry.itemId,
      quantity: 1,
      equippedSlot: null,
      item: resolvedItem
    };
    normInv.push(splitEntry);
    entry = splitEntry;
  }

  // Yan ele (offHand) kalkan/silah dışında silah kuşanırken two_handed veya light kontrolü
  if (slot === 'mainHand' && resolvedItem.weapon_data?.properties?.includes('two_handed')) {
    if (normEq.offHand) {
      const prevOffId = normEq.offHand;
      normEq.offHand = null;
      const offEntry = normInv.find(e => e.invId === prevOffId);
      if (offEntry) offEntry.equippedSlot = null;
      unequipped.push({ slot: 'offHand', invId: prevOffId });
      warnings.push({
        code: 'two_handed_unequipped_offhand',
        message: `"${resolvedItem.name}" çift elli olduğu için yan el (off-hand) eşyası çantaya çıkarıldı.`
      });
    }
  }

  if (slot === 'offHand') {
    if (normEq.mainHand) {
      const mainEntry = normInv.find(e => e.invId === normEq.mainHand);
      const mainItem = mainEntry?.item || resolveCatalogItemById(mainEntry?.itemId, itemsCatalog);
      if (mainItem?.weapon_data?.properties?.includes('two_handed')) {
        const prevMainId = normEq.mainHand;
        normEq.mainHand = null;
        if (mainEntry) mainEntry.equippedSlot = null;
        unequipped.push({ slot: 'mainHand', invId: prevMainId });
        warnings.push({
          code: 'offhand_unequipped_two_handed',
          message: `Ana eldeki çift elli "${mainItem.name}" silahı çantaya çıkarıldı.`
        });
      }
    }

    if (resolvedItem.item_type === 'weapon' && !resolvedItem.weapon_data?.properties?.includes('light')) {
      if (!allowNonLightOffhand) {
        return {
          ok: false,
          error: `"${resolvedItem.name}" Light özelliğine sahip olmadığı için yan ele kuşanılmadı.`,
          inventory: normInv,
          equipment: normEq,
          warnings,
          unequipped
        };
      }
      warnings.push({
        code: 'non_light_offhand',
        message: `Uyarı: "${resolvedItem.name}" Light (Hafif) özelliğine sahip değil; kurallar gereği yan elde Dual Wielder yeteneği gerekebilir.`
      });
    }
  }

  // Bu eşya halihazırda başka bir slottaysa oradan temizle
  BG3_EQUIPMENT_SLOTS.forEach(s => {
    if (normEq[s] === entry.invId && s !== slot) {
      normEq[s] = null;
    }
  });

  // Hedef slottaki önceki eşyayı çantaya çıkar
  if (normEq[slot] && normEq[slot] !== entry.invId) {
    const prevId = normEq[slot];
    const prevEntry = normInv.find(e => e.invId === prevId);
    if (prevEntry) prevEntry.equippedSlot = null;
    unequipped.push({ slot, invId: prevId });
  }

  normEq[slot] = entry.invId;
  entry.equippedSlot = slot;

  return {
    ok: true,
    slot,
    inventory: normInv,
    equipment: normEq,
    warnings,
    unequipped
  };
}

/**
 * 2. Aşama combat motoru ve tüm istemci/sunucu UI'larının ortak kullanacağı
 * merkezi BG3 efektif stat, AC, breakdown ve kuşanılmış silah hesaplama motoru.
 */
function calculateEffectiveStats(entity = {}, itemsCatalog = []) {
  const src = (entity && typeof entity === 'object') ? entity : {};
  const baseSix = extractSixStats(src);
  const level = clampNumber(parseInt(src.level, 10) || 1, 1, 30);
  const profBonus = getProficiencyBonus(level);
  const normInv = normalizeBg3Inventory(src.inventory);
  const normEq = normalizeBg3Equipment(src.equipment);

  // Kuşanılmış tüm slot eşyalarını çöz
  const equippedBySlot = createEmptyBg3Equipment();
  BG3_EQUIPMENT_SLOTS.forEach(slot => {
    const ref = normEq[slot];
    if (!ref) return;
    const invMatch = normInv.find(e => e.invId === ref);
    if (invMatch) {
      const resolved = invMatch.item
        ? normalizeBg3ItemRecord(invMatch.item)
        : resolveCatalogItemById(invMatch.itemId, itemsCatalog);
      if (resolved) equippedBySlot[slot] = { ...resolved, invId: invMatch.invId };
      return;
    }
    const catMatch = resolveCatalogItemById(ref, itemsCatalog);
    if (catMatch) equippedBySlot[slot] = catMatch;
  });

  // Eşya pasif yetenek bonuslarını topla
  const itemAbilityBonuses = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };
  let savingThrowBonus = 0;
  let speedBonus = 0;
  let visionRangeBonus = 0;
  let passiveAcBonus = 0;
  let stealthDisadvantage = false;
  const itemResistances = [];

  BG3_EQUIPMENT_SLOTS.forEach(slot => {
    const it = equippedBySlot[slot];
    if (!it) return;
    const sb = it.stat_bonuses || {};
    if (sb.abilityBonuses && typeof sb.abilityBonuses === 'object') {
      ['str', 'dex', 'con', 'int', 'wis', 'cha'].forEach(k => {
        itemAbilityBonuses[k] += parseInt(sb.abilityBonuses[k], 10) || 0;
      });
    }
    if (sb.acBonus) passiveAcBonus += parseInt(sb.acBonus, 10) || 0;
    if (sb.savingThrowBonus) savingThrowBonus += parseInt(sb.savingThrowBonus, 10) || 0;
    if (sb.speedBonus) speedBonus += parseInt(sb.speedBonus, 10) || 0;
    if (sb.visionRangeBonus) visionRangeBonus += parseInt(sb.visionRangeBonus, 10) || 0;
    if (Array.isArray(sb.resistances)) {
      sb.resistances.forEach(r => {
        const clean = String(r || '').trim().toLowerCase();
        if (clean && !itemResistances.includes(clean)) itemResistances.push(clean);
      });
    }
    if (it.armor_data?.stealthDisadvantage) stealthDisadvantage = true;
  });

  const effectiveAbilities = {};
  const effectiveMods = {};
  ['str', 'dex', 'con', 'int', 'wis', 'cha'].forEach(k => {
    effectiveAbilities[k] = clampNumber(baseSix[k] + itemAbilityBonuses[k], 1, 30);
    effectiveMods[k] = getAbilityModifier(effectiveAbilities[k]);
  });

  const rawOverride = src.ac_override ?? src.acOverride;
  const acOverride = normalizeAcOverride(rawOverride);
  const entityAcBonus = clampNumber(parseInt(src.ac_bonus ?? src.acBonus, 10) || 0, -20, 50);

  const condItemMods = evaluateConditionalItemModifiers(src, { isStaticEval: true }, itemsCatalog);
  if (condItemMods.saveBonus) {
    savingThrowBonus += condItemMods.saveBonus;
  }

  const armorItem = equippedBySlot.armor;
  const offHandItem = equippedBySlot.offHand;
  const hasEquippedShield = Boolean(offHandItem && (offHandItem.item_type === 'shield' || offHandItem.armor_data?.armorType === 'shield'));

  const acParts = [];
  let effectiveBaseAC = 10 + effectiveMods.dex;
  let appliedDexAcBonus = 0;
  let minStrengthWarning = null;

  if (acOverride !== null) {
    effectiveBaseAC = acOverride;
    appliedDexAcBonus = 0;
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
        const cap = (aData.maxDexBonus !== null && aData.maxDexBonus !== undefined) ? Number(aData.maxDexBonus) : 2;
        dexContrib = Math.min(effectiveMods.dex, cap);
      } else if (aType === 'heavy') {
        dexContrib = 0;
      }

      appliedDexAcBonus = Math.max(0, dexContrib);
      effectiveBaseAC = aBase + aEnch + dexContrib;
      acParts.push(`${aBase}${aEnch ? (aEnch > 0 ? `+${aEnch}` : `${aEnch}`) : ''} (${armorItem.name})`);
      if (aType !== 'heavy') {
        const dexLabel = (aType === 'medium' && effectiveMods.dex > (aData.maxDexBonus ?? 2))
          ? `DEX maks +${aData.maxDexBonus ?? 2}`
          : 'DEX';
        if (dexContrib !== 0) acParts.push(`${dexContrib >= 0 ? '+' : ''}${dexContrib} (${dexLabel})`);
      }

      if (aData.minStrength && effectiveAbilities.str < aData.minStrength) {
        minStrengthWarning = `"${armorItem.name}" için Min STR ${aData.minStrength} gerekir (Mevcut STR: ${effectiveAbilities.str}).`;
      }
    } else {
      appliedDexAcBonus = Math.max(0, effectiveMods.dex);
      effectiveBaseAC = 10 + effectiveMods.dex;
      acParts.push('10 (Zırhsız)');
      if (effectiveMods.dex !== 0) {
        acParts.push(`${effectiveMods.dex >= 0 ? '+' : ''}${effectiveMods.dex} (DEX)`);
      }
    }

    if (hasEquippedShield) {
      const sBase = Number(offHandItem.armor_data?.baseAC) || 2;
      const sEnch = Number(offHandItem.armor_data?.enchantBonus) || 0;
      const sTotal = sBase + sEnch;
      effectiveBaseAC += sTotal;
      acParts.push(`+${sTotal} (${offHandItem.name})`);
    }

    if (passiveAcBonus !== 0) {
      effectiveBaseAC += passiveAcBonus;
      acParts.push(`${passiveAcBonus > 0 ? '+' : ''}${passiveAcBonus} (Ekipman Bonusu)`);
    }

    if (condItemMods.acBonus !== 0) {
      effectiveBaseAC += condItemMods.acBonus;
      (condItemMods.acParts || []).forEach(p => {
        acParts.push(`${p.amount >= 0 ? '+' : ''}${p.amount} (${p.itemName})`);
      });
    }
  }

  effectiveBaseAC = Math.max(0, effectiveBaseAC);
  const rawConditions = Array.isArray(src.activeEffects)
    ? src.activeEffects
    : (Array.isArray(src.active_conditions) ? src.active_conditions : []);
  const condAc = rawConditions.length > 0
    ? computeConditionACModifier({ ...src, dexMod: effectiveMods.dex, appliedDexAcBonus }, rawConditions)
    : { acModifier: 0, disabledDexAc: 0, sources: [] };
  const effectiveAC = Math.max(0, effectiveBaseAC + entityAcBonus + condAc.acModifier);
  if (entityAcBonus !== 0) {
    acParts.push(`${entityAcBonus > 0 ? '+' : ''}${entityAcBonus} (Efekt/Ek Bonus)`);
  }
  if (condAc.sources.length > 0) {
    condAc.sources.forEach(s => {
      acParts.push(`${s.amount >= 0 ? '+' : ''}${s.amount} (${s.label})`);
    });
  }

  const acBreakdown = `AC ${effectiveAC} = ${acParts.join(' ')}`;

  const saveProfs = normalizeSavingThrowProficiencies(src.saving_throw_proficiencies ?? src.savingThrowProficiencies ?? []);
  const effectiveSavingThrows = {};
  ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'].forEach(upKey => {
    const low = upKey.toLowerCase();
    const isProf = saveProfs.includes(upKey);
    effectiveSavingThrows[upKey] = effectiveMods[low] + (isProf ? profBonus : 0) + savingThrowBonus;
  });

  const baseSpeed = clampNumber(parseInt(src.speed, 10) || 30, 0, 300);
  const effectiveSpeed = Math.max(0, baseSpeed + speedBonus);

  const baseVision = normalizeVisionRange(src.vision_range ?? src.visionRange ?? src.stats?.visionRange, 6);
  const effectiveVisionRange = clampNumber(baseVision + visionRangeBonus, 1, 60);

  const baseRes = normalizeDamageTypeList(src.resistances ?? src.stats?.resistances ?? []);
  const effectiveResistances = Array.from(new Set([...baseRes, ...itemResistances]));
  const effectiveVulnerabilities = normalizeDamageTypeList(src.vulnerabilities ?? src.stats?.vulnerabilities ?? []);
  const effectiveImmunities = normalizeDamageTypeList(src.immunities ?? src.stats?.immunities ?? []);

  const mainWeapon = equippedBySlot.mainHand?.item_type === 'weapon' ? equippedBySlot.mainHand : null;
  const offWeapon = equippedBySlot.offHand?.item_type === 'weapon' ? equippedBySlot.offHand : null;
  const rangedWeapon = equippedBySlot.ranged?.item_type === 'weapon' ? equippedBySlot.ranged : null;
  const isVersatileTwoHanded = Boolean(
    mainWeapon &&
    mainWeapon.weapon_data?.properties?.includes('versatile') &&
    mainWeapon.weapon_data?.versatileDice &&
    !equippedBySlot.offHand
  );

  const hasEquippedArmorOrShieldOrItem = Boolean(
    armorItem || hasEquippedShield || passiveAcBonus !== 0 || condItemMods.acBonus !== 0 || Object.values(itemAbilityBonuses).some(v => v !== 0)
  );

  return {
    baseAbilities: {
      str: baseSix.str, dex: baseSix.dex, con: baseSix.con,
      int: baseSix.int, wis: baseSix.wis, cha: baseSix.cha
    },
    itemAbilityBonuses,
    effectiveAbilities,
    effectiveMods,
    proficiencyBonus: profBonus,
    acOverride,
    appliedDexAcBonus,
    conditionAcModifier: condAc.acModifier,
    hasEquippedArmorOrShieldOrItem,
    effectiveBaseAC,
    effectiveAC,
    acBreakdown,
    acParts,
    passiveAcBonus,
    savingThrowBonus,
    spellSaveDcBonus: condItemMods.spellSaveDcBonus || 0,
    critThresholdReduction: condItemMods.critThresholdReduction || 0,
    conditionalItemEffects: condItemMods,
    effectiveSavingThrows,
    effectiveSpeed,
    effectiveVisionRange,
    effectiveResistances,
    effectiveVulnerabilities,
    effectiveImmunities,
    stealthDisadvantage,
    minStrengthWarning,
    equippedBySlot,
    equippedWeapons: {
      mainHand: mainWeapon,
      offHand: offWeapon,
      ranged: rangedWeapon,
      isVersatileTwoHanded
    }
  };
}

function normalizeUsedWeaponActions(raw) {
  if (!Array.isArray(raw)) return [];
  return Array.from(new Set(
    raw.map(k => String(k || '').trim().toLowerCase()).filter(k => Boolean(WEAPON_ACTIONS_REGISTRY[k]))
  ));
}

function getWeaponEmojiBySubtype(w = {}) {
  const sub = String(w.weaponSubtype || '').toLowerCase();
  if (w.category === 'ranged' || sub.includes('bow')) return '🏹';
  if (sub === 'dagger' || sub === 'rapier' || sub === 'shortsword') return '🗡️';
  if (sub.includes('axe') || sub === 'halberd') return '🪓';
  if (sub === 'quarterstaff') return '🪄';
  if (sub === 'mace' || sub === 'warhammer' || sub === 'maul') return '🔨';
  if (sub === 'spear') return '🔱';
  return '⚔️';
}

function formatDamageTypeTrSimple(t = 'slashing') {
  const map = {
    slashing: 'Kesici',
    piercing: 'Delici',
    bludgeoning: 'Ezici',
    fire: 'Ateş',
    cold: 'Buz',
    lightning: 'Yıldırım',
    thunder: 'Gök Gürült.',
    acid: 'Asit',
    poison: 'Zehir',
    necrotic: 'Nekrotik',
    radiant: 'Işıltı',
    force: 'Kuvvet',
    psychic: 'Psişik'
  };
  return map[String(t || 'slashing').toLowerCase()] || String(t || 'slashing');
}

/**
 * Kuşanılan silahlara göre otomatik BG3 combat barı aksiyonları + silah yetenekleri üretir.
 * @param {object} entity Karakter, NPC veya combatant verisi
 * @param {Array} itemsCatalog Merkezi bg3_items listesi
 * @returns {Array<object>} Preset uyumlu otomatik silah aksiyonları listesi
 */
function generateWeaponCombatActions(entity = {}, itemsCatalog = []) {
  const src = (entity && typeof entity === 'object') ? entity : {};
  const eff = calculateEffectiveStats(src, itemsCatalog);
  const mods = eff.effectiveMods || { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };
  const profBonus = eff.proficiencyBonus || getProficiencyBonus(src.level || 1);
  const equipped = eff.equippedBySlot || {};
  const usedSet = new Set(normalizeUsedWeaponActions(src.used_weapon_actions ?? src.usedWeaponActions));

  const mainItem = equipped.mainHand?.item_type === 'weapon' ? equipped.mainHand : null;
  const offItem = equipped.offHand?.item_type === 'weapon' ? equipped.offHand : null;
  const rangedItem = equipped.ranged?.item_type === 'weapon' ? equipped.ranged : null;

  function pickWeaponStat(w, isThrown = false) {
    if (!isThrown && w.category === 'ranged') {
      return { stat: 'DEX', mod: mods.dex, reason: 'Menzilli (DEX)' };
    }
    const props = Array.isArray(w.properties) ? w.properties : [];
    if (props.includes('finesse')) {
      if (mods.dex >= mods.str) return { stat: 'DEX', mod: mods.dex, reason: 'Finesse (DEX)' };
      return { stat: 'STR', mod: mods.str, reason: 'Finesse (STR)' };
    }
    return { stat: 'STR', mod: mods.str, reason: isThrown ? 'Fırlatma (STR)' : 'Yakın (STR)' };
  }

  function formatSignedLocal(n) {
    const num = Number(n) || 0;
    return num >= 0 ? `+${num}` : `${num}`;
  }

  function buildPoolsFromWeapon(w, { diceStr, dmgBonus, dmgType, ignoreExtra = false } = {}) {
    const parsed = parseDiceFormula(diceStr || '1d6');
    const physPool = {
      dice: parsed.dice || {},
      bonus: (Number(dmgBonus) || 0) + (Number(parsed.bonus) || 0),
      damageType: dmgType || w.damageType || 'slashing'
    };
    const extra = !ignoreExtra && Array.isArray(w.extraDamage) ? w.extraDamage : [];
    const buildElem = (ex) => {
      if (!ex || (!ex.dice && !ex.bonus)) return { dice: {}, bonus: 0, damageType: 'fire' };
      const pe = parseDiceFormula(ex.dice || '');
      return {
        dice: pe.dice || {},
        bonus: (Number(pe.bonus) || 0) + (Number(ex.bonus) || 0),
        damageType: ex.type || 'fire'
      };
    };
    return {
      phys: physPool,
      elem1: buildElem(extra[0]),
      elem2: buildElem(extra[1])
    };
  }

  function buildDamageFormulaText(pools, versatileNote = '') {
    const parts = [];
    if (pools.phys) {
      const dicePart = formatDiceFormula(pools.phys.dice, pools.phys.bonus) || '0';
      const noteSuffix = versatileNote ? ` (${versatileNote})` : '';
      parts.push(`${dicePart} ${formatDamageTypeTrSimple(pools.phys.damageType)}${noteSuffix}`);
    }
    if (pools.elem1 && (Object.keys(pools.elem1.dice || {}).length > 0 || pools.elem1.bonus)) {
      parts.push(`${formatDiceFormula(pools.elem1.dice, pools.elem1.bonus)} ${formatDamageTypeTrSimple(pools.elem1.damageType)}`);
    }
    if (pools.elem2 && (Object.keys(pools.elem2.dice || {}).length > 0 || pools.elem2.bonus)) {
      parts.push(`${formatDiceFormula(pools.elem2.dice, pools.elem2.bonus)} ${formatDamageTypeTrSimple(pools.elem2.damageType)}`);
    }
    return parts.join(' + ');
  }

  function buildActionObject({
    id, name, slot, item, weaponData, statPick, isOffHandAttack = false, isThrown = false,
    isVersatileActive = false, diceStr, dmgBonus, dmgType, ignoreExtra = false,
    actionCost = 'action', deliveryType = 'melee', targetType = 'single', aoeShape = 'circle',
    aoeRadius = 1, maxTargets = 1, excludeAttacker = false, damageMultiplier = 1,
    rangeNormal = 1, rangeLong = 1, weaponActionKey = null, onHitSave = null, iconEmoji = null, description = ''
  }) {
    const w = weaponData || {};
    const normCost = normalizeActionCost(actionCost);
    const enchant = Number(w.enchantBonus) || 0;
    const attackBonusTotal = statPick.mod + profBonus + enchant;
    const pools = buildPoolsFromWeapon(w, {
      diceStr,
      dmgBonus,
      dmgType,
      ignoreExtra
    });
    const dmgText = buildDamageFormulaText(
      pools,
      isVersatileActive ? 'İki Elli / Versatile Aktif' : (isOffHandAttack ? 'Yan El • Stat Mod Hasara Eklenmez' : '')
    );
    const props = Array.isArray(w.properties) ? [...w.properties] : [];
    const slotLabelMap = {
      mainHand: 'Ana El',
      offHand: 'Yan El',
      ranged: 'Menzilli',
      unarmed: 'Silahsız'
    };
    const isCooldown = Boolean(weaponActionKey && usedSet.has(weaponActionKey));
    const saveDcVal = onHitSave ? (8 + profBonus + statPick.mod) : null;
    const resolvedOnHitSave = onHitSave ? { ...onHitSave, dc: saveDcVal } : null;
    const rangeText = deliveryType === 'projectile'
      ? `${rangeNormal} / ${rangeLong} Kare${rangeLong > rangeNormal ? ` (${rangeNormal}+ Kare Disadvantage)` : ''}`
      : (targetType === 'aoe'
        ? `Koni ${aoeRadius} Kare (Maks ${maxTargets} Hedef)`
        : `${rangeNormal} Kare${props.includes('reach') ? ' (Reach)' : ''}`);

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
      iconEmoji: iconEmoji || getWeaponEmojiBySubtype(w),
      actionCost: normCost,
      isOffHandAttack,
      isThrown,
      isVersatileActive,
      damageMultiplier,
      onHitSave: resolvedOnHitSave,
      isOnCooldown: isCooldown,
      weaponProperties: props,
      bg3TooltipMeta: {
        weaponName: item?.name || name,
        rarity: item?.rarity || 'common',
        slotLabel: slotLabelMap[slot] || slot,
        actionCostLabel: getActionCostLabel(normCost),
        statLabel: `${statPick.stat} (${formatSignedLocal(statPick.mod)}) • ${statPick.reason}`,
        attackBonus: attackBonusTotal,
        attackBonusText: `${formatSignedLocal(attackBonusTotal)} İsabet (1d20 + ${statPick.stat}${profBonus ? ` + Prof +${profBonus}` : ''}${enchant ? ` + Büyü +${enchant}` : ''})`,
        damageFormulaText: dmgText,
        rangeText,
        properties: props,
        saveDcText: resolvedOnHitSave ? `${resolvedOnHitSave.stat} Save DC ${saveDcVal} -> ${resolvedOnHitSave.effectName}` : null,
        cooldownText: weaponActionKey ? (isCooldown ? '🔒 Kullanıldı (Kısa Dinlenme Gerekli)' : '⏳ Kısa Dinlenme Başına 1 Kez') : null
      }
    };
  }

  const actions = [];
  const abilityQueue = [];

  // 1. ANA EL (mainHand) veya SİLAHSIZ SALDIRI (Unarmed Strike)
  if (mainItem && mainItem.weapon_data) {
    const w = mainItem.weapon_data;
    const props = Array.isArray(w.properties) ? w.properties : [];
    const statPick = pickWeaponStat(w, false);
    const enchant = Number(w.enchantBonus) || 0;
    const isVersatileActive = Boolean(props.includes('versatile') && w.versatileDice && !equipped.offHand);
    const activeDice = isVersatileActive ? w.versatileDice : (w.damageDice || '1d8');
    const hasReach = props.includes('reach');
    const meleeRange = hasReach ? 2 : Math.max(1, Number(w.rangeNormal) || 1);

    actions.push(buildActionObject({
      id: 'bg3_auto_mainhand',
      name: mainItem.name,
      slot: 'mainHand',
      item: mainItem,
      weaponData: w,
      statPick,
      isVersatileActive,
      diceStr: activeDice,
      dmgBonus: statPick.mod + enchant,
      dmgType: w.damageType || 'slashing',
      actionCost: 'action',
      deliveryType: w.category === 'ranged' ? 'projectile' : 'melee',
      rangeNormal: meleeRange,
      rangeLong: w.category === 'ranged' ? Math.max(meleeRange, Number(w.rangeLong) || 16) : meleeRange,
      description: `${mainItem.name} ile ana el saldırısı.${isVersatileActive ? ' (İki elli Versatile zarı aktif!)' : ''}`
    }));

    if (props.includes('thrown')) {
      const tNorm = Number(w.rangeNormal) > 1 ? Number(w.rangeNormal) : 4;
      const tLong = Number(w.rangeLong) > tNorm ? Number(w.rangeLong) : Math.max(tNorm * 3, 12);
      const thrownPick = pickWeaponStat(w, true);
      actions.push(buildActionObject({
        id: 'bg3_auto_throw_main',
        name: `Fırlat: ${mainItem.name}`,
        slot: 'mainHand',
        item: mainItem,
        weaponData: w,
        statPick: thrownPick,
        isThrown: true,
        diceStr: w.damageDice || '1d4',
        dmgBonus: thrownPick.mod + (Number(w.enchantBonus) || 0),
        dmgType: w.damageType || 'piercing',
        actionCost: 'action',
        deliveryType: 'projectile',
        rangeNormal: tNorm,
        rangeLong: tLong,
        iconEmoji: '🎯',
        description: `${mainItem.name} silahını hedefe fırlat (${tNorm}/${tLong} Kare).`
      }));
    }

    (Array.isArray(w.weaponActions) ? w.weaponActions : []).forEach(ak => {
      abilityQueue.push({ actionKey: ak, slot: 'mainHand', item: mainItem, w, statPick, isVersatileActive, hasReach, meleeRange });
    });
  } else {
    const unarmedDmgBonus = Math.max(0, 1 + mods.str);
    const unarmedStat = { stat: 'STR', mod: mods.str, reason: 'Silahsız (STR)' };
    actions.push({
      id: 'bg3_auto_unarmed',
      name: 'Silahsız Saldırı (Unarmed Strike)',
      englishName: 'Unarmed Strike',
      description: `Yakın dövüşte yumruk/tekme ile 1 + STR (${unarmedDmgBonus}) Ezici hasar verir.`,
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
      statReason: unarmedStat.reason,
      enchantBonus: 0,
      proficiencyBonus: profBonus,
      attackBonusTotal: mods.str + profBonus,
      physicalDamageType: 'bludgeoning',
      dicePools: {
        phys: { dice: {}, bonus: unarmedDmgBonus, damageType: 'bludgeoning' },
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
      weaponName: 'Silahsız Saldırı',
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
        weaponName: 'Silahsız Saldırı (Unarmed Strike)',
        rarity: 'common',
        slotLabel: 'Silahsız',
        actionCostLabel: 'Aksiyon',
        statLabel: `STR (${formatSignedLocal(mods.str)})`,
        attackBonus: mods.str + profBonus,
        attackBonusText: `${formatSignedLocal(mods.str + profBonus)} İsabet`,
        damageFormulaText: `${unarmedDmgBonus} Ezici (1 + STR ${formatSignedLocal(mods.str)})`,
        rangeText: '1 Kare',
        properties: [],
        saveDcText: null,
        cooldownText: null
      }
    });
  }

  // 2. YAN EL SİLAHI (offHand — kalkan değilse)
  if (offItem && offItem.weapon_data) {
    const w = offItem.weapon_data;
    const props = Array.isArray(w.properties) ? w.properties : [];
    const statPick = pickWeaponStat(w, false);
    const enchant = Number(w.enchantBonus) || 0;
    // BG3 / 5e: Yan el saldırısında pozitif stat modifier hasara eklenmez (negatifse düşülür).
    const offHandDmgBonus = Math.min(0, statPick.mod) + enchant;
    const hasReach = props.includes('reach');
    const meleeRange = hasReach ? 2 : Math.max(1, Number(w.rangeNormal) || 1);

    actions.push(buildActionObject({
      id: 'bg3_auto_offhand',
      name: `Yan El: ${offItem.name}`,
      slot: 'offHand',
      item: offItem,
      weaponData: w,
      statPick,
      isOffHandAttack: true,
      diceStr: w.damageDice || '1d4',
      dmgBonus: offHandDmgBonus,
      dmgType: w.damageType || 'piercing',
      actionCost: 'bonus_action',
      deliveryType: 'melee',
      rangeNormal: meleeRange,
      rangeLong: meleeRange,
      description: `Bonus Aksiyon ile yan el saldırısı. Hasara pozitif stat modifier eklenmez (${enchant ? `+${enchant} Büyü` : 'sadece zar'}).`
    }));

    if (props.includes('thrown')) {
      const tNorm = Number(w.rangeNormal) > 1 ? Number(w.rangeNormal) : 4;
      const tLong = Number(w.rangeLong) > tNorm ? Number(w.rangeLong) : Math.max(tNorm * 3, 12);
      const thrownPick = pickWeaponStat(w, true);
      actions.push(buildActionObject({
        id: 'bg3_auto_throw_off',
        name: `Yan El Fırlat: ${offItem.name}`,
        slot: 'offHand',
        item: offItem,
        weaponData: w,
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
        description: `Bonus Aksiyon ile yan el silahını fırlat (${tNorm}/${tLong} Kare).`
      }));
    }

    (Array.isArray(w.weaponActions) ? w.weaponActions : []).forEach(ak => {
      abilityQueue.push({ actionKey: ak, slot: 'offHand', item: offItem, w, statPick, isVersatileActive: false, hasReach, meleeRange });
    });
  }

  // 3. MENZİLLİ SİLAH (ranged — yakın dövüşten bağımsız olarak eklenir)
  if (rangedItem && rangedItem.weapon_data) {
    const w = rangedItem.weapon_data;
    const props = Array.isArray(w.properties) ? w.properties : [];
    const statPick = pickWeaponStat({ ...w, category: 'ranged' }, false);
    const enchant = Number(w.enchantBonus) || 0;
    const rNorm = Math.max(1, Number(w.rangeNormal) || 16);
    const rLong = Math.max(rNorm, Number(w.rangeLong) || 64);

    actions.push(buildActionObject({
      id: 'bg3_auto_ranged',
      name: rangedItem.name,
      slot: 'ranged',
      item: rangedItem,
      weaponData: w,
      statPick,
      diceStr: w.damageDice || '1d6',
      dmgBonus: statPick.mod + enchant,
      dmgType: w.damageType || 'piercing',
      actionCost: 'action',
      deliveryType: 'projectile',
      rangeNormal: rNorm,
      rangeLong: rLong,
      iconEmoji: '🏹',
      description: `${rangedItem.name} ile menzilli atış (${rNorm}/${rLong} Kare, DEX).`
    }));

    (Array.isArray(w.weaponActions) ? w.weaponActions : []).forEach(ak => {
      abilityQueue.push({ actionKey: ak, slot: 'ranged', item: rangedItem, w, statPick, isVersatileActive: false, hasReach: false, meleeRange: rNorm, rangeLong: rLong });
    });
  }

  // 4. BG3 SİLAH YETENEKLERİ (WEAPON ACTIONS)
  const seenAbilityKeys = new Set();
  abilityQueue.forEach(({ actionKey, slot, item, w, statPick, isVersatileActive, hasReach, meleeRange, rangeLong }) => {
    const regDef = WEAPON_ACTIONS_REGISTRY[actionKey];
    if (!regDef || seenAbilityKeys.has(actionKey)) return;
    seenAbilityKeys.add(actionKey);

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

    actions.push(buildActionObject({
      id: `bg3_wa_${actionKey}_${slot}`,
      name: regDef.name,
      slot,
      item,
      weaponData: w,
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

/**
 * `public.bg3_characters` satırını BG3 + legacy istemci uyumlu formata dönüştürür.
 */
function normalizeBg3CharacterRecord(raw = {}, itemsCatalog = []) {
  const src = (raw && typeof raw === 'object') ? raw : {};
  const level = clampNumber(parseInt(src.level, 10) || 1, 1, 20);
  const six = extractSixStats(src);
  const maxHp = clampNumber(parseInt(src.max_hp ?? src.hp_max ?? src.maxHp, 10) || 10, 1, 99999);
  const rawCurHp = src.current_hp ?? src.hp_current ?? src.currentHp ?? maxHp;
  const currentHp = clampNumber(parseInt(rawCurHp, 10) || 0, 0, 99999);
  const tempHp = clampNumber(parseInt(src.temp_hp ?? src.tempHp, 10) || 0, 0, 99999);
  const rawAc = clampNumber(parseInt(src.ac, 10) || 10, 0, 50);
  const acBonus = clampNumber(parseInt(src.ac_bonus ?? src.acBonus, 10) || 0, -20, 50);
  const speed = clampNumber(parseInt(src.speed, 10) || 30, 0, 300);
  const initBonus = clampNumber(parseInt(src.initiative_bonus ?? src.initiativeBonus, 10) || 0, -20, 50);
  const visionRange = normalizeVisionRange(src.vision_range ?? src.visionRange ?? src.stats?.visionRange, 6);

  const acOverride = normalizeAcOverride(src.ac_override ?? src.acOverride);
  const inventory = normalizeBg3Inventory(src.inventory);
  const equipment = normalizeBg3Equipment(src.equipment);

  const rawSizeInput = src.token_size ?? src.size ?? 1;
  const { cells: tokenCells, pixels: tokenPx } = normalizeTokenSizeCells(rawSizeInput, 50);
  const explicitPx = (src.size && Number(src.size) > 10) ? clampNumber(Number(src.size), 20, 500) : tokenPx;

  const savingThrows = normalizeSavingThrowProficiencies(
    src.saving_throw_proficiencies ?? src.savingThrowProficiencies ?? src.stats?.savingThrowProficiencies ?? []
  );
  const skillProfs = Array.isArray(src.skill_proficiencies ?? src.skillProficiencies)
    ? (src.skill_proficiencies ?? src.skillProficiencies)
    : [];
  const resistances = normalizeDamageTypeList(src.resistances ?? src.stats?.resistances ?? []);
  const vulnerabilities = normalizeDamageTypeList(src.vulnerabilities ?? src.stats?.vulnerabilities ?? []);
  const immunities = normalizeDamageTypeList(src.immunities ?? src.stats?.immunities ?? []);
  const spellcastingAbility = normalizeSpellcastingAbility(src.spellcasting_ability ?? src.spellcastingAbility);
  const spellSlots = normalizeBg3SpellSlots(src.spell_slots ?? src.spellSlots);
  const presets = normalizePresetsList(src.presets ?? src.assigned_attacks ?? src.assignedAttacks ?? src.stats?.assignedAttacks ?? []);

  const effStats = calculateEffectiveStats({
    ...src,
    ...six,
    level,
    ac_bonus: acBonus,
    ac_override: acOverride,
    speed,
    vision_range: visionRange,
    saving_throw_proficiencies: savingThrows,
    resistances,
    vulnerabilities,
    immunities,
    inventory,
    equipment
  }, itemsCatalog);

  const ac = (acOverride !== null || effStats.hasEquippedArmorOrShieldOrItem)
    ? effStats.effectiveBaseAC
    : rawAc;

  const profBonus = getProficiencyBonus(level);
  const spellStatKey = spellcastingAbility ? spellcastingAbility.toLowerCase() : null;
  const spellStatScore = spellStatKey ? (effStats.effectiveAbilities[spellStatKey] ?? 10) : 10;

  const statsMerged = {
    ...(src.stats && typeof src.stats === 'object' ? src.stats : {}),
    ...six,
    visionRange: effStats.effectiveVisionRange,
    assignedAttacks: presets
  };

  return {
    id: src.id || null,
    user_id: src.user_id || src.owner_id || null,
    owner_id: src.owner_id || src.user_id || null,
    name: String(src.name || 'Kahraman').trim().slice(0, 80) || 'Kahraman',
    avatar_url: src.avatar_url || src.imgUrl || null,
    color: src.color || '#3498db',
    race: String(src.race || 'Human').trim().slice(0, 50) || 'Human',
    class_name: String(src.class_name ?? src.className ?? 'Fighter').trim().slice(0, 50) || 'Fighter',
    level,
    token_size: tokenCells,
    size: explicitPx,
    str: six.str,
    dex: six.dex,
    con: six.con,
    int: six.int,
    wis: six.wis,
    cha: six.cha,
    stats: statsMerged,
    max_hp: maxHp,
    current_hp: currentHp,
    hp_max: maxHp,
    hp_current: currentHp,
    temp_hp: tempHp,
    tempHp,
    ac,
    ac_override: acOverride,
    acOverride,
    ac_bonus: acBonus,
    acBreakdown: effStats.acBreakdown,
    speed,
    effectiveSpeed: effStats.effectiveSpeed,
    can_fly: Boolean(src.can_fly ?? src.canFly),
    canFly: Boolean(src.can_fly ?? src.canFly),
    fly_speed: parseBoundedInt(src.fly_speed ?? src.flySpeed, 0, 300, 0),
    flySpeed: parseBoundedInt(src.fly_speed ?? src.flySpeed, 0, 300, 0),
    can_hover: Boolean(src.can_hover ?? src.canHover),
    canHover: Boolean(src.can_hover ?? src.canHover),
    initiative_bonus: initBonus,
    initiativeBonus: initBonus,
    vision_range: visionRange,
    visionRange,
    effectiveVisionRange: effStats.effectiveVisionRange,
    saving_throw_proficiencies: savingThrows,
    savingThrowProficiencies: savingThrows,
    skill_proficiencies: skillProfs,
    skillProficiencies: skillProfs,
    resistances,
    effectiveResistances: effStats.effectiveResistances,
    vulnerabilities,
    immunities,
    spellcasting_ability: spellcastingAbility,
    spellcastingAbility,
    spell_slots: spellSlots,
    presets,
    assignedAttacks: presets,
    inventory,
    equipment,
    used_weapon_actions: normalizeUsedWeaponActions(src.used_weapon_actions ?? src.usedWeaponActions),
    item_ability_uses: normalizeItemAbilityUses(src.item_ability_uses ?? src.itemAbilityUses),
    itemAbilityUses: normalizeItemAbilityUses(src.item_ability_uses ?? src.itemAbilityUses),
    max_actions: parseBoundedInt(src.max_actions ?? src.maxActions, 0, 10, 1),
    maxActions: parseBoundedInt(src.max_actions ?? src.maxActions, 0, 10, 1),
    max_bonus_actions: parseBoundedInt(src.max_bonus_actions ?? src.maxBonusActions, 0, 10, 1),
    maxBonusActions: parseBoundedInt(src.max_bonus_actions ?? src.maxBonusActions, 0, 10, 1),
    max_reactions: parseBoundedInt(src.max_reactions ?? src.maxReactions, 0, 10, 1),
    maxReactions: parseBoundedInt(src.max_reactions ?? src.maxReactions, 0, 10, 1),
    extra_attacks: parseBoundedInt(src.extra_attacks ?? src.extraAttacks, 1, 10, 1),
    extraAttacks: parseBoundedInt(src.extra_attacks ?? src.extraAttacks, 1, 10, 1),
    common_action_overrides: normalizeCommonActionOverrides(src.common_action_overrides ?? src.commonActionOverrides),
    commonActionOverrides: normalizeCommonActionOverrides(src.common_action_overrides ?? src.commonActionOverrides),
    active_conditions: normalizeActiveConditions(src.active_conditions ?? src.activeEffects),
    activeEffects: normalizeActiveConditions(src.active_conditions ?? src.activeEffects),
    concentration: normalizeConcentrationState(src.concentration),
    uses_death_saves: shouldUseDeathSaves(src, false),
    usesDeathSaves: shouldUseDeathSaves(src, false),
    death_saves: normalizeDeathSaves(src.death_saves ?? src.deathSaves, currentHp, shouldUseDeathSaves(src, false)),
    deathSaves: normalizeDeathSaves(src.death_saves ?? src.deathSaves, currentHp, shouldUseDeathSaves(src, false)),
    max_short_rests: parseBoundedInt(src.max_short_rests ?? src.maxShortRests, 0, 10, 2),
    maxShortRests: parseBoundedInt(src.max_short_rests ?? src.maxShortRests, 0, 10, 2),
    short_rests_remaining: parseBoundedInt(src.short_rests_remaining ?? src.shortRestsRemaining, 0, 10, parseBoundedInt(src.max_short_rests ?? src.maxShortRests, 0, 10, 2)),
    shortRestsRemaining: parseBoundedInt(src.short_rests_remaining ?? src.shortRestsRemaining, 0, 10, parseBoundedInt(src.max_short_rests ?? src.maxShortRests, 0, 10, 2)),
    reaction_preferences: normalizeReactionPreferences(src.reaction_preferences ?? src.reactionPreferences, false),
    reactionPreferences: normalizeReactionPreferences(src.reaction_preferences ?? src.reactionPreferences, false),
    effectiveStats: effStats,
    equippedWeapons: effStats.equippedWeapons,
    corruption: clampNumber(parseInt(src.corruption, 10) || 0, 0, 100),
    darkness: clampNumber(parseInt(src.darkness, 10) || 0, 0, 99999),
    max_darkness: clampNumber(parseInt(src.max_darkness ?? src.maxDarkness, 10) || 100, 1, 99999),
    proficiencyBonus: profBonus,
    initiativeMod: getBg3InitiativeModifier({ dex: effStats.effectiveAbilities.dex, initiativeBonus: initBonus }),
    spellSaveDC: spellcastingAbility ? (getBg3SpellSaveDC({ spellStatScore, level }) + (effStats.spellSaveDcBonus || 0)) : null,
    spellAttackBonus: spellcastingAbility ? getBg3AttackBonus({ statScore: spellStatScore, level, proficient: true }) : null,
    created_at: src.created_at || null,
    updated_at: src.updated_at || null
  };
}

/**
 * `public.bg3_characters` tablosuna insert/update için geçerli sütun payload'ı üretir.
 */
function buildBg3CharacterDbPayload(raw = {}, { isUpdate = false, itemsCatalog = [] } = {}) {
  const src = (raw && typeof raw === 'object') ? raw : {};

  if (!isUpdate) {
    const norm = normalizeBg3CharacterRecord(src, itemsCatalog);
    return {
      user_id: norm.user_id,
      owner_id: norm.owner_id || norm.user_id,
      name: norm.name,
      avatar_url: norm.avatar_url || null,
      color: norm.color,
      race: norm.race,
      class_name: norm.class_name,
      level: norm.level,
      token_size: norm.token_size,
      str: norm.str,
      dex: norm.dex,
      con: norm.con,
      int: norm.int,
      wis: norm.wis,
      cha: norm.cha,
      stats: norm.stats,
      max_hp: norm.max_hp,
      current_hp: norm.current_hp,
      temp_hp: norm.temp_hp,
      ac: norm.ac,
      ac_override: norm.ac_override,
      ac_bonus: norm.ac_bonus,
      speed: norm.speed,
      can_fly: Boolean(norm.can_fly),
      fly_speed: parseBoundedInt(norm.fly_speed, 0, 300, 0),
      can_hover: Boolean(norm.can_hover),
      initiative_bonus: norm.initiative_bonus,
      vision_range: norm.vision_range,
      saving_throw_proficiencies: norm.saving_throw_proficiencies,
      skill_proficiencies: norm.skill_proficiencies,
      resistances: norm.resistances,
      vulnerabilities: norm.vulnerabilities,
      immunities: norm.immunities,
      spellcasting_ability: norm.spellcasting_ability,
      spell_slots: toBg3SpellSlotsDbJson(norm.spell_slots),
      presets: norm.presets,
      inventory: norm.inventory,
      equipment: norm.equipment,
      used_weapon_actions: norm.used_weapon_actions || [],
      item_ability_uses: norm.item_ability_uses || {},
      max_actions: norm.max_actions,
      max_bonus_actions: norm.max_bonus_actions,
      max_reactions: norm.max_reactions,
      extra_attacks: norm.extra_attacks,
      common_action_overrides: norm.common_action_overrides || {},
      active_conditions: norm.active_conditions || [],
      concentration: norm.concentration || null,
      death_saves: norm.death_saves,
      uses_death_saves: norm.uses_death_saves,
      short_rests_remaining: norm.short_rests_remaining,
      max_short_rests: norm.max_short_rests,
      reaction_preferences: norm.reaction_preferences,
      corruption: norm.corruption,
      darkness: norm.darkness,
      max_darkness: norm.max_darkness
    };
  }

  const out = {};
  if (src.name !== undefined) out.name = String(src.name || 'Kahraman').trim().slice(0, 80) || 'Kahraman';
  if (src.avatar_url !== undefined || src.imgUrl !== undefined) out.avatar_url = (src.avatar_url ?? src.imgUrl) || null;
  if (src.color !== undefined) out.color = String(src.color || '#3498db').slice(0, 20);
  if (src.race !== undefined) out.race = String(src.race || 'Human').trim().slice(0, 50);
  if (src.class_name !== undefined || src.className !== undefined) {
    out.class_name = String(src.class_name ?? src.className ?? 'Fighter').trim().slice(0, 50);
  }
  if (src.level !== undefined) out.level = clampNumber(parseInt(src.level, 10) || 1, 1, 20);

  if (src.token_size !== undefined || src.size !== undefined) {
    out.token_size = normalizeTokenSizeCells(src.token_size ?? src.size, 50).cells;
  }

  const hasAnyStat = ['str', 'dex', 'con', 'int', 'wis', 'cha', 'chr'].some(k => src[k] !== undefined || src.stats?.[k] !== undefined);
  if (hasAnyStat || src.stats !== undefined) {
    const six = extractSixStats(src);
    out.str = six.str;
    out.dex = six.dex;
    out.con = six.con;
    out.int = six.int;
    out.wis = six.wis;
    out.cha = six.cha;
    out.stats = { ...(src.stats && typeof src.stats === 'object' ? src.stats : {}), ...six };
  }

  if (src.max_hp !== undefined || src.hp_max !== undefined || src.maxHp !== undefined) {
    out.max_hp = clampNumber(parseInt(src.max_hp ?? src.hp_max ?? src.maxHp, 10) || 1, 1, 99999);
  }
  if (src.current_hp !== undefined || src.hp_current !== undefined || src.currentHp !== undefined) {
    out.current_hp = clampNumber(parseInt(src.current_hp ?? src.hp_current ?? src.currentHp, 10) || 0, 0, 99999);
  }
  if (src.temp_hp !== undefined || src.tempHp !== undefined) {
    out.temp_hp = clampNumber(parseInt(src.temp_hp ?? src.tempHp, 10) || 0, 0, 99999);
  }
  if (src.ac !== undefined) out.ac = clampNumber(parseInt(src.ac, 10) || 10, 0, 50);
  if (src.ac_override !== undefined || src.acOverride !== undefined) {
    out.ac_override = normalizeAcOverride(src.ac_override ?? src.acOverride);
  }
  if (src.ac_bonus !== undefined || src.acBonus !== undefined) {
    out.ac_bonus = clampNumber(parseInt(src.ac_bonus ?? src.acBonus, 10) || 0, -20, 50);
  }
  if (src.speed !== undefined) out.speed = clampNumber(parseInt(src.speed, 10) || 30, 0, 300);
  if (src.initiative_bonus !== undefined || src.initiativeBonus !== undefined) {
    out.initiative_bonus = clampNumber(parseInt(src.initiative_bonus ?? src.initiativeBonus, 10) || 0, -20, 50);
  }
  if (src.vision_range !== undefined || src.visionRange !== undefined) {
    out.vision_range = normalizeVisionRange(src.vision_range ?? src.visionRange, 6);
  }
  if (src.saving_throw_proficiencies !== undefined || src.savingThrowProficiencies !== undefined) {
    out.saving_throw_proficiencies = normalizeSavingThrowProficiencies(src.saving_throw_proficiencies ?? src.savingThrowProficiencies);
  }
  if (src.skill_proficiencies !== undefined || src.skillProficiencies !== undefined) {
    out.skill_proficiencies = Array.isArray(src.skill_proficiencies ?? src.skillProficiencies) ? (src.skill_proficiencies ?? src.skillProficiencies) : [];
  }
  if (src.resistances !== undefined) out.resistances = normalizeDamageTypeList(src.resistances);
  if (src.vulnerabilities !== undefined) out.vulnerabilities = normalizeDamageTypeList(src.vulnerabilities);
  if (src.immunities !== undefined) out.immunities = normalizeDamageTypeList(src.immunities);
  if (src.spellcasting_ability !== undefined || src.spellcastingAbility !== undefined) {
    out.spellcasting_ability = normalizeSpellcastingAbility(src.spellcasting_ability ?? src.spellcastingAbility);
  }
  if (src.spell_slots !== undefined || src.spellSlots !== undefined) {
    out.spell_slots = toBg3SpellSlotsDbJson(src.spell_slots ?? src.spellSlots);
  }
  if (src.presets !== undefined || src.assignedAttacks !== undefined || src.assigned_attacks !== undefined) {
    out.presets = normalizePresetsList(src.presets ?? src.assignedAttacks ?? src.assigned_attacks);
  }
  if (src.inventory !== undefined) out.inventory = normalizeBg3Inventory(src.inventory);
  if (src.equipment !== undefined) out.equipment = normalizeBg3Equipment(src.equipment);
  if (src.used_weapon_actions !== undefined || src.usedWeaponActions !== undefined) {
    out.used_weapon_actions = normalizeUsedWeaponActions(src.used_weapon_actions ?? src.usedWeaponActions);
  }
  if (src.item_ability_uses !== undefined || src.itemAbilityUses !== undefined) {
    out.item_ability_uses = normalizeItemAbilityUses(src.item_ability_uses ?? src.itemAbilityUses);
  }
  if (src.max_actions !== undefined || src.maxActions !== undefined) {
    const val = parseInt(src.max_actions ?? src.maxActions, 10);
    out.max_actions = clampNumber(Number.isFinite(val) ? val : 1, 0, 10);
  }
  if (src.max_bonus_actions !== undefined || src.maxBonusActions !== undefined) {
    const val = parseInt(src.max_bonus_actions ?? src.maxBonusActions, 10);
    out.max_bonus_actions = clampNumber(Number.isFinite(val) ? val : 1, 0, 10);
  }
  if (src.max_reactions !== undefined || src.maxReactions !== undefined) {
    const val = parseInt(src.max_reactions ?? src.maxReactions, 10);
    out.max_reactions = clampNumber(Number.isFinite(val) ? val : 1, 0, 10);
  }
  if (src.extra_attacks !== undefined || src.extraAttacks !== undefined) {
    const val = parseInt(src.extra_attacks ?? src.extraAttacks, 10);
    out.extra_attacks = clampNumber(Number.isFinite(val) ? val : 1, 1, 10);
  }
  if (src.common_action_overrides !== undefined || src.commonActionOverrides !== undefined) {
    out.common_action_overrides = normalizeCommonActionOverrides(src.common_action_overrides ?? src.commonActionOverrides);
  }
  if (src.active_conditions !== undefined || src.activeEffects !== undefined) {
    out.active_conditions = normalizeActiveConditions(src.active_conditions ?? src.activeEffects);
  }
  if (src.concentration !== undefined) {
    out.concentration = normalizeConcentrationState(src.concentration);
  }
  if (src.uses_death_saves !== undefined || src.usesDeathSaves !== undefined) {
    out.uses_death_saves = Boolean(src.uses_death_saves ?? src.usesDeathSaves);
  }
  if (src.death_saves !== undefined || src.deathSaves !== undefined) {
    out.death_saves = normalizeDeathSaves(src.death_saves ?? src.deathSaves, out.current_hp ?? src.current_hp ?? null, out.uses_death_saves ?? true);
  } else if (out.current_hp !== undefined && out.current_hp > 0) {
    out.death_saves = normalizeDeathSaves(null, out.current_hp, out.uses_death_saves ?? true);
  }
  if (src.max_short_rests !== undefined || src.maxShortRests !== undefined) {
    out.max_short_rests = parseBoundedInt(src.max_short_rests ?? src.maxShortRests, 0, 10, 2);
  }
  if (src.short_rests_remaining !== undefined || src.shortRestsRemaining !== undefined) {
    out.short_rests_remaining = parseBoundedInt(src.short_rests_remaining ?? src.shortRestsRemaining, 0, 10, 2);
  }
  if (src.reaction_preferences !== undefined || src.reactionPreferences !== undefined) {
    out.reaction_preferences = normalizeReactionPreferences(src.reaction_preferences ?? src.reactionPreferences, false);
  }
  if (src.corruption !== undefined) out.corruption = clampNumber(parseInt(src.corruption, 10) || 0, 0, 100);
  if (src.darkness !== undefined) out.darkness = clampNumber(parseInt(src.darkness, 10) || 0, 0, 99999);
  if (src.max_darkness !== undefined || src.maxDarkness !== undefined) {
    out.max_darkness = clampNumber(parseInt(src.max_darkness ?? src.maxDarkness, 10) || 100, 1, 99999);
  }
  if (src.can_fly !== undefined || src.canFly !== undefined) {
    out.can_fly = Boolean(src.can_fly ?? src.canFly);
  }
  if (src.fly_speed !== undefined || src.flySpeed !== undefined) {
    out.fly_speed = parseBoundedInt(src.fly_speed ?? src.flySpeed, 0, 300, 0);
  }
  if (src.can_hover !== undefined || src.canHover !== undefined) {
    out.can_hover = Boolean(src.can_hover ?? src.canHover);
  }

  return out;
}

/**
 * `public.bg3_npcs` satırını veya şablon nesnesini hem BG3 hem harita/preset uyumlu formata dönüştürür.
 */
function normalizeBg3NpcRecord(raw = {}, itemsCatalog = []) {
  const src = (raw && typeof raw === 'object') ? raw : {};
  const level = clampNumber(parseInt(src.level, 10) || 1, 1, 30);
  const six = extractSixStats(src);
  const maxHp = clampNumber(parseInt(src.max_hp ?? src.maxHp ?? src.hp ?? 20, 10) || 20, 1, 99999);
  const rawCurHp = src.current_hp ?? src.currentHp ?? src.hp ?? maxHp;
  const currentHp = clampNumber(parseInt(rawCurHp, 10) || 0, 0, 99999);
  const tempHp = clampNumber(parseInt(src.temp_hp ?? src.tempHp, 10) || 0, 0, 99999);
  const rawAc = clampNumber(parseInt(src.ac, 10) || 12, 0, 50);
  const acBonus = clampNumber(parseInt(src.ac_bonus ?? src.acBonus, 10) || 0, -20, 50);
  const speed = clampNumber(parseInt(src.speed, 10) || 30, 0, 300);
  const initBonus = clampNumber(parseInt(src.initiative_bonus ?? src.initiativeBonus, 10) || 0, -20, 50);
  const visionRange = normalizeVisionRange(src.vision_range ?? src.visionRange, 6);

  const acOverride = normalizeAcOverride(src.ac_override ?? src.acOverride);
  const inventory = normalizeBg3Inventory(src.inventory);
  const equipment = normalizeBg3Equipment(src.equipment);

  const rawSizeInput = src.token_size ?? src.size ?? 1;
  const { cells: tokenCells, pixels: tokenPx } = normalizeTokenSizeCells(rawSizeInput, 50);
  const explicitPx = (src.size && Number(src.size) > 10) ? clampNumber(Number(src.size), 20, 500) : tokenPx;

  const savingThrows = normalizeSavingThrowProficiencies(src.saving_throw_proficiencies ?? src.savingThrowProficiencies ?? []);
  const skillProfs = Array.isArray(src.skill_proficiencies ?? src.skillProficiencies)
    ? (src.skill_proficiencies ?? src.skillProficiencies)
    : [];
  const resistances = normalizeDamageTypeList(src.resistances ?? []);
  const vulnerabilities = normalizeDamageTypeList(src.vulnerabilities ?? []);
  const immunities = normalizeDamageTypeList(src.immunities ?? []);
  const spellcastingAbility = normalizeSpellcastingAbility(src.spellcasting_ability ?? src.spellcastingAbility);
  const spellSlots = normalizeBg3SpellSlots(src.spell_slots ?? src.spellSlots);
  const presets = normalizePresetsList(src.presets ?? src.assigned_attacks ?? src.assignedAttacks ?? []);
  const objectType = ['creature', 'explosive', 'aura', 'spawner', 'terrain'].includes(src.object_type ?? src.objectType)
    ? (src.object_type ?? src.objectType)
    : 'creature';
  const objectConfig = (src.object_config ?? src.objectConfig) || null;

  const slug = src.slug || (src.id && !isUuid(src.id) ? String(src.id) : null);
  const dbId = src.dbId && isUuid(src.dbId)
    ? src.dbId
    : (isUuid(src.id) ? src.id : (slug ? deterministicUuidFromSlug(slug) : generateUuidV4()));
  const publicId = slug || dbId;

  const effStats = calculateEffectiveStats({
    ...src,
    ...six,
    level,
    ac_bonus: acBonus,
    ac_override: acOverride,
    speed,
    vision_range: visionRange,
    saving_throw_proficiencies: savingThrows,
    resistances,
    vulnerabilities,
    immunities,
    inventory,
    equipment
  }, itemsCatalog);

  const ac = (acOverride !== null || effStats.hasEquippedArmorOrShieldOrItem)
    ? effStats.effectiveBaseAC
    : rawAc;

  const profBonus = getProficiencyBonus(level);
  const spellStatKey = spellcastingAbility ? spellcastingAbility.toLowerCase() : null;
  const spellStatScore = spellStatKey ? (effStats.effectiveAbilities[spellStatKey] ?? 10) : 10;

  return {
    id: publicId,
    dbId,
    slug,
    owner_id: src.owner_id || null,
    name: String(src.name || 'NPC').trim().slice(0, 80) || 'NPC',
    avatar_url: src.avatar_url || src.imgUrl || '',
    imgUrl: src.avatar_url || src.imgUrl || '',
    color: src.color || '#e74c3c',
    race: String(src.race || 'Humanoid').trim().slice(0, 50) || 'Humanoid',
    class_name: String(src.class_name ?? src.className ?? 'Monster').trim().slice(0, 50) || 'Monster',
    className: String(src.class_name ?? src.className ?? 'Monster').trim().slice(0, 50) || 'Monster',
    level,
    challenge_rating: String(src.challenge_rating ?? src.challengeRating ?? '1').trim().slice(0, 12) || '1',
    challengeRating: String(src.challenge_rating ?? src.challengeRating ?? '1').trim().slice(0, 12) || '1',
    is_template: src.is_template !== undefined ? Boolean(src.is_template) : (src.isTemplate !== undefined ? Boolean(src.isTemplate) : true),
    dm_notes: String(src.dm_notes ?? src.dmNotes ?? '').slice(0, 1500),
    dmNotes: String(src.dm_notes ?? src.dmNotes ?? '').slice(0, 1500),
    token_size: tokenCells,
    size: explicitPx,
    str: six.str,
    dex: six.dex,
    con: six.con,
    int: six.int,
    wis: six.wis,
    cha: six.cha,
    stats: {
      ...(src.stats && typeof src.stats === 'object' ? src.stats : {}),
      ...six
    },
    max_hp: maxHp,
    current_hp: currentHp,
    hp: currentHp,
    maxHp,
    temp_hp: tempHp,
    tempHp,
    ac,
    ac_override: acOverride,
    acOverride,
    ac_bonus: acBonus,
    acBonus,
    acBreakdown: effStats.acBreakdown,
    speed,
    effectiveSpeed: effStats.effectiveSpeed,
    can_fly: Boolean(src.can_fly ?? src.canFly),
    canFly: Boolean(src.can_fly ?? src.canFly),
    fly_speed: parseBoundedInt(src.fly_speed ?? src.flySpeed, 0, 300, 0),
    flySpeed: parseBoundedInt(src.fly_speed ?? src.flySpeed, 0, 300, 0),
    can_hover: Boolean(src.can_hover ?? src.canHover),
    canHover: Boolean(src.can_hover ?? src.canHover),
    initiative_bonus: initBonus,
    initiativeBonus: initBonus,
    vision_range: visionRange,
    visionRange,
    effectiveVisionRange: effStats.effectiveVisionRange,
    saving_throw_proficiencies: savingThrows,
    savingThrowProficiencies: savingThrows,
    skill_proficiencies: skillProfs,
    skillProficiencies: skillProfs,
    resistances,
    effectiveResistances: effStats.effectiveResistances,
    vulnerabilities,
    immunities,
    spellcasting_ability: spellcastingAbility,
    spellcastingAbility,
    spell_slots: spellSlots,
    presets,
    assignedAttacks: presets,
    inventory,
    equipment,
    used_weapon_actions: normalizeUsedWeaponActions(src.used_weapon_actions ?? src.usedWeaponActions),
    item_ability_uses: normalizeItemAbilityUses(src.item_ability_uses ?? src.itemAbilityUses),
    itemAbilityUses: normalizeItemAbilityUses(src.item_ability_uses ?? src.itemAbilityUses),
    max_actions: parseBoundedInt(src.max_actions ?? src.maxActions, 0, 10, 1),
    maxActions: parseBoundedInt(src.max_actions ?? src.maxActions, 0, 10, 1),
    max_bonus_actions: parseBoundedInt(src.max_bonus_actions ?? src.maxBonusActions, 0, 10, 1),
    maxBonusActions: parseBoundedInt(src.max_bonus_actions ?? src.maxBonusActions, 0, 10, 1),
    max_reactions: parseBoundedInt(src.max_reactions ?? src.maxReactions, 0, 10, 1),
    maxReactions: parseBoundedInt(src.max_reactions ?? src.maxReactions, 0, 10, 1),
    extra_attacks: parseBoundedInt(src.extra_attacks ?? src.extraAttacks, 1, 10, 1),
    extraAttacks: parseBoundedInt(src.extra_attacks ?? src.extraAttacks, 1, 10, 1),
    common_action_overrides: normalizeCommonActionOverrides(src.common_action_overrides ?? src.commonActionOverrides),
    commonActionOverrides: normalizeCommonActionOverrides(src.common_action_overrides ?? src.commonActionOverrides),
    active_conditions: normalizeActiveConditions(src.active_conditions ?? src.activeEffects),
    activeEffects: normalizeActiveConditions(src.active_conditions ?? src.activeEffects),
    concentration: normalizeConcentrationState(src.concentration),
    uses_death_saves: shouldUseDeathSaves(src, true),
    usesDeathSaves: shouldUseDeathSaves(src, true),
    death_saves: normalizeDeathSaves(src.death_saves ?? src.deathSaves, currentHp, shouldUseDeathSaves(src, true)),
    deathSaves: normalizeDeathSaves(src.death_saves ?? src.deathSaves, currentHp, shouldUseDeathSaves(src, true)),
    max_short_rests: parseBoundedInt(src.max_short_rests ?? src.maxShortRests, 0, 10, 2),
    maxShortRests: parseBoundedInt(src.max_short_rests ?? src.maxShortRests, 0, 10, 2),
    short_rests_remaining: parseBoundedInt(src.short_rests_remaining ?? src.shortRestsRemaining, 0, 10, parseBoundedInt(src.max_short_rests ?? src.maxShortRests, 0, 10, 2)),
    shortRestsRemaining: parseBoundedInt(src.short_rests_remaining ?? src.shortRestsRemaining, 0, 10, parseBoundedInt(src.max_short_rests ?? src.maxShortRests, 0, 10, 2)),
    reaction_preferences: normalizeReactionPreferences(src.reaction_preferences ?? src.reactionPreferences, true),
    reactionPreferences: normalizeReactionPreferences(src.reaction_preferences ?? src.reactionPreferences, true),
    effectiveStats: effStats,
    equippedWeapons: effStats.equippedWeapons,
    object_type: objectType,
    objectType,
    object_config: objectConfig,
    objectConfig,
    has_darkness: Boolean(src.has_darkness ?? src.hasDarkness),
    hasDarkness: Boolean(src.has_darkness ?? src.hasDarkness),
    darkness: clampNumber(parseInt(src.darkness, 10) || 0, 0, 99999),
    max_darkness: clampNumber(parseInt(src.max_darkness ?? src.maxDarkness, 10) || 100, 1, 99999),
    maxDarkness: clampNumber(parseInt(src.max_darkness ?? src.maxDarkness, 10) || 100, 1, 99999),
    proficiencyBonus: profBonus,
    initiativeMod: getBg3InitiativeModifier({ dex: effStats.effectiveAbilities.dex, initiativeBonus: initBonus }),
    spellSaveDC: spellcastingAbility ? (getBg3SpellSaveDC({ spellStatScore, level }) + (effStats.spellSaveDcBonus || 0)) : null,
    created_at: src.created_at || null,
    updated_at: src.updated_at || null
  };
}

/**
 * `public.bg3_npcs` tablosuna upsert edilecek geçerli sütun payload'ı üretir.
 */
function buildBg3NpcDbPayload(raw = {}, itemsCatalog = []) {
  const norm = normalizeBg3NpcRecord(raw, itemsCatalog);
  return {
    id: norm.dbId,
    slug: norm.slug || norm.dbId,
    owner_id: norm.owner_id,
    name: norm.name,
    avatar_url: norm.avatar_url || null,
    color: norm.color,
    race: norm.race,
    class_name: norm.class_name,
    level: norm.level,
    token_size: norm.token_size,
    str: norm.str,
    dex: norm.dex,
    con: norm.con,
    int: norm.int,
    wis: norm.wis,
    cha: norm.cha,
    stats: norm.stats,
    max_hp: norm.max_hp,
    current_hp: norm.max_hp,
    temp_hp: norm.temp_hp,
    ac: norm.ac,
    ac_override: norm.ac_override,
    ac_bonus: norm.ac_bonus,
    speed: norm.speed,
    can_fly: Boolean(norm.can_fly),
    fly_speed: parseBoundedInt(norm.fly_speed, 0, 300, 0),
    can_hover: Boolean(norm.can_hover),
    initiative_bonus: norm.initiative_bonus,
    vision_range: norm.vision_range,
    saving_throw_proficiencies: norm.saving_throw_proficiencies,
    skill_proficiencies: norm.skill_proficiencies || [],
    resistances: norm.resistances,
    vulnerabilities: norm.vulnerabilities,
    immunities: norm.immunities,
    spellcasting_ability: norm.spellcasting_ability,
    spell_slots: toBg3SpellSlotsDbJson(norm.spell_slots),
    presets: norm.presets,
    inventory: norm.inventory,
    equipment: norm.equipment,
    used_weapon_actions: norm.used_weapon_actions || [],
    item_ability_uses: norm.item_ability_uses || {},
    max_actions: norm.max_actions,
    max_bonus_actions: norm.max_bonus_actions,
    max_reactions: norm.max_reactions,
    extra_attacks: norm.extra_attacks,
    common_action_overrides: norm.common_action_overrides || {},
    active_conditions: norm.active_conditions || [],
    concentration: norm.concentration || null,
    death_saves: norm.death_saves,
    uses_death_saves: norm.uses_death_saves,
    short_rests_remaining: norm.short_rests_remaining,
    max_short_rests: norm.max_short_rests,
    reaction_preferences: norm.reaction_preferences,
    challenge_rating: norm.challenge_rating,
    is_template: norm.is_template,
    dm_notes: norm.dm_notes,
    object_type: norm.object_type,
    object_config: norm.object_config,
    has_darkness: norm.has_darkness,
    darkness: norm.darkness,
    max_darkness: norm.max_darkness
  };
}

/**
 * Bir `bg3_npcs` şablonundan harita üzerinde bağımsız yaşayan (izole HP/durum/efektli)
 * bir marker instance üretir. Şablonu mutasyona uğratmaz.
 */
function createNpcMapInstanceFromTemplate(template = {}, { x = 200, y = 200, instanceId = null, customName = null, itemsCatalog = [] } = {}) {
  const norm = normalizeBg3NpcRecord(template, itemsCatalog);
  const markerId = instanceId || (`marker_${Date.now()}_${Math.floor(Math.random() * 1000)}`);
  return {
    id: markerId,
    templateId: norm.id,
    isTemplate: false,
    isMarker: true,
    x: clampNumber(x, -500, 20000),
    y: clampNumber(y, -500, 20000),
    committedX: clampNumber(x, -500, 20000),
    committedY: clampNumber(y, -500, 20000),
    name: customName || norm.name,
    color: norm.color,
    imgUrl: norm.imgUrl || null,
    race: norm.race,
    className: norm.class_name,
    level: norm.level,
    challengeRating: norm.challenge_rating,
    hp: norm.max_hp,
    maxHp: norm.max_hp,
    tempHp: norm.temp_hp,
    ac: norm.ac,
    ac_override: norm.ac_override,
    ac_bonus: norm.ac_bonus,
    acBreakdown: norm.acBreakdown,
    speed: norm.speed,
    can_fly: Boolean(norm.can_fly),
    canFly: Boolean(norm.can_fly),
    fly_speed: parseBoundedInt(norm.fly_speed, 0, 300, 0),
    flySpeed: parseBoundedInt(norm.fly_speed, 0, 300, 0),
    can_hover: Boolean(norm.can_hover),
    canHover: Boolean(norm.can_hover),
    altitude: 0,
    initiativeBonus: norm.initiative_bonus,
    visionRange: norm.vision_range,
    token_size: norm.token_size,
    size: norm.size,
    stats: JSON.parse(JSON.stringify(norm.stats)),
    savingThrowProficiencies: [...norm.saving_throw_proficiencies],
    skillProficiencies: [...(norm.skill_proficiencies || [])],
    resistances: [...norm.resistances],
    vulnerabilities: [...norm.vulnerabilities],
    immunities: [...norm.immunities],
    spellcastingAbility: norm.spellcasting_ability,
    spell_slots: JSON.parse(JSON.stringify(norm.spell_slots)),
    assignedAttacks: [...norm.assignedAttacks],
    inventory: JSON.parse(JSON.stringify(norm.inventory || [])),
    equipment: JSON.parse(JSON.stringify(norm.equipment || createEmptyBg3Equipment())),
    used_weapon_actions: JSON.parse(JSON.stringify(norm.used_weapon_actions || [])),
    item_ability_uses: JSON.parse(JSON.stringify(norm.item_ability_uses || {})),
    max_actions: norm.max_actions,
    max_bonus_actions: norm.max_bonus_actions,
    max_reactions: norm.max_reactions,
    extra_attacks: norm.extra_attacks,
    common_action_overrides: JSON.parse(JSON.stringify(norm.common_action_overrides || {})),
    effectiveStats: JSON.parse(JSON.stringify(norm.effectiveStats)),
    equippedWeapons: JSON.parse(JSON.stringify(norm.equippedWeapons)),
    dmNotes: norm.dm_notes,
    objectType: norm.object_type,
    objectConfig: norm.object_config ? JSON.parse(JSON.stringify(norm.object_config)) : null,
    hasDarkness: norm.has_darkness,
    darkness: norm.darkness,
    maxDarkness: norm.max_darkness,
    activeEffects: JSON.parse(JSON.stringify(norm.active_conditions || [])),
    concentration: norm.concentration ? JSON.parse(JSON.stringify(norm.concentration)) : null,
    uses_death_saves: norm.uses_death_saves,
    usesDeathSaves: norm.uses_death_saves,
    death_saves: JSON.parse(JSON.stringify(norm.death_saves)),
    deathSaves: JSON.parse(JSON.stringify(norm.death_saves)),
    max_short_rests: norm.max_short_rests,
    short_rests_remaining: norm.short_rests_remaining,
    reaction_preferences: JSON.parse(JSON.stringify(norm.reaction_preferences)),
    reactionPreferences: JSON.parse(JSON.stringify(norm.reaction_preferences)),
    hasExploded: false,
    isBroken: false
  };
}

// ============================================================
// GERİYE DÖNÜK HOMEBREW & ORTAK HARİTA / PRESET YARDIMCILARI
// ============================================================

/**
 * Homebrew Attack / Spell Roll Modifikatörü: floor((stat + bonus) / 2)
 */
function getHomebrewAttackModifier(stat, bonus = 0) {
  const s = Number(stat) || 0;
  const b = Number(bonus) || 0;
  return Math.floor((s + b) / 2);
}

/**
 * Homebrew Spell Save DC: 8 + floor((stat + bonus) / 2)
 */
function getHomebrewSpellDC(stat, bonus = 0) {
  return 8 + getHomebrewAttackModifier(stat, bonus);
}

/**
 * Homebrew Initiative Modifikatörü: floor((stat + bonus) / 10)
 */
function getInitiativeModifier(stat, bonus = 0) {
  const s = Number(stat) || 0;
  const b = Number(bonus) || 0;
  return Math.floor((s + b) / 10);
}

/**
 * Kısmi karakter güncellemesinde mevcut stats objesini koruyarak assignedAttacks birleştirir.
 */
function mergeCharacterStats(existingStats, nextAssignedAttacks, nextVisionRange) {
  const base = (existingStats && typeof existingStats === 'object') ? { ...existingStats } : {};
  if (Array.isArray(nextAssignedAttacks)) {
    base.assignedAttacks = nextAssignedAttacks;
  }
  if (nextVisionRange !== undefined && nextVisionRange !== null) {
    base.visionRange = normalizeVisionRange(nextVisionRange, 6);
  } else if (base.visionRange === undefined) {
    base.visionRange = 6;
  }
  return base;
}

/**
 * Veritabanından yüklenen presetleri varsayılan şablonlarla birleştirir;
 * DB'de zaten var olan (DM tarafından düzenlenmiş) kayıtların üzerine yazmaz.
 */
function mergeSeedPresets(dbRowsMap, defaultPresets) {
  const merged = new Map(dbRowsMap);
  const missing = [];
  (defaultPresets || []).forEach(defItem => {
    if (defItem && defItem.id && !merged.has(defItem.id)) {
      merged.set(defItem.id, defItem);
      missing.push(defItem);
    }
  });
  return { merged: Array.from(merged.values()), missing };
}

/**
 * Harita durumunu mevcut `markers` referansını koruyarak (const TypeError vermeden) geri yükler.
 */
function applyRestoredMapState(stateRefs, data, maxDrawHistory = 10000) {
  if (!data || typeof data !== 'object') return stateRefs;
  const nested = (data.data && typeof data.data === 'object') ? data.data : null;
  const src = nested
    ? {
        ...nested,
        ...Object.fromEntries(Object.entries(data).filter(([k, v]) => k !== 'data' && v !== null && v !== undefined))
      }
    : data;
  if (src.current_map) stateRefs.mapBgUrl = src.current_map;
  if (src.grid_data && typeof src.grid_data === 'object') {
    stateRefs.mapGridSettings = { ...stateRefs.mapGridSettings, ...src.grid_data };
  }
  if (src.markers && typeof src.markers === 'object') {
    Object.keys(stateRefs.markers).forEach(k => delete stateRefs.markers[k]);
    Object.assign(stateRefs.markers, src.markers);
  }
  if (Array.isArray(src.draw_history)) {
    stateRefs.drawHistory = src.draw_history.slice(-maxDrawHistory);
  }
  if (src.game_mode) {
    stateRefs.currentGameMode = src.game_mode;
  }
  if (src.fog_data !== undefined) {
    stateRefs.fogState = src.fog_data;
  }
  return stateRefs;
}

function normalizeAoeShapeValue(rawShape) {
  const s = String(rawShape || '').toLowerCase().trim();
  if (s === 'circle' || s === 'sphere' || s === 'radius') return 'circle';
  if (s === 'cone') return 'cone';
  if (s === 'line' || s === 'wall') return 'line';
  if (s === 'square' || s === 'cube' || s === 'box') return 'square';
  return '';
}

/**
 * Saldırı/Büyü presetlerinin hedefleme alanlarını (targetType, maxTargets, allowDuplicateTargets, aoeShape, aoeRadius)
 * geriye dönük uyumlu biçimde normalize eder.
 */
function normalizePresetTargeting(p = {}) {
  const src = (p && typeof p === 'object') ? p : {};
  const targetingMeta = src.dice_pools?._targeting || src.dicePools?._targeting || {};
  const aoeMeta = src.dice_pools?._aoe || src.dicePools?._aoe || {};
  const generalMeta = src.dice_pools?._meta || src.dicePools?._meta || {};

  const rawTargetType = src.targetType || src.target_type || targetingMeta.targetType;
  const rawShape = src.aoeShape || src.aoe_shape || targetingMeta.aoeShape || aoeMeta.shape || generalMeta.aoeShape;
  const mappedShape = normalizeAoeShapeValue(rawShape);

  const deliveryType = src.deliveryType || src.delivery_type || src.dice_pools?._delivery?.deliveryType || src.dicePools?._delivery?.deliveryType;
  const isLegacyAoe = Boolean(
    src.isAoe ||
    src.is_aoe ||
    aoeMeta.isAoe ||
    deliveryType === 'ranged_aoe' ||
    mappedShape
  );

  const rawAttackCount = parseInt(src.attackCount ?? src.attack_count, 10) || 1;
  const rawMaxTargets = parseInt(src.maxTargets ?? src.max_targets ?? targetingMeta.maxTargets, 10);

  let targetType = rawTargetType;
  if (!['single', 'multi', 'aoe'].includes(targetType)) {
    if (isLegacyAoe) {
      targetType = 'aoe';
    } else if ((!isNaN(rawMaxTargets) && rawMaxTargets > 1) || (!isLegacyAoe && rawAttackCount > 1)) {
      targetType = 'multi';
    } else {
      targetType = 'single';
    }
  }

  const maxTargets = targetType === 'multi'
    ? clampNumber(!isNaN(rawMaxTargets) && rawMaxTargets >= 1 ? rawMaxTargets : Math.max(2, rawAttackCount || 3), 1, 20)
    : 1;

  const rawAllowDup = src.allowDuplicateTargets ?? src.allow_duplicate_targets ?? targetingMeta.allowDuplicateTargets;
  const allowDuplicateTargets = rawAllowDup !== undefined ? Boolean(rawAllowDup) : true;

  const aoeShape = mappedShape || 'circle';

  const parsedRadius = parseFloat(src.aoeRadius ?? src.aoe_radius ?? targetingMeta.aoeRadius ?? aoeMeta.radius);
  const aoeRadius = !isNaN(parsedRadius) && parsedRadius >= 0.5 ? clampNumber(parsedRadius, 0.5, 500) : 2;
  const isAoe = targetType === 'aoe';

  return {
    targetType,
    maxTargets,
    allowDuplicateTargets,
    aoeShape,
    aoeRadius,
    isAoe
  };
}

/**
 * Zar formülü metnini (örn. "1d6", "2d8+3", "1d4+1") ayrıştırır.
 */
function parseDiceFormula(input) {
  const dice = {};
  let bonus = 0;

  if (input && typeof input === 'object') {
    const rawDice = input.dice && typeof input.dice === 'object' ? input.dice : input;
    for (const [k, v] of Object.entries(rawDice)) {
      if (/^d\d+$/i.test(k)) {
        const cnt = Math.max(0, parseInt(v, 10) || 0);
        if (cnt > 0) dice[k.toLowerCase()] = cnt;
      }
    }
    bonus = parseInt(input.bonus, 10) || 0;
  } else {
    const raw = String(input || '').trim();
    if (raw) {
      const cleaned = raw.replace(/\s+/g, '');
      const tokens = cleaned.match(/[+-]?[^+-]+/g) || [];
      for (const tok of tokens) {
        const dieMatch = tok.match(/^([+-]?)(\d*)d(\d+)$/i);
        if (dieMatch) {
          const sign = dieMatch[1] === '-' ? -1 : 1;
          const cnt = dieMatch[2] === '' ? 1 : parseInt(dieMatch[2], 10);
          const dieKey = `d${dieMatch[3]}`;
          const next = (dice[dieKey] || 0) + sign * (Number.isFinite(cnt) ? cnt : 0);
          if (next > 0) dice[dieKey] = next;
          else delete dice[dieKey];
        } else if (/^[+-]?\d+$/.test(tok)) {
          bonus += parseInt(tok, 10) || 0;
        }
      }
    }
  }

  return {
    dice,
    bonus,
    normalized: formatDiceFormula(dice, bonus)
  };
}

function formatDiceFormula(dice, bonus = 0) {
  const order = ['d4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd100'];
  const keys = Object.keys(dice || {}).filter((k) => Number(dice[k]) > 0);
  keys.sort((a, b) => {
    const ia = order.indexOf(a);
    const ib = order.indexOf(b);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.localeCompare(b);
  });
  const parts = keys.map((k) => `${dice[k]}${k}`);
  const b = parseInt(bonus, 10) || 0;
  if (b > 0) parts.push(parts.length ? `+${b}` : `${b}`);
  else if (b < 0) parts.push(`${b}`);
  return parts.join('');
}

function sumPoolDiceAndBonus(pool) {
  const dice = {};
  let bonus = 0;
  if (!pool || typeof pool !== 'object') return { dice, bonus };
  if (pool.dice && typeof pool.dice === 'object') {
    for (const [k, v] of Object.entries(pool.dice)) {
      const n = parseInt(v, 10) || 0;
      if (n > 0) dice[k] = (dice[k] || 0) + n;
    }
  }
  bonus += parseInt(pool.bonus, 10) || 0;
  return { dice, bonus };
}

function combinePools(dicePools) {
  const dice = {};
  let bonus = 0;
  for (const key of ['phys', 'elem1', 'elem2']) {
    const p = dicePools?.[key];
    if (!p || typeof p !== 'object') continue;
    const sub = sumPoolDiceAndBonus(p);
    for (const [dk, dv] of Object.entries(sub.dice)) {
      dice[dk] = (dice[dk] || 0) + dv;
    }
    bonus += sub.bonus;
  }
  return { dice, bonus };
}

function cloneJsonSafe(val) {
  if (!val || typeof val !== 'object') return val;
  return JSON.parse(JSON.stringify(val));
}

function isPackedMultiProjectileSpell(preset) {
  const id = String(preset?.id || '').toLowerCase();
  return id === 'bg3_magic_missile' || id === 'bg3_scorching_ray';
}

/**
 * Bir büyü / saldırı preset'i için geriye dönük uyumlu upcasting ve slot yapılandırmasını normalize eder.
 */
function normalizePresetUpcast(preset) {
  const p = preset || {};
  const cfg = p.dice_pools?._spellSlotConfig || p.dicePools?._spellSlotConfig || {};

  const rawBaseLvl = p.baseSpellLevel ?? cfg.baseSpellLevel ?? p.spellLevel ?? 0;
  const baseSpellLevel = clampNumber(rawBaseLvl, 0, 9);

  const hasSlotScaling = Boolean(p.slotScaling && typeof p.slotScaling === 'object' && Object.keys(p.slotScaling).length > 0);
  const explicitIsSpell = typeof p.isSpell === 'boolean'
    ? p.isSpell
    : (typeof cfg.isSpell === 'boolean' ? cfg.isSpell : null);
  const isSpell = explicitIsSpell !== null
    ? explicitIsSpell
    : Boolean(p.attackType === 'spell' || baseSpellLevel > 0 || p.consumesSpellSlot || hasSlotScaling);

  const consumesSpellSlot = Boolean(isSpell && baseSpellLevel >= 1 && p.consumesSpellSlot !== false);

  const rawUpcast = p.upcastScaling || cfg.upcastScaling || {};
  let extraDamageDicePerLevel = '';
  if (rawUpcast.extraDamageDicePerLevel !== undefined && rawUpcast.extraDamageDicePerLevel !== null) {
    const trimmed = String(rawUpcast.extraDamageDicePerLevel).trim();
    if (trimmed) {
      const parsed = parseDiceFormula(trimmed);
      extraDamageDicePerLevel = parsed.normalized || trimmed;
    }
  }
  let extraTargetsPerLevel = clampNumber(rawUpcast.extraTargetsPerLevel ?? 0, 0, 20);
  const customNote = String(rawUpcast.customNote || '').trim();

  const isPackedProjectile = isPackedMultiProjectileSpell(p);
  if (isPackedProjectile && rawUpcast.extraTargetsPerLevel === undefined) {
    extraTargetsPerLevel = 1;
  }

  if (!extraDamageDicePerLevel && !isPackedProjectile && hasSlotScaling && baseSpellLevel >= 1) {
    const nextKey = String(baseSpellLevel + 1);
    const nextCfg = p.slotScaling[nextKey];
    if (nextCfg) {
      const isHeal = p.actionNature === 'heal';
      const baseSummary = isHeal ? sumPoolDiceAndBonus(p.healPool) : combinePools(p.dicePools);
      const nextSummary = isHeal ? sumPoolDiceAndBonus(nextCfg.healPool) : combinePools(nextCfg.dicePools);
      const diffDice = {};
      for (const [dk, nv] of Object.entries(nextSummary.dice)) {
        const diff = nv - (baseSummary.dice[dk] || 0);
        if (diff > 0) diffDice[dk] = diff;
      }
      const diffBonus = nextSummary.bonus - baseSummary.bonus;
      const inferred = formatDiceFormula(diffDice, diffBonus > 0 ? diffBonus : 0);
      if (inferred) {
        extraDamageDicePerLevel = inferred;
      }
    }
  }

  return {
    isSpell,
    baseSpellLevel,
    consumesSpellSlot,
    upcastScaling: {
      extraDamageDicePerLevel,
      extraTargetsPerLevel,
      customNote
    }
  };
}

function addDiceToPool(pool, parsedDelta, multiplier) {
  if (!pool || multiplier <= 0 || !parsedDelta) return pool;
  if (!pool.dice || typeof pool.dice !== 'object') pool.dice = {};
  for (const [dk, dv] of Object.entries(parsedDelta.dice || {})) {
    pool.dice[dk] = (parseInt(pool.dice[dk], 10) || 0) + dv * multiplier;
  }
  pool.bonus = (parseInt(pool.bonus, 10) || 0) + (parsedDelta.bonus || 0) * multiplier;
  return pool;
}

/**
 * Seçilen büyü slotu seviyesine göre efektif preset zar/iyileştirme/hedef kopyasını hesaplar.
 */
function computeUpcastEffectivePreset(preset, chosenSpellLevel = null) {
  const p = cloneJsonSafe(preset || {});
  const targeting = normalizePresetTargeting(p);
  const upcast = normalizePresetUpcast(p);

  const baseLvl = upcast.baseSpellLevel;
  const parsedChoice = chosenSpellLevel !== null && chosenSpellLevel !== undefined && chosenSpellLevel !== ''
    ? parseInt(chosenSpellLevel, 10)
    : baseLvl;
  const effectiveLevel = upcast.consumesSpellSlot
    ? clampNumber(Number.isFinite(parsedChoice) ? parsedChoice : baseLvl, baseLvl, 9)
    : baseLvl;
  const extraLevels = Math.max(0, effectiveLevel - baseLvl);

  const isPackedProjectile = isPackedMultiProjectileSpell(p);
  const baseAttackCount = Math.max(1, parseInt(targeting.maxTargets || p.attackCount || 1, 10) || 1);
  const effectiveMaxTargets = targeting.targetType === 'multi'
    ? Math.max(1, baseAttackCount + extraLevels * (upcast.upcastScaling.extraTargetsPerLevel || 0))
    : targeting.maxTargets;

  if (!p.dicePools || typeof p.dicePools !== 'object') {
    p.dicePools = { phys: {}, elem1: {}, elem2: {} };
  }

  if (isPackedProjectile && targeting.targetType === 'multi' && baseAttackCount > 1 && p.dicePools.phys) {
    const phys = p.dicePools.phys;
    const perShotDice = {};
    if (phys.dice && typeof phys.dice === 'object') {
      for (const [dk, dv] of Object.entries(phys.dice)) {
        const count = parseInt(dv, 10) || 0;
        if (count > 0) {
          perShotDice[dk] = count >= baseAttackCount && count % baseAttackCount === 0
            ? count / baseAttackCount
            : Math.max(1, Math.round(count / baseAttackCount));
        }
      }
    }
    const rawBonus = parseInt(phys.bonus, 10) || 0;
    const perShotBonus = rawBonus > 0 && rawBonus >= baseAttackCount && rawBonus % baseAttackCount === 0
      ? rawBonus / baseAttackCount
      : rawBonus;
    p.dicePools.phys = {
      ...phys,
      dice: perShotDice,
      bonus: perShotBonus
    };
  }

  if (extraLevels > 0) {
    const deltaFormula = upcast.upcastScaling.extraDamageDicePerLevel;
    const parsedDelta = deltaFormula ? parseDiceFormula(deltaFormula) : null;
    const hasDelta = Boolean(parsedDelta && (Object.keys(parsedDelta.dice).length > 0 || parsedDelta.bonus !== 0));

    if (hasDelta) {
      if (p.actionNature === 'heal' && p.healPool) {
        addDiceToPool(p.healPool, parsedDelta, extraLevels);
      } else {
        const targetPoolKey = (p.dicePools.phys && Object.keys(p.dicePools.phys.dice || {}).length > 0)
          ? 'phys'
          : ((p.dicePools.elem1 && Object.keys(p.dicePools.elem1.dice || {}).length > 0)
            ? 'elem1'
            : ((p.dicePools.elem2 && Object.keys(p.dicePools.elem2.dice || {}).length > 0) ? 'elem2' : 'phys'));
        if (!p.dicePools[targetPoolKey] || typeof p.dicePools[targetPoolKey] !== 'object') {
          p.dicePools[targetPoolKey] = { dice: {}, bonus: 0, damageType: p.physicalDamageType || 'force' };
        }
        addDiceToPool(p.dicePools[targetPoolKey], parsedDelta, extraLevels);
      }
    } else if (!isPackedProjectile && p.slotScaling?.[String(effectiveLevel)]) {
      const lvlCfg = p.slotScaling[String(effectiveLevel)];
      if (lvlCfg.dicePools) p.dicePools = cloneJsonSafe(lvlCfg.dicePools);
      if (lvlCfg.healPool) p.healPool = cloneJsonSafe(lvlCfg.healPool);
    }
  }

  p.isSpell = upcast.isSpell;
  p.baseSpellLevel = upcast.baseSpellLevel;
  p.consumesSpellSlot = upcast.consumesSpellSlot;
  p.upcastScaling = upcast.upcastScaling;
  p.chosenSpellLevel = effectiveLevel;
  p.upcastExtraLevels = extraLevels;
  p.maxTargets = effectiveMaxTargets;
  p.targetType = targeting.targetType;
  p.allowDuplicateTargets = targeting.allowDuplicateTargets;
  p.aoeShape = targeting.aoeShape;
  p.aoeRadius = targeting.aoeRadius;
  p.isAoe = targeting.isAoe;

  if (p.actionNature === 'heal') {
    const h = sumPoolDiceAndBonus(p.healPool);
    p.scaledSummaryText = formatDiceFormula(h.dice, h.bonus);
  } else {
    const d = combinePools(p.dicePools);
    const singleShotFormula = formatDiceFormula(d.dice, d.bonus);
    p.scaledSummaryText = targeting.targetType === 'multi'
      ? (singleShotFormula ? `${effectiveMaxTargets}x (${singleShotFormula})` : `${effectiveMaxTargets}`)
      : singleShotFormula;
  }

  return p;
}

module.exports = {
  clampNumber,
  normalizeAcOverride,
  BG3_ABILITY_KEYS,
  BG3_ITEM_TYPES,
  BG3_RARITIES,
  BG3_WEAPON_PROPERTIES,
  BG3_WEAPON_SUBTYPES,
  WEAPON_ACTIONS_REGISTRY,
  WEAPON_SUBTYPE_DEFAULT_ACTIONS,
  deriveDefaultWeaponActions,
  normalizeUsedWeaponActions,
  generateWeaponCombatActions,
  BG3_EQUIPMENT_SLOTS,
  DEFAULT_BG3_STARTER_ITEMS,
  CANONICAL_DAMAGE_TYPES,
  BG3_RACES,
  BG3_CLASSES,
  CLASS_HIT_DIE_MAP,
  CLASS_DEFAULT_SAVES,
  getAbilityModifier,
  getProficiencyBonus,
  getBg3AttackBonus,
  getBg3SpellSaveDC,
  getBg3InitiativeModifier,
  normalizeVisionRange,
  normalizeTokenSizeCells,
  normalizeSavingThrowProficiencies,
  normalizeDamageTypeList,
  normalizeSpellcastingAbility,
  normalizeBg3SpellSlots,
  toBg3SpellSlotsDbJson,
  getDefaultSpellSlotsForClassLevel,
  isUuid,
  deterministicUuidFromSlug,
  createEmptyBg3Equipment,
  normalizeBg3ItemRecord,
  buildBg3ItemDbPayload,
  resolveCatalogItemById,
  collectEntityOwnedItemIds,
  filterBg3ItemsForPlayer,
  validatePlayerInventoryMutation,
  normalizeBg3Inventory,
  normalizeBg3Equipment,
  getAllowedSlotsForItem,
  addBg3ItemToInventory,
  removeBg3ItemFromInventory,
  unequipBg3Slot,
  equipBg3Item,
  calculateEffectiveStats,
  normalizeBg3CharacterRecord,
  buildBg3CharacterDbPayload,
  normalizeBg3NpcRecord,
  buildBg3NpcDbPayload,
  createNpcMapInstanceFromTemplate,
  normalizeConcentrationState,
  getHomebrewAttackModifier,
  getHomebrewSpellDC,
  getInitiativeModifier,
  mergeCharacterStats,
  mergeSeedPresets,
  applyRestoredMapState,
  normalizePresetTargeting,
  parseDiceFormula,
  formatDiceFormula,
  normalizePresetUpcast,
  computeUpcastEffectivePreset
};
