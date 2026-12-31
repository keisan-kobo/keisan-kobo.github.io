import { num, fmt, live, setText, setHTML, escapeHTML } from "/assets/common.js";
import { taxBrackets } from "./calc.js";

const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const usd = (n) => "$" + fmt(n, 0);
const pct = (x) => fmt(x * 100, x * 100 === Math.round(x * 100) ? 0 : 1) + "%";
const form = document.getElementById("calc-form");

function update() {
  const year = Number(document.getElementById("year").value);
  document.querySelectorAll(".yr").forEach((e) => (e.textContent = year));
  const r = taxBrackets({ year, income: v("income"), status: document.getElementById("status").value });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  setText("r-main", fmt(r.tax, 0));
  const summary = [
    ["Marginal rate", pct(r.marginal)],
    ["Effective rate", fmt(r.effective * 100, 1) + "%"],
    ["Taxable income", usd(r.income)],
  ];
  if (r.toNext !== null) summary.push(["Room left in this bracket", usd(r.toNext)]);
  const body = r.rows
    .map((b) => {
      const range = b.to === Infinity ? `Over ${usd(b.from)}` : `${usd(b.from)} to ${usd(b.to)}`;
      const dim = b.amount === 0 ? ' style="opacity:.5"' : "";
      return `<tr${dim}><td>${pct(b.rate)}</td><td>${range}</td><td>${usd(b.amount)}</td><td>${usd(b.tax)}</td></tr>`;
    })
    .join("");
  setHTML(
    "r-detail",
    `<dl>${summary.map(([k, d]) => `<dt>${k}</dt><dd>${d}</dd>`).join("")}</dl>` +
      `<div class="table-wrap"><table><thead><tr><th>Rate</th><th>Bracket</th><th>Income in bracket</th><th>Tax</th></tr></thead><tbody>${body}</tbody></table></div>`
  );
}

live(form, update);
