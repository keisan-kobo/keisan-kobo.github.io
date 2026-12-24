// ふるさと納税の控除上限額（全額控除される寄附額）の目安（純粋関数）
// 式：住民税所得割額 × 20% ÷（100% − 10% − 所得税率 × 1.021）＋ 2,000円（総務省 ふるさと納税ポータルの目安の式）
// 年収から出すときは shotokuzei の estimate を使う。金額は円。円未満は切り捨て。

import { estimate } from "../shotokuzei/calc.js";
import { RATES } from "../iryouhi-koujo/calc.js";

export const SELF_PAY = 2000; // 自己負担額
export const TAX_RATES = RATES; // 所得税率の選択肢（%）

const empty = (v) => v === undefined || v === null || v === "";
const NG = (reason) => ({ valid: false, reason });

/**
 * 住民税所得割額と所得税率から、控除上限額の目安を出す。
 * @param {number} shotokuwari 住民税所得割額（調整控除後。ふるさと納税の控除を受ける前の額、円）
 * @param {number} pct         所得税率（%。5/10/20/23/33/40/45）
 */
export function limitFromResident(shotokuwari, pct) {
  const s = Number(shotokuwari);
  const t = Number(pct);
  if (empty(shotokuwari) || !Number.isFinite(s) || s < 0) return NG("住民税所得割額を 0 以上の数で入れてください。");
  if (!(TAX_RATES.includes(t) || t === 0)) return NG("所得税率は 5・10・20・23・33・40・45% から選んでください。");
  if (s === 0) return { valid: true, limit: 0, selfPay: 0, shotokuwari: 0, pct: t, note: "zero" };
  const denom = 0.9 - (t / 100) * 1.021; // 100% − 10% − 所得税率×1.021
  const full = Math.round(((s * 0.2) / denom) * 1e6) / 1e6; // 20% の上限の考え方で出る、控除額の元になる額
  const limit = Math.floor(full + SELF_PAY);
  return { valid: true, limit, selfPay: SELF_PAY, shotokuwari: s, pct: t, denom };
}

/**
 * 年収から控除上限額の目安を出す（shotokuzei の estimate を使う）。
 * @param {object} p estimate と同じ入力（revenue, social, general, specific, elderCohab, elder, otherTax）
 */
export function limitFromIncome(p = {}) {
  const e = estimate(p);
  if (!e.valid) return e;
  const r = limitFromResident(e.shotokuwari, e.taxable > 0 ? e.pct : 0); // 所得税の課税所得が0なら所得税率0%
  if (!r.valid) return r;
  return { ...r, est: e };
}

/**
 * 社会保険料に、1か月分の額を入れていそうか。年収の8%未満で見る（当サイトの目安）。
 * 年収1,500万円を超える人は、保険料に上限があって1年分でも8%を下回ることがあるので見ない。
 */
export const socialLooksMonthly = (revenue, social) => social > 0 && revenue <= 15000000 && social < revenue * 0.08;
