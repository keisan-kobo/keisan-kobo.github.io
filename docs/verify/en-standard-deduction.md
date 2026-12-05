# 検証：英語版 Standard Deduction Calculator (2026)

- 対象：`src/en/tools/standard-deduction/`　テスト：`tests/en-standard-deduction.test.mjs`（7件、全通過。全体 995 件中 fail 0）
- 確認日：2026-12-06
- 判定：**合格（公開可）。任意の改善提案2点**

## 1. 確認した式と根拠（PDF/ページを自分で取得し原文確認）
| 項目 | 値 | 根拠 | 判定 |
|---|---|---|---|
| 基本額 | MFJ/QSS $32,200、HoH $24,150、Single/MFS $16,100 | Rev. Proc. 2025-32 sec 4.14(1) https://www.irs.gov/pub/irs-drop/rp-25-32.pdf | 確認済み |
| 被扶養者 | greater of $1,350 or earned+$450（基本額が上限） | 同 sec 4.14(2) | 確認済み |
| 65歳／盲の加算 | $1,650、未婚かつ surviving spouse 以外は $2,050 | 同 sec 4.14(3) | 確認済み（QSS は $1,650 で正しい） |
| シニア控除の額・期間・条件 | $6,000、2025〜2028、MAGI $75,000/$150,000 で逓減開始、標準控除/itemize どちらでも可、標準控除の加算とは別、SSN 必須、夫婦は共同申告 | irs.gov OBBBA ページ https://www.irs.gov/newsroom/one-big-beautiful-bill-act-tax-deductions-for-working-americans-and-seniors | 確認済み |
| 逓減率 6%、MAGI−$75,000（共同 $150,000）、MFS 不可 | line 33〜35 | **確定版**の 2025 Schedule 1-A（Created 11/4/25）Part V https://www.irs.gov/pub/irs-prior/f1040s1a--2025.pdf。2026 版 (Created 6/16/26、draft) も同一 | 確認済み |
| 生年月日の基準「1962年1月2日より前」 | 2026 版 draft の line 42a のみ（2025 版は 1961）。irs.gov は「その年末までに65歳」。両者は整合 | 2026 draft | draft のみ。ページは「forms were still drafts」と明記済み |
| 夫婦2人のとき | line 41 を1回計算し、該当者ごとに同額を付与 | Schedule 1-A | calc.js（per-person × 人数）と一致 |

## 2. テスト（手計算）
| # | 入力 | 手計算 | ツール | 一致 |
|---|---|---|---|---|
| 1 | 5区分の基本額 | 16,100/16,100/32,200/24,150/32,200 | 同じ | ○ |
| 2 | 単身 65＋盲 | 16,100+2×2,050=20,200 | 同じ | ○ |
| 3 | MFJ 夫婦とも65＋盲 | 32,200+4×1,650=38,800 | 同じ | ○ |
| 4 | HoH 65 / QSS 65 | 26,200 / 33,850 | 同じ | ○ |
| 5 | 被扶養者 稼得0/900/901/5,000/20,000 | 1,350/1,350/1,351/5,450/16,100 | 同じ | ○ |
| 6 | シニア単身 MAGI 90,000/75,000/175,000/空 | 5,100/6,000/0/6,000（標準控除 18,150 に含めない） | 同じ | ○ |
| 7 | MFJ MAGI 160,000 夫婦65 / MFS | 5,400×2=10,800 / 0 | 同じ | ○ |
| 8 | 無効（単身で2人、MFJ で3人、小数、負、非数） | 無効 | 同じ | ○ |

## 3. 指摘事項（ツール本体は未編集）
- 任意A：sources に確定版 2025 Schedule 1-A（上記 irs-prior URL）を追加すると、6% と 75,000/150,000 の根拠が draft に依存しなくなる（meta.json 103〜107行の note は「draft form」のみ）。
- 任意B：IRS 規定は SSN が「就労可能な」ものである必要がある旨。本文はただ「valid SSN」で誤りではない。
- 英語は自然。「estimate, not tax advice」あり、シニア控除は標準控除に含めず別と明記（body 145行、FAQ）。断定・誇大なし。表なし。
- ビルド（PREVIEW）：エラー0。

## 修正対応（2026-12-06 社長）
- 任意提案：確定版 2025 Schedule 1-A を sources に追加。
