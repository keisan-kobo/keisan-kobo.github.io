# 検証：英語版 Mulch Calculator

- 対象：`src/en/tools/mulch-calculator/`
- 確認日：2026-12-06
- 判定：**合格**

## 1. 確認した式と根拠
| 項目 | 式 | 判定 |
|---|---|---|
| 面積 | 長方形 a×b、円 π×(直径/2)² | 正しい |
| 体積 | 面積(ft²)×深さ(in)/12×(1＋余裕%/100)。Iowa State「area × depth in feet」と同じ式 | 正しい |
| yd³ | ft³÷27 | 正しい |
| 袋数 | ft³÷袋容量の切り上げ（浮動小数誤差用の 1e-9 あり。ちょうど割り切れる54÷2は27、54.0001は28） | 正しい |
| 1yd³ の被覆 | 324÷深さ(in)。324／108／81 ft² | 正しい。FAQ「13.5袋／9袋」も正しい |
| 本文の例 | 200ft²、50ft³、1.85yd³、5%増で52.5ft³・1.94yd³・27袋(2ft³)／18袋(3ft³) | 全て正しい |
| 推奨深さ | Iowa State：「Many hardwood chipped or shredded mulches are spread between 2 and 4 inches thick」を原文確認 https://yardandgarden.extension.iastate.edu/how-to/how-determine-amount-mulch-needed-garden-bed 。Penn State：「a minimum of 4 to 6 inches (firmed or settled depth) of a good-quality topsoil」を原文確認 https://extension.psu.edu/lawn-establishment | 一致。砂利は「example only」と明記、正直 |

## 2. テスト（tests/en-mulch-calculator.test.mjs、8件、全通過）
| # | 入力 | 手計算 | ツール結果 | 一致 |
|---|---|---|---|---|
| 1 | 20×10ft、3in、5% | 200ft²、52.5ft³、1.9444yd³、27袋／18袋 | 同じ | ○ |
| 2 | 円 直径10ft、3in、0% | 78.54ft²、19.635ft³、0.7272yd³、10袋／7袋 | 同じ | ○ |
| 3 | 袋数 54÷2、54÷3、54.0001÷2、0.01、26.25 | 27、18、28、1、14 | 同じ | ○ |
| 4 | 被覆 深さ1/3/4/0 | 324／108／81／NaN | 同じ | ○ |
| 5 | 寸法0・空・負、深さ0・空・負、余裕負、余裕空欄 | 不可／空欄は0扱いで50ft³ | 同じ | ○ |
| 6 | 袋$4.50、バルク$40／価格なし／価格0／3ft³袋$5 | $121.50、$77.78／undefined／$0／18袋$90 | 同じ | ○ |
| 7 | 1万×1万ft、12in／0.1×0.1ft、0.1in | 1e8ft³＝3,703,703.7yd³／1袋 | 同じ | ○ |
| 8 | 既定深さが範囲内、money | 3・4・2が各範囲内、"$121.50" | 同じ | ○ |

## 3. 指摘事項
- なし（必須）。任意：「Keep mulch away from tree trunks」は出典 URL なし（本文は「follow your local extension office's advice」と和らげてあり許容）。
- 英語は自然。「These are estimates」「Sizes and prices are examples」あり。`table-wrap`：表なし。sources 2件とも 200。ビルドエラー0。

## 修正対応（2026-12-06 社長）
- 指摘なし。
