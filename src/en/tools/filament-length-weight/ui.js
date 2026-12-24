import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { MATERIALS, DIAMETERS, weightFromLength, lengthFromWeight, remaining, gramsPerMeter, spoolLength, roundTo } from "./calc.js";

const form = $("#calc-form");
const mat = $("#mat");
const density = $("#density");
const customWrap = $("#dia-custom-wrap");

mat.innerHTML =
  MATERIALS.map((m) => `<option value="${m.key}">${escapeHTML(m.name)} (typical ${m.density})</option>`).join("") +
  `<option value="custom">Other (enter density)</option>`;

function applyMaterial() {
  const m = MATERIALS.find((x) => x.key === mat.value);
  if (m) {
    density.value = String(m.density);
    setText("mat-note", `Basis: ${m.note}. Overwrite it if you know your product's value.`);
  } else {
    setText("mat-note", "Enter the density in g/cm³.");
  }
}
mat.addEventListener("change", applyMaterial);
applyMaterial();

function diameter() {
  const sel = form.querySelector('input[name="dia"]:checked').value;
  customWrap.style.display = sel === "custom" ? "" : "none";
  return sel === "custom" ? num("dia-custom") : Number(sel);
}

// typing a density that differs from the preset switches the material to "Other"
density.addEventListener("input", () => {
  const m = MATERIALS.find((x) => x.key === mat.value);
  if (!m || Number(density.value) !== m.density) mat.value = "custom";
});

const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const m1 = (n) => fmt(roundTo(n, 1), 1);

// 1 kg spool table (static: depends only on the typical densities)
setHTML(
  "spool-table",
  MATERIALS.map((x) => {
    const cells = DIAMETERS.map((d) => {
      const s = spoolLength(1000, d, x.density);
      return `<td class="num">${fmt(Math.round(s.meters))} m<br><span class="small">${fmt(Math.round(s.feet))} ft</span></td>`;
    }).join("");
    return `<tr><td>${escapeHTML(x.name)}</td><td class="num">${x.density}</td>${cells}</tr>`;
  }).join("")
);

function update() {
  const d = diameter();
  const rho = num("density");
  const wu = $("#wt-unit").value;
  const lu = $("#len-unit").value;
  document.querySelectorAll(".wt-label").forEach((el) => (el.textContent = wu));

  const gpm = gramsPerMeter(d, rho);
  setText(
    "gpm-line",
    Number.isFinite(gpm) ? `About ${fmt(roundTo(gpm, 3), 3)} g per meter (${fmt(roundTo(gpm * 0.3048, 3), 3)} g per foot). A 1 kg spool holds about ${m1(1000 / gpm)} m (${m1(1000 / gpm / 0.3048)} ft).` : ""
  );

  const w = weightFromLength(v("len"), lu, d, rho);
  setHTML("r-weight", w.valid ? `About <strong>${m1(w.grams)}</strong> g (${fmt(roundTo(w.oz, 2), 2)} oz, ${fmt(roundTo(w.lb, 3), 3)} lb)` : escapeHTML(w.reason));

  const l = lengthFromWeight(v("wt"), wu, d, rho);
  setHTML("r-length", l.valid ? `About <strong>${m1(l.meters)}</strong> m (${m1(l.feet)} ft)` : escapeHTML(l.reason));

  if (Number.isNaN(num("gross")) && Number.isNaN(num("spool"))) {
    setText("r-remain", "Enter the weight of the spool with filament to see how much is left.");
  } else {
    const r = remaining(v("gross"), v("spool"), wu, d, rho);
    setHTML("r-remain", r.valid ? `Filament left: about <strong>${m1(r.netG)}</strong> g = about <strong>${m1(r.meters)}</strong> m (${m1(r.feet)} ft)${Number.isNaN(num("spool")) ? "<br><span class=\"small\">The empty spool is counted as 0 g. Enter its weight for a lower, more accurate figure.</span>" : ""}` : escapeHTML(r.reason));
  }
}

live(form, update);
