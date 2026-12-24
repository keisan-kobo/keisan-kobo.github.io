// U.S. residential rental depreciation: GDS, straight line, 27.5 years, mid-month convention (pure functions, no DOM). Not tax advice.
// Rules: IRS Publication 527 (Residential Rental Property). Percentages match Table 2-2d / Pub 946 Table A-6 (e.g. Feb yr1 3.182, May yr1 2.273, Aug yr1 1.364, full year 3.636).
export const RECOVERY_YEARS = 27.5;
export const TOTAL_MONTHS = 330; // 27.5 x 12

const blank = (v) => v === undefined || v === null || v === "";
const n0 = (v) => (blank(v) ? 0 : Number(v));
const bad = (v) => !blank(v) && !(Number.isFinite(Number(v)) && Number(v) >= 0);

/** Fraction of the building's basis depreciated in each recovery year (index 0 = year 1) for a placed-in-service month 1-12. */
export function monthlyFractions(month) {
  const m = Math.round(month);
  if (!(m >= 1 && m <= 12)) throw new Error("month must be 1-12");
  const out = [];
  let left = TOTAL_MONTHS;
  let months = 12 - m + 0.5; // mid-month: half a month in the month placed in service
  while (left > 1e-9) {
    const take = Math.min(months, left);
    out.push(take / TOTAL_MONTHS);
    left -= take;
    months = 12;
  }
  return out;
}

/**
 * p: { price, landPct (0-100) or landValue, costs (acquisition costs added to basis), improvements (same placed-in-service date),
 *      month (1-12 placed in service), year (calendar year placed in service) }
 */
export function rentalDepreciation(p = {}) {
  for (const k of ["price", "landPct", "landValue", "costs", "improvements"]) if (bad(p[k])) return { valid: false, reason: "Enter zero or positive numbers." };
  const price = n0(p.price);
  if (!(price > 0)) return { valid: false, reason: "Enter the purchase price." };
  const month = Math.round(Number(p.month));
  if (!(month >= 1 && month <= 12)) return { valid: false, reason: "Choose the month the property was placed in service." };
  const year = Math.round(Number(p.year));
  if (!(year >= 1990 && year <= 2100)) return { valid: false, reason: "Enter a year such as 2026." };

  if (p.landPct === "" && blank(p.landValue)) return { valid: false, reason: "Enter the land share. Land cannot be depreciated. Enter 0 only if the price does not include land." };
  const costs = n0(p.costs);
  const impr = n0(p.improvements);
  const total = price + costs;
  let land;
  if (!blank(p.landValue)) land = Number(p.landValue);
  else if (!blank(p.landPct)) {
    if (Number(p.landPct) > 100) return { valid: false, reason: "Land share cannot be over 100%." };
    land = (total * Number(p.landPct)) / 100;
  } else land = 0;
  if (land > total) return { valid: false, reason: "Land value cannot be more than price plus costs." };

  const basis = total - land + impr;
  const fr = monthlyFractions(month);
  let cum = 0;
  const rows = fr.map((f, i) => {
    const amount = basis * f;
    cum += amount;
    return { n: i + 1, year: year + i, pct: f * 100, amount, cumulative: cum, remaining: basis - cum };
  });
  return {
    valid: true, month, startYear: year, land, buildingBasis: basis, rows,
    firstYear: rows[0].amount, fullYear: basis / RECOVERY_YEARS, lastYear: rows[rows.length - 1].amount,
    lastCalendarYear: rows[rows.length - 1].year,
  };
}
