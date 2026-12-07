import test from "node:test";
import assert from "node:assert/strict";
import { CATEGORIES, TARGET_BMI, bmiValue, classify, displayBmi, weightAtBmi, standardWeight, targetBmiFor, calc } from "../src/tools/bmi/calc.js";

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

// 根拠（2026-12-03 に原文確認）
// 日本肥満学会「肥満度分類」表（https://www.jasso.or.jp/data/magazine/pdf/chart_A.pdf）と e-ヘルスネット：
//   <18.5 低体重／18.5≦〜<25 普通体重／25≦〜<30 肥満(1度)／30≦〜<35 肥満(2度)／35≦〜<40 肥満(3度)／40≦ 肥満(4度)
// 食事摂取基準（2025年版）エネルギー p.58 表1：18〜49 18.5〜24.9／50〜64 20.0〜24.9／65〜74・75以上 21.5〜24.9

test("区分の境界（左閉・右開）：18.5 未満／25／30／35／40", () => {
  assert.deepEqual(CATEGORIES.map((c) => [c.label, c.from, c.lt]), [
    ["低体重", 0, 18.5], ["普通体重", 18.5, 25], ["肥満（1度）", 25, 30], ["肥満（2度）", 30, 35], ["肥満（3度）", 35, 40], ["肥満（4度）", 40, null],
  ]);
  const k = (b) => classify(b).key;
  assert.equal(k(18.4999), "under"); assert.equal(k(18.5), "normal");
  assert.equal(k(24.9999), "normal"); assert.equal(k(25), "ob1");
  assert.equal(k(29.9999), "ob1"); assert.equal(k(30), "ob2");
  assert.equal(k(34.9999), "ob2"); assert.equal(k(35), "ob3");
  assert.equal(k(39.9999), "ob3"); assert.equal(k(40), "ob4"); assert.equal(k(99), "ob4");
  assert.equal(classify(0), null); assert.equal(classify(NaN), null);
});

test("身長 200cm（m²=4）で境界ちょうどの体重：74→18.5、100→25、120→30、140→35、160→40", () => {
  const exp = [[73.96, "under"], [74, "normal"], [99.96, "normal"], [100, "ob1"], [120, "ob2"], [140, "ob3"], [160, "ob4"]];
  for (const [w, key] of exp) assert.equal(calc({ heightCm: 200, weightKg: w }).category.key, key, `${w}kg`);
  close(bmiValue(200, 74), 18.5); close(bmiValue(200, 100), 25);
});

test("ふつうの値：170cm・65kg（本文の例）", () => {
  const r = calc({ heightCm: 170, weightKg: 65 });
  close(r.bmi, 65 / 2.89); // 22.4913
  assert.equal(r.bmiText, "22.5");
  assert.equal(r.category.label, "普通体重");
  close(r.standardWeight, 2.89 * 22); // 63.58
  close(r.diffFromStandard, 65 - 63.58);
  close(r.weight185, 2.89 * 18.5); // 53.465
  close(r.weight25, 2.89 * 25); // 72.25
  assert.equal(r.targetRange, null);
});

test("標準体重＝身長m²×22：200cm→88、150cm→49.5、160cm→56.32", () => {
  close(standardWeight(200), 88); close(standardWeight(150), 49.5); close(standardWeight(160), 56.32);
  close(weightAtBmi(200, 24.9), 99.6);
  assert.ok(Number.isNaN(weightAtBmi(99, 22))); assert.ok(Number.isNaN(weightAtBmi(170, 0)));
});

test("丸め表示と区分のずれ対策：24.96→「24.96」（普通体重）、18.46、29.96、通常は小数第1位", () => {
  assert.equal(displayBmi(24.96), "24.96");
  assert.equal(classify(24.96).key, "normal");
  assert.equal(displayBmi(18.46), "18.46");
  assert.equal(displayBmi(29.96), "29.96");
  assert.equal(displayBmi(39.99), "39.99");
  assert.equal(displayBmi(22.49), "22.5");
  assert.equal(displayBmi(25.04), "25.0");
  assert.equal(displayBmi(NaN), "");
  // 200cm・99.96kg → BMI 24.99：25.0 と出さない
  const r = calc({ heightCm: 200, weightKg: 99.96 });
  assert.equal(r.bmiText, "24.99"); assert.equal(r.category.key, "normal");
});

