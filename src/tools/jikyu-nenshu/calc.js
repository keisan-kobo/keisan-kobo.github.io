// 時給⇔日給⇔月給⇔年収の換算（純粋関数）。金額は円。
// 日給 ＝ 時給 × 1日の労働時間 / 月給 ＝ 日給 × 月の勤務日数 / 年収 ＝ 月給 × （12 ＋ 賞与の月数）
// 週給は参考値：日給 × （月の勤務日数 × 12 ÷ 年の週数）

const empty = (v) => v === undefined || v === null || v === "";
export const KEYS = ["hourly", "daily", "monthly", "annual"];

// 年収の壁の金額（円）。出典は meta.json の sources を参照。
export const WALLS = {
  tax2025: 1600000, // 所得税がかかり始める給与収入の目安（令和7年分）= 給与所得控除の最低保障65万円 + 基礎控除95万円
  tax2026: 1780000, // 同（令和8・9年分）= 最低保障74万円 + 基礎控除104万円
  dependent: 1300000, // 健康保険の被扶養者認定の年間収入（130万円未満）
  dependent1923: 1500000, // 19歳以上23歳未満（配偶者を除く）
  dependent60: 1800000, // 60歳以上または一定の障害
};

/**
 * @param {object} p
 * @param {"hourly"|"daily"|"monthly"|"annual"} p.from 入力する金額の種類
 * @param {number} p.amount
 * @param {number} p.hoursPerDay   1日の労働時間
 * @param {number} p.daysPerMonth  月の勤務日数
 * @param {number} [p.weeks]       年の週数（既定 52）
 * @param {number} [p.bonusMonths] 賞与（月給の何か月分。既定 0）
 */
export function convert(p = {}) {
  const NG = (reason) => ({ valid: false, reason });
  if (!KEYS.includes(p.from)) return NG("入力する金額の種類を選んでください。");
  if (empty(p.amount)) return NG("金額を入れてください。");
  const amount = Number(p.amount);
  const hoursPerDay = Number(p.hoursPerDay);
  const daysPerMonth = Number(p.daysPerMonth);
  const weeks = empty(p.weeks) ? 52 : Number(p.weeks);
  const bonusMonths = empty(p.bonusMonths) ? 0 : Number(p.bonusMonths);
  if (!Number.isFinite(amount) || amount < 0) return NG("金額は 0 以上の数で入れてください。");
  if (!Number.isFinite(hoursPerDay) || hoursPerDay <= 0 || hoursPerDay > 24) return NG("1日の労働時間は 0 より大きく 24 以下で入れてください。");
  if (!Number.isFinite(daysPerMonth) || daysPerMonth <= 0 || daysPerMonth > 31) return NG("月の勤務日数は 0 より大きく 31 以下で入れてください。");
  if (!Number.isFinite(weeks) || weeks <= 0 || weeks > 53) return NG("年の週数は 0 より大きく 53 以下で入れてください。");
  if (!Number.isFinite(bonusMonths) || bonusMonths < 0 || bonusMonths > 24) return NG("賞与の月数は 0〜24 で入れてください。");

  const months = 12 + bonusMonths; // 年収を月給の何か月分として扱うか
  let hourly;
  if (p.from === "hourly") hourly = amount;
  else if (p.from === "daily") hourly = amount / hoursPerDay;
  else if (p.from === "monthly") hourly = amount / daysPerMonth / hoursPerDay;
  else hourly = amount / months / daysPerMonth / hoursPerDay;

  const daily = hourly * hoursPerDay;
  const monthly = daily * daysPerMonth;
  const annual = monthly * months;
  const daysPerWeek = (daysPerMonth * 12) / weeks;
  const weekly = daily * daysPerWeek;
  const hoursPerWeek = hoursPerDay * daysPerWeek;
  return { valid: true, hourly, daily, weekly, monthly, annual, daysPerWeek, hoursPerWeek, hoursPerYear: hoursPerDay * daysPerMonth * 12 };
}

// 社会保険の「4分の3」：週の時間と月の日数の両方で見る。正社員が週40時間・月21日の会社の例
export const FULL_WEEK_HOURS = 40;
export const FULL_MONTH_DAYS = 21;
/** @returns {"both"|"hoursOnly"|"none"} 上の会社の例で、時間も日数も4分の3以上／時間だけ4分の3以上／時間が足りない */
export function threeQuarters(hoursPerWeek, daysPerMonth) {
  if (Math.round(hoursPerWeek * 1e6) / 1e6 < FULL_WEEK_HOURS * 0.75) return "none";
  return daysPerMonth >= FULL_MONTH_DAYS * 0.75 ? "both" : "hoursOnly";
}

/** 年収（円）が各「壁」の金額を超えているか。 */
export function wallStatus(annual) {
  return {
    tax2025: annual > WALLS.tax2025,
    tax2026: annual > WALLS.tax2026,
    dependent: annual >= WALLS.dependent,
    dependent1923: annual >= WALLS.dependent1923,
    dependent60: annual >= WALLS.dependent60,
  };
}
