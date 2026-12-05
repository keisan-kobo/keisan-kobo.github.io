import test from "node:test";
import assert from "node:assert/strict";
import { roundYen, discounted, original, rateOf, twoStep, pointReal } from "../src/tools/waribiki/calc.js";

// 根拠：割引計算の定義。手計算は検証担当が独立に作成。

test("1,980円の30%引き＝1,386円（本文の例）。3割引きも同じ", () => {
  const a = discounted({ price: 1980, value: 30 });
  assert.deepEqual([a.after, a.off], [1386, 594]);
  assert.equal(discounted({ price: 1980, value: 3, unit: "wari" }).after, 1386);
});

test("端数処理：999円の15%引き＝849.15円 → 切り捨て849／四捨五入849／切り上げ850。1,005円の50%引き＝502.5 → 502/503/503", () => {
  const f = (p, v, mode) => discounted({ price: p, value: v, mode }).after;
  assert.deepEqual(["floor", "round", "ceil"].map((m) => f(999, 15, m)), [849, 849, 850]);
  assert.deepEqual(["floor", "round", "ceil"].map((m) => f(1005, 50, m)), [502, 503, 503]);
});

test("浮動小数の誤差：1,000円の7%引きの 930 が 929 にならない／ちょうど割り切れる値で切り上げが+1にならない", () => {
  assert.equal(discounted({ price: 1000, value: 7, mode: "floor" }).after, 930);
  assert.equal(discounted({ price: 1000, value: 7, mode: "ceil" }).after, 930);
  assert.equal(discounted({ price: 29800, value: 15, mode: "ceil" }).after, 25330);
});

test("円引き：1,500円−300円＝1,200円、割引が価格超は無効、同額は0円", () => {
  assert.equal(discounted({ price: 1500, value: 300, unit: "yen" }).after, 1200);
  assert.equal(discounted({ price: 1500, value: 1500, unit: "yen" }).after, 0);
  assert.equal(discounted({ price: 1500, value: 1501, unit: "yen" }).valid, false);
});

test("境界：0%引き・100%引き・0円・範囲外（101%・11割・負・空欄）", () => {
  assert.equal(discounted({ price: 1000, value: 0 }).after, 1000);
  assert.equal(discounted({ price: 1000, value: 100 }).after, 0);
  assert.equal(discounted({ price: 0, value: 30 }).after, 0);
  assert.equal(discounted({ price: 0, value: 30 }).rate, 0);
  assert.equal(discounted({ price: 1000, value: 101 }).valid, false);
  assert.equal(discounted({ price: 1000, value: 11, unit: "wari" }).valid, false);
  assert.equal(discounted({ price: -1, value: 10 }).valid, false);
  assert.equal(discounted({ price: "", value: 10 }).valid, false);
});

test("逆算：1,386円が30%引き → 1,980円。円引きは後＋額。100%引きは無効", () => {
  assert.equal(original({ after: 1386, value: 30 }).price, 1980);
  assert.equal(original({ after: 700, value: 30, unit: "percent" }).price, 1000);
  assert.equal(original({ after: 1200, value: 300, unit: "yen" }).price, 1500);
  assert.equal(original({ after: 1000, value: 100 }).valid, false);
  assert.equal(original({ after: 1000, value: 1, unit: "wari" }).price, 1111); // 1割引き: 1000÷0.9=1111.11
});

test("何%引きか：2,980円→1,980円は 1,000÷2,980＝33.557…%（約3.36割）。同額は0%、0円は100%", () => {
  const r = rateOf({ price: 2980, after: 1980 });
  assert.ok(Math.abs(r.percent - 33.557046979865774) < 1e-9);
  assert.ok(Math.abs(r.wari - 3.3557046979865774) < 1e-9);
  assert.equal(rateOf({ price: 1000, after: 1000 }).percent, 0);
  assert.equal(rateOf({ price: 1000, after: 0 }).percent, 100);
  assert.equal(rateOf({ price: 1000, after: 1001 }).valid, false);
  assert.equal(rateOf({ price: 0, after: 0 }).valid, false);
});

test("2段階割引：10,000円の20%引き＋10%引き＝7,200円・合計28%（30%ではない）", () => {
  const r = twoStep({ price: 10000, d1: 20, d2: 10 });
  assert.equal(r.after, 7200);
  assert.ok(Math.abs(r.combined - 28) < 1e-9);
  assert.equal(r.afterFirst, 8000);
});

test("2段階割引の端数：999円×0.85×0.9＝764.235 → 切り捨て764／途中で切り捨てると 849→764.1→764。100%引きは0円", () => {
  const r = twoStep({ price: 999, d1: 15, d2: 10 });
  assert.equal(r.after, 764);
  assert.equal(r.afterFirst, 849);
  assert.equal(r.afterStepRound, 764);
  const r2 = twoStep({ price: 999, d1: 15, d2: 10, mode: "ceil" });
  assert.equal(r2.after, 765);
  assert.equal(twoStep({ price: 1000, d1: 100, d2: 50 }).after, 0);
  assert.equal(twoStep({ price: 1000, d1: 101, d2: 0 }).valid, false);
});

test("ポイント込み：10,000円の20%引き＋10%引き相当は不可（1段のみ）。10,000円・10%引き・5%還元＝9,000円−450pt＝実質8,550円（14.5%引き）", () => {
  const r = pointReal({ price: 10000, value: 10, point: 5 });
  assert.deepEqual([r.after, r.points, r.real], [9000, 450, 8550]);
  assert.ok(Math.abs(r.rate - 14.5) < 1e-9);
});

test("ポイント：割引0・端数（999円×1.5%＝14.985pt→14）・還元0%・還元101%は無効", () => {
  const a = pointReal({ price: 999, value: 0, point: 1.5 });
  assert.deepEqual([a.points, a.real], [14, 985]);
  assert.equal(pointReal({ price: 1000, value: "", point: 0 }).real, 1000);
  assert.equal(pointReal({ price: 1000, value: 10, point: 101 }).valid, false);
  assert.equal(pointReal({ price: 1000, value: 10, point: "" }).valid, false);
  assert.equal(pointReal({ price: 1000, value: 100, point: 5 }).real, 0);
});

test("roundYen：ちょうど .5 と誤差", () => {
  assert.equal(roundYen(2.5, "round"), 3);
  assert.equal(roundYen(0.1 + 0.2 - 0.3 + 5, "floor"), 5);
  assert.equal(roundYen(1.0000000000000002, "ceil"), 1);
});
