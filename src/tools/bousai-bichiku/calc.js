// 防災備蓄の必要量（水・食料）の目安。純粋関数。ブラウザと Node の両方で使う。
// 出典：農林水産省「災害時に備えた食品ストックガイド」（平成31年3月）p.2・p.9・p.11、
//       同「要配慮者のための〜」（令和8年9月改訂）p.4

// 水：1人1日あたり（飲料水＋調理用水）3リットル程度。飲料水だけなら1リットル。
export const WATER_PER_PERSON_DAY_L = 3;
export const DRINK_PER_PERSON_DAY_L = 1;
export const BOTTLE_L = 2;

// 公式の「家庭備蓄の例」（1週間分／大人2人の場合）。人数×日数 = 14人日ぶんの例。
export const EXAMPLE_PERSON_DAYS = 14;
export const EXAMPLE_ITEMS = [
  { key: "rice", group: "主食", name: "米（2kg入り袋）", unit: "袋", base: 2 },
  { key: "dry", group: "主食", name: "乾麺（そうめん300g/袋・パスタ600g/袋）", unit: "袋", base: 4 },
  { key: "cup", group: "主食", name: "カップ麺類", unit: "個", base: 6 },
  { key: "pack", group: "主食", name: "パックご飯", unit: "個", base: 6 },
  { key: "retort", group: "主菜", name: "レトルト食品（牛丼の素・カレー等）", unit: "個", base: 18 },
  { key: "sauce", group: "主菜", name: "パスタソース", unit: "個", base: 6 },
  { key: "can", group: "主菜", name: "缶詰（肉・魚）", unit: "缶", base: 18 },
];

const round6 = (x) => Math.round(x * 1e6) / 1e6;
// 浮動小数点の誤差で 30.000000000000004 → 31 にならないよう、先に丸めてから切り上げ
export const ceilQty = (x) => Math.ceil(round6(x));

/**
 * @param {number} people 人数（1以上の整数）
 * @param {number} days 日数（0より大きい整数）
 */
export function calcStock(people, days) {
  const bad = { valid: false };
  if (!Number.isInteger(people) || !(people >= 1)) return bad;
  if (!Number.isInteger(days) || !(days >= 1)) return bad;
  const personDays = people * days;
  const waterL = WATER_PER_PERSON_DAY_L * personDays;
  const drinkL = DRINK_PER_PERSON_DAY_L * personDays;
  const factor = personDays / EXAMPLE_PERSON_DAYS;
  return {
    valid: true,
    personDays,
    waterL,
    bottles: ceilQty(waterL / BOTTLE_L),
    boxes: ceilQty(waterL / BOTTLE_L / 6), // 2L×6本入り
    drinkL,
    drinkBottles: ceilQty(drinkL / BOTTLE_L),
    items: EXAMPLE_ITEMS.map((it) => ({ ...it, qty: ceilQty(it.base * factor) })),
  };
}
