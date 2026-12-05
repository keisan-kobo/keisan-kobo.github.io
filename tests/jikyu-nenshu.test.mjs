import test from "node:test";
import assert from "node:assert/strict";
import { convert, wallStatus, WALLS } from "../src/tools/jikyu-nenshu/calc.js";

// 根拠：換算は定義式（日給=時給×時間、月給=日給×日数、年収=月給×(12+賞与月数)）。壁の金額は国税庁 No.1410/1199、日本年金機構（令和8年4月・10月の案内）。

const W = { hoursPerDay: 8, daysPerMonth: 20 };
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);

test("時給1,200円・8時間・月20日・賞与なし：日給9,600、月給192,000、年収2,304,000", () => {
  const r = convert({ from: "hourly", amount: 1200, ...W });
  assert.deepEqual([r.daily, r.monthly, r.annual], [9600, 192000, 2304000]);
  near(r.daysPerWeek, 240 / 52); // 約4.615日
  near(r.weekly, 9600 * 240 / 52); // 約44,308円
  near(r.hoursPerWeek, 8 * 240 / 52);
  assert.equal(r.hoursPerYear, 1920);
});

test("年収400万円・賞与2か月・月20日・8時間：月給285,714.29、時給1,785.71（本文の例）", () => {
  const r = convert({ from: "annual", amount: 4000000, ...W, bonusMonths: 2 });
  near(r.monthly, 4000000 / 14);
  near(r.hourly, 4000000 / 14 / 160);
  assert.equal(Math.round(r.monthly), 285714);
  assert.equal(Math.round(r.hourly), 1786);
});

test("月給20万円・8時間・月21日 → 時給 1,190.48、年収240万円", () => {
  const r = convert({ from: "monthly", amount: 200000, hoursPerDay: 8, daysPerMonth: 21 });
  near(r.hourly, 200000 / 168);
  near(r.annual, 2400000);
});

test("日給8,000円・6時間 → 時給1,333.33、月22日で月給176,000", () => {
  const r = convert({ from: "daily", amount: 8000, hoursPerDay: 6, daysPerMonth: 22 });
  near(r.hourly, 8000 / 6);
  near(r.monthly, 176000);
});

test("4通りの入力から同じ働き方・同じ時給で往復しても一致（換算の一貫性）", () => {
  const base = convert({ from: "hourly", amount: 1537.5, hoursPerDay: 7.5, daysPerMonth: 19, bonusMonths: 3.5, weeks: 52 });
  for (const k of ["hourly", "daily", "monthly", "annual"]) {
    const r = convert({ from: k, amount: base[k], hoursPerDay: 7.5, daysPerMonth: 19, bonusMonths: 3.5, weeks: 52 });
    for (const q of ["hourly", "daily", "monthly", "annual", "weekly"]) near(r[q], base[q], 1e-6);
  }
});

test("金額0は有効（すべて0）、空欄・負・非数は無効", () => {
  const z = convert({ from: "hourly", amount: 0, ...W });
  assert.equal(z.valid, true);
  assert.deepEqual([z.daily, z.monthly, z.annual], [0, 0, 0]);
  assert.equal(convert({ from: "hourly", amount: "", ...W }).valid, false);
  assert.equal(convert({ from: "hourly", amount: -1, ...W }).valid, false);
  assert.equal(convert({ from: "hourly", amount: "x", ...W }).valid, false);
  assert.equal(convert({ from: "nope", amount: 1, ...W }).valid, false);
});

test("働き方の境界：時間0・24超、日数0・32、週0・54、賞与25か月は無効。24時間・31日・53週・24か月は有効", () => {
  const ok = { from: "hourly", amount: 1000 };
  assert.equal(convert({ ...ok, hoursPerDay: 0, daysPerMonth: 20 }).valid, false);
  assert.equal(convert({ ...ok, hoursPerDay: 24.1, daysPerMonth: 20 }).valid, false);
  assert.equal(convert({ ...ok, hoursPerDay: 8, daysPerMonth: 0 }).valid, false);
  assert.equal(convert({ ...ok, hoursPerDay: 8, daysPerMonth: 32 }).valid, false);
  assert.equal(convert({ ...ok, ...W, weeks: 0 }).valid, false);
  assert.equal(convert({ ...ok, ...W, weeks: 54 }).valid, false);
  assert.equal(convert({ ...ok, ...W, bonusMonths: 25 }).valid, false);
  const m = convert({ ...ok, hoursPerDay: 24, daysPerMonth: 31, weeks: 53, bonusMonths: 24 });
  assert.equal(m.valid, true);
  assert.equal(m.annual, 1000 * 24 * 31 * 36);
});

test("年収の壁の金額と判定の境界（160万/178万は超えたら、130万/150万/180万は到達で）", () => {
  assert.deepEqual([WALLS.tax2025, WALLS.tax2026, WALLS.dependent, WALLS.dependent1923, WALLS.dependent60], [1600000, 1780000, 1300000, 1500000, 1800000]);
  assert.equal(WALLS.tax2025, 650000 + 950000); // 給与所得控除の最低保障65万＋基礎控除95万
  assert.equal(WALLS.tax2026, 740000 + 1040000); // 74万＋104万
  const s = (a) => wallStatus(a);
  assert.equal(s(1600000).tax2025, false);
  assert.equal(s(1600001).tax2025, true);
  assert.equal(s(1780000).tax2026, false);
  assert.equal(s(1780001).tax2026, true);
  assert.equal(s(1299999).dependent, false);
  assert.equal(s(1300000).dependent, true);
  assert.equal(s(1499999).dependent1923, false);
  assert.equal(s(1500000).dependent1923, true);
  assert.equal(s(1800000).dependent60, true);
  assert.equal(s(0).tax2026, false);
});
