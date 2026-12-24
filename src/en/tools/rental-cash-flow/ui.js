import { num, fmt, live, setText, setHTML, escapeHTML } from "/assets/common.js";
import { rentalCashFlow, toAnnual } from "./calc.js";

const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const sel = (id) => document.getElementById(id).value;
const usd = (n, d = 0) => (n < 0 ? "-$" : "$") + fmt(Math.abs(n), d);
const pct = (x) => (x === null ? "n/a (enter the price)" : fmt(x * 100, 2) + "%");
const form = document.getElementById("calc-form");

function update() {
  const ann = (id) => {
    const x = v(id);
    return x === "" ? "" : toAnnual(x, sel(id + "-per"));
  };
  const r = rentalCashFlow({
    rent: v("rent"), vacancyPct: v("vac"), mgmtPct: v("mgmt"),
    taxYear: ann("ptax"), insuranceYear: ann("ins"), hoaYear: ann("hoa"), repairsYear: ann("rep"),
    price: v("price"), down: v("down"), closing: v("closing"), loan: v("loan"), ratePct: v("rate"), years: v("years"),
  });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  setText("r-main", (r.cfMonth < 0 ? "-" : "") + fmt(Math.abs(r.cfMonth), 0));
  const rows = [
    ["Cash flow per year", usd(r.cfYear)],
    ["NOI per year", usd(r.noi)],
    ["Mortgage payment (principal + interest)", `${usd(r.payment, 2)} per month on ${usd(r.loan)}`],
    ["Operating expenses per year", usd(r.opex)],
    ["Vacancy allowance per year", usd(r.vacancy)],
    ["Cap rate (NOI / price)", pct(r.capRate)],
    ["Cash-on-cash return", r.cashOnCash === null ? "n/a (enter a down payment or closing costs)" : pct(r.cashOnCash)],
    ["Debt service coverage (NOI / mortgage)", r.dscr === null ? "n/a (no loan)" : fmt(r.dscr, 2)],
    ["Cash invested", usd(r.cashInvested)],
  ];
  let html = `<dl>${rows.map(([k, d]) => `<dt>${k}</dt><dd>${d}</dd>`).join("")}</dl>`;
  if (r.allCash) html += `<p class="small">All cash: cash invested = price + closing costs.</p>`;
  if (r.warnings.length) html += `<p class="small">${r.warnings.map(escapeHTML).join("<br>")}</p>`;
  setHTML("r-detail", html);
}

live(form, update);
