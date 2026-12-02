import { num, fmt, live, setText, setHTML, $, $$ } from "/assets/common.js";
import { DEFAULT_DOOR_SQFT, DEFAULT_WINDOW_SQFT, SQFT_PER_M2, roomAreaSqFt, toSqFt, paintNeeded, coverageMetric } from "./calc.js";

const form = $("#calc-form");

// Default door/window areas in the chosen unit (examples only)
const round1 = (x) => Math.round(x * 10) / 10;
$("#unit").addEventListener("change", () => {
  const m = $("#unit").value === "m";
  $("#doorarea").value = m ? round1(DEFAULT_DOOR_SQFT / SQFT_PER_M2) : DEFAULT_DOOR_SQFT;
  $("#winarea").value = m ? round1(DEFAULT_WINDOW_SQFT / SQFT_PER_M2) : DEFAULT_WINDOW_SQFT;
});

const blank = (id) => $("#" + id).value.trim() === "";

function update() {
  const unit = $("#unit").value;
  const m = unit === "m";
  $$(".u-len").forEach((e) => (e.textContent = m ? "m" : "ft"));
  $$(".u-area").forEach((e) => (e.textContent = m ? "m²" : "sq ft"));
  const direct = $("#areamode").value === "direct";
  $("#room-fields").hidden = direct;
  $("#direct-fields").hidden = !direct;

  let areaSqFt;
  if (direct) {
    const base = toSqFt(num("area"), unit);
    const ex = blank("extra") ? 0 : toSqFt(num("extra"), unit);
    areaSqFt = Number.isFinite(base) && base > 0 && Number.isFinite(ex) ? base + ex : NaN;
  } else {
    areaSqFt = roomAreaSqFt({
      unit,
      width: num("width"),
      height: num("height"),
      doors: blank("doors") ? 0 : num("doors"),
      doorArea: num("doorarea"),
      windows: blank("windows") ? 0 : num("windows"),
      windowArea: num("winarea"),
      extra: blank("extra") ? 0 : num("extra"),
    });
  }
  const r = paintNeeded({ areaSqFt, coats: num("coats"), coverage: num("coverage"), wastePct: blank("waste") ? 0 : num("waste") });
  if (!r.ok) {
    setText("r-main", "—");
    setHTML("r-detail", "Enter an area, the number of coats and the coverage (all above 0). For walls, doors and windows must be smaller than the wall area.");
    return;
  }
  setText("r-main", fmt(r.totalGal, 2));
  const p = r.plan;
  const parts = [];
  if (p.pails) parts.push(`${p.pails} x 5-gallon pail${p.pails > 1 ? "s" : ""}`);
  if (p.gallons) parts.push(`${p.gallons} x 1-gallon can${p.gallons > 1 ? "s" : ""}`);
  if (p.quarts) parts.push(`${p.quarts} x 1-quart can${p.quarts > 1 ? "s" : ""}`);
  let html = `<dl><dt>Area to paint</dt><dd>${fmt(areaSqFt, 0)} sq ft (${fmt(areaSqFt / SQFT_PER_M2, 1)} m²)</dd><dt>Before waste</dt><dd>${fmt(r.netGal, 2)} US gallons</dd><dt>Shopping plan (rounded up to a quart)</dt><dd>${parts.join(" + ")} = ${fmt(r.buyGal, 2)} gallons</dd><dt>In liters</dt><dd>about ${fmt(r.liters, 1)} L needed</dd></dl>`;
  const cm = coverageMetric(num("coverage"));
  if (Number.isFinite(cm)) html += `<p class="small">Coverage used: ${fmt(num("coverage"), 0)} sq ft per gallon (about ${fmt(cm, 1)} m² per liter) per coat.</p>`;
  html += `<p class="small">An estimate. Check the can's label for coverage and recommended coats.</p>`;
  setHTML("r-detail", html);
}

live(form, update);
