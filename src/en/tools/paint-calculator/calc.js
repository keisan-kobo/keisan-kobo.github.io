// US edition of the paint calculator.
// Core math is shared with the Japanese tool (src/tools/paint-amount/calc.js), which is
// unit-agnostic: area / coverage / amount only need to use consistent units.
// Here area is in sq ft, coverage is sq ft per gallon, and the "amount" it returns is gallons.
// Pure functions: importable from Node and the browser.
import { paintAmount, ceilSafe, wallArea } from "../../../tools/paint-amount/calc.js";
export { ceilSafe };

export const SQFT_PER_M2 = 10.763910416709722; // 1 m2 = 10.7639... sq ft (1 ft = 0.3048 m exactly)
export const L_PER_GAL = 3.785411784; // US liquid gallon
export const DEFAULT_COVERAGE = 350; // sq ft per gallon, low end of the 350-400 range Sherwin-Williams gives
export const DEFAULT_WASTE_PCT = 10;
export const DEFAULT_DOOR_SQFT = 20; // example: about 3 ft x 6.7 ft
export const DEFAULT_WINDOW_SQFT = 15; // example: about 3 ft x 5 ft

function round9(x) {
  return Math.round(x * 1e9) / 1e9;
}

export function toSqFt(value, unit) {
  const v = Number(value);
  if (!(v >= 0) || !Number.isFinite(v)) return NaN;
  return round9(unit === "m" ? v * SQFT_PER_M2 : v);
}

/**
 * Wall area in sq ft. Width (total wall length) and height in the chosen unit ("ft" or "m").
 * Doors and windows: counts times area each (area in sq ft or m2 to match the unit), plus
 * optional extra area to paint (ceiling, trim). Returns NaN if nothing is left to paint.
 */
export function roomAreaSqFt({ unit, width, height, doors, doorArea, windows, windowArea, extra }) {
  const k = unit === "m" ? SQFT_PER_M2 : 1; // area conversion to sq ft
  const blank = (x) => x === "" || x === undefined || x === null;
  const n = (x) => (blank(x) ? 0 : Number(x));
  const wall = wallArea({
    width,
    height,
    deduct: round9(n(doors) * n(doorArea) + n(windows) * n(windowArea)),
  });
  const ex = n(extra);
  if (!Number.isFinite(wall) || !(ex >= 0) || !Number.isFinite(ex)) return NaN;
  return round9((wall + ex) * k);
}

/**
 * Paint needed in gallons.
 *  gallons = area x coats / coverage x (1 + waste%)
 * Also returns the plan to buy: whole quarts, rolled up into 5-gallon pails, gallons and quarts.
 */
export function paintNeeded({ areaSqFt, coats, coverage, wastePct }) {
  const r = paintAmount({ areaM2: areaSqFt, coats, coverage, lossPct: wastePct });
  if (!r.ok) return { ok: false };
  const quarts = ceilSafe(r.totalL * 4);
  const pails = Math.floor(quarts / 20);
  const afterPails = quarts - pails * 20;
  const gallons = Math.floor(afterPails / 4);
  const qts = afterPails - gallons * 4;
  return {
    ok: true,
    netGal: r.netL,
    totalGal: r.totalL,
    liters: round9(r.totalL * L_PER_GAL),
    buyQuarts: quarts,
    buyGal: round9(quarts / 4),
    plan: { pails, gallons, quarts: qts },
  };
}

/** sq ft per gallon -> m2 per liter (for people who think in metric). */
export function coverageMetric(sqftPerGal) {
  const c = Number(sqftPerGal);
  if (!(c > 0) || !Number.isFinite(c)) return NaN;
  return round9(c / SQFT_PER_M2 / L_PER_GAL);
}
