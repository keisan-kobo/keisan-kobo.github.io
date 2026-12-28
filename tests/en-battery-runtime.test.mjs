import test from "node:test";
import assert from "node:assert/strict";
import { batteryWh, loadFromInput, runtimeHours, requiredAh, roundUp, formatHours } from "../src/en/tools/battery-runtime/calc.js";

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("12 V x 100 Ah = 1200 Wh; 2 in parallel = 2400; invalid -> NaN", () => {
  close(batteryWh(12, 100), 1200);
  close(batteryWh(12, 100, 2), 2400);
  assert.ok(Number.isNaN(batteryWh(12, 0)));
  assert.ok(Number.isNaN(batteryWh("", 100)));
});
test("100 W AC at 85%: battery supplies 117.647 W; DC watts as is; 10 A at 12 V = 120 W", () => {
  close(loadFromInput({ kind: "ac", value: 100, inverterEfficiency: 0.85 }).batteryW, 100 / 0.85);
  close(loadFromInput({ kind: "dc-w", value: 100 }).batteryW, 100);
  close(loadFromInput({ kind: "dc-a", value: 10, volts: 12 }).batteryW, 120);
  assert.equal(loadFromInput({ kind: "ac", value: 100, inverterEfficiency: 1.2 }).ok, false);
  assert.equal(loadFromInput({ kind: "ac", value: 0 }).ok, false);
});
test("12 V 100 Ah lead-acid 50%, 100 W DC = 6 h; LiFePO4 80% = 9.6 h", () => {
  close(runtimeHours(1200, 0.5, 100), 6);
  close(runtimeHours(1200, 0.8, 100), 9.6);
});
test("12 V 100 Ah lead-acid, 100 W AC at 85% = 600 / 117.647 = 5.1 h", () => {
  close(runtimeHours(1200, 0.5, 100 / 0.85), 5.1);
});
test("Ah needed: 100 W DC for 8 h at 12 V, 50% = 800 / 6 = 133.33 Ah; round trip with runtime", () => {
  close(requiredAh(100, 8, 12, 0.5), 800 / 6);
  close(runtimeHours(12 * requiredAh(100, 8, 12, 0.5), 0.5, 100), 8);
  assert.ok(Number.isNaN(requiredAh(100, 0, 12, 0.5)));
  assert.ok(Number.isNaN(requiredAh(100, 8, 12, 0)));
});
test("invalid runtime inputs -> NaN", () => {
  assert.ok(Number.isNaN(runtimeHours(1200, 1.1, 100)));
  assert.ok(Number.isNaN(runtimeHours(1200, 0.5, 0)));
});
test("formatHours", () => {
  assert.equal(formatHours(5.1), "5 h 6 min");
  assert.equal(formatHours(0.5), "30 min");
  assert.equal(formatHours(NaN), "—");
});

// ---- verification additions (2026-12-03) ----
test("[verify] 2 x 24 V 200 Ah parallel = 9600 Wh; LiFePO4 80% = 7680 Wh; 480 W DC = 16 h", () => {
  close(batteryWh(24, 200, 2), 9600);
  close(runtimeHours(9600, 0.8, 480), 16);
});
test("[verify] 5 A DC at 12 V = 60 W; 12 V 100 Ah lead-acid 50% = 10 h", () => {
  const l = loadFromInput({ kind: "dc-a", value: 5, volts: 12 });
  close(l.batteryW, 60);
  close(runtimeHours(1200, 0.5, l.batteryW), 10);
  assert.equal(loadFromInput({ kind: "dc-a", value: 5 }).ok, false);
});
test("[verify] inverter efficiency boundaries: 100% = no loss, 0 and NaN rejected", () => {
  close(loadFromInput({ kind: "ac", value: 1000, inverterEfficiency: 1 }).batteryW, 1000);
  assert.equal(loadFromInput({ kind: "ac", value: 1000, inverterEfficiency: 0 }).ok, false);
  assert.equal(loadFromInput({ kind: "ac", value: 1000, inverterEfficiency: NaN }).ok, false);
  assert.equal(loadFromInput({ kind: "bogus", value: 10 }).ok, false);
});
test("[verify] Ah needed for 100 W AC (85%) for 8 h at 12 V, 50% = 117.647 x 8 / 6 = 156.86 Ah", () => {
  close(requiredAh(100 / 0.85, 8, 12, 0.5), (100 / 0.85) * 8 / 6);
  close(requiredAh(100 / 0.85, 8, 12, 0.5), 156.862745, 1e-5);
});
test("[verify] parallel count: blank = 1, 0 and 0.5 invalid, non-integer floors (2.9 -> 2)", () => {
  close(batteryWh(12, 100, ""), 1200);
  assert.ok(Number.isNaN(batteryWh(12, 100, 0)));
  assert.ok(Number.isNaN(batteryWh(12, 100, 0.5)));
  close(batteryWh(12, 100, 2.9), 2400);
});
test("[verify] extremes: 1 W load on 1 Ah 1 V; huge bank stays finite; 100% usable", () => {
  close(runtimeHours(1, 1, 1), 1);
  assert.ok(Number.isFinite(runtimeHours(batteryWh(48, 1e6, 100), 0.8, 0.001)));
  close(runtimeHours(1200, 1, 100), 12);
});
test("[verify] formatHours boundaries", () => {
  assert.equal(formatHours(0), "0 min");
  assert.equal(formatHours(1), "1 h 0 min");
  assert.equal(formatHours(9.6), "9 h 36 min");
  assert.equal(formatHours(-1), "—");
});
test("rounding up ignores floating-point noise: 3 W x 12 h / (12 V x 0.6) = 5 Ah, not 6", () => {
  assert.equal(roundUp(requiredAh(3, 12, 12, 0.6)), 5);
  assert.equal(roundUp(requiredAh(3, 24, 12, 0.3)), 20);
  assert.equal(roundUp(requiredAh(100 / 0.85, 8, 12, 0.5)), 157);
  assert.ok(Number.isNaN(roundUp(NaN)));
});
