// サイト全体の設定。公開URLやアフィリエイトIDはここだけを書き換える。
export const site = {
  name: "けいさん工房",
  tagline: "暮らしとモノづくりの、すぐ使える計算ツール",
  description:
    "ポータブル電源の容量、家電の電気代、3Dプリントの原価、医療費控除の目安など、暮らしとモノづくりの計算を無料でできるツール集。入力した値はブラウザの外に送りません。",
  url: "https://keisan-kobo.github.io",
  lang: "ja",
  amazonTag: "keisankobo-22", // AmazonアソシエイトのトラッキングID（例: keisankobo-22）。空ならAmazonリンクは検索ページへの通常リンク
  contactEmail: "ouchicloudlab@gmail.com",
  since: "2026年12月",
  gscVerification: "googlefed2adf3564b3f1f.html", // public/ に置く Search Console 確認ファイル（グループ共通）
};

// カテゴリ（トップページの並び順）
export const categories = [
  { key: "power", name: "電気・ポータブル電源" },
  { key: "fab", name: "3Dプリント・ものづくり" },
  { key: "money", name: "税金・家計" },
  { key: "digital", name: "パソコン・自宅サーバー" },
  { key: "life", name: "暮らし・健康・ペット" },
];

// グループの関連サイト（ページ下の「関連サイト」で使う）
export const groupSites = {
  dengen: { name: "でんげんラボ（ポータブル電源の比較）", url: "https://dengen-lab.github.io/" },
  fab: { name: "おうちファブ Lab（3Dプリンターの比較）", url: "https://ouchi-fab-lab.github.io/" },
  gym: { name: "おうちジム比較室（家庭用フィットネス）", url: "https://ouchi-gym.github.io/" },
  kougu: { name: "こうぐラボ（電動工具の比較）", url: "https://kougu-lab.github.io/" },
  desk: { name: "おうちデスク研究室（昇降デスク・モニターアーム）", url: "https://ouchi-desk-lab.github.io/" },
  neko: { name: "ねこ家電ラボ（猫の自動トイレ・給餌器）", url: "https://neko-kaden-lab.github.io/" },
  cloud: { name: "おうちクラウド Lab（自宅サーバー）", url: "https://ouchicloudlab.github.io/" },
};

