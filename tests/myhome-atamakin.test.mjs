import test from "node:test";
import assert from "node:assert/strict";
import { calcAtamakin, bonusCount, monthsFromYM, DEFAULT_COST_RATE } from "../src/tools/myhome-atamakin/calc.js";

const base = { price: 40000000, downMode: "rate", downRate: 10, kind: "new", moving: 200000, furniture: 500000, reserve: 300000, saved: 2000000, months: 36 };

test("本文の例：自己資金700万円、(700万−200万)÷36 → 138,889円", () => {
  const r = calcAtamakin(base);
  assert.equal(r.down, 4000000);
  assert.equal(r.cost, 2000000); // 新築の初期値5%
  assert.equal(r.required, 7000000);
  assert.equal(r.shortfall, 5000000);
  assert.equal(r.monthly, 138889);
  assert.equal(r.yearly, 138889 * 12);
  assert.equal(r.borrow, 36000000);
});

test("中古の初期値は8%", () => {
  const r = calcAtamakin({ ...base, kind: "used" });
  assert.equal(DEFAULT_COST_RATE.used, 8);
  assert.equal(r.cost, 3200000);
  assert.equal(r.costSource, "default");
});

test("率を指定すると初期値より優先される", () => {
  const r = calcAtamakin({ ...base, costRate: 6 });
  assert.equal(r.cost, 2400000);
  assert.equal(r.costSource, "rate");
});

test("見積額があれば率より優先", () => {
  const r = calcAtamakin({ ...base, costRate: 6, costEstimate: 1500000 });
  assert.equal(r.cost, 1500000);
  assert.equal(r.costSource, "estimate");
  assert.equal(r.required, 4000000 + 1500000 + 1000000);
});

test("頭金を額で入れる", () => {
  const r = calcAtamakin({ ...base, downMode: "amount", downAmount: 5000000 });
  assert.equal(r.down, 5000000);
  assert.equal(r.borrow, 35000000);
  assert.equal(r.downRate, 12.5);
});

test("ボーナス上乗せ：年2回×10万円×36か月 → 6回、60万円", () => {
  assert.equal(bonusCount(36, 2), 6);
  assert.equal(bonusCount(7, 2), 1);
  const r = calcAtamakin({ ...base, bonus: 100000, bonusTimes: 2 });
  assert.equal(r.bonusTotal, 600000);
  assert.equal(r.shortfall, 4400000);
  assert.equal(r.monthly, 122223); // 4,400,000÷36 = 122,222.2…
});

test("貯金で足りる", () => {
  const r = calcAtamakin({ ...base, saved: 8000000 });
  assert.equal(r.covered, true);
  assert.equal(r.monthly, 0);
});

test("年・か月から月数", () => {
  assert.equal(monthsFromYM(2, 6), 30);
  assert.equal(monthsFromYM("", 6), 6);
});

test("入力エラー", () => {
  assert.equal(calcAtamakin({ ...base, price: "" }).valid, false);
  assert.equal(calcAtamakin({ ...base, price: 0 }).valid, false);
  assert.equal(calcAtamakin({ ...base, downRate: 101 }).valid, false);
  assert.equal(calcAtamakin({ ...base, downMode: "amount", downAmount: 50000000 }).valid, false);
  assert.equal(calcAtamakin({ ...base, months: 0 }).valid, false);
  assert.equal(calcAtamakin({ ...base, months: 601 }).valid, false);
  assert.equal(calcAtamakin({ ...base, moving: -1 }).valid, false);
  assert.equal(calcAtamakin({ ...base, bonusTimes: 1.5 }).valid, false);
});
