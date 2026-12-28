// Solar panel sizing (how many watts / panels, and a battery bank estimate). No Japanese version.
// Efficiency and region guides are shared with the charge time tool. Pure functions: importable from Node and the browser.
import { DEFAULT_LOSS, combinedCoef } from "../../../tools/solar-charge-time/calc.js";
import { REGIONS, DEFAULT_PSH } from "../solar-charge-time/calc.js";

export { DEFAULT_LOSS, REGIONS, DEFAULT_PSH };

export const PANEL_SIZES = [100, 200, 400]; // common rated watts per panel

// Usable share of battery capacity (Victron Energy: lead-acid about 50%, LiFePO4 80-100%; 0.8 used for LiFePO4).
export const BATTERY_TYPES = [
  { key: "lead", label: "Lead-acid or AGM (about 50% usable)", dod: 0.5 },
  { key: "lifepo4", label: "LiFePO4 (about 80% used here)", dod: 0.8 },
];

const finite = (v) => v !== "" && v !== null && v !== undefined && Number.isFinite(Number(v));

/** Daily energy (Wh). A direct Wh value wins; otherwise watts x hours per day (hours 0 to 24). */
export function dailyNeedWh({ wh, watts, hours }) {
  if (finite(wh)) return Number(wh) > 0 ? Number(wh) : NaN;
  if (finite(watts) && finite(hours) && Number(watts) > 0 && Number(hours) > 0 && Number(hours) <= 24) return Number(watts) * Number(hours);
  return NaN;
}

/** Rated panel watts needed = daily Wh / (peak sun hours x system efficiency). */
export function requiredPanelW(dailyWh, peakSunHours, efficiency) {
  const c = combinedCoef(efficiency);
  if (!(dailyWh > 0) || !(Number(peakSunHours) > 0) || !Number.isFinite(c)) return NaN;
  return dailyWh / (Number(peakSunHours) * c);
}

/** Panels of a given rating needed to reach requiredW (rounded up). */
export function panelCount(requiredW, panelW) {
  if (!(requiredW > 0) || !(panelW > 0)) return NaN;
  return Math.ceil(requiredW / panelW - 1e-9);
}

/** For each common size: panels, total rated W, and expected Wh per day. */
export function panelOptions(requiredW, peakSunHours, efficiency, sizes = PANEL_SIZES) {
  const c = combinedCoef(efficiency);
  return sizes.map((w) => {
    const n = panelCount(requiredW, w);
    const totalW = n * w;
    return { panelW: w, count: n, totalW, dailyWh: totalW * Number(peakSunHours) * c };
  });
}

/** Battery energy (Wh, rated) = daily Wh x days of autonomy / usable share. */
export function batteryWhNeeded(dailyWh, autonomyDays, dod) {
  if (!(dailyWh > 0) || !(Number(autonomyDays) > 0) || !(dod > 0 && dod <= 1)) return NaN;
  return (dailyWh * Number(autonomyDays)) / dod;
}

/** Rated Ah at a system voltage. */
export function batteryAh(wh, volts) {
  if (!(wh > 0) || !(volts > 0)) return NaN;
  return wh / volts;
}

/** Round up to a whole number, ignoring floating-point noise (so an exact 250 stays 250, not 251). */
export function roundUp(x) {
  return Number.isFinite(x) ? Math.ceil(Math.round(x * 1e6) / 1e6) : NaN;
}
