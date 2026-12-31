import test from "node:test";
import assert from "node:assert/strict";
import { retirement, catchUpFor, iraDeductionShare, DEFERRAL, CATCH_UP, SUPER_CATCH_UP, IRA, IRA_CATCH_UP, ROTH_RANGE, rothLimit, BY_YEAR } from "../src/en/tools/retirement-contribution/calc.js";

const close = (a, b, eps = 0.005) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("定数：IRS 2026（24,500 / 8,000 / 11,250 / 7,500 / 1,100）", () => {
  assert.equal(DEFERRAL, 24500); assert.equal(CATCH_UP, 8000); assert.equal(SUPER_CATCH_UP, 11250);
  assert.equal(IRA, 7500); assert.equal(IRA_CATCH_UP, 1100);
});

test("catch-up 年齢境界：49→0、50→8,000、59→8,000、60〜63→11,250、64→8,000", () => {
  assert.deepEqual([49, 50, 59, 60, 63, 64].map(catchUpFor), [0, 8000, 8000, 11250, 11250, 8000]);
});

test("本文の例：61歳、Traditional 401k 30,000、IRA 5,000、single、MAGI 60,000、22%", () => {
  const r = retirement({ age: 61, c401: 30000, type401: "traditional", cIra: 5000, typeIra: "traditional", rate: 22, status: "single", covered: true, magi: 60000 });
  assert.equal(r.limit401, 35750); assert.equal(r.iraLimit, 8600);
  close(r.save401, 6600); close(r.saveIra, 1100); close(r.saveTotal, 7700);
  assert.equal(r.remaining401, 5750); assert.equal(r.remainingIra, 3600);
});

test("45歳：401k 30,000 → 上限24,500、超過5,500、節税は上限分のみ", () => {
  const r = retirement({ age: 45, c401: 30000, rate: 22 });
  assert.equal(r.limit401, 24500); assert.equal(r.over401, 5500); close(r.save401, 5390); assert.equal(r.iraLimit, 7500);
});

test("Roth catch-up：55歳、30,000、前年賃金200,000 → 5,500 が Roth 強制、節税は24,500分のみ。ちょうど150,000は対象外", () => {
  const r = retirement({ age: 55, c401: 30000, rate: 22, priorWages: 200000 });
  assert.equal(r.rothCatchRule, true); assert.equal(r.forcedRoth, 5500); close(r.save401, 5390);
  assert.equal(retirement({ age: 55, c401: 30000, priorWages: 150000 }).rothCatchRule, false);
  assert.equal(retirement({ age: 45, c401: 30000, priorWages: 500000 }).rothCatchRule, false);
});

test("Roth 401k 選択 → 節税0", () => {
  assert.equal(retirement({ age: 30, c401: 10000, type401: "roth", rate: 24 }).save401, 0);
});

test("Roth IRA 範囲（IRS：single/HOH 153,000-168,000、MFJ 242,000-252,000、MFS 0-10,000）", () => {
  assert.deepEqual(ROTH_RANGE, { single: [153000, 168000], hoh: [153000, 168000], mfj: [242000, 252000], mfs: [0, 10000] });
  const z = (status, magi) => retirement({ age: 40, typeIra: "roth", cIra: 1000, status, magi }).rothZone;
  assert.equal(z("single", 153000), "full"); assert.equal(z("single", 160000), "partial"); assert.equal(z("hoh", 168000), "none");
  assert.equal(z("mfj", 252000), "none"); assert.equal(z("mfs", 5000), "partial");
});

test("Traditional IRA 控除範囲（IRS 2026）：single 81-91k、MFJ 129-149k、配偶者のみ加入 242-252k、MFS 0-10k。線形", () => {
  const s = (o) => iraDeductionShare(o);
  assert.equal(s({ status: "single", covered: true, magi: 81000 }).share, 1);
  close(s({ status: "single", covered: true, magi: 86000 }).share, 0.5);
  assert.equal(s({ status: "single", covered: true, magi: 91000 }).share, 0);
  close(s({ status: "mfj", covered: true, magi: 139000 }).share, 0.5);
  close(s({ status: "mfj", covered: false, spouseCovered: true, magi: 247000 }).share, 0.5);
  close(s({ status: "mfs", covered: true, magi: 2500 }).share, 0.75);
  assert.equal(s({ status: "single", covered: false, magi: 999999 }).share, 1);
  assert.equal(s({ status: "single", covered: true }).known, false);
});

test("不正値：年齢空欄・13歳・負の拠出 → invalid", () => {
  assert.equal(retirement({}).valid, false);
  assert.equal(retirement({ age: 13 }).valid, false);
  assert.equal(retirement({ age: 40, c401: -1 }).valid, false);
  assert.equal(retirement({ age: 40, rate: 120 }).valid, false);
});

// 2026-12-06 修正済み（HOH の範囲、Worksheet 1-2）
test("HOH は single と同じ 81,000-91,000（Pub 590-A）", () => {
  const s = iraDeductionShare({ status: "hoh", covered: true, magi: 86000 });
  close(s.share, 0.5);
});
test("Pub 590-A Worksheet 1-2：控除上限=7,500x(91,000-MAGI)/10,000 を $10 切り上げ（最低$200）し、拠出額との小さい方", () => {
  // 拠出 5,000、MAGI 86,000：上限 3,750 → 控除 3,750（ツールは 2,500）
  const r = retirement({ age: 40, cIra: 5000, typeIra: "traditional", rate: 100, status: "single", covered: true, magi: 86000 });
  close(r.iraDeductible, 3750);
});

