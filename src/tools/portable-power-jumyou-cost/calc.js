// ポータブル電源の寿命コスト（純粋関数。ブラウザと Node の両方で使う）
//   順位は「10年以内に使う分」で割った金額で付ける（使い切れない回数で安く見えるのを防ぐ）
//   容量が違う機種は、同じ量の電気を使うとして回数を減らす（入れた回数は、いちばん容量の小さい機種の回数）
//   80%にそろえた回数 ＝ 公表の回数 × 20 ÷（100 − その回数の残容量）   … 残容量が同じ速さで減ると仮定した換算
//   1回あたり         ＝ 価格 ÷ そろえた回数
//   1kWhあたり        ＝ 価格 ÷（容量kWh × そろえた回数 × 0.9）        … 0.9 は 100%→80% の間の平均
//   80%までの年数     ＝ そろえた回数 ÷ 1年の回数
//   10年使った場合    ＝ 価格 ÷（容量kWh × 10年の回数 × その間の平均の残容量）  … 10年で80%まで減らないとき

export const BASE = 80; // そろえる残容量（%）
export const AVG = 0.9; // 100%→80% の平均
export const LIMIT_YEARS = 10; // これをこえる年数は出さない
export const RETAIN = [80, 70, 60];
const PER_YEAR = { daily: 365, week: 52, year: 1 };

const blank = (v) => v === undefined || v === null || v === "";

/** 1年の回数。空欄なら null、おかしな値なら NaN */
export function usesPerYear(unit, n) {
  if (unit === "daily") return PER_YEAR.daily;
  if (blank(n)) return null;
  const x = Number(n);
  return Number.isFinite(x) && x > 0 ? x * PER_YEAR[unit] : NaN;
}

/** 公表の回数を、残容量80%になるまでの回数に直す */
export const toBase = (cycles, retain) => (cycles * (100 - BASE)) / (100 - retain);

/**
 * 1台分。status：skip（全部空欄）／incomplete（足りない・おかしい）／unknown（残容量が分からない）／ok
 * @param {{name?:string, price?:any, wh?:any, cycles?:any, retain?:any}} m
 * @param {number|null} uses 1年の回数
 */
export function one(m, uses) {
  const base = { name: m.name };
  const fields = [["価格", m.price], ["容量", m.wh], ["サイクル回数", m.cycles]];
  if (fields.every(([, v]) => blank(v))) return { ...base, status: "skip" };
  const bad = fields.filter(([, v]) => blank(v) || !(Number(v) > 0) || !Number.isFinite(Number(v))).map(([k]) => k);
  const unknown = m.retain === "unknown";
  // 残容量が分からない機種は、回数がなくても「比べられない」と伝える
  if (bad.length && !(unknown && bad.length === 1 && bad[0] === "サイクル回数" && blank(m.cycles))) return { ...base, status: "incomplete", bad };
  const price = Number(m.price);
  const wh = Number(m.wh);
  const perWh = price / wh;
  if (unknown) return { ...base, status: "unknown", perWh };
  const retain = Number(m.retain);
  if (!RETAIN.includes(retain)) return { ...base, status: "incomplete", bad: [], noRetain: true };
  const cycles = Number(m.cycles);
  const n80 = toBase(cycles, retain);
  const kwh = wh / 1000;
  const years = uses > 0 ? n80 / uses : null;
  const over = years !== null && years > LIMIT_YEARS;
  const n10 = over ? uses * LIMIT_YEARS : null;
  const perKwh = price / (kwh * n80 * AVG);
  // 10年で使う分だけで割った値（平均の残容量も、そこまで減った分だけで出す）
  const perKwh10 = over ? price / (kwh * n10 * (1 - ((1 - BASE / 100) * (n10 / n80)) / 2)) : null;
  return {
    ...base,
    status: "ok",
    wh,
    uses,
    perWh,
    cycles,
    retain,
    n80,
    perUse: price / n80,
    perKwh,
    years,
    over,
    perKwh10,
    cost: over ? perKwh10 : perKwh, // 順位に使う金額
  };
}

/** 画面に出す丸め（1,000円未満は0.1円、以上は1円）。同じ金額に見える機種は同じ順位にする */
export const shown = (n) => (n < 1000 ? Math.round(n * 10) / 10 : Math.round(n));

/** まとめて計算し、cost の安い順に順位を付ける（残容量が分からない機種は順位に入れない） */
export function compare({ machines, unit = "daily", count }) {
  const uses = usesPerYear(unit, count);
  const minWh = Math.min(...machines.map((m) => one(m, null)).filter((x) => x.status === "ok").map((x) => x.wh));
  const items = machines.map((m) => one(m, uses > 0 && Number(m.wh) > minWh ? (uses * minWh) / Number(m.wh) : uses));
  const ranked = items.filter((x) => x.status === "ok").sort((a, b) => a.cost - b.cost);
  ranked.forEach((x, i) => (x.rank = i && shown(x.cost) === shown(ranked[i - 1].cost) ? ranked[i - 1].rank : i + 1));
  return { uses, usesBad: Number.isNaN(uses), items, ranked, best: ranked.filter((x) => x.rank === 1), anyOver: ranked.some((x) => x.over), mixed: ranked.some((x) => x.wh !== minWh) };
}
