import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { RATES, MODES, fromExcl, fromIncl, calcSingle, calcLines } from "../src/tools/zeikomi/calc.js";

// 根拠：国税庁 No.6303（10%／8%）、基本通達18-1-1（総額表示の端数は切捨て・四捨五入・切上げのいずれも可）、
// 2027年4月〜2029年3月の飲食料品1%は国税庁 消費税率引下げ特設サイト（Q&A 問1-6 の例：税抜10,000円→8%で10,800円、1%で10,100円）、
// インボイス Q&A 問57（消費税額の端数処理は適格請求書単位で税率ごとに1回）

test("定数：税率は10%・8%・1%、端数処理は3種", () => {
  assert.deepEqual(RATES, [10, 8, 1]);
  assert.deepEqual(Object.keys(MODES), ["floor", "round", "ceil"]);
});

test("税抜→税込（手計算）", () => {
  assert.deepEqual(fromExcl(1980, 10), { excl: 1980, tax: 198, incl: 2178 });
  assert.deepEqual(fromExcl(100, 8), { excl: 100, tax: 8, incl: 108 });
  assert.equal(fromExcl(0, 10).incl, 0);
  assert.equal(fromExcl(1, 10, "floor").tax, 0);
  assert.equal(fromExcl(1, 10, "ceil").tax, 1);
  // 端数ちょうど .5：5円×10%＝0.5、15円×10%＝1.5
  assert.equal(fromExcl(5, 10, "round").tax, 1);
  assert.equal(fromExcl(15, 10, "round").tax, 2);
  assert.equal(fromExcl(5, 10, "floor").tax, 0);
});

test("税込→税抜（手計算）：1,080円・10%＝98.18円", () => {
  assert.deepEqual(fromIncl(1100, 10), { excl: 1000, tax: 100, incl: 1100 });
  assert.equal(fromIncl(1080, 10, "floor").tax, 98);
  assert.equal(fromIncl(1080, 10, "round").tax, 98);
  assert.equal(fromIncl(1080, 10, "ceil").tax, 99);
  assert.equal(fromIncl(1080, 10, "ceil").excl, 981);
  // 1,000円・8%＝74.074円
  assert.equal(fromIncl(1000, 8, "floor").excl, 926);
  assert.equal(fromIncl(1000, 8, "ceil").excl, 925);
  assert.equal(fromIncl(1000, 8, "round").tax, 74);
  assert.equal(fromIncl(0, 8).excl, 0);
});

test("往復は一致しないことがある：税込109円→税抜100円→税込110円（切り捨て）", () => {
  const a = fromIncl(109, 10, "floor");
  assert.equal(a.excl, 100);
  assert.equal(fromExcl(a.excl, 10, "floor").incl, 110);
});

test("calcSingle：方向・税率・端数処理の組み合わせ", () => {
  const r = calcSingle({ amount: 1980, rate: 10, direction: "excl" });
  assert.equal(r.valid, true);
  assert.equal(r.incl, 2178);
  const s = calcSingle({ amount: "1100", rate: "10", direction: "incl", mode: "floor" });
  assert.equal(s.excl, 1000);
  assert.equal(s.tax, 100);
  assert.equal(calcSingle({ amount: 1080, rate: 10, direction: "incl", mode: "ceil" }).excl, 981);
  assert.equal(calcSingle({ amount: 0, rate: 8 }).incl, 0);
});

test("calcSingle：不正入力", () => {
  assert.equal(calcSingle({ amount: "", rate: 10 }).valid, false);
  assert.equal(calcSingle({ amount: "abc", rate: 10 }).valid, false);
  assert.equal(calcSingle({ amount: -1, rate: 10 }).valid, false);
  assert.equal(calcSingle({ amount: 100, rate: 5 }).valid, false);
  assert.equal(calcSingle({ amount: 100, rate: 10, mode: "bogus" }).valid, false);
});

test("極端な値：1兆円・10%", () => {
  assert.deepEqual(fromExcl(1e12, 10), { excl: 1e12, tax: 1e11, incl: 1.1e12 });
});

test("複数行：税抜105円×3（10%・切り捨て）。1行ごと30円、税率ごと31円（差 -1）", () => {
  const r = calcLines({ direction: "excl", lines: [{ amount: 105, rate: 10 }, { amount: 105, rate: 10 }, { amount: 105, rate: 10 }] });
  assert.equal(r.perLine.tax, 30);
  assert.equal(r.byRate.tax, 31); // 315×10%＝31.5→31
  assert.equal(r.byRate.incl, 346);
  assert.equal(r.diff, -1);
});

