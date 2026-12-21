# Proje Genel Bakış ve Geliştirici Rehberi (PROJECT_OVERVIEW.md)

Bu rehber, **Homebrew Roll20 DnD Web Arayüzü** projesinin mimarisini, veritabanı şemasını, ağ protokollerini ve istemci/sunucu kod yapısını özetlemektedir. Gelecekte projeye dahil olacak yapay zeka modelleri ve geliştiricilerin tüm kaynak kodunu baştan sona okumasına gerek kalmadan sistemi anlamasını hedefler.

---

## 1. Genel Teknoloji Yığını (Tech Stack)

- **Backend:** Node.js, Express, Socket.io (WebSocket), Supabase-JS (İstemci Kütüphanesi), Axios, Dotenv
- **Database (Supabase):** PostgreSQL (REST API ve in-memory senkronizasyon yedeklemesi için)
- **Frontend:** Vanilla HTML5, CSS3 (Gelişmiş Değişkenli Tasarım Sistemi, Glassmorphism, Responsive Sidebar), Vanilla Javascript (ES6+)
- **Dış Servis Entegrasyonu:** ImgBB API (Resim yükleme ve saklama servisi)

---

## 2. Klasör ve Dosya Yapısı

```
HomebrewRoll20forme-main/
├── server.js               # Express + Socket.io ince başlatıcı (server/* modüllerini ve Next.js'i bağlar)
├── server/                 # Modüler sunucu çekirdeği
│   ├── state.js            # Merkezi bellek durumu (fogState ve savedMaps dahil), yardımcılar & oturum önbelleği
│   ├── presets.js          # Saldırı, durum ve token şablonları yöneticisi & Supabase senkronizasyonu
│   ├── persistence.js      # map_state ve saved_maps Supabase yedekleme/geri yükleme (drawHistory, markers, fog_data)
│   ├── combat-engine.js    # Durum efektleri, tur sonu DoT, inisiyatif, aura & tuzak mekanikleri
│   ├── socket-handlers.js  # Socket.io olay yöneticileri (oturum, token, çizim, fog, haritalar, savaş, şablonlar)
│   └── routes/
│       └── api.js          # REST API rotaları (/upload, /api/characters, /api/maps, /api/combat/* vb.)
├── lib/                    # Saf ve paylaşımlı oyun kuralı/zar/görüş hesaplama modülleri
│   ├── game-rules.js       # Modifikatör, Spell DC, inisiyatif formülü, visionRange, harita/şablon birleştirme
│   ├── fog-visibility.js   # 2D Raycasting görüş poligonu, duvar (LOS/LOE) kesişimi ve iç mekân maskeleme
│   └── combat-math.js      # Zar motoru, direnç/zayıflık ve hasar/şifa hesaplamaları
├── data/                   # Paylaşımlı BG3 hazır veri paketleri
├── app/                    # Next.js App Router sayfaları ve bileşenleri
│   ├── globals.css         # Tailwind temel stilleri
│   ├── layout.jsx          # Ana layout ve metadata
│   ├── page.jsx            # Modern giriş ve karakter seçimi ekranı (/)
│   └── gallery/
│       └── page.jsx        # Modern harita & görsel galerisi (/gallery)
├── public/                 # İstemci tarafı statik dosyaları
│   ├── favicon.ico
│   ├── game.html           # Ana masaüstü oyun ekranı (Harita tuvali ve DM/Oyuncu kontrol paneli)
│   ├── css/
│   │   ├── panel-modern.css # Modern panel stilleri
│   │   ├── style.css       # Ana tema ve oyun stilleri
│   │   └── tailwind.css    # Derlenmiş Tailwind CSS çıktısı
│   └── js/
│       ├── client/         # Modüler istemci çekirdeği (sıralı yüklenir)
│       │   ├── core-state.js       # Global state, HP/karanlık/mod yardımcıları & log
│       │   ├── tokens-dnd.js       # Token render, sürükle-bırak & marker editörü
│       │   ├── objects-modals.js   # Marker ekleme, token şemaları, objeler & DM editörü
│       │   ├── context-batch-ui.js # Sağ tık context menü, token saldırı yöneticisi & toplu atama
│       │   ├── status-toolbox.js   # Durum efektleri & custom efekt oluşturucu
│       │   ├── drawing-camera.js   # Çizim katmanı, resim drop, kamera & Fog of War kancası
│       │   └── socket-bootstrap.js # Socket.io eventleri, zar, darbe efektleri & keep-alive
│       ├── aoe-damage.js   # Alan etkili hasar ve şablon mantığı
│       ├── attack-panel.js # DM Saldırı/Hasar paneli çekirdek akışı & __webdnd_attackPresetsBridge
│       ├── attack-presets-modal.js # Hazır saldırı katalogu & preset oluşturucu modalı
│       ├── combat-effects.js # Çarpışma ve büyü görsel efektleri
│       ├── combat-targeting.js # BG3 tarzı etkileşimli hedefleme motoru (single/multi/aoe)
│       ├── combat-tracker.js # İnisiyatif ve tur takipçisi
│       ├── i18n.js         # Dil ve yerelleştirme desteği (TR/EN)
│       ├── layout-editor.js # HUD ve panel yerleşim düzenleyici (F6)
│       ├── map-grid.js     # Harita ızgara (grid) sistemi
│       ├── fog-of-war.js   # 3 katmanlı Fog of War canvas, Harita Edit Modu (duvar/iç mekân) & Harita Kütüphanesi
│       ├── panel-manager.js# Panel pencereleri ve yuvalama yönetimi
│       └── terrain-hazard.js # Tehlikeli arazi ve zemin efektleri
├── tests/                  # Node.js test suite (node --test)
│   ├── game-rules.test.js
│   └── combat-math.test.js
├── scripts/                # Yardımcı geliştirici ve test/migration scriptleri
│   ├── host.js             # Yerel/ngrok sunucu başlatıcı
│   ├── supabase_targeting_migration.sql # Attack preset hedefleme şeması migration SQL'i
│   ├── supabase_fog_maps_migration.sql  # saved_maps tablosu, characters.vision_range & map_state.fog_data SQL'i
│   └── test_db.js          # Supabase bağlantı test betiği
├── next.config.js          # Next.js yapılandırması
├── tailwind.config.js      # Tailwind CSS yapılandırması
├── postcss.config.js       # PostCSS yapılandırması
├── package.json            # Bağımlılıklar ve npm scriptleri
├── THEME_GUIDE.md          # Projenin görsel tasarım tokens ve CSS kurallarını içeren rehber
├── PROJECT_OVERVIEW.md     # (Bu Dosya) Projenin genel mimari rehberi
└── .env                    # Supabase ve ImgBB API anahtarlarını barındıran yerel dosya
```

