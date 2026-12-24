import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { foodTaxCut, roundTo } from "./calc.js";

const form = $("#calc-form");
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const yen = (n) => `約 ${fmt(roundTo(n))} 円`;

function update() {
  const r = foodTaxCut({ food: v("food"), drink: v("drink"), eatOut: v("eatout") });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  setText("r-main", fmt(roundTo(r.month)));
  setHTML(
    "r-detail",
    `<dl><dt>1年で減る消費税</dt><dd>${yen(r.year)}</dd>` +
      `<dt>2年間で減る消費税</dt><dd>${yen(r.total)}</dd>` +
      `<dt>食費全体に対する割合</dt><dd>約 ${fmt(roundTo(r.ratio * 100, 1), 1)}%</dd>` +
      `<dt>1%になる分（今の税込額）</dt><dd>${fmt(roundTo(r.target))} 円</dd>` +
      `<dt>10%のままの分（酒・外食）</dt><dd>${fmt(roundTo(r.other))} 円</dd></dl>` +
      `<p class="note">本体の値段と買う量が変わらないときの、計算上の額です。店の値段は店が決めるため、この額だけ下がるとは限りません。</p>`
  );
}

// 円の欄に万円のつもりの小さい数：前の組は答えを出さない、後の組は聞くだけ（区切りは当サイトの目安）
live(form, update, {}, { food: 100 });
