// 青色申告特別控除（白色／10万円／55万円／65万円）の節税額の目安（純粋関数。ブラウザと Node の両方で使う）
// 令和8年分（2026年分）の所得税（復興特別所得税込み）と、令和9年度の住民税の所得割（標準10%）。
// 根拠：国税庁 No.2072（青色申告特別控除の要件。令和8年4月1日現在法令等）。所得税の計算は shotokuzei/calc.js（基礎控除 No.1199、税率 No.2260）を再利用する。
// 扱う範囲：事業所得だけの人。調整控除・均等割・国民健康保険料・事業税は含めない。令和9年分以降は要件・控除額が変わるため扱わない。
// 金額は円。

import { incomeTax, incomeTaxWithReconstruction, basicDeductionTax, basicDeductionResident, rateOf } from "../shotokuzei/calc.js";

export { incomeTax, rateOf };

export const RESIDENT_RATE = 0.1; // 住民税の所得割（標準 10%）

/** 控除の区分（令和8年分）。amount は控除額の上限。 */
export const KINDS = {
  white: { name: "白色申告（青色申告特別控除なし）", amount: 0 },
  b10: { name: "青色申告 10万円控除", amount: 100000 },
  b55: { name: "青色申告 55万円控除", amount: 550000 },
  b65: { name: "青色申告 65万円控除", amount: 650000 },
};

const NG = (reason) => ({ valid: false, reason });
const empty = (v) => v === undefined || v === null || v === "";
const floor1000 = (x) => Math.floor(x / 1000) * 1000;
const floor100 = (x) => Math.floor(x / 100) * 100;

/** 一つの区分での税額 */
function taxFor(income, kind, other) {
  const ded = Math.min(KINDS[kind].amount, Math.max(0, income)); // 控除は事業所得の黒字が上限
  const total = income - ded; // 合計所得金額（事業所得だけの人）
  const basicTax = basicDeductionTax(Math.max(0, total));
  const taxable = floor1000(Math.max(0, total - basicTax - other));
  const incomeTaxAmount = incomeTaxWithReconstruction(taxable);
  const basicRes = basicDeductionResident(Math.max(0, total));
  const resTaxable = floor1000(Math.max(0, total - basicRes - other));
  const resident = floor100(resTaxable * RESIDENT_RATE);
  return { kind, name: KINDS[kind].name, deduction: ded, total, basicTax, taxable, rate: rateOf(taxable), incomeTax: incomeTaxAmount, resTaxable, resident, burden: incomeTaxAmount + resident };
}

/**
 * @param {object} p
 * @param {number} p.income  事業所得（収入−必要経費。青色申告特別控除の前）
 * @param {number} [p.other] 基礎控除以外の所得控除の合計（社会保険料・国民年金・iDeCo・生命保険料など。空欄=0）。住民税も同額で計算
 * @param {string} [p.kind]  比較したい区分 "b10"|"b55"|"b65"（空欄=b65）
 */
export function compare(p = {}) {
  if (empty(p.income)) return NG("事業所得（青色申告特別控除の前）を入れてください。");
  const income = Math.floor(Number(p.income));
  const other = empty(p.other) ? 0 : Math.floor(Number(p.other));
  if (!Number.isFinite(income) || !Number.isFinite(other) || other < 0) return NG("数で入れてください（所得控除は 0 以上）。");
  const kind = KINDS[p.kind] && p.kind !== "white" ? p.kind : "b65";
  const rows = ["white", "b10", "b55", "b65"].map((k) => taxFor(income, k, other));
  const white = rows[0];
  rows.forEach((r) => {
    r.saving = white.burden - r.burden;
    r.savingIncomeTax = white.incomeTax - r.incomeTax;
    r.savingResident = white.resident - r.resident;
  });
  return { valid: true, income, other, kind, rows, chosen: rows.find((r) => r.kind === kind), white, loss: income <= 0 };
}
