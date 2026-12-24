import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_RATE, PRESETS, costTable, yearlyKwhCost, money } from "../src/en/tools/electricity-cost/calc.js";

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("1500 W x 4 h = 6 kWh/day; at $0.18 = $1.08/day, $32.40 / 30 days, $394.20 / 365 days", () => {
  const t = costTable([{ w: 1500, hours: 4, count: 1 }], 0.18);
  close(t.rows[0].kwhDay, 6);
  close(t.rows[0].day, 1.08);
  close(t.rows[0].month, 32.4);
  close(t.rows[0].year, 394.2);
});
test("quantity multiplies watts: 2 x 10 W bulbs x 5 h at $0.18 = 0.1 kWh -> $0.018/day", () => {
  const t = costTable([{ w: 10, hours: 5, count: 2 }], 0.18);
  close(t.rows[0].kwhDay, 0.1);
  close(t.rows[0].day, 0.018);
});
test("totals sum rows; blank rows skipped; half-filled row not ok", () => {
  const t = costTable(
    [
      { w: 100, hours: 8, count: 1 },
      { w: 50, hours: 24, count: 1 },
      { w: NaN, hours: NaN, count: 1 },
      { w: 100, hours: NaN, count: 1 },
    ],
    0.2
  );
  assert.equal(t.rows[2].blank, true);
  assert.equal(t.rows[3].ok, false);
  close(t.totals.kwhDay, 0.8 + 1.2);
  close(t.totals.day, 2 * 0.2);
  close(t.totals.month, 2 * 0.2 * 30);
});
test("custom days: 25 per month, 200 per year", () => {
  const t = costTable([{ w: 1000, hours: 1, count: 1 }], 0.1, 25, 200);
  close(t.rows[0].month, 25 * 0.1);
  close(t.rows[0].year, 200 * 0.1);
});
test("invalid: hours above 24, negative rate, no valid rows", () => {
  assert.equal(costTable([{ w: 100, hours: 25 }], 0.18).ok, false);
  assert.equal(costTable([{ w: 100, hours: 2 }], -1).ok, false);
  assert.equal(costTable([], 0.18).ok, false);
});
test("zero rate and zero watts are allowed and cost 0", () => {
  close(costTable([{ w: 100, hours: 2 }], 0).totals.month, 0);
  close(costTable([{ w: 0, hours: 2 }], 0.18).totals.month, 0);
});
test("yearly kWh: 400 kWh at $0.18 = $72/yr, $6/month, average 45.66 W", () => {
  const y = yearlyKwhCost(400, 0.18);
  close(y.year, 72);
  close(y.month, 6);
  close(y.avgW, (400 / 365 / 24) * 1000, 1e-6);
  assert.ok(Number.isNaN(yearlyKwhCost("", 0.18).year));
});
test("default rate is 18.64 cents; money formatting", () => {
  close(DEFAULT_RATE, 0.1864);
  assert.equal(money(1.08), "$1.08");
  assert.equal(money(1234.5), "$1,234.50");
  assert.equal(money(NaN), "—");
});

// ---- verification additions (2026-12-03) ----
test("[verify] FAQ example: 100 W x 8 h = 0.8 kWh; at 0.1817 = $0.14536/day, $4.3608/30 d, $53.0564/365 d", () => {
  const r = costTable([{ w: 100, hours: 8 }], 0.1817).rows[0];
  close(r.kwhDay, 0.8);
  close(r.day, 0.14536);
  close(r.month, 4.3608);
  close(r.year, 53.05640, 1e-4);
});
test("[verify] 24 h and 0 h boundaries; 24.01 h invalid; qty 0 = $0 and ok; negative qty not ok", () => {
  close(costTable([{ w: 1000, hours: 24 }], 0.1).rows[0].kwhDay, 24);
  close(costTable([{ w: 1000, hours: 0 }], 0.1).totals.month, 0);
  assert.equal(costTable([{ w: 100, hours: 24.01 }], 0.1).ok, false);
  close(costTable([{ w: 100, hours: 2, count: 0 }], 0.1).totals.month, 0);
  assert.equal(costTable([{ w: 100, hours: 2, count: -1 }], 0.1).ok, false);
});
test("[verify] day-count limits: 31 / 366 allowed, 32 / 367 rejected", () => {
  assert.equal(costTable([{ w: 100, hours: 1 }], 0.1, 31, 366).ok, true);
  assert.equal(costTable([{ w: 100, hours: 1 }], 0.1, 32, 365).ok, false);
  assert.equal(costTable([{ w: 100, hours: 1 }], 0.1, 30, 367).ok, false);
});
test("[verify] microwave preset 1100 W x 0.2 h = 0.22 kWh; all presets valid", () => {
  const t = costTable([{ w: 1100, hours: 0.2 }], 0.1817).rows[0];
  close(t.kwhDay, 0.22);
  close(t.day, 0.22 * 0.1817);
  for (const p of PRESETS) assert.equal(costTable([p], 0.1817).ok, true, p.name);
});
test("[verify] yearly kWh: 8760 kWh = 1000 W average; 0 kWh = $0; blank and negative rate NaN", () => {
  close(yearlyKwhCost(8760, 0.2).avgW, 1000);
  close(yearlyKwhCost(0, 0.2).year, 0);
  assert.ok(Number.isNaN(yearlyKwhCost(100, -0.1).year));
  close(yearlyKwhCost(10791, 0.1817).year, 10791 * 0.1817);
});
test("[verify] extreme: 1 MW for 24 h at $1/kWh = $24,000/day; money rounds half-cent display", () => {
  close(costTable([{ w: 1e6, hours: 24 }], 1).rows[0].day, 24000);
  assert.equal(money(24000), "$24,000.00");
  assert.equal(money(0), "$0.00");
});
test("[verify] blank rate (NaN) gives not ok", () => {
  assert.equal(costTable([{ w: 100, hours: 2 }], NaN).ok, false);
});
test("page and FAQ examples at the default 18.64 cents: heater $1.12/day, $33.55/30 days; 100 W x 8 h = $0.15/day", () => {
  const h = costTable([{ w: 1500, hours: 4 }], DEFAULT_RATE).rows[0];
  assert.deepEqual([money(h.day), money(h.month)], ["$1.12", "$33.55"]);
  assert.equal(money(costTable([{ w: 100, hours: 8 }], DEFAULT_RATE).rows[0].day), "$0.15");
});
