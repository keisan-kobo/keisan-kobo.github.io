// US edition of the appliance electricity cost calculator.
// The per-appliance math is shared with the Japanese tool (src/tools/denkidai/calc.js);
// this file adds a US default rate, US presets, multi-row totals and a yearly-kWh helper.
// Pure functions: importable from Node and from the browser.
import { applianceCost, energyCost } from "../../../tools/denkidai/calc.js";

export { applianceCost, energyCost };

// U.S. average residential price, September 2026 (EIA Electric Power Monthly, Table 5.6.A, preliminary): 18.17 cents/kWh.
export const DEFAULT_RATE = 0.1817; // $ per kWh
export const DAYS_PER_MONTH = 30;
export const DAYS_PER_YEAR = 365;

// Typical US values, not exact. Users should overwrite them with the label or a watt meter reading.
export const PRESETS = [
  { name: "LED bulb", w: 10, hours: 5 },
  { name: "Laptop", w: 60, hours: 6 },
  { name: "TV (50 in LED)", w: 80, hours: 4 },
  { name: "Box fan (low)", w: 50, hours: 8 },
  { name: "Electric blanket (queen)", w: 100, hours: 8 },
  { name: "Space heater (1,500 W setting)", w: 1500, hours: 4 },
  { name: "Refrigerator (average draw)", w: 50, hours: 24 },
  { name: "Wi-Fi router", w: 12, hours: 24 },
  { name: "Microwave", w: 1100, hours: 0.2 },
  { name: "3D printer (average)", w: 120, hours: 4 },
];

/**
 * Cost for a list of rows { w, hours, count } at a rate in $/kWh.
 * Rows that are completely blank are skipped; a row with only some fields is reported as not ok.
 * Returns { rows, totals, ok } where totals sums the ok rows.
 */
const rateOk = (rate) => rate !== "" && rate !== null && rate !== undefined && Number.isFinite(Number(rate)) && Number(rate) >= 0;

export function costTable(items, rate, monthDays = DAYS_PER_MONTH, yearDays = DAYS_PER_YEAR) {
  if (!rateOk(rate)) return { rows: (items || []).map(() => ({ blank: false, ok: false })), totals: { kwhDay: NaN, kwhMonth: NaN, kwhYear: NaN, day: NaN, month: NaN, year: NaN }, ok: false };
  const rows = (items || []).map((it) => {
    const blank = [it.w, it.hours].every((v) => v === "" || v === null || v === undefined || Number.isNaN(v));
    if (blank) return { blank: true, ok: false };
    const count = it.count === "" || it.count === undefined || it.count === null ? 1 : Number(it.count);
    if (!(count >= 0) || !Number.isFinite(count)) return { blank: false, ok: false };
    const r = applianceCost({ watts: Number(it.w) * count, hoursPerDay: it.hours, tariff: rate, monthDays, yearDays });
    if (!r.valid) return { blank: false, ok: false };
    return { blank: false, ok: true, kwhDay: r.kwhDay, kwhMonth: r.kwhMonth, kwhYear: r.kwhYear, day: r.day, month: r.month, year: r.year };
  });
  const totals = { kwhDay: 0, kwhMonth: 0, kwhYear: 0, day: 0, month: 0, year: 0 };
  for (const r of rows) {
    if (!r.ok) continue;
    for (const k of Object.keys(totals)) totals[k] += r[k];
  }
  return { rows, totals, ok: rows.some((r) => r.ok) };
}

/** Cost per year of a yearly kWh figure (for example from an EnergyGuide label). */
export function yearlyKwhCost(kwhPerYear, rate) {
  if (!rateOk(rate)) return { year: NaN, month: NaN, avgW: NaN };
  const r = energyCost(kwhPerYear, DAYS_PER_YEAR, rate);
  return r.valid ? { year: r.total, month: r.total / 12, avgW: r.avgW } : { year: NaN, month: NaN, avgW: NaN };
}

/** "$1.23" style text. */
export function money(n) {
  if (!Number.isFinite(n)) return "—";
  return "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
