import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { calcStock, ceilQty } from "../src/tools/bousai-bichiku/calc.js";

test("水：1人1日3L（公式の例 大人2人・1週間 → 42L、2Lで21本）", () => {
  const r = calcStock(2, 7);
  assert.equal(r.valid, true);
  assert.equal(r.waterL, 42);
  assert.equal(r.bottles, 21);
  assert.equal(r.drinkL, 14);
  assert.equal(r.drinkBottles, 7);
  assert.equal(r.boxes, 4); // 21本 ÷ 6本入り = 3.5 → 4
});

test("端数は切り上げ（3人3日 = 27L → 14本）", () => {
  const r = calcStock(3, 3);
  assert.equal(r.waterL, 27);
  assert.equal(r.bottles, 14);
});

test("食料：公式の例（2人・7日）はそのまま、1人1日は 1/14", () => {
  const ex = calcStock(2, 7);
  assert.deepEqual(ex.items.map((i) => i.qty), [2, 4, 6, 6, 18, 6, 18]);
  const one = calcStock(1, 1);
  assert.deepEqual(one.items.map((i) => i.qty), [1, 1, 1, 1, 2, 1, 2]);
  const four = calcStock(4, 14); // 4倍
  assert.deepEqual(four.items.map((i) => i.qty), [8, 16, 24, 24, 72, 24, 72]);
});

test("不正な入力", () => {
  for (const [p, d] of [[0, 7], [-1, 7], [2, 0], [2, -3], [1.5, 3], [2, 2.5], [NaN, 3], [2, NaN]]) {
    assert.equal(calcStock(p, d).valid, false, `${p},${d}`);
  }
});

test("ceilQty は浮動小数点の誤差を吸収", () => {
  assert.equal(ceilQty(0.1 * 3 * 10), 3); // 3.0000000000000004
  assert.equal(ceilQty(13.5), 14);
});

test("早見表（静的HTML）と冒頭の答えが計算と一致", () => {
  const read = (f) => fs.readFileSync(new URL("../src/tools/bousai-bichiku/" + f, import.meta.url), "utf8");
  const rows = [...read("body.html").matchAll(/<tr data-people="(\d+)"><td[^>]*>\d+人<\/td>(.*?)<\/tr>/g)];
  assert.deepEqual(rows.map((r) => Number(r[1])), [1, 2, 3, 4, 5]);
  for (const [, p, cells] of rows) {
    const got = [...cells.matchAll(/<strong>(\d+)L<\/strong><br>（(\d+)本）/g)].map((g) => [Number(g[1]), Number(g[2])]);
    assert.deepEqual(got, [3, 7, 14].map((d) => { const r = calcStock(Number(p), d); return [r.waterL, r.bottles]; }));
  }
  const { lead, description } = JSON.parse(read("meta.json"));
  for (const s of [lead, description]) assert.ok(s.includes("9L（2Lペットボトル5本）") && s.includes("21L（11本）"));
  assert.ok(lead.includes("84L（42本）"));
  assert.deepEqual([calcStock(1, 3).bottles, calcStock(1, 7).bottles, calcStock(4, 7).bottles], [5, 11, 42]);
});
