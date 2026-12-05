import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { sellingPrice } from "./calc.js";

const form = $("#calc-form");
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const usd = (n, d = 2) => "$" + fmt(n, d);

function update() {
  const markup = $("#mode").value === "markup";
  $("#f-margin").hidden = markup;
  $("#f-markup").hidden = !markup;
  const r = sellingPrice({
    pricePerKg: v("ppk"),
    usedG: v("used"),
    lossPct: v("loss"),
    hours: v("hh"),
    minutes: v("mm"),
    watts: v("watts"),
    tariff: v("tariff"),
    machinePrice: v("mprice"),
    machineLifeH: v("mlife"),
    packaging: v("pack"),
    laborMin: v("lmin"),
    hourlyRate: v("rate"),
    mode: markup ? "markup" : "margin",
    marginPct: v("margin"),
    markup: v("markup"),
    feePct: v("fee"),
    fixedFee: v("fixed"),
  });
  if (!r.ok) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  setText("r-main", fmt(r.price, 2));
  const b = r.base;
  const rows = [
    ["Filament", usd(b.material)],
    ["Electricity", `${usd(b.electricity)} (${fmt(b.kwh, 3)} kWh)`],
    ["Printer wear", usd(b.depreciation)],
    ["Failed-print allowance", usd(b.lossAmount)],
    ["Packaging", usd(b.packaging)],
    ["Your post-processing time", usd(r.laborCost)],
    ["Total cost per print", usd(r.cost)],
    ["Marketplace fees", usd(r.feeAmount)],
    ["Profit after fees", `${usd(r.profit)} (${fmt(r.margin * 100, 1)}% margin, ${fmt(r.markup, 2)}x markup)`],
  ];
  let html = `<dl>${rows.map(([k, d]) => `<dt>${k}</dt><dd>${d}</dd>`).join("")}</dl>`;
  if (r.profit < 0) html += `<p class="small">This price loses money after fees. Raise the margin or markup.</p>`;
  if (r.warnings.length) html += `<p class="small">${r.warnings.map(escapeHTML).join("<br>")}</p>`;
  html += `<p class="small">An estimate. Compare with prices for similar items before you list.</p>`;
  setHTML("r-detail", html);
}

live(form, update);
