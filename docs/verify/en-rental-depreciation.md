# 検証：英語版 Rental Property Depreciation Calculator (27.5 years)

- 対象：`src/en/tools/rental-depreciation/`　テスト：`tests/en-rental-depreciation.test.mjs`（11件、全通過）
- 確認日：2026-12-06
- 判定：**合格（公開可。任意の改善1点）**。未確認の値なし

## 1. 確認した式と根拠
| 項目 | 値・式 | 根拠 | 判定 |
|---|---|---|---|
| 方法 | 居住用賃貸は定額法・mid-month、27.5年 | Pub 527 (2025) "You must use the straight line method and a mid-month convention for residential rental property"、Table 2-1 "27.5 years"（https://www.irs.gov/publications/p527） | 正しい |
| 土地 | 償却不可。購入額を FMV 比（不明なら固定資産税評価額比）で土地と建物に配分 | Pub 527 "Separating cost of land and buildings"（例：$200,000、85%/15%） | 正しい |
| 取得費用 | 決済費用（abstract, legal, recording, survey, transfer taxes, title insurance 等）は基礎に含める。ローン関連費用は含めない | Pub 527 "Settlement fees and other costs" | 正しい。土地割合を費用にも掛ける扱いは簡略化で、全体を土地・建物に配分する考え方（Pub 551 参照）と整合。公共料金引込み費用等は建物側のみ（指摘A） |
| 初年度率 | (12 − 月 + 0.5) ÷ 330。通年 12/330=3.636% | Pub 946 (2025) Table A-6 を PDF から取得して全12か月と照合（https://www.irs.gov/pub/irs-pdf/p946.pdf）。Pub 527 Table 2-2d も同表と明記 | 一致 |
| 表の年数 | 1〜6月：28行（最終年 1.970〜3.485）、7〜12月：29行（最終年 0.152〜1.667） | Table A-6 の 28・29年行 | 一致 |
| 公式例 | Feb、建物$160,000 → $5,091（3.182%）。Aug、$147,000 → $2,005（1.364%）。May → 2.273% | Pub 527 の例 | 一致（ツール値 5,090.91／2,004.55、IRS は丸め率使用のため1ドル未満の差） |
| 開始時期 | 賃貸可能な状態になった時点（借主がいなくても） | Pub 527 "ready and available for its specific use" | 本文と一致 |

Table A-6（IRS 値）と計算値の照合：年1 3.485/3.182/2.879/2.576/2.273/1.970/1.667/1.364/1.061/0.758/0.455/0.152、最終年は上表。中間年は IRS が 3.636/3.637 を交互に丸めるのに対し、ツールは 3.63636…（テストで ±0.0011pt 以内を確認）。累計は常に基礎に一致。

## 2. テスト（全通過）
| # | 入力 | 手計算 | ツール結果 | 一致 |
|---|---|---|---|---|
| 1 | 全12か月の年率（Table A-6 と照合）、行数、合計100% | 上記 | 同じ | ○ |
| 2 | Feb、建物160,000 | 160,000×10.5/330=5,090.91（IRS 5,091） | 同じ | ○ |
| 3 | Aug 147,000／May 率 | 2,004.55（IRS 2,005）／2.273% | 同じ | ○ |
| 4 | 300,000、土地20%、6月 | 基礎240,000、初年4,727.27、通年8,727.27、28行、最終年2053 | 同じ | ○ |
| 5 | 端数あり（123,456.78 等）、11月 | 合計＝基礎、残0 | 同じ | ○ |
| 6 | 200,000＋費用4,000、土地15%、改良10,000 | 204,000×0.85+10,000=183,400 | 同じ | ○ |
| 7 | landValue と landPct 両方／土地0・空欄 | landValue 優先 90,000／100,000 | 同じ | ○ |
| 8 | 土地100% | 基礎0、償却0 | 同じ | ○ |
| 9 | 12月 | 330,000×0.5/330=500 | 同じ | ○ |
| 10 | 価格0・空・負、月0/13、年1989、土地101%、土地額超過 | すべて無効 | 同じ | ○ |
| 11 | 価格10億 | 通年 8e8/27.5 | 同じ | ○ |

## 3. 指摘事項（ツール本体は未編集）
- 任意A `body.html` 取得費用の欄のヒント「The land share applies to them too」：公共料金の引込み工事費など建物だけに属する費用もあるため、「Costs that belong only to the building can be entered under Improvements」と添えるとより正確（ただし Improvements は同月供用の前提）。
- 本文の例の数値（4,727／8,727／1.970%／3.182・2.273・1.364・3.636）はすべて計算・Table A-6 と一致。「rounds to three decimals, so your return may differ by a few dollars」と明記済み。
- 非対応事項（売却年、償却不足、ボーナス償却、転用、再取得）を明記、「not tax advice」あり。断定・誇大なし。meta は「2025 edition online」と正直に記載。
- 表は `table-wrap` 内（ui.js）。出典2件は 200 で実在。ビルド：エラー0。

## 修正対応（2026-12-06 社長）
- 任意：建物だけに属する費用は Improvements に入れてよい旨は、次回の改善で検討（計算は IRS の表と一致）。
