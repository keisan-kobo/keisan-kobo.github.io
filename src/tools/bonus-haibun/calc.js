// ボーナスの配分計算。手取りを、枠ごとに「％」か「金額」で配る。足し算・かけ算・割り算だけ。公的な数値は使わない。
//
// 入力：
//   takeHome … 手取りの額（整数の円、1以上10億以下）。税・社会保険料は計算しない（明細の差引支給額などを入れる）。
//   rows … 枠の行 {name, mode: "pct"|"yen", value}。value が空欄の行は無視。最大30行。
//     pct … 0以上の％（小数第2位まで）。金額 ＝ 手取り × ％ ÷ 100 を円未満切り捨て。
//     yen … 0以上の整数の円。
//
// 端数の決め方：％の枠だけ円未満を切り捨てる。切り捨てた分は他の枠へ配り直さず、そのまま未配分に残る。
//   計算は BigInt の整数で行い、浮動小数点の誤差を入れない。
// 出力：各枠の金額と割合（金額 ÷ 手取り × 100、表示用に小数第1位は UI 側）、配分の合計、
//   未配分（手取り － 合計。マイナスなら超過）。どの配分が良いかの判定はしない。

export const MAX_AMOUNT = 1e9;
export const MAX_ROWS = 30;
export const NO_NAME = "（名前なし）";

const blank = (v) => v === undefined || v === null || v === "" || (typeof v === "number" && Number.isNaN(v));
const bad = (reason) => ({ valid: false, reason });

/** 手取り × ％（小数第2位まで）を円未満切り捨て。 */
export function pctAmount(takeHome, pct) {
  const hundredths = BigInt(Math.round(pct * 100));
  return Number((BigInt(takeHome) * hundredths) / 10000n);
}

export function calcHaibun({ takeHome, rows } = {}) {
  if (blank(takeHome)) return bad("手取りの額を入れてください。");
  if (typeof takeHome !== "number" || !Number.isFinite(takeHome)) return bad("手取りの額は数字で入れてください。");
  if (!Number.isInteger(takeHome)) return bad("手取りの額は整数の円で入れてください。");
  if (takeHome < 1) return bad("手取りの額は1円以上で入れてください。");
  if (takeHome > MAX_AMOUNT) return bad("手取りの額が大きすぎます。");
  const list = Array.isArray(rows) ? rows : [];
  if (list.length > MAX_ROWS) return bad(`枠は${MAX_ROWS}行までです。`);

  const items = [];
  for (let k = 0; k < list.length; k++) {
    const row = list[k] || {};
    if (blank(row.value)) continue;
    const name = String(row.name ?? "").trim() || NO_NAME;
    const label = `「${name}」の`;
    const v = row.value;
    if (typeof v !== "number" || !Number.isFinite(v)) return bad(`${label}値は数字で入れてください。`);
    if (v < 0) return bad(`${label}値は0以上で入れてください。`);
    let amount;
    if (row.mode === "pct") {
      if (v > 100) return bad(`${label}％は100以下で入れてください。`);
      if (Math.abs(v * 100 - Math.round(v * 100)) > 1e-6) return bad(`${label}％は小数第2位までで入れてください。`);
      amount = pctAmount(takeHome, v);
    } else if (row.mode === "yen") {
      if (!Number.isInteger(v)) return bad(`${label}金額は整数の円で入れてください。`);
      if (v > MAX_AMOUNT) return bad(`${label}金額が大きすぎます。`);
      amount = v;
    } else {
      return bad(`${label}入力方法（％か金額）を選んでください。`);
    }
    items.push({ index: k, name, mode: row.mode, value: v, amount, share: (amount / takeHome) * 100 });
  }
  if (items.length === 0) return bad("枠の値を1つ以上入れてください。");

  const total = items.reduce((a, it) => a + it.amount, 0);
  const diff = takeHome - total; // 正：未配分、負：超過
  return {
    valid: true,
    takeHome,
    items,
    total,
    totalShare: (total / takeHome) * 100,
    unallocated: diff > 0 ? diff : 0,
    excess: diff < 0 ? -diff : 0,
    state: diff > 0 ? "unallocated" : diff < 0 ? "excess" : "exact",
  };
}

/** 未配分を、金額で入力する枠 index に足した新しい値を返す。未配分が無いとき・％の枠・値が無効なときは null。 */
export function fillReserve({ takeHome, rows } = {}, index) {
  const r = calcHaibun({ takeHome, rows });
  if (!r.valid || r.unallocated === 0) return null;
  const row = rows[index];
  if (!row) return null;
  const it = r.items.find((x) => x.index === index);
  const current = it ? it.amount : 0; // 空欄の行は 0 円として扱う
  return { mode: "yen", value: current + r.unallocated };
}
