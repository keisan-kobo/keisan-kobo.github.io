// 失業保険（雇用保険の基本手当）の目安（純粋関数。ブラウザと Node の両方で使う）
// 金額は厚生労働省の「基本手当日額の変更」（令和8年8月1日～令和9年7月31日）の値。毎年8月1日に改定される。
// 根拠：厚生労働省 報道発表「雇用保険の基本手当日額の変更」、ハローワークインターネットサービス
//   「基本手当について」「基本手当の所定給付日数」。賃金日額の上下限・給付率の式の境界値は
//   厚労省の改定資料（令和8年8月版）に基づく。端数は円未満切り捨てとして計算する（目安）。

export const LIMITS = {
  period: "2026-08-01〜2027-07-31",
  periodLabel: "令和8年8月1日〜令和9年7月31日",
  from: "2026-08-01",
  to: "2027-07-31",
  wageMin: 3203, // 賃金日額の下限
  wageMax: { u30: 14900, u45: 16540, u60: 18220, u65: 17400 }, // 賃金日額の上限（年齢区分別）
  benefitMin: 2562, // 基本手当日額の最低額
  benefitMax: { u30: 7450, u45: 8270, u60: 9110, u65: 7830 }, // 基本手当日額の最高額
  a: 5480, // 80%で計算する上限の賃金日額
  b: 13490, // 59歳以下で50%になる賃金日額
  c: 12120, // 60〜64歳で45%になる賃金日額
};

const NG = (reason) => ({ valid: false, reason });
const BAND_LABEL = { u30: "30歳未満", u45: "30歳以上45歳未満", u60: "45歳以上60歳未満", u65: "60歳以上65歳未満" };

/** 離職時の年齢 → 基本手当日額の上限の区分（30/45/60/65） */
export function ageBand(age) {
  if (age < 30) return "u30";
  if (age < 45) return "u45";
  if (age < 60) return "u60";
  return "u65";
}

/** 賃金日額 ＝ 離職前6か月の賃金合計 ÷ 180（円未満切り捨て） */
export function wageDaily(wage6) {
  return Math.floor(wage6 / 180);
}

/**
 * 基本手当日額（円未満切り捨て）。賃金日額 w は上下限で挟んでから計算する。
 * 59歳以下：w≦a は 0.8w、a<w<b は 0.8w − 0.3{(w−a)/(b−a)}w、b以上は 0.5w
 * 60〜64歳：w≦a は 0.8w、a<w<c は 0.8w − 0.35{(w−a)/(c−a)}w と 0.05w＋4,848 の低い方、c以上は 0.45w
 */
export function benefitDaily(w, age) {
  const band = ageBand(age);
  const { a, b, c, wageMin, wageMax, benefitMin } = LIMITS;
  const ww = Math.min(Math.max(w, wageMin), wageMax[band]);
  let y;
  if (band === "u65") {
    if (ww <= a) y = 0.8 * ww;
    else if (ww < c) y = Math.min(0.8 * ww - 0.35 * ((ww - a) / (c - a)) * ww, 0.05 * ww + 4848); // 厚労省 令和8年8月1日改定：いずれか低い方
    else y = 0.45 * ww;
  } else {
    if (ww <= a) y = 0.8 * ww;
    else if (ww < b) y = 0.8 * ww - 0.3 * ((ww - a) / (b - a)) * ww;
    else y = 0.5 * ww;
  }
  return Math.max(benefitMin, Math.floor(y + 1e-9));
}

// 所定給付日数（ハローワーク「基本手当の所定給付日数」）。列：1年未満 / 1〜5年未満 / 5〜10年未満 / 10〜20年未満 / 20年以上
export const DAYS_SPECIFIC = {
  u30: [90, 90, 120, 180, 180], // 30歳未満の「20年以上」は表で「―」。ほぼ起こらないため10〜20年と同じにしてある
  u35: [90, 120, 180, 210, 240],
  u45: [90, 150, 180, 240, 270],
  u60: [90, 180, 240, 270, 330],
  u65: [90, 150, 180, 210, 240],
};
export const DAYS_GENERAL = [90, 90, 90, 120, 150];

function insuredColumn(months) {
  if (months < 12) return 0;
  if (months < 60) return 1;
  if (months < 120) return 2;
  if (months < 240) return 3;
  return 4;
}
function specificRow(age) {
  if (age < 30) return "u30";
  if (age < 35) return "u35";
  if (age < 45) return "u45";
  if (age < 60) return "u60";
  return "u65";
}

/** 離職理由の区分 */
export const REASONS = {
  jiko: "自己都合（正当な理由のない退職）",
  seito: "自己都合（病気・妊娠出産育児・介護・通えなくなったなど、やむを得ない理由。特定理由離職者）",
  teinen: "定年・契約期間満了（更新の希望なし）など",
  kaisha: "会社都合（倒産・解雇など。特定受給資格者）",
  juseki: "重責解雇（自分の重大な責任による解雇）",
  koushin: "契約期間満了で更新されなかった（更新を希望していた）",
  konnan: "就職困難者（障害のある方など）",
};

// 就職困難者を選んだときの、辞めた理由。必要な加入の月数と給付制限は、就職困難者でも辞めた理由で決まる
export const KONNAN_WHY = ["jiko", "teinen", "rokkagetsu", "juseki"];

