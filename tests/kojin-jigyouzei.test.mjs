import test from "node:test";
import assert from "node:assert/strict";
import { estimate, ownerDeduction } from "../src/tools/kojin-jigyouzei/calc.js";

// 根拠：東京都主税局「個人事業税」（税率、事業主控除の月割額表）、大阪府 個人事業税Q&A Q8（計算例）

test("事業主控除の月割額：東京都の表と一致（1〜12か月）", () => {
  const tokyo = [242000, 484000, 725000, 967000, 1209000, 1450000, 1692000, 1934000, 2175000, 2417000, 2659000, 2900000];
  tokyo.forEach((v, i) => assert.equal(ownerDeduction(i + 1), v, `${i + 1}か月`));
});

test("大阪府 計算例1：所得400万＋青色65万−290万 ×5% = 87,500", () => {
  const r = estimate({ income: 4000000, special: 650000, cls: "r5a" });
  assert.equal(r.taxable, 1750000);
  assert.equal(r.tax, 87500);
});

test("大阪府 計算例2：7か月・所得200万＋65万 → 控除1,692,000 → 958,000 × 5% = 47,900", () => {
  const r = estimate({ income: 2000000, special: 650000, cls: "r5a", months: 7 });
  assert.equal(r.deduction, 1692000);
  assert.equal(r.taxable, 958000);
  assert.equal(r.tax, 47900);
});

test("境界：事業主控除ちょうど／千円未満切り捨て／0円", () => {
  assert.equal(estimate({ income: 2900000, cls: "r5a" }).tax, 0);
  assert.equal(estimate({ income: 2900999, cls: "r5a" }).taxable, 0);
  const a = estimate({ income: 2901000, cls: "r5a" });
  assert.equal(a.taxable, 1000);
  assert.equal(a.tax, 50 - 50); // 1,000×5%=50 → 百円未満切り捨てで0
  assert.equal(estimate({ income: 2920000, cls: "r5a" }).tax, 1000);
});

test("税率 5/4/3%：課税所得210万円", () => {
  assert.equal(estimate({ income: 5000000, cls: "r5b" }).tax, 105000);
  assert.equal(estimate({ income: 5000000, cls: "r4" }).tax, 84000);
  assert.equal(estimate({ income: 5000000, cls: "r3" }).tax, 63000);
});

test("百円未満切り捨て：課税所得1,333,000×5% = 66,650 → 66,600", () => {
  const r = estimate({ income: 4233000, cls: "r5a" });
  assert.equal(r.taxable, 1333000);
  assert.equal(r.tax, 66600);
});

test("1か月営業：所得50万 → 258,000 × 5% = 12,900", () => {
  const r = estimate({ income: 500000, cls: "r5a", months: 1 });
  assert.equal(r.taxable, 258000);
  assert.equal(r.tax, 12900);
});

test("赤字・空欄・不正", () => {
  const r = estimate({ income: -1000000, cls: "r5a" });
  assert.equal(r.tax, 0);
  assert.equal(r.taxFree, true);
  assert.equal(estimate({ cls: "r5a" }).valid, false);
  assert.equal(estimate({ income: 1, cls: "zz" }).valid, false);
  assert.equal(estimate({ income: 1, cls: "r5a", months: 0 }).valid, false);
  assert.equal(estimate({ income: 1, cls: "r5a", months: 13 }).valid, false);
  assert.equal(estimate({ income: 1, special: -1, cls: "r5a" }).valid, false);
});

test("極端に大きい所得：1億円 → (1億−290万)×5% = 4,855,000", () => {
  assert.equal(estimate({ income: 100000000, cls: "r5a" }).tax, 4855000);
});
