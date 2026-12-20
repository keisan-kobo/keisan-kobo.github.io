# 検証：英語版 Power Tool Battery Ah to Wh Calculator

- 対象：`src/en/tools/tool-battery-wh/`（calc.js / ui.js / body.html / meta.json）。Wh・ポータブル電源は日本語版 `src/tools/tool-battery-wh/calc.js`、FAA 区分は `src/tools/mah-wh/calc.js` を再利用
- 確認日：2026-12-02
- 判定：**合格（2026-12-02 指摘を修正対応済み）**

## 1. 確認した式
| 項目 | 式 | 判定 |
|---|---|---|
| Wh | V × Ah × 本数（round6）。空欄・0・負・文字・Infinity は NaN。本数が空欄なら 1 | 正しい |
| Wh/lb | Wh ÷ （1本の lb × 本数）。lb は 1本あたり。空欄・0・負は NaN | 正しい（18V×3Ah×2本・1lb → 54） |
| FAA 区分 | ≤100 ok100、≤160 ok160、超 over160。1本あたりで判定 | 正しい（100＝ok100、100.8＝ok160、160＝ok160、160.2＝over160） |
| ポータブル電源 | 取り出し Wh＝Wh×回数÷効率（0〜1）、回数＝容量×効率÷Wh、既定 0.85 | 正しい（90→105.88→表示「106」、500Wh→4.72→「4.7」。本文と一致） |

## 2. 出典（curl で本文確認）
| 資料 | 結果 |
|---|---|
| DeWalt 20V MAX XR（meta の URL） | 200。「Maximum initial battery voltage (measured without a workload) is 20 volts. Nominal voltage is 18.」を確認。本文の言い換えと一致 |
| DeWalt DCB606（meta の URL） | 200。「…is 20, 60, and 120 volts. Nominal voltage is 18, 54, and 108. 120V MAX is based on using 2 DEWALT 60V MAX lithium-ion batteries combined.」を確認 |
| Milwaukee 48-11-1850 | 200。「M18 18-Volt 5.0 Ah Lithium-Ion XC Extended Capacity Battery Pack」を確認。「18 V・5.0 Ah と表示」の記述は裏付けあり（「nominal」とは書いていない。本文も nominal と言い切っていない） |
| FAA PackSafe | 200。予備電池は機内持ち込みのみ／101–160Wh は航空会社の承認で2個まで／多くの航空会社はより厳しい。一致 |
| Anker SOLIX 計算ページ | 200。0.85 の効率係数の記載あり。（CA サイトだが内容に支障なし） |

## 3. テスト（tests/en-tool-battery-wh.test.mjs、既存6件＋追記7件＝全13件、全通過）
| # | 入力 | 手計算 | ツール結果 | 一致 |
|---|---|---|---|---|
| 1 | 18V×5Ah／54V×2Ah／18V×6Ah／108V×1Ah | 90／108／108／108 | 同じ | ○ |
| 2 | 空欄、0、負、"abc"、Infinity、本数0 | NaN。本数空欄は 1 本 | 同じ | ○ |
| 3 | 36V×2.5Ah×2本、3.3V×18Ah | 180、59.4（浮動小数の除去） | 同じ | ○ |
| 4 | 境界：20V×5Ah、18V×5.6、32V×5、18V×8.9、18V×5.5 | ok100、ok160、ok160、over160、ok100 | 同じ | ○ |
| 5 | 1e6V×1e6Ah、1e200×1e200 | 1e12 over160、非有限は無効行 | 同じ | ○ |
| 6 | Wh/lb：0、負、空欄、2本×1lb | NaN、54 | 同じ | ○ |
| 7 | 効率100%／85%×2回／0／1.01／回数0、容量0・Wh0 | 90／211.76／NaN…／1回 | 同じ | ○ |
| 8 | flightCategory(0/NaN/-1)、whToAh 往復 | ok100／""／""、3.3 | 同じ | ○ |

## 4. 英語・内容の確認
- 英語は自然。日本の事情の混入なし。"estimates"、"the battery label has the final say"、"Airlines can be stricter" と断定を避けている。20V MAX＝最大初期電圧20V・公称18V、FLEXVOLT 20/60/120V MAX↔18/54/108V は DeWalt 公式の脚注と一致。他社は「カバーしない」と明記。誇大表現なし。
- 数値例（18×5＝90Wh、6.0Ah＝108Wh、90÷0.85≒106、500×0.85÷90≒4.7）は計算と一致。
- hreflang：ja↔en 相互、x-default は日本語版、canonical・`<html lang="en">` 正しい（out-l で確認）。Amazon リンクは英語ページに出ていない（他の英語ツールと同じ）。

## 5. 指摘事項（ツール本体は未編集）
- **A（修正推奨）calc.js 15〜20行 VOLTAGES の 36 V・108 V 候補**：「36 V (two 18 V packs in series)」「108 V (… sold as 120V MAX)」は2本直列の合成値。これを V に入れて Packs=1 にすると、航空区分が「1本」として合成値で判定される（例：108V×2Ah＝216Wh → "Over 160 Wh (not allowed)"。実際は 108Wh のパック2本）。DeWalt の脚注も「120V MAX は 60V MAX 電池2本の組み合わせ」。ラベルを「108 V (two 54 V packs in series; enter one pack and set Packs to 2)」のようにするか、候補から外し、body.html の 20V MAX/FLEXVOLT 節に「120V MAX is two 60V MAX packs used together」を追記。
- **B（任意）ui.js 61・69行の表示丸め**：Wh を小数1桁で表示するため、境界付近で矛盾して見える（例：18V×5.5557Ah＝100.0026Wh は「100.0 Wh」で区分は "101 to 160 Wh"）。`mah-to-wh` の displayDigits と同様に境界で桁を増やす。
- **C（任意）meta.json sources の Anker**：カナダ版 URL（/ca/）。US 向けなら /us/ 版があれば差し替え。
- 注：meta.json の title/hero にある「M18」は Milwaukee 公式で「18-Volt」と確認済みで問題なし。

## 6. 修正対応
（社長の修正後に追記）

## 修正対応（2026-12-02 社長）
- 電圧候補から 36V（2本直列）と 108V（120V MAX）の合成値を削除（Packs=1 で航空区分が合成値で判定される誤解を防ぐ）。Wh 表示に mah-wh の displayDigits を使い、100/160 の境界で表示と区分が食い違わないようにした。Anker の出典 URL は他ツールと同じく内容確認済みの版を維持。

## 修正対応（2026-12-21 社長・2027年からの100Wh制限）
- 国土交通省 https://www.mlit.go.jp/koku/koku_fr2_000007.html の原文「令和９年１月１日以降、モバイルバッテリーの持込みをワット時定格量100Wh以下に制限する航空会社があります」を確認して反映。JAL・ANA は公式ページの原文が未確認のため「報道による」と明記。
- 境界の点検：100Wh＝100Wh以下、100.1Wh・160Wh＝100Wh超〜160Wh以下、160.1Wh＝160Wh超。いずれも想定どおり。
