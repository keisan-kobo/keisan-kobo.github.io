// 2026-12-25 の点検の直し：空欄を0とみなして答えを出していた所と、社会保険の4分の3
import test from "node:test";
import assert from "node:assert/strict";
import { threeQuarters, convert } from "../src/tools/jikyu-nenshu/calc.js";
import { simulate } from "../src/tools/ideco-setsuzei/calc.js";
import { childTaxCredit } from "../src/en/tools/child-tax-credit/calc.js";

test("社会保険の4分の3：週の時間と月の日数の両方で見る", () => {
  const f = (h, d) => threeQuarters(convert({ from: "hourly", amount: 1200, hoursPerDay: h, daysPerMonth: d }).hoursPerWeek, d);
  assert.equal(f(10, 13), "hoursOnly"); // 週30時間・月13日（62%）
  assert.equal(f(8, 21), "both");
  assert.equal(f(8.125, 16), "both"); // 週ちょうど30時間・月16日
  assert.equal(f(10, 15), "hoursOnly");
  assert.equal(f(5, 20), "none");
});

test("iDeCo：第3号は、社会保険料の空欄を0円とみなす。ほかの働き方は15%の目安のまま", () => {
  const p = { mode: "salary", revenue: 1290000, monthly: 23000, years: "" };
  const blank = simulate({ ...p, type: "spouse", social: "" });
  assert.deepEqual(blank, simulate({ ...p, type: "spouse", social: 0 }));
  assert.equal(blank.annualSaving, 9500);
  assert.ok(!blank.socialIsEstimate);
  assert.equal(simulate({ ...p, type: "none", revenue: 5000000, social: "" }).socialIsEstimate, true);
});

test("CTC: blank earned income asks for it instead of assuming $0", () => {
  const p = { status: "single", magi: 60000, children: 2, others: 1, tax: 1000 };
  assert.equal(childTaxCredit({ ...p, earned: "" }).needEarned, true);
  assert.equal(childTaxCredit({ ...p, earned: 20000 }).usable, 3625);
  assert.equal(childTaxCredit({ ...p, earned: 80000 }).usable, 4400);
  assert.equal(childTaxCredit({ ...p, earned: 0 }).usable, 1000); // zero typed in is an answer
  assert.equal(childTaxCredit({ ...p, earned: "", tax: 5000 }).needEarned, false); // the tax uses it all
  assert.equal(childTaxCredit({ ...p, earned: "", children: 0 }).needEarned, false);
  assert.equal(childTaxCredit({ ...p, earned: "", tax: "" }).needEarned, false);
});

const mod = (p) => import(`../src/${p}/calc.js`);
test("答えの要になる欄が空（\"\"）なら、0とみなさず入力をお願いする。0 と入れたら計算する", async () => {
  const cases = [
    ["tools/taishoku-kanpu", "taishokuKanpu", { revenue: 3000000, withheld: 70000 }, "social"],
    ["tools/kojin-jigyouzei", "estimate", { income: 5000000, cls: "r5a", months: 12 }, "special"],
    ["tools/myhome-atamakin", "calcAtamakin", { price: 40000000, downMode: "rate", kind: "new", months: 36 }, "downRate"],
    ["tools/myhome-atamakin", "calcAtamakin", { price: 40000000, downMode: "amount", kind: "new", months: 36 }, "downAmount"],
    ["en/tools/capital-gains-tax", "capitalGains", { status: "single", ltGain: 20000 }, "income"],
    ["en/tools/quarterly-estimated-tax", "quarterlyPlan", { seProfit: 80000, today: "2026-12-25" }, "incomeTax"],
    ["en/tools/rental-cash-flow", "rentalCashFlow", { rent: 2000, ratePct: 6, years: 30 }, "price"],
    ["en/tools/rental-depreciation", "rentalDepreciation", { price: 300000, month: 6, year: 2026 }, "landPct"],
    ["en/tools/freelance-hourly-rate", "hourlyRate", { takeHome: 60000, hoursPerWeek: 40, daysPerWeek: 5, billablePct: 60 }, "taxPct"],
    ["en/tools/standard-deduction", "standardDeduction", { status: "single", dependent: true }, "earned"],
    ["en/tools/child-tax-credit", "childTaxCredit", { status: "single", magi: 60000 }, "children"],
  ];
  for (const [p, fn, base, key] of cases) {
    const f = (await mod(p))[fn];
    const b = f({ ...base, [key]: "" });
    assert.equal(b.valid, false, p + " " + key);
    assert.match(b.reason, /入れてください|^Enter/, p);
    assert.equal(f({ ...base, [key]: 0 }).valid, true, p + " 0");
  }
});
