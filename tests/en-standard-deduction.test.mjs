import test from "node:test";
import assert from "node:assert/strict";
import { standardDeduction as sd, BASIC, SENIOR_MAX, SENIOR_RATE, SENIOR_THRESHOLD, DEP_MIN, DEP_PLUS, ADDL_MARRIED, ADDL_UNMARRIED } from "../src/en/tools/standard-deduction/calc.js";

const close = (a, b, eps = 0.005) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("定数：Rev. Proc. 2025-32 sec 4.14（16,100 / 32,200 / 24,150、1,350・450、1,650・2,050）", () => {
  assert.deepEqual(BASIC, { single: 16100, mfs: 16100, mfj: 32200, qss: 32200, hoh: 24150 });
  assert.equal(DEP_MIN, 1350); assert.equal(DEP_PLUS, 450);
  assert.equal(ADDL_MARRIED, 1650); assert.equal(ADDL_UNMARRIED, 2050);
  assert.equal(SENIOR_MAX, 6000); assert.equal(SENIOR_RATE, 0.06);
  assert.deepEqual(SENIOR_THRESHOLD, { single: 75000, hoh: 75000, qss: 75000, mfs: 75000, mfj: 150000 });
});

test("基本額のみ（5区分）", () => {
  assert.equal(sd({ status: "single" }).standard, 16100);
  assert.equal(sd({ status: "mfs" }).standard, 16100);
  assert.equal(sd({ status: "mfj" }).standard, 32200);
  assert.equal(sd({ status: "hoh" }).standard, 24150);
  assert.equal(sd({ status: "qss" }).standard, 32200);
});

test("加算：単身65歳かつ盲 16,100+2×2,050=20,200／HOH 65歳 26,200／MFJ 夫婦とも65歳・盲 32,200+4×1,650=38,800／QSS 65歳 33,850", () => {
  assert.equal(sd({ status: "single", seniors: 1, blind: 1 }).standard, 20200);
  assert.equal(sd({ status: "hoh", seniors: 1 }).standard, 26200);
  assert.equal(sd({ status: "mfj", seniors: 2, blind: 2 }).standard, 38800);
  assert.equal(sd({ status: "qss", seniors: 1 }).standard, 33850);
});

test("被扶養者：稼得0→1,350、5,000→5,450、20,000→基本額16,100で頭打ち、65歳加算は別", () => {
  assert.equal(sd({ status: "single", dependent: true }).standard, 1350);
  assert.equal(sd({ status: "single", dependent: true, earned: 5000 }).standard, 5450);
  assert.equal(sd({ status: "single", dependent: true, earned: 20000 }).standard, 16100);
  assert.equal(sd({ status: "single", dependent: true, seniors: 1 }).standard, 1350 + 2050);
  assert.equal(sd({ status: "single", dependent: true, earned: 900 }).standard, 1350); // 900+450=1,350 境界
  assert.equal(sd({ status: "single", dependent: true, earned: 901 }).standard, 1351);
});

test("シニア控除（標準控除とは別）：MAGI 90,000→5,100／75,000→6,000／175,000→0／空欄→6,000", () => {
  const r = sd({ status: "single", seniors: 1, magi: 90000 });
  close(r.senior, 5100);
  assert.equal(r.standard, 18150); // シニア控除は含まない
  close(sd({ status: "single", seniors: 1, magi: 75000 }).senior, 6000);
  close(sd({ status: "single", seniors: 1, magi: 175000 }).senior, 0);
  close(sd({ status: "single", seniors: 1, magi: 300000 }).senior, 0);
  close(sd({ status: "single", seniors: 1 }).senior, 6000);
  close(sd({ status: "single", seniors: 0, magi: 50000 }).senior, 0);
});

test("シニア控除 MFJ：MAGI 160,000 夫婦とも65歳→(6,000−600)×2=10,800、MFS は 0", () => {
  close(sd({ status: "mfj", seniors: 2, magi: 160000 }).senior, 10800);
  close(sd({ status: "mfj", seniors: 1, magi: 150000 }).senior, 6000);
  const m = sd({ status: "mfs", seniors: 1, magi: 10000 });
  assert.equal(m.senior, 0); assert.equal(m.seniorEligible, false);
});

test("無効入力：人数超過・小数・負の稼得・非数のMAGI", () => {
  assert.equal(sd({ status: "single", seniors: 2 }).valid, false);
  assert.equal(sd({ status: "mfj", seniors: 3 }).valid, false);
  assert.equal(sd({ status: "single", blind: 1.5 }).valid, false);
  assert.equal(sd({ status: "single", dependent: true, earned: -1 }).valid, false);
  assert.equal(sd({ status: "single", magi: "abc" }).valid, false);
  assert.equal(sd({ status: "bogus" }).status, "single");
});

test("2027：Rev. Proc. 2026-35 sec 3.15（16,600／33,200／24,925、1,400・500、1,700・2,100）。年なしは2026", () => {
  const y = 2027;
  assert.deepEqual(["single", "mfs", "mfj", "qss", "hoh"].map((status) => sd({ year: y, status }).standard), [16600, 16600, 33200, 33200, 24925]);
  assert.equal(sd({ year: y, status: "single", seniors: 1, blind: 1 }).standard, 16600 + 4200);
  assert.equal(sd({ year: y, status: "mfj", seniors: 2 }).standard, 33200 + 3400);
  assert.equal(sd({ year: y, status: "single", dependent: true }).standard, 1400);
  assert.equal(sd({ year: y, status: "single", dependent: true, earned: 5000 }).standard, 5500);
  assert.equal(sd({ status: "single" }).year, 2026);
});
