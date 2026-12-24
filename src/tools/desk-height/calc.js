// 身長から机・椅子の高さを求める（純粋関数。ブラウザと Node の両方で使う）
//
// 考え方（日本オフィス家具協会 JOIFA の解説）：
//   机の高さ ＝ 差尺 ＋ 下腿高
//   下腿高 ＝ 約 1/4 × 身長（椅子の座面の高さの基準）
//   差尺 ＝ 1/3 × 座高（読書・長時間作業）／ 1/3 × 座高 − 20〜30mm（筆記の能率を重視するとき）
// 座高は、身長に対する比を JOIFA が載せている 2009年の平均値（男 907/1711、女 842/1579）から計算した約 0.53 で推定する。
// 「身長 × 0.55 を机の高さにする」式は根拠が確認できなかったので使わない。

export const SITTING_RATIO = 0.53; // 座高 ÷ 身長（JOIFA の 2009年平均：男 0.530、女 0.533）
export const LEG_RATIO = 0.25; // 下腿高 ÷ 身長（JOIFA：約 1/4）
export const WRITING_CUT_CM = [2, 3]; // 筆記重視のとき差尺から引く量（cm）

// 厚生労働省「情報機器作業における労働衛生管理のためのガイドライン」解説の数値（cm）
export const MHLW = {
  seat: { min: 37, max: 43 }, // 椅子の座面の高さの調整範囲（座って、クッションが2〜3cm 圧縮された状態）
  deskFixed: { min: 65, max: 70 }, // 高さ調整できない机
  deskAdjustable: { min: 60, max: 72 }, // 高さ調整できる机の調整範囲
  viewDistanceMin: 40, // 視距離の下限（cm）
};
export const OFFICE_DESK_CM = 72; // JOIFA が推奨する事務机の高さ（720mm）

export const PURPOSES = {
  long: { label: "パソコン・読書・長時間の作業", cut: [0, 0] },
  writing: { label: "筆記を中心にした作業", cut: WRITING_CUT_CM },
};

const ok = (x, lo, hi) => typeof x === "number" ? x >= lo && x <= hi : false;
const toNum = (x) => (x === undefined || x === null || x === "" ? NaN : Number(x));
const round6 = (x) => Math.round(x * 1e6) / 1e6;

/** 身長（cm）の受け付ける範囲 */
export function validHeight(h) {
  return ok(toNum(h), 100, 230);
}

/** 座高（cm）。実測があればそれを、なければ 身長 × 0.53。実測が身長に対して不自然（身長の 40〜70% の外）なら NaN。 */
export function sittingHeight(height, measured) {
  const h = toNum(height);
  if (!validHeight(h)) return { value: NaN, estimated: false };
  const m = toNum(measured);
  if (Number.isNaN(m)) return { value: round6(h * SITTING_RATIO), estimated: true };
  return ok(m, h * 0.4, h * 0.7) ? { value: round6(m), estimated: false } : { value: NaN, estimated: false };
}

/** 下腿高（cm）。実測があればそれを、なければ 身長 × 0.25。実測が身長の 15〜35% の外なら NaN。 */
export function lowerLegHeight(height, measured) {
  const h = toNum(height);
  if (!validHeight(h)) return { value: NaN, estimated: false };
  const m = toNum(measured);
  if (Number.isNaN(m)) return { value: round6(h * LEG_RATIO), estimated: true };
  return ok(m, h * 0.15, h * 0.35) ? { value: round6(m), estimated: false } : { value: NaN, estimated: false };
}

/** 差尺の範囲（cm）。{min,max}。座高が不正なら NaN。 */
export function sashaku(sitting, purpose = "long") {
  const p = PURPOSES[purpose];
  if (!p || !(sitting > 0)) return { min: NaN, max: NaN };
  const base = sitting / 3;
  return { min: round6(base - p.cut[1]), max: round6(base - p.cut[0]) };
}

/**
 * 座って使う机・椅子の高さ。
 * @param {{height:number|string, sitting?:number|string, lowerLeg?:number|string, shoe?:number|string, purpose?:string, deskHeight?:number|string}} o
 *   shoe = 靴底の厚み（cm。空・0 なら裸足・靴下）。下腿高に足す。
 *   deskHeight = 今ある（または買う予定の）机の高さ（cm）。入っていれば、その机に合う座面の高さとフットレストの高さを出す。
 */
export function deskPlan(o) {
  const bad = { valid: false };
  const sit = sittingHeight(o.height, o.sitting);
  const leg = lowerLegHeight(o.height, o.lowerLeg);
  if (!Number.isFinite(sit.value) || !Number.isFinite(leg.value)) return bad;
  const shoeRaw = toNum(o.shoe);
  const shoe = Number.isNaN(shoeRaw) ? 0 : shoeRaw;
  if (!(shoe >= 0 && shoe <= 10)) return bad;
  const purpose = o.purpose || "long";
  const diff = sashaku(sit.value, purpose);
  if (!Number.isFinite(diff.min)) return bad;
  const seat = round6(leg.value + shoe);
  const res = {
    valid: true,
    sitting: sit.value,
    sittingEstimated: sit.estimated,
    lowerLeg: leg.value,
    lowerLegEstimated: leg.estimated,
    shoe,
    seat,
    diffMin: diff.min,
    diffMax: diff.max,
    deskMin: round6(seat + diff.min),
    deskMax: round6(seat + diff.max),
    seatInMhlwRange: seat >= MHLW.seat.min && seat <= MHLW.seat.max,
    desk: null,
  };
  const d = toNum(o.deskHeight);
  if (!Number.isNaN(d)) {
    if (!ok(d, 40, 130)) return bad;
    const diffMid = (diff.min + diff.max) / 2;
    const seatNeeded = round6(d - diffMid);
    res.desk = {
      height: d,
      seatNeeded, // この机に合う座面の高さ
      footrest: round6(Math.max(0, seatNeeded - seat)), // 足が浮くぶんを埋める高さ
      tooLow: seatNeeded < seat - 1, // 机が低く、座面を足の長さより低くしないと合わない（1cm までは誤差の範囲）
    };
  }
  return res;
}

/** 立って使う机の天板の高さの目安（cm）。立ったときの肘の床からの高さ（靴を履いた状態）をそのまま使う。 */
export function standingDeskTop(elbowHeight) {
  const e = toNum(elbowHeight);
  return ok(e, 60, 150) ? round6(e) : NaN;
}

/** ディスプレイの上端の高さの上限（cm）＝ 座ったときの目の高さ（床から）。厚労省：上端が眼の高さとほぼ同じか、やや下。 */
export function monitorTopMax(eyeHeight) {
  const e = toNum(eyeHeight);
  return ok(e, 80, 150) ? round6(e) : NaN;
}

export const FOOTREST_MAX_CM = 15; // 市販の足置きで届く高さの目安（当サイトの区切り）
export const STAND_MIN_CM = 60; // これより低い天板は、電動の昇降デスクでは作りにくい（当サイトの区切り）
/** 買う物：机（standing）と足置き（footrest）を出すか。合わないときは出さない */
export function deskShop(r) {
  if (!r.valid) return { standing: false, footrest: false };
  const low = r.deskMax < STAND_MIN_CM;
  if (!r.desk || r.desk.tooLow) return { standing: !low, footrest: false };
  if (r.desk.footrest < 0.5) return { standing: false, footrest: false };
  return { standing: !low, footrest: r.desk.footrest <= FOOTREST_MAX_CM };
}
