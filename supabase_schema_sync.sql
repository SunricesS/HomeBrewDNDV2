-- Homebrew DnD VTT — Supabase Schema Sync Migration
-- Safe, idempotent migration aligning Supabase tables with server.js persistence contracts.

-- 1. attack_presets missing columns used by buildAttackPresetDbRecord()
ALTER TABLE public.attack_presets
  ADD COLUMN IF NOT EXISTS stat text DEFAULT 'STR',
  ADD COLUMN IF NOT EXISTS attack_type text DEFAULT 'spell',
  ADD COLUMN IF NOT EXISTS spell_level integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS dice_pools jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS status_effects_to_apply jsonb DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS half_damage_on_miss boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS extra_damage integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS attack_count integer DEFAULT 1,
  ADD COLUMN IF NOT EXISTS description text DEFAULT '';

-- 2. token_presets missing columns used by saveTokenPreset / restoreTokenPresets
ALTER TABLE public.token_presets
  ADD COLUMN IF NOT EXISTS max_hp integer,
  ADD COLUMN IF NOT EXISTS ac_bonus integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS has_darkness boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS darkness integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS max_darkness integer DEFAULT 100,
  ADD COLUMN IF NOT EXISTS assigned_attacks jsonb DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS object_type text DEFAULT 'creature',
  ADD COLUMN IF NOT EXISTS object_config jsonb,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();

-- 3. characters optional column for assigned_attacks sync
ALTER TABLE public.characters
  ADD COLUMN IF NOT EXISTS assigned_attacks jsonb DEFAULT '[]'::jsonb;

-- 4. map_state draw_history persistence + grid_data + game_mode
ALTER TABLE public.map_state
  ADD COLUMN IF NOT EXISTS grid_data jsonb,
  ADD COLUMN IF NOT EXISTS draw_history jsonb DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS game_mode text DEFAULT 'gunes';
