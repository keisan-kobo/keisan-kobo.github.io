import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { calcToriwake, splitAmounts, ceilDiv, schedule, MAX_ROWS } from "../src/tools/zeikin-toriwake/calc.js";

const all12 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const defaults = [
  { name: "住民税", mode: "split", yearly: 120000, months: [6, 8, 10, 1] },
  { name: "固定資産税", mode: "split", yearly: 100000, months: [4, 7, 12, 2] },
  { name: "自動車税", mode: "split", yearly: 30500, months: [5] },
  { name: "国民年金", mode: "split", yearly: 204000, months: all12 },
];

test("ceilDiv", () => {
  assert.equal(ceilDiv(10, 3), 4);
  assert.equal(ceilDiv(9, 3), 3);
  assert.equal(ceilDiv(0, 5), 0);
});

test("等分の端数：早い月から1円ずつ、合計は年額に一致", () => {
  const a = splitAmounts(100000, [7, 1, 4]); // 並べ替え：1,4,7
  assert.deepEqual([a[0], a[3], a[6]], [33334, 33333, 33333]);
  assert.equal(a.reduce((x, y) => x + y, 0), 100000);
  const b = splitAmounts(10, [3, 9, 12]); // 3余り1
  assert.deepEqual([b[2], b[8], b[11]], [4, 3, 3]);
  const c = splitAmounts(5, [2, 6, 8]); // 1余り2
  assert.deepEqual([c[1], c[5], c[7]], [2, 2, 1]);
  assert.deepEqual(splitAmounts(0, [1, 2]), Array(12).fill(0));
});

test("初期の例：手計算（開始1月・残高0）", () => {
  const r = calcToriwake({ startMonth: 1, balance: 0, rows: defaults });
  assert.equal(r.valid, true);
  // 月別：1月 30000+17000, 2月 25000+17000, 3月 17000, 4月 25000+17000, 5月 30500+17000, 6月 30000+17000, ...
  assert.deepEqual(r.payments, [47000, 42000, 17000, 42000, 47500, 47000, 42000, 47000, 17000, 47000, 17000, 42000]);
  assert.equal(r.total, 454500);
  assert.equal(r.avgCeil, 37875); // 454500/12 = 37875
  assert.equal(r.minMonthly, 47000); // 1か月目：47000/1
  assert.equal(r.bindingMonth, 1);
  // 年額÷12 では 1月が不足（47000-37875=9125）、2月は 89000-75750=13250 不足
  assert.equal(r.shortages[0].month, 1);
  assert.equal(r.shortages[0].shortage, 9125);
  assert.equal(r.shortages[1].shortage, 13250);
  assert.equal(r.avgEnough, false);
  assert.equal(r.endBalance, 47000 * 12 - 454500);
});

test("残高があると最低額が下がる／各月で下回らない最小値", () => {
  const r = calcToriwake({ startMonth: 1, balance: 50000, rows: defaults });
  // 累計：47000,89000,106000,148000,195500,242500,284500,331500,348500,395500,412500,454500
  // (累計-50000)/k の切り上げ：0(→0),39000/2=19500,56000/3=18666.7→18667,98000/4=24500,145500/5=29100,
  // 192500/6=32083.3→32084,234500/7=33500,281500/8=35187.5→35188,298500/9=33166.7→33167,345500/10=34550,362500/11=32954.5→32955,404500/12=33708.3→33709
  assert.equal(r.minMonthly, 35188);
  assert.equal(r.bindingMonth, 8);
  // 条件確認：全月で after>=0、かつ1円下げると不足
  assert.ok(r.schedule.every((s) => s.after >= 0));
  const lower = schedule(r.payments, 50000, r.minMonthly - 1);
  assert.ok(lower.some((s) => s.after < 0));
});

test("残高が十分なら0円", () => {
  const r = calcToriwake({ startMonth: 1, balance: 500000, rows: defaults });
  assert.equal(r.minMonthly, 0);
  assert.equal(r.bindingMonth, null);
  assert.equal(r.endBalance, 500000 - 454500);
});

test("開始月を変えると12か月の並びと最低額が変わる（開始6月）", () => {
  const r = calcToriwake({ startMonth: 6, balance: 0, rows: defaults });
  assert.deepEqual(r.order, [6, 7, 8, 9, 10, 11, 12, 1, 2, 3, 4, 5]);
  assert.deepEqual(r.payments, [47000, 42000, 47000, 17000, 47000, 17000, 42000, 47000, 42000, 17000, 42000, 47500]);
  // 累計：47000,89000,136000,153000,200000,217000,259000,306000,348000,365000,407000,454500
  // /k 切り上げ：47000,44500,45334(136000/3=45333.3),38250,40000,36167(217000/6=36166.7),37000,38250,38667(348000/9=38666.7),36500,37000,37875
  assert.equal(r.minMonthly, 47000);
  assert.equal(r.bindingMonth, 6);
});

