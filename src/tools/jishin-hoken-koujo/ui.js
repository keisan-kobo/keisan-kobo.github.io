import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { estimateQuake } from "./calc.js";

const form = $("#calc-form");
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const yen = (n) => fmt(n) + " 円";

function update() {
  const r = estimateQuake({ quake: v("quake"), long: v("long"), revenue: v("rev"), taxable: v("taxable") });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    setHTML("tbl", `<tr><td colspan="3">入力を確かめてください。</td></tr>`);
    return;
  }
  setText("r-main", fmt(r.tax));
  let html = `<dl><dt>住民税</dt><dd>地震保険料は最高25,000円までです。計算方法はお住まいの市区町村の案内で確認してください</dd>`;
  if (r.saving) {
    html += `<dt>所得税の節税額の目安</dt><dd>約 ${yen(r.saving.incomeTaxSaving)}（所得税のみ。復興特別所得税込み）</dd>`;
  }
  html += `</dl>`;
  if (r.taxCapped) html += `<p class="note">所得税は合計5万円が上限のため、区分の合計（${yen(r.sumTax)}）より小さくなっています。</p>`;
  if (!r.saving) html += `<p class="note">節税額を出すには、給与の年収か課税所得を入れてください。</p>`;
  if (r.both) html += `<p class="note"><strong>2つが同じ契約なら、足せません。</strong>控除が大きい方だけ（この額なら ${yen(r.oneSide)}）になります。その場合は、大きい方だけを入れてください。</p>`;
  setHTML("r-detail", html);
  const row = (a, p, b, strong) => `<tr><td>${strong ? "<strong>" + a + "</strong>" : a}</td><td class="num">${p === null ? "" : fmt(p)}</td><td class="num">${fmt(b)}</td></tr>`;
  setHTML(
    "tbl",
    row("地震保険料", r.quake.paid, r.quake.tax) +
      row("旧長期損害保険料", r.long.paid, r.long.tax) +
      row("合計", null, r.sumTax) +
      row("控除額（上限適用後）", null, r.tax, true)
  );
}

// 円の欄に万円のつもりの小さい数：前の組は答えを出さない、後の組は聞くだけ（区切りは当サイトの目安）
live(form, update, { rev: 10000 }, { taxable: 3000 });
