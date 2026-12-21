# BG3 / D&D 5e Savaş ve Stat Kuralları (Single Source of Truth)

Bu projedeki tüm stat, saldırı, büyü ve hasar hesaplamaları aşağıdaki kurallara kesin olarak uymalıdır.

## 1. Temel 6 Stat ve Modifier (10 Tabanlı Sistem)
Karakterlerin 6 ana statı vardır: `STR`, `DEX`, `CON`, `INT`, `WIS`, `CHA`.
- Varsayılan ortalama değer `10`'dur (`+0` modifier).
- **Modifier Formülü:** `Math.floor((statScore - 10) / 2)`
  - Örnek: `8-9 -> -1`, `10-11 -> +0`, `12-13 -> +1`, `14-15 -> +2`, `16-17 -> +3`, `18-19 -> +4`, `20 -> +5`

## 2. Proficiency Bonus (Yeterlilik Bonusu)
Karakter seviyesine göre hesaplanır:
- Seviye 1–4: `+2`
- Seviye 5–8: `+3`
- Seviye 9–12: `+4`
- Seviye 13–16: `+5`
- Seviye 17–20: `+6`
- **Formül:** `Math.ceil(level / 4) + 1`

## 3. Armor Class (AC) ve İnisiyatif
- **Temel AC (Zırhsız):** `10 + DEX_MOD` (ekipman/büyü bonusları üzerine eklenir).
- **İnisiyatif:** `1d20 + DEX_MOD` *(Opsiyonel BG3 ayarı istenirse `1d4 + DEX_MOD` yapılabilir)*.

## 4. Saldırı Zarı (Attack Roll) — Silah ve Saldırı Büyüleri
Hedefin `AC` değerine karşı atılır (`Toplam >= Hedef AC` ise isabet, aksi halde **ISKA**):
- **Silah Saldırısı:** `1d20 + StatMod (STR veya Finesse/Ranged ise DEX) + (Yeterliyse ProficiencyBonus) + EkBonus`
- **Büyü Saldırısı (Spell Attack Roll):** `1d20 + SpellcastingMod (INT/WIS/CHA) + ProficiencyBonus + EkBonus`
- **Doğal 1 (Nat 1):** Toplam ne olursa olsun kesin **ISKA** (Critical Miss).
- **Doğal 20 (Nat 20):** Toplam ne olursa olsun kesin **KRİTİK İSABET** — yalnızca hasar **zarlarının** sayısı ikiye katlanır, sabit modifier ikiye katlanmaz (örn. `2d6 + 3` -> `4d6 + 3`).

## 5. Kurtarma Zarı (Saving Throw) — Alan ve Etki Büyüleri
Saldıran zar atmaz; hedef, büyüyü atanın **Spell Save DC** değerine karşı kurtarma zarı atar:
- **Spell Save DC:** `8 + ProficiencyBonus + SpellcastingMod + EkBonus`
- **Hedefin Kurtarma Zarı:** `1d20 + HedefinİlgiliStatModu + (O Statta Save Yeterliliği Varsa ProficiencyBonus) + EkBonus`
- **Sonuç (`SaveRoll >= SpellSaveDC` ise Kurtarma Başarılı):**
  - `half_on_save: true` (örn. Fireball): Hedef hasarın **yarısını** alır (`Math.floor(damage / 2)`).
  - `half_on_save: false` (örn. Sacred Flame / Hold Person): Hedef hasar veya etki **almaz**.

## 6. Büyü Çözümleme Tipleri (`resolutionType`)
Her büyü aşağıdaki 5 tipten biriyle etiketlenmelidir:
1. `melee_spell_attack`: Yakın mesafe Spell Attack Roll vs AC.
2. `ranged_spell_attack`: Uzak mesafe Spell Attack Roll vs AC.
3. `saving_throw`: Hedefin Save Roll'ü vs Spell Save DC (`saveAbility` ve `halfOnSave` zorunlu).
4. `auto_hit`: Zar atmadan doğrudan isabet eder (örn. Magic Missile).
5. `utility_buff_heal`: İyileştirme, buff veya harita efekti (AC/Save kontrolü yok).

## 7. Avantaj / Dezavantaj ve Dirençler
- **Advantage:** `2d20` at, yüksek olanı al.
- **Disadvantage:** `2d20` at, düşük olanı al.
- *(Aynı anda ikisi de varsa birbirini nötrler, tek `1d20` atılır.)*
- **Resistance:** Hasarı yarıya indir (`Math.floor(dmg / 2)`).
- **Vulnerability:** Hasarı ikiye katla (`dmg * 2`).
- **Immunity:** Hasarı `0` yap.

## 8. Cantrip Ölçeklenmesi (Seviye 0 Büyüler)
Hasar veren cantrip'ler slot harcamaz, karakter seviyesine göre güçlenir (BG3 kuralı: Lv 5'te x2 zar, Lv 10'da x3 zar; standart 5e için Lv 5/11/17).