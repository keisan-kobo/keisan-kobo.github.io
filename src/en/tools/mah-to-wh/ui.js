import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { mahToWh, whToMah, flightCategory, CATEGORY_LABEL, CATEGORY_NOTE, QUICK_MAH, displayDigits } from "./calc.js";

const form = $("#calc-form");

function update() {
  const mode = form.querySelector('input[name="mode"]:checked').value;
  const v = num("val");
  const volt = num("volt");
  const toWh = mode === "mah";
  setText("val-label", toWh ? "Capacity (mAh)" : "Capacity (Wh)");
  setText("val-unit", toWh ? "mAh" : "Wh");
  setText("r-unit", toWh ? "Wh" : "mAh");

  const wh = toWh ? mahToWh(v, volt) : v >= 0 ? v : NaN;
  const result = toWh ? wh : whToMah(v, volt);

  if (!Number.isFinite(result) || !(volt > 0)) {
    setText("r-main", "—");
    setHTML("r-detail", "Enter a capacity and a voltage greater than 0.");
    setText("f-label", "—");
    setHTML("f-detail", "");
  } else {
    setText("r-main", fmt(result, toWh ? displayDigits(result) : 2));
    const calc = toWh
      ? `${fmt(v, 2)} mAh x ${fmt(volt, 2)} V / 1,000`
      : `${fmt(v, 2)} Wh x 1,000 / ${fmt(volt, 2)} V`;
    setHTML("r-detail", `<dl><dt>Calculation</dt><dd>${escapeHTML(calc)}</dd></dl>`);
    const cat = flightCategory(wh);
    setText("f-label", CATEGORY_LABEL[cat]);
    setHTML("f-detail", `<p>${fmt(wh, displayDigits(wh))} Wh: ${escapeHTML(CATEGORY_NOTE[cat])} Your airline may be stricter.</p>`);
  }

  setText("q-volt", volt > 0 ? fmt(volt, 2) : "—");
  const rows = QUICK_MAH.map((m) => {
    const w = mahToWh(m, volt);
    const c = flightCategory(w);
    return `<tr><td class="num">${fmt(m)} mAh</td><td class="num">${Number.isFinite(w) ? fmt(w, displayDigits(w, 1)) : "—"} Wh</td><td>${c ? escapeHTML(CATEGORY_LABEL[c]) : "—"}</td></tr>`;
  }).join("");
  setHTML("quick", rows);
}

live(form, update);
