// 車の買い方の総額比較（純粋関数）。金額は円。相場・税額・残価率などは持たず、すべて入力値で計算する。
// 端数：利息は毎月「円未満切り捨て」、毎月の返済額は「円未満四捨五入」、最終回で精算する（loan-hensai と同じ流儀）。
// 残価設定型は「残価部分にも利息がかかる」前提の試算（借入額全体に月利を掛け、最終回に残価が残るように毎月の額を決める）。

const empty = (v) => v === undefined || v === null || v === "";
const NG = (reason) => ({ valid: false, reason });

/**
 * 借入の返済表。residual=0 なら通常の元利均等ローン。
 * 毎月の返済額 = (借入額 − 残価 ÷ (1+i)^n) × i ÷ (1 − (1+i)^−n)（四捨五入）。i=0 なら (借入額 − 残価) ÷ n。
 * 最終（n回目）は 元金 = 残高 − 残価 として精算し、残価は最終回の選び方で別に扱う。
 * @returns {{payment0:number, schedule:object[], totalInterest:number, lastPayment:number, paidTotal:number}}
 */
export function amortize({ principal, rate, months, residual = 0 }) {
  const i = rate / 100 / 12;
  let payment0;
  if (i === 0) payment0 = (principal - residual) / months;
  else {
    const g = Math.pow(1 + i, -months);
    payment0 = ((principal - residual * g) * i) / (1 - g);
  }
  payment0 = Math.round(payment0);
  const schedule = [];
  let balance = principal;
  let totalInterest = 0;
  let paidTotal = 0;
  for (let m = 1; m <= months; m++) {
    const interest = Math.floor(balance * i + 1e-9);
    let prin;
    if (m === months) prin = balance - residual;
    else prin = Math.min(balance - residual, payment0 - interest);
    const pay = prin + interest;
    balance -= prin;
    totalInterest += interest;
    paidTotal += pay;
    schedule.push({ month: m, payment: pay, principal: prin, interest, balance });
  }
  return { payment0, schedule, totalInterest, lastPayment: schedule[months - 1].payment, paidTotal };
}

function readNum(v, name, { min = 0, max = Infinity, required = false } = {}) {
  if (empty(v)) return required ? { err: `${name}を入れてください。` } : { val: 0 };
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) return { err: `${name}は ${min} 以上の数で入れてください。` };
  return { val: n };
}

/**
 * @param {object} p
 * 共通: price 車両の支払額（円）, fees 購入時の諸費用（現金・ローン・残価設定に加算。円, 空=0）,
 *       years 比べる期間（年）, resale 期間終了時の想定売却額（円, 空=0。車が手元に残る方法の「実質」に使う）
 * ローン: loanDown 頭金, loanRate 年利（%）
 * 残価設定型: zDown 頭金, zRate 年利（%）, zResidual 残価（円）, zEnd "buy"|"return"|"switch", zExtra 返却・乗り換え時の追加費用（円, 空=0）
 * リース: leaseMonthly 月額, leaseUpfront 契約時の費用, leaseOther その他の費用（精算金など）,
 *         leaseBuyout 満了時に買い取る場合の支払額（0=返却して車は残らない）
 */
