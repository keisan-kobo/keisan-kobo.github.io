// 子どもの教育費の目安（進路パターン別）。純粋関数（DOM・外部通信なし）。
//
// 幼稚園〜高校：文部科学省「令和5年度子供の学習費調査」結果の概要 表1（令和8年1月16日差替の訂正後の数値）。
//   各学校種の「学習費総額」の年額（調査の平均）。
// 国立大学：国立大学等の授業料その他の費用に関する省令 第2条の表（大学の学部）の標準額。
// 私立大学：文部科学省「私立大学等の令和7年度入学者に係る学生納付金等調査結果」資料1・別表（初年度学生納付金等の平均額、総計）。
// 数値はいずれも平均や標準額で、家庭・大学によって大きく異なる目安。

export const SURVEY_NAME = "令和5年度子供の学習費調査（令和8年1月16日訂正後）";

// 年額（円）。school=学校教育費、lunch=学校給食費（高校は調査項目なし=0）、outside=学校外活動費
export const STAGES = {
  kindergarten: {
    label: "幼稚園",
    startAge: 3,
    years: 3,
    public: { total: 184646, school: 69362, lunch: 15235, outside: 100049 },
    private: { total: 347338, school: 154062, lunch: 35741, outside: 157535 },
  },
  elementary: {
    label: "小学校",
    startAge: 6,
    years: 6,
    public: { total: 366599, school: 74336, lunch: 35774, outside: 256489 },
    private: { total: 1741516, school: 978271, lunch: 53578, outside: 709667 },
  },
  junior: {
    label: "中学校",
    startAge: 12,
    years: 3,
    public: { total: 542450, school: 150761, lunch: 35671, outside: 356018 },
    private: { total: 1560359, school: 1128061, lunch: 9317, outside: 422981 },
  },
  high: {
    label: "高校（全日制）",
    startAge: 15,
    years: 3,
    public: { total: 596954, school: 351523, lunch: 0, outside: 245431 },
    private: { total: 1179261, school: 832650, lunch: 0, outside: 346611 },
  },
};
export const STAGE_ORDER = ["kindergarten", "elementary", "junior", "high"];

export const UNIVERSITY = {
  startAge: 18,
  defaultYears: 4,
  national: { tuition: 535800, entrance: 282000 }, // 授業料の年額・入学料（標準額）
  // 私立大学（学部）初年度学生納付金等の平均額（定員1人当たり、昼間部）。total は授業料・入学料・施設設備費・実験実習料・その他の総計。
  private: {
    all: { label: "全体の平均", tuition: 968069, entrance: 240365, facility: 172550, total: 1507647 },
    bunka: { label: "文科系", tuition: 850392, entrance: 219951, facility: 141892, total: 1300561 },
    rika: { label: "理科系", tuition: 1195313, entrance: 245362, facility: 161378, total: 1716714 },
    ika: { label: "医歯系", tuition: 2825359, entrance: 1088248, facility: 865535, total: 6210481 },
    other: { label: "その他（家政・芸術・体育・保健）", tuition: 990190, entrance: 247208, facility: 235657, total: 1650776 },
  },
};

const MAX_YEN = 1e9;
const blank = (v) => v === undefined || v === null || v === "" || (typeof v === "number" && Number.isNaN(v));
const NG = (reason) => ({ valid: false, reason });
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

/** 子どもの年齢から、その段階を終えた年数（0〜years）。年齢は今年度の4月1日時点の満年齢。 */
export function elapsedYears(age, startAge, years) {
  return clamp(age - startAge, 0, years);
}

/**
 * input:
 *  age: 今年度の4月1日時点の満年齢（整数。空欄なら「これから必要な額」は出さない）
 *  kindergarten: "public"|"private"|"none"
 *  elementary / junior / high: "public"|"private"
 *  university: {
 *    mode: "none"|"national"|"private"|"custom",
 *    category: "all"|"bunka"|"rika"|"ika"|"other"（mode=private）
 *    years: 在学年数（1〜8、既定4）
 *    firstYear: 初年度の費用（mode=custom。入学料などを含む）
 *    laterYearly: 2年目以降の年額（mode=custom は必須の入力。private は空欄なら 初年度総計−入学料 の目安）
 *  }
 *  livingMonthly: 大学の生活費・仕送りの月額（円。空欄は0）
 */
