import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { one, compare, toBase, usesPerYear } from "../src/tools/portable-power-jumyou-cost/calc.js";

const r1 = (n) => Math.round(n * 10) / 10;
const m = (price, wh, cycles, retain, name = "x") => ({ name, price, wh, cycles, retain });

test("でんげんラボの記事の値と一致する（別に計算ずみの3例）", () => {
  for (const [a, n, k] of [[m(77000, 1024, 6000, "70"), 4000, 20.9], [m(69000, 1024, 4000, "80"), 4000, 18.7], [m(110000, 2048, 4000, "70"), 2667, 22.4]]) {
    const x = one(a, 365);
    assert.equal(Math.round(x.n80), n);
    assert.equal(r1(x.perKwh), k);
  }
  assert.equal(r1(one(m(77000, 1024, 6000, "70"), 365).perUse), 19.3); // 77000÷4000＝19.25
});

test("残容量の換算：80%はそのまま、70%は3分の2、60%は半分", () => {
  assert.deepEqual([toBase(3000, 80), toBase(3000, 70), toBase(3000, 60)], [3000, 2000, 1500]);
});

test("1年の回数", () => {
  assert.equal(usesPerYear("daily", ""), 365);
  assert.equal(usesPerYear("week", 3.5), 182);
  assert.equal(usesPerYear("year", 6), 6);
  assert.equal(usesPerYear("week", ""), null);
  for (const bad of [0, -1, NaN]) assert.ok(Number.isNaN(usesPerYear("year", bad)));
});

test("年数：ちょうど10年は出す、10年をこえたら「10年以上」で10年分の金額を出す", () => {
  const at = one(m(80000, 1000, 3650, "80"), 365);
  assert.equal(at.years, 10);
  assert.equal(at.over, false);
  assert.equal(at.perKwh10, null);
  const over = one(m(80000, 1000, 3651, "80"), 365);
  assert.equal(over.over, true);
  assert.ok(Math.abs(over.perKwh10 / over.perKwh - 1) < 1e-3); // 境目でつながる
  // 週2回：10年で1,040回、残容量は94.8%まで、平均97.4%。80000÷(1×1040×0.974)＝78.98
  assert.equal(r1(one(m(80000, 1000, 4000, "80"), 104).perKwh10), 79);
  assert.equal(one(m(80000, 1000, 4000, "80"), null).years, null);
});

test("順位：1kWhあたりの安い順、同じなら同じ順位、分からない機種は入れない", () => {
  const r = compare({ unit: "daily", machines: [m(80000, 1000, 6000, "70", "a"), m(80000, 1000, 4000, "80", "b"), m(1, 1000, 9999, "unknown", "c")] });
  assert.deepEqual(r.ranked.map((x) => [x.name, x.rank]), [["a", 1], ["b", 1]]);
  assert.equal(r.items[2].status, "unknown");
  assert.equal(r.items[2].rank, undefined);
  assert.deepEqual(compare({ unit: "daily", machines: [m(90000, 1000, 4000, "80", "a"), m(80000, 1000, 4000, "80", "b")] }).best.map((x) => x.name), ["b"]);
});

test("順位は10年までに使う分で付ける（使い切れない回数の多さで1位にしない）", () => {
  const go = (unit, count, ...machines) => compare({ unit, count, machines }).ranked.map((x) => [x.name, r1(x.cost)]);
  assert.deepEqual(go("week", 2, m(100000, 1000, 6000, "80", "a"), m(70000, 1000, 4000, "80", "b")), [["b", 69.1], ["a", 97.8]]);
  assert.deepEqual(go("daily", "", m(100000, 1000, 6000, "80", "a"), m(60000, 1000, 3000, "80", "b")), [["b", 22.2], ["a", 29.2]]);
  // 画面の金額が同じなら同じ順位
  assert.deepEqual(compare({ unit: "daily", machines: [m(60000, 1000, 3000, "80"), m(60010, 1000, 3000, "80")] }).ranked.map((x) => x.rank), [1, 1]);
});

test("容量が違う機種は、同じ量の電気を使うとして比べる", () => {
  const r = compare({ unit: "week", count: 2, machines: [m(150000, 2000, 4000, "80", "大"), m(75000, 1000, 4000, "80", "小")] });
  assert.deepEqual(r.ranked.map((x) => [x.name, x.uses, r1(x.cost)]), [["小", 104, 74], ["大", 52, 146.1]]);
  assert.equal(r.mixed, true);
  // 分からない機種の容量は、回数の基準にしない
  assert.equal(compare({ unit: "week", count: 2, machines: [m(9, 100, 1, "unknown"), m(75000, 1000, 4000, "80")] }).ranked[0].uses, 104);
});

test("空欄・おかしな値", () => {
  assert.equal(one(m("", "", "", "80"), 1).status, "skip");
  assert.deepEqual(one(m(80000, "", "", "80"), 1).bad, ["容量", "サイクル回数"]);
  assert.deepEqual(one(m(0, -5, NaN, "80"), 1).bad, ["価格", "容量", "サイクル回数"]);
  assert.equal(one(m(80000, 1000, "", "unknown"), 1).status, "unknown");
  assert.equal(one(m(80000, 1000, -1, "unknown"), 1).status, "incomplete");
  assert.equal(one(m(80000, 1000, 4000, ""), 1).noRetain, true);
  assert.deepEqual(compare({ unit: "week", count: "", machines: [] }).ranked, []);
});

test("ページの例・早見表・説明文の数字が計算と同じ", () => {
  const read = (f) => readFileSync(new URL("../src/tools/portable-power-jumyou-cost/" + f, import.meta.url), "utf8");
  const body = read("body.html");
  assert.equal(r1(one(m(80000, 1000, 6000, "70"), 1).perKwh), 22.2);
  assert.equal(r1(one(m(75000, 1000, 4000, "80"), 1).perKwh), 20.8);
  assert.deepEqual(compare({ unit: "week", count: 2, machines: [m(80000, 1000, 6000, "70"), m(75000, 1000, 4000, "80")] }).ranked.map((x) => Math.round(x.cost)), [74, 79]);
  for (const s of ["約22.2円", "約20.8円", "約79円と約74円"]) assert.ok(body.includes(s), s);
  const rows = [...body.matchAll(/<tr><td class="num">([\d,]+)回<\/td><td class="num">([\d,]+)回<\/td><td class="num">([\d,]+)回<\/td><td class="num">([\d,]+)回/g)].map((a) => a.slice(1).map((s) => Number(s.replace(/,/g, ""))));
  assert.equal(rows.length, 6);
  for (const [c, ...v] of rows) assert.deepEqual(v, [80, 70, 60].map((p) => Math.round(toBase(c, p))));
  const meta = JSON.parse(read("meta.json"));
  for (const t of [meta.description, meta.lead]) assert.match(t, /70%で6,000回.*仮定すると、80%までは約4,000回/);
});
