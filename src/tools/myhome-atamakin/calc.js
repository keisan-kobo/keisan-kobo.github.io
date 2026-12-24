// マイホームの頭金・諸費用 いくら貯める？
// 諸費用の率の初期値（新築5%・中古8%）はこのツールの目安で、公的な基準ではない。
// 利息なし（0%）の単純な割り算。円未満は切り上げ。
//
// 必要な自己資金 ＝ 頭金 ＋ 諸費用 ＋ 引越し ＋ 家具家電 ＋ 予備費
// 毎月の積立額   ＝ (自己資金 − 今の貯金 − ボーナス分) ÷ 月数（円未満切り上げ）

export const DEFAULT_COST_RATE = { new: 5, used: 8 }; // %（目安）

const MAX_YEN = 1e11;
const MAX_MONTHS = 12 * 50;
const blank = (v) => v === undefined || v === null || v === "" || (typeof v === "number" && Number.isNaN(v));
const NG = (reason) => ({ valid: false, reason });

// 浮動小数の誤差で1円増えないよう、先に丸めてから切り上げる。
export function ceilYen(x) {
  return Math.ceil(Math.round(x * 1e6) / 1e6);
}

/** 年・か月から月数 */
export function monthsFromYM(years, months) {
  return (blank(years) ? 0 : years) * 12 + (blank(months) ? 0 : months);
}

/** ボーナス時の上乗せが期間中に何回あるか（年 times 回 × 月数 ÷ 12、端数は切り捨て） */
export function bonusCount(months, timesPerYear) {
  return Math.floor((months * timesPerYear) / 12);
}

/**
 * input:
 *  price: 物件価格（円）
 *  downMode: "rate"（割合）| "amount"（額）
 *  downRate: 頭金の割合（%）／ downAmount: 頭金の額（円）
 *  kind: "new" | "used"
 *  costRate: 諸費用の率（%、空欄なら kind の初期値）
 *  costEstimate: 諸費用の見積額（円）。入っていればこちらを優先
 *  moving, furniture, reserve: 引越し・家具家電・予備費（円、空欄は0）
 *  saved: 今の貯金（円、空欄は0）
 *  months: 目標までの月数（整数、1以上）
 *  bonus: ボーナス時の上乗せ（1回あたり円、空欄は0）／ bonusTimes: 年の回数（空欄は0）
 */
export function calcAtamakin(input = {}) {
  if (blank(input.price)) return NG("物件価格を入れてください。");
  const price = Number(input.price);
  if (!Number.isFinite(price) || price <= 0 || price > MAX_YEN) return NG("物件価格は0より大きい数で入れてください。");

  const kind = input.kind === "used" ? "used" : "new";
  const num0 = (v) => (blank(v) ? 0 : Number(v));

  // 頭金
  const downMode = input.downMode === "amount" ? "amount" : "rate";
  if ((downMode === "amount" ? input.downAmount : input.downRate) === "") return NG(`頭金の${downMode === "amount" ? "額" : "割合"}を入れてください。頭金なしなら 0 と入れてください。`);
  let down;
  let downRate;
  if (downMode === "rate") {
    downRate = blank(input.downRate) ? 0 : Number(input.downRate);
    if (!Number.isFinite(downRate) || downRate < 0 || downRate > 100) return NG("頭金の割合は0〜100％で入れてください。");
    down = ceilYen((price * downRate) / 100);
  } else {
    down = num0(input.downAmount);
    if (!Number.isFinite(down) || down < 0) return NG("頭金の額は0以上の数で入れてください。");
    if (down > price) return NG("頭金が物件価格を超えています。");
    downRate = (down / price) * 100;
  }

  // 諸費用（見積額が入っていればそちらを優先）
  let costSource;
  let costRate = null;
  let cost;
  if (!blank(input.costEstimate)) {
    cost = Number(input.costEstimate);
    if (!Number.isFinite(cost) || cost < 0) return NG("諸費用の見積額は0以上の数で入れてください。");
    costSource = "estimate";
  } else {
    costRate = blank(input.costRate) ? DEFAULT_COST_RATE[kind] : Number(input.costRate);
    if (!Number.isFinite(costRate) || costRate < 0 || costRate > 100) return NG("諸費用の率は0〜100％で入れてください。");
    cost = ceilYen((price * costRate) / 100);
    costSource = blank(input.costRate) ? "default" : "rate";
  }

  const moving = num0(input.moving);
  const furniture = num0(input.furniture);
  const reserve = num0(input.reserve);
  const saved = num0(input.saved);
  const bonus = num0(input.bonus);
  const bonusTimes = num0(input.bonusTimes);
  for (const [x, name] of [[moving, "引越し費用"], [furniture, "家具・家電の予算"], [reserve, "予備費"], [saved, "今の貯金"], [bonus, "ボーナス時の上乗せ"], [cost, "諸費用"]]) {
    if (!Number.isFinite(x) || x < 0 || x > MAX_YEN) return NG(`${name}は0以上の数で入れてください。`);
  }
  if (!Number.isInteger(bonusTimes) || bonusTimes < 0 || bonusTimes > 12) return NG("ボーナス時の回数は、年0〜12回の整数で入れてください。");

  const months = Number(input.months);
  if (!Number.isInteger(months) || months < 1) return NG("目標までの期間は1か月以上で入れてください。");
  if (months > MAX_MONTHS) return NG("目標までの期間は50年以内で入れてください。");

  const required = down + cost + moving + furniture + reserve; // 必要な自己資金
  const borrow = price - down; // 借入の目安額（参考。審査・借入可能額ではない）
  const bonusN = bonusCount(months, bonusTimes);
  const bonusTotal = bonus * bonusN;
  const shortfall = Math.max(required - saved - bonusTotal, 0);
  const monthly = ceilYen(shortfall / months);

  return {
    valid: true,
    price,
    kind,
    downMode,
    down,
    downRate,
    costSource,
    costRate,
    cost,
    moving,
    furniture,
    reserve,
    required,
    borrow,
    saved,
    months,
    years: Math.floor(months / 12),
    restMonths: months % 12,
    bonus,
    bonusTimes,
    bonusN,
    bonusTotal,
    shortfall,
    monthly,
    yearly: monthly * 12,
    covered: shortfall === 0,
    reached: saved + bonusTotal + monthly * months,
  };
}
