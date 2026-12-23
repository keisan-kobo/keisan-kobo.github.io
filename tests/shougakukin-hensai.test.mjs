import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { simulate, ymAt, standardCount } from "../src/tools/shougakukin-hensai/calc.js";
import { simulate as loanSim } from "../src/tools/loan-hensai/calc.js";

// 手計算：12万円・12回・年12%（月利1%）。月額 = floor(120000*0.01/(1-1.01^-12)) = floor(10661.85) = 10661
test("手計算：12万円・12回・年12%", () => {
  const r = simulate({ principal: 120000, rate: 12, count: 12, startYear: 2027, startMonth: 10 });
  assert.equal(r.valid, true);
  assert.equal(r.payment, 10661);
  assert.equal(r.years[0].interest + r.years[1].interest, r.totalInterest);
  assert.equal(r.total, 120000 + r.totalInterest);
  assert.equal(r.balance ?? 0, 0);
  assert.equal(r.years[r.years.length - 1].balance, 0);
});

test("据置利息なしなら loan-hensai（元利均等・四捨五入）と月額1円以内・利息は回数円以内", () => {
  for (const [pr, rate, n] of [[3000000, 1, 180], [2400000, 0.5, 240], [7777777, 2.3, 100]]) {
    const a = simulate({ principal: pr, rate, count: n, startYear: 2027, startMonth: 4 });
    const b = loanSim({ principal: pr, rate, term: n, unit: "month", method: "equal" });
    assert.ok(Math.abs(a.payment - b.first) <= 1);
    assert.ok(Math.abs(a.totalInterest - b.totalInterest) <= n);
  }
});

test("無利子：10万円・7回 → 14,285円、最終回 14,290円、利息0", () => {
  const r = simulate({ principal: 100000, rate: 0, count: 7, startYear: 2027, startMonth: 1 });
  assert.equal(r.payment, 14285);
  assert.equal(r.last, 14290);
  assert.equal(r.totalInterest, 0);
  assert.equal(r.total, 100000);
});

test("完済年月：2027年10月開始・180回 → 2042年9月、暦年の集計", () => {
  const r = simulate({ principal: 3000000, rate: 1, count: 180, startYear: 2027, startMonth: 10 });
  assert.deepEqual(r.end, { year: 2042, month: 9 });
  assert.deepEqual(ymAt(2027, 10, 1), { year: 2027, month: 10 });
  assert.deepEqual(ymAt(2027, 10, 4), { year: 2028, month: 1 });
  assert.equal(r.years[0].year, 2027);
  assert.equal(r.years[0].count, 3);
  assert.equal(r.years[r.years.length - 1].year, 2042);
  assert.equal(r.years.reduce((s, y) => s + y.count, 0), 180);
  assert.equal(r.years.reduce((s, y) => s + y.principal, 0), 3000000);
});

test("入力チェック", () => {
  const ok = { principal: 1000000, rate: 1, count: 12, startYear: 2027, startMonth: 4 };
  assert.equal(simulate({ ...ok, principal: 0 }).valid, false);
  assert.equal(simulate({ ...ok, rate: -1 }).valid, false);
  assert.equal(simulate({ ...ok, count: 0 }).valid, false);
  assert.equal(simulate({ ...ok, count: 12.5 }).valid, false);
  assert.equal(simulate({ ...ok, startMonth: 13 }).valid, false);
  assert.equal(simulate({ ...ok, startYear: "" }).valid, false);
});

const run = (principal, rate, count = standardCount(principal)) => simulate({ principal, rate, count, startYear: 2027, startMonth: 10, grace: true });

test("返還回数：JASSO の算出表", () => {
  // 公式の例：144万円→13年156回。案内の例も含む
  for (const [p, n] of [[1440000, 156], [1200000, 144], [1800000, 156], [2112000, 168], [2880000, 192], [3168000, 216], [2400000, 180], [3000000, 204], [3400000, 240], [3400001, 240], [4800000, 240]]) assert.equal(standardCount(p), n, String(p));
  assert.equal(standardCount(0), null);
  assert.equal(standardCount(NaN), null);
});

