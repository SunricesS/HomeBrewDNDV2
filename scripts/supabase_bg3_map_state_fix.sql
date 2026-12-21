-- ============================================================
-- WebDND: map_state ve saved_maps Eksik Sütun Onarımı (İdempotent)
-- NOT: Eski (legacy) tablolara (public.characters, public.token_presets) KESİNLİKLE dokunmaz.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.map_state (
  id INTEGER PRIMARY KEY DEFAULT 1,
  current_map TEXT DEFAULT '',
  grid_data JSONB,
  fog_data JSONB,
  fog_uncovered JSONB,
  markers JSONB DEFAULT '{}'::jsonb,
  draw_history JSONB DEFAULT '[]'::jsonb,
  game_mode TEXT DEFAULT 'gunes',
  updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.map_state ADD COLUMN IF NOT EXISTS current_map TEXT DEFAULT '';
ALTER TABLE public.map_state ADD COLUMN IF NOT EXISTS grid_data JSONB;
ALTER TABLE public.map_state ADD COLUMN IF NOT EXISTS fog_data JSONB;
ALTER TABLE public.map_state ADD COLUMN IF NOT EXISTS fog_uncovered JSONB;
ALTER TABLE public.map_state ADD COLUMN IF NOT EXISTS markers JSONB DEFAULT '{}'::jsonb;
ALTER TABLE public.map_state ADD COLUMN IF NOT EXISTS draw_history JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.map_state ADD COLUMN IF NOT EXISTS game_mode TEXT DEFAULT 'gunes';
ALTER TABLE public.map_state ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now();
ALTER TABLE public.map_state ADD COLUMN IF NOT EXISTS data JSONB DEFAULT '{}'::jsonb;
ALTER TABLE public.map_state ALTER COLUMN data DROP NOT NULL;
ALTER TABLE public.map_state ALTER COLUMN data SET DEFAULT '{}'::jsonb;

CREATE TABLE IF NOT EXISTS public.saved_maps (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL DEFAULT 'İsimsiz Harita',
  background_url TEXT DEFAULT '',
  grid_settings JSONB DEFAULT '{}'::jsonb,
  walls JSONB DEFAULT '[]'::jsonb,
  interiors JSONB DEFAULT '[]'::jsonb,
  fog_enabled BOOLEAN DEFAULT false,
  ref_width INTEGER DEFAULT 2000,
  ref_height INTEGER DEFAULT 1500,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.saved_maps ADD COLUMN IF NOT EXISTS background_url TEXT DEFAULT '';
ALTER TABLE public.saved_maps ADD COLUMN IF NOT EXISTS grid_settings JSONB DEFAULT '{}'::jsonb;
ALTER TABLE public.saved_maps ADD COLUMN IF NOT EXISTS walls JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.saved_maps ADD COLUMN IF NOT EXISTS interiors JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.saved_maps ADD COLUMN IF NOT EXISTS fog_enabled BOOLEAN DEFAULT false;
ALTER TABLE public.saved_maps ADD COLUMN IF NOT EXISTS ref_width INTEGER DEFAULT 2000;
ALTER TABLE public.saved_maps ADD COLUMN IF NOT EXISTS ref_height INTEGER DEFAULT 1500;
ALTER TABLE public.saved_maps ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now();

-- PostgREST şema önbelleğini yenile (Supabase destekliyorsa)
NOTIFY pgrst, 'reload schema';
