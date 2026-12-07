// 退職後の健康保険：任意継続と国民健康保険の保険料を、月数ぶん並べて比べる（目安）。
// 保険料は利用者が入れた額をそのまま使う。制度の判定（どちらが良いか、扶養の可否）はしない。

// 任意継続の加入期間（協会けんぽ：2年間）。比べる月数の上限に使う。
export const MAX_MONTHS = 24;

function isAmount(v) {
  return typeof v === "number" && Number.isFinite(v) && v >= 0;
}

/**
 * @param {object} p
 * @param {"monthly"|"zaishoku"} p.ninniMode  任意継続の入力方法（月額を直接／在職中の本人負担額×2）
 * @param {number} [p.ninniValue]             任意継続の入力値（円）。未入力は NaN か undefined
 * @param {"monthly"|"yearly"} p.kokuhoMode   国保の入力方法（月額／年額）
 * @param {number} [p.kokuhoValue]            国保の入力値（円）
 * @param {number} p.months                   比べる月数（1〜24 の整数）
 * @param {boolean} [p.fuyou]                 扶養の0円の比較行を出すか
 */
export function kenpoTaishokugo(p) {
  const { ninniMode = "monthly", kokuhoMode = "monthly", months, fuyou = false } = p;
  if (typeof months !== "number" || !Number.isInteger(months) || months < 1 || months > MAX_MONTHS) {
    return { valid: false, reason: `比べる月数は 1〜${MAX_MONTHS} の整数で入れてください。` };
  }
  const hasN = p.ninniValue !== undefined && !Number.isNaN(p.ninniValue);
  const hasK = p.kokuhoValue !== undefined && !Number.isNaN(p.kokuhoValue);
  if (hasN && !isAmount(p.ninniValue)) return { valid: false, reason: "任意継続の保険料は 0 以上の数で入れてください。" };
  if (hasK && !isAmount(p.kokuhoValue)) return { valid: false, reason: "国民健康保険の保険料は 0 以上の数で入れてください。" };

  const items = [];
  let ninni = null;
  let kokuho = null;
  if (hasN) {
    const monthly = ninniMode === "zaishoku" ? p.ninniValue * 2 : p.ninniValue;
    ninni = { key: "ninni", monthly, total: Math.round(monthly * months) };
    items.push(ninni);
  }
  if (hasK) {
    const monthly = kokuhoMode === "yearly" ? p.kokuhoValue / 12 : p.kokuhoValue;
    // 年額のときは掛けてから割る（÷12 の誤差で .5 の丸めが1円ずれないように）
    const total = kokuhoMode === "yearly" ? Math.round((p.kokuhoValue * months) / 12) : Math.round(monthly * months);
    kokuho = { key: "kokuho", monthly, total };
    items.push(kokuho);
  }
  if (fuyou) items.push({ key: "fuyou", monthly: 0, total: 0 });

  const diffs = [];
  // 差は「左の合計 − 右の合計」。プラスなら左のほうが合計が大きい（良し悪しの判定ではない）。
  if (ninni && kokuho) diffs.push({ left: "kokuho", right: "ninni", value: kokuho.total - ninni.total });
  if (ninni && fuyou) diffs.push({ left: "ninni", right: "fuyou", value: ninni.total });
  if (kokuho && fuyou) diffs.push({ left: "kokuho", right: "fuyou", value: kokuho.total });

  return { valid: true, months, items, diffs, empty: !ninni && !kokuho };
}
