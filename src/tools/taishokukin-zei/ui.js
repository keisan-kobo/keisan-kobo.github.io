import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { retirementTax } from "./calc.js";

const form = $("#calc-form");
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const yen = (n) => fmt(n) + " 円";

function update() {
  const role = form.querySelector('input[name="role"]:checked').value;
  const r = retirementTax({
    payment: v("payment"),
    years: v("years"),
    months: v("months"),
    disability: $("#disability").checked,
    role,
  });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  setText("r-main", fmt(r.totalTax));
  const kindTxt =
    r.kind === "officer"
      ? "役員等の短期（勤続5年以下）：2分の1なし"
      : r.kind === "short"
        ? "勤続5年以下：300万円超の部分は2分の1なし"
        : "通常（2分の1課税）";
  setHTML(
    "r-detail",
    `<dl><dt>退職所得控除額</dt><dd>${yen(r.deduction)}（勤続 ${r.years} 年として計算）</dd>` +
      `<dt>退職金 − 控除額</dt><dd>${yen(r.diff)}</dd>` +
      `<dt>課税退職所得金額</dt><dd>${yen(r.taxable)}（${kindTxt}）</dd>` +
      `<dt>所得税（復興特別所得税などを含む）</dt><dd>${yen(r.incomeTax)}</dd>` +
      `<dt>住民税</dt><dd>${yen(r.resident)}（市町村民税 ${fmt(r.city)} ＋ 道府県民税 ${fmt(r.pref)}）</dd>` +
      `<dt>手取りの目安</dt><dd>${yen(r.net)}</dd></dl>` +
      (r.zeroTax ? `<p class="note">退職金が控除の範囲内のため、税金はかかりません（目安）。</p>` : "") +
      `<p class="note">申告書を出さなかった場合の源泉徴収は、収入の 20.42%（約 ${yen(r.noFormWithholding)}）で、確定申告で精算します。</p>`
  );
}

// 円の欄に万円のつもりの小さい数：前の組は答えを出さない、後の組は聞くだけ（区切りは当サイトの目安）
live(form, update, { payment: 10000 });
