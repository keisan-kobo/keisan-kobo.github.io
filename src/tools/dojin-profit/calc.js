// 同人誌・グッズの頒布価格と利益の計算（純粋関数）。BOOTH 手数料は booth-fee の関数を再利用。
import { boothFee } from "../booth-fee/calc.js";

const NG = (reason) => ({ valid: false, reason });
const empty = (v) => v === undefined || v === null || v === "";
function nn(v, label, { int = false, min1 = false } = {}) {
  if (empty(v)) return { err: `${label}を入れてください。` };
  const n = Number(v);
  if (!Number.isFinite(n)) return { err: `${label}は数字で入れてください。` };
  if (n < 0) return { err: `${label}は 0 以上で入れてください。` };
  if (int && !Number.isInteger(n)) return { err: `${label}は整数で入れてください。` };
  if (min1 && n < 1) return { err: `${label}は 1 以上で入れてください。` };
  return { n };
}
const optZero = (v) => (empty(v) ? 0 : v);

/**
 * @param {object} p
 * @param {number} p.copies        刷った部数（1以上の整数）
 * @param {"total"|"unit"} p.printMode  印刷費の入れ方（total＝総額 / unit＝1部あたり）
 * @param {number} p.printAmount   印刷費
 * @param {number[]} [p.expenses]  その他経費（参加費・交通費・送料・梱包など。空欄は0）
 * @param {number} p.price         頒布価格（1部あたり。整数）
 * @param {number} [p.soldHand]    イベント等の手売りの頒布数（空欄は0）
 * @param {number} [p.soldBooth]   BOOTH 通販の頒布数（空欄は0）。手数料は booth-fee と同じ式
 */
export function dojinProfit(p = {}) {
  const c = nn(p.copies, "刷った部数", { int: true, min1: true });
  if (c.err) return NG(c.err);
  const unit = p.printMode === "unit";
  const pa = nn(p.printAmount, unit ? "印刷費（1部あたり）" : "印刷費（総額）");
  if (pa.err) return NG(pa.err);
  const price = nn(p.price, "頒布価格", { int: true });
  if (price.err) return NG(price.err);
  const hand = nn(optZero(p.soldHand), "手売りの頒布数", { int: true });
  if (hand.err) return NG(hand.err);
  const booth = nn(optZero(p.soldBooth), "BOOTH の頒布数", { int: true });
  if (booth.err) return NG(booth.err);
  let other = 0;
  for (const [i, e] of (p.expenses || []).entries()) {
    const x = nn(optZero(e), `その他経費（${i + 1}つ目）`);
    if (x.err) return NG(x.err);
    other += x.n;
  }
  if (hand.n + booth.n > c.n) return NG("頒布数の合計が、刷った部数を超えています。");

  const printTotal = unit ? pa.n * c.n : pa.n;
  const cost = printTotal + other;
  const fee = boothFee(price.n);
  const sold = hand.n + booth.n;
  const sales = price.n * sold;
  const feeTotal = fee * booth.n;
  const revenue = sales - feeTotal;
  const share = sold > 0 ? booth.n / sold : 0; // 通販の割合（損益分岐の計算に使う）
  const netPerCopy = price.n - share * fee; // 1部売れたときの手取りの平均
  let breakEven = null;
  if (cost === 0) breakEven = 0;
  else if (netPerCopy > 0) breakEven = Math.ceil(Math.round((cost / netPerCopy) * 1e6) / 1e6);
  return {
    valid: true,
    printTotal,
    other,
    cost,
    costPerCopy: cost / c.n,
    sold,
    sales,
    feeTotal,
    revenue,
    profit: revenue - cost,
    breakEven,
    breakEvenOver: breakEven !== null && breakEven > c.n, // 刷った部数を全部売っても届かない
    unsold: c.n - sold,
    boothFeePerSale: fee,
    boothShare: share,
    netPerCopy,
  };
}
