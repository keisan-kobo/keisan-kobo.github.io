// Freelance hourly rate estimate (pure functions, no DOM).

const blank = (v) => v === undefined || v === null || v === "";
const n0 = (v) => (blank(v) ? 0 : Number(v));

/**
 * p: { takeHome (yearly, after tax), expenses (yearly), taxPct (income tax + SE tax estimate, % of profit),
 *      weeksOff, hoursPerWeek, daysPerWeek, billablePct }
 * Revenue needed = takeHome / (1 - tax) + expenses  (tax applies to profit = revenue - expenses)
 */
export function hourlyRate(p = {}) {
  if (blank(p.takeHome) || !(Number(p.takeHome) > 0)) return { valid: false, reason: "Enter your target take-home income per year." };
  for (const k of ["expenses", "taxPct", "weeksOff"]) if (!blank(p[k]) && !(Number(p[k]) >= 0)) return { valid: false, reason: "Use numbers of zero or more." };
  if (!(Number(p.hoursPerWeek) > 0)) return { valid: false, reason: "Enter the hours you work per week." };
  if (!(Number(p.daysPerWeek) > 0) || Number(p.daysPerWeek) > 7) return { valid: false, reason: "Days per week must be between 1 and 7." };
  if (!(Number(p.billablePct) > 0) || Number(p.billablePct) > 100) return { valid: false, reason: "Billable share must be above 0 and at most 100%." };
  if (p.taxPct === "") return { valid: false, reason: "Enter a tax and contribution percentage. Enter 0 to leave taxes out." };
  const tax = n0(p.taxPct);
  if (tax >= 100) return { valid: false, reason: "Tax rate must be under 100%." };
  const weeksOff = n0(p.weeksOff);
  if (weeksOff >= 52) return { valid: false, reason: "Weeks off must be under 52." };

  const profit = Number(p.takeHome) / (1 - tax / 100);
  const revenue = profit + n0(p.expenses);
  const weeks = 52 - weeksOff;
  const hoursYear = weeks * Number(p.hoursPerWeek);
  const billableHours = hoursYear * Number(p.billablePct) / 100;
  const hourly = revenue / billableHours;
  const billablePerDay = (Number(p.hoursPerWeek) / Number(p.daysPerWeek)) * Number(p.billablePct) / 100;
  return {
    valid: true, profit, taxAmount: profit - Number(p.takeHome), revenue, weeks, hoursYear, billableHours,
    hourly, daily: hourly * billablePerDay, billablePerDay, workDays: weeks * Number(p.daysPerWeek),
    monthlyRevenue: revenue / 12,
  };
}
