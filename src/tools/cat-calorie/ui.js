import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { STAGES, KITTEN_WEEKS, WEIGHT_MAX, WEIGHT_MIN, KITTEN_TABLE_MAX_KG, energyNeed, foodGrams, mixedFeeding, treatLimit, dryOdd, tooYoung } from "./calc.js";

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
  const lossHint = stage === "loss"
    ? "減量中は、獣医師が決めた目標（理想）体重で計算するのが一般的です。現在の体重のまま計算すると多めに出ます。体重の入れ方も獣医師に確認してください。"
    : "";
  const need = energyNeed(kg, stage, { kittenWeeks: $("#kitten-weeks").value, customFactor: Number.isNaN(cf) ? "" : cf });

  if (!need.valid) {
    setText("r-main", "—");
    setHTML(
      "r-detail",
      kg > WEIGHT_MAX
        ? `体重は ${WEIGHT_MAX}kg 以下で入れてください。`
        : `体重（kg）を ${WEIGHT_MIN}kg 以上で入れてください。`+"係数を直接入れる場合は 0 より大きく 6 以下で。"
    );
    setHTML("f-detail", "");
    setHTML("stage-hint", lossHint ? escapeHTML(lossHint) : "");
    return;
  }

  if (tooYoung(stage, kg)) {
    setText("r-main", "—");
    setHTML("r-detail", "<p><strong>離乳前後の子猫は、子猫用ミルクや与え方を獣医師に相談してください。</strong>この体重（0.8kg未満）では、数字を出しません。</p>");
    setHTML("f-detail", "");
    setHTML("stage-hint", "");
    return;
  }

  const st = STAGES[stage];
  setText("r-main", range(need.kcal, need.kcalMax));
  let html = `<dl><dt>RER（安静時）</dt><dd>${kcal(need.rer)} kcal</dd><dt>係数</dt><dd>${fmt(need.factor, 2)}${need.factorMax !== need.factor ? `〜${fmt(need.factorMax, 2)}` : ""}（${escapeHTML(Number.isNaN(cf) ? st.label : "自分で入れた係数")}）</dd>`;
  setHTML("stage-hint", lossHint ? escapeHTML(lossHint) : "");
  if (stage === "kitten" && kg > KITTEN_TABLE_MAX_KG) {
    html += `<dt>環境省の目安</dt><dd>表は ${KITTEN_TABLE_MAX_KG}kg までのため、この体重では出しません</dd>`;
  } else if (need.env) {
    html += `<dt>環境省の目安</dt><dd>${range(need.env.min, need.env.max)} kcal（体重 × ${need.env.perKgMin}${need.env.perKgMax !== need.env.perKgMin ? `〜${need.env.perKgMax}` : ""} kcal/kg）</dd>`;
  }
  html += `</dl>`;
  html += `<p><strong>妊娠中・授乳中、病気や療法食の猫には、この値は使えません。</strong>獣医師に相談してください。</p>`;
  if (stage === "kitten") html += `<p class="note">子猫は、計算方法によって数字が大きく違います（環境省の値との差が大きい）。体重を週1回ほど量り、獣医師に相談しながら量を決めてください。</p>`;
  html += `<p class="note">資料によって数字に幅があります。猫には個体差があるので、体重と体型の変化を見ながら調整してください。</p>`;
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
  } else if (dryOdd(dry100)) {
    f = "<p><strong>100gあたりの値か確かめてください。</strong>ドライフードは、ふつう100gで200〜600kcalです（当サイトの目安）。1kgあたりの値なら10で割ります。</p>" +
      (dry100 >= 50 && dry100 < 200 ? `<p>100gあたりの値で、ウェットフードだけを与えるなら、1日 約 ${fmt(Math.round(foodGrams(target, dry100)))} g です。</p>` : "");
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
