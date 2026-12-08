// 税金・保険料の取り分け計算。税額・保険料そのものは計算しない（通知書などの金額を入れる）。整数の足し算・割り算だけ。
//
// 入力：
//   startMonth … 取り分けを始める月（1〜12の整数）。この月から12か月を対象にする。
//   balance … 今ある取り分け残高（整数の円、0〜10億。空欄は0）。
//   rows … 支払いの行。value が空欄（split は yearly 空欄、direct は12か月すべて空欄）の行は無視。最大30行。
//     {name, mode:"split", yearly, months:[1..12]} … 年額を、選んだ月で等分。
//     {name, mode:"direct", amounts:[12個]} … 1月〜12月（暦の月）の金額を直接入れる。空欄は0円。
//
// 前提（本文と同じ）：
//   ・等分の端数：年額 ÷ 月数 の商（円未満切り捨て）を各月に置き、余った円は「暦の月が早い月から1円ずつ」足す。合計は年額に一致する。
//   ・毎月の取り分けは、その月の支払いより先に行う（開始月の取り分け後に、開始月の支払いがある）。
//   ・不足しない最低の毎月額 ＝ すべての経過月数 k（1〜12）で「残高 ＋ 毎月額 × k ≧ k か月目までの支払いの累計」となる最小の整数。
//   ・年額÷12 ＝ 年額の合計 ÷ 12 の円未満切り上げ。

export const MAX_AMOUNT = 1e9;
export const MAX_ROWS = 30;
export const NO_NAME = "（名前なし）";

const blank = (v) => v === undefined || v === null || v === "" || (typeof v === "number" && Number.isNaN(v));
const bad = (reason) => ({ valid: false, reason });

/** 整数 a(≥0) ÷ b(>0) の切り上げ。 */
export function ceilDiv(a, b) {
  const r = a % b;
  return (a - r) / b + (r > 0 ? 1 : 0);
}

/** 年額を months（1〜12の月）で等分した12個の配列（添字0＝1月）。端数は早い月から1円ずつ。 */
export function splitAmounts(yearly, months) {
  const ms = [...new Set(months)].sort((a, b) => a - b);
  const out = Array(12).fill(0);
  const n = ms.length;
  if (n === 0) return out;
  const r = yearly % n;
  const base = (yearly - r) / n;
  ms.forEach((m, i) => { out[m - 1] = base + (i < r ? 1 : 0); });
  return out;
}

/** 毎月 monthly を取り分けたときの月ごとの推移。payments は開始月からの12個。 */
export function schedule(payments, balance, monthly) {
  let cum = 0;
  return payments.map((p, k) => {
    cum += p;
    const funds = balance + monthly * (k + 1); // その月の取り分け後（支払い前）
    return { k: k + 1, payment: p, cumPayment: cum, funds, after: funds - cum };
  });
}

