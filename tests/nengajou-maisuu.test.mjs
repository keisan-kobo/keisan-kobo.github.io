import fs from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { calcNenga, ceilCount, reserveCount, POSTCARDS } from "../src/tools/nengajou-maisuu/calc.js";

const P = (v) => ({ mode: "percent", value: v });
const C = (v) => ({ mode: "count", value: v });

test("手計算1：40人・返信10%・書き損じ5%・年賀85円 → 46枚・3,910円・1人97.75円", () => {
  const r = calcNenga({ people: 40, reply: P(10), spare: P(5), type: "nenga85", printPerCard: 0 });
  assert.equal(r.reply, 4);
  assert.equal(r.spare, 2);
  assert.equal(r.buy, 46);
  assert.equal(r.postage, 3910);
  assert.equal(r.total, 3910);
  assert.equal(r.perPerson, 97.75);
});

test("手計算2：端数は切り上げ（33人×10%=3.3→4、33×5%=1.65→2）", () => {
  const r = calcNenga({ people: 33, reply: P(10), spare: P(5), type: "normal85" });
  assert.equal(r.reply, 4);
  assert.equal(r.spare, 2);
  assert.equal(r.buy, 39);
  assert.equal(r.postage, 39 * 85);
});

test("手計算3：ちょうど割り切れるときは増えない（30人×10%=3）、浮動小数の誤差なし", () => {
  assert.equal(ceilCount(30, 10), 3);
  assert.equal(ceilCount(7, 30), 3); // 2.1 → 3
  assert.equal(ceilCount(10, 0.1), 1);
  assert.equal(ceilCount(1000, 0.7), 7); // 7.000000000000001 に注意
});

test("手計算4：枚数指定・広告付80円・印刷代込み（20人、返信3枚、書き損じ2枚、印刷58円）", () => {
  const r = calcNenga({ people: 20, reply: C(3), spare: C(2), type: "nenga80", printPerCard: 58 });
  assert.equal(r.buy, 25);
  assert.equal(r.postage, 2000);
  assert.equal(r.printTotal, 1450);
  assert.equal(r.total, 3450);
  assert.equal(r.perPerson, 172.5);
});

test("手計算5：寄付金付90円・予備なし（空欄は0）", () => {
  const r = calcNenga({ people: 10, reply: { mode: "percent", value: NaN }, spare: C(0), type: "nenga90" });
  assert.equal(r.buy, 10);
  assert.equal(r.total, 900);
  assert.equal(r.nenga, true);
  assert.equal(calcNenga({ people: 10, reply: C(0), spare: C(0), type: "private85" }).nenga, false);
});

test("入力チェック", () => {
  assert.equal(calcNenga({ people: 0, reply: C(0), spare: C(0), type: "nenga85" }).valid, false);
  assert.equal(calcNenga({ people: 10.5, reply: C(0), spare: C(0), type: "nenga85" }).valid, false);
  assert.equal(calcNenga({ people: 10, reply: C(-1), spare: C(0), type: "nenga85" }).valid, false);
  assert.equal(calcNenga({ people: 10, reply: C(1.5), spare: C(0), type: "nenga85" }).valid, false);
  assert.equal(calcNenga({ people: 10, reply: C(0), spare: C(0), type: "x" }).valid, false);
  assert.equal(calcNenga({ people: 10, reply: C(0), spare: C(0), type: "nenga85", printPerCard: -5 }).valid, false);
  assert.equal(reserveCount(10, P(301)).valid, false);
});

test("公式の料金（日本郵便、2026-12-06確認）", () => {
  assert.equal(POSTCARDS.nenga85.price, 85);
  assert.equal(POSTCARDS.nenga80.price, 80);
  assert.equal(POSTCARDS.nenga90.price, 90);
  assert.equal(POSTCARDS.normal85.price, 85);
});

test("早見表（静的HTML）と冒頭の答えが、ツールの計算と一致", () => {
  const read = (f) => fs.readFileSync(new URL("../src/tools/nengajou-maisuu/" + f, import.meta.url), "utf8");
  const rows = [...read("body.html").matchAll(/<tr data-people="(\d+)"><td>(\d+)人<\/td><td class="num">(\d+)枚<\/td><td class="num"><strong>(\d+)枚<\/strong><\/td><td class="num">([\d,]+)円<\/td><\/tr>/g)];
  assert.deepEqual(rows.map((r) => Number(r[1])), [10, 20, 30, 40, 50, 100]);
  for (const [, p, label, extra, buy, yen] of rows) {
    const r = calcNenga({ people: Number(p), reply: P(10), spare: P(5), type: "nenga85" });
    assert.equal(label, p);
    assert.equal(Number(extra), r.reply + r.spare);
    assert.equal(Number(buy), r.buy);
    assert.equal(yen, r.postage.toLocaleString("en-US"));
  }
  // 手計算：10人＝10+1+1、50人＝50+5+3（2.5→3）、100人＝100+10+5
  assert.deepEqual(rows.map((r) => Number(r[4])), [12, 23, 35, 46, 58, 115]);
  const meta = JSON.parse(read("meta.json"));
  for (const s of [meta.lead, meta.description]) assert.ok(s.includes("46枚") && s.includes("3,910円"));
});

test("12/28 からの説明：届く時期・寒中見舞いの期間が、冒頭・本文・FAQ でそろっている", () => {
  const read = (f) => fs.readFileSync(new URL("../src/tools/nengajou-maisuu/" + f, import.meta.url), "utf8");
  const body = read("body.html"), meta = JSON.parse(read("meta.json"));
  assert.ok(body.includes('id="okure"') && body.includes('href="#okure"'));
  for (const s of [meta.lead, body, meta.faq[0].a]) assert.match(s, /元日〜1月3日/);
  for (const s of [body, meta.faq[1].a]) assert.match(s, /1月8日〜2月3日/);
  assert.ok(!meta.lead.includes("12月27日"));
  assert.match(body, /ほかは0にします/);
});
