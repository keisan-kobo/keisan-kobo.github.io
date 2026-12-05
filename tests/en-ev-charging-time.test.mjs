import test from "node:test";
import assert from "node:assert/strict";
import { CHARGERS, chargeTime, formatHours, finishClock } from "../src/en/tools/ev-charging-time/calc.js";

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const base = { capacityKwh: 60, startPct: 20, targetPct: 80, chargerKw: 7.2, efficiency: 0.9 };

test("60 kWh 20-80% on 7.2 kW at 90%: 36 kWh added, 40 kWh from wall, 36/6.48 = 5.5556 h, 10.8 %/h", () => {
  const r = chargeTime(base);
  close(r.addedKwh, 36);
  close(r.wallKwh, 40);
  close(r.hours, 5.5555556, 1e-6);
  close(r.pctPerHour, 10.8);
  assert.equal(r.limitedBy, "charger");
});
test("Level 1 1.9 kW: 36 / 1.71 = 21.0526 h", () => {
  close(chargeTime({ ...base, chargerKw: 1.9 }).hours, 21.0526316, 1e-6);
});
test("charger list: kW values equal volts x amps (arithmetic)", () => {
  const byKw = Object.fromEntries(CHARGERS.map((c) => [c.kw, c.label]));
  close(120 * 12 / 1000, 1.44, 1e-9); // listed as 1.4
  close(120 * 16 / 1000, 1.92, 1e-9); // listed as 1.9
  close(240 * 30 / 1000, 7.2);
  close(240 * 40 / 1000, 9.6);
  close(240 * 48 / 1000, 11.52, 1e-9); // listed as 11.5
  assert.deepEqual(Object.keys(byKw).map(Number), [1.4, 1.9, 7.2, 9.6, 11.5]);
});
test("onboard limit: min(charger, onboard); equal, blank and 0 mean the charger", () => {
  const a = chargeTime({ ...base, chargerKw: 11.5, onboardKw: 7.2 });
  assert.equal(a.limitedBy, "onboard");
  close(a.power, 7.2);
  close(a.hours, 36 / (7.2 * 0.9));
  const b = chargeTime({ ...base, chargerKw: 7.2, onboardKw: 11 });
  assert.equal(b.limitedBy, "charger");
  close(b.power, 7.2);
  assert.equal(chargeTime({ ...base, onboardKw: 7.2 }).limitedBy, "charger");
  assert.equal(chargeTime({ ...base, onboardKw: "" }).limitedBy, "charger");
  assert.equal(chargeTime({ ...base, onboardKw: 0 }).limitedBy, "charger");
});
test("boundaries: 0-100% with efficiency 1 on 10 kWh / 10 kW = 1 h; invalid ranges rejected", () => {
  close(chargeTime({ capacityKwh: 10, startPct: 0, targetPct: 100, chargerKw: 10, efficiency: 1 }).hours, 1);
  for (const o of [{ targetPct: 20 }, { targetPct: 10 }, { targetPct: 101 }, { startPct: -1 }, { startPct: 101 }, { capacityKwh: 0 }, { capacityKwh: "" }, { chargerKw: 0 }, { efficiency: 0 }, { efficiency: 1.01 }, { startPct: NaN }]) {
    assert.equal(chargeTime({ ...base, ...o }).ok, false, JSON.stringify(o));
  }
});
test("extreme: 1000 kWh battery on 1.4 kW at 85%: 1000*0.5/(1.4*0.85) h", () => {
  close(chargeTime({ capacityKwh: 1000, startPct: 0, targetPct: 50, chargerKw: 1.4, efficiency: 0.85 }).hours, 500 / 1.19, 1e-6);
});
test("formatHours", () => {
  assert.equal(formatHours(5.5555556), "5 h 33 min");
  assert.equal(formatHours(0.5), "30 min");
  assert.equal(formatHours(1), "1 h 00 min");
  assert.equal(formatHours(0), "0 min");
  assert.equal(formatHours(NaN), "—");
  assert.equal(formatHours(-1), "—");
});
test("finishClock: crosses midnight; 22:00 + 5.5556 h = 03:33 next day; +26 h = 00:00, 2 days later", () => {
  assert.deepEqual(finishClock("22:00", 5.5555556), { clock: "03:33", days: 1 });
  assert.deepEqual(finishClock("22:00", 26), { clock: "00:00", days: 2 });
  assert.deepEqual(finishClock("08:30", 1.5), { clock: "10:00", days: 0 });
  assert.deepEqual(finishClock("23:59", 0), { clock: "23:59", days: 0 });
  assert.equal(finishClock("24:00", 1), null);
  assert.equal(finishClock("", 1), null);
  assert.equal(finishClock("10:60", 1), null);
});
