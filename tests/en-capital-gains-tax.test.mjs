import test from "node:test";
import assert from "node:assert/strict";
import { capitalGains, ordinaryTax, marginalRate, LTCG, LTCG_2027, BRACKETS, BRACKETS_2027, STANDARD_DEDUCTION, STANDARD_DEDUCTION_2027, NIIT_THRESHOLD } from "../src/en/tools/capital-gains-tax/calc.js";

const close = (a, b, eps = 0.005) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("定数：Rev. Proc. 2025-32 の 0%/15% 境界、標準控除、NIIT 閾値（Topic 559）", () => {
  assert.deepEqual(LTCG, {
    mfj: { zero: 98900, fifteen: 613700 }, hoh: { zero: 66200, fifteen: 579600 },
    single: { zero: 49450, fifteen: 545500 }, mfs: { zero: 49450, fifteen: 306850 },
  });
  assert.deepEqual(STANDARD_DEDUCTION, { mfj: 32200, hoh: 24150, single: 16100, mfs: 16100 });
  assert.deepEqual(NIIT_THRESHOLD, { single: 200000, hoh: 200000, mfj: 250000, mfs: 125000 });
});

test("ブラケット：IRS 表の「$X plus」累計と一致（各区分の最終境界）", () => {
  close(ordinaryTax("mfj", 768700), 206583.5);
  close(ordinaryTax("hoh", 640600), 191171);
  close(ordinaryTax("single", 640600), 192979.25);
  close(ordinaryTax("mfs", 384350), 103291.75);
  close(ordinaryTax("single", 105700), 17966);
  close(ordinaryTax("single", 256225), 58448);
  close(ordinaryTax("mfj", 403550), 82048);
  close(ordinaryTax("hoh", 256200), 56631);
  close(ordinaryTax("single", 100000), 16712);
  assert.equal(ordinaryTax("single", 0), 0);
});

test("本文の例：single、所得40,000、長期20,000 → 0%が9,450、15%が10,550、税1,582.50、NIITなし", () => {
  const r = capitalGains({ status: "single", income: 40000, ltGain: 20000 });
  close(r.at0, 9450); close(r.at15, 10550); close(r.at20, 0); close(r.ltTax, 1582.5); close(r.niit, 0); close(r.total, 1582.5);
});

test("全額0%：single 所得10,000、長期20,000 → 税0。境界ちょうど49,450で+1ドルは15%", () => {
  assert.equal(capitalGains({ income: 10000, ltGain: 20000 }).total, 0);
  const r = capitalGains({ income: 49450, ltGain: 1 });
  close(r.at15, 1); close(r.ltTax, 0.15);
  const m = capitalGains({ status: "mfj", income: 98900, ltGain: 100 });
  close(m.at15, 100);
});

test("15%/20% をまたぐ：single 所得500,000、長期100,000 → 15%が45,500、20%が54,500、税17,725、NIIT 3,800、合計21,525", () => {
  const r = capitalGains({ status: "single", income: 500000, ltGain: 100000 });
  close(r.at15, 45500); close(r.at20, 54500); close(r.ltTax, 17725);
  close(r.magi, 616100); close(r.niit, 3800); close(r.total, 21525);
});

test("短期：single 所得50,000、短期10,000 → 追加の通常税 2,160（400x12% + 9,600x22%）", () => {
  const r = capitalGains({ income: 50000, stGain: 10000 });
  close(r.stTax, 2160); close(r.ltTax, 0);
});

test("積み上げ：single 所得40,000、短期20,000、長期10,000 → 長期は60,000の上に載り全額15%=1,500、短期税3,360", () => {
  const r = capitalGains({ income: 40000, stGain: 20000, ltGain: 10000 });
  close(r.at0, 0); close(r.at15, 10000); close(r.ltTax, 1500); close(r.stTax, 3360); close(r.total, 4860);
});

test("NIIT（MAGI入力）：single MAGI 230,000、長期50,000＋他10,000 → 超過30,000 → 1,140。MAGI 400,000 → NII全額60,000 → 2,280", () => {
  close(capitalGains({ income: 100000, ltGain: 50000, otherNii: 10000, magi: 230000 }).niit, 1140);
  close(capitalGains({ income: 100000, ltGain: 50000, otherNii: 10000, magi: 400000 }).niit, 2280);
  close(capitalGains({ income: 100000, ltGain: 50000, magi: 200000 }).niit, 0);
});

test("MAGI 概算：MFJ 所得200,000、長期100,000 → MAGI 332,200（+標準控除32,200）、NIIT 3,123.60、税15,000、合計18,123.60", () => {
  const r = capitalGains({ status: "mfj", income: 200000, ltGain: 100000 });
  assert.equal(r.magiEstimated, true); close(r.magi, 332200); close(r.niit, 3123.6); close(r.ltTax, 15000); close(r.total, 18123.6);
  assert.equal(capitalGains({ status: "mfj", income: 200000, ltGain: 100000, magi: 300000 }).magiEstimated, false);
});

