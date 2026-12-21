'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import {
  Shield,
  Sparkles,
  User,
  Crown,
  Sword,
  Plus,
  ChevronLeft,
  Dices,
  Image as ImageIcon,
  CheckCircle,
  RefreshCw,
  Pencil,
  Trash2,
  Eye,
  Heart,
  Zap,
  BookOpen,
  Search,
  Save,
  Play
} from 'lucide-react';

// Saf ESM BG3 (5e) sabit ve matematik yardımcıları (Next.js dev Fast Refresh uyumluluğu için CommonJS modül importu yapılmaz)
const BG3_ABILITY_KEYS = ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'];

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
  1: [2], 2: [3], 3: [4, 2], 4: [4, 3], 5: [4, 3, 2],
  6: [4, 3, 3], 7: [4, 3, 3, 1], 8: [4, 3, 3, 2], 9: [4, 3, 3, 3, 1],
  10: [4, 3, 3, 3, 2], 11: [4, 3, 3, 3, 2, 1], 12: [4, 3, 3, 3, 2, 1],
  13: [4, 3, 3, 3, 2, 1, 1], 14: [4, 3, 3, 3, 2, 1, 1], 15: [4, 3, 3, 3, 2, 1, 1, 1],
  16: [4, 3, 3, 3, 2, 1, 1, 1], 17: [4, 3, 3, 3, 2, 1, 1, 1, 1], 18: [4, 3, 3, 3, 3, 1, 1, 1, 1],
  19: [4, 3, 3, 3, 3, 2, 1, 1, 1], 20: [4, 3, 3, 3, 3, 2, 2, 1, 1]
};

const HALF_CASTER_SLOTS_BY_LEVEL = {
  1: [], 2: [2], 3: [3], 4: [3], 5: [4, 2], 6: [4, 2],
  7: [4, 3], 8: [4, 3], 9: [4, 3, 2], 10: [4, 3, 2], 11: [4, 3, 3], 12: [4, 3, 3],
  13: [4, 3, 3, 1], 14: [4, 3, 3, 1], 15: [4, 3, 3, 2], 16: [4, 3, 3, 2],
  17: [4, 3, 3, 3, 1], 18: [4, 3, 3, 3, 1], 19: [4, 3, 3, 3, 2], 20: [4, 3, 3, 3, 2]
};

function getAbilityModifier(score = 10) {
  const s = Number(score);
  return Math.floor(((Number.isFinite(s) ? s : 10) - 10) / 2);
}

function getProficiencyBonus(level = 1) {
  const lvl = Math.max(1, Math.min(30, parseInt(level, 10) || 1));
  return Math.ceil(lvl / 4) + 1;
}

function normalizeSavingThrowProficiencies(list) {
  const allowed = new Set(BG3_ABILITY_KEYS);
  const out = [];
  if (Array.isArray(list)) {
    list.forEach(item => {
      let key = String(item || '').trim().toUpperCase();
      if (key === 'CHR') key = 'CHA';
      if (allowed.has(key) && !out.includes(key)) out.push(key);
    });
  } else if (list && typeof list === 'object') {
    Object.entries(list).forEach(([rawKey, val]) => {
      if (!val) return;
      let key = String(rawKey || '').trim().toUpperCase();
      if (key === 'CHR') key = 'CHA';
      if (allowed.has(key) && !out.includes(key)) out.push(key);
    });
  }
  return out;
}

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

function getDefaultSpellSlotsForClassLevel(className = 'Wizard', level = 1) {
  const lvl = Math.max(1, Math.min(20, parseInt(level, 10) || 1));
  const cls = String(className || '').trim();
  const input = {};
  if (['Wizard', 'Sorcerer', 'Cleric', 'Druid', 'Bard'].includes(cls)) {
    (FULL_CASTER_SLOTS_BY_LEVEL[lvl] || []).forEach((cnt, idx) => {
      input[String(idx + 1)] = { max: cnt, current: cnt };
    });
  } else if (['Paladin', 'Ranger'].includes(cls)) {
    (HALF_CASTER_SLOTS_BY_LEVEL[lvl] || []).forEach((cnt, idx) => {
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

const DAMAGE_TYPE_LABELS = {
  slashing: { tr: 'Kesici', en: 'Slashing' },
  piercing: { tr: 'Delici', en: 'Piercing' },
  bludgeoning: { tr: 'Ezici', en: 'Bludgeoning' },
  fire: { tr: 'Ateş', en: 'Fire' },
  cold: { tr: 'Buz', en: 'Cold' },
  lightning: { tr: 'Yıldırım', en: 'Lightning' },
  thunder: { tr: 'Gök Gürültüsü', en: 'Thunder' },
  acid: { tr: 'Asit', en: 'Acid' },
  poison: { tr: 'Zehir', en: 'Poison' },
  necrotic: { tr: 'Nekrotik', en: 'Necrotic' },
  radiant: { tr: 'Işıltı', en: 'Radiant' },
  psychic: { tr: 'Psişik', en: 'Psychic' },
  force: { tr: 'Kuvvet', en: 'Force' }
};

const ABILITY_LABELS = {
  str: { tr: 'STR (Güç)', en: 'STR' },
  dex: { tr: 'DEX (Çeviklik)', en: 'DEX' },
  con: { tr: 'CON (Dayanıklılık)', en: 'CON' },
  int: { tr: 'INT (Zeka)', en: 'INT' },
  wis: { tr: 'WIS (Bilgelik)', en: 'WIS' },
  cha: { tr: 'CHA (Karizma)', en: 'CHA' }
};

const CLASS_DEFAULT_SPELL_ABILITY = {
  Bard: 'cha',
  Cleric: 'wis',
  Druid: 'wis',
  Paladin: 'cha',
  Ranger: 'wis',
  Sorcerer: 'cha',
  Warlock: 'cha',
  Wizard: 'int'
};

// ============================================================
// BG3 ENVANTER, EKİPMAN (8 SLOT) & EFEKTİF STAT HESAPLAMA (SAF ESM)
// ============================================================
const EQUIPMENT_SLOTS = ['mainHand', 'offHand', 'ranged', 'armor', 'cloak', 'amulet', 'ring1', 'ring2'];

const EQUIPMENT_SLOT_LABELS = {
  tr: {
    mainHand: '⚔️ Ana El',
    offHand: '🛡️ Yan El / Kalkan',
    ranged: '🏹 Menzilli',
    armor: '🦺 Zırh',
    cloak: '🧥 Pelerin',
    amulet: '📿 Tılsım',
    ring1: '💍 Yüzük 1',
    ring2: '💍 Yüzük 2'
  },
  en: {
    mainHand: '⚔️ Main Hand',
    offHand: '🛡️ Off-Hand / Shield',
    ranged: '🏹 Ranged',
    armor: '🦺 Armor',
    cloak: '🧥 Cloak',
    amulet: '📿 Amulet',
    ring1: '💍 Ring 1',
    ring2: '💍 Ring 2'
  }
};

const RARITY_STYLES = {
  common: { badge: 'bg-stone-800/80 text-stone-300 border-stone-600/50', card: 'border-stone-700/70 bg-stone-950/70', label: 'Common' },
  uncommon: { badge: 'bg-emerald-950/70 text-emerald-300 border-emerald-600/60', card: 'border-emerald-700/60 bg-emerald-950/20', label: 'Uncommon' },
  rare: { badge: 'bg-sky-950/70 text-sky-300 border-sky-500/60', card: 'border-sky-600/60 bg-sky-950/20', label: 'Rare' },
  very_rare: { badge: 'bg-purple-950/70 text-purple-300 border-purple-500/60', card: 'border-purple-600/60 bg-purple-950/20', label: 'Very Rare' },
  legendary: { badge: 'bg-amber-950/80 text-amber-300 border-amber-500/80', card: 'border-amber-500/70 bg-amber-950/25', label: 'Legendary' }
};

function createEmptyEquipmentEsm() {
  return { mainHand: null, offHand: null, ranged: null, armor: null, cloak: null, amulet: null, ring1: null, ring2: null };
}

function cloneJsonEsm(v) {
  return v ? JSON.parse(JSON.stringify(v)) : v;
}

function resolveCatalogItemEsm(itemIdOrSlug, catalog = []) {
  if (!itemIdOrSlug || !Array.isArray(catalog)) return null;
  const target = String(itemIdOrSlug).trim();
  return catalog.find(it => it && (it.id === target || it.dbId === target || it.slug === target)) || null;
}

function normalizeInventoryEsm(rawInv) {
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
      item: e.item ? cloneJsonEsm(e.item) : null
    });
  });
  return out;
}

function normalizeEquipmentEsm(rawEq) {
  const out = createEmptyEquipmentEsm();
  if (!rawEq || typeof rawEq !== 'object') return out;
  EQUIPMENT_SLOTS.forEach(s => {
    const v = rawEq[s];
    if (!v) out[s] = null;
    else if (typeof v === 'string') out[s] = v;
    else if (typeof v === 'object') out[s] = v.invId || v.id || v.itemId || null;
  });
  return out;
}

function getAllowedSlotsForItemEsm(item) {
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

function addBg3ItemToInventoryEsm(inventory, item, quantity = 1) {
  const inv = normalizeInventoryEsm(inventory);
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
    item: cloneJsonEsm(item)
  });
  return inv;
}

function removeBg3ItemFromInventoryEsm(inventory, equipment, invId) {
  const inv = normalizeInventoryEsm(inventory);
  const eq = normalizeEquipmentEsm(equipment);
  const idx = inv.findIndex(e => e.invId === invId);
  if (idx === -1) return { inventory: inv, equipment: eq };
  EQUIPMENT_SLOTS.forEach(s => { if (eq[s] === invId) eq[s] = null; });
  inv.splice(idx, 1);
  return { inventory: inv, equipment: eq };
}

function unequipBg3SlotEsm(inventory, equipment, slot) {
  const inv = normalizeInventoryEsm(inventory);
  const eq = normalizeEquipmentEsm(equipment);
  const prevId = eq[slot];
  eq[slot] = null;
  inv.forEach(e => {
    if (e.equippedSlot === slot || (prevId && e.invId === prevId)) e.equippedSlot = null;
  });
  return { inventory: inv, equipment: eq };
}

