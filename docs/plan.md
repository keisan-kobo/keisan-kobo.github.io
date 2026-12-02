# ツール計画（2026-12-02 社長決定）

根拠：`docs/research-market.md`（リサーチ担当の市場調査、2026-12-02）。月間検索数は未計測のため、公開後に Search Console の表示回数で寄せ直す。

## 選び方
1. **検索上位が「解説記事」ばかりで、1画面で答えが出る計算機が少ない**テーマを優先（ポータブル電源・停電・フィラメント・電動工具・季節家電）。
2. **BOOTH 収支ラボ・グループ7サイトに直結**するもの（送客で収益化できる）。
3. **計算が公式資料で検証できる**もの（式が確定的、または公式の係数がある）。
4. 大手が強いもの（ふるさと納税シミュレーター、RAID 計算機＝Synology/WD 公式）は単独では狙わない。ふるさと納税は年末ピークに間に合わないので見送り（2027年秋に再検討）。

## 作るツール（優先順）
| # | slug | ツール | 狙う検索 | 収益導線 | 理由 |
|---|---|---|---|---|---|
| 1 | portable-power-capacity | ポータブル電源の必要容量・使用時間 計算 | ポータブル電源 容量 計算／何時間使える | BOOTH 880円・dengen-lab・Amazon | 上位は各社の解説記事。家電を複数選んで Wh と時間が出る計算機が少ない。BOOTH と直結 |
| 2 | mah-wh | mAh⇔Wh 換算・機内持ち込み判定 | mAh Wh 変換／モバイルバッテリー 飛行機 160Wh | Amazon・dengen-lab | 2026-04-24 の持ち込みルール変更で需要が再燃。式が確定的 |
| 3 | 3d-print-cost | 3Dプリント原価計算（フィラメント代＋電気代＋α） | 3Dプリント 原価 計算／フィラメント 1g いくら | BOOTH 980円・ouchi-fab-lab・Amazon | 日本語の専用計算機が上位に見当たらない。BOOTH と直結 |
| 4 | filament-length-weight | フィラメントの長さ⇔重さ換算 | フィラメント 長さ 重さ 換算／1kg 何m | ouchi-fab-lab・Amazon | 式が確定的（密度×断面積）。#3 と相互送客 |
| 5 | denkidai | 家電の電気代計算（季節家電の比較つき） | 電気代 計算 ワット／電気毛布 電気代 | dengen-lab・Amazon | 需要が大きく季節性あり（冬）。目安単価 31円/kWh（公取協）で統一 |
| 6 | teiden-sonae | 停電・車中泊の備え 必要電力量計算 | 停電 ポータブル電源 何日／車中泊 電力 | dengen-lab・BOOTH・Amazon | #1 の日数版。防災需要 |
| 7 | solar-charge-time | ソーラーパネルの充電時間計算 | ソーラーパネル 充電時間 計算 | dengen-lab・Amazon | 上位は記事中心。日射・損失係数を明示して目安を出す |
| 8 | tool-battery-wh | 電動工具バッテリー Ah⇔Wh・互換比較 | 18V 6Ah 何Wh／電動工具 バッテリー 容量 | kougu-lab・Amazon | kougu-lab の送客先。式が確定的 |
| 9 | cat-calorie | 猫の1日の必要カロリー・フード量 | 猫 必要カロリー 計算／ご飯の量 | neko-kaden-lab・Amazon | ペット需要は安定。RER/係数は獣医学資料で検証可 |
| 10 | desk-height | 身長から机・椅子の高さ計算 | 机 高さ 身長／昇降デスク 高さ | ouchi-desk-lab・Amazon | 昇降デスク比較サイトへの送客。差尺（座面と天板の差）基準で計算（「身長×0.55」は根拠不明のため使わない） |
| 11 | nas-raid | NAS の RAID 実効容量・24時間電気代 | RAID 容量 計算／NAS 電気代 | ouchicloudlab・Amazon | 公式計算機が強いので、TB→TiB 表示差と電気代を足して差別化 |
| 12 | iryouhi-koujo | 医療費控除の還付金目安 | 医療費控除 いくら戻る | BOOTH 680円 | 大手が強いが、保険金の差し引き・セルフメディケーション税制との比較に絞る。2月の申告期に向けて |
| 13 | exercise-calorie | 家庭用フィットネス機器の消費カロリー（METs） | ステッパー 消費カロリー／エアロバイク 消費カロリー | ouchi-gym・Amazon | 一般の消費カロリー計算は激戦。家庭用機器に絞る |

## 第3弾の追加（2026-12-02 社長決定。グループ社長経由で会長「できることをどんどん進めて」）
12/16 のデータを待たずに10本を足す。#11〜#13 に、グループ資産と直結し式が確定的なもの7本を加えた。新カテゴリ「パソコン・自宅サーバー」（digital）を追加。

