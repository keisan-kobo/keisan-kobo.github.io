# 検証：英語版 Solar Panel Size Calculator

- 対象：`src/en/tools/solar-panel-size/`。係数 `combinedCoef` は日本語版 `src/tools/solar-charge-time/calc.js`、地域 PSH は `src/en/tools/solar-charge-time/calc.js` を共用
- 確認日：2026-12-03
- 判定：**合格（2026-12-03 指摘を修正対応済み）**

## 1. 確認した式と根拠
| 項目 | 式 | 判定 |
|---|---|---|
| パネル W | 日 Wh ÷ (PSH × 効率)（calc.js 26〜30行） | 正しい。効率は 0〜1 のみ、PSH ≦ 0 は NaN |
| 枚数 | ceil(必要W ÷ 1枚W − 1e-9) | 正しい（ちょうど割り切れる場合に +1 しない） |
| バッテリー Wh | 日 Wh × 自立日数 ÷ usable（49〜52行）。Ah＝Wh÷V | 正しい |
| 係数 0.8 | BLUETTI 原文「~20% system losses … × 0.8」（solar-charge-time で確認済み）。PVWatts の日射量は損失を含まないため別に掛けて二重計上なし | 妥当 |
| 地域 PSH | 既存 solar-charge-time の REGIONS と同一（6/5/4/4/3.5）。PVWatts（tilt=緯度・南向き・年平均）で全地域が公式値以下（安全側）。`en-solar-charge-time.md` §2 参照 | 過大でない |
| usable | Victron 原文で一致（battery-runtime と同じ） | 一致 |
| 例 | 1,000/(4×0.8)=312.5W→200W×2。1,000×2/0.5=4,000Wh→333Ah@12V（body 52行、FAQ の「約313W」も正） | 正しい |

「about 20% lost」表記：body.html 16行の hint は「80% (0.8) is a common planning figure, about 20% lost」で、入力欄は efficiency（残る割合）なので誤読なし。solar-charge-time で直した loss factor 問題は再発していない。ui.js も「h x 0.8」で一貫。

## 2. テスト（tests/en-solar-panel-size.test.mjs、既存6件＋追記6件、全通過）
| # | 入力 | 手計算 | ツール結果 | 一致 |
|---|---|---|---|---|
| 1 | 500Wh、PSH5、0.8 | 125W。100W×2、200W×1、400W×1 | 同じ | ○ |
| 2 | 1600Wh、PSH4、0.8 | 500W。100W×5、200W×3（2.5→3）、400W×2（1.25→2） | 同じ | ○ |
| 3 | 1000Wh、PSH4、効率100%／50% | 250W／500W | 同じ | ○ |
| 4 | 50W×24h、0h、24.5h、空欄 | 1200Wh、NaN、NaN、NaN | 同じ | ○ |
| 5 | LiFePO4 1000Wh×3日÷0.8、24V、0日、usable 1.01 | 3750Wh、156.25Ah、NaN、NaN | 同じ | ○ |
| 6 | 1Wh・PSH0.1、1e6Wh | 12.5W→1枚、有限 | 同じ | ○ |

## 3. 指摘事項（ツール本体は未編集）
- **A（軽微）body.html 16行 hint**：「For AC loads through an inverter, consider a lower number such as 70%」は妥当だが、日 Wh を「機器側の消費量」で入れる前提が書かれていない。「Daily energy = what your devices use; lower the efficiency to cover inverter loss」の一文を足すと誤解が減る。
- **B（任意）ui.js 4行／body.html 14行**：地域の選択肢は年平均値。ラベルか hint に「yearly average」を添えると、冬の PSH を使う注意（13行 hint）とつながる。
- **C（任意）自立日数**：電池容量は日 Wh×日数÷usable のみで、曇天後にパネルが再充電する分は考慮外。本文は「rough」「starting point」で足りているが、「panels also have to recharge the battery after cloudy days」の一文があってもよい。
- 英語は自然。「estimate」「not an official table」「Use NLR's PVWatts」で断定なし。NLR（旧 NREL）の表記は正しい。
- sources 3件（BLUETTI／PVWatts／Victron）すべて 200。PVWatts の「solar resource (kWh/m2/day)」の説明は solar-charge-time の取得値と整合。
- ja なし：hreflang なし、canonical のみで正常。sitemap 掲載あり。
- Gumroad「power」枠：Power Station Runtime Planner は容量・稼働時間の計画シートで、ソーラー枚数計算は含まない可能性がある。gumroadText は「capacity and runtime … same kind of estimates」で誇大はなく妥当（関連はやや薄い）。

## 修正対応（2026-12-03 社長）
- 指摘3：日 Wh は機器側の消費量で入れる旨を hint に追記。
