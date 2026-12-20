# 検証：英語版 mAh to Wh Calculator and Carry-On Check

- 対象：`src/en/tools/mah-to-wh/`（calc.js / ui.js / body.html / meta.json）。計算は日本語版 `src/tools/mah-wh/calc.js` を再利用（日本版の検証は `mah-wh.md`）
- 確認日：2026-12-02
- 判定：**合格（2026-12-02 修正対応済み。当初は条件つき合格）**

## 1. 確認した式
| 項目 | 式 | 判定 |
|---|---|---|
| mAh→Wh | mAh × V ÷ 1000（既定 3.7V） | 正しい（FAA「電圧×Ah」と同じ） |
| 区分 | ≤100 ok100 / ≤160 ok160 / 超 over160。100・160 ちょうどは下の区分 | 正しい。FAA は 0–100 可、101–160 は承認要、160 超不可。100 超〜101 未満は上の区分に入れる＝安全側 |
| 表示の丸め | displayDigits で境界をまたぐ丸めを回避（27028mAh→100.0036、43244mAh→160.0028） | 正しい（テストで確認） |

## 2. 出典（curl で本文確認）
| 資料 | 結果 |
|---|---|
| FAA PackSafe: Lithium Batteries（https://www.faa.gov/hazmat/packsafe/lithium-batteries） | 200。予備電池・モバイルバッテリーは機内持ち込みのみ／100Wh 以下／承認があれば 101–160Wh を2個まで／100Wh 以下は個数制限なし／端子保護／多くの航空会社はより厳しい。本文・FAQ と一致 |
| FAA Airline Passengers and Batteries（…/airline-passengers-and-batteries） | 200。0–100Wh 可、101–160Wh は航空会社の承認、160Wh 超は禁止。予備電池は預け入れ不可。一致 |
| TSA（…/items/batteries-lithium-ion-and-lithium-metal） | **404（実在しない URL）**。同サイトの https://www.tsa.gov/travel/security-screening/whatcanibring/items/power-banks は 200 で「power banks must be packed in carry-on bags / prohibited in checked luggage」。**要修正** |

## 3. テスト（tests/en-mah-to-wh.test.mjs、既存4件＋追記6件＝全10件、全通過）
| # | 入力 | 手計算 | ツール結果 | 一致 |
|---|---|---|---|---|
| 1 | 10000mAh / 27000mAh（3.7V） | 37 / 99.9Wh | 同じ | ○ |
| 2 | 20000mAh×5V、32000mAh×5V、32001mAh×5V | 100（ok100）、160（ok160）、160.005（over160） | 同じ | ○ |
| 3 | 27028 / 43244mAh（3.7V） | 100.0036 ok160 / 160.0028 over160、表示は3桁以上 | 同じ | ○ |
| 4 | 0、NaN、-1、Infinity | 0Wh は ok100、NaN は NaN、区分は "" | 同じ | ○ |
| 5 | 1e9mAh、160Wh→mAh | 3.7e6Wh over160、43243.243mAh | 同じ | ○ |
| 6 | 往復（12345mAh・3.85V）、5V と 3.7V の比 | 元に戻る、1.3514 | 同じ | ○ |
| 7 | CATEGORY_NOTE の文言 | 「two spare」「approval」「Not allowed」を含む | 同じ | ○ |

## 4. 英語・内容の確認
- 英語は自然。誇大・断定なし（"estimates"、"Your airline may be stricter"、printed Wh を優先と明記）。日本語の混入なし（日本語版リンクの「日本語」のみ）。
- FAQ「5V を使うと約3分の1過大」：5/3.7＝1.351 で正しい。

## 5. 指摘事項（ツール本体は未編集）
- **A（要修正）meta.json の sources 3件目（TSA）URL が 404**：`https://www.tsa.gov/travel/security-screening/whatcanibring/items/power-banks`（200）に差し替え、name を「TSA: Power Banks」、note を「power banks must be in carry-on, not checked」に。
- **B（要修正）body.html 56行**：「Flying to or from Japan? Japan has its own rules for domestic flights (a limit of two power banks, no charging…)」は、「to or from」と「domestic flights」が食い違い、規則の適用範囲も不正確（日本の国交省の新ルールは日本の航空会社の便・日本国内の運航に適用。2026-04-24 適用、2個まで・機内での充電禁止。`mah-wh.md` §2 参照）。例：「Flying with a Japanese airline or within Japan? Japan's rules (effective April 2026) are stricter: two power banks at most, and no charging them or using them to charge other devices on board. See the Japanese version…」と言い切らず「確認を」にする。
- **C（任意）ok100 の注意**：CATEGORY_NOTE.ok100 に「Many US airlines now limit the number of power banks or ban charging in flight」の一言があるとよい（断定せず「航空会社による」）。現状「Your airline may be stricter」で最低限は満たす。
- hreflang：ja↔en 相互、x-default は日本語版。正しい（out-i で確認）。`<html lang="en">`、canonical も正しい。

## 6. 修正対応
（社長の修正後に追記）

## 修正対応（2026-12-02 社長）
- A：TSA の URL を power-banks ページ（200）に差し替え。B：日本の規則の説明を「日本の航空会社の便・日本国内」に限定し、航空会社への確認を促す文に修正。

## 修正対応（2026-12-21 社長・2027年からの100Wh制限）
- 国土交通省 https://www.mlit.go.jp/koku/koku_fr2_000007.html の原文「令和９年１月１日以降、モバイルバッテリーの持込みをワット時定格量100Wh以下に制限する航空会社があります」を確認して反映。JAL・ANA は公式ページの原文が未確認のため「報道による」と明記。
- 境界の点検：100Wh＝100Wh以下、100.1Wh・160Wh＝100Wh超〜160Wh以下、160.1Wh＝160Wh超。いずれも想定どおり。
