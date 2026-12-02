import test from "node:test";
import assert from "node:assert/strict";
import { ratedWatts, batteryWh, runtimeMinutes, requiredWh, formatMinutes } from "../src/en/tools/ups-runtime/calc.js";

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("1000 VA x 0.6 = 600 W; invalid power factor -> NaN", () => {
  close(ratedWatts(1000, 0.6), 600);
  assert.ok(Number.isNaN(ratedWatts(1000, 1.2)));
});
test("12 V x 9 Ah x 1 = 108 Wh; direct Wh wins", () => {
  close(batteryWh({ volt: 12, ah: 9, count: 1 }), 108);
  close(batteryWh({ wh: 200, volt: 12, ah: 9 }), 200);
});
test("108 Wh x 0.8 x 0.85 / 100 W x 60 = 44.064 min; half health = 22.032", () => {
  close(runtimeMinutes({ batteryWh: 108, loadW: 100 }).minutes, 44.064);
  close(runtimeMinutes({ batteryWh: 108, loadW: 100, health: 0.5 }).minutes, 22.032);
});
test("overload flag when load exceeds rated W", () => {
  const r = runtimeMinutes({ batteryWh: 108, loadW: 500, ratedW: 450 });
  assert.equal(r.overloaded, true);
  assert.equal(runtimeMinutes({ batteryWh: 108, loadW: 100, ratedW: 450 }).overloaded, false);
});
test("required Wh for 10 min at 100 W = 100/6/(0.8*0.85) = 24.51", () => {
  close(requiredWh({ loadW: 100, minutes: 10 }), 100 * (10 / 60) / 0.68, 1e-5);
});
test("English formatting", () => {
  assert.equal(formatMinutes(44.064), "44 min");
  assert.equal(formatMinutes(125), "2 h 5 min");
  assert.equal(formatMinutes(0.5), "30 sec");
  assert.equal(formatMinutes(NaN), "—");
});

// --- verifier additions (hand-calculated) ---
test("zero / blank / out-of-range inputs", () => {
  assert.ok(Number.isNaN(ratedWatts(0, 0.6)));
  assert.ok(Number.isNaN(ratedWatts(NaN, 0.6)));
  assert.ok(Number.isNaN(batteryWh({})));
  assert.equal(runtimeMinutes({ batteryWh: 108, loadW: 0 }).ok, false);
  assert.equal(runtimeMinutes({ batteryWh: NaN, loadW: 100 }).ok, false);
  assert.equal(runtimeMinutes({ batteryWh: 108, loadW: 100, usable: 0 }).ok, false);
  assert.equal(runtimeMinutes({ batteryWh: 108, loadW: 100, efficiency: 1.01 }).ok, false);
});
test("boundary: load equal to rated W is not overloaded; just above is", () => {
  const a = runtimeMinutes({ batteryWh: 108, loadW: 450, ratedW: 450 });
  assert.equal(a.overloaded, false);
  close(a.loadRatio, 1);
  assert.equal(runtimeMinutes({ batteryWh: 108, loadW: 450.01, ratedW: 450 }).overloaded, true);
  close(runtimeMinutes({ batteryWh: 108, loadW: 360, ratedW: 450 }).loadRatio, 0.8);
});
test("VA x PF: 1500 x 0.9 = 1350, PF 1 allowed, PF > 1 or 0 rejected", () => {
  close(ratedWatts(1500, 0.9), 1350);
  close(ratedWatts(750, 1), 750);
  assert.ok(Number.isNaN(ratedWatts(750, 0)));
});
test("battery Wh: 2 x 12 V x 9 Ah = 216; count 0 falls back to 1; count 3 x 7 Ah x 12 V = 252", () => {
  close(batteryWh({ volt: 12, ah: 9, count: 2 }), 216);
  close(batteryWh({ volt: 12, ah: 9, count: 0 }), 108);
  close(batteryWh({ volt: 12, ah: 7, count: 3 }), 252);
});
test("extreme: all factors 1, 1000 Wh at 1 W = 60000 min; tiny load stays finite", () => {
  close(runtimeMinutes({ batteryWh: 1000, loadW: 1, usable: 1, efficiency: 1, health: 1 }).minutes, 60000);
  assert.ok(Number.isFinite(runtimeMinutes({ batteryWh: 1e9, loadW: 1e-6 }).minutes));
});
test("round trip: required Wh for the runtime of a 108 Wh battery at 100 W is 108", () => {
  const m = runtimeMinutes({ batteryWh: 108, loadW: 100 }).minutes;
  close(requiredWh({ loadW: 100, minutes: m }), 108, 1e-4);
  assert.ok(Number.isNaN(requiredWh({ loadW: 0, minutes: 10 })));
  assert.ok(Number.isNaN(requiredWh({ loadW: 100, minutes: 0 })));
});
test("formatMinutes: 0 -> 0 sec, 59.9 -> 1 h 0 min, negative -> dash", () => {
  assert.equal(formatMinutes(0), "0 sec");
  assert.equal(formatMinutes(59.9), "1 h 0 min");
  assert.equal(formatMinutes(-1), "—");
});
