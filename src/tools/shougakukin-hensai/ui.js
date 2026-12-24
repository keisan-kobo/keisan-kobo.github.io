import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { simulate, standardCount } from "./calc.js";

const form = $("#calc-form");
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};

function update() {
  const r = simulate({ principal: v("principal"), rate: v("rate"), count: v("count"), startYear: v("sy"), startMonth: v("sm"), grace: $("#grace").checked });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    setHTML("tbl-year", `<tr><td colspan="5">入力を確かめてください。</td></tr>`);
    return;
  }
  setText("r-main", fmt(r.payment));
  const std = standardCount(v("principal"));
  const differ =
    std && std !== r.count
      ? `<p class="note"><strong>この借入総額の算出表の回数は${std}回です。今は${r.count}回で計算しています。</strong>「借入総額から回数を入れる」を押すと、${std}回になります。第一種と第二種の両方を借りて、合計額で決まる回数を入れた人は、このままで合っています。</p>`
      : "";
  setHTML(
    "r-detail",
    (v("rate") === "" ? "<p><strong>年利が空欄なので、0%で計算しています。</strong></p>" : "") +
      `${differ}<dl><dt>総返済額</dt><dd>約 ${fmt(r.total)} 円</dd>` +
      `<dt>利息の合計</dt><dd>約 ${fmt(r.totalInterest)} 円${r.graceInterest > 0 ? `（うち返還開始までの分 約 ${fmt(r.graceInterest)} 円）` : ""}</dd>` +
      `<dt>完済の年月</dt><dd>${r.end.year}年${r.end.month}月（${r.count}回目）</dd>` +
      `<dt>最終回の額</dt><dd>約 ${fmt(r.last)} 円</dd></dl>` +
      `<p class="note">目安です。実際の額は返還の通知・スカラネット・パーソナル等で確認してください。</p>`
  );
  const n = (x) => `<td class="num">${fmt(x)}</td>`;
  setHTML("tbl-year", r.years.map((y) => `<tr><td>${y.year}年</td><td class="num">${y.count}</td>${n(y.payment)}${n(y.interest)}${n(y.balance)}</tr>`).join(""));
}

$("#auto-count").addEventListener("click", () => {
  const c = standardCount(num("principal"));
  if (c) {
    $("#count").value = c;
    update();
  }
});
// 円の欄に万円のつもりの小さい数：前の組は答えを出さない、後の組は聞くだけ（区切りは当サイトの目安）
live(form, update, { principal: 10000 });
