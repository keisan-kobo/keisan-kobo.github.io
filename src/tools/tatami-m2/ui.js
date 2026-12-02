import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { BASES, UNITS, VALUE_MIN, VALUE_MAX, calc } from "./calc.js";

const form = $("#calc-form");
$("#unit").innerHTML = UNITS.map((u) => `<option value="${u.key}">${escapeHTML(u.label)}</option>`).join("");
$("#basis").innerHTML = BASES.map((b) => `<option value="${b.key}">${escapeHTML(b.label)}${b.size ? `（${b.size}）` : ""}</option>`).join("");

const d1 = (x) => fmt(Math.round(x * 10) / 10, 1);
const d2 = (x) => fmt(Math.round(x * 100) / 100, 2);

function update() {
  const unit = $("#unit").value;
  const basis = $("#basis").value;
  const value = num("val");
  const r = calc({ value, unit, basis });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", `${VALUE_MIN} 以上 ${fmt(VALUE_MAX)} 以下の数値を入れてください。`);
    setHTML("r-table", "");
    return;
  }
  const b = BASES.find((x) => x.key === basis);
  setText("r-main", `${d2(r.m2)} m²`);
  setHTML(
    "r-detail",
    `<dl><dt>面積</dt><dd>${d2(r.m2)} m²</dd><dt>坪</dt><dd>約 ${d2(r.tsubo)} 坪</dd>` +
      `<dt>畳（${escapeHTML(b.short)}）</dt><dd>約 ${d1(r.tatami)} 畳</dd>` +
      `<dt>広告で書ける畳数の上限（1畳＝1.62m²以上）</dt><dd>${d1(r.adMax)} 畳まで</dd></dl>` +
      `<p class="note">畳の大きさは地域や住宅で違います。畳数は目安です。</p>`
  );
  const rows = r.byBasis
    .map(
      (x) =>
        `<tr${x.key === basis ? ' style="font-weight:700;background:#fff7e0"' : ""}><td>${escapeHTML(x.short)}</td><td class="num">${fmt(Math.round(x.m2PerTatami * 1000) / 1000, 3)}</td><td class="num">${d1(x.tatami)}</td></tr>`
    )
    .join("");
  setHTML(
    "r-table",
    `<table><thead><tr><th>基準</th><th class="num">1畳（m²）</th><th class="num">${d2(r.m2)}m² は何畳</th></tr></thead><tbody>${rows}</tbody></table>` +
      `<p class="small">1畳の面積は、京間などは寸法（mm）から計算した目安の値です。</p>`
  );
}

live(form, update);
