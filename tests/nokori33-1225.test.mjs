// 残り33ページの点検の直し（2026-12-25）
import test from "node:test";
import assert from "node:assert/strict";
import { original, discounted, INVERSE } from "../src/tools/waribiki/calc.js";

test("割引の逆算：出した元の価格を割り引くと、割引後の価格に戻る", () => {
  assert.equal(original({ after: 1000, value: 30, mode: INVERSE.floor }).price, 1429); // 1428.57…
  assert.equal(original({ after: 1000, value: 30, mode: INVERSE.ceil }).price, 1428);
  for (const mode of ["floor", "round", "ceil"])
    for (const value of [5, 10, 15, 30, 33, 50, 70])
      for (let after = 100; after <= 9999; after++) {
        const { price } = original({ after, value, mode: INVERSE[mode] });
        assert.equal(discounted({ price, value, mode }).after, after, `${mode} ${value}% ${after}`);
      }
});
