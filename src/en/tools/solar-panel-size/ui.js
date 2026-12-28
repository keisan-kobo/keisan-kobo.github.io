import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { REGIONS, BATTERY_TYPES, dailyNeedWh, requiredPanelW, panelOptions, batteryWhNeeded, batteryAh, roundUp } from "./calc.js";

const pshPick = $("#psh-pick");
pshPick.innerHTML = `<option value="">Pick to fill the field…</option>` + REGIONS.map((p, i) => `<option value="${i}">${escapeHTML(p.label)}</option>`).join("");
pshPick.addEventListener("change", () => {
  if (pshPick.value !== "") {
    $("#psh").value = REGIONS[Number(pshPick.value)].v;
    pshPick.value = "";
    update();
  }
});

const typeSel = $("#type");
typeSel.innerHTML = BATTERY_TYPES.map((t, i) => `<option value="${i}">${escapeHTML(t.label)}</option>`).join("") + `<option value="custom">Other (enter the share yourself)</option>`;
typeSel.addEventListener("change", () => {
  if (typeSel.value !== "custom") $("#dod").value = String(BATTERY_TYPES[Number(typeSel.value)].dod * 100);
  update();
});
$("#dod").addEventListener("input", () => {
  const match = BATTERY_TYPES.findIndex((t) => t.dod * 100 === num("dod"));
  typeSel.value = match >= 0 ? String(match) : "custom";
});

const form = $("#calc-form");

// The daily Wh box wins over watts x hours, so clear it once the reader starts on the other two boxes.
for (const id of ["watts", "hours"]) $("#" + id).addEventListener("input", (e) => {
  if (e.target.value !== "") $("#wh").value = "";
});

function update() {
  const daily = dailyNeedWh({ wh: Number.isNaN(num("wh")) ? "" : num("wh"), watts: num("watts"), hours: num("hours") });
  const psh = num("psh");
  const eff = num("eff") / 100;
  const reqW = requiredPanelW(daily, psh, eff);
  if (!Number.isFinite(reqW)) {
    setText("r-w", "—");
    setHTML("r-detail", "Enter your daily Wh (or watts and hours), peak sun hours above 0, and a system efficiency of 1 to 100%.");
    setHTML("options", `<tr><td colspan="4">Enter the values above to see panel counts.</td></tr>`);
    return;
  }
  setText("r-w", fmt(roundUp(reqW)));
  let h = `<dl><dt>Daily energy</dt><dd>${fmt(daily)} Wh</dd><dt>Sun and efficiency</dt><dd>${fmt(psh, 2)} h x ${fmt(eff, 2)}</dd></dl>`;
  const dod = num("dod") / 100;
  const bWh = batteryWhNeeded(daily, num("days"), dod);
  if (Number.isFinite(bWh)) {
    const volts = Number($("#volts").value);
    h += `<p><strong>Battery (rough)</strong>: about ${fmt(roundUp(bWh))} Wh rated, which is about ${fmt(roundUp(batteryAh(bWh, volts)))} Ah at ${fmt(volts)} V, for ${fmt(num("days"), 1)} day(s) of backup at ${fmt(dod * 100)}% usable. Does not include inverter loss. For AC devices, plan about 15% more (85% inverter).</p>`;
  }
  h += `<p class="note">Sized for an average day at your peak sun hours. Winter, shade and angle can cut output a lot. It is an estimate.</p>`;
  setHTML("r-detail", h);
  setHTML(
    "options",
    panelOptions(reqW, psh, eff)
      .map((o) => `<tr><td>${o.panelW} W</td><td class="num">${fmt(o.count)}</td><td class="num">${fmt(o.totalW)} W</td><td class="num">about ${fmt(o.dailyWh)} Wh</td></tr>`)
      .join("")
  );
}

live(form, update);
