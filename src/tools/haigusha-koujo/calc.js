// 配偶者控除・配偶者特別控除（令和8年分の所得税。住民税は扱わない）の目安（純粋関数。ブラウザと Node の両方で使う）
// 根拠：国税庁 No.1191（配偶者控除）/ No.1195（配偶者特別控除）。令和8年4月1日現在法令等。
//   令和8年分の所得要件は令和8年12月1日施行の改正による（配偶者の合計所得 62万円以下＝給与収入のみなら136万円以下）。
// 住民税（令和9年度）の控除額表は公式資料で直接確認できていないため、このツールでは扱わない（所得税のみ）。
// 金額はすべて円。

import { incomeTax, salaryIncome, estimate } from "../shotokuzei/calc.js";

export { salaryIncome };

export const SPOUSE_LIMIT = 620000; // 配偶者控除の配偶者の合計所得の上限（令和8年分）
export const SPECIAL_LIMIT = 1330000; // 配偶者特別控除の配偶者の合計所得の上限
export const SELF_LIMIT = 10000000; // 本人の合計所得の上限
export const FUKKO = 0.021;
export const RESIDENT_RATE = 0.1;

// 本人の合計所得の区分（上限）→ 列番号 0:900万円以下 1:950万円以下 2:1,000万円以下
export function selfBand(selfIncome) {
  if (selfIncome <= 9000000) return 0;
  if (selfIncome <= 9500000) return 1;
  if (selfIncome <= SELF_LIMIT) return 2;
  return -1;
}

// 配偶者控除（一般 / 老人控除対象配偶者）。国税庁 No.1191（所得税）。
export const SPOUSE_TAX = { general: [380000, 260000, 130000], elder: [480000, 320000, 160000] };

// 配偶者特別控除（配偶者の合計所得の上限, [900万以下, 950万以下, 1000万以下]）。国税庁 No.1195。
export const SPECIAL_TAX = [
  { upTo: 950000, v: [380000, 260000, 130000] },
  { upTo: 1000000, v: [360000, 240000, 120000] },
  { upTo: 1050000, v: [310000, 210000, 110000] },
  { upTo: 1100000, v: [260000, 180000, 90000] },
  { upTo: 1150000, v: [210000, 140000, 70000] },
  { upTo: 1200000, v: [160000, 110000, 60000] },
  { upTo: 1250000, v: [110000, 80000, 40000] },
  { upTo: 1300000, v: [60000, 40000, 20000] },
  { upTo: 1330000, v: [30000, 20000, 10000] },
];

const empty = (v) => v === undefined || v === null || v === "";
const NG = (reason) => ({ valid: false, reason });
const floor1000 = (x) => Math.floor(x / 1000) * 1000;

function parseNonneg(v) {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : NaN;
}

/** 入力（所得 or 給与収入）から合計所得金額（円）を出す。 */
export function toIncome(basis, value) {
  if (empty(value)) return NG("金額を入れてください。");
  const n = parseNonneg(value);
  if (Number.isNaN(n)) return NG("0 以上の数で入れてください。");
  if (basis === "revenue") {
    const s = salaryIncome(n);
    return s.valid ? { valid: true, income: Math.floor(s.income), revenue: n } : s;
  }
  return { valid: true, income: Math.floor(n) };
}

/**
 * 控除額だけを求める。
 * @param {number} selfIncome   本人の合計所得金額
 * @param {number} spouseIncome 配偶者の合計所得金額
 * @param {boolean} elder       配偶者が12月31日時点で70歳以上
 */
export function deduction(selfIncome, spouseIncome, elder = false) {
  const band = selfBand(selfIncome);
  if (band < 0) return { kind: "none", reason: "self", tax: 0, band };
  if (spouseIncome <= SPOUSE_LIMIT) {
    const k = elder ? "elder" : "general";
    return { kind: "koujo", tax: SPOUSE_TAX[k][band], band };
  }
  if (spouseIncome > SPECIAL_LIMIT) return { kind: "none", reason: "spouse", tax: 0, band };
  const rowT = SPECIAL_TAX.find((r) => spouseIncome <= r.upTo);
  return { kind: "tokubetsu", tax: rowT.v[band], band };
}

/** 所得控除の額から節税額の目安（所得税は復興特別所得税込み、住民税は所得割10%）。課税所得は控除前。 */
export function taxSaving(taxable, dedTax, dedRes) {
  const t = floor1000(Math.max(0, taxable));
  const withR = (x) => x + Math.floor(x * FUKKO);
  const before = withR(incomeTax(t));
  const after = withR(incomeTax(floor1000(Math.max(0, t - dedTax))));
  const incomeTaxSaving = before - after;
  const residentSaving = Math.floor(Math.min(dedRes, t) * RESIDENT_RATE);
  return { incomeTaxSaving, residentSaving, total: incomeTaxSaving + residentSaving };
}

/** 年収（任意）か課税所得（任意）から、控除前の課税所得を決める。年収は shotokuzei の目安計算（社会保険料は年収×15%）。 */
export function taxableBefore({ revenue, taxable }) {
  if (!empty(taxable)) {
    const n = parseNonneg(taxable);
    return Number.isNaN(n) ? NaN : floor1000(n);
  }
  if (!empty(revenue)) {
    const e = estimate({ revenue: Number(revenue) });
    return e.valid ? e.taxable : NaN;
  }
  return null;
}

/**
 * @param {object} p
 * @param {"income"|"revenue"} p.selfBasis   本人の入力が合計所得か給与収入か
 * @param {number} p.self                    本人の金額
 * @param {"income"|"revenue"} p.spouseBasis
 * @param {number} p.spouse                  配偶者の金額
 * @param {boolean} [p.elder]                配偶者が70歳以上
 * @param {number} [p.taxable]               本人の課税所得（控除前。任意）
 */
export function estimateSpouse(p = {}) {
  const me = toIncome(p.selfBasis, p.self);
  if (!me.valid) return NG("本人：" + me.reason);
  const sp = toIncome(p.spouseBasis, p.spouse);
  if (!sp.valid) return NG("配偶者：" + sp.reason);
  const d = deduction(me.income, sp.income, Boolean(p.elder));

  // 控除前の課税所得：直接入力 → 本人が給与収入ならその年収から目安 → なし
  let taxable = null;
  if (!empty(p.taxable)) taxable = taxableBefore({ taxable: p.taxable });
  else if (p.selfBasis === "revenue") taxable = taxableBefore({ revenue: me.revenue });
  if (Number.isNaN(taxable)) return NG("課税所得は 0 以上の数で入れてください。");
  const saving = taxable === null ? null : taxSaving(taxable, d.tax, 0);
  return {
    valid: true,
    selfIncome: me.income,
    spouseIncome: sp.income,
    elder: Boolean(p.elder),
    band: d.band,
    kind: d.kind,
    reason: d.reason,
    tax: d.tax,
    taxable,
    taxableIsEstimate: empty(p.taxable) && taxable !== null,
    saving,
  };
}
