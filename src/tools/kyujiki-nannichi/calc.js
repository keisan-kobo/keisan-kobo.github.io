// 自動給餌器のフードは何日分（純粋関数。ブラウザと Node の両方で使う）
//   フード1Lの重さ（g）＝ カップ1杯の重さ ÷ カップの容量（mL）× 1000
//   タンクの重さ（g）  ＝ タンクの容量（L）× 1Lの重さ、または公表の重さ（kg）× 1000
//   何日分             ＝ タンクの重さ ÷（1匹の1日の量 × 猫の数）

// メーカー公式で、L と重さの両方が分かる3機種（2026-12-24 確認）
//   うちのこ カリカリマシーンV2C Plus：4.5L ≒ 1.5〜2.2kg → 約333〜489g/L
//   PETKIT Fresh Element Solo：3L ≒ 1.33kg → 約443g/L ／ Xiaomi：3.6L ≒ 1.8kg → 500g/L
export const G_PER_L = { low: 330, high: 500 };

// これより大きい数は、単位のまちがい（mL や g で入れた）とみなす
export const MAX = { l: 50, kg: 30, perCat: 1000, cats: 30, meals: 24, step: 500, gPerL: 2000 };

const ok = (v) => typeof v === "number" && Number.isFinite(v) && v > 0;
const r1 = (n) => Math.round(n * 10) / 10;

export const perLiter = (cupG, cupMl) => (cupG / cupMl) * 1000;

/** @param {{mode:"l"|"kg", tank:number, gPerL?:number, perCat:number, cats:number, meals:number, step:number}} p */
export function kyujiki({ mode, tank, gPerL, perCat, cats, meals, step }) {
  const NG = (reason) => ({ valid: false, reason });
  if (!ok(perCat)) return NG("1匹の1日の量を、0より大きい数（g）で入れてください。");
  if (!ok(cats) || !Number.isInteger(cats)) return NG("猫の数を、1以上の整数で入れてください。");
  if (!ok(tank)) return NG(mode === "kg" ? "タンクに入る重さを、0より大きい数（kg）で入れてください。" : "タンクの容量を、0より大きい数（L）で入れてください。");
  if (mode === "l" && !ok(gPerL)) return NG("フード1Lの重さを、0より大きい数（g）で入れてください。");
  if (!ok(meals) || !Number.isInteger(meals)) return NG("1日の回数を、1以上の整数で入れてください。");
  if (!ok(step)) return NG("1回に出る量の刻みを、0より大きい数（g）で入れてください。");
  if (tank > MAX[mode]) return NG(mode === "kg" ? `タンクに入る重さは、${MAX.kg}kg以下で入れてください。g ではなく kg です。` : `タンクの容量は、${MAX.l}L以下で入れてください。4000mL なら 4 です。`);
  if (mode === "l" && gPerL > MAX.gPerL) return NG("フード1Lの重さが大きすぎます。カップの容量（mL）と重さ（g）を確かめてください。");
  if (perCat > MAX.perCat) return NG(`1匹の1日の量は、${MAX.perCat.toLocaleString("ja-JP")}g以下で入れてください。`);
  if (cats > MAX.cats) return NG(`猫の数は、${MAX.cats}匹以下で入れてください。`);
  if (meals > MAX.meals) return NG(`1日の回数は、${MAX.meals}回以下で入れてください。`);
  if (step > MAX.step) return NG(`1回に出る量の刻みは、${MAX.step}g以下で入れてください。`);
  const totalG = mode === "kg" ? tank * 1000 : tank * gPerL;
  const dayG = perCat * cats;
  const mealG = dayG / meals;
  // 5g刻みなどで割り切れるか。小数の誤差で1段ずれないようにする
  const down = Math.floor(mealG / step + 1e-9) * step;
  const up = Math.ceil(mealG / step - 1e-9) * step;
  // 1日の差が 0.05g 未満（表示で0g）なら、ちょうどとみなす
  const fit = up === down || (down > 0 && dayG - down * meals < 0.05) || up * meals - dayG < 0.05;
  const units = dayG / step;
  // 回ごとに量を変えれば、1日の合計はちょうどにできるか
  const spread = !fit && Math.abs(units - Math.round(units)) < 1e-9 && units >= meals;
  return { valid: true, totalG, dayG, days: totalG / dayG, mealG, fit, down, up, short: r1(dayG - down * meals), over: r1(up * meals - dayG), spread };
}

/** 何日分の書き方。切り捨て（長く見せない） */
export const daysText = (d) => (d < 1 ? "1日分に足りません" : `約${Math.floor(d + 1e-9).toLocaleString("ja-JP")}日分`);
