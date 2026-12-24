// U.S. home office deduction: simplified vs regular method (pure functions, no DOM). Not tax advice.
// Rules: IRS Publication 587 and the Schedule C instructions (simplified method: $5 per sq ft, up to 300 sq ft).
export const RATE_PER_SQFT = 5;
export const MAX_SQFT = 300;

const blank = (v) => v === undefined || v === null || v === "";
const n0 = (v) => (blank(v) ? 0 : Number(v));
const bad = (v) => !blank(v) && !(Number.isFinite(Number(v)) && Number(v) >= 0);

/**
 * p: { officeSqft, homeSqft, income (business gross income minus other business expenses, the deduction limit; blank = no limit),
 *      housing (rent, or mortgage interest + real estate taxes, for the year), utilities, insurance, repairs, other (home-wide, for the year),
 *      depreciation (business part of home depreciation, optional), direct (expenses only for the office space, optional),
 *      own (bool), itemize (bool: itemizes on Schedule A; only matters for owners) }
 * Form 8829 (2026): an owner who itemizes takes the business share of mortgage interest and real estate taxes in full (lines 10-14),
 * and only the rest is held to the income left (lines 15, 27, 33). With the standard deduction they go on lines 16-17: limited and carried over.
 */
export function homeOffice(p = {}) {
  for (const k of ["officeSqft", "homeSqft", "income", "housing", "utilities", "insurance", "repairs", "other", "depreciation", "direct"])
    if (bad(p[k])) return { valid: false, reason: "Enter zero or positive numbers." };
  const office = n0(p.officeSqft);
  const home = n0(p.homeSqft);
  if (!(office > 0)) return { valid: false, reason: "Enter the area of your office in square feet." };
  if (!(home > 0)) return { valid: false, reason: "Enter the total area of your home in square feet." };
  if (office > home) return { valid: false, reason: "The office cannot be larger than the home." };

  const hasLimit = !blank(p.income);
  const limit = hasLimit ? Math.max(0, Number(p.income)) : Infinity;

  const simpSqft = Math.min(office, MAX_SQFT);
  const simpRaw = simpSqft * RATE_PER_SQFT;
  const simplified = Math.min(simpRaw, limit);

  const pct = office / home;
  const shared = n0(p.housing) + n0(p.utilities) + n0(p.insurance) + n0(p.repairs) + n0(p.other);
  const regRaw = shared * pct + n0(p.depreciation) + n0(p.direct);
  const unlimited = p.own && p.itemize ? n0(p.housing) * pct : 0;
  const regular = unlimited + Math.min(regRaw - unlimited, Math.max(0, limit - unlimited));

  const better = Math.abs(regular - simplified) < 0.005 ? "tie" : regular > simplified ? "regular" : "simplified";
  return {
    valid: true, pct, simpSqft, simpRaw, simplified, simpLimited: simpRaw > limit,
    sharedTotal: shared, regRaw, regular, regLimited: regRaw - regular > 1e-9, carryover: regRaw - regular, unlimited,
    better, difference: Math.abs(regular - simplified), hasLimit, cappedSqft: office > MAX_SQFT,
  };
}
