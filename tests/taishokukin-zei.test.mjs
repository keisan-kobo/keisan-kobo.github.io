import test from "node:test";
import assert from "node:assert/strict";
import { serviceYears, retirementDeduction, incomeTax, retirementTax } from "../src/tools/taishokukin-zei/calc.js";

// 根拠：国税庁 タックスアンサー No.1420 / 2260、総務省（退職所得の住民税）。手計算の値。

test("勤続年数：1年未満の端数は切り上げ、最低1年", () => {
  assert.equal(serviceYears(0, 0), 1);
  assert.equal(serviceYears(0, 1), 1);
  assert.equal(serviceYears(10, 2), 11);
  assert.equal(serviceYears(10, 0), 10);
  assert.equal(serviceYears(30, 11), 31);
});

test("退職所得控除額：20年以下は40万円×年（最低80万円）、20年超は800万円+70万円×(年-20)", () => {
  assert.equal(retirementDeduction(1), 800000);
  assert.equal(retirementDeduction(2), 800000);
  assert.equal(retirementDeduction(3), 1200000);
  assert.equal(retirementDeduction(19), 7600000);
  assert.equal(retirementDeduction(20), 8000000);
  assert.equal(retirementDeduction(21), 8700000);
  assert.equal(retirementDeduction(30), 15000000);
  assert.equal(retirementDeduction(10, true), 5000000); // 障害者 +100万円
});

test("本文の例：2,000万円・勤続30年 → 所得税 155,702、住民税 250,000", () => {
  const r = retirementTax({ payment: 20000000, years: 30 });
  assert.equal(r.deduction, 15000000);
  assert.equal(r.diff, 5000000);
  assert.equal(r.taxable, 2500000);
  assert.equal(r.baseTax, 152500);
  assert.equal(r.recon, 3202); // 3,202.5 を切り捨て
  assert.equal(r.incomeTax, 155702);
  assert.equal(r.city, 150000);
  assert.equal(r.pref, 100000);
  assert.equal(r.totalTax, 405702);
  assert.equal(r.net, 19594298);
  assert.equal(r.noFormWithholding, 4084000); // 20.42%
});

test("控除内なら税0／控除を1円超える場合", () => {
  assert.equal(retirementTax({ payment: 800000, years: 1 }).zeroTax, true);
  assert.equal(retirementTax({ payment: 800000, years: 1 }).totalTax, 0);
  const r = retirementTax({ payment: 900000, years: 1 }); // 差 10万→1/2で5万
  assert.equal(r.taxable, 50000);
  assert.equal(r.baseTax, 2500);
  assert.equal(r.recon, 52);
  assert.equal(r.incomeTax, 2552);
  assert.equal(r.city, 3000);
  assert.equal(r.pref, 2000);
  assert.equal(retirementTax({ payment: 803999, years: 1 }).taxable, 1000); // 千円未満切り捨て（1,999→1,000）
  assert.equal(retirementTax({ payment: 801999, years: 1 }).taxable, 0); // 999→0
});

test("住民税：百円未満切り捨て（課税退職所得 1,234,000 円）", () => {
  const r = retirementTax({ payment: 6468000, years: 10 }); // 控除400万、差2,468,000、1/2で1,234,000
  assert.equal(r.taxable, 1234000);
  assert.equal(r.baseTax, 61700);
  assert.equal(r.recon, 1295); // 1,295.7 切り捨て
  assert.equal(r.city, 74000); // 74,040
  assert.equal(r.pref, 49300); // 49,360
});

test("障害者になったことによる退職：+100万円", () => {
  const r = retirementTax({ payment: 10000000, years: 10, disability: true });
  assert.equal(r.deduction, 5000000);
  assert.equal(r.taxable, 2500000);
});

test("短期退職手当等（従業員・5年以下）：差額のうち300万円超は2分の1なし", () => {
  const r = retirementTax({ payment: 6000000, years: 3 }); // 控除120万、差480万 → 150万+180万=330万
  assert.equal(r.kind, "short");
  assert.equal(r.income, 3300000);
  assert.equal(r.baseTax, 232500);
  assert.equal(r.recon, 4882);
  assert.equal(r.incomeTax, 237382);
  assert.equal(r.city, 198000);
  assert.equal(r.pref, 132000);
  const s = retirementTax({ payment: 3000000, years: 3 }); // 差180万 ≦ 300万 → 90万
  assert.equal(s.income, 900000);
  const b = retirementTax({ payment: 4200000, years: 3 }); // 差300万ちょうど → 150万
  assert.equal(b.income, 1500000);
  assert.equal(retirementTax({ payment: 6000000, years: 6 }).kind, "normal"); // 6年は通常
});

test("特定役員退職手当等（役員等5年以下）：2分の1なし", () => {
  const r = retirementTax({ payment: 6000000, years: 3, role: "officer" });
  assert.equal(r.kind, "officer");
  assert.equal(r.income, 4800000);
  assert.equal(r.baseTax, 532500);
  assert.equal(r.recon, 11182);
  assert.equal(r.incomeTax, 543682);
  assert.equal(r.city, 288000);
  assert.equal(r.pref, 192000);
  assert.equal(retirementTax({ payment: 6000000, years: 6, role: "officer" }).kind, "normal");
});

test("速算表：境界", () => {
  assert.equal(incomeTax(1950000), 97500);
  assert.equal(incomeTax(3300000), 232500);
  assert.equal(incomeTax(40000000), 13204000);
});

test("極端な値と入力エラー", () => {
  const r = retirementTax({ payment: 1000000000, years: 40 }); // 10億円・40年：控除2,200万
  assert.equal(r.deduction, 22000000);
  assert.equal(r.taxable, 489000000);
  assert.equal(r.baseTax, 489000000 * 0.45 - 4796000);
  assert.equal(retirementTax({ payment: "", years: 5 }).valid, false);
  assert.equal(retirementTax({ payment: 100, years: "" }).valid, false);
  assert.equal(retirementTax({ payment: 100, years: 5, months: 12 }).valid, false);
  assert.equal(retirementTax({ payment: -1, years: 5 }).valid, false);
  assert.equal(retirementTax({ payment: 0, years: 5 }).totalTax, 0);
});