---

## 3. Supabase Veritabanı Şeması

Proje, verileri saklamak için Supabase PostgreSQL veritabanını kullanır. Şemada 4 ana tablo bulunmaktadır:

### 3.1. `profiles` Tablosu
Sistemdeki kullanıcı profillerini saklar.
- `id` (uuid, Primary Key)
- `username` (text) - Kullanıcı adı.
- `role` (text) - Kullanıcı rolü (`player` veya `dm`).

### 3.2. `characters` Tablosu
Oyuncuların oluşturduğu karakter kartlarını saklar.
- `id` (uuid, Primary Key)
- `user_id` (uuid, Foreign Key -> profiles.id)
- `name` (text) - Karakter adı.
- `hp_max` (int) - Maksimum can değeri.
- `hp_current` (int) - Mevcut can değeri.
- `ac` (int) - Zırh Sınıfı (Base Armor Class).
- `ac_bonus` (int) - Zırh Sınıfı Bonusu.
- `corruption` (int) - Karakter yozlaşma (corruption) yüzdesi.
- `spell_slots` (jsonb) - Büyü yuvaları durumunu tutar. `{ lvl1: X, lvl2: Y, lvl3: Z, lvl4: W }`.
- `stats` (jsonb) - D&D statları ve bonusları.
  `{ str: 10, str_bonus: 0, dex: 10, dex_bonus: 0, int: 10, int_bonus: 0, con: 10, con_bonus: 0, wis: 10, wis_bonus: 0, chr: 10, chr_bonus: 0 }`.
