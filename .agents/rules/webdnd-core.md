---
trigger: always_on
description: WebDND (HomebrewRoll20forme) güncel BG3 VTT mimarisi, legacy Supabase koruması, Tokyo performans/Memory-First disiplini, anti-spoiler güvenliği, sade UI ve doğrulama kuralları.
---

# WebDND Proje Kuralları ve Güncel Mimari Haritası

## 1. Kırmızı Çizgiler & Veritabanı Koruması (ASLA İhlal Etme)
- **Legacy Supabase Dokunulmazlığı:** Eski site aktif kullanıldığı için `public.characters` ve `public.token_presets` tablolarına **KESİNLİKLE** dokunma (`DROP`, `ALTER`, `UPDATE`, `DELETE` yasak).
- **Yalnızca BG3 & Uyumlu Tablolar:** Veritabanı değişiklikleri sadece `public.bg3_characters`, `public.bg3_npcs`, `public.bg3_items`, `public.saved_maps` ve geriye dönük uyumlu kalmak şartıyla `public.attack_presets` tablolarına **idempotent** (`CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`) SQL migrasyonları ile yapılır.
- **PostgREST Şema Yenileme Zorunluluğu:** Her yeni SQL migrasyon dosyasının son satırına `NOTIFY pgrst, 'reload schema';` ekle; migrasyon öncesi çalışma güvenliği için sunucu tarafında eksik sütun fallback koruması (`upsertBg3ItemSafe`, `upsertAttackPresetSafe`) bulundur.
- **`saved_maps` Tekilleştirme & Veri Kaybı Yasağı:** `saved_maps` kaydet/yükle akışında zemin yüzeyleri `id` bazlı tekilleştirilir (`deduplicateSurfacesById`), aynı yüzey çift yüklenmez. `data/bg3-presets.js` içindeki 224+ wiki büyüsü/preseti asla silinmez veya kısaltılmaz.
- **Plan ve SQL Önce Gelir:** Kod yazmadan önce ilgili dosyaları incele, kısa teknik planı ve gerekiyorsa Supabase SQL Editor'de çalıştırılacak eksiksiz SQL migrasyonunu sun, kullanıcı onayını bekle.

## 2. Temel Kural Kaynağı & DM Override Felsefesi
- **Tek Matematik Kaynağı:** Tüm stat/modifier (`Math.floor((score - 10) / 2)`), Proficiency Bonus (`Math.ceil(level / 4) + 1`), AC, Attack Roll, Saving Throw, Spell Save DC (`8 + Prof + SpellMod`), Kritik/Iska ve Direnç kuralları `docs/BG3_RULES.md` dosyasına dayanır. Eski homebrew formüllerini geri getirme.
- **DM Esnekliği (DM Override):** Oyuncular BG3 kısıtlarına tabi tutulurken **DM asla kilitlenmez**: sınırsız token taşıma (`Alt`/serbest mod), kaynakları geçici max üstüne çıkarma, kilitli/tükenmiş NPC/Boss aksiyonlarını `[DM Override]` ile çalıştırma, `locked` condition ekleme, odaklanma/ölüm zarları/kapı/yüzey kontrolü, savaş içi Short/Long Rest ve bekleyen tepkileri tek tıkla pas geçirme her zaman açıktır.
- **Keşif vs. Combat Ayrımı:** Combat kapalıyken hareket, aksiyon, sarf ve tepki kısıtlamaları devre dışıdır.
- **`0` ve `null` Sınır Koruması:** Normalizer ve state geçişlerinde `val || 1` yerine `Number.isFinite` / `??` kullan (`0` aksiyon, `0` HP, `0` slot, `duration: 0` kalıcı yüzey ezilmemeli). `ac_override: null` değeri **asla** `0` yapılmaz.

