import { num, fmt, live, setText, setHTML, escapeHTML } from "/assets/common.js";
import { retirement } from "./calc.js";

const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const usd = (n) => "$" + fmt(n, 0);
const $ = (id) => document.getElementById(id);
const form = $("calc-form");

function update() {
  const r = retirement({
    age: v("age"),
    c401: v("c401"),
    type401: $("type401").value,
    cIra: v("cira"),
    typeIra: $("typeira").value,
    rate: v("rate"),
    status: $("status").value,
    covered: $("covered").checked,
    spouseCovered: $("spouse").checked,
    magi: v("magi"),
    priorWages: v("wages"),
  });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  setText("r-main", fmt(r.limit401 + r.iraLimit, 0));
  const rows = [
    ["401(k) / 403(b) limit" + (r.catchUp ? " (includes " + usd(r.catchUp) + " catch-up)" : ""), usd(r.limit401)],
    ["401(k) still allowed", usd(r.remaining401)],
    [r.iraLimit < r.iraLimitAll ? "Roth IRA limit at your income" : "IRA limit (Traditional and Roth combined)", usd(r.iraLimit)],
    [r.iraLimit < r.iraLimitAll ? "Roth IRA still allowed" : "IRA still allowed", usd(r.remainingIra)],
  ];
  if (r.over401 > 0) rows.push(["401(k) over the limit by", usd(r.over401)]);
  if (r.overIra > 0) rows.push([r.iraLimit < r.iraLimitAll ? "Roth IRA over the limit by" : "IRA over the limit by", usd(r.overIra)]);
  rows.push(
    ["Income tax saved by 401(k) (estimate)", usd(r.save401)],
    ["Income tax saved by IRA deduction (estimate)", usd(r.saveIra)],
    ["Total income tax saved (estimate)", usd(r.saveTotal)]
  );
  const notes = [];
  if (r.rothCatchRule && r.forcedRoth > 0) notes.push(`Your wages are above $150,000, so about ${usd(r.forcedRoth)} of catch-up may have to be Roth and has no tax saving now.`);
  else if (r.rothCatchRule) notes.push("Your wages are above $150,000: catch-up contributions in a plan with a Roth option may have to be Roth.");
  if (r.typeIra === "traditional" && r.cIra > 0) {
    const d = r.ded;
    if (d.known && d.zone === "partial") notes.push(`Your MAGI is inside the phase-out range, so the Traditional IRA deduction is reduced to about ${usd(r.iraDeductible)} (Publication 590-A, Worksheet 1-2).`);
    else if (d.known && d.zone === "none") notes.push("Your income is above the phase-out range, so the Traditional IRA contribution is not deductible.");
    else if (!d.known && d.reason === "no-magi") notes.push("Enter your MAGI to check the Traditional IRA deduction. Until then the tool assumes it is fully deductible.");
    else if (!d.known) notes.push("The IRS release does not list a deduction range for this situation, so the tool assumes the IRA is fully deductible. Check IRS Publication 590-A.");
  }
  if (r.typeIra === "roth" && r.rothZone === "none") notes.push("Your MAGI is above the Roth IRA range for your filing status ($" + fmt(r.rothRange[0]) + " to $" + fmt(r.rothRange[1]) + "), so your Roth limit is $0 and you may not contribute directly.");
  else if (r.typeIra === "roth" && r.rothZone === "partial") notes.push("Your MAGI is inside the Roth IRA phase-out range ($" + fmt(r.rothRange[0]) + " to $" + fmt(r.rothRange[1]) + "), so your Roth limit is reduced from " + usd(r.iraLimitAll) + " to " + usd(r.iraLimit) + " (Publication 590-A, Worksheet 2-2).");
  setHTML("r-detail", `<dl>${rows.map(([k, d]) => `<dt>${k}</dt><dd>${d}</dd>`).join("")}</dl>${notes.map((n) => `<p>${n}</p>`).join("")}`);
}

live(form, update);
