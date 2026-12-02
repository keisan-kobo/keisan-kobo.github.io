import test from "node:test";
import assert from "node:assert/strict";
import { PROTEIN_TABLE, EER_TABLE, MAINTENANCE_G_PER_KG, DIGESTIBILITY_ADULT, KCAL_PER_G, ageGroupFor, gramsFromEnergyPercent, perKg, calc } from "../src/tools/protein/calc.js";

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

// 根拠（2026-12-03 に原文を画像化して照合）
// 食事摂取基準（2025年版）解説スライド（https://www.mhlw.go.jp/content/10904750/001734207.pdf）p.50 たんぱく質の食事摂取基準
//   推定平均必要量／推奨量（g/日）男：18〜29 50/65、30〜49 50/65、50〜64 50/65、65〜74 50/60、75以上 50/60
//                              女：40/50（全区分）　目標量（%エネルギー）18〜29・30〜49＝13〜20、50〜64＝14〜20、65以上＝15〜20
// 同 p.44 参考表2 推定エネルギー必要量
// たんぱく質の章（001316462.pdf）p.89 維持必要量 0.66 g/kg/日、p.90 利用効率 18歳以上 90%、0.66÷0.9＝0.73

test("表の値（EAR・推奨量・目標量）が資料 p.50 と一致", () => {
  const m = (a, b, c, d) => ({ ear: a, rda: b, dgMin: c, dgMax: d });
  assert.deepEqual(PROTEIN_TABLE.male, {
    "18-29": m(50, 65, 13, 20), "30-49": m(50, 65, 13, 20), "50-64": m(50, 65, 14, 20), "65-74": m(50, 60, 15, 20), "75+": m(50, 60, 15, 20),
  });
  assert.deepEqual(PROTEIN_TABLE.female, {
    "18-29": m(40, 50, 13, 20), "30-49": m(40, 50, 13, 20), "50-64": m(40, 50, 14, 20), "65-74": m(40, 50, 15, 20), "75+": m(40, 50, 15, 20),
  });
  assert.equal(EER_TABLE.male["30-49"].normal, 2750); assert.equal(EER_TABLE.female["75+"].low, 1450);
  assert.equal(EER_TABLE.male["75+"].high, null); assert.equal(EER_TABLE.female["75+"].high, null);
  assert.deepEqual([MAINTENANCE_G_PER_KG, DIGESTIBILITY_ADULT, KCAL_PER_G], [0.66, 0.9, 4]);
});

test("ふつうの値：35歳男・ふつう（本文の例）→推奨65、目標量 2750×13%÷4＝89.375〜2750×20%÷4＝137.5 g", () => {
  const r = calc({ sex: "male", age: 35, weightKg: 65, pal: "normal" });
  assert.equal(r.valid, true);
  assert.equal(r.rda, 65); assert.equal(r.ear, 50); assert.equal(r.dgMin, 13); assert.equal(r.dgMax, 20);
  assert.equal(r.energy, 2750);
  close(r.dgGramsMin, 89.375); close(r.dgGramsMax, 137.5);
});

test("体重あたり：65kg → 0.66×65＝42.9 g、0.66÷0.9×65＝47.667 g（0.73 g/kg 表示）", () => {
  const p = perKg(65);
  close(p.maintenance, 42.9); close(p.mixed, 47.6666667, 1e-6); close(p.mixedPerKg, 0.7333333, 1e-6);
  assert.equal(p.mixedPerKg.toFixed(2), "0.73");
  // 極端値
  close(perKg(20).maintenance, 13.2); close(perKg(20).mixed, 14.6666667, 1e-6);
  close(perKg(300).maintenance, 198); close(perKg(300).mixed, 220, 1e-9);
  assert.equal(perKg(19.99), null); assert.equal(perKg(300.01), null); assert.equal(perKg(NaN), null);
});

