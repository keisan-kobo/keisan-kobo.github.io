import test from "node:test";
import assert from "node:assert/strict";
import { childTaxCredit as c, CTC, ACTC_MAX, ODC, PHASEOUT, EARNED_FLOOR, EARNED_RATE } from "../src/en/tools/child-tax-credit/calc.js";

const close = (a, b, eps = 0.005) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("定数：2,200／1,700／500／200k・400k／2,500／15%", () => {
  assert.equal(CTC, 2200); assert.equal(ACTC_MAX, 1700); assert.equal(ODC, 500);
  assert.equal(PHASEOUT.mfj, 400000); assert.equal(PHASEOUT.single, 200000);
  assert.equal(PHASEOUT.hoh, 200000); assert.equal(PHASEOUT.mfs, 200000); assert.equal(PHASEOUT.qss, 200000);
  assert.equal(EARNED_FLOOR, 2500); assert.equal(EARNED_RATE, 0.15);
});

test("ふつう：子2人 MAGI 90,000 → 4,400、減額0", () => {
  const r = c({ status: "single", magi: 90000, children: 2, earned: 80000 });
  close(r.credit, 4400); close(r.reduction, 0);
});

test("フェーズアウト境界：200,000 は減額0、200,001 は50、201,000 は50、201,001 は100", () => {
  close(c({ status: "single", magi: 200000, children: 1 }).credit, 2200);
  close(c({ status: "single", magi: 200001, children: 1 }).credit, 2150);
  close(c({ status: "single", magi: 201000, children: 1 }).credit, 2150);
  close(c({ status: "single", magi: 201001, children: 1 }).credit, 2100);
  close(c({ status: "mfj", magi: 400000, children: 1 }).credit, 2200);
  close(c({ status: "mfj", magi: 400001, children: 1 }).credit, 2150);
});

test("フェーズアウト終端：1人 MAGI 242,999→50、243,000→50（ちょうど1,000の倍数は切り上げない）、243,001→0、244,000→0（マイナスにならない）", () => {
  close(c({ status: "single", magi: 242999, children: 1 }).credit, 50);
  close(c({ status: "single", magi: 243000, children: 1 }).credit, 50);
  close(c({ status: "single", magi: 243001, children: 1 }).credit, 0);
  close(c({ status: "single", magi: 244000, children: 1 }).credit, 0);
});

test("本文の例：MFJ 410,000、子2＋その他1、税3,000 → 控除4,400、税に3,000、還付1,400", () => {
  const r = c({ status: "mfj", magi: 410000, children: 2, others: 1, earned: 100000, tax: 3000 });
  close(r.maxCredit, 4900); close(r.reduction, 500); close(r.credit, 4400);
  close(r.nonrefundable, 3000); close(r.refundable, 1400);
});

test("還付分：稼得10,000・子1・税未入力 → min(2,200, 1,700, 15%×7,500=1,125)=1,125", () => {
  close(c({ status: "single", magi: 20000, children: 1, earned: 10000 }).refundable, 1125);
});

test("稼得 2,500 以下は0、2,501 は0.15、子3・稼得十分 → 上限 5,100", () => {
  close(c({ status: "single", magi: 20000, children: 1, earned: 2500 }).refundable, 0);
  close(c({ status: "single", magi: 20000, children: 1, earned: 2501 }).refundable, 0.15);
  const r = c({ status: "single", magi: 50000, children: 3, earned: 100000 });
  close(r.credit, 6600); close(r.refundable, 5100);
});

test("その他の扶養のみ：2人 → 1,000、還付0。税が十分なら還付0", () => {
  const r = c({ status: "single", magi: 90000, children: 0, others: 2, earned: 50000 });
  close(r.credit, 1000); close(r.refundable, 0);
  const t = c({ status: "single", magi: 50000, children: 3, earned: 100000, tax: 10000 });
  close(t.nonrefundable, 6600); close(t.refundable, 0);
});

test("無効入力・0", () => {
  assert.equal(c({ magi: "" }).valid, false);
  assert.equal(c({ magi: 1000, children: 1.5 }).valid, false);
  assert.equal(c({ magi: 1000, children: -1 }).valid, false);
  assert.equal(c({ magi: 1000, earned: -5 }).valid, false);
  assert.equal(c({ magi: 1000, children: 0, others: 0 }).credit, 0);
  assert.equal(c({ magi: 1000, children: 51 }).valid, false);
});

test("2027：Rev. Proc. 2026-35 sec 3.05（2,300・還付上限1,800）", () => {
  const r = c({ year: 2027, status: "single", magi: 90000, children: 2, earned: 80000 });
  close(r.credit, 4600); close(r.refundable, 3600); assert.equal(r.actcMax, 1800);
  assert.equal(c({ status: "single", magi: 90000, children: 1 }).year, 2026);
});

test("使える額：税0・勤労0→0、勤労10,000→1,125、税が十分なら満額、税が空欄なら null", () => {
  const u = (o) => c({ status: "single", magi: 0, children: 2, others: 0, ...o }).usable;
  assert.equal(u({ earned: 0, tax: 0 }), 0);
  assert.equal(u({ earned: 10000, tax: 0 }), 1125);
  assert.equal(u({ earned: 80000, tax: 0 }), 3400);
  assert.equal(u({ earned: 80000, tax: 9000 }), 4400);
  assert.equal(u({ earned: 80000, tax: "" }), null);
});
