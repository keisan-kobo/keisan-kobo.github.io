// NISA（成人の新しい制度）の年間投資枠と生涯非課税保有限度額の残り。純粋関数。
// 根拠：金融庁 NISA特設ウェブサイト https://www.fsa.go.jp/policy/nisa2/about/index.html（2026-12-08 確認）
export const TSUMITATE_ANNUAL = 1200000; // つみたて投資枠 年間120万円
export const GROWTH_ANNUAL = 2400000; // 成長投資枠 年間240万円
export const ANNUAL_TOTAL = TSUMITATE_ANNUAL + GROWTH_ANNUAL; // 併用で年間360万円
export const LIFETIME_TOTAL = 18000000; // 生涯の非課税保有限度額（総枠）1,800万円
export const LIFETIME_GROWTH = 12000000; // うち成長投資枠 1,200万円

const FIELDS = [
  ["thisT", "今年のつみたて投資枠の買付額"],
  ["thisG", "今年の成長投資枠の買付額"],
  ["prevT", "前年までのつみたて投資枠の買付の簿価"],
  ["prevG", "前年までの成長投資枠の買付の簿価"],
  ["soldPrevT", "前年までに売却したつみたて投資枠分の簿価"],
  ["soldPrevG", "前年までに売却した成長投資枠分の簿価"],
  ["soldThisT", "今年売却したつみたて投資枠分の簿価"],
  ["soldThisG", "今年売却した成長投資枠分の簿価"],
];

function toYen(v) {
  if (v === "" || v === null || v === undefined) return 0; // 空欄は 0
  const n = Number(v);
  if (!Number.isFinite(n)) return NaN;
  return Math.floor(n);
}

/**
 * @param {object} p 金額はすべて円。空欄は 0。
 *  thisT/thisG：今年の買付額。prevT/prevG：前年までの買付の簿価の合計。
 *  soldPrevT/soldPrevG：前年までに売却した分の簿価（すでに枠が復活済み）。
 *  soldThisT/soldThisG：今年売却した分の簿価（枠の復活は翌年）。
 *  month：今月（1〜12）。今月を含む残りの月数で割る。
 */
export function calc(p = {}) {
  const v = {};
  for (const [k, label] of FIELDS) {
    const n = toYen(p[k]);
    if (Number.isNaN(n)) return { valid: false, reason: `${label}は数字で入れてください。` };
    if (n < 0) return { valid: false, reason: `${label}は 0 以上で入れてください。` };
    v[k] = n;
  }
  const month = Number(p.month);
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    return { valid: false, reason: "今月は 1〜12 で選んでください。" };
  }
  if (v.soldPrevT > v.prevT) return { valid: false, reason: "前年までに売却したつみたて投資枠分の簿価が、前年までの買付の簿価を超えています。" };
  if (v.soldPrevG > v.prevG) return { valid: false, reason: "前年までに売却した成長投資枠分の簿価が、前年までの買付の簿価を超えています。" };
  if (v.soldThisT > v.prevT - v.soldPrevT + v.thisT) return { valid: false, reason: "今年売却したつみたて投資枠分の簿価が、保有している簿価を超えています。" };
  if (v.soldThisG > v.prevG - v.soldPrevG + v.thisG) return { valid: false, reason: "今年売却した成長投資枠分の簿価が、保有している簿価を超えています。" };

  const warnings = [];

  // 今年の年間投資枠
  const annT = TSUMITATE_ANNUAL - v.thisT;
  const annG = GROWTH_ANNUAL - v.thisG;
  if (annT < 0) warnings.push(`つみたて投資枠の今年の買付額が年間上限（${TSUMITATE_ANNUAL.toLocaleString("ja-JP")}円）を超えています。`);
  if (annG < 0) warnings.push(`成長投資枠の今年の買付額が年間上限（${GROWTH_ANNUAL.toLocaleString("ja-JP")}円）を超えています。`);
  const annRemT = Math.max(0, annT);
  const annRemG = Math.max(0, annG);

  // 生涯の簿価残高（今年の買付を含む。今年の売却分は翌年まで復活しない）
  const balPrevT = v.prevT - v.soldPrevT;
  const balPrevG = v.prevG - v.soldPrevG;
  const balT = balPrevT + v.thisT;
  const balG = balPrevG + v.thisG;
  const balTotal = balT + balG;
  if (balTotal > LIFETIME_TOTAL) warnings.push("簿価残高の合計が生涯非課税保有限度額（1,800万円）を超えています。入力を確かめてください。");
  if (balG > LIFETIME_GROWTH) warnings.push("成長投資枠の簿価残高が 1,200 万円を超えています。入力を確かめてください。");
  const lifeRem = Math.max(0, LIFETIME_TOTAL - balTotal);
  const lifeRemG = Math.max(0, Math.min(LIFETIME_GROWTH - balG, lifeRem));

  // 今年あと投資できる額（年間枠と生涯の残りの小さいほう）
  const canT = Math.min(annRemT, lifeRem);
  const canG = Math.min(annRemG, lifeRemG);
  const canTotal = Math.min(canT + canG, lifeRem);

  // 今年売却した分は翌年に復活
  const restoreNext = v.soldThisT + v.soldThisG;
  // 翌年の簿価残高＝今年の簿価残高−今年の売却分（2026-12-08 検証の指摘で修正：つみたて分の売却で総枠が広がる場合も反映）
  const nextBalT = balT - v.soldThisT;
  const nextBalG = balG - v.soldThisG;
  const nextLifeRem = Math.max(0, LIFETIME_TOTAL - nextBalT - nextBalG);
  const nextLifeRemG = Math.max(0, Math.min(LIFETIME_GROWTH - nextBalG, nextLifeRem));

  // 毎月いくらなら今年の枠を使い切るか（今月を含む残りの月数、円未満切り捨て）
  const monthsLeft = 13 - month;
  const monthlyT = Math.floor(canT / monthsLeft);
  const monthlyG = Math.floor(canG / monthsLeft);
  const monthlyTotal = Math.floor(canTotal / monthsLeft);

  return {
    valid: true,
    warnings,
    annualRemT: annRemT,
    annualRemG: annRemG,
    annualRemTotal: annRemT + annRemG,
    balT,
    balG,
    balTotal,
    lifeRem,
    lifeRemG,
    canT,
    canG,
    canTotal,
    restoreNext,
    restoreNextG: v.soldThisG,
    nextLifeRem,
    nextLifeRemG,
    monthsLeft,
    monthlyT,
    monthlyG,
    monthlyTotal,
  };
}
