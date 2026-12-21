-- ============================================================================
-- WebDND — Çekirdek Bakım & Tam Spoiler Koruması (attack_presets görünürlüğü)
-- KRİTİK NOT: Eski (legacy) tablolara (public.characters, public.token_presets)
-- KESİNLİKLE dokunmaz. Yalnızca public.attack_presets tablosunu idempotent günceller.
-- ============================================================================

-- 1. Özel boss büyülerinin oyunculardan gizlenebilmesi için is_player_visible sütunu
-- Varsayılan TRUE: mevcut tüm standart/wiki büyüleri kırılmadan oyunculara açık kalır.
ALTER TABLE public.attack_presets
  ADD COLUMN IF NOT EXISTS is_player_visible BOOLEAN NOT NULL DEFAULT true;

-- 2. Filtreleme performansı için indeks
CREATE INDEX IF NOT EXISTS idx_attack_presets_is_player_visible
  ON public.attack_presets (is_player_visible);

-- 3. PostgREST şema önbelleğini yenile
NOTIFY pgrst, 'reload schema';
