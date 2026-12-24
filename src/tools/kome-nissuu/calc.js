// お米は何日もつ（純粋関数。ブラウザと Node の両方で使う）
//   もつ日数 ＝ 米（g）÷（人数 × 1人1日に食べる米 g）

// 農林水産省「令和7年度食料需給表（概算）」（2026年8月7日公表）の「米」：1人1日当たり供給純食料。
// 毎年8月ごろに新しい年度が出る。変えたら body.html の早見表・meta.json の説明文と FAQ も直す（テストで検出）
export const AVERAGE_G = 142.6;
export const AVERAGE_STAPLE_G = 137.5; // うち主食用（菓子・穀粉を含まない）
export const GOU_G = { seihaku: 150, musenmai: 160 }; // 1合（180mL）の重さ。農林水産省「米の調理特性」
export const RATIOS = [2.2, 2.3]; // 炊いたご飯の重さ ÷ 米の重さ
export const MONTH_DAYS = 30;

const NG = (reason) => ({ valid: false, reason });
const toNum = (v) => (v === undefined || v === null || v === "" ? NaN : Number(v));

/**
 * @param {object} p
 * @param {number} p.amount    お米の量
 * @param {"kg"|"gou"} [p.unit]  量の単位（初期値 kg）
 * @param {"seihaku"|"musenmai"} [p.kind]  米の種類（合と重さの換算だけに使う）
 * @param {number} p.people    人数（1〜20の整数）
 * @param {"average"|"own"} [p.mode]  食べる量の決め方
 * @param {number} [p.bowlG]   ご飯1回の量（炊いたあとのg）。own のとき必須
 * @param {number} [p.times]   1日の回数。own のとき必須
 * @param {number} [p.ratio]   ご飯と米の重さの比（2.2 か 2.3）
 */
export function rice(p = {}) {
  const kind = p.kind ?? "seihaku";
  const unit = p.unit ?? "kg";
  const mode = p.mode ?? "average";
  const gou = GOU_G[kind];
  if (!gou) return NG("米の種類を選んでください。");
  if (unit !== "kg" && unit !== "gou") return NG("お米の量の単位を選んでください。");
  const amount = toNum(p.amount);
  if (!(amount > 0)) return NG("お米の量を 0 より大きい数で入れてください。");
  const riceG = unit === "kg" ? amount * 1000 : amount * gou;
  if (riceG > 100000) return NG("お米の量は 100kg 以下で入れてください。");
  const people = toNum(p.people);
  if (!(Number.isInteger(people) && people >= 1 && people <= 20)) return NG("人数は 1〜20 の整数で入れてください。");

  let personG = AVERAGE_G;
  if (mode === "own") {
    const bowlG = toNum(p.bowlG);
    const times = toNum(p.times);
    const ratio = toNum(p.ratio ?? RATIOS[0]);
    if (!(bowlG >= 50 && bowlG <= 500)) return NG("ご飯1回の量は 50〜500g（炊いたあとの重さ）で入れてください。");
    if (!(Number.isInteger(times) && times >= 1 && times <= 6)) return NG("1日の回数は 1〜6 の整数で入れてください。");
    if (!RATIOS.includes(ratio)) return NG("ご飯と米の重さの比を選んでください。");
    personG = (bowlG * times) / ratio;
  } else if (mode !== "average") return NG("食べる量の決め方を選んでください。");

  const dayG = personG * people;
  const monthG = dayG * MONTH_DAYS;
  return {
    valid: true,
    riceG,
    riceGou: riceG / gou,
    personG,
    dayG,
    dayGou: dayG / gou,
    days: riceG / dayG,
    monthKg: monthG / 1000,
    monthGou: monthG / gou,
  };
}

// 表示用の丸め（四捨五入。計算の途中では使わない）
export function roundTo(n, digits = 0) {
  if (!Number.isFinite(n)) return NaN;
  const k = 10 ** digits;
  return Math.round(Math.round(n * k * 1e6) / 1e6) / k;
}
