import test from "node:test";
import assert from "node:assert/strict";
import { compare } from "../src/tools/shougakukin-kuriage/calc.js";
import { compare as houseCompare } from "../src/tools/kuriage-hensai/calc.js";

// 根拠：JASSO「繰上返還について」一部繰上返還は繰り上げた分の返還期間が短縮、翌月からの返還は通常どおり → 期間短縮型で計算

test("手計算：12万円・12回・年12%、6回後に2万円（kuriage-hensai の期間短縮型と同じ）", () => {
  // 6回後の残高 61,787 → 41,787。月額 10,662。11回で完済、最終回 190
  const r = compare({ principal: 120000, rate: 12, count: 12, startYear: 2027, startMonth: 10, afterCount: 6, prepay: 20000 });
  assert.equal(r.valid, true);
  assert.equal(r.payment, 10662);
  assert.equal(r.balanceAtPrepay, 61787);
  assert.equal(r.balanceAfter, 41787);
  assert.equal(r.newCount, 11);
  assert.equal(r.shortenedCount, 1);
  assert.equal(r.last, 190);
  assert.deepEqual(r.baseEnd, { year: 2028, month: 9 });
  assert.deepEqual(r.newEnd, { year: 2028, month: 8 });
  const h = houseCompare({ principal: 120000, years: 1, rate: 12, afterYears: 0, afterMonths: 6, prepay: 20000 });
  assert.equal(r.interestSaved, h.shorten.interestSaved);
  assert.equal(r.newInterest, h.shorten.totalInterest);
});

test("無利子：10万円・10回、3回後に2万円 → 2回短縮、利息の差0、完済 2028年5月", () => {
  const r = compare({ principal: 100000, rate: 0, count: 10, startYear: 2027, startMonth: 10, afterCount: 3, prepay: 20000 });
  assert.equal(r.payment, 10000);
  assert.equal(r.balanceAfter, 50000);
  assert.equal(r.newCount, 8);
  assert.equal(r.shortenedCount, 2);
  assert.equal(r.interestSaved, 0);
  assert.equal(r.last, 10000);
  assert.deepEqual(r.newEnd, { year: 2028, month: 5 });
});

test("計算例：300万円・1%・180回・36回後に50万円 → 短縮あり・利息は減る", () => {
  const r = compare({ principal: 3000000, rate: 1, count: 180, startYear: 2027, startMonth: 10, afterCount: 36, prepay: 500000 });
  assert.equal(r.valid, true);
  assert.ok(r.shortenedCount > 20 && r.shortenedCount < 40);
  assert.ok(r.interestSaved > 0);
  assert.ok(r.last <= r.payment);
  assert.equal(r.newCount + r.shortenedCount, 180);
});

test("入力チェック", () => {
  const ok = { principal: 1000000, rate: 1, count: 24, startYear: 2027, startMonth: 4, afterCount: 6, prepay: 100000 };
  assert.equal(compare(ok).valid, true);
  assert.equal(compare({ ...ok, afterCount: 0 }).valid, false);
  assert.equal(compare({ ...ok, afterCount: 24 }).valid, false);
  assert.equal(compare({ ...ok, prepay: 0 }).valid, false);
  assert.equal(compare({ ...ok, prepay: 1000000 }).valid, false); // 残高以上
  assert.equal(compare({ ...ok, prepay: "" }).valid, false);
  assert.equal(compare({ ...ok, rate: 101 }).valid, false);
});
