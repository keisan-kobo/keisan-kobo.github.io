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
