// エアコンの畳数と能力（kW）の目安（純粋関数。ブラウザと Node の両方で使う）
//
// 根拠：Panasonic「エアコンの選び方ガイド」（https://panasonic.jp/aircon/contents/choice.html）
//  ・表「冷房時おもに畳数の目安 ↔ 能力」（2026-12-06 に画像の表を目視で確認）
//  ・カタログの「X〜Y畳」は、X＝木造平屋南向き（和室）、Y＝鉄筋マンション南向き中間層（洋室）
//  ・畳数の目安から1つか2つ上の能力を選ぶと余裕のある運転になる
//  ・12畳の場合：高天井(2700mm)は1ランクUP（14畳用）、西向き窓・ハイサッシ・最上階は1〜2ランクアップ（18畳用）
// 1畳の面積は tatami-m2 ツールの「不動産広告の基準」1.62m² に合わせる。

export const TATAMI_M2 = 1.62;
export const VALUE_MIN = 0.1;
export const VALUE_MAX = 1000;

// 冷房時おもに畳数の目安 → 冷房能力（kW）。メーカーの能力ランク
// woodHeat＝同じ機種の暖房の「X〜Y畳」の X（上位機。冷房能力2.2kWだけは、下位機に木造5畳までの物がある）
// wood＝木造で使える広さの上限（畳）。カタログの「X〜Y畳」の X。三菱電機 Zシリーズとパナソニック Xシリーズの
//   公式ページで、10の能力すべて同じ値（2026-12-24 確認。docs/research/2026-12-24_aircon-tatami-mokuzou.md）
export const CAPACITY_TABLE = [
  { tatami: 6, kw: 2.2, wood: 6, woodHeat: 6 },
  { tatami: 8, kw: 2.5, wood: 7, woodHeat: 6 },
  { tatami: 10, kw: 2.8, wood: 8, woodHeat: 8 },
  { tatami: 12, kw: 3.6, wood: 10, woodHeat: 9 },
  { tatami: 14, kw: 4.0, wood: 11, woodHeat: 11 },
  { tatami: 18, kw: 5.6, wood: 15, woodHeat: 15 },
  { tatami: 20, kw: 6.3, wood: 17, woodHeat: 16 },
  { tatami: 23, kw: 7.1, wood: 20, woodHeat: 19 },
  { tatami: 26, kw: 8.0, wood: 22, woodHeat: 21 },
  { tatami: 29, kw: 9.0, wood: 25, woodHeat: 23 },
];

export const STRUCTURES = [
  { key: "wood", label: "木造", catalog: "小さい方" },
  { key: "rc", label: "鉄筋（マンションなど）", catalog: "大きい方" },
];

// 部屋の条件ごとのランクアップ幅（メーカーの表。12畳の例で 1ランク＝表の次の行）
export const CONDITIONS = [
  { key: "highCeiling", label: "天井が高い・吹き抜け（天井 2.7m 程度〜）", lo: 1, hi: 1 },
  { key: "west", label: "西向きの窓（西日が強い）", lo: 1, hi: 2 },
  { key: "highSash", label: "ハイサッシ（背の高い大きな窓）", lo: 1, hi: 2 },
  { key: "topFloor", label: "最上階（上に部屋がない）", lo: 1, hi: 2 },
];

const isNum = (x) => typeof x === "number" && Number.isFinite(x);
const validValue = (x) => isNum(x) && x >= VALUE_MIN && x <= VALUE_MAX;
const EPS = 1e-9;

export const toTatami = (value, unit) => (unit === "m2" ? value / TATAMI_M2 : value);

// 木造は木造の上限、鉄筋は「おもな畳数」（カタログの鉄筋の上限より小さいので、余裕のある側）で見る
const limitOf = (row, structure) => (structure === "wood" ? row.wood : row.tatami);
// room 畳以上の最小の行の添字。なければ -1
export function classIndexFor(tatami, structure = "rc") {
  return CAPACITY_TABLE.findIndex((r) => limitOf(r, structure) + EPS >= tatami);
}
const clampIdx = (i) => Math.min(i, CAPACITY_TABLE.length - 1);
const rowAt = (i) => CAPACITY_TABLE[clampIdx(i)];

export const LOW_END_HEAT = 5; // 2.2kW の下位機の、暖房の木造の上限（畳）
/**
 * 木造で、暖房の畳数でも足りるか。
 * @returns {{up:object|null, over:boolean, lowEnd:boolean}} up＝暖房にも使うなら要る、上のランク（同じなら null）／over＝表の最大でも足りない／lowEnd＝2.2kWの下位機では足りない
 */
