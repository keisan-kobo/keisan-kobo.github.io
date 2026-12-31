import { num, fmt, live, setText, setHTML, escapeHTML } from "/assets/common.js";
import { hsa } from "./calc.js";

const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const usd = (n) => "$" + fmt(n, 0);
const form = document.getElementById("calc-form");

function update() {
  const year = Number(document.getElementById("year").value);
  document.querySelectorAll(".yr").forEach((e) => (e.textContent = year));
  const r = hsa({
    year,
    coverage: document.getElementById("coverage").value,
    age55: document.getElementById("age55").checked,
    months: v("months"),
    lastMonthRule: document.getElementById("lmr").checked,
    employer: v("employer"),
    payroll: v("payroll"),
    direct: v("direct"),
    rate: v("rate"),
  });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  setText("r-main", fmt(r.limit, 0));
  const rows = [
    [r.year + " limit for you" + (r.usedMonths < 12 ? " (" + r.usedMonths + "/12 months)" : ""), usd(r.limit)],
    ["Employer contributions (counted against the limit)", usd(r.employer)],
    ["Room left for your own contributions", usd(r.room)],
    ["Your contributions so far", usd(r.own)],
    ["Still allowed", usd(r.remaining)],
  ];
  if (r.excess > 0) rows.push(["Over the limit by", usd(r.excess)]);
  rows.push(
    ["Federal income tax saved by your contributions (estimate)", usd(r.savingsNow)],
    ["Extra saving if you fill the rest (estimate)", usd(r.savingsRemaining)]
  );
  let extra = "";
  if (r.excess > 0) extra = "<p>Contributions above the limit are not deductible and may be taxed. See Form 8889 and IRS Publication 969.</p>";
  setHTML("r-detail", `<dl>${rows.map(([k, d]) => `<dt>${k}</dt><dd>${d}</dd>`).join("")}</dl>${extra}`);
}

live(form, update);
