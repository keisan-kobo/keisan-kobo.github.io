import test from "node:test";
import assert from "node:assert/strict";
import { kinenbi, nextBirthday, nthWeekday, weekdayOf, todayJST, parseISO, daysBetween, manAge, isValidDate } from "../src/tools/kinenbi-hizuke/calc.js";

// 根拠：国民の祝日に関する法律 第2条「敬老の日 九月の第三月曜日」（e-Gov）。
// 母の日＝5月の第2日曜、父の日＝6月の第3日曜（国立国会図書館 レファレンス協同データベース）。
// 2月29日生まれの平年は3月1日（民法143条の考え方。nenrei-hayami と同じ）。

const D = (y, m, d) => ({ y, m, d });
const pick = (y, name) => kinenbi(y).items.find((x) => x.name === name);

test("既知の日付（カレンダーとの突き合わせ）", () => {
  const want = {
    2024: [[5, 12], [6, 16], [9, 16]],
    2025: [[5, 11], [6, 15], [9, 15]],
    2026: [[5, 10], [6, 21], [9, 21]],
    2027: [[5, 9], [6, 20], [9, 20]],
  };
  for (const [y, [mo, fa, ke]] of Object.entries(want)) {
    const p = (n) => pick(+y, n);
    assert.deepEqual([p("母の日").m, p("母の日").d], mo);
    assert.deepEqual([p("父の日").m, p("父の日").d], fa);
    assert.deepEqual([p("敬老の日").m, p("敬老の日").d], ke);
  }
  assert.equal(pick(2026, "母の日").weekday, "日");
  assert.equal(pick(2026, "敬老の日").weekday, "月");
  assert.equal(pick(2026, "敬老の日").legal, true);
  assert.equal(pick(2026, "母の日").legal, false);
});

test("独立実装（1日ずつ数える）と 2020〜2100 年で一致、曜日も正しい", () => {
  const nth = (y, m, wd, n) => {
    let c = 0;
    for (let d = 1; d <= 31; d++) {
      if (new Date(Date.UTC(y, m - 1, d)).getUTCDay() === wd && ++c === n) return d;
    }
  };
  for (let y = 2020; y <= 2100; y++) {
    assert.equal(pick(y, "母の日").d, nth(y, 5, 0, 2));
    assert.equal(pick(y, "父の日").d, nth(y, 6, 0, 3));
    assert.equal(pick(y, "敬老の日").d, nth(y, 9, 1, 3));
    assert.ok(pick(y, "母の日").d >= 8 && pick(y, "母の日").d <= 14);
    assert.ok(pick(y, "父の日").d >= 15 && pick(y, "父の日").d <= 21);
    assert.ok(pick(y, "敬老の日").d >= 15 && pick(y, "敬老の日").d <= 21);
  }
});

test("曜日の基準：2026-12-07 は月曜、2000-01-01 は土曜", () => {
  assert.equal(weekdayOf(2026, 12, 7), 1);
  assert.equal(weekdayOf(2000, 1, 1), 6);
  assert.equal(nthWeekday(2026, 9, 1, 3), 21);
});

test("基準日からの日数：2026-12-07 から 2026 の母の日は 211 日前、2027 の母の日は 153 日後", () => {
  assert.equal(kinenbi(2026, D(2026, 12, 7)).items[0].daysFromBase, -211);
  assert.equal(kinenbi(2027, D(2026, 12, 7)).items[0].daysFromBase, daysBetween(D(2026, 12, 7), D(2027, 5, 9)));
  assert.equal(daysBetween(D(2026, 12, 7), D(2027, 5, 9)), 153);
});

test("年の範囲外・非整数は不可", () => {
  assert.equal(kinenbi(2019).valid, false);
  assert.equal(kinenbi(2101).valid, false);
  assert.equal(kinenbi(2026.5).valid, false);
  assert.equal(kinenbi(NaN).valid, false);
});

test("誕生日：1990-05-20 生まれ、基準 2026-12-07 → 2027-05-20（木）まで 164 日、27歳、現在 36歳", () => {
  const r = nextBirthday({ birth: D(1990, 5, 20), today: D(2026, 12, 7) });
  assert.deepEqual(r.next, D(2027, 5, 20));
  assert.equal(r.days, 164);
  assert.equal(r.weekday, "木");
  assert.equal(r.nextAge, 37);
  assert.equal(r.manAge, 36);
  assert.equal(r.isToday, false);
});