test("Roth IRA の上限（Pub 590-A Worksheet 2-2）：45歳 Single 167,000→510、最低200、168,000以上→0", () => {
  const r = (magi, o = {}) => retirement({ age: 45, typeIra: "roth", cIra: 7500, status: "single", magi, ...o });
  const a = r(167000);
  assert.equal(a.iraLimit, 510); assert.equal(a.limit401 + a.iraLimit, 25010); assert.equal(a.overIra, 6990); assert.equal(a.remainingIra, 0);
  assert.equal(r(153000).iraLimit, 7500); assert.equal(r("").iraLimit, 7500);
  assert.equal(r(167990).iraLimit, 200); assert.equal(r(168000).iraLimit, 0); assert.equal(r(168000).overIra, 7500);
  assert.equal(r(167000, { typeIra: "traditional" }).iraLimit, 7500);
  // 同じ紙の例（2025年：上限7,000、150,000 から 15,000 の幅で 1,000 超）と同じ手順：7,000 x (1 - 0.067) = 6,531 → 6,540
  assert.equal(rothLimit(7000, "single", 154000), 6540);
});

test("2027：Notice 2026-66 の値（25,500 / 8,500 / 11,750 / 7,500 / 1,100、Roth 追加の賃金 155,000、縮小帯）", () => {
  const f = BY_YEAR[2027];
  assert.deepEqual([f.deferral, f.catchUp, f.superCatchUp, f.ira, f.iraCatchUp, f.rothWages], [25500, 8500, 11750, 7500, 1100, 155000]);
  assert.deepEqual(f.iraDeduction.covered, { single: [83000, 93000], hoh: [83000, 93000], mfj: [133000, 153000], mfs: [0, 10000] });
  assert.deepEqual(f.iraDeduction.spouseCoveredOnly, { mfj: [250000, 260000], mfs: [0, 10000] });
  assert.deepEqual(f.rothRange, { single: [158000, 173000], hoh: [158000, 173000], mfj: [250000, 260000], mfs: [0, 10000] });
  assert.deepEqual([49, 50, 59, 60, 63, 64].map((a) => catchUpFor(a, 2027)), [0, 8500, 8500, 11750, 11750, 8500]);
});

test("同じ入力で 2026 と 2027 の答えが変わる", () => {
  // 61歳・401k 30,000・IRA 5,000・MAGI 60,000：上限 35,750+8,600=44,350 → 37,250+8,600=45,850
  const a = { age: 61, c401: 30000, cIra: 5000, rate: 22, covered: true, magi: 60000 };
  const total = (r) => r.limit401 + r.iraLimit;
  assert.equal(total(retirement(a)), 44350);
  assert.equal(total(retirement({ ...a, year: 2026 })), 44350);
  const n = retirement({ ...a, year: "2027" });
  assert.equal(n.year, 2027); assert.equal(total(n), 45850); assert.equal(n.remaining401, 7250); close(n.saveTotal, 7700);
  // 45歳・IRA 7,500・単身・MAGI 88,000：2026 は 7,500x3,000/10,000=2,250、2027 は 7,500x5,000/10,000=3,750
  const d = { age: 45, cIra: 7500, rate: 22, covered: true, magi: 88000 };
  close(retirement(d).iraDeductible, 2250); close(retirement({ ...d, year: 2027 }).iraDeductible, 3750);
  // 配偶者だけ加入・合算・MAGI 255,000：2026 は 0、2027 は 7,500x5,000/10,000=3,750
  const s = { age: 45, cIra: 7500, rate: 24, status: "mfj", covered: false, spouseCovered: true, magi: 255000 };
  assert.equal(retirement(s).iraDeductible, 0); close(retirement({ ...s, year: 2027 }).iraDeductible, 3750);
  // Roth IRA・単身・MAGI 167,000：2026 は 510、2027 は 7,500x(1-0.6)=3,000
  const r = { age: 45, typeIra: "roth", magi: 167000 };
  assert.equal(retirement(r).iraLimit, 510); assert.equal(retirement({ ...r, year: 2027 }).iraLimit, 3000);
  // 前年の賃金 152,000：2026 は対象、2027 は 155,000 以下で対象外。155,000 ちょうども対象外
  const w = { age: 55, c401: 30000, rate: 22, priorWages: 152000 };
  assert.equal(retirement(w).rothCatchRule, true); assert.equal(retirement({ ...w, year: 2027 }).rothCatchRule, false);
  assert.equal(retirement({ ...w, year: 2027, priorWages: 155000 }).rothCatchRule, false);
  const h = retirement({ ...w, year: 2027, priorWages: 155001 });
  assert.equal(h.forcedRoth, 4500); close(h.save401, 5610); // 25,500x22%
});

test("夫婦別で1年を通して別居の人は Single を選ぶ（Pub. 590-A）：Roth 7,500、節税 1,650。夫婦別のままなら 0", () => {
  const p = { age: 45, cIra: 7500, rate: 22, covered: true, magi: 60000 };
  assert.equal(retirement({ ...p, status: "single", typeIra: "roth" }).iraLimit, 7500);
  close(retirement({ ...p, status: "single", typeIra: "traditional" }).saveIra, 1650);
  assert.equal(retirement({ ...p, status: "mfs", typeIra: "roth" }).iraLimit, 0);
  close(retirement({ ...p, status: "mfs", typeIra: "traditional" }).saveIra, 0);
});
