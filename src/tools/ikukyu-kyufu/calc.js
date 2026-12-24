// 育児休業給付金の目安（純粋関数。ブラウザと Node の両方で使う）
// 金額は厚生労働省の改定（令和8年8月1日〜令和9年7月31日）。毎年8月1日に改定される。
// 根拠：厚生労働省「Q＆A～育児休業等給付～」、厚労省リーフレット「出生後休業支援給付」（2026年8月1日改訂版）、
//   雇用保険事務手続きの手引き【第3編】令和8年8月版。
// 休業開始時賃金日額＝休業開始前6か月の賃金総額（賞与を除く）÷180。上限16,540円・下限3,203円。
// 支給額（30日分）＝休業開始時賃金日額×30×67%（181日目以降は50%）。出生後休業支援給付金は 日額×日数(最大28)×13%。

export const LIMITS = {
  periodLabel: "令和8年8月1日〜令和9年7月31日",
  from: "2026-08-01",
  to: "2027-07-31",
  wageMax: 16540, // 休業開始時賃金日額の上限
  wageMin: 3203, // 同・下限
};
export const RATE_FIRST = 0.67; // 休業開始から180日目まで
export const RATE_AFTER = 0.5; // 181日目以降
export const RATE_SUPPORT = 0.13; // 出生後休業支援給付金
export const SUPPORT_MAX_DAYS = 28;
export const SUPPORT_MIN_DAYS = 14; // 対象期間に通算14日以上（厚生労働省 Q&A Q35）
export const MAX_DAYS = 731; // 延長しても子が2歳になる前の日まで（同 Q14）
export const BASE_DAYS = 300; // これを超えたら、原則は子が1歳になる前の日までと伝える（当サイトの目安）

const NG = (reason) => ({ valid: false, reason });
const fl = (x) => Math.floor(x + 1e-9);

/** 休業開始時賃金日額（円未満切り捨て）＝6か月の賃金合計÷180。上限・下限で挟む。 */
export function ikukyuWageDaily(wage6) {
  const raw = fl(wage6 / 180);
  const applied = Math.min(Math.max(raw, LIMITS.wageMin), LIMITS.wageMax);
  return { raw, applied, clamp: raw > LIMITS.wageMax ? "max" : raw < LIMITS.wageMin ? "min" : "" };
}

/**
 * 育児休業給付金の目安。
 * @param {object} p
 * @param {number} p.monthly     休業開始前6か月の月給の平均（円・賞与除く・税引き前）。wage6 を渡すならそちらを優先
 * @param {number} [p.wage6]     6か月の賃金合計（円）
 * @param {number} p.days        育児休業をとる日数（通算の日数）
 * @param {boolean} [p.support]  出生後休業支援給付金の要件を満たす（夫婦ともに14日以上など）
 * @param {number} [p.supportDays] 支援給付金の対象日数（最大28）。省略時は min(28, days)
 * @param {number} [p.netMonthly] 休業前の月の手取り（任意。比較用）
 * @param {string} [p.startDate] 休業開始日 "YYYY-MM-DD"（任意。適用期間の確認に使う）
 */
export function ikukyuKyufu(p = {}) {
  const wage6 = Number.isFinite(Number(p.wage6)) && Number(p.wage6) > 0 ? Number(p.wage6) : Number(p.monthly) * 6;
  const days = Math.floor(Number(p.days));
  if (!Number.isFinite(wage6) || wage6 <= 0) return NG("休業前の賃金（月額）を入れてください。");
  if (!Number.isFinite(days) || days < 1) return NG("育児休業の日数を1日以上で入れてください。");
  if (days > MAX_DAYS) return NG("育児休業給付は、延長しても子が2歳になる前の日までです。それより長い育休の分は出ません。日数は731日以内で入れてください。");

  const { raw, applied, clamp } = ikukyuWageDaily(wage6);
  const first = Math.min(days, 180);
  const after = Math.max(0, days - 180);
  const unit67 = fl(applied * 30 * RATE_FIRST); // 30日分（67%）
  const unit50 = fl(applied * 30 * RATE_AFTER); // 30日分（50%）
  const amt67 = fl(applied * first * RATE_FIRST);
  const amt50 = fl(applied * after * RATE_AFTER);
  let supportDays = 0;
  if (p.support) {
    const sd = Number.isFinite(Number(p.supportDays)) && p.supportDays !== "" ? Math.floor(Number(p.supportDays)) : SUPPORT_MAX_DAYS;
    supportDays = Math.max(0, Math.min(SUPPORT_MAX_DAYS, sd, days));
    if (supportDays < SUPPORT_MIN_DAYS) supportDays = 0; // 14日未満は上乗せなし
  }
  const supportAmt = fl(applied * supportDays * RATE_SUPPORT);
  const total = amt67 + amt50 + supportAmt;
  const startDate = typeof p.startDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(p.startDate) ? p.startDate : "";
  const net = Number(p.netMonthly);
  const hasNet = Number.isFinite(net) && net > 0;
  return {
    valid: true,
    wageDailyRaw: raw,
    wageDaily: applied,
    clamp,
    unit67,
    unit50,
    days,
    firstDays: first,
    afterDays: after,
    amount67: amt67,
    amount50: amt50,
    supportDays,
    supportAmount: supportAmt,
    total,
    supportUnit: fl(applied * 30 * RATE_SUPPORT), // 参考：30日換算の13%
    ratioToNet: hasNet ? unit67 / net : null,
    ratioToNetWithSupport: hasNet ? fl(applied * 30 * (RATE_FIRST + RATE_SUPPORT)) / net : null,
    outOfPeriod: startDate !== "" && (startDate < LIMITS.from || startDate > LIMITS.to),
  };
}