## 3. Ortak UMD Motor Modülleri (`lib/` → `/js/` İstemci & Sunucu Tek Kaynak)
Yeni kural ve hesaplamaları istemciye/sunucuya kopyalayıp çoğaltma; `lib/` altındaki ortak UMD modüllerine ekle ve `server.js` üzerinden `/js/` olarak sun:
- `lib/game-rules.js` — Temel BG3 stat/modifier, `calculateEffectiveStats`, silah özellikleri (`finesse`, `versatile`, `two_handed`, `light`, `thrown`, `reach`), `WEAPON_ACTIONS_REGISTRY`, `bg3_items`/`bg3_npcs`/`bg3_characters` normalizer'ları.
- `lib/conditions.js` — `CONDITIONS_REGISTRY` (17+ BG3 durumu + `shielded` / `unconscious`), gerçek mekanik `customCondition` (`acDelta`, `attackDelta`, `saveDelta`, `speedMultiplier`, `dotDice`/`dotType`, `grantsAdvantageOnAttack`, `grantsAdvantageAgainst`), Advantage/Disadvantage, yakın Auto-Crit, AC etkileri, Concentration DC (`Math.max(10, Math.floor(dmg / 2))`), `evaluateOffensiveActionClearances`.
- `lib/action-economy.js` — Tur kaynakları (`Action`, `Bonus Action`, `Reaction`, `Movement`, `Extra Attack`), `actionCost`, Rogue Cunning Action, Grid (Chebyshev) ve Serbest Mod (Öklid) mesafe hesapları.
- `lib/death-saves-rest.js` — 0 HP geçişi (`alive | downed | stabilized | dead`), `uses_death_saves`, Death Saves, Instant Death, `Help`/`Heal` kaldırma, BG3 Short/Long Rest (`locked` durumları koruyarak).
- `lib/reactions.js` — `REACTIONS_REGISTRY` (`opportunity_attack`, `shield`, `counterspell`, `hellish_rebuke`), `canUseReaction`, `ask | auto | off`, 10s zaman aşımı ve DM `reactionMode` (`interactive | auto_only | off`).
- `lib/fog-visibility.js` — Fog of War 2D raycasting, duvar (`walls`) & iç mekân (`interiors`) LoS/LoE kontrolleri, interaktif kapılar (`insertDoorOnWallSegment`, `sanitizeFogStateForRole`), 3D platform/irtifa bölgeleri (`elevationZones`, `getGroundElevationAt`).
- `lib/item-effects.js` — Kompleks deklaratif eşya, aura ve özel yetenek motoru: `conditionImmunities`, `passiveConditions`, `conditionalModifiers`, 10 tetikleyicili `triggeredEffects` (`filter`, `maxPerTurn`/`maxPerRest`, `triggerDepth <= 1` döngü koruması), 3D `auras[]` + `sanitizeAurasForPlayerView`, şarjlı `grantedAbilities` ve `attack_presets.dice_pools._meta.skillEffects` (`hpCost`, `requiresTargetCondition`, `teleportToTarget`, `chainBounce`, `grantsAura`, `onHitEffects`, `selfEffects`, `onFailSaveEffects`, `onKillEffects`).
- `lib/combat-preview.js` — Saldırı/büyü isabet yüzdesi, Advantage/Disadvantage nedenleri, High/Low Ground bonusları, `hpCost` / `requiresTargetCondition` engelleri, `activeAuraModifiers` / `customCondition` etkileri ve özet hedef savaş statları.
- `lib/movement-abilities.js` — Zıplama (`Jump`), Uçuş (`Fly` / `Hover`), 3D irtifa ve düşme hasarı, tüm 3D mesafe ve AoE kontrollerinin tek kaynağı (`compute3DDistanceCells`, `isTargetWithinAoE3D`).
- `lib/surfaces.js` — BG3 Zemin Yüzeyleri + birleşik Hazard Zone (`fire`, `acid`, `ice`, `grease`, `web`, `spike_growth`, `water`, `custom`), element tepkimeleri, birikmeyen `2x` zorlu arazi tavanı, 3D irtifa izolasyonu.
- `lib/consumables.js` — Tek kullanımlık eşyalar (`potion`, `scroll`, `throwable`), slot harcamayan parşömen büyüsü, ön doğrulama (`canActorUseConsumable`) ve envanter eksiltme (`decrementInventoryQuantity`).
- `lib/content-importer.js` — DM AI/JSON toplu içerik ayrıştırıcı/doğrulayıcı, canlı şema prompt üreticisi (`buildAiSchemaPrompt`), `presetName` vs. `inlinePreset` ayrımı, çift yönlü `saveAbility`↔`saveStat` normalizasyonu ve varsayılan DM gizliliği.

