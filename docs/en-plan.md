# 英語版 企画書（ツール工房／2026-12-02 社長）

## 目的
日本語版（けいさん工房）で作った計算ロジック（`calc.js`）を再利用し、英語の検索需要から人を集める。
収益は当面 Amazon.com アソシエイト（要・会長のアカウント登録）と、のちに AdSense（日本語版の審査結果を待つ）。

## 置き場所：同じリポジトリの `/en/`（推奨）
| 案 | 長所 | 短所 |
|---|---|---|
| **A. `keisan-kobo.github.io/en/`（採用）** | 1リポジトリ・1回のデプロイ。日本語版と評価（被リンク）を共有。Search Console も同じプロパティで見られる。`calc.js` をそのまま import できる | サイト名が日本語ローマ字（英語圏では意味が通じない）。ページ上の名前は英語名 “Keisan Kobo Calculators” とする |
| B. 別リポジトリ（例 `calc-kobo.github.io`） | 英語ブランドを独立させられる | 新ドメインで評価ゼロから。Search Console 登録・ビルドの二重管理 |

→ まず A で始め、英語版が伸びたら独自ドメイン取得時に分離を再検討。

## 最初の5本（英語の検索需要があり、既存の日本語版を流用できるもの）
| # | 英語版 slug | 元ツール | 狙う検索（英語） | 競合の状況（2026-12-02 検索） | 差別化 |
|---|---|---|---|---|---|
| 1 | `en/tools/power-station-runtime/` | portable-power-capacity | portable power station runtime calculator / how long will a power station run | Anker・Jackery・Bluetti 等のメーカー記事と、1台だけ計算する簡易ツールが多い | 家電を複数まとめて、必要 Wh・ピーク W・機器ごとの時間を一度に出す。メーカー中立 |
| 2 | `en/tools/mah-to-wh/` | mah-wh | mAh to Wh calculator / power bank airline limit 100Wh | 変換式の記事は多いが、FAA・IATA の 100Wh／160Wh 判定まで出すツールは少ない | 変換＋機内持ち込み判定（米国 FAA PackSafe・IATA の基準。各航空会社の追加規則に注意を明記） |
| 3 | `en/tools/3d-print-cost/` | 3d-print-cost | 3D print cost calculator | Prusa・Omni・個人サイトが多数 | 材料・電気・故障率・本体償却を1画面で。ブラウザ内で計算（入力を送らない）を明記 |
| 4 | `en/tools/filament-length-weight/` | filament-length-weight | filament length to weight / how many meters in 1kg PLA | 計算機は少なめ（記事中心） | 素材別密度・1.75/2.85mm・スプール重さの表。競合が弱く最初に伸びやすい |
| 5 | `en/tools/solar-charge-time/` | solar-charge-time | solar panel charge time calculator | 記事中心。損失係数を明示する計算機は少ない | ピーク日照時間（米国は NREL のデータを根拠に）と損失を明示 |

候補外にした理由：cat-calorie（獣医系サイトが強く、医療的な断定リスク）、denkidai（各国で単価がばらばら。米国平均単価は EIA で確認して #6 以降で検討）、torque-convert（単位換算サイトが強い）。第2弾候補：ups-runtime、transfer-time、torque-convert、monitor-size、cat-calorie。

## ローカライズの方針
- **計算式は共通**（`src/tools/<slug>/calc.js` を英語版の ui から import）。単位・既定値だけ変える：
  - 電気代：$/kWh（既定は米国 EIA の住宅用平均単価を確認して設定。入力で変更可）
  - 電圧：120V（家電の消費電力プリセットも米国の代表値に）。温度 °F 併記、重さ lb 併記、長さ ft 併記
  - 航空：FAA（米国）と IATA の基準。日本の国交省ルール（2026-04 改定）は日本発着便の注として残す
- 文章は機械翻訳の直訳にしない。英語の検索意図に合わせて短く書き直す（AI 量産感のある長文は禁止＝日本語版と同じ）。
- 根拠 URL は英語の公式情報に差し替え（FAA, IATA, EIA, NREL, メーカー公式）。

## ビルドの変更点（開発担当）
1. `src/site.mjs` に `en` のサイト設定（name, tagline, url `/en/`, lang `en`, amazonTag 空）。
2. `src/en/tools/<slug>/`（meta.json・body.html・ui.js。calc.js は `../../../tools/<slug>/calc.js` を参照）。
3. レイアウトの文言（ヘッダー・フッター・プライバシー・アソシエイト表記）を言語別に。`<html lang>`・OG locale・JSON-LD の inLanguage。
4. 日英の対応ページに `hreflang`（ja / en / x-default）を相互に出す。sitemap.xml に英語ページを追加。
5. 英語の固定ページ：About / Privacy / Contact（`/en/about/` など）。
6. 品質チェックは日本語版と同じ（必須節は “How it works” “Notes”）。

## 検証
- 日本語版と同じ基準。`docs/verify/en-<slug>.md` と `tests/en-<slug>.test.mjs`（単位換算・既定値の違いを重点的に）。

## 会長にお願いが必要なこと（着手時に handoff へ）
- Amazon.com アソシエイト（米国）のアカウント登録：日本の `keisankobo-22` は amazon.co.jp 専用で、amazon.com には使えない。登録までは英語版の Amazon リンクを置かない（または通常リンク）。
- AdSense：日本語版サイトの審査結果を待つ（同じドメインなので審査は1回）。

## 進め方と目安
1. 日本語版 第3弾（10本）の公開を優先。
2. その後、ビルドの多言語化（上の 1〜6）→ 英語5本 → 検証 → 公開 → sitemap 再送信（グループ社長に依頼）。
3. 公開から1か月後に英語ページの表示回数を見て、第2弾を決める。

