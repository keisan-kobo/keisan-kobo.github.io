import { num, fmt, live, setText, setHTML, escapeHTML, $, $$ } from "/assets/common.js";
import { oneRepMax, roundTo } from "./calc.js";

const form = $("#calc-form");
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};

function update() {
  const unit = $("#unit").value;
  $$(".u-unit").forEach((e) => (e.textContent = unit));
  setText("r-unit", unit);
  const r = oneRepMax({ weight: v("weight"), reps: v("reps") });
  if (!r.ok) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    setHTML("r-table", "");
    return;
  }
  setText("r-main", fmt(r.average, 1));
  const rows = [
    ["Epley", r.epley],
    ["Brzycki", r.brzycki],
    ["Lombardi", r.lombardi],
  ];
  let html = `<dl>${rows.map(([k, x]) => `<dt>${k}</dt><dd>${fmt(x, 1)} ${unit}</dd>`).join("")}<dt>Range</dt><dd>${fmt(r.low, 1)} to ${fmt(r.high, 1)} ${unit}</dd></dl>`;
  if (r.highReps) html += `<p class="small">Over 10 reps the estimate is less reliable. Use a heavier set of 2 to 6 reps if you can do it safely.</p>`;
  setHTML("r-detail", html);
  const step = unit === "lb" ? 5 : 2.5;
  const t = r.table
    .map((x) => `<tr><td>${x.pct}%</td><td>${fmt(x.load, 1)} ${unit}</td><td>${fmt(roundTo(x.load, step), 1)} ${unit}</td></tr>`)
    .join("");
  setHTML("r-table", `<h3>% of 1RM</h3><div class="table-wrap"><table><thead><tr><th>Percent</th><th>Weight</th><th>Nearest ${step} ${unit}</th></tr></thead><tbody>${t}</tbody></table></div>`);
}

live(form, update);
