-- ============================================================================
-- WebDND — BG3 Tek Kullanımlık Eşyalar (Consumables: İksir, Parşömen, Bomba)
-- KRİTİK NOT: Eski (legacy) tablolara (public.characters, public.token_presets)
-- KESİNLİKLE dokunmaz. Yalnızca public.bg3_items tablosunu idempotent günceller.
-- ============================================================================

-- 1. bg3_items tablosuna consumable_data JSONB sütunu (ve yoksa is_player_visible)
ALTER TABLE public.bg3_items
  ADD COLUMN IF NOT EXISTS consumable_data JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.bg3_items
  ADD COLUMN IF NOT EXISTS is_player_visible BOOLEAN NOT NULL DEFAULT false;

-- 2. Performans için GIN indeksi
CREATE INDEX IF NOT EXISTS idx_bg3_items_consumable_data_gin
  ON public.bg3_items USING gin (consumable_data);

-- 3. 5 Hazır Test Sarf Malzemesi (Tamamı Sadece DM / Gizli: is_player_visible = false)
INSERT INTO public.bg3_items (
  id, slug, name, item_type, rarity, description, weight, value_gp, slot_hint,
  weapon_data, armor_data, stat_bonuses, item_effects, consumable_data,
  is_system_default, is_player_visible
)
VALUES
(
  '00000000-0000-4000-8000-000000009101',
  'bg3_cons_healing_potion',
  'İyileşme İksiri',
  'consumable',
  'common',
  'Bonus Aksiyon ile içilerek 2d4+2 HP yeniler; kendi üzerine hızlı içilebilir veya yakındaki (≤ 1.5 kare) baygın (Downed) müttefike uygulanabilir.',
  0.5,
  50,
  NULL,
  NULL,
  NULL,
  '{}'::jsonb,
  '{}'::jsonb,
  '{
    "consumableType": "potion",
    "actionCost": "bonus_action",
    "targetType": "single",
    "canTargetSelf": true,
    "rangeCells": 1.5,
    "healDice": "2d4+2",
    "flatHeal": 0,
    "appliedConditions": [],
    "cleanseConditions": []
  }'::jsonb,
  false,
  false
),
(
  '00000000-0000-4000-8000-000000009102',
  'bg3_cons_potion_of_speed',
  'Hız İksiri',
  'consumable',
  'uncommon',
  'Bonus Aksiyon ile içildiğinde odaklanma gerektirmeden 3 tur boyunca Hasted (+1 Aksiyon, +2 AC, 2x Hız) sağlar.',
  0.5,
  180,
  NULL,
  NULL,
  NULL,
  '{}'::jsonb,
  '{}'::jsonb,
  '{
    "consumableType": "potion",
    "actionCost": "bonus_action",
    "targetType": "self",
    "canTargetSelf": true,
    "rangeCells": 0,
    "appliedConditions": [
      { "key": "hasted", "duration": 3 }
    ],
    "cleanseConditions": []
  }'::jsonb,
  false,
  false
),
(
  '00000000-0000-4000-8000-000000009103',
  'bg3_cons_scroll_of_fireball',
  'Ateş Topu Parşömeni',
  'consumable',
  'rare',
  'Büyü slotu harcamadan DC 15 Ateş Topu (Fireball) büyüsünü yapar; okunduğunda küle döner.',
  0.1,
  350,
  NULL,
  NULL,
  NULL,
  '{}'::jsonb,
  '{}'::jsonb,
  '{
    "consumableType": "scroll",
    "actionCost": "action",
    "presetName": "Fireball",
    "saveDc": 15,
    "consumesSpellSlot": false
  }'::jsonb,
  false,
  false
),
(
  '00000000-0000-4000-8000-000000009104',
  'bg3_cons_alchemists_fire',
  'Simyacı Ateşi',
  'consumable',
  'common',
  'Hedef alana fırlatıldığında patlayarak 1d4 Ateş hasarı verir, Burning uygular, yerde Ateş Yüzeyi bırakır ve yağ/ağ yüzeylerini tutuşturur.',
  1.0,
  40,
  NULL,
  NULL,
  NULL,
  '{}'::jsonb,
  '{}'::jsonb,
  '{
    "consumableType": "throwable",
    "actionCost": "action",
    "targetType": "aoe",
    "rangeCells": 6,
    "aoeShape": "circle",
    "aoeRadius": 1.5,
    "damageDice": "1d4",
    "damageType": "fire",
    "saveStat": "DEX",
    "saveDc": 12,
    "halfDamageOnMiss": false,
    "appliedConditions": [
      { "key": "burning", "duration": 2 }
    ],
    "spawnsSurface": {
      "surfaceType": "fire",
      "durationRounds": 2
    }
  }'::jsonb,
  false,
  false
),
(
  '00000000-0000-4000-8000-000000009105',
  'bg3_cons_grease_bottle',
  'Yağ Şişesi',
  'consumable',
  'common',
  'Hedef alana fırlatıldığında 2 karelik kaygan Yağ Yüzeyi (Grease) oluşturur; içindekiler DC 13 DEX Save atar, başarısızsa Prone olur.',
  1.0,
  25,
  NULL,
  NULL,
  NULL,
  '{}'::jsonb,
  '{}'::jsonb,
  '{
    "consumableType": "throwable",
    "actionCost": "action",
    "targetType": "aoe",
    "rangeCells": 6,
    "aoeShape": "circle",
    "aoeRadius": 2,
    "damageDice": "",
    "damageType": "",
    "saveStat": "DEX",
    "saveDc": 13,
    "halfDamageOnMiss": false,
    "appliedConditions": [
      { "key": "prone", "duration": 1, "saveStat": "DEX", "saveDc": 13 }
    ],
    "spawnsSurface": {
      "surfaceType": "grease",
      "durationRounds": 10,
      "saveDc": 13
    }
  }'::jsonb,
  false,
  false
)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  item_type = EXCLUDED.item_type,
  rarity = EXCLUDED.rarity,
  description = EXCLUDED.description,
  weight = EXCLUDED.weight,
  value_gp = EXCLUDED.value_gp,
  consumable_data = EXCLUDED.consumable_data,
  is_player_visible = EXCLUDED.is_player_visible;

-- PostgREST şema önbelleğini yenile
NOTIFY pgrst, 'reload schema';
