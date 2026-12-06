import { num, fmt, live, setText, setHTML, $ } from "/assets/common.js";
import { tsuushinhi, roundTo } from "./calc.js";

const form = $("#calc-form");
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const yenS = (n) => (n < 0 ? "−" : "") + fmt(roundTo(Math.abs(n), 0)) + " 円";
const sgn = (n) => (n > 0 ? "+" : n < 0 ? "−" : "") + fmt(roundTo(Math.abs(n), 0)) + " 円";

function update() {
  const r = tsuushinhi({
    nowMonthly: v("now-monthly"),
    newMonthly: v("new-monthly"),
    promoMonths: v("promo-months"),
    promoMonthly: v("promo-monthly"),
    oneTime: v("one-time"),
    bonus: v("bonus"),
    months: v("months"),
  });
  const tbody = $("#tbl-rows");
  if (!r.valid) {
    setText("r-title", "乗り換えの差額の目安");
    setText("r-main", "—");
    setText("r-main-unit", "");
    setHTML("r-detail", "");
    const p = document.createElement("p");
    p.textContent = r.reason;
    $("#r-detail").appendChild(p);
    tbody.innerHTML = "";
    return;
  }
  setText("r-title", `${r.months}か月で比べた、乗り換えの差額の目安`);
  if (r.diff > 0) {
    setText("r-main", fmt(roundTo(r.diff, 0)));
    setText("r-main-unit", "円 乗り換えたほうが安い");
  } else if (r.diff < 0) {
    setText("r-main", fmt(roundTo(-r.diff, 0)));
    setText("r-main-unit", "円 今のままのほうが安い");
  } else {
    setText("r-main", "0");
    setText("r-main-unit", "円 差なし");
  }
  let pay;
  if (r.paybackStatus === "none") pay = "回収する一時費用はありません（特典のほうが多いか、一時費用が0円）";
  else if (r.paybackStatus === "within") pay = `${r.paybackMonth} か月目で回収できる見込み`;
  else if (r.paybackStatus === "later") pay = `期間内には回収できません（${r.paybackMonth} か月目で回収の見込み）`;
  else pay = "期間内に回収できません（毎月の差が出ないか、乗り換え先のほうが高いため）";
  setHTML(
    "r-detail",
    `<dl><dt>今のプランの総額</dt><dd>${yenS(r.totalNow)}</dd>` +
      `<dt>乗り換え先の総額（一時費用・特典を含む）</dt><dd>${yenS(r.totalNew)}</dd>` +
      `<dt>差額（今 − 乗り換え先）</dt><dd>${sgn(r.diff)}</dd>` +
      `<dt>1か月あたりの差</dt><dd>${sgn(r.perMonth)}</dd>` +
      `<dt>特別料金のあとの毎月の差</dt><dd>${sgn(r.regularDiff)}</dd>` +
      `<dt>一時費用 − 特典</dt><dd>${yenS(r.upfront)}</dd>` +
      `<dt>回収できる月数</dt><dd>${pay}</dd></dl>` +
      `<p class="note">入力した金額だけで見た目安です。特典の受け取り条件や、月額に含まれない費用は確認してください。</p>`
  );
  tbody.innerHTML = r.rows
    .map(
      (x) =>
        `<tr><td>${x.month} か月</td><td class="num">${fmt(roundTo(x.totalNow, 0))}</td><td class="num">${fmt(roundTo(x.totalNew, 0))}</td><td class="num">${sgn(x.diff)}</td></tr>`
    )
    .join("");
}

live(form, update);
