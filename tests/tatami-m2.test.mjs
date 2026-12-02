import test from "node:test";
import assert from "node:assert/strict";
import { TSUBO_M2, AD_TATAMI_M2, BASES, tatamiToM2, m2ToTatami, m2ToTsubo, tsuboToM2, maxAdTatami, toM2, calc } from "../src/tools/tatami-m2/calc.js";

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

// 根拠（2026-12-03 に原文確認）
// 不動産の表示に関する公正競争規約施行規則 表示規約(6)(16)：畳1枚当たりの広さは1.62平方メートル（各室の壁心面積を畳数で除した数値）以上
// 1坪＝1間×1間、1間＝6尺、1尺＝10/33m → (60/33)²＝3600/1089＝400/121 m²（国立国会図書館 度量衡換算表：1坪約3.31m²）

test("定数：1坪＝400/121≒3.305785 m²、広告基準 1.62 m²", () => {
  close(TSUBO_M2, 3.3057851239669422, 1e-12);
  assert.equal(AD_TATAMI_M2, 1.62);
  close(tsuboToM2(1), 3.305785, 1e-6); close(m2ToTsubo(1), 0.3025, 1e-12);
  close(m2ToTsubo(400 / 121), 1, 1e-12);
});

test("畳の基準面積（寸法 mm から手計算）：京間1.82405／中京間1.6562／江戸間1.5488／団地間1.445", () => {
  const m = Object.fromEntries(BASES.map((b) => [b.key, b.m2]));
  close(m.ad, 1.62); close(m.kyoma, 1.82405); close(m.chukyo, 1.6562); close(m.edo, 1.5488); close(m.danchi, 1.445);
});

test("6畳（不動産基準）＝9.72m²＝2.9403坪。江戸間なら約6.28畳、京間なら約5.33畳", () => {
  const r = calc({ value: 6, unit: "tatami", basis: "ad" });
  close(r.m2, 9.72); close(r.tsubo, 9.72 * 0.3025); // 2.9403
  close(r.tatami, 6);
  close(r.adMax, 6.0);
  const e = r.byBasis.find((x) => x.key === "edo"); close(e.tatami, 9.72 / 1.5488, 1e-9); // 6.2759
  const k = r.byBasis.find((x) => x.key === "kyoma"); close(k.tatami, 9.72 / 1.82405, 1e-9); // 5.3288
});

test("往復換算：畳→m²→畳、m²→坪→m²、坪→畳→坪（全基準）", () => {
  for (const b of BASES) {
    close(m2ToTatami(tatamiToM2(8, b.key), b.key), 8, 1e-9);
    close(calc({ value: 12.5, unit: "m2", basis: b.key }).tatami * b.m2, 12.5, 1e-9);
  }
  close(tsuboToM2(m2ToTsubo(33.3)), 33.3, 1e-9);
  close(calc({ value: 10, unit: "tsubo", basis: "edo" }).m2, 33.05785123966942, 1e-9);
  close(calc({ value: 10, unit: "tsubo", basis: "edo" }).tsubo, 10, 1e-9);
  close(calc({ value: 1, unit: "m2", basis: "ad" }).tatami, 1 / 1.62, 1e-12);
});

test("広告で書ける畳数の上限：1.62 で割って小数第1位切り捨て（境界 1.62／1.61／9.72／9.71／10）", () => {
  assert.equal(maxAdTatami(1.62), 1.0);
  assert.equal(maxAdTatami(1.61), 0.9);
  assert.equal(maxAdTatami(9.72), 6.0);
  assert.equal(maxAdTatami(9.71), 5.9);
  assert.equal(maxAdTatami(10), 6.1); // 6.1728
  assert.equal(maxAdTatami(0.16), 0.0);
  assert.ok(Number.isNaN(maxAdTatami(0))); assert.ok(Number.isNaN(maxAdTatami(-1)));
});

test("入力範囲：0.01〜1,000,000 は有効、0・負・空・NaN・文字・範囲外・不明な単位/基準は無効", () => {
  assert.equal(calc({ value: 0.01, unit: "m2", basis: "ad" }).valid, true);
  assert.equal(calc({ value: 1000000, unit: "m2", basis: "ad" }).valid, true);
  for (const v of [0, 0.0099, -5, NaN, undefined, null, "6", Infinity, 1000000.01])
    assert.equal(calc({ value: v, unit: "m2", basis: "ad" }).valid, false, String(v));
  assert.equal(calc({ value: 6, unit: "ft", basis: "ad" }).valid, false);
  assert.equal(calc({ value: 6, unit: "tatami", basis: "x" }).valid, false);
  assert.equal(calc().valid, false);
  assert.ok(Number.isNaN(toM2(6, "ft", "ad")));
});

test("極端値：100万坪＝3,305,785.12m²、0.01畳（京間）＝0.0182405m²", () => {
  close(calc({ value: 1000000, unit: "tsubo", basis: "ad" }).m2, 3305785.1239669, 1e-4);
  close(calc({ value: 0.01, unit: "tatami", basis: "kyoma" }).m2, 0.0182405, 1e-12);
  close(calc({ value: 0.01, unit: "m2", basis: "ad" }).tsubo, 0.003025, 1e-12);
});
