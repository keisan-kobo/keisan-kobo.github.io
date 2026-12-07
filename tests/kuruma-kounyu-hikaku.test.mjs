import test from "node:test";
import assert from "node:assert/strict";
import { compare, amortize } from "../src/tools/kuruma-kounyu-hikaku/calc.js";

// 根拠：元利均等の標準式（全国銀行協会 https://www.zenginkyo.or.jp/article/tag-d/5215/）。残価設定型は
// 「最終回に残価が残るよう、残価も含めた残高に月利を掛ける」前提の試算（自動車公正取引協議会のFAQの表示例の最終回の構成に合わせた）。
const base = { price: 2500000, years: 5, fees: 150000, resale: 800000, loanDown: 300000, loanRate: 3, zDown: 300000, zRate: 4, zResidual: 1000000, zEnd: "buy", zExtra: 0, leaseMonthly: 40000, leaseUpfront: 0, leaseOther: 0, leaseBuyout: 0 };

test("ローン相当：220万円・年3%・60回の毎月は 39,531円（手計算 39,530.6…）", () => {
  const i = 0.0025, n = 60;
  const exact = (2200000 * i) / (1 - Math.pow(1 + i, -n));
  assert.equal(amortize({ principal: 2200000, rate: 3, months: 60 }).payment0, Math.round(exact));
  assert.equal(Math.round(exact), 39531);
});

test("残価設定型の毎月：独立計算（本体を残価で割り引いた式）と一致、最終残高=残価", () => {
  const i = 0.04 / 12, n = 60, L = 2200000, R = 1000000;
  const pv = L - R / Math.pow(1 + i, n);
  const exact = (pv * i) / (1 - Math.pow(1 + i, -n));
  const a = amortize({ principal: L, rate: 4, months: n, residual: R });
  assert.equal(a.payment0, Math.round(exact));
  assert.equal(a.payment0, 25433);
  assert.equal(a.schedule.at(-1).balance, R);
  assert.equal(a.schedule[0].interest, Math.floor(L * i)); // 残価にも利息：残高全体 × 月利
  assert.ok(Math.abs(a.lastPayment - a.payment0) < 60);
});

test("全体の例：現金・ローン・残価設定（買取）・リース", () => {
  const r = compare(base);
  const [cash, loan, z, lease] = r.rows;
  assert.equal(cash.total, 2650000);
  assert.equal(cash.net, 1850000);
  assert.equal(loan.monthly, 39531);
  assert.equal(loan.total, 300000 + loan.monthly * 59 + loan.last + 150000);
  assert.equal(loan.total - 450000 - 2200000, loan.interest); // 総額 = 頭金+借入+利息+諸費用
  assert.equal(z.keeps, true);
  assert.equal(z.total, 300000 + 1000000 + 150000 + 2200000 - 1000000 + z.interest);
  assert.equal(lease.total, 2400000);
  assert.equal(lease.keeps, false);
  assert.equal(lease.net, 2400000);
});

test("残価設定型：返却は残価を払わず車は残らない、追加費用は加算。乗り換えも同じ扱い", () => {
  const buy = compare(base).rows[2];
  const ret = compare({ ...base, zEnd: "return", zExtra: 50000 }).rows[2];
  assert.equal(ret.keeps, false);
  assert.equal(ret.net, ret.total);
  assert.equal(ret.total, buy.total - 1000000 + 50000);
  assert.equal(compare({ ...base, zEnd: "switch", zExtra: 50000 }).rows[2].total, ret.total);
  assert.equal(compare({ ...base, zEnd: "buy", zExtra: 50000 }).rows[2].total, buy.total); // 買取では追加費用なし
});

test("リース：買取額を入れると車が残り、実質は想定売却額を引く", () => {
  const r = compare({ ...base, leaseUpfront: 100000, leaseOther: 20000, leaseBuyout: 500000 }).rows[3];
  assert.equal(r.total, 40000 * 60 + 100000 + 20000 + 500000);
  assert.equal(r.keeps, true);
  assert.equal(r.net, r.total - 800000);
});

test("金利0%：毎月 = (借入−残価)÷回数、利息0", () => {
  const r = compare({ ...base, loanRate: 0, zRate: 0 });
  assert.equal(r.rows[1].monthly, Math.round(2200000 / 60));
  assert.equal(r.rows[1].interest, 0);
  assert.equal(r.rows[2].monthly, Math.round(1200000 / 60));
  assert.equal(r.rows[2].interest, 0);
  assert.equal(r.rows[2].total, 300000 + 2200000 + 150000);
});

test("入力エラー", () => {
  assert.equal(compare({ ...base, price: "" }).valid, false);
  assert.equal(compare({ ...base, zResidual: 3000000 }).valid, false);
  assert.equal(compare({ ...base, loanDown: 3000000 }).valid, false);
  assert.equal(compare({ ...base, years: 0 }).valid, false);
  assert.equal(compare({ ...base, loanRate: 200 }).valid, false);
});
