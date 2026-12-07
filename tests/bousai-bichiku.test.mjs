import test from "node:test";
import assert from "node:assert/strict";
import { calcStock, ceilQty } from "../src/tools/bousai-bichiku/calc.js";

test("水：1人1日3L（公式の例 大人2人・1週間 → 42L、2Lで21本）", () => {
  const r = calcStock(2, 7);
  assert.equal(r.valid, true);
  assert.equal(r.waterL, 42);
  assert.equal(r.bottles, 21);
  assert.equal(r.drinkL, 14);
  assert.equal(r.drinkBottles, 7);
  assert.equal(r.boxes, 4); // 21本 ÷ 6本入り = 3.5 → 4
});

test("端数は切り上げ（3人3日 = 27L → 14本）", () => {
  const r = calcStock(3, 3);
  assert.equal(r.waterL, 27);
  assert.equal(r.bottles, 14);
});

test("食料：公式の例（2人・7日）はそのまま、1人1日は 1/14", () => {
  const ex = calcStock(2, 7);
  assert.deepEqual(ex.items.map((i) => i.qty), [2, 4, 6, 6, 18, 6, 18]);
  const one = calcStock(1, 1);
  assert.deepEqual(one.items.map((i) => i.qty), [1, 1, 1, 1, 2, 1, 2]);
  const four = calcStock(4, 14); // 4倍
  assert.deepEqual(four.items.map((i) => i.qty), [8, 16, 24, 24, 72, 24, 72]);
});

test("不正な入力", () => {
  for (const [p, d] of [[0, 7], [-1, 7], [2, 0], [2, -3], [1.5, 3], [2, 2.5], [NaN, 3], [2, NaN]]) {
    assert.equal(calcStock(p, d).valid, false, `${p},${d}`);
  }
});

test("ceilQty は浮動小数点の誤差を吸収", () => {
  assert.equal(ceilQty(0.1 * 3 * 10), 3); // 3.0000000000000004
  assert.equal(ceilQty(13.5), 14);
});
