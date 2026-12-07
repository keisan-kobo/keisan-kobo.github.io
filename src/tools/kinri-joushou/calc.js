// 住宅ローン：途中で金利が変わったときの毎月返済額の比較（純粋関数）。元利均等・ボーナス払いなし・毎月返済。金額は円。
// 端数：利息は毎月「円未満切り捨て」、元利均等の毎月返済額は「円未満四捨五入」、最終月で残高を精算する（loan-hensai と同じ）。
// 金利変更後：変更時点の残高・残りの期間で、毎月返済額を計算し直す（簡易モデル）。
// 「5年ごとの見直し・125%上限」などの商品ごとのルールは計算に入れない。増額が1.25倍を超えるかどうかの目安だけ返す。

const empty = (v) => v === undefined || v === null || v === "";

/** 元利均等の毎月返済額（円未満四捨五入）。i は月利、n は回数 */
export function pmt(balance, i, n) {
  const x = i === 0 ? balance / n : (balance * i) / (1 - Math.pow(1 + i, -n));
  return Math.round(x);
}

/**
 * 区間ごとの月利で返済表を作る。segs = [{ from: 開始月(1始まり), i: 月利 }]（from 昇順）。
 * 各区間の先頭で、その時点の残高・残り回数から返済額を計算し直す。
 * @returns {{schedule: object[], payments: number[]}}
 */
export function schedule(principal, months, segs) {
  const rows = [];
  let balance = principal;
  let payment = 0;
  let i = 0;
  let si = 0;
  for (let m = 1; m <= months; m++) {
    if (si < segs.length && segs[si].from === m) {
      i = segs[si].i;
      payment = pmt(balance, i, months - m + 1);
      si++;
    }
    const interest = Math.floor(balance * i + 1e-9);
    const prin = m === months ? balance : Math.min(balance, payment - interest);
    balance -= prin;
    rows.push({ month: m, payment: prin + interest, principal: prin, interest, balance, nominal: payment });
  }
  return rows;
}

const sum = (rows, k) => rows.reduce((a, r) => a + r[k], 0);

/**
 * @param {object} p
 * @param {number} p.principal    借入額（円）
 * @param {number} p.years        返済期間（年。小数可。月数に四捨五入）
 * @param {number} p.rate0        当初の年利（%）
 * @param {number} p.changeYears  何年後に金利が変わるか（年。小数可。月数に四捨五入）
 * @param {number} p.rate1        変わった後の年利（%）
 */
export function simulateChange(p = {}) {
  const NG = (reason) => ({ valid: false, reason });
  if (empty(p.principal) || empty(p.years) || empty(p.changeYears) || empty(p.rate0) || empty(p.rate1))
    return NG("借入額・期間・2つの金利・変わる時期をすべて入れてください。");
  const principal = Number(p.principal);
  const years = Number(p.years);
  const changeYears = Number(p.changeYears);
  const rate0 = Number(p.rate0);
  const rate1 = Number(p.rate1);
  if (![principal, years, changeYears, rate0, rate1].every(Number.isFinite)) return NG("数字で入れてください。");
  if (principal <= 0 || principal > 1e10) return NG("借入額は 0 より大きい数で入れてください。");
  if (rate0 < 0 || rate0 > 100 || rate1 < 0 || rate1 > 100) return NG("年利は 0〜100% で入れてください。");
  const months = Math.round(years * 12);
  if (months < 2 || months > 600) return NG("返済期間は 2か月〜50年で入れてください。");
  const k = Math.round(changeYears * 12);
  if (k < 1 || k >= months) return NG("金利が変わる時期は、返済期間の途中（1か月後〜期間の終わりの前）で入れてください。");

  const i0 = rate0 / 100 / 12;
  const i1 = rate1 / 100 / 12;
  const base = schedule(principal, months, [{ from: 1, i: i0 }]);
  const chg = schedule(principal, months, [{ from: 1, i: i0 }, { from: k + 1, i: i1 }]);

  const before = chg[0].nominal; // 変更前の毎月返済額
  const after = chg[k].nominal; // 変更後の毎月返済額（k+1 か月目の基準額）
  const balanceAtChange = chg[k - 1].balance;
  const baseInterest = sum(base, "interest");
  const chgInterest = sum(chg, "interest");
  return {
    valid: true,
    months,
    changeMonth: k,
    remainMonths: months - k,
    before,
    after,
    diffMonth: after - before,
    diffYear: (after - before) * 12,
    ratio: after / before, // 変更後 ÷ 変更前
    balanceAtChange,
    lastPayment: chg[months - 1].payment,
    base: { payment: base[0].nominal, totalInterest: baseInterest, total: principal + baseInterest },
    changed: { totalInterest: chgInterest, total: principal + chgInterest },
    diffInterest: chgInterest - baseInterest,
    diffTotal: chgInterest - baseInterest,
    over125: after > before * 1.25 + 1e-9,
    cap125: Math.floor(before * 1.25 + 1e-9),
  };
}
