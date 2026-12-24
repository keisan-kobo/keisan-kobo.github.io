// 個人事業税の目安（純粋関数。ブラウザと Node の両方で使う）
// 根拠：東京都主税局「個人事業税」（税率・事業主控除 年290万円・月割額・青色申告特別控除は適用されない）、
//       大阪府「個人事業税Q&A」（計算例・千円未満／百円未満の端数処理）。税率は地方税法の標準税率。
// 計算式：（事業所得＋青色申告特別控除額 − 事業主控除額）× 税率。課税標準は千円未満切り捨て、税額は百円未満切り捨て。
// 扱う範囲：事業所得だけ（不動産所得・複数業種・社会保険診療・損失の繰越控除・事業専従者給与の差は扱わない）。
// 金額は円。

export const OWNER_DEDUCTION = 2900000; // 事業主控除（年額）

/** 税率区分（%）。東京都主税局の表に沿う。 */
export const CLASSES = {
  r5a: { rate: 5, name: "第1種事業（物品販売業・飲食店業・製造業・運送業・不動産貸付業・請負業・印刷業など）" },
  r5b: { rate: 5, name: "第3種事業（医業・歯科医業・弁護士業・税理士業・理容業・美容業・クリーニング業など）" },
  r4: { rate: 4, name: "第2種事業（畜産業・水産業・薪炭製造業）" },
  r3: { rate: 3, name: "第3種事業のうち、あんま・マッサージ・指圧・はり・きゅう・柔道整復など、装蹄師業" },
};

const NG = (reason) => ({ valid: false, reason });
const empty = (v) => v === undefined || v === null || v === "";
const floor100 = (x) => Math.floor(x / 100) * 100;
const floor1000 = (x) => Math.floor(x / 1000) * 1000;
const ceil1000 = (x) => Math.ceil(Math.round(x * 1e6) / 1e6 / 1000) * 1000;

/** 事業主控除額。営業月数が12未満のときは月割り（千円未満は切り上げ）。 */
export function ownerDeduction(months) {
  const m = Math.floor(months);
  if (m >= 12) return OWNER_DEDUCTION;
  return ceil1000((OWNER_DEDUCTION * m) / 12);
}

/**
 * @param {object} p
 * @param {number} p.income    事業所得（確定申告書の金額。青色申告特別控除の後）
 * @param {number} [p.special] 青色申告特別控除額（空欄=0）。事業税では適用されないので、所得に足し戻す
 * @param {string} p.cls       "r5a" | "r5b" | "r4" | "r3"
 * @param {number} [p.months]  営業月数（空欄=12）
 */
export function estimate(p = {}) {
  if (empty(p.income)) return NG("事業所得を入れてください。");
  if (p.special === "") return NG("青色申告特別控除額を入れてください。白色申告や受けていないときは 0 と入れてください。");
  const income = Number(p.income);
  const special = empty(p.special) ? 0 : Number(p.special);
  const months = empty(p.months) ? 12 : Number(p.months);
  if (!Number.isFinite(income) || !Number.isFinite(special) || special < 0) return NG("数で入れてください（青色申告特別控除は 0 以上）。");
  if (!Number.isFinite(months) || months < 1 || months > 12) return NG("営業月数は 1〜12 で入れてください。");
  const c = CLASSES[p.cls];
  if (!c) return NG("事業の種類を選んでください。");
  const before = Math.floor(income + special); // 青色申告特別控除前の所得
  const deduction = ownerDeduction(months);
  const taxable = floor1000(Math.max(0, before - deduction));
  const tax = floor100((taxable * c.rate) / 100);
  return { valid: true, income: Math.floor(income), special: Math.floor(special), before, months: Math.floor(months), deduction, taxable, rate: c.rate, className: c.name, tax, taxFree: taxable === 0 };
}
