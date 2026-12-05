import test from "node:test";
import assert from "node:assert/strict";
import { TABLE, areaFromMl, mlFromRoom } from "../src/tools/kashitsuki-tatami/calc.js";

// JEMA「加湿器とは？」の表（画像、2026-12-06 目視）と Panasonic 仕様ページで突き合わせ
test("表：500mL/h は 木造 14m²・8.5畳、プレハブ 23m²・14畳", () => {
  const r = areaFromMl(500);
  assert.equal(r.exact, true);
  assert.deepEqual(r.lower.wood, { m2: 14, tatami: 8.5 });
  assert.deepEqual(r.lower.prefab, { m2: 23, tatami: 14 });
});

test("表：700mL/h は 木造 20m²・12畳、プレハブ 32m²・19畳（Panasonic FE-KFW07 と一致）", () => {
  const r = areaFromMl(700);
  assert.deepEqual(r.lower.wood, { m2: 20, tatami: 12 });
  assert.deepEqual(r.lower.prefab, { m2: 32, tatami: 19 });
});

test("表の全行（14行）", () => {
  assert.equal(TABLE.length, 14);
  const flat = TABLE.map((r) => [r.ml, r.wood.m2, r.wood.tatami, r.prefab.m2, r.prefab.tatami]);
  assert.deepEqual(flat, [
    [200, 6, 3, 9, 6], [250, 7, 4, 11, 7], [300, 8, 5, 14, 8], [350, 10, 6, 16, 10], [400, 11, 7, 18, 11],
    [450, 13, 8, 21, 13], [500, 14, 8.5, 23, 14], [600, 17, 10, 27, 17], [700, 20, 12, 32, 19],
    [800, 22, 13.5, 37, 22], [900, 25, 15, 41, 25], [1000, 28, 17, 46, 28], [1200, 34, 20, 55, 33], [1500, 42, 25, 69, 42],
  ]);
});

test("表の値は増え続ける（読み間違いの検出）", () => {
  for (let i = 1; i < TABLE.length; i++) {
    assert.ok(TABLE[i].ml > TABLE[i - 1].ml);
    for (const t of ["wood", "prefab"]) {
      assert.ok(TABLE[i][t].m2 > TABLE[i - 1][t].m2);
      assert.ok(TABLE[i][t].tatami > TABLE[i - 1][t].tatami);
    }
  }
});

test("行の間（550mL/h）→ 下の行 500 と上の行 600", () => {
  const r = areaFromMl(550);
  assert.equal(r.exact, false);
  assert.equal(r.lower.ml, 500);
  assert.equal(r.upper.ml, 600);
});

test("範囲外（199・1501）と不正な入力", () => {
  assert.equal(areaFromMl(199).out, true);
  assert.equal(areaFromMl(1501).out, true);
  assert.equal(areaFromMl(200).out, false);
  assert.equal(areaFromMl(1500).out, false);
  assert.equal(areaFromMl(0).valid, false);
  assert.equal(areaFromMl(NaN).valid, false);
});

test("部屋 → 必要な加湿能力：木造 10畳 → 600、木造 8.5畳 → 500、洋室 14畳 → 500", () => {
  assert.equal(mlFromRoom(10, "tatami", "wood").row.ml, 600);
  assert.equal(mlFromRoom(8.5, "tatami", "wood").row.ml, 500);
  assert.equal(mlFromRoom(8.6, "tatami", "wood").row.ml, 600);
  assert.equal(mlFromRoom(14, "tatami", "prefab").row.ml, 500);
  assert.equal(mlFromRoom(23, "m2", "prefab").row.ml, 500);
  assert.equal(mlFromRoom(24, "m2", "prefab").row.ml, 600);
});

test("部屋が表の最大を超える／不正な入力", () => {
  assert.equal(mlFromRoom(26, "tatami", "wood").over, true);
  assert.equal(mlFromRoom(25, "tatami", "wood").row.ml, 1500);
  assert.equal(mlFromRoom(0, "tatami", "wood").valid, false);
  assert.equal(mlFromRoom(8, "tsubo", "wood").valid, false);
  assert.equal(mlFromRoom(8, "tatami", "x").valid, false);
});
