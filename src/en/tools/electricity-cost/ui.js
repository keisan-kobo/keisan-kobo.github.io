import { num, fmt, live, setText, setHTML, escapeHTML, exampleButton, $ } from "/assets/common.js";
import { PRESETS, costTable, yearlyKwhCost, money } from "./calc.js";

const tbody = $("#items");
const form = $("#calc-form");

function addRow(p = { name: "", w: "", hours: "" }) {
  const tr = document.createElement("tr");
  tr.innerHTML = `<td><input type="text" class="i-name" value="${escapeHTML(p.name)}" aria-label="Appliance name" placeholder="Appliance"></td>
<td data-label="Watts"><input type="number" class="i-w" inputmode="decimal" min="0" step="any" value="${p.w}" aria-label="Power draw in watts"></td>
<td data-label="Hours/day"><input type="number" class="i-h" inputmode="decimal" min="0" max="24" step="any" value="${p.hours}" aria-label="Hours of use per day"></td>
<td data-label="Qty"><input type="number" class="i-c" inputmode="numeric" min="0" step="1" value="1" aria-label="Quantity"></td>
<td><button type="button" class="sub del" aria-label="Remove this row">×</button></td>`;
  tbody.appendChild(tr);
}

const presetSel = $("#preset");
presetSel.innerHTML = `<option value="">Add an appliance…</option>` + PRESETS.map((p, i) => `<option value="${i}">${escapeHTML(p.name)} (${p.w} W)</option>`).join("");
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
addRow({ ...PRESETS[5], name: "Example: " + PRESETS[5].name });
addRow({ ...PRESETS[6], name: "Example: " + PRESETS[6].name });
addRow({ ...PRESETS[2], name: "Example: " + PRESETS[2].name });

const val = (tr, cls) => {
  const v = tr.querySelector(cls).value;
  return v === "" ? NaN : Number(v);
};

function update() {
  const trs = [...tbody.querySelectorAll("tr")];
  const items = trs.map((tr) => ({ w: val(tr, ".i-w"), hours: val(tr, ".i-h"), count: tr.querySelector(".i-c").value }));
  const rate = num("rate");
  const md = num("mdays");
  const yd = num("ydays");
  const t = costTable(items, rate, md, yd);

  if (!Number.isFinite(rate) || rate < 0 || !t.ok) {
    setText("r-month", "—");
    setHTML("r-detail", "Enter a price per kWh and each appliance's watts and hours per day (0 to 24). Days per month: 1 to 31. Days per year: 1 to 366.");
    setHTML("by-item", `<tr><td colspan="4">Enter the values above to see each appliance.</td></tr>`);
  } else {
    setText("r-month", money(t.totals.month));
    setHTML(
      "r-detail",
      `<dl><dt>Per day</dt><dd>${money(t.totals.day)} (${fmt(t.totals.kwhDay, 2)} kWh)</dd><dt>Per year</dt><dd>${money(t.totals.year)} (${fmt(t.totals.kwhYear)} kWh)</dd><dt>Rate used</dt><dd>${fmt(rate * 100, 2)} cents per kWh</dd></dl><p class="note">Estimate. Use your own rate and measured watts for a closer number. Fixed charges on your bill are not included.</p>`
    );
    setHTML(
      "by-item",
      trs
        .map((tr, i) => {
          const r = t.rows[i];
          if (!r.ok) return "";
          const name = tr.querySelector(".i-name").value || "(unnamed)";
          return `<tr><td>${escapeHTML(name)}</td><td class="num">${fmt(r.kwhMonth, 1)}</td><td class="num">${money(r.month)}</td><td class="num">${money(r.year)}</td></tr>`;
        })
        .join("")
    );
  }

  const y = yearlyKwhCost(num("kwh"), rate);
  setText(
    "kwh-result",
    Number.isFinite(y.year)
      ? `${fmt(num("kwh"), 1)} kWh a year costs about ${money(y.year)} a year (${money(y.month)} a month) at ${fmt(rate * 100, 2)} cents per kWh. That averages about ${fmt(y.avgW, 1)} W around the clock.`
      : "Enter a yearly kWh figure to see its cost at the rate above."
  );
}

exampleButton(tbody, () => addRow(), update);
live(form, update);
