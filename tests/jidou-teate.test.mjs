import test from "node:test";
import assert from "node:assert/strict";
import { toIndex, toLabel, lastPayIndex, lastCountIndex, monthlyBreakdown, jidouTeate } from "../src/tools/jidou-teate/calc.js";

// 根拠：こども家庭庁「児童手当制度のご案内」「児童手当Q&A」（2024年10月分以降）。基準月は引数で固定する。
const I = toIndex;
const amountAt = (births, ym) => monthlyBreakdown(births.map(I), I(ym)).map((x) => x.amount);

test("月の通し番号と表示", () => {
  assert.equal(toLabel(I("2026-12")), "2026年12月");
  assert.ok(Number.isNaN(I("2026-13")));
  assert.ok(Number.isNaN(I("")));
  assert.equal(I("2027-01") - I("2026-12"), 1);
});

test("高校生年代の最後の月・22歳年度末（4月生まれと3月生まれ）", () => {
  assert.equal(lastPayIndex(I("2008-04")), I("2027-03")); // 18歳の誕生日(2026-04)後の最初の3/31
  assert.equal(lastPayIndex(I("2008-03")), I("2026-03"));
  assert.equal(lastPayIndex(I("2024-06")), I("2043-03"));
  assert.equal(lastCountIndex(I("2005-05")), I("2028-03")); // 22歳(2027-05)後の最初の3/31
});

test("本文の例：基準 2026-12、2024-06生まれ・2020-04生まれ → 月25,000円、年275,000円", () => {
  const r = jidouTeate({ births: ["2024-06", "2020-04"], base: "2026-12" });
  assert.equal(r.monthNow, 25000);
  assert.equal(r.bimonthly, 50000);
  assert.equal(r.year, 275000);
  // 総額：1人目 15,000×7か月(〜2027-06)＋10,000×189か月(2027-07〜2043-03)、2人目 10,000×148か月(〜2039-03)
  assert.equal(r.total, 105000 + 1890000 + 1480000);
  assert.equal(r.endIdx, I("2043-03"));
});

test("3歳の切り替え：3歳の誕生月までは15,000円、翌月分から10,000円", () => {
  assert.deepEqual(amountAt(["2024-06"], "2027-06"), [15000]);
  assert.deepEqual(amountAt(["2024-06"], "2027-07"), [10000]);
});

test("支給開始：生まれた月は0円、翌月分から（目安）", () => {
  assert.deepEqual(amountAt(["2026-12"], "2026-12"), [0]);
  assert.deepEqual(amountAt(["2026-12"], "2027-01"), [15000]);
});

test("高校生年代の終わり：2008-04生まれは2027-03分まで、2027-04は0円", () => {
  assert.deepEqual(amountAt(["2008-04"], "2027-03"), [10000]);
  assert.deepEqual(amountAt(["2008-04"], "2027-04"), [0]);
});

test("第3子以降：3人なら年上から数えて3人目（最年少）が30,000円", () => {
  assert.deepEqual(amountAt(["2024-06", "2020-04", "2015-05"], "2026-12"), [30000, 10000, 10000]);
  assert.deepEqual(amountAt(["2015-05", "2020-04", "2024-06"], "2026-12"), [10000, 10000, 30000]); // 入力順に依存しない
});

test("22歳年度末までの兄姉は数に入れる（手当は0円）。2028-03まで有効、2028-04から外れる", () => {
  const b = ["2024-06", "2020-04", "2005-05"];
  assert.deepEqual(amountAt(b, "2026-12"), [30000, 10000, 0]);
  assert.deepEqual(amountAt(b, "2028-03"), [30000, 10000, 0]);
  assert.deepEqual(amountAt(b, "2028-04"), [10000, 10000, 0]);
});

test("子が3人とも3歳未満（双子など）：3人目のみ30,000円", () => {
  assert.deepEqual(amountAt(["2025-01", "2025-02", "2025-03"], "2026-12"), [15000, 15000, 30000]);
});

test("入力エラー", () => {
  assert.equal(jidouTeate({ births: [], base: "2026-12" }).valid, false);
  assert.equal(jidouTeate({ births: ["2020-04"], base: "" }).valid, false);
  assert.equal(jidouTeate({ births: ["abc"], base: "2026-12" }).valid, false);
  // 全員が支給終了後：0円
  assert.equal(jidouTeate({ births: ["2000-01"], base: "2026-12" }).monthNow, 0);
});
