# 検証：英語版 One Rep Max Calculator

- 対象：`src/en/tools/one-rep-max/`（calc.js／body.html／meta.json／ui.js）
- 確認日：2026-12-06
- 判定：**合格（2026-12-06 指摘を修正対応済み）**

## 1. 確認した式と根拠
| 項目 | 式 | 根拠 | 判定 |
|---|---|---|---|
| Epley | w×(1+r/30)。r=1 は w | Wikipedia（原典 Epley 1985 Poundage Chart。記事は "assuming r>1"） https://en.wikipedia.org/wiki/One-repetition_maximum 。PMC9465738 は 1+0.0333r（同値） | 正しい。r=1 の特例は妥当（式どおりだと 1.033w になるため） |
| Brzycki | w×36/(37−r) | Wikipedia（原典 Brzycki 1998）。r=1 で w | 正しい |
| Lombardi | w×r^0.10 | Wikipedia（記事に出典なし）。r=1 で w | 式は一致、出典は弱い |
| 平均・範囲・% 表 | 3式の平均、最小〜最大、平均×p/100、表右列は 5lb／2.5kg に四捨五入 | 計算 | 正しい |
| 12回上限・10回超の注意 | "formulas greatly diverge after about 10 reps"（Wikipedia 図の説明）。PMC9465738：「繰り返し式は 1RM 近い負荷でのみ正確」 | 本文と一致、断定は穏当 |
| 安全注記 | 準最大セットで推定可、最大挑戦時はセーフティ／補助者、医師・コーチへの相談 | 妥当 |

## 2. テスト（tests/en-one-rep-max.test.mjs、9件、全通過）
| # | 入力 | 手計算 | ツール結果 | 一致 |
|---|---|---|---|---|
| 1 | 100×5 | Epley 116.667、Brzycki 112.5、Lombardi 100×5^0.1=117.462、平均 115.543 | 同じ | ○ |
| 2 | 315×1 | 全式 315、50%=157.5、80%=252 | 同じ | ○ |
| 3 | 100×10 | Epley=Brzycki=133.33、Lombardi 125.89 | 同じ | ○ |
| 4 | 100×12／13／0／2.5回 | 140／144／128.21 で可、他は不可 | 同じ | ○ |
| 5 | 空欄・0・負・NaN・null | すべて ok=false | 同じ | ○ |
| 6 | 100×3 | 110／105.882／111.612 | 同じ | ○ |
| 7 | 185×5（本文の例） | 215.8／208.1／217.3、平均 213.75、80%=171.0、丸め 215／170／107.5／160 | 同じ | ○ |
| 8 | 10回と11回の highReps | false／true | 同じ | ○ |
| 9 | FAQ の大小関係（100lb、2〜12回） | Epley>Brzycki は 2〜9回、Brzycki>Epley は 11回〜。Lombardi>Epley は 2〜5回のみ | 同じ（6回で Lombardi 119.62 < Epley 120.00） | ○ |

## 3. 指摘事項（ツール本体は未編集）
- **A（要修正）`meta.json` 22行（FAQ）**：「Lombardi comes out slightly above Epley at 2 to 6 reps and below it at higher reps」は誤り。6回では Lombardi 119.62 < Epley 120.00。正しくは「2 to 5 reps」「at 6 or more reps」。
- **B（任意）`body.html` 21行**：「within a few percent of each other at 2 to 6 reps」。3式の幅は 2回で約4.2%、3回5.4%、4回5.3%、5回4.4%。「within about 5%」の方が正確。
- **C（出典の置き換え候補）** Wikipedia 依存。一次資料候補：Brzycki 1993, JOPERD 64(1):88-90, doi:10.1080/07303084.1993.10606684（PMC9465738 が引用。要確認）、LeSuer et al. 1997 J Strength Cond Res（式の比較研究。要確認）。Lombardi は書籍 Beginning Weight Training (1989) だが、オンラインの一次資料なし。Wikipedia を残すなら現状の note は妥当。
- **D（要目視）** meta.json の PMC9465738 は「Epley と Brzycki の式を載せる」とあるが、取得テキストでは Brzycki が「1.0278+0.0278×reps」と表示された（正しくは 1.0278−0.0278r）。誌面の誤記か取得時の変換か未確認。出典としては「1RM 近い負荷でのみ正確」の結論部分が本文に合っているので、式の根拠には Wikipedia／Brzycki 原典を使うこと。
- 英語は自然。誇大なし（"estimates, not a prescription"）。全 sources 200。リンク先（related）はすべて存在。表は ui.js で `table-wrap` に入っている。ビルド（PREVIEW）エラー0、out-vc 削除済み。

## 修正対応（2026-12-06 社長）
- 指摘：FAQ の Lombardi の範囲を「2〜5回」に、本文の差を「about 5 percent」に修正。
