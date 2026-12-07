import test from "node:test";
import assert from "node:assert/strict";
import { calcKansai, runLoan, addMonths, monthsText } from "../src/tools/loan-kansai/calc.js";
import { simulate } from "../src/tools/loan-hensai/calc.js";

const NOW = { year: 2026, month: 12 };

test("手計算：12000円・年12%・毎月5000円", () => {
  // 月利1%。1回目 利息120→残高7120、2回目 利息71→残高2191、3回目 利息21→最終 2212
  const r = runLoan(12000, 12, 5000);
  assert.deepEqual(r, { finishes: true, months: 3, interest: 212, total: 12212, last: 2212 });
});

test("金利0%", () => {
  const r = calcKansai({ balance: 100000, rate: 0, payment: 30000, now: NOW });
  assert.equal(r.base.months, 4);
  assert.equal(r.base.interest, 0);
  assert.equal(r.base.total, 100000);
  assert.equal(r.base.last, 10000);
  assert.deepEqual(r.base.payoff, { year: 2027, month: 4 });
  assert.equal(calcKansai({ balance: 100000, payment: 25000 }).base.months, 4); // 年利空欄は0%
});

test("返済額が利息以下は完済できない", () => {
  // 1,200,000 円・年12% → 利息 12,000
  assert.deepEqual(runLoan(1200000, 12, 12000), { finishes: false, reason: "tooSmall" });
  assert.equal(runLoan(1200000, 12, 12001).finishes, false); // 600か月でも終わらない
  assert.equal(runLoan(1200000, 12, 12001).reason, "tooLong");
  const r = calcKansai({ balance: 1200000, rate: 12, payment: 12000, extra: 5000, now: NOW });
  assert.equal(r.base.finishes, false);
  assert.equal(r.plus.finishes, true); // 上乗せで完済できる
  assert.equal(r.savedMonths, undefined);
});

test("上乗せの比較（手計算できる例）", () => {
  const r = calcKansai({ balance: 1000000, rate: 3, payment: 50000, extra: 10000, now: NOW });
  assert.equal(r.base.months, 21);
  assert.equal(r.base.interest, 27155);
  assert.equal(r.plus.months, 18);
  assert.equal(r.plus.interest, 22702);
  assert.equal(r.savedMonths, 3);
  assert.equal(r.savedInterest, 4453);
  assert.deepEqual(r.base.payoff, { year: 2028, month: 9 });
  assert.equal(r.base.total, 1000000 + r.base.interest);
});

test("loan-hensai（元利均等）の結果と整合：返済額を渡すと月数・利息が一致", () => {
  for (const [principal, rate, years] of [[3000000, 3, 5], [1000000, 0, 2], [5000000, 1.5, 10], [800000, 14.6, 3]]) {
    const h = simulate({ principal, rate, term: years });
    const payment = h.schedule[0].payment; // 毎月の返済額（四捨五入済み）
    const k = runLoan(principal, rate, payment);
    // 最終回が通常の返済額を超える場合のみ、こちらは1回多くなる
    const lastH = h.last;
    if (lastH <= payment) {
      assert.equal(k.months, h.months, `${principal}/${rate}`);
      assert.equal(k.interest, h.totalInterest, `${principal}/${rate}`);
      assert.equal(k.last, lastH);
    } else {
      assert.equal(k.months, h.months + 1);
    }
  }
  // 300万円・3%・5年は同じ結果になる
  const h = simulate({ principal: 3000000, rate: 3, term: 5 });
  const k = runLoan(3000000, 3, h.first);
  assert.equal(k.months, 60);
  assert.equal(k.interest, h.totalInterest);
});

test("入力の検査：空欄・0・負・小数・極端", () => {
  assert.equal(calcKansai({ balance: NaN, payment: 1000 }).valid, false);
  assert.equal(calcKansai({ balance: 1000, payment: "" }).valid, false);
  assert.equal(calcKansai({ balance: 0, payment: 1000 }).valid, false);
  assert.equal(calcKansai({ balance: 1000, payment: 0 }).valid, false);
  assert.equal(calcKansai({ balance: -1, payment: 1000 }).valid, false);
  assert.equal(calcKansai({ balance: 1000, payment: -5 }).valid, false);
  assert.equal(calcKansai({ balance: 1000, payment: 100, rate: -1 }).valid, false);
  assert.equal(calcKansai({ balance: 1000, payment: 100, rate: 101 }).valid, false);
  assert.equal(calcKansai({ balance: 1000, payment: 100, extra: -1 }).valid, false);
  assert.equal(calcKansai({ balance: Infinity, payment: 100 }).valid, false);
  assert.equal(calcKansai({ balance: 1e12, payment: 100 }).valid, false);
  // 小数は円未満四捨五入
  const r = calcKansai({ balance: 999.6, payment: 500.4, rate: 0 });
  assert.equal(r.balance, 1000);
  assert.equal(r.payment, 500);
  assert.equal(r.base.months, 2);
  // 上乗せ0・空欄は比較なし
  assert.equal(calcKansai({ balance: 1000, payment: 100, extra: 0 }).plus, null);
  assert.equal(calcKansai({ balance: 1000, payment: 100, extra: NaN }).plus, null);
});

test("極端な値：1円・巨額・600か月ちょうど", () => {
  assert.deepEqual(runLoan(1, 0, 1), { finishes: true, months: 1, interest: 0, total: 1, last: 1 });
  assert.equal(runLoan(600, 0, 1).months, 600);
  assert.equal(runLoan(601, 0, 1).finishes, false);
  const big = calcKansai({ balance: 1e10, rate: 2, payment: 1e8, now: NOW });
  assert.equal(big.base.finishes, true);
  assert.equal(big.base.total, 1e10 + big.base.interest);
  assert.ok(Number.isInteger(big.base.interest));
});

test("年月の加算と月数表示", () => {
  assert.deepEqual(addMonths({ year: 2026, month: 12 }, 1), { year: 2027, month: 1 });
  assert.deepEqual(addMonths({ year: 2026, month: 12 }, 12), { year: 2027, month: 12 });
  assert.deepEqual(addMonths({ year: 2026, month: 1 }, 0), { year: 2026, month: 1 });
  assert.equal(monthsText(21), "1年9か月");
  assert.equal(monthsText(24), "2年");
  assert.equal(monthsText(5), "5か月");
  assert.equal(monthsText(0), "0か月");
});
