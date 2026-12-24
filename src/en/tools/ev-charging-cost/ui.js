import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { LEVELS, evCost, compareToGas, money } from "./calc.js";

const levelSel = $("#level");
levelSel.innerHTML = LEVELS.map((l, i) => `<option value="${i}">${escapeHTML(l.label)}</option>`).join("") + `<option value="custom">Other (enter the percentage)</option>`;
levelSel.value = "1";
levelSel.addEventListener("change", () => {
  if (levelSel.value !== "custom") $("#eff").value = String(LEVELS[Number(levelSel.value)].eff * 100);
  update();
});
$("#eff").addEventListener("input", () => {
  const i = LEVELS.findIndex((l) => l.eff * 100 === num("eff"));
  levelSel.value = i >= 0 ? String(i) : "custom";
});

const form = $("#calc-form");

// Switching the unit converts the number (30 kWh/100 mi <-> 3.33 mi/kWh). Switching straight back restores what was typed.
let swapped = null;
$("#mode").addEventListener("change", () => {
  const cur = num("eff-val");
  if (!(cur > 0)) return;
  const next = swapped && swapped.to === cur ? swapped.from : Math.round(10000 / cur) / 100;
  if (!(next > 0)) return;
  swapped = { from: cur, to: next };
  $("#eff-val").value = String(next);
  const unit = $("#mode").value === "mikwh" ? ["kWh/100 mi", "mi/kWh"] : ["mi/kWh", "kWh/100 mi"];
  setHTML("eff-conv", `<strong>Converted ${fmt(cur, 2)} ${unit[0]} to ${fmt(next, 2)} ${unit[1]}.</strong> If ${fmt(cur, 2)} was already in ${unit[1]}, type it again.`);
  $("#eff-conv").hidden = false;
});

$("#eff-val").addEventListener("input", () => {
  $("#eff-conv").hidden = true;
});

function update() {
  const mode = $("#mode").value;
  setText("eff-unit", mode === "mikwh" ? "mi/kWh" : "kWh/100 mi");
  const includesLoss = $("#loss").value === "yes";

  const ev = evCost({
    mode,
    value: num("eff-val"),
    rate: num("rate"),
    efficiency: num("eff") / 100,
    includesLoss,
    batteryKwh: num("battery"),
    milesPerMonth: num("miles"),
  });

  if (!ev.ok) {
    setText("r-mile", "—");
    setHTML("r-detail", "Enter the car's energy use, a price per kWh, and a charging efficiency of 1 to 100%.");
    setText("r-month", "—");
    setHTML("r-month-detail", "");
    setHTML("r-cmp", "");
    $("#cmp-box").style.display = "none";
    return;
  }

  setText("r-mile", money(ev.costPerMile, 3));
  const full = ev.fullCost !== undefined ? `<dt>Full charge (0 to 100%)</dt><dd>${money(ev.fullCost)} (${fmt(ev.fullKwhWall, 1)} kWh from the wall)</dd>` : "";
  setHTML(
    "r-detail",
    `<dl><dt>Per 100 miles</dt><dd>${money(ev.costPer100)}</dd><dt>Energy from the wall</dt><dd>${fmt(ev.wallKwhPerMile * 100, 1)} kWh per 100 miles</dd>${full}</dl><p class="note">Estimate. ${includesLoss ? `The per-mile cost uses your figure as is, since it already includes charging loss.${ev.fullCost !== undefined ? ` The full charge uses ${fmt(num("eff"), 1)}% charging efficiency.` : ""}` : `Uses ${fmt(ev.eff * 100, 1)}% charging efficiency.`}</p>`
  );

  if (ev.monthCost === undefined) {
    setText("r-month", "—");
    setHTML("r-month-detail", "Enter miles per month.");
  } else {
    setText("r-month", money(ev.monthCost));
    setHTML("r-month-detail", `<dl><dt>Per year</dt><dd>${money(ev.yearCost)}</dd><dt>Energy per month</dt><dd>${fmt(ev.monthKwh)} kWh</dd></dl>`);
  }

  const c = compareToGas(ev, num("mpg"), num("gas"), num("miles"));
  if (!c.ok) {
    $("#cmp-box").style.display = "none";
  } else {
    $("#cmp-box").style.display = "";
    const word = c.savingsPerMile >= 0 ? "less" : "more";
    const per = `<dt>Gas car per mile</dt><dd>${money(c.gasPerMile, 3)} (EV: ${money(ev.costPerMile, 3)})</dd><dt>EV costs</dt><dd>${money(Math.abs(c.savingsPerMile), 3)} ${word} per mile</dd>`;
    const mo = c.gasMonth !== undefined ? `<dt>Gas car per month</dt><dd>${money(c.gasMonth)}</dd><dt>Difference per month</dt><dd>${money(Math.abs(c.savingsMonth))} ${word}; ${money(Math.abs(c.savingsYear))} a year</dd>` : "";
    setHTML("r-cmp", `<dl>${per}${mo}</dl><p class="note">Fuel and electricity only. Estimate.</p>`);
  }
}

live(form, update);
