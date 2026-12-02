// 燃費・ガソリン代の計算（純粋関数）
export const DEFAULT_PRICE = 170; // 円/L の仮の目安（最新値は資源エネルギー庁の調査で確認して入力）

const NG = (reason) => ({ valid: false, reason });
const empty = (v) => v === undefined || v === null || v === "";
function pos(v, label, { allowZero = false } = {}) {
  if (empty(v)) return { err: `${label}を入れてください。` };
  const n = Number(v);
  if (!Number.isFinite(n)) return { err: `${label}は数字で入れてください。` };
  if (allowZero ? n < 0 : n <= 0) return { err: `${label}は${allowZero ? " 0 以上" : " 0 より大きい数"}で入れてください。` };
  return { n };
}

/** 満タン法：燃費（km/L）＝ 走行距離（km）÷ 給油量（L）。price があれば 1km あたりの費用も返す */
export function fuelEconomy({ distance, liters, price } = {}) {
  const d = pos(distance, "走行距離");
  if (d.err) return NG(d.err);
  const l = pos(liters, "給油量");
  if (l.err) return NG(l.err);
  const out = { valid: true, kmpl: d.n / l.n, litersPer100km: (l.n / d.n) * 100 };
  if (!empty(price)) {
    const p = pos(price, "ガソリン単価", { allowZero: true });
    if (p.err) return NG(p.err);
    out.total = l.n * p.n;
    out.perKm = (l.n * p.n) / d.n;
  }
  return out;
}

/**
 * ガソリン代：必要なガソリン量（L）＝ 距離 ÷ 燃費、費用 ＝ L × 単価
 * roundTrip が真なら距離を2倍。tripsPerMonth があれば月・年（12か月）も返す。
 */
export function tripCost({ distance, kmpl, price, roundTrip = false, tripsPerMonth } = {}) {
  const d = pos(distance, "距離");
  if (d.err) return NG(d.err);
  const k = pos(kmpl, "燃費");
  if (k.err) return NG(k.err);
  const p = pos(price, "ガソリン単価", { allowZero: true });
  if (p.err) return NG(p.err);
  const km = d.n * (roundTrip ? 2 : 1);
  const liters = km / k.n;
  const cost = liters * p.n;
  const out = { valid: true, km, liters, cost, perKm: p.n / k.n };
  if (!empty(tripsPerMonth)) {
    const t = pos(tripsPerMonth, "月の回数", { allowZero: true });
    if (t.err) return NG(t.err);
    out.month = cost * t.n;
    out.year = cost * t.n * 12;
    out.monthLiters = liters * t.n;
    out.yearLiters = liters * t.n * 12;
  }
  return out;
}
