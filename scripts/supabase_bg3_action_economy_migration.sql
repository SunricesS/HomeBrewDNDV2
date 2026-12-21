-- ============================================================================
-- WEBDND BG3 (5e) — 3. AŞAMA: AKSİYON EKONOMİSİ & TUR KAYNAKLARI SQL MİGRASYONU
-- KRİTİK KURAL: Eski public.characters ve public.token_presets tablolarına DOKUNMAZ.
-- ============================================================================

-- 1. Oyuncu Karakterleri (public.bg3_characters) tur kaynağı varsayılanları
ALTER TABLE public.bg3_characters
  ADD COLUMN IF NOT EXISTS max_actions INTEGER NOT NULL DEFAULT 1 CHECK (max_actions >= 0 AND max_actions <= 10),
  ADD COLUMN IF NOT EXISTS max_bonus_actions INTEGER NOT NULL DEFAULT 1 CHECK (max_bonus_actions >= 0 AND max_bonus_actions <= 10),
  ADD COLUMN IF NOT EXISTS max_reactions INTEGER NOT NULL DEFAULT 1 CHECK (max_reactions >= 0 AND max_reactions <= 10),
  ADD COLUMN IF NOT EXISTS extra_attacks INTEGER NOT NULL DEFAULT 1 CHECK (extra_attacks >= 1 AND extra_attacks <= 10),
  ADD COLUMN IF NOT EXISTS common_action_overrides JSONB NOT NULL DEFAULT '{}'::jsonb;

-- 2. NPC / Boss Şablonları (public.bg3_npcs) tur kaynağı varsayılanları
ALTER TABLE public.bg3_npcs
  ADD COLUMN IF NOT EXISTS max_actions INTEGER NOT NULL DEFAULT 1 CHECK (max_actions >= 0 AND max_actions <= 10),
  ADD COLUMN IF NOT EXISTS max_bonus_actions INTEGER NOT NULL DEFAULT 1 CHECK (max_bonus_actions >= 0 AND max_bonus_actions <= 10),
  ADD COLUMN IF NOT EXISTS max_reactions INTEGER NOT NULL DEFAULT 1 CHECK (max_reactions >= 0 AND max_reactions <= 10),
  ADD COLUMN IF NOT EXISTS extra_attacks INTEGER NOT NULL DEFAULT 1 CHECK (extra_attacks >= 1 AND extra_attacks <= 10),
  ADD COLUMN IF NOT EXISTS common_action_overrides JSONB NOT NULL DEFAULT '{}'::jsonb;

-- 3. (Opsiyonel) Mevcut Seviye 2+ Rogue karakterlerine Cunning Action ön tanımlama
UPDATE public.bg3_characters
SET common_action_overrides = '{"dash":"bonus_action","disengage":"bonus_action","hide":"bonus_action"}'::jsonb
WHERE LOWER(class_name) = 'rogue'
  AND level >= 2
  AND (common_action_overrides IS NULL OR common_action_overrides = '{}'::jsonb);
