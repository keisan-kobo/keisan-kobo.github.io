// 家電の買い替え積立。純粋関数（DOM・外部通信なし）。
// 毎月の積立額 ＝ (予定価格 − 積立済み) ÷ 残りの月数（円未満は切り上げ）
// 残りの月数 ＝ (目安の年数 − 使用年数) × 12（整数に四捨五入。年数は小数第1位まで）
// 残りの月数が0以下の行は「目安の年数を過ぎた行」として、合計の月額・年額には入れず、別に不足額を出す。

export const MAX_PRICE = 100000000; // 1億円
export const MAX_YEARS = 50;

const isBlank = (v) => v === undefined || v === null || (typeof v === "string" && v.trim() === "") || (typeof v === "number" && Number.isNaN(v));
function toNum(v) {
  if (typeof v === "number") return Number.isFinite(v) && v >= 0 ? v : NaN;
  const s = String(v).trim().replace(/[０-９．]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/[,，\s]/g, "");
  if (!/^\d+(\.\d+)?$/.test(s)) return NaN;
  return Number(s);
}
const isTenth = (x) => Math.abs(x * 10 - Math.round(x * 10)) < 1e-9;

/** 整数どうしの切り上げ除算（a ≧ 0, b ≧ 1） */
export function ceilDiv(a, b) {
  return Math.floor((a + b - 1) / b);
}

/** 残りの月数（整数）。years・usedYears は小数第1位まで。 */
export function remainingMonths(years, usedYears = 0) {
  const d10 = Math.round(years * 10) - Math.round(usedYears * 10);
  return Math.round((d10 * 12) / 10);
}

/**
 * 1行。it: {name, price, years, usedYears, saved}
 * status: "skip" | "invalid" | "ok"（ok のとき kind: "plan"（積立が必要）| "done"（積立済みで足りる）| "over"（目安の年数を過ぎた））
 */
export function calcRow(it) {
  const name = it.name ?? "";
  const out = (status, extra = {}) => ({ name, status, ...extra });
  if (isBlank(it.price) && isBlank(it.years) && isBlank(it.usedYears) && isBlank(it.saved) && String(name).trim() === "") return out("skip");

  if (isBlank(it.price)) return out("invalid", { reason: "買い替えの予定価格を入れてください" });
  const price = toNum(it.price);
  if (!Number.isInteger(price) || price > MAX_PRICE) return out("invalid", { reason: "予定価格は0以上の整数（円）で、1億円までで入れてください" });
  if (isBlank(it.years)) return out("invalid", { reason: "使う年数の目安を入れてください" });
  const years = toNum(it.years);
  if (!(years > 0) || years > MAX_YEARS || !isTenth(years)) return out("invalid", { reason: `使う年数の目安は、0より大きく${MAX_YEARS}以下の数（小数第1位まで）で入れてください` });
  const used = isBlank(it.usedYears) ? 0 : toNum(it.usedYears);
  if (Number.isNaN(used) || used > 100 || !isTenth(used)) return out("invalid", { reason: "今の使用年数は、0以上の数（小数第1位まで）で入れてください" });
  const saved = isBlank(it.saved) ? 0 : toNum(it.saved);
  if (!Number.isInteger(saved) || saved > MAX_PRICE) return out("invalid", { reason: "積立済みの額は0以上の整数（円）で入れてください" });

  const months = remainingMonths(years, used);
  const shortfall = Math.max(price - saved, 0);
  if (months <= 0) return out("ok", { kind: "over", price, saved, months, shortfall, monthly: null });
  if (shortfall === 0) return out("ok", { kind: "done", price, saved, months, shortfall, monthly: 0 });
  return out("ok", { kind: "plan", price, saved, months, shortfall, monthly: ceilDiv(shortfall, months) });
}

export function calcAll(items) {
  const rows = items.map((it, index) => ({ ...calcRow(it), index })).filter((r) => r.status !== "skip");
  const ok = rows.filter((r) => r.status === "ok");
  const counted = ok.filter((r) => r.kind !== "over");
  const over = ok.filter((r) => r.kind === "over");
  const monthlyTotal = counted.reduce((a, r) => a + r.monthly, 0);
  return {
    rows,
    okCount: ok.length,
    invalidCount: rows.length - ok.length,
    countedCount: counted.length,
    monthlyTotal,
    yearlyTotal: monthlyTotal * 12, // 月額（行ごとに切り上げ後）の合計 × 12
    overCount: over.length,
    overShortfall: over.reduce((a, r) => a + r.shortfall, 0),
  };
}
