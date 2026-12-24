import test from "node:test";
import assert from "node:assert/strict";
import { calcMokuyasu, STAGES, STAGE_ORDER, UNIVERSITY, elapsedYears } from "../src/tools/kyouikuhi-mokuyasu/calc.js";

test("公表表1：公立・私立とも 学校教育費＋給食費＋学校外活動費 ＝ 学習費総額", () => {
  for (const k of STAGE_ORDER) {
    for (const t of ["public", "private"]) {
      const s = STAGES[k][t];
      assert.equal(s.school + s.lunch + s.outside, s.total, `${k} ${t}`);
    }
  }
});

test("公表値そのもの（令和7年度・12/23公表）", () => {
  assert.equal(STAGES.kindergarten.public.total, 189323);
  assert.equal(STAGES.kindergarten.private.total, 398051);
  assert.equal(STAGES.elementary.public.total, 385555);
  assert.equal(STAGES.elementary.private.total, 2039850);
  assert.equal(STAGES.junior.public.total, 564208);
  assert.equal(STAGES.junior.private.total, 1814210);
  assert.equal(STAGES.high.public.total, 596459);
  assert.equal(STAGES.high.private.total, 1209430);
});

test("手計算：幼稚園なし・小中高すべて公立 → 385,555×6＋564,208×3＋596,459×3", () => {
  const r = calcMokuyasu({ kindergarten: "none", elementary: "public", junior: "public", high: "public", university: { mode: "none" } });
  assert.equal(r.valid, true);
  assert.equal(r.schoolTotal, 2313330 + 1692624 + 1789377); // 5,795,331
  assert.equal(r.schoolTotal, 5795331);
  assert.equal(r.total, 5795331);
  assert.equal(r.hasAge, false);
});

test("手計算：全部私立（幼稚園〜高校）", () => {
  const r = calcMokuyasu({ kindergarten: "private", elementary: "private", junior: "private", high: "private", university: { mode: "none" } });
  // 398,051×3 + 2,039,850×6 + 1,814,210×3 + 1,209,430×3
  assert.equal(r.schoolTotal, 1194153 + 12239100 + 5442630 + 3628290);
  assert.equal(r.schoolTotal, 22504173);
});

test("国立大学：入学料282,000＋授業料535,800×4 ＝ 2,425,200", () => {
  const r = calcMokuyasu({ kindergarten: "none", elementary: "public", junior: "public", high: "public", university: { mode: "national" } });
  assert.equal(r.univ.subtotal, 282000 + 535800 * 4);
  assert.equal(r.univ.subtotal, 2425200);
  assert.equal(r.univ.first, 817800);
  assert.equal(r.univ.later, 535800);
});

test("国立大学・6年：282,000＋535,800×6", () => {
  const r = calcMokuyasu({ university: { mode: "national", years: 6 }, kindergarten: "none" });
  assert.equal(r.univ.subtotal, 282000 + 535800 * 6);
});

test("私立大学（全体の平均）：2年目以降は 総計−入学料 の目安", () => {
  const r = calcMokuyasu({ kindergarten: "none", university: { mode: "private", category: "all" } });
  assert.equal(r.univ.first, 1507647);
  assert.equal(r.univ.later, 1507647 - 240365); // 1,267,282
  assert.equal(r.univ.estimated, true);
  assert.equal(r.univ.subtotal, 1507647 + 1267282 * 3);
});

test("私立大学：2年目以降を入力した場合は目安ではない", () => {
  const r = calcMokuyasu({ kindergarten: "none", university: { mode: "private", category: "bunka", laterYearly: 1100000 } });
  assert.equal(r.univ.estimated, false);
  assert.equal(r.univ.subtotal, 1300561 + 1100000 * 3);
});

test("自分で入力：初年度と2年目以降が必須", () => {
  assert.equal(calcMokuyasu({ university: { mode: "custom", laterYearly: 1 } }).valid, false);
  assert.equal(calcMokuyasu({ university: { mode: "custom", firstYear: 1 } }).valid, false);
  const r = calcMokuyasu({ kindergarten: "none", university: { mode: "custom", firstYear: 1000000, laterYearly: 600000, years: 4 } });
  assert.equal(r.univ.subtotal, 1000000 + 600000 * 3);
});

test("生活費・仕送り：月額×12×在学年数", () => {
  const r = calcMokuyasu({ kindergarten: "none", university: { mode: "national" }, livingMonthly: 80000 });
  assert.equal(r.living.subtotal, 80000 * 12 * 4);
  assert.equal(r.total, r.schoolTotal + r.univTotal + 3840000);
});

