import test from "node:test";
import assert from "node:assert/strict";
import { PRESETS, needEnergy, daysLasting, solarNeededPerDay, ceilWh, sizeClass } from "../src/tools/teiden-sonae/calc.js";

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const EX = [
  { w: 55, hours: 8, count: 1 }, // 電気毛布 440Wh
  { w: 35, hours: 24, count: 1 }, // 冷蔵庫 840Wh
];

test("手計算1（本文の例）：電気毛布55W×8h＋冷蔵庫35W×24h＝1,280Wh/日、3日・80%で 4,800Wh", () => {
  const r = needEnergy(EX, 3, 0.8);
  assert.equal(r.valid, true);
  close(r.dailyWh, 1280);
  close(r.totalWh, 3840);
  close(r.requiredWh, 4800);
  close(r.peakW, 90);
  assert.equal(ceilWh(r.requiredWh), 4800);
});

test("手計算2（本文の例）：1,000Wh の電源は 1000÷(1280÷0.8)＝0.625日、1日に1,600Wh減る", () => {
  const d = daysLasting(1000, 1280, 0.8, 0);
  assert.equal(d.ok, true);
  close(d.days, 0.625);
  close(d.netDailyWh, 1600);
  assert.equal(d.sustainable, false);
});

test("手計算3：3日もたせる補う量＝1600−1000/3＝1266.667 → 表示は切り上げ 1,267Wh/日", () => {
  const s = solarNeededPerDay(1000, 1280, 0.8, 3);
  close(s, 1266.666667, 1e-5);
  assert.equal(ceilWh(s), 1267);
  // 逆算：その量を毎日入れると、ちょうど3日もつ
  const d = daysLasting(1000, 1280, 0.8, s);
  close(d.days, 3, 1e-4);
});

test("ソーラーを引く位置：使用量÷使える割合（電源から減る量）から引く。日ごとのシミュレーションと一致", () => {
  // 毎日：電池から 1280/0.8=1600 減り、ソーラーで 800 入る。1000Wh から開始、0 以下になる日を数える
  const d = daysLasting(1000, 1280, 0.8, 800);
  close(d.netDailyWh, 800);
  close(d.days, 1.25);
  let soc = 1000;
  let t = 0;
  while (soc > 0 && t < 100) {
    soc -= 1600 - 800;
    t++;
  }
  assert.equal(t, Math.ceil(d.days)); // 2日目の途中で尽きる
  // 「使用量1280から引いてから÷0.8」は誤り：(1280-800)/0.8=600 → 1.667日（過大）
  assert.ok(Math.abs(1000 / ((1280 - 800) / 0.8) - d.days) > 0.3);
});

test("ソーラーが 使用量÷使える割合 以上なら『減らない』。使用量(1280)以上でも 1600 未満なら減る", () => {
  assert.equal(daysLasting(1000, 1280, 0.8, 1600).sustainable, true);
  assert.equal(daysLasting(1000, 1280, 0.8, 1600).days, Infinity);
  assert.equal(daysLasting(1000, 1280, 0.8, 2000).sustainable, true);
  const d = daysLasting(1000, 1280, 0.8, 1300); // 1280 より大きいが 1600 未満
  assert.equal(d.sustainable, false);
  close(d.days, 1000 / 300);
  const d2 = daysLasting(1000, 1280, 0.8, 1599);
  assert.equal(d2.sustainable, false);
  close(d2.days, 1000);
  // 補う量も 1600 を超えない（容量0近くでも上限は 1280/0.8）
  close(solarNeededPerDay(1e-9, 1280, 0.8, 3), 1600, 1e-3);
});

test("台数・日数・割合：2台、0台、台数空欄は1、日数0.5、割合100%", () => {
  close(needEnergy([{ w: 10, hours: 5, count: 2 }], 1, 1).requiredWh, 100);
  close(needEnergy([{ w: 10, hours: 5, count: 0 }, { w: 20, hours: 1 }], 1, 1).dailyWh, 20);
  close(needEnergy([{ w: 10, hours: 5, count: "" }], 1, 1).dailyWh, 50);
  close(needEnergy(EX, 0.5, 0.8).requiredWh, 800);
  close(needEnergy(EX, 3, 1).requiredWh, 3840);
  const kettle = PRESETS.find((p) => p.name.startsWith("電気ケトル"));
  assert.equal(kettle.w, 1400); // NITE の目安 1,200〜1,400W の上の値
  close(needEnergy([kettle], 1, 0.8).dailyWh, 140);
  close(needEnergy([kettle], 1, 0.8).peakW, 1400);
});

