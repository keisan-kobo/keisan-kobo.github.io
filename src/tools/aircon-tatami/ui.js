import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { near } from "/assets/near.js";
import { CAPACITY_TABLE, CONDITIONS, recommend, kwToTatami, catalogReading, shopRows } from "./calc.js";

const form = $("#calc-form");
const d1 = (x) => fmt(Math.round(x * 10) / 10, 1);
const cls = (r) => `${r.tatami}畳用（${r.kw}kW）`;
// 木造は「○畳用」（鉄筋寄りの呼び方）でなく、kW で書く
const kwText = (r) => `${r.kw.toFixed(1)}kW`;
const woodCls = (r) => `${kwText(r)}（木造${r.wood}畳まで）`;
const shopKw = (...rows) => near({ links: [...new Set(rows.map(kwText))].map((k) => ({ label: `エアコン 冷房能力${k}`, q: `エアコン 冷房能力 ${k}` })) });
// 答えの畳数と、余裕を見た1つ上（または条件を入れた畳数）
const shop = (...rows) => near({ links: [...new Set(rows.map((r) => r.tatami))].map((t) => ({ label: `エアコン ${t}畳用`, q: `エアコン ${t}畳用` })) });
const val = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};

$("#conds").innerHTML = CONDITIONS.map(
  (c) => `<label><input type="checkbox" name="cond" value="${c.key}"> ${escapeHTML(c.label)}</label>`
).join("");

function renderTable(hiTatami) {
  setHTML(
    "table-rows",
    CAPACITY_TABLE.map(
      (r) => `<tr${r.tatami === hiTatami ? ' style="font-weight:700;background:#fff7e0"' : ""}><td>${r.tatami}畳</td><td class="num">${r.kw.toFixed(1)}</td><td class="num">${r.wood}畳</td></tr>`
    ).join("")
  );
}

function none(unit, msg) {
  setText("r-main", "—");
  setText("r-main-unit", unit);
  setHTML("r-detail", escapeHTML(msg));
  renderTable(0);
}

