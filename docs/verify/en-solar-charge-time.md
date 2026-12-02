# 検証：英語版 Solar Panel Charge Time Calculator

- 対象：`src/en/tools/solar-charge-time/`（calc.js / ui.js / body.html / meta.json）。計算は日本語版 `src/tools/solar-charge-time/calc.js` を再利用（日本版の検証は `solar-charge-time.md`）
- 確認日：2026-12-02
- 判定：**合格（2026-12-02 修正対応済み。当初は条件つき合格）**

## 1. 確認した式
| 項目 | 式 | 判定 |
|---|---|---|
| パネル出力 | 定格W × 枚数 × 損失0.8 × 天気 × 角度 | 正しい |
| 入力上限 | min(出力, 上限) | 正しい |
| 充電時間 | 充電量 ÷ 電力。天気込み | 正しい |
| 1日の発電量・日数 | ui.js で天気を除いた係数（損失×角度）× PSH | **二重計上なし**。PSH は雲込みの年平均、天気はかけない。ui.js の注記と body の式も一致 |
| 角度 0.7 と PSH | 地域値は「緯度に合わせて傾けた南向き」の値。角度が悪いときだけ 0.7 を掛ける | 二重計上なし（下記 §2） |

## 2. 地域別ピーク日射時間の裏付け（PVWatts v8 API、tilt=緯度・南向き・losses=0、`solrad_annual` kWh/m²/日、2026-12-02 取得）
Phoenix 6.57 / Albuquerque 6.48 / Atlanta 5.09 / Houston 5.15 / Chicago 4.46 / Minneapolis 4.66 / Boston 4.71 / Seattle 3.83

| 地域（ツール値） | PVWatts | 判定 |
|---|---|---|
| Southwest 6 h | 6.5〜6.6 | 過大でない（約8%低い、安全側） |
| Southeast and Texas 5 h | 5.1〜5.2 | 一致 |
| Midwest and Great Lakes 4 h | 4.5〜4.7 | 約10%低い（安全側） |
| Northeast 4 h | 4.7 | 約15%低い（安全側）。4.5 にしてもよい |
| Pacific Northwest 3.5 h | 3.8（Seattle） | 約9%低い（安全側） |

全地域が公式値以下で過大ではない。calc.js 18〜20行のコメントと body.html 54行で「official table ではない・PVWatts で確認を」と明記済み。Bluetti の記述（Phoenix 約6.5、Chicago 約4.0、Seattle 約3.5、Sun Belt 6+、Texas/Florida 4.5–5.5、Pacific Northwest・Great Lakes は4未満）も原文で一致。ただし Bluetti は「Great Lakes は4未満」と書くため body の "Midwest 4 h" は妥当。
- 係数の原文確認（Bluetti ページ）：「Account for ~20% system losses… × 0.8」、「cloudy…10–30% of full sun」、「wrong way or lying flat can lose 20–40%」→ 本文・FAQ・ラベルと一致。PVWatts の solrad は損失を含まない日射量なので、0.8 を別に掛ける設計は適切。

## 3. テスト（tests/en-solar-charge-time.test.mjs、既存4件＋追記7件＝全11件、全通過）
| # | 入力 | 手計算 | ツール結果 | 一致 |
|---|---|---|---|---|
| 1 | 100W×2、0.8×0.2、500Wh を20→80% | 32W、300Wh、9.375h | 同じ | ○ |
| 2 | 200W、角度0.7、PSH4 | 112W、448Wh/日（天気なし） | 同じ | ○ |
| 3 | 100→100%、0Wh、逆順80→20% | 0Wh、0h、0日、正の値にならない | 同じ | ○ |
| 4 | 上限500W（超過なし）、3枚で上限300W | 160W・limited=false、480→300W・無駄180W | 同じ | ○ |
| 5 | PSH 0・NaN | 日量・日数は有限でない | 同じ | ○ |
| 6 | REGIONS ≦ PVWatts 値 | 全5地域 | 同じ | ○ |
| 7 | 10kW アレイ・上限100W、1Wパネル | 100W・10h、1250h | 同じ | ○ |

## 4. 指摘事項（ツール本体は未編集）
- **A（要修正）英語の「loss factor 80%」が逆に読める**：body.html 12行 label「System loss factor (heat, wiring, conversion)」、53行「80% loss factor」、61行「enter a lower loss factor」、ui.js のエラー文「a loss factor of 1 to 100%」。英語の "loss factor 80%" は「80% を失う」と読まれやすい（実際は80%が残る）。「System efficiency after losses (heat, wiring, conversion)」とし、hint「80% (0.8) is a common planning figure, i.e. about 20% lost」、61行「enter a lower efficiency」に。meta.json の FAQ（0.8 factor, about 20% loss）は正しい。
- **B（要修正・軽微）meta.json sources 3件目の名称**：「NLR: Solar Resource Data (NSRDB)」だが URL（nlr.gov/grid/solar-resource/renewable-resource-data.html）は NSRDB ではなく古い観測ネットワークの一覧（本文に NSRDB の記載なし）。名称を「NLR: Renewable Resource Data」とするか、NSRDB ビューアー（https://nsrdb.nlr.gov/）が確認できる URL に差し替える。
- **C（任意）calc.js 18〜19行コメント**：「PVWatts-based calculators」は出典として曖昧。上の PVWatts 取得値（tilt=緯度、年平均）を直接出典にできる。ページにも「地域値は緯度に合わせた角度・南向きの年平均。冬は低く夏は高い」を1文足すと、角度 0.7 との関係が明確。
- **D（任意）PVWatts を直接の出典に**：source 2 の note に「solar resource value (kWh/m²/day) at an address equals peak sun hours」を足すと、ユーザーが自分の住所の PSH を調べやすい。
- 日本の事情の混入なし（calc.js コメントの "Japanese tool" のみ）。hreflang ja↔en 相互、x-default は日本語版、lang=en、canonical 正しい（out-i で確認）。
- 英語は自然。「Estimates」「not an official table」の表明あり、過大・断定なし。

## 5. 修正対応
（社長の修正後に追記）

## 修正対応（2026-12-02 社長）
- A：「loss factor」を「System efficiency」に統一（body.html 12・52・53・61行、ui.js 34行）。B：NSRDB を名乗る出典名を「NLR: Renewable Resource Data」に変更。D：地域値は PVWatts の年平均（緯度傾斜・南向き）より低め、の一文を追加。C（任意）：コメントへの PVWatts 取得値の記載は見送り。
