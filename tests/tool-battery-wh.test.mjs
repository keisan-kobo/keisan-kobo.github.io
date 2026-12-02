import test from "node:test";
import assert from "node:assert/strict";
import {
  VOLTAGES, batteryWh, whToAh, whPerKg, chargeRateW, portableDraw, chargesFromPortable, compareBatteries, ceilWh,
} from "../src/tools/tool-battery-wh/calc.js";

const close = (a, b, eps = 1e-4) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const nan = (x, msg) => assert.ok(Number.isNaN(x), msg || `NaN のはずが ${x}`);

test("手計算1：18V×6.0Ah=108Wh、18V×5.0Ah=90Wh（パナソニック一覧 90Wh と一致）", () => {
  assert.equal(batteryWh(18, 6), 108);
  assert.equal(batteryWh(18, 5), 90);
});

test("手計算2：浮動小数点の誤差が出ない（18×3.3=59.4、14.4×3=43.2、10.8×2=21.6）", () => {
  assert.equal(batteryWh(18, 3.3), 59.4);
  assert.equal(batteryWh(14.4, 3), 43.2);
  assert.equal(batteryWh(10.8, 2), 21.6);
});

test("手計算3：マキタ BL4040 36V×4.0Ah=144Wh、18V×6.0Ah×2本=216Wh、HiKOKI 36V-2.5Ah と 18V-5.0Ah はどちらも90Wh", () => {
  assert.equal(batteryWh(36, 4), 144);
  assert.equal(batteryWh(18, 6, 2), 216);
  assert.equal(batteryWh(36, 2.5), 90);
  assert.equal(batteryWh(18, 5), batteryWh(36, 2.5));
  // 18V×2本×Ah は 36V×Ah と同じ
  assert.equal(batteryWh(18, 4, 2), batteryWh(36, 4));
});

test("本数：空・未指定・null は1本、文字列でも計算、0・負・文字は NaN", () => {
  assert.equal(batteryWh(18, 5, ""), 90);
  assert.equal(batteryWh(18, 5, undefined), 90);
  assert.equal(batteryWh(18, 5, null), 90);
  assert.equal(batteryWh(18, 5), 90);
  assert.equal(batteryWh("18", "5", "2"), 180);
  nan(batteryWh(18, 5, 0), "本数0");
  nan(batteryWh(18, 5, -1), "本数負");
  nan(batteryWh(18, 5, "abc"), "本数が文字");
});

test("空欄・0・負・NaN・Infinity は NaN（V・Ah）", () => {
  nan(batteryWh("", 5));
  nan(batteryWh(18, ""));
  nan(batteryWh(null, 5));
  nan(batteryWh(18, null));
  nan(batteryWh(undefined, 5));
  nan(batteryWh(0, 5));
  nan(batteryWh(18, 0));
  nan(batteryWh(-18, 5));
  nan(batteryWh(18, -5));
  nan(batteryWh(NaN, 5));
  nan(batteryWh(18, NaN));
  nan(batteryWh(Infinity, 5));
  nan(batteryWh(18, Infinity));
  nan(batteryWh("abc", 5));
});

test("Wh→Ah：90Wh÷18V=5Ah、108÷18=6、0Wh は0Ah、V 0・負、Wh 負は NaN", () => {
  assert.equal(whToAh(90, 18), 5);
  assert.equal(whToAh(108, 18), 6);
  assert.equal(whToAh(0, 18), 0);
  nan(whToAh(90, 0));
  nan(whToAh(90, -18));
  nan(whToAh(-1, 18));
  nan(whToAh(NaN, 18));
  nan(whToAh(Infinity, 18));
});

test("重さあたり：90Wh÷0.72kg=125Wh/kg、54÷0.49=110.2041、重さ空・0・負・NaN は NaN", () => {
  assert.equal(whPerKg(90, 0.72), 125);
  close(whPerKg(54, 0.49), 110.204082, 1e-5);
  close(whPerKg(43.2, 0.57), 75.789474, 1e-5);
  nan(whPerKg(90, 0));
  nan(whPerKg(90, -0.72));
  nan(whPerKg(90, NaN));
  nan(whPerKg(90, ""));
  nan(whPerKg(0, 0.72));
  nan(whPerKg(90, Infinity));
});

