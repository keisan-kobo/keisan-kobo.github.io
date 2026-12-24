import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { gymVsHome } from "./calc.js";

const form = $("#calc-form");
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const usd = (n, d = 0) => "$" + fmt(n, d);

function update() {
  const r = gymVsHome({
    monthlyFee: v("fee"),
    joinFee: v("join"),
    travelPerVisit: v("trip"),
    visitsPerWeek: v("visits"),
    gearCost: v("gear"),
    gearYearly: v("upkeep"),
  });
  if (!r.ok) {
    setText("r-main", "—");
    setText("r-unit", "");
    setHTML("r-detail", escapeHTML(r.reason));
    setHTML("r-table", "");
    return;
  }
  const be = r.breakEvenMonths;
  const until = r.homeCheaperUntil;
  setText("r-title", until === null ? "Home gym pays for itself after about" : "Home gym is cheaper only for about the first");
  if (until !== null) {
    setText("r-main", fmt(until, 1));
    setText("r-unit", "months");
  } else if (be === 0) {
    setText("r-main", "0");
    setText("r-unit", "months (home gym costs no more from day one)");
  } else if (be === Infinity) {
    setText("r-main", "never");
    setText("r-unit", "");
  } else {
    setText("r-main", String(Math.ceil(be - 1e-9)));
    setText("r-unit", `months (${fmt(be / 12, 1)} years)`);
  }
  let html = `<dl><dt>Gym, per month (fee + travel)</dt><dd>${usd(r.memberMonthly, 2)} (travel ${usd(r.travelMonthly, 2)} for ${fmt(r.visitsPerMonth, 1)} visits)</dd><dt>Home gym, upkeep per month</dt><dd>${usd(r.homeMonthly, 2)}</dd></dl>`;
  if (until !== null) html += `<p class="small">The home gym is cheaper at first, but the gym becomes cheaper after about ${fmt(until, 1)} months.</p>`;
  else if (be === Infinity) html += `<p class="small">The membership costs no more per month than your home gym upkeep, so the equipment never pays for itself on cost alone.</p>`;
  setHTML("r-detail", html);
  const rows = r.table
    .map((x) => `<tr><td>${x.years} year${x.years > 1 ? "s" : ""}</td><td>${usd(x.member)}</td><td>${usd(x.home)}</td><td>${x.saving >= 0 ? usd(x.saving) : "-" + usd(-x.saving)}</td></tr>`)
    .join("");
  setHTML(
    "r-table",
    `<h3>Total cost over time</h3><div class="table-wrap"><table><thead><tr><th>After</th><th>Gym</th><th>Home gym</th><th>Home gym saves</th></tr></thead><tbody>${rows}</tbody></table></div><p class="small">A negative "saves" number means the gym is still cheaper at that point.</p>`
  );
}

live(form, update);
