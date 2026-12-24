import { num, fmt, live, setText, setHTML, escapeHTML } from "/assets/common.js";
import { hourlyRate } from "./calc.js";

const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const usd = (n, d = 0) => "$" + fmt(n, d);
const form = document.getElementById("calc-form");

function update() {
  const r = hourlyRate({
    takeHome: v("take"), expenses: v("exp"), taxPct: v("tax"), weeksOff: v("off"),
    hoursPerWeek: v("hpw"), daysPerWeek: v("dpw"), billablePct: v("bill"),
  });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  setText("r-main", fmt(r.hourly, 2));
  const rows = [
    ["Day rate", `${usd(r.daily, 0)} (${fmt(r.billablePerDay, 1)} billable hours per day)`],
    ["Revenue needed per year", usd(r.revenue)],
    ["Revenue needed per month", usd(r.monthlyRevenue)],
    ["Profit before tax", `${usd(r.profit)} (tax and contributions: ${usd(r.taxAmount)})`],
    ["Billable hours per year", `${fmt(r.billableHours, 0)} of ${fmt(r.hoursYear, 0)} hours worked`],
    ["Weeks worked", fmt(r.weeks, 1)],
  ];
  const t = num("tax");
  setHTML("r-detail", `${t > 0 && t < 1 ? `<p><strong>Tax is a percent. For 30%, enter 30, not 0.3.</strong></p>` : ""}<dl>${rows.map(([k, d]) => `<dt>${k}</dt><dd>${d}</dd>`).join("")}</dl>`);
}

live(form, update);
