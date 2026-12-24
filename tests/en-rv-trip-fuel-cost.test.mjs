import test from "node:test";
import assert from "node:assert/strict";
import { tripCost, towingExtra, money } from "../src/en/tools/rv-trip-fuel-cost/calc.js";

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("450 mi one way, 14 MPG, $3.50: 32.142857 gal, $112.50, $0.25/mi; 3 nights x $45 = $135; total $247.50", () => {
  const r = tripCost({ miles: 450, mpg: 14, pricePerGal: 3.5, nights: 3, campPerNight: 45 });
  close(r.gallons, 450 / 14);
  close(r.fuelCost, 112.5);
  close(r.fuelPerMile, 0.25);
  close(r.campCost, 135);
  close(r.total, 247.5);
});
test("round trip doubles distance and fuel: 900 mi, $225", () => {
  const r = tripCost({ miles: 450, roundTrip: true, mpg: 14, pricePerGal: 3.5 });
  close(r.driven, 900);
  close(r.fuelCost, 225);
  close(r.total, 225);
});
test("towing loss 20%: 11.2 MPG, 40.178571 gal, $140.625; extra $28.125", () => {
  const r = tripCost({ miles: 450, mpg: 14, pricePerGal: 3.5, towingLossPct: 20 });
  close(r.effMpg, 11.2);
  close(r.gallons, 40.1785714, 1e-6);
  close(r.fuelCost, 140.625);
  close(towingExtra(r, 450, false, 14, 3.5), 28.125);
  const rt = tripCost({ miles: 450, roundTrip: true, mpg: 14, pricePerGal: 3.5, towingLossPct: 20 });
  close(towingExtra(rt, 450, true, 14, 3.5), 56.25);
  assert.ok(Number.isNaN(towingExtra({ ok: false }, 450, false, 14, 3.5)));
});
test("zero and blank: price 0 gives $0 fuel; nights/camp blank = 0; towing blank = 0", () => {
  const r = tripCost({ miles: 100, mpg: 10, pricePerGal: 0 });
  assert.equal(r.ok, true);
  assert.equal(r.fuelCost, 0);
  const b = tripCost({ miles: 100, mpg: 10, pricePerGal: 4, nights: "", campPerNight: "", towingLossPct: "" });
  close(b.fuelCost, 40);
  close(b.total, 40);
  const n0 = tripCost({ miles: 100, mpg: 10, pricePerGal: 4, nights: 0, campPerNight: 50 });
  close(n0.campCost, 0);
});
test("invalid: miles 0 or blank, MPG 0, price blank or negative, towing 100 or -1, negative nights/camp", () => {
  const ok = { miles: 100, mpg: 10, pricePerGal: 4 };
  for (const o of [{ miles: 0 }, { miles: "" }, { miles: -5 }, { mpg: 0 }, { mpg: "" }, { pricePerGal: "" }, { pricePerGal: -1 }, { towingLossPct: 100 }, { towingLossPct: -1 }, { nights: -1 }, { campPerNight: -1 }]) {
    assert.equal(tripCost({ ...ok, ...o }).ok, false, JSON.stringify(o));
  }
});
test("extreme: 95% towing loss on 14 MPG = 0.7 MPG; 1e6 miles at 0.1 MPG, $3.50 = $35,000,000", () => {
  close(tripCost({ miles: 100, mpg: 14, pricePerGal: 1, towingLossPct: 95 }).effMpg, 0.7);
  close(tripCost({ miles: 1e6, mpg: 0.1, pricePerGal: 3.5 }).fuelCost, 3.5e7, 1e-3);
});
test("money", () => {
  assert.equal(money(112.5), "$112.50");
  assert.equal(money(1234567.891), "$1,234,567.89");
  assert.equal(money(NaN), "—");
});
test("page example at $3.32: $106.71 one way, $241.71 with 3 nights, $213.43 round trip", () => {
  const p = { miles: 450, mpg: 14, pricePerGal: 3.32 };
  close(tripCost({ ...p, nights: 3, campPerNight: 45 }).total, 241.714286, 1e-6);
  close(tripCost(p).fuelCost, 106.714286, 1e-6);
  close(tripCost({ ...p, roundTrip: true }).fuelCost, 213.428571, 1e-6);
});
