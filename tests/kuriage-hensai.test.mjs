import test from "node:test";
import assert from "node:assert/strict";
import { compare, pmt } from "../src/tools/kuriage-hensai/calc.js";
import { simulate } from "../src/tools/loan-hensai/calc.js";

// 根拠：住宅金融支援機構 https://www.flat35.com/user/kuriage_hensai.html の2つの方法
//  (1) 月々の返済額は今までどおり、借入期間を短縮 / (2) 借入期間は今までどおり、月々の返済額を少なく
// 端数：利息は毎月切り捨て、毎月返済額は四捨五入。期間短縮型の最終回＝残高＋その月の利息（毎月の額以下）。

test("手計算：12万円・12回・年12%、6回後に2万円を繰上げ（期間短縮型）", () => {
  // 6回後の残高 61,787 → 繰上げ後 41,787。毎月 10,662。
  // 7〜10回目の利息 417,315,211,107、10回目後の残高 189、11回目の利息 1 → 最終回 190、11回で完済
  const r = compare({ principal: 120000, years: 1, rate: 12, afterYears: 0, afterMonths: 6, prepay: 20000 });
  assert.equal(r.payment, 10662);
  assert.equal(r.balanceAtPrepay, 61787);
  assert.equal(r.balanceAfter, 41787);
  const s = r.shorten;
  assert.equal(s.months, 11);
  assert.equal(s.shortenedMonths, 1);
  assert.equal(s.last, 190);
  assert.equal(s.totalInterest, 5759 + 417 + 315 + 211 + 107 + 1); // 6810
  // 繰上げなし：利息 5759 + (617+517+415+313+210+105) = 7936
  assert.equal(r.none.totalInterest, 7936);
  assert.equal(s.interestSaved, 7936 - 6810);
  // 総支払額 = 借入額 + 利息（繰上げ額は元金の前払いなので含めて数える）
  assert.equal(s.total, 120000 + 6810);
});

test("手計算：同じ条件の返済額軽減型", () => {
  const r = compare({ principal: 120000, years: 1, rate: 12, afterYears: 0, afterMonths: 6, prepay: 20000 });
  const d = r.reduce;
  const exact = (41787 * 0.01) / (1 - Math.pow(1.01, -6));
  assert.equal(d.payment, Math.round(exact)); // 約 7,210
  assert.equal(d.paymentDown, 10662 - d.payment);
  assert.equal(d.months, 12);
  assert.equal(r.remainMonths, 6);
  // 6回目まで 5759。以降は最終月で精算。利息は期間短縮型より多く、繰上げなしより少ない
  assert.ok(d.totalInterest < r.none.totalInterest && d.totalInterest > r.shorten.totalInterest);
  assert.equal(d.total, 120000 + d.totalInterest);
  assert.equal(d.interestSaved, r.none.totalInterest - d.totalInterest);
  assert.ok(Math.abs(d.last - d.payment) < 30); // 最終回の端数は小さい
});

test("繰上げなしの利息は loan-hensai と一致", () => {
  const r = compare({ principal: 30000000, years: 35, rate: 1.5, afterYears: 5, afterMonths: 0, prepay: 5000000 });
  const s = simulate({ principal: 30000000, rate: 1.5, term: 35 });
  assert.equal(r.payment, s.first);
  assert.equal(r.none.totalInterest, s.totalInterest);
  assert.equal(r.balanceAtPrepay, s.schedule[59].balance);
});

