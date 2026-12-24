import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { CHARGERS, chargeTime, formatHours, finishClock } from "./calc.js";

const chSel = $("#charger");
chSel.innerHTML = CHARGERS.map((c, i) => `<option value="${i}">${escapeHTML(c.label)}</option>`).join("") + `<option value="custom">Other (enter kW)</option>`;
chSel.value = "2";
chSel.addEventListener("change", () => {
  if (chSel.value !== "custom") $("#kw").value = String(CHARGERS[Number(chSel.value)].kw);
  update();
});
$("#kw").addEventListener("input", () => {
  const i = CHARGERS.findIndex((c) => c.kw === num("kw"));
  chSel.value = i >= 0 ? String(i) : "custom";
});

const form = $("#calc-form");

function update() {
  const obc = $("#obc").value.trim() === "" ? "" : num("obc");
  const r = chargeTime({
    capacityKwh: num("cap"),
    startPct: num("start"),
    targetPct: num("target"),
    chargerKw: num("kw"),
    onboardKw: obc,
    efficiency: num("eff") / 100,
  });
  if (!r.ok) {
    setText("r-hours", "—");
    setHTML("r-detail", "Enter a battery size above 0, a start and target percentage (target above start, 0 to 100), a charger power above 0, and an efficiency of 1 to 100%.");
    return;
  }
  setText("r-hours", fmt(r.hours, 1));
  const f = finishClock($("#clock").value, r.hours);
  const done = f ? `<dt>Done at</dt><dd>${f.clock}${f.days > 0 ? ` (${f.days === 1 ? "next day" : `${f.days} days later`})` : ""}</dd>` : "";
  const lim = r.limitedBy === "onboard" ? ` (limited by the car's onboard charger; the charger is rated ${fmt(num("kw"), 1)} kW)` : "";
  setHTML(
    "r-detail",
    `<dl><dt>About</dt><dd>${formatHours(r.hours)}</dd><dt>Energy added to the battery</dt><dd>${fmt(r.addedKwh, 1)} kWh</dd><dt>Energy from the wall</dt><dd>${fmt(r.wallKwh, 1)} kWh</dd><dt>Power used</dt><dd>${fmt(r.power, 1)} kW${lim}</dd><dt>Charge gained</dt><dd>about ${fmt(r.pctPerHour, 1)}% per hour</dd>${done}</dl><p class="note">Estimate at a steady power. Real charging slows near full and in the cold.</p>${num("kw") > 19.2 ? "<p><strong>This looks like DC fast charging. This calculator is for AC only.</strong></p>" : ""}`
  );
}

live(form, update);