/** 受け取るのに要る被保険者期間（月）。6＝離職前1年間に6か月、12＝離職前2年間に12か月（ハローワーク「基本手当について」。2026-12-24 確認）。
 * 重責解雇は特定受給資格者から除かれるので12（雇用保険法13条2項・23条2項2号） */
export const needMonths = (reason, konnanWhy) =>
  ["kaisha", "koushin", "seito"].includes(reason) || (reason === "konnan" && konnanWhy === "rokkagetsu") ? 6 : 12;

/** 6か月の賃金合計が、単位の入れまちがいらしいか（月にして75,000円未満か100万円以上。当サイトの目安） */
export const wageUnitOdd = (wage6) => wage6 > 0 && (wage6 < 450000 || wage6 >= 6000000);

/** 更新されなかった人の日数が、特定受給資格者と同じになる離職日の期限（ハローワークの案内。2026-12-21 確認） */
export const KOUSHIN_UNTIL = "2027-03-31";

/** 所定給付日数。戻り値：{days, table}。更新なしで離職日が空欄のときは期限までの離職とみなす（画面で前提を出す） */
export function benefitDays({ reason, age, months, leaveDate }) {
  const col = insuredColumn(months);
  if (reason === "konnan") {
    if (months < 12) return { days: 150, table: "就職困難者" };
    return { days: age < 45 ? 300 : 360, table: "就職困難者" };
  }
  const specific =
    reason === "kaisha" || (reason === "koushin" && (!leaveDate || leaveDate <= KOUSHIN_UNTIL));
  if (specific) return { days: DAYS_SPECIFIC[specificRow(age)][col], table: "特定受給資格者（または同様の扱い）" };
  return { days: DAYS_GENERAL[col], table: "一般の離職者" };
}

/**
 * 失業保険の目安。
 * @param {object} p
 * @param {number} p.wage6      離職前6か月の賃金合計（円。賞与を除く、税金・保険料を引く前）
 * @param {number} p.age        離職日の年齢（歳）
 * @param {number} p.months     被保険者であった期間（通算月数）
 * @param {string} p.reason     REASONS のキー
 * @param {string} [p.konnanWhy] 就職困難者の辞めた理由（KONNAN_WHY のどれか。省略は jiko）
 * @param {number} [p.jikoCount] 過去5年以内に、正当な理由のない自己都合退職で受給資格決定を受けた回数（今回を除く）
 * @param {string} [p.leaveDate] 離職日 "YYYY-MM-DD"（省略可。給付制限の改正や額の適用期間の判定に使う）
 */
export function shitsugyouTeate(p = {}) {
  const wage6 = Number(p.wage6);
  const age = Number(p.age);
  const months = Number(p.months);
  if (!Number.isFinite(wage6) || wage6 <= 0) return NG("離職前6か月の賃金を入れてください。");
  if (!Number.isFinite(age) || age < 15 || age > 120) return NG("離職時の年齢を入れてください。");
  if (age >= 65) return NG("離職時に65歳以上の方は、基本手当ではなく「高年齢求職者給付金」（一時金）の対象です。このツールでは扱いません。");
  if (!Number.isFinite(months) || months <= 0) return NG("被保険者であった期間を入れてください。");
  if (!REASONS[p.reason]) return NG("離職理由を選んでください。");

  const leaveDate = typeof p.leaveDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(p.leaveDate) ? p.leaveDate : "";
  const why = p.reason === "konnan" ? (KONNAN_WHY.includes(p.konnanWhy) ? p.konnanWhy : "jiko") : p.reason;
  const need = needMonths(p.reason, why);
  const eligible = months >= need;

  const band = ageBand(age);
  const w = wageDaily(wage6);
  const wApplied = Math.min(Math.max(w, LIMITS.wageMin), LIMITS.wageMax[band]);
  const clamp = w < LIMITS.wageMin ? "wageMin" : w > LIMITS.wageMax[band] ? "wageMax" : "";
  const daily = benefitDaily(w, age);
  const rate = daily / wApplied;
  const { days, table } = benefitDays({ reason: p.reason, age, months, leaveDate });

  let limitMonths = 0;
  // 重責解雇と、5年に2回以上の自己都合は、離職日によらず3か月。原則の月数だけが2025年4月1日の離職から変わる
  if (why === "juseki") limitMonths = 3;
  else if (why === "jiko") {
    if (Number(p.jikoCount) >= 2) limitMonths = 3;
    else limitMonths = leaveDate && leaveDate < "2025-04-01" ? 2 : 1;
  }
  const outOfPeriod = leaveDate !== "" && (leaveDate < LIMITS.from || leaveDate > LIMITS.to);
  return {
    valid: true,
    eligible,
    needMonths: need,
    band,
    bandLabel: BAND_LABEL[band],
    wageDaily: w,
    wageApplied: wApplied,
    clamp,
    benefitDaily: daily,
    rate,
    days,
    table,
    total: daily * days,
    per28: daily * 28,
    limitMonths,
    waitDays: 7,
    outOfPeriod,
    koushinOver: p.reason === "koushin" && leaveDate > KOUSHIN_UNTIL,
    // 離職日が空欄で、期限の前後で日数が決まらないとき。後の離職だった場合の日数を返す
    koushinAssumed: p.reason === "koushin" && leaveDate === "",
    daysIfLater: p.reason === "koushin" ? benefitDays({ reason: p.reason, age, months, leaveDate: "2027-04-01" }).days : null,
  };
}
