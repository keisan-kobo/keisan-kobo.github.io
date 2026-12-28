// Battery runtime calculator (12 V / 24 V / 48 V banks). No Japanese version, so the math lives here.
// Pure functions: importable from Node and from the browser.

export const DEFAULT_INVERTER_EFFICIENCY = 0.85; // same planning figure as the power station runtime tool (Anker and EcoFlow examples)

// Usable share of the rated Ah before you stop discharging. Planning figures from Victron Energy:
// lead-acid about 50% usable, LiFePO4 80-100%. 0.8 is used for LiFePO4 to stay on the cautious side.
export const BATTERY_TYPES = [
  { key: "lead", label: "Lead-acid or AGM (about 50% usable)", dod: 0.5 },
  { key: "lifepo4", label: "LiFePO4 / lithium iron phosphate (about 80% used here)", dod: 0.8 },
];

const finite = (v) => v !== "" && v !== null && v !== undefined && Number.isFinite(Number(v));

/** Rated energy (Wh) = volts x Ah x batteries in parallel. */
export function batteryWh(volts, ah, count = 1) {
  const c = count === "" || count === undefined || count === null ? 1 : Number(count);
  if (!finite(volts) || !finite(ah) || !(Number(volts) > 0) || !(Number(ah) > 0) || !(c >= 1) || !Number.isFinite(c)) return NaN;
  return Number(volts) * Number(ah) * Math.floor(c);
}

/**
 * Load in watts at the battery. kind: "ac" (watts through an inverter), "dc-w" (watts, direct), "dc-a" (amps at battery voltage).
 * Returns { ok, loadW, batteryW }: loadW is what the appliance uses, batteryW is what the battery must supply.
 */
export function loadFromInput({ kind, value, volts, inverterEfficiency = DEFAULT_INVERTER_EFFICIENCY }) {
  const bad = { ok: false, loadW: NaN, batteryW: NaN };
  if (!finite(value) || !(Number(value) > 0)) return bad;
  const v = Number(value);
  if (kind === "ac") {
    const e = Number(inverterEfficiency);
    if (!(e > 0 && e <= 1)) return bad;
    return { ok: true, loadW: v, batteryW: v / e };
  }
  if (kind === "dc-w") return { ok: true, loadW: v, batteryW: v };
  if (kind === "dc-a") {
    if (!finite(volts) || !(Number(volts) > 0)) return bad;
    const w = v * Number(volts);
    return { ok: true, loadW: w, batteryW: w };
  }
  return bad;
}

/** Runtime (hours) = rated Wh x usable share / watts drawn from the battery. */
export function runtimeHours(ratedWh, dod, batteryW) {
  if (!(ratedWh > 0) || !(dod > 0 && dod <= 1) || !(batteryW > 0)) return NaN;
  return (ratedWh * dod) / batteryW;
}

/** Rated Ah needed to run batteryW for the given hours: Ah = W x h / (V x usable share). */
export function requiredAh(batteryW, hours, volts, dod) {
  if (!(batteryW > 0) || !(hours > 0) || !(volts > 0) || !(dod > 0 && dod <= 1)) return NaN;
  return (batteryW * hours) / (volts * dod);
}

/** "5 h 6 min" style text for a runtime in hours. */
export function formatHours(h) {
  if (!Number.isFinite(h) || h < 0) return "—";
  const total = Math.round(h * 60);
  if (total < 60) return `${total} min`;
  const hh = Math.floor(total / 60);
  const mm = total % 60;
  return `${hh} h ${mm} min`;
}

/** Round up to a whole number, ignoring floating-point noise (so an exact 250 stays 250, not 251). */
export function roundUp(x) {
  return Number.isFinite(x) ? Math.ceil(Math.round(x * 1e6) / 1e6) : NaN;
}
