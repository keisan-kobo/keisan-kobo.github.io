import test from "node:test";
import assert from "node:assert/strict";
import { dailyNeedWh, requiredPanelW, panelCount, panelOptions, batteryWhNeeded, batteryAh, roundUp } from "../src/en/tools/solar-panel-size/calc.js";

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("1000 Wh/day, 4 h, 0.8 -> 312.5 W; 2 x 200 W or 4 x 100 W", () => {
  close(requiredPanelW(1000, 4, 0.8), 312.5);
  assert.equal(panelCount(312.5, 200), 2);
  assert.equal(panelCount(312.5, 100), 4);
  assert.equal(panelCount(312.5, 400), 1);
});
test("exact multiple does not round up: 400 W / 200 W = 2", () => {
  assert.equal(panelCount(400, 200), 2);
  assert.equal(panelCount(400.5, 200), 3);
});
test("panelOptions: 312.5 W at 4 h, 0.8 -> 200 W x 2 = 400 W gives 1280 Wh/day", () => {
  const o = panelOptions(312.5, 4, 0.8);
  assert.deepEqual(o.map((x) => x.count), [4, 2, 1]);
  close(o[1].totalW, 400);
  close(o[1].dailyWh, 400 * 4 * 0.8);
});
test("daily Wh: direct value wins; watts x hours otherwise; bad -> NaN", () => {
  close(dailyNeedWh({ wh: 1000, watts: 50, hours: 2 }), 1000);
  close(dailyNeedWh({ wh: "", watts: 50, hours: 8 }), 400);
  assert.ok(Number.isNaN(dailyNeedWh({ wh: "", watts: 50, hours: 25 })));
  assert.ok(Number.isNaN(dailyNeedWh({ wh: 0 })));
});
test("battery: 1000 Wh x 2 days / 0.5 = 4000 Wh = 333.33 Ah at 12 V; LiFePO4 0.8 = 2500 Wh", () => {
  close(batteryWhNeeded(1000, 2, 0.5), 4000);
  close(batteryAh(4000, 12), 4000 / 12);
  close(batteryWhNeeded(1000, 2, 0.8), 2500);
  assert.ok(Number.isNaN(batteryWhNeeded(1000, 2, 0)));
});
test("invalid inputs -> NaN (psh 0, efficiency 0 or above 1)", () => {
  assert.ok(Number.isNaN(requiredPanelW(1000, 0, 0.8)));
  assert.ok(Number.isNaN(requiredPanelW(1000, 4, 0)));
  assert.ok(Number.isNaN(requiredPanelW(1000, 4, 1.2)));
  assert.ok(Number.isNaN(requiredPanelW(0, 4, 0.8)));
});

// ---- verification additions (2026-12-03) ----
test("[verify] 500 Wh, 5 h, 0.8 -> 125 W: 2 x 100 W, 1 x 200 W, 1 x 400 W", () => {
  close(requiredPanelW(500, 5, 0.8), 125);
  assert.deepEqual(panelOptions(125, 5, 0.8).map((x) => x.count), [2, 1, 1]);
});
test("[verify] 1600 Wh, 4 h, 0.8 -> exactly 500 W: 5 x 100, 3 x 200 (2.5 rounds up), 2 x 400", () => {
  const w = requiredPanelW(1600, 4, 0.8);
  close(w, 500);
  assert.deepEqual(panelOptions(w, 4, 0.8).map((x) => x.count), [5, 3, 2]);
});
test("[verify] efficiency 100% -> 1000 / 4 = 250 W; 0.5 -> 500 W", () => {
  close(requiredPanelW(1000, 4, 1), 250);
  close(requiredPanelW(1000, 4, 0.5), 500);
});
test("[verify] watts x hours: 50 W x 24 h = 1200 Wh; hours 0 and 24.5 invalid; Wh blank and no watts -> NaN", () => {
  close(dailyNeedWh({ wh: "", watts: 50, hours: 24 }), 1200);
  assert.ok(Number.isNaN(dailyNeedWh({ wh: "", watts: 50, hours: 0 })));
  assert.ok(Number.isNaN(dailyNeedWh({ wh: "", watts: 50, hours: 24.5 })));
  assert.ok(Number.isNaN(dailyNeedWh({ wh: "", watts: "", hours: "" })));
});
test("[verify] battery: LiFePO4 1000 Wh x 3 days / 0.8 = 3750 Wh = 156.25 Ah at 24 V; 0 days -> NaN; 100% usable", () => {
  close(batteryWhNeeded(1000, 3, 0.8), 3750);
  close(batteryAh(3750, 24), 156.25);
  assert.ok(Number.isNaN(batteryWhNeeded(1000, 0, 0.8)));
  close(batteryWhNeeded(1000, 1, 1), 1000);
  assert.ok(Number.isNaN(batteryWhNeeded(1000, 1, 1.01)));
});
test("[verify] extremes: 1 Wh at PSH 0.1 stays tiny and rounds up to 1 panel; 1e6 Wh stays finite", () => {
  const w = requiredPanelW(1, 0.1, 0.8);
  close(w, 12.5);
  assert.equal(panelCount(w, 100), 1);
  assert.ok(Number.isFinite(requiredPanelW(1e6, 0.1, 0.8)));
});
test("rounding up ignores floating-point noise: 350 Wh / (2 h x 0.7) = 250 W, not 251", () => {
  assert.equal(roundUp(requiredPanelW(350, 2, 0.7)), 250);
  assert.equal(roundUp(requiredPanelW(1000, 4, 0.8)), 313);
  assert.equal(roundUp(batteryWhNeeded(350, 1, 0.7)), 500);
  assert.equal(roundUp(batteryAh(batteryWhNeeded(1750, 3, 0.7), 12)), 625);
  assert.equal(roundUp(250.01), 251);
  assert.ok(Number.isNaN(roundUp(NaN)));
});
