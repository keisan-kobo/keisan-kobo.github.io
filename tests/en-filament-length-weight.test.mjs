import test from "node:test";
import assert from "node:assert/strict";
import { MATERIALS, gramsPerMeter, weightFromLength, lengthFromWeight, remaining, spoolLength, G_PER_LB } from "../src/en/tools/filament-length-weight/calc.js";

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("1.75 mm PLA at 1.24 g/cm3: about 2.98 g/m, 1 kg about 335 m (1,100 ft)", () => {
  // area = pi * 0.0875^2 cm2 = 0.024052; x 1.24 x 100 = 2.9824 g/m
  close(gramsPerMeter(1.75, 1.24), 2.9824, 1e-3);
  const s = spoolLength(1000, 1.75, 1.24);
  close(s.meters, 335.3, 0.2);
  close(s.feet, 1100, 1);
});
test("2.85 mm PLA: about 7.9 g/m, 1 kg about 126 m", () => {
  close(gramsPerMeter(2.85, 1.24), 7.9, 0.05);
  close(spoolLength(1000, 2.85, 1.24).meters, 126.5, 0.5);
});
test("length in ft to weight: 100 ft = 30.48 m", () => {
  const r = weightFromLength(100, "ft", 1.75, 1.24);
  close(r.grams, 30.48 * gramsPerMeter(1.75, 1.24));
  close(r.lb, r.grams / G_PER_LB);
});
test("weight in lb to length: 1 lb PLA 1.75 mm about 152 m", () => {
  const r = lengthFromWeight(1, "lb", 1.75, 1.24);
  close(r.meters, 453.59237 / 2.9824, 0.01);
  close(r.feet, r.meters / 0.3048);
});
test("remaining: 640 g gross - 200 g spool = 440 g; blank spool = 0; spool heavier is an error", () => {
  const r = remaining(640, 200, "g", 1.75, 1.24);
  close(r.netG, 440);
  close(r.meters, 440 / gramsPerMeter(1.75, 1.24));
  close(remaining(500, "", "g", 1.75, 1.24).netG, 500);
  assert.match(remaining(100, 200, "g", 1.75, 1.24).reason, /heavier/);
  assert.match(lengthFromWeight("", "g", 1.75, 1.24).reason, /Enter a weight/);
});
test("denser material gives a shorter spool: ABS longer than PETG", () => {
  const len = (k) => spoolLength(1000, 1.75, MATERIALS.find((m) => m.key === k).density).meters;
  assert.ok(len("ABS") > len("PLA") && len("PLA") > len("PETG"));
});

// ---- independent verification (verifier, 2026-12-02) ----
test("V1: unit constants: 1 lb = 16 oz, 1 ft = 0.3048 m; 1 kg = 2.2046 lb", () => {
  close(G_PER_LB / 28.349523125, 16, 1e-9);
  close(lengthFromWeight(1, "oz", 1.75, 1.24).meters, 28.349523125 / gramsPerMeter(1.75, 1.24), 1e-9);
  close(lengthFromWeight(1000, "g", 1.75, 1.24).feet * 0.3048, lengthFromWeight(1000, "g", 1.75, 1.24).meters, 1e-9);
  close(weightFromLength(1000 / gramsPerMeter(1.75, 1.24), "m", 1.75, 1.24).lb, 2.2046226, 1e-6);
});
test("V2: independent g/m for all 7 materials, 1 kg length in m", () => {
  const expect = { PLA: 335.3, PETG: 327.4, ABS: 399.8, ASA: 367.9, TPU: 343.6, PC: 349.4, PA: 371.2 };
  const dens = { PLA: 1.24, PETG: 1.27, ABS: 1.04, ASA: 1.13, TPU: 1.21, PC: 1.19, PA: 1.12 };
  assert.equal(MATERIALS.length, 7);
  for (const m of MATERIALS) {
    assert.equal(m.density, dens[m.key]);
    const gpm = dens[m.key] * Math.PI * (0.175 / 2) ** 2 * 100 * 10 / 10; // pi*(0.0875)^2 cm2
    close(1000 / (dens[m.key] * Math.PI * 0.0875 ** 2 * 100), 1000 / gpm, 1e-9);
    close(spoolLength(1000, 1.75, m.density).meters, expect[m.key], 0.06);
  }
});
test("V3: zero, blank, negative, text and Infinity inputs", () => {
  assert.equal(weightFromLength(0, "m", 1.75, 1.24).grams, 0);
  assert.equal(lengthFromWeight(0, "lb", 1.75, 1.24).meters, 0);
  for (const bad of ["", -1, "abc", Infinity]) {
    assert.equal(weightFromLength(bad, "m", 1.75, 1.24).valid, false);
    assert.equal(lengthFromWeight(bad, "g", 1.75, 1.24).valid, false);
  }
  for (const bad of [0, "", -1.75, "x"]) {
    assert.equal(weightFromLength(10, "m", bad, 1.24).valid, false);
    assert.equal(lengthFromWeight(10, "g", 1.75, bad).valid, false);
  }
});
test("V4: remaining in lb and oz: 1.5 lb gross - 0.5 lb spool = 1 lb net; equal weights = 0 m", () => {
  const r = remaining(1.5, 0.5, "lb", 1.75, 1.24);
  close(r.netG, 453.59237);
  close(r.meters, 453.59237 / gramsPerMeter(1.75, 1.24));
  const o = remaining(20, 4, "oz", 1.75, 1.24);
  close(o.netG, 16 * 28.349523125, 1e-9); // 16 oz = 1 lb
  assert.equal(remaining(300, 300, "g", 1.75, 1.24).meters, 0);
  assert.equal(remaining("", 200, "g", 1.75, 1.24).valid, false);
});
test("V5: 2.85 mm and custom diameter by hand; 1% diameter -> length x 1/1.01^2", () => {
  close(gramsPerMeter(2.85, 1.24), 1.24 * Math.PI * 0.1425 ** 2 * 100, 1e-9); // 7.9105
  close(gramsPerMeter(1.75 * 1.01, 1.24) / gramsPerMeter(1.75, 1.24), 1.0201, 1e-9);
  close(spoolLength(1000, 1.75 * 1.01, 1.24).meters / spoolLength(1000, 1.75, 1.24).meters, 1 / 1.0201, 1e-9);
});
test("V6: extreme values stay finite; 100 mm x 1 m", () => {
  const r = weightFromLength(1e9, "m", 1.75, 1.24);
  assert.ok(r.valid && Number.isFinite(r.grams));
  close(weightFromLength(1, "m", 100, 1.24).grams, 1.24 * Math.PI * 25 * 100, 1e-6); // 9739.2 g
});
