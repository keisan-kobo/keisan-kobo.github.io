import test from "node:test";
import assert from "node:assert/strict";
import { compare, DEEMED } from "../src/tools/shouhizei-2wari/calc.js";

// 根拠：国税庁 No.6351/No.6371/No.6505、令和8年度税制改正特集（2割・3割特例）、地方税法72条の83（78分の22）、同20条の4の2第3項（百円未満切り捨て）
const m = (r, k) => r.methods.find((x) => x.key === k);

test("本文の例：税込550万・仕入税込110万・第5種・令和8年分", () => {
  const r = compare({ sales: 5500000, salesBasis: "incl", purchases: 1100000, purchasesBasis: "incl", type: 5, year: "r8" });
  assert.equal(r.salesExcl, 5000000);
  assert.equal(r.salesTax, 390000);
  assert.equal(r.purchTax, 78000);
  assert.deepEqual([m(r, "honsoku").national, m(r, "honsoku").local, m(r, "honsoku").total], [312000, 88000, 400000]);
  assert.deepEqual([m(r, "kani").national, m(r, "kani").local, m(r, "kani").total], [195000, 55000, 250000]);
  assert.deepEqual([m(r, "special").national, m(r, "special").local, m(r, "special").total], [78000, 22000, 100000]);
  assert.equal(r.cheapest, "special");
});

test("令和9年分は3割特例：売上税額390,000×30%=117,000、地方33,000", () => {
  const r = compare({ sales: 5500000, salesBasis: "incl", purchases: 0, type: 5, year: "r9" });
  assert.equal(m(r, "special").national, 117000);
  assert.equal(m(r, "special").local, 33000);
  assert.match(m(r, "special").name, /3割特例/);
});

test("課税標準額は千円未満切り捨て：税抜1,234,567円 → 1,234,000 → 売上税額96,252", () => {
  const r = compare({ sales: 1234567, salesBasis: "excl", type: 5 });
  assert.equal(r.standard, 1234000);
  assert.equal(r.salesTax, 96252);
});

test("税込1,111,111円 → ÷1.1=1,010,100.9 → 標準額1,010,000 → 売上税額78,780", () => {
  const r = compare({ sales: 1111111, salesBasis: "incl", type: 5 });
  assert.equal(r.standard, 1010000);
  assert.equal(r.salesTax, 78780);
});

test("簡易課税 第1〜6種のみなし仕入率：売上税額78,000（税抜100万）", () => {
  const rates = { 1: 90, 2: 80, 3: 70, 4: 60, 5: 50, 6: 40 };
  for (const [t, pct] of Object.entries(rates)) {
    assert.equal(DEEMED[t].rate, pct);
    const r = compare({ sales: 1000000, salesBasis: "excl", type: Number(t) });
    assert.equal(r.deemedRate, pct);
    const expect = Math.floor(((78000 * (100 - pct)) / 100) / 100) * 100; // 国税（百円未満切り捨て）
    assert.equal(m(r, "kani").national, expect, `第${t}種`);
  }
});

test("2割特例：税抜300万 → 売上税額234,000 → 46,800、地方 46,800×22/78=13,200、合計60,000", () => {
  const r = compare({ sales: 3000000, salesBasis: "excl", type: 5, year: "r8" });
  assert.equal(r.salesTax, 234000);
  assert.deepEqual([m(r, "special").national, m(r, "special").local, m(r, "special").total], [46800, 13200, 60000]);
});

test("還付：売上税抜100万・仕入税込550万 → 本則 −312,000、地方 −88,000", () => {
  const r = compare({ sales: 1000000, salesBasis: "excl", purchases: 5500000, purchasesBasis: "incl", type: 5 });
  assert.equal(r.purchTax, 390000);
  assert.deepEqual([m(r, "honsoku").national, m(r, "honsoku").local, m(r, "honsoku").total], [-312000, -88000, -400000]);
  assert.equal(r.cheapest, "honsoku");
});

test("0円・空欄・不正", () => {
  const z = compare({ sales: 0, salesBasis: "excl", type: 5 });
  assert.equal(z.valid, true);
  assert.deepEqual(z.methods.map((x) => x.total), [0, 0, 0]);
  assert.equal(compare({ type: 5 }).valid, false);
  assert.equal(compare({ sales: -1, type: 5 }).valid, false);
  assert.equal(compare({ sales: 100, type: 7 }).valid, false);
});

test("警告：5,000万円超・1,000万円超", () => {
  assert.equal(compare({ sales: 60000000, salesBasis: "excl", type: 5 }).warnings.length, 2);
  assert.equal(compare({ sales: 20000000, salesBasis: "excl", type: 5 }).warnings.length, 1);
  assert.equal(compare({ sales: 5000000, salesBasis: "excl", type: 5 }).warnings.length, 0);
});

// 指摘：2割特例の特別控除税額（売上税額×80%）の1円未満の扱い。法令は「百分の八十に相当する金額」と書くだけで切り捨ての明記なし。
// ツールは控除側を切り捨て（結果として納付額が切り上がり）にしている。リテラルな 20% なら 売上税額2,496円 → 499.2 → 国税 400円、ツールは 500円。
test("確認待ち（todo）：2割特例の端数（控除額を切り捨てるか）。公式資料で確認できていない", { todo: "国税庁の付表6の記載要領で端数処理を確認" }, () => {
  const r = compare({ sales: 32000, salesBasis: "excl", type: 5, year: "r8" }); // 売上税額 2,496
  assert.equal(r.salesTax, 2496);
  assert.equal(m(r, "special").national, 400);
});
