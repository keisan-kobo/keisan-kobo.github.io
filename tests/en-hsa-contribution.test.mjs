import test from "node:test";
import assert from "node:assert/strict";
import { hsa, LIMITS, CATCH_UP } from "../src/en/tools/hsa-contribution/calc.js";

const close = (a, b, eps = 0.005) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("定数：Rev. Proc. 2025-19 sec 2.01(1) 4,400 / 8,750、26 USC 223(b)(3) catch-up 1,000", () => {
  assert.deepEqual(LIMITS, { self: 4400, family: 8750 });
  assert.equal(CATCH_UP, 1000);
});

test("self 12か月 55歳未満 → 4,400、family → 8,750", () => {
  assert.equal(hsa({ coverage: "self" }).limit, 4400);
  assert.equal(hsa({ coverage: "family" }).limit, 8750);
  assert.equal(hsa({ coverage: "family", age55: true }).limit, 9750);
});

test("本文の例：self・57歳・雇用主500・自分3,000 → 上限5,400、枠4,900、残1,900、節税660、残り満額418", () => {
  const r = hsa({ coverage: "self", age55: true, employer: 500, payroll: 3000, rate: 22 });
  close(r.limit, 5400); close(r.room, 4900); close(r.remaining, 1900);
  close(r.savingsNow, 660); close(r.savingsRemaining, 418); close(r.excess, 0);
});

test("月割り：self 6か月 = 2,200、55歳+6か月 = 5,400x6/12 = 2,700（Pub 969 の例と同じ式）、1か月 = 366.67", () => {
  close(hsa({ months: 6 }).limit, 2200);
  close(hsa({ months: 6, age55: true }).limit, 2700);
  close(hsa({ months: 1 }).limit, 4400 / 12);
});

test("last-month rule：1か月でも全年額 4,400、family+55歳 9,750", () => {
  assert.equal(hsa({ months: 1, lastMonthRule: true }).limit, 4400);
  assert.equal(hsa({ months: 3, lastMonthRule: true, coverage: "family", age55: true }).limit, 9750);
});

test("超過：雇用主5,000のみ self → 枠0、超過600", () => {
  const r = hsa({ employer: 5000 });
  assert.equal(r.room, 0); close(r.excess, 600); assert.equal(r.deductible, 0);
});

test("自分の拠出が枠超え：雇用主1,000、自分4,000 → 枠3,400、控除3,400、超過600（1,000+4,000-4,400）、節税(22%)748", () => {
  const r = hsa({ employer: 1000, direct: 4000, rate: 22 });
  close(r.room, 3400); close(r.deductible, 3400); close(r.excess, 600); close(r.savingsNow, 748); assert.equal(r.remaining, 0);
});

test("payroll + direct は合算", () => {
  const r = hsa({ payroll: 1000, direct: 500, rate: 10 });
  close(r.own, 1500); close(r.savingsNow, 150); close(r.remaining, 2900);
});

test("空欄 → months=12・金額0・税率0。不正値 → invalid", () => {
  const r = hsa({});
  assert.equal(r.valid, true); assert.equal(r.limit, 4400); assert.equal(r.savingsNow, 0);
  assert.equal(hsa({ months: 0 }).valid, false);
  assert.equal(hsa({ months: 13 }).valid, false);
  assert.equal(hsa({ months: 1.5 }).valid, false);
  assert.equal(hsa({ employer: -1 }).valid, false);
  assert.equal(hsa({ rate: 101 }).valid, false);
});

test("極端な値：employer 1億でも壊れない", () => {
  const r = hsa({ employer: 1e8, rate: 37 });
  assert.equal(r.room, 0); close(r.excess, 1e8 - 4400);
});

test("2027：Rev. Proc. 2026-24（4,500／9,000、catch-up 1,000）", () => {
  assert.equal(hsa({ year: 2027 }).limit, 4500);
  assert.equal(hsa({ year: 2027, coverage: "family", age55: true }).limit, 10000);
  assert.equal(hsa({}).year, 2026);
});