test("充電の平均の速さ：90Wh×60÷60分=90W、108Wh÷45分=144W、90Wh÷19分=284.2105W、90Wh÷25分=216W", () => {
  assert.equal(chargeRateW(90, 60), 90);
  assert.equal(chargeRateW(108, 45), 144);
  close(chargeRateW(90, 19), 284.210526, 1e-5);
  assert.equal(chargeRateW(90, 25), 216);
  assert.equal(chargeRateW(90, 30), 180);
});

test("充電の平均の速さ：充電時間が空・0・負・NaN・Wh 0 は NaN（公表値がなければ計算しない）", () => {
  nan(chargeRateW(90, ""));
  nan(chargeRateW(90, 0));
  nan(chargeRateW(90, -30));
  nan(chargeRateW(90, NaN));
  nan(chargeRateW(90, undefined));
  nan(chargeRateW(0, 30));
  nan(chargeRateW(90, Infinity));
});

test("ポータブル電源から：90Wh÷0.8=112.5Wh（表示は切り上げ113）、2回=225、効率100%=90、効率50%=180", () => {
  assert.equal(portableDraw(90, 0.8), 112.5);
  assert.equal(ceilWh(portableDraw(90, 0.8)), 113);
  assert.equal(portableDraw(90, 0.8, 2), 225);
  assert.equal(portableDraw(90, 1), 90);
  assert.equal(portableDraw(90, 0.5), 180);
  assert.equal(portableDraw(108, 0.8, 3), 405);
});

test("ポータブル電源：効率 0・負・1超・NaN、回数 0・負、Wh 0 は NaN", () => {
  nan(portableDraw(90, 0));
  nan(portableDraw(90, -0.8));
  nan(portableDraw(90, 1.01));
  nan(portableDraw(90, 80)); // % のまま入れた場合
  nan(portableDraw(90, NaN));
  nan(portableDraw(90, 0.8, 0));
  nan(portableDraw(90, 0.8, -1));
  nan(portableDraw(0, 0.8));
  nan(portableDraw(NaN, 0.8));
});

test("電源容量から何回：500Wh×0.8÷90=4.4444回、÷108=3.7037回、容量0・効率不正は NaN", () => {
  close(chargesFromPortable(500, 90, 0.8), 4.444444);
  close(chargesFromPortable(500, 108, 0.8), 3.703704);
  assert.equal(chargesFromPortable(720, 90, 1), 8);
  nan(chargesFromPortable(0, 90, 0.8));
  nan(chargesFromPortable(500, 0, 0.8));
  nan(chargesFromPortable(500, 90, 0));
  nan(chargesFromPortable(500, 90, 1.5));
  nan(chargesFromPortable(NaN, 90, 0.8));
});

test("ceilWh：59.4→60、90→90（誤差で91にならない）、90.0000000001→90、112.5→113、0→0", () => {
  assert.equal(ceilWh(59.4), 60);
  assert.equal(ceilWh(90), 90);
  assert.equal(ceilWh(90 + 1e-10), 90);
  assert.equal(ceilWh(112.5), 113);
  assert.equal(ceilWh(0), 0);
});

test("比較（初期表示の例）：18V5.0Ah 0.72kg / 18V3.0Ah 0.49kg / 14.4V3.0Ah 0.57kg", () => {
  const r = compareBatteries([
    { name: "a", volt: "18", ah: "5", count: "1", kg: "0.72", minutes: "" },
    { name: "b", volt: "18", ah: "3", count: "1", kg: "0.49", minutes: "" },
    { name: "c", volt: "14.4", ah: "3", count: "1", kg: "0.57", minutes: "" },
  ]);
  assert.deepEqual(r.map((x) => x.wh), [90, 54, 43.2]);
  assert.ok(r.every((x) => x.valid));
  assert.equal(r[0].perKg, 125);
  close(r[1].perKg, 110.204082, 1e-5);
  close(r[2].perKg, 75.789474, 1e-5);
  assert.equal(r[0].ratio, 1);
  assert.equal(r[1].ratio, 0.6);
  assert.equal(r[2].ratio, 0.48);
  r.forEach((x) => nan(x.rateW, "充電時間が空なら速さは計算しない"));
});

