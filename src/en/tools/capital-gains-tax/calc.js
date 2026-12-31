// U.S. federal capital gains tax estimate for tax years 2026 and 2027 (pure functions, no DOM).
// Brackets and 0/15/20% thresholds: IRS Rev. Proc. 2025-32 (Internal Revenue Bulletin 2025-45) for 2026, Rev. Proc. 2026-35 for 2027.
// NIIT: IRS Topic 559. State tax, collectibles (28%), unrecaptured section 1250 gain (25%) are NOT handled. Not tax advice.

export const YEAR = 2026;

// [upper limit of bracket, rate]; the last bracket has no upper limit
export const BRACKETS = {
  mfj: [[24800, 0.10], [100800, 0.12], [211400, 0.22], [403550, 0.24], [512450, 0.32], [768700, 0.35], [Infinity, 0.37]],
  hoh: [[17700, 0.10], [67450, 0.12], [105700, 0.22], [201750, 0.24], [256200, 0.32], [640600, 0.35], [Infinity, 0.37]],
  single: [[12400, 0.10], [50400, 0.12], [105700, 0.22], [201775, 0.24], [256225, 0.32], [640600, 0.35], [Infinity, 0.37]],
  mfs: [[12400, 0.10], [50400, 0.12], [105700, 0.22], [201775, 0.24], [256225, 0.32], [384350, 0.35], [Infinity, 0.37]],
};
// Long-term capital gains: taxable income up to zero = 0%, up to fifteen = 15%, above = 20%
export const LTCG = {
  mfj: { zero: 98900, fifteen: 613700 },
  hoh: { zero: 66200, fifteen: 579600 },
  single: { zero: 49450, fifteen: 545500 },
  mfs: { zero: 49450, fifteen: 306850 },
};
export const STANDARD_DEDUCTION = { mfj: 32200, hoh: 24150, single: 16100, mfs: 16100 };
export const BRACKETS_2027 = {
  mfj: [[25600, 0.10], [104050, 0.12], [218250, 0.22], [416650, 0.24], [529100, 0.32], [793650, 0.35], [Infinity, 0.37]],
  hoh: [[18250, 0.10], [69650, 0.12], [109100, 0.22], [208300, 0.24], [264550, 0.32], [661350, 0.35], [Infinity, 0.37]],
  single: [[12800, 0.10], [52025, 0.12], [109125, 0.22], [208325, 0.24], [264550, 0.32], [661375, 0.35], [Infinity, 0.37]],
  mfs: [[12800, 0.10], [52025, 0.12], [109125, 0.22], [208325, 0.24], [264550, 0.32], [396825, 0.35], [Infinity, 0.37]],
};
export const LTCG_2027 = {
  mfj: { zero: 102100, fifteen: 633600 },
  hoh: { zero: 68350, fifteen: 598400 },
  single: { zero: 51050, fifteen: 563200 },
  mfs: { zero: 51050, fifteen: 316800 },
};
export const STANDARD_DEDUCTION_2027 = { mfj: 33200, hoh: 24925, single: 16600, mfs: 16600 };
const BY_YEAR = {
  2026: { brackets: BRACKETS, ltcg: LTCG, deduction: STANDARD_DEDUCTION },
  2027: { brackets: BRACKETS_2027, ltcg: LTCG_2027, deduction: STANDARD_DEDUCTION_2027 },
};
export const NIIT_RATE = 0.038;
export const NIIT_THRESHOLD = { single: 200000, hoh: 200000, mfj: 250000, mfs: 125000 }; // not inflation-adjusted

const blank = (v) => v === undefined || v === null || v === "";
const n0 = (v) => (blank(v) ? 0 : Number(v));

/** Ordinary income tax on a taxable income amount (brackets of the given year). */
export function ordinaryTax(status, income, year = YEAR) {
  const { brackets } = BY_YEAR[year] || BY_YEAR[YEAR];
  const table = brackets[status] || brackets.single;
  let tax = 0;
  let lower = 0;
  for (const [upper, rate] of table) {
    if (income <= lower) break;
    tax += (Math.min(income, upper) - lower) * rate;
    lower = upper;
  }
  return tax;
}

/** Marginal ordinary rate at a taxable income amount. */
export function marginalRate(status, income, year = YEAR) {
  const { brackets } = BY_YEAR[year] || BY_YEAR[YEAR];
  const table = brackets[status] || brackets.single;
  for (const [upper, rate] of table) if (income < upper) return rate;
  return table[table.length - 1][1];
}

/**
 * p: { year (2026 or 2027; default 2026), status, income (ordinary taxable income, before gains), ltGain (net long-term gain, >= 0), stGain (net short-term gain, >= 0),
 *      otherNii (optional other net investment income: interest, dividends, rents; already part of income, so it is not added to MAGI again), magi (optional) }
 */
export function capitalGains(p = {}) {
  const year = BY_YEAR[p.year] ? Number(p.year) : YEAR;
  const f = BY_YEAR[year];
  const status = BRACKETS[p.status] ? p.status : "single";
  for (const [k, label] of [["income", "Ordinary taxable income"], ["ltGain", "Long-term gain"], ["stGain", "Short-term gain"], ["otherNii", "Other investment income"]]) {
    if (!blank(p[k]) && !(Number(p[k]) >= 0)) return { valid: false, reason: label + " must be zero or more. Enter net gains after netting losses." };
  }
  if (!blank(p.magi) && !(Number(p.magi) >= 0)) return { valid: false, reason: "MAGI must be zero or more." };
  if (p.income === "") return { valid: false, reason: "Enter your ordinary taxable income. It sets the rate on your gains. If you have none, enter 0." };
  const income = n0(p.income);
  const lt = n0(p.ltGain);
  const st = n0(p.stGain);
  const otherNii = n0(p.otherNii);

  const base = income + st; // short-term gain is taxed as ordinary income and sits below long-term gain
  const taxBaseOnly = ordinaryTax(status, income, year);
  const taxWithSt = ordinaryTax(status, base, year);
  const stTax = taxWithSt - taxBaseOnly;

  const { zero, fifteen } = f.ltcg[status];
  const s = base;
  const e = base + lt;
  const at0 = Math.max(0, Math.min(e, zero) - s);
  const at15 = Math.max(0, Math.min(e, fifteen) - Math.max(s, zero));
  const at20 = Math.max(0, e - Math.max(s, fifteen));
  const ltTax = at15 * 0.15 + at20 * 0.2;

  const nii = lt + st + otherNii;
  const magiEstimated = blank(p.magi);
  const magi = magiEstimated ? income + st + lt + f.deduction[status] : Number(p.magi);
  const niitThreshold = NIIT_THRESHOLD[status];
  const niitBase = Math.min(nii, Math.max(0, magi - niitThreshold));
  const niit = niitBase * NIIT_RATE;

  const total = stTax + ltTax + niit;
  const gains = lt + st;
  return {
    valid: true, year, status, base, taxBaseOnly, stTax, at0, at15, at20, ltTax, nii, magi, magiEstimated, niitThreshold, niitBase, niit,
    total, gains, effectiveRate: gains > 0 ? total / gains : 0,
    ordinaryRate: marginalRate(status, base, year), zeroLimit: zero, fifteenLimit: fifteen,
    ordinaryTotal: taxWithSt,
  };
}
