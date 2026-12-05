import test from "node:test";
import assert from "node:assert/strict";
import { compare } from "../src/tools/aoiro-koujo/calc.js";

// 根拠：国税庁 No.2072（55・65・10万円、所得が上限）、措置法25条の2、No.1199（基礎控除 令和8年分）、No.2260（速算表・復興2.1%）、住民税基礎控除43万円（総務省）
const row = (r, k) => r.rows.find((x) => x.kind === k);

test("本文の例：事業所得500万・他控除60万（手計算）", () => {
  const r = compare({ income: 5000000, other: 600000 });
  const b65 = row(r, "b65");
  assert.equal(b65.total, 4350000);
  assert.equal(b65.taxable, 2710000);
  assert.equal(b65.incomeTax, 177143); // 173,500 + floor(173,500×2.1%)=3,643
  assert.equal(b65.resident, 332000);
  const w = row(r, "white");
  assert.equal(w.taxable, 3730000); // 基礎控除67万（500万は489万超）
  assert.equal(w.incomeTax, 325188); // 318,500 + 6,688
  assert.equal(w.resident, 397000);
  assert.equal(b65.savingIncomeTax, 148045);
  assert.equal(b65.savingResident, 65000);
  assert.equal(b65.saving, 213045);
});

test("控除は所得が上限：所得30万円 → 10万/30万/30万", () => {
  const r = compare({ income: 300000 });
  assert.deepEqual(["b10", "b55", "b65"].map((k) => row(r, k).deduction), [100000, 300000, 300000]);
  assert.equal(row(r, "b65").total, 0);
});

test("65万円も所得が上限：所得60万円 → 65万円控除は60万円まで", () => {
  assert.equal(row(compare({ income: 600000 }), "b65").deduction, 600000);
  assert.equal(row(compare({ income: 600000 }), "b55").deduction, 550000);
});

test("所得150万円・他控除なし：白色は税23,483＋住民税107,000、65万控除は税0＋42,000", () => {
  const r = compare({ income: 1500000 });
  const w = row(r, "white");
  assert.equal(w.taxable, 460000);
  assert.equal(w.incomeTax, 23483); // 23,000 + 483
  assert.equal(w.resident, 107000);
  const b = row(r, "b65");
  assert.equal(b.incomeTax, 0);
  assert.equal(b.resident, 42000);
  assert.equal(b.saving, 88483);
});

test("基礎控除の境界（令和8年分）：合計所得489万円→104万、489万1円→67万", () => {
  const a = compare({ income: 4990000 }); // 10万円控除後 4,890,000
  assert.equal(row(a, "b10").total, 4890000);
  assert.equal(row(a, "b10").basicTax, 1040000);
  assert.equal(row(a, "b10").taxable, 3850000);
  assert.equal(row(a, "b10").incomeTax, 342500 + Math.floor(342500 * 0.021));
  const b = compare({ income: 4990001 });
  assert.equal(row(b, "b10").basicTax, 670000);
});

test("極端に大きい所得：3,000万円・65万控除 → 基礎控除0、40%", () => {
  const r = compare({ income: 30000000 });
  assert.equal(row(r, "b65").basicTax, 0);
  assert.equal(row(r, "b65").taxable, 29350000);
  assert.equal(row(r, "b65").incomeTax, 8944000 + Math.floor(8944000 * 0.021)); // 9,131,824
  assert.equal(row(r, "white").incomeTax, 9204000 + Math.floor(9204000 * 0.021)); // 9,397,284
});

test("0円・赤字・空欄・不正", () => {
  const z = compare({ income: 0 });
  assert.equal(z.valid, true);
  assert.ok(z.rows.every((x) => x.burden === 0 && x.deduction === 0));
  const l = compare({ income: -500000 });
  assert.equal(l.loss, true);
  assert.ok(l.rows.every((x) => x.deduction === 0 && x.burden === 0));
  assert.equal(compare({}).valid, false);
  assert.equal(compare({ income: 1000000, other: -1 }).valid, false);
});

test("区分指定：未指定・white は b65 にフォールバック", () => {
  assert.equal(compare({ income: 1000000 }).kind, "b65");
  assert.equal(compare({ income: 1000000, kind: "white" }).kind, "b65");
  assert.equal(compare({ income: 1000000, kind: "b55" }).kind, "b55");
});
