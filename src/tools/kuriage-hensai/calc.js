// 繰上げ返済（一部繰上げ）：期間短縮型と返済額軽減型の比較（純粋関数）。元利均等・ボーナス払いなし・固定金利。金額は円。
// 端数：利息は毎月「円未満切り捨て」、元利均等の毎月返済額は「円未満四捨五入」、最終月で残高を精算する（loan-hensai と同じ）。
// 繰上げのタイミング：k 回目の毎月返済のあと、その返済と同じ日に繰上げ額を元金に充てる。次の月（k+1 回目）の利息から減った残高で計算する。
// 期間短縮型の最終回：毎月の額は変えず、残高が毎月の額の元金分以下になった月に「残高＋その月の利息」だけを払って完済する。
//   したがって最終回は毎月の額以下（ちょうど同額のこともある）。
// 手数料は利用者入力。「減る利息」とは別に差し引いた額も出す。

const empty = (v) => v === undefined || v === null || v === "";

export function pmt(balance, i, n) {
  const x = i === 0 ? balance / n : (balance * i) / (1 - Math.pow(1 + i, -n));
  return Math.round(x);
}

/** 毎月 payment を払い続け、最終月（または残高が払い切れる月）で精算する。戻り値: 回数・利息合計・最終回の支払額 */
function runOut(balance, i, payment, maxMonths) {
  let interestSum = 0;
  for (let m = 1; m <= maxMonths; m++) {
    const interest = Math.floor(balance * i + 1e-9);
    interestSum += interest;
    if (m === maxMonths || payment - interest >= balance) return { months: m, interest: interestSum, last: balance + interest, paid: payment * (m - 1) + balance + interest };
    balance -= payment - interest;
  }
  /* 到達しない */
  return { months: maxMonths, interest: interestSum, last: 0, paid: 0 };
}

/**
 * @param {object} p
 * @param {number} p.principal  借入額（円）
 * @param {number} p.years      返済期間（年）
 * @param {number} p.rate       年利（%）固定
 * @param {number} p.afterYears 繰上げ時期の「年」（0以上の整数）
 * @param {number} p.afterMonths 繰上げ時期の「か月」（0〜11）
 * @param {number} p.prepay     繰上げ額（円）
 * @param {number} [p.fee]      手数料（円）。省略・空欄は 0
 */
export function compare(p = {}) {
  const NG = (reason) => ({ valid: false, reason });
  if (empty(p.principal) || empty(p.years) || empty(p.rate) || empty(p.prepay)) return NG("借入額・期間・年利・繰上げ額を入れてください。");
  const principal = Number(p.principal);
  const years = Number(p.years);
  const rate = Number(p.rate);
  const prepay = Number(p.prepay);
  const fee = empty(p.fee) ? 0 : Number(p.fee);
  const ay = empty(p.afterYears) ? 0 : Number(p.afterYears);
  const am = empty(p.afterMonths) ? 0 : Number(p.afterMonths);
  if (![principal, years, rate, prepay, fee, ay, am].every(Number.isFinite)) return NG("数字で入れてください。");
  if (principal <= 0 || principal > 1e10) return NG("借入額は 0 より大きい数で入れてください。");
  if (rate < 0 || rate > 100) return NG("年利は 0〜100% で入れてください。");
  const months = Math.round(years * 12);
  if (months < 2 || months > 600) return NG("返済期間は 2か月〜50年で入れてください。");
  if (!Number.isInteger(ay) || !Number.isInteger(am) || ay < 0 || am < 0 || am > 11) return NG("繰上げの時期は「○年○か月後」（か月は 0〜11）で入れてください。");
  const k = ay * 12 + am;
  if (k < 1 || k >= months) return NG("繰上げの時期は、返済期間の途中（1か月後〜期間の終わりの前）で入れてください。");
  if (!Number.isInteger(prepay) || prepay <= 0) return NG("繰上げ額は 1円以上の整数で入れてください。");
  if (fee < 0 || !Number.isInteger(fee)) return NG("手数料は 0円以上の整数で入れてください（なければ 0）。");

  const i = rate / 100 / 12;
  const pay0 = pmt(principal, i, months);

  // 繰上げをしない場合（loan-hensai と同じ流儀）と、k 回目までの共通部分
  let bal = principal;
  let interestToK = 0;
  let baseInterest = 0;
  let balAtK = 0;
  for (let m = 1; m <= months; m++) {
    const interest = Math.floor(bal * i + 1e-9);
    const prin = m === months ? bal : Math.min(bal, pay0 - interest);
    bal -= prin;
    baseInterest += interest;
    if (m <= k) interestToK += interest;
    if (m === k) balAtK = bal;
  }
  if (prepay >= balAtK) return NG(`繰上げ額が、その時点の残高（約${balAtK.toLocaleString("ja-JP")}円）以上です。残高より小さい額で入れてください（全額繰上げは対象外）。`);
  const balAfter = balAtK - prepay;
  const remain = months - k;

  // 期間短縮型：毎月の額は pay0 のまま
  const sh = runOut(balAfter, i, pay0, remain);
  const shInterest = interestToK + sh.interest;
  // 返済額軽減型：残りの期間はそのまま、毎月の額を計算し直す
  const pay1 = pmt(balAfter, i, remain);
  const rd = runOut(balAfter, i, pay1, remain);
  const rdInterest = interestToK + rd.interest;

  const paidToK = (() => {
    // k 回目までに払った毎月返済の合計（最終回前なので毎月 pay0）
    return pay0 * k;
  })();
  return {
    valid: true,
    months,
    prepayMonth: k,
    payment: pay0,
    balanceAtPrepay: balAtK,
    balanceAfter: balAfter,
    remainMonths: remain,
    prepay,
    fee,
    none: { totalInterest: baseInterest, total: principal + baseInterest },
    shorten: {
      payment: pay0,
      months: k + sh.months,
      shortenedMonths: months - (k + sh.months),
      last: sh.last,
      totalInterest: shInterest,
      interestSaved: baseInterest - shInterest,
      interestSavedAfterFee: baseInterest - shInterest - fee,
      total: paidToK + prepay + sh.paid,
    },
    reduce: {
      payment: pay1,
      paymentDown: pay0 - pay1,
      months,
      last: rd.last,
      totalInterest: rdInterest,
      interestSaved: baseInterest - rdInterest,
      interestSavedAfterFee: baseInterest - rdInterest - fee,
      total: paidToK + prepay + rd.paid,
    },
  };
}
