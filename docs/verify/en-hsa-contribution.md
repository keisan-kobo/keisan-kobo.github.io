# 検証：英語版 HSA Contribution Limit Calculator (2026)

- 対象：`src/en/tools/hsa-contribution/`　テスト：`tests/en-hsa-contribution.test.mjs`（9件、全通過）
- 確認日：2026-12-06
- 判定：**合格（公開可。未確認の値なし）**

## 1. 確認した式と根拠（IRS／法令の原文を自分で取得）
| 項目 | 値・式 | 根拠 | 判定 |
|---|---|---|---|
| 2026年上限 | self $4,400／family $8,750 | Rev. Proc. 2025-19 sec 2.01(1) 原文 "…self-only coverage… is $4,400 … family coverage… is $8,750"（IRB 2025-21）https://www.irs.gov/irb/2025-21_IRB 。Pub 969 も同値 https://www.irs.gov/publications/p969 | 確認済み |
| 55歳以上 catch-up | $1,000（法定の固定額） | 26 U.S.C. 223(b)(3)(B) 表 "2009 and thereafter $1,000"（物価連動なし）https://www.law.cornell.edu/uscode/text/26/223 。Pub 969 "increased by $1,000" | 確認済み |
| 月割り | (基本額＋catch-up)×月数/12 | Pub 969 の例 "$5,300 × 6 ÷ 12 = $2,650" と同式（catch-up も按分） | 正しい |
| last-month rule | 12月1日時点で適格なら全年額（テスト期間あり） | Form 8889 Instructions https://www.irs.gov/instructions/i8889 。ツールは全年額を適用し、テスト期間のリスクを本文で明記 | 正しい（簡略化は明記済み） |
| 雇用主分の扱い | 上限から差し引く（payroll も同様） | Form 8889 の扱いと整合 | 正しい |

## 2. テスト（抜粋）
| # | 入力 | 手計算 | ツール結果 | 一致 |
|---|---|---|---|---|
| 1 | 定数 | 4,400／8,750／1,000 | 同じ | ○ |
| 2 | self／family／family+55歳 | 4,400／8,750／9,750 | 同じ | ○ |
| 3 | 本文の例（55歳、雇用主500、自分3,000、22%） | 上限5,400、枠4,900、残1,900、節税660、残分418 | 同じ | ○ |
| 4 | 6か月／55歳+6か月／1か月 | 2,200／2,700／366.67 | 同じ | ○ |
| 5 | last-month rule（1か月、family+55歳3か月） | 4,400／9,750 | 同じ | ○ |
| 6 | 雇用主5,000のみ | 枠0、超過600 | 同じ | ○ |
| 7 | 雇用主1,000＋自分4,000 | 枠3,400、控除3,400、超過600、節税748 | 同じ | ○ |
| 8 | 空欄・months 0/13/1.5・負・税率101 | 12か月扱い／無効 | 同じ | ○ |
| 9 | 雇用主1億 | 枠0、超過 1億−4,400 | 同じ | ○ |

## 3. 指摘事項（ツール本体は未編集）
- 必須の修正なし。英語は自然。"estimate, not tax or investment advice"、"Tax year 2026"、確認日あり。Amazon リンクは meta で扱う（本ツールの検証対象外）。
- 任意：Form 8889 Instructions は 2025 年版を参照（meta の note に明記済みで可）。本文に表なし（table-wrap 不要）。
- 本文の「2026 rates are 10, 12, 22, …」は IRB 2025-45 の税率表と整合。
- ビルド（PREVIEW）：エラー0。out-vt3 は削除済み。

## 修正対応（2026-12-06 社長）
- 指摘なし。
