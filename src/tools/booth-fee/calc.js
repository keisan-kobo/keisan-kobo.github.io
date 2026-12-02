// BOOTH のサービス利用料（販売手数料）の計算。純粋関数。
// 料率 5.6% + 固定 45円（2025年10月28日13時以降の注文。小数点以下は切り上げ）
// 出典：https://booth.pm/announcements/832 （確認日 2026-12-02）。料率は変わることがある。
export const FEE_RATE_PERMILLE = 56; // 5.6% = 56/1000
export const FEE_FIXED = 45; // 円/件

const NG = (reason) => ({ valid: false, reason });
const empty = (v) => v === undefined || v === null || v === "";

function intOf(v, label) {
  if (empty(v)) return { err: `${label}を入れてください。` };
  const n = Number(v);
  if (!Number.isFinite(n)) return { err: `${label}は数字で入れてください。` };
  if (n < 0) return { err: `${label}は 0 以上で入れてください。` };
  if (!Number.isInteger(n)) return { err: `${label}は円単位の整数で入れてください。` };
  return { n };
}

/** 1件あたりの手数料（円）。価格 0（無料配布）は 0 円。 */
export function boothFee(price) {
  if (!(price > 0)) return 0;
  return Math.ceil((price * FEE_RATE_PERMILLE) / 1000) + FEE_FIXED;
}

/** 価格 → 手数料・受取額 */
export function feeFromPrice(price) {
  const r = intOf(price, "価格");
  if (r.err) return NG(r.err);
  const fee = boothFee(r.n);
  const net = r.n - fee;
  return { valid: true, price: r.n, fee, net, ratio: r.n > 0 ? fee / r.n : 0, negative: net < 0 };
}

/** 受け取りたい額 → 必要な価格（受取額がその額以上になる最小の価格） */
export function priceFromNet(target) {
  const r = intOf(target, "受け取りたい額");
  if (r.err) return NG(r.err);
  if (r.n === 0) return { valid: true, target: 0, price: 0, fee: 0, net: 0 };
  let p = Math.max(1, Math.floor((r.n + FEE_FIXED) / (1 - FEE_RATE_PERMILLE / 1000)) - 5);
  while (p - boothFee(p) < r.n) p++;
  return { valid: true, target: r.n, price: p, fee: boothFee(p), net: p - boothFee(p) };
}
