import test from "node:test";
import assert from "node:assert/strict";
import { SQFT_PER_M2, L_PER_GAL, DEFAULT_COVERAGE, DEFAULT_WASTE_PCT, toSqFt, roomAreaSqFt, paintNeeded, coverageMetric } from "../src/en/tools/paint-calculator/calc.js";

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("定数：1 sq ft＝0.09290304 m²（1 ft＝0.3048 m）、1 US gal＝3.785411784 L、既定 350・10%", () => {
  close(SQFT_PER_M2, 1 / 0.09290304, 1e-9);
  close(0.3048 * 0.3048, 0.09290304, 1e-12);
  assert.equal(L_PER_GAL, 3.785411784);
  assert.equal(DEFAULT_COVERAGE, 350);
  assert.equal(DEFAULT_WASTE_PCT, 10);
});

test("本文の例：48×8＝384、−20−30＝334 sq ft、2回・350・10%＝2.0994 gal→9 qt＝2 gal 1 qt", () => {
  const area = roomAreaSqFt({ unit: "ft", width: 48, height: 8, doors: 1, doorArea: 20, windows: 2, windowArea: 15, extra: "" });
  assert.equal(area, 334);
  const r = paintNeeded({ areaSqFt: area, coats: 2, coverage: 350, wastePct: 10 });
  close(r.netGal, 1.908571429, 1e-8);
  close(r.totalGal, 2.099428571, 1e-8);
  assert.equal(r.buyQuarts, 9);
  assert.equal(r.buyGal, 2.25);
  assert.deepEqual(r.plan, { pails: 0, gallons: 2, quarts: 1 });
  close(r.liters, 2.099428571 * 3.785411784, 1e-6);
});

test("FAQ：12×12 室（壁384 sq ft）、2回、350 → 約2.19 gal（ロス前）", () => {
  close(paintNeeded({ areaSqFt: 384, coats: 2, coverage: 350, wastePct: 0 }).totalGal, 2.194285714, 1e-8);
});

test("メートル入力：15 m × 2.5 m＝37.5 m²＝403.6466 sq ft。ドア 1.9 m² は m² で差し引く", () => {
  close(roomAreaSqFt({ unit: "m", width: 15, height: 2.5 }), 37.5 * 10.763910416709722, 1e-6);
  close(roomAreaSqFt({ unit: "m", width: 15, height: 2.5 }), 403.6466406, 1e-5);
  close(roomAreaSqFt({ unit: "m", width: 15, height: 2.5, doors: 1, doorArea: 1.9 }), 35.6 * 10.763910416709722, 1e-6);
  close(toSqFt(1, "m"), 10.7639104167, 1e-9);
  assert.equal(toSqFt(100, "ft"), 100);
  assert.ok(Number.isNaN(toSqFt(-1, "ft")));
});

test("ガロン境界：350 sq ft×1回＝1 gal（4 qt）。351 sq ft で 5 qt＝1 gal 1 qt", () => {
  assert.deepEqual(paintNeeded({ areaSqFt: 350, coats: 1, coverage: 350, wastePct: 0 }).plan, { pails: 0, gallons: 1, quarts: 0 });
  const r = paintNeeded({ areaSqFt: 351, coats: 1, coverage: 350, wastePct: 0 });
  assert.equal(r.buyQuarts, 5);
  assert.deepEqual(r.plan, { pails: 0, gallons: 1, quarts: 1 });
});

test("5 ガロン缶への繰り上げ：5 gal→1 pail、5.01 gal→1 pail＋1 qt、10 gal→2 pails、4.71 gal（1650 sq ft）→19 qt＝4 gal 3 qt。1745 は 19.94 qt→20 qt＝1 pail", () => {
  const p = (area) => paintNeeded({ areaSqFt: area, coats: 1, coverage: 350, wastePct: 0 });
  assert.deepEqual(p(1750).plan, { pails: 1, gallons: 0, quarts: 0 });
  assert.deepEqual(p(1755).plan, { pails: 1, gallons: 0, quarts: 1 });
  assert.deepEqual(p(3500).plan, { pails: 2, gallons: 0, quarts: 0 });
  assert.deepEqual(p(1650).plan, { pails: 0, gallons: 4, quarts: 3 });
  assert.deepEqual(p(1750 + 350 * 2.5).plan, { pails: 1, gallons: 2, quarts: 2 });
});

test("不正：面積0・回数0・塗布面積0・負のロス・ドアが壁以上・負の追加面積は不可。ロス空欄は可", () => {
  const ok = { areaSqFt: 300, coats: 2, coverage: 350, wastePct: 10 };
  for (const [k, v] of [["areaSqFt", 0], ["coats", 0], ["coverage", 0], ["areaSqFt", NaN], ["coverage", ""], ["wastePct", -5]]) {
    assert.equal(paintNeeded({ ...ok, [k]: v }).ok, false, `${k}=${v}`);
  }
  assert.equal(paintNeeded({ ...ok, wastePct: "" }).ok, true);
  assert.ok(Number.isNaN(roomAreaSqFt({ unit: "ft", width: 10, height: 8, doors: 4, doorArea: 20 })));
  assert.ok(Number.isNaN(roomAreaSqFt({ unit: "ft", width: 10, height: 8, doors: 5, doorArea: 20 })));
  assert.ok(Number.isNaN(roomAreaSqFt({ unit: "ft", width: 10, height: 8, extra: -1 })));
  assert.ok(Number.isNaN(roomAreaSqFt({ unit: "ft", width: 0, height: 8 })));
});

test("空欄はゼロ扱い。天井 12×12＝144 sq ft を追加すると 384＋144＝528", () => {
  assert.equal(roomAreaSqFt({ unit: "ft", width: 48, height: 8, doors: "", windows: "", extra: "" }), 384);
  assert.equal(roomAreaSqFt({ unit: "ft", width: 48, height: 8, extra: 144 }), 528);
  assert.equal(roomAreaSqFt({ unit: "ft", width: 48, height: 8, doors: 0, doorArea: 20, windows: 0, windowArea: 15 }), 384);
});

test("m²/L 換算：350 sq ft/gal＝8.589 m²/L、400＝9.816。0・負・空は NaN", () => {
  close(coverageMetric(350), (350 * 0.09290304) / 3.785411784, 1e-6);
  close(coverageMetric(350), 8.5893, 1e-3);
  close(coverageMetric(400), 9.8163, 1e-3);
  assert.ok(Number.isNaN(coverageMetric(0)));
  assert.ok(Number.isNaN(coverageMetric(-1)));
  assert.ok(Number.isNaN(coverageMetric("")));
});

test("極端値：1e6 sq ft・350・2回・10%、0.5 sq ft は 1 qt", () => {
  const r = paintNeeded({ areaSqFt: 1e6, coats: 2, coverage: 350, wastePct: 10 });
  close(r.totalGal, ((1e6 * 2) / 350) * 1.1, 1e-3);
  assert.ok(r.buyQuarts >= r.totalGal * 4 - 1e-9);
  assert.equal(paintNeeded({ areaSqFt: 0.5, coats: 1, coverage: 350, wastePct: 0 }).buyQuarts, 1);
});
