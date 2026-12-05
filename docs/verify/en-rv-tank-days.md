# 検証：英語版 RV Tank Days Calculator

- 対象：`src/en/tools/rv-tank-days/`
- 確認日：2026-12-06
- 判定：**合格**

## 1. 確認した式と根拠
| 項目 | 式 | 判定 |
|---|---|---|
| 使用可能量 | タンク容量×使用可能割合（0〜100%） | 正しい |
| 1日量 | 人数×1人1日ガロン | 正しい |
| 日数 | 使用可能量÷1日量。人数や1人量が0・空欄のタンクは除外 | 正しい |
| 最初の限界 | 有効タンクの最小日数（同数なら fresh→gray→black の先頭）。fresh は空、gray/black は満杯と区別して説明 | 正しい |
| 本文の例 | 36/16＝2.25（約2.3日）、31.5/12＝2.625（約2.6日）、fresh が先 | 正しい |
| 「example」の明記 | calc.js のコメント、リード文、body 2か所（hint、末尾段落）、FAQ「They are example inputs, not official figures」、「There is no official per-person figure for RV use」 | 十分 |
| 比較用の値 | EPA WaterSense：標準シャワーヘッド 2.5 gpm、連邦トイレ基準 最大1.6 gal/flush を原文確認 https://www.epa.gov/watersense/showerheads / https://www.epa.gov/watersense/residential-toilets 。「家庭の値、スケール比較用」と明記 | 一致、使い方も妥当 |

## 2. テスト（tests/en-rv-tank-days.test.mjs、7件、全通過）
| # | 入力 | 手計算 | ツール結果 | 一致 |
|---|---|---|---|---|
| 1 | 40/35/30gal、90%、2人、8/6/2 | 2.25／2.625／6.75日、fresh | 同じ | ○ |
| 2 | gray 10gal | 9/12＝0.75日、gray が限界 | 同じ | ○ |
| 3 | fresh の1人量0／全タンク空欄 | gray が限界／ok=false | 同じ | ○ |
| 4 | 使用可能100%／0／1.01／空欄 | 40/16＝2.5日／不可×3 | 同じ | ○ |
| 5 | 人数0・空、容量0・負、1人量負 | すべて不可 | 同じ | ○ |
| 6 | 6人・1000gal／4人 vs 2人／同数 | 20.83日／半分／先頭タンク | 同じ | ○ |
| 7 | formatDays | 2.25→2 days 6 h、2.625→2 days 15 h、1→1 day、0.5→12 h、0→0 h、NaN→— | 同じ | ○ |

## 3. 指摘事項
- なし（必須）。任意：`body.html` の「Showers are usually a big share of fresh and gray water」は出典なしの一般論。「often」程度に弱めるか削除してもよい（誇大とまでは言えない）。
- `table-wrap`：Days per tank の表は `<div class="table-wrap">` に入っている（body 34行）。ビルドエラー0。sources 2件とも 200。

## 修正対応（2026-12-06 社長）
- 指摘なし。
