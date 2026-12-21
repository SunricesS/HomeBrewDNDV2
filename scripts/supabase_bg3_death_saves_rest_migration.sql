-- ============================================================================
-- WEBDND BG3 (5e) — 5. AŞAMA: ÖLÜM KURTARMA ZARLARI & KISA / UZUN DİNLENME SQL MİGRASYONU
-- KRİTİK KURAL: Eski public.characters ve public.token_presets tablolarına KESİNLİKLE DOKUNMAZ.
-- ============================================================================

-- 1. Oyuncu Karakterleri (public.bg3_characters) ölüm kurtarma zarları & dinlenme sütunları
ALTER TABLE public.bg3_characters
  ADD COLUMN IF NOT EXISTS death_saves JSONB NOT NULL DEFAULT '{"status":"alive","successes":0,"failures":0}'::jsonb,
  ADD COLUMN IF NOT EXISTS uses_death_saves BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS short_rests_remaining INTEGER NOT NULL DEFAULT 2 CHECK (short_rests_remaining >= 0 AND short_rests_remaining <= 10),
  ADD COLUMN IF NOT EXISTS max_short_rests INTEGER NOT NULL DEFAULT 2 CHECK (max_short_rests >= 0 AND max_short_rests <= 10),
  ADD COLUMN IF NOT EXISTS used_weapon_actions JSONB NOT NULL DEFAULT '[]'::jsonb;

-- 2. NPC / Boss Şablonları (public.bg3_npcs) ölüm kurtarma zarları & dinlenme sütunları
-- Standart NPC'lerde uses_death_saves varsayılan FALSE (0 HP'de doğrudan ölür); Boss/Müttefik NPC için TRUE açılabilir.
ALTER TABLE public.bg3_npcs
  ADD COLUMN IF NOT EXISTS death_saves JSONB NOT NULL DEFAULT '{"status":"alive","successes":0,"failures":0}'::jsonb,
  ADD COLUMN IF NOT EXISTS uses_death_saves BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS short_rests_remaining INTEGER NOT NULL DEFAULT 2 CHECK (short_rests_remaining >= 0 AND short_rests_remaining <= 10),
  ADD COLUMN IF NOT EXISTS max_short_rests INTEGER NOT NULL DEFAULT 2 CHECK (max_short_rests >= 0 AND max_short_rests <= 10),
  ADD COLUMN IF NOT EXISTS used_weapon_actions JSONB NOT NULL DEFAULT '[]'::jsonb;
