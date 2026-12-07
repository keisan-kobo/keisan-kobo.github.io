import test from "node:test";
import assert from "node:assert/strict";
import { calcKaihi, NO_NAME, MAX_ROWS } from "../src/tools/kaihi-kurikoshi/calc.js";

const base = (o = {}) => ({ fee: 3000, unit: "year", members: 80, countMode: "paid", count: 72, carry: 50000, incomes: [{ name: "補助金", amount: 20000 }], expenses: [{ name: "会場費", amount: 130000 }, { name: "行事費", amount: 100000 }], ...o });

test("基本：手計算（会費3,000円×80人、納入72人）", () => {
  const r = calcKaihi(base());
  assert.equal(r.valid, true);
  assert.equal(r.feeTotal, 240000);
  assert.equal(r.paidAmount, 216000);
  assert.equal(r.unpaidAmount, 24000);
  assert.equal(r.unpaidCount, 8);
  assert.equal(r.unpaidRate, 10);
  assert.equal(r.otherIncomeTotal, 20000);
  assert.equal(r.incomeTotal, 236000);
  assert.equal(r.expenseTotal, 230000);
  assert.equal(r.carryNext, 56000); // 50000+236000-230000
  assert.equal(r.deficit, false);
  assert.equal(r.carryNextIfAllPaid, 80000);
  assert.equal(r.expensePerMember, 230000 / 80);
  assert.equal(r.expenseByCat[0].share, (130000 / 230000) * 100);
});

test("月額×月数と、未納人数で入れる場合", () => {
  const r = calcKaihi(base({ fee: 500, unit: "month", months: 10, members: 20, countMode: "unpaid", count: 3 }));
  assert.equal(r.unitFee, 5000);
  assert.equal(r.feeTotal, 100000);
  assert.equal(r.paidCount, 17);
  assert.equal(r.paidAmount, 85000);
  assert.equal(r.unpaidAmount, 15000);
  assert.equal(r.unpaidRate, 15);
});

test("赤字（繰越がマイナス）", () => {
  const r = calcKaihi(base({ expenses: [{ name: "旅行", amount: 400000 }] }));
  assert.equal(r.carryNext, 50000 + 236000 - 400000);
  assert.equal(r.deficit, true);
});

test("前年度繰越は負も可（前年度赤字）、他の負はエラー", () => {
  assert.equal(calcKaihi(base({ carry: -3000, incomes: [], expenses: [] })).carryNext, -3000 + 216000);
  assert.equal(calcKaihi(base({ fee: -1 })).valid, false);
  assert.equal(calcKaihi(base({ members: -1 })).valid, false);
  assert.equal(calcKaihi(base({ count: -1 })).valid, false);
  assert.equal(calcKaihi(base({ incomes: [{ name: "x", amount: -1 }] })).valid, false);
  assert.equal(calcKaihi(base({ expenses: [{ name: "x", amount: -1 }] })).valid, false);
});

test("空欄：会費・会員数は必須、人数・繰越・行の金額は0扱い", () => {
  assert.equal(calcKaihi(base({ fee: NaN })).valid, false);
  assert.equal(calcKaihi(base({ fee: undefined })).valid, false);
  assert.equal(calcKaihi(base({ members: NaN })).valid, false);
  const r = calcKaihi(base({ count: NaN, carry: NaN, incomes: [{ name: "空", amount: NaN }], expenses: [{ name: "", amount: null }] }));
  assert.equal(r.valid, true);
  assert.equal(r.paidCount, 0); // 納入済み空欄＝0人
  assert.equal(r.carryPrev, 0);
  assert.equal(r.otherIncomeTotal, 0);
  assert.equal(r.expenseByCat.length, 0);
  const u = calcKaihi(base({ countMode: "unpaid", count: NaN }));
  assert.equal(u.unpaidCount, 0); // 未納空欄＝0人
});

test("0 は有効：会費0、支出0（割合なし）、会員数0（1人あたりなし）", () => {
  const r = calcKaihi({ fee: 0, unit: "year", members: 0, countMode: "paid", count: 0, carry: 0 });
  assert.equal(r.valid, true);
  assert.equal(r.feeTotal, 0);
  assert.equal(r.unpaidRate, null);
  assert.equal(r.expensePerMember, null);
  assert.equal(r.carryNext, 0);
  const z = calcKaihi(base({ expenses: [{ name: "a", amount: 0 }] }));
  assert.equal(z.expenseByCat[0].share, null);
});

test("人数が会員数を超える・小数・文字はエラー", () => {
  const over = calcKaihi(base({ count: 81 }));
  assert.equal(over.valid, false);
  assert.match(over.reason, /超えて/);
  assert.equal(calcKaihi(base({ countMode: "unpaid", count: 81 })).valid, false);
  assert.equal(calcKaihi(base({ count: 80 })).valid, true); // ちょうどは可
  for (const k of ["fee", "members", "count", "carry"]) {
    assert.equal(calcKaihi(base({ [k]: 1.5 })).valid, false, k + " 小数");
    assert.equal(calcKaihi(base({ [k]: "100" })).valid, false, k + " 文字列");
    assert.equal(calcKaihi(base({ [k]: Infinity })).valid, false, k + " 無限大");
  }
  assert.equal(calcKaihi(base({ incomes: [{ name: "x", amount: 0.5 }] })).valid, false);
  assert.equal(calcKaihi(base({ fee: 2e9 })).valid, false);
});

test("月数・単位・モードの不正", () => {
  assert.equal(calcKaihi(base({ unit: "month", months: 0 })).valid, false);
  assert.equal(calcKaihi(base({ unit: "month", months: 13 })).valid, false);
  assert.equal(calcKaihi(base({ unit: "month", months: NaN })).valid, false);
  assert.equal(calcKaihi(base({ unit: "month", months: 2.5 })).valid, false);
  assert.equal(calcKaihi(base({ unit: "week" })).valid, false);
  assert.equal(calcKaihi(base({ countMode: "x" })).valid, false);
  assert.equal(calcKaihi(null).valid, false);
});

test("科目名：同名はまとめる、空名は（科目名なし）、前後空白は除く", () => {
  const r = calcKaihi(base({ expenses: [{ name: "会場費", amount: 1000 }, { name: " 会場費 ", amount: 2000 }, { name: "", amount: 1000 }] }));
  assert.equal(r.expenseTotal, 4000);
  assert.deepEqual(r.expenseByCat.map((c) => [c.name, c.amount]), [["会場費", 3000], [NO_NAME, 1000]]);
  assert.equal(r.expenseByCat[0].share, 75);
  const tooMany = calcKaihi(base({ expenses: Array(MAX_ROWS + 1).fill({ name: "a", amount: 1 }) }));
  assert.equal(tooMany.valid, false);
});

test("エラーの位置が分かる", () => {
  const r = calcKaihi(base({ expenses: [{ name: "a", amount: 1 }, { name: "印刷費", amount: -5 }] }));
  assert.match(r.reason, /支出2行目「印刷費」/);
});
