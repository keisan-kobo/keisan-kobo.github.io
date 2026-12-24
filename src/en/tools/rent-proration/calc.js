// Prorated rent (pure functions, no DOM). Dates are plain calendar year/month/day (no time zones).

export const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
export function daysInMonth(y, m) {
  return [31, isLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
}

/** Parse "YYYY-MM-DD". Returns {y,m,d} or null. */
export function parseYMD(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || "").trim());
  if (!m) return null;
  const y = +m[1], mo = +m[2], d = +m[3];
  if (mo < 1 || mo > 12 || d < 1 || d > daysInMonth(y, mo)) return null;
  return { y, m: mo, d };
}

/**
 * p: { rent, date: "YYYY-MM-DD", mode: "in"|"out", method: "actual"|"30"|"365" }
 * mode "in": the move-in day counts, through the end of the month.
 * mode "out": from the 1st through the move-out day (counted).
 * "30": rent/30 per day; "365": rent x 12 / 365 per day. Charge never exceeds one month's rent.
 * A full month (move-in on the 1st, move-out on the last day) is always the full rent.
 */
export function prorate(p = {}) {
  const rent = Number(p.rent);
  if (p.rent === "" || p.rent == null || !(rent > 0)) return { valid: false, reason: "Enter the monthly rent." };
  const dt = parseYMD(p.date);
  if (!dt) return { valid: false, reason: "Pick a valid date." };
  const mode = p.mode === "out" ? "out" : "in";
  const method = ["actual", "30", "365"].includes(String(p.method)) ? String(p.method) : "actual";
  const dim = daysInMonth(dt.y, dt.m);
  const days = mode === "in" ? dim - dt.d + 1 : dt.d;
  const daily = method === "actual" ? rent / dim : method === "30" ? rent / 30 : (rent * 12) / 365;
  const raw = daily * days;
  const fullMonth = days === dim; // moved in on the 1st, or out on the last day
  const capped = raw > rent;
  const cents = (x) => Math.round(x * 100 + 1e-6) / 100; // 474.10499999... (floating point) is an exact half cent
  const amount = fullMonth ? cents(rent) : cents(Math.min(raw, rent));
  return { valid: true, days, daysInMonth: dim, daily, raw, capped, fullMonth, amount, remainder: Math.round((rent - amount) * 100) / 100, leapYear: isLeap(dt.y), method, mode };
}
