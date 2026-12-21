---
trigger: always_on
description: WebDND Tactical Dark Fantasy 60-30-10 color palette, typography (Cinzel + Inter + tabular-nums), centralized z-index layers, Canvas FPS rules, and unified modal/HUD layout constitution.
---

# WebDND Görsel Tasarım Anayasası (Tactical Dark Fantasy)

## 1. 60-30-10 Soğuk-Nötr Koyu Palet (Saf `#000` ve Saf `#FFF` Yasak)
Tüm Next.js (`app/`) ve VTT (`public/css/`) arayüzleri tek bir renk token ailesini paylaşır (`app/globals.css` ve `public/css/style.css`):

- **60% Soğuk-Nötr Derin Yüzeyler:**
  - `--bg-canvas: #0D1017` (uygulama/harita zemini)
  - `--bg-surface-1: #131822` (ana paneller, üst/alt barlar)
  - `--bg-surface-2: #1B2230` (kartlar, modallar, açılır menüler, popover'lar)
  - `--bg-surface-3: #242D40` (input'lar, hover/aktif kartlar, yükseltilmiş kontroller)
- **30% Yüksek Kontrastlı Metin & İnce Ayırıcılar (WCAG AA):**
  - `--text-primary: #E6E9F0`
  - `--text-secondary: #9AA4B8`
  - `--text-muted: #68738A`
  - `--border-subtle: rgba(226, 232, 240, 0.08)`
  - `--border-default: rgba(226, 232, 240, 0.14)`
  - `--border-accent: rgba(212, 168, 83, 0.38)`
- **10% Sıcak Tamamlayıcı Vurgu (Antik Altın):**
  - `--accent-gold: #D4A853`
  - `--accent-gold-hover: #E6C278`
  - `--accent-gold-soft: rgba(212, 168, 83, 0.14)`
- **Doygunluğu Dengelenmiş Semantik Renkler:**
  - `--color-action: #34C786` (Aksiyon / Yüksek İsabet / Şifa)
  - `--color-bonus: #E59A3C` (Bonus Aksiyon / Orta İsabet / Uyarı)
  - `--color-reaction: #9D7BFF` (Tepki / Büyü / Bağışıklık)
  - `--color-danger: #E05A66` (Hasar / Kritik / Tehlike)
  - `--color-info: #4CC2E8` (Temp HP / Hareket / Zıplama / İrtifa)

## 2. Tipografi & Sayısal Hizalama
- **Başlıklar / Marka:** `'Cinzel', Georgia, serif` (`--font-title`)
- **Arayüz / Gövde:** `'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif` (`--font-sans`)
- **Font Alt Kümesi:** Google Fonts bağlantılarında `subset=latin-ext&display=swap` zorunludur (Türkçe ve özel karakter desteği + hızlı boyama).
- **Tabular Numerals:** HP, AC, DC, zar sonuçları, `%` olasılıklar, inisiyatif, hareket/irtifa, slot sayaçları ve zamanlayıcılarda `font-variant-numeric: tabular-nums` zorunludur.

## 3. Merkezi `z-index` Katman Haritası & Stacking Context Güvenliği
JS tarafındaki inline `zIndex` değerleriyle (`fog-of-war.js`: `fogCanvas=18`, `elevationSvg=12`, `archSvg=19`, `doorsSvg=20`; `terrain-hazard.js`: `9`; `panel-manager.js` / `drawing-camera.js`: `toast=9999`) tam uyumlu katman sırası:

| Token | Değer | Kapsam |
|---|---|---|
| `--z-map-base` | `1` | `#grid-layer` (`1`), `#drawing-layer` (`2`) |
| `--z-auras` | `4` | Token auraları & `.token-declarative-aura-ring` (`3–4`, fog altında) |
| `--z-tokens` | `5` | `.token` (`5`), `.my-token` (`10`), rozetler (`25–28`), seçili/aktif (`55–62`) |
| `--z-surfaces` | `9` | `#terrain-hazards-layer` (`9`), `#aoe-targeting-layer` (`15`) |
| `--z-fog` | `18` | JS `fogCanvas` (`18`), duvarlar (`19`), kapı SVG (`20`) |
| `--z-doors` | `26` | `.map-door-controls-layer` (`26`), `.bg3-target-preview-badge` (`42`), yüzen sayılar (`65–72`), hareket önizleme (`95`) |
| `--z-panels` | `400` | `#control-panel` (`400`), `#panel-resize-handle` (`405`), `.desktop-panel-collapse-btn` (`410`) |
| `--z-floating-panels` | `950` | `.floating-windows-layer` (`950`, JS `1000+` yüzen pencereleri kendi içinde izole eder) |
| `--z-hud` | `1200` | `#map-draw-toolbar`, `#bg3-combat-bar-container`, `#bg3-bottom-hotbar`, `.map-zoom-controls-widget`, `.combat-mode-floating-btn`, `.dm-aoe-floating-btn` (`1250–1260` yardımcı barlar) |
| `--z-popovers` | `2500` | `#bg3-sfx-popover`, `#bg3-consumables-popover`, `#bg3-rest-popover`, `#bg3-reaction-prefs-popover`, `#bg3-dm-tools-popover`, `.bg3-surface-inspect-popover`, `.bg3-dm-res-popover`, `.bg3-spell-slot-popover`, `.bg3-elevation-popover`, `.bg3-grant-popover`, `.player-token-context-menu`, `.bg3-hotbar-rich-tooltip` |
| `--z-modals` | `5000` | `.modal-overlay`, `.dm-modal-overlay`, `#token-preset-manager-modal`, `#dm-aoe-modal`, `#dm-ai-importer-modal`, `.cmd-palette-backdrop`, `#login-overlay`, `.bg3-reaction-prompt`, `.bg3-conc-dm-prompt` |
| `--z-toasts` | `12000` | `.webdnd-toast-stack`, `.dice-toast`, `.toast`, `.bg3-resource-toast`, `.bg3-targeting-toast`, `.layout-toast` (JS inline `9999` toast'ların güvenle üstünde) |
| `--z-layout-editor` | `15000` | `.layout-edit-overlay`, `.layout-editable`, sürükleme kılavuzları |

- **Stacking Context Kuralı:** HUD kapsayıcıları (`--z-hud: 1200`) sağ panelden (`--z-panels: 400`) ve yüzen panel katmanından (`--z-floating-panels: 950`) yüksek olduğu için HUD içindeki popover'lar yan panellerin arkasında kesilmez.

## 4. Canvas FPS & Düzen Kuralları
- **Blur Yasağı:** Harita token'ları, yüzen hasar/durum metinleri, kapı kontrolleri, yüzey poligon rozetleri, üst araç çubuğu ve alt/üst savaş HUD çubuklarında `backdrop-filter: blur(...)` kullanılmaz. Yüksek opaklıklı yüzeyler (`rgba(19, 24, 34, 0.96)`) ve keskin `1px` kenarlıklar tercih edilir.
- **1080p Harita Önceliği:** `#map-draw-toolbar` tek satır (`flex-wrap: nowrap`) kalır. `#bg3-combat-bar-container` ve `#bg3-bottom-hotbar` harita alanının ortasında hizalanır (`left: calc((100vw - 326px) / 2)`, `max-width: calc(100vw - 358px)`); sağ panel daraltıldığında (`body.desktop-panel-collapsed`) `left: 50%` ve `max-width: calc(100vw - 48px)` olur.
- **Standart Modal Anatomisi:** Tüm modallar `--bg-surface-2` gövde, `1px solid var(--border-default)` çerçeve, ince üst altın çizgi, sabit başlık – kaydırılabilir gövde – alt aksiyon çubuğu yapısını takip eder.
- **DOM & Sözleşme Koruması:** Görsel değişikliklerde `tests/dom-contract.test.js` testi %100 yeşil kalmalıdır.
