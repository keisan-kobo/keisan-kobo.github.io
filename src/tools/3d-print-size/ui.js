import { num, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { printSize, cell } from "./calc.js";

const form = $("#calc-form");
const blank = (id) => $("#" + id).value.trim() === "" && !$("#" + id).validity.badInput;
const FAB = "https://ouchi-fab-lab.github.io/articles/";
const LINKS = {
  small: ["beginner-3d-printer-under-50000/", "5万円以下の3Dプリンターの比較"],
  mid: ["bambu-a1-mini-vs-a1/", "180角の A1 mini と256角の A1 の違い"],
  large: ["large-3d-printer-comparison/", "300mm以上の大型機の比較"],
};

function update() {
  const ids = ["own-w", "own-d", "own-h"];
  const own = ids.every(blank) ? null : { w: num("own-w"), d: num("own-d"), h: num("own-h") };
  const [a, b, c] = ["size-a", "size-b", "size-c"].map((i) => num(i));
  const r = printSize({ a, b, c, margin: blank("margin") ? NaN : num("margin"), own });
  if (!r.valid) {
    setText("r-title", "結果");
    setText("r-main", "—");
    setHTML("r-detail", `<p>${escapeHTML(r.reason)}</p>`);
    return;
  }
  const f = r.first;
  const g = r.firstAny;
  setText("r-title", `${a}×${b}×${c}mm を、この高さの向きのまま造形するなら`);
  setText("r-main", f ? `${f.size}角の機種から入る${f.flat.state === "diag" ? "（斜めに置く）" : ""}` : "この向きでは420角でも入らない");
  let html = "";
  if (!f) html += `<p>この向きのまま420角に入れるには、${r.rows.at(-1).flat.pct < 1 ? "1%未満" : r.rows.at(-1).flat.pct + "%"}に縮小するか、分割します。</p>`;
  if (!f && r.tall !== "no") html += "<p>足りないのは高さだけです。造形サイズが420×420×500mmの機種なら、この向きのまま入る計算です。</p>";
  if (g && (!f || g.size < f.size)) {
    const way = `${g.size}角でも${g.low.state === "diag" ? "斜めに置けば" : ""}入ります。`;
    html += g.low.up < c
      ? `<p>今より低く寝かせて、${g.low.up}mm の辺を高さにすると、計算上は${way}向きによって、仕上がりやサポート材の量は変わります。</p>`
      : `<p>向きを変えて ${g.low.up}mm の辺を高さにすると、計算上は${way}ただし、細長い物や薄い板を立てる向きは倒れやすく、失敗しやすくなります。</p>`;
  }
  if (r.own) html += `<p>自分の機種（高さの向きのまま）：<strong>${cell(r.own.flat)}</strong></p>`;
  const row = (name, x) => `<tr><td>${name}</td><td>${cell(x.flat)}</td><td>${cell(x.any)}</td></tr>`;
  html += `<div class="table-wrap"><table><thead><tr><th>造形サイズ</th><th>高さの向きのまま</th><th>向きを変えてよい</th></tr></thead><tbody>${r.own ? row("自分の機種", r.own) : ""}${r.rows.map((x) => row(x.size + "角", x)).join("")}</tbody></table></div>`;
  html += `<p class="note">「向きを変えてよい」は、別の辺を高さにした場合も含みます。「そのまま」は、斜めにしないという意味です。細長い物や薄い板を立てる向きは、失敗しやすくなります。</p>`;
  html += `<p class="note">縮小の%は、縦・横・高さを同じ割合で小さくしたときの上限です。<strong>縮小すると、穴・ネジ・はめ合いの寸法も変わります。</strong>大きいまま作りたいときは、分割して作る方法もあります。</p>`;
  if (Math.max(a, b, c) < 50) html += "<p>単位は mm です。20cm なら 200 と入れてください。</p>";
  const k = !f || f.size >= 300 ? "large" : f.size <= 220 ? "small" : "mid";
  html += `<p>機種を選ぶなら：<a href="${FAB}${LINKS[k][0]}">${LINKS[k][1]}</a>（おうちファブ Lab・同じ運営者・広告を含みます）</p>`;
  setHTML("r-detail", html);
}

live(form, update);
