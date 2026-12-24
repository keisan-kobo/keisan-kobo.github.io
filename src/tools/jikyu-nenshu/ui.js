import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { convert, wallStatus, threeQuarters, WALLS } from "./calc.js";

const form = $("#calc-form");
const radio = (name) => document.querySelector(`input[name="${name}"]:checked`).value;
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const LABEL = { hourly: "時給", daily: "日給", monthly: "月給", annual: "年収" };
const yen = (n) => fmt(Math.round(n)) + " 円";

function update() {
  const from = radio("from");
  setText("amount-label", LABEL[from]);
  const r = convert({ from, amount: v("amount"), hoursPerDay: v("hours"), daysPerMonth: v("days"), weeks: v("weeks"), bonusMonths: v("bonus") });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    setHTML("walls", "<p>入力を確かめてください。</p>");
    return;
  }
  setText("r-main", fmt(Math.round(r.annual)));
  setHTML(
    "r-detail",
    `<dl><dt>時給</dt><dd>${fmt(r.hourly, 1)} 円</dd><dt>日給</dt><dd>${yen(r.daily)}</dd><dt>週給（参考）</dt><dd>${yen(r.weekly)}</dd><dt>月給</dt><dd>${yen(r.monthly)}</dd><dt>年収</dt><dd>${yen(r.annual)}</dd></dl>` +
      `<p class="note">週あたり約 ${fmt(r.daysPerWeek, 1)} 日・約 ${fmt(r.hoursPerWeek, 1)} 時間の働き方として計算しています。</p>`
  );
  const s = wallStatus(Math.round(r.annual));
  const q = threeQuarters(r.hoursPerWeek, v("days"));
  const hw = fmt(r.hoursPerWeek, 1);
  const qText = {
    both: `この働き方は週約 ${hw} 時間・月 ${fmt(v("days"), 1)} 日なので、正社員が週40時間・月21日の会社なら、これに当たります。`,
    hoursOnly: `この働き方は週約 ${hw} 時間ですが、月 ${fmt(v("days"), 1)} 日なので、正社員が月21日の会社なら、日数が足りず、これに当たりません。`,
    none: "",
  }[q];
  const mark = (over) => (over ? "超えている" : "超えていない");
  const row = (name, wall, over, note) => `<tr><td>${name}</td><td class="num">${fmt(wall)}</td><td>${over}${note ? "<br><span class=\"small\">" + note + "</span>" : ""}</td></tr>`;
  setHTML(
    "walls",
    `<div class="table-wrap"><table><thead><tr><th>壁</th><th class="num">金額（円）</th><th>あなたの年収</th></tr></thead><tbody>` +
      row("所得税がかかり始める目安（令和7年分）", WALLS.tax2025, mark(s.tax2025), "給与収入。給与所得控除の最低保障＋基礎控除") +
      row("同（令和8・9年分）", WALLS.tax2026, mark(s.tax2026), "給与収入。給与所得控除の最低保障＋基礎控除") +
      row("健康保険の扶養（原則130万円未満）", WALLS.dependent, s.dependent ? "130万円以上" : "130万円未満", "19歳以上23歳未満は150万円未満、60歳以上などは180万円未満") +
      `</tbody></table></div>` +
      `<p><strong>社会保険は、週の時間と月の日数の両方が正社員の4分の3以上（正社員が週40時間・月21日の会社なら、週30時間以上で月16日以上）の人は、会社の人数や学生かどうかに関係なく、加入の対象です。</strong>${qText}下の条件は、4分の3に届かない人の話です。</p>` +
      `<p>社会保険の加入（旧106万円の壁）：賃金要件は撤廃済みで、週の所定労働時間が20時間以上かどうかが目安のひとつです。この働き方は週約 ${fmt(r.hoursPerWeek, 1)} 時間（${r.hoursPerWeek >= 20 ? "20時間以上" : "20時間未満"}）です。ほかに企業規模（従業員51人以上）や学生でないことなどの要件があります。</p>`
  );
}

// 円の欄に万円のつもりの小さい数：前の組は答えを出さない、後の組は聞くだけ（区切りは当サイトの目安）
live(form, update, { amount: () => ({ daily: 100, monthly: 1000, annual: 10000 })[radio("from")] ?? 0 });
