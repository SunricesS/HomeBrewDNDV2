-- ============================================================================
-- WebDND — BG3 Büyü Slotları (Lvl 1..6) ve Preset Tabloları Supabase Göç Kodu
-- Bu SQL kodunu Supabase Dashboard -> SQL Editor ekranına yapıştırıp "Run" ile çalıştırın.
-- ============================================================================

-- 1. characters tablosunda spell_slots kolonunun varsayılan değerini Lvl 1..6 içerecek şekilde güncelle
ALTER TABLE public.characters
ALTER COLUMN spell_slots SET DEFAULT '{"lvl1": 0, "lvl2": 0, "lvl3": 0, "lvl4": 0, "lvl5": 0, "lvl6": 0}'::jsonb;

-- 2. Mevcut karakter kayıtlarında eksik olan lvl5 ve lvl6 anahtarlarını (mevcut slotları bozmadan) ekle
UPDATE public.characters
SET spell_slots = COALESCE(spell_slots, '{}'::jsonb)
  || jsonb_build_object(
       'lvl1', COALESCE((spell_slots->>'lvl1')::int, 0),
       'lvl2', COALESCE((spell_slots->>'lvl2')::int, 0),
       'lvl3', COALESCE((spell_slots->>'lvl3')::int, 0),
       'lvl4', COALESCE((spell_slots->>'lvl4')::int, 0),
       'lvl5', COALESCE((spell_slots->>'lvl5')::int, 0),
       'lvl6', COALESCE((spell_slots->>'lvl6')::int, 0)
     );

-- 3. characters tablosunda assigned_attacks kolonu yoksa ekle
ALTER TABLE public.characters
ADD COLUMN IF NOT EXISTS assigned_attacks jsonb DEFAULT '[]'::jsonb;

-- 4. attack_presets tablosunu (yoksa) oluştur ve eksik kolonları tamamla
CREATE TABLE IF NOT EXISTS public.attack_presets (
  id text PRIMARY KEY,
  name text NOT NULL,
  icon text DEFAULT '⚔️',
  color text DEFAULT '#e74c3c',
  category text DEFAULT 'melee',
  description text DEFAULT '',
  attack_type text DEFAULT 'physical',
  stat text DEFAULT 'str',
  modifier int DEFAULT 0,
  extra_damage int DEFAULT 0,
  attack_count int DEFAULT 1,
  half_damage_on_miss boolean DEFAULT false,
  consume_slot boolean DEFAULT false,
  slot_level int DEFAULT 1,
  is_aoe boolean DEFAULT false,
  aoe_radius int DEFAULT 2,
  pools jsonb DEFAULT '{}'::jsonb,
  status_effect_ids jsonb DEFAULT '[]'::jsonb,
  created_at timestamptz DEFAULT now()
);

-- 5. status_presets tablosunu (yoksa) oluştur
CREATE TABLE IF NOT EXISTS public.status_presets (
  id text PRIMARY KEY,
  name text NOT NULL,
  icon text DEFAULT '✨',
  duration int,
  effects jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now()
);

-- 6. token_presets tablosunu (yoksa) oluştur
CREATE TABLE IF NOT EXISTS public.token_presets (
  id text PRIMARY KEY,
  name text NOT NULL,
  hp int DEFAULT 30,
  ac int DEFAULT 12,
  size int DEFAULT 50,
  color text DEFAULT '#e74c3c',
  img_url text,
  stats jsonb DEFAULT '{}'::jsonb,
  status_effects jsonb DEFAULT '[]'::jsonb,
  created_at timestamptz DEFAULT now()
);
