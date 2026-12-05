// 給与の年収から所得税・住民税の目安（純粋関数。ブラウザと Node の両方で使う）
// 対象は令和8年分（2026年分）の所得税と、令和9年度（2027年度）の住民税。給与1か所の人の簡易計算。
// 根拠：国税庁 No.1410（給与所得控除）/ No.1199（基礎控除）/ No.1180（扶養控除）/ No.2260（税率）、総務省「個人住民税」。
// 金額はすべて円。

import { incomeTax, rateOf, salaryIncome } from "../iryouhi-koujo/calc.js";

export { incomeTax, rateOf, salaryIncome };

export const SOCIAL_RATE = 0.15; // 社会保険料の目安（年収×約15%）。あくまで目安
export const RESIDENT_RATE = 0.1; // 住民税の所得割（標準 10%）
export const PER_CAPITA = 5000; // 均等割の目安（標準 4,000円＋森林環境税 1,000円）

// 扶養控除（所得税 / 住民税）。調整控除に使う差額もここから出す。
export const DEPENDENT = {
  general: { name: "一般", tax: 380000, res: 330000 },
  specific: { name: "特定（19歳以上23歳未満）", tax: 630000, res: 450000 },
  elderCohab: { name: "老人（70歳以上・同居の老親等）", tax: 580000, res: 450000 },
  elder: { name: "老人（70歳以上・同居老親等以外）", tax: 480000, res: 380000 },
};

const empty = (v) => v === undefined || v === null || v === "";
const NG = (reason) => ({ valid: false, reason });
const floor1000 = (x) => Math.floor(x / 1000) * 1000;
const floor100 = (x) => Math.floor(Math.round(x * 1e6) / 1e6 / 100) * 100;

function nonneg(v, def = 0) {
  if (empty(v)) return def;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : NaN;
}
const count = (v) => {
  const n = nonneg(v, 0);
  return Number.isFinite(n) ? Math.floor(n) : NaN;
};

/**
 * 所得税の基礎控除（令和8年分）。合計所得金額で決まる。国税庁 No.1199。
 * 489万円以下 104万／655万円以下 67万／2,350万円以下 62万／2,400万円以下 48万／2,450万円以下 32万／2,500万円以下 16万／超 0
 */
export function basicDeductionTax(totalIncome) {
  const t = totalIncome;
  if (t <= 4890000) return 1040000;
  if (t <= 6550000) return 670000;
  if (t <= 23500000) return 620000;
  if (t <= 24000000) return 480000;
  if (t <= 24500000) return 320000;
  if (t <= 25000000) return 160000;
  return 0;
}

/** 住民税の基礎控除（43万円。合計所得が2,400万円超で段階的に減る）。 */
export function basicDeductionResident(totalIncome) {
  const t = totalIncome;
  if (t <= 24000000) return 430000;
  if (t <= 24500000) return 290000;
  if (t <= 25000000) return 150000;
  return 0;
}

/** 社会保険料。入力があればそれ、空欄なら年収×15%の目安（円未満切り捨て）。 */
export function socialInsurance(revenue, input) {
  if (!empty(input)) return Math.floor(Number(input));
  return Math.floor(revenue * SOCIAL_RATE);
}

/** 所得税額（復興特別所得税込み）。課税所得は千円未満切り捨てずみで渡す。 */
export function incomeTaxWithReconstruction(taxable) {
  const base = incomeTax(taxable);
  return base + Math.floor(base * 0.021);
}

/**
 * @param {object} p
 * @param {number} p.revenue        給与の年収（支払金額）【必須】
 * @param {number} [p.social]       社会保険料（空欄=年収×15%の目安）
 * @param {number} [p.general]      一般の控除対象扶養親族の人数
 * @param {number} [p.specific]     特定扶養親族
 * @param {number} [p.elderCohab]   老人扶養親族（同居老親等）
 * @param {number} [p.elder]        老人扶養親族（それ以外）
 * @param {number} [p.otherTax]     その他の所得控除（所得税用。配偶者控除・生命保険料控除など。空欄=0）
 * @param {number} [p.otherRes]     その他の所得控除（住民税用。空欄なら所得税用と同額）
 */
export function estimate(p = {}) {
  if (empty(p.revenue)) return NG("給与の年収を入れてください。");
  const sal = salaryIncome(p.revenue);
  if (!sal.valid) return sal;
  const revenue = Number(p.revenue);
  const socialIn = nonneg(p.social, null);
  const n = {
    general: count(p.general),
    specific: count(p.specific),
    elderCohab: count(p.elderCohab),
    elder: count(p.elder),
  };
  const otherTax = nonneg(p.otherTax, 0);
  const otherRes = empty(p.otherRes) ? otherTax : nonneg(p.otherRes, 0);
  if (Number.isNaN(socialIn) || Object.values(n).some(Number.isNaN) || Number.isNaN(otherTax) || Number.isNaN(otherRes))
    return NG("0 以上の数で入れてください。");

  const social = socialIn === null ? socialInsurance(revenue, "") : Math.floor(socialIn);
  const socialIsEstimate = socialIn === null;
  const income = Math.floor(sal.income); // 給与所得（合計所得金額として扱う）

  // 扶養控除
  let depTax = 0;
  let depRes = 0;
  let diffSum = 0; // 調整控除の人的控除の差（基礎控除の差 5万円を含む）
  for (const k of Object.keys(DEPENDENT)) {
    depTax += n[k] * DEPENDENT[k].tax;
    depRes += n[k] * DEPENDENT[k].res;
    diffSum += n[k] * (DEPENDENT[k].tax - DEPENDENT[k].res);
  }
  diffSum += 50000; // 基礎控除の差（所得税48万−住民税43万として法定の5万円）

  // 所得税
  const basicTax = basicDeductionTax(income);
  const deductTax = social + basicTax + depTax + otherTax;
  const taxable = floor1000(Math.max(0, income - deductTax));
  const pct = rateOf(taxable);
  const taxBase = incomeTax(taxable);
  const tax = incomeTaxWithReconstruction(taxable);

  // 住民税（所得割＋均等割）
  const basicRes = basicDeductionResident(income);
  const deductRes = social + basicRes + depRes + otherRes;
  const residentTaxable = floor1000(Math.max(0, income - deductRes));
  const gross = residentTaxable * RESIDENT_RATE; // 調整控除前の所得割
  let adjust = 0; // 調整控除（簡易）
  if (income <= 25000000 && residentTaxable > 0) {
    adjust =
      residentTaxable <= 2000000
        ? Math.min(diffSum, residentTaxable) * 0.05
        : Math.max(diffSum - (residentTaxable - 2000000), 50000) * 0.05;
    adjust = Math.floor(adjust);
  }
  const shotokuwari = residentTaxable > 0 ? Math.max(0, floor100(gross - adjust)) : 0;
  // 均等割は所得が非課税限度額以下なら課されないが、ここでは簡易に、所得割が出る人だけに加える
  const residentTotal = shotokuwari > 0 ? shotokuwari + PER_CAPITA : 0;

  const totalBurden = tax + residentTotal;
  return {
    valid: true,
    revenue,
    salaryDeduction: sal.deduction,
    income,
    social,
    socialIsEstimate,
    basicTax,
    depTax,
    otherTax,
    deductTax,
    taxable,
    pct,
    taxBase,
    tax,
    basicRes,
    depRes,
    deductRes,
    residentTaxable,
    gross,
    adjust,
    shotokuwari,
    perCapita: shotokuwari > 0 ? PER_CAPITA : 0,
    residentTotal,
    totalBurden,
    takeHome: Math.max(0, revenue - social - totalBurden),
  };
}
