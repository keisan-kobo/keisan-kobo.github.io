import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { calcKansai, monthsText } from "./calc.js";

const form = $("#calc-form");
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const ym = (d) => `${d.year}年${d.month}月`;
const yen = (n) => fmt(n) + "円";
const REASON = {
  tooSmall: "完済できません（毎月の返済額が利息以下で、残高が減りません）",
  tooLong: "完済まで600か月（50年）を超えるため、計算を打ち切りました",
};

function block(title, r) {
  if (!r.finishes) return `<p><strong>${escapeHTML(title)}</strong>：${REASON[r.reason]}</p>`;
  return `<p style="margin:.6em 0 .2em"><strong>${escapeHTML(title)}</strong></p><dl>
<dt>完済までの月数</dt><dd>${monthsText(r.months)}（${r.months}回）</dd>
<dt>完済予定の年月</dt><dd>${ym(r.payoff)}ごろ</dd>
<dt>利息の合計</dt><dd>約 ${yen(r.interest)}</dd>
<dt>総返済額</dt><dd>約 ${yen(r.total)}</dd>
<dt>最終回の返済額</dt><dd>約 ${yen(r.last)}</dd>
</dl>`;
}

function update() {
  const d = new Date();
  const r = calcKansai({
    balance: v("balance"),
    rate: v("rate"),
    payment: v("payment"),
    extra: v("extra"),
    now: { year: d.getFullYear(), month: d.getMonth() + 1 },
  });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  const main = r.base.finishes ? monthsText(r.base.months) : "完済できない";
  setText("r-main", main);
  let html = (v("rate") === "" ? "<p><strong>年利が空欄なので、0%で計算しています。</strong></p>" : "") + block("上乗せなし（毎月 " + yen(r.payment) + "）", r.base);
  if (r.plus) {
    html += block("上乗せあり（毎月 " + yen(r.payment + r.extra) + "）", r.plus);
    if (r.savedMonths !== undefined)
      html += `<p><strong>短くなる月数：${monthsText(r.savedMonths) || "0か月"}（${r.savedMonths}か月）／ 減る利息：約 ${yen(r.savedInterest)}</strong></p>`;
  }
  // 返済額が利息以下で減らない人にだけ、公的な相談先を出す
  if (r.base.reason === "tooSmall")
    html += `<p>返済が苦しいときは、公的な窓口に相談できます：<a href="https://www.fsa.go.jp/soudan/index.html" rel="noopener" target="_blank">金融庁の相談窓口の案内</a>（多重債務の相談先の一覧）</p>`;
  html += `<p class="small">端数処理は金融機関で異なるため、実際の額とは数円〜数十円ずれることがあります。</p>`;
  setHTML("r-detail", html);
}

// 円の欄に万円のつもりの小さい数：前の組は答えを出さない、後の組は聞くだけ（区切りは当サイトの目安）
live(form, update, {}, { balance: 3000, payment: 300, extra: 50 });
