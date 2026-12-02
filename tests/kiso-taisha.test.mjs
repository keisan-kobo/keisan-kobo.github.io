import test from "node:test";
import assert from "node:assert/strict";
import { BMR_TABLE, PAL_TABLE, EER_TABLE, AGE_GROUPS, KCAL_PER_KJ_DIV, ageGroupFor, bmrByStandard, bmrByGanpule, energyNeed, calc } from "../src/tools/kiso-taisha/calc.js";

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

// 根拠（2026-12-03 に原文を画像化して1件ずつ照合）
// 食事摂取基準（2025年版）エネルギー（https://www.mhlw.go.jp/content/10904750/001316461.pdf）
//   p.65 表2：国立健康・栄養研究所の式 (0.0481W+0.0234H-0.0138A-0.4235 [男] / -0.9708 [女])×1,000/4.186、対象20〜74歳（妥当性 18〜79歳）
//   p.66 表3：基礎代謝基準値（男 23.7/22.5/21.8/21.6/21.5、女 22.1/21.9/20.7/20.7/20.7）と参照体重・基礎代謝量
//   p.67 表4：身体活動レベル 18〜29・30〜49・50〜64＝1.50/1.75/2.00、65〜74＝1.50/1.70/1.90、75以上＝1.40/1.70/―
// 解説スライド（001734207.pdf）p.44 参考表2：推定エネルギー必要量

test("表3 基礎代謝基準値・参照体重・参照基礎代謝量（p.66）と一致", () => {
  const exp = {
    male: { "18-29": [23.7, 63.0, 1490], "30-49": [22.5, 70.0, 1570], "50-64": [21.8, 69.1, 1510], "65-74": [21.6, 64.4, 1390], "75+": [21.5, 61.0, 1310] },
    female: { "18-29": [22.1, 51.0, 1130], "30-49": [21.9, 53.3, 1170], "50-64": [20.7, 54.0, 1120], "65-74": [20.7, 52.6, 1090], "75+": [20.7, 49.3, 1020] },
  };
  for (const s of ["male", "female"]) for (const k of Object.keys(exp[s])) {
    const t = BMR_TABLE[s][k];
    assert.deepEqual([t.base, t.ref, t.refBmr], exp[s][k], `${s} ${k}`);
  }
});

test("表4 身体活動レベル（p.67）と参考表2 推定エネルギー必要量（スライド p.44）と一致", () => {
  assert.deepEqual(PAL_TABLE, {
    "18-29": { low: 1.5, normal: 1.75, high: 2.0 }, "30-49": { low: 1.5, normal: 1.75, high: 2.0 }, "50-64": { low: 1.5, normal: 1.75, high: 2.0 },
    "65-74": { low: 1.5, normal: 1.7, high: 1.9 }, "75+": { low: 1.4, normal: 1.7, high: null },
  });
  assert.deepEqual(EER_TABLE.male, {
    "18-29": { low: 2250, normal: 2600, high: 3000 }, "30-49": { low: 2350, normal: 2750, high: 3150 }, "50-64": { low: 2250, normal: 2650, high: 3000 },
    "65-74": { low: 2100, normal: 2350, high: 2650 }, "75+": { low: 1850, normal: 2250, high: null },
  });
  assert.deepEqual(EER_TABLE.female, {
    "18-29": { low: 1700, normal: 1950, high: 2250 }, "30-49": { low: 1750, normal: 2050, high: 2350 }, "50-64": { low: 1700, normal: 1950, high: 2250 },
    "65-74": { low: 1650, normal: 1850, high: 2050 }, "75+": { low: 1450, normal: 1750, high: null },
  });
});

test("整合：参照体重×基準値≒参照基礎代謝量、参照基礎代謝量×係数≒参考表2（±30kcal 以内）", () => {
  for (const s of ["male", "female"]) for (const g of AGE_GROUPS) {
    const t = BMR_TABLE[s][g.key];
    assert.ok(Math.abs(t.base * t.ref - t.refBmr) <= 6, `${s} ${g.key} 基準値×体重`);
    for (const p of ["low", "normal", "high"]) {
      const f = PAL_TABLE[g.key][p], e = EER_TABLE[s][g.key][p];
      if (f == null) { assert.equal(e, null); continue; }
      assert.ok(Math.abs(t.refBmr * f - e) <= 30, `${s} ${g.key} ${p}: ${t.refBmr * f} vs ${e}`);
    }
  }
});

test("年齢区分の境界：17無効／18・29／30・49／50・64／65・74／75・120／121無効／29.5 は 18-29", () => {
  assert.equal(KCAL_PER_KJ_DIV, 4.186);
  const k = (a) => ageGroupFor(a)?.key;
  assert.equal(k(17), undefined); assert.equal(k(18), "18-29"); assert.equal(k(29), "18-29"); assert.equal(k(30), "30-49");
  assert.equal(k(49), "30-49"); assert.equal(k(50), "50-64"); assert.equal(k(64), "50-64"); assert.equal(k(65), "65-74");
  assert.equal(k(74), "65-74"); assert.equal(k(75), "75+"); assert.equal(k(120), "75+"); assert.equal(k(121), undefined);
  assert.equal(k(NaN), undefined); assert.equal(k(undefined), undefined);
  // 境界の年齢で基準値が切り替わる（男性・体重100kg）
  const b = (a) => bmrByStandard({ sex: "male", age: a, weightKg: 100 });
  close(b(29), 2370); close(b(30), 2250); close(b(49), 2250); close(b(50), 2180); close(b(64), 2180); close(b(65), 2160); close(b(74), 2160); close(b(75), 2150);
});

