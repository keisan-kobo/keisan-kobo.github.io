# poe-kyuuden（PoEスイッチの給電は足りるか）検証

- 確認日: 2026-12-24
- 判定: **要修正**（計算は一致。直すのは文と出し分け）

## 確認方法
- calc.js と別に、0.01W単位の整数計算を書いて突き合わせ（格子＋乱数 154,432件、不一致0）
- `node --test tests/poe-kyuuden.test.mjs` 7件成功
- ui.js は読んで分岐を追った（ブラウザの画面操作・見た目は未確認）。表示中のHTMLは curl で確認

式: 必要W = Σ(最大W×台数)×(1+余裕%)。足りない = 台数>ポート、1台>ポートの受電上限、合計>給電合計。余裕不足 = 必要W>給電合計。

## 突き合わせ（余裕30%、指定がなければ PoE+）
| 入力（W×台／給電W／ポート） | 手計算 | ツール |
|---|---|---|
| 10×2+6×2／65／4 | 41.6W 足ります、クラス44.8 | 一致 |
| 10×5／65／8 | 65W ちょうど足ります、クラス77 | 一致 |
| 7×6／63／8 | 54.6W 足ります、クラス92.4 | 一致 |
| 13×3／63／4 | 50.7W 足ります、クラス90 | 一致 |
| 16.25×4／65／4／余裕0% | 65W 足ります | 一致 |
| 5×5／200／4 | ポート不足で足りません | 一致 |
| 20×1／200／4／PoE | 1ポート上限超えで足りません | 一致 |
| 30×1／65／4／PoE+ | 上限超えで足りません、型番例なし | 一致 |
| 台数0、W空欄、台数-1、52W、給電0 | エラー | 一致 |
| 51×48×3種／2000／48 | 9547.2W 足りません | 一致 |

早見表・型番表・クラス表の数値は計算と一致。

## 根拠（原文を開いて確認）
| URL | 確認できたこと |
|---|---|
| https://kb.netgear.com/12902/Power-over-Ethernet-PoE-standards-and-compatibility | クラス0〜8のW（4/7/15.4/30/45/60）、クラスで合計、超過時は番号の大きいポートから停止 |
| https://www.buffalo.jp/product/other/__icsFiles/afieldfile/2026/10/06/poe_list.pdf | 最大消費電力ベースの台数表、ケーブル損失含まず |
| https://content.connect.panasonic.com/jp-ja/fai/file/21556 | 電源側規格値 0:15.4 1:4 2:7 3:15.4 4:30、消費電力から出す場合はケーブルロスを加える、100m |
| https://www.tp-link.com/jp/business-networking/unmanaged-switch/tl-sg1005p/ | 4ポート・65W・30W、優先度の低いポートから停止（版の選択肢に V1/V2/V4） |
| https://www.tp-link.com/jp/business-networking/unmanaged-switch/tl-sg1210p/ | 8ポート・63W |
| https://www.tp-link.com/jp/business-networking/unmanaged-switch/tl-sg1008mp/ | 8ポート・126W |
| https://www.tp-link.com/jp/business-networking/unmanaged-switch/tl-sg1218mp/ | 16ポート・250W |
| https://www.netgear.com/jp/business/wired/switches/unmanaged/gs305p/ | 4ポート・63W（v3） |
| https://www.netgear.com/jp/business/wired/switches/unmanaged/gs308pp/ | 8ポート・83W（別売り電源で123W） |
| https://www.netgear.com/jp/business/wired/switches/unmanaged/gs316pp/ | 16ポート・183W |

未確認: amazon.co.jp、TL-SG1005P の V1/V2 の給電合計、各型番がクラス／実消費のどちらで割り当てるか。

## 指摘（重い順）
1. ui.js 37-39行: 25.5Wを超える機器で足りないとき「2台に分けるか、合計が大きい機種を」と出る。必要なのは PoE++（802.3bt）対応で、この文だと PoE+ 機を買い間違える。
2. meta.json lead・description・FAQ1、body.html 早見表: クラスで数える機種では台数が減る（65Wで10W: 5→4台、7W: 7→4台）ことが書かれていない。ui.js 27行も、クラス枠超過でも大見出しは「足ります」。
3. ui.js 42行: ポート数・規格が理由でも「給電を増やすなら：」。今より合計Wが小さい機種が出ることがある（200W入力に TL-SG1210P 63W）。
4. TL-SG1005P: リンク先の自社記事は「Amazonの商品ページは全体最大60W」と注意しているが、このページは65Wと断定（Amazon側は未確認）。
5. ui.js 39行: ポート数だけが理由（例 3W×20台）でも「給電の合計がもっと大きい機種」と案内する。
6. 軽微: 「1台ぶんです」（FAQ1）、FAQ3に25.5W超の場合がない、余裕欄を空にすると0%で計算する。

## 直し（2026-12-24、社長）
指摘1〜6をすべて反映。25.5W超は PoE++ と必要な合計を案内／冒頭・説明文・FAQ・早見表の下にクラスで数えた台数を追記、クラスで超えるときの見出しは「足ります（機種によっては不足）」／結果の下の1行は理由で言葉を分けた／TL-SG1005P の60W表記の注意を追記／余裕の空欄はエラー。
