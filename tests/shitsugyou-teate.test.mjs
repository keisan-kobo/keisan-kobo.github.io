import test from "node:test";
import assert from "node:assert/strict";
import { LIMITS, benefitDaily, benefitDays, wageDaily, shitsugyouTeate } from "../src/tools/shitsugyou-teate/calc.js";

// 根拠：厚生労働省 報道発表「雇用保険の基本手当日額の変更」令和8年8月1日（PDF 001729233、別添・参考1）、
//   ハローワーク「基本手当の所定給付日数」。期待値はすべて公式式からの手計算（calc.js を見ずに算出）。

test("公式の境界値・上限下限（令和8年8月1日）", () => {
  assert.equal(LIMITS.wageMin, 3203);
  assert.deepEqual(LIMITS.wageMax, { u30: 14900, u45: 16540, u60: 18220, u65: 17400 });
  assert.equal(LIMITS.benefitMin, 2562);
  assert.equal([LIMITS.a, LIMITS.b, LIMITS.c].join(), "5480,13490,12120");
});

test("本文の例：35歳・月給30万円 → 賃金日額10,000、日額6,307、90日で567,630円", () => {
  // 8000 − 0.3×(4520/8010)×10000 = 8000 − 1692.88… = 6307.12 → 6307
  const r = shitsugyouTeate({ wage6: 1800000, age: 35, months: 96, reason: "jiko" });
  assert.equal(r.wageDaily, 10000);
  assert.equal(r.benefitDaily, 6307);
  assert.equal(r.days, 90);
  assert.equal(r.total, 567630);
});

test("59歳以下の境界（5,480／13,490）：連続している", () => {
  assert.equal(benefitDaily(5480, 40), 4384); // 0.8×5480
  assert.equal(benefitDaily(5481, 40), 4384); // 4384.8−…≒4384.4 → 4384
  assert.equal(benefitDaily(13489, 40), 6745); // 0.5×13490=6745 にほぼ一致
  assert.equal(benefitDaily(13490, 40), 6745);
  assert.equal(benefitDaily(13491, 40), 6745); // 6745.5 → 切り捨て
  assert.equal(benefitDaily(5340, 40), 4272); // 0.8×5340（公式資料の図の値）
});

test("下限・上限：3,203円未満は3,203円、年齢別上限で頭打ち", () => {
  const lo = shitsugyouTeate({ wage6: 500000, age: 35, months: 24, reason: "kaisha" }); // 500000/180=2777
  assert.equal(lo.wageDaily, 2777);
  assert.equal(lo.wageApplied, 3203);
  assert.equal(lo.benefitDaily, 2562); // 0.8×3203=2562.4
  assert.equal(benefitDaily(20000, 29), 7450); // 0.5×14900
  assert.equal(benefitDaily(20000, 40), 8270); // 0.5×16540
  assert.equal(benefitDaily(20000, 50), 9110); // 0.5×18220
  assert.equal(benefitDaily(20000, 62), 7830); // 0.45×17400
});

test("60〜64歳：5,480〜12,120は「2式のいずれか低い方」（公式 参考1）", () => {
  // w=10,000：式A 8000−0.35×(4520/6640)×10000=5617.47、式B 0.05×10000+12120×0.4=5348 → 低い方 5348
  assert.equal(benefitDaily(5480, 62), 4384);
  assert.equal(benefitDaily(12120, 62), 5454); // 0.45×12120（式Aと式Bが一致する点）
  assert.equal(benefitDaily(13000, 62), 5850); // 0.45×13000
});
// 実際のツールは式Bを入れていないため、w=7,591〜12,119で高く出る（5,617円など）。要修正（docs/verify 参照）
test("60〜64歳 w=8,000／11,800（式Bが低い区間）", () => {
  assert.equal(benefitDaily(8000, 62), 5248); // 式A=5337.6、式B=400+4848=5248
  assert.equal(benefitDaily(11800, 62), 5438); // 式A=5509、式B=590+4848=5438
  assert.equal(benefitDaily(10000, 62), 5348);
});

test("所定給付日数：特定受給資格者の表を全区分照合", () => {
  const rows = { // 年齢 → [1年未満, 1-5, 5-10, 10-20, 20+]
    25: [90, 90, 120, 180, 180], // 20年以上は表で「―」（ツールは180で代用）
    32: [90, 120, 180, 210, 240],
    40: [90, 150, 180, 240, 270],
    50: [90, 180, 240, 270, 330],
    62: [90, 150, 180, 210, 240],
  };
  const months = [6, 24, 90, 150, 300];
  for (const [age, exp] of Object.entries(rows)) {
    months.forEach((m, i) => assert.equal(benefitDays({ reason: "kaisha", age: +age, months: m }).days, exp[i], `age${age} m${m}`));
  }
});

