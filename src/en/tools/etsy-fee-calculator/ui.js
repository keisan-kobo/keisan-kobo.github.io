import { num, fmt, live, setText, setHTML, escapeHTML } from "/assets/common.js";
import { etsyFees } from "./calc.js";

const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const usd = (n) => (n < 0 ? "-$" : "$") + Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const form = document.getElementById("calc-form");

function update() {
  const r = etsyFees({
    price: v("price"), shipCharged: v("ship"), giftWrap: v("wrap"), taxPct: v("tax"),
    cost: v("cost"), shipActual: v("shipcost"), orders: v("orders"), offsite: document.getElementById("offsite").value,
    listingFee: v("f-list"), transactionPct: v("f-trans"), processingPct: v("f-pp"), processingFixed: v("f-ppfix"),
  });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  setText("r-main", (r.profit < 0 ? "-" : "") + Math.abs(r.profit).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  const rows = [
    ["Profit margin", fmt(r.margin * 100, 1) + "% of what the buyer pays you (before tax)"],
    ["Total Etsy fees", `${usd(r.fees)} (${fmt(r.feePct * 100, 1)}%)`],
    ["Listing fee", usd(r.listing)],
    ["Transaction fee", usd(r.transaction)],
    ["Payment processing", usd(r.processing)],
    ["Offsite Ads fee", usd(r.offsite)],
    ["Your costs (item and postage)", usd(r.costs)],
    ["Break-even item price", r.breakEvenPrice === null ? "n/a" : usd(r.breakEvenPrice)],
  ];
  let html = `<dl>${rows.map(([k, d]) => `<dt>${k}</dt><dd>${d}</dd>`).join("")}</dl>`;
  if (r.orders > 1) html += `<p style="margin:.5rem 0 0"><strong>${fmt(r.orders)} orders: sales ${usd(r.totals.revenue)}, fees ${usd(r.totals.fees)}, profit ${usd(r.totals.profit)}</strong></p>`;
  setHTML("r-detail", html);
}

live(form, update);
