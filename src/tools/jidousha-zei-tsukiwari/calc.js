// 自動車税の月割（純粋関数。ブラウザと Node の両方で使う）
//   税額 ＝ 年税額 × 課税される月数 ÷ 12（100円未満切り捨て）
//   新規登録：登録した月の翌月から3月まで／廃車（抹消登録）：4月から抹消登録した月まで

// 自家用乗用車の年税額（標準税率）。東京都主税局・宮城県の表で確認（2026-12-21）
// after：2019年10月1日以降に初回新規登録、before：2019年9月30日以前
// heavy：before のうち、4月1日の時点で初回登録から13年（ディーゼル車は11年）を超えた車。およそ15%の割増し（東京都の税率表。2026-12-25）
export const RATES = [
  { key: "1000", label: "1L以下・電気自動車", after: 25000, before: 29500, heavy: 33900 },
  { key: "1500", label: "1L超〜1.5L以下", after: 30500, before: 34500, heavy: 39600 },
  { key: "2000", label: "1.5L超〜2L以下", after: 36000, before: 39500, heavy: 45400 },
  { key: "2500", label: "2L超〜2.5L以下", after: 43500, before: 45000, heavy: 51700 },
  { key: "3000", label: "2.5L超〜3L以下", after: 50000, before: 51000, heavy: 58600 },
  { key: "3500", label: "3L超〜3.5L以下", after: 57000, before: 58000, heavy: 66700 },
  { key: "4000", label: "3.5L超〜4L以下", after: 65500, before: 66500, heavy: 76400 },
  { key: "4500", label: "4L超〜4.5L以下", after: 75500, before: 76500, heavy: 87900 },
  { key: "6000", label: "4.5L超〜6L以下", after: 87000, before: 88000, heavy: 101200 },
  { key: "over", label: "6L超", after: 110000, before: 111000, heavy: 127600 },
];
export const FISCAL_MONTHS = [4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2, 3]; // 年度の順

const NG = (reason) => ({ valid: false, reason });

// 課税される月数。type は "new"（新規登録）か "scrap"（抹消登録）
export function taxMonths(type, month) {
  const i = FISCAL_MONTHS.indexOf(Number(month)); // 4月=0 … 3月=11
  if (i < 0) return NaN;
  if (type === "new") return 11 - i;
  if (type === "scrap") return i + 1;
  return NaN;
}

export function prorate(annual, months) {
  return Math.floor((annual * months) / 12 / 100) * 100;
}

/**
 * @param {object} p
 * @param {"after"|"before"|"heavy"} p.era  初回新規登録の時期
 * @param {string} p.size           RATES の key。"kei"（軽自動車）は月割なし
 * @param {"new"|"scrap"|"move"} p.type    手続き。"move"（名義変更・転出入）は月割なし
 * @param {number} p.month          登録・抹消登録した月（1〜12）
 */
export function carTax(p = {}) {
  if (p.size === "kei") return NG("軽自動車には月割がありません。4月1日の所有者に1年分がかかり、年度の途中で廃車しても戻りません。4月2日以後に買ったなら、その年度の分はかかりません。");
  const rate = RATES.find((r) => r.key === p.size);
  if (!rate) return NG("総排気量を選んでください。");
  if (!["after", "before", "heavy"].includes(p.era)) return NG("初めて新規登録した時期を選んでください。");
  if (p.type === "move") return NG(`名義変更や、ほかの都道府県への引っ越しは、月割になりません。4月1日の所有者に1年分（${rate[p.era].toLocaleString("ja-JP")}円）がかかり、年度の途中で車を手放しても戻りません。`);
  if (p.type !== "new" && p.type !== "scrap") return NG("手続きを選んでください。");
  const months = taxMonths(p.type, p.month);
  if (!Number.isFinite(months)) return NG("月を選んでください。");
  const annual = rate[p.era];
  const tax = prorate(annual, months);
  return { valid: true, annual, months, tax, diff: annual - tax, label: rate.label };
}
