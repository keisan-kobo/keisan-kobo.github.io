// 地震保険料控除（地震保険料・旧長期損害保険料）の目安（純粋関数。ブラウザと Node の両方で使う）
// 根拠：国税庁 No.1145（令和8年4月1日現在法令等）。1円未満の端数は国税庁の確定申告の手引き（令和7年分）に従い切り上げ。
// 住民税は端数処理が公式資料で確認できていないため扱わない（上限は地震保険料 最高25,000円。福岡市の案内・令和8年度分）。
// 金額はすべて円。

import { taxSaving, taxableBefore } from "../haigusha-koujo/calc.js";

export { taxSaving, taxableBefore };

export const TAX_CAP = 50000; // 所得税の合計上限

// 国税庁（令和7年分 確定申告の手引き）：1円未満の端数は切り上げて差し支えない
const ceilYen = (x) => Math.ceil(Math.round(x * 1e6) / 1e6);

/** 所得税：地震保険料（5万円以下は全額、超は5万円） */
export const quakeTax = (x) => (x <= 0 ? 0 : Math.min(x, 50000));
/** 所得税：旧長期損害保険料（1万円以下は全額、2万円以下は ×1/2＋5,000円、超は15,000円） */
export function longTax(x) {
  if (x <= 0) return 0;
  if (x <= 10000) return x;
  if (x <= 20000) return ceilYen(x / 2 + 5000);
  return 15000;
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
 * @param {number} [p.quake]    年間の地震保険料
 * @param {number} [p.long]     年間の旧長期損害保険料
 * @param {number} [p.revenue]  給与の年収（節税額の目安用・任意）
 * @param {number} [p.taxable]  課税所得（任意。あればこちらを優先）
 */
export function estimateQuake(p = {}) {
  const q = nonneg(p.quake);
  const l = nonneg(p.long);
  if (Number.isNaN(q) || Number.isNaN(l)) return NG("保険料は 0 以上の数で入れてください。");
  const qt = quakeTax(q);
  const lt = longTax(l);
  const sumTax = qt + lt;
  const tax = Math.min(TAX_CAP, sumTax);
  const taxable = taxableBefore({ revenue: p.revenue, taxable: p.taxable });
  if (Number.isNaN(taxable)) return NG("年収・課税所得は 0 以上の数で入れてください。");
  const saving = taxable === null ? null : taxSaving(taxable, tax, 0);
  return {
    valid: true,
    quake: { paid: q, tax: qt },
    long: { paid: l, tax: lt },
    sumTax,
    // 両方あるとき：1つの契約に両方なら、どちらか一方だけ（国税庁 No.1145）。大きい方の控除額
    both: q > 0 && l > 0,
    oneSide: Math.max(qt, lt),
    tax,
    taxCapped: sumTax > TAX_CAP,
    taxable,
    saving,
  };
}
