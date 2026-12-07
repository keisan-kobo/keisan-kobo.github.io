import test from "node:test";
import assert from "node:assert/strict";
import { calcFurima, calcReverse, feeOf } from "../src/tools/furima-rieki/calc.js";

const row = (o) => ({ name: "a", price: 1000, feeRate: 10, shipping: 200, packing: 50, cost: 0, ...o });

test("基本（手計算）：1000円・10%・送料200・梱包50", () => {
  const r = calcFurima([row({})]);
  const i = r.items[0];
  assert.equal(i.fee, 100);
  assert.equal(i.net, 650);
  assert.equal(i.profit, 650);
  assert.equal(i.margin, 0.65);
  assert.equal(r.totalProfit, 650);
});

test("仕入れ値と出金手数料、複数行の合計", () => {
  const r = calcFurima([row({ cost: 300 }), row({ price: 2000, feeRate: 5, shipping: 0, packing: 0, cost: 500 })], { payoutFee: 100 });
  // 行1: 1000-100-200-50-300=350 / 行2: 2000-100-500=1400
  assert.deepEqual(r.items.map((i) => i.profit), [350, 1400]);
  assert.equal(r.totalPrice, 3000);
  assert.equal(r.totalProfit, 1650);
  assert.equal(r.totalMargin, 0.55);
});

test("手数料の端数は切り上げ、浮動小数点で1円ずれない", () => {
  assert.equal(feeOf(999, 10), 100); // 99.9
  assert.equal(feeOf(1000, 7), 70); // 70.00000000000001 にならない
  assert.equal(feeOf(100, 7.5), 8); // 7.5
  assert.equal(feeOf(1000, 3.3), 33); // 33.0
  assert.equal(feeOf(0.5, 10), 1); // 0.05 → 切り上げ
  assert.equal(feeOf(999, 10), 100);
  assert.equal(calcFurima([row({ price: 999, shipping: 0, packing: 0 })]).items[0].profit, 899);
});

test("0・空欄", () => {
  const z = calcFurima([row({ price: 0 })]);
  assert.equal(z.valid, true);
  assert.equal(z.items[0].fee, 0);
  assert.equal(z.items[0].margin, null);
  assert.equal(z.items[0].profit, -250);
  assert.equal(z.loss, true);
  const b = calcFurima([row({ shipping: NaN, packing: undefined, cost: NaN })]);
  assert.equal(b.items[0].profit, 900);
  assert.equal(calcFurima([row({ price: NaN })]).valid, false); // 全部空欄
  assert.equal(calcFurima([row({ price: NaN }), row({})]).count, 1);
  assert.equal(calcFurima([row({ feeRate: NaN })]).valid, false);
});

test("負の値はエラー", () => {
  assert.equal(calcFurima([row({ price: -1 })]).valid, false);
  assert.equal(calcFurima([row({ shipping: -1 })]).valid, false);
  assert.equal(calcFurima([row({ cost: -5 })]).valid, false);
  assert.equal(calcFurima([row({ feeRate: -1 })]).valid, false);
  assert.equal(calcFurima([row({})], { payoutFee: -1 }).valid, false);
});

test("手数料率100%：手数料＝価格、100%超はエラー", () => {
  const r = calcFurima([row({ feeRate: 100, shipping: 0, packing: 0 })]);
  assert.equal(r.items[0].fee, 1000);
  assert.equal(r.items[0].profit, 0);
  assert.equal(calcFurima([row({ feeRate: 100.1 })]).valid, false);
  assert.equal(calcReverse({ target: 100, feeRate: 100 }).valid, false);
  assert.equal(calcReverse({ target: 100, feeRate: 120 }).valid, false);
});

test("小数の価格・費用、赤字", () => {
  const r = calcFurima([row({ price: 100.5, feeRate: 10, shipping: 0.25, packing: 0, cost: 0 })]);
  assert.equal(r.items[0].fee, 11); // 10.05 → 11
  assert.equal(r.items[0].profit, 89.25);
  const loss = calcFurima([row({ price: 500, cost: 400 })]);
  assert.equal(loss.items[0].profit, -200);
  assert.equal(loss.items[0].loss, true);
  assert.equal(loss.items[0].margin, -0.4);
});

test("逆算：切り上げと条件の最小性", () => {
  // 利益500、10%、送料200、梱包50 → 必要 750 / 0.9 = 833.33 → 834。834-84(83.4切上)=750 OK、833-84=749 NG
  const r = calcReverse({ target: 500, feeRate: 10, shipping: 200, packing: 50, cost: 0 });
  assert.equal(r.price, 834);
  assert.equal(r.fee, 84);
  assert.equal(r.profit, 500);
  // 手数料0%
  assert.equal(calcReverse({ target: 300, feeRate: 0, shipping: 0, packing: 0, cost: 0 }).price, 300);
  // 利益0・費用なし → 0円
  assert.equal(calcReverse({ target: 0, feeRate: 10 }).price, 0);
  // 全探索で最小性を確認
  for (const rate of [3.3, 5, 7.5, 10, 12.34]) {
    for (const t of [0, 1, 99, 100, 777]) {
      const v = calcReverse({ target: t, feeRate: rate, shipping: 123, packing: 45, cost: 67 });
      assert.ok(v.profit >= t, `rate=${rate} t=${t}`);
      const below = calcFurima([row({ price: v.price - 1, feeRate: rate, shipping: 123, packing: 45, cost: 67 })]);
      if (v.price > 0) assert.ok(below.items[0].profit < t, `最小でない rate=${rate} t=${t}`);
    }
  }
  assert.equal(calcReverse({ target: NaN, feeRate: 10 }).valid, false);
  assert.equal(calcReverse({ target: -1, feeRate: 10 }).valid, false);
  assert.equal(calcReverse({ target: 1, feeRate: NaN }).valid, false);
  assert.equal(calcReverse({ target: 1, feeRate: 10, shipping: -1 }).valid, false);
});

test("上限1,000万円と、上限近くでも手数料がずれないこと（社長追加）", async () => {
  const { feeOf, calcFurima, calcReverse } = await import("../src/tools/furima-rieki/calc.js");
  assert.equal(feeOf(1e7, 10), 1e6);
  assert.equal(feeOf(9999999, 100), 9999999);
  assert.equal(feeOf(9876543, 6.6), Math.ceil(9876543 * 66 / 1000));
  const r = calcReverse({ target: 1e7, feeRate: 99.9, shipping: 0, packing: 0, cost: 0 });
  assert.equal(r.valid, false);
});
