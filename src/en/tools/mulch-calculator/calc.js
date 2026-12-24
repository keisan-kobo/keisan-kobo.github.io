// Mulch / gravel / topsoil calculator (cubic feet, cubic yards, bags). No Japanese version, so the math lives here.
// Pure functions: importable from Node and from the browser.

export const FT3_PER_YD3 = 27;
export const BAG_SIZES = [0.5, 0.75, 2, 3]; // cubic feet per bag the reader can pick

// Typical depth ranges in inches. Mulch: Iowa State Extension, "many hardwood chipped or shredded mulches are spread between 2 and 4 inches thick".
// Topsoil: Penn State Extension, "a minimum of 4 to 6 inches (firmed or settled depth)" for establishing turf.
// Gravel: no extension source checked. 2 to 4 inches is an EXAMPLE for a garden path; ask your supplier.
export const MATERIALS = [
  { key: "mulch", label: "Mulch", min: 2, max: 4, def: 3, basis: "Iowa State Extension: 2 to 4 inches for many chipped or shredded mulches" },
  { key: "topsoil", label: "Topsoil", min: 4, max: 6, def: 4, basis: "Penn State Extension: at least 4 to 6 inches (settled) of topsoil for a new lawn" },
  { key: "gravel", label: "Gravel", min: 2, max: 4, def: 2, basis: "Example only: 2 to 4 inches for a garden path. Check with your supplier" },
];

const ok = (v) => v !== "" && v !== null && v !== undefined && Number.isFinite(Number(v));

/** Area in square feet. shape "rect": a x b (length x width); shape "circle": a = diameter (b ignored). */
export function areaSqFt(shape, a, b) {
  if (!ok(a) || !(Number(a) > 0)) return NaN;
  if (shape === "circle") return Math.PI * (Number(a) / 2) ** 2;
  if (!ok(b) || !(Number(b) > 0)) return NaN;
  return Number(a) * Number(b);
}

/** Cubic feet = area (sq ft) x depth (in) / 12, plus an optional extra share (e.g. 5 for 5%). */
export function volumeFt3(areaSqFtValue, depthIn, extraPct = 0) {
  const x = ok(extraPct) ? Number(extraPct) : 0;
  if (!(areaSqFtValue > 0) || !ok(depthIn) || !(Number(depthIn) > 0) || x < 0) return NaN;
  return ((areaSqFtValue * Number(depthIn)) / 12) * (1 + x / 100);
}

export const ft3ToYd3 = (ft3) => ft3 / FT3_PER_YD3;

/** Whole bags needed (rounded up). A tiny epsilon avoids 3.0000000001 becoming 4. */
export function bagsNeeded(ft3, bagFt3) {
  if (!(ft3 > 0) || !(bagFt3 > 0)) return NaN;
  return Math.ceil(ft3 / bagFt3 - 1e-9);
}

/** Coverage of one cubic yard in square feet at a depth in inches: 27 x 12 / depth = 324 / depth. */
export function coverPerYd3(depthIn) {
  if (!(depthIn > 0)) return NaN;
  return (FT3_PER_YD3 * 12) / depthIn;
}

/**
 * Full result. input: { shape, a, b, depthIn, extraPct, bagFt3, pricePerBag, pricePerYd3 }
 * Costs are NaN-free only when the matching price is given.
 */
export function mulchResult({ shape, a, b, depthIn, extraPct = 0, bagFt3 = 2, pricePerBag = "", pricePerYd3 = "" }) {
  const area = areaSqFt(shape, a, b);
  const ft3 = volumeFt3(area, depthIn, extraPct);
  if (!Number.isFinite(ft3)) return { ok: false };
  const yd3 = ft3ToYd3(ft3);
  const bags = Object.fromEntries(BAG_SIZES.map((s) => [s, bagsNeeded(ft3, s)]));
  const chosenBags = bagsNeeded(ft3, Number(bagFt3));
  const out = { ok: true, area, ft3, yd3, bags, chosenBags };
  if (ok(pricePerBag) && Number(pricePerBag) >= 0 && Number.isFinite(chosenBags)) out.bagCost = chosenBags * Number(pricePerBag);
  if (ok(pricePerYd3) && Number(pricePerYd3) >= 0) out.bulkCost = yd3 * Number(pricePerYd3);
  return out;
}

export function money(n) {
  if (!Number.isFinite(n)) return "—";
  return "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
