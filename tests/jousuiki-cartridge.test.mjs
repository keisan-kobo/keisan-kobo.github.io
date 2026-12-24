import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { cartridge, dailyLiters, todayJST } from "../src/tools/jousuiki-cartridge/calc.js";

const read = (f) => fs.readFileSync(new URL("../src/tools/jousuiki-cartridge/" + f, import.meta.url), "utf8");
const c = (total, period, unit, liter, o = {}) => cartridge({ total, period, unit, liter, ...o });

test("検算例1〜5（設計の紙。グループ社長も計算ずみ）", () => {
  for (const [args, days, rule, year] of [
    [[150, 4, "week", 5], 28, "period", 14],
    [[150, 4, "week", 10], 15, "water", 25],
    [[150, 4, "week", 5.3], 28, "both", 14],
    [[900, 3, "month", 10], 90, "water", 5],
    [[1200, 12, "month", 10], 120, "water", 4],
  ]) {
    const r = c(...args);
    assert.deepEqual([r.days, r.rule, r.yearCount], [days, rule, year], args.join());
  }
  assert.equal(c(1200, 12, "month", 10, { spare: 1 }).buy, 3);
  assert.equal(c(1200, 12, "month", 10, { spare: 9 }).buy, 0);
});

test("検算例6：ろ過流量との取りちがえは止める", () => {
  for (const t of [2, 49.9]) {
    const r = c(t, 3, "month", 10);
    assert.equal(r.valid, false);
    assert.match(r.reason, /ろ過流量/);
  }
  assert.equal(c(50, 3, "month", 10).valid, true);
});

test("期間で決まるとき、か月は月数のまま数える（12か月は年1個、6か月は2個、3か月は4個）", () => {
  for (const [m, n, days] of [[12, 1, 365], [6, 2, 182], [4, 3, 121], [3, 4, 91], [2, 6, 60], [1, 12, 30], [5, 3, 152], [24, 1, 730]]) {
    const r = c(50000, m, "month", 1);
    assert.deepEqual([r.rule, r.yearCount, r.days], ["period", n, days], `${m}か月`);
  }
});

test("箱の表示どおり（水の量の日数が 30日×月数 以上）なら、月数で数えた個数も出す", () => {
  const two = (...a) => { const r = c(...a); return [r.days, r.rule, r.yearLow, r.yearCount]; };
  assert.deepEqual(two(900, 3, "month", 10), [90, "water", 4, 5]); // 巡回の指摘の例
  assert.deepEqual(two(890, 3, "month", 10), [89, "water", 5, 5]); // 境目の外
  assert.deepEqual(two(910, 3, "month", 10), [91, "both", 4, 4]);
  assert.deepEqual(two(1200, 4, "month", 10), [120, "water", 3, 4]);
  assert.deepEqual(two(1800, 6, "month", 10), [180, "water", 2, 3]);
  assert.deepEqual(two(3600, 12, "month", 10), [360, "water", 1, 2]);
  assert.deepEqual(two(1200, 8, "month", 5), [240, "water", 2, 2]);
  assert.deepEqual(two(1200, 12, "month", 10), [120, "water", 4, 4]);
  assert.deepEqual(two(150, 4, "week", 10), [15, "water", 25, 25]);
  const s = c(900, 3, "month", 10, { spare: 4 });
  assert.deepEqual([s.buyLow, s.buy], [0, 1]);
  // 多いほうになるのは、必ず「1年の終わりの1個」だけ
  for (let m = 1; m <= 36; m++) for (let d = 1; d <= 1100; d++) {
    const r = c(d * 10, m, "month", 10);
    if (r.valid && r.yearLow < r.yearCount) assert.ok(r.yearCount - r.yearLow === 1 && r.days * r.yearLow >= 360 && r.days * r.yearLow < 365, `${m}か月 ${d}日`);
  }
  assert.ok(read("body.html").includes("90日で交換、年4〜5個"));
});

