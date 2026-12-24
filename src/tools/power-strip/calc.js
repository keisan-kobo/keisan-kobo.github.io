// 延長コード・電源タップの合計 W チェック（純粋関数）

// 代表的な家電の消費電力の目安（機種で大きく違う。表示の値に書き換えること）
export const PRESETS = [
  { name: "ヘアドライヤー（強）", w: 1200 },
  { name: "電気ストーブ", w: 1000 },
  { name: "セラミックヒーター（強）", w: 1200 },
  { name: "電子レンジ", w: 1500 },
  { name: "電気ケトル", w: 1400 },
  { name: "ホットプレート", w: 1300 },
  { name: "炊飯器（炊飯中）", w: 1200 },
  { name: "こたつ", w: 500 },
  { name: "加湿器（ヒーター式）", w: 300 },
  { name: "テレビ", w: 150 },
  { name: "ノートパソコン", w: 65 },
  { name: "スマホ充電器", w: 15 },
];

// タップの定格電流（A）の選択肢と、家庭の電圧
export const AMPS = [15, 12, 10, 7];
export const VOLTS = 100;

const pos = (x) => typeof x === "number" && x > 0 && Number.isFinite(x);

function round6(x) {
  return Math.round(x * 1e6) / 1e6;
}

/** 合計 W。items: {w, count}[]。不正な行は除外して invalid に数える。big は 1000W 以上の機器の行数。 */
export function totalWatts(items) {
  let total = 0;
  let invalid = 0;
  let big = 0;
  for (const it of items) {
    const w = Number(it.w);
    const c = it.count === "" || it.count === undefined || it.count === null ? 1 : Number(it.count);
    if (it.w === "" || !(w >= 0) || !(c >= 0) || !Number.isFinite(w) || !Number.isFinite(c)) {
      invalid++;
      continue;
    }
    total += w * c;
    if (w >= 1000 && c > 0) big++;
  }
  return { total: round6(total), invalid, big };
}

/** タップの上限 W。表示の W と 定格A × 100V の小さいほう。表示の W がなければ 定格A × 100V。 */
export function capacityW({ amps, labelW }) {
  if (pos(labelW)) return round6(pos(amps) ? Math.min(labelW, amps * VOLTS) : labelW);
  if (!pos(amps)) return NaN;
  return round6(amps * VOLTS);
}

/**
 * 判定。ratio = 合計 ÷ 上限。
 * over：上限超え / caution：80% 以上 / ok：80% 未満
 */
export function judge(total, cap) {
  if (!(total >= 0) || !pos(cap)) return { level: "none", ratio: NaN };
  const ratio = round6(total / cap);
  const level = ratio > 1 ? "over" : ratio >= 0.8 ? "caution" : "ok";
  return { level, ratio, marginW: round6(cap - total) };
}
