import test from "node:test";
import assert from "node:assert/strict";
import { limitFromResident, limitFromIncome, SELF_PAY, TAX_RATES } from "../src/tools/furusato-jougen/calc.js";

// 根拠：総務省 ふるさと納税ポータル（控除の仕組み）。上限＝所得割額×20%÷(90%−所得税率×1.021)＋2,000円。手計算は検証担当が独立に作成。

test("定数：自己負担2,000円、税率は速算表の7区分", () => {
  assert.equal(SELF_PAY, 2000);
  assert.deepEqual(TAX_RATES, [5, 10, 20, 23, 33, 40, 45]);
});

test("本文の例：所得割 235,500円・5% → 57,480円（47,100÷0.84895＋2,000）", () => {
  const r = limitFromResident(235500, 5);
  assert.equal(r.valid, true);
  assert.equal(r.limit, 57480);
});

test("所得割 235,500円・10% → 61,029円（47,100÷0.7979＝59,029.95…＋2,000、切り捨て）", () => {
  assert.equal(limitFromResident(235500, 10).limit, 61029);
});

test("所得割 100,000円・20% → 30,743円（20,000÷0.6958＝28,743.4…＋2,000）", () => {
  assert.equal(limitFromResident(100000, 20).limit, 30743);
});

test("所得割 0円 → 上限0円。小さな所得割でも最低は2,000円超", () => {
  const z = limitFromResident(0, 5);
  assert.equal(z.valid, true);
  assert.equal(z.limit, 0);
  assert.equal(limitFromResident(1, 5).limit, 2000); // 0.2÷0.849 を足して 2,000.23 → 2,000
});

test("入力チェック：空欄・負数・文字・表にない税率（15%）は無効、0%は有効", () => {
  assert.equal(limitFromResident("", 5).valid, false);
  assert.equal(limitFromResident(-1, 5).valid, false);
  assert.equal(limitFromResident("abc", 5).valid, false);
  assert.equal(limitFromResident(100000, 15).valid, false);
  assert.equal(limitFromResident(100000, 0).valid, true); // 修正後：所得税の課税所得0の人向けに0%を受け付ける
});

test("最高税率45%：分母 0.9−0.45945＝0.44055（誤差は1円まで許容）", () => {
  // 440,550×0.2÷0.44055＝200,000.000…＋2,000＝202,000（浮動小数点で201,999になる。指摘）
  const r = limitFromResident(440550, 45);
  assert.equal(r.limit, 202000); // 修正後は丸めて正確に出る
});

test("年収500万円・独身・社保空欄 → 57,480円（所得税5%・所得割235,500円）", () => {
  const r = limitFromIncome({ revenue: 5000000 });
  assert.equal(r.valid, true);
  assert.equal(r.est.shotokuwari, 235500);
  assert.equal(r.est.pct, 5);
  assert.equal(r.limit, 57480);
});

test("年収300万円・独身 → 28,267円（所得割111,500円・5%）", () => {
  // 給与所得202万、社保45万、住民税課税所得114万→114,000−2,500＝111,500。22,300÷0.84895＝26,267.7…
  const r = limitFromIncome({ revenue: 3000000 });
  assert.equal(r.est.shotokuwari, 111500);
  assert.equal(r.limit, 28267);
});

test("年収700万円・独身 → 108,208円（所得税20%・所得割369,500円）", () => {
  // 給与所得 700−180＝520万、社保105万、所得税課税所得 520−105−62＝353万(20%)。住民税 520−105−43＝372万→372,000−2,500
  const r = limitFromIncome({ revenue: 7000000 });
  assert.equal(r.est.taxable, 3480000);
  assert.equal(r.est.pct, 20);
  assert.equal(r.est.shotokuwari, 369500);
  assert.equal(r.limit, 108208);
});

test("年収が低く住民税の所得割が0 → 上限0円。年収0・空欄", () => {
  assert.equal(limitFromIncome({ revenue: 1000000, social: 150000 }).limit, 0);
  assert.equal(limitFromIncome({ revenue: 0 }).limit, 0);
  assert.equal(limitFromIncome({}).valid, false);
});

test("所得税の課税所得が0でも住民税の所得割がある人は、税率0%として計算される（修正後）", () => {
  const r = limitFromIncome({ revenue: 1500000 });
  assert.equal(r.est.taxable, 0);
  assert.equal(r.pct, 0);
  assert.equal(r.limit, 3777); // 8,000×0.2÷0.84895＝1,884.6＋2,000。0%なら 1,600÷0.9＝1,777.7＋2,000＝3,777
});
