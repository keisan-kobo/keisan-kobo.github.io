import test from "node:test";
import assert from "node:assert/strict";
import { KGF, LBF, FT, IN, UNITS, roundSig, convert, convertAll, compare } from "../src/tools/torque-convert/calc.js";

// 根拠：NIST SP 811 Appendix B.8。kgf·m→N·m 9.80665 は exact。lbf·ft 1.355818、lbf·in 0.1129848、lbf 4.448222。
const rel = (a, b, eps = 1e-12) => assert.ok(Math.abs(a - b) <= eps * Math.max(1, Math.abs(b)), `${a} != ${b}`);

test("係数：kgf=9.80665、lbf=4.4482216152605、ft=0.3048、in=0.0254（1 lbf = 0.45359237×9.80665）", () => {
  assert.equal(KGF, 9.80665);
  assert.equal(FT, 0.3048);
  assert.equal(IN, 0.0254);
  rel(LBF, 0.45359237 * 9.80665, 1e-13);
  assert.equal(LBF, 4.4482216152605);
});

test("手計算1：1 kgf·m = 9.80665 N·m、1 kgf·cm = 0.0980665 N·m、100 kgf·cm = 1 kgf·m", () => {
  rel(convert(1, "kgfm", "Nm"), 9.80665);
  rel(convert(1, "kgfcm", "Nm"), 0.0980665);
  rel(convert(100, "kgfcm", "kgfm"), 1);
  rel(convert(1, "Nm", "Ncm"), 100);
});

test("手計算2：NIST の表の値（lbf·ft=1.355818、lbf·in=0.1129848 N·m）と一致（表の有効桁まで）", () => {
  assert.equal(roundSig(convert(1, "lbfft", "Nm"), 7), 1.355818);
  assert.equal(roundSig(convert(1, "lbfin", "Nm"), 7), 0.1129848);
  assert.equal(roundSig(convert(1, "Nm", "lbfft"), 6), 0.737562);
  assert.equal(roundSig(convert(1, "Nm", "lbfin"), 6), 8.85075);
});

test("手計算3：lbf·ft と lbf·in は 12 倍（0.3048÷0.0254=12）", () => {
  rel(convert(1, "lbfft", "lbfin"), 12);
  rel(convert(12, "lbfin", "lbfft"), 1);
});

test("手計算4（FAQ の例）：180 N·m → 18.35 kgf·m、1,835 kgf·cm、132.76 lbf·ft", () => {
  assert.equal(roundSig(convert(180, "Nm", "kgfm"), 4), 18.35);
  assert.equal(roundSig(convert(180, "Nm", "kgfcm"), 4), 1835);
  assert.equal(roundSig(convert(180, "Nm", "lbfft"), 5), 132.76);
  rel(convert(180, "Nm", "kgfm"), 180 / 9.80665);
});

test("手計算5：lbf·ft→kgf·m（1 lbf·ft = 0.138255 kgf·m）、kgf·m→lbf·ft（7.233）", () => {
  assert.equal(roundSig(convert(1, "lbfft", "kgfm"), 6), 0.138255);
  assert.equal(roundSig(convert(1, "kgfm", "lbfft"), 4), 7.233);
});

test("往復換算：全単位の組で元に戻る（相対誤差 1e-12 以下）", () => {
  for (const a of UNITS) for (const b of UNITS) for (const v of [0.001, 1, 18.35, 180, 12345.678, 1e9]) {
    rel(convert(convert(v, a.key, b.key), b.key, a.key), v);
  }
});

test("同じ単位への換算は値そのまま", () => {
  for (const u of UNITS) assert.equal(convert(123.456, u.key, u.key), 123.456);
});

test("0：どの単位でも 0。負数・空欄・文字・未知の単位は NaN", () => {
  for (const u of UNITS) assert.equal(convert(0, "Nm", u.key), 0);
  assert.equal(convert("0", "kgfcm", "lbfft"), 0);
  assert.ok(Number.isNaN(convert(-1, "Nm", "kgfm")));
  assert.ok(Number.isNaN(convert("", "Nm", "kgfm")));
  assert.ok(Number.isNaN(convert(null, "Nm", "kgfm")));
  assert.ok(Number.isNaN(convert(undefined, "Nm", "kgfm")));
  assert.ok(Number.isNaN(convert("abc", "Nm", "kgfm")));
  assert.ok(Number.isNaN(convert(Infinity, "Nm", "kgfm")));
  assert.ok(Number.isNaN(convert(NaN, "Nm", "kgfm")));
  assert.ok(Number.isNaN(convert(1, "foo", "Nm")));
  assert.ok(Number.isNaN(convert(1, "Nm", "foo")));
});

test("巨大値・微小値：桁が正しい。1e308 kgf·m→N·m は無限大になる（UI は「—」と表示）", () => {
  rel(convert(1e12, "kgfm", "Nm"), 9.80665e12);
  rel(convert(1e-9, "Nm", "kgfcm"), 1e-9 / 0.0980665);
  assert.equal(convert(1e308, "kgfm", "Nm"), Infinity);
});

test("convertAll：有効数字6桁、全単位。0 はそのまま", () => {
  const all = convertAll(180, "Nm");
  assert.deepEqual(all.map((a) => a.key), ["Nm", "Ncm", "kgfm", "kgfcm", "lbfft", "lbfin"]);
  const get = (k) => all.find((a) => a.key === k).value;
  assert.equal(get("Nm"), 180);
  assert.equal(get("Ncm"), 18000);
  assert.equal(get("kgfm"), 18.3549);
  assert.equal(get("kgfcm"), 1835.49);
  assert.equal(get("lbfft"), 132.761);
  assert.equal(get("lbfin"), 1593.13); // 180÷0.112984829 = 1593.134
  assert.ok(convertAll(0, "kgfm").every((a) => a.value === 0));
  assert.ok(convertAll(-1, "Nm").every((a) => Number.isNaN(a.value)));
  assert.equal(roundSig(0.1 + 0.2, 6), 0.3);
  assert.equal(roundSig(0), 0);
});

test("compare：単位をそろえて最大を100%。180 N·m／1500 kgf·cm（=147.1 N·m）／130 lbf·ft（=176.26 N·m）", () => {
  const rows = compare([
    { name: "A", value: 180, unit: "Nm" },
    { name: "B", value: 1500, unit: "kgfcm" },
    { name: "C", value: 130, unit: "lbfft" },
    { name: "D", value: "", unit: "Nm" },
  ]);
  rel(rows[1].nm, 1500 * 0.0980665);
  rel(rows[2].nm, 130 * 4.4482216152605 * 0.3048);
  assert.equal(rows[0].ratio, 1);
  rel(rows[1].ratio, 147.09975 / 180, 1e-9);
  rel(rows[2].ratio, 176.2563 / 180, 1e-4);
  assert.equal(rows[3].valid, false);
  assert.ok(Number.isNaN(rows[3].ratio));
  // 全部 0 は比にならない（NaN。UI は「—」）
  assert.ok(compare([{ value: 0, unit: "Nm" }]).every((r) => r.valid && Number.isNaN(r.ratio)));
  assert.deepEqual(compare([]), []);
});
