// 退職した人の住民税：今の年度の残りと、次の年度（令和9年度）の額・納期。純粋関数。金額はすべて円。
// 根拠：地方税法 321条の5（退職した人の徴収）/ 320条（普通徴収の納期）/ 20条の4の2第6項（分けるときの端数）/ 295条・附則3条の3（非課税）。

import { estimate } from "../shotokuzei/calc.js";
import { salaryIncomeTable } from "../taishoku-kanpu/calc.js";

const empty = (v) => v === undefined || v === null || v === "";
const NG = (reason) => ({ valid: false, reason });
const bad = (v) => !Number.isFinite(Number(v)) || Number(v) < 0;

/** 退職した月の給与から引かれたあとに残る月数（6月〜翌5月で1年度） */
export function monthsLeft(month) {
  if (month >= 6) return 17 - month;
  return 5 - month;
}

/**
 * 今の年度の残り。way：lump（1〜4月：一括で引かれる）/ last（5月：残りなし）/ choice（6〜12月：納付書か、申し出て一括）
 */
export function remaining({ monthly, month }) {
  if (empty(monthly) || bad(monthly)) return NG("給与から引かれている住民税（月額）を入れてください。引かれていない人は 0 と入れてください。");
  const m = Number(month);
  if (!Number.isInteger(m) || m < 1 || m > 12) return NG("退職する月を選んでください。");
  const months = monthsLeft(m);
  return { valid: true, month: m, months, total: Math.floor(Number(monthly)) * months, way: m === 5 ? "last" : m <= 4 ? "lump" : "choice" };
}

/** 普通徴収の4回。1回分の千円未満は1回目に足す。均等割の額（目安5,000円）以下なら1回で納める */
export function fourPayments(total, perCapita = 5000) {
  if (total <= 0) return [];
  if (total <= perCapita) return [total];
  const each = Math.floor(total / 4 / 1000) * 1000;
  return [total - each * 3, each, each, each];
}

/**
 * 令和9年度の年税額（2026年の給与だけの人）。
 * state：ok（額が出る）/ zero（かからない）/ varies（均等割が市区町村で違う）/ exempt（障害者などで合計所得135万円以下）
 */
export function nextYear(p = {}) {
  if (empty(p.revenue) || bad(p.revenue)) return NG("2026年の支払金額を入れてください。給与がなかった人は 0 と入れてください。");
  const revenue = Math.floor(Number(p.revenue));
  // 自分で払った国保・年金も入る欄なので、年の初めに辞めた人は半分を超えることがある。止めずに知らせるだけ
  const socialHigh = revenue > 0 && !empty(p.social) && Number(p.social) > revenue / 2;
  const income = salaryIncomeTable(revenue);
  const e = estimate({ ...p, revenue, salaryIncome: income, otherTax: 0, otherRes: p.other });
  if (!e.valid) return e;
  if (p.special && income <= 1350000) return { valid: true, state: "exempt", income, socialHigh, total: 0, payments: [] };
  const state = e.perCapitaState === "varies" ? "varies" : e.residentTotal > 0 ? "ok" : "zero";
  return {
    valid: true,
    state,
    income,
    socialHigh,
    social: e.social,
    socialIsEstimate: e.socialIsEstimate,
    taxable: e.residentTaxable,
    shotokuwari: e.shotokuwari,
    perCapita: e.perCapita,
    total: e.residentTotal,
    payments: state === "ok" ? fourPayments(e.residentTotal) : [],
  };
}

