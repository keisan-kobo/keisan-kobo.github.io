import test from "node:test";
import assert from "node:assert/strict";
import { warekiOf, warekiOfYear, fromWareki, eto, manAge, cohortYear, gradeAt, schoolYears, calcNenrei, ageTable, isValidDate } from "../src/tools/nenrei-hayami/calc.js";

const T = (y, m, d) => ({ y, m, d });
const calc = (b, t) => calcNenrei({ birth: b, today: t });

test("手計算1：1990-04-02生まれ、基準2026-12-06 → 満36、数え37、庚午、学校卒業後", () => {
  const r = calc(T(1990, 4, 2), T(2026, 12, 6));
  assert.equal(r.manAge, 36);
  assert.equal(r.kazoe, 37);
  assert.equal(r.eto.kanshi, "庚午");
  assert.equal(r.eto.animal, "うま");
  assert.equal(r.cohortYear, 1990);
  assert.equal(r.cohortRange, "1990年4月2日〜1991年4月1日生まれ");
  assert.match(r.grade, /^学校卒業後/);
  assert.equal(r.wareki, "平成2年");
  assert.deepEqual([r.nextBirthday.y, r.nextBirthday.m, r.nextBirthday.d, r.nextBirthday.age], [2027, 4, 2, 37]);
});

test("手計算2：誕生日当日に加齢。2000-04-01生まれは 2024-03-31=23、2024-04-01=24", () => {
  assert.equal(manAge(T(2000, 4, 1), T(2024, 3, 31)), 23);
  assert.equal(manAge(T(2000, 4, 1), T(2024, 4, 1)), 24);
  assert.equal(manAge(T(2000, 12, 31), T(2001, 12, 30)), 0);
  assert.equal(manAge(T(2000, 12, 31), T(2001, 12, 31)), 1);
  assert.equal(manAge(T(2026, 12, 6), T(2026, 12, 6)), 0); // 生まれた日 = 0歳
});

test("手計算3：学年の区切り。4/1生まれは前年度グループ、4/2生まれは当年度。本文の例（2006年入学・2022年卒業・2007年入学）", () => {
  assert.equal(cohortYear(T(2000, 4, 1)), 1999);
  assert.equal(cohortYear(T(2000, 4, 2)), 2000);
  assert.equal(cohortYear(T(2000, 1, 1)), 1999);
  assert.equal(cohortYear(T(2000, 12, 31)), 2000);
  const s = schoolYears(1999);
  assert.deepEqual([s[0].year, s[0].month], [2006, 4]);
  assert.deepEqual([s[7].year, s[7].month], [2022, 3]);
  assert.deepEqual(s.map((x) => x.year), [2006, 2012, 2012, 2015, 2015, 2018, 2018, 2022]);
  assert.equal(schoolYears(2000)[0].year, 2007);
});

test("手計算4：学年の年度境界。2019-04-02生まれ(c=2019)は 2026-04-01から小1、2026-03-31は未就学", () => {
  assert.equal(gradeAt(2019, T(2026, 3, 31)), "未就学（小学校入学まであと1年度）");
  assert.equal(gradeAt(2019, T(2026, 4, 1)), "小学1年生");
  assert.equal(gradeAt(2019, T(2032, 3, 31)), "小学6年生");
  assert.equal(gradeAt(2019, T(2032, 4, 1)), "中学1年生");
  assert.equal(gradeAt(2019, T(2035, 4, 1)), "高校1年生");
  assert.equal(gradeAt(2019, T(2038, 4, 1)), "大学1年生（4年制・現役の場合）");
  assert.match(gradeAt(2019, T(2042, 4, 1)), /^学校卒業後/);
  // 2020-04-01生まれは 2019-04-02生まれと同じ学年
  assert.equal(calc(T(2020, 4, 1), T(2026, 4, 1)).grade, "小学1年生");
  assert.equal(calc(T(2020, 4, 2), T(2026, 4, 1)).grade, "未就学（小学校入学まであと1年度）");
});

test("手計算5：2月29日生まれ（民法143条2項但書：平年は2月末日に満了＝3月1日に加齢）", () => {
  const b = T(2000, 2, 29);
  assert.equal(manAge(b, T(2023, 2, 28)), 22);
  assert.equal(manAge(b, T(2023, 3, 1)), 23);
  assert.equal(manAge(b, T(2024, 2, 28)), 23); // うるう年は2/29が誕生日
  assert.equal(manAge(b, T(2024, 2, 29)), 24);
  const r = calc(b, T(2023, 2, 28));
  assert.deepEqual([r.nextBirthday.y, r.nextBirthday.m, r.nextBirthday.d, r.nextBirthday.age], [2023, 3, 1, 23]);
  assert.equal(r.feb29, true);
  assert.equal(r.cohortYear, 1999); // 2月生まれ＝早生まれ
});

test("手計算6：数え年。2000-12-31生まれは 2001-01-01で満0・数え2。誕生日前+2／後+1", () => {
  const r = calc(T(2000, 12, 31), T(2001, 1, 1));
  assert.equal(r.manAge, 0);
  assert.equal(r.kazoe, 2);
  const a = calc(T(1990, 6, 15), T(2026, 6, 14)); // 前
  const c = calc(T(1990, 6, 15), T(2026, 6, 15)); // 当日
  assert.equal(a.kazoe - a.manAge, 2);
  assert.equal(c.kazoe - c.manAge, 1);
  assert.equal(calc(T(2026, 12, 6), T(2026, 12, 6)).kazoe, 1);
});

