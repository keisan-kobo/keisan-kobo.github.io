import test from "node:test";
import assert from "node:assert/strict";
import { batteryWh, whToAh, whPerLb, compareBatteries, portableDraw, chargesFromPortable, flightCategory, DEFAULT_EFFICIENCY } from "../src/en/tools/tool-battery-wh/calc.js";

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("18 V x 5 Ah = 90 Wh (20V MAX uses nominal 18); 54 V x 2 Ah = 108 Wh", () => {
  close(batteryWh(18, 5), 90);
  close(batteryWh(54, 2), 108);
  close(batteryWh(18, 5, 2), 180);
  assert.ok(Number.isNaN(batteryWh(18, 0)));
});
test("Ah from Wh", () => close(whToAh(108, 18), 6));
test("airline groups per pack: 5Ah=90 ok100, 6Ah=108 ok160, 9Ah=162 over160", () => {
  const r = compareBatteries([{ volt: 18, ah: 5 }, { volt: 18, ah: 6 }, { volt: 18, ah: 9 }, { volt: 18, ah: "" }]);
  assert.deepEqual(r.map((x) => x.group), ["ok100", "ok160", "over160", ""]);
  close(r[2].ratio, 1);
  close(r[0].ratio, 90 / 162);
  assert.equal(r[3].valid, false);
});
test("two packs: Wh doubles but group still judges one pack; Wh/lb ignores count", () => {
  const r = compareBatteries([{ volt: 18, ah: 5, count: 2, lb: 1.5 }]);
  close(r[0].wh, 180);
  assert.equal(r[0].group, "ok100");
  close(r[0].perLb, 60);
});
test("Wh per pound: 90 Wh / 1.5 lb = 60; blank weight is NaN", () => {
  close(whPerLb(90, 1.5), 60);
  assert.ok(Number.isNaN(whPerLb(90, "")));
});
test("power station at 85%: 90 Wh -> 105.88 Wh drawn; 500 Wh station -> 4.72 charges", () => {
  assert.equal(DEFAULT_EFFICIENCY, 0.85);
  close(portableDraw(90, 0.85), 105.882353, 1e-5);
  close(chargesFromPortable(500, 90, 0.85), 4.722222, 1e-5);
  assert.equal(flightCategory(100), "ok100");
});

// ---- 検証担当の追記（独立した手計算）----
test("blank, zero, negative, text and Infinity inputs give NaN; blank packs counts as 1", () => {
  assert.ok(Number.isNaN(batteryWh(0, 5)));
  assert.ok(Number.isNaN(batteryWh("", 5)));
  assert.ok(Number.isNaN(batteryWh(18, "")));
  assert.ok(Number.isNaN(batteryWh(18, 5, 0)));
  assert.ok(Number.isNaN(batteryWh(-18, 5)));
  assert.ok(Number.isNaN(batteryWh("abc", 5)));
  assert.ok(Number.isNaN(batteryWh(Infinity, 5)));
  close(batteryWh(18, 5, ""), 90);
  close(batteryWh("18", "5.0"), 90);
});
test("DeWalt nominal pairs: 18x6=108, 54x2=108, 108x1=108; 36V x 2.5 Ah x 2 packs = 180", () => {
  close(batteryWh(18, 6), 108);
  close(batteryWh(54, 2), 108);
  close(batteryWh(108, 1), 108);
  close(batteryWh(36, 2.5, 2), 180);
  close(batteryWh(3.3, 18), 59.4); // floating-point cleanup (3.3*18 = 59.400000000000006)
});
test("FAA boundaries per pack: 100 ok100, 100.8 ok160, 160 ok160, 160.2 over160", () => {
  const g = (v, a) => compareBatteries([{ volt: v, ah: a }])[0].group;
  assert.equal(g(20, 5), "ok100"); // 100 Wh exactly
  assert.equal(g(18, 5.6), "ok160"); // 100.8
  assert.equal(g(32, 5), "ok160"); // 160 exactly
  assert.equal(g(18, 8.9), "over160"); // 160.2
  assert.equal(g(18, 5.5), "ok100"); // 99
});
test("extreme values: 1e6 V x 1e6 Ah is finite and over160; overflow row is invalid", () => {
  const r = compareBatteries([{ volt: 1e6, ah: 1e6 }]);
  assert.equal(r[0].wh, 1e12);
  assert.equal(r[0].group, "over160");
  assert.equal(Number.isFinite(batteryWh(1e200, 1e200)), false); // overflow: not finite, so the row is invalid
  assert.equal(compareBatteries([{ volt: 1e200, ah: 1e200 }])[0].valid, false);
});
test("Wh per pound: weight is per pack, so 2 packs of 54 Wh at 1 lb each = 54 Wh/lb; 0, negative, blank weight gives NaN", () => {
  close(compareBatteries([{ volt: 18, ah: 3, count: 2, lb: 1 }])[0].perLb, 54);
  assert.ok(Number.isNaN(whPerLb(90, 0)));
  assert.ok(Number.isNaN(whPerLb(90, -1)));
  assert.ok(Number.isNaN(whPerLb(0, 1)));
  assert.ok(Number.isNaN(compareBatteries([{ volt: 18, ah: 5, lb: "" }])[0].perLb));
});
test("power station: 100% efficiency gives 90 Wh; 2 charges at 85% = 211.76 Wh; efficiency 0 or >1 is NaN; 90 Wh station at 100% = 1 charge", () => {
  close(portableDraw(90, 1), 90);
  close(portableDraw(90, 0.85, 2), 211.764706, 1e-5);
  assert.ok(Number.isNaN(portableDraw(90, 0)));
  assert.ok(Number.isNaN(portableDraw(90, 1.01)));
  assert.ok(Number.isNaN(portableDraw(90, 0.85, 0)));
  close(chargesFromPortable(90, 90, 1), 1);
  assert.ok(Number.isNaN(chargesFromPortable(0, 90, 0.85)));
  assert.ok(Number.isNaN(chargesFromPortable(500, 0, 0.85)));
});
test("flightCategory: 0 is ok100, NaN/negative are blank; whToAh round trip", () => {
  assert.equal(flightCategory(0), "ok100");
  assert.equal(flightCategory(NaN), "");
  assert.equal(flightCategory(-1), "");
  close(whToAh(batteryWh(21.6, 3.3), 21.6), 3.3);
  assert.ok(Number.isNaN(whToAh(90, 0)));
});
