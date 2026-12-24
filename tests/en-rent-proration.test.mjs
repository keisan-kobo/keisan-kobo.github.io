import test from "node:test";
import assert from "node:assert/strict";
import { prorate, daysInMonth, isLeap, parseYMD } from "../src/en/tools/rent-proration/calc.js";

test("入居 12/15（31日月）：17日。実日数 822.58、30日 850、365日 838.36", () => {
  const a = prorate({ rent: 1500, date: "2026-12-15", mode: "in", method: "actual" });
  assert.equal(a.days, 17);
  assert.equal(a.amount, 822.58); // 1500/31*17
  assert.equal(prorate({ rent: 1500, date: "2026-12-15", mode: "in", method: "30" }).amount, 850);
  assert.equal(prorate({ rent: 1500, date: "2026-12-15", mode: "in", method: "365" }).amount, 838.36); // 18000/365*17
});

test("退去 12/15：15日（当日含む）。実日数 725.81", () => {
  const r = prorate({ rent: 1500, date: "2026-12-15", mode: "out", method: "actual" });
  assert.equal(r.days, 15);
  assert.equal(r.amount, 725.81);
  assert.equal(r.remainder, 774.19);
});

test("本文の例：2028-02-15 入居（閏年29日）= 15日、775.86", () => {
  const r = prorate({ rent: 1500, date: "2028-02-15", mode: "in" });
  assert.equal(r.days, 15);
  assert.equal(r.daysInMonth, 29);
  assert.equal(r.amount, 775.86);
  assert.equal(r.leapYear, true);
});

test("うるう年判定：1900平年・2000閏年・2100平年・2027平年", () => {
  assert.equal(isLeap(1900), false); assert.equal(isLeap(2000), true);
  assert.equal(isLeap(2100), false); assert.equal(isLeap(2027), false);
  assert.equal(daysInMonth(2027, 2), 28); assert.equal(daysInMonth(2028, 2), 29);
  assert.equal(parseYMD("2027-02-29"), null);
  assert.notEqual(parseYMD("2028-02-29"), null);
});

test("1日入居（実日数）は満額。月末入居は1日分", () => {
  assert.equal(prorate({ rent: 1500, date: "2027-02-01", mode: "in" }).amount, 1500);
  assert.equal(prorate({ rent: 1500, date: "2026-12-31", mode: "in" }).amount, 48.39); // 1500/31
  assert.equal(prorate({ rent: 1500, date: "2026-12-31", mode: "out" }).amount, 1500);
});

test("上限：30日方式で31日分は満額に丸める（capped=true）", () => {
  const r = prorate({ rent: 1500, date: "2026-12-01", mode: "in", method: "30" });
  assert.equal(r.raw, 1550);
  assert.equal(r.capped, true);
  assert.equal(r.amount, 1500);
  const r2 = prorate({ rent: 1500, date: "2026-12-31", mode: "out", method: "365" });
  assert.equal(r2.capped, true);
  assert.equal(r2.amount, 1500);
  assert.equal(prorate({ rent: 1500, date: "2026-12-15", mode: "in" }).capped, false);
});

test("30日方式でも、2月1日入居は1か月分（28×50 = 1,400 にしない）", () => {
  assert.equal(prorate({ rent: 1500, date: "2027-02-01", mode: "in", method: "30" }).amount, 1500); // 1日入居は1か月分
});

test("無効入力：家賃0・空・負、日付空・不正月日、未知の method は actual", () => {
  assert.equal(prorate({ rent: 0, date: "2026-12-15" }).valid, false);
  assert.equal(prorate({ rent: "", date: "2026-12-15" }).valid, false);
  assert.equal(prorate({ rent: -5, date: "2026-12-15" }).valid, false);
  assert.equal(prorate({ rent: 1500, date: "" }).valid, false);
  assert.equal(prorate({ rent: 1500, date: "2026-13-01" }).valid, false);
  assert.equal(prorate({ rent: 1500, date: "2026-04-31" }).valid, false);
  assert.equal(prorate({ rent: 1500, date: "2026-12-15", method: "x" }).method, "actual");
});

test("小数家賃・極端値：1234.56 の 30日方式 10日 = 411.52、家賃1億でも有限", () => {
  assert.equal(prorate({ rent: 1234.56, date: "2026-04-21", mode: "in", method: "30" }).amount, 411.52); // 10日 x 41.152
  assert.ok(Number.isFinite(prorate({ rent: 1e8, date: "2026-06-10", mode: "out" }).amount));
});

test("1日入居・末日退去は、どの計算方法でも1か月分", () => {
  for (const method of ["actual", "30", "365"])
    for (const [date, mode] of [["2026-11-01", "in"], ["2026-11-30", "out"], ["2027-02-01", "in"], ["2027-02-28", "out"], ["2026-12-31", "out"]]) {
      const r = prorate({ rent: 1500, date, mode, method });
      assert.equal(r.amount, 1500); assert.equal(r.fullMonth, true); assert.equal(r.remainder, 0);
    }
  assert.equal(prorate({ rent: 1500, date: "2027-02-02", mode: "in", method: "30" }).amount, 1350);
});

test("ちょうど半セント：1,580.35・5/9 退去・30日割り = 474.105 → 474.11", () => {
  const r = prorate({ rent: 1580.35, date: "2024-05-09", mode: "out", method: "30" });
  assert.equal(r.amount, 474.11);
  assert.equal(r.remainder, 1106.24);
});
