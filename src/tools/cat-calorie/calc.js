// 猫の1日の必要カロリー・フード量の計算（純粋関数。ブラウザと Node の両方で使う）
//
// 方法A：RER（安静時エネルギー要求量）＝ 70 × 体重(kg)^0.75、1日の必要量 ＝ RER × ライフステージ係数
//   係数は AAHA 2021 栄養・体重管理ガイドライン（猫の列）と Merck Veterinary Manual の表の値。資料ごとに幅がある。
// 方法B：環境省「ペットフード・ガイドライン」の体重(kg)×係数（kcal/kg/日）。成猫は 70〜80、子猫は週齢ごとに 250〜80。

// 体重の受け付ける範囲（kg）。猫の一般的な範囲を超える値は入力ミスとして扱う。
export const WEIGHT_MAX = 15;
export const WEIGHT_MIN = 0.1; // 環境省の表は 0.8kg から。これ未満は入力ミスとして扱う
export const KITTEN_MIN_KG = 0.8; // 子猫の表の下限。これ未満は離乳前後とみて、数字を出さない
// ドライフードの熱量として受け付ける範囲（kcal/100g。当サイトの目安）。外なら、1kgや1袋あたりの値とみなす
export const DRY_KCAL = { min: 200, max: 600 };
export const dryOdd = (v) => v > 0 && (v < DRY_KCAL.min || v > DRY_KCAL.max);
export const tooYoung = (stage, kg) => stage === "kitten" && kg < KITTEN_MIN_KG;
// 環境省の子猫の表は体重 5.0kg まで（これを超えると表の外）
export const KITTEN_TABLE_MAX_KG = 5;

/**
 * ライフステージ。factor は代表値（資料の下限側）、factorMax は資料に書かれた幅の上限。
 * env は環境省の目安（kcal/kg/日）の幅。null はその資料に該当する記載がない。
 */
export const STAGES = {
  neutered: { label: "成猫（避妊・去勢済み）", factor: 1.2, factorMax: 1.4, env: { min: 70, max: 80 } },
  intact: { label: "成猫（未避妊・未去勢）", factor: 1.4, factorMax: 1.6, env: { min: 70, max: 80 } },
  prone: { label: "太りやすい・あまり動かない成猫", factor: 1.0, factorMax: 1.0, env: { min: 70, max: 70 } },
  loss: { label: "減量中（獣医師の指導のもとで）", factor: 0.8, factorMax: 0.8, env: null },
  kitten: { label: "子猫（成長期）", factor: 2.5, factorMax: 2.5, env: null },
};

// 環境省の子猫の目安（週齢ごとの kcal/kg/日）。表にある週齢だけを選べるようにする。
export const KITTEN_WEEKS = [
  { weeks: 10, perKg: 250, label: "10週齢（約2か月半）" },
  { weeks: 20, perKg: 130, label: "20週齢（約4〜5か月）" },
  { weeks: 30, perKg: 100, label: "30週齢（約7か月）" },
  { weeks: 40, perKg: 80, label: "40週齢（約9か月）" },
];

// 間食（おやつ）の上限の目安：1日のカロリーの 10%（WSAVA の猫のおやつのガイド）
export const TREAT_RATIO = 0.1;

/** RER ＝ 70 × 体重^0.75。体重が空・0・負・下限（0.1kg）未満・上限超は NaN。 */
export function rer(kg) {
  if (!(kg >= WEIGHT_MIN) || !Number.isFinite(kg) || kg > WEIGHT_MAX) return NaN;
  return round6(70 * Math.pow(kg, 0.75));
}

/** 1日の必要カロリー ＝ RER × 係数 */
export function der(kg, factor) {
  const r = rer(kg);
  if (!(factor > 0)) return NaN;
  return round6(r * factor);
}

/**
 * ライフステージから、方法A（RER×係数）の目安と幅、方法B（環境省）の目安を返す。
 * @param {number} kg
 * @param {keyof STAGES} stage
 * @param {{kittenWeeks?:number, customFactor?:number}} opt customFactor が正の数ならそれを係数として使う（幅なし）
 */
