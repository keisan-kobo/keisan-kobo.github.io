// 年の途中で退職し、年末調整を受けていない人の所得税の還付（令和8年分）。純粋関数。金額はすべて円。
// 根拠：国税庁 No.1410（給与所得。660万円未満は所得税法 別表第五）/ No.1199（基礎控除）/ No.2260（速算表）/ No.1910・2030（還付申告）。

import { basicDeductionTax, incomeTaxWithReconstruction } from "../shotokuzei/calc.js";

const empty = (v) => v === undefined || v === null || v === "";
const NG = (reason) => ({ valid: false, reason });
const floor1000 = (x) => Math.floor(x / 1000) * 1000;
const nonneg = (v) => {
  if (empty(v)) return 0;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : NaN;
};

/** 給与所得（令和8・9年分）。220万円未満は No.1410 注2 の額、660万円未満は別表第五（4,000円きざみ）、それ以上は速算表。 */
export function salaryIncomeTable(revenue) {
  const r = Math.floor(revenue);
  if (r < 741000) return 0;
  if (r < 2191000) return r - 740000;
  if (r < 2193000) return 1451000;
  if (r < 2196000) return 1453000;
  if (r < 2200000) return 1456000;
  const a = Math.floor(r / 4000) * 1000; // 収入÷4 の千円未満切り捨て
  if (r < 3600000) return Math.round(a * 2.8) - 80000;
  if (r < 6600000) return Math.round(a * 3.2) - 440000;
  if (r <= 8500000) return Math.floor((r * 9) / 10) - 1100000;
  return r - 1950000;
}

/**
 * @param {object} p
 * @param {number} p.revenue   支払金額（1年の合計）
 * @param {number} p.withheld  源泉徴収税額（1年の合計）
 * @param {number} [p.social]  社会保険料等の金額（源泉徴収票）
 * @param {number} [p.selfPaid] 退職後に自分で払った社会保険料
 * @param {number} [p.other]   ほかの所得控除の合計
 * @returns diff＝源泉徴収税額−1年分の税額。state：refund（戻る）/ none（天引き0）/ even（差0）/ pay（足りない）
 */
export function taishokuKanpu(p = {}) {
  if (empty(p.revenue) || !(Number(p.revenue) > 0)) return NG("支払金額（1年の合計）を入れてください。");
  if (empty(p.withheld)) return NG("源泉徴収税額を入れてください。天引きがなかった人は 0 と入れてください。");
  const revenue = nonneg(p.revenue);
  const withheld = nonneg(p.withheld);
  const social = nonneg(p.social);
  const selfPaid = nonneg(p.selfPaid);
  const other = nonneg(p.other);
  if (p.social === "") return NG("社会保険料等の金額を入れてください。引かれていない人は 0 と入れてください。");
  if ([revenue, withheld, social, selfPaid, other].some(Number.isNaN)) return NG("0 以上の数で入れてください。");
  if (withheld > revenue / 2) return NG("源泉徴収税額が、支払金額の半分を超えています。欄を取り違えていないか、源泉徴収票で確かめてください。");
  if (social > revenue / 2) return NG("社会保険料等の金額が、支払金額の半分を超えています。欄を取り違えていないか、源泉徴収票で確かめてください。");
  const income = salaryIncomeTable(revenue);
  const basic = basicDeductionTax(income);
  const taxable = floor1000(Math.max(0, income - social - selfPaid - other - basic));
  const tax = incomeTaxWithReconstruction(taxable);
  const diff = withheld - tax;
  const state = withheld === 0 ? "none" : diff > 0 ? "refund" : diff === 0 ? "even" : "pay";
  return { valid: true, revenue, withheld, social, selfPaid, other, income, basic, taxable, tax, diff, state };
}
