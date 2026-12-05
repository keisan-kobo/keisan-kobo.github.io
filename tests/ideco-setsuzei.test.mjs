import test from "node:test";
import assert from "node:assert/strict";
import { simulate, monthlyLimit, WORK_TYPES, MIN_MONTHLY } from "../src/tools/ideco-setsuzei/calc.js";

// 根拠：厚生労働省リーフレット（2026年12月分から 第1号7.5万・第2号6.2万・第3号2.3万）、iDeCo公式 K-033（6.2万円−企業型DC−DB等/共済掛金相当額）、国税庁 No.2260。手計算は検証担当が独立に作成。

test("定数：最低掛金5,000円、働き方5区分の基準額（75,000／62,000／62,000／62,000／23,000）", () => {
  assert.equal(MIN_MONTHLY, 5000);
  assert.deepEqual(Object.fromEntries(Object.entries(WORK_TYPES).map(([k, v]) => [k, v.base])), { self: 75000, none: 62000, plan: 62000, public: 62000, spouse: 23000 });
});

test("掛金上限：第1号 75,000−国民年金基金、会社員 62,000−会社分、公務員 62,000−8,000、第3号 23,000（引く額は無視）、下限0", () => {
  assert.equal(monthlyLimit("self", 0), 75000);
  assert.equal(monthlyLimit("self", 20000), 55000);
  assert.equal(monthlyLimit("none", 10000), 62000); // 企業年金なしは引かない
  assert.equal(monthlyLimit("plan", 30000), 32000);
  assert.equal(monthlyLimit("public", 8000), 54000); // リーフレット：共済掛金相当額 月8,000円
  assert.equal(monthlyLimit("spouse", 5000), 23000);
  assert.equal(monthlyLimit("plan", 70000), 0);
  assert.ok(Number.isNaN(monthlyLimit("xxx")));
});

test("課税所得300万円・月62,000円：年74.4万円控除。所得税 202,500→128,100（各＋2.1%）で差75,962、住民税74,400、計150,362", () => {
  const r = simulate({ type: "none", monthly: 62000, mode: "taxable", taxable: 3000000 });
  assert.equal(r.valid, true);
  assert.equal(r.annual, 744000);
  assert.equal(r.taxSaving, 75962); // (202,500+4,252)−(128,100+2,690)
  assert.equal(r.resSaving, 74400);
  assert.equal(r.annualSaving, 150362);
  assert.equal(r.pct, 10);
});

test("本文の例：年収500万円・会社員・月23,000円 → 所得税14,090＋住民税27,600＝41,690、20年で833,800", () => {
  const r = simulate({ type: "none", monthly: 23000, mode: "salary", revenue: 5000000, years: 20 });
  assert.equal(r.taxableBefore, 1770000);
  assert.equal(r.taxableAfter, 1494000);
  assert.equal(r.taxSaving, 14090); // 90,358−76,268
  assert.equal(r.resSaving, 27600);
  assert.equal(r.annualSaving, 41690);
  assert.equal(r.totalContribution, 5520000);
  assert.equal(r.totalSaving, 833800);
});

test("課税所得1,000万円・月62,000円：33%帯で所得税差250,676、住民税74,400", () => {
  const r = simulate({ type: "none", monthly: 62000, mode: "taxable", taxable: 10000000 });
  assert.equal(r.taxSaving, 250676); // (1,764,000+37,044)−(1,518,480+31,888)
  assert.equal(r.resSaving, 74400);
});

test("上限の境界：62,000は over=false、62,001は上限で計算し over=true。第3号・課税所得0は節税0", () => {
  const a = simulate({ type: "none", monthly: 62000, mode: "taxable", taxable: 3000000 });
  const b = simulate({ type: "none", monthly: 62001, mode: "taxable", taxable: 3000000 });
  assert.equal(a.over, false);
  assert.equal(b.over, true);
  assert.equal(b.monthlyUsed, 62000);
  assert.equal(b.annualSaving, a.annualSaving);
  const s = simulate({ type: "spouse", monthly: 23000, mode: "taxable", taxable: 0 });
  assert.equal(s.annualSaving, 0);
});

test("掛金0は節税0、4,999円は belowMin（5,000円は通常）、上限0の人は掛金0で計算", () => {
  assert.equal(simulate({ type: "none", monthly: 0, mode: "salary", revenue: 5000000 }).annualSaving, 0);
  assert.equal(simulate({ type: "none", monthly: 4999, mode: "taxable", taxable: 3000000 }).belowMin, true);
  assert.equal(simulate({ type: "none", monthly: 5000, mode: "taxable", taxable: 3000000 }).belowMin, false);
  const z = simulate({ type: "plan", other: 70000, monthly: 10000, mode: "taxable", taxable: 3000000 });
  assert.equal(z.limit, 0);
  assert.equal(z.monthlyUsed, 0);
  assert.equal(z.annualSaving, 0);
});

test("住民税の課税所得を別に入れる：50万円で年74.4万円控除 → 住民税の減る額は50,000円（0未満にならない）", () => {
  const r = simulate({ type: "none", monthly: 62000, mode: "taxable", taxable: 3000000, residentTaxable: 500000 });
  assert.equal(r.resSaving, 50000);
  assert.equal(r.residentAfter, 0);
});

test("年数は切り捨て（2.9年→2年）。空欄は0年", () => {
  const r = simulate({ type: "none", monthly: 23000, mode: "taxable", taxable: 3000000, years: 2.9 });
  assert.equal(r.years, 2);
  assert.equal(r.totalContribution, 276000 * 2);
  assert.equal(simulate({ type: "none", monthly: 23000, mode: "taxable", taxable: 3000000 }).totalSaving, 0);
});

test("無効入力：働き方なし・掛金空欄・負・課税所得空欄・年収空欄", () => {
  assert.equal(simulate({ monthly: 1000, mode: "taxable", taxable: 1 }).valid, false);
  assert.equal(simulate({ type: "none", mode: "salary", revenue: 5000000 }).valid, false);
  assert.equal(simulate({ type: "none", monthly: -1, mode: "salary", revenue: 5000000 }).valid, false);
  assert.equal(simulate({ type: "none", monthly: 1000, mode: "taxable" }).valid, false);
  assert.equal(simulate({ type: "none", monthly: 1000, mode: "salary" }).valid, false);
});
