// U.S. standard deduction for tax years 2026 and 2027 (pure functions, no DOM). Estimate only, not tax advice.
// Figures: Rev. Proc. 2025-32 section 4.14 (standard deduction, dependents, aged/blind);
// Schedule 1-A (Form 1040) 2026 Part V (enhanced deduction for seniors, OBBBA).

export const YEAR = 2026;
export const BASIC = { single: 16100, mfs: 16100, mfj: 32200, qss: 32200, hoh: 24150 };
export const ADDL_MARRIED = 1650; // per box: married, or qualifying surviving spouse
export const ADDL_UNMARRIED = 2050; // per box: single or head of household
export const DEP_MIN = 1350; // dependent: greater of this or earned income + 450
export const DEP_PLUS = 450;
// Rev. Proc. 2026-35 section 3.15 (tax year 2027)
export const YEARS = {
  2026: { basic: BASIC, married: ADDL_MARRIED, unmarried: ADDL_UNMARRIED, depMin: DEP_MIN, depPlus: DEP_PLUS },
  2027: { basic: { single: 16600, mfs: 16600, mfj: 33200, qss: 33200, hoh: 24925 }, married: 1700, unmarried: 2100, depMin: 1400, depPlus: 500 },
};
export const SENIOR_MAX = 6000; // OBBBA enhanced deduction for seniors (2025-2028), per eligible person
export const SENIOR_RATE = 0.06;
export const SENIOR_THRESHOLD = { single: 75000, hoh: 75000, qss: 75000, mfs: 75000, mfj: 150000 };

const blank = (v) => v === undefined || v === null || v === "";
const n0 = (v) => (blank(v) ? 0 : Number(v));

/**
 * p: { year (2026 or 2027; default 2026), status: "single"|"mfj"|"mfs"|"hoh"|"qss", seniors (0-2), blind (0-2),
 *      dependent (bool), earned (optional, for dependents), magi (optional, for the senior deduction) }
 */
export function standardDeduction(p = {}) {
  const year = YEARS[p.year] ? Number(p.year) : YEAR;
  const Y = YEARS[year];
  const status = BASIC[p.status] ? p.status : "single";
  const seniors = n0(p.seniors);
  const blind = n0(p.blind);
  const maxPeople = status === "mfj" || status === "mfs" ? 2 : 1;
  if (![seniors, blind].every((x) => Number.isInteger(x) && x >= 0 && x <= maxPeople))
    return { valid: false, reason: `For this filing status, enter 0 to ${maxPeople} for each of the 65-or-older and blind counts.` };
  const dependent = !!p.dependent;
  if (dependent && p.earned === "") return { valid: false, reason: "Enter your earned income. If you had none, enter 0." };
  if (dependent && !blank(p.earned) && !(Number(p.earned) >= 0)) return { valid: false, reason: "Earned income must be zero or more." };
  if (!blank(p.magi) && !Number.isFinite(Number(p.magi))) return { valid: false, reason: "Enter MAGI as a number, or leave it blank." };

  const basic = Y.basic[status];
  const perBox = status === "single" || status === "hoh" ? Y.unmarried : Y.married;
  const boxes = seniors + blind;
  const earned = n0(p.earned);
  const depLimit = Math.max(Y.depMin, earned + Y.depPlus);
  const basePart = dependent ? Math.min(basic, depLimit) : basic;
  const additional = boxes * perBox;
  const standard = basePart + additional;

  // Enhanced deduction for seniors: separate from the standard deduction (Schedule 1-A, Part V).
  const magiGiven = !blank(p.magi);
  const magi = n0(p.magi);
  const thr = SENIOR_THRESHOLD[status];
  const perPerson = Math.max(0, SENIOR_MAX - SENIOR_RATE * Math.max(0, magi - thr));
  const seniorEligible = status !== "mfs"; // married people must file jointly
  const senior = seniorEligible ? perPerson * seniors : 0;
  return {
    valid: true, year, status, basic, perBox, boxes, dependent, depLimit, basePart, additional, standard,
    seniors, magiGiven, seniorThreshold: thr, seniorPerPerson: perPerson, seniorEligible, senior,
  };
}
