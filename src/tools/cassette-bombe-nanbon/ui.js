import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { bombe, floor1, USES } from "./calc.js";

const form = $("#calc-form");
const blank = (id) => $("#" + id).value.trim() === "" && !$("#" + id).validity.badInput;
// 組数は、人数に合わせて入れ直す（2人で1組。自分で変えることもできる）
$("#people").addEventListener("input", () => {
  const p = num("people");
  if (Number.isInteger(p) && p >= 1 && p <= 50) $("#sets").value = Math.ceil(p / 2);
});
const zero = (id) => (blank(id) ? 0 : num(id));
const pack = (n) => {
  const p = Math.ceil(n / 3);
  return `3本パックで${fmt(p)}${p >= 10 ? "個" : "つ"}`;
};
const day = (d) => (floor1(d) > 0 ? `約${fmt(floor1(d), 1)}日` : "0.1日未満");

function update() {
  const people = num("people");
  const days = num("days");
  const stock = zero("stock");
  const temp = Number($("#temp").value);
  const sets = num("sets");
  const counts = Object.fromEntries(Object.keys(USES).map((k) => [k, zero(k)]));
  const r = bombe({ people, days, stock, temp, sets, counts });
  if (!r.valid) {
    setText("r-title", "結果");
    setText("r-main", "—");
    setHTML("r-detail", `<p>${escapeHTML(r.reason)}</p>`);
    return;
  }
  setText("r-title", `備蓄の目安（${people}人・${days}日分）`);
  setText("r-main", `${fmt(r.guide)}本`);
  let html = `<p>${pack(r.guide)}。1人1週間で約6本という、農林水産省と業界団体の目安から計算しています。</p><dl>`;
  if (r.use !== null) html += `<dt>入れた使い方で要る本数<br><span class="small">${sets * 2}人分・気温${temp}℃</span></dt><dd>${fmt(r.use)}本<br><span class="small">1日 約${fmt(Math.round(r.dayG * 10) / 10, 1)}g</span></dd>`;
  html += `<dt>買い足す本数<br><span class="small">${r.use !== null ? "2つのうち多いほうに合わせる" : "備蓄の目安に合わせる"}</span></dt><dd>${r.buy ? `${fmt(r.buy)}本（${pack(r.buy)}）` : "足りています"}</dd>`;
  if (stock) html += `<dt>家にある${fmt(stock)}本でもつ日数</dt><dd>備蓄の目安なら ${day(r.guideDays)}${r.useDays !== null && sets * 2 >= people ? `<br>入れた使い方なら ${day(r.useDays)}` : ""}</dd>`;
  html += "</dl>";
  if (stock && r.useDays !== null && sets * 2 >= people) html += "<p>2つの日数が違うときは、短いほうで考えてください。</p>";
  html += "<p>約5℃以下の所では、ボンベのガスはほぼ使えません。</p>";
  if (r.use !== null && r.use < r.guide) html += "<p>使い方からの本数が少なくても、<strong>少ないほうに合わせて減らさないでください。</strong>寒い日や風のある所では、もっと使います。</p>";
  if (r.use !== null && r.use > r.guide) html += "<p>入れた使い方では、備蓄の目安より多く要ります。</p>";
  if (r.use !== null && sets * 2 < people) html += `<p>使い方の計算は${sets * 2}人分です。${people}人分にするなら、組数を${Math.ceil(people / 2)}にしてください。</p>`;
  if (r.use !== null && sets * 2 > people) html += `<p>使い方の計算は${sets * 2}人分です。元の実験が2人分なので、${people}人分だけの数字は出していません。</p>`;
  html += `<p class="note">2つの本数は、計算の条件が違います。どちらかが正解というものではありません。暖房（カセットガスストーブ）に使う分は入っていません。</p>`;
  setHTML("r-detail", html);
}

live(form, update);
