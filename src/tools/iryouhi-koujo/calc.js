// 医療費控除の還付金（所得税）・翌年の住民税の軽減額の目安（純粋関数。ブラウザと Node の両方で使う）
// 2026年分（令和8年分）。根拠は国税庁 タックスアンサー No.1120 / 1129 / 1410 / 2260（令和8年4月1日現在法令等）。
// 金額はすべて円。円未満は切り捨て。

export const FUKKO = 1.021; // 復興特別所得税を含める係数（基準所得税額の 2.1%）
export const RESIDENT_RATE = 0.1; // 住民税の所得割（標準的な税率 10%）の目安
export const MED_CAP = 2000000; // 医療費控除の上限 200万円
export const SELFMED_BASE = 12000; // セルフメディ：差し引く額
export const SELFMED_CAP = 88000; // セルフメディ：上限

// 所得税の速算表（課税所得の下限, 税率%, 控除額）
export const BRACKETS = [
  { from: 0, pct: 5, sub: 0 },
  { from: 1950000, pct: 10, sub: 97500 },
  { from: 3300000, pct: 20, sub: 427500 },
  { from: 6950000, pct: 23, sub: 636000 },
  { from: 9000000, pct: 33, sub: 1536000 },
  { from: 18000000, pct: 40, sub: 2796000 },
  { from: 40000000, pct: 45, sub: 4796000 },
];
export const RATES = BRACKETS.map((b) => b.pct);

const empty = (v) => v === undefined || v === null || v === "";
const NG = (reason) => ({ valid: false, reason });
// 円に直した値を整数にそろえる（浮動小数点の誤差で 1円ずれないように先に丸めて切り捨て）
const floorYen = (x) => Math.floor(Math.round(x * 1e6) / 1e6);
const floor1000 = (x) => Math.floor(x / 1000) * 1000;

// 空欄は defaultValue、数字でなければ NaN
function opt(v, defaultValue) {
  if (empty(v)) return defaultValue;
  const n = Number(v);
  return Number.isFinite(n) ? n : NaN;
}

/** 課税所得（円）から所得税率（%）。0 以下は 5%（最低税率）として扱う。 */
export function rateOf(taxable) {
  let r = BRACKETS[0];
  for (const b of BRACKETS) if (taxable >= b.from) r = b;
  return r.pct;
}

/** 速算表による所得税額（復興特別所得税を除く、円未満切り捨て）。課税所得は千円未満切り捨てて使う。 */
export function incomeTax(taxable) {
  const t = floor1000(Math.max(0, taxable));
  if (t <= 0) return 0;
  const b = BRACKETS[BRACKETS.findIndex((x) => rateOf(t) === x.pct)];
  return Math.max(0, Math.floor((t * b.pct) / 100) - b.sub);
}

/**
 * 給与の年収（収入金額）から給与所得（給与所得控除後の金額）を出す。令和8年分・令和9年分の給与所得控除額による目安。
 * 年収 660万円未満は本来は所得税法の別表第五で求めるため、ここは式による目安（数百円〜数千円の差が出ることがある）。
 */
export function salaryIncome(revenue) {
  const r = Number(revenue);
  if (empty(revenue) || !Number.isFinite(r) || r < 0) return NG("給与の年収を 0 以上の数で入れてください。");
  let ded;
  if (r <= 2200000) ded = 740000;
  else if (r <= 3600000) ded = r * 0.3 + 80000;
  else if (r <= 6600000) ded = r * 0.2 + 440000;
  else if (r <= 8500000) ded = r * 0.1 + 1100000;
  else ded = 1950000;
  ded = floorYen(ded);
  return { valid: true, deduction: ded, income: Math.max(0, r - ded) };
}

/**
 * 通常の医療費控除額。
 * @param {number} paid       1年間に支払った医療費
 * @param {number} reimbursed 保険金などで補てんされる金額（医療費を超える分は引かない）
 * @param {number} income     総所得金額等
 */
export function medicalDeduction(paid, reimbursed, income) {
  const net = Math.max(0, paid - Math.min(Math.max(reimbursed, 0), paid));
  const threshold = Math.min(100000, income / 20); // 10万円 or 総所得金額等の 5%
  const ded = Math.min(MED_CAP, Math.max(0, floorYen(net - threshold)));
  return { net, threshold: Math.ceil(threshold), deduction: ded }; // 表示は切り上げ（控除額＝切り捨てと矛盾しないように）
}

/** セルフメディケーション税制の控除額（購入額は補てん分を除いた自己負担額）。 */
export function selfMedDeduction(purchase) {
  return Math.min(SELFMED_CAP, Math.max(0, Math.floor(purchase) - SELFMED_BASE));
}

