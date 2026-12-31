// ふるさと納税の控除上限額（全額控除される寄附額）の目安（純粋関数）
// 式：住民税所得割額 × 20% ÷（100% − 10% − 所得税率 × 1.021）＋ 2,000円（総務省 ふるさと納税ポータルの目安の式）
// 2027年（令和9年分）以降の寄附は、特例分の上限が「所得割額の20%」と193万円の低いほう（総務省 控除の仕組み。2026-12-24 確認）。
// 年収から出すときは shotokuzei の estimate を使う。金額は円。円未満は切り捨て。

import { estimate } from "../shotokuzei/calc.js";
import { RATES, MED_CAP } from "../iryouhi-koujo/calc.js";

export const SELF_PAY = 2000; // 自己負担額
export const SPECIAL_CAP = 1930000; // 特例分の上限（円）。2027年以降の寄附だけ
export const MEDICAL_CAP = MED_CAP; // 医療費控除の上限 200万円
export const TAX_RATES = RATES; // 所得税率の選択肢（%）

const empty = (v) => v === undefined || v === null || v === "";
const NG = (reason) => ({ valid: false, reason });

/**
 * 住民税所得割額と所得税率から、控除上限額の目安を出す。
 * @param {number} shotokuwari 住民税所得割額（調整控除後。ふるさと納税の控除を受ける前の額、円）
 * @param {number} pct         所得税率（%。5/10/20/23/33/40/45）
 * @param {number} year        寄附する年（西暦）
 */
export function limitFromResident(shotokuwari, pct, year = 2027) {
  const s = Number(shotokuwari);
  const t = Number(pct);
  if (empty(shotokuwari) || !Number.isFinite(s) || s < 0) return NG("住民税所得割額を 0 以上の数で入れてください。");
  if (!(TAX_RATES.includes(t) || t === 0)) return NG("所得税率は 5・10・20・23・33・40・45% から選んでください。");
  if (s === 0) return { valid: true, limit: 0, selfPay: 0, shotokuwari: 0, pct: t, note: "zero" };
  const denom = 0.9 - (t / 100) * 1.021; // 100% − 10% − 所得税率×1.021
  const capped = year >= 2027 && s * 0.2 > SPECIAL_CAP;
  const full = Math.round(((capped ? SPECIAL_CAP : s * 0.2) / denom) * 1e6) / 1e6; // 20% の上限の考え方で出る、控除額の元になる額
  const limit = Math.floor(full + SELF_PAY);
  return { valid: true, limit, selfPay: SELF_PAY, shotokuwari: s, pct: t, denom, capped };
}

/**
 * 年収から控除上限額の目安を出す（shotokuzei の estimate を使う）。
 * @param {object} p estimate と同じ入力（revenue, social, general, specific, elderCohab, elder, otherTax）と、寄附する年 year、medical（医療費控除の額。払った医療費ではない）
 */
export function limitFromIncome(p = {}) {
  let q = p;
  if (!empty(p.medical)) {
    const med = Number(p.medical);
    if (!Number.isFinite(med) || med < 0) return NG("医療費控除の額を 0 以上の数で入れてください。");
    if (med > MEDICAL_CAP) return NG("医療費控除の額は、最大200万円です。払った医療費ではなく、控除の額を入れてください。");
    const other = empty(p.otherTax) ? 0 : Number(p.otherTax);
    if (other >= 0) q = { ...p, otherTax: other + med }; // ほかの所得控除と同じ扱い（所得税・住民税の両方から引く）。負の数は estimate が止める
  }
  const e = estimate(q);
  if (!e.valid) return e;
  const r = limitFromResident(e.shotokuwari, e.taxable > 0 ? e.pct : 0, p.year); // 所得税の課税所得が0なら所得税率0%
  if (!r.valid) return r;
  return { ...r, est: e };
}

/**
 * 社会保険料に、1か月分の額を入れていそうか。年収の8%未満で見る（当サイトの目安）。
 * 年収1,500万円を超える人は、保険料に上限があって1年分でも8%を下回ることがあるので見ない。
 */
export const socialLooksMonthly = (revenue, social) => social > 0 && revenue <= 15000000 && social < revenue * 0.08;
