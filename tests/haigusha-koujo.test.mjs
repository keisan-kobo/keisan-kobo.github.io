import test from "node:test";
import assert from "node:assert/strict";
import { deduction, toIncome, estimateSpouse, taxSaving, selfBand } from "../src/tools/haigusha-koujo/calc.js";

// 根拠：国税庁 No.1191（配偶者控除）・No.1195（配偶者特別控除）令和8年分の表。期待値は検証担当が国税庁ページの表から独立に転記。

// [配偶者所得の代表値(各区分の上端)、本人900万以下, 950万以下, 1,000万以下]（万円）
const TABLE = [
  [95, 38, 26, 13], [100, 36, 24, 12], [105, 31, 21, 11], [110, 26, 18, 9], [115, 21, 14, 7],
  [120, 16, 11, 6], [125, 11, 8, 4], [130, 6, 4, 2], [133, 3, 2, 1],
];
const SELF = [8000000, 9000000, 9000001, 9500000, 9500001, 10000000]; // 区分0,0,1,1,2,2
const BAND = [0, 0, 1, 1, 2, 2];

test("配偶者特別控除：全セル（上端と下端+1円）が国税庁の表と一致", () => {
  let prevTop = 620000;
  for (const [top, a, b, c] of TABLE) {
    const exp = [a, b, c].map((x) => x * 10000);
    for (const sp of [top * 10000, prevTop + 1]) {
      SELF.forEach((s, i) => {
        const r = deduction(s, sp);
        assert.equal(r.kind, "tokubetsu");
        assert.equal(r.tax, exp[BAND[i]], `本人${s} 配偶者${sp}`);
      });
    }
    prevTop = top * 10000;
  }
});

test("配偶者控除（一般・老人）の全セル", () => {
  const g = [380000, 260000, 130000];
  const e = [480000, 320000, 160000];
  SELF.forEach((s, i) => {
    for (const sp of [0, 1, 620000]) {
      assert.deepEqual([deduction(s, sp, false).kind, deduction(s, sp, false).tax], ["koujo", g[BAND[i]]]);
      assert.deepEqual([deduction(s, sp, true).kind, deduction(s, sp, true).tax], ["koujo", e[BAND[i]]]);
    }
  });
});

test("境界：配偶者62万円/62万円超、133万円/133万円超、本人1,000万円/1,000万円超", () => {
  assert.equal(deduction(5000000, 620000).kind, "koujo");
  assert.equal(deduction(5000000, 620001).kind, "tokubetsu");
  assert.equal(deduction(5000000, 620001, true).tax, 380000); // 特別控除は年齢で変わらない
  assert.equal(deduction(5000000, 1330000).tax, 30000);
  assert.deepEqual([deduction(5000000, 1330001).kind, deduction(5000000, 1330001).tax], ["none", 0]);
  assert.equal(deduction(10000000, 0).tax, 130000);
  assert.deepEqual([deduction(10000001, 0).kind, deduction(10000001, 0).reason], ["none", "self"]);
  assert.deepEqual([selfBand(9000000), selfBand(9000001), selfBand(9500000), selfBand(9500001), selfBand(10000000), selfBand(10000001)], [0, 1, 1, 2, 2, -1]);
});

test("給与収入→合計所得：令和8年分 収入220万円以下は控除74万円（136万円＝62万円）", () => {
  assert.equal(toIncome("revenue", 1360000).income, 620000);
  assert.equal(toIncome("revenue", 1360001).income, 620001);
  assert.equal(toIncome("revenue", 1300000).income, 560000);
  assert.equal(toIncome("revenue", 2070000).income, 1330000); // 207万-74万
  assert.equal(toIncome("income", 560000.9).income, 560000);
  const a = estimateSpouse({ selfBasis: "income", self: 5000000, spouseBasis: "revenue", spouse: 1360000 });
  const b = estimateSpouse({ selfBasis: "income", self: 5000000, spouseBasis: "revenue", spouse: 1360001 });
  assert.equal(a.kind, "koujo");
  assert.equal(b.kind, "tokubetsu");
  assert.equal(b.tax, 380000);
  assert.equal(estimateSpouse({ selfBasis: "income", self: 5000000, spouseBasis: "revenue", spouse: 2070001 }).kind, "none");
});

test("節税額：本文の例（年収500万・配偶者130万）= 380,000×5%×1.021 ≒ 19,399", () => {
  const r = estimateSpouse({ selfBasis: "revenue", self: 5000000, spouseBasis: "revenue", spouse: 1300000 });
  assert.equal(r.kind, "koujo");
  assert.equal(r.tax, 380000);
  assert.equal(r.taxable, 1770000);
  assert.equal(r.saving.incomeTaxSaving, 19399); // 90,358 - 70,959
  assert.equal(r.saving.residentSaving, 0); // 住民税は扱わない
});

test("節税額：課税所得を直接入力（税率10%）と、税率の境界をまたぐ場合", () => {
  assert.equal(taxSaving(3000000, 380000, 0).incomeTaxSaving, 38798); // 38,000×1.021
  assert.equal(taxSaving(2000000, 380000, 0).incomeTaxSaving, 21951); // 104,652 - 82,701
  assert.equal(taxSaving(0, 380000, 0).incomeTaxSaving, 0);
  assert.equal(taxSaving(300000, 380000, 0).incomeTaxSaving, 15000 + 315); // 300,000×5%=15,000 → 0 / 1.021 → 15,315
  const r = estimateSpouse({ selfBasis: "income", self: 5000000, spouseBasis: "income", spouse: 0, taxable: 3000000 });
  assert.equal(r.saving.incomeTaxSaving, 38798);
  assert.equal(r.taxableIsEstimate, false);
});

test("0・空欄・負・非数", () => {
  assert.equal(toIncome("income", "").valid, false);
  assert.equal(toIncome("income", -1).valid, false);
  assert.equal(toIncome("revenue", "abc").valid, false);
  assert.equal(toIncome("revenue", 0).income, 0);
  assert.equal(estimateSpouse({ selfBasis: "income", self: "", spouseBasis: "income", spouse: 0 }).valid, false);
  assert.equal(estimateSpouse({ selfBasis: "income", self: 0, spouseBasis: "income", spouse: 0 }).tax, 380000);
  assert.equal(estimateSpouse({ selfBasis: "income", self: 1, spouseBasis: "income", spouse: 0, taxable: -5 }).valid, false);
  const n = estimateSpouse({ selfBasis: "income", self: 5000000, spouseBasis: "income", spouse: 0 });
  assert.equal(n.saving, null); // 課税所得なし → 節税額は出さない
});

test("極端な値：本人の年収3億円・配偶者0", () => {
  const r = estimateSpouse({ selfBasis: "revenue", self: 300000000, spouseBasis: "income", spouse: 0 });
  assert.equal(r.kind, "none");
  assert.equal(r.tax, 0);
});
