// 生活費の分担（折半・収入比・割合）と立替の精算。足し算・かけ算・割り算だけ。公的な数値は使わない。
//
// 入力の扱い：金額・収入は整数の円（小数・負はエラー）。1つの金額は 10億円以下。行は各30行まで。
//   people … 2 または 3。names … 空欄・空白だけなら A・B・C。名前の重複はエラー。
//   method … "equal"（折半）／"income"（収入比）／"ratio"（割合）
//   incomes … 収入比のとき各自の手取り月収など（空欄はエラー、0 は可。全員 0 はエラー）
//   ratios … 割合のとき各自の％（小数第2位まで。合計がちょうど 100 でなければエラー）
//   expenses … 共通費の行 {name, amount}。金額が空欄の行は無視。合計が 0 ならエラー。
//   paid … 立替の行 {payer: 0..people-1, amount, name}。金額が空欄の行は無視。任意。
//
// 端数の決め方（最大剰余法）：
//   各自の負担 ＝ 共通費の合計 × 重み ÷ 重みの合計 を円未満切り捨て → 切り捨てた合計と共通費の合計の差
//   （0 以上、人数未満の円）は、円未満の端数が大きい人から順に 1 円ずつ足す。端数が同じなら入力順で先の人。
//   計算は BigInt の整数で行い、浮動小数点の誤差を入れない。各自の負担の合計は必ず共通費の合計と一致する。
//
// 精算：差引 ＝ 立替額 － 負担額（合計は 0）。立替の合計が共通費の合計と同じときだけ精算を出す。
//   マイナスの人（払う側）の大きい順に、プラスの人（受け取る側）の大きい順へ払う。送金は最大 人数-1 回。

export const MAX_AMOUNT = 1e9;
export const MAX_ROWS = 30;
export const NO_NAME = "（費目名なし）";
export const DEFAULT_NAMES = ["A", "B", "C"];

const blank = (v) => v === undefined || v === null || v === "" || (typeof v === "number" && Number.isNaN(v));
const bad = (reason) => ({ valid: false, reason });

function readInt(v, label, { required = false } = {}) {
  if (blank(v)) return required ? { error: `${label}を入れてください。` } : { value: 0, blank: true };
  if (typeof v !== "number" || !Number.isFinite(v)) return { error: `${label}は数字で入れてください。` };
  if (!Number.isInteger(v)) return { error: `${label}は整数で入れてください（円未満・小数は使えません）。` };
  if (v < 0) return { error: `${label}は0以上で入れてください。` };
  if (v > MAX_AMOUNT) return { error: `${label}が大きすぎます。` };
  return { value: v, blank: false };
}

/** total を weights（非負の整数）で按分。最大剰余法。合計は必ず total になる。 */
export function allocate(total, weights) {
  const T = BigInt(total);
  const W = weights.reduce((a, b) => a + BigInt(b), 0n);
  const parts = weights.map((w, i) => {
    const num = T * BigInt(w);
    return { i, floor: num / W, rem: num % W };
  });
  let left = Number(T - parts.reduce((a, p) => a + p.floor, 0n));
  const order = [...parts].sort((a, b) => (a.rem === b.rem ? a.i - b.i : a.rem > b.rem ? -1 : 1));
  const out = parts.map((p) => Number(p.floor));
  for (const p of order) {
    if (left <= 0) break;
    out[p.i] += 1;
    left -= 1;
  }
  return out;
}

/** balances（合計0の整数配列）から送金の一覧を作る。 */
export function settle(balances) {
  const debt = []; // 払う側
  const cred = []; // 受け取る側
  balances.forEach((b, i) => {
    if (b < 0) debt.push({ i, amt: -b });
    else if (b > 0) cred.push({ i, amt: b });
  });
  const by = (a, b) => b.amt - a.amt || a.i - b.i;
  debt.sort(by);
  cred.sort(by);
  const transfers = [];
  while (debt.length && cred.length) {
    const d = debt[0];
    const c = cred[0];
    const x = Math.min(d.amt, c.amt);
    transfers.push({ from: d.i, to: c.i, amount: x });
    d.amt -= x;
    c.amt -= x;
    if (d.amt === 0) debt.shift();
    if (c.amt === 0) cred.shift();
    debt.sort(by);
    cred.sort(by);
  }
  return transfers;
}

