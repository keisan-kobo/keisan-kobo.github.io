// Home gym vs gym membership: cumulative cost and break-even month.
// Pure functions: importable from Node and from the browser. Money units are whatever you enter (USD in the UI).
export const WEEKS_PER_YEAR = 52;
export const YEARS = [1, 3, 5];

const blank = (v) => v === undefined || v === null || v === "";
const opt = (v) => (blank(v) ? 0 : Number(v));

/**
 * @param {{monthlyFee:number, joinFee?:number, travelPerVisit?:number, visitsPerWeek?:number, gearCost:number, gearYearly?:number}} p
 */
export function gymVsHome(p = {}) {
  if (blank(p.monthlyFee) || blank(p.gearCost)) return { ok: false, reason: "Enter the gym's monthly fee and the home gym equipment cost." };
  const monthlyFee = Number(p.monthlyFee);
  const gearCost = Number(p.gearCost);
  const joinFee = opt(p.joinFee);
  const travelPerVisit = opt(p.travelPerVisit);
  const visitsPerWeek = opt(p.visitsPerWeek);
  const gearYearly = opt(p.gearYearly);
  for (const x of [monthlyFee, gearCost, joinFee, travelPerVisit, visitsPerWeek, gearYearly]) {
    if (!(x >= 0) || !Number.isFinite(x)) return { ok: false, reason: "Use numbers of zero or more." };
  }
  if (visitsPerWeek > 14) return { ok: false, reason: "Visits per week looks too high. Enter 14 or fewer." };

  const visitsPerMonth = (visitsPerWeek * WEEKS_PER_YEAR) / 12;
  const travelMonthly = travelPerVisit * visitsPerMonth;
  const memberMonthly = monthlyFee + travelMonthly; // all-in running cost of the gym per month
  const homeMonthly = gearYearly / 12;

  const memberAt = (m) => joinFee + memberMonthly * m;
  const homeAt = (m) => gearCost + homeMonthly * m;

  // Month when the home gym's cumulative cost drops to the membership's.
  let breakEvenMonths;
  if (gearCost <= joinFee && memberMonthly >= homeMonthly) breakEvenMonths = 0; // home gym costs no more on day one or later
  else if (memberMonthly <= homeMonthly) breakEvenMonths = Infinity; // membership never costs more per month
  else breakEvenMonths = (gearCost - joinFee) / (memberMonthly - homeMonthly);

  // Low equipment cost but dearer upkeep: the home gym leads at first, then the membership becomes cheaper.
  const homeCheaperUntil = gearCost < joinFee && memberMonthly < homeMonthly ? (joinFee - gearCost) / (homeMonthly - memberMonthly) : null;

  const table = YEARS.map((y) => {
    const member = memberAt(y * 12);
    const home = homeAt(y * 12);
    return { years: y, member, home, saving: member - home }; // saving > 0 means home gym is cheaper
  });

  return { ok: true, visitsPerMonth, travelMonthly, memberMonthly, homeMonthly, breakEvenMonths, homeCheaperUntil, table };
}
