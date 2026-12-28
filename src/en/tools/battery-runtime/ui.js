import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { BATTERY_TYPES, DEFAULT_INVERTER_EFFICIENCY, batteryWh, loadFromInput, runtimeHours, requiredAh, roundUp, formatHours } from "./calc.js";

const typeSel = $("#type");
typeSel.innerHTML = BATTERY_TYPES.map((t, i) => `<option value="${i}">${escapeHTML(t.label)}</option>`).join("") + `<option value="custom">Other (enter the share yourself)</option>`;
$("#inv").value = String(DEFAULT_INVERTER_EFFICIENCY * 100);
typeSel.addEventListener("change", () => {
  if (typeSel.value !== "custom") $("#dod").value = String(BATTERY_TYPES[Number(typeSel.value)].dod * 100);
  update();
});
$("#dod").addEventListener("input", () => {
  const match = BATTERY_TYPES.findIndex((t) => t.dod * 100 === num("dod"));
  typeSel.value = match >= 0 ? String(match) : "custom";
});

const form = $("#calc-form");

function update() {
  const kind = $("#kind").value;
  $("#inv-field").style.display = kind === "ac" ? "" : "none";
  setText("load-unit", kind === "dc-a" ? "A" : "W");
  setText("load-label", kind === "dc-a" ? "Load current" : "Load power");

  const volts = Number($("#volts").value);
  const dod = num("dod") / 100;
  const count = Number.isNaN(num("count")) ? "" : num("count");
  const wh = batteryWh(volts, num("ah"), count);
  const l = loadFromInput({ kind, value: num("load"), volts, inverterEfficiency: num("inv") / 100 });
  const hours = l.ok ? runtimeHours(wh, dod, l.batteryW) : NaN;

  if (!Number.isFinite(hours)) {
    setText("r-hours", "—");
    setHTML("r-detail", "Enter a capacity (Ah), a load above 0, a usable share of 1 to 100%, and for AC loads an inverter efficiency of 1 to 100%.");
  } else {
    setText("r-hours", fmt(hours, 1));
    setHTML(
      "r-detail",
      `<dl><dt>About</dt><dd>${formatHours(hours)}</dd><dt>Rated energy</dt><dd>${fmt(wh)} Wh (${fmt(volts)} V x ${fmt(num("ah"), 1)} Ah x ${fmt(count === "" ? 1 : Math.floor(Number(count)))})</dd><dt>Usable energy</dt><dd>${fmt(wh * dod)} Wh</dd><dt>Power from the battery</dt><dd>about ${fmt(l.batteryW, 1)} W (${fmt(l.batteryW / volts, 1)} A at ${fmt(volts)} V)</dd></dl><p class="note">Estimate at a steady load. Cold, age and high discharge rates shorten it.</p>`
    );
  }

  const ah = l.ok ? requiredAh(l.batteryW, num("want"), volts, dod) : NaN;
  if (!Number.isFinite(ah)) {
    setText("r-ah", "—");
    setHTML("r-ah-detail", "Enter the hours you want to run for.");
  } else {
    setText("r-ah", fmt(roundUp(ah)));
    setHTML(
      "r-ah-detail",
      `<dl><dt>Rated energy needed</dt><dd>about ${fmt(ah * volts)} Wh at ${fmt(volts)} V</dd><dt>Hours</dt><dd>${fmt(num("want"), 1)} h at about ${fmt(l.batteryW, 1)} W</dd></dl><p class="note">Rounded up. Pick the next standard size above this, or add batteries in parallel.</p>`
    );
  }
}

live(form, update);
