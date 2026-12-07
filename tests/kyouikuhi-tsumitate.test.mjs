import test from "node:test";
import assert from "node:assert/strict";
import { calcTsumitate, monthsFromAges, monthsFromYM, ceilYen } from "../src/tools/kyouikuhi-tsumitate/calc.js";

test("手計算：300万円、貯蓄0、144か月 → 20,834円（20,833.33…を切り上げ）", () => {
  const r = calcTsumitate({ target: 3000000, months: 144 });
  assert.equal(r.monthly, 20834);
  assert.equal(r.yearly, 20834 * 12);
});

test("割り切れる：240万円÷120か月 ＝ 20,000円", () => {
  const r = calcTsumitate({ target: 2400000, months: 120 });
  assert.equal(r.monthly, 20000);
  assert.equal(r.yearly, 240000);
  assert.equal(r.years, 10);
  assert.equal(r.restMonths, 0);
});

test("貯蓄を引く：(300万−50万)÷144 ＝ 17,361.1… → 17,362", () => {
  const r = calcTsumitate({ target: 3000000, saved: 500000, months: 144 });
  assert.equal(r.shortfall, 2500000);
  assert.equal(r.monthly, 17362);
});

test("児童手当などの月額：手計算（本文の例）→ 7,362円", () => {
  const r = calcTsumitate({ target: 3000000, saved: 500000, monthlyOther: 10000, months: 144 });
  assert.equal(r.otherTotal, 1440000);
  assert.equal(r.shortfall, 1060000);
  assert.equal(r.monthly, 7362);
  assert.equal(r.totalMonthly, 17362);
  assert.ok(r.reached >= r.target);
});

test("貯蓄と児童手当などだけで届く場合は積立0", () => {
  const r = calcTsumitate({ target: 1000000, saved: 400000, monthlyOther: 10000, months: 60 });
  assert.equal(r.shortfall, 0);
  assert.equal(r.monthly, 0);
  assert.equal(r.covered, true);
});

test("期間後にたまる額は目標額以上で、不足は月数分の1円未満", () => {
  const r = calcTsumitate({ target: 1000000, months: 7 });
  assert.equal(r.monthly, 142858); // 142,857.14…
  assert.ok(r.reached >= 1000000 && r.reached - 1000000 < 7);
});

test("月数：年齢差×12、年・か月", () => {
  assert.equal(monthsFromAges(4, 18), 168);
  assert.equal(monthsFromAges(18, 18), 0);
  assert.equal(monthsFromAges(20, 18), 0);
  assert.equal(monthsFromYM(10, 6), 126);
  assert.equal(monthsFromYM("", 8), 8);
  assert.equal(monthsFromYM(2, ""), 24);
});

test("期間の年・か月への分解", () => {
  const r = calcTsumitate({ target: 100000, months: 126 });
  assert.equal(r.years, 10);
  assert.equal(r.restMonths, 6);
});

test("ceilYen：浮動小数の誤差で1円増えない", () => {
  assert.equal(ceilYen(0.1 * 3 * 10), 3);
  assert.equal(ceilYen(20833.3333), 20834);
});

test("異常値", () => {
  assert.equal(calcTsumitate({ months: 12 }).valid, false);
  assert.equal(calcTsumitate({ target: 0, months: 12 }).valid, false);
  assert.equal(calcTsumitate({ target: -1, months: 12 }).valid, false);
  assert.equal(calcTsumitate({ target: 1000, months: 0 }).valid, false);
  assert.equal(calcTsumitate({ target: 1000, months: 1.5 }).valid, false);
  assert.equal(calcTsumitate({ target: 1000, months: 601 }).valid, false);
  assert.equal(calcTsumitate({ target: 1000, saved: -5, months: 12 }).valid, false);
  assert.equal(calcTsumitate({ target: 1000, monthlyOther: -5, months: 12 }).valid, false);
});
