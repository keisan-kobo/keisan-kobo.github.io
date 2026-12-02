import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { SIZE_UNITS, SPEED_UNITS, transferSeconds, effectiveMBps, requiredMbps, formatDuration } from "./calc.js";

const form = $("#calc-form");
const sizeUnit = $("#size-unit");
const speedUnit = $("#speed-unit");
sizeUnit.innerHTML = SIZE_UNITS.map((u) => `<option value="${u.key}"${u.key === "GB" ? " selected" : ""}>${escapeHTML(u.label)}</option>`).join("");
speedUnit.innerHTML = SPEED_UNITS.map((u) => `<option value="${u.key}"${u.key === "Gbps" ? " selected" : ""}>${escapeHTML(u.label)}</option>`).join("");

$("#preset").addEventListener("change", (e) => {
  if (e.target.value !== "") {
    $("#eff").value = e.target.value;
    e.target.value = "";
    update();
  }
});

function update() {
  const size = num("size");
  const speed = num("speed");
  const eff = num("eff");
  const ideal = transferSeconds(size, sizeUnit.value, speed, speedUnit.value, 100);
  const real = transferSeconds(size, sizeUnit.value, speed, speedUnit.value, eff);
  if (!Number.isFinite(real)) {
    setText("r-main", "—");
    setHTML("r-detail", "Enter a file size, a speed and a real-world share between 1 and 100%.");
    setHTML("rev-detail", "Enter a file size and a real-world share.");
    return;
  }
  setText("r-main", "About " + formatDuration(real));
  const mbps = effectiveMBps(speed, speedUnit.value, eff);
  const rated = speed * (speedUnit.value === "Gbps" ? 1000 : 1);
  setHTML(
    "r-detail",
    `<dl><dt>Best case (100% of rated speed)</dt><dd>${formatDuration(ideal)}</dd>` +
      `<dt>Estimated real speed</dt><dd>About ${fmt(mbps, 1)} MB/s (${fmt(speed * (eff / 100), 1)} ${speedUnit.value})</dd>` +
      `<dt>8 bits = 1 byte</dt><dd>${fmt(speed, 2)} ${speedUnit.value} / 8 = ${fmt(rated / 8, 2)} MB/s is the most you can get</dd></dl>`
  );
  const sec = (num("hh") || 0) * 3600 + (num("mm") || 0) * 60;
  const need = requiredMbps(size, sizeUnit.value, sec, eff);
  if (!Number.isFinite(need)) {
    setHTML("rev-detail", "Enter a time of at least 1 minute.");
  } else {
    setHTML("rev-detail", `<dl><dt>Connection speed needed</dt><dd>About ${fmt(need, need < 10 ? 1 : 0)} Mbps or more (assuming ${fmt(eff, 0)}% of rated speed)</dd></dl>`);
  }
}

live(form, update);
live($("#r-form"), update);
