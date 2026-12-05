import test from "node:test";
import assert from "node:assert/strict";
import { sellingPrice, DEFAULT_TARIFF } from "../src/en/tools/3d-print-selling-price/calc.js";
import { printCostUS } from "../src/en/tools/3d-print-cost/calc.js";

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
// page defaults: $20/kg, 45 g, 5% loss, 3 h 30 min, 120 W, $0.18, packaging 0.50, 10 min at $15/h
const page = { pricePerKg: 20, usedG: 45, lossPct: 5, hours: 3, minutes: 30, watts: 120, tariff: DEFAULT_TARIFF, packaging: 0.5, laborMin: 10, hourlyRate: 15, mode: "margin", marginPct: 40 };
const simple = { pricePerKg: 20, usedG: 50, mode: "margin" }; // cost = exactly $1.00

test("page example: cost 4.02695, 40% margin -> 6.72; markup 2.5 -> 10.07 = 60.0% margin", () => {
  const cost = (0.9 + 0.42 * 0.18) / 0.95 + 0.5 + 2.5; // 4.026947...
  const r = sellingPrice(page);
  assert.ok(r.ok);
  close(r.cost, cost);
  close(r.laborCost, 2.5);
  assert.equal(r.price, 6.72); // 4.026947 / 0.6 = 6.7116 -> 6.72
  close(r.profit, 6.72 - cost);
  const k = sellingPrice({ ...page, mode: "markup", markup: 2.5 });
  assert.equal(k.price, 10.07); // 10.0674 -> 10.07
  close(k.margin, (10.07 - cost) / 10.07);
  assert.equal(Math.round(k.margin * 1000) / 10, 60);
});
test("cost part equals the 3D print cost tool (printCostUS) for the same inputs", () => {
  const a = sellingPrice({ ...page, laborMin: 0 });
  const b = printCostUS({ spoolPrice: 20, spoolWeight: 1000, usedG: 45, lossPct: 5, hours: 3, minutes: 30, watts: 120, tariff: 0.18, packaging: 0.5 });
  close(a.cost, b.perPiece);
  close(a.base.material, b.material);
  close(a.base.electricity, b.electricity);
  close(a.base.lossAmount, b.lossAmount);
});
test("margin with percent fee and fixed fee: cost 1.00, 10% fee, $0.30 fixed, 30% margin -> (1.30)/0.6 = 2.1667 -> 2.17", () => {
  const r = sellingPrice({ ...simple, marginPct: 30, feePct: 10, fixedFee: 0.3 });
  assert.equal(r.price, 2.17);
  close(r.feeAmount, 0.217 + 0.3);
  close(r.profit, 2.17 - 0.517 - 1);
  close(r.margin, 0.653 / 2.17);
  assert.ok(r.margin >= 0.3 && r.margin < 0.3 + 0.01 / 2.17 + 1e-9);
});
test("markup mode: fees come out of profit (cost 1, x2.5, 10% + $0.30 -> price 2.50, profit 0.95)", () => {
  const r = sellingPrice({ ...simple, mode: "markup", markup: 2.5, feePct: 10, fixedFee: 0.3 });
  assert.equal(r.price, 2.5);
  close(r.feeAmount, 0.55);
  close(r.profit, 0.95);
  close(r.markup, 2.5);
});
test("labor: 30 min at $20/h adds $10; cost 11, 50% margin -> exactly 22.00 (no spurious extra cent)", () => {
  const r = sellingPrice({ ...simple, laborMin: 30, hourlyRate: 20, marginPct: 50 });
  close(r.cost, 11);
  assert.equal(r.price, 22);
  assert.equal(sellingPrice({ ...simple, laborMin: 30 }).laborCost, 0); // minutes without a rate = $0
});
test("rounding up to the cent: cost 1, 33% margin -> 1.4925 -> 1.50; 0% margin -> price = cost", () => {
  assert.equal(sellingPrice({ ...simple, marginPct: 33 }).price, 1.5);
  const z = sellingPrice({ ...simple, marginPct: 0 });
  assert.equal(z.price, 1);
  close(z.profit, 0);
  assert.equal(sellingPrice({ ...simple, packaging: 2, marginPct: 40 }).price, 5); // 3.00 / 0.6 = 5 exactly
});
test("round trip: the resulting margin is >= target and one cent less would fall short", () => {
  for (const [mp, fp, fx, g] of [[40, 0, 0, 45], [25, 6.5, 0.3, 80], [10, 12, 0.49, 7], [60, 15, 0, 130], [5, 3, 0.2, 200]]) {
    const r = sellingPrice({ ...simple, usedG: g, packaging: 0.37, marginPct: mp, feePct: fp, fixedFee: fx });
    const profitAt = (price) => price - (price * fp) / 100 - fx - r.cost;
    assert.ok(profitAt(r.price) / r.price >= mp / 100 - 1e-9, `target ${mp}`);
    assert.ok(profitAt(r.price - 0.01) / (r.price - 0.01) < mp / 100, `minimal ${mp}`);
    close(r.profit, profitAt(r.price));
  }
});
test("invalid: fee + margin >= 100%, fee >= 100%, markup < 1, missing filament, negatives, failure rate > 90", () => {
  assert.equal(sellingPrice({ ...simple, marginPct: 70, feePct: 30 }).ok, false);
  assert.equal(sellingPrice({ ...simple, marginPct: 60, feePct: 40 }).ok, false);
  assert.equal(sellingPrice({ ...simple, marginPct: 99, feePct: 1 }).ok, false);
  assert.equal(sellingPrice({ ...simple, marginPct: 69.9, feePct: 30 }).ok, true);
  assert.equal(sellingPrice({ ...simple, mode: "markup", markup: 2, feePct: 100 }).ok, false);
  assert.equal(sellingPrice({ ...simple, mode: "markup", markup: 0.9 }).ok, false);
  assert.equal(sellingPrice({ ...simple, mode: "markup", markup: "" }).ok, false);
  assert.equal(sellingPrice({ ...simple, mode: "markup", markup: 1 }).price, 1);
  assert.equal(sellingPrice({ ...simple, pricePerKg: "" }).ok, false);
  assert.equal(sellingPrice({ ...simple, usedG: 0 }).ok, false);
  assert.equal(sellingPrice({ ...simple, laborMin: -1 }).ok, false);
  assert.equal(sellingPrice({ ...simple, feePct: -1 }).ok, false);
  assert.equal(sellingPrice({ ...simple, marginPct: -5 }).ok, false);
  assert.equal(sellingPrice({ ...simple, lossPct: 91 }).ok, false);
});
test("blank margin = 0% (price just covers cost and fees); extreme values stay finite", () => {
  const r = sellingPrice({ ...simple, feePct: 10 });
  assert.equal(r.price, 1.12); // 1 / 0.9 = 1.1111 -> 1.12
  const x = sellingPrice({ pricePerKg: 1e6, usedG: 1e4, mode: "margin", marginPct: 90, hourlyRate: 1000, laborMin: 600 });
  assert.ok(Number.isFinite(x.price));
});
