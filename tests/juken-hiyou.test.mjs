import test from "node:test";
import assert from "node:assert/strict";
import { KYOTSU, KYOTSU_VIEW_FEE, jukenHiyou } from "../src/tools/juken-hiyou/calc.js";

// 根拠：大学入試センター 令和9年度 受験案内 B-5（3教科以上 18,000円、2教科以下 12,000円、成績閲覧 300円）、文科省（国立の標準額 17,000円）。
const item = (r, k) => r.items.find((x) => x.key === k).amount;

test("定数", () => {
  assert.equal(KYOTSU["3+"].fee, 18000);
  assert.equal(KYOTSU["2-"].fee, 12000);
  assert.equal(KYOTSU_VIEW_FEE, 300);
});

test("本文の例：合計 225,300円", () => {
  const r = jukenHiyou({ kyotsu: "3+", kyotsuView: true, publicCount: 2, publicFee: 17000, privateCount: 3, privateFee: 35000, trips: 4, tripCost: 8000, nights: 4, nightCost: 9000 });
  assert.equal(item(r, "kyotsu"), 18300);
  assert.equal(item(r, "public"), 34000);
  assert.equal(item(r, "private"), 105000);
  assert.equal(item(r, "travel"), 32000);
  assert.equal(item(r, "hotel"), 36000);
  assert.equal(r.total, 225300);
  assert.equal(r.examFees, 157300);
  assert.equal(r.otherCosts, 68000);
  assert.equal(r.count, 6);
});

test("共通テスト：3教科以上／2教科以下／受験しない、成績閲覧の有無", () => {
  assert.equal(jukenHiyou({ kyotsu: "3+" }).total, 18000);
  assert.equal(jukenHiyou({ kyotsu: "3+", kyotsuView: true }).total, 18300);
  assert.equal(jukenHiyou({ kyotsu: "2-" }).total, 12000);
  assert.equal(jukenHiyou({ kyotsu: "2-", kyotsuView: true }).total, 12300);
  assert.equal(jukenHiyou({ kyotsu: "none", kyotsuView: true }).total, 0); // 受けないなら閲覧料なし
});

test("空欄・0：すべて0円", () => {
  const r = jukenHiyou({});
  assert.equal(r.total, 0);
  assert.equal(r.count, 0);
  assert.equal(jukenHiyou({ publicCount: 0, publicFee: 17000 }).total, 0);
});

test("国公立と私立の掛け算、入学金・その他", () => {
  const r = jukenHiyou({ publicCount: 1, publicFee: 17000, privateCount: 5, privateFee: 30000, deferFee: 200000, other: 10000 });
  assert.equal(r.total, 17000 + 150000 + 200000 + 10000);
  assert.equal(r.examFees, 167000);
  assert.equal(r.count, 6);
});

test("極端な値：私立20回・各40,000円", () => {
  assert.equal(jukenHiyou({ privateCount: 20, privateFee: 40000 }).total, 800000);
  assert.equal(jukenHiyou({ kyotsu: "3+", privateCount: 1000, privateFee: 1000000 }).total, 18000 + 1000000000);
});

test("入力エラー：負数・文字", () => {
  assert.equal(jukenHiyou({ publicCount: -1 }).valid, false);
  assert.equal(jukenHiyou({ privateFee: "abc" }).valid, false);
  assert.equal(jukenHiyou({ kyotsu: "xx" }).total, 0); // 不明な値は受験しない扱い
});
