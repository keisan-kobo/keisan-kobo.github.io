// 固定費の見直し効果。公的な数値は使わない（金額はすべて利用者の入力）。
// 回収月数 ＝ 一時費用 ÷ 月の削減額（月数は切り上げ）。

const MAX_AMOUNT = 1e9;
const blank = (v) => v === undefined || v === null || Number.isNaN(v);
const clean = (x) => Math.round(x * 1e6) / 1e6;

/**
 * rows: [{ name, now, after }]  now＝今の月額、after＝見直し後の月額（円）。両方空欄の行は無視。
 * oneTime: 一時費用の合計（円、任意）
 */
export function calcMinaoshi(rows, oneTime) {
  if (!Array.isArray(rows)) return { valid: false, reason: "行を入れてください。" };
  if (!blank(oneTime) && (!Number.isFinite(oneTime) || oneTime < 0 || oneTime > MAX_AMOUNT)) {
    return { valid: false, reason: "一時費用は0以上で入れてください。" };
  }
  const items = [];
  for (const row of rows) {
    const n = row?.now;
    const a = row?.after;
    if (blank(n) && blank(a)) continue;
    const label = row.name && String(row.name).trim() ? String(row.name).trim() : "（名前なし）";
    if (blank(n) || blank(a)) return { valid: false, reason: `「${label}」は、今の月額と見直し後の月額の両方を入れてください。` };
    if (!Number.isFinite(n) || !Number.isFinite(a) || n < 0 || a < 0) return { valid: false, reason: `「${label}」の金額は0以上で入れてください。` };
    if (n > MAX_AMOUNT || a > MAX_AMOUNT) return { valid: false, reason: `「${label}」の金額が大きすぎます。` };
    items.push({ name: label, now: n, after: a, saving: clean(n - a) });
  }
  if (items.length === 0) return { valid: false, reason: "金額を入れた行がありません。" };

  const nowTotal = items.reduce((s, i) => s + i.now, 0);
  const afterTotal = items.reduce((s, i) => s + i.after, 0);
  const monthly = clean(nowTotal - afterTotal);
  const one = blank(oneTime) ? 0 : oneTime;
  let paybackMonths = null; // null＝回収できない（削減額が0以下で一時費用がある）
  if (one === 0) paybackMonths = 0;
  else if (monthly > 0) paybackMonths = Math.ceil(clean(one / monthly));
  return {
    valid: true,
    items,
    nowTotal,
    afterTotal,
    monthly,
    year: monthly * 12,
    y5: monthly * 60,
    y10: monthly * 120,
    oneTime: one,
    net5: monthly * 60 - one,
    net10: monthly * 120 - one,
    status: monthly > 0 ? "saving" : monthly === 0 ? "none" : "increase",
    paybackMonths,
  };
}
