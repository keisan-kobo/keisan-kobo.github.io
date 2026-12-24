// LED 電球に替えたときの電気代の差（純粋関数。ブラウザと Node の両方で使う）
//   年間電力量（kWh）＝ W ÷ 1000 × 個数 × 1日の点灯時間（h）× 365
//   年間の差額 ＝（今の電気代 − LED の電気代）
//   元が取れる月数 ＝ LED の購入費 ÷（年間の差額 ÷ 12）

export const DEFAULT_TARIFF = 31; // 円/kWh（全国家庭電気製品公正取引協議会の目安単価、税込）
export const DAYS = 365;

// 日本照明工業会の資料にある、E26 口金の一般電球形 LED ランプの「○形相当」表示の全光束（lm）。
// 値は資料の表のとおり。これは電球形 LED ランプの表示基準であり、個々の製品の明るさは製品ごとに確認する。
export const LUMEN_E26 = [
  { form: 20, lm: 170 },
  { form: 30, lm: 325 },
  { form: 40, lm: 485 },
  { form: 60, lm: 810 },
  { form: 80, lm: 1160 },
  { form: 100, lm: 1520 },
  { form: 150, lm: 2400 },
  { form: 200, lm: 3330 },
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
 * @param {number} p.oldW         今の電球の W（1個）【必須・0以上】
 * @param {number} p.ledW         LED の W（1個）【必須・0以上】
 * @param {number} p.count        個数【必須・1以上の整数】
 * @param {number} p.hoursPerDay  1日の点灯時間（h）【必須・0〜24】
 * @param {number} [p.price]      LED 1個の価格（円）。空欄なら元が取れる月数は出さない
 * @param {number} [p.tariff]     単価（円/kWh、空欄=31）
 * @param {number} [p.ledLife]    LED の定格寿命（h）。空欄なら寿命の比較は出さない
 * @param {number} [p.oldLife]    今の電球の定格寿命（h）。空欄なら比較は出さない
 */
export function ledSaving(p = {}) {
  const oldW = req(p.oldW);
  const ledW = req(p.ledW);
  const count = req(p.count);
  const hours = req(p.hoursPerDay);
  if (oldW === null) return NG("今の電球の W を入れてください。");
  if (ledW === null) return NG("LED の W を入れてください。");
  if (count === null) return NG("個数を入れてください。");
  if (hours === null) return NG("1日の点灯時間を入れてください。");
  const price = opt(p.price, null);
  const tariff = opt(p.tariff, DEFAULT_TARIFF);
  const ledLife = opt(p.ledLife, null);
  const oldLife = opt(p.oldLife, null);
  if (!(oldW >= 0)) return NG("今の電球の W は 0 以上の数で入れてください。");
  if (!(ledW >= 0)) return NG("LED の W は 0 以上の数で入れてください。");
  if (!(Number.isInteger(count) && count >= 1)) return NG("個数は 1 以上の整数で入れてください。");
  if (!(hours >= 0 && hours <= 24)) return NG("1日の点灯時間は 0〜24 時間で入れてください。");
  if (price !== null && !(price >= 0)) return NG("価格は 0 以上の数で入れてください。");
  if (!(tariff >= 0)) return NG("電気料金の単価は 0 以上の数で入れてください。");
  if (ledLife !== null && !(ledLife > 0)) return NG("LED の寿命は 0 より大きい時間で入れてください。");
  if (oldLife !== null && !(oldLife > 0)) return NG("今の電球の寿命は 0 より大きい時間で入れてください。");

  const oldKwh = (oldW / 1000) * count * hours * DAYS;
  const ledKwh = (ledW / 1000) * count * hours * DAYS;
  const oldCost = oldKwh * tariff;
  const ledCost = ledKwh * tariff;
  const annualSaving = oldCost - ledCost;
  const saves = annualSaving > 0;
  const totalPrice = price === null ? null : price * count;
  const paybackMonths = totalPrice !== null && saves ? totalPrice / (annualSaving / 12) : null;

  const ledYears = ledLife !== null && hours > 0 ? ledLife / (hours * DAYS) : null; // 寿命までの年数（点灯時間から）
  const oldYears = oldLife !== null && hours > 0 ? oldLife / (hours * DAYS) : null;
  const lifeRatio = ledLife !== null && oldLife !== null ? ledLife / oldLife : null; // 寿命の比（何倍）

  return {
    valid: true,
    tariff,
    count,
    oldKwh,
    ledKwh,
    oldCost,
    ledCost,
    annualSaving,
    monthlySaving: annualSaving / 12,
    saves,
    savingRate: oldKwh > 0 ? 1 - ledKwh / oldKwh : null,
    totalPrice,
    paybackMonths,
    ledYears,
    oldYears,
    lifeRatio,
    zeroHours: hours === 0,
  };
}

export function roundTo(n, digits = 0) {
  if (!Number.isFinite(n)) return NaN;
  const k = 10 ** digits;
  return Math.round(Math.round(n * k * 1e6) / 1e6) / k;
}

/** 元が取れるのが LED の寿命より先のときは false（買い替えをすすめない）。購入費が空欄なら、電気代の差だけで見る */
export function worthLed(r) {
  if (!r.valid || !r.saves) return false;
  if (r.paybackMonths === null || r.paybackMonths === undefined) return true;
  return r.paybackMonths <= (r.ledYears === null || r.ledYears === undefined ? 120 : r.ledYears * 12);
}
