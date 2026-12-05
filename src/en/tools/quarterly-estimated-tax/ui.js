import { num, fmt, live, setText, setHTML, escapeHTML } from "/assets/common.js";
import { quarterlyPlan } from "./calc.js";

const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const usd = (n) => "$" + fmt(n, 0);
const form = document.getElementById("calc-form");

function update() {
  const r = quarterlyPlan({
    incomeTax: v("itax"), seProfit: v("profit"), w2Wages: v("w2"), otherTax: v("other"),
    withholding: v("wh"), paid: v("paid"), priorTax: v("ptax"), priorAgi: v("pagi"),
    mfs: document.getElementById("mfs").checked,
  });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  setText("r-main", fmt(r.perPayment, 0));
  const rows = [
    ["Expected 2026 total tax", usd(r.currentTax) + (r.seAmount ? ` (includes ${usd(r.seAmount)} SE tax)` : "")],
    ["Withholding and payments already made", usd(r.credits)],
    ["Safe harbor A: 90% of 2026 tax", usd(r.currentSafe)],
    ["Safe harbor B: " + Math.round(r.priorRate * 100) + "% of 2025 tax", r.priorSafe === null ? "n/a (2025 tax not entered)" : usd(r.priorSafe)],
    ["Required annual payment (smaller of the two)", usd(r.required) + (r.basisUsed === "prior" ? " (2025 tax)" : " (90% of 2026)")],
    ["Still to pay in total", usd(r.toPay)],
    ["To owe nothing at filing, pay", usd(r.fullPay)],
  ];
  let html = `<dl>${rows.map(([k, d]) => `<dt>${k}</dt><dd>${d}</dd>`).join("")}</dl>`;
  if (r.notRequired) {
    html += `<p class="small">Estimated payments look <strong>not required</strong>: after withholding you would owe under $1,000, or your withholding alone reaches the required annual payment.</p>`;
  } else if (r.toPay === 0) {
    html += `<p class="small">Estimated payments are required, but the payments you have already made reach the required annual payment. Check that each was made by its due date.</p>`;
  } else {
    html += `<div class="table-wrap"><table><thead><tr><th>Payment</th><th>Due date</th><th>Amount</th></tr></thead><tbody>${r.schedule
      .map((s) => `<tr><td>${s.label}<br><span class="small">${s.covers}</span></td><td>${s.due}</td><td>${usd(s.amount)}</td></tr>`)
      .join("")}</tbody></table></div>`;
  }
  if (r.warnings && r.warnings.length) html += r.warnings.map((w) => `<p class="small">${w}</p>`).join("");
  setHTML("r-detail", html);
}

live(form, update);
