import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { simulate } from "./calc.js";

const form = $("#calc-form");
const radio = (name) => document.querySelector(`input[name="${name}"]:checked`).value;
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const MONTH_LIMIT = 600; // 月次表の表示行数の上限（長い期間でも重くしない）

function update() {
  const method = radio("method");
  const r = simulate({ principal: v("principal"), rate: v("rate"), term: v("term"), unit: radio("unit"), method });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    setHTML("tbl-year", `<tr><td colspan="5">入力を確かめてください。</td></tr>`);
    setHTML("tbl-month", "");
    setText("month-note", "");
    return;
  }
  const eq = r.method === "equal";
  setText("r-title", eq ? "毎月の返済額（目安）" : "初回の返済額（目安。毎月少しずつ減ります）");
  setText("r-main", fmt(r.first));
  const years = Math.floor(r.months / 12);
  const rem = r.months % 12;
  const termText = (years ? years + "年" : "") + (rem ? rem + "か月" : "") + `（${r.months}回）`;
  setHTML(
    "r-detail",
    (v("rate") === "" ? "<p><strong>年利が空欄なので、0%で計算しています。</strong></p>" : "") +
      `<dl>` +
      (eq ? "" : `<dt>最終回の返済額</dt><dd>約 ${fmt(r.last)} 円</dd>`) +
      `<dt>総返済額</dt><dd>約 ${fmt(r.total)} 円</dd>` +
      `<dt>利息の合計</dt><dd>約 ${fmt(r.totalInterest)} 円（借入額の ${((r.totalInterest / r.principal) * 100).toFixed(1)}%）</dd>` +
      `<dt>返済期間</dt><dd>${termText}</dd></dl>` +
      `<p class="note">端数処理は金融機関で異なるため、実際の額とは数円〜数十円ずれることがあります。</p><p>手数料・保証料・保険料は入っていません。金利が変わるローンは返済額も変わります。年利は契約の「実質年率」を入れてください（アドオン金利は使えません）。</p>`
  );
  const n = (x) => `<td class="num">${fmt(x)}</td>`;
  setHTML("tbl-year", r.years.map((y) => `<tr><td>${y.year}年目</td>${n(y.payment)}${n(y.principal)}${n(y.interest)}${n(y.balance)}</tr>`).join(""));
  setHTML(
    "tbl-month",
    r.schedule.slice(0, MONTH_LIMIT).map((m) => `<tr><td>${m.month}</td>${n(m.payment)}${n(m.principal)}${n(m.interest)}${n(m.balance)}</tr>`).join("")
  );
  setText("month-note", r.schedule.length > MONTH_LIMIT ? `${MONTH_LIMIT}回目までを表示しています。` : "");
}

// 円の欄に万円のつもりの小さい数：前の組は答えを出さない、後の組は聞くだけ（区切りは当サイトの目安）
live(form, update, { principal: 10000 });
