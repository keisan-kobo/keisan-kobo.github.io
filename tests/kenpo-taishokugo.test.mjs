import test from "node:test";
import assert from "node:assert/strict";
import { kenpoTaishokugo, MAX_MONTHS } from "../src/tools/kenpo-taishokugo/calc.js";

// 期待値はすべて手計算。根拠：協会けんぽ「任意継続」ページ（2026-12-08 確認：期間2年間・退職時の2倍）。

test("上限月数は24（任意継続の加入期間2年）", () => {
  assert.equal(MAX_MONTHS, 24);
});

test("本文の例：任意継続28,000円/月、国保年額270,000円、12か月", () => {
  const r = kenpoTaishokugo({ ninniMode: "monthly", ninniValue: 28000, kokuhoMode: "yearly", kokuhoValue: 270000, months: 12 });
  assert.equal(r.valid, true);
  const [n, k] = r.items;
  assert.equal(n.total, 336000); // 28,000×12
  assert.equal(k.monthly, 22500); // 270,000÷12
  assert.equal(k.total, 270000);
  assert.equal(r.diffs[0].value, -66000); // 270,000−336,000
});

test("在職中の本人負担×2：15,000円 → 月30,000円、6か月で180,000円", () => {
  const r = kenpoTaishokugo({ ninniMode: "zaishoku", ninniValue: 15000, months: 6 });
  assert.equal(r.items[0].monthly, 30000);
  assert.equal(r.items[0].total, 180000);
  assert.equal(r.diffs.length, 0);
});

test("月額の国保：24,500円×24か月 = 588,000円", () => {
  const r = kenpoTaishokugo({ kokuhoMode: "monthly", kokuhoValue: 24500, months: 24 });
  assert.equal(r.items[0].total, 588000);
});

test("端数：年額100,000円÷12×7か月 = 58,333.3… → 58,333円", () => {
  const r = kenpoTaishokugo({ kokuhoMode: "yearly", kokuhoValue: 100000, months: 7 });
  assert.equal(r.items[0].total, 58333);
});

test("扶養の0円の行：任意継続・国保との差は合計そのもの", () => {
  const r = kenpoTaishokugo({ ninniValue: 20000, kokuhoValue: 18000, months: 10, fuyou: true });
  assert.deepEqual(r.items.map((i) => i.total), [200000, 180000, 0]);
  const f = (l, rr) => r.diffs.find((d) => d.left === l && d.right === rr).value;
  assert.equal(f("kokuho", "ninni"), -20000);
  assert.equal(f("ninni", "fuyou"), 200000);
  assert.equal(f("kokuho", "fuyou"), 180000);
});

test("未入力：何も入れなければ empty。扶養だけでも empty", () => {
  assert.equal(kenpoTaishokugo({ ninniValue: NaN, kokuhoValue: NaN, months: 12 }).empty, true);
  const r = kenpoTaishokugo({ months: 12, fuyou: true });
  assert.equal(r.empty, true);
  assert.equal(r.items.length, 1);
});

test("不正な入力：月数（0・25・小数・NaN）、負の金額", () => {
  for (const months of [0, 25, 1.5, NaN, -1]) {
    assert.equal(kenpoTaishokugo({ ninniValue: 1000, months }).valid, false);
  }
  assert.equal(kenpoTaishokugo({ ninniValue: -1, months: 12 }).valid, false);
  assert.equal(kenpoTaishokugo({ kokuhoValue: -1, months: 12 }).valid, false);
  assert.equal(kenpoTaishokugo({ ninniValue: 0, months: 1 }).valid, true);
});

test("国保を年額で入れたときは掛けてから割る（2026-12-08 検証の指摘で修正）", () => {
  const r = kenpoTaishokugo({ kokuhoMode: "yearly", kokuhoValue: 403286, months: 15 });
  const k = r.items.find((x) => x.key === "kokuho");
  assert.equal(k.total, 504108); // 403286×15÷12＝504107.5 → 四捨五入
});
