import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { compare } from "./calc.js";

const form = $("#calc-form");
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const yen = (n) => fmt(n) + " 円";

function update() {
  const r = compare({ income: v("income"), other: v("other"), kind: $("#kind").value });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    setHTML("tbl", `<tr><td colspan="6">入力を確かめてください。</td></tr>`);
    return;
  }
  const c = r.chosen;
  setText("r-main", fmt(c.saving));
  setHTML(
    "r-detail",
    `<dl><dt>${escapeHTML(c.name)}</dt><dd>実際に引ける額 ${yen(c.deduction)}</dd>` +
      `<dt>所得税の差</dt><dd>約 ${yen(c.savingIncomeTax)}</dd>` +
      `<dt>住民税（所得割）の差</dt><dd>約 ${yen(c.savingResident)}</dd></dl>` +
      `<p class="note">${r.loss ? "事業所得が黒字でないため、青色申告特別控除は引けません。" : "令和8年分の目安です。国民健康保険料・均等割・調整控除は含みません。"}</p>`
  );
  setHTML(
    "tbl",
    r.rows
      .map(
        (x) =>
          `<tr${x.kind === r.kind ? ' style="font-weight:bold"' : ""}><td>${escapeHTML(x.name)}</td><td class="num">${fmt(x.deduction)}</td><td class="num">${fmt(x.taxable)}</td><td class="num">${fmt(x.incomeTax)}</td><td class="num">${fmt(x.resident)}</td><td class="num">${x.kind === "white" ? "—" : fmt(x.saving)}</td></tr>`
      )
      .join("")
  );
}

// 円の欄に万円のつもりの小さい数：前の組は答えを出さない、後の組は聞くだけ（区切りは当サイトの目安）
live(form, update, {}, { income: 3000, other: 1000 });