test("複数行：10%と8%の混在、空行の無視", () => {
  const r = calcLines({ direction: "excl", lines: [{ amount: 100, rate: 10 }, { amount: "", rate: 8 }, { amount: 200, rate: 8 }] });
  assert.equal(r.count, 2);
  assert.equal(r.byRate.tax, 10 + 16);
  assert.equal(r.byRate.incl, 326);
  assert.deepEqual(r.byRate.groups.map((g) => g.rate), [10, 8]);
});

test("複数行：税込入力。税込100円×3（10%）。切り捨ては 27／27、切り上げは 1行ごと30・税率ごと28", () => {
  const L = [{ amount: 100, rate: 10 }, { amount: 100, rate: 10 }, { amount: 100, rate: 10 }];
  const r = calcLines({ direction: "incl", lines: L });
  assert.equal(r.perLine.tax, 27); // 9.09→9 ×3
  assert.equal(r.byRate.tax, 27); // 27.27→27
  assert.equal(r.byRate.excl, 273);
  const c = calcLines({ direction: "incl", mode: "ceil", lines: L });
  assert.equal(c.perLine.tax, 30);
  assert.equal(c.byRate.tax, 28);
});

test("複数行：不正入力", () => {
  assert.equal(calcLines({ lines: [] }).valid, false);
  assert.equal(calcLines({ lines: [{ amount: "", rate: 10 }] }).valid, false);
  assert.equal(calcLines({ lines: [{ amount: -5, rate: 10 }] }).valid, false);
  assert.equal(calcLines({ lines: [{ amount: 5, rate: 3 }] }).valid, false);
});

test("1%（2027年4月からの飲食料品）：国税庁 Q&A の例と、逆算", () => {
  assert.equal(fromExcl(10000, 8).incl, 10800); // 問1-6 の例
  assert.equal(fromExcl(10000, 1).incl, 10100);
  assert.equal(fromExcl(100, 1).incl, 101); // 問3-11 の値札の例
  assert.deepEqual(fromExcl(2000, 1), { excl: 2000, tax: 20, incl: 2020 });
  // 税込→税抜
  assert.deepEqual(fromIncl(10100, 1), { excl: 10000, tax: 100, incl: 10100 });
  assert.equal(fromIncl(1000, 1, "floor").tax, 9); // 1000/101＝9.90
  assert.equal(fromIncl(1000, 1, "round").tax, 10);
  assert.equal(fromIncl(1000, 1, "ceil").excl, 990);
  // 税抜100円未満は切り捨てで税額0円（問2-4）
  assert.equal(fromExcl(99, 1, "floor").tax, 0);
  assert.equal(calcSingle({ amount: 2000, rate: "1" }).incl, 2020);
  // 100円単位の税抜は、3つの端数処理すべてで往復が一致する
  for (let e = 0; e <= 100000; e += 100) for (const m of ["floor", "round", "ceil"]) assert.equal(fromIncl(fromExcl(e, 1, m).incl, 1, m).excl, e);
});

test("複数行：10%・8%・1%の混在", () => {
  const r = calcLines({ direction: "excl", lines: [{ amount: 1000, rate: 1 }, { amount: 1000, rate: 8 }, { amount: 1000, rate: 10 }] });
  assert.deepEqual(r.byRate.groups.map((g) => [g.rate, g.tax]), [[10, 100], [8, 80], [1, 10]]);
  assert.equal(r.byRate.incl, 3190);
});

test("ページ：初めの税率は10%のまま、1%には使い始める時期を書く。「予定」の古い説明は残さない", () => {
  const html = fs.readFileSync(new URL("../src/tools/zeikomi/body.html", import.meta.url), "utf8");
  assert.match(html, /name="rate" value="10" checked/);
  assert.match(html, /value="1"> 1%（2027年4月からの飲食料品）/);
  assert.ok(!html.includes("引き下げる予定"));
  assert.ok(html.includes(`税抜 2,000円のお米は、8%なら税込 ${fromExcl(2000, 8).incl.toLocaleString("ja-JP")}円、1%なら税込 ${fromExcl(2000, 1).incl.toLocaleString("ja-JP")}円`));
});
