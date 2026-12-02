# 検証：英語版 UPS Runtime Calculator

- 対象：`src/en/tools/ups-runtime/`（calc.js / ui.js / body.html / meta.json）。計算は日本語版 `src/tools/ups-runtime/calc.js` を再利用（en 側は formatMinutes と文言のみ）
- 確認日：2026-12-02
- 判定：**合格（2026-12-02 指摘を修正対応済み）**

## 1. 確認した式
| 項目 | 式 | 判定 |
|---|---|---|
| 定格 W | VA × 力率（力率は 0 超〜1 以下、範囲外は NaN） | 正しい |
| 容量 Wh | Wh 直接入力を優先、なければ V × Ah × 個数（個数 0 以下は 1 扱い） | 正しい |
| ランタイム | 分 = Wh × usable × efficiency × condition ÷ 負荷W × 60（既定 0.8 / 0.85 / 1） | 正しい。各係数は hint で「rough placeholder」、結果は "About"、メモに "estimate" と明記 |
| 過負荷 | 負荷 > 定格W で警告。ちょうど等しいときは警告なし。80% 以上は「余裕を」の注意 | 正しい |
| 逆算 | 必要 Wh = 負荷 × 分/60 ÷ (usable × eff × cond)。往復一致（108Wh→44.064分→108Wh） | 正しい。表示は切り上げ（安全側） |

## 2. 出典（本文を確認）
| 資料 | 結果 |
|---|---|
| APC blog.se.com「Watts vs VA」 | 200（ブラウザ UA。素の curl は 403）。「VA rating always being equal to or larger than the watt rating」「ratio of watts to VA is the Power Factor」を確認。note と一致。同記事は「watt も VA も超えてはならない」とも書く |
| CyberPower Runtime Recommendations | 200。「load level should not exceed 80%…multiply the total load by 125%」を確認。note・FAQ・本文と一致 |
| CyberPower runtimes tool | 200。機種ごとの runtime（W と分）を出すツール。note と一致 |
| CyberPower CP1000AVRLCD 製品ページ（sources 外） | 200。**1000 VA / 600 W** を確認。「CyberPower の 1000VA モデルは 600W」は事実だが、sources の2ページには載っていない |

## 3. テスト（tests/en-ups-runtime.test.mjs、既存6件＋追記7件＝全13件、全通過）
| # | 入力 | 手計算 | ツール結果 | 一致 |
|---|---|---|---|---|
| 1 | 0・空欄・範囲外（VA 0、負荷 0、usable 0、eff 1.01、Wh NaN） | すべて NaN / ok:false | 同じ | ○ |
| 2 | 負荷 450 / 定格 450、450.01、360 | 警告なし・比 1／警告／比 0.8 | 同じ | ○ |
| 3 | 1500VA×0.9、750VA×1、PF 0 | 1350、750、NaN | 同じ | ○ |
| 4 | 12V×9Ah×2、個数 0、12V×7Ah×3 | 216、108、252 | 同じ | ○ |
| 5 | 全係数 1・1000Wh・1W | 60000 分、極小負荷でも有限 | 同じ | ○ |
| 6 | 往復（108Wh・100W） | 108Wh | 108 | ○ |
| 7 | formatMinutes(0 / 59.9 / -1) | 0 sec / 1 h 0 min / — | 同じ | ○ |

## 4. 英語・内容の確認
- 英語は自然。日本語混入なし（日本語版リンクのみ）。"placeholder" "rough" と断り、誇大なし。
- 日本の事情（100V、PSE 等）の混入なし。

## 5. 指摘事項（ツール本体は未編集）
- **A（要修正）「CyberPower lists a 1000 VA model at 600 W」の根拠が sources に無い**：meta.json 22行（FAQ）と body.html 54行。事実は製品ページで確認できる（CP1000AVRLCD = 1000 VA / 600 W）ので削除は不要だが、(1) sources に `{ "name": "CyberPower CP1000AVRLCD specifications", "url": "https://www.cyberpowersystems.com/product/ups/intelligent-lcd/cp1000avrlcd/", "note": "listed at 1000 VA / 600 W" }` を追加し、(2) 文を「CyberPower's CP1000AVRLCD is listed at 1000 VA / 600 W」と機種名つきにする。「many 1000 VA models are rated…」のような一般化はこの1件では根拠が足りないので避ける。
- **B（任意）body.html 9行 hint「Many small UPS units are about 0.6」**：APC は新しい機種で 0.9 以上とも書いており、「many」は断定ぎみ。「Some consumer models are about 0.6 (for example, the 1000 VA / 600 W CP1000AVRLCD)」に。
- **C（任意）body.html 54行**：APC は「W と VA の両方を超えてはならない」と書く。ツールは W だけ判定するので、「Also keep the load within the VA rating」の一言があるとよい。
- hreflang：ja↔en 相互、x-default は日本語版、canonical・`<html lang="en">` 正しい（out-m で確認）。

## 修正対応（2026-12-02 社長）
- 要修正A：出典のない「CyberPower lists a 1000 VA model at 600 W」を、機種名を出さない一般的な注意（W と VA の両方を確認し、どちらも超えない）に置き換え（社長の環境から製品ページを確認できなかったため、出典なしの機種名は残さない判断）。任意B：力率のヒントを「Some consumer models are about 0.6; newer ones can be 0.9 or higher.」に弱めた。
