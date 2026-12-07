// 奨学金の繰上げ返還（一部繰上げ）で、返還回数が何回短くなるか（純粋関数）。毎月返還・元利均等・年利固定。金額は円。
// 仕組み：JASSO の「繰上返還」ページで確認できた「一部繰上返還をした場合、繰り上げた分の返還期間が短縮される」「翌月からの返還は通常どおり」に合わせ、
//   期間短縮型（毎月の額はそのまま、回数が減る）として計算する。「最後の回から順に充てる」といった充当の細則は確認できていないため使わない。
// 端数：利息は毎月「円未満切り捨て」、元利均等の毎月の額は「円未満四捨五入」、最終回で精算する。
// 繰上げのタイミング：k 回目の返還のあとに、繰上げ額を元金に充てる。k+1 回目の利息から、減った残高で計算する。
// 最終回：残高が毎月の額の元金分以下になった月に「残高＋その月の利息」だけを払って完済する（ほとんどの場合は毎月の額以下。無利子で繰上げ額が極端に小さいときは数円上回ることがある）。

const empty = (v) => v === undefined || v === null || v === "";

export function pmt(balance, i, n) {
  const x = i === 0 ? balance / n : (balance * i) / (1 - Math.pow(1 + i, -n));
  return Math.round(x);
}

export function ymAt(startYear, startMonth, m) {
  const idx = startYear * 12 + (startMonth - 1) + (m - 1);
  return { year: Math.floor(idx / 12), month: (idx % 12) + 1 };
}

/** 毎月 payment を払い続け、残高が払い切れる月（または maxMonths）で精算する */
function runOut(balance, i, payment, maxMonths) {
  let interestSum = 0;
  for (let m = 1; m <= maxMonths; m++) {
    const interest = Math.floor(balance * i + 1e-9);
    interestSum += interest;
    if (m === maxMonths || payment - interest >= balance) return { months: m, interest: interestSum, last: balance + interest };
    balance -= payment - interest;
  }
  return { months: maxMonths, interest: interestSum, last: 0 };
}

/**
 * @param {object} p
 * @param {number} p.principal   借入総額（円）
 * @param {number} p.rate        年利（%）。0 も可
 * @param {number} p.count       返還回数（月数）
 * @param {number} p.startYear   返還開始の年（西暦）
 * @param {number} p.startMonth  返還開始の月（1〜12）
 * @param {number} p.afterCount  繰上げの時期＝何回払った後か（1以上、返還回数未満）
 * @param {number} p.prepay      繰上げの金額（円）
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

  const i = rate / 100 / 12;
  const payment = pmt(principal, i, count);

  // 繰上げをしない場合と、k 回目までの共通部分
  let bal = principal;
  let baseInterest = 0;
  let interestToK = 0;
  let balAtK = 0;
  for (let m = 1; m <= count; m++) {
    const interest = Math.floor(bal * i + 1e-9);
    const prin = m === count ? bal : Math.min(bal, payment - interest);
    bal -= prin;
    baseInterest += interest;
    if (m <= k) interestToK += interest;
    if (m === k) balAtK = bal;
  }
  if (prepay >= balAtK) return NG(`繰上げの金額が、その時点の残高（約${balAtK.toLocaleString("ja-JP")}円）以上です。残高より小さい額で入れてください（全額繰上げは対象外）。`);
  const balAfter = balAtK - prepay;
  const run = runOut(balAfter, i, payment, count - k);
  const newCount = k + run.months;
  const newInterest = interestToK + run.interest;
  return {
    valid: true,
    count,
    payment,
    afterCount: k,
    prepay,
    balanceAtPrepay: balAtK,
    balanceAfter: balAfter,
    newCount,
    shortenedCount: count - newCount,
    last: run.last,
    baseEnd: ymAt(sy, sm, count),
    newEnd: ymAt(sy, sm, newCount),
    prepayAt: ymAt(sy, sm, k),
    baseInterest,
    newInterest,
    interestSaved: baseInterest - newInterest,
  };
}
