// 停電・車中泊の備え：必要な電力量と、手持ちの容量で何日もつかの計算（純粋関数。ブラウザと Node の両方で使う）

// 家電の目安（消費電力・使う時間は製品や使い方で大きく違うため、手持ちの表示で上書きしてもらう前提）
export const PRESETS = [
  { name: "スマートフォンの充電", w: 15, hours: 2 },
  { name: "LED照明（ランタン・電球）", w: 10, hours: 5 },
  { name: "冷蔵庫（平均の消費電力）", w: 35, hours: 24 },
  { name: "電気毛布（中〜強）", w: 55, hours: 8 },
  { name: "扇風機（弱。強は50W前後）", w: 30, hours: 8 },
  { name: "ラジオ（AC電源の機種の目安）", w: 5, hours: 5 },
  { name: "Wi-Fiルーター", w: 10, hours: 24 },
  { name: "ノートパソコン", w: 60, hours: 3 },
  { name: "電気ケトル（少しだけ湯を沸かす）", w: 1400, hours: 0.1 },
];

const toNum = (v) => (v === undefined || v === null || v === "" ? NaN : Number(v));

/**
 * 必要な電力量を計算する。
 * @param {{w:number, hours:number, count:number}[]} items 家電ごとの消費電力W・1日の使用時間h・台数（空なら1）
 * @param {number} days 停電日数・車中泊の泊数
 * @param {number} efficiency 取り出せる割合（0〜1。目安0.8）
 * @returns {{dailyWh:number, totalWh:number, requiredWh:number, peakW:number, valid:boolean}}
 *   dailyWh = 1日に使う電力量の合計（Wh）
 *   totalWh = dailyWh × days
 *   requiredWh = totalWh ÷ efficiency（電源の表示容量としてこれ以上ほしい）
 *   peakW = 全部を同時に使ったときの消費電力の合計
 */
export function needEnergy(items, days = 1, efficiency = 0.8) {
  const bad = { dailyWh: NaN, totalWh: NaN, requiredWh: NaN, peakW: NaN, valid: false };
  if (!(days > 0) || !(efficiency > 0 && efficiency <= 1)) return bad;
  let dailyWh = 0;
  let peakW = 0;
  for (const it of items) {
    const w = toNum(it.w);
    const h = toNum(it.hours);
    const c = it.count === undefined || it.count === null || it.count === "" ? 1 : Number(it.count);
    if (!(w >= 0) || !(h >= 0) || !(c >= 0)) continue; // 空欄・負・不正値の行は飛ばす
    dailyWh += w * h * c;
    peakW += w * c;
  }
  if (!(dailyWh > 0)) return { dailyWh: 0, totalWh: 0, requiredWh: 0, peakW, valid: false };
  const totalWh = dailyWh * days;
  return { dailyWh, totalWh, requiredWh: totalWh / efficiency, peakW, valid: true };
}

/**
 * 手持ちの容量で何日もつか。ソーラーで毎日 solarDailyWh（電源に入る分）を足せる場合も計算する。
 *   1日に電源から減る量 ＝ dailyWh ÷ efficiency − solarDailyWh
 *   日数 ＝ 容量 ÷ その量（減らない・増えるなら「もつ」＝ sustainable）
 * @param {number} capacityWh 満充電の容量
 * @param {number} dailyWh 1日に使う電力量
 * @param {number} efficiency 取り出せる割合
 * @param {number|string} solarDailyWh ソーラーで1日に電源へ入る量（空欄・未指定は0。負は不正）
 */
export function daysLasting(capacityWh, dailyWh, efficiency = 0.8, solarDailyWh = 0) {
  const bad = { ok: false, days: NaN, sustainable: false, netDailyWh: NaN };
  const cap = toNum(capacityWh);
  const solar = solarDailyWh === undefined || solarDailyWh === null || solarDailyWh === "" || Number.isNaN(solarDailyWh) ? 0 : Number(solarDailyWh);
  if (!(cap > 0) || !(dailyWh > 0) || !(efficiency > 0 && efficiency <= 1) || !(solar >= 0) || !Number.isFinite(solar)) return bad;
  const net = round6(dailyWh / efficiency - solar);
  if (net <= 0) return { ok: true, days: Infinity, sustainable: true, netDailyWh: net };
  return { ok: true, days: cap / net, sustainable: false, netDailyWh: net };
}

