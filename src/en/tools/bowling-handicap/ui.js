import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { bowlingHandicap, MAX_BOWLERS } from "./calc.js";

const form = $("#calc-form");
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};

function update() {
  const basisOther = $("#basissel").value === "other";
  const pctOther = $("#pctsel").value === "other";
  $("#custom-row").hidden = !(basisOther || pctOther);
  $("#basis-field").hidden = !basisOther;
  $("#pct-field").hidden = !pctOther;
  const basis = basisOther ? v("basis") : Number($("#basissel").value);
  const pct = pctOther ? v("pct") : Number($("#pctsel").value);
  const bowlers = [];
  for (let i = 1; i <= MAX_BOWLERS; i++) bowlers.push({ name: $("#n" + i).value, average: v("a" + i) });
  const r = bowlingHandicap({ basis, pct, bowlers });
  if (!r.ok) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    setHTML("r-table", "");
    return;
  }
  setText("r-main", String(r.bowlers[0].handicap));
  setHTML("r-detail", `<p class="small">Basis ${fmt(r.basis)} at ${fmt(r.pct, 1)}%. ${escapeHTML(r.bowlers[0].name)} averages ${r.bowlers[0].average}.</p>`);
  const rows = r.bowlers
    .map((b) => `<tr><td>${escapeHTML(b.name)}</td><td>${b.average}</td><td>${b.handicap}</td><td>${b.withHandicap}</td></tr>`)
    .join("");
  const t = r.team;
  const foot = r.count > 1 ? `<tr><th>Team (${r.count})</th><th>${t.average}</th><th>${t.handicap}</th><th>${t.withHandicap}</th></tr>` : "";
  setHTML(
    "r-table",
    `<h3>Handicap and scratch</h3><div class="table-wrap"><table><thead><tr><th>Bowler</th><th>Average (scratch)</th><th>Handicap</th><th>Average + handicap</th></tr></thead><tbody>${rows}${foot}</tbody></table></div><p class="small">"Average + handicap" is what the bowler scores in a game bowled exactly at their average.</p>`
  );
}

live(form, update);
