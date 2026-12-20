// 消費税の納税額の比較：2割特例（3割特例）・簡易課税・本則課税（純粋関数。ブラウザと Node の両方で使う）
// 根拠：国税庁「令和8年分 消費税及び地方消費税の確定申告の手引き」（一般用・簡易課税用）と「同（2割特例用）」、付表6（3割特例用の新しい様式を含む）。
//       付表の注意「金額の計算においては、1円未満の端数を切り捨てる」、差引税額は百円未満切り捨て、
//       地方消費税は（百円未満切り捨て後の差引税額）×22/78 を百円未満切り捨て。還付のときは百円未満を切り捨てない。
//       インボイスQ&A 問114〜117-3（2割・3割特例）、No.6505（みなし仕入率）。2026-12-21 に原文で確認。
// 扱う範囲：標準税率10%の課税売上・課税仕入れだけ。軽減税率8%、2種類以上の事業区分、売上の返還等、仕入税額の特例（インボイス経過措置）は扱わない。
// 金額は円。

export const NATIONAL_PER_MILLE = 78; // 国税 7.8%（1000分率）
export const LOCAL_NUM = 22; // 地方消費税＝国税額の 22/78
export const LOCAL_DEN = 78;

/** 簡易課税のみなし仕入率（%）と事業区分（国税庁 No.6505） */
export const DEEMED = {
  1: { rate: 90, name: "第1種（卸売業）" },
  2: { rate: 80, name: "第2種（小売業、飲食料品を扱う農林水産業）" },
  3: { rate: 70, name: "第3種（製造業・建設業・農林水産業（飲食料品以外）など）" },
  4: { rate: 60, name: "第4種（飲食店業・その他）" },
  5: { rate: 50, name: "第5種（サービス業・運輸通信業・金融保険業）" },
  6: { rate: 40, name: "第6種（不動産業）" },
};

/** 特例の区分。2割特例は令和8年9月30日を含む課税期間まで（個人は令和8年分まで）、3割特例は個人事業者の令和9年分・令和10年分 */
export const SPECIAL = {
  r8: { name: "2割特例", ratio: 20, label: "令和8年分（2割特例が使える最後の年）" },
  r9: { name: "3割特例", ratio: 30, label: "令和9年分（個人事業者の3割特例）" },
  r10: { name: "3割特例", ratio: 30, label: "令和10年分（個人事業者の3割特例）" },
};

const NG = (reason) => ({ valid: false, reason });
const empty = (v) => v === undefined || v === null || v === "";
const floor100 = (x) => Math.floor(x / 100) * 100;
const floor1000 = (x) => Math.floor(x / 1000) * 1000;

/** 納付税額（国税）：百円未満切り捨て。マイナス（還付）は円単位のまま。 */
function nationalPay(diff) {
  return diff >= 0 ? floor100(diff) : diff;
}
/** 地方消費税（譲渡割額）：国税の納付額×22/78、百円未満切り捨て。還付（マイナス）は円未満だけ切り捨て。 */
function localOf(national) {
  return national >= 0 ? floor100((national * LOCAL_NUM) / LOCAL_DEN) : -Math.floor((-national * LOCAL_NUM) / LOCAL_DEN);
}
const pack = (national) => {
  const local = localOf(national);
  return { national, local, total: national + local };
};

/**
 * @param {object} p
 * @param {number} p.sales          課税売上（1年分）
 * @param {string} p.salesBasis     "incl"（税込）| "excl"（税抜）
 * @param {number} [p.purchases]    課税仕入れ（1年分、空欄=0）
 * @param {string} [p.purchasesBasis] "incl" | "excl"
 * @param {number} p.type           簡易課税の事業区分 1〜6
 * @param {string} [p.year]         "r8" | "r9" | "r10"（空欄=r8）
 */
export function compare(p = {}) {
  if (empty(p.sales)) return NG("課税売上を入れてください。");
  const sales = Number(p.sales);
  const purchases = empty(p.purchases) ? 0 : Number(p.purchases);
  if (!Number.isFinite(sales) || sales < 0 || !Number.isFinite(purchases) || purchases < 0) return NG("0 以上の数で入れてください。");
  const type = Number(p.type);
  if (!DEEMED[type]) return NG("事業区分を選んでください。");
  const year = SPECIAL[p.year] ? p.year : "r8";
  const sp = SPECIAL[year];

  const salesExcl = p.salesBasis === "incl" ? Math.floor((sales * 100) / 110) : Math.floor(sales);
  const standard = floor1000(salesExcl); // 課税標準額
  const salesTax = Math.floor((standard * NATIONAL_PER_MILLE) / 1000); // 売上税額（国税）
  const purchTax =
    p.purchasesBasis === "excl"
      ? Math.floor((purchases * NATIONAL_PER_MILLE) / 1000) // 税抜 × 7.8%
      : Math.floor((purchases * NATIONAL_PER_MILLE) / 1100); // 税込 × 7.8/110（国税庁 No.6351）

  const honsoku = pack(nationalPay(salesTax - purchTax));
  const deemedRate = DEEMED[type].rate;
  const kani = pack(nationalPay(salesTax - Math.floor((salesTax * deemedRate) / 100)));
  const special = pack(nationalPay(salesTax - Math.floor((salesTax * (100 - sp.ratio)) / 100)));

  const methods = [
    { key: "special", name: `${sp.name}（売上税額の${sp.ratio / 10}割）`, ...special },
    { key: "kani", name: `簡易課税（みなし仕入率 ${deemedRate}%）`, ...kani },
    { key: "honsoku", name: "本則課税（実際の仕入税額を控除）", ...honsoku },
  ];
  const min = Math.min(...methods.map((m) => m.total));
  const cheapest = methods.filter((m) => m.total === min).map((m) => m.key); // 同額なら複数
  const warnings = [];
  if (salesExcl > 50000000) warnings.push("課税売上が5,000万円を超えています。簡易課税は、基準期間（2年前）の課税売上高が5,000万円以下のときだけ使えます。");
  if (salesExcl > 10000000) warnings.push("課税売上が1,000万円を超えています。2割・3割特例は、基準期間（2年前）の課税売上高が1,000万円を超えると使えません。");
  return {
    valid: true,
    year,
    special: sp,
    type,
    typeName: DEEMED[type].name,
    deemedRate,
    salesExcl,
    standard,
    salesTax,
    purchTax,
    methods,
    cheapest,
    min,
    warnings,
  };
}
