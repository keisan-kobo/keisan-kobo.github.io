import { num, fmt, live, setText, setHTML, escapeHTML } from "/assets/common.js";
import { standardDeduction } from "./calc.js";

const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const usd = (n) => "$" + fmt(n, 0);
const el = (id) => document.getElementById(id);
const form = el("calc-form");

function update() {
  const year = Number(document.getElementById("year").value);
  document.querySelectorAll(".yr").forEach((e) => (e.textContent = year));
  setText("born", year - 64);
  const r = standardDeduction({
    year,
    status: el("status").value,
    seniors: el("seniors").value,
    blind: el("blind").value,
    dependent: el("dep").checked,
    earned: v("earned"),
    magi: v("magi"),
  });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  setText("r-main", fmt(r.standard, 0));
  const rows = [
    [r.dependent ? "Basic amount (limited, claimed as a dependent)" : "Basic amount", usd(r.basePart)],
    [`Additional: ${r.boxes} box${r.boxes === 1 ? "" : "es"} x ${usd(r.perBox)}`, usd(r.additional)],
    ["Standard deduction", usd(r.standard)],
  ];
  let html = `<dl>${rows.map(([k, d]) => `<dt>${k}</dt><dd>${d}</dd>`).join("")}</dl>`;
  if (r.seniors > 0) {
    html += "<h3>Senior deduction (separate)</h3>";
    if (!r.seniorEligible) {
      html += "<p>Married people must file jointly to claim the senior deduction, so this is $0 for married filing separately.</p>";
    } else {
      const note = r.magiGiven
        ? `MAGI threshold ${usd(r.seniorThreshold)}, reduced by 6% of the excess`
        : "Maximum shown. Enter MAGI to apply the phase-out";
      html += `<dl><dt>Per person</dt><dd>${usd(r.seniorPerPerson)}</dd><dt>${r.seniors} eligible ${r.seniors === 1 ? "person" : "people"}</dt><dd>${usd(r.senior)}</dd></dl><p class="hint">${note}. Needs a valid SSN. Not part of the standard deduction above.</p>`;
    }
  } else {
    html += `<p class="hint">Tax year ${r.year}. The senior deduction (up to $6,000 per person age 65+, 2025 to 2028) appears here when you choose 65 or older.</p>`;
  }
  setHTML("r-detail", html);
}

live(form, update);
