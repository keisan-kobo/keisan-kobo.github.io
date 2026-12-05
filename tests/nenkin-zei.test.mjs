import test from "node:test";
import assert from "node:assert/strict";
import { estimate, pensionIncome, bandOf, FILE_FREE_PENSION_MAX, FILE_FREE_OTHER_MAX } from "../src/tools/nenkin-zei/calc.js";

// 根拠：国税庁 No.1600 図1〜図3（令和8年4月1日現在法令等）と「高齢者と税」注1。手計算は検証担当が独立に作成（画像の表を目視で転記）。
const inc = (pension, age65, other = 0) => pensionIncome(pension, age65, other).income;

test("定数：確定申告不要は年金400万円以下・他の所得20万円以下", () => {
  assert.equal(FILE_FREE_PENSION_MAX, 4000000);
  assert.equal(FILE_FREE_OTHER_MAX, 200000);
});

test("区分の境界：1,000万円以下はA、1,000万円超〜2,000万円以下はB、2,000万円超はC", () => {
  assert.equal(bandOf(0).key, "A");
  assert.equal(bandOf(10000000).key, "A");
  assert.equal(bandOf(10000001).key, "B");
  assert.equal(bandOf(20000000).key, "B");
  assert.equal(bandOf(20000001).key, "C");
});

test("図1・65歳以上：110万以下0、110万超は収入−110万、330万以上410万未満は×0.75−27.5万（国税庁の例 350万→235万）", () => {
  assert.equal(inc(1100000, true), 0);
  assert.equal(inc(1100001, true), 1);
  assert.equal(inc(3000000, true), 1900000);
  assert.equal(inc(3299999, true), 2199999);
  assert.equal(inc(3300000, true), 2200000); // 330万−110万＝0.75×330万−27.5万
  assert.equal(inc(3500000, true), 2350000);
  assert.equal(pensionIncome(3500000, true, 5000000).deduction, 1150000);
});

test("図1・65歳未満：60万以下0、60万超130万未満は収入−60万、130万以上は×0.75−27.5万", () => {
  assert.equal(inc(600000, false), 0);
  assert.equal(inc(610000, false), 10000);
  assert.equal(inc(1000000, false), 400000);
  assert.equal(inc(1300000, false), 700000); // 130万−60万＝0.75×130万−27.5万
  assert.equal(inc(3000000, false), 1975000);
});

test("図1・共通の上位行：410万で×0.85−68.5万＝280万、770万で×0.95−145.5万＝586万、1,000万で収入−195.5万＝804.5万、連続性", () => {
  for (const a of [true, false]) {
    assert.equal(inc(4100000, a), 2800000);
    assert.equal(inc(4099999, a), 2799999);
    assert.equal(inc(7700000, a), 5860000);
    assert.equal(inc(7699999, a), 5859999); // floor(0.85×7,699,999)=6,544,999 −685,000
    assert.equal(inc(10000000, a), 8045000);
    assert.equal(inc(9999999, a), 8044999);
  }
  assert.equal(inc(5000000, false), 3565000);
});

test("図2（他の所得1,000万円超2,000万円以下）：65歳以上 300万→200万、100万以下0、1,000万→814.5万。65歳未満 100万→50万、50万以下0", () => {
  const o = 10000001;
  assert.equal(inc(1000000, true, o), 0);
  assert.equal(inc(3000000, true, o), 2000000);
  assert.equal(inc(3500000, true, o), 2450000); // 0.75×350万−17.5万
  assert.equal(inc(4100000, true, o), 2900000); // 0.85×410万−58.5万
  assert.equal(inc(10000000, true, o), 8145000);
  assert.equal(inc(500000, false, o), 0);
  assert.equal(inc(1000000, false, o), 500000);
  assert.equal(inc(1300000, false, o), 800000); // 0.75×130万−17.5万と一致
});

test("図3（他の所得2,000万円超）：65歳以上 300万→210万、90万以下0、400万→292.5万、1,000万→824.5万。65歳未満 100万→60万", () => {
  const o = 20000001;
  assert.equal(inc(900000, true, o), 0);
  assert.equal(inc(3000000, true, o), 2100000);
  assert.equal(inc(4000000, true, o), 2925000); // 0.75×400万−7.5万
  assert.equal(inc(10000000, true, o), 8245000);
  assert.equal(inc(1000000, false, o), 600000);
  assert.equal(inc(1300000, false, o), 900000);
  assert.equal(inc(7700000, false, o), 6060000); // 0.95×770万−125.5万
});

test("確定申告不要の判定：400万・20万ちょうどは不要、1円超えで必要", () => {
  assert.equal(estimate({ pension: 4000000, other: 200000, age65: true }).fileFree, true);
  const a = estimate({ pension: 4000001, other: 0, age65: true });
  assert.equal(a.fileFree, false);
  assert.equal(a.okPension, false);
  const b = estimate({ pension: 3000000, other: 200001, age65: true });
  assert.equal(b.fileFree, false);
  assert.equal(b.okOther, false);
});

test("estimate：65歳以上300万・他の所得なし → 雑所得190万、控除110万、合計190万、申告不要。他の所得30万を足すと合計220万", () => {
  const r = estimate({ pension: 3000000, age65: true });
  assert.equal(r.income, 1900000);
  assert.equal(r.deduction, 1100000);
  assert.equal(r.total, 1900000);
  assert.equal(r.fileFree, true);
  const t = estimate({ pension: 3000000, age65: true, other: 300000 });
  assert.equal(t.total, 2200000);
  assert.equal(t.fileFree, false);
});

test("0円・空欄・無効：年金0は雑所得0、空欄・負・文字は無効、他の所得が空欄は0", () => {
  const z = estimate({ pension: 0, age65: false });
  assert.equal(z.valid, true);
  assert.equal(z.income, 0);
  assert.equal(z.fileFree, true);
  assert.equal(estimate({}).valid, false);
  assert.equal(estimate({ pension: -1 }).valid, false);
  assert.equal(estimate({ pension: "abc" }).valid, false);
  assert.equal(estimate({ pension: 1000000, other: -1 }).valid, false);
  assert.equal(estimate({ pension: 1000000, age65: true, other: "" }).other, 0);
});
