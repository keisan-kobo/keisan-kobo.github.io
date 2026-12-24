# 英語：Gumroad の案内の直しと、答えのすぐ下の案内（2026-12-25）

根拠：`自立型AI\docs\2026-12-25_けいさん工房_英語の答えの下のシート案内.md`（グループ社長の判定）。シートの実物（`海外テンプレ社\products\` の xlsx）を開き直し、見出しと使い方の文を案内の文と照合した。

## 1. 今の案内の直し（12ページ。1f61705）
- 実物に無い欄を消した：home-office-deduction（自宅事務所の分類は無い）、bowling-handicap（チームと順位表は無料版に無い）、torque-converter（充電回数→最後の充電日）、paint-calculator・mulch-calculator（資材→費用）、tax-bracket-calculator（月の予算→給料ごと。無料版は6回・10件）。
- 無料版でできることを先に書いた：quarterly-estimated-tax、self-employment-tax。
- 「同じ見積もり・同じ Wh の計算」を外した：power-station-runtime、battery-runtime、mah-to-wh、ups-runtime（計算ツールと表の答えを突き合わせていないため）。

## 2. 答えのすぐ下の案内（14ページ。別のコミット）
- 仕組み：meta の `gumroadNear` { product, text, label } と body.html の `<!-- GUMROAD_NEAR -->`。対でない・日本語で使う・商品が無い・label の値段が site.mjs と違う（無料版は値段を書かない）ときは、ビルドが止まる。値段の違いで止まることは、わざと書きかえて確かめた。
- 答えが「—」のときは隠す（common.js）。主な答えの欄は、ふつう r-main、ev-charging-cost は r-mile、electricity-cost は r-month。
- 判定の文から変えた5本：one-rep-max は「Log your sets」（表は1種目1行で、1セット1行ではない）。self-employment-tax・quarterly-estimated-tax・3d-print-cost・etsy-fee-calculator は、375px で3行になったので短くした。
- 画面（375px）：14ページとも2行、横はみ出しなし、答えの枠（注意の文をふくむ）の下。数字の欄を1つずつ「-5」にして、答えが「—」になる時だけ隠れ、戻すと出ることを確認（standard-deduction には「—」になる数字の欄が無い）。
- リンク先の11商品は、どれも 200。値段は無料版0ドル、mileage 5ドル・homeGym 6ドル・landlord 10ドル。

## 確かめていないこと
- Gumroad で配っているファイルと手元の xlsx が同じかどうか。受け取りの画面は操作していない。
- 表に数字を入れての再計算はしていない（見出しと使い方の文の照合だけ）。
