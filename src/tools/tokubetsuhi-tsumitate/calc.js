// 特別費の毎月の積立額。公的な数値は使わない（金額はすべて利用者の入力）。
// 円未満は切り上げ（積み立て不足を防ぐため）。

const MAX_AMOUNT = 1e9;

// 浮動小数の誤差で1円増えないよう、先に丸めてから切り上げる。
export function ceilYen(x) {
  return Math.ceil(Math.round(x * 1e6) / 1e6);
}

// 積立を始める月 start から、支払月 pay の前月までの月数（1〜12）。
// 例：start=12, pay=1 → 1か月。pay が start と同じ月なら、来年のその月として12か月。
export function monthsUntil(start, pay) {
  const d = (((pay - start) % 12) + 12) % 12;
  return d === 0 ? 12 : d;
}

const isMonth = (m) => Number.isInteger(m) && m >= 1 && m <= 12;
const blank = (v) => v === undefined || v === null || Number.isNaN(v);

/**
 * rows: [{ name, amount, payMonth? }]  amount は年間の金額（円）。空欄（NaN/null）の行は無視。
 * options: { catchUp: boolean, startMonth: 1〜12, income: 手取りの月収（円、任意） }
 * catchUp が false：各行 amount÷12、合計÷12。
 * catchUp が true：payMonth のある行は、startMonth から支払月までの月数で割る（無い行は12）。
 */
export function calcTsumitate(rows, options = {}) {
  const { catchUp = false, startMonth, income } = options;
  if (!Array.isArray(rows)) return { valid: false, reason: "行を入れてください。" };
  if (catchUp && !isMonth(startMonth)) return { valid: false, reason: "積立を始める月を選んでください。" };
  if (!blank(income) && (!Number.isFinite(income) || income < 0 || income > MAX_AMOUNT)) {
    return { valid: false, reason: "手取りの月収は0以上で入れてください。" };
  }

  const items = [];
  for (const row of rows) {
    const a = row?.amount;
    if (blank(a)) continue;
    const label = row.name && String(row.name).trim() ? String(row.name).trim() : "（名前なし）";
    if (!Number.isFinite(a) || a < 0) return { valid: false, reason: `「${label}」の金額は0以上で入れてください。` };
    if (a > MAX_AMOUNT) return { valid: false, reason: `「${label}」の金額が大きすぎます。` };
    let months = 12;
    if (catchUp && !blank(row.payMonth)) {
      if (!isMonth(row.payMonth)) return { valid: false, reason: `「${label}」の支払月は1〜12で選んでください。` };
      months = monthsUntil(startMonth, row.payMonth);
    }
    items.push({ name: label, amount: a, months, monthly: ceilYen(a / months) });
  }
  if (items.length === 0) return { valid: false, reason: "金額を入れた行がありません。" };

  const yearTotal = items.reduce((s, i) => s + i.amount, 0);
  const rowsMonthlySum = items.reduce((s, i) => s + i.monthly, 0);
  // 通常は合計÷12。間に合わせる積立では、行ごとの月額の合計が今月からの積立額になる。
  const monthly = catchUp ? rowsMonthlySum : ceilYen(yearTotal / 12);
  const hasIncome = !blank(income) && income > 0;
  return {
    valid: true,
    catchUp,
    items,
    yearTotal,
    monthly,
    rowsMonthlySum,
    ratio: hasIncome ? (monthly / income) * 100 : null,
  };
}
