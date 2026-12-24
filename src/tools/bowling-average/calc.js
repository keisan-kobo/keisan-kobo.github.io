// ボウリング：目標アベレージまで次は何点か（純粋関数。ブラウザと Node の両方で使う）
//   必要な合計 ＝ 目標 × (今までのゲーム数 ＋ 次のゲーム数) － 今までの合計（端数は切り上げ）
// アベの表示は小数第2位まで（第3位は切り捨て。JPBA 競技会規則 4.1.2）。1ゲームは最高300点

export const PERFECT = 300;
export const MAX_GAMES = 10000;
const r6 = (x) => Math.round(x * 1e6) / 1e6; // 浮動小数の誤差だけを落とす
const ceil = (x) => Math.ceil(r6(x));
export const floor2 = (x) => Math.floor(r6(x * 100)) / 100;
export const ceil1 = (x) => Math.ceil(r6(x * 10)) / 10;

/** 目標まで、次の next ゲームで必要な合計（0未満は0） */
export const needTotal = (games, total, target, next) => Math.max(0, ceil(target * (games + next) - total));
/** 平均 pace で投げ続けて、目標に届くまでのゲーム数。届いていれば0、届かなければ null */
export function gamesAt(games, total, target, pace) {
  const gap = r6(target * games - total);
  if (gap <= 0) return 0;
  return pace > target ? ceil(gap / (pace - target)) : null;
}

/**
 * @param {{games:number, total:number|null, avg:number|null, target:number, next:number, pace:number|null}} p
 * total か avg のどちらかを入れる。avg だけなら合計はゲーム数を掛けて四捨五入
 */
export function bowling({ games, total, avg, target, next, pace }) {
  const bad = (reason) => ({ valid: false, reason });
  if (!(Number.isInteger(games) && games >= 1 && games <= MAX_GAMES)) return bad("今までのゲーム数は、1〜10,000の整数で入れてください。");
  if (total === null) {
    if (!(avg >= 0 && avg <= PERFECT)) return bad("今のアベレージは、0〜300で入れてください。");
    total = Math.round(r6(avg * games));
  }
  if (!(Number.isInteger(total) && total >= 0)) return bad("今までの合計点を、整数で入れてください。");
  if (total > PERFECT * games) return bad(`${games}ゲームの合計点は、最高でも${(PERFECT * games).toLocaleString("en-US")}点です。ゲーム数か合計点を確かめてください。`);
  if (!(target >= 1 && target <= PERFECT)) return bad("目標のアベレージは、1〜300で入れてください。");
  if (!(Number.isInteger(next) && next >= 1 && next <= 1000)) return bad("次に投げるゲーム数は、1〜1,000の整数で入れてください。");
  if (pace !== null && !(pace >= 0 && pace <= PERFECT)) return bad("これから出せそうな平均は、0〜300で入れてください。");

  const need = needTotal(games, total, target, next);
  const perGame = need / next;
  const status = need > PERFECT * next ? "impossible" : r6(target * games - total) <= 0 ? "keep" : "up";
  return {
    valid: true, status, total, need, perGame,
    now: floor2(total / games),
    after: status === "impossible" ? floor2((total + PERFECT * next) / (games + next)) : floor2((total + need) / (games + next)),
    minGames: gamesAt(games, total, target, PERFECT), // 全部300点でも要るゲーム数
    paceGames: pace === null ? null : gamesAt(games, total, target, pace),
    others: [3, 6, 10, 20, 30].filter((n) => n !== next).map((n) => ({ n, need: needTotal(games, total, target, n) })).map((o) => ({ ...o, perGame: o.need / o.n, ok: o.need <= PERFECT * o.n })),
  };
}
