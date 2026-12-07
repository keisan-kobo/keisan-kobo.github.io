import test from "node:test";
import assert from "node:assert/strict";
import { simulateChange, schedule, pmt } from "../src/tools/kinri-joushou/calc.js";
import { simulate } from "../src/tools/loan-hensai/calc.js";

// 根拠：元利均等の標準式（等比数列の和）。端数は loan-hensai と同じ（利息は毎月切り捨て、毎月返済額は四捨五入、最終月で精算）。
// 住宅金融支援機構 https://www.flat35.com/hajimete/atoz/01.html（5年ルール・125%は計算に入れず紹介のみ）

test("手計算：12万円・12回・年12%、6か月後に年6%へ（残高 61,787円まで手計算）", () => {
  // 月利1%：毎月 10,662円。利息 1200,1105,1009,913,815,717 → 6回後の残高 61,787円
  const r = simulateChange({ principal: 120000, years: 1, rate0: 12, changeYears: 0.5, rate1: 6 });
  assert.equal(r.before, 10662);
  assert.equal(r.balanceAtChange, 61787);
  assert.equal(r.changeMonth, 6);
  assert.equal(r.remainMonths, 6);
  // 変更後：61,787 × 0.005 ÷ (1 − 1.005^−6) を独立に計算
  const exact = (61787 * 0.005) / (1 - Math.pow(1.005, -6));
  assert.equal(r.after, Math.round(exact));
  assert.equal(r.diffMonth, r.after - 10662);
  assert.equal(r.diffYear, (r.after - 10662) * 12);
});

test("変更しない場合は loan-hensai と一致（利息合計・返済額）", () => {
  const r = simulateChange({ principal: 30000000, years: 35, rate0: 1, changeYears: 5, rate1: 2.5 });
  const s = simulate({ principal: 30000000, rate: 1, term: 35 });
  assert.equal(r.base.payment, s.first);
  assert.equal(r.base.totalInterest, s.totalInterest);
  assert.equal(r.base.total, s.total);
});

test("例：3,000万円・35年・年1%→5年後に年2.5%：変更前 84,686、残高約2,633万、変更後 104,033", () => {
  const r = simulateChange({ principal: 30000000, years: 35, rate0: 1, changeYears: 5, rate1: 2.5 });
  assert.equal(r.before, 84686);
  assert.equal(r.balanceAtChange, 26329333);
  assert.equal(r.after, 104033);
  assert.equal(r.diffMonth, 19347);
  assert.equal(r.diffYear, 232164);
  // 独立：残高と残り360回から式で出した値
  const i = 0.025 / 12;
  assert.equal(r.after, Math.round((r.balanceAtChange * i) / (1 - Math.pow(1 + i, -360))));
  assert.equal(r.diffInterest, r.changed.totalInterest - r.base.totalInterest);
  assert.ok(r.diffInterest > 6900000 && r.diffInterest < 7000000);
  assert.equal(r.over125, false); // 1.228倍
  assert.ok(Math.abs(r.ratio - 104033 / 84686) < 1e-12);
});

test("1.25倍を超える例では over125 が立つ（案内用。計算には入れない）", () => {
  const r = simulateChange({ principal: 30000000, years: 35, rate0: 1, changeYears: 5, rate1: 4 });
  assert.ok(r.ratio > 1.25);
  assert.equal(r.over125, true);
  assert.equal(r.cap125, Math.floor(r.before * 1.25));
});

test("同じ金利なら差は 0（返済額・利息とも一致）", () => {
  const r = simulateChange({ principal: 25000000, years: 30, rate0: 1.2, changeYears: 7, rate1: 1.2 });
  assert.equal(r.after, r.before);
  assert.equal(r.diffInterest, 0);
});

test("金利が下がる場合は差がマイナス、0% も可（残高÷残り回数）", () => {
  const d = simulateChange({ principal: 20000000, years: 30, rate0: 3, changeYears: 10, rate1: 1 });
  assert.ok(d.diffMonth < 0 && d.diffInterest < 0);
  const z = simulateChange({ principal: 1200000, years: 10, rate0: 3, changeYears: 5, rate1: 0 });
  assert.equal(z.after, Math.round(z.balanceAtChange / 60));
  assert.equal(z.changed.totalInterest > 0, true);
});

test("返済表の整合：元金の合計＝借入額、最終残高 0、総返済額＝借入額＋利息", () => {
  const s = schedule(5000000, 120, [{ from: 1, i: 0.02 / 12 }, { from: 37, i: 0.035 / 12 }]);
  assert.equal(s.reduce((a, r) => a + r.principal, 0), 5000000);
  assert.equal(s.at(-1).balance, 0);
  assert.equal(s.reduce((a, r) => a + r.payment, 0), 5000000 + s.reduce((a, r) => a + r.interest, 0));
  assert.equal(pmt(120000, 0.01, 12), 10662);
});

test("入力チェック", () => {
  const ok = { principal: 30000000, years: 35, rate0: 1, changeYears: 5, rate1: 2 };
  assert.equal(simulateChange(ok).valid, true);
  assert.equal(simulateChange({ ...ok, principal: "" }).valid, false);
  assert.equal(simulateChange({ ...ok, principal: 0 }).valid, false);
  assert.equal(simulateChange({ ...ok, rate0: -1 }).valid, false);
  assert.equal(simulateChange({ ...ok, rate1: 101 }).valid, false);
  assert.equal(simulateChange({ ...ok, changeYears: 0 }).valid, false);
  assert.equal(simulateChange({ ...ok, changeYears: 35 }).valid, false); // 期間の終わり以降
  assert.equal(simulateChange({ ...ok, changeYears: 34.9 }).valid, true);
  assert.equal(simulateChange({ ...ok, years: 51 }).valid, false);
  assert.equal(simulateChange({ ...ok, years: NaN }).valid, false);
});
