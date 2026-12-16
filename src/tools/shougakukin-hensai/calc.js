// 奨学金の返済シミュレーション（純粋関数）。毎月返還・元利均等・年利固定の簡易計算。金額は円。
// 端数：利息は毎月「円未満切り捨て」、元利均等の毎月の額も「円未満切り捨て」、最終回で精算する。
// 据置期間（貸与終了から返還開始まで）の利息は、返還回数で割って毎月に足す。
// JASSO は細かい計算式を公表していないため、公表されている返還例21件と月額が1円以内で合うように決めた
// （docs/verify/shougakukin-hensai.md、tests に全件）。結果は目安。

/** 据置期間の利息の日数。公表例に合う値（3月に貸与終了・10月に返還開始の場合） */
export const GRACE_DAYS = 179;

/** 奨学金返還年数算出表 [貸与総額の上限, 割賦金の基礎額]（JASSO、2026-12-17 確認）。340万1円以上は総額の20分の1 */
export const BASE_TABLE = [
  [200000, 30000], [400000, 40000], [500000, 50000], [600000, 60000], [700000, 70000],
  [900000, 80000], [1100000, 90000], [1300000, 100000], [1500000, 110000], [1700000, 120000],
  [1900000, 130000], [2100000, 140000], [2300000, 150000], [2500000, 160000], [3400000, 170000],
];

/** 貸与総額から月賦返還の回数を出す（返還年数の小数点以下は切り捨て、その12倍） */
export function standardCount(total) {
  const p = Number(total);
  if (!Number.isFinite(p) || p <= 0) return null;
  const row = BASE_TABLE.find(([max]) => p <= max);
  const years = row ? Math.floor(p / row[1]) : 20;
  return years >= 1 ? years * 12 : null;
}

const empty = (v) => v === undefined || v === null || v === "";

export function pmt(balance, i, n) {
  const x = i === 0 ? balance / n : (balance * i) / (1 - Math.pow(1 + i, -n));
  return Math.floor(x + 1e-9);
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
 * @param {boolean} [p.grace]   据置期間の利息を含めるか（既定は含めない。無利子なら影響なし）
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
  const base = pmt(principal, i, count);
  const graceInterest = p.grace ? Math.floor((principal * rate * GRACE_DAYS) / 36500 + 1e-9) : 0;
  const graceEach = Math.floor(graceInterest / count);
  const payment = base + graceEach;
  let balance = principal;
  let totalInterest = 0;
  let last = 0;
  const years = [];
  for (let m = 1; m <= count; m++) {
    const normal = Math.floor(balance * i + 1e-9);
    const prin = m === count ? balance : Math.min(balance, base - normal);
    const interest = normal + (m === count ? graceInterest - graceEach * (count - 1) : graceEach);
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
    graceInterest,
    last,
    totalInterest,
    total: principal + totalInterest,
    end: ymAt(sy, sm, count),
    years,
  };
}
