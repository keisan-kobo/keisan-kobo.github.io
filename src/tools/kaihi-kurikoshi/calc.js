// PTA・町内会・サークルの会費集計と繰越金。足し算・引き算だけ。税や法令の値は使わない。
// 入力の扱い（金額・人数はすべて整数。円未満の入力は受け付けない）：
//   会費・会員数 … 必須。空欄はエラー。0 は有効（会員数0なら割合・1人あたりは null）。
//   納入済み／未納の人数 … 空欄は 0 人。会員数を超える・小数・負はエラー。
//   前年度繰越金 … 空欄は 0。前年度が赤字だった場合のため、負の整数も受け付ける（唯一の例外）。
//   収入・支出の行 … 金額が空欄の行は無視（名前だけの行）。名前が空で金額がある行は「（科目名なし）」。
//                     同じ科目名（前後の空白を除く）は支出の割合でまとめる。負・小数はエラー。
//   1つの金額が 10億円超、数字でない値（文字列・無限大）はエラー。
//   月額の場合の月数は 1〜12 の整数。

export const MAX_AMOUNT = 1e9;
export const MAX_ROWS = 30;
export const NO_NAME = "（科目名なし）";

const blank = (v) => v === undefined || v === null || (typeof v === "number" && Number.isNaN(v));
const bad = (reason) => ({ valid: false, reason });

// 戻り値：{ value } または { error }
function readInt(v, label, { required = false, allowNegative = false, max = MAX_AMOUNT, unit = "" } = {}) {
  if (blank(v)) return required ? { error: `${label}を入れてください。` } : { value: 0, blank: true };
  if (typeof v !== "number" || !Number.isFinite(v)) return { error: `${label}は数字で入れてください。` };
  if (!Number.isInteger(v)) return { error: `${label}は整数で入れてください（円未満・小数は使えません）。` };
  if (v < 0 && !allowNegative) return { error: `${label}は0以上で入れてください。` };
  if (Math.abs(v) > max) return { error: `${label}が大きすぎます。` };
  return { value: v, blank: false };
}

/**
 * input: {
 *   fee, unit: "year"|"month", months (unit が month のとき 1〜12),
 *   members, countMode: "paid"|"unpaid", count,
 *   carry, incomes: [{name, amount}], expenses: [{name, amount}]
 * }
 */
export function calcKaihi(input) {
  const i = input || {};
  const fee = readInt(i.fee, "会費", { required: true });
  if (fee.error) return bad(fee.error);
  const members = readInt(i.members, "会員数", { required: true });
  if (members.error) return bad(members.error);

  const unit = i.unit === "month" ? "month" : i.unit === "year" ? "year" : null;
  if (!unit) return bad("徴収の単位（年額／月額）を選んでください。");
  let months = 1;
  if (unit === "month") {
    const m = readInt(i.months, "月数", { required: true });
    if (m.error) return bad(m.error);
    if (m.value < 1 || m.value > 12) return bad("月数は1〜12で入れてください。");
    months = m.value;
  }

  const countMode = i.countMode === "unpaid" ? "unpaid" : i.countMode === "paid" ? "paid" : null;
  if (!countMode) return bad("納入済み・未納のどちらで人数を入れるか選んでください。");
  const cnt = readInt(i.count, countMode === "paid" ? "納入済みの人数" : "未納の人数");
  if (cnt.error) return bad(cnt.error);
  if (cnt.value > members.value) {
    return bad(`${countMode === "paid" ? "納入済み" : "未納"}の人数が会員数（${members.value}人）を超えています。`);
  }
  const paidCount = countMode === "paid" ? cnt.value : members.value - cnt.value;
  const unpaidCount = members.value - paidCount;

  const carry = readInt(i.carry, "前年度繰越金", { allowNegative: true });
  if (carry.error) return bad(carry.error);

  // 行の読み取り
  const readRows = (rows, kind) => {
    if (rows === undefined || rows === null) return { rows: [] };
    if (!Array.isArray(rows)) return { error: `${kind}の入力が正しくありません。` };
    if (rows.length > MAX_ROWS) return { error: `${kind}の行は${MAX_ROWS}行までです。` };
    const out = [];
    for (let k = 0; k < rows.length; k++) {
      const r = rows[k] || {};
      const name = r.name === undefined || r.name === null ? "" : String(r.name).trim();
      const label = `${kind}${k + 1}行目${name ? `「${name}」` : ""}の金額`;
      const a = readInt(r.amount, label);
      if (a.error) return { error: a.error };
      if (a.blank) continue;
      out.push({ name: name || NO_NAME, amount: a.value });
    }
    return { rows: out };
  };
  const inc = readRows(i.incomes, "収入");
  if (inc.error) return bad(inc.error);
  const exp = readRows(i.expenses, "支出");
  if (exp.error) return bad(exp.error);

  const unitFee = fee.value * months; // 1人（1世帯）あたりの徴収額（年額）
  const feeTotal = unitFee * members.value;
  const paidAmount = unitFee * paidCount;
  const unpaidAmount = unitFee * unpaidCount;
  const otherIncomeTotal = inc.rows.reduce((s, r) => s + r.amount, 0);
  const incomeTotal = paidAmount + otherIncomeTotal; // 前年度繰越金は含まない
  const expenseTotal = exp.rows.reduce((s, r) => s + r.amount, 0);
  const carryPrev = carry.value;
  const carryNext = carryPrev + incomeTotal - expenseTotal;

  // 支出の科目別（同名はまとめる。入力順を保つ）
  const map = new Map();
  for (const r of exp.rows) map.set(r.name, (map.get(r.name) || 0) + r.amount);
  const expenseByCat = [...map].map(([name, amount]) => ({
    name,
    amount,
    share: expenseTotal > 0 ? (amount / expenseTotal) * 100 : null, // %（丸めない）
  }));

  return {
    valid: true,
    unit,
    months,
    unitFee,
    members: members.value,
    paidCount,
    unpaidCount,
    feeTotal,
    paidAmount,
    unpaidAmount,
    unpaidRate: members.value > 0 ? (unpaidCount / members.value) * 100 : null, // %（丸めない）
    otherIncomeTotal,
    incomeTotal,
    expenseTotal,
    carryPrev,
    carryNext,
    deficit: carryNext < 0,
    // 未納分がすべて入った場合の次年度繰越金（参考）
    carryNextIfAllPaid: carryNext + unpaidAmount,
    expenseByCat,
    expensePerMember: members.value > 0 ? expenseTotal / members.value : null, // 円（丸めない。表示で四捨五入）
  };
}
