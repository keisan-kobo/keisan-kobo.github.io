import test from "node:test";
import assert from "node:assert/strict";
import { newTax, oldTax, categoryTax, estimateLife } from "../src/tools/seimei-hoken-koujo/calc.js";

// 根拠：国税庁 No.1140（所得税）、福岡市「個人市民税 所得控除額の算出方法」（住民税）。期待値は検証担当が表から独立に手計算。
// 端数：国税庁は「1円未満の端数があるときは切り上げて差し支えない」（確定申告の手引き）。
// 端数が出ない入力は厳密に、端数が出る入力は「切り捨て〜切り上げ」の範囲で確認する。

const eq = (fn, rows) => rows.forEach(([x, d]) => assert.equal(fn(x), d, `${fn.name} ${x}`));

test("所得税 新契約：区分の境界（手計算）", () => {
  eq(newTax, [[0, 0], [-5, 0], [1, 1], [20000, 20000], [20002, 20001], [40000, 30000], [40004, 30001], [60000, 35000], [80000, 40000], [80001, 40000], [200000, 40000]]);
});

test("所得税 旧契約：区分の境界（手計算）", () => {
  eq(oldTax, [[0, 0], [25000, 25000], [25002, 25001], [50000, 37500], [50004, 37501], [60000, 40000], [100000, 50000], [100001, 50000]]);
});

test("新旧併用（所得税）：旧が6万円超なら旧のみ、6万円以下なら合計（最高4万円）", () => {
  assert.equal(categoryTax(40000, 60004), 40001); // 旧>6万 → 旧のみ 60,004/4+25,000
  assert.equal(categoryTax(80000, 100000), 50000); // 旧のみ（最高5万）
  assert.equal(categoryTax(10000, 10000), 20000); // 旧≦6万 → 10,000+10,000
  assert.equal(categoryTax(30000, 30000), 40000); // 25,000+27,500=52,500 → 最高4万
  assert.equal(categoryTax(40000, 60000), 40000); // 旧ちょうど6万円は「6万円以下」：30,000+40,000=70,000 → 4万
  assert.equal(categoryTax(0, 30000), 27500);
  assert.equal(categoryTax(30000, 0), 25000);
});

test("3区分の合計と上限：所得税12万円・住民税7万円（本文の例）", () => {
  const r = estimateLife({ newGeneral: 60000, newCare: 30000, newPension: 90000 });
  assert.deepEqual([r.general.tax, r.care.tax, r.pension.tax, r.tax], [35000, 25000, 40000, 100000]);
  assert.equal(r.taxCapped, false);
  const m = estimateLife({ oldGeneral: 100000, newCare: 80000, oldPension: 100000 });
  assert.deepEqual([m.sumTax, m.tax, m.taxCapped], [140000, 120000, true]); // 50,000+40,000+50,000
  assert.equal(m.bothOldNew, false);
  assert.equal(estimateLife({ newGeneral: 1, oldGeneral: 1 }).bothOldNew, true);
});

test("0・空欄・負・非数・極端な値", () => {
  const z = estimateLife({});
  assert.deepEqual([z.valid, z.tax, z.saving], [true, 0, null]);
  assert.equal(estimateLife({ newGeneral: -1 }).valid, false);
  assert.equal(estimateLife({ oldPension: "x" }).valid, false);
  assert.equal(estimateLife({ newGeneral: 0, newCare: 0 }).tax, 0);
  const big = estimateLife({ newGeneral: 1e9, newCare: 1e9, newPension: 1e9, oldGeneral: 1e9, oldPension: 1e9 });
  assert.deepEqual([big.tax], [120000]);
  assert.equal(estimateLife({ newGeneral: 20000.9 }).input.ng, 20000);
});

test("端数：1円未満は切り上げ（国税庁 確定申告の手引き）", () => {
  assert.equal(newTax(30001), 25001); // 25,000.5 → 25,001
  assert.equal(oldTax(30001), 27501); // 27,500.5 → 27,501
  assert.equal(newTax(50001), 32501); // 32,500.25 → 32,501
});

test("節税額の目安：年収500万・新・一般6万円（所得税35,000円）", () => {
  const r = estimateLife({ newGeneral: 60000, revenue: 5000000 });
  assert.equal(r.taxable, 1770000);
  assert.equal(r.saving.incomeTaxSaving, 1787); // 90,358 - 88,571
  assert.equal(r.saving.total, 1787); // 住民税は扱わない
  assert.equal(estimateLife({ newGeneral: 60000, taxable: 3000000 }).saving.incomeTaxSaving, 3573); // 206,752 - 203,179
});