function equipBg3ItemEsm({ inventory, equipment, invId, item, targetSlot, itemsCatalog = [] }) {
  let inv = normalizeInventoryEsm(inventory);
  const eq = normalizeEquipmentEsm(equipment);
  const warnings = [];
  let entry = invId ? inv.find(e => e.invId === invId) : null;
  const resolvedItem = item || entry?.item || resolveCatalogItemEsm(entry?.itemId, itemsCatalog);

  if (!entry && resolvedItem) {
    inv = addBg3ItemToInventoryEsm(inv, resolvedItem, 1);
    entry = inv[inv.length - 1];
  }
  if (!entry || !resolvedItem) {
    return { ok: false, error: 'Eşya bulunamadı.', inventory: inv, equipment: eq, warnings };
  }
  if (!entry.item) entry.item = cloneJsonEsm(resolvedItem);

  const allowed = getAllowedSlotsForItemEsm(resolvedItem);
  if (allowed.length === 0) {
    return { ok: false, error: 'Bu eşya ekipman slotuna kuşanılmaz.', inventory: inv, equipment: eq, warnings };
  }
  let slot = targetSlot;
  if (!slot) {
    slot = (allowed.includes('ring1') && eq.ring1 && !eq.ring2) ? 'ring2' : allowed[0];
  }
  if (!allowed.includes(slot)) {
    return { ok: false, error: `"${resolvedItem.name}" bu slota kuşanılmaz.`, inventory: inv, equipment: eq, warnings };
  }

  if (entry.quantity > 1 && entry.equippedSlot !== slot) {
    entry.quantity -= 1;
    const splitEntry = {
      invId: `inv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      itemId: entry.itemId,
      quantity: 1,
      equippedSlot: null,
      item: cloneJsonEsm(resolvedItem)
    };
    inv.push(splitEntry);
    entry = splitEntry;
  }

  if (slot === 'mainHand' && resolvedItem.weapon_data?.properties?.includes('two_handed') && eq.offHand) {
    const prevOff = inv.find(e => e.invId === eq.offHand);
    if (prevOff) prevOff.equippedSlot = null;
    eq.offHand = null;
    warnings.push(`"${resolvedItem.name}" çift elli olduğu için yan el eşyası çantaya çıkarıldı.`);
  }
  if (slot === 'offHand') {
    if (eq.mainHand) {
      const mainEntry = inv.find(e => e.invId === eq.mainHand);
      const mainItem = mainEntry?.item || resolveCatalogItemEsm(mainEntry?.itemId, itemsCatalog);
      if (mainItem?.weapon_data?.properties?.includes('two_handed')) {
        if (mainEntry) mainEntry.equippedSlot = null;
        eq.mainHand = null;
        warnings.push(`Ana eldeki çift elli "${mainItem.name}" çantaya çıkarıldı.`);
      }
    }
    if (resolvedItem.item_type === 'weapon' && !resolvedItem.weapon_data?.properties?.includes('light')) {
      warnings.push(`Bilgi: "${resolvedItem.name}" Light (Hafif) özelliğine sahip değil; yan elde Dual Wielder gerektirebilir.`);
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

function normalizeAcOverrideEsm(raw) {
  if (raw === undefined || raw === null || raw === '' || typeof raw === 'boolean') return null;
  const n = Number(raw);
  if (!Number.isFinite(n)) return null;
  const intVal = Math.trunc(n);
  if (intVal <= 0) return null;
  return Math.max(1, Math.min(50, intVal));
}

function calculateEffectiveStatsEsm(entity = {}, itemsCatalog = []) {
  const src = entity || {};
  const st = src.stats || {};
  const baseAbilities = {
    str: parseInt(src.str ?? st.str, 10) || 10,
    dex: parseInt(src.dex ?? st.dex, 10) || 10,
    con: parseInt(src.con ?? st.con, 10) || 10,
    int: parseInt(src.int ?? st.int, 10) || 10,
    wis: parseInt(src.wis ?? st.wis, 10) || 10,
    cha: parseInt(src.cha ?? src.chr ?? st.cha ?? st.chr, 10) || 10
  };
  const inv = normalizeInventoryEsm(src.inventory);
  const eq = normalizeEquipmentEsm(src.equipment);
  const equippedBySlot = createEmptyEquipmentEsm();

  EQUIPMENT_SLOTS.forEach(s => {
    const ref = eq[s];
    if (!ref) return;
    const match = inv.find(e => e.invId === ref);
    if (match) equippedBySlot[s] = match.item || resolveCatalogItemEsm(match.itemId, itemsCatalog);
    else equippedBySlot[s] = resolveCatalogItemEsm(ref, itemsCatalog);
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
    effectiveMods[k] = getAbilityModifier(effectiveAbilities[k]);
  });

  const acOverride = normalizeAcOverrideEsm(src.ac_override ?? src.acOverride);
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
        minStrengthWarning = `"${armorItem.name}" için Min STR ${aData.minStrength} gerekir (Mevcut STR: ${effectiveAbilities.str}).`;
      }
    } else {
      effectiveBaseAC = 10 + effectiveMods.dex;
      acParts.push('10 (Zırhsız)');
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

function formatItemShortSpecEsm(item) {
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
  const sb = item.stat_bonuses || {};
  const bits = [];
  if (sb.acBonus) bits.push(`+${sb.acBonus} AC`);
  if (sb.savingThrowBonus) bits.push(`+${sb.savingThrowBonus} Save`);
  if (Array.isArray(sb.resistances) && sb.resistances.length) bits.push(`Res: ${sb.resistances.join(',')}`);
  return bits.join(' • ') || (item.item_type || 'item');
}

const TRANSLATIONS = {
  tr: {
    title: 'WEBDND',
    subtitle: 'BG3 (5E) MASAÜSTÜ ROL YAPMA PLATFORMU',
    rolePrompt: 'Oyun Dünyasına Nasıl Katılacaksınız?',
    dmTitle: 'Zindan Efendisi (DM)',
    dmDesc: 'Haritayı, yaratıkları, tuzakları ve anlatıyı yönet. Tüm kuralların ve kaderin hakimi ol.',
    dmAction: 'DM Olarak Başla',
    playerTitle: 'Maceracı / Oyuncu',
    playerDesc: 'BG3 5e kahramanını seç, düzenle veya yeni bir efsane yarat. Zarlarla kaderini çiz.',
    playerAction: 'Karakterini Seç',
    selectProfile: 'Maceracı Profilini Seç',
    loadingProfiles: 'Profiller yükleniyor...',
    noProfiles: 'Kayıtlı profil bulunamadı.',
    back: 'Geri Dön',
    selectCharacter: 'BG3 Karakterini Seç',
    loadingCharacters: 'Karakterler getiriliyor...',
    noCharacters: 'Bu profile ait BG3 karakteri bulunamadı. Yeni bir kahraman oluşturabilirsiniz!',
    createNewChar: 'Yeni Karakter Oluştur',
    createCharTitle: 'Yeni BG3 Kahramanı',
    editCharTitle: 'Karakteri Düzenle',
    charName: 'Karakter Adı',
    charNamePlaceholder: 'Örn: Shadowheart, Astarion, Tav...',
    race: 'Irk (Race)',
    className: 'Sınıf (Class)',
    level: 'Seviye (Level)',
    tokenSize: 'Token Boyutu (Kare)',
    visionRange: 'Görüş Menzili (Kare)',
    maxHp: 'Maksimum Can (HP)',
    currentHp: 'Mevcut Can',
    tempHp: 'Geçici Can (Temp HP)',
    baseAc: 'Zırh Sınıfı (AC)',
    speed: 'Hareket Hızı (ft)',
    initBonus: 'Ekstra İnisiyatif Bonusu',
    avatarUrl: 'Avatar Görsel URL (İsteğe Bağlı)',
    avatarPlaceholder: 'https://i.ibb.co/... veya /uploads/...',
    rollStats: 'Zar At (4d6 Drop Lowest)',
    standardArray: 'Standart Dizi (15,14,13,12,10,8)',
    applyClassDefaults: 'Sınıf Varsayılanları',
    calcHpBtn: 'Seviye/CON Hesapla',
    calcAcBtn: '10 + DEX',
    autoSlotsBtn: 'Sınıf/Seviye Slotu Doldur',
    clearSlotsBtn: 'Slotları Sıfırla',
    createAndPlay: 'Oluştur ve Oyuna Gir',
    saveOnly: 'Sadece Kaydet',
    saveAndPlay: 'Kaydet ve Oyuna Gir',
    cancel: 'İptal',
    galleryLink: 'Resim & Harita Galerisi',
    activeHero: 'Oyuna Gir',
    editBtn: 'Düzenle',
    deleteBtn: 'Sil',
    confirmDelete: 'Bu karakteri kalıcı olarak silmek istediğine emin misin?',
    savingThrows: 'Kurtarma Zarları Yetkinliği (Saving Throw Proficiencies)',
    actionEconomyTitle: 'Tur Ekonomisi & Çoklu Saldırı (BG3)',
    maxActions: 'Tur Başı Aksiyon',
    maxBonusActions: 'Tur Başı Bonus Aksiyon',
    maxReactions: 'Tur Başı Tepki (Reaction)',
    extraAttacks: 'Ekstra Saldırı (Extra Attack)',
    cunningActionLabel: 'Cunning Action (Dash / Disengage / Hide → Bonus Aksiyon)',
    defensesTitle: 'Hasar Dirençleri, Zayıflıklar ve Bağışıklıklar',
    spellAbilityLabel: 'Büyü Yapma Niteliği (Spellcasting Ability)',
    spellSlotsLabel: 'Büyü Slotları (Seviye 1 - 9)',
    assignPresetsLabel: 'Büyü & Saldırı Presetleri Atama',
    searchPresetsPlaceholder: 'Büyü, silah veya yetenek ara...',
    customWeaponTitle: 'Hızlı Özel Silah / Saldırı Oluştur',
    tabs: {
      identity: '1. Kimlik & Görünüm',
      stats: '2. 6 Temel Stat',
      combat: '3. Combat & Savunma',
      spells: '4. Büyü & Presetler',
      equipment: '5. Envanter & Ekipman'
    }
  },
  en: {
    title: 'WEBDND',
    subtitle: 'BG3 (5E) TABLETOP VTT PLATFORM',
    rolePrompt: 'How will you enter the realm?',
    dmTitle: 'Dungeon Master (DM)',
    dmDesc: 'Control maps, monsters, combat encounters, and darkness. Rule the fate of the realm.',
    dmAction: 'Enter as DM',
    playerTitle: 'Adventurer / Player',
    playerDesc: 'Choose, edit, or forge your BG3 5e hero. Roll dice and shape your destiny.',
    playerAction: 'Choose Character',
    selectProfile: 'Select Your Profile',
    loadingProfiles: 'Loading profiles...',
    noProfiles: 'No profiles found.',
    back: 'Back',
    selectCharacter: 'Select Your BG3 Character',
    loadingCharacters: 'Loading characters...',
    noCharacters: 'No BG3 characters found for this profile. Forge a new hero!',
    createNewChar: 'Create New Character',
    createCharTitle: 'Forge New BG3 Hero',
    editCharTitle: 'Edit Character',
    charName: 'Character Name',
    charNamePlaceholder: 'e.g. Shadowheart, Astarion, Tav...',
    race: 'Race',
    className: 'Class',
    level: 'Level',
    tokenSize: 'Token Size (Cells)',
    visionRange: 'Vision Range (Cells)',
    maxHp: 'Max HP',
    currentHp: 'Current HP',
    tempHp: 'Temporary HP',
    baseAc: 'Armor Class (AC)',
    speed: 'Speed (ft)',
    initBonus: 'Extra Initiative Bonus',
    avatarUrl: 'Avatar Image URL (Optional)',
    avatarPlaceholder: 'https://i.ibb.co/... or /uploads/...',
    rollStats: 'Roll 4d6 Drop Lowest',
    standardArray: 'Standard Array (15,14,13,12,10,8)',
    applyClassDefaults: 'Apply Class Defaults',
    calcHpBtn: 'Auto Calc HP',
    calcAcBtn: '10 + DEX',
    autoSlotsBtn: 'Auto-Fill Class Slots',
    clearSlotsBtn: 'Reset Slots',
    createAndPlay: 'Create & Enter Game',
    saveOnly: 'Save Changes',
    saveAndPlay: 'Save & Enter Game',
    cancel: 'Cancel',
    galleryLink: 'System Image Gallery',
    activeHero: 'Play Hero',
    editBtn: 'Edit',
    deleteBtn: 'Delete',
    confirmDelete: 'Are you sure you want to permanently delete this character?',
    savingThrows: 'Saving Throw Proficiencies',
    actionEconomyTitle: 'Turn Economy & Extra Attacks (BG3)',
    maxActions: 'Actions per Turn',
    maxBonusActions: 'Bonus Actions per Turn',
    maxReactions: 'Reactions per Round',
    extraAttacks: 'Weapon Attacks (Extra Attack)',
    cunningActionLabel: 'Cunning Action (Dash / Disengage / Hide → Bonus Action)',
    defensesTitle: 'Damage Resistances, Vulnerabilities & Immunities',
    spellAbilityLabel: 'Spellcasting Ability',
    spellSlotsLabel: 'Spell Slots (Level 1 - 9)',
    assignPresetsLabel: 'Assign Spells & Attack Presets',
    searchPresetsPlaceholder: 'Search spells, weapons, or abilities...',
    customWeaponTitle: 'Quick Custom Weapon / Attack Builder',
    tabs: {
      identity: '1. Identity & Token',
      stats: '2. 6 Ability Scores',
      combat: '3. Combat & Defenses',
      spells: '4. Spells & Presets',
      equipment: '5. Inventory & Gear'
    }
  }
};

function formatSigned(val) {
  const num = Number(val) || 0;
  return num >= 0 ? `+${num}` : `${num}`;
}

function buildEmptySlots() {
  return normalizeBg3SpellSlots({});
}

function createInitialFormData() {
  const defaultClass = 'Fighter';
  const defaultSaves = normalizeSavingThrowProficiencies(CLASS_DEFAULT_SAVES[defaultClass] || ['STR', 'CON']);
  return {
    name: '',
    race: 'Human',
    class_name: defaultClass,
    level: 1,
    avatar_url: '',
    color: '#eab308',
    token_size: 1,
    vision_range: 6,
    str: 15,
    dex: 14,
    con: 13,
    int: 10,
    wis: 12,
    cha: 8,
    max_hp: 11,
    current_hp: 11,
    temp_hp: 0,
    ac: 12,
    speed: 30,
    initiative_bonus: 0,
    max_actions: 1,
    max_bonus_actions: 1,
    max_reactions: 1,
    extra_attacks: 1,
    common_action_overrides: {},
    saving_throw_proficiencies: defaultSaves,
    resistances: [],
    vulnerabilities: [],
    immunities: [],
    spellcasting_ability: 'none',
    spell_slots: buildEmptySlots(),
    presets: ['preset_atk_longsword'],
    inventory: [],
    equipment: createEmptyEquipmentEsm(),
    ac_override: null
  };
}

export default function LoginPage() {
  const router = useRouter();
  const [lang, setLang] = useState('tr');
  const [step, setStep] = useState('role'); // 'role' | 'profile' | 'character' | 'create'
  const [profiles, setProfiles] = useState([]);
  const [loadingProfiles, setLoadingProfiles] = useState(false);
  const [selectedProfile, setSelectedProfile] = useState(null);
  const [characters, setCharacters] = useState([]);
  const [loadingCharacters, setLoadingCharacters] = useState(false);

  // BG3 Builder / Editor state
  const [editingCharId, setEditingCharId] = useState(null);
  const [builderTab, setBuilderTab] = useState('identity');
  const [formData, setFormData] = useState(createInitialFormData);
  const [savingChar, setSavingChar] = useState(false);

  // Attack / Spell Presets library
  const [availablePresets, setAvailablePresets] = useState([]);
  const [loadingPresets, setLoadingPresets] = useState(false);
  const [presetSearch, setPresetSearch] = useState('');
  const [presetFilter, setPresetFilter] = useState('all'); // 'all' | 'spell' | 'weapon'
  const [itemsCatalog, setItemsCatalog] = useState([]);
  const [loadingItems, setLoadingItems] = useState(false);
  const [itemSearch, setItemSearch] = useState('');
  const [itemTypeFilter, setItemTypeFilter] = useState('all');
  const [equipWarnings, setEquipWarnings] = useState([]);
  const [showCustomPreset, setShowCustomPreset] = useState(false);
  const [creatingPreset, setCreatingPreset] = useState(false);
  const [customPreset, setCustomPreset] = useState({
    name: '',
    damageDice: '1d8',
    damageType: 'slashing',
    statType: 'STR',
    baseSpellLevel: 0,
    rangeCells: 1
  });

  const t = TRANSLATIONS[lang] || TRANSLATIONS.tr;

  useEffect(() => {
    const savedLang = localStorage.getItem('dnd_lang') || 'tr';
    setLang(savedLang);
  }, []);

  const changeLanguage = (newLang) => {
    setLang(newLang);
    localStorage.setItem('dnd_lang', newLang);
  };

  const startGame = (role, character = null) => {
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('dnd_role', role);
      if (selectedProfile) {
        sessionStorage.setItem('dnd_profile', JSON.stringify(selectedProfile));
      }
      if (character) {
        sessionStorage.setItem('dnd_character', JSON.stringify(character));
      }
      window.location.href = '/game';
    }
  };

  const loadItemsCatalog = async (profileIdOverride = null) => {
    setLoadingItems(true);
    try {
      const uid = profileIdOverride || selectedProfile?.id || null;
      const qs = uid ? `?context=builder&userId=${encodeURIComponent(uid)}` : '?context=builder';
      const res = await fetch(`/api/items${qs}`);
      if (res.ok) {
        const data = await res.json();
        setItemsCatalog(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error('Failed to load BG3 items:', err);
    } finally {
      setLoadingItems(false);
    }
  };

  const loadPresetsCatalog = async (profileIdOverride = null) => {
    setLoadingPresets(true);
    try {
      const uid = profileIdOverride || selectedProfile?.id || null;
      const qs = uid ? `?userId=${encodeURIComponent(uid)}` : '';
      const res = await fetch(`/api/attack-presets${qs}`);
      if (res.ok) {
        const data = await res.json();
        setAvailablePresets(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error('Failed to load presets:', err);
    } finally {
      setLoadingPresets(false);
    }
    loadItemsCatalog(profileIdOverride);
  };

  const handleSelectPlayerRole = async () => {
    setStep('profile');
    setLoadingProfiles(true);
    try {
      const res = await fetch('/api/profiles');
      if (res.ok) {
        const data = await res.json();
        setProfiles(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error('Failed to load profiles:', err);
    } finally {
      setLoadingProfiles(false);
    }
  };

  const fetchCharactersForProfile = async (profileId) => {
    setLoadingCharacters(true);
    try {
      const res = await fetch(`/api/characters/${profileId}`);
      if (res.ok) {
        const data = await res.json();
        setCharacters(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error('Failed to load characters:', err);
    } finally {
      setLoadingCharacters(false);
    }
  };

  const handleChooseProfile = async (profile) => {
    setSelectedProfile(profile);
    setStep('character');
    await Promise.all([
      fetchCharactersForProfile(profile.id),
      loadItemsCatalog(profile.id)
    ]);
  };

  const handleOpenCreateBuilder = () => {
    setEditingCharId(null);
    setBuilderTab('identity');
    setFormData(createInitialFormData());
    setEquipWarnings([]);
    setStep('create');
    loadPresetsCatalog();
  };

  const handleOpenEditBuilder = (e, char) => {
    e.stopPropagation();
    const st = char.stats || {};
    const tokenCells = char.token_size != null
      ? Math.max(1, Math.min(4, Number(char.token_size) || 1))
      : Math.max(1, Math.min(4, Math.round((Number(char.size) || 50) / 50) || 1));

    const maxHpVal = Number(char.max_hp ?? char.hp_max ?? 12);
    const curHpVal = Number(char.current_hp ?? char.hp_current ?? maxHpVal);

    setEditingCharId(char.id);
    setBuilderTab('identity');
    setEquipWarnings([]);
    setFormData({
      name: char.name || '',
      race: char.race || 'Human',
      class_name: char.class_name || 'Fighter',
      level: Math.max(1, Math.min(20, Number(char.level) || 1)),
      avatar_url: char.avatar_url || '',
      color: char.color || '#eab308',
      token_size: tokenCells,
      vision_range: Math.max(1, Math.min(60, Number(char.vision_range ?? char.visionRange ?? 6))),
      str: Number(char.str ?? st.str ?? 10),
      dex: Number(char.dex ?? st.dex ?? 10),
      con: Number(char.con ?? st.con ?? 10),
      int: Number(char.int ?? st.int ?? 10),
      wis: Number(char.wis ?? st.wis ?? 10),
      cha: Number(char.cha ?? st.cha ?? st.chr ?? 10),
      max_hp: maxHpVal,
      current_hp: curHpVal,
      temp_hp: Number(char.temp_hp ?? char.tempHp ?? 0),
      ac: Number(char.ac ?? 10),
      speed: Number(char.speed ?? 30),
      initiative_bonus: Number(char.initiative_bonus ?? char.initiativeBonus ?? 0),
      max_actions: char.max_actions != null ? Number(char.max_actions) : (char.maxActions != null ? Number(char.maxActions) : 1),
      max_bonus_actions: char.max_bonus_actions != null ? Number(char.max_bonus_actions) : (char.maxBonusActions != null ? Number(char.maxBonusActions) : 1),
      max_reactions: char.max_reactions != null ? Number(char.max_reactions) : (char.maxReactions != null ? Number(char.maxReactions) : 1),
      extra_attacks: Math.max(1, Number(char.extra_attacks ?? char.extraAttacks ?? 1)),
      common_action_overrides: (char.common_action_overrides && typeof char.common_action_overrides === 'object')
        ? { ...char.common_action_overrides }
        : ((char.commonActionOverrides && typeof char.commonActionOverrides === 'object') ? { ...char.commonActionOverrides } : {}),
      saving_throw_proficiencies: normalizeSavingThrowProficiencies(char.saving_throw_proficiencies),
      resistances: Array.isArray(char.resistances) ? [...char.resistances] : [],
      vulnerabilities: Array.isArray(char.vulnerabilities) ? [...char.vulnerabilities] : [],
      immunities: Array.isArray(char.immunities) ? [...char.immunities] : [],
      spellcasting_ability: (char.spellcasting_ability || 'none').toLowerCase(),
      spell_slots: normalizeBg3SpellSlots(char.spell_slots),
      presets: Array.isArray(char.presets)
        ? [...char.presets]
        : (Array.isArray(char.assignedAttacks) ? [...char.assignedAttacks] : []),
      inventory: normalizeInventoryEsm(char.inventory),
      equipment: normalizeEquipmentEsm(char.equipment),
      ac_override: normalizeAcOverrideEsm(char.ac_override ?? char.acOverride)
    });
    setStep('create');
    loadPresetsCatalog();
  };

  const handleDeleteCharacter = async (e, charId) => {
    e.stopPropagation();
    if (!window.confirm(t.confirmDelete)) return;
    try {
      const res = await fetch(`/api/characters/${charId}`, { method: 'DELETE' });
      if (res.ok) {
        setCharacters(prev => prev.filter(c => c.id !== charId));
      } else {
        alert(lang === 'tr' ? 'Karakter silinemedi.' : 'Could not delete character.');
      }
    } catch (err) {
      console.error('Delete character error:', err);
    }
  };

  // Live BG3 Derived Stats
  const effectiveStats = useMemo(
    () => calculateEffectiveStatsEsm(formData, itemsCatalog),
    [formData, itemsCatalog]
  );

  const profBonus = getProficiencyBonus(formData.level);
  const strMod = effectiveStats.effectiveMods?.str ?? getAbilityModifier(formData.str);
  const dexMod = effectiveStats.effectiveMods?.dex ?? getAbilityModifier(formData.dex);
  const conMod = effectiveStats.effectiveMods?.con ?? getAbilityModifier(formData.con);
  const intMod = effectiveStats.effectiveMods?.int ?? getAbilityModifier(formData.int);
  const wisMod = effectiveStats.effectiveMods?.wis ?? getAbilityModifier(formData.wis);
  const chaMod = effectiveStats.effectiveMods?.cha ?? getAbilityModifier(formData.cha);
  const initTotal = dexMod + (Number(formData.initiative_bonus) || 0);

  const filteredItemsCatalog = useMemo(() => {
    const q = itemSearch.trim().toLowerCase();
    return itemsCatalog.filter((it) => {
      if (!it) return false;
      if (it.is_player_visible !== true) return false;
      if (itemTypeFilter !== 'all' && it.item_type !== itemTypeFilter) return false;
      if (!q) return true;
      return `${it.name || ''} ${it.description || ''} ${it.item_type || ''}`.toLowerCase().includes(q);
    });
  }, [itemsCatalog, itemSearch, itemTypeFilter]);

  const handleAddItemToBag = (item) => {
    if (!item) return;
    setEquipWarnings([]);
    setFormData(prev => ({
      ...prev,
      inventory: addBg3ItemToInventoryEsm(prev.inventory, item, 1)
    }));
  };

  const handleRemoveItemFromBag = (invId) => {
    setEquipWarnings([]);
    setFormData(prev => {
      const next = removeBg3ItemFromInventoryEsm(prev.inventory, prev.equipment, invId);
      return { ...prev, inventory: next.inventory, equipment: next.equipment };
    });
  };

  const handleEquipBagItem = (invId, targetSlot = null) => {
    setFormData(prev => {
      const res = equipBg3ItemEsm({
        inventory: prev.inventory,
        equipment: prev.equipment,
        invId,
        targetSlot,
        itemsCatalog
      });
      if (!res.ok) {
        setEquipWarnings([res.error || 'Eşya kuşanılırken hata oluştu.']);
        return prev;
      }
      setEquipWarnings(res.warnings || []);
      return { ...prev, inventory: res.inventory, equipment: res.equipment };
    });
  };

  const handleUnequipSlot = (slot) => {
    setEquipWarnings([]);
    setFormData(prev => {
      const next = unequipBg3SlotEsm(prev.inventory, prev.equipment, slot);
      return { ...prev, inventory: next.inventory, equipment: next.equipment };
    });
  };

  const spellMod = useMemo(() => {
    const ab = formData.spellcasting_ability;
    if (ab === 'int') return intMod;
    if (ab === 'wis') return wisMod;
    if (ab === 'cha') return chaMod;
    return null;
  }, [formData.spellcasting_ability, intMod, wisMod, chaMod]);

  const spellSaveDC = spellMod !== null ? 8 + profBonus + spellMod : null;
  const spellAttackBonus = spellMod !== null ? profBonus + spellMod : null;

  const roll4d6 = () => {
    const rolls = [
      Math.floor(Math.random() * 6) + 1,
      Math.floor(Math.random() * 6) + 1,
      Math.floor(Math.random() * 6) + 1,
      Math.floor(Math.random() * 6) + 1
    ];
    rolls.sort((a, b) => a - b);
    return rolls[1] + rolls[2] + rolls[3];
  };

  const handleRollAllStats = () => {
    setFormData(prev => ({
      ...prev,
      str: roll4d6(),
      dex: roll4d6(),
      con: roll4d6(),
      int: roll4d6(),
      wis: roll4d6(),
      cha: roll4d6()
    }));
  };

  const handleStandardArray = () => {
    setFormData(prev => ({
      ...prev,
      str: 15,
      dex: 14,
      con: 13,
      int: 12,
      wis: 10,
      cha: 8
    }));
  };

  const calcSuggestedHpFor = (cls, lvl, conVal) => {
    const hitDie = CLASS_HIT_DIE_MAP[cls] || 8;
    const cMod = getAbilityModifier(conVal);
    const level1 = Math.max(1, hitDie + cMod);
    const avgPerLevel = Math.floor(hitDie / 2) + 1;
    const extraLevels = Math.max(0, (Number(lvl) || 1) - 1);
    return Math.max(1, level1 + extraLevels * Math.max(1, avgPerLevel + cMod));
  };

  const handleApplyClassDefaults = (clsOverride = null, lvlOverride = null) => {
    const cls = clsOverride || formData.class_name || 'Fighter';
    const lvl = Number(lvlOverride ?? formData.level) || 1;
    const defaultSaves = normalizeSavingThrowProficiencies(CLASS_DEFAULT_SAVES[cls] || []);
    const defaultSpellAb = CLASS_DEFAULT_SPELL_ABILITY[cls] || 'none';
    const defaultSlots = getDefaultSpellSlotsForClassLevel(cls, lvl);
    const suggestedHp = calcSuggestedHpFor(cls, lvl, formData.con);

    setFormData(prev => ({
      ...prev,
      class_name: cls,
      level: lvl,
      max_hp: suggestedHp,
      current_hp: editingCharId ? Math.min(prev.current_hp, suggestedHp) : suggestedHp,
      ac: Math.max(10, 10 + getAbilityModifier(prev.dex)),
      saving_throw_proficiencies: defaultSaves,
      spellcasting_ability: defaultSpellAb,
      spell_slots: normalizeBg3SpellSlots(defaultSlots)
    }));
  };

  const handleAutoCalcHp = () => {
    const suggested = calcSuggestedHpFor(formData.class_name, formData.level, formData.con);
    setFormData(prev => ({
      ...prev,
      max_hp: suggested,
      current_hp: editingCharId ? prev.current_hp : suggested
    }));
  };

  const handleAutoCalcAc = () => {
    setFormData(prev => ({
      ...prev,
      ac: Math.max(1, 10 + getAbilityModifier(prev.dex))
    }));
  };

  const handleAutoFillSlots = () => {
    const slots = getDefaultSpellSlotsForClassLevel(formData.class_name, formData.level);
    setFormData(prev => ({
      ...prev,
      spell_slots: normalizeBg3SpellSlots(slots)
    }));
  };

  const handleClearSlots = () => {
    setFormData(prev => ({
      ...prev,
      spell_slots: buildEmptySlots()
    }));
  };

  const toggleSaveProficiency = (upperKey) => {
    const key = String(upperKey || '').toUpperCase();
    setFormData(prev => {
      const list = Array.isArray(prev.saving_throw_proficiencies) ? prev.saving_throw_proficiencies : [];
      const exists = list.includes(key);
      return {
        ...prev,
        saving_throw_proficiencies: exists
          ? list.filter(item => item !== key)
          : [...list, key]
      };
    });
  };

  const setDamageDefenseState = (dmgType, mode) => {
    setFormData(prev => {
      const nextRes = prev.resistances.filter(t => t !== dmgType);
      const nextVuln = prev.vulnerabilities.filter(t => t !== dmgType);
      const nextImm = prev.immunities.filter(t => t !== dmgType);

      if (mode === 'resist' && !prev.resistances.includes(dmgType)) nextRes.push(dmgType);
      if (mode === 'vuln' && !prev.vulnerabilities.includes(dmgType)) nextVuln.push(dmgType);
      if (mode === 'immune' && !prev.immunities.includes(dmgType)) nextImm.push(dmgType);

      return {
        ...prev,
        resistances: nextRes,
        vulnerabilities: nextVuln,
        immunities: nextImm
      };
    });
  };

  const togglePresetSelection = (presetId) => {
    setFormData(prev => {
      const exists = prev.presets.includes(presetId);
      return {
        ...prev,
        presets: exists
          ? prev.presets.filter(id => id !== presetId)
          : [...prev.presets, presetId]
      };
    });
  };

  const handleCreateCustomPreset = async () => {
    if (!customPreset.name.trim()) return;
    setCreatingPreset(true);
    try {
      const isSpell = Number(customPreset.baseSpellLevel) > 0;
      const body = {
        name: customPreset.name.trim(),
        category: isSpell ? 'spell' : 'weapon',
        actionNature: 'damage',
        isSpell,
        baseSpellLevel: Number(customPreset.baseSpellLevel) || 0,
        statType: customPreset.statType || 'STR',
        attackMode: 'attack_roll',
        targetType: 'single',
        maxRangeCells: Math.max(1, Number(customPreset.rangeCells) || 1),
        damageChannels: [
          {
            dice: (customPreset.damageDice || '1d8').trim(),
            type: customPreset.damageType || 'slashing',
            bonus: 0
          }
        ]
      };
      const res = await fetch('/api/attack-presets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      if (res.ok) {
        const result = await res.json();
        const created = result.preset;
        if (created?.id) {
          setAvailablePresets(prev => [created, ...prev]);
          setFormData(prev => ({
            ...prev,
            presets: prev.presets.includes(created.id) ? prev.presets : [...prev.presets, created.id]
          }));
          setCustomPreset({
            name: '',
            damageDice: '1d8',
            damageType: 'slashing',
            statType: 'STR',
            baseSpellLevel: 0,
            rangeCells: 1
          });
          setShowCustomPreset(false);
        }
      } else {
        alert(lang === 'tr' ? 'Özel preset oluşturulamadı.' : 'Failed to create preset.');
      }
    } catch (err) {
      console.error('Custom preset error:', err);
    } finally {
      setCreatingPreset(false);
    }
  };

  const handleSaveCharacter = async (enterGameAfter = false) => {
    if (!selectedProfile) return;
    if (!formData.name.trim()) {
      setBuilderTab('identity');
      return;
    }

    setSavingChar(true);
    try {
      const payload = {
        user_id: selectedProfile.id,
        name: formData.name.trim(),
        race: formData.race,
        class_name: formData.class_name,
        level: Math.max(1, Math.min(20, Number(formData.level) || 1)),
        avatar_url: formData.avatar_url.trim() || null,
        color: formData.color || '#eab308',
        token_size: Math.max(1, Math.min(4, Number(formData.token_size) || 1)),
        vision_range: Math.max(1, Math.min(60, Number(formData.vision_range) || 6)),
        str: Number(formData.str) || 10,
        dex: Number(formData.dex) || 10,
        con: Number(formData.con) || 10,
        int: Number(formData.int) || 10,
        wis: Number(formData.wis) || 10,
        cha: Number(formData.cha) || 10,
        max_hp: Math.max(1, Number(formData.max_hp) || 10),
        current_hp: Math.max(0, Math.min(Math.max(1, Number(formData.max_hp) || 10), Number(formData.current_hp ?? formData.max_hp) || 0)),
        temp_hp: Math.max(0, Number(formData.temp_hp) || 0),
        ac: (effectiveStats.acOverride !== null || effectiveStats.hasEquippedArmorOrShieldOrItem)
          ? effectiveStats.effectiveBaseAC
          : Math.max(1, Number(formData.ac) || 10),
        speed: Math.max(0, Number(formData.speed) || 30),
        initiative_bonus: Number(formData.initiative_bonus) || 0,
        max_actions: Math.max(0, Math.min(10, Number.isFinite(Number(formData.max_actions)) ? Number(formData.max_actions) : 1)),
        max_bonus_actions: Math.max(0, Math.min(10, Number.isFinite(Number(formData.max_bonus_actions)) ? Number(formData.max_bonus_actions) : 1)),
        max_reactions: Math.max(0, Math.min(10, Number.isFinite(Number(formData.max_reactions)) ? Number(formData.max_reactions) : 1)),
        extra_attacks: Math.max(1, Math.min(10, Number(formData.extra_attacks) || 1)),
        common_action_overrides: (formData.common_action_overrides && typeof formData.common_action_overrides === 'object')
          ? formData.common_action_overrides
          : {},
        saving_throw_proficiencies: formData.saving_throw_proficiencies,
        resistances: formData.resistances,
        vulnerabilities: formData.vulnerabilities,
        immunities: formData.immunities,
        spellcasting_ability: formData.spellcasting_ability || 'none',
        spell_slots: formData.spell_slots,
        presets: formData.presets,
        inventory: formData.inventory,
        equipment: formData.equipment,
        ac_override: normalizeAcOverrideEsm(formData.ac_override)
      };

      const isEdit = Boolean(editingCharId);
      const res = await fetch(isEdit ? `/api/characters/${editingCharId}` : '/api/characters', {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        alert(errBody.error || (lang === 'tr' ? 'Karakter kaydedilemedi.' : 'Could not save character.'));
        return;
      }

      const data = await res.json();
      const savedChar = isEdit
        ? (data.character || data)
        : (Array.isArray(data) ? data[0] : data);

      if (savedChar) {
        if (isEdit) {
          setCharacters(prev => prev.map(c => (c.id === savedChar.id ? savedChar : c)));
        } else {
          setCharacters(prev => [savedChar, ...prev]);
        }

        if (enterGameAfter) {
          startGame('player', savedChar);
        } else {
          setEditingCharId(null);
          setStep('character');
        }
      }
    } catch (err) {
      console.error('Character save error:', err);
      alert(lang === 'tr' ? 'Bağlantı hatası oluştu.' : 'Connection error.');
    } finally {
      setSavingChar(false);
    }
  };

  const filteredPresets = useMemo(() => {
    const q = presetSearch.trim().toLowerCase();
    return availablePresets.filter((p) => {
      if (presetFilter === 'spell' && !(p.isSpell || p.category === 'spell' || Number(p.baseSpellLevel) > 0)) {
        return false;
      }
      if (presetFilter === 'weapon' && (p.isSpell || p.category === 'spell')) {
        return false;
      }
      if (!q) return true;
      const hay = `${p.name || ''} ${p.description || ''} ${p.statType || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [availablePresets, presetSearch, presetFilter]);

  return (
    <div className="relative min-h-screen bg-gradient-to-b from-[#0a0705] via-[#140f0c] to-[#070504] text-stone-200 flex flex-col justify-between overflow-x-hidden selection:bg-amber-500/20">

      {/* Background Decorative Embers & Vignette */}
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-amber-900/10 via-transparent to-black/80" />
      <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-amber-500/30 to-transparent" />

      {/* Top Header Navigation */}
      <header className="relative z-10 w-full px-6 py-5 flex items-center justify-between border-b border-amber-900/25 bg-black/30 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-amber-500 to-amber-700 p-0.5 shadow-lg shadow-amber-900/40 flex items-center justify-center">
            <Sword className="w-5 h-5 text-stone-950" />
          </div>
          <div>
            <h1 className="font-cinzel text-xl font-bold tracking-widest text-amber-300 drop-shadow-sm">
              {t.title}
            </h1>
            <p className="text-[10px] tracking-wider text-amber-500/80 font-sans uppercase">
              {t.subtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <a
            href="/gallery"
            className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium text-stone-300 hover:text-amber-300 bg-stone-900/60 hover:bg-stone-800/80 border border-amber-900/40 transition"
          >
            <ImageIcon className="w-3.5 h-3.5 text-amber-400" />
            <span>{t.galleryLink}</span>
          </a>

          {/* Language Switcher */}
          <div className="flex items-center bg-stone-900/80 rounded-lg p-0.5 border border-amber-900/40 text-xs">
            <button
              onClick={() => changeLanguage('tr')}
              className={`px-2.5 py-1 rounded font-medium transition ${lang === 'tr' ? 'bg-amber-600 text-stone-950 font-bold shadow' : 'text-stone-400 hover:text-stone-200'}`}
            >
              TR
            </button>
            <button
              onClick={() => changeLanguage('en')}
              className={`px-2.5 py-1 rounded font-medium transition ${lang === 'en' ? 'bg-amber-600 text-stone-950 font-bold shadow' : 'text-stone-400 hover:text-stone-200'}`}
            >
              EN
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="relative z-10 flex-1 max-w-6xl w-full mx-auto px-4 py-8 md:py-10 flex flex-col justify-center items-center">

        {/* STEP 1: ROLE SELECTION */}
        {step === 'role' && (
          <div className="w-full max-w-3xl flex flex-col items-center">
            <div className="text-center mb-8">
              <h2 className="font-cinzel text-2xl md:text-3xl font-extrabold text-amber-200 mb-2 drop-shadow">
                {t.rolePrompt}
              </h2>
              <div className="w-24 h-0.5 bg-gradient-to-r from-transparent via-amber-500 to-transparent mx-auto" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full">
              {/* Dungeon Master Card */}
              <div
                onClick={() => startGame('dm')}
                className="group relative cursor-pointer overflow-hidden rounded-2xl bg-gradient-to-b from-stone-900/90 to-[#19120c]/95 border border-amber-700/30 hover:border-amber-500/80 p-8 shadow-2xl transition-all duration-300 hover:-translate-y-1 hover:shadow-amber-900/20 flex flex-col justify-between"
              >
                <div className="absolute top-0 right-0 p-6 opacity-10 group-hover:opacity-20 transition-opacity">
                  <Crown className="w-32 h-32 text-amber-500" />
                </div>
                <div>
                  <div className="w-14 h-14 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center mb-5 text-amber-400 group-hover:scale-110 transition-transform">
                    <Crown className="w-7 h-7" />
                  </div>
                  <h3 className="font-cinzel text-xl font-bold text-amber-300 mb-2">
                    {t.dmTitle}
                  </h3>
                  <p className="text-sm text-stone-400 leading-relaxed font-sans mb-6">
                    {t.dmDesc}
                  </p>
                </div>
                <button
                  type="button"
                  className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-amber-600 via-amber-500 to-amber-700 text-stone-950 font-cinzel font-bold text-sm tracking-wide shadow-lg shadow-amber-950/50 group-hover:brightness-110 transition"
                >
                  {t.dmAction}
                </button>
              </div>

              {/* Player Card */}
              <div
                onClick={handleSelectPlayerRole}
                className="group relative cursor-pointer overflow-hidden rounded-2xl bg-gradient-to-b from-stone-900/90 to-[#19120c]/95 border border-amber-700/30 hover:border-amber-500/80 p-8 shadow-2xl transition-all duration-300 hover:-translate-y-1 hover:shadow-amber-900/20 flex flex-col justify-between"
              >
                <div className="absolute top-0 right-0 p-6 opacity-10 group-hover:opacity-20 transition-opacity">
                  <Sword className="w-32 h-32 text-amber-500" />
                </div>
                <div>
                  <div className="w-14 h-14 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center mb-5 text-amber-400 group-hover:scale-110 transition-transform">
                    <User className="w-7 h-7" />
                  </div>
                  <h3 className="font-cinzel text-xl font-bold text-amber-300 mb-2">
                    {t.playerTitle}
                  </h3>
                  <p className="text-sm text-stone-400 leading-relaxed font-sans mb-6">
                    {t.playerDesc}
                  </p>
                </div>
                <button
                  type="button"
                  className="w-full py-3 px-4 rounded-xl bg-stone-800 hover:bg-stone-700 text-amber-300 font-cinzel font-bold text-sm tracking-wide border border-amber-700/50 group-hover:border-amber-500 shadow transition"
                >
                  {t.playerAction}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: PROFILE SELECTION */}
        {step === 'profile' && (
          <div className="w-full max-w-xl bg-stone-900/85 backdrop-blur-xl border border-amber-800/40 rounded-2xl p-6 sm:p-8 shadow-2xl">
            <div className="flex items-center justify-between pb-4 mb-6 border-b border-amber-900/30">
              <button
                onClick={() => setStep('role')}
                className="flex items-center gap-1.5 text-xs font-semibold text-amber-400 hover:text-amber-300 transition"
              >
                <ChevronLeft className="w-4 h-4" />
                {t.back}
              </button>
              <h2 className="font-cinzel text-lg font-bold text-amber-200">
                {t.selectProfile}
              </h2>
              <div className="w-12" />
            </div>

            {loadingProfiles ? (
              <div className="flex flex-col items-center justify-center py-12 gap-3 text-stone-400">
                <RefreshCw className="w-6 h-6 animate-spin text-amber-500" />
                <p className="text-sm">{t.loadingProfiles}</p>
              </div>
            ) : profiles.length === 0 ? (
              <div className="text-center py-10 text-stone-400 font-sans">
                {t.noProfiles}
              </div>
            ) : (
              <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                {profiles.map((profile) => (
                  <div
                    key={profile.id}
                    onClick={() => handleChooseProfile(profile)}
                    className="group flex items-center justify-between p-4 rounded-xl bg-stone-950/60 hover:bg-amber-950/30 border border-amber-900/30 hover:border-amber-500/60 cursor-pointer transition-all shadow"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-stone-800 border border-amber-700/40 flex items-center justify-center text-amber-400 font-bold font-cinzel">
                        {profile.username ? profile.username[0].toUpperCase() : 'U'}
                      </div>
                      <div>
                        <h4 className="font-bold text-stone-200 group-hover:text-amber-300 transition">
                          {profile.username}
                        </h4>
                        <span className="inline-block text-[11px] font-sans px-2 py-0.5 rounded bg-stone-800/80 text-amber-400/90 border border-amber-900/30">
                          {profile.role || 'player'}
                        </span>
                      </div>
                    </div>
                    <span className="text-xs text-amber-500 font-semibold group-hover:translate-x-1 transition-transform">
                      →
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* STEP 3: CHARACTER SELECTION */}
        {step === 'character' && (
          <div className="w-full max-w-5xl bg-stone-900/85 backdrop-blur-xl border border-amber-800/40 rounded-2xl p-6 sm:p-8 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-6 border-b border-amber-900/30">
              <button
                onClick={() => setStep('profile')}
                className="flex items-center gap-1.5 text-xs font-semibold text-amber-400 hover:text-amber-300 transition"
              >
                <ChevronLeft className="w-4 h-4" />
                {t.back}
              </button>
              <div className="text-center">
                <h2 className="font-cinzel text-lg font-bold text-amber-200">
                  {t.selectCharacter}
                </h2>
                <span className="text-xs text-amber-500/80 font-sans">
                  {selectedProfile?.username}
                </span>
              </div>
              <button
                onClick={handleOpenCreateBuilder}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-stone-100 text-xs font-bold shadow transition"
              >
                <Plus className="w-3.5 h-3.5" />
                {t.createNewChar}
              </button>
            </div>

            {loadingCharacters ? (
              <div className="flex flex-col items-center justify-center py-12 gap-3 text-stone-400">
                <RefreshCw className="w-6 h-6 animate-spin text-amber-500" />
                <p className="text-sm">{t.loadingCharacters}</p>
              </div>
            ) : characters.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-stone-400 text-sm mb-6 max-w-md mx-auto">
                  {t.noCharacters}
                </p>
                <button
                  onClick={handleOpenCreateBuilder}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-amber-700 text-stone-950 font-cinzel font-bold text-sm shadow-lg hover:brightness-110 transition"
                >
                  {t.createNewChar}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 max-h-[36rem] overflow-y-auto pr-1">
                {characters.map((char) => {
                  const lvl = Number(char.level) || 1;
                  const prof = getProficiencyBonus(lvl);
                  const maxHp = Number(char.max_hp ?? char.hp_max ?? 10);
                  const curHp = Number(char.current_hp ?? char.hp_current ?? maxHp);
                  const tempHp = Number(char.temp_hp ?? char.tempHp ?? 0);
                  const acTotal = (Number(char.ac) || 10) + (Number(char.ac_bonus) || 0);
                  const vis = Number(char.vision_range ?? char.visionRange ?? 6);
                  const spd = Number(char.speed ?? 30);
                  const st = char.stats || {};
                  const statVals = {
                    str: Number(char.str ?? st.str ?? 10),
                    dex: Number(char.dex ?? st.dex ?? 10),
                    con: Number(char.con ?? st.con ?? 10),
                    int: Number(char.int ?? st.int ?? 10),
                    wis: Number(char.wis ?? st.wis ?? 10),
                    cha: Number(char.cha ?? st.cha ?? st.chr ?? 10)
                  };
                  const spellAb = char.spellcasting_ability;
                  const charSpellDc =
                    spellAb && spellAb !== 'none'
                      ? 8 + prof + getAbilityModifier(statVals[spellAb] ?? 10)
                      : null;

                  const cardEff = calculateEffectiveStatsEsm(char, itemsCatalog);
                  const displayAc = (cardEff.acOverride != null || cardEff.hasEquippedArmorOrShieldOrItem)
                    ? cardEff.effectiveAC
                    : acTotal;
                  const displaySpd = spd + (cardEff.speedBonus || 0);
                  const displayVis = vis + (cardEff.visionRangeBonus || 0);
                  const eqSlotsPreview = ['mainHand', 'offHand', 'ranged', 'armor']
                    .map(s => cardEff.equippedBySlot?.[s])
                    .filter(Boolean);

                  return (
                    <div
                      key={char.id}
                      onClick={() => startGame('player', char)}
                      className="group relative p-4 rounded-xl bg-stone-950/75 hover:bg-amber-950/25 border border-amber-900/35 hover:border-amber-500/70 cursor-pointer transition-all duration-200 shadow-md flex flex-col justify-between"
                    >
                      <div>
                        {/* Header Row with Edit & Delete */}
                        <div className="flex items-start justify-between gap-2 mb-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-12 h-12 rounded-lg overflow-hidden bg-stone-800 border border-amber-600/40 flex-shrink-0 flex items-center justify-center relative">
                              {char.avatar_url ? (
                                <img
                                  src={char.avatar_url}
                                  alt={char.name}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <Sword className="w-6 h-6 text-amber-500/70" />
                              )}
                              <span className="absolute bottom-0 right-0 bg-amber-600 text-stone-950 text-[9px] font-bold px-1 rounded-tl">
                                Lv{lvl}
                              </span>
                            </div>
                            <div className="min-w-0">
                              <h4 className="font-cinzel font-bold text-sm text-amber-200 truncate group-hover:text-amber-300">
                                {char.name}
                              </h4>
                              <p className="text-[11px] text-amber-500/90 font-sans truncate">
                                {char.race || 'Human'} &bull; {char.class_name || 'Adventurer'}
                              </p>
                              <div className="flex flex-wrap items-center gap-2 text-[10px] text-stone-400 font-mono mt-0.5">
                                <span title={cardEff.acBreakdown}>AC <strong className="text-stone-200">{displayAc}</strong></span>
                                <span>&bull; {displaySpd}ft</span>
                                <span>&bull; Prof +{prof}</span>
                                <span>&bull; <Eye className="w-2.5 h-2.5 inline text-sky-400" /> {displayVis}</span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 flex-shrink-0">
                            <button
                              type="button"
                              title={t.editBtn}
                              onClick={(e) => handleOpenEditBuilder(e, char)}
                              className="p-1.5 rounded-lg bg-stone-900 hover:bg-amber-600/30 text-stone-400 hover:text-amber-300 border border-stone-800 hover:border-amber-500/50 transition"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              title={t.deleteBtn}
                              onClick={(e) => handleDeleteCharacter(e, char.id)}
                              className="p-1.5 rounded-lg bg-stone-900 hover:bg-red-900/40 text-stone-400 hover:text-red-300 border border-stone-800 hover:border-red-500/50 transition"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* HP Bar */}
                        <div className="mb-3">
                          <div className="flex justify-between text-[11px] font-mono text-stone-400 mb-1">
                            <span>HP</span>
                            <span className="text-stone-200 font-bold">
                              {curHp} / {maxHp}
                              {tempHp > 0 && (
                                <span className="ml-1.5 text-sky-300">(+{tempHp} Temp)</span>
                              )}
                            </span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-stone-800 overflow-hidden border border-amber-950">
                            <div
                              className="h-full bg-gradient-to-r from-emerald-600 to-emerald-400 transition-all duration-300"
                              style={{
                                width: `${Math.min(100, Math.max(0, (curHp / (maxHp || 1)) * 100))}%`
                              }}
                            />
                          </div>
                        </div>

                        {/* 6 Stats + Modifiers */}
                        <div className="grid grid-cols-6 gap-1 text-center py-2 px-1 rounded-lg bg-black/45 border border-stone-800/80 mb-2.5 text-[10px] font-mono">
                          {BG3_ABILITY_KEYS.map((upperKey) => {
                            const k = upperKey.toLowerCase();
                            return (
                              <div key={upperKey}>
                                <span className="text-amber-500/80 uppercase block text-[9px]">{upperKey}</span>
                                <span className="text-stone-100 font-bold block leading-tight">{statVals[k]}</span>
                                <span className="text-stone-400 text-[9px]">{formatSigned(getAbilityModifier(statVals[k]))}</span>
                              </div>
                            );
                          })}
                        </div>

                        {/* Extra Pills (Spell DC & Defenses) */}
                        {(charSpellDc !== null || (char.resistances?.length > 0) || (char.immunities?.length > 0)) && (
                          <div className="flex flex-wrap gap-1 mb-3 text-[9px] font-mono">
                            {charSpellDc !== null && (
                              <span className="px-1.5 py-0.5 rounded bg-violet-950/60 border border-violet-700/40 text-violet-300">
                                DC {charSpellDc} ({spellAb.toUpperCase()})
                              </span>
                            )}
                            {char.resistances?.map(r => (
                              <span key={`r-${r}`} className="px-1.5 py-0.5 rounded bg-sky-950/60 border border-sky-700/40 text-sky-300">
                                Res: {r}
                              </span>
                            ))}
                            {char.immunities?.map(im => (
                              <span key={`i-${im}`} className="px-1.5 py-0.5 rounded bg-emerald-950/60 border border-emerald-700/40 text-emerald-300">
                                Imm: {im}
                              </span>
                            ))}
                          </div>
                        )}

                        {eqSlotsPreview.length > 0 && (
                          <div className="flex flex-wrap gap-1 mb-3 text-[9px] font-sans">
                            {eqSlotsPreview.map((eqIt, idx) => (
                              <span
                                key={`eqp-${idx}-${eqIt.id || eqIt.name}`}
                                className={`px-1.5 py-0.5 rounded border truncate max-w-[140px] ${RARITY_STYLES[eqIt.rarity || 'common']?.badge || RARITY_STYLES.common.badge}`}
                                title={formatItemShortSpecEsm(eqIt)}
                              >
                                {eqIt.item_type === 'armor' ? '🦺 ' : (eqIt.item_type === 'shield' ? '🛡️ ' : '⚔️ ')}
                                {eqIt.name}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        className="w-full py-2 px-3 rounded-lg bg-stone-900 group-hover:bg-amber-600 text-stone-300 group-hover:text-stone-950 font-cinzel text-xs font-bold border border-amber-900/40 group-hover:border-amber-500 transition flex items-center justify-center gap-1.5"
                      >
                        <Play className="w-3.5 h-3.5" />
                        {t.activeHero} →
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* STEP 4: BG3 4-TAB CHARACTER BUILDER & EDITOR */}
        {step === 'create' && (
          <div className="w-full max-w-4xl bg-stone-900/90 backdrop-blur-xl border border-amber-800/40 rounded-2xl p-5 sm:p-7 shadow-2xl">
            {/* Top Header */}
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-amber-900/30">
              <button
                type="button"
                onClick={() => {
                  setEditingCharId(null);
                  setStep('character');
                }}
                className="flex items-center gap-1.5 text-xs font-semibold text-amber-400 hover:text-amber-300 transition"
              >
                <ChevronLeft className="w-4 h-4" />
                {t.back}
              </button>
              <h2 className="font-cinzel text-lg font-bold text-amber-200">
                {editingCharId ? t.editCharTitle : t.createCharTitle}
              </h2>
              <button
                type="button"
                onClick={() => handleApplyClassDefaults()}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-950/60 hover:bg-amber-900/60 text-amber-300 border border-amber-700/50 text-[11px] font-sans transition"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {t.applyClassDefaults}
              </button>
            </div>

            {/* Persistent Live BG3 Summary Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 p-3 rounded-xl bg-black/50 border border-amber-900/35 mb-5 text-center font-mono text-xs">
              <div>
                <span className="text-[10px] text-stone-400 block font-sans">Kahraman</span>
                <span className="text-amber-300 font-bold truncate block">
                  Lv {formData.level} {formData.class_name}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-stone-400 block font-sans">Proficiency</span>
                <span className="text-emerald-400 font-bold">+{profBonus}</span>
              </div>
              <div>
                <span className="text-[10px] text-stone-400 block font-sans">İnisiyatif</span>
                <span className="text-sky-300 font-bold">{formatSigned(initTotal)}</span>
              </div>
              <div>
                <span className="text-[10px] text-stone-400 block font-sans">AC / HP</span>
                <span
                  className="text-stone-100 font-bold cursor-help"
                  title={effectiveStats.acBreakdown}
                >
                  {(effectiveStats.acOverride !== null || effectiveStats.hasEquippedArmorOrShieldOrItem)
                    ? effectiveStats.effectiveAC
                    : formData.ac}{' '}
                  / {formData.current_hp}/{formData.max_hp}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-stone-400 block font-sans">Spell Save DC</span>
                <span className="text-violet-300 font-bold">
                  {spellSaveDC !== null ? spellSaveDC : '—'}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-stone-400 block font-sans">Spell Attack</span>
                <span className="text-violet-300 font-bold">
                  {spellAttackBonus !== null ? formatSigned(spellAttackBonus) : '—'}
                </span>
              </div>
            </div>

            {/* 5 Builder Tabs */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 mb-6">
              {[
                { id: 'identity', label: t.tabs.identity, icon: User },
                { id: 'stats', label: t.tabs.stats, icon: Dices },
                { id: 'combat', label: t.tabs.combat, icon: Shield },
                { id: 'spells', label: t.tabs.spells, icon: BookOpen },
                { id: 'equipment', label: t.tabs.equipment, icon: Sword }
              ].map((tabItem) => {
                const IconComp = tabItem.icon;
                const active = builderTab === tabItem.id;
                return (
                  <button
                    key={tabItem.id}
                    type="button"
                    onClick={() => setBuilderTab(tabItem.id)}
                    className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold border transition ${
                      active
                        ? 'bg-amber-600/20 border-amber-500 text-amber-200 shadow-inner'
                        : 'bg-stone-950/60 border-stone-800 text-stone-400 hover:text-stone-200 hover:border-amber-900/60'
                    }`}
                  >
                    <IconComp className="w-3.5 h-3.5" />
                    <span className="truncate">{tabItem.label}</span>
                  </button>
                );
              })}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSaveCharacter(true);
              }}
              className="space-y-5"
            >
              {/* TAB 1: IDENTITY & TOKEN */}
              {builderTab === 'identity' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-amber-300 mb-1.5">
                        {t.charName} *
                      </label>
                      <input
                        type="text"
                        required
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        placeholder={t.charNamePlaceholder}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-stone-950/80 border border-amber-900/50 text-stone-100 placeholder-stone-500 focus:outline-none focus:border-amber-500 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-amber-300 mb-1.5">
                        {t.level} (1–20)
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="20"
                        value={formData.level}
                        onChange={(e) => {
                          const newLvl = Math.max(1, Math.min(20, Number(e.target.value) || 1));
                          setFormData(prev => ({ ...prev, level: newLvl }));
                        }}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-stone-950/80 border border-amber-900/50 text-stone-100 focus:outline-none focus:border-amber-500 text-sm font-mono text-center"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-amber-300 mb-1.5">
                        {t.race}
                      </label>
                      <select
                        value={formData.race}
                        onChange={(e) => setFormData({ ...formData, race: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-stone-950/80 border border-amber-900/50 text-stone-100 focus:outline-none focus:border-amber-500 text-sm"
                      >
                        {BG3_RACES.map(r => (
                          <option key={r} value={r}>{r}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-amber-300 mb-1.5">
                        {t.className} (Hit Die d{CLASS_HIT_DIE_MAP[formData.class_name] || 8})
                      </label>
                      <select
                        value={formData.class_name}
                        onChange={(e) => {
                          const nextCls = e.target.value;
                          if (!editingCharId) {
                            handleApplyClassDefaults(nextCls, formData.level);
                          } else {
                            setFormData(prev => ({ ...prev, class_name: nextCls }));
                          }
                        }}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-stone-950/80 border border-amber-900/50 text-stone-100 focus:outline-none focus:border-amber-500 text-sm"
                      >
                        {BG3_CLASSES.map(c => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-center">
                    <div className="sm:col-span-3">
                      <label className="block text-xs font-semibold text-amber-300 mb-1.5">
                        {t.avatarUrl}
                      </label>
                      <input
                        type="text"
                        value={formData.avatar_url}
                        onChange={(e) => setFormData({ ...formData, avatar_url: e.target.value })}
                        placeholder={t.avatarPlaceholder}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-stone-950/80 border border-amber-900/50 text-stone-100 placeholder-stone-500 focus:outline-none focus:border-amber-500 text-sm"
                      />
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-stone-950 border border-amber-700/40 overflow-hidden flex items-center justify-center flex-shrink-0">
                        {formData.avatar_url ? (
                          <img src={formData.avatar_url} alt="Preview" className="w-full h-full object-cover" />
                        ) : (
                          <User className="w-5 h-5 text-stone-600" />
                        )}
                      </div>
                      <div className="flex-1">
                        <label className="block text-[11px] font-semibold text-amber-300 mb-1">Renk</label>
                        <input
                          type="color"
                          value={formData.color}
                          onChange={(e) => setFormData({ ...formData, color: e.target.value })}
                          className="w-full h-9 rounded-lg bg-stone-950 border border-amber-900/50 cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-amber-300 mb-1.5">
                        {t.tokenSize}
                      </label>
                      <div className="grid grid-cols-4 gap-2">
                        {[
                          { val: 1, label: '1x1 (Medium)' },
                          { val: 2, label: '2x2 (Large)' },
                          { val: 3, label: '3x3 (Huge)' },
                          { val: 4, label: '4x4 (Garg.)' }
                        ].map(opt => (
                          <button
                            key={opt.val}
                            type="button"
                            onClick={() => setFormData({ ...formData, token_size: opt.val })}
                            className={`py-2 px-2 rounded-lg text-[11px] font-mono border transition ${
                              Number(formData.token_size) === opt.val
                                ? 'bg-amber-600 text-stone-950 font-bold border-amber-400'
                                : 'bg-stone-950/70 text-stone-300 border-stone-800 hover:border-amber-700'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-amber-300 mb-1.5">
                        {t.visionRange}
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="60"
                        value={formData.vision_range}
                        onChange={(e) =>
                          setFormData({ ...formData, vision_range: Math.max(1, Math.min(60, Number(e.target.value) || 6)) })
                        }
                        className="w-full px-3.5 py-2 rounded-xl bg-stone-950/80 border border-amber-900/50 text-stone-100 font-mono text-sm focus:outline-none focus:border-amber-500"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: 6 ABILITY SCORES */}
              {builderTab === 'stats' && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-stone-400 font-sans">
                      BG3 (5e) Modifier = floor((Stat - 10) / 2)
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleRollAllStats}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-950/60 hover:bg-amber-900/80 text-amber-300 border border-amber-700/50 text-xs transition"
                      >
                        <Dices className="w-3.5 h-3.5" />
                        {t.rollStats}
                      </button>
                      <button
                        type="button"
                        onClick={handleStandardArray}
                        className="px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-600/50 text-xs transition"
                      >
                        {t.standardArray}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
                    {BG3_ABILITY_KEYS.map((upperKey) => {
                      const statKey = upperKey.toLowerCase();
                      const val = Number(formData[statKey]) || 10;
                      const mod = getAbilityModifier(val);
                      return (
                        <div
                          key={upperKey}
                          className="flex flex-col items-center p-3 rounded-xl bg-stone-950/75 border border-amber-900/40"
                        >
                          <span className="text-xs font-bold text-amber-400 uppercase mb-2">
                            {ABILITY_LABELS[statKey]?.[lang] || upperKey}
                          </span>
                          <input
                            type="number"
                            min="1"
                            max="30"
                            value={formData[statKey]}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                [statKey]: Math.max(1, Math.min(30, Number(e.target.value) || 10))
                              })
                            }
                            className="w-16 text-center bg-stone-900 rounded-lg border border-stone-700 py-1.5 text-base font-mono font-bold text-stone-100 focus:outline-none focus:border-amber-500"
                          />
                          <span
                            className={`mt-2 px-2.5 py-0.5 rounded-full text-xs font-mono font-bold ${
                              mod > 0
                                ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-700/50'
                                : mod < 0
                                  ? 'bg-red-950/80 text-red-300 border border-red-700/50'
                                  : 'bg-stone-800 text-stone-300'
                            }`}
                          >
                            {formatSigned(mod)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 3: COMBAT, SAVING THROWS & DEFENSES */}
              {builderTab === 'combat' && (
                <div className="space-y-5">
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-semibold text-amber-300">{t.maxHp}</label>
                        <button
                          type="button"
                          onClick={handleAutoCalcHp}
                          className="text-[10px] text-amber-400 hover:underline"
                        >
                          {t.calcHpBtn}
                        </button>
                      </div>
                      <input
                        type="number"
                        min="1"
                        value={formData.max_hp}
                        onChange={(e) => {
                          const v = Math.max(1, Number(e.target.value) || 1);
                          setFormData(prev => ({
                            ...prev,
                            max_hp: v,
                            current_hp: editingCharId ? Math.min(prev.current_hp, v) : v
                          }));
                        }}
                        className="w-full px-3 py-2 rounded-xl bg-stone-950/80 border border-amber-900/50 text-stone-100 font-mono text-sm text-center"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-amber-300 mb-1">
                        {t.currentHp}
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={formData.current_hp}
                        onChange={(e) =>
                          setFormData({ ...formData, current_hp: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-stone-950/80 border border-amber-900/50 text-stone-100 font-mono text-sm text-center"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-sky-300 mb-1">
                        {t.tempHp}
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={formData.temp_hp}
                        onChange={(e) =>
                          setFormData({ ...formData, temp_hp: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-stone-950/80 border border-sky-900/50 text-sky-200 font-mono text-sm text-center"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-semibold text-amber-300">{t.baseAc}</label>
                        <button
                          type="button"
                          onClick={handleAutoCalcAc}
                          className="text-[10px] text-amber-400 hover:underline"
                        >
                          {t.calcAcBtn}
                        </button>
                      </div>
                      <input
                        type="number"
                        min="1"
                        value={formData.ac}
                        onChange={(e) => setFormData({ ...formData, ac: Math.max(1, Number(e.target.value) || 10) })}
                        className="w-full px-3 py-2 rounded-xl bg-stone-950/80 border border-amber-900/50 text-stone-100 font-mono text-sm text-center"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-amber-300 mb-1">
                        {t.speed}
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="5"
                        value={formData.speed}
                        onChange={(e) => setFormData({ ...formData, speed: Math.max(0, Number(e.target.value) || 30) })}
                        className="w-full px-3 py-2 rounded-xl bg-stone-950/80 border border-amber-900/50 text-stone-100 font-mono text-sm text-center"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-amber-300 mb-1">
                        {t.initBonus}
                      </label>
                      <input
                        type="number"
                        value={formData.initiative_bonus}
                        onChange={(e) => setFormData({ ...formData, initiative_bonus: Number(e.target.value) || 0 })}
                        className="w-full px-3 py-2 rounded-xl bg-stone-950/80 border border-amber-900/50 text-stone-100 font-mono text-sm text-center"
                      />
                    </div>
                  </div>

                  {/* BG3 Action Economy Settings */}
                  <div className="p-3.5 rounded-xl bg-stone-950/60 border border-emerald-900/40 space-y-3">
                    <div className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
                      <span>⚡</span>
                      <span>{t.actionEconomyTitle}</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-emerald-300 mb-1">
                          {t.maxActions}
                        </label>
                        <input
                          type="number"
                          min="0"
                          max="10"
                          value={formData.max_actions ?? 1}
                          onChange={(e) => {
                            const n = parseInt(e.target.value, 10);
                            setFormData({ ...formData, max_actions: Number.isFinite(n) ? Math.max(0, Math.min(10, n)) : 0 });
                          }}
                          className="w-full px-3 py-2 rounded-xl bg-stone-950/80 border border-emerald-900/50 text-stone-100 font-mono text-sm text-center"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-orange-300 mb-1">
                          {t.maxBonusActions}
                        </label>
                        <input
                          type="number"
                          min="0"
                          max="10"
                          value={formData.max_bonus_actions ?? 1}
                          onChange={(e) => {
                            const n = parseInt(e.target.value, 10);
                            setFormData({ ...formData, max_bonus_actions: Number.isFinite(n) ? Math.max(0, Math.min(10, n)) : 0 });
                          }}
                          className="w-full px-3 py-2 rounded-xl bg-stone-950/80 border border-orange-900/50 text-stone-100 font-mono text-sm text-center"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-purple-300 mb-1">
                          {t.maxReactions}
                        </label>
                        <input
                          type="number"
                          min="0"
                          max="10"
                          value={formData.max_reactions ?? 1}
                          onChange={(e) => {
                            const n = parseInt(e.target.value, 10);
                            setFormData({ ...formData, max_reactions: Number.isFinite(n) ? Math.max(0, Math.min(10, n)) : 0 });
                          }}
                          className="w-full px-3 py-2 rounded-xl bg-stone-950/80 border border-purple-900/50 text-stone-100 font-mono text-sm text-center"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-amber-300 mb-1">
                          {t.extraAttacks}
                        </label>
                        <input
                          type="number"
                          min="1"
                          max="10"
                          value={formData.extra_attacks ?? 1}
                          onChange={(e) => {
                            const n = parseInt(e.target.value, 10);
                            setFormData({ ...formData, extra_attacks: Number.isFinite(n) ? Math.max(1, Math.min(10, n)) : 1 });
                          }}
                          className="w-full px-3 py-2 rounded-xl bg-stone-950/80 border border-amber-900/50 text-stone-100 font-mono text-sm text-center"
                        />
                      </div>
                    </div>
                    <label className="flex items-center gap-2 text-xs text-stone-300 cursor-pointer pt-1">
                      <input
                        type="checkbox"
                        checked={
                          formData.common_action_overrides?.dash === 'bonus_action' &&
                          formData.common_action_overrides?.disengage === 'bonus_action' &&
                          formData.common_action_overrides?.hide === 'bonus_action'
                        }
                        onChange={(e) => {
                          const nextOv = { ...(formData.common_action_overrides || {}) };
                          if (e.target.checked) {
                            nextOv.dash = 'bonus_action';
                            nextOv.disengage = 'bonus_action';
                            nextOv.hide = 'bonus_action';
                          } else {
                            delete nextOv.dash;
                            delete nextOv.disengage;
                            delete nextOv.hide;
                          }
                          setFormData({ ...formData, common_action_overrides: nextOv });
                        }}
                        className="rounded border-stone-700 bg-stone-900 text-amber-500"
                      />
                      <span>{t.cunningActionLabel}</span>
                    </label>
                  </div>

                  {/* Saving Throw Proficiencies */}
                  <div className="p-3.5 rounded-xl bg-stone-950/60 border border-amber-900/35">
                    <div className="text-xs font-semibold text-amber-300 mb-2.5 flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5" />
                      {t.savingThrows}
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                      {BG3_ABILITY_KEYS.map((upperKey) => {
                        const lowKey = upperKey.toLowerCase();
                        const isProf = Array.isArray(formData.saving_throw_proficiencies) && formData.saving_throw_proficiencies.includes(upperKey);
                        const totalSave = getAbilityModifier(formData[lowKey]) + (isProf ? profBonus : 0);
                        return (
                          <button
                            key={upperKey}
                            type="button"
                            onClick={() => toggleSaveProficiency(upperKey)}
                            className={`p-2 rounded-lg border text-center font-mono transition ${
                              isProf
                                ? 'bg-amber-600/25 border-amber-500 text-amber-200'
                                : 'bg-stone-900/70 border-stone-800 text-stone-400 hover:border-stone-600'
                            }`}
                          >
                            <span className="uppercase text-[10px] block font-bold">
                              {isProf ? '★ ' : ''}{upperKey}
                            </span>
                            <span className="text-xs font-bold">{formatSigned(totalSave)}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Resistances, Vulnerabilities & Immunities */}
                  <div className="p-3.5 rounded-xl bg-stone-950/60 border border-amber-900/35">
                    <div className="text-xs font-semibold text-amber-300 mb-3 flex items-center gap-1.5">
                      <Heart className="w-3.5 h-3.5" />
                      {t.defensesTitle}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {CANONICAL_DAMAGE_TYPES.map((dmgType) => {
                        const isRes = formData.resistances.includes(dmgType);
                        const isVuln = formData.vulnerabilities.includes(dmgType);
                        const isImm = formData.immunities.includes(dmgType);
                        const label = DAMAGE_TYPE_LABELS[dmgType]?.[lang] || dmgType;

                        return (
                          <div
                            key={dmgType}
                            className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-stone-900/70 border border-stone-800 text-xs"
                          >
                            <span className="text-stone-200 font-medium capitalize">{label}</span>
                            <div className="flex items-center gap-1 font-mono text-[10px]">
                              <button
                                type="button"
                                onClick={() => setDamageDefenseState(dmgType, 'resist')}
                                className={`px-1.5 py-0.5 rounded border transition ${
                                  isRes
                                    ? 'bg-sky-600 text-white border-sky-400 font-bold'
                                    : 'bg-stone-950 text-stone-500 border-stone-800 hover:text-sky-300'
                                }`}
                              >
                                Res
                              </button>
                              <button
                                type="button"
                                onClick={() => setDamageDefenseState(dmgType, 'vuln')}
                                className={`px-1.5 py-0.5 rounded border transition ${
                                  isVuln
                                    ? 'bg-orange-600 text-white border-orange-400 font-bold'
                                    : 'bg-stone-950 text-stone-500 border-stone-800 hover:text-orange-300'
                                }`}
                              >
                                Vuln
                              </button>
                              <button
                                type="button"
                                onClick={() => setDamageDefenseState(dmgType, 'immune')}
                                className={`px-1.5 py-0.5 rounded border transition ${
                                  isImm
                                    ? 'bg-emerald-600 text-white border-emerald-400 font-bold'
                                    : 'bg-stone-950 text-stone-500 border-stone-800 hover:text-emerald-300'
                                }`}
                              >
                                Imm
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: SPELL SLOTS (LV 1-9) & PRESET ASSIGNMENT */}
              {builderTab === 'spells' && (
                <div className="space-y-5">
                  {/* Spellcasting Ability + Auto-fill */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end p-3.5 rounded-xl bg-stone-950/60 border border-amber-900/35">
                    <div>
                      <label className="block text-xs font-semibold text-amber-300 mb-1.5">
                        {t.spellAbilityLabel}
                      </label>
                      <select
                        value={formData.spellcasting_ability}
                        onChange={(e) => setFormData({ ...formData, spellcasting_ability: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-stone-900 border border-stone-700 text-stone-100 text-xs"
                      >
                        <option value="none">Yok / Non-Caster</option>
                        <option value="int">INT ({formatSigned(intMod)})</option>
                        <option value="wis">WIS ({formatSigned(wisMod)})</option>
                        <option value="cha">CHA ({formatSigned(chaMod)})</option>
                      </select>
                    </div>
                    <button
                      type="button"
                      onClick={handleAutoFillSlots}
                      className="py-2 px-3 rounded-lg bg-violet-950/70 hover:bg-violet-900/80 border border-violet-600/50 text-violet-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition"
                    >
                      <Zap className="w-3.5 h-3.5" />
                      {t.autoSlotsBtn}
                    </button>
                    <button
                      type="button"
                      onClick={handleClearSlots}
                      className="py-2 px-3 rounded-lg bg-stone-800 hover:bg-stone-700 border border-stone-600 text-stone-300 text-xs font-semibold transition"
                    >
                      {t.clearSlotsBtn}
                    </button>
                  </div>

                  {/* Level 1-9 Spell Slots */}
                  <div className="p-3.5 rounded-xl bg-stone-950/60 border border-amber-900/35">
                    <div className="text-xs font-semibold text-amber-300 mb-2.5">{t.spellSlotsLabel}</div>
                    <div className="grid grid-cols-3 sm:grid-cols-9 gap-2">
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((lvl) => {
                        const slotObj = formData.spell_slots[String(lvl)] || { max: 0, current: 0 };
                        return (
                          <div
                            key={lvl}
                            className="p-2 rounded-lg bg-stone-900/80 border border-stone-800 text-center font-mono"
                          >
                            <span className="text-[10px] text-amber-400 font-bold block mb-1">Lv {lvl}</span>
                            <input
                              type="number"
                              min="0"
                              max="20"
                              title={`Lv ${lvl} Max`}
                              value={slotObj.max}
                              onChange={(e) => {
                                const newMax = Math.max(0, Math.min(20, Number(e.target.value) || 0));
                                setFormData(prev => ({
                                  ...prev,
                                  spell_slots: normalizeBg3SpellSlots({
                                    ...prev.spell_slots,
                                    [String(lvl)]: {
                                      max: newMax,
                                      current: Math.min(newMax, slotObj.current || newMax)
                                    }
                                  })
                                }));
                              }}
                              className="w-full text-center bg-stone-950 border border-stone-700 rounded py-1 text-xs text-stone-100 mb-1"
                            />
                            <span className="text-[9px] text-stone-500 block">Cur: {slotObj.current}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Assign Spells & Weapons */}
                  <div className="p-3.5 rounded-xl bg-stone-950/60 border border-amber-900/35 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-amber-300">
                        {t.assignPresetsLabel} ({formData.presets.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowCustomPreset(!showCustomPreset)}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-950/70 hover:bg-emerald-900/70 text-emerald-300 border border-emerald-700/50 text-[11px] transition"
                      >
                        <Plus className="w-3 h-3" />
                        {t.customWeaponTitle}
                      </button>
                    </div>

                    {showCustomPreset && (
                      <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 p-3 rounded-lg bg-stone-900 border border-emerald-800/50">
                        <input
                          type="text"
                          placeholder="Adı (Örn: Alevli Kılıç)"
                          value={customPreset.name}
                          onChange={(e) => setCustomPreset({ ...customPreset, name: e.target.value })}
                          className="col-span-2 px-2.5 py-1.5 rounded bg-stone-950 border border-stone-700 text-xs text-stone-100"
                        />
                        <input
                          type="text"
                          placeholder="Zar (1d8)"
                          value={customPreset.damageDice}
                          onChange={(e) => setCustomPreset({ ...customPreset, damageDice: e.target.value })}
                          className="px-2.5 py-1.5 rounded bg-stone-950 border border-stone-700 text-xs text-stone-100 font-mono"
                        />
                        <select
                          value={customPreset.damageType}
                          onChange={(e) => setCustomPreset({ ...customPreset, damageType: e.target.value })}
                          className="px-2 py-1.5 rounded bg-stone-950 border border-stone-700 text-xs text-stone-100"
                        >
                          {CANONICAL_DAMAGE_TYPES.map(dt => (
                            <option key={dt} value={dt}>{dt}</option>
                          ))}
                        </select>
                        <select
                          value={customPreset.statType}
                          onChange={(e) => setCustomPreset({ ...customPreset, statType: e.target.value })}
                          className="px-2 py-1.5 rounded bg-stone-950 border border-stone-700 text-xs text-stone-100"
                        >
                          {['STR', 'DEX', 'INT', 'WIS', 'CHA'].map(s => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={creatingPreset}
                          onClick={handleCreateCustomPreset}
                          className="px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-stone-950 font-bold text-xs transition"
                        >
                          {creatingPreset ? '...' : '+ Ekle'}
                        </button>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative flex-1 min-w-[180px]">
                        <Search className="w-3.5 h-3.5 text-stone-500 absolute left-3 top-2.5" />
                        <input
                          type="text"
                          value={presetSearch}
                          onChange={(e) => setPresetSearch(e.target.value)}
                          placeholder={t.searchPresetsPlaceholder}
                          className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-stone-900 border border-stone-800 text-xs text-stone-200 focus:outline-none focus:border-amber-500"
                        />
                      </div>
                      <div className="flex items-center gap-1 text-[11px]">
                        {[
                          { id: 'all', label: 'Tümü' },
                          { id: 'weapon', label: 'Silah/Saldırı' },
                          { id: 'spell', label: 'Büyü' }
                        ].map(f => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setPresetFilter(f.id)}
                            className={`px-2.5 py-1.5 rounded-lg border ${
                              presetFilter === f.id
                                ? 'bg-amber-600/25 border-amber-500 text-amber-200'
                                : 'bg-stone-900 border-stone-800 text-stone-400'
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {loadingPresets ? (
                      <div className="py-6 text-center text-xs text-stone-400">
                        <RefreshCw className="w-4 h-4 animate-spin inline mr-2 text-amber-400" />
                        Yükleniyor...
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-56 overflow-y-auto pr-1">
                        {filteredPresets.map((p) => {
                          const selected = formData.presets.includes(p.id);
                          const isSpell = p.isSpell || p.category === 'spell' || Number(p.baseSpellLevel) > 0;
                          const dmgSummary = Array.isArray(p.damageChannels) && p.damageChannels[0]
                            ? `${p.damageChannels[0].dice || ''} ${p.damageChannels[0].type || ''}`
                            : '';

                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => togglePresetSelection(p.id)}
                              className={`text-left p-2.5 rounded-lg border transition flex items-start justify-between gap-2 ${
                                selected
                                  ? 'bg-amber-600/20 border-amber-500 text-amber-100'
                                  : 'bg-stone-900/70 border-stone-800 text-stone-300 hover:border-stone-600'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-bold truncate">{p.name}</div>
                                <div className="text-[10px] text-stone-400 font-mono truncate">
                                  {isSpell ? `Lv${p.baseSpellLevel || 0} Spell` : 'Weapon'} {dmgSummary ? `• ${dmgSummary}` : ''}
                                </div>
                              </div>
                              {selected && <CheckCircle className="w-3.5 h-3.5 text-amber-400 flex-shrink-0 mt-0.5" />}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 5: INVENTORY & 8-SLOT EQUIPMENT */}
              {builderTab === 'equipment' && (
                <div className="space-y-4">
                  {/* Live AC & Passive Bonuses Breakdown Bar */}
                  <div className="p-3.5 rounded-xl bg-black/50 border border-amber-800/40 flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="text-xs font-bold text-amber-300 font-mono">
                        🛡️ {effectiveStats.acBreakdown}
                      </div>
                      <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
                        {effectiveStats.savingThrowBonus > 0 && (
                          <span className="px-2 py-0.5 rounded bg-violet-950/70 border border-violet-600/40 text-violet-200">
                            ✨ +{effectiveStats.savingThrowBonus} Save Bonus
                          </span>
                        )}
                        {effectiveStats.speedBonus !== 0 && (
                          <span className="px-2 py-0.5 rounded bg-sky-950/70 border border-sky-600/40 text-sky-200">
                            🏃 {formatSigned(effectiveStats.speedBonus)} ft Hız
                          </span>
                        )}
                        {effectiveStats.visionRangeBonus !== 0 && (
                          <span className="px-2 py-0.5 rounded bg-emerald-950/70 border border-emerald-600/40 text-emerald-200">
                            👁️ {formatSigned(effectiveStats.visionRangeBonus)} Kare Görüş
                          </span>
                        )}
                        {effectiveStats.itemResistances?.map(r => (
                          <span key={`eqres-${r}`} className="px-2 py-0.5 rounded bg-sky-950/70 border border-sky-500/40 text-sky-200">
                            🛡️ Direnç: {r}
                          </span>
                        ))}
                      </div>
                    </div>

                    <label className="flex items-center gap-2 text-xs text-stone-300 font-sans">
                      <span className="text-[11px] text-amber-300/90 font-semibold">
                        {lang === 'tr' ? 'Manuel AC Override:' : 'Manual AC Override:'}
                      </span>
                      <input
                        type="number"
                        min="1"
                        max="50"
                        placeholder={lang === 'tr' ? 'Oto' : 'Auto'}
                        value={normalizeAcOverrideEsm(formData.ac_override) ?? ''}
                        onChange={(e) => {
                          setFormData(prev => ({
                            ...prev,
                            ac_override: normalizeAcOverrideEsm(e.target.value)
                          }));
                        }}
                        className="w-20 px-2.5 py-1.5 rounded-lg bg-stone-950 border border-amber-900/50 text-stone-100 font-mono text-xs text-center"
                      />
                    </label>
                  </div>

                  {/* Conflict / Requirement Warnings */}
                  {(equipWarnings.length > 0 || effectiveStats.minStrengthWarning || effectiveStats.stealthDisadvantage) && (
                    <div className="p-3 rounded-xl bg-amber-950/40 border border-amber-600/50 text-amber-200 text-xs space-y-1">
                      {equipWarnings.map((w, idx) => (
                        <div key={`warn-${idx}`}>⚠️ {w}</div>
                      ))}
                      {effectiveStats.minStrengthWarning && (
                        <div>⚠️ {effectiveStats.minStrengthWarning}</div>
                      )}
                      {effectiveStats.stealthDisadvantage && (
                        <div>⚠️ {lang === 'tr' ? 'Kuşanılan zırh Gizlilik (Stealth) zarlarında Dezavantaj verir.' : 'Equipped armor imposes Disadvantage on Stealth checks.'}</div>
                      )}
                    </div>
                  )}

                  {/* 8 Equipment Slots Grid */}
                  <div>
                    <h4 className="text-xs font-cinzel font-bold text-amber-300 mb-2">
                      {lang === 'tr' ? 'Kuşanılmış Ekipman (8 BG3 Yuvası)' : 'Equipped Gear (8 BG3 Slots)'}
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                      {EQUIPMENT_SLOTS.map((slot) => {
                        const eqItem = effectiveStats.equippedBySlot?.[slot] || null;
                        const rStyle = eqItem
                          ? (RARITY_STYLES[eqItem.rarity || 'common'] || RARITY_STYLES.common)
                          : { card: 'border-stone-800/80 border-dashed bg-stone-950/50', badge: '', label: '' };
                        const slotTitle = (EQUIPMENT_SLOT_LABELS[lang] || EQUIPMENT_SLOT_LABELS.tr)[slot] || slot;

                        return (
                          <div
                            key={slot}
                            className={`p-2.5 rounded-xl border transition min-h-[68px] flex flex-col justify-between ${rStyle.card}`}
                            title={eqItem?.description || ''}
                          >
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="text-[10px] font-bold uppercase tracking-wide text-stone-400">
                                {slotTitle}
                              </span>
                              {eqItem && (
                                <button
                                  type="button"
                                  onClick={() => handleUnequipSlot(slot)}
                                  className="px-1.5 py-0.5 rounded bg-red-950/60 hover:bg-red-800/70 text-red-300 border border-red-700/40 text-[10px]"
                                  title={lang === 'tr' ? 'Çantaya Çıkar' : 'Unequip'}
                                >
                                  ✕
                                </button>
                              )}
                            </div>
                            {eqItem ? (
                              <div className="mt-1">
                                <div className="text-xs font-bold text-stone-100 truncate">{eqItem.name}</div>
                                <div className="text-[10px] text-stone-400 font-mono truncate">
                                  {formatItemShortSpecEsm(eqItem)}
                                </div>
                              </div>
                            ) : (
                              <div className="text-[11px] text-stone-600 italic mt-1">
                                — {lang === 'tr' ? 'Boş' : 'Empty'} —
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Two Columns: Bag & Item Library */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {/* Bag List */}
                    <div className="p-3.5 rounded-xl bg-black/45 border border-stone-800 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-bold text-amber-300">
                          🎒 {lang === 'tr' ? `Çanta (${formData.inventory.length} Eşya)` : `Backpack (${formData.inventory.length} Items)`}
                        </h4>
                      </div>
                      {formData.inventory.length === 0 ? (
                        <p className="text-xs text-stone-500 italic py-4 text-center">
                          {lang === 'tr' ? 'Çanta boş. Sağdaki kütüphaneden eşya ekleyebilirsiniz.' : 'Bag is empty. Add items from the library.'}
                        </p>
                      ) : (
                        <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                          {formData.inventory.map((entry) => {
                            const it = entry.item || resolveCatalogItemEsm(entry.itemId, itemsCatalog);
                            if (!it) return null;
                            const allowed = getAllowedSlotsForItemEsm(it);
                            const rStyle = RARITY_STYLES[it.rarity || 'common'] || RARITY_STYLES.common;
                            const eqLabel = entry.equippedSlot
                              ? ((EQUIPMENT_SLOT_LABELS[lang] || EQUIPMENT_SLOT_LABELS.tr)[entry.equippedSlot] || entry.equippedSlot)
                              : null;

                            return (
                              <div
                                key={entry.invId}
                                className={`flex items-center justify-between gap-2 p-2 rounded-lg border ${rStyle.card}`}
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="text-xs font-bold text-stone-100 truncate">{it.name}</span>
                                    {entry.quantity > 1 && (
                                      <span className="text-[10px] font-mono text-stone-400">x{entry.quantity}</span>
                                    )}
                                    {eqLabel && (
                                      <span className="px-1.5 py-0.5 rounded bg-amber-900/50 border border-amber-500/40 text-amber-200 text-[9px] font-bold">
                                        {eqLabel}
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[10px] text-stone-400 font-mono truncate">
                                    {formatItemShortSpecEsm(it)}
                                  </div>
                                </div>
                                <div className="flex items-center gap-1 flex-shrink-0">
                                  {entry.equippedSlot ? (
                                    <button
                                      type="button"
                                      onClick={() => handleUnequipSlot(entry.equippedSlot)}
                                      className="px-2 py-1 rounded bg-stone-800 hover:bg-stone-700 text-stone-200 text-[10px] font-semibold"
                                    >
                                      {lang === 'tr' ? 'Çıkar' : 'Unequip'}
                                    </button>
                                  ) : allowed.slice(0, 2).map(sl => (
                                    <button
                                      key={sl}
                                      type="button"
                                      onClick={() => handleEquipBagItem(entry.invId, sl)}
                                      className="px-2 py-1 rounded bg-amber-700/30 hover:bg-amber-600/50 text-amber-200 border border-amber-600/40 text-[10px] font-semibold"
                                    >
                                      {allowed.length === 1
                                        ? (lang === 'tr' ? 'Kuşan' : 'Equip')
                                        : ((EQUIPMENT_SLOT_LABELS[lang] || EQUIPMENT_SLOT_LABELS.tr)[sl]?.replace(/^[^\s]+\s/, '') || sl)}
                                    </button>
                                  ))}
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveItemFromBag(entry.invId)}
                                    className="px-1.5 py-1 rounded bg-red-950/50 hover:bg-red-900/60 text-red-300 border border-red-800/40 text-[10px]"
                                    title={lang === 'tr' ? 'Çantadan Sil' : 'Remove'}
                                  >
                                    🗑
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Central Items Library Picker */}
                    <div className="p-3.5 rounded-xl bg-black/45 border border-stone-800 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-xs font-bold text-sky-300">
                          ⚒️ {lang === 'tr' ? `Eşya Kütüphanesi (${itemsCatalog.filter(it => it && it.is_player_visible === true).length})` : `Item Library (${itemsCatalog.filter(it => it && it.is_player_visible === true).length})`}
                        </h4>
                      </div>
                      <div className="flex gap-2">
                        <div className="relative flex-1">
                          <Search className="w-3.5 h-3.5 text-stone-500 absolute left-2.5 top-2" />
                          <input
                            type="text"
                            value={itemSearch}
                            onChange={(e) => setItemSearch(e.target.value)}
                            placeholder={lang === 'tr' ? 'Silah, zırh, kalkan veya takı ara...' : 'Search weapons, armor, shields, accessories...'}
                            className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-stone-950 border border-stone-700 text-stone-100 text-xs"
                          />
                        </div>
                        <select
                          value={itemTypeFilter}
                          onChange={(e) => setItemTypeFilter(e.target.value)}
                          className="px-2.5 py-1.5 rounded-lg bg-stone-950 border border-stone-700 text-stone-200 text-xs"
                        >
                          <option value="all">{lang === 'tr' ? 'Tümü' : 'All'}</option>
                          <option value="weapon">{lang === 'tr' ? 'Silah' : 'Weapon'}</option>
                          <option value="armor">{lang === 'tr' ? 'Zırh' : 'Armor'}</option>
                          <option value="shield">{lang === 'tr' ? 'Kalkan' : 'Shield'}</option>
                          <option value="accessory">{lang === 'tr' ? 'Takı' : 'Accessory'}</option>
                          <option value="consumable">{lang === 'tr' ? 'Tüketim' : 'Consumable'}</option>
                        </select>
                      </div>

                      {loadingItems ? (
                        <p className="text-xs text-stone-400 text-center py-4">{lang === 'tr' ? 'Eşyalar yükleniyor...' : 'Loading items...'}</p>
                      ) : filteredItemsCatalog.length === 0 ? (
                        <p className="text-xs text-stone-500 italic text-center py-4">{lang === 'tr' ? 'Eşleşen eşya bulunamadı.' : 'No matching items found.'}</p>
                      ) : (
                        <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                          {filteredItemsCatalog.map((it) => {
                            const rStyle = RARITY_STYLES[it.rarity || 'common'] || RARITY_STYLES.common;
                            return (
                              <div
                                key={it.id || it.slug || it.name}
                                className={`flex items-center justify-between gap-2 p-2 rounded-lg border ${rStyle.card}`}
                                title={it.description || ''}
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-xs font-bold text-stone-100 truncate">{it.name}</span>
                                    <span className={`text-[9px] px-1.5 py-0.2 rounded border ${rStyle.badge}`}>
                                      {rStyle.label}
                                    </span>
                                  </div>
                                  <div className="text-[10px] text-stone-400 font-mono truncate">
                                    {formatItemShortSpecEsm(it)}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleAddItemToBag(it)}
                                  className="px-2.5 py-1 rounded bg-sky-900/40 hover:bg-sky-700/50 text-sky-200 border border-sky-600/40 text-[10px] font-semibold flex-shrink-0"
                                >
                                  + {lang === 'tr' ? 'Çantaya Ekle' : 'Add'}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Submit Action Footer */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-amber-900/30">
                <button
                  type="button"
                  onClick={() => {
                    setEditingCharId(null);
                    setStep('character');
                  }}
                  className="px-4 py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-semibold transition"
                >
                  {t.cancel}
                </button>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={savingChar}
                    onClick={() => handleSaveCharacter(false)}
                    className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-950/70 hover:bg-amber-900/70 text-amber-200 border border-amber-600/60 font-semibold text-xs transition disabled:opacity-50"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {t.saveOnly}
                  </button>

                  <button
                    type="submit"
                    disabled={savingChar}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 via-emerald-500 to-emerald-700 text-stone-950 font-cinzel font-bold text-xs tracking-wider shadow-lg hover:brightness-110 disabled:opacity-50 transition"
                  >
                    {savingChar ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <CheckCircle className="w-4 h-4" />
                    )}
                    {editingCharId ? t.saveAndPlay : t.createAndPlay}
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}

      </main>

      {/* Footer */}
      <footer className="relative z-10 w-full py-4 text-center border-t border-amber-900/20 bg-black/40 text-[11px] text-stone-500 font-sans">
        WebDND &bull; Baldur&apos;s Gate 3 &amp; D&amp;D 5e Tabletop Experience &bull; Next.js &amp; Tailwind CSS
      </footer>

    </div>
  );
}
