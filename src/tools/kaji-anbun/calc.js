// 家事按分（家賃・電気・通信費など）の目安計算（純粋関数）
// 根拠：国税庁 タックスアンサー No.2210 必要経費の知識（家事関連費。所得税法施行令96条）
// 経費にできる額＝支出額×事業で使う割合。割合は「説明できる根拠」があるものを入力する。結果は目安。金額は円、1円未満は切り捨て。

const empty = (v) => v === undefined || v === null || v === "";
const NG = (reason) => ({ valid: false, reason });

/** 面積比（%）：事業に使う部分の面積 ÷ 全体の面積 */
export function ratioByArea(bizArea, totalArea) {
  const a = Number(bizArea);
  const t = Number(totalArea);
  if (empty(bizArea) || empty(totalArea) || !Number.isFinite(a) || !Number.isFinite(t) || a < 0 || t <= 0 || a > t) return NaN;
  return (a / t) * 100;
}

/** 時間比（%）：1日の事業で使う時間 ÷ 1日に使う時間（在宅の時間など）。ともに時間 */
export function ratioByHours(bizHours, totalHours) {
  const a = Number(bizHours);
  const t = Number(totalHours);
  if (empty(bizHours) || empty(totalHours) || !Number.isFinite(a) || !Number.isFinite(t) || a < 0 || t <= 0 || t > 24 || a > t) return NaN;
  return (a / t) * 100;
}

/**
 * @param {object} p
 * @param {Array<{name:string, monthly:number, ratio:number}>} p.items  月額（円）と事業割合（%）。月額が空欄の行は無視
 * @param {number} [p.months] 事業で使った月数（空欄=12）
 */
export function anbun(p = {}) {
  const months = empty(p.months) ? 12 : Number(p.months);
  if (!Number.isInteger(months) || months < 1 || months > 12) return NG("事業で使った月数は 1〜12 で入れてください。");
  const rows = [];
  let any = false;
  for (const it of p.items || []) {
    if (empty(it.monthly)) continue;
    const monthly = Number(it.monthly);
    const ratio = empty(it.ratio) ? 0 : Number(it.ratio);
    if (!Number.isFinite(monthly) || monthly < 0) return NG(`${it.name}の月額は 0 以上の数で入れてください。`);
    if (!Number.isFinite(ratio) || ratio < 0 || ratio > 100) return NG(`${it.name}の事業割合は 0〜100% で入れてください。`);
    any = true;
    rows.push({
      name: it.name,
      monthly,
      ratio,
      bizMonthly: Math.floor(Math.round(monthly * ratio * 1e4) / 1e6),
      bizAnnual: Math.floor(Math.round(monthly * months * ratio * 1e4) / 1e6),
      annual: monthly * months,
    });
  }
  if (!any) return NG("月額を1つ以上入れてください。");
  return {
    valid: true,
    months,
    rows,
    totalMonthly: rows.reduce((s, r) => s + r.monthly, 0),
    bizMonthly: rows.reduce((s, r) => s + r.bizMonthly, 0),
    bizAnnual: rows.reduce((s, r) => s + r.bizAnnual, 0),
    annual: rows.reduce((s, r) => s + r.annual, 0),
    privateAnnual: rows.reduce((s, r) => s + r.annual - r.bizAnnual, 0),
  };
}
