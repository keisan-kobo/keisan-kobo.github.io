import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { compare } from "./calc.js";

const form = $("#calc-form");
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const ymd = (o) => `${o.year}年${o.month}月`;

function update() {
  const r = compare({ principal: v("principal"), rate: v("rate"), count: v("count"), startYear: v("sy"), startMonth: v("sm"), afterCount: v("after"), prepay: v("prepay") });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  setText("r-main", fmt(r.shortenedCount));
  setHTML(
    "r-detail",
    `<dl><dt>返還回数</dt><dd>${r.count}回 → ${r.newCount}回</dd>` +
      `<dt>完済の年月</dt><dd>${ymd(r.baseEnd)} → ${ymd(r.newEnd)}</dd>` +
      `<dt>減る利息（繰上げなしとの差）</dt><dd>約 ${fmt(r.interestSaved)} 円</dd>` +
      `<dt>毎月の額（変わらない）</dt><dd>${fmt(r.payment)} 円（最終回 約 ${fmt(r.last)} 円）</dd>` +
      `<dt>繰上げ時点の残高</dt><dd>約 ${fmt(r.balanceAtPrepay)} 円 → 繰上げ後 約 ${fmt(r.balanceAfter)} 円（${ymd(r.prepayAt)}の返還後）</dd>` +
      `<dt>利息の合計</dt><dd>${fmt(r.baseInterest)} 円 → ${fmt(r.newInterest)} 円</dd></dl>` +
      `<p class="note">目安です。実際の額は返還の通知・スカラネット・パーソナル等で確認してください。</p>`
  );
}

live(form, update);
