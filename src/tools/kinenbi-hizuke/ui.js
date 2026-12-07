import { fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { kinenbi, nextBirthday, todayJST, parseISO, MIN_YEAR, MAX_YEAR } from "./calc.js";

const form = $("#calc-form");
const today = todayJST(); // 日本時間の今日
$("#year").value = Math.min(Math.max(today.y, MIN_YEAR), MAX_YEAR);
const ymd = (p) => `${p.y}年${p.m}月${p.d}日`;
const rel = (n) => (n === 0 ? "今日" : n > 0 ? `${fmt(n)}日後` : `${fmt(-n)}日前（過ぎました）`);

function update() {
  const baseRaw = $("#base").value;
  const base = baseRaw ? parseISO(baseRaw) : today;
  // 年ごとの日付
  const year = Number($("#year").value);
  const k = kinenbi(year, base || undefined);
  if (!k.valid) {
    setHTML("r-days", `<p>${escapeHTML(k.reason)}</p>`);
  } else {
    const rows = [...k.items]
      .sort((a, b) => a.m - b.m)
      .map((x) => `<tr><td>${x.name}${x.legal ? "（国民の祝日）" : ""}</td><td class="num">${x.m}月${x.d}日（${x.weekday}）</td><td>${escapeHTML(x.rule)}</td><td class="num">${base ? rel(x.daysFromBase) : "—"}</td></tr>`)
      .join("");
    setHTML(
      "r-days",
      `<h2>${year}年の母の日・父の日・敬老の日</h2><div class="table-wrap"><table><thead><tr><th>記念日</th><th class="num">日付</th><th>決まり方</th><th class="num">基準日から</th></tr></thead><tbody>${rows}</tbody></table></div>`
    );
  }
  // 誕生日
  const birth = parseISO($("#birth").value);
  const bad = (msg) => {
    setText("r-main", "—");
    setText("r-unit", "");
    setHTML("r-detail", escapeHTML(msg));
  };
  if (!birth) return bad("生年月日を入れてください。");
  if (!base) return bad("基準日が正しくありません。");
  const r = nextBirthday({ birth, today: base });
  if (!r.valid) return bad(r.reason);
  setText("r-main", r.isToday ? "今日" : fmt(r.days));
  setText("r-unit", r.isToday ? "" : "日");
  setHTML(
    "r-detail",
    `<dl><dt>次の誕生日</dt><dd>${ymd(r.next)}（${r.weekday}曜日）${r.isToday ? "：基準日当日です" : ""}</dd>` +
      `<dt>その日に迎える年齢</dt><dd>${r.nextAge}歳</dd>` +
      `<dt>基準日時点の満年齢</dt><dd>${r.manAge}歳</dd>` +
      `<dt>生まれてからの日数</dt><dd>${fmt(r.daysLived)}日（基準日まで）</dd></dl>` +
      (r.feb29 ? `<p class="note">2月29日生まれは、うるう年でない年は3月1日に誕生日が来るものとして計算しています。${r.feb29Shifted ? "この結果は3月1日です。" : ""}</p>` : "") +
      `<p class="note">基準日：${ymd(base)}${baseRaw ? "" : "（今日・日本時間）"}</p>`
  );
}

live(form, update);
