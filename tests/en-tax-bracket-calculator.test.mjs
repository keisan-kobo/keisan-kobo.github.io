import test from "node:test";
import assert from "node:assert/strict";
import { taxBrackets as tb, EDGES, RATES } from "../src/en/tools/tax-bracket-calculator/calc.js";

const close = (a, b, eps = 0.005) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

// Rev. Proc. 2025-32 sec 4.01 Tables 1-4 の「plus」額（手入力、calc.js とは独立）
const TABLE = {
  single: { edges: [12400, 50400, 105700, 201775, 256225, 640600], base: [0, 1240, 5800, 17966, 41024, 58448, 192979.25] },
  mfj: { edges: [24800, 100800, 211400, 403550, 512450, 768700], base: [0, 2480, 11600, 35932, 82048, 116896, 206583.5] },
  hoh: { edges: [17700, 67450, 105700, 201750, 256200, 640600], base: [0, 1770, 7740, 16155, 39207, 56631, 191171] },
  mfs: { edges: [12400, 50400, 105700, 201775, 256225, 384350], base: [0, 1240, 5800, 17966, 41024, 58448, 103291.75] },
};
const RATE = [0.10, 0.12, 0.22, 0.24, 0.32, 0.35, 0.37];

test("定数：ブラケット境界が Rev. Proc. の表と一致", () => {
  for (const s of Object.keys(TABLE)) assert.deepEqual(EDGES[s], TABLE[s].edges, s);
  assert.deepEqual(RATES, RATE);
});

test("全境界での累計税額が Rev. Proc. の「plus」額と一致（4区分×6境界）", () => {
  for (const s of Object.keys(TABLE)) {
    TABLE[s].edges.forEach((e, i) => {
      // 境界ちょうどの税額 = 次の区分の base
      close(tb({ status: s, income: e }).tax, TABLE[s].base[i + 1], 0.005);
    });
  }
});

test("境界の1ドル上：表の式（base + rate×超過）と一致", () => {
  for (const s of Object.keys(TABLE)) {
    TABLE[s].edges.forEach((e, i) => {
      const x = e + 1000.5;
      close(tb({ status: s, income: x }).tax, TABLE[s].base[i + 1] + RATE[i + 1] * 1000.5, 0.005);
    });
  }
});

test("本文の例：単身 85,000 → 13,412、限界 22%、実効 15.78%", () => {
  const r = tb({ status: "single", income: 85000 });
  close(r.tax, 13412);
  assert.equal(r.marginal, 0.22);
  close(r.effective, 13412 / 85000, 1e-9);
  assert.equal(r.toNext, 105700 - 85000);
});

test("0・境界ちょうど・最上位", () => {
  const z = tb({ status: "single", income: 0 });
  assert.equal(z.tax, 0); assert.equal(z.effective, 0); assert.equal(z.marginal, 0.10);
  assert.equal(tb({ status: "single", income: 12400 }).marginal, 0.10);
  assert.equal(tb({ status: "single", income: 12400.01 }).marginal, 0.12);
  const top = tb({ status: "mfj", income: 1000000 });
  close(top.tax, 206583.5 + 0.37 * (1000000 - 768700));
  assert.equal(top.marginal, 0.37); assert.equal(top.toNext, null);
});

test("手計算：MFJ 150,000 → 11,600+22%×49,200=22,424／HOH 60,000 → 1,770+12%×42,300=6,846", () => {
  close(tb({ status: "mfj", income: 150000 }).tax, 22424);
  close(tb({ status: "hoh", income: 60000 }).tax, 6846);
  close(tb({ status: "mfs", income: 500000 }).tax, 103291.75 + 0.37 * (500000 - 384350));
});

test("無効入力：空・負・非数", () => {
  assert.equal(tb({ income: "" }).valid, false);
  assert.equal(tb({ income: -1 }).valid, false);
  assert.equal(tb({ income: "x" }).valid, false);
  assert.equal(tb({ status: "bogus", income: 10000 }).status, "single");
});

test("2027：全境界の累計税額が Rev. Proc. 2026-35 sec 3.01 の「plus」額と一致", () => {
  const base = {
    single: [[12800, 1280], [52025, 5987], [109125, 18549], [208325, 42357], [264550, 60349], [661375, 199237.75]],
    mfj: [[25600, 2560], [104050, 11974], [218250, 37098], [416650, 84714], [529100, 120698], [793650, 213290.5]],
    hoh: [[18250, 1825], [69650, 7993], [109100, 16672], [208300, 40480], [264550, 58480], [661350, 197360]],
    mfs: [[12800, 1280], [52025, 5987], [109125, 18549], [208325, 42357], [264550, 60349], [396825, 106645.25]],
  };
  for (const [status, list] of Object.entries(base)) for (const [e, t] of list) {
    close(tb({ year: 2027, status, income: e }).tax, t);
    const i = list.findIndex((x) => x[0] === e);
    assert.equal(tb({ year: 2027, status, income: e + 1 }).marginal, RATE[i + 1]);
  }
  close(tb({ year: 2027, status: "single", income: 85000 }).tax, 13241.5); // 5,987＋22%×32,975
});
