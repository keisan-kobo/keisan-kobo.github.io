// カセットガスストーブはボンベ1本で何時間（純粋関数。ブラウザと Node の両方で使う）
//   1日の本数 ＝ 1日の使用時間（分）÷ 1本の時間（分）
//   手持ちでもつ日数 ＝ 手持ちの本数 × 1本の時間 ÷ 1日の使用時間
//   1か月の本数 ＝ 1日の本数 × 日数（切り上げ）
// 1本の時間は、イワタニ公式オンラインショップの値（気温20〜25℃の実測。2026-12-24 確認）

export const MODELS = {
  std: { name: "マイ暖（標準運転）", min: 200 },
  eco: { name: "マイ暖（エコモード）", min: 230 },
  mini: { name: "マイ暖mini（最大火力）", min: 220 },
  maru: { name: "マル暖プラス（最大火力）", min: 100 },
};
const EPS = 1e-9;
const ok = (v) => typeof v === "number" && Number.isFinite(v) && v > 0;

export const ceil = (n) => Math.ceil(n - EPS);
export const floor1 = (n) => Math.floor(n * 10 + 1e-7) / 10;

/** @param {{minutes:number,hours:number,stock:number,days:number,price:number|null}} p */
export function stove({ minutes, hours, stock, days, price = null }) {
  const NG = (reason) => ({ valid: false, reason });
  if (!ok(minutes) || minutes > 1440) return NG("ボンベ1本の時間を、1〜1440分で入れてください。3時間20分なら 200 です。");
  if (!ok(hours) || hours > 24) return NG("1日に使う時間の合計を、0より大きく24以下の時間で入れてください。");
  if (!Number.isInteger(stock) || stock < 0 || stock > 999) return NG("家にあるボンベは、0〜999の整数で入れてください。");
  if (!Number.isInteger(days) || days < 1 || days > 31) return NG("1か月に使う日数を、1〜31の整数で入れてください。");
  if (price !== null && (!ok(price) || price > 10000)) return NG("ボンベ1本の値段は、0より大きく10,000円以下で入れてください。使わないときは空にします。");
  const perDay = (hours * 60) / minutes;
  const month = ceil(perDay * days);
  return { valid: true, perDay, haveDays: stock / perDay, month, packs: Math.ceil(month / 3), short: Math.max(0, month - stock), cost: price === null ? null : month * price };
}

export function hm(min) {
  const m = Math.round(min);
  const h = Math.floor(m / 60);
  return `${h ? h + "時間" : ""}${m % 60 || !h ? (m % 60) + "分" : ""}`;
}