test("JASSO の公表例（480万円・240回、利率別）：月額は一致、総額は50円以内", () => {
  for (const [rate, pay, total] of [[0.5, 21069, 5056654], [1, 22172, 5321420], [1.5, 23309, 5594115], [2, 24478, 5874754], [2.5, 25680, 6163224], [3, 26914, 6459510]]) {
    const r = run(4800000, rate);
    assert.equal(r.payment, pay);
    assert.ok(Math.abs(r.total - total) <= 50, `${rate}% ${r.total - total}`);
  }
});

test("JASSO 奨学金案内の例（第二種・2.112%）15件：回数は一致、月額は1円以内、総額は50円以内", () => {
  const ex = [[1200000, 144, 9527, 1371897], [1800000, 156, 13323, 2078552], [2400000, 180, 15706, 2827066], [1920000, 156, 14212, 2217115], [2880000, 192, 17844, 3426233], [3840000, 240, 19795, 4750923], [2400000, 180, 15706, 2827066], [3600000, 240, 18558, 4453982], [4800000, 240, 24744, 5938720], [3120000, 216, 17525, 3785460], [4680000, 240, 24126, 5790222], [6240000, 240, 32168, 7720324], [3600000, 240, 18558, 4453982], [5400000, 240, 27838, 6681020], [7200000, 240, 37116, 8908118]];
  for (const [p, n, pay, total] of ex) {
    const r = run(p, 2.112);
    assert.equal(r.count, n);
    assert.ok(Math.abs(r.payment - pay) <= 1, `${p} ${r.payment}`);
    assert.ok(Math.abs(r.total - total) <= 50, `${p} ${r.total - total}`);
  }
});

test("第一種（無利子）の例：月額は円未満切り捨てで一致。据置の利息は0", () => {
  for (const [p, pay] of [[1200000, 8333], [1800000, 11538], [2112000, 12571], [3168000, 14666], [2880000, 15000], [3840000, 16000], [4392000, 18300], [5856000, 24400]]) {
    const r = run(p, 0);
    assert.equal(r.payment, pay);
    assert.equal(r.total, p);
    assert.equal(r.graceInterest, 0);
  }
});

test("年利の初期値は、JASSO の令和8年7〜11月・利率固定方式の3.000%（上限）", () => {
  const html = fs.readFileSync(new URL("../src/tools/shougakukin-hensai/body.html", import.meta.url), "utf8");
  assert.match(html, /id="rate"[^>]* value="3"/);
  assert.ok(html.includes("2026年7〜11月に貸与が終わった人"));
  assert.equal(run(4800000, 3).payment, 26914);
});

test("据置利息ありでも、表の合計・残高・総額がそろう", () => {
  const r = run(3000000, 2.423);
  assert.equal(r.years.reduce((s, y) => s + y.payment, 0), r.total);
  assert.equal(r.years.reduce((s, y) => s + y.interest, 0), r.totalInterest);
  assert.equal(r.years.at(-1).balance, 0);
  assert.equal(r.payment * 203 + r.last, r.total);
});

test("早見表（静的HTML）と冒頭の答えが計算と一致", () => {
  const read = (f) => fs.readFileSync(new URL("../src/tools/shougakukin-hensai/" + f, import.meta.url), "utf8");
  const rows = [...read("body.html").matchAll(/<tr data-principal="(\d+)"><td[^>]*>(\d+)万円<br><span class="small">(\d+)年（(\d+)回）<\/span><\/td>(.*?)<\/tr>/g)];
  assert.equal(rows.length, 8);
  for (const [, p, man, y, n, cells] of rows) {
    assert.equal(Number(man) * 10000, Number(p));
    assert.equal(Number(n), standardCount(p));
    assert.equal(Number(y) * 12, Number(n));
    const got = [...cells.matchAll(/<strong>([\d,]+)円<\/strong><br><span class="small">総額 約([\d.]+)万円/g)];
    assert.equal(got.length, 4);
    got.forEach((g, i) => {
      const r = run(Number(p), 3 - i); // 列は年3%・2%・1%・無利子の順
      assert.equal(g[1], r.payment.toLocaleString("en-US"));
      assert.equal(g[2], (r.total / 10000).toFixed(1));
    });
  }
  const { lead } = JSON.parse(read("meta.json"));
  for (const [p, rate] of [[2400000, 0], [2400000, 3], [4800000, 0], [4800000, 3]]) assert.ok(lead.includes(run(p, rate).payment.toLocaleString("en-US") + "円"));
});
