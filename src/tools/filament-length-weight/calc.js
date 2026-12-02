// フィラメントの長さ⇔重さ換算（純粋関数。ブラウザと Node の両方で使う）
//   重さ(g) = 密度(g/cm³) × 断面積(cm²) × 長さ(cm)、断面積 = π × (直径/2)²

// 素材の密度の目安（g/cm³）。メーカーや色・グレードで変わるため、パッケージや TDS の値があればそちらを入れてもらう。
export const MATERIALS = [
  { key: "PLA", name: "PLA", density: 1.24, note: "Bambu PLA Basic の TDS は 1.24。Polymaker PolyLite PLA は 1.17、Bambu PLA Tough は 1.26。Polymaker の一覧だけでも PLA は 1.17〜1.37 と幅あり（1.37 の製品なら長さは約1割短くなる）" },
  { key: "PETG", name: "PETG", density: 1.27, note: "eSUN PETG・Prusament PETG V0 は 1.27。Polymaker PolyLite PETG は 1.25" },
  { key: "ABS", name: "ABS", density: 1.04, note: "Polymaker PolyLite ABS の TDS は 1.04。eSUN ABS+ は 1.06 など" },
  { key: "ASA", name: "ASA", density: 1.13, note: "Polymaker の ASA は 1.13" },
  { key: "TPU", name: "TPU（柔らかい素材）", density: 1.21, note: "eSUN TPU 64D は 1.21、Polymaker PolyFlex TPU95 は 1.22。軽量タイプ（LW）は 1.1 前後" },
  { key: "PC", name: "PC（ポリカーボネート）", density: 1.19, note: "Polymaker PolyLite PC は 1.19" },
  { key: "PA", name: "ナイロン（PA）", density: 1.12, note: "Polymaker PolyMide CoPA は 1.12。ガラス繊維・炭素繊維入りは製品により 1.0〜1.3 前後と幅が大きい（目安）" },
];

export const DIAMETERS = [1.75, 2.85]; // mm

const empty = (v) => v === undefined || v === null || v === "";
// 数値化。空欄は NaN（= 入力なし）。
const toNum = (v) => (empty(v) ? NaN : Number(v));
const NG = (reason) => ({ valid: false, reason });

/** 断面積（cm²）。直径は mm。直径が 0 以下・空欄なら NaN */
export function crossSectionCm2(diameterMm) {
  const d = toNum(diameterMm);
  if (!(d > 0) || !Number.isFinite(d)) return NaN;
  const rCm = d / 20; // mm → cm にして半径へ
  return Math.PI * rCm * rCm;
}

/** 1m あたりの重さ（g/m）。密度は g/cm³、直径は mm */
export function gramsPerMeter(diameterMm, density) {
  const a = crossSectionCm2(diameterMm);
  const rho = toNum(density);
  if (!(a > 0) || !(rho > 0) || !Number.isFinite(rho)) return NaN;
  return rho * a * 100;
}

function checkSpec(diameterMm, density) {
  const d = toNum(diameterMm);
  const rho = toNum(density);
  if (!(d > 0) || !Number.isFinite(d)) return "直径（mm）を 0 より大きい数で入れてください。";
  if (!(rho > 0) || !Number.isFinite(rho)) return "密度（g/cm³）を 0 より大きい数で入れてください。";
  return null;
}

/** 長さ（m）→ 重さ（g） */
export function weightFromLength(lengthM, diameterMm, density) {
  const bad = checkSpec(diameterMm, density);
  if (bad) return NG(bad);
  const L = toNum(lengthM);
  if (Number.isNaN(L)) return NG("長さを入れてください。");
  if (!(L >= 0) || !Number.isFinite(L)) return NG("長さは 0 以上の数で入れてください。");
  const gpm = gramsPerMeter(diameterMm, density);
  return { valid: true, grams: L * gpm, gramsPerMeter: gpm };
}

/** 重さ（g）→ 長さ（m） */
export function lengthFromWeight(grams, diameterMm, density) {
  const bad = checkSpec(diameterMm, density);
  if (bad) return NG(bad);
  const g = toNum(grams);
  if (Number.isNaN(g)) return NG("重さを入れてください。");
  if (!(g >= 0) || !Number.isFinite(g)) return NG("重さは 0 以上の数で入れてください。");
  const gpm = gramsPerMeter(diameterMm, density);
  return { valid: true, meters: g / gpm, gramsPerMeter: gpm };
}

/**
 * スプール込みの重さ − 空スプールの重さ = フィラメントの残り（g）→ 長さ（m）
 * 空スプールの重さが空欄なら 0 とみなす（スプールなしの重さを測った場合）。
 */
export function remaining(grossG, spoolG, diameterMm, density) {
  const bad = checkSpec(diameterMm, density);
  if (bad) return NG(bad);
  const gross = toNum(grossG);
  const spool = empty(spoolG) ? 0 : Number(spoolG);
  if (Number.isNaN(gross)) return NG("スプール込みの重さを入れてください。");
  if (Number.isNaN(spool) || !(spool >= 0) || !(gross >= 0) || !Number.isFinite(gross) || !Number.isFinite(spool)) {
    return NG("重さは 0 以上の数で入れてください。");
  }
  if (spool > gross) return NG("空スプールの重さが、スプール込みの重さより大きくなっています。入力を確かめてください。");
  const net = gross - spool;
  const gpm = gramsPerMeter(diameterMm, density);
  return { valid: true, netG: net, meters: net / gpm, gramsPerMeter: gpm };
}

// 表示用の丸め（浮動小数点の誤差で 0.1+0.2 のような表示にならないよう、桁を指定して丸める）
export function roundTo(n, digits = 0) {
  if (!Number.isFinite(n)) return NaN;
  const k = 10 ** digits;
  return Math.round(Math.round(n * k * 1e6) / 1e6) / k;
}
