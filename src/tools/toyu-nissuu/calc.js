// 灯油は何日もつ（純粋関数。ブラウザと Node の両方で使う）
//   もつ時間（h）＝ 灯油の量（L）÷（燃料消費量（L/h）× 台数）
//   もつ日数 ＝ もつ時間 ÷ 1日の使用時間

export const DEFAULT_TANK_L = 18; // 18L 缶（ポリタンク）。入力で変えられる
export const CAN_L = 18; // 「本数」の数え方に使う缶の容量（L）
export const DEFAULT_MONTH_DAYS = 30;

// 燃料消費量の例（メーカー公式の仕様ページの値。製品の一例。確認日 2026-12-06）
// maxLph＝カタログの「最大（大火力・強）」、minLph＝「最小（小火力・弱）」の燃料消費量（L/h）
export const HEATERS = [
  { key: "dainichi-fw66l", maker: "ダイニチ", model: "FW-66L", discontinued: true, tankL: 9.0, kwMax: 6.6, kwMin: 1.34, maxLph: 0.642, minLph: 0.13, url: "https://www.dainichi-net.co.jp/products/fanheater/fw66l/" },
  { key: "dainichi-fw4717le", maker: "ダイニチ", model: "FW-4717LE", discontinued: true, tankL: 9.0, kwMax: 4.7, kwMin: 0.91, maxLph: 0.457, minLph: 0.088, url: "https://www.dainichi-net.co.jp/products/fanheater/le2017/" },
  { key: "dainichi-fw3717le", maker: "ダイニチ", model: "FW-3717LE", discontinued: true, tankL: 9.0, kwMax: 3.7, kwMin: 0.74, maxLph: 0.36, minLph: 0.072, url: "https://www.dainichi-net.co.jp/products/fanheater/le2017/" },
  { key: "dainichi-fx32er", maker: "ダイニチ", model: "FX-32ER", tankL: 5.0, kwMax: 3.2, kwMin: 0.74, maxLph: 0.311, minLph: 0.072, url: "https://www.dainichi-net.co.jp/products/fanheater/lineup/web-model/" },
  { key: "corona-fhcp25y", maker: "コロナ", model: "FH-CP25Y", tankL: 3.6, kwMax: 2.5, kwMin: 0.66, maxLph: 0.243, minLph: 0.064, url: "https://www.corona.co.jp/heating/fanheater/cp/index.html" },
];

const empty = (v) => v === undefined || v === null || v === "";
const NG = (reason) => ({ valid: false, reason });
function req(v) {
  if (empty(v)) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : NaN;
}
function opt(v, dflt) {
  if (empty(v)) return dflt;
  const n = Number(v);
  return Number.isFinite(n) ? n : NaN;
}

/**
 * @param {object} p
 * @param {number} p.tankL        灯油の量（L）【必須・0より大きい】
 * @param {number} p.fuelLph      燃料消費量（L/h、1台あたり）【必須・0より大きい】
 * @param {number} p.hoursPerDay  1日の使用時間（h）【必須・0より大きく24以下】
 * @param {number} [p.units]      台数（空欄=1、1以上）
 * @param {number} [p.monthDays]  1か月に使う日数（空欄=30、1〜31）
 * @param {number} [p.pricePerL]  灯油の価格（円/L、空欄なら金額は出さない）
 */
export function kerosene(p = {}) {
  const tankL = req(p.tankL);
  const fuelLph = req(p.fuelLph);
  const hoursPerDay = req(p.hoursPerDay);
  if (tankL === null) return NG("灯油の量（タンク・ポリタンクの容量）を入れてください。");
  if (fuelLph === null) return NG("燃料消費量（L/h）を入れてください。カタログの「燃料消費量」の値です。");
  if (hoursPerDay === null) return NG("1日の使用時間を入れてください。");
  const units = opt(p.units, 1);
  const monthDays = opt(p.monthDays, DEFAULT_MONTH_DAYS);
  const price = empty(p.pricePerL) ? null : Number(p.pricePerL);
  if (!(tankL > 0)) return NG("灯油の量は 0 より大きい数で入れてください。");
  if (!(fuelLph > 0)) return NG("燃料消費量は 0 より大きい数で入れてください。");
  if (!(hoursPerDay > 0 && hoursPerDay <= 24)) return NG("1日の使用時間は 0 より大きく 24 以下で入れてください。");
  if (!(units >= 1 && Number.isInteger(units))) return NG("台数は 1 以上の整数で入れてください。");
  if (!(monthDays >= 1 && monthDays <= 31)) return NG("1か月に使う日数は 1〜31 で入れてください。");
  if (price !== null && !(Number.isFinite(price) && price >= 0)) return NG("灯油の価格は 0 以上の数で入れてください。");

  const lphTotal = fuelLph * units;
  const hours = tankL / lphTotal;
  const days = hours / hoursPerDay;
  const dayL = lphTotal * hoursPerDay;
  const monthL = dayL * monthDays;
  const monthCansExact = monthL / CAN_L;
  return {
    valid: true,
    lphTotal,
    hours,
    days,
    dayL,
    monthL,
    monthCansExact,
    monthCans: Math.ceil(Math.round(monthCansExact * 1e9) / 1e9), // 18L 缶の本数（切り上げ）
    hasPrice: price !== null,
    price,
    dayCost: price === null ? null : dayL * price,
    monthCost: price === null ? null : monthL * price,
    tankCost: price === null ? null : tankL * price,
  };
}

// 表示用の丸め
export function roundTo(n, digits = 0) {
  if (!Number.isFinite(n)) return NaN;
  const k = 10 ** digits;
  return Math.round(Math.round(n * k * 1e6) / 1e6) / k;
}
