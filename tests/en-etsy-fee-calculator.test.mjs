import test from "node:test";
import assert from "node:assert/strict";
import { etsyFees, DEFAULTS } from "../src/en/tools/etsy-fee-calculator/calc.js";

const close = (a, b, eps = 0.005) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const base = { price: 25, shipCharged: 5, cost: 6, shipActual: 5 };

test("既定値：listing 0.20、6.5%、3%+0.25、上限 100", () => {
  assert.deepEqual(DEFAULTS, { listingFee: 0.2, transactionPct: 6.5, processingPct: 3, processingFixed: 0.25, offsiteCap: 100 });
});

test("本文の例：合計30、取引 1.95、処理 1.15、出品 0.20、手数料 3.30、利益 15.70", () => {
  const r = etsyFees(base);
  assert.equal(r.revenue, 30);
  close(r.transaction, 1.95);
  close(r.processing, 1.15);
  assert.equal(r.listing, 0.2);
  close(r.fees, 3.3);
  close(r.profit, 15.7);
  close(r.margin, 15.7 / 30, 1e-9);
});

test("取引手数料は商品+送料+ギフト包装（税は含めない）。処理手数料は税込み", () => {
  const r = etsyFees({ ...base, giftWrap: 2, taxPct: 8 });
  assert.equal(r.revenue, 32);
  close(r.transaction, 32 * 0.065);
  close(r.processing, 32 * 1.08 * 0.03 + 0.25);
  close(r.tax, 2.56);
  close(r.buyerPays, 34.56);
});

test("Offsite Ads：15% → 4.50、12% → 3.60、上限 100", () => {
  close(etsyFees({ ...base, offsite: "15" }).offsite, 4.5);
  close(etsyFees({ ...base, offsite: "12" }).offsite, 3.6);
  assert.equal(etsyFees({ ...base, offsite: "none" }).offsite, 0);
  assert.equal(etsyFees({ price: 1000, offsite: "15" }).offsite, 100);
  assert.equal(etsyFees({ price: 1000, offsite: "12" }).offsite, 100);
  close(etsyFees({ price: 800, offsite: "12" }).offsite, 96);
  close(etsyFees({ price: 666, offsite: "15" }).offsite, 99.9);
});

test("損益分岐：本文の例で約 7.65、その価格で利益 ≈ 0", () => {
  const r = etsyFees(base);
  assert.equal(r.breakEvenPrice, 7.65);
  assert.ok(Math.abs(etsyFees({ ...base, price: r.breakEvenPrice }).profit) < 0.01);
});

test("損益分岐（広告15%、税8%）で利益 ≈ 0（上限未満）", () => {
  const p = { ...base, offsite: "15", taxPct: 8 };
  const be = etsyFees(p).breakEvenPrice;
  assert.ok(Math.abs(etsyFees({ ...p, price: be }).profit) < 0.01);
});

test("手数料率の上書き：listing 0、処理固定 0、率 0 も有効（0 は既定値に戻らない）", () => {
  const r = etsyFees({ ...base, listingFee: 0, transactionPct: 0, processingPct: 0, processingFixed: 0 });
  assert.equal(r.fees, 0);
  assert.equal(r.profit, 19);
});

test("注文数：3件で合計。小数・0は無効", () => {
  const r = etsyFees({ ...base, orders: 3 });
  close(r.totals.profit, 47.1);
  close(r.totals.fees, 9.9);
  assert.equal(r.totals.revenue, 90);
  assert.equal(etsyFees({ ...base, orders: 1.5 }).valid, false);
  assert.equal(etsyFees({ ...base, orders: 0 }).valid, false);
});

test("無効・赤字・損益分岐 null", () => {
  assert.equal(etsyFees({ price: 0 }).valid, false);
  assert.equal(etsyFees({ price: "" }).valid, false);
  assert.equal(etsyFees({ price: -3 }).valid, false);
  assert.equal(etsyFees({ ...base, cost: -1 }).valid, false);
  const loss = etsyFees({ price: 5, cost: 10 });
  assert.ok(loss.profit < 0);
  assert.equal(etsyFees({ ...base, transactionPct: 60, processingPct: 40 }).breakEvenPrice, null);
});
