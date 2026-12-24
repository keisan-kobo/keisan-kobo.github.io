import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { shussanTeate, dayLabel } from "./calc.js";

const form = $("#calc-form");
const yen = (n) => fmt(n) + " 円";
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// 出産予定日の初期値は今日から約4か月後（ブラウザの日付。外部には送らない）
const t = new Date();
t.setDate(t.getDate() + 120);
$("#due").value = iso(t);

function update() {
  const sal = num("sal");
  const r = shussanTeate({
    avgStd: num("avg"),
    dueDate: $("#due").value,
    birthDate: $("#birth").value,
    multi: $("#multi").checked,
    leaveStart: $("#leave").value,
    salaryDaily: Number.isNaN(sal) ? 0 : sal,
  });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  setText("r-main", fmt(r.total));
  let html =
    `<dl><dt>標準報酬日額（平均÷30）</dt><dd>${yen(r.stdDaily)}</dd>` +
    `<dt>出産手当金の日額（×2/3）</dt><dd>${yen(r.daily)}${r.dailyPaid !== r.daily ? `（給与との差額 ${yen(r.dailyPaid)}）` : ""}</dd>` +
    `<dt>産前の期間</dt><dd>${r.preDays ? `${dayLabel(r.preStart)} 〜 ${dayLabel(r.preEnd)}（${fmt(r.preDays)} 日）` : r.leaveAfterBirth ? "なし（出産のあとに休み始めたため）" : "0 日（休み始める予定の日より早い出産のため）"}</dd>` +
    `<dt>産後の期間</dt><dd>${dayLabel(r.postStart)} 〜 ${dayLabel(r.postEnd)}（${fmt(r.postDays)} 日）</dd>` +
    `<dt>支給日数</dt><dd>${fmt(r.totalDays)} 日</dd>` +
    `<dt>総額の目安</dt><dd>約 ${yen(r.total)}</dd></dl>`;
  if (sal > r.daily * 2) html = `<p><strong>会社から出る給与は、1日あたりの額ですか。</strong>1か月分なら、30で割って入れてください。</p>` + html;
  if (r.late > 0 && r.preDays > 0) html += `<p class="note">予定日より ${fmt(r.late)} 日遅れたぶんも、産前の日数に入っています。</p>`;
  if (r.early > 0 && !r.leaveAfterBirth) {
    html += r.hasLeave
      ? `<p class="note">予定日より ${fmt(r.early)} 日早い出産です。産前は、出産日以前 ${r.preMax} 日のうち、休み始めた日から出産日までを数えています。</p>`
      : `<p class="note">予定日より ${fmt(r.early)} 日早い出産です。休み始めの日が空欄なので、${dayLabel(r.planned)}から休む予定だった前提で数えています。<strong>先に休んでいた人は、休み始めの日を入れてください。</strong>産前の日数が増えることがあります。</p>`;
  }
  html += `<p class="note"><strong>会社の健康保険などに本人が入っている人向けです。</strong>家族の扶養に入っている人、国民健康保険の人は、ふつう受け取れません。任意継続の間に新しく受け取り始めることもできません。退職した後も続けて受け取るには、退職日までに任意継続を除いて続けて1年以上加入し、退職日に受けられる状態で、その日に出勤していないことが必要です。</p>`;
  html += `<p class="note">目安です。協会けんぽの計算方法です。健保組合は異なることがあります。出産育児一時金（${fmt(r.lumpSum)} 円・1児あたり）は別の給付です。</p>`;
  setHTML("r-detail", html);
}

// 円の欄に万円のつもりの小さい数：前の組は答えを出さない、後の組は聞くだけ（区切りは当サイトの目安）
live(form, update, { avg: 10000 });
