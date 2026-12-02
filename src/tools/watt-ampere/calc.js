// W・A・V 換算（単相・直流）。純粋関数。
// 有効電力 W ＝ 電圧 V × 電流 A × 力率。皮相電力 VA ＝ 電圧 V × 電流 A。
// 日本語版・英語版（watts-amps）で共用する。

const pos = (x) => typeof x === "number" && x > 0 && Number.isFinite(x);

function round9(x) {
  return Math.round(x * 1e9) / 1e9;
}

/** 力率の既定値は 1（ヒーター・電球など）。空欄・未指定は 1 とみなす。 */
export function normalizePf(pf) {
  if (pf === "" || pf === undefined || pf === null) return 1;
  return Number(pf);
}

/**
 * 換算。
 *  mode "w2a"：W（有効電力）→ A ＝ W ÷ (V × 力率)
 *  mode "a2w"：A → W ＝ V × A × 力率
 * 戻り値：{ ok, watts, amps, va, kw, kva } ／ 不正入力は { ok:false, error }
 */
export function convert({ mode, volts, value, pf }) {
  const v = Number(volts);
  const x = Number(value);
  const p = normalizePf(pf);
  if (mode !== "w2a" && mode !== "a2w") return { ok: false, error: "mode" };
  if (!pos(v)) return { ok: false, error: "volts" };
  if (value === "" || value === null || value === undefined || !pos(x)) return { ok: false, error: "value" };
  if (!(p > 0 && p <= 1) || !Number.isFinite(p)) return { ok: false, error: "pf" };
  let watts;
  let amps;
  if (mode === "a2w") {
    amps = x;
    watts = v * x * p;
  } else {
    watts = x;
    amps = x / (v * p);
  }
  const va = v * amps;
  return {
    ok: true,
    watts: round9(watts),
    amps: round9(amps),
    va: round9(va),
    kw: round9(watts / 1000),
    kva: round9(va / 1000),
  };
}

/** 表示桁数の目安：小さい値ほど細かく（丸めで 0 に見えないように）。 */
export function displayDigits(x) {
  const a = Math.abs(x);
  if (a >= 100) return 0;
  if (a >= 10) return 1;
  if (a >= 1) return 2;
  return 3;
}
