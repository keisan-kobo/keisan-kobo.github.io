import test from "node:test";
import assert from "node:assert/strict";
import { calcTsumitate, monthsUntil, ceilYen } from "../src/tools/tokubetsuhi-tsumitate/calc.js";

test("手計算1：12万円・6万円・3万円 → 合計21万円、月17,500円、行は10,000/5,000/2,500", () => {
  const r = calcTsumitate([
    { name: "A", amount: 120000 },
    { name: "B", amount: 60000 },
    { name: "C", amount: 30000 },
  ]);
  assert.equal(r.yearTotal, 210000);
  assert.equal(r.monthly, 17500);
  assert.deepEqual(r.items.map((i) => i.monthly), [10000, 5000, 2500]);
});

test("円未満は切り上げ：100,000円÷12 = 8,333.33… → 8,334円", () => {
  const r = calcTsumitate([{ name: "A", amount: 100000 }]);
  assert.equal(r.monthly, 8334);
});

test("手取り比率：月17,500円 ÷ 手取り25万円 = 7%", () => {
  const r = calcTsumitate([{ amount: 210000 }], { income: 250000 });
  assert.equal(r.monthly, 17500);
  assert.ok(Math.abs(r.ratio - 7) < 1e-9);
});

test("空欄の行は無視、すべて空ならエラー", () => {
  const r = calcTsumitate([{ name: "A", amount: NaN }, { name: "B", amount: 24000 }]);
  assert.equal(r.items.length, 1);
  assert.equal(r.monthly, 2000);
  assert.equal(calcTsumitate([{ name: "A", amount: NaN }]).valid, false);
});

test("負の金額はエラー、0円の行は有効", () => {
  assert.equal(calcTsumitate([{ amount: -1 }]).valid, false);
  const r = calcTsumitate([{ amount: 0 }]);
  assert.equal(r.valid, true);
  assert.equal(r.monthly, 0);
});

test("月数：12月開始→1月払い=1、3月開始→9月払い=6、同月=12、6月開始→3月払い=9", () => {
  assert.equal(monthsUntil(12, 1), 1);
  assert.equal(monthsUntil(3, 9), 6);
  assert.equal(monthsUntil(5, 5), 12);
  assert.equal(monthsUntil(6, 3), 9);
});

test("間に合わせる積立：1月開始、4月払い30,000円(3か月)=10,000円、支払月なし24,000円=2,000円 → 月12,000円", () => {
  const r = calcTsumitate(
    [{ amount: 30000, payMonth: 4 }, { amount: 24000 }],
    { catchUp: true, startMonth: 1 }
  );
  assert.deepEqual(r.items.map((i) => i.months), [3, 12]);
  assert.equal(r.monthly, 12000);
  assert.equal(r.yearTotal, 54000);
});

test("間に合わせる積立：開始月が未指定ならエラー", () => {
  assert.equal(calcTsumitate([{ amount: 1000 }], { catchUp: true }).valid, false);
});

test("ceilYen：浮動小数の誤差で増えない", () => {
  assert.equal(ceilYen(0.1 * 3 * 10), 3);
  assert.equal(ceilYen(8333.01), 8334);
  assert.equal(ceilYen(100000 / 12), 8334);
});
