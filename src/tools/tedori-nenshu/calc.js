// 会社員の年収から手取りの目安（純粋関数。ブラウザと Node の両方で使う）
// 社会保険料：協会けんぽ（令和8年度の都道府県別料率）・厚生年金18.3%（労使折半）・雇用保険（令和8年度、労働者負担0.5%）
// 所得税・住民税：../shotokuzei/calc.js の estimate を再利用する（重複実装しない）。金額はすべて円。

import { estimate } from "../shotokuzei/calc.js";

// 協会けんぽ 令和8年度の健康保険料率（%）。令和8年3月分（4月納付分）から。
export const PREF = {
  北海道: 10.28, 青森県: 9.85, 岩手県: 9.51, 宮城県: 10.1, 秋田県: 10.01, 山形県: 9.75, 福島県: 9.5,
  茨城県: 9.52, 栃木県: 9.82, 群馬県: 9.68, 埼玉県: 9.67, 千葉県: 9.73, 東京都: 9.85, 神奈川県: 9.92,
  新潟県: 9.21, 富山県: 9.59, 石川県: 9.7, 福井県: 9.71, 山梨県: 9.55, 長野県: 9.63, 岐阜県: 9.8,
  静岡県: 9.61, 愛知県: 9.93, 三重県: 9.77, 滋賀県: 9.88, 京都府: 9.89, 大阪府: 10.13, 兵庫県: 10.12,
  奈良県: 9.91, 和歌山県: 10.06, 鳥取県: 9.86, 島根県: 9.94, 岡山県: 10.05, 広島県: 9.78, 山口県: 10.15,
  徳島県: 10.24, 香川県: 10.02, 愛媛県: 9.98, 高知県: 10.05, 福岡県: 10.11, 佐賀県: 10.55, 長崎県: 10.06,
  熊本県: 10.08, 大分県: 10.08, 宮崎県: 9.77, 鹿児島県: 10.13, 沖縄県: 9.44,
};
export const CHILD_SUPPORT_RATE = 0.23; // 子ども・子育て支援金率（%、全国一律。令和8年4月分から）
export const CARE_RATE = 1.62; // 介護保険料率（%、全国一律。40〜64歳）
export const PENSION_RATE = 18.3; // 厚生年金保険料率（%。労使折半）
export const PENSION_MAX_STD = 650000; // 厚生年金の標準報酬月額の上限（32等級）
export const PENSION_BONUS_CAP = 1500000; // 標準賞与額の上限（厚生年金。1回につき）
export const HEALTH_BONUS_YEAR_CAP = 5730000; // 健康保険の標準賞与額の上限（年度＝4月〜翌年3月の累計）
export const EMPLOYMENT_RATE = 0.5; // 雇用保険 労働者負担（%。一般の事業・令和8年度）

// 標準報酬月額の等級表（健康保険 1〜50等級）。[標準報酬月額, 報酬月額の下限]（下限以上、次の下限未満）
const GRADES = [
  [58000, 0], [68000, 63000], [78000, 73000], [88000, 83000], [98000, 93000], [104000, 101000], [110000, 107000],
  [118000, 114000], [126000, 122000], [134000, 130000], [142000, 138000], [150000, 146000], [160000, 155000],
  [170000, 165000], [180000, 175000], [190000, 185000], [200000, 195000], [220000, 210000], [240000, 230000],
  [260000, 250000], [280000, 270000], [300000, 290000], [320000, 310000], [340000, 330000], [360000, 350000],
  [380000, 370000], [410000, 395000], [440000, 425000], [470000, 455000], [500000, 485000], [530000, 515000],
  [560000, 545000], [590000, 575000], [620000, 605000], [650000, 635000], [680000, 665000], [710000, 695000],
  [750000, 730000], [790000, 770000], [830000, 810000], [880000, 855000], [930000, 905000], [980000, 955000],
  [1030000, 1005000], [1090000, 1055000], [1150000, 1115000], [1210000, 1175000], [1270000, 1235000],
  [1330000, 1295000], [1390000, 1355000],
];

const empty = (v) => v === undefined || v === null || v === "";
const NG = (reason) => ({ valid: false, reason });
// 労使折半の端数：50銭以下切り捨て、50銭超は切り上げ
const half50 = (x) => Math.ceil(Math.round(x * 1e6) / 1e6 - 0.5);

/** 健康保険の標準報酬月額（月収→等級表）。 */
export function standardMonthly(monthly) {
  let std = GRADES[0][0];
  for (const [s, lo] of GRADES) if (monthly >= lo) std = s;
  return std;
}

