import test from "node:test";
import assert from "node:assert/strict";
import { MATERIALS, DIAMETERS, crossSectionCm2, gramsPerMeter, weightFromLength, lengthFromWeight, remaining, roundTo } from "../src/tools/filament-length-weight/calc.js";

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
// ui.js と同じ表示（common.js の fmt）
const fmt = (n, d = 0) => n.toLocaleString("ja-JP", { maximumFractionDigits: d, minimumFractionDigits: 0 });
const dens = (key) => MATERIALS.find((m) => m.key === key).density;

test("手計算1：断面積。1.75mm = π×0.0875² = 0.0240528cm²、2.85mm = π×0.1425² = 0.0637940cm²", () => {
  close(crossSectionCm2(1.75), Math.PI * 0.0875 ** 2);
  close(crossSectionCm2(1.75), 0.0240528, 1e-7);
  close(crossSectionCm2(2.85), 0.0637940, 1e-7);
  // 面積比（2.85/1.75）² = 2.652（本文「約2.65倍」）
  close(crossSectionCm2(2.85) / crossSectionCm2(1.75), (2.85 / 1.75) ** 2);
  assert.equal(roundTo((2.85 / 1.75) ** 2, 2), 2.65);
});

test("手計算2：1m あたりの重さ。1.75mm・PLA(1.24) = 2.98255 g/m（本文「約2.98g」）、2.85mm = 7.9105 g/m（本文「約7.9g」）", () => {
  close(gramsPerMeter(1.75, 1.24), 1.24 * 0.0240528 * 100, 1e-4);
  close(gramsPerMeter(1.75, 1.24), 2.98255, 1e-5);
  close(gramsPerMeter(2.85, 1.24), 7.9105, 1e-4);
  assert.equal(fmt(roundTo(gramsPerMeter(1.75, 1.24), 3), 3), "2.983");
});

test("手計算3：1kg 巻の長さ。PLA 335.3m / PETG 327.4m / ABS 399.8m（FAQ・本文の数値）、2.85mm PLA 126.4m", () => {
  const m = (d, rho) => lengthFromWeight(1000, d, rho).meters;
  assert.equal(fmt(roundTo(m(1.75, dens("PLA")), 1), 1), "335.3");
  assert.equal(Math.round(m(1.75, dens("PETG"))), 327);
  assert.equal(Math.round(m(1.75, dens("ABS"))), 400);
  assert.equal(Math.round(m(2.85, dens("PLA"))), 126);
  // ABS は PLA より約2割長い（本文）
  close(m(1.75, 1.04) / m(1.75, 1.24), 1.24 / 1.04);
  assert.ok(m(1.75, 1.04) / m(1.75, 1.24) > 1.19 && m(1.75, 1.04) / m(1.75, 1.24) < 1.2);
});

test("手計算4：長さ→重さ。10m・1.75mm・PLA = 29.8g、100m = 298.3g、0m = 0g", () => {
  const w = weightFromLength(10, 1.75, 1.24);
  assert.equal(w.valid, true);
  close(w.grams, 29.825495, 1e-6);
  assert.equal(roundTo(w.grams, 1), 29.8);
  close(weightFromLength(100, 1.75, 1.24).grams, 298.25495, 1e-5);
  const z = weightFromLength(0, 1.75, 1.24);
  assert.equal(z.valid, true);
  assert.equal(z.grams, 0);
});

test("手計算5：往復で元に戻る（長さ→重さ→長さ）。直径・密度を変えても同じ", () => {
  for (const d of [1.75, 2.85, 3, 1.7]) {
    for (const rho of [0.9, 1.04, 1.24, 1.5]) {
      const g = weightFromLength(123.456, d, rho).grams;
      close(lengthFromWeight(g, d, rho).meters, 123.456, 1e-9);
    }
  }
});

test("手計算6：スプールの残り。640g − 200g = 440g → 440÷2.98255 = 147.5m。空スプール空欄なら 0g 扱い", () => {
  const r = remaining(640, 200, 1.75, 1.24);
  assert.equal(r.valid, true);
  close(r.netG, 440);
  close(r.meters, 440 / 2.98255, 1e-3);
  assert.equal(roundTo(r.meters, 1), 147.5);
  const s = remaining(640, "", 1.75, 1.24);
  close(s.netG, 640);
  assert.equal(roundTo(s.meters, 1), 214.6);
  assert.equal(remaining(640, undefined, 1.75, 1.24).netG, 640);
  assert.equal(remaining(640, null, 1.75, 1.24).netG, 640);
});

test("境界：空スプール＝スプール込み（残り0、有効）／空スプール > スプール込みは不正", () => {
  const eq = remaining(200, 200, 1.75, 1.24);
  assert.equal(eq.valid, true);
  assert.equal(eq.netG, 0);
  assert.equal(eq.meters, 0);
  const over = remaining(100, 200, 1.75, 1.24);
  assert.equal(over.valid, false);
  assert.match(over.reason, /スプール/);
  assert.equal(remaining(0, "", 1.75, 1.24).valid, true); // 0g・スプールなし → 残り 0
});

