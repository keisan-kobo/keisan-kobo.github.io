import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { compare } from "./calc.js";

const DEDUCTION_MONTHS = 156; // 住宅ローン控除は長くて13年
const form = $("#calc-form");
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const ym = (m) => (m >= 12 ? Math.floor(m / 12) + "年" : "") + (m % 12 ? (m % 12) + "か月" : m < 12 ? "0か月" : "");

function update() {
  const r = compare({ principal: v("principal"), years: v("years"), rate: v("rate"), afterYears: v("ay"), afterMonths: v("am"), prepay: v("prepay"), fee: v("fee") });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    setHTML("r-table", "");
    return;
  }
  setText("r-main", fmt(r.payment));
  setHTML(
    "r-detail",
    `<dl><dt>繰上げ時点の残高</dt><dd>約 ${fmt(r.balanceAtPrepay)} 円 → 繰上げ後 約 ${fmt(r.balanceAfter)} 円</dd>` +
      `<dt>繰上げをしない場合の利息の合計</dt><dd>約 ${fmt(r.none.totalInterest)} 円</dd></dl>`
  );
  const s = r.shorten;
  const d = r.reduce;
  const showFee = r.fee > 0;
  const row = (label, a, b) => `<tr><th scope="row">${label}</th><td class="num">${a}</td><td class="num">${b}</td></tr>`;
  const rows = [
    row("毎月の返済額", `${fmt(s.payment)} 円（変わらない）`, `${fmt(d.payment)} 円（${fmt(d.paymentDown)} 円減）`),
    row("返済期間", `${ym(s.months)}（${ym(s.shortenedMonths)}短縮）`, `${ym(d.months)}（変わらない）`),
    row("最終回の返済額", `${fmt(s.last)} 円`, `${fmt(d.last)} 円`),
    row("利息の合計", `${fmt(s.totalInterest)} 円`, `${fmt(d.totalInterest)} 円`),
    row("減る利息（繰上げなしとの差）", `${fmt(s.interestSaved)} 円`, `${fmt(d.interestSaved)} 円`),
  ];
  if (showFee) rows.push(row("手数料を引いた差", `${fmt(s.interestSavedAfterFee)} 円`, `${fmt(d.interestSavedAfterFee)} 円`));
  rows.push(row("総支払額（繰上げ額を含む。手数料は別）", `${fmt(s.total)} 円`, `${fmt(d.total)} 円`));
  setHTML(
    "r-table",
    `<h2>2つの方式の比較（試算・目安）</h2><div class="table-wrap"><table><thead><tr><th></th><th class="num">期間短縮型</th><th class="num">返済額軽減型</th></tr></thead><tbody>${rows.join("")}</tbody></table></div>` +
      (r.prepayMonth < DEDUCTION_MONTHS
        ? `<p class="note"><strong>住宅ローン控除を受けている人へ：</strong>繰上げで年末の残高が減ると、控除も減ることがあります。最初の返済から最後の返済までが10年未満になると、控除は受けられなくなります。上の「減る利息」からは、この分を引いていません。</p>`
        : "") +
      `<p class="small">実際の額は金融機関の返済予定表で確認してください。繰上げは ${ym(r.prepayMonth)}後（${r.prepayMonth}回返済後）に ${fmt(r.prepay)} 円として計算しています。</p>`
  );
}

// 円の欄に万円のつもりの小さい数：前の組は答えを出さない、後の組は聞くだけ（区切りは当サイトの目安）
live(form, update, { principal: 10000 }, { prepay: 1000 });
