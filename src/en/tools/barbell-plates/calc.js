// Barbell plate loading: which plates go on each side for a target weight.
// Pure functions: importable from Node and from the browser.
// Method: search every combination of the plates you own (per side) and pick the one with the
// fewest plates. This can beat the greedy "largest plate first" answer (e.g. 60 lb per side = 35 + 25, not 45 + 10 + 5).
export const PLATE_SETS = {
  lb: [45, 35, 25, 10, 5, 2.5],
  kg: [25, 20, 15, 10, 5, 2.5, 1.25],
};
export const BAR_PRESETS = {
  lb: [45, 35],
  kg: [20, 15],
};
const MAX_TARGET = 3000; // sanity limit, in the entered unit

const U = 100; // work in integer hundredths to avoid float drift

/**
 * @param {{target:number, bar:number, plates:{w:number, count?:number|string|null}[]}} p
 *   plates[i].count = total plates you own of that weight (both sides). Blank / null = unlimited.
 *   Pairs are used, so an odd count loses one plate.
 */
export function plateLoad(p = {}) {
  const target = Number(p.target);
  const bar = Number(p.bar);
  if (p.target === "" || p.target == null || !(target > 0)) return { ok: false, reason: "Enter the total weight you want on the bar." };
  if (p.bar === "" || p.bar == null || !(bar >= 0)) return { ok: false, reason: "Enter the bar weight (0 or more)." };
  if (target > MAX_TARGET) return { ok: false, reason: `Keep the target under ${MAX_TARGET}.` };
  if (target < bar) return { ok: false, reason: "The target is lighter than the bar. Pick a lighter bar or a higher target." };

  const plates = (p.plates || [])
    .map((x) => ({ w: Number(x.w), count: x.count === "" || x.count == null ? Infinity : Math.floor(Number(x.count)) }))
    .filter((x) => x.w > 0 && (x.count === Infinity || x.count >= 2))
    .map((x) => ({ w: x.w, wu: Math.round(x.w * U), pairs: x.count === Infinity ? Infinity : Math.floor(x.count / 2) }))
    .sort((a, b) => b.w - a.w);
  for (const x of p.plates || []) {
    if (!(x.count === "" || x.count == null) && !(Number(x.count) >= 0)) return { ok: false, reason: "Plate counts must be 0 or more (or blank for no limit)." };
  }

  const targetU = Math.round(((target - bar) / 2) * U);
  const maxPlateU = plates.length ? Math.max(...plates.map((x) => x.wu)) : 0;
  const cap = targetU + maxPlateU;

  let states = new Map([[0, { n: 0, counts: {} }]]);
  for (const pl of plates) {
    const next = new Map();
    for (const [s, st] of states) {
      for (let k = 0; k <= pl.pairs; k++) {
        const ns = s + k * pl.wu;
        if (ns > cap) break;
        const n = st.n + k;
        const old = next.get(ns);
        if (!old || n < old.n) next.set(ns, { n, counts: k ? { ...st.counts, [pl.w]: k } : st.counts });
      }
    }
    states = next;
  }

  const build = (sumU) => {
    const st = states.get(sumU);
    const list = plates.filter((x) => st.counts[x.w]).map((x) => ({ w: x.w, n: st.counts[x.w] }));
    const perSide = sumU / U;
    return { perSide, perSidePlates: list, platesPerSide: st.n, total: bar + 2 * perSide };
  };

  if (states.has(targetU)) return { ok: true, exact: true, ...build(targetU), target };

  let below = -1;
  let above = Infinity;
  for (const s of states.keys()) {
    if (s < targetU && s > below) below = s;
    if (s > targetU && s < above) above = s;
  }
  return {
    ok: true,
    exact: false,
    target,
    below: below >= 0 ? build(below) : null,
    above: above !== Infinity ? build(above) : null,
  };
}
