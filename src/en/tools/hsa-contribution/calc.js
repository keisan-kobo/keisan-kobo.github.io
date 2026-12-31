// HSA contribution limit and tax savings estimate, 2026 and 2027 (pure functions, no DOM).
// Limits: IRS Rev. Proc. 2025-19 (2026 amounts) and IRS Publication 969. Not tax advice.

export const YEAR = 2026;
export const LIMITS = { self: 4400, family: 8750 }; // Rev. Proc. 2025-19, section 2.01(1)
export const LIMITS_2027 = { self: 4500, family: 9000 }; // Rev. Proc. 2026-24, section 3.01(1)
export const CATCH_UP = 1000; // age 55 or older at year end (Pub. 969 / Form 8889 instructions)

const blank = (v) => v === undefined || v === null || v === "";
const n0 = (v) => (blank(v) ? 0 : Number(v));

/**
 * p: { year (2026 or 2027; default 2026), coverage: "self"|"family", age55: boolean, months: 1..12, lastMonthRule: boolean,
 *      employer (money your employer adds), payroll (your own money through payroll, pre-tax cafeteria plan),
 *      direct (your own deposits you deduct on Form 8889),
 *      rate (marginal federal rate in percent) }
 */
export function hsa(p = {}) {
  const year = Number(p.year) === 2027 ? 2027 : YEAR;
  const coverage = p.coverage === "family" ? "family" : "self";
  const months = blank(p.months) ? 12 : Number(p.months);
  if (!Number.isInteger(months) || months < 1 || months > 12) return { valid: false, reason: "Months of eligibility must be a whole number from 1 to 12." };
  for (const [k, label] of [["employer", "Employer contributions"], ["payroll", "Payroll contributions"], ["direct", "Direct contributions"]]) {
    if (!blank(p[k]) && !(Number(p[k]) >= 0)) return { valid: false, reason: label + " must be zero or more." };
  }
  const rate = blank(p.rate) ? 0 : Number(p.rate);
  if (!(rate >= 0 && rate <= 100)) return { valid: false, reason: "Tax rate must be between 0 and 100." };

  const employer = n0(p.employer);
  const own = n0(p.payroll) + n0(p.direct); // both come out of your own pocket and both lower income tax
  const basis = (year === 2027 ? LIMITS_2027 : LIMITS)[coverage] + (p.age55 ? CATCH_UP : 0);
  const usedMonths = p.lastMonthRule ? 12 : months;
  const limit = (basis * usedMonths) / 12;
  const room = Math.max(0, limit - employer); // what you can still put in yourself, before your own contributions
  const deductible = Math.min(own, room);
  const remaining = Math.max(0, room - own);
  return {
    valid: true, year, coverage, basis, usedMonths, limit, employer, own,
    room, remaining, excess: Math.max(0, employer + own - limit),
    deductible, rate,
    savingsNow: (deductible * rate) / 100,
    savingsAtMax: (room * rate) / 100,
    savingsRemaining: (remaining * rate) / 100,
  };
}