- `avatar_url` (text, nullable) - Karakter resmi URL'si.

### 3.3. `images` Tablosu
DM'lerin yüklediği harita arka plan resimlerinin metadata kayıtları.
- `id` (int, Primary Key)
- `name` (text) - Resim adı.
- `url` (text) - ImgBB sunucularındaki direkt URL.

### 3.4. `map_state` Tablosu
Mevcut oyun oturumunun harita durumunu (çizimler, tokenlar vb.) düzenli aralıklarla yedeklemek için tek satırlık bir tablo.
- `id` (int, Primary Key - Her zaman `1`)
- `data` (jsonb) - Haritanın durumunu temsil eden JSON veri yapısı:
  - `players`: Bağlı oyuncuların pozisyon ve token verileri.
  - `markers`: DM'in haritaya eklediği NPC ve HP'li işaretçiler.
  - `drawHistory`: Çizim geçmişi listesi.
  - `mapBgUrl`: Geçerli harita arka plan resmi.

### 3.5. `attack_presets` Tablosu
DM'in saldırı panelinde kullandığı ve özelleştirdiği hazır saldırı presetlerini saklar.
- `id` (text, Primary Key) - Preset benzersiz kimliği (Örn: `atk_preset_flame_sword`, `atk_custom_...`).
- `name` (text) - Saldırı / Preset adı.
- `stat` (text) - Saldırının temel statı (`STR`, `DEX`, `CON`, `INT`, `WIS`, `CHA`).
- `attack_type` (text) - Saldırı türü (`physical` veya `spell`).
- `spell_level` (int) - Büyü seviyesi (1-4).
- `dice_pools` (jsonb) - Fiziksel, elementel ve büyü zar havuzları ve bonusları (`{ phys: {}, elem1: {}, elem2: {}, spell: {} }`).
- `status_effects_to_apply` (jsonb) - Vuruş sonrası hedefe uygulanacak durum efektleri listesi.
- `half_damage_on_miss` (boolean) - Iskalama durumunda yarım hasar vurulsun mu?
- `extra_damage` (int) - Ekstra sabit hasar.
- `attack_count` (int) - Saldırı adedi (Multi-attack).
- `dice_pools._targeting` (jsonb) - Hedefleme şeması (`{ targetType: 'single'|'multi'|'aoe', maxTargets, allowDuplicateTargets, aoeShape: 'circle'|'cone'|'line'|'square', aoeRadius }`). İsteğe bağlı doğrudan kolonlar için `scripts/supabase_targeting_migration.sql` mevcuttur.
### 3.6. `status_presets` Tablosu
DM'in durum efektleri panelinde oluşturduğu ve özelleştirdiği durum etkisi şablonlarını saklar.
- `id` (text, Primary Key) - Durum efekti benzersiz kimliği (Örn: `preset_burn`, `custom_...`).
- `name` (text) - Durum efekti adı (Örn: `Yanma`, `Kanama`, `Körlük`).
- `icon` (text) - Görsel emoji / simge (Örn: `🔥`, `🩸`, `👁️`).
- `duration` (int, nullable) - Etki süresi (Tur cinsinden. NULL ise kalıcı etki).
- `effects` (jsonb) - Etki parametreleri (Örn: `{ dotDamage: { min: 1, max: 6 }, blind: true, paralyzed: true }`).
- `created_at` (timestamptz) - Oluşturulma tarihi.

