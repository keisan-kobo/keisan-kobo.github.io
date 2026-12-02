import test from "node:test";
import assert from "node:assert/strict";
import { printCostUS, DEFAULT_TARIFF } from "../src/en/tools/3d-print-cost/calc.js";

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const base = { spoolPrice: 20, spoolWeight: 1000, usedG: 45, lossPct: 5, hours: 3, minutes: 30, watts: 120, tariff: DEFAULT_TARIFF };

test("worked example: $0.90 filament + 0.42 kWh x $0.18, 5% loss", () => {
  const r = printCostUS(base);
  assert.ok(r.valid);
  close(r.material, 0.9);
  close(r.kwh, 0.42);
  close(r.electricity, 0.42 * 0.18);
  close(r.perPiece, (0.9 + 0.0756) / 0.95);
});
test("depreciation and wear parts: $400 / 2000 h x 3.5 h = $0.70; $0.10/h x 3.5 h = $0.35", () => {
  const r = printCostUS({ ...base, lossPct: 0, machinePrice: 400, machineLifeH: 2000, consumablePerH: 0.1 });
  close(r.depreciation, 0.7);
  close(r.consumable, 0.35);
  close(r.perPiece, 0.9 + 0.0756 + 0.7 + 0.35);
});
test("selling price rounds up to the cent: cost / (1 - fee - margin)", () => {
  const r = printCostUS({ ...base, lossPct: 0, marginPct: 30, feePct: 10 });
  const raw = (0.9 + 0.0756) / 0.6;
  assert.ok(r.price.ok);
  close(r.price.sell, Math.ceil(raw * 100 - 1e-9) / 100, 1e-9);
  close(r.price.feeUsd, r.price.sell * 0.1);
  close(r.price.profit, r.price.sell * 0.9 - r.perPiece);
});
test("quantity total and English error messages", () => {
  close(printCostUS({ ...base, qty: 4 }).total, printCostUS(base).perPiece * 4);
  assert.match(printCostUS({ ...base, usedG: "" }).reason, /Enter the spool price/);
  assert.match(printCostUS({ ...base, lossPct: 95 }).reason, /0 and 90/);
  assert.match(printCostUS({ ...base, marginPct: 60, feePct: 40 }).price.reason, /under 100%/);
});

// ---- independent verification (verifier, 2026-12-02) ----
test("V1: required fields 0 / blank / negative / text are invalid; optional blank = 0 with a warning", () => {
  for (const k of ["spoolPrice", "spoolWeight", "usedG"]) {
    for (const bad of [0, "", -1, "abc"]) assert.equal(printCostUS({ ...base, [k]: bad }).valid, false);
  }
  const r = printCostUS({ spoolPrice: 20, spoolWeight: 1000, usedG: 100 });
  assert.ok(r.valid);
  close(r.perPiece, 2); // $0.02/g x 100 g, nothing else
  assert.equal(r.warnings.length, 1);
  assert.equal(r.price, null);
});
test("V2: failure rate boundary 90% ok, 90.01 / -1 invalid; packaging is added after the loss division", () => {
  const r = printCostUS({ spoolPrice: 20, spoolWeight: 1000, usedG: 45, lossPct: 90 });
  assert.ok(r.valid);
  close(r.perPiece, 0.9 / 0.1); // 9.00
  assert.equal(printCostUS({ spoolPrice: 20, spoolWeight: 1000, usedG: 45, lossPct: 90.01 }).valid, false);
  assert.equal(printCostUS({ spoolPrice: 20, spoolWeight: 1000, usedG: 45, lossPct: -1 }).valid, false);
  close(printCostUS({ spoolPrice: 20, spoolWeight: 1000, usedG: 45, lossPct: 50, packaging: 1 }).perPiece, 0.9 / 0.5 + 1); // 2.80
});
test("V3: cent rounding of the selling price: exact cents stay, float noise does not add a cent", () => {
  // cost $0.07 / (1 - 0.30) = $0.10 exactly (0.07/0.7 is 0.0999999... in floating point)
  const a = printCostUS({ spoolPrice: 10, spoolWeight: 1000, usedG: 7, marginPct: 30 });
  close(a.perPiece, 0.07);
  close(a.price.sell, 0.1);
  // cost $0.01 / (1 - 0.5) = $0.02
  close(printCostUS({ spoolPrice: 10, spoolWeight: 1000, usedG: 1, marginPct: 50 }).price.sell, 0.02);
  // cost $0.90 / 0.7 = 1.2857 -> $1.29
  close(printCostUS({ spoolPrice: 20, spoolWeight: 1000, usedG: 45, marginPct: 30 }).price.sell, 1.29);
});
test("V4: margin blank or 0 gives no price; fee + margin >= 100% gives an error, cost still valid", () => {
  assert.equal(printCostUS({ ...base, feePct: 10 }).price, null);
  assert.equal(printCostUS({ ...base, marginPct: 0, feePct: 10 }).price, null);
  for (const [m, f] of [[50, 50], [60, 40], [99, 1]]) {
    const r = printCostUS({ ...base, marginPct: m, feePct: f });
    assert.ok(r.valid);
    assert.equal(r.price.ok, false);
  }
});
test("V5: quantity must be a whole number >= 1; blank = 1", () => {
  for (const q of [0, 2.5, -1]) assert.equal(printCostUS({ ...base, qty: q }).valid, false);
  assert.equal(printCostUS({ ...base, qty: "" }).qty, 1);
  close(printCostUS({ ...base, qty: 3 }).total, printCostUS(base).perPiece * 3);
});
test("V6: extreme values stay finite; time 0 gives no electricity", () => {
  const r = printCostUS({ ...base, hours: 500, minutes: 0, qty: 100000, machinePrice: 1e7, machineLifeH: 1 });
  assert.ok(r.valid && Number.isFinite(r.total) && Number.isFinite(r.perPiece));
  const z = printCostUS({ ...base, hours: 0, minutes: 0 });
  close(z.electricity, 0);
  close(z.perPiece, 0.9 / 0.95);
});
test("V7: default tariff equals EIA 18.17 c/kWh rounded to $0.18; kWh and electricity by hand", () => {
  assert.equal(DEFAULT_TARIFF, 0.18);
  // 1h20m at 150 W = 0.2 kWh x $0.18 = $0.036
  const r = printCostUS({ spoolPrice: 20, spoolWeight: 1000, usedG: 10, hours: 1, minutes: 20, watts: 150, tariff: 0.18 });
  close(r.kwh, 0.2);
  close(r.electricity, 0.036);
});
