// フリマの手数料・送料・梱包資材費を引いた利益と利益率。公的な数値・特定サービスの料率は使わない
// （手数料率・送料・梱包資材費・仕入れ値はすべて利用者の入力）。
// 端数：販売手数料 ＝ 販売価格 × 手数料率 を、円未満は「切り上げ」（利益を少なめに見る側）。
// サービスによって端数処理は違うことがあるため、手数料は「目安」。
// 浮動小数点の誤差（例 1000×7% が 70.00000000000001 になる）で1円ずれないよう、整数にそろえてから計算する。

const MAX = 1e7; // 1,000万円まで（これを超えると手数料の整数計算が倍精度の範囲を超えるおそれがあるため）
const blank = (v) => v === undefined || v === null || Number.isNaN(v);

// 表示用：円未満を四捨五入（浮動小数の誤差を先に丸める）
export function roundYen(x) {
  return Math.round(Math.round(x * 1e6) / 1e6);
}
const r6 = (x) => Math.round(x * 1e6) / 1e6;

/** 販売手数料（円未満切り上げ）。price: 円、ratePct: %（0〜100）。 */
export function feeOf(price, ratePct) {
  // price × rate / 100 を、rate を 1/1000% 単位の整数にして計算（単位 1/100000 円）
  const scaled = Math.round(price * 1e3) * Math.round(ratePct * 1e3); // 円×1e3 × %×1e3
  // 手数料(円) = scaled / (1e3 × 1e3 × 100)
  const den = 1e8;
  return Math.floor((scaled + den - 1) / den);
}

const fieldErr = (label, name) => `「${name}」の${label}は0以上の数で入れてください。`;

/**
 * rows: [{ name, price, feeRate, shipping, packing, cost }]
 *   price が空欄の行は無視。shipping / packing / cost の空欄は 0。feeRate の空欄はエラー。
 * options: { payoutFee }  出金・振込の手数料（合計に1回だけ引く金額。任意、空欄は 0）
 */
export function calcFurima(rows, options = {}) {
  if (!Array.isArray(rows)) return { valid: false, reason: "行を入れてください。" };
  const items = [];
  for (const row of rows) {
    if (blank(row?.price)) continue;
    const name = row.name && String(row.name).trim() ? String(row.name).trim() : "（品名なし）";
    const price = row.price;
    if (!Number.isFinite(price) || price < 0) return { valid: false, reason: fieldErr("販売価格", name) };
    if (blank(row.feeRate)) return { valid: false, reason: `「${name}」の販売手数料率を入れてください。` };
    if (!Number.isFinite(row.feeRate) || row.feeRate < 0) return { valid: false, reason: fieldErr("販売手数料率", name) };
    if (row.feeRate > 100) return { valid: false, reason: `「${name}」の販売手数料率は100%以下で入れてください。` };
    const other = {};
    for (const [key, label] of [["shipping", "送料"], ["packing", "梱包資材費"], ["cost", "仕入れ値"]]) {
      const v = row[key];
      if (blank(v)) {
        other[key] = 0;
        continue;
      }
      if (!Number.isFinite(v) || v < 0) return { valid: false, reason: fieldErr(label, name) };
      other[key] = v;
    }
    if (price > MAX || other.shipping > MAX || other.packing > MAX || other.cost > MAX)
      return { valid: false, reason: `「${name}」の金額が大きすぎます。` };
    const fee = feeOf(price, row.feeRate);
    const net = r6(price - fee - other.shipping - other.packing); // 手元に残る金額（仕入れ値を引く前）
    const profit = r6(net - other.cost);
    items.push({
      name,
      price,
      feeRate: row.feeRate,
      fee,
      shipping: other.shipping,
      packing: other.packing,
      cost: other.cost,
      net,
      profit,
      margin: price > 0 ? profit / price : null, // 比（0.25 = 25%）
      loss: profit < 0,
    });
  }
  if (items.length === 0) return { valid: false, reason: "販売価格を入れた行がありません。" };

  let payoutFee = 0;
  if (!blank(options.payoutFee)) {
    if (!Number.isFinite(options.payoutFee) || options.payoutFee < 0 || options.payoutFee > MAX)
      return { valid: false, reason: "出金・振込の手数料は0以上の数で入れてください。" };
    payoutFee = options.payoutFee;
  }

  const sum = (k) => r6(items.reduce((s, i) => s + i[k], 0));
  const totalPrice = sum("price");
  const totalProfit = r6(sum("profit") - payoutFee);
  return {
    valid: true,
    items,
    count: items.length,
    totalPrice,
    totalFee: sum("fee"),
    totalShipping: sum("shipping"),
    totalPacking: sum("packing"),
    totalCost: sum("cost"),
    totalNet: sum("net"),
    payoutFee,
    totalProfit,
    totalMargin: totalPrice > 0 ? totalProfit / totalPrice : null,
    loss: totalProfit < 0,
  };
}

/**
 * 逆算：利益を target 円残すための最小の販売価格（円単位、切り上げ）。
 * 条件：価格 − 手数料(円未満切り上げ) − 送料 − 梱包資材費 − 仕入れ値 ≧ target
 */
export function calcReverse({ target, feeRate, shipping, packing, cost }) {
  if (blank(target) || !Number.isFinite(target)) return { valid: false, reason: "残したい利益を入れてください。" };
  if (target < 0 || target > MAX) return { valid: false, reason: "残したい利益は0以上の数で入れてください。" };
  if (blank(feeRate)) return { valid: false, reason: "販売手数料率を入れてください。" };
  if (!Number.isFinite(feeRate) || feeRate < 0) return { valid: false, reason: "販売手数料率は0以上の数で入れてください。" };
  if (feeRate >= 100) return { valid: false, reason: "手数料率が100%以上だと、どんな価格でも利益が残りません。" };
  const f = [shipping, packing, cost].map((v) => (blank(v) ? 0 : v));
  if (f.some((v) => !Number.isFinite(v) || v < 0 || v > MAX))
    return { valid: false, reason: "送料・梱包資材費・仕入れ値は0以上の数で入れてください。" };
  const need = r6(target + f[0] + f[1] + f[2]); // 手数料を除いて、価格が最低限まかなう額
  const keep = (p) => r6(p - feeOf(p, feeRate)); // 価格から手数料を引いた額（価格に対して増え続ける）
  if (need / (1 - feeRate / 100) > MAX) return { valid: false, reason: "必要な販売価格が1,000万円を超えるため、計算できません。" };
  let p = Math.max(0, Math.ceil(need / (1 - feeRate / 100)) - 2);
  while (keep(p) < need) p++;
  const fee = feeOf(p, feeRate);
  const profit = r6(p - fee - f[0] - f[1] - f[2]);
  return { valid: true, price: p, fee, profit, margin: p > 0 ? profit / p : null };
}
