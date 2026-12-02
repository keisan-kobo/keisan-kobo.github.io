# 検証：Power Station Runtime Calculator（英語版・米国向け）

- 対象：`src/en/tools/power-station-runtime/`（calc.js / ui.js / body.html / meta.json）。計算本体は日本語版 `src/tools/portable-power-capacity/calc.js` を再利用
- 確認日：2026-12-02
- 判定：**合格（2026-12-02 修正対応済み。当初は条件つき合格・軽微3点）**

## 1. 確認した式
| 項目 | 式 | 判定 |
|---|---|---|
| 電力量 | Σ(W × h × 台数) × 日数 | 正しい（日本語版と同一関数） |
| 必要容量 | 電力量 ÷ 使用可能割合（既定 0.85） | 正しい。表示は ceilWh で浮動小数点誤差対策済み |
| ピーク W | Σ(W × 台数)（日数に依存しない） | 正しい |
| 使用時間 | 容量 × 割合 ÷ W | 正しい |
| アンペア | W ÷ 120（抵抗負荷の近似） | 正しい。米国の 120V 家庭用コンセントと一致 |
| 冷蔵庫換算（FAQ） | 年間 kWh × 1000 ÷ 8,760。400kWh → 45.7W（FAQ は「約46W」） | 正しい |

## 2. 根拠の確認
- 使用可能割合 85%：
  - Anker SOLIX（https://www.ankersolix.com/ca/blogs/portable-power-station/portable-power-station-calculator）：「0.85 は電力変換の標準的な効率係数」、FAQ に「0.85 で割る」と記載。**確認できた**。ただし URL は `/ca/`（カナダ向け）ページ。米国向けページ（/us/）に差し替えられるなら差し替えが望ましい（軽微）。
  - EcoFlow US（https://www.ecoflow.com/us/blog/how-long-will-a-3000-watt-solar-generator-run）：式は 容量 × インバーター効率 ÷ 負荷。「保守的な見積もりには 0.85」、インバーター損失は通常 10〜20% と記載。**確認できた**。
  - 本文の「Anker and EcoFlow both use 85% in their runtime examples」「80 to 85% is a common planning range」は上記と矛盾しない。ただし EcoFlow は「保守的な値として 0.85」と述べており、「標準」ではない。現状の言い回しで問題なし。
- 家電の消費電力：DOE（energy.gov/energysaver/estimating-appliance-and-home-electronic-energy-use）は式と「銘板で確認」の方法のみで、個別の W 表は取得できず。補助として TCNJ の一覧（電気毛布 単人用 60W／二人用 100W、窓用ファン 55〜250W）を参照。Anker のカナダ向け表は冷蔵庫 150W（稼働中）、電気ケトル 1,500〜3,000W。

## 3. プリセットの妥当性（米国 120V、"typical" として）
| 家電 | 値 | 評価 |
|---|---|---|
| スマホ充電 15W×2h | 妥当 | OK |
| ノート PC 60W×3h | 妥当（65W 級アダプターの高め） | OK |
| LED 10W×5h | 妥当 | OK |
| 箱型扇風機（弱）50W×8h | 弱運転の実測は 30〜50W が多い。窓用ファン 55〜250W の下端付近 | OK（やや高めで安全側） |
| 電気毛布（クイーン・中）100W×8h | 二人用の上限値が 100W。中設定の平均はこれより低い | OK（高めで安全側）。"medium" なら 60〜80W の可能性あり |
| 冷蔵庫（平均）60W×24h | 1,440Wh/日 ≒ 年 526kWh。現行の標準的な冷蔵庫（350〜450kWh/年 ≒ 40〜50W）より高め。**本文の FAQ 例（400kWh→46W）と食い違う** | **要注意（指摘 A）** |
| テレビ 50 型 LED 80W×3h | 妥当（60〜100W） | OK |
| Wi-Fi ルーター 12W×24h | 妥当 | OK |
| CPAP（加湿器あり）50W×8h | ASD 機器は加湿器ありで 30〜60W 前後だが、今回**公式資料で確認できず**（機種差が大きい） | 未確認。本文の注意書き（機器メーカーの指示に従う）あり |
| 電気ケトル 1500W×0.1h(6分) | 米国の一般的な最大 1500W（12.5A）。沸騰 1L 前後で妥当 | OK |
| 電子レンジ 1100W×0.2h(12分) | 入力 1000〜1500W の中位、12 分で妥当 | OK |
| ヘアドライヤー 1500W×0.15h(9分) | 15A 回路の上限値。妥当 | OK |