test("入力範囲：身長100〜250、体重20〜300（境界は有効、直外は無効）。空・0・NaN・文字は無効", () => {
  assert.equal(calc({ heightCm: 100, weightKg: 20 }).valid, true);
  close(calc({ heightCm: 100, weightKg: 20 }).bmi, 20);
  assert.equal(calc({ heightCm: 250, weightKg: 300 }).valid, true);
  for (const [h, w] of [[99.99, 60], [250.01, 60], [170, 19.99], [170, 300.01], [0, 60], [170, 0], [NaN, 60], [170, NaN], [undefined, undefined], ["170", "65"], [Infinity, 60], [-170, 65]])
    assert.equal(calc({ heightCm: h, weightKg: w }).valid, false, `${h},${w}`);
  assert.equal(calc().valid, false);
});

test("極端値：250cm・300kg→48.0（肥満4度）、100cm・300kg→300、250cm・20kg→3.2（低体重）", () => {
  close(bmiValue(250, 300), 48); assert.equal(calc({ heightCm: 250, weightKg: 300 }).category.key, "ob4");
  close(bmiValue(100, 300), 300);
  const r = calc({ heightCm: 250, weightKg: 20 });
  close(r.bmi, 3.2); assert.equal(r.category.key, "under");
});

test("目標とする BMI（食事摂取基準 2025 表1）：年齢区分の境界 17/18/49/50/64/65/120/121", () => {
  assert.deepEqual(TARGET_BMI.map((t) => [t.from, t.min, t.max]), [[18, 18.5, 24.9], [50, 20.0, 24.9], [65, 21.5, 24.9]]);
  assert.equal(targetBmiFor(17), null); assert.equal(targetBmiFor(121), null); assert.equal(targetBmiFor(NaN), null);
  assert.equal(targetBmiFor(undefined), null); assert.equal(targetBmiFor(17.99), null);
  const m = (a) => targetBmiFor(a).min;
  assert.equal(m(18), 18.5); assert.equal(m(49), 18.5); assert.equal(m(50), 20.0); assert.equal(m(64), 20.0);
  assert.equal(m(65), 21.5); assert.equal(m(75), 21.5); assert.equal(m(120), 21.5);
  assert.equal(targetBmiFor(49).max, 24.9); assert.equal(targetBmiFor(65).max, 24.9);
});

test("目標 BMI の体重幅：200cm・30歳→74〜99.6kg、200cm・70歳→86〜99.6kg", () => {
  const a = calc({ heightCm: 200, weightKg: 80, age: 30 }).targetRange;
  close(a.weightMin, 74); close(a.weightMax, 99.6); assert.equal(a.within, true);
  const b = calc({ heightCm: 200, weightKg: 80, age: 70 }).targetRange;
  close(b.weightMin, 86); assert.equal(b.within, false);
  const c = calc({ heightCm: 200, weightKg: 82, age: 55 }).targetRange; // BMI 20.5、50〜64歳の下限 20.0
  assert.equal(c.within, true);
  assert.equal(calc({ heightCm: 200, weightKg: 80, age: 17 }).targetRange, null);
  assert.equal(calc({ heightCm: 200, weightKg: 80 }).targetRange, null);
});

test("境界ちょうどの BMI は上の区分（浮動小数点の誤差対策・2026-12-07）", () => {
  assert.equal(bmiValue(160, 64), 25);
  assert.equal(classify(bmiValue(160, 64)).key, "ob1");
  assert.equal(bmiValue(160, 47.36), 18.5);
  assert.equal(classify(bmiValue(160, 47.36)).key, "normal");
  // 0.1cm・0.1kg 刻みで、BMI がちょうど境界になる組み合わせ（整数で判定）は、すべて上の区分になる
  let n = 0;
  for (let h10 = 1000; h10 <= 2500; h10++) {
    for (const b2 of [37, 50, 60, 70, 80]) { // 境界×2（18.5→37）
      const num = b2 * h10 * h10; // w10 × 200000 と等しければちょうど
      if (num % 200000 !== 0) continue;
      const w10 = num / 200000;
      if (w10 < 200 || w10 > 3000) continue;
      n++;
      assert.equal(classify(bmiValue(h10 / 10, w10 / 10)).from, b2 / 2, `${h10 / 10}cm ${w10 / 10}kg`);
    }
  }
  assert.ok(n > 0);
});
