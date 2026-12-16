import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { warrantyEnd, daysBetween, todayJST, calcRow, calcAll } from "../src/tools/hoshou-kigen/calc.js";

const T = "2026-12-07";

test("12か月：(a)応当日の前日／(b)応当日", () => {
  assert.deepEqual(warrantyEnd("2026-04-01", 12, "day1"), { expiry: "2027-03-31", clamped: false });
  assert.deepEqual(warrantyEnd("2026-04-01", 12, "same"), { expiry: "2027-04-01", clamped: false });
  assert.equal(warrantyEnd("2026-04-01", 12).expiry, "2027-03-31"); // 初期値は day1
});

test("年またぎ・月初：1/1+12か月＝12/31（a）、1/1（b）", () => {
  assert.equal(warrantyEnd("2026-01-01", 12, "day1").expiry, "2026-12-31");
  assert.equal(warrantyEnd("2026-01-01", 12, "same").expiry, "2027-01-01");
  assert.equal(warrantyEnd("2026-12-15", 1, "day1").expiry, "2027-01-14");
  assert.equal(warrantyEnd("2026-12-15", 60, "same").expiry, "2031-12-15");
});

test("応当日がない月は、どちらの方式でもその月の末日（民法143条2項ただし書）", () => {
  for (const mode of ["day1", "same"]) {
    assert.deepEqual(warrantyEnd("2026-01-31", 1, mode), { expiry: "2026-02-28", clamped: true });
    assert.deepEqual(warrantyEnd("2027-08-31", 1, mode), { expiry: "2027-09-30", clamped: true });
    assert.deepEqual(warrantyEnd("2026-05-31", 6, mode), { expiry: "2026-11-30", clamped: true });
  }
  // うるう年：2028-01-31 +1 → 2028-02-29、2028-02-29 +12 → 2029-02-28
  assert.equal(warrantyEnd("2028-01-31", 1, "same").expiry, "2028-02-29");
  assert.equal(warrantyEnd("2028-02-29", 12, "day1").expiry, "2029-02-28");
  assert.equal(warrantyEnd("2028-02-29", 12, "same").expiry, "2029-02-28");
  // 応当日がある月は末日扱いにならない：1/30 +2 → (b) 3/30、(a) 3/29
  assert.equal(warrantyEnd("2026-01-30", 2, "same").expiry, "2026-03-30");
  assert.equal(warrantyEnd("2026-01-30", 2, "day1").expiry, "2026-03-29");
});

test("不正な入力は null", () => {
  assert.equal(warrantyEnd("2026-02-30", 12), null);
  assert.equal(warrantyEnd("2026-04-01", 0), null);
  assert.equal(warrantyEnd("2026-04-01", 1.5), null);
  assert.equal(warrantyEnd("", 12), null);
});

test("残り日数：当日0、前日1、翌日−1", () => {
  assert.equal(daysBetween("2026-12-07", "2026-12-07"), 0);
  assert.equal(daysBetween("2026-12-07", "2026-12-08"), 1);
  assert.equal(daysBetween("2026-12-07", "2026-12-06"), -1);
  assert.equal(daysBetween("2026-12-07", "2027-03-31"), 114); // 24+31+28+31
  assert.ok(Number.isNaN(daysBetween("2026-12-07", "2026-02-30")));
});

test("todayJST：UTC 15:00 は日本の翌日", () => {
  assert.equal(todayJST(new Date("2026-12-06T14:59:59Z")), "2026-12-06");
  assert.equal(todayJST(new Date("2026-12-06T15:00:00Z")), "2026-12-07");
});

test("行：冷蔵庫 2026-04-01、12か月・通算60か月、今日 2026-12-07", () => {
  const r = calcRow({ name: "冷蔵庫", purchase: "2026-04-01", makerMonths: "12", extMonths: "60" }, T);
  assert.equal(r.status, "ok");
  assert.equal(r.maker.expiry, "2027-03-31");
  assert.equal(r.maker.days, 114);
  assert.equal(r.ext.expiry, "2031-03-31");
  assert.equal(r.state, "maker");
});