function update() {
  near(null);
  const mode = form.querySelector('input[name="mode"]:checked').value;
  $("#mode-room").style.display = mode === "room" ? "" : "none";
  $("#mode-kw").style.display = mode === "kw" ? "" : "none";
  $("#mode-catalog").style.display = mode === "catalog" ? "" : "none";

  if (mode === "room") {
    setText("r-title", "エアコン能力の目安（冷房）");
    const conditions = [...form.querySelectorAll('input[name="cond"]:checked')].map((e) => e.value);
    const r = recommend({ value: val("size"), unit: $("#unit").value, structure: $("#structure").value, conditions });
    if (!r.valid) return none("", "広さに 0.1 以上の数値を入れてください。");
    if (r.over) {
      setText("r-main", "表の範囲外");
      setText("r-main-unit", "");
      setHTML("r-detail", `部屋が約 ${d1(r.tatami)} 畳で、${r.structure === "wood" ? `木造で使える広さの上限（9.0kWで${r.maxTatami}畳）` : `メーカーの表（${r.maxTatami}畳まで）`}を超えています。販売店やメーカーに相談してください。`);
      renderTable(0);
      return;
    }
    setText("r-main", `${r.min.kw.toFixed(1)}`);
    const wood = r.structure === "wood";
    const name = wood ? woodCls : cls;
    setText("r-main-unit", wood ? `kW（木造${r.min.wood}畳まで）が最小の目安` : `kW（${r.min.tatami}畳用）が最小の目安（簡易的な当てはめ）`);
    renderTable(r.min.tatami);
    const rows = shopRows(r);
    if (rows.length) (wood ? shopKw : shop)(...rows);
    let html =
      `<dl><dt>部屋の広さ</dt><dd>約 ${d1(r.tatami)} 畳</dd>` +
      `${wood && r.below ? `<dt>1つ下の能力では</dt><dd>${kwText(r.below)}は木造${r.below.wood}畳まで</dd>` : ""}` +
      (r.heat?.up ? `<dt>暖房にも使うなら</dt><dd>${kwText(r.heat.up)}（暖房は木造${r.heat.up.woodHeat}畳まで）</dd>` : "") +
      (r.heat?.over ? `<dt>暖房にも使うなら</dt><dd>表の最大（9.0kW）でも、暖房は木造23畳までです。販売店に相談してください</dd>` : "") +
      (r.heat?.lowEnd ? `<dt>暖房にも使うなら</dt><dd>2.2kWの下位機は、暖房が木造5畳までの物があります</dd>` : "") +
      `<dt>余裕を見る（1〜2つ上）</dt><dd>${r.atTop ? "表の最大です" : r.margin.lo === r.margin.hi ? name(r.margin.lo) : `${name(r.margin.lo)} 〜 ${name(r.margin.hi)}`}</dd>`;
    if (r.cond) {
      html += `<dt>部屋の条件を入れると</dt><dd>${name(r.cond.lo)}${r.cond.lo === r.cond.hi ? "" : " 〜 " + name(r.cond.hi)}</dd>`;
    }
    const warn = [];
    if (r.condOver) warn.push("表の最大を超える能力が必要になることがあります。販売店に相談してください。");
    html +=
      `<dt>カタログで見る数字</dt><dd>「X〜Y畳」の<strong>${wood ? "小さい方（X）" : "大きい方（Y）"}</strong>が ${d1(r.tatami)} 畳以上</dd></dl>` +
      warn.map((x) => `<p><strong>${x}</strong></p>`).join("") +
      `<p class="note">冷房の目安です。暖房の畳数は機種で違い、冷房より小さくなることが多いので、暖房の畳数表記も確かめてください。条件ありは、メーカーの12畳の例に基づく目安です。</p>`;
    setHTML("r-detail", html);
  } else if (mode === "kw") {
    setText("r-title", "おもな畳数の目安（冷房）");
    const r = kwToTatami(val("kw"));
    if (!r.valid) return none("", "冷房能力（kW）に 0 より大きい数値を入れてください。");
    if (r.below) return none("", `表の最小（${r.first.kw}kW ＝ ${r.first.tatami}畳）より小さい能力です。表では目安を出せません。`);
    setText("r-main", `${r.row.tatami}`);
    setText("r-main-unit", "畳用の目安");
    renderTable(r.row.tatami);
    if (!r.above) shop(r.row);
    setHTML(
      "r-detail",
      `<dl><dt>表の行</dt><dd>${cls(r.row)}</dd><dt>木造なら</dt><dd>${r.row.wood}畳まで</dd></dl>` +
        `<p class="note">${r.exact ? "表の能力と一致しています。" : "表の行の間の値なので、小さい方の行を出しています。"}${r.above ? "表の最大（9.0kW）を超えています。" : ""}この畳数は冷房時のおもな畳数の目安です。暖房の畳数は機種で違うので、別に確かめてください。</p>`
    );
  } else {
    setText("r-title", "部屋の広さの目安");
    const lg = $("#large").value.trim() === "" ? "" : num("large");
    const r = catalogReading({ small: val("small"), large: lg, structure: $("#cstructure").value });
    if (!r.valid) return none("", "小さい方の畳数を入れてください。大きい方を入れるときは、小さい方以上にしてください。");
    renderTable(0);
    if (r.mine === null) {
      setText("r-main", "—");
      setText("r-main-unit", "");
      setHTML("r-detail", "鉄筋の目安は「大きい方」の数字です。1つだけの表記のときは、カタログの注記（どの構造の値か）を確認してください。");
      return;
    }
    setText("r-main", d1(r.mine));
    setText("r-main-unit", `畳まで（${r.structure === "wood" ? "木造" : "鉄筋"}の目安）`);
    setHTML(
      "r-detail",
      `<dl><dt>木造</dt><dd>${d1(r.wood)} 畳（小さい方）</dd>` +
        `<dt>鉄筋</dt><dd>${r.rc === null ? "表記なし" : d1(r.rc) + " 畳（大きい方）"}</dd></dl>` +
        `<p class="note">メーカーの説明では、小さい方が木造平屋・南向き（和室）、大きい方が鉄筋マンション・南向き・中間階（洋室）の目安です。条件が悪い部屋は1ランク上を検討してください。</p>`
    );
  }
}

live(form, update);
