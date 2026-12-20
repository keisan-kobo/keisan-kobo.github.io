// 処方薬の追加負担（OTC類似薬の一部保険外療養、2027年3月1日から）の目安（純粋関数。ブラウザと Node の両方で使う）
// 根拠：厚生労働省 事務連絡「…一部保険外療養における費用の計算方法について」（2026年9月30日）
//   特別の料金 A ＝「対象医薬品の価格の4分の1」× 投薬全量。同じ処方箋の分を足してから端数処理
//       （10円未満は10円、10円以上は5円未満切り捨て・5円以上切り上げ）
//   保険の分 B ＝「保険外併用療養費の算出に用いる価格」（薬価−4分の1）を点数にして × 10円
//   点数：調剤報酬点数表 区分20 使用薬剤料。所定単位が15円以下は1点、超えたら10円またはその端数ごとに1点を加算
//       所定単位は、内服薬＝1剤1日分、頓服薬・外用薬＝全部の量
//   自己負担の端数：健康保険法75条（5円未満切り捨て、5円以上切り上げ）

// 浮動小数点の誤差を取り除く（薬価は小数第2位まで、量は小数第3位までを想定）
const clean = (x) => Math.round(x * 1e6) / 1e6;
export const round10 = (x) => Math.floor(clean(x) / 10 + 0.5) * 10;

/** 薬剤料の点数（所定単位あたりの金額から） */
export function points(yen) {
  const v = clean(yen);
  if (!(v > 0)) return 0;
  return v <= 15 ? 1 : 1 + Math.ceil(clean((v - 15) / 10));
}

/** 特別の料金の端数処理 */
export function specialFee(yen) {
  const v = clean(yen);
  if (!(v > 0)) return 0;
  return v < 10 ? 10 : round10(v);
}

/** 規格（例 "60mg1錠" "5%10mL"）の最後の「数＋単位」。薬価はこの量あたりの値段 */
export function unitOf(spec) {
  const m = String(spec).match(/(\d+(?:\.\d+)?)([^\d.]+)$/);
  return m ? { size: Number(m[1]), unit: m[2] } : { size: 1, unit: "単位" };
}

/** 薬価を自分で入れるときの「4分の1」（小数第3位を四捨五入。事務連絡 第3の1） */
export const quarterOf = (price) => Math.round(clean(price * 25)) / 100;

const NG = (reason) => ({ valid: false, reason });
const num = (v) => (v === undefined || v === null || v === "" ? NaN : Number(v));

/**
 * @param {object} p
 * @param {number} p.rate    自己負担の割合（30 / 20 / 10）
 * @param {boolean} [p.exempt] 追加負担の対象外か
 * @param {Array} p.items    {name, price, quarter, size, way:"daily"|"total", perDay, days, total}
 */
export function burden(p = {}) {
  const rate = Number(p.rate);
  if (![30, 20, 10].includes(rate)) return NG("窓口で払う割合を選んでください。");
  if (!p.items?.length) return NG("薬を1つ以上選んでください。");
  let fee = 0;
  let now = 0;
  let after = 0;
  const rows = [];
  for (const [i, it] of p.items.entries()) {
    const at = `${i + 1}つ目の薬：`;
    const price = num(it.price);
    if (!(price > 0 && price <= 100000)) return NG(at + "薬価を 0 より大きい数で入れてください。");
    const quarter = it.quarter ?? quarterOf(price);
    const size = it.size ?? 1;
    let unit; // 所定単位の量（規格の何倍か）
    let times; // 所定単位がいくつあるか
    if (it.way === "daily") {
      const perDay = num(it.perDay);
      const days = num(it.days);
      if (!(perDay > 0 && perDay <= 1000)) return NG(at + "1日の量を 0 より大きい数で入れてください。");
      if (!(Number.isInteger(days) && days >= 1 && days <= 365)) return NG(at + "日数を 1〜365 の整数で入れてください。");
      unit = perDay / size;
      times = days;
    } else {
      const total = num(it.total);
      if (!(total > 0 && total <= 100000)) return NG(at + "全部の量を 0 より大きい数で入れてください。");
      unit = total / size;
      times = 1;
    }
    const rawFee = clean(quarter * unit * times);
    const nowPt = points(price * unit) * times;
    const afterPt = points(clean(price - quarter) * unit) * times;
    fee += rawFee;
    now += nowPt;
    after += afterPt;
    rows.push({ name: it.name, rawFee, nowPt, afterPt });
  }
  const exempt = Boolean(p.exempt);
  const nowPay = round10((now * 10 * rate) / 100);
  const insured = exempt ? nowPay : round10((after * 10 * rate) / 100);
  const special = exempt ? 0 : specialFee(fee);
  const newPay = insured + special;
  return { valid: true, exempt, rate, rows, nowPoints: now, afterPoints: after, nowPay, insured, special, newPay, diff: newPay - nowPay };
}
