// 退職した人の住民税。例はグループの案の手計算（docs/verify/taishoku-juminzei.md）
import test from "node:test";
import assert from "node:assert/strict";
import { remaining, monthsLeft, fourPayments, nextYear } from "../src/tools/taishoku-juminzei/calc.js";

test("残りの月数：月の並びを数えたものと同じ", () => {
  const order = [6, 7, 8, 9, 10, 11, 12, 1, 2, 3, 4, 5];
  order.forEach((m, i) => assert.equal(monthsLeft(m), 11 - i, m));
});

test("手計算の例：月12,500円", () => {
  const f = (month) => { const r = remaining({ monthly: 12500, month }); return [r.total, r.way]; };
  assert.deepEqual(f(3), [25000, "lump"]);
  assert.deepEqual(f(1), [50000, "lump"]);
  assert.deepEqual(f(4), [12500, "lump"]);
  assert.deepEqual(f(5), [0, "last"]);
  assert.deepEqual(f(6), [137500, "choice"]);
  assert.deepEqual(f(12), [62500, "choice"]);
  assert.equal(remaining({ monthly: "", month: 3 }).valid, false);
  assert.equal(remaining({ monthly: -1, month: 3 }).valid, false);
});

test("次の年度：手計算の例と早見表", () => {
  const T = [[200, 55500, 16500, 13000], [250, 89000, 23000, 22000], [300, 116500, 29500, 29000], [350, 144000, 36000, 36000], [400, 175500, 46500, 43000], [500, 240500, 60500, 60000]];
  for (const [m, total, a, b] of T)
    for (const social of ["", m * 1500]) {
      const r = nextYear({ revenue: m * 10000, social });
      assert.deepEqual([r.total, ...r.payments], [total, a, b, b, b], m);
    }
});

test("4回の割り方：合計が元に戻り、2回目からは千円単位、5,000円以下は1回", () => {
  assert.deepEqual(fourPayments(5000), [5000]);
  assert.deepEqual(fourPayments(0), []);
  assert.deepEqual(fourPayments(7500), [4500, 1000, 1000, 1000]);
  for (let t = 5100; t < 400000; t += 100) {
    const p = fourPayments(t);
    assert.equal(p.reduce((a, b) => a + b), t);
    assert.ok(p[1] % 1000 === 0 && p[0] >= p[1] && p[0] - p[1] < 4000, t);
  }
});

test("かからない人・市区町村で違う人・均等割だけの人", () => {
  const s = (p) => { const r = nextYear(p); return [r.state, r.total]; };
  assert.deepEqual(s({ revenue: 0 }), ["zero", 0]);
  assert.deepEqual(s({ revenue: 1120000 }), ["zero", 0]); // 所得38万円
  assert.deepEqual(s({ revenue: 1120001 }), ["varies", 0]);
  assert.deepEqual(s({ revenue: 1190000 }), ["varies", 0]); // 所得45万円
  assert.deepEqual(s({ revenue: 1190001, social: 178000 }), ["ok", 5000]);
  assert.deepEqual(s({ revenue: 1340000, social: 600000 }), ["ok", 5000]); // 所得60万円
  assert.deepEqual(nextYear({ revenue: 1190001 }).payments, [5000]);
  assert.deepEqual(s({ revenue: 2090000, special: true }), ["exempt", 0]); // 所得135万円
  assert.equal(nextYear({ revenue: 2090001, special: true }).state, "ok");
  // 配偶者か16歳未満の子が1人：均等割の線は82.8万〜101万円、所得割の線は112万円
  assert.deepEqual(s({ revenue: 1750000, social: 0, family: 1 }), ["varies", 0]);
  assert.deepEqual(s({ revenue: 1860000, social: 0, family: 1 }), ["ok", 5000]);
  // 社会保険料が支払金額の半分を超えても止めない（自分で払った国保・年金も入る欄）。知らせるだけ
  const h = nextYear({ revenue: 600000, social: 350000 });
  assert.deepEqual([h.valid, h.state, h.total, h.socialHigh], [true, "zero", 0, true]); // 給与所得0円
  const g = nextYear({ revenue: 1500000, social: 800000 }); // 給与所得76万円−80万円−43万円→所得割0、均等割だけ
  assert.deepEqual([g.state, g.income, g.total, g.socialHigh], ["ok", 760000, 5000, true]);
  assert.equal(nextYear({ revenue: 3000000, social: 1500000 }).socialHigh, false); // ちょうど半分は知らせない
  assert.equal(nextYear({ revenue: "" }).valid, false);
});
