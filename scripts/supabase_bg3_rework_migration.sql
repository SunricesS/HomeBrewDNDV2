-- ============================================================================
-- WebDND — BG3 (5e) Uyumlu Yeni Karakter (bg3_characters) ve NPC (bg3_npcs) Şeması
-- KRİTİK NOT: Mevcut public.characters ve public.token_presets tablolarına
-- kesinlikle dokunmaz, silmez ve değiştirmez.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Ortak updated_at otomatik güncelleme trigger fonksiyonu
CREATE OR REPLACE FUNCTION public.set_bg3_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 1. OYUNCU KARAKTERLERİ TABLOSU: public.bg3_characters
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.bg3_characters (
  -- Kimlik & Görünüm
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  owner_id UUID,
  name TEXT NOT NULL,
  avatar_url TEXT,
  color TEXT NOT NULL DEFAULT '#3498db',
  race TEXT NOT NULL DEFAULT 'Human',
  class_name TEXT NOT NULL DEFAULT 'Fighter',
  level INTEGER NOT NULL DEFAULT 1 CHECK (level >= 1 AND level <= 20),
  token_size INTEGER NOT NULL DEFAULT 1 CHECK (token_size >= 1 AND token_size <= 10),

  -- BG3 Temel 6 Stat (10 Tabanlı Sistem — Ayrı Sütunlar)
  str INTEGER NOT NULL DEFAULT 10 CHECK (str >= 1 AND str <= 30),
  dex INTEGER NOT NULL DEFAULT 10 CHECK (dex >= 1 AND dex <= 30),
  con INTEGER NOT NULL DEFAULT 10 CHECK (con >= 1 AND con <= 30),
  int INTEGER NOT NULL DEFAULT 10 CHECK (int >= 1 AND int <= 30),
  wis INTEGER NOT NULL DEFAULT 10 CHECK (wis >= 1 AND wis <= 30),
  cha INTEGER NOT NULL DEFAULT 10 CHECK (cha >= 1 AND cha <= 30),

  -- Geriye dönük istemci/motor okuma uyumluluğu için JSONB stat özet alanı
  stats JSONB NOT NULL DEFAULT '{"str": 10, "dex": 10, "con": 10, "int": 10, "wis": 10, "cha": 10, "chr": 10}'::jsonb,

  -- Combat Değerleri
  max_hp INTEGER NOT NULL DEFAULT 10 CHECK (max_hp >= 1),
  current_hp INTEGER NOT NULL DEFAULT 10 CHECK (current_hp >= 0),
  temp_hp INTEGER NOT NULL DEFAULT 0 CHECK (temp_hp >= 0),
  ac INTEGER NOT NULL DEFAULT 10 CHECK (ac >= 0 AND ac <= 50),
  ac_bonus INTEGER NOT NULL DEFAULT 0,
  speed INTEGER NOT NULL DEFAULT 30 CHECK (speed >= 0 AND speed <= 300),
  initiative_bonus INTEGER NOT NULL DEFAULT 0,
  vision_range INTEGER NOT NULL DEFAULT 6 CHECK (vision_range >= 1 AND vision_range <= 60),

  -- Yeterlilikler & Savunmalar (JSONB)
  saving_throw_proficiencies JSONB NOT NULL DEFAULT '[]'::jsonb,
  skill_proficiencies JSONB NOT NULL DEFAULT '[]'::jsonb,
  resistances JSONB NOT NULL DEFAULT '[]'::jsonb,
  vulnerabilities JSONB NOT NULL DEFAULT '[]'::jsonb,
  immunities JSONB NOT NULL DEFAULT '[]'::jsonb,

  -- Büyücülük & Aksiyonlar (JSONB)
  spellcasting_ability TEXT DEFAULT NULL CHECK (spellcasting_ability IN ('INT', 'WIS', 'CHA') OR spellcasting_ability IS NULL),
  spell_slots JSONB NOT NULL DEFAULT '{
    "1": {"max": 0, "current": 0},
    "2": {"max": 0, "current": 0},
    "3": {"max": 0, "current": 0},
    "4": {"max": 0, "current": 0},
    "5": {"max": 0, "current": 0},
    "6": {"max": 0, "current": 0},
    "7": {"max": 0, "current": 0},
    "8": {"max": 0, "current": 0},
    "9": {"max": 0, "current": 0}
  }'::jsonb,
  presets JSONB NOT NULL DEFAULT '[]'::jsonb,

  -- Oyun Modu Ek Alanları (Güneş / Kenan Modu Uyumluluğu)
  corruption INTEGER NOT NULL DEFAULT 0 CHECK (corruption >= 0 AND corruption <= 100),
  darkness INTEGER NOT NULL DEFAULT 0 CHECK (darkness >= 0),
  max_darkness INTEGER NOT NULL DEFAULT 100 CHECK (max_darkness >= 1),

  -- Sistem Alanları
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- bg3_characters İndeksleri
CREATE INDEX IF NOT EXISTS idx_bg3_characters_user_id
  ON public.bg3_characters (user_id);
