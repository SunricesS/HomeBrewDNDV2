-- ============================================================
-- WebDND: BG3 Eşya Gizliliği (Spoiler Koruması) Migrasyonu
-- NOT: Eski (legacy) tablolara (public.characters, public.token_presets) KESİNLİKLE dokunmaz.
-- ============================================================

-- 1. bg3_items tablosuna is_player_visible sütununu ekle (Varsayılan: false / Sadece DM)
ALTER TABLE public.bg3_items
  ADD COLUMN IF NOT EXISTS is_player_visible BOOLEAN NOT NULL DEFAULT false;

-- 2. Geriye dönük akıllı varsayılan:
-- Yalnızca standart başlangıç eşyalarını (is_system_default = true) oyunculara görünür yap;
-- DM veya AI Importer ile eklenen tüm özel eşyalar gizli (false) kalsın.
UPDATE public.bg3_items
SET is_player_visible = true
WHERE is_system_default = true;

-- 3. Görünürlük filtrelemesi için indeks
CREATE INDEX IF NOT EXISTS idx_bg3_items_player_visible
  ON public.bg3_items (is_player_visible);

-- PostgREST şema önbelleğini yenile
NOTIFY pgrst, 'reload schema';
