import { num, fmt, live, setText, setHTML, escapeHTML } from "/assets/common.js";
import { capitalGains, STANDARD_DEDUCTION, STANDARD_DEDUCTION_2027 } from "./calc.js";

const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const usd = (n) => "$" + fmt(n, 0);
const form = document.getElementById("calc-form");

function update() {
  const year = Number(document.getElementById("year").value);
  document.querySelectorAll(".yr").forEach((e) => (e.textContent = year));
  // the hint's example: a $60,000 gain minus the single standard deduction of that year
  setText("hint-gain", fmt(60000 - (year === 2027 ? STANDARD_DEDUCTION_2027 : STANDARD_DEDUCTION).single));
  const r = capitalGains({
    year,
    status: document.getElementById("status").value,
    income: v("income"),
    ltGain: v("lt"),
    stGain: v("st"),
    otherNii: v("nii"),
    magi: v("magi"),
  });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  setText("r-main", fmt(r.total, 0));
  const rows = [
    ["Long-term gain taxed at 0%", usd(r.at0)],
    ["Long-term gain taxed at 15%", usd(r.at15)],
    ["Long-term gain taxed at 20%", usd(r.at20)],
    ["Long-term capital gains tax", usd(r.ltTax)],
    ["Tax added by short-term gain (ordinary rates)", usd(r.stTax)],
    ["Net Investment Income Tax (3.8%)", usd(r.niit)],
    ["Total on these gains (estimate)", usd(r.total)],
    ["Share of total gains", r.gains > 0 ? fmt(r.effectiveRate * 100, 1) + "%" : "—"],
    ["Ordinary tax bracket at the top of your income", fmt(r.ordinaryRate * 100, 0) + "%"],
  ];
  const notes = [];
  if (r.magiEstimated) notes.push(`MAGI was estimated as ${usd(r.magi)} (taxable income + gains + standard deduction). Enter your own MAGI for a better NIIT figure. NIIT threshold: ${usd(r.niitThreshold)}.`);
  else notes.push(`NIIT threshold for your filing status: ${usd(r.niitThreshold)}.`);
  setHTML("r-detail", `<dl>${rows.map(([k, d]) => `<dt>${k}</dt><dd>${d}</dd>`).join("")}</dl>${notes.map((n) => `<p>${n}</p>`).join("")}`);
}

live(form, update);
