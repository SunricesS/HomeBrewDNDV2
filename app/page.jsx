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
  slashing: { tr: 'Slashing', en: 'Slashing' },
  piercing: { tr: 'Piercing', en: 'Piercing' },
  bludgeoning: { tr: 'Bludgeoning', en: 'Bludgeoning' },
  fire: { tr: 'Fire', en: 'Fire' },
  cold: { tr: 'Cold', en: 'Cold' },
  lightning: { tr: 'Lightning', en: 'Lightning' },
  thunder: { tr: 'Thunder', en: 'Thunder' },
  acid: { tr: 'Acid', en: 'Acid' },
  poison: { tr: 'Poison', en: 'Poison' },
  necrotic: { tr: 'Necrotic', en: 'Necrotic' },
  radiant: { tr: 'Radiant', en: 'Radiant' },
  psychic: { tr: 'Psychic', en: 'Psychic' },
  force: { tr: 'Force', en: 'Force' }
};

const ABILITY_LABELS = {
  str: { tr: 'STR', en: 'STR' },
  dex: { tr: 'DEX', en: 'DEX' },
  con: { tr: 'CON', en: 'CON' },
  int: { tr: 'INT', en: 'INT' },
  wis: { tr: 'WIS', en: 'WIS' },
  cha: { tr: 'CHA', en: 'CHA' }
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

const EQUIPMENT_SLOT_LABELS_EN = {
  mainHand: '⚔️ Main Hand',
  offHand: '🛡️ Off-Hand / Shield',
  ranged: '🏹 Ranged',
  armor: '🦺 Armor',
  cloak: '🧥 Cloak',
  amulet: '📿 Amulet',
  ring1: '💍 Ring 1',
  ring2: '💍 Ring 2'
};

const EQUIPMENT_SLOT_LABELS = {
  tr: EQUIPMENT_SLOT_LABELS_EN,
  en: EQUIPMENT_SLOT_LABELS_EN
};

const RARITY_STYLES = {
  common: { badge: 'bg-[#242D40] text-[#C2C9D6] border-slate-200/20', card: 'border-slate-200/15 bg-[#1B2230]', label: 'Common' },
  uncommon: { badge: 'bg-[#34C786]/15 text-[#5CE0A4] border-[#34C786]/[0.45]', card: 'border-[#34C786]/40 bg-[#1B2230]', label: 'Uncommon' },
  rare: { badge: 'bg-[#4CC2E8]/15 text-[#7CD3F0] border-[#4CC2E8]/50', card: 'border-[#4CC2E8]/[0.45] bg-[#1B2230]', label: 'Rare' },
  very_rare: { badge: 'bg-[#9D7BFF]/15 text-[#BDA6FF] border-[#9D7BFF]/50', card: 'border-[#9D7BFF]/[0.45] bg-[#1B2230]', label: 'Very Rare' },
  legendary: { badge: 'bg-[#D4A853]/20 text-[#E6C278] border-[#D4A853]/80', card: 'border-[#D4A853]/70 bg-[#1B2230]', label: 'Legendary' }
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
    return { ok: false, error: 'Item not found.', inventory: inv, equipment: eq, warnings };
  }
  if (!entry.item) entry.item = cloneJsonEsm(resolvedItem);

  const allowed = getAllowedSlotsForItemEsm(resolvedItem);
  if (allowed.length === 0) {
    return { ok: false, error: 'This item cannot be equipped in an equipment slot.', inventory: inv, equipment: eq, warnings };
  }
  let slot = targetSlot;
  if (!slot) {
    slot = (allowed.includes('ring1') && eq.ring1 && !eq.ring2) ? 'ring2' : allowed[0];
  }
  if (!allowed.includes(slot)) {
    return { ok: false, error: `"${resolvedItem.name}" cannot be equipped in that slot.`, inventory: inv, equipment: eq, warnings };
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
    warnings.push(`Off-hand item unequipped because "${resolvedItem.name}" is two-handed.`);
  }
  if (slot === 'offHand') {
    if (eq.mainHand) {
      const mainEntry = inv.find(e => e.invId === eq.mainHand);
      const mainItem = mainEntry?.item || resolveCatalogItemEsm(mainEntry?.itemId, itemsCatalog);
      if (mainItem?.weapon_data?.properties?.includes('two_handed')) {
        if (mainEntry) mainEntry.equippedSlot = null;
        eq.mainHand = null;
        warnings.push(`Two-handed main-hand weapon "${mainItem.name}" was unequipped.`);
      }
    }
    if (resolvedItem.item_type === 'weapon' && !resolvedItem.weapon_data?.properties?.includes('light')) {
      warnings.push(`Note: "${resolvedItem.name}" is not Light; Dual Wielder feat may be required for off-hand wielding.`);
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
        minStrengthWarning = `"${armorItem.name}" requires STR ${aData.minStrength} (current STR: ${effectiveAbilities.str}).`;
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

const TRANSLATIONS_EN = {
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
};

const TRANSLATIONS = {
  tr: TRANSLATIONS_EN,
  en: TRANSLATIONS_EN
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
  const [lang, setLang] = useState('en');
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

  const t = TRANSLATIONS.en;

  useEffect(() => {
    const savedLang = localStorage.getItem('dnd_lang') || 'tr';
    setLang(savedLang);
  }, []);

  const changeLanguage = (newLang) => {
    const nextLang = 'en';
    setLang(nextLang);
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
        alert('Could not delete character.');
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
        setEquipWarnings([res.error || 'Error equipping item.']);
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
        alert('Failed to create preset.');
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
        alert(errBody.error || ('Could not save character.'));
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
      alert('Connection error.');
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
    <div className="relative min-h-screen bg-[#0D1017] text-[#E6E9F0] flex flex-col justify-between overflow-x-hidden selection:bg-[#D4A853]/25">

      {/* Background Decorative Embers & Vignette */}
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-[#D4A853]/[0.06] via-transparent to-[#0D1017]/90" />
      <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-[#D4A853]/35 to-transparent" />

      {/* Top Header Navigation */}
      <header className="relative z-10 w-full px-6 py-5 flex items-center justify-between border-b border-slate-200/10 bg-[#131822]/95 ">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-[#E6C278] to-[#B58B3B] p-0.5 shadow-lg shadow-[#0D1017]/50 flex items-center justify-center">
            <Sword className="w-5 h-5 text-[#0D1017]" />
          </div>
          <div>
            <h1 className="font-cinzel text-xl font-bold tracking-widest text-[#E6C278] drop-shadow-sm">
              {t.title}
            </h1>
            <p className="text-[10px] tracking-wider text-[#D4A853]/[0.85] font-sans uppercase">
              {t.subtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <a
            href="/gallery"
            className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium text-[#C2C9D6] hover:text-[#E6C278] bg-[#1B2230] hover:bg-[#242D40] border border-slate-200/[0.14] transition"
          >
            <ImageIcon className="w-3.5 h-3.5 text-[#D4A853]" />
            <span>{t.galleryLink}</span>
          </a>

          {/* Language Switcher */}
          <div className="flex items-center bg-[#1B2230] rounded-lg p-0.5 border border-slate-200/[0.14] text-xs">
            <button
              onClick={() => changeLanguage('tr')}
              className={`px-2.5 py-1 rounded font-medium transition ${'text-[#9AA4B8] hover:text-[#E6E9F0]'}`}
            >
              TR
            </button>
            <button
              onClick={() => changeLanguage('en')}
              className={`px-2.5 py-1 rounded font-medium transition ${lang === 'en' ? 'bg-[#D4A853] text-[#0D1017] font-bold shadow' : 'text-[#9AA4B8] hover:text-[#E6E9F0]'}`}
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
              <h2 className="font-cinzel text-2xl md:text-3xl font-extrabold text-[#E6E9F0] mb-2 drop-shadow">
                {t.rolePrompt}
              </h2>
              <div className="w-24 h-0.5 bg-gradient-to-r from-transparent via-[#D4A853] to-transparent mx-auto" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full">
              {/* Dungeon Master Card */}
              <div
                onClick={() => startGame('dm')}
                className="group relative cursor-pointer overflow-hidden rounded-2xl bg-gradient-to-b from-[#1B2230] to-[#131822] border border-slate-200/[0.14] hover:border-[#D4A853]/[0.85] p-8 shadow-2xl transition-all duration-300 hover:-translate-y-1 hover:shadow-[#D4A853]/15 flex flex-col justify-between"
              >
                <div className="absolute top-0 right-0 p-6 opacity-10 group-hover:opacity-20 transition-opacity">
                  <Crown className="w-32 h-32 text-[#D4A853]" />
                </div>
                <div>
                  <div className="w-14 h-14 rounded-xl bg-[#D4A853]/[0.12] border border-[#D4A853]/30 flex items-center justify-center mb-5 text-[#D4A853] group-hover:scale-110 transition-transform">
                    <Crown className="w-7 h-7" />
                  </div>
                  <h3 className="font-cinzel text-xl font-bold text-[#E6C278] mb-2">
                    {t.dmTitle}
                  </h3>
                  <p className="text-sm text-[#9AA4B8] leading-relaxed font-sans mb-6">
                    {t.dmDesc}
                  </p>
                </div>
                <button
                  type="button"
                  className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#D4A853] via-[#D4A853] to-[#B58B3B] text-[#0D1017] font-cinzel font-bold text-sm tracking-wide shadow-lg shadow-[#0D1017]/60 group-hover:brightness-110 transition"
                >
                  {t.dmAction}
                </button>
              </div>

              {/* Player Card */}
              <div
                onClick={handleSelectPlayerRole}
                className="group relative cursor-pointer overflow-hidden rounded-2xl bg-gradient-to-b from-[#1B2230] to-[#131822] border border-slate-200/[0.14] hover:border-[#D4A853]/[0.85] p-8 shadow-2xl transition-all duration-300 hover:-translate-y-1 hover:shadow-[#D4A853]/15 flex flex-col justify-between"
              >
                <div className="absolute top-0 right-0 p-6 opacity-10 group-hover:opacity-20 transition-opacity">
                  <Sword className="w-32 h-32 text-[#D4A853]" />
                </div>
                <div>
                  <div className="w-14 h-14 rounded-xl bg-[#D4A853]/[0.12] border border-[#D4A853]/30 flex items-center justify-center mb-5 text-[#D4A853] group-hover:scale-110 transition-transform">
                    <User className="w-7 h-7" />
                  </div>
                  <h3 className="font-cinzel text-xl font-bold text-[#E6C278] mb-2">
                    {t.playerTitle}
                  </h3>
                  <p className="text-sm text-[#9AA4B8] leading-relaxed font-sans mb-6">
                    {t.playerDesc}
                  </p>
                </div>
                <button
                  type="button"
                  className="w-full py-3 px-4 rounded-xl bg-[#242D40] hover:bg-[#2E3951] text-[#E6C278] font-cinzel font-bold text-sm tracking-wide border border-[#D4A853]/[0.38] group-hover:border-[#D4A853] shadow transition"
                >
                  {t.playerAction}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: PROFILE SELECTION */}
        {step === 'profile' && (
          <div className="w-full max-w-xl bg-[#1B2230] border border-[#D4A853]/25 rounded-2xl p-6 sm:p-8 shadow-2xl">
            <div className="flex items-center justify-between pb-4 mb-6 border-b border-slate-200/[0.12]">
              <button
                onClick={() => setStep('role')}
                className="flex items-center gap-1.5 text-xs font-semibold text-[#D4A853] hover:text-[#E6C278] transition"
              >
                <ChevronLeft className="w-4 h-4" />
                {t.back}
              </button>
              <h2 className="font-cinzel text-lg font-bold text-[#E6E9F0]">
                {t.selectProfile}
              </h2>
              <div className="w-12" />
            </div>

            {loadingProfiles ? (
              <div className="flex flex-col items-center justify-center py-12 gap-3 text-[#9AA4B8]">
                <RefreshCw className="w-6 h-6 animate-spin text-[#D4A853]" />
                <p className="text-sm">{t.loadingProfiles}</p>
              </div>
            ) : profiles.length === 0 ? (
              <div className="text-center py-10 text-[#9AA4B8] font-sans">
                {t.noProfiles}
              </div>
            ) : (
              <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                {profiles.map((profile) => (
                  <div
                    key={profile.id}
                    onClick={() => handleChooseProfile(profile)}
                    className="group flex items-center justify-between p-4 rounded-xl bg-[#131822] hover:bg-[#242D40] border border-slate-200/[0.12] hover:border-[#D4A853]/[0.65] cursor-pointer transition-all shadow"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-[#242D40] border border-[#D4A853]/30 flex items-center justify-center text-[#D4A853] font-bold font-cinzel">
                        {profile.username ? profile.username[0].toUpperCase() : 'U'}
                      </div>
                      <div>
                        <h4 className="font-bold text-[#E6E9F0] group-hover:text-[#E6C278] transition">
                          {profile.username}
                        </h4>
                        <span className="inline-block text-[11px] font-sans px-2 py-0.5 rounded bg-[#242D40] text-[#E6C278]/90 border border-slate-200/[0.12]">
                          {profile.role || 'player'}
                        </span>
                      </div>
                    </div>
                    <span className="text-xs text-[#D4A853] font-semibold group-hover:translate-x-1 transition-transform">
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
          <div className="w-full max-w-5xl bg-[#1B2230] border border-[#D4A853]/25 rounded-2xl p-6 sm:p-8 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-6 border-b border-slate-200/[0.12]">
              <button
                onClick={() => setStep('profile')}
                className="flex items-center gap-1.5 text-xs font-semibold text-[#D4A853] hover:text-[#E6C278] transition"
              >
                <ChevronLeft className="w-4 h-4" />
                {t.back}
              </button>
              <div className="text-center">
                <h2 className="font-cinzel text-lg font-bold text-[#E6E9F0]">
                  {t.selectCharacter}
                </h2>
                <span className="text-xs text-[#D4A853]/[0.85] font-sans">
                  {selectedProfile?.username}
                </span>
              </div>
              <button
                onClick={handleOpenCreateBuilder}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#27A36C] hover:bg-[#34C786] text-[#E6E9F0] text-xs font-bold shadow transition"
              >
                <Plus className="w-3.5 h-3.5" />
                {t.createNewChar}
              </button>
            </div>

            {loadingCharacters ? (
              <div className="flex flex-col items-center justify-center py-12 gap-3 text-[#9AA4B8]">
                <RefreshCw className="w-6 h-6 animate-spin text-[#D4A853]" />
                <p className="text-sm">{t.loadingCharacters}</p>
              </div>
            ) : characters.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-[#9AA4B8] text-sm mb-6 max-w-md mx-auto">
                  {t.noCharacters}
                </p>
                <button
                  onClick={handleOpenCreateBuilder}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#D4A853] to-[#B58B3B] text-[#0D1017] font-cinzel font-bold text-sm shadow-lg hover:brightness-110 transition"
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
                      className="group relative p-4 rounded-xl bg-[#1B2230] hover:bg-[#242D40] border border-slate-200/[0.14] hover:border-[#D4A853]/75 cursor-pointer transition-all duration-200 shadow-md flex flex-col justify-between"
                    >
                      <div>
                        {/* Header Row with Edit & Delete */}
                        <div className="flex items-start justify-between gap-2 mb-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-12 h-12 rounded-lg overflow-hidden bg-[#242D40] border border-[#D4A853]/[0.38] flex-shrink-0 flex items-center justify-center relative">
                              {char.avatar_url ? (
                                <img
                                  src={char.avatar_url}
                                  alt={char.name}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <Sword className="w-6 h-6 text-[#D4A853]/75" />
                              )}
                              <span className="absolute bottom-0 right-0 bg-[#D4A853] text-[#0D1017] text-[9px] font-bold px-1 rounded-tl">
                                Lv{lvl}
                              </span>
                            </div>
                            <div className="min-w-0">
                              <h4 className="font-cinzel font-bold text-sm text-[#E6E9F0] truncate group-hover:text-[#E6C278]">
                                {char.name}
                              </h4>
                              <p className="text-[11px] text-[#D4A853]/90 font-sans truncate">
                                {char.race || 'Human'} &bull; {char.class_name || 'Adventurer'}
                              </p>
                              <div className="flex flex-wrap items-center gap-2 text-[10px] text-[#9AA4B8] font-sans tabular-nums mt-0.5">
                                <span title={cardEff.acBreakdown}>AC <strong className="text-[#E6E9F0]">{displayAc}</strong></span>
                                <span>&bull; {displaySpd}ft</span>
                                <span>&bull; Prof +{prof}</span>
                                <span>&bull; <Eye className="w-2.5 h-2.5 inline text-[#4CC2E8]" /> {displayVis}</span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 flex-shrink-0">
                            <button
                              type="button"
                              title={t.editBtn}
                              onClick={(e) => handleOpenEditBuilder(e, char)}
                              className="p-1.5 rounded-lg bg-[#1B2230] hover:bg-[#D4A853]/[0.24] text-[#9AA4B8] hover:text-[#E6C278] border border-slate-200/10 hover:border-[#D4A853]/[0.55] transition"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              title={t.deleteBtn}
                              onClick={(e) => handleDeleteCharacter(e, char.id)}
                              className="p-1.5 rounded-lg bg-[#1B2230] hover:bg-[#E05A66]/[0.22] text-[#9AA4B8] hover:text-[#F08892] border border-slate-200/10 hover:border-[#E05A66]/60 transition"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* HP Bar */}
                        <div className="mb-3">
                          <div className="flex justify-between text-[11px] font-sans tabular-nums text-[#9AA4B8] mb-1">
                            <span>HP</span>
                            <span className="text-[#E6E9F0] font-bold">
                              {curHp} / {maxHp}
                              {tempHp > 0 && (
                                <span className="ml-1.5 text-[#7CD3F0]">(+{tempHp} Temp)</span>
                              )}
                            </span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-[#242D40] overflow-hidden border border-[#D4A853]/15">
                            <div
                              className="h-full bg-gradient-to-r from-[#27A36C] to-[#5BE0A5] transition-all duration-300"
                              style={{
                                width: `${Math.min(100, Math.max(0, (curHp / (maxHp || 1)) * 100))}%`
                              }}
                            />
                          </div>
                        </div>

                        {/* 6 Stats + Modifiers */}
                        <div className="grid grid-cols-6 gap-1 text-center py-2 px-1 rounded-lg bg-[#0D1017]/75 border border-slate-200/10 mb-2.5 text-[10px] font-sans tabular-nums">
                          {BG3_ABILITY_KEYS.map((upperKey) => {
                            const k = upperKey.toLowerCase();
                            return (
                              <div key={upperKey}>
                                <span className="text-[#D4A853]/[0.85] uppercase block text-[9px]">{upperKey}</span>
                                <span className="text-[#E6E9F0] font-bold block leading-tight">{statVals[k]}</span>
                                <span className="text-[#9AA4B8] text-[9px]">{formatSigned(getAbilityModifier(statVals[k]))}</span>
                              </div>
                            );
                          })}
                        </div>

                        {/* Extra Pills (Spell DC & Defenses) */}
                        {(charSpellDc !== null || (char.resistances?.length > 0) || (char.immunities?.length > 0)) && (
                          <div className="flex flex-wrap gap-1 mb-3 text-[9px] font-sans tabular-nums">
                            {charSpellDc !== null && (
                              <span className="px-1.5 py-0.5 rounded bg-[#9D7BFF]/[0.14] border border-[#9D7BFF]/35 text-[#BDA6FF]">
                                DC {charSpellDc} ({spellAb.toUpperCase()})
                              </span>
                            )}
                            {char.resistances?.map(r => (
                              <span key={`r-${r}`} className="px-1.5 py-0.5 rounded bg-[#4CC2E8]/[0.14] border border-[#4CC2E8]/35 text-[#7CD3F0]">
                                Res: {r}
                              </span>
                            ))}
                            {char.immunities?.map(im => (
                              <span key={`i-${im}`} className="px-1.5 py-0.5 rounded bg-[#34C786]/[0.14] border border-[#34C786]/[0.32] text-[#5CE0A4]">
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
                        className="w-full py-2 px-3 rounded-lg bg-[#1B2230] group-hover:bg-[#D4A853] text-[#C2C9D6] group-hover:text-[#0D1017] font-cinzel text-xs font-bold border border-slate-200/[0.14] group-hover:border-[#D4A853] transition flex items-center justify-center gap-1.5"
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
          <div className="w-full max-w-4xl bg-[#1B2230] border border-[#D4A853]/25 rounded-2xl p-5 sm:p-7 shadow-2xl">
            {/* Top Header */}
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-200/[0.12]">
              <button
                type="button"
                onClick={() => {
                  setEditingCharId(null);
                  setStep('character');
                }}
                className="flex items-center gap-1.5 text-xs font-semibold text-[#D4A853] hover:text-[#E6C278] transition"
              >
                <ChevronLeft className="w-4 h-4" />
                {t.back}
              </button>
              <h2 className="font-cinzel text-lg font-bold text-[#E6E9F0]">
                {editingCharId ? t.editCharTitle : t.createCharTitle}
              </h2>
              <button
                type="button"
                onClick={() => handleApplyClassDefaults()}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#D4A853]/[0.14] hover:bg-[#D4A853]/[0.26] text-[#E6C278] border border-[#D4A853]/[0.38] text-[11px] font-sans transition"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {t.applyClassDefaults}
              </button>
            </div>

            {/* Persistent Live BG3 Summary Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 p-3 rounded-xl bg-[#0D1017]/80 border border-slate-200/[0.14] mb-5 text-center font-sans tabular-nums text-xs">
              <div>
                <span className="text-[10px] text-[#9AA4B8] block font-sans">Kahraman</span>
                <span className="text-[#E6C278] font-bold truncate block">
                  Lv {formData.level} {formData.class_name}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-[#9AA4B8] block font-sans">Proficiency</span>
                <span className="text-[#34C786] font-bold">+{profBonus}</span>
              </div>
              <div>
                <span className="text-[10px] text-[#9AA4B8] block font-sans">Initiative</span>
                <span className="text-[#7CD3F0] font-bold">{formatSigned(initTotal)}</span>
              </div>
              <div>
                <span className="text-[10px] text-[#9AA4B8] block font-sans">AC / HP</span>
                <span
                  className="text-[#E6E9F0] font-bold cursor-help"
                  title={effectiveStats.acBreakdown}
                >
                  {(effectiveStats.acOverride !== null || effectiveStats.hasEquippedArmorOrShieldOrItem)
                    ? effectiveStats.effectiveAC
                    : formData.ac}{' '}
                  / {formData.current_hp}/{formData.max_hp}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-[#9AA4B8] block font-sans">Spell Save DC</span>
                <span className="text-[#BDA6FF] font-bold">
                  {spellSaveDC !== null ? spellSaveDC : '—'}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-[#9AA4B8] block font-sans">Spell Attack</span>
                <span className="text-[#BDA6FF] font-bold">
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
                        ? 'bg-[#D4A853]/[0.14] border-[#D4A853] text-[#E6E9F0] shadow-inner'
                        : 'bg-[#131822] border-slate-200/10 text-[#9AA4B8] hover:text-[#E6E9F0] hover:border-[#D4A853]/35'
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
                      <label className="block text-xs font-semibold text-[#E6C278] mb-1.5">
                        {t.charName} *
                      </label>
                      <input
                        type="text"
                        required
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        placeholder={t.charNamePlaceholder}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#131822] border border-slate-200/15 text-[#E6E9F0] placeholder-[#68738A] focus:outline-none focus:border-[#D4A853] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#E6C278] mb-1.5">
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
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#131822] border border-slate-200/15 text-[#E6E9F0] focus:outline-none focus:border-[#D4A853] text-sm font-sans tabular-nums text-center"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#E6C278] mb-1.5">
                        {t.race}
                      </label>
                      <select
                        value={formData.race}
                        onChange={(e) => setFormData({ ...formData, race: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#131822] border border-slate-200/15 text-[#E6E9F0] focus:outline-none focus:border-[#D4A853] text-sm"
                      >
                        {BG3_RACES.map(r => (
                          <option key={r} value={r}>{r}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#E6C278] mb-1.5">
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
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#131822] border border-slate-200/15 text-[#E6E9F0] focus:outline-none focus:border-[#D4A853] text-sm"
                      >
                        {BG3_CLASSES.map(c => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-center">
                    <div className="sm:col-span-3">
                      <label className="block text-xs font-semibold text-[#E6C278] mb-1.5">
                        {t.avatarUrl}
                      </label>
                      <input
                        type="text"
                        value={formData.avatar_url}
                        onChange={(e) => setFormData({ ...formData, avatar_url: e.target.value })}
                        placeholder={t.avatarPlaceholder}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#131822] border border-slate-200/15 text-[#E6E9F0] placeholder-[#68738A] focus:outline-none focus:border-[#D4A853] text-sm"
                      />
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-[#131822] border border-[#D4A853]/30 overflow-hidden flex items-center justify-center flex-shrink-0">
                        {formData.avatar_url ? (
                          <img src={formData.avatar_url} alt="Preview" className="w-full h-full object-cover" />
                        ) : (
                          <User className="w-5 h-5 text-[#68738A]" />
                        )}
                      </div>
                      <div className="flex-1">
                        <label className="block text-[11px] font-semibold text-[#E6C278] mb-1">Renk</label>
                        <input
                          type="color"
                          value={formData.color}
                          onChange={(e) => setFormData({ ...formData, color: e.target.value })}
                          className="w-full h-9 rounded-lg bg-[#131822] border border-slate-200/15 cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#E6C278] mb-1.5">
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
                            className={`py-2 px-2 rounded-lg text-[11px] font-sans tabular-nums border transition ${
                              Number(formData.token_size) === opt.val
                                ? 'bg-[#D4A853] text-[#0D1017] font-bold border-[#E6C278]'
                                : 'bg-[#1B2230] text-[#C2C9D6] border-slate-200/10 hover:border-[#D4A853]/50'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#E6C278] mb-1.5">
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
                        className="w-full px-3.5 py-2 rounded-xl bg-[#131822] border border-slate-200/15 text-[#E6E9F0] font-sans tabular-nums text-sm focus:outline-none focus:border-[#D4A853]"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: 6 ABILITY SCORES */}
              {builderTab === 'stats' && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-[#9AA4B8] font-sans">
                      BG3 (5e) Modifier = floor((Stat - 10) / 2)
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleRollAllStats}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D4A853]/[0.14] hover:bg-[#D4A853]/35 text-[#E6C278] border border-[#D4A853]/[0.38] text-xs transition"
                      >
                        <Dices className="w-3.5 h-3.5" />
                        {t.rollStats}
                      </button>
                      <button
                        type="button"
                        onClick={handleStandardArray}
                        className="px-3 py-1.5 rounded-lg bg-[#242D40] hover:bg-[#2E3951] text-[#E6E9F0] border border-slate-200/20 text-xs transition"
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
                          className="flex flex-col items-center p-3 rounded-xl bg-[#1B2230] border border-slate-200/[0.14]"
                        >
                          <span className="text-xs font-bold text-[#D4A853] uppercase mb-2">
                            {ABILITY_LABELS[statKey]?.en || upperKey}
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
                            className="w-16 text-center bg-[#1B2230] rounded-lg border border-slate-200/15 py-1.5 text-base font-sans tabular-nums font-bold text-[#E6E9F0] focus:outline-none focus:border-[#D4A853]"
                          />
                          <span
                            className={`mt-2 px-2.5 py-0.5 rounded-full text-xs font-sans tabular-nums font-bold ${
                              mod > 0
                                ? 'bg-[#34C786]/[0.18] text-[#5CE0A4] border border-[#34C786]/[0.38]'
                                : mod < 0
                                  ? 'bg-[#E05A66]/20 text-[#F08892] border border-[#E05A66]/[0.45]'
                                  : 'bg-[#242D40] text-[#C2C9D6]'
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
                        <label className="text-[11px] font-semibold text-[#E6C278]">{t.maxHp}</label>
                        <button
                          type="button"
                          onClick={handleAutoCalcHp}
                          className="text-[10px] text-[#D4A853] hover:underline"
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
                        className="w-full px-3 py-2 rounded-xl bg-[#131822] border border-slate-200/15 text-[#E6E9F0] font-sans tabular-nums text-sm text-center"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-[#E6C278] mb-1">
                        {t.currentHp}
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={formData.current_hp}
                        onChange={(e) =>
                          setFormData({ ...formData, current_hp: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-[#131822] border border-slate-200/15 text-[#E6E9F0] font-sans tabular-nums text-sm text-center"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-[#7CD3F0] mb-1">
                        {t.tempHp}
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={formData.temp_hp}
                        onChange={(e) =>
                          setFormData({ ...formData, temp_hp: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-[#131822] border border-[#4CC2E8]/30 text-[#A8E3F6] font-sans tabular-nums text-sm text-center"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-semibold text-[#E6C278]">{t.baseAc}</label>
                        <button
                          type="button"
                          onClick={handleAutoCalcAc}
                          className="text-[10px] text-[#D4A853] hover:underline"
                        >
                          {t.calcAcBtn}
                        </button>
                      </div>
                      <input
                        type="number"
                        min="1"
                        value={formData.ac}
                        onChange={(e) => setFormData({ ...formData, ac: Math.max(1, Number(e.target.value) || 10) })}
                        className="w-full px-3 py-2 rounded-xl bg-[#131822] border border-slate-200/15 text-[#E6E9F0] font-sans tabular-nums text-sm text-center"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-[#E6C278] mb-1">
                        {t.speed}
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="5"
                        value={formData.speed}
                        onChange={(e) => setFormData({ ...formData, speed: Math.max(0, Number(e.target.value) || 30) })}
                        className="w-full px-3 py-2 rounded-xl bg-[#131822] border border-slate-200/15 text-[#E6E9F0] font-sans tabular-nums text-sm text-center"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-[#E6C278] mb-1">
                        {t.initBonus}
                      </label>
                      <input
                        type="number"
                        value={formData.initiative_bonus}
                        onChange={(e) => setFormData({ ...formData, initiative_bonus: Number(e.target.value) || 0 })}
                        className="w-full px-3 py-2 rounded-xl bg-[#131822] border border-slate-200/15 text-[#E6E9F0] font-sans tabular-nums text-sm text-center"
                      />
                    </div>
                  </div>

                  {/* BG3 Action Economy Settings */}
                  <div className="p-3.5 rounded-xl bg-[#131822] border border-[#34C786]/25 space-y-3">
                    <div className="text-xs font-semibold text-[#5CE0A4] flex items-center gap-1.5">
                      <span>⚡</span>
                      <span>{t.actionEconomyTitle}</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-[#5CE0A4] mb-1">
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
                          className="w-full px-3 py-2 rounded-xl bg-[#131822] border border-[#34C786]/25 text-[#E6E9F0] font-sans tabular-nums text-sm text-center"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#F0B462] mb-1">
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
                          className="w-full px-3 py-2 rounded-xl bg-[#131822] border border-[#E59A3C]/30 text-[#E6E9F0] font-sans tabular-nums text-sm text-center"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#BDA6FF] mb-1">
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
                          className="w-full px-3 py-2 rounded-xl bg-[#131822] border border-[#9D7BFF]/30 text-[#E6E9F0] font-sans tabular-nums text-sm text-center"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#E6C278] mb-1">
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
                          className="w-full px-3 py-2 rounded-xl bg-[#131822] border border-slate-200/15 text-[#E6E9F0] font-sans tabular-nums text-sm text-center"
                        />
                      </div>
                    </div>
                    <label className="flex items-center gap-2 text-xs text-[#C2C9D6] cursor-pointer pt-1">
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
                        className="rounded border-slate-200/15 bg-[#1B2230] text-[#D4A853]"
                      />
                      <span>{t.cunningActionLabel}</span>
                    </label>
                  </div>

                  {/* Saving Throw Proficiencies */}
                  <div className="p-3.5 rounded-xl bg-[#131822] border border-slate-200/[0.14]">
                    <div className="text-xs font-semibold text-[#E6C278] mb-2.5 flex items-center gap-1.5">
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
                            className={`p-2 rounded-lg border text-center font-sans tabular-nums transition ${
                              isProf
                                ? 'bg-[#D4A853]/20 border-[#D4A853] text-[#E6E9F0]'
                                : 'bg-[#1B2230] border-slate-200/10 text-[#9AA4B8] hover:border-slate-200/25'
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
                  <div className="p-3.5 rounded-xl bg-[#131822] border border-slate-200/[0.14]">
                    <div className="text-xs font-semibold text-[#E6C278] mb-3 flex items-center gap-1.5">
                      <Heart className="w-3.5 h-3.5" />
                      {t.defensesTitle}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {CANONICAL_DAMAGE_TYPES.map((dmgType) => {
                        const isRes = formData.resistances.includes(dmgType);
                        const isVuln = formData.vulnerabilities.includes(dmgType);
                        const isImm = formData.immunities.includes(dmgType);
                        const label = DAMAGE_TYPE_LABELS[dmgType]?.en || dmgType;

                        return (
                          <div
                            key={dmgType}
                            className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#1B2230] border border-slate-200/10 text-xs"
                          >
                            <span className="text-[#E6E9F0] font-medium capitalize">{label}</span>
                            <div className="flex items-center gap-1 font-sans tabular-nums text-[10px]">
                              <button
                                type="button"
                                onClick={() => setDamageDefenseState(dmgType, 'resist')}
                                className={`px-1.5 py-0.5 rounded border transition ${
                                  isRes
                                    ? 'bg-[#4CC2E8] text-[#E6E9F0] border-[#4CC2E8] font-bold'
                                    : 'bg-[#131822] text-[#68738A] border-slate-200/10 hover:text-[#7CD3F0]'
                                }`}
                              >
                                Res
                              </button>
                              <button
                                type="button"
                                onClick={() => setDamageDefenseState(dmgType, 'vuln')}
                                className={`px-1.5 py-0.5 rounded border transition ${
                                  isVuln
                                    ? 'bg-[#E59A3C] text-[#E6E9F0] border-[#E59A3C] font-bold'
                                    : 'bg-[#131822] text-[#68738A] border-slate-200/10 hover:text-[#F0B462]'
                                }`}
                              >
                                Vuln
                              </button>
                              <button
                                type="button"
                                onClick={() => setDamageDefenseState(dmgType, 'immune')}
                                className={`px-1.5 py-0.5 rounded border transition ${
                                  isImm
                                    ? 'bg-[#34C786] text-[#E6E9F0] border-[#34C786] font-bold'
                                    : 'bg-[#131822] text-[#68738A] border-slate-200/10 hover:text-[#5CE0A4]'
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
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end p-3.5 rounded-xl bg-[#131822] border border-slate-200/[0.14]">
                    <div>
                      <label className="block text-xs font-semibold text-[#E6C278] mb-1.5">
                        {t.spellAbilityLabel}
                      </label>
                      <select
                        value={formData.spellcasting_ability}
                        onChange={(e) => setFormData({ ...formData, spellcasting_ability: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-[#1B2230] border border-slate-200/15 text-[#E6E9F0] text-xs"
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
                      className="py-2 px-3 rounded-lg bg-[#9D7BFF]/[0.18] hover:bg-[#9D7BFF]/[0.28] border border-[#9D7BFF]/[0.45] text-[#D6C8FF] text-xs font-semibold flex items-center justify-center gap-1.5 transition"
                    >
                      <Zap className="w-3.5 h-3.5" />
                      {t.autoSlotsBtn}
                    </button>
                    <button
                      type="button"
                      onClick={handleClearSlots}
                      className="py-2 px-3 rounded-lg bg-[#242D40] hover:bg-[#2E3951] border border-slate-200/20 text-[#C2C9D6] text-xs font-semibold transition"
                    >
                      {t.clearSlotsBtn}
                    </button>
                  </div>

                  {/* Level 1-9 Spell Slots */}
                  <div className="p-3.5 rounded-xl bg-[#131822] border border-slate-200/[0.14]">
                    <div className="text-xs font-semibold text-[#E6C278] mb-2.5">{t.spellSlotsLabel}</div>
                    <div className="grid grid-cols-3 sm:grid-cols-9 gap-2">
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((lvl) => {
                        const slotObj = formData.spell_slots[String(lvl)] || { max: 0, current: 0 };
                        return (
                          <div
                            key={lvl}
                            className="p-2 rounded-lg bg-[#1B2230] border border-slate-200/10 text-center font-sans tabular-nums"
                          >
                            <span className="text-[10px] text-[#D4A853] font-bold block mb-1">Lv {lvl}</span>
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
                              className="w-full text-center bg-[#131822] border border-slate-200/15 rounded py-1 text-xs text-[#E6E9F0] mb-1"
                            />
                            <span className="text-[9px] text-[#68738A] block">Cur: {slotObj.current}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Assign Spells & Weapons */}
                  <div className="p-3.5 rounded-xl bg-[#131822] border border-slate-200/[0.14] space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#E6C278]">
                        {t.assignPresetsLabel} ({formData.presets.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowCustomPreset(!showCustomPreset)}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#34C786]/15 hover:bg-[#34C786]/25 text-[#5CE0A4] border border-[#34C786]/[0.38] text-[11px] transition"
                      >
                        <Plus className="w-3 h-3" />
                        {t.customWeaponTitle}
                      </button>
                    </div>

                    {showCustomPreset && (
                      <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 p-3 rounded-lg bg-[#1B2230] border border-[#34C786]/30">
                        <input
                          type="text"
                          placeholder="Name (e.g. Flaming Sword)"
                          value={customPreset.name}
                          onChange={(e) => setCustomPreset({ ...customPreset, name: e.target.value })}
                          className="col-span-2 px-2.5 py-1.5 rounded bg-[#131822] border border-slate-200/15 text-xs text-[#E6E9F0]"
                        />
                        <input
                          type="text"
                          placeholder="Dice (1d8)"
                          value={customPreset.damageDice}
                          onChange={(e) => setCustomPreset({ ...customPreset, damageDice: e.target.value })}
                          className="px-2.5 py-1.5 rounded bg-[#131822] border border-slate-200/15 text-xs text-[#E6E9F0] font-sans tabular-nums"
                        />
                        <select
                          value={customPreset.damageType}
                          onChange={(e) => setCustomPreset({ ...customPreset, damageType: e.target.value })}
                          className="px-2 py-1.5 rounded bg-[#131822] border border-slate-200/15 text-xs text-[#E6E9F0]"
                        >
                          {CANONICAL_DAMAGE_TYPES.map(dt => (
                            <option key={dt} value={dt}>{dt}</option>
                          ))}
                        </select>
                        <select
                          value={customPreset.statType}
                          onChange={(e) => setCustomPreset({ ...customPreset, statType: e.target.value })}
                          className="px-2 py-1.5 rounded bg-[#131822] border border-slate-200/15 text-xs text-[#E6E9F0]"
                        >
                          {['STR', 'DEX', 'INT', 'WIS', 'CHA'].map(s => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={creatingPreset}
                          onClick={handleCreateCustomPreset}
                          className="px-3 py-1.5 rounded bg-[#34C786] hover:bg-[#49D697] text-[#0D1017] font-bold text-xs transition"
                        >
                          {creatingPreset ? '...' : '+ Add'}
                        </button>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative flex-1 min-w-[180px]">
                        <Search className="w-3.5 h-3.5 text-[#68738A] absolute left-3 top-2.5" />
                        <input
                          type="text"
                          value={presetSearch}
                          onChange={(e) => setPresetSearch(e.target.value)}
                          placeholder={t.searchPresetsPlaceholder}
                          className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#1B2230] border border-slate-200/10 text-xs text-[#E6E9F0] focus:outline-none focus:border-[#D4A853]"
                        />
                      </div>
                      <div className="flex items-center gap-1 text-[11px]">
                        {[
                          { id: 'all', label: 'All' },
                          { id: 'weapon', label: 'Weapon/Attack' },
                          { id: 'spell', label: 'Spell' }
                        ].map(f => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setPresetFilter(f.id)}
                            className={`px-2.5 py-1.5 rounded-lg border ${
                              presetFilter === f.id
                                ? 'bg-[#D4A853]/20 border-[#D4A853] text-[#E6E9F0]'
                                : 'bg-[#1B2230] border-slate-200/10 text-[#9AA4B8]'
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {loadingPresets ? (
                      <div className="py-6 text-center text-xs text-[#9AA4B8]">
                        <RefreshCw className="w-4 h-4 animate-spin inline mr-2 text-[#D4A853]" />
                        Loading...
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
                                  ? 'bg-[#D4A853]/[0.14] border-[#D4A853] text-[#F0D594]'
                                  : 'bg-[#1B2230] border-slate-200/10 text-[#C2C9D6] hover:border-slate-200/25'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-bold truncate">{p.name}</div>
                                <div className="text-[10px] text-[#9AA4B8] font-sans tabular-nums truncate">
                                  {isSpell ? `Lv${p.baseSpellLevel || 0} Spell` : 'Weapon'} {dmgSummary ? `• ${dmgSummary}` : ''}
                                </div>
                              </div>
                              {selected && <CheckCircle className="w-3.5 h-3.5 text-[#D4A853] flex-shrink-0 mt-0.5" />}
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
                  <div className="p-3.5 rounded-xl bg-[#0D1017]/80 border border-[#D4A853]/25 flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="text-xs font-bold text-[#E6C278] font-sans tabular-nums">
                        🛡️ {effectiveStats.acBreakdown}
                      </div>
                      <div className="flex flex-wrap gap-1.5 text-[10px] font-sans tabular-nums">
                        {effectiveStats.savingThrowBonus > 0 && (
                          <span className="px-2 py-0.5 rounded bg-[#9D7BFF]/[0.18] border border-[#9D7BFF]/[0.38] text-[#D6C8FF]">
                            ✨ +{effectiveStats.savingThrowBonus} Save Bonus
                          </span>
                        )}
                        {effectiveStats.speedBonus !== 0 && (
                          <span className="px-2 py-0.5 rounded bg-[#4CC2E8]/15 border border-[#4CC2E8]/35 text-[#A8E3F6]">
                            🏃 {formatSigned(effectiveStats.speedBonus)} ft Speed
                          </span>
                        )}
                        {effectiveStats.visionRangeBonus !== 0 && (
                          <span className="px-2 py-0.5 rounded bg-[#34C786]/15 border border-[#34C786]/35 text-[#9DF0C8]">
                            👁️ {formatSigned(effectiveStats.visionRangeBonus)} Cells Vision
                          </span>
                        )}
                        {effectiveStats.itemResistances?.map(r => (
                          <span key={`eqres-${r}`} className="px-2 py-0.5 rounded bg-[#4CC2E8]/15 border border-[#4CC2E8]/[0.38] text-[#A8E3F6]">
                            🛡️ Resistance: {r}
                          </span>
                        ))}
                      </div>
                    </div>

                    <label className="flex items-center gap-2 text-xs text-[#C2C9D6] font-sans">
                      <span className="text-[11px] text-[#E6C278]/90 font-semibold">
                        {lang === 'tr' ? 'Manuel AC Override:' : 'Manual AC Override:'}
                      </span>
                      <input
                        type="number"
                        min="1"
                        max="50"
                        placeholder={'Auto'}
                        value={normalizeAcOverrideEsm(formData.ac_override) ?? ''}
                        onChange={(e) => {
                          setFormData(prev => ({
                            ...prev,
                            ac_override: normalizeAcOverrideEsm(e.target.value)
                          }));
                        }}
                        className="w-20 px-2.5 py-1.5 rounded-lg bg-[#131822] border border-slate-200/15 text-[#E6E9F0] font-sans tabular-nums text-xs text-center"
                      />
                    </label>
                  </div>

                  {/* Conflict / Requirement Warnings */}
                  {(equipWarnings.length > 0 || effectiveStats.minStrengthWarning || effectiveStats.stealthDisadvantage) && (
                    <div className="p-3 rounded-xl bg-[#D4A853]/[0.12] border border-[#D4A853]/[0.45] text-[#E6E9F0] text-xs space-y-1">
                      {equipWarnings.map((w, idx) => (
                        <div key={`warn-${idx}`}>⚠️ {w}</div>
                      ))}
                      {effectiveStats.minStrengthWarning && (
                        <div>⚠️ {effectiveStats.minStrengthWarning}</div>
                      )}
                      {effectiveStats.stealthDisadvantage && (
                        <div>⚠️ {'Equipped armor imposes Disadvantage on Stealth checks.'}</div>
                      )}
                    </div>
                  )}

                  {/* 8 Equipment Slots Grid */}
                  <div>
                    <h4 className="text-xs font-cinzel font-bold text-[#E6C278] mb-2">
                      {'Equipped Gear (8 BG3 Slots)'}
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                      {EQUIPMENT_SLOTS.map((slot) => {
                        const eqItem = effectiveStats.equippedBySlot?.[slot] || null;
                        const rStyle = eqItem
                          ? (RARITY_STYLES[eqItem.rarity || 'common'] || RARITY_STYLES.common)
                          : { card: 'border-slate-200/10 border-dashed bg-[#131822]/90', badge: '', label: '' };
                        const slotTitle = (EQUIPMENT_SLOT_LABELS.en || EQUIPMENT_SLOT_LABELS.tr)[slot] || slot;

                        return (
                          <div
                            key={slot}
                            className={`p-2.5 rounded-xl border transition min-h-[68px] flex flex-col justify-between ${rStyle.card}`}
                            title={eqItem?.description || ''}
                          >
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="text-[10px] font-bold uppercase tracking-wide text-[#9AA4B8]">
                                {slotTitle}
                              </span>
                              {eqItem && (
                                <button
                                  type="button"
                                  onClick={() => handleUnequipSlot(slot)}
                                  className="px-1.5 py-0.5 rounded bg-[#E05A66]/[0.16] hover:bg-[#E05A66]/[0.32] text-[#F08892] border border-[#E05A66]/[0.38] text-[10px]"
                                  title={'Unequip'}
                                >
                                  ✕
                                </button>
                              )}
                            </div>
                            {eqItem ? (
                              <div className="mt-1">
                                <div className="text-xs font-bold text-[#E6E9F0] truncate">{eqItem.name}</div>
                                <div className="text-[10px] text-[#9AA4B8] font-sans tabular-nums truncate">
                                  {formatItemShortSpecEsm(eqItem)}
                                </div>
                              </div>
                            ) : (
                              <div className="text-[11px] text-[#68738A] italic mt-1">
                                — {'Empty'} —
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
                    <div className="p-3.5 rounded-xl bg-[#0D1017]/75 border border-slate-200/10 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-bold text-[#E6C278]">
                          🎒 {`Backpack (${formData.inventory.length} Items)`}
                        </h4>
                      </div>
                      {formData.inventory.length === 0 ? (
                        <p className="text-xs text-[#68738A] italic py-4 text-center">
                          {'Bag is empty. Add items from the library.'}
                        </p>
                      ) : (
                        <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                          {formData.inventory.map((entry) => {
                            const it = entry.item || resolveCatalogItemEsm(entry.itemId, itemsCatalog);
                            if (!it) return null;
                            const allowed = getAllowedSlotsForItemEsm(it);
                            const rStyle = RARITY_STYLES[it.rarity || 'common'] || RARITY_STYLES.common;
                            const eqLabel = entry.equippedSlot
                              ? ((EQUIPMENT_SLOT_LABELS.en || EQUIPMENT_SLOT_LABELS.tr)[entry.equippedSlot] || entry.equippedSlot)
                              : null;

                            return (
                              <div
                                key={entry.invId}
                                className={`flex items-center justify-between gap-2 p-2 rounded-lg border ${rStyle.card}`}
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="text-xs font-bold text-[#E6E9F0] truncate">{it.name}</span>
                                    {entry.quantity > 1 && (
                                      <span className="text-[10px] font-sans tabular-nums text-[#9AA4B8]">x{entry.quantity}</span>
                                    )}
                                    {eqLabel && (
                                      <span className="px-1.5 py-0.5 rounded bg-[#D4A853]/[0.22] border border-[#D4A853]/[0.38] text-[#E6E9F0] text-[9px] font-bold">
                                        {eqLabel}
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[10px] text-[#9AA4B8] font-sans tabular-nums truncate">
                                    {formatItemShortSpecEsm(it)}
                                  </div>
                                </div>
                                <div className="flex items-center gap-1 flex-shrink-0">
                                  {entry.equippedSlot ? (
                                    <button
                                      type="button"
                                      onClick={() => handleUnequipSlot(entry.equippedSlot)}
                                      className="px-2 py-1 rounded bg-[#242D40] hover:bg-[#2E3951] text-[#E6E9F0] text-[10px] font-semibold"
                                    >
                                      {'Unequip'}
                                    </button>
                                  ) : allowed.slice(0, 2).map(sl => (
                                    <button
                                      key={sl}
                                      type="button"
                                      onClick={() => handleEquipBagItem(entry.invId, sl)}
                                      className="px-2 py-1 rounded bg-[#D4A853]/20 hover:bg-[#D4A853]/35 text-[#E6E9F0] border border-[#D4A853]/[0.38] text-[10px] font-semibold"
                                    >
                                      {allowed.length === 1
                                        ? ('Equip')
                                        : ((EQUIPMENT_SLOT_LABELS.en || EQUIPMENT_SLOT_LABELS.tr)[sl]?.replace(/^[^\s]+\s/, '') || sl)}
                                    </button>
                                  ))}
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveItemFromBag(entry.invId)}
                                    className="px-1.5 py-1 rounded bg-[#E05A66]/[0.14] hover:bg-[#E05A66]/[0.26] text-[#F08892] border border-[#E05A66]/35 text-[10px]"
                                    title={'Remove'}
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
                    <div className="p-3.5 rounded-xl bg-[#0D1017]/75 border border-slate-200/10 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-xs font-bold text-[#7CD3F0]">
                          ⚒️ {`Item Library (${itemsCatalog.filter(it => it && it.is_player_visible === true).length})`}
                        </h4>
                      </div>
                      <div className="flex gap-2">
                        <div className="relative flex-1">
                          <Search className="w-3.5 h-3.5 text-[#68738A] absolute left-2.5 top-2" />
                          <input
                            type="text"
                            value={itemSearch}
                            onChange={(e) => setItemSearch(e.target.value)}
                            placeholder={'Search weapons, armor, shields, accessories...'}
                            className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-[#131822] border border-slate-200/15 text-[#E6E9F0] text-xs"
                          />
                        </div>
                        <select
                          value={itemTypeFilter}
                          onChange={(e) => setItemTypeFilter(e.target.value)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#131822] border border-slate-200/15 text-[#E6E9F0] text-xs"
                        >
                          <option value="all">{'All'}</option>
                          <option value="weapon">{'Weapon'}</option>
                          <option value="armor">{'Armor'}</option>
                          <option value="shield">{'Shield'}</option>
                          <option value="accessory">{'Accessory'}</option>
                          <option value="consumable">{'Consumable'}</option>
                        </select>
                      </div>

                      {loadingItems ? (
                        <p className="text-xs text-[#9AA4B8] text-center py-4">{'Loading items...'}</p>
                      ) : filteredItemsCatalog.length === 0 ? (
                        <p className="text-xs text-[#68738A] italic text-center py-4">{'No matching items found.'}</p>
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
                                    <span className="text-xs font-bold text-[#E6E9F0] truncate">{it.name}</span>
                                    <span className={`text-[9px] px-1.5 py-0.2 rounded border ${rStyle.badge}`}>
                                      {rStyle.label}
                                    </span>
                                  </div>
                                  <div className="text-[10px] text-[#9AA4B8] font-sans tabular-nums truncate">
                                    {formatItemShortSpecEsm(it)}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleAddItemToBag(it)}
                                  className="px-2.5 py-1 rounded bg-[#4CC2E8]/[0.18] hover:bg-[#4CC2E8]/[0.28] text-[#A8E3F6] border border-[#4CC2E8]/35 text-[10px] font-semibold flex-shrink-0"
                                >
                                  + {'Add'}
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
              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200/[0.12]">
                <button
                  type="button"
                  onClick={() => {
                    setEditingCharId(null);
                    setStep('character');
                  }}
                  className="px-4 py-2.5 rounded-xl bg-[#242D40] hover:bg-[#2E3951] text-[#C2C9D6] text-xs font-semibold transition"
                >
                  {t.cancel}
                </button>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={savingChar}
                    onClick={() => handleSaveCharacter(false)}
                    className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#D4A853]/15 hover:bg-[#D4A853]/30 text-[#E6E9F0] border border-[#D4A853]/50 font-semibold text-xs transition disabled:opacity-50"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {t.saveOnly}
                  </button>

                  <button
                    type="submit"
                    disabled={savingChar}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#27A36C] via-[#34C786] to-[#1B734B] text-[#0D1017] font-cinzel font-bold text-xs tracking-wider shadow-lg hover:brightness-110 disabled:opacity-50 transition"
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
      <footer className="relative z-10 w-full py-4 text-center border-t border-slate-200/10 bg-[#131822]/95 text-[11px] text-[#68738A] font-sans">
        WebDND &bull; Baldur&apos;s Gate 3 &amp; D&amp;D 5e Tabletop Experience &bull; Next.js &amp; Tailwind CSS
      </footer>

    </div>
  );
}
