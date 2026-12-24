import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { VOLTAGES, GROUP_LABEL, DEFAULT_EFFICIENCY, compareBatteries, portableDraw, chargesFromPortable, ceilWh, displayDigits } from "./calc.js";

const tbody = $("#items");
const form = $("#calc-form");

$("#volt-list").innerHTML = VOLTAGES.map((o) => `<option value="${o.v}">${escapeHTML(o.label)}</option>`).join("");
$("#eff").value = String(DEFAULT_EFFICIENCY * 100);

function addRow(p = { name: "", volt: "", ah: "", count: "1", lb: "" }) {
  const tr = document.createElement("tr");
  tr.innerHTML = `<td><input type="text" class="i-name" value="${escapeHTML(p.name)}" aria-label="Battery name" placeholder="Name (e.g. 20V MAX 5.0Ah)"></td>
<td data-label="Volts (nominal)"><input type="number" class="i-v" list="volt-list" inputmode="decimal" min="0" step="any" value="${p.volt}" aria-label="Nominal voltage (V)"></td>
<td data-label="Amp-hours"><input type="number" class="i-ah" inputmode="decimal" min="0" step="any" value="${p.ah}" aria-label="Capacity (Ah)"></td>
<td data-label="Packs"><input type="number" class="i-c" inputmode="numeric" min="1" step="1" value="${p.count}" aria-label="Number of packs"></td>
<td data-label="lb (one pack, optional)"><input type="number" class="i-lb" inputmode="decimal" min="0" step="any" value="${p.lb}" aria-label="Weight of one pack in pounds (optional)"></td>
<td><button type="button" class="sub del" aria-label="Delete this row">×</button></td>`;
  tbody.appendChild(tr);
}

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

// Starting rows are examples: 18 V nominal packs (the nominal voltage of 20V MAX and M18 packs).
addRow({ name: "Example: 18 V nominal, 2.0 Ah", volt: "18", ah: "2", count: "1", lb: "" });
addRow({ name: "Example: 18 V nominal, 5.0 Ah", volt: "18", ah: "5", count: "1", lb: "" });
addRow({ name: "Example: 18 V nominal, 6.0 Ah", volt: "18", ah: "6", count: "1", lb: "" });

const raw = (tr, cls) => tr.querySelector(cls).value;

function rowFormula(it) {
  const c = it.count === "" ? 1 : Number(it.count);
  return `${fmt(Number(it.volt), 2)} V x ${fmt(Number(it.ah), 2)} Ah` + (c !== 1 ? ` x ${fmt(c, 0)} packs` : "");
}

function update() {
  const trs = [...tbody.querySelectorAll("tr")];
  const items = trs.map((tr) => ({
    name: raw(tr, ".i-name"),
    volt: raw(tr, ".i-v"),
    ah: raw(tr, ".i-ah"),
    count: raw(tr, ".i-c"),
    lb: raw(tr, ".i-lb"),
  }));
  const rows = compareBatteries(items);
  const valid = rows.filter((r) => r.valid);
  if (!valid.length) {
    setText("r-main", "—");
    setHTML("r-detail", "Enter volts and amp-hours. Rows with a blank or zero value are skipped.");
    setHTML("cmp", `<tr><td colspan="5">Enter volts and amp-hours to see the comparison.</td></tr>`);
  } else {
    const first = valid[0];
    setText("r-main", fmt(first.wh, displayDigits(first.wh, 1)));
    setHTML("r-detail", `<dl><dt>First valid row</dt><dd>${escapeHTML(rowFormula(items[first.index]))}</dd></dl>${valid.some((r) => Number(items[r.index].volt) === 40) ? "<p>40V MAX packs are usually 36 V nominal. Check the label.</p>" : ""}`);
    setHTML(
      "cmp",
      rows
        .map((r) => {
          const nm = escapeHTML(r.name || `Battery ${r.index + 1}`);
          if (!r.valid) return `<tr><td>${nm}</td><td colspan="4">Check the volts, amp-hours and packs</td></tr>`;
          return `<tr><td>${nm}</td><td class="num">${fmt(r.wh, displayDigits(r.wh, 1))} Wh</td><td class="num">${fmt(r.ratio * 100, 0)}%</td><td class="num">${Number.isFinite(r.perLb) ? fmt(r.perLb, 0) + " Wh/lb" : "—"}</td><td>${r.group ? escapeHTML(GROUP_LABEL[r.group]) : "—"}</td></tr>`;
        })
        .join("")
    );
  }

  // Charging from a portable power station
  const eff = num("eff") / 100;
  const times = num("times");
  const cap = num("cap");
  const target = valid.length ? valid[0] : null;
  if (!target) {
    setHTML("p-detail", "Add a valid battery above first. The first valid row is used.");
  } else {
    const t = Number.isFinite(times) && times > 0 ? times : 1;
    const draw = portableDraw(target.wh, eff, t);
    if (!Number.isFinite(draw)) {
      setHTML("p-detail", "Enter an efficiency between 1 and 100%.");
    } else {
      const nm = escapeHTML(target.name || `Battery ${target.index + 1}`);
      let html = `<dl><dt>${nm}, ${fmt(t, 1)} full charge(s)</dt><dd>about ${fmt(ceilWh(draw))} Wh taken from the power station's rated capacity</dd>`;
      const n = chargesFromPortable(cap, target.wh, eff);
      if (Number.isFinite(n)) html += `<dt>A ${fmt(cap)} Wh station</dt><dd>about ${fmt(Math.floor(n * 10) / 10, 1)} full charges from empty</dd>`;
      html += `</dl><p>Also check that your charger's watts (on its label) are within the power station's AC output.</p>`;
      setHTML("p-detail", html);
    }
  }
}

live(form, update);
live($("#p-form"), update);
