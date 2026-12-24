# BOOTH の案内の点検と直し（2026-12-25）

## 1. 無料版にない機能を書いていた案内（24ページ）
商品の無料お試し版の xlsx（`自立型AI\products`）にある「製品版はこちら」の表と、案内の文を1つずつ突き合わせて直した。
- 繰上げ返済は製品版だけ：jutaku-loan-koujo・kinri-joushou・loan-hensai。kuriage-hensai は製品版のボタンだけを出す（meta の `boothPaidOnly`。build に足した）
- 在庫管理・見積書：3d-print-cost・filament-length-weight ／ グラフ：bmi・taijuu-pace ／ 多頭飼い：cat-calorie・neko-age ／ イベント別の集計：dojin-profit ／ 予算比較・通帳照合・引き継ぎメモ：kaihi-kurikoshi ／ お返し管理：kinenbi-hizuke・nissuu ／ 足りるかの判定：shuzen-tsumitate・hoshou-kigen・myhome-atamakin ／ 1〜3月まで：seikatsuhi-buntan・chintai-shoki
- 限りの書き足し：kaigo-iryou-hiyou・fukugyou-shinkoku・nenpi
- ofuro-kosuto：無料版が電気だけなので、案内の枠を外した
- 点検の表になかった1つ：point-kanzan（月ごとの利用・失効の表は製品版だけ）
- 案内だけの直しなので、ページの更新日は変えていない。

## 2. 答えのすぐ下に足した案内（29ページ。別のコミット）
グループ社長の判定の30ページのうち、shougakukin-hensai を除く29ページ。文は `自立型AI\docs\2026-12-25_けいさん工房_答えの下のシート案内.md` の②のとおり。
- 置き場所：答え → 注意の文・表 → 案内。375px の画面で、29ページとも2行・横はみ出しなし。
- 答えが「—」か「入れてください」のときは、案内を隠す（common.js の `boothNear()`。前からある9ページにも効く）。
- booth-fee は、商品をコミッション台帳から同人の頒布・在庫シートに替えた。
- shougakukin-hensai は 12/31 の測定のあと、2027-01-01 に出す（枝 newyear-2027 に入れてある）。
- 題名・説明文・冒頭・更新日は変えていない。

## dojin-profit の案内の直し（2026-12-25）
- 答えの下の案内「損益分岐まであと何部かを記録で追うなら」→「頒布した数と在庫、作品別の粗利を記録するなら」。無料版の xlsx を開き、損益分岐の欄がないことと、「作品・在庫」シートに頒布数・現在の在庫・粗利の欄があることを確かめた。
