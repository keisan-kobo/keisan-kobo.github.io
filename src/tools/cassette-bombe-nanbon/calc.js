// カセットボンベは何本いる・何日もつ（純粋関数。ブラウザと Node の両方で使う）
//   備蓄の目安（本）＝ 6 × 人数 × 日数 ÷ 7（切り上げ）  農林水産省・日本ガス石油機器工業会の「1人1週間6本」
//   使い方から（本）＝ Σ（1回のガス × 1日の回数）× 組数 × 日数 ÷ 250g（切り上げ）
// 1回のガスは、工業会ガイド11ページの実験（2人分。2,800kcal/h・フタなし・無風）。2026-12-24 確認

export const CAN_G = 250;
export const PER_WEEK = 6;
export const USES = {
  meal: { name: "レトルト惣菜とパックご飯 各2個", g: { 25: 47.2, 10: 59.7 } },
  noodle: { name: "カップ麺（大）2個", g: { 25: 19.7, 10: 31.5 } },
  drink: { name: "温かい飲み物 2杯", g: { 25: 9.8, 10: 15.7 } },
  water: { name: "お湯 1.2L", g: { 25: 19.7, 10: 31.5 } },
};
const EPS = 1e-9;
export const ceil = (n) => Math.ceil(n - EPS);
export const floor1 = (n) => Math.floor(n * 10 + 1e-7) / 10;
const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

export const guide = (people, days) => ceil((PER_WEEK * people * days) / 7);

/** @param {{people:number,days:number,stock:number,temp:25|10,sets:number,counts:Record<string,number>}} p */
export function bombe({ people, days, stock, temp, sets, counts }) {
  const NG = (reason) => ({ valid: false, reason });
  if (!int(people, 1, 50)) return NG("人数を、1〜50の整数で入れてください。");
  if (!int(days, 1, 90)) return NG("備える日数を、1〜90の整数で入れてください。");
  if (!int(stock, 0, 999)) return NG("家にあるボンベは、0〜999の整数で入れてください。");
  if (!int(sets, 1, 25)) return NG("2人分を1組とした組数を、1〜25の整数で入れてください。");
  for (const k of Object.keys(USES)) if (!int(counts[k] ?? 0, 0, 20)) return NG("1日の回数は、0〜20の整数で入れてください。");
  const g = guide(people, days);
  const dayG = sets * Object.keys(USES).reduce((s, k) => s + USES[k].g[temp] * (counts[k] ?? 0), 0);
  const use = dayG > 0 ? ceil((dayG * days) / CAN_G) : null;
  // 目安と使い方のうち、多いほうに合わせて買い足しを出す
  const need = Math.max(g, use ?? 0);
  return {
    valid: true,
    guide: g,
    dayG,
    use,
    need,
    buy: Math.max(0, need - stock),
    guideDays: (stock * 7) / (PER_WEEK * people),
    useDays: dayG > 0 ? (stock * CAN_G) / dayG : null,
  };
}
