import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { bombe, guide, floor1, USES, CAN_G } from "../src/tools/cassette-bombe-nanbon/calc.js";

const base = { people: 2, days: 7, stock: 3, temp: 10, sets: 1, counts: { meal: 3, noodle: 0, drink: 3, water: 3 } };
test("手計算の例", () => {
  const a = bombe({ ...base, temp: 25 });
  assert.ok(Math.abs(a.dayG - 230.1) < 1e-9);
  assert.deepEqual([a.use, a.guide], [7, 12]);
  const b = bombe(base);
  assert.ok(Math.abs(b.dayG - 320.7) < 1e-9);
  assert.deepEqual([b.use, b.need, b.buy], [9, 12, 9]);
  assert.equal(floor1(b.guideDays), 1.7);
  assert.equal(floor1(b.useDays), 2.3); // 750 ÷ 320.7
  assert.equal(bombe({ ...base, temp: 25, counts: { meal: 3 } }).use, 4); // 991.2g
  assert.equal(guide(4, 7), 24);
});
test("使い方のほうが多いときは、そちらに合わせる。使い方が空なら目安だけ", () => {
  const a = bombe({ ...base, sets: 2 });
  assert.deepEqual([a.use, a.need, a.buy], [18, 18, 15]);
  const z = bombe({ ...base, counts: {} });
  assert.deepEqual([z.use, z.useDays, z.need], [null, null, 12]);
  assert.equal(bombe({ ...base, stock: 99 }).buy, 0);
});
test("おかしな値", () => {
  for (const x of [{ people: 0 }, { people: 1.5 }, { people: 51 }, { days: 0 }, { days: 91 }, { stock: -1 }, { stock: NaN }, { sets: 0 }, { sets: 26 }, { counts: { meal: 21 } }, { counts: { drink: 0.5 } }, { counts: { water: NaN } }]) assert.equal(bombe({ ...base, ...x }).valid, false);
});
test("早見表と実験の表が、計算の元の数字と同じ", () => {
  const body = readFileSync(new URL("../src/tools/cassette-bombe-nanbon/body.html", import.meta.url), "utf8");
  const t = (id) => body.match(new RegExp(`id="${id}"[\\s\\S]*?</table>`))[0];
  const rows = [...t("hayami-table").matchAll(/<tr><td>(\d)人<\/td>(.*?)<\/tr>/g)].map((m) => [Number(m[1]), ...[...m[2].matchAll(/>([\d.]+)[本日]/g)].map((c) => Number(c[1]))]);
  assert.deepEqual(rows, [1, 2, 3, 4, 5].map((p) => [p, guide(p, 3), guide(p, 7), guide(p, 14), floor1((3 * 7) / (6 * p))]));
  const gas = [...t("gas-table").matchAll(/>([\d.]+)g<br><span class="small">(\d+)回/g)].map((m) => [Number(m[1]), Number(m[2])]);
  assert.deepEqual(gas, Object.values(USES).flatMap((u) => [u.g[25], u.g[10]].map((g) => [g, Math.floor(CAN_G / g)])));
});
