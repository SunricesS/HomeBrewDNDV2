-- WebDND BG3 Hedefleme Sistemi — Opsiyonel Supabase Migration
-- Not: Sunucu tarafı (server/presets.js) geriye dönük uyumluluk için hedefleme
-- verilerini zaten mevcut `dice_pools._targeting` JSONB alanında saklar.
-- İsterseniz sorgulanabilirlik için aşağıdaki indeks ve/veya kolonları da ekleyebilirsiniz.

-- 1. dice_pools._targeting JSONB alanı için GIN indeksi (opsiyonel performans)
CREATE INDEX IF NOT EXISTS idx_attack_presets_dice_pools_gin
  ON public.attack_presets USING gin (dice_pools);

-- 2. Opsiyonel ayrı sütunlar (Supabase şemasında doğrudan sütun olarak da görmek isterseniz)
ALTER TABLE public.attack_presets
  ADD COLUMN IF NOT EXISTS target_type TEXT NOT NULL DEFAULT 'single',
  ADD COLUMN IF NOT EXISTS max_targets INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS allow_duplicate_targets BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS aoe_shape TEXT NOT NULL DEFAULT 'circle',
  ADD COLUMN IF NOT EXISTS aoe_radius NUMERIC NOT NULL DEFAULT 2;

-- 3. Mevcut JSONB verisinden opsiyonel sütunlara tek seferlik senkronizasyon (güvenli)
UPDATE public.attack_presets
SET
  target_type = COALESCE(dice_pools->'_targeting'->>'targetType', CASE WHEN COALESCE((dice_pools->'_aoe'->>'isAoe')::boolean, false) THEN 'aoe' WHEN COALESCE(attack_count, 1) > 1 THEN 'multi' ELSE 'single' END),
  max_targets = COALESCE((dice_pools->'_targeting'->>'maxTargets')::integer, GREATEST(1, COALESCE(attack_count, 1))),
  allow_duplicate_targets = COALESCE((dice_pools->'_targeting'->>'allowDuplicateTargets')::boolean, TRUE),
  aoe_shape = COALESCE(dice_pools->'_targeting'->>'aoeShape', 'circle'),
  aoe_radius = COALESCE((dice_pools->'_targeting'->>'aoeRadius')::numeric, (dice_pools->'_aoe'->>'radius')::numeric, 2)
WHERE dice_pools IS NOT NULL;
