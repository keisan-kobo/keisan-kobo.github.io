import test from "node:test";
import assert from "node:assert/strict";
import { ratioByArea, ratioByHours, anbun } from "../src/tools/kaji-anbun/calc.js";

// 根拠：国税庁 No.2210（家事関連費）。式は 支出×事業割合、年額＝月額×月数×事業割合

test("面積比：6㎡/30㎡＝20%、0＝0%、全部＝100%", () => {
  assert.equal(ratioByArea(6, 30), 20);
  assert.equal(ratioByArea(0, 30), 0);
  assert.equal(ratioByArea(30, 30), 100);
  assert.equal(ratioByArea(7.5, 25), 30);
});

test("面積比：不正値は NaN（全体0、事業＞全体、負、空欄）", () => {
  for (const [a, t] of [[6, 0], [31, 30], [-1, 30], ["", 30], [6, ""], [6, -5]]) assert.ok(Number.isNaN(ratioByArea(a, t)), `${a}/${t}`);
});

test("時間比：6h/16h＝37.5%、8/8＝100%、24h超は NaN、事業＞合計は NaN", () => {
  assert.equal(ratioByHours(6, 16), 37.5);
  assert.equal(ratioByHours(8, 8), 100);
  assert.equal(ratioByHours(0, 16), 0);
  for (const [a, t] of [[6, 25], [17, 16], [-1, 16], [6, 0], ["", 16]]) assert.ok(Number.isNaN(ratioByHours(a, t)), `${a}/${t}`);
});

test("本文の例：家賃8万・20%／通信費8千・50%／光熱費1万・20%（12か月）", () => {
  // 家賃 16,000/月・192,000/年、通信費 4,000・48,000、光熱 2,000・24,000。月合計22,000、年264,000
  const r = anbun({ items: [
    { name: "家賃", monthly: 80000, ratio: 20 },
    { name: "光熱費", monthly: 10000, ratio: 20 },
    { name: "通信費", monthly: 8000, ratio: 50 },
  ] });
  assert.equal(r.valid, true);
  assert.deepEqual(r.rows.map((x) => [x.bizMonthly, x.bizAnnual, x.annual]), [[16000, 192000, 960000], [2000, 24000, 120000], [4000, 48000, 96000]]);
  assert.equal(r.bizMonthly, 22000);
  assert.equal(r.bizAnnual, 264000);
  assert.equal(r.annual, 1176000);
  assert.equal(r.privateAnnual, 912000);
  assert.equal(r.totalMonthly, 98000);
});

test("月数：7か月なら 80,000×7×20%＝112,000。1〜12以外・小数は不正", () => {
  assert.equal(anbun({ items: [{ name: "a", monthly: 80000, ratio: 20 }], months: 7 }).bizAnnual, 112000);
  assert.equal(anbun({ items: [{ name: "a", monthly: 80000, ratio: 20 }] }).months, 12);
  for (const m of [0, 13, 1.5, -1]) assert.equal(anbun({ items: [{ name: "a", monthly: 1, ratio: 1 }], months: m }).valid, false, String(m));
  assert.equal(anbun({ items: [{ name: "a", monthly: 1000, ratio: 50 }], months: 1 }).bizAnnual, 500);
});

test("端数：10,001円×33.3% → 月 3,330（3,330.3）、年 120,012×33.3%＝39,963.996→39,963（月額×12とは一致しない）", () => {
  const r = anbun({ items: [{ name: "a", monthly: 10001, ratio: 33.3 }] });
  assert.equal(r.rows[0].bizMonthly, 3330);
  assert.equal(r.rows[0].bizAnnual, 39963);
});

test("割合 0・100、割合空欄＝0、月額0は有効", () => {
  const r = anbun({ items: [{ name: "a", monthly: 5000, ratio: 100 }, { name: "b", monthly: 5000, ratio: 0 }, { name: "c", monthly: 5000, ratio: "" }, { name: "d", monthly: 0, ratio: 50 }] });
  assert.equal(r.bizMonthly, 5000);
  assert.equal(r.bizAnnual, 60000);
  assert.equal(r.privateAnnual, 120000);
});

test("空欄の行は無視、全部空欄・不正値は valid:false", () => {
  assert.equal(anbun({ items: [{ name: "a", monthly: "", ratio: 50 }, { name: "b", monthly: 3000, ratio: 50 }] }).rows.length, 1);
  assert.equal(anbun({ items: [{ name: "a", monthly: "", ratio: 50 }] }).valid, false);
  assert.equal(anbun({ items: [] }).valid, false);
  assert.equal(anbun({}).valid, false);
  assert.equal(anbun({ items: [{ name: "a", monthly: -1, ratio: 50 }] }).valid, false);
  assert.equal(anbun({ items: [{ name: "a", monthly: 100, ratio: 101 }] }).valid, false);
  assert.equal(anbun({ items: [{ name: "a", monthly: 100, ratio: -1 }] }).valid, false);
});

test("極端な値：月額1億円×100%×12か月", () => {
  assert.equal(anbun({ items: [{ name: "a", monthly: 100000000, ratio: 100 }] }).bizAnnual, 1200000000);
});

// 指摘（要修正・軽微）：(monthly*ratio)/100 の浮動小数点誤差で1円ずれる。手計算 1,000×65.1%＝651
test("割合の浮動小数点誤差（1,000円×65.1%）", { todo: "calc.js 45〜46行。月 650（正しくは651）、年 7,811（正しくは 1,000×12×65.1%＝7,812）" }, () => {
  const r = anbun({ items: [{ name: "a", monthly: 1000, ratio: 65.1 }] });
  assert.equal(r.rows[0].bizMonthly, 651);
  assert.equal(r.rows[0].bizAnnual, 7812);
});
