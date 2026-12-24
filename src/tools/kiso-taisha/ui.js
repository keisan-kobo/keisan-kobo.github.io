import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { HEIGHT_MIN, HEIGHT_MAX, WEIGHT_MIN, WEIGHT_MAX, AGE_MIN, AGE_MAX, calc } from "./calc.js";

const form = $("#calc-form");
const radio = (name) => document.querySelector(`input[name="${name}"]:checked`).value;
const k = (x) => fmt(Math.round(x));
const sign = (x) => (Math.round(x) >= 0 ? "+" : "−") + fmt(Math.abs(Math.round(x)));

function update() {
  const age = num("age");
  const r = calc({ sex: radio("sex"), age, heightCm: num("cm"), weightKg: num("kg") });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", `年齢は ${AGE_MIN}〜${AGE_MAX} 歳の整数、身長は ${HEIGHT_MIN}〜${HEIGHT_MAX}cm、体重は ${WEIGHT_MIN}〜${WEIGHT_MAX}kg で入れてください。`);
    setHTML("r-table", "");
    setHTML("r-eer", "");
    setText("r-why", "");
    return;
  }
  setText("r-main", k(r.standard));
  setHTML(
    "r-detail",
    `<dl><dt>年齢区分</dt><dd>${escapeHTML(r.ageGroup.label)}（基準値 ${fmt(r.base, 1)} kcal/kg/日）</dd>` +
      `<dt>国立健康・栄養研究所の式</dt><dd>約 ${k(r.ganpule)} kcal / 日</dd></dl>` +
      `<p class="note">基礎代謝量は目安です。個人差があり、2つの方法の値は一致しません。</p>`
  );
  setHTML(
    "r-table",
    `<table><thead><tr><th>方法</th><th class="num">基礎代謝量（kcal/日）</th></tr></thead><tbody>` +
      `<tr><td>A. 食事摂取基準の基準値 × 体重</td><td class="num">${k(r.standard)}</td></tr>` +
      `<tr><td>B. 国立健康・栄養研究所の式</td><td class="num">${k(r.ganpule)}</td></tr>` +
      `<tr><td>差（B − A）</td><td class="num">${sign(r.diff)}（${r.diffPercent >= 0 ? "+" : "−"}${fmt(Math.abs(r.diffPercent), 1)}%）</td></tr>` +
      `<tr><td>参考：参照体重 ${fmt(r.refWeight, 1)}kg の人の基準値</td><td class="num">${fmt(r.refBmr)}</td></tr></tbody></table>`
  );
  setText(
    "r-why",
    "差が出るのは、方法Aが「年齢区分ごとの平均的な体重あたりの値」に体重だけを掛けるのに対し、方法Bは身長や年齢も使うためです。筋肉量の多い人・少ない人、体格の大きい人・小さい人で、どちらが近いかは変わります。" +
      (r.ganpuleAgeOk ? "" : "方法Bの式の対象は 20〜74歳なので、この年齢では参考程度にしてください。")
  );
  const rows = r.levels
    .map(
      (l) =>
        `<tr><td>${escapeHTML(l.label)}${l.pal == null ? "" : `（×${l.pal.toFixed(2)}）`}</td>` +
        (l.pal == null
          ? `<td class="num">—</td><td class="num">—</td><td class="num">—</td>`
          : `<td class="num">${k(l.byStandard)}</td><td class="num">${k(l.byGanpule)}</td><td class="num">${fmt(l.table)}</td>`) +
        `</tr>`
    )
    .join("");
  setHTML(
    "r-eer",
    `<table><thead><tr><th>身体活動レベル</th><th class="num">方法A × 係数</th><th class="num">方法B × 係数</th><th class="num">食事摂取基準の表の値</th></tr></thead><tbody>${rows}</tbody></table>` +
      `<p class="small">単位は kcal/日。「食事摂取基準の表の値」は、参照体重の人の推定エネルギー必要量で、あなたの体重では計算していません。${r.levels.some((l) => l.pal == null) ? "75歳以上の「高い」は、資料に値がありません。" : ""}</p>` +
      (radio("sex") === "female" && age < 50 ? `<p class="small">妊娠中・授乳中は、この表より多く必要です。</p>` : "")
  );
}

live(form, update);
