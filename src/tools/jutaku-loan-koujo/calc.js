// 住宅ローン控除（住宅借入金等特別控除）の目安計算（純粋関数）
// 根拠：国税庁 タックスアンサー No.1211-1（新築等・令和4年以降居住）、No.1211-3（中古住宅・令和4年以降居住）、総務省（個人住民税の住宅ローン控除）
// 対象：居住年 2024〜2030年、床面積50㎡以上、合計所得金額2,000万円以下。控除率は全期間 0.7%。金額は円。結果は目安。
// 扱わない：買取再販住宅、増改築、床面積40〜50㎡の特例、要耐震改修住宅、連帯債務・ペアローンの按分、年の途中の所得変動。

import { basicDeductionTax } from "../shotokuzei/calc.js";

export const RATE = 0.007; // 控除率（全期間）
export const RESIDENT_RATE = 0.05; // 住民税：前年分の課税総所得金額等の5%
export const RESIDENT_CAP = 97500; // 住民税の上限
export const RESIDENT_ADD_UNTIL = 2025; // この年までの入居は、所得税の基礎控除の引き上げ分（基礎控除−48万円）を足してから5%をかける（地方税法附則5条の4）
export const INCOME_BANDS = [4890000, 6550000, 6550001]; // 合計所得金額の3択（489万円以下／655万円以下／それより上）を代表する額
/** 住民税の上限を出すとき、課税総所得金額等に足す額（令和8・9年分の基礎控除で計算） */
export const residentAdd = (year, income = INCOME_BANDS[0]) => (year <= RESIDENT_ADD_UNTIL ? Math.max(0, basicDeductionTax(income) - 480000) : 0);
export const YEARS = [2024, 2025, 2026, 2027, 2028, 2029, 2030];

export const KINDS = {
  cert: "認定長期優良住宅・認定低炭素住宅",
  zeh: "ZEH水準省エネ住宅",
  eco: "省エネ基準適合住宅",
  other: "その他の住宅（上記以外）",
};

const empty = (v) => v === undefined || v === null || v === "";
const NG = (reason) => ({ valid: false, reason });
const MAN = 10000;

/**
 * 借入限度額・控除期間を返す（国税庁 No.1211-1／1211-3 の表）。
 * @param {object} p
 * @param {number} p.year  居住年（西暦）
 * @param {"cert"|"zeh"|"eco"|"other"} p.kind
 * @param {boolean} p.used  true=中古（既存）住宅、false=新築等
 * @param {boolean} [p.young]  特例対象個人（19歳未満の扶養親族がいる、または夫婦のどちらかが40歳未満）
 * @param {boolean} [p.transitional]  経過措置に当たる（新築のその他の住宅＝令和5年末までに建築確認 or 令和6年6月末までに建築、新築の省エネ基準適合住宅の令和10年以後居住＝令和9年末までに建築確認 or 令和10年6月末までに建築）
 * 戻り値：{ ok, limit（円）, years（控除期間）, note }
 */
export function limitOf({ year, kind, used = false, young = false, transitional = false }) {
  if (!YEARS.includes(year)) return { ok: false, note: "居住年は 2024〜2030 年から選んでください。" };
  if (!KINDS[kind]) return { ok: false, note: "住宅の種類を選んでください。" };
  const up = (base, plus) => (young ? plus : base) * MAN;
  if (!used) {
    // 新築等（No.1211-1）
    if (kind === "cert") return { ok: true, limit: up(4500, 5000), years: 13 };
    if (kind === "zeh") return { ok: true, limit: up(3500, 4500), years: 13 };
    if (kind === "eco") {
      if (year <= 2025) return { ok: true, limit: up(3000, 4000), years: 13 };
      if (year <= 2027) return { ok: true, limit: up(2000, 3000), years: 13 };
      // 令和10年以後
      return transitional
        ? { ok: true, limit: 2000 * MAN, years: 10, note: "令和9年末までに建築確認を受けたもの、または令和10年6月末までに建築されたもの（経過措置）として計算しています。" }
        : { ok: false, note: "新築の省エネ基準適合住宅は、令和10年以後の居住では原則として対象外です（令和9年末までに建築確認を受けたものなどの経過措置を除く）。" };
    }
    // その他の住宅（新築）：令和6年以後の居住は経過措置のみ
    return transitional
      ? { ok: true, limit: 2000 * MAN, years: 10, note: "令和5年末までに建築確認を受けたもの、または令和6年6月末までに建築されたもの（経過措置）として計算しています。" }
      : { ok: false, note: "新築の「その他の住宅」は、令和6年以後の居住では原則として対象外です（令和5年末までに建築確認を受けたものなどの経過措置を除く）。" };
  }
  // 中古住宅（No.1211-3）
  if (kind === "other") return { ok: true, limit: 2000 * MAN, years: 10 };
  if (year <= 2025) return { ok: true, limit: 3000 * MAN, years: 10 };
  if (kind === "eco") return { ok: true, limit: up(2000, 3000), years: 13 };
  return { ok: true, limit: up(3500, 4500), years: 13 }; // cert / zeh（令和8年以後）
}

