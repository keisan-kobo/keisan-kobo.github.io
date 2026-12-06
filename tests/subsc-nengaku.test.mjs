import test from "node:test";
import assert from "node:assert/strict";
import { calcSubsc, roundYen } from "../src/tools/subsc-nengaku/calc.js";

test("周期ごとの年額換算（手計算）", () => {
  const r = calcSubsc([
    { name: "a", amount: 1000, period: "monthly" }, // 12000
    { name: "b", amount: 3000, period: "quarterly" }, // 12000
    { name: "c", amount: 5000, period: "half" }, // 10000
    { name: "d", amount: 12000, period: "yearly" }, // 12000
    { name: "e", amount: 100, period: "weekly" }, // 5200
  ]);
  assert.equal(r.valid, true);
  assert.deepEqual(r.items.map((i) => i.annual), [12000, 12000, 10000, 12000, 5200]);
  assert.equal(r.yearTotal, 51200);
  assert.ok(Math.abs(r.monthlyTotal - 51200 / 12) < 1e-9);
  assert.equal(roundYen(r.monthlyTotal), 4267);
  assert.equal(r.cancelYear, 0);
});

test("解約候補を外した場合", () => {
  const r = calcSubsc([
    { name: "a", amount: 1490, period: "monthly", cancel: true }, // 17880
    { name: "b", amount: 12000, period: "yearly", cancel: true }, // 12000
    { name: "c", amount: 500, period: "monthly" }, // 6000
  ]);
  assert.equal(r.yearTotal, 35880);
  assert.equal(r.cancelCount, 2);
  assert.equal(r.cancelYear, 29880);
  assert.equal(r.cancel10, 298800);
  assert.equal(r.remainYear, 6000);
  assert.equal(r.remainMonthly, 500);
});

test("月額換算は年額から出す（端数）", () => {
  const r = calcSubsc([{ name: "a", amount: 1000, period: "yearly" }]);
  assert.equal(r.items[0].annual, 1000);
  assert.equal(roundYen(r.items[0].monthly), 83); // 83.33
  assert.equal(roundYen(2.5), 3);
});

test("空欄の行は無視、エラー", () => {
  assert.equal(calcSubsc([{ name: "a", amount: NaN, period: "monthly" }]).valid, false);
  assert.equal(calcSubsc([{ name: "a", amount: -1, period: "monthly" }]).valid, false);
  assert.equal(calcSubsc([{ name: "a", amount: 100, period: "x" }]).valid, false);
  const r = calcSubsc([{ amount: NaN, period: "monthly" }, { amount: 0, period: "monthly" }]);
  assert.equal(r.valid, true);
  assert.equal(r.yearTotal, 0);
});
