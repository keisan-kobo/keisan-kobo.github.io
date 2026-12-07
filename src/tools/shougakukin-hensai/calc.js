// 奨学金の返済シミュレーション（純粋関数）。毎月返還・元利均等・年利固定の簡易計算。金額は円。
// 端数：利息は毎月「円未満切り捨て」、元利均等の毎月の額は「円未満四捨五入」、最終回で残高を精算する（loan-hensai と同じ流儀）。
// JASSO の実際の方式（月額の端数・利息の計算）と同じとは限らないため、結果は目安。

const empty = (v) => v === undefined || v === null || v === "";

export function pmt(balance, i, n) {
  const x = i === 0 ? balance / n : (balance * i) / (1 - Math.pow(1 + i, -n));
  return Math.round(x);
}

/** 返還開始の年月から、m 回目（1始まり）の「年・月」を返す */
export function ymAt(startYear, startMonth, m) {
  const idx = startYear * 12 + (startMonth - 1) + (m - 1);
  return { year: Math.floor(idx / 12), month: (idx % 12) + 1 };
}

/**
 * @param {object} p
 * @param {number} p.principal   借入総額（円）
 * @param {number} p.rate        年利（%）。0 も可
 * @param {number} p.count       返還回数（月数）
 * @param {number} p.startYear   返還開始の年（西暦）
 * @param {number} p.startMonth  返還開始の月（1〜12）
 */
export function simulate(p = {}) {
  const NG = (reason) => ({ valid: false, reason });
  if (empty(p.principal) || empty(p.count) || empty(p.startYear) || empty(p.startMonth)) return NG("借入総額・返還回数・返還開始の年月を入れてください。");
  const principal = Number(p.principal);
  const rate = empty(p.rate) ? 0 : Number(p.rate);
  const count = Number(p.count);
  const sy = Number(p.startYear);
  const sm = Number(p.startMonth);
  if (![principal, rate, count, sy, sm].every(Number.isFinite)) return NG("数字で入れてください。");
  if (principal <= 0 || principal > 1e10) return NG("借入総額は 0 より大きい数で入れてください。");
  if (rate < 0 || rate > 100) return NG("年利は 0〜100% で入れてください（無利子なら 0）。");
  if (!Number.isInteger(count) || count < 1 || count > 600) return NG("返還回数は 1〜600 の整数（月数）で入れてください。");
  if (!Number.isInteger(sy) || sy < 1900 || sy > 2200) return NG("返還開始の年は西暦で入れてください。");
  if (!Number.isInteger(sm) || sm < 1 || sm > 12) return NG("返還開始の月は 1〜12 で入れてください。");

  const i = rate / 100 / 12;
  const payment = pmt(principal, i, count);
  let balance = principal;
  let totalInterest = 0;
  let last = 0;
  const years = [];
  for (let m = 1; m <= count; m++) {
    const interest = Math.floor(balance * i + 1e-9);
    const prin = m === count ? balance : Math.min(balance, payment - interest);
    const pay = prin + interest;
    balance -= prin;
    totalInterest += interest;
    last = pay;
    const { year } = ymAt(sy, sm, m);
    let o = years[years.length - 1];
    if (!o || o.year !== year) {
      o = { year, count: 0, payment: 0, principal: 0, interest: 0, balance: 0 };
      years.push(o);
    }
    o.count += 1;
    o.payment += pay;
    o.principal += prin;
    o.interest += interest;
    o.balance = balance;
  }
  return {
    valid: true,
    principal,
    rate,
    count,
    payment,
    last,
    totalInterest,
    total: principal + totalInterest,
    end: ymAt(sy, sm, count),
    years,
  };
}
