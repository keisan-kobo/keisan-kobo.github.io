import test from "node:test";
import assert from "node:assert/strict";
import { tsuushinhi, scheduleMonths, roundTo } from "../src/tools/tsuushinhi-hikaku/calc.js";

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("手計算A：8,000円→5,000円、一時費用10,000円、24か月 → 総額192,000/130,000、差62,000、回収4か月", () => {
  const r = tsuushinhi({ nowMonthly: 8000, newMonthly: 5000, oneTime: 10000 });
  assert.equal(r.valid, true);
  assert.equal(r.months, 24);
  close(r.totalNow, 192000);
  close(r.totalNew, 130000);
  close(r.diff, 62000);
  close(r.perMonth, 62000 / 24);
  assert.equal(r.paybackStatus, "within");
  assert.equal(r.paybackMonth, 4); // 10,000 ÷ 3,000 = 3.33 → 切り上げ 4
  const r12 = r.rows.find((x) => x.month === 12);
  close(r12.diff, 36000 - 10000);
});

test("手計算B：最初の6か月2,000円→以後5,000円、今6,000円、一時費用3,000・特典5,000", () => {
  const r = tsuushinhi({ nowMonthly: 6000, newMonthly: 5000, promoMonths: 6, promoMonthly: 2000, oneTime: 3000, bonus: 5000 });
  close(r.totalNow, 144000);
  close(r.totalNewRunning, 12000 + 18 * 5000);
  close(r.totalNew, 100000);
  close(r.diff, 44000);
  assert.equal(r.paybackStatus, "none"); // 特典のほうが多く、回収する費用がない
});

test("手計算C：期間内に回収できない（差500円/月、一時費用30,000円、24か月）→ 差 -18,000、60か月で回収", () => {
  const r = tsuushinhi({ nowMonthly: 5000, newMonthly: 4500, oneTime: 30000 });
  close(r.totalNow, 120000);
  close(r.totalNew, 138000);
  close(r.diff, -18000);
  assert.equal(r.paybackStatus, "later");
  assert.equal(r.paybackMonth, 60);
});

test("手計算D：月額が同じで一時費用あり → 回収できない", () => {
  const r = tsuushinhi({ nowMonthly: 4000, newMonthly: 4000, oneTime: 1000 });
  assert.equal(r.paybackStatus, "never");
  close(r.diff, -1000);
});

test("手計算E：特別料金が終わると高くなる。最初に届いても期間末まで下回らない月を回収月とする", () => {
  // 今5,000、最初の3か月2,000、以後8,000、一時費用6,000。累計差：3,000 / 6,000 / 9,000 / 6,000 / 3,000 / 0 ...
  const r = tsuushinhi({ nowMonthly: 5000, newMonthly: 8000, promoMonths: 3, promoMonthly: 2000, oneTime: 6000 });
  assert.equal(r.paybackStatus, "never");
  assert.ok(r.diff < 0);
});

test("手計算F：特別料金が12か月、あとで高くなっても期間全体で得なら回収2か月", () => {
  const r = tsuushinhi({ nowMonthly: 5000, newMonthly: 6000, promoMonths: 12, promoMonthly: 3000, oneTime: 4000 });
  // 累計差：12か月で24,000、24か月で12,000。一時費用4,000以上を保つ
  assert.equal(r.paybackStatus, "within");
  assert.equal(r.paybackMonth, 2);
  close(r.diff, 12000 - 4000);
});

test("期間を変える：12か月でA → 差 36,000-10,000 = 26,000", () => {
  const r = tsuushinhi({ nowMonthly: 8000, newMonthly: 5000, oneTime: 10000, months: 12 });
  close(r.diff, 26000);
});

test("一時費用も特典もなく月額が安い → 回収する費用なし", () => {
  const r = tsuushinhi({ nowMonthly: 3000, newMonthly: 2000 });
  assert.equal(r.paybackStatus, "none");
  close(r.diff, 24000);
});

test("表の月：1・3・6・12・18・24、最後は期間", () => {
  assert.deepEqual(scheduleMonths(24), [1, 3, 6, 12, 18, 24]);
  assert.deepEqual(scheduleMonths(10), [1, 3, 6, 10]);
  assert.deepEqual(scheduleMonths(1), [1]);
  assert.deepEqual(scheduleMonths(12), [1, 3, 6, 12]);
});

test("入力チェック", () => {
  assert.equal(tsuushinhi({ newMonthly: 1 }).valid, false);
  assert.equal(tsuushinhi({ nowMonthly: 1 }).valid, false);
  assert.equal(tsuushinhi({ nowMonthly: -1, newMonthly: 1 }).valid, false);
  assert.equal(tsuushinhi({ nowMonthly: 1, newMonthly: 1, months: 0 }).valid, false);
  assert.equal(tsuushinhi({ nowMonthly: 1, newMonthly: 1, months: 2.5 }).valid, false);
  assert.equal(tsuushinhi({ nowMonthly: 1, newMonthly: 1, promoMonths: 3 }).valid, false);
  assert.equal(tsuushinhi({ nowMonthly: 1, newMonthly: 1, oneTime: -5 }).valid, false);
});

test("roundTo", () => assert.equal(roundTo(2583.3333, 0), 2583));

test("[verify] 特別料金の月数が期間より長く、期間外で回収：5,000→最初30か月1,000円（以後2,000円）、一時費用20,000円、期間3か月 → 5か月目", () => {
  const r = tsuushinhi({ nowMonthly: 5000, newMonthly: 2000, promoMonths: 30, promoMonthly: 1000, oneTime: 20000, bonus: 0, months: 3 });
  assert.equal(r.paybackStatus, "later");
  assert.equal(r.paybackMonth, 5);
});
