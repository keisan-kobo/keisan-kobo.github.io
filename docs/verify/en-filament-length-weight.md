# 検証：英語版 Filament Length and Weight Calculator

- 対象：`src/en/tools/filament-length-weight/`（calc.js / ui.js / body.html / meta.json）。断面積・g/m は日本語版 calc.js を再利用（検証済み：`docs/verify/filament-length-weight.md`）
- 確認日：2026-12-02
- 判定：**合格（2026-12-02 修正対応済み。当初は条件つき合格・要修正1点）**
- テスト：`tests/en-filament-length-weight.test.mjs` 12件（既存6＋検証担当6）すべて合格

## 1. 確認した式
| 項目 | 結果 |
|---|---|
| g/m＝密度×π(d/2)²×100（d mm→cm は ÷20） | 正しい（1.75mm・PLA＝2.98255 g/m、2.85mm＝7.9105） |
| 換算定数 1 ft＝0.3048 m、1 oz＝28.349523125 g、1 lb＝453.59237 g | 正しい（lb÷oz＝16.000） |
| 1 kg スプール表 | PLA 335.3、PETG 327.4、ABS 399.8、ASA 367.9、TPU 343.6、PC 349.4、PA 371.2 m（1.75mm）。手計算と一致。ft 換算は ÷0.3048（PLA 約1,100 ft） |
| 残量＝(込み−空スプール)を単位換算して g/m で割る | 正しい（lb・oz でも 1.5lb−0.5lb＝453.59g）。空＝込みで 0m、空＞込みは不正、空欄＝0 |
| 径+1%→長さ ×1/1.0201（≒約2%減） | 正しい（本文「1%→約2%」と一致） |

## 2. 密度と根拠（2026-12-02 に実物確認）
- Polymaker 一覧（WebFetch）：PolyLite PLA 1.17、PolyLite PETG 1.25、PolyLite ABS 1.04、ABS Max 1.06、ASA 1.13、PolyLite PC 1.19、PolyMide CoPA 1.12、TPU95 1.22 すべて note と一致。
- Bambu PLA Basic 1.24、eSUN PETG／TPU 64D、Prusament PETG V0 は日本語版の検証で TDS 確認済み。sources 5件の URL はすべて HTTP 200 を今回再確認。
- **不一致**：calc.js 16行 PLA note「Polymaker's range for PLA products runs from about 1.17 to 1.34」。一覧の PLA は 1.17〜**1.37**（Panchroma Matte 1.37、Basic 1.32）。LW-PLA 0.9 のような軽量品もある。日本語版は 1.37 で正しい。

## 3. テスト表
| # | 入力 | 手計算 | ツール結果 | 一致 |
|---|---|---|---|---|
| 1 | 1.75mm・PLA の g/m、1kg の長さ | 2.9825 g/m、335.3 m、1,100 ft | 同じ | ○ |
| 2 | 2.85mm | 7.9105 g/m、126.4 m | 同じ | ○ |
| 3 | 100 ft→g | 30.48 m×2.9825＝90.9 g | 同じ | ○ |
| 4 | 1 lb→m、1 oz→m | 453.59/2.9825＝152.1 m、9.505 m | 同じ | ○ |
| 5 | 7素材の密度と1kg長 | 上表 | 同じ | ○ |
| 6 | 0 m・0 lb | 0 | 0 | ○ |
| 7 | 空欄・−1・"abc"・Infinity | valid:false | 同じ | ○ |
| 8 | 直径・密度 0／空欄／負／文字 | valid:false | 同じ | ○ |
| 9 | 残量 640−200 g／1.5−0.5 lb／20−4 oz／300−300 g／空欄 | 147.5 m／1 lb＝453.59 g／16 oz／0 m／不正 | 同じ | ○ |
| 10 | 径+1% | 1/1.0201 | 同じ | ○ |
| 11 | 1e9 m、100mm×1m | 有限、9739.2 g | 同じ | ○ |

実行：`node --test tests/en-filament-length-weight.test.mjs`

## 4. 英語・ビルド出力の確認
- 本文の例（0.02405 cm²、2.98 g、335 m／1,100 ft、2.65倍、7.9 g、126 m）、FAQ の PETG 約327 m、ABS 約400 m は計算と一致。「about 2.2 lb」も正しい（2.2046）。
- 「estimates」「typical」「treat as estimates」の記載あり。断定・誇大表現なし。日本の事情の混入なし。
- hreflang は ja／en／x-default が相互に出力、`lang="en"`、canonical OK。日本語は言語切替のみ。

## 5. 指摘事項（ツール本体は未編集）
- **1（要修正）** `src/en/tools/filament-length-weight/calc.js` 16行：「about 1.17 to 1.34」→「about 1.17 to 1.37」（日本語版と同じ。1.37 なら長さは約1割短い、の一文も日本語版に合わせて添えるとよい）。
- **2（任意）** meta.json 21行 FAQ「commonly somewhere around 100 to 250 g」は公式の裏付けなし。「Weigh a used-up spool of the same product」を先に出す書き方でもよい（「commonly」で断定は避けられている）。
- **3（任意）** calc.js 17行 PETG note に Polymaker PETG 1.3 の幅は出ていない（1.24〜1.3）。許容範囲。

## 6. まとめ
式・単位換算・丸め・境界値は手計算と全件一致。直す点は PLA note の上限 1.34→1.37 のみ。

## 修正対応（2026-12-02 社長）
- calc.js 16行の PLA 注記「1.17 to 1.34」を「1.17 to 1.37」に修正（Polymaker 一覧・日本語版と一致）。
