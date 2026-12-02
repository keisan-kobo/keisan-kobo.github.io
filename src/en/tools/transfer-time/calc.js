// US edition of the file transfer / download time calculator.
// Math is shared with the Japanese tool (src/tools/transfer-time/calc.js); this file adds English labels and formatting.
// Pure functions: importable from Node and the browser.
import { toBytes, transferSeconds, effectiveMBps, requiredMbps, SPEED_UNITS } from "../../../tools/transfer-time/calc.js";

export { toBytes, transferSeconds, effectiveMBps, requiredMbps, SPEED_UNITS };

export const SIZE_UNITS = [
  { key: "MB", label: "MB (decimal, 1,000,000 bytes)" },
  { key: "GB", label: "GB (decimal, 10^9 bytes)" },
  { key: "TB", label: "TB (decimal, 10^12 bytes)" },
  { key: "MiB", label: "MiB (binary, 2^20 bytes)" },
  { key: "GiB", label: "GiB (binary, 2^30 bytes)" },
  { key: "TiB", label: "TiB (binary, 2^40 bytes)" },
];

/** Seconds -> "1 d 2 h 3 min 4 sec". Under a minute, one decimal. */
export function formatDuration(sec) {
  if (!Number.isFinite(sec) || sec < 0) return "—";
  if (Math.round(sec * 10) / 10 < 60) return `${Math.round(sec * 10) / 10} sec`;
  let s = Math.round(sec);
  const d = Math.floor(s / 86400);
  s -= d * 86400;
  const h = Math.floor(s / 3600);
  s -= h * 3600;
  const m = Math.floor(s / 60);
  s -= m * 60;
  const parts = [];
  if (d) parts.push(`${d} d`);
  if (h) parts.push(`${h} h`);
  if (m) parts.push(`${m} min`);
  if (s && !d) parts.push(`${s} sec`);
  return parts.join(" ");
}
