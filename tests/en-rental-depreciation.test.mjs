import test from "node:test";
import assert from "node:assert/strict";
import { rentalDepreciation, monthlyFractions } from "../src/en/tools/rental-depreciation/calc.js";

const close = (a, b, eps = 0.005) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

// IRS Pub 946 (2025) Table A-6 / Pub 527 Table 2-2d: year 1 and the last year, per month placed in service (percent)
const YEAR1 = [3.485, 3.182, 2.879, 2.576, 2.273, 1.970, 1.667, 1.364, 1.061, 0.758, 0.455, 0.152];
const LAST = [1.970, 2.273, 2.576, 2.879, 3.182, 3.485, 0.152, 0.455, 0.758, 1.061, 1.364, 1.667]; // yr 28 (months 1-6) or yr 29 (7-12)
const LAST_YEAR_NO = [28, 28, 28, 28, 28, 28, 29, 29, 29, 29, 29, 29];

test("Table A-6 と全12か月で照合：初年度・最終年・年数・中間年 3.636%", () => {
  for (let m = 1; m <= 12; m++) {
    const fr = monthlyFractions(m).map((f) => f * 100);
    close(fr[0], YEAR1[m - 1], 0.0006);
    close(fr[fr.length - 1], LAST[m - 1], 0.0006);
    assert.equal(fr.length, LAST_YEAR_NO[m - 1], `month ${m} rows`);
    for (let i = 1; i < fr.length - 1; i++) close(fr[i], 3.636, 0.0011);
    close(fr.reduce((a, b) => a + b, 0), 100, 1e-9);
  }
});

test("Pub 527 の例：Feb、建物160,000 → $5,091（表の丸め差は±1以内）", () => {
  const r = rentalDepreciation({ price: 185000, landValue: 25000, month: 2, year: 2025 });
  close(r.buildingBasis, 160000);
  close(r.firstYear, 160000 * 10.5 / 330);
  assert.ok(Math.abs(r.firstYear - 5091) < 1);
});

test("Pub 527 の例：Aug、147,000 → $2,005（差1未満）／May、2.273%", () => {
  const a = rentalDepreciation({ price: 147000, month: 8, year: 2025 });
  assert.ok(Math.abs(a.firstYear - 2005) < 1);
  const m = rentalDepreciation({ price: 4000, month: 5, year: 2025 });
  close(m.rows[0].pct, 2.273, 0.0006);
});

test("本文の例：300,000、土地20%、6月 → 基礎240,000、初年4,727.27、通年8,727.27、1.970%", () => {
  const r = rentalDepreciation({ price: 300000, landPct: 20, month: 6, year: 2026 });
  close(r.buildingBasis, 240000);
  close(r.firstYear, 240000 * 6.5 / 330);
  close(r.fullYear, 240000 / 27.5);
  close(r.rows[0].pct, 1.9697, 0.0001);
  assert.equal(r.rows.length, 28);
  assert.equal(r.lastCalendarYear, 2053);
});

test("最終年の残額：合計＝基礎、残り0", () => {
  const r = rentalDepreciation({ price: 123456.78, landPct: 17.5, costs: 3210, improvements: 5000, month: 11, year: 2026 });
  const last = r.rows[r.rows.length - 1];
  close(last.cumulative, r.buildingBasis, 1e-6);
  close(last.remaining, 0, 1e-6);
  close(r.rows.reduce((a, x) => a + x.amount, 0), r.buildingBasis, 1e-6);
});

test("取得費用にも土地割合：(200,000+4,000)×85% + 改良10,000 = 183,400", () => {
  const r = rentalDepreciation({ price: 200000, costs: 4000, landPct: 15, improvements: 10000, month: 1, year: 2026 });
  close(r.buildingBasis, 183400);
  close(r.land, 30600);
});

test("landValue は landPct より優先。土地0%・空欄は全額が基礎", () => {
  const r = rentalDepreciation({ price: 100000, landPct: 50, landValue: 10000, month: 3, year: 2026 });
  close(r.buildingBasis, 90000);
  close(rentalDepreciation({ price: 100000, month: 3, year: 2026 }).buildingBasis, 100000);
  close(rentalDepreciation({ price: 100000, landPct: 0, month: 3, year: 2026 }).buildingBasis, 100000);
});

test("土地100%：基礎0、償却0", () => {
  const r = rentalDepreciation({ price: 100000, landPct: 100, month: 6, year: 2026 });
  assert.equal(r.buildingBasis, 0);
  assert.equal(r.firstYear, 0);
});

test("12月：初年度 0.5/330 = 0.152%", () => {
  const r = rentalDepreciation({ price: 330000, month: 12, year: 2026 });
  close(r.firstYear, 500);
});

test("無効：価格0・空・負、月0/13、年1989、土地101%、土地額＞合計", () => {
  const base = { price: 100000, month: 6, year: 2026 };
  assert.equal(rentalDepreciation({ ...base, price: 0 }).valid, false);
  assert.equal(rentalDepreciation({ ...base, price: "" }).valid, false);
  assert.equal(rentalDepreciation({ ...base, price: -5 }).valid, false);
  assert.equal(rentalDepreciation({ ...base, month: 0 }).valid, false);
  assert.equal(rentalDepreciation({ ...base, month: 13 }).valid, false);
  assert.equal(rentalDepreciation({ ...base, year: 1989 }).valid, false);
  assert.equal(rentalDepreciation({ ...base, landPct: 101 }).valid, false);
  assert.equal(rentalDepreciation({ ...base, landValue: 100001 }).valid, false);
  assert.throws(() => monthlyFractions(0));
});

test("極端値：価格10億", () => {
  const r = rentalDepreciation({ price: 1e9, landPct: 20, month: 1, year: 2026 });
  close(r.fullYear, 8e8 / 27.5, 0.01);
});
