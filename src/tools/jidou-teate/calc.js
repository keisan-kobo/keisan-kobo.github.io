// 児童手当の支給額の目安（純粋関数。ブラウザと Node の両方で使う）
// 2024年10月（令和6年10月分）からの制度：所得制限なし、高校生年代（18歳到達後の最初の3月31日）まで。
// 月額：3歳未満 15,000円、3歳〜高校生年代 10,000円、第3子以降は 30,000円。
// 第3子以降のカウントは、22歳到達後の最初の3月31日までの兄姉等を含めて、年齢の上の子から数える。
// 根拠：こども家庭庁「児童手当制度のご案内」「児童手当Q&A」。月は「年*12+(月-1)」の通し番号で扱う。

export const AMOUNT_UNDER3 = 15000;
export const AMOUNT_OVER3 = 10000;
export const AMOUNT_THIRD = 30000;

const NG = (reason) => ({ valid: false, reason });

/** "YYYY-MM"（または {y,m}）→ 通し月（年*12+月-1）。不正なら NaN。 */
export function toIndex(v) {
  let y, m;
  if (v && typeof v === "object") {
    y = Number(v.y);
    m = Number(v.m);
  } else {
    const mt = /^(\d{4})-(\d{1,2})$/.exec(String(v ?? "").trim());
    if (!mt) return NaN;
    y = Number(mt[1]);
    m = Number(mt[2]);
  }
  if (!Number.isInteger(y) || !Number.isInteger(m) || m < 1 || m > 12 || y < 1900 || y > 2200) return NaN;
  return y * 12 + (m - 1);
}
export function toLabel(idx) {
  return `${Math.floor(idx / 12)}年${(idx % 12) + 1}月`;
}

/** 生まれ月の通し番号から、学年の区切り（4月始まり）で数えた「生まれ年度」。 */
function fiscalYearOf(birthIdx) {
  const y = Math.floor(birthIdx / 12);
  const m = (birthIdx % 12) + 1;
  return m >= 4 ? y : y - 1;
}
/** 高校生年代の最後の月（18歳の年度末＝3月）の通し番号。 */
export function lastPayIndex(birthIdx) {
  return (fiscalYearOf(birthIdx) + 19) * 12 + 2; // 生まれ年度+19年の3月
}
/** 多子カウントに数える最後の月（22歳の年度末＝3月）の通し番号。 */
export function lastCountIndex(birthIdx) {
  return (fiscalYearOf(birthIdx) + 23) * 12 + 2;
}

/**
 * ある月（ym）の、子ごとの月額。
 * @param {number[]} births 生まれ月の通し番号の配列（入力順）
 * @param {number} ym       対象の月（通し番号）
 * @returns {{index:number, amount:number, rank:number, counted:boolean, band:string}[]}
 */
export function monthlyBreakdown(births, ym) {
  // 多子カウントの対象：生まれていて、22歳の年度末以前の子
  const counted = births
    .map((b, i) => ({ b, i }))
    .filter((x) => x.b <= ym && ym <= lastCountIndex(x.b))
    .sort((a, c) => a.b - c.b || a.i - c.i); // 年齢が上（生まれが早い）順
  const rankOf = new Map(counted.map((x, k) => [x.i, k + 1]));
  return births.map((b, i) => {
    const rank = rankOf.get(i) ?? 0;
    // 支給対象：生まれた月の翌月分から、高校生年代の最後の月まで
    const eligible = ym > b && ym <= lastPayIndex(b);
    if (!eligible) return { index: i, amount: 0, rank, counted: rank > 0, band: ym === b ? "来月分から" : rank > 0 ? "対象外（カウントのみ）" : "対象外" };
    // 3歳に達した月の翌月分から 10,000円（それ以前は3歳未満）
    const under3 = ym <= b + 36;
    let amount = under3 ? AMOUNT_UNDER3 : AMOUNT_OVER3;
    if (rank >= 3) amount = AMOUNT_THIRD;
    return { index: i, amount, rank, counted: true, band: rank >= 3 ? "第3子以降" : under3 ? "3歳未満" : "3歳〜高校生年代" };
  });
}

/**
 * 児童手当の月額・年額・総額の目安。
 * @param {object} p
 * @param {string[]} p.births 子ども（兄姉等を含む）の生まれ年月 "YYYY-MM" の配列。空欄は除いて渡す
 * @param {string} p.base     今月（基準月）"YYYY-MM"
 */
export function jidouTeate(p = {}) {
  const base = toIndex(p.base);
  if (Number.isNaN(base)) return NG("基準の月を入れてください。");
  if (base < 2024 * 12 + 9) return NG("このツールは、2024年10月分からの制度で計算します。基準の月は 2024年10月以後にしてください。");
  const list = Array.isArray(p.births) ? p.births : [];
  if (list.length === 0) return NG("子どもの生まれ年月を1人以上入れてください。");
  const births = list.map(toIndex);
  if (births.some(Number.isNaN)) return NG("生まれ年月を「2020-04」の形で入れてください。");

  const now = monthlyBreakdown(births, base);
  const monthNow = now.reduce((s, x) => s + x.amount, 0);

  // 基準月から12か月分（年額）と、全員の支給が終わるまでの総額
  let year = 0;
  for (let k = 0; k < 12; k++) year += monthlyBreakdown(births, base + k).reduce((s, x) => s + x.amount, 0);
  const endIdx = Math.max(...births.map(lastPayIndex));
  let total = 0;
  for (let ym = base; ym <= endIdx; ym++) total += monthlyBreakdown(births, ym).reduce((s, x) => s + x.amount, 0);

  const perChild = births.map((b, i) => ({
    birth: b,
    amountNow: now[i].amount,
    rank: now[i].rank,
    band: now[i].band,
    lastMonth: lastPayIndex(b),
    remaining: Math.max(0, lastPayIndex(b) - Math.max(base, b + 1) + 1),
  }));
  return { valid: true, base, monthNow, bimonthly: monthNow * 2, year, total, endIdx, perChild };
}
