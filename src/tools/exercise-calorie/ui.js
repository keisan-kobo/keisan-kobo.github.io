import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { GROUPS, ACTIVITIES, findActivity, calorie, WEIGHT_MIN, WEIGHT_MAX, MINUTES_MIN, MINUTES_MAX } from "./calc.js";

const form = $("#calc-form");
$("#act").innerHTML = GROUPS.map(
  (g) =>
    `<optgroup label="${escapeHTML(g.label)}">` +
    ACTIVITIES.filter((a) => a.group === g.key)
      .map((a) => `<option value="${a.id}">${escapeHTML(a.label)}（${a.mets} METs）</option>`)
      .join("") +
    `</optgroup>`
).join("");
$("#act").value = "bike-51-89";

function update() {
  const a = findActivity($("#act").value);
  const kg = num("kg");
  const min = num("min");
  const r = a ? calorie(a.mets, kg, min) : { valid: false };
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", `体重は ${WEIGHT_MIN}〜${WEIGHT_MAX}kg、時間は ${MINUTES_MIN}〜${MINUTES_MAX}分で入れてください。`);
    setHTML("r-table", "");
    return;
  }
  setText("r-main", fmt(Math.round(r.gross)));
  setHTML(
    "r-detail",
    (a.id === "stair" ? "<p>階段昇りの機械の値です。家庭用の足踏みステッパーは、これより少ないことがあります。</p>" : "") +
      `<dl><dt>選んだ運動</dt><dd>${escapeHTML(a.label)}</dd><dt>メッツ（コード ${a.code}）</dt><dd>${a.mets} METs${a.est ? "（表では推定値）" : ""}</dd>` +
      `<dt>正味の消費（安静時を除く）</dt><dd>約 ${fmt(Math.round(r.net))} kcal</dd><dt>1時間あたり</dt><dd>約 ${fmt(Math.round(r.perHour))} kcal</dd></dl>` +
      `<p class="note">「正味」は、同じ時間じっとしていても使うエネルギー（1 METs 分）を除いた値です。</p>`
  );
  const rows = ACTIVITIES.map((x) => {
    const c = calorie(x.mets, kg, min);
    return `<tr><td>${escapeHTML(x.label)}</td><td class="num">${x.mets}${x.est ? "*" : ""}</td><td class="num">${fmt(Math.round(c.gross))}</td><td class="num">${fmt(Math.round(c.net))}</td></tr>`;
  }).join("");
  setHTML(
    "r-table",
    `<table><thead><tr><th>運動</th><th class="num">METs</th><th class="num">消費 kcal</th><th class="num">正味 kcal</th></tr></thead><tbody>${rows}</tbody></table><p class="small">* は表で推定のメッツ値とされているもの。体重 ${fmt(kg, 1)}kg・${fmt(min)}分の場合。</p>`
  );
}

live(form, update);
