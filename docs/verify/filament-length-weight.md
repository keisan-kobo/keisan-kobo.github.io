# 検証：フィラメントの長さ⇔重さ換算ツール

- 対象：`src/tools/filament-length-weight/`（calc.js / ui.js / body.html / meta.json）
- 確認日：2026-12-02
- 判定：**合格（2026-12-02 修正対応済み）**
- テスト：`tests/filament-length-weight.test.mjs` 15件、`npm test` 全体 93件すべて合格

## 1. 確認した式
| 項目 | 式（calc.js） | 判定 |
|---|---|---|
| 断面積 | π×(d/2)²、d(mm)→cm は `d/20` で半径 | 正しい（1.75mm＝0.0240528cm²、2.85mm＝0.0637940cm²） |
| g/m | 密度×断面積(cm²)×100 | 正しい（1.75mm・PLA 1.24＝2.98255g/m、2.85mm＝7.9105g/m） |
| 長さ→重さ／重さ→長さ | L×g/m ／ g÷g/m | 正しい。往復で元に戻る |
| スプールの残り | (込み−空スプール)÷g/m。空スプール空欄＝0g | 正しい。空スプール＞込みは不正、同じなら 0m |
| 丸め | `roundTo`（×10^n、1e6 で先に丸め） | 0.1+0.2→0.3、1.005→1.01。非有限は NaN |

本文の数値例はすべて計算と一致：2.98g/m、1kg＝335m（PLA）、2.85mm で約 7.9g/m・約 126m、面積比 2.65 倍、ABS は PLA より約 1.19 倍（約 2 割）で約 400m、FAQ の PETG 327m、「径 1% 増で長さ約 2% 減」（1/1.01²＝0.9803）。

## 2. 素材プリセットの密度と根拠
| 素材 | 値 | 確認した資料（2026-12-02 に実物を取得） | 結果 |
|---|---|---|---|
| PLA 1.24 | Bambu PLA Basic | Bambu PLA Basic TDS V2.0（ISO 1183：1.24 g/cm³） | **一致** |
| PETG 1.27 | eSUN | eSUN PETG TDS（GB/T 1033：1.27 g/cm³）※URL が変わっている（下記） | **一致** |
| PETG 1.27 | Prusament PETG V0 | Prusament PETG V0 TDS（2023-08-17 版、ISO 1183：1.27） | **一致** |
| PETG note「Polymaker PolyLite PETG 1.25」 | | Polymaker 一覧：PolyLite PETG 1.25（同じ表に Polymaker PETG 1.3、PolyMax PETG 1.24） | 一致 |
| ABS 1.04 | Polymaker PolyLite ABS | Polymaker 一覧：PolyLite ABS 1.04（ABS Pro 1.04、ABS Max 1.06） | **一致** |
| ASA 1.13 | Polymaker ASA | Polymaker 一覧：Polymaker ASA 1.13 | **一致** |
| TPU 1.21 | eSUN TPU 64D | eSUN TPU-64D TDS（GB/T 1033：1.21 g/cm³）※URL が変わっている（下記） | **一致** |
| PC 1.19 | Polymaker PolyLite PC | 一覧：PolyLite PC 1.19（PolyMax PC も 1.19） | **一致** |
| ナイロン 1.12 | PolyMide CoPA | 一覧：PolyMide CoPA 1.12 | **一致** |
| note の副次的な値 | Bambu PLA Tough 1.26、PolyLite PLA 1.17、TPU95 1.22 | Tough＝Bambu TDS で 1.26 を確認。PLA 1.17、TPU95 1.22 は Polymaker 一覧で確認 | 一致 |
| eSUN ABS+ 1.06 | note | 検索結果（eSUN ABS+ TDS V4.01 等）で 1.06 とあるが、PDF 本体は未取得 | 参考（軽微） |

Polymaker 一覧の URL（wiki.polymaker.com）、Bambu、Prusament の 3 つはそのまま開ける。**eSUN の 2 つは開けない**（指摘 1）。

