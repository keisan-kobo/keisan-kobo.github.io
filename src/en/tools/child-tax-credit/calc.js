// U.S. Child Tax Credit and credit for other dependents, tax years 2026 and 2027 (pure functions, no DOM).
// Figures: Rev. Proc. 2025-32 section 4.05 ($2,200 / $1,700); Schedule 8812 (Form 1040) 2026 lines 4-27.
// Estimate only. Not tax advice.

export const YEAR = 2026;
export const CTC = 2200; // per qualifying child under 17 with the required SSN
export const ACTC_MAX = 1700; // refundable limit per qualifying child
// Rev. Proc. 2026-35 section 3.05 (tax year 2027)
export const YEARS = { 2026: { ctc: CTC, actc: ACTC_MAX }, 2027: { ctc: 2300, actc: 1800 } };
export const ODC = 500; // credit for other dependents (nonrefundable)
export const PHASEOUT = { mfj: 400000, single: 200000, hoh: 200000, mfs: 200000, qss: 200000 };
export const EARNED_FLOOR = 2500;
export const EARNED_RATE = 0.15;

const blank = (v) => v === undefined || v === null || v === "";
const n0 = (v) => (blank(v) ? 0 : Number(v));

/**
 * p: { year (2026 or 2027; default 2026), status, magi, children (under 17, valid SSN), others (other dependents), earned (earned income, optional),
 *      tax (income tax before credits, optional: splits the credit into nonrefundable and refundable) }
 */
export function childTaxCredit(p = {}) {
  const year = YEARS[p.year] ? Number(p.year) : YEAR;
  const Y = YEARS[year];
  const status = PHASEOUT[p.status] ? p.status : "single";
  if (blank(p.magi) || !Number.isFinite(Number(p.magi))) return { valid: false, reason: "Enter your modified AGI (MAGI)." };
  if (p.children === "" && blank(p.others)) return { valid: false, reason: "Enter the number of children or other dependents." };
  const children = n0(p.children);
  const others = n0(p.others);
  if (![children, others].every((x) => Number.isInteger(x) && x >= 0 && x <= 50))
    return { valid: false, reason: "Enter whole numbers (0 or more) for children and other dependents." };
  if (!blank(p.earned) && !(Number(p.earned) >= 0)) return { valid: false, reason: "Earned income must be zero or more." };
  if (!blank(p.tax) && !(Number(p.tax) >= 0)) return { valid: false, reason: "Income tax must be zero or more." };

  const magi = Number(p.magi);
  const earned = n0(p.earned);
  const maxCredit = children * Y.ctc + others * ODC;
  const threshold = PHASEOUT[status];
  const excess = Math.max(0, magi - threshold);
  const steps = Math.ceil(excess / 1000); // "next multiple of $1,000"
  const reduction = steps * 1000 * 0.05; // $50 per $1,000 (or fraction)
  const credit = Math.max(0, maxCredit - reduction); // Schedule 8812 line 12

  const actcCap = children * Y.actc;
  const earnedLimit = earned > EARNED_FLOOR ? (earned - EARNED_FLOOR) * EARNED_RATE : 0;
  const taxGiven = !blank(p.tax);
  const tax = n0(p.tax);
  // Part of the credit that cannot exceed the tax owed (nonrefundable), then the refundable remainder.
  const nonrefundable = taxGiven ? Math.min(credit, tax) : null;
  const left = taxGiven ? credit - nonrefundable : credit;
  const refundable = Math.min(left, actcCap, earnedLimit);
  // Without earned income the refundable part is unknown (not zero)
  const earnedBlank = children > 0 && blank(p.earned);
  const needEarned = earnedBlank && taxGiven && left > 0;
  const usable = taxGiven ? nonrefundable + refundable : null; // what you can actually use
  return {
    valid: true, year, usable, actcMax: Y.actc, status, magi, children, others, maxCredit, threshold, excess, reduction, credit,
    actcCap, earnedLimit, taxGiven, nonrefundable, refundable,
    earnedBlank, needEarned,
    refundableMayApply: children > 0,
    threeOrMore: children >= 3,
  };
}