/**
 * 控除額の目安。
 * @param {object} p  limitOf の引数に加えて
 * @param {number} p.balance      1年目の年末のローン残高（円）。住宅の取得対価が小さいときは対価の額を入れる
 * @param {number} [p.repay]      毎年減る元本の額（円、空欄=0＝残高が減らないと仮定）
 * @param {number} p.incomeTax    住宅ローン控除を引く前の所得税額（円/年、毎年同じと仮定）
 * @param {number} [p.income]     合計所得金額（円、空欄=489万円以下とみなす。2025年までの入居のときだけ使う）
 * @param {number} [p.taxable]    住民税の上限計算に使う、所得税の課税総所得金額等（円、空欄=0＝住民税からの控除なし）
 */
export function estimate(p = {}) {
  const year = Number(p.year);
  const balance = Number(p.balance);
  const repay = empty(p.repay) ? 0 : Number(p.repay);
  const incomeTax = empty(p.incomeTax) ? 0 : Number(p.incomeTax);
  const taxable = empty(p.taxable) ? 0 : Number(p.taxable);
  if (empty(p.balance) || !Number.isFinite(balance) || balance < 0) return NG("年末のローン残高を 0 以上で入れてください。");
  if (![repay, incomeTax, taxable].every((x) => Number.isFinite(x) && x >= 0)) return NG("0 以上の数で入れてください。");
  const lim = limitOf({ year, kind: p.kind, used: !!p.used, young: !!p.young, transitional: !!p.transitional });
  if (!lim.ok) return { valid: true, eligible: false, note: lim.note };

  const add = empty(p.taxable) ? 0 : residentAdd(year, empty(p.income) ? undefined : Number(p.income));
  const residentCap = Math.min(Math.floor((taxable + add) * RESIDENT_RATE), RESIDENT_CAP);
  const rows = [];
  let totalIncome = 0;
  let totalResident = 0;
  for (let k = 1; k <= lim.years; k++) {
    const bal = Math.max(0, balance - repay * (k - 1));
    const base = Math.min(bal, lim.limit); // 年末残高等（借入限度額が上限）
    const full = Math.floor((base * RATE) / 100) * 100; // 100円未満切り捨て
    const fromIncome = Math.min(full, incomeTax);
    const fromResident = Math.min(full - fromIncome, residentCap);
    const lost = full - fromIncome - fromResident; // 使いきれない分
    totalIncome += fromIncome;
    totalResident += fromResident;
    rows.push({ k, year: year + k - 1, balance: bal, base, full, fromIncome, fromResident, lost });
  }
  return {
    valid: true,
    eligible: true,
    year,
    limit: lim.limit,
    years: lim.years,
    note: lim.note || "",
    maxPerYear: Math.floor((lim.limit * RATE) / 100) * 100,
    residentCap,
    residentAdd: add,
    rows,
    totalIncome,
    totalResident,
    total: totalIncome + totalResident,
    totalLost: rows.reduce((s, r) => s + r.lost, 0),
  };
}
