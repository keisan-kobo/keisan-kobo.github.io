// 洗濯機は何kg（純粋関数。ブラウザと Node の両方で使う）
//   1回の量 ＝ 1.5kg × 人数 × 7日 ÷ 週にまわす回数 ＋ 大物の余裕
//   毛布・敷パッドを洗うなら 8kg と大きいほう
// 1人1日約1.5kg・余裕＋1kg・毛布8kg以上は、パナソニックの公式ページ（2026-12-24 確認）

export const SIZES = [5, 6, 7, 8, 10, 11, 12];
export const PER_DAY = 1.5;
export const BLANKET = 8;
const EPS = 1e-9;

/** @param {{people:number,times:number,extra:number,blanket:boolean}} p */
export function washer({ people, times, extra, blanket }) {
  const NG = (reason) => ({ valid: false, reason });
  if (!Number.isInteger(people) || people < 1 || people > 10) return NG("人数を、1〜10の整数で入れてください。");
  if (!Number.isInteger(times) || times < 1 || times > 21) return NG("週に洗濯機をまわす回数を、1〜21の整数で入れてください。毎日1回なら 7 です。");
  if (typeof extra !== "number" || !Number.isFinite(extra) || extra < 0 || extra > 5) return NG("大物の余裕を、0〜5kgで入れてください。");
  const week = PER_DAY * people * 7;
  const clothes = week / times;
  const load = clothes + extra;
  const need = blanket ? Math.max(load, BLANKET) : load;
  const size = SIZES.find((s) => s >= need - EPS) ?? null;
  const max = SIZES.at(-1);
  const enough = Math.ceil(week / (max - extra) - EPS); // 12kgに収まる、いちばん少ない回数
  return { valid: true, week, clothes, load, need, size, enough, byBlanket: blanket && load < BLANKET };
}