test("空欄・0・負・数字以外：長さ・重さ・スプールは valid:false（0 は長さ・重さのみ有効）", () => {
  for (const x of ["", undefined, null, -1, -0.001, "abc", NaN, Infinity]) {
    assert.equal(weightFromLength(x, 1.75, 1.24).valid, false, `length=${x}`);
    assert.equal(lengthFromWeight(x, 1.75, 1.24).valid, false, `grams=${x}`);
    assert.equal(remaining(x, 0, 1.75, 1.24).valid, false, `gross=${x}`);
  }
  assert.equal(weightFromLength("", 1.75, 1.24).reason, "長さを入れてください。");
  assert.equal(lengthFromWeight("", 1.75, 1.24).reason, "重さを入れてください。");
  assert.equal(remaining("", "", 1.75, 1.24).reason, "スプール込みの重さを入れてください。");
  for (const sp of [-1, "abc", NaN]) assert.equal(remaining(500, sp, 1.75, 1.24).valid, false, `spool=${sp}`);
  assert.equal(lengthFromWeight(0, 1.75, 1.24).meters, 0);
});

test("直径・密度が 0・負・空欄・数字以外なら断面積・g/m は NaN、各計算は valid:false", () => {
  for (const d of [0, -1.75, "", undefined, null, "abc", NaN, Infinity]) {
    assert.ok(Number.isNaN(crossSectionCm2(d)), `area d=${d}`);
    assert.ok(Number.isNaN(gramsPerMeter(d, 1.24)), `gpm d=${d}`);
    for (const f of [() => weightFromLength(10, d, 1.24), () => lengthFromWeight(10, d, 1.24), () => remaining(500, 0, d, 1.24)]) {
      const r = f();
      assert.equal(r.valid, false, `d=${d}`);
      assert.match(r.reason, /直径/);
    }
  }
  for (const rho of [0, -1, "", undefined, "abc", NaN, Infinity]) {
    assert.ok(Number.isNaN(gramsPerMeter(1.75, rho)), `gpm rho=${rho}`);
    for (const f of [() => weightFromLength(10, 1.75, rho), () => lengthFromWeight(10, 1.75, rho), () => remaining(500, 0, 1.75, rho)]) {
      const r = f();
      assert.equal(r.valid, false, `rho=${rho}`);
      assert.match(r.reason, /密度/);
    }
  }
});

test("数字の文字列（'10' '1.75'）も数として扱う", () => {
  close(weightFromLength("10", "1.75", "1.24").grams, 29.825495, 1e-6);
});

test("素材プリセット：密度の値（TDS 確認済み）と一覧の整合", () => {
  const expected = { PLA: 1.24, PETG: 1.27, ABS: 1.04, ASA: 1.13, TPU: 1.21, PC: 1.19, PA: 1.12 };
  assert.deepEqual(Object.fromEntries(MATERIALS.map((m) => [m.key, m.density])), expected);
  assert.equal(new Set(MATERIALS.map((m) => m.key)).size, MATERIALS.length);
  for (const m of MATERIALS) assert.ok(m.density > 0.9 && m.density < 1.5 && m.note.length > 0, m.key);
  assert.deepEqual(DIAMETERS, [1.75, 2.85]);
});

test("プリセット全素材の 1kg 長さ（1.75mm / 2.85mm）の手計算", () => {
  // 長さ(m) = 1000 ÷ (密度 × π × (d/20)² × 100)
  const table = { PLA: [335.3, 126.4], PETG: [327.4, 123.4], ABS: [399.8, 150.7], ASA: [367.9, 138.7], TPU: [343.6, 129.5], PC: [349.4, 131.7], PA: [371.2, 140.0] };
  for (const [key, [a, b]] of Object.entries(table)) {
    assert.equal(roundTo(lengthFromWeight(1000, 1.75, dens(key)).meters, 1), a, `${key} 1.75`);
    assert.equal(roundTo(lengthFromWeight(1000, 2.85, dens(key)).meters, 1), b, `${key} 2.85`);
  }
});

test("直径の影響：径が 1% 大きいと長さは約 2% 短くなる（本文の注意書き）", () => {
  const a = lengthFromWeight(1000, 1.75, 1.24).meters;
  const b = lengthFromWeight(1000, 1.75 * 1.01, 1.24).meters;
  close(b / a, 1 / 1.01 ** 2, 1e-12);
  assert.ok(b / a > 0.979 && b / a < 0.981);
});

test("表示の丸め：roundTo は浮動小数点の誤差を丸める（0.1+0.2、1.005）。非有限は NaN", () => {
  assert.equal(roundTo(0.1 + 0.2, 1), 0.3);
  assert.equal(roundTo(1.005, 2), 1.01);
  assert.equal(roundTo(2.5, 0), 3);
  assert.equal(roundTo(29.825495, 1), 29.8);
  assert.equal(roundTo(0, 1), 0);
  assert.ok(Number.isNaN(roundTo(Infinity, 1)));
  assert.ok(Number.isNaN(roundTo(NaN, 1)));
  // ui.js と同じ fmt：末尾の 0 は出ない・桁区切り
  assert.equal(fmt(roundTo(1000 / gramsPerMeter(1.75, 1.24), 1), 1), "335.3");
  assert.equal(fmt(roundTo(1234.56, 1), 1), "1,234.6");
  assert.equal(fmt(roundTo(100, 1), 1), "100");
});

test("極端な値：1e9 m、0.001mm、100mm 径でも有限（NaN・Infinity なし）。丸めも有限", () => {
  const a = weightFromLength(1e9, 1.75, 1.24);
  assert.ok(Number.isFinite(a.grams) && a.grams > 2.9e9);
  const b = lengthFromWeight(1000, 0.001, 1.24);
  assert.ok(Number.isFinite(b.meters) && b.meters > 1e5);
  const c = weightFromLength(1, 100, 1.24);
  close(c.grams, 1.24 * Math.PI * 5 ** 2 * 100, 1e-6); // d=100mm → 半径 5cm → 78.54cm² × 100cm × 1.24 = 9739.2g
  assert.ok(Number.isFinite(roundTo(a.grams, 1)));
});