### 3.7. `token_presets` Tablosu
DM'in haritaya eklediği yaratık ve NPC şablonlarını (şemalarını) kalıcı olarak saklar.
- `id` (text, Primary Key) - Şema benzersiz kimliği (Örn: `token_preset_...` veya `tp_...`).
- `name` (text) - Şema / Yaratık adı (Örn: `Goblin Okçu`, `Ork Savaşçı`).
- `img_url` (text, nullable) - Token görsel URL'si.
- `color` (text) - Token rengi (Varsayılan `#f1c40f`).
- `hp` (int, nullable) - Başlangıç mevcut can değeri.
- `max_hp` (int, nullable) - Maksimum can değeri.
- `size` (int) - Token boyutu (piksel, varsayılan `50`).
- `ac` (int) - Zırh sınıfı (Varsayılan `10`).
- `ac_bonus` (int) - AC bonusu.
- `stats` (jsonb) - D&D statları ve bonusları (`{ str, str_bonus, dex, dex_bonus, ... }`).
- `has_darkness` (boolean) - Kenan modu karanlık alanı aktif mi?
- `darkness` (int) - Mevcut karanlık.
- `max_darkness` (int) - Maksimum karanlık.
- `assigned_attacks` (jsonb) - Şemaya atanmış hazır saldırı ID'leri listesi.
- `object_type` (text) - Varlık türü (`creature`, `explosive`, `aura`).
- `object_config` (jsonb, nullable) - Cansız obje ayarları (yarıçap, hasar, durum efektleri vb.).
- `created_at` (timestamptz) - Oluşturulma tarihi.
- `updated_at` (timestamptz) - Son güncelleme tarihi.

---

## 4. REST API Endpoint'leri

Sunucu (`server.js`) üzerinde tanımlı REST rotaları ve kabul ettikleri veri yapıları:

| Metot | Rota | Açıklama | Girdi (Body/Param) | Çıktı (JSON) |
|---|---|---|---|---|
| **GET** | `/ping` | Sunucu sağlık kontrolü. | - | `'pong'` (Plain text) |
| **POST** | `/upload` | ImgBB servisine base64 resmi yükler ve Supabase `images` tablosuna ekler. | `{ image: "base64Data...", name: "Resim Adı" }` (max 10MB) | `{ url: "http://..." }` |
| **GET** | `/api/gallery-images` | Yüklenmiş tüm galeri resimlerini döner. | - | `[{ id, name, url }, ...]` |
| **GET** | `/api/profiles` | Kayıtlı tüm kullanıcı profillerini döner. | - | `[{ id, username, role }, ...]` |
| **GET** | `/api/characters/:userId` | Belirli bir kullanıcıya ait karakterleri döner. | `:userId` (URL Param) | `[{ id, name, hp_max, ... }, ...]` |
| **GET** | `/api/characters` | Veritabanındaki tüm karakter kartlarını döner (Saldırı Paneli seçicisi için). | - | `[{ id, name, ... }, ...]` |
| **POST** | `/api/combat/attack` | Saldıran, hedef ve hasar girdilerine göre sunucu tarafında güvenli zar ve hasar hesaplaması yapar. | *Aşağıdaki Bknz: 4.1* | `{ attacks: [...], totalDamage: X, attackType: "..." }` |
| **POST** | `/api/combat/apply-damage` | Hesaplanan hasarı karakter kartına (Supabase) veya DM işaretçisine (bellek) uygular. | `{ targetType: "character"/"marker", targetId: "id", damage: X }` | `{ success: true, newHp: Y, targetType: "..." }` |
| **PUT** | `/api/characters/:charId` | Bir karakter kartının niteliklerini günceller. | `{ hp_current, hp_max, ac, ac_bonus, corruption, spell_slots, stats }` | `{ success: true, updates: {...} }` |
| **POST** | `/api/characters` | Yeni bir karakter kartı oluşturur. | `{ user_id, name, hp_max, stats, avatar_url, ac, ac_bonus }` | `[{ yeni_karakter_verileri }]` |

