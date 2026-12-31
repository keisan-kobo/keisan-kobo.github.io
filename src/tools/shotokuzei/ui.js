import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { estimate } from "./calc.js";

const form = $("#calc-form");
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const yen = (n) => fmt(n) + " 円";

function update() {
  const r = estimate({
    revenue: v("revenue"),
    social: v("social"),
    general: v("n-general"),
    specific: v("n-specific"),
    elderCohab: v("n-cohab"),
    elder: v("n-elder"),
    otherTax: v("other"),
  });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    setHTML("tbl", `<tr><td colspan="2">入力を確かめてください。</td></tr>`);
    return;
  }
  setText("r-main", fmt(r.totalBurden));
  const rate = r.revenue > 0 ? ((r.totalBurden / r.revenue) * 100).toFixed(1) : "0.0";
  // 所得が少ない人の住民税：均等割だけの人、市区町村で違う人、非課税の人
  const low =
    r.perCapitaState === "varies"
      ? `<p><strong>住民税の均等割（目安5,000円）は、市区町村で違います。</strong>所得${yen(r.income)}は、かからない所と、かかる所がある額です。上の合計には入れていません。お住まいの市区町村で確かめてください。</p>`
      : r.perCapitaState === "due" && r.shotokuwari === 0
        ? "<p>住民税は、所得割が0円で、均等割（目安5,000円）だけがかかる計算です。</p>"
        : "";
  const family = r.income <= 1360000 ? '<p class="note">配偶者や16歳未満の子を扶養している人、障害者・未成年・寡婦・ひとり親の人は、住民税がかからない所得の線が上がります（この計算には入っていません）。</p>' : "";
  setHTML(
    "r-detail",
    low +
    `<dl><dt>所得税（復興特別所得税込み）</dt><dd>約 ${yen(r.tax)}（税率${r.pct}%）</dd>` +
      `<dt>住民税（令和9年度。2026年の所得の分）</dt><dd>約 ${yen(r.residentTotal)}</dd>` +
      `<dt>手取りの目安</dt><dd>約 ${yen(r.takeHome)}（年収の ${rate}% が所得税・住民税）</dd></dl>` +
      `<p class="note">令和8年分の目安です。所得税は令和9年分も同じ額です。${r.socialIsEstimate ? "社会保険料は年収×15%の目安で計算しています。" : ""}</p>` +
      family
  );
  const row = (a, b, strong) => `<tr><td>${strong ? "<strong>" + a + "</strong>" : a}</td><td class="num">${b}</td></tr>`;
  setHTML(
    "tbl",
    row("給与の年収", fmt(r.revenue)) +
      row("給与所得控除", "− " + fmt(r.salaryDeduction)) +
      row("給与所得", fmt(r.income), true) +
      row("社会保険料" + (r.socialIsEstimate ? "（目安）" : ""), "− " + fmt(r.social)) +
      row("基礎控除（所得税）", "− " + fmt(r.basicTax)) +
      row("扶養控除（所得税）", "− " + fmt(r.depTax)) +
      row("その他の所得控除", "− " + fmt(r.otherTax)) +
      row("課税所得（所得税）", fmt(r.taxable), true) +
      row(`所得税（税率${r.pct}%の速算表）`, fmt(r.taxBase)) +
      row("復興特別所得税など（合計2.1%）", fmt(r.tax - r.taxBase)) +
      row("課税所得（住民税）", fmt(r.residentTaxable), true) +
      row("所得割（10%）", fmt(r.gross)) +
      row("調整控除（簡易）", "− " + fmt(r.adjust)) +
      row("均等割（目安）", fmt(r.perCapita)) +
      row("住民税の合計", fmt(r.residentTotal), true)
  );
}

// 円の欄に万円のつもりの小さい数：前の組は答えを出さない、後の組は聞くだけ（区切りは当サイトの目安）
live(form, update, { revenue: 10000 }, { social: 1000, other: 1000 });
