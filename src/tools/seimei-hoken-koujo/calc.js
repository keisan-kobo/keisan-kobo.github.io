// 生命保険料控除（新制度・旧制度）の目安（純粋関数。ブラウザと Node の両方で使う）
// 根拠：国税庁 No.1140（令和8年4月1日現在法令等）。所得税は合計12万円上限。
// 住民税は端数処理が公式資料で確認できていないため扱わない（上限は合計7万円。福岡市の案内・令和8年度分）。
// 23歳未満の扶養親族がいる人の特例（令和8・9年分）は、新契約の一般の生命保険料だけ。租税特別措置法41条の15の5。
// 住民税（地方税法34条・314条の2）には同じ特例がない（2026-12-25 に、2028年1月時点の条文まで確認）。1円未満の端数は、国税庁の確定申告の手引き（令和7年分）に従い切り上げ。
// 金額はすべて円。

import { taxSaving, taxableBefore } from "../haigusha-koujo/calc.js";

export { taxSaving, taxableBefore };

export const TAX_CAP = 120000; // 所得税の合計上限

// 国税庁（令和7年分 確定申告の手引き）：1円未満の端数は切り上げて差し支えない
const ceilYen = (x) => Math.ceil(Math.round(x * 1e6) / 1e6);

// 所得税：新契約（一般・介護医療・個人年金）
export function newTax(x) {
  if (x <= 0) return 0;
  if (x <= 20000) return x;
  if (x <= 40000) return ceilYen(x / 2 + 10000);
  if (x <= 80000) return ceilYen(x / 4 + 20000);
  return 40000;
}
// 所得税：新契約の一般の生命保険料で、23歳未満の扶養親族がいる人（令和8・9年分）
export function newTaxChild(x) {
  if (x <= 0) return 0;
  if (x <= 30000) return x;
  if (x <= 60000) return ceilYen(x / 2 + 15000);
  if (x <= 120000) return ceilYen(x / 4 + 30000);
  return 60000;
}
// 所得税：旧契約（一般・個人年金）
export function oldTax(x) {
  if (x <= 0) return 0;
  if (x <= 25000) return x;
  if (x <= 50000) return ceilYen(x / 2 + 12500);
  if (x <= 100000) return ceilYen(x / 4 + 25000);
  return 50000;
}
/**
 * 一般生命 or 個人年金の1区分（所得税）。新と旧の両方があるときは国税庁の表のとおり。
 * @param {number} n 新契約の保険料
 * @param {number} o 旧契約の保険料
 * @param {boolean} [child] 一般の区分で、23歳未満の扶養親族がいるか。旧の額にかかわらず新旧の合計（最高6万円）
 */
export function categoryTax(n, o, child = false) {
  const nd = child ? newTaxChild(n) : newTax(n);
  const od = oldTax(o);
  if (child && n > 0 && o > 0) return Math.min(60000, nd + od);
  if (n > 0 && o > 0) {
    if (o > 60000) return od; // 旧が6万円超：旧のみ
    return Math.min(40000, nd + od); // 旧が6万円以下：新旧合計 最高4万円
  }
  return n > 0 ? nd : od;
}

const empty = (v) => v === undefined || v === null || v === "";
const NG = (reason) => ({ valid: false, reason });
function nonneg(v) {
  if (empty(v)) return 0;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : NaN;
}

/**
 * @param {object} p
 * @param {number} [p.newGeneral]  新・一般生命保険料（年間）
 * @param {number} [p.newCare]     新・介護医療保険料
 * @param {number} [p.newPension]  新・個人年金保険料
 * @param {number} [p.oldGeneral]  旧・一般生命保険料
 * @param {number} [p.oldPension]  旧・個人年金保険料
 * @param {boolean} [p.child]      23歳未満の扶養親族がいる（令和8・9年分）
 * @param {number} [p.revenue]     給与の年収（節税額の目安用・任意）
 * @param {number} [p.taxable]     課税所得（任意。あればこちらを優先）
 */
export function estimateLife(p = {}) {
  const v = {
    ng: nonneg(p.newGeneral),
    nc: nonneg(p.newCare),
    np: nonneg(p.newPension),
    og: nonneg(p.oldGeneral),
    op: nonneg(p.oldPension),
  };
  if (Object.values(v).some(Number.isNaN)) return NG("保険料は 0 以上の数で入れてください。");

  const child = Boolean(p.child);
  const gTax = categoryTax(v.ng, v.og, child);
  const cTax = newTax(v.nc); // 介護医療は新制度のみ
  const pTax = categoryTax(v.np, v.op);
  const sumTax = gTax + cTax + pTax;
  const tax = Math.min(TAX_CAP, sumTax);

  const taxable = taxableBefore({ revenue: p.revenue, taxable: p.taxable });
  if (Number.isNaN(taxable)) return NG("年収・課税所得は 0 以上の数で入れてください。");
  const saving = taxable === null ? null : taxSaving(taxable, tax, 0);

  return {
    valid: true,
    input: v,
    general: { tax: gTax },
    care: { tax: cTax },
    pension: { tax: pTax },
    sumTax,
    tax,
    taxCapped: sumTax > TAX_CAP,
    child,
    bothChild: child && v.ng > 0 && v.og > 0,
    bothOldNew: (!child && v.ng > 0 && v.og > 0) || (v.np > 0 && v.op > 0),
    taxable,
    saving,
  };
}
