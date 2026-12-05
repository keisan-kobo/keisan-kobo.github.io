# 検証：英語版 Self-Employment Tax Calculator (2026)

- 対象：`src/en/tools/self-employment-tax/`　テスト：`tests/en-self-employment-tax.test.mjs`（10件、全通過）
- 確認日：2026-12-06
- 判定：**合格（任意の改善提案2点）**

## 1. 確認した式と根拠（IRS ページを自分で取得）
| 項目 | 値・式 | 根拠 | 判定 |
|---|---|---|---|
| 純所得 | 利益 × 92.35% | Topic 554 "92.35% of your net earnings from self-employment" https://www.irs.gov/taxtopics/tc554 | 正しい |
| 税率 | 12.4% + 2.9% = 15.3%、0.9% | IRS SE tax ページ https://www.irs.gov/businesses/small-businesses-self-employed/self-employment-tax-social-security-and-medicare-taxes | 正しい |
| wage base | 2026年 $184,500 | Schedule SE Instructions (2026) "$184,500" https://www.irs.gov/instructions/i1040sse、SSA 検索結果でも $184,500（前年 $176,100）。ssa.gov は curl 403 | 正しい |
| 追加メディケア閾値 | 単身・HOH $200,000／MFJ $250,000／MFS $125,000。W-2 賃金で減額（0未満にならない） | Schedule SE Instructions（Form 8959 の節）原文 "reduced (but not below zero) by the amount of wages" | 正しい（`Math.max(0, 閾値−W-2)`） |
| 最低額 | 純所得（4c＝92.35%後）が $400 以上 | Schedule SE 4c "$400 or more" | 正しい。calc.js は92.35%後で判定、Schedule SE と一致 |
| 半額控除 | SE税（SS+Medicare）の半分、追加メディケアは含めない | Topic 554 "deduct one-half of the self-employment tax" | 正しい |
| W-2 が wage base 超 | SS対象 0、Medicare は全額、追加は閾値0で全額 | 式どおり | 正しい |

## 2. テスト
| # | 入力 | 手計算 | ツール結果 | 一致 |
|---|---|---|---|---|
| 1 | 利益100,000 単身 | 純92,350、SS 11,451.40、Med 2,678.15、SE 14,129.55、控除 7,064.78（本文と一致） | 同じ | ○ |
| 2 | 利益250,000 単身 | 純230,875、SS 22,878、Med 6,695.375、追加 (30,875)×0.9%=277.875 | 同じ | ○ |
| 3 | 利益100,000、W-2 100,000 | SS対象 84,500、追加なし | 同じ | ○ |
| 4 | 利益50,000、W-2 250,000 | SS 0、Med 1,339.08、追加 415.58（閾値は0） | 同じ | ○ |
| 5 | 利益100,000、W-2 150,000 | 追加 (92,350−50,000)×0.9%、SS対象 34,500 | 同じ | ○ |
| 6 | MFJ 300,000／MFS 150,000／HOH 250,000 | 243.45／121.73／277.875 | 同じ | ○ |
| 7 | 利益 433／434 | 純 399.88（対象外）／400.80（対象） | 同じ | ○ |
| 8 | 損失・0・空・NaN・W-2負 | 0／0／無効／無効／無効 | 同じ | ○ |
| 9 | 利益1億 | SS 22,878 のまま | 同じ | ○ |
| 10 | 定数 | 184,500、閾値4種 | 同じ | ○ |

## 3. 指摘事項（ツール本体は未編集）
- 任意A `body.html` 5行：W-2 欄の説明が「Boxes 3 and 5 count」で、1つの値で SS 残枠（Box 3）と追加メディケアの減額（Box 5）の両方を処理する。**Box 5 の値を入れる**旨を明記すると、Box 3 が上限で切られた高所得者でも正しくなる（Box 3 を入れると追加メディケアの閾値減額が過小になる）。
- 任意B：純営業損失・教会職員所得などの未対応ケースは body 34行で明記済み。W-2 に Additional Medicare の源泉（Form 8959 Part V）は考慮しないが、「estimate」と明記済みで問題なし。
- meta.json 54〜56行 SSA の note に「page could not be opened by our checker」とあるが、これは事実どおり（curl 403）。検索結果では 2026 年 $184,500 を確認済みなので、note の表現はこのままで可。
- 英語は自然。「estimate, not tax advice」「Check IRS Schedule SE and Form 8959 or a tax professional」、四半期は「SE tax ÷ 4 only」「No」と明記、断定・誇大なし。
- ビルド：エラー0。表なし、table-wrap 不要。

## 修正対応（2026-12-06 社長）
- 任意：W-2 欄は Box 5 を入れるようヒントを修正（上限処理はツール側）。
