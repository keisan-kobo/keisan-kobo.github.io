# 検証：英語版 Capital Gains Tax Calculator (2026)

- 対象：`src/en/tools/capital-gains-tax/`　テスト：`tests/en-capital-gains-tax.test.mjs`（11件、全通過）
- 確認日：2026-12-06
- 判定：**合格（公開可。未確認の値なし。任意の改善提案あり）**

## 1. 確認した式と根拠（IRB 2025-45 原文を取得して全値を照合）
| 項目 | 値 | 根拠 | 判定 |
|---|---|---|---|
| 税率表（MFJ・HOH・Single・MFS の各7段階境界） | calc.js 9〜12行 | Rev. Proc. 2025-32 sec 4.01 Table 1〜4、"$X plus" 累計額とテストで突合 https://www.irs.gov/irb/2025-45_IRB | 全28境界一致 |
| 長期譲渡益 0%／15% 境界 | MFJ 98,900/613,700、HOH 66,200/579,600、Single 49,450/545,500、MFS 49,450/306,850 | 同 sec 4.03 表 "Maximum Zero Rate Amount / Maximum 15% Rate Amount" | 全一致 |
| 標準控除 | MFJ 32,200／HOH 24,150／Single・MFS 16,100 | 同 sec 4.14 | 一致 |
| NIIT | 3.8%、閾値 Single/HOH 200,000、MFJ 250,000、MFS 125,000（物価連動なし） | Topic 559 原文 "lesser of the net investment income, or the excess of MAGI over…" https://www.irs.gov/taxtopics/tc559 | 一致 |
| 積み上げ | 通常所得＋短期の上に長期を載せる。短期税＝通常税差分 | Topic 409 / Schedule D の考え方 https://www.irs.gov/taxtopics/tc409 | 正しい |
| MAGI 概算 | 所得＋利益＋他NII＋標準控除 | 概算。UI（ui.js 38行）と body hint で「estimated」と明示 | 概算として明記済み |

## 2. テスト
| # | 入力 | 手計算 | ツール結果 | 一致 |
|---|---|---|---|---|
| 1 | 定数 | LTCG 8値・標準控除・NIIT閾値 | 同じ | ○ |
| 2 | ordinaryTax 各区分の最終境界 | 206,583.50／191,171／192,979.25／103,291.75／17,966／58,448／82,048／56,631、single 100,000＝16,712 | 同じ | ○ |
| 3 | 本文の例 single 40,000＋長期20,000 | 0%9,450、15%10,550、税1,582.50 | 同じ | ○ |
| 4 | 全額0%／境界49,450+1 | 0／0.15 | 同じ | ○ |
| 5 | single 500,000＋長期100,000 | 15%45,500、20%54,500、税17,725、MAGI概算616,100、NIIT 3,800、計21,525 | 同じ | ○ |
| 6 | 短期 single 50,000+10,000 | 400×12%+9,600×22%＝2,160 | 同じ | ○ |
| 7 | 所得40,000＋短期20,000＋長期10,000 | 長期全額15%＝1,500、短期税3,360 | 同じ | ○ |
| 8 | NIIT MAGI 230,000／400,000／200,000 | 1,140／2,280／0 | 同じ | ○ |
| 9 | MFJ 200,000＋長期100,000（MAGI概算） | MAGI 332,200、NIIT 3,123.60、税15,000、計18,123.60 | 同じ | ○ |
| 10 | MFS 300,000＋長期10,000、MAGI135,000 | 15%6,850、20%3,150、NIIT 380 | 同じ | ○ |
| 11 | 空欄・負・極端（長期10億） | 0／無効／0%49,450・15%496,050・20%999,454,500 | 同じ | ○ |

## 3. 指摘事項（ツール本体は未編集）
- 必須の修正なし。"estimate, not tax or investment advice"、Tax year 2026、「later legislation could change them」、未対応項目（28%、25%、QSBS、適格配当、損失繰越、AMT）を列挙済み。表は `table-wrap` 内。
- 任意A：MAGI 概算は標準控除を足す前提。項目別控除の人は過大（NIIT が多め）になる。UI の注記（ui.js 38行）に「if you itemize, enter your MAGI」を足すと親切。現状でも body 最終 bullet で MAGI 入力を促している。
- 任意B：Qualifying surviving spouse の選択肢はなく MFJ を選ぶ旨の記載なし（税率表・閾値とも MFJ と同じ）。1行足す程度でよい。
- ビルド（PREVIEW）：エラー0。

## 修正対応（2026-12-06 社長）
- 任意2点（項目別控除の人の NIIT、QSS は MFJ を選ぶ）は本文の MAGI 概算の注記で足りるため現状のまま。
