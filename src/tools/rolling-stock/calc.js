// ローリングストックの入れ替え周期。足し算・割り算だけ（制度値なし）。純粋関数。
const round6 = (x) => Math.round(x * 1e6) / 1e6;
// 浮動小数点の誤差（例 3.0000000000000004）で1つ多くならないよう、先に丸めてから切り上げ
export const ceilQty = (x) => Math.ceil(round6(x));
export const DAYS_PER_MONTH = 365 / 12;
const isBlank = (v) => v === undefined || v === null || (typeof v === "string" && v.trim() === "") || (typeof v === "number" && Number.isNaN(v));

// "YYYY-MM-DD" → 日数（UTC 0時。夏時間に影響されない）
function dayNumber(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s));
  if (!m) return NaN;
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  const d = new Date(t);
  if (d.getUTCMonth() !== +m[2] - 1) return NaN; // 2月30日など
  return t / 86400000;
}
export function daysBetween(fromISO, toISO) {
  return dayNumber(toISO) - dayNumber(fromISO);
}

/**
 * 1品目を計算する。
 * @param {{name?:string, stock:number|string, months?:number|string, date?:string, perUse?:number|string}} it
 *   stock=在庫数（0以上の整数）、months=賞味期限までの月数、date=賞味期限の日付（あれば months より優先）、
 *   perUse=1回に使う個数（任意。空欄は1）
 * @param {string} todayISO 今日の日付 "YYYY-MM-DD"（date を使うときだけ必要）
 * @returns status: "skip"（全部空欄）| "invalid"（入力が不正）| "nostock"（在庫0）| "expired"（期限切れ・当日）| "ok"
 */
export function calcItem(it, todayISO) {
  const name = it.name ?? "";
  const out = (status, extra = {}) => ({ name, status, ...extra });
  if (isBlank(it.stock) && isBlank(it.months) && isBlank(it.date) && isBlank(it.perUse) && String(name).trim() === "") return out("skip");

  const stock = isBlank(it.stock) ? NaN : Number(it.stock);
  if (!Number.isInteger(stock) || stock < 0) return out("invalid", { reason: "在庫数は0以上の整数で入れてください" });

  const perUse = isBlank(it.perUse) ? 1 : Number(it.perUse);
  if (!Number.isInteger(perUse) || perUse < 1) return out("invalid", { reason: "1回に使う個数は1以上の整数で入れてください" });

  let days;
  if (!isBlank(it.date)) {
    days = daysBetween(todayISO, it.date);
    if (Number.isNaN(days)) return out("invalid", { reason: "日付が正しくありません" });
  } else if (!isBlank(it.months)) {
    const m = Number(it.months);
    if (!Number.isFinite(m)) return out("invalid", { reason: "月数は数字で入れてください" });
    days = m * DAYS_PER_MONTH;
  } else {
    return out("invalid", { reason: "賞味期限までの月数か日付を入れてください" });
  }

  if (stock === 0) return out("nostock", { stock, days });
  if (!(days > 0)) return out("expired", { stock, days });

  const months = days / DAYS_PER_MONTH;
  const weeks = days / 7;
  const occasions = ceilQty(stock / perUse); // 使い切るまでの回数
  return out("ok", {
    stock,
    perUse,
    days,
    months,
    perMonth: ceilQty(stock / months), // 月あたり使う個数（切り上げ）
    perWeek: ceilQty(stock / weeks), // 週あたり使う個数（切り上げ）
    occasions,
    intervalDays: Math.max(1, Math.floor(round6(days / occasions))), // 何日に1回使うか（切り捨て＝早めに）
    perDay: occasions > days ? ceilQty(stock / days) : null, // 1日1回では間に合わないときの1日あたりの個数（切り上げ）
  });
}

export function calcAll(items, todayISO) {
  const rows = items.map((it) => calcItem(it, todayISO));
  const ok = rows.filter((r) => r.status === "ok");
  return {
    rows,
    okCount: ok.length,
    totalPerMonth: ok.reduce((a, r) => a + r.perMonth, 0),
    totalPerWeek: ok.reduce((a, r) => a + r.perWeek, 0),
    attention: rows.filter((r) => r.status === "expired" || r.status === "invalid").length,
  };
}
