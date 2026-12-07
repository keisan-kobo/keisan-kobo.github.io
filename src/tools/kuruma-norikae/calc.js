// 車を乗り続けるか買い替えるか：年ごとの累計費用と、累計が逆転する年数（純粋関数）。金額は円。
// 相場・税額・保険料などは持たず、すべて入力値で計算する。
//   燃料費（年）       ＝ 年間走行距離 ÷ 燃費 × 燃料単価
//   k年目の費用（今の車）＝ 年間の維持費 ＋ 維持費の年ごとの増加額 ×（k−1）＋ 燃料費
//   累計（今の車）      ＝ k年目までの費用の合計
//   累計（新しい車）    ＝ 購入額 − 今の車を今売った額 ＋ k年目までの（維持費＋増加額×(k−1)＋燃料費）の合計
//   逆転               ＝ 差（新 − 今）が初めて 0 以下になる年。年の途中は直線で補間した目安。

const empty = (v) => v === undefined || v === null || v === "";
const NG = (reason) => ({ valid: false, reason });

function readNum(v, name, { min = 0, required = true, dflt = 0, positive = false } = {}) {
  if (empty(v)) return required ? { err: `${name}を入れてください。` } : { val: dflt };
  const n = Number(v);
  if (!Number.isFinite(n)) return { err: `${name}は数で入れてください。` };
  if (positive ? !(n > 0) : n < min) return { err: positive ? `${name}は 0 より大きい数で入れてください。` : `${name}は ${min} 以上の数で入れてください。` };
  return { val: n };
}

export function fuelCostPerYear(km, kmpl, price) {
  return (km / kmpl) * price;
}

/**
 * @param {object} p
 * oldMaint 今の車の年間の維持費, oldKmpl 今の車の燃費(km/L), oldSell 今売った場合の想定額,
 * newPrice 新しい車の購入額, newMaint 新しい車の年間の維持費, newKmpl 新しい車の燃費,
 * km 年間走行距離, fuelPrice 燃料単価(円/L), years 見る年数（空=10, 最大50）,
 * oldGrow 今の車の維持費の年ごとの増加額（空=0）, newGrow 新しい車の維持費の年ごとの増加額（空=0）
 */
export function norikae(p = {}) {
  const f = {};
  const specs = [
    ["oldMaint", "今の車の年間の維持費", {}],
    ["oldKmpl", "今の車の燃費", { positive: true }],
    ["oldSell", "今売った場合の想定額", {}],
    ["newPrice", "新しい車の購入額", {}],
    ["newMaint", "新しい車の年間の維持費", {}],
    ["newKmpl", "新しい車の燃費", { positive: true }],
    ["km", "年間走行距離", {}],
    ["fuelPrice", "燃料単価", {}],
    ["years", "見る年数", { required: false, dflt: 10, positive: true }],
    ["oldGrow", "今の車の維持費の増加額", { required: false, dflt: 0 }],
    ["newGrow", "新しい車の維持費の増加額", { required: false, dflt: 0 }],
  ];
  for (const [k, name, o] of specs) {
    const r = readNum(p[k], name, o);
    if (r.err) return NG(r.err);
    f[k] = r.val;
  }
  const years = Math.round(f.years);
  if (years < 1 || years > 50) return NG("見る年数は 1〜50 年で入れてください。");

  const oldFuel = fuelCostPerYear(f.km, f.oldKmpl, f.fuelPrice);
  const newFuel = fuelCostPerYear(f.km, f.newKmpl, f.fuelPrice);
  const initial = f.newPrice - f.oldSell; // 乗り換えの持ち出し（マイナスもありうる）

  const rows = [{ year: 0, oldYear: 0, newYear: 0, oldCum: 0, newCum: initial, diff: initial }];
  let oldCum = 0;
  let newCum = initial;
  let crossYear = null; // 逆転年数（小数）
  for (let k = 1; k <= years; k++) {
    const oldYear = f.oldMaint + f.oldGrow * (k - 1) + oldFuel;
    const newYear = f.newMaint + f.newGrow * (k - 1) + newFuel;
    oldCum += oldYear;
    newCum += newYear;
    const diff = newCum - oldCum;
    rows.push({ year: k, oldYear, newYear, oldCum, newCum, diff });
  }
  const last = rows[years];
  // 逆転年数：期間末で新しい車の累計が少ない（diff<=0）ときだけ求める。
  // 最後に「多い→少ない」に変わった年を直線補間する（いったん逆転して戻る入力にも対応）。
  // 0年目から期間末までずっと diff<=0 なら「最初から」（crossYear=0）。
  if (last.diff <= 0) {
    crossYear = 0;
    for (let k = years; k >= 1; k--) {
      const prev = rows[k - 1].diff, cur = rows[k].diff;
      if (prev > 0 && cur <= 0) { crossYear = k - 1 + prev / (prev - cur); break; }
    }
  }
  return {
    valid: true,
    years,
    oldFuel,
    newFuel,
    initial,
    rows,
    crossYear, // null=期間末で新しい車の累計が多い（期間内では逆転しない）。0=0年目から期間末まで新しい車の累計が多くならない
    crossAtStart: crossYear === 0,
    finalDiff: last.diff, // 新 − 今。マイナスなら期間末で新しい車の累計が少ない
  };
}
