# 検証：英語版 Monitor Size Calculator

- 対象：`src/en/tools/monitor-size/`（calc.js / ui.js / body.html / meta.json）。計算は日本語版 `src/tools/monitor-size/calc.js` を再利用（en 側はインチ出力と文言）
- 確認日：2026-12-02
- 判定：**合格（2026-12-02 指摘を修正対応済み）**

## 1. 確認した式
| 項目 | 式 | 判定 |
|---|---|---|
| 換算 | 1 in = 2.54 cm（厳密） | 正しい（NIST SP 811 Appendix B.8 に 2.54 の記載を確認） |
| 幅・高さ | 対角 × a/√(a²+b²)、対角 × b/√(a²+b²) | 正しい（√(w²+h²)=対角 をテストで確認） |
| PPI | √(横²+縦²) ÷ 対角(in)、ピッチ = 25.4/PPI mm | 正しい |
| 範囲 | 対角 5〜150 in（両端含む）、範囲外は "—" と案内 | 妥当 |

## 2. 出典（本文を確認）
| 資料 | 結果 |
|---|---|
| OSHA Computer Workstations eTool: Monitors（https://www.osha.gov/etools/computer-workstations/components/monitors） | 200。「the preferred viewing distance is between 20 and 40 inches (50 and 100 cm)」、目から画面まで、「text size may need to be increased for smaller monitors」を確認。meta・body・FAQ・ui.js の引用は正確（ui.js は 20×2.54=50.8、40×2.54=101.6 を 51〜102 cm と丸めて表示。OSHA は 50〜100 cm。**下記 A**） |
| NIST SP 811 Appendix B.8 | 200。inch → 2.54（cm）の行を確認 |

## 3. テスト（tests/en-monitor-size.test.mjs、既存6件＋追記6件＝全12件、全通過）
| # | 入力 | 手計算 | ツール結果 | 一致 |
|---|---|---|---|---|
| 1 | 空欄・0・4.99・5・150・150.01 in、比率 a=0 | 無効／有効／有効／無効 | 同じ | ○ |
| 2 | 25 in 4:3 | 20 × 15 in、50.8 × 38.1 cm（3-4-5） | 同じ | ○ |
| 3 | 49 in 32:9、34 in 21:9 | 47.17 × 13.27 in、31.25 × 13.39 in | 同じ | ○ |
| 4 | 1920×1080 @24 in、0・NaN・対角0 | 91.79 PPI、ピッチ 0.2767 mm、無効 | 同じ | ○ |
| 5 | 2560×1080、0、NaN、1920.5 | 64:27、null ×3 | 同じ | ○ |
| 6 | 27 in の幅 cm から対角、20/40 in の cm | 27、50.8/101.6 | 同じ | ○ |

## 4. 英語・内容の確認
- 本文の表（24/27/32 in の幅高さ）と例（27 in：23.5×13.2 in、59.8×33.6 cm、約109 PPI）は計算と一致。FAQ の 68.6 cm も正しい。
- 21:9 / 32:9 が実際は 2560×1080 等で比率が違う、という注意は正確。日本語混入・日本の事情の混入なし。誇大なし。

## 5. 指摘事項
- **A（任意）ui.js 85行**：OSHA 原文は「20〜40 inches (50〜100 cm)」。ツールは換算値 51〜102 cm（fmt 0桁）を表示するため、原文の cm とわずかに食い違う。`20 to 40 in (about 50 to 100 cm)` と固定表記にすると引用と完全に一致する。計算の誤りではない。
- 要修正なし。
- hreflang：ja↔en 相互、x-default は日本語版、canonical・`<html lang="en">` 正しい（out-m で確認）。

## 修正対応（2026-12-02 社長）
- 任意：視距離の cm 表示を OSHA 原文どおり「about 50 to 100 cm」に固定。
