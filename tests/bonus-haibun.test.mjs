import test from "node:test";
import assert from "node:assert/strict";
import { calcHaibun, fillReserve, pctAmount, MAX_ROWS } from "../src/tools/bonus-haibun/calc.js";

const rows = [
  { name: "先取り貯金", mode: "pct", value: 30 },
  { name: "返済", mode: "pct", value: 20 },
  { name: "大きな買い物", mode: "yen", value: 50000 },
  { name: "帰省・旅行", mode: "yen", value: 50000 },
  { name: "家族", mode: "pct", value: 5 },
  { name: "ごほうび", mode: "pct", value: 5 },
  { name: "予備", mode: "pct", value: 5 },
];

test("初期の例：手計算（500,000円）", () => {
  const r = calcHaibun({ takeHome: 500000, rows });
  assert.equal(r.valid, true);
  assert.deepEqual(r.items.map((i) => i.amount), [150000, 100000, 50000, 50000, 25000, 25000, 25000]);
  assert.equal(r.total, 425000);
  assert.equal(r.unallocated, 75000);
  assert.equal(r.excess, 0);
  assert.equal(r.state, "unallocated");
  assert.equal(r.items[0].share, 30);
  assert.equal(r.totalShare, 85);
});

test("端数：％の枠は円未満切り捨て、残りは未配分", () => {
  assert.equal(pctAmount(333333, 5), 16666); // 16666.65
  assert.equal(pctAmount(100, 33.33), 33);
  assert.equal(pctAmount(1000000000, 0.01), 100000);
  const r = calcHaibun({ takeHome: 333333, rows: [{ name: "a", mode: "pct", value: 50 }, { name: "b", mode: "pct", value: 50 }] });
  assert.deepEqual(r.items.map((i) => i.amount), [166666, 166666]);
  assert.equal(r.unallocated, 1);
});

test("小数％の誤差なし（0.1・0.29 など）", () => {
  assert.equal(pctAmount(1000, 0.29), 2); // 2.9
  assert.equal(pctAmount(10000, 0.29), 29);
  assert.equal(pctAmount(10000, 0.07), 7);
});

test("ちょうど・超過", () => {
  let r = calcHaibun({ takeHome: 1000, rows: [{ name: "a", mode: "pct", value: 60 }, { name: "b", mode: "yen", value: 400 }] });
  assert.equal(r.state, "exact");
  assert.equal(r.unallocated, 0);
  r = calcHaibun({ takeHome: 1000, rows: [{ name: "a", mode: "pct", value: 60 }, { name: "b", mode: "yen", value: 500 }] });
  assert.equal(r.state, "excess");
  assert.equal(r.excess, 100);
  assert.equal(r.unallocated, 0);
});

test("空欄の行は無視、全部空欄はエラー", () => {
  const r = calcHaibun({ takeHome: 1000, rows: [{ name: "a", mode: "yen", value: NaN }, { name: "b", mode: "yen", value: 300 }] });
  assert.equal(r.items.length, 1);
  assert.equal(calcHaibun({ takeHome: 1000, rows: [{ name: "a", mode: "yen", value: "" }] }).valid, false);
  assert.equal(calcHaibun({ takeHome: 1000, rows: [] }).valid, false);
});

test("入力の検証", () => {
  const ok = [{ name: "a", mode: "yen", value: 1 }];
  assert.equal(calcHaibun({ takeHome: NaN, rows: ok }).valid, false);
  assert.equal(calcHaibun({ takeHome: 0, rows: ok }).valid, false);
  assert.equal(calcHaibun({ takeHome: -5, rows: ok }).valid, false);
  assert.equal(calcHaibun({ takeHome: 1000.5, rows: ok }).valid, false);
  assert.equal(calcHaibun({ takeHome: 2e9, rows: ok }).valid, false);
  assert.equal(calcHaibun({ takeHome: 1000, rows: [{ name: "a", mode: "pct", value: 101 }] }).valid, false);
  assert.equal(calcHaibun({ takeHome: 1000, rows: [{ name: "a", mode: "pct", value: 1.234 }] }).valid, false);
  assert.equal(calcHaibun({ takeHome: 1000, rows: [{ name: "a", mode: "yen", value: 1.5 }] }).valid, false);
  assert.equal(calcHaibun({ takeHome: 1000, rows: [{ name: "a", mode: "yen", value: -1 }] }).valid, false);
  assert.equal(calcHaibun({ takeHome: 1000, rows: [{ name: "a", mode: "yen", value: Infinity }] }).valid, false);
  assert.equal(calcHaibun({ takeHome: 1000, rows: [{ name: "a", mode: "x", value: 1 }] }).valid, false);
  assert.equal(calcHaibun({ takeHome: 1000, rows: Array.from({ length: MAX_ROWS + 1 }, () => ok[0]) }).valid, false);
  assert.equal(calcHaibun({ takeHome: 1000, rows: [{ name: " ", mode: "yen", value: 1 }] }).items[0].name, "（名前なし）");
});

test("未配分を予備に回す", () => {
  assert.deepEqual(fillReserve({ takeHome: 500000, rows }, 6), { mode: "yen", value: 100000 });
  const blankRow = [...rows.slice(0, 6), { name: "予備", mode: "yen", value: NaN }];
  assert.deepEqual(fillReserve({ takeHome: 500000, rows: blankRow }, 6), { mode: "yen", value: 100000 });
  assert.equal(fillReserve({ takeHome: 1000, rows: [{ name: "a", mode: "yen", value: 1000 }] }, 0), null);
  // 回した後は未配分0
  const next = rows.map((r, i) => (i === 6 ? { name: "予備", ...fillReserve({ takeHome: 500000, rows }, 6) } : r));
  assert.equal(calcHaibun({ takeHome: 500000, rows: next }).state, "exact");
});
