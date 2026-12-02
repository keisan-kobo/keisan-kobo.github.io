// 家庭用フィットネス機器の消費カロリー（純粋関数。ブラウザと Node の両方で使う）
//
// 消費カロリー(kcal) ＝ METs × 体重(kg) × 時間(h) × 1.05
// 正味（安静時を除く）(kcal) ＝ (METs − 1) × 体重(kg) × 時間(h) × 1.05
// METs は国立健康・栄養研究所「改訂版『身体活動のメッツ（METs）表』」（2012年4月11日更新）の値をそのまま使う。
// est: true は表で斜体（推定のメッツ値）のコード。

export const WEIGHT_MIN = 20;
export const WEIGHT_MAX = 300;
export const MINUTES_MIN = 1;
export const MINUTES_MAX = 600;
export const COEF = 1.05;

export const GROUPS = [
  { key: "bike", label: "エアロバイク（自転車エルゴメータ）" },
  { key: "walk", label: "ルームランナー：歩く（速度別）" },
  { key: "run", label: "ルームランナー：走る（速度別）" },
  { key: "row", label: "ローイングマシン" },
  { key: "other", label: "ステッパー・クロストレーナー・縄跳びなど" },
];

export const ACTIVITIES = [
  // エアロバイク（コード 02010〜02019）
  { id: "bike-30-50", group: "bike", code: "02011", mets: 3.5, label: "バイク 30〜50W（非常に楽〜楽）" },
  { id: "bike-51-89", group: "bike", code: "02017", mets: 4.8, label: "バイク 51〜89W（楽〜ほどほど）" },
  { id: "bike-90-100", group: "bike", code: "02012", mets: 6.8, label: "バイク 90〜100W（ほどほど〜きつい）" },
  { id: "bike-101-160", group: "bike", code: "02013", mets: 8.8, label: "バイク 101〜160W（きつい）" },
  { id: "bike-161-200", group: "bike", code: "02014", mets: 11.0, label: "バイク 161〜200W（きつい）" },
  { id: "bike-201-270", group: "bike", code: "02015", mets: 14.0, label: "バイク 201〜270W（非常にきつい）" },
  { id: "bike-general", group: "bike", code: "02010", mets: 7.0, est: true, label: "バイク 全般（強度が分からないとき）" },
  { id: "bike-spin", group: "bike", code: "02019", mets: 8.5, label: "スピンバイククラス（RPM）" },
  // 歩行（17xxx）
  { id: "walk-3.2", group: "walk", code: "17152", mets: 2.8, label: "歩く 3.2km/h（ゆっくり）" },
  { id: "walk-4.0", group: "walk", code: "17170", mets: 3.0, label: "歩く 4.0km/h" },
  { id: "walk-4.5-5.1", group: "walk", code: "17190", mets: 3.5, label: "歩く 4.5〜5.1km/h（ほどほどの速さ）" },
  { id: "walk-5.6", group: "walk", code: "17200", mets: 4.3, label: "歩く 5.6km/h（速い・運動目的）" },
  { id: "walk-6.4", group: "walk", code: "17220", mets: 5.0, label: "歩く 6.4km/h（とても速い）" },
  { id: "walk-7.2", group: "walk", code: "17230", mets: 7.0, label: "歩く 7.2km/h（極めて速い）" },
  // ランニング（12xxx）
  { id: "run-6.4", group: "run", code: "12029", mets: 6.0, label: "走る 6.4km/h（15分/マイル）" },
  { id: "run-8.0", group: "run", code: "12030", mets: 8.3, label: "走る 8.0km/h（12分/マイル）" },
  { id: "run-9.7", group: "run", code: "12050", mets: 9.8, label: "走る 9.7km/h（10分/マイル）" },
  { id: "run-10.8", group: "run", code: "12060", mets: 10.5, label: "走る 10.8km/h（9分/マイル）" },
  { id: "run-12.1", group: "run", code: "12080", mets: 11.5, label: "走る 12.1km/h（8分/マイル）" },
  { id: "run-14.5", group: "run", code: "12110", mets: 12.8, label: "走る 14.5km/h（6.5分/マイル）" },
  // ローイング（02070〜02074）
  { id: "row-mod", group: "row", code: "02071", mets: 4.8, label: "ローイング 全般・ほどほどの労力" },
  { id: "row-100", group: "row", code: "02072", mets: 7.0, est: true, label: "ローイング 100W（ほどほど）" },
  { id: "row-150", group: "row", code: "02073", mets: 8.5, est: true, label: "ローイング 150W（きつい）" },
  { id: "row-200", group: "row", code: "02074", mets: 12.0, est: true, label: "ローイング 200W（非常にきつい）" },
  { id: "row-vig", group: "row", code: "02070", mets: 6.0, est: true, label: "ローイング 全般・きつい労力" },
  // その他
  { id: "stair", group: "other", code: "02065", mets: 9.0, est: true, label: "ステアートレッドミル（階段昇り運動）" },
  { id: "elliptical", group: "other", code: "02048", mets: 5.0, label: "エリプティカルトレーナー（クロストレーナー）ほどほど" },
  { id: "rope", group: "other", code: "02068", mets: 12.3, label: "縄跳び 全般" },
  { id: "ski", group: "other", code: "02080", mets: 6.8, label: "スキーマシン 全般" },
  { id: "home", group: "other", code: "02064", mets: 3.8, label: "家庭での運動 全般" },
];

export function findActivity(id) {
  return ACTIVITIES.find((a) => a.id === id) || null;
}

function round6(x) {
  return Math.round(x * 1e6) / 1e6;
}

/**
 * @param {number} mets
 * @param {number} kg 体重
 * @param {number} minutes 時間（分）
 * @returns {{valid:boolean, gross:number, net:number, perHour:number}}
 */
export function calorie(mets, kg, minutes) {
  const ok =
    Number.isFinite(mets) && mets > 0 &&
    Number.isFinite(kg) && kg >= WEIGHT_MIN && kg <= WEIGHT_MAX &&
    Number.isFinite(minutes) && minutes >= MINUTES_MIN && minutes <= MINUTES_MAX;
  if (!ok) return { valid: false, gross: NaN, net: NaN, perHour: NaN };
  const h = minutes / 60;
  return {
    valid: true,
    gross: round6(mets * kg * h * COEF),
    net: round6(Math.max(mets - 1, 0) * kg * h * COEF),
    perHour: round6(mets * kg * COEF),
  };
}

/** 目標 kcal（消費の合計ベース）に必要な時間（分）。 */
export function minutesFor(targetKcal, mets, kg) {
  if (!(targetKcal > 0) || !(mets > 0) || !(kg >= WEIGHT_MIN) || kg > WEIGHT_MAX) return NaN;
  return round6((targetKcal / (mets * kg * COEF)) * 60);
}