test("MFS：閾値125,000、15%上限306,850", () => {
  const r = capitalGains({ status: "mfs", income: 300000, ltGain: 10000, magi: 135000 });
  close(r.at15, 6850); close(r.at20, 3150); close(r.niit, 380);
});

test("空欄・0・不正値・極端値", () => {
  const r = capitalGains({});
  assert.equal(r.valid, true); assert.equal(r.total, 0); assert.equal(r.effectiveRate, 0);
  assert.equal(capitalGains({ ltGain: -5 }).valid, false);
  assert.equal(capitalGains({ income: -1 }).valid, false);
  assert.equal(capitalGains({ magi: -1 }).valid, false);
  const big = capitalGains({ income: 0, ltGain: 1e9, magi: 1e9 });
  close(big.at0, 49450); close(big.at15, 545500 - 49450); close(big.at20, 1e9 - 545500);
});

test("MAGI 概算に otherNii を二重に足さない：163,900・長期20,000・他30,000 → 税3,000、NIIT 0", () => {
  const r = capitalGains({ status: "single", income: 163900, ltGain: 20000, otherNii: 30000 });
  assert.equal(r.magi, 200000); assert.equal(r.niit, 0); close(r.total, 3000);
});
test("控除が余るとき：0 と 43,900（60,000-16,100）を入れると税0", () => {
  assert.equal(capitalGains({ status: "single", income: 0, ltGain: 43900 }).total, 0);
});

test("2027：Rev. Proc. 2026-35 の「$X plus」累計（3.01）・譲渡益の境界（3.03）・標準控除（3.15）", () => {
  const plus = {
    mfj: [2560, 11974, 37098, 84714, 120698, 213290.5],
    hoh: [1825, 7993, 16672, 40480, 58480, 197360],
    single: [1280, 5987, 18549, 42357, 60349, 199237.75],
    mfs: [1280, 5987, 18549, 42357, 60349, 106645.25],
  };
  for (const [s, list] of Object.entries(plus)) list.forEach((t, i) => {
    const edge = BRACKETS_2027[s][i][0];
    close(ordinaryTax(s, edge, 2027), t);
    assert.equal(marginalRate(s, edge, 2027), BRACKETS_2027[s][i + 1][1]);
  });
  assert.deepEqual(LTCG_2027, { mfj: { zero: 102100, fifteen: 633600 }, hoh: { zero: 68350, fifteen: 598400 }, single: { zero: 51050, fifteen: 563200 }, mfs: { zero: 51050, fifteen: 316800 } });
  assert.deepEqual(STANDARD_DEDUCTION_2027, { mfj: 33200, hoh: 24925, single: 16600, mfs: 16600 });
});

test("同じ入力で 2026 と 2027 の答えが変わる", () => {
  // 単身・所得40,000・長期20,000：2026 は 10,550x15%=1,582.50、2027 は 8,950x15%=1,342.50
  const a = { status: "single", income: 40000, ltGain: 20000 };
  close(capitalGains(a).total, 1582.5); close(capitalGains({ ...a, year: 2026 }).total, 1582.5);
  const n = capitalGains({ ...a, year: "2027" });
  assert.equal(n.year, 2027); assert.equal(n.at0, 11050); assert.equal(n.at15, 8950); close(n.total, 1342.5);
  // 単身・所得50,000・短期10,000：2026 は 400x12%+9,600x22%=2,160、2027 は 2,025x12%+7,975x22%=1,997.50
  const s = { status: "single", income: 50000, stGain: 10000 };
  close(capitalGains(s).stTax, 2160); close(capitalGains({ ...s, year: 2027 }).stTax, 1997.5);
  // 今の区分の表示も年で変わる：51,000 は 2026 が22%、2027 が12%
  assert.equal(capitalGains({ income: 51000 }).ordinaryRate, 0.22); assert.equal(capitalGains({ year: 2027, income: 51000 }).ordinaryRate, 0.12);
  // 世帯主・夫婦別（0%の上限 68,350・51,050、15%の上限 316,800）
  assert.equal(capitalGains({ year: 2027, status: "hoh", income: 60000, ltGain: 10000 }).at0, 8350);
  assert.equal(capitalGains({ year: 2027, status: "mfs", income: 300000, ltGain: 20000 }).at20, 3200);
  // MAGI の概算は年ごとの標準控除（合算 200,000+100,000+33,200）
  assert.equal(capitalGains({ year: 2027, status: "mfj", income: 200000, ltGain: 100000 }).magi, 333200);
  // 控除が余る例：60,000-16,600=43,400 → 税0
  assert.equal(capitalGains({ year: 2027, income: 0, ltGain: 43400 }).total, 0);
});