test("年齢区分の境界で値が切り替わる：男 49→65・13%／50→65・14%／64→65・14%／65→60・15%／74／75、17と121は無効", () => {
  const f = (a) => calc({ sex: "male", age: a, weightKg: 60, pal: "low" });
  assert.equal(f(17).valid, false); assert.equal(f(121).valid, false);
  assert.deepEqual([f(18).rda, f(18).dgMin], [65, 13]);
  assert.deepEqual([f(29).rda, f(29).dgMin], [65, 13]);
  assert.deepEqual([f(49).rda, f(49).dgMin], [65, 13]);
  assert.deepEqual([f(50).rda, f(50).dgMin], [65, 14]);
  assert.deepEqual([f(64).rda, f(64).dgMin], [65, 14]);
  assert.deepEqual([f(65).rda, f(65).dgMin], [60, 15]);
  assert.deepEqual([f(74).rda, f(74).dgMin], [60, 15]);
  assert.deepEqual([f(75).rda, f(75).dgMin], [60, 15]);
  assert.deepEqual([f(120).rda, f(120).dgMin], [60, 15]);
  assert.equal(ageGroupFor(NaN), null);
});

test("女性：75歳以上・低い 1450kcal×15%÷4＝54.375、×20%÷4＝72.5（推奨量50g 以上）。高いは値なし→null", () => {
  const r = calc({ sex: "female", age: 80, weightKg: 45, pal: "low" });
  close(r.dgGramsMin, 54.375); close(r.dgGramsMax, 72.5); assert.ok(r.dgGramsMin >= r.rda);
  assert.deepEqual([r.ear, r.rda], [40, 50]);
  const h = calc({ sex: "female", age: 80, weightKg: 45, pal: "high" });
  assert.equal(h.valid, true); assert.equal(h.energy, null); assert.equal(h.dgGramsMin, null); assert.equal(h.dgGramsMax, null);
  assert.equal(calc({ sex: "male", age: 75, weightKg: 60, pal: "high" }).energy, null);
});

test("全区分で目標量の下限グラム（低い・ふつう・高い）が推奨量以上（資料の説明どおり）", () => {
  for (const s of ["male", "female"]) for (const age of [18, 30, 50, 65, 75]) for (const pal of ["low", "normal", "high"]) {
    const r = calc({ sex: s, age, weightKg: 60, pal });
    if (r.energy != null) assert.ok(r.dgGramsMin >= r.rda, `${s} ${age} ${pal}: ${r.dgGramsMin} < ${r.rda}`);
  }
});

test("gramsFromEnergyPercent：2000kcal×13%÷4＝65、×20%＝100、0%＝0、kcal 0・負・NaN・負の%は NaN", () => {
  close(gramsFromEnergyPercent(2000, 13), 65); close(gramsFromEnergyPercent(2000, 20), 100); close(gramsFromEnergyPercent(2000, 0), 0);
  assert.ok(Number.isNaN(gramsFromEnergyPercent(0, 13))); assert.ok(Number.isNaN(gramsFromEnergyPercent(-1, 13)));
  assert.ok(Number.isNaN(gramsFromEnergyPercent(NaN, 13))); assert.ok(Number.isNaN(gramsFromEnergyPercent(2000, -1)));
});

test("入力範囲：体重20〜300、年齢18〜120。空・0・NaN・文字・性別不正は無効。pal 不正は energy null", () => {
  const base = { sex: "female", age: 40, weightKg: 55, pal: "normal" };
  assert.equal(calc({ ...base, weightKg: 20 }).valid, true); assert.equal(calc({ ...base, weightKg: 300 }).valid, true);
  for (const o of [{ weightKg: 19.99 }, { weightKg: 300.01 }, { weightKg: 0 }, { weightKg: undefined }, { weightKg: "55" }, { age: undefined }, { age: 17.9 }, { sex: "x" }])
    assert.equal(calc({ ...base, ...o }).valid, false, JSON.stringify(o));
  const bad = calc({ ...base, pal: "extreme" });
  assert.equal(bad.valid, true); assert.equal(bad.energy, null);
  assert.equal(calc().valid, false);
  close(calc(base).dgGramsMin, (2050 * 13) / 400); // 66.625
});
