// U.S. IRS standard mileage rates (cents per mile) and deduction estimate (pure functions, no DOM). Not tax advice.
// Source: IRS "Standard mileage rates" page (IR-2024-312 for 2025, IR-2025-128 and Announcement 2026-11 for 2026).
// 2027: IR-2026-155 (Dec 28, 2026), Notice 2027-2: https://www.irs.gov/newsroom/irs-sets-an-increase-in-the-business-standard-mileage-rate-to-76-point-5-cents-per-mile-for-2027
export const RATES = {
  2025: [{ label: "Jan 1 - Dec 31, 2025", business: 70, medical: 21, charity: 14 }],
  2026: [
    { label: "Jan 1 - Jun 30, 2026", business: 72.5, medical: 20.5, charity: 14 },
    { label: "Jul 1 - Dec 31, 2026", business: 76, medical: 23.5, charity: 14 },
  ],
  2027: [{ label: "Jan 1 - Dec 31, 2027", business: 76.5, medical: 22.5, charity: 14 }],
};

const blank = (v) => v === undefined || v === null || v === "";
const n0 = (v) => (blank(v) ? 0 : Number(v));
const bad = (v) => !blank(v) && !(Number.isFinite(Number(v)) && Number(v) >= 0);

/**
 * p: { year: 2025|2026|2027, miles: [ { business, medical, charity } per rate period ],
 *      actualCost (optional, total yearly vehicle costs), businessUsePct (optional, 0-100, for the actual-expense comparison) }
 */
export function mileage(p = {}) {
  const periods = RATES[p.year];
  if (!periods) return { valid: false, reason: "Choose a tax year." };
  const miles = p.miles || [];
  for (const m of miles) for (const k of ["business", "medical", "charity"]) if (bad(m[k])) return { valid: false, reason: "Miles must be zero or more." };
  if (bad(p.actualCost) || bad(p.businessUsePct)) return { valid: false, reason: "Enter zero or positive numbers." };
  if (!blank(p.businessUsePct) && Number(p.businessUsePct) > 100) return { valid: false, reason: "Business use cannot be over 100%." };

  const rows = periods.map((per, i) => {
    const m = miles[i] || {};
    const b = n0(m.business), md = n0(m.medical), c = n0(m.charity);
    return {
      label: per.label, business: b, medical: md, charity: c,
      businessAmt: (b * per.business) / 100, medicalAmt: (md * per.medical) / 100, charityAmt: (c * per.charity) / 100,
      rates: per,
    };
  });
  const sum = (k) => rows.reduce((a, r) => a + r[k], 0);
  const out = {
    valid: true, rows,
    businessMiles: sum("business"), businessTotal: sum("businessAmt"),
    medicalTotal: sum("medicalAmt"), charityTotal: sum("charityAmt"),
  };
  out.total = out.businessTotal + out.medicalTotal + out.charityTotal;
  out.hasActual = !blank(p.actualCost) && !blank(p.businessUsePct);
  if (out.hasActual) {
    out.actualDeduction = (Number(p.actualCost) * Number(p.businessUsePct)) / 100;
    out.actualDiff = out.actualDeduction - out.businessTotal; // positive = actual expenses higher
  }
  return out;
}
