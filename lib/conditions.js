/**
 * WebDND BG3 (5e) — Merkezi Condition (Durum Etkisi) & Concentration Motoru
 * UMD ortak modül: hem Node.js sunucu/test ortamında hem de tarayıcıda çalışır.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.WebDndConditions = factory();
  }
}(typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this), function () {
  'use strict';

  const ABILITY_LABELS_TR = {
    str: 'STR (Strength)',
    dex: 'DEX (Dexterity)',
    con: 'CON (Constitution)',
    int: 'INT (Intelligence)',
    wis: 'WIS (Wisdom)',
    cha: 'CHA (Charisma)'
  };

  /**
   * 1. Kanonik BG3 / 5e Durum Etkileri Kayıt Defteri (Registry)
   */
  const CONDITIONS_REGISTRY = Object.freeze({
    // --- A. Sert Kontrol (Hard CC) ---
    prone: {
      key: 'prone',
      label: 'Prone',
      englishName: 'Prone',
      icon: '🤸',
      category: 'debuff',
      group: 'hard_cc',
      defaultDuration: 2,
      tickTiming: 'turn_end',
      summaryTr: 'Melee attacks (≤1 cell) have Advantage; ranged (>1 cell) have Disadvantage; own attacks have Disadvantage. Standing up costs half Movement.',
      effects: {
        prone: true,
        meleeIncomingAdvantage: true,
        rangedIncomingDisadvantage: true,
        disadvantageOnAttacks: true,
        standUpHalfMovement: true
      }
    },
    stunned: {
      key: 'stunned',
      label: 'Stunned',
      englishName: 'Stunned',
      icon: '💫',
      category: 'debuff',
      group: 'hard_cc',
      defaultDuration: 1,
      tickTiming: 'turn_end',
      summaryTr: 'Cannot use Action, Bonus Action, Reaction, or Movement. Auto-fails STR/DEX saves; incoming attacks have Advantage. Breaks Concentration.',
      effects: {
        stunned: true,
        noAction: true,
        noBonusAction: true,
        noReaction: true,
        noMovement: true,
        immobilized: true,
        autoFailSaves: ['str', 'dex'],
        grantAdvantageOnIncomingAttacks: true,
        breaksConcentration: true
      }
    },
    paralyzed: {
      key: 'paralyzed',
      label: 'Paralyzed',
      englishName: 'Paralyzed',
      icon: '⚡',
      category: 'debuff',
      group: 'hard_cc',
      defaultDuration: 2,
      tickTiming: 'turn_end',
      summaryTr: 'No Actions/Movement, auto-fails STR/DEX saves, incoming attacks have Advantage, and melee (≤1 cell) hits Auto-Crit. Breaks Concentration.',
      effects: {
        paralyzed: true,
        noAction: true,
        noBonusAction: true,
        noReaction: true,
        noMovement: true,
        immobilized: true,
        autoFailSaves: ['str', 'dex'],
        grantAdvantageOnIncomingAttacks: true,
        meleeAutoCrit: true,
        breaksConcentration: true
      }
    },
    incapacitated: {
      key: 'incapacitated',
      label: 'Etkisiz',
      englishName: 'Incapacitated',
      icon: '😵',
      category: 'debuff',
      group: 'hard_cc',
      defaultDuration: 1,
      tickTiming: 'turn_end',
      summaryTr: 'Cannot use Action, Bonus Action, or Reaction. Immediately breaks Concentration.',
      effects: {
        incapacitated: true,
        noAction: true,
        noBonusAction: true,
        noReaction: true,
        breaksConcentration: true
      }
    },
    unconscious: {
      key: 'unconscious',
      label: 'Unconscious',
      englishName: 'Unconscious',
      icon: '💤',
      category: 'debuff',
      group: 'hard_cc',
      defaultDuration: null,
      tickTiming: 'turn_end',
      summaryTr: '0 HP / Unconscious: No Action, Bonus Action, Reaction, or Movement. Auto-fails STR/DEX saves, incoming attacks have Advantage, melee (≤1 cell) hits Auto-Crit. Breaks Concentration.',
      effects: {
        unconscious: true,
        incapacitated: true,
        paralyzed: true,
        noAction: true,
        noBonusAction: true,
        noReaction: true,
        noMovement: true,
        immobilized: true,
        autoFailSaves: ['str', 'dex'],
        grantAdvantageOnIncomingAttacks: true,
        meleeAutoCrit: true,
        breaksConcentration: true
      }
    },
    lethargic: {
      key: 'lethargic',
      label: 'Bitkin (Lethargic)',
      englishName: 'Lethargic',
      icon: '😴',
      category: 'debuff',
      group: 'hard_cc',
      defaultDuration: 1,
      tickTiming: 'turn_end',
      summaryTr: 'Haste Concentration broken: Incapacitated for 1 round (no Action, Bonus Action, Reaction, or Movement).',
      effects: {
        lethargic: true,
        incapacitated: true,
        noAction: true,
        noBonusAction: true,
        noReaction: true,
        noMovement: true,
        immobilized: true,
        breaksConcentration: true
      }
    },
    restrained: {
      key: 'restrained',
      label: 'Restrained',
      englishName: 'Restrained',
      icon: '🕸️',
      category: 'debuff',
      group: 'hard_cc',
      defaultDuration: 2,
      tickTiming: 'turn_end',
      summaryTr: 'Movement becomes 0. Own attacks and DEX saves have Disadvantage; incoming attacks have Advantage.',
      effects: {
        restrained: true,
        immobilized: true,
        noMovement: true,
        movementMultiplier: 0,
        disadvantageOnAttacks: true,
        grantAdvantageOnIncomingAttacks: true,
        saveDisadvantage: ['dex']
      }
    },
    frightened: {
      key: 'frightened',
      label: 'Frightened',
      englishName: 'Frightened',
      icon: '😱',
      category: 'debuff',
      group: 'hard_cc',
      defaultDuration: 2,
      tickTiming: 'turn_end',
      summaryTr: 'Attack Rolls suffer Disadvantage.',
      effects: {
        frightened: true,
        disadvantageOnAttacks: true
      }
    },

    // --- B. Duyu, Saldırı & 2. Aşama Silah Yeteneği Etkileri ---
    blinded: {
      key: 'blinded',
      label: 'Blinded',
      englishName: 'Blinded',
      icon: '🙈',
      category: 'debuff',
      group: 'sense',
      defaultDuration: 2,
      tickTiming: 'turn_end',
      summaryTr: 'Own attacks have Disadvantage; incoming attacks have Advantage.',
      effects: {
        blinded: true,
        disadvantageOnAttacks: true,
        grantAdvantageOnIncomingAttacks: true
      }
    },
    poisoned: {
      key: 'poisoned',
      label: 'Poisoned',
      englishName: 'Poisoned',
      icon: '🤢',
      category: 'debuff',
      group: 'sense',
      defaultDuration: 2,
      tickTiming: 'turn_end',
      summaryTr: 'Attack Rolls suffer Disadvantage.',
      effects: {
        poisoned: true,
        disadvantageOnAttacks: true
      }
    },
    invisible: {
      key: 'invisible',
      label: 'Invisible',
      englishName: 'Invisible',
      icon: '👻',
      category: 'buff',
      group: 'sense',
      defaultDuration: 10,
      tickTiming: 'turn_end',
      summaryTr: 'Own attacks have Advantage; incoming attacks have Disadvantage. Breaks on attack or spell cast.',
      effects: {
        invisible: true,
        advantageOnAttacks: true,
        grantDisadvantageOnIncomingAttacks: true,
        clearOnOffensiveAction: true
      }
    },
    greater_invisible: {
      key: 'greater_invisible',
      label: 'Greater Invisibility',
      englishName: 'Greater Invisibility',
      icon: '👁️',
      category: 'buff',
      group: 'sense',
      defaultDuration: 10,
      tickTiming: 'turn_end',
      summaryTr: 'Own attacks have Advantage; incoming attacks have Disadvantage. Does not break on attack or spell cast.',
      effects: {
        invisible: true,
        greaterInvisible: true,
        advantageOnAttacks: true,
        grantDisadvantageOnIncomingAttacks: true,
        clearOnOffensiveAction: false
      }
    },
    dazed: {
      key: 'dazed',
      label: 'Dazed',
      englishName: 'Dazed',
      icon: '🤯',
      category: 'debuff',
      group: 'weapon',
      defaultDuration: 1,
      tickTiming: 'turn_end',
      summaryTr: 'Cannot use Reactions, WIS saves have Disadvantage, and positive DEX bonus to AC is disabled.',
      effects: {
        dazed: true,
        noReaction: true,
        saveDisadvantage: ['wis'],
        disablePositiveDexAc: true
      }
    },
    gaping_wounds: {
      key: 'gaping_wounds',
      label: 'Gaping Wounds',
      englishName: 'Gaping Wounds',
      icon: '💢',
      category: 'debuff',
      group: 'weapon',
      defaultDuration: 2,
      tickTiming: 'turn_end',
      summaryTr: 'Weapon attacks against this target deal an extra +2 Piercing damage.',
      effects: {
        gapingWounds: true,
        extraDamageTakenOnHit: 2,
        extraDamageTakenType: 'piercing',
        weaponAttacksOnly: true
      }
    },
    hamstrung: {
      key: 'hamstrung',
      label: 'Hamstrung',
      englishName: 'Hamstrung',
      icon: '🦵',
      category: 'debuff',
      group: 'weapon',
      defaultDuration: 2,
      tickTiming: 'turn_end',
      summaryTr: 'Maximum Movement speed is halved (50%).',
      effects: {
        hamstrung: true,
        movementMultiplier: 0.5
      }
    },

    // --- C. Tur Başı Hasar (DoT) & Zırh Etkileri ---
    bleeding: {
      key: 'bleeding',
      label: 'Kanama',
      englishName: 'Bleeding',
      icon: '🩸',
      category: 'debuff',
      group: 'dot',
      defaultDuration: 2,
      tickTiming: 'turn_start',
      summaryTr: 'Takes 1d4 Slashing damage at turn start and has Disadvantage on CON saves (including Concentration).',
      effects: {
        bleeding: true,
        dotDice: '1d4',
        dotDamage: { min: 1, max: 4, dice: '1d4', type: 'slashing' },
        tickTiming: 'turn_start',
        saveDisadvantage: ['con']
      }
    },
    burning: {
      key: 'burning',
      label: 'Burning',
      englishName: 'Burning',
      icon: '🔥',
      category: 'debuff',
      group: 'dot',
      defaultDuration: 2,
      tickTiming: 'turn_start',
      summaryTr: 'Takes 1d4 Fire damage at turn start.',
      effects: {
        burning: true,
        dotDice: '1d4',
        dotDamage: { min: 1, max: 4, dice: '1d4', type: 'fire' },
        tickTiming: 'turn_start'
      }
    },
    acid: {
      key: 'acid',
      label: 'Asit',
      englishName: 'Acid',
      icon: '🧪',
      category: 'debuff',
      group: 'debuff',
      defaultDuration: 2,
      tickTiming: 'turn_end',
      summaryTr: 'Reduces effective AC by 2.',
      effects: {
        acid: true,
        acBonus: -2
      }
    },

    // --- D. Klasik BG3 Buff / Debuff'lar ---
    blessed: {
      key: 'blessed',
      label: 'Blessed',
      englishName: 'Blessed',
      icon: '✨',
      category: 'buff',
      group: 'buff',
      defaultDuration: 10,
      tickTiming: 'turn_end',
      summaryTr: 'Adds +1d4 to Attack Rolls and Saving Throws.',
      effects: {
        blessed: true,
        attackRollDiceBonus: '1d4',
        saveRollDiceBonus: '1d4'
      }
    },
    bane: {
      key: 'bane',
      label: 'Lanetli',
      englishName: 'Bane',
      icon: '💀',
      category: 'debuff',
      group: 'debuff',
      defaultDuration: 10,
      tickTiming: 'turn_end',
      summaryTr: 'Subtracts -1d4 from Attack Rolls and Saving Throws.',
      effects: {
        bane: true,
        attackRollDicePenalty: '1d4',
        saveRollDicePenalty: '1d4'
      }
    },
    hasted: {
      key: 'hasted',
      label: 'Hasted',
      englishName: 'Hasted',
      icon: '⏩',
      category: 'buff',
      group: 'buff',
      defaultDuration: 10,
      tickTiming: 'turn_end',
      summaryTr: 'Grants +2 AC, 2x Movement speed, and +1 extra Action per turn. Losing Concentration inflicts Lethargic for 1 round.',
      effects: {
        hasted: true,
        acBonus: 2,
        movementMultiplier: 2,
        extraActionsPerTurn: 1,
        onBreakApplyConditionKey: 'lethargic',
        onBreakApplyConditionDuration: 1
      }
    },

    // --- E. Destekleyici Klasik Büyü / Aksiyon Durumları ---
    faerie_fire: {
      key: 'faerie_fire',
      label: 'Faerie Fire',
      englishName: 'Faerie Fire',
      icon: '🧚',
      category: 'debuff',
      group: 'debuff',
      defaultDuration: 10,
      tickTiming: 'turn_end',
      summaryTr: 'Outlined in radiant light; attacks against this target have Advantage.',
      effects: {
        faerieFire: true,
        grantAdvantageOnIncomingAttacks: true
      }
    },
    slowed: {
      key: 'slowed',
      label: 'Slowed',
      englishName: 'Slowed',
      icon: '🐌',
      category: 'debuff',
      group: 'debuff',
      defaultDuration: 10,
      tickTiming: 'turn_end',
      summaryTr: '-2 AC, halved Movement, and cannot use Reactions.',
      effects: {
        slowed: true,
        acBonus: -2,
        movementMultiplier: 0.5,
        noReaction: true
      }
    },
    hidden: {
      key: 'hidden',
      label: 'Gizli (Hidden)',
      englishName: 'Hidden',
      icon: '🥷',
      category: 'buff',
      group: 'sense',
      defaultDuration: null,
      tickTiming: 'turn_end',
      summaryTr: 'Grants Advantage on the next attack; consumed on hit or miss.',
      effects: {
        hidden: true,
        advantageOnAttacks: true,
        clearOnOffensiveAction: true
      }
    },
    helped: {
      key: 'helped',
      label: 'Desteklendi (Help)',
      englishName: 'Helped',
      icon: '🤝',
      category: 'buff',
      group: 'buff',
      defaultDuration: 1,
      tickTiming: 'turn_end',
      summaryTr: 'Grants Advantage on the next attack against this target; consumed afterwards.',
      effects: {
        helped: true,
        clearOnOffensiveAction: true
      }
    },
    shielded: {
      key: 'shielded',
      label: 'Shield (+5 AC)',
      englishName: 'Shield',
      icon: '🛡️',
      category: 'buff',
      group: 'buff',
      defaultDuration: 1,
      tickTiming: 'turn_start',
      summaryTr: 'Shield spell: Grants +5 AC until the start of your next turn and blocks Magic Missile damage.',
      effects: {
        shielded: true,
        acBonus: 5,
        immuneMagicMissile: true,
        tickTiming: 'turn_start'
      }
    },
    flying: {
      key: 'flying',
      label: 'Flying',
      englishName: 'Flying',
      icon: '🪽',
      category: 'buff',
      group: 'movement',
      defaultDuration: 10,
      tickTiming: 'turn_end',
      summaryTr: 'Can fly (60 ft fly speed), ignoring difficult terrain and ground hazards. Falls if Concentration breaks or hard CC hits.',
      effects: {
        flying: true,
        flySpeed: 60,
        ignoreDifficultTerrain: true,
        ignoreGroundHazards: true
      }
    },
    enhanced_leap: {
      key: 'enhanced_leap',
      label: 'Enhanced Leap',
      englishName: 'Enhanced Leap',
      icon: '🦘',
      category: 'buff',
      group: 'movement',
      defaultDuration: 10,
      tickTiming: 'turn_end',
      summaryTr: 'Triples (3x) Jump distance.',
      effects: {
        enhancedLeap: true,
        jumpMultiplier: 3
      }
    }
  });

  const CONCENTRATION_BREAKING_KEYS = Object.freeze([
    'stunned',
    'paralyzed',
    'incapacitated',
    'unconscious',
    'lethargic'
  ]);

  /**
   * Eski id / Türkçe / İngilizce etiketlerden kanonik condition anahtarına eşleme tablosu
   */
  const CONDITION_ALIASES = Object.freeze({
    prone: 'prone',
    preset_prone: 'prone',
    status_prone: 'prone',
    bg3_spell_prone: 'prone',
    yere_dusmus: 'prone',
    'yere dusmus': 'prone',
    'yere düşmüş': 'prone',
    dusmus: 'prone',
    'düşmüş': 'prone',
    devrilmis: 'prone',
    'devrilmiş': 'prone',
    bg3_wa_prone: 'prone',
    topple: 'prone',
    trip: 'prone',

    stunned: 'stunned',
    preset_stun: 'stunned',
    status_stunned: 'stunned',
    bg3_spell_stunned: 'stunned',
    sersemlemis: 'stunned',
    'sersemlemiş': 'stunned',
    sersemleme: 'stunned',
    sersem: 'stunned',
    bg3_status_stunned: 'stunned',

    paralyzed: 'paralyzed',
    paralysed: 'paralyzed',
    preset_paralyzed: 'paralyzed',
    status_paralyzed: 'paralyzed',
    bg3_spell_paralyzed: 'paralyzed',
    felc: 'paralyzed',
    'felç': 'paralyzed',
    felcli: 'paralyzed',
    'felçli': 'paralyzed',
    tutulmus: 'paralyzed',
    'tutulmuş': 'paralyzed',
    bg3_status_paralyzed: 'paralyzed',

    incapacitated: 'incapacitated',
    status_incapacitated: 'incapacitated',
    etkisiz: 'incapacitated',
    'etkisiz halde': 'incapacitated',
    bg3_status_incapacitated: 'incapacitated',

    unconscious: 'unconscious',
    status_unconscious: 'unconscious',
    preset_sleep: 'unconscious',
    status_sleep: 'unconscious',
    bg3_spell_sleep: 'unconscious',
    baygin: 'unconscious',
    'baygın': 'unconscious',
    uyku: 'unconscious',
    uykuda: 'unconscious',
    asleep: 'unconscious',
    sleeping: 'unconscious',
    bg3_status_unconscious: 'unconscious',

    lethargic: 'lethargic',
    bitkin: 'lethargic',
    'bitkin (lethargic)': 'lethargic',

    restrained: 'restrained',
    status_restrained: 'restrained',
    bg3_spell_restrained: 'restrained',
    status_entangled: 'restrained',
    preset_entangled: 'restrained',
    entangled: 'restrained',
    webbed: 'restrained',
    kisitlanmis: 'restrained',
    'kısıtlanmış': 'restrained',
    sarilmis: 'restrained',
    'sarılmış': 'restrained',
    dolanmis: 'restrained',
    'dolanmış': 'restrained',
    'sarılmış / dolanmış': 'restrained',
    'sarilmis / dolanmis': 'restrained',
    bg3_status_restrained: 'restrained',

    frightened: 'frightened',
    preset_fear: 'frightened',
    status_frightened: 'frightened',
    bg3_spell_frightened: 'frightened',
    korku: 'frightened',
    korkmus: 'frightened',
    'korkmuş': 'frightened',
    korkutulmus: 'frightened',
    'korkutulmuş': 'frightened',
    bg3_status_frightened: 'frightened',

    blinded: 'blinded',
    blind: 'blinded',
    preset_blind: 'blinded',
    status_blinded: 'blinded',
    bg3_spell_blinded: 'blinded',
    kor: 'blinded',
    'kör': 'blinded',
    korluk: 'blinded',
    'körlük': 'blinded',
    bg3_status_blinded: 'blinded',

    poisoned: 'poisoned',
    preset_poison: 'poisoned',
    status_poisoned: 'poisoned',
    bg3_spell_poisoned: 'poisoned',
    zehirlenmis: 'poisoned',
    'zehirlenmiş': 'poisoned',
    zehirlenme: 'poisoned',
    zehirli: 'poisoned',
    zehir: 'poisoned',
    bg3_status_poisoned: 'poisoned',

    invisible: 'invisible',
    invisibility: 'invisible',
    preset_invis: 'invisible',
    status_invisible: 'invisible',
    bg3_spell_invisible: 'invisible',
    gorunmez: 'invisible',
    'görünmez': 'invisible',
    gorunmezlik: 'invisible',
    'görünmezlik': 'invisible',
    bg3_status_invisible: 'invisible',

    greater_invisible: 'greater_invisible',
    greater_invisibility: 'greater_invisible',
    'greater invisibility': 'greater_invisible',
    'ustun gorunmezlik': 'greater_invisible',
    'üstün görünmezlik': 'greater_invisible',
    bg3_status_greater_invisible: 'greater_invisible',

    dazed: 'dazed',
    status_dazed: 'dazed',
    preset_dazed: 'dazed',
    saskin: 'dazed',
    'şaşkın': 'dazed',
    sersemletilmis: 'dazed',
    bg3_wa_dazed: 'dazed',
    pommel_strike: 'dazed',
    concussive_smash: 'dazed',

    gaping_wounds: 'gaping_wounds',
    'gaping wounds': 'gaping_wounds',
    acik_yara: 'gaping_wounds',
    'açık yara': 'gaping_wounds',
    bg3_wa_gaping_wounds: 'gaping_wounds',
    piercing_strike: 'gaping_wounds',

    hamstrung: 'hamstrung',
    tendon_kesilmis: 'hamstrung',
    'tendon kesilmiş': 'hamstrung',
    bg3_wa_hamstrung: 'hamstrung',
    hamstring_shot: 'hamstrung',

    bleeding: 'bleeding',
    bleed: 'bleeding',
    preset_bleed: 'bleeding',
    status_bleeding: 'bleeding',
    bg3_status_bleeding: 'bleeding',
    kanama: 'bleeding',
    kaniyor: 'bleeding',
    'kanıyor': 'bleeding',
    bg3_wa_bleeding: 'bleeding',
    lacerate: 'bleeding',

    burning: 'burning',
    burn: 'burning',
    preset_burn: 'burning',
    status_burning: 'burning',
    bg3_spell_burning: 'burning',
    yaniyor: 'burning',
    'yanıyor': 'burning',
    yanma: 'burning',
    ateste: 'burning',
    'ateşte': 'burning',
    bg3_status_burning: 'burning',

    acid: 'acid',
    preset_acid: 'acid',
    status_acid: 'acid',
    asit: 'acid',
    asitli: 'acid',
    bg3_status_acid: 'acid',

    blessed: 'blessed',
    bless: 'blessed',
    preset_bless: 'blessed',
    status_blessed: 'blessed',
    bg3_spell_blessed: 'blessed',
    kutsama: 'blessed',
    kutsanmis: 'blessed',
    'kutsanmış': 'blessed',
    bg3_status_blessed: 'blessed',

    bane: 'bane',
    preset_bane: 'bane',
    status_bane: 'bane',
    status_baned: 'bane',
    bg3_spell_bane: 'bane',
    lanetli: 'bane',
    yikim: 'bane',
    'yıkım': 'bane',
    bg3_status_bane: 'bane',

    hasted: 'hasted',
    haste: 'hasted',
    preset_haste: 'hasted',
    status_hasted: 'hasted',
    bg3_spell_hasted: 'hasted',
    acele: 'hasted',
    hizlandirilmis: 'hasted',
    'hızlandırılmış': 'hasted',
    bg3_status_hasted: 'hasted',

    faerie_fire: 'faerie_fire',
    preset_faerie_fire: 'faerie_fire',
    status_faerie_fire: 'faerie_fire',
    bg3_spell_faerie_fire: 'faerie_fire',
    'faerie fire': 'faerie_fire',
    'peri atesi': 'faerie_fire',
    'peri ateşi': 'faerie_fire',
    bg3_status_faerie_fire: 'faerie_fire',

    slowed: 'slowed',
    slow: 'slowed',
    preset_slow: 'slowed',
    status_slowed: 'slowed',
    bg3_spell_slowed: 'slowed',
    yavaslamis: 'slowed',
    'yavaşlamış': 'slowed',
    yavaslatma: 'slowed',
    'yavaşlatma': 'slowed',
    bg3_status_slowed: 'slowed',

    hidden: 'hidden',
    bg3_ca_hidden: 'hidden',
    helped: 'helped',
    bg3_ca_helped: 'helped',

    shielded: 'shielded',
    shield: 'shielded',
    'kalkan (+5 ac)': 'shielded',
    'kalkan büyüsü': 'shielded',
    'büyü kalkanı': 'shielded',
    bg3_status_shielded: 'shielded',

    flying: 'flying',
    fly: 'flying',
    'uçuyor': 'flying',
    ucuyor: 'flying',
    'uçuş': 'flying',
    ucus: 'flying',
    bg3_status_flying: 'flying',

    enhanced_leap: 'enhanced_leap',
    enhance_leap: 'enhanced_leap',
    'enhance leap': 'enhanced_leap',
    'enhanced leap': 'enhanced_leap',
    jump: 'enhanced_leap',
    'güçlü sıçrayış': 'enhanced_leap',
    'guclu sicrayis': 'enhanced_leap',
    'gelişmiş sıçrama': 'enhanced_leap',
    'gelismis sicrama': 'enhanced_leap',
    bg3_status_enhanced_leap: 'enhanced_leap'
  });

  function cloneJson(obj) {
    if (!obj || typeof obj !== 'object') return obj;
    return JSON.parse(JSON.stringify(obj));
  }

  function normalizeAbilityCode(ab) {
    if (!ab) return '';
    const s = String(ab).trim().toLowerCase();
    if (s.startsWith('str') || s === 'kuvvet') return 'str';
    if (s.startsWith('dex') || s === 'çeviklik' || s === 'ceviklik') return 'dex';
    if (s.startsWith('con') || s === 'dayanıklılık' || s === 'dayaniklilik') return 'con';
    if (s.startsWith('int') || s === 'zeka') return 'int';
    if (s.startsWith('wis') || s === 'bilgelik') return 'wis';
    if (s.startsWith('cha') || s === 'karizma') return 'cha';
    return s;
  }

  /**
   * Herhangi bir isim, id veya anahtardan kanonik condition key'i çözer.
   */
  function resolveConditionKey(input) {
    if (!input) return null;
    if (typeof input === 'object') {
      if (input.key && CONDITIONS_REGISTRY[input.key]) return input.key;
      const candidates = [
        input.key,
        input.conditionKey,
        input.name,
        input.label,
        input.englishName,
        input.id
      ];
      for (let i = 0; i < candidates.length; i++) {
        if (!candidates[i]) continue;
        const resolved = resolveConditionKey(candidates[i]);
        if (resolved) return resolved;
      }
      // Eski flag tabanlı objelerden çıkarım
      const eff = input.effects || {};
      if (eff.unconscious || eff.asleep) return 'unconscious';
      if (eff.paralyzed) return 'paralyzed';
      if (eff.stunned) return 'stunned';
      if (eff.incapacitated) return eff.lethargic ? 'lethargic' : 'incapacitated';
      if (eff.restrained || eff.entangled) return 'restrained';
      if (eff.prone) return 'prone';
      if (eff.frightened) return 'frightened';
      if (eff.blinded || eff.blind) return 'blinded';
      if (eff.poisoned) return 'poisoned';
      if (eff.dazed) return 'dazed';
      if (eff.gapingWounds) return 'gaping_wounds';
      if (eff.hamstrung) return 'hamstrung';
      if (eff.bleeding) return 'bleeding';
      if (eff.burning) return 'burning';
      if (eff.acid) return 'acid';
      if (eff.blessed) return 'blessed';
      if (eff.bane) return 'bane';
      if (eff.hasted) return 'hasted';
      if (eff.greaterInvisible) return 'greater_invisible';
      if (eff.invisible) return 'invisible';
      if (eff.faerieFire) return 'faerie_fire';
      if (eff.slowed) return 'slowed';
      if (eff.shielded) return 'shielded';
      if (eff.flying) return 'flying';
      if (eff.enhancedLeap) return 'enhanced_leap';
      if (eff.dotDamage && typeof eff.dotDamage === 'object') {
        const dt = String(eff.dotDamage.type || '').trim().toLowerCase();
        if (dt === 'fire') return 'burning';
        if (dt === 'acid') return 'acid';
        if (dt === 'poison') return 'poisoned';
        if (dt === 'slashing') return 'bleeding';
      }
      return null;
    }

    const raw = String(input).trim();
    if (!raw) return null;
    const lower = raw.toLowerCase();
    if (CONDITIONS_REGISTRY[lower]) return lower;
    if (CONDITION_ALIASES[lower]) return CONDITION_ALIASES[lower];

    // Parantez içi İngilizce/alternatif isimleri kontrol et ("Sarılmış / Dolanmış (Entangled)" gibi)
    const parenMatch = lower.match(/\(([^)]+)\)/);
    if (parenMatch && parenMatch[1]) {
      const inner = parenMatch[1].trim();
      const innerUnderscore = inner.replace(/[\s-]+/g, '_');
      if (CONDITIONS_REGISTRY[inner]) return inner;
      if (CONDITION_ALIASES[inner]) return CONDITION_ALIASES[inner];
      if (CONDITIONS_REGISTRY[innerUnderscore]) return innerUnderscore;
      if (CONDITION_ALIASES[innerUnderscore]) return CONDITION_ALIASES[innerUnderscore];
    }

    // Parantez veya alt ek temizleyerek tekrar dene ("Kanama (Bleeding)" gibi)
    const clean = lower.replace(/\s*\([^)]*\)\s*/g, ' ').trim();
    if (CONDITIONS_REGISTRY[clean]) return CONDITIONS_REGISTRY[clean];
    if (CONDITION_ALIASES[clean]) return CONDITION_ALIASES[clean];
    const underscore = clean.replace(/[\s-]+/g, '_');
    if (CONDITIONS_REGISTRY[underscore]) return underscore;
    if (CONDITION_ALIASES[underscore]) return CONDITION_ALIASES[underscore];

    if (clean.includes('/')) {
      const parts = clean.split('/').map(p => p.trim()).filter(Boolean);
      for (let i = 0; i < parts.length; i++) {
        const sub = resolveConditionKey(parts[i]);
        if (sub) return sub;
      }
    }

    return null;
  }

  function getConditionDefinition(keyOrEffect) {
    const key = resolveConditionKey(keyOrEffect);
    return key ? CONDITIONS_REGISTRY[key] : null;
  }

  function listCanonicalConditions() {
    return Object.values(CONDITIONS_REGISTRY).filter(c => c.key !== 'hidden' && c.key !== 'helped');
  }

  /**
   * 4. Aşama kanonik condition nesnesi üretir; eski combat-engine alanlarıyla da %100 uyumludur.
   */
  function createConditionInstance(input = {}) {
    if (!input || typeof input !== 'object') {
      input = { key: String(input || 'custom') };
    }
    const resolvedKey = resolveConditionKey(input);
    const def = resolvedKey ? CONDITIONS_REGISTRY[resolvedKey] : null;

    const key = resolvedKey || String(input.key || input.id || input.name || 'custom').trim().toLowerCase().replace(/\s+/g, '_');
    const label = String(input.label || input.name || (def ? def.label : key)).trim();

    let duration = null;
    if (input.duration !== undefined && input.duration !== null && input.duration !== '' && input.duration !== 'infinite' && input.duration !== '∞') {
      const parsed = parseInt(input.duration, 10);
      duration = Number.isFinite(parsed) && parsed > 0 ? parsed : null;
    } else if (input.duration === undefined && def && def.defaultDuration != null) {
      duration = def.defaultDuration;
    }

    const mergedEffects = Object.assign(
      {},
      def ? cloneJson(def.effects) : {},
      input.effects && typeof input.effects === 'object' ? cloneJson(input.effects) : {}
    );

    const tickTiming = input.tickTiming || mergedEffects.tickTiming || (def ? def.tickTiming : 'turn_end');
    const saveAbilityRaw = input.saveAbility || input.save_ability || input.saveStat || input.save_stat || input.repeatSaveAbility || null;
    const saveAbility = saveAbilityRaw ? normalizeAbilityCode(saveAbilityRaw) : null;
    const saveDcParsed = input.saveDc != null && input.saveDc !== '' ? parseInt(input.saveDc, 10) : null;
    const saveDc = Number.isFinite(saveDcParsed) && saveDcParsed > 0 ? saveDcParsed : null;
    const repeatSaveTiming = input.repeatSaveTiming === 'turn_end' ? 'turn_end' : null;

    const id = input.id
      ? String(input.id)
      : ('cond_' + key + '_' + Date.now().toString(36) + '_' + Math.floor(Math.random() * 10000));

    const out = {
      id,
      key,
      label,
      name: label,
      icon: input.icon || (def ? def.icon : '✨'),
      category: input.category || (def ? def.category : 'debuff'),
      duration,
      tickTiming,
      sourceTokenId: input.sourceTokenId || null,
      sourceName: input.sourceName || null,
      saveDc,
      saveAbility,
      repeatSaveTiming,
      linkedConcentrationId: input.linkedConcentrationId || null,
      spellName: input.spellName || null,
      locked: Boolean(input.locked),
      customRuleText: input.customRuleText || (def ? def.summaryTr : ''),
      effects: mergedEffects
    };

    if (input.expiresOn) out.expiresOn = input.expiresOn;
    if (input.permanent != null) out.permanent = Boolean(input.permanent);
    if (input.isCustomCondition || input.customCondition) out.isCustomCondition = true;
    return out;
  }

  /**
   * Deklaratif customCondition şemasını normalize eder (sıfır hardcode mekanik desteği).
   */
  function normalizeCustomConditionSpec(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const rawLabel = String(raw.label || raw.name || raw.key || '').trim();
    if (!rawLabel) return null;
    const slug = String(raw.key || rawLabel)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_çğıöşü]+/gi, '_')
      .replace(/^_+|_+$/g, '') || 'custom_condition';
    const rawDuration = raw.duration !== undefined ? raw.duration : raw.durationRounds;
    let duration = null;
    if (rawDuration !== undefined && rawDuration !== null && rawDuration !== '' && rawDuration !== 'infinite' && rawDuration !== '∞') {
      const parsed = parseInt(rawDuration, 10);
      duration = Number.isFinite(parsed) && parsed > 0 ? parsed : null;
    }
    const rawSaveAbility = raw.saveAbility || raw.save_ability || raw.saveStat || raw.save_stat || raw.repeatSaveAbility || null;
    const saveAbility = rawSaveAbility ? normalizeAbilityCode(rawSaveAbility) : null;
    const saveDcParsed = raw.saveDc != null && raw.saveDc !== '' ? parseInt(raw.saveDc, 10) : null;
    const saveDc = Number.isFinite(saveDcParsed) && saveDcParsed > 0 ? saveDcParsed : null;

    const acDeltaNum = Number(raw.acDelta !== undefined ? raw.acDelta : raw.acBonus);
    const acDelta = Number.isFinite(acDeltaNum) ? Math.trunc(acDeltaNum) : 0;
    const atkDeltaNum = Number(raw.attackDelta !== undefined ? raw.attackDelta : raw.attackRollBonus);
    const attackDelta = Number.isFinite(atkDeltaNum) ? Math.trunc(atkDeltaNum) : 0;
    const saveDeltaNum = Number(raw.saveDelta !== undefined ? raw.saveDelta : raw.saveRollBonus);
    const saveDelta = Number.isFinite(saveDeltaNum) ? Math.trunc(saveDeltaNum) : 0;

    const rawMult = raw.speedMultiplier !== undefined ? raw.speedMultiplier : raw.movementMultiplier;
    const parsedMult = rawMult !== undefined && rawMult !== null && rawMult !== '' ? Number(rawMult) : 1;
    const speedMultiplier = Number.isFinite(parsedMult) && parsedMult >= 0 ? Math.min(4, parsedMult) : 1;

    const dotDice = raw.dotDice ? String(raw.dotDice).trim() : (raw.dotDamage && raw.dotDamage.dice ? String(raw.dotDamage.dice).trim() : null);
    const dotType = raw.dotType ? String(raw.dotType).trim().toLowerCase() : (raw.dotDamage && raw.dotDamage.type ? String(raw.dotDamage.type).trim().toLowerCase() : (dotDice ? 'psychic' : null));
    const tickTiming = raw.tickTiming === 'turn_start' || raw.tickTiming === 'turn_end'
      ? raw.tickTiming
      : (dotDice ? 'turn_start' : 'turn_end');
    const grantsAdvantageOnAttack = Boolean(raw.grantsAdvantageOnAttack || raw.advantageOnAttacks);
    const grantsAdvantageAgainst = Boolean(raw.grantsAdvantageAgainst || raw.grantAdvantageOnIncomingAttacks);
    const category = ['buff', 'debuff', 'control', 'neutral'].includes(raw.category) ? raw.category : (acDelta > 0 || attackDelta > 0 || saveDelta > 0 || grantsAdvantageOnAttack ? 'buff' : 'debuff');

    return {
      key: slug,
      label: rawLabel,
      name: rawLabel,
      icon: raw.icon ? String(raw.icon) : '✨',
      category,
      duration: duration !== null ? duration : 2,
      acDelta,
      attackDelta,
      saveDelta,
      speedMultiplier,
      dotDice: dotDice || null,
      dotType: dotType || null,
      tickTiming,
      grantsAdvantageOnAttack,
      grantsAdvantageAgainst,
      saveStat: saveAbility,
      saveAbility,
      saveDc,
      repeatSaveTiming: raw.repeatSaveTiming === 'turn_end' ? 'turn_end' : null,
      customRuleText: raw.customRuleText ? String(raw.customRuleText) : ''
    };
  }

  /**
   * Normalize edilmiş customCondition'ı kanonik condition nesnesi formatına çevirir.
   */
  function createCustomConditionInstance(raw, context = {}) {
    const spec = normalizeCustomConditionSpec(raw);
    if (!spec) return null;
    const effects = {};
    if (spec.acDelta !== 0) effects.acDelta = spec.acDelta;
    if (spec.attackDelta !== 0) effects.attackDelta = spec.attackDelta;
    if (spec.saveDelta !== 0) effects.saveDelta = spec.saveDelta;
    if (spec.speedMultiplier !== 1) effects.speedMultiplier = spec.speedMultiplier;
    if (spec.dotDice) {
      effects.dotDice = spec.dotDice;
      effects.dotType = spec.dotType || 'psychic';
    }
    if (spec.grantsAdvantageOnAttack) effects.grantsAdvantageOnAttack = true;
    if (spec.grantsAdvantageAgainst) effects.grantsAdvantageAgainst = true;

    const parts = [];
    if (spec.acDelta) parts.push(`AC ${spec.acDelta > 0 ? '+' : ''}${spec.acDelta}`);
    if (spec.attackDelta) parts.push(`Attack ${spec.attackDelta > 0 ? '+' : ''}${spec.attackDelta}`);
    if (spec.saveDelta) parts.push(`Kurtarma ${spec.saveDelta > 0 ? '+' : ''}${spec.saveDelta}`);
    if (spec.speedMultiplier !== 1) parts.push(`Speed x${spec.speedMultiplier}`);
    if (spec.dotDice) parts.push(`${spec.dotDice} ${spec.dotType || ''} DoT`.trim());
    if (spec.grantsAdvantageOnAttack) parts.push('Attack Advantage');
    if (spec.grantsAdvantageAgainst) parts.push('Grant Advantage Against');

    return createConditionInstance({
      key: spec.key,
      label: spec.label,
      name: spec.label,
      icon: spec.icon,
      category: spec.category,
      duration: context.duration !== undefined ? context.duration : spec.duration,
      tickTiming: spec.tickTiming,
      sourceTokenId: context.sourceTokenId || null,
      sourceName: context.sourceName || null,
      saveAbility: spec.saveAbility,
      saveStat: spec.saveStat,
      saveDc: spec.saveDc,
      repeatSaveTiming: spec.repeatSaveTiming,
      linkedConcentrationId: context.linkedConcentrationId || null,
      spellName: context.spellName || null,
      customRuleText: spec.customRuleText || parts.join(', '),
      isCustomCondition: true,
      effects
    });
  }

  function mergeConditionDuration(existingDuration, incomingDuration, { overrideDuration = false } = {}) {
    if (overrideDuration) {
      return incomingDuration !== undefined ? incomingDuration : existingDuration;
    }
    if (existingDuration === null || incomingDuration === null) {
      return null;
    }
    const ex = Number(existingDuration);
    const inc = Number(incomingDuration);
    const exValid = Number.isFinite(ex) && ex > 0;
    const incValid = Number.isFinite(inc) && inc > 0;
    if (exValid && incValid) return Math.max(ex, inc);
    if (incValid) return inc;
    if (exValid) return ex;
    return null;
  }

  function getConditionDedupIdentity(cond) {
    if (!cond || typeof cond !== 'object') return null;
    if (cond.allowDuplicate) return null;
    const canonical = resolveConditionKey(cond);
    if (canonical) return `key:${canonical}`;
    const rawKey = String(cond.key || '').trim().toLowerCase();
    if (rawKey && !rawKey.startsWith('custom')) return `key:${rawKey}`;
    const rawName = String(cond.label || cond.name || '').trim().toLowerCase();
    if (rawName) return `name:${rawName}`;
    if (cond.id) return `id:${String(cond.id)}`;
    return null;
  }

  /**
   * Bir aktif durum listesine yeni bir durumu kesin tekilleştirme (deduplication) ile ekler veya günceller.
   * Aynı kanonik anahtar/alias aktifse ikinci kopya oluşturmaz; süreyi `Math.max` ile yeniler,
   * önceden birikmiş mükerrer kayıtları tek kayda indirger ve kaynak/odaklanma bağını günceller.
   */
  function upsertConditionInList(existingList = [], incomingInput = {}, options = {}) {
    const srcList = Array.isArray(existingList) ? existingList.filter(Boolean) : [];
    const normalized = createConditionInstance(incomingInput);
    const resolvedKey = resolveConditionKey(incomingInput) || resolveConditionKey(normalized);
    const canonicalDef = resolvedKey ? CONDITIONS_REGISTRY[resolvedKey] : null;

    const incoming = Object.assign(
      {},
      typeof incomingInput === 'object' ? cloneJson(incomingInput) : {},
      normalized,
      {
        effects: Object.assign(
          {},
          normalized.effects || {},
          (incomingInput && typeof incomingInput.effects === 'object') ? cloneJson(incomingInput.effects) : {}
        )
      }
    );

    if (canonicalDef) {
      incoming.key = resolvedKey;
      incoming.label = incomingInput?.label || canonicalDef.label;
      incoming.name = incomingInput?.name || incomingInput?.label || canonicalDef.label;
      if (!incoming.icon || incoming.icon === '✨') {
        incoming.icon = canonicalDef.icon;
      }
    }

    if (incomingInput && (incomingInput.duration === null || incomingInput.duration === 'infinite' || incomingInput.duration === '∞')) {
      incoming.duration = null;
    }

    const targetIdentity = getConditionDedupIdentity(incoming);
    const matchingIndices = [];
    for (let i = 0; i < srcList.length; i++) {
      const item = srcList[i];
      if (!item) continue;
      const itemIdentity = getConditionDedupIdentity(item);
      if (
        (incoming.id && item.id === incoming.id) ||
        (targetIdentity && itemIdentity && targetIdentity === itemIdentity)
      ) {
        matchingIndices.push(i);
      }
    }

    const replacedConcentrationIds = [];
    if (matchingIndices.length === 0) {
      const nextList = [...srcList, incoming];
      return { list: nextList, applied: incoming, refreshed: false, replacedConcentrationIds };
    }

    const primaryIdx = matchingIndices[0];
    const existing = srcList[primaryIdx];
    let mergedDuration = mergeConditionDuration(existing.duration, incoming.duration, options);
    for (let k = 1; k < matchingIndices.length; k++) {
      mergedDuration = mergeConditionDuration(mergedDuration, srcList[matchingIndices[k]].duration, options);
    }

    matchingIndices.forEach(idx => {
      const oldConc = srcList[idx]?.linkedConcentrationId;
      if (oldConc && oldConc !== incoming.linkedConcentrationId && !replacedConcentrationIds.includes(oldConc)) {
        replacedConcentrationIds.push(oldConc);
      }
    });

    const refreshedItem = Object.assign({}, existing, incoming, {
      id: existing.id || incoming.id,
      key: canonicalDef ? resolvedKey : (incoming.key || existing.key),
      label: canonicalDef ? (existing.label || canonicalDef.label) : (incoming.label || existing.label || incoming.name || existing.name),
      name: existing.name || incoming.name || (canonicalDef ? canonicalDef.label : existing.label),
      duration: existing.locked && existing.duration === null && !options.overrideDuration ? null : mergedDuration,
      locked: incomingInput?.locked !== undefined ? Boolean(incomingInput.locked) : Boolean(existing.locked),
      sourceTokenId: incoming.sourceTokenId || existing.sourceTokenId || null,
      sourceName: incoming.sourceName || existing.sourceName || null,
      saveDc: incoming.saveDc || existing.saveDc || null,
      saveAbility: incoming.saveAbility || existing.saveAbility || null,
      repeatSaveTiming: incoming.repeatSaveTiming || existing.repeatSaveTiming || null,
      linkedConcentrationId: incomingInput?.linkedConcentrationId !== undefined
        ? incoming.linkedConcentrationId
        : (incoming.linkedConcentrationId || existing.linkedConcentrationId || null),
      spellName: incoming.spellName || existing.spellName || null,
      effects: Object.assign({}, existing.effects || {}, incoming.effects || {})
    });

    const dupSet = new Set(matchingIndices.slice(1));
    const nextList = [];
    for (let i = 0; i < srcList.length; i++) {
      if (dupSet.has(i)) continue;
      nextList.push(i === primaryIdx ? refreshedItem : srcList[i]);
    }

    return { list: nextList, applied: refreshedItem, refreshed: true, replacedConcentrationIds };
  }

  function deduplicateConditionInputs(rawList = [], options = {}) {
    if (!Array.isArray(rawList) || rawList.length === 0) return [];
    let acc = [];
    for (let i = 0; i < rawList.length; i++) {
      const item = rawList[i];
      if (!item) continue;
      const res = upsertConditionInList(acc, item, options);
      acc = res.list;
    }
    return acc;
  }

  function normalizeActiveConditions(list) {
    if (!Array.isArray(list)) return [];
    return deduplicateConditionInputs(list);
  }

  /**
   * Bir durum veya effects nesnesi Concentration'ı otomatik olarak bozar mı?
   */
  function doesConditionBreakConcentration(condOrEffects) {
    if (!condOrEffects) return false;
    const resolvedKey = resolveConditionKey(condOrEffects);
    if (resolvedKey && CONCENTRATION_BREAKING_KEYS.includes(resolvedKey)) {
      return true;
    }
    const eff = condOrEffects.effects || condOrEffects;
    return Boolean(eff.breaksConcentration || eff.incapacitated || eff.stunned || eff.paralyzed || eff.lethargic);
  }

  /**
   * Aktif durumlardan tur aksiyon/hareket kilitlerini ve bonuslarını çıkarır.
   */
  function computeTurnActionModifiers(activeConditions) {
    const list = Array.isArray(activeConditions) ? activeConditions : [];
    const res = {
      disableAction: false,
      disableBonusAction: false,
      disableReaction: false,
      immobilized: false,
      extraActions: 0,
      movementMultiplier: 1,
      speedBonus: 0,
      isProne: false,
      flying: false,
      flySpeed: 0,
      jumpMultiplier: 1,
      ignoreDifficultTerrain: false,
      lockingConditions: []
    };

    for (let i = 0; i < list.length; i++) {
      const cond = list[i];
      if (!cond) continue;
      const key = cond.key || resolveConditionKey(cond);
      const def = key ? CONDITIONS_REGISTRY[key] : null;
      const eff = Object.assign({}, def ? def.effects : {}, cond.effects || {});

      if (key === 'prone' || eff.prone) res.isProne = true;
      if (key === 'flying' || eff.flying) {
        res.flying = true;
        res.flySpeed = Math.max(res.flySpeed, Number(eff.flySpeed) || 60);
      }
      if (key === 'enhanced_leap' || eff.enhancedLeap) {
        res.jumpMultiplier = Math.max(res.jumpMultiplier, Number(eff.jumpMultiplier) || 3);
      } else if (Number(eff.jumpMultiplier) > 1) {
        res.jumpMultiplier = Math.max(res.jumpMultiplier, Number(eff.jumpMultiplier));
      }
      if (eff.ignoreDifficultTerrain) res.ignoreDifficultTerrain = true;

      let lockedThis = false;
      if (eff.noAction || eff.stunned || eff.paralyzed || eff.incapacitated || eff.lethargic) {
        res.disableAction = true;
        lockedThis = true;
      }
      if (eff.noBonusAction || eff.stunned || eff.paralyzed || eff.incapacitated || eff.lethargic) {
        res.disableBonusAction = true;
        lockedThis = true;
      }
      if (eff.noReaction || eff.dazed || eff.stunned || eff.paralyzed || eff.incapacitated || eff.lethargic || eff.slowed) {
        res.disableReaction = true;
        lockedThis = true;
      }
      if (eff.noMovement || eff.immobilized || eff.stunned || eff.paralyzed || eff.restrained || eff.lethargic) {
        res.immobilized = true;
      }

      if (eff.extraActionsPerTurn != null && Number.isFinite(Number(eff.extraActionsPerTurn))) {
        res.extraActions += Math.max(0, Math.trunc(Number(eff.extraActionsPerTurn)));
      }
      const rawMoveMult = eff.movementMultiplier !== undefined ? eff.movementMultiplier : eff.speedMultiplier;
      if (rawMoveMult != null && Number.isFinite(Number(rawMoveMult))) {
        const m = Number(rawMoveMult);
        if (m <= 0) res.immobilized = true;
        else res.movementMultiplier *= m;
      }
      if (eff.speedBonus != null && Number.isFinite(Number(eff.speedBonus))) {
        res.speedBonus += Number(eff.speedBonus);
      }

      if (lockedThis) {
        res.lockingConditions.push({
          key: key || 'custom',
          label: cond.label || cond.name || (def ? def.label : 'Condition'),
          icon: cond.icon || (def ? def.icon : '⚠️')
        });
      }
    }

    if (res.immobilized) res.movementMultiplier = 0;
    return res;
  }

  /**
   * AC üzerindeki Condition modifikatörlerini hesaplar:
   * - acid (-2), hasted (+2), slowed (-2), özel acBonus değerleri
   * - dazed: pozitif DEX AC bonusunu geçici olarak devre dışı bırakır
   */
  function computeConditionACModifier(entity = {}, activeConditions = null) {
    const list = Array.isArray(activeConditions)
      ? activeConditions
      : (Array.isArray(entity?.activeEffects) ? entity.activeEffects : []);

    let acBonus = 0;
    let disablePositiveDexAc = false;
    const sources = [];

    for (let i = 0; i < list.length; i++) {
      const cond = list[i];
      if (!cond) continue;
      const key = cond.key || resolveConditionKey(cond);
      const def = key ? CONDITIONS_REGISTRY[key] : null;
      const eff = Object.assign({}, def ? def.effects : {}, cond.effects || {});

      const rawAcBonus = eff.acBonus !== undefined ? eff.acBonus : eff.acDelta;
      if (rawAcBonus != null && Number.isFinite(Number(rawAcBonus)) && Number(rawAcBonus) !== 0) {
        const val = Number(rawAcBonus);
        acBonus += val;
        sources.push({
          key: key || 'custom',
          label: cond.label || cond.name || (def ? def.label : 'Condition'),
          amount: val
        });
      }
      if (eff.disablePositiveDexAc || eff.dazed || key === 'dazed') {
        disablePositiveDexAc = true;
      }
    }

    let disabledDexAc = 0;
    if (disablePositiveDexAc) {
      let appliedPositiveDex = 0;
      if (entity && Number.isFinite(Number(entity.appliedDexAcBonus))) {
        appliedPositiveDex = Math.max(0, Number(entity.appliedDexAcBonus));
      } else {
        const dexScore = Number(
          entity?.effectiveStats?.effectiveStats?.dex
          ?? entity?.effectiveStats?.dex
          ?? entity?.dex
          ?? 10
        );
        const dexMod = Number.isFinite(Number(entity?.dexMod))
          ? Number(entity.dexMod)
          : Math.floor((dexScore - 10) / 2);

        const armorType = String(entity?.armorType || entity?.armor_type || '').toLowerCase();
        const isHeavy = armorType.includes('heavy') || armorType.includes('ağır');
        const isMedium = armorType.includes('medium') || armorType.includes('orta');
        if (dexMod > 0 && !isHeavy) {
          appliedPositiveDex = isMedium ? Math.min(2, dexMod) : dexMod;
        }
      }

      if (appliedPositiveDex > 0) {
        disabledDexAc = appliedPositiveDex;
        sources.push({
          key: 'dazed',
          label: 'Dazed (Positive DEX Disabled)',
          amount: -disabledDexAc
        });
      }
    }

    return {
      acModifier: acBonus - disabledDexAc,
      acBonus,
      disabledDexAc,
      disablePositiveDexAc,
      sources
    };
  }

  function rollDiceExpression(diceStr, rollFn) {
    const raw = String(diceStr || '1d4').trim().toLowerCase().replace(/\s+/g, '').replace(/\u2212/g, '-');
    if (/^[+-]?\d+$/.test(raw)) {
      return Math.max(0, parseInt(raw, 10) || 0);
    }
    const m = raw.match(/^(\d*)d(\d+)([+-]\d+)?$/);
    if (!m) return 0;
    const rawCount = m[1] === '' ? 1 : parseInt(m[1], 10);
    if (!Number.isFinite(rawCount) || rawCount <= 0) {
      const modOnly = m[3] ? (parseInt(m[3], 10) || 0) : 0;
      return Math.max(0, modOnly);
    }
    const count = Math.min(50, rawCount);
    const sides = Math.max(1, Math.min(1000, parseInt(m[2], 10) || 1));
    const mod = m[3] ? (parseInt(m[3], 10) || 0) : 0;
    let total = 0;
    for (let i = 0; i < count; i++) {
      const val = typeof rollFn === 'function'
        ? rollFn(1, sides)
        : (sides === 1 ? 1 : (Math.floor(Math.random() * sides) + 1));
      total += val;
    }
    return Math.max(0, total + mod);
  }

  /**
   * Saldırı / Hedefleme sırasında tüm Condition kurallarını değerlendirir:
   * - Prone: ≤1 hücre yakın saldırılar Advantage, >1 hücre menzilli saldırılar Disadvantage; kendi saldırıları Disadvantage
   * - Paralyzed: gelen saldırılar Advantage + ≤1 hücre yakın saldırılarda otomatik Kritik İsabet (autoCrit)
   * - Stunned / Restrained / Blinded / Faerie Fire / Invisible / Poisoned / Frightened / Blessed / Bane / Gaping Wounds
   */
  function evaluateAttackConditions({
    attackerEffects = [],
    targetEffects = [],
    distanceCells = 1,
    isWeaponAttack = true,
    isMeleeAttack = null
  } = {}) {
    const attackers = Array.isArray(attackerEffects) ? attackerEffects : [];
    const targets = Array.isArray(targetEffects) ? targetEffects : [];
    const dist = distanceCells == null || !Number.isFinite(Number(distanceCells)) ? 1 : Number(distanceCells);
    const melee = typeof isMeleeAttack === 'boolean' ? isMeleeAttack : dist <= 1.5;
    const strictMeleeForProne = dist <= 1.5; // ≤ 1 hücre (8 yönlü gridde 1.5 diyagonal dahil ~1 hücre)

    const advantageSources = [];
    const disadvantageSources = [];
    let autoCrit = false;
    const autoCritSources = [];
    let extraDamageOnHit = 0;
    const extraDamageParts = [];
    const attackBonusDice = [];
    const attackPenaltyDice = [];
    let attackFlatBonus = 0;
    const attackFlatDetails = [];

    // 1. Saldıran üzerindeki durumlar
    for (let i = 0; i < attackers.length; i++) {
      const cond = attackers[i];
      if (!cond) continue;
      const key = cond.key || resolveConditionKey(cond);
      const def = key ? CONDITIONS_REGISTRY[key] : null;
      const eff = Object.assign({}, def ? def.effects : {}, cond.effects || {});
      const name = cond.label || cond.name || (def ? def.label : key);

      if (eff.disadvantageOnAttacks || ['prone', 'restrained', 'frightened', 'blinded', 'poisoned'].includes(key)) {
        disadvantageSources.push({ side: 'attacker', key, label: name });
      }
      if (eff.advantageOnAttacks || eff.grantsAdvantageOnAttack || ['invisible', 'greater_invisible', 'hidden', 'helped'].includes(key) || cond.id === 'bg3_ca_hidden' || cond.id === 'bg3_ca_helped') {
        advantageSources.push({ side: 'attacker', key, label: name });
      }
      if (eff.attackRollDiceBonus) {
        attackBonusDice.push({ dice: eff.attackRollDiceBonus, key, label: name });
      }
      if (eff.attackRollDicePenalty) {
        attackPenaltyDice.push({ dice: eff.attackRollDicePenalty, key, label: name });
      }
      const rawAtkDelta = eff.attackDelta !== undefined ? eff.attackDelta : eff.attackRollBonus;
      if (rawAtkDelta != null && Number.isFinite(Number(rawAtkDelta)) && Number(rawAtkDelta) !== 0) {
        const val = Math.trunc(Number(rawAtkDelta));
        attackFlatBonus += val;
        attackFlatDetails.push(`${name} (${val > 0 ? '+' : ''}${val})`);
      }
    }

    // 2. Hedef üzerindeki durumlar
    for (let i = 0; i < targets.length; i++) {
      const cond = targets[i];
      if (!cond) continue;
      const key = cond.key || resolveConditionKey(cond);
      const def = key ? CONDITIONS_REGISTRY[key] : null;
      const eff = Object.assign({}, def ? def.effects : {}, cond.effects || {});
      const name = cond.label || cond.name || (def ? def.label : key);

      // Prone (özel mesafe kuralı: ≤1 hücre yakın Advantage, >1 hücre menzilli Disadvantage)
      if (key === 'prone' || eff.prone) {
        if (strictMeleeForProne && melee) {
          advantageSources.push({ side: 'target', key: 'prone', label: `${name} (Melee)` });
        } else {
          disadvantageSources.push({ side: 'target', key: 'prone', label: `${name} (Menzilli)` });
        }
      }

      if (eff.grantAdvantageOnIncomingAttacks || eff.grantsAdvantageAgainst || ['stunned', 'paralyzed', 'restrained', 'blinded', 'faerie_fire'].includes(key)) {
        advantageSources.push({ side: 'target', key, label: name });
      }
      if (eff.grantDisadvantageOnIncomingAttacks || key === 'invisible' || key === 'greater_invisible') {
        disadvantageSources.push({ side: 'target', key, label: name });
      }
      if ((eff.meleeAutoCrit || key === 'paralyzed') && melee) {
        autoCrit = true;
        autoCritSources.push({ key, label: name });
      }
      if (eff.extraDamageTakenOnHit && Number(eff.extraDamageTakenOnHit) > 0) {
        const onlyWeapon = eff.weaponAttacksOnly !== false;
        if (!onlyWeapon || isWeaponAttack) {
          const amt = Number(eff.extraDamageTakenOnHit);
          extraDamageOnHit += amt;
          extraDamageParts.push({
            amount: amt,
            type: eff.extraDamageTakenType || 'piercing',
            key,
            label: name
          });
        }
      }
    }

    const hasAdv = advantageSources.length > 0;
    const hasDisadv = disadvantageSources.length > 0;

    return {
      advantageSources,
      disadvantageSources,
      hasConditionAdvantage: hasAdv,
      hasConditionDisadvantage: hasDisadv,
      netAdvantage: hasAdv && !hasDisadv,
      netDisadvantage: hasDisadv && !hasAdv,
      autoCrit,
      autoCritSources,
      extraDamageOnHit,
      extraDamageParts,
      attackBonusDice,
      attackPenaltyDice,
      attackFlatBonus,
      attackFlatDetails
    };
  }

  /**
   * Saldırı/Büyü sonrası (isabet etse de ıskalasa da) temizlenmesi gereken geçici durumları tespit eder:
   * - Stage 3 bug fix: bg3_ca_hidden, bg3_ca_helped
   * - Stage 4: invisible (greater_invisible ve DM-kilitliler hariç)
   */
  function evaluateOffensiveActionClearances(attackerEffects = [], isOffensiveAction = true) {
    if (!isOffensiveAction) return [];
    const list = Array.isArray(attackerEffects) ? attackerEffects : [];
    const toRemove = [];

    for (let i = 0; i < list.length; i++) {
      const cond = list[i];
      if (!cond) continue;
      if (cond.locked) continue;
      const key = cond.key || resolveConditionKey(cond);
      if (key === 'greater_invisible' || cond.effects?.greaterInvisible) continue;

      const isHidden = cond.id === 'bg3_ca_hidden' || key === 'hidden';
      const isHelped = cond.id === 'bg3_ca_helped' || key === 'helped';
      const isNormalInvisible = (key === 'invisible' || cond.effects?.clearOnOffensiveAction === true);

      if (isHidden || isHelped || isNormalInvisible) {
        toRemove.push({
          id: cond.id,
          key: key || cond.id,
          label: cond.label || cond.name || cond.id
        });
      }
    }
    return toRemove;
  }

  /**
   * Bir kurtarma zarındaki Condition etkilerini (auto-fail, adv, disadv, +1d4 Bless, -1d4 Bane) değerlendirir.
   */
  function evaluateSavingThrow({
    targetEffects = [],
    ability = 'con',
    rollFn = null,
    fixedBlessRoll = null,
    fixedBaneRoll = null
  } = {}) {
    const ab = normalizeAbilityCode(ability);
    const list = Array.isArray(targetEffects) ? targetEffects : [];
    let autoFail = false;
    const autoFailSources = [];
    const advSources = [];
    const disadvSources = [];
    let hasBless = false;
    let hasBane = false;
    let saveFlatBonus = 0;
    const saveFlatDetails = [];

    for (let i = 0; i < list.length; i++) {
      const cond = list[i];
      if (!cond) continue;
      const key = cond.key || resolveConditionKey(cond);
      const def = key ? CONDITIONS_REGISTRY[key] : null;
      const eff = Object.assign({}, def ? def.effects : {}, cond.effects || {});
      const label = cond.label || cond.name || (def ? def.label : key);

      const autoFails = Array.isArray(eff.autoFailSaves) ? eff.autoFailSaves.map(normalizeAbilityCode) : [];
      if (autoFails.includes(ab)) {
        autoFail = true;
        autoFailSources.push({ key, label });
      }

      const saveAdv = Array.isArray(eff.saveAdvantage) ? eff.saveAdvantage.map(normalizeAbilityCode) : [];
      if (saveAdv.includes(ab) || saveAdv.includes('all')) {
        advSources.push({ key, label });
      }

      const saveDisadv = Array.isArray(eff.saveDisadvantage) ? eff.saveDisadvantage.map(normalizeAbilityCode) : [];
      if (saveDisadv.includes(ab) || saveDisadv.includes('all')) {
        disadvSources.push({ key, label });
      }

      if (eff.saveRollDiceBonus || key === 'blessed') hasBless = true;
      if (eff.saveRollDicePenalty || key === 'bane') hasBane = true;
      const rawSaveDelta = eff.saveDelta !== undefined ? eff.saveDelta : eff.saveRollBonus;
      if (rawSaveDelta != null && Number.isFinite(Number(rawSaveDelta)) && Number(rawSaveDelta) !== 0) {
        const val = Math.trunc(Number(rawSaveDelta));
        saveFlatBonus += val;
        saveFlatDetails.push(`${label} (${val > 0 ? '+' : ''}${val})`);
      }
    }

    let blessRoll = 0;
    let baneRoll = 0;
    if (hasBless) {
      blessRoll = fixedBlessRoll != null ? Number(fixedBlessRoll) : rollDiceExpression('1d4', rollFn);
    }
    if (hasBane) {
      baneRoll = fixedBaneRoll != null ? Number(fixedBaneRoll) : rollDiceExpression('1d4', rollFn);
    }

    const bonusTotal = blessRoll - baneRoll + saveFlatBonus;
    const bonusDetails = [];
    if (blessRoll > 0) bonusDetails.push(`Bless +${blessRoll} (1d4)`);
    if (baneRoll > 0) bonusDetails.push(`Lanetli -${baneRoll} (1d4)`);
    for (let i = 0; i < saveFlatDetails.length; i++) bonusDetails.push(saveFlatDetails[i]);

    return {
      ability: ab,
      autoFail,
      autoFailSources,
      hasAdvantage: advSources.length > 0,
      hasDisadvantage: disadvSources.length > 0,
      netAdvantage: advSources.length > 0 && disadvSources.length === 0,
      netDisadvantage: disadvSources.length > 0 && advSources.length === 0,
      advSources,
      disadvSources,
      blessRoll,
      baneRoll,
      saveFlatBonus,
      saveFlatDetails,
      bonusTotal,
      bonusDetails
    };
  }

  /**
   * D&D 5e / BG3 Odaklanma DC Formülü: Math.max(10, Math.floor(damageTaken / 2))
   */
  function computeConcentrationDC(damageTaken) {
    const dmg = Math.max(0, Number(damageTaken) || 0);
    return Math.max(10, Math.floor(dmg / 2));
  }

  /**
   * Hasar sonrası otomatik CON Concentration Save zarını atar.
   */
  function rollConcentrationSave({
    damageTaken = 0,
    conMod = 0,
    conSaveProficient = false,
    proficiencyBonus = 2,
    activeConditions = [],
    rollFn = null,
    d20Rolls = null,
    fixedBlessRoll = null,
    fixedBaneRoll = null
  } = {}) {
    const dc = computeConcentrationDC(damageTaken);
    const saveEval = evaluateSavingThrow({
      targetEffects: activeConditions,
      ability: 'con',
      rollFn,
      fixedBlessRoll,
      fixedBaneRoll
    });

    const rollOne = () => (typeof rollFn === 'function' ? rollFn(1, 20) : (Math.floor(Math.random() * 20) + 1));
    let rawRolls = Array.isArray(d20Rolls) && d20Rolls.length > 0 ? d20Rolls.map(n => Number(n)) : [];

    if (saveEval.netAdvantage) {
      if (rawRolls.length < 2) rawRolls = [rawRolls[0] || rollOne(), rollOne()];
    } else if (saveEval.netDisadvantage) {
      if (rawRolls.length < 2) rawRolls = [rawRolls[0] || rollOne(), rollOne()];
    } else if (rawRolls.length === 0) {
      rawRolls = [rollOne()];
    }

    const chosenRoll = saveEval.netAdvantage
      ? Math.max(rawRolls[0], rawRolls[1])
      : (saveEval.netDisadvantage ? Math.min(rawRolls[0], rawRolls[1]) : rawRolls[0]);

    const cMod = Number(conMod) || 0;
    const profApplied = conSaveProficient ? (Number(proficiencyBonus) || 0) : 0;
    const modifierTotal = cMod + profApplied + saveEval.bonusTotal;
    const total = chosenRoll + modifierTotal;
    const success = !saveEval.autoFail && total >= dc;

    return {
      dc,
      damageTaken: Number(damageTaken) || 0,
      d20Rolls: rawRolls,
      chosenRoll,
      conMod: cMod,
      profApplied,
      blessRoll: saveEval.blessRoll,
      baneRoll: saveEval.baneRoll,
      bonusDetails: saveEval.bonusDetails,
      hasAdvantage: saveEval.netAdvantage,
      hasDisadvantage: saveEval.netDisadvantage,
      advSources: saveEval.advSources,
      disadvSources: saveEval.disadvSources,
      autoFail: saveEval.autoFail,
      modifierTotal,
      total,
      success
    };
  }

  /**
   * Prone (Yere Düşmüş) durumundan kalkmak için gereken yarı hareket maliyetini hesaplar.
   */
  function getStandUpCost(turnResources = {}, activeConditions = []) {
    const maxMove = Math.max(0, Number(turnResources?.movement?.max) || 30);
    const currentMove = Math.max(0, Number(turnResources?.movement?.current) || 0);
    const mods = computeTurnActionModifiers(activeConditions);
    const cost = Math.floor(maxMove / 2);
    const hasProne = mods.isProne;
    const canStandUp = hasProne && !mods.immobilized && currentMove >= cost;

    return {
      hasProne,
      immobilized: mods.immobilized,
      maxMove,
      currentMove,
      cost,
      canStandUp,
      remainingAfter: Math.max(0, currentMove - cost)
    };
  }

  /**
   * Hover tooltip için okunabilir zengin Türkçe metin üretir.
   */
  function formatConditionRichTooltip(cond = {}) {
    if (!cond) return '';
    const key = cond.key || resolveConditionKey(cond);
    const def = key ? CONDITIONS_REGISTRY[key] : null;
    const label = cond.label || cond.name || (def ? def.label : 'Condition');
    const durText = (cond.duration != null && cond.duration > 0) ? `${cond.duration} Rounds` : 'Permanent (∞)';
    const parts = [`${label} (${durText})`];

    const summary = cond.customRuleText || (def ? def.summaryTr : '');
    if (summary) parts.push(summary);

    if (cond.repeatSaveTiming === 'turn_end' && cond.saveAbility && cond.saveDc) {
      const abLabel = ABILITY_LABELS_TR[normalizeAbilityCode(cond.saveAbility)] || String(cond.saveAbility).toUpperCase();
      parts.push(`Turn-End Repeat Save: ${abLabel} DC ${cond.saveDc}`);
    }
    if (cond.sourceName || cond.spellName || cond.linkedConcentrationId) {
      const srcLabel = cond.spellName || cond.sourceName || 'Spell';
      parts.push(`Source: ${srcLabel}${cond.linkedConcentrationId ? ' (Conc)' : ''}`);
    }
    if (cond.locked) {
      parts.push('DM Lock Active');
    }
    return parts.join(' — ');
  }

  /**
   * Wiki büyüleri için kanonik Concentration & Condition eşleme sözlüğü.
   * Hem runtime hem de scripts/migrate_wiki_spells_conditions.js tarafından kullanılır.
   */
  const WIKI_SPELL_CONDITION_MAP = Object.freeze({
    bless: { requiresConcentration: true, targetAllyCount: 3, appliedConditions: [{ key: 'blessed', duration: 10 }] },
    bane: { requiresConcentration: true, saveAbility: 'cha', targetCount: 3, appliedConditions: [{ key: 'bane', duration: 10 }] },
    hold_person: {
      requiresConcentration: true,
      saveAbility: 'wis',
      appliedConditions: [{ key: 'paralyzed', duration: 10, saveAbility: 'wis', repeatSaveTiming: 'turn_end' }]
    },
    hold_monster: {
      requiresConcentration: true,
      saveAbility: 'wis',
      appliedConditions: [{ key: 'paralyzed', duration: 10, saveAbility: 'wis', repeatSaveTiming: 'turn_end' }]
    },
    haste: { requiresConcentration: true, appliedConditions: [{ key: 'hasted', duration: 10 }] },
    faerie_fire: { requiresConcentration: true, saveAbility: 'dex', appliedConditions: [{ key: 'faerie_fire', duration: 10 }] },
    blindness_deafness: {
      requiresConcentration: false,
      saveAbility: 'con',
      appliedConditions: [{ key: 'blinded', duration: 10, saveAbility: 'con', repeatSaveTiming: 'turn_end' }]
    },
    blindness: {
      requiresConcentration: false,
      saveAbility: 'con',
      appliedConditions: [{ key: 'blinded', duration: 10, saveAbility: 'con', repeatSaveTiming: 'turn_end' }]
    },
    web: { requiresConcentration: true, saveAbility: 'dex', appliedConditions: [{ key: 'restrained', duration: 10 }] },
    entangle: { requiresConcentration: true, saveAbility: 'str', appliedConditions: [{ key: 'restrained', duration: 10 }] },
    ensnaring_strike: {
      requiresConcentration: true,
      saveAbility: 'str',
      appliedConditions: [{ key: 'restrained', duration: 10, saveAbility: 'str', repeatSaveTiming: 'turn_end' }]
    },
    hex: { requiresConcentration: true, appliedConditions: [] },
    hunters_mark: { requiresConcentration: true, appliedConditions: [] },
    invisibility: { requiresConcentration: true, appliedConditions: [{ key: 'invisible', duration: 10 }] },
    greater_invisibility: { requiresConcentration: true, appliedConditions: [{ key: 'greater_invisible', duration: 10 }] },
    fear: {
      requiresConcentration: true,
      saveAbility: 'wis',
      appliedConditions: [{ key: 'frightened', duration: 10, saveAbility: 'wis', repeatSaveTiming: 'turn_end' }]
    },
    cause_fear: {
      requiresConcentration: true,
      saveAbility: 'wis',
      appliedConditions: [{ key: 'frightened', duration: 10, saveAbility: 'wis', repeatSaveTiming: 'turn_end' }]
    },
    slow: {
      requiresConcentration: true,
      saveAbility: 'wis',
      appliedConditions: [{ key: 'slowed', duration: 10, saveAbility: 'wis', repeatSaveTiming: 'turn_end' }]
    },
    hypnotic_pattern: { requiresConcentration: true, saveAbility: 'wis', appliedConditions: [{ key: 'incapacitated', duration: 10 }] },
    tashas_hideous_laughter: {
      requiresConcentration: true,
      saveAbility: 'wis',
      appliedConditions: [
        { key: 'prone', duration: 10, saveAbility: 'wis', repeatSaveTiming: 'turn_end' },
        { key: 'incapacitated', duration: 10, saveAbility: 'wis', repeatSaveTiming: 'turn_end' }
      ]
    },
    hideous_laughter: {
      requiresConcentration: true,
      saveAbility: 'wis',
      appliedConditions: [
        { key: 'prone', duration: 10, saveAbility: 'wis', repeatSaveTiming: 'turn_end' },
        { key: 'incapacitated', duration: 10, saveAbility: 'wis', repeatSaveTiming: 'turn_end' }
      ]
    },
    ray_of_sickness: { requiresConcentration: false, saveAbility: 'con', appliedConditions: [{ key: 'poisoned', duration: 1 }] },
    searing_smite: {
      requiresConcentration: true,
      saveAbility: 'con',
      appliedConditions: [{ key: 'burning', duration: 10, saveAbility: 'con', repeatSaveTiming: 'turn_end' }]
    },
    grease: { requiresConcentration: false, saveAbility: 'dex', appliedConditions: [{ key: 'prone', duration: 1 }] },
    command: { requiresConcentration: false, saveAbility: 'wis', appliedConditions: [{ key: 'prone', duration: 1 }] },
    melfs_acid_arrow: { requiresConcentration: false, appliedConditions: [{ key: 'acid', duration: 2 }] },
    acid_splash: { requiresConcentration: false, saveAbility: 'dex', appliedConditions: [{ key: 'acid', duration: 2 }] },
    vampiric_touch: { requiresConcentration: true, appliedConditions: [] },
    spirit_guardians: { requiresConcentration: true, saveAbility: 'wis', appliedConditions: [{ key: 'slowed', duration: 10 }] },
    call_lightning: { requiresConcentration: true, saveAbility: 'dex', appliedConditions: [] },
    moonbeam: { requiresConcentration: true, saveAbility: 'con', appliedConditions: [] },
    wall_of_fire: { requiresConcentration: true, saveAbility: 'dex', appliedConditions: [] },
    cloudkill: { requiresConcentration: true, saveAbility: 'con', appliedConditions: [] },
    darkness: { requiresConcentration: true, appliedConditions: [{ key: 'blinded', duration: 10 }] },
    fog_cloud: { requiresConcentration: true, appliedConditions: [{ key: 'blinded', duration: 10 }] },
    fly: { requiresConcentration: true, appliedConditions: [{ key: 'flying', duration: 10 }] },
    jump: { requiresConcentration: false, appliedConditions: [{ key: 'enhanced_leap', duration: 10 }] },
    shield_of_faith: { requiresConcentration: true, appliedConditions: [] },
    barkskin: { requiresConcentration: true, appliedConditions: [] },
    enlarge_reduce: { requiresConcentration: true, appliedConditions: [] },
    polymorph: { requiresConcentration: true, saveAbility: 'wis', appliedConditions: [{ key: 'incapacitated', duration: 10 }] },
    dominate_person: { requiresConcentration: true, saveAbility: 'wis', appliedConditions: [] },
    dominate_beast: { requiresConcentration: true, saveAbility: 'wis', appliedConditions: [] },
    dominate_monster: { requiresConcentration: true, saveAbility: 'wis', appliedConditions: [] },
    confusion: { requiresConcentration: true, saveAbility: 'wis', appliedConditions: [] },
    banishment: { requiresConcentration: true, saveAbility: 'cha', appliedConditions: [{ key: 'incapacitated', duration: 10 }] },
    flame_blade: { requiresConcentration: true, appliedConditions: [] },
    heat_metal: { requiresConcentration: true, saveAbility: 'con', appliedConditions: [] },
    flaming_sphere: { requiresConcentration: true, saveAbility: 'dex', appliedConditions: [{ key: 'burning', duration: 2 }] },
    spike_growth: { requiresConcentration: true, appliedConditions: [] },
    stinking_cloud: { requiresConcentration: true, saveAbility: 'con', appliedConditions: [{ key: 'incapacitated', duration: 1 }] },
    conjure_animals: { requiresConcentration: true, appliedConditions: [] },
    conjure_woodland_beings: { requiresConcentration: true, appliedConditions: [] },
    evards_black_tentacles: {
      requiresConcentration: true,
      saveAbility: 'dex',
      appliedConditions: [{ key: 'restrained', duration: 10 }]
    },
    otilukes_resilient_sphere: { requiresConcentration: true, saveAbility: 'dex', appliedConditions: [{ key: 'incapacitated', duration: 10 }] },
    otto_irresistible_dance: { requiresConcentration: true, appliedConditions: [{ key: 'dazed', duration: 10 }] },
    ottos_irresistible_dance: { requiresConcentration: true, appliedConditions: [{ key: 'dazed', duration: 10 }] },
    bestow_curse: { requiresConcentration: true, saveAbility: 'wis', appliedConditions: [{ key: 'bane', duration: 10 }] },
    compulsion: { requiresConcentration: true, saveAbility: 'wis', appliedConditions: [] },
    stoneskin: { requiresConcentration: true, appliedConditions: [] },
    greater_restoration: { requiresConcentration: false, appliedConditions: [] },
    guidance: { requiresConcentration: true, appliedConditions: [] },
    resistance: { requiresConcentration: true, appliedConditions: [] },
    true_strike: { requiresConcentration: true, appliedConditions: [] },
    protection_from_evil_and_good: { requiresConcentration: true, appliedConditions: [] },
    blur: { requiresConcentration: true, appliedConditions: [] },
    shadow_blade: { requiresConcentration: true, appliedConditions: [] },
    telekinesis: { requiresConcentration: true, saveAbility: 'str', appliedConditions: [{ key: 'restrained', duration: 10 }] },
    insect_plague: { requiresConcentration: true, saveAbility: 'con', appliedConditions: [] },
    sunbeam: { requiresConcentration: true, saveAbility: 'con', appliedConditions: [{ key: 'blinded', duration: 1 }] },
    eyebite: { requiresConcentration: true, saveAbility: 'wis', appliedConditions: [{ key: 'frightened', duration: 10 }] },
    sunburst: { requiresConcentration: false, saveAbility: 'con', appliedConditions: [{ key: 'blinded', duration: 10 }] },
    color_spray: { requiresConcentration: false, appliedConditions: [{ key: 'blinded', duration: 1 }] },
    crown_of_madness: { requiresConcentration: true, saveAbility: 'wis', appliedConditions: [] },
    phatasmal_killer: { requiresConcentration: true, saveAbility: 'wis', appliedConditions: [{ key: 'frightened', duration: 10 }] },
    phantasmal_killer: { requiresConcentration: true, saveAbility: 'wis', appliedConditions: [{ key: 'frightened', duration: 10 }] },
    phantasmal_force: { requiresConcentration: true, saveAbility: 'int', appliedConditions: [] },
    mind_spike: { requiresConcentration: true, saveAbility: 'wis', appliedConditions: [] },
    witch_bolt: { requiresConcentration: true, appliedConditions: [] },
    gust_of_wind: { requiresConcentration: true, saveAbility: 'str', appliedConditions: [{ key: 'prone', duration: 1 }] },
    sleet_storm: { requiresConcentration: true, saveAbility: 'dex', appliedConditions: [{ key: 'prone', duration: 1 }] },
    arcane_gate: { requiresConcentration: true, appliedConditions: [] },
    animate_objects: { requiresConcentration: true, appliedConditions: [] },
    bigbys_hand: { requiresConcentration: true, appliedConditions: [{ key: 'restrained', duration: 10 }] },
    hold_person_mass: {
      requiresConcentration: true,
      saveAbility: 'wis',
      appliedConditions: [{ key: 'paralyzed', duration: 10, saveAbility: 'wis', repeatSaveTiming: 'turn_end' }]
    },
    power_word_stun: {
      requiresConcentration: false,
      appliedConditions: [{ key: 'stunned', duration: 10, saveAbility: 'con', repeatSaveTiming: 'turn_end' }]
    },
    dissonant_whispers: {
      requiresConcentration: false,
      saveAbility: 'wis',
      appliedConditions: [{ key: 'frightened', duration: 1 }]
    },
    heroism: { requiresConcentration: true, appliedConditions: [] },
    thunderous_smite: {
      requiresConcentration: true,
      saveAbility: 'str',
      appliedConditions: [{ key: 'prone', duration: 1 }]
    },
    wrathful_smite: {
      requiresConcentration: true,
      saveAbility: 'wis',
      appliedConditions: [{ key: 'frightened', duration: 10, saveAbility: 'wis', repeatSaveTiming: 'turn_end' }]
    },
    calm_emotions: { requiresConcentration: true, appliedConditions: [] },
    contagion_blinding_sickness: {
      requiresConcentration: false,
      saveAbility: 'con',
      appliedConditions: [{ key: 'blinded', duration: 10 }]
    },
    contagion_slimy_doom: {
      requiresConcentration: false,
      saveAbility: 'con',
      appliedConditions: [{ key: 'stunned', duration: 10 }]
    },
    eyebite_panicked: {
      requiresConcentration: true,
      saveAbility: 'wis',
      appliedConditions: [{ key: 'frightened', duration: 10 }]
    },
    compelled_duel: { requiresConcentration: true, saveAbility: 'wis', appliedConditions: [] },
    expeditious_retreat: { requiresConcentration: true, appliedConditions: [] }
  });

  function slugifySpellKey(str) {
    return String(str || '')
      .trim()
      .toLowerCase()
      .replace(/^bg3_/, '')
      .replace(/['’]/g, '')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
  }

  function getWikiSpellConditionSpec(spellOrPreset) {
    if (!spellOrPreset) return null;
    if (typeof spellOrPreset === 'string') {
      const slug = slugifySpellKey(spellOrPreset);
      return WIKI_SPELL_CONDITION_MAP[slug] || null;
    }
    const candidates = [
      spellOrPreset.id,
      spellOrPreset.englishName,
      spellOrPreset.name,
      spellOrPreset.turkishName
    ].filter(Boolean);

    for (let i = 0; i < candidates.length; i++) {
      const slug = slugifySpellKey(candidates[i]);
      if (WIKI_SPELL_CONDITION_MAP[slug]) {
        return WIKI_SPELL_CONDITION_MAP[slug];
      }
      // Bazı isimlerde parantez içinde İngilizce ad yer alır: "Kişiyi Tut (Hold Person)"
      const parenMatch = String(candidates[i]).match(/\(([^)]+)\)/);
      if (parenMatch) {
        const innerSlug = slugifySpellKey(parenMatch[1]);
        if (WIKI_SPELL_CONDITION_MAP[innerSlug]) {
          return WIKI_SPELL_CONDITION_MAP[innerSlug];
        }
      }
    }
    return null;
  }

  return {
    ABILITY_LABELS_TR,
    CONDITIONS_REGISTRY,
    CONDITION_ALIASES,
    CONCENTRATION_BREAKING_KEYS,
    WIKI_SPELL_CONDITION_MAP,
    listCanonicalConditions,
    resolveConditionKey,
    getConditionDefinition,
    createConditionInstance,
    normalizeCustomConditionSpec,
    createCustomConditionInstance,
    mergeConditionDuration,
    upsertConditionInList,
    deduplicateConditionInputs,
    normalizeActiveConditions,
    doesConditionBreakConcentration,
    computeTurnActionModifiers,
    computeConditionACModifier,
    evaluateAttackConditions,
    evaluateOffensiveActionClearances,
    evaluateSavingThrow,
    computeConcentrationDC,
    rollConcentrationSave,
    getStandUpCost,
    formatConditionRichTooltip,
    getWikiSpellConditionSpec,
    rollDiceExpression
  };
}));
