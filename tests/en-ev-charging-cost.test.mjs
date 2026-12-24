import test from "node:test";
import assert from "node:assert/strict";
import { LEVELS, kwhPerMile, wallKwh, gasCostPerMile, evCost, compareToGas, money } from "../src/en/tools/ev-charging-cost/calc.js";

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("30 kWh/100mi, $0.1817, 90%: 0.30 kWh/mi, 0.3333 wall, $0.060567/mi, $60.57/1000 mi, $726.80/yr", () => {
  const r = evCost({ mode: "kwh100", value: 30, rate: 0.1817, efficiency: 0.9, batteryKwh: 60, milesPerMonth: 1000 });
  close(r.kwhPerMile, 0.3);
  close(r.wallKwhPerMile, 1 / 3);
  close(r.costPerMile, 0.3 / 0.9 * 0.1817);
  close(r.costPer100, 6.056667, 1e-6);
  close(r.monthCost, 60.566667, 1e-6);
  close(r.yearCost, 726.8, 1e-6);
  close(r.monthKwh, 333.3333333, 1e-6);
});
test("mi/kWh: 4 mi/kWh = 0.25 kWh/mi; includesLoss ignores efficiency: 0.25 x $0.20 = $0.05/mi", () => {
  close(kwhPerMile("mikwh", 4), 0.25);
  const r = evCost({ mode: "mikwh", value: 4, rate: 0.2, efficiency: 0.5, includesLoss: true, milesPerMonth: 100 });
  close(r.costPerMile, 0.05);
  close(r.eff, 1);
  close(r.monthCost, 5);
});
test("full charge: 60 kWh / 0.9 x 0.1817 = $12.1133; DOE example 54 kWh x $0.107 (eff 1) = $5.778", () => {
  const r = evCost({ mode: "kwh100", value: 30, rate: 0.1817, efficiency: 0.9, batteryKwh: 60 });
  close(r.fullKwhWall, 66.6666667, 1e-6);
  close(r.fullCost, 12.113333, 1e-6);
  assert.equal(r.monthCost, undefined);
  const d = evCost({ mode: "kwh100", value: 30, rate: 0.107, efficiency: 1, batteryKwh: 54 });
  close(d.fullCost, 5.778, 1e-9);
});
test("zero / blank / invalid: value 0, blank, negative rate, efficiency 0 or >1 are rejected; rate 0 and miles 0 give 0", () => {
  assert.equal(evCost({ mode: "kwh100", value: 0, rate: 0.2, efficiency: 0.9 }).ok, false);
  assert.equal(evCost({ mode: "mikwh", value: 0, rate: 0.2, efficiency: 0.9 }).ok, false);
  assert.equal(evCost({ mode: "kwh100", value: "", rate: 0.2, efficiency: 0.9 }).ok, false);
  assert.equal(evCost({ mode: "kwh100", value: 30, rate: "", efficiency: 0.9 }).ok, false);
  assert.equal(evCost({ mode: "kwh100", value: 30, rate: -0.1, efficiency: 0.9 }).ok, false);
  assert.equal(evCost({ mode: "kwh100", value: 30, rate: 0.2, efficiency: 0 }).ok, false);
  assert.equal(evCost({ mode: "kwh100", value: 30, rate: 0.2, efficiency: 1.01 }).ok, false);
  assert.equal(evCost({ mode: "kwh100", value: 30, rate: 0.2, efficiency: NaN }).ok, false);
  const z = evCost({ mode: "kwh100", value: 30, rate: 0, efficiency: 1, milesPerMonth: 0, batteryKwh: 0 });
  assert.equal(z.ok, true);
  assert.equal(z.costPerMile, 0);
  assert.equal(z.monthCost, 0);
  assert.equal(z.fullCost, undefined);
  close(evCost({ mode: "kwh100", value: 30, rate: 0.2, efficiency: 1 }).costPerMile, 0.06);
});
test("gas comparison: 28 MPG at $3.50 = $0.125/mi; EV saves $0.064433/mi, $64.43/month, $773.20/yr", () => {
  const ev = evCost({ mode: "kwh100", value: 30, rate: 0.1817, efficiency: 0.9 });
  close(gasCostPerMile(28, 3.5), 0.125);
  const c = compareToGas(ev, 28, 3.5, 1000);
  close(c.savingsPerMile, 0.125 - 0.3 / 0.9 * 0.1817);
  close(c.gasMonth, 125);
  close(c.savingsMonth, 64.433333, 1e-6);
  close(c.savingsYear, 773.2, 1e-6);
});
test("expensive EV power: negative savings; bad gas inputs hide comparison", () => {
  const ev = evCost({ mode: "kwh100", value: 30, rate: 0.5, efficiency: 0.9 });
  const c = compareToGas(ev, 28, 3.5, 1000);
  assert.ok(c.savingsPerMile < 0);
  assert.equal(compareToGas(ev, 0, 3.5, 1000).ok, false);
  assert.equal(compareToGas(ev, "", 3.5, 1000).ok, false);
  assert.equal(compareToGas(ev, 28, "", 1000).ok, false);
  assert.equal(compareToGas({ ok: false }, 28, 3.5, 1000).ok, false);
});
test("extreme and helpers: 1e6 miles/month; wallKwh; LEVELS 85% and 90%; money format", () => {
  const r = evCost({ mode: "kwh100", value: 30, rate: 0.1817, efficiency: 0.9, milesPerMonth: 1e6 });
  close(r.monthCost, 60566.6667, 1e-3);
  close(wallKwh(9, 0.9), 10);
  assert.ok(Number.isNaN(wallKwh(9, 0)));
  assert.deepEqual(LEVELS.map((l) => l.eff), [0.85, 0.9]);
  assert.equal(money(1234.5), "$1,234.50");
  assert.equal(money(-0.5), "-$0.50");
  assert.equal(money(NaN), "—");
  assert.equal(money(0.060567, 3), "$0.061");
});

test("EPA の数字（ロス込み）でも満充電は効率で割る：60 kWh / 0.9 = 66.7 kWh、$12.11。1マイルはそのまま", () => {
  const r = evCost({ mode: "kwh100", value: 30, rate: 0.1817, efficiency: 0.9, includesLoss: true, batteryKwh: 60 });
  close(r.fullKwhWall, 66.6666667, 1e-6); close(r.fullCost, 12.113333, 1e-6); close(r.costPerMile, 0.05451, 1e-9);
  const b = evCost({ mode: "kwh100", value: 30, rate: 0.1817, efficiency: "", includesLoss: true, batteryKwh: 60 });
  assert.equal(b.ok, true); assert.equal(b.fullCost, undefined);
});
test("page example at $0.1864/kWh and $3.32/gal: $0.056/mi, $56, full charge $12.43, dashboard $0.062/mi, gas $0.119/mi", () => {
  const p = { mode: "kwh100", value: 30, rate: 0.1864, batteryKwh: 60, milesPerMonth: 1000 };
  const label = evCost({ ...p, efficiency: 0.9, includesLoss: true });
  close(label.costPerMile, 0.05592);
  close(label.monthCost, 55.92);
  const dash = evCost({ ...p, efficiency: 0.9 });
  close(dash.fullCost, 12.426667, 1e-6);
  close(dash.costPerMile, 0.062133, 1e-6);
  close(gasCostPerMile(28, 3.32), 0.118571, 1e-6);
});
