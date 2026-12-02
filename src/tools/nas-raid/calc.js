// NAS の RAID 実効容量と電気代（純粋関数。ブラウザと Node の両方で使う）

export const RAID_LEVELS = [
  { key: "raid0", label: "RAID 0（ストライピング）", min: 2 },
  { key: "raid1", label: "RAID 1（ミラーリング）", min: 2 },
  { key: "raid5", label: "RAID 5", min: 3 },
  { key: "raid6", label: "RAID 6", min: 4 },
  { key: "raid10", label: "RAID 10", min: 4 },
];

const TB = 1e12;
const TIB = 2 ** 40;

function round6(x) {
  return Math.round(x * 1e6) / 1e6;
}

/**
 * RAID の実効容量（TB, 10進）。同じ容量のドライブだけを使う前提。
 * @returns {{ok:boolean, reason?:string, usableTB?:number, rawTB?:number, lostTB?:number, efficiency?:number, tolerance?:string}}
 */
export function raidUsable(level, n, tb) {
  const def = RAID_LEVELS.find((l) => l.key === level);
  const count = Number(n);
  const size = Number(tb);
  if (!def) return { ok: false, reason: "RAID の種類を選んでください。" };
  if (!Number.isInteger(count) || !(count >= 1)) return { ok: false, reason: "台数は整数で入れてください。" };
  if (!(size > 0) || !Number.isFinite(size)) return { ok: false, reason: "1台の容量（TB）を入れてください。" };
  if (count < def.min) return { ok: false, reason: `${def.label} は ${def.min} 台以上で組みます。` };
  if (level === "raid10" && count % 2 !== 0) return { ok: false, reason: "RAID 10 は偶数台で組みます。" };
  let data; // データに使える台数
  let tolerance;
  switch (level) {
    case "raid0":
      data = count;
      tolerance = "1台でも壊れると全データが失われます（冗長性なし）";
      break;
    case "raid1":
      data = 1;
      tolerance = `${count - 1}台まで故障してもデータは残ります`;
      break;
    case "raid5":
      data = count - 1;
      tolerance = "1台まで故障してもデータは残ります";
      break;
    case "raid6":
      data = count - 2;
      tolerance = "2台まで故障してもデータは残ります";
      break;
    default:
      data = count / 2;
      tolerance = "同じミラーの組が両方壊れなければ残ります（最低でも1台までは大丈夫）";
  }
  const rawTB = round6(count * size);
  const usableTB = round6(data * size);
  return { ok: true, usableTB, rawTB, lostTB: round6(rawTB - usableTB), efficiency: round6(usableTB / rawTB), tolerance };
}

/** 10進 TB → OS が表示する TiB（2進）。1TB ≈ 0.909TiB。 */
export function tbToTiB(tb) {
  if (!(tb >= 0) || !Number.isFinite(tb)) return NaN;
  return round6((tb * TB) / TIB);
}

/** 電気代。watts の機器を 24 時間つけっぱなし。単価は円/kWh。月は30日、年は365日。 */
export function nasPower(watts, pricePerKwh) {
  if (!(watts >= 0) || !(pricePerKwh >= 0) || !Number.isFinite(watts) || !Number.isFinite(pricePerKwh)) return null;
  const kwhPerDay = round6((watts * 24) / 1000);
  const kwhMonth = round6(kwhPerDay * 30);
  const kwhYear = round6(kwhPerDay * 365);
  return {
    kwhPerDay,
    kwhMonth,
    kwhYear,
    yenMonth: kwhMonth * pricePerKwh,
    yenYear: kwhYear * pricePerKwh,
  };
}
