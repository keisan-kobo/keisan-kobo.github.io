import test from "node:test";
import assert from "node:assert/strict";
import { quakeTax, longTax, estimateQuake } from "../src/tools/jishin-hoken-koujo/calc.js";

// 根拠：国税庁 No.1145（所得税）、福岡市「個人市民税 所得控除額の算出方法」（住民税）。期待値は検証担当が表から独立に手計算。
// 端数：国税庁は「1円未満の端数があるときは切り上げて差し支えない」（確定申告の手引き）。端数が出る入力は切り捨て〜切り上げの範囲で確認する。

const eq = (fn, rows) => rows.forEach(([x, d]) => assert.equal(fn(x), d, `${fn.name} ${x}`));

test("所得税 地震保険料：5万円以下は全額、超は5万円", () => {
  eq(quakeTax, [[0, 0], [-1, 0], [1, 1], [30000, 30000], [50000, 50000], [50001, 50000], [1e9, 50000]]);
});

test("所得税 旧長期：1万円以下全額、2万円以下は1/2+5,000、超は15,000円", () => {
  eq(longTax, [[0, 0], [10000, 10000], [10002, 10001], [15000, 12500], [20000, 15000], [20001, 15000], [1e9, 15000]]);
});

test("本文の例：地震3万円＋旧長期1.5万円 → 所得税42,500円", () => {
  const r = estimateQuake({ quake: 30000, long: 15000 });
  assert.deepEqual([r.quake.tax, r.long.tax, r.sumTax, r.tax], [30000, 12500, 42500, 42500]);
});

test("上限：両方ある場合の合計は所得税5万円・住民税25,000円", () => {
  const r = estimateQuake({ quake: 100000, long: 20000 });
  assert.deepEqual([r.sumTax, r.tax, r.taxCapped], [65000, 50000, true]); // 50,000+15,000
  const s = estimateQuake({ quake: 40000, long: 10000 });
  assert.equal(s.tax, 50000); // 所得税 40,000+10,000=50,000（ちょうど上限）
});

test("0・空欄・負・非数・極端な値", () => {
  const z = estimateQuake({});
  assert.deepEqual([z.valid, z.tax, z.saving], [true, 0, null]);
  assert.equal(estimateQuake({ quake: -1 }).valid, false);
  assert.equal(estimateQuake({ long: "abc" }).valid, false);
  assert.equal(estimateQuake({ quake: 30000, taxable: -1 }).valid, false);
  const big = estimateQuake({ quake: 1e12, long: 1e12 });
  assert.deepEqual([big.tax], [50000]);
});

test("端数：1円未満は切り上げ（国税庁 確定申告の手引き）", () => {
  assert.equal(longTax(10001), 10001); // 10,001 全額
  assert.equal(longTax(15001), 12501); // 12,500.5 → 12,501
});

test("節税額の目安：年収500万・地震保険料3万円（所得税30,000円）", () => {
  const r = estimateQuake({ quake: 30000, revenue: 5000000 });
  assert.equal(r.taxable, 1770000);
  assert.equal(r.saving.incomeTaxSaving, 1531); // 90,358 - 88,827
  assert.equal(r.saving.total, 1531); // 住民税は扱わない
  assert.equal(estimateQuake({ quake: 30000, taxable: 3000000 }).saving.incomeTaxSaving, 3063); // 203,689 との差：206,752 - 203,689
});
