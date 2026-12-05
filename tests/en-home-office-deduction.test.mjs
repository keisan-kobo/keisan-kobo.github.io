import test from "node:test";
import assert from "node:assert/strict";
import { homeOffice, RATE_PER_SQFT, MAX_SQFT } from "../src/en/tools/home-office-deduction/calc.js";

const close = (a, b, eps = 0.005) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("定数：$5、300 sq ft", () => {
  assert.equal(RATE_PER_SQFT, 5);
  assert.equal(MAX_SQFT, 300);
});

test("本文の例：150/1,800 sq ft、共通費22,700 → 簡易750、通常1,891.67、差1,141.67", () => {
  const r = homeOffice({ officeSqft: 150, homeSqft: 1800, housing: 18000, utilities: 3000, insurance: 1200, repairs: 500 });
  close(r.pct, 150 / 1800, 1e-9);
  assert.equal(r.simplified, 750);
  close(r.regular, 22700 / 12);
  assert.equal(r.better, "regular");
  close(r.difference, 22700 / 12 - 750);
});

test("300 sq ft の境界：299.9→1,499.5、300→1,500、301→1,500、400→1,500", () => {
  const f = (o) => homeOffice({ officeSqft: o, homeSqft: 2000 }).simplified;
  close(f(299.9), 1499.5);
  assert.equal(f(300), 1500);
  assert.equal(f(301), 1500);
  assert.equal(f(400), 1500);
  assert.equal(homeOffice({ officeSqft: 400, homeSqft: 2000 }).cappedSqft, true);
});

test("所得上限：600 → 簡易600、通常は上限で切り、繰越 = 超過分", () => {
  const r = homeOffice({ officeSqft: 150, homeSqft: 1500, housing: 20000, income: 600 }); // 10% -> 2,000 raw
  assert.equal(r.simplified, 600);
  assert.equal(r.simpLimited, true);
  assert.equal(r.regular, 600);
  close(r.carryover, 1400);
  assert.equal(r.regLimited, true);
});

test("所得上限 0：控除0。負の上限は入力エラー（損失は 0 と入力させる仕様）", () => {
  const z = homeOffice({ officeSqft: 100, homeSqft: 1000, housing: 5000, income: 0 });
  assert.equal(z.simplified, 0);
  assert.equal(z.regular, 0);
  assert.equal(homeOffice({ officeSqft: 100, homeSqft: 1000, housing: 5000, income: -50 }).valid, false);
});

test("減価償却・専用費用は按分せず全額加算：10% × 10,000 + 200 + 50", () => {
  const r = homeOffice({ officeSqft: 100, homeSqft: 1000, housing: 10000, depreciation: 200, direct: 50 });
  close(r.regular, 1000 + 200 + 50);
});

test("オフィス＝自宅全体（100%）：通常 = 共通費合計", () => {
  const r = homeOffice({ officeSqft: 500, homeSqft: 500, housing: 12000, utilities: 600 });
  close(r.regular, 12600);
  assert.equal(r.simplified, 1500);
});

test("同額は tie", () => {
  const r = homeOffice({ officeSqft: 100, homeSqft: 1000, housing: 5000 }); // 500 = 500
  assert.equal(r.better, "tie");
});

test("無効：オフィス0・自宅0・オフィス＞自宅・負・非数", () => {
  assert.equal(homeOffice({ officeSqft: 0, homeSqft: 1000 }).valid, false);
  assert.equal(homeOffice({ officeSqft: 100, homeSqft: 0 }).valid, false);
  assert.equal(homeOffice({ officeSqft: 1001, homeSqft: 1000 }).valid, false);
  assert.equal(homeOffice({ officeSqft: 100, homeSqft: 1000, housing: -1 }).valid, false);
  assert.equal(homeOffice({ officeSqft: NaN, homeSqft: 1000 }).valid, false);
  assert.equal(homeOffice({}).valid, false);
});

test("極端値：自宅10万 sq ft、家賃1億", () => {
  const r = homeOffice({ officeSqft: 50000, homeSqft: 100000, housing: 1e8 });
  assert.equal(r.simplified, 1500);
  close(r.regular, 5e7, 1);
});

test("fixed: owners do not carry over mortgage interest and real estate taxes", () => {
  const p = { officeSqft: 200, homeSqft: 1000, income: 1000, housing: 10000, utilities: 5000 };
  const rent = homeOffice({ ...p, own: false });
  const own = homeOffice({ ...p, own: true });
  assert.equal(rent.carryover, 2000); // (15,000 x 20%) - 1,000
  assert.equal(own.carryover, 1000);  // housing share 2,000 is not carried over
});
