-- ============================================================================
-- WebDND — BG3 (5e) 1. Aşama: Silah, Zırh, Envanter ve Kuşanma Sistemi Şeması
-- KRİTİK NOT: Eski public.characters ve public.token_presets tablolarına
-- kesinlikle dokunmaz. Sadece public.bg3_items oluşturur ve
-- public.bg3_characters / public.bg3_npcs tablolarına envanter alanlarını ekler.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Ortak updated_at trigger fonksiyonu (mevcutsa korur/günceller)
CREATE OR REPLACE FUNCTION public.set_bg3_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 1. MERKEZİ EŞYA KÜTÜPHANESİ TABLOSU: public.bg3_items
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.bg3_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE,
  name TEXT NOT NULL,
  item_type TEXT NOT NULL CHECK (item_type IN ('weapon', 'armor', 'shield', 'accessory', 'consumable')),
  rarity TEXT NOT NULL DEFAULT 'common' CHECK (rarity IN ('common', 'uncommon', 'rare', 'very_rare', 'legendary')),
  icon_url TEXT DEFAULT NULL,
  description TEXT NOT NULL DEFAULT '',
  weight NUMERIC(8,2) NOT NULL DEFAULT 1.0 CHECK (weight >= 0),
  value_gp INTEGER NOT NULL DEFAULT 10 CHECK (value_gp >= 0),
  slot_hint TEXT DEFAULT NULL CHECK (
    slot_hint IN ('mainHand', 'offHand', 'ranged', 'armor', 'cloak', 'amulet', 'ring')
    OR slot_hint IS NULL
  ),

  -- Silah Verisi (item_type = 'weapon' ise)
  weapon_data JSONB DEFAULT NULL,

  -- Zırh / Kalkan Verisi (item_type IN ('armor', 'shield') ise)
  armor_data JSONB DEFAULT NULL,

  -- Pasif Bonuslar (tüm eşya türlerinde opsiyonel)
  stat_bonuses JSONB NOT NULL DEFAULT '{}'::jsonb,

  is_system_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_by UUID DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- bg3_items İndeksleri
CREATE INDEX IF NOT EXISTS idx_bg3_items_item_type
  ON public.bg3_items (item_type);
CREATE INDEX IF NOT EXISTS idx_bg3_items_rarity
  ON public.bg3_items (rarity);
CREATE INDEX IF NOT EXISTS idx_bg3_items_is_system_default
  ON public.bg3_items (is_system_default);
CREATE INDEX IF NOT EXISTS idx_bg3_items_weapon_data_gin
  ON public.bg3_items USING gin (weapon_data);
CREATE INDEX IF NOT EXISTS idx_bg3_items_armor_data_gin
  ON public.bg3_items USING gin (armor_data);
CREATE INDEX IF NOT EXISTS idx_bg3_items_stat_bonuses_gin
  ON public.bg3_items USING gin (stat_bonuses);

-- bg3_items updated_at Trigger
DROP TRIGGER IF EXISTS trg_bg3_items_updated_at ON public.bg3_items;
CREATE TRIGGER trg_bg3_items_updated_at
  BEFORE UPDATE ON public.bg3_items
  FOR EACH ROW
  EXECUTE FUNCTION public.set_bg3_updated_at();

-- bg3_items RLS & İzin Politikaları
ALTER TABLE public.bg3_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "bg3_items_select_all" ON public.bg3_items;
CREATE POLICY "bg3_items_select_all"
  ON public.bg3_items FOR SELECT
  TO anon, authenticated, service_role
  USING (true);

DROP POLICY IF EXISTS "bg3_items_insert_all" ON public.bg3_items;
CREATE POLICY "bg3_items_insert_all"
  ON public.bg3_items FOR INSERT
  TO anon, authenticated, service_role
  WITH CHECK (true);

DROP POLICY IF EXISTS "bg3_items_update_all" ON public.bg3_items;
CREATE POLICY "bg3_items_update_all"
  ON public.bg3_items FOR UPDATE
  TO anon, authenticated, service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "bg3_items_delete_all" ON public.bg3_items;
