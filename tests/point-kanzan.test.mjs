import test from "node:test";
import assert from "node:assert/strict";
import { toYen, calcRow, calcAll, daysBetween, todayJST, bucketOf, parseDecimal } from "../src/tools/point-kanzan/calc.js";

const TODAY = "2026-12-07";

test("円換算：整数レート・小数レート（0.5円・1.2円・1.5円）", () => {
  assert.equal(toYen(1200, 1), 1200);
  assert.equal(toYen("15000", "1.5"), 22500);
  assert.equal(toYen(1000, 1.2), 1200);
  assert.equal(toYen(5, 1.2), 6); // 浮動小数点では 6.000000000000001
  assert.equal(toYen(333, 0.5), 166); // 166.5 → 切り捨て
  assert.equal(toYen(1, 0.5), 0); // 0.5 → 0
});

test("浮動小数点の誤差で1円ずれない（100×1.15、3×0.1、1.1×100）", () => {
  assert.equal(toYen(100, 1.15), 115); // 浮動小数点では 114.99999999999999
  assert.equal(toYen(30, 0.1), 3);
  assert.equal(toYen(3, 0.1), 0); // 0.3円
  assert.equal(toYen("1.1", "100"), 110);
  assert.equal(toYen(0.7, 10), 7);
  assert.equal(toYen("1.000001", "999999"), 999999); // 999999.999999
});

test("0 と 空欄と負", () => {
  assert.equal(toYen(0, 1.5), 0);
  assert.equal(toYen(100, 0), 0);
  assert.ok(Number.isNaN(toYen("", 1)));
  assert.ok(Number.isNaN(toYen(-1, 1)));
  assert.ok(Number.isNaN(toYen(100, -0.5)));
  assert.ok(Number.isNaN(toYen("abc", 1)));
  assert.ok(Number.isNaN(toYen(NaN, 1)));
  assert.ok(Number.isNaN(toYen(Infinity, 1)));
  assert.ok(Number.isNaN(toYen("1e3", 1)));
});

test("桁数の上限と全角・カンマ", () => {
  assert.equal(toYen("１，２００", "１．５"), 1800);
  assert.ok(Number.isNaN(toYen("1000000000", 1))); // 10桁
  assert.equal(toYen("999999999", "999999"), 999998999000001); // 上限どうしでも安全な整数の範囲
  assert.ok(Number.isNaN(toYen(1, "0.0000001"))); // 小数7桁
  assert.equal(parseDecimal("007", 9).int, 7n);
});

test("全部空欄の行は skip、片方だけは invalid", () => {
  assert.equal(calcRow({ name: "", balance: "", rate: "", expiry: "" }, TODAY).status, "skip");
  assert.equal(calcRow({ name: "A", balance: "", rate: "", expiry: "" }, TODAY).status, "invalid");
  assert.equal(calcRow({ name: "A", balance: "100", rate: "", expiry: "" }, TODAY).status, "invalid");
  assert.equal(calcRow({ name: "A", balance: "", rate: "1", expiry: "" }, TODAY).status, "invalid");
  assert.equal(calcRow({ name: "A", balance: "-5", rate: "1" }, TODAY).status, "invalid");
});

test("期限なしの行：days は null、区分は none", () => {
  const r = calcRow({ name: "A", balance: "100", rate: "1", expiry: "" }, TODAY);
  assert.equal(r.status, "ok");
  assert.equal(r.days, null);
  assert.equal(r.bucket, "none");
  assert.equal(r.yen, 100);
});

test("期限当日は 0 日（期限切れにしない）、翌日は期限切れ", () => {
  const same = calcRow({ balance: "100", rate: "1", expiry: "2026-12-07" }, TODAY);
  assert.equal(same.days, 0);
  assert.equal(same.bucket, "within30");
  const prev = calcRow({ balance: "100", rate: "1", expiry: "2026-12-06" }, TODAY);
  assert.equal(prev.days, -1);
  assert.equal(prev.bucket, "expired");
});

