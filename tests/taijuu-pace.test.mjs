import test from "node:test";
import assert from "node:assert/strict";
import { calcPace, daysBetween, DAYS_PER_MONTH } from "../src/tools/taijuu-pace/calc.js";

const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) < e, `${a} vs ${b}`);

test("減量：170cm 70→65kg 20週 → −0.25kg/週、−5÷140×365/12", () => {
  const r = calcPace({ heightCm: 170, weightKg: 70, targetKg: 65, period: "weeks", weeks: 20 });
  assert.equal(r.valid, true);
  assert.equal(r.direction, "loss");
  assert.equal(r.diff, -5);
  near(r.perWeek, -0.25);
  near(r.perMonth, (-5 / 140) * (365 / 12));
  assert.equal(r.bmiNowText, "24.2"); // 70÷2.89=24.221
  assert.equal(r.bmiTargetText, "22.5"); // 65÷2.89=22.491
  assert.equal(r.catNow.label, "普通体重");
  assert.equal(r.targetUnderweight, false);
});

test("増量：50→55kg 10週 → +0.5kg/週", () => {
  const r = calcPace({ heightCm: 160, weightKg: 50, targetKg: 55, period: "weeks", weeks: 10 });
  assert.equal(r.direction, "gain");
  near(r.perWeek, 0.5);
  assert.equal(r.bmiNowText, "19.5"); // 50÷2.56=19.53
});

test("同じ体重：変化なし", () => {
  const r = calcPace({ heightCm: 170, weightKg: 65, targetKg: 65, period: "weeks", weeks: 8 });
  assert.equal(r.direction, "same");
  assert.equal(r.perWeek, 0);
});

test("目標日：今日 2026-12-07 → 2027-01-04 は28日＝4週", () => {
  assert.equal(daysBetween("2026-12-07", "2027-01-04"), 28);
  const r = calcPace({ heightCm: 170, weightKg: 70, targetKg: 68, period: "date", targetDate: "2027-01-04", today: "2026-12-07" });
  assert.equal(r.days, 28);
  near(r.weeks, 4);
  near(r.perWeek, -0.5);
  near(r.perMonth, (-2 / 28) * DAYS_PER_MONTH);
});

test("目標日の検証：今日・過去・不正・空欄は不可", () => {
  const base = { heightCm: 170, weightKg: 70, targetKg: 65, period: "date", today: "2026-12-07" };
  assert.equal(calcPace({ ...base, targetDate: "2026-12-07" }).valid, false);
  assert.equal(calcPace({ ...base, targetDate: "2026-12-01" }).valid, false);
  assert.equal(calcPace({ ...base, targetDate: "2027-02-30" }).valid, false);
  assert.equal(calcPace({ ...base, targetDate: "" }).valid, false);
  assert.equal(calcPace({ ...base, targetDate: "2026-12-08" }).valid, true);
});

test("目標 BMI が 18.5 未満なら注意：160cm 目標47kg → 18.36", () => {
  const r = calcPace({ heightCm: 160, weightKg: 55, targetKg: 47, period: "weeks", weeks: 20 });
  assert.equal(r.targetUnderweight, true);
  assert.equal(r.catTarget.label, "低体重");
  // 境界：160cm で BMI 18.5 ちょうど＝47.36kg。47.4 は 18.52 で対象外
  assert.equal(calcPace({ heightCm: 160, weightKg: 55, targetKg: 47.4, period: "weeks", weeks: 20 }).targetUnderweight, false);
});

test("今が低体重で増量する場合、目標が18.5以上なら注意なし", () => {
  const r = calcPace({ heightCm: 170, weightKg: 50, targetKg: 55, period: "weeks", weeks: 12 });
  assert.equal(r.catNow.label, "低体重");
  assert.equal(r.targetUnderweight, false);
});

test("入力の検証", () => {
  const ok = { heightCm: 170, weightKg: 70, targetKg: 65, period: "weeks", weeks: 20 };
  assert.equal(calcPace({ ...ok, heightCm: 50 }).valid, false);
  assert.equal(calcPace({ ...ok, weightKg: "" }).valid, false);
  assert.equal(calcPace({ ...ok, targetKg: 10 }).valid, false);
  assert.equal(calcPace({ ...ok, weeks: 0 }).valid, false);
  assert.equal(calcPace({ ...ok, weeks: "" }).valid, false);
  assert.equal(calcPace({ ...ok, weeks: 521 }).valid, false);
  assert.equal(calcPace({ ...ok, weeks: "２０" }).valid, true);
  assert.equal(calcPace({ ...ok, weeks: 2.5 }).valid, true);
});

test("BMI の境界ちょうど・週数の下限（2026-12-07 修正）", () => {
  const r = calcPace({ heightCm: 160, weightKg: 70, targetKg: 47.36, period: "weeks", weeks: 52 });
  assert.equal(r.valid, true);
  assert.equal(r.bmiTarget, 18.5);
  assert.equal(calcPace({ heightCm: 160, weightKg: 70, targetKg: 65, period: "weeks", weeks: 0.5 }).valid, false);
  assert.equal(calcPace({ heightCm: 160, weightKg: 70, targetKg: 65, period: "weeks", weeks: 1 }).valid, true);
});
