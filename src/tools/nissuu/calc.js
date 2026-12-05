// 日数計算。Date を使わず、グレゴリオ暦の日付を通し日数（1970-01-01 = 0）に直して計算する。
// タイムゾーン・夏時間の影響を受けない。

export const MIN_YEAR = 1000;
export const MAX_YEAR = 9999;
export const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];

export function isLeap(y) {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}
export function daysInMonth(y, m) {
  return [31, isLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
}
export function isValidDate(y, m, d) {
  return [y, m, d].every(Number.isInteger) && y >= MIN_YEAR && y <= MAX_YEAR && m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m);
}

// 1970-01-01 からの通し日数（整数演算のみ）
export function toDayNumber(y, m, d) {
  const yy = m <= 2 ? y - 1 : y;
  const era = Math.floor(yy / 400);
  const yoe = yy - era * 400;
  const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}
export function fromDayNumber(n) {
  const z = n + 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const m = mp < 10 ? mp + 3 : mp - 9;
  return { y: yoe + era * 400 + (m <= 2 ? 1 : 0), m, d };
}
export function weekdayOf(n) {
  return (((n + 4) % 7) + 7) % 7; // 0=日
}

const bad = (reason) => ({ valid: false, reason });
const checkDate = (label, p) =>
  p && isValidDate(p.y, p.m, p.d) ? null : `${label}は ${MIN_YEAR}〜${MAX_YEAR}年の実在する日付で入れてください。`;

// 2つの日付の間の日数。inclusive=true: 両端を含む（差＋1）、false: 含まない（差）
export function calcBetween({ start, end, inclusive = false }) {
  const e = checkDate("開始日", start) || checkDate("終了日", end);
  if (e) return bad(e);
  let a = toDayNumber(start.y, start.m, start.d);
  let b = toDayNumber(end.y, end.m, end.d);
  const swapped = b < a;
  if (swapped) [a, b] = [b, a];
  const diff = b - a;
  const days = inclusive ? diff + 1 : diff;
  // 平日（土日を除く）の日数。祝日は考慮しない。範囲は a〜b（inclusive でなければ a の翌日〜b）
  const from = inclusive ? a : a + 1;
  const weekdaysOnly = countWeekdays(from, b);
  return {
    valid: true,
    swapped,
    diff,
    days,
    weeks: Math.floor(days / 7),
    restDays: days % 7,
    weekdaysOnly,
    startWeekday: WEEKDAYS[weekdayOf(a)],
    endWeekday: WEEKDAYS[weekdayOf(b)],
  };
}

// 通し日数 from〜to（両端含む）の月〜金の日数
export function countWeekdays(from, to) {
  if (to < from) return 0;
  const len = to - from + 1;
  let count = Math.floor(len / 7) * 5;
  for (let n = from + Math.floor(len / 7) * 7; n <= to; n++) {
    const w = weekdayOf(n);
    if (w !== 0 && w !== 6) count++;
  }
  return count;
}

// ○日後・○日前。countFirst=true: 起算日を1日目として数える（○日後 = 起算日 + (○−1) 日）
export function calcShift({ date, n, direction = "after", countFirst = false }) {
  const e = checkDate("起算日", date);
  if (e) return bad(e);
  if (!Number.isInteger(n) || n < 0 || n > 3000000) return bad("日数は 0〜3,000,000 の整数で入れてください。");
  const sign = direction === "before" ? -1 : 1;
  const offset = countFirst ? Math.max(n - 1, 0) : n;
  const dn = toDayNumber(date.y, date.m, date.d) + sign * offset;
  const r = fromDayNumber(dn);
  if (r.y < MIN_YEAR || r.y > MAX_YEAR) return bad(`結果が ${MIN_YEAR}〜${MAX_YEAR}年の範囲を超えます。`);
  return { valid: true, ...r, weekday: WEEKDAYS[weekdayOf(dn)], dayNumber: dn };
}

export function weekdayOfDate(y, m, d) {
  return isValidDate(y, m, d) ? WEEKDAYS[weekdayOf(toDayNumber(y, m, d))] : null;
}
