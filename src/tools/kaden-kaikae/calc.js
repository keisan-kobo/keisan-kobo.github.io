// 家電の買い替えは何年で元が取れる（純粋関数。ブラウザと Node の両方で使う）
//   年間の電気代の差 ＝（今の年間消費電力量 − 新しい年間消費電力量）× 単価
//   元が取れる年数   ＝ 新しい家電の価格 ÷ 年間の電気代の差
//   10年の差額       ＝ 年間の電気代の差 × 10 − 新しい家電の価格

export const DEFAULT_TARIFF = 31; // 円/kWh（全国家庭電気製品公正取引協議会の目安単価、税込）

// ラベル用の選択肢（計算には使わない）
export const KINDS = ["冷蔵庫", "エアコン", "テレビ", "洗濯乾燥機", "その他"];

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
 * @param {number} p.oldKwh  今の家電の年間消費電力量（kWh/年）【必須・0以上】
 * @param {number} p.newKwh  新しい家電の年間消費電力量（kWh/年）【必須・0以上】
 * @param {number} p.price   新しい家電の価格（円）【必須・0以上】
 * @param {number} [p.tariff] 単価（円/kWh、空欄=31）
 * @param {number} [p.years]  差額を出す年数（空欄=10）
 */
export function kadenKaikae(p = {}) {
  const oldKwh = req(p.oldKwh);
  const newKwh = req(p.newKwh);
  const price = req(p.price);
  if (oldKwh === null) return NG("今の家電の年間消費電力量（kWh/年）を入れてください。");
  if (newKwh === null) return NG("新しい家電の年間消費電力量（kWh/年）を入れてください。");
  if (price === null) return NG("新しい家電の価格を入れてください。");
  const tariff = opt(p.tariff, DEFAULT_TARIFF);
  const years = opt(p.years, 10);
  if (!(oldKwh >= 0)) return NG("今の年間消費電力量は 0 以上の数で入れてください。");
  if (!(newKwh >= 0)) return NG("新しい年間消費電力量は 0 以上の数で入れてください。");
  if (!(price >= 0)) return NG("価格は 0 以上の数で入れてください。");
  if (!(tariff >= 0)) return NG("電気料金の単価は 0 以上の数で入れてください。");
  if (!(years > 0)) return NG("年数は 0 より大きい数で入れてください。");

  const diffKwh = oldKwh - newKwh;
  const oldCost = oldKwh * tariff;
  const newCost = newKwh * tariff;
  const annualSaving = diffKwh * tariff;
  const saves = annualSaving > 0;
  return {
    valid: true,
    tariff,
    diffKwh,
    oldCost,
    newCost,
    annualSaving, // 負なら新しい方が電気代が高い
    saves,
    paybackYears: saves ? price / annualSaving : null,
    paybackMonths: saves ? (price / annualSaving) * 12 : null,
    years,
    savingOverYears: annualSaving * years, // 電気代の差の累計
    netOverYears: annualSaving * years - price, // 購入費を引いた差額（プラスなら得）
    free: price === 0,
  };
}

export function roundTo(n, digits = 0) {
  if (!Number.isFinite(n)) return NaN;
  const k = 10 ** digits;
  return Math.round(Math.round(n * k * 1e6) / 1e6) / k;
}
