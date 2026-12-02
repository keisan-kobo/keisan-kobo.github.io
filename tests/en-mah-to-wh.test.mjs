import test from "node:test";
import assert from "node:assert/strict";
import { mahToWh, whToMah, flightCategory, displayDigits, CATEGORY_LABEL } from "../src/en/tools/mah-to-wh/calc.js";

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("10,000 mAh at 3.7 V -> 37 Wh; 27,000 mAh -> 99.9 Wh", () => {
  close(mahToWh(10000), 37);
  close(mahToWh(27000), 99.9);
});
test("Wh to mAh: 37 Wh at 3.7 V -> 10,000 mAh; invalid -> NaN", () => {
  close(whToMah(37), 10000);
  assert.ok(Number.isNaN(mahToWh(-1)));
  assert.ok(Number.isNaN(whToMah(10, 0)));
});
test("categories: 100 and 160 exactly are the lower group", () => {
  assert.equal(flightCategory(100), "ok100");
  assert.equal(flightCategory(100.5), "ok160");
  assert.equal(flightCategory(160), "ok160");
  assert.equal(flightCategory(160.01), "over160");
  assert.equal(flightCategory(NaN), "");
});
test("display digits keep 100.0036 from showing as 100", () => {
  assert.ok(displayDigits(100.0036) > 2);
  assert.ok(Object.keys(CATEGORY_LABEL).length === 3);
});

// --- verifier additions (hand-calculated) ---
test("verifier: 20,000 mAh at 5 V = 100 Wh exactly -> ok100; 32,000 mAh at 5 V = 160 Wh -> ok160", () => {
  assert.equal(flightCategory(mahToWh(20000, 5)), "ok100");
  assert.equal(flightCategory(mahToWh(32000, 5)), "ok160");
  assert.equal(flightCategory(mahToWh(32001, 5)), "over160");
});
test("verifier: rounding across a boundary shows extra digits (27028 mAh -> 100.0036; 43244 mAh -> 160.0028)", () => {
  close(mahToWh(27028), 100.0036, 1e-9);
  assert.equal(flightCategory(mahToWh(27028)), "ok160");
  assert.ok(displayDigits(mahToWh(27028)) >= 3);
  assert.equal(flightCategory(mahToWh(43244)), "over160");
  assert.ok(displayDigits(mahToWh(43244)) >= 3);
  assert.equal(displayDigits(37), 2);
});
test("verifier: zero and blank-like input", () => {
  assert.equal(mahToWh(0), 0);
  assert.equal(flightCategory(0), "ok100");
  assert.ok(Number.isNaN(mahToWh(NaN)));
  assert.ok(Number.isNaN(mahToWh(-1)));
  assert.equal(flightCategory(NaN), "");
  assert.equal(flightCategory(Infinity), "");
});
test("verifier: extreme values stay finite and over160", () => {
  close(mahToWh(1e9, 3.7), 3.7e6, 1e-3);
  assert.equal(flightCategory(mahToWh(1e9)), "over160");
  close(whToMah(160, 3.7), 43243.2432432, 1e-4);
});
test("verifier: round trip and voltage sensitivity (5 V overstates by 5/3.7 = 1.351)", () => {
  close(whToMah(mahToWh(12345, 3.85), 3.85), 12345, 1e-9);
  close(mahToWh(10000, 5) / mahToWh(10000, 3.7), 5 / 3.7, 1e-12);
});
test("verifier: CATEGORY_NOTE text matches FAA (carry-on only, two spares, not allowed)", async () => {
  const { CATEGORY_NOTE } = await import("../src/en/tools/mah-to-wh/calc.js");
  assert.match(CATEGORY_NOTE.ok160, /two spare/);
  assert.match(CATEGORY_NOTE.ok160, /approval/);
  assert.match(CATEGORY_NOTE.over160, /Not allowed/);
});
