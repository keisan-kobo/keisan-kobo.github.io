# BOOTH の案内の点検と直し（2026-12-25）

## 1. 無料版にない機能を書いていた案内（24ページ）
商品の無料お試し版の xlsx（`自立型AI\products`）にある「製品版はこちら」の表と、案内の文を1つずつ突き合わせて直した。
- 繰上げ返済は製品版だけ：jutaku-loan-koujo・kinri-joushou・loan-hensai。kuriage-hensai は製品版のボタンだけを出す（meta の `boothPaidOnly`。build に足した）
- 在庫管理・見積書：3d-print-cost・filament-length-weight ／ グラフ：bmi・taijuu-pace ／ 多頭飼い：cat-calorie・neko-age ／ イベント別の集計：dojin-profit ／ 予算比較・通帳照合・引き継ぎメモ：kaihi-kurikoshi ／ お返し管理：kinenbi-hizuke・nissuu ／ 足りるかの判定：shuzen-tsumitate・hoshou-kigen・myhome-atamakin ／ 1〜3月まで：seikatsuhi-buntan・chintai-shoki
- 限りの書き足し：kaigo-iryou-hiyou・fukugyou-shinkoku・nenpi
- ofuro-kosuto：無料版が電気だけなので、案内の枠を外した
- 点検の表になかった1つ：point-kanzan（月ごとの利用・失効の表は製品版だけ）
- 案内だけの直しなので、ページの更新日は変えていない。
