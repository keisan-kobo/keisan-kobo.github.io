// トルク単位換算（純粋関数。ブラウザと Node の両方で使う）
// 基準は N·m。換算係数はすべて定義値から導く：
//   1 kgf = 9.80665 N（標準重力加速度 9.80665 m/s² による定義値）
//   1 lbf = 4.4482216152605 N（1 lb = 0.45359237 kg の定義値から）
//   1 ft = 0.3048 m、1 in = 0.0254 m

export const KGF = 9.80665;
export const LBF = 4.4482216152605;
export const FT = 0.3048;
export const IN = 0.0254;

// toNm：その単位 1 が何 N·m か
export const UNITS = [
  { key: "Nm", label: "N·m", toNm: 1 },
  { key: "Ncm", label: "N·cm", toNm: 0.01 },
  { key: "kgfm", label: "kgf·m", toNm: KGF },
  { key: "kgfcm", label: "kgf·cm", toNm: KGF * 0.01 },
  { key: "lbfft", label: "lbf·ft（ft·lb）", toNm: LBF * FT },
  { key: "lbfin", label: "lbf·in（in·lb）", toNm: LBF * IN },
];
const BY_KEY = Object.fromEntries(UNITS.map((u) => [u.key, u]));

/** 有効数字 digits 桁に丸める（浮動小数点の表示誤差の除去用）。0 や非数はそのまま。 */
export function roundSig(x, digits = 6) {
  if (!Number.isFinite(x) || x === 0) return x;
  return Number(x.toPrecision(digits));
}

/** value を from 単位から to 単位へ。入力が不正なら NaN。 */
export function convert(value, from, to) {
  if (value === "" || value === null || value === undefined) return NaN;
  const v = Number(value);
  const f = BY_KEY[from];
  const t = BY_KEY[to];
  if (!Number.isFinite(v) || v < 0 || !f || !t) return NaN;
  return (v * f.toNm) / t.toNm;
}

/** すべての単位に換算（有効数字 6 桁）。 */
export function convertAll(value, from) {
  return UNITS.map((u) => ({ key: u.key, label: u.label, value: roundSig(convert(value, from, u.key), 6) }));
}

/**
 * 複数のトルクを N·m にそろえて比べる。最大を 100% とした割合も返す。
 * @param {{name?:string, value:number|string, unit:string}[]} items
 */
export function compare(items) {
  const rows = items.map((it, index) => {
    const nm = convert(it.value, it.unit, "Nm");
    return { index, name: it.name || "", valid: Number.isFinite(nm), nm, ratio: NaN };
  });
  const max = Math.max(0, ...rows.filter((r) => r.valid).map((r) => r.nm));
  for (const r of rows) if (r.valid && max > 0) r.ratio = r.nm / max;
  return rows;
}