/**
 * targetDays 日もたせるのに、1日あたりソーラーで電源へ補いたい量（Wh/日）。0 なら補わなくてよい。
 *   補う量 ＝ max(0, dailyWh ÷ efficiency − 容量 ÷ 日数)
 */
export function solarNeededPerDay(capacityWh, dailyWh, efficiency, targetDays) {
  const cap = toNum(capacityWh);
  if (!(cap > 0) || !(dailyWh > 0) || !(efficiency > 0 && efficiency <= 1) || !(targetDays > 0)) return NaN;
  return Math.max(0, round6(dailyWh / efficiency - cap / targetDays));
}

const round6 = (x) => Math.round(x * 1e6) / 1e6;

// 表示用の切り上げ（浮動小数点の誤差で 30.000000000000004 → 31 にならないよう、先に丸める）
export function ceilWh(wh) {
  return Math.ceil(round6(wh));
}

// 冷蔵庫は、使う電力量は平均のWで、定格出力は動き出すときの分を見て数える
export const FRIDGE_AVG_W = 35; // プリセットの平均の消費電力
export const FRIDGE_MIN_W = 150; // NITE の目安の下の値。これより小さい W は、平均の値を入れたとみなす
export const FRIDGE_RATED_W = 500; // NITE の目安 150〜500W の上の値
/**
 * 全部を同時に使うときに要る、定格出力の合計（W）。
 * 名前に「冷蔵庫」があり、W が150W未満（平均の値とみなす）の行は 500W で数える。150W以上なら、書いた値を使う。
 * @returns {{ratedW:number, fridge:""|"avg"|"own"}}
 */
export function ratedOutput(items) {
  let ratedW = 0;
  let fridge = "";
  for (const it of items) {
    const w = toNum(it.w);
    const h = toNum(it.hours);
    const c = it.count === undefined || it.count === null || it.count === "" ? 1 : Number(it.count);
    if (!(w >= 0) || !(h >= 0) || !(c >= 0)) continue;
    let one = w;
    if (c > 0 && w > 0 && String(it.name ?? "").includes("冷蔵庫")) {
      if (w < FRIDGE_MIN_W) {
        one = FRIDGE_RATED_W;
        fridge = "avg";
      } else if (!fridge) fridge = "own";
    }
    ratedW += one * c;
  }
  return { ratedW, fridge };
}

/** 定格出力の下に出す、冷蔵庫の注記（無ければ空） */
export function fridgeNote(fridge) {
  if (!fridge) return "";
  const head = fridge === "avg"
    ? "冷蔵庫は、使う電力量は入れたW（150W未満なので平均の値とみなします）、定格出力は500Wで計算しています。"
    : "冷蔵庫の行は、入れたWのまま定格出力に足しています。";
  return head + "NITEの目安では冷蔵庫は150〜500Wで、起動時はさらに大きくなることがあります。お使いの冷蔵庫と電源の説明書で確かめ、停電の前に試してください。";
}

// 容量の目安クラス（表示用）。必要な量より小さいクラスを答えないよう、1,000・2,000Wh クラスの上の境目は
// 近ごろの機種の表示の容量に多い 1,024・2,048Wh にする（near.js の POWER も同じ値）
export function sizeClass(wh) {
  const requiredWh = Math.round(wh * 1e6) / 1e6; // 計算の誤差で境目を越えないように
  if (!(requiredWh > 0)) return "";
  if (requiredWh <= 300) return "300Wh クラス以下（小型）";
  if (requiredWh <= 500) return "500Wh クラス（中型）";
  if (requiredWh <= 700) return "500〜700Wh クラス（中型）";
  if (requiredWh <= 1024) return "1,000Wh クラス";
  if (requiredWh <= 2048) return "2,000Wh クラス（大型）";
  return "2,000Wh を超える（大型機＋増設バッテリー、または複数台）";
}

/** 「容量の目安」の文字：クラスの名前だけでは足りない機種があるので、要る容量を添える */
export function sizeText(wh) {
  const c = sizeClass(wh);
  if (!c) return "";
  const n = ceilWh(wh).toLocaleString("ja-JP");
  return c + (wh > 2048 ? `（合わせて ${n}Wh 以上）` : `（表示の容量が ${n}Wh 以上の機種）`);
}

/** W か時間のどちらかだけが空欄の行の数（計算に入らないので、画面で断る） */
export const halfBlank = (items) => items.filter((it) => Number.isNaN(it.w) !== Number.isNaN(it.hours)).length;
