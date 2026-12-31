// U.S. self-employment tax estimate for tax years 2026 and 2027 (pure functions, no DOM).
// Income tax is NOT calculated here. Not tax advice.
// Figures: IRS Schedule SE instructions (2026) and SSA contribution and benefit base.

export const YEAR = 2026;
export const SS_WAGE_BASE = 184500; // 2026 maximum earnings subject to Social Security tax
export const WAGE_BASE = { 2026: SS_WAGE_BASE, 2027: 192300 }; // 2027: SSA notice, Federal Register document 2026-21796
export const SS_RATE = 0.124;
export const MEDICARE_RATE = 0.029;
export const ADDL_MEDICARE_RATE = 0.009;
export const NET_FACTOR = 0.9235;
export const MIN_NET = 400; // SE tax applies if net earnings from SE are $400 or more
export const ADDL_THRESHOLDS = { single: 200000, mfj: 250000, mfs: 125000, hoh: 200000 };

const blank = (v) => v === undefined || v === null || v === "";
const n0 = (v) => (blank(v) ? 0 : Number(v));

/**
 * p: { year (2026 or 2027; default 2026), profit (net profit from Schedule C etc., can be negative), w2Wages (optional: W-2 wages subject to Social Security tax),
 *      status: "single"|"mfj"|"mfs"|"hoh" }
 */
export function seTax(p = {}) {
  if (blank(p.profit) || !Number.isFinite(Number(p.profit))) return { valid: false, reason: "Enter your net profit from self-employment." };
  if (!blank(p.w2Wages) && !(Number(p.w2Wages) >= 0)) return { valid: false, reason: "W-2 wages must be zero or more." };
  const year = WAGE_BASE[p.year] ? Number(p.year) : YEAR;
  const wageBase = WAGE_BASE[year];
  const status = ADDL_THRESHOLDS[p.status] ? p.status : "single";
  const profit = Number(p.profit);
  const w2 = n0(p.w2Wages);

  const base = { valid: true, year, wageBase, status, w2, profit, netEarnings: 0, ssTaxable: 0, ss: 0, medicare: 0, addlMedicare: 0, seTax: 0, total: 0, halfDeduction: 0, quarterly: 0, belowMinimum: false, effectiveRate: 0 };
  if (profit <= 0) return base;
  const net = profit * NET_FACTOR;
  base.netEarnings = net;
  if (net < MIN_NET) return { ...base, belowMinimum: true };

  const room = Math.max(0, wageBase - w2);
  const ssTaxable = Math.min(net, room);
  const ss = ssTaxable * SS_RATE;
  const medicare = net * MEDICARE_RATE;
  const thr = Math.max(0, ADDL_THRESHOLDS[status] - w2);
  const addl = Math.max(0, net - thr) * ADDL_MEDICARE_RATE;
  const se = ss + medicare;
  return {
    ...base, ssTaxable, ss, medicare, addlMedicare: addl, seTax: se, total: se + addl,
    halfDeduction: se / 2, // deduction on Schedule 1; the 0.9% Additional Medicare Tax is not included
    quarterly: (se + addl) / 4, effectiveRate: (se + addl) / profit,
    atWageBase: net > room,
  };
}