test("支払いが後半にあるとき：支払いのあるその月の取り分け後に払う", () => {
  const r = calcToriwake({ startMonth: 1, balance: 0, rows: [{ name: "x", mode: "split", yearly: 120000, months: [12] }] });
  assert.equal(r.minMonthly, 10000); // 12か月目に 120000 ÷ 12
  assert.equal(r.avgCeil, 10000);
  assert.equal(r.avgEnough, true);
  assert.equal(r.schedule[11].after, 0);
});

test("月ごとの直接入力（direct）と空欄の扱い", () => {
  const amounts = Array(12).fill("");
  amounts[2] = 1000;
  amounts[5] = 2500;
  const r = calcToriwake({ startMonth: 1, balance: 0, rows: [{ name: "保険", mode: "direct", amounts }] });
  assert.equal(r.valid, true);
  assert.equal(r.total, 3500);
  assert.equal(r.items[0].yearly, 3500);
  assert.deepEqual(r.items[0].months, [3, 6]);
  assert.equal(r.minMonthly, 584); // 1000/3→334、3500/6=583.3→584 の大きい方
  assert.equal(r.avgCeil, 292);
});

test("direct の最低額は最大値（3500/6 → 584）", () => {
  const amounts = Array(12).fill("");
  amounts[2] = 1000;
  amounts[5] = 2500;
  const r = calcToriwake({ startMonth: 1, balance: 0, rows: [{ name: "保険", mode: "direct", amounts }] });
  assert.equal(r.minMonthly, 584);
  assert.equal(r.bindingMonth, 6);
});

test("空欄の行は無視／全部空ならエラー", () => {
  const r = calcToriwake({ startMonth: 1, rows: [...defaults, { name: "", mode: "split", yearly: NaN, months: [] }, { name: "", mode: "direct", amounts: Array(12).fill(NaN) }] });
  assert.equal(r.valid, true);
  assert.equal(r.items.length, 4);
  assert.equal(calcToriwake({ startMonth: 1, rows: [] }).valid, false);
});

test("入力エラー", () => {
  const ok = { name: "a", mode: "split", yearly: 1000, months: [1] };
  assert.equal(calcToriwake({ startMonth: 0, rows: [ok] }).valid, false);
  assert.equal(calcToriwake({ startMonth: 13, rows: [ok] }).valid, false);
  assert.equal(calcToriwake({ startMonth: 1, balance: -1, rows: [ok] }).valid, false);
  assert.equal(calcToriwake({ startMonth: 1, balance: 1.5, rows: [ok] }).valid, false);
  assert.equal(calcToriwake({ startMonth: 1, balance: 2e9, rows: [ok] }).valid, false);
  assert.equal(calcToriwake({ startMonth: 1, rows: [{ ...ok, yearly: -1 }] }).valid, false);
  assert.equal(calcToriwake({ startMonth: 1, rows: [{ ...ok, yearly: 10.5 }] }).valid, false);
  assert.equal(calcToriwake({ startMonth: 1, rows: [{ ...ok, yearly: 2e9 }] }).valid, false);
  assert.equal(calcToriwake({ startMonth: 1, rows: [{ ...ok, months: [] }] }).valid, false);
  assert.equal(calcToriwake({ startMonth: 1, rows: [{ ...ok, months: [13] }] }).valid, false);
  assert.equal(calcToriwake({ startMonth: 1, rows: [{ ...ok, mode: "x" }] }).valid, false);
  assert.equal(calcToriwake({ startMonth: 1, rows: Array(MAX_ROWS + 1).fill(ok) }).valid, false);
  const a = Array(12).fill(""); a[0] = -5;
  assert.equal(calcToriwake({ startMonth: 1, rows: [{ name: "d", mode: "direct", amounts: a }] }).valid, false);
});

test("年額0円の行は月なしでも可、全体0なら最低額0", () => {
  const r = calcToriwake({ startMonth: 1, rows: [{ name: "a", mode: "split", yearly: 0, months: [] }] });
  assert.equal(r.valid, true);
  assert.equal(r.minMonthly, 0);
  assert.equal(r.total, 0);
});

test("画面の初めの例：国民年金は令和8年度の17,920円×12か月、本文の47,920円と合う", () => {
  const read = (f) => fs.readFileSync(new URL("../src/tools/zeikin-toriwake/" + f, import.meta.url), "utf8");
  const rows = [...read("ui.js").matchAll(/addRow\("([^"]+)", "split", (\d+), \[([\d, ]+)\], \[\]\);/g)].map((m) => ({ name: m[1], mode: "split", yearly: Number(m[2]), months: m[3].split(",").map(Number) }));
  assert.equal(rows.length, 4);
  assert.equal(rows[3].yearly, 17920 * 12);
  const r = calcToriwake({ startMonth: 1, balance: 0, rows });
  assert.equal(r.total, 465540); // 120000+100000+30500+215040
  assert.equal(r.avgCeil, 38795);
  assert.equal(r.minMonthly, 47920); // 1月：30000+17920
  assert.ok(read("body.html").includes("47,920円なら、1か月目の取り分けは47,920円以上") && read("body.html").includes("月17,920円"));
});
