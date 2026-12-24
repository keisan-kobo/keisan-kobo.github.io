// US edition of the power station runtime calculator.
// The math is shared with the Japanese tool (src/tools/portable-power-capacity/calc.js);
// this file only adds US presets (120 V, typical values), an English size label and an amps helper.
// Pure functions: importable from Node and from the browser.
import { requiredCapacity, runtimeHours, ceilWh } from "../../../tools/portable-power-capacity/calc.js";

export { requiredCapacity, runtimeHours, ceilWh };

export const DEFAULT_EFFICIENCY = 0.85; // typical usable share on AC output; manufacturers use about 0.8 to 0.85
export const VOLTS = 120; // US household outlet

// Typical US appliance draw. Real products vary a lot, so users should overwrite these with the label value.
export const PRESETS = [
  { name: "Phone charging", w: 15, hours: 2 },
  { name: "Laptop", w: 60, hours: 3 },
  { name: "LED lamp or string lights", w: 10, hours: 5 },
  { name: "Box fan (low)", w: 50, hours: 8 },
  { name: "Electric blanket (queen)", w: 100, hours: 8 },
  { name: "Refrigerator (average draw)", w: 50, hours: 24 },
  { name: "TV (50 in LED)", w: 80, hours: 3 },
  { name: "Wi-Fi router", w: 12, hours: 24 },
  { name: "CPAP with humidifier", w: 50, hours: 8 },
  { name: "Electric kettle", w: 1500, hours: 0.1 },
  { name: "Microwave", w: 1100, hours: 0.2 },
  { name: "Hair dryer", w: 1500, hours: 0.15 },
];

/** Current in amps for a load of w watts at 120 V (resistive approximation). */
export function amps(w, volts = VOLTS) {
  if (!(w >= 0) || !(volts > 0)) return NaN;
  return w / volts;
}

/** Rough size class (display only). The 1,000 and 2,000 Wh classes end at 1,024 and 2,048 Wh, common rated capacities, so the class is never smaller than the need. */
export function sizeClass(wh) {
  const requiredWh = Math.round(wh * 1e6) / 1e6;
  if (!(requiredWh > 0)) return "";
  if (requiredWh <= 300) return "Small (about 300 Wh or less)";
  if (requiredWh <= 500) return "Mid-size (about 500 Wh)";
  if (requiredWh <= 700) return "Mid-size (500 to 700 Wh)";
  if (requiredWh <= 1024) return "About 1,000 Wh class";
  if (requiredWh <= 2048) return "About 2,000 Wh class (large)";
  return "Over 2,000 Wh (a large unit plus expansion battery, or more than one unit)";
}

/** Size class plus the capacity to look for, because models in a class can be rated below the need. */
export function sizeText(wh) {
  const c = sizeClass(wh);
  if (!c) return "";
  const n = ceilWh(wh).toLocaleString("en-US");
  return `${c}. Look for ${n} Wh or more ${wh > 2048 ? "in total" : "on the label"}`;
}

/** Rows with only one of watts / hours filled in: they are left out of the total, so the page says so. */
export const halfBlank = (items) => items.filter((it) => Number.isNaN(it.w) !== Number.isNaN(it.hours)).length;
