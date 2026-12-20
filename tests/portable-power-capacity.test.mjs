import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PRESETS, requiredCapacity, runtimeHours, sizeClass, ceilWh } from "../src/tools/portable-power-capacity/calc.js";

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("通常：電気毛布 55W×8h、効率80%、1日 → 440Wh / 550Wh / 55W", () => {
  const r = requiredCapacity([{ w: 55, hours: 8, count: 1 }], 0.8, 1);
  assert.equal(r.valid, true);
  close(r.loadWh, 440);
  close(r.requiredWh, 550);
  close(r.peakW, 55);
});

test("複数台：PC 60W×3h×2台 + LED 10W×5h(台数省略) → 410Wh / 512.5Wh / 130W", () => {
  const r = requiredCapacity(
    [
      { w: 60, hours: 3, count: 2 },
      { w: 10, hours: 5 },
    ],
    0.8,
    1
  );
  close(r.loadWh, 410);
  close(r.requiredWh, 512.5);
  close(r.peakW, 130);
});

test("台数が空文字なら1台として扱う", () => {
  const r = requiredCapacity([{ w: 100, hours: 2, count: "" }], 1, 1);
  close(r.loadWh, 200);
  close(r.peakW, 100);
});

test("日数：3日分 → 1320Wh / 1650Wh、定格出力は日数に依存しない", () => {
  const r = requiredCapacity([{ w: 55, hours: 8, count: 1 }], 0.8, 3);
  close(r.loadWh, 1320);
  close(r.requiredWh, 1650);
  close(r.peakW, 55);
});

test("日数：0.5日（小数）→ 220Wh / 275Wh", () => {
  const r = requiredCapacity([{ w: 55, hours: 8, count: 1 }], 0.8, 0.5);
  close(r.loadWh, 220);
  close(r.requiredWh, 275);
});

test("空欄・不正な行は無視し、有効な行だけ集計する", () => {
  const r = requiredCapacity(
    [
      { w: NaN, hours: 5, count: "1" }, // W 空欄
      { w: 30, hours: NaN, count: "1" }, // 時間空欄
      { w: -10, hours: 1, count: "1" }, // 負
      { w: 30, hours: 8, count: "1" }, // 有効 240Wh
    ],
    0.8,
    1
  );
  assert.equal(r.valid, true);
  close(r.loadWh, 240);
  close(r.requiredWh, 300);
  close(r.peakW, 30);
});

test("すべて空欄なら valid:false で 0", () => {
  const r = requiredCapacity([{ w: NaN, hours: NaN, count: "" }], 0.8, 1);
  assert.deepEqual(r, { loadWh: 0, requiredWh: 0, peakW: 0, valid: false });
  assert.equal(requiredCapacity([], 0.8, 1).valid, false);
});

test("効率100%：必要容量 = 消費電力量", () => {
  const r = requiredCapacity([{ w: 100, hours: 4, count: 1 }], 1, 1);
  close(r.loadWh, 400);
  close(r.requiredWh, 400);
});

test("不正値：効率 0・負・1超・NaN は valid:false", () => {
  const it = [{ w: 100, hours: 1, count: 1 }];
  for (const eff of [0, -0.5, 1.01, NaN]) {
    const r = requiredCapacity(it, eff, 1);
    assert.equal(r.valid, false, `eff=${eff}`);
    assert.ok(Number.isNaN(r.requiredWh));
  }
});

test("不正値：日数 0・負・NaN は valid:false", () => {
  const it = [{ w: 100, hours: 1, count: 1 }];
  for (const d of [0, -1, NaN]) {
    assert.equal(requiredCapacity(it, 0.8, d).valid, false, `days=${d}`);
  }
});

test("台数0の行は 0Wh（有効扱い。UI は『0 Wh 以上』と出る）", () => {
  const r = requiredCapacity([{ w: 100, hours: 1, count: 0 }], 0.8, 1);
  assert.equal(r.valid, true);
  close(r.requiredWh, 0);
});

