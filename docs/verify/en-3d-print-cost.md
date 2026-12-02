# 検証：英語版 3D Print Cost Calculator

- 対象：`src/en/tools/3d-print-cost/`（calc.js / ui.js / body.html / meta.json）。計算の本体は日本語版 `src/tools/3d-print-cost/calc.js` を再利用（検証済み：`docs/verify/3d-print-cost.md`）
- 確認日：2026-12-02
- 判定：**合格（計算は正しい。指摘は軽微な文言のみ）**
- テスト：`tests/en-3d-print-cost.test.mjs` 11件（既存4＋検証担当7）すべて合格

## 1. 確認した式と根拠
| 項目 | 内容 | 結果 |
|---|---|---|
| 原価 | (材料＋電気＋償却＋消耗品)÷(1−失敗率)＋梱包（body.html の式と calc.js が一致。梱包はロスの後） | 正しい |
| セント丸め | `printCost` を roundUnit 0.01 で呼び、切り上げ（−1e-9 補正）後に `cents()` で浮動小数ノイズ除去 | 正しい（0.07÷0.7＝0.10、0.9÷0.7→1.29） |
| 販売価格 | 原価÷(1−手数料−利益率)、手数料額＝販売価格×手数料率、手取り＝販売価格−手数料−原価 | 正しい |
| 既定電気単価 | 0.18 USD/kWh。EIA Electric Power Monthly 表 5.6.A を WebFetch で確認：米国平均・住宅用 **18.17¢/kWh（2026年9月、速報値）**、前年同月 18.05¢ | **年月・値とも一致**。0.18 は丸めと明記 |
| 既定値の位置づけ | $20/kg は「only a rough placeholder」（body.html 5, 69行）、120W は「only a placeholder」（67行、FAQ）、失敗率 5% は FAQ で「no standard value」 | 「estimate/typical」相当の明記あり |
| sources | EIA 表 5.6.A、EIA FAQ id=97 とも HTTP 200 | 実在 |

## 2. テスト表（手計算とツール結果）
| # | 入力 | 手計算 | ツール結果 | 一致 |
|---|---|---|---|---|
| 1 | 初期値（$20/1000g、45g、5%、3h30m、120W、$0.18） | 0.90、0.42kWh、(0.90+0.0756)/0.95 | 同じ | ○ |
| 2 | 必須欄 0／空／−1／"abc" | valid:false | 同じ | ○ |
| 3 | 任意欄すべて空、100g | $2.00、警告1件、price:null | 同じ | ○ |
| 4 | 失敗率 90／90.01／−1 | 0.9÷0.1＝9.00／不正／不正 | 同じ | ○ |
| 5 | 失敗率50%＋梱包$1 | 0.9÷0.5＋1＝2.80 | 同じ | ○ |
| 6 | 原価0.07、利益率30% | 0.10（0.11 ではない） | 0.10 | ○ |
| 7 | 原価0.01、利益率50% | 0.02 | 0.02 | ○ |
| 8 | 利益率空欄／0、手数料のみ | price:null | 同じ | ○ |
| 9 | 手数料＋利益率 50+50、60+40、99+1 | price.ok:false、本体は valid | 同じ | ○ |
| 10 | 個数 0／2.5／−1／空 | 不正／不正／不正／1 | 同じ | ○ |
| 11 | 1h20m・150W・$0.18 | 0.2kWh、$0.036 | 同じ | ○ |
| 12 | 500時間・10万個・本体1000万÷1h | 有限の数 | 同じ | ○ |
| 13 | 時間0 | 電気0、原価0.9÷0.95 | 同じ | ○ |

実行：`node --test tests/en-3d-print-cost.test.mjs`

## 3. 英語・ビルド出力の確認
- 本文の数値例（$0.02/g、$0.90、0.42kWh、約$0.08、約$1.03）は計算と一致（0.9756÷0.95＝1.027）。FAQ「5% adds about 5.3%」も正しい。
- 日本の事情の混入なし（円・日本の単価・国名なし）。誇大表現なし。`out-h` の HTML に日本語は言語切替の「日本語」のみ。
- hreflang：ja／en／x-default が日英ページで相互に出ており、canonical は各自の URL。`<html lang="en">`。Amazon セクションは amazonTag 空のため出ない（Associate 表記も出ない。整合）。

## 4. 指摘事項（ツール本体は未編集）
- **1（任意）** body.html 9行ヒント「supports and brim included」と meta.json FAQ 1「what is counted varies by slicer」はやや食い違う。→ ヒントを「The weight your slicer shows (check that it includes supports)」に。
- **2（任意）** body.html 10行「Share of prints you expect to scrap」は式（÷(1−率)）の意味と合うが、meta.json 8行の lead「failure allowance」と用語を統一するとよい（軽微）。
- **3（任意）** body.html 18行「Spec sheets list peak power」：FAQ は「maximum power」。用語を maximum に統一。

## 5. まとめ
計算・丸め・EIA 値（18.17¢、2026年9月）・既定値の注意書き・hreflang はすべて問題なし。要修正なし。
