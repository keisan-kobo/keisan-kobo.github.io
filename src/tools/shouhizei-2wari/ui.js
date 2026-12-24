import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { compare } from "./calc.js";

const form = $("#calc-form");
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const yen = (n) => fmt(n) + " 円";

function update() {
  const r = compare({
    sales: v("sales"),
    salesBasis: $("#sales-basis").value,
    purchases: v("purchases"),
    purchasesBasis: $("#purchases-basis").value,
    type: Number($("#type").value),
    year: $("#year").value,
  });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    setHTML("tbl", `<tr><td colspan="4">入力を確かめてください。</td></tr>`);
    setHTML("tbl2", "");
    return;
  }
  const best = r.methods.filter((m) => r.cheapest.includes(m.key));
  const is = (m) => r.cheapest.includes(m.key);
  setText("r-main", fmt(r.min));
  const warn = r.warnings.map((w) => `<p class="note">${escapeHTML(w)}</p>`).join("");
  setHTML(
    "r-detail",
    `<dl><dt>この額になる方法</dt><dd>${best.map((m) => escapeHTML(m.name)).join("<br>")}${best.length > 1 ? "<br>（同じ額）" : ""}</dd>` +
      `<dt>内訳</dt><dd>国税 ${yen(best[0].national)} ＋ 地方消費税 ${yen(best[0].local)}</dd></dl>${r.min < 0 ? `<p class="note">マイナスは、還付の見込み額です。</p>` : ""}${warn}` +
      `<p class="note">計算上の比較です。条件や届出によって使えない方法もあります。どの方法にするかは、税務署か税理士に確かめて決めてください。</p>`
  );
  setHTML(
    "tbl",
    r.methods
      .map(
        (m) =>
          `<tr${is(m) ? ' style="font-weight:bold"' : ""}><td>${escapeHTML(m.name)}${is(m) ? "（最少）" : ""}</td><td class="num">${fmt(m.national)}</td><td class="num">${fmt(m.local)}</td><td class="num">${fmt(m.total)}</td></tr>`
      )
      .join("")
  );
  const row = (a, b) => `<tr><td>${a}</td><td class="num">${b}</td></tr>`;
  setHTML(
    "tbl2",
    row("課税売上（税抜）", fmt(r.salesExcl)) +
      row("課税標準額（千円未満切り捨て）", fmt(r.standard)) +
      row("売上税額（国税 7.8%）", fmt(r.salesTax)) +
      row("仕入税額（国税 7.8%）", fmt(r.purchTax)) +
      row("簡易課税の事業区分", escapeHTML(r.typeName))
  );
}

// 円の欄に万円のつもりの小さい数：前の組は答えを出さない、後の組は聞くだけ（区切りは当サイトの目安）
live(form, update, { sales: 10000 }, { purchases: 1000 });
