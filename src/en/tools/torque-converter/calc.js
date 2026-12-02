// US edition of the torque unit converter.
// Math is shared with the Japanese tool (src/tools/torque-convert/calc.js); this file adds English unit labels.
// Pure functions: importable from Node and the browser.
import { UNITS as BASE_UNITS, convert, convertAll, compare, roundSig } from "../../../tools/torque-convert/calc.js";

export { convert, roundSig, compare };

const LABELS = {
  Nm: "N·m",
  Ncm: "N·cm",
  kgfm: "kgf·m",
  kgfcm: "kgf·cm",
  lbfft: "lbf·ft (ft-lb)",
  lbfin: "lbf·in (in-lb)",
};

export const UNITS = BASE_UNITS.map((u) => ({ ...u, label: LABELS[u.key] }));

/** Convert to every unit (rounded for display), with English labels. */
export function convertAllEn(value, from) {
  return convertAll(value, from).map((r) => ({ ...r, label: LABELS[r.key] }));
}
