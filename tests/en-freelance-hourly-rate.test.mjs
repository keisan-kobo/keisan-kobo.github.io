import test from "node:test";
import assert from "node:assert/strict";
import { hourlyRate } from "../src/en/tools/freelance-hourly-rate/calc.js";

const close = (a, b, eps = 0.01) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const base = { takeHome: 80000, expenses: 6000, taxPct: 30, weeksOff: 5, hoursPerWeek: 40, daysPerWeek: 5, billablePct: 60 };

test("本文の例：利益114,285.71、売上120,285.71、1,128h、約106.64/時", () => {
  const r = hourlyRate(base);
  close(r.profit, 114285.714);
  close(r.revenue, 120285.714);
  assert.equal(r.billableHours, 1128);
  close(r.hourly, 106.636, 0.001);
  close(r.billablePerDay, 4.8, 1e-12);
  close(r.daily, 106.636 * 4.8, 0.01);
});

test("税0%・経費0・休み0・稼働100%：52,000/2,080 = 25", () => {
  const r = hourlyRate({ ...base, takeHome: 52000, expenses: 0, taxPct: 0, weeksOff: 0, billablePct: 100 });
  assert.equal(r.hourly, 25);
  assert.equal(r.daily, 200);
  assert.equal(r.monthlyRevenue, 52000 / 12);
});

test("空欄の経費・税・休暇は0扱い", () => {
  const r = hourlyRate({ takeHome: 52000, hoursPerWeek: 40, daysPerWeek: 5, billablePct: 100 });
  assert.equal(r.valid, true);
  assert.equal(r.hourly, 52000 / (52 * 40));
});

test("境界：休暇 51 は有効（1週）、52 は無効", () => {
  const r = hourlyRate({ ...base, weeksOff: 51 });
  assert.equal(r.valid, true);
  assert.equal(r.weeks, 1);
  assert.equal(hourlyRate({ ...base, weeksOff: 52 }).valid, false);
  assert.equal(hourlyRate({ ...base, weeksOff: 53 }).valid, false);
});

test("境界：税 99% は有効（利益 = 100倍）、100% 以上は無効", () => {
  const r = hourlyRate({ ...base, taxPct: 99 });
  close(r.profit, 8000000, 1e-6);
  assert.equal(hourlyRate({ ...base, taxPct: 100 }).valid, false);
  assert.equal(hourlyRate({ ...base, taxPct: -1 }).valid, false);
});

test("境界：稼働率 0／101 は無効、100 は有効。日数 0／8 無効、7 有効", () => {
  assert.equal(hourlyRate({ ...base, billablePct: 0 }).valid, false);
  assert.equal(hourlyRate({ ...base, billablePct: 101 }).valid, false);
  assert.equal(hourlyRate({ ...base, billablePct: 100 }).valid, true);
  assert.equal(hourlyRate({ ...base, daysPerWeek: 0 }).valid, false);
  assert.equal(hourlyRate({ ...base, daysPerWeek: 8 }).valid, false);
  assert.equal(hourlyRate({ ...base, daysPerWeek: 7 }).valid, true);
});

test("無効：希望手取り 0・空・負、週時間 0・空、経費負", () => {
  assert.equal(hourlyRate({ ...base, takeHome: 0 }).valid, false);
  assert.equal(hourlyRate({ ...base, takeHome: "" }).valid, false);
  assert.equal(hourlyRate({ ...base, takeHome: -1 }).valid, false);
  assert.equal(hourlyRate({ ...base, hoursPerWeek: 0 }).valid, false);
  assert.equal(hourlyRate({ ...base, hoursPerWeek: "" }).valid, false);
  assert.equal(hourlyRate({ ...base, expenses: -1 }).valid, false);
});

test("式の一貫性：算出した時給×稼働時間 = 売上、売上-経費 = 利益、利益×(1-税) = 手取り", () => {
  const r = hourlyRate({ takeHome: 123456, expenses: 7890, taxPct: 27.5, weeksOff: 6.5, hoursPerWeek: 37.5, daysPerWeek: 4, billablePct: 55 });
  close(r.hourly * r.billableHours, r.revenue, 1e-6);
  close(r.revenue - 7890, r.profit, 1e-6);
  close(r.profit * (1 - 0.275), 123456, 1e-6);
});

test("極端値：手取り10億でも有限、稼働率1%", () => {
  const r = hourlyRate({ ...base, takeHome: 1e9, billablePct: 1 });
  assert.ok(Number.isFinite(r.hourly) && r.hourly > 0);
});