// BOOTH 収支ラボ（自作の有料 Excel。無料お試し版を優先して案内する）
export const booth = {
  power: { name: "ポータブル電源 必要容量計算＆機種比較シート", price: "880円", free: "https://shushi-labo.booth.pm/items/9274399", paid: "https://shushi-labo.booth.pm/items/9274379" },
  print3d: { name: "3Dプリント 原価計算・見積・在庫管理シート", price: "980円", free: "https://shushi-labo.booth.pm/items/9274409", paid: "https://shushi-labo.booth.pm/items/9274393" },
  toolLedger: { name: "電動工具・バッテリー台帳（互換表・保証期限・充電回数）", price: "680円", free: "https://shushi-labo.booth.pm/items/9275333", paid: "https://shushi-labo.booth.pm/items/9275300" },
  catLog: { name: "猫の体重・ごはん・健康管理シート（多頭飼い対応）", price: "680円", free: "https://shushi-labo.booth.pm/items/9278003", paid: "https://shushi-labo.booth.pm/items/9277947" },
  denkiYear: { name: "家電の電気代 年間計算＆買い替え比較シート", price: "680円", free: "https://shushi-labo.booth.pm/items/9278013", paid: "https://shushi-labo.booth.pm/items/9277964" },
  kanpu: { name: "医療費控除・ふるさと納税 還付チェックシート（2026年分）", price: "680円", free: "https://shushi-labo.booth.pm/items/9274406", paid: "https://shushi-labo.booth.pm/items/9274391" },
  dojin: { name: "同人イベント・通販の頒布数／在庫／収支シート", price: "680円", free: "https://shushi-labo.booth.pm/items/9278459", paid: "https://shushi-labo.booth.pm/items/9278416" },
  commission: { name: "コミッション（有償依頼）台帳", price: "580円", free: "https://shushi-labo.booth.pm/items/9278446", paid: "https://shushi-labo.booth.pm/items/9278388" },
  bowling: { name: "ボウリング スコア・練習記録＆マイボール管理シート", price: "700円", free: "https://shushi-labo.booth.pm/items/9239649", paid: "https://shushi-labo.booth.pm/items/9239639" },
  car: { name: "車の維持費・燃費・メンテナンス記録帳", price: "780円", free: "https://shushi-labo.booth.pm/items/9277988", paid: "https://shushi-labo.booth.pm/items/9277913" },
  shuushi: { name: "フリーランス・副業の収支帳＋確定申告準備シート（2026年分）", price: "980円", free: "https://shushi-labo.booth.pm/items/9238024", paid: "https://shushi-labo.booth.pm/items/9237987" },
  keihi: { name: "クリエイター・副業向け 確定申告の経費按分シート", price: "680円", free: "https://shushi-labo.booth.pm/items/9308220", paid: "https://shushi-labo.booth.pm/items/9308214" },
  fukugyou: { name: "会社員の副業 確定申告・住民税申告 判定シート 2026年分", price: "680円", free: "https://shushi-labo.booth.pm/items/9308576", paid: "https://shushi-labo.booth.pm/items/9308566" },
  furusato: { name: "ふるさと納税 寄付管理・ワンストップ特例 申請チェックシート 2026", price: "680円", free: "https://shushi-labo.booth.pm/items/9308922", paid: "https://shushi-labo.booth.pm/items/9308915" },
  nenga: { name: "年賀状・喪中はがき 住所録＆送受信管理シート 2027", price: "580円", free: "https://shushi-labo.booth.pm/items/9309759", paid: "https://shushi-labo.booth.pm/items/9309714" },
  kakeibo: { name: "2027年 家計簿（月別・年間集計・特別費・ボーナス管理）", price: "580円", free: "https://shushi-labo.booth.pm/items/9311262", paid: "https://shushi-labo.booth.pm/items/9311242" },
  otoshidama: { name: "お年玉 記録帳＆子どもの貯金管理シート 2027", price: "580円", free: "https://shushi-labo.booth.pm/items/9312983", paid: "https://shushi-labo.booth.pm/items/9312956" },
  shukan: { name: "2027年 習慣トラッカー＆年間目標シート", price: "580円", free: "https://shushi-labo.booth.pm/items/9314024", paid: "https://shushi-labo.booth.pm/items/9313996" },
  subsc: { name: "2027年 サブスク・固定費・年払い 管理シート", price: "580円", free: "https://shushi-labo.booth.pm/items/9314873", paid: "https://shushi-labo.booth.pm/items/9314829" },
  hikkoshi: { name: "引っ越し 費用・見積もり比較＆手続きチェックシート", price: "580円", free: "https://shushi-labo.booth.pm/items/9317372", paid: "https://shushi-labo.booth.pm/items/9317352" },
  nyugaku: { name: "入学・進学準備 費用＆持ち物チェックシート 2027", price: "580円", free: "https://shushi-labo.booth.pm/items/9317461", paid: "https://shushi-labo.booth.pm/items/9317449" },
  kaigo: { name: "家族の介護費用・通院・服薬 管理シート", price: "580円", free: "https://shushi-labo.booth.pm/items/9319272", paid: "https://shushi-labo.booth.pm/items/9319247" },
  bichiku: { name: "防災備蓄・ローリングストック 賞味期限＆買い足し管理シート", price: "580円", free: "https://shushi-labo.booth.pm/items/9319292", paid: "https://shushi-labo.booth.pm/items/9319287" },
  dantai: { name: "PTA・町内会・自治会・サークル 会計帳＆収支報告書シート", price: "580円", free: "https://shushi-labo.booth.pm/items/9320199", paid: "https://shushi-labo.booth.pm/items/9320183" },
  family: { name: "家族のお金の一覧表（口座・保険・カード・ローン・サブスク）引き継ぎシート", price: "580円", free: "https://shushi-labo.booth.pm/items/9320168", paid: "https://shushi-labo.booth.pm/items/9320151" },
  point: { name: "ポイント・マイル・電子マネー残高＆有効期限 管理シート", price: "580円", free: "https://shushi-labo.booth.pm/items/9321068", paid: "https://shushi-labo.booth.pm/items/9321047" },
  furima: { name: "フリマアプリ 売上・手数料・送料・利益 管理シート", price: "580円", free: "https://shushi-labo.booth.pm/items/9321024", paid: "https://shushi-labo.booth.pm/items/9320989" },
  kaden: { name: "家電・住宅設備の購入日・保証期限・買い替え時期 管理シート", price: "580円", free: "https://shushi-labo.booth.pm/items/9322203", paid: "https://shushi-labo.booth.pm/items/9322189" },
  taijuu: { name: "体重・体脂肪・歩数 記録シート2027（目標までの進み具合とグラフ）", price: "580円", free: "https://shushi-labo.booth.pm/items/9322166", paid: "https://shushi-labo.booth.pm/items/9322125" },
  jutaku: { name: "住宅ローン返済予定表・繰上げ返済・金利上昇シミュレーション", price: "580円", free: "https://shushi-labo.booth.pm/items/9324287", paid: "https://shushi-labo.booth.pm/items/9324267" },
  kinenbi: { name: "誕生日・記念日・プレゼント予算帳2027（家族・友人・季節の贈り物）", price: "580円", free: "https://shushi-labo.booth.pm/items/9324244", paid: "https://shushi-labo.booth.pm/items/9324220" },
  shougakukin: { name: "奨学金 返済管理シート（返済予定表・繰上げ返済・残高の見える化）", price: "580円", free: "https://shushi-labo.booth.pm/items/9325270", paid: "https://shushi-labo.booth.pm/items/9325246" },
  kuruma: { name: "車の買い替え・購入方法 総額比較シート（現金・ローン・残価設定・リース・乗り続ける）", price: "580円", free: "https://shushi-labo.booth.pm/items/9325321", paid: "https://shushi-labo.booth.pm/items/9325303" },
  kyouiku: { name: "子どもの教育費 積立計画シート（進路別の必要額・月々の積立・学資の進み具合）", price: "580円", free: "https://shushi-labo.booth.pm/items/9326128", paid: "https://shushi-labo.booth.pm/items/9326116" },
  nisa: { name: "NISA・iDeCo 積立記録帳2027（入金・評価額・年間投資枠の残り）", price: "580円", free: "https://shushi-labo.booth.pm/items/9326095", paid: "https://shushi-labo.booth.pm/items/9326076" },
  taishoku: { name: "退職・転職 お金と手続きチェックシート（保険・年金・住民税・失業給付）", price: "580円", free: "https://shushi-labo.booth.pm/items/9326876", paid: "https://shushi-labo.booth.pm/items/9326873" },
  buntan: { name: "共働き・同棲カップルの生活費 分担シート 2027（立替の月末精算・共同口座）", price: "580円", free: "https://shushi-labo.booth.pm/items/9327099", paid: "https://shushi-labo.booth.pm/items/9327089" },
  bonus: { name: "ボーナスの使い道 配分計画シート 夏冬5年（手取り見込み→貯蓄・返済・ごほうび）", price: "580円", free: "https://shushi-labo.booth.pm/items/9327505", paid: "https://shushi-labo.booth.pm/items/9327478" },
  pet: { name: "ペット保険 比較・元が取れるか計算シート 犬・猫（最大4プラン・年齢別保険料・想定医療費）", price: "580円", free: "https://shushi-labo.booth.pm/items/9328125", paid: "https://shushi-labo.booth.pm/items/9328106" },
  myhome: { name: "マイホーム購入 頭金・諸費用 貯蓄計画シート（自己資金の逆算・積立記録・返済チェック）", price: "580円", free: "https://shushi-labo.booth.pm/items/9328715", paid: "https://shushi-labo.booth.pm/items/9328702" },
  zeikin: { name: "税金・保険料の年間支払いカレンダー2027（住民税・固定資産税・自動車税・国保・年金・保険）", price: "580円", free: "https://shushi-labo.booth.pm/items/9329446", paid: "https://shushi-labo.booth.pm/items/9329422" },
  kounetsu: { name: "光熱費（電気・ガス・水道）記録＆前年比較シート2027", price: "580円", free: "https://shushi-labo.booth.pm/items/9330156", paid: "https://shushi-labo.booth.pm/items/9330123" },
  shuzen: { name: "住まいのメンテナンス（修繕）積立計画シート", price: "580円", free: "https://shushi-labo.booth.pm/items/9330899", paid: "https://shushi-labo.booth.pm/items/9330881" },
  kakutei: { name: "確定申告 書類そろえチェックシート2027（ケース別の必要書類・入手先・提出前チェック）", price: "480円", free: "https://shushi-labo.booth.pm/items/9357771", paid: "https://shushi-labo.booth.pm/items/9357751" },
  juken: { name: "受験費用・入学金 支払いスケジュール管理シート2027", price: "580円", free: "https://shushi-labo.booth.pm/items/9359626", paid: "https://shushi-labo.booth.pm/items/9359615" },
  hoken: { name: "保険の見直し 一覧＆必要保障額チェックシート2027", price: "580円", free: "https://shushi-labo.booth.pm/items/9362316", paid: "https://shushi-labo.booth.pm/items/9362293" },
};

