// 電動工具バッテリーの Ah⇔Wh 換算・比較（純粋関数。ブラウザと Node の両方で使う）

// 電圧の目安（メーカー表記の例。製品の表示を優先すること）
export const VOLTAGES = [
  { v: 10.8, label: "10.8V（10.8V・12V クラス）" },
  { v: 14.4, label: "14.4V" },
  { v: 18, label: "18V（18V 1本）" },
  { v: 21.6, label: "21.6V（パナソニックの 21.6V）" },
  { v: 28.8, label: "28.8V（パナソニックの 28.8V）" },
  { v: 36, label: "36V（マキタ 40Vmax の定格 / 18V×2本の直列）" },
];

/** Wh = V × Ah × 本数。本数が空・未指定なら 1。不正は NaN。 */
export function batteryWh(volt, ah, count = 1) {
  const c = count === undefined || count === null || count === "" ? 1 : Number(count);
  const v = Number(volt);
  const a = Number(ah);
  if (volt === "" || ah === "" || volt === null || ah === null) return NaN;
  if (!(v > 0) || !(a > 0) || !(c > 0) || ![v, a, c].every(Number.isFinite)) return NaN;
  return round6(v * a * c);
}

/** Ah = Wh ÷ V */
export function whToAh(wh, volt) {
  if (!(wh >= 0) || !(volt > 0) || !Number.isFinite(wh)) return NaN;
  return round6(wh / volt);
}

/** 重さあたりの容量（Wh/kg）。重さが空・0・負なら NaN（比較に使わない）。 */
export function whPerKg(wh, kg) {
  if (!(wh > 0) || !(kg > 0) || !Number.isFinite(kg)) return NaN;
  return round6(wh / kg);
}

/**
 * 公表されている充電時間（分）から、充電の平均的な速さ（W）を求める。
 * 公表値がない（空・0・負）ときは計算しない（NaN）。
 */
export function chargeRateW(wh, minutes) {
  if (!(wh > 0) || !(minutes > 0) || !Number.isFinite(minutes)) return NaN;
  return round6((wh * 60) / minutes);
}

/**
 * ポータブル電源から充電するとき、電源の表示容量から取り出す量（Wh）の目安。
 * = バッテリーの Wh × 回数 ÷ 総合効率（0〜1）。
 */
export function portableDraw(wh, efficiency, times = 1) {
  if (!(wh > 0) || !(efficiency > 0 && efficiency <= 1) || !(times > 0)) return NaN;
  return round6((wh * times) / efficiency);
}

/** 容量 capWh のポータブル電源で、空から満充電を何回できるか（小数）。 */
export function chargesFromPortable(capWh, wh, efficiency) {
  if (!(capWh > 0) || !(wh > 0) || !(efficiency > 0 && efficiency <= 1)) return NaN;
  return round6((capWh * efficiency) / wh);
}

/**
 * 複数のバッテリーを比較する。
 * @param {{name?:string, volt:number|string, ah:number|string, count?:number|string, kg?:number|string, minutes?:number|string}[]} items
 * @returns {{index:number, name:string, valid:boolean, wh:number, perKg:number, rateW:number, ratio:number}[]}
 *   ratio = 最大の Wh を 1 としたときの割合。入力が不正な行は valid:false（wh は NaN）。
 */
export function compareBatteries(items) {
  const rows = items.map((it, index) => {
    const wh = batteryWh(it.volt, it.ah, it.count);
    return {
      index,
      name: it.name || "",
      valid: Number.isFinite(wh),
      wh,
      perKg: Number.isFinite(wh) ? whPerKg(wh, optional(it.kg)) : NaN,
      rateW: Number.isFinite(wh) ? chargeRateW(wh, optional(it.minutes)) : NaN,
      ratio: NaN,
    };
  });
  const max = Math.max(0, ...rows.filter((r) => r.valid).map((r) => r.wh));
  for (const r of rows) if (r.valid && max > 0) r.ratio = round6(r.wh / max);
  return rows;
}

// 任意項目：空・不正・0以下は「未入力」として NaN
function optional(x) {
  if (x === undefined || x === null || x === "") return NaN;
  const n = Number(x);
  return n > 0 && Number.isFinite(n) ? n : NaN;
}

// 浮動小数点の誤差（例 3.3×18＝59.400000000000006）を表示前に消す
function round6(x) {
  return Math.round(x * 1e6) / 1e6;
}

// 表示用の切り上げ（誤差で +1 にならないよう先に丸める）
export function ceilWh(wh) {
  return Math.ceil(Math.round(wh * 1e6) / 1e6);
}
