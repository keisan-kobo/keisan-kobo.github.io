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
  { name: "Electric blanket (queen, medium)", w: 100, hours: 8 },
  { name: "Refrigerator (average draw)", w: 60, hours: 24 },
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

/** Rough size class for the required capacity (display only). */
export function sizeClass(requiredWh) {
  if (!(requiredWh > 0)) return "";
  if (requiredWh <= 300) return "Small (about 300 Wh or less)";
  if (requiredWh <= 500) return "Mid-size (about 500 Wh)";
  if (requiredWh <= 700) return "Mid-size (500 to 700 Wh)";
  if (requiredWh <= 1100) return "About 1,000 Wh class";
  if (requiredWh <= 2200) return "About 2,000 Wh class (large)";
  return "Over 2,000 Wh (a large unit plus expansion battery, or more than one unit)";
}