export function calcToriwake({ startMonth, balance, rows } = {}) {
  const sm = blank(startMonth) ? 1 : startMonth;
  if (typeof sm !== "number" || !Number.isInteger(sm) || sm < 1 || sm > 12) return bad("取り分けを始める月は1〜12で選んでください。");
  const bal = blank(balance) ? 0 : balance;
  if (typeof bal !== "number" || !Number.isFinite(bal)) return bad("取り分け残高は数字で入れてください。");
  if (!Number.isInteger(bal)) return bad("取り分け残高は整数の円で入れてください。");
  if (bal < 0) return bad("取り分け残高は0以上で入れてください。");
  if (bal > MAX_AMOUNT) return bad("取り分け残高が大きすぎます。");
  const list = Array.isArray(rows) ? rows : [];
  if (list.length > MAX_ROWS) return bad(`支払いの行は${MAX_ROWS}行までです。`);

  const items = [];
  for (let idx = 0; idx < list.length; idx++) {
    const row = list[idx] || {};
    const name = String(row.name ?? "").trim() || NO_NAME;
    const label = `「${name}」の`;
    if (row.mode === "split") {
      if (blank(row.yearly)) continue;
      const y = row.yearly;
      if (typeof y !== "number" || !Number.isFinite(y)) return bad(`${label}年額は数字で入れてください。`);
      if (!Number.isInteger(y)) return bad(`${label}年額は整数の円で入れてください。`);
      if (y < 0) return bad(`${label}年額は0以上で入れてください。`);
      if (y > MAX_AMOUNT) return bad(`${label}年額が大きすぎます。`);
      const months = Array.isArray(row.months) ? row.months : [];
      if (months.some((m) => !Number.isInteger(m) || m < 1 || m > 12)) return bad(`${label}支払う月は1〜12で選んでください。`);
      const uniq = [...new Set(months)].sort((a, b) => a - b);
      if (y > 0 && uniq.length === 0) return bad(`${label}支払う月を1つ以上選んでください。`);
      items.push({ index: idx, name, mode: "split", yearly: y, months: uniq, amounts: splitAmounts(y, uniq) });
    } else if (row.mode === "direct") {
      const arr = Array.isArray(row.amounts) ? row.amounts : [];
      if (arr.length !== 12) return bad(`${label}月ごとの金額は12か月分が必要です。`);
      if (arr.every(blank)) continue;
      const amounts = [];
      for (let m = 0; m < 12; m++) {
        const v = blank(arr[m]) ? 0 : arr[m];
        if (typeof v !== "number" || !Number.isFinite(v)) return bad(`${label}${m + 1}月の金額は数字で入れてください。`);
        if (!Number.isInteger(v)) return bad(`${label}${m + 1}月の金額は整数の円で入れてください。`);
        if (v < 0) return bad(`${label}${m + 1}月の金額は0以上で入れてください。`);
        if (v > MAX_AMOUNT) return bad(`${label}${m + 1}月の金額が大きすぎます。`);
        amounts.push(v);
      }
      const months = amounts.map((v, i) => (v > 0 ? i + 1 : 0)).filter((x) => x > 0);
      items.push({ index: idx, name, mode: "direct", yearly: amounts.reduce((a, b) => a + b, 0), months, amounts });
    } else {
      return bad(`${label}入力方法を選んでください。`);
    }
  }
  if (items.length === 0) return bad("支払いを1行以上入れてください。");

  // 暦の月ごとの合計 → 開始月から12か月に並べ替え
  const calendar = Array(12).fill(0);
  for (const it of items) it.amounts.forEach((v, i) => { calendar[i] += v; });
  const total = calendar.reduce((a, b) => a + b, 0);
  const order = Array.from({ length: 12 }, (_, k) => ((sm - 1 + k) % 12) + 1); // k番目の暦の月
  const payments = order.map((m) => calendar[m - 1]);

  // 不足しない最低の毎月額
  let cum = 0;
  let minMonthly = 0;
  let bindingK = 0;
  payments.forEach((p, k) => {
    cum += p;
    const need = cum - bal;
    const m = need > 0 ? ceilDiv(need, k + 1) : 0;
    if (m > minMonthly) { minMonthly = m; bindingK = k + 1; }
  });

  const avgCeil = ceilDiv(total, 12);
  const sched = schedule(payments, bal, minMonthly).map((s, k) => ({ ...s, month: order[k] }));
  const avgSched = schedule(payments, bal, avgCeil).map((s, k) => ({ ...s, month: order[k] }));
  const shortages = avgSched.filter((s) => s.after < 0).map((s) => ({ month: s.month, k: s.k, shortage: -s.after }));

  return {
    valid: true,
    startMonth: sm,
    balance: bal,
    items,
    order,
    payments,
    total,
    avgCeil,
    minMonthly,
    bindingMonth: bindingK ? order[bindingK - 1] : null,
    bindingK,
    schedule: sched,
    avgSchedule: avgSched,
    shortages,
    avgEnough: shortages.length === 0,
    minMonthlyTotal12: minMonthly * 12,
    endBalance: bal + minMonthly * 12 - total,
  };
}