test("例：3,000万円・35年・年1.5%、5年後に500万円（期間短縮 81か月、軽減後 74,599円）", () => {
  const r = compare({ principal: 30000000, years: 35, rate: 1.5, afterYears: 5, afterMonths: 0, prepay: 5000000 });
  assert.equal(r.payment, 91855);
  assert.equal(r.balanceAfter, r.balanceAtPrepay - 5000000);
  assert.equal(r.shorten.shortenedMonths, 81);
  assert.equal(r.shorten.months, 339);
  assert.ok(r.shorten.last <= r.payment && r.shorten.last > 0);
  assert.equal(r.reduce.payment, pmt(r.balanceAfter, 0.015 / 12, 360));
  assert.equal(r.reduce.payment, 74599);
  // 期間短縮型のほうが減る利息は大きい（同じ繰上げ額・同じ時期）
  assert.ok(r.shorten.interestSaved > r.reduce.interestSaved && r.reduce.interestSaved > 0);
  // 独立：期間短縮型の利息 ＝ 総支払額 − 借入額（総支払額は毎月の額×回数＋最終回＋繰上げ額）
  assert.equal(r.shorten.total, 91855 * 60 + 5000000 + 91855 * (339 - 60 - 1) + r.shorten.last);
  assert.equal(r.shorten.total - 30000000, r.shorten.totalInterest);
});

test("手数料：減る利息は変えず、手数料を引いた差を別に出す。既定は 0", () => {
  const base = { principal: 30000000, years: 35, rate: 1.5, afterYears: 5, afterMonths: 0, prepay: 5000000 };
  const a = compare(base);
  const b = compare({ ...base, fee: 11000 });
  assert.equal(a.fee, 0);
  assert.equal(a.shorten.interestSavedAfterFee, a.shorten.interestSaved);
  assert.equal(b.shorten.interestSaved, a.shorten.interestSaved);
  assert.equal(b.shorten.interestSavedAfterFee, a.shorten.interestSaved - 11000);
  assert.equal(b.reduce.interestSavedAfterFee, a.reduce.interestSaved - 11000);
  assert.equal(compare({ ...base, fee: "" }).fee, 0);
});

test("年利0%：期間短縮型の最終回は残高ちょうど、軽減型は最終月で精算", () => {
  const r = compare({ principal: 120000, years: 1, rate: 0, afterYears: 0, afterMonths: 6, prepay: 20000 });
  assert.equal(r.payment, 10000);
  assert.equal(r.shorten.months, 10); // 残高 40,000 → 4回（最終回 10,000）
  assert.equal(r.shorten.shortenedMonths, 2);
  assert.equal(r.shorten.last, 10000);
  assert.equal(r.shorten.interestSaved, 0);
  assert.equal(r.reduce.payment, 6667); // 40,000÷6 = 6,666.67
  assert.equal(r.reduce.last, 40000 - 6667 * 5);
  assert.equal(r.reduce.totalInterest, 0);
});

test("端数：期間短縮型の最終回は毎月の額以下（多数の条件で確認）", () => {
  for (const rate of [0.5, 1.2, 2.7, 4.1]) {
    for (const years of [10, 25, 35]) {
      const r = compare({ principal: 18000000, years, rate, afterYears: 3, afterMonths: 4, prepay: 2000000 });
      assert.ok(r.shorten.last > 0 && r.shorten.last <= r.payment + 1, `${rate}/${years}`);
      assert.ok(r.shorten.months < r.months);
      assert.ok(r.shorten.interestSaved > 0 && r.reduce.interestSaved > 0);
    }
  }
});

test("入力チェック", () => {
  const ok = { principal: 30000000, years: 35, rate: 1.5, afterYears: 5, afterMonths: 0, prepay: 5000000 };
  assert.equal(compare(ok).valid, true);
  assert.equal(compare({ ...ok, prepay: 0 }).valid, false);
  assert.equal(compare({ ...ok, prepay: "" }).valid, false);
  assert.equal(compare({ ...ok, prepay: 99999999 }).valid, false); // 残高以上
  assert.equal(compare({ ...ok, afterYears: 0, afterMonths: 0 }).valid, false); // 0か月後
  assert.equal(compare({ ...ok, afterYears: 35 }).valid, false);
  assert.equal(compare({ ...ok, afterMonths: 12 }).valid, false);
  assert.equal(compare({ ...ok, afterMonths: 1.5 }).valid, false);
  assert.equal(compare({ ...ok, fee: -1 }).valid, false);
  assert.equal(compare({ ...ok, rate: -0.1 }).valid, false);
  assert.equal(compare({ ...ok, principal: 0 }).valid, false);
});
