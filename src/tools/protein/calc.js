// 1日のたんぱく質の目安量（純粋関数。ブラウザと Node の両方で使う）
//
// 厚生労働省「日本人の食事摂取基準（2025年版）」のたんぱく質の食事摂取基準（成人 18 歳以上・妊婦授乳婦を除く）
//   推定平均必要量・推奨量（g/日）、目標量（%エネルギー）
// 体重あたりの値：
//   たんぱく質維持必要量 0.66 g/kg 体重/日（良質な動物性たんぱく質。窒素出納法のメタ・アナリシス。報告書 p.89）
//   日常食混合たんぱく質では 利用効率 90%（18 歳以上）で割る → 0.66 ÷ 0.9 ＝ 約 0.73 g/kg 体重/日（報告書 p.90）
// 目標量（g/日）＝ 推定エネルギー必要量(kcal/日) × 目標量(%) ÷ 100 ÷ 4（たんぱく質 1g ＝ 4kcal）
// 推定エネルギー必要量は、食事摂取基準 参考表2 の値（参照体重の人の値）

export const WEIGHT_MIN = 20;
export const WEIGHT_MAX = 300;
export const AGE_MIN = 18;
export const AGE_MAX = 120;
export const MAINTENANCE_G_PER_KG = 0.66;
export const DIGESTIBILITY_ADULT = 0.9;
export const KCAL_PER_G = 4;

export const AGE_GROUPS = [
  { key: "18-29", label: "18〜29歳", from: 18, to: 29 },
  { key: "30-49", label: "30〜49歳", from: 30, to: 49 },
  { key: "50-64", label: "50〜64歳", from: 50, to: 64 },
  { key: "65-74", label: "65〜74歳", from: 65, to: 74 },
  { key: "75+", label: "75歳以上", from: 75, to: Infinity },
];

// ear：推定平均必要量(g/日)、rda：推奨量(g/日)、dgMin/dgMax：目標量(%エネルギー)
export const PROTEIN_TABLE = {
  male: {
    "18-29": { ear: 50, rda: 65, dgMin: 13, dgMax: 20 },
    "30-49": { ear: 50, rda: 65, dgMin: 13, dgMax: 20 },
    "50-64": { ear: 50, rda: 65, dgMin: 14, dgMax: 20 },
    "65-74": { ear: 50, rda: 60, dgMin: 15, dgMax: 20 },
    "75+": { ear: 50, rda: 60, dgMin: 15, dgMax: 20 },
  },
  female: {
    "18-29": { ear: 40, rda: 50, dgMin: 13, dgMax: 20 },
    "30-49": { ear: 40, rda: 50, dgMin: 13, dgMax: 20 },
    "50-64": { ear: 40, rda: 50, dgMin: 14, dgMax: 20 },
    "65-74": { ear: 40, rda: 50, dgMin: 15, dgMax: 20 },
    "75+": { ear: 40, rda: 50, dgMin: 15, dgMax: 20 },
  },
};

export const PAL_LEVELS = [
  { key: "low", label: "低い" },
  { key: "normal", label: "ふつう" },
  { key: "high", label: "高い" },
];

// 参考表2 推定エネルギー必要量（kcal/日）。null は設定なし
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

// エネルギー比(%)に相当するたんぱく質(g/日)
export function gramsFromEnergyPercent(kcal, percent) {
  if (!(kcal > 0) || !(percent >= 0)) return NaN;
  return (kcal * percent) / 100 / KCAL_PER_G;
}

export function perKg(weightKg) {
  if (!inRange(weightKg, WEIGHT_MIN, WEIGHT_MAX)) return null;
  const mixed = MAINTENANCE_G_PER_KG / DIGESTIBILITY_ADULT;
  return {
    maintenancePerKg: MAINTENANCE_G_PER_KG,
    maintenance: MAINTENANCE_G_PER_KG * weightKg,
    mixedPerKg: mixed,
    mixed: mixed * weightKg,
  };
}

// pal は "low" | "normal" | "high"
export function calc({ sex, age, weightKg, pal } = {}) {
  const g = ageGroupFor(age);
  if (!g || !(sex === "male" || sex === "female") || !inRange(weightKg, WEIGHT_MIN, WEIGHT_MAX)) return { valid: false };
  const t = PROTEIN_TABLE[sex][g.key];
  const kcal = EER_TABLE[sex][g.key][pal];
  const hasEnergy = typeof kcal === "number";
  return {
    valid: true,
    ageGroup: g,
    ear: t.ear,
    rda: t.rda,
    dgMin: t.dgMin,
    dgMax: t.dgMax,
    perKg: perKg(weightKg),
    energy: hasEnergy ? kcal : null,
    dgGramsMin: hasEnergy ? gramsFromEnergyPercent(kcal, t.dgMin) : null,
    dgGramsMax: hasEnergy ? gramsFromEnergyPercent(kcal, t.dgMax) : null,
  };
}
