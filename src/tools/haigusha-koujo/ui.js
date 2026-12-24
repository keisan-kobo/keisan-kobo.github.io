import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { estimateSpouse } from "./calc.js";

const form = $("#calc-form");
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const yen = (n) => fmt(n) + " 円";
const KIND = { koujo: "配偶者控除", tokubetsu: "配偶者特別控除", none: "控除なし" };

function update() {
  const r = estimateSpouse({
    selfBasis: $("#self-basis").value,
    self: v("self"),
    spouseBasis: $("#sp-basis").value,
    spouse: v("sp"),
    elder: $("#elder").value === "1",
    taxable: v("taxable"),
  });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  setText("r-title", r.kind === "none" ? "控除は受けられません（所得税の控除額）" : `${KIND[r.kind]}の額（所得税）`);
  setText("r-main", fmt(r.tax));
  let html = `<dl><dt>本人の合計所得金額</dt><dd>${yen(r.selfIncome)}</dd><dt>配偶者の合計所得金額</dt><dd>${yen(r.spouseIncome)}</dd>`;
  if (r.kind === "none") {
    html += `<dt>結果</dt><dd>${r.reason === "self" ? "本人の合計所得が1,000万円を超えるため、控除は受けられません" : "配偶者の合計所得が133万円を超えるため、控除は受けられません"}</dd></dl>`;
  } else {
    html += `<dt>住民税（令和9年度分）</dt><dd>配偶者の所得要件は62万円以下に変わる予定です。控除額はお住まいの市区町村の案内で確認してください</dd>`;
    if (r.saving) {
      html +=
        `<dt>所得税の節税額の目安</dt><dd>約 ${yen(r.saving.incomeTaxSaving)}（所得税のみ。復興特別所得税込み）</dd></dl>` +
        `<p class="note">${r.taxableIsEstimate ? "課税所得は年収から目安で見積もっています（社会保険料＝年収×15%）。" : "入力した課税所得で計算しています。"}</p>`;
    } else {
      html += `</dl><p class="note">節税額を出すには、本人の課税所得か、給与の年収を入れてください。</p>`;
    }
  }
  html += `<p class="note">令和8年分の所得税の目安です。</p>`;
  setHTML("r-detail", html);
}

// 円の欄に万円のつもりの小さい数：前の組は答えを出さない、後の組は聞くだけ（区切りは当サイトの目安）
live(form, update, { self: 10000 }, { sp: 3000, taxable: 3000 });
