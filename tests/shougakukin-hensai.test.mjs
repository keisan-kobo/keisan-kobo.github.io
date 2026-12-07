import test from "node:test";
import assert from "node:assert/strict";
import { simulate, ymAt } from "../src/tools/shougakukin-hensai/calc.js";
import { simulate as loanSim } from "../src/tools/loan-hensai/calc.js";

// 手計算：12万円・12回・年12%（月利1%）。月額 = round(120000*0.01/(1-1.01^-12)) = round(10661.85) = 10662
test("手計算：12万円・12回・年12%", () => {
  const r = simulate({ principal: 120000, rate: 12, count: 12, startYear: 2027, startMonth: 10 });
  assert.equal(r.valid, true);
  assert.equal(r.payment, 10662);
  assert.equal(r.years[0].interest + r.years[1].interest, r.totalInterest);
  assert.equal(r.total, 120000 + r.totalInterest);
  assert.equal(r.balance ?? 0, 0);
  assert.equal(r.years[r.years.length - 1].balance, 0);
});

test("loan-hensai（元利均等）と同じ結果", () => {
  for (const [pr, rate, n] of [[3000000, 1, 180], [2400000, 0.5, 240], [7777777, 2.3, 100]]) {
    const a = simulate({ principal: pr, rate, count: n, startYear: 2027, startMonth: 4 });
    const b = loanSim({ principal: pr, rate, term: n, unit: "month", method: "equal" });
    assert.equal(a.payment, b.first);
    assert.equal(a.totalInterest, b.totalInterest);
    assert.equal(a.last, b.last);
  }
});

test("無利子：10万円・7回 → 14,286円、最終回 14,284円、利息0", () => {
  const r = simulate({ principal: 100000, rate: 0, count: 7, startYear: 2027, startMonth: 1 });
  assert.equal(r.payment, 14286);
  assert.equal(r.last, 14284);
  assert.equal(r.totalInterest, 0);
  assert.equal(r.total, 100000);
});

test("完済年月：2027年10月開始・180回 → 2042年9月、暦年の集計", () => {
  const r = simulate({ principal: 3000000, rate: 1, count: 180, startYear: 2027, startMonth: 10 });
  assert.deepEqual(r.end, { year: 2042, month: 9 });
  assert.deepEqual(ymAt(2027, 10, 1), { year: 2027, month: 10 });
  assert.deepEqual(ymAt(2027, 10, 4), { year: 2028, month: 1 });
  assert.equal(r.years[0].year, 2027);
  assert.equal(r.years[0].count, 3);
  assert.equal(r.years[r.years.length - 1].year, 2042);
  assert.equal(r.years.reduce((s, y) => s + y.count, 0), 180);
  assert.equal(r.years.reduce((s, y) => s + y.principal, 0), 3000000);
});

test("入力チェック", () => {
  const ok = { principal: 1000000, rate: 1, count: 12, startYear: 2027, startMonth: 4 };
  assert.equal(simulate({ ...ok, principal: 0 }).valid, false);
  assert.equal(simulate({ ...ok, rate: -1 }).valid, false);
  assert.equal(simulate({ ...ok, count: 0 }).valid, false);
  assert.equal(simulate({ ...ok, count: 12.5 }).valid, false);
  assert.equal(simulate({ ...ok, startMonth: 13 }).valid, false);
  assert.equal(simulate({ ...ok, startYear: "" }).valid, false);
});
