import test from "node:test";
import assert from "node:assert/strict";
import { calcKounetsu, unitPrice, pctChange, decompose, MAX_ROWS } from "../src/tools/kounetsuhi-zennen-hikaku/calc.js";

const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) < e, `${a} != ${b}`);
const row = (label, cu, cc, pu, pc) => ({ label, curUsage: cu, curCost: cc, prevUsage: pu, prevCost: pc });
const defaults = [row("1月", 320, 9800, 300, 8400), row("2月", 350, 10900, 330, 9300), row("3月", 280, 8200, 290, 7900)];

test("単価＝請求額÷使用量、使用量0は null", () => {
  assert.equal(unitPrice(9800, 320), 30.625);
  assert.equal(unitPrice(1500, 0), null);
  assert.equal(unitPrice(0, 100), 0);
});

test("前年比（%）：前年0は null", () => {
  near(pctChange(320, 300), 20 / 3);
  assert.equal(pctChange(10, 0), null);
  assert.equal(pctChange(null, 5), null);
  near(pctChange(280, 290), -100 / 29);
});

test("1行の手計算（1月：前年単価28、今年単価30.625）", () => {
  const r = calcKounetsu({ kind: "electric", rows: [defaults[0]] });
  assert.equal(r.valid, true);
  const x = r.rows[0];
  assert.equal(x.curUnit, 30.625);
  assert.equal(x.prevUnit, 28);
  assert.equal(x.usageDiff, 20);
  assert.equal(x.costDiff, 1400);
  near(x.costPct, (1400 / 8400) * 100);
  assert.equal(x.unitDiff, 2.625);
  near(x.unitPct, 9.375);
});

test("要因分解：使用量要因560＋単価要因840＝請求額の差1400", () => {
  const d = decompose(320, 9800, 300, 8400);
  near(d.usageFactor, 560);
  near(d.priceFactor, 840);
  near(d.usageFactor + d.priceFactor, 1400);
});

test("初期値の合計行：950kWh／28,900円 と 920kWh／25,600円", () => {
  const r = calcKounetsu({ kind: "electric", rows: defaults });
  const t = r.total;
  assert.equal(t.curUsage, 950);
  assert.equal(t.curCost, 28900);
  assert.equal(t.prevUsage, 920);
  assert.equal(t.prevCost, 25600);
  near(t.curUnit, 28900 / 950);
  near(t.prevUnit, 25600 / 920);
  assert.equal(t.usageDiff, 30);
  assert.equal(t.costDiff, 3300);
  near(t.usagePct, (30 / 920) * 100);
  near(t.costPct, 12.890625);
  near(t.unitPct, ((28900 / 950) / (25600 / 920) - 1) * 100);
  // 分解：30×(25600/920)=834.78…、((28900/950)−(25600/920))×950=2465.21…
  near(t.decomp.usageFactor, 30 * (25600 / 920));
  near(t.decomp.usageFactor + t.decomp.priceFactor, 3300, 1e-6);
});

test("空欄の行は無視、全部空ならエラー", () => {
  const blank = row("", "", "", "", "");
  const r = calcKounetsu({ kind: "gas", rows: [defaults[0], blank, row("x", NaN, NaN, NaN, NaN)] });
  assert.equal(r.valid, true);
  assert.equal(r.rows.length, 1);
  assert.equal(calcKounetsu({ kind: "gas", rows: [blank] }).valid, false);
  assert.equal(calcKounetsu({ kind: "gas", rows: [] }).valid, false);
});

test("一部だけ空欄・負数・数値でないはエラー", () => {
  assert.equal(calcKounetsu({ kind: "gas", rows: [row("a", 10, "", 10, 100)] }).valid, false);
  assert.equal(calcKounetsu({ kind: "gas", rows: [row("a", -1, 100, 10, 100)] }).valid, false);
  assert.equal(calcKounetsu({ kind: "gas", rows: [row("a", 10, -100, 10, 100)] }).valid, false);
  assert.equal(calcKounetsu({ kind: "gas", rows: [row("a", Infinity, 100, 10, 100)] }).valid, false);
  assert.equal(calcKounetsu({ kind: "gas", rows: [row("a", 2e7, 100, 10, 100)] }).valid, false);
  assert.equal(calcKounetsu({ kind: "gas", rows: [row("a", 10, 2e9, 10, 100)] }).valid, false);
  assert.equal(calcKounetsu({ kind: "oil", rows: [defaults[0]] }).valid, false);
});

test("使用量0：単価は null、使用量の前年比は前年0なら null、分解は null", () => {
  // 今年の使用量0（不在など）：今年単価 null
  const a = calcKounetsu({ kind: "electric", rows: [row("旅行", 0, 1200, 100, 3000)] }).rows[0];
  assert.equal(a.curUnit, null);
  assert.equal(a.prevUnit, 30);
  assert.equal(a.unitDiff, null);
  assert.equal(a.unitPct, null);
  assert.equal(a.usagePct, -100);
  assert.equal(a.costDiff, -1800);
  assert.equal(a.decomp, null);
  // 前年の使用量0
  const b = calcKounetsu({ kind: "water", rows: [row("新居", 10, 2000, 0, 1000)] }).rows[0];
  assert.equal(b.prevUnit, null);
  assert.equal(b.usagePct, null);
  assert.equal(b.costPct, 100);
  assert.equal(b.decomp, null);
});

test("請求額0・全部0でも落ちない", () => {
  const r = calcKounetsu({ kind: "water", rows: [row("a", 0, 0, 0, 0)] });
  assert.equal(r.valid, true);
  assert.equal(r.total.curUnit, null);
  assert.equal(r.total.costPct, null);
  assert.equal(r.total.costDiff, 0);
});

test("水道：2か月分同士の比較（20m³・5,000円 と 18m³・4,500円）", () => {
  const r = calcKounetsu({ kind: "water", rows: [row("1〜2月", 20, 5000, 18, 4500)] });
  const x = r.rows[0];
  assert.equal(x.curUnit, 250);
  assert.equal(x.prevUnit, 250);
  assert.equal(x.unitDiff, 0);
  near(x.usagePct, (2 / 18) * 100);
  near(x.decomp.usageFactor, 500);
  near(x.decomp.priceFactor, 0);
});

test("行数の上限", () => {
  assert.equal(calcKounetsu({ kind: "electric", rows: Array(MAX_ROWS).fill(defaults[0]) }).valid, true);
  assert.equal(calcKounetsu({ kind: "electric", rows: Array(MAX_ROWS + 1).fill(defaults[0]) }).valid, false);
});
