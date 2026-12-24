import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { nextOil, parseISO, toISO, addMonths, todayJST } from "./calc.js";

const form = $("#calc-form");
const today = todayJST();
// 例の日付：3か月前の1日（書き換えてもらう）
if (!$("#last").value) $("#last").value = toISO({ ...addMonths({ ...today, d: 1 }, -3), d: 1 });
const opt = (id) => {
  const el = $("#" + id);
  return el.value.trim() === "" && !el.validity.badInput ? null : num(id);
};
const ymd = (p) => `${p.y}年${p.m}月${p.d}日`;
const km = (x) => fmt(Math.round(x)) + "km";

function update() {
  const r = nextOil({ last: parseISO($("#last").value), lastKm: num("last-km"), perMonth: num("per-month"), km: opt("int-km"), months: opt("int-month"), nowKm: opt("now-km"), today });
  if (!r.valid) {
    setText("r-title", "結果");
    setText("r-main", "—");
    setHTML("r-detail", `<p>${escapeHTML(r.reason)}</p>`);
    return;
  }
  const p = [];
  if (r.status === "now") {
    setText("r-title", "入れた間隔では");
    setText("r-main", "もう交換の時期です");
    if (r.reached) p.push(`次回の距離 ${km(r.dueKm)} に${r.leftKm === 0 ? "達しています" : `達していて、${km(-r.leftKm)}過ぎています`}。`);
    if (r.datePassed) p.push(r.dueToday ? `今日（${ymd(r.dueDate)}）が、期限の日です。` : `期限の日は ${ymd(r.dueDate)} でした。`);
  } else if (r.status === "maybe" && r.leftKm > 0) {
    setText("r-title", "今の走行距離では");
    setText("r-main", `あと${km(r.leftKm)}で交換の時期です`);
    p.push(`走行距離が ${km(r.dueKm)} になったら交換の時期です。`);
  } else if (r.status === "maybe") {
    setText("r-title", "このペースなら");
    setText("r-main", "距離に達しているころです");
    p.push(`${ymd(r.next)}ごろに ${km(r.dueKm)} に届く計算です。メーターを見て、「今の走行距離」に入れてください。`);
  } else {
    setText("r-title", r.only === "date" ? "次の交換は、期間の期限までです" : r.only === "km" ? "次の交換は、このペースならこのころです" : r.by === "date" ? "次の交換は、期間が先に来ます" : r.by === "km" ? "次の交換は、このペースなら距離が先に来ます" : "次の交換は、距離と期間が同じ日になります");
    setText("r-main", r.by === "date" ? `${ymd(r.next)}まで` : `${ymd(r.next)}ごろ`);
    p.push(r.by === "date" ? `そのころの走行距離は約${km(r.odo)}の見込みです。` : `走行距離が ${km(r.dueKm)} になったら交換の時期です。`);
  }
  // 間隔が初めの例のままなら、日付より先に知らせる（車によっては半年早い）
  if (num("int-km") === 15000 && num("int-month") === 12)
    p.unshift("<strong>間隔は、例の15,000km・12か月で計算しています。説明書の値に書き換えてください。</strong>車によってはもっと短く、ダイハツは軽自動車を10,000km（ターボ車は5,000km）か6か月としています。");
  let html = p.map((x) => `<p>${x}</p>`).join("") + "<dl>";
  if (r.dueKm !== null) html += `<dt>次回の距離</dt><dd>${km(r.dueKm)}${r.leftKm > 0 ? `（あと${km(r.leftKm)}）` : ""}</dd>`;
  if (r.kmDate) html += `<dt>距離に届くころ（見込み）</dt><dd>${ymd(r.kmDate)}ごろ</dd>`;
  if (r.dueDate) html += `<dt>期間の期限</dt><dd>${ymd(r.dueDate)}</dd>`;
  html += "</dl>";
  html += `<p class="note">交換の間隔は、車の取扱説明書かメンテナンスノートの値を優先してください。</p>`;
  setHTML("r-detail", html);
}

live(form, update);
