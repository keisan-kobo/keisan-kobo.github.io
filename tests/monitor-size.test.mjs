import test from "node:test";
import assert from "node:assert/strict";
import { CM_PER_INCH, DIAG_MIN_INCH, DIAG_MAX_INCH, MIN_VIEW_DISTANCE_CM, ASPECTS, inchToCm, cmToInch, screenSize, pixelDensity, ratioOfResolution, diagFromWidthCm } from "../src/tools/monitor-size/calc.js";

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("定数：1インチ＝2.54cm、視距離 40cm（厚労省ガイドライン本文・解説の「おおむね 40cm 以上」）、対角 5〜150インチ", () => {
  assert.equal(CM_PER_INCH, 2.54);
  assert.equal(MIN_VIEW_DISTANCE_CM, 40);
  assert.deepEqual([DIAG_MIN_INCH, DIAG_MAX_INCH], [5, 150]);
  assert.deepEqual(ASPECTS.map((x) => [x.key, x.a, x.b]), [["16:9", 16, 9], ["16:10", 16, 10], ["21:9", 21, 9], ["32:9", 32, 9], ["4:3", 4, 3]]);
});

test("手計算1：インチ⇔cm。27インチ＝68.58cm、1インチ＝2.54cm、68.58cm＝27インチ、50.8cm＝20インチ", () => {
  assert.equal(inchToCm(27), 68.58);
  assert.equal(inchToCm(1), 2.54);
  assert.equal(cmToInch(68.58), 27);
  assert.equal(cmToInch(50.8), 20);
  for (const bad of [NaN, Infinity, "abc", undefined]) {
    assert.ok(Number.isNaN(inchToCm(bad)));
    assert.ok(Number.isNaN(cmToInch(bad)));
  }
});

test("手計算2：4:3 は 3-4-5 の直角三角形。5インチ → 10.16×7.62cm、50インチ → 101.6×76.2cm", () => {
  const a = screenSize(5, 4, 3);
  assert.equal(a.valid, true);
  assert.equal(a.widthCm, 10.16);
  assert.equal(a.heightCm, 7.62);
  assert.equal(a.diagCm, 12.7);
  close(a.areaCm2, 10.16 * 7.62, 1e-5);
  const b = screenSize(50, 4, 3);
  assert.equal(b.widthCm, 101.6);
  assert.equal(b.heightCm, 76.2);
});

test("手計算3：16:9。24インチ＝53.1×29.9cm、27インチ＝59.8×33.6、32インチ＝70.8×39.8（本文の表・FAQ）。幅²＋高さ²＝対角²", () => {
  const k = Math.sqrt(337);
  for (const [d, w, h] of [[24, 53.1, 29.9], [27, 59.8, 33.6], [32, 70.8, 39.8]]) {
    const s = screenSize(d, 16, 9);
    close(s.widthCm, (d * 2.54 * 16) / k, 1e-5);
    close(s.heightCm, (d * 2.54 * 9) / k, 1e-5);
    assert.equal(Math.round(s.widthCm * 10) / 10, w);
    assert.equal(Math.round(s.heightCm * 10) / 10, h);
    close(Math.hypot(s.widthCm, s.heightCm), d * 2.54, 1e-4);
  }
  assert.equal(screenSize(27, 16, 9).diagCm, 68.58);
});

test("手計算4：16:10 の 24インチ＝幅 51.69cm・高さ 32.31cm。21:9 の 34インチ＝幅 79.38cm（√522=22.847、86.36×21/22.847）", () => {
  const s = screenSize(24, 16, 10);
  close(s.widthCm, 51.6944, 1e-3);
  close(s.heightCm, 32.309, 1e-3);
  const u = screenSize(34, 21, 9);
  close(u.widthCm, 79.3774, 1e-3);
  close(u.widthCm / u.heightCm, 21 / 9, 1e-5);
});

test("境界：対角 5・150 は有効、4.99・150.01・0・負・NaN・空欄は無効。比率 0・負・未指定は無効", () => {
  assert.equal(screenSize(5, 16, 9).valid, true);
  assert.equal(screenSize(150, 16, 9).valid, true);
  for (const bad of [4.99, 150.01, 0, -27, NaN, Infinity, "", undefined, null]) {
    const r = screenSize(bad, 16, 9);
    assert.equal(r.valid, false, String(bad));
    assert.ok(Number.isNaN(r.widthCm) && Number.isNaN(r.heightCm));
  }
  for (const [a, b] of [[0, 9], [16, 0], [-16, 9], [16, undefined], [NaN, 9]]) assert.equal(screenSize(27, a, b).valid, false, `${a}:${b}`);
});

test("手計算5：ppi。300×400px・5インチ＝100ppi（ドットピッチ 0.254mm）。2560×1440・27インチ＝108.79ppi（本文は約109）", () => {
  const a = pixelDensity(300, 400, 5);
  assert.equal(a.ppi, 100);
  assert.equal(a.pitchMm, 0.254);
  close(pixelDensity(2560, 1440, 27).ppi, Math.sqrt(2560 ** 2 + 1440 ** 2) / 27, 1e-5);
  assert.equal(Math.round(pixelDensity(2560, 1440, 27).ppi), 109);
  assert.equal(Math.round(pixelDensity(1920, 1080, 27).ppi * 10) / 10, 81.6);
  assert.equal(Math.round(pixelDensity(3840, 2160, 27).ppi * 10) / 10, 163.2);
  close(Math.sqrt(2560 ** 2 + 1440 ** 2), 2937.21, 0.01);
});

test("ppi の入力不備：解像度 0・負・NaN・空、対角 0・負は無効", () => {
  for (const [w, h, d] of [[0, 1080, 27], [1920, 0, 27], [-1920, 1080, 27], [NaN, 1080, 27], ["", 1080, 27], [1920, 1080, 0], [1920, 1080, -1], [1920, 1080, NaN], [Infinity, 1080, 27]]) {
    const r = pixelDensity(w, h, d);
    assert.equal(r.valid, false, `${w},${h},${d}`);
    assert.ok(Number.isNaN(r.ppi));
  }
});

test("解像度から比率：1920×1080→16:9、2560×1080→64:27、3440×1440→43:18、1000×1000→1:1。0・小数・負は null", () => {
  assert.deepEqual(ratioOfResolution(1920, 1080), { a: 16, b: 9 });
  assert.deepEqual(ratioOfResolution(2560, 1080), { a: 64, b: 27 });
  assert.deepEqual(ratioOfResolution(3440, 1440), { a: 43, b: 18 });
  assert.deepEqual(ratioOfResolution(1000, 1000), { a: 1, b: 1 });
  for (const [w, h] of [[0, 1080], [1920, 0], [1920.5, 1080], [-1, 1], [NaN, 1], ["", ""]]) assert.equal(ratioOfResolution(w, h), null, `${w},${h}`);
});

test("diagFromWidthCm：幅から対角に戻せる（27インチ・16:9 の往復、4:3 の 10.16cm＝5インチ）。0・負は NaN", () => {
  const s = screenSize(27, 16, 9);
  close(diagFromWidthCm(s.widthCm, 16, 9), 27, 1e-4);
  close(diagFromWidthCm(10.16, 4, 3), 5, 1e-5);
  for (const args of [[0, 16, 9], [-1, 16, 9], [50, 0, 9], [50, 16, 0], [NaN, 16, 9], ["", 16, 9]]) assert.ok(Number.isNaN(diagFromWidthCm(...args)), args.join());
});
