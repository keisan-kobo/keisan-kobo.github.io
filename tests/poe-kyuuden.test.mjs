import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { poe, maxCount, classOf, CLASSES, MODELS } from "../src/tools/poe-kyuuden/calc.js";

const sw = { budget: 65, ports: 4, type: "poep", margin: 30 };
const run = (devices, o = {}) => poe({ devices: devices.map(([w, n]) => ({ w, n })), ...sw, ...o });

test("手計算：6W×4→31.2W／13W×3→50.7W／25.5W×3→99.45W（65Wで足りない）", () => {
  const a = run([[6, 4]], { budget: 63 });
  assert.equal(a.need, 31.2); assert.equal(a.status, "ok"); assert.equal(a.classSum, 28);
  const b = run([[13, 3]], { budget: 63 });
  assert.equal(b.need, 50.7); assert.equal(b.status, "ok"); assert.equal(b.classSum, 90); assert.equal(b.classOver, true);
  const c = run([[25.5, 3]]);
  assert.equal(c.need, 99.45); assert.equal(c.status, "ng"); assert.equal(c.over.sum, true);
  const d = run([[10, 2], [6, 2]]);
  assert.equal(d.sum, 32); assert.equal(d.need, 41.6); assert.equal(d.classSum, 44.8);
});

test("境目：ちょうど50Wは足りる、50.1Wは余裕不足、65Wは余裕不足、65.1Wは足りない", () => {
  const f = (w) => run([[w, 1]], { type: "poepp", budget: 26 }).status;
  assert.equal(f(20), "ok"); // 20×1.3＝26
  assert.equal(f(20.1), "tight"); assert.equal(f(26), "tight"); assert.equal(f(26.1), "ng");
  assert.equal(run([[12.5, 4]]).status, "ok"); // 50×1.3＝65
  assert.equal(run([[16.25, 4]]).status, "tight"); // 65
});

test("ポートの数と、1ポートの上限", () => {
  assert.equal(run([[3, 5]]).over.ports, true);
  assert.equal(run([[12.95, 1]], { type: "poe" }).status, "ok");
  assert.equal(run([[13, 1]], { type: "poe" }).over.port, true);
  assert.equal(run([[25.5, 1]]).status, "ok");
  assert.equal(run([[25.6, 1]]).status, "ng");
  assert.deepEqual(run([[25.6, 1]]).fits, []);
});

test("クラスの境目", () => {
  assert.deepEqual([3.84, 3.85, 6.49, 6.5, 12.95, 13, 25.5, 25.6, 40, 40.1, 51].map((w) => classOf(w)[2]), [1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6]);
});

test("型番の例は、どちらの数え方でも足りる物だけ", () => {
  assert.deepEqual(run([[13, 3]]).fits.map((m) => m.name), ["TL-SG1008MP", "GS316PP", "TL-SG1218MP"]); // クラスで90W
  assert.equal(run([[6, 6]]).fits[0].name, "TL-SG1210P"); // 6台・46.8W・42W
  assert.deepEqual(run([[25.5, 12]]).fits, []);
});

test("おかしな値", () => {
  assert.equal(run([[0, 0]]).valid, false);
  assert.equal(run([[0, 2]]).valid, false);
  assert.equal(run([[5, 1.5]]).valid, false);
  assert.equal(run([[-5, 1]]).valid, false);
  assert.equal(run([[52, 1]]).valid, false);
  assert.equal(run([[5, 1]], { budget: NaN }).valid, false);
  assert.equal(run([[5, 1]], { ports: 0 }).valid, false);
  assert.equal(run([[5, 1]], { margin: 101 }).valid, false);
  assert.equal(run([[5, 1], [NaN, 0]]).valid, true); // 使わない行
});

test("表・冒頭・説明文が計算と同じ", () => {
  const read = (f) => readFileSync(new URL("../src/tools/poe-kyuuden/" + f, import.meta.url), "utf8");
  const body = read("body.html"), meta = JSON.parse(read("meta.json"));
  const rows = (id) => [...body.match(new RegExp(`id="${id}"[\\s\\S]*?</table>`))[0].matchAll(/<tr><td>(.*?)<\/td>(.*?)<\/tr>/g)].map((m) => [m[1], ...[...m[2].matchAll(/>([\d.]+)[台Wまで]*</g)].map((c) => Number(c[1]))]);
  for (const [w, ...n] of rows("hayami-table")) assert.deepEqual(n, [63, 65, 83, 126].map((b) => maxCount(parseFloat(w), b)));
  assert.deepEqual(rows("model-table"), MODELS.map((m) => [`${m.maker}<br>${m.name}`, m.ports, m.budget, Math.floor(m.budget / 1.3 + 1e-9)]));
  assert.deepEqual(rows("class-table").map((r) => r.slice(1)), CLASSES.map(([a, b]) => [a, b]));
  assert.equal(maxCount(10, 65), 5); assert.equal(maxCount(5, 65), 10); assert.equal(maxCount(7, 65), 7); assert.equal(maxCount(25.5, 65), 1);
  for (const s of [meta.lead, meta.description]) assert.match(s, /65W.*50Wまで/);
});

test("クラスの枠で数えた台数（本文の「65Wで7Wか10Wなら4台」）と、60Wのときの46W", () => {
  for (const w of [7, 10]) {
    assert.equal(run([[w, 4]], { ports: 8 }).classOver, false);
    assert.equal(run([[w, 5]], { ports: 8 }).classOver, true);
  }
  assert.equal(Math.floor(60 / 1.3), 46);
});
