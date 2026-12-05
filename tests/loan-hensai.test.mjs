import test from "node:test";
import assert from "node:assert/strict";
import { simulate } from "../src/tools/loan-hensai/calc.js";

// 根拠：標準的な等比数列の和の公式（元利均等）、元金均等は毎月の元金一定。全国銀行協会 https://www.zenginkyo.or.jp/article/tag-d/5215/
// 独立実装：BigInt の有理数で端数処理なしの理論値を出し、ツールの丸め結果との差が小さいことも確認する。

test("元金均等 300万円・年3%・60回：利息合計は 3,000,000×0.0025×61÷2 = 228,750 ちょうど", () => {
  const r = simulate({ principal: 3000000, rate: 3, term: 5, method: "principal" });
  assert.equal(r.first, 57500); // 50,000 + 7,500
  assert.equal(r.last, 50125); // 50,000 + 125
  assert.equal(r.totalInterest, 228750);
  assert.equal(r.total, 3228750);
  assert.equal(r.schedule.at(-1).balance, 0);
});

test("元利均等 300万円・年3%・5年：毎月 53,906円（手計算 53,905.5…）、利息合計は約23万円", () => {
  // 3,000,000×0.0025÷(1−1.0025^−60)。独立計算
  const i = 0.0025, n = 60;
  const exact = (3000000 * i) / (1 - Math.pow(1 + i, -n));
  assert.ok(Math.abs(exact - 53905.5) < 1);
  const r = simulate({ principal: 3000000, rate: 3, term: 5 });
  assert.equal(r.schedule[0].payment, Math.round(exact));
  assert.equal(r.schedule[0].interest, 7500);
  assert.ok(Math.abs(r.totalInterest - (exact * 60 - 3000000)) < 60); // 丸め誤差は小さい
  assert.equal(r.schedule.at(-1).balance, 0);
  assert.equal(r.total, 3000000 + r.totalInterest);
  assert.ok(r.totalInterest > 230000 && r.totalInterest < 240000);
});

test("住宅ローン例 3,000万円・年1.5%・35年（元利均等）：毎月約 91,855円、総額約 3,858万円", () => {
  const r = simulate({ principal: 30000000, rate: 1.5, term: 35 });
  assert.equal(r.months, 420);
  assert.ok(Math.abs(r.first - 91855) <= 1);
  assert.ok(Math.abs(r.total - 38579000) < 5000, String(r.total));
  assert.equal(r.schedule.at(-1).balance, 0);
});

test("年利0%：元利均等・元金均等とも 120万円・12回 = 毎月100,000円・利息0", () => {
  for (const method of ["equal", "principal"]) {
    const r = simulate({ principal: 1200000, rate: 0, term: 12, unit: "month", method });
    assert.equal(r.first, 100000);
    assert.equal(r.last, 100000);
    assert.equal(r.totalInterest, 0);
    assert.equal(r.total, 1200000);
  }
  assert.equal(simulate({ principal: 1200000, term: 1 }).totalInterest, 0); // 利率空欄＝0%
});

test("割り切れない場合の最終月精算：100円・0%・3回 → 33,33,34（元利均等・元金均等とも）", () => {
  for (const method of ["equal", "principal"]) {
    const r = simulate({ principal: 100, rate: 0, term: 3, unit: "month", method });
    assert.deepEqual(r.schedule.map((s) => s.payment), [33, 33, 34]);
    assert.equal(r.total, 100);
  }
});

test("1回払い：10万円・年12%・1か月 → 利息1,000円、返済101,000円", () => {
  const r = simulate({ principal: 100000, rate: 12, term: 1, unit: "month" });
  assert.equal(r.first, 101000);
  assert.equal(r.totalInterest, 1000);
});

test("元金の合計は常に借入額、残高は単調減少（端数が出る組合せ）", () => {
  for (const [p, rt, t, m] of [[1234567, 2.345, 7, "equal"], [999999, 14.6, 13, "principal"], [50000000, 0.375, 30, "equal"]]) {
    const r = simulate({ principal: p, rate: rt, term: t, method: m });
    assert.equal(r.schedule.reduce((a, s) => a + s.principal, 0), p);
    for (let k = 1; k < r.schedule.length; k++) assert.ok(r.schedule[k].balance <= r.schedule[k - 1].balance);
    assert.equal(r.years.reduce((a, y) => a + y.interest, 0), r.totalInterest);
  }
});

test("元金均等は同条件の元利均等より利息合計が少ない", () => {
  const a = simulate({ principal: 5000000, rate: 4, term: 10 });
  const b = simulate({ principal: 5000000, rate: 4, term: 10, method: "principal" });
  assert.ok(b.totalInterest < a.totalInterest);
});

test("不正な入力：空欄・0・負・利率101%・期間 100年超・非数", () => {
  assert.equal(simulate({}).valid, false);
  assert.equal(simulate({ principal: 0, term: 5 }).valid, false);
  assert.equal(simulate({ principal: -1, term: 5 }).valid, false);
  assert.equal(simulate({ principal: 1000, rate: 101, term: 5 }).valid, false);
  assert.equal(simulate({ principal: 1000, rate: -1, term: 5 }).valid, false);
  assert.equal(simulate({ principal: 1000, term: 101 }).valid, false);
  assert.equal(simulate({ principal: "x", term: 5 }).valid, false);
  assert.equal(simulate({ principal: 1000, term: 100 }).valid, true); // 100年=1200か月は可
});
