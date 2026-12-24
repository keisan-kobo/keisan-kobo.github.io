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
  { name: "電気ケトル", w: 1400, hours: 0.1 },
  { name: "電子レンジ", w: 1500, hours: 0.1 },
  { name: "炊飯器（3.5合炊きの例）", w: 700, hours: 0.17 },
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

// 早見表（body.html に静的に書いてある）の家電。w が無いものは、年間消費電力量 kwhYear から平均の W を出す
export const QUICK_CAPS = [500, 1000, 2000];
export const QUICK = [
  { name: "冷蔵庫", cond: "年間300kWh。平均 約34W", kwhYear: 300 },
  { name: "電気毛布（敷き）", cond: "強 約32W", w: 32 },
  { name: "電気毛布（掛け敷き）", cond: "強 約55W", w: 55 },
  { name: "ノートパソコン", cond: "60W", w: 60 },
  { name: "LED照明", cond: "10W", w: 10 },
  { name: "ドライヤー", cond: "1,200W", w: 1200 },
  { name: "電子レンジ", cond: "1,500W", w: 1500 },
];
export const quickW = (q) => q.w ?? (q.kwhYear * 1000) / 8760;
/** 早見表の文字：1時間以上は「約23.4時間」、短いものは「約32分」 */
export function hoursText(h) {
  return h >= 1 ? `約${(Math.round(h * 10) / 10).toFixed(1)}時間` : `約${Math.round(h * 60)}分`;
}
export const RICE_WH = 117; // 炊飯器 SR-KT060（3.5合炊き）の炊飯1回の電力量（パナソニックの仕様）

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
    const w = Number(it.w);
    const h = Number(it.hours);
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

// 表示用の切り上げ（浮動小数点の誤差で 30.000000000000004 → 31 にならないよう、先に丸める）
export function ceilWh(wh) {
  return Math.ceil(Math.round(wh * 1e6) / 1e6);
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