test("区分の境界：30日・31日・90日・91日", () => {
  assert.equal(bucketOf(30), "within30");
  assert.equal(bucketOf(31), "within90");
  assert.equal(bucketOf(90), "within90");
  assert.equal(bucketOf(91), "later");
  assert.equal(daysBetween(TODAY, "2027-01-06"), 30);
  assert.equal(daysBetween(TODAY, "2027-03-07"), 90);
});

test("日付誤り：2月30日・形式違い・13月", () => {
  for (const bad of ["2027-02-30", "2027-02-29", "2026/12/31", "2026-13-01", "abc", "2026-12-7"]) {
    const r = calcRow({ balance: "100", rate: "1", expiry: bad }, TODAY);
    assert.equal(r.status, "invalid", bad);
  }
  assert.equal(calcRow({ balance: "1", rate: "1", expiry: "2028-02-29" }, TODAY).status, "ok"); // うるう日
});

test("年またぎ・うるう年の日数", () => {
  assert.equal(daysBetween("2026-12-31", "2027-01-01"), 1);
  assert.equal(daysBetween("2027-12-31", "2028-03-01"), 61); // 2028 はうるう年
});

test("タイムゾーン：今日は日本時間で決まる", () => {
  // UTC 2026-12-06 15:00 ＝ JST 2026-12-07 00:00
  assert.equal(todayJST(new Date("2026-12-06T15:00:00Z")), "2026-12-07");
  assert.equal(todayJST(new Date("2026-12-06T14:59:59Z")), "2026-12-06");
  assert.equal(todayJST(new Date("2026-12-31T15:00:00Z")), "2027-01-01");
  assert.equal(todayJST(new Date("2027-02-28T23:30:00+09:00")), "2027-02-28");
});

test("全体：合計・区分ごとの件数と金額・並び", () => {
  const items = [
    { name: "後", balance: "1000", rate: "1", expiry: "2027-03-01" }, // 84日 → within90
    { name: "なし", balance: "500", rate: "0.5", expiry: "" }, // 250円
    { name: "切れ", balance: "300", rate: "1.2", expiry: "2026-12-01" }, // 360円, -6日
    { name: "近", balance: "15000", rate: "1.5", expiry: "2026-12-20" }, // 22500円, 13日
    { name: "", balance: "", rate: "", expiry: "" }, // skip
    { name: "不正", balance: "x", rate: "1", expiry: "" },
    { name: "遠", balance: "10", rate: "1", expiry: "2028-01-01" },
  ];
  const r = calcAll(items, TODAY);
  assert.equal(r.okCount, 5);
  assert.equal(r.invalidCount, 1);
  assert.equal(r.totalYen, 1000 + 250 + 360 + 22500 + 10);
  assert.equal(r.activeYen, r.totalYen - 360);
  assert.deepEqual(r.buckets.expired, { count: 1, yen: 360 });
  assert.deepEqual(r.buckets.within30, { count: 1, yen: 22500 });
  assert.deepEqual(r.buckets.within90, { count: 1, yen: 1000 });
  assert.deepEqual(r.buckets.later, { count: 1, yen: 10 });
  assert.deepEqual(r.buckets.none, { count: 1, yen: 250 });
  assert.deepEqual(r.rows.map((x) => x.name), ["切れ", "近", "後", "遠", "なし", "不正"]);
});

test("同じ日数は入力順、全部空欄なら行なし", () => {
  const r = calcAll([
    { name: "B", balance: "1", rate: "1", expiry: "2026-12-10" },
    { name: "A", balance: "1", rate: "1", expiry: "2026-12-10" },
  ], TODAY);
  assert.deepEqual(r.rows.map((x) => x.name), ["B", "A"]);
  const e = calcAll([{ name: "", balance: "", rate: "", expiry: "" }], TODAY);
  assert.equal(e.rows.length, 0);
  assert.equal(e.totalYen, 0);
});
