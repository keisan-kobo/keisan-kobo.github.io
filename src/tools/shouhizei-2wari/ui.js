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
  const best = r.methods.find((m) => m.key === r.cheapest);
  setText("r-main", fmt(best.total));
  const warn = r.warnings.map((w) => `<p class="note">${escapeHTML(w)}</p>`).join("");
  setHTML(
    "r-detail",
    `<dl><dt>いちばん少ない方法</dt><dd>${escapeHTML(best.name)}</dd>` +
      `<dt>内訳</dt><dd>国税 ${yen(best.national)} ＋ 地方消費税 ${yen(best.local)}</dd></dl>${warn}` +
      `<p class="note">使える条件を満たす方法の中から選んでください。目安です。</p>`
  );
  setHTML(
    "tbl",
    r.methods
      .map(
        (m) =>
          `<tr${m.key === r.cheapest ? ' style="font-weight:bold"' : ""}><td>${escapeHTML(m.name)}${m.key === r.cheapest ? "（最少）" : ""}</td><td class="num">${fmt(m.national)}</td><td class="num">${fmt(m.local)}</td><td class="num">${fmt(m.total)}</td></tr>`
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

live(form, update);
