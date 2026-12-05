import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { MATERIALS, mulchResult, coverPerYd3, money } from "./calc.js";

const matSel = $("#material");
matSel.innerHTML = MATERIALS.map((m, i) => `<option value="${i}">${escapeHTML(m.label)}</option>`).join("");

function showHint() {
  const m = MATERIALS[Number(matSel.value)];
  setText("depth-hint", `Typical range: ${m.min} to ${m.max} inches (an estimate). ${m.basis}.`);
}
matSel.addEventListener("change", () => {
  $("#depth").value = String(MATERIALS[Number(matSel.value)].def);
  showHint();
  update();
});
showHint();

const form = $("#calc-form");

function update() {
  const shape = $("#shape").value;
  const circle = shape === "circle";
  $("#b-field").style.display = circle ? "none" : "";
  setText("a-label", circle ? "Diameter" : "Length");

  const bagFt3 = Number($("#bag").value);
  const r = mulchResult({
    shape,
    a: num("a"),
    b: num("b"),
    depthIn: num("depth"),
    extraPct: Number.isNaN(num("extra")) ? 0 : num("extra"),
    bagFt3,
    pricePerBag: $("#p-bag").value.trim() === "" ? "" : num("p-bag"),
    pricePerYd3: $("#p-yd").value.trim() === "" ? "" : num("p-yd"),
  });

  if (!r.ok) {
    setText("r-yd", "—");
    setHTML("r-detail", "Enter the area (sizes above 0) and a depth above 0.");
    setText("r-bags", "—");
    setHTML("r-bags-detail", "");
    return;
  }
  setText("r-yd", fmt(r.yd3, 2));
  const cover = coverPerYd3(num("depth"));
  const bulk = r.bulkCost !== undefined ? `<dt>Bulk cost</dt><dd>${money(r.bulkCost)} at ${money(num("p-yd"))} per cubic yard</dd>` : "";
  setHTML(
    "r-detail",
    `<dl><dt>Area</dt><dd>${fmt(r.area, 1)} sq ft</dd><dt>Cubic feet</dt><dd>${fmt(r.ft3, 1)}</dd><dt>One cubic yard covers</dt><dd>about ${fmt(cover, 0)} sq ft at ${fmt(num("depth"), 2)} in</dd>${bulk}</dl><p class="note">Estimate. Includes ${fmt(Number.isNaN(num("extra")) ? 0 : num("extra"), 1)}% extra.</p>`
  );
  setText("r-bags", fmt(r.chosenBags));
  setText("r-bags-unit", `bags of ${bagFt3} cu ft`);
  const other = bagFt3 === 2 ? 3 : 2;
  const cost = r.bagCost !== undefined ? `<dt>Bag cost</dt><dd>${money(r.bagCost)} at ${money(num("p-bag"))} per bag</dd>` : "";
  setHTML("r-bags-detail", `<dl><dt>Or</dt><dd>${fmt(r.bags[other])} bags of ${other} cu ft</dd>${cost}</dl><p class="note">Rounded up to whole bags.</p>`);
}

live(form, update);
