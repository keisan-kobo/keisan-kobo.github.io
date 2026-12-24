import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { kerosene, HEATERS, roundTo } from "./calc.js";

const form = $("#calc-form");
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};

setHTML(
  "heater-rows",
  HEATERS.map(
    (h) =>
      `<tr><td><strong>${escapeHTML(h.maker)} ${escapeHTML(h.model)}</strong>${h.discontinued ? "（生産終了品）" : ""}<br><a class="small" href="${escapeHTML(h.url)}" rel="noopener" target="_blank">公式の仕様ページ</a><br>` +
      `<button type="button" class="sub" data-lph="${h.maxLph}">最大 ${h.maxLph}</button> <button type="button" class="sub" data-lph="${h.minLph}">最小 ${h.minLph}</button></td>` +
      `<td class="num">${fmt(h.tankL, 1)} L</td><td class="num">${h.kwMax}〜${h.kwMin} kW</td><td class="num">${h.maxLph}〜${h.minLph} L/h</td></tr>`
  ).join("")
);

$("#heater-rows").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-lph]");
  if (!b) return;
  $("#lph").value = b.dataset.lph;
  update();
});

function update() {
  const r = kerosene({ tankL: v("tank"), fuelLph: v("lph"), hoursPerDay: v("hours"), units: v("units"), monthDays: v("mdays"), pricePerL: v("price") });
  if (!r.valid) {
    setText("r-days", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  setText("r-days", fmt(roundTo(r.days, 1), 1));
  const money = r.hasPrice
    ? `<dt>灯油代（1日）</dt><dd>約 ${fmt(roundTo(r.dayCost, 0))} 円</dd><dt>灯油代（1か月）</dt><dd>約 ${fmt(roundTo(r.monthCost, 0))} 円</dd><dt>入力した量の灯油代</dt><dd>約 ${fmt(roundTo(r.tankCost, 0))} 円</dd>`
    : `<dt>灯油代</dt><dd>灯油の価格（円/L）を入れると表示します</dd>`;
  setHTML(
    "r-detail",
    `<dl><dt>もつ時間</dt><dd>約 ${fmt(roundTo(r.hours, 1), 1)} 時間</dd>` +
      `<dt>1日の使用量</dt><dd>約 ${fmt(roundTo(r.dayL, 2), 2)} L</dd>` +
      `<dt>1か月の使用量</dt><dd>約 ${fmt(roundTo(r.monthL, 1), 1)} L</dd>` +
      `<dt>18L 缶の本数（1か月）</dt><dd>${fmt(r.monthCans)} 本（${fmt(roundTo(r.monthCansExact, 2), 2)} 本分、切り上げ）</dd>` +
      money +
      `</dl><p class="note">入れた燃料消費量でずっと運転した場合の目安です。火力が自動で変わる機種は、実際の平均が最大と最小の間になります。残った灯油は次のシーズンに持ち越さないでください。</p>`
  );
}

live(form, update);