// Gumroad（英語ページ用の自作シートの案内。free があれば無料版を主ボタンにする）
export const gumroad = {
  power: { name: "Power Station Runtime Planner", price: "$7", url: "https://cloudlabouchi.gumroad.com/l/power-station-runtime-planner" },
  print3d: { name: "3D Print Cost Calculator", price: "$9", url: "https://cloudlabouchi.gumroad.com/l/3d-print-cost-calculator", free: "https://cloudlabouchi.gumroad.com/l/3d-print-cost-calculator-free" },
  filament: { name: "3D Printer Filament Inventory & Print Job Log", price: "$6", url: "https://cloudlabouchi.gumroad.com/l/filament-inventory-job-log" },
  electricity: { name: "Home Electricity Cost & Appliance kWh Tracker", price: "$6", url: "https://cloudlabouchi.gumroad.com/l/electricity-cost-tracker", free: "https://cloudlabouchi.gumroad.com/l/electricity-cost-tracker-free" },
  toolBattery: { name: "Power Tool Battery & Tool Inventory", price: "$6", url: "https://cloudlabouchi.gumroad.com/l/tool-battery-inventory" },
  offgrid: { name: "Off-Grid Solar Sizing Calculator", price: "$9", url: "https://cloudlabouchi.gumroad.com/l/off-grid-solar-sizing" },
  ev: { name: "Home EV Charging Cost & Cost-per-Mile Tracker", price: "$7", url: "https://cloudlabouchi.gumroad.com/l/ev-charging-cost-tracker", free: "https://cloudlabouchi.gumroad.com/l/ev-charging-cost-tracker-free" },
  landlord: { name: "Landlord Rental Property Tracker", price: "$10", url: "https://cloudlabouchi.gumroad.com/l/landlord-rental-tracker" },
  rv: { name: "RV & Camper Maintenance Log + Trip Budget Planner", price: "$9", url: "https://cloudlabouchi.gumroad.com/l/rv-maintenance-trip-budget" },
  homeGym: { name: "Home Gym Workout Log & Strength Progress Tracker", price: "$6", url: "https://cloudlabouchi.gumroad.com/l/home-gym-workout-log" },
  homeMaint: { name: "Home Maintenance Schedule & Appliance Warranty Tracker", price: "$6", url: "https://cloudlabouchi.gumroad.com/l/home-maintenance-tracker" },
  freelancer: { name: "Freelancer & Variable Income Budget Planner", price: "$9", url: "https://cloudlabouchi.gumroad.com/l/freelancer-variable-income-budget", free: "https://cloudlabouchi.gumroad.com/l/freelancer-variable-income-budget-free" },
  paycheck: { name: "Paycheck Budget Planner", price: "$9", url: "https://cloudlabouchi.gumroad.com/l/paycheck-budget-planner", free: "https://cloudlabouchi.gumroad.com/l/paycheck-budget-planner-free" },
  printShop: { name: "3D Print Shop Profit Tracker", price: "$9", url: "https://cloudlabouchi.gumroad.com/l/print-shop-profit-tracker", free: "https://cloudlabouchi.gumroad.com/l/print-shop-profit-tracker-free" },
  bowling: { name: "Bowling League Manager", price: "$9", url: "https://cloudlabouchi.gumroad.com/l/bowling-league-manager", free: "https://cloudlabouchi.gumroad.com/l/bowling-league-manager-free" },
  seTax: { name: "Self-Employed Quarterly Tax & Expense Tracker 2026", price: "$9", url: "https://cloudlabouchi.gumroad.com/l/self-employed-quarterly-tax-tracker", free: "https://cloudlabouchi.gumroad.com/l/self-employed-quarterly-tax-tracker-free" },
  mileage: { name: "Business Mileage Log 2026 & 2027", price: "$5", url: "https://cloudlabouchi.gumroad.com/l/business-mileage-log-2026" },
  hsaExpense: { name: "HSA & Medical Expense Receipt Tracker", price: "$7", url: "https://cloudlabouchi.gumroad.com/l/hsa-medical-expense-tracker", free: "https://cloudlabouchi.gumroad.com/l/hsa-medical-expense-tracker-free" },
  taxDocs: { name: "2026 Tax Document Organizer & Checklist", price: "$5", url: "https://cloudlabouchi.gumroad.com/l/tax-document-organizer-2026", free: "https://cloudlabouchi.gumroad.com/l/tax-document-organizer-2026-free" },
  netWorth: { name: "Net Worth Tracker", price: "$6", url: "https://cloudlabouchi.gumroad.com/l/net-worth-tracker", free: "https://cloudlabouchi.gumroad.com/l/net-worth-tracker-free" },
};

