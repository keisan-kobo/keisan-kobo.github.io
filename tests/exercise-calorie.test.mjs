import test from "node:test";
import assert from "node:assert/strict";
import { WEIGHT_MIN, WEIGHT_MAX, MINUTES_MIN, MINUTES_MAX, COEF, ACTIVITIES, GROUPS, findActivity, calorie, minutesFor } from "../src/tools/exercise-calorie/calc.js";

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

// 国立健康・栄養研究所「改訂版 身体活動のメッツ表」（2011mets.pdf）から 2026-12-02 に抽出した値。est は斜体（推定値）のコード。
const NIBN = {
  "02010": [7.0, true], "02011": [3.5, false], "02012": [6.8, false], "02013": [8.8, false], "02014": [11.0, false],
  "02015": [14.0, false], "02017": [4.8, false], "02019": [8.5, false], "02048": [5.0, false], "02064": [3.8, false],
  "02065": [9.0, true], "02068": [12.3, false], "02070": [6.0, true], "02071": [4.8, false], "02072": [7.0, true],
  "02073": [8.5, true], "02074": [12.0, true], "02080": [6.8, false],
  "12029": [6.0, false], "12030": [8.3, false], "12050": [9.8, false], "12060": [10.5, false], "12080": [11.5, false], "12110": [12.8, false],
  "17152": [2.8, false], "17170": [3.0, false], "17190": [3.5, false], "17200": [4.3, false], "17220": [5.0, false], "17230": [7.0, false],
};

test("定数：係数 1.05、体重 20〜300kg、時間 1〜600分", () => {
  assert.equal(COEF, 1.05);
  assert.deepEqual([WEIGHT_MIN, WEIGHT_MAX, MINUTES_MIN, MINUTES_MAX], [20, 300, 1, 600]);
});

test("METs 値・コード・推定フラグが全件、国立健康・栄養研究所の表と一致（30件・重複なし）", () => {
  assert.equal(ACTIVITIES.length, Object.keys(NIBN).length);
  assert.equal(new Set(ACTIVITIES.map((a) => a.code)).size, ACTIVITIES.length);
  assert.equal(new Set(ACTIVITIES.map((a) => a.id)).size, ACTIVITIES.length);
  for (const a of ACTIVITIES) {
    const ref = NIBN[a.code];
    assert.ok(ref, `表にないコード ${a.code}`);
    assert.equal(a.mets, ref[0], `${a.code} METs`);
    assert.equal(Boolean(a.est), ref[1], `${a.code} 推定フラグ`);
    assert.ok(GROUPS.some((g) => g.key === a.group), a.id);
    assert.equal(findActivity(a.id), a);
  }
  assert.equal(findActivity("nope"), null);
});

test("手計算1：4.8METs・60kg・30分 → 4.8×60×0.5×1.05=151.2、正味 3.8×60×0.5×1.05=119.7、1時間 302.4（本文・FAQ の例）", () => {
  const r = calorie(4.8, 60, 30);
  assert.equal(r.valid, true);
  close(r.gross, 151.2);
  close(r.net, 119.7);
  close(r.perHour, 302.4);
  assert.equal(Math.round(r.gross), 151);
  assert.equal(Math.round(r.net), 120);
});

test("手計算2：縄跳び 12.3METs・70kg・10分＝12.3×70×(1/6)×1.05=150.675、正味 11.3×70/6×1.05=138.425", () => {
  const r = calorie(12.3, 70, 10);
  close(r.gross, 150.675);
  close(r.net, 138.425);
});

test("手計算3：歩く 4.0km/h 3.0METs・50kg・60分＝157.5、正味 105（1.05×(METs−1)×kg）", () => {
  const r = calorie(3.0, 50, 60);
  close(r.gross, 157.5);
  close(r.net, 105);
  close(r.perHour, 157.5);
});

test("正味：METs が 1 以下なら 0（負にならない）。METs 1 ちょうども 0。gross は出る", () => {
  const a = calorie(1, 60, 60);
  assert.equal(a.net, 0);
  close(a.gross, 63);
  const b = calorie(0.9, 60, 60);
  assert.equal(b.net, 0);
  close(b.gross, 56.7);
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

test("極端値：14METs・300kg・600分＝14×300×10×1.05=44100、正味 13×300×10×1.05=40950。最小 3.5×20×(1/60)×1.05=1.225", () => {
  const big = calorie(14, 300, 600);
  close(big.gross, 44100);
  close(big.net, 40950);
  close(calorie(3.5, 20, 1).gross, 1.225);
});

test("浮動小数点の誤差が出ない（round6）。全プリセットで gross>=net>=0、METs に比例", () => {
  assert.equal(calorie(7, 60, 60).gross, 441);
  for (const a of ACTIVITIES) {
    const r = calorie(a.mets, 65, 45);
    assert.ok(r.gross >= r.net && r.net >= 0, a.id);
    close(r.gross, a.mets * 65 * 0.75 * 1.05);
    close(r.net, (a.mets - 1) * 65 * 0.75 * 1.05);
  }
});

test("minutesFor：151.2kcal を 4.8METs・60kg で ＝ 30分。0・負・体重範囲外は NaN", () => {
  close(minutesFor(151.2, 4.8, 60), 30);
  close(minutesFor(100, 10, 100), (100 / (10 * 100 * 1.05)) * 60);
  for (const args of [[0, 5, 60], [-1, 5, 60], [100, 0, 60], [100, 5, 19], [100, 5, 301], [100, 5, NaN], ["", 5, 60]]) {
    assert.ok(Number.isNaN(minutesFor(...args)), args.join());
  }
});
