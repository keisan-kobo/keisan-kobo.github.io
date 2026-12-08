import test from "node:test";
import assert from "node:assert/strict";
import { calcShuzen, itemPlan, ceilDiv, MAX_ROWS, HORIZON } from "../src/tools/shuzen-tsumitate/calc.js";

const defaults = [
  { name: "給湯器", installYear: 2015, lifeYears: 15, cost: 400000 },
  { name: "エアコン", installYear: 2012, lifeYears: 14, cost: 150000 },
  { name: "外壁塗装", installYear: 2016, lifeYears: 15, cost: 1200000 },
  { name: "屋根", installYear: 2016, lifeYears: 25, cost: 1000000 },
  { name: "浴室まわり", installYear: 2008, lifeYears: 20, cost: 1000000 },
  { name: "キッチン", installYear: 2010, lifeYears: 25, cost: 1000000 },
];
const one = (o, extra = {}) => calcShuzen({ baseYear: 2027, balance: 0, monthly: 0, rows: [o], ...extra });

test("ceilDiv", () => {
  assert.equal(ceilDiv(120000, 36), 3334);
  assert.equal(ceilDiv(120000, 40), 3000);
  assert.equal(ceilDiv(0, 12), 0);
});

test("1設備：次回の交換年・残り年数・毎月額（120000÷36＝3333.3→3334）", () => {
  const r = one({ installYear: 2020, lifeYears: 10, cost: 120000 });
  const it = r.items[0];
  assert.equal(it.nextYear, 2030);
  assert.equal(it.remainYears, 3);
  assert.equal(it.overdue, false);
  assert.equal(it.monthlyEach, 3334);
  assert.equal(r.monthlySum, 3334);
});

test("目安を過ぎた設備：交換年は基準年、毎月額は null", () => {
  const p = itemPlan({ installYear: 2000, lifeYears: 10, cost: 500000 }, 2027);
  assert.equal(p.overdue, true);
  assert.equal(p.due, 2010);
  assert.equal(p.nextYear, 2027);
  assert.equal(p.monthlyEach, null);
});

test("残り0（ちょうど基準年）は過ぎていないが毎月額は null、合計に入らない", () => {
  const r = one({ installYear: 2017, lifeYears: 10, cost: 100000 });
  assert.equal(r.items[0].overdue, false);
  assert.equal(r.items[0].remainYears, 0);
  assert.equal(r.items[0].monthlyEach, null);
  assert.equal(r.monthlySum, 0);
});

test("繰り返し交換：2030, 2035, …, 2055 の6回で計60万円", () => {
  const r = one({ installYear: 2025, lifeYears: 5, cost: 100000 });
  const yrs = r.years.filter((y) => y.spend > 0).map((y) => y.year);
  assert.deepEqual(yrs, [2030, 2035, 2040, 2045, 2050, 2055]);
  assert.equal(r.totalSpend, 600000);
  assert.equal(r.years.length, HORIZON);
});

test("最低の毎月額：残高0、10万円を5年ごと → 2030年の 100000÷36 切り上げ 2778", () => {
  const row = { installYear: 2025, lifeYears: 5, cost: 100000 };
  const r = one(row);
  assert.equal(r.minMonthly, 2778);
  assert.equal(r.bindingYear, 2030);
  assert.equal(one(row, { monthly: 2778 }).enough, true);
  const lack = one(row, { monthly: 2777 });
  assert.equal(lack.enough, false);
  assert.equal(lack.firstShortageYear, 2030);
  assert.equal(lack.firstShortage.after, 2777 * 36 - 100000);
});

test("基準年の支出が残高を超える：最低の毎月額は null、不足額を返す", () => {
  const r = one({ installYear: 2000, lifeYears: 10, cost: 500000 }, { balance: 100000 });
  assert.equal(r.shortfallNow, 400000);
  assert.equal(r.minMonthly, null);
  assert.equal(r.firstShortageYear, 2027);
});

test("残高だけで30年足りる：最低の毎月額 0、不足なし", () => {
  const r = one({ installYear: 2025, lifeYears: 5, cost: 100000 }, { balance: 1000000 });
  assert.equal(r.minMonthly, 0);
  assert.equal(r.enough, true);
  assert.equal(r.lastEndBalance, 1000000 - 600000);
});

test("初期値の例：毎月額の合計・最初に足りなくなる年・最低の毎月額（手計算）", () => {
  const r = calcShuzen({ baseYear: 2027, balance: 1000000, monthly: 20000, rows: defaults });
  assert.deepEqual(r.items.map((i) => i.monthlyEach), [11112, null, 25000, 5953, 83334, 10417]);
  assert.equal(r.monthlySum, 135816);
  assert.equal(r.totalSpend, 7650000);
  assert.equal(r.years[0].spend, 150000);
  assert.equal(r.years[14].spend, 1150000); // 2041：屋根＋エアコン2回目
  assert.equal(r.firstShortageYear, 2031);
  assert.equal(r.firstShortage.after, 1000000 + 20000 * 48 - 2750000);
  assert.equal(r.minMonthly, 36459);
  assert.equal(r.bindingYear, 2031);
});

test("空欄・不正値", () => {
  const ok = { installYear: 2020, lifeYears: 10, cost: 100000, name: "A" };
  assert.equal(calcShuzen({ rows: [] }).valid, false);
  assert.equal(calcShuzen({ rows: [{ installYear: "", lifeYears: "", cost: "", name: "" }] }).valid, false);
  assert.equal(calcShuzen({ rows: [{ ...ok, lifeYears: 0 }] }).valid, false);
  assert.equal(calcShuzen({ rows: [{ ...ok, cost: -1 }] }).valid, false);
  assert.equal(calcShuzen({ rows: [{ ...ok, cost: 1.5 }] }).valid, false);
  assert.equal(calcShuzen({ rows: [{ ...ok, installYear: NaN }] }).valid, false);
  assert.equal(calcShuzen({ rows: [{ ...ok, lifeYears: Infinity }] }).valid, false);
  assert.equal(calcShuzen({ balance: -1, rows: [ok] }).valid, false);
  assert.equal(calcShuzen({ monthly: 0.5, rows: [ok] }).valid, false);
  assert.equal(calcShuzen({ baseYear: 1999, rows: [ok] }).valid, false);
  assert.equal(calcShuzen({ rows: Array(MAX_ROWS + 1).fill(ok) }).valid, false);
  // 全部空の行は無視され、基準年・残高・毎月額の空欄は 2027 / 0 / 0
  const r = calcShuzen({ baseYear: "", balance: "", monthly: undefined, rows: [ok, { name: "", installYear: "", lifeYears: "", cost: "" }] });
  assert.equal(r.valid, true);
  assert.equal(r.baseYear, 2027);
  assert.equal(r.items.length, 1);
});
