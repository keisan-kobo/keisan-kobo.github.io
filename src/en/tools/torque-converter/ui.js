import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { UNITS, convertAllEn, compare, convert } from "./calc.js";

const form = $("#calc-form");
const sel = $("#unit");
sel.innerHTML = UNITS.map((u) => `<option value="${u.key}">${escapeHTML(u.label)}</option>`).join("");
sel.value = "lbfin";

const tbody = $("#items");
const unitOptions = (cur) =>
  UNITS.map((u) => `<option value="${u.key}"${u.key === cur ? " selected" : ""}>${escapeHTML(u.label)}</option>`).join("");

function addRow(p = { name: "", value: "", unit: "Nm" }) {
  const tr = document.createElement("tr");
  tr.innerHTML = `<td><input type="text" class="i-name" value="${escapeHTML(p.name)}" aria-label="Name" placeholder="Name"></td>
<td data-label="Value"><input type="number" class="i-v" inputmode="decimal" min="0" step="any" value="${p.value}" aria-label="Torque value"></td>
<td data-label="Unit"><select class="i-u" aria-label="Unit">${unitOptions(p.unit)}</select></td>
<td><button type="button" class="sub del" aria-label="Delete this row">×</button></td>`;
  tbody.appendChild(tr);
}
$("#add-row").addEventListener("click", () => {
  addRow();
  update();
});
tbody.addEventListener("click", (e) => {
  if (e.target.classList.contains("del")) {
    e.target.closest("tr").remove();
    update();
  }
});
// Starting rows are made-up examples, not real products.
addRow({ name: "Example: impact driver A", value: "1800", unit: "lbfin" });
addRow({ name: "Example: impact wrench B", value: "250", unit: "lbfft" });
addRow({ name: "Example: tool C (metric spec)", value: "300", unit: "Nm" });

const fmtTorque = (x) => {
  if (!Number.isFinite(x)) return "—";
  const d = x >= 1000 ? 1 : x >= 100 ? 2 : x >= 1 ? 3 : 5;
  return fmt(x, d);
};

function update() {
  const val = num("value");
  const from = sel.value;
  const all = convertAllEn(Number.isNaN(val) ? "" : val, from);
  const base = UNITS.find((u) => u.key === from);
  if (Number.isNaN(val) || val < 0 || !all.some((a) => Number.isFinite(a.value))) {
    setText("r-main", "—");
    setHTML("r-detail", "Enter a number of 0 or more.");
  } else {
    const nm = all.find((a) => a.key === "Nm");
    setText("r-main", fmtTorque(nm.value));
    setText("r-main-unit", "N·m");
    setHTML(
      "r-detail",
      `<dl>` +
        all
          .filter((a) => a.key !== "Nm")
          .map((a) => `<dt>${escapeHTML(a.label)}</dt><dd>${fmtTorque(a.value)}${a.key === from ? " (the unit you entered)" : ""}</dd>`)
          .join("") +
        `</dl><p class="note">${fmtTorque(val)} ${escapeHTML(base.label)} converted (results are rounded for display).</p>`
    );
  }

  const rows = compare(
    [...tbody.querySelectorAll("tr")].map((tr) => ({
      name: tr.querySelector(".i-name").value,
      value: tr.querySelector(".i-v").value,
      unit: tr.querySelector(".i-u").value,
    }))
  );
  if (!rows.some((r) => r.valid)) {
    setHTML("cmp", `<tr><td colspan="4">Enter a value and a unit to see the comparison.</td></tr>`);
  } else {
    setHTML(
      "cmp",
      rows
        .map((r) => {
          const nm = escapeHTML(r.name || `Row ${r.index + 1}`);
          return r.valid
            ? `<tr><td>${nm}</td><td class="num">${fmtTorque(r.nm)} N·m</td><td class="num">${fmtTorque(convert(r.nm, "Nm", "lbfin"))} in-lb</td><td class="num">${fmt(r.ratio * 100, 0)}%</td></tr>`
            : `<tr><td>${nm}</td><td colspan="3">Enter a value</td></tr>`;
        })
        .join("")
    );
  }
}

live(form, update);
live($("#cmp-form"), update);