## 参考（競合の確認に使った検索結果）
- Anker SOLIX “portable power station calculator” https://www.ankersolix.com/ca/blogs/portable-power-station/portable-power-station-calculator
- Jackery “How can I estimate the runtime…” https://www.jackery.com/blogs/power-station/how-can-i-estimate-the-runtime-of-my-portable-power-station
- Prusa “3D printing price calculator” https://blog.prusa3d.com/3d-printing-price-calculator_38905/
- Omni Calculator “3D printing” https://www.omnicalculator.com/other/3d-printing
- Anker “mAh to Wh” https://www.anker.com/uk/blogs/power-banks/mah-to-wh

## 実施状況（2026-12-02）
- グループ社長の指示（Amazon.com 登録を待たずに商品リンクなしで公開）により、最初の5本を `/en/` で公開した：power-station-runtime / mah-to-wh / solar-charge-time / 3d-print-cost / filament-length-weight（すべて検証合格、`docs/verify/en-*.md`）。
- Amazon の差し込み：`src/site.mjs` の `siteEn.amazonTag` に米国のトラッキングIDを入れて push するだけで、各ページの amazon.com 検索リンク（各 meta.json の `amazon`）・開示文・About/Privacy の該当節が出る。

## 英語 第2弾（2026-12-02 着手、計10本へ）
グループ社長の指示：国ごとの制度が絡むもの（電気代・医療費控除・電源タップの定格など）は避け、単位換算・電力・DIY を優先。
| slug | 元ツール | 狙う検索（英語） |
|---|---|---|
| ups-runtime | ups-runtime | UPS runtime calculator / how long will my UPS last |
| transfer-time | transfer-time | file transfer time calculator / download time calculator |
| monitor-size | monitor-size | monitor size calculator / 27 inch monitor dimensions |
| torque-converter | torque-convert | torque converter ft-lb to Nm / in-lbs to Nm |
| tool-battery-wh | tool-battery-wh | 20V 5Ah battery Wh / power tool battery watt hours（20V MAX＝公称18V の説明で差別化） |

## 英語 第3弾（2026-12-06 着手、15本→30本）
グループ社長の指示（会長「止まれと言うまで挑戦を続ける」）：米国で需要があり、大手と真っ向勝負しないニッチ寄り。海外テンプレ社の Gumroad 商品と同じテーマを優先し、`src/site.mjs` の `gumroad` キーで案内枠を付ける。新カテゴリ vehicle（EVs, RVs & driving）・fitness（Fitness & hobbies）を追加。
| # | slug | 狙う検索（英語） | category | gumroad |
|---|---|---|---|---|
| 1 | ev-charging-cost | EV charging cost calculator / cost to charge Tesla at home / EV vs gas cost per mile | vehicle | ev |
| 2 | ev-charging-time | EV charging time calculator / level 2 charging time | vehicle | ev |
| 3 | rv-trip-fuel-cost | RV trip cost calculator / RV fuel cost / road trip gas cost | vehicle | rv |
| 4 | rv-tank-days | RV fresh water / gray / black tank how many days | vehicle | rv |
| 5 | mulch-calculator | mulch calculator cubic yards / bags of mulch / gravel calculator | life | homeMaint |
| 6 | rental-cash-flow | rental property cash flow calculator / cap rate / cash on cash return | money | landlord |
| 7 | rent-proration | prorated rent calculator | money | landlord |
| 8 | freelance-hourly-rate | freelance hourly rate calculator | money | freelancer |
| 9 | self-employment-tax | self-employment tax calculator 2026 | money | freelancer |
| 10 | etsy-fee-calculator | Etsy fee calculator / Etsy profit calculator | fab | printShop |
| 11 | one-rep-max | one rep max calculator / 1RM | fitness | homeGym |
| 12 | barbell-plates | barbell plate calculator / plate loading | fitness | homeGym |
| 13 | home-gym-vs-membership | home gym vs gym membership cost / break-even | fitness | homeGym |
| 14 | bowling-handicap | bowling handicap calculator (league) | fitness | bowling |
| 15 | 3d-print-selling-price | 3D print pricing calculator / how much to charge for 3D prints | fab | printShop |

## 英語 第4弾（2026-12-06 着手、30本→40本：US tax season）
グループ社長の指示：確定申告に相当する US tax season（1〜4月）向け。公開条件は日本語第7・8弾と同じ（数値は IRS など公式資料で直接確認できたものだけ、出典と基準日〔tax year 2026 等〕をページに書く。未確認の値が残るツールは見送り）。
| # | slug | 狙う検索 | gumroad |
|---|---|---|---|
| 1 | quarterly-estimated-tax | quarterly estimated tax calculator / safe harbor | freelancer |
| 2 | home-office-deduction | home office deduction calculator (simplified vs regular) | freelancer |
| 3 | mileage-deduction | IRS mileage deduction calculator 2026 | freelancer |
| 4 | rental-depreciation | rental property depreciation calculator (27.5 years) | landlord |
| 5 | standard-deduction | standard deduction 2026 calculator (65+, blind) | paycheck |
| 6 | tax-bracket-calculator | 2026 tax bracket / marginal vs effective tax rate | paycheck |
| 7 | child-tax-credit | child tax credit calculator 2026 | paycheck |
| 8 | hsa-contribution | HSA contribution limit 2026 / HSA tax savings | paycheck |
| 9 | retirement-contribution | 401k / IRA contribution limit 2026 and tax savings | paycheck |
| 10 | capital-gains-tax | long-term capital gains tax calculator 2026 | — |
