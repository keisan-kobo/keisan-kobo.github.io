import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { toWareki, yearToWareki, fromWareki, eraEnd, ERAS, yearLabelShort, parseEraYear } from "../src/tools/wareki/calc.js";

test("手計算1：改元日の境界（前日／当日）", () => {
  const cases = [
    [[1868, 9, 7], null], [[1868, 9, 8], "明治元年"],
    [[1912, 7, 29], "明治45年"], [[1912, 7, 30], "大正元年"],
    [[1926, 12, 24], "大正15年"], [[1926, 12, 25], "昭和元年"],
    [[1989, 1, 7], "昭和64年"], [[1989, 1, 8], "平成元年"],
    [[2019, 4, 30], "平成31年"], [[2019, 5, 1], "令和元年"],
  ];
  for (const [d, w] of cases) {
    const r = toWareki(...d);
    if (w === null) assert.equal(r.valid, false, d.join("-"));
    else assert.equal(r.label, w, d.join("-"));
  }
  assert.equal(toWareki(2026, 12, 6).full, "令和8年12月6日");
  assert.match(toWareki(1989, 1, 8).boundaryNote, /平成元年の初日/);
  assert.match(toWareki(1989, 1, 7).boundaryNote, /最終日/);
});

test("手計算2：各元号の最終日（表と一致）と令和は現在", () => {
  assert.deepEqual(eraEnd(0), [1912, 7, 29]);
  assert.deepEqual(eraEnd(1), [1926, 12, 24]);
  assert.deepEqual(eraEnd(2), [1989, 1, 7]);
  assert.deepEqual(eraEnd(3), [2019, 4, 30]);
  assert.equal(eraEnd(4), null);
  assert.deepEqual(ERAS.map((e) => e.start.join("-")), ["1868-9-8", "1912-7-30", "1926-12-25", "1989-1-8", "2019-5-1"]);
});

test("手計算3：年だけ入力（改元の年は2つ）。1989は昭和64（1/1〜1/7）と平成元（1/8〜12/31）", () => {
  const r = yearToWareki(1989).list;
  assert.equal(r.length, 2);
  assert.deepEqual([r[0].label, r[0].from, r[0].to], ["昭和64年", [1989, 1, 1], [1989, 1, 7]]);
  assert.deepEqual([r[1].label, r[1].from, r[1].to], ["平成元年", [1989, 1, 8], [1989, 12, 31]]);
  const r19 = yearToWareki(2019).list.map((x) => x.label);
  assert.deepEqual(r19, ["平成31年", "令和元年"]);
  assert.deepEqual(yearToWareki(1926).list.map((x) => x.label), ["大正15年", "昭和元年"]);
  assert.deepEqual(yearToWareki(1926).list[1].from, [1926, 12, 25]); // 昭和元年は7日間
  assert.deepEqual(yearToWareki(1912).list.map((x) => x.label), ["明治45年", "大正元年"]);
  assert.deepEqual(yearToWareki(1868).list.map((x) => x.label), ["明治元年"]);
  assert.deepEqual(yearToWareki(1868).list[0].from, [1868, 9, 8]);
  assert.deepEqual(yearToWareki(2026).list.map((x) => x.label), ["令和8年"]);
  assert.equal(yearToWareki(1867).valid, false);
  assert.equal(yearToWareki(2301).valid, false);
  assert.equal(yearToWareki(2026.5).valid, false);
  assert.equal(yearToWareki(NaN).valid, false);
});

test("手計算4：和暦→西暦 西暦＝元年の西暦＋年−1。令和8=2026、平成31=2019、昭和64=1989、大正15=1926、明治45=1912", () => {
  const y = (era, year) => fromWareki({ era, year }).y;
  assert.equal(y("令和", 8), 2019 + 8 - 1);
  assert.equal(y("平成", 31), 2019);
  assert.equal(y("昭和", 64), 1989);
  assert.equal(y("大正", 15), 1926);
  assert.equal(y("明治", 45), 1912);
  assert.equal(y("明治", 1), 1868);
  assert.equal(y("令和", 1), 2019);
  assert.equal(y("H", 1), 1989);
});

