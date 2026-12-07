// ローン残高から完済までの月数・利息の目安（元利均等で毎月一定額を返す前提）。純粋関数。金額は円。
// 端数：入力の金額は円未満を四捨五入。利息は毎月「残高×年利÷12」を円未満切り捨て（loan-hensai と同じ）。
// 最終回は「残高＋その月の利息」までで終わる（端数で少なくなる）。金融機関の処理とは異なる場合があり、結果は目安。
// 返済は「来月から毎月1回」、今月の残高が入力値と仮定する。上限は 600 か月（50年）。

export const MAX_MONTHS = 600;
const isBlank = (v) => v === undefined || v === null || v === "" || (typeof v === "number" && Number.isNaN(v));

/** 1本のシミュレーション。pay は毎月に払う総額（返済額＋上乗せ）。 */
export function runLoan(balance, annualRate, pay, limit = MAX_MONTHS) {
  const i = annualRate / 100 / 12;
  if (i > 0 && pay <= Math.floor(balance * i + 1e-9)) return { finishes: false, reason: "tooSmall" };
  let b = balance;
  let interestSum = 0;
  for (let m = 1; m <= limit; m++) {
    const interest = Math.floor(b * i + 1e-9);
    interestSum += interest;
    if (pay >= b + interest) {
      const last = b + interest;
      return { finishes: true, months: m, interest: interestSum, total: balance + interestSum, last };
    }
    b -= pay - interest;
  }
  return { finishes: false, reason: "tooLong" };
}

/** 今月 now={year,month(1-12)} から n か月後の年月 */
export function addMonths(now, n) {
  const idx = now.year * 12 + (now.month - 1) + n;
  return { year: Math.floor(idx / 12), month: (idx % 12) + 1 };
}

export function monthsText(n) {
  const y = Math.floor(n / 12);
  const r = n % 12;
  return (y ? y + "年" : "") + (r ? r + "か月" : y ? "" : "0か月");
}

/**
 * @param {object} p
 * @param {number} p.balance 借入残高（円）
 * @param {number} [p.rate]  年利（%）。空欄は 0
 * @param {number} p.payment 毎月の返済額（円）
 * @param {number} [p.extra] 毎月の上乗せ（円）。空欄は 0
 * @param {{year:number,month:number}} [p.now] 今月（既定は呼び出し側で渡す）
 */
export function calcKansai(p = {}) {
  const NG = (reason) => ({ valid: false, reason });
  if (isBlank(p.balance) || isBlank(p.payment)) return NG("借入残高と毎月の返済額を入れてください。");
  const balance = Math.round(Number(p.balance));
  const payment = Math.round(Number(p.payment));
  const rate = isBlank(p.rate) ? 0 : Number(p.rate);
  const extra = isBlank(p.extra) ? 0 : Math.round(Number(p.extra));
  if (!Number.isFinite(balance) || balance <= 0 || balance > 1e11) return NG("借入残高は 0 より大きい数（1000億円以下）で入れてください。");
  if (!Number.isFinite(payment) || payment <= 0 || payment > 1e11) return NG("毎月の返済額は 0 より大きい数で入れてください。");
  if (!Number.isFinite(rate) || rate < 0 || rate > 100) return NG("年利は 0〜100% で入れてください。");
  if (!Number.isFinite(extra) || extra < 0 || extra > 1e11) return NG("上乗せ額は 0 以上の数で入れてください。");

  const now = p.now;
  const withDate = (r) => (r.finishes && now ? { ...r, payoff: addMonths(now, r.months) } : r);
  const base = withDate(runLoan(balance, rate, payment));
  const result = { valid: true, balance, rate, payment, extra, base, plus: null };
  if (extra > 0) {
    const plus = withDate(runLoan(balance, rate, payment + extra));
    result.plus = plus;
    if (base.finishes && plus.finishes) {
      result.savedMonths = base.months - plus.months;
      result.savedInterest = base.interest - plus.interest;
    }
  }
  return result;
}