export function calcMokuyasu(input = {}) {
  const age = blank(input.age) ? null : Number(input.age);
  if (age !== null && (!Number.isInteger(age) || age < 0 || age > 30)) return NG("年齢は0〜30の整数で入れてください。");

  const items = [];
  const choices = {
    kindergarten: input.kindergarten ?? "none",
    elementary: input.elementary ?? "public",
    junior: input.junior ?? "public",
    high: input.high ?? "public",
  };
  for (const key of STAGE_ORDER) {
    const st = STAGES[key];
    const c = choices[key];
    if (c === "none") continue;
    if (c !== "public" && c !== "private") return NG(`${st.label}の選択が正しくありません。`);
    const v = st[c];
    const elapsed = age === null ? 0 : elapsedYears(age, st.startAge, st.years);
    const remainingYears = st.years - elapsed;
    items.push({
      key,
      label: st.label,
      choice: c,
      choiceLabel: c === "public" ? "公立" : "私立",
      annual: v.total,
      years: st.years,
      subtotal: v.total * st.years,
      school: v.school * st.years,
      lunch: v.lunch * st.years,
      outside: v.outside * st.years,
      remainingYears,
      remaining: v.total * remainingYears,
    });
  }

  // 大学
  const u = input.university ?? { mode: "none" };
  const mode = u.mode ?? "none";
  let univ = null;
  let living = null;
  if (mode !== "none") {
    const years = blank(u.years) ? UNIVERSITY.defaultYears : Number(u.years);
    if (!Number.isInteger(years) || years < 1 || years > 8) return NG("大学の在学年数は1〜8の整数で入れてください。");
    let first;
    let later;
    let label;
    let estimated = false;
    if (mode === "national") {
      first = UNIVERSITY.national.tuition + UNIVERSITY.national.entrance;
      later = UNIVERSITY.national.tuition;
      label = "国立大学（標準額：授業料＋入学料）";
    } else if (mode === "private") {
      const cat = UNIVERSITY.private[u.category ?? "all"];
      if (!cat) return NG("私立大学の学部の系統が正しくありません。");
      first = cat.total;
      label = `私立大学（${cat.label}・初年度納付金の平均）`;
      if (blank(u.laterYearly)) {
        later = cat.total - cat.entrance;
        estimated = true;
      } else {
        later = Number(u.laterYearly);
      }
    } else if (mode === "custom") {
      if (blank(u.firstYear)) return NG("大学の初年度の費用を入れてください。");
      first = Number(u.firstYear);
      if (blank(u.laterYearly)) return NG("大学の2年目以降の年額を入れてください。");
      later = Number(u.laterYearly);
      label = "大学（自分で入力）";
    } else {
      return NG("大学の選択が正しくありません。");
    }
    for (const x of [first, later]) {
      if (!Number.isFinite(x) || x < 0 || x > MAX_YEN) return NG("大学の費用は0以上の数で入れてください。");
    }
    first = Math.round(first);
    later = Math.round(later);
    const elapsed = age === null ? 0 : elapsedYears(age, UNIVERSITY.startAge, years);
    const remainingYears = years - elapsed;
    const subtotal = first + later * (years - 1);
    const remaining = elapsed === 0 ? subtotal : later * remainingYears;
    univ = { key: "university", label, mode, years, first, later, estimated, subtotal, remainingYears, remaining };

    const lm = blank(input.livingMonthly) ? 0 : Number(input.livingMonthly);
    if (!Number.isFinite(lm) || lm < 0 || lm > 10000000) return NG("生活費・仕送りの月額は0以上の数で入れてください。");
    const m = Math.round(lm);
    living = { monthly: m, subtotal: m * 12 * years, remaining: m * 12 * remainingYears };
  }
  // 大学に進まない選択のときは、生活費・仕送りは数えない。

  if (items.length === 0 && !univ) return NG("進路を1つ以上選んでください。");

  const schoolTotal = items.reduce((s, i) => s + i.subtotal, 0);
  const schoolRemaining = items.reduce((s, i) => s + i.remaining, 0);
  const univTotal = univ ? univ.subtotal : 0;
  const univRemaining = univ ? univ.remaining : 0;
  const livingTotal = living ? living.subtotal : 0;
  const livingRemaining = living ? living.remaining : 0;
  return {
    valid: true,
    age,
    items,
    univ,
    living,
    schoolTotal,
    univTotal,
    livingTotal,
    total: schoolTotal + univTotal + livingTotal,
    remaining: schoolRemaining + univRemaining + livingRemaining,
    hasAge: age !== null,
  };
}
