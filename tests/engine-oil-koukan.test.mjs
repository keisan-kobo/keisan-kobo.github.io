import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { nextOil, addMonths, parseISO, toISO, monthsUntil } from "../src/tools/engine-oil-koukan/calc.js";

const D = parseISO;
const run = (o) => nextOil({ last: D("2026-10-01"), lastKm: 50000, perMonth: 1000, km: 15000, months: 12, nowKm: null, today: D("2026-12-24"), ...o });

test("手計算3例：期間が先／距離が先／シビア", () => {
  const a = run({});
  assert.equal(a.by, "date"); assert.equal(toISO(a.next), "2027-10-01"); assert.equal(toISO(a.kmDate), "2028-01-01");
  assert.ok(Math.abs(a.odo - 62000) < 20); assert.equal(a.status, "later");
  const b = run({ lastKm: 80000, perMonth: 2000, km: 10000 });
  assert.equal(b.by, "km"); assert.equal(toISO(b.next), "2027-03-01"); assert.equal(b.dueKm, 90000); assert.equal(b.odo, 90000);
  const c = run({ lastKm: 30000, perMonth: 500, km: 7500, months: 6 });
  assert.equal(toISO(c.next), "2027-04-01"); assert.ok(Math.abs(c.odo - 33000) < 20);
});

test("今の走行距離を入れると今日から数える", () => {
  const r = run({ nowKm: 59000, perMonth: 1000 }); // あと6,000km＝6か月
  assert.equal(r.leftKm, 6000); assert.equal(toISO(r.kmDate), "2027-06-24"); assert.equal(r.by, "km");
  assert.equal(run({ nowKm: 65000 }).status, "now"); assert.equal(run({ nowKm: 65000 }).reached, true);
  assert.equal(run({ nowKm: 64999 }).reached, false);
});

test("過ぎている：期限の当日は now、見込みの距離だけなら maybe", () => {
  assert.equal(run({ today: D("2027-10-01") }).status, "now");
  assert.equal(run({ today: D("2027-09-30") }).status, "later");
  assert.equal(run({ perMonth: 10000 }).status, "maybe"); // 1.5か月で届く計算
});

test("同じ日になるとき・片方だけ・0km", () => {
  assert.equal(run({ perMonth: 1250 }).by, "both");
  assert.equal(run({ months: null }).by, "km");
  assert.equal(run({ km: null }).by, "date");
  assert.equal(run({ perMonth: 0 }).by, "date");
  assert.equal(run({ months: null, perMonth: 0 }).valid, false);
  assert.equal(run({ months: null, km: null }).valid, false);
  assert.equal(run({ months: null, perMonth: 0.001 }).valid, false);
});

test("月の足し算：末日・小数・うるう年・引き算", () => {
  assert.equal(toISO(addMonths(D("2026-08-31"), 6)), "2027-02-28");
  assert.equal(toISO(addMonths(D("2027-08-31"), 6)), "2028-02-29");
  assert.equal(toISO(addMonths(D("2026-10-01"), 7.5)), "2027-05-16");
  assert.equal(toISO(addMonths(D("2026-01-01"), -3)), "2025-10-01");
});

test("おかしな値", () => {
  for (const o of [{ last: null }, { last: D("2026-12-25") }, { lastKm: NaN }, { lastKm: -1 }, { perMonth: NaN }, { perMonth: -1 }, { km: 0 }, { km: NaN }, { months: 1.5 }, { months: NaN }, { nowKm: 49999 }, { nowKm: NaN }]) assert.equal(run(o).valid, false, JSON.stringify(o));
  assert.equal(D("2026-02-30"), null);
});

test("早見表・冒頭が計算と同じ", () => {
  const read = (f) => readFileSync(new URL("../src/tools/engine-oil-koukan/" + f, import.meta.url), "utf8");
  const body = read("body.html"), meta = JSON.parse(read("meta.json"));
  const rows = [...body.matchAll(/<tr><td>([\d,]+)km・(\d+)か月<\/td>(.*)<\/tr>/g)];
  assert.equal(rows.length, 5);
  for (const [, k, m, rest] of rows) {
    const km = Number(k.replace(",", ""));
    const cells = [...rest.matchAll(/<td class="num">(<strong>)?約?([\d.]+)か月/g)];
    [500, 1000, 1500, 2000].forEach((x, i) => {
      assert.equal(Number(cells[i][2]), Math.round(monthsUntil(km, +m, x) * 10) / 10);
      assert.equal(!!cells[i][1], km / x < +m);
    });
  }
  assert.equal(15000 / 12, 1250); assert.equal(monthsUntil(15000, 12, 2000), 7.5);
  assert.match(meta.lead, /月1,250km.*7か月半/);
});

test("点検の指摘：残りわずか・見込みの上限・片方だけ・当日", () => {
  const a = run({ nowKm: 64990 });
  assert.equal(a.status, "maybe"); assert.equal(a.leftKm, 10); assert.equal(a.reached, false);
  const b = nextOil({ last: D("2027-08-07"), lastKm: 50000, perMonth: 833, km: 5000, months: 6, nowKm: 50000, today: D("2027-08-08") });
  assert.equal(b.by, "date"); assert.equal(b.odo, 55000);
  assert.equal(run({ km: null }).only, "date"); assert.equal(run({ months: null }).only, "km"); assert.equal(run({}).only, null);
  assert.equal(run({ km: null }).odo > 61000, true);
  assert.equal(run({ today: D("2027-10-01") }).dueToday, true); assert.equal(run({ today: D("2027-10-02") }).dueToday, false);
  assert.equal(run({ months: null, perMonth: 0, nowKm: 65000 }).status, "now");
  assert.equal(run({ months: null, perMonth: 0, nowKm: 64000 }).valid, false);
});
