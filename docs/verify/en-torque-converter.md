# 検証：英語版 Torque Unit Converter

- 対象：`src/en/tools/torque-converter/`（calc.js / ui.js / body.html / meta.json）。計算は日本語版 `src/tools/torque-convert/calc.js` を再利用（英語ラベルのみ追加）
- 確認日：2026-12-02
- 判定：**合格（2026-12-02 指摘を修正対応済み）**

## 1. 確認した式・係数
| 項目 | 式・値 | 判定 |
|---|---|---|
| kgf·m → N·m | 9.80665 | NIST SP 811 B.8 の表で太字（exact）。正しい |
| lbf·ft → N·m | 4.4482216152605 × 0.3048 = 1.3558179483（NIST 掲載 1.355 818、太字でない＝丸め値） | 正しい |
| lbf·in → N·m | 4.4482216152605 × 0.0254 = 0.1129848293（NIST 1.129 848 E-01、丸め値） | 正しい |
| N·cm / kgf·cm | 0.01 / 0.0980665 N·m | 正しい |
| 換算 | v × toNm(from) ÷ toNm(to)。負数・空欄・文字・Infinity・未知単位は NaN | 正しい |
| 比較表 | 最大＝100%。全値 0 のときは比率 NaN（表示は「—」系） | 問題なし |

## 2. 出典（curl で本文確認）
| 資料 | 結果 |
|---|---|
| NIST SP 811 Appendix B.8（meta.json の URL） | 200。kgf·m＝9.806 65 E+00（太字）、lbf·ft＝1.355 818 E+00、lbf·in＝1.129 848 E-01（太字でない）。FAQ の「kgf は exact、lbf は丸め値」は NIST の表記と一致 |

## 3. テスト（tests/en-torque-converter.test.mjs、既存5件＋追記7件＝全12件、全通過）
| # | 入力 | 手計算 | ツール結果 | 一致 |
|---|---|---|---|---|
| 1 | 1800 in-lb → ft-lb / N·m | 150 / 1800×0.1129848=203.373 | 150 / 203.373 | ○ |
| 2 | 250 ft-lb → N·m / in-lb | 338.9545 / 3000 | 同じ（本文の「339.0」は四捨五入で正しい） | ○ |
| 3 | 0 → 全単位 | 0 | 0 | ○ |
| 4 | 空欄・null・"abc"・Infinity・負数・未知単位 | NaN | NaN | ○ |
| 5 | 1 kgf·m → kgf·cm / lbf·ft | 100 / 9.80665÷1.3558179=7.23301 | 同じ | ○ |
| 6 | 1 ft-lb ↔ in-lb | 12 / 1/12 | 同じ | ○ |
| 7 | 全単位を経由する往復（1234.5678 N·m） | 元に戻る | 誤差 1e-8 未満 | ○ |
| 8 | 文字列 "1800"、6桁丸め | 203.373 / 150 / 1800 | 同じ | ○ |
| 9 | 1e15 N·m → lbf·ft、1e-9 N·m → N·cm、1e300 kgf·m | 0.737562×1e15、1e-7、有限 | 同じ | ○ |
| 10 | compare：全 0、全空欄/負数、100 N·cm と 1 N·m | 比率 NaN、valid なし、両方 100% | 同じ | ○ |

## 4. 英語・内容の確認
- 英語は自然。日本の事情の混入なし（日本語は言語切替リンクのみ）。誇大・断定なし。「トルク管理には整備書と torque wrench を」と明記。「サンプル行は架空」と明記。
- 例（1,800 in-lbs ≒ 203.4 N·m ≒ 150 ft-lbs、250 ft-lbs ≒ 339.0 N·m ≒ 3,000 in-lbs）は計算と一致。目安「1 ft-lb ≒ 1.36 N·m、1 in-lb ≒ 0.113 N·m」も正しい。
- hreflang：ja↔en 相互、x-default は日本語版、canonical は英語自身、`<html lang="en">`、title に Keisan Kobo。正しい（out-l で確認）。英語ページに Amazon リンクは出ていない（他の英語ツールと同じ。リンクを出すなら注記も必要）。

## 5. 指摘事項（ツール本体は未編集）
- **A（任意）ui.js 61行・meta.json FAQ 3件目の「6 significant digits」**：calc は 6 桁に丸めるが、表示は fmtTorque が固定小数桁（≥1000 は1桁、≥100 は2桁、≥1 は3桁、1未満は5桁）にするため、小さい値は桁が減る（例：1 N·cm→kgf·m は 0.00101972 が「0.00102」、→lbf·ft は「0.00738」）。注記を「shown to up to 6 significant digits」か「rounded for display」に直すか、1未満は toPrecision(6) 相当で表示する。
- **B（任意）FAQ 2件目**：「All of them mean one pound-force acting on a one-foot lever arm」のあとで「ft-lb for work」と書くと矛盾して読める。「ft-lb is also used for energy (work), but on tool specs it means torque」のように分ける。
- **C（情報）** `fmt` が `ja-JP` ロケール（common.js）。英語ページでも桁区切りはカンマで同じなので実害なし。

## 6. 修正対応
（社長の修正後に追記）

## 修正対応（2026-12-02 社長）
- 「6 significant digits」の表記を「rounded for display」に修正。FAQ の lb-ft/ft-lb の文を「Strictly, … torque / work (energy)」に言い換え。
