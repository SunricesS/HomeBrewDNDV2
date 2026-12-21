-- ============================================================================
-- WEBDND BG3 (5e) — 6. AŞAMA: TEPKİ (REACTION) SİSTEMİ SQL MİGRASYONU
-- Yalnızca yeni BG3 tabloları (bg3_characters, bg3_npcs, attack_presets) güncellenir.
-- Eski legacy tablolara dokunulmaz.
-- ============================================================================

-- 1. Oyuncu Karakterleri (public.bg3_characters) tepki tercihleri
ALTER TABLE public.bg3_characters
  ADD COLUMN IF NOT EXISTS reaction_preferences JSONB NOT NULL DEFAULT '{"opportunity_attack":"ask","shield":"ask","counterspell":"ask","hellish_rebuke":"ask"}'::jsonb;

-- 2. NPC / Boss Şablonları (public.bg3_npcs) tepki tercihleri (NPC'ler varsayılan Otomatik)
ALTER TABLE public.bg3_npcs
  ADD COLUMN IF NOT EXISTS reaction_preferences JSONB NOT NULL DEFAULT '{"opportunity_attack":"auto","shield":"auto","counterspell":"auto","hellish_rebuke":"auto"}'::jsonb;

-- 3. Saldırı / Büyü Presetleri (public.attack_presets) opsiyonel tepki anahtarı
ALTER TABLE public.attack_presets
  ADD COLUMN IF NOT EXISTS reaction_key TEXT;
