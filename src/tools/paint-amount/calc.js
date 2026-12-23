// ペンキ・塗料の必要量（純粋関数）。面積 m²、量 L。
// 英語版（paint-calculator）でも共用する（ガロン・平方フィートへの換算は英語側）。

export const CAN_SIZES = [0.7, 1.6, 5, 10]; // 缶の容量（L）の例（アサヒペン公式で確認できたサイズ）。実際は購入予定の缶の表示を使う
export const DEFAULT_COVERAGE = 7; // m²/L（1回塗り）。メーカー表示の下側の値の目安
export const DEFAULT_LOSS_PCT = 10; // %（ロス・塗りムラ・容器に残る分の上乗せ。目安）

const pos = (x) => typeof x === "number" && x > 0 && Number.isFinite(x);

function round9(x) {
  return Math.round(x * 1e9) / 1e9;
}

/** 浮動小数の誤差で 3.0000000001 が 4 缶にならないよう、切り上げ前に丸める。 */
export function ceilSafe(x) {
  return Math.ceil(round9(x) - 1e-9);
}

/** 壁の面積 m² ＝ 幅 × 高さ − 窓・ドアなど塗らない面積。幅は壁の長さの合計。 */
export function wallArea({ width, height, deduct }) {
  const w = Number(width);
  const h = Number(height);
  const d = deduct === "" || deduct === undefined || deduct === null ? 0 : Number(deduct);
  if (!pos(w) || !pos(h) || !(d >= 0) || !Number.isFinite(d)) return NaN;
  const a = round9(w * h - d);
  return a > 0 ? a : NaN;
}

/**
 * 必要量。
 *  netL   ＝ 面積 × 塗り回数 ÷ 塗布面積（m²/L、1回塗り）
 *  totalL ＝ netL × (1 + ロス%)
 * canL があれば缶数（切り上げ）と余りも返す。
 */
export function paintAmount({ areaM2, coats, coverage, lossPct, canL }) {
  const a = Number(areaM2);
  const n = Number(coats);
  const cov = Number(coverage);
  const loss = lossPct === "" || lossPct === undefined || lossPct === null ? 0 : Number(lossPct);
  if (!pos(a) || !pos(n) || !pos(cov) || !(loss >= 0) || !Number.isFinite(loss)) return { ok: false };
  const netL = round9((a * n) / cov);
  const totalL = round9(netL * (1 + loss / 100));
  const out = { ok: true, netL, totalL };
  if (pos(Number(canL))) {
    const c = Number(canL);
    out.cans = ceilSafe(totalL / c);
    out.buyL = round9(out.cans * c);
    out.leftL = round9(out.buyL - totalL);
  }
  return out;
}

/** 缶サイズ別の必要缶数の一覧（同じサイズの缶だけで買う場合）。 */
export function cansTable(totalL, sizes = CAN_SIZES) {
  if (!pos(totalL)) return [];
  return sizes.map((s) => {
    const cans = ceilSafe(totalL / s);
    return { size: s, cans, buyL: round9(cans * s), leftL: round9(cans * s - totalL) };
  });
}

/** 缶の表示（「1.6L で 11〜15㎡」など）から 1L あたり m² を出す。 */
export function coverageFromLabel({ areaM2, canL }) {
  const a = Number(areaM2);
  const c = Number(canL);
  if (!pos(a) || !pos(c)) return NaN;
  return round9(a / c);
}

/** 探す缶：1缶で足りる、いちばん小さい缶。足りないときは、いちばん大きい缶（enough: false） */
export function nearCan(totalL) {
  const can = CAN_SIZES.find((x) => x >= totalL - 1e-9);
  return { can: can ?? CAN_SIZES.at(-1), enough: can !== undefined };
}
