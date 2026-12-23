import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { curtain } from "../src/tools/curtain-size/calc.js";

const c = (type, rail, height, ease = 1.05) => curtain({ type, rail, height, ease });
const pick = (r) => [r.width, r.panels, r.fit];
test("手計算3例", () => {
  assert.deepEqual(pick(c("floor", 180, 201)), [100, 2, 200]);
  assert.deepEqual(pick(c("koshi", 160, 120)), [100, 2, 135]);
  const o = c("floor", 260, 220);
  assert.deepEqual(pick(o), [150, 2, null]);
  assert.deepEqual([o.shorter, o.longer], [{ len: 200, diff: -20 }, null]);
});
test("幅の区切り", () => {
  assert.deepEqual([95, 96, 190, 191, 285, 286].map((r) => { const x = c("floor", r, 201); return [x.width, x.panels]; }), [[100, 1], [100, 2], [100, 2], [150, 2], [150, 2], [null, 0]]);
  assert.equal(c("floor", 194, 201, 1.03).width, 100);
});
test("床まで下げる窓は、床に付く丈を選ばない", () => {
  for (let h = 100; h <= 260; h += 0.5) {
    const r = c("floor", 180, h);
    if (r.fit !== null) assert.ok(h - r.fit >= 0.5 && h - r.fit <= 2, String(h));
    else assert.ok(r.shorter || r.longer);
  }
  assert.equal(c("floor", 180, 200).fit, null);
  assert.deepEqual(c("floor", 180, 200).longer, { len: 200, diff: 0 });
  assert.deepEqual(c("koshi", 180, 100).shorter, { len: 110, diff: 10 });
});
test("おかしな値", () => {
  for (const [r, h] of [[NaN, 201], [0, 201], [29, 201], [601, 201], [180, NaN], [180, 2], [180, 401], [1800, 201]]) assert.equal(c("floor", r, h).valid, false);
});
test("早見表が計算と同じ", () => {
  const body = readFileSync(new URL("../src/tools/curtain-size/body.html", import.meta.url), "utf8");
  const w = [...body.matchAll(/data-rail="(\d+)"><td>.*?num">([\d.]+)cm<\/td><td>(.*?)</g)];
  assert.equal(w.length, 10);
  for (const [, rail, need, txt] of w) {
    const r = c("floor", +rail, 201);
    assert.ok(Math.abs(r.need - need) <= 0.051);
    assert.equal(txt, r.width ? `幅${r.width}を${r.panels}枚` : "オーダー");
  }
  for (const [attr, type, n] of [["floor", "floor", 7], ["koshi", "koshi", 5]]) {
    const rows = [...body.matchAll(new RegExp(`data-${attr}="(\\d+)"><td>.*?num">.*?</td><td>(.*?)</td>`, "g"))];
    assert.equal(rows.length, n);
    for (const [, h, txt] of rows) {
      const r = c(type, 180, +h);
      if (r.fit !== null) assert.equal(txt, `${r.fit}cm`);
      else { assert.ok(txt.startsWith("なし")); for (const x of [r.shorter, r.longer]) if (x) assert.ok(txt.includes(`${x.len}は`) && txt.includes(`${Math.abs(x.diff)}cm`), txt); }
    }
  }
});
