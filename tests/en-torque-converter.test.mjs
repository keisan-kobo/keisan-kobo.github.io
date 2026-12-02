import test from "node:test";
import assert from "node:assert/strict";
import { convert, convertAllEn, UNITS, compare } from "../src/en/tools/torque-converter/calc.js";

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("1,800 in-lb = 150 ft-lb = 203.37 N·m (1800 x 0.1129848)", () => {
  close(convert(1800, "lbfin", "lbfft"), 150, 1e-9);
  close(convert(1800, "lbfin", "Nm"), 203.373, 1e-3);
});
test("NIST factors: 1 lbf·ft = 1.355818 N·m, 1 lbf·in = 0.1129848 N·m, 1 kgf·m = 9.80665 N·m", () => {
  close(convert(1, "lbfft", "Nm"), 1.355818, 1e-6);
  close(convert(1, "lbfin", "Nm"), 0.1129848, 1e-7);
  close(convert(1, "kgfm", "Nm"), 9.80665, 1e-12);
});
test("250 ft-lb = 339.0 N·m = 3,000 in-lb; 100 N·cm = 1 N·m", () => {
  close(convert(250, "lbfft", "Nm"), 338.9545, 1e-3);
  close(convert(250, "lbfft", "lbfin"), 3000, 1e-9);
  close(convert(100, "Ncm", "Nm"), 1, 1e-12);
});
test("invalid input gives NaN; English labels", () => {
  assert.ok(Number.isNaN(convert(-1, "Nm", "lbfft")));
  assert.ok(Number.isNaN(convert("", "Nm", "lbfft")));
  assert.equal(UNITS.find((u) => u.key === "lbfft").label, "lbf·ft (ft-lb)");
  assert.equal(convertAllEn(10, "Nm").length, 6);
});
test("compare: largest is 100%", () => {
  const r = compare([{ value: 1800, unit: "lbfin" }, { value: 250, unit: "lbfft" }, { value: "", unit: "Nm" }]);
  close(r[1].ratio, 1);
  close(r[0].ratio, 203.373 / 338.9545, 1e-4);
  assert.equal(r[2].valid, false);
});

// ---- 検証担当の追記（独立した手計算）----
test("0 converts to 0 in every unit; blank, null, text, Infinity and unknown units are NaN", () => {
  assert.equal(convert(0, "Nm", "lbfin"), 0);
  assert.ok(convertAllEn(0, "kgfcm").every((r) => r.value === 0));
  for (const bad of ["", null, undefined, "abc", Infinity, NaN]) assert.ok(Number.isNaN(convert(bad, "Nm", "lbfft")), String(bad));
  assert.ok(Number.isNaN(convert(1, "Nm", "zz")));
  assert.ok(Number.isNaN(convert(1, "zz", "Nm")));
  assert.ok(Number.isNaN(convert(-0.0001, "Nm", "Nm")));
});
test("kgf: 1 kgf·m = 9.80665 N·m = 100 kgf·cm; 1 kgf·cm = 0.0980665 N·m; 1 kgf·m = 7.2330 lbf·ft", () => {
  close(convert(1, "kgfm", "kgfcm"), 100, 1e-9);
  close(convert(1, "kgfcm", "Nm"), 0.0980665, 1e-12);
  close(convert(1, "kgfm", "lbfft"), 7.233014, 1e-5); // 9.80665 / 1.3558179483
});
test("1 lbf·ft = 12 lbf·in exactly; 1 lbf·in = 0.0833333 lbf·ft", () => {
  close(convert(1, "lbfft", "lbfin"), 12, 1e-12);
  close(convert(1, "lbfin", "lbfft"), 1 / 12, 1e-12);
});
test("round trip through every unit returns the start value", () => {
  for (const u of UNITS) {
    const there = convert(1234.5678, "Nm", u.key);
    close(convert(there, u.key, "Nm"), 1234.5678, 1e-8);
  }
});
test("string input '1800' works like 1800; display rounding is 6 significant digits", () => {
  close(convert("1800", "lbfin", "Nm"), convert(1800, "lbfin", "Nm"), 1e-12);
  const all = convertAllEn(1800, "lbfin");
  assert.equal(all.find((r) => r.key === "Nm").value, 203.373);
  assert.equal(all.find((r) => r.key === "lbfft").value, 150);
  assert.equal(all.find((r) => r.key === "lbfin").value, 1800);
});
test("huge and tiny values stay finite and proportional", () => {
  close(convert(1e15, "Nm", "lbfft") / 1e15, 0.7375621493, 1e-9);
  close(convert(1e-9, "Nm", "Ncm"), 1e-7, 1e-20);
  assert.ok(Number.isFinite(convert(1e300, "kgfm", "Nm")));
});
test("compare: zero values are valid but have no ratio; all-blank gives no valid rows; names kept", () => {
  const z = compare([{ name: "a", value: 0, unit: "Nm" }]);
  assert.equal(z[0].valid, true);
  assert.ok(Number.isNaN(z[0].ratio));
  assert.equal(compare([{ value: "", unit: "Nm" }, { value: -5, unit: "Nm" }]).some((r) => r.valid), false);
  const r = compare([{ name: "x", value: 100, unit: "Ncm" }, { name: "y", value: 1, unit: "Nm" }]);
  close(r[0].ratio, 1);
  close(r[1].ratio, 1);
  assert.equal(r[0].name, "x");
});
