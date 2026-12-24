import test from "node:test";
import assert from "node:assert/strict";
import { dailyAmount, dayNo, dayLabel, shussanTeate, LUMP_SUM } from "../src/tools/shussan-teate/calc.js";

// 根拠：協会けんぽ「出産手当金」「出産育児一時金」。公式の例：17万円÷30≒5,670円（10円未満四捨五入）、×2/3＝3,780円。

test("公式の例：標準報酬月額の平均17万円 → 標準報酬日額5,670円、日額3,780円", () => {
  assert.deepEqual(dailyAmount(170000), { base: 5670, daily: 3780 });
});

test("端数処理：10円未満四捨五入→×2/3を1円未満四捨五入", () => {
  assert.deepEqual(dailyAmount(300000), { base: 10000, daily: 6667 }); // 6666.67
  assert.deepEqual(dailyAmount(320000), { base: 10670, daily: 7113 }); // 10666.67→10670、×2/3=7113.33
  assert.deepEqual(dailyAmount(170250), { base: 5680, daily: 3787 }); // 5675.0 は四捨五入で5680、3786.67
  assert.deepEqual(dailyAmount(170249), { base: 5670, daily: 3780 });
});

test("本文の例：30万円・予定日どおり → 98日、653,366円", () => {
  const r = shussanTeate({ avgStd: 300000, dueDate: "2027-03-31" });
  assert.equal(r.daily, 6667);
  assert.equal(r.preDays, 42); // 出産日を含む
  assert.equal(r.postDays, 56);
  assert.equal(r.totalDays, 98);
  assert.equal(r.total, 653366);
  assert.equal(dayLabel(r.preStart), "2027年2月18日"); // 3/31 から41日前
  assert.equal(dayLabel(r.postStart), "2027年4月1日");
  assert.equal(dayLabel(r.postEnd), "2027年5月26日"); // 出産日の翌日から56日目
});

test("予定日より5日遅れ → 産前47日・103日分・686,701円", () => {
  const r = shussanTeate({ avgStd: 300000, dueDate: "2027-03-31", birthDate: "2027-04-05" });
  assert.equal(r.preDays, 47);
  assert.equal(r.late, 5);
  assert.equal(r.totalDays, 103);
  assert.equal(r.total, 686701);
});

test("予定日より7日早い出産（休み始め空欄）→ 産前35日", () => {
  const r = shussanTeate({ avgStd: 300000, dueDate: "2027-03-31", birthDate: "2027-03-24" });
  assert.equal(r.preDays, 35); // 2/18〜3/24
  assert.equal(r.early, 7);
  assert.equal(r.totalDays, 91);
});

test("多胎：産前98日（予定日どおり）→ 154日", () => {
  const r = shussanTeate({ avgStd: 300000, dueDate: "2027-03-31", multi: true });
  assert.equal(r.preDays, 98);
  assert.equal(r.totalDays, 154);
  assert.equal(r.total, 6667 * 154);
});

test("休み始めが遅い場合・給与がある場合の差額", () => {
  const r = shussanTeate({ avgStd: 300000, dueDate: "2027-06-30", leaveStart: "2027-06-01" });
  assert.equal(r.preDays, 30); // 6/1〜6/30
  assert.equal(r.totalDays, 86);
  const s = shussanTeate({ avgStd: 300000, dueDate: "2027-06-30", salaryDaily: 3000 });
  assert.equal(s.dailyPaid, 3667); // 6667−3000
  assert.equal(s.total, 3667 * 98);
  assert.equal(shussanTeate({ avgStd: 300000, dueDate: "2027-06-30", salaryDaily: 9000 }).total, 0);
});

test("出産育児一時金は50万円（総額には含めない）", () => {
  assert.equal(LUMP_SUM, 500000);
  assert.equal(shussanTeate({ avgStd: 300000, dueDate: "2027-03-31" }).lumpSum, 500000);
});

test("不正入力", () => {
  assert.equal(shussanTeate({ avgStd: 0, dueDate: "2027-03-31" }).valid, false);
  assert.equal(shussanTeate({ avgStd: 300000, dueDate: "" }).valid, false);
  assert.equal(shussanTeate({ avgStd: 300000, dueDate: "2027-02-30" }).valid, false);
  assert.equal(shussanTeate({ avgStd: 300000, dueDate: "2027-03-31", birthDate: "2027-09-01" }).valid, false);
  assert.ok(Number.isNaN(dayNo("2027-13-01")));
});

