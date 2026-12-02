import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_LOSS, WEATHER, ORIENTATION, REGIONS, combinedCoef, chargeAmountWh, solarPower, chargeHours, dailyEnergyWh, chargeDays } from "../src/en/tools/solar-charge-time/calc.js";

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("200 W, 0.8, sunny, good angle: 160 W; 1000 Wh from 0 -> 6.25 h", () => {
  const coef = combinedCoef(DEFAULT_LOSS, WEATHER[0].factor, ORIENTATION[0].factor);
  const sp = solarPower(200, 1, coef, "");
  close(sp.usedW, 160);
  close(chargeHours(chargeAmountWh(1000, 0, 100), sp.usedW), 6.25);
});
test("input limit 100 W -> 10 h, 60 W wasted", () => {
  const sp = solarPower(200, 1, 0.8, 100);
  close(sp.usedW, 100);
  close(sp.wastedW, 60);
  close(chargeHours(1000, sp.usedW), 10);
});
test("daily output: 160 W x 5 h = 800 Wh; 1000 Wh takes 1.25 days; weather not double counted", () => {
  const daily = dailyEnergyWh(160, 5);
  close(daily, 800);
  close(chargeDays(1000, daily), 1.25);
  close(combinedCoef(0.8, 1, 0.7), 0.56);
});
test("invalid input gives NaN / not ok; regions are positive", () => {
  assert.ok(Number.isNaN(combinedCoef(0, 1)));
  assert.equal(solarPower(0, 1, 0.8, "").ok, false);
  assert.ok(Number.isNaN(chargeAmountWh(1000, 50, 101)));
  assert.ok(REGIONS.length === 5 && REGIONS.every((r) => r.v > 0));
});

// --- verifier additions (hand-calculated) ---
test("verifier: 100 W x 2 panels, 0.8, cloudy 0.2 -> 32 W; 500 Wh from 20% to 80% = 300 Wh -> 9.375 h", () => {
  const coef = combinedCoef(0.8, WEATHER[1].factor, ORIENTATION[0].factor);
  close(coef, 0.16);
  const sp = solarPower(100, 2, coef, "");
  close(sp.usedW, 32);
  const wh = chargeAmountWh(500, 20, 80);
  close(wh, 300);
  close(chargeHours(wh, sp.usedW), 9.375);
});
test("verifier: poor angle 0.7 with sunny: 200 W x 0.8 x 0.7 = 112 W; daily at 4 h (no weather) = 448 Wh", () => {
  const c = combinedCoef(0.8, 1, ORIENTATION[1].factor);
  const sp = solarPower(200, 1, c, "");
  close(sp.usedW, 112);
  close(dailyEnergyWh(sp.usedW, 4), 448);
});
test("verifier: already full / no change -> 0 Wh, 0 hours, 0 days", () => {
  close(chargeAmountWh(1000, 100, 100), 0);
  close(chargeHours(0, 160), 0);
  close(chargeDays(0, 544), 0);
  assert.ok(chargeAmountWh(1000, 80, 20) <= 0 || Number.isNaN(chargeAmountWh(1000, 80, 20))); // reversed range never gives positive energy
});
test("verifier: input limit above panel output has no effect; limit below caps and reports waste", () => {
  const a = solarPower(200, 1, 0.8, 500);
  close(a.usedW, 160);
  assert.equal(a.limited, false);
  const b = solarPower(200, 3, 0.8, 300);
  close(b.panelW, 480);
  close(b.usedW, 300);
  close(b.wastedW, 180);
  assert.equal(b.limited, true);
});
test("verifier: zero / blank peak sun hours -> NaN daily and days (no division by zero shown)", () => {
  assert.ok(!Number.isFinite(dailyEnergyWh(160, 0)));
  assert.ok(!Number.isFinite(dailyEnergyWh(160, NaN)));
  assert.ok(!Number.isFinite(chargeDays(1000, NaN)));
});
test("verifier: regional guide never exceeds PVWatts annual (tilt = latitude) values fetched 2026-12-02", () => {
  // PVWatts v8 solrad_annual, kWh/m2/day: Phoenix 6.57, Albuquerque 6.48, Atlanta 5.09, Houston 5.15,
  // Chicago 4.46, Minneapolis 4.66, Boston 4.71, Seattle 3.83
  const pvwatts = { southwest: 6.48, southeast: 5.09, midwest: 4.46, northeast: 4.71, pnw: 3.83 };
  for (const r of REGIONS) assert.ok(r.v <= pvwatts[r.key], `${r.key} ${r.v} > ${pvwatts[r.key]}`);
});
test("verifier: extreme: 10 kW array into 1,000 Wh at 100 W limit, and 1 W panel", () => {
  const sp = solarPower(1000, 10, 0.8, 100);
  close(sp.usedW, 100);
  close(chargeHours(1000, sp.usedW), 10);
  close(chargeHours(1000, solarPower(1, 1, 0.8, "").usedW), 1250);
});