test("次の交換日：短いほうの日。か月は暦で数え、同じ日がない月は末日", () => {
  assert.equal(c(150, 4, "week", 5, { start: "2026-12-25" }).next, "2027-01-22");
  assert.equal(c(150, 4, "week", 10, { start: "2026-12-25" }).next, "2027-01-09");
  assert.equal(c(9000, 3, "month", 10, { start: "2027-01-01" }).next, "2027-04-01");
  assert.equal(c(9000, 1, "month", 10, { start: "2027-01-31" }).next, "2027-02-28");
  assert.equal(c(9000, 12, "month", 10, { start: "2028-02-29" }).next, "2029-02-28");
  assert.equal(c(9000, 100, "day", 10, { start: "2027-01-01" }).next, "2027-04-11");
  assert.equal(c(150, 4, "week", 5).next, undefined);
  assert.equal(c(150, 4, "week", 5, { start: "2027-02-30" }).valid, false);
  assert.equal(todayJST(new Date("2026-12-25T15:00:00Z")), "2026-12-26");
});

test("1日の量：ポットの回数、蛇口を流す時間から", () => {
  const pot = cartridge({ total: 330, period: 12, unit: "month", dayMode: "pot", cups: 3, capacity: 1.1 });
  assert.equal(pot.waterDays, 100); // 3×1.1 の端数で99日にならない
  assert.equal(cartridge({ total: 900, period: 3, unit: "month", dayMode: "tap", minutes: 5, flow: 2 }).waterDays, 90);
  assert.match(dailyLiters({ dayMode: "pot", cups: 3, capacity: 1100 }).reason, /mL/);
  assert.match(dailyLiters({ dayMode: "tap", minutes: 5, flow: 900 }).reason, /総ろ過水量/);
  assert.match(dailyLiters({ liter: 5000 }).reason, /mL/);
});

test("入力チェック", () => {
  const ok = { total: 900, period: 3, unit: "month", liter: 10 };
  assert.equal(cartridge(ok).valid, true);
  for (const bad of [{ total: "" }, { total: 0 }, { total: 50001 }, { period: "" }, { period: 0 }, { period: 1.5 }, { period: 37 }, { period: 157, unit: "week" }, { period: 1096, unit: "day" }, { unit: "year" }, { liter: "" }, { liter: 0 }, { liter: -5 }, { total: 100, liter: 150 }, { spare: -1 }, { spare: 1.5 }, { dayMode: "x" }])
    assert.equal(cartridge({ ...ok, ...bad }).valid, false, JSON.stringify(bad));
  assert.equal(cartridge().valid, false);
});

test("浄水器協会の表示の例と合う（総ろ過水量 ÷ 1日の量）", () => {
  // 2,500L・10L/日＝250日、1,500L・15L/日＝100日、1,000L・10L/日＝100日、ポット形 1,200L・5L/日＝240日
  for (const [t, l, d] of [[2500, 10, 250], [1500, 15, 100], [1000, 10, 100], [1200, 5, 240]]) assert.equal(c(t, 36, "month", l).waterDays, d);
});

test("早見表・冒頭・説明文・本文の例がツールの計算と一致する。初めの値は空", () => {
  const html = read("body.html");
  const rows = [...html.matchAll(/<tr data-total="(\d+)"><td>([\d,]+)L<\/td>(.*?)<\/tr>/g)];
  assert.deepEqual(rows.map((r) => r[1]), ["150", "600", "900", "1200"]);
  for (const [, t, label, rest] of rows) {
    assert.equal(label, Number(t).toLocaleString("ja-JP"));
    assert.deepEqual([...rest.matchAll(/>(\d+)日</g)].map((m) => +m[1]), [3, 5, 10, 15, 20].map((l) => c(+t, 36, "month", l).waterDays));
  }
  const a = c(150, 4, "week", 5), b = c(150, 4, "week", 10);
  const m = JSON.parse(read("meta.json"));
  assert.ok(m.lead.includes(`1日5Lで${a.days}日（年${a.yearCount}個）、1日10Lで${b.days}日（年${b.yearCount}個）`));
  assert.ok(m.description.includes(`1日5L使うなら${a.days}日、年${a.yearCount}個`));
  assert.ok(html.includes(`<strong>${a.days}日</strong>`) && html.includes(`<strong>${a.yearCount}個</strong>`) && html.includes(`${b.days}日が先に来て、年${b.yearCount}個`));
  assert.doesNotMatch(html.match(/<form[\s\S]*?<\/form>/)[0], /type="(number|date)"[^>]* value=/);
});
