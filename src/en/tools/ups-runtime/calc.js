// US edition of the UPS runtime estimate.
// Math is shared with the Japanese tool (src/tools/ups-runtime/calc.js); this file only adds English formatting.
// Pure functions: importable from Node and the browser.
import { ratedWatts, batteryWh, runtimeMinutes, requiredWh } from "../../../tools/ups-runtime/calc.js";

export { ratedWatts, batteryWh, runtimeMinutes, requiredWh };

/** Minutes -> "1 h 05 min", "44 min" or "30 sec" */
export function formatMinutes(min) {
  if (!Number.isFinite(min) || min < 0) return "—";
  if (Math.round(min * 60) < 60) return `${Math.round(min * 60)} sec`;
  const total = Math.round(min);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return h > 0 ? `${h} h ${m} min` : `${m} min`;
}

export const REASON_INPUT = "Enter the battery capacity and the load in watts.";
export const REASON_RANGE = "Enter percentages between 1 and 100.";
