import test from "node:test";
import assert from "node:assert/strict";
import { ledSaving, LUMEN_E26, DEFAULT_TARIFF, roundTo } from "../src/tools/led-denkidai/calc.js";

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("既定の単価は 31円/kWh", () => assert.equal(DEFAULT_TARIFF, 31));

test("明るさの表（日本照明工業会 E26）", () => {
  const m = Object.fromEntries(LUMEN_E26.map((x) => [x.form, x.lm]));
  assert.deepEqual(m, { 20: 170, 30: 325, 40: 485, 60: 810, 80: 1160, 100: 1520, 150: 2400, 200: 3330 });
});

test("手計算（ページの例）：54W→7.8W、5個、5h/日、500円/個、31円", () => {
  const r = ledSaving({ oldW: 54, ledW: 7.8, count: 5, hoursPerDay: 5, price: 500, tariff: 31, ledLife: 40000 });
  assert.equal(r.valid, true);
  close(r.oldKwh, 0.054 * 5 * 5 * 365); // 492.75
  close(r.ledKwh, 0.0078 * 5 * 5 * 365); // 71.175
  close(r.oldCost, 492.75 * 31);
  close(r.ledCost, 71.175 * 31);
  close(r.annualSaving, (492.75 - 71.175) * 31); // 13068.825
  assert.equal(roundTo(r.annualSaving, 0), 13069);
  close(r.totalPrice, 2500);
  close(r.paybackMonths, 2500 / (r.annualSaving / 12));
  assert.equal(roundTo(r.paybackMonths, 1), 2.3);
  close(r.ledYears, 40000 / (5 * 365));
  assert.equal(r.oldYears, null);
  assert.equal(r.lifeRatio, null);
});

test("簡単な数：100W→10W、1個、10h、1000円、10円/kWh → 年 90kWh 差・3285円、約3.65か月", () => {
  const r = ledSaving({ oldW: 100, ledW: 10, count: 1, hoursPerDay: 10, price: 1000, tariff: 10 });
  close(r.oldKwh, 365);
  close(r.ledKwh, 36.5);
  close(r.annualSaving, 3285);
  close(r.paybackMonths, 1000 / (3285 / 12));
});

test("寿命の比較：LED 40000h、今の電球 1000h → 40倍（入力した値での計算）", () => {
  const r = ledSaving({ oldW: 54, ledW: 7.8, count: 1, hoursPerDay: 4, ledLife: 40000, oldLife: 1000 });
  close(r.lifeRatio, 40);
  close(r.oldYears, 1000 / (4 * 365));
});

test("価格が空欄なら月数なし、単価空欄は31円", () => {
  const r = ledSaving({ oldW: 60, ledW: 8, count: 2, hoursPerDay: 3 });
  assert.equal(r.paybackMonths, null);
  assert.equal(r.totalPrice, null);
  assert.equal(r.tariff, 31);
});

test("LED のほうが W が大きいと元は取れない", () => {
  const r = ledSaving({ oldW: 5, ledW: 8, count: 1, hoursPerDay: 3, price: 500 });
  assert.equal(r.saves, false);
  assert.equal(r.paybackMonths, null);
  assert.ok(r.annualSaving < 0);
});

test("点灯 0 時間でも落ちない", () => {
  const r = ledSaving({ oldW: 54, ledW: 8, count: 1, hoursPerDay: 0, price: 500, ledLife: 40000 });
  assert.equal(r.valid, true);
  assert.equal(r.annualSaving, 0);
  assert.equal(r.ledYears, null);
});

test("入力チェック", () => {
  assert.equal(ledSaving({ ledW: 1, count: 1, hoursPerDay: 1 }).valid, false);
  assert.equal(ledSaving({ oldW: 1, ledW: 1, count: 0, hoursPerDay: 1 }).valid, false);
  assert.equal(ledSaving({ oldW: 1, ledW: 1, count: 1.5, hoursPerDay: 1 }).valid, false);
  assert.equal(ledSaving({ oldW: 1, ledW: 1, count: 1, hoursPerDay: 25 }).valid, false);
  assert.equal(ledSaving({ oldW: 1, ledW: 1, count: 1, hoursPerDay: 1, ledLife: 0 }).valid, false);
  assert.equal(ledSaving({ oldW: -1, ledW: 1, count: 1, hoursPerDay: 1 }).valid, false);
});