// 公開するツール（検証担当の判定が「合格」になったものだけをここに足す）。
// ここに無いツールはビルドに出ない（開発中・検証中のものが公開されないように）。
export const published = [
  "portable-power-capacity",
  "mah-wh",
  "3d-print-cost",
  "filament-length-weight",
  "denkidai",
  "teiden-sonae",
  "solar-charge-time",
  "cat-calorie",
  "tool-battery-wh",
  "desk-height",
  // 第3弾（2026-12-02〜）
  "iryouhi-koujo",
  "torque-convert",
  "nas-raid",
  "ups-runtime",
  "transfer-time",
  "power-strip",
  "exercise-calorie",
  "pace-speed",
  "monitor-size",
  "neko-age",
  // 第4弾（2026-12-03〜）
  "zeikomi",
  "shokuhin-shouhizei-1pct",
  "nefuda-1pct",
  "shouhizei-2wari",
  "otc-ruiji-futan",
  "gensen-hyou-2027",
  "booth-fee",
  "dojin-profit",
  "nenpi",
  "watt-ampere",
  "paint-amount",
  "bmi",
  "kiso-taisha",
  "protein",
  "tatami-m2",
  // 第5弾（2026-12-06〜）
  "furusato-jougen",
  "shotokuzei",
  "fukugyou-shinkoku",
  "taishokukin-zei",
  "jidou-teate",
  "chintai-shoki",
  "juken-hiyou",
  "nenrei-hayami",
  "wareki",
  "nissuu",
  // 第7弾（2026-12-06〜）
  "genka-shoukyaku",
  "kaji-anbun",
  "jutaku-loan-koujo",
  "shitsugyou-teate",
  "ikukyu-kyufu",
  "shussan-teate",
  "tedori-nenshu",
  "loan-hensai",
  "jikyu-nenshu",
  "waribiki",
  // 第8弾（2026-12-06〜）※ shouhizei-2wari は端数処理を確認して 2026-12-21 に公開
  "gensen-choushu",
  "kojin-jigyouzei",
  "aoiro-koujo",
  "haigusha-koujo",
  "seimei-hoken-koujo",
  "jishin-hoken-koujo",
  "ideco-setsuzei",
  "kabu-zei",
  "nenkin-zei",
  // 第9弾（2026-12-06、冬の暖房・家電）
  "toyu-nissuu",
  "danbou-hikaku",
  "kaden-kaikae",
  "led-denkidai",
  "aircon-tatami",
  "kashitsuki-tatami",
  "ofuro-kosuto",
  // 年末（年賀状）
  "nengajou-maisuu",
  // 新年（家計）
  "tokubetsuhi-tsumitate",
  // 年始の固定費見直し
  "subsc-nengaku",
  "koteihi-minaoshi",
  "tsuushinhi-hikaku",
  // 防災・介護
  "bousai-bichiku",
  "rolling-stock",
  "kaigo-iryou-hiyou",
  // 団体会計・家族のお金
  "kaihi-kurikoshi",
  "hoken-nenbarai",
  "loan-kansai",
  // フリマ・ポイント
  "furima-rieki",
  "point-kanzan",
  // 家電の保証・買い替え・体重
  "hoshou-kigen",
  "kaden-tsumitate",
  "taijuu-pace",
  // 住宅ローン・記念日
  "kinri-joushou",
  "kuriage-hensai",
  "kinenbi-hizuke",
  // 奨学金・車
  "shougakukin-hensai",
  "shougakukin-kuriage",
  "kuruma-kounyu-hikaku",
  "kuruma-norikae",
  // 教育費・NISA
  "kyouikuhi-mokuyasu",
  "kyouikuhi-tsumitate",
  "nisa-waku",
  // 退職・転職
  "kenpo-taishokugo",
  // 生活費の分担
  "seikatsuhi-buntan",
  // ボーナス
  "bonus-haibun",
  // ペット保険
  "pet-hoken",
  // マイホーム
  "myhome-atamakin",
  // 税金・保険料の取り分け
  "zeikin-toriwake",
  // 光熱費の前年比較
  "kounetsuhi-zennen-hikaku",
  // 住まいの修繕の積立
  "shuzen-tsumitate",
  // 電源の寿命コスト（2026-12-23）
  "portable-power-jumyou-cost",
  // 録画の日数（2026-12-23）
  "rokuga-nissuu",
  // 写真の枚数・動画の時間（2026-12-23）
  "shashin-nanmai",
  // 丸ノコの切込み深さ（2026-12-24）
  "marunoko-kirikomi",
  // マキタ18Vの充電時間（2026-12-24）
  "makita-juuden-jikan",
  // 自動給餌器のフードは何日分（2026-12-24）
  "kyujiki-nannichi",
  // 3Dプリンターに入るサイズ（2026-12-24）
  "3d-print-size",
  // カセットボンベ2本（2026-12-24）
  "cassette-stove-jikan",
  "cassette-bombe-nanbon",
  "curtain-size",
  "sentakuki-youryou",
  // 計算ページ3つ（2026-12-24 夕方）
  "poe-kyuuden",
  "engine-oil-koukan",
  "bowling-average",
  // 退職の計算ページ2つ（2026-12-25）
  "taishoku-kanpu",
  "taishoku-juminzei",
  // 春の計算3本（2026-12-25。1月の予定から前倒し）
  "kome-nissuu",
  "genjou-kaifuku-futan",
  "jidousha-zei-tsukiwari",
  // 浄水器のカートリッジ（2026-12-25）
  "jousuiki-cartridge",
];

