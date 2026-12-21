-- ============================================================================
-- WEBDND BG3 (5e) — FAZ 4: ZIPLAMA (JUMP) VE UÇMA (FLY) HAREKET SİSTEMİ SQL
-- Yalnızca yeni BG3 tabloları (bg3_characters, bg3_npcs) idempotent güncellenir.
-- Eski legacy tablolara DOKUNULMAZ.
-- ============================================================================

-- 1. Oyuncu Karakterleri (public.bg3_characters) doğuştan uçuş yetenek alanları
ALTER TABLE public.bg3_characters
  ADD COLUMN IF NOT EXISTS can_fly BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE public.bg3_characters
  ADD COLUMN IF NOT EXISTS fly_speed INTEGER NOT NULL DEFAULT 0;

ALTER TABLE public.bg3_characters
  ADD COLUMN IF NOT EXISTS can_hover BOOLEAN NOT NULL DEFAULT false;

-- 2. NPC / Boss Şablonları (public.bg3_npcs) doğuştan uçuş yetenek alanları
ALTER TABLE public.bg3_npcs
  ADD COLUMN IF NOT EXISTS can_fly BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE public.bg3_npcs
  ADD COLUMN IF NOT EXISTS fly_speed INTEGER NOT NULL DEFAULT 0;

ALTER TABLE public.bg3_npcs
  ADD COLUMN IF NOT EXISTS can_hover BOOLEAN NOT NULL DEFAULT false;

-- PostgREST şema önbelleğini yenile
NOTIFY pgrst, 'reload schema';