### 「メーカー間で幅がある」説明の確認
- PLA：同じ Polymaker の一覧でも PolyLite PLA 1.17、PLA Pro 1.23、Panchroma Basic 1.32、Matte 1.37 と**最大で 1.17〜1.37**。note の「PolyLite 1.17、Tough 1.26 など幅あり」は誤りではないが幅を小さく見せる（指摘 3）。
- PETG：Polymaker PETG は 1.3、PolyMax 1.24、PolyLite 1.25 と 1.24〜1.3。note は 1.25 のみ。許容範囲。
- **ナイロン（誤り）**：calc.js 12行の「ガラス繊維入りは 1.3 以上になる」は Polymaker 一覧と合わない（PA6-GF25＝1.2、PA6-CF20＝1.17、PA12-CF10＝1.06、PA612-CF15＝1.03、PA612-ESD＝1.1。1.3 以上は PPS 系）。body.html 56行の「ガラス繊維や炭素繊維入りの素材は密度が高くなります」も、炭素繊維ナイロンは素のナイロン(1.12)より低いものがあり、一律には言えない（指摘 2）。
- 「表の素材の値は TDS の代表値をもとにした目安」「お手元の製品の値があればそちらを」という書き方自体は誤解を招かない。

## 3. テスト表（手計算とツール結果）
| # | 入力 | 手計算 | ツール結果 | 一致 |
|---|---|---|---|---|
| 1 | 断面積 1.75mm / 2.85mm | π×0.0875²＝0.0240528 / π×0.1425²＝0.0637940、比 2.652 | 同じ | ○ |
| 2 | g/m 1.75mm・PLA / 2.85mm | 1.24×0.0240528×100＝2.98255 / 7.9105 | 同じ（表示 2.983） | ○ |
| 3 | 1kg の長さ | PLA 335.3m、PETG 327.4m、ABS 399.8m、2.85mm PLA 126.4m | 同じ | ○ |
| 4 | 10m・100m・0m の重さ（1.75mm・PLA） | 29.83g / 298.25g / 0g | 同じ | ○ |
| 5 | 往復（長さ→重さ→長さ）径4×密度4通り | 元の値に戻る | 誤差 1e-9 未満 | ○ |
| 6 | スプール 640g−200g | 440g÷2.98255＝147.5m。空欄なら 640g＝214.6m | 同じ | ○ |
| 7 | 境界：空＝込み／空＞込み／0g | 残り 0m・有効／不正／有効 | 同じ | ○ |
| 8 | 長さ・重さ・スプールが空欄・負・数字以外・Infinity | valid:false（0 は有効）、空欄の文言 | 同じ | ○ |
| 9 | 直径・密度が 0・負・空欄・数字以外・Infinity | NaN／valid:false（「直径」「密度」の文言） | 同じ | ○ |
| 10 | 数字の文字列 '10'、'1.75' | 29.83g | 同じ | ○ |
| 11 | プリセット密度 7 素材 | 1.24／1.27／1.04／1.13／1.21／1.19／1.12 | 同じ | ○ |
| 12 | 7 素材×2 径の 1kg 長さ | PLA 335.3／126.4、PETG 327.4／123.4、ABS 399.8／150.7、ASA 367.9／138.7、TPU 343.6／129.5、PC 349.4／131.7、PA 371.2／140.0 | 同じ | ○ |
| 13 | 径 +1% | 長さ 1/1.01²＝0.9803 倍 | 同じ | ○ |
| 14 | 丸め | 0.1+0.2→0.3、1.005→1.01、2.5→3、1234.56→1,234.6、100→100、NaN | 同じ | ○ |
| 15 | 極端：1e9m、径 0.001mm、径 100mm | 有限。100mm・1m＝9739.2g | 同じ | ○ |

実行：`node --test tests/filament-length-weight.test.mjs`、`npm test`（全体 93件合格）。

