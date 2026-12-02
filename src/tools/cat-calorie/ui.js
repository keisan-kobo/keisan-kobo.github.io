import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { STAGES, KITTEN_WEEKS, WEIGHT_MAX, energyNeed, foodGrams, mixedFeeding, treatLimit } from "./calc.js";

const form = $("#calc-form");

$("#stage").innerHTML = Object.entries(STAGES)
  .map(([k, s]) => `<option value="${k}">${escapeHTML(s.label)}</option>`)
  .join("");
$("#kitten-weeks").innerHTML = KITTEN_WEEKS.map((k) => `<option value="${k.weeks}">${escapeHTML(k.label)}</option>`).join("");

const kcal = (x) => fmt(Math.round(x));
const range = (a, b) => (Math.round(a) === Math.round(b) ? `${kcal(a)}` : `${kcal(a)}〜${kcal(b)}`);

function update() {
  const stage = $("#stage").value;
  $("#kitten-field").style.display = stage === "kitten" ? "" : "none";
  const kg = num("kg");
  const cf = num("custom-factor");
  const need = energyNeed(kg, stage, { kittenWeeks: $("#kitten-weeks").value, customFactor: Number.isNaN(cf) ? "" : cf });

  if (!need.valid) {
    setText("r-main", "—");
    setHTML(
      "r-detail",
      kg > WEIGHT_MAX
        ? `体重は ${WEIGHT_MAX}kg 以下で入れてください。`
        : "体重（kg）を入れてください（0 より大きい値）。係数を直接入れる場合は 0 より大きく 6 以下で。"
    );
    setHTML("f-detail", "");
    return;
  }

  const st = STAGES[stage];
  setText("r-main", range(need.kcal, need.kcalMax));
  let html = `<dl><dt>RER（安静時）</dt><dd>${kcal(need.rer)} kcal</dd><dt>係数</dt><dd>${fmt(need.factor, 2)}${need.factorMax !== need.factor ? `〜${fmt(need.factorMax, 2)}` : ""}（${escapeHTML(Number.isNaN(cf) ? st.label : "自分で入れた係数")}）</dd>`;
  if (need.env) {
    html += `<dt>環境省の目安</dt><dd>${range(need.env.min, need.env.max)} kcal（体重 × ${need.env.perKgMin}${need.env.perKgMax !== need.env.perKgMin ? `〜${need.env.perKgMax}` : ""} kcal/kg）</dd>`;
  }
  html += `</dl><p class="note">資料によって数字に幅があります。猫には個体差があるので、体重と体型の変化を見ながら調整してください。</p>`;
  setHTML("r-detail", html);

  // フード量。目標は幅の下限側（代表値）を使う
  const target = need.kcal;
  const dry100 = num("dry-kcal");
  const wetG = num("wet-g");
  const wet100 = num("wet-kcal");
  const treat = num("treat-kcal");
  const meals = num("meals");
  const m = mixedFeeding(target, dry100, Number.isNaN(wetG) ? "" : wetG, wet100, Number.isNaN(treat) ? "" : treat);
  const limit = treatLimit(target);
  let f = "";
  if (!(dry100 > 0)) {
    f = "フードのパッケージにある kcal/100g（100gあたりのカロリー）を入れると、1日のグラム数が出ます。";
  } else if (!m.valid) {
    f = "ウェットの量を入れたときは、ウェットの kcal/100g も入れてください。";
  } else {
    const n = meals >= 1 ? Math.floor(meals) : 1;
    f = `<dl><dt>目標のカロリー（代表値）</dt><dd>${kcal(target)} kcal / 日</dd>`;
    if (m.wetKcal > 0) f += `<dt>ウェット</dt><dd>${fmt(wetG)} g（${kcal(m.wetKcal)} kcal）</dd>`;
    if (m.treatKcal > 0) f += `<dt>おやつ</dt><dd>${kcal(m.treatKcal)} kcal</dd>`;
    f += `<dt>ドライ（メインのフード）</dt><dd>約 ${fmt(Math.round(m.dryGrams))} g / 日${n > 1 ? `（${n}回なら1回あたり約 ${fmt(Math.round(m.dryGrams / n))} g）` : ""}</dd>`;
    f += `</dl>`;
    if (m.over) f += `<p class="note">ウェットとおやつだけで目標のカロリーを超えています。量を見直してください。</p>`;
    if (m.treatKcal > limit) f += `<p class="note">おやつが 1日の 10%（約 ${kcal(limit)} kcal）を超えています。</p>`;
  }
  f += Number.isFinite(limit) ? `<p class="note">おやつの上限の目安：1日の 10% ＝ 約 ${kcal(limit)} kcal</p>` : "";
  setHTML("f-detail", f);
}

live(form, update);
