// 母の日・父の日・敬老の日の日付と、誕生日まであとの日数（純粋関数。日本時間の今日は todayJST で得る）。
// 日付は年月日の整数だけで扱う（Date は UTC の曜日・日数計算にだけ使う。端末のタイムゾーン・夏時間の影響なし）。
// 2月29日生まれ：平年は3月1日に誕生日が来るものとして扱う（nenrei-hayami と同じ。民法143条の考え方）。

export const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];
export const MIN_YEAR = 2020; // 日付の計算に使う年の範囲（現行の規定にもとづく日付）
export const MAX_YEAR = 2100;
export const MIN_BIRTH = 1868;
export const MAX_BIRTH = 2300;

export function isLeap(y) {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}
export function daysInMonth(y, m) {
  return [31, isLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
}
export function isValidDate(y, m, d) {
  return [y, m, d].every(Number.isInteger) && y >= 1 && y <= 9999 && m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m);
}
const dayNum = (y, m, d) => Date.UTC(y, m - 1, d) / 86400000;
export const weekdayOf = (y, m, d) => new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=日
export const daysBetween = (a, b) => dayNum(b.y, b.m, b.d) - dayNum(a.y, a.m, a.d);

/** その月の第 n 回目の weekday（0=日 … 6=土）の日にち */
export function nthWeekday(y, m, weekday, n) {
  const first = weekdayOf(y, m, 1);
  return 1 + ((weekday - first + 7) % 7) + (n - 1) * 7;
}

/** 今日の日付（日本時間）{y,m,d}。端末のタイムゾーンに左右されない。 */
export function todayJST(now = new Date()) {
  const s = new Date(now.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10);
  return { y: +s.slice(0, 4), m: +s.slice(5, 7), d: +s.slice(8, 10) };
}

/** "YYYY-MM-DD" → {y,m,d}。実在しなければ null */
export function parseISO(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s ?? "").trim());
  if (!m) return null;
  const p = { y: +m[1], m: +m[2], d: +m[3] };
  return isValidDate(p.y, p.m, p.d) ? p : null;
}

/**
 * その年の敬老の日（9月の第3月曜）・母の日（5月の第2日曜）・父の日（6月の第3日曜）。
 * base（基準日 {y,m,d}）があれば、基準日から何日後か（過ぎていれば負）も付ける。
 */
export function kinenbi(year, base) {
  if (!Number.isInteger(year) || year < MIN_YEAR || year > MAX_YEAR) return { valid: false, reason: `年は ${MIN_YEAR}〜${MAX_YEAR} の整数で入れてください。` };
  const mk = (name, m, weekday, n, legal) => {
    const d = nthWeekday(year, m, weekday, n);
    const o = { name, y: year, m, d, weekday: WEEKDAYS[weekday], rule: `${m}月の第${n}${WEEKDAYS[weekday]}曜日`, legal };
    if (base) o.daysFromBase = daysBetween(base, { y: year, m, d });
    return o;
  };
  return {
    valid: true,
    items: [
      mk("母の日", 5, 0, 2, false),
      mk("父の日", 6, 0, 3, false),
      mk("敬老の日", 9, 1, 3, true), // 国民の祝日（祝日法第2条）
    ],
  };
}

// 誕生日の月日（2月29日生まれの平年は3月1日）
export function birthdayIn(y, bm, bd) {
  return bm === 2 && bd === 29 && !isLeap(y) ? [3, 1] : [bm, bd];
}
const key = (m, d) => m * 100 + d;

/** 満年齢（基準日時点） */
export function manAge(birth, today) {
  const [m, d] = birthdayIn(today.y, birth.m, birth.d);
  return today.y - birth.y - (key(today.m, today.d) < key(m, d) ? 1 : 0);
}

/** 生年月日と基準日 {y,m,d} から、次の誕生日（基準日当日を含む）までを出す */
export function nextBirthday({ birth, today }) {
  const ok = (p, lo, hi) => p && isValidDate(p.y, p.m, p.d) && p.y >= lo && p.y <= hi;
  if (!ok(birth, MIN_BIRTH, MAX_BIRTH)) return { valid: false, reason: `生年月日は ${MIN_BIRTH}〜${MAX_BIRTH}年の実在する日付で入れてください。` };
  if (!ok(today, MIN_BIRTH, MAX_BIRTH)) return { valid: false, reason: "基準日が正しくありません。" };
  if (dayNum(birth.y, birth.m, birth.d) > dayNum(today.y, today.m, today.d)) return { valid: false, reason: "基準日より後の生年月日です。基準日を生年月日より後にしてください。" };
  const [m0, d0] = birthdayIn(today.y, birth.m, birth.d);
  const y = key(today.m, today.d) <= key(m0, d0) ? today.y : today.y + 1; // 当日が誕生日なら今日
  const [m, d] = birthdayIn(y, birth.m, birth.d);
  return {
    valid: true,
    manAge: manAge(birth, today),
    next: { y, m, d },
    nextAge: y - birth.y,
    days: daysBetween(today, { y, m, d }),
    weekday: WEEKDAYS[weekdayOf(y, m, d)],
    isToday: y === today.y && m === today.m && d === today.d,
    feb29: birth.m === 2 && birth.d === 29,
    feb29Shifted: birth.m === 2 && birth.d === 29 && !isLeap(y), // 次の誕生日が3月1日扱いか
    daysLived: daysBetween(birth, today),
  };
}