test("誕生日当日は 0 日（今日）。前日は 1 日、翌日は約1年後", () => {
  const b = D(1990, 5, 20);
  const t = nextBirthday({ birth: b, today: D(2026, 5, 20) });
  assert.equal(t.days, 0);
  assert.equal(t.isToday, true);
  assert.equal(t.nextAge, 36);
  assert.equal(t.manAge, 36);
  assert.equal(nextBirthday({ birth: b, today: D(2026, 5, 19) }).days, 1);
  assert.equal(nextBirthday({ birth: b, today: D(2026, 5, 21) }).days, 364);
  assert.equal(nextBirthday({ birth: b, today: D(2026, 5, 21) }).nextAge, 37);
});

test("年またぎ：12/31 生まれの翌日、1/1 生まれ", () => {
  assert.equal(nextBirthday({ birth: D(2000, 12, 31), today: D(2026, 1, 1) }).days, 364);
  assert.equal(nextBirthday({ birth: D(2000, 1, 1), today: D(2026, 12, 31) }).days, 1);
});

test("2月29日生まれ：平年は3月1日。うるう年は2月29日", () => {
  const b = D(2000, 2, 29);
  // 平年へ向かう：2026-12-07 → 2027-03-01（月）
  const r = nextBirthday({ birth: b, today: D(2026, 12, 7) });
  assert.deepEqual(r.next, D(2027, 3, 1));
  assert.equal(r.days, 84);
  assert.equal(r.weekday, "月");
  assert.equal(r.nextAge, 27);
  assert.equal(r.manAge, 26);
  assert.equal(r.feb29, true);
  assert.equal(r.feb29Shifted, true);
  // 平年の 2/28 は前日（1日）、3/1 は当日（0日）、満年齢は 3/1 に加わる
  assert.equal(nextBirthday({ birth: b, today: D(2027, 2, 28) }).days, 1);
  const d0 = nextBirthday({ birth: b, today: D(2027, 3, 1) });
  assert.equal(d0.days, 0);
  assert.equal(d0.isToday, true);
  assert.equal(d0.manAge, 27);
  assert.equal(manAge(b, D(2027, 2, 28)), 26);
  // うるう年（2028）は 2/29
  const l = nextBirthday({ birth: b, today: D(2027, 12, 7) });
  assert.deepEqual(l.next, D(2028, 2, 29));
  assert.equal(l.feb29Shifted, false);
  assert.equal(l.weekday, "火");
  assert.equal(nextBirthday({ birth: b, today: D(2028, 2, 29) }).days, 0);
  assert.equal(nextBirthday({ birth: b, today: D(2028, 2, 28) }).days, 1);
  // 2月29日生まれ以外では feb29 は false
  assert.equal(nextBirthday({ birth: D(2000, 3, 1), today: D(2026, 12, 7) }).feb29, false);
});

test("生年月日が基準日と同じ日：0歳、今日。未来の生年月日・不正な日付は不可", () => {
  const r = nextBirthday({ birth: D(2026, 12, 7), today: D(2026, 12, 7) });
  assert.equal(r.valid, true);
  assert.equal(r.days, 0);
  assert.equal(r.manAge, 0);
  assert.equal(nextBirthday({ birth: D(2026, 12, 8), today: D(2026, 12, 7) }).valid, false);
  assert.equal(nextBirthday({ birth: D(2001, 2, 29), today: D(2026, 12, 7) }).valid, false);
  assert.equal(nextBirthday({ birth: null, today: D(2026, 12, 7) }).valid, false);
  assert.equal(nextBirthday({ birth: D(1700, 1, 1), today: D(2026, 12, 7) }).valid, false);
  assert.equal(isValidDate(2028, 2, 29), true);
  assert.equal(isValidDate(2100, 2, 29), false);
});

test("日本時間の今日：UTC 2026-12-06 16:00 はもう JST の 12/07", () => {
  assert.deepEqual(todayJST(new Date("2026-12-06T16:00:00Z")), D(2026, 12, 7));
  assert.deepEqual(todayJST(new Date("2026-12-06T14:59:59Z")), D(2026, 12, 6));
  assert.deepEqual(todayJST(new Date("2026-12-31T15:00:00Z")), D(2027, 1, 1));
});

test("parseISO：実在しない日付・形式違いは null", () => {
  assert.deepEqual(parseISO("2026-12-07"), D(2026, 12, 7));
  assert.equal(parseISO("2026-02-30"), null);
  assert.equal(parseISO("2026-2-3"), null);
  assert.equal(parseISO(""), null);
  assert.equal(parseISO(undefined), null);
});
