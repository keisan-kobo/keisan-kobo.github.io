// 速度（km/h・mph）とペース（分/km）の換算、距離から所要時間（純粋関数）
//
// ペース(秒/km) ＝ 3600 ÷ 速度(km/h)　／　速度(km/h) ＝ 3600 ÷ ペース(秒/km)
// 1マイル ＝ 1609.344 m（正確）なので 1mph ＝ 1.609344 km/h
// 所要時間(秒) ＝ 距離(km) × ペース(秒/km)

export const MILE_KM = 1.609344;
export const SPEED_MIN = 0.5; // km/h
export const SPEED_MAX = 40; // km/h（人が走る速さの範囲を大きく超えた入力は入力ミスとして扱う）

export const RACES = [
  { key: "5k", label: "5km", km: 5 },
  { key: "10k", label: "10km", km: 10 },
  { key: "half", label: "ハーフマラソン（21.0975km）", km: 21.0975 },
  { key: "full", label: "フルマラソン（42.195km）", km: 42.195 },
];

function round6(x) {
  return Math.round(x * 1e6) / 1e6;
}

const validSpeed = (kmh) => Number.isFinite(kmh) && kmh >= SPEED_MIN && kmh <= SPEED_MAX;

/** km/h → ペース（秒/km）。範囲外は NaN。 */
export function kmhToPaceSec(kmh) {
  return validSpeed(kmh) ? round6(3600 / kmh) : NaN;
}

/** ペース（秒/km）→ km/h。範囲外は NaN。 */
export function paceSecToKmh(sec) {
  if (!Number.isFinite(sec) || sec <= 0) return NaN;
  const v = round6(3600 / sec);
  return validSpeed(v) ? v : NaN;
}

/** 分・秒 → 秒/km。秒は 0 以上 60 未満、分は 0 以上。 */
export function paceToSec(min, sec) {
  const m = Number.isFinite(min) ? min : 0;
  const s = Number.isFinite(sec) ? sec : 0;
  if (m < 0 || s < 0 || s >= 60 || (m === 0 && s === 0)) return NaN;
  return m * 60 + s;
}

export const mphToKmh = (mph) => (Number.isFinite(mph) && mph > 0 ? round6(mph * MILE_KM) : NaN);
export const kmhToMph = (kmh) => (Number.isFinite(kmh) && kmh > 0 ? round6(kmh / MILE_KM) : NaN);

/** 秒 → 「m:ss」（ペース用）。秒は四捨五入して 60 秒になったら繰り上げる。 */
export function formatPace(sec) {
  if (!Number.isFinite(sec) || sec < 0) return "—";
  const total = Math.round(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/** 秒 → 「h:mm:ss」（所要時間用）。1時間未満でも h:mm:ss で返す。 */
export function formatDuration(sec) {
  if (!Number.isFinite(sec) || sec < 0) return "—";
  const total = Math.round(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/** 距離(km)とペース(秒/km)から所要時間（秒）。 */
export function finishSec(km, paceSec) {
  if (!Number.isFinite(km) || km <= 0 || !Number.isFinite(paceSec) || paceSec <= 0) return NaN;
  return round6(km * paceSec);
}

/** 速度(km/h)から全体を計算。 */
export function fromSpeed(kmh) {
  if (!validSpeed(kmh)) return { valid: false, kmh: NaN, mph: NaN, paceSec: NaN, paceMileSec: NaN };
  return {
    valid: true,
    kmh,
    mph: kmhToMph(kmh),
    paceSec: kmhToPaceSec(kmh),
    paceMileSec: round6(3600 / kmhToMph(kmh)),
  };
}
