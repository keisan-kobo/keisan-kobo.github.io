import test from "node:test";
import assert from "node:assert/strict";
import { compare, DEFAULTS, MJ_PER_KWH } from "../src/tools/danbou-hikaku/calc.js";

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const row = (r, k) => r.rows.find((x) => x.key === k);

test("単位：1kWh＝3.6MJ", () => assert.equal(MJ_PER_KWH, 3.6));

test("既定値は公式資料の値（灯油 36.6MJ/L、東京ガス 45MJ/m3・184.03円/m3、LPG プロパン 51.24MJ/kg、1.99kg/m3、31円/kWh、灯油 144.3円/L）", () => {
  assert.equal(DEFAULTS.keroHeat, 36.6);
  assert.equal(DEFAULTS.gasHeat, 45);
  assert.equal(DEFAULTS.gasPrice, 184.03);
  assert.equal(DEFAULTS.lpgHeatMjKg, 51.24);
  assert.equal(DEFAULTS.lpgKgPerM3, 1.99);
  assert.equal(DEFAULTS.elecPrice, 31);
  assert.equal(DEFAULTS.keroPrice, 144.3);
});

test("手計算（本文の例）：灯油 144.3円/L÷(36.6/3.6)＝14.19円/kWh、電気ヒーター 31円、エアコン COP3 は 31/3＝10.33円", () => {
  const r = compare({ ...DEFAULTS, lpgPrice: "" });
  close(row(r, "kerosene").perKwh, 144.3 / (36.6 / 3.6));
  close(row(r, "kerosene").perKwh, 14.1934426229508, 1e-9);
  close(row(r, "electric").perKwh, 31);
  close(row(r, "aircon").perKwh, 31 / 3);
  close(row(r, "citygas").perKwh, 184.03 / (45 / 3.6)); // 14.7224
  close(row(r, "citygas").perKwh, 14.7224, 1e-9);
});

test("1時間あたり＝1kWh あたり×必要な暖房能力（2kW）", () => {
  const r = compare({ ...DEFAULTS, lpgPrice: "" });
  close(row(r, "electric").perHour, 62);
  close(row(r, "aircon").perHour, 62 / 3);
  close(row(r, "kerosene").perHour, 2 * 14.1934426229508, 1e-9);
});

test("LPガス：単価1,000円/m3、1.99kg/m3、51.24MJ/kg、効率100% → 1m3＝101.9676MJ → 35.31円/kWh", () => {
  const r = compare({ ...DEFAULTS, lpgPrice: 1000 });
  const heatPerM3 = 1.99 * 51.24;
  close(heatPerM3, 101.9676);
  close(row(r, "lpg").perKwh, 1000 / (heatPerM3 / 3.6), 1e-9);
  assert.equal(Math.round(row(r, "lpg").perKwh * 100) / 100, 35.31);
});

test("効率を下げると費用が上がる（灯油 効率80%）", () => {
  const a = row(compare({ ...DEFAULTS }), "kerosene").perKwh;
  const b = row(compare({ ...DEFAULTS, keroEff: 80 }), "kerosene").perKwh;
  close(b, a / 0.8);
});

test("最安の判定と比：既定値ではエアコン(COP3)が最安、電気ヒーターは3倍", () => {
  const r = compare({ ...DEFAULTS, lpgPrice: "" });
  assert.equal(r.cheapestKey, "aircon");
  close(row(r, "aircon").ratio, 1);
  close(row(r, "electric").ratio, 3);
});

test("空欄の熱源は未入力として比べない／入力エラー", () => {
  const r = compare({ ...DEFAULTS, lpgPrice: "" });
  assert.equal(row(r, "lpg").status, "missing");
  const r2 = compare({ ...DEFAULTS, keroPrice: "" });
  assert.equal(row(r2, "kerosene").status, "missing");
  assert.equal(compare({ ...DEFAULTS, cop: 0 }).rows[0].status, "error");
  assert.equal(compare({ ...DEFAULTS, keroEff: 120 }).rows.find((x) => x.key === "kerosene").status, "error");
  assert.equal(compare({ ...DEFAULTS, powerKw: 0 }).valid, false);
  const r3 = compare({ ...DEFAULTS, powerKw: "" });
  assert.equal(row(r3, "electric").perHour, null);
});
