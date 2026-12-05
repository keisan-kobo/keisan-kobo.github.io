// Etsy seller fee and profit estimate for U.S. sellers using Etsy Payments (pure functions, no DOM).
// Rates checked against Etsy Help on 2026-12-06. Etsy can change them; each rate is a parameter.

export const DEFAULTS = {
  listingFee: 0.2, // USD per listing created or renewed (a sale renews a multi-quantity listing)
  transactionPct: 6.5, // % of item price + shipping + gift wrap
  processingPct: 3, // % of the whole payment (incl. shipping and sales tax)
  processingFixed: 0.25, // USD per order
  offsiteCap: 100, // USD per order
};

const blank = (v) => v === undefined || v === null || v === "";
const n0 = (v) => (blank(v) ? 0 : Number(v));
const round2 = (x) => Math.round(x * 100) / 100;

/**
 * p: { price, shipCharged, giftWrap, taxPct (sales tax collected by Etsy, affects processing fee only),
 *      cost (your cost per item), shipActual (what you pay for postage and packaging per order),
 *      orders (number of orders, each with one item), offsite: "none"|"15"|"12",
 *      listingFee, transactionPct, processingPct, processingFixed }
 */
export function etsyFees(p = {}) {
  if (blank(p.price) || !(Number(p.price) > 0)) return { valid: false, reason: "Enter the item price." };
  for (const k of ["shipCharged", "giftWrap", "taxPct", "cost", "shipActual", "listingFee", "transactionPct", "processingPct", "processingFixed"])
    if (!blank(p[k]) && !(Number(p[k]) >= 0)) return { valid: false, reason: "Use numbers of zero or more." };
  if (!blank(p.orders) && (!(Number(p.orders) >= 1) || !Number.isInteger(Number(p.orders)))) return { valid: false, reason: "Orders must be a whole number, 1 or more." };
  const d = DEFAULTS;
  const listing = blank(p.listingFee) ? d.listingFee : Number(p.listingFee);
  const tPct = blank(p.transactionPct) ? d.transactionPct : Number(p.transactionPct);
  const pPct = blank(p.processingPct) ? d.processingPct : Number(p.processingPct);
  const pFix = blank(p.processingFixed) ? d.processingFixed : Number(p.processingFixed);
  const orders = blank(p.orders) ? 1 : Number(p.orders);
  const offPct = p.offsite === "15" ? 15 : p.offsite === "12" ? 12 : 0;

  const item = Number(p.price), ship = n0(p.shipCharged), wrap = n0(p.giftWrap);
  const revenue = item + ship + wrap; // what the buyer pays you, before tax
  const tax = revenue * n0(p.taxPct) / 100;
  const transaction = revenue * tPct / 100;
  const processing = (revenue + tax) * pPct / 100 + pFix;
  const offsite = offPct ? Math.min(revenue * offPct / 100, d.offsiteCap) : 0;
  const fees = listing + transaction + processing + offsite;
  const costs = n0(p.cost) + n0(p.shipActual);
  const profit = revenue - fees - costs;
  // Item price at which profit is $0 (shipping and gift wrap charges unchanged; Offsite Ads cap ignored)
  const breakEven = () => {
    const v = (tPct + pPct * (1 + n0(p.taxPct) / 100) + offPct) / 100;
    if (v >= 1) return null;
    const rev = (listing + pFix + costs) / (1 - v);
    return Math.max(0, round2(rev - ship - wrap));
  };
  return {
    valid: true, orders, revenue, buyerPays: revenue + tax, tax, listing, transaction, processing, offsite, fees,
    feePct: fees / revenue, costs, profit, margin: profit / revenue,
    totals: { revenue: revenue * orders, fees: fees * orders, profit: profit * orders },
    breakEvenPrice: breakEven(),
  };
}
