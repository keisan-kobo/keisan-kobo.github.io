import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { cartridge, todayJST, UNITS } from "./calc.js";

const form = $("#calc-form");
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const ymd = (s) => {
  const [y, m, d] = s.split("-").map(Number);
  return `${y}年${m}月${d}日`;
};

function update() {
  const dayMode = form.querySelector('input[name="dayMode"]:checked').value;
  for (const m of ["liter", "pot", "tap"]) $(`#m-${m}`).style.display = m === dayMode ? "" : "none";
  const unit = $("#unit").value;
  const period = v("period");
  const r = cartridge({
    total: v("total"), period, unit, dayMode,
    liter: v("liter"), cups: v("cups"), capacity: v("capacity"), minutes: v("minutes"), flow: v("flow"),
    start: $("#start").value, spare: v("spare"),
  });
  $("#near").hidden = !r.valid || r.buy === 0; // 答えが出ていない・予備で足りるときは、買う物の1行を出さない
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  setText("r-main", fmt(r.days));
  const uname = UNITS[unit].name;
  const why = {
    water: "<strong>水の量</strong>が先に来ます",
    period: "<strong>期間</strong>が先に来ます",
    both: "水の量と期間が同じ日数です",
  }[r.rule];
  const byMonth = r.rule !== "water" && unit === "month";
  const div = byMonth ? `12 ÷ ${fmt(period)}か月` : `365 ÷ ${fmt(r.days)}日`;
  const whole = Math.abs(r.perYear - Math.round(r.perYear)) < 1e-9;
  const today = todayJST();
  const rows = [
    ["決まり方", why],
    ["水の量で決まる日数", `${fmt(r.waterDays)}日（1日 ${fmt(r.dayLiters, 1)}L）`],
    ["期間の表示", unit === "day" ? `${fmt(period)}日` : `${fmt(period)}${uname}（${unit === "month" ? "約" : ""}${fmt(r.periodDays)}日）`],
  ];
  if (r.next) rows.push(["次の交換の目安の日", `<strong>${ymd(r.next)}</strong>${r.next < today ? "（もう過ぎています）" : r.next === today ? "（今日です）" : ""}`]);
  const range = (a, b) => (a === b ? fmt(b) : `${fmt(a)}〜${fmt(b)}`);
  const two = r.yearLow < r.yearCount;
  rows.push(["1年に使う数", two ? `<strong>${range(r.yearLow, r.yearCount)}個</strong><br><span class="small">箱の表示どおり${fmt(period)}か月ごとなら${fmt(r.yearLow)}個。${fmt(r.days)}日ごとにきっちり替えると、1年の終わりに${fmt(r.yearCount)}個目が要ります</span>` : `<strong>${fmt(r.yearCount)}個</strong><br><span class="small">${div}${whole ? "" : ` ＝ ${fmt(r.perYear, 2)} を切り上げ`}</span>`]);
  if (r.spare > 0) rows.push(["1年分として買い足す数", r.buy ? `<strong>${range(r.buyLow, r.buy)}個</strong>（予備 ${fmt(r.spare)}個を引いた数）` : `0個（予備 ${fmt(r.spare)}個で1年分に足ります）`]);
  const notes = ["箱や説明書の表示から出した目安です。水の出が悪い、においがするときは、早めに替えてください。"];
  if (r.rule === "period") notes.push("水の量では余りますが、期間の表示を超えて使わないでください。");
  if (r.days < 7) notes.push("1週間もたない計算です。総ろ過水量と1日の量を確かめてください。");
  setHTML("r-detail", `<dl>${rows.map(([k, d]) => `<dt>${k}</dt><dd>${d}</dd>`).join("")}</dl>${notes.map((n) => `<p class="note">${n}</p>`).join("")}`);
}

live(form, update);
