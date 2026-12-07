import test from "node:test";
import assert from "node:assert/strict";
import { calcItem, calcAll, ceilQty, daysBetween } from "../src/tools/rolling-stock/calc.js";

const TODAY = "2026-12-07";

test("月数入力：12個・10か月 → 月2個、週は切り上げ、間隔25日", () => {
  const r = calcItem({ name: "カレー", stock: 12, months: 10 }, TODAY);
  assert.equal(r.status, "ok");
  assert.equal(r.perMonth, 2); // 1.2
  assert.equal(r.perWeek, 1); // 12 / (304.17/7=43.45) = 0.276 → 1
  assert.equal(r.intervalDays, 25); // 304.1667 / 12 = 25.35
});

test("ちょうど割り切れる場合は切り上げで増えない", () => {
  const r = calcItem({ stock: 12, months: 12 }, TODAY);
  assert.equal(r.perMonth, 1);
  const r2 = calcItem({ stock: 30, months: 10 }, TODAY);
  assert.equal(r2.perMonth, 3);
  assert.equal(ceilQty(0.1 * 3 * 10), 3);
});

test("1回に使う数：18個を1回3個 → 6回、6か月", () => {
  const r = calcItem({ stock: 18, months: 6, perUse: 3 }, TODAY);
  assert.equal(r.occasions, 6);
  assert.equal(r.perMonth, 3);
  assert.equal(r.intervalDays, Math.floor((6 * 365 / 12) / 6)); // 30
});

test("日付入力：90日後 → 約2.96か月。日付は月数より優先", () => {
  assert.equal(daysBetween("2026-12-07", "2027-03-07"), 90);
  const r = calcItem({ stock: 6, months: 1, date: "2027-03-07" }, TODAY);
  assert.equal(r.days, 90);
  assert.equal(r.perMonth, 3); // 6 / 2.959 = 2.03 → 3
  assert.equal(r.perWeek, 1); // 6 / 12.857 = 0.47 → 1
  assert.equal(r.intervalDays, 15);
});

test("期限切れ（0か月以下・今日以前）は計算しない", () => {
  assert.equal(calcItem({ stock: 5, months: 0 }, TODAY).status, "expired");
  assert.equal(calcItem({ stock: 5, months: -2 }, TODAY).status, "expired");
  assert.equal(calcItem({ stock: 5, date: TODAY }, TODAY).status, "expired");
  assert.equal(calcItem({ stock: 5, date: "2026-12-01" }, TODAY).status, "expired");
});

test("在庫0・空欄・不正値", () => {
  assert.equal(calcItem({ stock: 0, months: 6 }, TODAY).status, "nostock");
  assert.equal(calcItem({ name: "", stock: "", months: "", date: "", perUse: "" }, TODAY).status, "skip");
  assert.equal(calcItem({ name: "水", stock: "", months: 6 }, TODAY).status, "invalid");
  assert.equal(calcItem({ stock: -1, months: 6 }, TODAY).status, "invalid");
  assert.equal(calcItem({ stock: 2.5, months: 6 }, TODAY).status, "invalid");
  assert.equal(calcItem({ stock: 3, months: "" }, TODAY).status, "invalid");
  assert.equal(calcItem({ stock: 3, months: NaN }, TODAY).status, "invalid");
  assert.equal(calcItem({ stock: 3, months: 6, perUse: 0 }, TODAY).status, "invalid");
  assert.equal(calcItem({ stock: 3, date: "2027-02-30" }, TODAY).status, "invalid");
  assert.equal(calcItem({ stock: 3, date: "abc" }, TODAY).status, "invalid");
});

test("全品目：合計は ok の行だけ", () => {
  const r = calcAll(
    [
      { name: "a", stock: 12, months: 10 }, // 月2
      { name: "b", stock: 6, months: 6 }, // 月1
      { name: "c", stock: 3, months: 0 }, // 期限切れ
      { name: "", stock: "", months: "" }, // 空
    ],
    TODAY
  );
  assert.equal(r.okCount, 2);
  assert.equal(r.totalPerMonth, 3);
  assert.equal(r.attention, 1);
});

test("在庫が日数より多いときは毎日の個数を出す（社長追加）", async () => {
  const { calcItem } = await import("../src/tools/rolling-stock/calc.js");
  const r = calcItem({ name: "水", stock: 10, months: "", date: "2026-12-12", perUse: 1 }, "2026-12-07");
  assert.equal(r.status, "ok");
  assert.equal(r.days, 5);
  assert.equal(r.perDay, 2);
  const r2 = calcItem({ name: "缶", stock: 3, months: "", date: "2026-12-17", perUse: 1 }, "2026-12-07");
  assert.equal(r2.perDay, null);
});
