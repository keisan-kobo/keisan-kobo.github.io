// U.S. federal income tax from taxable income, tax year 2026 (pure functions, no DOM).
// Uses the tax rate tables in Rev. Proc. 2025-32 section 4.01. Not tax advice.
// Not included: state tax, FICA, capital gains / qualified dividend rates, AMT, credits.

export const YEAR = 2026;
export const RATES = [0.10, 0.12, 0.22, 0.24, 0.32, 0.35, 0.37];
// Upper edge of each bracket except the top one ("not over" amounts).
export const EDGES = {
  single: [12400, 50400, 105700, 201775, 256225, 640600],
  mfj: [24800, 100800, 211400, 403550, 512450, 768700], // also qualifying surviving spouse
  hoh: [17700, 67450, 105700, 201750, 256200, 640600],
  mfs: [12400, 50400, 105700, 201775, 256225, 384350],
};

export function taxBrackets(p = {}) {
  const status = EDGES[p.status] ? p.status : "single";
  const raw = p.income;
  if (raw === undefined || raw === null || raw === "" || !Number.isFinite(Number(raw)) || Number(raw) < 0)
    return { valid: false, reason: "Enter your taxable income (zero or more)." };
  const income = Number(raw);
  const edges = EDGES[status];
  const rows = [];
  let tax = 0;
  let marginal = RATES[0];
  for (let i = 0; i < RATES.length; i++) {
    const from = i === 0 ? 0 : edges[i - 1];
    const to = i < edges.length ? edges[i] : Infinity;
    const part = Math.max(0, Math.min(income, to) - from);
    const t = part * RATES[i];
    rows.push({ rate: RATES[i], from, to, amount: part, tax: t });
    tax += t;
    if (income > from) marginal = RATES[i];
  }
  return {
    valid: true, status, income, rows, tax, marginal,
    effective: income > 0 ? tax / income : 0,
    toNext: marginal < 0.37 && income > 0 ? edges[RATES.indexOf(marginal)] - income : null,
  };
}
