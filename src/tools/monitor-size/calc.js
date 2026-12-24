// モニターのインチ⇔cm、画面の幅・高さ、画素密度（ppi）の計算（純粋関数）
//
// 1インチ ＝ 2.54 cm（正確）
// 対角 d、アスペクト比 a:b のとき  幅 ＝ d × a / √(a²＋b²)、高さ ＝ d × b / √(a²＋b²)
// 画素密度(ppi) ＝ √(横画素² ＋ 縦画素²) ÷ 対角(インチ)

export const CM_PER_INCH = 2.54;
export const DIAG_MIN_INCH = 5;
export const DIAG_MAX_INCH = 150;
export const MIN_VIEW_DISTANCE_CM = 40; // 厚労省ガイドラインの解説：視距離はおおむね 40cm 以上

export const ASPECTS = [
  { key: "16:9", label: "16:9（一般的なワイド）", a: 16, b: 9 },
  { key: "16:10", label: "16:10", a: 16, b: 10 },
  { key: "21:9", label: "21:9（ウルトラワイド）", a: 21, b: 9 },
  { key: "32:9", label: "32:9（スーパーウルトラワイド）", a: 32, b: 9 },
  { key: "4:3", label: "4:3", a: 4, b: 3 },
];

function round6(x) {
  return Math.round(x * 1e6) / 1e6;
}

export const inchToCm = (inch) => (Number.isFinite(inch) ? round6(inch * CM_PER_INCH) : NaN);
export const cmToInch = (cm) => (Number.isFinite(cm) ? round6(cm / CM_PER_INCH) : NaN);

/** 画面のサイズ。diagInch は対角（インチ）、a:b は比率。範囲外は valid:false。 */
export function screenSize(diagInch, a, b) {
  const ok = Number.isFinite(diagInch) && diagInch >= DIAG_MIN_INCH && diagInch <= DIAG_MAX_INCH && a > 0 && b > 0;
  if (!ok) return { valid: false, widthCm: NaN, heightCm: NaN, diagCm: NaN, areaCm2: NaN };
  const k = Math.sqrt(a * a + b * b);
  const widthCm = round6(((diagInch * a) / k) * CM_PER_INCH);
  const heightCm = round6(((diagInch * b) / k) * CM_PER_INCH);
  return { valid: true, widthCm, heightCm, diagCm: inchToCm(diagInch), areaCm2: round6(widthCm * heightCm) };
}

/** 画素密度（ppi）とドットピッチ（mm）。解像度は正の整数を想定。 */
export function pixelDensity(resW, resH, diagInch) {
  const ok = resW >= 1 && resH >= 1 && Number.isFinite(resW) && Number.isFinite(resH) && Number.isFinite(diagInch) && diagInch > 0;
  if (!ok) return { valid: false, ppi: NaN, pitchMm: NaN };
  const ppi = round6(Math.sqrt(resW * resW + resH * resH) / diagInch);
  return { valid: true, ppi, pitchMm: round6(25.4 / ppi) };
}

/** 解像度の比率（既約分数）。例：1920×1080 → 16:9 */
export function ratioOfResolution(resW, resH) {
  if (!(resW >= 1) || !(resH >= 1) || !Number.isInteger(resW) || !Number.isInteger(resH)) return null;
  const g = (x, y) => (y === 0 ? x : g(y, x % y));
  const d = g(resW, resH);
  return { a: resW / d, b: resH / d };
}

/** 幅(cm) から対角(インチ)を求める（比率 a:b）。 */
export function diagFromWidthCm(widthCm, a, b) {
  if (!(widthCm > 0) || !(a > 0) || !(b > 0)) return NaN;
  return round6((widthCm / CM_PER_INCH) * (Math.sqrt(a * a + b * b) / a));
}

// 売り場にある、比率ごとの大きさ（インチ）。無い組み合わせは、買う物の1行に出さない（当サイトの区切り）
const SOLD = [
  { a: 16, b: 9, word: "", sizes: [22, 24, 27, 28, 32, 40, 42, 43] },
  { a: 16, b: 10, word: "", sizes: [24] },
  { a: 21, b: 9, word: "ウルトラワイド ", sizes: [29, 34, 38, 40, 45] },
  { a: 32, b: 9, word: "スーパーウルトラワイド ", sizes: [49] },
];
/** @returns {{word:string, inch:number}|null} */
export function soldMonitor(diagInch, a, b) {
  const inch = Math.round(diagInch * 10) / 10;
  // 解像度から出した比率（3440:1440 など）は、21:9 とわずかに違うので、3%までは同じとみなす
  const x = SOLD.find((s) => Math.abs(a / b / (s.a / s.b) - 1) <= 0.03);
  return x && x.sizes.includes(inch) ? { word: x.word, inch } : null;
}
