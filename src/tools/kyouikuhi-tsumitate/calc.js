// 教育費の目標額から毎月の積立額。公的な数値は使わない（金額はすべて利用者の入力）。
// 利息なし（0%）の単純な割り算。円未満は切り上げ。
//
// 毎月の積立額 ＝ (目標額 − 今ある貯蓄 − 児童手当などの月額 × 月数) ÷ 月数（円未満切り上げ）

const MAX_YEN = 1e10;
const MAX_MONTHS = 12 * 50;
const blank = (v) => v === undefined || v === null || v === "" || (typeof v === "number" && Number.isNaN(v));
const NG = (reason) => ({ valid: false, reason });

// 浮動小数の誤差で1円増えないよう、先に丸めてから切り上げる。
export function ceilYen(x) {
  return Math.ceil(Math.round(x * 1e6) / 1e6);
}

/** 今の年齢と目標の年齢から月数の目安（年齢の差 × 12か月。誕生月は考えない）。目標が今以下なら 0。 */
export function monthsFromAges(currentAge, targetAge) {
  return Math.max(0, (targetAge - currentAge) * 12);
}

/** 年・か月から月数 */
export function monthsFromYM(years, months) {
  return (blank(years) ? 0 : years) * 12 + (blank(months) ? 0 : months);
}

/**
 * 月額が児童手当だけのときの、毎月の積立額。児童手当は18歳になった年度の3月まで（こども家庭庁）。
 * 年齢の差×12か月の数え方に合わせ、18歳までの月数だけ足す。
 */
export function calcUntil18(input, currentAge) {
  const m = monthsFromAges(currentAge, 18);
  const saved = (blank(input.saved) ? 0 : Number(input.saved)) + (blank(input.monthlyOther) ? 0 : Number(input.monthlyOther)) * m;
  return { ...calcTsumitate({ ...input, saved, monthlyOther: 0 }), teateYears: m / 12 };
}

/**
 * input:
 *  target: 目標額（円）
 *  saved: 今ある貯蓄（円、空欄は0）
 *  months: 目標までの月数（整数、1以上）
 *  monthlyOther: 児童手当などをためる月額（円、空欄は0。利用者入力）
 */
export function calcTsumitate(input = {}) {
  if (blank(input.target)) return NG("目標額を入れてください。");
  const target = Number(input.target);
  const saved = blank(input.saved) ? 0 : Number(input.saved);
  const other = blank(input.monthlyOther) ? 0 : Number(input.monthlyOther);
  const months = Number(input.months);
  for (const [x, name] of [[target, "目標額"], [saved, "今ある貯蓄"], [other, "児童手当などの月額"]]) {
    if (!Number.isFinite(x) || x < 0 || x > MAX_YEN) return NG(`${name}は0以上の数で入れてください。`);
  }
  if (target === 0) return NG("目標額は0より大きい額を入れてください。");
  if (!Number.isInteger(months) || months < 1) return NG("目標までの期間は1か月以上で入れてください。");
  if (months > MAX_MONTHS) return NG("目標までの期間は50年以内で入れてください。");

  const otherTotal = other * months; // 期間中に児童手当などでたまる額
  const shortfall = Math.max(target - saved - otherTotal, 0); // 毎月の積立で足りない額
  const monthly = ceilYen(shortfall / months);
  const yearly = monthly * 12;
  const reached = saved + otherTotal + monthly * months; // 期間後にたまっている額
  return {
    valid: true,
    target,
    saved,
    other,
    months,
    years: Math.floor(months / 12),
    restMonths: months % 12,
    otherTotal,
    shortfall,
    monthly,
    yearly,
    totalMonthly: monthly + other, // 積立＋児童手当などの月額の合計
    reached,
    covered: shortfall === 0, // 貯蓄と児童手当などだけで目標に届く
  };
}