## 4. Performans & Senkronizasyon Disiplini (Tokyo Supabase Kısıtı)
- **Memory-First + Non-Blocking DB:** Savaş, kapı, yüzey, hareket ve sarf aksiyonları önce sunucu RAM'inde anında çözülüp tek paketle (`combatImpactBatch` veya ilgili scoped olay) Socket.IO üzerinden yayınlanır; Supabase yazımları arka planda non-blocking (`queueBg3CharacterUpdate`, debounced `backupMapState`) yapılır.
- **Akıcı İstemci Render'ı:** `mousemove` dinleyicilerinde ağır DOM/hesaplama yerine `requestAnimationFrame` + hedef/anahtar önbelleği kullanılır.
- **Artımlı Combat Log:** Savaş günlüğü her yeni satırda tüm listeyi yeniden oluşturmak yerine artımlı (incremental) DOM ekleme ile güncellenir.

## 5. Anti-Spoiler & Sunucu Güvenlik Kuralları
- **Yalnızca UI Gizlemesi Yetmez:** Oyuncu istemcilerinin REST API veya Socket.IO ağ paketlerine (F12/Network) şu veriler **ASLA** gönderilmez (`server/item-visibility.js` & `lib/fog-visibility.js`):
  - `bg3_items` (`is_player_visible: false` — oyuncunun kendi envanter/ekipmanındakiler hariç),
  - `attack_presets` (`is_player_visible: false` — oyuncunun kendi karakterine atanmış veya sahip olduğu eşyanın `presetName` referansıyla eriştiği büyüler hariç),
  - `bg3_npcs` şablon kütüphanesi (DM-only: REST API `403`, oyuncu soketlerine `[]`),
  - Harita token'ları ve combatant kayıtlarındaki `dmNotes` / `dm_notes` alanları (`sanitizeMarkerForRole`, `sanitizeCombatStateForRole`),
  - Kapıların `isLocked` kilit bilgisi (`sanitizeFogStateForRole`, `broadcastDoorStateScoped`) ve Fog of War altındaki gizli yüzeyler.
- **Bağlantı Sırası Güvenliği (`connection` → `playerJoin`):** İlk `connection` anında rol doğrulanana kadar tüm paketler oyuncu-güvenli (`isDm = false`) gönderilir; DM `playerJoin` ile doğrulandığında tam katalog, NPC şablonları ve `dmNotes` dahil marker/combat verileri DM soketine yeniden gönderilir.
- **Özet Stat & Aura Anti-Spoiler Koruması:** Gizli boss eşyaları oyunculara sızdırılmazken Faz 3 `combat-preview.js` için gereken hesaplanmış özet savaş statları (`effectiveStats`, `effectiveAc`, `effectiveConditionImmunities`, `activeAuraModifiers`) temizlik sırasında korunur; gizli eşya auralarının ad/kimliği `sanitizeAurasForPlayerView` ile gizlenir ve haritada Fog of War dışındaki token auraları çizilmez.
- **Yetki Koruması:** DM dışındaki istekler mevcut `attack_presets` kayıtlarını değiştiremez/silemez (`403`), `bg3_npcs` ve DM importer/grant uç noktalarına erişemez.

