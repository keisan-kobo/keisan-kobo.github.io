// 上場株式等（株・投資信託）の売却益・配当の税金（20.315%）と、損益通算・繰越控除で取り戻せる額の目安（純粋関数）
// 令和8年分（2026年分）。根拠：国税庁 タックスアンサー No.1463・No.1474・No.1330・No.1476（令和8年4月1日現在法令等）。金額は円。
// 扱わない：NISA 口座の取引（非課税で、損益通算・繰越もできない）、配当控除・総合課税の選択、一般株式等（非上場株式）、大口株主の配当。

export const INCOME_RATE = 0.15; // 所得税 15%
export const FUKKO_RATE = 0.021; // 復興特別所得税：基準所得税額の 2.1%（所得税の率にすると 15.315%）
export const RESIDENT_RATE = 0.05; // 住民税 5%（道府県民税 2%・市町村民税 3%）
export const CARRY_YEARS = 3; // 譲渡損失の繰越控除は翌年以後 3年間

const empty = (v) => v === undefined || v === null || v === "";
const NG = (reason) => ({ valid: false, reason });

/** 所得税（復興特別所得税込み）と住民税。x は課税対象の金額（0 以下は 0 円）。円未満切り捨て。 */
export function taxOn(x) {
  const a = Math.max(0, Math.floor(x));
  const base = Math.floor(a * INCOME_RATE);
  const fukko = Math.floor(base * FUKKO_RATE);
  const income = base + fukko;
  const resident = Math.floor(a * RESIDENT_RATE);
  return { income, resident, total: income + resident };
}

function num(v, def, { allowNeg = false } = {}) {
  if (empty(v)) return def;
  const n = Number(v);
  if (!Number.isFinite(n)) return NaN;
  if (!allowNeg && n < 0) return NaN;
  return n;
}

/**
 * @param {object} p
 * @param {number} [p.gainWithheld]  特定口座（源泉徴収あり）の年間の譲渡損益（損失は負の数。空欄=0）
 * @param {number} [p.gainOther]     特定口座（源泉徴収なし）・一般口座の年間の譲渡損益（損失は負の数。空欄=0）
 * @param {number} [p.dividend]      上場株式等の配当・分配金（税引き前。申告分離課税で申告するもの。空欄=0）
 * @param {boolean} [p.dividendInAccount] 配当を特定口座（源泉徴収あり）に受け入れている（口座内で譲渡損失と通算済み）
 * @param {number} [p.carry]         繰り越している譲渡損失の合計（過去3年分。空欄=0）
 */
export function estimate(p = {}) {
  const g1 = num(p.gainWithheld, 0, { allowNeg: true });
  const g2 = num(p.gainOther, 0, { allowNeg: true });
  const d = num(p.dividend, 0);
  const carry = num(p.carry, 0);
  if ([g1, g2, d, carry].some(Number.isNaN)) return NG("数字で入れてください（配当と繰越損失は 0 以上、売却損益は損失ならマイナス）。");
  const inAcc = Boolean(p.dividendInAccount);

  // 年末までに源泉徴収された額（特定口座・源泉徴収あり、および配当の源泉徴収）
  const withheldBase = inAcc ? Math.max(0, g1 + d) : Math.max(0, g1) + d;
  const withheld = taxOn(withheldBase);

  // 申告した場合：損益通算（譲渡損益＋配当）→ 繰越損失の控除 → 課税
  const pool = g1 + g2 + d;
  const afterCarry = pool - carry;
  const taxable = Math.floor(Math.max(0, afterCarry) / 1000) * 1000; // 課税標準は千円未満切り捨て（所得税：確定申告の手引き、住民税：地方税法20条の4の2）
  const tax = taxOn(taxable);
  // 翌年以後に繰り越せる損失（通算しても残る分＋まだ使っていない繰越分）
  const carryOut = pool < 0 ? carry - pool : Math.max(0, carry - pool);

  // 損も繰越もないときの差は、千円未満の切り捨てだけ。取り戻せる額とは言わない
  const roundingOnly = g1 >= 0 && g2 >= 0 && carry === 0 && withheld.total > tax.total;
  const incomeDiff = roundingOnly ? 0 : withheld.income - tax.income; // 正＝所得税の還付の目安、負＝追加で納める目安
  const residentDiff = roundingOnly ? 0 : withheld.resident - tax.resident; // 住民税側の差（住民税は市区町村での精算）
  return {
    valid: true,
    g1,
    g2,
    d,
    carry,
    pool,
    taxable,
    tax,
    withheld,
    incomeDiff,
    residentDiff,
    totalDiff: incomeDiff + residentDiff,
    carryOut,
  };
}
