import { num, fmt, live, setText, setHTML, escapeHTML, exampleButton, $ } from "/assets/common.js";
import { PRESETS, DEFAULT_EFFICIENCY, requiredCapacity, runtimeHours, sizeText, halfBlank, ceilWh, amps } from "./calc.js";

const tbody = $("#items");
const form = $("#calc-form");
$("#eff").value = String(DEFAULT_EFFICIENCY * 100);

function addRow(p = { name: "", w: "", hours: "" }) {
  const tr = document.createElement("tr");
  tr.innerHTML = `<td><input type="text" class="i-name" value="${escapeHTML(p.name)}" aria-label="Appliance name" placeholder="Appliance"></td>
<td data-label="Watts"><input type="number" class="i-w" inputmode="decimal" min="0" step="any" value="${p.w}" aria-label="Power draw in watts"></td>
<td data-label="Hours/day"><input type="number" class="i-h" inputmode="decimal" min="0" step="any" value="${p.hours}" aria-label="Hours of use per day"></td>
<td data-label="Qty"><input type="number" class="i-c" inputmode="numeric" min="0" step="1" value="1" aria-label="Quantity"></td>
<td><button type="button" class="sub del" aria-label="Remove this row">×</button></td>`;
  tbody.appendChild(tr);
}

const presetSel = $("#preset");
presetSel.innerHTML =
  `<option value="">Add an appliance…</option>` +
  PRESETS.map((p, i) => `<option value="${i}">${escapeHTML(p.name)} (${p.w} W)</option>`).join("");
presetSel.addEventListener("change", () => {
  if (presetSel.value !== "") addRow(PRESETS[Number(presetSel.value)]);
  presetSel.value = "";
  update();
});
$("#add-blank").addEventListener("click", () => {
  addRow();
  update();
});
tbody.addEventListener("click", (e) => {
  if (e.target.classList.contains("del")) {
    e.target.closest("tr").remove();
    update();
  }
});

// starting example
addRow({ ...PRESETS[0], name: "Example: " + PRESETS[0].name });
addRow({ ...PRESETS[4], name: "Example: " + PRESETS[4].name });
addRow({ ...PRESETS[2], name: "Example: " + PRESETS[2].name });

const val = (tr, cls) => {
  const v = tr.querySelector(cls).value;
  return v === "" ? NaN : Number(v);
};

function update() {
  const trs = [...tbody.querySelectorAll("tr")];
  const items = trs.map((tr) => ({ w: val(tr, ".i-w"), hours: val(tr, ".i-h"), count: tr.querySelector(".i-c").value }));
  const eff = num("eff") / 100;
  const days = num("days");
  const r = requiredCapacity(items, eff, days);
  const half = halfBlank(items);
  if (!r.valid || !(r.requiredWh > 0)) {
    setText("r-required", "—");
    setHTML("r-detail", "Enter each appliance's watts and hours, plus the number of days and a usable share between 1 and 100%.");
  } else {
    setText("r-required", fmt(ceilWh(r.requiredWh)));
    setHTML(
      "r-detail",
      `${half ? `<p><strong>${half === 1 ? "1 row is" : half + " rows are"} missing watts or hours and not included.</strong></p>` : ""}<dl><dt>Energy the appliances use</dt><dd>${fmt(r.loadWh, 1)} Wh</dd><dt>Size class</dt><dd>${escapeHTML(sizeText(r.requiredWh))}</dd><dt>If all run at once</dt><dd>${fmt(r.peakW)} W or more (about ${fmt(amps(r.peakW), 1)} A at 120 V)</dd></dl><p class="note">Refrigerators, microwaves and anything with a motor or heating element can draw more than this at startup or while heating. Leave headroom in the output rating.</p>`
    );
  }
  const cap = num("cap");
  const rows = trs
    .map((tr) => {
      const name = tr.querySelector(".i-name").value || "(unnamed)";
      const qty = tr.querySelector(".i-c").value.trim();
      const n = qty === "" ? 1 : Number(qty);
      const w = val(tr, ".i-w") * n;
      const h = runtimeHours(cap, w, eff);
      return Number.isFinite(h)
        ? `<tr><td>${escapeHTML(name)}${n !== 1 ? ` x ${fmt(n, 1)}` : ""}</td><td class="num">${fmt(w)} W</td><td class="num">about ${fmt(h, 1)} h</td></tr>`
        : "";
    })
    .join("");
  setHTML("runtime", rows || `<tr><td colspan="3">Enter a capacity and each appliance's watts to see runtimes.</td></tr>`);
}

exampleButton(tbody, () => addRow(), update);
live(form, update);