### 4.1. `/api/combat/attack` Girdi Formatı (Payload)
```json
{
  "attackerStats": { "stat": 14, "bonus": 2 },
  "targetAC": 15,
  "attackType": "physical",
  "advantage": false,
  "disadvantage": false,
  "attackCount": 1,
  "extraDamage": 0,
  "physical": { "min": 1, "max": 8, "extraMin": 0, "extraMax": 0, "weakness": false, "resistance": false },
  "element1": { "min": 0, "max": 0, "extraMin": 0, "extraMax": 0, "weakness": false, "resistance": false },
  "element2": { "min": 0, "max": 0, "extraMin": 0, "extraMax": 0, "weakness": false, "resistance": false },
  "spell": { "min": 0, "max": 0, "extraMin": 0, "extraMax": 0, "level": 1 }
}
```

---

## 5. Socket.io WebSocket Protokolü ve Senkronizasyon

Web tabanlı eşzamanlı harita etkileşimleri ve zar atma olayları WebSocket üzerinden iletilir.

### 5.1. İstemciden Gönderilen Eventler (Client -> Server)
- `playerJoin` (`{ sessionId, character, role, profile }`): İstemci bağlandığında sunucuda player nesnesini başlatır.
- `createMarker` (`{ x, y, name, color, imgUrl, hp, maxHp, ac, stats, size }`): DM'in haritaya can barı olan bağımsız bir token (NPC/Canavar) eklemesini sağlar.
- `deleteMarker` (`markerId`): DM'in bir harita işaretçisini silmesini sağlar.
- `editMarker` (`{ id, hp, size }`): DM'in işaretçi verilerini güncellemesini sağlar.
- `updateBg` (`url`): DM'in harita arka planını değiştirmesini tetikler.
- `updateTokenAppearance` (`{ imgUrl, color }`): Oyuncunun kendi token görselini veya rengini özelleştirmesini sağlar.
- `updateCharacter` (`{ id, characterId, hp_current, hp_max, stats, ... }`): DM'in bir karakter verisini güncellemesi.
- `drawLine` (`{ x0, y0, x1, y1, color }`): Harita üzerine çizilen çizgiyi sunucuya iletir.
- `requestClearAllDrawings` (): Haritadaki tüm çizimleri sıfırlama isteği (Çizim araç çubuğundaki temizle butonu).
- `requestClearMyDrawings` (): Oyuncunun sadece kendi çizimlerini sıfırlama isteği.
- `rollDice` (`{ diceType, rollerName }`): Sunucu tarafında rastgele zar atılıp herkese yayınlanmasını tetikler.
- `playerMovement` (`{ id, x, y }`): Bir token'ın harita üzerindeki yeni koordinatını sunucuya bildirir.
- `forceSave` (): DM'in harita durumunu veritabanına anlık yedeklemesini tetikler.
- `combatActionExecuted` (`{ actionId, attacker, preset, targetType, targets, aoeCenter, chosenSpellLevel }`): Uygulanan saldırı/yetenek hedeflerini (`count` tekrar sayılarıyla), seçilen upcast büyü seviyesini ve AoE merkezini odaya yayınlamak üzere sunucuya bildirir.
- `triggerAttackMiss` (`{ targetType, targetId, missCount, attackType, impactId, attackOutcomes }`): Tamamen veya kısmen ıskalayan saldırılar için `ISKA`/`MISS` görsel geri bildirimini odaya iletir.
- `getTokenPresets` (): DM'in kayıtlı token şemalarını talep etmesi.
- `saveTokenPreset` (`presetData`): DM'in yeni bir token şeması kaydetmesi veya güncellemesi (Supabase senkronize).
- `deleteTokenPreset` (`presetId`): DM'in bir token şemasını silmesi (Supabase senkronize).