test("方法A：男35歳65kg＝22.5×65＝1462.5、女18歳50kg＝22.1×50＝1105、女80歳40kg＝20.7×40＝828", () => {
  close(bmrByStandard({ sex: "male", age: 35, weightKg: 65 }), 1462.5);
  close(bmrByStandard({ sex: "female", age: 18, weightKg: 50 }), 1105);
  close(bmrByStandard({ sex: "female", age: 80, weightKg: 40 }), 828);
});

test("方法B（Ganpule）：男35歳170cm65kg＝6198÷4.186≒1480.65（本文の例）、女30歳160cm50kg＝4764.2÷4.186≒1138.13", () => {
  // 男：0.0481×65=3.1265、0.0234×170=3.978、0.0138×35=0.483 → 3.1265+3.978−0.483−0.4235＝6.198 MJ → ×1000÷4.186
  close(bmrByGanpule({ sex: "male", age: 35, heightCm: 170, weightKg: 65 }), 6198 / 4.186, 1e-9);
  close(bmrByGanpule({ sex: "male", age: 35, heightCm: 170, weightKg: 65 }), 1480.65, 0.01);
  // 女：2.405+3.744−0.414−0.9708＝4.7642 MJ
  close(bmrByGanpule({ sex: "female", age: 30, heightCm: 160, weightKg: 50 }), 4764.2 / 4.186, 1e-9);
  close(bmrByGanpule({ sex: "female", age: 30, heightCm: 160, weightKg: 50 }), 1138.13, 0.01);
  // kcal 換算の確認：1 MJ ＝ 1000÷4.186 ＝ 238.89 kcal（4.184 を使うと 239.01 で約 0.05% 差）
  close(1000 / 4.186, 238.8912, 1e-3);
});

test("極端値：最小（18歳・100cm・20kg 男）＝2630.1÷4.186≒628.31、最大（120歳・250cm・300kg 女）", () => {
  // 0.962+2.34−0.2484−0.4235＝2.6301
  close(bmrByGanpule({ sex: "male", age: 18, heightCm: 100, weightKg: 20 }), 2630.1 / 4.186, 1e-9);
  // 0.0481×300=14.43、0.0234×250=5.85、0.0138×120=1.656 → 14.43+5.85−1.656−0.9708＝17.6532
  close(bmrByGanpule({ sex: "female", age: 120, heightCm: 250, weightKg: 300 }), 17653.2 / 4.186, 1e-9);
  close(bmrByStandard({ sex: "male", age: 120, weightKg: 300 }), 21.5 * 300);
});

test("身体活動レベル：1462.5×1.75＝2559.375、×1.5＝2193.75、75歳以上の高いは null", () => {
  close(energyNeed(1462.5, "30-49", "normal"), 2559.375);
  close(energyNeed(1462.5, "30-49", "low"), 2193.75);
  close(energyNeed(1462.5, "30-49", "high"), 2925);
  close(energyNeed(1000, "65-74", "high"), 1900);
  close(energyNeed(1000, "75+", "low"), 1400);
  assert.equal(energyNeed(1000, "75+", "high"), null);
  assert.equal(energyNeed(NaN, "30-49", "low"), null);
  assert.equal(energyNeed(1000, "xx", "low"), null);
});

test("calc 総合：35歳男170cm65kg（本文の例）、75歳女、ganpuleAgeOk の境界 19/20/74/75", () => {
  const r = calc({ sex: "male", age: 35, heightCm: 170, weightKg: 65 });
  assert.equal(r.valid, true);
  close(r.standard, 1462.5); close(r.ganpule, 1480.65, 0.01);
  close(r.diff, 1480.65 - 1462.5, 0.01); close(r.diffPercent, ((1480.65 - 1462.5) / 1462.5) * 100, 0.001);
  const n = r.levels.find((l) => l.key === "normal");
  close(n.byStandard, 2559.375); close(n.byGanpule, 2591.14, 0.02); assert.equal(n.table, 2750);
  assert.equal(r.refBmr, 1570); assert.equal(r.refWeight, 70);
  const ok = (a) => calc({ sex: "female", age: a, heightCm: 155, weightKg: 50 }).ganpuleAgeOk;
  assert.equal(ok(19), false); assert.equal(ok(20), true); assert.equal(ok(74), true); assert.equal(ok(75), false);
  const o = calc({ sex: "female", age: 75, heightCm: 150, weightKg: 45 });
  assert.equal(o.levels.find((l) => l.key === "high").byStandard, null);
  assert.equal(o.levels.find((l) => l.key === "high").pal, null);
});

test("入力範囲：年齢18〜120、身長100〜250、体重20〜300。空・0・NaN・文字・性別不正は無効", () => {
  const base = { sex: "male", age: 35, heightCm: 170, weightKg: 65 };
  assert.equal(calc({ ...base, age: 18, heightCm: 100, weightKg: 20 }).valid, true);
  assert.equal(calc({ ...base, age: 120, heightCm: 250, weightKg: 300 }).valid, true);
  for (const o of [{ age: 17 }, { age: 121 }, { age: NaN }, { age: undefined }, { heightCm: 99 }, { heightCm: 251 }, { heightCm: 0 }, { weightKg: 19.99 }, { weightKg: 300.01 }, { weightKg: undefined }, { weightKg: "65" }, { sex: "other" }, { sex: undefined }])
    assert.equal(calc({ ...base, ...o }).valid, false, JSON.stringify(o));
  assert.equal(calc().valid, false);
});
