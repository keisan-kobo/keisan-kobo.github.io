# 検証：英語版 Battery Runtime Calculator

- 対象：`src/en/tools/battery-runtime/`（calc.js / ui.js / body.html / meta.json）。日本語版なし（hreflang なしが正）
- 確認日：2026-12-03
- 判定：**合格（2026-12-03 指摘を修正対応済み）**

## 1. 確認した式と根拠
| 項目 | 式 | 判定 |
|---|---|---|
| 定格エネルギー | Wh = V × Ah × 並列数（calc.js 16〜20行） | 正しい |
| 稼働時間 | Wh × usable ÷ 電池が出す W（45〜48行）。AC は負荷 ÷ 効率、DC-W はそのまま、DC-A は A × V | 正しい |
| 必要 Ah | W × h ÷ (V × usable)（51〜54行） | 正しい（runtime と往復一致を確認） |
| usable 50% / 80% | Victron 原文を取得：「200 Ah lead-acid ... only about 50% usable capacity in deep-cycle applications」「Lithium batteries, particularly LiFePO4, offer 80-100% usable capacity」。https://www.victronenergy.com/knowledge-articles/2015/3/30/batteries-lithium-ion-vs-agm | 出典と一致。LiFePO4 に下限の 80% を使うのは安全側で妥当 |
| 追加根拠（任意） | Battery University BU-804（鉛：深い放電を避ける）https://batteryuniversity.com/article/bu-804-how-to-prolong-lead-acid-batteries 、BU-808（リチウムの DoD と寿命）。どちらも「深放電を避けるほど長持ち」を支持するが「50%」そのものを定めてはいない。ページ内容の全文は未確認（検索結果の要約のみ） | 本文は「planning figure」「datasheet が先」と書いており妥当 |
| 85% | Anker / EcoFlow の例（power-station-runtime で検証済みの出典を流用） | 一致 |
| 直列・並列 | 並列＝Ah が足し算、直列＝電圧を上げて台数欄は1のまま（body.html 9行） | 正しい（2直×100Ah＝24V 100Ah） |
| 例「12V 100Ah」 | 1,200Wh、50%→600Wh、AC 100W→117.6W→5.1h、LiFePO4 960Wh→8.2h（body 50行）。FAQ は DC 想定で 6h／9.6h | すべて正しい。AC 例と DC 例の前提の違いは FAQ に「inverter makes both a little shorter」と明記 |
| 「12V で 1,000W は 80A 超」 | 1000/12 = 83.3A | 正しい |

## 2. テスト（tests/en-battery-runtime.test.mjs、既存7件＋追記7件、全通過）
| # | 入力 | 手計算 | ツール結果 | 一致 |
|---|---|---|---|---|
| 1 | 24V 200Ah×2 並列、LiFePO4 80%、480W DC | 9600Wh、7680Wh、16h | 同じ | ○ |
| 2 | 5A DC・12V、12V100Ah 鉛 | 60W、600/60 = 10h。電圧なしは不可 | 同じ | ○ |
| 3 | AC 1000W 効率100%／0／NaN／不明 kind | 1000W／不可／不可／不可 | 同じ | ○ |
| 4 | AC 100W、8h、12V、50% | 117.647×8÷6 = 156.86Ah | 156.8627 | ○ |
| 5 | 並列数 空欄／0／0.5／2.9 | 1／NaN／NaN／2（切り捨て） | 同じ | ○ |
| 6 | 1Wh・1W、usable 100%、巨大バンク・0.001W | 1h、12h、有限 | 同じ | ○ |
| 7 | formatHours 0／1／9.6／-1 | 0 min／1 h 0 min／9 h 36 min／— | 同じ | ○ |

## 3. 指摘事項（ツール本体は未編集）
- **A（軽微・要修正）ui.js 38行**：並列数に 2.5 を入れると calc は 2 に切り捨て（Wh は2台分）なのに、表示は `x 2.5`。`fmt(Math.floor(count))` で表示するか、非整数を入力エラーにする。
- **B（任意）sources**：usable の根拠が Victron（メーカー記事）のみ。Battery University BU-804 を追加すると中立性が増す。
- **C（任意）body.html 59行**：「1,000 W is over 80 A」は電池側電流。AC なら効率で約98A になる。「over」なので誤りではない。
- **D（任意）related**：`watts-amps` は publishedEn 未登録のため現状は表示されない（ビルドが自動で除外）。公開時に publishedEn へ追加すればリンクが出る。
- 英語は自然。「estimates」「planning figure」「Add a margin」で断定なし。ブランド名（Victron Energy, Anker SOLIX, EcoFlow, LiFePO4）正しい。
- sources 3件すべて HTTP 200。Amazon 開示文あり。ja なし：canonical のみ、hreflang なしで正常（out-t で確認）。sitemap 掲載あり。
- Gumroad「power」枠（Power Station Runtime Planner $7）：容量と稼働時間の計画シートで、gumroadText と一致。妥当。

## 修正対応（2026-12-03 社長）
- 指摘2：並列数の表示を計算と同じく切り捨て後の整数に修正。任意（Battery University の追加）は全文未確認のため見送り。
