// 年賀状の枚数・はがき代。料金は日本郵便の公式ページで確認した値（確認日 2026-12-06）。
// 年賀はがきは2027（令和9）年用、通常はがきは国内料金表の値。

export const POSTCARDS = {
  nenga85: { label: "年賀はがき（無地・インクジェット紙）", price: 85, nenga: true },
  nenga80: { label: "年賀はがき 広告付（地域限定）", price: 80, nenga: true },
  nenga90: { label: "年賀はがき 寄付金付絵入り（全国版・地方版）", price: 90, nenga: true },
  normal85: { label: "通常はがき", price: 85, nenga: false },
  private85: { label: "私製はがき（規格内）＋ 85円分の切手", price: 85, nenga: false },
};

// 割合（％）の端数は切り上げ。浮動小数の誤差で1枚増えないよう、先に丸める。
export function ceilCount(base, percent) {
  const x = (base * percent) / 100;
  return Math.ceil(Math.round(x * 1e9) / 1e9);
}

// 予備の指定 { mode: "count" | "percent", value } → 枚数
export function reserveCount(people, spec) {
  const v = spec?.value;
  if (v === undefined || v === null || Number.isNaN(v)) return { valid: true, n: 0 }; // 空欄は0
  if (!Number.isFinite(v) || v < 0) return { valid: false, reason: "予備は0以上で入れてください。" };
  if (spec.mode === "percent") {
    if (v > 300) return { valid: false, reason: "割合は300％以下で入れてください。" };
    return { valid: true, n: ceilCount(people, v) };
  }
  if (!Number.isInteger(v)) return { valid: false, reason: "枚数で入れるときは整数にしてください。" };
  if (v > 100000) return { valid: false, reason: "枚数が大きすぎます。" };
  return { valid: true, n: v };
}

// people: 出す相手の人数（整数）。printPerCard: 1枚あたりの印刷代など（円、任意）
export function calcNenga({ people, reply, spare, type, printPerCard = 0 }) {
  const pc = POSTCARDS[type];
  if (!pc) return { valid: false, reason: "はがきの種類を選んでください。" };
  if (!Number.isInteger(people) || people < 1) return { valid: false, reason: "出す相手の人数は1以上の整数で入れてください。" };
  if (people > 100000) return { valid: false, reason: "人数が大きすぎます。" };
  const print = Number.isNaN(printPerCard) || printPerCard === undefined ? 0 : printPerCard;
  if (!Number.isFinite(print) || print < 0 || print > 10000) return { valid: false, reason: "印刷代は0〜10,000円で入れてください。" };
  const r = reserveCount(people, reply);
  if (!r.valid) return r;
  const s = reserveCount(people, spare);
  if (!s.valid) return s;
  const buy = people + r.n + s.n;
  const postage = buy * pc.price;
  const printTotal = Math.round(buy * print * 100) / 100;
  const total = postage + printTotal;
  return {
    valid: true,
    label: pc.label,
    nenga: pc.nenga,
    unit: pc.price,
    people,
    reply: r.n,
    spare: s.n,
    buy,
    postage,
    printTotal,
    total,
    perPerson: total / people,
  };
}
