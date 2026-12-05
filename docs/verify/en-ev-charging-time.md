# 検証：英語版 EV Charging Time Calculator

- 対象：`src/en/tools/ev-charging-time/`
- 確認日：2026-12-06
- 判定：**合格（軽微な指摘2件、任意）**

## 1. 確認した式と根拠
| 項目 | 式 | 判定 |
|---|---|---|
| 追加エネルギー | 電池kWh×(目標%−開始%)/100 | 正しい |
| 使用電力 | min(充電器kW, 車載充電器kW)。空欄・0は充電器、車載が大きいときは充電器 | 正しい |
| 時間 | 追加kWh ÷ (電力×効率)。壁kWh＝追加÷効率、%/時＝電力×効率÷電池×100 | 正しい。本文の例 36/6.48＝約5.6h、36/1.71＝約21hとも一致 |
| 終了時刻 | HH:MM＋分（四捨五入）。日またぎは days で「next day」「N days later」 | 正しい |
| L1/L2 の kW | AFDC：L1 脚注「Assumes 1.9 kW charging power」、L2「up to 30 Amps, delivering 7.2 kW」、5 mi/h・25 mi/h を原文確認 https://afdc.energy.gov/fuels/electricity-stations 。fueleconomy.gov charging も 5・25 mi/h を確認 | 一致 |
| 9.6／11.5 kW | 240×40＝9.6、240×48＝11.52。ツール内コメントで「arithmetic, not a quoted figure」。本文末尾は「Rates of 9.6 kW and 11.5 kW are 240 V at 40 A and 48 A.」 | 計算値であることは本文で実質伝わるが、下記指摘A |
| 1.4 kW | 120×12＝1.44（コメントで 120 V×12 A と記載）。出典なし | 下記指摘A |
| EPA | 「It will generally save you time to only DC fast charge … to around 80%」「slows down as it gets closer to full」を原文確認 https://www.epa.gov/greenvehicles/plug-electric-vehicle-charging-basics | 一致 |

## 2. テスト（tests/en-ev-charging-time.test.mjs、8件、全通過）
| # | 入力 | 手計算 | ツール結果 | 一致 |
|---|---|---|---|---|
| 1 | 60kWh、20→80%、7.2kW、90% | 36kWh、壁40kWh、5.5556h、10.8%/h | 同じ | ○ |
| 2 | 1.9kW | 36/1.71＝21.0526h | 同じ | ○ |
| 3 | 充電器リストの kW | 120×12=1.44、120×16=1.92、7.2、9.6、11.52 | リストは 1.4／1.9／7.2／9.6／11.5 | ○（丸め） |
| 4 | 充電器11.5・車載7.2／充電器7.2・車載11／同値／空欄／0 | 7.2kW（onboard）／7.2／charger×3 | 同じ | ○ |
| 5 | 0→100%、10kWh、10kW、効率1／不正（目標≦開始、101、-1、容量0、効率0・1.01、NaN） | 1h／すべて不可 | 同じ | ○ |
| 6 | 1000kWh、0→50%、1.4kW、85% | 500/1.19＝420.17h | 同じ | ○ |
| 7 | formatHours | 5.5556→5 h 33 min、0.5→30 min、1→1 h 00 min、0→0 min、NaN・負→— | 同じ | ○ |
| 8 | finishClock | 22:00＋5.5556h→03:33(+1)、＋26h→00:00(+2)、08:30＋1.5h→10:00、24:00・10:60・空→null | 同じ | ○ |

## 3. 指摘事項（ツール本体は未編集）
- A（任意）`body.html` 末尾近く「Rates of 9.6 kW and 11.5 kW are 240 V at 40 A and 48 A.」→「…are our own arithmetic (240 V × 40 A and × 48 A), not DOE figures」と明記し、1.4 kW も「120 V × 12 A（約1.44 kW を丸め）」と一言添えると、出典と計算値の区別がより明確。
- B（要修正・軽微）`meta.json` sources 1件目 URL `https://afdc.energy.gov//fuels//electricity_infrastructure.html`（スラッシュ重複）は /fuels/electricity-stations へリダイレクトして 200。正しい URL は `https://afdc.energy.gov/fuels/electricity-stations`。
- 英語は自然。「estimate」「ask a licensed electrician」あり、断定・誇大なし。DC急速は対象外と明記。`table-wrap`：表なし。ビルドエラー0。

## 修正対応（2026-12-06 社長）
- 指摘：sources の AFDC URL を修正。
