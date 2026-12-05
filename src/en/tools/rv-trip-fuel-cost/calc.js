// RV / road trip fuel cost. No Japanese version, so the math lives here.
// Pure functions: importable from Node and from the browser.

const ok = (v) => v !== "" && v !== null && v !== undefined && Number.isFinite(Number(v));

/**
 * input: { miles, roundTrip, mpg, pricePerGal, towingLossPct (0-90, optional), nights (optional), campPerNight (optional) }
 * Effective MPG = MPG x (1 - towing loss %). Fuel (gal) = miles driven / effective MPG.
 */
export function tripCost({ miles, roundTrip = false, mpg, pricePerGal, towingLossPct = 0, nights = 0, campPerNight = 0 }) {
  const bad = { ok: false };
  if (!ok(miles) || !(Number(miles) > 0) || !ok(mpg) || !(Number(mpg) > 0) || !ok(pricePerGal) || Number(pricePerGal) < 0) return bad;
  const loss = ok(towingLossPct) ? Number(towingLossPct) : 0;
  if (loss < 0 || loss >= 100) return bad;
  const n = ok(nights) ? Number(nights) : 0;
  const c = ok(campPerNight) ? Number(campPerNight) : 0;
  if (n < 0 || c < 0) return bad;
  const driven = Number(miles) * (roundTrip ? 2 : 1);
  const effMpg = Number(mpg) * (1 - loss / 100);
  const gallons = driven / effMpg;
  const fuelCost = gallons * Number(pricePerGal);
  const campCost = n * c;
  return { ok: true, driven, effMpg, gallons, fuelCost, fuelPerMile: fuelCost / driven, campCost, total: fuelCost + campCost };
}

/** Extra fuel cost caused by the towing loss, for display: cost at the effective MPG minus cost at the base MPG. */
export function towingExtra(base, miles, roundTrip, mpg, pricePerGal) {
  if (!base || !base.ok) return NaN;
  const driven = Number(miles) * (roundTrip ? 2 : 1);
  return base.fuelCost - (driven / Number(mpg)) * Number(pricePerGal);
}

export function money(n, digits = 2) {
  if (!Number.isFinite(n)) return "—";
  return "$" + n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}