export function compare(p = {}) {
  const price = readNum(p.price, "車両の支払額", { min: 0, required: true });
  if (price.err) return NG(price.err);
  if (!(price.val > 0)) return NG("車両の支払額は 0 より大きい数で入れてください。");
  const years = readNum(p.years, "比べる期間（年）", { min: 0, required: true });
  if (years.err) return NG(years.err);
  const months = Math.round(years.val * 12);
  if (months < 1 || months > 600) return NG("比べる期間は 1か月〜50年で入れてください。");
  const f = {};
  for (const [k, name] of [
    ["fees", "購入時の諸費用"],
    ["resale", "想定売却額"],
    ["loanDown", "ローンの頭金"],
    ["zDown", "残価設定型の頭金"],
    ["zResidual", "残価"],
    ["zExtra", "返却時の追加費用"],
    ["leaseMonthly", "リースの月額"],
    ["leaseUpfront", "リースの契約時の費用"],
    ["leaseOther", "リースのその他の費用"],
    ["leaseBuyout", "リース満了時の買取額"],
  ]) {
    const r = readNum(p[k], name);
    if (r.err) return NG(r.err);
    f[k] = r.val;
  }
  for (const [k, name] of [["loanRate", "ローンの年利"], ["zRate", "残価設定型の年利"]]) {
    const r = readNum(p[k], name, { max: 100 });
    if (r.err) return NG(name + "は 0〜100% で入れてください。");
    f[k] = r.val;
  }
  const zEnd = ["buy", "return", "switch"].includes(p.zEnd) ? p.zEnd : "return";

  // 現金
  const cashTotal = price.val + f.fees;
  const cash = { key: "cash", label: "現金", monthly: null, total: cashTotal, keeps: true, resale: f.resale, net: cashTotal - f.resale };

  // ローン
  if (f.loanDown > price.val) return NG("ローンの頭金が車両の支払額を超えています。");
  const loanAmt = price.val - f.loanDown;
  let loan;
  if (loanAmt === 0) {
    const t = f.loanDown + f.fees;
    loan = { key: "loan", label: "ローン", monthly: 0, total: t, interest: 0, keeps: true, resale: f.resale, net: t - f.resale, amount: 0 };
  } else {
    const a = amortize({ principal: loanAmt, rate: f.loanRate, months });
    const t = f.loanDown + a.paidTotal + f.fees;
    loan = { key: "loan", label: "ローン", monthly: a.payment0, last: a.lastPayment, total: t, interest: a.totalInterest, keeps: true, resale: f.resale, net: t - f.resale, amount: loanAmt };
  }

  // 残価設定型
  if (f.zDown > price.val) return NG("残価設定型の頭金が車両の支払額を超えています。");
  const zAmt = price.val - f.zDown;
  if (f.zResidual > zAmt) return NG("残価は、車両の支払額から頭金を引いた額以下で入れてください。");
  let zeta;
  {
    const keeps = zEnd === "buy";
    const extra = keeps ? 0 : f.zExtra;
    const endPay = keeps ? f.zResidual : extra; // 最終回に追加で払う額
    if (zAmt === 0) {
      // 借入0（頭金で全額）：車は手元に残る扱い。想定売却額は他の方式と同じく差し引く
      const t = f.zDown + f.fees;
      zeta = { key: "zanka", label: "残価設定型", monthly: 0, total: t, interest: 0, keeps: true, resale: f.resale || 0, net: t - (f.resale || 0), amount: 0, endPay: 0, residual: 0 };
    } else {
      const a = amortize({ principal: zAmt, rate: f.zRate, months, residual: f.zResidual });
      const t = f.zDown + a.paidTotal + endPay + f.fees;
      zeta = {
        key: "zanka", label: "残価設定型", monthly: a.payment0, last: a.lastPayment, total: t, interest: a.totalInterest,
        keeps, resale: keeps ? f.resale : 0, net: t - (keeps ? f.resale : 0), amount: zAmt, endPay, residual: f.zResidual, end: zEnd,
      };
    }
  }

  // リース
  const leaseKeeps = f.leaseBuyout > 0;
  const leaseTotal = f.leaseMonthly * months + f.leaseUpfront + f.leaseOther + f.leaseBuyout;
  const lease = {
    key: "lease", label: "リース", monthly: f.leaseMonthly, total: leaseTotal, keeps: leaseKeeps,
    resale: leaseKeeps ? f.resale : 0, net: leaseTotal - (leaseKeeps ? f.resale : 0),
  };

  return { valid: true, months, rows: [cash, loan, zeta, lease] };
}