test("手計算5：和暦の日付つき入力。改元日前後の拒否", () => {
  assert.equal(fromWareki({ era: "昭和", year: 64, month: 1, day: 7 }).valid, true);
  const bad = fromWareki({ era: "昭和", year: 64, month: 1, day: 8 });
  assert.equal(bad.valid, false);
  assert.match(bad.reason, /平成元年1月8日/);
  assert.equal(fromWareki({ era: "平成", year: 31, month: 5, day: 1 }).valid, false);
  assert.equal(fromWareki({ era: "令和", year: 1, month: 5, day: 1 }).valid, true);
  assert.equal(fromWareki({ era: "令和", year: 1, month: 4, day: 30 }).valid, false);
  assert.equal(fromWareki({ era: "平成", year: 2, month: 2, day: 29 }).valid, false); // 1990は平年
  assert.equal(fromWareki({ era: "平成", year: 2, month: 2, day: 28 }).valid, true);
  assert.equal(fromWareki({ era: "令和", year: 6, month: 2, day: 29 }).valid, true); // 2024
  // 平成元年（年だけ）は1/8〜、昭和64（年だけ）は〜1/7
  const h1 = fromWareki({ era: "平成", year: 1 });
  assert.deepEqual([h1.from, h1.to], [[1989, 1, 8], [1989, 12, 31]]);
  const s64 = fromWareki({ era: "昭和", year: 64 });
  assert.deepEqual([s64.from, s64.to], [[1989, 1, 1], [1989, 1, 7]]);
});

test("手計算6：不正入力（0年、最大年超過、元号なし、小数）", () => {
  assert.equal(fromWareki({ era: "昭和", year: 0 }).valid, false);
  assert.equal(fromWareki({ era: "昭和", year: 65 }).valid, false);
  assert.equal(fromWareki({ era: "平成", year: 32 }).valid, false);
  assert.equal(fromWareki({ era: "大正", year: 16 }).valid, false);
  assert.equal(fromWareki({ era: "令和", year: 300 }).valid, true);
  assert.equal(fromWareki({ era: "令和", year: 301 }).valid, false);
  assert.equal(fromWareki({ era: "享保", year: 1 }).valid, false);
  assert.equal(fromWareki({ era: "令和", year: 1.5 }).valid, false);
  assert.equal(toWareki(2023, 2, 29).valid, false);
  assert.equal(toWareki(2024, 2, 29).label, "令和6年");
  assert.equal(parseEraYear("元"), 1);
  assert.equal(parseEraYear("８"), 8);
  assert.equal(parseEraYear("令和"), NaN);
  assert.equal(parseEraYear("5年"), 5);
});

test("手計算7：旧暦注意（1873-01-01より前）", () => {
  assert.equal(toWareki(1872, 12, 31).oldCalendar, true);
  assert.equal(toWareki(1873, 1, 1).oldCalendar, false);
  assert.equal(toWareki(1873, 1, 1).label, "明治6年");
});

test("手計算8：早見表（body.html 1900〜2035、全行）を独立の計算と照合", () => {
  const html = readFileSync(new URL("../src/tools/wareki/body.html", import.meta.url), "utf8");
  const rows = [...html.matchAll(/<td class="num">(\d{4})<\/td><td>([^<]+)<\/td><td class="num">(\d{4})<\/td><td>([^<]+)<\/td>/g)];
  const pairs = rows.flatMap((m) => [[+m[1], m[2]], [+m[3], m[4]]]);
  assert.equal(pairs.length, 136);
  const years = pairs.map((p) => p[0]).sort((a, b) => a - b);
  assert.deepEqual(years, Array.from({ length: 136 }, (_, i) => 1900 + i));
  // 独立計算：その年の12月31日の元号（年）。改元の年は1月1日側も併記
  const stat = (y, m, d) => {
    const k = y * 10000 + m * 100 + d;
    const eras = [["明治", 18680908], ["大正", 19120730], ["昭和", 19261225], ["平成", 19890108], ["令和", 20190501]];
    let e;
    for (const x of eras) if (k >= x[1]) e = x;
    const yr = y - Math.floor(e[1] / 10000) + 1;
    return e[0] + (yr === 1 ? "元" : yr);
  };
  for (const [y, w] of pairs) {
    const a = stat(y, 1, 1), b = stat(y, 12, 31);
    const expect = a === b ? a : `${a}／${b}`;
    assert.equal(w, expect, `${y}`);
    assert.equal(yearLabelShort(y).replace(/・/g, "／"), expect);
  }
});

test("手計算9：本文の例と FAQ の数値（令和8=2026、平成31=2019、昭和元年12/25〜31の7日）", () => {
  assert.equal(2019 + 8 - 1, 2026);
  assert.equal(fromWareki({ era: "令和", year: 8 }).y, 2026);
  assert.equal(1989 + 31 - 1, 2019);
  const y = yearToWareki(1926).list[1];
  assert.equal(y.to[2] - y.from[2] + 1, 7);
});
