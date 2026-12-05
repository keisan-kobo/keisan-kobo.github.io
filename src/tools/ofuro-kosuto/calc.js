// お風呂1回の水道代・ガス代（電気）（純粋関数。ブラウザと Node の両方で使う）
//   熱量（kJ）＝ 水の比熱 4.186kJ/(kg·K) × 水の質量（kg）× 温度差（K）　※水 1L ＝ 1kg とみなす

export const WATER_SPECIFIC_HEAT = 4.186; // kJ/(kg·K)
export const KJ_PER_KWH = 3600;

export const SOURCES = [
  { key: "citygas", name: "都市ガス" },
  { key: "lpg", name: "LPガス" },
  { key: "denki", name: "電気温水器" },
  { key: "ecocute", name: "エコキュート" },
];

// 既定値（出典は meta.json の sources とページ本文）
export const DEFAULTS = {
  volumeL: 200, // L：湯量の例
  waterTemp: 10, // ℃：例（季節・地域で変わる）
  hotTemp: 40, // ℃：例
  gasPrice: 184.03, // 円/m3：東京ガス 2027年1月検針分 料金表B 調整単位料金（税込、補助金適用後）
  gasHeat: 45, // MJ/m3：東京ガスの標準家庭の熱量表記
  lpgKgPerM3: 1.99, // kg/m3：日本LPガス協会
  lpgHeatMjKg: 51.24, // MJ/kg：日本LPガス協会 プロパンの単位発熱量（1.99kg/m3 と同じ資料・同じプロパン基準でそろえる）
  elecPrice: 31, // 円/kWh：全国家庭電気製品公正取引協議会 目安単価
  waterPrice: 333.3, // 円/m3：東京都23区 1か月21〜30m3 のランク 上水道163円＋下水道140円、×1.10（税込）
  // 以下は「目安（仮定）」
  eff: { citygas: 80, lpg: 80, denki: 100 }, // %
  cop: 3, // エコキュートの COP（仮定）
};

const empty = (v) => v === undefined || v === null || v === "";
const NG = (reason) => ({ valid: false, reason });
function opt(v, dflt) {
  if (empty(v)) return dflt;
  const n = Number(v);
  return Number.isFinite(n) ? n : NaN;
}

// 水 L リットルを温度 from → to に温める熱量（kJ）
export function heatKJ(liters, fromC, toC) {
  return WATER_SPECIFIC_HEAT * liters * (toC - fromC);
}

/**
 * お風呂1回（＋追い焚き・シャワー）の費用。
 * @param {object} p
 * @param {string} p.source     "citygas" | "lpg" | "denki" | "ecocute"
 * @param {number} p.volumeL    湯量（L）【必須・0より大きい】
 * @param {number} p.waterTemp  水温（℃）【必須】
 * @param {number} p.hotTemp    お湯の温度（℃）【必須・水温より高い】
 * @param {number} [p.reheatRise] 追い焚きで上げる温度（℃、空欄=0）。浴槽の湯量に対して熱だけ足す（水は増えない）
 * @param {number} [p.showerLpm]  シャワーの流量（L/分、空欄=0）
 * @param {number} [p.showerMin]  シャワーの時間（分、空欄=0）
 * @param {number} [p.showerTemp] シャワーの温度（℃、空欄ならお湯の温度）
 * @param {number} [p.times]    1か月の回数（空欄=30）
 * @param {number} p.eff        給湯器の効率（%、ガス・LPガス・電気温水器）
 * @param {number} p.cop        エコキュートの COP
 * @param {number} p.gasPrice, p.gasHeat           都市ガス（円/m3, MJ/m3）
 * @param {number} p.lpgPrice, p.lpgKgPerM3, p.lpgHeatMjKg   LPガス（円/m3, kg/m3, MJ/kg）
 * @param {number} p.elecPrice  電気（円/kWh）
 * @param {number} [p.waterPrice] 水道料金（上下水道合計、円/m3）。空欄なら水道代は出さない
 */
