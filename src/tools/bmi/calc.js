// BMI・標準体重（純粋関数。ブラウザと Node の両方で使う）
//
// BMI ＝ 体重(kg) ÷ 身長(m)^2
// 判定：日本肥満学会の肥満度分類（18.5 未満 低体重／18.5 以上 25.0 未満 普通体重／25.0 以上 30.0 未満 肥満(1度)／
//       30.0 以上 35.0 未満 肥満(2度)／35.0 以上 40.0 未満 肥満(3度)／40.0 以上 肥満(4度)）
// 標準体重 ＝ 身長(m)^2 × 22（BMI 22 を基準とする。厚生労働省 e-ヘルスネット）
// 目標とする BMI の範囲（日本人の食事摂取基準 2025 年版、18 歳以上・男女共通、あくまでも参考）：
//   18〜49 歳 18.5〜24.9／50〜64 歳 20.0〜24.9／65 歳以上 21.5〜24.9
// 判定は、画面に出す BMI の値と食い違わないように、丸める前の値で行う。

export const HEIGHT_MIN = 100;
export const HEIGHT_MAX = 250;
export const WEIGHT_MIN = 20;
export const WEIGHT_MAX = 300;
export const AGE_MIN = 18;
export const AGE_MAX = 120;
export const STANDARD_BMI = 22;

// lt: この値未満（上限）。最後は null
export const CATEGORIES = [
  { key: "under", label: "低体重", from: 0, lt: 18.5 },
  { key: "normal", label: "普通体重", from: 18.5, lt: 25 },
  { key: "ob1", label: "肥満（1度）", from: 25, lt: 30 },
  { key: "ob2", label: "肥満（2度）", from: 30, lt: 35 },
  { key: "ob3", label: "肥満（3度）", from: 35, lt: 40 },
  { key: "ob4", label: "肥満（4度）", from: 40, lt: null },
];

export const TARGET_BMI = [
  { from: 18, to: 49, min: 18.5, max: 24.9, label: "18〜49歳" },
  { from: 50, to: 64, min: 20.0, max: 24.9, label: "50〜64歳" },
  { from: 65, to: Infinity, min: 21.5, max: 24.9, label: "65歳以上" },
];

const inRange = (x, min, max) => typeof x === "number" && Number.isFinite(x) && x >= min && x <= max;

export function bmiValue(heightCm, weightKg) {
  if (!inRange(heightCm, HEIGHT_MIN, HEIGHT_MAX) || !inRange(weightKg, WEIGHT_MIN, WEIGHT_MAX)) return NaN;
  // 境界ちょうど（160cm・64kg＝25.0 など）が浮動小数点の誤差で下の区分にならないよう、
  // cm のまま整数寄りに割り、小数第9位で丸める（2026-12-07 検証の指摘で修正）
  const v = (weightKg * 10000) / (heightCm * heightCm);
  return Math.round(v * 1e9) / 1e9;
}

export function classify(bmi) {
  if (!Number.isFinite(bmi) || bmi <= 0) return null;
  return CATEGORIES.find((c) => c.lt === null || bmi < c.lt) || null;
}

// 画面に出す BMI の文字列。小数第1位に丸めた値が別の区分に見えてしまうとき（例：24.96 → 25.0）は、
// 切り捨てた小数第2位までを出す。
export function displayBmi(bmi) {
  if (!Number.isFinite(bmi)) return "";
  const one = Number(bmi.toFixed(1));
  const c1 = classify(one);
  const c0 = classify(bmi);
  if (c1 && c0 && c1.key === c0.key) return one.toFixed(1);
  return (Math.floor(bmi * 100 + 1e-9) / 100).toFixed(2);
}

// 指定した BMI になる体重(kg)
export function weightAtBmi(heightCm, bmi) {
  if (!inRange(heightCm, HEIGHT_MIN, HEIGHT_MAX) || !(bmi > 0)) return NaN;
  const m = heightCm / 100;
  return bmi * m * m;
}

export function standardWeight(heightCm) {
  return weightAtBmi(heightCm, STANDARD_BMI);
}

export function targetBmiFor(age) {
  if (!inRange(age, AGE_MIN, AGE_MAX)) return null;
  return TARGET_BMI.find((t) => age >= t.from && age <= t.to) || null;
}

// age は省略可（空・NaN なら食事摂取基準の目標範囲は出さない）
export function calc({ heightCm, weightKg, age } = {}) {
  const bmi = bmiValue(heightCm, weightKg);
  if (!Number.isFinite(bmi)) return { valid: false };
  const cat = classify(bmi);
  const std = standardWeight(heightCm);
  const w185 = weightAtBmi(heightCm, 18.5);
  const w25 = weightAtBmi(heightCm, 25);
  const target = targetBmiFor(age);
  let targetRange = null;
  if (target) {
    targetRange = {
      label: target.label,
      min: target.min,
      max: target.max,
      weightMin: weightAtBmi(heightCm, target.min),
      weightMax: weightAtBmi(heightCm, target.max),
      within: bmi >= target.min && bmi <= target.max,
    };
  }
  return {
    valid: true,
    bmi,
    bmiText: displayBmi(bmi),
    category: cat,
    standardWeight: std,
    diffFromStandard: weightKg - std,
    weight185: w185,
    weight25: w25,
    targetRange,
  };
}
