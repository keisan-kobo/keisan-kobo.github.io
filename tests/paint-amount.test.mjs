import test from "node:test";
import assert from "node:assert/strict";
import { CAN_SIZES, nearCan, DEFAULT_COVERAGE, DEFAULT_LOSS_PCT, ceilSafe, wallArea, paintAmount, cansTable, coverageFromLabel } from "../src/tools/paint-amount/calc.js";

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("本文の例：12×2.4−3.6＝25.2㎡、2回塗り・7㎡/L・ロス10%→7.2L→7.92L、1.6L缶5缶（8L、余り0.08）", () => {
  assert.equal(wallArea({ width: 12, height: 2.4, deduct: 3.6 }), 25.2);
  const r = paintAmount({ areaM2: 25.2, coats: 2, coverage: 7, lossPct: 10, canL: 1.6 });
  assert.equal(r.netL, 7.2);
  assert.equal(r.totalL, 7.92);
  assert.equal(r.cans, 5);
  assert.equal(r.buyL, 8);
  assert.equal(r.leftL, 0.08);
  assert.equal(DEFAULT_COVERAGE, 7);
  assert.equal(DEFAULT_LOSS_PCT, 10);
});

test("切り上げ境界：ちょうど割り切れる→余り0、わずかに超える→+1缶", () => {
  const a = paintAmount({ areaM2: 22.4, coats: 1, coverage: 7, lossPct: 0, canL: 1.6 });
  assert.equal(a.totalL, 3.2);
  assert.equal(a.cans, 2);
  assert.equal(a.leftL, 0);
  const b = paintAmount({ areaM2: 22.5, coats: 1, coverage: 7, lossPct: 0, canL: 1.6 });
  assert.equal(b.cans, 3);
  assert.equal(ceilSafe(3.0000000001), 3);
  assert.equal(ceilSafe(3.00001), 4);
  assert.equal(ceilSafe(0.1 * 3 * 10), 3);
});

test("窓・ドア差し引き：空欄・0は差し引かない。壁面積以上や不正は NaN", () => {
  assert.equal(wallArea({ width: 10, height: 2, deduct: "" }), 20);
  assert.equal(wallArea({ width: 10, height: 2, deduct: 0 }), 20);
  assert.equal(wallArea({ width: 10, height: 2 }), 20);
  assert.ok(Number.isNaN(wallArea({ width: 10, height: 2, deduct: 20 })));
  assert.ok(Number.isNaN(wallArea({ width: 10, height: 2, deduct: 25 })));
  assert.ok(Number.isNaN(wallArea({ width: 10, height: 2, deduct: -1 })));
  assert.ok(Number.isNaN(wallArea({ width: 0, height: 2 })));
  assert.ok(Number.isNaN(wallArea({ width: "", height: 2 })));
  close(wallArea({ width: 10, height: 2, deduct: 19.99 }), 0.01);
});

test("不正入力は ok:false（面積0・回数0・塗布面積0・負のロス・NaN）。ロス空欄は0", () => {
  const base = { areaM2: 10, coats: 2, coverage: 7, lossPct: 10 };
  for (const k of ["areaM2", "coats", "coverage"]) {
    for (const v of [0, -1, NaN, "", null, Infinity]) {
      assert.equal(paintAmount({ ...base, [k]: v }).ok, false, `${k}=${v}`);
    }
  }
  assert.equal(paintAmount({ ...base, lossPct: -1 }).ok, false);
  assert.equal(paintAmount({ ...base, lossPct: NaN }).ok, false);
  assert.equal(paintAmount({ ...base, lossPct: "" }).totalL, paintAmount({ ...base, lossPct: 0 }).totalL);
  close(paintAmount({ ...base, lossPct: 0 }).totalL, 20 / 7);
});

test("缶なし・缶0・負は cans を返さない", () => {
  const base = { areaM2: 14, coats: 1, coverage: 7, lossPct: 0 };
  assert.equal(paintAmount(base).totalL, 2);
  assert.equal("cans" in paintAmount(base), false);
  assert.equal("cans" in paintAmount({ ...base, canL: 0 }), false);
  assert.equal("cans" in paintAmount({ ...base, canL: -4 }), false);
});

test("缶サイズ別一覧：7.92L → 0.7L 12缶、1.6L 5缶、5L 2缶、10L 1缶（公式確認済みサイズ）", () => {
  assert.deepEqual(CAN_SIZES, [0.7, 1.6, 5, 10]);
  const t = cansTable(7.92);
  assert.deepEqual(t.map((x) => x.cans), [12, 5, 2, 1]);
  close(t[0].buyL, 8.4);
  close(t[0].leftL, 0.48);
  assert.equal(t[3].buyL, 10);
  close(t[3].leftL, 2.08);
  assert.deepEqual(cansTable(0), []);
  assert.deepEqual(cansTable(NaN), []);
});

test("缶の表示から換算：1.6L・11㎡＝6.875㎡/L、0.7L・5.0㎡≒7.14、0や負は NaN", () => {
  assert.equal(coverageFromLabel({ areaM2: 11, canL: 1.6 }), 6.875);
  close(coverageFromLabel({ areaM2: 5, canL: 0.7 }), 7.142857143, 1e-8);
  assert.ok(Number.isNaN(coverageFromLabel({ areaM2: 0, canL: 1.6 })));
  assert.ok(Number.isNaN(coverageFromLabel({ areaM2: 11, canL: -1 })));
  assert.ok(Number.isNaN(coverageFromLabel({ areaM2: NaN, canL: 1.6 })));
});

test("極端値：100万㎡・1㎡/L＝100万L。0.01㎡・7㎡/L＝0.01/7 L。ロス100%で2倍", () => {
  assert.equal(paintAmount({ areaM2: 1e6, coats: 1, coverage: 1, lossPct: 0 }).totalL, 1e6);
  close(paintAmount({ areaM2: 0.01, coats: 1, coverage: 7, lossPct: 0 }).totalL, 0.01 / 7, 1e-9);
  assert.equal(paintAmount({ areaM2: 10, coats: 3, coverage: 5, lossPct: 100 }).totalL, 12);
});

test("探す缶：10L以下は1缶で足りる大きさ、10Lを超えると「足りない」", () => {
  assert.deepEqual(nearCan(3.14), { can: 5, enough: true });
  assert.deepEqual(nearCan(10), { can: 10, enough: true });
  assert.deepEqual(nearCan(10.06), { can: 10, enough: false });
  assert.deepEqual(nearCan(18.86), { can: 10, enough: false });
});
