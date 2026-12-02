// 猫の年齢の人間換算（純粋関数）
//
// 環境省パンフレットの換算表（小・中型犬、猫の列）：1歳＝15歳、2歳＝24歳、以降 1年ごとに＋4歳（17歳＝84歳）。
// 表は整数の年齢だけなので、その間（1〜2歳、2歳以降の端数）は直線でつなぐ。
// 1歳未満（月齢）は、資料に表がないため「0か月＝0歳、12か月＝15歳」を直線でつないだ概算。
// ライフステージは 2021 AAHA/AAFP Feline Life Stage Guidelines の区分。

export const MAX_YEARS = 30;
// 表の元データ（環境省）。年齢→人間換算（歳）
export const TABLE = [15, 24, 28, 32, 36, 40, 44, 48, 52, 56, 60, 64, 68, 72, 76, 80, 84];
export const TABLE_MAX_YEARS = TABLE.length; // 17

function round6(x) {
  return Math.round(x * 1e6) / 1e6;
}

/** 猫の年齢（年・小数可）→ 人間換算（歳）。0〜MAX_YEARS 以外は NaN。 */
export function humanYears(catYears) {
  if (!Number.isFinite(catYears) || catYears < 0 || catYears > MAX_YEARS) return NaN;
  if (catYears <= 1) return round6(15 * catYears);
  if (catYears <= 2) return round6(15 + 9 * (catYears - 1));
  return round6(24 + 4 * (catYears - 2));
}

/** 年・か月 → 月数。年0以上の整数、月0〜11の整数。 */
export function toMonths(years, months) {
  const y = Number.isFinite(years) ? years : 0;
  const m = Number.isFinite(months) ? months : 0;
  if (!Number.isInteger(y) || !Number.isInteger(m) || y < 0 || m < 0 || m > 11) return NaN;
  const total = y * 12 + m;
  return total === 0 ? NaN : total;
}

/** 月数から計算。 */
export function fromMonths(totalMonths) {
  const ok = Number.isInteger(totalMonths) && totalMonths >= 1 && totalMonths <= MAX_YEARS * 12;
  if (!ok) return { valid: false, human: NaN, catYears: NaN, stage: null, inTable: false, byMonthEstimate: false };
  const catYears = totalMonths / 12;
  return {
    valid: true,
    catYears,
    human: humanYears(catYears),
    stage: lifeStage(catYears),
    // 整数の年齢で 17歳以下なら環境省の表そのまま
    inTable: catYears >= 1 && catYears <= TABLE_MAX_YEARS && Number.isInteger(catYears),
    byMonthEstimate: catYears < 1,
    beyondTable: catYears > TABLE_MAX_YEARS,
  };
}

export const STAGES = [
  { key: "kitten", label: "子猫（キトン）", range: "生後〜1歳未満" },
  { key: "young", label: "若い成猫（ヤングアダルト）", range: "1歳〜6歳" },
  { key: "mature", label: "成猫（マチュアアダルト）", range: "7歳〜9歳" },
  { key: "senior", label: "高齢猫（シニア）", range: "10歳以上" },
];

/** AAHA/AAFP 2021 の区分（10歳は資料で重なるため、このツールではシニアに入れる）。 */
export function lifeStage(catYears) {
  if (!Number.isFinite(catYears) || catYears < 0) return null;
  const key = catYears < 1 ? "kitten" : catYears < 7 ? "young" : catYears < 10 ? "mature" : "senior";
  return STAGES.find((s) => s.key === key);
}
