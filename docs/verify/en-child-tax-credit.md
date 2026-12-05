# 検証：英語版 Child Tax Credit Calculator (2026)

- 対象：`src/en/tools/child-tax-credit/`　テスト：`tests/en-child-tax-credit.test.mjs`（9件、全通過）
- 確認日：2026-12-06
- 判定：**合格（公開可）。任意の改善提案1点**

## 1. 確認した式と根拠
| 項目 | 値 | 根拠 | 判定 |
|---|---|---|---|
| 最大額・還付上限 | $2,200／$1,700 | Rev. Proc. 2025-32 sec 4.05 https://www.irs.gov/pub/irs-drop/rp-25-32.pdf、irs.gov CTC ページ https://www.irs.gov/credits-deductions/individuals/child-tax-credit | 確認済み（確定情報） |
| ODC | $500、還付なし、ITIN/ATIN可 | irs.gov CTC ページ。2026 Schedule 8812 line 7 | 確認済み |
| 逓減 | $200,000（MFJ $400,000）超、$1,000 単位切り上げ×5% | irs.gov CTC ページ（しきい値）。切り上げ・5%は 2026 Schedule 8812 line 9〜12（Created 8/18/26、**draft**）。2025 Instructions for Schedule 8812 に同一の $200,000/$400,000 | 額は確認済み。切り上げ手順は draft。ただし例（$425→$1,000）が明記され、ページも「drafts」と注記済み |
| 還付分 | line 16b ×$1,700、(earned−$2,500)×15%、小さい方 | 2026 Schedule 8812 line 16〜20（draft）。2025 Instructions に $2,500・$1,700 | 確認済み（draft と 2025 確定版で同一） |
| SSN | 子ごとに就労可能な SSN、共同申告は一方の配偶者で可（もう一方は SSN か ITIN）、ODC は ITIN/ATIN可 | 2025 Instructions for Schedule 8812 https://www.irs.gov/instructions/i1040s8、irs.gov CTC ページ | 本文と整合 |
| 3人以上の代替計算 | 非対応と明記（line 16b が $5,100 以上で適用） | 2026 Schedule 8812 | 明記あり、可 |
- calc.js の「税額が先に吸収→残りが還付分」は line 14（Credit Limit Worksheet A）→ line 16a = line 12 − line 14 に対応。

## 2. テスト
| # | 入力 | 手計算 | ツール | 一致 |
|---|---|---|---|---|
| 1 | 単身 MAGI 90,000 子2 | 4,400、減額0 | 同じ | ○ |
| 2 | MAGI 200,000／200,001／201,000／201,001（子1） | 2,200／2,150／2,150／2,100、MFJ 400,000/400,001 も | 同じ | ○ |
| 3 | 子1 MAGI 242,999／243,000／243,001／244,000 | 50／50／0／0 | 同じ | ○ |
| 4 | MFJ 410,000、子2＋その他1、税3,000 | 4,900−500=4,400、税3,000、還付1,400（本文の例） | 同じ | ○ |
| 5 | 稼得10,000、子1、税なし | min(2,200,1,700,1,125)=1,125 | 同じ | ○ |
| 6 | 稼得2,500／2,501、子3 稼得100,000 | 0／0.15／上限5,100 | 同じ | ○ |
| 7 | その他の扶養2人、税が十分 | 1,000・還付0、子3 税10,000→還付0 | 同じ | ○ |
| 8 | 空MAGI、小数・負・51人、0人 | 無効／無効／credit 0 | 同じ | ○ |

## 3. 指摘事項（ツール本体は未編集）
- 任意A：body.html 439行と FAQ は SSN を単に「valid SSN」としているが、IRS は「就労可能（valid for employment）で期限までに発行」と説明。1文足すと正確。
- 本文の「estimate, not tax advice」、draft であること、上限値（upper bound）、非対応ケース（3人以上代替・プエルトリコ・Form 2555）を明記。断定・誇大なし。表なし。
- ビルド（PREVIEW）：エラー0（out-vt2 削除済み）。

## 修正対応（2026-12-06 社長）
- 任意提案：SSN は就労可能なものである旨を追記。
