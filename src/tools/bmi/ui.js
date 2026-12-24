import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { CATEGORIES, HEIGHT_MIN, HEIGHT_MAX, WEIGHT_MIN, WEIGHT_MAX, calc } from "./calc.js";

const form = $("#calc-form");
const kg1 = (x) => fmt(Math.round(x * 10) / 10, 1);

function rangeLabel(c) {
  if (c.lt === null) return `${c.from.toFixed(1)} 以上`;
  if (c.from === 0) return `${c.lt.toFixed(1)} 未満`;
  return `${c.from.toFixed(1)} 以上 ${c.lt.toFixed(1)} 未満`;
}

function update() {
  const age = num("age");
  if (age < 18) {
    setText("r-main", "—");
    setHTML("r-detail", `<div class="box-warn"><p><strong>18歳未満には、この区分と標準体重は使えません。</strong>子どもは成長に合わせた別の基準で見ます。学校の健診の結果や、小児科で確かめてください。</p></div>`);
    setHTML("r-table", "<p>18歳未満には使えない区分なので、表は出していません。</p>");
    return;
  }
  const r = calc({ heightCm: num("cm"), weightKg: num("kg"), age: Number.isNaN(age) ? undefined : age });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", `身長は ${HEIGHT_MIN}〜${HEIGHT_MAX}cm、体重は ${WEIGHT_MIN}〜${WEIGHT_MAX}kg で入れてください。`);
    setHTML("r-table", "");
    return;
  }
  setText("r-main", r.bmiText);
  let html =
    `<dl><dt>区分（日本肥満学会）</dt><dd>${escapeHTML(r.category.label)}</dd>` +
    `<dt>標準体重（BMI 22）</dt><dd>約 ${kg1(r.standardWeight)} kg（いまの体重との差 ${r.diffFromStandard >= 0 ? "+" : "−"}${kg1(Math.abs(r.diffFromStandard))} kg）</dd>` +
    `<dt>BMI 18.5 になる体重</dt><dd>約 ${kg1(r.weight185)} kg</dd>` +
    `<dt>BMI 25 になる体重</dt><dd>約 ${kg1(r.weight25)} kg（これ未満が普通体重）</dd>`;
  if (r.targetRange) {
    const t = r.targetRange;
    html += `<dt>目標とする BMI の範囲（${escapeHTML(t.label)}）</dt><dd>${t.min.toFixed(1)}〜${t.max.toFixed(1)}（体重なら約 ${kg1(t.weightMin)}〜${kg1(t.weightMax)} kg）</dd>`;
  }
  html += `</dl><p class="note">病気の診断ではなく、体格を見るための目安です。BMI は筋肉と脂肪を区別できません。</p>`;
  if (r.targetRange) html += `<p class="note">目標とする BMI の範囲は、食事摂取基準（2025年版）の表で、資料自身が「あくまでも参考」としている値です。</p>`;
  setHTML("r-detail", html);

  const rows = CATEGORIES.map((c) => {
    const here = c.key === r.category.key;
    return `<tr${here ? ' style="font-weight:700;background:#fff7e0"' : ""}><td>${escapeHTML(c.label)}${here ? "（いま）" : ""}</td><td class="num">${rangeLabel(c)}</td></tr>`;
  }).join("");
  setHTML("r-table", `<table><thead><tr><th>判定</th><th class="num">BMI（kg/m²）</th></tr></thead><tbody>${rows}</tbody></table>`);
}

live(form, update);
