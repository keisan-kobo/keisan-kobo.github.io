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
