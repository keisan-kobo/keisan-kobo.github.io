import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { marunoko, cellText, judge, CLASSES, ROWS } from "../src/tools/marunoko-kirikomi/calc.js";

const st = (thick, angle) => marunoko({ thick, angle }).classes.map((c) => [c.state, c.margin]);

test("検算3例と境目", () => {
  assert.deepEqual(st(38, 90)[0], ["ok", 19]);
  assert.deepEqual(st(38, 45), [["zero", 0], ["ok", 8], ["ok", 8]]);
  assert.deepEqual(st(89, 90), [["no", -32], ["no", -23], ["no", -21]]);
  assert.deepEqual(st(66, 90), [["no", -9], ["zero", 0], ["ok", 2]]);
});

test("余り0は「切れる」に数えない", () => {
  const r = marunoko({ thick: 46, angle: 45 });
  assert.deepEqual(r.okNames, []);
  assert.deepEqual(r.zeroNames, ["66／46", "68／46"]);
  assert.equal(cellText(judge(38, 38)), "△ 余り0mm");
});

test("0.1mm の差でも取り違えない", () => {
  assert.deepEqual(judge(38, 37.9), { margin: 0.1, state: "ok" });
  assert.deepEqual(judge(38, 38.1), { margin: -0.1, state: "no" });
});

test("自分の機種の深さ", () => {
  assert.deepEqual(marunoko({ thick: 38, angle: 45, own: 37 }).own, { depth: 37, margin: -1, state: "no" });
  assert.equal(marunoko({ thick: 38, angle: 45 }).own, null);
});

test("おかしな値", () => {
  for (const x of [{ thick: 0 }, { thick: NaN }, { thick: -5 }, { angle: 60 }, { own: 0 }, { own: NaN }]) assert.equal(marunoko({ thick: 38, angle: 90, ...x }).valid, false);
  assert.equal(marunoko({ thick: 100000, angle: 90 }).okNames.length, 0);
});

test("早見表が計算と同じ", () => {
  const body = readFileSync(new URL("../src/tools/marunoko-kirikomi/body.html", import.meta.url), "utf8");
  for (const angle of [90, 45]) {
    const t = body.match(new RegExp(`id="hayami-${angle}"[\\s\\S]*?</table>`))[0];
    const rows = [...t.matchAll(/<tr><td>(\d+)mm.*?<\/tr>/g)].map((m) => [Number(m[1]), ...[...m[0].matchAll(/<td>([○△×])<br>([^<]*)</g)].map((c) => `${c[1]} ${c[2]}`)]);
    assert.deepEqual(rows, ROWS.map((thick) => [thick, ...marunoko({ thick, angle }).classes.map(cellText)]));
    assert.deepEqual([...t.matchAll(/深さ(\d+)mm/g)].map((m) => Number(m[1])), CLASSES.map((c) => c["d" + angle]));
  }
});
