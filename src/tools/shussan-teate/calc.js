// 出産手当金の目安（協会けんぽ基準。純粋関数。ブラウザと Node の両方で使う）
// 根拠：健康保険法102条1項、協会けんぽ「出産手当金」「出産育児一時金」。
// 1日あたり ＝ 支給開始日以前の継続した12か月の標準報酬月額の平均 ÷ 30（10円未満四捨五入）× 2/3（1円未満四捨五入）
// 支給期間 ＝ 出産日（出産が予定日より遅れたときは予定日）以前42日（多胎98日）〜 出産日の翌日以後56日。出産日は産前に含む。
// 予定日より遅れた日数も支給対象。健保組合は独自の上乗せ・計算があり、協会けんぽと異なることがある。

export const PRE_DAYS = 42;
export const PRE_DAYS_MULTI = 98;
export const POST_DAYS = 56;
export const LUMP_SUM = 500000; // 出産育児一時金（2023年4月以降、産科医療補償制度加入機関・22週以降の出産、1児につき）

const NG = (reason) => ({ valid: false, reason });
const DAY = 86400000;
const re = /^(\d{4})-(\d{2})-(\d{2})$/;

/** "YYYY-MM-DD" → UTC 日番号（日数）。不正なら NaN。 */
export function dayNo(s) {
  const m = re.exec(String(s ?? "").trim());
  if (!m) return NaN;
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  const d = new Date(t);
  if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) return NaN;
  return t / DAY;
}
export function dayLabel(n) {
  const d = new Date(n * DAY);
  return `${d.getUTCFullYear()}年${d.getUTCMonth() + 1}月${d.getUTCDate()}日`;
}

const roundHalfUp = (x, unit) => Math.floor(x / unit + 0.5 + 1e-9) * unit;

/** 標準報酬日額（平均÷30、10円未満四捨五入）と出産手当金の日額（×2/3、1円未満四捨五入）。 */
export function dailyAmount(avgStd) {
  const base = roundHalfUp(avgStd / 30, 10);
  const daily = Math.floor((base * 2) / 3 + 0.5 + 1e-9);
  return { base, daily };
}

/**
 * 出産手当金の目安。
 * @param {object} p
 * @param {number} p.avgStd       支給開始日以前12か月の標準報酬月額の平均（円）
 * @param {string} p.dueDate      出産予定日 "YYYY-MM-DD"
 * @param {string} [p.birthDate]  実際の出産日 "YYYY-MM-DD"（省略時は予定日どおり）
 * @param {boolean} [p.multi]     多胎妊娠（産前98日）
 * @param {string} [p.leaveStart] 会社を休み始めた日（省略時は、予定日以前42日〔多胎98日〕の最初の日から休む前提）
 * @param {number} [p.salaryDaily] 休業中に会社から支払われる給与の日額（省略時0）。出産手当金の日額より少なければ差額が支給される
 */
export function shussanTeate(p = {}) {
  const avg = Number(p.avgStd);
  if (!Number.isFinite(avg) || avg <= 0) return NG("標準報酬月額（直近12か月の平均）を入れてください。");
  if (avg > 2000000) return NG("標準報酬月額の平均は200万円以内で入れてください。");
  const due = dayNo(p.dueDate);
  if (Number.isNaN(due)) return NG("出産予定日を入れてください。");
  const hasBirth = p.birthDate !== undefined && p.birthDate !== null && String(p.birthDate).trim() !== "";
  const birth = hasBirth ? dayNo(p.birthDate) : due;
  if (Number.isNaN(birth)) return NG("出産日の形式を確かめてください。");
  if (Math.abs(birth - due) > 120) return NG("出産日と出産予定日が大きく離れています。日付を確かめてください。");

  const preMax = p.multi ? PRE_DAYS_MULTI : PRE_DAYS;
  // 産前の最も早い日：出産日（予定日より遅れたときは予定日）を含めて preMax 日さかのぼる
  const preEarliest = Math.min(due, birth) - (preMax - 1);
  // 休み始めが空欄のとき：予定日を含めて preMax 日前から休む前提。出産がそれより早ければ、産前は0日、産後は出産の翌日から
  const planned = due - (preMax - 1);
  let start = Math.min(planned, birth + 1);
  const hasLeave = p.leaveStart !== undefined && p.leaveStart !== null && String(p.leaveStart).trim() !== "";
  if (hasLeave) {
    const ls = dayNo(p.leaveStart);
    if (Number.isNaN(ls)) return NG("休み始めの日の形式を確かめてください。");
    start = Math.max(ls, preEarliest);
  }
  const leaveAfterBirth = hasLeave && start > birth; // 出産のあとに休み始めた
  const preEnd = birth; // 出産日は産前に含む
  const preDays = Math.max(0, preEnd - start + 1);
  const postEnd = birth + POST_DAYS;
  if (start > postEnd) return NG("休み始めの日が、産後56日を過ぎています。日付を確かめてください。");
  const postStart = Math.max(birth + 1, start); // 出産のあとに休み始めたときは、休んだ日から
  const postDays = postEnd - postStart + 1;
  const totalDays = preDays + postDays;
  const late = Math.max(0, birth - due);
  const early = Math.max(0, due - birth);

  const { base, daily } = dailyAmount(avg);
  const sal = Number(p.salaryDaily) > 0 ? Number(p.salaryDaily) : 0;
  const dailyPaid = Math.max(0, daily - Math.floor(sal));
  return {
    valid: true,
    stdDaily: base,
    daily,
    dailyPaid,
    due,
    birth,
    start,
    preStart: start,
    preEnd,
    postStart,
    postEnd,
    preDays,
    postDays,
    totalDays,
    late,
    early,
    hasLeave,
    leaveAfterBirth,
    preMax,
    planned,
    total: dailyPaid * totalDays,
    totalNoSalary: daily * totalDays,
    lumpSum: LUMP_SUM,
    multi: !!p.multi,
  };
}
