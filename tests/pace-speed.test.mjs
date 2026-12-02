import test from "node:test";
import assert from "node:assert/strict";
import { MILE_KM, SPEED_MIN, SPEED_MAX, RACES, kmhToPaceSec, paceSecToKmh, paceToSec, mphToKmh, kmhToMph, formatPace, formatDuration, finishSec, fromSpeed } from "../src/tools/pace-speed/calc.js";

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("定数：1マイル＝1.609344km（NIST 正確値）、ハーフ 21.0975km＝フル 42.195km の半分、速度範囲 0.5〜40", () => {
  assert.equal(MILE_KM, 1.609344);
  assert.equal(SPEED_MIN, 0.5);
  assert.equal(SPEED_MAX, 40);
  assert.deepEqual(RACES.map((r) => [r.key, r.km]), [["5k", 5], ["10k", 10], ["half", 21.0975], ["full", 42.195]]);
  assert.equal(42.195 / 2, 21.0975);
});

test("手計算1：km/h→ペース。6→10:00、8→7:30、10→6:00、12→5:00、15→4:00（本文の表）", () => {
  for (const [v, s, txt] of [[6, 600, "10:00"], [8, 450, "7:30"], [10, 360, "6:00"], [12, 300, "5:00"], [15, 240, "4:00"]]) {
    assert.equal(kmhToPaceSec(v), s);
    assert.equal(formatPace(kmhToPaceSec(v)), txt);
    assert.equal(paceSecToKmh(s), v);
  }
});

test("手計算2：9.7km/h → 3600÷9.7=371.134秒 → 6:11（本文の注記）", () => {
  close(kmhToPaceSec(9.7), 371.134021, 1e-5);
  assert.equal(formatPace(kmhToPaceSec(9.7)), "6:11");
});

test("秒の繰り上がり：59.6秒→1:00、359.6→6:00、59.4→0:59、119.5→2:00（四捨五入で 60 秒にならない）", () => {
  assert.equal(formatPace(59.6), "1:00");
  assert.equal(formatPace(359.6), "6:00");
  assert.equal(formatPace(59.4), "0:59");
  assert.equal(formatPace(119.5), "2:00");
  assert.equal(formatPace(0), "0:00");
  assert.equal(formatDuration(59.6), "0:01:00");
  assert.equal(formatDuration(3599.5), "1:00:00");
  assert.equal(formatDuration(3599.4), "0:59:59");
  for (const bad of [-1, NaN, Infinity, "", undefined]) {
    assert.equal(formatPace(bad), "—");
    assert.equal(formatDuration(bad), "—");
  }
  for (let s = 0; s < 7200; s += 0.1) {
    assert.ok(!formatPace(s).endsWith(":60"), String(s));
    assert.ok(!formatDuration(s).endsWith(":60"), String(s));
  }
});

test("手計算3：mph。1mph=1.609344km/h、6mph=9.656064、10km/h=6.213712mph、往復で元に戻る", () => {
  assert.equal(mphToKmh(1), 1.609344);
  assert.equal(mphToKmh(6), 9.656064);
  assert.equal(kmhToMph(1.609344), 1);
  assert.equal(kmhToMph(10), 6.213712);
  close(kmhToMph(mphToKmh(7.5)), 7.5, 1e-5);
  close(mphToKmh(4), 6.437376);
  close(mphToKmh(5), 8.04672);
  for (const bad of [0, -1, NaN, "", undefined, Infinity]) {
    assert.ok(Number.isNaN(mphToKmh(bad)), `mph ${bad}`);
    assert.ok(Number.isNaN(kmhToMph(bad)), `kmh ${bad}`);
  }
});

