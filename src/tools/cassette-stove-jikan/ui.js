import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { stove, hm, floor1, MODELS } from "./calc.js";

const form = $("#calc-form");
const blank = (id) => $("#" + id).value.trim() === "" && !$("#" + id).validity.badInput;

function update() {
  const m = $("#model").value;
  $("#box-own").hidden = m !== "own";
  const minutes = m === "own" ? num("minutes") : MODELS[m].min;
  const hours = num("hours");
  const stock = blank("stock") ? 0 : num("stock");
  const days = num("days");
  const r = stove({ minutes, hours, stock, days, price: blank("price") ? null : num("price") });
  if (!r.valid) {
    setText("r-title", "結果");
    setText("r-main", "—");
    setHTML("r-detail", `<p>${escapeHTML(r.reason)}</p>`);
    return;
  }
  const d1 = floor1(r.haveDays);
  setText("r-title", `ボンベ1本で約${hm(minutes)}。1日${fmt(hours, 2)}時間使うと`);
  setText("r-main", stock ? `${stock}本で${d1 > 0 ? `約${fmt(d1, 1)}日` : "0.1日未満"}` : `${days}日で約${fmt(r.month)}本`);
  let html = `<dl><dt>1日に使う本数</dt><dd>約${fmt(Math.round(r.perDay * 100) / 100, 2)}本</dd>
<dt>${days}日で使う本数</dt><dd>約${fmt(r.month)}本（3本パックで${fmt(r.packs)}${r.packs >= 10 ? "個" : "つ"}）</dd>`;
  if (stock) html += `<dt>${days}日使うのに足りない本数</dt><dd>${r.short ? `約${fmt(r.short)}本` : "足ります"}</dd>`;
  html += `<dt>${days}日のボンベ代</dt><dd>${r.cost === null ? "1本の値段を入れると表示します" : `約${fmt(Math.round(r.cost))}円`}</dd></dl>`;
  if (hours > 12) html += "<p><strong>1日12時間を超えています。</strong>ストーブをつけたまま寝ないでください。使う間は換気が必要です。</p>";
  if (r.month > 30) html += "<p>毎日使うには、ボンベの本数が多くなります。停電のときや、短い時間だけ使う暖房に向く使い方です。</p>";
  html += `<p class="note">${m === "own" ? "入れた時間から計算しています。" : "気温20〜25℃で、ボンベ1本を続けて燃やした時間から計算しています。"}寒い部屋や、つけたり消したりする使い方では変わります。</p>`;
  setHTML("r-detail", html);
}

live(form, update);
