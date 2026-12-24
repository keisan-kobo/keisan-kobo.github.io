import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { near } from "/assets/near.js";
import { MATERIALS, weightFromLength, lengthFromWeight, remaining, gramsPerMeter, roundTo } from "./calc.js";

const form = $("#calc-form");
const mat = $("#mat");
const density = $("#density");
const customWrap = $("#dia-custom-wrap");

mat.innerHTML =
  MATERIALS.map((m) => `<option value="${m.key}">${escapeHTML(m.name)}（目安 ${m.density}）</option>`).join("") +
  `<option value="custom">その他（密度を入力）</option>`;

function applyMaterial() {
  const m = MATERIALS.find((x) => x.key === mat.value);
  if (m) {
    density.value = String(m.density);
    setText("mat-note", `目安の根拠：${m.note}。お手元の製品の値があれば書き換えてください。`);
  } else {
    setText("mat-note", "密度（g/cm³）を入れてください。");
  }
}
mat.addEventListener("change", () => {
  applyMaterial();
});
applyMaterial();

function diameter() {
  const sel = form.querySelector('input[name="dia"]:checked').value;
  customWrap.style.display = sel === "custom" ? "" : "none";
  return sel === "custom" ? num("dia-custom") : Number(sel);
}

// 任意の値を直接入れた場合は素材表示を「その他」にする
density.addEventListener("input", () => {
  const m = MATERIALS.find((x) => x.key === mat.value);
  if (!m || Number(density.value) !== m.density) mat.value = "custom";
});

const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};

function update() {
  near(null); // 答えが出たときだけ、下で出す
  const d = diameter();
  const rho = num("density");

  const gpm = gramsPerMeter(d, rho);
  setText(
    "gpm-line",
    Number.isFinite(gpm) ? `この条件では 1m あたり約 ${fmt(roundTo(gpm, 3), 3)} g（1kg で約 ${fmt(roundTo(1000 / gpm, 1), 1)} m）です。` : ""
  );

  const m = MATERIALS.find((x) => x.key === mat.value);
  const name = m && m.name.replace(/（.*）/, "");
  if (m && [1.75, 2.85].includes(d)) near({ links: [{ label: `${name}フィラメント ${d}mm`, q: `${name}フィラメント ${d}mm 1kg` }] });

  const w = weightFromLength(v("len"), d, rho);
  setHTML("r-weight", w.valid ? `約 <strong>${fmt(roundTo(w.grams, 1), 1)}</strong> g` : escapeHTML(w.reason));

  const l = lengthFromWeight(v("wt"), d, rho);
  setHTML("r-length", l.valid ? `約 <strong>${fmt(roundTo(l.meters, 1), 1)}</strong> m` : escapeHTML(l.reason));

  if (num("gross") !== num("gross") && num("spool") !== num("spool")) {
    setText("r-remain", "スプール込みの重さを入れると、残りの長さが出ます。");
  } else {
    const r = remaining(v("gross"), v("spool"), d, rho);
    setHTML(
      "r-remain",
      r.valid ? `フィラメントの残り 約 <strong>${fmt(roundTo(r.netG, 1), 1)}</strong> g ＝ 約 <strong>${fmt(roundTo(r.meters, 1), 1)}</strong> m${Number.isNaN(num("spool")) ? "<br><span class=\"small\">空スプールを0gとして計算しています。空スプールの重さを入れると、残りは少なくなります。</span>" : ""}` : escapeHTML(r.reason)
    );
  }
}

live(form, update);
