// EV charging time (AC charging). No Japanese version, so the math lives here.
// Pure functions: importable from Node and from the browser.

// Common AC charger power levels in kW. Level 1: 1.4 kW is 120 V x 12 A; 1.9 kW is the figure DOE AFDC and EPA use for Level 1.
// Level 2: 7.2 kW is the AFDC figure for a typical residential unit (30 A); 9.6 kW is 240 V x 40 A and 11.5 kW is 240 V x 48 A (arithmetic, not a quoted figure).
export const CHARGERS = [
  { kw: 1.4, label: "Level 1, 120 V, 12 A (1.4 kW)" },
  { kw: 1.9, label: "Level 1, 120 V, 16 A (1.9 kW)" },
  { kw: 7.2, label: "Level 2, 240 V, 30 A (7.2 kW)" },
  { kw: 9.6, label: "Level 2, 240 V, 40 A (9.6 kW)" },
  { kw: 11.5, label: "Level 2, 240 V, 48 A (11.5 kW)" },
];

export const DEFAULT_EFFICIENCY = 0.9; // planning figure inside fueleconomy.gov's "often 84% to 93%"

const ok = (v) => v !== "" && v !== null && v !== undefined && Number.isFinite(Number(v));

/**
 * input: { capacityKwh, startPct, targetPct, chargerKw, onboardKw (optional, "" = no limit), efficiency (0-1) }
 * Power used = min(charger kW, onboard charger kW). Time = battery energy added / (power used x efficiency).
 */
export function chargeTime({ capacityKwh, startPct, targetPct, chargerKw, onboardKw = "", efficiency = DEFAULT_EFFICIENCY }) {
  const bad = { ok: false };
  if (![capacityKwh, startPct, targetPct, chargerKw, efficiency].every(ok)) return bad;
  const cap = Number(capacityKwh), s = Number(startPct), t = Number(targetPct), c = Number(chargerKw), e = Number(efficiency);
  if (!(cap > 0) || !(c > 0) || !(e > 0 && e <= 1)) return bad;
  if (s < 0 || s > 100 || t < 0 || t > 100 || t <= s) return bad;
  let power = c;
  let limitedBy = "charger";
  if (ok(onboardKw) && Number(onboardKw) > 0 && Number(onboardKw) < c) {
    power = Number(onboardKw);
    limitedBy = "onboard";
  }
  const addedKwh = (cap * (t - s)) / 100; // into the battery
  const wallKwh = addedKwh / e; // from the wall
  const hours = wallKwh / power;
  return { ok: true, addedKwh, wallKwh, power, limitedBy, hours, pctPerHour: ((power * e) / cap) * 100 };
}

/** "7 h 05 min" style text. */
export function formatHours(h) {
  if (!Number.isFinite(h) || h < 0) return "—";
  const total = Math.round(h * 60);
  if (total < 60) return `${total} min`;
  return `${Math.floor(total / 60)} h ${String(total % 60).padStart(2, "0")} min`;
}

/** Clock time after adding hours to a start time given as "HH:MM"; returns "HH:MM" plus day offset text. */
export function finishClock(startHHMM, hours) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(startHHMM || ""));
  if (!m || !Number.isFinite(hours)) return null;
  const hh = Number(m[1]), mm = Number(m[2]);
  if (hh > 23 || mm > 59) return null;
  const total = hh * 60 + mm + Math.round(hours * 60);
  const days = Math.floor(total / 1440);
  const rem = total % 1440;
  const clock = `${String(Math.floor(rem / 60)).padStart(2, "0")}:${String(rem % 60).padStart(2, "0")}`;
  return { clock, days };
}
