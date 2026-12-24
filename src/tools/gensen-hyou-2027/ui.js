import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { compare } from "./calc.js";

const form = $("#calc-form");
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const yen = (n) => fmt(n) + " 円";
const change = (n) => (n === 0 ? "変わりません" : `${yen(Math.abs(n))} ${n < 0 ? "少なくなる" : "多くなる"}`);

function update() {
  const r = compare({ pay: v("pay"), dependents: v("dep") });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  setText("r-main", r.diff === 0 ? "変わりません" : fmt(Math.abs(r.diff)));
  setText("r-unit", r.diff === 0 ? "" : r.diff < 0 ? "円 少なくなる" : "円 多くなる");
  setHTML(
    "r-detail",
    `<dl><dt>2026年の表での天引き</dt><dd>${yen(r.before)}</dd>` +
      `<dt>2027年の表での天引き</dt><dd>${yen(r.after)}</dd>` +
      `<dt>12か月分の差</dt><dd>${change(r.year)}</dd></dl>` +
      `<p class="note"><strong>1年の手取りがこの額だけ変わるとは限りません。</strong>天引きは仮の払い方で、1年分の所得税は年末調整で決まります。社会保険料と住民税の変化は入っていません。</p>`
  );
}

// 円の欄に万円のつもりの小さい数：前の組は答えを出さない、後の組は聞くだけ（区切りは当サイトの目安）
live(form, update, { pay: 3000 });
