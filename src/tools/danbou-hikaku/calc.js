// 暖房費の比較（純粋関数。ブラウザと Node の両方で使う）
//   同じ熱量（1kWh＝3.6MJ）を得るための費用を、熱源ごとに比べる。
//   費用（円/kWh分の熱）＝ 単価 ÷（1単位あたりの熱量 × 効率 ÷ 3.6）

export const MJ_PER_KWH = 3.6;

// 既定値（出典は meta.json の sources とページ本文）
export const DEFAULTS = {
  elecPrice: 31, // 円/kWh：全国家庭電気製品公正取引協議会の目安単価（税込）
  keroPrice: 148.4, // 円/L：資源エネルギー庁 石油製品価格調査 灯油 店頭 全国平均（2026-12-21 調査）
  keroHeat: 36.6, // MJ/L：資源エネルギー庁 標準発熱量（2023年度改訂）灯油（総発熱量）
  gasPrice: 184.03, // 円/m3：東京ガス 2027年1月検針分 料金表B 調整単位料金（税込・補助金適用後）
  gasHeat: 45, // MJ/m3：東京ガス（東京地区等）の標準家庭の熱量表記
  lpgKgPerM3: 1.99, // kg/m3：日本LPガス協会 プロパン 1m3＝1.99kg（省エネ法・温対法のエネルギー使用量把握用）
  lpgHeatMjKg: 51.24, // MJ/kg：日本LPガス協会 プロパンの単位発熱量（1.99kg/m3 と同じ資料・同じプロパン基準でそろえる）
  // 以下は「目安（仮定）」。公式に断定できる値がないため、利用者が書き換える
  cop: 3, // エアコン暖房の COP（仮定）
  keroEff: 100, // %：開放式の石油ファンヒーターで、燃焼熱がほぼ室内に出ると仮定
  gasEff: 100, // %：開放式のガスファンヒーターで、同上の仮定
  lpgEff: 100, // %：同上
  heaterEff: 100, // %：電気ヒーター（消費電力がすべて熱になる）
  powerKw: 2, // kW：必要な暖房能力（例）
};

const empty = (v) => v === undefined || v === null || v === "";

// 必須：空欄は null、数字でなければ NaN
function val(v) {
  if (empty(v)) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : NaN;
}

// 熱源1つの費用。price＝単価、unitHeatMJ＝単価の単位あたり熱量（MJ）、eff＝効率（%）
function perKwh(price, unitHeatMJ, effPct) {
  const heatKwh = (unitHeatMJ * (effPct / 100)) / MJ_PER_KWH; // 単価の単位あたりに得られる熱（kWh）
  return price / heatKwh;
}

/**
 * @param {object} p  すべて任意。空欄の項目（価格など）は、その熱源を「未入力」にする
 * @param {number} p.powerKw   必要な暖房能力（kW）
 * @param {number} p.elecPrice 電気単価（円/kWh）。エアコン・電気ヒーターに使う
 * @param {number} p.cop       エアコン暖房の COP（0より大きい）
 * @param {number} p.heaterEff 電気ヒーターの効率（%）
 * @param {number} p.keroPrice 灯油（円/L）, p.keroHeat（MJ/L）, p.keroEff（%）
 * @param {number} p.gasPrice  都市ガス（円/m3）, p.gasHeat（MJ/m3）, p.gasEff（%）
 * @param {number} p.lpgPrice  LPガス（円/m3）, p.lpgKgPerM3（kg/m3）, p.lpgHeatMjKg（MJ/kg）, p.lpgEff（%）
 * @returns {{valid:boolean, rows:Array}}
 *   rows[]：{ key, name, status:"ok"|"missing"|"error", perKwh, perMJ, perHour, ratio, note }
 */
