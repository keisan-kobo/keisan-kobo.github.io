import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { near } from "/assets/near.js";
import { kadenKaikae, roundTo } from "./calc.js";

const form = $("#calc-form");
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const yenS = (n) => (n < 0 ? "−" : "") + fmt(roundTo(Math.abs(n), 0)) + " 円";

function update() {
  const kind = $("#kind").value;
  setText("r-title", `${kind}の買い替え：元が取れる年数の目安`);
  const r = kadenKaikae({ oldKwh: v("old-kwh"), newKwh: v("new-kwh"), price: v("price"), tariff: v("tariff") });
  // 10年の差額で得になるときだけ、選んだ家電を出す
  const shop = { 冷蔵庫: "冷蔵庫 省エネ", エアコン: "エアコン 省エネ" }[kind];
  near(r.valid && r.saves && r.netOverYears > 0 && shop ? { links: [{ label: kind, q: shop }] } : null);
  if (!r.valid) {
    setText("r-main", "—");
    setText("r-main-unit", "年");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  if (r.saves && r.paybackYears > 100) {
    setText("r-main", "100年以上");
    setText("r-main-unit", "");
  } else if (r.saves) {
    setText("r-main", r.free ? "0" : fmt(roundTo(r.paybackYears, 1), 1));
    setText("r-main-unit", `年（約 ${fmt(Math.round(r.paybackMonths))} か月）`);
  } else {
    setText("r-main", "元は取れません");
    setText("r-main-unit", "");
  }
  setHTML(
    "r-detail",
    `<dl><dt>今の電気代（年）</dt><dd>${yenS(r.oldCost)}</dd>` +
      `<dt>新しい電気代（年）</dt><dd>${yenS(r.newCost)}</dd>` +
      `<dt>年間の電気代の差</dt><dd>${yenS(r.annualSaving)}（${fmt(roundTo(r.diffKwh, 1), 1)} kWh）</dd>` +
      `<dt>10年の電気代の差</dt><dd>${yenS(r.savingOverYears)}</dd>` +
      `<dt>10年の差額（購入費を引く）</dt><dd>${yenS(r.netOverYears)}</dd></dl>` +
      `<p class="note">${r.saves ? "電気代の差だけで見た目安です。" : (r.diffKwh <= 0 ? "新しい家電のほうが年間消費電力量が同じか多いため、" : "この条件では電気代の差が出ないため、") + "電気代の差では元は取れません。"}冷蔵庫は測定方法の新旧で表示値が変わっているため、下の注意点も確認してください。</p>`
  );
}

// 円の欄に万円のつもりの小さい数：前の組は答えを出さない、後の組は聞くだけ（区切りは当サイトの目安）
live(form, update, {}, { price: 500 });
