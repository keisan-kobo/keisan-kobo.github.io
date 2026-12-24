import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { bowling, ceil1 } from "./calc.js";

const form = $("#calc-form");
const opt = (id) => {
  const el = $("#" + id);
  return el.value.trim() === "" && !el.validity.badInput ? null : num(id);
};
// 必要な平均は、足りなくならないよう小数第1位に切り上げて見せる
const per = (x) => (Number.isInteger(x) ? fmt(x) : "約" + ceil1(x).toFixed(1)) + "点";
const f2 = (x) => String(Number(x.toFixed(2)));

function update() {
  const byAvg = $("#mode").value === "avg";
  $("#f-total").hidden = byAvg;
  $("#f-avg").hidden = !byAvg;
  const next = num("next");
  const target = num("target");
  const pace = opt("pace");
  const r = bowling({ games: num("games"), total: byAvg ? null : num("total"), avg: byAvg ? num("avg") : null, target, next, pace });
  if (!r.valid) {
    setText("r-title", "結果");
    setText("r-main", "—");
    setHTML("r-detail", `<p>${escapeHTML(r.reason)}</p>`);
    return;
  }
  const t = f2(target);
  let html = "";
  if (r.status === "impossible") {
    setText("r-title", `次の${fmt(next)}ゲームでアベ${t}にするには`);
    setText("r-main", "この回数では届きません");
    html += `<p>全部300点でも、アベは${f2(r.after)}までです。`;
    html += r.minGames === null ? "300点でなかったゲームがあるので、このあと全部300点でもアベ300にはなりません。</p>" : `少なくとも、あと${fmt(r.minGames)}ゲーム要ります（全部300点の場合）。</p>`;
  } else {
    setText("r-title", r.status === "keep" ? `もう目標に届いています。${fmt(next)}ゲーム投げたあともアベ${t}以上でいるには` : `次の${fmt(next)}ゲームでアベ${t}にするには`);
    setText("r-main", r.need === 0 ? "0点でも、目標以上のままです" : next === 1 ? `${fmt(r.need)}点` : `合計${fmt(r.need)}点（平均${per(r.perGame)}）`);
  }
  html += `<dl><dt>今のアベレージ</dt><dd>${f2(r.now)}</dd><dt>今までの合計</dt><dd>${byAvg ? "約" : ""}${fmt(r.total)}点</dd></dl>`;
  if (byAvg && Math.abs(num("avg") - r.now) > 1e-9) html += `<p class="note">合計を約${fmt(r.total)}点（アベ${f2(r.now)}）とみて計算しています。正確に出すには、合計点で入れてください。</p>`;
  if (pace !== null && !(target === 300 && r.paceGames === null)) {
    html += r.paceGames === 0 ? "" : r.paceGames === null ? `<p>平均${f2(pace)}点では、何ゲーム投げてもアベ${t}に届きません。目標より高い平均が要ります。</p>` : `<p>これから平均${f2(pace)}点で投げると、<strong>あと${fmt(r.paceGames)}ゲーム</strong>で届きます。</p>`;
  }
  const rows = r.others.map((o) => `<tr><td>${o.n}ゲーム</td><td class="num">${o.ok ? fmt(o.need) + "点" : "—"}</td><td class="num">${o.ok ? per(o.perGame) : "届かない"}</td></tr>`).join("");
  html += `<div class="table-wrap"><table><thead><tr><th>次に投げる数</th><th class="num">必要な合計</th><th class="num">1ゲーム平均</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  setHTML("r-detail", html);
}

live(form, update);