CREATE POLICY "bg3_items_delete_all"
  ON public.bg3_items FOR DELETE
  TO anon, authenticated, service_role
  USING (true);

GRANT ALL ON TABLE public.bg3_items TO anon, authenticated, service_role;


-- ============================================================================
-- 2. bg3_characters VE bg3_npcs TABLOLARINA ENVANTER & EKİPMAN SÜTUNLARI EKLEME
-- ============================================================================
ALTER TABLE public.bg3_characters
  ADD COLUMN IF NOT EXISTS inventory JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS equipment JSONB NOT NULL DEFAULT '{
    "mainHand": null,
    "offHand": null,
    "ranged": null,
    "armor": null,
    "cloak": null,
    "amulet": null,
    "ring1": null,
    "ring2": null
  }'::jsonb,
  ADD COLUMN IF NOT EXISTS ac_override INTEGER DEFAULT NULL CHECK (ac_override IS NULL OR (ac_override >= 0 AND ac_override <= 50));

CREATE INDEX IF NOT EXISTS idx_bg3_characters_inventory_gin
  ON public.bg3_characters USING gin (inventory);
CREATE INDEX IF NOT EXISTS idx_bg3_characters_equipment_gin
  ON public.bg3_characters USING gin (equipment);

ALTER TABLE public.bg3_npcs
  ADD COLUMN IF NOT EXISTS inventory JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS equipment JSONB NOT NULL DEFAULT '{
    "mainHand": null,
    "offHand": null,
    "ranged": null,
    "armor": null,
    "cloak": null,
    "amulet": null,
    "ring1": null,
    "ring2": null
  }'::jsonb,
  ADD COLUMN IF NOT EXISTS ac_override INTEGER DEFAULT NULL CHECK (ac_override IS NULL OR (ac_override >= 0 AND ac_override <= 50));

CREATE INDEX IF NOT EXISTS idx_bg3_npcs_inventory_gin
  ON public.bg3_npcs USING gin (inventory);
CREATE INDEX IF NOT EXISTS idx_bg3_npcs_equipment_gin
  ON public.bg3_npcs USING gin (equipment);


