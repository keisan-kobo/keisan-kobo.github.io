// ローン返済シミュレーション（純粋関数）。ボーナス払いなし・毎月返済・固定金利の簡易計算。金額は円。
// 端数：利息は毎月「円未満切り捨て」、元利均等の毎月返済額は「円未満四捨五入」、最終月で残高を精算する。
// 金融機関によって端数処理は異なるため、結果は目安。

const empty = (v) => v === undefined || v === null || v === "";

/**
 * @param {object} p
 * @param {number} p.principal 借入額（円）
 * @param {number} p.rate      年利（%）。0 も可
 * @param {number} p.term      期間の数値
 * @param {"year"|"month"} [p.unit] 期間の単位（既定 year）
 * @param {"equal"|"principal"} [p.method] equal=元利均等 / principal=元金均等
 */
export function simulate(p = {}) {
  const NG = (reason) => ({ valid: false, reason });
  if (empty(p.principal) || empty(p.term)) return NG("借入額と期間を入れてください。");
  const principal = Number(p.principal);
  const rate = empty(p.rate) ? 0 : Number(p.rate);
  const termNum = Number(p.term);
  if (!Number.isFinite(principal) || principal <= 0) return NG("借入額は 0 より大きい数で入れてください。");
  if (!Number.isFinite(rate) || rate < 0 || rate > 100) return NG("年利は 0〜100% で入れてください。");
  if (!Number.isFinite(termNum) || termNum <= 0) return NG("期間は 0 より大きい数で入れてください。");
  const months = Math.round(p.unit === "month" ? termNum : termNum * 12);
  if (months < 1 || months > 1200) return NG("期間は 1か月〜100年で入れてください。");
  const method = p.method === "principal" ? "principal" : "equal";
  const i = rate / 100 / 12;

  let payment0; // 元利均等の毎月返済額
  if (method === "equal") {
    payment0 = i === 0 ? principal / months : (principal * i) / (1 - Math.pow(1 + i, -months));
    payment0 = Math.round(payment0);
  }
  const basePrincipal = Math.floor(principal / months);

  const schedule = [];
  let balance = principal;
  let totalInterest = 0;
  for (let m = 1; m <= months; m++) {
    const interest = Math.floor(balance * i + 1e-9);
    let prin;
    if (m === months) prin = balance;
    else if (method === "equal") prin = Math.min(balance, payment0 - interest);
    else prin = basePrincipal;
    const pay = prin + interest;
    balance -= prin;
    totalInterest += interest;
    schedule.push({ month: m, payment: pay, principal: prin, interest, balance });
  }
  const total = principal + totalInterest;

  const years = [];
  for (const row of schedule) {
    const y = Math.ceil(row.month / 12);
    if (!years[y - 1]) years[y - 1] = { year: y, payment: 0, principal: 0, interest: 0, balance: 0 };
    const o = years[y - 1];
    o.payment += row.payment;
    o.principal += row.principal;
    o.interest += row.interest;
    o.balance = row.balance;
  }
  return {
    valid: true,
    principal,
    rate,
    months,
    method,
    first: schedule[0].payment,
    last: schedule[schedule.length - 1].payment,
    totalInterest,
    total,
    schedule,
    years,
  };
}
