// 介護・通院の自己負担 月額・年間集計。足し算だけの記録ツール。制度（高額療養費など）の計算はしない。
// 入力の扱い：
//   空欄（undefined / null / NaN）… 未入力。合計には0として入る。「入力した月」には数えない。
//   0 … 入力した値。合計は0、「入力した月」には数える。
//   負の数・無限大・10億円超 … エラー（valid:false）。
//   小数 … 受け付ける。集計の前に、各入力を小数第2位（銭）に四捨五入して整数の「銭」で足し、最後に100で割る
//          （0.1＋0.2 のような誤差を出さないため）。表示は円未満を四捨五入。

export const CATEGORIES = [
  { key: "medical", label: "医療費の自己負担" },
  { key: "kaigo", label: "介護サービスの自己負担" },
  { key: "drug", label: "薬代" },
  { key: "transport", label: "通院の交通費" },
  { key: "supplies", label: "おむつなどの日用品" },
  { key: "other", label: "その他" },
];
export const MAX_AMOUNT = 1e9;
export const MAX_PERSONS = 3;

const blank = (v) => v === undefined || v === null || (typeof v === "number" && Number.isNaN(v));

// 表示用：円未満を四捨五入
export function roundYen(x) {
  return Math.round(Math.round(x * 1e6) / 1e6);
}

// 1つの入力を「銭」の整数にする。空欄は null、不正は例外ではなく { error } を返す。
function toSen(v) {
  if (blank(v)) return { sen: 0, entered: false };
  if (typeof v !== "number" || !Number.isFinite(v)) return { error: "数字で入れてください。" };
  if (v < 0) return { error: "0以上で入れてください。" };
  if (v > MAX_AMOUNT) return { error: "金額が大きすぎます。" };
  return { sen: Math.round(v * 100), entered: true };
}

/**
 * input: {
 *   mode: "monthly" | "average",
 *   persons: [{ name?, months?: [12個の{medical,kaigo,drug,transport,supplies,other}], avg?: {…} }]
 * }
 * average モードは avg を1か月分として12倍する（月平均 ＝ その値）。
 */
export function calcKaigoIryou(input) {
  const mode = input?.mode === "average" ? "average" : input?.mode === "monthly" ? "monthly" : null;
  if (!mode) return { valid: false, reason: "入力のしかた（月ごと／1か月の平均）を選んでください。" };
  const persons = input.persons;
  if (!Array.isArray(persons) || persons.length === 0) return { valid: false, reason: "人の入力がありません。" };
  if (persons.length > MAX_PERSONS) return { valid: false, reason: `人数は${MAX_PERSONS}人までです。` };

  const keys = CATEGORIES.map((c) => c.key);
  const monthSen = Array.from({ length: 12 }, () => 0);
  const enteredMonth = Array.from({ length: 12 }, () => false);
  const catSen = Object.fromEntries(keys.map((k) => [k, 0]));
  const outPersons = [];

  for (let pi = 0; pi < persons.length; pi++) {
    const p = persons[pi] || {};
    const pname = p.name && String(p.name).trim() ? String(p.name).trim() : `${pi + 1}人目`;
    const monthsIn = mode === "average" ? Array.from({ length: 12 }, () => p.avg || {}) : p.months;
    if (!Array.isArray(monthsIn) || monthsIn.length !== 12) return { valid: false, reason: `「${pname}」の月ごとの入力は12か月分が必要です。` };

    const pMonth = Array.from({ length: 12 }, () => 0);
    const pCat = Object.fromEntries(keys.map((k) => [k, 0]));
    for (let m = 0; m < 12; m++) {
      const row = monthsIn[m] || {};
      for (const c of CATEGORIES) {
        const r = toSen(row[c.key]);
        if (r.error) {
          const where = mode === "average" ? "1か月の平均" : `${m + 1}月`;
          return { valid: false, reason: `「${pname}」${where}の「${c.label}」：${r.error}` };
        }
        pMonth[m] += r.sen;
        pCat[c.key] += r.sen;
        if (r.entered) enteredMonth[m] = true;
      }
    }
    for (let m = 0; m < 12; m++) monthSen[m] += pMonth[m];
    for (const k of keys) catSen[k] += pCat[k];
    outPersons.push({
      name: pname,
      annual: pMonth.reduce((s, x) => s + x, 0) / 100,
      monthly: pMonth.map((x) => x / 100),
      byCat: Object.fromEntries(keys.map((k) => [k, pCat[k] / 100])),
    });
  }

  const annualSen = monthSen.reduce((s, x) => s + x, 0);
  const enteredMonths = enteredMonth.filter(Boolean).length;
  if (enteredMonths === 0) return { valid: false, reason: "金額が入っていません。" };
  const byCat = CATEGORIES.map((c) => ({
    key: c.key,
    label: c.label,
    amount: catSen[c.key] / 100,
    share: annualSen > 0 ? (catSen[c.key] / annualSen) * 100 : null, // %（丸めない。表示側で小数第1位）
  }));
  return {
    valid: true,
    mode,
    persons: outPersons,
    monthTotals: monthSen.map((x) => x / 100),
    annual: annualSen / 100,
    byCat,
    monthlyAvg: annualSen / 12 / 100, // 年間合計 ÷ 12
    enteredMonths,
    // 入力した月だけで割った平均（途中までの記録用）。average モードは12か月扱い
    enteredAvg: annualSen / enteredMonths / 100,
  };
}
