import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { simulateChange } from "./calc.js";

const form = $("#calc-form");
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const sign = (n) => (n > 0 ? "＋" : n < 0 ? "−" : "") + fmt(Math.abs(n));
const ym = (m) => (m >= 12 ? Math.floor(m / 12) + "年" : "") + (m % 12 ? (m % 12) + "か月" : "");

function update() {
  const r = simulateChange({ principal: v("principal"), years: v("years"), rate0: v("rate0"), changeYears: v("changeYears"), rate1: v("rate1") });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  setText("r-main", fmt(r.after));
  const note = r.over125
    ? `<p class="note">変更後の額は変更前の ${(r.ratio * 100).toFixed(2)}% です。「5年ごとの見直し・1.25倍が限度」のルールがあるローンでは、見直しの返済額は約 ${fmt(r.cap125)} 円までに抑えられ、抑えられた分は元金の返済に回らず、残高の減りが遅くなります。利息が返済額を超える場合は、超えた分が未払利息として繰り延べられます（このツールは反映していません）。</p>`
    : "";
  setHTML(
    "r-detail",
    `<dl>` +
      `<dt>変更前の毎月の返済額</dt><dd>約 ${fmt(r.before)} 円（${ym(r.changeMonth)}間）</dd>` +
      `<dt>変更後の毎月の返済額</dt><dd>約 ${fmt(r.after)} 円（残り ${ym(r.remainMonths)}）</dd>` +
      `<dt>毎月の差</dt><dd>${sign(r.diffMonth)} 円（年に ${sign(r.diffYear)} 円）</dd>` +
      `<dt>変更時点の残高</dt><dd>約 ${fmt(r.balanceAtChange)} 円</dd>` +
      `<dt>総返済額（金利が変わらない場合）</dt><dd>約 ${fmt(r.base.total)} 円（利息 約 ${fmt(r.base.totalInterest)} 円）</dd>` +
      `<dt>総返済額（金利が変わる場合）</dt><dd>約 ${fmt(r.changed.total)} 円（利息 約 ${fmt(r.changed.totalInterest)} 円）</dd>` +
      `<dt>利息の差</dt><dd>${sign(r.diffInterest)} 円</dd></dl>` +
      (r.changeMonth < 60 ? `<p class="note">変動金利では、返済額の見直しは5年ごとのローンが一般的です。その場合、返済額が変わる時期は、金利が変わる時期より遅くなります（このツールは、金利が変わった月から計算し直しています）。</p>` : "") +
      note +
      `<p class="note">試算・目安です。実際の返済額は金融機関の返済予定表で確認してください。</p>`
  );
}

// 円の欄に万円のつもりの小さい数：前の組は答えを出さない、後の組は聞くだけ（区切りは当サイトの目安）
live(form, update, { principal: 10000 });
