import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { refund, salaryIncome } from "./calc.js";

const form = $("#calc-form");
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const yen = (n) => fmt(n) + " 円";

$("#salary-use").addEventListener("click", () => {
  const s = salaryIncome(v("salary"));
  if (!s.valid) return;
  $("#income").value = String(Math.floor(s.income));
  update();
});

function update() {
  const s = salaryIncome(v("salary"));
  setText("salary-out", s.valid ? `給与所得控除 ${fmt(s.deduction)} 円 → 約 ${fmt(Math.floor(s.income))} 円` : "—");

  const r = refund({
    paid: v("paid"),
    reimbursed: v("reimb"),
    income: v("income"),
    deductions: $("#pct").value === "auto" ? v("ded") : "", // 税率を選んだら、控除の欄は使わず、その率で計算する
    pct: $("#pct").value,
    otc: v("otc"),
  });
  if (!r.valid) {
    setText("r-title", "所得税の還付の目安");
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    setHTML("cmp", `<tr><td colspan="4">入力を確かめてください。</td></tr>`);
    setText("cmp-note", "");
    return;
  }

  const best = r.better === "self" ? r.self : r.med;
  const bestName = r.better === "self" ? "セルフメディケーション税制" : "通常の医療費控除";
  setText("r-title", r.better === "none" ? "控除額は 0 円です" : `所得税の還付の目安（${bestName}）`);
  setText("r-main", fmt(best.refund));
  const taxableTxt = Number.isFinite(r.taxable) ? `課税所得 ${fmt(r.taxable)} 円、` : "";
  const m = r.med;
  setHTML(
    "r-detail",
    `<dl><dt>医療費控除額</dt><dd>${yen(m.deduction)}（${fmt(m.net)} − ${fmt(m.threshold)}${m.deduction >= 2000000 ? "、上限200万円" : ""}）</dd>` +
      `<dt>所得税率</dt><dd>${taxableTxt}${r.pct}%${r.pctAuto ? "（課税所得から自動判定）" : "（選択）"}</dd>` +
      `<dt>翌年の住民税の軽減</dt><dd>約 ${yen(best.resident)}</dd></dl>` +
      `<p class="note">目安です。源泉徴収された税額や税額控除によっては、これより少なくなります。</p>` +
      (r.taxable === 0 && best.refund === 0 && best.resident > 0
        ? `<p class="note"><strong>所得税は戻りませんが、住民税が安くなることがあります。</strong>確定申告をしない人は、住んでいる市区町村に住民税の申告をします。</p>`
        : "") +
      (r.taxable !== 0 && best.effective < best.deduction ? `<p class="note">控除額が課税所得を超えているため、所得税に効くのは ${yen(best.effective)} までです。</p>` : "")
  );

  const row = (name, e, mark) =>
    `<tr><td><strong>${name}</strong>${mark}</td><td class="num">${yen(e.deduction)}</td><td class="num">約 ${yen(e.refund)}</td><td class="num">約 ${yen(e.resident)}</td></tr>`;
  const mark = (k) => (r.better === k ? "<br><span class=\"small\">こちらが有利（目安）</span>" : "");
  setHTML("cmp", row("通常の医療費控除", r.med, mark("med")) + row("セルフメディケーション税制", r.self, mark("self")));
  setText(
    "cmp-note",
    v("otc") === "" || v("otc") === 0
      ? "セルフメディは、対象医薬品の購入額が 12,000円を超えた分が控除額です。購入額を入れると比べられます。"
      : "どちらか一方しか選べません。控除額が大きいほうが、税の軽減も大きくなります（目安）。"
  );
}

// 円の欄に万円のつもりの小さい数：前の組は答えを出さない、後の組は聞くだけ（区切りは当サイトの目安）
live(form, update, { salary: 10000 }, { paid: 1000, income: 3000, ded: 1000 });
