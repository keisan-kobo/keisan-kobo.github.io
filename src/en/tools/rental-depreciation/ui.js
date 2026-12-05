import { num, fmt, live, setText, setHTML, escapeHTML } from "/assets/common.js";
import { rentalDepreciation } from "./calc.js";

const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const usd = (n) => "$" + fmt(n, 0);
const form = document.getElementById("calc-form");

function update() {
  const r = rentalDepreciation({
    price: v("price"), landPct: v("land"), costs: v("costs"), improvements: v("impr"),
    month: Number(document.getElementById("month").value), year: v("year"),
  });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  setText("r-main", fmt(r.fullYear, 0));
  const rows = [
    ["Depreciable basis (building and improvements)", usd(r.buildingBasis)],
    ["Land (not depreciable)", usd(r.land)],
    ["First year (" + r.startYear + ")", usd(r.firstYear) + ` (${fmt(r.rows[0].pct, 3)}%)`],
    ["Each full year", usd(r.fullYear) + " (3.636%)"],
    ["Last year (" + r.lastCalendarYear + ")", usd(r.lastYear) + ` (${fmt(r.rows[r.rows.length - 1].pct, 3)}%)`],
  ];
  let html = `<dl>${rows.map(([k, d]) => `<dt>${k}</dt><dd>${d}</dd>`).join("")}</dl>`;
  html += `<div class="table-wrap"><table><thead><tr><th>Recovery year</th><th>Calendar year</th><th>Rate</th><th>Depreciation</th><th>Total so far</th></tr></thead><tbody>${r.rows
    .map((x) => `<tr><td>${x.n}</td><td>${x.year}</td><td>${fmt(x.pct, 3)}%</td><td>${usd(x.amount)}</td><td>${usd(x.cumulative)}</td></tr>`)
    .join("")}</tbody></table></div>`;
  setHTML("r-detail", html);
}

live(form, update);
