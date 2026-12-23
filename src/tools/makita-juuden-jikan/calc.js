// マキタ18Vの充電時間（純粋関数。ブラウザと Node の両方で使う）
//   合計（分）＝ Σ（電池の1本の時間 × 本数）。1口の充電器で1本ずつ順に充電し、差しかえの時間は入れない
// 1本の時間はフル充電。マキタ公式の「充電時間一覧表」（2026-12-24 確認）

export const BATTERIES = ["BL1820B", "BL1830B", "BL1850B", "BL1860B"];
export const CHARGERS = ["DC18RF", "DC18RC", "DC18SD"];
export const FULL = {
  DC18RF: { BL1820B: 24, BL1830B: 22, BL1850B: 40, BL1860B: 40 },
  DC18RC: { BL1820B: 24, BL1830B: 22, BL1850B: 45, BL1860B: 55 },
  DC18SD: { BL1820B: 45, BL1830B: 60, BL1850B: 110, BL1860B: 130 },
};
// 実用充電（約80%）。DC18RF だけ。BL1850B は公式の表に記載がない。本数の計算には使わない
export const QUICK_RF = { BL1820B: 15, BL1830B: 17, BL1850B: null, BL1860B: 27 };
// 説明書にある最長の時間（DC18RF・DC18RC で同じ）
export const LONGEST = { BL1820B: 40, BL1830B: 60, BL1850B: 90, BL1860B: 110 };
export const MAX_COUNT = 99;

/** @param {Record<string, number>} counts 電池ごとの本数。空欄は 0 で渡す */
export function juuden(counts) {
  let n = 0;
  for (const b of BATTERIES) {
    const c = counts[b] ?? 0;
    if (!Number.isInteger(c) || c < 0 || c > MAX_COUNT) return { valid: false, reason: `本数は、0〜${MAX_COUNT}の整数で入れてください。` };
    n += c;
  }
  if (n === 0) return { valid: false, reason: "充電する電池の本数を、1本以上入れてください。" };
  const total = {};
  for (const ch of CHARGERS) total[ch] = BATTERIES.reduce((s, b) => s + FULL[ch][b] * (counts[b] ?? 0), 0);
  return { valid: true, n, total };
}

export function hm(min) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? `約${h.toLocaleString("ja-JP")}時間${m ? m + "分" : ""}` : `約${m}分`;
}
