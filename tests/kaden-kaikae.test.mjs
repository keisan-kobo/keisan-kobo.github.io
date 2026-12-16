import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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

test("早見表（本文）：差50〜300kWh × 5・10・15万円の年数が calc と一致（31円/kWh）", () => {
  const html = readFileSync(new URL("../src/tools/kaden-kaikae/body.html", import.meta.url), "utf8");
  const table = html.match(/<table id="hayami-table">[\s\S]*?<\/table>/)[0];
  const rows = [...table.matchAll(/<tr><td>(\d+)kWh<\/td>(.*?)<\/tr>/g)];
  assert.deepEqual(rows.map((r) => Number(r[1])), [50, 100, 150, 200, 300]);
  for (const r of rows) {
    const cells = [...r[2].matchAll(/<td class="num">(.*?)<\/td>/g)].map((m) => m[1]);
    const calc = (price) => kadenKaikae({ oldKwh: Number(r[1]), newKwh: 0, price });
    assert.equal(cells[0], `${calc(1).annualSaving.toLocaleString("ja-JP")}円`);
    assert.deepEqual(cells.slice(1), [50000, 100000, 150000].map((p) => `${roundTo(calc(p).paybackYears, 1).toFixed(1)}年`));
  }
  // 手計算：50×31=1,550円、50,000÷1,550=32.26。300×31=9,300円、150,000÷9,300=16.13
  assert.match(table, /50kWh<\/td><td class="num">1,550円<\/td><td class="num">32\.3年/);
  assert.match(table, /300kWh.*16\.1年<\/td><\/tr>/);
});
