import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { calc } from "./calc.js";

const form = $("#calc-form");
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const yen = (n) => fmt(n) + " 円";

const sel = $("#month");
sel.innerHTML = Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}">${i + 1}月</option>`).join("");
sel.value = String(new Date().getMonth() + 1);

function update() {
  const r = calc({
    thisT: v("thisT"),
    thisG: v("thisG"),
    prevT: v("prevT"),
    prevG: v("prevG"),
    soldPrevT: v("soldPrevT"),
    soldPrevG: v("soldPrevG"),
    soldThisT: v("soldThisT"),
    soldThisG: v("soldThisG"),
    month: sel.value,
  });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", `<p class="note">${escapeHTML(r.reason)}</p>`);
    setHTML("tbl", `<tr><td colspan="4">入力を確かめてください。</td></tr>`);
    setText("tbl-note", "");
    return;
  }
  setText("r-main", fmt(r.canTotal));
  const warn = r.warnings.map((w) => `<p class="note">${escapeHTML(w)}</p>`).join("");
  setHTML(
    "r-detail",
    `<dl><dt>毎月いくらなら今年の枠を使い切るか</dt><dd>合計 ${yen(r.monthlyTotal)}（つみたて ${yen(r.monthlyT)}、成長 ${yen(r.monthlyG)}${r.canT + r.canG > r.canTotal ? "。どちらで使っても合計はこの額まで" : ""}。今月を含む残り ${r.monthsLeft} か月）</dd>` +
      `<dt>生涯の残り（全体）</dt><dd>${yen(r.lifeRem)}（簿価残高 ${yen(r.balTotal)}）</dd>` +
      `<dt>生涯の残り（成長投資枠）</dt><dd>${yen(r.lifeRemG)}</dd>` +
      `<dt>売却分の復活</dt><dd>${r.restoreNext > 0 ? `今年売却した簿価 ${yen(r.restoreNext)} が、翌年以降に復活（翌年の生涯の残りは ${yen(r.nextLifeRem)}、うち成長 ${yen(r.nextLifeRemG)} の目安）` : "今年の売却分はありません（売却すると、翌年以降に簿価の分だけ復活します）"}</dd></dl>` +
      warn +
      `<p class="note">目安です。投資助言ではありません。実際の残りは金融機関の画面で確認してください。</p>`
  );
  // 生涯の残りで頭打ちのとき、つみたてと成長を足しても合計と合わない
  setText("tbl-note", r.canT + r.canG > r.canTotal ? `生涯の残りで頭打ちです。つみたてと成長のどちらで使っても、合計は ${yen(r.canTotal)} までです。` : "");
  const row = (a, t, g, s, strong) => {
    const b = (x) => (strong ? `<strong>${x}</strong>` : x);
    return `<tr><td>${b(a)}</td><td class="num">${b(t)}</td><td class="num">${b(g)}</td><td class="num">${b(s)}</td></tr>`;
  };
  setHTML(
    "tbl",
    row("今年の残り（年間枠）", fmt(r.annualRemT), fmt(r.annualRemG), fmt(r.annualRemTotal)) +
      row("簿価残高（今年の買付を含む）", fmt(r.balT), fmt(r.balG), fmt(r.balTotal)) +
      row("生涯の残り", "—", fmt(r.lifeRemG), fmt(r.lifeRem)) +
      row("翌年の生涯の残り（売却分の復活後）", "—", fmt(r.nextLifeRemG), fmt(r.nextLifeRem)) +
      row("今年あと投資できる額", fmt(r.canT), fmt(r.canG), fmt(r.canTotal), true) +
      row("毎月の額", fmt(r.monthlyT), fmt(r.monthlyG), fmt(r.monthlyTotal), true)
  );
}

// 円の欄に万円のつもりの小さい数：前の組は答えを出さない、後の組は聞くだけ（区切りは当サイトの目安）
live(form, update, {}, { thisT: 121, thisG: 241, prevG: 1201 });
