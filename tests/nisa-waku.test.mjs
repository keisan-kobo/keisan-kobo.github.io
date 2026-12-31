import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { calc, TSUMITATE_ANNUAL, GROWTH_ANNUAL, ANNUAL_TOTAL, LIFETIME_TOTAL, LIFETIME_GROWTH } from "../src/tools/nisa-waku/calc.js";

// 根拠：金融庁 NISA特設ウェブサイト（年間120万/240万、生涯1,800万・成長1,200万、簿価管理、売却分は翌年以降に復活）

test("定数", () => {
  assert.equal(TSUMITATE_ANNUAL, 1200000);
  assert.equal(GROWTH_ANNUAL, 2400000);
  assert.equal(ANNUAL_TOTAL, 3600000);
  assert.equal(LIFETIME_TOTAL, 18000000);
  assert.equal(LIFETIME_GROWTH, 12000000);
});

test("全部空欄・1月：枠は満額、毎月は 360万÷12＝30万", () => {
  const r = calc({ month: 1 });
  assert.equal(r.valid, true);
  assert.equal(r.annualRemT, 1200000);
  assert.equal(r.annualRemG, 2400000);
  assert.equal(r.lifeRem, 18000000);
  assert.equal(r.lifeRemG, 12000000);
  assert.equal(r.canTotal, 3600000);
  assert.equal(r.monthlyT, 100000);
  assert.equal(r.monthlyG, 200000);
  assert.equal(r.monthlyTotal, 300000);
  assert.deepEqual(r.warnings, []);
});

test("本文の例：7月、今年 90万/100万、前年まで 300万/200万", () => {
  const r = calc({ thisT: 900000, thisG: 1000000, prevT: 3000000, prevG: 2000000, month: 7 });
  assert.equal(r.annualRemT, 300000);
  assert.equal(r.annualRemG, 1400000);
  assert.equal(r.balTotal, 6900000);
  assert.equal(r.lifeRem, 11100000);
  assert.equal(r.lifeRemG, 9000000);
  assert.equal(r.canTotal, 1700000);
  assert.equal(r.monthsLeft, 6);
  assert.equal(r.monthlyT, 50000);
  assert.equal(r.monthlyG, 233333);
  assert.equal(r.monthlyTotal, 283333);
});

test("12月：残り月数 1。円未満切り捨て", () => {
  const r = calc({ thisT: 1, month: 12 });
  assert.equal(r.monthsLeft, 1);
  assert.equal(r.monthlyT, 1199999);
  const r2 = calc({ thisT: 1000000, month: 8 }); // 200,000 ÷ 5 = 40,000
  assert.equal(r2.monthlyT, 40000);
  const r3 = calc({ thisT: 1199999, month: 1 }); // 1 ÷ 12 → 0
  assert.equal(r3.monthlyT, 0);
});

test("生涯の残りが年間枠より小さい：生涯でおさえる", () => {
  // 簿価残高 1,750万（つみたて550万・成長1,200万）→ 生涯残 50万、成長残 0
  const r = calc({ prevT: 5500000, prevG: 12000000, month: 1 });
  assert.equal(r.lifeRem, 500000);
  assert.equal(r.lifeRemG, 0);
  assert.equal(r.canG, 0);
  assert.equal(r.canT, 500000);
  assert.equal(r.canTotal, 500000);
  assert.equal(r.monthlyTotal, 41666);
});

test("成長投資枠の生涯残りが年間枠より小さい", () => {
  const r = calc({ prevG: 11000000, month: 1 }); // 成長残 100万、全体残 700万
  assert.equal(r.lifeRemG, 1000000);
  assert.equal(r.canG, 1000000);
  assert.equal(r.canT, 1200000);
  assert.equal(r.canTotal, 2200000);
});

test("売却：前年までの売却は今年の枠に反映、今年の売却は翌年に復活", () => {
  const r = calc({ prevT: 2000000, prevG: 5000000, soldPrevG: 1000000, soldThisT: 500000, soldThisG: 700000, month: 6 });
  assert.equal(r.balG, 4000000);
  assert.equal(r.balTotal, 6000000);
  assert.equal(r.lifeRem, 12000000); // 今年の売却では増えない
  assert.equal(r.restoreNext, 1200000);
  assert.equal(r.nextLifeRem, 13200000);
  assert.equal(r.lifeRemG, 8000000);
  assert.equal(r.nextLifeRemG, 8700000);
});

test("年間上限を超える入力：注意を出し、残りは 0", () => {
  const r = calc({ thisT: 1300000, thisG: 2500000, month: 3 });
  assert.equal(r.valid, true);
  assert.equal(r.annualRemT, 0);
  assert.equal(r.annualRemG, 0);
  assert.equal(r.canTotal, 0);
  assert.equal(r.monthlyTotal, 0);
  assert.equal(r.warnings.length, 2);
});

test("生涯上限を超える入力：注意", () => {
  const r = calc({ prevT: 7000000, prevG: 13000000, month: 3 });
  assert.equal(r.valid, true);
  assert.equal(r.lifeRem, 0);
  assert.equal(r.canTotal, 0);
  assert.equal(r.warnings.length, 2); // 総枠超え・成長1,200万超え
});

test("エラー：負・非数・売却が買付を超える・月が範囲外", () => {
  assert.equal(calc({ thisT: -1, month: 1 }).valid, false);
  assert.equal(calc({ thisT: "abc", month: 1 }).valid, false);
  assert.equal(calc({ prevT: 100, soldPrevT: 101, month: 1 }).valid, false);
  assert.equal(calc({ prevG: 100, soldPrevG: 50, soldThisG: 51, month: 1 }).valid, false);
  assert.equal(calc({ month: 0 }).valid, false);
  assert.equal(calc({ month: 13 }).valid, false);
  assert.equal(calc({ month: 1.5 }).valid, false);
});

test("今年買って今年売る分は保有簿価に含められる", () => {
  const r = calc({ thisG: 300000, soldThisG: 300000, month: 1 });
  assert.equal(r.valid, true);
  assert.equal(r.restoreNextG, 300000);
});

test("総枠が詰まった状態でつみたて分を売却すると、翌年は成長の残りも広がる（2026-12-08 修正）", () => {
  const r = calc({ prevT: 8000000, prevG: 9000000, soldThisT: 5000000, month: 6 });
  assert.equal(r.valid, true);
  // 翌年の簿価：つみたて300万・成長900万 → 総枠の残り600万、成長の残り300万
  assert.equal(r.nextLifeRem, 6000000);
  assert.equal(r.nextLifeRemG, 3000000);
});

test("本文：年間投資枠は受渡日の年で数える（約定した分、と書かない）", () => {
  const html = readFileSync(new URL("../src/tools/nisa-waku/body.html", import.meta.url), "utf8");
  assert.ok(!html.includes("約定した分"));
  assert.ok(html.includes("受渡日が2027年1月1日から12月31日までの買付"));
  // 締切の曜日（表は2026年の例）が正しいこと
  for (const m of html.matchAll(/12月(\d+)日（(.)）/g)) {
    assert.equal("日月火水木金土"[new Date(Date.UTC(2026, 11, Number(m[1]))).getUTCDay()], m[2], m[0]);
  }
});