export function energyNeed(kg, stage, opt = {}) {
  const st = STAGES[stage];
  const r = rer(kg);
  if (!st || !Number.isFinite(r)) return { valid: false, rer: NaN, kcal: NaN, kcalMax: NaN, factor: NaN, factorMax: NaN, env: null };
  let factor = st.factor;
  let factorMax = st.factorMax;
  const cf = opt.customFactor;
  if (cf !== undefined && cf !== "" && cf !== null && !Number.isNaN(Number(cf))) {
    if (!(Number(cf) > 0 && Number(cf) <= 6)) return { valid: false, rer: r, kcal: NaN, kcalMax: NaN, factor: NaN, factorMax: NaN, env: null };
    factor = factorMax = Number(cf);
  }
  let env = null;
  if (stage === "kitten") {
    const row = KITTEN_WEEKS.find((k) => k.weeks === Number(opt.kittenWeeks));
    if (row) env = { min: round6(row.perKg * kg), max: round6(row.perKg * kg), perKgMin: row.perKg, perKgMax: row.perKg };
  } else if (st.env) {
    env = { min: round6(st.env.min * kg), max: round6(st.env.max * kg), perKgMin: st.env.min, perKgMax: st.env.max };
  }
  return { valid: true, rer: r, kcal: round6(r * factor), kcalMax: round6(r * factorMax), factor, factorMax, env };
}

/** フードの量（g）＝ kcal ÷ (kcal/100g) × 100。kcal/100g が空・0・負なら NaN。 */
export function foodGrams(kcal, kcalPer100g) {
  if (!(kcal >= 0) || !(kcalPer100g > 0) || !Number.isFinite(kcal) || !Number.isFinite(kcalPer100g)) return NaN;
  return round6((kcal / kcalPer100g) * 100);
}

/**
 * ウェットを決めた量だけ与え、残りをドライ（メインのフード）にする。
 * @param {number} targetKcal 1日の目標カロリー
 * @param {number} dryKcal100 ドライの kcal/100g
 * @param {number} wetGrams ウェットの1日の量（g）。空・0なら使わない
 * @param {number} wetKcal100 ウェットの kcal/100g
 * @param {number} treatKcal 1日のおやつのカロリー（空・0なら 0）
 * @returns {{valid:boolean, dryGrams:number, wetKcal:number, treatKcal:number, remainKcal:number, over:boolean}}
 *   over = ウェットとおやつだけで目標を超えた（ドライは 0g）
 */
export function mixedFeeding(targetKcal, dryKcal100, wetGrams, wetKcal100, treatKcal) {
  const bad = { valid: false, dryGrams: NaN, wetKcal: NaN, treatKcal: NaN, remainKcal: NaN, over: false };
  if (!(targetKcal > 0) || !(dryKcal100 > 0)) return bad;
  const wg = blank(wetGrams);
  const treat = blank(treatKcal);
  if (!(wg >= 0) || !(treat >= 0)) return bad;
  let wetK = 0;
  if (wg > 0) {
    const wk = Number(wetKcal100);
    if (!(wk > 0) || !Number.isFinite(wk)) return bad; // ウェットの量を入れたのに kcal/100g が無い
    wetK = round6((wg * wk) / 100);
  }
  const remain = round6(targetKcal - wetK - treat);
  const over = remain < 0;
  return {
    valid: true,
    dryGrams: over ? 0 : round6((remain / dryKcal100) * 100),
    wetKcal: wetK,
    treatKcal: treat,
    remainKcal: over ? 0 : remain,
    over,
  };
}

/** おやつの1日の上限の目安（kcal）＝ 目標カロリー × 10% */
export function treatLimit(targetKcal) {
  if (!(targetKcal > 0)) return NaN;
  return round6(targetKcal * TREAT_RATIO);
}

// 空欄は 0、数字以外は NaN
function blank(x) {
  if (x === undefined || x === null || x === "") return 0;
  const n = Number(x);
  return Number.isFinite(n) ? n : NaN;
}

function round6(x) {
  return Math.round(x * 1e6) / 1e6;
}