test("手計算4：分・秒→秒。6:00=360、5:59=359、0分30秒=30。0:00・秒60以上・負は NaN。空欄(NaN)は 0 扱い", () => {
  assert.equal(paceToSec(6, 0), 360);
  assert.equal(paceToSec(5, 59), 359);
  assert.equal(paceToSec(0, 30), 30);
  assert.equal(paceToSec(NaN, 30), 30);
  assert.equal(paceToSec(6, NaN), 360);
  assert.ok(Number.isNaN(paceToSec(0, 0)));
  assert.ok(Number.isNaN(paceToSec(NaN, NaN)));
  assert.ok(Number.isNaN(paceToSec(6, 60)));
  assert.ok(Number.isNaN(paceToSec(6, 75)));
  assert.ok(Number.isNaN(paceToSec(-1, 0)));
  assert.ok(Number.isNaN(paceToSec(6, -1)));
});

test("境界：速度 0.5・40 は有効、0.49・40.01・0・負・NaN・Infinity・空欄は無効。ペースは 90秒/km（40km/h）〜7200秒/km（0.5km/h）", () => {
  assert.equal(fromSpeed(0.5).valid, true);
  assert.equal(fromSpeed(40).valid, true);
  for (const bad of [0.49, 40.01, 0, -1, NaN, Infinity, "", undefined, null]) {
    const r = fromSpeed(bad);
    assert.equal(r.valid, false, String(bad));
    assert.ok(Number.isNaN(r.paceSec) && Number.isNaN(r.mph));
    assert.ok(Number.isNaN(kmhToPaceSec(bad)));
  }
  assert.equal(paceSecToKmh(90), 40);
  assert.ok(Number.isNaN(paceSecToKmh(89)));
  assert.equal(paceSecToKmh(7200), 0.5);
  assert.ok(Number.isNaN(paceSecToKmh(7201)));
  for (const bad of [0, -5, NaN, Infinity, "", undefined]) assert.ok(Number.isNaN(paceSecToKmh(bad)), String(bad));
});

test("手計算5：6:00/km の所要時間。5km=0:30:00、10km=1:00:00、ハーフ 21.0975×360=7595.1秒→2:06:35、フル 42.195×360=15190.2秒→4:13:10", () => {
  const p = kmhToPaceSec(10);
  assert.equal(formatDuration(finishSec(5, p)), "0:30:00");
  assert.equal(formatDuration(finishSec(10, p)), "1:00:00");
  close(finishSec(21.0975, p), 7595.1);
  assert.equal(formatDuration(finishSec(21.0975, p)), "2:06:35");
  close(finishSec(42.195, p), 15190.2);
  assert.equal(formatDuration(finishSec(42.195, p)), "4:13:10");
});

test("FAQ：フルを4時間 → 14400÷42.195＝341.27秒＝5:41/km、時速 10.55km/h（約10.6）。3.5km を 6:00/km → 21:00", () => {
  const pace = 14400 / 42.195;
  close(pace, 341.2727, 1e-3);
  assert.equal(formatPace(pace), "5:41");
  close(paceSecToKmh(pace), 10.549, 1e-3);
  assert.equal(formatDuration(finishSec(42.195, pace)), "4:00:00");
  assert.equal(formatDuration(finishSec(3.5, 360)), "0:21:00");
});

test("fromSpeed(10)：mph 6.213712、マイルペース 360×1.609344=579.36秒＝9:39/マイル。4mph は 15分/マイル、5mph は 12分/マイル", () => {
  const r = fromSpeed(10);
  assert.equal(r.valid, true);
  assert.equal(r.paceSec, 360);
  assert.equal(r.mph, 6.213712);
  close(r.paceMileSec, 579.36384, 1e-2);
  assert.equal(formatPace(r.paceMileSec), "9:39");
  assert.equal(formatPace(fromSpeed(mphToKmh(4)).paceMileSec), "15:00");
  assert.equal(formatPace(fromSpeed(mphToKmh(5)).paceMileSec), "12:00");
});

test("finishSec：距離 0・負・NaN、ペース 0・負・NaN は NaN", () => {
  for (const [k, p] of [[0, 360], [-1, 360], [NaN, 360], [5, 0], [5, -1], [5, NaN], ["", 360], [5, ""]]) {
    assert.ok(Number.isNaN(finishSec(k, p)), `${k},${p}`);
  }
  close(finishSec(0.001, 360), 0.36);
});
