import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { WEIGHT_MIN, WEIGHT_MAX, AGE_MIN, AGE_MAX, calc } from "./calc.js";

const form = $("#calc-form");
const radio = (name) => document.querySelector(`input[name="${name}"]:checked`).value;
const g1 = (x) => fmt(Math.round(x));
const g2 = (x) => fmt(Math.round(x * 10) / 10, 1);

function update() {
  const pal = $("#pal").value;
  const r = calc({ sex: radio("sex"), age: num("age"), weightKg: num("kg"), pal });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", `年齢は ${AGE_MIN}〜${AGE_MAX} 歳、体重は ${WEIGHT_MIN}〜${WEIGHT_MAX}kg で入れてください。`);
    setHTML("r-table", "");
    setHTML("r-kg", "");
    return;
  }
  setText("r-main", fmt(r.rda));
  setHTML(
    "r-detail",
    `<dl><dt>年齢区分</dt><dd>${escapeHTML(r.ageGroup.label)}</dd>` +
      `<dt>推定平均必要量</dt><dd>${fmt(r.ear)} g / 日</dd>` +
      `<dt>目標量</dt><dd>総エネルギーの ${r.dgMin}〜${r.dgMax}%</dd>` +
      (r.energy == null
        ? `<dt>目標量のグラム数</dt><dd>この年齢区分の「高い」には資料に値がないため出しません</dd>`
        : `<dt>目標量のグラム数</dt><dd>約 ${g1(r.dgGramsMin)}〜${g1(r.dgGramsMax)} g / 日（エネルギー ${fmt(r.energy)} kcal/日の ${r.dgMin}〜${r.dgMax}%）</dd>`) +
      `</dl><p class="note">健康な人の目安です。持病がある方や、医師などから量の指示がある方は、その指示を優先してください。</p>${radio("sex") === "female" && num("age") < 50 ? "<p>妊娠中・授乳中の方は付加量がつくため、この数字は使えません。</p>" : ""}`
  );
  setHTML(
    "r-table",
    `<table><thead><tr><th>基準</th><th class="num">量</th></tr></thead><tbody>` +
      `<tr><td>推定平均必要量</td><td class="num">${fmt(r.ear)} g/日</td></tr>` +
      `<tr><td>推奨量</td><td class="num">${fmt(r.rda)} g/日</td></tr>` +
      `<tr><td>目標量（%エネルギー）</td><td class="num">${r.dgMin}〜${r.dgMax}%</td></tr>` +
      (r.energy == null
        ? ""
        : `<tr><td>目標量をグラムにすると</td><td class="num">${g1(r.dgGramsMin)}〜${g1(r.dgGramsMax)} g/日</td></tr>`) +
      `</tbody></table>`
  );
  const p = r.perKg;
  setHTML(
    "r-kg",
    `<table><thead><tr><th>考え方（体重 ${fmt(num("kg"), 1)}kg の場合）</th><th class="num">体重 1kg あたり</th><th class="num">1日の量</th></tr></thead><tbody>` +
      `<tr><td>維持に必要な量（良質な動物性たんぱく質）</td><td class="num">${p.maintenancePerKg.toFixed(2)} g</td><td class="num">${g2(p.maintenance)} g</td></tr>` +
      `<tr><td>日常の食事に直した量（÷ 利用効率 90%）</td><td class="num">${p.mixedPerKg.toFixed(2)} g</td><td class="num">${g2(p.mixed)} g</td></tr>` +
      `</tbody></table><p class="small">算定の途中の値に体重を掛けた参考値です。推定平均必要量・推奨量の表の値とは、ぴったり一致しません。</p>`
  );
}

live(form, update);