test("大学に進まないときは生活費を数えない", () => {
  const r = calcMokuyasu({ kindergarten: "none", university: { mode: "none" }, livingMonthly: 80000 });
  assert.equal(r.living, null);
  assert.equal(r.livingTotal, 0);
});

test("年齢の数え方：4月1日時点の満年齢。年少3・小1=6・中1=12・高1=15・大1=18", () => {
  assert.equal(elapsedYears(3, 3, 3), 0);
  assert.equal(elapsedYears(6, 6, 6), 0);
  assert.equal(elapsedYears(12, 12, 3), 0);
  assert.equal(elapsedYears(15, 15, 3), 0);
  assert.equal(elapsedYears(18, 18, 4), 0);
  assert.equal(elapsedYears(2, 3, 3), 0); // 入園前
  assert.equal(elapsedYears(30, 3, 3), 3); // 終了後
});

test("これから必要な額：4歳（年中）、幼稚園私立・小中高公立", () => {
  const r = calcMokuyasu({ age: 4, kindergarten: "private", elementary: "public", junior: "public", high: "public", university: { mode: "none" } });
  const k = r.items.find((i) => i.key === "kindergarten");
  assert.equal(k.remainingYears, 2); // 年中・年長
  assert.equal(k.remaining, 398051 * 2);
  assert.equal(r.remaining, 398051 * 2 + 5795331);
  assert.equal(r.total, 398051 * 3 + 5795331);
});

test("これから必要な額：12歳（中1）は小学校分が0、中3年・高3年が残る", () => {
  const r = calcMokuyasu({ age: 12, kindergarten: "none", elementary: "public", junior: "public", high: "public", university: { mode: "none" } });
  assert.equal(r.items.find((i) => i.key === "elementary").remaining, 0);
  assert.equal(r.remaining, 1692624 + 1789377);
});

test("これから必要な額：16歳（高2）は高校の残り2年", () => {
  const r = calcMokuyasu({ age: 16, kindergarten: "none", elementary: "public", junior: "public", high: "public", university: { mode: "national" } });
  assert.equal(r.items.find((i) => i.key === "high").remainingYears, 2);
  assert.equal(r.remaining, 596459 * 2 + 2425200);
});

test("これから必要な額：大学1年（18歳）は入学料を含む全額、2年目（19歳）は入学料を除く", () => {
  const a = calcMokuyasu({ age: 18, kindergarten: "none", elementary: "public", junior: "public", high: "public", university: { mode: "national" } });
  assert.equal(a.univ.remaining, 2425200);
  const b = calcMokuyasu({ age: 19, kindergarten: "none", elementary: "public", junior: "public", high: "public", university: { mode: "national" }, livingMonthly: 50000 });
  assert.equal(b.univ.remaining, 535800 * 3);
  assert.equal(b.living.remaining, 50000 * 12 * 3);
  assert.equal(b.remaining, 535800 * 3 + 600000 * 3);
});

test("年齢が大学を終えたあとなら、これから必要な額は0", () => {
  const r = calcMokuyasu({ age: 25, kindergarten: "none", university: { mode: "national" } });
  assert.equal(r.remaining, 0);
});

test("年齢が0〜2歳なら全期間が残る", () => {
  const r = calcMokuyasu({ age: 0, kindergarten: "private", university: { mode: "national" } });
  assert.equal(r.remaining, r.total);
});

test("異常値", () => {
  assert.equal(calcMokuyasu({ age: -1 }).valid, false);
  assert.equal(calcMokuyasu({ age: 4.5 }).valid, false);
  assert.equal(calcMokuyasu({ kindergarten: "x" }).valid, false);
  assert.equal(calcMokuyasu({ university: { mode: "national", years: 0 } }).valid, false);
  assert.equal(calcMokuyasu({ university: { mode: "national" }, livingMonthly: -1 }).valid, false);
  assert.equal(calcMokuyasu({ university: { mode: "private", category: "zzz" } }).valid, false);
});

test("定数：国立の標準額・私立の総計", () => {
  assert.equal(UNIVERSITY.national.tuition, 535800);
  assert.equal(UNIVERSITY.national.entrance, 282000);
  assert.equal(UNIVERSITY.private.all.total, 1507647);
  assert.equal(UNIVERSITY.private.ika.total, 6210481);
});
