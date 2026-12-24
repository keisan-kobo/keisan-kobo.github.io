// 税・給付の10ページの直し（2026-12-25）：対象でない人に金額を出さない／言い切らない
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { refund, basicDeduction, residentLimit } from "../src/tools/iryouhi-koujo/calc.js";
import { basicDeductionTax, estimate as tax } from "../src/tools/shotokuzei/calc.js";
import { ikukyuKyufu } from "../src/tools/ikukyu-kyufu/calc.js";
import { simulate, SPOUSE_NOTE } from "../src/tools/ideco-setsuzei/calc.js";

const read = (f) => fs.readFileSync(new URL("../src/tools/" + f, import.meta.url), "utf8");

test("医療費控除：住民税は、所得税の課税所得ではなく住民税の課税所得で頭打ち", () => {
  const f = (paid, income, deductions) => refund({ paid, income, deductions }).med;
  const a = f(200000, 1360000, 1355000);
  assert.equal(a.deduction, 132000); // 200,000 − 68,000
  assert.equal(a.resident, 13200);
  assert.equal(f(200000, 1360000, 1400000).refund, 0); // 控除の合計が所得以上でも、住民税は残る
  assert.equal(f(200000, 1360000, 1400000).resident, 13200);
  assert.equal(residentLimit(1360000, 1355000), 615000);
  assert.equal(f(2000000, 1360000, 1355000).resident, 61500); // 住民税の課税所得まで
  assert.equal(f(200000, 450000, 1040000).resident, 0);
  assert.ok(f(200000, 450001, 1040000).resident > 0);
  assert.equal(residentLimit(23500001, 5000000), Infinity);
  assert.equal(residentLimit(5000000, null), Infinity);
});

test("医療費控除：控除が十分小さい人は今までと同じ値、基礎控除は shotokuzei と同じ", () => {
  for (const income of [3000000, 4760000, 8000000, 20000000, 30000000]) assert.equal(refund({ paid: 215980, reimbursed: 30000, income, deductions: 1500000 }).med.resident, 8598);
  for (const i of [0, 4890000, 4890001, 6550000, 6550001, 23500000]) assert.equal(basicDeduction(i), basicDeductionTax(i));
});

test("育休：10日 → 67,000円、14日から上乗せ、731日まで金額、732日は出さない", () => {
  const f = (days, more = {}) => ikukyuKyufu({ monthly: 300000, days, support: true, ...more });
  assert.equal(f(10).total, 67000);
  assert.equal(f(13).supportAmount, 0);
  assert.equal(f(14).supportAmount, 18200);
  assert.equal(f(14).total, 112000);
  assert.equal(f(300, { supportDays: 13 }).supportAmount, 0); // 対象期間の育休が14日未満
  assert.equal(f(300).total, 1842400); // ページの例
  assert.equal(f(731).valid, true);
  assert.equal(f(732).valid, false);
  assert.match(f(732).reason, /2歳になる前の日/);
  assert.match(read("ikukyu-kyufu/body.html"), /約184万2千円/);
});

test("iDeCo：第3号は年収130万円・課税所得50万円から金額を出さない。ほかの働き方は変わらない", () => {
  const f = (o) => simulate({ type: "spouse", monthly: 23000, mode: "salary", revenue: 1290000, ...o });
  assert.equal(f({}).valid, true);
  assert.deepEqual(f({ revenue: 1300000 }), { valid: false, reason: SPOUSE_NOTE, limit: 23000 });
  assert.equal(f({ mode: "taxable", taxable: 499999 }).valid, true);
  assert.equal(f({ mode: "taxable", taxable: 500000 }).valid, false);
  assert.equal(f({ type: "none", revenue: 5000000 }).valid, true);
});

test("所得税：「その他の控除」に扶養を入れなければ、特定扶養1人の例は 244,697円", () => {
  assert.equal(tax({ revenue: 5000000, specific: 1 }).totalBurden, 244697);
  assert.match(read("shotokuzei/body.html"), /社会保険料・基礎控除・<strong>扶養控除<\/strong>を除いた額/);
});

test("対象でない人への文と、言い切らない文がページにある", () => {
  for (const [f, re] of [
    ["iryouhi-koujo/ui.js", /所得税は戻りませんが、住民税が安くなることがあります/],
    ["nenkin-zei/ui.js", /確定申告不要制度は使えません/],
    ["fukugyou-shinkoku/body.html", /給与をもらっている人向け/],
    ["fukugyou-shinkoku/body.html", /自分が使っていた服・家具などを売ったお金は入れません/],
    ["kabu-zei/ui.js", /源泉徴収ありの口座の利益も合計所得に入ります/],
    ["ideco-setsuzei/ui.js", /免除されている人（一部免除も）/],
    ["shussan-teate/ui.js", /任意継続の間に新しく受け取り始めることもできません/],
    ["ikukyu-kyufu/ui.js", /1歳になる前の日/],
    ["jutaku-loan-koujo/ui.js", /year >= 2028[\s\S]*災害レッドゾーン/],
    ["jutaku-loan-koujo/body.html", /住宅借入金等特別控除の額/],
    ["kenpo-taishokugo/ui.js", /任意継続の保険料に上限がある/],
  ]) assert.match(read(f), re, f);
  for (const f of ["nenkin-zei/ui.js", "nenkin-zei/body.html"]) assert.doesNotMatch(read(f), /<strong>確定申告が必要<|超えると申告が必要/);
});
