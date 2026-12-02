import test from "node:test";
import assert from "node:assert/strict";
import { MAX_YEARS, TABLE, TABLE_MAX_YEARS, STAGES, humanYears, toMonths, fromMonths, lifeStage } from "../src/tools/neko-age/calc.js";

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

// 環境省パンフレット（h2509a/07.pdf）「小・中型犬、猫」の列（画像で目視確認、2026-12-02）
const ENV = { 1: 15, 2: 24, 3: 28, 4: 32, 5: 36, 6: 40, 7: 44, 8: 48, 9: 52, 10: 56, 11: 60, 12: 64, 13: 68, 14: 72, 15: 76, 16: 80, 17: 84 };

test("定数・表：環境省の表（1〜17歳）と全件一致。1歳15・2歳24・以降＋4", () => {
  assert.equal(TABLE_MAX_YEARS, 17);
  assert.equal(MAX_YEARS, 30);
  for (const [y, h] of Object.entries(ENV)) {
    assert.equal(TABLE[y - 1], h, `${y}歳 TABLE`);
    assert.equal(humanYears(Number(y)), h, `${y}歳 humanYears`);
    assert.equal(fromMonths(Number(y) * 12).human, h, `${y}歳 fromMonths`);
  }
  for (let y = 3; y <= 17; y++) assert.equal(TABLE[y - 1] - TABLE[y - 2], 4);
});

test("手計算1：10歳＝24＋4×8＝56（本文・FAQ）。2歳＝24、3歳＝28、17歳＝84", () => {
  assert.equal(humanYears(10), 56);
  assert.equal(24 + 4 * (10 - 2), 56);
  assert.equal(humanYears(2), 24);
  assert.equal(humanYears(3), 28);
  assert.equal(humanYears(17), 84);
});

test("手計算2：端数は直線補間。1.5歳＝15＋9×0.5＝19.5、2.5歳＝26、0.5歳＝7.5、1か月＝1.25、11か月＝13.75", () => {
  assert.equal(humanYears(1.5), 19.5);
  assert.equal(humanYears(2.5), 26);
  assert.equal(humanYears(0.5), 7.5);
  assert.equal(fromMonths(1).human, 1.25);
  assert.equal(fromMonths(6).human, 7.5);
  assert.equal(fromMonths(11).human, 13.75);
  assert.equal(fromMonths(18).human, 19.5);
  assert.equal(fromMonths(30).human, 26);
});

test("境界：0歳＝0、1歳・2歳の前後で連続。30歳＝24＋4×28＝136 は有効、30.01・負・NaN は NaN", () => {
  assert.equal(humanYears(0), 0);
  close(humanYears(1 - 1e-9), 15, 1e-6);
  close(humanYears(1 + 1e-9), 15, 1e-6);
  close(humanYears(2 - 1e-9), 24, 1e-6);
  close(humanYears(2 + 1e-9), 24, 1e-6);
  assert.equal(humanYears(30), 136);
  for (const bad of [30.01, 31, -0.1, -1, NaN, Infinity, "", undefined, null, "abc"]) assert.ok(Number.isNaN(humanYears(bad)), String(bad));
  let prev = -1;
  for (let c = 0; c <= 30; c += 0.05) {
    const h = humanYears(Math.round(c * 100) / 100);
    assert.ok(h > prev, String(c));
    prev = h;
  }
});

test("toMonths：0歳0か月は NaN、0歳1か月＝1、1歳＝12、1歳11か月＝23。か月12・負・小数は NaN。空欄(NaN)は 0 扱い", () => {
  assert.ok(Number.isNaN(toMonths(0, 0)));
  assert.equal(toMonths(0, 1), 1);
  assert.equal(toMonths(1, 0), 12);
  assert.equal(toMonths(1, 11), 23);
  assert.equal(toMonths(3, NaN), 36);
  assert.equal(toMonths(NaN, 6), 6);
  assert.ok(Number.isNaN(toMonths(NaN, NaN)));
  for (const [y, m] of [[0, 12], [0, -1], [-1, 0], [1.5, 0], [0, 1.5], [1, 12]]) assert.ok(Number.isNaN(toMonths(y, m)), `${y},${m}`);
});

test("fromMonths の境界：0・小数・負・361か月は無効、1か月と360か月は有効。inTable／byMonthEstimate／beyondTable の判定", () => {
  for (const bad of [0, -1, 1.5, 361, NaN, "", undefined]) assert.equal(fromMonths(bad).valid, false, String(bad));
  assert.equal(fromMonths(1).valid, true);
  assert.equal(fromMonths(360).valid, true);
  assert.equal(fromMonths(360).human, 136);
  const m6 = fromMonths(6);
  assert.deepEqual([m6.byMonthEstimate, m6.inTable, m6.beyondTable], [true, false, false]);
  const y1 = fromMonths(12);
  assert.deepEqual([y1.byMonthEstimate, y1.inTable, y1.beyondTable], [false, true, false]);
  const m18 = fromMonths(18);
  assert.deepEqual([m18.byMonthEstimate, m18.inTable, m18.beyondTable], [false, false, false]);
  const y17 = fromMonths(204);
  assert.deepEqual([y17.inTable, y17.beyondTable], [true, false]);
  const m205 = fromMonths(205);
  assert.deepEqual([m205.inTable, m205.beyondTable], [false, true]);
  assert.equal(fromMonths(18 * 12).beyondTable, true);
});

test("ライフステージ（AAHA/AAFP 2021）：〜1歳未満、1〜6歳、7〜9歳（10歳はシニアに入れる）、10歳以上。境界を月数で確認", () => {
  const key = (months) => fromMonths(months).stage.key;
  assert.equal(key(1), "kitten");
  assert.equal(key(11), "kitten");
  assert.equal(key(12), "young");
  assert.equal(key(83), "young");
  assert.equal(key(84), "mature");
  assert.equal(key(119), "mature");
  assert.equal(key(120), "senior");
  assert.equal(key(360), "senior");
  assert.equal(lifeStage(NaN), null);
  assert.equal(lifeStage(-1), null);
  assert.equal(lifeStage(0).key, "kitten");
  assert.deepEqual(STAGES.map((s) => s.key), ["kitten", "young", "mature", "senior"]);
});
