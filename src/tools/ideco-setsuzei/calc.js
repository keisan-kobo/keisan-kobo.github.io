// iDeCo（個人型確定拠出年金）の掛金上限と、掛金による節税額の目安（純粋関数。ブラウザと Node の両方で使う）
// 掛金上限は 2026年12月分（2027年1月引き落とし）以降の制度。根拠：厚生労働省・国民年金基金連合会（iDeCo公式）の公表資料（2026-12-06 確認）。
// 税額は shotokuzei（令和8年分の所得税・令和9年度の住民税の目安）の計算を再利用する。金額はすべて円。
import { estimate, incomeTaxWithReconstruction, rateOf, RESIDENT_RATE } from "../shotokuzei/calc.js";

export const MIN_MONTHLY = 5000; // 最低掛金（月額）。iDeCo公式「月々5,000円以上1,000円単位」
export const UNIT = 1000;

// 働き方ごとの月額の上限（2026年12月分〜）
export const WORK_TYPES = {
  self: { name: "自営業・フリーランス・学生など（第1号）", base: 75000, needs: "国民年金基金などの掛金（月額）", sub: "国民年金基金などと合わせて月額75,000円まで" },
  none: { name: "会社員（企業年金なし）", base: 62000, needs: null, sub: "月額62,000円" },
  plan: { name: "会社員（企業型DC・確定給付企業年金などあり）", base: 62000, needs: "会社が出す掛金（企業型DCの事業主掛金とDBなどの掛金相当額の合計・月額）", sub: "62,000円から会社分を引いた額" },
  public: { name: "公務員など（共済組合）", base: 62000, needs: "共済掛金相当額（月額。厚生労働大臣の告示額）", sub: "62,000円から共済掛金相当額を引いた額" },
  spouse: { name: "専業主婦（夫）など（第3号）", base: 23000, needs: null, sub: "月額23,000円" },
};

// 第3号（扶養に入っている配偶者）で、本人の額として大きすぎる区切り。年収130万円は扶養の一般的な基準、課税所得50万円は当サイトの目安
export const SPOUSE_REVENUE = 1300000;
export const SPOUSE_TAXABLE = 500000;
export const SPOUSE_NOTE = "ここには、本人の年収を入れます（配偶者の年収ではありません）。第3号の人の年収は、ふつう130万円未満です。収入がない人は、掛金を出しても税金は減りません。";

const empty = (v) => v === undefined || v === null || v === "";
const NG = (reason) => ({ valid: false, reason });
const floor1000 = (x) => Math.floor(x / 1000) * 1000;

function nonneg(v, def = 0) {
  if (empty(v)) return def;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : NaN;
}

/**
 * 月額の掛金上限。
 * @param {string} type    WORK_TYPES のキー
 * @param {number} [other] 国民年金基金／会社の掛金／共済掛金相当額（月額。空欄=0）
 */
export function monthlyLimit(type, other = 0) {
  const w = WORK_TYPES[type];
  if (!w) return NaN;
  const o = w.needs ? other : 0;
  return Math.max(0, w.base - o);
}

/**
 * @param {object} p
 * @param {string} p.type       働き方（WORK_TYPES のキー）【必須】
 * @param {number} [p.other]    国民年金基金など／会社の掛金／共済掛金相当額（月額）
 * @param {number} p.monthly    iDeCo の月の掛金【必須】
 * @param {string} p.mode       "salary"（給与の年収から）または "taxable"（課税所得を直接）
 * @param {number} [p.revenue]  給与の年収（mode=salary）
 * @param {number} [p.social]   社会保険料（mode=salary。空欄=年収×15%の目安。第3号は自分で年金・健康保険の保険料を払わないので、空欄=0）
 * @param {number} [p.otherDeduct] iDeCo 以外のその他の所得控除（mode=salary。空欄=0）
 * @param {number} [p.taxable]  iDeCo を除いた所得税の課税所得（mode=taxable）
 * @param {number} [p.residentTaxable] iDeCo を除いた住民税の課税所得（mode=taxable。空欄=所得税の課税所得と同額）
 * @param {number} [p.years]    掛金を続ける年数（空欄=0）
 */
export function simulate(p = {}) {
  if (!WORK_TYPES[p.type]) return NG("働き方を選んでください。");
  if (empty(p.monthly)) return NG("月の掛金を入れてください。");
  const other = nonneg(p.other, 0);
  const monthly = Number(p.monthly);
  const years = nonneg(p.years, 0);
  if (!Number.isFinite(monthly) || monthly < 0 || Number.isNaN(other) || Number.isNaN(years)) return NG("0 以上の数で入れてください。");

  const limit = monthlyLimit(p.type, other);
  const used = Math.min(Math.floor(monthly), limit); // 上限を超える分は拠出できないので、上限までで計算
  const over = Math.floor(monthly) > limit;
  const belowMin = used > 0 && used < MIN_MONTHLY;
  const notUnit = used % UNIT !== 0; // 掛金は 1,000円単位（iDeCo公式）
  const annual = used * 12; // 1年間（12か月分）の掛金＝小規模企業共済等掛金控除

  if (p.type === "spouse" && (p.mode === "taxable" ? Number(p.taxable) >= SPOUSE_TAXABLE : Number(p.revenue) >= SPOUSE_REVENUE)) return { ...NG(SPOUSE_NOTE), limit };

  let taxSaving;
  let resSaving;
  let pct;
  let detail;
  if (p.mode === "taxable") {
    if (empty(p.taxable)) return NG("課税所得を入れてください。");
    const t = Number(p.taxable);
    const rIn = empty(p.residentTaxable) ? t : Number(p.residentTaxable);
    if (!Number.isFinite(t) || t < 0 || !Number.isFinite(rIn) || rIn < 0) return NG("課税所得を 0 以上の数で入れてください。");
    const t0 = floor1000(t);
    const t1 = floor1000(Math.max(0, t - annual));
    taxSaving = incomeTaxWithReconstruction(t0) - incomeTaxWithReconstruction(t1);
    const r0 = floor1000(rIn);
    const r1 = floor1000(Math.max(0, rIn - annual));
    resSaving = Math.floor((r0 - r1) * RESIDENT_RATE);
    pct = rateOf(t0);
    detail = { taxableBefore: t0, taxableAfter: t1, residentBefore: r0, residentAfter: r1 };
  } else {
    if (empty(p.revenue)) return NG("給与の年収を入れてください。");
    const od = nonneg(p.otherDeduct, 0);
    if (Number.isNaN(od)) return NG("0 以上の数で入れてください。");
    const common = { revenue: p.revenue, social: p.type === "spouse" && empty(p.social) ? 0 : p.social };
    const a = estimate({ ...common, otherTax: od });
    if (!a.valid) return a;
    const b = estimate({ ...common, otherTax: od + annual });
    taxSaving = a.tax - b.tax;
    resSaving = a.residentTotal - b.residentTotal;
    pct = a.pct;
    detail = {
      taxableBefore: a.taxable,
      taxableAfter: b.taxable,
      residentBefore: a.residentTaxable,
      residentAfter: b.residentTaxable,
      socialIsEstimate: a.socialIsEstimate,
    };
  }
  const annualSaving = taxSaving + resSaving;
  const yearsInt = Math.floor(years);
  return {
    valid: true,
    type: p.type,
    limit,
    monthlyUsed: used,
    over,
    belowMin,
    notUnit,
    annual,
    pct,
    taxSaving,
    resSaving,
    annualSaving,
    years: yearsInt,
    totalContribution: annual * yearsInt,
    totalSaving: annualSaving * yearsInt,
    ...detail,
  };
}
