import test from "node:test";
import assert from "node:assert/strict";
import { estimate, basicDeductionTax, basicDeductionResident, socialInsurance, incomeTaxWithReconstruction, DEPENDENT } from "../src/tools/shotokuzei/calc.js";

// 根拠：国税庁 No.1199（基礎控除）/ 1410（給与所得控除）/ 1180（扶養控除）/ 2260（速算表・復興特別所得税）、総務省 個人住民税。手計算は検証担当が独立に作成。

test("基礎控除（所得税・令和8年分）：区分の境界", () => {
  const c = [[0, 1040000], [4890000, 1040000], [4890001, 670000], [6550000, 670000], [6550001, 620000], [23500000, 620000],
    [23500001, 480000], [24000000, 480000], [24000001, 320000], [24500000, 320000], [24500001, 160000], [25000000, 160000], [25000001, 0]];
  for (const [t, d] of c) assert.equal(basicDeductionTax(t), d, `合計所得 ${t}`);
});

test("基礎控除（住民税）：43万円、2,400万円超で減る", () => {
  const c = [[0, 430000], [24000000, 430000], [24000001, 290000], [24500000, 290000], [24500001, 150000], [25000000, 150000], [25000001, 0]];
  for (const [t, d] of c) assert.equal(basicDeductionResident(t), d, `合計所得 ${t}`);
});

test("扶養控除の額：所得税 38/63/58/48万、住民税 33/45/45/38万", () => {
  assert.deepEqual([DEPENDENT.general.tax, DEPENDENT.specific.tax, DEPENDENT.elderCohab.tax, DEPENDENT.elder.tax], [380000, 630000, 580000, 480000]);
  assert.deepEqual([DEPENDENT.general.res, DEPENDENT.specific.res, DEPENDENT.elderCohab.res, DEPENDENT.elder.res], [330000, 450000, 450000, 380000]);
});

test("復興特別所得税：基準所得税額×2.1%（円未満切り捨て）", () => {
  assert.equal(incomeTaxWithReconstruction(1770000), 90358); // 88,500 + 1,858.5→1,858
  assert.equal(incomeTaxWithReconstruction(0), 0);
  assert.equal(incomeTaxWithReconstruction(5930000), 774428); // 758,500 + 15,928.5→15,928
});

test("年収500万円・社保空欄（目安15%）・扶養なし：本文の例", () => {
  const r = estimate({ revenue: 5000000 });
  assert.equal(r.valid, true);
  assert.equal(r.salaryDeduction, 1440000);
  assert.equal(r.income, 3560000);
  assert.equal(r.social, 750000);
  assert.equal(r.socialIsEstimate, true);
  assert.equal(r.taxable, 1770000);
  assert.equal(r.pct, 5);
  assert.equal(r.tax, 90358);
  assert.equal(r.residentTaxable, 2380000);
  assert.equal(r.adjust, 2500);
  assert.equal(r.shotokuwari, 235500);
  assert.equal(r.residentTotal, 240500);
  assert.equal(r.totalBurden, 330858);
  assert.equal(r.takeHome, 3919142); // 5,000,000 − 750,000 − 330,858
});

test("年収1,000万円・社保空欄：税率20%帯、調整控除は下限5万円×5%", () => {
  const r = estimate({ revenue: 10000000 });
  // 給与所得 805万、社保150万、基礎62万 → 593万。5,930,000×20%−427,500=758,500。
  assert.equal(r.income, 8050000);
  assert.equal(r.basicTax, 620000);
  assert.equal(r.taxable, 5930000);
  assert.equal(r.pct, 20);
  assert.equal(r.tax, 774428);
  assert.equal(r.residentTaxable, 6120000);
  assert.equal(r.adjust, 2500);
  assert.equal(r.shotokuwari, 609500);
  assert.equal(r.residentTotal, 614500);
});

test("特定扶養1人：所得税 63万円控除、調整控除は人的控除差（18万＋5万）×5%", () => {
  const r = estimate({ revenue: 5000000, specific: 1 });
  assert.equal(r.taxable, 1140000); // 356万−75万−104万−63万
  assert.equal(r.tax, 58197); // 57,000 + 1,197
  assert.equal(r.residentTaxable, 1930000); // 356万−75万−43万−45万
  assert.equal(r.adjust, 11500); // 23万×5%
  assert.equal(r.shotokuwari, 181500);
  assert.equal(r.residentTotal, 186500);
});

test("調整控除の境界：課税所得200万円超は（人的控除差−超過額）、下限5万円", () => {
  // 特定1人（差23万）、住民税の課税所得を 210万円にする：その他控除 58万円
  const r = estimate({ revenue: 5000000, social: 0, specific: 1, otherTax: 580000 });
  assert.equal(r.residentTaxable, 2100000);
  assert.equal(r.adjust, 6500); // (23万−10万)×5%
  assert.equal(r.shotokuwari, 203500);
  assert.equal(r.residentTotal, 208500);
  assert.equal(r.taxable, 1310000);
  assert.equal(r.tax, 66875); // 65,500 + 1,375
});

test("低所得：年収150万円は所得税0、住民税は小さな額（均等割は簡易に加算）", () => {
  const r = estimate({ revenue: 1500000 });
  assert.equal(r.income, 760000);
  assert.equal(r.social, 225000);
  assert.equal(r.tax, 0);
  assert.equal(r.residentTaxable, 105000);
  assert.equal(r.shotokuwari, 8000); // 10,500−2,500
  assert.equal(r.residentTotal, 13000);
});

test("0・空欄・不正入力", () => {
  const z = estimate({ revenue: 0 });
  assert.equal(z.valid, true);
  assert.equal(z.tax, 0);
  assert.equal(z.residentTotal, 0);
  assert.equal(z.takeHome, 0);
  assert.equal(estimate({}).valid, false);
  assert.equal(estimate({ revenue: "" }).valid, false);
  assert.equal(estimate({ revenue: -1 }).valid, false);
  assert.equal(estimate({ revenue: 5000000, social: -1 }).valid, false);
  assert.equal(estimate({ revenue: 5000000, general: "x" }).valid, false);
});

test("社会保険料：入力があれば優先、空欄は年収×15%（切り捨て）", () => {
  assert.equal(socialInsurance(5000000, ""), 750000);
  assert.equal(socialInsurance(1234567, ""), 185185);
  assert.equal(socialInsurance(5000000, 600000), 600000);
  const r = estimate({ revenue: 5000000, social: 600000 });
  assert.equal(r.socialIsEstimate, false);
  assert.equal(r.taxable, 1920000); // 356万−60万−104万
  assert.equal(r.tax, 98016); // 96,000 + 2,016
});

test("極端な値：年収3億円（基礎控除0、調整控除なし、税率45%）", () => {
  const r = estimate({ revenue: 300000000, social: 0 });
  assert.equal(r.income, 298050000);
  assert.equal(r.basicTax, 0);
  assert.equal(r.pct, 45);
  assert.equal(r.taxable, 298050000);
  assert.equal(r.taxBase, 298050000 * 0.45 - 4796000); // 129,326,500
  assert.equal(r.adjust, 0);
  assert.equal(r.residentTaxable, 298050000);
});