test("runtimeHours：1000Wh・100W・80% → 8時間", () => {
  close(runtimeHours(1000, 100, 0.8), 8);
});

test("runtimeHours：500Wh・電気ケトル1400W・80% → 2/7時間", () => {
  close(runtimeHours(500, 1400, 0.8), 2 / 7);
});

test("プリセット：NITE の目安（電子レンジ1500W・ケトル1400W・ドライヤー1200W）と本文が一致し、power-strip ともそろう", async () => {
  const w = (list, n) => list.find((p) => p.name.includes(n)).w;
  const strip = (await import("../src/tools/power-strip/calc.js")).PRESETS;
  const body = readFileSync(new URL("../src/tools/portable-power-capacity/body.html", import.meta.url), "utf8");
  for (const [n, v] of [["電子レンジ", 1500], ["電気ケトル", 1400], ["ドライヤー", 1200]]) {
    assert.equal(w(PRESETS, n), v);
    assert.equal(w(strip, n), v);
    assert.ok(body.includes(`${n} ${v}W`), n);
  }
  assert.ok(body.includes(`炊飯器の初期値の ${w(PRESETS, "炊飯器")}W`));
  // 電子レンジ＋ケトルを各0.1時間：150＋140＝290Wh、÷0.8＝362.5Wh、同時なら2900W
  const r = requiredCapacity(PRESETS.filter((p) => /レンジ|ケトル/.test(p.name)), 0.8, 1);
  close(r.loadWh, 290);
  close(r.requiredWh, 362.5);
  close(r.peakW, 2900);
});

test("runtimeHours：効率100%と境界", () => {
  close(runtimeHours(300, 40, 1), 7.5);
  close(runtimeHours(300, 40, 0.0001), 0.0001 * 300 / 40);
});

test("runtimeHours：容量0・負、消費電力0・負、効率0・1超・NaN は NaN", () => {
  for (const args of [
    [0, 100, 0.8],
    [-1, 100, 0.8],
    [1000, 0, 0.8],
    [1000, -5, 0.8],
    [1000, 100, 0],
    [1000, 100, 1.01],
    [NaN, 100, 0.8],
    [1000, NaN, 0.8],
  ]) {
    assert.ok(Number.isNaN(runtimeHours(...args)), `args=${args}`);
  }
});

test("冷蔵庫の年間消費電力量 → 平均W の換算（300kWh/年 ≒ 34.2W）", () => {
  const avgW = (300 * 1000) / 8760;
  assert.equal(Math.round(avgW), 34);
  assert.ok(PRESETS.find((p) => p.name.startsWith("冷蔵庫")).w >= 30);
});

test("sizeClass：区切りの境界（300/700/1100/2200）", () => {
  assert.equal(sizeClass(0), "");
  assert.equal(sizeClass(NaN), "");
  assert.match(sizeClass(300), /300Wh クラス以下/);
  assert.match(sizeClass(300.01), /^500Wh クラス/);
  assert.match(sizeClass(500.01), /500〜700Wh/);
  assert.match(sizeClass(700), /500〜700Wh/);
  assert.match(sizeClass(700.01), /1,000Wh/);
  assert.match(sizeClass(1100), /1,000Wh/);
  assert.match(sizeClass(1100.01), /2,000Wh クラス（大型）/);
  assert.match(sizeClass(2200), /2,000Wh クラス（大型）/);
  assert.match(sizeClass(2200.01), /超える/);
});

test("プリセットは正の値で、1日の時間は24h以内", () => {
  for (const p of PRESETS) {
    assert.ok(p.w > 0 && p.hours > 0 && p.hours <= 24, p.name);
  }
});

// 効率70%のとき 21/0.7 = 30.000000000000004。表示用の ceilWh で 30 になること（2026-12-02 修正）
test("浮動小数点：21Wh ÷ 70% を切り上げても 30Wh", () => {
  const r = requiredCapacity([{ w: 21, hours: 1, count: 1 }], 70 / 100, 1);
  assert.equal(ceilWh(r.requiredWh), 30);
  assert.equal(ceilWh(30.2), 31);
});
