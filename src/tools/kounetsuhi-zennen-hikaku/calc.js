// 光熱費の前年同月比と単価（請求額÷使用量）。料金そのものの計算はしない。
export const MAX_ROWS = 12;
export const MAX_USAGE = 1e7;
export const MAX_COST = 1e9;

export const KINDS = {
  electric: { name: "電気", unit: "kWh", unitPrice: "円/kWh" },
  gas: { name: "ガス", unit: "m³", unitPrice: "円/m³" },
  water: { name: "水道", unit: "m³", unitPrice: "円/m³" },
};

const isBlank = (v) => v === "" || v === null || v === undefined || (typeof v === "number" && Number.isNaN(v));

// 単価。使用量が0なら null（「—」表示）
export function unitPrice(cost, usage) {
  if (!(usage > 0)) return null;
  return cost / usage;
}

// 前年比（%）。前年が0なら null
export function pctChange(cur, prev) {
  if (cur === null || prev === null || !(prev > 0)) return null;
  return (cur / prev - 1) * 100;
}

// 請求額の差 ＝ 使用量要因 ＋ 単価要因（今年・前年とも使用量が正のときだけ）
//   使用量要因 ＝ (今年使用量 − 前年使用量) × 前年単価
//   単価要因   ＝ (今年単価 − 前年単価) × 今年使用量
export function decompose(curUsage, curCost, prevUsage, prevCost) {
  const cu = unitPrice(curCost, curUsage);
  const pu = unitPrice(prevCost, prevUsage);
  if (cu === null || pu === null) return null;
  return { usageFactor: (curUsage - prevUsage) * pu, priceFactor: (cu - pu) * curUsage };
}

function analyze(curUsage, curCost, prevUsage, prevCost) {
  const curUnit = unitPrice(curCost, curUsage);
  const prevUnit = unitPrice(prevCost, prevUsage);
  return {
    curUsage, curCost, prevUsage, prevCost,
    curUnit, prevUnit,
    usageDiff: curUsage - prevUsage,
    usagePct: pctChange(curUsage, prevUsage),
    costDiff: curCost - prevCost,
    costPct: pctChange(curCost, prevCost),
    unitDiff: curUnit !== null && prevUnit !== null ? curUnit - prevUnit : null,
    unitPct: pctChange(curUnit, prevUnit),
    decomp: decompose(curUsage, curCost, prevUsage, prevCost),
  };
}

const bad = (reason) => ({ valid: false, reason });

// input: { kind, rows: [{ label, curUsage, curCost, prevUsage, prevCost }] }
// 4つの数値が全部空欄の行は無視。一部だけ空欄・負数・数値でない・範囲外はエラー。
export function calcKounetsu(input) {
  const kind = input && input.kind;
  if (!KINDS[kind]) return bad("種類（電気・ガス・水道）を選んでください。");
  const rows = (input && input.rows) || [];
  if (rows.length > MAX_ROWS) return bad(`行は${MAX_ROWS}行までです。`);
  const out = [];
  let n = 0;
  for (const r of rows) {
    n++;
    const vals = [r.curUsage, r.curCost, r.prevUsage, r.prevCost];
    const blanks = vals.filter(isBlank).length;
    if (blanks === 4) continue;
    const name = String(r.label || "").trim() || `${n}行目`;
    if (blanks > 0) return bad(`${name}：空欄があります。4つの数値をすべて入れるか、行ごと空にしてください（使用量が0なら0と入れます）。`);
    for (const v of vals) {
      if (typeof v !== "number" || !Number.isFinite(v)) return bad(`${name}：数値を入れてください。`);
      if (v < 0) return bad(`${name}：マイナスの値は扱えません。`);
    }
    if (r.curUsage > MAX_USAGE || r.prevUsage > MAX_USAGE) return bad(`${name}：使用量は1,000万以下で入れてください。`);
    if (r.curCost > MAX_COST || r.prevCost > MAX_COST) return bad(`${name}：請求額は10億円以下で入れてください。`);
    out.push({ label: name, ...analyze(r.curUsage, r.curCost, r.prevUsage, r.prevCost) });
  }
  if (out.length === 0) return bad("使用量と請求額を1行以上入れてください。");
  const sum = (k) => out.reduce((a, x) => a + x[k], 0);
  const total = analyze(sum("curUsage"), sum("curCost"), sum("prevUsage"), sum("prevCost"));
  return { valid: true, kind, rows: out, total };
}
