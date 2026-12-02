// 畳・平方メートル・坪の換算（純粋関数。ブラウザと Node の両方で使う）
//
// 1坪 ＝ 1間×1間（1間＝6尺、1尺＝10/33m）＝ 400/121 m²（約 3.3058 m²）
// 不動産広告の畳数表示：1畳＝1.62 m² 以上（不動産の表示に関する公正競争規約施行規則）。各室の壁心面積 ÷ 畳数 が 1.62 以上であること
// 地域ごとの畳の寸法は、よく使われる目安（短辺 × 長辺、mm）。実際の畳は家ごとに少し違う

export const TSUBO_M2 = 400 / 121;
export const AD_TATAMI_M2 = 1.62;
export const VALUE_MIN = 0.01;
export const VALUE_MAX = 1000000;

// m2 は 1畳の面積（m²）。area は寸法から計算（mm → m）
export const BASES = [
  { key: "ad", label: "不動産広告の基準（1畳＝1.62m²）", short: "不動産表示", m2: AD_TATAMI_M2, size: null },
  { key: "kyoma", label: "京間（本間）", short: "京間", m2: (955 * 1910) / 1e6, size: "955×1910mm" },
  { key: "chukyo", label: "中京間", short: "中京間", m2: (910 * 1820) / 1e6, size: "910×1820mm" },
  { key: "edo", label: "江戸間（関東間・五八間）", short: "江戸間", m2: (880 * 1760) / 1e6, size: "880×1760mm" },
  { key: "danchi", label: "団地間（公団サイズ）", short: "団地間", m2: (850 * 1700) / 1e6, size: "850×1700mm" },
];

export const UNITS = [
  { key: "tatami", label: "畳" },
  { key: "m2", label: "m²（平方メートル）" },
  { key: "tsubo", label: "坪" },
];

export const findBasis = (key) => BASES.find((b) => b.key === key) || null;

const validValue = (x) => typeof x === "number" && Number.isFinite(x) && x >= VALUE_MIN && x <= VALUE_MAX;

export const tatamiToM2 = (n, basisKey) => {
  const b = findBasis(basisKey);
  return b ? n * b.m2 : NaN;
};
export const m2ToTatami = (m2, basisKey) => {
  const b = findBasis(basisKey);
  return b ? m2 / b.m2 : NaN;
};
export const m2ToTsubo = (m2) => (m2 * 121) / 400;
export const tsuboToM2 = (t) => (t * 400) / 121;

// 広告で畳数として書いてよい最大の畳数（1.62m² 以上になる範囲で、小数第1位まで切り捨て）
export function maxAdTatami(areaM2) {
  if (!(areaM2 > 0)) return NaN;
  return Math.floor((areaM2 / AD_TATAMI_M2) * 10 + 1e-9) / 10;
}

// value を unit で入れたときの面積（m²）にそろえる。basis は畳の基準
export function toM2(value, unit, basisKey) {
  if (unit === "tatami") return tatamiToM2(value, basisKey);
  if (unit === "m2") return value;
  if (unit === "tsubo") return tsuboToM2(value);
  return NaN;
}

export function calc({ value, unit, basis } = {}) {
  if (!validValue(value) || !findBasis(basis) || !UNITS.some((u) => u.key === unit)) return { valid: false };
  const m2 = toM2(value, unit, basis);
  return {
    valid: true,
    m2,
    tsubo: m2ToTsubo(m2),
    tatami: m2ToTatami(m2, basis),
    adMax: maxAdTatami(m2),
    byBasis: BASES.map((b) => ({ key: b.key, label: b.label, short: b.short, size: b.size, m2PerTatami: b.m2, tatami: m2 / b.m2 })),
  };
}
