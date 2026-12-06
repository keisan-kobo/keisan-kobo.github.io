import test from "node:test";
import assert from "node:assert/strict";
import { calcMinaoshi } from "../src/tools/koteihi-minaoshi/calc.js";

test("削減額と累計（手計算）", () => {
  const r = calcMinaoshi(
    [
      { name: "a", now: 8000, after: 3000 }, // 5000
      { name: "b", now: 5000, after: 4500 }, // 500
      { name: "c", now: NaN, after: NaN },
    ],
    undefined
  );
  assert.equal(r.valid, true);
  assert.equal(r.monthly, 5500);
  assert.equal(r.year, 66000);
  assert.equal(r.y5, 330000);
  assert.equal(r.y10, 660000);
  assert.equal(r.paybackMonths, 0);
  assert.equal(r.status, "saving");
});

test("一時費用の回収月数は切り上げ", () => {
  const rows = [{ name: "a", now: 7000, after: 4000 }]; // 3000/月
  const r = calcMinaoshi(rows, 10000); // 3.33 → 4
  assert.equal(r.paybackMonths, 4);
  assert.equal(r.net5, 180000 - 10000);
  assert.equal(r.net10, 360000 - 10000);
  assert.equal(calcMinaoshi(rows, 9000).paybackMonths, 3); // ちょうど3
});

test("削減額が0以下", () => {
  const z = calcMinaoshi([{ name: "a", now: 3000, after: 3000 }], 5000);
  assert.equal(z.status, "none");
  assert.equal(z.paybackMonths, null);
  const u = calcMinaoshi([{ name: "a", now: 3000, after: 3500 }, { name: "b", now: 1000, after: 900 }], 0);
  assert.equal(u.monthly, -400);
  assert.equal(u.status, "increase");
  assert.equal(u.year, -4800);
  assert.equal(u.paybackMonths, 0);
});

test("入力エラー", () => {
  assert.equal(calcMinaoshi([{ name: "a", now: 100, after: NaN }]).valid, false);
  assert.equal(calcMinaoshi([{ name: "a", now: -1, after: 0 }]).valid, false);
  assert.equal(calcMinaoshi([{ name: "a", now: NaN, after: NaN }]).valid, false);
  assert.equal(calcMinaoshi([{ name: "a", now: 1, after: 0 }], -5).valid, false);
});
