import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { compare, shown } from "./calc.js";

const form = $("#calc-form");
const v = (id) => {
  // 数字でない入力は「空欄」と区別する（NaN のまま渡すと「正しい数を」と出る）
  const s = $("#" + id).value.trim();
  const n = num(id);
  return s === "" && !$("#" + id).validity.badInput ? "" : n;
};
const yen1 = (n) => "約" + fmt(shown(n), 1) + "円";

function row(x, mixed) {
  const name = escapeHTML(x.name);
  if (x.status === "incomplete") return `<p><strong>${name}</strong>：${x.noRetain ? "残容量（%）を選んでください。書かれていなければ「分からない」を選びます。" : x.bad.join("・") + "に、0より大きい数を入れてください。"}</p>`;
  if (x.status === "unknown")
    return `<p><strong>${name}</strong>：残容量が分からないので、順位に入れていません（容量1Whあたりの価格は ${yen1(x.perWh)}）。</p>`;
  const years = x.years === null ? "使う回数を入れると出ます" : x.over ? "10年以上（電池は使わなくても年数で弱ります）" : `約${fmt(Math.round(x.years * 10) / 10, 1)}年`;
  return `<p style="margin:.9em 0 .2em"><strong>${x.alone ? "" : x.rank + "位　"}${name}</strong></p><dl>
<dt>80%にそろえた回数</dt><dd>約${fmt(Math.round(x.n80))}回${x.retain === 80 ? "（公表のまま）" : `（公表は${x.retain}%で${fmt(x.cycles)}回）`}</dd>
<dt>1kWhあたり</dt><dd>${yen1(x.cost)}${x.over ? "（10年で使う分で計算）" : ""}</dd>${x.over ? "" : `
<dt>1回あたり</dt><dd>${yen1(x.perUse)}</dd>`}
<dt>80%になるまで</dt><dd>${years}</dd>${x.over ? `
<dt>もし80%まで使い切れたら</dt><dd>1kWhあたり${yen1(x.perKwh)}・1回あたり${yen1(x.perUse)}</dd>` : ""}${mixed && x.uses > 0 ? `
<dt>1年の回数</dt><dd>約${fmt(Math.round(x.uses * 10) / 10, 1)}回</dd>` : ""}
</dl>`;
}

function update() {
  const unit = $("#unit").value;
  $("#count-field").hidden = unit === "daily";
  setText("count-unit", unit === "week" ? "回／週" : "回／年");
  const r = compare({
    machines: [1, 2, 3].map((i) => ({ name: $("#name" + i).value.trim() || `${i}台目`, price: v("price" + i), wh: v("wh" + i), cycles: v("cycles" + i), retain: $("#retain" + i).value })),
    unit,
    count: v("count"),
  });
  const n = r.ranked.length;
  if (!n) setText("r-main", "—");
  else if (n === 1) setText("r-main", yen1(r.best[0].cost));
  else if (r.best.length === n) setText("r-main", `どれも同じ（${yen1(r.best[0].cost)}）`);
  else setText("r-main", `${r.best.map((x) => x.name).join("・")}（${yen1(r.best[0].cost)}）`);
  const basis = r.uses > 0 ? (r.anyOver ? "（10年までに使う分で計算）" : "") : "（80%まで使い切れた場合）";
  setText("r-title", (n === 1 ? "1kWhあたりの寿命コスト" : "1kWhあたりが安いのは") + basis);

  if (n === 1) r.ranked[0].alone = true; // 1台だけなら順位は出さない
  const others = r.items.filter((x) => x.status === "incomplete" || x.status === "unknown");
  let html = "";
  if (!n && !others.length) html = "<p>価格・容量・サイクル回数を入れてください。</p>";
  if (r.usesBad) html += "<p>使う回数は、0より大きい数で入れてください。</p>";
  if (r.anyOver) html += `<p>80%まで減る前に10年をこえる機種は、10年で使う分だけで割りました。<strong>使う回数が少ない人は、寿命より価格・重さ・保証で選ぶほうが合います。</strong></p>`;
  if (r.mixed && r.uses > 0) html += `<p>容量が違うので、同じ量の電気を使うとして、大きい機種の回数を減らして比べています。</p>`;
  html += [...r.ranked, ...others].map((x) => row(x, r.mixed)).join("");
  const small = [1, 2, 3].filter((i) => v("wh" + i) !== "" && v("wh" + i) > 0 && v("wh" + i) < 50);
  if (small.length) html += `<p>容量が50Wh未満の機種があります。kWh の数字なら1,000倍して Wh で入れてください（1.024kWh＝1,024Wh）。</p>`;
  if (n) html += `<p class="note">残容量が同じ速さで減ると仮定した目安です。差が小さいときは、ほぼ同じと見てください。変換で減る分と、充電の電気代は入れていません。</p><p>安全性と回収は比べていません。買う前に、メーカーが回収するかと、リコール情報を確かめてください。</p>`;
  setHTML("r-detail", html);
}

// 例の数字を消す（残容量も選び直してもらう）
$("#clear-example").addEventListener("click", (e) => {
  for (const i of [1, 2, 3]) for (const k of ["name", "price", "wh", "cycles", "retain"]) $("#" + k + i).value = "";
  e.target.hidden = true;
  update();
});

// 円の欄に万円のつもりの小さい数：前の組は答えを出さない、後の組は聞くだけ（区切りは当サイトの目安）
live(form, update, { price1: 1000, price2: 1000, price3: 1000 });
