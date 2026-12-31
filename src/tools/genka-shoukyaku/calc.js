// 減価償却（定額法）・少額減価償却資産・一括償却資産の目安計算（純粋関数）
// 根拠：国税庁 タックスアンサー No.2100・No.2106、減価償却資産の耐用年数等に関する省令（別表第八＝定額法の償却率）
// 扱う範囲：平成19年4月1日以後に取得した有形減価償却資産の定額法（新品）。中古資産の簡便法・定率法・特別償却は扱わない。
// 金額は円。1円未満は切り捨て。結果は目安。

export const MIN_LIFE = 2;
export const MAX_LIFE = 50;
export const MIN_YEAR = 2007;
export const MAX_YEAR = 2030;
export const TARGET_YEAR = 2026; // 令和8年分（2027年3月15日までの申告）。使い始めが後の年なら、その年を主に見せる

const empty = (v) => v === undefined || v === null || v === "";
const NG = (reason) => ({ valid: false, reason });

/** 定額法の償却率（別表第八）。耐用年数 n 年 → 1/n を小数第4位で切り上げた値（2〜50年は別表と一致を確認済み） */
export function straightLineRate(life) {
  if (!Number.isInteger(life) || life < MIN_LIFE || life > MAX_LIFE) return NaN;
  return Math.ceil(1000 / life) / 1000;
}

/**
 * 少額の特例（青色申告）の上限額。
 * 令和8年3月31日までに取得：30万円未満／令和8年4月1日以後：40万円未満／令和11年3月31日までに取得・使用したものが対象
 * 戻り値：{ limit: 未満の上限額（0=期限切れ）, expired }
 */
export function specialLimit(year, month) {
  const ym = year * 12 + (month - 1);
  const deadline = 2029 * 12 + 2; // 令和11年(2029)3月 まで
  if (ym > deadline) return { limit: 0, expired: true };
  const from = 2026 * 12 + 3; // 令和8年4月 以後
  return { limit: ym >= from ? 400000 : 300000, expired: false };
}

/** 10万円未満の物の、その年分の経費。使い始めた年に全額で、ほかの年は0（国税庁 No.2100 注1） */
export const under10In = (r, y) => (r.under10 && r.under10.year === y ? r.under10.expense : 0);

/**
 * @param {object} p
 * @param {number} p.price   取得価額（円）
 * @param {number} p.year    事業で使い始めた年（西暦）
 * @param {number} p.month   事業で使い始めた月（1〜12）
 * @param {number} p.life    法定耐用年数（年）
 * @param {number} [p.ratio] 事業で使う割合（%、空欄=100）
 * @param {boolean} [p.intangible] 無形固定資産（ソフトウエアなど）。1円を残さず、取得価額まで償却する（国税庁 No.2106）
 */
export function depreciate(p = {}) {
  const price = Number(p.price);
  const year = Number(p.year);
  const month = Number(p.month);
  const life = Number(p.life);
  const ratio = empty(p.ratio) ? 100 : Number(p.ratio);
  if (empty(p.price) || !Number.isFinite(price) || price < 1) return NG("取得価額を 1 円以上で入れてください。");
  if (!Number.isInteger(year) || year < MIN_YEAR || year > MAX_YEAR) return NG(`使い始めた年は ${MIN_YEAR}〜${MAX_YEAR} の西暦で入れてください。`);
  if (!Number.isInteger(month) || month < 1 || month > 12) return NG("使い始めた月は 1〜12 で入れてください。");
  if (!Number.isInteger(life) || life < MIN_LIFE || life > MAX_LIFE) return NG(`耐用年数は ${MIN_LIFE}〜${MAX_LIFE} 年の整数で入れてください。`);
  if (!Number.isFinite(ratio) || ratio < 0 || ratio > 100) return NG("事業で使う割合は 0〜100% で入れてください。");

  const rate = straightLineRate(life);
  const annual = Math.floor(Math.round(price * rate * 1e6) / 1e6); // 浮動小数点の誤差を除いて切り捨て
  const share = (n) => Math.floor(Math.round(n * ratio * 1e4) / 1e6);

  // --- 通常の定額法（取得年は月割り、最後は備忘価額1円） ---
  const first = 12 - month + 1; // 使い始めた月を含む月数（1か月未満は切り上げ＝月単位）
  const rows = [];
  const left = p.intangible ? 0 : 1; // 最後に残す額
  let remain = price;
  let y = year;
  for (let i = 0; remain > left && i < 100; i++, y++) {
    const full = i === 0 ? Math.floor((annual * first) / 12) : annual;
    const dep = Math.min(full, remain - left);
    remain -= dep;
    rows.push({ year: y, months: i === 0 ? first : 12, dep, expense: share(dep), end: remain });
  }
  const showYear = Math.max(TARGET_YEAR, year);
  const of = (list, y) => list.find((r) => r.year === y) || null;
  const normal = {
    rate,
    annual,
    rows,
    total: price - remain,
    forTarget: of(rows, showYear),
    forNext: of(rows, showYear + 1),
  };

  // --- 区分と選べる方法 ---
  const sp = specialLimit(year, month);
  const underTen = price < 100000;
  const lumpOk = price >= 100000 && price < 200000;
  const specialOk = price >= 100000 && !sp.expired && price < sp.limit;
  const options = [];
  if (underTen) options.push("under10");
  if (lumpOk) options.push("lump");
  if (specialOk) options.push("special");
  options.push("normal");

  // 一括償却資産：3年均等（取得年も1/3。月割りしない）
  const third = Math.floor(price / 3);
  const lumpRows = [third, third, price - third * 2].map((dep, i) => ({ year: year + i, dep, expense: share(dep) }));

  return {
    valid: true,
    price,
    year,
    month,
    life,
    ratio,
    showYear,
    normal,
    underTen,
    lumpOk,
    specialOk,
    specialLimit: sp,
    options,
    lump: lumpOk ? { rows: lumpRows } : null,
    special: specialOk ? { year, dep: price, expense: share(price) } : null,
    under10: underTen ? { year, dep: price, expense: share(price) } : null,
  };
}
