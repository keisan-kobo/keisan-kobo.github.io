// ポータブル電源の必要容量・使用時間の計算（純粋関数。ブラウザと Node の両方で使う）

// 家電の目安（消費電力は製品で大きく違うため、製品の表示で上書きしてもらう前提）
export const PRESETS = [
  { name: "スマートフォンの充電", w: 15, hours: 2 },
  { name: "ノートパソコン", w: 60, hours: 3 },
  { name: "LED照明（ランタン・電球）", w: 10, hours: 5 },
  { name: "扇風機（弱。強は50W前後）", w: 30, hours: 8 },
  { name: "電気毛布（中〜強）", w: 55, hours: 8 },
  { name: "冷蔵庫（平均の消費電力）", w: 35, hours: 24 },
  { name: "テレビ（32型前後）", w: 60, hours: 3 },
  { name: "Wi-Fiルーター", w: 10, hours: 24 },
  { name: "電気ケトル", w: 1200, hours: 0.1 },
  { name: "電子レンジ", w: 1300, hours: 0.1 },
  { name: "炊飯器（炊飯中）", w: 350, hours: 0.75 },
  { name: "ドライヤー", w: 1200, hours: 0.15 },
];

/**
 * 必要な容量を計算する。
 * @param {{w:number, hours:number, count:number}[]} items 家電ごとの消費電力W・1日の使用時間h・台数（空なら1）
 * @param {number} efficiency 取り出せる割合（0〜1。AC出力の変換ロスなど。目安0.8）
 * @param {number} days 何日分か
 * @returns {{loadWh:number, requiredWh:number, peakW:number, valid:boolean}}
 *   loadWh = 家電が使う電力量の合計（Wh）
 *   requiredWh = loadWh ÷ efficiency（電源の表示容量としてこれ以上ほしい）
 *   peakW = 全部を同時に使ったときの消費電力の合計（定格出力の目安）
 */
export function requiredCapacity(items, efficiency = 0.8, days = 1) {
  if (!(efficiency > 0 && efficiency <= 1) || !(days > 0)) return { loadWh: NaN, requiredWh: NaN, peakW: NaN, valid: false };
  let loadWh = 0;
  let peakW = 0;
  let any = false;
  for (const it of items) {
    const w = Number(it.w);
    const h = Number(it.hours);
    const c = it.count === undefined || it.count === "" ? 1 : Number(it.count);
    if (!(w >= 0) || !(h >= 0) || !(c >= 0)) continue; // 空欄・不正値の行は飛ばす
    loadWh += w * h * c;
    peakW += w * c;
    any = true;
  }
  if (!any) return { loadWh: 0, requiredWh: 0, peakW: 0, valid: false };
  loadWh *= days;
  return { loadWh, requiredWh: loadWh / efficiency, peakW, valid: true };
}

/**
 * 容量 capacityWh の電源で、消費電力 w の家電を何時間使えるか。
 * 時間 = 容量 × efficiency ÷ 消費電力
 */
export function runtimeHours(capacityWh, w, efficiency = 0.8) {
  if (!(capacityWh > 0) || !(w > 0) || !(efficiency > 0 && efficiency <= 1)) return NaN;
  return (capacityWh * efficiency) / w;
}

// 容量の目安クラス（市販品のよくある区切り。表示用）
export function sizeClass(requiredWh) {
  if (!(requiredWh > 0)) return "";
  if (requiredWh <= 300) return "300Wh クラス以下（小型）";
  if (requiredWh <= 500) return "500Wh クラス（中型）";
  if (requiredWh <= 700) return "500〜700Wh クラス（中型）";
  if (requiredWh <= 1100) return "1,000Wh クラス";
  if (requiredWh <= 2200) return "2,000Wh クラス（大型）";
  return "2,000Wh を超える（大型機＋増設バッテリー、または複数台）";
}

// 表示用の切り上げ（浮動小数点の誤差で 30.000000000000004 → 31 にならないよう、先に丸める）
export function ceilWh(wh) {
  return Math.ceil(Math.round(wh * 1e6) / 1e6);
}
