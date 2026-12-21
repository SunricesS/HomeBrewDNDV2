-- ============================================================
-- WebDND — Fog of War, Harita Kütüphanesi (saved_maps) ve Görüş Menzili (vision_range)
-- Supabase SQL Editor'de doğrudan çalıştırılabilir eksiksiz ve idempotent betik.
-- ============================================================

-- 1. Kayıtlı Haritalar Tablosu (saved_maps)
CREATE TABLE IF NOT EXISTS public.saved_maps (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  background_url TEXT NOT NULL DEFAULT '',
  grid_settings JSONB NOT NULL DEFAULT '{}'::jsonb,
  walls JSONB NOT NULL DEFAULT '[]'::jsonb,
  interiors JSONB NOT NULL DEFAULT '[]'::jsonb,
  fog_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  ref_width INTEGER NOT NULL DEFAULT 2000,
  ref_height INTEGER NOT NULL DEFAULT 1500,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- JSONB arama / performans indeksleri
CREATE INDEX IF NOT EXISTS idx_saved_maps_updated_at
  ON public.saved_maps (updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_saved_maps_walls_gin
  ON public.saved_maps USING gin (walls);
CREATE INDEX IF NOT EXISTS idx_saved_maps_interiors_gin
  ON public.saved_maps USING gin (interiors);

-- saved_maps RLS ve İzin Politikaları
ALTER TABLE public.saved_maps ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "saved_maps_select_all" ON public.saved_maps;
CREATE POLICY "saved_maps_select_all"
  ON public.saved_maps FOR SELECT
  TO anon, authenticated, service_role
  USING (true);

DROP POLICY IF EXISTS "saved_maps_insert_all" ON public.saved_maps;
CREATE POLICY "saved_maps_insert_all"
  ON public.saved_maps FOR INSERT
  TO anon, authenticated, service_role
  WITH CHECK (true);

DROP POLICY IF EXISTS "saved_maps_update_all" ON public.saved_maps;
CREATE POLICY "saved_maps_update_all"
  ON public.saved_maps FOR UPDATE
  TO anon, authenticated, service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "saved_maps_delete_all" ON public.saved_maps;
CREATE POLICY "saved_maps_delete_all"
  ON public.saved_maps FOR DELETE
  TO anon, authenticated, service_role
  USING (true);

-- 2. Karakterlere Görüş Menzili Stat'ı (vision_range, grid hücresi cinsinden varsayılan 6)
ALTER TABLE public.characters
  ADD COLUMN IF NOT EXISTS vision_range INTEGER NOT NULL DEFAULT 6;

-- Mevcut NULL kayıt varsa varsayılan 6 olarak güncelle
UPDATE public.characters
SET vision_range = 6
WHERE vision_range IS NULL;

-- 3. Canlı Harita Durumuna (map_state) Fog of War Verisi Sütunu (fog_data)
ALTER TABLE public.map_state
  ADD COLUMN IF NOT EXISTS fog_data JSONB;

CREATE INDEX IF NOT EXISTS idx_map_state_fog_data_gin
  ON public.map_state USING gin (fog_data);
