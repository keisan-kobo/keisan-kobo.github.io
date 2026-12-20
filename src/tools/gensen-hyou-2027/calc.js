// 給料の源泉徴収税額（月額表・甲欄）を、2026年（令和8年分）と2027年（令和9年分）の表で比べる（純粋関数）
// 表の値は tables.js。740,000円以上は、表の「○円の場合の税額に、○円を超える金額の○％を加算」の式で計算
// 端数：源泉徴収する所得税は1円未満切り捨て（国税通則法119条2項、同施行令40条）
import { TABLES } from "./tables.js";

export const PER_DEPENDENT = 1610; // 扶養親族等が7人を超えるとき、1人ごとに引く額
export const MAX_PAY = 10000000;

const NG = (reason) => ({ valid: false, reason });

/** 1か月の税額。pay：社会保険料等を引いた後の給与等の額、dependents：扶養親族等の数 */
export function monthlyTax(year, pay, dependents = 0) {
  const t = TABLES[year];
  const col = Math.min(dependents, 7);
  let tax;
  if (pay < t.rows[0][0]) tax = 0;
  else if (pay < t.high[0][0]) {
    let row = t.rows[0];
    for (const r of t.rows) {
      if (r[0] > pay) break;
      row = r;
    }
    tax = row[1 + col];
  } else {
    let h = t.high[0];
    for (const x of t.high) {
      if (x[0] > pay) break;
      h = x;
    }
    tax = h[1][col] + Math.floor(((pay - h[0]) * h[2]) / 100000);
  }
  return Math.max(0, tax - Math.max(0, dependents - 7) * PER_DEPENDENT);
}

/**
 * @param {object} p
 * @param {number} p.pay         社会保険料等を引いた後の、1か月の給料（円）
 * @param {number} [p.dependents] 扶養親族等の数（空欄=0）
 */
export function compare(p = {}) {
  if (p.pay === "" || p.pay === undefined || p.pay === null) return NG("社会保険料などを引いた後の、1か月の給料を入れてください。");
  const pay = Math.floor(Number(p.pay));
  const dependents = p.dependents === "" || p.dependents === undefined || p.dependents === null ? 0 : Number(p.dependents);
  if (!(pay >= 0 && pay <= MAX_PAY)) return NG("給料は 0〜1,000万円の数で入れてください。");
  if (!(Number.isInteger(dependents) && dependents >= 0 && dependents <= 20)) return NG("扶養親族等の数は 0〜20 の整数で入れてください。");
  const before = monthlyTax(2026, pay, dependents);
  const after = monthlyTax(2027, pay, dependents);
  return { valid: true, pay, dependents, before, after, diff: after - before, year: (after - before) * 12 };
}
