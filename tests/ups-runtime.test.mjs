import test from "node:test";
import assert from "node:assert/strict";
import { ratedWatts, batteryWh, runtimeMinutes, requiredWh, formatMinutes } from "../src/tools/ups-runtime/calc.js";

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("定格 W = VA × 力率：750VA×0.6=450W、1000VA×0.6=600W、1000VA×1.0=1000W", () => {
  assert.equal(ratedWatts(750, 0.6), 450);
  assert.equal(ratedWatts(1000, 0.6), 600);
  assert.equal(ratedWatts(1000, 1), 1000);
  close(ratedWatts(1500, 0.9), 1350);
});

test("定格 W：0・空・負・力率>1・文字は NaN（力率 1 は可）", () => {
  for (const [va, pf] of [[0, 0.6], [750, 0], [-750, 0.6], [750, -0.6], [750, 1.01], ["", 0.6], [750, ""], [NaN, 0.6], [Infinity, 0.6], ["750", 0.6]]) {
    assert.ok(Number.isNaN(ratedWatts(va, pf)), `${va},${pf}`);
  }
});

test("バッテリー Wh：12V×9Ah×1個=108Wh（本文）、12V×7Ah×2個=168Wh、Wh 直接入力が優先", () => {
  assert.equal(batteryWh({ volt: 12, ah: 9, count: 1 }), 108);
  assert.equal(batteryWh({ volt: 12, ah: 7, count: 2 }), 168);
  assert.equal(batteryWh({ wh: 100, volt: 12, ah: 9 }), 100);
  assert.equal(batteryWh({ volt: 12, ah: 9 }), 108);
  assert.equal(batteryWh({ volt: 12, ah: 9, count: NaN }), 108);
  assert.equal(batteryWh({ volt: 12, ah: 9, count: 0 }), 108); // 0 個は 1 個扱い（仕様）
  assert.equal(batteryWh({ wh: 0, volt: 12, ah: 9 }), 108);
});

test("バッテリー Wh：電圧・Ah が 0・空・負なら NaN", () => {
  for (const p of [{ volt: 0, ah: 9 }, { volt: 12, ah: 0 }, { volt: NaN, ah: 9 }, { volt: 12, ah: -1 }, {}, { wh: -5 }]) assert.ok(Number.isNaN(batteryWh(p)), JSON.stringify(p));
});

test("手計算1（本文）：108Wh×0.8×0.85÷100W×60 = 44.064分、劣化半分で 22.032分、75%で 33.048分", () => {
  const r = runtimeMinutes({ batteryWh: 108, loadW: 100 });
  assert.equal(r.ok, true);
  close(r.minutes, 44.064);
  assert.equal(formatMinutes(r.minutes), "44分");
  close(runtimeMinutes({ batteryWh: 108, loadW: 100, health: 0.5 }).minutes, 22.032);
  close(runtimeMinutes({ batteryWh: 108, loadW: 100, health: 0.75 }).minutes, 33.048);
});

test("手計算2：係数 100%、Wh÷W×60：100Wh÷50W=2時間=120分、負荷2倍で半分", () => {
  const p = { batteryWh: 100, loadW: 50, usable: 1, efficiency: 1, health: 1 };
  close(runtimeMinutes(p).minutes, 120);
  close(runtimeMinutes({ ...p, loadW: 100 }).minutes, 60);
  assert.equal(formatMinutes(120), "2時間0分");
});

test("過負荷：負荷 > 定格で overloaded、= は false、負荷割合 = 負荷÷定格", () => {
  const base = { batteryWh: 108, loadW: 450, ratedW: 450 };
  assert.equal(runtimeMinutes(base).overloaded, false);
  close(runtimeMinutes(base).loadRatio, 1);
  const over = runtimeMinutes({ ...base, loadW: 451 });
  assert.equal(over.overloaded, true);
  close(over.loadRatio, 451 / 450);
  const no = runtimeMinutes({ batteryWh: 108, loadW: 100 });
  assert.equal(no.overloaded, false);
  assert.ok(Number.isNaN(no.loadRatio));
  close(runtimeMinutes({ batteryWh: 108, loadW: 360, ratedW: 450 }).loadRatio, 0.8);
});

test("逆算：100W を 10分 → 100×(10/60)÷(0.8×0.85)=24.5098Wh。往復すると 10分に戻る", () => {
  const need = requiredWh({ loadW: 100, minutes: 10 });
  close(need, 24.509804, 1e-5);
  close(runtimeMinutes({ batteryWh: need, loadW: 100 }).minutes, 10, 1e-4);
  close(requiredWh({ loadW: 100, minutes: 10, health: 0.5 }), 2 * need, 1e-5);
  close(requiredWh({ loadW: 100, minutes: 60, usable: 1, efficiency: 1, health: 1 }), 100);
});

test("0・空欄・負・係数範囲外：runtime は ok:false、requiredWh は NaN", () => {
  for (const p of [{ batteryWh: 0, loadW: 100 }, { batteryWh: 100, loadW: 0 }, { batteryWh: NaN, loadW: 100 }, { batteryWh: 100, loadW: NaN }, { batteryWh: 100, loadW: -5 }, {}]) {
    assert.equal(runtimeMinutes(p).ok, false, JSON.stringify(p));
  }
  for (const f of [0, -0.1, 1.01, NaN]) {
    assert.equal(runtimeMinutes({ batteryWh: 100, loadW: 100, usable: f }).ok, false, `usable ${f}`);
    assert.equal(runtimeMinutes({ batteryWh: 100, loadW: 100, efficiency: f }).ok, false, `eff ${f}`);
    assert.equal(runtimeMinutes({ batteryWh: 100, loadW: 100, health: f }).ok, false, `health ${f}`);
    assert.ok(Number.isNaN(requiredWh({ loadW: 100, minutes: 10, usable: f })));
  }
  for (const [l, m] of [[0, 10], [100, 0], [-1, 10], [100, -1], [NaN, 10], [100, NaN]]) assert.ok(Number.isNaN(requiredWh({ loadW: l, minutes: m })), `${l},${m}`);
});

test("formatMinutes：0.5分=30秒、59.4→59分、90→1時間30分、0=0秒、負・NaN は —", () => {
  assert.equal(formatMinutes(0.5), "30秒");
  assert.equal(formatMinutes(59.4), "59分");
  assert.equal(formatMinutes(90), "1時間30分");
  assert.equal(formatMinutes(0), "0秒");
  assert.equal(formatMinutes(-1), "—");
  assert.equal(formatMinutes(NaN), "—");
  assert.equal(formatMinutes(Infinity), "—");
});

test("極端値：1e9Wh÷1W、0.001Wh÷1e6W でも有限・非負", () => {
  assert.ok(Number.isFinite(runtimeMinutes({ batteryWh: 1e9, loadW: 1 }).minutes));
  const tiny = runtimeMinutes({ batteryWh: 0.001, loadW: 1e6 });
  assert.equal(tiny.ok, true);
  assert.ok(tiny.minutes >= 0 && Number.isFinite(tiny.minutes));
});
