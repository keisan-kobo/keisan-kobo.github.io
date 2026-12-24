import test from "node:test";
import assert from "node:assert/strict";
import { quarterlyPlan, DUE_DATES, MIN_OWED, AGI_LIMIT, AGI_LIMIT_MFS } from "../src/en/tools/quarterly-estimated-tax/calc.js";

const close = (a, b, eps = 0.005) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("定数：Pub 505 (2026) の値", () => {
  assert.equal(MIN_OWED, 1000);
  assert.equal(AGI_LIMIT, 150000);
  assert.equal(AGI_LIMIT_MFS, 75000);
  assert.deepEqual(DUE_DATES.map((d) => d.due), ["April 15, 2026", "June 15, 2026", "September 15, 2026", "January 15, 2027"]);
});

test("本文の例：所得税12,000＋SE税(利益80,000)、前年税14,000・AGI 95,000 → 必要額14,000、1回3,500", () => {
  const r = quarterlyPlan({ incomeTax: 12000, seProfit: 80000, priorTax: 14000, priorAgi: 95000 });
  close(r.seAmount, 80000 * 0.9235 * 0.153); // 11,303.64
  close(r.currentTax, 12000 + 11303.64);
  close(r.currentSafe, (12000 + 11303.64) * 0.9);
  assert.equal(r.priorSafe, 14000);
  assert.equal(r.required, 14000);
  assert.equal(r.basisUsed, "prior");
  close(r.perPayment, 3500);
});

test("前年AGIの境界：150,000 ちょうどは100%、150,001 は110%", () => {
  const a = quarterlyPlan({ incomeTax: 100000, priorTax: 20000, priorAgi: 150000 });
  assert.equal(a.priorSafe, 20000);
  assert.equal(a.high, false);
  const b = quarterlyPlan({ incomeTax: 100000, priorTax: 20000, priorAgi: 150001 });
  close(b.priorSafe, 22000);
  assert.equal(b.high, true);
});

test("MFS の境界：75,000 は100%、75,001 は110%。MFSでなければ75,001でも100%", () => {
  assert.equal(quarterlyPlan({ incomeTax: 50000, priorTax: 10000, priorAgi: 75000, status: "mfs" }).priorSafe, 10000);
  close(quarterlyPlan({ incomeTax: 50000, priorTax: 10000, priorAgi: 75001, status: "mfs" }).priorSafe, 11000);
  assert.equal(quarterlyPlan({ incomeTax: 50000, priorTax: 10000, priorAgi: 75001 }).priorSafe, 10000);
});

test("前年なし：90% のみ。源泉2,000控除、1回1,750", () => {
  const r = quarterlyPlan({ incomeTax: 10000, withholding: 2000 });
  assert.equal(r.priorSafe, null);
  close(r.required, 9000);
  close(r.toPay, 7000);
  close(r.perPayment, 1750);
  close(r.fullPay, 8000);
  assert.equal(r.schedule.length, 4);
});

test("$1,000 基準：不足額 999 は不要、1,000 は必要（源泉は税から引く）", () => {
  const lo = quarterlyPlan({ incomeTax: 5000, withholding: 4001 });
  assert.equal(lo.owedAtFiling, 999);
  assert.equal(lo.notRequired, true);
  assert.equal(lo.toPay, 0);
  const hi = quarterlyPlan({ incomeTax: 5000, withholding: 4000 });
  assert.equal(hi.notRequired, false);
  close(hi.toPay, 500); // required 4,500 - 4,000
});

test("源泉・納付済みが必要額に達したら不要", () => {
  const r = quarterlyPlan({ incomeTax: 10000, withholding: 9000 });
  assert.equal(r.notRequired, true);
  assert.equal(r.toPay, 0);
});

test("前年税が小さい（0）：必要額0 → 不要", () => {
  const r = quarterlyPlan({ incomeTax: 20000, priorTax: 0, priorAgi: 50000 });
  assert.equal(r.required, 0);
  assert.equal(r.notRequired, true);
});

test("MFS で SE 税を計算：利益150,000 の追加メディケアは閾値125,000", () => {
  const r = quarterlyPlan({ seProfit: 150000, status: "mfs" });
  close(r.seDetail.addlMedicare, (150000 * 0.9235 - 125000) * 0.009);
  close(r.seAmount, r.seDetail.total);
});

test("0・空欄・負・非数", () => {
  assert.equal(quarterlyPlan({}).valid, false);
  assert.equal(quarterlyPlan({ incomeTax: -1 }).valid, false);
  assert.equal(quarterlyPlan({ incomeTax: NaN }).valid, false);
  const z = quarterlyPlan({ incomeTax: 0 });
  assert.equal(z.valid, true);
  assert.equal(z.toPay, 0);
  assert.equal(z.notRequired, true);
});

test("極端値：所得税10億", () => {
  const r = quarterlyPlan({ incomeTax: 1e9 });
  close(r.required, 9e8, 1);
  close(r.perPayment, 2.25e8, 1);
});

test("fixed: payments already made do not make estimated tax 'not required' (Pub 505 uses withholding only)", () => {
  const r = quarterlyPlan({ incomeTax: 3000, withholding: 0, paid: 2100 });
  assert.equal(r.notRequired, false);
  assert.equal(Math.round(r.toPay), 600); // 90% x 3,000 = 2,700 - 2,100
  const w = quarterlyPlan({ incomeTax: 3000, priorTax: 2000 });
  assert.ok(w.warnings.length > 0); // 2025 AGI blank warns
});

test("期日が過ぎた分は割らない：今日の日付ごとの残りの回数と1回分（必要額14,000）", () => {
  const f = (today, paid = 0) => {
    const r = quarterlyPlan({ incomeTax: 12000, seProfit: 80000, priorTax: 14000, priorAgi: 95000, paid, today });
    return [r.ahead, Math.round(r.perPayment), Math.round(r.behind)];
  };
  assert.deepEqual(f("2026-04-15"), [4, 3500, 0]); // 期日の当日は残りに数える
  assert.deepEqual(f("2026-04-16"), [3, 4667, 3500]);
  assert.deepEqual(f("2026-04-16", 3500), [3, 3500, 0]);
  assert.deepEqual(f("2026-12-25", 10500), [1, 3500, 0]);
  assert.deepEqual(f("2026-12-25"), [1, 14000, 10500]);
  assert.deepEqual(f("2027-01-15", 10500), [1, 3500, 0]);
  assert.deepEqual(f("2027-01-16", 10500), [0, 0, 3500]);
  assert.deepEqual(f("2027-04-15", 10500), [0, 0, 3500]);
  const r = quarterlyPlan({ incomeTax: 12000, seProfit: 80000, priorTax: 14000, priorAgi: 95000, paid: 10500, today: "2026-12-25" });
  assert.deepEqual(r.schedule.map((s) => [s.past, Math.round(s.amount)]), [[true, 0], [true, 0], [true, 0], [false, 3500]]);
});

test("0.9% の境目は申告の状況で変わる：所得税30,000＋利益250,000 → 夫婦合算 59,573、単身・世帯主 59,851", () => {
  const f = (status) => Math.round(quarterlyPlan({ incomeTax: 30000, seProfit: 250000, status }).currentTax);
  assert.equal(f("mfj"), 59573);
  assert.equal(f("single"), 59851);
  assert.equal(f("hoh"), 59851);
  assert.equal(f("mfs"), 60526); // (230,875 - 125,000) x 0.9% = 952.88
  assert.equal(quarterlyPlan({ incomeTax: 50000, priorTax: 10000, priorAgi: 100000, status: "mfj" }).priorSafe, 10000); // 110% は15万ドル超
});
