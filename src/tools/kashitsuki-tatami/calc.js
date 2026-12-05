// 加湿器の適用床面積（畳数）の目安（純粋関数。ブラウザと Node の両方で使う）
//
// 根拠：一般社団法人 日本電機工業会（JEMA）「加湿器とは？」の「適用床面積（目安）」の表
// （https://www.jema-net.or.jp/Japanese/ha/danbou/whats_k.html ／ 表は画像。2026-12-06 に目視で確認）
// 定格加湿能力は JEM 1426 の条件（室温20℃・湿度30%）で、1時間に放出できる水分量（mL/h）。
// 表にない加湿能力は、表の隣り合う2行の間として扱い、計算で補った値は出さない。

export const ML_MIN = 200;
export const ML_MAX = 1500;

// ml: 定格加湿能力（mL/h）。wood: 一戸建住宅（木造住宅）和室。prefab: 一戸建住宅（プレハブ住宅）洋室。
export const TABLE = [
  { ml: 200, wood: { m2: 6, tatami: 3 }, prefab: { m2: 9, tatami: 6 } },
  { ml: 250, wood: { m2: 7, tatami: 4 }, prefab: { m2: 11, tatami: 7 } },
  { ml: 300, wood: { m2: 8, tatami: 5 }, prefab: { m2: 14, tatami: 8 } },
  { ml: 350, wood: { m2: 10, tatami: 6 }, prefab: { m2: 16, tatami: 10 } },
  { ml: 400, wood: { m2: 11, tatami: 7 }, prefab: { m2: 18, tatami: 11 } },
  { ml: 450, wood: { m2: 13, tatami: 8 }, prefab: { m2: 21, tatami: 13 } },
  { ml: 500, wood: { m2: 14, tatami: 8.5 }, prefab: { m2: 23, tatami: 14 } },
  { ml: 600, wood: { m2: 17, tatami: 10 }, prefab: { m2: 27, tatami: 17 } },
  { ml: 700, wood: { m2: 20, tatami: 12 }, prefab: { m2: 32, tatami: 19 } },
  { ml: 800, wood: { m2: 22, tatami: 13.5 }, prefab: { m2: 37, tatami: 22 } },
  { ml: 900, wood: { m2: 25, tatami: 15 }, prefab: { m2: 41, tatami: 25 } },
  { ml: 1000, wood: { m2: 28, tatami: 17 }, prefab: { m2: 46, tatami: 28 } },
  { ml: 1200, wood: { m2: 34, tatami: 20 }, prefab: { m2: 55, tatami: 33 } },
  { ml: 1500, wood: { m2: 42, tatami: 25 }, prefab: { m2: 69, tatami: 42 } },
];

export const TYPES = [
  { key: "wood", label: "木造住宅の和室" },
  { key: "prefab", label: "プレハブ住宅の洋室" },
];

const isNum = (x) => typeof x === "number" && Number.isFinite(x);
const EPS = 1e-9;
const typeOk = (t) => TYPES.some((x) => x.key === t);

/**
 * 定格加湿能力（mL/h）→ 適用床面積。
 * 表の行と一致すればその行。行の間なら、下の行（安全側）と上の行を返す。
 */
export function areaFromMl(ml) {
  if (!isNum(ml) || ml <= 0) return { valid: false };
  if (ml + EPS < ML_MIN || ml > ML_MAX + EPS) return { valid: true, out: true };
  const exact = TABLE.find((r) => Math.abs(r.ml - ml) < EPS);
  if (exact) return { valid: true, out: false, exact: true, lower: exact, upper: exact };
  let lower = TABLE[0];
  let upper = TABLE[TABLE.length - 1];
  for (const r of TABLE) {
    if (r.ml < ml) lower = r;
    if (r.ml > ml) {
      upper = r;
      break;
    }
  }
  return { valid: true, out: false, exact: false, lower, upper };
}

/**
 * 部屋の広さ → 必要な定格加湿能力（表で、適用床面積が部屋以上になる最小の行）
 * @param {number} value 広さ
 * @param {"tatami"|"m2"} unit
 * @param {"wood"|"prefab"} type
 */
export function mlFromRoom(value, unit, type) {
  if (!isNum(value) || value <= 0 || value > 10000 || !["tatami", "m2"].includes(unit) || !typeOk(type)) return { valid: false };
  const row = TABLE.find((r) => r[type][unit] + EPS >= value);
  if (!row) return { valid: true, over: true, max: TABLE[TABLE.length - 1] };
  return { valid: true, over: false, row };
}
