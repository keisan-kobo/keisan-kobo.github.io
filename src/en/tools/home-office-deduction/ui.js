import { num, fmt, live, setText, setHTML, escapeHTML } from "/assets/common.js";
import { homeOffice } from "./calc.js";

const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const usd = (n) => "$" + fmt(n, 0);
const form = document.getElementById("calc-form");

function update() {
  const own = document.getElementById("own").value === "own";
  document.getElementById("w-item").hidden = !own;
  const r = homeOffice({
    officeSqft: v("office"), homeSqft: v("home"), income: v("income"),
    housing: v("housing"), own, itemize: document.getElementById("item").value === "yes", utilities: v("util"), insurance: v("ins"), repairs: v("rep"), other: v("other"),
    depreciation: v("dep"), direct: v("direct"),
  });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  const best = Math.max(r.simplified, r.regular);
  setText("r-main", fmt(best, 0));
  const verdict = r.better === "tie" ? "The two methods give the same amount." : r.better === "regular" ? `Regular method is higher by about ${usd(r.difference)}.` : `Simplified method is higher by about ${usd(r.difference)}.`;
  const rows = [
    ["Simplified method", usd(r.simplified) + ` (${fmt(r.simpSqft, 0)} sq ft x $5)` + (r.simpLimited ? ", limited by income" : "")],
    ["Regular method", usd(r.regular) + ` (${fmt(r.pct * 100, 1)}% business use)` + (r.regLimited ? ", limited by income" : "")],
    ["Shared home expenses for the year", usd(r.sharedTotal)],
  ];
  let html = `<dl>${rows.map(([k, d]) => `<dt>${k}</dt><dd>${d}</dd>`).join("")}</dl><p>${verdict}</p>`;
  const notes = [];
  if (r.cappedSqft) notes.push("The simplified method counts at most 300 square feet.");
  if (r.regLimited && r.unlimited > 0) notes.push(`Because you itemize, ${usd(r.unlimited)} of mortgage interest and real estate taxes is not held to the income limit. Only the other expenses are.`);
  if (r.carryover > 0) notes.push(`About ${usd(r.carryover)} of regular-method expenses is over the income limit. It may carry over to a later year in which you use the regular method.`);
  if (notes.length) html += `<p class="small">${notes.map(escapeHTML).join("<br>")}</p>`;
  setHTML("r-detail", html);
}

live(form, update);
