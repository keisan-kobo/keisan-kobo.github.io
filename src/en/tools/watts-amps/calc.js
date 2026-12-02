// US edition of the watts <-> amps calculator.
// Core math is shared with the Japanese tool (src/tools/watt-ampere/calc.js).
// This file adds US system presets (120 V, 240 V, DC 12/24/48 V) and a breaker check.
// Pure functions: importable from Node and the browser.
import { convert, displayDigits, normalizePf } from "../../../tools/watt-ampere/calc.js";
export { convert, displayDigits, normalizePf };

// kind "ac": power factor applies. kind "dc": power factor is always 1.
export const SYSTEMS = [
  { id: "120", v: 120, kind: "ac", label: "120 V AC (standard US outlet)" },
  { id: "240", v: 240, kind: "ac", label: "240 V AC (single-phase: dryer, range, EV charger)" },
  { id: "12", v: 12, kind: "dc", label: "12 V DC (nominal: car, RV, small battery)" },
  { id: "24", v: 24, kind: "dc", label: "24 V DC (nominal)" },
  { id: "48", v: 48, kind: "dc", label: "48 V DC (nominal)" },
];

export const BREAKER_SIZES = [15, 20, 30, 40, 50];
export const CONTINUOUS_FRACTION = 0.8; // rule of thumb: continuous load up to 80% of the breaker rating

function round9(x) {
  return Math.round(x * 1e9) / 1e9;
}

/**
 * Compare a load to a breaker. Continuous load = expected to run 3 hours or more.
 * Returns the breaker's rating in amps, 80% of it, and where the load sits.
 * ratio is load amps / breaker rating (not rounded for the comparison; level uses a small epsilon).
 */
export function breakerCheck({ loadAmps, breakerAmps, volts }) {
  const a = Number(loadAmps);
  const b = Number(breakerAmps);
  const v = Number(volts);
  if (!(a > 0) || !(b > 0) || !(v > 0) || !Number.isFinite(a + b + v)) return { ok: false };
  const contA = round9(b * CONTINUOUS_FRACTION);
  const ratio = round9(a / b);
  let level = "ok"; // at or under 80%
  if (round9(a - contA) > 1e-9) level = "caution"; // over 80%, up to 100%
  if (round9(a - b) > 1e-9) level = "over"; // over the breaker rating
  return { ok: true, level, ratio, ratedW: round9(b * v), contA, contW: round9(contA * v) };
}
