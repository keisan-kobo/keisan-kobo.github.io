// 3D print selling price: cost per print (reused from the 3D print cost tool) plus labor, then a price
// from a target margin or a markup multiple, with optional marketplace fees.
// Pure functions: importable from Node and from the browser.
import { printCostUS, DEFAULT_TARIFF } from "../3d-print-cost/calc.js";

export { DEFAULT_TARIFF };

const blank = (v) => v === undefined || v === null || v === "";
const opt = (v) => (blank(v) ? 0 : Number(v));
const ceilCent = (x) => Math.ceil(x * 100 - 1e-9) / 100;

/**
 * @param {object} p
 * @param {number} p.pricePerKg     filament price per kg (USD)  [required]
 * @param {number} p.usedG          grams per print              [required]
 * @param {number} [p.lossPct]      failed-print allowance, 0 to 90
 * @param {number} [p.hours] [p.minutes]  print time
 * @param {number} [p.watts] [p.tariff]   printer power and USD per kWh
 * @param {number} [p.machinePrice] [p.machineLifeH]  printer price and expected life in hours
 * @param {number} [p.packaging]    packaging per print (USD)
 * @param {number} [p.laborMin]     post-processing minutes per print
 * @param {number} [p.hourlyRate]   your hourly rate for that work (USD)
 * @param {"margin"|"markup"} p.mode
 * @param {number} p.marginPct      target margin, % of the selling price (mode margin)
 * @param {number} p.markup         multiple of cost, e.g. 2.5 (mode markup)
 * @param {number} [p.feePct]       marketplace fee, % of the selling price
 * @param {number} [p.fixedFee]     fixed fee per sale (USD)
 */
export function sellingPrice(p = {}) {
  if (blank(p.pricePerKg) || blank(p.usedG) || !(Number(p.pricePerKg) > 0) || !(Number(p.usedG) > 0)) {
    return { ok: false, reason: "Enter the filament price per kg and the grams used for one print." };
  }
  const labor = (() => {
    const m = opt(p.laborMin);
    const r = opt(p.hourlyRate);
    return { m, r };
  })();
  for (const x of [labor.m, labor.r, opt(p.feePct), opt(p.fixedFee)]) {
    if (!(x >= 0)) return { ok: false, reason: "Use numbers of zero or more." };
  }
  const base = printCostUS({
    spoolPrice: p.pricePerKg,
    spoolWeight: 1000,
    usedG: p.usedG,
    lossPct: p.lossPct,
    hours: p.hours,
    minutes: p.minutes,
    watts: p.watts,
    tariff: p.tariff,
    machinePrice: p.machinePrice,
    machineLifeH: p.machineLifeH,
    packaging: p.packaging,
    qty: 1,
  });
  if (!base.valid) return { ok: false, reason: base.reason };

  const laborCost = (labor.m / 60) * labor.r;
  const cost = base.perPiece + laborCost; // total cost to make one print, labor included
  const fee = opt(p.feePct) / 100;
  const fixedFee = opt(p.fixedFee);
  if (fee >= 1) return { ok: false, reason: "Marketplace fee must be under 100%." };

  let raw;
  if (p.mode === "markup") {
    const k = Number(p.markup);
    if (blank(p.markup) || !(k >= 1)) return { ok: false, reason: "Enter a markup of 1 or more (for example 2.5 means price is 2.5 times cost)." };
    raw = cost * k;
  } else {
    const margin = opt(p.marginPct) / 100;
    if (!(margin >= 0)) return { ok: false, reason: "Use a margin of zero or more." };
    if (fee + margin >= 1) return { ok: false, reason: "Marketplace fee plus margin must be under 100%." };
    raw = (cost + fixedFee) / (1 - fee - margin);
  }
  const price = ceilCent(raw);
  const feeAmount = price * fee + fixedFee;
  const profit = price - feeAmount - cost;
  return {
    ok: true,
    base,
    laborCost,
    cost,
    price,
    feeAmount,
    profit,
    margin: price > 0 ? profit / price : 0, // profit as a share of the price
    markup: cost > 0 ? price / cost : 0, // price as a multiple of cost
    warnings: base.warnings,
  };
}
