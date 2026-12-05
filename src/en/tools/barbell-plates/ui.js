import { num, fmt, live, setText, setHTML, escapeHTML, $, $$ } from "/assets/common.js";
import { plateLoad, PLATE_SETS, BAR_PRESETS } from "./calc.js";

const form = $("#calc-form");
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};

function fillBars(unit) {
  const sel = $("#barsel");
  const opts = BAR_PRESETS[unit].map((w) => `<option value="${w}">${w} ${unit}${w === BAR_PRESETS[unit][0] ? " (standard)" : ""}</option>`);
  opts.push(`<option value="other">Other weight</option>`);
  sel.innerHTML = opts.join("");
}
let lastUnit = "";

const plateText = (list) => list.map((x) => `${x.n} x ${fmt(x.w, 2)}`).join(" + ") || "no plates (empty bar)";

function loadBlock(label, l, unit) {
  return `<dt>${label}</dt><dd>${fmt(l.total, 2)} ${unit}: ${escapeHTML(plateText(l.perSidePlates))} per side (${fmt(l.perSide, 2)} ${unit} per side)</dd>`;
}

function update() {
  const unit = $("#unit").value;
  $$(".u-unit").forEach((e) => (e.textContent = unit));
  if (unit !== lastUnit) {
    fillBars(unit);
    $("#bar").value = BAR_PRESETS[unit][0];
    lastUnit = unit;
  }
  $("#stock-lb").hidden = unit !== "lb";
  $("#stock-kg").hidden = unit !== "kg";
  const other = $("#barsel").value === "other";
  $("#bar-custom-field").hidden = !other;
  const bar = other ? v("bar") : Number($("#barsel").value);

  const plates = PLATE_SETS[unit].map((w) => {
    const raw = num(`s-${unit}-${w}`);
    return { w, count: Number.isNaN(raw) ? "" : raw };
  });
  const r = plateLoad({ target: v("target"), bar, plates });
  if (!r.ok) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  if (r.exact) {
    setText("r-main", plateText(r.perSidePlates) + " per side");
    setHTML("r-detail", `<dl><dt>Per side</dt><dd>${fmt(r.perSide, 2)} ${unit} (${r.platesPerSide} plate${r.platesPerSide === 1 ? "" : "s"})</dd><dt>Total</dt><dd>${fmt(r.total, 2)} ${unit} with the ${fmt(bar, 2)} ${unit} bar</dd></dl>`);
    return;
  }
  setText("r-main", "Not exact");
  let html = `<p>Your plates cannot make exactly ${fmt(r.target, 2)} ${unit}. Closest loads you can build:</p><dl>`;
  if (r.below) html += loadBlock("Just under", r.below, unit);
  if (r.above) html += loadBlock("Just over", r.above, unit);
  if (!r.below && !r.above) html += `<dt>Plates</dt><dd>No plates available</dd>`;
  html += `</dl>`;
  setHTML("r-detail", html);
}

live(form, update);