test("所定給付日数：一般・就職困難者・特定理由（更新なし）", () => {
  const g = (months) => benefitDays({ reason: "jiko", age: 40, months }).days;
  assert.deepEqual([g(12), g(60), g(119), g(120), g(239), g(240)], [90, 90, 90, 120, 120, 150]);
  assert.equal(benefitDays({ reason: "konnan", age: 40, months: 6 }).days, 150);
  assert.equal(benefitDays({ reason: "konnan", age: 44, months: 12 }).days, 300);
  assert.equal(benefitDays({ reason: "konnan", age: 45, months: 12 }).days, 360);
  assert.equal(benefitDays({ reason: "koushin", age: 40, months: 24, leaveDate: "2027-03-31" }).days, 150); // 特定受給資格者と同じ
  assert.equal(benefitDays({ reason: "koushin", age: 40, months: 24, leaveDate: "2027-04-01" }).days, 90);
});

test("更新なしで離職日が空欄：期限までの前提と、後の離職の日数を両方返す", () => {
  const f = (o) => shitsugyouTeate({ wage6: 1800000, age: 35, months: 60, reason: "koushin", ...o });
  const r = f({ leaveDate: "" });
  assert.deepEqual([r.koushinAssumed, r.days, r.daysIfLater], [true, 180, 90]);
  assert.deepEqual([f({ leaveDate: "2027-03-31" }).koushinAssumed, f({ leaveDate: "2027-03-31" }).days], [false, 180]);
  assert.deepEqual([f({ leaveDate: "2027-04-15" }).koushinOver, f({ leaveDate: "2027-04-15" }).days], [true, 90]);
  assert.equal(f({ reason: "kaisha", leaveDate: "" }).koushinAssumed, false);
});

test("給付制限（令和7年4月1日以降は原則1か月、2回以上で3か月）と受給資格月数", () => {
  const f = (o) => shitsugyouTeate({ wage6: 1800000, age: 35, months: 24, reason: "jiko", ...o }).limitMonths;
  assert.equal(f({ leaveDate: "2025-03-31" }), 2);
  assert.equal(f({ leaveDate: "2025-04-01" }), 1);
  assert.equal(f({ leaveDate: "2026-12-01", jikoCount: 2 }), 3);
  assert.equal(shitsugyouTeate({ wage6: 1800000, age: 35, months: 24, reason: "kaisha" }).limitMonths, 0);
  assert.equal(shitsugyouTeate({ wage6: 1800000, age: 35, months: 11, reason: "jiko" }).eligible, false);
  assert.equal(shitsugyouTeate({ wage6: 1800000, age: 35, months: 6, reason: "kaisha" }).eligible, true);
});

test("端数・不正入力", () => {
  assert.equal(wageDaily(1800179), 10000); // 切り捨て
  assert.equal(shitsugyouTeate({ wage6: 0, age: 35, months: 12, reason: "jiko" }).valid, false);
  assert.equal(shitsugyouTeate({ wage6: 1e6, age: 65, months: 12, reason: "jiko" }).valid, false);
  assert.equal(shitsugyouTeate({ wage6: 1e6, age: 35, months: 0, reason: "jiko" }).valid, false);
  assert.equal(shitsugyouTeate({ wage6: 1e6, age: 35, months: 12, reason: "x" }).valid, false);
});

test("給付制限：2回以上は離職日によらず3か月、原則だけが2025-04-01で2→1か月、重責解雇はいつも3か月（厚生労働省 2026-12-24）", () => {
  for (const base of [{ reason: "jiko" }, { reason: "konnan", konnanWhy: "jiko" }])
    for (const [leaveDate, count, want] of [["2025-03-31", 0, 2], ["2025-03-31", 1, 2], ["2025-03-31", 2, 3], ["2025-04-01", 0, 1], ["2025-04-01", 1, 1], ["2025-04-01", 2, 3], ["", 0, 1], ["", 2, 3]])
      assert.equal(shitsugyouTeate({ wage6: 1800000, age: 35, months: 24, ...base, leaveDate, jikoCount: count }).limitMonths, want, `${base.reason} ${leaveDate} ${count}`);
  for (const base of [{ reason: "juseki" }, { reason: "konnan", konnanWhy: "juseki" }])
    for (const leaveDate of ["2025-03-31", "2026-12-24", ""]) assert.equal(shitsugyouTeate({ wage6: 1800000, age: 35, months: 24, ...base, leaveDate, jikoCount: 0 }).limitMonths, 3);
  const r = shitsugyouTeate({ wage6: 1800000, age: 47, months: 120, reason: "juseki", leaveDate: "2026-12-24" });
  assert.equal(r.days, 120); // 会社都合の270日ではなく、一般の表
});