test("状態：メーカー切れ・延長中／全部切れ／延長なし", () => {
  const a = calcRow({ purchase: "2024-04-01", makerMonths: 12, extMonths: 60 }, T);
  assert.equal(a.maker.bucket, "expired");
  assert.equal(a.state, "ext");
  const b = calcRow({ purchase: "2020-04-01", makerMonths: 12, extMonths: 36 }, T);
  assert.equal(b.state, "expired");
  const c = calcRow({ purchase: "2026-04-01", makerMonths: 12 }, T);
  assert.equal(c.ext, null);
  assert.equal(c.state, "maker");
});

test("期限日当日は期限切れではない（0日）", () => {
  const r = calcRow({ purchase: "2025-12-08", makerMonths: 12 }, T); // (a) 2026-12-07
  assert.equal(r.maker.expiry, "2026-12-07");
  assert.equal(r.maker.days, 0);
  assert.equal(r.maker.bucket, "within30");
});

test("検証エラー", () => {
  assert.equal(calcRow({ purchase: "", makerMonths: 12, name: "x" }, T).status, "invalid");
  assert.equal(calcRow({ purchase: "2026-04-01", makerMonths: "" }, T).status, "invalid");
  assert.equal(calcRow({ purchase: "2026-04-01", makerMonths: 12, extMonths: 12 }, T).status, "invalid"); // 通算は12より長く
  assert.equal(calcRow({ purchase: "2026-04-01", makerMonths: 12, extMonths: 6 }, T).status, "invalid");
  assert.equal(calcRow({ purchase: "2026-04-01", makerMonths: -3 }, T).status, "invalid");
  assert.equal(calcRow({ purchase: "2026-04-01", makerMonths: 12.5 }, T).status, "invalid");
  assert.equal(calcRow({ purchase: "2026-04-01", makerMonths: 601 }, T).status, "invalid");
  assert.equal(calcRow({}, T).status, "skip");
});

test("全行の並び：期限内は近い順→期限切れは新しい順", () => {
  const r = calcAll(
    [
      { name: "A", purchase: "2026-04-01", makerMonths: 12, extMonths: 60 }, // 114日, 2031
      { name: "B", purchase: "2025-12-20", makerMonths: 12 }, // (a) 2026-12-19 → 12日
      { name: "C", purchase: "2024-04-01", makerMonths: 12 }, // 2025-03-31 切れ
      { name: "D", purchase: "2025-04-01", makerMonths: 12 }, // 2026-03-31 切れ（C より新しい）
      { name: "E", purchase: "2026-02-30", makerMonths: 12 }, // 不正
      {},
    ],
    T
  );
  assert.deepEqual(r.entries.map((e) => `${e.name}:${e.kind}`), ["B:maker", "A:maker", "A:ext", "D:maker", "C:maker"]);
  assert.equal(r.invalidCount, 1);
  assert.equal(r.activeCount, 3);
  assert.equal(r.expiredCount, 2);
});

test("早見表（本文）：2026-04-01 購入の6か月・1年・3年・5年が calc と一致", () => {
  const html = readFileSync(new URL("../src/tools/hoshou-kigen/body.html", import.meta.url), "utf8");
  const table = html.match(/<table id="hayami-table">[\s\S]*?<\/table>/)[0];
  const rows = [...table.matchAll(/<tr><td>.*?（?(\d+)か月）?<\/td><td>(.*?)<\/td><td>(.*?)<\/td><\/tr>/g)];
  const jp = (s) => s.split("-").map(Number).reduce((a, v, i) => a + v + "年月日"[i], "");
  assert.deepEqual(rows.map((r) => Number(r[1])), [6, 12, 36, 60]);
  for (const r of rows) {
    assert.equal(r[2], jp(warrantyEnd("2026-04-01", Number(r[1]), "day1").expiry));
    assert.equal(r[3], jp(warrantyEnd("2026-04-01", Number(r[1]), "same").expiry));
  }
  assert.deepEqual([rows[1][2], rows[1][3]], ["2027年3月31日", "2027年4月1日"]); // 手計算
});
