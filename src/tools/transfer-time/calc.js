// ファイル転送・ダウンロード時間（純粋関数）。1バイト = 8ビット。

export const SIZE_UNITS = [
  { key: "MB", label: "MB（10進）", bytes: 1e6 },
  { key: "GB", label: "GB（10進）", bytes: 1e9 },
  { key: "TB", label: "TB（10進）", bytes: 1e12 },
  { key: "MiB", label: "MiB（2進）", bytes: 2 ** 20 },
  { key: "GiB", label: "GiB（2進）", bytes: 2 ** 30 },
  { key: "TiB", label: "TiB（2進）", bytes: 2 ** 40 },
];
export const SPEED_UNITS = [
  { key: "Mbps", label: "Mbps", bps: 1e6 },
  { key: "Gbps", label: "Gbps", bps: 1e9 },
];

const pos = (x) => typeof x === "number" && x > 0 && Number.isFinite(x);
const unitBytes = (k) => SIZE_UNITS.find((u) => u.key === k)?.bytes;
const unitBps = (k) => SPEED_UNITS.find((u) => u.key === k)?.bps;

function round6(x) {
  return Math.round(x * 1e6) / 1e6;
}

/** サイズ → バイト */
export function toBytes(size, unit) {
  const b = unitBytes(unit);
  if (!pos(size) || !b) return NaN;
  return round6(size * b);
}

/**
 * 所要時間（秒）。effPct は実効率（%、1〜100）。
 * 秒 = バイト × 8 ÷ (回線速度 bps × 実効率)
 */
export function transferSeconds(size, sizeUnit, speed, speedUnit, effPct) {
  const bytes = toBytes(size, sizeUnit);
  const bps = unitBps(speedUnit);
  if (!Number.isFinite(bytes) || !pos(speed) || !bps) return NaN;
  if (!(effPct > 0 && effPct <= 100)) return NaN;
  return round6((bytes * 8) / (speed * bps * (effPct / 100)));
}

/** 実際に出る速さ（MB/s, 10進）。 */
export function effectiveMBps(speed, speedUnit, effPct) {
  const bps = unitBps(speedUnit);
  if (!pos(speed) || !bps || !(effPct > 0 && effPct <= 100)) return NaN;
  return round6((speed * bps * (effPct / 100)) / 8 / 1e6);
}

/** 逆算：seconds 秒で送るのに必要な回線速度（Mbps、実効率を見込む）。 */
export function requiredMbps(size, sizeUnit, seconds, effPct) {
  const bytes = toBytes(size, sizeUnit);
  if (!Number.isFinite(bytes) || !pos(seconds) || !(effPct > 0 && effPct <= 100)) return NaN;
  return round6((bytes * 8) / seconds / (effPct / 100) / 1e6);
}

/** 秒を「X日Y時間Z分W秒」に。1分未満は小数1桁の秒。 */
export function formatDuration(sec) {
  if (!Number.isFinite(sec) || sec < 0) return "—";
  if (Math.round(sec * 10) / 10 < 60) return `${Math.round(sec * 10) / 10}秒`;
  let s = Math.round(sec);
  const d = Math.floor(s / 86400);
  s -= d * 86400;
  const h = Math.floor(s / 3600);
  s -= h * 3600;
  const m = Math.floor(s / 60);
  s -= m * 60;
  const parts = [];
  if (d) parts.push(`${d}日`);
  if (h) parts.push(`${h}時間`);
  if (m) parts.push(`${m}分`);
  if (s && !d) parts.push(`${s}秒`);
  return parts.join("");
}
