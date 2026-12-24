// 賃貸の原状回復、借主の負担の目安（純粋関数。ブラウザと Node の両方で使う）
// 国土交通省「原状回復をめぐるトラブルとガイドライン（再改訂版）」の考え方：
//   負担割合 ＝ 1 − 経過年数 ÷ 耐用年数（耐用年数で残存価値1円になる直線）。最低1円

// life: 耐用年数（年）。"building" は建物の耐用年数、null は経過年数を考えないもの
export const PARTS = {
  cloth: { name: "クロス（壁紙）", life: 6 },
  carpet: { name: "カーペット", life: 6 },
  cushion: { name: "クッションフロア", life: 6 },
  floorAll: { name: "フローリング（全面の張替え）", life: "building" },
  noAge: { name: "経過年数を考えないもの", life: null },
};

// 建物の耐用年数（国土交通省の参考資料 令和5年3月、4ページの表）
export const STRUCTURES = {
  wood: { name: "木造", life: 22 },
  mortar: { name: "木骨モルタル造", life: 20 },
  rc: { name: "鉄筋コンクリート造（RC・SRC）", life: 47 },
  brick: { name: "れんが・石・ブロック造", life: 38 },
  steel34: { name: "金属造（骨格材の厚さ 4mm超）", life: 34 },
  steel27: { name: "金属造（骨格材の厚さ 3mm超〜4mm）", life: 27 },
  steel19: { name: "金属造（骨格材の厚さ 3mm以下）", life: 19 },
};

const NG = (reason) => ({ valid: false, reason });
const empty = (v) => v === undefined || v === null || v === "";
const toNum = (v, dflt = NaN) => (empty(v) ? dflt : Number(v));

// 浮動小数点の誤差を吸収してから四捨五入する
export function roundTo(n, digits = 0) {
  if (!Number.isFinite(n)) return NaN;
  const k = 10 ** digits;
  return Math.round(Math.round(n * k * 1e6) / 1e6) / k;
}

/**
 * @param {object} p
 * @param {keyof PARTS} p.part
 * @param {number} [p.years]  経過年数の「年」。クロスなどは入居年数、フローリング全面は築年数
 * @param {number} [p.months] 経過年数の「か月」（0〜11、空欄=0）
 * @param {number} [p.before] 入居したときに、すでに経っていた年数（クロスなどだけ。空欄=0）
 * @param {keyof STRUCTURES} [p.structure] フローリング全面のときだけ使う
 * @param {number} p.area   張替え・補修の量（㎡。畳・襖は枚）
 * @param {number} p.price  単価（円）
 */
export function restoration(p = {}) {
  const part = PARTS[p.part];
  if (!part) return NG("傷めた場所を選んでください。");
  const area = toNum(p.area);
  const price = toNum(p.price);
  if (!(area > 0 && area <= 1000)) return NG("張替え・補修の量を、0 より大きく 1,000 以下の数で入れてください。");
  if (!(price > 0 && price <= 1000000)) return NG("工事の単価を、0 より大きく 100万円以下の数で入れてください。");
  const total = area * price;

  if (part.life === null) {
    const burden = roundTo(total);
    return { valid: true, total: burden, ageUsed: false, lifeYears: null, elapsedMonths: null, ratio: 1, burden, owner: 0, expired: false };
  }

  const years = toNum(p.years);
  const months = toNum(p.months, 0);
  const before = part.life === "building" ? 0 : toNum(p.before, 0);
  const label = part.life === "building" ? "築年数" : "入居年数";
  if (!(Number.isInteger(years) && years >= 0 && years <= 100)) return NG(`${label}の「年」を 0〜100 の整数で入れてください。`);
  if (!(Number.isInteger(months) && months >= 0 && months <= 11)) return NG(`${label}の「か月」を 0〜11 の整数で入れてください。`);
  if (!(Number.isInteger(before) && before >= 0 && before <= 100)) return NG("入居したときに経っていた年数を 0〜100 の整数で入れてください。");
  let lifeYears = part.life;
  if (lifeYears === "building") {
    const s = STRUCTURES[p.structure];
    if (!s) return NG("建物の構造を選んでください。");
    lifeYears = s.life;
  }

  const lifeMonths = lifeYears * 12;
  const elapsedMonths = (years + before) * 12 + months;
  const left = Math.max(0, lifeMonths - elapsedMonths);
  const totalYen = roundTo(total);
  // 割合は丸めずに掛ける（国の計算例 24,000円×1/3＝8,000円 と同じ）。最低1円
  const burden = Math.max(1, roundTo((total * left) / lifeMonths));
  return {
    valid: true,
    total: totalYen,
    ageUsed: true,
    lifeYears,
    elapsedMonths,
    ratio: left / lifeMonths,
    burden,
    owner: Math.max(0, totalYen - burden),
    expired: left === 0,
  };
}
