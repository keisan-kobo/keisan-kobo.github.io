// UPS のバックアップ時間の目安（純粋関数）。メーカーのランタイム表が最も正確。

function round6(x) {
  return Math.round(x * 1e6) / 1e6;
}
const pos = (x) => typeof x === "number" && x > 0 && Number.isFinite(x);

/** 定格出力 W = VA × 力率 */
export function ratedWatts(va, powerFactor) {
  if (!pos(va) || !pos(powerFactor) || powerFactor > 1) return NaN;
  return round6(va * powerFactor);
}

/** バッテリー容量 Wh。wh が正ならそれを優先、なければ V × Ah × 個数。 */
export function batteryWh({ wh, volt, ah, count = 1 }) {
  if (pos(wh)) return round6(wh);
  const c = Number.isFinite(count) && count > 0 ? count : 1;
  if (!pos(volt) || !pos(ah)) return NaN;
  return round6(volt * ah * c);
}

/**
 * バックアップ時間（分）の目安。
 * 分 = バッテリー Wh × 使える割合 × 効率 × 劣化 ÷ 負荷 W × 60
 * usable, efficiency, health は 0〜1（health はバッテリーの状態。新品=1）。
 */
export function runtimeMinutes(p) {
  const { batteryWh: wh, loadW, usable = 0.8, efficiency = 0.85, health = 1, ratedW } = p;
  if (!pos(wh) || !pos(loadW)) return { ok: false, reason: "バッテリー容量と負荷（W）を入れてください。" };
  for (const f of [usable, efficiency, health]) {
    if (!(f > 0 && f <= 1)) return { ok: false, reason: "割合は 1〜100% の範囲で入れてください。" };
  }
  const minutes = round6(((wh * usable * efficiency * health) / loadW) * 60);
  const overloaded = pos(ratedW) ? loadW > ratedW : false;
  const loadRatio = pos(ratedW) ? round6(loadW / ratedW) : NaN;
  return { ok: true, minutes, overloaded, loadRatio };
}

/** 目標のバックアップ時間（分）に必要なバッテリー容量 Wh の目安。 */
export function requiredWh({ loadW, minutes, usable = 0.8, efficiency = 0.85, health = 1 }) {
  if (!pos(loadW) || !pos(minutes)) return NaN;
  for (const f of [usable, efficiency, health]) if (!(f > 0 && f <= 1)) return NaN;
  return round6((loadW * (minutes / 60)) / (usable * efficiency * health));
}

/** 分を「X時間Y分」「Z分」「W秒」に整える */
export function formatMinutes(min) {
  if (!Number.isFinite(min) || min < 0) return "—";
  if (Math.round(min * 60) < 60) return `${Math.round(min * 60)}秒`;
  const total = Math.round(min);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return h > 0 ? `${h}時間${m}分` : `${m}分`;
}

// 売り場でよく見る VA の区切り
export const VAS = [550, 750, 1000, 1200, 1500];
/**
 * 機器の合計（W）が、定格の80%に収まる、いちばん小さい VA。無ければ null（すすめる物がない）
 * 力率は機種で違うので、0.6 より大きい値を入れていても 0.6 で見る（足りない物をすすめないため）
 */
export function fitVa(loadW, pf = 0.6) {
  const p = Math.min(pos(pf) ? pf : 0.6, 0.6);
  return VAS.find((x) => x * p * 0.8 >= loadW - 1e-9) ?? null;
}
