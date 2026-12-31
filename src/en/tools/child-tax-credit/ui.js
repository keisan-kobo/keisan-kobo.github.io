import { num, fmt, live, setText, setHTML, escapeHTML } from "/assets/common.js";
import { childTaxCredit } from "./calc.js";

const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const usd = (n) => "$" + fmt(n, 0);
const form = document.getElementById("calc-form");

function update() {
  const year = Number(document.getElementById("year").value);
  document.querySelectorAll(".yr").forEach((e) => (e.textContent = year));
  const r = childTaxCredit({
    year,
    status: document.getElementById("status").value,
    magi: v("magi"),
    children: v("children"),
    others: v("others"),
    earned: v("earned"),
    tax: v("tax"),
  });
  if (!r.valid) {
    setText("r-main", "—");
    setText("r-note", "");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  if (r.needEarned) {
    setText("r-title", "Credit you can use: estimated");
    setText("r-main", "—");
    setText("r-note", "");
    setHTML("r-detail", `<p><strong>Enter your earned income.</strong> Your income tax is smaller than the credit (${usd(r.credit)}), and how much of the rest can be refunded depends on earned income. If you had none, enter 0.</p>`);
    return;
  }
  setText("r-title", r.taxGiven ? "Credit you can use: estimated" : "Maximum credit: estimated");
  setText("r-main", fmt(r.taxGiven ? r.usable : r.credit, 0));
  const unused = r.taxGiven ? r.credit - r.usable : 0;
  setText(
    "r-note",
    r.taxGiven
      ? unused >= 0.5 ? `The other ${usd(unused)} of the credit goes unused: your income tax is smaller than the credit, and only part of it can be refunded.` : ""
      : r.credit > 0 ? "Maximum credit. With little tax or earned income you may get less, even $0. Enter your income tax above to see what you can use." : ""
  );
  const rows = [
    ["Maximum before phase-out", usd(r.maxCredit)],
    [`Phase-out starts at MAGI of ${usd(r.threshold)}`, r.excess > 0 ? `reduced by ${usd(r.reduction)}` : "no reduction"],
    ["Credit after phase-out", usd(r.credit)],
  ];
  if (r.refundableMayApply) {
    if (r.taxGiven) {
      rows.push(["Offsets your income tax (nonrefundable)", usd(r.nonrefundable)]);
      rows.push(["Refundable (ACTC)", usd(r.refundable)]);
    } else {
      rows.push(["Most that could be refundable (ACTC)", r.earnedBlank ? "enter earned income" : usd(r.refundable)]);
    }
    rows.push([`Cap: ${usd(r.actcMax)} per child`, usd(r.actcCap)]);
    rows.push(["Cap: 15% of earned income over $2,500", r.earnedBlank ? "enter earned income" : usd(r.earnedLimit)]);
  } else if (r.taxGiven) {
    rows.push(["Offsets your income tax (nonrefundable)", usd(r.nonrefundable)]);
  }
  let html = `<dl>${rows.map(([k, d]) => `<dt>${k}</dt><dd>${d}</dd>`).join("")}</dl>`;
  if (r.credit === 0 && r.maxCredit > 0) html += "<p>At this income the credit is phased out completely.</p>";
  if (r.threeOrMore) html += '<p class="hint">With three or more children an alternative refundable calculation may give more. It is not included here.</p>';
  if (!r.refundableMayApply) html += '<p class="hint">The credit for other dependents is not refundable, and the Additional Child Tax Credit needs a qualifying child.</p>';
  setHTML("r-detail", html);
}

live(form, update);
