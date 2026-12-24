// 割引・パーセント計算（純粋関数）。金額は円。
// 割引の指定：unit = "percent"（○%引き）/ "wari"（○割引き。1割=10%）/ "yen"（○円引き）
// 端数処理 mode = "floor"（切り捨て）/ "round"（四捨五入）/ "ceil"（切り上げ）。円未満は最終の価格で処理する。

const empty = (v) => v === undefined || v === null || v === "";
const NG = (reason) => ({ valid: false, reason });
export const MODES = { floor: "切り捨て", round: "四捨五入", ceil: "切り上げ" };
export const UNITS = { percent: "%引き", wari: "割引き", yen: "円引き" };

/** 円未満の端数処理（浮動小数の誤差を丸めてから処理する）。 */
export function roundYen(x, mode = "floor") {
  const y = Math.round(x * 1e6) / 1e6;
  if (mode === "round") return Math.round(y);
  if (mode === "ceil") return Math.ceil(y);
  return Math.floor(y);
}

function toPercent(value, unit) {
  if (unit === "wari") return value * 10;
  return value;
}

function num(v, name, { min = 0, max = Infinity, gt = false } = {}) {
  if (empty(v)) return { err: `${name}を入れてください。` };
  const n = Number(v);
  if (!Number.isFinite(n) || (gt ? n <= min : n < min) || n > max) return { err: `${name}は${gt ? min + "より大きい" : min + "以上"}${Number.isFinite(max) ? "、" + max + "以下" : ""}の数で入れてください。` };
  return { n };
}

/** 割引後の価格。 */
export function discounted({ price, value, unit = "percent", mode = "floor" } = {}) {
  const a = num(price, "元の価格");
  if (a.err) return NG(a.err);
  const b = num(value, "割引", { max: unit === "yen" ? Infinity : unit === "wari" ? 10 : 100 });
  if (b.err) return NG(b.err);
  if (unit === "yen" && b.n > a.n) return NG("割引額が元の価格を超えています。");
  const raw = unit === "yen" ? a.n - b.n : (a.n * (100 - toPercent(b.n, unit))) / 100;
  const after = roundYen(raw, mode);
  return { valid: true, price: a.n, after, off: a.n - after, rate: a.n > 0 ? ((a.n - after) / a.n) * 100 : 0 };
}

/** 逆算のときの端数処理。割引後を切り捨てる店なら、元の価格は切り上げないと、割引後の価格に戻らない。 */
export const INVERSE = { floor: "ceil", round: "round", ceil: "floor" };

/** 割引後の価格と割引から、元の価格を逆算する（割引率のみ。円引きは 割引後＋割引額）。 */
export function original({ after, value, unit = "percent", mode = "round" } = {}) {
  const a = num(after, "割引後の価格");
  if (a.err) return NG(a.err);
  const b = num(value, "割引", { max: unit === "yen" ? Infinity : unit === "wari" ? 10 : 100 });
  if (b.err) return NG(b.err);
  let raw;
  if (unit === "yen") raw = a.n + b.n;
  else {
    const pct = toPercent(b.n, unit);
    if (pct >= 100) return NG("100% 引きの場合は、元の価格を逆算できません。");
    raw = (a.n * 100) / (100 - pct);
  }
  return { valid: true, after: a.n, price: roundYen(raw, mode), exact: raw };
}

/** 元の価格と割引後の価格から、何%引き（何割引き）かを求める。 */
export function rateOf({ price, after } = {}) {
  const a = num(price, "元の価格", { min: 0, gt: true });
  if (a.err) return NG(a.err);
  const b = num(after, "割引後の価格");
  if (b.err) return NG(b.err);
  if (b.n > a.n) return NG("割引後の価格が元の価格より高くなっています。");
  const off = a.n - b.n;
  const pct = (off / a.n) * 100;
  return { valid: true, price: a.n, after: b.n, off, percent: pct, wari: pct / 10 };
}

/** 2段階割引（○%引きのあとにさらに○%引き）。合計の割引率は 1 −（1−a）×（1−b）。 */
export function twoStep({ price, d1, d2, mode = "floor" } = {}) {
  const a = num(price, "元の価格");
  if (a.err) return NG(a.err);
  const x = num(d1, "1回目の割引", { max: 100 });
  if (x.err) return NG(x.err);
  const y = num(d2, "2回目の割引", { max: 100 });
  if (y.err) return NG(y.err);
  const combined = (1 - (1 - x.n / 100) * (1 - y.n / 100)) * 100;
  const raw = a.n * (1 - x.n / 100) * (1 - y.n / 100);
  const after = roundYen(raw, mode);
  const afterFirst = roundYen(a.n * (1 - x.n / 100), mode); // 途中で端数処理した場合の参考
  const afterStepRound = roundYen(afterFirst * (1 - y.n / 100), mode);
  return { valid: true, price: a.n, after, afterFirst, afterStepRound, combined, off: a.n - after };
}

/**
 * ポイント還元を含めた実質の割引率。
 * 割引後の支払額に対して還元率のポイントが付き、1ポイント＝1円として使うと考える（ポイントは円未満切り捨て）。
 */
export function pointReal({ price, value = 0, unit = "percent", point, mode = "floor" } = {}) {
  const d = discounted({ price, value: empty(value) ? 0 : value, unit, mode });
  if (!d.valid) return d;
  const p = num(point, "ポイント還元率", { max: 100 });
  if (p.err) return NG(p.err);
  const points = Math.floor(Math.round(d.after * p.n * 1e4) / 1e4 / 100 + 1e-9);
  const real = d.after - points;
  return { valid: true, price: d.price, after: d.after, points, real, rate: d.price > 0 ? ((d.price - real) / d.price) * 100 : 0 };
}
