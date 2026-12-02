import test from "node:test";
import assert from "node:assert/strict";
import { screenSizeInches, pixelDensity, ratioOfResolution, inchToCm, cmToInch, ASPECTS, VIEW_DISTANCE_INCH } from "../src/en/tools/monitor-size/calc.js";

const close = (a, b, eps = 0.05) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("27 in 16:9: 23.5 x 13.2 in, 59.8 x 33.6 cm", () => {
  const s = screenSizeInches(27, 16, 9);
  close(s.widthIn, 23.54);
  close(s.heightIn, 13.24);
  close(s.widthCm, 59.8);
  close(s.heightCm, 33.6);
});
test("diagonal check: sqrt(w^2 + h^2) = diagonal", () => {
  const s = screenSizeInches(32, 16, 10);
  close(Math.hypot(s.widthIn, s.heightIn), 32, 1e-4);
});
test("24 in and 32 in 16:9 widths in inches", () => {
  close(screenSizeInches(24, 16, 9).widthIn, 20.92);
  close(screenSizeInches(32, 16, 9).widthIn, 27.89);
});
test("inch/cm: 1 in = 2.54 cm exactly; 68.58 cm = 27 in", () => {
  assert.equal(inchToCm(1), 2.54);
  close(cmToInch(68.58), 27, 1e-9);
});
test("PPI: 2560x1440 at 27 in = 108.79; 3840x2160 at 27 in = 163.18", () => {
  close(pixelDensity(2560, 1440, 27).ppi, 108.79, 0.01);
  close(pixelDensity(3840, 2160, 27).ppi, 163.18, 0.01);
});
test("out-of-range, ratio from resolution, OSHA distance, aspect labels in English", () => {
  assert.equal(screenSizeInches(3, 16, 9).valid, false);
  assert.deepEqual(ratioOfResolution(1920, 1080), { a: 16, b: 9 });
  assert.deepEqual(VIEW_DISTANCE_INCH, [20, 40]);
  assert.ok(ASPECTS.every((x) => !/[^\x00-\x7F]/.test(x.label)));
});

// --- verifier additions (hand-calculated) ---
import { diagFromWidthCm, DIAG_MIN_INCH, DIAG_MAX_INCH } from "../src/en/tools/monitor-size/calc.js";
test("blank / zero / out-of-range diagonal is invalid; 5 and 150 are the inclusive limits", () => {
  assert.equal(screenSizeInches(NaN, 16, 9).valid, false);
  assert.equal(screenSizeInches(0, 16, 9).valid, false);
  assert.equal(screenSizeInches(4.99, 16, 9).valid, false);
  assert.equal(screenSizeInches(DIAG_MIN_INCH, 16, 9).valid, true);
  assert.equal(screenSizeInches(DIAG_MAX_INCH, 16, 9).valid, true);
  assert.equal(screenSizeInches(150.01, 16, 9).valid, false);
  assert.equal(screenSizeInches(27, 0, 9).valid, false);
});
test("4:3 is the 3-4-5 triangle: 25 in -> 20 x 15 in (50.8 x 38.1 cm)", () => {
  const s = screenSizeInches(25, 4, 3);
  close(s.widthIn, 20, 1e-6);
  close(s.heightIn, 15, 1e-6);
  close(s.widthCm, 50.8, 1e-6);
  close(s.heightCm, 38.1, 1e-6);
});
test("49 in 32:9: width 47.17 in, height 13.26 in; 34 in 21:9: 31.25 x 13.39 in", () => {
  const s = screenSizeInches(49, 32, 9);
  close(s.widthIn, 47.171, 0.01);
  close(s.heightIn, 13.266, 0.01);
  const u = screenSizeInches(34, 21, 9);
  close(u.widthIn, 31.25, 0.01);
  close(u.heightIn, 13.39, 0.01);
});
test("PPI: 1920x1080 at 24 in = 91.79 (pitch 0.2767 mm); zero/blank resolution invalid", () => {
  const p = pixelDensity(1920, 1080, 24);
  close(p.ppi, 91.788, 0.001);
  close(p.pitchMm, 0.2767, 0.0001);
  assert.equal(pixelDensity(0, 1080, 24).valid, false);
  assert.equal(pixelDensity(1920, NaN, 24).valid, false);
  assert.equal(pixelDensity(1920, 1080, 0).valid, false);
});
test("ratioOfResolution: 2560x1080 -> 64:27; zero, blank and fractions -> null", () => {
  assert.deepEqual(ratioOfResolution(2560, 1080), { a: 64, b: 27 });
  assert.equal(ratioOfResolution(0, 1080), null);
  assert.equal(ratioOfResolution(NaN, 1080), null);
  assert.equal(ratioOfResolution(1920.5, 1080), null);
});
test("cm round trip: width back to diagonal, OSHA 20-40 in = 50.8-101.6 cm", () => {
  close(diagFromWidthCm(screenSizeInches(27, 16, 9).widthCm, 16, 9), 27, 1e-4);
  assert.equal(inchToCm(20), 50.8);
  assert.equal(inchToCm(40), 101.6);
  assert.ok(Number.isNaN(cmToInch(NaN)));
});
