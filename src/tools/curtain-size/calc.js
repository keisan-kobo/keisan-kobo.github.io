// カーテンは既製の何cm×何cm（純粋関数。ブラウザと Node の両方で使う）
//   必要な合計の幅 ＝ レールの幅 × ゆとり
//   100cmまで＝幅100を1枚、200cmまで＝幅100を2枚、300cmまで＝幅150を2枚、超えたらオーダー（当サイトの区切り）
//   丈の目標 ＝ 床まで下げる窓は 測った長さ − 1cm、腰窓は 測った長さ ＋ 15〜20cm
// 既製の大きさは、ニトリの「既製カーテン基本サイズ」（2026-12-24 確認）

export const LENGTHS = { 100: [110, 135, 178, 190, 200, 210, 220, 230], 150: [178, 200] };
const EPS = 1e-9;
const between = (v, a, b) => typeof v === "number" && Number.isFinite(v) && v >= a && v <= b;
const r1 = (n) => Math.round(n * 10) / 10;

/** @param {{type:"floor"|"koshi",rail:number,height:number,ease:number}} p */
export function curtain({ type, rail, height, ease }) {
  const NG = (reason) => ({ valid: false, reason });
  if (!between(rail, 30, 600)) return NG("レールの幅を、30〜600cmで入れてください。1.8mなら 180 です。");
  if (!between(height, 30, 400)) return NG("ランナーの下からの長さを、30〜400cmで入れてください。2mなら 200 です。");
  const need = rail * ease;
  const lo = type === "koshi" ? height + 15 : height - 1;
  const hi = type === "koshi" ? height + 20 : height - 1;
  const base = { valid: true, need, lo, hi };
  const [width, panels] = need <= 100 + EPS ? [100, 1] : need <= 200 + EPS ? [100, 2] : need <= 300 + EPS ? [150, 2] : [null, 0];
  if (width === null) return { ...base, width, panels, total: null, fit: null, shorter: null, longer: null };
  const list = LENGTHS[width];
  // 床まで下げる窓は、床とのすき間が 0.5〜2cm なら合うとみなす（1cmくらい、の幅。当サイトの判定）
  const fits = type === "koshi" ? (l) => l >= lo - EPS && l <= hi + EPS : (l) => height - l >= 0.5 - EPS && height - l <= 2 + EPS;
  const fit = list.find(fits) ?? null;
  const mk = (l) => (l === undefined ? null : { len: l, diff: r1(l - height) });
  const mid = type === "koshi" ? lo : height - 0.5;
  return {
    ...base, width, panels, total: width * panels, fit,
    fitDiff: fit === null ? null : r1(fit - height),
    shorter: fit === null ? mk(list.filter((l) => l < mid).at(-1)) : null,
    longer: fit === null ? mk(list.find((l) => l >= mid)) : null,
  };
}
