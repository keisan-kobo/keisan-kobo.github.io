import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { calcBetween, calcShift } from "./calc.js";

const form = $("#calc-form");
const radio = (name) => document.querySelector(`input[name="${name}"]:checked`).value;
const int = (id) => {
  const n = num(id);
  return Number.isInteger(n) ? n : NaN;
};
const date = (a, b, c) => ({ y: int(a), m: int(b), d: int(c) });
const ymd = (p) => `${p.y}年${p.m}月${p.d}日`;

// 今日の日付は画面側だけで取る（計算関数はタイムゾーンに依存しない）
const now = new Date();
const t = [now.getFullYear(), now.getMonth() + 1, now.getDate()];
["a", "b", "s"].forEach((p) => {
  $("#" + p + "y").value = t[0];
  $("#" + p + "m").value = t[1];
  $("#" + p + "d").value = t[2];
});
$("#by").value = t[0] + 1;

function show(title, main, unit, detail) {
  setText("r-title", title);
  setText("r-main", main);
  setText("r-unit", unit);
  setHTML("r-detail", detail);
}

function update() {
  const between = radio("mode") === "between";
  $("#box-between").hidden = !between;
  $("#box-shift").hidden = between;
  if (between) {
    const a = date("ay", "am", "ad");
    const b = date("by", "bm", "bd");
    const inc = radio("inc") === "yes";
    const r = calcBetween({ start: a, end: b, inclusive: inc });
    if (!r.valid) return show("日数", "—", "", escapeHTML(r.reason));
    const [from, to] = r.swapped ? [b, a] : [a, b];
    return show(
      inc ? "日数（両端を含む）" : "日数（両端を含まない）",
      fmt(r.days),
      "日",
      `<dl><dt>期間</dt><dd>${ymd(from)}（${r.startWeekday}）〜 ${ymd(to)}（${r.endWeekday}）</dd>` +
        `<dt>週数</dt><dd>${fmt(r.weeks)} 週と ${r.restDays} 日</dd>` +
        `<dt>平日（土日を除く）</dt><dd>${fmt(r.weekdaysOnly)} 日（祝日は含めていません）</dd></dl>` +
        (r.swapped ? `<p class="note">終了日が開始日より前だったため、入れ替えて数えています。</p>` : "") +
        `<p class="note">${inc ? "開始日と終了日の両方を1日に数えています。" : "開始日の翌日から終了日までを数えています。"}</p>`
    );
  }
  const d = date("sy", "sm", "sd");
  const n = int("n");
  const dir = radio("dir");
  const first = radio("first") === "yes";
  const r = calcShift({ date: d, n, direction: dir, countFirst: first });
  if (!r.valid) return show(dir === "after" ? "○日後" : "○日前", "—", "", escapeHTML(r.reason));
  show(
    `${fmt(n)}日${dir === "after" ? "後" : "前"}`,
    `${r.y}年${r.m}月${r.d}日`,
    `（${r.weekday}曜日）`,
    `<dl><dt>起算日</dt><dd>${ymd(d)}</dd></dl><p class="note">${first ? "起算日を1日目として数えています。" : "起算日の翌日を1日目として数えています。"}</p>`
  );
}

live(form, update);
