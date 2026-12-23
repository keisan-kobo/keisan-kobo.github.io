import { num, fmt, live, setText, setHTML, $ } from "/assets/common.js";
import { near } from "/assets/near.js";
import { TABLE, ML_MIN, ML_MAX, areaFromMl, mlFromRoom } from "./calc.js";

const form = $("#calc-form");
const val = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const T = { wood: "木造和室", prefab: "プレハブ洋室" };

function renderTable(ml) {
  setHTML(
    "table-rows",
    TABLE.map(
      (r) =>
        `<tr${r.ml === ml ? ' style="font-weight:700;background:#fff7e0"' : ""}><td class="num">${fmt(r.ml)}</td><td class="num">${r.wood.m2}</td><td class="num">${r.wood.tatami}</td><td class="num">${r.prefab.m2}</td><td class="num">${r.prefab.tatami}</td></tr>`
    ).join("")
  );
}

function none(msg) {
  setText("r-main", "—");
  setText("r-main-unit", "");
  setHTML("r-detail", msg);
  renderTable(0);
}

const shop = (ml) => near({ links: [{ label: `加湿器 ${ml}mL/h`, q: `加湿器 ${ml}mL` }] });

function update() {
  near(null); // 答えが出たときだけ、下で出す
  const mode = form.querySelector('input[name="mode"]:checked').value;
  $("#mode-ml").style.display = mode === "ml" ? "" : "none";
  $("#mode-room").style.display = mode === "room" ? "" : "none";
  const type = $("#type").value;

  if (mode === "ml") {
    setText("r-title", `適用床面積の目安（${T[type]}）`);
    const r = areaFromMl(val("ml"));
    if (!r.valid) return none("定格加湿能力（mL/h）に 0 より大きい数値を入れてください。");
    if (r.out) return none(`表の範囲（${ML_MIN}〜${fmt(ML_MAX)} mL/h）の外です。このツールでは出しません。`);
    const lo = r.lower[type];
    setText("r-main", `${lo.tatami}`);
    setText("r-main-unit", `畳まで（${lo.m2}m²）`);
    renderTable(r.exact ? r.lower.ml : 0);
    if (r.exact) shop(r.lower.ml);
    let html =
      `<dl><dt>${T.wood}</dt><dd>${r.lower.wood.tatami} 畳（${r.lower.wood.m2}m²）</dd>` +
      `<dt>${T.prefab}</dt><dd>${r.lower.prefab.tatami} 畳（${r.lower.prefab.m2}m²）</dd>`;
    if (!r.exact) {
      html += `<dt>表の隣の行</dt><dd>${fmt(r.upper.ml)} mL/h で ${r.upper[type].tatami} 畳（${T[type]}）</dd>`;
    }
    html += `</dl><p class="note">${r.exact ? "表の行と一致しています。" : `表の ${fmt(r.lower.ml)} mL/h の行（小さい方）の値です。`}目安です。実際は壁や床の材質、部屋の構造、暖房器具の使い方で変わります。</p>`;
    setHTML("r-detail", html);
  } else {
    setText("r-title", `必要な定格加湿能力の目安（${T[type]}）`);
    const unit = $("#unit").value;
    const r = mlFromRoom(val("size"), unit, type);
    if (!r.valid) return none("広さに 0 より大きい数値を入れてください。");
    if (r.over) return none(`表の最大（${fmt(r.max.ml)} mL/h で ${r.max[type].tatami} 畳）を超えています。このツールでは出しません。複数台や、メーカーへの相談を検討してください。`);
    setText("r-main", fmt(r.row.ml));
    setText("r-main-unit", "mL/h 以上が目安");
    renderTable(r.row.ml);
    shop(r.row.ml);
    setHTML(
      "r-detail",
      `<dl><dt>この行の適用床面積（${T[type]}）</dt><dd>${r.row[type].tatami} 畳（${r.row[type].m2}m²）</dd></dl>` +
        `<p class="note">表で、適用床面積が部屋の広さ以上になる最小の行です。加湿能力の数字は本体の「定格加湿能力」と比べてください。目安です。</p>`
    );
  }
}

live(form, update);
