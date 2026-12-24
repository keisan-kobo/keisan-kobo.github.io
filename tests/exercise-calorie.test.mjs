import test from "node:test";
import assert from "node:assert/strict";
import { WEIGHT_MIN, WEIGHT_MAX, MINUTES_MIN, MINUTES_MAX, ACTIVITIES, GROUPS, findActivity, calorie, minutesFor } from "../src/tools/exercise-calorie/calc.js";

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

// 「改訂第2版 身体活動のメッツ表 成人版」（2024compendium_adult_japanese-2.pdf）から 2026-12-25 に抽出した値。
const TABLE = {
  "01210": 3.5, "01214": 4.0, "01216": 5.0, "01218": 5.8, "01220": 6.0, "01224": 6.8,
  "01228": 8.0, "01232": 10.3, "01236": 10.8, "01240": 12.5, "01200": 6.8, "01270": 9.0,
  "17368": 2.8, "17342": 3.0, "17346": 3.5, "17350": 3.8, "17354": 4.8, "17358": 5.8,
  "17362": 6.8, "12028": 6.5, "12029": 7.8, "12030": 8.5, "12045": 9.0, "12050": 9.3,
  "12060": 10.5, "12080": 11.8, "12110": 13.0, "02071": 5.0, "02072": 7.5, "02073": 11.0,
  "02074": 14.0, "02070": 7.3, "02065": 9.3, "02048": 5.0, "02068": 11.0, "02080": 6.8,
  "02064": 3.8,
};

test("定数：体重 20〜300kg、時間 1〜600分", () => {
  assert.deepEqual([WEIGHT_MIN, WEIGHT_MAX, MINUTES_MIN, MINUTES_MAX], [20, 300, 1, 600]);
});

test("METs 値・コードが全件、改訂第2版の表と一致（37件・重複なし）", () => {
  assert.equal(ACTIVITIES.length, Object.keys(TABLE).length);
  assert.equal(new Set(ACTIVITIES.map((a) => a.code)).size, ACTIVITIES.length);
  assert.equal(new Set(ACTIVITIES.map((a) => a.id)).size, ACTIVITIES.length);
  for (const a of ACTIVITIES) {
    const ref = TABLE[a.code];
    assert.ok(ref, `表にないコード ${a.code}`);
    assert.equal(a.mets, ref, `${a.code} METs`);
    assert.ok(GROUPS.some((g) => g.key === a.group), a.id);
    assert.equal(findActivity(a.id), a);
  }
  assert.equal(findActivity("nope"), null);
});

test("手計算1：5.0METs・60kg・30分 → 5.0×60×0.5=150、正味 4.0×60×0.5=120、1時間 300（本文・FAQ の例）", () => {
  const r = calorie(findActivity("bike-60").mets, 60, 30);
  assert.equal(r.valid, true);
  close(r.gross, 150);
  close(r.net, 120);
  close(r.perHour, 300);
});

test("メッツ表（第2版）の式の例：3METs・50kg・30分 → 75kcal", () => close(calorie(3, 50, 30).gross, 75));

test("手計算2：縄跳び 11.0METs・70kg・10分＝11×70÷6=128.333333、正味 10×70÷6=116.666667", () => {
  const r = calorie(findActivity("rope").mets, 70, 10);
  close(r.gross, 128.333333);
  close(r.net, 116.666667);
});

test("手計算3：歩く 3.2〜3.9km/h 3.0METs・50kg・60分＝150、正味 100", () => {
  const r = calorie(findActivity("walk-3.2-3.9").mets, 50, 60);
  close(r.gross, 150);
  close(r.net, 100);
  close(r.perHour, 150);
});

test("正味：METs が 1 以下なら 0（負にならない）。METs 1 ちょうども 0。gross は出る", () => {
  const a = calorie(1, 60, 60);
  assert.equal(a.net, 0);
  close(a.gross, 60);
  const b = calorie(0.9, 60, 60);
  assert.equal(b.net, 0);
  close(b.gross, 54);
});

test("境界：体重 20・300 は有効、19.99・300.01 は無効。時間 1・600 は有効、0.99・601 は無効", () => {
  assert.equal(calorie(5, 20, 30).valid, true);
  assert.equal(calorie(5, 300, 30).valid, true);
  assert.equal(calorie(5, 19.99, 30).valid, false);
  assert.equal(calorie(5, 300.01, 30).valid, false);
  assert.equal(calorie(5, 60, 1).valid, true);
  assert.equal(calorie(5, 60, 600).valid, true);
  assert.equal(calorie(5, 60, 0.99).valid, false);
  assert.equal(calorie(5, 60, 601).valid, false);
});

test("0・空欄・負・NaN・Infinity・文字は無効（NaN を返す）", () => {
  for (const bad of [0, -1, "", NaN, Infinity, undefined, null, "abc"]) {
    for (const r of [calorie(5, bad, 30), calorie(5, 60, bad), calorie(bad, 60, 30)]) {
      assert.equal(r.valid, false, String(bad));
      assert.ok(Number.isNaN(r.gross) && Number.isNaN(r.net) && Number.isNaN(r.perHour));
    }
  }
});

test("極端値：14METs・300kg・600分＝14×300×10=42000、正味 13×300×10=39000。最小 3.5×20×(1/60)=1.166667", () => {
  const big = calorie(14, 300, 600);
  close(big.gross, 42000);
  close(big.net, 39000);
  close(calorie(3.5, 20, 1).gross, 1.166667);
});

test("浮動小数点の誤差が出ない（round6）。全プリセットで gross>=net>=0、METs に比例", () => {
  assert.equal(calorie(7, 60, 60).gross, 420);
  for (const a of ACTIVITIES) {
    const r = calorie(a.mets, 65, 45);
    assert.ok(r.gross >= r.net && r.net >= 0, a.id);
    close(r.gross, a.mets * 65 * 0.75);
    close(r.net, (a.mets - 1) * 65 * 0.75);
  }
});

test("minutesFor：144kcal を 4.8METs・60kg で ＝ 30分。0・負・体重範囲外は NaN", () => {
  close(minutesFor(144, 4.8, 60), 30);
  close(minutesFor(100, 10, 100), (100 / (10 * 100)) * 60);
  for (const args of [[0, 5, 60], [-1, 5, 60], [100, 0, 60], [100, 5, 19], [100, 5, 301], [100, 5, NaN], ["", 5, 60]]) {
    assert.ok(Number.isNaN(minutesFor(...args)), args.join());
  }
});
