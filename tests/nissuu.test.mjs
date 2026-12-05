import test from "node:test";
import assert from "node:assert/strict";
import { calcBetween, calcShift, toDayNumber, fromDayNumber, weekdayOfDate, isLeap, isValidDate, daysInMonth } from "../src/tools/nissuu/calc.js";

const D = (y, m, d) => ({ y, m, d });
const between = (a, b, inclusive = false) => calcBetween({ start: a, end: b, inclusive });
const shift = (date, n, direction = "after", countFirst = false) => calcShift({ date, n, direction, countFirst });
const ymd = (r) => `${r.y}-${r.m}-${r.d}`;

test("手計算1：両端を含まない／含む。12/6→12/7は1日／2日、同日は0日／1日", () => {
  assert.equal(between(D(2026, 12, 6), D(2026, 12, 7)).days, 1);
  assert.equal(between(D(2026, 12, 6), D(2026, 12, 7), true).days, 2);
  assert.equal(between(D(2026, 12, 6), D(2026, 12, 6)).days, 0);
  assert.equal(between(D(2026, 12, 6), D(2026, 12, 6), true).days, 1);
  const r = between(D(2026, 12, 7), D(2026, 12, 6));
  assert.equal(r.swapped, true);
  assert.equal(r.days, 1);
});

test("手計算2：うるう年の日数。1900/2000/2024/2100", () => {
  assert.deepEqual([1900, 2000, 2024, 2100, 2023, 2400].map(isLeap), [false, true, true, false, false, true]);
  assert.equal(between(D(2024, 2, 28), D(2024, 3, 1)).days, 2);
  assert.equal(between(D(2023, 2, 28), D(2023, 3, 1)).days, 1);
  assert.equal(between(D(2000, 2, 28), D(2000, 3, 1)).days, 2);
  assert.equal(between(D(1900, 2, 28), D(1900, 3, 1)).days, 1);
  assert.equal(between(D(2100, 2, 28), D(2100, 3, 1)).days, 1);
  assert.equal(between(D(2024, 1, 1), D(2025, 1, 1)).days, 366);
  assert.equal(between(D(2025, 1, 1), D(2026, 1, 1)).days, 365);
  assert.equal(between(D(1900, 1, 1), D(1901, 1, 1)).days, 365);
  assert.equal(between(D(2000, 1, 1), D(2001, 1, 1)).days, 366);
  assert.equal(isValidDate(1900, 2, 29), false);
  assert.equal(isValidDate(2000, 2, 29), true);
  assert.equal(daysInMonth(2100, 2), 28);
});

test("手計算3：曜日（1970-01-01=木、2000-01-01=土、2024-02-29=木、2026-12-06=日、2000-02-29=火）", () => {
  assert.equal(weekdayOfDate(1970, 1, 1), "木");
  assert.equal(weekdayOfDate(2000, 1, 1), "土");
  assert.equal(weekdayOfDate(2024, 2, 29), "木");
  assert.equal(weekdayOfDate(2026, 12, 6), "日");
  assert.equal(weekdayOfDate(2000, 2, 29), "火");
  assert.equal(weekdayOfDate(1969, 12, 31), "水");
  assert.equal(weekdayOfDate(1900, 1, 1), "月");
  assert.equal(weekdayOfDate(2023, 2, 29), null);
  assert.equal(toDayNumber(1970, 1, 1), 0);
  assert.equal(toDayNumber(2000, 1, 1), 10957);
  assert.deepEqual(fromDayNumber(10957), { y: 2000, m: 1, d: 1 });
});

test("手計算4：○日後・○日前。起算日の翌日を1日目／起算日を1日目", () => {
  assert.equal(ymd(shift(D(2026, 12, 6), 100)), "2027-3-16"); // 12月25日残り＋1月31＋2月28＋3月16 → 25+31+28+16=100
  assert.equal(ymd(shift(D(2026, 12, 6), 100, "after", true)), "2027-3-15");
  assert.equal(ymd(shift(D(2026, 12, 6), 0)), "2026-12-6");
  assert.equal(ymd(shift(D(2026, 12, 6), 0, "after", true)), "2026-12-6");
  assert.equal(ymd(shift(D(2026, 12, 6), 1)), "2026-12-7");
  assert.equal(ymd(shift(D(2026, 12, 6), 1, "after", true)), "2026-12-6");
  assert.equal(ymd(shift(D(2026, 12, 6), 6, "before")), "2026-11-30");
  assert.equal(shift(D(2026, 12, 6), 100).weekday, "火"); // 2027-03-16 は火曜（100日=14週+2日、日+2）
  assert.equal(shift(D(2026, 12, 6), 7).weekday, "日");
});

