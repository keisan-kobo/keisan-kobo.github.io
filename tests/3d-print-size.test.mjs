import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { printSize, planeScale, maxLength, cell, SIZES } from "../src/tools/3d-print-size/calc.js";

const run = (a, b, c, margin = 5, own = null) => printSize({ a, b, c, margin, own });
const at = (r, s) => r.rows.find((x) => x.size === s);

test("検算：200×150×100", () => {
  const r = run(200, 150, 100);
  assert.deepEqual([at(r, 180).flat.pct, at(r, 180).any.pct], [85, 90]);
  assert.equal(r.first.size, 220);
  assert.equal(r.first.flat.state, "straight");
});

test("検算：280×20×20", () => {
  const r = run(280, 20, 20);
  assert.deepEqual([at(r, 220).flat.state, at(r, 220).flat.pct], ["no", 98]);
  assert.deepEqual([r.first.size, r.first.flat.state], [256, "diag"]);
});

test("検算：A4の板 210×297×5", () => {
  const r = run(210, 297, 5);
  assert.deepEqual([at(r, 256).flat.pct, at(r, 300).flat.pct, r.first.size], [82, 97, 350]);
  assert.deepEqual([r.firstAny.size, r.firstAny.low.state, r.firstAny.low.up], [256, "diag", 210]);
});

test("境目：ちょうどは入る、少しでも超えたら入らない", () => {
  for (const s of SIZES) {
    const m = s - 10;
    assert.equal(at(run(m, m, s), s).flat.state, "straight");
    assert.deepEqual([at(run(m + 0.01, m, 10), s).flat.state, at(run(m + 0.01, m, 10), s).flat.pct], ["no", 99]);
    assert.equal(at(run(10, 10, s + 0.01), s).flat.state, "no");
    const L = m * Math.SQRT2 - 20; // 斜めちょうど
    assert.equal(at(run(L, 20, 10), s).flat.state, "diag");
    assert.equal(at(run(L + 0.001, 20, 10), s).flat.state, "no");
  }
});

test("幅と奥行きの入れかえで同じ。3辺の順番を変えても「向きを変えてよい」は同じ", () => {
  for (const [a, b, c] of [[200, 150, 100], [280, 20, 20], [210, 297, 5], [333, 47, 260], [500, 400, 300]]) {
    const pick = (r) => r.rows.map((x) => [x.any.state, x.any.pct]);
    const base = run(a, b, c);
    assert.deepEqual(base.rows.map((x) => x.flat), run(b, a, c).rows.map((x) => x.flat));
    for (const p of [[a, c, b], [b, a, c], [b, c, a], [c, a, b], [c, b, a]]) assert.deepEqual(pick(run(...p)), pick(base));
  }
});

test("角度を総当たりした答えと、式の倍率が同じ（正方形でない造形面も）", () => {
  let seed = 7;
  const rnd = (lo, hi) => ((seed = (seed * 16807) % 2147483647), lo + ((hi - lo) * seed) / 2147483647);
  for (let i = 0; i < 300; i++) {
    const [p, q, w, d] = [rnd(5, 500), rnd(5, 500), rnd(100, 420), i % 2 ? 0 : rnd(100, 420)];
    const D = d || w;
    let best = 0;
    for (let k = 0; k <= 9000; k++) {
      const t = (k / 9000) * (Math.PI / 2);
      best = Math.max(best, Math.min(w / (p * Math.cos(t) + q * Math.sin(t)), D / (p * Math.sin(t) + q * Math.cos(t))));
    }
    const r = planeScale(p, q, w, D);
    const got = Math.max(r.straight, r.diag);
    assert.ok(got >= best - 1e-9 && got - best < best * 1e-3, `${p},${q},${w},${D}: ${got} ${best}`);
  }
});

test("案内する向きは、入るうちでいちばん低い向き。順番を変えても同じ", () => {
  for (const [a, b, c] of [[5, 10, 200], [10, 5, 200], [5, 20, 200], [20, 5, 200]]) assert.equal(run(a, b, c).firstAny.low.up, 5);
  const r = run(20, 20, 280);
  assert.deepEqual([r.first.size, r.firstAny.size, r.firstAny.low.up], [300, 256, 20]);
  assert.deepEqual([run(10, 10, 450).first, run(10, 10, 450).tall, run(10, 10, 501).tall], [null, "straight", "no"]);
});

test("自分の機種とおかしな値", () => {
  assert.equal(run(410, 400, 490, 5, { w: 420, d: 420, h: 500 }).own.flat.state, "straight");
  for (const x of [[0, 1, 1], [NaN, 1, 1], [1, 1, -1], [3001, 1, 1], [1e308, 1, 1], [1, 1, 1, 21], [1, 1, 1, -1], [1, 1, 1, NaN], [1, 1, 1, 5, { w: 200, d: NaN, h: 200 }], [1, 1, 1, 20, { w: 40, d: 200, h: 200 }]]) assert.equal(run(...x).valid, false);
  const big = run(3000, 3000, 3000);
  assert.equal(big.first, null);
  assert.equal(cell(at(big, 420).flat), "13%に縮小");
  assert.equal(at(run(1, 1, 1, 0), 180).flat.state, "straight");
});

test("早見表・冒頭・FAQの数字が計算と同じ", () => {
  const read = (f) => readFileSync(new URL("../src/tools/3d-print-size/" + f, import.meta.url), "utf8");
  const t = read("body.html").match(/id="hayami-table"[\s\S]*?<\/table>/)[0];
  const rows = [...t.matchAll(/<tr><td>(\d+)角.*?<\/tr>/g)].map((m) => [Number(m[1]), ...[...m[0].matchAll(/>(\d+)mm</g)].map((c) => Number(c[1]))]);
  assert.deepEqual(rows, SIZES.map((s) => [s, ...[20, 50, 100, 150].map((q) => maxLength(s, q, 5))]));
  // グループ社長の早見表
  assert.deepEqual(rows.map((r) => r.slice(1, 4)), [[220, 190, 170], [276, 246, 210], [327, 297, 247], [390, 360, 310], [460, 430, 380], [559, 529, 479]]);
  const m = JSON.parse(read("meta.json"));
  for (const x of [m.lead, m.description]) assert.ok(x.includes("180角で190mm、220角で246mm、256角で297mm"));
  assert.equal(at(run(200, 40, 10), 180).flat.state, "diag");
  assert.equal(at(run(200, 41, 10), 180).flat.state, "no");
});
