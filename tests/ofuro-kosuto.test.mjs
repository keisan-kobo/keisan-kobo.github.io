import test from "node:test";
import assert from "node:assert/strict";
import { bathCost, heatKJ, DEFAULTS, WATER_SPECIFIC_HEAT } from "../src/tools/ofuro-kosuto/calc.js";

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const base = {
  volumeL: 200, waterTemp: 10, hotTemp: 40, eff: 80, cop: 3,
  gasPrice: 184.03, gasHeat: 45, lpgPrice: "", lpgKgPerM3: 1.99, lpgHeatMjKg: 51.24, elecPrice: 31, waterPrice: 333.3,
};

test("水の比熱 4.186、熱量：200L を 10→40℃ ＝ 4.186×200×30＝25,116kJ（≒6.9767kWh）", () => {
  assert.equal(WATER_SPECIFIC_HEAT, 4.186);
  close(heatKJ(200, 10, 40), 25116);
  close(25116 / 3600, 6.97666666666667, 1e-9);
});

test("都市ガス（ページ初期値・本文の例）：0.6977m3、ガス代 約128.4円、水道代 66.66円、合計 約195.1円", () => {
  const r = bathCost({ ...base, source: "citygas" });
  assert.equal(r.valid, true);
  close(r.usedBath, 25116 / 1000 / (45 * 0.8)); // 0.69767 m3
  close(r.energyBath, (25116 / 1000 / 36) * 184.03, 1e-9);
  assert.equal(Math.round(r.energyBath), 128);
  close(r.waterBath, 0.2 * 333.3, 1e-9); // 66.66
  assert.equal(Math.round(r.total), 195);
  close(r.month, r.total * 30);
  assert.equal(r.unit, "m³");
});

test("LPガス：単価が空欄ならエラー、入れれば 1m3＝101.9676MJ で計算", () => {
  assert.equal(bathCost({ ...base, source: "lpg" }).valid, false);
  const r = bathCost({ ...base, source: "lpg", lpgPrice: 1000 });
  assert.equal(r.valid, true);
  close(r.usedBath, 25116 / 1000 / (1.99 * 51.24 * 0.8), 1e-12);
  close(r.energyBath, r.usedBath * 1000, 1e-9);
});

test("電気温水器：効率100% → 6.9767kWh × 31円 ＝ 216.3円", () => {
  const r = bathCost({ ...base, source: "denki", eff: 100 });
  close(r.usedBath, 25116 / 3600, 1e-12);
  close(r.energyBath, (25116 / 3600) * 31, 1e-9);
  assert.equal(r.unit, "kWh");
});

test("エコキュート：COP3 → 電力 2.3256kWh × 31円 ＝ 72.1円。COP 空欄はエラー", () => {
  const r = bathCost({ ...base, source: "ecocute" });
  close(r.usedBath, 25116 / 3600 / 3, 1e-12);
  close(r.energyBath, (25116 / 3600 / 3) * 31, 1e-9);
  assert.equal(bathCost({ ...base, source: "ecocute", cop: "" }).valid, false);
  assert.equal(bathCost({ ...base, source: "ecocute", cop: 0 }).valid, false);
});

test("追い焚き（3℃上げ）：熱 4.186×200×3＝2,511.6kJ。水は増えない", () => {
  const r = bathCost({ ...base, source: "citygas", reheatRise: 3 });
  close(r.kjReheat, 2511.6);
  close(r.energyReheat, (2511.6 / 1000 / 36) * 184.03, 1e-9);
  close(r.waterTotal, 0.2 * 333.3, 1e-9);
});

test("シャワー（10L/分×5分＝50L、40℃、水温10℃）：熱 4.186×50×30＝6,279kJ、水 0.05m3", () => {
  const r = bathCost({ ...base, source: "citygas", showerLpm: 10, showerMin: 5, showerTemp: 40 });
  close(r.kjShower, 6279);
  close(r.showerWaterM3, 0.05);
  close(r.waterShower, 0.05 * 333.3, 1e-9);
  close(r.kjTotal, 25116 + 6279);
  close(r.energyTotal, ((25116 + 6279) / 1000 / 36) * 184.03, 1e-9);
});

test("水道料金が空欄なら水道代は出さない（合計は null）", () => {
  const r = bathCost({ ...base, source: "citygas", waterPrice: "" });
  assert.equal(r.hasWater, false);
  assert.equal(r.total, null);
  assert.ok(r.energyTotal > 0);
});

test("入力チェック", () => {
  assert.equal(bathCost({ ...base, source: "citygas", hotTemp: 10 }).valid, false); // 水温と同じ
  assert.equal(bathCost({ ...base, source: "citygas", volumeL: 0 }).valid, false);
  assert.equal(bathCost({ ...base, source: "citygas", eff: 0 }).valid, false);
  assert.equal(bathCost({ ...base, source: "citygas", eff: 101 }).valid, false);
  assert.equal(bathCost({ ...base, source: "xx" }).valid, false);
  assert.equal(bathCost({ ...base, source: "citygas", gasPrice: "" }).valid, false);
  assert.equal(DEFAULTS.waterPrice, 333.3);
  close((163 + 140) * 1.1, 333.3, 1e-9);
});
