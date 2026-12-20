// 食料品の消費税が8%から1%になったときに減る税額（純粋関数。ブラウザと Node の両方で使う）
//   減る税額 ＝ 今の税込額 ÷ 1.08 ×（0.08 − 0.01）
// 根拠：国税庁 消費税率引下げ特設サイト（令和8年法律第102号、2026年12月14日成立）
// 期間：2027年4月1日〜2029年3月31日。対象は8%の飲食料品と同じ範囲（酒・外食は10%のまま）

export const OLD_RATE = 8;
export const NEW_RATE = 1;
export const PERIOD_MONTHS = 24;

const NG = (reason) => ({ valid: false, reason });
const empty = (v) => v === undefined || v === null || v === "";

/** 本体の値段（税抜）が変わらないとき、税込 incl 円（8%）のうち減る税額（丸めなし） */
export const taxCut = (incl) => (incl * (OLD_RATE - NEW_RATE)) / (100 + OLD_RATE);

/**
 * @param {object} p
 * @param {number} p.food     1か月の食費（税込、酒・外食を含めた合計）
 * @param {number} [p.drink]  そのうち酒（空欄=0）
 * @param {number} [p.eatOut] そのうち外食（空欄=0）
 */
export function foodTaxCut(p = {}) {
  if (empty(p.food)) return NG("1か月の食費を入れてください。");
  const food = Number(p.food);
  const drink = empty(p.drink) ? 0 : Number(p.drink);
  const eatOut = empty(p.eatOut) ? 0 : Number(p.eatOut);
  if (!(food > 0 && food <= 10000000)) return NG("1か月の食費は、0 より大きく 1,000万円以下の数で入れてください。");
  if (!(drink >= 0) || !(eatOut >= 0)) return NG("酒と外食は、0 以上の数で入れてください。");
  const target = food - drink - eatOut;
  if (target < 0) return NG("酒と外食の合計が、1か月の食費を超えています。食費には、酒と外食も含めた合計を入れてください。");
  const month = taxCut(target);
  return {
    valid: true,
    target, // 1%の対象（今は8%で払っている分、税込）
    other: drink + eatOut, // 10%のままの分
    month,
    year: month * 12,
    total: month * PERIOD_MONTHS,
    after: food - month, // 本体の値段が同じときの1か月の食費
    ratio: month / food, // 食費全体に対する割合
  };
}

// 表示用の丸め（四捨五入。計算の途中では使わない）
export function roundTo(n, digits = 0) {
  if (!Number.isFinite(n)) return NaN;
  const k = 10 ** digits;
  return Math.round(Math.round(n * k * 1e6) / 1e6) / k;
}
