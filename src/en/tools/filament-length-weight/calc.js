// US edition of the filament length <-> weight calculator.
// The math is shared with the Japanese tool (src/tools/filament-length-weight/calc.js);
// this file adds English material notes, ft / lb / oz conversions and a 1 kg spool table.
// Pure functions: importable from Node and from the browser.
import { gramsPerMeter, crossSectionCm2, roundTo } from "../../../tools/filament-length-weight/calc.js";

export { gramsPerMeter, crossSectionCm2, roundTo };

export const DIAMETERS = [1.75, 2.85]; // mm
export const M_PER_FT = 0.3048;
export const G_PER_OZ = 28.349523125;
export const G_PER_LB = 453.59237;

// Typical densities (g/cm3) from maker data sheets. Values match the Japanese tool.
export const MATERIALS = [
  { key: "PLA", name: "PLA", density: 1.24, note: "Bambu Lab PLA Basic lists 1.24; Polymaker PolyLite PLA lists 1.17. Polymaker's range for PLA products runs from about 1.17 to 1.37" },
  { key: "PETG", name: "PETG", density: 1.27, note: "eSUN PETG and Prusament PETG V0 list 1.27; Polymaker PolyLite PETG lists 1.25" },
  { key: "ABS", name: "ABS", density: 1.04, note: "Polymaker PolyLite ABS lists 1.04; ABS Max lists 1.06" },
  { key: "ASA", name: "ASA", density: 1.13, note: "Polymaker ASA lists 1.13" },
  { key: "TPU", name: "TPU (flexible)", density: 1.21, note: "eSUN TPU 64D lists 1.21; Polymaker PolyFlex TPU95 lists 1.22" },
  { key: "PC", name: "PC (polycarbonate)", density: 1.19, note: "Polymaker PolyLite PC lists 1.19" },
  { key: "PA", name: "Nylon (PA)", density: 1.12, note: "Polymaker PolyMide CoPA lists 1.12. Glass- or carbon-fiber nylons vary a lot by product" },
];

const blank = (v) => v === undefined || v === null || v === "";
const toNum = (v) => (blank(v) ? NaN : Number(v));
const NG = (reason) => ({ valid: false, reason });

export const toMeters = (value, unit) => value * (unit === "ft" ? M_PER_FT : 1);
export const fromMeters = (m, unit) => m / (unit === "ft" ? M_PER_FT : 1);
export const toGrams = (value, unit) => value * (unit === "lb" ? G_PER_LB : unit === "oz" ? G_PER_OZ : 1);
export const fromGrams = (g, unit) => g / (unit === "lb" ? G_PER_LB : unit === "oz" ? G_PER_OZ : 1);

function checkSpec(d, rho) {
  if (!(toNum(d) > 0) || !Number.isFinite(toNum(d))) return "Enter a diameter in mm greater than 0.";
  if (!(toNum(rho) > 0) || !Number.isFinite(toNum(rho))) return "Enter a density in g/cm3 greater than 0.";
  return null;
}

/** Length (m or ft) -> weight. Returns grams, plus lb and oz for display. */
export function weightFromLength(length, lengthUnit, diameterMm, density) {
  const bad = checkSpec(diameterMm, density);
  if (bad) return NG(bad);
  const L = toNum(length);
  if (Number.isNaN(L)) return NG("Enter a length.");
  if (!(L >= 0) || !Number.isFinite(L)) return NG("Length must be 0 or more.");
  const grams = toMeters(L, lengthUnit) * gramsPerMeter(diameterMm, density);
  return { valid: true, grams, lb: grams / G_PER_LB, oz: grams / G_PER_OZ };
}

/** Weight (g, oz or lb) -> length. Returns meters and feet. */
export function lengthFromWeight(weight, weightUnit, diameterMm, density) {
  const bad = checkSpec(diameterMm, density);
  if (bad) return NG(bad);
  const w = toNum(weight);
  if (Number.isNaN(w)) return NG("Enter a weight.");
  if (!(w >= 0) || !Number.isFinite(w)) return NG("Weight must be 0 or more.");
  const meters = toGrams(w, weightUnit) / gramsPerMeter(diameterMm, density);
  return { valid: true, meters, feet: meters / M_PER_FT };
}

/** Gross weight minus empty spool = filament left, then its length. A blank spool weight counts as 0. */
export function remaining(gross, spool, weightUnit, diameterMm, density) {
  const bad = checkSpec(diameterMm, density);
  if (bad) return NG(bad);
  const g = toNum(gross);
  const s = blank(spool) ? 0 : Number(spool);
  if (Number.isNaN(g)) return NG("Enter the weight of the spool with filament.");
  if (Number.isNaN(s) || !(s >= 0) || !(g >= 0) || !Number.isFinite(g) || !Number.isFinite(s)) return NG("Weights must be 0 or more.");
  if (s > g) return NG("The empty spool is heavier than the full spool. Check your numbers.");
  const netG = toGrams(g - s, weightUnit);
  const meters = netG / gramsPerMeter(diameterMm, density);
  return { valid: true, netG, meters, feet: meters / M_PER_FT };
}

/** Length of a spool of the given net weight (g), for the reference table. */
export function spoolLength(spoolG, diameterMm, density) {
  const gpm = gramsPerMeter(diameterMm, density);
  if (!(gpm > 0)) return { meters: NaN, feet: NaN };
  const meters = spoolG / gpm;
  return { meters, feet: meters / M_PER_FT };
}