## 4. ui.js の確認
- 空欄は `""` で calc.js に渡り、各欄に理由文が出る。スプールは両方空なら案内文、片方だけなら理由文。正しい。
- 表示の丸め：g/m は小数 3 桁、長さ・重さは小数 1 桁（末尾 0 は出ない）。計算値と一致。
- 直径「入力する」が空欄のとき、各結果欄に「直径（mm）を 0 より大きい数で…」が出る。正しい。
- 軽微：密度欄を手で素材の値に書き換えても `mat.value = "custom"` に切り替わるだけで note の文言は更新されない（表示ずれのみ、計算には影響なし）。

## 5. 指摘事項（ツール本体は未編集）
- **1（要修正）出典 URL の eSUN 2 件が 404**：meta.json 28行 `https://www.esun3d.com/uploads/PETG-Basic-TDS21.pdf`、30行 `https://www.esun3d.com/uploads/TPU-64D-TDS.pdf`（curl・ブラウザとも 404。ファイルが移動）。現行の公式 URL（今日取得し値を確認）：
  - PETG：`https://www.esun3d.com/media/esun/catalog/certification/product/PETG/eSUN_PETG_Filament_TDS_1.pdf`（製品名は「PETG」。名前を「eSUN PETG TDS」に。密度 1.27、GB/T 1033）
  - TPU 64D：`https://www.esun3d.com/media/esun/catalog/certification/product/TPU-64D/TPU-64D_TDS.pdf`（密度 1.21、GB/T 1033）
  - calc.js 7行の note「eSUN PETG-Basic」は「eSUN PETG」でもよい。
- **2（要修正）ナイロンの繊維入りの記述が事実と違う**：
  - calc.js 12行：「ガラス繊維入りは 1.3 以上になる（目安）」→「ガラス繊維・炭素繊維入りは製品により 1.0〜1.3 前後と幅が大きい（Polymaker のナイロン系：1.03〜1.2）」。
  - body.html 56行：「ガラス繊維や炭素繊維入りの素材は密度が高くなります」→「ガラス繊維や炭素繊維入りの素材は、ベースの素材より密度が変わります（高くなるものも低くなるものもあります）」。
- **3（推奨）PLA の幅を正直に**：calc.js 6行 note「…Bambu PLA Tough は 1.26 など幅あり」→「…Polymaker の一覧だけでも PLA は 1.17〜1.37 と幅あり」。初期値 1.24 の素材を実際の製品がはずれると、長さは数％〜1 割ずれる（Panchroma Matte 1.37 なら約 10%）ことを一言添えるとよい。
- **4（任意）ABS+ の 1.06**：calc.js 8行の eSUN ABS+ は出典 sources に入っていない。入れるなら eSUN ABS+ TDS（V4.01）の URL を確認して追加、または note から外す。
- **5（任意）空スプールの重さ**：meta.json 22行「100〜250g 前後」は公式資料の裏付けなし。「（目安）」と添えてあるので許容。「製品で大きく異なるので測る」を主にしてもよい。

## 6. まとめ
- 式・換算・丸め・境界値は手計算と全件一致。素材密度は eSUN（PETG・TPU）、Prusament、Bambu、Polymaker の TDS で値を確認できた。
- 直す点は出典 URL 2 件（指摘 1）とナイロンの繊維入りの文言（指摘 2）。計算の修正はなし。

## 修正対応（2026-12-02 開発担当）
- 指摘1：meta.json の eSUN 出典 2 件を現行 URL に差し替え（PETG は名称も「eSUN PETG TDS」）。calc.js の note も「eSUN PETG」に。
- 指摘2：calc.js のナイロン note を「製品により 1.0〜1.3 前後と幅が大きい」に、body.html を「ベースの素材より密度が高くも低くもなります」に修正。
- 指摘3：PLA の note に Polymaker 一覧での 1.17〜1.37 の幅と、1.37 なら長さが約1割短くなることを追記。
- 指摘4・5（任意）：未対応（軽微）。
- `npm test` 116件合格（失敗0）。計算ロジックは変更なし。