// ---------- 英語版（/en/） ----------
export const siteEn = {
  name: "Keisan Kobo Calculators",
  tagline: "Quick, free calculators for power, making and home life",
  description:
    "Free calculators for portable power station runtime, 3D print cost, battery capacity and more. Everything runs in your browser; nothing you enter is sent anywhere.",
  url: "https://keisan-kobo.github.io/en/", // 英語版のトップ（origin は site.url）
  base: "/en",
  lang: "en",
  amazonTag: "keisankobo-20", // Amazon.com アソシエイトのトラッキングID。空の間は Amazon セクション・表記を出さない。入ったら amazon.com の検索リンク（rel="sponsored nofollow"）と Associate 表記が出る
  contactEmail: site.contactEmail,
  since: "December 2026",
};

export const categoriesEn = [
  { key: "power", name: "Power & portable power stations" },
  { key: "fab", name: "3D printing & making" },
  { key: "money", name: "Money & taxes" },
  { key: "digital", name: "Computers & home servers" },
  { key: "life", name: "Home, health & pets" },
  { key: "vehicle", name: "EVs, RVs & driving" },
  { key: "fitness", name: "Fitness & hobbies" },
];

// 公開する英語ツール（src/en/tools/<slug>/）。検証合格したものだけ足す。
export const publishedEn = ["power-station-runtime", "mah-to-wh", "solar-charge-time", "3d-print-cost", "filament-length-weight", "ups-runtime", "transfer-time", "monitor-size", "torque-converter", "tool-battery-wh", "battery-runtime", "solar-panel-size", "electricity-cost", "watts-amps", "paint-calculator",
  // 英語 第3弾（2026-12-06〜）
  "ev-charging-cost", "ev-charging-time", "rv-trip-fuel-cost", "rv-tank-days", "mulch-calculator",
  "rental-cash-flow", "rent-proration", "freelance-hourly-rate", "self-employment-tax", "etsy-fee-calculator",
  "one-rep-max", "barbell-plates", "home-gym-vs-membership", "bowling-handicap", "3d-print-selling-price",
  // 英語 第4弾 US tax season（2026-12-06〜）
  "quarterly-estimated-tax", "home-office-deduction", "mileage-deduction", "rental-depreciation",
  "standard-deduction", "tax-bracket-calculator", "child-tax-credit",
  "hsa-contribution", "retirement-contribution", "capital-gains-tax",
];
