import test from "node:test";
import assert from "node:assert/strict";
import { gymVsHome } from "../src/en/tools/home-gym-vs-membership/calc.js";

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const sample = { monthlyFee: 40, joinFee: 50, travelPerVisit: 2, visitsPerWeek: 3, gearCost: 1500, gearYearly: 100 };

test("page example: 13 visits/month, travel $26, gym $66/month, home upkeep $8.333/month, break-even 25.14 months", () => {
  const r = gymVsHome(sample);
  assert.ok(r.ok);
  close(r.visitsPerMonth, 13);
  close(r.travelMonthly, 26);
  close(r.memberMonthly, 66);
  close(r.homeMonthly, 100 / 12);
  close(r.breakEvenMonths, 1450 / (66 - 100 / 12));
  close(r.breakEvenMonths, 25.1445, 1e-3);
  assert.equal(Math.ceil(r.breakEvenMonths - 1e-9), 26);
});
test("1/3/5-year table: gym 842/2426/4010, home 1600/1800/2000, saving -758/626/2010", () => {
  const t = gymVsHome(sample).table;
  assert.deepEqual(t.map((x) => x.years), [1, 3, 5]);
  const exp = [[842, 1600, -758], [2426, 1800, 626], [4010, 2000, 2010]];
  t.forEach((x, i) => { close(x.member, exp[i][0]); close(x.home, exp[i][1]); close(x.saving, exp[i][2]); });
});
test("at the break-even month the two cumulative totals are equal", () => {
  const r = gymVsHome(sample);
  const m = r.breakEvenMonths;
  close(50 + r.memberMonthly * m, 1500 + r.homeMonthly * m, 1e-6);
});
test("simple case: $30/month, $600 gear, nothing else -> 20 months; 1 year gym 360 vs home 600", () => {
  const r = gymVsHome({ monthlyFee: 30, gearCost: 600 });
  close(r.breakEvenMonths, 20);
  close(r.table[0].member, 360); close(r.table[0].home, 600);
  close(r.table[2].saving, 1800 - 600);
});
test("never: gym monthly cost <= upkeep per month (including equality and a free gym)", () => {
  assert.equal(gymVsHome({ monthlyFee: 8, gearCost: 500, gearYearly: 120 }).breakEvenMonths, Infinity);
  assert.equal(gymVsHome({ monthlyFee: 10, gearCost: 500, gearYearly: 120 }).breakEvenMonths, Infinity);
  assert.equal(gymVsHome({ monthlyFee: 0, gearCost: 500 }).breakEvenMonths, Infinity);
  assert.notEqual(gymVsHome({ monthlyFee: 10.01, gearCost: 500, gearYearly: 120 }).breakEvenMonths, Infinity);
});
test("break-even 0 when equipment costs no more than the sign-up fee", () => {
  assert.equal(gymVsHome({ monthlyFee: 40, joinFee: 50, gearCost: 0 }).breakEvenMonths, 0);
  assert.equal(gymVsHome({ monthlyFee: 40, joinFee: 50, gearCost: 50 }).breakEvenMonths, 0);
  assert.ok(gymVsHome({ monthlyFee: 40, joinFee: 50, gearCost: 51 }).breakEvenMonths > 0);
});
test("travel: 7 visits/week x $3 -> 30.333 visits/month, $91/month; 14 visits is the limit", () => {
  const r = gymVsHome({ monthlyFee: 0, travelPerVisit: 3, visitsPerWeek: 7, gearCost: 1000 });
  close(r.visitsPerMonth, 7 * 52 / 12);
  close(r.travelMonthly, 91);
  assert.ok(gymVsHome({ monthlyFee: 1, visitsPerWeek: 14, gearCost: 1 }).ok);
  assert.equal(gymVsHome({ monthlyFee: 1, visitsPerWeek: 14.01, gearCost: 1 }).ok, false);
});
test("invalid: blank required fields, negatives, NaN, text", () => {
  for (const p of [{}, { monthlyFee: "", gearCost: 100 }, { monthlyFee: 30, gearCost: "" }, { monthlyFee: -1, gearCost: 100 }, { monthlyFee: 30, gearCost: -1 }, { monthlyFee: 30, gearCost: 100, joinFee: -5 }, { monthlyFee: NaN, gearCost: 100 }, { monthlyFee: "abc", gearCost: 100 }, { monthlyFee: 30, gearCost: 100, gearYearly: -1 }]) {
    assert.equal(gymVsHome(p).ok, false, JSON.stringify(p));
  }
});
test("extreme values stay finite", () => {
  const r = gymVsHome({ monthlyFee: 1e6, joinFee: 1e6, gearCost: 1e9, gearYearly: 1e6, travelPerVisit: 1000, visitsPerWeek: 14 });
  assert.ok(Number.isFinite(r.breakEvenMonths));
  assert.ok(r.table.every((x) => Number.isFinite(x.member) && Number.isFinite(x.home)));
});
test("fixed: no false break-even 0 when upkeep makes the home gym dearer later (gear $0, gym free, upkeep $1200/yr)", () => {
  const r = gymVsHome({ monthlyFee: 0, joinFee: 50, gearCost: 0, gearYearly: 1200 });
  assert.equal(r.breakEvenMonths, Infinity);
  assert.ok(r.table[0].saving < 0); // home gym is NOT cheaper after 1 year
});
test("equipment below the sign-up fee but dearer upkeep: home gym is cheaper for the first 5 months only", () => {
  const r = gymVsHome({ monthlyFee: 20, joinFee: 100, travelPerVisit: 0, gearCost: 50, gearYearly: 360 });
  close(r.homeCheaperUntil, 5); // (100 - 50) / (30 - 20)
  assert.equal(r.breakEvenMonths, Infinity);
  assert.equal(gymVsHome(sample).homeCheaperUntil, null);
  assert.equal(gymVsHome({ monthlyFee: 20, joinFee: 50, gearCost: 50, gearYearly: 360 }).homeCheaperUntil, null); // equal at the start: never cheaper
  assert.equal(gymVsHome({ monthlyFee: 40, joinFee: 50, gearCost: 0 }).homeCheaperUntil, null);
});
