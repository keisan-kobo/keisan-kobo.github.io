# 検証：英語版 Paint Calculator

- 対象：`src/en/tools/paint-calculator/`（calc.js / ui.js / body.html / meta.json）。面積×回数÷塗布面積×(1＋ロス) は日本語版 `src/tools/paint-amount/calc.js` を単位に依らない形で再利用（面積 sq ft、塗布面積 sq ft/gal、量 gal）
- 確認日：2026-12-03
- 判定：**合格（2026-12-03 指摘を修正対応済み）**
- テスト：`tests/en-paint-calculator.test.mjs` 10件すべて合格（日本語版と合わせ 4ファイル合計 34件）

## 1. 確認した式・定数
| 項目 | 式・値 | 判定 |
|---|---|---|
| 面積換算 | 1 ft＝0.3048 m、1 sq ft＝0.09290304 m²。SQFT_PER_M2＝10.763910416709722（＝1÷0.09290304） | 正しい |
| ガロン | L_PER_GAL＝3.785411784（米液量ガロン） | 正しい |
| 壁の面積 | 幅×高さ−(ドア数×ドア面積＋窓数×窓面積)＋追加面積、m 入力は m² で差し引いてから sq ft へ換算（calc.js 31〜43行）。空欄は 0、差し引き≧壁面積・負の追加は NaN | 正しい |
| 必要量 | 面積×回数÷塗布面積×(1＋ロス%)（日本語版と同じ） | 正しい |
| 購入案 | quarts＝ceilSafe(gal×4)、5 gal 缶＝floor(qt÷20)、残りを gal（4 qt）と qt に分割（calc.js 53〜57行） | 正しい（1 gal＝4 qt） |
| m²/L 換算 | sq ft/gal ÷ 10.7639 ÷ 3.7854（350→8.589、400→9.816） | 正しい。body 54 行「約 8.6 m²/L」と一致 |

## 2. 根拠の確認（2026-12-03、本文を取得）
| 資料 | 結果 |
|---|---|
| Sherwin-Williams Paint Calculator ページ（200） | 「A gallon of paint typically covers about 350-400 square feet … depending on wall texture and desired coverage, having a little more than a gallon on hand may be best.」を確認。FAQ・hint・note と**一致**（既定 350 は範囲の下限） |
| Sherwin-Williams FAQ（contact-us ページ、200） | 「How do I calculate how much paint I need for a given surface?」の回答：面積÷塗布面積（例：1,000÷400＝2.5 gal）、「theoretical because the texture of the substrate along with the material left on the applicator and other tools are not part of this calculation」を確認。**一致** |

ロス 10%・ドア 20 sq ft（約 3×6.7 ft）・窓 15 sq ft（約 3×5 ft）は body 23・34 行で「例」「想定値で業界基準ではない」と明記。矛盾なし。

## 3. テスト表
| # | 入力 | 手計算 | ツール結果 | 一致 |
|---|---|---|---|---|
| 1 | 定数 | 0.3048²＝0.09290304、1÷それ＝10.7639…、3.785411784、既定 350・10% | 同じ | ○ |
| 2 | 本文の例：48×8、ドア1×20、窓2×15、2回、350、10% | 384−50＝334 sq ft、1.9086 gal、2.0994 gal、8.40→9 qt＝2 gal 1 qt（2.25 gal）、7.95 L | 同じ | ○ |
| 3 | FAQ：384 sq ft、2回、350、ロス0 | 768÷350＝2.1943 gal | 同じ | ○ |
| 4 | m 入力：15×2.5 m、ドア 1.9 m² 1 枚 | 37.5 m²＝403.6466 sq ft、35.6 m²×10.7639＝383.2 sq ft | 同じ | ○ |
| 5 | 境界：350 sq ft／351 sq ft（1回、350、ロス0） | 1 gal（4 qt）／1.00286→5 qt＝1 gal 1 qt | 同じ | ○ |
| 6 | 1750／1755／3500／1650／2625 sq ft | 1 pail／1 pail＋1 qt／2 pails／19 qt＝4 gal 3 qt／1 pail＋2 gal 2 qt | 同じ | ○ |
| 7 | 不正：面積・回数・塗布面積＝0、NaN、空、ロス負。ドアで壁面積が 0 以下、追加面積が負、幅 0。ロス空は可 | ok:false／NaN。ロス空は ok | 同じ | ○ |
| 8 | 空欄：ドア・窓・追加が空、追加 144 sq ft、数 0 | 384、528、384 | 同じ | ○ |
| 9 | 350→m²/L、400、0・負・空 | 8.589、9.816、NaN | 同じ | ○ |
| 10 | 極端：1e6 sq ft（2回、350、10%）、0.5 sq ft | 6285.7 gal（購入量はそれ以上）、1 qt | 同じ | ○ |

実行：`node --test tests/en-paint-calculator.test.mjs`

## 4. ページ文言・出力の確認
- 本文の例（384、334 sq ft、1.91 gal、2.10 gal＝2 gal 1 qt）、FAQ の「約 2.2 gal（ドア・窓の差し引き前）」は手計算と一致。
- 「Estimates」「Check the can's label」「Primer has its own coverage」「ask about lead paint」など、断定・誇大なし。Sherwin-Williams は出典としての言及のみで、自社製品の推奨や保証の表現はない。自然な英語で読みやすい。
- hreflang：en ページに ja（`/tools/paint-amount/`）／en／x-default、日本語ページからも英語版へ。Amazon Associates の開示あり。

## 5. 指摘事項（ツール本体は未編集）
- **1（推奨）「US gallon」の明記**：L_PER_GAL は米ガロン（3.785 L）だが、ページには単に「gallons」とあり、英国読者（1 UK gal＝4.546 L）は誤解し得る。body.html 54 行付近か ui.js 54 行「In liters」に「US gallons」と書く。
- **2（任意）単位切替時の既定値**：ui.js 8〜12 行は ft⇄m で ドア・窓の面積だけ換算し、壁の幅（48）・高さ（8）・直接入力（400）は据え置く。m に切り替えると 48 m×8 m になり戸惑う。換算するか、「単位を変えたら値を入れ直す」と hint に書く。
- **3（任意）購入案の注意**：quart 缶は製品によって無い場合がある（body 46 行で「Check what sizes your store carries」と書き済み）。現状で十分。

## 6. まとめ
式・換算（1 ft＝0.3048 m、1 sq ft＝0.09290304 m²、1 gal＝4 qt）は一致。既定 350 sq ft/gal は Sherwin-Williams の範囲の下限で、目安と明記。計算上の誤りなし。

## 修正対応（2026-12-03 社長）
- 指摘5：結果を「US gallons」と明記。指摘6：単位切替で壁寸法は換算しない旨を hint に追記。
