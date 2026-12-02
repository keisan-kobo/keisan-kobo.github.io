import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { dojinProfit } from "./calc.js";

const form = $("#calc-form");
const val = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};

function update() {
  const pm = form.querySelector('input[name="pm"]:checked').value;
  setText("print-label", pm === "unit" ? "印刷費（1部あたり）" : "印刷費（総額）");
  const r = dojinProfit({
    copies: val("copies"),
    printMode: pm,
    printAmount: val("print"),
    expenses: [val("e0"), val("e1"), val("e2"), val("e3")],
    price: val("price"),
    soldHand: val("hand"),
    soldBooth: val("booth"),
  });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  setText("r-title", r.profit >= 0 ? "利益の目安" : "赤字の目安");
  setText("r-main", fmt(r.profit));
  const be =
    r.breakEven === null
      ? "手取りが 0 以下のため、何部売っても回収できません"
      : `${fmt(r.breakEven)} 部${r.breakEvenOver ? "（刷った部数を超えています）" : ""}`;
  setHTML(
    "r-detail",
    `<dl><dt>頒布数</dt><dd>${fmt(r.sold)} 部（売れ残り ${fmt(r.unsold)} 部）</dd>` +
      `<dt>売上</dt><dd>${fmt(r.sales)} 円</dd>` +
      `<dt>BOOTH 手数料</dt><dd>${fmt(r.feeTotal)} 円（1件 ${fmt(r.boothFeePerSale)} 円）</dd>` +
      `<dt>費用</dt><dd>${fmt(r.cost)} 円（印刷 ${fmt(r.printTotal)} ＋ 経費 ${fmt(r.other)}）</dd>` +
      `<dt>1部あたり原価</dt><dd>${fmt(r.costPerCopy, 1)} 円</dd>` +
      `<dt>損益分岐部数</dt><dd>${be}</dd></dl>` +
      `<p class="note">売れ残りの印刷費も費用に含めた目安です。BOOTH 手数料は通販の部数だけに掛けています。</p>`
  );
}

live(form, update);
