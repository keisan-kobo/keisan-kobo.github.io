import test from "node:test";
import assert from "node:assert/strict";
import { norikae } from "../src/tools/kuruma-norikae/calc.js";

// 式は単純な累計の比較（公的な基準値は無い）。手計算と突き合わせる。
const base = { oldMaint: 200000, oldKmpl: 10, oldSell: 300000, oldGrow: 0, newPrice: 2000000, newMaint: 150000, newKmpl: 18, newGrow: 0, km: 8000, fuelPrice: 170, years: 50 };

test("燃料代：8000km÷10km/L×170円=136,000円、18km/Lなら 75,555.6円", () => {
  const r = norikae(base);
  assert.equal(r.oldFuel, 136000);
  assert.ok(Math.abs(r.newFuel - 75555.5556) < 0.001);
});

test("逆転年数：毎年の差=(200,000+136,000)−(150,000+75,555.56)=110,444.44、持ち出し1,700,000 → 約15.39年", () => {
  const perYear = 336000 - (150000 + (8000 / 18) * 170);
  const expect = 1700000 / perYear;
  const r = norikae(base);
  assert.equal(r.initial, 1700000);
  assert.ok(Math.abs(r.crossYear - expect) < 1e-6, `${r.crossYear} vs ${expect}`);
  assert.ok(r.crossYear > 15 && r.crossYear < 16);
});

test("見る年数10年では逆転しない（null）、差は 1,700,000 − 10×perYear", () => {
  const r = norikae({ ...base, years: 10 });
  const perYear = 336000 - (150000 + (8000 / 18) * 170);
  assert.equal(r.crossYear, null);
  assert.ok(Math.abs(r.finalDiff - (1700000 - 10 * perYear)) < 1e-6);
  assert.equal(r.rows.length, 11);
});

test("維持費の増加額：今の車が毎年20,000円ずつ増えると、n年の累計増加は 20,000×n(n−1)/2", () => {
  const a = norikae({ ...base, years: 8 });
  const b = norikae({ ...base, years: 8, oldGrow: 20000 });
  assert.equal(b.rows[8].oldCum - a.rows[8].oldCum, 20000 * (8 * 7) / 2);
  assert.equal(b.rows[8].newCum, a.rows[8].newCum);
  const c = norikae({ ...base, years: 30, oldGrow: 20000 });
  assert.ok(c.crossYear !== null && c.crossYear < 15.39); // 増加を入れると逆転が早まる
});

test("年の途中の補間：逆転は整数年のちょうど境で割り切れる例", () => {
  // 持ち出し 1,000,000、毎年 100,000 の差 → ちょうど10年
  const r = norikae({ oldMaint: 300000, oldKmpl: 10, oldSell: 0, newPrice: 1000000, newMaint: 200000, newKmpl: 10, km: 0, fuelPrice: 170, years: 20 });
  assert.equal(r.crossYear, 10);
});

test("今の車を売った額で持ち出しが0以下かつ毎年も少ない → 最初から（0）", () => {
  const r = norikae({ ...base, newPrice: 300000, oldSell: 300000 });
  assert.equal(r.crossYear, 0);
  assert.equal(r.crossAtStart, true);
});

test("毎年の費用が新しい車のほうが多ければ逆転しない", () => {
  const r = norikae({ ...base, newMaint: 500000, years: 30 });
  assert.equal(r.crossYear, null);
});

test("入力エラー：燃費0・空欄・年数", () => {
  assert.equal(norikae({ ...base, oldKmpl: 0 }).valid, false);
  assert.equal(norikae({ ...base, newPrice: "" }).valid, false);
  assert.equal(norikae({ ...base, years: 60 }).valid, false);
});

test("逆転の判定は期間末と毎年の差で決める（2026-12-07 検証の指摘で修正）", async () => {
  const fn = norikae;
  const base = { km: 10000, oldKmpl: 10, newKmpl: 10, fuelPrice: 150, oldMaint: 100000, newMaint: 100000, oldGrow: 0, newGrow: 0, years: 10 };
  // 持ち出し0・新しい車が毎年 100円高い → 期間内では逆転しない
  let r = fn({ ...base, newPrice: 500000, oldSell: 500000, newMaint: 100100 });
  assert.equal(r.crossYear, null);
  // 持ち出しマイナス・新しい車が毎年高く、5年目以降に差がプラス → 逆転しない
  r = fn({ ...base, newPrice: 400000, oldSell: 500000, newMaint: 125000 });
  assert.equal(r.crossYear, null);
  // 持ち出しマイナス・毎年同じ → 最初から
  r = fn({ ...base, newPrice: 400000, oldSell: 500000 });
  assert.equal(r.crossYear, 0);
  // 持ち出し40万・毎年5万安い → 8年目でちょうど
  r = fn({ ...base, newPrice: 900000, oldSell: 500000, newMaint: 50000 });
  assert.equal(r.crossYear, 8);
});
