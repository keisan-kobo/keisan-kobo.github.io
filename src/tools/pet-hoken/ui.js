import { fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { calcPetHoken, KINDS, KIND_NAMES } from "./calc.js";

const form = $("#calc-form");
const yen = (n) => fmt(n) + "円";
const signed = (n) => (n > 0 ? "+" : n < 0 ? "−" : "") + fmt(Math.abs(n)) + "円";

function parseNum(s) {
  const t = String(s)
    .trim()
    .replace(/[０-９．]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[−ー－]/g, "-")
    .replace(/[,，\s]/g, "");
  if (t === "") return NaN;
  const n = Number(t);
  return Number.isFinite(n) ? n : Infinity;
}
const val = (id) => parseNum($("#" + id).value);

function readInput() {
  const input = { monthlyPremium: val("premium"), rate: val("rate"), deductible: val("deductible"), annualLimit: val("annual-limit"), perVisitLimit: {}, countLimit: {}, visits: {} };
  for (const k of KINDS) {
    input.perVisitLimit[k] = val(`limit-${k}`);
    input.countLimit[k] = val(`climit-${k}`);
    input.visits[k] = { count: val(`count-${k}`), cost: val(`cost-${k}`) };
  }
  return input;
}

function update() {
  const r = calcPetHoken(readInput());
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", `<p>${escapeHTML(r.reason)}</p>`);
    return;
  }
  setText("r-main", `保険金 − 保険料 ＝ ${signed(r.diff)}（年間）`);
  const rows = r.kinds
    .map((k) => `<dt>${k.name}：1回の保険金 ${yen(k.perVisit)} × ${k.payCount}回</dt><dd><strong>${yen(k.payTotal)}</strong></dd>`)
    .join("");
  let be;
  const b = r.breakEven;
  if (b.status === "ok" && b.multiplier < 1) {
    be = `<p><strong>保険金と保険料が同じになる医療費の目安：</strong>今の想定で、すでに保険金が保険料以上になっています。</p>`;
  } else if (b.status === "ok") {
    be = `<p><strong>保険金と保険料が同じになる医療費の目安：</strong>年間 約${yen(Math.round(b.medical))}（今の想定の費用を約${b.multiplier.toFixed(2)}倍にしたとき。回数・免責・限度は今の入力のまま）</p>`;
  } else {
    be = `<p><strong>保険金と保険料が同じになる医療費の目安：</strong>${escapeHTML(b.reason)}</p>`;
  }
  setHTML(
    "r-detail",
    `<dl>${rows}
<dt>年間の保険金${r.annualCapped ? `（年間の限度で頭打ち。限度適用前 ${yen(r.beforeAnnual)}）` : ""}</dt><dd><strong>${yen(r.payout)}</strong></dd>
<dt>年間の保険料（月額×12）</dt><dd><strong>${yen(r.annualPremium)}</strong></dd>
<dt>想定の医療費の合計</dt><dd>${yen(r.medical)}</dd>
<dt>自己負担の合計（保険なし）</dt><dd><strong>${yen(r.selfWithout)}</strong></dd>
<dt>自己負担の合計（保険あり：医療費の自己負担 ${yen(r.selfMedicalWith)} ＋ 保険料）</dt><dd><strong>${yen(r.selfWith)}</strong></dd></dl>${be}`
  );
}

live(form, update);
update();