## 4. テスト（tests/en-power-station-runtime.test.mjs、12 件すべて合格）
既存 4 件に検証担当が 8 件追記。実行：`node --test tests/en-power-station-runtime.test.mjs`
| # | 入力 | 手計算 | ツール結果 | 一致 |
|---|---|---|---|---|
| 1 | 100W×8h、85%、1日 | 800 / 941.18 / 100W | 同じ | ○ |
| 2 | ケトル 1500W×0.1h×2台、3日、85% | 900Wh / 1058.82Wh / 3000W | 同じ | ○ |
| 3 | 台数空欄 60W×3h、100% | 180Wh（台数 1 扱い） | 同じ | ○ |
| 4 | W・h が空欄の行のみ | valid:false | 同じ | ○ |
| 5 | 0W×5h | valid:true、0Wh（UI は案内文を表示） | 同じ | ○ |
| 6 | 効率 0 / 1.01 / NaN / -0.5、日数 0 / NaN | valid:false | 同じ | ○ |
| 7 | 極端値 1e6W×24h×1000日 | 2.4e10Wh、有限値 | 同じ | ○ |
| 8 | runtime：300Wh,40W,100% / 500Wh,1500W,85% | 7.5h / 0.2833h | 同じ | ○ |
| 9 | runtime：0W、0Wh | NaN（行は非表示） | 同じ | ○ |
| 10 | sizeClass 境界 300/500/700/1100/2200 とその直上 | 境界は「以下」 | 同じ | ○ |
| 11 | amps：0W、1800W、volts=0 | 0 / 15A / NaN | 同じ | ○ |
| 12 | ceilWh(21÷0.7)、400kWh/年÷8760 | 30 / 45.66W | 同じ | ○ |

## 5. 英語・文章
- 式（body.html 38 行）と例（100W×8h=800Wh→約941Wh）は計算と一致。誇大表現なし。「estimates」「typical values」と明記され、断定は避けられている。
- 日本の事情の混入なし（円・日本の家電名・電圧 100V なし。EnergyGuide ラベルは米国のもの）。
- CPAP は医療機器として「メーカーの指示に従い、この見積もりだけに頼らない」と注意あり。適切。
- 英語は自然。軽微：formula 内の乗算記号が "x"（可読性は問題なし）。
- Amazon：meta.json に `amazon` 3 件があるが、英語版のビルド出力には Amazon リンクも開示文も出ていない（現状は表示なし。将来表示するときは「アフィリエイト開示」を英語で付けること）。

## 6. hreflang・ビルド確認（`OUT=out-g PREVIEW=en/power-station-runtime node scripts/build.mjs`）
- build OK（ツール 20 本／英語ツール 1 本）。
- 英語ページ：`<html lang="en">`、canonical は `/en/tools/power-station-runtime/`、hreflang ja → `/tools/portable-power-capacity/`、en → 自身、x-default → 日本語版。
- 日本語ページ側にも対応する hreflang en / ja / x-default あり。**相互参照 OK**。
- 出力 calc.js の import（`../../../tools/portable-power-capacity/calc.js`）は out-g 内で解決する位置にある。英語 UI（Watts / Hours/day / Qty / 結果欄）に日本語の残りなし（言語切替の「日本語」リンクのみ）。

## 7. 指摘事項（ツール本体は未編集）
- **A（要修正・軽微）`src/en/tools/power-station-runtime/calc.js` 19 行 冷蔵庫プリセット 60W**：FAQ 例（meta.json 22 行、400kWh/年→約46W）と食い違う。現行機の目安に合わせ **45〜50W** にするか、「Refrigerator (average draw, older units higher)」と注記する。
- **B（軽微）meta.json 25 行 Anker の URL**：`/ca/`（カナダ向け）。米国向け `/us/` に差し替え可能なら差し替え。
- **C（任意）calc.js 18 行 電気毛布 100W**：二人用の最大値寄り。中設定の平均は 60〜80W の可能性。「medium」と書くなら 80W 前後でもよい（現状も安全側で誤りではない）。
- CPAP 50W は公式資料で確認できていない。ラベル・マニュアルで上書きする前提の文言はあるので、そのままでも可。

## 修正対応
（社長が対応後に追記）

## 修正対応（2026-12-02 社長）
- 指摘A：冷蔵庫プリセットを 60W → 50W（年約 438kWh 相当）に変更し、FAQ の例（400kWh/年→約46W）と整合。
- 指摘B：Anker の /ca/ URL は、本文の 0.85 を検証時に確認できたページのため維持（米国向け URL は本文が JS 描画で取得確認できなかった）。
- 指摘C：電気毛布の名称から "medium" を外し "Electric blanket (queen)" 100W（安全側の目安）とした。
- 判定：**合格**
