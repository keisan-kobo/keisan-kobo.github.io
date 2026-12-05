import test from "node:test";
import assert from "node:assert/strict";
import { kerosene, HEATERS, DEFAULT_TANK_L, CAN_L, roundTo } from "../src/tools/toyu-nissuu/calc.js";

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("手計算（ページ初期値・本文の例）：18L、0.36L/h、1台、8h/日、30日、144.3円/L", () => {
  const r = kerosene({ tankL: 18, fuelLph: 0.36, hoursPerDay: 8, units: 1, monthDays: 30, pricePerL: 144.3 });
  assert.equal(r.valid, true);
  close(r.hours, 50); // 18 / 0.36
  close(r.days, 6.25);
  close(r.dayL, 2.88);
  close(r.monthL, 86.4);
  close(r.monthCansExact, 4.8);
  assert.equal(r.monthCans, 5);
  close(r.dayCost, 2.88 * 144.3);
  close(r.monthCost, 86.4 * 144.3); // 12,467.52
  close(r.tankCost, 18 * 144.3); // 2,597.4
});

test("台数：2台なら同じ灯油は半分の時間でなくなる", () => {
  const a = kerosene({ tankL: 18, fuelLph: 0.36, hoursPerDay: 8, units: 1 });
  const b = kerosene({ tankL: 18, fuelLph: 0.36, hoursPerDay: 8, units: 2 });
  close(b.hours, a.hours / 2);
  close(b.monthL, a.monthL * 2);
});

test("公式仕様の表：燃焼継続時間（カタログ）とタンク÷燃料消費量が合う（コロナ FH-CP25Y 3.6L、0.243〜0.064L/h → 14.8〜56.3h）", () => {
  const cp = HEATERS.find((h) => h.key === "corona-fhcp25y");
  assert.equal(roundTo(cp.tankL / cp.maxLph, 1), 14.8);
  assert.equal(roundTo(cp.tankL / cp.minLph, 1), 56.3);
  const d = HEATERS.find((h) => h.key === "dainichi-fw66l"); // 9.0L, 0.642〜0.130 → 14.0〜69.2h
  assert.equal(roundTo(d.tankL / d.maxLph, 1), 14.0);
  assert.equal(roundTo(d.tankL / d.minLph, 1), 69.2);
  const e = HEATERS.find((h) => h.key === "dainichi-fx32er"); // 5.0L, 0.311〜0.072 → 16.1〜69.4h
  assert.equal(roundTo(e.tankL / e.maxLph, 1), 16.1);
  assert.equal(roundTo(e.tankL / e.minLph, 1), 69.4);
});

test("価格が空欄なら金額は出さない／缶の本数は切り上げ", () => {
  const r = kerosene({ tankL: 18, fuelLph: 0.5, hoursPerDay: 10 });
  assert.equal(r.hasPrice, false);
  assert.equal(r.dayCost, null);
  close(r.monthL, 150);
  assert.equal(r.monthCans, 9); // 8.33 → 9
  assert.equal(DEFAULT_TANK_L, 18);
  assert.equal(CAN_L, 18);
  // ちょうど割り切れるときは増えない（0.6L/h×10h×30日＝180L＝10缶）
  assert.equal(kerosene({ tankL: 18, fuelLph: 0.6, hoursPerDay: 10 }).monthCans, 10);
});

test("入力チェック", () => {
  assert.equal(kerosene({ fuelLph: 0.3, hoursPerDay: 5 }).valid, false);
  assert.equal(kerosene({ tankL: 18, fuelLph: 0, hoursPerDay: 5 }).valid, false);
  assert.equal(kerosene({ tankL: 18, fuelLph: 0.3, hoursPerDay: 25 }).valid, false);
  assert.equal(kerosene({ tankL: 18, fuelLph: 0.3, hoursPerDay: 5, units: 0 }).valid, false);
  assert.equal(kerosene({ tankL: 18, fuelLph: 0.3, hoursPerDay: 5, units: 1.5 }).valid, false);
  assert.equal(kerosene({ tankL: 18, fuelLph: 0.3, hoursPerDay: 5, pricePerL: -1 }).valid, false);
  assert.equal(kerosene({ tankL: "あ", fuelLph: 0.3, hoursPerDay: 5 }).valid, false);
});
