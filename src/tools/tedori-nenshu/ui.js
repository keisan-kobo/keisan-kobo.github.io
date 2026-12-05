import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { estimateTedori } from "./calc.js";

const form = $("#calc-form");
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const yen = (n) => fmt(n) + " 円";

function update() {
  const r = estimateTedori({
    revenue: v("revenue"),
    bonus: v("bonus"),
    bonusCount: v("bonus-count"),
    age: v("age"),
    dependents: v("deps"),
    pref: $("#pref").value,
  });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    setHTML("tbl", `<tr><td colspan="2">入力を確かめてください。</td></tr>`);
    return;
  }
  setText("r-main", fmt(r.takeHome));
  setHTML(
    "r-detail",
    `<dl><dt>月の手取り（年収の手取り÷12）</dt><dd>約 ${yen(r.monthly)}</dd>` +
      `<dt>手取りの割合</dt><dd>額面の約 ${(r.ratio * 100).toFixed(1)}%</dd>` +
      `<dt>社会保険料・税の合計</dt><dd>約 ${yen(r.revenue - r.takeHome)}</dd></dl>` +
      `<p class="note">令和8年度の料率による目安です。標準報酬月額は ${fmt(r.std)} 円として計算しています。</p>`
  );
  const row = (a, b, strong) => `<tr><td>${strong ? "<strong>" + a + "</strong>" : a}</td><td class="num">${b}</td></tr>`;
  setHTML(
    "tbl",
    row("額面年収", fmt(r.revenue)) +
      row(`健康保険料（料率 ${r.healthRate.toFixed(2)}%の半分${r.careApplies ? "・介護込み" : ""}）`, "− " + fmt(r.health)) +
      row("厚生年金保険料（18.3%の半分）", "− " + fmt(r.pension)) +
      row("雇用保険料（0.5%）", "− " + fmt(r.employment)) +
      row("社会保険料の合計", "− " + fmt(r.social), true) +
      row("所得税（復興特別所得税込み）", "− " + fmt(r.incomeTax)) +
      row("住民税", "− " + fmt(r.residentTax)) +
      row("手取り年収", fmt(r.takeHome), true)
  );
}

live(form, update);
