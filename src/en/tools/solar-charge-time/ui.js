import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { WEATHER, ORIENTATION, REGIONS, combinedCoef, chargeAmountWh, solarPower, chargeHours, dailyEnergyWh, chargeDays } from "./calc.js";

const weatherSel = $("#weather");
const orientSel = $("#orient");
const pshPick = $("#psh-pick");
weatherSel.innerHTML = WEATHER.map((w, i) => `<option value="${i}">${escapeHTML(w.label)}</option>`).join("");
orientSel.innerHTML = ORIENTATION.map((o, i) => `<option value="${i}">${escapeHTML(o.label)}</option>`).join("");
pshPick.innerHTML = `<option value="">Pick to fill the field…</option>` + REGIONS.map((p, i) => `<option value="${i}">${escapeHTML(p.label)}</option>`).join("");
pshPick.addEventListener("change", () => {
  if (pshPick.value !== "") {
    $("#psh").value = REGIONS[Number(pshPick.value)].v;
    pshPick.value = "";
    update();
  }
});

const form = $("#calc-form");

function update() {
  const loss = num("loss") / 100;
  const weather = WEATHER[Number(weatherSel.value)].factor;
  const orient = ORIENTATION[Number(orientSel.value)].factor;
  const coef = combinedCoef(loss, weather, orient);
  setText("coef-note", Number.isFinite(coef) ? `Factor = ${fmt(loss, 2)} x ${fmt(weather, 2)} x ${fmt(orient, 2)} = ${fmt(coef, 3)} (the share of the panel's rating you actually get, roughly)` : "Enter a loss factor between 1 and 100%.");

  const limitRaw = num("limit");
  const countRaw = Number.isNaN(num("count")) ? "" : num("count");
  const limit = Number.isNaN(limitRaw) ? "" : limitRaw;
  const sp = solarPower(num("rated"), countRaw, coef, limit);
  const wh = chargeAmountWh(num("cap"), num("from"), num("to"));
  if (!sp.ok || !Number.isFinite(wh)) {
    setText("r-hours", "—");
    setHTML("r-detail", "Enter panel watts, number of panels (1 or more), a system efficiency of 1 to 100%, the station's capacity, charge levels of 0 to 100%, and a solar input limit that is blank or above 0.");
    return;
  }
  const hours = chargeHours(wh, sp.usedW);
  // Daily output and days skip the weather factor: peak sun hours already include cloud.
  const spDaily = solarPower(num("rated"), countRaw, combinedCoef(loss, orient), limit);
  const daily = spDaily.ok ? dailyEnergyWh(spDaily.usedW, num("psh")) : NaN;
  const days = chargeDays(wh, daily);
  setText("r-hours", wh === 0 ? "0" : fmt(hours, 1));
  let h = `<dl><dt>Energy to add</dt><dd>${fmt(wh, 1)} Wh</dd><dt>Panel output (with factor)</dt><dd>about ${fmt(sp.panelW, 1)} W</dd><dt>Power into the station</dt><dd>about ${fmt(sp.usedW, 1)} W</dd>`;
  if (Number.isFinite(daily)) {
    h += `<dt>Estimated daily output</dt><dd>about ${fmt(daily)} Wh/day</dd>`;
    if (wh > 0) h += `<dt>Days to charge</dt><dd>about ${fmt(days, 1)} days of that output</dd>`;
  }
  h += `</dl>`;
  if (sp.limited) {
    h += `<p class="note">Panel output (about ${fmt(sp.panelW, 1)} W) is above the station's solar input limit, so about ${fmt(sp.wastedW, 1)} W is not used for charging. Fewer panels would charge at about the same speed.</p>`;
  }
  if (weather !== 1) h += `<p class="note">The hours above assume the selected weather lasts the whole time. Daily output and days do not use the weather setting; they use the peak sun hours field.</p>`;
  h += `<p class="note">Weather, season, angle and temperature change this a lot. It is an estimate, and manufacturer charge times are for test conditions.</p>`;
  setHTML("r-detail", h);
}

live(form, update);
