// RV tank days: how long fresh, gray and black tanks last. No Japanese version, so the math lives here.
// Pure functions: importable from Node and from the browser.

// Example per-person daily amounts (gallons per person per day). These are EXAMPLES, not measured or official figures.
// The page tells the user to replace them with their own numbers.
export const EXAMPLE_USE = { fresh: 8, gray: 6, black: 2 };

const ok = (v) => v !== "" && v !== null && v !== undefined && Number.isFinite(Number(v));

/**
 * One tank. Usable gallons = capacity x usable share. Days = usable / (people x gallons per person per day).
 * Returns { ok, usable, perDay, days }.
 */
export function tankDays(capacityGal, usableShare, people, perPersonPerDay) {
  const bad = { ok: false, usable: NaN, perDay: NaN, days: NaN };
  if (!ok(capacityGal) || !(Number(capacityGal) > 0)) return bad;
  if (!ok(usableShare) || !(Number(usableShare) > 0 && Number(usableShare) <= 1)) return bad;
  if (!ok(people) || !(Number(people) > 0) || !ok(perPersonPerDay) || !(Number(perPersonPerDay) > 0)) return bad;
  const usable = Number(capacityGal) * Number(usableShare);
  const perDay = Number(people) * Number(perPersonPerDay);
  return { ok: true, usable, perDay, days: usable / perDay };
}

/**
 * All three tanks. tanks: { fresh, gray, black }, each { capacity, perPerson } (perPerson "" or 0 skips the tank).
 * Returns { ok, rows: [{ key, ...tankDays }], limiting: key of the tank that fills (gray/black) or empties (fresh) first, days }.
 */
export function tanksSummary({ tanks, usableShare, people }) {
  const keys = ["fresh", "gray", "black"];
  const rows = keys.map((key) => ({ key, ...tankDays(tanks[key]?.capacity, usableShare, people, tanks[key]?.perPerson) }));
  const valid = rows.filter((r) => r.ok);
  if (!valid.length) return { ok: false, rows };
  const first = valid.reduce((a, b) => (b.days < a.days ? b : a));
  return { ok: true, rows, limiting: first.key, days: first.days };
}

/** "3.4 days" -> "3 days 10 h" style text. */
export function formatDays(d) {
  if (!Number.isFinite(d) || d < 0) return "—";
  const totalH = Math.round(d * 24);
  const days = Math.floor(totalH / 24);
  const h = totalH % 24;
  if (days === 0) return `${h} h`;
  return h === 0 ? `${days} day${days === 1 ? "" : "s"}` : `${days} day${days === 1 ? "" : "s"} ${h} h`;
}
