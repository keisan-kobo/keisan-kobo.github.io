// 公的年金等の雑所得（公的年金等控除）と、確定申告不要制度の判定の目安（純粋関数。ブラウザと Node の両方で使う）
// 令和8年分（2026年分）。根拠：国税庁 タックスアンサー No.1600（令和8年4月1日現在法令等の速算表・図1〜図3）、国税庁「高齢者と税」の注1（年齢の判定）。金額は円。
// 扱わない：源泉徴収の計算、公的年金等以外の年金（生命保険の年金など）、所得控除や税額の計算。

export const FILE_FREE_PENSION_MAX = 4000000; // 確定申告不要：公的年金等の収入金額 400万円以下
export const FILE_FREE_OTHER_MAX = 200000; // 確定申告不要：公的年金等に係る雑所得以外の所得金額 20万円以下

// 公的年金等に係る雑所得以外の合計所得金額の区分（円）。
// shift は、1,000万円以下の表（図1）から差し引く額が減る分：図2（1,000万円超2,000万円以下）は10万円、図3（2,000万円超）は20万円。
const BANDS = [
  { key: "A", name: "1,000万円以下", max: 10000000, shift: 0 },
  { key: "B", name: "1,000万円超2,000万円以下", max: 20000000, shift: 100000 },
  { key: "C", name: "2,000万円超", max: Infinity, shift: 200000 },
];

export function bandOf(otherIncome) {
  return BANDS.find((b) => otherIncome <= b.max);
}

const empty = (v) => v === undefined || v === null || v === "";
const NG = (reason) => ({ valid: false, reason });

/**
 * 公的年金等に係る雑所得の金額と公的年金等控除額（表は国税庁 No.1600）。
 * @param {number} pension  公的年金等の収入金額の合計額
 * @param {boolean} age65   65歳以上か（令和8年分：昭和37年1月1日以前に生まれた人）
 * @param {number} other    公的年金等に係る雑所得以外の合計所得金額
 */
export function pensionIncome(pension, age65, other = 0) {
  const R = Math.floor(pension);
  const b = bandOf(other);
  const s = b.shift;
  // 速算表（円）。bの値 = R × mul − sub（雑所得の金額）。0 を下回るときは 0 円。
  const lowEnd = age65 ? 3300000 : 1300000; // 最低保障から比例部分に入る境目
  const minSub = (age65 ? 1100000 : 600000) - s; // 最低保障額 −（区分ごとの減額）
  let miscIncome;
  if (R < lowEnd) miscIncome = R - minSub;
  else if (R < 4100000) miscIncome = Math.floor((R * 75) / 100) - (275000 - s);
  else if (R < 7700000) miscIncome = Math.floor((R * 85) / 100) - (685000 - s);
  else if (R < 10000000) miscIncome = Math.floor((R * 95) / 100) - (1455000 - s);
  else miscIncome = R - (1955000 - s);
  miscIncome = Math.max(0, miscIncome);
  return { band: b, income: miscIncome, deduction: R - miscIncome };
}

/**
 * @param {object} p
 * @param {number}  p.pension  公的年金等の収入金額（1年分の合計）【必須】
 * @param {boolean} p.age65    65歳以上か
 * @param {number}  [p.other]  公的年金等に係る雑所得以外の所得金額（給与・事業・不動産・配当などの所得。空欄=0）
 */
export function estimate(p = {}) {
  if (empty(p.pension)) return NG("公的年金等の収入金額を入れてください。");
  const pension = Number(p.pension);
  const other = empty(p.other) ? 0 : Number(p.other);
  if (!Number.isFinite(pension) || pension < 0 || !Number.isFinite(other) || other < 0)
    return NG("0 以上の数で入れてください（他の所得が赤字のときは 0 にします）。");
  const r = pensionIncome(pension, Boolean(p.age65), other);
  const okPension = pension <= FILE_FREE_PENSION_MAX;
  const okOther = other <= FILE_FREE_OTHER_MAX;
  return {
    valid: true,
    pension: Math.floor(pension),
    other: Math.floor(other),
    age65: Boolean(p.age65),
    band: r.band,
    deduction: r.deduction,
    income: r.income,
    total: r.income + Math.floor(other),
    okPension,
    okOther,
    fileFree: okPension && okOther,
  };
}
