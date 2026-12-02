// 3Dプリント原価計算（純粋関数。ブラウザと Node の両方で使う）
// 式の考え方は BOOTH「3Dプリント原価計算・見積・在庫管理シート」と同じ：
//   失敗込みの造形費 = (材料費 + 電気代 + 償却費 + 消耗品費) ÷ (1 − ロス率)

export const MAX_LOSS = 0.9; // ロス率の上限（BOOTH版と同じ。これ以上は式が発散するため）

// 任意項目：空欄・未入力・NaN は 0 として扱う。数値以外の文字は NaN（= 不正）。
function opt(v) {
  if (v === undefined || v === null || v === "") return 0;
  const n = Number(v);
  return Number.isNaN(n) ? NaN : n;
}
// 必須項目：空欄・NaN は NaN（= 結果を出さない）
function req(v) {
  if (v === undefined || v === null || v === "") return NaN;
  return Number(v);
}

const NG = (reason) => ({ valid: false, reason });

/**
 * 1個あたりの原価を計算する。使用量・プリント時間は「1個分」の値。
 * @param {object} p
 * @param {number} p.spoolPrice   フィラメント1巻の価格（円）【必須・0より大きい】
 * @param {number} p.spoolWeight  1巻の重さ（g）【必須・0より大きい】
 * @param {number} p.usedG        1個あたりの使用量（g。スライサー表示値）【必須・0より大きい】
 * @param {number} [p.lossPct]    失敗・サポート等のロス率（%、0〜90。空欄=0）
 * @param {number} [p.hours]      プリント時間の「時間」部分（空欄=0）
 * @param {number} [p.minutes]    プリント時間の「分」部分（空欄=0）
 * @param {number} [p.watts]      平均消費電力（W。空欄=0）
 * @param {number} [p.tariff]     電気料金単価（円/kWh。空欄=0）
 * @param {number} [p.machinePrice] プリンター本体価格（円。空欄=償却なし）
 * @param {number} [p.machineLifeH] 想定稼働時間（h。本体価格を入れたら必要）
 * @param {number} [p.consumablePerH] ノズル等の消耗品費（円/時間。空欄=0）
 * @param {number} [p.packaging]  梱包材など1個あたりの固定費（円。空欄=0）
 * @param {number} [p.qty]        個数（空欄=1）
 * @param {number} [p.marginPct]  目標利益率（%、販売価格に対する割合。空欄=価格目安を出さない）
 * @param {number} [p.feePct]     販売手数料率（%。空欄=0）
 * @param {number} [p.roundUnit]  販売価格の切り上げ単位（円。既定10）
 */
export function printCost(p = {}) {
  const spoolPrice = req(p.spoolPrice);
  const spoolWeight = req(p.spoolWeight);
  const usedG = req(p.usedG);
  if (!(spoolPrice > 0) || !(spoolWeight > 0) || !(usedG > 0)) {
    return NG("フィラメントの価格・1巻の重さ・使用量を入れてください。");
  }

  const loss = opt(p.lossPct) / 100;
  const hoursIn = opt(p.hours);
  const minutesIn = opt(p.minutes);
  const watts = opt(p.watts);
  const tariff = opt(p.tariff);
  const machinePrice = opt(p.machinePrice);
  const machineLifeH = opt(p.machineLifeH);
  const consumablePerH = opt(p.consumablePerH);
  const packaging = opt(p.packaging);
  const qty = p.qty === undefined || p.qty === null || p.qty === "" || Number.isNaN(Number(p.qty)) ? 1 : Number(p.qty);
  const margin = opt(p.marginPct) / 100;
  const fee = opt(p.feePct) / 100;
  const roundUnit = p.roundUnit > 0 ? Number(p.roundUnit) : 10;

  for (const v of [loss, hoursIn, minutesIn, watts, tariff, machinePrice, machineLifeH, consumablePerH, packaging, margin, fee]) {
    if (!(v >= 0)) return NG("0以上の数値を入れてください。");
  }
  if (loss > MAX_LOSS) return NG("ロス率は 0〜90% で入れてください。");
  if (!(qty >= 1) || !Number.isInteger(qty)) return NG("個数は 1 以上の整数で入れてください。");

  const hours = hoursIn + minutesIn / 60; // プリント時間（h）

  const pricePerG = spoolPrice / spoolWeight;
  const material = pricePerG * usedG;
  const kwh = (watts / 1000) * hours;
  const electricity = kwh * tariff;
  const depPerH = machinePrice > 0 && machineLifeH > 0 ? machinePrice / machineLifeH : 0;
  const depreciation = depPerH * hours;
  const consumable = consumablePerH * hours;

  const base = material + electricity + depreciation + consumable; // ロス前
  const withLoss = base / (1 - loss); // ロスを織り込んだ造形費
  const lossAmount = withLoss - base;
  const perPiece = withLoss + packaging; // 1個あたりの原価
  const total = perPiece * qty;

  const warnings = [];
  if (hours === 0) warnings.push("プリント時間が 0 のため、電気代・償却費・消耗品費は 0 円です。");
  if (machinePrice > 0 && !(machineLifeH > 0)) warnings.push("本体価格を入れた場合は、想定稼働時間も入れないと償却費が計算できません（0円で計算しています）。");

  const out = {
    valid: true,
    pricePerG,
    hours,
    kwh,
    material,
    electricity,
    depreciation,
    consumable,
    lossAmount,
    packaging,
    perPiece,
    qty,
    total,
    warnings,
    price: null, // 販売価格の目安
  };

  // 販売価格の目安：原価 ÷ (1 − 手数料率 − 利益率) を切り上げ。利益率が空欄なら出さない。
  if (margin > 0) {
    if (fee + margin >= 1) {
      out.price = { ok: false, reason: "手数料率＋利益率が 100% 以上です。見直してください。" };
    } else {
      const raw = perPiece / (1 - fee - margin);
      const sell = Math.ceil(raw / roundUnit - 1e-9) * roundUnit;
      const feeYen = sell * fee;
      const profit = sell - feeYen - perPiece;
      out.price = { ok: true, sell, feeYen, profit, profitRate: sell > 0 ? profit / sell : 0, profitTotal: profit * qty, sellTotal: sell * qty };
    }
  }
  return out;
}
