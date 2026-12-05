import test from "node:test";
import assert from "node:assert/strict";
import { kadenKaikae, roundTo, DEFAULT_TARIFF } from "../src/tools/kaden-kaikae/calc.js";

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("既定の単価は 31円/kWh", () => assert.equal(DEFAULT_TARIFF, 31));

test("手計算（ページの例）：450→300kWh、100,000円、31円 → 差4,650円/年、約21.5年、10年差額 -53,500円", () => {
  const r = kadenKaikae({ oldKwh: 450, newKwh: 300, price: 100000, tariff: 31 });
  assert.equal(r.valid, true);
  close(r.diffKwh, 150);
  close(r.oldCost, 13950);
  close(r.newCost, 9300);
  close(r.annualSaving, 4650);
  close(r.paybackYears, 100000 / 4650);
  assert.equal(roundTo(r.paybackYears, 1), 21.5);
  close(r.savingOverYears, 46500);
  close(r.netOverYears, -53500);
});

test("単価が空欄なら 31円", () => {
  const r = kadenKaikae({ oldKwh: 400, newKwh: 200, price: 62000 });
  close(r.annualSaving, 6200);
  close(r.paybackYears, 10);
  close(r.netOverYears, 0);
});

test("新しいほうが多い・同じなら元は取れない", () => {
  const a = kadenKaikae({ oldKwh: 300, newKwh: 400, price: 1000 });
  assert.equal(a.saves, false);
  assert.equal(a.paybackYears, null);
  assert.ok(a.annualSaving < 0);
  const b = kadenKaikae({ oldKwh: 300, newKwh: 300, price: 1000 });
  assert.equal(b.paybackYears, null);
});

test("価格 0 は 0 年", () => {
  const r = kadenKaikae({ oldKwh: 300, newKwh: 200, price: 0 });
  assert.equal(r.paybackYears, 0);
  assert.equal(r.free, true);
});

test("入力チェック", () => {
  assert.equal(kadenKaikae({ newKwh: 1, price: 1 }).valid, false);
  assert.equal(kadenKaikae({ oldKwh: 1, price: 1 }).valid, false);
  assert.equal(kadenKaikae({ oldKwh: 1, newKwh: 1 }).valid, false);
  assert.equal(kadenKaikae({ oldKwh: -1, newKwh: 1, price: 1 }).valid, false);
  assert.equal(kadenKaikae({ oldKwh: "abc", newKwh: 1, price: 1 }).valid, false);
  assert.equal(kadenKaikae({ oldKwh: 1, newKwh: 1, price: 1, tariff: -1 }).valid, false);
});
