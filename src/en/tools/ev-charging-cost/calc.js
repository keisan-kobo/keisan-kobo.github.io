// EV home charging cost, with an optional gas-car comparison. No Japanese version, so the math lives here.
// Pure functions: importable from Node and from the browser.

// Charging efficiency (wall to battery). fueleconomy.gov: "often 84% to 93%" (published studies, Idaho National Laboratory data).
// The per-level values below are planning picks inside that range, not measured values.
export const LEVELS = [
  { key: "l1", label: "Level 1 (120 V outlet), about 85%", eff: 0.85 },
  { key: "l2", label: "Level 2 (240 V), about 90%", eff: 0.9 },
];

const ok = (v) => v !== "" && v !== null && v !== undefined && Number.isFinite(Number(v));
const pos = (v) => ok(v) && Number(v) > 0;

/** Energy the car uses per mile (kWh/mi) from kWh/100 mi ("kwh100") or mi/kWh ("mikwh"). */
export function kwhPerMile(mode, value) {
  if (!pos(value)) return NaN;
  const v = Number(value);
  return mode === "mikwh" ? 1 / v : v / 100;
}

/** kWh drawn from the wall for energy delivered to the battery: kWh / efficiency (0-1]. */
export function wallKwh(batteryKwh, efficiency) {
  if (!(batteryKwh >= 0) || !(efficiency > 0 && efficiency <= 1)) return NaN;
  return batteryKwh / efficiency;
}

/** Gas car cost per mile = $/gal / MPG. */
export function gasCostPerMile(mpg, pricePerGal) {
  if (!pos(mpg) || !(Number(pricePerGal) >= 0) || !ok(pricePerGal)) return NaN;
  return Number(pricePerGal) / Number(mpg);
}

/**
 * Main calculation.
 * input: { mode, value, rate, efficiency, includesLoss, batteryKwh, milesPerMonth }
 *  - efficiency: 0-1, wall to battery. When includesLoss is true the per-mile figure is already measured at the wall, so it is
 *    used only for the full-charge cost (battery kWh / efficiency).
 * Returns per-mile cost, full charge cost, monthly and yearly cost.
 */
export function evCost({ mode, value, rate, efficiency, includesLoss = false, batteryKwh, milesPerMonth }) {
  const bad = { ok: false };
  const kpm = kwhPerMile(mode, value);
  if (!Number.isFinite(kpm)) return bad;
  if (!ok(rate) || Number(rate) < 0) return bad;
  const chargeEff = Number(efficiency);
  const effOk = ok(efficiency) && chargeEff > 0 && chargeEff <= 1;
  if (!includesLoss && !effOk) return bad;
  const eff = includesLoss ? 1 : chargeEff;
  const wallKwhPerMile = kpm / eff;
  const costPerMile = wallKwhPerMile * Number(rate);
  const out = { ok: true, kwhPerMile: kpm, wallKwhPerMile, costPerMile, costPer100: costPerMile * 100, eff };
  if (pos(batteryKwh) && effOk) {
    out.fullKwhWall = Number(batteryKwh) / chargeEff;
    out.fullCost = out.fullKwhWall * Number(rate);
  }
  if (ok(milesPerMonth) && Number(milesPerMonth) >= 0) {
    out.monthCost = costPerMile * Number(milesPerMonth);
    out.yearCost = out.monthCost * 12;
    out.monthKwh = wallKwhPerMile * Number(milesPerMonth);
  }
  return out;
}

/** Compare to a gas car for the same monthly miles. Positive savings means the EV costs less. */
export function compareToGas(ev, mpg, pricePerGal, milesPerMonth) {
  const g = gasCostPerMile(mpg, pricePerGal);
  if (!ev || !ev.ok || !Number.isFinite(g)) return { ok: false };
  const out = { ok: true, gasPerMile: g, savingsPerMile: g - ev.costPerMile };
  if (ok(milesPerMonth) && Number(milesPerMonth) >= 0) {
    out.gasMonth = g * Number(milesPerMonth);
    out.savingsMonth = out.savingsPerMile * Number(milesPerMonth);
    out.savingsYear = out.savingsMonth * 12;
  }
  return out;
}

export function money(n, digits = 2) {
  if (!Number.isFinite(n)) return "—";
  return (n < 0 ? "-$" : "$") + Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}
