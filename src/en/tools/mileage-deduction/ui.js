import { num, fmt, live, setText, setHTML, escapeHTML } from "/assets/common.js";
import { mileage, RATES } from "./calc.js";

const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const usd = (n) => "$" + fmt(n, 2);
const form = document.getElementById("calc-form");
const yearSel = document.getElementById("year");

function syncPeriods() {
  const y = yearSel.value;
  document.getElementById("period2").hidden = RATES[y].length < 2;
  for (let i = 0; i < 2; i++) {
    const el = document.getElementById("plabel" + i);
    if (el && RATES[y][i]) el.textContent = RATES[y][i].label;
  }
}

function update() {
  syncPeriods();
  const y = yearSel.value;
  const miles = RATES[y].map((_, i) => ({ business: v("b" + i), medical: v("m" + i), charity: v("c" + i) }));
  const r = mileage({ year: y, miles, actualCost: v("actual"), businessUsePct: v("usepct") });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  setText("r-main", fmt(r.businessTotal, 2));
  const ratesTxt = (p) => `${p.business} / ${p.medical} / ${p.charity} cents`;
  let html = `<div class="table-wrap"><table><thead><tr><th>Period</th><th>Rates (business / medical or moving / charity)</th><th>Business</th><th>Medical or moving</th><th>Charity</th></tr></thead><tbody>${r.rows
    .map((x) => `<tr><td>${x.label}</td><td>${ratesTxt(x.rates)}</td><td>${usd(x.businessAmt)}</td><td>${usd(x.medicalAmt)}</td><td>${usd(x.charityAmt)}</td></tr>`)
    .join("")}</tbody></table></div>`;
  const rows = [
    ["Business mileage deduction", usd(r.businessTotal) + ` on ${fmt(r.businessMiles, 1)} miles`],
    ["Medical or military moving", usd(r.medicalTotal)],
    ["Charitable", usd(r.charityTotal)],
  ];
  html += `<dl>${rows.map(([k, d]) => `<dt>${k}</dt><dd>${d}</dd>`).join("")}</dl>`;
  if (r.hasActual) {
    const diff = Math.abs(r.actualDiff);
    html += `<p>Actual-expense estimate: ${usd(r.actualDeduction)}. ${r.actualDiff > 0 ? "That is higher than" : r.actualDiff < 0 ? "That is lower than" : "That equals"} the standard rate by about ${usd(diff)}.</p>`;
  }
  setHTML("r-detail", html);
}

live(form, update);
