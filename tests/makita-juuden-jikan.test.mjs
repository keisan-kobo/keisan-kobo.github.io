import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { juuden, hm, FULL, QUICK_RF, LONGEST, BATTERIES, CHARGERS } from "../src/tools/makita-juuden-jikan/calc.js";

test("手計算3例", () => {
  assert.equal(juuden({ BL1860B: 2 }).total.DC18SD, 260);
  assert.equal(juuden({ BL1860B: 2 }).total.DC18RF, 80);
  assert.equal(juuden({ BL1830B: 3 }).total.DC18RC, 66);
  assert.equal(juuden({ BL1860B: 2, BL1830B: 1 }).total.DC18RC, 132);
});

test("時間の書き方", () => {
  assert.deepEqual([24, 59, 60, 80, 260, 12870].map(hm), ["約24分", "約59分", "約1時間", "約1時間20分", "約4時間20分", "約214時間30分"]);
});

test("境目とおかしな値", () => {
  assert.equal(juuden({}).valid, false);
  assert.equal(juuden({ BL1860B: 0 }).valid, false);
  assert.equal(juuden({ BL1860B: 99 }).total.DC18SD, 12870);
  for (const c of [100, -1, 1.5, NaN]) assert.equal(juuden({ BL1860B: 1, BL1820B: c }).valid, false);
});

test("実用充電はフルより短く、最長はフルより長い（混ぜていないこと）", () => {
  for (const b of BATTERIES) {
    if (QUICK_RF[b]) assert.ok(QUICK_RF[b] < FULL.DC18RF[b]);
    assert.ok(LONGEST[b] > FULL.DC18RC[b]);
  }
});

test("早見表が計算の元の数字と同じ", () => {
  const body = readFileSync(new URL("../src/tools/makita-juuden-jikan/body.html", import.meta.url), "utf8");
  const cells = (id) => [...body.match(new RegExp(`id="${id}"[\\s\\S]*?</table>`))[0].matchAll(/<tr><td>(BL\w+).*?<\/tr>/g)].map((m) => [m[1], ...[...m[0].matchAll(/class="num">(?:約(\d+)分|記載なし)/g)].map((c) => (c[1] ? Number(c[1]) : null))]);
  assert.deepEqual(cells("hayami-table"), BATTERIES.map((b) => [b, ...CHARGERS.map((c) => FULL[c][b])]));
  assert.deepEqual(cells("rf-table"), BATTERIES.map((b) => [b, QUICK_RF[b], FULL.DC18RF[b], LONGEST[b]]));
});