test("空欄・0・負・不正：行は飛ばす／全行が無効なら valid=false", () => {
  const r = needEnergy([{ w: NaN, hours: 3 }, { w: 10, hours: -1 }, { w: -5, hours: 2 }, { w: 10, hours: 2, count: -1 }, { w: 10, hours: 2, count: "abc" }, { w: 40, hours: 2 }], 1, 0.8);
  assert.equal(r.valid, true);
  close(r.dailyWh, 80);
  close(r.peakW, 40);
  assert.equal(needEnergy([], 3, 0.8).valid, false);
  assert.equal(needEnergy([{ w: 0, hours: 5 }], 3, 0.8).valid, false);
  assert.equal(needEnergy([{ w: 10, hours: 0 }], 3, 0.8).valid, false);
  assert.equal(needEnergy(EX, 0, 0.8).valid, false);
  assert.equal(needEnergy(EX, -1, 0.8).valid, false);
  assert.equal(needEnergy(EX, NaN, 0.8).valid, false);
  assert.equal(needEnergy(EX, 3, 0).valid, false);
  assert.equal(needEnergy(EX, 3, 1.01).valid, false);
  assert.equal(needEnergy(EX, 3, -0.5).valid, false);
  assert.equal(needEnergy(EX, 3, NaN).valid, false);
});

test("daysLasting／solarNeededPerDay の不正入力", () => {
  assert.equal(daysLasting(0, 1280, 0.8, 0).ok, false);
  assert.equal(daysLasting(-1, 1280, 0.8, 0).ok, false);
  assert.equal(daysLasting(NaN, 1280, 0.8, 0).ok, false);
  assert.equal(daysLasting("", 1280, 0.8, 0).ok, false);
  assert.equal(daysLasting(1000, 0, 0.8, 0).ok, false);
  assert.equal(daysLasting(1000, 1280, 0, 0).ok, false);
  assert.equal(daysLasting(1000, 1280, 0.8, -1).ok, false);
  assert.equal(daysLasting(1000, 1280, 0.8, Infinity).ok, false);
  // ソーラー空欄・NaN・未指定は 0 扱い
  for (const s of ["", NaN, undefined, null]) close(daysLasting(1000, 1280, 0.8, s).days, 0.625);
  assert.ok(Number.isNaN(solarNeededPerDay(0, 1280, 0.8, 3)));
  assert.ok(Number.isNaN(solarNeededPerDay(1000, 0, 0.8, 3)));
  assert.ok(Number.isNaN(solarNeededPerDay(1000, 1280, 0.8, 0)));
  assert.ok(Number.isNaN(solarNeededPerDay(1000, 1280, 1.5, 3)));
  assert.ok(Number.isNaN(solarNeededPerDay(NaN, 1280, 0.8, 3)));
});

test("補う量：容量が十分なら 0。ちょうど足りる境界も 0", () => {
  assert.equal(solarNeededPerDay(10000, 1280, 0.8, 3), 0); // 10000/3 > 1600
  assert.equal(solarNeededPerDay(4800, 1280, 0.8, 3), 0); // 4800/3 = 1600 ちょうど
  close(solarNeededPerDay(4799, 1280, 0.8, 3), 1600 - 4799 / 3, 1e-6);
  assert.equal(ceilWh(solarNeededPerDay(4799, 1280, 0.8, 3)), 1);
});

test("ceilWh：浮動小数点の誤差で繰り上がらない／端数は切り上げ", () => {
  assert.equal(ceilWh(30.000000000000004), 30);
  assert.equal(ceilWh(4800.0000001), 4800);
  assert.equal(ceilWh(4800.01), 4801);
  assert.equal(ceilWh(0), 0);
  assert.equal(ceilWh(0.4), 1);
  // 3日・80%：1.1×3/0.8 のような割り切れない値
  assert.equal(ceilWh(needEnergy([{ w: 11, hours: 1 }], 3, 0.8).requiredWh), 42); // 41.25
});

test("sizeClass：境界 300/500/700/1100/2200 は下の区分、空・0・負・NaN は空文字", () => {
  assert.match(sizeClass(300), /300Wh クラス以下/);
  assert.match(sizeClass(300.01), /500Wh クラス（中型）/);
  assert.match(sizeClass(500), /^500Wh クラス/);
  assert.match(sizeClass(500.01), /500〜700/);
  assert.match(sizeClass(700), /500〜700/);
  assert.match(sizeClass(700.01), /1,000Wh クラス/);
  assert.match(sizeClass(1100), /1,000Wh クラス/);
  assert.match(sizeClass(1100.01), /2,000Wh クラス（大型）/);
  assert.match(sizeClass(2200), /2,000Wh クラス（大型）/);
  assert.match(sizeClass(2200.01), /超える/);
  assert.equal(sizeClass(0), "");
  assert.equal(sizeClass(-1), "");
  assert.equal(sizeClass(NaN), "");
});

test("PRESETS：全件 W>0・時間>0、冷蔵庫は 35W×24h=840Wh、電気毛布 55W×8h=440Wh", () => {
  for (const p of PRESETS) assert.ok(p.w > 0 && p.hours > 0 && p.name);
  const f = PRESETS.find((p) => p.name.startsWith("冷蔵庫"));
  const b = PRESETS.find((p) => p.name.startsWith("電気毛布"));
  close(f.w * f.hours, 840);
  close(b.w * b.hours, 440);
  // 画面の初期表示（先頭4件）の1日分：15×2 + 10×5 + 840 + 440 = 1360
  close(needEnergy(PRESETS.slice(0, 4), 1, 0.8).dailyWh, 1360);
});
