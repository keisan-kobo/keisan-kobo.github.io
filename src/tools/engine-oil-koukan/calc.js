// エンジンオイルの次の交換（純粋関数。ブラウザと Node の両方で使う）
//   期限の日 ＝ 前回の日 ＋ 間隔の月数、距離の日 ＝ あと何kmか ÷ 1か月の走行距離。早い方が次回
// 間隔は車の説明書の値を入れてもらう。このファイルに車種ごとの値は持たない

const dim = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate(); // m は 1〜12
export function parseISO(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s ?? "").trim());
  if (!m) return null;
  const p = { y: +m[1], m: +m[2], d: +m[3] };
  return p.y >= 1990 && p.y <= 2100 && p.m >= 1 && p.m <= 12 && p.d >= 1 && p.d <= dim(p.y, p.m) ? p : null;
}
export const toISO = (p) => `${p.y}-${String(p.m).padStart(2, "0")}-${String(p.d).padStart(2, "0")}`;
const day = (p) => Date.UTC(p.y, p.m - 1, p.d) / 86400000;
const fromDay = (n) => {
  const t = new Date(n * 86400000);
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
};
export function todayJST(now = new Date()) {
  return parseISO(new Date(now.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10));
}

/** 月を足す。応当する日がない月は、その月の末日。小数の月は、次の月の長さで日に直して切り捨て */
export function addMonths(p, months) {
  const whole = Math.floor(months + 1e-9);
  const at = (n) => {
    const i = p.y * 12 + p.m - 1 + n;
    const y = Math.floor(i / 12), m = (i % 12) + 1;
    return { y, m, d: Math.min(p.d, dim(y, m)) };
  };
  const a = at(whole);
  const frac = Math.max(0, months - whole);
  return frac ? fromDay(day(a) + Math.floor(frac * (day(at(whole + 1)) - day(a)) + 1e-9)) : a;
}

/** 早見表用：何か月で交換か */
export const monthsUntil = (km, months, perMonth) => Math.min(months, km / perMonth);

/**
 * @param {{last:object, lastKm:number, perMonth:number, km:number|null, months:number|null, nowKm:number|null, today:object}} p
 * km・months は交換の間隔（片方は null でもよい）。nowKm は今の走行距離（任意）
 */
export function nextOil({ last, lastKm, perMonth, km, months, nowKm, today }) {
  const bad = (reason) => ({ valid: false, reason });
  if (!last) return bad("前回の交換日を入れてください。");
  if (day(last) > day(today)) return bad("前回の交換日が、今日より後になっています。");
  if (!(lastKm >= 0 && lastKm <= 2000000)) return bad("前回の走行距離（km）を入れてください。");
  if (km === null && months === null) return bad("交換の間隔を、距離か期間のどちらかは入れてください。");
  if (km !== null && !(km >= 500 && km <= 50000)) return bad("間隔の距離は、500〜50,000kmで入れてください。");
  if (months !== null && !(Number.isInteger(months) && months >= 1 && months <= 60)) return bad("間隔の期間は、1〜60か月の整数で入れてください。");
  if (!(perMonth >= 0 && perMonth <= 30000)) return bad("1か月の走行距離は、0〜30,000kmで入れてください。");
  if (months === null && perMonth === 0 && !(nowKm !== null && nowKm >= lastKm + km)) return bad("1か月の走行距離が0kmだと、距離だけでは次回の日が決まりません。");
  if (nowKm !== null && !(nowKm >= lastKm && nowKm <= 2000000)) return bad("今の走行距離は、前回の走行距離以上で入れてください。");

  const dueKm = km === null ? null : lastKm + km;
  const dueDate = months === null ? null : addMonths(last, months);
  // 今の走行距離があれば今日から、なければ前回の日から数える
  const base = nowKm === null ? { p: last, odo: lastKm } : { p: today, odo: nowKm };
  const leftKm = dueKm === null || nowKm === null ? null : dueKm - nowKm;
  const reached = leftKm !== null && leftKm <= 0;
  let kmDate = null;
  if (dueKm !== null && !reached && perMonth > 0) {
    const m = (dueKm - base.odo) / perMonth;
    kmDate = m > 1200 ? null : addMonths(base.p, m);
  }
  const by = reached ? "km" : !dueDate ? "km" : !kmDate ? "date" : day(kmDate) < day(dueDate) ? "km" : day(kmDate) === day(dueDate) ? "both" : "date";
  const next = reached ? null : by === "km" ? kmDate : dueDate;
  if (!reached && !next) return bad("次回の日が100年より先になります。値を確かめてください。");
  const datePassed = !!dueDate && day(dueDate) <= day(today);
  // km：距離は見込み（nowKm なし）で過ぎただけなら、断定しない
  const status = reached || datePassed ? "now" : day(next) <= day(today) ? "maybe" : "later";
  // 次回のころの走行距離の見込み
  const est = Math.round(base.odo + (perMonth * (day(next ?? base.p) - day(base.p))) / 30.4375);
  const odo = reached ? null : by === "date" ? Math.min(est, dueKm ?? Infinity) : dueKm;
  return { valid: true, only: km === null ? "date" : months === null ? "km" : null, dueToday: !!dueDate && day(dueDate) === day(today), by, status, next, kmDate, dueDate, dueKm, leftKm, reached, datePassed, odo, days: next ? day(next) - day(today) : null };
}
