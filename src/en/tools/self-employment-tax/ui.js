import { num, fmt, live, setText, setHTML, escapeHTML } from "/assets/common.js";
import { seTax } from "./calc.js";

const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const usd = (n) => "$" + fmt(n, 0);
const form = document.getElementById("calc-form");

function update() {
  const year = Number(document.getElementById("year").value);
  document.querySelectorAll(".yr").forEach((e) => (e.textContent = year));
  const r = seTax({ year, profit: v("profit"), w2Wages: v("w2"), status: document.getElementById("status").value });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  setText("r-main", fmt(r.total, 0));
  if (r.profit <= 0) {
    setHTML("r-detail", "<p>With no net profit there is no self-employment tax.</p>");
    return;
  }
  if (r.belowMinimum) {
    setHTML("r-detail", `<p>Net earnings of ${usd(r.netEarnings)} are under $400, so self-employment tax does not apply.</p>`);
    return;
  }
  const rows = [
    ["Net earnings (92.35% of profit)", usd(r.netEarnings)],
    ["Social Security (12.4%)", `${usd(r.ss)} on ${usd(r.ssTaxable)}${r.atWageBase ? " (limited by the " + r.year + " wage base of " + usd(r.wageBase) + ")" : ""}`],
    ["Medicare (2.9%)", usd(r.medicare)],
    ["Self-employment tax", usd(r.seTax)],
    ["Additional Medicare Tax (0.9%)", usd(r.addlMedicare)],
    ["Half of SE tax (income tax deduction)", usd(r.halfDeduction)],
    ["Per quarter (total / 4)", usd(r.quarterly)],
    ["Share of net profit", fmt(r.effectiveRate * 100, 1) + "%"],
  ];
  setHTML("r-detail", `<dl>${rows.map(([k, d]) => `<dt>${k}</dt><dd>${d}</dd>`).join("")}</dl>`);
}

live(form, update);
