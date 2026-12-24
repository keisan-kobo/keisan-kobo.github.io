import test from "node:test";
import assert from "node:assert/strict";
import { MATERIALS, areaSqFt, volumeFt3, ft3ToYd3, bagsNeeded, coverPerYd3, mulchResult, money } from "../src/en/tools/mulch-calculator/calc.js";

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("20 x 10 ft, 3 in, 5% extra: 200 sq ft, 52.5 ft3, 1.9444 yd3, 27 bags of 2, 18 bags of 3", () => {
  const r = mulchResult({ shape: "rect", a: 20, b: 10, depthIn: 3, extraPct: 5 });
  close(r.area, 200);
  close(r.ft3, 52.5);
  close(r.yd3, 52.5 / 27);
  assert.equal(r.bags[2], 27);
  assert.equal(r.bags[3], 18);
  assert.equal(r.chosenBags, 27);
  close(ft3ToYd3(50), 1.85185185, 1e-7);
});
test("circle diameter 10 ft, 3 in, 0%: area 78.5398, 19.635 ft3, 0.7272 yd3, 10 bags of 2", () => {
  const r = mulchResult({ shape: "circle", a: 10, b: "", depthIn: 3, extraPct: 0 });
  close(r.area, Math.PI * 25);
  close(r.ft3, Math.PI * 25 * 0.25, 1e-9);
  close(r.yd3, 19.6349541 / 27, 1e-7);
  assert.equal(r.bags[2], 10);
  assert.equal(r.bags[3], 7);
  assert.equal(areaSqFt("circle", 10, 999), areaSqFt("circle", 10, 1));
});
test("bag rounding: exact multiple stays, a hair over rounds up", () => {
  assert.equal(bagsNeeded(54, 2), 27);
  assert.equal(bagsNeeded(54, 3), 18);
  assert.equal(bagsNeeded(54.0001, 2), 28);
  assert.equal(bagsNeeded(0.01, 2), 1);
  assert.equal(bagsNeeded(26.25, 2), 14);
  assert.ok(Number.isNaN(bagsNeeded(0, 2)));
  assert.ok(Number.isNaN(bagsNeeded(5, 0)));
});
test("one cubic yard covers 324/depth sq ft: 324, 108, 81; 13.5 and 9 bags per yd3", () => {
  close(coverPerYd3(1), 324);
  close(coverPerYd3(3), 108);
  close(coverPerYd3(4), 81);
  assert.ok(Number.isNaN(coverPerYd3(0)));
  close(27 / 2, 13.5);
  close(27 / 3, 9);
  close(volumeFt3(108, 3, 0) / 27, 1);
});
test("zero, blank and invalid inputs are rejected; extra 0 and blank are exact", () => {
  for (const o of [{ a: 0 }, { b: 0 }, { a: "" }, { b: "" }, { depthIn: 0 }, { depthIn: "" }, { depthIn: -1 }, { extraPct: -5 }, { a: -3 }]) {
    assert.equal(mulchResult({ shape: "rect", a: 20, b: 10, depthIn: 3, ...o }).ok, false, JSON.stringify(o));
  }
  close(mulchResult({ shape: "rect", a: 20, b: 10, depthIn: 3, extraPct: "" }).ft3, 50);
  assert.equal(mulchResult({ shape: "circle", a: 0, b: 5, depthIn: 3 }).ok, false);
});
test("costs: 27 bags x $4.50 = $121.50; bulk 1.9444 yd3 x $40 = $77.78; no price = undefined; price 0 = 0", () => {
  const r = mulchResult({ shape: "rect", a: 20, b: 10, depthIn: 3, extraPct: 5, pricePerBag: 4.5, pricePerYd3: 40 });
  close(r.bagCost, 121.5);
  close(r.bulkCost, 52.5 / 27 * 40, 1e-9);
  const n = mulchResult({ shape: "rect", a: 20, b: 10, depthIn: 3 });
  assert.equal(n.bagCost, undefined);
  assert.equal(n.bulkCost, undefined);
  const z = mulchResult({ shape: "rect", a: 20, b: 10, depthIn: 3, pricePerBag: 0, pricePerYd3: 0 });
  assert.equal(z.bagCost, 0);
  assert.equal(z.bulkCost, 0);
  const b3 = mulchResult({ shape: "rect", a: 20, b: 10, depthIn: 3, extraPct: 5, bagFt3: 3, pricePerBag: 5 });
  assert.equal(b3.chosenBags, 18);
  close(b3.bagCost, 90);
});
test("extreme: 10,000 x 10,000 ft at 12 in = 1e8 ft3 = 3,703,703.7 yd3; tiny 0.1 x 0.1 ft at 0.1 in", () => {
  const r = mulchResult({ shape: "rect", a: 1e4, b: 1e4, depthIn: 12 });
  close(r.ft3, 1e8, 1e-3);
  close(r.yd3, 1e8 / 27, 1e-3);
  const t = mulchResult({ shape: "rect", a: 0.1, b: 0.1, depthIn: 0.1 });
  close(t.ft3, 0.01 * 0.1 / 12, 1e-12);
  assert.equal(t.chosenBags, 1);
});
test("materials: defaults inside their ranges; money format", () => {
  for (const m of MATERIALS) assert.ok(m.def >= m.min && m.def <= m.max, m.key);
  assert.deepEqual(MATERIALS.map((m) => [m.min, m.max]), [[2, 4], [4, 6], [2, 4]]);
  assert.equal(money(121.5), "$121.50");
  assert.equal(money(NaN), "—");
});

test("小さい袋：52.5 ft3 → 0.75 で70袋、0.5 で105袋", () => {
  const r = (bagFt3) => mulchResult({ shape: "rect", a: 20, b: 10, depthIn: 3, extraPct: 5, bagFt3 }).chosenBags;
  assert.equal(r(0.75), 70); assert.equal(r(0.5), 105);
});
