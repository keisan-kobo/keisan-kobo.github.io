import test from "node:test";
import assert from "node:assert/strict";
import { calcRow, calcAll, remainingMonths, ceilDiv } from "../src/tools/kaden-tsumitate/calc.js";

test("手計算：12万円、10年、使用7年、積立0 → 36か月、3,334円", () => {
  const r = calcRow({ name: "洗濯機", price: 120000, years: 10, usedYears: 7 });
  assert.equal(r.months, 36);
  assert.equal(r.monthly, 3334); // 3333.33… 切り上げ
  assert.equal(r.kind, "plan");
});

test("積立済みを引く：(120,000−30,000)÷36 = 2,500（割り切れる）", () => {
  const r = calcRow({ price: 120000, years: 10, usedYears: 7, saved: 30000 });
  assert.equal(r.monthly, 2500);
  assert.equal(r.shortfall, 90000);
});

test("使用年数・積立済みは空欄で0", () => {
  const r = calcRow({ price: 60000, years: 5 });
  assert.equal(r.months, 60);
  assert.equal(r.monthly, 1000);
});

test("残りの月数：小数の年数（0.5年＝6か月、7.5→2.5年＝60か月、0.1年＝1か月）", () => {
  assert.equal(remainingMonths(10, 9.5), 6);
  assert.equal(remainingMonths(10, 7.5), 30);
  assert.equal(remainingMonths(0.1, 0), 1);
  assert.equal(remainingMonths(10.1, 0), 121); // 121.2 → 121
  assert.equal(remainingMonths(10, 10), 0);
  assert.equal(remainingMonths(10, 12), -24);
});

test("切り上げ：1円・割り切れる・割り切れない", () => {
  assert.equal(ceilDiv(1, 36), 1);
  assert.equal(ceilDiv(36, 36), 1);
  assert.equal(ceilDiv(37, 36), 2);
  assert.equal(calcRow({ price: 1, years: 3 }).monthly, 1);
});

test("目安の年数を過ぎた行（残り0以下）：積立額は出さず、不足額を出す", () => {
  const a = calcRow({ price: 100000, years: 10, usedYears: 10, saved: 20000 });
  assert.equal(a.kind, "over");
  assert.equal(a.monthly, null);
  assert.equal(a.shortfall, 80000);
  const b = calcRow({ price: 100000, years: 10, usedYears: 12 });
  assert.equal(b.kind, "over");
  assert.equal(b.months, -24);
});

test("積立済みが予定価格以上：0円（done）", () => {
  const r = calcRow({ price: 50000, years: 5, usedYears: 1, saved: 50000 });
  assert.equal(r.kind, "done");
  assert.equal(r.monthly, 0);
  assert.equal(calcRow({ price: 50000, years: 5, saved: 70000 }).shortfall, 0);
});

test("合計：目安を過ぎた行は月額・年額に入れない", () => {
  const r = calcAll([
    { name: "A", price: 120000, years: 10, usedYears: 7 }, // 3,334
    { name: "B", price: 60000, years: 5 }, // 1,000
    { name: "C", price: 100000, years: 10, usedYears: 10, saved: 20000 }, // 過ぎた
    { name: "D", price: "", years: 3 }, // 不正
    {},
  ]);
  assert.equal(r.monthlyTotal, 4334);
  assert.equal(r.yearlyTotal, 52008);
  assert.equal(r.countedCount, 2);
  assert.equal(r.overCount, 1);
  assert.equal(r.overShortfall, 80000);
  assert.equal(r.invalidCount, 1);
});

test("検証エラー", () => {
  assert.equal(calcRow({ price: 1000.5, years: 3 }).status, "invalid");
  assert.equal(calcRow({ price: -1, years: 3 }).status, "invalid");
  assert.equal(calcRow({ price: 1000, years: 0 }).status, "invalid");
  assert.equal(calcRow({ price: 1000, years: 3.25 }).status, "invalid");
  assert.equal(calcRow({ price: 1000, years: "" }).status, "invalid");
  assert.equal(calcRow({ price: 1000, years: 3, usedYears: "x" }).status, "invalid");
  assert.equal(calcRow({ price: 1000, years: 3, saved: 1.5 }).status, "invalid");
  assert.equal(calcRow({ price: 1e9, years: 3 }).status, "invalid");
  assert.equal(calcRow({}).status, "skip");
  assert.equal(calcRow({ price: "１２０，０００", years: "１０" }).monthly, 1000);
});