| # | slug | ツール | 狙う検索 | 収益導線 | 理由 |
|---|---|---|---|---|---|
| 14 | ups-runtime | UPS（無停電電源装置）のバックアップ時間 | UPS 何分 持つ／UPS 容量 選び方 | ouchicloudlab・dengen-lab・Amazon | 自宅サーバー・NAS とセット。VA→W（力率）とバッテリー Wh から目安を出す計算機が少ない |
| 15 | transfer-time | ファイル転送・ダウンロード時間 | 1GB 何秒／回線速度 ダウンロード時間 | ouchicloudlab・Amazon | 式が確定的（ビット⇔バイト、実効率）。NAS・バックアップ記事と相性 |
| 16 | power-strip | 延長コード・電源タップの合計W チェック | 延長コード 1500W 超える／タコ足配線 計算 | dengen-lab・kougu-lab・Amazon | 冬の暖房器具で需要。15A×100V＝1500W の基準が公的資料で確認できる |
| 17 | monitor-size | モニターのインチ⇔cm（幅・高さ）・適正視聴距離 | 27インチ 何cm／モニター サイズ 計算 | ouchi-desk-lab・Amazon | 式が確定的（対角×アスペクト比）。デスク幅選びへ送客 |
| 18 | neko-age | 猫の年齢 人間換算 | 猫 年齢 人間 換算 | neko-kaden-lab・Amazon | 検索需要が大きい定番。公的・獣医系の換算表で検証できる |
| 19 | torque-convert | トルク単位換算（N·m⇔kgf·cm 等） | インパクト トルク 換算／N・m kgf・cm | kougu-lab・Amazon | 電動工具のカタログ比較で必要。式が確定的（重力加速度 9.80665） |
| 20 | pace-speed | ランニング・ルームランナーの速度⇔ペース換算 | 時速 ペース 変換／km/h 分/km | ouchi-gym・Amazon | ルームランナーの表示（km/h）と走るペース（分/km）の行き来。式が確定的 |

## 第4弾（2026-12-02 夜 社長決定。グループ社長経由で会長「できることを進めて」、12/16 の待ちを解除）
検索需要が大きく、グループ資産（7サイト・BOOTH・Gumroad）と相性の良いものを優先。

| # | slug | ツール | 狙う検索 | 収益導線 |
|---|---|---|---|---|
| 21 | nenpi | 燃費・ガソリン代 計算 | 燃費 計算／ガソリン代 計算 距離 | BOOTH 車の維持費・燃費記録帳・はてなブログ（車記事） |
| 22 | bmi | BMI・適正体重 | BMI 計算／適正体重 | ouchi-gym・Amazon |
| 23 | kiso-taisha | 基礎代謝 | 基礎代謝 計算 | ouchi-gym・Amazon |
| 24 | protein | 1日のタンパク質の目安量 | タンパク質 1日 必要量 | ouchi-gym・Amazon |
| 25 | watt-ampere | W・A・V 換算（100V/200V） | ワット アンペア 換算 | dengen-lab・kougu-lab・Amazon |
| 26 | zeikomi | 消費税（税込・税抜、8%/10%） | 税込 計算／税抜 計算 | 集客（将来 AdSense） |
| 27 | dojin-profit | 同人誌・グッズの頒布価格と利益 | 同人誌 利益 計算／頒布価格 | BOOTH 同人イベント収支シート |
| 28 | booth-fee | BOOTH の手数料・手取り | BOOTH 手数料 計算 | BOOTH コミッション台帳 |
| 29 | tatami-m2 | 畳⇔平米⇔坪 換算 | 畳 平米 換算／坪 計算 | ouchi-desk-lab・Amazon |
| 30 | paint-amount | ペンキ・塗料の必要量 | ペンキ 必要量 計算 | kougu-lab・Amazon |

英語版（第3弾、計15本へ）：watts-amps（watts to amps）、paint-calculator、battery-runtime（12V 100Ah how long）、solar-panel-size（how many solar panels / watts）、electricity-cost（appliance electricity cost。料金単価は入力式＝国の制度に依存しない。Gumroad の Electricity Tracker と直結）。英語ページには Gumroad（https://cloudlabouchi.gumroad.com ）の案内枠も付ける。

## 公開の順番
- 第1弾（最初に公開）：#1・#2・#3
- 第2弾：#4〜#10（ここで10本）
- 第3弾：#11〜#20（2026-12-02 着手。検証合格したものから公開）

## 共通方針
- 電気代の目安単価は 31円/kWh（全国家庭電気製品公正取引協議会の目安単価、2022年改定）。入力で変更できるようにする。
- Amazon リンクは検索結果ページへのリンク（ASIN を固定しない＝リンク切れ・商品違いを防ぐ）。
- 計算の正しさは検証担当が `docs/verify/<slug>.md` と `tests/<slug>.test.mjs` に残す。
