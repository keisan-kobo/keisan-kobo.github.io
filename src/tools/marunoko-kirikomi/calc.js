// 丸ノコで何mmまで切れる（純粋関数。ブラウザと Node の両方で使う）
//   余り（mm）＝ その角度の最大切込み深さ − 材の厚さ
//   余り > 0 … 計算上は1回で届く／ 0 … 届くが余りなし（切れるとは言い切らない）／ < 0 … 1回で切れない

// メーカー公式の仕様（2026-12-24 確認）。165mm と 190mm の機種の例
export const CLASSES = [
  { id: "57", name: "57／38", blade: "165mmの例", d90: 57, d45: 38 },
  { id: "66", name: "66／46", blade: "165mm深切りの例", d90: 66, d45: 46 },
  { id: "68", name: "68／46", blade: "190mmの例", d90: 68, d45: 46 },
];
export const ROWS = [19, 38, 45, 57, 66, 89];

const ok = (v) => typeof v === "number" && Number.isFinite(v) && v > 0;

/** 1つの深さとの比べ。state: "ok" | "zero" | "no" */
export function judge(depth, thick) {
  const margin = Math.round((depth - thick) * 100) / 100; // 0.1mm 刻みの引き算の誤差を消す
  return { margin, state: margin > 0 ? "ok" : margin === 0 ? "zero" : "no" };
}

/** @param {{thick:number, angle:90|45, own?:number|""}} p own は自分の機種の、その角度の最大切込み深さ */
export function marunoko({ thick, angle, own = "" }) {
  const NG = (reason) => ({ valid: false, reason });
  if (!ok(thick)) return NG("材の厚さを、0より大きい数（mm）で入れてください。");
  if (angle !== 90 && angle !== 45) return NG("角度は、90°か45°を選んでください。");
  if (own !== "" && !ok(own)) return NG("自分の機種の深さを、0より大きい数（mm）で入れるか、空欄にしてください。");
  const classes = CLASSES.map((c) => ({ ...c, depth: c["d" + angle], ...judge(c["d" + angle], thick) }));
  const okNames = classes.filter((c) => c.state === "ok").map((c) => c.name);
  const zeroNames = classes.filter((c) => c.state === "zero").map((c) => c.name);
  return { valid: true, classes, okNames, zeroNames, own: own === "" ? null : { depth: own, ...judge(own, thick) } };
}

export const mm = (n) => String(Math.round(n * 100) / 100);

/** 早見表と結果の1マス */
export function cellText({ margin, state }) {
  if (state === "ok") return `○ 余り${mm(margin)}mm`;
  if (state === "zero") return "△ 余り0mm";
  return `× ${mm(-margin)}mm不足`;
}
