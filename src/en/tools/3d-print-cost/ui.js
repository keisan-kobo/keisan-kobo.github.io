import { num, fmt, live, setText, setHTML, escapeHTML } from "/assets/common.js";
import { printCostUS } from "./calc.js";

// Blank fields (NaN) go to calc.js as "" (optional values count as 0, required ones give no result)
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const usd = (n, d = 2) => "$" + fmt(n, d);

const form = document.getElementById("calc-form");

function update() {
  const r = printCostUS({
    spoolPrice: v("price"),
    spoolWeight: v("spool"),
    usedG: v("used"),
    lossPct: v("loss"),
    hours: v("hh"),
    minutes: v("mm"),
    watts: v("watts"),
    tariff: v("tariff"),
    machinePrice: v("mprice"),
    machineLifeH: v("mlife"),
    consumablePerH: v("consum"),
    packaging: v("pack"),
    qty: v("qty"),
    marginPct: v("margin"),
    feePct: v("fee"),
  });

  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    setHTML("r-price", "");
    return;
  }

  setText("r-main", fmt(r.perPiece, 2));
  const rows = [
    ["Filament", `${usd(r.material)} (${usd(r.pricePerG, 3)} per g)`],
    ["Electricity", `${usd(r.electricity)} (${fmt(r.kwh, 3)} kWh)`],
    ["Printer depreciation", usd(r.depreciation)],
    ["Nozzles and wear parts", usd(r.consumable)],
    ["Failed-print allowance", usd(r.lossAmount)],
    ["Packaging", usd(r.packaging)],
  ];
  let html = `<dl>${rows.map(([k, d]) => `<dt>${k}</dt><dd>${d}</dd>`).join("")}</dl>`;
  if (r.qty > 1) html += `<p style="margin:.5rem 0 0"><strong>Total for ${fmt(r.qty)} parts: about ${usd(r.total)}</strong></p>`;
  if (r.warnings.length) html += `<p class="small">${r.warnings.map(escapeHTML).join("<br>")}</p>`;
  setHTML("r-detail", html);

  if (r.price === null) {
    setHTML("r-price", "");
  } else if (!r.price.ok) {
    setHTML("r-price", `<h3>Selling price</h3><p>${escapeHTML(r.price.reason)}</p>`);
  } else {
    const p = r.price;
    let h = `<h3>Selling price</h3><p class="big" style="margin:.2rem 0">${usd(p.sell)} <small>per part</small></p>`;
    h += `<dl><dt>Marketplace fee</dt><dd>${usd(p.feeUsd)}</dd><dt>Profit after fee</dt><dd>${usd(p.profit)} per part (${fmt(p.profitRate * 100, 1)}%)</dd>`;
    if (r.qty > 1) h += `<dt>Total for ${fmt(r.qty)} parts</dt><dd>sales ${usd(p.sellTotal)}, profit ${usd(p.profitTotal)}</dd>`;
    h += `</dl>`;
    setHTML("r-price", h);
  }
}

live(form, update);
