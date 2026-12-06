// スマホ・通信費の乗り換え比較（純粋関数。ブラウザと Node の両方で使う）
//   乗り換え先の期間総額 ＝ 月額の合計（最初の◯か月は特別料金）＋ 一時費用 − 一時的な特典
//   差額 ＝ 今の総額 − 乗り換え先の総額（プラスなら乗り換えたほうが安い）
//   回収月数 ＝ 毎月の差の累計が（一時費用 − 特典）に届く最初の月（以後も下回らない月）

export const DEFAULT_MONTHS = 24;
const MAX_MONTHS = 120;
const SEARCH_LIMIT = 1200; // 期間外の回収月数を探す上限（100年）

const empty = (v) => v === undefined || v === null || v === "";
const NG = (reason) => ({ valid: false, reason });
function opt(v, dflt) {
  if (empty(v)) return dflt;
  const n = Number(v);
  return Number.isFinite(n) ? n : NaN;
}

/** 累計差を見せる月（1・3・6・12 と 6か月ごと、最後は必ず含める） */
export function scheduleMonths(months) {
  const base = [1, 3, 6, 12];
  for (let m = 18; m <= months; m += 6) base.push(m);
  const out = base.filter((m) => m < months);
  out.push(months);
  return out;
}

/**
 * @param {object} p
 * @param {number} p.nowMonthly      今のプランの月額（円。家族分の合計でも可）【必須・0以上】
 * @param {number} p.newMonthly      乗り換え先の月額（円。特別料金の期間が終わったあと）【必須・0以上】
 * @param {number} [p.promoMonths]   乗り換え先の最初の特別料金の月数（空欄=0）
 * @param {number} [p.promoMonthly]  その期間の月額（promoMonths が 1 以上なら必須）
 * @param {number} [p.oneTime]       一時費用（解約金・事務手数料・端末代の差額など。空欄=0）
 * @param {number} [p.bonus]         一時的な特典（ポイント還元など。空欄=0）
 * @param {number} [p.months]        比べる月数（空欄=24、1〜120の整数）
 */
export function tsuushinhi(p = {}) {
  if (empty(p.nowMonthly)) return NG("今のプランの月額を入れてください。");
  if (empty(p.newMonthly)) return NG("乗り換え先の月額を入れてください。");
  const nowMonthly = Number(p.nowMonthly);
  const newMonthly = Number(p.newMonthly);
  const promoMonths = opt(p.promoMonths, 0);
  const oneTime = opt(p.oneTime, 0);
  const bonus = opt(p.bonus, 0);
  const months = opt(p.months, DEFAULT_MONTHS);
  if (!(nowMonthly >= 0) || !Number.isFinite(nowMonthly)) return NG("今のプランの月額は 0 以上の数で入れてください。");
  if (!(newMonthly >= 0) || !Number.isFinite(newMonthly)) return NG("乗り換え先の月額は 0 以上の数で入れてください。");
  if (!(promoMonths >= 0) || !Number.isInteger(promoMonths)) return NG("特別料金の月数は 0 以上の整数で入れてください。");
  let promoMonthly = 0;
  if (promoMonths > 0) {
    if (empty(p.promoMonthly)) return NG("特別料金の月額を入れてください（月数を入れた場合）。");
    promoMonthly = Number(p.promoMonthly);
    if (!(promoMonthly >= 0) || !Number.isFinite(promoMonthly)) return NG("特別料金の月額は 0 以上の数で入れてください。");
  }
  if (!(oneTime >= 0)) return NG("一時費用は 0 以上の数で入れてください。");
  if (!(bonus >= 0)) return NG("特典の額は 0 以上の数で入れてください。");
  if (!Number.isInteger(months) || months < 1 || months > MAX_MONTHS) return NG(`比べる月数は 1〜${MAX_MONTHS} の整数で入れてください。`);

  const costNew = (k) => (k <= promoMonths ? promoMonthly : newMonthly); // k か月目の月額
  const upfront = oneTime - bonus; // 先に出ていく差し引きの額（負なら特典のほうが多い）

  // 毎月の差（今 − 乗り換え先）の累計
  const cum = [0];
  let run = 0;
  for (let k = 1; k <= SEARCH_LIMIT; k++) {
    run += nowMonthly - costNew(k);
    cum.push(run);
  }

  let totalNewRunning = 0;
  for (let k = 1; k <= months; k++) totalNewRunning += costNew(k);
  const totalNow = nowMonthly * months;
  const totalNew = totalNewRunning + oneTime - bonus;
  const diff = totalNow - totalNew; // プラス＝乗り換えたほうが安い

  // 回収月数：累計差が upfront に届き、期間の終わりまで下回らない最初の月
  let paybackStatus; // "none"（回収する費用がない）/ "within" / "later"（期間外）/ "never"
  let paybackMonth = null;
  if (upfront <= 0) {
    paybackStatus = "none";
  } else {
    let lastBelow = 0;
    for (let k = 1; k <= months; k++) if (cum[k] < upfront - 1e-9) lastBelow = k;
    if (lastBelow < months) {
      paybackStatus = "within";
      paybackMonth = lastBelow + 1;
    } else {
      paybackStatus = "never";
      if (newMonthly < nowMonthly) {
        // 特別料金のあとは毎月の差がプラスで累計は増え続けるため、
        // 最後に upfront を下回った月の次が、以後下回らない最初の月になる
        let lastBelowAll = 0;
        for (let k = 1; k <= SEARCH_LIMIT; k++) if (cum[k] < upfront - 1e-9) lastBelowAll = k;
        if (lastBelowAll < SEARCH_LIMIT) {
          paybackStatus = "later";
          paybackMonth = lastBelowAll + 1;
        }
      }
    }
  }

  const rows = scheduleMonths(months).map((m) => ({
    month: m,
    totalNow: nowMonthly * m,
    totalNew: cum.length ? nowMonthly * m - cum[m] + upfront : 0,
    diff: cum[m] - upfront, // 一時費用・特典を含めた累計差（プラス＝乗り換えたほうが得）
  }));

  return {
    valid: true,
    months,
    totalNow,
    totalNew,
    totalNewRunning,
    upfront,
    diff,
    perMonth: diff / months,
    regularDiff: nowMonthly - newMonthly, // 特別料金のあとの毎月の差
    paybackStatus,
    paybackMonth,
    rows,
  };
}

export function roundTo(n, digits = 0) {
  if (!Number.isFinite(n)) return NaN;
  const k = 10 ** digits;
  return Math.round(Math.round(n * k * 1e6) / 1e6) / k;
}
