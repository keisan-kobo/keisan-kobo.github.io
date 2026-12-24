// 退職金（退職手当等）の税金の目安（純粋関数。ブラウザと Node の両方で使う）
// 根拠：国税庁 タックスアンサー No.1420（退職金を受け取ったとき）、No.2260（所得税の速算表・復興特別所得税）、
// 総務省「平成25年1月1日以降の退職所得に対する住民税の特別徴収」。金額は円。
// 「退職所得の受給に関する申告書」を出した場合の源泉徴収（＝本ツールの計算）で原則精算される。

export const DISABILITY_ADD = 1000000; // 障害者になったことによる退職の加算
export const SHORT_LIMIT = 3000000; // 短期退職手当等：半分にしない部分の境目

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

const empty = (v) => v === undefined || v === null || v === "";
const NG = (reason) => ({ valid: false, reason });
const floor1000 = (x) => Math.floor(x / 1000) * 1000;

/** 勤続年数（年・月）→ 1年未満の端数を切り上げた年数（最低1年）。 */
export function serviceYears(years, months = 0) {
  const total = Number(years) * 12 + Number(months);
  return Math.max(1, Math.ceil(total / 12));
}

/** 退職所得控除額。 */
export function retirementDeduction(yearsRounded, disability = false) {
  const y = yearsRounded;
  let d = y <= 20 ? Math.max(800000, 400000 * y) : 8000000 + 700000 * (y - 20);
  if (disability) d += DISABILITY_ADD;
  return d;
}

/** 速算表による所得税額（復興特別所得税を除く）。課税所得は千円未満切り捨てて使う。 */
export function incomeTax(taxable) {
  const t = floor1000(Math.max(0, taxable));
  if (t <= 0) return 0;
  let b = BRACKETS[0];
  for (const x of BRACKETS) if (t >= x.from) b = x;
  return Math.max(0, Math.floor((t * b.pct) / 100) - b.sub);
}

/**
 * 退職金の税金の目安。
 * @param {object} p
 * @param {number} p.payment    退職手当等の収入金額（源泉徴収される前の額）【必須】
 * @param {number} p.years      勤続年数の「年」【必須】
 * @param {number} [p.months]   勤続年数の「月」（0〜11、空欄=0）
 * @param {boolean} [p.disability] 障害者になったことが直接の原因の退職（+100万円）
 * @param {"employee"|"officer"} [p.role] 一般の従業員 / 役員等（役員等勤続年数で入力）
 */
export function retirementTax(p = {}) {
  if (empty(p.payment)) return NG("退職金の額を入れてください。");
  if (empty(p.years)) return NG("勤続年数（年）を入れてください。");
  const payment = Number(p.payment);
  const years = Number(p.years);
  const months = empty(p.months) ? 0 : Number(p.months);
  if (![payment, years, months].every(Number.isFinite)) return NG("数字で入れてください。");
  if (payment < 0 || years < 0 || months < 0) return NG("0 以上の数で入れてください。");
  if (years > 60) return NG("勤続年数は「年」で入れてください（30年なら 30）。60年を超える場合は、このツールの対象外です。");
  if (months > 11) return NG("勤続の「月」は 0〜11 で入れてください。");
  const role = p.role === "officer" ? "officer" : "employee";
  const disability = Boolean(p.disability);

  const y = serviceYears(Math.floor(years), Math.floor(months));
  const deduction = retirementDeduction(y, disability);
  const diff = Math.max(0, Math.floor(payment) - deduction); // 収入 − 控除

  // 課税の種類：役員等の短期（5年以下）は2分の1なし、従業員の短期（5年以下）は300万円超の部分だけ2分の1なし
  let kind = "normal";
  if (y <= 5) kind = role === "officer" ? "officer" : "short";
  let income; // 退職所得の金額
  if (kind === "officer") income = diff;
  else if (kind === "short") income = diff <= SHORT_LIMIT ? Math.floor(diff / 2) : SHORT_LIMIT / 2 + (diff - SHORT_LIMIT);
  else income = Math.floor(diff / 2);
  const taxable = floor1000(income); // 課税退職所得金額

  const base = incomeTax(taxable); // 基準所得税額
  const recon = Math.floor((base * 21) / 1000); // 復興特別所得税 2.1%（円未満切り捨て）
  const tax = base + recon;
  const city = Math.floor((taxable * 6) / 100 / 100) * 100; // 市町村民税 6%（百円未満切り捨て）
  const pref = Math.floor((taxable * 4) / 100 / 100) * 100; // 道府県民税 4%（百円未満切り捨て）
  const resident = city + pref;
  const noForm = Math.floor((Math.floor(payment) * 2042) / 10000); // 申告書なし：収入の 20.42%（確定申告で精算）

  return {
    valid: true,
    years: y,
    deduction,
    diff,
    kind,
    income,
    taxable,
    baseTax: base,
    recon,
    incomeTax: tax,
    city,
    pref,
    resident,
    totalTax: tax + resident,
    net: Math.floor(payment) - tax - resident,
    noFormWithholding: noForm,
    zeroTax: taxable === 0,
  };
}