// 健康保険法102条1項：出産の日（予定日後の出産は予定日）以前42日〔多胎98日〕から、出産の日後56日まで
const T = (birthDate, leaveStart, o = {}) => shussanTeate({ avgStd: 300000, dueDate: "2026-10-20", birthDate, leaveStart, ...o });
const days = (r) => [r.preDays, r.postDays, r.total];

test("予定日より43日以上早い出産（休み始め空欄）→ 産前0日・産後56日。産後は減らない", () => {
  assert.deepEqual(days(T("2026-08-20")), [0, 56, 373352]); // 6,667×56
  assert.deepEqual(days(T("2026-06-30")), [0, 56, 373352]); // 前は計算が止まった
  assert.equal(dayLabel(T("2026-08-20").postStart), "2026年8月21日");
  assert.equal(T("2026-08-20").leaveAfterBirth, false);
  // 境目：予定の休み始めは 9/9（10/20 の41日前）
  assert.deepEqual(days(T("2026-09-07")), [0, 56, 373352]);
  assert.deepEqual(days(T("2026-09-08")), [0, 56, 373352]);
  assert.deepEqual(days(T("2026-09-09")), [1, 56, 6667 * 57]);
});

test("予定日より早い出産で、先に休んでいた日を数える（出産日以前42日まで）", () => {
  assert.deepEqual(days(T("2026-10-10", "2026-09-01")), [40, 56, 640032]);
  assert.deepEqual(days(T("2026-10-10", "2026-08-01")), [42, 56, 653366]); // 8/30〜10/10
  assert.equal(dayLabel(T("2026-10-10", "2026-08-01").preStart), "2026年8月30日");
  assert.deepEqual(days(T("2026-08-20", "2026-08-10")), [11, 56, 446689]);
  assert.deepEqual(days(T("2026-10-10")), [32, 56, 6667 * 88]); // 空欄は 9/9 から
});

test("多胎で99日以上早い出産：空欄は産前0日、先に休んでいれば98日まで", () => {
  // 予定日 10/20 の97日前は 7/15。7/13 は99日前、7/14 は98日前
  assert.deepEqual(days(T("2026-07-13", "", { multi: true })), [0, 56, 373352]);
  assert.deepEqual(days(T("2026-07-14", "", { multi: true })), [0, 56, 373352]);
  assert.deepEqual(days(T("2026-07-15", "", { multi: true })), [1, 56, 6667 * 57]);
  assert.deepEqual(days(T("2026-07-13", "2026-01-05", { multi: true })), [98, 56, 6667 * 154]);
  assert.deepEqual(days(T("2026-07-13", "2026-07-01", { multi: true })), [13, 56, 6667 * 69]);
});

test("予定日どおり・遅い出産・出産のあとに休み始めた場合は変わらない", () => {
  assert.deepEqual(days(T("")), [42, 56, 653366]);
  assert.deepEqual(days(T("", "2026-08-01")), [42, 56, 653366]);
  assert.deepEqual(days(T("2026-10-25")), [47, 56, 686701]);
  assert.deepEqual(days(T("2026-10-25", "2026-08-01")), [47, 56, 686701]); // 遅れたときは予定日以前42日から
  const r = T("2026-10-20", "2026-10-30"); // 産後10日目から
  assert.deepEqual(days(r), [0, 47, 6667 * 47]);
  assert.equal(r.leaveAfterBirth, true);
  assert.deepEqual(days(T("2026-08-20", "2026-08-30")), [0, 47, 6667 * 47]); // 早い出産でも同じ
  assert.equal(T("2026-08-20", "2026-10-16").valid, false); // 10/15 が56日目
  assert.equal(T("2026-08-20", "2026-10-15").totalDays, 1);
});

test("全部の日付で、条文どおりに1日ずつ数えた日数と一致", () => {
  const due = dayNo("2026-10-20"), iso = (n) => new Date(n * 86400000).toISOString().slice(0, 10);
  for (const multi of [false, true]) for (let b = due - 120; b <= due + 30; b += 3) for (let l = b - 130; l <= b + 56; l += 5) {
    let n = 0;
    for (let d = Math.min(b, due) - (multi ? 97 : 41); d <= b + 56; d++) if (d >= l) n++;
    assert.equal(T(iso(b), iso(l), { multi }).totalDays, n);
  }
});
