// ペット保険の保険金と保険料の比較（犬・猫）。足し算・かけ算・割り算だけ。公的な数値は使わない。
//
// 計算の順番（このツールの仮定。商品によって違う）：
//   1回あたり：(1回の費用 − 免責額) → 0未満は0 → × 補償割合（円未満切り捨て）→ 1回の限度額で頭打ち
//   種類ごと ：1回の保険金 × min(想定の回数, 年間回数の限度)
//   年間     ：3種類の合計 → 年間の限度額で頭打ち
// 端数：補償割合を掛けた額の円未満だけ切り捨て（補償割合は小数第2位まで）。
// 医療費の合計は、回数の限度に関係なく「想定の回数 × 1回の費用」の全部。
//
// 損益分岐の目安：想定の1回の費用を全部同じ倍率 m にしたとき、年間の保険金が年間の保険料に届く最小の倍率
//   を二分探索で探し、そのときの年間の医療費を返す（回数・免責・限度は固定。m は 1000 倍まで）。

export const KINDS = ["tsuin", "nyuin", "shujutsu"];
export const KIND_NAMES = { tsuin: "通院", nyuin: "入院", shujutsu: "手術" };
export const MAX_PREMIUM = 1e6; // 月額
export const MAX_COST = 1e7;
export const MAX_COUNT = 365;
export const MAX_MULT = 1000;

const blank = (v) => v === undefined || v === null || v === "" || (typeof v === "number" && Number.isNaN(v));
const bad = (reason) => ({ valid: false, reason });

/** 1回あたりの保険金。cost・deductible は整数の円、rate は％（小数第2位まで）、limit は null で限度なし。 */
export function perVisitPayout(cost, deductible, rate, limit) {
  const base = Math.max(0, cost - deductible);
  const hundredths = Math.round(rate * 100);
  let pay = Math.floor((base * hundredths) / 10000);
  if (limit !== null && limit !== undefined && pay > limit) pay = limit;
  return pay;
}

function core(p, mult) {
  const kinds = KINDS.map((key) => {
    const v = p.visits[key];
    const cost = mult === 1 ? v.cost : Math.round(v.cost * mult);
    const perVisit = perVisitPayout(cost, p.deductible, p.rate, p.perVisitLimit[key]);
    const lim = p.countLimit[key];
    const payCount = lim === null ? v.count : Math.min(v.count, lim);
    return { key, name: KIND_NAMES[key], count: v.count, cost, perVisit, payCount, payTotal: perVisit * payCount, medical: cost * v.count };
  });
  const beforeAnnual = kinds.reduce((a, k) => a + k.payTotal, 0);
  const payout = p.annualLimit !== null && beforeAnnual > p.annualLimit ? p.annualLimit : beforeAnnual;
  const medical = kinds.reduce((a, k) => a + k.medical, 0);
  return { kinds, beforeAnnual, payout, medical, annualCapped: payout < beforeAnnual };
}

function readNum(v, label, { int = true, min = 0, max, optional = false } = {}) {
  if (blank(v)) return optional ? { value: null } : { error: `${label}を入れてください。` };
  if (typeof v !== "number" || !Number.isFinite(v)) return { error: `${label}は数字で入れてください。` };
  if (int && !Number.isInteger(v)) return { error: `${label}は整数で入れてください。` };
  if (v < min) return { error: `${label}は${min}以上で入れてください。` };
  if (max !== undefined && v > max) return { error: `${label}は${max.toLocaleString("ja-JP")}以下で入れてください。` };
  return { value: v };
}

export function calcPetHoken(input = {}) {
  const p = { perVisitLimit: {}, countLimit: {}, visits: {} };
  let r = readNum(input.monthlyPremium, "月額保険料", { max: MAX_PREMIUM });
  if (r.error) return bad(r.error);
  p.monthlyPremium = r.value;

  r = readNum(input.rate, "補償割合", { int: false, max: 100 });
  if (r.error) return bad(r.error);
  if (Math.abs(r.value * 100 - Math.round(r.value * 100)) > 1e-6) return bad("補償割合は小数第2位までで入れてください。");
  p.rate = r.value;

  r = blank(input.deductible) ? { value: 0 } : readNum(input.deductible, "免責額", { max: MAX_COST });
  if (r.error) return bad(r.error);
  p.deductible = r.value;

  r = readNum(input.annualLimit, "年間の限度額", { optional: true, max: 1e9 });
  if (r.error) return bad(r.error);
  p.annualLimit = r.value;

  for (const key of KINDS) {
    const n = KIND_NAMES[key];
    r = readNum(input.perVisitLimit?.[key], `${n}の1回の限度額`, { optional: true, max: 1e9 });
    if (r.error) return bad(r.error);
    p.perVisitLimit[key] = r.value;
    r = readNum(input.countLimit?.[key], `${n}の年間回数の限度`, { optional: true, max: MAX_COUNT });
    if (r.error) return bad(r.error);
    p.countLimit[key] = r.value;
    const v = input.visits?.[key] ?? {};
    const c = blank(v.count) ? { value: 0 } : readNum(v.count, `${n}の年間回数`, { max: MAX_COUNT });
    if (c.error) return bad(c.error);
    const s = blank(v.cost) ? { value: 0 } : readNum(v.cost, `${n}の1回の費用`, { max: MAX_COST });
    if (s.error) return bad(s.error);
    p.visits[key] = { count: c.value, cost: s.value };
  }

  const c = core(p, 1);
  const annualPremium = p.monthlyPremium * 12;
  const diff = c.payout - annualPremium;
  const selfWithout = c.medical;
  const selfMedicalWith = c.medical - c.payout;
  const selfWith = selfMedicalWith + annualPremium;

  return {
    valid: true,
    kinds: c.kinds,
    beforeAnnual: c.beforeAnnual,
    annualCapped: c.annualCapped,
    payout: c.payout,
    annualPremium,
    diff,
    medical: c.medical,
    selfWithout,
    selfMedicalWith,
    selfWith,
    breakEven: breakEven(p, annualPremium),
  };
}

function breakEven(p, annualPremium) {
  if (annualPremium === 0) return { status: "none", reason: "保険料が0円のため、比べる必要がありません。" };
  const baseMedical = core(p, 1).medical;
  if (baseMedical === 0) return { status: "none", reason: "想定の医療費が0円のため、目安を出せません。" };
  if (core(p, MAX_MULT).payout < annualPremium) {
    return { status: "unreachable", reason: "この想定では、費用を大きくしても（1000倍まで）保険金が年間の保険料に届きません（限度額や補償割合などで頭打ち）。" };
  }
  let lo = 0;
  let hi = MAX_MULT;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (core(p, mid).payout >= annualPremium) hi = mid;
    else lo = mid;
  }
  const at = core(p, hi);
  return { status: "ok", multiplier: hi, medical: at.medical, payout: at.payout };
}
