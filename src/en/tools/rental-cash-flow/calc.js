// Rental property cash flow estimate (pure functions, no DOM).
// Taxes on income and depreciation are NOT modeled.

const blank = (v) => v === undefined || v === null || v === "";
const n0 = (v) => (blank(v) ? 0 : Number(v));

/** Convert an amount entered per month or per year to a yearly amount. */
export function toAnnual(amount, period) {
  const a = n0(amount);
  return period === "month" ? a * 12 : a;
}

/** Level monthly payment for a fully amortizing loan (standard amortization formula). */
export function monthlyPayment(loan, ratePct, years) {
  const L = Number(loan), y = Number(years);
  if (!(L > 0) || !(y > 0)) return 0;
  const n = Math.round(y * 12);
  const i = Number(ratePct) / 100 / 12;
  if (!(n > 0)) return 0;
  if (i === 0) return L / n;
  return (L * i) / (1 - Math.pow(1 + i, -n));
}

/**
 * p: { rent (monthly), vacancyPct, mgmtPct, taxYear, insuranceYear, hoaYear, repairsYear (all yearly USD),
 *      price, down, closing, loan (optional; blank = price - down), ratePct, years }
 */
export function rentalCashFlow(p = {}) {
  if (blank(p.rent) || !(Number(p.rent) > 0)) return { valid: false, reason: "Enter the monthly rent." };
  const opt = ["vacancyPct", "mgmtPct", "taxYear", "insuranceYear", "hoaYear", "repairsYear", "price", "down", "closing", "loan", "ratePct", "years"];
  for (const k of opt) if (!blank(p[k]) && !(Number(p[k]) >= 0)) return { valid: false, reason: "Use numbers of zero or more." };
  if (n0(p.vacancyPct) > 100 || n0(p.mgmtPct) > 100) return { valid: false, reason: "Percentages must be between 0 and 100." };

  if (p.price === "" && blank(p.loan)) return { valid: false, reason: "Enter the purchase price, or the loan amount (0 if there is no loan)." };
  const price = n0(p.price), down = n0(p.down), closing = n0(p.closing);
  const loan = blank(p.loan) ? Math.max(0, price - down) : Number(p.loan);
  const warnings = [];
  if (down > price && price > 0) warnings.push("Down payment is larger than the price.");
  if (loan > 0 && blank(p.ratePct)) return { valid: false, reason: "Enter the loan interest rate (use 0 only for an interest-free loan)." };
  if (loan > 0 && !(n0(p.years) > 0)) return { valid: false, reason: "Enter the loan term in years." };

  const gross = Number(p.rent) * 12;
  const vacancy = gross * n0(p.vacancyPct) / 100;
  const collected = gross - vacancy;
  const mgmt = collected * n0(p.mgmtPct) / 100;
  const tax = n0(p.taxYear), ins = n0(p.insuranceYear), hoa = n0(p.hoaYear), repairs = n0(p.repairsYear);
  const opex = mgmt + tax + ins + hoa + repairs;
  const noi = collected - opex;
  const pmt = monthlyPayment(loan, p.ratePct, p.years);
  const debtYear = pmt * 12;
  const cfYear = noi - debtYear;
  // All cash (loan entered as 0): the whole price is paid in cash, not just the down payment
  const allCash = !blank(p.loan) && loan === 0 && price > 0;
  const cash = (allCash ? price : down) + closing;
  return {
    valid: true, warnings, gross, vacancy, collected, mgmt, tax, insurance: ins, hoa, repairs, opex, noi,
    loan, payment: pmt, debtYear, cfYear, cfMonth: cfYear / 12,
    cashInvested: cash, allCash,
    capRate: price > 0 ? noi / price : null,
    cashOnCash: cash > 0 ? cfYear / cash : null,
    dscr: debtYear > 0 ? noi / debtYear : null,
  };
}
