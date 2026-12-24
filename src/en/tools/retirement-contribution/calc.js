// 401(k) / 403(b) / IRA contribution limits and tax savings estimate, tax year 2026 (pure functions, no DOM).
// Limits: IRS news release "401(k) limit increases to $24,500 for 2026, IRA limit increases to $7,500" and
// IRS "Retirement topics - Catch-up contributions". Not tax advice.

export const YEAR = 2026;
export const DEFERRAL = 24500; // 401(k), 403(b), governmental 457, TSP elective deferrals
export const CATCH_UP = 8000; // age 50 and over
export const SUPER_CATCH_UP = 11250; // ages 60, 61, 62, 63 (replaces the $8,000)
export const IRA = 7500;
export const IRA_CATCH_UP = 1100; // age 50 and over
export const ROTH_CATCH_UP_WAGES = 150000; // prior-year wages above this: catch-up must be Roth (IRS catch-up page, "for 2026")

// Traditional IRA deduction phase-out ranges (MAGI), covered by a workplace plan, from the same IRS release
export const IRA_DEDUCTION = {
  covered: { single: [81000, 91000], hoh: [81000, 91000], mfj: [129000, 149000], mfs: [0, 10000] }, // Pub 590-A: "single or head of household"
  spouseCoveredOnly: { mfj: [242000, 252000], mfs: [0, 10000] }, // you are not covered but your spouse is
};
// Roth IRA contribution phase-out ranges (MAGI)
export const ROTH_RANGE = { single: [153000, 168000], hoh: [153000, 168000], mfj: [242000, 252000], mfs: [0, 10000] };

const blank = (v) => v === undefined || v === null || v === "";
const n0 = (v) => (blank(v) ? 0 : Number(v));

export function catchUpFor(age) {
  if (age >= 60 && age <= 63) return SUPER_CATCH_UP;
  if (age >= 50) return CATCH_UP;
  return 0;
}

/** Share of a Traditional IRA contribution that is deductible (linear phase-out, estimate). */
export function iraDeductionShare({ status, covered, spouseCovered, magi }) {
  let range = null;
  if (covered) range = IRA_DEDUCTION.covered[status] || null;
  else if (status === "mfj" && spouseCovered) range = IRA_DEDUCTION.spouseCoveredOnly.mfj;
  else if (status === "mfs" && spouseCovered) range = IRA_DEDUCTION.spouseCoveredOnly.mfs;
  else return { known: true, share: 1, zone: "full" };
  if (!range) return { known: false, share: 1, reason: "not-listed" };
  if (blank(magi) || !Number.isFinite(Number(magi))) return { known: false, share: 1, reason: "no-magi", range };
  const m = Number(magi);
  const [lo, hi] = range;
  if (m <= lo) return { known: true, share: 1, zone: "full", range };
  if (m >= hi) return { known: true, share: 0, zone: "none", range };
  return { known: true, share: (hi - m) / (hi - lo), zone: "partial", range };
}

/**
 * Roth IRA limit after the income reduction. Pub 590-A Worksheet 2-2: (MAGI - lower) / range as a decimal
 * (three places), limit x that decimal is taken off, rounded up to the next $10, at least $200; 0 at the top of the range.
 */
export function rothLimit(limit, status, magi) {
  const [lo, hi] = ROTH_RANGE[status] || ROTH_RANGE.single;
  if (blank(magi) || !Number.isFinite(Number(magi)) || Number(magi) <= lo) return limit;
  if (Number(magi) >= hi) return 0;
  const dec = Math.round(((Number(magi) - lo) / (hi - lo)) * 1000) / 1000;
  const cap = Math.ceil(Math.round(limit * (1 - dec) * 1e6) / 1e6 / 10) * 10;
  return Math.min(limit, Math.max(200, cap));
}

/**
 * p: { age (age on Dec 31, 2026), c401, type401: "traditional"|"roth", cIra, typeIra: "traditional"|"roth",
 *      rate (marginal percent), status: "single"|"hoh"|"mfj"|"mfs", covered (bool), spouseCovered (bool),
 *      magi (optional), priorWages (optional, prior-year wages from the plan sponsor) }
 */
export function retirement(p = {}) {
  const age = Number(p.age);
  if (blank(p.age) || !Number.isInteger(age) || age < 14 || age > 120) return { valid: false, reason: "Enter your age as a whole number." };
  for (const [k, label] of [["c401", "401(k) contribution"], ["cIra", "IRA contribution"], ["priorWages", "Prior-year wages"]]) {
    if (!blank(p[k]) && !(Number(p[k]) >= 0)) return { valid: false, reason: label + " must be zero or more." };
  }
  const rate = blank(p.rate) ? 0 : Number(p.rate);
  if (!(rate >= 0 && rate <= 100)) return { valid: false, reason: "Tax rate must be between 0 and 100." };
  const status = ROTH_RANGE[p.status] ? p.status : "single";
  const type401 = p.type401 === "roth" ? "roth" : "traditional";
  const typeIra = p.typeIra === "roth" ? "roth" : "traditional";

  const catchUp = catchUpFor(age);
  const limit401 = DEFERRAL + catchUp;
  const iraLimitAll = IRA + (age >= 50 ? IRA_CATCH_UP : 0); // Traditional and Roth together, before the Roth income reduction
  const iraLimit = typeIra === "roth" ? rothLimit(iraLimitAll, status, p.magi) : iraLimitAll;
  const c401 = n0(p.c401);
  const cIra = n0(p.cIra);
  const used401 = Math.min(c401, limit401);
  const usedIra = Math.min(cIra, iraLimit);

  // Roth catch-up rule: catch-up dollars must be Roth if prior-year wages exceed the threshold
  const rothCatchRule = age >= 50 && n0(p.priorWages) > ROTH_CATCH_UP_WAGES;
  const catchPart = Math.min(Math.max(0, used401 - DEFERRAL), catchUp);
  const forcedRoth = rothCatchRule ? catchPart : 0;
  const trad401 = type401 === "traditional" ? used401 - forcedRoth : 0;

  const ded = typeIra === "traditional" ? iraDeductionShare({ status, covered: !!p.covered, spouseCovered: !!p.spouseCovered, magi: p.magi }) : null;
  // Pub 590-A Worksheet 1-2: in the phase-out range, limit x (upper - MAGI) / range, rounded up to the next $10, at least $200
  let iraDeductible = 0;
  if (typeIra === "traditional") {
    if (ded.zone === "partial") {
      let cap = Math.ceil(Math.round(iraLimit * ded.share * 1e6) / 1e6 / 10) * 10;
      if (cap < 200) cap = 200;
      iraDeductible = Math.min(usedIra, cap);
    } else iraDeductible = usedIra * ded.share;
  }

  let rothZone = null;
  const rr = ROTH_RANGE[status];
  if (!blank(p.magi) && Number.isFinite(Number(p.magi))) rothZone = Number(p.magi) <= rr[0] ? "full" : Number(p.magi) >= rr[1] ? "none" : "partial";

  const save401 = (trad401 * rate) / 100;
  const saveIra = (iraDeductible * rate) / 100;
  return {
    valid: true, age, status, catchUp, limit401, iraLimit, iraLimitAll, c401, cIra,
    remaining401: Math.max(0, limit401 - c401), over401: Math.max(0, c401 - limit401),
    remainingIra: Math.max(0, iraLimit - cIra), overIra: Math.max(0, cIra - iraLimit),
    rothCatchRule, forcedRoth, trad401, iraDeductible, ded, rothRange: rr, rothZone,
    save401, saveIra, saveTotal: save401 + saveIra, rate, type401, typeIra,
  };
}
