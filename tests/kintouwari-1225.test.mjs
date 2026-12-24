// 住民税の均等割・所得割がかからない所得の線（2026-12-25）
// 根拠：地方税法295条3項・附則3条の3、同法施行令47条の3、施行規則9条の21、東京都主税局（23区：45万円、35万円×人数＋31万円）
import test from "node:test";
import assert from "node:assert/strict";
import { estimate, residentLines, perCapitaStatus } from "../src/tools/shotokuzei/calc.js";

test("線：扶養なしは38万〜45万円、扶養1人は82.8万〜101万円（均等割）と112万円（所得割）", () => {
  assert.deepEqual(residentLines(0), { shotokuwari: 450000, perCapitaLow: 380000, perCapitaHigh: 450000 });
  assert.deepEqual(residentLines(1), { shotokuwari: 1120000, perCapitaLow: 828000, perCapitaHigh: 1010000 });
  assert.deepEqual([380000, 380001, 450000, 450001].map((x) => perCapitaStatus(x)), ["none", "varies", "varies", "due"]);
});

test("所得割が0でも、線を超えていれば均等割5,000円がかかる", () => {
  const r = estimate({ revenue: 1340000, social: 750000 }); // 合計所得60万円・社会保険料75万円
  assert.deepEqual([r.income, r.shotokuwari, r.perCapita, r.residentTotal], [600000, 0, 5000, 5000]);
  assert.equal(estimate({ revenue: 1190000 }).residentTotal, 0); // 所得45万円ちょうど
  assert.equal(estimate({ revenue: 1190001 }).residentTotal, 5000);
  assert.equal(estimate({ revenue: 5000000 }).residentTotal, 240500); // ふつうの年収は変わらない
});

test("扶養がいる人：線を少し超えた所得割は、線を超えた分まで", () => {
  const at = (revenue) => estimate({ revenue, social: 0, general: 1 });
  assert.equal(at(1860000).shotokuwari, 0); // 所得112万円
  assert.equal(at(1870000).shotokuwari, 10000); // 所得113万円。113−43−33＝37万→37,000−5,000＝32,000 だが、超えた1万円まで
  assert.equal(at(1870000).residentTotal, 15000);
});
