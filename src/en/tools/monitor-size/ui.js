import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { ASPECTS, DIAG_MIN_INCH, DIAG_MAX_INCH, VIEW_DISTANCE_INCH, screenSizeInches, pixelDensity, ratioOfResolution, inchToCm, cmToInch } from "./calc.js";

const form = $("#calc-form");
$("#aspect").innerHTML =
  ASPECTS.map((x) => `<option value="${x.key}">${escapeHTML(x.label)}</option>`).join("") +
  `<option value="res">Use the ratio of the resolution (below)</option>`;

function update() {
  const unit = $("#unit").value;
  const d = num("diag");
  const diagInch = unit === "cm" ? cmToInch(d) : d;
  const resW = num("resw");
  const resH = num("resh");
  let a, b, aspectNote = "";
  if ($("#aspect").value === "res") {
    const r = ratioOfResolution(resW, resH);
    a = r ? r.a : NaN;
    b = r ? r.b : NaN;
    if (r) aspectNote = `Calculated with the resolution's ratio, ${r.a}:${r.b}`;
  } else {
    const x = ASPECTS.find((y) => y.key === $("#aspect").value);
    a = x.a;
    b = x.b;
  }
  const s = screenSizeInches(diagInch, a, b);
  if (!s.valid) {
    setText("r-main", "—");
    setHTML("r-detail", `Enter a diagonal between ${DIAG_MIN_INCH} and ${DIAG_MAX_INCH} inches (${fmt(inchToCm(DIAG_MIN_INCH), 1)} to ${fmt(inchToCm(DIAG_MAX_INCH))} cm). If you chose the resolution's ratio, enter whole-number pixel counts.`);
    return;
  }
  setText("r-main", `${fmt(s.widthIn, 1)} x ${fmt(s.heightIn, 1)}`);
  let html = `<dl><dt>Width x height</dt><dd>${fmt(s.widthIn, 1)} in x ${fmt(s.heightIn, 1)} in (${fmt(s.widthCm, 1)} cm x ${fmt(s.heightCm, 1)} cm)</dd><dt>Diagonal</dt><dd>${fmt(diagInch, 1)} in = ${fmt(s.diagCm, 1)} cm</dd>`;
  const p = pixelDensity(resW, resH, diagInch);
  if (p.valid) html += `<dt>Pixel density (at ${resW} x ${resH})</dt><dd>About ${fmt(p.ppi, 1)} PPI (pixel pitch about ${fmt(p.pitchMm, 3)} mm)</dd>`;
  html += `<dt>Viewing distance (OSHA)</dt><dd>${VIEW_DISTANCE_INCH[0]} to ${VIEW_DISTANCE_INCH[1]} in (about 50 to 100 cm, as OSHA puts it), eye to screen</dd></dl>`;
  html += `<p class="note">${aspectNote ? escapeHTML(aspectNote) + ". " : ""}This is the visible screen area. The bezel and stand make the whole monitor larger.</p>`;
  setHTML("r-detail", html);
}

live(form, update);
