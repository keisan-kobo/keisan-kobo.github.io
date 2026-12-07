// 保険料の月払い・年払い（半年払い）の比較。純粋関数。金額は円。
// 年払い＝年1回、半年払い＝年2回。月払いは年12回。割引の有無や率は契約による。
// 端数：計算は正確な値で行い、表示のときだけ四捨五入する（roundYen）。浮動小数点の誤差は 1e-6 で丸めて除く。

export const MODES = {
  yearly: { label: "年払い", times: 1 },
  half: { label: "半年払い", times: 2 },
};
const MAX = 1e9;

export const roundYen = (n) => Math.round(clean(n));
const clean = (n) => Math.round(n * 1e6) / 1e6;
const isBlank = (v) => v === undefined || v === null || v === "" || (typeof v === "number" && Number.isNaN(v));

// 金額の検査：null=空欄、{bad}=不正、数値=OK
function amount(v) {
  if (isBlank(v)) return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > MAX) return { bad: true };
  return n;
}

/**
 * @param {{name?:string, monthly?:number, other?:number, mode?:"yearly"|"half"}[]} rows
 *   monthly=月払いの保険料（1回分）、other=年払い（または半年払い）の保険料（1回分）
 */
export function calcHoken(rows = []) {
  const items = [];
  let monthlyAnnualSum = 0; // 月払いの入力がある行の年額合計
  let otherAnnualSum = 0; // 年払い／半年払いの入力がある行の年額合計
  let bothMonthly = 0; // 両方入力した行だけの月払い年額
  let bothOther = 0;
  let bothCount = 0;
  rows.forEach((row, idx) => {
    const m = amount(row?.monthly);
    const o = amount(row?.other);
    if ((m && m.bad) || (o && o.bad)) {
      items.push({ bad: true, idx });
      return;
    }
    if (m === null && o === null) return;
    const mode = row?.mode === "half" ? "half" : "yearly";
    if (row?.mode !== undefined && row.mode !== "yearly" && row.mode !== "half") {
      items.push({ bad: true, idx });
      return;
    }
    const name = (row?.name ?? "").toString().trim() || `保険${idx + 1}`;
    const it = { name, mode, modeLabel: MODES[mode].label, monthly: m, other: o };
    if (m !== null) {
      it.monthlyAnnual = clean(m * 12);
      monthlyAnnualSum += it.monthlyAnnual;
    }
    if (o !== null) {
      it.otherAnnual = clean(o * MODES[mode].times);
      it.otherPerMonth = it.otherAnnual / 12;
      otherAnnualSum += it.otherAnnual;
    }
    if (m !== null && o !== null) {
      it.diffYear = clean(it.monthlyAnnual - it.otherAnnual); // 正＝年払い（半年払い）のほうが安い
      it.diff10 = clean(it.diffYear * 10);
      it.discountRate = it.monthlyAnnual > 0 ? (it.diffYear / it.monthlyAnnual) * 100 : null;
      bothMonthly += it.monthlyAnnual;
      bothOther += it.otherAnnual;
      bothCount++;
    }
    items.push(it);
  });
  if (items.some((i) => i.bad)) {
    return { valid: false, reason: "金額は 0 以上の数（10億円以下）で入れてください。" };
  }
  const diffYear = clean(bothMonthly - bothOther);
  return {
    valid: true,
    items,
    count: items.length,
    bothCount,
    monthlyAnnualSum: clean(monthlyAnnualSum),
    monthlyMonthlySum: monthlyAnnualSum / 12,
    otherAnnualSum: clean(otherAnnualSum),
    otherMonthlySum: otherAnnualSum / 12,
    diffYear,
    diff10: clean(diffYear * 10),
    discountRate: bothMonthly > 0 ? (diffYear / bothMonthly) * 100 : null,
  };
}
