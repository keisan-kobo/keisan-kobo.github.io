// PoEスイッチの給電は足りるか（純粋関数。ブラウザと Node の両方で使う）
//   必要なW ＝ Σ（機器の最大W × 台数）×（1 ＋ 余裕%）≦ スイッチの給電の合計W
// 余裕（既定30%）は当サイトの目安。クラスの枠は NETGEAR と Panasonic の公開資料（2026-12-24 確認）

/** 1ポートの上限。pd＝機器が受け取れるW、port＝スイッチが出すW */
export const PORTS = {
  poe: { name: "PoE", pd: 12.95, port: 15.4 },
  poep: { name: "PoE+", pd: 25.5, port: 30 },
  poepp: { name: "PoE++（60W）", pd: 51, port: 60 },
};
// 機器の消費電力 [以下のW, スイッチ側の枠W, クラス]
export const CLASSES = [
  [3.84, 4, 1],
  [6.49, 7, 2],
  [12.95, 15.4, 3],
  [25.5, 30, 4],
  [40, 45, 5],
  [51, 60, 6],
];
// 型番の例（公式ページの値。2026-12-24 確認）。すべて 1ポート最大30W。小さい順
export const MODELS = [
  { name: "TL-SG1005P", maker: "TP-Link", ports: 4, budget: 65, article: true },
  { name: "GS305P", maker: "NETGEAR", ports: 4, budget: 63, article: true },
  { name: "TL-SG1210P", maker: "TP-Link", ports: 8, budget: 63, article: true },
  { name: "GS308PP", maker: "NETGEAR", ports: 8, budget: 83 },
  { name: "TL-SG1008MP", maker: "TP-Link", ports: 8, budget: 126 },
  { name: "GS316PP", maker: "NETGEAR", ports: 16, budget: 183 },
  { name: "TL-SG1218MP", maker: "TP-Link", ports: 16, budget: 250 },
];
export const MAX_W = 51;
const r6 = (x) => Math.round(x * 1e6) / 1e6; // 小数の誤差で「ちょうど」が外れないように

export const classOf = (w) => CLASSES.find(([max]) => w <= max);

/** 余裕を入れて何台までか（ポート数は見ない） */
export const maxCount = (w, budget, margin = 30) => Math.floor(r6(budget / (w * (1 + margin / 100))));

/**
 * @param {{devices:{w:number,n:number}[], budget:number, ports:number, type:string, margin:number}} p
 * status: "ok"（足りる）／"tight"（合計は収まるが、余裕が足りない）／"ng"（足りない）
 */
export function poe({ devices, budget, ports, type, margin }) {
  const bad = (reason) => ({ valid: false, reason });
  if (!PORTS[type]) return bad("ポートの種類を選んでください。");
  const used = [];
  for (const { w, n } of devices) {
    if (!Number.isInteger(n) || n < 0 || n > 48) return bad("台数は、0〜48の整数で入れてください。");
    if (n === 0) continue;
    if (!(w > 0)) return bad("台数を入れた機器は、最大消費電力（W）も入れてください。");
    if (w > MAX_W) return bad(`1台${MAX_W}Wを超える機器は、この計算では扱っていません。機器とスイッチの説明書で確かめてください。`);
    used.push({ w, n });
  }
  if (!used.length) return bad("つなぐ機器の最大消費電力（W）と台数を、1つ以上入れてください。");
  if (!(budget > 0 && budget <= 2000)) return bad("給電の合計は、0より大きく2000以下のWで入れてください。");
  if (!Number.isInteger(ports) || ports < 1 || ports > 48) return bad("給電できるポート数は、1〜48の整数で入れてください。");
  if (!(margin >= 0 && margin <= 100)) return bad("余裕は、0〜100%で入れてください。");
  const n = used.reduce((s, d) => s + d.n, 0);
  const sum = r6(used.reduce((s, d) => s + d.w * d.n, 0));
  const need = r6(sum * (1 + margin / 100));
  const classSum = r6(used.reduce((s, d) => s + classOf(d.w)[1] * d.n, 0));
  const maxW = Math.max(...used.map((d) => d.w));
  const over = { ports: n > ports, port: maxW > PORTS[type].pd, sum: sum > budget, margin: need > budget };
  const status = over.ports || over.port || over.sum ? "ng" : over.margin ? "tight" : "ok";
  // どちらの数え方でも足りる型番の例
  const fits = maxW > PORTS.poep.pd ? [] : MODELS.filter((m) => m.ports >= n && m.budget >= Math.max(need, classSum));
  return { valid: true, status, over, n, sum, need, classSum, maxW, classOver: classSum > budget, left: r6(budget - need), fits };
}