## 6. Sade UI, Dil Standardı & Savaş Değişmezleri
- **Standart D&D 5e / BG3 İngilizce Dil Kuralı:** Tüm UI metinleri, tooltip'ler, toast bildirimleri, Combat Log satırları, API hata mesajları ve AI Importer promptları doğal **D&D 5e / BG3 İngilizcesiyle** yazılır (`Action`, `Bonus Action`, `Reaction`, `Movement`, `Immune`, `Resistant (½)`, `Vulnerable (2x)`, `Out of Range`, `Line of Sight Blocked`, `High Ground (+2)`, `Low Ground (-2)`, `Concentration`, `Opportunity Attack`, `Short Rest`, `Long Rest`, `Death Saving Throw`, `DM Only (Hidden)`, `Player Visible`).
- **Yapısal Kod Zorunluluğu (Metne Bağlı Mantık Yasağı):** Oyun mantığı, SFX tetikleyicileri ve rozet renklendirmeleri **asla** çeviri metnine (`"Odak Bozuldu"`, `"Bağışık"`, `"KRİTİK"`) bakmaz; yalnızca yapısal alanlara (`badgeCode`, `eventType`, `sfxCue`, `status`) bakar. Girdi normalizer'ları (`conditions`, `surfaces`, `combat-math`, `consumables`, `reactions`, `item-effects`, `content-importer`) Supabase'deki eski kayıtlarla geriye dönük uyumluluk için Türkçe alias'ları kabul etmeye devam eder.
- **Kompakt Görsel Sınırlar:** Token üzerinde en fazla `3` durum rozeti + `+N` taşma göstergesi; ekranda aynı anda en fazla `3` toast bildirimi (`lib/ui-helpers.js`).
- **Yüzey ve Auralarda Sıfır Metin Kalabalığı:** Haritadaki yüzey/hazard poligonları ve deklaratif 3D aura halkaları (`.token-declarative-aura-ring`) üzerinde başlık veya açıklama yazısı çizilmez; renk/SVG desen ile ayrılır, inceleme sağ tık popover'ı ile yapılır. Aktif saldırı/büyü/zıplama hedeflemesi açıkken sağ tık daima hedefleme iptaline öncelik verir.
- **İptal Güvenliği:** Hedefleme `ESC` veya sağ tıkla iptal edildiğinde Action, Bonus Action, Reaction, Spell Slot veya Sarf eşyası **asla** harcanmaz.
- **Döngü, Zorunlu Hareket & Çift Tetiklenme Koruması:**
  - Zincirleme eşya/aura/yetenek efektleri `isTriggeredEffect: true` ve `triggerDepth` (`<= 1`) sınırı ile sonsuz döngüye veya aura ping-pong'una girmez; aura `on_enter` aynı turda aynı hedefe en fazla `1` kez çalışır; kombine zorlu arazi tavanı daima `2x` kalır.
  - `applyForcedTokenDisplacement` (`pushCells`/`pullCells`) ve `applySafeTeleport` (`teleportToTarget`) kesinlikle **Fırsat Saldırısı tetiklemez**; duvar/kapalı kapıda (`analyzePhysicalPath`) ve aynı irtifadaki canlı token önünde durur, yeni zemine (`getGroundElevationAt`) oturur, `>= 15 ft` yükseklikten itmede düşme hasarı + `prone` ve iniş yüzey tetiği uygular.
  - Bomba+yüzey bırakan aksiyonlar aynı turda ikinci kez `on_enter` tetiklemez (`markTargetsTriggeredForSurface`).
- **3D Mesafe Tek Kaynağı:** Menzil ve alan kontrolleri her yerde `compute3DDistanceCells` / `isTargetWithinAoE3D` üzerinden yapılır.

## 7. Zorunlu Doğrulama Kontrol Listesi
Her özellik veya düzeltme tamamlandığında rapordan önce şunları eksiksiz çalıştır ve sonuçlarını bildir:
1. **Sözdizimi Kontrolü:** Değiştirilen tüm `.js` dosyalarında `node --check` kontrolü.
2. **Birim Testleri:** `node --test tests/*.test.js` (yeni modül/bakım testleri ve legacy tablo koruma testi dahil, `0` hata).
3. **Derleme Kontrolü:** Windows ortamında `npm.cmd run build` (Tailwind CSS + Next.js production build, `exit code 0`).
4. **SQL Hatırlatması:** Yeni SQL migrasyonu eklendiyse dosya yolunu ve Supabase SQL Editor'de çalıştırılması gerektiğini rapor sonunda belirt.
