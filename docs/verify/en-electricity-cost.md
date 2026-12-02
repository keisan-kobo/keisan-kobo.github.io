# 検証：英語版 Appliance Electricity Cost Calculator

- 対象：`src/en/tools/electricity-cost/`。per-appliance 計算は日本語版 `src/tools/denkidai/calc.js`（`applianceCost`／`energyCost`）を共用。日本版は `denkidai.md`
- 確認日：2026-12-03
- 判定：**合格（2026-12-03 指摘を修正対応済み）**

## 1. 確認した式と根拠
| 項目 | 式 | 判定 |
|---|---|---|
| kWh/日 | W × 台数 ÷ 1000 × 時間 | 正しい |
| 費用 | kWh × 単価。月＝日×日数（既定30）、年＝日×日数（既定365） | 正しい |
| 年間 kWh からの費用 | kWh × 単価、月＝÷12、平均 W＝kWh÷365÷24×1000 | 正しい。FAQ の「÷8,760 ×1,000」とも一致 |
| 既定単価 | EIA Electric Power Monthly Table 5.6.A を取得：Data for September 2026（次回更新 2026-12-23 と表示）、U.S. Total 住宅 18.17（前年同月 18.05）、「Values for 2026 are preliminary」の注記。https://www.eia.gov/electricity/monthly/epm_table_grapher.php?t=epmt_5_6_a | 値・年月・preliminary 表記とも一致 |
| EIA FAQ | 2022年、住宅1件あたり 10,791 kWh／年（約899 kWh/月）を原文で確認 https://www.eia.gov/tools/faqs/faq.php?id=97 | 一致 |
| 例（暖房） | 1.5kW×4h=6kWh、18¢で $1.08/日、$32.40/30日（body 47行） | 正しい |
| FAQ 例 | 100W×8h=0.8kWh×18¢=$0.144→「about $0.14」 | 正しい |
| standby | プリセットに含めず、測定値を24h/日の行で追加する案内（body 54行） | 妥当、誇大なし |

## 2. テスト（tests/en-electricity-cost.test.mjs、既存8件＋追記7件、全通過）
| # | 入力 | 手計算 | ツール結果 | 一致 |
|---|---|---|---|---|
| 1 | 100W×8h、$0.1817 | 0.8kWh、$0.14536/日、$4.3608/30日、$53.0564/365日 | 同じ | ○ |
| 2 | 24h／0h／24.01h、数量0、数量-1 | 24kWh／$0／不可／$0（ok）／不可 | 同じ | ○ |
| 3 | 月31・年366／月32／年367 | 可／不可／不可 | 同じ | ○ |
| 4 | 電子レンジ 1100W×0.2h | 0.22kWh、$0.039974。全プリセット有効 | 同じ | ○ |
| 5 | 8,760kWh／0kWh／単価-0.1／10,791kWh | 平均1000W／$0／NaN／$1,960.7 | 同じ | ○ |
| 6 | 1MW×24h、$1/kWh | $24,000／日、"$24,000.00"、"$0.00" | 同じ | ○ |
| 7 | 単価 NaN（空欄） | ok=false | 同じ | ○ |

## 3. 指摘事項（ツール本体は未編集）
- **A（要対応・潜在バグ）`src/en/tools/electricity-cost/calc.js` 33行・52行 → 共用 `src/tools/denkidai/calc.js` 31〜35行 `opt()`**：単価が `""`／`undefined`／`null` のとき、日本版の既定 31（円/kWh）に黙って置き換わる。実行確認：`yearlyKwhCost(400, "")` → year 12,400、`costTable([{w:100,hours:2}], "")` と `undefined` は ok=true（$31/kWh で計算）。現状の ui.js は空欄を NaN で渡す（common.js の `num` は空欄で NaN）ため画面は「—」になり、**今は実害なし**。将来 `""` や未指定で呼ぶと $31/kWh になるので、英語側 calc.js の `costTable`／`yearlyKwhCost` の先頭で `Number.isFinite(Number(rate)) && rate !== ""` を確認し、満たさなければ NaN を返すこと。直せばテストを追加できる。
- **B（任意）meta.json sources 2件目**：EIA FAQ（10,791 kWh）は本文・FAQ で使われていない。body に「A typical U.S. home uses about 10,791 kWh a year (2022)」を足すか、sources から外す。
- 英語は自然。「Estimates」「Fixed charges … not included」「taxes, demand charges, tiered and time-of-use」の注意あり。誇大なし。
- sources 2件とも 200。単価の出典・年月（September 2026、preliminary）が meta／body 4・48行／FAQ で一致。
- out-t ビルド確認：electricity-cost は canonical＝英語版、hreflang ja＝/tools/denkidai/、en＝/en/tools/electricity-cost/、x-default＝日本語版。denkidai 側にも同じ組が出ており相互。battery-runtime／solar-panel-size は canonical のみで hreflang なし、崩れなし。sitemap に3本掲載。
- Gumroad「electricity」枠（Home Electricity Cost & Appliance kWh Tracker $6、無料版あり）：gumroadText と一致、妥当。Amazon 開示文は3ページとも出力に含まれる。

## 修正対応（2026-12-03 社長）
- 指摘1：単価が空欄・未指定・非数のとき、日本版の既定値31に置き換わらないよう英語側で有限性を確認し NaN を返すよう修正（costTable・yearlyKwhCost）。任意：本文で使っていない EIA FAQ（10,791 kWh）を sources から削除。
