import test from "node:test";
import assert from "node:assert/strict";
import { seTax, SS_WAGE_BASE, WAGE_BASE, ADDL_THRESHOLDS } from "../src/en/tools/self-employment-tax/calc.js";

const close = (a, b, eps = 0.005) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("定数：2026 wage base 184,500、しきい値 200k/250k/125k/200k", () => {
  assert.equal(SS_WAGE_BASE, 184500);
  assert.deepEqual(ADDL_THRESHOLDS, { single: 200000, mfj: 250000, mfs: 125000, hoh: 200000 });
});

test("本文の例：利益100,000 → 純所得92,350、SS 11,451.40、Medicare 2,678.15、SE 14,129.55、控除 7,064.78", () => {
  const r = seTax({ profit: 100000 });
  close(r.netEarnings, 92350);
  close(r.ss, 11451.4);
  close(r.medicare, 2678.15);
  close(r.seTax, 14129.55);
  close(r.halfDeduction, 7064.775);
  assert.equal(r.addlMedicare, 0);
  close(r.quarterly, 14129.55 / 4);
});

test("wage base 超（利益250,000 単身）：SS 22,878、Medicare 6,695.375、追加 277.875、控除に追加分を含めない", () => {
  const r = seTax({ profit: 250000, status: "single" });
  close(r.netEarnings, 230875);
  close(r.ss, 22878);
  close(r.medicare, 6695.375);
  close(r.addlMedicare, 277.875);
  close(r.total, 22878 + 6695.375 + 277.875);
  close(r.halfDeduction, (22878 + 6695.375) / 2);
  assert.equal(r.atWageBase, true);
});

test("W-2 100,000＋利益100,000：SS対象は残り84,500、追加Medicareのしきい値は100,000で対象外", () => {
  const r = seTax({ profit: 100000, w2Wages: 100000 });
  close(r.ssTaxable, 84500);
  close(r.ss, 84500 * 0.124);
  close(r.medicare, 2678.15);
  assert.equal(r.addlMedicare, 0);
});

test("W-2 が wage base 超（250,000）＋利益50,000：SS 0、しきい値は0未満にならず純所得全額に0.9%", () => {
  const r = seTax({ profit: 50000, w2Wages: 250000 });
  assert.equal(r.ss, 0);
  close(r.medicare, 46175 * 0.029);
  close(r.addlMedicare, 46175 * 0.009);
});

test("W-2 が追加メディケアしきい値の手前（150,000）＋利益100,000 単身：超過 42,350", () => {
  const r = seTax({ profit: 100000, w2Wages: 150000 });
  close(r.addlMedicare, (92350 - 50000) * 0.009);
  close(r.ssTaxable, 34500);
});

test("申告区分：MFJ 300,000、MFS 150,000、HOH 250,000", () => {
  close(seTax({ profit: 300000, status: "mfj" }).addlMedicare, (277050 - 250000) * 0.009);
  close(seTax({ profit: 150000, status: "mfs" }).addlMedicare, (138525 - 125000) * 0.009);
  close(seTax({ profit: 250000, status: "hoh" }).addlMedicare, 277.875);
  assert.equal(seTax({ profit: 100000, status: "bogus" }).status, "single");
});

test("$400 の境界：純所得 399.9 は対象外、400.8 は対象", () => {
  const lo = seTax({ profit: 433 }); // 399.8755
  assert.equal(lo.belowMinimum, true);
  assert.equal(lo.total, 0);
  const hi = seTax({ profit: 434 }); // 400.7990
  assert.equal(hi.belowMinimum, false);
  close(hi.seTax, 434 * 0.9235 * 0.153);
});

test("損失・0・空欄・非数", () => {
  assert.equal(seTax({ profit: -5000 }).total, 0);
  assert.equal(seTax({ profit: 0 }).total, 0);
  assert.equal(seTax({ profit: "" }).valid, false);
  assert.equal(seTax({ profit: NaN }).valid, false);
  assert.equal(seTax({ profit: 1000, w2Wages: -1 }).valid, false);
});

test("極端値：利益1億でも SS は上限 22,878 のまま", () => {
  const r = seTax({ profit: 1e8 });
  close(r.ss, 22878);
  close(r.medicare, 1e8 * 0.9235 * 0.029, 0.01);
});

test("2027：wage base 192,300（官報 2026-21796）。同じ入力で 2026 と 2027 の答えが変わる", () => {
  assert.equal(WAGE_BASE[2027], 192300);
  // 利益250,000・単身：SS 22,878 → 23,845.20、合計 29,851.25 → 30,818.45
  const a = seTax({ profit: 250000 }), b = seTax({ year: "2027", profit: 250000 });
  close(a.ss, 22878); close(a.total, 29851.25); close(b.ss, 23845.2); close(b.total, 30818.45);
  assert.equal(b.year, 2027); assert.equal(b.wageBase, 192300); close(b.halfDeduction, (23845.2 + 6695.375) / 2);
  // W-2 100,000＋利益100,000：残りの枠 84,500 → 92,300（純所得 92,350 より小さい）
  close(seTax({ year: 2027, profit: 100000, w2Wages: 100000 }).ss, 92300 * 0.124);
  // wage base に届かない利益 100,000 は両年とも同じ
  close(seTax({ year: 2027, profit: 100000 }).total, seTax({ year: 2026, profit: 100000 }).total);
  assert.equal(seTax({ year: 2030, profit: 100000 }).year, 2026);
});
