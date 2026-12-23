import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stove, hm, floor1, ceil, MODELS } from "../src/tools/cassette-stove-jikan/calc.js";

const base = { minutes: 200, hours: 3, stock: 6, days: 30 };
test("手計算3例", () => {
  const a = stove({ ...base, minutes: 100, hours: 4 });
  assert.ok(Math.abs(a.perDay - 2.4) < 1e-12);
  assert.equal(a.month, 72);
  assert.equal(floor1(stove(base).haveDays), 6.6);
  assert.equal(stove(base).month, 27);
  assert.equal(stove({ ...base, minutes: 220, hours: 5, days: 7 }).month, 10);
});
test("お金は値段を入れたときだけ、足りない本数", () => {
  assert.equal(stove(base).cost, null);
  assert.equal(stove({ ...base, price: 150 }).cost, 4050);
  assert.deepEqual([stove(base).short, stove({ ...base, stock: 27 }).short, stove({ ...base, stock: 99 }).short], [21, 0, 0]);
});
test("おかしな値と境目", () => {
  for (const x of [{ minutes: 0 }, { minutes: NaN }, { minutes: 1441 }, { hours: 0 }, { hours: 24.1 }, { stock: -1 }, { stock: 1.5 }, { stock: 1000 }, { days: 0 }, { days: 32 }, { price: 0 }, { price: NaN }, { price: 10001 }]) assert.equal(stove({ ...base, ...x }).valid, false);
  assert.equal(stove({ ...base, hours: 24, stock: 0 }).haveDays, 0);
  assert.deepEqual([200, 230, 60, 45].map(hm), ["3時間20分", "3時間50分", "1時間", "45分"]);
});
test("早見表が計算と同じ", () => {
  const body = readFileSync(new URL("../src/tools/cassette-stove-jikan/body.html", import.meta.url), "utf8");
  const rows = [...body.matchAll(/<tr data-min="(\d+)" data-hours="(\d+)">.*?num">([\d.]+)本.*?num">([\d.]+)日.*?num">(\d+)本/g)].map((m) => m.slice(1).map(Number));
  assert.equal(rows.length, 12);
  for (const [min, h, d, three, month] of rows) {
    const r = stove({ minutes: min, hours: h, stock: 3, days: 30 });
    assert.ok(Object.values(MODELS).some((m) => m.min === min));
    assert.deepEqual([d, three, month], [Math.round(r.perDay * 10) / 10, floor1(r.haveDays), ceil(r.perDay * 30)]);
  }
});
