import test from "node:test";
import assert from "node:assert/strict";
import { PRESETS, DEFAULT_EFFICIENCY, requiredCapacity, runtimeHours, sizeClass, amps } from "../src/en/tools/power-station-runtime/calc.js";

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("blanket 100W x 8h at 85% -> 800Wh load, 941.18Wh required", () => {
  const r = requiredCapacity([{ w: 100, hours: 8, count: 1 }], DEFAULT_EFFICIENCY, 1);
  close(r.loadWh, 800);
  close(r.requiredWh, 800 / 0.85);
  close(r.peakW, 100);
});
test("runtime: 1000Wh, 100W, 85% -> 8.5h", () => close(runtimeHours(1000, 100, 0.85), 8.5));
test("amps at 120V: 1500W -> 12.5A; invalid -> NaN", () => {
  close(amps(1500), 12.5);
  assert.ok(Number.isNaN(amps(-1)));
});
test("size classes and presets", () => {
  assert.match(sizeClass(941), /1,000/);
  assert.equal(sizeClass(0), "");
  assert.ok(PRESETS.length >= 10 && PRESETS.every((p) => p.w > 0 && p.hours > 0));
});

// ---- verifier additions (independent hand calculations) ----
import { ceilWh } from "../src/en/tools/power-station-runtime/calc.js";

test("verify: 2 kettles 1500W x 0.1h, 3 days, 85% -> 900Wh load, 1058.82Wh, 3000W", () => {
  const r = requiredCapacity([{ w: 1500, hours: 0.1, count: 2 }], 0.85, 3);
  close(r.loadWh, 900, 1e-6);
  close(r.requiredWh, 900 / 0.85, 1e-6);
  close(r.peakW, 3000);
});
test("verify: blank count means 1; all-blank rows invalid; zero watts is valid but 0Wh", () => {
  close(requiredCapacity([{ w: 60, hours: 3, count: "" }], 1, 1).requiredWh, 180);
  const blank = requiredCapacity([{ w: NaN, hours: NaN, count: "1" }], 0.85, 1);
  assert.equal(blank.valid, false);
  const zero = requiredCapacity([{ w: 0, hours: 5, count: 1 }], 0.85, 1);
  assert.equal(zero.valid, true);
  assert.equal(zero.requiredWh, 0);
});
test("verify: invalid efficiency or days -> valid:false (0, >1, NaN, days 0)", () => {
  for (const e of [0, 1.01, NaN, -0.5]) assert.equal(requiredCapacity([{ w: 10, hours: 1, count: 1 }], e, 1).valid, false);
  assert.equal(requiredCapacity([{ w: 10, hours: 1, count: 1 }], 0.85, 0).valid, false);
  assert.equal(requiredCapacity([{ w: 10, hours: 1, count: 1 }], 0.85, NaN).valid, false);
});
test("verify: extreme values stay finite (1e6 W x 24h x 1000 days)", () => {
  const r = requiredCapacity([{ w: 1e6, hours: 24, count: 1 }], 0.85, 1000);
  close(r.loadWh, 2.4e10, 1);
  assert.ok(Number.isFinite(r.requiredWh));
});
test("verify: runtime edge cases; 100% share; 0 W and 0 Wh -> NaN", () => {
  close(runtimeHours(300, 40, 1), 7.5);
  close(runtimeHours(500, 1500, 0.85), 425 / 1500);
  assert.ok(Number.isNaN(runtimeHours(1000, 0, 0.85)));
  assert.ok(Number.isNaN(runtimeHours(0, 100, 0.85)));
});
test("verify: size class boundaries are inclusive upper bounds", () => {
  assert.match(sizeClass(300), /300 Wh or less/);
  assert.match(sizeClass(300.01), /about 500 Wh/);
  assert.match(sizeClass(500), /about 500 Wh/);
  assert.match(sizeClass(500.01), /500 to 700/);
  assert.match(sizeClass(700), /500 to 700/);
  assert.match(sizeClass(1100), /1,000 Wh/);
  assert.match(sizeClass(2200), /2,000 Wh class/);
  assert.match(sizeClass(2200.01), /Over 2,000/);
});
test("verify: amps 0W=0, 1800W=15A, bad input NaN; ceilWh float guard (21/0.7 -> 30)", () => {
  close(amps(0), 0);
  close(amps(1800), 15);
  assert.ok(Number.isNaN(amps(100, 0)));
  assert.equal(ceilWh(21 / 0.7), 30);
});
test("verify: body.html fridge example 400 kWh/yr -> 45.7 W average", () => close((400 * 1000) / 8760, 45.662, 1e-3));