/** 所得税の基礎控除（令和8年分・9年分。国税庁 No.1199）。2,350万円を超える人は、ここでは扱わない（NaN）。 */
export function basicDeduction(income) {
  if (income <= 4890000) return 1040000;
  if (income <= 6550000) return 670000;
  if (income <= 23500000) return 620000;
  return NaN;
}

/**
 * 住民税で医療費控除が効く上限（住民税の課税所得の目安）。所得控除の合計のうち基礎控除を、所得税の額から住民税の43万円に入れ替える。
 * 生命保険料控除などの、所得税と住民税の差は入らない目安。所得45万円以下は、住民税がかからない人が多いので 0。
 */
export function residentLimit(income, deductions) {
  if (income <= 450000) return 0;
  const basic = basicDeduction(income);
  if (deductions === null || Number.isNaN(basic)) return Infinity;
  return Math.max(0, income - Math.max(0, deductions - basic) - 430000);
}

/** 控除額から、所得税の還付の目安（復興特別所得税込み）と住民税の軽減の目安。 */
export function effect(deduction, pct, taxable, resLimit = Infinity) {
  const known = Number.isFinite(taxable);
  const d = known ? Math.min(deduction, floor1000(Math.max(0, taxable))) : deduction; // 課税所得を超える分は効かない
  const simple = Math.floor((d * pct * 1021) / 100000);
  const resident = Math.floor(floorYen(Math.min(deduction, resLimit) * RESIDENT_RATE)); // 所得税の課税所得ではなく、住民税の課税所得で頭打ちにする
  let bracket = NaN;
  if (known) {
    const t = floor1000(Math.max(0, taxable));
    const after = floor1000(Math.max(0, t - deduction));
    bracket = Math.floor(((incomeTax(t) - incomeTax(after)) * 1021) / 1000);
  }
  return { effective: d, simple, bracket, resident };
}

/**
 * 医療費控除 vs セルフメディケーション税制の比較までまとめて計算。
 * @param {object} p
 * @param {number} p.paid         支払った医療費【必須】
 * @param {number} [p.reimbursed] 補てんされる金額（空欄=0）
 * @param {number} p.income       総所得金額等【必須】
 * @param {number} [p.deductions] 所得控除の合計額（源泉徴収票。空欄なら課税所得は不明）
 * @param {number|string} [p.pct] 所得税率（%）。空欄・"auto" なら課税所得から判定
 * @param {number} [p.otc]        セルフメディの対象医薬品の購入額（自己負担）。空欄=0
 */
export function refund(p = {}) {
  if (empty(p.paid)) return NG("支払った医療費を入れてください。");
  if (empty(p.income)) return NG("総所得金額等を入れてください。");
  const paid = Number(p.paid);
  const reimb = opt(p.reimbursed, 0);
  const income = Number(p.income);
  const deductions = opt(p.deductions, null);
  const otc = opt(p.otc, 0);
  if (![paid, reimb, income, otc].every(Number.isFinite) || (deductions !== null && !Number.isFinite(deductions)))
    return NG("数字で入れてください。");
  if (paid < 0 || reimb < 0 || income < 0 || otc < 0 || (deductions !== null && deductions < 0))
    return NG("0 以上の数で入れてください。");

  const taxable = deductions === null ? NaN : floor1000(Math.max(0, income - deductions));
  let pct;
  let pctAuto = false;
  if (Number.isFinite(taxable) || empty(p.pct) || p.pct === "auto") {
    // 課税所得がわかるときは、選んだ税率より課税所得からの判定を優先する
    if (!Number.isFinite(taxable)) return NG("所得税率を選ぶか、所得控除の合計額（源泉徴収票）を入れてください。");
    pct = rateOf(taxable);
    pctAuto = true;
  } else {
    pct = Number(p.pct);
    if (!RATES.includes(pct)) return NG("所得税率は 5・10・20・23・33・40・45% から選んでください。");
  }

  const med = medicalDeduction(paid, reimb, income);
  const selfDed = selfMedDeduction(otc);
  const resLimit = residentLimit(income, deductions);
  const medEffect = effect(med.deduction, pct, taxable, resLimit);
  const selfEffect = effect(selfDed, pct, taxable, resLimit);
  const mainRefund = (e) => (Number.isFinite(e.bracket) ? e.bracket : e.simple);
  return {
    valid: true,
    pct,
    pctAuto,
    taxable,
    med: { ...med, ...medEffect, refund: mainRefund(medEffect) },
    self: { deduction: selfDed, ...selfEffect, refund: mainRefund(selfEffect) },
    better: med.deduction === 0 && selfDed === 0 ? "none" : med.deduction >= selfDed ? "med" : "self",
  };
}
