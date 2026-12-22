// 奨学金の繰上げ返還（一部繰上げ）で、返還回数が何回短くなるか（純粋関数）。毎月返還・元利均等・年利固定。金額は円。
// 仕組み（JASSO の繰上返還の案内・申込書・返還のてびき、2026-12-23 確認）：
//   ・上限金額を指定すると、その金額以内で最大の繰上回数になる（端数の金額は引き落とされない）
//   ・繰り上げた回数分の利息はかからない。据置期間（貸与終了から返還開始まで）の利息は、繰り上げた回数分もかかる
//   ・翌月からの返還は通常どおりで、割賦金額は変わらない
// つまり、k 回払った後の次の m 回分について「元金＋据置期間の利息の分割額」をまとめて払い、残りの予定がそのまま前に詰まる。
// JASSO の返還例（120万円・年1.9333333%・144回・34回目と9回分）と1円単位で一致（tests）。毎月の額・端数は shougakukin-hensai と同じ。

import { pmt, ymAt, GRACE_DAYS } from "../shougakukin-hensai/calc.js";

const empty = (v) => v === undefined || v === null || v === "";

/** 返還の予定表。各回の { prin 元金, interest 利息, grace 据置期間の利息の分割額, balance 残元金 } */
export function schedule(principal, rate, count, grace) {
  const i = rate / 100 / 12;
  const base = pmt(principal, i, count);
  const graceTotal = grace ? Math.floor((principal * rate * GRACE_DAYS) / 36500 + 1e-9) : 0;
  const graceEach = Math.floor(graceTotal / count);
  const rows = [];
  let balance = principal;
  for (let m = 1; m <= count; m++) {
    const interest = Math.floor(balance * i + 1e-9);
    const prin = m === count ? balance : Math.min(balance, base - interest);
    balance -= prin;
    rows.push({ prin, interest, grace: m === count ? graceTotal - graceEach * (count - 1) : graceEach, balance });
  }
  return { rows, payment: base + graceEach, graceTotal };
}

/**
 * @param {object} p
 * @param {number} p.principal   借入総額（円）。残りの額ではなく、貸与が終わった時点の総額
 * @param {number} p.rate        年利（%）。0 も可
 * @param {number} p.count       返還回数（月数）
 * @param {boolean} [p.grace]    据置期間の利息を含めるか（既定は含めない。無利子なら影響なし）
 * @param {number} p.startYear   返還開始の年（西暦）
 * @param {number} p.startMonth  返還開始の月（1〜12）
 * @param {number} p.afterCount  繰上げの時期＝何回払った後か（1以上、返還回数未満）
 * @param {number} p.prepay      繰上げに使う金額の上限（円。その月の通常の返還分は別）
 */
export function compare(p = {}) {
  const NG = (reason) => ({ valid: false, reason });
  if (empty(p.principal) || empty(p.count) || empty(p.startYear) || empty(p.startMonth) || empty(p.afterCount) || empty(p.prepay)) return NG("借入総額・返還回数・返還開始の年月・繰上げの時期と金額を入れてください。");
  const principal = Number(p.principal);
  const rate = empty(p.rate) ? 0 : Number(p.rate);
  const count = Number(p.count);
  const sy = Number(p.startYear);
  const sm = Number(p.startMonth);
  const k = Number(p.afterCount);
  const prepay = Number(p.prepay);
  if (![principal, rate, count, sy, sm, k, prepay].every(Number.isFinite)) return NG("数字で入れてください。");
  if (principal <= 0 || principal > 1e10) return NG("借入総額は 0 より大きい数で入れてください。");
  if (rate < 0 || rate > 100) return NG("年利は 0〜100% で入れてください（無利子なら 0）。");
  if (!Number.isInteger(count) || count < 2 || count > 600) return NG("返還回数は 2〜600 の整数（月数）で入れてください。");
  if (!Number.isInteger(sy) || sy < 1900 || sy > 2200) return NG("返還開始の年は西暦で入れてください。");
  if (!Number.isInteger(sm) || sm < 1 || sm > 12) return NG("返還開始の月は 1〜12 で入れてください。");
  if (!Number.isInteger(k) || k < 1 || k >= count) return NG("繰上げの時期は、1 以上で返還回数より小さい整数（何回払った後か）で入れてください。");
  if (!Number.isInteger(prepay) || prepay <= 0) return NG("繰上げの金額は 1円以上の整数で入れてください。");

  const { rows, payment, graceTotal } = schedule(principal, rate, count, p.grace);
  const rest = rows.slice(k);
  const sum = (list, f) => list.reduce((a, r) => a + f(r), 0);
  const cost = (r) => r.prin + r.grace;
  const full = sum(rest, cost);
  if (prepay >= full) return NG(`繰上げの金額が、残りをすべて返す額（約${full.toLocaleString("ja-JP")}円）以上です。それより小さい額で入れてください（全額繰上げは対象外）。`);
  let m = 0;
  let used = 0;
  while (m < rest.length - 1 && used + cost(rest[m]) <= prepay) used += cost(rest[m++]);
  if (m === 0) return NG(`繰上げの金額が、1回分（約${cost(rest[0]).toLocaleString("ja-JP")}円）に足りません。`);

  const moved = rest.slice(0, m);
  const baseInterest = sum(rows, (r) => r.interest) + graceTotal;
  const interestSaved = sum(moved, (r) => r.interest);
  const lastRow = rows[count - 1];
  return {
    valid: true,
    count,
    payment,
    graceTotal,
    afterCount: k,
    prepay,
    used,
    unused: prepay - used,
    balanceAtPrepay: rows[k - 1].balance,
    balanceAfter: moved[m - 1].balance,
    newCount: count - m,
    shortenedCount: m,
    last: lastRow.prin + lastRow.interest + lastRow.grace,
    baseEnd: ymAt(sy, sm, count),
    newEnd: ymAt(sy, sm, count - m),
    prepayAt: ymAt(sy, sm, k),
    baseInterest,
    newInterest: baseInterest - interestSaved,
    interestSaved,
  };
}
