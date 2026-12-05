import test from "node:test";
import assert from "node:assert/strict";
import { moveInDays, chintaiShoki } from "../src/tools/chintai-shoki/calc.js";

// 根拠：昭和45年建設省告示第1552号 第四（貸借の媒介）。合計で借賃1月分×1.1以内、居住用は承諾がなければ一方から借賃×0.55以内。
const item = (r, k) => r.items.find((x) => x.key === k).amount;

test("入居日の日数（入居日を含む）", () => {
  assert.deepEqual(moveInDays("2027-02-15"), { days: 14, dim: 28, y: 2027, m: 2, d: 15 });
  assert.equal(moveInDays("2028-02-29").days, 1); // うるう年
  assert.equal(moveInDays("2028-02-29").dim, 29);
  assert.equal(moveInDays("2027-02-30"), null);
  assert.equal(moveInDays("abc"), null);
});

test("本文の例：合計 409,000円・約5.1か月分", () => {
  const r = chintaiShoki({ rent: 80000, mgmt: 5000, depositMonths: 1, keyMonths: 1, broker: "half", moveIn: "2027-02-15", advance: true, guaranteePct: 50, insurance: 15000, keyFee: 20000 });
  assert.equal(item(r, "deposit"), 80000);
  assert.equal(item(r, "keyMoney"), 80000);
  assert.equal(item(r, "broker"), 44000);
  assert.equal(item(r, "prorata"), 42500);
  assert.equal(item(r, "advance"), 85000);
  assert.equal(item(r, "guarantee"), 42500);
  assert.equal(r.total, 409000);
  assert.ok(Math.abs(r.months - 5.1125) < 1e-9);
  assert.equal(r.refundable, 80000);
});

test("仲介手数料：0.5か月＋税／1か月＋税／なし", () => {
  assert.equal(chintaiShoki({ rent: 80000, broker: "half" }).items[2].amount, 44000);
  assert.equal(chintaiShoki({ rent: 80000, broker: "full" }).items[2].amount, 88000);
  assert.equal(chintaiShoki({ rent: 80000, broker: "none" }).items[2].amount, 0);
  const r = chintaiShoki({ rent: 65500, broker: "half" }); // 32,750＋3,275
  assert.equal(r.items[2].amount, 36025);
  assert.equal(r.brokerLimitFull, 72050);
});

test("仲介手数料の端数：円未満切り捨て（上限を超えない側）", () => {
  const r = chintaiShoki({ rent: 33333, broker: "half" }); // 16,666＋1,666
  assert.equal(r.items[2].amount, 18332);
  assert.ok(r.items[2].amount <= 33333 * 0.55); // 告示の上限 18,333.15 以下
  assert.equal(chintaiShoki({ rent: 33333, broker: "full" }).items[2].amount, 33333 + 3333); // 36,666 ≦ 36,666.3
});

test("日割り家賃：月初・月末・うるう年・端数切り捨て", () => {
  const f = (d) => item(chintaiShoki({ rent: 80000, mgmt: 5000, moveIn: d }), "prorata");
  assert.equal(f("2027-02-01"), 85000); // 28/28
  assert.equal(f("2027-02-28"), 3035); // 85,000×1/28 = 3,035.71
  assert.equal(f("2028-02-29"), 2931); // 85,000×1/29 = 2,931.03
  assert.equal(f("2027-01-31"), 2741); // 85,000×1/31 = 2,741.93
  assert.equal(f("2027-04-16"), 42500); // 15/30
  assert.equal(f(""), 0);
});

test("空欄・0：家賃だけ（敷金・礼金なし、仲介 0.5か月＋税）", () => {
  const r = chintaiShoki({ rent: 100000 });
  assert.equal(r.total, 55000);
  assert.equal(chintaiShoki({ rent: 100000, broker: "none" }).total, 0);
});

test("小数のか月数・保証会社の割合", () => {
  const r = chintaiShoki({ rent: 80000, mgmt: 5000, depositMonths: 1.5, keyMonths: 0.5, broker: "none", guaranteePct: 30 });
  assert.equal(item(r, "deposit"), 120000);
  assert.equal(item(r, "keyMoney"), 40000);
  assert.equal(item(r, "guarantee"), 25500);
});

test("極端な値：家賃1,000万円", () => {
  const r = chintaiShoki({ rent: 10000000, depositMonths: 2, keyMonths: 2, broker: "full" });
  assert.equal(r.total, 20000000 + 20000000 + 11000000);
});

test("入力エラー", () => {
  assert.equal(chintaiShoki({ rent: "" }).valid, false);
  assert.equal(chintaiShoki({ rent: 0 }).valid, false);
  assert.equal(chintaiShoki({ rent: -1 }).valid, false);
  assert.equal(chintaiShoki({ rent: 80000, moveIn: "2027-02-30" }).valid, false);
  assert.equal(chintaiShoki({ rent: 80000, mgmt: -5 }).valid, false);
});
