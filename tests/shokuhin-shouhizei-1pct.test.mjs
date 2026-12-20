import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { foodTaxCut, taxCut, roundTo, OLD_RATE, NEW_RATE, PERIOD_MONTHS } from "../src/tools/shokuhin-shouhizei-1pct/calc.js";
import { fromExcl } from "../src/tools/zeikomi/calc.js";

const read = (f) => fs.readFileSync(new URL("../src/tools/shokuhin-shouhizei-1pct/" + f, import.meta.url), "utf8");
const yen = (n) => roundTo(n).toLocaleString("ja-JP");
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);

test("手計算：税込80,000円 → 月5,185円・年62,222円・2年124,444円", () => {
  assert.deepEqual([OLD_RATE, NEW_RATE, PERIOD_MONTHS], [8, 1, 24]);
  const r = foodTaxCut({ food: 80000 });
  assert.deepEqual([roundTo(r.month), roundTo(r.year), roundTo(r.total)], [5185, 62222, 124444]);
  assert.equal(roundTo(r.ratio * 100, 2), 6.48);
  close(r.after, 80000 / 1.08 * 1.01);
});

test("国税庁 Q&A の例と一致：10,800円（8%）→10,100円（1%）で700円、216円→202円", () => {
  close(taxCut(10800), 700);
  close(taxCut(216), 14);
});

test("酒と外食は減る額に入らない", () => {
  const r = foodTaxCut({ food: 80000, drink: 5000, eatOut: 15000 });
  assert.deepEqual([r.target, r.other], [60000, 20000]);
  close(r.month, taxCut(60000));
  assert.equal(foodTaxCut({ food: 20000, drink: 5000, eatOut: 15000 }).month, 0);
});

test("入力チェック", () => {
  assert.equal(foodTaxCut({ food: 50000, drink: "", eatOut: "" }).valid, true);
  for (const bad of [{ food: "" }, { food: 0 }, { food: -1 }, { food: "a" }, { food: 10000001 }, { food: 1000, drink: -1 }, { food: 1000, eatOut: "x" }, { food: 1000, drink: 600, eatOut: 500 }])
    assert.equal(foodTaxCut(bad).valid, false, JSON.stringify(bad));
});

test("早見表・商品の表（静的HTML）が計算と一致する", () => {
  const html = read("body.html");
  const rows = [...html.matchAll(/<tr data-food="(\d+)"><td>(\d+)万円<\/td><td class="num">([\d,]+)円<\/td><td class="num">([\d,]+)円<\/td><td class="num">([\d,]+)円<\/td><\/tr>/g)];
  assert.deepEqual(rows.map((r) => r[1]), ["30000", "50000", "80000", "100000"]);
  for (const [, a, man, ...v] of rows) {
    const r = foodTaxCut({ food: Number(a) });
    assert.equal(Number(man) * 10000, Number(a));
    assert.deepEqual(v, [yen(r.month), yen(r.year), yen(r.total)]);
  }
  const items = [...html.matchAll(/<tr data-item="(\d+)"><td>([\d,]+)円<\/td><td class="num">([\d,]+)円<\/td><td class="num">([\d,]+)円<\/td><td class="num">([\d,]+)円<\/td><\/tr>/g)];
  assert.equal(items.length, 3);
  for (const [, e, ...v] of items) {
    const a = fromExcl(Number(e), 8).incl;
    const b = fromExcl(Number(e), 1).incl;
    assert.deepEqual(v, [yen(Number(e)), yen(a), yen(b), yen(a - b)]);
  }
});

test("冒頭と本文の初めに「値札がそのとおり下がるとは限らない」と期間を書き、数字が計算と一致する", () => {
  const m = JSON.parse(read("meta.json"));
  const html = read("body.html");
  const r = foodTaxCut({ food: 80000 });
  assert.ok(m.lead.includes(`月に約${yen(r.month)}円、1年で約${yen(r.year)}円`) && m.lead.includes("下がるとは限りません"));
  assert.ok(m.description.includes(`月に約${yen(r.month)}円`) && m.description.includes("下がるとは限りません"));
  const top = html.slice(0, html.indexOf("<form"));
  assert.ok(top.includes("下がるとは限りません") && top.includes("2029年3月31日まで"));
  for (const w of ["必ず安くなる", "お得", "得をする", "買いだめ"]) assert.ok(!(html + JSON.stringify(m)).includes(w), w);
});
