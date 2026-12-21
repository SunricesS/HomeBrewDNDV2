// Auto-generated & Enriched BG3 Presets

const COMPREHENSIVE_STATUS_PRESETS = [
  {
    "id": "preset_burn",
    "name": "Yanma",
    "icon": "🔥",
    "color": "#ef4444",
    "category": "damage_dot",
    "duration": 3,
    "description": "Her tur sonunda 1d6 Ateş hasarı verir.",
    "tags": [
      "fire",
      "dot"
    ],
    "effects": {
      "dotDamage": {
        "min": 1,
        "max": 6,
        "type": "fire"
      }
    }
  },
  {
    "id": "preset_bleed",
    "name": "Kanama",
    "icon": "🩸",
    "color": "#dc2626",
    "category": "damage_dot",
    "duration": 3,
    "description": "Her tur sonunda 1d4 Fiziksel kanama hasarı verir.",
    "tags": [
      "bleed",
      "dot"
    ],
    "effects": {
      "dotDamage": {
        "min": 1,
        "max": 4,
        "type": "piercing"
      }
    }
  },
  {
    "id": "preset_blind",
    "name": "Körlük",
    "icon": "👁️",
    "color": "#64748b",
    "category": "crowd_control",
    "duration": 2,
    "description": "Saldırılarda Dezavantaj alır, kendisine yapılan saldırılar Avantajlıdır.",
    "tags": [
      "blindness"
    ],
    "effects": {
      "blind": true,
      "disadvantageOnAttacks": true,
      "grantAdvantageToAttackers": true
    }
  },
  {
    "id": "preset_paralyzed",
    "name": "Felç",
    "icon": "⚡",
    "color": "#f59e0b",
    "category": "crowd_control",
    "duration": 1,
    "description": "Aksiyon ve hareket yapamaz; alınan darbeler Otomatik Kritik vurur!",
    "tags": [
      "paralysis",
      "stun"
    ],
    "effects": {
      "paralyzed": true,
      "noActions": true,
      "noReactions": true,
      "immobilized": true,
      "movementMultiplier": 0,
      "grantAdvantageToAttackers": true,
      "autoCritWhenHit": true
    }
  },
  {
    "id": "preset_regen",
    "name": "Yenilenme (Rejenerasyon)",
    "icon": "💚",
    "color": "#10b981",
    "category": "buff",
    "duration": 3,
    "description": "Her tur sonunda 2d4 (2-8) Can Puanı yeniler.",
    "tags": [
      "heal",
      "buff"
    ],
    "effects": {
      "hotHealing": {
        "min": 2,
        "max": 8
      }
    }
  },
  {
    "id": "preset_blessed",
    "name": "Kutsanmış",
    "icon": "✨",
    "color": "#fde047",
    "category": "buff",
    "duration": 3,
    "description": "Zırh Sınıfına (AC) +2 ve saldırı zarlarına +1d4 bonus verir.",
    "tags": [
      "buff",
      "holy"
    ],
    "effects": {
      "acBonus": 2,
      "attackRollBonus": {
        "min": 1,
        "max": 4,
        "flat": 0
      }
    }
  },
  {
    "id": "preset_lifesteal",
    "name": "Yaşam Çalma",
    "icon": "🩸",
    "color": "#a855f7",
    "category": "buff",
    "duration": 2,
    "description": "Saldırılarda verilen hasarın bir kısmını can olarak çalar.",
    "tags": [
      "buff"
    ],
    "effects": {
      "lifesteal": true
    }
  },
  {
    "id": "status_burning",
    "name": "Yanma (Burning)",
    "icon": "🔥",
    "color": "#ef4444",
    "category": "damage_dot",
    "duration": 3,
    "description": "Tur sonunda 1d4 Ateş (Fire) hasarı alır. Su veya Buz etkileriyle söndürülebilir.",
    "tags": [
      "fire",
      "dot"
    ],
    "effects": {
      "dotDamage": {
        "min": 1,
        "max": 4,
        "type": "fire"
      }
    }
  },
  {
    "id": "status_searing_smite",
    "name": "Yakıcı Darbe (Searing Smite)",
    "icon": "🔥",
    "color": "#f97316",
    "category": "damage_dot",
    "duration": 3,
    "description": "Kutsal alevlerle sarılıdır; her tur sonunda 1d6 Ateş hasarı alır.",
    "tags": [
      "fire",
      "dot",
      "spell"
    ],
    "effects": {
      "dotDamage": {
        "min": 1,
        "max": 6,
        "type": "fire"
      }
    }
  },
  {
    "id": "status_acid_arrow",
    "name": "Asit Oku (Acidic)",
    "icon": "🧪",
    "color": "#84cc16",
    "category": "damage_dot",
    "duration": 2,
    "description": "Üzerine yapışan asit nedeniyle tur sonunda 2d4 Asit (Acid) hasarı alır ve AC değeri 2 düşer.",
    "tags": [
      "acid",
      "dot"
    ],
    "effects": {
      "dotDamage": {
        "min": 2,
        "max": 8,
        "type": "acid"
      },
      "acBonus": -2
    }
  },
  {
    "id": "status_acid_surface",
    "name": "Asit İncinmesi (Acid)",
    "icon": "🧪",
    "color": "#a3e635",
    "category": "debuff",
    "duration": 2,
    "description": "Zırhı asitle aşınmıştır; Zırh Sınıfı (AC) 2 azalır.",
    "tags": [
      "acid"
    ],
    "effects": {
      "acBonus": -2
    }
  },
  {
    "id": "status_bleeding",
    "name": "Kanama (Bleeding)",
    "icon": "🩸",
    "color": "#dc2626",
    "category": "damage_dot",
    "duration": 3,
    "description": "Tur sonunda 2 Delme/Kanama hasarı alır ve CON kurtarma zarlarında dezavantaj yaşar.",
    "tags": [
      "bleed",
      "dot"
    ],
    "effects": {
      "dotDamage": {
        "min": 2,
        "max": 2,
        "type": "piercing"
      }
    }
  },
  {
    "id": "status_poisoned",
    "name": "Zehirlenme (Poisoned)",
    "icon": "☠️",
    "color": "#22c55e",
    "category": "debuff",
    "duration": 3,
    "description": "Tur sonunda 1d4 Zehir hasarı alır; tüm saldırı zarlarında dezavantajlıdır.",
    "tags": [
      "poison",
      "dot"
    ],
    "effects": {
      "dotDamage": {
        "min": 1,
        "max": 4,
        "type": "poison"
      },
      "disadvantageOnAttacks": true
    }
  },
  {
    "id": "status_ray_of_sickness",
    "name": "Hastalık Işını (Ray of Sickness)",
    "icon": "🤢",
    "color": "#16a34a",
    "category": "debuff",
    "duration": 2,
    "description": "Zehirlenmiştir; tüm saldırı zarlarında ve yetenek kontrollerinde dezavantaj alır.",
    "tags": [
      "poison",
      "disease"
    ],
    "effects": {
      "disadvantageOnAttacks": true
    }
  },
  {
    "id": "status_heat_metal",
    "name": "Korlaşmış Metal (Heat Metal)",
    "icon": "♨️",
    "color": "#ea580c",
    "category": "damage_dot",
    "duration": 3,
    "description": "Üzerindeki metal korlaşmıştır! Tur sonunda 2d8 Ateş hasarı alır ve saldırılarda dezavantaj yaşar.",
    "tags": [
      "fire",
      "dot"
    ],
    "effects": {
      "dotDamage": {
        "min": 2,
        "max": 16,
        "type": "fire"
      },
      "disadvantageOnAttacks": true
    }
  },
  {
    "id": "status_phantasmal_force",
    "name": "Hayali İşkence (Phantasmal Force)",
    "icon": "👁️‍🗨️",
    "color": "#c084fc",
    "category": "damage_dot",
    "duration": 4,
    "description": "Zihnindeki yanılsama nedeniyle her tur sonunda 1d6 Psişik (Psychic) hasar alır.",
    "tags": [
      "psychic",
      "illusion",
      "dot"
    ],
    "effects": {
      "dotDamage": {
        "min": 1,
        "max": 6,
        "type": "psychic"
      }
    }
  },
  {
    "id": "status_phantasmal_killer",
    "name": "Hayali Katil (Phantasmal Killer)",
    "icon": "💀",
    "color": "#9333ea",
    "category": "damage_dot",
    "duration": 4,
    "description": "Kabuslarıyla yüzleşir; her tur 4d10 Psişik hasar alır, hareketi yarıya düşer ve saldırılarda dezavantajlıdır.",
    "tags": [
      "psychic",
      "fear",
      "dot"
    ],
    "effects": {
      "dotDamage": {
        "min": 4,
        "max": 40,
        "type": "psychic"
      },
      "disadvantageOnAttacks": true,
      "movementMultiplier": 0.5
    }
  },
  {
    "id": "status_wet",
    "name": "Islak (Wet)",
    "icon": "💧",
    "color": "#38bdf8",
    "category": "debuff",
    "duration": 3,
    "description": "Ateş hasarına karşı Dirençli (0.5x), Yıldırım ve Buz hasarına karşı Zafiyetli (2x) olur. Yanmayı söndürür.",
    "tags": [
      "water",
      "elemental"
    ],
    "effects": {
      "res_fire": true,
      "vuln_lightning": true,
      "vuln_cold": true
    }
  },
  {
    "id": "status_chilled",
    "name": "Üşümüş / Buz Tutmuş (Chilled)",
    "icon": "🥶",
    "color": "#60a5fa",
    "category": "debuff",
    "duration": 2,
    "description": "Buz hasarına karşı Zafiyetli (2x), Ateş hasarına karşı Dirençli olur ve hızı yavaşlar.",
    "tags": [
      "cold",
      "movement"
    ],
    "effects": {
      "vuln_cold": true,
      "res_fire": true,
      "movementMultiplier": 0.5
    }
  },
  {
    "id": "status_frostbite",
    "name": "Ayaz Yavaşlatması (Ray of Frost)",
    "icon": "❄️",
    "color": "#93c5fd",
    "category": "debuff",
    "duration": 1,
    "description": "Hareket hızı bu tur boyunca yarıya düşer (-3m).",
    "tags": [
      "cold",
      "movement"
    ],
    "effects": {
      "movementMultiplier": 0.5
    }
  },
  {
    "id": "status_shocked",
    "name": "Elektrik Şoku (Shocked)",
    "icon": "⚡",
    "color": "#facc15",
    "category": "debuff",
    "duration": 1,
    "description": "Reaksiyon (Tepki) kullanamaz ve Çeviklik (DEX) zarlarında dezavantajlıdır.",
    "tags": [
      "lightning"
    ],
    "effects": {
      "noReactions": true
    }
  },
  {
    "id": "status_bone_chilled",
    "name": "Mezar Soğuğu (Bone Chilled)",
    "icon": "🦴",
    "color": "#4ade80",
    "category": "debuff",
    "duration": 1,
    "description": "Can puanı (HP) yenileyemez (İyileşme engellenir) ve saldırı zarlarında dezavantaj alır.",
    "tags": [
      "necrotic",
      "curse"
    ],
    "effects": {
      "preventHealing": true,
      "disadvantageOnAttacks": true
    }
  },
  {
    "id": "status_prone",
    "name": "Yere Devrilmiş (Prone)",
    "icon": "🧎",
    "color": "#fb923c",
    "category": "crowd_control",
    "duration": 1,
    "description": "Yere yıkılmıştır; kalkmak hareket hızının yarısını harcar. Kendisine yapılan saldırılar Avantajlıdır, kendi saldırıları Dezavantajlıdır.",
    "tags": [
      "prone",
      "movement"
    ],
    "effects": {
      "grantAdvantageToAttackers": true,
      "disadvantageOnAttacks": true,
      "movementMultiplier": 0.5
    }
  },
  {
    "id": "status_entangled",
    "name": "Dolaşmış / Sarmaşık (Entangled)",
    "icon": "🌿",
    "color": "#15803d",
    "category": "crowd_control",
    "duration": 3,
    "description": "Sarmaşıklarla yere sabitlenmiştir! Hareket edemez (0x), saldırıları Dezavantajlıdır ve kendisine yapılan saldırılar Avantajlıdır.",
    "tags": [
      "restrained",
      "movement"
    ],
    "effects": {
      "immobilized": true,
      "movementMultiplier": 0,
      "disadvantageOnAttacks": true,
      "grantAdvantageToAttackers": true
    }
  },
  {
    "id": "status_ensnared",
    "name": "Kapan / Dikenli Sarmaşık (Ensnaring Strike)",
    "icon": "🥀",
    "color": "#166534",
    "category": "crowd_control",
    "duration": 3,
    "description": "Dikenli sarmaşıklarla kısıtlanmıştır; hareket edemez, her tur 1d6 Delme hasarı alır ve kendisine saldırılar Avantajlıdır.",
    "tags": [
      "restrained",
      "movement",
      "dot"
    ],
    "effects": {
      "immobilized": true,
      "movementMultiplier": 0,
      "dotDamage": {
        "min": 1,
        "max": 6,
        "type": "piercing"
      },
      "disadvantageOnAttacks": true,
      "grantAdvantageToAttackers": true
    }
  },
  {
    "id": "status_webbed",
    "name": "Ağa Takılmış (Webbed / Enwebbed)",
    "icon": "🕸️",
    "color": "#d1d5db",
    "category": "crowd_control",
    "duration": 2,
    "description": "Kalın örümcek ağlarına dolanmıştır; hareket edemez, saldırıları Dezavantajlı, kendisine saldırılar Avantajlıdır.",
    "tags": [
      "restrained",
      "movement"
    ],
    "effects": {
      "immobilized": true,
      "movementMultiplier": 0,
      "disadvantageOnAttacks": true,
      "grantAdvantageToAttackers": true
    }
  },
  {
    "id": "status_evards_tentacles",
    "name": "Kara Dokunaçlar (Evard's Black Tentacles)",
    "icon": "🦑",
    "color": "#4c1d95",
    "category": "crowd_control",
    "duration": 2,
    "description": "Karanlık dokunaçlar tarafından sıkıştırılmıştır; hareket edemez ve tur sonunda 3d6 Ezme hasarı alır.",
    "tags": [
      "restrained",
      "movement",
      "dot"
    ],
    "effects": {
      "immobilized": true,
      "movementMultiplier": 0,
      "dotDamage": {
        "min": 3,
        "max": 18,
        "type": "bludgeoning"
      },
      "disadvantageOnAttacks": true,
      "grantAdvantageToAttackers": true
    }
  },
  {
    "id": "status_paralyzed",
    "name": "Felçli (Paralyzed / Hold Person)",
    "icon": "⛓️",
    "color": "#f59e0b",
    "category": "crowd_control",
    "duration": 2,
    "description": "Tamamen felç olmuştur! Aksiyon ve hareket yapamaz. Kendisine yapılan saldırılar Avantajlıdır ve isabet ederse Otomatik Kritik (2x) vurur!",
    "tags": [
      "paralysis",
      "stun",
      "movement"
    ],
    "effects": {
      "noActions": true,
      "noReactions": true,
      "immobilized": true,
      "movementMultiplier": 0,
      "grantAdvantageToAttackers": true,
      "autoCritWhenHit": true,
      "paralyzed": true
    }
  },
  {
    "id": "status_stunned",
    "name": "Sersemlemiş (Stunned)",
    "icon": "💫",
    "color": "#eab308",
    "category": "crowd_control",
    "duration": 1,
    "description": "Sersemlemiştir; aksiyon, reaksiyon veya hareket kullanamaz. Kendisine yapılan saldırılar Avantajlıdır.",
    "tags": [
      "stun",
      "movement"
    ],
    "effects": {
      "noActions": true,
      "noReactions": true,
      "immobilized": true,
      "movementMultiplier": 0,
      "grantAdvantageToAttackers": true
    }
  },
  {
    "id": "status_asleep",
    "name": "Uykuda (Sleeping / Eyebite Asleep)",
    "icon": "💤",
    "color": "#818cf8",
    "category": "crowd_control",
    "duration": 2,
    "description": "Derin uykudadır; aksiyon ve hareket yapamaz. Kendisine yapılan ilk saldırı Otomatik Kritik vurur ve hedefi uyandırır!",
    "tags": [
      "sleep",
      "charm"
    ],
    "effects": {
      "noActions": true,
      "noReactions": true,
      "immobilized": true,
      "movementMultiplier": 0,
      "grantAdvantageToAttackers": true,
      "autoCritWhenHit": true,
      "breakOnDamage": true
    }
  },
  {
    "id": "status_hideous_laughter",
    "name": "Korkunç Kahkaha (Hideous Laughter)",
    "icon": "🤣",
    "color": "#f472b6",
    "category": "crowd_control",
    "duration": 3,
    "description": "Kontrolsüzce gülerek yere yıkılır; aksiyon yapamaz, kendisine saldırılar Avantajlıdır. Hasar alırsa büyü bozulabilir.",
    "tags": [
      "charm",
      "prone"
    ],
    "effects": {
      "noActions": true,
      "immobilized": true,
      "movementMultiplier": 0,
      "grantAdvantageToAttackers": true,
      "breakOnDamage": true
    }
  },
  {
    "id": "status_hypnotised",
    "name": "Hipnotize Olmuş (Hypnotic Pattern)",
    "icon": "🌀",
    "color": "#c084fc",
    "category": "crowd_control",
    "duration": 2,
    "description": "Büyülü desenlere kapılmıştır; hareket ve aksiyon yapamaz. Hasar aldığında hipnoz anında bozulur.",
    "tags": [
      "charm",
      "illusion"
    ],
    "effects": {
      "noActions": true,
      "noReactions": true,
      "immobilized": true,
      "movementMultiplier": 0,
      "breakOnDamage": true
    }
  },
  {
    "id": "status_ottos_dance",
    "name": "Durdurulamaz Dans (Otto's Irresistible Dance)",
    "icon": "💃",
    "color": "#ec4899",
    "category": "crowd_control",
    "duration": 3,
    "description": "İstemsizce dans eder! Hareket edemez, aksiyon yapamaz, saldırıları Dezavantajlıdır ve kendisine saldırılar Avantajlıdır.",
    "tags": [
      "charm",
      "movement"
    ],
    "effects": {
      "noActions": true,
      "immobilized": true,
      "movementMultiplier": 0,
      "disadvantageOnAttacks": true,
      "grantAdvantageToAttackers": true
    }
  },
  {
    "id": "status_blinded",
    "name": "Körlük (Blinded / Colour Spray)",
    "icon": "🙈",
    "color": "#64748b",
    "category": "crowd_control",
    "duration": 2,
    "description": "Hiçbir şey göremez! Kendi saldırıları Dezavantajlıdır, kendisine yapılan saldırılar Avantajlıdır.",
    "tags": [
      "blindness"
    ],
    "effects": {
      "disadvantageOnAttacks": true,
      "grantAdvantageToAttackers": true,
      "blind": true
    }
  },
  {
    "id": "status_frightened",
    "name": "Korkmuş / Dehşet (Frightened / Fear)",
    "icon": "😱",
    "color": "#a855f7",
    "category": "crowd_control",
    "duration": 2,
    "description": "Dehşete kapılmıştır; tüm saldırı zarlarında ve yetenek kontrollerinde Dezavantaj alır.",
    "tags": [
      "fear"
    ],
    "effects": {
      "disadvantageOnAttacks": true,
      "movementMultiplier": 0.5
    }
  },
  {
    "id": "status_charmed",
    "name": "Büyülenmiş / Dost (Charmed / Dominate)",
    "icon": "💘",
    "color": "#f43f5e",
    "category": "crowd_control",
    "duration": 3,
    "description": "Zihni büyülenmiştir; büyüyü yapana saldıramaz. Hasar alırsa etki kırılabilir.",
    "tags": [
      "charm"
    ],
    "effects": {
      "breakOnDamage": true
    }
  },
  {
    "id": "status_crown_of_madness",
    "name": "Delilik Tacı (Crown of Madness)",
    "icon": "👑",
    "color": "#e11d48",
    "category": "crowd_control",
    "duration": 3,
    "description": "Deliliğe kapılmıştır; en yakındaki yaratığa (dost/düşman) saldırmaya zorlanır.",
    "tags": [
      "charm",
      "madness"
    ],
    "effects": {
      "grantAdvantageToAttackers": true
    }
  },
  {
    "id": "status_confusion",
    "name": "Kafa Karışıklığı (Confusion)",
    "icon": "❓",
    "color": "#d946ef",
    "category": "crowd_control",
    "duration": 3,
    "description": "Zihni bulanmıştır; rastgele hareket eder, tepki (reaksiyon) kullanamaz.",
    "tags": [
      "charm",
      "madness"
    ],
    "effects": {
      "noReactions": true,
      "disadvantageOnAttacks": true
    }
  },
  {
    "id": "status_command_halt",
    "name": "Emir: Dur / Secde Et (Command)",
    "icon": "✋",
    "color": "#fbbf24",
    "category": "crowd_control",
    "duration": 1,
    "description": "İlahi emirle olduğu yerde durur veya yere kapanır; bu tur aksiyon yapamaz.",
    "tags": [
      "charm"
    ],
    "effects": {
      "noActions": true,
      "immobilized": true,
      "movementMultiplier": 0,
      "grantAdvantageToAttackers": true
    }
  },
  {
    "id": "status_silenced",
    "name": "Susturulmuş (Silenced)",
    "icon": "🔇",
    "color": "#94a3b8",
    "category": "crowd_control",
    "duration": 3,
    "description": "Ses çıkaramaz ve Büyü (Spell) yapamaz! Gök Gürültüsü (Thunder) hasarına karşı Tam Bağışıktır.",
    "tags": [
      "silence"
    ],
    "effects": {
      "silenced": true,
      "immune_thunder": true
    }
  },
  {
    "id": "status_slowed",
    "name": "Yavaşlatılmış (Slow)",
    "icon": "🐢",
    "color": "#6366f1",
    "category": "crowd_control",
    "duration": 3,
    "description": "Zaman algısı yavaşlamıştır; hareket hızı yarıya düşer, AC -2 azalır ve reaksiyon kullanamaz.",
    "tags": [
      "movement",
      "slow"
    ],
    "effects": {
      "movementMultiplier": 0.5,
      "acBonus": -2,
      "noReactions": true
    }
  },
  {
    "id": "status_banished",
    "name": "Sürgün Edilmiş (Banished)",
    "icon": "🌌",
    "color": "#312e81",
    "category": "crowd_control",
    "duration": 2,
    "description": "Başka bir düzleme sürgün edilmiştir! Aksiyon alamaz ve hasar görmez.",
    "tags": [
      "banish"
    ],
    "effects": {
      "noActions": true,
      "noReactions": true,
      "immobilized": true,
      "movementMultiplier": 0,
      "shelter": true
    }
  },
  {
    "id": "status_petrified",
    "name": "Taşlaşmış (Flesh to Stone / Petrified)",
    "icon": "🗿",
    "color": "#78716c",
    "category": "crowd_control",
    "duration": 4,
    "description": "Taşa dönüşmüştür! Aksiyon ve hareket yapamaz, tüm hasarlara karşı Dirençlidir (0.5x), Zehir/Hastalığa bağışıktır.",
    "tags": [
      "petrification"
    ],
    "effects": {
      "noActions": true,
      "noReactions": true,
      "immobilized": true,
      "movementMultiplier": 0,
      "res_all": true,
      "immune_poison": true,
      "grantAdvantageToAttackers": true
    }
  },
  {
    "id": "status_polymorphed",
    "name": "Koyuna Dönüşmüş (Polymorphed)",
    "icon": "🐑",
    "color": "#f8fafc",
    "category": "transformation",
    "duration": 3,
    "description": "Zararsız bir koyuna dönüşmüştür! Büyü yapamaz; hasar aldığında koyun formu bozulur (Death Ward gibi ilk ölümcül darbeyi emer).",
    "tags": [
      "polymorph",
      "transformation"
    ],
    "effects": {
      "silenced": true,
      "disadvantageOnAttacks": true,
      "deathWard": true,
      "breakOnDamage": true
    }
  },
  {
    "id": "status_resilient_sphere",
    "name": "Esnek Küre (Otiluke's Resilient Sphere)",
    "icon": "🔮",
    "color": "#38bdf8",
    "category": "shield_ward",
    "duration": 3,
    "description": "Parlak bir kuvvet küresi içine hapsolmuştur; dışarıdan hiçbir hasar alamaz ama dışarıya da saldıramaz.",
    "tags": [
      "ward"
    ],
    "effects": {
      "shelter": true,
      "movementMultiplier": 0.5
    }
  },
  {
    "id": "status_bane",
    "name": "Yıkım Laneti (Bane)",
    "icon": "📉",
    "color": "#ef4444",
    "category": "debuff",
    "duration": 3,
    "description": "Saldırı zarlarına ve kurtarma atışlarına -1d4 ceza alır.",
    "tags": [
      "curse",
      "debuff"
    ],
    "effects": {
      "attackRollPenalty": {
        "min": 1,
        "max": 4,
        "flat": 0
      }
    }
  },
  {
    "id": "status_hex",
    "name": "Nazar / Кара Büyü (Hex)",
    "icon": "🟣",
    "color": "#a855f7",
    "category": "curse_hex",
    "duration": 5,
    "description": "Lanetlenmiştir; her darbe aldığında fazladan +1d6 Nekrotik (Necrotic) hasar alır!",
    "tags": [
      "curse",
      "hex"
    ],
    "effects": {
      "extraDamageTakenOnHit": {
        "min": 1,
        "max": 6,
        "type": "necrotic"
      }
    }
  },
  {
    "id": "status_hunters_mark",
    "name": "Avcı İşareti (Hunter's Mark)",
    "icon": "🎯",
    "color": "#dc2626",
    "category": "curse_hex",
    "duration": 5,
    "description": "Avcı tarafından işaretlenmiştir; her darbe aldığında fazladan +1d6 Kesme/Fiziksel hasar alır!",
    "tags": [
      "mark"
    ],
    "effects": {
      "extraDamageTakenOnHit": {
        "min": 1,
        "max": 6,
        "type": "slashing"
      }
    }
  },
  {
    "id": "status_bestow_curse",
    "name": "Ağır Lanet (Bestow Curse)",
    "icon": "💀",
    "color": "#7f1d1d",
    "category": "curse_hex",
    "duration": 4,
    "description": "Ağır bir lanet altındadır; saldırılarında Dezavantaj yaşar ve darbe aldığında +1d8 Nekrotik ek hasar alır.",
    "tags": [
      "curse"
    ],
    "effects": {
      "disadvantageOnAttacks": true,
      "extraDamageTakenOnHit": {
        "min": 1,
        "max": 8,
        "type": "necrotic"
      }
    }
  },
  {
    "id": "status_faerie_fire",
    "name": "Peri Ateşi (Faerie Fire)",
    "icon": "✨",
    "color": "#e879f9",
    "category": "debuff",
    "duration": 3,
    "description": "Renkli ışıkla çevrelenmiştir; görünmez olamaz ve kendisine yapılan tüm saldırılar Avantajlıdır!",
    "tags": [
      "light",
      "debuff"
    ],
    "effects": {
      "grantAdvantageToAttackers": true
    }
  },
  {
    "id": "status_guiding_bolt",
    "name": "Yol Gösteren Işık (Guiding Bolt)",
    "icon": "🌟",
    "color": "#fde047",
    "category": "debuff",
    "duration": 1,
    "description": "Kutsal parıltıyla işaretlenmiştir; kendisine yapılacak bir sonraki saldırı Avantajlıdır!",
    "tags": [
      "light",
      "radiant"
    ],
    "effects": {
      "grantAdvantageToAttackers": true
    }
  },
  {
    "id": "status_vicious_mockery",
    "name": "Acımasız Alay (Vicious Mockery)",
    "icon": "🤬",
    "color": "#fb7185",
    "category": "debuff",
    "duration": 1,
    "description": "Özgüveni sarsılmıştır; bir sonraki saldırı zarında Dezavantaj alır.",
    "tags": [
      "psychic",
      "debuff"
    ],
    "effects": {
      "disadvantageOnAttacks": true
    }
  },
  {
    "id": "status_enfeebled",
    "name": "Güçten Düşmüş (Ray of Enfeeblement)",
    "icon": "🥀",
    "color": "#65a30d",
    "category": "debuff",
    "duration": 3,
    "description": "Kas gücü zayıflamıştır; yaptığı saldırıların verdiği hasar yarıya (0.5x) düşer!",
    "tags": [
      "necrotic",
      "debuff"
    ],
    "effects": {
      "weakenDamageMultiplier": 0.5
    }
  },
  {
    "id": "status_contagion",
    "name": "Salgın Veba: Et Çürümesi (Contagion)",
    "icon": "🦠",
    "color": "#4d7c0f",
    "category": "curse_hex",
    "duration": 4,
    "description": "Korkunç bir hastalığa yakalanmıştır! Tüm hasar türlerine karşı Zafiyetlidir (2x hasar alır) ve saldırıları Dezavantajlıdır!",
    "tags": [
      "disease",
      "poison"
    ],
    "effects": {
      "vuln_all": true,
      "disadvantageOnAttacks": true
    }
  },
  {
    "id": "status_branding_smite",
    "name": "Damgalayıcı Darbe (Branding Smite)",
    "icon": "🔆",
    "color": "#facc15",
    "category": "debuff",
    "duration": 3,
    "description": "Işıltılı bir damgayla işaretlenmiştir; görünmez olamaz ve kendisine yapılan saldırılar Avantajlıdır.",
    "tags": [
      "radiant",
      "mark"
    ],
    "effects": {
      "grantAdvantageToAttackers": true
    }
  },
  {
    "id": "status_blessed",
    "name": "Kutsanmış (Bless)",
    "icon": "🙏",
    "color": "#fde047",
    "category": "buff",
    "duration": 4,
    "description": "İlahi kutsama altındadır; tüm saldırı zarlarına ve kurtarma atışlarına +1d4 bonus kazanır!",
    "tags": [
      "buff",
      "holy"
    ],
    "effects": {
      "attackRollBonus": {
        "min": 1,
        "max": 4,
        "flat": 0
      }
    }
  },
  {
    "id": "status_guidance",
    "name": "Rehberlik (Guidance / Resistance)",
    "icon": "🧭",
    "color": "#38bdf8",
    "category": "buff",
    "duration": 2,
    "description": "İlahi rehberlik altındadır; zarlarına +1d4 bonus ve +1 AC kazanır.",
    "tags": [
      "buff"
    ],
    "effects": {
      "attackRollBonus": {
        "min": 1,
        "max": 4,
        "flat": 0
      },
      "acBonus": 1
    }
  },
  {
    "id": "status_true_strike",
    "name": "Kusursuz Nişan (True Strike)",
    "icon": "🎯",
    "color": "#22d3ee",
    "category": "buff",
    "duration": 2,
    "description": "Hedefin zayıf noktasını görmüştür; saldırı zarlarında Avantaj (Advantage) kazanır!",
    "tags": [
      "buff"
    ],
    "effects": {
      "advantageOnAttacks": true
    }
  },
  {
    "id": "status_shield_of_faith",
    "name": "İnanç Kalkanı (Shield of Faith)",
    "icon": "🛡️",
    "color": "#facc15",
    "category": "shield_ward",
    "duration": 5,
    "description": "Parıltılı bir inanç alanı ile korunur; Zırh Sınıfı (AC) +2 artar!",
    "tags": [
      "buff",
      "ward"
    ],
    "effects": {
      "acBonus": 2
    }
  },
  {
    "id": "status_mage_armour",
    "name": "Büyücü Zırhı (Mage Armour)",
    "icon": "🧥",
    "color": "#60a5fa",
    "category": "shield_ward",
    "duration": 10,
    "description": "Koruyucu büyü enerjisiyle kaplanır; taban AC en az 13 olur ve +2 AC bonusu sağlar.",
    "tags": [
      "buff",
      "ward"
    ],
    "effects": {
      "minAc": 13,
      "acBonus": 2
    }
  },
  {
    "id": "status_barkskin",
    "name": "Ağaç Kabuğu Derisi (Barkskin)",
    "icon": "🪵",
    "color": "#854d0e",
    "category": "shield_ward",
    "duration": 5,
    "description": "Derisi sert meşe kabuğuna dönüşür; Zırh Sınıfı (AC) 16'nın altına düşemez!",
    "tags": [
      "buff",
      "nature"
    ],
    "effects": {
      "minAc": 16
    }
  },
  {
    "id": "status_mirror_image",
    "name": "Ayna Görüntüsü (Mirror Image)",
    "icon": "👥",
    "color": "#c084fc",
    "category": "shield_ward",
    "duration": 3,
    "description": "3 adet yanılsama kopyası oluşturur; Zırh Sınıfı (AC) +6 artar ve rakiplerin isabet şansı düşer.",
    "tags": [
      "buff",
      "illusion"
    ],
    "effects": {
      "acBonus": 6,
      "imposeDisadvantageOnAttackers": true
    }
  },
  {
    "id": "status_blur",
    "name": "Bulanık Görünüm (Blur)",
    "icon": "🌫️",
    "color": "#94a3b8",
    "category": "shield_ward",
    "duration": 3,
    "description": "Vücudu bulanıklaşır ve dalgalanır; kendisine yapılan tüm saldırılar Dezavantajlı (Disadvantage) olur!",
    "tags": [
      "buff",
      "illusion"
    ],
    "effects": {
      "imposeDisadvantageOnAttackers": true
    }
  },
  {
    "id": "status_invisibility",
    "name": "Görünmezlik (Invisibility / Greater Invisibility)",
    "icon": "👻",
    "color": "#e2e8f0",
    "category": "buff",
    "duration": 3,
    "description": "Tamamen görünmezdir! Kendi saldırıları Avantajlıdır, kendisine yapılan saldırılar Dezavantajlıdır.",
    "tags": [
      "buff",
      "illusion"
    ],
    "effects": {
      "advantageOnAttacks": true,
      "imposeDisadvantageOnAttackers": true
    }
  },
  {
    "id": "status_haste",
    "name": "Hızlandırılmış (Haste)",
    "icon": "⚡",
    "color": "#fbbf24",
    "category": "buff",
    "duration": 3,
    "description": "İnanılmaz hıza kavuşur! Hareket hızı 2 katına çıkar (2x), AC +2 artar ve saldırılarda Avantaj kazanır.",
    "tags": [
      "buff",
      "movement"
    ],
    "effects": {
      "movementMultiplier": 2,
      "acBonus": 2,
      "advantageOnAttacks": true
    }
  },
  {
    "id": "status_divine_favour",
    "name": "İlahi Lütuf (Divine Favour / Crusader's Mantle)",
    "icon": "⚔️",
    "color": "#fde047",
    "category": "buff",
    "duration": 3,
    "description": "Silahları kutsal ışıkla parlar; yaptığı her saldırı fazladan +1d4 Işıltı (Radiant) hasarı verir!",
    "tags": [
      "buff",
      "radiant"
    ],
    "effects": {
      "extraDamageOnHit": {
        "min": 1,
        "max": 4,
        "type": "radiant"
      }
    }
  },
  {
    "id": "status_magic_weapon",
    "name": "Büyülü Silah (Magic / Elemental Weapon)",
    "icon": "🗡️",
    "color": "#38bdf8",
    "category": "buff",
    "duration": 5,
    "description": "Silahı büyüyle güçlendirilmiştir; saldırı zarlarına +1 bonus ve isabette +1d4 Büyü/Elemental hasar ekler.",
    "tags": [
      "buff"
    ],
    "effects": {
      "attackRollBonus": {
        "min": 0,
        "max": 0,
        "flat": 1
      },
      "extraDamageOnHit": {
        "min": 1,
        "max": 4,
        "type": "magic"
      }
    }
  },
  {
    "id": "status_flame_blade",
    "name": "Alev Kılıcı / Shillelagh (Kuşanılmış Büyü Silahı)",
    "icon": "🔥",
    "color": "#f97316",
    "category": "buff",
    "duration": 5,
    "description": "Elinde büyülü bir silah kuşanmıştır; saldırılarına +1d6 ek Ateş/Büyü hasarı ve +2 isabet ekler.",
    "tags": [
      "buff"
    ],
    "effects": {
      "attackRollBonus": {
        "min": 0,
        "max": 0,
        "flat": 2
      },
      "extraDamageOnHit": {
        "min": 1,
        "max": 6,
        "type": "fire"
      }
    }
  },
  {
    "id": "status_enlarged",
    "name": "Devleşmiş (Enlarge)",
    "icon": "🦍",
    "color": "#f59e0b",
    "category": "transformation",
    "duration": 3,
    "description": "Boyutu iki katına çıkmıştır! Yaptığı saldırılar +1d4 ek Fiziksel hasar verir ve STR zarlarında Avantajlıdır.",
    "tags": [
      "buff",
      "transformation"
    ],
    "effects": {
      "extraDamageOnHit": {
        "min": 1,
        "max": 4,
        "type": "bludgeoning"
      },
      "advantageOnAttacks": true
    }
  },
  {
    "id": "status_armour_of_agathys",
    "name": "Agathys Zırhı (Armour of Agathys)",
    "icon": "🧊",
    "color": "#38bdf8",
    "category": "shield_ward",
    "duration": 5,
    "description": "Buzdan bir zırhla kaplanır: +5 Geçici Can (Temp HP) verir ve kendisine saldıranlara 5 Buz (Cold) misilleme hasarı yansıtır!",
    "tags": [
      "buff",
      "ward",
      "cold"
    ],
    "effects": {
      "tempHp": 5,
      "thornsDamage": {
        "min": 5,
        "max": 5,
        "type": "cold"
      }
    }
  },
  {
    "id": "status_fire_shield_warm",
    "name": "Ateş Kalkanı (Fire Shield: Warm)",
    "icon": "🔥",
    "color": "#ef4444",
    "category": "shield_ward",
    "duration": 4,
    "description": "Alev kalkanıyla sarılıdır: Buz hasarına Dirençlidir (0.5x) ve kendisine saldıranlara 2d8 Ateş hasarı yansıtır!",
    "tags": [
      "buff",
      "ward",
      "fire"
    ],
    "effects": {
      "res_cold": true,
      "thornsDamage": {
        "min": 2,
        "max": 16,
        "type": "fire"
      }
    }
  },
  {
    "id": "status_fire_shield_chill",
    "name": "Buz Kalkanı (Fire Shield: Chill)",
    "icon": "❄️",
    "color": "#38bdf8",
    "category": "shield_ward",
    "duration": 4,
    "description": "Soğuk alev kalkanıyla sarılıdır: Ateş hasarına Dirençlidir (0.5x) ve kendisine saldıranlara 2d8 Buz hasarı yansıtır!",
    "tags": [
      "buff",
      "ward",
      "cold"
    ],
    "effects": {
      "res_fire": true,
      "thornsDamage": {
        "min": 2,
        "max": 16,
        "type": "cold"
      }
    }
  },
  {
    "id": "status_false_life",
    "name": "Sahte Yaşam (False Life)",
    "icon": "💜",
    "color": "#a855f7",
    "category": "buff",
    "duration": 5,
    "description": "Nekromantik enerjiyle güçlendirilmiştir; +7 Geçici Can Puanı (Temp HP) kazanır.",
    "tags": [
      "buff"
    ],
    "effects": {
      "tempHp": 7
    }
  },
  {
    "id": "status_heroism",
    "name": "Kahramanlık (Heroism)",
    "icon": "🦁",
    "color": "#f59e0b",
    "category": "buff",
    "duration": 3,
    "description": "Cesaretle doludur; Korkutulamaz, uygulanınca +5 Geçici Can alır ve her tur sonunda +5 Can yeniler!",
    "tags": [
      "buff"
    ],
    "effects": {
      "tempHp": 5,
      "hotHealing": {
        "min": 5,
        "max": 5
      }
    }
  },
  {
    "id": "status_aid",
    "name": "İlahi Yardım (Aid)",
    "icon": "❤️‍🩹",
    "color": "#fb7185",
    "category": "buff",
    "duration": 10,
    "description": "Maksimum Can Puanı ve mevcut Can Puanı +5 artar!",
    "tags": [
      "buff",
      "heal"
    ],
    "effects": {
      "increaseMaxHp": 5,
      "tempHp": 5
    }
  },
  {
    "id": "status_heroes_feast",
    "name": "Kahramanlar Şöleni (Heroes' Feast)",
    "icon": "🍗",
    "color": "#eab308",
    "category": "buff",
    "duration": 10,
    "description": "Muazzam şölen: Maksimum Can +12 artar, Zehir hasarına Tam Bağışıklık ve saldırılarda Avantaj kazanır!",
    "tags": [
      "buff",
      "feast"
    ],
    "effects": {
      "increaseMaxHp": 12,
      "tempHp": 12,
      "immune_poison": true,
      "advantageOnAttacks": true
    }
  },
  {
    "id": "status_beacon_of_hope",
    "name": "Umut Işığı (Beacon of Hope)",
    "icon": "🌅",
    "color": "#fde047",
    "category": "buff",
    "duration": 4,
    "description": "Umut ışığıyla parlar; aldığı tüm İyileştirme (Şifa) zarları otomatik olarak MAKSİMUM değerde gelir!",
    "tags": [
      "buff",
      "heal"
    ],
    "effects": {
      "maxHeal": true
    }
  },
  {
    "id": "status_death_ward",
    "name": "Ölüm Koruması (Death Ward)",
    "icon": "👼",
    "color": "#fef08a",
    "category": "shield_ward",
    "duration": 10,
    "description": "Ölümcül bir darbe alıp 0 HP'ye düşecekken ölmez, 1 HP ile hayatta kalır ve koruma tüketilir!",
    "tags": [
      "buff",
      "ward"
    ],
    "effects": {
      "deathWard": true
    }
  },
  {
    "id": "status_sanctuary",
    "name": "Kutsal Sığınak (Sanctuary)",
    "icon": "🕊️",
    "color": "#e0f2fe",
    "category": "shield_ward",
    "duration": 2,
    "description": "Kutsal koruma altındadır; AC +4 artar ve rakiplerin kendisine saldırması Dezavantajlıdır.",
    "tags": [
      "buff",
      "ward"
    ],
    "effects": {
      "acBonus": 4,
      "imposeDisadvantageOnAttackers": true
    }
  },
  {
    "id": "status_prot_evil_good",
    "name": "Kötülük ve İyilikten Korunma (Protection from Evil and Good)",
    "icon": "🧿",
    "color": "#60a5fa",
    "category": "shield_ward",
    "duration": 5,
    "description": "Doğaüstü varlıklara karşı korunur; kendisine yapılan saldırılar Dezavantajlıdır ve Büyülenme/Korkuya dirençlidir.",
    "tags": [
      "buff",
      "ward"
    ],
    "effects": {
      "imposeDisadvantageOnAttackers": true
    }
  },
  {
    "id": "status_blade_ward",
    "name": "Kılıç Koruması / Taş Deri (Blade Ward / Stoneskin)",
    "icon": "🛡️",
    "color": "#9ca3af",
    "category": "resistance",
    "duration": 2,
    "description": "Kesme (Slashing), Delme (Piercing) ve Ezme (Bludgeoning) fiziksel hasarlarına karşı Dirençlidir (0.5x hasar alır)!",
    "tags": [
      "buff",
      "resistance"
    ],
    "effects": {
      "res_physical": true,
      "res_slashing": true,
      "res_piercing": true,
      "res_bludgeoning": true
    }
  },
  {
    "id": "status_prot_energy",
    "name": "Enerjiden Korunma (Protection from Energy)",
    "icon": "🔰",
    "color": "#34d399",
    "category": "resistance",
    "duration": 5,
    "description": "Ateş, Buz, Yıldırım, Gök Gürültüsü ve Asit hasarlarına karşı Direnç (0.5x) kazanır!",
    "tags": [
      "buff",
      "resistance"
    ],
    "effects": {
      "res_fire": true,
      "res_cold": true,
      "res_lightning": true,
      "res_thunder": true,
      "res_acid": true
    }
  },
  {
    "id": "status_prot_poison",
    "name": "Zehirden Korunma (Protection from Poison)",
    "icon": "🧪",
    "color": "#10b981",
    "category": "resistance",
    "duration": 5,
    "description": "Zehir (Poison) hasarına karşı Dirençlidir (0.5x) ve zehir etkilerinden korunur.",
    "tags": [
      "buff",
      "resistance"
    ],
    "effects": {
      "res_poison": true
    }
  },
  {
    "id": "status_gaseous_form",
    "name": "Gaz Formu / Rüzgar Yürüyüşü (Gaseous Form / Wind Walk)",
    "icon": "☁️",
    "color": "#cbd5e1",
    "category": "transformation",
    "duration": 4,
    "description": "Sis bulutuna dönüşür: Tüm hasarlara karşı Dirençlidir (0.5x), uçabilir ve kendisine saldırılar Dezavantajlıdır.",
    "tags": [
      "buff",
      "transformation"
    ],
    "effects": {
      "res_all": true,
      "imposeDisadvantageOnAttackers": true,
      "movementMultiplier": 1.5
    }
  },
  {
    "id": "status_globe_invulnerability",
    "name": "Dokunulmazlık Küresi (Globe of Invulnerability)",
    "icon": "🌐",
    "color": "#38bdf8",
    "category": "shield_ward",
    "duration": 3,
    "description": "Aşılmaz bir büyü küresi içindedir; dışarıdan gelen tüm hasarlara karşı Tam Bağışıktır (0 hasar alır)!",
    "tags": [
      "buff",
      "ward"
    ],
    "effects": {
      "shelter": true,
      "immune_all": true
    }
  },
  {
    "id": "status_freedom_of_movement",
    "name": "Hareket Özgürlüğü / Uçuş (Freedom of Movement / Fly / Longstrider)",
    "icon": "🪽",
    "color": "#38bdf8",
    "category": "buff",
    "duration": 5,
    "description": "Zorlu araziden etkilenmez, hareket hızı artar (1.5x) ve hız/kısıtlama cezalarını yok sayar.",
    "tags": [
      "buff",
      "movement"
    ],
    "effects": {
      "movementMultiplier": 1.5
    }
  },
  {
    "id": "status_spirit_guardians",
    "name": "Ruh Muhafızları Aurası (Spirit Guardians)",
    "icon": "👼",
    "color": "#fde047",
    "category": "buff",
    "duration": 4,
    "description": "Etrafında koruyucu ruhlar döner; AC +2 artar ve yakın dövüşte kendisine saldıranlara 3d8 Işıltı (Radiant) hasarı vurur!",
    "tags": [
      "buff",
      "radiant"
    ],
    "effects": {
      "acBonus": 2,
      "thornsDamage": {
        "min": 3,
        "max": 24,
        "type": "radiant"
      }
    }
  },
  {
    "id": "status_eyebite_panicked",
    "name": "Kem Göz: Panik & Hastalık (Eyebite)",
    "icon": "👁️",
    "color": "#10b981",
    "category": "debuff",
    "duration": 3,
    "description": "Karanlık bakışlarla sarsılmıştır; tüm saldırılarında Dezavantaj alır ve hızı yarıya düşer.",
    "tags": [
      "fear",
      "disease"
    ],
    "effects": {
      "disadvantageOnAttacks": true,
      "movementMultiplier": 0.5
    }
  },
  {
    "id": "status_social_rp",
    "name": "Sosyal & Rol Büyüsü (Social / RP)",
    "icon": "🗣️",
    "color": "#c084fc",
    "category": "buff",
    "duration": 5,
    "description": "Diyalog ve rol yapma büyüsü devrede. DM takdirinde ikna, aldatma ve diyaloglarda rol avantajı sağlar.",
    "tags": [
      "social",
      "roleplay",
      "dialogue"
    ],
    "effects": {
      "socialRpAdvantage": true
    }
  },
  {
    "id": "status_acid",
    "name": "Asit Aşınması (Acid)",
    "icon": "🧪",
    "color": "#84cc16",
    "category": "debuff",
    "duration": 2,
    "description": "Zırhı asitle aşınmıştır; Zırh Sınıfı (AC) 2 azalır.",
    "tags": [
      "acid",
      "debuff"
    ],
    "effects": {
      "acBonus": -2
    }
  }
];

const COMPREHENSIVE_TOKEN_PRESETS = [
  {
    "id": "tp_goblin_raider",
    "name": "Goblin Akıncı",
    "imgUrl": "",
    "color": "#22c55e",
    "hp": 14,
    "maxHp": 14,
    "size": 50,
    "ac": 13,
    "acBonus": 0,
    "stats": {
      "str": 8,
      "str_bonus": 0,
      "dex": 14,
      "dex_bonus": 2,
      "con": 10,
      "con_bonus": 0,
      "int": 10,
      "int_bonus": 0,
      "wis": 8,
      "wis_bonus": 0,
      "chr": 8,
      "chr_bonus": 0
    },
    "hasDarkness": false,
    "darkness": 0,
    "maxDarkness": 100,
    "assignedAttacks": [
      "atk_preset_flame_sword",
      "preset_atk_dagger"
    ],
    "objectType": "creature",
    "objectConfig": null
  },
  {
    "id": "tp_skeleton_guard",
    "name": "İskelet Muhafız",
    "imgUrl": "",
    "color": "#94a3b8",
    "hp": 18,
    "maxHp": 18,
    "size": 50,
    "ac": 12,
    "acBonus": 0,
    "stats": {
      "str": 10,
      "str_bonus": 0,
      "dex": 14,
      "dex_bonus": 2,
      "con": 12,
      "con_bonus": 1,
      "int": 6,
      "int_bonus": 0,
      "wis": 8,
      "wis_bonus": 0,
      "chr": 5,
      "chr_bonus": 0
    },
    "hasDarkness": false,
    "darkness": 0,
    "maxDarkness": 100,
    "assignedAttacks": [
      "preset_atk_longsword",
      "preset_atk_longbow"
    ],
    "objectType": "creature",
    "objectConfig": null
  },
  {
    "id": "tp_spawner_nest",
    "name": "Karanlık Canavar Yuvası",
    "imgUrl": "",
    "color": "#10b981",
    "hp": 45,
    "maxHp": 45,
    "size": 75,
    "ac": 11,
    "acBonus": 0,
    "stats": {
      "str": 10,
      "str_bonus": 0,
      "dex": 10,
      "dex_bonus": 0,
      "con": 10,
      "con_bonus": 0,
      "int": 10,
      "int_bonus": 0,
      "wis": 10,
      "wis_bonus": 0,
      "chr": 10,
      "chr_bonus": 0
    },
    "hasDarkness": false,
    "darkness": 0,
    "maxDarkness": 100,
    "assignedAttacks": [
      "preset_atk_longsword"
    ],
    "objectType": "spawner",
    "objectConfig": {
      "spawnPresetId": "tp_goblin_raider",
      "spawnCount": 1,
      "spawnRadius": 85,
      "spawnTiming": "turn",
      "destroyOnBreak": true,
      "totalSpawnedSoFar": 0
    }
  },
  {
    "id": "preset_goblin",
    "name": "Goblin Savaşçı",
    "imgUrl": "",
    "color": "#16a34a",
    "hp": 12,
    "maxHp": 12,
    "size": 50,
    "ac": 13,
    "acBonus": 0,
    "stats": {
      "str": 12,
      "str_bonus": 0,
      "dex": 12,
      "dex_bonus": 0,
      "con": 12,
      "con_bonus": 0,
      "int": 10,
      "int_bonus": 0,
      "wis": 12,
      "wis_bonus": 0,
      "chr": 10,
      "chr_bonus": 0
    },
    "hasDarkness": false,
    "darkness": 0,
    "maxDarkness": 100,
    "assignedAttacks": [
      "preset_atk_dagger",
      "preset_atk_shortbow"
    ],
    "objectType": "creature",
    "objectConfig": null,
    "notes": "Hızlı ve kurnaz yakın dövüşçü."
  },
  {
    "id": "preset_skeleton",
    "name": "İskelet Okçu",
    "imgUrl": "",
    "color": "#9ca3af",
    "hp": 14,
    "maxHp": 14,
    "size": 50,
    "ac": 12,
    "acBonus": 0,
    "stats": {
      "str": 12,
      "str_bonus": 0,
      "dex": 12,
      "dex_bonus": 0,
      "con": 12,
      "con_bonus": 0,
      "int": 10,
      "int_bonus": 0,
      "wis": 12,
      "wis_bonus": 0,
      "chr": 10,
      "chr_bonus": 0
    },
    "hasDarkness": false,
    "darkness": 0,
    "maxDarkness": 100,
    "assignedAttacks": [
      "preset_atk_longbow",
      "preset_atk_dagger"
    ],
    "objectType": "creature",
    "objectConfig": null,
    "notes": "Delme hasarına dirençli, ezme hasarına zafiyetli."
  },
  {
    "id": "preset_orc",
    "name": "Ork Fedaisi",
    "imgUrl": "",
    "color": "#dc2626",
    "hp": 28,
    "maxHp": 28,
    "size": 50,
    "ac": 14,
    "acBonus": 0,
    "stats": {
      "str": 12,
      "str_bonus": 0,
      "dex": 12,
      "dex_bonus": 0,
      "con": 12,
      "con_bonus": 0,
      "int": 10,
      "int_bonus": 0,
      "wis": 12,
      "wis_bonus": 0,
      "chr": 10,
      "chr_bonus": 0
    },
    "hasDarkness": false,
    "darkness": 0,
    "maxDarkness": 100,
    "assignedAttacks": [
      "preset_atk_greatsword",
      "preset_atk_warhammer"
    ],
    "objectType": "creature",
    "objectConfig": null,
    "notes": "Ağır balta kullanan saldırgan savaşçı."
  },
  {
    "id": "preset_cultist",
    "name": "Karanlık Tarikatçı",
    "imgUrl": "",
    "color": "#7c3aed",
    "hp": 20,
    "maxHp": 20,
    "size": 50,
    "ac": 13,
    "acBonus": 0,
    "stats": {
      "str": 12,
      "str_bonus": 0,
      "dex": 12,
      "dex_bonus": 0,
      "con": 12,
      "con_bonus": 0,
      "int": 10,
      "int_bonus": 0,
      "wis": 12,
      "wis_bonus": 0,
      "chr": 10,
      "chr_bonus": 0
    },
    "hasDarkness": false,
    "darkness": 0,
    "maxDarkness": 100,
    "assignedAttacks": [
      "preset_atk_dagger",
      "bg3_sacred_flame"
    ],
    "objectType": "creature",
    "objectConfig": null,
    "notes": "Büyü ve hançer kullanan fanatik."
  },
  {
    "id": "preset_ogre",
    "name": "Kaya Devi (Ogre)",
    "imgUrl": "",
    "color": "#d97706",
    "hp": 65,
    "maxHp": 65,
    "size": 100,
    "ac": 12,
    "acBonus": 0,
    "stats": {
      "str": 12,
      "str_bonus": 0,
      "dex": 12,
      "dex_bonus": 0,
      "con": 12,
      "con_bonus": 0,
      "int": 10,
      "int_bonus": 0,
      "wis": 12,
      "wis_bonus": 0,
      "chr": 10,
      "chr_bonus": 0
    },
    "hasDarkness": false,
    "darkness": 0,
    "maxDarkness": 100,
    "assignedAttacks": [
      "preset_atk_greatsword",
      "preset_atk_warhammer"
    ],
    "objectType": "creature",
    "objectConfig": null,
    "notes": "2x2 boyutunda devasa yaratık."
  },
  {
    "id": "preset_dragon",
    "name": "Genç Kızıl Ejderha",
    "imgUrl": "",
    "color": "#991b1b",
    "hp": 140,
    "maxHp": 140,
    "size": 150,
    "ac": 18,
    "acBonus": 0,
    "stats": {
      "str": 12,
      "str_bonus": 0,
      "dex": 12,
      "dex_bonus": 0,
      "con": 12,
      "con_bonus": 0,
      "int": 10,
      "int_bonus": 0,
      "wis": 12,
      "wis_bonus": 0,
      "chr": 10,
      "chr_bonus": 0
    },
    "hasDarkness": false,
    "darkness": 0,
    "maxDarkness": 100,
    "assignedAttacks": [
      "atk_preset_flame_sword",
      "bg3_fireball"
    ],
    "objectType": "creature",
    "objectConfig": null,
    "notes": "3x3 boyutunda, ateş nefesi kullanan patron."
  },
  {
    "id": "summon_mage_hand",
    "name": "Büyücü Eli (Mage Hand)",
    "imgUrl": "",
    "color": "#38bdf8",
    "hp": 3,
    "maxHp": 3,
    "size": 50,
    "ac": 12,
    "acBonus": 0,
    "stats": {
      "str": 12,
      "str_bonus": 0,
      "dex": 12,
      "dex_bonus": 0,
      "con": 12,
      "con_bonus": 0,
      "int": 10,
      "int_bonus": 0,
      "wis": 12,
      "wis_bonus": 0,
      "chr": 10,
      "chr_bonus": 0
    },
    "hasDarkness": false,
    "darkness": 0,
    "maxDarkness": 100,
    "assignedAttacks": [
      "preset_atk_shove"
    ],
    "objectType": "creature",
    "objectConfig": null,
    "notes": "Uçabilen, nesneleri itebilen ve fırlatabilen ruhani el."
  },
  {
    "id": "summon_familiar",
    "name": "Yardımcı Ruh (Familiar: Kuzgun/Kedi)",
    "imgUrl": "",
    "color": "#818cf8",
    "hp": 6,
    "maxHp": 6,
    "size": 50,
    "ac": 13,
    "acBonus": 0,
    "stats": {
      "str": 12,
      "str_bonus": 0,
      "dex": 12,
      "dex_bonus": 0,
      "con": 12,
      "con_bonus": 0,
      "int": 10,
      "int_bonus": 0,
      "wis": 12,
      "wis_bonus": 0,
      "chr": 10,
      "chr_bonus": 0
    },
    "hasDarkness": false,
    "darkness": 0,
    "maxDarkness": 100,
    "assignedAttacks": [
      "preset_atk_dagger"
    ],
    "objectType": "creature",
    "objectConfig": null,
    "notes": "Düşmanları kör edebilen veya dikkat dağıtan sadık ruh hayvanı."
  },
  {
    "id": "summon_flaming_sphere",
    "name": "Alev Küresi (Flaming Sphere)",
    "imgUrl": "",
    "color": "#f97316",
    "hp": 25,
    "maxHp": 25,
    "size": 50,
    "ac": 14,
    "acBonus": 0,
    "stats": {
      "str": 12,
      "str_bonus": 0,
      "dex": 12,
      "dex_bonus": 0,
      "con": 12,
      "con_bonus": 0,
      "int": 10,
      "int_bonus": 0,
      "wis": 12,
      "wis_bonus": 0,
      "chr": 10,
      "chr_bonus": 0
    },
    "hasDarkness": false,
    "darkness": 0,
    "maxDarkness": 100,
    "assignedAttacks": [
      "atk_preset_flame_sword",
      "bg3_produce_flame"
    ],
    "objectType": "creature",
    "objectConfig": null,
    "notes": "Etrafına ışık saçar ve çarptığı düşmanlara 2d6 Ateş hasarı verir."
  },
  {
    "id": "summon_spiritual_weapon",
    "name": "Ruhani Silah (Spiritual Weapon)",
    "imgUrl": "",
    "color": "#facc15",
    "hp": 20,
    "maxHp": 20,
    "size": 50,
    "ac": 15,
    "acBonus": 0,
    "stats": {
      "str": 12,
      "str_bonus": 0,
      "dex": 12,
      "dex_bonus": 0,
      "con": 12,
      "con_bonus": 0,
      "int": 10,
      "int_bonus": 0,
      "wis": 12,
      "wis_bonus": 0,
      "chr": 10,
      "chr_bonus": 0
    },
    "hasDarkness": false,
    "darkness": 0,
    "maxDarkness": 100,
    "assignedAttacks": [
      "preset_atk_greatsword"
    ],
    "objectType": "creature",
    "objectConfig": null,
    "notes": "Havada süzülen kutsal silah; her tur 1d8 Kuvvet (Force) hasarı vurur."
  },
  {
    "id": "summon_undead_skeleton",
    "name": "Diriltilmiş İskelet (Animate Dead)",
    "imgUrl": "",
    "color": "#a8a29e",
    "hp": 22,
    "maxHp": 22,
    "size": 50,
    "ac": 13,
    "acBonus": 0,
    "stats": {
      "str": 12,
      "str_bonus": 0,
      "dex": 12,
      "dex_bonus": 0,
      "con": 12,
      "con_bonus": 0,
      "int": 10,
      "int_bonus": 0,
      "wis": 12,
      "wis_bonus": 0,
      "chr": 10,
      "chr_bonus": 0
    },
    "hasDarkness": false,
    "darkness": 0,
    "maxDarkness": 100,
    "assignedAttacks": [
      "preset_atk_longbow",
      "preset_atk_dagger"
    ],
    "objectType": "creature",
    "objectConfig": null,
    "notes": "Nekrotik oklar atan veya kılıç kullanan diriltilmiş ölü."
  },
  {
    "id": "summon_undead_zombie",
    "name": "Diriltilmiş Zombi (Animate Dead)",
    "imgUrl": "",
    "color": "#4d7c0f",
    "hp": 28,
    "maxHp": 28,
    "size": 50,
    "ac": 10,
    "acBonus": 0,
    "stats": {
      "str": 12,
      "str_bonus": 0,
      "dex": 12,
      "dex_bonus": 0,
      "con": 12,
      "con_bonus": 0,
      "int": 10,
      "int_bonus": 0,
      "wis": 12,
      "wis_bonus": 0,
      "chr": 10,
      "chr_bonus": 0
    },
    "hasDarkness": false,
    "darkness": 0,
    "maxDarkness": 100,
    "assignedAttacks": [
      "preset_atk_warhammer"
    ],
    "objectType": "creature",
    "objectConfig": null,
    "notes": "Yavaş ama dayanıklı; öldürdüğü hedefleri zombiye dönüştürebilir."
  },
  {
    "id": "summon_minor_elemental",
    "name": "Küçük Elemental (Azer / Buz Mefiti)",
    "imgUrl": "",
    "color": "#06b6d4",
    "hp": 36,
    "maxHp": 36,
    "size": 50,
    "ac": 15,
    "acBonus": 0,
    "stats": {
      "str": 12,
      "str_bonus": 0,
      "dex": 12,
      "dex_bonus": 0,
      "con": 12,
      "con_bonus": 0,
      "int": 10,
      "int_bonus": 0,
      "wis": 12,
      "wis_bonus": 0,
      "chr": 10,
      "chr_bonus": 0
    },
    "hasDarkness": false,
    "darkness": 0,
    "maxDarkness": 100,
    "assignedAttacks": [
      "preset_atk_warhammer",
      "atk_preset_flame_sword"
    ],
    "objectType": "creature",
    "objectConfig": null,
    "notes": "Ateş veya Buz büyüleriyle savaşan elemental yardımcı."
  },
  {
    "id": "summon_dryad",
    "name": "Orman Ruhu Dryad (Woodland Being)",
    "imgUrl": "",
    "color": "#22c55e",
    "hp": 38,
    "maxHp": 38,
    "size": 50,
    "ac": 14,
    "acBonus": 0,
    "stats": {
      "str": 12,
      "str_bonus": 0,
      "dex": 12,
      "dex_bonus": 0,
      "con": 12,
      "con_bonus": 0,
      "int": 10,
      "int_bonus": 0,
      "wis": 12,
      "wis_bonus": 0,
      "chr": 10,
      "chr_bonus": 0
    },
    "hasDarkness": false,
    "darkness": 0,
    "maxDarkness": 100,
    "assignedAttacks": [
      "preset_atk_warhammer",
      "bg3_entangle",
      "bg3_spike_growth"
    ],
    "objectType": "creature",
    "objectConfig": null,
    "notes": "Doğa büyüleri yapan, sarmaşık çağıran ve müttefikleri iyileştiren orman perisi."
  },
  {
    "id": "summon_grasping_vine",
    "name": "Yakalayıcı Sarmaşık (Grasping Vine)",
    "imgUrl": "",
    "color": "#15803d",
    "hp": 25,
    "maxHp": 25,
    "size": 50,
    "ac": 13,
    "acBonus": 0,
    "stats": {
      "str": 12,
      "str_bonus": 0,
      "dex": 12,
      "dex_bonus": 0,
      "con": 12,
      "con_bonus": 0,
      "int": 10,
      "int_bonus": 0,
      "wis": 12,
      "wis_bonus": 0,
      "chr": 10,
      "chr_bonus": 0
    },
    "hasDarkness": false,
    "darkness": 0,
    "maxDarkness": 100,
    "assignedAttacks": [
      "bg3_thorn_whip"
    ],
    "objectType": "creature",
    "objectConfig": null,
    "notes": "Düşmanları kendine doğru çeken ve yere sabitleyen dev sarmaşık."
  },
  {
    "id": "summon_guardian_of_faith",
    "name": "İnanç Muhafızı (Guardian of Faith)",
    "imgUrl": "",
    "color": "#fde047",
    "hp": 60,
    "maxHp": 60,
    "size": 50,
    "ac": 20,
    "acBonus": 0,
    "stats": {
      "str": 12,
      "str_bonus": 0,
      "dex": 12,
      "dex_bonus": 0,
      "con": 12,
      "con_bonus": 0,
      "int": 10,
      "int_bonus": 0,
      "wis": 12,
      "wis_bonus": 0,
      "chr": 10,
      "chr_bonus": 0
    },
    "hasDarkness": false,
    "darkness": 0,
    "maxDarkness": 100,
    "assignedAttacks": [
      "preset_atk_greatsword"
    ],
    "objectType": "creature",
    "objectConfig": null,
    "notes": "Hareketsiz kutsal nöbetçi; yakınına gelen düşmanlara 20 Işıltı (Radiant) hasarı vurur."
  },
  {
    "id": "summon_elemental",
    "name": "Büyük Elemental (Ateş/Su/Hava/Toprak)",
    "imgUrl": "",
    "color": "#ea580c",
    "hp": 90,
    "maxHp": 90,
    "size": 100,
    "ac": 16,
    "acBonus": 0,
    "stats": {
      "str": 12,
      "str_bonus": 0,
      "dex": 12,
      "dex_bonus": 0,
      "con": 12,
      "con_bonus": 0,
      "int": 10,
      "int_bonus": 0,
      "wis": 12,
      "wis_bonus": 0,
      "chr": 10,
      "chr_bonus": 0
    },
    "hasDarkness": false,
    "darkness": 0,
    "maxDarkness": 100,
    "assignedAttacks": [
      "preset_atk_warhammer",
      "bg3_fire_bolt"
    ],
    "objectType": "creature",
    "objectConfig": null,
    "notes": "2x2 boyutunda güçlü Elemental; alan saldırıları ve yüksek dayanıklılığa sahiptir."
  },
  {
    "id": "summon_mummy",
    "name": "Kadim Mumya (Create Undead)",
    "imgUrl": "",
    "color": "#ca8a04",
    "hp": 85,
    "maxHp": 85,
    "size": 50,
    "ac": 15,
    "acBonus": 0,
    "stats": {
      "str": 12,
      "str_bonus": 0,
      "dex": 12,
      "dex_bonus": 0,
      "con": 12,
      "con_bonus": 0,
      "int": 10,
      "int_bonus": 0,
      "wis": 12,
      "wis_bonus": 0,
      "chr": 10,
      "chr_bonus": 0
    },
    "hasDarkness": false,
    "darkness": 0,
    "maxDarkness": 100,
    "assignedAttacks": [
      "preset_atk_greatsword",
      "bg3_inflict_wounds"
    ],
    "objectType": "creature",
    "objectConfig": null,
    "notes": "Korku salan ve çürütücü darbeler vuran güçlü ölümsüz."
  },
  {
    "id": "summon_planar_ally",
    "name": "Düzlem Müttefiki (Deva / Cambion / Djinni)",
    "imgUrl": "",
    "color": "#f59e0b",
    "hp": 120,
    "maxHp": 120,
    "size": 50,
    "ac": 18,
    "acBonus": 0,
    "stats": {
      "str": 12,
      "str_bonus": 0,
      "dex": 12,
      "dex_bonus": 0,
      "con": 12,
      "con_bonus": 0,
      "int": 10,
      "int_bonus": 0,
      "wis": 12,
      "wis_bonus": 0,
      "chr": 10,
      "chr_bonus": 0
    },
    "hasDarkness": false,
    "darkness": 0,
    "maxDarkness": 100,
    "assignedAttacks": [
      "preset_atk_greatsword",
      "bg3_cure_wounds"
    ],
    "objectType": "creature",
    "objectConfig": null,
    "notes": "Başka bir düzlemden çağrılan efsanevi melek, iblis veya cin savaşçı."
  },
  {
    "id": "summon_illusion",
    "name": "Yanılsama Kuklası (Minor Illusion)",
    "imgUrl": "",
    "color": "#c084fc",
    "hp": 1,
    "maxHp": 1,
    "size": 50,
    "ac": 10,
    "acBonus": 0,
    "stats": {
      "str": 12,
      "str_bonus": 0,
      "dex": 12,
      "dex_bonus": 0,
      "con": 12,
      "con_bonus": 0,
      "int": 10,
      "int_bonus": 0,
      "wis": 12,
      "wis_bonus": 0,
      "chr": 10,
      "chr_bonus": 0
    },
    "hasDarkness": false,
    "darkness": 0,
    "maxDarkness": 100,
    "assignedAttacks": [
      "preset_atk_shove"
    ],
    "objectType": "creature",
    "objectConfig": null,
    "notes": "Düşmanların dikkatini dağıtmak için oluşturulan sahte görüntü."
  },
  {
    "id": "tp_spiritual_weapon",
    "name": "Ruhani Silah (Spiritual Weapon)",
    "imgUrl": "",
    "color": "#facc15",
    "hp": 20,
    "maxHp": 20,
    "size": 50,
    "ac": 15,
    "acBonus": 0,
    "stats": {
      "str": 12,
      "str_bonus": 0,
      "dex": 12,
      "dex_bonus": 0,
      "con": 12,
      "con_bonus": 0,
      "int": 10,
      "int_bonus": 0,
      "wis": 12,
      "wis_bonus": 0,
      "chr": 10,
      "chr_bonus": 0
    },
    "hasDarkness": false,
    "darkness": 0,
    "maxDarkness": 100,
    "assignedAttacks": [
      "preset_atk_greatsword"
    ],
    "objectType": "creature",
    "objectConfig": null,
    "notes": "Havada süzülen kutsal silah; her tur 1d8 Kuvvet (Force) hasarı vurur."
  }
];

const COMPREHENSIVE_ATTACK_PRESETS = [
  {
    "id": "atk_preset_flame_sword",
    "name": "Alev Kılıcı (Starter)",
    "stat": "STR",
    "attackType": "physical",
    "physicalDamageType": "slashing",
    "actionNature": "damage",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": false,
    "baseSpellLevel": 1,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d8": 1
        },
        "bonus": 2,
        "damageType": "slashing"
      },
      "elem1": {
        "dice": {
          "d6": 1
        },
        "bonus": 0,
        "damageType": "fire"
      },
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "preset_burn",
        "name": "Yanma",
        "icon": "🔥",
        "color": "#ef4444",
        "category": "damage_dot",
        "duration": 3,
        "description": "Her tur sonunda 1d6 Ateş hasarı verir.",
        "tags": [
          "fire",
          "dot"
        ],
        "effects": {
          "dotDamage": {
            "min": 1,
            "max": 6,
            "type": "fire"
          }
        }
      }
    ],
    "halfDamageOnMiss": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "description": "1d8+2 Kesme + 1d6 Ateş Hasarı. Vuruş halinde Yanma uygular.",
    "appliedConditions": []
  },
  {
    "id": "atk_preset_cure_wounds",
    "name": "Kutsal Şifa (Starter)",
    "stat": "WIS",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "heal",
    "healPool": {
      "dice": {
        "d8": 2
      },
      "bonus": 3
    },
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "slotScaling": {
      "2": {
        "dicePools": {
          "phys": {},
          "elem1": {},
          "elem2": {}
        },
        "healPool": {
          "dice": {
            "d8": 3
          },
          "bonus": 4
        }
      },
      "3": {
        "dicePools": {
          "phys": {},
          "elem1": {},
          "elem2": {}
        },
        "healPool": {
          "dice": {
            "d8": 4
          },
          "bonus": 5
        }
      }
    },
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "preset_blessed",
        "name": "Kutsanmış",
        "icon": "✨",
        "color": "#fde047",
        "category": "buff",
        "duration": 3,
        "description": "Zırh Sınıfına (AC) +2 ve saldırı zarlarına +1d4 bonus verir.",
        "tags": [
          "buff",
          "holy"
        ],
        "effects": {
          "acBonus": 2,
          "attackRollBonus": {
            "min": 1,
            "max": 4,
            "flat": 0
          }
        }
      }
    ],
    "halfDamageOnMiss": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "description": "2d8+3 Can Yeniler. Hedefe doğrudan şifa basar ve Kutsanmış (+2 AC) etkisi uygular.",
    "appliedConditions": []
  },
  {
    "id": "atk_preset_vampiric_touch",
    "name": "Vampirik Dokunuş / Can Çalma (Starter)",
    "stat": "INT",
    "attackType": "spell",
    "physicalDamageType": "necrotic",
    "actionNature": "hybrid",
    "healPool": {
      "dice": {
        "d4": 1
      },
      "bonus": 2
    },
    "healTarget": "self",
    "lifestealPercent": 100,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d6": 2
        },
        "bonus": 2,
        "damageType": "necrotic"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "preset_lifesteal",
        "name": "Yaşam Çalma",
        "icon": "🩸",
        "color": "#a855f7",
        "category": "buff",
        "duration": 2,
        "description": "Saldırılarda verilen hasarın bir kısmını can olarak çalar.",
        "tags": [
          "buff"
        ],
        "effects": {
          "lifesteal": true
        }
      }
    ],
    "halfDamageOnMiss": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "description": "2d6+2 Nekrotik Hasar verir. Vurulan hasarın %100'ü kadar can çalar + 1d4+2 can ile saldıranı yeniler.",
    "appliedConditions": []
  },
  {
    "id": "atk_preset_siphon_life",
    "name": "Ruh Sömürüsü (Starter)",
    "stat": "CHR",
    "attackType": "spell",
    "physicalDamageType": "necrotic",
    "actionNature": "hybrid",
    "healPool": {
      "dice": {
        "d6": 1
      },
      "bonus": 2
    },
    "healTarget": "self",
    "lifestealPercent": 50,
    "spellLevel": 1,
    "consumesSpellSlot": false,
    "baseSpellLevel": 1,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d8": 1
        },
        "bonus": 2,
        "damageType": "necrotic"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "description": "1d8+2 Hasar vurur, hasarın %50'si + 1d6+2 can saldıranın canına eklenir.",
    "appliedConditions": []
  },
  {
    "id": "atk_preset_regen_prayer",
    "name": "Yenilenme Duası (Starter)",
    "stat": "WIS",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "heal",
    "healPool": {
      "dice": {
        "d4": 2
      },
      "bonus": 2
    },
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "preset_regen",
        "name": "Yenilenme (Rejenerasyon)",
        "icon": "💚",
        "color": "#10b981",
        "category": "buff",
        "duration": 3,
        "description": "Her tur sonunda 2d4 (2-8) Can Puanı yeniler.",
        "tags": [
          "heal",
          "buff"
        ],
        "effects": {
          "hotHealing": {
            "min": 2,
            "max": 8
          }
        }
      }
    ],
    "halfDamageOnMiss": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "description": "2d4+2 Anlık can yeniler ve 3 tur boyunca her tur can basan Yenilenme (HoT) etkisi uygular.",
    "appliedConditions": []
  },
  {
    "id": "preset_atk_longsword",
    "name": "Uzun Kılıç (Longsword)",
    "stat": "STR",
    "attackType": "physical",
    "physicalDamageType": "slashing",
    "actionNature": "damage",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 0,
    "consumesSpellSlot": false,
    "baseSpellLevel": 0,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d8": 1
        },
        "bonus": 3,
        "damageType": "slashing"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "description": "Standart yakın dövüş kılıç darbesi (1d8+3 Kesme).",
    "appliedConditions": []
  },
  {
    "id": "preset_atk_greatsword",
    "name": "Çift Elli Ağır Kılıç (Greatsword)",
    "stat": "STR",
    "attackType": "physical",
    "physicalDamageType": "slashing",
    "actionNature": "damage",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 0,
    "consumesSpellSlot": false,
    "baseSpellLevel": 0,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d6": 2
        },
        "bonus": 4,
        "damageType": "slashing"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "description": "Ağır iki elli kılıçla yıkıcı darbe (2d6+4 Kesme).",
    "appliedConditions": []
  },
  {
    "id": "preset_atk_warhammer",
    "name": "Savaş Çekici (Warhammer)",
    "stat": "STR",
    "attackType": "physical",
    "physicalDamageType": "bludgeoning",
    "actionNature": "damage",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 0,
    "consumesSpellSlot": false,
    "baseSpellLevel": 0,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d10": 1
        },
        "bonus": 3,
        "damageType": "bludgeoning"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_prone",
        "name": "Yere Devrilmiş (Prone)",
        "icon": "🧎",
        "color": "#fb923c",
        "duration": 1,
        "description": "Yere yıkılmıştır; kalkmak hareket hızının yarısını harcar. Kendisine yapılan saldırılar Avantajlıdır, kendi saldırıları Dezavantajlıdır.",
        "tags": [
          "prone",
          "movement"
        ],
        "applyOn": "hit",
        "effects": {
          "grantAdvantageToAttackers": true,
          "disadvantageOnAttacks": true,
          "movementMultiplier": 0.5
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "description": "Zırh delici ağır çekiç darbesi (1d10+3 Ezme, Yere Devirebilir).",
    "appliedConditions": []
  },
  {
    "id": "preset_atk_dagger",
    "name": "Zehirli Hançer (Poisoned Dagger)",
    "stat": "DEX",
    "attackType": "physical",
    "physicalDamageType": "piercing",
    "actionNature": "damage",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 0,
    "consumesSpellSlot": false,
    "baseSpellLevel": 0,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d4": 1
        },
        "bonus": 3,
        "damageType": "piercing"
      },
      "elem1": {
        "dice": {
          "d4": 1
        },
        "bonus": 0,
        "damageType": "poison"
      },
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_poisoned",
        "name": "Zehirlenme (Poisoned)",
        "icon": "☠️",
        "color": "#22c55e",
        "duration": 2,
        "description": "Tur sonunda 1d4 Zehir hasarı alır; tüm saldırı zarlarında dezavantajlıdır.",
        "tags": [
          "poison",
          "dot"
        ],
        "applyOn": "hit",
        "effects": {
          "dotDamage": {
            "min": 1,
            "max": 4,
            "type": "poison"
          },
          "disadvantageOnAttacks": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "description": "Hızlı hançer saplaması (1d4+3 Delme + 1d4 Zehir + Zehirlenme).",
    "appliedConditions": []
  },
  {
    "id": "preset_atk_longbow",
    "name": "Uzun Yay Ok Atışı (Longbow)",
    "stat": "DEX",
    "attackType": "physical",
    "physicalDamageType": "piercing",
    "actionNature": "damage",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 0,
    "consumesSpellSlot": false,
    "baseSpellLevel": 0,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d8": 1
        },
        "bonus": 4,
        "damageType": "piercing"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "description": "Uzun menzilli keskin ok atışı (1d8+4 Delme).",
    "appliedConditions": []
  },
  {
    "id": "preset_atk_heavy_crossbow",
    "name": "Ağır Arbalet (Heavy Crossbow)",
    "stat": "DEX",
    "attackType": "physical",
    "physicalDamageType": "piercing",
    "actionNature": "damage",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 0,
    "consumesSpellSlot": false,
    "baseSpellLevel": 0,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d10": 1
        },
        "bonus": 4,
        "damageType": "piercing"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_bleeding",
        "name": "Kanama (Bleeding)",
        "icon": "🩸",
        "color": "#dc2626",
        "duration": 2,
        "description": "Tur sonunda 2 Delme/Kanama hasarı alır ve CON kurtarma zarlarında dezavantaj yaşar.",
        "tags": [
          "bleed",
          "dot"
        ],
        "applyOn": "hit",
        "effects": {
          "dotDamage": {
            "min": 2,
            "max": 2,
            "type": "piercing"
          }
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "description": "Yüksek delici güce sahip ağır arbalet atışı (1d10+4 Delme + Kanama).",
    "appliedConditions": []
  },
  {
    "id": "preset_atk_cleave",
    "name": "Biçme Darbesi (Cleave - Alan Kılıç)",
    "stat": "STR",
    "attackType": "physical",
    "physicalDamageType": "slashing",
    "actionNature": "damage",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 0,
    "consumesSpellSlot": false,
    "baseSpellLevel": 0,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d8": 1
        },
        "bonus": 3,
        "damageType": "slashing"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_bleeding",
        "name": "Kanama (Bleeding)",
        "icon": "🩸",
        "color": "#dc2626",
        "duration": 2,
        "description": "Tur sonunda 2 Delme/Kanama hasarı alır ve CON kurtarma zarlarında dezavantaj yaşar.",
        "tags": [
          "bleed",
          "dot"
        ],
        "applyOn": "hit",
        "effects": {
          "dotDamage": {
            "min": 2,
            "max": 2,
            "type": "piercing"
          }
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 1.5,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "description": "Yakındaki birden fazla düşmanı biçer ve kanatır (1d8+3 Kesme).",
    "appliedConditions": []
  },
  {
    "id": "preset_atk_shove",
    "name": "İtme / Omuz Darbesi (Shove)",
    "stat": "STR",
    "attackType": "physical",
    "physicalDamageType": "bludgeoning",
    "actionNature": "damage",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 0,
    "consumesSpellSlot": false,
    "baseSpellLevel": 0,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d4": 1
        },
        "bonus": 2,
        "damageType": "bludgeoning"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_prone",
        "name": "Yere Devrilmiş (Prone)",
        "icon": "🧎",
        "color": "#fb923c",
        "duration": 1,
        "description": "Yere yıkılmıştır; kalkmak hareket hızının yarısını harcar. Kendisine yapılan saldırılar Avantajlıdır, kendi saldırıları Dezavantajlıdır.",
        "tags": [
          "prone",
          "movement"
        ],
        "applyOn": "hit",
        "effects": {
          "grantAdvantageToAttackers": true,
          "disadvantageOnAttacks": true,
          "movementMultiplier": 0.5
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 2,
    "pullCells": 0,
    "description": "Rakibi 2 kare geriye iter ve yere devirir (1d4+2 Ezme).",
    "appliedConditions": []
  },
  {
    "id": "bg3_acid_splash",
    "name": "Acid Splash (Asit Sıçratması)",
    "englishName": "Acid Splash",
    "turkishName": "Asit Sıçratması",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-acid-splash-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "DEX",
    "attackType": "spell",
    "physicalDamageType": "acid",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 0,
    "consumesSpellSlot": false,
    "baseSpellLevel": 0,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d6": 1
        },
        "bonus": 0,
        "damageType": "acid"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "bg3_spell_acid",
        "key": "acid",
        "label": "Asit",
        "name": "Asit",
        "icon": "🧪",
        "category": "debuff",
        "duration": 2,
        "tickTiming": "turn_end",
        "sourceTokenId": null,
        "sourceName": null,
        "saveDc": null,
        "saveAbility": "dex",
        "repeatSaveTiming": null,
        "linkedConcentrationId": null,
        "spellName": "Asit Sıçratması",
        "locked": false,
        "customRuleText": "Efektif AC değerini -2 düşürür.",
        "effects": {
          "acid": true,
          "acBonus": -2
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 2,
    "aoeShape": "sphere",
    "rangeCells": 12,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": {
      "surfaceType": "acid",
      "name": "Asit Birikintisi (Acid Surface)",
      "icon": "🧪",
      "color": "#84cc16",
      "theme": "acid",
      "radiusCells": 2,
      "duration": 2,
      "damageDice": "",
      "damageType": "acid",
      "appliedCondition": "acid",
      "statusPresetId": "status_acid_surface",
      "description": "Zemini yakıcı asitle kaplar; içindekilerin AC değerini 2 düşürür."
    },
    "spawnTokenConfig": null,
    "description": "Asit balonu fırlatarak hedef noktadaki ve yanındaki düşmanlara 1d6 Asit hasarı verir.",
    "appliedConditions": [
      {
        "key": "acid",
        "label": "Asit",
        "icon": "🧪",
        "duration": 2,
        "tickTiming": "turn_end",
        "saveAbility": "dex",
        "repeatSaveTiming": null
      }
    ]
  },
  {
    "id": "bg3_blade_ward",
    "name": "Blade Ward (Kılıç Koruması)",
    "englishName": "Blade Ward",
    "turkishName": "Kılıç Koruması",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-blade-ward-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "buff",
    "subNature": "buff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 0,
    "consumesSpellSlot": false,
    "baseSpellLevel": 0,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_blade_ward",
        "name": "Kılıç Koruması / Taş Deri (Blade Ward / Stoneskin)",
        "icon": "🛡️",
        "color": "#9ca3af",
        "duration": 2,
        "description": "Kesme (Slashing), Delme (Piercing) ve Ezme (Bludgeoning) fiziksel hasarlarına karşı Dirençlidir (0.5x hasar alır)!",
        "tags": [
          "buff",
          "resistance"
        ],
        "applyOn": "always",
        "effects": {
          "res_physical": true,
          "res_slashing": true,
          "res_piercing": true,
          "res_bludgeoning": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "2 tur boyunca Kesme, Delme ve Ezme (fiziksel) silah saldırılarına karşı Direnç (0.5x hasar) kazandırır.",
    "appliedConditions": []
  },
  {
    "id": "bg3_chill_touch",
    "name": "Chill Touch (Mezar Soğuğu (Chill Touch))",
    "englishName": "Chill Touch",
    "turkishName": "Mezar Soğuğu (Chill Touch)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-chill-touch-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "necrotic",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 0,
    "consumesSpellSlot": false,
    "baseSpellLevel": 0,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d8": 1
        },
        "bonus": 0,
        "damageType": "necrotic"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_bone_chilled",
        "name": "Mezar Soğuğu (Bone Chilled)",
        "icon": "🦴",
        "color": "#4ade80",
        "duration": 1,
        "description": "Can puanı (HP) yenileyemez (İyileşme engellenir) ve saldırı zarlarında dezavantaj alır.",
        "tags": [
          "necrotic",
          "curse"
        ],
        "applyOn": "hit",
        "effects": {
          "preventHealing": true,
          "disadvantageOnAttacks": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "1d8 Nekrotik hasar verir; hedef 1 tur boyunca Can yenileyemez (Şifa alamaz) ve ölümsüzler saldırıda Dezavantaj alır!",
    "appliedConditions": []
  },
  {
    "id": "bg3_dancing_lights",
    "name": "Dancing Lights (Dans Eden Işıklar)",
    "englishName": "Dancing Lights",
    "turkishName": "Dans Eden Işıklar",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-dancing-lights-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "buff",
    "subNature": "buff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 0,
    "consumesSpellSlot": false,
    "baseSpellLevel": 0,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_faerie_fire",
        "name": "Peri Ateşi (Faerie Fire)",
        "icon": "✨",
        "color": "#e879f9",
        "duration": 2,
        "description": "Renkli ışıkla çevrelenmiştir; görünmez olamaz ve kendisine yapılan tüm saldırılar Avantajlıdır!",
        "tags": [
          "light",
          "debuff"
        ],
        "applyOn": "always",
        "effects": {
          "grantAdvantageToAttackers": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 3,
    "aoeShape": "sphere",
    "rangeCells": 12,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "9 metrelik alanı aydınlatan ışıltılı küreler yaratır ve gölgedeki hedefleri açığa çıkarır.",
    "appliedConditions": []
  },
  {
    "id": "bg3_eldritch_blast",
    "name": "Eldritch Blast (Eldritch Patlaması)",
    "englishName": "Eldritch Blast",
    "turkishName": "Eldritch Patlaması",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-eldritch-blast-icon_HmUF.avif",
    "stat": "CHR",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "force",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 0,
    "consumesSpellSlot": false,
    "baseSpellLevel": 0,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d10": 1
        },
        "bonus": 0,
        "damageType": "force"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 2,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Çatırdayan bir enerji ışını fırlatarak 1d10 Kuvvet (Force) hasarı verir ve hedefi geriye iter.",
    "appliedConditions": []
  },
  {
    "id": "bg3_fire_bolt",
    "name": "Fire Bolt (Ateş Oku)",
    "englishName": "Fire Bolt",
    "turkishName": "Ateş Oku",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-fire-bolt-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "fire",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 0,
    "consumesSpellSlot": false,
    "baseSpellLevel": 0,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d10": 1
        },
        "bonus": 0,
        "damageType": "fire"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Bir ateş zerresi fırlatarak hedefe 1d10 Ateş (Fire) hasarı verir ve yanıcı yüzeyleri tutuşturur.",
    "appliedConditions": []
  },
  {
    "id": "bg3_friends",
    "name": "Friends (Dostluk Büyüsü)",
    "englishName": "Friends",
    "turkishName": "Dostluk Büyüsü",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-friends-icon_HmUF.avif",
    "stat": "CHR",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "utility",
    "subNature": "utility",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 0,
    "consumesSpellSlot": false,
    "baseSpellLevel": 0,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_social_rp",
        "name": "Sosyal & Rol Büyüsü (Social / RP)",
        "icon": "🗣️",
        "color": "#c084fc",
        "category": "buff",
        "duration": 5,
        "description": "Diyalog ve rol yapma büyüsü devrede. DM takdirinde ikna, aldatma ve diyaloglarda rol avantajı sağlar.",
        "tags": [
          "social",
          "roleplay",
          "dialogue"
        ],
        "effects": {
          "socialRpAdvantage": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 6,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Hedefi büyüleyerek sosyal/Karizma kontrollerinde Avantaj sağlar. [Sosyal & Rol Büyüsü: Konuşma ve diyaloglarda rol avantajı sağlar.]",
    "appliedConditions": []
  },
  {
    "id": "bg3_guidance",
    "name": "Guidance (İlahi Rehberlik)",
    "englishName": "Guidance",
    "turkishName": "İlahi Rehberlik",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-guidance-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "buff",
    "subNature": "buff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 0,
    "consumesSpellSlot": false,
    "baseSpellLevel": 0,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_guidance",
        "name": "Rehberlik (Guidance / Resistance)",
        "icon": "🧭",
        "color": "#38bdf8",
        "duration": 3,
        "description": "İlahi rehberlik altındadır; zarlarına +1d4 bonus ve +1 AC kazanır.",
        "tags": [
          "buff"
        ],
        "applyOn": "always",
        "effects": {
          "attackRollBonus": {
            "min": 1,
            "max": 4,
            "flat": 0
          },
          "acBonus": 1
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 3,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Hedefe ilahi rehberlik bahşeder; yetenek ve saldırı zarlarına +1d4 bonus kazandırır."
  },
  {
    "id": "bg3_light_spell",
    "name": "Light (Spell) (Işık Büyüsü (Light))",
    "englishName": "Light (Spell)",
    "turkishName": "Işık Büyüsü (Light)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-light-spell-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "buff",
    "subNature": "buff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 0,
    "consumesSpellSlot": false,
    "baseSpellLevel": 0,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_guidance",
        "name": "Rehberlik (Guidance / Resistance)",
        "icon": "🧭",
        "color": "#38bdf8",
        "duration": 5,
        "description": "İlahi rehberlik altındadır; zarlarına +1d4 bonus ve +1 AC kazanır.",
        "tags": [
          "buff"
        ],
        "applyOn": "always",
        "effects": {
          "attackRollBonus": {
            "min": 1,
            "max": 4,
            "flat": 0
          },
          "acBonus": 1
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 3,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Bir nesneye veya karaktere parlak ışık aurası aşılar; karanlığı aydınlatır ve +1 savunma sağlar.",
    "appliedConditions": []
  },
  {
    "id": "bg3_mage_hand",
    "name": "Mage Hand (Büyücü Eli Çağır)",
    "englishName": "Mage Hand",
    "turkishName": "Büyücü Eli Çağır",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-mage-hand-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "summon",
    "subNature": "summon",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 0,
    "consumesSpellSlot": false,
    "baseSpellLevel": 0,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": {
      "name": "Büyücü Eli (Mage Hand)",
      "hp": 3,
      "maxHp": 3,
      "ac": 12,
      "color": "#38bdf8",
      "size": 1,
      "notes": "Uçabilen ve nesneleri/rakipleri itebilen ruhani el.",
      "assignedAttacks": [
        "preset_atk_longsword"
      ]
    },
    "description": "Haritaya nesnelerle etkileşime girebilen ve rakipleri itebilen ruhani bir Büyücü Eli çağırır.",
    "appliedConditions": []
  },
  {
    "id": "bg3_minor_illusion",
    "name": "Minor Illusion (Küçük Yanılsama)",
    "englishName": "Minor Illusion",
    "turkishName": "Küçük Yanılsama",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-minor-illusion-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "utility",
    "subNature": "utility",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 0,
    "consumesSpellSlot": false,
    "baseSpellLevel": 0,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_social_rp",
        "name": "Sosyal & Rol Büyüsü (Social / RP)",
        "icon": "🗣️",
        "color": "#c084fc",
        "category": "buff",
        "duration": 5,
        "description": "Diyalog ve rol yapma büyüsü devrede. DM takdirinde ikna, aldatma ve diyaloglarda rol avantajı sağlar.",
        "tags": [
          "social",
          "roleplay",
          "dialogue"
        ],
        "effects": {
          "socialRpAdvantage": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": {
      "name": "Yanılsama Kuklası (Minor Illusion)",
      "hp": 1,
      "maxHp": 1,
      "ac": 10,
      "color": "#c084fc",
      "size": 1,
      "notes": "Düşmanların dikkatini çeken yanılsama.",
      "assignedAttacks": [
        "preset_atk_longsword"
      ]
    },
    "description": "Düşmanların dikkatini dağıtmak ve bir araya toplamak için haritaya bir yanılsama görüntüsü bırakır. [Sosyal & Rol Büyüsü: Konuşma ve diyaloglarda rol avantajı sağlar.]",
    "appliedConditions": []
  },
  {
    "id": "bg3_poison_spray",
    "name": "Poison Spray (Zehir Spreyi)",
    "englishName": "Poison Spray",
    "turkishName": "Zehir Spreyi",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-poison-spray-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "CON",
    "attackType": "spell",
    "physicalDamageType": "poison",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 0,
    "consumesSpellSlot": false,
    "baseSpellLevel": 0,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d12": 1
        },
        "bonus": 0,
        "damageType": "poison"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_poisoned",
        "name": "Zehirlenme (Poisoned)",
        "icon": "☠️",
        "color": "#22c55e",
        "duration": 1,
        "description": "Tur sonunda 1d4 Zehir hasarı alır; tüm saldırı zarlarında dezavantajlıdır.",
        "tags": [
          "poison",
          "dot"
        ],
        "applyOn": "hit",
        "effects": {
          "dotDamage": {
            "min": 1,
            "max": 4,
            "type": "poison"
          },
          "disadvantageOnAttacks": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 3,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Yakın mesafeye zehirli gaz püskürterek 1d12 Zehir (Poison) hasarı verir.",
    "appliedConditions": []
  },
  {
    "id": "bg3_produce_flame",
    "name": "Produce Flame (Alev Üret)",
    "englishName": "Produce Flame",
    "turkishName": "Alev Üret",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-produce-flame-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "fire",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 0,
    "consumesSpellSlot": false,
    "baseSpellLevel": 0,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d8": 1
        },
        "bonus": 0,
        "damageType": "fire"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 9,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Avucunuzda ürettiğiniz alevi fırlatarak 1d8 Ateş hasarı verir ve etrafı aydınlatır.",
    "appliedConditions": []
  },
  {
    "id": "bg3_ray_of_frost",
    "name": "Ray of Frost (Ayaz Işını)",
    "englishName": "Ray of Frost",
    "turkishName": "Ayaz Işını",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-ray-of-frost-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "cold",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 0,
    "consumesSpellSlot": false,
    "baseSpellLevel": 0,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d8": 1
        },
        "bonus": 0,
        "damageType": "cold"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_frostbite",
        "name": "Ayaz Yavaşlatması (Ray of Frost)",
        "icon": "❄️",
        "color": "#93c5fd",
        "duration": 1,
        "description": "Hareket hızı bu tur boyunca yarıya düşer (-3m).",
        "tags": [
          "cold",
          "movement"
        ],
        "applyOn": "hit",
        "effects": {
          "movementMultiplier": 0.5
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "1d8 Buz (Cold) hasarı verir ve hedefin hareket hızını 1 tur boyunca yarıya (-3m) düşürür.",
    "appliedConditions": []
  },
  {
    "id": "bg3_resistance",
    "name": "Resistance (Direnç Rehberliği)",
    "englishName": "Resistance",
    "turkishName": "Direnç Rehberliği",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-resistance-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "buff",
    "subNature": "buff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 0,
    "consumesSpellSlot": false,
    "baseSpellLevel": 0,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_guidance",
        "name": "Rehberlik (Guidance / Resistance)",
        "icon": "🧭",
        "color": "#38bdf8",
        "duration": 3,
        "description": "İlahi rehberlik altındadır; zarlarına +1d4 bonus ve +1 AC kazanır.",
        "tags": [
          "buff"
        ],
        "applyOn": "always",
        "effects": {
          "attackRollBonus": {
            "min": 1,
            "max": 4,
            "flat": 0
          },
          "acBonus": 1
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 3,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Hedefin savunmasını güçlendirir; kurtarma zarlarına +1d4 ve Zırh Sınıfına (AC) +1 bonus verir."
  },
  {
    "id": "bg3_sacred_flame",
    "name": "Sacred Flame (Kutsal Alev)",
    "englishName": "Sacred Flame",
    "turkishName": "Kutsal Alev",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-sacred-flame-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "DEX",
    "attackType": "spell",
    "physicalDamageType": "radiant",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 0,
    "consumesSpellSlot": false,
    "baseSpellLevel": 0,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d8": 1
        },
        "bonus": 0,
        "damageType": "radiant"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Hedefi gökten inen kutsal alevlerle sararak 1d8 Işıltı (Radiant) hasarı verir (DEX kurtarma zarı).",
    "appliedConditions": []
  },
  {
    "id": "bg3_shillelagh",
    "name": "Shillelagh (Doğa Sopası (Shillelagh))",
    "englishName": "Shillelagh",
    "turkishName": "Doğa Sopası (Shillelagh)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-shillelagh-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "buff",
    "subNature": "buff",
    "actionCost": "bonus",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 0,
    "consumesSpellSlot": false,
    "baseSpellLevel": 0,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_flame_blade",
        "name": "Alev Kılıcı / Shillelagh (Kuşanılmış Büyü Silahı)",
        "icon": "🔥",
        "color": "#f97316",
        "duration": 5,
        "description": "Elinde büyülü bir silah kuşanmıştır; saldırılarına +1d6 ek Ateş/Büyü hasarı ve +2 isabet ekler.",
        "tags": [
          "buff"
        ],
        "applyOn": "always",
        "effects": {
          "attackRollBonus": {
            "min": 0,
            "max": 0,
            "flat": 2
          },
          "extraDamageOnHit": {
            "min": 1,
            "max": 6,
            "type": "fire"
          }
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Asa veya sopanızı doğa büyüsüyle kaplar; saldırılarınız 1d8+Bilgelik büyülü Ezme hasarı vurur.",
    "appliedConditions": []
  },
  {
    "id": "bg3_shocking_grasp",
    "name": "Shocking Grasp (Şok Dokunuşu)",
    "englishName": "Shocking Grasp",
    "turkishName": "Şok Dokunuşu",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-shocking-grasp-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "lightning",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 0,
    "consumesSpellSlot": false,
    "baseSpellLevel": 0,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d8": 1
        },
        "bonus": 0,
        "damageType": "lightning"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_shocked",
        "name": "Elektrik Şoku (Shocked)",
        "icon": "⚡",
        "color": "#facc15",
        "duration": 1,
        "description": "Reaksiyon (Tepki) kullanamaz ve Çeviklik (DEX) zarlarında dezavantajlıdır.",
        "tags": [
          "lightning"
        ],
        "applyOn": "hit",
        "effects": {
          "noReactions": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Yakın dövüşte 1d8 Yıldırım (Lightning) hasarı verir ve hedefin Reaksiyon (Tepki) kullanmasını engeller.",
    "appliedConditions": []
  },
  {
    "id": "bg3_thaumaturgy",
    "name": "Thaumaturgy (Mucizevi Heybet (Thaumaturgy))",
    "englishName": "Thaumaturgy",
    "turkishName": "Mucizevi Heybet (Thaumaturgy)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-thaumaturgy_HmUF.webp",
    "stat": "WIS",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "utility",
    "subNature": "utility",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 0,
    "consumesSpellSlot": false,
    "baseSpellLevel": 0,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_social_rp",
        "name": "Sosyal & Rol Büyüsü (Social / RP)",
        "icon": "🗣️",
        "color": "#c084fc",
        "category": "buff",
        "duration": 5,
        "description": "Diyalog ve rol yapma büyüsü devrede. DM takdirinde ikna, aldatma ve diyaloglarda rol avantajı sağlar.",
        "tags": [
          "social",
          "roleplay",
          "dialogue"
        ],
        "effects": {
          "socialRpAdvantage": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Doğaüstü bir ses ve heybet kazanarak Gözdağı (Intimidation) ve Performans zarlarında Avantaj elde edersiniz. [Sosyal & Rol Büyüsü: Konuşma ve diyaloglarda rol avantajı sağlar.]",
    "appliedConditions": []
  },
  {
    "id": "bg3_thorn_whip",
    "name": "Thorn Whip (Dikenli Kırbaç)",
    "englishName": "Thorn Whip",
    "turkishName": "Dikenli Kırbaç",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-thorn-whip-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "piercing",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 0,
    "consumesSpellSlot": false,
    "baseSpellLevel": 0,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d6": 1
        },
        "bonus": 0,
        "damageType": "piercing"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 6,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 2,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Dikenli bir sarmaşık kırbacıyla 1d6 Delme hasarı verir ve hedefi kendinize doğru 3 metre (2 kare) çeker!",
    "appliedConditions": []
  },
  {
    "id": "bg3_true_strike",
    "name": "True Strike (Kusursuz Nişan (True Strike))",
    "englishName": "True Strike",
    "turkishName": "Kusursuz Nişan (True Strike)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-true-strike-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "buff",
    "subNature": "buff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 0,
    "consumesSpellSlot": false,
    "baseSpellLevel": 0,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_true_strike",
        "name": "Kusursuz Nişan (True Strike)",
        "icon": "🎯",
        "color": "#22d3ee",
        "duration": 2,
        "description": "Hedefin zayıf noktasını görmüştür; saldırı zarlarında Avantaj (Advantage) kazanır!",
        "tags": [
          "buff"
        ],
        "applyOn": "always",
        "effects": {
          "advantageOnAttacks": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Hedefin savunmasındaki açıkları sezerek bir sonraki saldırınızda Avantaj (Advantage) kazanırsınız."
  },
  {
    "id": "bg3_vicious_mockery",
    "name": "Vicious Mockery (Acımasız Alay)",
    "englishName": "Vicious Mockery",
    "turkishName": "Acımasız Alay",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-vicious-mockery-icon_HmUF.avif",
    "stat": "CHR",
    "saveStat": "WIS",
    "attackType": "spell",
    "physicalDamageType": "psychic",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 0,
    "consumesSpellSlot": false,
    "baseSpellLevel": 0,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d4": 1
        },
        "bonus": 0,
        "damageType": "psychic"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_vicious_mockery",
        "name": "Acımasız Alay (Vicious Mockery)",
        "icon": "🤬",
        "color": "#fb7185",
        "duration": 1,
        "description": "Özgüveni sarsılmıştır; bir sonraki saldırı zarında Dezavantaj alır.",
        "tags": [
          "psychic",
          "debuff"
        ],
        "applyOn": "hit",
        "effects": {
          "disadvantageOnAttacks": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Büyülü hakaretlerle hedefe 1d4 Psişik (Psychic) hasar verir ve bir sonraki saldırı zarında Dezavantaj yaşatır.",
    "appliedConditions": []
  },
  {
    "id": "bg3_animal_friendship",
    "name": "Animal Friendship (Hayvan Dostluğu)",
    "englishName": "Animal Friendship",
    "turkishName": "Hayvan Dostluğu",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-animal-friendship-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "WIS",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "utility",
    "subNature": "utility",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_social_rp",
        "name": "Sosyal & Rol Büyüsü (Social / RP)",
        "icon": "🗣️",
        "color": "#c084fc",
        "category": "buff",
        "duration": 5,
        "description": "Diyalog ve rol yapma büyüsü devrede. DM takdirinde ikna, aldatma ve diyaloglarda rol avantajı sağlar.",
        "tags": [
          "social",
          "roleplay",
          "dialogue"
        ],
        "effects": {
          "socialRpAdvantage": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Bir yaratığı (Canavar/Hayvan) büyüleyerek size ve müttefiklerinize saldırmasını engeller. [Sosyal & Rol Büyüsü: Konuşma ve diyaloglarda rol avantajı sağlar.]",
    "appliedConditions": []
  },
  {
    "id": "bg3_armour_of_agathys",
    "name": "Armour of Agathys (Agathys Zırhı)",
    "englishName": "Armour of Agathys",
    "turkishName": "Agathys Zırhı",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-armour-of-agathys-icon_HmUF.avif",
    "stat": "CHR",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "buff",
    "subNature": "buff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_armour_of_agathys",
        "name": "Agathys Zırhı (Armour of Agathys)",
        "icon": "🧊",
        "color": "#38bdf8",
        "duration": 5,
        "description": "Buzdan bir zırhla kaplanır: +5 Geçici Can (Temp HP) verir ve kendisine saldıranlara 5 Buz (Cold) misilleme hasarı yansıtır!",
        "tags": [
          "buff",
          "ward",
          "cold"
        ],
        "applyOn": "always",
        "effects": {
          "tempHp": 5,
          "thornsDamage": {
            "min": 5,
            "max": 5,
            "type": "cold"
          }
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Üzerinizi kırağı ile kaplar: +5 Geçici Can (Temp HP) kazanırsınız ve size yakın dövüşte vuran herkese 5 Buz hasarı yansıtırsınız!",
    "appliedConditions": []
  },
  {
    "id": "bg3_arms_of_hadar",
    "name": "Arms of Hadar (Hadar'ın Kolları)",
    "englishName": "Arms of Hadar",
    "turkishName": "Hadar'ın Kolları",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-arms-of-hadar-icon_HmUF.avif",
    "stat": "CHR",
    "saveStat": "STR",
    "attackType": "spell",
    "physicalDamageType": "necrotic",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": false,
    "slotScaling": {
      "2": {
        "dicePools": {
          "phys": {
            "dice": {
              "d6": 3
            },
            "bonus": 0,
            "damageType": "necrotic"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "3": {
        "dicePools": {
          "phys": {
            "dice": {
              "d6": 4
            },
            "bonus": 0,
            "damageType": "necrotic"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "4": {
        "dicePools": {
          "phys": {
            "dice": {
              "d6": 5
            },
            "bonus": 0,
            "damageType": "necrotic"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "5": {
        "dicePools": {
          "phys": {
            "dice": {
              "d6": 6
            },
            "bonus": 0,
            "damageType": "necrotic"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "6": {
        "dicePools": {
          "phys": {
            "dice": {
              "d6": 7
            },
            "bonus": 0,
            "damageType": "necrotic"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      }
    },
    "dicePools": {
      "phys": {
        "dice": {
          "d6": 2
        },
        "bonus": 0,
        "damageType": "necrotic"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_shocked",
        "name": "Elektrik Şoku (Shocked)",
        "icon": "⚡",
        "color": "#facc15",
        "duration": 1,
        "description": "Reaksiyon (Tepki) kullanamaz ve Çeviklik (DEX) zarlarında dezavantajlıdır.",
        "tags": [
          "lightning"
        ],
        "applyOn": "hit",
        "effects": {
          "noReactions": true
        }
      }
    ],
    "halfDamageOnMiss": true,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 3,
    "aoeShape": "sphere",
    "rangeCells": 1,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Etrafınızdan çıkan karanlık dokunaçlar yakındaki düşmanlara 2d6 Nekrotik hasar verir ve Reaksiyon kullanmalarını engeller.",
    "appliedConditions": []
  },
  {
    "id": "bg3_bane",
    "name": "Bane (Yıkım Laneti (Bane))",
    "englishName": "Bane",
    "turkishName": "Yıkım Laneti (Bane)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-bane-icon_HmUF.avif",
    "stat": "CHR",
    "saveStat": "CHR",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "debuff",
    "subNature": "debuff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "bg3_spell_bane",
        "key": "bane",
        "label": "Lanetli",
        "name": "Lanetli",
        "icon": "💀",
        "category": "debuff",
        "duration": 10,
        "tickTiming": "turn_end",
        "sourceTokenId": null,
        "sourceName": null,
        "saveDc": null,
        "saveAbility": "cha",
        "repeatSaveTiming": null,
        "linkedConcentrationId": null,
        "spellName": "Yıkım Laneti (Bane)",
        "locked": false,
        "customRuleText": "Saldırı zarlarından ve kurtarma zarlarından -1d4 düşer.",
        "effects": {
          "bane": true,
          "attackRollDicePenalty": "1d4",
          "saveRollDicePenalty": "1d4"
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 3,
    "isAoe": true,
    "aoeRadius": 3,
    "aoeShape": "sphere",
    "rangeCells": 9,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "En fazla 3 düşmanı lanetleyerek saldırı zarlarına ve kurtarma atışlarına -1d4 ceza verir.",
    "appliedConditions": [
      {
        "key": "bane",
        "label": "Lanetli",
        "icon": "💀",
        "duration": 10,
        "tickTiming": "turn_end",
        "saveAbility": "cha",
        "repeatSaveTiming": null
      }
    ]
  },
  {
    "id": "bg3_bless",
    "name": "Bless (Kutsama (Bless))",
    "englishName": "Bless",
    "turkishName": "Kutsama (Bless)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-bless-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "buff",
    "subNature": "buff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "bg3_spell_blessed",
        "key": "blessed",
        "label": "Kutsanmış",
        "name": "Kutsanmış",
        "icon": "✨",
        "category": "buff",
        "duration": 10,
        "tickTiming": "turn_end",
        "sourceTokenId": null,
        "sourceName": null,
        "saveDc": null,
        "saveAbility": null,
        "repeatSaveTiming": null,
        "linkedConcentrationId": null,
        "spellName": "Kutsama (Bless)",
        "locked": false,
        "customRuleText": "Saldırı zarlarına ve kurtarma zarlarına +1d4 ekler.",
        "effects": {
          "blessed": true,
          "attackRollDiceBonus": "1d4",
          "saveRollDiceBonus": "1d4"
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 3,
    "isAoe": true,
    "aoeRadius": 3,
    "aoeShape": "sphere",
    "rangeCells": 9,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "En fazla 3 müttefiki kutsayarak saldırı zarlarına ve kurtarma atışlarına +1d4 bonus kazandırır.",
    "appliedConditions": [
      {
        "key": "blessed",
        "label": "Kutsanmış",
        "icon": "✨",
        "duration": 10,
        "tickTiming": "turn_end",
        "saveAbility": null,
        "repeatSaveTiming": null
      }
    ]
  },
  {
    "id": "bg3_burning_hands",
    "name": "Burning Hands (Yanan Eller)",
    "englishName": "Burning Hands",
    "turkishName": "Yanan Eller",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-burning-hands_HmUF.webp",
    "stat": "INT",
    "saveStat": "DEX",
    "attackType": "spell",
    "physicalDamageType": "fire",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": false,
    "slotScaling": {
      "2": {
        "dicePools": {
          "phys": {
            "dice": {
              "d6": 4
            },
            "bonus": 0,
            "damageType": "fire"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "3": {
        "dicePools": {
          "phys": {
            "dice": {
              "d6": 5
            },
            "bonus": 0,
            "damageType": "fire"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "4": {
        "dicePools": {
          "phys": {
            "dice": {
              "d6": 6
            },
            "bonus": 0,
            "damageType": "fire"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "5": {
        "dicePools": {
          "phys": {
            "dice": {
              "d6": 7
            },
            "bonus": 0,
            "damageType": "fire"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "6": {
        "dicePools": {
          "phys": {
            "dice": {
              "d6": 8
            },
            "bonus": 0,
            "damageType": "fire"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      }
    },
    "dicePools": {
      "phys": {
        "dice": {
          "d6": 3
        },
        "bonus": 0,
        "damageType": "fire"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_burning",
        "name": "Yanma (Burning)",
        "icon": "🔥",
        "color": "#ef4444",
        "duration": 2,
        "description": "Tur sonunda 1d4 Ateş (Fire) hasarı alır. Su veya Buz etkileriyle söndürülebilir.",
        "tags": [
          "fire",
          "dot"
        ],
        "applyOn": "hit",
        "effects": {
          "dotDamage": {
            "min": 1,
            "max": 4,
            "type": "fire"
          }
        }
      }
    ],
    "halfDamageOnMiss": true,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 3,
    "aoeShape": "cone",
    "rangeCells": 3,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Parmak uçlarınızdan çıkan alev konisi içindeki tüm hedeflere 3d6 Ateş hasarı verir (Kurtarmada yarı hasar).",
    "appliedConditions": []
  },
  {
    "id": "bg3_charm_person",
    "name": "Charm Person (Kişiyi Büyüle)",
    "englishName": "Charm Person",
    "turkishName": "Kişiyi Büyüle",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-charm-person-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "WIS",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "utility",
    "subNature": "utility",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_social_rp",
        "name": "Sosyal & Rol Büyüsü (Social / RP)",
        "icon": "🗣️",
        "color": "#c084fc",
        "category": "buff",
        "duration": 5,
        "description": "Diyalog ve rol yapma büyüsü devrede. DM takdirinde ikna, aldatma ve diyaloglarda rol avantajı sağlar.",
        "tags": [
          "social",
          "roleplay",
          "dialogue"
        ],
        "effects": {
          "socialRpAdvantage": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "İnsansı bir hedefi büyüleyerek size saldırmasını engeller ve sosyal etkileşimlerde Avantaj sağlar. [Sosyal & Rol Büyüsü: Konuşma ve diyaloglarda rol avantajı sağlar.]",
    "appliedConditions": []
  },
  {
    "id": "bg3_chromatic_orb",
    "name": "Chromatic Orb (Kromatik Küre)",
    "englishName": "Chromatic Orb",
    "turkishName": "Kromatik Küre",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-chromatic-orb-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": false,
    "slotScaling": {
      "2": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 4
            },
            "bonus": 0,
            "damageType": "magic"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "3": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 5
            },
            "bonus": 0,
            "damageType": "magic"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "4": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 6
            },
            "bonus": 0,
            "damageType": "magic"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "5": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 7
            },
            "bonus": 0,
            "damageType": "magic"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "6": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 8
            },
            "bonus": 0,
            "damageType": "magic"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      }
    },
    "dicePools": {
      "phys": {
        "dice": {
          "d8": 3
        },
        "bonus": 0,
        "damageType": "magic"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Saf enerji küresi fırlatarak 3d8 Elemental/Büyü (Gök Gürültüsü, Ateş, Buz, Asit, Yıldırım, Zehir) hasarı verir.",
    "appliedConditions": []
  },
  {
    "id": "bg3_colour_spray",
    "name": "Colour Spray (Renk Spreyi)",
    "englishName": "Colour Spray",
    "turkishName": "Renk Spreyi",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-colour-spray-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "debuff",
    "subNature": "debuff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_blinded",
        "name": "Körlük (Blinded / Colour Spray)",
        "icon": "🙈",
        "color": "#64748b",
        "duration": 1,
        "description": "Hiçbir şey göremez! Kendi saldırıları Dezavantajlıdır, kendisine yapılan saldırılar Avantajlıdır.",
        "tags": [
          "blindness"
        ],
        "applyOn": "always",
        "effects": {
          "disadvantageOnAttacks": true,
          "grantAdvantageToAttackers": true,
          "blind": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 3,
    "aoeShape": "cone",
    "rangeCells": 3,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Göz kamaştırıcı ışıklarla koni içindeki düşmanları (toplam 33 HP'ye kadar) 1 tur boyunca Kör eder!",
    "appliedConditions": []
  },
  {
    "id": "bg3_command",
    "name": "Command (İlahi Emir (Command))",
    "englishName": "Command",
    "turkishName": "İlahi Emir (Command)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-command-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "WIS",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "debuff",
    "subNature": "debuff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "bg3_spell_prone",
        "key": "prone",
        "label": "Yere Düşmüş",
        "name": "Yere Düşmüş",
        "icon": "🤸",
        "category": "debuff",
        "duration": 1,
        "tickTiming": "turn_end",
        "sourceTokenId": null,
        "sourceName": null,
        "saveDc": null,
        "saveAbility": "wis",
        "repeatSaveTiming": null,
        "linkedConcentrationId": null,
        "spellName": "İlahi Emir (Command)",
        "locked": false,
        "customRuleText": "Yakın (≤1h) saldırılara Advantage, menzilli (>1h) saldırılara Disadvantage verir; kendi saldırıları Disadvantage alır. Kalkmak yarı hareket harcar.",
        "effects": {
          "prone": true,
          "meleeIncomingAdvantage": true,
          "rangedIncomingDisadvantage": true,
          "disadvantageOnAttacks": true,
          "standUpHalfMovement": true
        }
      },
      {
        "id": "status_command_halt",
        "name": "Emir: Dur / Secde Et (Command)",
        "icon": "✋",
        "color": "#fbbf24",
        "duration": 1,
        "description": "İlahi emirle olduğu yerde durur veya yere kapanır; bu tur aksiyon yapamaz.",
        "tags": [
          "charm"
        ],
        "applyOn": "hit",
        "effects": {
          "noActions": true,
          "immobilized": true,
          "movementMultiplier": 0,
          "grantAdvantageToAttackers": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Hedefe karşı konulmaz bir emir verir (Dur, Secde Et, Silahı Bırak, Kaç); hedef 1 tur aksiyonunu kaybeder.",
    "appliedConditions": [
      {
        "key": "prone",
        "label": "Yere Düşmüş",
        "icon": "🤸",
        "duration": 1,
        "tickTiming": "turn_end",
        "saveAbility": "wis",
        "repeatSaveTiming": null
      }
    ]
  },
  {
    "id": "bg3_compelled_duel",
    "name": "Compelled Duel (Zorunlu Düello)",
    "englishName": "Compelled Duel",
    "turkishName": "Zorunlu Düello",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-compelled-duel-icon_HmUF.avif",
    "stat": "CHR",
    "saveStat": "WIS",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "debuff",
    "subNature": "debuff",
    "actionCost": "bonus",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_vicious_mockery",
        "name": "Acımasız Alay (Vicious Mockery)",
        "icon": "🤬",
        "color": "#fb7185",
        "duration": 3,
        "description": "Özgüveni sarsılmıştır; bir sonraki saldırı zarında Dezavantaj alır.",
        "tags": [
          "psychic",
          "debuff"
        ],
        "applyOn": "hit",
        "effects": {
          "disadvantageOnAttacks": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Bir düşmanı sizinle düelloya zorlar; sizden başkasına yapacağı saldırılarda Dezavantaj alır."
  },
  {
    "id": "bg3_create_or_destroy_water",
    "name": "Create or Destroy Water (Su Yarat veya Yok Et)",
    "englishName": "Create or Destroy Water",
    "turkishName": "Su Yarat veya Yok Et",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-create-or-destroy-water-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "hazard",
    "subNature": "hazard",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_wet",
        "name": "Islak (Wet)",
        "icon": "💧",
        "color": "#38bdf8",
        "duration": 3,
        "description": "Ateş hasarına karşı Dirençli (0.5x), Yıldırım ve Buz hasarına karşı Zafiyetli (2x) olur. Yanmayı söndürür.",
        "tags": [
          "water",
          "elemental"
        ],
        "applyOn": "always",
        "effects": {
          "res_fire": true,
          "vuln_lightning": true,
          "vuln_cold": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 3,
    "aoeShape": "sphere",
    "rangeCells": 12,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": {
      "surfaceType": "water",
      "name": "Su Birikintisi (Water)",
      "icon": "💧",
      "color": "#38bdf8",
      "radiusCells": 3,
      "duration": 0,
      "damageDice": "",
      "damageType": "none",
      "appliedCondition": "wet",
      "triggerMode": "passive",
      "statusPresetId": "status_wet",
      "description": "İçindekileri Islatır (Yıldırım ve Buz hasarına 2x Zafiyet, Ateşe Direnç).",
      "theme": "water"
    },
    "spawnTokenConfig": null,
    "description": "Yağmur yağdırarak alanı suyla kaplar, yangınları söndürür ve hedefleri Islatır (Yıldırım/Buz zafiyeti).",
    "appliedConditions": []
  },
  {
    "id": "bg3_create_water",
    "name": "Create Water (Su Yarat (Create Water))",
    "englishName": "Create Water",
    "turkishName": "Su Yarat (Create Water)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-create-water-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "hazard",
    "subNature": "hazard",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_wet",
        "name": "Islak (Wet)",
        "icon": "💧",
        "color": "#38bdf8",
        "duration": 3,
        "description": "Ateş hasarına karşı Dirençli (0.5x), Yıldırım ve Buz hasarına karşı Zafiyetli (2x) olur. Yanmayı söndürür.",
        "tags": [
          "water",
          "elemental"
        ],
        "applyOn": "always",
        "effects": {
          "res_fire": true,
          "vuln_lightning": true,
          "vuln_cold": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 3,
    "aoeShape": "sphere",
    "rangeCells": 12,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": {
      "surfaceType": "water",
      "name": "Su Birikintisi (Water)",
      "icon": "💧",
      "color": "#38bdf8",
      "radiusCells": 3,
      "duration": 0,
      "damageDice": "",
      "damageType": "none",
      "appliedCondition": "wet",
      "triggerMode": "passive",
      "statusPresetId": "status_wet",
      "description": "İçindekileri Islatır (Yıldırım ve Buz hasarına 2x Zafiyet, Ateşe Direnç).",
      "theme": "water"
    },
    "spawnTokenConfig": null,
    "description": "Yağmur yağdırarak alanı suyla kaplar, yangınları söndürür ve hedefleri Islatır (Yıldırım ve Buz hasarına 2x Zafiyet)!",
    "appliedConditions": []
  },
  {
    "id": "bg3_destroy_water",
    "name": "Destroy Water (Suyu Yok Et (Destroy Water))",
    "englishName": "Destroy Water",
    "turkishName": "Suyu Yok Et (Destroy Water)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-destroy-water-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "cleanse",
    "subNature": "cleanse",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 3,
    "aoeShape": "sphere",
    "rangeCells": 12,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [
      "water",
      "acid",
      "poison"
    ],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Alandaki su, sis, buhar ve asit yüzeylerini buharlaştırarak yok eder ve Islak durumunu kaldırır.",
    "appliedConditions": []
  },
  {
    "id": "bg3_cure_wounds",
    "name": "Cure Wounds (Yaraları İyileştir)",
    "englishName": "Cure Wounds",
    "turkishName": "Yaraları İyileştir",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-cure-wounds-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "heal",
    "subNature": "heal",
    "actionCost": "action",
    "healPool": {
      "dice": {
        "d8": 1
      },
      "bonus": 3
    },
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": false,
    "slotScaling": {
      "2": {
        "dicePools": {
          "phys": {},
          "elem1": {},
          "elem2": {}
        },
        "healPool": {
          "dice": {
            "d8": 2
          },
          "bonus": 3
        }
      },
      "3": {
        "dicePools": {
          "phys": {},
          "elem1": {},
          "elem2": {}
        },
        "healPool": {
          "dice": {
            "d8": 3
          },
          "bonus": 3
        }
      },
      "4": {
        "dicePools": {
          "phys": {},
          "elem1": {},
          "elem2": {}
        },
        "healPool": {
          "dice": {
            "d8": 4
          },
          "bonus": 3
        }
      },
      "5": {
        "dicePools": {
          "phys": {},
          "elem1": {},
          "elem2": {}
        },
        "healPool": {
          "dice": {
            "d8": 5
          },
          "bonus": 3
        }
      },
      "6": {
        "dicePools": {
          "phys": {},
          "elem1": {},
          "elem2": {}
        },
        "healPool": {
          "dice": {
            "d8": 6
          },
          "bonus": 3
        }
      }
    },
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Dokunduğunuz bir müttefike 1d8+Bilgelik Can Puanı (HP) iyileştirmesi sağlar.",
    "appliedConditions": []
  },
  {
    "id": "bg3_disguise_self",
    "name": "Disguise Self (Kılık Değiştir)",
    "englishName": "Disguise Self",
    "turkishName": "Kılık Değiştir",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-disguise-self-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "utility",
    "subNature": "utility",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_social_rp",
        "name": "Sosyal & Rol Büyüsü (Social / RP)",
        "icon": "🗣️",
        "color": "#c084fc",
        "category": "buff",
        "duration": 5,
        "description": "Diyalog ve rol yapma büyüsü devrede. DM takdirinde ikna, aldatma ve diyaloglarda rol avantajı sağlar.",
        "tags": [
          "social",
          "roleplay",
          "dialogue"
        ],
        "effects": {
          "socialRpAdvantage": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Görünümünüzü, ırkınızı ve kıyafetlerinizi büyüyle tamamen değiştirir. [Sosyal & Rol Büyüsü: Konuşma ve diyaloglarda rol avantajı sağlar.]",
    "appliedConditions": []
  },
  {
    "id": "bg3_dissonant_whispers",
    "name": "Dissonant Whispers (Uyumsuz Fısıltılar)",
    "englishName": "Dissonant Whispers",
    "turkishName": "Uyumsuz Fısıltılar",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-dissonant-whispers-icon_HmUF.avif",
    "stat": "CHR",
    "saveStat": "WIS",
    "attackType": "spell",
    "physicalDamageType": "psychic",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": false,
    "slotScaling": {
      "2": {
        "dicePools": {
          "phys": {
            "dice": {
              "d6": 4
            },
            "bonus": 0,
            "damageType": "psychic"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "3": {
        "dicePools": {
          "phys": {
            "dice": {
              "d6": 5
            },
            "bonus": 0,
            "damageType": "psychic"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "4": {
        "dicePools": {
          "phys": {
            "dice": {
              "d6": 6
            },
            "bonus": 0,
            "damageType": "psychic"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "5": {
        "dicePools": {
          "phys": {
            "dice": {
              "d6": 7
            },
            "bonus": 0,
            "damageType": "psychic"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "6": {
        "dicePools": {
          "phys": {
            "dice": {
              "d6": 8
            },
            "bonus": 0,
            "damageType": "psychic"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      }
    },
    "dicePools": {
      "phys": {
        "dice": {
          "d6": 3
        },
        "bonus": 0,
        "damageType": "psychic"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "bg3_spell_frightened",
        "key": "frightened",
        "label": "Korkmuş",
        "name": "Korkmuş",
        "icon": "😱",
        "category": "debuff",
        "duration": 1,
        "tickTiming": "turn_end",
        "sourceTokenId": null,
        "sourceName": null,
        "saveDc": null,
        "saveAbility": "wis",
        "repeatSaveTiming": null,
        "linkedConcentrationId": null,
        "spellName": "Uyumsuz Fısıltılar",
        "locked": false,
        "customRuleText": "Saldırı zarlarında Disadvantage alır.",
        "effects": {
          "frightened": true,
          "disadvantageOnAttacks": true
        }
      }
    ],
    "halfDamageOnMiss": true,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Hedefin zihnine korkunç bir melodi fısıldayarak 3d6 Psişik hasar verir ve 2 tur Korkutur (Frightened).",
    "appliedConditions": [
      {
        "key": "frightened",
        "label": "Korkmuş",
        "icon": "😱",
        "duration": 1,
        "tickTiming": "turn_end",
        "saveAbility": "wis",
        "repeatSaveTiming": null
      }
    ]
  },
  {
    "id": "bg3_divine_favour",
    "name": "Divine Favour (İlahi Lütuf)",
    "englishName": "Divine Favour",
    "turkishName": "İlahi Lütuf",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-divine-favour-icon_HmUF.avif",
    "stat": "CHR",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "buff",
    "subNature": "buff",
    "actionCost": "bonus",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_divine_favour",
        "name": "İlahi Lütuf (Divine Favour / Crusader's Mantle)",
        "icon": "⚔️",
        "color": "#fde047",
        "duration": 3,
        "description": "Silahları kutsal ışıkla parlar; yaptığı her saldırı fazladan +1d4 Işıltı (Radiant) hasarı verir!",
        "tags": [
          "buff",
          "radiant"
        ],
        "applyOn": "always",
        "effects": {
          "extraDamageOnHit": {
            "min": 1,
            "max": 4,
            "type": "radiant"
          }
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Silahlarınızı kutsal ışıkla güçlendirir; yaptığınız tüm saldırılar fazladan +1d4 Işıltı (Radiant) hasarı verir!",
    "appliedConditions": []
  },
  {
    "id": "bg3_ensnaring_strike",
    "name": "Ensnaring Strike (Kapan Vuruşu (Ensnaring Strike))",
    "englishName": "Ensnaring Strike",
    "turkishName": "Kapan Vuruşu (Ensnaring Strike)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-ensnaring-strike-icon_HmUF.avif",
    "stat": "STR",
    "saveStat": "STR",
    "attackType": "spell",
    "physicalDamageType": "piercing",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d8": 1
        },
        "bonus": 0,
        "damageType": "piercing"
      },
      "elem1": {
        "dice": {
          "d6": 1
        },
        "bonus": 0,
        "damageType": "piercing"
      },
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "bg3_spell_restrained",
        "key": "restrained",
        "label": "Kısıtlanmış",
        "name": "Kısıtlanmış",
        "icon": "🕸️",
        "category": "debuff",
        "duration": 10,
        "tickTiming": "turn_end",
        "sourceTokenId": null,
        "sourceName": null,
        "saveDc": null,
        "saveAbility": "str",
        "repeatSaveTiming": "turn_end",
        "linkedConcentrationId": null,
        "spellName": "Kapan Vuruşu (Ensnaring Strike)",
        "locked": false,
        "customRuleText": "Hareket 0 olur. Kendi saldırıları ve DEX save zarları Disadvantage, gelen saldırılar Advantage alır.",
        "effects": {
          "restrained": true,
          "immobilized": true,
          "noMovement": true,
          "movementMultiplier": 0,
          "disadvantageOnAttacks": true,
          "grantAdvantageOnIncomingAttacks": true,
          "saveDisadvantage": [
            "dex"
          ]
        }
      },
      {
        "id": "status_ensnared",
        "name": "Kapan / Dikenli Sarmaşık (Ensnaring Strike)",
        "icon": "🥀",
        "color": "#166534",
        "duration": 3,
        "description": "Dikenli sarmaşıklarla kısıtlanmıştır; hareket edemez, her tur 1d6 Delme hasarı alır ve kendisine saldırılar Avantajlıdır.",
        "tags": [
          "restrained",
          "movement",
          "dot"
        ],
        "applyOn": "hit",
        "effects": {
          "immobilized": true,
          "movementMultiplier": 0,
          "dotDamage": {
            "min": 1,
            "max": 6,
            "type": "piercing"
          },
          "disadvantageOnAttacks": true,
          "grantAdvantageToAttackers": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Silah darbenizle hedefi dikenli sarmaşıklarla yere sabitlersiniz; hareket edemez ve her tur 1d6 Delme hasarı alır!",
    "appliedConditions": [
      {
        "key": "restrained",
        "label": "Kısıtlanmış",
        "icon": "🕸️",
        "duration": 10,
        "tickTiming": "turn_end",
        "saveAbility": "str",
        "repeatSaveTiming": "turn_end"
      }
    ]
  },
  {
    "id": "bg3_ensnaring_strike_melee",
    "name": "Ensnaring Strike (Melee) (Kapan Vuruşu (Yakın))",
    "englishName": "Ensnaring Strike (Melee)",
    "turkishName": "Kapan Vuruşu (Yakın)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-ensnaring-strike-melee-icon_HmUF.avif",
    "stat": "STR",
    "saveStat": "STR",
    "attackType": "spell",
    "physicalDamageType": "piercing",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d8": 1
        },
        "bonus": 0,
        "damageType": "piercing"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_ensnared",
        "name": "Kapan / Dikenli Sarmaşık (Ensnaring Strike)",
        "icon": "🥀",
        "color": "#166534",
        "duration": 3,
        "description": "Dikenli sarmaşıklarla kısıtlanmıştır; hareket edemez, her tur 1d6 Delme hasarı alır ve kendisine saldırılar Avantajlıdır.",
        "tags": [
          "restrained",
          "movement",
          "dot"
        ],
        "applyOn": "hit",
        "effects": {
          "immobilized": true,
          "movementMultiplier": 0,
          "dotDamage": {
            "min": 1,
            "max": 6,
            "type": "piercing"
          },
          "disadvantageOnAttacks": true,
          "grantAdvantageToAttackers": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Yakın dövüş darbenizle hedefi dikenli sarmaşıklarla sabitlersiniz; hareket edemez ve her tur 1d6 Delme hasarı alır.",
    "appliedConditions": []
  },
  {
    "id": "bg3_ensnaring_strike_ranged",
    "name": "Ensnaring Strike (Ranged) (Kapan Vuruşu (Menzilli))",
    "englishName": "Ensnaring Strike (Ranged)",
    "turkishName": "Kapan Vuruşu (Menzilli)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-ensnaring-strike-ranged-icon_HmUF.avif",
    "stat": "DEX",
    "saveStat": "STR",
    "attackType": "spell",
    "physicalDamageType": "piercing",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d8": 1
        },
        "bonus": 0,
        "damageType": "piercing"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_ensnared",
        "name": "Kapan / Dikenli Sarmaşık (Ensnaring Strike)",
        "icon": "🥀",
        "color": "#166534",
        "duration": 3,
        "description": "Dikenli sarmaşıklarla kısıtlanmıştır; hareket edemez, her tur 1d6 Delme hasarı alır ve kendisine saldırılar Avantajlıdır.",
        "tags": [
          "restrained",
          "movement",
          "dot"
        ],
        "applyOn": "hit",
        "effects": {
          "immobilized": true,
          "movementMultiplier": 0,
          "dotDamage": {
            "min": 1,
            "max": 6,
            "type": "piercing"
          },
          "disadvantageOnAttacks": true,
          "grantAdvantageToAttackers": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Menzilli saldırınızla hedefi dikenli sarmaşıklarla yere sabitlersiniz; hareket edemez ve her tur 1d6 Delme hasarı alır.",
    "appliedConditions": []
  },
  {
    "id": "bg3_entangle",
    "name": "Entangle (Sarmaşık Kapanı (Entangle))",
    "englishName": "Entangle",
    "turkishName": "Sarmaşık Kapanı (Entangle)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-entangle-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "STR",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "hazard",
    "subNature": "hazard",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "bg3_spell_restrained",
        "key": "restrained",
        "label": "Kısıtlanmış",
        "name": "Kısıtlanmış",
        "icon": "🕸️",
        "category": "debuff",
        "duration": 10,
        "tickTiming": "turn_end",
        "sourceTokenId": null,
        "sourceName": null,
        "saveDc": null,
        "saveAbility": "str",
        "repeatSaveTiming": null,
        "linkedConcentrationId": null,
        "spellName": "Sarmaşık Kapanı (Entangle)",
        "locked": false,
        "customRuleText": "Hareket 0 olur. Kendi saldırıları ve DEX save zarları Disadvantage, gelen saldırılar Advantage alır.",
        "effects": {
          "restrained": true,
          "immobilized": true,
          "noMovement": true,
          "movementMultiplier": 0,
          "disadvantageOnAttacks": true,
          "grantAdvantageOnIncomingAttacks": true,
          "saveDisadvantage": [
            "dex"
          ]
        }
      },
      {
        "id": "status_entangled",
        "name": "Dolaşmış / Sarmaşık (Entangled)",
        "icon": "🌿",
        "color": "#15803d",
        "duration": 3,
        "description": "Sarmaşıklarla yere sabitlenmiştir! Hareket edemez (0x), saldırıları Dezavantajlıdır ve kendisine yapılan saldırılar Avantajlıdır.",
        "tags": [
          "restrained",
          "movement"
        ],
        "applyOn": "hit",
        "effects": {
          "immobilized": true,
          "movementMultiplier": 0,
          "disadvantageOnAttacks": true,
          "grantAdvantageToAttackers": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 3,
    "aoeShape": "sphere",
    "rangeCells": 12,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": {
      "surfaceType": "custom",
      "name": "Sarmaşık Alanı (Entangle)",
      "icon": "🌿",
      "color": "#15803d",
      "radiusCells": 2,
      "duration": 10,
      "damageDice": "",
      "damageType": "none",
      "difficultTerrain": true,
      "saveAbility": "STR",
      "appliedCondition": "restrained",
      "triggerMode": "on_enter_and_turn_start",
      "statusPresetId": "status_entangled",
      "description": "Zorlu arazi oluşturur ve içindekileri sarmaşıklarla yere sabitler.",
      "theme": "nature"
    },
    "spawnTokenConfig": null,
    "description": "Yerden fışkıran sarmaşıklar alandaki düşmanları yere sabitler (Entangled); hareket edemezler ve saldırılara açık hale gelirler.",
    "appliedConditions": [
      {
        "key": "restrained",
        "label": "Kısıtlanmış",
        "icon": "🕸️",
        "duration": 10,
        "tickTiming": "turn_end",
        "saveAbility": "str",
        "repeatSaveTiming": null
      }
    ]
  },
  {
    "id": "bg3_expeditious_retreat",
    "name": "Expeditious Retreat (Hızlı Geri Çekilme)",
    "englishName": "Expeditious Retreat",
    "turkishName": "Hızlı Geri Çekilme",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-expeditious-retreat-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "buff",
    "subNature": "buff",
    "actionCost": "bonus",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_freedom_of_movement",
        "name": "Hareket Özgürlüğü / Uçuş (Freedom of Movement / Fly / Longstrider)",
        "icon": "🪽",
        "color": "#38bdf8",
        "duration": 5,
        "description": "Zorlu araziden etkilenmez, hareket hızı artar (1.5x) ve hız/kısıtlama cezalarını yok sayar.",
        "tags": [
          "buff",
          "movement"
        ],
        "applyOn": "always",
        "effects": {
          "movementMultiplier": 1.5
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Anında Depar (Dash) atmanızı sağlar ve hareket hızınızı 1.5 katına çıkarır."
  },
  {
    "id": "bg3_faerie_fire",
    "name": "Faerie Fire (Peri Ateşi)",
    "englishName": "Faerie Fire",
    "turkishName": "Peri Ateşi",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-faerie-fire-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "DEX",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "debuff",
    "subNature": "debuff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "bg3_spell_faerie_fire",
        "key": "faerie_fire",
        "label": "Peri Ateşi",
        "name": "Peri Ateşi",
        "icon": "🧚",
        "category": "debuff",
        "duration": 10,
        "tickTiming": "turn_end",
        "sourceTokenId": null,
        "sourceName": null,
        "saveDc": null,
        "saveAbility": "dex",
        "repeatSaveTiming": null,
        "linkedConcentrationId": null,
        "spellName": "Peri Ateşi",
        "locked": false,
        "customRuleText": "Parlayan ışıkla işaretlenmiştir; bu hedefe yapılan saldırılar Advantage kazanır.",
        "effects": {
          "faerieFire": true,
          "grantAdvantageOnIncomingAttacks": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 3,
    "aoeShape": "sphere",
    "rangeCells": 12,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Alandaki hedefleri renkli ışıkla kaplar; görünmezliklerini bozar ve onlara yapılan tüm saldırılara Avantaj sağlar!",
    "appliedConditions": [
      {
        "key": "faerie_fire",
        "label": "Peri Ateşi",
        "icon": "🧚",
        "duration": 10,
        "tickTiming": "turn_end",
        "saveAbility": "dex",
        "repeatSaveTiming": null
      }
    ]
  },
  {
    "id": "bg3_false_life",
    "name": "False Life (Sahte Yaşam)",
    "englishName": "False Life",
    "turkishName": "Sahte Yaşam",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-false-life-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "buff",
    "subNature": "buff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_false_life",
        "name": "Sahte Yaşam (False Life)",
        "icon": "💜",
        "color": "#a855f7",
        "duration": 5,
        "description": "Nekromantik enerjiyle güçlendirilmiştir; +7 Geçici Can Puanı (Temp HP) kazanır.",
        "tags": [
          "buff"
        ],
        "applyOn": "always",
        "effects": {
          "tempHp": 7
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Nekromantik bir ritüelle kendinize +7 Geçici Can Puanı (Temp HP) kazandırırsınız (Üst seviye slot başına +5).",
    "appliedConditions": []
  },
  {
    "id": "bg3_feather_fall",
    "name": "Feather Fall (Tüy Gibi Düşüş)",
    "englishName": "Feather Fall",
    "turkishName": "Tüy Gibi Düşüş",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-feather-fall-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "buff",
    "subNature": "buff",
    "actionCost": "bonus",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_freedom_of_movement",
        "name": "Hareket Özgürlüğü / Uçuş (Freedom of Movement / Fly / Longstrider)",
        "icon": "🪽",
        "color": "#38bdf8",
        "duration": 2,
        "description": "Zorlu araziden etkilenmez, hareket hızı artar (1.5x) ve hız/kısıtlama cezalarını yok sayar.",
        "tags": [
          "buff",
          "movement"
        ],
        "applyOn": "always",
        "effects": {
          "movementMultiplier": 1.5
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 3,
    "aoeShape": "sphere",
    "rangeCells": 6,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Size ve yakındaki müttefiklerinize düşme hasarına karşı tam bağışıklık kazandırır.",
    "appliedConditions": []
  },
  {
    "id": "bg3_find_familiar",
    "name": "Find Familiar (Yardımcı Ruh Çağır (Find Familiar))",
    "englishName": "Find Familiar",
    "turkishName": "Yardımcı Ruh Çağır (Find Familiar)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-find-familiar-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "summon",
    "subNature": "summon",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": {
      "name": "Yardımcı Ruh (Familiar)",
      "hp": 6,
      "maxHp": 6,
      "ac": 13,
      "color": "#818cf8",
      "size": 1,
      "notes": "Kuzgun, Kedi, Kurbağa veya Örümcek ruh yardımcısı.",
      "assignedAttacks": [
        "preset_atk_longsword"
      ]
    },
    "description": "Savaşta size yardım edecek sadık bir ruh hayvanı (Kuzgun, Kedi, Yengeç, Kurbağa, Örümcek) çağırır.",
    "appliedConditions": []
  },
  {
    "id": "bg3_fog_cloud",
    "name": "Fog Cloud (Sis Bulutu)",
    "englishName": "Fog Cloud",
    "turkishName": "Sis Bulutu",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-fog-cloud-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "hazard",
    "subNature": "hazard",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "bg3_spell_blinded",
        "key": "blinded",
        "label": "Kör",
        "name": "Kör",
        "icon": "🙈",
        "category": "debuff",
        "duration": 10,
        "tickTiming": "turn_end",
        "sourceTokenId": null,
        "sourceName": null,
        "saveDc": null,
        "saveAbility": null,
        "repeatSaveTiming": null,
        "linkedConcentrationId": null,
        "spellName": "Sis Bulutu",
        "locked": false,
        "customRuleText": "Kendi saldırıları Disadvantage, gelen saldırılar Advantage alır.",
        "effects": {
          "blinded": true,
          "disadvantageOnAttacks": true,
          "grantAdvantageOnIncomingAttacks": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 3,
    "aoeShape": "sphere",
    "rangeCells": 12,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": {
      "name": "Yoğun Sis Bulutu (Fog Cloud)",
      "icon": "🌫️",
      "color": "#94a3b8",
      "radiusCells": 2,
      "duration": 3,
      "damageDice": "",
      "damageType": "cold",
      "statusPresetId": "status_blinded",
      "description": "Görüşü tamamen kapatır ve içindekileri Kör eder.",
      "theme": "ice"
    },
    "spawnTokenConfig": null,
    "description": "Yoğun bir sis bulutu oluşturarak alandaki tüm yaratıkları Kör eder (Blinded) ve görüş hattını keser.",
    "appliedConditions": [
      {
        "key": "blinded",
        "label": "Kör",
        "icon": "🙈",
        "duration": 10,
        "tickTiming": "turn_end",
        "saveAbility": null,
        "repeatSaveTiming": null
      }
    ]
  },
  {
    "id": "bg3_goodberry",
    "name": "Goodberry (Şifalı Böğürtlen (Goodberry))",
    "englishName": "Goodberry",
    "turkishName": "Şifalı Böğürtlen (Goodberry)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-goodberry-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "heal",
    "subNature": "heal",
    "actionCost": "bonus",
    "healPool": {
      "dice": {
        "d4": 4
      },
      "bonus": 0
    },
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 3,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Büyülü böğürtlenler üreterek toplamda 4d4 Can Puanı (HP) iyileştirmesi sağlar.",
    "appliedConditions": []
  },
  {
    "id": "bg3_guiding_bolt",
    "name": "Guiding Bolt (Yol Gösteren Ok)",
    "englishName": "Guiding Bolt",
    "turkishName": "Yol Gösteren Ok",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-guiding-bolt-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "radiant",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": false,
    "slotScaling": {
      "2": {
        "dicePools": {
          "phys": {
            "dice": {
              "d6": 5
            },
            "bonus": 0,
            "damageType": "radiant"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "3": {
        "dicePools": {
          "phys": {
            "dice": {
              "d6": 6
            },
            "bonus": 0,
            "damageType": "radiant"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "4": {
        "dicePools": {
          "phys": {
            "dice": {
              "d6": 7
            },
            "bonus": 0,
            "damageType": "radiant"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "5": {
        "dicePools": {
          "phys": {
            "dice": {
              "d6": 8
            },
            "bonus": 0,
            "damageType": "radiant"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "6": {
        "dicePools": {
          "phys": {
            "dice": {
              "d6": 9
            },
            "bonus": 0,
            "damageType": "radiant"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      }
    },
    "dicePools": {
      "phys": {
        "dice": {
          "d6": 4
        },
        "bonus": 0,
        "damageType": "radiant"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_guiding_bolt",
        "name": "Yol Gösteren Işık (Guiding Bolt)",
        "icon": "🌟",
        "color": "#fde047",
        "duration": 1,
        "description": "Kutsal parıltıyla işaretlenmiştir; kendisine yapılacak bir sonraki saldırı Avantajlıdır!",
        "tags": [
          "light",
          "radiant"
        ],
        "applyOn": "hit",
        "effects": {
          "grantAdvantageToAttackers": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Kutsal bir ışık okuyla 4d6 Işıltı (Radiant) hasarı verir ve hedefe yapılacak bir sonraki saldırıya Avantaj sağlar!",
    "appliedConditions": []
  },
  {
    "id": "bg3_grease",
    "name": "Grease (Kaygan Yağ (Grease))",
    "englishName": "Grease",
    "turkishName": "Kaygan Yağ (Grease)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-grease-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "DEX",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "hazard",
    "subNature": "hazard",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "bg3_spell_prone",
        "key": "prone",
        "label": "Yere Düşmüş",
        "name": "Yere Düşmüş",
        "icon": "🤸",
        "category": "debuff",
        "duration": 1,
        "tickTiming": "turn_end",
        "sourceTokenId": null,
        "sourceName": null,
        "saveDc": null,
        "saveAbility": "dex",
        "repeatSaveTiming": null,
        "linkedConcentrationId": null,
        "spellName": "Kaygan Yağ (Grease)",
        "locked": false,
        "customRuleText": "Yakın (≤1h) saldırılara Advantage, menzilli (>1h) saldırılara Disadvantage verir; kendi saldırıları Disadvantage alır. Kalkmak yarı hareket harcar.",
        "effects": {
          "prone": true,
          "meleeIncomingAdvantage": true,
          "rangedIncomingDisadvantage": true,
          "disadvantageOnAttacks": true,
          "standUpHalfMovement": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 3,
    "aoeShape": "sphere",
    "rangeCells": 12,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": {
      "surfaceType": "grease",
      "name": "Yağ Yüzeyi (Grease)",
      "icon": "🛢️",
      "color": "rgba(161, 98, 7, 0.38)",
      "radiusCells": 2,
      "duration": 10,
      "damageDice": "",
      "damageType": "none",
      "difficultTerrain": true,
      "saveAbility": "DEX",
      "saveDc": 12,
      "appliedCondition": "prone",
      "triggerMode": "on_enter_and_turn_start",
      "statusPresetId": "status_prone",
      "description": "Kaygan zemin: Zorlu arazi (2x) ve DEX kurtarma zarı (başarısızsa Prone); ateşle patlar!",
      "theme": "grease"
    },
    "spawnTokenConfig": null,
    "description": "Zemini kaygan yağla kaplar; alandakileri Yere Devirir (Prone) ve ateş büyüsü değerse patlayarak yanar!",
    "appliedConditions": [
      {
        "key": "prone",
        "label": "Yere Düşmüş",
        "icon": "🤸",
        "duration": 1,
        "tickTiming": "turn_end",
        "saveAbility": "dex",
        "repeatSaveTiming": null
      }
    ]
  },
  {
    "id": "bg3_hail_of_thorns",
    "name": "Hail of Thorns (Diken Yağmuru)",
    "englishName": "Hail of Thorns",
    "turkishName": "Diken Yağmuru",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-hail-of-thorns-icon_HmUF.avif",
    "stat": "DEX",
    "saveStat": "DEX",
    "attackType": "spell",
    "physicalDamageType": "piercing",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": false,
    "slotScaling": {
      "2": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 2
            },
            "bonus": 0,
            "damageType": "piercing"
          },
          "elem1": {
            "dice": {
              "d10": 1
            },
            "bonus": 0,
            "damageType": "piercing"
          },
          "elem2": {}
        },
        "healPool": null
      },
      "3": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 3
            },
            "bonus": 0,
            "damageType": "piercing"
          },
          "elem1": {
            "dice": {
              "d10": 1
            },
            "bonus": 0,
            "damageType": "piercing"
          },
          "elem2": {}
        },
        "healPool": null
      },
      "4": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 4
            },
            "bonus": 0,
            "damageType": "piercing"
          },
          "elem1": {
            "dice": {
              "d10": 1
            },
            "bonus": 0,
            "damageType": "piercing"
          },
          "elem2": {}
        },
        "healPool": null
      },
      "5": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 5
            },
            "bonus": 0,
            "damageType": "piercing"
          },
          "elem1": {
            "dice": {
              "d10": 1
            },
            "bonus": 0,
            "damageType": "piercing"
          },
          "elem2": {}
        },
        "healPool": null
      },
      "6": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 6
            },
            "bonus": 0,
            "damageType": "piercing"
          },
          "elem1": {
            "dice": {
              "d10": 1
            },
            "bonus": 0,
            "damageType": "piercing"
          },
          "elem2": {}
        },
        "healPool": null
      }
    },
    "dicePools": {
      "phys": {
        "dice": {
          "d8": 1
        },
        "bonus": 0,
        "damageType": "piercing"
      },
      "elem1": {
        "dice": {
          "d10": 1
        },
        "bonus": 0,
        "damageType": "piercing"
      },
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": true,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 2,
    "aoeShape": "sphere",
    "rangeCells": 12,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Havada patlayan dikenli bir ok fırlatarak hedefe silah hasarı + etrafındaki herkese 1d10 Delme hasarı verir.",
    "appliedConditions": []
  },
  {
    "id": "bg3_healing_word",
    "name": "Healing Word (Şifalı Söz)",
    "englishName": "Healing Word",
    "turkishName": "Şifalı Söz",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-healing-word-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "heal",
    "subNature": "heal",
    "actionCost": "bonus",
    "healPool": {
      "dice": {
        "d4": 1
      },
      "bonus": 3
    },
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": false,
    "slotScaling": {
      "2": {
        "dicePools": {
          "phys": {},
          "elem1": {},
          "elem2": {}
        },
        "healPool": {
          "dice": {
            "d4": 2
          },
          "bonus": 3
        }
      },
      "3": {
        "dicePools": {
          "phys": {},
          "elem1": {},
          "elem2": {}
        },
        "healPool": {
          "dice": {
            "d4": 3
          },
          "bonus": 3
        }
      },
      "4": {
        "dicePools": {
          "phys": {},
          "elem1": {},
          "elem2": {}
        },
        "healPool": {
          "dice": {
            "d4": 4
          },
          "bonus": 3
        }
      },
      "5": {
        "dicePools": {
          "phys": {},
          "elem1": {},
          "elem2": {}
        },
        "healPool": {
          "dice": {
            "d4": 5
          },
          "bonus": 3
        }
      },
      "6": {
        "dicePools": {
          "phys": {},
          "elem1": {},
          "elem2": {}
        },
        "healPool": {
          "dice": {
            "d4": 6
          },
          "bonus": 3
        }
      }
    },
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Bonus Aksiyon ile uzaktaki bir müttefiki 1d4+Bilgelik Can Puanı iyileştirir.",
    "appliedConditions": []
  },
  {
    "id": "bg3_hellish_rebuke",
    "name": "Hellish Rebuke (Cehennem Azarı (Hellish Rebuke))",
    "englishName": "Hellish Rebuke",
    "turkishName": "Cehennem Azarı (Hellish Rebuke)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-hellish-rebuke_HmUF.webp",
    "stat": "CHR",
    "saveStat": "DEX",
    "attackType": "spell",
    "physicalDamageType": "fire",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "reaction",
    "reactionKey": "hellish_rebuke",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": false,
    "slotScaling": {
      "2": {
        "dicePools": {
          "phys": {
            "dice": {
              "d10": 3
            },
            "bonus": 0,
            "damageType": "fire"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "3": {
        "dicePools": {
          "phys": {
            "dice": {
              "d10": 4
            },
            "bonus": 0,
            "damageType": "fire"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "4": {
        "dicePools": {
          "phys": {
            "dice": {
              "d10": 5
            },
            "bonus": 0,
            "damageType": "fire"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "5": {
        "dicePools": {
          "phys": {
            "dice": {
              "d10": 6
            },
            "bonus": 0,
            "damageType": "fire"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "6": {
        "dicePools": {
          "phys": {
            "dice": {
              "d10": 7
            },
            "bonus": 0,
            "damageType": "fire"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      }
    },
    "dicePools": {
      "phys": {
        "dice": {
          "d10": 2
        },
        "bonus": 0,
        "damageType": "fire"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": true,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Reaksiyon (Tepki) olarak size saldıran düşmanı cehennem alevleriyle sarar ve 2d10 Ateş hasarı verir!",
    "appliedConditions": []
  },
  {
    "id": "bg3_heroism",
    "name": "Heroism (Kahramanlık)",
    "englishName": "Heroism",
    "turkishName": "Kahramanlık",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-heroism-icon_HmUF.avif",
    "stat": "CHR",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "buff",
    "subNature": "buff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_heroism",
        "name": "Kahramanlık (Heroism)",
        "icon": "🦁",
        "color": "#f59e0b",
        "duration": 3,
        "description": "Cesaretle doludur; Korkutulamaz, uygulanınca +5 Geçici Can alır ve her tur sonunda +5 Can yeniler!",
        "tags": [
          "buff"
        ],
        "applyOn": "always",
        "effects": {
          "tempHp": 5,
          "hotHealing": {
            "min": 5,
            "max": 5
          }
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Hedefe korkusuzluk aşılar: Korkutulamaz (Immune to Frightened) ve her tur +5 Geçici Can kazanır."
  },
  {
    "id": "bg3_hex",
    "name": "Hex (Nazar / Kara Büyü (Hex))",
    "englishName": "Hex",
    "turkishName": "Nazar / Kara Büyü (Hex)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-hex-icon_HmUF.avif",
    "stat": "CHR",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "debuff",
    "subNature": "debuff",
    "actionCost": "bonus",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_hex",
        "name": "Nazar / Кара Büyü (Hex)",
        "icon": "🟣",
        "color": "#a855f7",
        "duration": 5,
        "description": "Lanetlenmiştir; her darbe aldığında fazladan +1d6 Nekrotik (Necrotic) hasar alır!",
        "tags": [
          "curse",
          "hex"
        ],
        "applyOn": "always",
        "effects": {
          "extraDamageTakenOnHit": {
            "min": 1,
            "max": 6,
            "type": "necrotic"
          }
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Hedefi lanetler; hedef her darbe aldığında fazladan +1d6 Nekrotik hasar alır ve seçilen yetenek zarlarında Dezavantaj yaşar!"
  },
  {
    "id": "bg3_hunter_s_mark",
    "name": "Hunter's Mark (Avcı İşareti)",
    "englishName": "Hunter's Mark",
    "turkishName": "Avcı İşareti",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-hunters-mark-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "debuff",
    "subNature": "debuff",
    "actionCost": "bonus",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_hunters_mark",
        "name": "Avcı İşareti (Hunter's Mark)",
        "icon": "🎯",
        "color": "#dc2626",
        "duration": 5,
        "description": "Avcı tarafından işaretlenmiştir; her darbe aldığında fazladan +1d6 Kesme/Fiziksel hasar alır!",
        "tags": [
          "mark"
        ],
        "applyOn": "always",
        "effects": {
          "extraDamageTakenOnHit": {
            "min": 1,
            "max": 6,
            "type": "slashing"
          }
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Hedefi avınız olarak işaretlersiniz; hedef her silah darbesi aldığında fazladan +1d6 Fiziksel hasar alır!"
  },
  {
    "id": "bg3_inflict_wounds",
    "name": "Inflict Wounds (Yara Aç (Inflict Wounds))",
    "englishName": "Inflict Wounds",
    "turkishName": "Yara Aç (Inflict Wounds)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-inflict-wounds-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "necrotic",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": false,
    "slotScaling": {
      "2": {
        "dicePools": {
          "phys": {
            "dice": {
              "d10": 4
            },
            "bonus": 0,
            "damageType": "necrotic"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "3": {
        "dicePools": {
          "phys": {
            "dice": {
              "d10": 5
            },
            "bonus": 0,
            "damageType": "necrotic"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "4": {
        "dicePools": {
          "phys": {
            "dice": {
              "d10": 6
            },
            "bonus": 0,
            "damageType": "necrotic"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "5": {
        "dicePools": {
          "phys": {
            "dice": {
              "d10": 7
            },
            "bonus": 0,
            "damageType": "necrotic"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "6": {
        "dicePools": {
          "phys": {
            "dice": {
              "d10": 8
            },
            "bonus": 0,
            "damageType": "necrotic"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      }
    },
    "dicePools": {
      "phys": {
        "dice": {
          "d10": 3
        },
        "bonus": 0,
        "damageType": "necrotic"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Dokunduğunuz hedefi çürütücü nekrotik enerjiyle sararak ağır 3d10 Nekrotik hasar verir!",
    "appliedConditions": []
  },
  {
    "id": "bg3_jump",
    "name": "Jump (Gelişmiş Sıçrama (Jump))",
    "englishName": "Jump",
    "turkishName": "Gelişmiş Sıçrama (Jump)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-jump-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "buff",
    "subNature": "buff",
    "actionCost": "bonus",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "bg3_spell_enhanced_leap",
        "key": "enhanced_leap",
        "label": "Güçlü Sıçrayış",
        "name": "Güçlü Sıçrayış",
        "icon": "🦘",
        "category": "buff",
        "duration": 10,
        "tickTiming": "turn_end",
        "sourceTokenId": null,
        "sourceName": null,
        "saveDc": null,
        "saveAbility": null,
        "repeatSaveTiming": null,
        "linkedConcentrationId": null,
        "spellName": "Gelişmiş Sıçrama (Jump)",
        "locked": false,
        "customRuleText": "Zıplama (Jump) mesafesini 3 katına (3x) çıkarır.",
        "effects": {
          "enhancedLeap": true,
          "jumpMultiplier": 3
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 2,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Dokunduğunuz karakterin zıplama mesafesini 3 katına (3x) çıkarır.",
    "appliedConditions": [
      {
        "key": "enhanced_leap",
        "label": "Güçlü Sıçrayış",
        "icon": "🦘",
        "duration": 10,
        "tickTiming": "turn_end",
        "saveAbility": null,
        "repeatSaveTiming": null
      }
    ]
  },
  {
    "id": "bg3_longstrider",
    "name": "Longstrider (Uzun Adım)",
    "englishName": "Longstrider",
    "turkishName": "Uzun Adım",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-longstrider-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "buff",
    "subNature": "buff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_freedom_of_movement",
        "name": "Hareket Özgürlüğü / Uçuş (Freedom of Movement / Fly / Longstrider)",
        "icon": "🪽",
        "color": "#38bdf8",
        "duration": 10,
        "description": "Zorlu araziden etkilenmez, hareket hızı artar (1.5x) ve hız/kısıtlama cezalarını yok sayar.",
        "tags": [
          "buff",
          "movement"
        ],
        "applyOn": "always",
        "effects": {
          "movementMultiplier": 1.5
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 2,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Hedefin hareket hızını savaş boyunca +3 metre (1.5x) artırır.",
    "appliedConditions": []
  },
  {
    "id": "bg3_mage_armour",
    "name": "Mage Armour (Büyücü Zırhı)",
    "englishName": "Mage Armour",
    "turkishName": "Büyücü Zırhı",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-mage-armour-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "buff",
    "subNature": "buff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_mage_armour",
        "name": "Büyücü Zırhı (Mage Armour)",
        "icon": "🧥",
        "color": "#60a5fa",
        "duration": 10,
        "description": "Koruyucu büyü enerjisiyle kaplanır; taban AC en az 13 olur ve +2 AC bonusu sağlar.",
        "tags": [
          "buff",
          "ward"
        ],
        "applyOn": "always",
        "effects": {
          "minAc": 13,
          "acBonus": 2
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Zırh giymeyen bir hedefi koruyucu büyüyle sarar; taban Zırh Sınıfı (AC) 13+DEX olur (+2 AC).",
    "appliedConditions": []
  },
  {
    "id": "bg3_magic_missile",
    "name": "Magic Missile (Büyülü Ok (Magic Missile))",
    "englishName": "Magic Missile",
    "turkishName": "Büyülü Ok (Magic Missile)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-magic-missile-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "force",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": false,
    "slotScaling": {
      "2": {
        "dicePools": {
          "phys": {
            "dice": {
              "d4": 4
            },
            "bonus": 4,
            "damageType": "force"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "3": {
        "dicePools": {
          "phys": {
            "dice": {
              "d4": 5
            },
            "bonus": 5,
            "damageType": "force"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "4": {
        "dicePools": {
          "phys": {
            "dice": {
              "d4": 6
            },
            "bonus": 6,
            "damageType": "force"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "5": {
        "dicePools": {
          "phys": {
            "dice": {
              "d4": 7
            },
            "bonus": 7,
            "damageType": "force"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "6": {
        "dicePools": {
          "phys": {
            "dice": {
              "d4": 8
            },
            "bonus": 8,
            "damageType": "force"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      }
    },
    "dicePools": {
      "phys": {
        "dice": {
          "d4": 3
        },
        "bonus": 3,
        "damageType": "force"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 3,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "ASLA ISKALAMAYAN (Otomatik İsabet) 3 adet büyülü ok fırlatır; her biri 1d4+1 (toplam 3d4+3) Kuvvet hasarı verir!",
    "appliedConditions": []
  },
  {
    "id": "bg3_protection_from_evil_and_good",
    "name": "Protection from Evil and Good (Kötülük ve İyilikten Korunma)",
    "englishName": "Protection from Evil and Good",
    "turkishName": "Kötülük ve İyilikten Korunma",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-protection-from-evil-and-good-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "buff",
    "subNature": "buff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_prot_evil_good",
        "name": "Kötülük ve İyilikten Korunma (Protection from Evil and Good)",
        "icon": "🧿",
        "color": "#60a5fa",
        "duration": 5,
        "description": "Doğaüstü varlıklara karşı korunur; kendisine yapılan saldırılar Dezavantajlıdır ve Büyülenme/Korkuya dirençlidir.",
        "tags": [
          "buff",
          "ward"
        ],
        "applyOn": "always",
        "effects": {
          "imposeDisadvantageOnAttackers": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Hedefi doğaüstü varlıklara (İblis, Melek, Peri, Elemental, Ölümsüz) karşı korur; saldırıları Dezavantajlı olur."
  },
  {
    "id": "bg3_ray_of_sickness",
    "name": "Ray of Sickness (Hastalık Işını)",
    "englishName": "Ray of Sickness",
    "turkishName": "Hastalık Işını",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-ray-of-sickness_HmUF.webp",
    "stat": "INT",
    "saveStat": "CON",
    "attackType": "spell",
    "physicalDamageType": "poison",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": false,
    "slotScaling": {
      "2": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 3
            },
            "bonus": 0,
            "damageType": "poison"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "3": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 4
            },
            "bonus": 0,
            "damageType": "poison"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "4": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 5
            },
            "bonus": 0,
            "damageType": "poison"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "5": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 6
            },
            "bonus": 0,
            "damageType": "poison"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "6": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 7
            },
            "bonus": 0,
            "damageType": "poison"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      }
    },
    "dicePools": {
      "phys": {
        "dice": {
          "d8": 2
        },
        "bonus": 0,
        "damageType": "poison"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "bg3_spell_poisoned",
        "key": "poisoned",
        "label": "Zehirlenmiş",
        "name": "Zehirlenmiş",
        "icon": "🤢",
        "category": "debuff",
        "duration": 1,
        "tickTiming": "turn_end",
        "sourceTokenId": null,
        "sourceName": null,
        "saveDc": null,
        "saveAbility": "con",
        "repeatSaveTiming": null,
        "linkedConcentrationId": null,
        "spellName": "Hastalık Işını",
        "locked": false,
        "customRuleText": "Saldırı zarlarında Disadvantage alır.",
        "effects": {
          "poisoned": true,
          "disadvantageOnAttacks": true
        }
      },
      {
        "id": "status_ray_of_sickness",
        "name": "Hastalık Işını (Ray of Sickness)",
        "icon": "🤢",
        "color": "#16a34a",
        "duration": 2,
        "description": "Zehirlenmiştir; tüm saldırı zarlarında ve yetenek kontrollerinde dezavantaj alır.",
        "tags": [
          "poison",
          "disease"
        ],
        "applyOn": "hit",
        "effects": {
          "disadvantageOnAttacks": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Yeşilimsi bir hastalık ışınıyla 2d8 Zehir hasarı verir ve hedefi 2 tur Zehirler (Poisoned).",
    "appliedConditions": [
      {
        "key": "poisoned",
        "label": "Zehirlenmiş",
        "icon": "🤢",
        "duration": 1,
        "tickTiming": "turn_end",
        "saveAbility": "con",
        "repeatSaveTiming": null
      }
    ]
  },
  {
    "id": "bg3_sanctuary",
    "name": "Sanctuary (Kutsal Sığınak (Sanctuary))",
    "englishName": "Sanctuary",
    "turkishName": "Kutsal Sığınak (Sanctuary)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-sanctuary-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "buff",
    "subNature": "buff",
    "actionCost": "bonus",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_sanctuary",
        "name": "Kutsal Sığınak (Sanctuary)",
        "icon": "🕊️",
        "color": "#e0f2fe",
        "duration": 2,
        "description": "Kutsal koruma altındadır; AC +4 artar ve rakiplerin kendisine saldırması Dezavantajlıdır.",
        "tags": [
          "buff",
          "ward"
        ],
        "applyOn": "always",
        "effects": {
          "acBonus": 4,
          "imposeDisadvantageOnAttackers": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Bir müttefiki kutsal koruma altına alır; hedef saldırmadığı sürece düşmanlar onu doğrudan hedeflemekte zorlanır (+4 AC, Dezavantaj).",
    "appliedConditions": []
  },
  {
    "id": "bg3_searing_smite",
    "name": "Searing Smite (Yakıcı İlahi Darbe (Searing Smite))",
    "englishName": "Searing Smite",
    "turkishName": "Yakıcı İlahi Darbe (Searing Smite)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-searing-smite-icon_HmUF.avif",
    "stat": "STR",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "slashing",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": true,
    "slotScaling": {
      "2": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 2
            },
            "bonus": 0,
            "damageType": "slashing"
          },
          "elem1": {
            "dice": {
              "d6": 1
            },
            "bonus": 0,
            "damageType": "fire"
          },
          "elem2": {}
        },
        "healPool": null
      },
      "3": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 3
            },
            "bonus": 0,
            "damageType": "slashing"
          },
          "elem1": {
            "dice": {
              "d6": 1
            },
            "bonus": 0,
            "damageType": "fire"
          },
          "elem2": {}
        },
        "healPool": null
      },
      "4": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 4
            },
            "bonus": 0,
            "damageType": "slashing"
          },
          "elem1": {
            "dice": {
              "d6": 1
            },
            "bonus": 0,
            "damageType": "fire"
          },
          "elem2": {}
        },
        "healPool": null
      },
      "5": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 5
            },
            "bonus": 0,
            "damageType": "slashing"
          },
          "elem1": {
            "dice": {
              "d6": 1
            },
            "bonus": 0,
            "damageType": "fire"
          },
          "elem2": {}
        },
        "healPool": null
      },
      "6": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 6
            },
            "bonus": 0,
            "damageType": "slashing"
          },
          "elem1": {
            "dice": {
              "d6": 1
            },
            "bonus": 0,
            "damageType": "fire"
          },
          "elem2": {}
        },
        "healPool": null
      }
    },
    "dicePools": {
      "phys": {
        "dice": {
          "d8": 1
        },
        "bonus": 0,
        "damageType": "slashing"
      },
      "elem1": {
        "dice": {
          "d6": 1
        },
        "bonus": 0,
        "damageType": "fire"
      },
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "bg3_spell_burning",
        "key": "burning",
        "label": "Yanıyor",
        "name": "Yanıyor",
        "icon": "🔥",
        "category": "debuff",
        "duration": 10,
        "tickTiming": "turn_start",
        "sourceTokenId": null,
        "sourceName": null,
        "saveDc": null,
        "saveAbility": "con",
        "repeatSaveTiming": "turn_end",
        "linkedConcentrationId": null,
        "spellName": "Yakıcı İlahi Darbe (Searing Smite)",
        "locked": false,
        "customRuleText": "Her tur başında 1d4 Ateş hasarı alır.",
        "effects": {
          "burning": true,
          "dotDice": "1d4",
          "dotDamage": {
            "min": 1,
            "max": 4,
            "dice": "1d4",
            "type": "fire"
          },
          "tickTiming": "turn_start"
        }
      },
      {
        "id": "status_searing_smite",
        "name": "Yakıcı Darbe (Searing Smite)",
        "icon": "🔥",
        "color": "#f97316",
        "duration": 3,
        "description": "Kutsal alevlerle sarılıdır; her tur sonunda 1d6 Ateş hasarı alır.",
        "tags": [
          "fire",
          "dot",
          "spell"
        ],
        "applyOn": "hit",
        "effects": {
          "dotDamage": {
            "min": 1,
            "max": 6,
            "type": "fire"
          }
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Silahınızı alevlerle kaplayarak fazladan 1d6 Ateş hasarı verir ve hedefi her tur 1d6 Ateş hasarı alacak şekilde tutuşturur.",
    "appliedConditions": [
      {
        "key": "burning",
        "label": "Yanıyor",
        "icon": "🔥",
        "duration": 10,
        "tickTiming": "turn_start",
        "saveAbility": "con",
        "repeatSaveTiming": "turn_end"
      }
    ]
  },
  {
    "id": "bg3_shield_of_faith",
    "name": "Shield of Faith (İnanç Kalkanı)",
    "englishName": "Shield of Faith",
    "turkishName": "İnanç Kalkanı",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-shield-of-faith-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "buff",
    "subNature": "buff",
    "actionCost": "bonus",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_shield_of_faith",
        "name": "İnanç Kalkanı (Shield of Faith)",
        "icon": "🛡️",
        "color": "#facc15",
        "duration": 5,
        "description": "Parıltılı bir inanç alanı ile korunur; Zırh Sınıfı (AC) +2 artar!",
        "tags": [
          "buff",
          "ward"
        ],
        "applyOn": "always",
        "effects": {
          "acBonus": 2
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Bir karakteri parıltılı inanç kalkanıyla çevreleyerek Zırh Sınıfını (AC) +2 artırır."
  },
  {
    "id": "bg3_sleep",
    "name": "Sleep (Uyku Büyüsü (Sleep))",
    "englishName": "Sleep",
    "turkishName": "Uyku Büyüsü (Sleep)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-sleep-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "debuff",
    "subNature": "debuff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_asleep",
        "name": "Uykuda (Sleeping / Eyebite Asleep)",
        "icon": "💤",
        "color": "#818cf8",
        "duration": 2,
        "description": "Derin uykudadır; aksiyon ve hareket yapamaz. Kendisine yapılan ilk saldırı Otomatik Kritik vurur ve hedefi uyandırır!",
        "tags": [
          "sleep",
          "charm"
        ],
        "applyOn": "always",
        "effects": {
          "noActions": true,
          "noReactions": true,
          "immobilized": true,
          "movementMultiplier": 0,
          "grantAdvantageToAttackers": true,
          "autoCritWhenHit": true,
          "breakOnDamage": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 3,
    "aoeShape": "sphere",
    "rangeCells": 12,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Hedef alandaki yaratıkları (24 HP'ye kadar) derin bir uykuya daldırır! Uykudaki hedefe yapılan ilk saldırı Otomatik Kritik vurur.",
    "appliedConditions": []
  },
  {
    "id": "bg3_speak_with_animals",
    "name": "Speak with Animals (Hayvanlarla Konuşma)",
    "englishName": "Speak with Animals",
    "turkishName": "Hayvanlarla Konuşma",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-speak-with-animals-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "utility",
    "subNature": "utility",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_social_rp",
        "name": "Sosyal & Rol Büyüsü (Social / RP)",
        "icon": "🗣️",
        "color": "#c084fc",
        "category": "buff",
        "duration": 5,
        "description": "Diyalog ve rol yapma büyüsü devrede. DM takdirinde ikna, aldatma ve diyaloglarda rol avantajı sağlar.",
        "tags": [
          "social",
          "roleplay",
          "dialogue"
        ],
        "effects": {
          "socialRpAdvantage": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Hayvanları anlama ve onlarla sözlü iletişim kurma yeteneği kazandırır. [Sosyal & Rol Büyüsü: Konuşma ve diyaloglarda rol avantajı sağlar.]",
    "appliedConditions": []
  },
  {
    "id": "bg3_tasha_s_hideous_laughter",
    "name": "Tasha's Hideous Laughter (Tasha'nın Korkunç Kahkahası)",
    "englishName": "Tasha's Hideous Laughter",
    "turkishName": "Tasha'nın Korkunç Kahkahası",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-tashas-hideous-laughter-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "WIS",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "debuff",
    "subNature": "debuff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "bg3_spell_prone",
        "key": "prone",
        "label": "Yere Düşmüş",
        "name": "Yere Düşmüş",
        "icon": "🤸",
        "category": "debuff",
        "duration": 10,
        "tickTiming": "turn_end",
        "sourceTokenId": null,
        "sourceName": null,
        "saveDc": null,
        "saveAbility": "wis",
        "repeatSaveTiming": "turn_end",
        "linkedConcentrationId": null,
        "spellName": "Tasha'nın Korkunç Kahkahası",
        "locked": false,
        "customRuleText": "Yakın (≤1h) saldırılara Advantage, menzilli (>1h) saldırılara Disadvantage verir; kendi saldırıları Disadvantage alır. Kalkmak yarı hareket harcar.",
        "effects": {
          "prone": true,
          "meleeIncomingAdvantage": true,
          "rangedIncomingDisadvantage": true,
          "disadvantageOnAttacks": true,
          "standUpHalfMovement": true
        }
      },
      {
        "id": "bg3_spell_incapacitated",
        "key": "incapacitated",
        "label": "Etkisiz",
        "name": "Etkisiz",
        "icon": "😵",
        "category": "debuff",
        "duration": 10,
        "tickTiming": "turn_end",
        "sourceTokenId": null,
        "sourceName": null,
        "saveDc": null,
        "saveAbility": "wis",
        "repeatSaveTiming": "turn_end",
        "linkedConcentrationId": null,
        "spellName": "Tasha'nın Korkunç Kahkahası",
        "locked": false,
        "customRuleText": "Action, Bonus Action ve Reaction kullanılamaz. Odaklanmayı anında bozar.",
        "effects": {
          "incapacitated": true,
          "noAction": true,
          "noBonusAction": true,
          "noReaction": true,
          "breaksConcentration": true
        }
      },
      {
        "id": "status_hideous_laughter",
        "name": "Korkunç Kahkaha (Hideous Laughter)",
        "icon": "🤣",
        "color": "#f472b6",
        "duration": 3,
        "description": "Kontrolsüzce gülerek yere yıkılır; aksiyon yapamaz, kendisine saldırılar Avantajlıdır. Hasar alırsa büyü bozulabilir.",
        "tags": [
          "charm",
          "prone"
        ],
        "applyOn": "hit",
        "effects": {
          "noActions": true,
          "immobilized": true,
          "movementMultiplier": 0,
          "grantAdvantageToAttackers": true,
          "breakOnDamage": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Hedefi kontrolsüz bir kahkaha krizine sokarak yere yıkar; 3 tur boyunca aksiyon alamaz!",
    "appliedConditions": [
      {
        "key": "prone",
        "label": "Yere Düşmüş",
        "icon": "🤸",
        "duration": 10,
        "tickTiming": "turn_end",
        "saveAbility": "wis",
        "repeatSaveTiming": "turn_end"
      },
      {
        "key": "incapacitated",
        "label": "Etkisiz",
        "icon": "😵",
        "duration": 10,
        "tickTiming": "turn_end",
        "saveAbility": "wis",
        "repeatSaveTiming": "turn_end"
      }
    ]
  },
  {
    "id": "bg3_thunderous_smite",
    "name": "Thunderous Smite (Gürleyen İlahi Darbe (Thunderous Smite))",
    "englishName": "Thunderous Smite",
    "turkishName": "Gürleyen İlahi Darbe (Thunderous Smite)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-thunderous-smite-icon_HmUF.avif",
    "stat": "STR",
    "saveStat": "STR",
    "attackType": "spell",
    "physicalDamageType": "slashing",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d8": 1
        },
        "bonus": 0,
        "damageType": "slashing"
      },
      "elem1": {
        "dice": {
          "d6": 2
        },
        "bonus": 0,
        "damageType": "thunder"
      },
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "bg3_spell_prone",
        "key": "prone",
        "label": "Yere Düşmüş",
        "name": "Yere Düşmüş",
        "icon": "🤸",
        "category": "debuff",
        "duration": 1,
        "tickTiming": "turn_end",
        "sourceTokenId": null,
        "sourceName": null,
        "saveDc": null,
        "saveAbility": "str",
        "repeatSaveTiming": null,
        "linkedConcentrationId": null,
        "spellName": "Gürleyen İlahi Darbe (Thunderous Smite)",
        "locked": false,
        "customRuleText": "Yakın (≤1h) saldırılara Advantage, menzilli (>1h) saldırılara Disadvantage verir; kendi saldırıları Disadvantage alır. Kalkmak yarı hareket harcar.",
        "effects": {
          "prone": true,
          "meleeIncomingAdvantage": true,
          "rangedIncomingDisadvantage": true,
          "disadvantageOnAttacks": true,
          "standUpHalfMovement": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 2,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Silahınız gök gürültüsüyle çarpar: +2d6 Gök Gürültüsü (Thunder) hasarı verir, hedefi 3m geriye iter ve Yere Devirir (Prone)!",
    "appliedConditions": [
      {
        "key": "prone",
        "label": "Yere Düşmüş",
        "icon": "🤸",
        "duration": 1,
        "tickTiming": "turn_end",
        "saveAbility": "str",
        "repeatSaveTiming": null
      }
    ]
  },
  {
    "id": "bg3_thunderwave",
    "name": "Thunderwave (Gök Gürültüsü Dalgası (Thunderwave))",
    "englishName": "Thunderwave",
    "turkishName": "Gök Gürültüsü Dalgası (Thunderwave)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-thunderwave-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "CON",
    "attackType": "spell",
    "physicalDamageType": "thunder",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": false,
    "slotScaling": {
      "2": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 3
            },
            "bonus": 0,
            "damageType": "thunder"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "3": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 4
            },
            "bonus": 0,
            "damageType": "thunder"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "4": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 5
            },
            "bonus": 0,
            "damageType": "thunder"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "5": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 6
            },
            "bonus": 0,
            "damageType": "thunder"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "6": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 7
            },
            "bonus": 0,
            "damageType": "thunder"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      }
    },
    "dicePools": {
      "phys": {
        "dice": {
          "d8": 2
        },
        "bonus": 0,
        "damageType": "thunder"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": true,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 3,
    "aoeShape": "cube",
    "rangeCells": 2,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 3,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Yıkıcı bir şok dalgası yayarak alandaki herkese 2d8 Gök Gürültüsü hasarı verir ve onları hızla geriye fırlatır!",
    "appliedConditions": []
  },
  {
    "id": "bg3_witch_bolt",
    "name": "Witch Bolt (Cadı Yıldırımı (Witch Bolt))",
    "englishName": "Witch Bolt",
    "turkishName": "Cadı Yıldırımı (Witch Bolt)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-witch-bolt-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "lightning",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": true,
    "slotScaling": {
      "2": {
        "dicePools": {
          "phys": {
            "dice": {
              "d12": 2
            },
            "bonus": 0,
            "damageType": "lightning"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "3": {
        "dicePools": {
          "phys": {
            "dice": {
              "d12": 3
            },
            "bonus": 0,
            "damageType": "lightning"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "4": {
        "dicePools": {
          "phys": {
            "dice": {
              "d12": 4
            },
            "bonus": 0,
            "damageType": "lightning"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "5": {
        "dicePools": {
          "phys": {
            "dice": {
              "d12": 5
            },
            "bonus": 0,
            "damageType": "lightning"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "6": {
        "dicePools": {
          "phys": {
            "dice": {
              "d12": 6
            },
            "bonus": 0,
            "damageType": "lightning"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      }
    },
    "dicePools": {
      "phys": {
        "dice": {
          "d12": 1
        },
        "bonus": 0,
        "damageType": "lightning"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_shocked",
        "name": "Elektrik Şoku (Shocked)",
        "icon": "⚡",
        "color": "#facc15",
        "duration": 2,
        "description": "Reaksiyon (Tepki) kullanamaz ve Çeviklik (DEX) zarlarında dezavantajlıdır.",
        "tags": [
          "lightning"
        ],
        "applyOn": "hit",
        "effects": {
          "noReactions": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Hedefe sürekli bir yıldırım arkı bağlayarak 1d12 Yıldırım (Lightning) hasarı verir."
  },
  {
    "id": "bg3_wrathful_smite",
    "name": "Wrathful Smite (Gazapkar İlahi Darbe (Wrathful Smite))",
    "englishName": "Wrathful Smite",
    "turkishName": "Gazapkar İlahi Darbe (Wrathful Smite)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-wrathful-smite-icon_HmUF.avif",
    "stat": "STR",
    "saveStat": "WIS",
    "attackType": "spell",
    "physicalDamageType": "slashing",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d8": 1
        },
        "bonus": 0,
        "damageType": "slashing"
      },
      "elem1": {
        "dice": {
          "d6": 1
        },
        "bonus": 0,
        "damageType": "psychic"
      },
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "bg3_spell_frightened",
        "key": "frightened",
        "label": "Korkmuş",
        "name": "Korkmuş",
        "icon": "😱",
        "category": "debuff",
        "duration": 10,
        "tickTiming": "turn_end",
        "sourceTokenId": null,
        "sourceName": null,
        "saveDc": null,
        "saveAbility": "wis",
        "repeatSaveTiming": "turn_end",
        "linkedConcentrationId": null,
        "spellName": "Gazapkar İlahi Darbe (Wrathful Smite)",
        "locked": false,
        "customRuleText": "Saldırı zarlarında Disadvantage alır.",
        "effects": {
          "frightened": true,
          "disadvantageOnAttacks": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Korkutucu bir darbeyle fazladan +1d6 Psişik hasar verir ve hedefi 2 tur boyunca Korkutur (Frightened).",
    "appliedConditions": [
      {
        "key": "frightened",
        "label": "Korkmuş",
        "icon": "😱",
        "duration": 10,
        "tickTiming": "turn_end",
        "saveAbility": "wis",
        "repeatSaveTiming": "turn_end"
      }
    ]
  },
  {
    "id": "bg3_aid",
    "name": "Aid (İlahi Yardım (Aid))",
    "englishName": "Aid",
    "turkishName": "İlahi Yardım (Aid)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-aid-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "heal",
    "subNature": "hybrid",
    "actionCost": "action",
    "healPool": {
      "dice": {},
      "bonus": 5
    },
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 2,
    "consumesSpellSlot": true,
    "baseSpellLevel": 2,
    "requiresConcentration": false,
    "slotScaling": {
      "3": {
        "dicePools": {
          "phys": {},
          "elem1": {},
          "elem2": {}
        },
        "healPool": {
          "dice": {},
          "bonus": 10
        }
      },
      "4": {
        "dicePools": {
          "phys": {},
          "elem1": {},
          "elem2": {}
        },
        "healPool": {
          "dice": {},
          "bonus": 15
        }
      },
      "5": {
        "dicePools": {
          "phys": {},
          "elem1": {},
          "elem2": {}
        },
        "healPool": {
          "dice": {},
          "bonus": 20
        }
      },
      "6": {
        "dicePools": {
          "phys": {},
          "elem1": {},
          "elem2": {}
        },
        "healPool": {
          "dice": {},
          "bonus": 25
        }
      }
    },
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_aid",
        "name": "İlahi Yardım (Aid)",
        "icon": "❤️‍🩹",
        "color": "#fb7185",
        "duration": 10,
        "description": "Maksimum Can Puanı ve mevcut Can Puanı +5 artar!",
        "tags": [
          "buff",
          "heal"
        ],
        "applyOn": "always",
        "effects": {
          "increaseMaxHp": 5,
          "tempHp": 5
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 4,
    "aoeShape": "sphere",
    "rangeCells": 9,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Alandaki tüm müttefikleri iyileştirir ve Maksimum Can Puanlarını (Max HP) +5 artırır (Üst seviye slot başına +5)!",
    "appliedConditions": []
  },
  {
    "id": "bg3_barkskin",
    "name": "Barkskin (Ağaç Kabuğu Derisi (Barkskin))",
    "englishName": "Barkskin",
    "turkishName": "Ağaç Kabuğu Derisi (Barkskin)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-barkskin-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "buff",
    "subNature": "buff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 2,
    "consumesSpellSlot": true,
    "baseSpellLevel": 2,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_barkskin",
        "name": "Ağaç Kabuğu Derisi (Barkskin)",
        "icon": "🪵",
        "color": "#854d0e",
        "duration": 5,
        "description": "Derisi sert meşe kabuğuna dönüşür; Zırh Sınıfı (AC) 16'nın altına düşemez!",
        "tags": [
          "buff",
          "nature"
        ],
        "applyOn": "always",
        "effects": {
          "minAc": 16
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Hedefin derisini sert ağaç kabuğuna dönüştürür; Zırh Sınıfı (AC) en az 16 olur!"
  },
  {
    "id": "bg3_blindness",
    "name": "Blindness (Körlük (Blindness))",
    "englishName": "Blindness",
    "turkishName": "Körlük (Blindness)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-blindness-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "CON",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "debuff",
    "subNature": "debuff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 2,
    "consumesSpellSlot": true,
    "baseSpellLevel": 2,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "bg3_spell_blinded",
        "key": "blinded",
        "label": "Kör",
        "name": "Kör",
        "icon": "🙈",
        "category": "debuff",
        "duration": 10,
        "tickTiming": "turn_end",
        "sourceTokenId": null,
        "sourceName": null,
        "saveDc": null,
        "saveAbility": "con",
        "repeatSaveTiming": "turn_end",
        "linkedConcentrationId": null,
        "spellName": "Körlük (Blindness)",
        "locked": false,
        "customRuleText": "Kendi saldırıları Disadvantage, gelen saldırılar Advantage alır.",
        "effects": {
          "blinded": true,
          "disadvantageOnAttacks": true,
          "grantAdvantageOnIncomingAttacks": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Konsantrasyon gerektirmeden hedefi Kör eder; hedefin saldırıları Dezavantajlı, ona yapılan saldırılar Avantajlı olur!",
    "appliedConditions": [
      {
        "key": "blinded",
        "label": "Kör",
        "icon": "🙈",
        "duration": 10,
        "tickTiming": "turn_end",
        "saveAbility": "con",
        "repeatSaveTiming": "turn_end"
      }
    ]
  },
  {
    "id": "bg3_blur",
    "name": "Blur (Bulanık Görünüm (Blur))",
    "englishName": "Blur",
    "turkishName": "Bulanık Görünüm (Blur)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-blur_HmUF.webp",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "buff",
    "subNature": "buff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 2,
    "consumesSpellSlot": true,
    "baseSpellLevel": 2,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_blur",
        "name": "Bulanık Görünüm (Blur)",
        "icon": "🌫️",
        "color": "#94a3b8",
        "duration": 3,
        "description": "Vücudu bulanıklaşır ve dalgalanır; kendisine yapılan tüm saldırılar Dezavantajlı (Disadvantage) olur!",
        "tags": [
          "buff",
          "illusion"
        ],
        "applyOn": "always",
        "effects": {
          "imposeDisadvantageOnAttackers": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Vücudunuzu bulanıklaştırır; size yapılan tüm saldırılar Dezavantajlı (Disadvantage) olur."
  },
  {
    "id": "bg3_branding_smite",
    "name": "Branding Smite (Damgalayıcı İlahi Darbe (Branding Smite))",
    "englishName": "Branding Smite",
    "turkishName": "Damgalayıcı İlahi Darbe (Branding Smite)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-branding-smite-icon_HmUF.avif",
    "stat": "STR",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "slashing",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 2,
    "consumesSpellSlot": true,
    "baseSpellLevel": 2,
    "requiresConcentration": false,
    "slotScaling": {
      "3": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 2
            },
            "bonus": 0,
            "damageType": "slashing"
          },
          "elem1": {
            "dice": {
              "d6": 2
            },
            "bonus": 0,
            "damageType": "radiant"
          },
          "elem2": {}
        },
        "healPool": null
      },
      "4": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 3
            },
            "bonus": 0,
            "damageType": "slashing"
          },
          "elem1": {
            "dice": {
              "d6": 2
            },
            "bonus": 0,
            "damageType": "radiant"
          },
          "elem2": {}
        },
        "healPool": null
      },
      "5": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 4
            },
            "bonus": 0,
            "damageType": "slashing"
          },
          "elem1": {
            "dice": {
              "d6": 2
            },
            "bonus": 0,
            "damageType": "radiant"
          },
          "elem2": {}
        },
        "healPool": null
      },
      "6": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 5
            },
            "bonus": 0,
            "damageType": "slashing"
          },
          "elem1": {
            "dice": {
              "d6": 2
            },
            "bonus": 0,
            "damageType": "radiant"
          },
          "elem2": {}
        },
        "healPool": null
      }
    },
    "dicePools": {
      "phys": {
        "dice": {
          "d8": 1
        },
        "bonus": 0,
        "damageType": "slashing"
      },
      "elem1": {
        "dice": {
          "d6": 2
        },
        "bonus": 0,
        "damageType": "radiant"
      },
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_branding_smite",
        "name": "Damgalayıcı Darbe (Branding Smite)",
        "icon": "🔆",
        "color": "#facc15",
        "duration": 3,
        "description": "Işıltılı bir damgayla işaretlenmiştir; görünmez olamaz ve kendisine yapılan saldırılar Avantajlıdır.",
        "tags": [
          "radiant",
          "mark"
        ],
        "applyOn": "hit",
        "effects": {
          "grantAdvantageToAttackers": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Işıltılı bir darbeyle fazladan +2d6 Işıltı (Radiant) hasarı verir ve hedefin görünmez olmasını engeller.",
    "appliedConditions": []
  },
  {
    "id": "bg3_calm_emotions",
    "name": "Calm Emotions (Duyguları Yatıştır (Calm Emotions))",
    "englishName": "Calm Emotions",
    "turkishName": "Duyguları Yatıştır (Calm Emotions)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-calm-emotions-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "utility",
    "subNature": "utility",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 2,
    "consumesSpellSlot": true,
    "baseSpellLevel": 2,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_social_rp",
        "name": "Sosyal & Rol Büyüsü (Social / RP)",
        "icon": "🗣️",
        "color": "#c084fc",
        "category": "buff",
        "duration": 5,
        "description": "Diyalog ve rol yapma büyüsü devrede. DM takdirinde ikna, aldatma ve diyaloglarda rol avantajı sağlar.",
        "tags": [
          "social",
          "roleplay",
          "dialogue"
        ],
        "effects": {
          "socialRpAdvantage": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 3,
    "aoeShape": "sphere",
    "rangeCells": 12,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [
      "charm",
      "fear",
      "madness"
    ],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Alandaki hedeflerin Büyülenme (Charmed), Korku (Frightened) ve Öfke/Delilik durumlarını anında temizler! [Sosyal & Rol Büyüsü: Konuşma ve diyaloglarda rol avantajı sağlar.]"
  },
  {
    "id": "bg3_cloud_of_daggers",
    "name": "Cloud of Daggers (Hançer Bulutu (Cloud of Daggers))",
    "englishName": "Cloud of Daggers",
    "turkishName": "Hançer Bulutu (Cloud of Daggers)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-cloud-of-daggers-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "slashing",
    "actionNature": "damage",
    "subNature": "hazard",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 2,
    "consumesSpellSlot": true,
    "baseSpellLevel": 2,
    "requiresConcentration": false,
    "slotScaling": {
      "3": {
        "dicePools": {
          "phys": {
            "dice": {
              "d4": 6
            },
            "bonus": 0,
            "damageType": "slashing"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "4": {
        "dicePools": {
          "phys": {
            "dice": {
              "d4": 8
            },
            "bonus": 0,
            "damageType": "slashing"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "5": {
        "dicePools": {
          "phys": {
            "dice": {
              "d4": 10
            },
            "bonus": 0,
            "damageType": "slashing"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "6": {
        "dicePools": {
          "phys": {
            "dice": {
              "d4": 12
            },
            "bonus": 0,
            "damageType": "slashing"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      }
    },
    "dicePools": {
      "phys": {
        "dice": {
          "d4": 4
        },
        "bonus": 0,
        "damageType": "slashing"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 2,
    "aoeShape": "sphere",
    "rangeCells": 12,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": {
      "name": "Hançer Bulutu (Cloud of Daggers)",
      "icon": "🗡️",
      "color": "#94a3b8",
      "radiusCells": 1,
      "duration": 3,
      "damageDice": "4d4",
      "damageType": "slashing",
      "statusPresetId": "status_bleeding",
      "description": "Uçuşan hançerler içindeki herkese otomatik 4d4 Kesme hasarı verir!",
      "theme": "custom"
    },
    "spawnTokenConfig": null,
    "description": "Uçuşan keskin hançerlerden oluşan bir fırtına yaratır; alandaki herkese otomatik 4d4 Kesme (Slashing) hasarı verir!",
    "appliedConditions": []
  },
  {
    "id": "bg3_crown_of_madness",
    "name": "Crown of Madness (Delilik Tacı (Crown of Madness))",
    "englishName": "Crown of Madness",
    "turkishName": "Delilik Tacı (Crown of Madness)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-crown-of-madness-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "WIS",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "debuff",
    "subNature": "debuff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 2,
    "consumesSpellSlot": true,
    "baseSpellLevel": 2,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_crown_of_madness",
        "name": "Delilik Tacı (Crown of Madness)",
        "icon": "👑",
        "color": "#e11d48",
        "duration": 3,
        "description": "Deliliğe kapılmıştır; en yakındaki yaratığa (dost/düşman) saldırmaya zorlanır.",
        "tags": [
          "charm",
          "madness"
        ],
        "applyOn": "hit",
        "effects": {
          "grantAdvantageToAttackers": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Hedefin başına dikenli bir delilik tacı geçirir; düşman kendi müttefiklerine saldırmaya başlar!"
  },
  {
    "id": "bg3_darkness",
    "name": "Darkness (Büyülü Karanlık (Darkness))",
    "englishName": "Darkness",
    "turkishName": "Büyülü Karanlık (Darkness)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-darkness-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "hazard",
    "subNature": "hazard",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 2,
    "consumesSpellSlot": true,
    "baseSpellLevel": 2,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "bg3_spell_blinded",
        "key": "blinded",
        "label": "Kör",
        "name": "Kör",
        "icon": "🙈",
        "category": "debuff",
        "duration": 10,
        "tickTiming": "turn_end",
        "sourceTokenId": null,
        "sourceName": null,
        "saveDc": null,
        "saveAbility": null,
        "repeatSaveTiming": null,
        "linkedConcentrationId": null,
        "spellName": "Büyülü Karanlık (Darkness)",
        "locked": false,
        "customRuleText": "Kendi saldırıları Disadvantage, gelen saldırılar Advantage alır.",
        "effects": {
          "blinded": true,
          "disadvantageOnAttacks": true,
          "grantAdvantageOnIncomingAttacks": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 3,
    "aoeShape": "sphere",
    "rangeCells": 12,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": {
      "name": "Büyülü Karanlık (Darkness)",
      "icon": "🌑",
      "color": "#1e1b4b",
      "radiusCells": 2,
      "duration": 3,
      "damageDice": "",
      "damageType": "necrotic",
      "statusPresetId": "status_blinded",
      "description": "İçindeki herkesi Kör eder ve dışarıdan menzilli saldırı yapılmasını engeller.",
      "theme": "darkness"
    },
    "spawnTokenConfig": null,
    "description": "Aşılmaz bir karanlık küresi oluşturarak içindeki yaratıkları Kör eder (Blinded) ve menzilli atışlardan korur.",
    "appliedConditions": [
      {
        "key": "blinded",
        "label": "Kör",
        "icon": "🙈",
        "duration": 10,
        "tickTiming": "turn_end",
        "saveAbility": null,
        "repeatSaveTiming": null
      }
    ]
  },
  {
    "id": "bg3_darkvision",
    "name": "Darkvision (Karanlık Görüşü (Darkvision))",
    "englishName": "Darkvision",
    "turkishName": "Karanlık Görüşü (Darkvision)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-darkvision-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "buff",
    "subNature": "buff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 2,
    "consumesSpellSlot": true,
    "baseSpellLevel": 2,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_true_strike",
        "name": "Kusursuz Nişan (True Strike)",
        "icon": "🎯",
        "color": "#22d3ee",
        "duration": 10,
        "description": "Hedefin zayıf noktasını görmüştür; saldırı zarlarında Avantaj (Advantage) kazanır!",
        "tags": [
          "buff"
        ],
        "applyOn": "always",
        "effects": {
          "advantageOnAttacks": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Hedefe karanlıkta 12 metreye kadar net görme ve nişan alma yeteneği kazandırır.",
    "appliedConditions": []
  },
  {
    "id": "bg3_detect_thoughts",
    "name": "Detect Thoughts (Düşünceleri Sez (Detect Thoughts))",
    "englishName": "Detect Thoughts",
    "turkishName": "Düşünceleri Sez (Detect Thoughts)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-detect-thoughts-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "utility",
    "subNature": "utility",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 2,
    "consumesSpellSlot": true,
    "baseSpellLevel": 2,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_social_rp",
        "name": "Sosyal & Rol Büyüsü (Social / RP)",
        "icon": "🗣️",
        "color": "#c084fc",
        "category": "buff",
        "duration": 5,
        "description": "Diyalog ve rol yapma büyüsü devrede. DM takdirinde ikna, aldatma ve diyaloglarda rol avantajı sağlar.",
        "tags": [
          "social",
          "roleplay",
          "dialogue"
        ],
        "effects": {
          "socialRpAdvantage": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Karşınızdaki varlıkların zihnini okuyarak niyetlerini ve zayıflıklarını öğrenirsiniz. [Sosyal & Rol Büyüsü: Konuşma ve diyaloglarda rol avantajı sağlar.]",
    "appliedConditions": []
  },
  {
    "id": "bg3_enhance_ability",
    "name": "Enhance Ability (Yetenek Güçlendirme (Enhance Ability))",
    "englishName": "Enhance Ability",
    "turkishName": "Yetenek Güçlendirme (Enhance Ability)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-enhance-ability-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "buff",
    "subNature": "buff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 2,
    "consumesSpellSlot": true,
    "baseSpellLevel": 2,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_blessed",
        "name": "Kutsanmış (Bless)",
        "icon": "🙏",
        "color": "#fde047",
        "duration": 5,
        "description": "İlahi kutsama altındadır; tüm saldırı zarlarına ve kurtarma atışlarına +1d4 bonus kazanır!",
        "tags": [
          "buff",
          "holy"
        ],
        "applyOn": "always",
        "effects": {
          "attackRollBonus": {
            "min": 1,
            "max": 4,
            "flat": 0
          }
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Hedefe Ayı Dayanıklılığı, Boğa Gücü, Kedi Zarafeti, Kartal Görkemi, Tilki Kurnazlığı veya Baykuş Bilgeliği bahşeder.",
    "appliedConditions": []
  },
  {
    "id": "bg3_enlarge_reduce",
    "name": "Enlarge/Reduce (Büyüt / Küçült (Enlarge / Reduce))",
    "englishName": "Enlarge/Reduce",
    "turkishName": "Büyüt / Küçült (Enlarge / Reduce)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-enlarge-reduce-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "CON",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "buff",
    "subNature": "buff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 2,
    "consumesSpellSlot": true,
    "baseSpellLevel": 2,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_enlarged",
        "name": "Devleşmiş (Enlarge)",
        "icon": "🦍",
        "color": "#f59e0b",
        "duration": 3,
        "description": "Boyutu iki katına çıkmıştır! Yaptığı saldırılar +1d4 ek Fiziksel hasar verir ve STR zarlarında Avantajlıdır.",
        "tags": [
          "buff",
          "transformation"
        ],
        "applyOn": "always",
        "effects": {
          "extraDamageOnHit": {
            "min": 1,
            "max": 4,
            "type": "bludgeoning"
          },
          "advantageOnAttacks": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Hedefin boyutunu iki katına çıkarır; silah saldırıları +1d4 ek hasar verir ve Güç (STR) zarlarında Avantaj kazanır!"
  },
  {
    "id": "bg3_flame_blade",
    "name": "Flame Blade (Alev Kılıcı (Flame Blade))",
    "englishName": "Flame Blade",
    "turkishName": "Alev Kılıcı (Flame Blade)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-flame-blade_HmUF.webp",
    "stat": "WIS",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "fire",
    "actionNature": "hybrid",
    "subNature": "hybrid",
    "actionCost": "bonus",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 2,
    "consumesSpellSlot": true,
    "baseSpellLevel": 2,
    "requiresConcentration": true,
    "slotScaling": {
      "3": {
        "dicePools": {
          "phys": {
            "dice": {
              "d6": 4
            },
            "bonus": 0,
            "damageType": "fire"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "4": {
        "dicePools": {
          "phys": {
            "dice": {
              "d6": 5
            },
            "bonus": 0,
            "damageType": "fire"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "5": {
        "dicePools": {
          "phys": {
            "dice": {
              "d6": 6
            },
            "bonus": 0,
            "damageType": "fire"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "6": {
        "dicePools": {
          "phys": {
            "dice": {
              "d6": 7
            },
            "bonus": 0,
            "damageType": "fire"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      }
    },
    "dicePools": {
      "phys": {
        "dice": {
          "d6": 3
        },
        "bonus": 0,
        "damageType": "fire"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_flame_blade",
        "name": "Alev Kılıcı / Shillelagh (Kuşanılmış Büyü Silahı)",
        "icon": "🔥",
        "color": "#f97316",
        "duration": 5,
        "description": "Elinde büyülü bir silah kuşanmıştır; saldırılarına +1d6 ek Ateş/Büyü hasarı ve +2 isabet ekler.",
        "tags": [
          "buff"
        ],
        "applyOn": "always",
        "effects": {
          "attackRollBonus": {
            "min": 0,
            "max": 0,
            "flat": 2
          },
          "extraDamageOnHit": {
            "min": 1,
            "max": 6,
            "type": "fire"
          }
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Elinizde yakıcı bir ateş palası çağırarak 3d6 Ateş hasarı vurur ve silahlarınızı alevle güçlendirir!"
  },
  {
    "id": "bg3_flaming_sphere",
    "name": "Flaming Sphere (Alev Küresi Çağır (Flaming Sphere))",
    "englishName": "Flaming Sphere",
    "turkishName": "Alev Küresi Çağır (Flaming Sphere)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-flaming-sphere-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "DEX",
    "attackType": "spell",
    "physicalDamageType": "fire",
    "actionNature": "summon",
    "subNature": "summon",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 2,
    "consumesSpellSlot": true,
    "baseSpellLevel": 2,
    "requiresConcentration": true,
    "slotScaling": {
      "3": {
        "dicePools": {
          "phys": {
            "dice": {
              "d6": 3
            },
            "bonus": 0,
            "damageType": "fire"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "4": {
        "dicePools": {
          "phys": {
            "dice": {
              "d6": 4
            },
            "bonus": 0,
            "damageType": "fire"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "5": {
        "dicePools": {
          "phys": {
            "dice": {
              "d6": 5
            },
            "bonus": 0,
            "damageType": "fire"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "6": {
        "dicePools": {
          "phys": {
            "dice": {
              "d6": 6
            },
            "bonus": 0,
            "damageType": "fire"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      }
    },
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "bg3_spell_burning",
        "key": "burning",
        "label": "Yanıyor",
        "name": "Yanıyor",
        "icon": "🔥",
        "category": "debuff",
        "duration": 2,
        "tickTiming": "turn_start",
        "sourceTokenId": null,
        "sourceName": null,
        "saveDc": null,
        "saveAbility": "dex",
        "repeatSaveTiming": null,
        "linkedConcentrationId": null,
        "spellName": "Alev Küresi Çağır (Flaming Sphere)",
        "locked": false,
        "customRuleText": "Her tur başında 1d4 Ateş hasarı alır.",
        "effects": {
          "burning": true,
          "dotDice": "1d4",
          "dotDamage": {
            "min": 1,
            "max": 4,
            "dice": "1d4",
            "type": "fire"
          },
          "tickTiming": "turn_start"
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": {
      "name": "Alev Küresi (Flaming Sphere)",
      "hp": 25,
      "maxHp": 25,
      "ac": 14,
      "color": "#f97316",
      "size": 1,
      "notes": "Çarptığı ve yanındaki düşmanlara 2d6 Ateş hasarı veren ateş küresi.",
      "assignedAttacks": [
        "preset_atk_longsword"
      ]
    },
    "description": "Haritaya devasa bir Alev Küresi çağırır ve yakınındaki düşmanlara anında 2d6 Ateş hasarı verir!",
    "appliedConditions": [
      {
        "key": "burning",
        "label": "Yanıyor",
        "icon": "🔥",
        "duration": 2,
        "tickTiming": "turn_start",
        "saveAbility": "dex",
        "repeatSaveTiming": null
      }
    ]
  },
  {
    "id": "bg3_heat_metal",
    "name": "Heat Metal (Metali Isıt (Heat Metal))",
    "englishName": "Heat Metal",
    "turkishName": "Metali Isıt (Heat Metal)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-heat-metal-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "CON",
    "attackType": "spell",
    "physicalDamageType": "fire",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 2,
    "consumesSpellSlot": true,
    "baseSpellLevel": 2,
    "requiresConcentration": true,
    "slotScaling": {
      "3": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 3
            },
            "bonus": 0,
            "damageType": "fire"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "4": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 4
            },
            "bonus": 0,
            "damageType": "fire"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "5": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 5
            },
            "bonus": 0,
            "damageType": "fire"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "6": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 6
            },
            "bonus": 0,
            "damageType": "fire"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      }
    },
    "dicePools": {
      "phys": {
        "dice": {
          "d8": 2
        },
        "bonus": 0,
        "damageType": "fire"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_heat_metal",
        "name": "Korlaşmış Metal (Heat Metal)",
        "icon": "♨️",
        "color": "#ea580c",
        "duration": 3,
        "description": "Üzerindeki metal korlaşmıştır! Tur sonunda 2d8 Ateş hasarı alır ve saldırılarda dezavantaj yaşar.",
        "tags": [
          "fire",
          "dot"
        ],
        "applyOn": "hit",
        "effects": {
          "dotDamage": {
            "min": 2,
            "max": 16,
            "type": "fire"
          },
          "disadvantageOnAttacks": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Hedefin metal silahını veya zırhını korlaştırır: Anında 2d8 Ateş hasarı verir, her tur yakmaya devam eder ve saldırılarına Dezavantaj verir!"
  },
  {
    "id": "bg3_hold_person",
    "name": "Hold Person (Kişiyi Sabitle / Felç Et (Hold Person))",
    "englishName": "Hold Person",
    "turkishName": "Kişiyi Sabitle / Felç Et (Hold Person)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-hold-person-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "WIS",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "debuff",
    "subNature": "debuff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 2,
    "consumesSpellSlot": true,
    "baseSpellLevel": 2,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "bg3_spell_paralyzed",
        "key": "paralyzed",
        "label": "Felçli",
        "name": "Felçli",
        "icon": "⚡",
        "category": "debuff",
        "duration": 10,
        "tickTiming": "turn_end",
        "sourceTokenId": null,
        "sourceName": null,
        "saveDc": null,
        "saveAbility": "wis",
        "repeatSaveTiming": "turn_end",
        "linkedConcentrationId": null,
        "spellName": "Kişiyi Sabitle / Felç Et (Hold Person)",
        "locked": false,
        "customRuleText": "Aksiyon/Hareket yok, STR/DEX save otomatik başarısız, gelen saldırılar Advantage ve yakın (≤1h) saldırılar otomatik Kritik İsabet (Auto-Crit). Odağı bozar.",
        "effects": {
          "paralyzed": true,
          "noAction": true,
          "noBonusAction": true,
          "noReaction": true,
          "noMovement": true,
          "immobilized": true,
          "autoFailSaves": [
            "str",
            "dex"
          ],
          "grantAdvantageOnIncomingAttacks": true,
          "meleeAutoCrit": true,
          "breaksConcentration": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "İnsansı bir düşmanı tamamen Felç eder (Paralyzed)! Hedef kıpırdayamaz ve ona yapılan saldırılar Otomatik Kritik (2x) vurur!",
    "appliedConditions": [
      {
        "key": "paralyzed",
        "label": "Felçli",
        "icon": "⚡",
        "duration": 10,
        "tickTiming": "turn_end",
        "saveAbility": "wis",
        "repeatSaveTiming": "turn_end"
      }
    ]
  },
  {
    "id": "bg3_invisibility",
    "name": "Invisibility (Görünmezlik (Invisibility))",
    "englishName": "Invisibility",
    "turkishName": "Görünmezlik (Invisibility)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-invisibility-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "buff",
    "subNature": "buff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 2,
    "consumesSpellSlot": true,
    "baseSpellLevel": 2,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "bg3_spell_invisible",
        "key": "invisible",
        "label": "Görünmez",
        "name": "Görünmez",
        "icon": "👻",
        "category": "buff",
        "duration": 10,
        "tickTiming": "turn_end",
        "sourceTokenId": null,
        "sourceName": null,
        "saveDc": null,
        "saveAbility": null,
        "repeatSaveTiming": null,
        "linkedConcentrationId": null,
        "spellName": "Görünmezlik (Invisibility)",
        "locked": false,
        "customRuleText": "Kendi saldırıları Advantage, gelen saldırılar Disadvantage alır. Saldırı/büyü yapınca otomatik kalkar.",
        "effects": {
          "invisible": true,
          "advantageOnAttacks": true,
          "grantDisadvantageOnIncomingAttacks": true,
          "clearOnOffensiveAction": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Dokunduğunuz karakteri Görünmez yapar; saldırılarında Avantaj kazanır ve rakipler onu hedeflemekte Dezavantaj yaşar.",
    "appliedConditions": [
      {
        "key": "invisible",
        "label": "Görünmez",
        "icon": "👻",
        "duration": 10,
        "tickTiming": "turn_end",
        "saveAbility": null,
        "repeatSaveTiming": null
      }
    ]
  },
  {
    "id": "bg3_lesser_restoration",
    "name": "Lesser Restoration (Küçük Yenilenme (Lesser Restoration))",
    "englishName": "Lesser Restoration",
    "turkishName": "Küçük Yenilenme (Lesser Restoration)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-lesser-restoration-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "heal",
    "subNature": "cleanse",
    "actionCost": "action",
    "healPool": {
      "dice": {
        "d4": 1
      },
      "bonus": 2
    },
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 2,
    "consumesSpellSlot": true,
    "baseSpellLevel": 2,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [
      "poison",
      "disease",
      "paralysis",
      "blindness",
      "bleed"
    ],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Hedefin üzerindeki Hastalık, Zehirlenme (Poisoned), Felç (Paralyzed), Körlük (Blinded) ve Kanama etkilerini anında temizler!",
    "appliedConditions": []
  },
  {
    "id": "bg3_magic_weapon",
    "name": "Magic Weapon (Büyülü Silah (Magic Weapon))",
    "englishName": "Magic Weapon",
    "turkishName": "Büyülü Silah (Magic Weapon)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-magic-weapon-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "buff",
    "subNature": "buff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 2,
    "consumesSpellSlot": true,
    "baseSpellLevel": 2,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_magic_weapon",
        "name": "Büyülü Silah (Magic / Elemental Weapon)",
        "icon": "🗡️",
        "color": "#38bdf8",
        "duration": 5,
        "description": "Silahı büyüyle güçlendirilmiştir; saldırı zarlarına +1 bonus ve isabette +1d4 Büyü/Elemental hasar ekler.",
        "tags": [
          "buff"
        ],
        "applyOn": "always",
        "effects": {
          "attackRollBonus": {
            "min": 0,
            "max": 0,
            "flat": 1
          },
          "extraDamageOnHit": {
            "min": 1,
            "max": 4,
            "type": "magic"
          }
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Bir silahı büyü enerjisiyle kaplayarak saldırı ve hasar zarlarına +1 (+1d4 Büyü) bonus kazandırır.",
    "appliedConditions": []
  },
  {
    "id": "bg3_melf_s_acid_arrow",
    "name": "Melf's Acid Arrow (Melf'in Asit Oku)",
    "englishName": "Melf's Acid Arrow",
    "turkishName": "Melf'in Asit Oku",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-melfs-acid-arrow_HmUF.webp",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "acid",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 2,
    "consumesSpellSlot": true,
    "baseSpellLevel": 2,
    "requiresConcentration": false,
    "slotScaling": {
      "3": {
        "dicePools": {
          "phys": {
            "dice": {
              "d4": 5
            },
            "bonus": 0,
            "damageType": "acid"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "4": {
        "dicePools": {
          "phys": {
            "dice": {
              "d4": 6
            },
            "bonus": 0,
            "damageType": "acid"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "5": {
        "dicePools": {
          "phys": {
            "dice": {
              "d4": 7
            },
            "bonus": 0,
            "damageType": "acid"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "6": {
        "dicePools": {
          "phys": {
            "dice": {
              "d4": 8
            },
            "bonus": 0,
            "damageType": "acid"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      }
    },
    "dicePools": {
      "phys": {
        "dice": {
          "d4": 4
        },
        "bonus": 0,
        "damageType": "acid"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "bg3_spell_acid",
        "key": "acid",
        "label": "Asit",
        "name": "Asit",
        "icon": "🧪",
        "category": "debuff",
        "duration": 2,
        "tickTiming": "turn_end",
        "sourceTokenId": null,
        "sourceName": null,
        "saveDc": null,
        "saveAbility": null,
        "repeatSaveTiming": null,
        "linkedConcentrationId": null,
        "spellName": "Melf'in Asit Oku",
        "locked": false,
        "customRuleText": "Efektif AC değerini -2 düşürür.",
        "effects": {
          "acid": true,
          "acBonus": -2
        }
      }
    ],
    "halfDamageOnMiss": true,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Yeşil bir asit oku fırlatarak anında 4d4 Asit hasarı verir, zemini asitle kaplar ve tur sonunda 2d4 ek Asit hasarı vurur.",
    "appliedConditions": [
      {
        "key": "acid",
        "label": "Asit",
        "icon": "🧪",
        "duration": 2,
        "tickTiming": "turn_end",
        "saveAbility": null,
        "repeatSaveTiming": null
      }
    ]
  },
  {
    "id": "bg3_mirror_image",
    "name": "Mirror Image (Ayna Görüntüsü (Mirror Image))",
    "englishName": "Mirror Image",
    "turkishName": "Ayna Görüntüsü (Mirror Image)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-mirror-image-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "buff",
    "subNature": "buff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 2,
    "consumesSpellSlot": true,
    "baseSpellLevel": 2,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_mirror_image",
        "name": "Ayna Görüntüsü (Mirror Image)",
        "icon": "👥",
        "color": "#c084fc",
        "duration": 3,
        "description": "3 adet yanılsama kopyası oluşturur; Zırh Sınıfı (AC) +6 artar ve rakiplerin isabet şansı düşer.",
        "tags": [
          "buff",
          "illusion"
        ],
        "applyOn": "always",
        "effects": {
          "acBonus": 6,
          "imposeDisadvantageOnAttackers": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Etrafınızda 3 adet yanılsama kopyası oluşturarak Zırh Sınıfınızı (AC) +6 artırır!",
    "appliedConditions": []
  },
  {
    "id": "bg3_misty_step",
    "name": "Misty Step (Sisli Adım (Misty Step - Işınlanma))",
    "englishName": "Misty Step",
    "turkishName": "Sisli Adım (Misty Step - Işınlanma)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-misty-step_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "teleport",
    "subNature": "teleport",
    "actionCost": "bonus",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 2,
    "consumesSpellSlot": true,
    "baseSpellLevel": 2,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_freedom_of_movement",
        "name": "Hareket Özgürlüğü / Uçuş (Freedom of Movement / Fly / Longstrider)",
        "icon": "🪽",
        "color": "#38bdf8",
        "duration": 1,
        "description": "Zorlu araziden etkilenmez, hareket hızı artar (1.5x) ve hız/kısıtlama cezalarını yok sayar.",
        "tags": [
          "buff",
          "movement"
        ],
        "applyOn": "always",
        "effects": {
          "movementMultiplier": 1.5
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "dash",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Bonus Aksiyon ile gümüşi bir sis bulutuna bürünerek görebildiğiniz boş bir kareye anında Işınlanırsınız (Teleport)!",
    "appliedConditions": []
  },
  {
    "id": "bg3_moonbeam",
    "name": "Moonbeam (Ay Işığı Sütunu (Moonbeam))",
    "englishName": "Moonbeam",
    "turkishName": "Ay Işığı Sütunu (Moonbeam)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-moonbeam-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "CON",
    "attackType": "spell",
    "physicalDamageType": "radiant",
    "actionNature": "damage",
    "subNature": "hazard",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 2,
    "consumesSpellSlot": true,
    "baseSpellLevel": 2,
    "requiresConcentration": true,
    "slotScaling": {
      "3": {
        "dicePools": {
          "phys": {
            "dice": {
              "d10": 3
            },
            "bonus": 0,
            "damageType": "radiant"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "4": {
        "dicePools": {
          "phys": {
            "dice": {
              "d10": 4
            },
            "bonus": 0,
            "damageType": "radiant"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "5": {
        "dicePools": {
          "phys": {
            "dice": {
              "d10": 5
            },
            "bonus": 0,
            "damageType": "radiant"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "6": {
        "dicePools": {
          "phys": {
            "dice": {
              "d10": 6
            },
            "bonus": 0,
            "damageType": "radiant"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      }
    },
    "dicePools": {
      "phys": {
        "dice": {
          "d10": 2
        },
        "bonus": 0,
        "damageType": "radiant"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": true,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 2,
    "aoeShape": "sphere",
    "rangeCells": 12,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": {
      "name": "Ay Işığı Sütunu (Moonbeam)",
      "icon": "🌙",
      "color": "#fde047",
      "radiusCells": 1,
      "duration": 4,
      "damageDice": "2d10",
      "damageType": "radiant",
      "statusPresetId": "status_guiding_bolt",
      "description": "Kutsal ay ışığı içindeki düşmanlara 2d10 Işıltı (Radiant) hasarı verir.",
      "theme": "holy"
    },
    "spawnTokenConfig": null,
    "description": "Gökten kavurucu bir ay ışığı sütunu indirerek alandakilere 2d10 Işıltı (Radiant) hasarı verir ve alanı yakmaya devam eder."
  },
  {
    "id": "bg3_pass_without_trace",
    "name": "Pass Without Trace (İz Bırakmadan Geç (Pass Without Trace))",
    "englishName": "Pass Without Trace",
    "turkishName": "İz Bırakmadan Geç (Pass Without Trace)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-pass-without-trace-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "buff",
    "subNature": "buff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 2,
    "consumesSpellSlot": true,
    "baseSpellLevel": 2,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_invisibility",
        "name": "Görünmezlik (Invisibility / Greater Invisibility)",
        "icon": "👻",
        "color": "#e2e8f0",
        "duration": 5,
        "description": "Tamamen görünmezdir! Kendi saldırıları Avantajlıdır, kendisine yapılan saldırılar Dezavantajlıdır.",
        "tags": [
          "buff",
          "illusion"
        ],
        "applyOn": "always",
        "effects": {
          "advantageOnAttacks": true,
          "imposeDisadvantageOnAttackers": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 4,
    "aoeShape": "sphere",
    "rangeCells": 1,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Sizi ve yakındaki müttefiklerinizi gölge ve sessizlik peleriniyle örterek Gizlilik (Stealth) zarlarına +10 bonus verir.",
    "appliedConditions": []
  },
  {
    "id": "bg3_phantasmal_force",
    "name": "Phantasmal Force (Hayali Kuvvet (Phantasmal Force))",
    "englishName": "Phantasmal Force",
    "turkishName": "Hayali Kuvvet (Phantasmal Force)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-phantasmal-force-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "INT",
    "attackType": "spell",
    "physicalDamageType": "psychic",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 2,
    "consumesSpellSlot": true,
    "baseSpellLevel": 2,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d6": 1
        },
        "bonus": 0,
        "damageType": "psychic"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_phantasmal_force",
        "name": "Hayali İşkence (Phantasmal Force)",
        "icon": "👁️‍🗨️",
        "color": "#c084fc",
        "duration": 4,
        "description": "Zihnindeki yanılsama nedeniyle her tur sonunda 1d6 Psişik (Psychic) hasar alır.",
        "tags": [
          "psychic",
          "illusion",
          "dot"
        ],
        "applyOn": "hit",
        "effects": {
          "dotDamage": {
            "min": 1,
            "max": 6,
            "type": "psychic"
          }
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Hedefin zihnine gerçek sanacağı bir yanılsama yerleştirerek her tur 1d6 Psişik (Psychic) hasar verir."
  },
  {
    "id": "bg3_prayer_of_healing",
    "name": "Prayer of Healing (Şifa Duası (Prayer of Healing))",
    "englishName": "Prayer of Healing",
    "turkishName": "Şifa Duası (Prayer of Healing)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-prayer-of-healing-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "heal",
    "subNature": "heal",
    "actionCost": "action",
    "healPool": {
      "dice": {
        "d8": 2
      },
      "bonus": 3
    },
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 2,
    "consumesSpellSlot": true,
    "baseSpellLevel": 2,
    "requiresConcentration": false,
    "slotScaling": {
      "3": {
        "dicePools": {
          "phys": {},
          "elem1": {},
          "elem2": {}
        },
        "healPool": {
          "dice": {
            "d8": 3
          },
          "bonus": 3
        }
      },
      "4": {
        "dicePools": {
          "phys": {},
          "elem1": {},
          "elem2": {}
        },
        "healPool": {
          "dice": {
            "d8": 4
          },
          "bonus": 3
        }
      },
      "5": {
        "dicePools": {
          "phys": {},
          "elem1": {},
          "elem2": {}
        },
        "healPool": {
          "dice": {
            "d8": 5
          },
          "bonus": 3
        }
      },
      "6": {
        "dicePools": {
          "phys": {},
          "elem1": {},
          "elem2": {}
        },
        "healPool": {
          "dice": {
            "d8": 6
          },
          "bonus": 3
        }
      }
    },
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 4,
    "aoeShape": "sphere",
    "rangeCells": 9,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Görüş alanındaki tüm müttefikleri 2d8+Bilgelik Can Puanı iyileştiren güçlü bir grup duası.",
    "appliedConditions": []
  },
  {
    "id": "bg3_protection_from_poison",
    "name": "Protection from Poison (Zehirden Korunma (Protection from Poison))",
    "englishName": "Protection from Poison",
    "turkishName": "Zehirden Korunma (Protection from Poison)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-protection-from-poison-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "cleanse",
    "subNature": "cleanse",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 2,
    "consumesSpellSlot": true,
    "baseSpellLevel": 2,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_prot_poison",
        "name": "Zehirden Korunma (Protection from Poison)",
        "icon": "🧪",
        "color": "#10b981",
        "duration": 5,
        "description": "Zehir (Poison) hasarına karşı Dirençlidir (0.5x) ve zehir etkilerinden korunur.",
        "tags": [
          "buff",
          "resistance"
        ],
        "applyOn": "always",
        "effects": {
          "res_poison": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [
      "poison"
    ],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Hedefin kanındaki tüm zehirleri anında temizler ve Zehir (Poison) hasarına karşı Direnç (0.5x) kazandırır!",
    "appliedConditions": []
  },
  {
    "id": "bg3_ray_of_enfeeblement",
    "name": "Ray of Enfeeblement (Zayıflatma Işını (Ray of Enfeeblement))",
    "englishName": "Ray of Enfeeblement",
    "turkishName": "Zayıflatma Işını (Ray of Enfeeblement)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-ray-of-enfeeblement-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "CON",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "debuff",
    "subNature": "debuff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 2,
    "consumesSpellSlot": true,
    "baseSpellLevel": 2,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_enfeebled",
        "name": "Güçten Düşmüş (Ray of Enfeeblement)",
        "icon": "🥀",
        "color": "#65a30d",
        "duration": 3,
        "description": "Kas gücü zayıflamıştır; yaptığı saldırıların verdiği hasar yarıya (0.5x) düşer!",
        "tags": [
          "necrotic",
          "debuff"
        ],
        "applyOn": "hit",
        "effects": {
          "weakenDamageMultiplier": 0.5
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Siyah bir enerji ışınıyla hedefin gücünü emer; hedefin yaptığı saldırıların verdiği hasar yarıya (0.5x) düşer!",
    "appliedConditions": []
  },
  {
    "id": "bg3_scorching_ray",
    "name": "Scorching Ray (Kavurucu Işın (Scorching Ray))",
    "englishName": "Scorching Ray",
    "turkishName": "Kavurucu Işın (Scorching Ray)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-scorching-ray-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "fire",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 2,
    "consumesSpellSlot": true,
    "baseSpellLevel": 2,
    "requiresConcentration": false,
    "slotScaling": {
      "3": {
        "dicePools": {
          "phys": {
            "dice": {
              "d6": 8
            },
            "bonus": 0,
            "damageType": "fire"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "4": {
        "dicePools": {
          "phys": {
            "dice": {
              "d6": 10
            },
            "bonus": 0,
            "damageType": "fire"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "5": {
        "dicePools": {
          "phys": {
            "dice": {
              "d6": 12
            },
            "bonus": 0,
            "damageType": "fire"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "6": {
        "dicePools": {
          "phys": {
            "dice": {
              "d6": 14
            },
            "bonus": 0,
            "damageType": "fire"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      }
    },
    "dicePools": {
      "phys": {
        "dice": {
          "d6": 6
        },
        "bonus": 0,
        "damageType": "fire"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 3,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "3 adet kavurucu ateş ışını fırlatır (her biri 2d6, toplamda 6d6 Ateş hasarı)! Tek veya birden fazla hedefe yönlendirilebilir.",
    "appliedConditions": []
  },
  {
    "id": "bg3_shatter",
    "name": "Shatter (Parçalama (Shatter))",
    "englishName": "Shatter",
    "turkishName": "Parçalama (Shatter)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-shatter-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "CON",
    "attackType": "spell",
    "physicalDamageType": "thunder",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 2,
    "consumesSpellSlot": true,
    "baseSpellLevel": 2,
    "requiresConcentration": false,
    "slotScaling": {
      "3": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 4
            },
            "bonus": 0,
            "damageType": "thunder"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "4": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 5
            },
            "bonus": 0,
            "damageType": "thunder"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "5": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 6
            },
            "bonus": 0,
            "damageType": "thunder"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "6": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 7
            },
            "bonus": 0,
            "damageType": "thunder"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      }
    },
    "dicePools": {
      "phys": {
        "dice": {
          "d8": 3
        },
        "bonus": 0,
        "damageType": "thunder"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": true,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 3,
    "aoeShape": "sphere",
    "rangeCells": 12,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Kulakları sağır eden bir çınlama patlamasıyla alandaki tüm hedeflere 3d8 Gök Gürültüsü (Thunder) hasarı verir!",
    "appliedConditions": []
  },
  {
    "id": "bg3_silence",
    "name": "Silence (Sessizlik Küresi (Silence))",
    "englishName": "Silence",
    "turkishName": "Sessizlik Küresi (Silence)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-silence-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "hazard",
    "subNature": "hazard",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 2,
    "consumesSpellSlot": true,
    "baseSpellLevel": 2,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_silenced",
        "name": "Susturulmuş (Silenced)",
        "icon": "🔇",
        "color": "#94a3b8",
        "duration": 3,
        "description": "Ses çıkaramaz ve Büyü (Spell) yapamaz! Gök Gürültüsü (Thunder) hasarına karşı Tam Bağışıktır.",
        "tags": [
          "silence"
        ],
        "applyOn": "always",
        "effects": {
          "silenced": true,
          "immune_thunder": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 3,
    "aoeShape": "sphere",
    "rangeCells": 12,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": {
      "name": "Sessizlik Küresi (Silence)",
      "icon": "🔇",
      "color": "#64748b",
      "radiusCells": 2,
      "duration": 3,
      "damageDice": "",
      "damageType": "thunder",
      "statusPresetId": "status_silenced",
      "description": "Ses geçirmeyen kubbe: İçindekiler Büyü (Spell) yapamaz ve Gök Gürültüsü hasarına bağışıktır.",
      "theme": "custom"
    },
    "spawnTokenConfig": null,
    "description": "Ses geçirmeyen bir kubbe yaratır: Alan içindeki kimse Büyü (Spell) yapamaz ve Gök Gürültüsü hasarına tam bağışık olur!",
    "appliedConditions": []
  },
  {
    "id": "bg3_spike_growth",
    "name": "Spike Growth (Dikenli Çalılar (Spike Growth))",
    "englishName": "Spike Growth",
    "turkishName": "Dikenli Çalılar (Spike Growth)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-spike-growth-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "piercing",
    "actionNature": "damage",
    "subNature": "hazard",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 2,
    "consumesSpellSlot": true,
    "baseSpellLevel": 2,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d4": 2
        },
        "bonus": 0,
        "damageType": "piercing"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 4,
    "aoeShape": "sphere",
    "rangeCells": 12,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": {
      "surfaceType": "spike_growth",
      "name": "Dikenli Çalılar (Spike Growth)",
      "icon": "🌿",
      "color": "rgba(21, 128, 61, 0.36)",
      "radiusCells": 3,
      "duration": 10,
      "damageDice": "2d4",
      "perCellDamageExpr": "2d4",
      "damageType": "piercing",
      "difficultTerrain": true,
      "triggerMode": "on_move_per_cell",
      "statusPresetId": "status_slowed",
      "description": "Zorlu arazi (2x): İçinde yürünen her 1 kare (5 ft) için 2d4 Delme hasarı verir.",
      "theme": "nature"
    },
    "spawnTokenConfig": null,
    "description": "Zemini keskin dikenlerle kaplar; alanı zorlu araziye çevirir ve içinden geçenlere 2d4 Delme (Piercing) hasarı verir."
  },
  {
    "id": "bg3_web",
    "name": "Web (Örümcek Ağı (Web))",
    "englishName": "Web",
    "turkishName": "Örümcek Ağı (Web)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-web_HmUF.webp",
    "stat": "INT",
    "saveStat": "DEX",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "hazard",
    "subNature": "hazard",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 2,
    "consumesSpellSlot": true,
    "baseSpellLevel": 2,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "bg3_spell_restrained",
        "key": "restrained",
        "label": "Kısıtlanmış",
        "name": "Kısıtlanmış",
        "icon": "🕸️",
        "category": "debuff",
        "duration": 10,
        "tickTiming": "turn_end",
        "sourceTokenId": null,
        "sourceName": null,
        "saveDc": null,
        "saveAbility": "dex",
        "repeatSaveTiming": null,
        "linkedConcentrationId": null,
        "spellName": "Örümcek Ağı (Web)",
        "locked": false,
        "customRuleText": "Hareket 0 olur. Kendi saldırıları ve DEX save zarları Disadvantage, gelen saldırılar Advantage alır.",
        "effects": {
          "restrained": true,
          "immobilized": true,
          "noMovement": true,
          "movementMultiplier": 0,
          "disadvantageOnAttacks": true,
          "grantAdvantageOnIncomingAttacks": true,
          "saveDisadvantage": [
            "dex"
          ]
        }
      },
      {
        "id": "status_webbed",
        "name": "Ağa Takılmış (Webbed / Enwebbed)",
        "icon": "🕸️",
        "color": "#d1d5db",
        "duration": 3,
        "description": "Kalın örümcek ağlarına dolanmıştır; hareket edemez, saldırıları Dezavantajlı, kendisine saldırılar Avantajlıdır.",
        "tags": [
          "restrained",
          "movement"
        ],
        "applyOn": "hit",
        "effects": {
          "immobilized": true,
          "movementMultiplier": 0,
          "disadvantageOnAttacks": true,
          "grantAdvantageToAttackers": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 3,
    "aoeShape": "sphere",
    "rangeCells": 12,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": {
      "surfaceType": "web",
      "name": "Örümcek Ağı (Web)",
      "icon": "🕸️",
      "color": "rgba(226, 232, 240, 0.28)",
      "radiusCells": 2,
      "duration": 10,
      "damageDice": "",
      "damageType": "none",
      "difficultTerrain": true,
      "saveAbility": "DEX",
      "saveDc": 12,
      "appliedCondition": "restrained",
      "triggerMode": "on_enter_and_turn_start",
      "statusPresetId": "status_webbed",
      "description": "Yapışkan ağ: Zorlu arazi (2x), DEX Save (başarısızsa Restrained) ve ateşle tutuşabilir!",
      "theme": "web"
    },
    "spawnTokenConfig": null,
    "description": "Bölgeyi kalın ve yapışkan örümcek ağlarıyla kaplayarak hedefleri sabitler (Webbed); hareket edemezler.",
    "appliedConditions": [
      {
        "key": "restrained",
        "label": "Kısıtlanmış",
        "icon": "🕸️",
        "duration": 10,
        "tickTiming": "turn_end",
        "saveAbility": "dex",
        "repeatSaveTiming": null
      }
    ]
  },
  {
    "id": "bg3_animate_dead",
    "name": "Animate Dead (Ölüleri Dirilt (Animate Dead))",
    "englishName": "Animate Dead",
    "turkishName": "Ölüleri Dirilt (Animate Dead)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-animate-dead-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "summon",
    "subNature": "summon",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 3,
    "consumesSpellSlot": true,
    "baseSpellLevel": 3,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 6,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": {
      "name": "Diriltilmiş İskelet / Zombi",
      "hp": 25,
      "maxHp": 25,
      "ac": 13,
      "color": "#4d7c0f",
      "size": 1,
      "notes": "Sizin için savaşan diriltilmiş ölümsüz hizmetkar.",
      "assignedAttacks": [
        "preset_atk_longsword"
      ]
    },
    "description": "Savaş alanında sizin emrinizde savaşacak bir İskelet veya Zombi hizmetkar diriltir!",
    "appliedConditions": []
  },
  {
    "id": "bg3_beacon_of_hope",
    "name": "Beacon of Hope (Umut Işığı (Beacon of Hope))",
    "englishName": "Beacon of Hope",
    "turkishName": "Umut Işığı (Beacon of Hope)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-beacon-of-hope-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "buff",
    "subNature": "buff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 3,
    "consumesSpellSlot": true,
    "baseSpellLevel": 3,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_beacon_of_hope",
        "name": "Umut Işığı (Beacon of Hope)",
        "icon": "🌅",
        "color": "#fde047",
        "duration": 4,
        "description": "Umut ışığıyla parlar; aldığı tüm İyileştirme (Şifa) zarları otomatik olarak MAKSİMUM değerde gelir!",
        "tags": [
          "buff",
          "heal"
        ],
        "applyOn": "always",
        "effects": {
          "maxHeal": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 4,
    "aoeShape": "sphere",
    "rangeCells": 9,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Müttefiklerinize umut aşılar: Aldıkları tüm İyileştirme (Şifa) büyüleri otomatik olarak MAKSİMUM zar değerinde iyileştirir!",
    "appliedConditions": []
  },
  {
    "id": "bg3_bestow_curse",
    "name": "Bestow Curse (Lanet Yağdır (Bestow Curse))",
    "englishName": "Bestow Curse",
    "turkishName": "Lanet Yağdır (Bestow Curse)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-bestow-curse-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "WIS",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "debuff",
    "subNature": "debuff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 3,
    "consumesSpellSlot": true,
    "baseSpellLevel": 3,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "bg3_spell_bane",
        "key": "bane",
        "label": "Lanetli",
        "name": "Lanetli",
        "icon": "💀",
        "category": "debuff",
        "duration": 10,
        "tickTiming": "turn_end",
        "sourceTokenId": null,
        "sourceName": null,
        "saveDc": null,
        "saveAbility": "wis",
        "repeatSaveTiming": null,
        "linkedConcentrationId": null,
        "spellName": "Lanet Yağdır (Bestow Curse)",
        "locked": false,
        "customRuleText": "Saldırı zarlarından ve kurtarma zarlarından -1d4 düşer.",
        "effects": {
          "bane": true,
          "attackRollDicePenalty": "1d4",
          "saveRollDicePenalty": "1d4"
        }
      },
      {
        "id": "status_bestow_curse",
        "name": "Ağır Lanet (Bestow Curse)",
        "icon": "💀",
        "color": "#7f1d1d",
        "duration": 4,
        "description": "Ağır bir lanet altındadır; saldırılarında Dezavantaj yaşar ve darbe aldığında +1d8 Nekrotik ek hasar alır.",
        "tags": [
          "curse"
        ],
        "applyOn": "hit",
        "effects": {
          "disadvantageOnAttacks": true,
          "extraDamageTakenOnHit": {
            "min": 1,
            "max": 8,
            "type": "necrotic"
          }
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Dokunduğunuz düşmana ağır bir lanet yükler: Saldırılarında Dezavantaj alır ve ona vurulan her darbe +1d8 Nekrotik ek hasar verir!",
    "appliedConditions": [
      {
        "key": "bane",
        "label": "Lanetli",
        "icon": "💀",
        "duration": 10,
        "tickTiming": "turn_end",
        "saveAbility": "wis",
        "repeatSaveTiming": null
      }
    ]
  },
  {
    "id": "bg3_call_lightning",
    "name": "Call Lightning (Yıldırım Çağır (Call Lightning))",
    "englishName": "Call Lightning",
    "turkishName": "Yıldırım Çağır (Call Lightning)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-call-lightning-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "DEX",
    "attackType": "spell",
    "physicalDamageType": "lightning",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 3,
    "consumesSpellSlot": true,
    "baseSpellLevel": 3,
    "requiresConcentration": true,
    "slotScaling": {
      "4": {
        "dicePools": {
          "phys": {
            "dice": {
              "d10": 4
            },
            "bonus": 0,
            "damageType": "lightning"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "5": {
        "dicePools": {
          "phys": {
            "dice": {
              "d10": 5
            },
            "bonus": 0,
            "damageType": "lightning"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "6": {
        "dicePools": {
          "phys": {
            "dice": {
              "d10": 6
            },
            "bonus": 0,
            "damageType": "lightning"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      }
    },
    "dicePools": {
      "phys": {
        "dice": {
          "d10": 3
        },
        "bonus": 0,
        "damageType": "lightning"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_shocked",
        "name": "Elektrik Şoku (Shocked)",
        "icon": "⚡",
        "color": "#facc15",
        "duration": 1,
        "description": "Reaksiyon (Tepki) kullanamaz ve Çeviklik (DEX) zarlarında dezavantajlıdır.",
        "tags": [
          "lightning"
        ],
        "applyOn": "hit",
        "effects": {
          "noReactions": true
        }
      }
    ],
    "halfDamageOnMiss": true,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 2,
    "aoeShape": "sphere",
    "rangeCells": 12,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Fırtına bulutlarından hedef alana yıldırım indirerek tüm düşmanlara 3d10 Yıldırım (Lightning) hasarı verir (Islak hedeflere 2x)!"
  },
  {
    "id": "bg3_counterspell",
    "name": "Counterspell (Karşı Büyü (Counterspell))",
    "englishName": "Counterspell",
    "turkishName": "Karşı Büyü (Counterspell)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-counterspell-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "cleanse",
    "subNature": "cleanse",
    "actionCost": "reaction",
    "reactionKey": "counterspell",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 3,
    "consumesSpellSlot": true,
    "baseSpellLevel": 3,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_silenced",
        "name": "Susturulmuş (Silenced)",
        "icon": "🔇",
        "color": "#94a3b8",
        "duration": 1,
        "description": "Ses çıkaramaz ve Büyü (Spell) yapamaz! Gök Gürültüsü (Thunder) hasarına karşı Tam Bağışıktır.",
        "tags": [
          "silence"
        ],
        "applyOn": "always",
        "effects": {
          "silenced": true,
          "immune_thunder": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Reaksiyon olarak rakibin yapmakta olduğu büyüyü yarıda keser ve 1 tur büyü yapmasını engeller!",
    "appliedConditions": []
  },
  {
    "id": "bg3_daylight",
    "name": "Daylight (Gün Işığı (Daylight))",
    "englishName": "Daylight",
    "turkishName": "Gün Işığı (Daylight)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-daylight-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "hazard",
    "subNature": "hazard",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 3,
    "consumesSpellSlot": true,
    "baseSpellLevel": 3,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_faerie_fire",
        "name": "Peri Ateşi (Faerie Fire)",
        "icon": "✨",
        "color": "#e879f9",
        "duration": 4,
        "description": "Renkli ışıkla çevrelenmiştir; görünmez olamaz ve kendisine yapılan tüm saldırılar Avantajlıdır!",
        "tags": [
          "light",
          "debuff"
        ],
        "applyOn": "always",
        "effects": {
          "grantAdvantageToAttackers": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 5,
    "aoeShape": "sphere",
    "rangeCells": 12,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [
      "blindness"
    ],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": {
      "name": "Gün Işığı Küresi (Daylight)",
      "icon": "☀️",
      "color": "#fde047",
      "radiusCells": 3,
      "duration": 5,
      "damageDice": "",
      "damageType": "radiant",
      "statusPresetId": "status_faerie_fire",
      "description": "Tüm büyülü karanlıkları dağıtır ve gölgedeki düşmanları açığa çıkarır.",
      "theme": "holy"
    },
    "spawnTokenConfig": null,
    "description": "Güneş kadar parlak bir ışık küresi çağırarak büyülü karanlıkları yok eder ve düşmanları açığa çıkarır.",
    "appliedConditions": []
  },
  {
    "id": "bg3_fear",
    "name": "Fear (Dehşet Sal (Fear))",
    "englishName": "Fear",
    "turkishName": "Dehşet Sal (Fear)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-fear-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "WIS",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "debuff",
    "subNature": "debuff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 3,
    "consumesSpellSlot": true,
    "baseSpellLevel": 3,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "bg3_spell_frightened",
        "key": "frightened",
        "label": "Korkmuş",
        "name": "Korkmuş",
        "icon": "😱",
        "category": "debuff",
        "duration": 10,
        "tickTiming": "turn_end",
        "sourceTokenId": null,
        "sourceName": null,
        "saveDc": null,
        "saveAbility": "wis",
        "repeatSaveTiming": "turn_end",
        "linkedConcentrationId": null,
        "spellName": "Dehşet Sal (Fear)",
        "locked": false,
        "customRuleText": "Saldırı zarlarında Disadvantage alır.",
        "effects": {
          "frightened": true,
          "disadvantageOnAttacks": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 4,
    "aoeShape": "cone",
    "rangeCells": 4,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Korkunç bir illüzyon yansıtarak koni içindeki tüm düşmanları Dehşete düşürür (Frightened); silahlarını düşürüp kaçarlar!",
    "appliedConditions": [
      {
        "key": "frightened",
        "label": "Korkmuş",
        "icon": "😱",
        "duration": 10,
        "tickTiming": "turn_end",
        "saveAbility": "wis",
        "repeatSaveTiming": "turn_end"
      }
    ]
  },
  {
    "id": "bg3_feign_death",
    "name": "Feign Death (Ölü Taklidi (Feign Death))",
    "englishName": "Feign Death",
    "turkishName": "Ölü Taklidi (Feign Death)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-feign-death-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "buff",
    "subNature": "buff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 3,
    "consumesSpellSlot": true,
    "baseSpellLevel": 3,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_petrified",
        "name": "Taşlaşmış (Flesh to Stone / Petrified)",
        "icon": "🗿",
        "color": "#78716c",
        "duration": 3,
        "description": "Taşa dönüşmüştür! Aksiyon ve hareket yapamaz, tüm hasarlara karşı Dirençlidir (0.5x), Zehir/Hastalığa bağışıktır.",
        "tags": [
          "petrification"
        ],
        "applyOn": "always",
        "effects": {
          "noActions": true,
          "noReactions": true,
          "immobilized": true,
          "movementMultiplier": 0,
          "res_all": true,
          "immune_poison": true,
          "grantAdvantageToAttackers": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Bir müttefiki koruyucu komaya sokar; tüm hasarlara karşı Dirençli (0.5x) ve zehir/hastalıklara tam bağışık olur.",
    "appliedConditions": []
  },
  {
    "id": "bg3_fireball",
    "name": "Fireball (Ateş Topu (Fireball))",
    "englishName": "Fireball",
    "turkishName": "Ateş Topu (Fireball)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-fireball_HmUF.webp",
    "stat": "INT",
    "saveStat": "DEX",
    "attackType": "spell",
    "physicalDamageType": "fire",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 3,
    "consumesSpellSlot": true,
    "baseSpellLevel": 3,
    "requiresConcentration": false,
    "slotScaling": {
      "4": {
        "dicePools": {
          "phys": {
            "dice": {
              "d6": 9
            },
            "bonus": 0,
            "damageType": "fire"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "5": {
        "dicePools": {
          "phys": {
            "dice": {
              "d6": 10
            },
            "bonus": 0,
            "damageType": "fire"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "6": {
        "dicePools": {
          "phys": {
            "dice": {
              "d6": 11
            },
            "bonus": 0,
            "damageType": "fire"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      }
    },
    "dicePools": {
      "phys": {
        "dice": {
          "d6": 8
        },
        "bonus": 0,
        "damageType": "fire"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_burning",
        "name": "Yanma (Burning)",
        "icon": "🔥",
        "color": "#ef4444",
        "duration": 2,
        "description": "Tur sonunda 1d4 Ateş (Fire) hasarı alır. Su veya Buz etkileriyle söndürülebilir.",
        "tags": [
          "fire",
          "dot"
        ],
        "applyOn": "hit",
        "effects": {
          "dotDamage": {
            "min": 1,
            "max": 4,
            "type": "fire"
          }
        }
      }
    ],
    "halfDamageOnMiss": true,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 4,
    "aoeShape": "sphere",
    "rangeCells": 12,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": {
      "surfaceType": "fire",
      "name": "Ateş Yüzeyi (Fireball)",
      "icon": "🔥",
      "color": "rgba(239, 68, 68, 0.34)",
      "radiusCells": 2,
      "duration": 2,
      "damageDice": "1d4",
      "damageType": "fire",
      "appliedCondition": "burning",
      "triggerMode": "on_enter_and_turn_start",
      "statusPresetId": "status_burning",
      "description": "Ateş Topu patlamasının zeminde bıraktığı alev yüzeyi (1d4 Ateş hasarı).",
      "theme": "fire"
    },
    "spawnTokenConfig": null,
    "description": "Parlak bir ateş çizgisi hedef noktada devasa bir patlamaya dönüşür ve alandaki herkese 8d6 Ateş (Fire) hasarı verir!",
    "appliedConditions": []
  },
  {
    "id": "bg3_fly",
    "name": "Fly (Uçuş Büyüsü (Fly))",
    "englishName": "Fly",
    "turkishName": "Uçuş Büyüsü (Fly)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-fly-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "buff",
    "subNature": "buff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 3,
    "consumesSpellSlot": true,
    "baseSpellLevel": 3,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "bg3_spell_flying",
        "key": "flying",
        "label": "Uçuyor",
        "name": "Uçuyor",
        "icon": "🪽",
        "category": "buff",
        "duration": 10,
        "tickTiming": "turn_end",
        "sourceTokenId": null,
        "sourceName": null,
        "saveDc": null,
        "saveAbility": null,
        "repeatSaveTiming": null,
        "linkedConcentrationId": null,
        "spellName": "Uçuş Büyüsü (Fly)",
        "locked": false,
        "customRuleText": "Havada uçabilir (60 ft uçuş hızı), zorlu arazi ve yer tehlikelerini yoksayar. Odak bozulursa veya felç/sersem/yere düşme alırsa yere düşer.",
        "effects": {
          "flying": true,
          "flySpeed": 60,
          "ignoreDifficultTerrain": true,
          "ignoreGroundHazards": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Dokunduğunuz karaktere 60 ft Uçuş yeteneği kazandırır ve zorlu araziyi yoksayar (Odaklanma gerekir).",
    "appliedConditions": [
      {
        "key": "flying",
        "label": "Uçuyor",
        "icon": "🪽",
        "duration": 10,
        "tickTiming": "turn_end",
        "saveAbility": null,
        "repeatSaveTiming": null
      }
    ]
  },
  {
    "id": "bg3_gaseous_form",
    "name": "Gaseous Form (Gaz Formu (Gaseous Form))",
    "englishName": "Gaseous Form",
    "turkishName": "Gaz Formu (Gaseous Form)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-gaseous-form-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "buff",
    "subNature": "buff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 3,
    "consumesSpellSlot": true,
    "baseSpellLevel": 3,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_gaseous_form",
        "name": "Gaz Formu / Rüzgar Yürüyüşü (Gaseous Form / Wind Walk)",
        "icon": "☁️",
        "color": "#cbd5e1",
        "duration": 5,
        "description": "Sis bulutuna dönüşür: Tüm hasarlara karşı Dirençlidir (0.5x), uçabilir ve kendisine saldırılar Dezavantajlıdır.",
        "tags": [
          "buff",
          "transformation"
        ],
        "applyOn": "always",
        "effects": {
          "res_all": true,
          "imposeDisadvantageOnAttackers": true,
          "movementMultiplier": 1.5
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Hedefi bir sis bulutuna dönüştürür; uçabilir, dar deliklerden geçebilir ve tüm hasarlara karşı Dirençli (0.5x) olur.",
    "appliedConditions": []
  },
  {
    "id": "bg3_glyph_of_warding",
    "name": "Glyph of Warding (Koruma Rünü (Glyph of Warding))",
    "englishName": "Glyph of Warding",
    "turkishName": "Koruma Rünü (Glyph of Warding)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-glyph-of-warding-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "DEX",
    "attackType": "spell",
    "physicalDamageType": "lightning",
    "actionNature": "damage",
    "subNature": "hazard",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 3,
    "consumesSpellSlot": true,
    "baseSpellLevel": 3,
    "requiresConcentration": false,
    "slotScaling": {
      "4": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 6
            },
            "bonus": 0,
            "damageType": "lightning"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "5": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 7
            },
            "bonus": 0,
            "damageType": "lightning"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "6": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 8
            },
            "bonus": 0,
            "damageType": "lightning"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      }
    },
    "dicePools": {
      "phys": {
        "dice": {
          "d8": 5
        },
        "bonus": 0,
        "damageType": "lightning"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": true,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 3,
    "aoeShape": "sphere",
    "rangeCells": 9,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": {
      "name": "Patlayıcı Koruma Rünü (Glyph)",
      "icon": "🔯",
      "color": "#38bdf8",
      "radiusCells": 2,
      "duration": 3,
      "damageDice": "5d8",
      "damageType": "lightning",
      "statusPresetId": "status_asleep",
      "description": "Üzerine basan düşmanlara 5d8 Elemental hasar veren veya uyutan büyülü rün.",
      "theme": "lightning"
    },
    "spawnTokenConfig": null,
    "description": "Yere güçlü bir büyülü rün çizer; tetiklendiğinde patlayarak alandaki düşmanlara 5d8 Elemental (Yıldırım/Ateş/Buz/Asit/Gök Gürültüsü) hasar verir!",
    "appliedConditions": []
  },
  {
    "id": "bg3_haste",
    "name": "Haste (Hızlandırma (Haste))",
    "englishName": "Haste",
    "turkishName": "Hızlandırma (Haste)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-haste-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "buff",
    "subNature": "buff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 3,
    "consumesSpellSlot": true,
    "baseSpellLevel": 3,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "bg3_spell_hasted",
        "key": "hasted",
        "label": "Hızlandırılmış",
        "name": "Hızlandırılmış",
        "icon": "⏩",
        "category": "buff",
        "duration": 10,
        "tickTiming": "turn_end",
        "sourceTokenId": null,
        "sourceName": null,
        "saveDc": null,
        "saveAbility": null,
        "repeatSaveTiming": null,
        "linkedConcentrationId": null,
        "spellName": "Hızlandırma (Haste)",
        "locked": false,
        "customRuleText": "+2 AC, 2x hareket mesafesi ve tur başına +1 ekstra Action verir. Odaklanma bozulursa 1 tur Bitkin (Lethargic) bırakır.",
        "effects": {
          "hasted": true,
          "acBonus": 2,
          "movementMultiplier": 2,
          "extraActionsPerTurn": 1,
          "onBreakApplyConditionKey": "lethargic",
          "onBreakApplyConditionDuration": 1
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 9,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Hedefi aşırı hızlandırır: Fazladan Aksiyon kazanır, hareket hızı 2 katına çıkar (2x), AC +2 artar ve DEX zarlarında Avantajlı olur!",
    "appliedConditions": [
      {
        "key": "hasted",
        "label": "Hızlandırılmış",
        "icon": "⏩",
        "duration": 10,
        "tickTiming": "turn_end",
        "saveAbility": null,
        "repeatSaveTiming": null
      }
    ]
  },
  {
    "id": "bg3_hunger_of_hadar",
    "name": "Hunger of Hadar (Hadar'ın Açlığı (Hunger of Hadar))",
    "englishName": "Hunger of Hadar",
    "turkishName": "Hadar'ın Açlığı (Hunger of Hadar)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-hunger-of-hadar-icon_HmUF.avif",
    "stat": "CHR",
    "saveStat": "DEX",
    "attackType": "spell",
    "physicalDamageType": "cold",
    "actionNature": "damage",
    "subNature": "hazard",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 3,
    "consumesSpellSlot": true,
    "baseSpellLevel": 3,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d6": 2
        },
        "bonus": 0,
        "damageType": "cold"
      },
      "elem1": {
        "dice": {
          "d6": 2
        },
        "bonus": 0,
        "damageType": "acid"
      },
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_blinded",
        "name": "Körlük (Blinded / Colour Spray)",
        "icon": "🙈",
        "color": "#64748b",
        "duration": 2,
        "description": "Hiçbir şey göremez! Kendi saldırıları Dezavantajlıdır, kendisine yapılan saldırılar Avantajlıdır.",
        "tags": [
          "blindness"
        ],
        "applyOn": "always",
        "effects": {
          "disadvantageOnAttacks": true,
          "grantAdvantageToAttackers": true,
          "blind": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 4,
    "aoeShape": "sphere",
    "rangeCells": 12,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": {
      "name": "Hadar'ın Açlığı (Hunger of Hadar)",
      "icon": "🕳️",
      "color": "#312e81",
      "radiusCells": 3,
      "duration": 4,
      "damageDice": "4d6",
      "damageType": "cold",
      "statusPresetId": "status_blinded",
      "description": "Yıldızlararası karanlık: İçindekileri Kör eder, yavaşlatır ve 2d6 Buz + 2d6 Asit hasarı verir!",
      "theme": "darkness"
    },
    "spawnTokenConfig": null,
    "description": "Karanlık ve dondurucu bir boşluk küresi açar: İçindeki düşmanlar Kör olur, zorlu arazide yavaşlar ve 2d6 Buz + 2d6 Asit hasarı alır!",
    "appliedConditions": []
  },
  {
    "id": "bg3_hypnotic_pattern",
    "name": "Hypnotic Pattern (Hipnotik Desen (Hypnotic Pattern))",
    "englishName": "Hypnotic Pattern",
    "turkishName": "Hipnotik Desen (Hypnotic Pattern)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-hypnotic-pattern-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "WIS",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "debuff",
    "subNature": "debuff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 3,
    "consumesSpellSlot": true,
    "baseSpellLevel": 3,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "bg3_spell_incapacitated",
        "key": "incapacitated",
        "label": "Etkisiz",
        "name": "Etkisiz",
        "icon": "😵",
        "category": "debuff",
        "duration": 10,
        "tickTiming": "turn_end",
        "sourceTokenId": null,
        "sourceName": null,
        "saveDc": null,
        "saveAbility": "wis",
        "repeatSaveTiming": null,
        "linkedConcentrationId": null,
        "spellName": "Hipnotik Desen (Hypnotic Pattern)",
        "locked": false,
        "customRuleText": "Action, Bonus Action ve Reaction kullanılamaz. Odaklanmayı anında bozar.",
        "effects": {
          "incapacitated": true,
          "noAction": true,
          "noBonusAction": true,
          "noReaction": true,
          "breaksConcentration": true
        }
      },
      {
        "id": "status_hypnotised",
        "name": "Hipnotize Olmuş (Hypnotic Pattern)",
        "icon": "🌀",
        "color": "#c084fc",
        "duration": 2,
        "description": "Büyülü desenlere kapılmıştır; hareket ve aksiyon yapamaz. Hasar aldığında hipnoz anında bozulur.",
        "tags": [
          "charm",
          "illusion"
        ],
        "applyOn": "hit",
        "effects": {
          "noActions": true,
          "noReactions": true,
          "immobilized": true,
          "movementMultiplier": 0,
          "breakOnDamage": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 4,
    "aoeShape": "sphere",
    "rangeCells": 12,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Havada dönen renkli desenlerle geniş bir alandaki tüm düşmanları Hipnotize eder; hareket ve aksiyon yapamazlar!",
    "appliedConditions": [
      {
        "key": "incapacitated",
        "label": "Etkisiz",
        "icon": "😵",
        "duration": 10,
        "tickTiming": "turn_end",
        "saveAbility": "wis",
        "repeatSaveTiming": null
      }
    ]
  },
  {
    "id": "bg3_mass_healing_word",
    "name": "Mass Healing Word (Toplu Şifalı Söz (Mass Healing Word))",
    "englishName": "Mass Healing Word",
    "turkishName": "Toplu Şifalı Söz (Mass Healing Word)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-mass-healing-word-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "heal",
    "subNature": "heal",
    "actionCost": "bonus",
    "healPool": {
      "dice": {
        "d4": 1
      },
      "bonus": 3
    },
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 3,
    "consumesSpellSlot": true,
    "baseSpellLevel": 3,
    "requiresConcentration": false,
    "slotScaling": {
      "4": {
        "dicePools": {
          "phys": {},
          "elem1": {},
          "elem2": {}
        },
        "healPool": {
          "dice": {
            "d4": 2
          },
          "bonus": 3
        }
      },
      "5": {
        "dicePools": {
          "phys": {},
          "elem1": {},
          "elem2": {}
        },
        "healPool": {
          "dice": {
            "d4": 3
          },
          "bonus": 3
        }
      },
      "6": {
        "dicePools": {
          "phys": {},
          "elem1": {},
          "elem2": {}
        },
        "healPool": {
          "dice": {
            "d4": 4
          },
          "bonus": 3
        }
      }
    },
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 5,
    "aoeShape": "sphere",
    "rangeCells": 12,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Bonus Aksiyon ile 6 müttefike kadar herkesi aynı anda 1d4+Bilgelik Can Puanı iyileştirir!",
    "appliedConditions": []
  },
  {
    "id": "bg3_plant_growth",
    "name": "Plant Growth (Bitki Büyütme (Plant Growth))",
    "englishName": "Plant Growth",
    "turkishName": "Bitki Büyütme (Plant Growth)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-plant-growth-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "hazard",
    "subNature": "hazard",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 3,
    "consumesSpellSlot": true,
    "baseSpellLevel": 3,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_slowed",
        "name": "Yavaşlatılmış (Slow)",
        "icon": "🐢",
        "color": "#6366f1",
        "duration": 4,
        "description": "Zaman algısı yavaşlamıştır; hareket hızı yarıya düşer, AC -2 azalır ve reaksiyon kullanamaz.",
        "tags": [
          "movement",
          "slow"
        ],
        "applyOn": "always",
        "effects": {
          "movementMultiplier": 0.5,
          "acBonus": -2,
          "noReactions": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 4,
    "aoeShape": "sphere",
    "rangeCells": 12,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": {
      "name": "Sık Çalılık (Plant Growth)",
      "icon": "🌿",
      "color": "#166534",
      "radiusCells": 3,
      "duration": 4,
      "damageDice": "",
      "damageType": "piercing",
      "statusPresetId": "status_slowed",
      "description": "Aşırı sık bitki örtüsü: Hareket hızını dörtte bire (0.25x) düşürür.",
      "theme": "bramble"
    },
    "spawnTokenConfig": null,
    "description": "Bölgeyi sık yabani bitkilerle kaplar; alan içindeki düşmanların hareket hızı dörtte bire düşer!",
    "appliedConditions": []
  },
  {
    "id": "bg3_protection_from_energy",
    "name": "Protection from Energy (Enerjiden Korunma (Protection from Energy))",
    "englishName": "Protection from Energy",
    "turkishName": "Enerjiden Korunma (Protection from Energy)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-protection-from-energy-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "buff",
    "subNature": "buff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 3,
    "consumesSpellSlot": true,
    "baseSpellLevel": 3,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_prot_energy",
        "name": "Enerjiden Korunma (Protection from Energy)",
        "icon": "🔰",
        "color": "#34d399",
        "duration": 5,
        "description": "Ateş, Buz, Yıldırım, Gök Gürültüsü ve Asit hasarlarına karşı Direnç (0.5x) kazanır!",
        "tags": [
          "buff",
          "resistance"
        ],
        "applyOn": "always",
        "effects": {
          "res_fire": true,
          "res_cold": true,
          "res_lightning": true,
          "res_thunder": true,
          "res_acid": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Dokunduğunuz karaktere Asit, Soğuk/Buz, Ateş, Yıldırım ve Gök Gürültüsü hasarlarına karşı Direnç (0.5x) kazandırır!",
    "appliedConditions": []
  },
  {
    "id": "bg3_remove_curse",
    "name": "Remove Curse (Laneti Kaldır (Remove Curse))",
    "englishName": "Remove Curse",
    "turkishName": "Laneti Kaldır (Remove Curse)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-remove-curse-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "cleanse",
    "subNature": "cleanse",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 3,
    "consumesSpellSlot": true,
    "baseSpellLevel": 3,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [
      "curse",
      "hex",
      "debuff"
    ],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Bir karakterin veya eşyanın üzerindeki tüm Lanetleri (Hex, Bestow Curse, Bane vb.) anında temizler!",
    "appliedConditions": []
  },
  {
    "id": "bg3_revivify",
    "name": "Revivify (Hayata Döndür (Revivify))",
    "englishName": "Revivify",
    "turkishName": "Hayata Döndür (Revivify)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-revivify-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "heal",
    "subNature": "heal",
    "actionCost": "action",
    "healPool": {
      "dice": {
        "d8": 2
      },
      "bonus": 4
    },
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 3,
    "consumesSpellSlot": true,
    "baseSpellLevel": 3,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 3,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": true,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Savaşta 0 HP'ye düşmüş / ölmüş bir müttefiki hayata döndürür ve Can Puanını yeniler!",
    "appliedConditions": []
  },
  {
    "id": "bg3_sleet_storm",
    "name": "Sleet Storm (Sulusepken Fırtınası (Sleet Storm))",
    "englishName": "Sleet Storm",
    "turkishName": "Sulusepken Fırtınası (Sleet Storm)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-sleet-storm-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "DEX",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "hazard",
    "subNature": "hazard",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 3,
    "consumesSpellSlot": true,
    "baseSpellLevel": 3,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "bg3_spell_prone",
        "key": "prone",
        "label": "Yere Düşmüş",
        "name": "Yere Düşmüş",
        "icon": "🤸",
        "category": "debuff",
        "duration": 1,
        "tickTiming": "turn_end",
        "sourceTokenId": null,
        "sourceName": null,
        "saveDc": null,
        "saveAbility": "dex",
        "repeatSaveTiming": null,
        "linkedConcentrationId": null,
        "spellName": "Sulusepken Fırtınası (Sleet Storm)",
        "locked": false,
        "customRuleText": "Yakın (≤1h) saldırılara Advantage, menzilli (>1h) saldırılara Disadvantage verir; kendi saldırıları Disadvantage alır. Kalkmak yarı hareket harcar.",
        "effects": {
          "prone": true,
          "meleeIncomingAdvantage": true,
          "rangedIncomingDisadvantage": true,
          "disadvantageOnAttacks": true,
          "standUpHalfMovement": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 5,
    "aoeShape": "sphere",
    "rangeCells": 12,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": {
      "surfaceType": "ice",
      "name": "Buz Fırtınası Yüzeyi (Sleet Storm)",
      "icon": "❄️",
      "color": "rgba(56, 189, 248, 0.30)",
      "radiusCells": 3,
      "duration": 4,
      "damageDice": "",
      "damageType": "cold",
      "difficultTerrain": true,
      "saveAbility": "DEX",
      "appliedCondition": "prone",
      "triggerMode": "on_enter_and_turn_start",
      "statusPresetId": "status_prone",
      "description": "Geniş buz yüzeyi: Zorlu arazi (2x), konsantrasyonu bozar ve DEX Save başarısızsa Yere Devirir (Prone).",
      "theme": "ice"
    },
    "spawnTokenConfig": null,
    "description": "Dondurucu yağmur ve buz fırtınası çağırarak zemini buzla kaplar, konsantrasyonları bozar ve düşmanları Yere Devirir (Prone)!",
    "appliedConditions": [
      {
        "key": "prone",
        "label": "Yere Düşmüş",
        "icon": "🤸",
        "duration": 1,
        "tickTiming": "turn_end",
        "saveAbility": "dex",
        "repeatSaveTiming": null
      }
    ]
  },
  {
    "id": "bg3_speak_with_dead",
    "name": "Speak with Dead (Ölülerle Konuşma (Speak with Dead))",
    "englishName": "Speak with Dead",
    "turkishName": "Ölülerle Konuşma (Speak with Dead)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-speak-with-dead-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "utility",
    "subNature": "utility",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 3,
    "consumesSpellSlot": true,
    "baseSpellLevel": 3,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_social_rp",
        "name": "Sosyal & Rol Büyüsü (Social / RP)",
        "icon": "🗣️",
        "color": "#c084fc",
        "category": "buff",
        "duration": 5,
        "description": "Diyalog ve rol yapma büyüsü devrede. DM takdirinde ikna, aldatma ve diyaloglarda rol avantajı sağlar.",
        "tags": [
          "social",
          "roleplay",
          "dialogue"
        ],
        "effects": {
          "socialRpAdvantage": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 6,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Bir cesedin ruhunu çağırarak ona 5 soru sormanızı sağlar. [Sosyal & Rol Büyüsü: Konuşma ve diyaloglarda rol avantajı sağlar.]",
    "appliedConditions": []
  },
  {
    "id": "bg3_spirit_guardians",
    "name": "Spirit Guardians (Ruh Muhafızları (Spirit Guardians))",
    "englishName": "Spirit Guardians",
    "turkishName": "Ruh Muhafızları (Spirit Guardians)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-spirit-guardians-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "WIS",
    "attackType": "spell",
    "physicalDamageType": "radiant",
    "actionNature": "hybrid",
    "subNature": "hybrid",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 3,
    "consumesSpellSlot": true,
    "baseSpellLevel": 3,
    "requiresConcentration": true,
    "slotScaling": {
      "4": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 4
            },
            "bonus": 0,
            "damageType": "radiant"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "5": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 5
            },
            "bonus": 0,
            "damageType": "radiant"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "6": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 6
            },
            "bonus": 0,
            "damageType": "radiant"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      }
    },
    "dicePools": {
      "phys": {
        "dice": {
          "d8": 3
        },
        "bonus": 0,
        "damageType": "radiant"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "bg3_spell_slowed",
        "key": "slowed",
        "label": "Yavaşlamış",
        "name": "Yavaşlamış",
        "icon": "🐌",
        "category": "debuff",
        "duration": 10,
        "tickTiming": "turn_end",
        "sourceTokenId": null,
        "sourceName": null,
        "saveDc": null,
        "saveAbility": "wis",
        "repeatSaveTiming": null,
        "linkedConcentrationId": null,
        "spellName": "Ruh Muhafızları (Spirit Guardians)",
        "locked": false,
        "customRuleText": "-2 AC, yarı hareket ve Reaction kullanamaz.",
        "effects": {
          "slowed": true,
          "acBonus": -2,
          "movementMultiplier": 0.5,
          "noReaction": true
        }
      },
      {
        "id": "status_spirit_guardians",
        "name": "Ruh Muhafızları Aurası (Spirit Guardians)",
        "icon": "👼",
        "color": "#fde047",
        "duration": 4,
        "description": "Etrafında koruyucu ruhlar döner; AC +2 artar ve yakın dövüşte kendisine saldıranlara 3d8 Işıltı (Radiant) hasarı vurur!",
        "tags": [
          "buff",
          "radiant"
        ],
        "applyOn": "always",
        "effects": {
          "acBonus": 2,
          "thornsDamage": {
            "min": 3,
            "max": 24,
            "type": "radiant"
          }
        }
      }
    ],
    "halfDamageOnMiss": true,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 3,
    "aoeShape": "sphere",
    "rangeCells": 3,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Etrafınızda uçuşan kutsal ruhlar çağırır: Yakındaki düşmanlara 3d8 Işıltı/Nekrotik hasar verir ve size saldıranlara misilleme yapar!",
    "appliedConditions": [
      {
        "key": "slowed",
        "label": "Yavaşlamış",
        "icon": "🐌",
        "duration": 10,
        "tickTiming": "turn_end",
        "saveAbility": "wis",
        "repeatSaveTiming": null
      }
    ]
  },
  {
    "id": "bg3_stinking_cloud",
    "name": "Stinking Cloud (Pis Kokulu Bulut (Stinking Cloud))",
    "englishName": "Stinking Cloud",
    "turkishName": "Pis Kokulu Bulut (Stinking Cloud)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-stinking-cloud-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "CON",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "hazard",
    "subNature": "hazard",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 3,
    "consumesSpellSlot": true,
    "baseSpellLevel": 3,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "bg3_spell_incapacitated",
        "key": "incapacitated",
        "label": "Etkisiz",
        "name": "Etkisiz",
        "icon": "😵",
        "category": "debuff",
        "duration": 1,
        "tickTiming": "turn_end",
        "sourceTokenId": null,
        "sourceName": null,
        "saveDc": null,
        "saveAbility": "con",
        "repeatSaveTiming": null,
        "linkedConcentrationId": null,
        "spellName": "Pis Kokulu Bulut (Stinking Cloud)",
        "locked": false,
        "customRuleText": "Action, Bonus Action ve Reaction kullanılamaz. Odaklanmayı anında bozar.",
        "effects": {
          "incapacitated": true,
          "noAction": true,
          "noBonusAction": true,
          "noReaction": true,
          "breaksConcentration": true
        }
      },
      {
        "id": "status_command_halt",
        "name": "Emir: Dur / Secde Et (Command)",
        "icon": "✋",
        "color": "#fbbf24",
        "duration": 2,
        "description": "İlahi emirle olduğu yerde durur veya yere kapanır; bu tur aksiyon yapamaz.",
        "tags": [
          "charm"
        ],
        "applyOn": "hit",
        "effects": {
          "noActions": true,
          "immobilized": true,
          "movementMultiplier": 0,
          "grantAdvantageToAttackers": true
        }
      },
      {
        "id": "status_poisoned",
        "name": "Zehirlenme (Poisoned)",
        "icon": "☠️",
        "color": "#22c55e",
        "duration": 2,
        "description": "Tur sonunda 1d4 Zehir hasarı alır; tüm saldırı zarlarında dezavantajlıdır.",
        "tags": [
          "poison",
          "dot"
        ],
        "applyOn": "hit",
        "effects": {
          "dotDamage": {
            "min": 1,
            "max": 4,
            "type": "poison"
          },
          "disadvantageOnAttacks": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 3,
    "aoeShape": "sphere",
    "rangeCells": 12,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": {
      "name": "Zehirli Gaz Bulutu (Stinking Cloud)",
      "icon": "🤢",
      "color": "#84cc16",
      "radiusCells": 2,
      "duration": 3,
      "damageDice": "1d4",
      "damageType": "poison",
      "statusPresetId": "status_poisoned",
      "description": "Mide bulandırıcı sarı gaz: İçindekilerin aksiyon almasını engeller ve zehirler.",
      "theme": "poison"
    },
    "spawnTokenConfig": null,
    "description": "Mide bulandırıcı sarı bir gaz bulutu yaratır; içindeki yaratıklar öğürerek Aksiyonlarını kaybeder ve Zehirlenir!",
    "appliedConditions": [
      {
        "key": "incapacitated",
        "label": "Etkisiz",
        "icon": "😵",
        "duration": 1,
        "tickTiming": "turn_end",
        "saveAbility": "con",
        "repeatSaveTiming": null
      }
    ]
  },
  {
    "id": "bg3_vampiric_touch",
    "name": "Vampiric Touch (Vampir Dokunuşu (Vampiric Touch))",
    "englishName": "Vampiric Touch",
    "turkishName": "Vampir Dokunuşu (Vampiric Touch)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-vampiric-touch-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "necrotic",
    "actionNature": "hybrid",
    "subNature": "hybrid",
    "actionCost": "action",
    "healPool": {
      "dice": {
        "d6": 1
      },
      "bonus": 3
    },
    "healTarget": "self",
    "lifestealPercent": 50,
    "spellLevel": 3,
    "consumesSpellSlot": true,
    "baseSpellLevel": 3,
    "requiresConcentration": true,
    "slotScaling": {
      "4": {
        "dicePools": {
          "phys": {
            "dice": {
              "d6": 4
            },
            "bonus": 0,
            "damageType": "necrotic"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": {
          "dice": {
            "d6": 1
          },
          "bonus": 3
        }
      },
      "5": {
        "dicePools": {
          "phys": {
            "dice": {
              "d6": 5
            },
            "bonus": 0,
            "damageType": "necrotic"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": {
          "dice": {
            "d6": 1
          },
          "bonus": 3
        }
      },
      "6": {
        "dicePools": {
          "phys": {
            "dice": {
              "d6": 6
            },
            "bonus": 0,
            "damageType": "necrotic"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": {
          "dice": {
            "d6": 1
          },
          "bonus": 3
        }
      }
    },
    "dicePools": {
      "phys": {
        "dice": {
          "d6": 3
        },
        "bonus": 0,
        "damageType": "necrotic"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Gölgelerle kaplı elinizle hedeften yaşam enerjisi çalarsınız: 3d6 Nekrotik hasar verir ve yarısı kadar Can yenilersiniz!"
  },
  {
    "id": "bg3_banishment",
    "name": "Banishment (Sürgün (Banishment))",
    "englishName": "Banishment",
    "turkishName": "Sürgün (Banishment)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-banishment-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "CHR",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "debuff",
    "subNature": "debuff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 4,
    "consumesSpellSlot": true,
    "baseSpellLevel": 4,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "bg3_spell_incapacitated",
        "key": "incapacitated",
        "label": "Etkisiz",
        "name": "Etkisiz",
        "icon": "😵",
        "category": "debuff",
        "duration": 10,
        "tickTiming": "turn_end",
        "sourceTokenId": null,
        "sourceName": null,
        "saveDc": null,
        "saveAbility": "cha",
        "repeatSaveTiming": null,
        "linkedConcentrationId": null,
        "spellName": "Sürgün (Banishment)",
        "locked": false,
        "customRuleText": "Action, Bonus Action ve Reaction kullanılamaz. Odaklanmayı anında bozar.",
        "effects": {
          "incapacitated": true,
          "noAction": true,
          "noBonusAction": true,
          "noReaction": true,
          "breaksConcentration": true
        }
      },
      {
        "id": "status_banished",
        "name": "Sürgün Edilmiş (Banished)",
        "icon": "🌌",
        "color": "#312e81",
        "duration": 2,
        "description": "Başka bir düzleme sürgün edilmiştir! Aksiyon alamaz ve hasar görmez.",
        "tags": [
          "banish"
        ],
        "applyOn": "hit",
        "effects": {
          "noActions": true,
          "noReactions": true,
          "immobilized": true,
          "movementMultiplier": 0,
          "shelter": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Hedefi 2 turluğuna başka bir varoluş düzlemine Sürgün eder (Banished); savaş alanından geçici olarak silinir!",
    "appliedConditions": [
      {
        "key": "incapacitated",
        "label": "Etkisiz",
        "icon": "😵",
        "duration": 10,
        "tickTiming": "turn_end",
        "saveAbility": "cha",
        "repeatSaveTiming": null
      }
    ]
  },
  {
    "id": "bg3_blight",
    "name": "Blight (Çürüme / Kurutma (Blight))",
    "englishName": "Blight",
    "turkishName": "Çürüme / Kurutma (Blight)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-blight-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "CON",
    "attackType": "spell",
    "physicalDamageType": "necrotic",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 4,
    "consumesSpellSlot": true,
    "baseSpellLevel": 4,
    "requiresConcentration": false,
    "slotScaling": {
      "5": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 9
            },
            "bonus": 0,
            "damageType": "necrotic"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "6": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 10
            },
            "bonus": 0,
            "damageType": "necrotic"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      }
    },
    "dicePools": {
      "phys": {
        "dice": {
          "d8": 8
        },
        "bonus": 0,
        "damageType": "necrotic"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": true,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 9,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Hedefin vücudundaki tüm nemi ve canlılığı çekerek korkunç 8d8 Nekrotik (Necrotic) hasar verir (Bitki yaratıklara maksimum hasar)!",
    "appliedConditions": []
  },
  {
    "id": "bg3_confusion",
    "name": "Confusion (Kafa Karışıklığı (Confusion))",
    "englishName": "Confusion",
    "turkishName": "Kafa Karışıklığı (Confusion)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-confusion-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "WIS",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "debuff",
    "subNature": "debuff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 4,
    "consumesSpellSlot": true,
    "baseSpellLevel": 4,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_confusion",
        "name": "Kafa Karışıklığı (Confusion)",
        "icon": "❓",
        "color": "#d946ef",
        "duration": 3,
        "description": "Zihni bulanmıştır; rastgele hareket eder, tepki (reaksiyon) kullanamaz.",
        "tags": [
          "charm",
          "madness"
        ],
        "applyOn": "hit",
        "effects": {
          "noReactions": true,
          "disadvantageOnAttacks": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 3,
    "aoeShape": "sphere",
    "rangeCells": 12,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Alandaki tüm düşmanların zihinlerini bulandırır; ne yapacaklarını şaşırırlar, rastgele saldırırlar ve Reaksiyon kullanamazlar."
  },
  {
    "id": "bg3_conjure_minor_elemental",
    "name": "Conjure Minor Elemental (Küçük Elemental Çağır (Conjure Minor Elemental))",
    "englishName": "Conjure Minor Elemental",
    "turkishName": "Küçük Elemental Çağır (Conjure Minor Elemental)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-conjure-minor-elemental-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "summon",
    "subNature": "summon",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 4,
    "consumesSpellSlot": true,
    "baseSpellLevel": 4,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": {
      "name": "Küçük Elemental (Azer / Buz Mefiti)",
      "hp": 36,
      "maxHp": 36,
      "ac": 15,
      "color": "#06b6d4",
      "size": 1,
      "notes": "Ateş çekici kullanan Azer veya Buz/Çamur Mefitleri.",
      "assignedAttacks": [
        "preset_atk_longsword"
      ]
    },
    "description": "Sizin için savaşacak bir Azer veya bir çift Buz/Çamur Mefiti (Minor Elemental) çağırır!",
    "appliedConditions": []
  },
  {
    "id": "bg3_conjure_minor_elemental_azer",
    "name": "Conjure Minor Elemental: Azer (Küçük Elemental Çağır: Azer)",
    "englishName": "Conjure Minor Elemental: Azer",
    "turkishName": "Küçük Elemental Çağır: Azer",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-conjure-minor-elemental-azer-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "summon",
    "subNature": "summon",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 4,
    "consumesSpellSlot": true,
    "baseSpellLevel": 4,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": {
      "name": "Azer (Ateş Cücesi Elemental)",
      "hp": 39,
      "maxHp": 39,
      "ac": 17,
      "color": "#f97316",
      "size": 1,
      "notes": "Kızgın savaş çekici kullanan ve ateş hasarı vuran Azer.",
      "assignedAttacks": [
        "preset_atk_warhammer",
        "atk_preset_flame_sword"
      ]
    },
    "description": "Alevler içindeki savaş çekiciyle dövüşen dayanıklı bir Azer (39 HP, 17 AC) elementali çağırır!",
    "appliedConditions": []
  },
  {
    "id": "bg3_conjure_minor_elemental_ice_mephits",
    "name": "Conjure Minor Elemental: Ice Mephits (Küçük Elemental Çağır: Buz Mefitleri)",
    "englishName": "Conjure Minor Elemental: Ice Mephits",
    "turkishName": "Küçük Elemental Çağır: Buz Mefitleri",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-conjure-minor-elemental-ice-mephits-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "summon",
    "subNature": "summon",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 4,
    "consumesSpellSlot": true,
    "baseSpellLevel": 4,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": {
      "name": "Buz Mefiti Çifti (Ice Mephits)",
      "hp": 22,
      "maxHp": 22,
      "ac": 12,
      "color": "#38bdf8",
      "size": 1,
      "notes": "Uçabilen, Buz oku atan ve öldüğünde buz patlaması yapan mefitler.",
      "assignedAttacks": [
        "preset_atk_dagger",
        "bg3_ray_of_frost"
      ]
    },
    "description": "Uçabilen, Chromatic Orb (Buz) atan ve öldüklerinde patlayarak buz hasarı veren Buz Mefitleri çağırır!",
    "appliedConditions": []
  },
  {
    "id": "bg3_conjure_minor_elemental_mud_mephits",
    "name": "Conjure Minor Elemental: Mud Mephits (Küçük Elemental Çağır: Çamur Mefitleri)",
    "englishName": "Conjure Minor Elemental: Mud Mephits",
    "turkishName": "Küçük Elemental Çağır: Çamur Mefitleri",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-conjure-minor-elemental-mud-mephits-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "summon",
    "subNature": "summon",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 4,
    "consumesSpellSlot": true,
    "baseSpellLevel": 4,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": {
      "name": "Çamur Mefiti Çifti (Mud Mephits)",
      "hp": 26,
      "maxHp": 26,
      "ac": 12,
      "color": "#854d0e",
      "size": 1,
      "notes": "Düşmanları çamurla yavaşlatan uçan mefitler.",
      "assignedAttacks": [
        "preset_atk_dagger",
        "bg3_grease"
      ]
    },
    "description": "Düşmanlara çamur fırlatarak onları yavaşlatan ve kör eden Çamur Mefitleri çağırır!",
    "appliedConditions": []
  },
  {
    "id": "bg3_conjure_woodland_being",
    "name": "Conjure Woodland Being (Orman Ruhu Çağır: Dryad (Conjure Woodland Being))",
    "englishName": "Conjure Woodland Being",
    "turkishName": "Orman Ruhu Çağır: Dryad (Conjure Woodland Being)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-conjure-woodland-being-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "summon",
    "subNature": "summon",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 4,
    "consumesSpellSlot": true,
    "baseSpellLevel": 4,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": {
      "name": "Orman Perisi Dryad (Woodland Being)",
      "hp": 38,
      "maxHp": 38,
      "ac": 14,
      "color": "#22c55e",
      "size": 1,
      "notes": "Doğa büyüleri yapan, sarmaşık çağıran ve müttefikleri güçlendiren Dryad.",
      "assignedAttacks": [
        "preset_atk_longsword"
      ]
    },
    "description": "Sizinle birlikte savaşacak, düşmanları sarmaşıkla sabitleyen ve doğa büyüleri kullanan bir Dryad (Orman Perisi) çağırır!",
    "appliedConditions": []
  },
  {
    "id": "bg3_death_ward",
    "name": "Death Ward (Ölüm Koruması (Death Ward))",
    "englishName": "Death Ward",
    "turkishName": "Ölüm Koruması (Death Ward)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-death-ward-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "buff",
    "subNature": "buff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 4,
    "consumesSpellSlot": true,
    "baseSpellLevel": 4,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_death_ward",
        "name": "Ölüm Koruması (Death Ward)",
        "icon": "👼",
        "color": "#fef08a",
        "duration": 10,
        "description": "Ölümcül bir darbe alıp 0 HP'ye düşecekken ölmez, 1 HP ile hayatta kalır ve koruma tüketilir!",
        "tags": [
          "buff",
          "ward"
        ],
        "applyOn": "always",
        "effects": {
          "deathWard": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Hedefi ölüme karşı kutsar: Hedef 0 HP'ye düşecek ölümcül bir hasar aldığında ölmez, otomatik olarak 1 HP ile hayatta kalır!",
    "appliedConditions": []
  },
  {
    "id": "bg3_dimension_door",
    "name": "Dimension Door (Boyut Kapısı (Dimension Door - Uzun Işınlanma))",
    "englishName": "Dimension Door",
    "turkishName": "Boyut Kapısı (Dimension Door - Uzun Işınlanma)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-dimension-door-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "teleport",
    "subNature": "teleport",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 4,
    "consumesSpellSlot": true,
    "baseSpellLevel": 4,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_freedom_of_movement",
        "name": "Hareket Özgürlüğü / Uçuş (Freedom of Movement / Fly / Longstrider)",
        "icon": "🪽",
        "color": "#38bdf8",
        "duration": 1,
        "description": "Zorlu araziden etkilenmez, hareket hızı artar (1.5x) ve hız/kısıtlama cezalarını yok sayar.",
        "tags": [
          "buff",
          "movement"
        ],
        "applyOn": "always",
        "effects": {
          "movementMultiplier": 1.5
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 16,
    "deliveryType": "dash",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Boyutlar arası bir kapı açarak kendinizi ve yanınızdaki bir müttefiki haritanın uzak bir noktasına anında Işınlarsınız!",
    "appliedConditions": []
  },
  {
    "id": "bg3_dominate_beast",
    "name": "Dominate Beast (Canavara Hükmet (Dominate Beast))",
    "englishName": "Dominate Beast",
    "turkishName": "Canavara Hükmet (Dominate Beast)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-dominate-beast-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "WIS",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "debuff",
    "subNature": "debuff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 4,
    "consumesSpellSlot": true,
    "baseSpellLevel": 4,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_charmed",
        "name": "Büyülenmiş / Dost (Charmed / Dominate)",
        "icon": "💘",
        "color": "#f43f5e",
        "duration": 4,
        "description": "Zihni büyülenmiştir; büyüyü yapana saldıramaz. Hasar alırsa etki kırılabilir.",
        "tags": [
          "charm"
        ],
        "applyOn": "hit",
        "effects": {
          "breakOnDamage": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Bir canavarın zihnini ele geçirerek sizin müttefikiniz olarak düşmanlarınıza saldırmasını sağlarsınız!"
  },
  {
    "id": "bg3_evard_s_black_tentacles",
    "name": "Evard's Black Tentacles (Evard'ın Kara Dokunaçları (Evard's Black Tentacles))",
    "englishName": "Evard's Black Tentacles",
    "turkishName": "Evard'ın Kara Dokunaçları (Evard's Black Tentacles)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-evards-black-tentacles-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "STR",
    "attackType": "spell",
    "physicalDamageType": "bludgeoning",
    "actionNature": "damage",
    "subNature": "hazard",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 4,
    "consumesSpellSlot": true,
    "baseSpellLevel": 4,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d6": 3
        },
        "bonus": 0,
        "damageType": "bludgeoning"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "bg3_spell_restrained",
        "key": "restrained",
        "label": "Kısıtlanmış",
        "name": "Kısıtlanmış",
        "icon": "🕸️",
        "category": "debuff",
        "duration": 10,
        "tickTiming": "turn_end",
        "sourceTokenId": null,
        "sourceName": null,
        "saveDc": null,
        "saveAbility": "dex",
        "repeatSaveTiming": null,
        "linkedConcentrationId": null,
        "spellName": "Evard'ın Kara Dokunaçları (Evard's Black Tentacles)",
        "locked": false,
        "customRuleText": "Hareket 0 olur. Kendi saldırıları ve DEX save zarları Disadvantage, gelen saldırılar Advantage alır.",
        "effects": {
          "restrained": true,
          "immobilized": true,
          "noMovement": true,
          "movementMultiplier": 0,
          "disadvantageOnAttacks": true,
          "grantAdvantageOnIncomingAttacks": true,
          "saveDisadvantage": [
            "dex"
          ]
        }
      },
      {
        "id": "status_evards_tentacles",
        "name": "Kara Dokunaçlar (Evard's Black Tentacles)",
        "icon": "🦑",
        "color": "#4c1d95",
        "duration": 3,
        "description": "Karanlık dokunaçlar tarafından sıkıştırılmıştır; hareket edemez ve tur sonunda 3d6 Ezme hasarı alır.",
        "tags": [
          "restrained",
          "movement",
          "dot"
        ],
        "applyOn": "hit",
        "effects": {
          "immobilized": true,
          "movementMultiplier": 0,
          "dotDamage": {
            "min": 3,
            "max": 18,
            "type": "bludgeoning"
          },
          "disadvantageOnAttacks": true,
          "grantAdvantageToAttackers": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 4,
    "aoeShape": "sphere",
    "rangeCells": 12,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": {
      "name": "Kara Dokunaçlar Alanı (Black Tentacles)",
      "icon": "🦑",
      "color": "#4c1d95",
      "radiusCells": 3,
      "duration": 4,
      "damageDice": "3d6",
      "damageType": "bludgeoning",
      "statusPresetId": "status_evards_tentacles",
      "description": "Karanlık dokunaçlar içindekileri sabitler ve her tur 3d6 Ezme hasarı verir.",
      "theme": "darkness"
    },
    "spawnTokenConfig": null,
    "description": "Zeminden kıvranan karanlık dokunaçlar fışkırır: Alandaki hedeflere 3d6 Ezme hasarı verir ve onları olduğu yere sabitler!",
    "appliedConditions": [
      {
        "key": "restrained",
        "label": "Kısıtlanmış",
        "icon": "🕸️",
        "duration": 10,
        "tickTiming": "turn_end",
        "saveAbility": "dex",
        "repeatSaveTiming": null
      }
    ]
  },
  {
    "id": "bg3_fire_shield",
    "name": "Fire Shield (Ateş / Buz Kalkanı (Fire Shield))",
    "englishName": "Fire Shield",
    "turkishName": "Ateş / Buz Kalkanı (Fire Shield)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-fire-shield-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "buff",
    "subNature": "buff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 4,
    "consumesSpellSlot": true,
    "baseSpellLevel": 4,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_fire_shield_warm",
        "name": "Ateş Kalkanı (Fire Shield: Warm)",
        "icon": "🔥",
        "color": "#ef4444",
        "duration": 4,
        "description": "Alev kalkanıyla sarılıdır: Buz hasarına Dirençlidir (0.5x) ve kendisine saldıranlara 2d8 Ateş hasarı yansıtır!",
        "tags": [
          "buff",
          "ward",
          "fire"
        ],
        "applyOn": "always",
        "effects": {
          "res_cold": true,
          "thornsDamage": {
            "min": 2,
            "max": 16,
            "type": "fire"
          }
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Vücudunuzu koruyucu alevlerle sarar: Buz veya Ateş hasarına Direnç (0.5x) kazanırsınız ve size saldıranlara 2d8 Ateş/Buz misilleme hasarı vurursunuz!",
    "appliedConditions": []
  },
  {
    "id": "bg3_freedom_of_movement",
    "name": "Freedom of Movement (Hareket Özgürlüğü (Freedom of Movement))",
    "englishName": "Freedom of Movement",
    "turkishName": "Hareket Özgürlüğü (Freedom of Movement)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-freedom-of-movement-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "cleanse",
    "subNature": "cleanse",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 4,
    "consumesSpellSlot": true,
    "baseSpellLevel": 4,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_freedom_of_movement",
        "name": "Hareket Özgürlüğü / Uçuş (Freedom of Movement / Fly / Longstrider)",
        "icon": "🪽",
        "color": "#38bdf8",
        "duration": 5,
        "description": "Zorlu araziden etkilenmez, hareket hızı artar (1.5x) ve hız/kısıtlama cezalarını yok sayar.",
        "tags": [
          "buff",
          "movement"
        ],
        "applyOn": "always",
        "effects": {
          "movementMultiplier": 1.5
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [
      "paralysis",
      "stun",
      "restrained",
      "movement",
      "slow",
      "prone"
    ],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Hedefi tüm Felç, Sersemleme, Yavaşlama ve Sarmaşık/Ağ kısıtlamalarından kurtarır; zorlu araziden etkilenmez!",
    "appliedConditions": []
  },
  {
    "id": "bg3_grasping_vine",
    "name": "Grasping Vine (Yakalayıcı Sarmaşık (Grasping Vine))",
    "englishName": "Grasping Vine",
    "turkishName": "Yakalayıcı Sarmaşık (Grasping Vine)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-grasping-vine-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "DEX",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "summon",
    "subNature": "summon",
    "actionCost": "bonus",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 4,
    "consumesSpellSlot": true,
    "baseSpellLevel": 4,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 3,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": {
      "name": "Yakalayıcı Sarmaşık (Grasping Vine)",
      "hp": 25,
      "maxHp": 25,
      "ac": 13,
      "color": "#15803d",
      "size": 1,
      "notes": "Düşmanları kendine doğru çeken dev sarmaşık.",
      "assignedAttacks": [
        "preset_atk_longsword"
      ]
    },
    "description": "Bonus Aksiyon ile dev bir sarmaşık çağırır ve hedef düşmanı sarmaşığa doğru hızla çeker!",
    "appliedConditions": []
  },
  {
    "id": "bg3_greater_invisibility",
    "name": "Greater Invisibility (Üstün Görünmezlik (Greater Invisibility))",
    "englishName": "Greater Invisibility",
    "turkishName": "Üstün Görünmezlik (Greater Invisibility)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-greater-invisibility-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "buff",
    "subNature": "buff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 4,
    "consumesSpellSlot": true,
    "baseSpellLevel": 4,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "bg3_spell_greater_invisible",
        "key": "greater_invisible",
        "label": "Üstün Görünmezlik",
        "name": "Üstün Görünmezlik",
        "icon": "👁️",
        "category": "buff",
        "duration": 10,
        "tickTiming": "turn_end",
        "sourceTokenId": null,
        "sourceName": null,
        "saveDc": null,
        "saveAbility": null,
        "repeatSaveTiming": null,
        "linkedConcentrationId": null,
        "spellName": "Üstün Görünmezlik (Greater Invisibility)",
        "locked": false,
        "customRuleText": "Kendi saldırıları Advantage, gelen saldırılar Disadvantage alır. Saldırı veya büyü yapınca bozulmaz.",
        "effects": {
          "invisible": true,
          "greaterInvisible": true,
          "advantageOnAttacks": true,
          "grantDisadvantageOnIncomingAttacks": true,
          "clearOnOffensiveAction": false
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Hedefi Üstün Görünmez yapar: Saldırsa veya büyü yapsa bile görünmezliği bozulmaz! Tüm saldırıları Avantajlıdır.",
    "appliedConditions": [
      {
        "key": "greater_invisible",
        "label": "Üstün Görünmezlik",
        "icon": "👁️",
        "duration": 10,
        "tickTiming": "turn_end",
        "saveAbility": null,
        "repeatSaveTiming": null
      }
    ]
  },
  {
    "id": "bg3_guardian_of_faith",
    "name": "Guardian of Faith (İnanç Muhafızı Çağır (Guardian of Faith))",
    "englishName": "Guardian of Faith",
    "turkishName": "İnanç Muhafızı Çağır (Guardian of Faith)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-guardian-of-faith-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "DEX",
    "attackType": "spell",
    "physicalDamageType": "radiant",
    "actionNature": "summon",
    "subNature": "summon",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 4,
    "consumesSpellSlot": true,
    "baseSpellLevel": 4,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 9,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": {
      "name": "İnanç Muhafızı (Guardian of Faith)",
      "hp": 60,
      "maxHp": 60,
      "ac": 20,
      "color": "#fde047",
      "size": 1,
      "notes": "Yakınına gelen düşmanlara 20 Işıltı (Radiant) hasarı vuran kutsal nöbetçi.",
      "assignedAttacks": [
        "preset_atk_longsword"
      ]
    },
    "description": "Haritaya devasa bir İlahi Muhafız çağırır; yakınına giren veya saldıran düşmanlara 20 Işıltı (Radiant) hasarı vurur!",
    "appliedConditions": []
  },
  {
    "id": "bg3_ice_storm",
    "name": "Ice Storm (Buz Fırtınası (Ice Storm))",
    "englishName": "Ice Storm",
    "turkishName": "Buz Fırtınası (Ice Storm)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-ice-storm_HmUF.webp",
    "stat": "INT",
    "saveStat": "DEX",
    "attackType": "spell",
    "physicalDamageType": "bludgeoning",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 4,
    "consumesSpellSlot": true,
    "baseSpellLevel": 4,
    "requiresConcentration": false,
    "slotScaling": {
      "5": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 3
            },
            "bonus": 0,
            "damageType": "bludgeoning"
          },
          "elem1": {
            "dice": {
              "d6": 4
            },
            "bonus": 0,
            "damageType": "cold"
          },
          "elem2": {}
        },
        "healPool": null
      },
      "6": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 4
            },
            "bonus": 0,
            "damageType": "bludgeoning"
          },
          "elem1": {
            "dice": {
              "d6": 4
            },
            "bonus": 0,
            "damageType": "cold"
          },
          "elem2": {}
        },
        "healPool": null
      }
    },
    "dicePools": {
      "phys": {
        "dice": {
          "d8": 2
        },
        "bonus": 0,
        "damageType": "bludgeoning"
      },
      "elem1": {
        "dice": {
          "d6": 4
        },
        "bonus": 0,
        "damageType": "cold"
      },
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_prone",
        "name": "Yere Devrilmiş (Prone)",
        "icon": "🧎",
        "color": "#fb923c",
        "duration": 1,
        "description": "Yere yıkılmıştır; kalkmak hareket hızının yarısını harcar. Kendisine yapılan saldırılar Avantajlıdır, kendi saldırıları Dezavantajlıdır.",
        "tags": [
          "prone",
          "movement"
        ],
        "applyOn": "hit",
        "effects": {
          "grantAdvantageToAttackers": true,
          "disadvantageOnAttacks": true,
          "movementMultiplier": 0.5
        }
      }
    ],
    "halfDamageOnMiss": true,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 4,
    "aoeShape": "sphere",
    "rangeCells": 12,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": {
      "name": "Buz Zemini (Ice Surface)",
      "icon": "🧊",
      "color": "#93c5fd",
      "radiusCells": 3,
      "duration": 2,
      "damageDice": "",
      "damageType": "cold",
      "statusPresetId": "status_prone",
      "description": "Kaygan buz tabakası: Üzerindekileri yere devirir.",
      "theme": "ice"
    },
    "spawnTokenConfig": null,
    "description": "Gökten devasa dolu taşları yağdırarak alandaki herkese 2d8 Ezme + 4d6 Buz hasarı verir ve zemini kaygan buza çevirir!",
    "appliedConditions": []
  },
  {
    "id": "bg3_otiluke_s_resilient_sphere",
    "name": "Otiluke's Resilient Sphere (Otiluke'un Esnek Küresi)",
    "englishName": "Otiluke's Resilient Sphere",
    "turkishName": "Otiluke'un Esnek Küresi",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-otilukes-resilient-sphere-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "DEX",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "buff",
    "subNature": "buff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 4,
    "consumesSpellSlot": true,
    "baseSpellLevel": 4,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "bg3_spell_incapacitated",
        "key": "incapacitated",
        "label": "Etkisiz",
        "name": "Etkisiz",
        "icon": "😵",
        "category": "debuff",
        "duration": 10,
        "tickTiming": "turn_end",
        "sourceTokenId": null,
        "sourceName": null,
        "saveDc": null,
        "saveAbility": "dex",
        "repeatSaveTiming": null,
        "linkedConcentrationId": null,
        "spellName": "Otiluke'un Esnek Küresi",
        "locked": false,
        "customRuleText": "Action, Bonus Action ve Reaction kullanılamaz. Odaklanmayı anında bozar.",
        "effects": {
          "incapacitated": true,
          "noAction": true,
          "noBonusAction": true,
          "noReaction": true,
          "breaksConcentration": true
        }
      },
      {
        "id": "status_resilient_sphere",
        "name": "Esnek Küre (Otiluke's Resilient Sphere)",
        "icon": "🔮",
        "color": "#38bdf8",
        "duration": 3,
        "description": "Parlak bir kuvvet küresi içine hapsolmuştur; dışarıdan hiçbir hasar alamaz ama dışarıya da saldıramaz.",
        "tags": [
          "ward"
        ],
        "applyOn": "always",
        "effects": {
          "shelter": true,
          "movementMultiplier": 0.5
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 9,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Bir yaratığı parıldayan bir kuvvet küresi içine hapseder; içerideki hedef dışarıdan hiçbir hasar alamaz!",
    "appliedConditions": [
      {
        "key": "incapacitated",
        "label": "Etkisiz",
        "icon": "😵",
        "duration": 10,
        "tickTiming": "turn_end",
        "saveAbility": "dex",
        "repeatSaveTiming": null
      }
    ]
  },
  {
    "id": "bg3_phantasmal_killer",
    "name": "Phantasmal Killer (Hayali Katil (Phantasmal Killer))",
    "englishName": "Phantasmal Killer",
    "turkishName": "Hayali Katil (Phantasmal Killer)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-phantasmal-killer-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "WIS",
    "attackType": "spell",
    "physicalDamageType": "psychic",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 4,
    "consumesSpellSlot": true,
    "baseSpellLevel": 4,
    "requiresConcentration": true,
    "slotScaling": {
      "5": {
        "dicePools": {
          "phys": {
            "dice": {
              "d10": 5
            },
            "bonus": 0,
            "damageType": "psychic"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "6": {
        "dicePools": {
          "phys": {
            "dice": {
              "d10": 6
            },
            "bonus": 0,
            "damageType": "psychic"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      }
    },
    "dicePools": {
      "phys": {
        "dice": {
          "d10": 4
        },
        "bonus": 0,
        "damageType": "psychic"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "bg3_spell_frightened",
        "key": "frightened",
        "label": "Korkmuş",
        "name": "Korkmuş",
        "icon": "😱",
        "category": "debuff",
        "duration": 10,
        "tickTiming": "turn_end",
        "sourceTokenId": null,
        "sourceName": null,
        "saveDc": null,
        "saveAbility": "wis",
        "repeatSaveTiming": null,
        "linkedConcentrationId": null,
        "spellName": "Hayali Katil (Phantasmal Killer)",
        "locked": false,
        "customRuleText": "Saldırı zarlarında Disadvantage alır.",
        "effects": {
          "frightened": true,
          "disadvantageOnAttacks": true
        }
      },
      {
        "id": "status_phantasmal_killer",
        "name": "Hayali Katil (Phantasmal Killer)",
        "icon": "💀",
        "color": "#9333ea",
        "duration": 4,
        "description": "Kabuslarıyla yüzleşir; her tur 4d10 Psişik hasar alır, hareketi yarıya düşer ve saldırılarda dezavantajlıdır.",
        "tags": [
          "psychic",
          "fear",
          "dot"
        ],
        "applyOn": "hit",
        "effects": {
          "dotDamage": {
            "min": 4,
            "max": 40,
            "type": "psychic"
          },
          "disadvantageOnAttacks": true,
          "movementMultiplier": 0.5
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Hedefin en derin korkularını canlandırarak anında ve her tur sonunda 4d10 Psişik (Psychic) hasar verir ve Korkutur!",
    "appliedConditions": [
      {
        "key": "frightened",
        "label": "Korkmuş",
        "icon": "😱",
        "duration": 10,
        "tickTiming": "turn_end",
        "saveAbility": "wis",
        "repeatSaveTiming": null
      }
    ]
  },
  {
    "id": "bg3_polymorph",
    "name": "Polymorph (Biçim Değiştirme: Koyun (Polymorph))",
    "englishName": "Polymorph",
    "turkishName": "Biçim Değiştirme: Koyun (Polymorph)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-polymorph-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "WIS",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "debuff",
    "subNature": "debuff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 4,
    "consumesSpellSlot": true,
    "baseSpellLevel": 4,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "bg3_spell_incapacitated",
        "key": "incapacitated",
        "label": "Etkisiz",
        "name": "Etkisiz",
        "icon": "😵",
        "category": "debuff",
        "duration": 10,
        "tickTiming": "turn_end",
        "sourceTokenId": null,
        "sourceName": null,
        "saveDc": null,
        "saveAbility": "wis",
        "repeatSaveTiming": null,
        "linkedConcentrationId": null,
        "spellName": "Biçim Değiştirme: Koyun (Polymorph)",
        "locked": false,
        "customRuleText": "Action, Bonus Action ve Reaction kullanılamaz. Odaklanmayı anında bozar.",
        "effects": {
          "incapacitated": true,
          "noAction": true,
          "noBonusAction": true,
          "noReaction": true,
          "breaksConcentration": true
        }
      },
      {
        "id": "status_polymorphed",
        "name": "Koyuna Dönüşmüş (Polymorphed)",
        "icon": "🐑",
        "color": "#f8fafc",
        "duration": 4,
        "description": "Zararsız bir koyuna dönüşmüştür! Büyü yapamaz; hasar aldığında koyun formu bozulur (Death Ward gibi ilk ölümcül darbeyi emer).",
        "tags": [
          "polymorph",
          "transformation"
        ],
        "applyOn": "hit",
        "effects": {
          "silenced": true,
          "disadvantageOnAttacks": true,
          "deathWard": true,
          "breakOnDamage": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Bir düşmanı zararsız bir Koyuna dönüştürür! Koyun büyü yapamaz; hasar aldığında koyun formu bozulur.",
    "appliedConditions": [
      {
        "key": "incapacitated",
        "label": "Etkisiz",
        "icon": "😵",
        "duration": 10,
        "tickTiming": "turn_end",
        "saveAbility": "wis",
        "repeatSaveTiming": null
      }
    ]
  },
  {
    "id": "bg3_stoneskin",
    "name": "Stoneskin (Taş Deri (Stoneskin))",
    "englishName": "Stoneskin",
    "turkishName": "Taş Deri (Stoneskin)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-stoneskin-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "buff",
    "subNature": "buff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 4,
    "consumesSpellSlot": true,
    "baseSpellLevel": 4,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_blade_ward",
        "name": "Kılıç Koruması / Taş Deri (Blade Ward / Stoneskin)",
        "icon": "🛡️",
        "color": "#9ca3af",
        "duration": 5,
        "description": "Kesme (Slashing), Delme (Piercing) ve Ezme (Bludgeoning) fiziksel hasarlarına karşı Dirençlidir (0.5x hasar alır)!",
        "tags": [
          "buff",
          "resistance"
        ],
        "applyOn": "always",
        "effects": {
          "res_physical": true,
          "res_slashing": true,
          "res_piercing": true,
          "res_bludgeoning": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Dokunduğunuz karakterin etini granit kadar sertleştirir; tüm Kesme, Delme ve Ezme hasarlarını yarıya (0.5x) indirir!"
  },
  {
    "id": "bg3_wall_of_fire",
    "name": "Wall of Fire (Ateş Duvarı (Wall of Fire))",
    "englishName": "Wall of Fire",
    "turkishName": "Ateş Duvarı (Wall of Fire)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-wall-of-fire-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "DEX",
    "attackType": "spell",
    "physicalDamageType": "fire",
    "actionNature": "damage",
    "subNature": "hazard",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 4,
    "consumesSpellSlot": true,
    "baseSpellLevel": 4,
    "requiresConcentration": true,
    "slotScaling": {
      "5": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 6
            },
            "bonus": 0,
            "damageType": "fire"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      },
      "6": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 7
            },
            "bonus": 0,
            "damageType": "fire"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      }
    },
    "dicePools": {
      "phys": {
        "dice": {
          "d8": 5
        },
        "bonus": 0,
        "damageType": "fire"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_burning",
        "name": "Yanma (Burning)",
        "icon": "🔥",
        "color": "#ef4444",
        "duration": 2,
        "description": "Tur sonunda 1d4 Ateş (Fire) hasarı alır. Su veya Buz etkileriyle söndürülebilir.",
        "tags": [
          "fire",
          "dot"
        ],
        "applyOn": "hit",
        "effects": {
          "dotDamage": {
            "min": 1,
            "max": 4,
            "type": "fire"
          }
        }
      }
    ],
    "halfDamageOnMiss": true,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 6,
    "aoeShape": "line",
    "rangeCells": 12,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": {
      "surfaceType": "fire",
      "name": "Ateş Duvarı (Wall of Fire)",
      "icon": "🔥",
      "color": "rgba(239, 68, 68, 0.34)",
      "radiusCells": 3,
      "duration": 4,
      "damageDice": "5d8",
      "damageType": "fire",
      "appliedCondition": "burning",
      "triggerMode": "on_enter_and_turn_start",
      "statusPresetId": "status_burning",
      "description": "Devasa alev perdesi: İçinden geçen veya yanında duranlara 5d8 Ateş hasarı verir!",
      "theme": "fire"
    },
    "spawnTokenConfig": null,
    "description": "Savaş alanına kükreyen bir Ateş Duvarı diker; içindeki ve yakınındaki tüm hedeflere 5d8 Ateş (Fire) hasarı verir!"
  },
  {
    "id": "bg3_cloudkill",
    "name": "Cloudkill (Ölüm Bulutu (Cloudkill))",
    "englishName": "Cloudkill",
    "turkishName": "Ölüm Bulutu (Cloudkill)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-cloudkill-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "CON",
    "attackType": "spell",
    "physicalDamageType": "poison",
    "actionNature": "damage",
    "subNature": "hazard",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 5,
    "consumesSpellSlot": true,
    "baseSpellLevel": 5,
    "requiresConcentration": true,
    "slotScaling": {
      "6": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 6
            },
            "bonus": 0,
            "damageType": "poison"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      }
    },
    "dicePools": {
      "phys": {
        "dice": {
          "d8": 5
        },
        "bonus": 0,
        "damageType": "poison"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_poisoned",
        "name": "Zehirlenme (Poisoned)",
        "icon": "☠️",
        "color": "#22c55e",
        "duration": 2,
        "description": "Tur sonunda 1d4 Zehir hasarı alır; tüm saldırı zarlarında dezavantajlıdır.",
        "tags": [
          "poison",
          "dot"
        ],
        "applyOn": "hit",
        "effects": {
          "dotDamage": {
            "min": 1,
            "max": 4,
            "type": "poison"
          },
          "disadvantageOnAttacks": true
        }
      }
    ],
    "halfDamageOnMiss": true,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 4,
    "aoeShape": "sphere",
    "rangeCells": 12,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": {
      "name": "Ölümcül Zehir Bulutu (Cloudkill)",
      "icon": "☠️",
      "color": "#65a30d",
      "radiusCells": 3,
      "duration": 4,
      "damageDice": "5d8",
      "damageType": "poison",
      "statusPresetId": "status_poisoned",
      "description": "Ölümcül yeşil sis: İçindeki herkese her tur 5d8 Zehir hasarı verir.",
      "theme": "poison"
    },
    "spawnTokenConfig": null,
    "description": "Ölümcül yeşil-sarı bir zehir sisi çağırarak alandaki herkese anında ve her tur 5d8 Zehir (Poison) hasarı verir!"
  },
  {
    "id": "bg3_cone_of_cold",
    "name": "Cone of Cold (Soğuk Konisi (Cone of Cold))",
    "englishName": "Cone of Cold",
    "turkishName": "Soğuk Konisi (Cone of Cold)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-cone-of-cold-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "CON",
    "attackType": "spell",
    "physicalDamageType": "cold",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 5,
    "consumesSpellSlot": true,
    "baseSpellLevel": 5,
    "requiresConcentration": false,
    "slotScaling": {
      "6": {
        "dicePools": {
          "phys": {
            "dice": {
              "d8": 9
            },
            "bonus": 0,
            "damageType": "cold"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      }
    },
    "dicePools": {
      "phys": {
        "dice": {
          "d8": 8
        },
        "bonus": 0,
        "damageType": "cold"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_chilled",
        "name": "Üşümüş / Buz Tutmuş (Chilled)",
        "icon": "🥶",
        "color": "#60a5fa",
        "duration": 2,
        "description": "Buz hasarına karşı Zafiyetli (2x), Ateş hasarına karşı Dirençli olur ve hızı yavaşlar.",
        "tags": [
          "cold",
          "movement"
        ],
        "applyOn": "hit",
        "effects": {
          "vuln_cold": true,
          "res_fire": true,
          "movementMultiplier": 0.5
        }
      }
    ],
    "halfDamageOnMiss": true,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 5,
    "aoeShape": "cone",
    "rangeCells": 5,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Ellerinizden dondurucu bir tipi fırtınası püskürterek koni içindeki tüm düşmanlara 8d8 Buz (Cold) hasarı verir!",
    "appliedConditions": []
  },
  {
    "id": "bg3_conjure_elemental",
    "name": "Conjure Elemental (Büyük Elemental Çağır (Conjure Elemental))",
    "englishName": "Conjure Elemental",
    "turkishName": "Büyük Elemental Çağır (Conjure Elemental)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-conjure-elemental-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "summon",
    "subNature": "summon",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 5,
    "consumesSpellSlot": true,
    "baseSpellLevel": 5,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": {
      "name": "Büyük Elemental (Ateş/Su/Hava/Toprak)",
      "hp": 90,
      "maxHp": 90,
      "ac": 16,
      "color": "#ea580c",
      "size": 2,
      "notes": "2x2 boyutunda güçlü Elemental savaşçı.",
      "assignedAttacks": [
        "preset_atk_longsword"
      ]
    },
    "description": "Elemental düzlemlerden sizin için savaşacak devasa bir Ateş, Su, Hava veya Toprak Elementali (90 HP) çağırır!",
    "appliedConditions": []
  },
  {
    "id": "bg3_contagion",
    "name": "Contagion (Salgın Hastalık (Contagion))",
    "englishName": "Contagion",
    "turkishName": "Salgın Hastalık (Contagion)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-contagion-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "CON",
    "attackType": "spell",
    "physicalDamageType": "poison",
    "actionNature": "damage",
    "subNature": "debuff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 5,
    "consumesSpellSlot": true,
    "baseSpellLevel": 5,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d8": 3
        },
        "bonus": 0,
        "damageType": "poison"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_contagion",
        "name": "Salgın Veba: Et Çürümesi (Contagion)",
        "icon": "🦠",
        "color": "#4d7c0f",
        "duration": 4,
        "description": "Korkunç bir hastalığa yakalanmıştır! Tüm hasar türlerine karşı Zafiyetlidir (2x hasar alır) ve saldırıları Dezavantajlıdır!",
        "tags": [
          "disease",
          "poison"
        ],
        "applyOn": "hit",
        "effects": {
          "vuln_all": true,
          "disadvantageOnAttacks": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Dokunduğunuz düşmana korkunç bir veba bulaştırır: Hedef TÜM HASAR TÜRLERİNE KARŞI ZAFİYETLİ (2x hasar) hale gelir!",
    "appliedConditions": []
  },
  {
    "id": "bg3_contagion_blinding_sickness",
    "name": "Contagion: Blinding Sickness (Salgın Veba: Körlük Hastalığı (Blinding Sickness))",
    "englishName": "Contagion: Blinding Sickness",
    "turkishName": "Salgın Veba: Körlük Hastalığı (Blinding Sickness)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-contagion-blinding-sickness-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "CON",
    "attackType": "spell",
    "physicalDamageType": "poison",
    "actionNature": "damage",
    "subNature": "debuff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 5,
    "consumesSpellSlot": true,
    "baseSpellLevel": 5,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d8": 2
        },
        "bonus": 0,
        "damageType": "poison"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "bg3_spell_blinded",
        "key": "blinded",
        "label": "Kör",
        "name": "Kör",
        "icon": "🙈",
        "category": "debuff",
        "duration": 10,
        "tickTiming": "turn_end",
        "sourceTokenId": null,
        "sourceName": null,
        "saveDc": null,
        "saveAbility": "con",
        "repeatSaveTiming": null,
        "linkedConcentrationId": null,
        "spellName": "Salgın Veba: Körlük Hastalığı (Blinding Sickness)",
        "locked": false,
        "customRuleText": "Kendi saldırıları Disadvantage, gelen saldırılar Advantage alır.",
        "effects": {
          "blinded": true,
          "disadvantageOnAttacks": true,
          "grantAdvantageOnIncomingAttacks": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Hedefe gözlerini karartan bir veba bulaştırır: Hedef Kör olur (Blinded) ve Bilgelik zarlarında Dezavantaj yaşar!",
    "appliedConditions": [
      {
        "key": "blinded",
        "label": "Kör",
        "icon": "🙈",
        "duration": 10,
        "tickTiming": "turn_end",
        "saveAbility": "con",
        "repeatSaveTiming": null
      }
    ]
  },
  {
    "id": "bg3_contagion_filth_fever",
    "name": "Contagion: Filth Fever (Salgın Veba: Pislik Ateşi (Filth Fever))",
    "englishName": "Contagion: Filth Fever",
    "turkishName": "Salgın Veba: Pislik Ateşi (Filth Fever)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-contagion-filth-fever-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "CON",
    "attackType": "spell",
    "physicalDamageType": "poison",
    "actionNature": "damage",
    "subNature": "debuff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 5,
    "consumesSpellSlot": true,
    "baseSpellLevel": 5,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d8": 2
        },
        "bonus": 0,
        "damageType": "poison"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_enfeebled",
        "name": "Güçten Düşmüş (Ray of Enfeeblement)",
        "icon": "🥀",
        "color": "#65a30d",
        "duration": 4,
        "description": "Kas gücü zayıflamıştır; yaptığı saldırıların verdiği hasar yarıya (0.5x) düşer!",
        "tags": [
          "necrotic",
          "debuff"
        ],
        "applyOn": "hit",
        "effects": {
          "weakenDamageMultiplier": 0.5
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Hedefe yüksek ateşli bir veba bulaştırır: Güç (STR) saldırılarında Dezavantaj alır ve verdiği hasar yarıya (0.5x) düşer!",
    "appliedConditions": []
  },
  {
    "id": "bg3_contagion_flesh_rot",
    "name": "Contagion: Flesh Rot (Salgın Veba: Et Çürümesi (Flesh Rot))",
    "englishName": "Contagion: Flesh Rot",
    "turkishName": "Salgın Veba: Et Çürümesi (Flesh Rot)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-contagion-flesh-rot-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "CON",
    "attackType": "spell",
    "physicalDamageType": "necrotic",
    "actionNature": "damage",
    "subNature": "debuff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 5,
    "consumesSpellSlot": true,
    "baseSpellLevel": 5,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d8": 3
        },
        "bonus": 0,
        "damageType": "necrotic"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_contagion",
        "name": "Salgın Veba: Et Çürümesi (Contagion)",
        "icon": "🦠",
        "color": "#4d7c0f",
        "duration": 4,
        "description": "Korkunç bir hastalığa yakalanmıştır! Tüm hasar türlerine karşı Zafiyetlidir (2x hasar alır) ve saldırıları Dezavantajlıdır!",
        "tags": [
          "disease",
          "poison"
        ],
        "applyOn": "hit",
        "effects": {
          "vuln_all": true,
          "disadvantageOnAttacks": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Hedefin etini çürüten korkunç veba: Hedef TÜM HASAR TÜRLERİNE KARŞI ZAFİYETLİ (2x hasar alır) hale gelir!",
    "appliedConditions": []
  },
  {
    "id": "bg3_contagion_mindfire",
    "name": "Contagion: Mindfire (Salgın Veba: Zihin Ateşi (Mindfire))",
    "englishName": "Contagion: Mindfire",
    "turkishName": "Salgın Veba: Zihin Ateşi (Mindfire)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-contagion-mindfire-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "CON",
    "attackType": "spell",
    "physicalDamageType": "psychic",
    "actionNature": "damage",
    "subNature": "debuff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 5,
    "consumesSpellSlot": true,
    "baseSpellLevel": 5,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d8": 2
        },
        "bonus": 0,
        "damageType": "psychic"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_confusion",
        "name": "Kafa Karışıklığı (Confusion)",
        "icon": "❓",
        "color": "#d946ef",
        "duration": 4,
        "description": "Zihni bulanmıştır; rastgele hareket eder, tepki (reaksiyon) kullanamaz.",
        "tags": [
          "charm",
          "madness"
        ],
        "applyOn": "hit",
        "effects": {
          "noReactions": true,
          "disadvantageOnAttacks": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Hedefin beynini yakan bir hastalık bulaştırır: Kafa Karışıklığına (Confusion) girer ve Zeka zarlarında Dezavantaj alır!",
    "appliedConditions": []
  },
  {
    "id": "bg3_contagion_seizure",
    "name": "Contagion: Seizure (Salgın Veba: Nöbet / Titreme (Seizure))",
    "englishName": "Contagion: Seizure",
    "turkishName": "Salgın Veba: Nöbet / Titreme (Seizure)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-contagion-seizure-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "CON",
    "attackType": "spell",
    "physicalDamageType": "poison",
    "actionNature": "damage",
    "subNature": "debuff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 5,
    "consumesSpellSlot": true,
    "baseSpellLevel": 5,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d8": 2
        },
        "bonus": 0,
        "damageType": "poison"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_slowed",
        "name": "Yavaşlatılmış (Slow)",
        "icon": "🐢",
        "color": "#6366f1",
        "duration": 4,
        "description": "Zaman algısı yavaşlamıştır; hareket hızı yarıya düşer, AC -2 azalır ve reaksiyon kullanamaz.",
        "tags": [
          "movement",
          "slow"
        ],
        "applyOn": "hit",
        "effects": {
          "movementMultiplier": 0.5,
          "acBonus": -2,
          "noReactions": true
        }
      },
      {
        "id": "status_vicious_mockery",
        "name": "Acımasız Alay (Vicious Mockery)",
        "icon": "🤬",
        "color": "#fb7185",
        "duration": 4,
        "description": "Özgüveni sarsılmıştır; bir sonraki saldırı zarında Dezavantaj alır.",
        "tags": [
          "psychic",
          "debuff"
        ],
        "applyOn": "hit",
        "effects": {
          "disadvantageOnAttacks": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Hedefi şiddetli titreme nöbetlerine sokar: Çeviklik (DEX) ve saldırı zarlarında Dezavantaj alır, AC -2 düşer.",
    "appliedConditions": []
  },
  {
    "id": "bg3_contagion_slimy_doom",
    "name": "Contagion: Slimy Doom (Salgın Veba: Sümüksü Kıyamet (Slimy Doom))",
    "englishName": "Contagion: Slimy Doom",
    "turkishName": "Salgın Veba: Sümüksü Kıyamet (Slimy Doom)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-contagion-slimy-doom-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "CON",
    "attackType": "spell",
    "physicalDamageType": "poison",
    "actionNature": "damage",
    "subNature": "debuff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 5,
    "consumesSpellSlot": true,
    "baseSpellLevel": 5,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d8": 2
        },
        "bonus": 0,
        "damageType": "poison"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "bg3_spell_stunned",
        "key": "stunned",
        "label": "Sersemlemiş",
        "name": "Sersemlemiş",
        "icon": "💫",
        "category": "debuff",
        "duration": 10,
        "tickTiming": "turn_end",
        "sourceTokenId": null,
        "sourceName": null,
        "saveDc": null,
        "saveAbility": "con",
        "repeatSaveTiming": null,
        "linkedConcentrationId": null,
        "spellName": "Salgın Veba: Sümüksü Kıyamet (Slimy Doom)",
        "locked": false,
        "customRuleText": "Action, Bonus Action, Reaction ve Hareket kullanılamaz. STR/DEX save otomatik başarısız, gelen saldırılar Advantage kazanır. Odağı bozar.",
        "effects": {
          "stunned": true,
          "noAction": true,
          "noBonusAction": true,
          "noReaction": true,
          "noMovement": true,
          "immobilized": true,
          "autoFailSaves": [
            "str",
            "dex"
          ],
          "grantAdvantageOnIncomingAttacks": true,
          "breaksConcentration": true
        }
      },
      {
        "id": "status_bleeding",
        "name": "Kanama (Bleeding)",
        "icon": "🩸",
        "color": "#dc2626",
        "duration": 4,
        "description": "Tur sonunda 2 Delme/Kanama hasarı alır ve CON kurtarma zarlarında dezavantaj yaşar.",
        "tags": [
          "bleed",
          "dot"
        ],
        "applyOn": "hit",
        "effects": {
          "dotDamage": {
            "min": 2,
            "max": 2,
            "type": "piercing"
          }
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Hedefi kontrolsüz kanamaya ve hasar aldığında Sersemlemeye (Stunned) mahkum eden ölümcül hastalık!",
    "appliedConditions": [
      {
        "key": "stunned",
        "label": "Sersemlemiş",
        "icon": "💫",
        "duration": 10,
        "tickTiming": "turn_end",
        "saveAbility": "con",
        "repeatSaveTiming": null
      }
    ]
  },
  {
    "id": "bg3_destructive_wave",
    "name": "Destructive Wave (Yıkıcı Dalga (Destructive Wave))",
    "englishName": "Destructive Wave",
    "turkishName": "Yıkıcı Dalga (Destructive Wave)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-destructive-wave-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "CON",
    "attackType": "spell",
    "physicalDamageType": "thunder",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 5,
    "consumesSpellSlot": true,
    "baseSpellLevel": 5,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d6": 5
        },
        "bonus": 0,
        "damageType": "thunder"
      },
      "elem1": {
        "dice": {
          "d6": 5
        },
        "bonus": 0,
        "damageType": "radiant"
      },
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_prone",
        "name": "Yere Devrilmiş (Prone)",
        "icon": "🧎",
        "color": "#fb923c",
        "duration": 1,
        "description": "Yere yıkılmıştır; kalkmak hareket hızının yarısını harcar. Kendisine yapılan saldırılar Avantajlıdır, kendi saldırıları Dezavantajlıdır.",
        "tags": [
          "prone",
          "movement"
        ],
        "applyOn": "hit",
        "effects": {
          "grantAdvantageToAttackers": true,
          "disadvantageOnAttacks": true,
          "movementMultiplier": 0.5
        }
      }
    ],
    "halfDamageOnMiss": true,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 4,
    "aoeShape": "sphere",
    "rangeCells": 2,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Yere vurarak ilahi bir şok dalgası yayarsınız: Çevredeki düşmanlara 5d6 Gök Gürültüsü + 5d6 Işıltı/Nekrotik hasar verir ve Yere Devirir!",
    "appliedConditions": []
  },
  {
    "id": "bg3_dispel_evil_and_good",
    "name": "Dispel Evil and Good (Kötülük ve İyiliği Kov (Dispel Evil and Good))",
    "englishName": "Dispel Evil and Good",
    "turkishName": "Kötülük ve İyiliği Kov (Dispel Evil and Good)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-dispel-evil-and-good-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "cleanse",
    "subNature": "cleanse",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 5,
    "consumesSpellSlot": true,
    "baseSpellLevel": 5,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_prot_evil_good",
        "name": "Kötülük ve İyilikten Korunma (Protection from Evil and Good)",
        "icon": "🧿",
        "color": "#60a5fa",
        "duration": 4,
        "description": "Doğaüstü varlıklara karşı korunur; kendisine yapılan saldırılar Dezavantajlıdır ve Büyülenme/Korkuya dirençlidir.",
        "tags": [
          "buff",
          "ward"
        ],
        "applyOn": "always",
        "effects": {
          "imposeDisadvantageOnAttackers": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 6,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [
      "charm",
      "fear",
      "curse"
    ],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Büyülenme, Korku ve ele geçirilme etkilerini anında bozar ve doğaüstü varlıklara karşı koruma kalkanı açar.",
    "appliedConditions": []
  },
  {
    "id": "bg3_dominate_person",
    "name": "Dominate Person (Kişiye Hükmet (Dominate Person))",
    "englishName": "Dominate Person",
    "turkishName": "Kişiye Hükmet (Dominate Person)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-dominate-person-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "WIS",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "debuff",
    "subNature": "debuff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 5,
    "consumesSpellSlot": true,
    "baseSpellLevel": 5,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_charmed",
        "name": "Büyülenmiş / Dost (Charmed / Dominate)",
        "icon": "💘",
        "color": "#f43f5e",
        "duration": 4,
        "description": "Zihni büyülenmiştir; büyüyü yapana saldıramaz. Hasar alırsa etki kırılabilir.",
        "tags": [
          "charm"
        ],
        "applyOn": "hit",
        "effects": {
          "breakOnDamage": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "İnsansı bir düşmanın iradesini tamamen kırarak sizin müttefikiniz olarak savaşmasını sağlarsınız!"
  },
  {
    "id": "bg3_flame_strike",
    "name": "Flame Strike (Alev Sütunu (Flame Strike))",
    "englishName": "Flame Strike",
    "turkishName": "Alev Sütunu (Flame Strike)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-flame-strike-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "DEX",
    "attackType": "spell",
    "physicalDamageType": "fire",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 5,
    "consumesSpellSlot": true,
    "baseSpellLevel": 5,
    "requiresConcentration": false,
    "slotScaling": {
      "6": {
        "dicePools": {
          "phys": {
            "dice": {
              "d6": 6
            },
            "bonus": 0,
            "damageType": "fire"
          },
          "elem1": {
            "dice": {
              "d6": 5
            },
            "bonus": 0,
            "damageType": "radiant"
          },
          "elem2": {}
        },
        "healPool": null
      }
    },
    "dicePools": {
      "phys": {
        "dice": {
          "d6": 5
        },
        "bonus": 0,
        "damageType": "fire"
      },
      "elem1": {
        "dice": {
          "d6": 5
        },
        "bonus": 0,
        "damageType": "radiant"
      },
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": true,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 3,
    "aoeShape": "sphere",
    "rangeCells": 12,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Cennetten kükreyen bir kutsal ateş sütunu indirerek alandaki düşmanlara 5d6 Ateş + 5d6 Işıltı (toplam 10d6) hasar verir!",
    "appliedConditions": []
  },
  {
    "id": "bg3_greater_restoration",
    "name": "Greater Restoration (Büyük Yenilenme (Greater Restoration))",
    "englishName": "Greater Restoration",
    "turkishName": "Büyük Yenilenme (Greater Restoration)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-greater-restoration-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "heal",
    "subNature": "cleanse",
    "actionCost": "action",
    "healPool": {
      "dice": {
        "d8": 2
      },
      "bonus": 5
    },
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 5,
    "consumesSpellSlot": true,
    "baseSpellLevel": 5,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 1,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [
      "charm",
      "petrification",
      "stun",
      "curse",
      "paralysis",
      "blindness",
      "poison",
      "disease",
      "debuff"
    ],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Hedefin üzerindeki Taşlaşma (Petrified), Sersemleme (Stunned), Lanet, Büyülenme dahil TÜM olumsuz durumları temizler!"
  },
  {
    "id": "bg3_hold_monster",
    "name": "Hold Monster (Canavarı Sabitle / Felç Et (Hold Monster))",
    "englishName": "Hold Monster",
    "turkishName": "Canavarı Sabitle / Felç Et (Hold Monster)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-hold-monster-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "WIS",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "debuff",
    "subNature": "debuff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 5,
    "consumesSpellSlot": true,
    "baseSpellLevel": 5,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "bg3_spell_paralyzed",
        "key": "paralyzed",
        "label": "Felçli",
        "name": "Felçli",
        "icon": "⚡",
        "category": "debuff",
        "duration": 10,
        "tickTiming": "turn_end",
        "sourceTokenId": null,
        "sourceName": null,
        "saveDc": null,
        "saveAbility": "wis",
        "repeatSaveTiming": "turn_end",
        "linkedConcentrationId": null,
        "spellName": "Canavarı Sabitle / Felç Et (Hold Monster)",
        "locked": false,
        "customRuleText": "Aksiyon/Hareket yok, STR/DEX save otomatik başarısız, gelen saldırılar Advantage ve yakın (≤1h) saldırılar otomatik Kritik İsabet (Auto-Crit). Odağı bozar.",
        "effects": {
          "paralyzed": true,
          "noAction": true,
          "noBonusAction": true,
          "noReaction": true,
          "noMovement": true,
          "immobilized": true,
          "autoFailSaves": [
            "str",
            "dex"
          ],
          "grantAdvantageOnIncomingAttacks": true,
          "meleeAutoCrit": true,
          "breaksConcentration": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Herhangi bir yaratığı (Ejderha, İblis, Canavar dahil) tamamen Felç eder (Paralyzed)! Ona yapılan saldırılar Otomatik Kritik (2x) vurur!",
    "appliedConditions": [
      {
        "key": "paralyzed",
        "label": "Felçli",
        "icon": "⚡",
        "duration": 10,
        "tickTiming": "turn_end",
        "saveAbility": "wis",
        "repeatSaveTiming": "turn_end"
      }
    ]
  },
  {
    "id": "bg3_insect_plague",
    "name": "Insect Plague (Böcek Vebası (Insect Plague))",
    "englishName": "Insect Plague",
    "turkishName": "Böcek Vebası (Insect Plague)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-insect-plague-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "CON",
    "attackType": "spell",
    "physicalDamageType": "piercing",
    "actionNature": "damage",
    "subNature": "hazard",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 5,
    "consumesSpellSlot": true,
    "baseSpellLevel": 5,
    "requiresConcentration": true,
    "slotScaling": {
      "6": {
        "dicePools": {
          "phys": {
            "dice": {
              "d10": 5
            },
            "bonus": 0,
            "damageType": "piercing"
          },
          "elem1": {},
          "elem2": {}
        },
        "healPool": null
      }
    },
    "dicePools": {
      "phys": {
        "dice": {
          "d10": 4
        },
        "bonus": 0,
        "damageType": "piercing"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": true,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 4,
    "aoeShape": "sphere",
    "rangeCells": 12,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": {
      "name": "Çekirge Sürüsü (Insect Plague)",
      "icon": "🦗",
      "color": "#65a30d",
      "radiusCells": 3,
      "duration": 4,
      "damageDice": "4d10",
      "damageType": "piercing",
      "statusPresetId": "status_slowed",
      "description": "Isıran çekirge bulutu: Zorlu arazi oluşturur ve 4d10 Delme hasarı verir.",
      "theme": "bramble"
    },
    "spawnTokenConfig": null,
    "description": "Yırtıcı çekirgelerden oluşan devasa bir bulut çağırarak alandaki herkese 4d10 Delme hasarı verir ve alanı zorlu araziye çevirir!"
  },
  {
    "id": "bg3_mass_cure_wounds",
    "name": "Mass Cure Wounds (Toplu Yara İyileştirme (Mass Cure Wounds))",
    "englishName": "Mass Cure Wounds",
    "turkishName": "Toplu Yara İyileştirme (Mass Cure Wounds)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-mass-cure-wounds-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "heal",
    "subNature": "heal",
    "actionCost": "action",
    "healPool": {
      "dice": {
        "d8": 3
      },
      "bonus": 4
    },
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 5,
    "consumesSpellSlot": true,
    "baseSpellLevel": 5,
    "requiresConcentration": false,
    "slotScaling": {
      "6": {
        "dicePools": {
          "phys": {},
          "elem1": {},
          "elem2": {}
        },
        "healPool": {
          "dice": {
            "d8": 4
          },
          "bonus": 4
        }
      }
    },
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 4,
    "aoeShape": "sphere",
    "rangeCells": 12,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "İlahi bir şifa dalgası yayarak alandaki 6 müttefike kadar herkesi 3d8+Bilgelik Can Puanı iyileştirir!",
    "appliedConditions": []
  },
  {
    "id": "bg3_planar_binding",
    "name": "Planar Binding (Düzlem Bağlaması (Planar Binding))",
    "englishName": "Planar Binding",
    "turkishName": "Düzlem Bağlaması (Planar Binding)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-planar-binding-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "CHR",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "debuff",
    "subNature": "debuff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 5,
    "consumesSpellSlot": true,
    "baseSpellLevel": 5,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_charmed",
        "name": "Büyülenmiş / Dost (Charmed / Dominate)",
        "icon": "💘",
        "color": "#f43f5e",
        "duration": 5,
        "description": "Zihni büyülenmiştir; büyüyü yapana saldıramaz. Hasar alırsa etki kırılabilir.",
        "tags": [
          "charm"
        ],
        "applyOn": "hit",
        "effects": {
          "breakOnDamage": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Başka bir düzlemden gelen bir varlığı (İblis, Elemental, Peri, Melek) iradenize bağlayarak müttefikiniz yapar!",
    "appliedConditions": []
  },
  {
    "id": "bg3_seeming",
    "name": "Seeming (Toplu Kılık Değiştirme (Seeming))",
    "englishName": "Seeming",
    "turkishName": "Toplu Kılık Değiştirme (Seeming)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-seeming-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "buff",
    "subNature": "buff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 5,
    "consumesSpellSlot": true,
    "baseSpellLevel": 5,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_blur",
        "name": "Bulanık Görünüm (Blur)",
        "icon": "🌫️",
        "color": "#94a3b8",
        "duration": 5,
        "description": "Vücudu bulanıklaşır ve dalgalanır; kendisine yapılan tüm saldırılar Dezavantajlı (Disadvantage) olur!",
        "tags": [
          "buff",
          "illusion"
        ],
        "applyOn": "always",
        "effects": {
          "imposeDisadvantageOnAttackers": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 4,
    "aoeShape": "sphere",
    "rangeCells": 9,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Tüm grubunuzun görünümünü büyüyle değiştirir ve yanılsama koruması sağlar.",
    "appliedConditions": []
  },
  {
    "id": "bg3_telekinesis",
    "name": "Telekinesis (Telekinezi (Telekinesis))",
    "englishName": "Telekinesis",
    "turkishName": "Telekinezi (Telekinesis)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-telekinesis-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "STR",
    "attackType": "spell",
    "physicalDamageType": "bludgeoning",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 5,
    "consumesSpellSlot": true,
    "baseSpellLevel": 5,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d8": 3
        },
        "bonus": 0,
        "damageType": "bludgeoning"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "bg3_spell_restrained",
        "key": "restrained",
        "label": "Kısıtlanmış",
        "name": "Kısıtlanmış",
        "icon": "🕸️",
        "category": "debuff",
        "duration": 10,
        "tickTiming": "turn_end",
        "sourceTokenId": null,
        "sourceName": null,
        "saveDc": null,
        "saveAbility": "str",
        "repeatSaveTiming": null,
        "linkedConcentrationId": null,
        "spellName": "Telekinezi (Telekinesis)",
        "locked": false,
        "customRuleText": "Hareket 0 olur. Kendi saldırıları ve DEX save zarları Disadvantage, gelen saldırılar Advantage alır.",
        "effects": {
          "restrained": true,
          "immobilized": true,
          "noMovement": true,
          "movementMultiplier": 0,
          "disadvantageOnAttacks": true,
          "grantAdvantageOnIncomingAttacks": true,
          "saveDisadvantage": [
            "dex"
          ]
        }
      },
      {
        "id": "status_prone",
        "name": "Yere Devrilmiş (Prone)",
        "icon": "🧎",
        "color": "#fb923c",
        "duration": 1,
        "description": "Yere yıkılmıştır; kalkmak hareket hızının yarısını harcar. Kendisine yapılan saldırılar Avantajlıdır, kendi saldırıları Dezavantajlıdır.",
        "tags": [
          "prone",
          "movement"
        ],
        "applyOn": "hit",
        "effects": {
          "grantAdvantageToAttackers": true,
          "disadvantageOnAttacks": true,
          "movementMultiplier": 0.5
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 4,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Zihin gücünüzle bir yaratığı veya dev bir nesneyi kaldırıp fırlatarak 3d8 Ezme hasarı verir, 4 kare uzağa savurur ve Yere Devirir!",
    "appliedConditions": [
      {
        "key": "restrained",
        "label": "Kısıtlanmış",
        "icon": "🕸️",
        "duration": 10,
        "tickTiming": "turn_end",
        "saveAbility": "str",
        "repeatSaveTiming": null
      }
    ]
  },
  {
    "id": "bg3_wall_of_stone",
    "name": "Wall of Stone (Taş Duvarı (Wall of Stone))",
    "englishName": "Wall of Stone",
    "turkishName": "Taş Duvarı (Wall of Stone)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-wall-of-stone-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "hazard",
    "subNature": "hazard",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 5,
    "consumesSpellSlot": true,
    "baseSpellLevel": 5,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 6,
    "aoeShape": "line",
    "rangeCells": 12,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": {
      "name": "Taş Duvarı (Wall of Stone)",
      "icon": "🧱",
      "color": "#78716c",
      "radiusCells": 3,
      "duration": 5,
      "damageDice": "",
      "damageType": "bludgeoning",
      "statusPresetId": "status_blade_ward",
      "description": "Sağlam granit duvar: Geçişi kapatır ve arkasındakilere siper sağlar.",
      "theme": "custom"
    },
    "spawnTokenConfig": null,
    "description": "Savaş alanında düşmanların geçişini ve görüşünü kapatan sağlam bir granit Taş Duvarı yükseltir!",
    "appliedConditions": []
  },
  {
    "id": "bg3_conjure_elemental_air_elemental",
    "name": "Conjure Elemental: Air Elemental (Elemental Çağır: Hava Elementali)",
    "englishName": "Conjure Elemental: Air Elemental",
    "turkishName": "Elemental Çağır: Hava Elementali",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-conjure-elemental-air-elemental-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "summon",
    "subNature": "summon",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 5,
    "consumesSpellSlot": true,
    "baseSpellLevel": 5,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": {
      "name": "Hava Elementali (Air Elemental)",
      "hp": 90,
      "maxHp": 90,
      "ac": 16,
      "color": "#bae6fd",
      "size": 2,
      "notes": "Kasırga ve Yıldırım saldırıları yapan 2x2 Hava Elementali.",
      "assignedAttacks": [
        "preset_atk_longsword"
      ]
    },
    "description": "Şimşek ve kasırga gücüyle saldıran 2x2 boyutunda güçlü bir Hava Elementali (90 HP) çağırır!",
    "appliedConditions": []
  },
  {
    "id": "bg3_conjure_elemental_earth_elemental",
    "name": "Conjure Elemental: Earth Elemental (Elemental Çağır: Toprak Elementali)",
    "englishName": "Conjure Elemental: Earth Elemental",
    "turkishName": "Elemental Çağır: Toprak Elementali",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-conjure-elemental-earth-elemental-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "summon",
    "subNature": "summon",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 5,
    "consumesSpellSlot": true,
    "baseSpellLevel": 5,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": {
      "name": "Toprak Elementali (Earth Elemental)",
      "hp": 126,
      "maxHp": 126,
      "ac": 17,
      "color": "#78716c",
      "size": 2,
      "notes": "Sismik sarsıntı vuran ve düşmanları yere deviren 2x2 Toprak Elementali.",
      "assignedAttacks": [
        "preset_atk_longsword"
      ]
    },
    "description": "Kaya yumruklarıyla düşmanları yere deviren devasa dayanıklılıkta bir Toprak Elementali (126 HP) çağırır!",
    "appliedConditions": []
  },
  {
    "id": "bg3_conjure_elemental_fire_elemental",
    "name": "Conjure Elemental: Fire Elemental (Elemental Çağır: Ateş Elementali)",
    "englishName": "Conjure Elemental: Fire Elemental",
    "turkishName": "Elemental Çağır: Ateş Elementali",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-conjure-elemental-fire-elemental-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "summon",
    "subNature": "summon",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 5,
    "consumesSpellSlot": true,
    "baseSpellLevel": 5,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": {
      "name": "Ateş Elementali (Fire Elemental)",
      "hp": 90,
      "maxHp": 90,
      "ac": 15,
      "color": "#ef4444",
      "size": 2,
      "notes": "Alev püskürten ve yakıcı darbe vuran 2x2 Ateş Elementali.",
      "assignedAttacks": [
        "preset_atk_longsword"
      ]
    },
    "description": "Yanan hedeflere iki kat hasar vuran ve alev patlamaları yaratan 2x2 Ateş Elementali (90 HP) çağırır!",
    "appliedConditions": []
  },
  {
    "id": "bg3_conjure_elemental_water_elemental",
    "name": "Conjure Elemental: Water Elemental (Elemental Çağır: Su Elementali)",
    "englishName": "Conjure Elemental: Water Elemental",
    "turkishName": "Elemental Çağır: Su Elementali",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-conjure-elemental-water-elemental-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "summon",
    "subNature": "summon",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 5,
    "consumesSpellSlot": true,
    "baseSpellLevel": 5,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": {
      "name": "Su Elementali (Water Elemental)",
      "hp": 90,
      "maxHp": 90,
      "ac": 15,
      "color": "#0284c7",
      "size": 2,
      "notes": "Buz nefesi üfleyen ve müttefikleri iyileştirebilen 2x2 Su Elementali.",
      "assignedAttacks": [
        "preset_atk_longsword"
      ]
    },
    "description": "Düşmanları donduran ve üşüten 2x2 boyutunda bir Su Elementali (90 HP) çağırır!",
    "appliedConditions": []
  },
  {
    "id": "bg3_arcane_gate",
    "name": "Arcane Gate (Büyülü Geçit (Arcane Gate))",
    "englishName": "Arcane Gate",
    "turkishName": "Büyülü Geçit (Arcane Gate)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-arcane-gate-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "summon",
    "subNature": "summon",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 6,
    "consumesSpellSlot": true,
    "baseSpellLevel": 6,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 18,
    "deliveryType": "dash",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": {
      "name": "Büyülü Geçit Portalı (Arcane Gate)",
      "hp": 50,
      "maxHp": 50,
      "ac": 15,
      "color": "#818cf8",
      "size": 1,
      "notes": "İki nokta arasında anında geçiş sağlayan portal.",
      "assignedAttacks": [
        "preset_atk_longsword"
      ]
    },
    "description": "Birbirine bağlı iki boyutsal portal açarak savaş alanının bir ucundan diğerine anında ışınlanmayı sağlar!"
  },
  {
    "id": "bg3_blade_barrier",
    "name": "Blade Barrier (Bıçak Bariyeri (Blade Barrier))",
    "englishName": "Blade Barrier",
    "turkishName": "Bıçak Bariyeri (Blade Barrier)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-blade-barrier-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "DEX",
    "attackType": "spell",
    "physicalDamageType": "slashing",
    "actionNature": "damage",
    "subNature": "hazard",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 6,
    "consumesSpellSlot": true,
    "baseSpellLevel": 6,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d10": 6
        },
        "bonus": 0,
        "damageType": "slashing"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_bleeding",
        "name": "Kanama (Bleeding)",
        "icon": "🩸",
        "color": "#dc2626",
        "duration": 2,
        "description": "Tur sonunda 2 Delme/Kanama hasarı alır ve CON kurtarma zarlarında dezavantaj yaşar.",
        "tags": [
          "bleed",
          "dot"
        ],
        "applyOn": "hit",
        "effects": {
          "dotDamage": {
            "min": 2,
            "max": 2,
            "type": "piercing"
          }
        }
      }
    ],
    "halfDamageOnMiss": true,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 6,
    "aoeShape": "line",
    "rangeCells": 12,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": {
      "name": "Bıçak Bariyeri (Blade Barrier)",
      "icon": "⚔️",
      "color": "#e2e8f0",
      "radiusCells": 3,
      "duration": 4,
      "damageDice": "6d10",
      "damageType": "slashing",
      "statusPresetId": "status_bleeding",
      "description": "Dönen jilet keskinliğinde bıçak duvarı: 6d10 Kesme hasarı verir!",
      "theme": "custom"
    },
    "spawnTokenConfig": null,
    "description": "Jilet keskinliğinde dönen büyülü kılıçlardan bir duvar örer; içinden geçenlere 6d10 Kesme (Slashing) hasarı verir!",
    "appliedConditions": []
  },
  {
    "id": "bg3_chain_lightning",
    "name": "Chain Lightning (Zincirleme Yıldırım (Chain Lightning))",
    "englishName": "Chain Lightning",
    "turkishName": "Zincirleme Yıldırım (Chain Lightning)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-chain-lightning-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "DEX",
    "attackType": "spell",
    "physicalDamageType": "lightning",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 6,
    "consumesSpellSlot": true,
    "baseSpellLevel": 6,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d8": 10
        },
        "bonus": 0,
        "damageType": "lightning"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_shocked",
        "name": "Elektrik Şoku (Shocked)",
        "icon": "⚡",
        "color": "#facc15",
        "duration": 1,
        "description": "Reaksiyon (Tepki) kullanamaz ve Çeviklik (DEX) zarlarında dezavantajlıdır.",
        "tags": [
          "lightning"
        ],
        "applyOn": "hit",
        "effects": {
          "noReactions": true
        }
      }
    ],
    "halfDamageOnMiss": true,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 4,
    "isAoe": true,
    "aoeRadius": 4,
    "aoeShape": "sphere",
    "rangeCells": 12,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Ana hedefe çarptıktan sonra çevredeki 3 düşmana daha sıçrayan yıkıcı bir şimşek: Her hedefe 10d8 Yıldırım (Lightning) hasarı verir!",
    "appliedConditions": []
  },
  {
    "id": "bg3_circle_of_death",
    "name": "Circle of Death (Ölüm Çemberi (Circle of Death))",
    "englishName": "Circle of Death",
    "turkishName": "Ölüm Çemberi (Circle of Death)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-circle-of-death-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "CON",
    "attackType": "spell",
    "physicalDamageType": "necrotic",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 6,
    "consumesSpellSlot": true,
    "baseSpellLevel": 6,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d6": 8
        },
        "bonus": 0,
        "damageType": "necrotic"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": true,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 5,
    "aoeShape": "sphere",
    "rangeCells": 12,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Devasa bir negatif enerji küresi patlatarak geniş bir alandaki tüm düşmanlara 8d6 Nekrotik (Necrotic) hasar verir!",
    "appliedConditions": []
  },
  {
    "id": "bg3_conjure_elemental_air_myrmidon",
    "name": "Conjure Elemental: Air Myrmidon (Elit Elemental Çağır: Hava Myrmidonu (Seviye 6))",
    "englishName": "Conjure Elemental: Air Myrmidon",
    "turkishName": "Elit Elemental Çağır: Hava Myrmidonu (Seviye 6)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-conjure-elemental-air-myrmidon-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "summon",
    "subNature": "summon",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 6,
    "consumesSpellSlot": true,
    "baseSpellLevel": 6,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": {
      "name": "Hava Myrmidonu (Air Myrmidon)",
      "hp": 118,
      "maxHp": 118,
      "ac": 18,
      "color": "#38bdf8",
      "size": 2,
      "notes": "Elektrikli gürz kullanan, uçan ve sersemleten elit Hava Myrmidonu.",
      "assignedAttacks": [
        "preset_atk_warhammer",
        "bg3_shocking_grasp",
        "bg3_misty_step"
      ]
    },
    "description": "6. Seviye elit çağrı: Elektrikli gürzüyle düşmanları Sersemleten (Stunned) zırhlı Hava Myrmidonu (118 HP, 18 AC) çağırır!",
    "appliedConditions": []
  },
  {
    "id": "bg3_conjure_elemental_earth_myrmidon",
    "name": "Conjure Elemental: Earth Myrmidon (Elit Elemental Çağır: Toprak Myrmidonu (Seviye 6))",
    "englishName": "Conjure Elemental: Earth Myrmidon",
    "turkishName": "Elit Elemental Çağır: Toprak Myrmidonu (Seviye 6)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-conjure-elemental-earth-myrmidon-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "summon",
    "subNature": "summon",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 6,
    "consumesSpellSlot": true,
    "baseSpellLevel": 6,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": {
      "name": "Toprak Myrmidonu (Earth Myrmidon)",
      "hp": 148,
      "maxHp": 148,
      "ac": 19,
      "color": "#a8a29e",
      "size": 2,
      "notes": "Gök gürültüsü çekici kullanan zırhlı Toprak Myrmidonu.",
      "assignedAttacks": [
        "preset_atk_warhammer",
        "preset_atk_greatsword"
      ]
    },
    "description": "6. Seviye elit çağrı: Yıkıcı çekiciyle düşmanları yere deviren ağır zırhlı Toprak Myrmidonu (148 HP, 19 AC) çağırır!",
    "appliedConditions": []
  },
  {
    "id": "bg3_conjure_elemental_fire_myrmidon",
    "name": "Conjure Elemental: Fire Myrmidon (Elit Elemental Çağır: Ateş Myrmidonu (Seviye 6))",
    "englishName": "Conjure Elemental: Fire Myrmidon",
    "turkishName": "Elit Elemental Çağır: Ateş Myrmidonu (Seviye 6)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-conjure-elemental-fire-myrmidon-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "summon",
    "subNature": "summon",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 6,
    "consumesSpellSlot": true,
    "baseSpellLevel": 6,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": {
      "name": "Ateş Myrmidonu (Fire Myrmidon)",
      "hp": 118,
      "maxHp": 118,
      "ac": 18,
      "color": "#f97316",
      "size": 2,
      "notes": "Kendini Haste ile hızlandıran ve ateş palası kullanan elit Ateş Myrmidonu.",
      "assignedAttacks": [
        "atk_preset_flame_sword",
        "bg3_scorching_ray"
      ]
    },
    "description": "6. Seviye elit çağrı: Çift ateş palası kullanan ve Haste açabilen zırhlı Ateş Myrmidonu (118 HP, 18 AC) çağırır!",
    "appliedConditions": []
  },
  {
    "id": "bg3_conjure_elemental_water_myrmidon",
    "name": "Conjure Elemental: Water Myrmidon (Elit Elemental Çağır: Su Myrmidonu (Seviye 6))",
    "englishName": "Conjure Elemental: Water Myrmidon",
    "turkishName": "Elit Elemental Çağır: Su Myrmidonu (Seviye 6)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-conjure-elemental-water-myrmidon-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "summon",
    "subNature": "summon",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 6,
    "consumesSpellSlot": true,
    "baseSpellLevel": 6,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": {
      "name": "Su Myrmidonu (Water Myrmidon)",
      "hp": 118,
      "maxHp": 118,
      "ac": 18,
      "color": "#0ea5e9",
      "size": 2,
      "notes": "Üç dişli mızrak kullanan ve şifa buharı yayan elit Su Myrmidonu.",
      "assignedAttacks": [
        "preset_atk_warhammer",
        "bg3_ray_of_frost"
      ]
    },
    "description": "6. Seviye elit çağrı: Patlayıcı buz mızrakları atan ve geniş alanda şifa buharı yayan Su Myrmidonu (118 HP, 18 AC) çağırır!",
    "appliedConditions": []
  },
  {
    "id": "bg3_create_undead",
    "name": "Create Undead (Ölümsüz Yarat: Mumya (Create Undead))",
    "englishName": "Create Undead",
    "turkishName": "Ölümsüz Yarat: Mumya (Create Undead)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-create-undead-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "summon",
    "subNature": "summon",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 6,
    "consumesSpellSlot": true,
    "baseSpellLevel": 6,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 9,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": {
      "name": "Kadim Mumya (Create Undead)",
      "hp": 85,
      "maxHp": 85,
      "ac": 15,
      "color": "#ca8a04",
      "size": 1,
      "notes": "Korku salan ve çürütücü darbeler vuran güçlü Mumya hizmetkar.",
      "assignedAttacks": [
        "preset_atk_longsword"
      ]
    },
    "description": "Karanlık nekromansi ile emrinizde savaşacak çok güçlü bir Kadim Mumya (85 HP) diriltir!",
    "appliedConditions": []
  },
  {
    "id": "bg3_disintegrate",
    "name": "Disintegrate (Atomlarına Ayır / Yok Et (Disintegrate))",
    "englishName": "Disintegrate",
    "turkishName": "Atomlarına Ayır / Yok Et (Disintegrate)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-disintegrate-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "DEX",
    "attackType": "spell",
    "physicalDamageType": "force",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 6,
    "consumesSpellSlot": true,
    "baseSpellLevel": 6,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d6": 10
        },
        "bonus": 40,
        "damageType": "force"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "İnce yeşil bir yıkım ışını fırlatarak hedefe 10d6+40 (50-100) Kuvvet (Force) hasarı verir! 0 HP'ye düşen hedef küle dönüşür!",
    "appliedConditions": []
  },
  {
    "id": "bg3_eyebite",
    "name": "Eyebite (Kem Göz (Eyebite))",
    "englishName": "Eyebite",
    "turkishName": "Kem Göz (Eyebite)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-eyebite-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "WIS",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "debuff",
    "subNature": "debuff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 6,
    "consumesSpellSlot": true,
    "baseSpellLevel": 6,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "bg3_spell_frightened",
        "key": "frightened",
        "label": "Korkmuş",
        "name": "Korkmuş",
        "icon": "😱",
        "category": "debuff",
        "duration": 10,
        "tickTiming": "turn_end",
        "sourceTokenId": null,
        "sourceName": null,
        "saveDc": null,
        "saveAbility": "wis",
        "repeatSaveTiming": null,
        "linkedConcentrationId": null,
        "spellName": "Kem Göz (Eyebite)",
        "locked": false,
        "customRuleText": "Saldırı zarlarında Disadvantage alır.",
        "effects": {
          "frightened": true,
          "disadvantageOnAttacks": true
        }
      },
      {
        "id": "status_asleep",
        "name": "Uykuda (Sleeping / Eyebite Asleep)",
        "icon": "💤",
        "color": "#818cf8",
        "duration": 3,
        "description": "Derin uykudadır; aksiyon ve hareket yapamaz. Kendisine yapılan ilk saldırı Otomatik Kritik vurur ve hedefi uyandırır!",
        "tags": [
          "sleep",
          "charm"
        ],
        "applyOn": "hit",
        "effects": {
          "noActions": true,
          "noReactions": true,
          "immobilized": true,
          "movementMultiplier": 0,
          "grantAdvantageToAttackers": true,
          "autoCritWhenHit": true,
          "breakOnDamage": true
        }
      },
      {
        "id": "status_eyebite_panicked",
        "name": "Kem Göz: Panik & Hastalık (Eyebite)",
        "icon": "👁️",
        "color": "#10b981",
        "duration": 3,
        "description": "Karanlık bakışlarla sarsılmıştır; tüm saldırılarında Dezavantaj alır ve hızı yarıya düşer.",
        "tags": [
          "fear",
          "disease"
        ],
        "applyOn": "hit",
        "effects": {
          "disadvantageOnAttacks": true,
          "movementMultiplier": 0.5
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Gözleriniz korkunç bir karanlıkla parlar: Bakışınızla düşmanı Uykuya daldırır (Asleep), Paniğe sokar veya Hastalandırırsınız!",
    "appliedConditions": [
      {
        "key": "frightened",
        "label": "Korkmuş",
        "icon": "😱",
        "duration": 10,
        "tickTiming": "turn_end",
        "saveAbility": "wis",
        "repeatSaveTiming": null
      }
    ]
  },
  {
    "id": "bg3_eyebite_sickened",
    "name": "Eyebite: Sickened (Kem Göz: Hastalık Bakışı (Eyebite: Sickened))",
    "englishName": "Eyebite: Sickened",
    "turkishName": "Kem Göz: Hastalık Bakışı (Eyebite: Sickened)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-eyebite-sickened-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "WIS",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "debuff",
    "subNature": "debuff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 6,
    "consumesSpellSlot": true,
    "baseSpellLevel": 6,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_ray_of_sickness",
        "name": "Hastalık Işını (Ray of Sickness)",
        "icon": "🤢",
        "color": "#16a34a",
        "duration": 3,
        "description": "Zehirlenmiştir; tüm saldırı zarlarında ve yetenek kontrollerinde dezavantaj alır.",
        "tags": [
          "poison",
          "disease"
        ],
        "applyOn": "hit",
        "effects": {
          "disadvantageOnAttacks": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Karanlık bakışınızla düşmanı hastalandırırsınız: Tüm saldırı zarlarında ve yetenek kontrollerinde Dezavantaj alır!",
    "appliedConditions": []
  },
  {
    "id": "bg3_eyebite_panicked",
    "name": "Eyebite: Panicked (Kem Göz: Panik Bakışı (Eyebite: Panicked))",
    "englishName": "Eyebite: Panicked",
    "turkishName": "Kem Göz: Panik Bakışı (Eyebite: Panicked)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-eyebite-panicked-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "WIS",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "debuff",
    "subNature": "debuff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 6,
    "consumesSpellSlot": true,
    "baseSpellLevel": 6,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "bg3_spell_frightened",
        "key": "frightened",
        "label": "Korkmuş",
        "name": "Korkmuş",
        "icon": "😱",
        "category": "debuff",
        "duration": 10,
        "tickTiming": "turn_end",
        "sourceTokenId": null,
        "sourceName": null,
        "saveDc": null,
        "saveAbility": "wis",
        "repeatSaveTiming": null,
        "linkedConcentrationId": null,
        "spellName": "Kem Göz: Panik Bakışı (Eyebite: Panicked)",
        "locked": false,
        "customRuleText": "Saldırı zarlarında Disadvantage alır.",
        "effects": {
          "frightened": true,
          "disadvantageOnAttacks": true
        }
      },
      {
        "id": "status_eyebite_panicked",
        "name": "Kem Göz: Panik & Hastalık (Eyebite)",
        "icon": "👁️",
        "color": "#10b981",
        "duration": 3,
        "description": "Karanlık bakışlarla sarsılmıştır; tüm saldırılarında Dezavantaj alır ve hızı yarıya düşer.",
        "tags": [
          "fear",
          "disease"
        ],
        "applyOn": "hit",
        "effects": {
          "disadvantageOnAttacks": true,
          "movementMultiplier": 0.5
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Karanlık bakışınızla düşmanı derin bir paniğe sokarsınız: Korkudan (Frightened) titrer ve hızla sizden uzağa kaçar!",
    "appliedConditions": [
      {
        "key": "frightened",
        "label": "Korkmuş",
        "icon": "😱",
        "duration": 10,
        "tickTiming": "turn_end",
        "saveAbility": "wis",
        "repeatSaveTiming": null
      }
    ]
  },
  {
    "id": "bg3_eyebite_asleep",
    "name": "Eyebite: Asleep (Kem Göz: Uyku Bakışı (Eyebite: Asleep))",
    "englishName": "Eyebite: Asleep",
    "turkishName": "Kem Göz: Uyku Bakışı (Eyebite: Asleep)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-eyebite-asleep-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "WIS",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "debuff",
    "subNature": "debuff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 6,
    "consumesSpellSlot": true,
    "baseSpellLevel": 6,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_asleep",
        "name": "Uykuda (Sleeping / Eyebite Asleep)",
        "icon": "💤",
        "color": "#818cf8",
        "duration": 3,
        "description": "Derin uykudadır; aksiyon ve hareket yapamaz. Kendisine yapılan ilk saldırı Otomatik Kritik vurur ve hedefi uyandırır!",
        "tags": [
          "sleep",
          "charm"
        ],
        "applyOn": "hit",
        "effects": {
          "noActions": true,
          "noReactions": true,
          "immobilized": true,
          "movementMultiplier": 0,
          "grantAdvantageToAttackers": true,
          "autoCritWhenHit": true,
          "breakOnDamage": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Karanlık bakışınızla düşmanı anında derin bir Uykuya (Asleep) daldırırsınız! İlk darbe Otomatik Kritik (2x) vurur!",
    "appliedConditions": []
  },
  {
    "id": "bg3_flesh_to_stone",
    "name": "Flesh to Stone (Eti Taşa Çevir (Flesh to Stone))",
    "englishName": "Flesh to Stone",
    "turkishName": "Eti Taşa Çevir (Flesh to Stone)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-flesh-to-stone-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "CON",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "debuff",
    "subNature": "debuff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 6,
    "consumesSpellSlot": true,
    "baseSpellLevel": 6,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_petrified",
        "name": "Taşlaşmış (Flesh to Stone / Petrified)",
        "icon": "🗿",
        "color": "#78716c",
        "duration": 4,
        "description": "Taşa dönüşmüştür! Aksiyon ve hareket yapamaz, tüm hasarlara karşı Dirençlidir (0.5x), Zehir/Hastalığa bağışıktır.",
        "tags": [
          "petrification"
        ],
        "applyOn": "hit",
        "effects": {
          "noActions": true,
          "noReactions": true,
          "immobilized": true,
          "movementMultiplier": 0,
          "res_all": true,
          "immune_poison": true,
          "grantAdvantageToAttackers": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Hedefin etini kaskatı kayaya dönüştürerek onu Taşlaştırır (Petrified); kıpırdayamaz ve aksiyon alamaz!",
    "appliedConditions": []
  },
  {
    "id": "bg3_globe_of_invulnerability",
    "name": "Globe of Invulnerability (Dokunulmazlık Küresi (Globe of Invulnerability))",
    "englishName": "Globe of Invulnerability",
    "turkishName": "Dokunulmazlık Küresi (Globe of Invulnerability)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-globe-of-invulnerability-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "hazard",
    "subNature": "hazard",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 6,
    "consumesSpellSlot": true,
    "baseSpellLevel": 6,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_globe_invulnerability",
        "name": "Dokunulmazlık Küresi (Globe of Invulnerability)",
        "icon": "🌐",
        "color": "#38bdf8",
        "duration": 3,
        "description": "Aşılmaz bir büyü küresi içindedir; dışarıdan gelen tüm hasarlara karşı Tam Bağışıktır (0 hasar alır)!",
        "tags": [
          "buff",
          "ward"
        ],
        "applyOn": "always",
        "effects": {
          "shelter": true,
          "immune_all": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 3,
    "aoeShape": "sphere",
    "rangeCells": 6,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": {
      "name": "Dokunulmazlık Küresi (Invulnerability)",
      "icon": "🌐",
      "color": "#38bdf8",
      "radiusCells": 2,
      "duration": 3,
      "damageDice": "",
      "damageType": "force",
      "statusPresetId": "status_globe_invulnerability",
      "description": "Aşılmaz bariyer: Kürenin içindeki herkes tüm hasarlara karşı Tam Bağışıktır!",
      "theme": "lightning"
    },
    "spawnTokenConfig": null,
    "description": "Etrafınızda parıldayan aşılmaz bir bariyer açar: Kürenin içindekiler dışarıdan gelen TÜM HASARLARA KARŞI TAM BAĞIŞIKTIR!",
    "appliedConditions": []
  },
  {
    "id": "bg3_harm",
    "name": "Harm (İlahi Yıkım / Harm (Harm))",
    "englishName": "Harm",
    "turkishName": "İlahi Yıkım / Harm (Harm)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-harm-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "CON",
    "attackType": "spell",
    "physicalDamageType": "necrotic",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 6,
    "consumesSpellSlot": true,
    "baseSpellLevel": 6,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d6": 14
        },
        "bonus": 0,
        "damageType": "necrotic"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": true,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": true,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Hedefe ölümcül bir hastalık salarak 14d6 Nekrotik hasar verir ve verilen hasar kadar hedefin MAKSİMUM CAN PUANINI düşürür!",
    "appliedConditions": []
  },
  {
    "id": "bg3_heal",
    "name": "Heal (Tam Şifa (Heal))",
    "englishName": "Heal",
    "turkishName": "Tam Şifa (Heal)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-heal-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "heal",
    "subNature": "cleanse",
    "actionCost": "action",
    "healPool": {
      "dice": {},
      "bonus": 70
    },
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 6,
    "consumesSpellSlot": true,
    "baseSpellLevel": 6,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [
      "blindness",
      "disease",
      "poison",
      "bleed"
    ],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Muazzam pozitif enerji akışıyla hedefi anında +70 Can Puanı (HP) iyileştirir ve tüm Körlük, Zehir ve Hastalıkları temizler!",
    "appliedConditions": []
  },
  {
    "id": "bg3_heroes_feast",
    "name": "Heroes' Feast (Kahramanlar Şöleni (Heroes' Feast))",
    "englishName": "Heroes' Feast",
    "turkishName": "Kahramanlar Şöleni (Heroes' Feast)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-heroes-feast-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "heal",
    "subNature": "hybrid",
    "actionCost": "action",
    "healPool": {
      "dice": {
        "d10": 2
      },
      "bonus": 5
    },
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 6,
    "consumesSpellSlot": true,
    "baseSpellLevel": 6,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_heroes_feast",
        "name": "Kahramanlar Şöleni (Heroes' Feast)",
        "icon": "🍗",
        "color": "#eab308",
        "duration": 10,
        "description": "Muazzam şölen: Maksimum Can +12 artar, Zehir hasarına Tam Bağışıklık ve saldırılarda Avantaj kazanır!",
        "tags": [
          "buff",
          "feast"
        ],
        "applyOn": "always",
        "effects": {
          "increaseMaxHp": 12,
          "tempHp": 12,
          "immune_poison": true,
          "advantageOnAttacks": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 5,
    "aoeShape": "sphere",
    "rangeCells": 6,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [
      "poison",
      "disease",
      "fear"
    ],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Muhteşem bir şölen sofrası kurar: Tüm müttefiklerin Maksimum Canı +12 artar, Zehir ve Korkuya tam bağışıklık ve Bilgelik Avantajı kazanırlar!",
    "appliedConditions": []
  },
  {
    "id": "bg3_otiluke_s_freezing_sphere",
    "name": "Otiluke's Freezing Sphere (Otiluke'un Dondurucu Küresi (Freezing Sphere))",
    "englishName": "Otiluke's Freezing Sphere",
    "turkishName": "Otiluke'un Dondurucu Küresi (Freezing Sphere)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-otilukes-freezing-sphere-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "CON",
    "attackType": "spell",
    "physicalDamageType": "cold",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 6,
    "consumesSpellSlot": true,
    "baseSpellLevel": 6,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d6": 10
        },
        "bonus": 0,
        "damageType": "cold"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_chilled",
        "name": "Üşümüş / Buz Tutmuş (Chilled)",
        "icon": "🥶",
        "color": "#60a5fa",
        "duration": 2,
        "description": "Buz hasarına karşı Zafiyetli (2x), Ateş hasarına karşı Dirençli olur ve hızı yavaşlar.",
        "tags": [
          "cold",
          "movement"
        ],
        "applyOn": "hit",
        "effects": {
          "vuln_cold": true,
          "res_fire": true,
          "movementMultiplier": 0.5
        }
      }
    ],
    "halfDamageOnMiss": true,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 5,
    "aoeShape": "sphere",
    "rangeCells": 12,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Dondurucu soğuklukta bir küre fırlatarak patlama alanındaki herkese 10d6 Buz (Cold) hasarı verir!",
    "appliedConditions": []
  },
  {
    "id": "bg3_otto_s_irresistible_dance",
    "name": "Otto's Irresistible Dance (Otto'nun Durdurulamaz Dansı (Otto's Irresistible Dance))",
    "englishName": "Otto's Irresistible Dance",
    "turkishName": "Otto'nun Durdurulamaz Dansı (Otto's Irresistible Dance)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-ottos-irresistible-dance-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "debuff",
    "subNature": "debuff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 6,
    "consumesSpellSlot": true,
    "baseSpellLevel": 6,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "bg3_spell_dazed",
        "key": "dazed",
        "label": "Şaşkın",
        "name": "Şaşkın",
        "icon": "🤯",
        "category": "debuff",
        "duration": 10,
        "tickTiming": "turn_end",
        "sourceTokenId": null,
        "sourceName": null,
        "saveDc": null,
        "saveAbility": null,
        "repeatSaveTiming": null,
        "linkedConcentrationId": null,
        "spellName": "Otto'nun Durdurulamaz Dansı (Otto's Irresistible Dance)",
        "locked": false,
        "customRuleText": "Reaction kullanamaz, WIS save zarlarında Disadvantage alır, pozitif DEX AC bonusu devre dışı kalır.",
        "effects": {
          "dazed": true,
          "noReaction": true,
          "saveDisadvantage": [
            "wis"
          ],
          "disablePositiveDexAc": true
        }
      },
      {
        "id": "status_ottos_dance",
        "name": "Durdurulamaz Dans (Otto's Irresistible Dance)",
        "icon": "💃",
        "color": "#ec4899",
        "duration": 3,
        "description": "İstemsizce dans eder! Hareket edemez, aksiyon yapamaz, saldırıları Dezavantajlıdır ve kendisine saldırılar Avantajlıdır.",
        "tags": [
          "charm",
          "movement"
        ],
        "applyOn": "always",
        "effects": {
          "noActions": true,
          "immobilized": true,
          "movementMultiplier": 0,
          "disadvantageOnAttacks": true,
          "grantAdvantageToAttackers": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "KURTARMA ZARI OLMAKSIZIN (Otomatik İsabet) hedefi komik bir dansa zorlar; hareket ve aksiyon yapamaz, ona yapılan saldırılar Avantajlıdır!",
    "appliedConditions": [
      {
        "key": "dazed",
        "label": "Şaşkın",
        "icon": "🤯",
        "duration": 10,
        "tickTiming": "turn_end",
        "saveAbility": null,
        "repeatSaveTiming": null
      }
    ]
  },
  {
    "id": "bg3_planar_ally",
    "name": "Planar Ally (Düzlem Müttefiki Çağır (Planar Ally))",
    "englishName": "Planar Ally",
    "turkishName": "Düzlem Müttefiki Çağır (Planar Ally)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-planar-ally-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "summon",
    "subNature": "summon",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 6,
    "consumesSpellSlot": true,
    "baseSpellLevel": 6,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": {
      "name": "Düzlem Müttefiki (Deva / Cambion / Djinni)",
      "hp": 120,
      "maxHp": 120,
      "ac": 18,
      "color": "#f59e0b",
      "size": 1,
      "notes": "İlahi Deva meleği, cehennem Cambion'u veya element Djinni'si.",
      "assignedAttacks": [
        "preset_atk_longsword"
      ]
    },
    "description": "Diğer düzlemlerden efsanevi bir müttefik (Deva Meleği, Cambion İblisi veya Djinni Cini - 120 HP) çağırır!",
    "appliedConditions": []
  },
  {
    "id": "bg3_sunbeam",
    "name": "Sunbeam (Güneş Işını (Sunbeam))",
    "englishName": "Sunbeam",
    "turkishName": "Güneş Işını (Sunbeam)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-sunbeam-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "CON",
    "attackType": "spell",
    "physicalDamageType": "radiant",
    "actionNature": "damage",
    "subNature": "damage",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 6,
    "consumesSpellSlot": true,
    "baseSpellLevel": 6,
    "requiresConcentration": true,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d8": 6
        },
        "bonus": 0,
        "damageType": "radiant"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "bg3_spell_blinded",
        "key": "blinded",
        "label": "Kör",
        "name": "Kör",
        "icon": "🙈",
        "category": "debuff",
        "duration": 1,
        "tickTiming": "turn_end",
        "sourceTokenId": null,
        "sourceName": null,
        "saveDc": null,
        "saveAbility": "con",
        "repeatSaveTiming": null,
        "linkedConcentrationId": null,
        "spellName": "Güneş Işını (Sunbeam)",
        "locked": false,
        "customRuleText": "Kendi saldırıları Disadvantage, gelen saldırılar Advantage alır.",
        "effects": {
          "blinded": true,
          "disadvantageOnAttacks": true,
          "grantAdvantageOnIncomingAttacks": true
        }
      }
    ],
    "halfDamageOnMiss": true,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 8,
    "aoeShape": "line",
    "rangeCells": 12,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Avucunuzdan kavurucu bir güneş ışığı hattı fırlatarak çizgi üzerindeki tüm düşmanlara 6d8 Işıltı (Radiant) hasarı verir ve Kör eder!",
    "appliedConditions": [
      {
        "key": "blinded",
        "label": "Kör",
        "icon": "🙈",
        "duration": 1,
        "tickTiming": "turn_end",
        "saveAbility": "con",
        "repeatSaveTiming": null
      }
    ]
  },
  {
    "id": "bg3_wall_of_ice",
    "name": "Wall of Ice (Buz Duvarı (Wall of Ice))",
    "englishName": "Wall of Ice",
    "turkishName": "Buz Duvarı (Wall of Ice)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-wall-of-ice-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "DEX",
    "attackType": "spell",
    "physicalDamageType": "cold",
    "actionNature": "damage",
    "subNature": "hazard",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 6,
    "consumesSpellSlot": true,
    "baseSpellLevel": 6,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d6": 10
        },
        "bonus": 0,
        "damageType": "cold"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_chilled",
        "name": "Üşümüş / Buz Tutmuş (Chilled)",
        "icon": "🥶",
        "color": "#60a5fa",
        "duration": 2,
        "description": "Buz hasarına karşı Zafiyetli (2x), Ateş hasarına karşı Dirençli olur ve hızı yavaşlar.",
        "tags": [
          "cold",
          "movement"
        ],
        "applyOn": "hit",
        "effects": {
          "vuln_cold": true,
          "res_fire": true,
          "movementMultiplier": 0.5
        }
      }
    ],
    "halfDamageOnMiss": true,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 6,
    "aoeShape": "line",
    "rangeCells": 12,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": {
      "name": "Buz Duvarı (Wall of Ice)",
      "icon": "🧊",
      "color": "#38bdf8",
      "radiusCells": 3,
      "duration": 4,
      "damageDice": "10d6",
      "damageType": "cold",
      "statusPresetId": "status_chilled",
      "description": "Kalın buz bariyeri: 10d6 Buz hasarı verir ve dondurucu soğuk yayar.",
      "theme": "ice"
    },
    "spawnTokenConfig": null,
    "description": "Devasa bir Buz Duvarı yükselterek alandaki düşmanlara 10d6 Buz (Cold) hasarı verir ve alanı dondurucu sisle kaplar!",
    "appliedConditions": []
  },
  {
    "id": "bg3_wall_of_thorns",
    "name": "Wall of Thorns (Diken Duvarı (Wall of Thorns))",
    "englishName": "Wall of Thorns",
    "turkishName": "Diken Duvarı (Wall of Thorns)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-wall-of-thorns-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "DEX",
    "attackType": "spell",
    "physicalDamageType": "piercing",
    "actionNature": "damage",
    "subNature": "hazard",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 6,
    "consumesSpellSlot": true,
    "baseSpellLevel": 6,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {
        "dice": {
          "d8": 7
        },
        "bonus": 0,
        "damageType": "piercing"
      },
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_entangled",
        "name": "Dolaşmış / Sarmaşık (Entangled)",
        "icon": "🌿",
        "color": "#15803d",
        "duration": 2,
        "description": "Sarmaşıklarla yere sabitlenmiştir! Hareket edemez (0x), saldırıları Dezavantajlıdır ve kendisine yapılan saldırılar Avantajlıdır.",
        "tags": [
          "restrained",
          "movement"
        ],
        "applyOn": "hit",
        "effects": {
          "immobilized": true,
          "movementMultiplier": 0,
          "disadvantageOnAttacks": true,
          "grantAdvantageToAttackers": true
        }
      }
    ],
    "halfDamageOnMiss": true,
    "autoHit": false,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 6,
    "aoeShape": "line",
    "rangeCells": 12,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": {
      "name": "Diken Duvarı (Wall of Thorns)",
      "icon": "🥀",
      "color": "#15803d",
      "radiusCells": 3,
      "duration": 4,
      "damageDice": "7d8",
      "damageType": "piercing",
      "statusPresetId": "status_entangled",
      "description": "Jilet keskinliğinde dikenli çalı duvarı: 7d8 Delme hasarı verir ve sabitler.",
      "theme": "bramble"
    },
    "spawnTokenConfig": null,
    "description": "Jilet kadar keskin dikenlerle dolu bir çalı duvarı örerek içindeki herkese 7d8 Delme (Piercing) hasarı verir ve sarmaşıklarla sabitler!",
    "appliedConditions": []
  },
  {
    "id": "bg3_wind_walk",
    "name": "Wind Walk (Rüzgar Yürüyüşü (Wind Walk))",
    "englishName": "Wind Walk",
    "turkishName": "Rüzgar Yürüyüşü (Wind Walk)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-wind-walk-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "buff",
    "subNature": "buff",
    "actionCost": "action",
    "healPool": null,
    "healTarget": "target",
    "lifestealPercent": 0,
    "spellLevel": 6,
    "consumesSpellSlot": true,
    "baseSpellLevel": 6,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [
      {
        "id": "status_gaseous_form",
        "name": "Gaz Formu / Rüzgar Yürüyüşü (Gaseous Form / Wind Walk)",
        "icon": "☁️",
        "color": "#cbd5e1",
        "duration": 5,
        "description": "Sis bulutuna dönüşür: Tüm hasarlara karşı Dirençlidir (0.5x), uçabilir ve kendisine saldırılar Dezavantajlıdır.",
        "tags": [
          "buff",
          "transformation"
        ],
        "applyOn": "always",
        "effects": {
          "res_all": true,
          "imposeDisadvantageOnAttackers": true,
          "movementMultiplier": 1.5
        }
      },
      {
        "id": "status_haste",
        "name": "Hızlandırılmış (Haste)",
        "icon": "⚡",
        "color": "#fbbf24",
        "duration": 5,
        "description": "İnanılmaz hıza kavuşur! Hareket hızı 2 katına çıkar (2x), AC +2 artar ve saldırılarda Avantaj kazanır.",
        "tags": [
          "buff",
          "movement"
        ],
        "applyOn": "always",
        "effects": {
          "movementMultiplier": 2,
          "acBonus": 2,
          "advantageOnAttacks": true
        }
      }
    ],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": true,
    "aoeRadius": 4,
    "aoeShape": "sphere",
    "rangeCells": 6,
    "deliveryType": "ranged_aoe",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Sizi ve tüm müttefiklerinizi hızlı rüzgar bulutlarına dönüştürür: Uçabilirsiniz, hızınız 2x artar ve tüm hasarlara Direnç (0.5x) kazanırsınız!",
    "appliedConditions": []
  },
  {
    "id": "bg3_spiritual_weapon",
    "name": "Spiritual Weapon (Ruhani Silah)",
    "englishName": "Spiritual Weapon",
    "turkishName": "Ruhani Silah (Spiritual Weapon)",
    "school": "Evocation",
    "iconUrl": "/icons/spells/bg3-magic-weapon-icon_HmUF.avif",
    "stat": "WIS",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "force",
    "actionNature": "summon",
    "subNature": "summon",
    "actionCost": "bonus",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 2,
    "consumesSpellSlot": true,
    "baseSpellLevel": 2,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "sphere",
    "rangeCells": 12,
    "deliveryType": "projectile",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": {
      "presetId": "summon_spiritual_weapon",
      "name": "Ruhani Silah (Spiritual Weapon)",
      "hp": 25,
      "ac": 15,
      "size": 50,
      "color": "#fde047",
      "icon": "🗡️",
      "stats": {
        "str": 16,
        "dex": 12,
        "con": 14,
        "int": 10,
        "wis": 18,
        "chr": 10
      },
      "assignedAttacks": [
        "preset_atk_greatsword"
      ]
    },
    "description": "Haritada seçtiğiniz konuma sizin için savaşan uçan bir Ruhani Silah (Spiritual Weapon) çağırır!",
    "appliedConditions": []
  },
  {
    "id": "bg3_shield",
    "name": "Shield (Büyü Kalkanı (+5 AC))",
    "englishName": "Shield",
    "turkishName": "Büyü Kalkanı (Shield)",
    "school": "Abjuration",
    "iconUrl": "/icons/spells/bg3-shield-of-faith-icon_HmUF.avif",
    "stat": "INT",
    "saveStat": "",
    "attackType": "spell",
    "physicalDamageType": "magic",
    "actionNature": "buff",
    "subNature": "buff",
    "actionCost": "reaction",
    "reactionKey": "shield",
    "healPool": null,
    "healTarget": "self",
    "lifestealPercent": 0,
    "spellLevel": 1,
    "consumesSpellSlot": true,
    "baseSpellLevel": 1,
    "requiresConcentration": false,
    "slotScaling": {},
    "dicePools": {
      "phys": {},
      "elem1": {},
      "elem2": {}
    },
    "statusEffectsToApply": [],
    "halfDamageOnMiss": false,
    "autoHit": true,
    "extraDamage": 0,
    "attackCount": 1,
    "isAoe": false,
    "aoeRadius": 1,
    "aoeShape": "none",
    "rangeCells": 0,
    "deliveryType": "normal",
    "dashWidth": 50,
    "pushCells": 0,
    "pullCells": 0,
    "cleanseTags": [],
    "reviveDead": false,
    "reduceMaxHp": false,
    "spawnTerrainConfig": null,
    "spawnTokenConfig": null,
    "description": "Tepki (Reaction) olarak bir sonraki turunun başına kadar +5 AC kazandıran görünmez bir büyü kalkanı örer ve tetikleyen saldırıyı ISKA'ya çevirir!",
    "appliedConditions": []
  }
];

module.exports = {
  COMPREHENSIVE_STATUS_PRESETS,
  COMPREHENSIVE_TOKEN_PRESETS,
  COMPREHENSIVE_ATTACK_PRESETS
};
