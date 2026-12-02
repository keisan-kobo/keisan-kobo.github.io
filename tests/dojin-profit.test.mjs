import test from "node:test";
import assert from "node:assert/strict";
import { dojinProfit } from "../src/tools/dojin-profit/calc.js";

const base = { copies: 100, printMode: "total", printAmount: 30000, expenses: [5000, 2000, "", ""], price: 800, soldHand: 50, soldBooth: 20 };

test("本文の例：費用37,000、手数料90×20＝1,800、利益17,200、原価370、損益分岐48", () => {
  const r = dojinProfit(base);
  assert.equal(r.valid, true);
  assert.equal(r.cost, 37000);
  assert.equal(r.boothFeePerSale, 90); // 44.8→45 ＋45
  assert.equal(r.feeTotal, 1800);
  assert.equal(r.sales, 56000);
  assert.equal(r.revenue, 54200);
  assert.equal(r.profit, 17200);
  assert.equal(r.costPerCopy, 370);
  assert.equal(r.unsold, 30);
  assert.equal(r.breakEven, 48); // 37000 ÷ (800−20/70×90＝774.29)＝47.78→48
  assert.equal(r.breakEvenOver, false);
});

test("頒布数0：売上0、利益は費用ぶんのマイナス、損益分岐は価格だけで計算（47）", () => {
  const r = dojinProfit({ ...base, soldHand: 0, soldBooth: "" });
  assert.equal(r.sales, 0);
  assert.equal(r.profit, -37000);
  assert.equal(r.breakEven, 47); // 37000/800＝46.25
});

test("印刷費を1部あたりで入れる：300円×100部＝30,000円", () => {
  const r = dojinProfit({ ...base, printMode: "unit", printAmount: 300 });
  assert.equal(r.printTotal, 30000);
  assert.equal(r.cost, 37000);
});

test("手売りのみ：手数料なし。50部×800−37,000＝3,000", () => {
  const r = dojinProfit({ ...base, soldBooth: 0 });
  assert.equal(r.feeTotal, 0);
  assert.equal(r.profit, 3000);
  assert.equal(r.breakEven, 47);
});

test("通販のみ：20部×(800−90)−37,000、損益分岐 37000/710＝52.1→53", () => {
  const r = dojinProfit({ ...base, soldHand: 0, soldBooth: 20 });
  assert.equal(r.profit, 14200 - 37000);
  assert.equal(r.breakEven, 53);
});

test("価格0：手取り0で損益分岐は到達不能（null）。費用0なら0", () => {
  const r = dojinProfit({ ...base, price: 0, soldHand: 10, soldBooth: 0 });
  assert.equal(r.breakEven, null);
  assert.equal(r.profit, -37000);
  const z = dojinProfit({ copies: 10, printMode: "total", printAmount: 0, price: 0 });
  assert.equal(z.cost, 0);
  assert.equal(z.breakEven, 0);
  assert.equal(z.costPerCopy, 0);
});

test("価格が手数料より低い（価格40・手数料48）：通販のみだと手取りがマイナスで到達不能", () => {
  const r = dojinProfit({ copies: 10, printMode: "total", printAmount: 1000, price: 40, soldHand: 0, soldBooth: 10 });
  assert.equal(r.boothFeePerSale, 48);
  assert.equal(r.revenue, 10 * (40 - 48));
  assert.equal(r.breakEven, null);
});

test("全部売っても届かない：費用37,000・価格300・100部 → 124部で over", () => {
  const r = dojinProfit({ ...base, price: 300, soldHand: 100, soldBooth: 0 });
  assert.equal(r.breakEven, 124); // 123.3→124
  assert.equal(r.breakEvenOver, true);
});

test("不正入力", () => {
  assert.equal(dojinProfit({ ...base, copies: 0 }).valid, false);
  assert.equal(dojinProfit({ ...base, copies: 1.5 }).valid, false);
  assert.equal(dojinProfit({ ...base, copies: "" }).valid, false);
  assert.equal(dojinProfit({ ...base, printAmount: -1 }).valid, false);
  assert.equal(dojinProfit({ ...base, price: 800.5 }).valid, false);
  assert.equal(dojinProfit({ ...base, price: "" }).valid, false);
  assert.equal(dojinProfit({ ...base, soldHand: 90, soldBooth: 20 }).valid, false);
  assert.equal(dojinProfit({ ...base, expenses: [-5] }).valid, false);
  assert.equal(dojinProfit({ ...base, soldHand: 80, soldBooth: 20 }).valid, true); // ちょうど全部
});
