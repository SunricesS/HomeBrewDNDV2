/**
 * WebDND BG3 (5e) — 4. Aşama Güvenli Wiki Büyü Condition & Concentration Eşleme Betiği
 * Mevcut data/bg3-presets.js içindeki hiçbir büyüyü silmeden veya bozmadan
 * known Concentration / Condition büyülerini requiresConcentration ve appliedConditions ile zenginleştirir.
 */
const fs = require('fs');
const path = require('path');
const {
  CONDITIONS_REGISTRY,
  createConditionInstance,
  getWikiSpellConditionSpec
} = require('../lib/conditions');

function enrichAttackPresetsWithConditions(presets = []) {
  const summary = {
    totalInspected: 0,
    updatedCount: 0,
    concentrationSpells: [],
    conditionSpells: [],
    items: []
  };

  const enriched = presets.map(orig => {
    summary.totalInspected += 1;
    const p = JSON.parse(JSON.stringify(orig));
    const spec = getWikiSpellConditionSpec(p);
    if (!spec) {
      if (!Array.isArray(p.appliedConditions)) p.appliedConditions = [];
      return p;
    }

    let changed = false;
    const nextConc = Boolean(spec.requiresConcentration);
    if (p.requiresConcentration !== nextConc) {
      p.requiresConcentration = nextConc;
      changed = true;
    }

    const mappedApplied = Array.isArray(spec.appliedConditions)
      ? spec.appliedConditions.map(condSpec => {
          const def = CONDITIONS_REGISTRY[condSpec.key];
          return {
            key: condSpec.key,
            label: def ? def.label : condSpec.key,
            icon: def ? def.icon : '✨',
            duration: condSpec.duration != null ? condSpec.duration : (def ? def.defaultDuration : 2),
            tickTiming: condSpec.tickTiming || (def ? def.tickTiming : 'turn_end'),
            saveAbility: condSpec.saveAbility || spec.saveAbility || null,
            repeatSaveTiming: condSpec.repeatSaveTiming || null
          };
        })
      : [];

    if (JSON.stringify(p.appliedConditions || []) !== JSON.stringify(mappedApplied)) {
      p.appliedConditions = mappedApplied;
      changed = true;
    }

    if (mappedApplied.length > 0) {
      const canonicalEffects = mappedApplied.map(cSpec => createConditionInstance({
        id: `bg3_spell_${cSpec.key}`,
        key: cSpec.key,
        duration: cSpec.duration,
        tickTiming: cSpec.tickTiming,
        saveAbility: cSpec.saveAbility,
        repeatSaveTiming: cSpec.repeatSaveTiming,
        spellName: p.englishName || p.name || p.turkishName
      }));
      // Sadece eşlenen kanonik durumları statusEffectsToApply içinde de güncel tut (mevcut custom ekler varsa koru)
      const existingCustom = Array.isArray(p.statusEffectsToApply)
        ? p.statusEffectsToApply.filter(e => e && !e.key && !String(e.id || '').startsWith('bg3_spell_'))
        : [];
      // Eğer mevcut statusEffectsToApply zaten aynı condition'ı temsil ediyorsa duplike etme
      const canonicalKeys = new Set(canonicalEffects.map(c => c.key));
      const filteredCustom = existingCustom.filter(e => {
        const lowerName = String(e.name || '').toLowerCase();
        for (const k of canonicalKeys) {
          const def = CONDITIONS_REGISTRY[k];
          if (def && (lowerName.includes(def.key) || lowerName.includes(def.label.toLowerCase()) || lowerName.includes(def.englishName.toLowerCase()))) {
            return false;
          }
        }
        return true;
      });
      p.statusEffectsToApply = [...canonicalEffects, ...filteredCustom];
    }

    if (nextConc) summary.concentrationSpells.push(p.id);
    if (mappedApplied.length > 0) summary.conditionSpells.push(p.id);
    if (changed) summary.updatedCount += 1;

    summary.items.push({
      id: p.id,
      name: p.englishName || p.name,
      requiresConcentration: nextConc,
      conditions: mappedApplied.map(c => `${c.key}(${c.duration}t${c.repeatSaveTiming ? ',repeatSave:' + c.saveAbility : ''})`)
    });
    return p;
  });

  return { presets: enriched, summary };
}

function runMigration() {
  const presetsPath = path.join(__dirname, '..', 'data', 'bg3-presets.js');
  const data = require(presetsPath);
  const {
    COMPREHENSIVE_STATUS_PRESETS,
    COMPREHENSIVE_TOKEN_PRESETS,
    COMPREHENSIVE_ATTACK_PRESETS
  } = data;

  const { presets: enrichedAttacks, summary } = enrichAttackPresetsWithConditions(COMPREHENSIVE_ATTACK_PRESETS);

  if (enrichedAttacks.length !== COMPREHENSIVE_ATTACK_PRESETS.length) {
    throw new Error('Güvenlik kontrolü başarısız: preset sayısı eşleşmiyor!');
  }

  const fileContent = [
    '// Auto-generated & Enriched BG3 Presets',
    '',
    `const COMPREHENSIVE_STATUS_PRESETS = ${JSON.stringify(COMPREHENSIVE_STATUS_PRESETS, null, 2)};`,
    '',
    `const COMPREHENSIVE_TOKEN_PRESETS = ${JSON.stringify(COMPREHENSIVE_TOKEN_PRESETS, null, 2)};`,
    '',
    `const COMPREHENSIVE_ATTACK_PRESETS = ${JSON.stringify(enrichedAttacks, null, 2)};`,
    '',
    'module.exports = {',
    '  COMPREHENSIVE_STATUS_PRESETS,',
    '  COMPREHENSIVE_TOKEN_PRESETS,',
    '  COMPREHENSIVE_ATTACK_PRESETS',
    '};',
    ''
  ].join('\n');

  fs.writeFileSync(presetsPath, fileContent, 'utf8');

  console.log('=== WebDND Wiki Büyü Condition & Concentration Migrasyon Raporu ===');
  console.log(`Toplam İncelenen Büyü/Aksiyon : ${summary.totalInspected}`);
  console.log(`Eşlenen Wiki Büyü Sayısı       : ${summary.items.length}`);
  console.log(`Güncellenen Kayıt Sayısı       : ${summary.updatedCount}`);
  console.log(`Concentration Gerektirenler    : ${summary.concentrationSpells.length}`);
  console.log(`Kanonik Condition Ekleyenler   : ${summary.conditionSpells.length}`);
  console.log('--- Detaylı Eşleme Listesi ---');
  summary.items.forEach(it => {
    console.log(`  - ${it.id} (${it.name}) | Odak: ${it.requiresConcentration ? 'EVET' : 'Hayır'} | Durumlar: ${it.conditions.join(', ') || '-'}`);
  });
  return summary;
}

if (require.main === module) {
  runMigration();
}

module.exports = {
  enrichAttackPresetsWithConditions,
  runMigration
};
