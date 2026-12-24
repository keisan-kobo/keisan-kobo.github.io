// 持ち家の設備ごとの交換年と毎月の積立額（目安）。整数の足し算・割り算だけ。物価上昇・利息は考えない。
//
// 入力：
//   baseYear … 基準年（整数 2000〜2200。空欄は2027）
//   balance … 今の積立残高（整数の円 0〜10億。空欄は0）
//   monthly … 今の毎月の積立額（整数の円 0〜10億。空欄は0）
//   rows … 設備の行 {name, installYear, lifeYears, cost}。4項目すべて空欄の行は無視。最大15行。
//
// 前提（本文と同じ）：
//   ・次回の交換年 ＝ 設置年（または前回交換年）＋ 目安年数。基準年より前なら「目安を過ぎています」とし、交換年は基準年として扱う。
//   ・交換費用は、その年の1月（その年の積立より前）に支払う。その後も目安年数ごとに同じ費用で繰り返す（物価上昇なし）。
//   ・設備ごとの毎月額 ＝ 費用 ÷ （残り年数 × 12）の円未満切り上げ。残り年数が0なら null（—）。
//   ・積立は基準年の1月から毎月。年 t（基準年＝0）の1月の支出前の資金 ＝ 残高 ＋ 毎月額 × 12 × t。
//   ・不足しない最低の毎月額 ＝ すべての t（1〜29）で「残高 ＋ 毎月額 × 12t ≧ t年目までの累計支出」となる最小の整数。
//     基準年（t=0）の支出が残高を超えるときは、毎月の積立では間に合わないため null。

export const MAX_AMOUNT = 1e9;
export const MAX_ROWS = 15;
export const HORIZON = 30;
export const DEFAULT_BASE_YEAR = 2027;
export const NO_NAME = "（名前なし）";

const blank = (v) => v === undefined || v === null || v === "" || (typeof v === "number" && Number.isNaN(v));
const bad = (reason) => ({ valid: false, reason });

/** 整数 a(≥0) ÷ b(>0) の切り上げ。 */
export function ceilDiv(a, b) {
  const r = a % b;
  return (a - r) / b + (r > 0 ? 1 : 0);
}

function checkInt(v, label, min, max) {
  if (typeof v !== "number" || !Number.isFinite(v)) return `${label}は数字で入れてください。`;
  if (!Number.isInteger(v)) return `${label}は整数で入れてください。`;
  if (v < min) return `${label}は${min}以上で入れてください。`;
  if (v > max) return `${label}は${max}以下で入れてください。`;
  return null;
}

/** 1設備の次回交換年・残り年数・毎月額。 */
export function itemPlan({ installYear, lifeYears, cost }, baseYear) {
  const due = installYear + lifeYears;
  const overdue = due < baseYear;
  const nextYear = overdue ? baseYear : due;
  const remainYears = nextYear - baseYear;
  const monthsLeft = remainYears * 12;
  const monthlyEach = monthsLeft > 0 ? ceilDiv(cost, monthsLeft) : null;
  return { due, overdue, nextYear, remainYears, monthsLeft, monthlyEach };
}

export function calcShuzen({ baseYear, balance, monthly, rows } = {}) {
  const by = blank(baseYear) ? DEFAULT_BASE_YEAR : baseYear;
  let e = checkInt(by, "基準年", 2000, 2200);
  if (e) return bad(e);
  const bal = blank(balance) ? 0 : balance;
  e = checkInt(bal, "今の積立残高", 0, MAX_AMOUNT);
  if (e) return bad(e);
  const mon = blank(monthly) ? 0 : monthly;
  e = checkInt(mon, "毎月の積立額", 0, MAX_AMOUNT);
  if (e) return bad(e);
  const list = Array.isArray(rows) ? rows : [];
  if (list.length > MAX_ROWS) return bad(`設備の行は${MAX_ROWS}行までです。`);

  const items = [];
  for (let idx = 0; idx < list.length; idx++) {
    const row = list[idx] || {};
    if ([row.installYear, row.lifeYears, row.cost].every(blank) && String(row.name ?? "").trim() === "") continue;
    const name = String(row.name ?? "").trim() || NO_NAME;
    const label = `「${name}」の`;
    if (blank(row.installYear)) return bad(`${label}設置年（または前回交換年）を入れてください。`);
    if (blank(row.lifeYears)) return bad(`${label}目安の年数を入れてください。`);
    if (blank(row.cost)) return bad(`${label}概算費用を入れてください。`);
    e = checkInt(row.installYear, `${label}設置年`, 1900, 2200);
    if (e) return bad(e);
    e = checkInt(row.lifeYears, `${label}目安の年数`, 1, 100);
    if (e) return bad(e);
    e = checkInt(row.cost, `${label}概算費用`, 0, MAX_AMOUNT);
    if (e) return bad(e);
    items.push({ index: idx, name, installYear: row.installYear, lifeYears: row.lifeYears, cost: row.cost, ...itemPlan(row, by) });
  }
  if (items.length === 0) return bad("設備を1行以上入れてください。");

  // 年別の支出（基準年から HORIZON 年）
  const spend = Array(HORIZON).fill(0);
  for (const it of items) {
    for (let y = it.nextYear; y < by + HORIZON; y += it.lifeYears) spend[y - by] += it.cost;
  }
  const monthlySum = items.reduce((a, it) => a + (it.monthlyEach ?? 0), 0);

  // 基準年に交換する分（目安を過ぎた物も含む）。貯める期間がなく、monthlySum に入らない
  const nowItems = items.filter((it) => it.monthlyEach === null && it.cost > 0);
  const nowCost = nowItems.reduce((a, it) => a + it.cost, 0);

  let cum = 0;
  const years = spend.map((s, t) => {
    cum += s;
    const before = bal + mon * 12 * t; // その年の1月、支出前の資金
    return { year: by + t, t, spend: s, cumSpend: cum, after: before - cum, endBalance: bal + mon * 12 * (t + 1) - cum };
  });
  const firstShortage = years.find((y) => y.after < 0) || null;

  // 不足しない最低の毎月額
  let minMonthly = 0;
  let bindingYear = null;
  const shortfallNow = Math.max(0, years[0].cumSpend - bal);
  if (shortfallNow > 0) {
    minMonthly = null;
  } else {
    for (let t = 1; t < HORIZON; t++) {
      const need = years[t].cumSpend - bal;
      const m = need > 0 ? ceilDiv(need, 12 * t) : 0;
      if (m > minMonthly) { minMonthly = m; bindingYear = years[t].year; }
    }
  }

  return {
    valid: true,
    baseYear: by,
    balance: bal,
    monthly: mon,
    items,
    monthlySum,
    nowCount: nowItems.length,
    nowCost,
    years,
    totalSpend: cum,
    firstShortageYear: firstShortage ? firstShortage.year : null,
    firstShortage,
    shortfallNow,
    minMonthly,
    bindingYear,
    enough: firstShortage === null,
    lastEndBalance: years[HORIZON - 1].endBalance,
  };
}
