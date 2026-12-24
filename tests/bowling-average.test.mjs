import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { bowling, needTotal, gamesAt, floor2, ceil1 } from "../src/tools/bowling-average/calc.js";

const run = (o) => bowling({ games: 12, total: 2160, avg: null, target: 185, next: 3, pace: null, ...o });

test("手計算3例", () => {
  const a = run({ pace: 195 });
  assert.equal(a.need, 615); assert.equal(a.perGame, 205); assert.equal(a.now, 180); assert.equal(a.after, 185); assert.equal(a.paceGames, 6); assert.equal(a.status, "up");
  const b = run({ games: 20, total: 3300, target: 170, next: 4 });
  assert.equal(b.need, 780); assert.equal(b.perGame, 195);
  const c = run({ games: 5, total: 1000, target: 200 });
  assert.equal(c.need, 600); assert.equal(c.perGame, 200); assert.equal(c.status, "keep");
});

test("総当たり：必要点ちょうどで届き、1点少ないと届かない", () => {
  for (let g = 1; g <= 40; g += 3) for (let avg = 90; avg <= 270; avg += 17) for (const target of [150, 185.5, 200.25, 299]) for (const next of [1, 3, 7]) {
    const total = g * avg, r = run({ games: g, total, target, next });
    if (r.status === "impossible") { assert.ok(total + 300 * next < target * (g + next)); continue; }
    assert.ok(total + r.need >= target * (g + next) - 1e-9);
    if (r.need > 0) assert.ok(total + r.need - 1 < target * (g + next));
  }
});

test("届かない・300点ちょうど・目標300", () => {
  const r = run({ games: 50, total: 9000, target: 200, next: 3 }); // 差20×50＝1000点。300なら1ゲーム100点ずつ
  assert.equal(r.status, "impossible"); assert.equal(r.minGames, 10); assert.equal(r.after, floor2(9900 / 53));
  assert.equal(run({ games: 50, total: 9000, target: 200, next: 10 }).perGame, 300);
  assert.equal(run({ games: 50, total: 9000, target: 200, next: 10 }).status, "up");
  assert.equal(run({ target: 300 }).minGames, null);
  assert.equal(run({ total: 3600, target: 300 }).status, "keep");
});

test("見込みの平均：届かない・届いている・切り上げ", () => {
  assert.equal(gamesAt(12, 2160, 185, 185), null);
  assert.equal(gamesAt(12, 2160, 185, 170), null);
  assert.equal(gamesAt(12, 2220, 185, 100), 0);
  assert.equal(gamesAt(12, 2160, 185, 200), 4);
  assert.equal(gamesAt(12, 2160, 185, 199), 5); // 60÷14＝4.28…
});

test("アベで入れたとき：切り捨て・四捨五入どちらの表示でも合計が戻る", () => {
  assert.equal(run({ games: 3, total: null, avg: 166.66 }).total, 500);
  assert.equal(run({ games: 3, total: null, avg: 166.67 }).total, 500);
  assert.equal(run({ total: null, avg: 180 }).need, 615);
});

test("1ゲームでアベを1点上げる点数", () => {
  assert.equal(needTotal(10, 1800, 181, 1), 191);
  assert.equal(needTotal(30, 5400, 181, 1), 211);
});

test("丸めとおかしな値", () => {
  assert.equal(floor2(200 / 3), 66.66); assert.equal(floor2(182.3), 182.3); assert.equal(ceil1(205.01), 205.1); assert.equal(ceil1(205.1), 205.1);
  for (const o of [{ games: 0 }, { games: 1.5 }, { games: NaN }, { total: NaN }, { total: -1 }, { total: 3601 }, { total: 10.5 }, { target: 0 }, { target: NaN }, { games: 10001 }, { target: 301 }, { next: 0 }, { next: 2.5 }, { pace: NaN }, { pace: 301 }, { total: null, avg: NaN }, { total: null, avg: 301 }]) assert.equal(run(o).valid, false, JSON.stringify(o));
});

test("早見表が計算と同じ", () => {
  const body = readFileSync(new URL("../src/tools/bowling-average/body.html", import.meta.url), "utf8");
  const rows = [...body.matchAll(/<tr><td>(\d)点<\/td>(.*)<\/tr>/g)];
  assert.equal(rows.length, 3);
  for (const [, d, rest] of rows) {
    const v = [...rest.matchAll(/＋([\d.]+)点/g)].map((m) => Number(m[1]));
    assert.deepEqual(v, [10, 20, 50].map((g) => Math.ceil((d * g * 10) / 3) / 10));
  }
  assert.equal(needTotal(20, 3640, 185, 3), 615);
});