test("手計算7：干支（暦年。1984=甲子、2024=甲辰、1900=庚子、2026=丙午、1868=戊辰）", () => {
  assert.equal(eto(1984).kanshi, "甲子");
  assert.equal(eto(1984).animal, "ねずみ");
  assert.equal(eto(2024).kanshi, "甲辰");
  assert.equal(eto(2024).animal, "たつ");
  assert.equal(eto(1900).kanshi, "庚子");
  assert.equal(eto(2026).kanshi, "丙午");
  assert.equal(eto(1868).kanshi, "戊辰");
  assert.equal(eto(1984 + 60).kanshi, "甲子");
});

test("手計算8：和暦の改元日境界", () => {
  const cases = [
    [[1868, 9, 7], ""], [[1868, 9, 8], "明治元年"],
    [[1912, 7, 29], "明治45年"], [[1912, 7, 30], "大正元年"],
    [[1926, 12, 24], "大正15年"], [[1926, 12, 25], "昭和元年"],
    [[1989, 1, 7], "昭和64年"], [[1989, 1, 8], "平成元年"],
    [[2019, 4, 30], "平成31年"], [[2019, 5, 1], "令和元年"],
    [[2026, 12, 6], "令和8年"],
  ];
  for (const [d, w] of cases) assert.equal(warekiOf(...d), w, d.join("-"));
  assert.equal(warekiOfYear(1989), "昭和64年・平成元年");
  assert.equal(warekiOfYear(2019), "平成31年・令和元年");
  assert.equal(warekiOfYear(1912), "明治45年・大正元年");
  assert.equal(warekiOfYear(1926), "大正15年・昭和元年");
  assert.equal(warekiOfYear(1868), "明治元年");
  assert.equal(warekiOfYear(2006), "平成18年");
});

test("手計算9：和暦入力の改元日前後と最大年", () => {
  assert.equal(fromWareki("昭和", 64, 1, 7).valid, true);
  assert.equal(fromWareki("昭和", 64, 1, 8).valid, false);
  assert.equal(fromWareki("平成", 1, 1, 7).valid, false);
  assert.equal(fromWareki("平成", 1, 1, 8).valid, true);
  assert.equal(fromWareki("平成", 31, 5, 1).valid, false);
  assert.equal(fromWareki("令和", 1, 4, 30).valid, false);
  const r = fromWareki("令和", 8, 12, 6);
  assert.deepEqual([r.y, r.m, r.d], [2026, 12, 6]);
  assert.equal(fromWareki("昭和", 65, 1, 1).valid, false);
  assert.equal(fromWareki("明治", 45, 7, 30).valid, false);
  assert.equal(fromWareki("明治", 45, 7, 29).valid, true);
  assert.equal(fromWareki("大正", 0, 1, 1).valid, false);
});

test("手計算10：入力エラー（基準日より後、実在しない日付、範囲外）と早見表", () => {
  assert.equal(calc(T(2026, 12, 7), T(2026, 12, 6)).valid, false);
  assert.equal(calc(T(2023, 2, 29), T(2026, 12, 6)).valid, false);
  assert.equal(calc(T(1867, 12, 31), T(2026, 12, 6)).valid, false);
  assert.equal(calc(T(NaN, 1, 1), T(2026, 12, 6)).valid, false);
  assert.equal(calc(T(1990, 1, 1), T(2026, 2, 30)).valid, false);
  assert.equal(isValidDate(1900, 2, 29), false);
  assert.equal(isValidDate(2000, 2, 29), true);
  const rows = ageTable(T(2026, 12, 6));
  assert.equal(rows.length, 100);
  assert.deepEqual([rows[0].year, rows[0].manBefore, rows[0].manAfter, rows[0].kazoe], [2026, 0, 0, 1]);
  const r90 = rows.find((r) => r.year === 1990);
  assert.deepEqual([r90.manBefore, r90.manAfter, r90.kazoe, r90.enter, r90.graduate], [35, 36, 37, 1997, 2013]);
  assert.equal(r90.eto, "庚午（午）");
  // 同日生まれ（基準日=誕生日、満年齢の年が変わる日）
  assert.equal(calc(T(1990, 12, 6), T(2026, 12, 6)).manAge, 36);
});

test("2027年の早見表（静的HTML）：計算で作るものと同じ。学年は4月2日〜翌4月1日生まれ", async () => {
  const fs = await import("node:fs");
  const m = await import("../src/tools/nenrei-hayami/calc.js");
  const html = fs.readFileSync(new URL("../src/tools/nenrei-hayami/body.html", import.meta.url), "utf8").replaceAll("\r\n", "\n");
  assert.ok(html.includes(`id="r-table">${m.ageTableHTML({ y: 2027, m: 1, d: 1 })}</div>`));
  assert.ok(html.includes(`<tbody>\n${m.gradeRowsHTML(2027)}\n</tbody>`));
  // 手計算：2027年4月に小1になるのは、2020年4月2日〜2021年4月1日生まれ（この年度に7歳）。高3は2009年4月2日〜2010年4月1日
  assert.ok(html.includes("<tr><td>小学1年生</td><td>2020年4月2日〜2021年4月1日</td><td class=\"num\">7歳</td></tr>"));
  assert.ok(html.includes("<tr><td>高校3年生</td><td>2009年4月2日〜2010年4月1日</td><td class=\"num\">18歳</td></tr>"));
  assert.ok(html.includes("<td class=\"num\">1990</td><td>平成2年</td><td class=\"num\">36→37</td><td class=\"num\">38</td>"));
  const lead = JSON.parse(fs.readFileSync(new URL("../src/tools/nenrei-hayami/meta.json", import.meta.url), "utf8")).lead;
  for (const [, y, a] of lead.matchAll(/(\d{4})年生まれ(?:の人)?は(\d+)歳/g)) assert.equal(2027 - y, Number(a));
});