CREATE INDEX IF NOT EXISTS idx_bg3_characters_updated_at
  ON public.bg3_characters (updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_bg3_characters_presets_gin
  ON public.bg3_characters USING gin (presets);

-- bg3_characters updated_at Trigger
DROP TRIGGER IF EXISTS trg_bg3_characters_updated_at ON public.bg3_characters;
CREATE TRIGGER trg_bg3_characters_updated_at
  BEFORE UPDATE ON public.bg3_characters
  FOR EACH ROW
  EXECUTE FUNCTION public.set_bg3_updated_at();

-- bg3_characters RLS & İzin Politikaları
ALTER TABLE public.bg3_characters ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "bg3_characters_select_all" ON public.bg3_characters;
CREATE POLICY "bg3_characters_select_all"
  ON public.bg3_characters FOR SELECT
  TO anon, authenticated, service_role
  USING (true);

DROP POLICY IF EXISTS "bg3_characters_insert_all" ON public.bg3_characters;
CREATE POLICY "bg3_characters_insert_all"
  ON public.bg3_characters FOR INSERT
  TO anon, authenticated, service_role
  WITH CHECK (true);

DROP POLICY IF EXISTS "bg3_characters_update_all" ON public.bg3_characters;
CREATE POLICY "bg3_characters_update_all"
  ON public.bg3_characters FOR UPDATE
  TO anon, authenticated, service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "bg3_characters_delete_all" ON public.bg3_characters;
CREATE POLICY "bg3_characters_delete_all"
  ON public.bg3_characters FOR DELETE
  TO anon, authenticated, service_role
  USING (true);

GRANT ALL ON TABLE public.bg3_characters TO anon, authenticated, service_role;


-- ============================================================================
-- 2. NPC / DÜŞMAN ŞABLONLARI TABLOSU: public.bg3_npcs
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.bg3_npcs (
  -- Kimlik & Görünüm
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE,
  owner_id UUID,
  name TEXT NOT NULL,
  avatar_url TEXT,
  color TEXT NOT NULL DEFAULT '#e74c3c',
  race TEXT NOT NULL DEFAULT 'Humanoid',
  class_name TEXT NOT NULL DEFAULT 'Monster',
  level INTEGER NOT NULL DEFAULT 1 CHECK (level >= 1 AND level <= 30),
  token_size INTEGER NOT NULL DEFAULT 1 CHECK (token_size >= 1 AND token_size <= 10),

  -- BG3 Temel 6 Stat (10 Tabanlı Sistem — Ayrı Sütunlar)
  str INTEGER NOT NULL DEFAULT 10 CHECK (str >= 1 AND str <= 30),
  dex INTEGER NOT NULL DEFAULT 10 CHECK (dex >= 1 AND dex <= 30),
  con INTEGER NOT NULL DEFAULT 10 CHECK (con >= 1 AND con <= 30),
  int INTEGER NOT NULL DEFAULT 10 CHECK (int >= 1 AND int <= 30),
  wis INTEGER NOT NULL DEFAULT 10 CHECK (wis >= 1 AND wis <= 30),
  cha INTEGER NOT NULL DEFAULT 10 CHECK (cha >= 1 AND cha <= 30),

  -- Geriye dönük istemci/motor okuma uyumluluğu için JSONB stat özet alanı
  stats JSONB NOT NULL DEFAULT '{"str": 10, "dex": 10, "con": 10, "int": 10, "wis": 10, "cha": 10, "chr": 10}'::jsonb,

  -- Combat Değerleri
  max_hp INTEGER NOT NULL DEFAULT 20 CHECK (max_hp >= 1),
  current_hp INTEGER NOT NULL DEFAULT 20 CHECK (current_hp >= 0),
  temp_hp INTEGER NOT NULL DEFAULT 0 CHECK (temp_hp >= 0),
  ac INTEGER NOT NULL DEFAULT 12 CHECK (ac >= 0 AND ac <= 50),
  ac_bonus INTEGER NOT NULL DEFAULT 0,
  speed INTEGER NOT NULL DEFAULT 30 CHECK (speed >= 0 AND speed <= 300),
  initiative_bonus INTEGER NOT NULL DEFAULT 0,
  vision_range INTEGER NOT NULL DEFAULT 6 CHECK (vision_range >= 1 AND vision_range <= 60),

  -- Yeterlilikler & Savunmalar (JSONB)
  saving_throw_proficiencies JSONB NOT NULL DEFAULT '[]'::jsonb,
  skill_proficiencies JSONB NOT NULL DEFAULT '[]'::jsonb,
  resistances JSONB NOT NULL DEFAULT '[]'::jsonb,
  vulnerabilities JSONB NOT NULL DEFAULT '[]'::jsonb,
  immunities JSONB NOT NULL DEFAULT '[]'::jsonb,

  -- Büyücülük & Aksiyonlar (JSONB)
  spellcasting_ability TEXT DEFAULT NULL CHECK (spellcasting_ability IN ('INT', 'WIS', 'CHA') OR spellcasting_ability IS NULL),
  spell_slots JSONB NOT NULL DEFAULT '{
    "1": {"max": 0, "current": 0},
    "2": {"max": 0, "current": 0},
    "3": {"max": 0, "current": 0},
    "4": {"max": 0, "current": 0},
    "5": {"max": 0, "current": 0},
    "6": {"max": 0, "current": 0},
    "7": {"max": 0, "current": 0},
    "8": {"max": 0, "current": 0},
    "9": {"max": 0, "current": 0}
  }'::jsonb,
  presets JSONB NOT NULL DEFAULT '[]'::jsonb,

  -- NPC / DM Özel Alanları
  challenge_rating TEXT NOT NULL DEFAULT '1',
  is_template BOOLEAN NOT NULL DEFAULT TRUE,
  dm_notes TEXT NOT NULL DEFAULT '',
  object_type TEXT NOT NULL DEFAULT 'creature' CHECK (object_type IN ('creature', 'explosive', 'aura', 'spawner', 'terrain')),
  object_config JSONB DEFAULT NULL,

  -- Oyun Modu Ek Alanları (Kenan Modu Karanlık Desteği)
  has_darkness BOOLEAN NOT NULL DEFAULT FALSE,
  darkness INTEGER NOT NULL DEFAULT 0 CHECK (darkness >= 0),
  max_darkness INTEGER NOT NULL DEFAULT 100 CHECK (max_darkness >= 1),

  -- Sistem Alanları
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- bg3_npcs İndeksleri
CREATE INDEX IF NOT EXISTS idx_bg3_npcs_is_template
  ON public.bg3_npcs (is_template);
CREATE INDEX IF NOT EXISTS idx_bg3_npcs_updated_at
  ON public.bg3_npcs (updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_bg3_npcs_presets_gin
  ON public.bg3_npcs USING gin (presets);

-- bg3_npcs updated_at Trigger
DROP TRIGGER IF EXISTS trg_bg3_npcs_updated_at ON public.bg3_npcs;
CREATE TRIGGER trg_bg3_npcs_updated_at
  BEFORE UPDATE ON public.bg3_npcs
  FOR EACH ROW
  EXECUTE FUNCTION public.set_bg3_updated_at();

-- bg3_npcs RLS & İzin Politikaları
ALTER TABLE public.bg3_npcs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "bg3_npcs_select_all" ON public.bg3_npcs;
CREATE POLICY "bg3_npcs_select_all"
  ON public.bg3_npcs FOR SELECT
  TO anon, authenticated, service_role
  USING (true);

DROP POLICY IF EXISTS "bg3_npcs_insert_all" ON public.bg3_npcs;
CREATE POLICY "bg3_npcs_insert_all"
  ON public.bg3_npcs FOR INSERT
  TO anon, authenticated, service_role
  WITH CHECK (true);

DROP POLICY IF EXISTS "bg3_npcs_update_all" ON public.bg3_npcs;
CREATE POLICY "bg3_npcs_update_all"
  ON public.bg3_npcs FOR UPDATE
  TO anon, authenticated, service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "bg3_npcs_delete_all" ON public.bg3_npcs;
CREATE POLICY "bg3_npcs_delete_all"
  ON public.bg3_npcs FOR DELETE
  TO anon, authenticated, service_role
  USING (true);

GRANT ALL ON TABLE public.bg3_npcs TO anon, authenticated, service_role;
