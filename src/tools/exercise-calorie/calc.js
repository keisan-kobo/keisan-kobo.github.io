// 家庭用フィットネス機器の消費カロリー（純粋関数。ブラウザと Node の両方で使う）
//
// 消費カロリー(kcal) ＝ METs × 体重(kg) × 時間(h)
// 正味（安静時を除く）(kcal) ＝ (METs − 1) × 体重(kg) × 時間(h)
// METs と式は「改訂第2版『身体活動のメッツ（METs）表』成人版」（2024 Adult Compendium の日本語版。19〜59歳）のとおり。

export const WEIGHT_MIN = 20;
export const WEIGHT_MAX = 300;
export const MINUTES_MIN = 1;
export const MINUTES_MAX = 600;

export const GROUPS = [
  { key: "bike", label: "エアロバイク（自転車エルゴメータ）" },
  { key: "walk", label: "ルームランナー：歩く（速度別）" },
  { key: "run", label: "ルームランナー：走る（速度別）" },
  { key: "row", label: "ローイングマシン" },
  { key: "other", label: "ステッパー・クロストレーナー・縄跳びなど" },
];

export const ACTIVITIES = [
  // エアロバイク（コード 01200〜01270）
  { id: "bike-25-30", group: "bike", code: "01210", mets: 3.5, label: "バイク 25〜30W（非常に楽〜楽）" },
  { id: "bike-50", group: "bike", code: "01214", mets: 4.0, label: "バイク 50W（楽）" },
  { id: "bike-60", group: "bike", code: "01216", mets: 5.0, label: "バイク 60W（楽〜ほどほど）" },
  { id: "bike-70-80", group: "bike", code: "01218", mets: 5.8, label: "バイク 70〜80W" },
  { id: "bike-90-100", group: "bike", code: "01220", mets: 6.0, label: "バイク 90〜100W（ほどほど〜きつい）" },
  { id: "bike-101-125", group: "bike", code: "01224", mets: 6.8, label: "バイク 101〜125W" },
  { id: "bike-126-150", group: "bike", code: "01228", mets: 8.0, label: "バイク 126〜150W" },
  { id: "bike-151-199", group: "bike", code: "01232", mets: 10.3, label: "バイク 151〜199W" },
  { id: "bike-200-229", group: "bike", code: "01236", mets: 10.8, label: "バイク 200〜229W（きつい）" },
  { id: "bike-230-250", group: "bike", code: "01240", mets: 12.5, label: "バイク 230〜250W（非常にきつい）" },
  { id: "bike-general", group: "bike", code: "01200", mets: 6.8, label: "バイク 全般（強度が分からないとき）" },
  { id: "bike-spin", group: "bike", code: "01270", mets: 9.0, label: "スピンバイククラス（RPM）" },
  // 歩行（トレッドミル・傾斜なし。17342〜17368）
  { id: "walk-1.9-3.0", group: "walk", code: "17368", mets: 2.8, label: "歩く 1.9〜3.0km/h" },
  { id: "walk-3.2-3.9", group: "walk", code: "17342", mets: 3.0, label: "歩く 3.2〜3.9km/h" },
  { id: "walk-4.0-4.7", group: "walk", code: "17346", mets: 3.5, label: "歩く 4.0〜4.7km/h" },
  { id: "walk-4.8-5.5", group: "walk", code: "17350", mets: 3.8, label: "歩く 4.8〜5.5km/h" },
  { id: "walk-5.6-6.3", group: "walk", code: "17354", mets: 4.8, label: "歩く 5.6〜6.3km/h" },
  { id: "walk-6.4-7.1", group: "walk", code: "17358", mets: 5.8, label: "歩く 6.4〜7.1km/h" },
  { id: "walk-7.2-7.9", group: "walk", code: "17362", mets: 6.8, label: "歩く 7.2〜7.9km/h" },
  // ランニング（12028〜12110）
  { id: "run-6.5-6.8", group: "run", code: "12028", mets: 6.5, label: "走る 6.5〜6.8km/h" },
  { id: "run-7.0-7.8", group: "run", code: "12029", mets: 7.8, label: "走る 7.0〜7.8km/h" },
  { id: "run-8.1-8.4", group: "run", code: "12030", mets: 8.5, label: "走る 8.1〜8.4km/h" },
  { id: "run-8.9-9.4", group: "run", code: "12045", mets: 9.0, label: "走る 8.9〜9.4km/h" },
  { id: "run-9.7-10.2", group: "run", code: "12050", mets: 9.3, label: "走る 9.7〜10.2km/h" },
  { id: "run-10.9", group: "run", code: "12060", mets: 10.5, label: "走る 10.9km/h" },
  { id: "run-12.2", group: "run", code: "12080", mets: 11.8, label: "走る 12.2km/h" },
  { id: "run-14.6", group: "run", code: "12110", mets: 13.0, label: "走る 14.6km/h" },
  // ローイング（02070〜02074）
  { id: "row-mod", group: "row", code: "02071", mets: 5.0, label: "ローイング 100W未満（ほどほど）" },
  { id: "row-100", group: "row", code: "02072", mets: 7.5, label: "ローイング 100〜149W（きつい）" },
  { id: "row-150", group: "row", code: "02073", mets: 11.0, label: "ローイング 150〜199W（きつい）" },
  { id: "row-200", group: "row", code: "02074", mets: 14.0, label: "ローイング 200W以上（非常にきつい）" },
  { id: "row-vig", group: "row", code: "02070", mets: 7.3, label: "ローイング 全般・きつい労力" },
  // その他
  { id: "stair", group: "other", code: "02065", mets: 9.3, label: "ステアートレッドミル（階段昇り運動）" },
  { id: "elliptical", group: "other", code: "02048", mets: 5.0, label: "エリプティカルトレーナー（クロストレーナー）ほどほど" },
  { id: "rope", group: "other", code: "02068", mets: 11.0, label: "縄跳び 全般" },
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
    gross: round6(mets * kg * h),
    net: round6(Math.max(mets - 1, 0) * kg * h),
    perHour: round6(mets * kg),
  };
}

/** 目標 kcal（消費の合計ベース）に必要な時間（分）。 */
export function minutesFor(targetKcal, mets, kg) {
  if (!(targetKcal > 0) || !(mets > 0) || !(kg >= WEIGHT_MIN) || kg > WEIGHT_MAX) return NaN;
  return round6((targetKcal / (mets * kg)) * 60);
}