export function compare(p = {}) {
  const powerKw = val(p.powerKw);
  if (powerKw !== null && !(powerKw > 0)) return { valid: false, reason: "必要な暖房能力（kW）は 0 より大きい数で入れてください。" };

  const effOk = (e) => e > 0 && e <= 100;
  const defs = [
    {
      key: "aircon",
      name: "エアコン（暖房）",
      needs: [["elecPrice", "電気単価"], ["cop", "COP"]],
      check: (v) => (v.cop > 0 ? null : "COP は 0 より大きい数で入れてください。"),
      cost: (v) => v.elecPrice / v.cop,
    },
    {
      key: "electric",
      name: "電気ヒーター（電気ストーブなど）",
      needs: [["elecPrice", "電気単価"], ["heaterEff", "効率"]],
      check: (v) => (effOk(v.heaterEff) ? null : "効率は 0 より大きく 100 以下（%）で入れてください。"),
      cost: (v) => perKwh(v.elecPrice, MJ_PER_KWH, v.heaterEff),
    },
    {
      key: "kerosene",
      name: "灯油（石油ファンヒーター・ストーブ）",
      needs: [["keroPrice", "灯油の価格"], ["keroHeat", "灯油の発熱量"], ["keroEff", "効率"]],
      check: (v) => (v.keroHeat > 0 && effOk(v.keroEff) ? null : "灯油の発熱量は 0 より大きく、効率は 0 より大きく 100 以下（%）で入れてください。"),
      cost: (v) => perKwh(v.keroPrice, v.keroHeat, v.keroEff),
    },
    {
      key: "citygas",
      name: "都市ガス（ガスファンヒーターなど）",
      needs: [["gasPrice", "都市ガスの単価"], ["gasHeat", "都市ガスの熱量"], ["gasEff", "効率"]],
      check: (v) => (v.gasHeat > 0 && effOk(v.gasEff) ? null : "都市ガスの熱量は 0 より大きく、効率は 0 より大きく 100 以下（%）で入れてください。"),
      cost: (v) => perKwh(v.gasPrice, v.gasHeat, v.gasEff),
    },
    {
      key: "lpg",
      name: "LPガス（プロパン・ファンヒーターなど）",
      needs: [["lpgPrice", "LPガスの単価"], ["lpgKgPerM3", "1m3あたりの kg"], ["lpgHeatMjKg", "LPガスの発熱量"], ["lpgEff", "効率"]],
      check: (v) =>
        v.lpgKgPerM3 > 0 && v.lpgHeatMjKg > 0 && effOk(v.lpgEff) ? null : "LPガスの kg/m3・発熱量は 0 より大きく、効率は 0 より大きく 100 以下（%）で入れてください。",
      cost: (v) => perKwh(v.lpgPrice, v.lpgKgPerM3 * v.lpgHeatMjKg, v.lpgEff), // 1m3 の熱量（MJ）＝ kg/m3 × MJ/kg
    },
  ];

  const rows = defs.map((d) => {
    const v = {};
    for (const [k, label] of d.needs) {
      const n = val(p[k]);
      if (n === null) return { key: d.key, name: d.name, status: "missing", note: `${label}を入れてください。` };
      if (Number.isNaN(n) || n < 0) return { key: d.key, name: d.name, status: "error", note: `${label}は 0 以上の数で入れてください。` };
      v[k] = n;
    }
    const ng = d.check(v);
    if (ng) return { key: d.key, name: d.name, status: "error", note: ng };
    const c = d.cost(v);
    return { key: d.key, name: d.name, status: "ok", perKwh: c, perMJ: c / MJ_PER_KWH, perHour: powerKw === null ? null : c * powerKw };
  });

  const oks = rows.filter((r) => r.status === "ok");
  const min = oks.length ? Math.min(...oks.map((r) => r.perKwh)) : null;
  for (const r of oks) r.ratio = min > 0 ? r.perKwh / min : null;
  return { valid: true, rows, cheapestKey: oks.length ? oks.find((r) => r.perKwh === min).key : null, hasPower: powerKw !== null };
}

// エアコンと燃料の費用が同じになる COP（電気単価 ÷ 燃料の1kWh の熱あたりの費用）。これより COP が高ければエアコンが安い
export function breakEvenCop(elecPrice, fuelPerKwh) {
  return elecPrice >= 0 && fuelPerKwh > 0 ? elecPrice / fuelPerKwh : NaN;
}

// 表示用の丸め
export function roundTo(n, digits = 0) {
  if (!Number.isFinite(n)) return NaN;
  const k = 10 ** digits;
  return Math.round(Math.round(n * k * 1e6) / 1e6) / k;
}