test("手計算5：年末年始・月末・うるう日またぎ", () => {
  assert.equal(ymd(shift(D(2026, 12, 31), 1)), "2027-1-1");
  assert.equal(ymd(shift(D(2027, 1, 1), 1, "before")), "2026-12-31");
  assert.equal(ymd(shift(D(2026, 1, 31), 1)), "2026-2-1");
  assert.equal(ymd(shift(D(2024, 2, 28), 1)), "2024-2-29");
  assert.equal(ymd(shift(D(2024, 2, 28), 2)), "2024-3-1");
  assert.equal(ymd(shift(D(2023, 2, 28), 1)), "2023-3-1");
  assert.equal(ymd(shift(D(2024, 2, 29), 365)), "2025-2-28");
  assert.equal(ymd(shift(D(2024, 2, 29), 366)), "2025-3-1");
  assert.equal(ymd(shift(D(2100, 2, 28), 1)), "2100-3-1");
  assert.equal(ymd(shift(D(2000, 3, 1), 1, "before")), "2000-2-29");
  assert.equal(between(D(2026, 12, 31), D(2027, 1, 1)).days, 1);
  assert.equal(between(D(2026, 1, 31), D(2026, 3, 1)).days, 29);
});

test("手計算6：平日数（祝日なし）。月〜金のみ", () => {
  // 2026-12-07(月)〜2026-12-11(金)：開始日12/6(日)の翌日から → 含まない 12/6→12/11 = 5日・平日5
  const a = between(D(2026, 12, 6), D(2026, 12, 11));
  assert.equal(a.days, 5);
  assert.equal(a.weekdaysOnly, 5);
  // 12/6(日)〜12/13(日) 含まない：7日、12/7〜12/13 の平日5
  assert.equal(between(D(2026, 12, 6), D(2026, 12, 13)).weekdaysOnly, 5);
  // 含む：12/6〜12/13 の8日、平日5
  const inc = between(D(2026, 12, 6), D(2026, 12, 13), true);
  assert.equal(inc.days, 8);
  assert.equal(inc.weekdaysOnly, 5);
  // 同日が日曜：含む=1日・平日0、平日(月曜)：平日1
  assert.equal(between(D(2026, 12, 6), D(2026, 12, 6), true).weekdaysOnly, 0);
  assert.equal(between(D(2026, 12, 7), D(2026, 12, 7), true).weekdaysOnly, 1);
  assert.equal(between(D(2026, 12, 6), D(2026, 12, 6)).weekdaysOnly, 0);
  // 2026年1年間(含む)：365日、平日 = 52*5 + 1（1/1が木曜、余り1日=木）= 261
  assert.equal(between(D(2026, 1, 1), D(2026, 12, 31), true).weekdaysOnly, 261);
  // 週数
  const w = between(D(2026, 12, 6), D(2026, 12, 20));
  assert.deepEqual([w.days, w.weeks, w.restDays], [14, 2, 0]);
  assert.deepEqual([between(D(2026, 12, 6), D(2026, 12, 22)).weeks, between(D(2026, 12, 6), D(2026, 12, 22)).restDays], [2, 2]);
});

test("手計算7：極端な値と不正入力", () => {
  assert.equal(between(D(1000, 1, 1), D(9999, 12, 31)).valid, true);
  assert.equal(between(D(999, 12, 31), D(2000, 1, 1)).valid, false);
  assert.equal(between(D(2000, 1, 1), D(10000, 1, 1)).valid, false);
  assert.equal(between(D(2023, 2, 29), D(2024, 1, 1)).valid, false);
  assert.equal(between(D(NaN, 1, 1), D(2024, 1, 1)).valid, false);
  // 1000-01-01〜9999-12-31 の日数：グレゴリオ暦で 9000年と365日... 独立計算
  let days = 0;
  for (let y = 1000; y < 9999; y++) days += isLeap(y) ? 366 : 365;
  days += 364; // 12/31 は 1/1 から364日後
  assert.equal(between(D(1000, 1, 1), D(9999, 12, 31)).days, days);
  assert.equal(shift(D(2026, 12, 6), -1).valid, false);
  assert.equal(shift(D(2026, 12, 6), 1.5).valid, false);
  assert.equal(shift(D(2026, 12, 6), NaN).valid, false);
  assert.equal(shift(D(9999, 12, 31), 1).valid, false);
  assert.equal(shift(D(1000, 1, 1), 1, "before").valid, false);
  assert.equal(shift(D(2026, 12, 6), 3000001).valid, false);
  assert.equal(shift(D(2026, 12, 6), 365, "before").y, 2025);
});
