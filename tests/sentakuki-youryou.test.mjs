import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { washer } from "../src/tools/sentakuki-youryou/calc.js";

const w = (people, times, extra = 1, blanket = false) => washer({ people, times, extra, blanket });
test("手計算", () => {
  assert.deepEqual([w(2, 3).load, w(2, 3).size], [8, 8]);
  assert.deepEqual([w(4, 7).size, w(4, 7, 1, true).size, w(4, 7, 1, true).byBlanket], [7, 8, true]);
  assert.deepEqual([w(3, 2).size, w(3, 2).enough, w(3, 3).size], [null, 3, 12]);
  assert.equal(w(2, 7, 0).size, 5);
});
test("足りる回数は、12kgに収まるいちばん少ない回数", () => {
  for (let p = 1; p <= 10; p++) for (const e of [0, 1, 2.5, 5]) {
    const n = w(p, 1, e).enough;
    assert.ok(w(p, n, e).size !== null);
    if (n > 1) assert.equal(w(p, n - 1, e).size, null);
  }
});
test("おかしな値", () => {
  for (const a of [[0, 3], [11, 3], [1.5, 3], [NaN, 3], [2, 0], [2, 22], [2, 2.5], [2, NaN], [2, 3, -1], [2, 3, 6], [2, 3, NaN]]) assert.equal(w(...a).valid, false);
});
test("早見表がグループ社長の表・計算と同じ", () => {
  const body = readFileSync(new URL("../src/tools/sentakuki-youryou/body.html", import.meta.url), "utf8");
  const rows = [...body.matchAll(/data-people="(\d)"><td>.*?<\/td>(.*?)<\/tr>/g)].map((m) => [+m[1], [...m[2].matchAll(/num">(.*?)</g)].map((x) => x[1])]);
  assert.deepEqual(rows.map((r) => r[1]), [["7kg", "5kg", "5kg", "5kg"], ["12kg", "8kg", "7kg", "5kg"], ["週3回に", "12kg", "10kg", "6kg"], ["週4回に", "週4回に", "12kg", "7kg"], ["週5回に", "週5回に", "週5回に", "10kg"], ["週6回に", "週6回に", "週6回に", "10kg"]]);
  for (const [p, cells] of rows) [2, 3, 4, 7].forEach((t, i) => { const r = w(p, t); assert.equal(cells[i], r.size ? `${r.size}kg` : `週${r.enough}回に`); });
});