export function bathCost(p = {}) {
  const source = p.source;
  if (!SOURCES.some((s) => s.key === source)) return NG("熱源を選んでください。");
  const volumeL = opt(p.volumeL, null);
  const waterTemp = opt(p.waterTemp, null);
  const hotTemp = opt(p.hotTemp, null);
  if (volumeL === null) return NG("湯量（L）を入れてください。");
  if (waterTemp === null) return NG("水温を入れてください。");
  if (hotTemp === null) return NG("お湯の温度を入れてください。");
  if (!(volumeL > 0)) return NG("湯量は 0 より大きい数で入れてください。");
  if (!Number.isFinite(waterTemp) || !Number.isFinite(hotTemp)) return NG("水温・お湯の温度は数で入れてください。");
  if (!(hotTemp > waterTemp)) return NG("お湯の温度は水温より高くしてください。");
  if (hotTemp > 100 || waterTemp < 0) return NG("水温は 0℃ 以上、お湯の温度は 100℃ 以下で入れてください。");

  const reheatRise = opt(p.reheatRise, 0);
  const showerLpm = opt(p.showerLpm, 0);
  const showerMin = opt(p.showerMin, 0);
  const showerTemp = opt(p.showerTemp, hotTemp);
  const times = opt(p.times, 30);
  if (!(reheatRise >= 0 && reheatRise <= 60)) return NG("追い焚きで上げる温度は 0〜60℃ で入れてください。");
  if (!(showerLpm >= 0 && showerMin >= 0)) return NG("シャワーの流量と時間は 0 以上で入れてください。");
  const showerOn = showerLpm * showerMin > 0;
  if (showerOn && !(Number.isFinite(showerTemp) && showerTemp > waterTemp && showerTemp <= 100)) return NG("シャワーの温度は水温より高く 100℃ 以下で入れてください。");
  if (!(times >= 0 && times <= 31 && Number.isFinite(times))) return NG("1か月の回数は 0〜31 で入れてください。");

  const waterPrice = empty(p.waterPrice) ? null : Number(p.waterPrice);
  if (waterPrice !== null && !(Number.isFinite(waterPrice) && waterPrice >= 0)) return NG("水道料金は 0 以上の数で入れてください。");

  // 熱量（kJ）
  const showerL = showerOn ? showerLpm * showerMin : 0;
  const kjBath = heatKJ(volumeL, waterTemp, hotTemp);
  const kjReheat = WATER_SPECIFIC_HEAT * volumeL * reheatRise;
  const kjShower = showerOn ? heatKJ(showerL, waterTemp, showerTemp) : 0;
  const kjTotal = kjBath + kjReheat + kjShower;

  // 燃料・電力 1 単位あたりの費用（円/kJ の熱）を、熱源ごとに出す
  let yenPerKJ; // 1kJ の熱を得るための費用
  let unit;
  let usedPerKJ; // 1kJ の熱を得るための使用量（m3 または kWh）
  const eff = Number(p.eff);
  const fail = (msg) => NG(msg);
  if (source === "citygas") {
    const price = opt(p.gasPrice, null), heat = opt(p.gasHeat, null);
    if (price === null) return fail("都市ガスの単価（円/m³）を入れてください。");
    if (heat === null) return fail("都市ガスの熱量（MJ/m³）を入れてください。");
    if (!(price >= 0) || !(heat > 0)) return fail("都市ガスの単価は 0 以上、熱量は 0 より大きい数で入れてください。");
    if (!(eff > 0 && eff <= 100)) return fail("給湯器の効率は 0 より大きく 100 以下（%）で入れてください。");
    usedPerKJ = 1 / (heat * 1000 * (eff / 100));
    yenPerKJ = usedPerKJ * price;
    unit = "m³";
  } else if (source === "lpg") {
    const price = opt(p.lpgPrice, null), kg = opt(p.lpgKgPerM3, null), mj = opt(p.lpgHeatMjKg, null);
    if (price === null) return fail("LPガスの単価（円/m³）を入れてください。");
    if (kg === null || mj === null) return fail("LPガスの kg/m³ と発熱量（MJ/kg）を入れてください。");
    if (!(price >= 0) || !(kg > 0) || !(mj > 0)) return fail("LPガスの単価は 0 以上、kg/m³・発熱量は 0 より大きい数で入れてください。");
    if (!(eff > 0 && eff <= 100)) return fail("給湯器の効率は 0 より大きく 100 以下（%）で入れてください。");
    usedPerKJ = 1 / (kg * mj * 1000 * (eff / 100));
    yenPerKJ = usedPerKJ * price;
    unit = "m³";
  } else {
    const price = opt(p.elecPrice, null);
    if (price === null) return fail("電気単価（円/kWh）を入れてください。");
    if (!(price >= 0)) return fail("電気単価は 0 以上の数で入れてください。");
    let ratio; // 電力 1kWh あたりに得られる熱（kWh）
    if (source === "denki") {
      if (!(eff > 0 && eff <= 100)) return fail("電気温水器の効率は 0 より大きく 100 以下（%）で入れてください。");
      ratio = eff / 100;
    } else {
      const cop = opt(p.cop, null);
      if (cop === null) return fail("エコキュートの COP を入れてください。");
      if (!(cop > 0)) return fail("COP は 0 より大きい数で入れてください。");
      ratio = cop;
    }
    usedPerKJ = 1 / (KJ_PER_KWH * ratio);
    yenPerKJ = usedPerKJ * price;
    unit = "kWh";
  }

  const bathWaterM3 = volumeL / 1000;
  const showerWaterM3 = showerL / 1000;
  const waterBath = waterPrice === null ? null : bathWaterM3 * waterPrice;
  const waterShower = waterPrice === null ? null : showerWaterM3 * waterPrice;
  const energyBath = kjBath * yenPerKJ;
  const energyReheat = kjReheat * yenPerKJ;
  const energyShower = kjShower * yenPerKJ;
  const energyTotal = energyBath + energyReheat + energyShower;
  const waterTotal = waterPrice === null ? null : waterBath + waterShower;
  const total = waterTotal === null ? null : energyTotal + waterTotal;
  return {
    valid: true,
    source,
    unit,
    kjBath,
    kjReheat,
    kjShower,
    kjTotal,
    kwhBath: kjBath / KJ_PER_KWH,
    kwhTotal: kjTotal / KJ_PER_KWH,
    usedBath: kjBath * usedPerKJ, // 風呂のお湯づくりに使う m3 または kWh
    usedTotal: kjTotal * usedPerKJ,
    bathWaterM3,
    showerWaterM3,
    energyBath,
    energyReheat,
    energyShower,
    energyTotal,
    waterBath,
    waterShower,
    waterTotal,
    hasWater: waterPrice !== null,
    total, // 水道代まで含めた1回の合計（水道料金が空欄なら null）
    month: total === null ? null : total * times,
    monthEnergy: energyTotal * times,
    times,
  };
}

// 表示用の丸め
export function roundTo(n, digits = 0) {
  if (!Number.isFinite(n)) return NaN;
  const k = 10 ** digits;
  return Math.round(Math.round(n * k * 1e6) / 1e6) / k;
}
