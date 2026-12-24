import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { estimate } from "./calc.js";

const form = $("#calc-form");
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const yen = (n) => fmt(n) + " 円";

function update() {
  const r = estimate({ income: v("income"), special: v("special"), cls: $("#cls").value, months: v("months") });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    setHTML("tbl", `<tr><td>入力を確かめてください。</td></tr>`);
    return;
  }
  setText("r-main", fmt(r.tax));
  setHTML(
    "r-detail",
    `<dl><dt>課税される所得</dt><dd>${yen(r.taxable)}</dd><dt>税率</dt><dd>${r.rate}%</dd></dl>` +
      `<p class="note">${r.taxFree ? "事業主控除以下のため、この計算では課税されません。" : "年2回に分けて納めます（東京都は8月・11月）。"}目安です。</p>` +
      `<p class="note">法律で決まった業種に当たらない仕事（文筆業など）には、かかりません。当てはまるかは、都道府県税事務所で確かめてください。</p>`
  );
  const row = (a, b, strong) => `<tr><td>${strong ? "<strong>" + a + "</strong>" : a}</td><td class="num">${b}</td></tr>`;
  setHTML(
    "tbl",
    row("事業所得（青色申告特別控除の後）", fmt(r.income)) +
      row("＋ 青色申告特別控除額（足し戻し）", fmt(r.special)) +
      row("青色申告特別控除前の所得", fmt(r.before), true) +
      row(`− 事業主控除（営業${r.months}か月）`, fmt(r.deduction)) +
      row("課税される所得（千円未満切り捨て）", fmt(r.taxable), true) +
      row(`税額（税率${r.rate}%、百円未満切り捨て）`, fmt(r.tax), true)
  );
}

// 円の欄に万円のつもりの小さい数：前の組は答えを出さない、後の組は聞くだけ（区切りは当サイトの目安）
live(form, update, {}, { income: 3000, special: 1000 });
