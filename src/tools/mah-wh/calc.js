// mAh と Wh の換算、機内持ち込みの区分（純粋関数。ブラウザと Node の両方で使う）

// リチウムイオン電池の公称電圧（V）。モバイルバッテリーの表示容量（mAh）はこの電圧基準が一般的
export const DEFAULT_VOLTAGE = 3.7;

/** Wh = mAh × V ÷ 1000 */
export function mahToWh(mah, volt = DEFAULT_VOLTAGE) {
  if (!(mah >= 0) || !(volt > 0)) return NaN;
  return (mah * volt) / 1000;
}

/** mAh = Wh × 1000 ÷ V */
export function whToMah(wh, volt = DEFAULT_VOLTAGE) {
  if (!(wh >= 0) || !(volt > 0)) return NaN;
  return (wh * 1000) / volt;
}

/**
 * 機内持ち込みの区分（Wh から）。境界の 100 ちょうど・160 ちょうどは「以下」側。
 * "ok100"  : 100Wh 以下
 * "ok160"  : 100Wh 超〜160Wh 以下
 * "over160": 160Wh 超（持ち込み禁止）
 * ""       : 入力が不正
 */
export function flightCategory(wh) {
  if (!(wh >= 0) || !Number.isFinite(wh)) return "";
  if (wh <= 100) return "ok100";
  if (wh <= 160) return "ok160";
  return "over160";
}

export const CATEGORY_LABEL = {
  ok100: "100Wh 以下",
  ok160: "100Wh 超〜160Wh 以下",
  over160: "160Wh 超",
};

// 早見表の容量（mAh）
export const QUICK_MAH = [5000, 10000, 20000, 26800, 27000, 40000, 50000];
