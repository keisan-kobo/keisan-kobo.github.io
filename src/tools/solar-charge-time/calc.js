// ソーラーパネルの充電時間・1日の発電量の計算（純粋関数。ブラウザと Node の両方で使う）

// 天気の係数（晴天を 1 とした割合）。公式に数値が確認できたのは「くもり：晴天の 10〜30%」（BLUETTI）のみ。
// 晴天と快晴の区別、雨の数値は公式で確認できなかったため用意しない。
export const WEATHER = [
  { key: "sunny", label: "晴天（日射が強い時間帯）", factor: 1 },
  { key: "cloudy", label: "くもり（晴天の10〜30%の中間 20% で試算）", factor: 0.2 },
];

// 損失係数の既定値：Jackery・EcoFlow・BLUETTI の解説が計算例で 0.8 を使っている（熱・配線・変換などの損失）
export const DEFAULT_LOSS = 0.8;

// 向き・角度が悪い場合の目安（BLUETTI：向きが悪い・寝かせると 20〜40% 減 → 中間の 30% 減で試算）
export const ORIENTATION = [
  { key: "good", label: "太陽に向けて角度を調整", factor: 1 },
  { key: "poor", label: "向き・角度が悪い／地面に平置き（30%減で試算）", factor: 0.7 },
];

const isNum = (v) => v !== "" && v !== null && v !== undefined && Number.isFinite(Number(v));
const round6 = (x) => Math.round(x * 1e6) / 1e6;

/**
 * 係数（0 より大きく 1 以下）を掛け合わせる。どれかが不正なら NaN。
 */
export function combinedCoef(...factors) {
  let c = 1;
  for (const f of factors) {
    if (!isNum(f)) return NaN;
    const n = Number(f);
    if (!(n > 0 && n <= 1)) return NaN;
    c *= n;
  }
  return round6(c);
}

/**
 * 充電したい量（Wh）。容量 × (目標% − 現在%) ÷ 100。目標が現在以下なら 0。
 */
export function chargeAmountWh(capacityWh, fromPct, toPct) {
  if (!isNum(capacityWh) || !isNum(fromPct) || !isNum(toPct)) return NaN;
  const cap = Number(capacityWh);
  const from = Number(fromPct);
  const to = Number(toPct);
  if (!(cap > 0) || from < 0 || from > 100 || to < 0 || to > 100) return NaN;
  return round6((cap * Math.max(0, to - from)) / 100);
}

/**
 * ソーラーの出力と、電源に入る電力。
 *   panelW = 定格W × 枚数 × 係数（天候・角度・温度・損失をまとめた割合）
 *   usedW  = min(panelW, 入力上限W)   ← 上限を超えた分は充電に使われない
 * @param {number} ratedW パネル1枚の定格出力
 * @param {number} count 枚数（空欄は1）
 * @param {number} coef 係数（0 < coef ≤ 1）
 * @param {number|string} limitW ポータブル電源のソーラー入力上限（空欄・未指定は上限なし。0以下は不正）
 */
export function solarPower(ratedW, count, coef, limitW) {
  const bad = { ok: false, panelW: NaN, usedW: NaN, wastedW: NaN, limited: false };
  const c = count === "" || count === undefined || count === null ? 1 : Number(count);
  if (!isNum(ratedW) || !(Number(ratedW) > 0) || !(c >= 1) || !Number.isFinite(c)) return bad;
  if (!(coef > 0 && coef <= 1)) return bad;
  const panelW = Number(ratedW) * Math.floor(c) * coef;
  let usedW = panelW;
  if (limitW !== "" && limitW !== undefined && limitW !== null && !Number.isNaN(limitW)) {
    if (!(Number(limitW) > 0) || !Number.isFinite(Number(limitW))) return bad;
    usedW = Math.min(panelW, Number(limitW));
  }
  return { ok: true, panelW, usedW, wastedW: round6(panelW - usedW), limited: usedW < panelW };
}

/**
 * 充電に必要な「日射の強い時間帯の換算時間」（h）＝ 充電したい量 ÷ 電源に入る電力。
 * 0Wh なら 0。不正なら NaN。
 */
export function chargeHours(chargeWh, usedW) {
  if (!(Number(chargeWh) >= 0) || !isNum(chargeWh) || !(usedW > 0)) return NaN;
  return Number(chargeWh) / usedW;
}

/**
 * 1日の発電量の目安（Wh/日）＝ 電源に入る電力 × 日射の強い時間帯の換算時間（ピーク日射時間 h/日）。
 * 入力上限は電力（W）に掛かるので、上限適用後の usedW を使う。
 */
export function dailyEnergyWh(usedW, peakSunHours) {
  if (!(usedW > 0) || !isNum(peakSunHours) || !(Number(peakSunHours) > 0)) return NaN;
  return usedW * Number(peakSunHours);
}

/** 充電しきるまでの日数 ＝ 充電したい量 ÷ 1日の発電量 */
export function chargeDays(chargeWh, dailyWh) {
  if (!isNum(chargeWh) || !(Number(chargeWh) >= 0) || !(dailyWh > 0)) return NaN;
  return Number(chargeWh) / dailyWh;
}
