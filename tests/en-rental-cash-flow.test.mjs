import test from "node:test";
import assert from "node:assert/strict";
import { monthlyPayment, rentalCashFlow, toAnnual } from "../src/en/tools/rental-cash-flow/calc.js";

const close = (a, b, eps = 0.01) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const base = { rent: 2000, vacancyPct: 5, mgmtPct: 0, taxYear: 3000, insuranceYear: 1200, hoaYear: 0, repairsYear: 1500, price: 300000, down: 60000, closing: 6000, ratePct: 6.5, years: 30 };

// 独立実装：残高をシミュレートして、最終月で残高0になる月返済を二分法で探す
function bisectPayment(L, annualPct, n) {
  const i = annualPct / 1200;
  let lo = 0, hi = L * 2;
  for (let k = 0; k < 200; k++) {
    const mid = (lo + hi) / 2;
    let bal = L;
    for (let m = 0; m < n; m++) bal = bal * (1 + i) - mid;
    if (bal > 0) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

test("本文の例：NOI 17,100、返済 約1,516.96/月、年 -1,103.5、cap 5.7%", () => {
  const r = rentalCashFlow(base);
  assert.equal(r.collected, 22800);
  assert.equal(r.opex, 5700);
  assert.equal(r.noi, 17100);
  assert.equal(r.loan, 240000);
  close(r.payment, 1516.96, 0.005);
  close(r.cfYear, 17100 - 1516.96 * 12, 0.1);
  close(r.capRate, 0.057, 1e-9);
  close(r.cashOnCash, r.cfYear / 66000, 1e-9);
  close(r.dscr, 17100 / (r.payment * 12), 1e-9);
});

test("月返済：独立シミュレーションと一致（30年6.5%・15年4%・5年12%）", () => {
  for (const [L, rt, y] of [[240000, 6.5, 30], [100000, 4, 15], [50000, 12, 5]]) {
    close(monthlyPayment(L, rt, y), bisectPayment(L, rt, y * 12), 1e-4);
  }
});

test("金利0%：元本÷回数。ローンなし／期間0は返済0", () => {
  assert.equal(monthlyPayment(120000, 0, 10), 1000);
  assert.equal(monthlyPayment(0, 6, 30), 0);
  assert.equal(monthlyPayment(100000, 6, 0), 0);
});

test("空欄の既定：家賃のみ。経費0、ローン0、cap・CoC・DSCR は null", () => {
  const r = rentalCashFlow({ rent: 1000 });
  assert.equal(r.valid, true);
  assert.equal(r.noi, 12000);
  assert.equal(r.payment, 0);
  assert.equal(r.cfYear, 12000);
  assert.equal(r.capRate, null);
  assert.equal(r.cashOnCash, null);
  assert.equal(r.dscr, null);
});

test("現金購入（ローン欄 0）：CoC = NOI / (価格+諸費用)、DSCR null", () => {
  const r = rentalCashFlow({ ...base, loan: 0 });
  assert.equal(r.payment, 0);
  assert.equal(r.cfYear, 17100);
  assert.equal(r.cashInvested, 306000); assert.equal(r.allCash, true);
  close(r.cashOnCash, 17100 / 306000, 1e-12); // 5.59%
  assert.equal(r.dscr, null);
});

test("ローン欄が空欄なら 価格-頭金。頭金>価格は警告でローン0", () => {
  assert.equal(rentalCashFlow({ ...base, loan: "" }).loan, 240000);
  const r = rentalCashFlow({ ...base, down: 400000 });
  assert.equal(r.loan, 0);
  assert.ok(r.warnings.length >= 1);
});

test("空売率と管理費：管理費は回収家賃にかかる（家賃1000、空室10%、管理10%）", () => {
  const r = rentalCashFlow({ rent: 1000, vacancyPct: 10, mgmtPct: 10 });
  assert.equal(r.vacancy, 1200);
  assert.equal(r.collected, 10800);
  close(r.mgmt, 1080, 1e-9);
  close(r.noi, 9720, 1e-9);
});

test("月額→年額、無効入力", () => {
  assert.equal(toAnnual(100, "month"), 1200);
  assert.equal(toAnnual(100, "year"), 100);
  assert.equal(rentalCashFlow({ rent: 0 }).valid, false);
  assert.equal(rentalCashFlow({ rent: "" }).valid, false);
  assert.equal(rentalCashFlow({ rent: 1000, vacancyPct: 101 }).valid, false);
  assert.equal(rentalCashFlow({ rent: 1000, taxYear: -1 }).valid, false);
  assert.equal(rentalCashFlow({ rent: 1000, vacancyPct: 100 }).noi, 0);
});

test("ローンありで期間空欄：警告（返済0のまま）", () => {
  const r = rentalCashFlow({ rent: 2000, price: 300000, down: 60000, ratePct: 6 });
  assert.equal(r.payment, 0);
  assert.ok(r.warnings.some((w) => /term/i.test(w)));
});

test("極端値：家賃100万・価格1億 でも有限値", () => {
  const r = rentalCashFlow({ rent: 1e6, price: 1e8, down: 2e7, ratePct: 7, years: 30, taxYear: 1e6 });
  assert.ok(Number.isFinite(r.cfYear) && Number.isFinite(r.dscr));
});

test("修正後：ローンがあるのに金利が空欄なら無効", () => {
  assert.equal(rentalCashFlow({ rent: 2000, price: 300000, down: 60000, years: 30, ratePct: "" }).valid, false);
  assert.equal(rentalCashFlow({ rent: 2000, price: 300000, down: 60000, years: 30, ratePct: 0 }).valid, true);
});
