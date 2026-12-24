// 年の途中で退職した人の所得税の還付（令和8年分）。例はグループの案の手計算（docs/verify/taishoku-kanpu.md）
import test from "node:test";
import assert from "node:assert/strict";
import { taishokuKanpu, salaryIncomeTable } from "../src/tools/taishoku-kanpu/calc.js";
import { salaryIncome } from "../src/tools/iryouhi-koujo/calc.js";

const k = (revenue, withheld, social = 0, selfPaid = 0, other = 0) => taishokuKanpu({ revenue, withheld, social, selfPaid, other });

test("手計算の例1〜4", () => {
  assert.deepEqual([k(1800000, 37920, 270000).tax, k(1800000, 37920, 270000).diff], [0, 37920]);
  const b = k(3000000, 62000, 450000);
  assert.deepEqual([b.income, b.taxable, b.tax, b.diff, b.state], [2020000, 530000, 27056, 34944, "refund"]);
  assert.equal(k(3000000, 62000, 450000, 268000).diff, 48625);
  const d = k(4500000, 150000, 680000, 200000);
  assert.deepEqual([d.income, d.taxable, d.tax, d.diff], [3160000, 1240000, 63302, 86698]);
});

test("境目：合計所得489万円で基礎控除が104万円から67万円に変わる", () => {
  const a = k(6655556, 1, 1000000);
  assert.deepEqual([a.income, a.basic, a.tax], [4890000, 1040000, 191437]);
  const b = k(6655558, 1, 1000000);
  assert.deepEqual([b.income, b.basic, b.tax], [4890002, 670000, 229214]);
});

test("早見表（社会保険料15%）", () => {
  const T = { 150: 0, 200: 0, 250: 13017, 300: 27056, 350: 41095, 400: 57176, 500: 90358 };
  for (const [m, t] of Object.entries(T)) assert.equal(k(m * 10000, 0, m * 1500).tax, t, m);
});

test("給与所得の表：No.1410 の境目と、式との差は4,000円の1きざみ分まで", () => {
  const E = [[740999, 0], [741000, 1000], [2190999, 1450999], [2191000, 1451000], [2192999, 1451000], [2193000, 1453000], [2196000, 1456000], [2199999, 1456000], [2200000, 1460000], [2203999, 1460000], [2204000, 1462800], [3596000, 2437200], [3600000, 2440000], [6596000, 4836800], [6600000, 4840000], [8500000, 6550000], [8500001, 6550001]];
  for (const [r, i] of E) assert.equal(salaryIncomeTable(r), i, r);
  let prev = 0;
  for (let r = 0; r <= 9000000; r += 500) {
    const t = salaryIncomeTable(r);
    const d = salaryIncome(r).income - t;
    assert.ok(d >= -1000 && d < 4000, `${r}: ${d}`);
    assert.ok(t >= prev, r);
    prev = t;
  }
});

test("金額を出さない・状態を分ける", () => {
  assert.equal(k(3000000, 1600000).valid, false); // 源泉が支払金額の半分超
  assert.equal(k(3000000, 62000, 1600000).valid, false);
  assert.equal(taishokuKanpu({ revenue: "", withheld: 1 }).valid, false);
  assert.equal(taishokuKanpu({ revenue: 3000000, withheld: "" }).valid, false);
  assert.equal(k(3000000, -1).valid, false);
  assert.deepEqual([k(3000000, 0, 450000).state, k(1000000, 0).state], ["none", "none"]);
  const p = k(5000000, 50000, 750000);
  assert.deepEqual([p.state, p.diff], ["pay", 50000 - 90358]);
  assert.equal(k(3000000, 27056, 450000).state, "even");
});