function woodHeating(tatami, idx) {
  const h = CAPACITY_TABLE.findIndex((r) => r.woodHeat + EPS >= tatami);
  return { up: h > idx ? CAPACITY_TABLE[h] : null, over: h < 0, lowEnd: idx === 0 && h === 0 && tatami > LOW_END_HEAT + EPS };
}

/**
 * 部屋の広さ → 能力ランクの目安
 * @param {object} p
 * @param {number} p.value 広さ
 * @param {"tatami"|"m2"} p.unit
 * @param {"wood"|"rc"} p.structure
 * @param {string[]} [p.conditions] 当てはまる条件のキー（CONDITIONS）
 */
export function recommend({ value, unit, structure, conditions = [] } = {}) {
  if (!validValue(value) || !["tatami", "m2"].includes(unit) || !STRUCTURES.some((s) => s.key === structure))
    return { valid: false };
  const tatami = toTatami(value, unit);
  const max = CAPACITY_TABLE[CAPACITY_TABLE.length - 1];
  const idx = classIndexFor(tatami, structure);
  const st = STRUCTURES.find((s) => s.key === structure);
  const base = { valid: true, tatami, structure, catalogSide: st.catalog };
  if (idx < 0) return { ...base, over: true, maxTatami: limitOf(max, structure) };

  // 複数の条件が当てはまるときは、メーカーの表に合算の記載がないため、いちばん大きい幅を採る
  const picked = CONDITIONS.filter((c) => conditions.includes(c.key));
  const condLo = picked.length ? Math.max(...picked.map((c) => c.lo)) : 0;
  const condHi = picked.length ? Math.max(...picked.map((c) => c.hi)) : 0;

  return {
    ...base,
    over: false,
    min: rowAt(idx), // この畳数が収まる最小のランク
    heat: structure === "wood" ? woodHeating(tatami, idx) : null,
    below: idx > 0 ? CAPACITY_TABLE[idx - 1] : null, // 1つ下のランク（足りない）
    margin: { lo: rowAt(idx + 1), hi: rowAt(idx + 2) }, // 1〜2つ上（メーカー説明）
    cond: picked.length ? { lo: rowAt(idx + condLo), hi: rowAt(idx + condHi), keys: picked.map((c) => c.key) } : null,
    condOver: idx + condHi > CAPACITY_TABLE.length - 1, // 条件のランクアップが、表の最大に収まらない
    atTop: idx + 1 > CAPACITY_TABLE.length - 1,
  };
}

/**
 * 冷房能力（kW）→ おもな畳数。表の kW 以上でいちばん大きい行（kW が表の行の間なら、小さい方の行）
 */
export function kwToTatami(kw) {
  if (!isNum(kw) || kw <= 0 || kw > 100) return { valid: false };
  const first = CAPACITY_TABLE[0];
  const last = CAPACITY_TABLE[CAPACITY_TABLE.length - 1];
  if (kw + EPS < first.kw) return { valid: true, below: true, first };
  let row = first;
  for (const r of CAPACITY_TABLE) if (r.kw <= kw + EPS) row = r;
  const exact = Math.abs(row.kw - kw) < EPS;
  return { valid: true, below: false, above: kw > last.kw + EPS, row, exact };
}

/**
 * カタログの「X〜Y畳」表記 → 部屋の広さの上限（構造別）。Y は省略可（「8畳用」など1つだけのとき）
 */
export function catalogReading({ small, large, structure } = {}) {
  if (!validValue(small) || !STRUCTURES.some((s) => s.key === structure)) return { valid: false };
  const hasLarge = large !== undefined && large !== null && large !== "" && !Number.isNaN(large);
  if (hasLarge && (!validValue(large) || large < small)) return { valid: false };
  const wood = small;
  const rc = hasLarge ? large : null;
  const mine = structure === "wood" ? wood : rc;
  return { valid: true, wood, rc, mine, single: !hasLarge, structure };
}

/**
 * 部屋の広さからの答えで、買う物の1行に出す行。合わない物をすすめるおそれがあるときは空
 *  ・条件を入れると表の最大を超える：表の最大では足りないことがある
 */
export function shopRows(r) {
  if (!r.valid || r.over || r.condOver) return [];
  if (r.cond) return [r.cond.lo, r.cond.hi];
  return r.atTop ? [r.min] : [r.min, r.margin.lo];
}
