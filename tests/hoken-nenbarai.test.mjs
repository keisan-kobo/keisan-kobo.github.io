import test from "node:test";
import assert from "node:assert/strict";
import { calcHoken, roundYen } from "../src/tools/hoken-nenbarai/calc.js";

test("年払い：手計算（月3000・年34000）", () => {
  const r = calcHoken([{ name: "a", monthly: 3000, other: 34000, mode: "yearly" }]);
  assert.equal(r.valid, true);
  const i = r.items[0];
  assert.equal(i.monthlyAnnual, 36000);
  assert.equal(i.otherAnnual, 34000);
  assert.equal(i.diffYear, 2000);
  assert.equal(i.diff10, 20000);
  assert.ok(Math.abs(i.discountRate - (2000 / 36000) * 100) < 1e-9);
  assert.equal(roundYen(i.otherPerMonth), 2833);
  assert.equal(r.diffYear, 2000);
});

test("半年払いは×2で比べる", () => {
  const r = calcHoken([{ monthly: 1000, other: 5800, mode: "half" }]);
  assert.equal(r.items[0].otherAnnual, 11600);
  assert.equal(r.items[0].diffYear, 400);
  assert.equal(r.items[0].name, "保険1");
});

test("高い場合はマイナス、割引なしは0", () => {
  assert.equal(calcHoken([{ monthly: 1000, other: 13000, mode: "yearly" }]).items[0].diffYear, -1000);
  assert.equal(calcHoken([{ monthly: 1000, other: 12000, mode: "yearly" }]).items[0].diffYear, 0);
});

test("複数行の合計と片方だけの行", () => {
  const r = calcHoken([
    { monthly: 3000, other: 34000, mode: "yearly" },
    { monthly: 1000, other: 5800, mode: "half" },
    { monthly: 500 },
    { other: 6000, mode: "yearly" },
  ]);
  assert.equal(r.monthlyAnnualSum, 36000 + 12000 + 6000);
  assert.equal(r.otherAnnualSum, 34000 + 11600 + 6000);
  assert.equal(r.bothCount, 2);
  assert.equal(r.diffYear, 2400);
  assert.equal(r.diff10, 24000);
  assert.ok(Math.abs(r.monthlyMonthlySum - 54000 / 12) < 1e-9);
  assert.ok(Math.abs(r.discountRate - (2400 / 48000) * 100) < 1e-9);
});

test("空欄・0・負・文字", () => {
  const e = calcHoken([{ monthly: NaN, other: NaN }, { monthly: "", other: undefined }, {}]);
  assert.equal(e.valid, true);
  assert.equal(e.count, 0);
  assert.equal(e.diffYear, 0);
  const z = calcHoken([{ monthly: 0, other: 0 }]);
  assert.equal(z.valid, true);
  assert.equal(z.items[0].discountRate, null);
  assert.equal(calcHoken([{ monthly: -1, other: 100 }]).valid, false);
  assert.equal(calcHoken([{ monthly: 100, other: -5 }]).valid, false);
  assert.equal(calcHoken([{ monthly: "abc" }]).valid, false);
  assert.equal(calcHoken([{ monthly: Infinity }]).valid, false);
  assert.equal(calcHoken([{ monthly: 100, other: 100, mode: "x" }]).valid, false);
  assert.equal(calcHoken([{ monthly: 2e9 }]).valid, false);
});

test("小数と浮動小数点の誤差", () => {
  const r = calcHoken([{ monthly: 0.1, other: 0.3, mode: "half" }]);
  assert.equal(r.items[0].monthlyAnnual, 1.2);
  assert.equal(r.items[0].otherAnnual, 0.6);
  assert.equal(r.items[0].diffYear, 0.6);
  const s = calcHoken([{ monthly: 0.1 }, { monthly: 0.2 }]);
  assert.equal(s.monthlyAnnualSum, 3.6);
  assert.equal(roundYen(2.5), 3);
});

test("極端に大きい値（10億円）", () => {
  const r = calcHoken([{ monthly: 1e9, other: 1e9 }]);
  assert.equal(r.valid, true);
  assert.equal(r.items[0].diffYear, 11e9);
  assert.equal(r.items[0].diff10, 11e10);
});
