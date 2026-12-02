import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_PRICE, fuelEconomy, tripCost } from "../src/tools/nenpi/calc.js";

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≈ ${b}`);

test("既定の単価は170円/L（仮の目安）", () => assert.equal(DEFAULT_PRICE, 170));

test("満タン法：420km÷30L＝14km/L、100kmあたり7.14L、1kmあたり170/14", () => {
  const r = fuelEconomy({ distance: 420, liters: 30, price: 170 });
  assert.equal(r.kmpl, 14);
  near(r.litersPer100km, 7.142857142857143);
  assert.equal(r.total, 5100);
  near(r.perKm, 170 / 14);
});

test("満タン法：単価なし・単価0・距離0・給油量0", () => {
  const r = fuelEconomy({ distance: 420, liters: 30 });
  assert.equal(r.valid, true);
  assert.equal(r.total, undefined);
  assert.equal(fuelEconomy({ distance: 420, liters: 30, price: 0 }).perKm, 0);
  assert.equal(fuelEconomy({ distance: 0, liters: 30 }).valid, false);
  assert.equal(fuelEconomy({ distance: 100, liters: 0 }).valid, false);
});

test("ガソリン代：片道30km・14km/L・170円。往復60km→4.2857L→約728.57円", () => {
  const one = tripCost({ distance: 30, kmpl: 14, price: 170 });
  near(one.liters, 30 / 14);
  near(one.cost, (30 / 14) * 170); // 364.29
  const rt = tripCost({ distance: 30, kmpl: 14, price: 170, roundTrip: true });
  assert.equal(rt.km, 60);
  near(rt.cost, (60 / 14) * 170); // 728.571…
  assert.equal(Math.round(rt.cost), 729);
  near(rt.perKm, 170 / 14);
});

test("月・年：往復728.57円×20回＝14,571円、×12＝174,857円", () => {
  const r = tripCost({ distance: 30, kmpl: 14, price: 170, roundTrip: true, tripsPerMonth: 20 });
  near(r.month, (60 / 14) * 170 * 20, 1e-6);
  assert.equal(Math.round(r.month), 14571);
  assert.equal(Math.round(r.year), 174857);
  near(r.monthLiters, (60 / 14) * 20);
  near(r.yearLiters, (60 / 14) * 240);
});

test("境界：月0回、単価0、燃費0、距離0、空欄、負数、文字", () => {
  assert.equal(tripCost({ distance: 30, kmpl: 14, price: 170, tripsPerMonth: 0 }).month, 0);
  assert.equal(tripCost({ distance: 30, kmpl: 14, price: 0 }).cost, 0);
  assert.equal(tripCost({ distance: 30, kmpl: 0, price: 170 }).valid, false);
  assert.equal(tripCost({ distance: 0, kmpl: 14, price: 170 }).valid, false);
  assert.equal(tripCost({ distance: 30, kmpl: 14, price: "" }).valid, false);
  assert.equal(tripCost({ distance: 30, kmpl: 14, price: -1 }).valid, false);
  assert.equal(tripCost({ distance: 30, kmpl: 14, price: 170, tripsPerMonth: -1 }).valid, false);
  assert.equal(tripCost({ distance: "abc", kmpl: 14, price: 170 }).valid, false);
});

test("極端な値：1,000km・5km/L・300円＝60,000円、月・年なし", () => {
  const r = tripCost({ distance: 1000, kmpl: 5, price: 300 });
  assert.equal(r.liters, 200);
  assert.equal(r.cost, 60000);
  assert.equal(r.month, undefined);
});