-- ============================================================================
-- 3. BAŞLANGIÇ EŞYALARI (SEED DATA — 14 KLASİK BG3 / 5e EŞYASI)
-- ============================================================================
INSERT INTO public.bg3_items (
  slug, name, item_type, rarity, icon_url, description, weight, value_gp, slot_hint,
  weapon_data, armor_data, stat_bonuses, is_system_default
)
VALUES
  (
    'bg3_item_longsword',
    'Uzun Kılıç (Longsword)',
    'weapon',
    'common',
    '/icons/presets/atk_longsword.svg',
    'Tek elle (1d8) veya iki elle (1d10) kullanılabilen çok yönlü şövalye kılıcı.',
    3.0, 15, 'mainHand',
    '{"category":"melee","weaponGroup":"martial","damageDice":"1d8","versatileDice":"1d10","damageType":"slashing","extraDamage":[],"enchantBonus":0,"rangeNormal":1,"rangeLong":1,"properties":["versatile"]}'::jsonb,
    NULL,
    '{}'::jsonb,
    TRUE
  ),
  (
    'bg3_item_dagger',
    'Hançer (Dagger)',
    'weapon',
    'common',
    '/icons/presets/atk_dagger.svg',
    'Hafif ve çevik bıçak. STR veya DEX (Finesse) ile kullanılabilir, yan ele (off-hand) kuşanılabilir.',
    1.0, 2, 'mainHand',
    '{"category":"melee","weaponGroup":"simple","damageDice":"1d4","versatileDice":null,"damageType":"piercing","extraDamage":[],"enchantBonus":0,"rangeNormal":1,"rangeLong":12,"properties":["finesse","light","thrown"]}'::jsonb,
    NULL,
    '{}'::jsonb,
    TRUE
  ),
  (
    'bg3_item_greatsword',
    'Çift Elli Kılıç (Greatsword)',
    'weapon',
    'common',
    '/icons/presets/atk_greatsword.svg',
    'İki elle tutulan ağır savaş kılıcı (2d6 kesici). Kuşanıldığında yan el (off-hand) boşalır.',
    6.0, 50, 'mainHand',
    '{"category":"melee","weaponGroup":"martial","damageDice":"2d6","versatileDice":null,"damageType":"slashing","extraDamage":[],"enchantBonus":0,"rangeNormal":1,"rangeLong":1,"properties":["heavy","two_handed"]}'::jsonb,
    NULL,
    '{}'::jsonb,
    TRUE
  ),
  (
    'bg3_item_flaming_longsword_plus1',
    'Alevli Uzun Kılıç +1 (Everburn Blade)',
    'weapon',
    'uncommon',
    '/icons/presets/atk_longsword.svg',
    '+1 büyülü saldırı/hasar bonusu ve her vuruşta ekstra +1d4 Ateş hasarı veren büyülü kılıç.',
    3.0, 250, 'mainHand',
    '{"category":"melee","weaponGroup":"martial","damageDice":"1d8","versatileDice":"1d10","damageType":"slashing","extraDamage":[{"dice":"1d4","type":"fire"}],"enchantBonus":1,"rangeNormal":1,"rangeLong":1,"properties":["versatile"]}'::jsonb,
    NULL,
    '{}'::jsonb,
    TRUE
  ),
  (
    'bg3_item_shortbow',
    'Kısa Yay (Shortbow)',
    'weapon',
    'common',
    '/icons/presets/atk_shortbow.svg',
    'Hafif menzilli yay (1d6 delici, DEX tabanlı). Yakın dövüş silahlarını çıkarmadan Ranged slotuna kuşanılır.',
    2.0, 25, 'ranged',
    '{"category":"ranged","weaponGroup":"simple","damageDice":"1d6","versatileDice":null,"damageType":"piercing","extraDamage":[],"enchantBonus":0,"rangeNormal":16,"rangeLong":64,"properties":["two_handed"]}'::jsonb,
    NULL,
    '{}'::jsonb,
    TRUE
  ),
  (
    'bg3_item_longbow',
    'Uzun Yay (Longbow)',
    'weapon',
    'common',
    '/icons/presets/atk_longbow.svg',
    'Uzun menzilli ağır savaş yayı (1d8 delici, DEX tabanlı).',
    2.0, 50, 'ranged',
    '{"category":"ranged","weaponGroup":"martial","damageDice":"1d8","versatileDice":null,"damageType":"piercing","extraDamage":[],"enchantBonus":0,"rangeNormal":30,"rangeLong":120,"properties":["heavy","two_handed"]}'::jsonb,
    NULL,
    '{}'::jsonb,
    TRUE
  ),
  (
    'bg3_item_quarterstaff',
    'Büyücü Asası (Quarterstaff)',
    'weapon',
    'common',
    '/icons/presets/atk_quarterstaff.svg',
    'Ahşap büyücü ve keşiş asası (1d6 ezici, çift elle 1d8).',
    4.0, 10, 'mainHand',
    '{"category":"melee","weaponGroup":"simple","damageDice":"1d6","versatileDice":"1d8","damageType":"bludgeoning","extraDamage":[],"enchantBonus":0,"rangeNormal":1,"rangeLong":1,"properties":["versatile"]}'::jsonb,
    NULL,
    '{}'::jsonb,
    TRUE
  ),
  (
    'bg3_item_leather_armor',
    'Deri Zırh (Leather Armor)',
    'armor',
    'common',
    NULL,
    'Hafif zırh (Taban AC 11 + sınırsız DEX modifier). Gizlilik dezavantajı vermez.',
    10.0, 10, 'armor',
    NULL,
    '{"armorType":"light","baseAC":11,"maxDexBonus":null,"enchantBonus":0,"stealthDisadvantage":false,"minStrength":null}'::jsonb,
    '{}'::jsonb,
    TRUE
  ),
  (
    'bg3_item_studded_leather_plus1',
    'Çivili Deri Zırh +1 (Studded Leather +1)',
    'armor',
    'uncommon',
    NULL,
    'Güçlendirilmiş hafif zırh (Taban AC 12 + 1 Büyü Bonusu + sınırsız DEX modifier).',
    13.0, 180, 'armor',
    NULL,
    '{"armorType":"light","baseAC":12,"maxDexBonus":null,"enchantBonus":1,"stealthDisadvantage":false,"minStrength":null}'::jsonb,
    '{}'::jsonb,
    TRUE
  ),
  (
    'bg3_item_scale_mail',
    'Pullu Zırh (Scale Mail)',
    'armor',
    'common',
    NULL,
    'Orta zırh (Taban AC 14 + maksimum +2 DEX modifier). Gizlilik zarlarında dezavantaj verir.',
    45.0, 50, 'armor',
    NULL,
    '{"armorType":"medium","baseAC":14,"maxDexBonus":2,"enchantBonus":0,"stealthDisadvantage":true,"minStrength":null}'::jsonb,
    '{}'::jsonb,
    TRUE
  ),
  (
    'bg3_item_plate_armor',
    'Plaka Zırh (Plate Armor)',
    'armor',
    'rare',
    NULL,
    'Ağır şövalye zırhı (Sabit AC 18, DEX eklenmez). Min STR 15 gerektirir.',
    65.0, 1500, 'armor',
    NULL,
    '{"armorType":"heavy","baseAC":18,"maxDexBonus":0,"enchantBonus":0,"stealthDisadvantage":true,"minStrength":15}'::jsonb,
    '{}'::jsonb,
    TRUE
  ),
  (
    'bg3_item_wooden_shield',
    'Tahta Kalkan (Wooden Shield)',
    'shield',
    'common',
    NULL,
    'Yan ele (off-hand) kuşanıldığında +2 AC sağlar. Çift elli yakın dövüş silahlarıyla aynı anda tutulamaz.',
    6.0, 10, 'offHand',
    NULL,
    '{"armorType":"shield","baseAC":2,"maxDexBonus":null,"enchantBonus":0,"stealthDisadvantage":false,"minStrength":null}'::jsonb,
    '{}'::jsonb,
    TRUE
  ),
  (
    'bg3_item_ring_of_protection',
    'Koruma Yüzüğü (Ring of Protection)',
    'accessory',
    'rare',
    NULL,
    'Kuşanan kişiye +1 AC ve tüm Kurtarma Zarlarına (Saving Throws) +1 bonus kazandırır.',
    0.1, 400, 'ring',
    NULL,
    NULL,
    '{"acBonus":1,"savingThrowBonus":1}'::jsonb,
    TRUE
  ),
  (
    'bg3_item_cloak_of_fire_resistance',
    'Ateş Direnci Pelerini (Cloak of Fire Resistance)',
    'accessory',
    'uncommon',
    NULL,
    'Kuşanan kişiye Ateş (Fire) hasarına karşı doğuştan Direnç (0.5x hasar) ve +1 AC kazandırır.',
    1.0, 220, 'cloak',
    NULL,
    NULL,
    '{"acBonus":1,"resistances":["fire"]}'::jsonb,
    TRUE
  )
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  item_type = EXCLUDED.item_type,
  rarity = EXCLUDED.rarity,
  icon_url = EXCLUDED.icon_url,
  description = EXCLUDED.description,
  weight = EXCLUDED.weight,
  value_gp = EXCLUDED.value_gp,
  slot_hint = EXCLUDED.slot_hint,
  weapon_data = EXCLUDED.weapon_data,
  armor_data = EXCLUDED.armor_data,
  stat_bonuses = EXCLUDED.stat_bonuses,
  is_system_default = EXCLUDED.is_system_default,
  updated_at = NOW();
