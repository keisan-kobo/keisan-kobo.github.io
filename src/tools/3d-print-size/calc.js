// このサイズ、3Dプリンターに入る？（純粋関数。ブラウザと Node の両方で使う）
//   使える造形面 ＝ 幅 − 余白×2（高さには余白を入れない）
//   底面が p×q の物を角度 θ で置くと、必要な幅は p·cosθ＋q·sinθ、奥行きは p·sinθ＋q·cosθ
//   入る倍率 ＝ 幅・奥行き・高さそれぞれの「使える長さ ÷ 必要な長さ」の、いちばん小さいもの
//   倍率がいちばん大きくなる角度は、0°・90°・幅と奥行きの比が等しくなる角度（正方形の造形面では45°）のどれか

export const SIZES = [180, 220, 256, 300, 350, 420];
// ANYCUBIC Kobra 3 Max V2 の造形サイズ（公式。2026-12-24 確認）
export const TALL = { w: 420, d: 420, h: 500 };
export const MAX_MM = 3000;
export const MAX_MARGIN = 20;
const EPS = 1e-9;

const ok = (v) => typeof v === "number" && Number.isFinite(v) && v > 0;

/** 底面 p×q を、使える面 w×d に置くときの倍率 */
export function planeScale(p, q, w, d) {
  const straight = Math.max(Math.min(w / p, d / q), Math.min(w / q, d / p));
  let diag = 0;
  // tanθ ＝（d·p − w·q）÷（w·p − d·q）
  const y = d * p - w * q;
  const x = w * p - d * q;
  if (y * x > 0) {
    const t = Math.atan2(Math.abs(y), Math.abs(x));
    diag = Math.min(w / (p * Math.cos(t) + q * Math.sin(t)), d / (p * Math.sin(t) + q * Math.cos(t)));
  } else if (p === q && w === d) diag = w / (p * Math.SQRT2);
  return { straight, diag };
}

/** 1つの向き（底面 p×q、高さ h）で、造形サイズ box に入るか */
export function place([p, q, h], box, margin) {
  const w = box.w - margin * 2;
  const d = box.d - margin * 2;
  const { straight, diag } = planeScale(p, q, w, d);
  const kh = box.h / h;
  const s = Math.min(straight, kh);
  const g = Math.min(diag, kh);
  if (s >= 1 - EPS) return { state: "straight", scale: 1, pct: 100 };
  if (g >= 1 - EPS) return { state: "diag", scale: 1, pct: 100 };
  const scale = Math.max(s, g);
  return { state: "no", scale, pct: Math.min(99, Math.floor(scale * 100 + 1e-7)), byDiag: g > s + EPS };
}

const RANK = { straight: 2, diag: 1, no: 0 };

/** 入れた高さのまま（flat）と、向きを変えたとき（any）の両方 */
export function fitBox([a, b, c], box, margin) {
  const flat = place([a, b, c], box, margin);
  let any = flat;
  // 入る向きのうち、高さがいちばん低いもの（倒れにくい向きを案内するため）
  let low = flat.state !== "no" ? { up: c, state: flat.state } : null;
  for (const o of [[a, c, b], [b, c, a]]) {
    const r = place(o, box, margin);
    if (RANK[r.state] > RANK[any.state] || (r.state === "no" && any.state === "no" && r.scale > any.scale + EPS)) any = r;
    if (r.state !== "no" && (!low || o[2] < low.up)) low = { up: o[2], state: r.state };
  }
  return { flat, any, low };
}

/** @param {{a:number,b:number,c:number,margin:number,own?:{w:number,d:number,h:number}|null}} p a×b が底面、c が高さ */
export function printSize({ a, b, c, margin, own = null }) {
  const NG = (reason) => ({ valid: false, reason });
  if (![a, b, c].every(ok)) return NG("幅・奥行き・高さを、0より大きい数（mm）で入れてください。");
  if (Math.max(a, b, c) > MAX_MM) return NG(`${MAX_MM.toLocaleString("ja-JP")}mm以下で入れてください。単位は mm です（20cm なら 200）。`);
  if (typeof margin !== "number" || !(margin >= 0 && margin <= MAX_MARGIN)) return NG(`端の余白は、0〜${MAX_MARGIN}mmで入れてください。`);
  if (own) {
    if (![own.w, own.d, own.h].every(ok) || Math.max(own.w, own.d, own.h) > MAX_MM) return NG("プリンターの造形サイズは、幅・奥行き・高さの3つとも、0より大きい数（mm）で入れてください。使わないときは3つとも空にします。");
    if (Math.min(own.w, own.d) <= margin * 2) return NG("端の余白が、プリンターの造形サイズに対して大きすぎます。");
  }
  const dims = [a, b, c];
  const rows = SIZES.map((s) => ({ size: s, ...fitBox(dims, { w: s, d: s, h: s }, margin) }));
  return {
    valid: true,
    rows,
    first: rows.find((r) => r.flat.state !== "no") ?? null,
    firstAny: rows.find((r) => r.any.state !== "no") ?? null,
    // 高さだけが足りないとき：420×420×500mm の機種なら入るか
    tall: fitBox(dims, TALL, margin).flat.state,
    own: own ? fitBox(dims, own, margin) : null,
  };
}

/** 早見表：幅 q の物が、size 角に入る長さの上限（切り捨て。高さは見ない） */
export const maxLength = (size, q, margin) => {
  const s = size - margin * 2;
  return Math.floor(Math.max(s, s * Math.SQRT2 - q) + EPS);
};

export const cell = (r) => (r.state === "straight" ? "そのまま入る" : r.state === "diag" ? "斜めなら入る" : r.pct < 1 ? "1%未満に縮小" : `${r.pct}%に縮小`);
