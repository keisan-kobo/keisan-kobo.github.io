// サブスクの年額換算・合計。公的な数値は使わない（金額はすべて利用者の入力）。
// 端数：年額は「金額 × 1年の回数」で正確に出す。月額換算は 年額 ÷ 12 の正確な値を持ち、
// 表示のときだけ円未満を四捨五入する（合計の月額も、年額合計 ÷ 12 から出す）。

const MAX_AMOUNT = 1e9;

// 1年あたりの支払回数。週払いは 1年＝52週 とする。
export const PERIODS = {
  monthly: { label: "毎月", perYear: 12 },
  quarterly: { label: "3か月ごと", perYear: 4 },
  half: { label: "半年ごと", perYear: 2 },
  yearly: { label: "年1回", perYear: 1 },
  weekly: { label: "毎週（1年＝52週）", perYear: 52 },
};

const blank = (v) => v === undefined || v === null || Number.isNaN(v);

// 表示用：円未満を四捨五入（浮動小数の誤差を先に丸める）
export function roundYen(x) {
  return Math.round(Math.round(x * 1e6) / 1e6);
}

/**
 * rows: [{ name, amount, period, cancel? }]  amount は1回の支払額（円）。空欄の行は無視。
 */
export function calcSubsc(rows) {
  if (!Array.isArray(rows)) return { valid: false, reason: "行を入れてください。" };
  const items = [];
  for (const row of rows) {
    const a = row?.amount;
    if (blank(a)) continue;
    const label = row.name && String(row.name).trim() ? String(row.name).trim() : "（名前なし）";
    if (!Number.isFinite(a) || a < 0) return { valid: false, reason: `「${label}」の金額は0以上で入れてください。` };
    if (a > MAX_AMOUNT) return { valid: false, reason: `「${label}」の金額が大きすぎます。` };
    const p = PERIODS[row.period];
    if (!p) return { valid: false, reason: `「${label}」の支払い周期を選んでください。` };
    const annual = a * p.perYear;
    items.push({ name: label, amount: a, period: row.period, annual, monthly: annual / 12, cancel: !!row.cancel });
  }
  if (items.length === 0) return { valid: false, reason: "金額を入れた行がありません。" };

  const yearTotal = items.reduce((s, i) => s + i.annual, 0);
  const cancelYear = items.filter((i) => i.cancel).reduce((s, i) => s + i.annual, 0);
  const cancelCount = items.filter((i) => i.cancel).length;
  const remainYear = yearTotal - cancelYear;
  return {
    valid: true,
    items,
    yearTotal,
    monthlyTotal: yearTotal / 12,
    cancelCount,
    cancelYear,
    cancelMonthly: cancelYear / 12,
    cancel10: cancelYear * 10,
    remainYear,
    remainMonthly: remainYear / 12,
  };
}