/**
 * @param {object} p
 * @param {number} p.revenue   額面年収（賞与を含む）【必須】
 * @param {number} [p.bonus]   うち賞与の年額（空欄=0）
 * @param {number} [p.bonusCount] 賞与の支給回数（既定2。厚生年金の上限150万円/回の判定に使う）
 * @param {number} p.age       年齢（40〜64歳は介護保険料を加える）
 * @param {string} [p.pref]    都道府県（既定 東京都）
 * @param {number} [p.dependents] 一般の扶養親族（人）
 */
export function estimateTedori(p = {}) {
  if (empty(p.revenue)) return NG("額面年収を入れてください。");
  const revenue = Number(p.revenue);
  if (!Number.isFinite(revenue) || revenue < 0) return NG("額面年収は 0 以上の数で入れてください。");
  const age = empty(p.age) ? 30 : Number(p.age);
  if (!Number.isFinite(age) || age < 15 || age >= 70) return NG("年齢は 15〜69 歳で入れてください（70歳以上は厚生年金などの扱いが異なるため対象外です）。");
  const bonus = empty(p.bonus) ? 0 : Number(p.bonus);
  if (!Number.isFinite(bonus) || bonus < 0 || bonus > revenue) return NG("賞与は 0 以上、年収以下で入れてください。");
  const bonusCount = empty(p.bonusCount) ? 2 : Math.floor(Number(p.bonusCount));
  if (bonus > 0 && !(bonusCount >= 1)) return NG("賞与の回数は 1 以上で入れてください。");
  const pref = empty(p.pref) ? "東京都" : p.pref;
  if (!(pref in PREF)) return NG("都道府県が正しくありません。");
  const deps = empty(p.dependents) ? 0 : Math.floor(Number(p.dependents));
  if (!Number.isFinite(deps) || deps < 0) return NG("扶養人数は 0 以上で入れてください。");

  const careApplies = age >= 40 && age < 65;
  const healthRate = PREF[pref] + CHILD_SUPPORT_RATE + (careApplies ? CARE_RATE : 0); // %
  const monthlyPay = (revenue - bonus) / 12; // 月の報酬（賞与を除く）
  const std = standardMonthly(monthlyPay);
  const pensionStd = Math.min(Math.max(std, 88000), PENSION_MAX_STD); // 厚生年金の標準報酬月額は 8.8万円〜65万円

  // 月額（労使折半の本人分）
  const healthMonth = half50((std * healthRate) / 200);
  const pensionMonth = half50((pensionStd * PENSION_RATE) / 200);
  // 賞与（1000円未満切り捨て。厚生年金は1回150万円まで、健康保険は年の合計573万円まで）
  const perBonus = bonus > 0 ? Math.floor(bonus / bonusCount / 1000) * 1000 : 0;
  let healthBonus = 0;
  if (bonus > 0) {
    // 上限に届くまでの回はそのまま、届いた回は残りの分だけ、そのあとの回は0
    const fullTimes = perBonus > 0 ? Math.min(bonusCount, Math.floor(HEALTH_BONUS_YEAR_CAP / perBonus)) : 0;
    const last = fullTimes < bonusCount ? Math.min(perBonus, HEALTH_BONUS_YEAR_CAP - perBonus * fullTimes) : 0;
    healthBonus = half50((perBonus * healthRate) / 200) * fullTimes + half50((last * healthRate) / 200);
  }
  const pensionBonus = bonus > 0 ? half50((Math.min(perBonus, PENSION_BONUS_CAP) * PENSION_RATE) / 200) * bonusCount : 0;
  const health = healthMonth * 12 + healthBonus;
  const pension = pensionMonth * 12 + pensionBonus;
  const employment = Math.floor((revenue * EMPLOYMENT_RATE) / 100);
  const social = health + pension + employment;

  const tax = estimate({ revenue, social, general: deps });
  if (!tax.valid) return tax;
  const takeHome = Math.max(0, revenue - social - tax.tax - tax.residentTotal);
  return {
    valid: true,
    revenue,
    careApplies,
    healthRate,
    std,
    pensionStd,
    health,
    pension,
    employment,
    social,
    incomeTax: tax.tax,
    residentTax: tax.residentTotal,
    perCapitaState: tax.perCapitaState,
    takeHome,
    monthly: Math.floor(takeHome / 12),
    ratio: revenue > 0 ? takeHome / revenue : 0,
  };
}
