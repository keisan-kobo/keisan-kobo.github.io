import { num, fmt, live, setText, setHTML, escapeHTML } from "/assets/common.js";
import { childTaxCredit } from "./calc.js";

const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const usd = (n) => "$" + fmt(n, 0);
const form = document.getElementById("calc-form");

function update() {
  const r = childTaxCredit({
    status: document.getElementById("status").value,
    magi: v("magi"),
    children: v("children"),
    others: v("others"),
    earned: v("earned"),
    tax: v("tax"),
  });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  setText("r-main", fmt(r.credit, 0));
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
      rows.push(["Most that could be refundable (ACTC)", usd(r.refundable)]);
    }
    rows.push(["Cap: $1,700 per child", usd(r.actcCap)]);
    rows.push(["Cap: 15% of earned income over $2,500", usd(r.earnedLimit)]);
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
