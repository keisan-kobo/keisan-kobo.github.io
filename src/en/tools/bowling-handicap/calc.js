// Bowling league handicap: handicap = (basis - average) x percentage, fraction dropped, never below 0.
// Pure functions: importable from Node and from the browser.
export const MAX_BOWLERS = 5;

const blank = (v) => v === undefined || v === null || v === "";

/** Handicap for one bowler. Average and handicap both drop any fraction (rounded down). */
export function handicapFor(average, basis, pct) {
  const avg = Math.floor(Number(average));
  if (avg >= basis) return 0;
  return Math.floor(((basis - avg) * pct) / 100 + 1e-9);
}

/**
 * @param {{basis:number, pct:number, bowlers:{name?:string, average:number|string}[]}} p
 * Bowlers with a blank average are skipped (up to 5 are used).
 */
export function bowlingHandicap(p = {}) {
  const basis = Number(p.basis);
  const pct = Number(p.pct);
  if (blank(p.basis) || !(basis > 0 && basis <= 300)) return { ok: false, reason: "Enter a basis score between 1 and 300 (leagues often use 200, 210 or 220)." };
  if (blank(p.pct) || !(pct > 0 && pct <= 100)) return { ok: false, reason: "Enter a percentage above 0 and up to 100 (leagues often use 80, 90 or 100)." };
  const list = (p.bowlers || []).slice(0, MAX_BOWLERS).map((b, k) => ({ ...b, slot: k })).filter((b) => !blank(b.average));
  if (!list.length) return { ok: false, reason: "Enter at least one bowler's average." };
  const bowlers = [];
  for (const [i, b] of list.entries()) {
    const a = Number(b.average);
    if (!(a >= 0 && a <= 300)) return { ok: false, reason: "Averages must be between 0 and 300." };
    const average = Math.floor(a);
    const handicap = handicapFor(average, basis, pct);
    bowlers.push({ name: b.name && String(b.name).trim() ? String(b.name).trim() : `Bowler ${b.slot + 1}`, average, handicap, withHandicap: average + handicap });
  }
  const team = bowlers.reduce(
    (t, b) => ({ average: t.average + b.average, handicap: t.handicap + b.handicap, withHandicap: t.withHandicap + b.withHandicap }),
    { average: 0, handicap: 0, withHandicap: 0 }
  );
  return { ok: true, basis, pct, bowlers, team, count: bowlers.length };
}