test("比較：不正な行は valid:false で最大・割合に影響しない／重さ・時間を入れた行だけ値が出る／全部不正でも落ちない", () => {
  const r = compareBatteries([
    { volt: "", ah: "5" },
    { volt: "36", ah: "4", kg: "1.2", minutes: "60" },
    { volt: "18", ah: "6", count: "2" },
    { volt: "18", ah: "5", count: "0" },
  ]);
  assert.equal(r[0].valid, false);
  nan(r[0].wh);
  nan(r[0].ratio);
  assert.equal(r[1].wh, 144);
  assert.equal(r[1].perKg, 120);
  assert.equal(r[1].rateW, 144);
  assert.equal(r[2].wh, 216);
  assert.equal(r[2].ratio, 1);
  close(r[1].ratio, 0.666667, 1e-5);
  nan(r[2].perKg);
  assert.equal(r[3].valid, false);
  const none = compareBatteries([{ volt: "", ah: "" }]);
  assert.equal(none[0].valid, false);
  nan(none[0].ratio);
  assert.deepEqual(compareBatteries([]), []);
});

test("比較：重さ・時間が 0・負・文字は『未入力』扱い（NaN）", () => {
  const [r] = compareBatteries([{ volt: 18, ah: 5, kg: "0", minutes: "-5" }]);
  assert.equal(r.wh, 90);
  nan(r.perKg);
  nan(r.rateW);
  const [q] = compareBatteries([{ volt: 18, ah: 5, kg: "abc", minutes: "x" }]);
  nan(q.perKg);
  nan(q.rateW);
});

// 根拠：パナソニック 電池パック一覧（2026-12-02 確認）。V×Ah の計算値と表の Wh は 1Wh 未満の差（表は整数表記）。
test("パナソニック電池パック一覧（リチウム 24行）：V×Ah と表の Wh の差が 1Wh 未満、質量あたりも計算できる", () => {
  const table = [
    [28.8, 3.4, 98, 1000], [28.8, 3.1, 90, 1180], [28.8, 3.0, 87, 1150],
    [21.6, 4.2, 91, 870], [21.6, 4.0, 86, 870], [21.6, 3.1, 67, 860],
    [18, 5.0, 90, 720], [18, 4.2, 76, 700], [18, 3.3, 60, 690], [18, 3.0, 54, 490],
    [14.4, 5.0, 72, 610], [14.4, 4.2, 61, 570], [14.4, 3.3, 48, 570], [14.4, 3.1, 45, 550],
    [14.4, 3.0, 44, 570], [14.4, 2.0, 29, 360], [14.4, 1.5, 22, 360],
    [10.8, 2.0, 22, 290], [10.8, 3.1, 34, 510],
    [7.2, 1.9, 14, 130], [7.2, 1.5, 11, 130], [7.2, 1.9, 14, 170], [7.2, 1.5, 11, 180],
    [3.6, 1.9, 7, 70],
  ];
  assert.equal(table.length, 24);
  for (const [v, ah, wh, g] of table) {
    const calc = batteryWh(v, ah);
    assert.ok(Math.abs(calc - wh) < 1, `${v}V ${ah}Ah: 計算 ${calc} / 表 ${wh}`);
    assert.ok(Number.isFinite(whPerKg(calc, g / 1000)));
  }
  // 本文の例
  assert.equal(batteryWh(18, 5), 90);
  assert.equal(batteryWh(18, 3.3), 59.4); // 表は 60
  assert.equal(whPerKg(batteryWh(18, 5), 0.72), 125);
});

test("VOLTAGES：全件が正の数で、36V を含む", () => {
  assert.ok(VOLTAGES.length >= 5);
  for (const o of VOLTAGES) assert.ok(o.v > 0 && o.label);
  assert.ok(VOLTAGES.some((o) => o.v === 36));
});
