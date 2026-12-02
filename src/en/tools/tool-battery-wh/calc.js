// US edition of the power tool battery Ah to Wh calculator.
// Core math is shared with the Japanese tool (src/tools/tool-battery-wh/calc.js).
// This file adds US voltage presets, pounds input and the airline (FAA) limit group.
// Pure functions: importable from Node and the browser.
import { batteryWh, whToAh, whPerKg, portableDraw, chargesFromPortable, ceilWh } from "../../../tools/tool-battery-wh/calc.js";
import { flightCategory, displayDigits } from "../../../tools/mah-wh/calc.js";
export { displayDigits };

export { batteryWh, whToAh, portableDraw, chargesFromPortable, ceilWh, flightCategory };

export const LB_PER_KG = 1 / 0.45359237;
export const DEFAULT_EFFICIENCY = 0.85;

// Marketing voltage vs. nominal voltage. Use the nominal figure for Wh.
// DeWalt product pages give: 20V MAX -> nominal 18; 60V MAX -> nominal 54; 120V MAX -> nominal 108.
export const VOLTAGES = [
  { v: 18, label: "18 V (nominal; sold as 18V or 20V MAX)" },
  { v: 54, label: "54 V (nominal; sold as 60V MAX)" },
];

function round6(x) {
  return Math.round(x * 1e6) / 1e6;
}

function optional(x) {
  if (x === undefined || x === null || x === "") return NaN;
  const n = Number(x);
  return n > 0 && Number.isFinite(n) ? n : NaN;
}

/** Wh per pound. Weight is optional; blank, 0 or negative gives NaN. */
export function whPerLb(wh, lb) {
  const l = optional(lb);
  if (!(wh > 0) || !Number.isFinite(l)) return NaN;
  return round6(wh / l);
}

/**
 * Compare several batteries.
 * @param {{name?:string, volt:number|string, ah:number|string, count?:number|string, lb?:number|string}[]} items
 * @returns rows with wh, perLb, ratio (largest = 1) and group ("ok100" | "ok160" | "over160") for ONE battery pack.
 *   The airline group is for a single pack (Wh of one battery), because limits apply per battery.
 */
export function compareBatteries(items) {
  const rows = items.map((it, index) => {
    const wh = batteryWh(it.volt, it.ah, it.count);
    const one = batteryWh(it.volt, it.ah, 1);
    return {
      index,
      name: it.name || "",
      valid: Number.isFinite(wh),
      wh,
      oneWh: one,
      perLb: Number.isFinite(wh) ? whPerLb(wh, optional(it.lb) * (Number(it.count) > 0 ? Number(it.count) : 1)) : NaN,
      group: Number.isFinite(one) ? flightCategory(one) : "",
      ratio: NaN,
    };
  });
  const max = Math.max(0, ...rows.filter((r) => r.valid).map((r) => r.wh));
  for (const r of rows) if (r.valid && max > 0) r.ratio = round6(r.wh / max);
  return rows;
}

export { whPerKg };

export const GROUP_LABEL = {
  ok100: "100 Wh or less",
  ok160: "101 to 160 Wh (airline approval)",
  over160: "Over 160 Wh (not allowed)",
};
