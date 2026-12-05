import test from "node:test";
import assert from "node:assert/strict";
import { mileage, RATES } from "../src/en/tools/mileage-deduction/calc.js";

const close = (a, b, eps = 0.005) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("レート表：irs.gov Standard mileage rates と一致（2026前半 72.5/20.5/14、後半 76/23.5/14、2025 70/21/14）", () => {
  assert.deepEqual(RATES[2026].map((p) => [p.business, p.medical, p.charity]), [[72.5, 20.5, 14], [76, 23.5, 14]]);
  assert.deepEqual(RATES[2025].map((p) => [p.business, p.medical, p.charity]), [[70, 21, 14]]);
  assert.match(RATES[2026][0].label, /Jan 1 - Jun 30, 2026/);
  assert.match(RATES[2026][1].label, /Jul 1 - Dec 31, 2026/);
});

test("本文の例：前半4,000mi=2,900、後半4,500mi=3,420、計6,320", () => {
  const r = mileage({ year: 2026, miles: [{ business: 4000 }, { business: 4500 }] });
  close(r.rows[0].businessAmt, 2900);
  close(r.rows[1].businessAmt, 3420);
  close(r.businessTotal, 6320);
  assert.equal(r.businessMiles, 8500);
});

test("医療・移転：前半1,000mi=205、後半1,000mi=235。慈善は両期間14c", () => {
  const r = mileage({ year: 2026, miles: [{ medical: 1000, charity: 1000 }, { medical: 1000, charity: 1000 }] });
  close(r.medicalTotal, 440);
  close(r.charityTotal, 280);
  assert.equal(r.businessTotal, 0);
  close(r.total, 720);
});

test("2025：10,000mi=7,000、医療1,000=210、慈善1,000=140", () => {
  const r = mileage({ year: 2025, miles: [{ business: 10000, medical: 1000, charity: 1000 }] });
  close(r.businessTotal, 7000);
  close(r.medicalTotal, 210);
  close(r.charityTotal, 140);
  assert.equal(r.rows.length, 1);
});

test("2025 では2期目の入力は無視（期間1つ）", () => {
  const r = mileage({ year: 2025, miles: [{ business: 100 }, { business: 999 }] });
  close(r.businessTotal, 70);
});

test("小数マイル：1mi=0.725、0.5mi=0.38（後半76c）", () => {
  close(mileage({ year: 2026, miles: [{ business: 1 }] }).businessTotal, 0.725, 1e-9);
  close(mileage({ year: 2026, miles: [{}, { business: 0.5 }] }).businessTotal, 0.38, 1e-9);
});

test("空欄・0：合計0", () => {
  const r = mileage({ year: 2026, miles: [{ business: "" }, { business: 0 }] });
  assert.equal(r.valid, true);
  assert.equal(r.total, 0);
  assert.equal(mileage({ year: 2026 }).total, 0);
});

test("実費比較：費用10,000×60%=6,000、標準6,320 との差 -320", () => {
  const r = mileage({ year: 2026, miles: [{ business: 4000 }, { business: 4500 }], actualCost: 10000, businessUsePct: 60 });
  assert.equal(r.hasActual, true);
  close(r.actualDeduction, 6000);
  close(r.actualDiff, -320);
  assert.equal(mileage({ year: 2026, miles: [], actualCost: 10000 }).hasActual, false);
});

test("無効：負、非数、年なし、事業割合101%", () => {
  assert.equal(mileage({ year: 2026, miles: [{ business: -1 }] }).valid, false);
  assert.equal(mileage({ year: 2026, miles: [{ business: NaN }] }).valid, false);
  assert.equal(mileage({ year: 2024, miles: [] }).valid, false);
  assert.equal(mileage({ year: 2026, miles: [], actualCost: 100, businessUsePct: 101 }).valid, false);
  assert.equal(mileage({ year: 2026, miles: [], actualCost: -1 }).valid, false);
});

test("極端値：1億マイル", () => {
  close(mileage({ year: 2026, miles: [{ business: 1e8 }] }).businessTotal, 7.25e7, 1);
});

test("year が文字列でも動く（UI は select の文字列を渡す）", () => {
  close(mileage({ year: "2026", miles: [{ business: 100 }] }).businessTotal, 72.5);
});
