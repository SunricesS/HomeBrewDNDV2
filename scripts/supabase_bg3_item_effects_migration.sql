-- ============================================================
-- WebDND: Kompleks Eşya Efektleri Motoru (item_effects) Migrasyonu
-- NOT: Eski (legacy) tablolara (public.characters, public.token_presets) KESİNLİKLE dokunmaz.
-- ============================================================

-- 1. bg3_items tablosuna kompleks efekt JSONB sütunu (ve yoksa is_player_visible)
ALTER TABLE public.bg3_items
  ADD COLUMN IF NOT EXISTS item_effects JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.bg3_items
  ADD COLUMN IF NOT EXISTS is_player_visible BOOLEAN NOT NULL DEFAULT false;

-- 2. Eşyadan gelen şarjlı aktif yeteneklerin kalan kullanımlarını saklama sütunları
ALTER TABLE public.bg3_characters
  ADD COLUMN IF NOT EXISTS item_ability_uses JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.bg3_npcs
  ADD COLUMN IF NOT EXISTS item_ability_uses JSONB NOT NULL DEFAULT '{}'::jsonb;

-- 3. Performans için GIN indeksi
CREATE INDEX IF NOT EXISTS idx_bg3_items_item_effects_gin
  ON public.bg3_items USING gin (item_effects);

-- 4. Test / Örnek Kompleks BG3 Eşyaları (Tamamı Sadece DM / Gizli: is_player_visible = false)
INSERT INTO public.bg3_items (
  id, slug, name, item_type, rarity, description, weight, value_gp, slot_hint,
  weapon_data, armor_data, stat_bonuses, item_effects, is_system_default, is_player_visible
)
VALUES
(
  '00000000-0000-4000-8000-000000009001',
  'bg3_item_acid_seal_ring',
  'Asitli Mührün Yüzüğü',
  'accessory',
  'uncommon',
  'Silah saldırılarına isabet ettiğinde her vuruşta ekstra +2 Asit hasarı ekler.',
  0.1,
  320,
  'ring',
  NULL,
  NULL,
  '{}'::jsonb,
  '{
    "triggeredEffects": [
      {
        "id": "acid_seal_on_hit",
        "label": "Asitli Mühür",
        "trigger": "on_hit",
        "when": { "type": "always", "attack_kind": "weapon" },
        "oncePerTurn": false,
        "effects": {
          "bonusDamage": { "flat": 2, "type": "acid" }
        }
      }
    ]
  }'::jsonb,
  false,
  false
),
(
  '00000000-0000-4000-8000-000000009002',
  'bg3_item_strange_conduit_ring',
  'Tuhaf İletken Yüzüğü',
  'accessory',
  'rare',
  'Bir büyüye odaklanırken (Concentration) silah saldırılarına +1d4 Psişik hasar kazandırır.',
  0.1,
  650,
  'ring',
  NULL,
  NULL,
  '{}'::jsonb,
  '{
    "conditionalModifiers": [
      {
        "id": "strange_conduit_conc",
        "label": "Odaklanma İletkeni",
        "when": { "type": "is_concentrating", "attack_kind": "weapon" },
        "modifiers": {
          "extraDamageDice": "1d4",
          "extraDamageType": "psychic"
        }
      }
    ]
  }'::jsonb,
  false,
  false
),
(
  '00000000-0000-4000-8000-000000009003',
  'bg3_item_crimson_thorns_armor',
  'Kızıl Diken Zırhı',
  'armor',
  'very_rare',
  'Ağır zırh (AC 17). Korkmuş (Frightened) durumuna bağışıklık verir ve yakın saldırı aldığında saldırana 1d6 Ateş karşı hasarı vurur.',
  45,
  1850,
  'armor',
  NULL,
  '{"armorType":"heavy","baseAC":17,"maxDexBonus":0,"enchantBonus":0,"stealthDisadvantage":true,"minStrength":13}'::jsonb,
  '{}'::jsonb,
  '{
    "conditionImmunities": ["frightened"],
    "triggeredEffects": [
      {
        "id": "crimson_thorns_retaliate",
        "label": "Kızıl Dikenler",
        "trigger": "on_damaged",
        "oncePerTurn": false,
        "effects": {
          "thornsDamage": { "dice": "1d6", "type": "fire", "meleeOnly": true }
        }
      }
    ]
  }'::jsonb,
  false,
  false
),
(
  '00000000-0000-4000-8000-000000009004',
  'bg3_item_shadowstep_regen_ring',
  'Gölge Adımı & Yenilenme Yüzüğü',
  'accessory',
  'very_rare',
  'Her savaş turunun başında hayattaysa 1d4 HP yeniler ve Kısa Dinlenme başına 1 kez slot harcamadan Misty Step (Sisli Adım) kullanma hakkı verir.',
  0.1,
  2100,
  'ring',
  NULL,
  NULL,
  '{}'::jsonb,
  '{
    "triggeredEffects": [
      {
        "id": "shadowstep_ring_regen",
        "label": "Yenilenme Halkası",
        "trigger": "turn_start",
        "allowWhileDowned": false,
        "oncePerTurn": true,
        "effects": {
          "heal": { "dice": "1d4" }
        }
      }
    ],
    "grantedAbilities": [
      {
        "id": "ring_misty_step",
        "name": "Gölge Adımı (Misty Step)",
        "icon": "🌫️",
        "description": "Kısa Dinlenme başına 1 kez büyü slotu harcamadan Misty Step kullanır.",
        "presetName": "Misty Step",
        "maxCharges": 1,
        "restType": "short_rest",
        "actionCost": "bonus_action"
      }
    ]
  }'::jsonb,
  false,
  false
)
ON CONFLICT (slug) DO NOTHING;

-- PostgREST şema önbelleğini yenile
NOTIFY pgrst, 'reload schema';
