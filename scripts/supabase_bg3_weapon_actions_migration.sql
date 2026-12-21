-- ============================================================================
-- WEBDND BG3 (5e) — 2. AŞAMA: SİLAH YETENEKLERİ & KISA DİNLENME SQL MİGRASYONU
-- KRİTİK KURAL: Eski public.characters ve public.token_presets tablolarına DOKUNMAZ.
-- ============================================================================

-- 1. bg3_characters ve bg3_npcs tablolarına Kısa Dinlenme silah yeteneği takibi sütunu ekle
ALTER TABLE public.bg3_characters
  ADD COLUMN IF NOT EXISTS used_weapon_actions JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE public.bg3_npcs
  ADD COLUMN IF NOT EXISTS used_weapon_actions JSONB NOT NULL DEFAULT '[]'::jsonb;

-- 2. Mevcut başlangıç silahlarının weapon_data JSONB alanlarına weaponSubtype ve weaponActions ekle
UPDATE public.bg3_items
SET weapon_data = weapon_data || '{"weaponSubtype":"longsword","weaponActions":["lacerate","pommel_strike"]}'::jsonb,
    updated_at = NOW()
WHERE slug IN ('bg3_item_longsword', 'bg3_item_flaming_longsword_plus1');

UPDATE public.bg3_items
SET weapon_data = weapon_data || '{"weaponSubtype":"dagger","weaponActions":["piercing_strike"]}'::jsonb,
    updated_at = NOW()
WHERE slug = 'bg3_item_dagger';

UPDATE public.bg3_items
SET weapon_data = weapon_data || '{"weaponSubtype":"greatsword","weaponActions":["cleave","lacerate","pommel_strike"]}'::jsonb,
    updated_at = NOW()
WHERE slug = 'bg3_item_greatsword';

UPDATE public.bg3_items
SET weapon_data = weapon_data || '{"weaponSubtype":"shortbow","weaponActions":["hamstring_shot"]}'::jsonb,
    updated_at = NOW()
WHERE slug = 'bg3_item_shortbow';

UPDATE public.bg3_items
SET weapon_data = weapon_data || '{"weaponSubtype":"longbow","weaponActions":["hamstring_shot"]}'::jsonb,
    updated_at = NOW()
WHERE slug = 'bg3_item_longbow';

UPDATE public.bg3_items
SET weapon_data = weapon_data || '{"weaponSubtype":"quarterstaff","weaponActions":["topple"]}'::jsonb,
    updated_at = NOW()
WHERE slug = 'bg3_item_quarterstaff';

-- 3. Tüm BG3 silah yeteneklerini ve Thrown/Reach özelliklerini desteklemek için ek standart BG3 silahları
INSERT INTO public.bg3_items (
  slug, name, item_type, rarity, icon_url, description, weight, value_gp, slot_hint,
  weapon_data, armor_data, stat_bonuses, is_system_default
)
VALUES
  (
    'bg3_item_battleaxe',
    'Savaş Baltası (Battleaxe)',
    'weapon',
    'common',
    '/icons/presets/atk_greataxe.svg',
    'Tek elle (1d8) veya iki elle (1d10) kullanılabilen ağır savaş baltası. Cleave ve Lacerate yeteneklerini açar.',
    4.0, 10, 'mainHand',
    '{"category":"melee","weaponGroup":"martial","weaponSubtype":"battleaxe","damageDice":"1d8","versatileDice":"1d10","damageType":"slashing","extraDamage":[],"enchantBonus":0,"rangeNormal":1,"rangeLong":1,"properties":["versatile"],"weaponActions":["cleave","lacerate"]}'::jsonb,
    NULL,
    '{}'::jsonb,
    TRUE
  ),
  (
    'bg3_item_warhammer',
    'Savaş Çekici (Warhammer)',
    'weapon',
    'common',
    '/icons/presets/atk_mace.svg',
    'Zırhları ezen ağır çekiç (1d8 ezici, çift elle 1d10). Concussive Smash ve Topple yeteneklerini açar.',
    2.0, 15, 'mainHand',
    '{"category":"melee","weaponGroup":"martial","weaponSubtype":"warhammer","damageDice":"1d8","versatileDice":"1d10","damageType":"bludgeoning","extraDamage":[],"enchantBonus":0,"rangeNormal":1,"rangeLong":1,"properties":["versatile"],"weaponActions":["concussive_smash","topple"]}'::jsonb,
    NULL,
    '{}'::jsonb,
    TRUE
  ),
  (
    'bg3_item_handaxe',
    'El Baltası (Handaxe)',
    'weapon',
    'common',
    '/icons/presets/atk_handaxe.svg',
    'Hafif ve fırlatılabilir balta (1d6 kesici). Yan ele kuşanılabilir veya uzaktaki hedeflere fırlatılabilir.',
    2.0, 5, 'mainHand',
    '{"category":"melee","weaponGroup":"simple","weaponSubtype":"handaxe","damageDice":"1d6","versatileDice":null,"damageType":"slashing","extraDamage":[],"enchantBonus":0,"rangeNormal":1,"rangeLong":12,"properties":["light","thrown"],"weaponActions":["lacerate"]}'::jsonb,
    NULL,
    '{}'::jsonb,
    TRUE
  ),
  (
    'bg3_item_halberd',
    'Teber / Halberd (Reach)',
    'weapon',
    'uncommon',
    '/icons/presets/atk_halberd.svg',
    'Uzun menzilli (2 Kare Reach) çift elli gönderli silah (1d10 kesici). Cleave ve Lacerate yeteneklerini açar.',
    6.0, 20, 'mainHand',
    '{"category":"melee","weaponGroup":"martial","weaponSubtype":"halberd","damageDice":"1d10","versatileDice":null,"damageType":"slashing","extraDamage":[],"enchantBonus":0,"rangeNormal":2,"rangeLong":2,"properties":["heavy","reach","two_handed"],"weaponActions":["cleave","lacerate"]}'::jsonb,
    NULL,
    '{}'::jsonb,
    TRUE
  )
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  weapon_data = EXCLUDED.weapon_data,
  description = EXCLUDED.description,
  updated_at = NOW();
