# 検証：英語版 Watts to Amps Calculator

- 対象：`src/en/tools/watts-amps/`（calc.js / ui.js / body.html / meta.json）。換算は日本語版 `src/tools/watt-ampere/calc.js` を再利用
- 確認日：2026-12-03
- 判定：**合格（2026-12-03 指摘を修正対応済み）**
- テスト：`tests/en-watts-amps.test.mjs` 8件すべて合格（日本語版 `tests/watt-ampere.test.mjs` と合わせ、4ファイル合計 34件）

## 1. 確認した式
| 項目 | 式 | 判定 |
|---|---|---|
| W↔A・VA・kW | 日本語版と共通（`tests/watt-ampere.test.mjs` で検証済み） | 正しい |
| DC | ui.js 15・23 行：DC プリセット（12/24/48V）選択時は力率 1 固定、力率欄を隠す。任意電圧を入れたときは AC 扱いで力率を適用（body 9 行の hint に明記） | 正しい |
| ブレーカー定格 W | 定格 A × V（15A×120V＝1800W、20A×120V＝2400W） | 正しい |
| 80% | contA ＝ 定格×0.8（15A→12A＝1440W、20A→16A＝1920W） | 正しい |
| 判定 | 負荷 A ≤ 80% なら ok、80% 超〜100% なら caution、100% 超なら over（誤差 1e-9 の許容）。ちょうど 12A は ok、15A は caution | 妥当 |
| DC では | ブレーカーチェックを出さない（ui.js 36 行 `!dc`） | 妥当 |

## 2. 80% ルールの根拠（2026-12-03）
| 資料 | 確認結果 |
|---|---|
| ECM「Sizing a Circuit Breaker」（200、本文取得） | 「OCPD size = 100% of noncontinuous load + 125% of continuous load」「80% is the inverse of 125%」「the NEC defines a continuous load as a load where the maximum current is expected to continue for three hours or more」を確認。meta の note と**一致**。記事は古く、本文の節番号は旧版（記事内に「NEC Sec. 384-16(c)」等）。meta でも「older NEC section numbers」と明記済み |
| NIST S 7101.62（200、PDF 取得） | 153〜154 行目に「load on permanently-installed electrical outlets shall not exceed 16 amperes (1920 Watts) for 20-amp circuits or 12 amperes (1440 Watts) for 15-amp circuits」を確認。「職場の規則であり住宅の規定ではない」と note に書いてあり適切 |
| NEC 210.20(A)（検索で確認。NFPA 原文は無料閲覧が制限され未取得） | 「連続負荷を含む分岐回路では、過電流保護装置の定格は非連続負荷＋連続負荷の 125% 以上」「連続負荷＝最大電流が 3 時間以上続くと見込まれる負荷」。15A 回路の 12A はちょうど 80%。導体側は 210.19(A)(1) が同じ 125%。公的原文は取れていないが、業界誌（ECM）の記事と整合 |
| Fluke（200、本文取得） | 「Power Factor (PF) is the ratio of working power, measured in kilowatts (kW), to apparent power, measured in kilovolt amperes (kVA)」「kVA = V x A」を確認。FAQ の言い換えと**一致** |

結論：「連続負荷（3 時間以上）は定格の 80%、15A で 12A＝1440W」は NEC の 125% ルールの裏返しとして成り立つ。body 40 行も「NEC の 125% ルールに由来」「短時間の上限ではない」「現地の規定の代わりにならない」と書いてあり、"estimate / local code takes precedence" の表現（ui.js 45 行「Estimates only. The nameplate on the device and your local code decide.」、body 47 行）も適切。

## 3. テスト表
| # | 入力 | 手計算 | ツール結果 | 一致 |
|---|---|---|---|---|
| 1 | 1500W、120V／240V、力率1 | 12.5A／6.25A | 同じ | ○ |
| 2 | 1000W、120V、力率0.8。120W・12V | 1000÷96＝10.4167A、1250VA。10A | 同じ | ○ |
| 3 | ブレーカー 15A／20A、120V | 1800W・12A・1440W／2400W・16A・1920W | 同じ | ○ |
| 4 | 15A 回路の負荷：11.99／12／12.0001／15／15.01A、1440W・1500W・1800.5W | ok／ok／caution／caution／over、12A・12.5A・15.004A→ok・caution・over | 同じ | ○ |
| 5 | 比率 12.5÷15、16÷20 | 0.8333…、0.8（ok） | 同じ | ○ |
| 6 | 不正：負荷 0・負・NaN・Infinity、ブレーカー 0・NaN、電圧 0・負・NaN | ok:false | 同じ | ○ |
| 7 | プリセット | 120/240 AC、12/24/48 DC。ブレーカー候補 15/20/30/40/50 | 同じ | ○ |
| 8 | 1e9W・120V、0W、空欄、208V・10A | 約 8.33e6A、エラー、エラー、2080W | 同じ | ○ |

実行：`node --test tests/en-watts-amps.test.mjs`

## 4. ページ文言・出力の確認
- 本文の例（12.5A／6.25A、10.4A・1250VA、10A）は手計算と一致。meta・FAQ の 1800W／2400W／1440W／1920W も一致。
- hreflang：en ページに ja（`/tools/watt-ampere/`）／en／x-default が出力され、日本語ページ側からも英語版へ張られている。Amazon アソシエイト開示（Amazon Associates）あり。自然な英語で、ブランド名は出典の名前（Fluke、NIST、ECM）のみ。
- sources 3 件はすべて 200。

## 5. 指摘事項（ツール本体は未編集）
- **1（推奨）ui.js 41 行の caution 文言**：「too close for anything that runs 3 hours or more」は断定が強い（100% 定格の遮断器・機器もある）。「may be too close for a load that runs 3 hours or more」程度に。
- **2（任意）根拠の追記**：body.html 40 行に条文番号（NEC 210.20(A)、導体は 210.19(A)(1)）と「採用版は地域で異なる」を一言添えると、検索読者の信頼が上がる。meta の sources に、新しい版の解説記事（検索で出た ECM の「NEC: Branch-Circuit Overcurrent Protection」など。本文は未取得）を追加する候補。現在の ECM 記事は 1996 年のもの。
- **3（任意）15A 回路の 12A 目安**：コンセントに挿す機器（コード接続）の上限は別条文（210.23 など）にも関わるため、body 46 行の「The breaker is only one part of the limit」の一文でカバーされている。追加の対応は不要。

## 6. まとめ
式・境界・不正入力は手計算と一致。80% ルールは NEC の 125% ルールの裏返しとして業界誌と NIST の規定で裏付けられ、「目安」「現地規定が優先」の書き方も適切。

## 修正対応（2026-12-03 社長）
- 指摘3：「may be too close」に弱めた。指摘4：NEC 210.20(A) を本文に追記。