### 5.2. Sunucudan Yayınlanan veya Gönderilen Eventler (Server -> Client)
- `currentPlayers` (`players` listesi): Sadece yeni katılan istemciye mevcut tüm oyuncuları gönderir.
- `newPlayer` (`player` nesnesi): Diğer oyunculara yeni bağlanan tokenı bildirir.
- `playerDisconnected` (`socketId`): Bağlantısı kopan oyuncunun tokenını haritadan kaldırmayı sağlar.
- `currentMarkers` (`markers` listesi): Mevcut harita işaretçilerini yeni bağlanan istemciye gönderir.
- `newMarker` (`marker` nesnesi): Herkese yeni oluşturulan işaretçiyi bildirir.
- `removeMarker` (`markerId`): Silinen işaretçinin haritadan kaldırılmasını sağlar.
- `updateMarkerData` (`marker` nesnesi): İşaretçinin HP ve boyut güncellemelerini yayınlar.
- `updateBg` (`mapBgUrl`): Herkese güncel arka plan URL'sini bildirir.
- `tokenAppearanceUpdated` (`{ id, imgUrl, color }`): Bir token'ın görüntüsünün değiştiğini bildirir.
- `tokenPresetsUpdated` (`presets` listesi): Tüm DM istemcilerine güncel token şeması listesini yayınlar.
- `characterUpdated` (`{ id, updates }`): Karakter kartındaki can/stat güncellemelerini yayınlar.
- `drawHistory` (`drawHistory` dizisi): Bağlanıldığında veya temizlendiğinde tüm çizim geçmişini gönderir.
- `draw` (`line` nesnesi): Anlık olarak çizilen çizgiyi diğer istemcilere yayınlar.
- `diceRolled` (`{ rollerName, diceType, result }`): Atılan zarın sonucunu loglara eklenmesi için herkese yayınlar.
- `updateTokenPosition` (`{ id, x, y }`): Token hareketini diğer istemcilerde yumuşak bir şekilde günceller.
- `combatActionBroadcast` (`{ actionId, senderSocketId, attacker, preset, targetType, targets, aoeCenter, chosenSpellLevel, timestamp }`): Odadaki istemcilere hedef vurgularını, tekrar rozetlerini (`xN`), AoE önizleme flaşını ve savaş günlüğü özetini senkronize eder.
- `attackMissImpact` (`{ targetType, targetId, missCount, attackType, impactId, senderSocketId, attackOutcomes }`): Iskalayan saldırılar için token üzerinde `ISKA`/`MISS` yüzen metni ve kaçınma animasyonunu tetikler (`attackHitImpact` de çoklu sonuçlarda `attackOutcomes` ile karma isabet/ıska gösterir).
- `saveComplete` (): DM istemcisine haritanın veritabanına yedeklendiğini onaylar.

---

## 6. Bellek (In-Memory) Durum Yönetimi

Sunucu tarafında `server.js` belleğinde tutulan ve her **30 saniyede bir** Supabase `map_state` tablosuna otomatik kaydedilen yapılar:

- `players`: Bağlı olan tüm socket kullanıcıları.
  - Yapı: `socket.id` -> `{ id, sessionId, x, y, role, profile, character, color, imgUrl }`
- `markers`: Harita üzerine eklenmiş NPC işaretçileri.
  - Yapı: `marker_id` -> `{ id, x, y, name, color, imgUrl, hp, maxHp, ac, stats, size }`
- `drawHistory`: Canvas üzerinde yapılmış tüm çizimlerin koordinat ve renk geçmişi (Maksimum 10,000 çizgiyle sınırlıdır).
- `mapBgUrl`: Mevcut harita arka plan görselinin URL'si.
- `sessionCache`: Kopan oyuncuların durumunu 24 saat boyunca saklayan ve tekrar bağlandıklarında kaldıkları konumdan başlamalarını sağlayan yapı.

---

## 7. İstemci Tarafı Modülleri

1. **Next.js Giriş ve Galeri (`app/page.jsx`, `app/gallery/page.jsx`):**
   - Rol seçimine (`dm` / `player`) göre `sessionStorage` ayarlar; DM rolü doğrudan profil listesine/ekrana geçer, oyuncular `/api/profiles` ve `/api/characters/:userId` üzerinden seçim/oluşturma yapar.
   - `/gallery` rotası yüklenen harita/token görsellerini yönetir.
