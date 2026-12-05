# 検証：英語版 Retirement Contribution Calculator (2026)

- 対象：`src/en/tools/retirement-contribution/`　テスト：`tests/en-retirement-contribution.test.mjs`（11件。9通過＋既知の不一致2件は `todo`）
- 確認日：2026-12-06
- 判定：**合格（2026-12-06 指摘を修正対応済み）**

## 1. 確認済みの値（IRS 原文）
| 項目 | 値 | 根拠 | 判定 |
|---|---|---|---|
| 401(k) | $24,500、catch-up $8,000、60〜63歳 $11,250 | IRS Newsroom https://www.irs.gov/newsroom/401k-limit-increases-to-24500-for-2026-ira-limit-increases-to-7500 | 確認済み |
| IRA | $7,500、catch-up $1,100 | 同上 | 確認済み |
| Roth catch-up | 前年賃金 $150,000 超（"for 2026"） | https://www.irs.gov/retirement-plans/plan-participant-employee/retirement-topics-catch-up-contributions 。最終規則は2027年開始・2026年は good faith 可 https://www.irs.gov/newsroom/treasury-irs-issue-final-regulations-on-new-roth-catch-up-rule-other-secure-2point0-act-provisions | 確認済み（本文の書き方も正確） |
| Trad IRA 控除 範囲 | single 81-91k、MFJ 129-149k、配偶者のみ加入 242-252k、MFS 0-10k | Newsroom 同上、Pub 590-A | 確認済み |
| Roth IRA 範囲 | single/HOH 153-168k、MFJ 242-252k、MFS 0-10k | Newsroom 同上、Pub 590-A | 確認済み |

## 2. 見送り理由（要修正）
1. **HOH の仮定が誤り**。calc.js 15行コメントと `iraDeductionShare`（33〜37行）、body.html Notes 4つ目、ui.js 53行は「HOH は IRS release に載っていないので全額控除と仮定」。**Pub 590-A（https://www.irs.gov/publications/p590a）の2026年表記は "$81,000 but less than $91,000 for a single individual or head of household"**。正しい扱い：`IRA_DEDUCTION.covered` に `hoh: [81000, 91000]` を追加し、body の該当 bullet を削除（実際、HOH の人が収入が高いと過大な節税額を表示する）。
2. **部分控除の式が Pub 590-A Worksheet 1-2 と異なる**。ワークシートは「(上限額−MAGI)/範囲幅 × **IRA の上限額（$7,500／50歳以上 $8,600）**」を求め、**$10 単位に切り上げ、$200 未満なら $200**、その額と実際の拠出額の小さい方が控除。ツールは「拠出額 × 線形割合」（calc.js 30〜44行、78行）。例：single、MAGI 86,000、拠出 5,000 → ワークシート 3,750、ツール 2,500。拠出が上限未満だと過小になる（境界付近の $200 最低額・切り上げも未反映）。本文の「straight-line estimate…can differ」では説明しきれない。
   - 対応案（どちらか）：(a) ワークシートを実装（上限額×割合→$10切上→最低$200→拠出額と小さい方。MFJ/配偶者のみ加入の範囲幅は 20,000/10,000、MFS は割合 …Pub 590-A の line 4 のパーセンテージ表に従う）。(b) 推奨の縮小案：**phaseout の割合・節税額を計算せず、範囲と「full／partial／none」の区分だけ表示**し、partial のときは節税額に含めず "see Worksheet 1-2" と表示する。
3. 副次的：MFS で「本人は未加入・配偶者が加入」（calc.js 35行）は `not-listed` 扱いで全額控除と仮定しているが、Pub 590-A の表は MFS 配偶者加入でも $0〜$10,000。MFS の Roth・Trad の範囲は「配偶者と同居した場合」のみ（別居なら single 扱い）である旨も未記載。

## 3. テスト（手計算）
| # | 入力 | 手計算 | ツール結果 | 一致 |
|---|---|---|---|---|
| 1 | 定数 | 24,500／8,000／11,250／7,500／1,100 | 同じ | ○ |
| 2 | catch-up 年齢 49,50,59,60,63,64 | 0,8000,8000,11250,11250,8000 | 同じ | ○ |
| 3 | 本文の例（61歳、30,000、IRA5,000、MAGI60,000） | 401k上限35,750、IRA 8,600、節税6,600+1,100=7,700、残5,750／3,600 | 同じ | ○ |
| 4 | 45歳、401k 30,000 | 超過5,500、節税5,390 | 同じ | ○ |
| 5 | 55歳、30,000、前年賃金200,000／150,000 | 5,500 が Roth 強制、節税 5,390／強制なし | 同じ | ○ |
| 6 | Roth 401k | 節税0 | 同じ | ○ |
| 7 | Roth IRA 範囲 各区分の境界 | full／partial／none | 同じ | ○ |
| 8 | Trad 控除 single 86,000／MFJ 139,000／配偶者のみ 247,000／MFS 2,500 | 50%／50%／50%／75%（線形の式として） | 同じ | ○（式自体が IRS と異なる、上記2） |
| 9 | 不正値（年齢空欄、13歳、負、税率120） | 無効 | 同じ | ○ |
| 10 | HOH 86,000 | IRS：50% | ツール：100% | **× (todo)** |
| 11 | 拠出5,000、MAGI 86,000 | IRS：3,750 | ツール：2,500 | **× (todo)** |

## 4. その他
- 英語は自然、"estimate, not tax or investment advice"、Tax year 2026、確認日あり。表なし。ビルド：エラー0。
- 修正後は `en-retirement-contribution.test.mjs` 末尾2件の `{ todo }` を外して全通過を確認すること。

## 修正対応（2026-12-06 社長）
- 指摘1：Head of household の Traditional IRA 控除範囲を single と同じ $81,000〜$91,000 に修正し、誤った仮定の記述を削除。MFS で配偶者のみ加入の $0〜$10,000 も追加。指摘2：控除額を Pub 590-A Worksheet 1-2（IRA 上限×(上限−MAGI)/範囲、$10 単位切り上げ、最低 $200、拠出額との小さい方）に合わせて修正。テストの todo を外して通過。
