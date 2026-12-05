import test from "node:test";
import assert from "node:assert/strict";
import { ikukyuKyufu, ikukyuWageDaily, LIMITS } from "../src/tools/ikukyu-kyufu/calc.js";

// 根拠：厚生労働省リーフレット「育児休業等給付の内容と支給申請手続」2026年8月1日改訂版（P16：上限16,540円・下限3,203円、
//   30日の上限332,454円／248,100円、下限64,380円／48,045円、支援給付金28日の上限60,205円・下限11,658円）。

test("上限・下限（公式リーフレット）", () => {
  assert.equal(LIMITS.wageMax, 16540);
  assert.equal(LIMITS.wageMin, 3203);
});

test("本文の例：月30万円・365日・支援あり → 2,167,400円", () => {
  const r = ikukyuKyufu({ monthly: 300000, days: 365, support: true });
  assert.equal(r.wageDaily, 10000);
  assert.equal(r.unit67, 201000);
  assert.equal(r.unit50, 150000);
  assert.equal(r.amount67, 1206000); // 10000×180×0.67
  assert.equal(r.amount50, 925000); // 10000×185×0.5
  assert.equal(r.supportAmount, 36400); // 10000×28×0.13
  assert.equal(r.total, 2167400);
});

test("上限：公式の332,454円／248,100円／60,205円", () => {
  const r = ikukyuKyufu({ monthly: 600000, days: 365, support: true });
  assert.equal(r.clamp, "max");
  assert.equal(r.wageDaily, 16540);
  assert.equal(r.unit67, 332454);
  assert.equal(r.unit50, 248100);
  assert.equal(r.supportAmount, 60205); // 60,205.6 → 切り捨て（公式も60,205）
});

test("下限：公式の64,380円／48,045円／11,658円", () => {
  const r = ikukyuKyufu({ monthly: 50000, days: 365, support: true });
  assert.equal(r.clamp, "min");
  assert.equal(r.wageDaily, 3203);
  assert.equal(r.unit67, 64380);
  assert.equal(r.unit50, 48045);
  assert.equal(r.supportAmount, 11658);
});

test("180日／181日の境界（67%→50%）", () => {
  const a = ikukyuKyufu({ monthly: 300000, days: 180 });
  assert.equal(a.total, 1206000);
  assert.equal(a.afterDays, 0);
  const b = ikukyuKyufu({ monthly: 300000, days: 181 });
  assert.equal(b.total, 1206000 + 5000); // 181日目だけ 10000×0.5
  assert.equal(b.afterDays, 1);
});

test("支援給付金：日数は28日が上限、休業日数を超えない、チェックなしは0", () => {
  assert.equal(ikukyuKyufu({ monthly: 300000, days: 100, support: true, supportDays: 40 }).supportDays, 28);
  assert.equal(ikukyuKyufu({ monthly: 300000, days: 10, support: true }).supportAmount, 13000); // 10000×10×0.13
  assert.equal(ikukyuKyufu({ monthly: 300000, days: 100, support: false }).supportAmount, 0);
});

test("端数：賃金日額は切り捨て、月額も切り捨て", () => {
  const r = ikukyuKyufu({ monthly: 250000, days: 30 }); // 1,500,000/180=8333.33→8333
  assert.equal(r.wageDaily, 8333);
  assert.equal(r.unit67, 167493); // 8333×30×0.67=167,493.3
  assert.equal(ikukyuWageDaily(1800179).raw, 10000);
});

test("手取り比較・不正入力", () => {
  const r = ikukyuKyufu({ monthly: 300000, days: 365, netMonthly: 240000 });
  assert.ok(Math.abs(r.ratioToNet - 201000 / 240000) < 1e-12);
  assert.equal(ikukyuKyufu({ monthly: 0, days: 30 }).valid, false);
  assert.equal(ikukyuKyufu({ monthly: 300000, days: 0 }).valid, false);
  assert.equal(ikukyuKyufu({ monthly: 300000, days: 1101 }).valid, false);
});
