// U.S. quarterly estimated tax planner, tax year 2026 (pure functions, no DOM). Not tax advice.
// Rules: IRS Publication 505 (2026), chapter 2 (required annual payment, $1,000 threshold, due dates).
import { seTax } from "../self-employment-tax/calc.js";

export const YEAR = 2026;
export const CURRENT_YEAR_RATE = 0.9; // 90% of current-year tax
export const PRIOR_RATE = 1.0; // 100% of prior-year tax
export const PRIOR_RATE_HIGH = 1.1; // 110% if prior-year AGI is above the limit
export const AGI_LIMIT = 150000; // $75,000 if married filing separately
export const AGI_LIMIT_MFS = 75000;
export const MIN_OWED = 1000;
export const DUE_DATES = [
  { label: "Payment 1", due: "April 15, 2026", iso: "2026-04-15", covers: "income received Jan 1 - Mar 31" },
  { label: "Payment 2", due: "June 15, 2026", iso: "2026-06-15", covers: "income received Apr 1 - May 31" },
  { label: "Payment 3", due: "September 15, 2026", iso: "2026-09-15", covers: "income received Jun 1 - Aug 31" },
  { label: "Payment 4", due: "January 15, 2027", iso: "2027-01-15", covers: "income received Sep 1 - Dec 31" },
];

const blank = (v) => v === undefined || v === null || v === "";
const n0 = (v) => (blank(v) ? 0 : Number(v));
const bad = (v) => !blank(v) && !(Number.isFinite(Number(v)) && Number(v) >= 0);

/**
 * p: { incomeTax (expected 2026 income tax after credits), seProfit (optional net self-employment profit, adds SE tax),
 *      otherTax (optional), withholding (withholding and refundable credits), paid (estimated payments already made),
 *      priorTax (2025 total tax, optional), priorAgi (2025 AGI, optional), status: "single"|"hoh"|"mfj"|"mfs" (2026), w2Wages (optional, for SE tax),
 *      today ("YYYY-MM-DD"; due dates before it are past. Blank = none is past) }
 */
export function quarterlyPlan(p = {}) {
  for (const k of ["incomeTax", "seProfit", "otherTax", "withholding", "paid", "priorTax", "priorAgi", "w2Wages"])
    if (bad(p[k])) return { valid: false, reason: "Enter zero or positive numbers." };
  if (p.incomeTax === "" || (blank(p.incomeTax) && blank(p.seProfit))) return { valid: false, reason: "Enter your expected income tax. If you expect none, enter 0." };

  const mfs = p.status === "mfs";
  const se = blank(p.seProfit) ? null : seTax({ profit: Number(p.seProfit), w2Wages: p.w2Wages, status: p.status });
  const seAmount = se && se.valid ? se.total : 0;
  const currentTax = n0(p.incomeTax) + seAmount + n0(p.otherTax);
  const credits = n0(p.withholding) + n0(p.paid);

  const currentSafe = currentTax * CURRENT_YEAR_RATE;
  const hasPrior = !blank(p.priorTax);
  const limit = mfs ? AGI_LIMIT_MFS : AGI_LIMIT;
  const high = hasPrior && !blank(p.priorAgi) && Number(p.priorAgi) > limit;
  const priorRate = high ? PRIOR_RATE_HIGH : PRIOR_RATE;
  const priorSafe = hasPrior ? Number(p.priorTax) * priorRate : null;
  const required = priorSafe === null ? currentSafe : Math.min(currentSafe, priorSafe);
  const basisUsed = priorSafe !== null && priorSafe < currentSafe ? "prior" : "current";

  const owedAtFiling = currentTax - credits;
  const needed = Math.max(0, required - credits); // still to pay by the 4 due dates
  const wh = n0(p.withholding);
  // Pub 505: estimated tax is needed if you expect to owe $1,000 or more after withholding and refundable credits,
  // and withholding alone will be less than the required annual payment. Payments already made do not change that test.
  const notRequired = currentTax - wh < MIN_OWED || wh >= required;
  const toPay = notRequired ? 0 : needed;
  // Only the due dates still ahead share what is left. The due date itself still counts as ahead.
  const isPast = (d) => !blank(p.today) && d.iso < p.today;
  const past = DUE_DATES.filter(isPast).length;
  const ahead = DUE_DATES.length - past;
  const each = ahead ? toPay / ahead : 0;
  // What the past due dates called for (a quarter of the required amount after withholding each), minus payments made
  const behind = notRequired ? 0 : Math.max(0, ((required - wh) * past) / 4 - n0(p.paid));
  const warnings = [];
  if (hasPrior && blank(p.priorAgi)) warnings.push("Enter your 2025 AGI. Without it the tool uses 100% of your 2025 tax, which is too low if your AGI was over $150,000 ($75,000 if married filing separately).");
  return {
    valid: true, seAmount, seDetail: se && se.valid ? se : null, currentTax, credits, currentSafe, priorSafe, priorRate, high,
    required, basisUsed, owedAtFiling, notRequired, warnings, toPay, past, ahead, behind, perPayment: each,
    schedule: DUE_DATES.map((d) => ({ ...d, past: isPast(d), amount: isPast(d) ? 0 : each })),
    fullPay: Math.max(0, currentTax - credits), // pay this much to owe nothing at filing
  };
}
