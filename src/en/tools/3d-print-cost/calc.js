// US edition of the 3D print cost calculator.
// The math is shared with the Japanese tool (src/tools/3d-print-cost/calc.js);
// this file adds English validation messages, USD defaults and cent rounding.
// Pure functions: importable from Node and from the browser.
import { printCost, MAX_LOSS } from "../../../tools/3d-print-cost/calc.js";

export { MAX_LOSS };

// US average residential electricity price, EIA Electric Power Monthly, Table 5.6.A:
// 18.17 cents/kWh for September 2026 (preliminary; report released 2026-11-24).
export const DEFAULT_TARIFF = 0.18; // USD per kWh (rounded)
export const DEFAULT_SPOOL_PRICE = 20; // USD per 1 kg spool, a rough planning figure only

const blank = (v) => v === undefined || v === null || v === "";
const cents = (n) => Math.round(n * 100) / 100;

/**
 * Cost per piece in USD. Same inputs as the Japanese printCost (prices in USD, tariff in USD/kWh),
 * except the selling price rounds up to the cent.
 */
export function printCostUS(p = {}) {
  const needed = [p.spoolPrice, p.spoolWeight, p.usedG];
  if (needed.some(blank) || needed.some((v) => !(Number(v) > 0))) {
    return { valid: false, reason: "Enter the spool price, spool weight and the grams used for one print." };
  }
  const optional = ["lossPct", "hours", "minutes", "watts", "tariff", "machinePrice", "machineLifeH", "consumablePerH", "packaging", "marginPct", "feePct"];
  for (const k of optional) {
    if (!blank(p[k]) && !(Number(p[k]) >= 0)) return { valid: false, reason: "Use numbers of zero or more." };
  }
  if (!blank(p.lossPct) && Number(p.lossPct) > MAX_LOSS * 100) return { valid: false, reason: "Failure rate must be between 0 and 90%." };
  if (!blank(p.qty) && (!(Number(p.qty) >= 1) || !Number.isInteger(Number(p.qty)))) return { valid: false, reason: "Quantity must be a whole number, 1 or more." };

  const r = printCost({ ...p, roundUnit: 0.01 });
  if (!r.valid) return { valid: false, reason: "Check the values you entered." };

  const warnings = [];
  if (r.hours === 0) warnings.push("Print time is 0, so electricity, depreciation and wear parts are $0.");
  if (Number(p.machinePrice) > 0 && !(Number(p.machineLifeH) > 0)) warnings.push("Enter the expected printer life in hours as well, or depreciation stays at $0.");
  const out = { ...r, warnings };
  if (r.price) {
    if (!r.price.ok) {
      out.price = { ok: false, reason: "Fee rate plus margin must be under 100%." };
    } else {
      const sell = cents(r.price.sell);
      const fee = (sell * (Number(p.feePct) || 0)) / 100;
      const profit = sell - fee - r.perPiece;
      out.price = { ok: true, sell, feeUsd: fee, profit, profitRate: sell > 0 ? profit / sell : 0, sellTotal: sell * r.qty, profitTotal: profit * r.qty };
    }
  }
  return out;
}