2. **Modüler Oyun Çekirdeği (`public/js/client/*.js`, sırayla yüklenir):**
   - `core-state.js`: Global durum (`socket`, `tokens`, `allPlayers`, paylaşılan preset dizileri), i18n yardımcıları, loglama, HP/karanlık çubukları ve Kenan modu tur özeti.
   - `tokens-dnd.js`: Token DOM render/güncelleme, sürükle-bırak hareketi, harita token araması ve marker düzenleme modalı.
   - `objects-modals.js`: Marker oluşturma, hızlı token şeması rafı/yerleşim modu, cansız obje aura/hazard halkaları ve DM oyuncu editörü.
   - `context-batch-ui.js`: Sağ tık token context menüsü, token saldırı yöneticisi modalı ve toplu saldırı atama modalı.
   - `status-toolbox.js`: Durum efektleri kütüphanesi ve özel durum efekti oluşturucu (DM Toolbox).
   - `drawing-camera.js`: Harita çizim canvas'ı (`window.__webdnd_drawing`), resim sürükle-bırak yükleme, zoom/pan kamerası ve gelecek **Fog of War** katmanı için `window.__webdnd_fogHost` kancası.
   - `socket-bootstrap.js`: Tüm `socket.io` dinleyicileri, zar atma, paylaşılan vuruş/ıska/şifa efektleri (token bazlı gecikmeli/kaydırmalı kuyruk), keep-alive ping ve dil değişimi yenilemeleri.
3. **Saldırı & Hedefleme Sistemi (`public/js/attack-panel.js`, `public/js/attack-presets-modal.js`, `public/js/combat-targeting.js`, `public/js/combat-tracker.js`):**
   - `attack-panel.js`: Saldıran/hedef seçimi, zar/hasar/şifa/ıska sonuç hesaplama (`/api/combat/attack`), upcast slot düşümü, hasar/ıska uygulama (`/api/combat/apply-damage` & `triggerAttackMiss`) ve `window.__webdnd_attackPresetsBridge` köprüsü.
   - `attack-presets-modal.js`: Hazır saldırı katalogu ve çok sekmeli saldırı/büyü şablonu oluşturucu modalı (`#dm-attack-presets-modal` — `targetType`, `maxTargets`, `allowDuplicateTargets`, `aoeShape`, `aoeRadius`, `upcastScaling` alanları dahil).
   - `combat-targeting.js`: Alt hotbar'dan veya panelden başlatılan BG3 tarzı büyü slotu seçicisi (`#bg3-spell-slot-popover` — kalan/maksimum slotlar ve canlı upcast önizlemesi) + etkileşimli hedefleme motoru (`single` anında tıkla-uygula, `multi` xN sayaçlı & onay çubuklu çoklu seçim, `aoe` canlı imleç takipli SVG overlay & anlık alan vurgusu) ve `combatActionBroadcast` uzak görselleştiricisi.

---

## 8. Önemli Tasarım Token'ları ve Class'lar

Projenin genel tasarım kuralları `THEME_GUIDE.md` dosyasında belgelenmiştir. Ancak kod yazarken sık karşılaşılan kritik seçiciler şunlardır:

- **Mavi Vurgu Renkleri:** `var(--accent)` (`#0ea5e9`), `var(--accent-hover)` (`#38bdf8`), `var(--accent-glow)` (`rgba(14, 165, 233, 0.3)`)
- **Koyu Taban Renkler:** `var(--bg-primary)` (`#060a13`), `var(--bg-secondary)` (`#0b111e`), `var(--bg-card)` (`#0f172a`)
- **Cam Efekti (Glassmorphism):** `.glass-panel` veya `.modal-box` gibi ögelerde `backdrop-filter: blur(12px)` ile uygulanır.
- **Yeniden Boyutlandırma Sınırları:** Minimum sidebar genişliği `260px`, maksimum `700px`'tir. Mobil görünümlerde sidebar (`≤900px` ekranlarda) toggle butonu aracılığıyla overlay olarak açılır.
