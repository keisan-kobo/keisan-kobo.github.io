import test from "node:test";
import assert from "node:assert/strict";
import { CAPACITY_TABLE, TATAMI_M2, recommend, kwToTatami, catalogReading, toTatami } from "../src/tools/aircon-tatami/calc.js";

// Panasonic「エアコンの選び方ガイド」の表（2026-12-06 目視）
test("表：冷房時おもに畳数の目安と能力", () => {
  assert.deepEqual(
    CAPACITY_TABLE.map((r) => [r.tatami, r.kw]),
    [[6, 2.2], [8, 2.5], [10, 2.8], [12, 3.6], [14, 4.0], [18, 5.6], [20, 6.3], [23, 7.1], [26, 8.0], [29, 9.0]]
  );
});

test("1畳＝1.62m²（tatami-m2 の不動産広告の基準と同じ）", () => {
  assert.equal(TATAMI_M2, 1.62);
  assert.equal(toTatami(9.72, "m2"), 6);
  assert.equal(toTatami(8, "tatami"), 8);
});

test("8畳 → 最小 8畳用 2.5kW、1〜2つ上は 10畳 2.8kW〜12畳 3.6kW", () => {
  const r = recommend({ value: 8, unit: "tatami", structure: "rc" });
  assert.equal(r.valid, true);
  assert.equal(r.min.kw, 2.5);
  assert.equal(r.margin.lo.tatami, 10);
  assert.equal(r.margin.hi.tatami, 12);
  assert.equal(r.cond, null);
});

test("部屋の畳数が表の行の間（7畳）→ 次の行（8畳）", () => {
  assert.equal(recommend({ value: 7, unit: "tatami", structure: "wood" }).min.tatami, 8);
  assert.equal(recommend({ value: 6, unit: "tatami", structure: "wood" }).min.tatami, 6);
  assert.equal(recommend({ value: 6.01, unit: "tatami", structure: "wood" }).min.tatami, 8);
});

test("m² 入力：9.72m²＝6畳 → 6畳用。10m² は 6.17畳なので 8畳用", () => {
  assert.equal(recommend({ value: 9.72, unit: "m2", structure: "rc" }).min.tatami, 6);
  assert.equal(recommend({ value: 10, unit: "m2", structure: "rc" }).min.tatami, 8);
});

test("12畳の例（メーカーの表）：高天井＝1ランク（14畳用）、西向き・ハイサッシ・最上階＝1〜2ランク（〜18畳用）", () => {
  const a = recommend({ value: 12, unit: "tatami", structure: "rc", conditions: ["highCeiling"] });
  assert.equal(a.cond.lo.tatami, 14);
  assert.equal(a.cond.hi.tatami, 14);
  for (const k of ["west", "highSash", "topFloor"]) {
    const b = recommend({ value: 12, unit: "tatami", structure: "rc", conditions: [k] });
    assert.equal(b.cond.lo.tatami, 14);
    assert.equal(b.cond.hi.tatami, 18);
  }
});

test("条件が重なったときは、いちばん大きい幅（合算しない）", () => {
  const r = recommend({ value: 12, unit: "tatami", structure: "rc", conditions: ["highCeiling", "west"] });
  assert.equal(r.cond.lo.tatami, 14);
  assert.equal(r.cond.hi.tatami, 18);
});

test("表の上限：29畳を超えると範囲外。29畳は 9.0kW、上のランクは頭打ち", () => {
  assert.equal(recommend({ value: 30, unit: "tatami", structure: "rc" }).over, true);
  const r = recommend({ value: 29, unit: "tatami", structure: "rc", conditions: ["west"] });
  assert.equal(r.min.kw, 9.0);
  assert.equal(r.cond.hi.kw, 9.0);
  assert.equal(r.atTop, true);
});

test("不正な入力", () => {
  assert.equal(recommend({ value: 0, unit: "tatami", structure: "rc" }).valid, false);
  assert.equal(recommend({ value: NaN, unit: "tatami", structure: "rc" }).valid, false);
  assert.equal(recommend({ value: 8, unit: "tsubo", structure: "rc" }).valid, false);
  assert.equal(recommend({ value: 8, unit: "tatami", structure: "x" }).valid, false);
  assert.equal(recommend().valid, false);
});

test("kW → 畳：表の行と一致、行の間は小さい方、表より小さい・大きい", () => {
  const a = kwToTatami(2.8);
  assert.equal(a.row.tatami, 10);
  assert.equal(a.exact, true);
  assert.equal(kwToTatami(3.0).row.tatami, 10);
  assert.equal(kwToTatami(3.0).exact, false);
  assert.equal(kwToTatami(2.0).below, true);
  assert.equal(kwToTatami(9.0).row.tatami, 29);
  assert.equal(kwToTatami(10).above, true);
  assert.equal(kwToTatami(10).row.tatami, 29);
  assert.equal(kwToTatami(0).valid, false);
});

test("カタログ表記：6〜9畳 → 木造 6畳、鉄筋 9畳（Panasonic の説明）", () => {
  const w = catalogReading({ small: 6, large: 9, structure: "wood" });
  assert.equal(w.mine, 6);
  const r = catalogReading({ small: 6, large: 9, structure: "rc" });
  assert.equal(r.mine, 9);
  assert.equal(catalogReading({ small: 8, large: "", structure: "rc" }).mine, null);
  assert.equal(catalogReading({ small: 8, large: "", structure: "wood" }).mine, 8);
  assert.equal(catalogReading({ small: 9, large: 6, structure: "wood" }).valid, false);
});
