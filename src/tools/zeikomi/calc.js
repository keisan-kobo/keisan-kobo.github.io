// 消費税の税込⇔税抜の計算（純粋関数）。税率は標準 10%・軽減 8%（国税・地方税の合計）と、
// 2027年4月1日〜2029年3月31日の飲食料品の 1%（令和8年法律第102号、2026年12月14日成立。国税庁 消費税率引下げ特設サイト）。
export const RATES = [10, 8, 1];
export const MODES = { floor: "切り捨て", round: "四捨五入", ceil: "切り上げ" };

const NG = (reason) => ({ valid: false, reason });
const empty = (v) => v === undefined || v === null || v === "";

// 浮動小数点の誤差で端数判定が狂わないよう、1e-6 で丸めてから処理する
function rnd(x, mode) {
  const v = Math.round(x * 1e6) / 1e6;
  if (mode === "ceil") return Math.ceil(v);
  if (mode === "round") return Math.floor(v + 0.5);
  return Math.floor(v);
}

function amountOf(v) {
  if (empty(v)) return { err: "金額を入れてください。" };
  const n = Number(v);
  if (!Number.isFinite(n)) return { err: "金額は数字で入れてください。" };
  if (n < 0) return { err: "金額は 0 以上で入れてください。" };
  return { n };
}
const okRate = (r) => RATES.includes(Number(r));
const okMode = (m) => Object.prototype.hasOwnProperty.call(MODES, m);

/** 税抜 → 税込：税額 = 税抜 × 税率、端数処理 */
export function fromExcl(excl, rate, mode = "floor") {
  const tax = rnd((excl * rate) / 100, mode);
  return { excl, tax, incl: excl + tax };
}
/** 税込 → 税抜：税額 = 税込 × 税率 ÷ (100+税率)、端数処理。税抜 = 税込 − 税額 */
export function fromIncl(incl, rate, mode = "floor") {
  const tax = rnd((incl * rate) / (100 + rate), mode);
  return { excl: incl - tax, tax, incl };
}

/**
 * 1件の計算。direction="excl"：amount は税抜（税込を出す）／"incl"：amount は税込（税抜を出す）
 */
export function calcSingle(p = {}) {
  const a = amountOf(p.amount);
  if (a.err) return NG(a.err);
  if (!okRate(p.rate)) return NG("税率は 10%・8%・1% のどれかを選んでください。");
  const mode = p.mode ?? "floor";
  if (!okMode(mode)) return NG("端数処理の指定が正しくありません。");
  const rate = Number(p.rate);
  const direction = p.direction === "incl" ? "incl" : "excl";
  const r = direction === "incl" ? fromIncl(a.n, rate, mode) : fromExcl(a.n, rate, mode);
  return { valid: true, rate, mode, direction, ...r };
}

/**
 * 複数行の合計。税率ごとに合計してから税額を1回計算する方式（byRate）と、
 * 1行ごとに税額を出して足す方式（perLine）を両方返す。lines: [{amount, rate}]（空欄の行は無視）
 */
export function calcLines(p = {}) {
  const mode = p.mode ?? "floor";
  if (!okMode(mode)) return NG("端数処理の指定が正しくありません。");
  const direction = p.direction === "incl" ? "incl" : "excl";
  const rows = [];
  for (const [i, ln] of (p.lines || []).entries()) {
    if (empty(ln.amount)) continue;
    const a = amountOf(ln.amount);
    if (a.err) return NG(`${i + 1}行目：${a.err}`);
    if (!okRate(ln.rate)) return NG(`${i + 1}行目：税率は 10%・8%・1% のどれかを選んでください。`);
    rows.push({ amount: a.n, rate: Number(ln.rate) });
  }
  if (!rows.length) return NG("金額を1行以上入れてください。");
  const calc = direction === "incl" ? fromIncl : fromExcl;
  const perLine = { excl: 0, tax: 0, incl: 0 };
  const groups = {};
  for (const r of rows) {
    const x = calc(r.amount, r.rate, mode);
    perLine.excl += x.excl;
    perLine.tax += x.tax;
    perLine.incl += x.incl;
    groups[r.rate] = (groups[r.rate] || 0) + r.amount;
  }
  const byRate = { excl: 0, tax: 0, incl: 0, groups: [] };
  for (const rate of RATES) {
    if (groups[rate] === undefined) continue;
    const x = calc(groups[rate], rate, mode);
    byRate.excl += x.excl;
    byRate.tax += x.tax;
    byRate.incl += x.incl;
    byRate.groups.push({ rate, sum: groups[rate], ...x });
  }
  return { valid: true, direction, mode, count: rows.length, byRate, perLine, diff: perLine.tax - byRate.tax };
}
