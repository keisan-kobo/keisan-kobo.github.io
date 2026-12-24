import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { simulate, WORK_TYPES, MIN_MONTHLY, SPOUSE_NOTE } from "./calc.js";

const form = $("#calc-form");
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const yen = (n) => fmt(n) + " 円";
const mode = () => form.querySelector('input[name="mode"]:checked').value;

function update() {
  const type = $("#type").value;
  const w = WORK_TYPES[type];
  const m = mode();
  $("#other-field").hidden = !w.needs;
  if (w.needs) $("#other-label").textContent = w.needs;
  $("#social").placeholder = type === "spouse" ? "空欄＝0円" : "空欄＝年収×15%の目安";
  $("#social-hint").hidden = type !== "spouse";
  $("#mode-salary").hidden = m !== "salary";
  $("#mode-taxable").hidden = m !== "taxable";
  const r = simulate({
    type,
    other: v("other"),
    monthly: v("monthly"),
    mode: m,
    revenue: v("revenue"),
    social: v("social"),
    otherDeduct: v("other-deduct"),
    taxable: v("taxable"),
    residentTaxable: v("res-taxable"),
    years: v("years"),
  });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    setHTML("tbl", `<tr><td colspan="2">入力を確かめてください。</td></tr>`);
    setText("r-limit", r.limit === undefined ? "—" : fmt(r.limit));
    return;
  }
  setText("r-limit", fmt(r.limit));
  // 5,000円に届かない掛金では加入できないので、節税額を出さない
  if (r.belowMin) {
    setText("r-main", "—");
    setHTML(
      "r-detail",
      r.limit < MIN_MONTHLY
        ? `<p>この条件の掛金の枠は ${yen(r.limit)} です。月の掛金は ${fmt(MIN_MONTHLY)} 円以上なので、iDeCo には加入できません。</p>`
        : `<p>月の掛金は ${fmt(MIN_MONTHLY)} 円以上で入れてください（それ未満の額では加入できません）。</p>`
    );
    setHTML("tbl", `<tr><td colspan="2">入力を確かめてください。</td></tr>`);
    return;
  }
  setText("r-main", fmt(r.annualSaving));
  let warn = "";
  if (type === "spouse") warn += `<p class="note">${escapeHTML(SPOUSE_NOTE)}</p>`;
  if (type === "self")
    warn += `<p class="note"><strong>国民年金の保険料を免除されている人（一部免除も）は、原則、加入できません。</strong>障害基礎年金を受けている人や、産前産後・育児の期間の免除なら加入できます。学生納付特例・納付猶予の人は、申し込む前に金融機関に確かめてください。</p>`;
  if (r.over) warn += `<p class="note">入力した掛金は上限を超えるため、上限の ${yen(r.monthlyUsed)} で計算しています。</p>`;
  if (r.notUnit) warn += `<p class="note">掛金は 1,000 円単位で設定します（例：23,000 円）。入力した額のままで計算しています。</p>`;
  if (r.limit === 0) warn += `<p class="note">この条件では iDeCo の掛金の枠がありません（上限が 0 円）。</p>`;
  setHTML(
    "r-detail",
    `<dl><dt>この働き方の掛金の上限（月額）</dt><dd>${yen(r.limit)}（${escapeHTML(w.sub)}）</dd>` +
      `<dt>年間の所得控除額</dt><dd>${yen(r.annual)}（月 ${fmt(r.monthlyUsed)} 円 × 12）</dd>` +
      `<dt>所得税（復興特別所得税込み）</dt><dd>約 ${yen(r.taxSaving)} 減る（税率 ${r.pct}%）</dd>` +
      `<dt>住民税</dt><dd>約 ${yen(r.resSaving)} 減る（10%）</dd>` +
      (r.years > 0
        ? `<dt>${r.years} 年続けた累計</dt><dd>掛金 ${yen(r.totalContribution)} に対し、節税額の合計 約 ${yen(r.totalSaving)}（毎年同じ条件と仮定）</dd>`
        : "") +
      `</dl>${warn}<p class="note">目安です。受け取るときの税金（退職所得控除・公的年金等控除）は含みません。${r.socialIsEstimate ? "社会保険料は年収×15%の目安です。" : ""}</p>`
  );
  const row = (a, b, strong) => `<tr><td>${strong ? "<strong>" + a + "</strong>" : a}</td><td class="num">${b}</td></tr>`;
  setHTML(
    "tbl",
    row("課税所得（所得税）iDeCo なし", fmt(r.taxableBefore)) +
      row("課税所得（所得税）iDeCo あり", fmt(r.taxableAfter)) +
      row("課税所得（住民税）iDeCo なし", fmt(r.residentBefore)) +
      row("課税所得（住民税）iDeCo あり", fmt(r.residentAfter)) +
      row("所得税の減る額", fmt(r.taxSaving)) +
      row("住民税の減る額", fmt(r.resSaving)) +
      row("1年あたりの節税額", fmt(r.annualSaving), true)
  );
}

// 円の欄に万円のつもりの小さい数：前の組は答えを出さない、後の組は聞くだけ（区切りは当サイトの目安）
live(form, update, { revenue: 10000 }, { social: 1000, "other-deduct": 1000, taxable: 3000, "res-taxable": 3000 });
