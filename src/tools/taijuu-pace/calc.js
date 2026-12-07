// 目標体重までの1週間あたりのペースと BMI。純粋関数（DOM・外部通信なし）。
// 体重差 ＝ 目標体重 − 今の体重（マイナスは減量、プラスは増量）
// 1週間あたり ＝ 体重差 ÷ 週数／1か月あたり ＝ 体重差 ÷ 日数 × (365÷12)
// BMI と区分は bmi ツールの calc.js を使う（日本肥満学会の区分）。
import { bmiValue, classify, displayBmi, HEIGHT_MIN, HEIGHT_MAX, WEIGHT_MIN, WEIGHT_MAX } from "../bmi/calc.js";

export { HEIGHT_MIN, HEIGHT_MAX, WEIGHT_MIN, WEIGHT_MAX };
export const WEEKS_MAX = 520;
export const DAYS_PER_MONTH = 365 / 12; // 1か月の日数の目安（約30.4日）

const isBlank = (v) => v === undefined || v === null || (typeof v === "string" && v.trim() === "") || (typeof v === "number" && Number.isNaN(v));
function toNum(v) {
  if (isBlank(v)) return NaN;
  if (typeof v === "number") return Number.isFinite(v) && v >= 0 ? v : NaN;
  const s = String(v).trim().replace(/[０-９．]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/[,，\s]/g, "");
  if (!/^\d+(\.\d+)?$/.test(s)) return NaN;
  return Number(s);
}

/** 今日の日付（日本時間）"YYYY-MM-DD" */
export function todayJST(now = new Date()) {
  return new Date(now.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10);
}
function dayNumber(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s).trim());
  if (!m) return NaN;
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  const d = new Date(t);
  if (d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) return NaN;
  return t / 86400000;
}
export function daysBetween(fromISO, toISO) {
  return dayNumber(toISO) - dayNumber(fromISO);
}

/**
 * @param {{heightCm, weightKg, targetKg, period:"weeks"|"date", weeks?, targetDate?, today?}} p
 * 成功: {valid:true, ...}　失敗: {valid:false, reason}
 */
export function calcPace(p) {
  const fail = (reason) => ({ valid: false, reason });
  const h = toNum(p.heightCm), w = toNum(p.weightKg), t = toNum(p.targetKg);
  if (!(h >= HEIGHT_MIN && h <= HEIGHT_MAX)) return fail(`身長は ${HEIGHT_MIN}〜${HEIGHT_MAX}cm で入れてください`);
  if (!(w >= WEIGHT_MIN && w <= WEIGHT_MAX)) return fail(`今の体重は ${WEIGHT_MIN}〜${WEIGHT_MAX}kg で入れてください`);
  if (!(t >= WEIGHT_MIN && t <= WEIGHT_MAX)) return fail(`目標体重は ${WEIGHT_MIN}〜${WEIGHT_MAX}kg で入れてください`);

  let days;
  if (p.period === "date") {
    if (isBlank(p.targetDate)) return fail("目標日を入れてください");
    const today = p.today ?? todayJST();
    days = daysBetween(today, p.targetDate);
    if (Number.isNaN(days)) return fail("目標日が正しくありません");
    if (days < 1) return fail("目標日は、明日以降の日付にしてください");
    if (days > WEEKS_MAX * 7) return fail(`期間は ${WEEKS_MAX} 週（約10年）以内にしてください`);
  } else {
    const wk = toNum(p.weeks);
    if (Number.isNaN(wk)) return fail("期間（週数）を入れてください");
    if (!(wk >= 1) || wk > WEEKS_MAX) return fail(`週数は 1 以上 ${WEEKS_MAX} 以下で入れてください`);
    days = wk * 7;
  }
  const weeks = days / 7;
  const diff = t - w; // マイナス＝減量
  const direction = diff < 0 ? "loss" : diff > 0 ? "gain" : "same";
  const perWeek = diff / weeks;
  const perMonth = (diff / days) * DAYS_PER_MONTH;

  const bmiNow = bmiValue(h, w), bmiTarget = bmiValue(h, t);
  const catNow = classify(bmiNow), catTarget = classify(bmiTarget);
  return {
    valid: true,
    direction,
    diff,
    days,
    weeks,
    perWeek,
    perMonth,
    bmiNow,
    bmiNowText: displayBmi(bmiNow),
    catNow,
    bmiTarget,
    bmiTargetText: displayBmi(bmiTarget),
    catTarget,
    targetUnderweight: bmiTarget < 18.5, // 目標が低体重の区分
  };
}
