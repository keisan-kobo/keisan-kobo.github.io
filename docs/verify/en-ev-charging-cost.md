# 検証：英語版 EV Charging Cost Calculator

- 対象：`src/en/tools/ev-charging-cost/`（日本語版なし。calc.js に式）
- 確認日：2026-12-06
- 判定：**合格（2026-12-06 指摘を修正対応済み）**

## 1. 確認した式と根拠
| 項目 | 式 | 判定 |
|---|---|---|
| kWh/mi | kWh/100mi ÷ 100、または 1 ÷ (mi/kWh) | 正しい |
| 壁からの電力 | kWh/mi ÷ 効率。includesLoss=true なら効率=1 | 式は正しい |
| 1マイル／満充電／月／年 | 壁kWh/mi×単価、電池kWh÷効率×単価、×マイル、×12 | 正しい |
| ガソリン比較 | 単価÷MPG、差額×マイル、×12 | 正しい（負の差額＝EV が高い、も表示可） |
| 効率 85%（L1）／90%（L2） | fueleconomy.gov「often 84% to 93%, based on published studies」を原文確認 https://www.fueleconomy.gov/feg/evtech.shtml | 範囲内。「planning picks」と明記あり、妥当 |
| EPA ラベルの扱い | EPA「MPGe values provided by EPA include charging losses」「moves the measurement from the vehicle to the outlet in the wall」を原文確認 https://epa.gov/greenvehicles/fuel-economy-and-ev-range-testing 。fueleconomy.gov charging ページの例は 97 MPGe (35 kWh/100 mi) に $0.13/kWh をそのまま掛けて月 $45.50（効率を足していない）https://fueleconomy.gov/feg/charging.shtml 。MPGe は kWh/100mi と同じエネルギー量から出る | **ラベルの kWh/100mi は壁からの電力（損失込み）とみなすのが正しい。下記指摘A** |
| 例単価 | EIA 住宅 18.17¢（2026年9月、preliminary）。en-electricity-cost 検証（2026-12-03）で原文確認済みの値と一致。今回は再取得せず（URL 200） | 一致 |
| ガソリン例 | EIA で $3.505（2026-11-30、12-01公表）を取得して確認 https://www.eia.gov/petroleum/gasdiesel/ | 一致 |
| DOE の例 | AFDC：200マイル級・54 kWh 電池で「about $6 to reach a full charge」を確認。10.7¢ の記述は取得結果で切れて未確認（54×0.107＝$5.78 は「約$6」と整合）https://afdc.energy.gov/fuels/electricity-charging-home | 概ね一致 |

## 2. テスト（tests/en-ev-charging-cost.test.mjs、7件、全通過）
| # | 入力 | 手計算 | ツール結果 | 一致 |
|---|---|---|---|---|
| 1 | 30kWh/100mi、$0.1817、90% | 0.30、壁0.3333、$0.060567/mi、$60.57/1000mi、年$726.80 | 同じ | ○ |
| 2 | 4 mi/kWh、$0.20、includesLoss（効率0.5は無視） | 0.25kWh/mi、$0.05/mi、100mi=$5 | 同じ | ○ |
| 3 | 電池60kWh/0.9×0.1817／54kWh×$0.107（効率1） | $12.1133／$5.778 | 同じ | ○ |
| 4 | 値0・空欄、単価負、効率0/1.01/NaN、単価0・マイル0・電池0 | 不可／不可／$0・月$0・満充電なし | 同じ | ○ |
| 5 | 28MPG・$3.50 と EV | $0.125/mi、差$0.064433/mi、月$64.43、年$773.20 | 同じ | ○ |
| 6 | 単価$0.50（EV が高い）、MPG 0/空欄、ガソリン価格空欄 | 差額が負、比較は ok=false | 同じ | ○ |
| 7 | 100万マイル/月、wallKwh、money | $60,566.67、"$1,234.50"、"-$0.50"、"—" | 同じ | ○ |

## 3. 指摘事項（ツール本体は未編集）
- **A（要修正・誤解を招く既定）**：ラベル（EPA）の kWh/100mi は損失込み（壁基準）なのに、既定が「No, add the loss」で、ヒントが「Use your car's figure (EPA label, dashboard or trip computer)」と EPA ラベルを例示している。ラベル値を入れた利用者は損失が二重に足され、約 11%（効率90%時）高く出る。
  - `src/en/tools/ev-charging-cost/body.html` 6行（hint）：EPA label を使う場合は損失込みで「Yes」を選ぶよう明記する。
  - 同 17行（select）：選択肢文言を例えば「No, it is measured at the car (dashboard or trip computer): add the loss」「Yes, it already includes charging loss (EPA label kWh/100 mi, or worked out from your utility meter)」に変更。既定は、ラベル値が最も入力されやすい 30 前後の例示と合わせ、「Yes」にするか、どちらかを選ばせる構成を推奨（既定のままなら 6行の hint から EPA label を外す）。
  - `meta.json` faq 2件目 "What is charging loss…" の a：「If your kWh per 100 miles comes from a dashboard or trip computer, add the loss. If you worked it out from your utility meter, it is already included」に「The EPA label figure also already includes charging loss (EPA: MPGe includes charging losses, measured at the wall outlet)」を追記。
  - 根拠：EPA（fuel-economy-and-ev-range-testing）と fueleconomy.gov charging の例（ラベル値×単価で月額）。
- B（任意）meta.json faq 1件目の DOE 例「10.7 cents」は AFDC 本文での再確認が取れていない。社長が AFDC ページで 10.7¢ の記述を目視確認するか、「about $6 for a 54 kWh battery」だけにする。
- 英語は自然。「These are estimates」「The default price and MPG are examples」あり、誇大なし。`table-wrap`：本ページに表なし（dl のみ）。ビルド（out-va、5本）エラー0。sources 5件とも 200。
- Amazon リンクを含むページの開示文は共通テンプレートで出力される（ビルド成功を確認）。

## 修正対応（2026-12-06 社長）
- 指摘：EPA ラベル値は充電損失込みのため、既定を「Yes（損失込み）」に変更し、hint・select・本文の例・FAQ を修正。任意：確認できなかった DOE 例の 10.7¢ を削除。
