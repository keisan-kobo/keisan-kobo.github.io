import test from "node:test";
import assert from "node:assert/strict";
import { calcPetHoken, perVisitPayout } from "../src/tools/pet-hoken/calc.js";

const base = {
  monthlyPremium: 3500,
  rate: 70,
  deductible: 0,
  annualLimit: 500000,
  perVisitLimit: { tsuin: 10000, nyuin: 100000, shujutsu: 150000 },
  countLimit: { tsuin: 20, nyuin: "", shujutsu: "" },
  visits: { tsuin: { count: 6, cost: 8000 }, nyuin: { count: 1, cost: 80000 }, shujutsu: { count: 0, cost: 200000 } },
};

test("初期の例：手計算", () => {
  const r = calcPetHoken(base);
  assert.equal(r.valid, true);
  assert.deepEqual(r.kinds.map((k) => k.perVisit), [5600, 56000, 140000]);
  assert.deepEqual(r.kinds.map((k) => k.payTotal), [33600, 56000, 0]);
  assert.equal(r.payout, 89600);
  assert.equal(r.annualPremium, 42000);
  assert.equal(r.diff, 47600);
  assert.equal(r.medical, 6 * 8000 + 80000);
  assert.equal(r.selfWithout, 128000);
  assert.equal(r.selfWith, 128000 - 89600 + 42000);
  assert.equal(r.selfWith, r.selfWithout - r.diff);
});

test("順番：免責を引いてから割合、その後に1回の限度", () => {
  assert.equal(perVisitPayout(10000, 3000, 70, null), 4900);
  assert.equal(perVisitPayout(10000, 3000, 70, 4000), 4000);
  // 免責以下は0（マイナスにならない）
  assert.equal(perVisitPayout(2000, 3000, 70, null), 0);
  assert.equal(perVisitPayout(3000, 3000, 100, null), 0);
});

test("端数：割合を掛けた円未満は切り捨て", () => {
  assert.equal(perVisitPayout(1234, 0, 50, null), 617);
  assert.equal(perVisitPayout(1235, 0, 50, null), 617); // 617.5
  assert.equal(perVisitPayout(333, 0, 70, null), 233); // 233.1
  assert.equal(perVisitPayout(999, 0, 70, null), 699); // 699.3
  assert.equal(perVisitPayout(1001, 0, 33.33, null), 333); // 333.6333
});

test("回数の限度：保険金は限度回数まで、医療費は想定の全回数", () => {
  const r = calcPetHoken({ ...base, countLimit: { tsuin: 4, nyuin: "", shujutsu: "" } });
  assert.equal(r.kinds[0].payCount, 4);
  assert.equal(r.kinds[0].payTotal, 22400);
  assert.equal(r.kinds[0].medical, 48000);
  assert.equal(r.medical, 128000);
});

test("年間の限度で頭打ち", () => {
  const r = calcPetHoken({ ...base, annualLimit: 60000 });
  assert.equal(r.beforeAnnual, 89600);
  assert.equal(r.payout, 60000);
  assert.equal(r.annualCapped, true);
  assert.equal(r.diff, 18000);
  const none = calcPetHoken({ ...base, annualLimit: "" });
  assert.equal(none.payout, 89600);
  assert.equal(none.annualCapped, false);
});

test("限度なし（空欄）と免責0", () => {
  const r = calcPetHoken({
    ...base,
    deductible: "",
    annualLimit: "",
    perVisitLimit: { tsuin: "", nyuin: "", shujutsu: "" },
    countLimit: { tsuin: "", nyuin: "", shujutsu: "" },
    visits: { tsuin: { count: 0, cost: 0 }, nyuin: { count: 0, cost: 0 }, shujutsu: { count: 1, cost: 300000 } },
  });
  assert.equal(r.payout, 210000);
});

test("損益分岐：限度なし・単一種類", () => {
  const r = calcPetHoken({
    monthlyPremium: 1000, rate: 50, deductible: 0, annualLimit: "",
    perVisitLimit: { tsuin: "", nyuin: "", shujutsu: "" },
    countLimit: { tsuin: "", nyuin: "", shujutsu: "" },
    visits: { tsuin: { count: 2, cost: 10000 }, nyuin: { count: 0, cost: 0 }, shujutsu: { count: 0, cost: 0 } },
  });
  // 年間保険料12,000円、保険金＝費用の50% → 医療費24,000円で同額
  assert.equal(r.breakEven.status, "ok");
  assert.ok(Math.abs(r.breakEven.medical - 24000) <= 2);
  assert.ok(r.breakEven.payout >= 12000);
});

test("損益分岐：頭打ちで届かない・目安が出せない場合", () => {
  const r = calcPetHoken({ ...base, annualLimit: 10000 });
  assert.equal(r.breakEven.status, "unreachable");
  const zero = calcPetHoken({ ...base, visits: { tsuin: { count: 0, cost: 0 }, nyuin: { count: 0, cost: 0 }, shujutsu: { count: 0, cost: 0 } } });
  assert.equal(zero.payout, 0);
  assert.equal(zero.diff, -42000);
  assert.equal(zero.breakEven.status, "none");
});

test("入力チェック", () => {
  assert.equal(calcPetHoken({ ...base, monthlyPremium: "" }).valid, false);
  assert.equal(calcPetHoken({ ...base, rate: 101 }).valid, false);
  assert.equal(calcPetHoken({ ...base, rate: 70.123 }).valid, false);
  assert.equal(calcPetHoken({ ...base, deductible: -1 }).valid, false);
  assert.equal(calcPetHoken({ ...base, monthlyPremium: 3500.5 }).valid, false);
  assert.equal(calcPetHoken({ ...base, annualLimit: Infinity }).valid, false);
});
