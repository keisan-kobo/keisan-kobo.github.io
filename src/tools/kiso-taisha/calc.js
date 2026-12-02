// 基礎代謝量の推定と、推定エネルギー必要量（純粋関数。ブラウザと Node の両方で使う）
//
// 方法A：基礎代謝基準値（kcal/kg体重/日）× 体重(kg)
//   厚生労働省「日本人の食事摂取基準（2025年版）」策定検討会報告書 エネルギー 表3（p.66）
// 方法B：国立健康・栄養研究所の式（Ganpule の式）。同報告書 表2（p.65）
//   男性 (0.0481×W + 0.0234×H − 0.0138×A − 0.4235) × 1000 / 4.186
//   女性 (0.0481×W + 0.0234×H − 0.0138×A − 0.9708) × 1000 / 4.186   W:体重kg H:身長cm A:年齢
//   対象年齢は 20〜74 歳（妥当性が確認されている年齢幅は 18〜79 歳）
// 推定エネルギー必要量 ＝ 基礎代謝量 × 身体活動レベル（食事摂取基準 表4。成人）
// 参考表2（推定エネルギー必要量 kcal/日）の値は、参照体重の人の値。個人の体重では計算していない。

export const HEIGHT_MIN = 100;
export const HEIGHT_MAX = 250;
export const WEIGHT_MIN = 20;
export const WEIGHT_MAX = 300;
export const AGE_MIN = 18;
export const AGE_MAX = 120;
export const KCAL_PER_KJ_DIV = 4.186;

// 年齢区分。ref は参照体重(kg)、base は基礎代謝基準値(kcal/kg体重/日)、refBmr は参照体重の場合の基礎代謝量(kcal/日)
export const AGE_GROUPS = [
  { key: "18-29", label: "18〜29歳", from: 18, to: 29 },
  { key: "30-49", label: "30〜49歳", from: 30, to: 49 },
  { key: "50-64", label: "50〜64歳", from: 50, to: 64 },
  { key: "65-74", label: "65〜74歳", from: 65, to: 74 },
  { key: "75+", label: "75歳以上", from: 75, to: Infinity },
];

export const BMR_TABLE = {
  male: {
    "18-29": { base: 23.7, ref: 63.0, refBmr: 1490 },
    "30-49": { base: 22.5, ref: 70.0, refBmr: 1570 },
    "50-64": { base: 21.8, ref: 69.1, refBmr: 1510 },
    "65-74": { base: 21.6, ref: 64.4, refBmr: 1390 },
    "75+": { base: 21.5, ref: 61.0, refBmr: 1310 },
  },
  female: {
    "18-29": { base: 22.1, ref: 51.0, refBmr: 1130 },
    "30-49": { base: 21.9, ref: 53.3, refBmr: 1170 },
    "50-64": { base: 20.7, ref: 54.0, refBmr: 1120 },
    "65-74": { base: 20.7, ref: 52.6, refBmr: 1090 },
    "75+": { base: 20.7, ref: 49.3, refBmr: 1020 },
  },
};

// 身体活動レベル（カテゴリー）別の基準値（男女共通）。null は設定なし
export const PAL_LEVELS = [
  { key: "low", label: "低い" },
  { key: "normal", label: "ふつう" },
  { key: "high", label: "高い" },
];
export const PAL_TABLE = {
  "18-29": { low: 1.5, normal: 1.75, high: 2.0 },
  "30-49": { low: 1.5, normal: 1.75, high: 2.0 },
  "50-64": { low: 1.5, normal: 1.75, high: 2.0 },
  "65-74": { low: 1.5, normal: 1.7, high: 1.9 },
  "75+": { low: 1.4, normal: 1.7, high: null },
};

// 参考表2 推定エネルギー必要量（kcal/日）
export const EER_TABLE = {
  male: {
    "18-29": { low: 2250, normal: 2600, high: 3000 },
    "30-49": { low: 2350, normal: 2750, high: 3150 },
    "50-64": { low: 2250, normal: 2650, high: 3000 },
    "65-74": { low: 2100, normal: 2350, high: 2650 },
    "75+": { low: 1850, normal: 2250, high: null },
  },
  female: {
    "18-29": { low: 1700, normal: 1950, high: 2250 },
    "30-49": { low: 1750, normal: 2050, high: 2350 },
    "50-64": { low: 1700, normal: 1950, high: 2250 },
    "65-74": { low: 1650, normal: 1850, high: 2050 },
    "75+": { low: 1450, normal: 1750, high: null },
  },
};

const inRange = (x, min, max) => typeof x === "number" && Number.isFinite(x) && x >= min && x <= max;

export function ageGroupFor(age) {
  if (!inRange(age, AGE_MIN, AGE_MAX)) return null;
  return AGE_GROUPS.find((g) => age >= g.from && age <= g.to) || null;
}

// 方法A
export function bmrByStandard({ sex, age, weightKg }) {
  const g = ageGroupFor(age);
  if (!g || !(sex in BMR_TABLE) || !inRange(weightKg, WEIGHT_MIN, WEIGHT_MAX)) return NaN;
  return BMR_TABLE[sex][g.key].base * weightKg;
}

// 方法B（Ganpule の式）
export function bmrByGanpule({ sex, age, heightCm, weightKg }) {
  if (!(sex === "male" || sex === "female")) return NaN;
  if (!inRange(age, AGE_MIN, AGE_MAX) || !inRange(heightCm, HEIGHT_MIN, HEIGHT_MAX) || !inRange(weightKg, WEIGHT_MIN, WEIGHT_MAX)) return NaN;
  const c = sex === "male" ? 0.4235 : 0.9708;
  return ((0.0481 * weightKg + 0.0234 * heightCm - 0.0138 * age - c) * 1000) / KCAL_PER_KJ_DIV;
}

// 基礎代謝量 × 身体活動レベル。設定のない組み合わせは null
export function energyNeed(bmr, ageGroupKey, palKey) {
  const f = PAL_TABLE[ageGroupKey] && PAL_TABLE[ageGroupKey][palKey];
  if (!Number.isFinite(bmr) || f == null) return null;
  return bmr * f;
}

export function calc({ sex, age, heightCm, weightKg } = {}) {
  const g = ageGroupFor(age);
  const a = bmrByStandard({ sex, age, weightKg });
  const b = bmrByGanpule({ sex, age, heightCm, weightKg });
  if (!g || !Number.isFinite(a) || !Number.isFinite(b)) return { valid: false };
  const t = BMR_TABLE[sex][g.key];
  const eer = EER_TABLE[sex][g.key];
  const levels = PAL_LEVELS.map((l) => ({
    key: l.key,
    label: l.label,
    pal: PAL_TABLE[g.key][l.key],
    byStandard: energyNeed(a, g.key, l.key),
    byGanpule: energyNeed(b, g.key, l.key),
    table: eer[l.key],
  }));
  return {
    valid: true,
    ageGroup: g,
    standard: a,
    ganpule: b,
    diff: b - a,
    diffPercent: ((b - a) / a) * 100,
    base: t.base,
    refWeight: t.ref,
    refBmr: t.refBmr,
    ganpuleAgeOk: age >= 20 && age <= 74,
    levels,
  };
}
