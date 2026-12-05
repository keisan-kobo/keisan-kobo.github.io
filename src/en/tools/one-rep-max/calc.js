// One-rep max (1RM) estimates from a weight lifted for a number of reps.
// Pure functions: importable from Node and from the browser. Unit-agnostic (lb or kg in, same unit out).
export const MAX_REPS = 12;
export const PERCENTS = [100, 95, 90, 85, 80, 75, 70, 65, 60, 55, 50];

// Epley:    w * (1 + r / 30)   (for r = 1 the lifted weight itself is the 1RM)
// Brzycki:  w * 36 / (37 - r)
// Lombardi: w * r ^ 0.10
export const epley = (w, r) => (r === 1 ? w : w * (1 + r / 30));
export const brzycki = (w, r) => (w * 36) / (37 - r);
export const lombardi = (w, r) => w * Math.pow(r, 0.1);

export const roundTo = (x, step) => Math.round(x / step) * step;

/**
 * @param {{weight:number, reps:number}} p
 * @returns {{ok:false, reason:string} | {ok:true, epley:number, brzycki:number, lombardi:number, average:number, low:number, high:number, table:{pct:number, load:number}[], highReps:boolean}}
 */
export function oneRepMax(p = {}) {
  const w = Number(p.weight);
  const r = Number(p.reps);
  if (p.weight === "" || p.reps === "" || p.weight == null || p.reps == null || !(w > 0) || !(r >= 1)) {
    return { ok: false, reason: "Enter the weight you lifted and the number of reps (1 or more)." };
  }
  if (!Number.isInteger(r)) return { ok: false, reason: "Reps must be a whole number." };
  if (r > MAX_REPS) return { ok: false, reason: `Estimates get unreliable past about 10 reps, so this tool stops at ${MAX_REPS}. Use a set of ${MAX_REPS} reps or fewer.` };
  const e = epley(w, r);
  const b = brzycki(w, r);
  const l = lombardi(w, r);
  const average = (e + b + l) / 3;
  return {
    ok: true,
    epley: e,
    brzycki: b,
    lombardi: l,
    average,
    low: Math.min(e, b, l),
    high: Math.max(e, b, l),
    table: PERCENTS.map((pct) => ({ pct, load: (average * pct) / 100 })),
    highReps: r > 10,
  };
}
