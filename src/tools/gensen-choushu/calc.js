// 報酬・料金（原稿料・講演料など）の源泉徴収税額・手取り・逆算（純粋関数。ブラウザと Node の両方で使う）
// 根拠：国税庁 タックスアンサー No.2795（税額の表：100万円以下 10.21%、超える部分 20.42%、1円未満切り捨て）、
//       No.2792 とそのQ&A（手取契約の逆算：手取額÷0.8979、(手取額−102,100)÷0.7958）。令和8年4月1日現在法令等。
// 率は復興特別所得税を含む（所得税10%×102.1%＝10.21%、20%×102.1%＝20.42%）。
// 扱う範囲：原稿料・講演料など「100万円以下 10.21%／超える部分 20.42%」の区分だけ。
//          弁護士・司法書士等の報酬（控除額あり）、ホステス報酬、外交員報酬などは扱わない。
// 金額は円。1円未満は切り捨て。

export const BORDER = 1000000; // 100万円
export const RATE_LOW = 1021; // 10.21%（1万分率）
export const RATE_HIGH = 2042; // 20.42%
export const BASE_TAX = 102100; // 100万円 × 10.21%

const NG = (reason) => ({ valid: false, reason });
const empty = (v) => v === undefined || v === null || v === "";

/** 源泉徴収税額。base は源泉徴収の対象とする金額（支払金額）。 */
export function withholding(base) {
  const b = Math.floor(base);
  if (!(b > 0)) return 0;
  if (b <= BORDER) return Math.floor((b * RATE_LOW) / 10000);
  return Math.floor(((b - BORDER) * RATE_HIGH) / 10000) + BASE_TAX;
}

/** 消費税の区分：税抜 excl と消費税 tax、税込 incl。rate は % */
function split(amount, basis, rate) {
  if (!(rate > 0)) return { excl: amount, tax: 0, incl: amount };
  if (basis === "incl") {
    const tax = Math.floor((amount * rate) / (100 + rate));
    return { excl: amount - tax, tax, incl: amount };
  }
  const tax = Math.floor((amount * rate) / 100);
  return { excl: amount, tax, incl: amount + tax };
}

/**
 * 順算：報酬額から源泉徴収税額と手取り（振込額）を出す。
 * @param {object} p
 * @param {number} p.amount    報酬額
 * @param {string} p.basis     "excl"（税抜）| "incl"（税込）
 * @param {number} p.rate      消費税率（%）。10 または 0（消費税なし）
 * @param {boolean} p.separate 請求書等で報酬と消費税が明確に区分されているか
 */
export function forward(p = {}) {
  if (empty(p.amount)) return NG("報酬額を入れてください。");
  const amount = Number(p.amount);
  if (!Number.isFinite(amount) || amount < 1 || amount > 1e11) return NG("報酬額は 1 円以上の数で入れてください。");
  if (!Number.isInteger(amount)) return NG("報酬額は円単位の整数で入れてください。");
  const rate = Number(p.rate) > 0 ? Number(p.rate) : 0;
  const s = split(amount, p.basis === "incl" ? "incl" : "excl", rate);
  const separated = Boolean(p.separate) && s.tax > 0;
  const base = separated ? s.excl : s.incl; // 源泉徴収の対象とする金額
  const tax = withholding(base);
  return {
    valid: true,
    excl: s.excl,
    consumption: s.tax,
    incl: s.incl,
    separated,
    base,
    withholding: tax,
    net: s.incl - tax,
    over: base > BORDER,
    lowPart: Math.min(base, BORDER),
    highPart: Math.max(0, base - BORDER),
    effective: s.incl > 0 ? (tax / s.incl) * 100 : 0,
  };
}

const netOf = (excl, rate, separate) => {
  const s = split(excl, "excl", rate);
  const base = separate && s.tax > 0 ? s.excl : s.incl;
  return s.incl - withholding(base);
};

/** 国税庁Q&Aの式（手取額から支払金額を求める）。消費税なし、または区分記載ありのとき。 */
function qaGuess(net, rate, separate) {
  const r = separate ? rate : 0; // 区分記載なしのときは税込の額を対象にするので、まず消費税なしの式で求める
  const d1 = 10000 + 100 * r - RATE_LOW;
  const d2 = 10000 + 100 * r - RATE_HIGH;
  const switchNet = Math.floor((BORDER * (10000 + 100 * r)) / 10000) - BASE_TAX; // 100万円の点の手取額
  if (net <= switchNet) return Math.floor((net * 10000) / d1);
  return Math.floor(((net - BASE_TAX) * 10000) / d2);
}

/**
 * 逆算：手取り（振込額）から、請求する報酬額（税抜）を求める。
 * @param {object} p
 * @param {number} p.net       手取り（振込額＝請求額の税込合計 − 源泉徴収税額）
 * @param {number} p.rate      消費税率（%）
 * @param {boolean} p.separate 区分記載の有無
 */
export function reverse(p = {}) {
  if (empty(p.net)) return NG("手取り（振込額）を入れてください。");
  const net = Number(p.net);
  if (!Number.isFinite(net) || net < 1 || net > 1e11) return NG("手取りは 1 円以上の数で入れてください。");
  if (!Number.isInteger(net)) return NG("手取りは円単位の整数で入れてください。");
  const rate = Number(p.rate) > 0 ? Number(p.rate) : 0;
  const separate = Boolean(p.separate);
  const f = (x) => netOf(x, rate, separate);
  // net(x) は x について増えるだけ（減らない）。net(x)>=目標 になる最小の x を二分探索
  let lo = 0;
  let hi = net * 2 + 10;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (f(mid) >= net) hi = mid;
    else lo = mid + 1;
  }
  const x0 = lo;
  if (x0 < 1) return NG("手取りが小さすぎます。");
  let guess = qaGuess(net, rate, separate);
  if (!separate && rate > 0) guess = Math.floor((guess * 100) / (100 + rate));
  const x = f(guess) === net && guess >= 1 ? guess : x0;
  const fw = forward({ amount: x, basis: "excl", rate, separate });
  return { ...fw, exact: fw.net === net, target: net, diff: fw.net - net };
}