export function calcBuntan(input) {
  const { people, method } = input || {};
  if (people !== 2 && people !== 3) return bad("人数は2人か3人で選んでください。");
  if (!["equal", "income", "ratio"].includes(method)) return bad("分担方式を選んでください。");

  const names = [];
  for (let i = 0; i < people; i++) {
    const raw = input.names?.[i];
    const t = typeof raw === "string" ? raw.trim() : "";
    names.push(t === "" ? DEFAULT_NAMES[i] : t);
  }
  if (new Set(names).size !== names.length) return bad("名前が重複しています。別の名前にしてください。");

  // 共通費
  const expRows = input.expenses || [];
  if (expRows.length > MAX_ROWS) return bad(`共通費の行は${MAX_ROWS}行までです。`);
  const expenses = [];
  for (const [k, row] of expRows.entries()) {
    const nm = typeof row?.name === "string" && row.name.trim() !== "" ? row.name.trim() : NO_NAME;
    const r = readInt(row?.amount, `共通費 ${k + 1}行目（${nm === NO_NAME ? "費目名なし" : nm}）の金額`);
    if (r.error) return bad(r.error);
    if (r.blank) continue;
    expenses.push({ name: nm, amount: r.value });
  }
  const total = expenses.reduce((a, e) => a + e.amount, 0);
  if (total === 0) return bad("共通費の金額を入れてください（合計が0円です）。");

  // 重み
  let weights;
  if (method === "equal") {
    weights = Array(people).fill(1);
  } else if (method === "income") {
    weights = [];
    for (let i = 0; i < people; i++) {
      const r = readInt(input.incomes?.[i], `${names[i]}さんの収入`, { required: true });
      if (r.error) return bad(r.error);
      weights.push(r.value);
    }
    if (weights.every((w) => w === 0)) return bad("収入が全員0円のため、収入比では分けられません。");
  } else {
    weights = []; // 1万分率（0.01% 単位）の整数
    for (let i = 0; i < people; i++) {
      const v = input.ratios?.[i];
      if (blank(v)) return bad(`${names[i]}さんの割合を入れてください。`);
      if (typeof v !== "number" || !Number.isFinite(v)) return bad(`${names[i]}さんの割合は数字で入れてください。`);
      if (v < 0 || v > 100) return bad(`${names[i]}さんの割合は0〜100の間で入れてください。`);
      const w = Math.round(v * 100);
      if (Math.abs(v * 100 - w) > 1e-6) return bad(`${names[i]}さんの割合は小数第2位までで入れてください。`);
      weights.push(w);
    }
    const sum = weights.reduce((a, b) => a + b, 0);
    if (sum !== 10000) return bad(`割合の合計が100%になっていません（現在 ${sum / 100}%）。合計を100%にしてください。`);
  }

  const shares = allocate(total, weights);
  const W = weights.reduce((a, b) => a + b, 0);
  const weightPct = weights.map((w) => (w / W) * 100);

  // 立替
  const paidRows = input.paid || [];
  if (paidRows.length > MAX_ROWS) return bad(`立替の行は${MAX_ROWS}行までです。`);
  const paidBy = Array(people).fill(0);
  let paidCount = 0;
  for (const [k, row] of paidRows.entries()) {
    const r = readInt(row?.amount, `立替 ${k + 1}行目の金額`);
    if (r.error) return bad(r.error);
    if (r.blank) continue;
    const p = row?.payer;
    if (!Number.isInteger(p) || p < 0 || p >= people) return bad(`立替 ${k + 1}行目の「払った人」を選んでください。`);
    paidBy[p] += r.value;
    paidCount += 1;
  }
  const paidTotal = paidBy.reduce((a, b) => a + b, 0);

  let balances = null;
  let transfers = [];
  let paidNote = null;
  if (paidCount === 0) {
    paidNote = "none";
  } else if (paidTotal !== total) {
    paidNote = "mismatch";
  } else {
    balances = paidBy.map((p, i) => p - shares[i]);
    transfers = settle(balances).map((t) => ({ ...t, fromName: names[t.from], toName: names[t.to] }));
  }

  return {
    valid: true,
    people,
    names,
    method,
    expenses,
    total,
    weights,
    weightPct,
    shares,
    paidBy,
    paidTotal,
    paidCount,
    paidNote, // null：精算あり／"none"：立替の入力なし／"mismatch"：立替合計が共通費合計と不一致
    paidDiff: paidTotal - total,
    balances,
    transfers,
  };
}
