-- ============================================================================
-- WEBDND BG3 (5e) — 4. AŞAMA: TUR BAZLI CONDITION MOTORU & CONCENTRATION SQL MİGRASYONU
-- KRİTİK KURAL: Eski public.characters ve public.token_presets tablolarına KESİNLİKLE DOKUNMAZ.
-- ============================================================================

-- 1. Oyuncu Karakterleri (public.bg3_characters) aktif durumlar & odaklanma alanları
ALTER TABLE public.bg3_characters
  ADD COLUMN IF NOT EXISTS active_conditions JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS concentration JSONB DEFAULT NULL;

-- 2. NPC / Boss Şablonları (public.bg3_npcs) aktif durumlar & odaklanma alanları
ALTER TABLE public.bg3_npcs
  ADD COLUMN IF NOT EXISTS active_conditions JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS concentration JSONB DEFAULT NULL;

-- 3. Saldırı & Büyü Presetleri (public.attack_presets) opsiyonel odaklanma & durum alanları
-- Not: server/presets.js geriye dönük uyumluluk için aynı alanları dice_pools._meta JSONB içinde de tutar.
ALTER TABLE public.attack_presets
  ADD COLUMN IF NOT EXISTS requires_concentration BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS applied_conditions JSONB NOT NULL DEFAULT '[]'::jsonb;

-- 4. Mevcut dice_pools._meta JSONB verisinden opsiyonel sütunlara güvenli tek seferlik senkronizasyon
UPDATE public.attack_presets
SET
  requires_concentration = COALESCE((dice_pools->'_meta'->>'requiresConcentration')::boolean, FALSE),
  applied_conditions = COALESCE(dice_pools->'_meta'->'appliedConditions', '[]'::jsonb)
WHERE dice_pools IS NOT NULL;
